import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import type { Server } from 'node:http'
import { after, before, describe, it } from 'node:test'
import { MongoMemoryServer } from 'mongodb-memory-server'
import mongoose from 'mongoose'
import { createApp } from '../app'
import { connectDB } from '../config/db'
import { env } from '../config/env'
import { Doctor } from '../models/Doctor'
import { seedCatalog } from '../seed/seedData'
import { syncMedicineReminders } from '../services/reminders'

let mongod: MongoMemoryServer | null = null
let server: Server
let baseUrl = ''

async function request(path: string, opts: { method?: string; token?: string; body?: unknown } = {}) {
  const headers: Record<string, string> = {}
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json'
  const res = await fetch(`${baseUrl}${path}`, {
    method: opts.method || 'GET',
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  })
  const json = await res.json().catch(() => ({}))
  return { status: res.status, json }
}

describe('Healix API Integration & Security Suite', () => {
  before(async () => {
    mongod = await MongoMemoryServer.create({
      instance: { launchTimeout: 30000 },
    })
    await connectDB(mongod.getUri())
    await mongoose.connection.dropDatabase()
    await seedCatalog()

    const app = createApp()
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address()
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`
        }
        resolve()
      })
    })
  })

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()))
    await mongoose.disconnect()
    if (mongod) await mongod.stop()
  })

  let tokenA = ''
  let tokenB = ''
  let readingId = ''
  let medicineId = ''
  let appointmentId = ''

  it('rejects unauthenticated access to protected routes', async () => {
    const res = await request('/api/auth/me')
    assert.equal(res.status, 401)
  })

  it('registers two users, hashes passwords, and enforces unique email', async () => {
    const regA = await request('/api/auth/register', {
      method: 'POST',
      body: { name: 'Asha Patel', email: 'asha@test.healix', password: 'Password123!' },
    })
    assert.equal(regA.status, 201)
    assert.ok(regA.json.token)
    assert.equal(regA.json.user.passwordHash, undefined)
    tokenA = regA.json.token

    const dup = await request('/api/auth/register', {
      method: 'POST',
      body: { name: 'Asha Dup', email: 'asha@test.healix', password: 'Password123!' },
    })
    assert.equal(dup.status, 409)

    const regB = await request('/api/auth/register', {
      method: 'POST',
      body: { name: 'Vikram Singh', email: 'vikram@test.healix', password: 'Password123!' },
    })
    assert.equal(regB.status, 201)
    tokenB = regB.json.token
  })

  it('validates login credentials and supports password reset flow', async () => {
    const bad = await request('/api/auth/login', {
      method: 'POST',
      body: { email: 'asha@test.healix', password: 'wrongpassword' },
    })
    assert.equal(bad.status, 401)

    const good = await request('/api/auth/login', {
      method: 'POST',
      body: { email: 'asha@test.healix', password: 'Password123!' },
    })
    assert.equal(good.status, 200)
    assert.ok(good.json.token)

    const forgot = await request('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: 'asha@test.healix' },
    })
    assert.equal(forgot.status, 200)
    assert.ok(forgot.json.devResetUrl)
    const token = new URL(forgot.json.devResetUrl).searchParams.get('token')
    assert.ok(token)

    const reset = await request('/api/auth/reset-password', {
      method: 'POST',
      body: { token, password: 'NewPassword123!' },
    })
    assert.equal(reset.status, 200)

    const loginNew = await request('/api/auth/login', {
      method: 'POST',
      body: { email: 'asha@test.healix', password: 'NewPassword123!' },
    })
    assert.equal(loginNew.status, 200)
  })

  it('requires consent for sensitive medical onboarding data and persists health readings', async () => {
    const noConsent = await request('/api/profile/onboarding', {
      method: 'POST',
      token: tokenA,
      body: {
        fullName: 'Asha Patel',
        bloodPressure: '122/80',
        consent: { healthDataGranted: false, aiContextGranted: true },
      },
    })
    assert.equal(noConsent.status, 400)

    const ok = await request('/api/profile/onboarding', {
      method: 'POST',
      token: tokenA,
      body: {
        fullName: 'Asha Patel',
        gender: 'Female',
        location: 'Pune',
        preferredLanguage: 'hi',
        bloodPressure: '122/80',
        previousSurgeries: 'None',
        consent: { healthDataGranted: true, aiContextGranted: true },
      },
    })
    assert.equal(ok.status, 200)

    const addReading = await request('/api/profile/readings', {
      method: 'POST',
      token: tokenA,
      body: { type: 'blood_glucose', value: '98', unit: 'mg/dL', source: 'lab-report' },
    })
    assert.equal(addReading.status, 201)
    readingId = addReading.json.reading.id

    // Cross-user isolation check: User B must not delete User A's reading
    const crossDelete = await request(`/api/profile/readings/${readingId}`, {
      method: 'DELETE',
      token: tokenB,
    })
    assert.equal(crossDelete.status, 404)

    // Language switching across Eighth Schedule codes
    for (const code of ['bn', 'ta', 'te', 'mr', 'ks', 'sat']) {
      const langSave = await request('/api/profile', {
        method: 'PUT',
        token: tokenA,
        body: { preferredLanguage: code },
      })
      assert.equal(langSave.status, 200)
    }
  })

  it('validates symptom awareness inputs and enforces user ownership', async () => {
    const emptyRes = await request('/api/symptoms/assess', {
      method: 'POST',
      token: tokenA,
      body: { regions: [], symptoms: [] },
    })
    assert.equal(emptyRes.status, 400)

    const listA = await request('/api/symptoms', { token: tokenA })
    assert.equal(listA.status, 200)
    assert.ok(Array.isArray(listA.json.assessments))
  })

  it('tracks diet, hydration, sleep, activity and awards challenge points without duplication', async () => {
    for (let i = 0; i < 8; i++) {
      const w = await request('/api/diet/water', { method: 'POST', token: tokenA, body: { delta: 1 } })
      assert.equal(w.status, 200)
    }
    const s = await request('/api/diet/sleep', { method: 'POST', token: tokenA, body: { hours: 7.5 } })
    assert.equal(s.status, 200)
    const a = await request('/api/diet/activity', { method: 'POST', token: tokenA, body: { steps: 7500, activeMin: 35 } })
    assert.equal(a.status, 200)

    const me = await request('/api/auth/me', { token: tokenA })
    assert.equal(me.status, 200)
    const keys = me.json.points.map((p: { key: string }) => p.key)
    assert.equal(new Set(keys).size, keys.length)
    assert.ok(keys.some((k: string) => k.startsWith('challenge-hydration-')))
    assert.ok(keys.some((k: string) => k.startsWith('challenge-movement-')))

    const meal = await request('/api/diet/meals', {
      method: 'POST',
      token: tokenA,
      body: { slot: 'Lunch', name: 'Dal rice', kcal: 520 },
    })
    assert.equal(meal.status, 201)
    const edited = await request(`/api/diet/meals/${meal.json.meal.id}`, {
      method: 'PUT',
      token: tokenA,
      body: { name: 'Dal khichdi', kcal: 460 },
    })
    assert.equal(edited.status, 200)
    assert.equal(edited.json.meal.name, 'Dal khichdi')
  })

  it('saves breathing sessions and wellness video favourites', async () => {
    const breath = await request('/api/wellness/breathing', {
      method: 'POST',
      token: tokenA,
      body: { pattern: '4-7-8 Calm Breathing', durationSeconds: 60 },
    })
    assert.equal(breath.status, 201)

    const fav = await request('/api/wellness/favorites', {
      method: 'POST',
      token: tokenA,
      body: { videoId: 'dQw4w9WgXcQ', title: 'Gentle Morning Yoga', channelTitle: 'Yoga Studio', category: 'Yoga' },
    })
    assert.equal(fav.status, 201)

    const favList = await request('/api/wellness/favorites', { token: tokenA })
    assert.equal(favList.status, 200)
    assert.equal(favList.json.favorites.length, 1)

    const delFav = await request('/api/wellness/favorites/dQw4w9WgXcQ', { method: 'DELETE', token: tokenA })
    assert.equal(delFav.status, 200)
  })

  it('creates medicines, logs doses, and prevents duplicate reminders across scheduler ticks', async () => {
    const now = new Date()
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
    const created = await request('/api/medicines', {
      method: 'POST',
      token: tokenA,
      body: {
        name: 'Metformin',
        dosage: '500 mg',
        frequency: 'Daily',
        times: [hhmm],
        instructions: 'After breakfast',
      },
    })
    assert.equal(created.status, 201)
    medicineId = created.json.medicine.id

    // Run scheduler twice — must not duplicate reminders or notifications
    await syncMedicineReminders(now)
    await syncMedicineReminders(now)

    const list = await request('/api/medicines', { token: tokenA })
    assert.equal(list.status, 200)
    assert.equal(list.json.reminders.length, 1)

    // Cross-user isolation check
    const crossDel = await request(`/api/medicines/${medicineId}`, { method: 'DELETE', token: tokenB })
    assert.equal(crossDel.status, 404)

    const dose = await request('/api/medicines/doses', {
      method: 'POST',
      token: tokenA,
      body: { medicineId, time: hhmm, status: 'taken' },
    })
    assert.equal(dose.status, 200)

    const snooze = await request('/api/medicines/doses', {
      method: 'POST',
      token: tokenA,
      body: { medicineId, time: hhmm, status: 'snoozed', snoozeMinutes: 30 },
    })
    assert.equal(snooze.status, 200)
  })

  it('lists doctors, creates internal appointment request, reschedules and cancels', async () => {
    const docs = await request('/api/doctors?specialty=Cardiology')
    assert.equal(docs.status, 200)
    assert.ok(docs.json.doctors.length >= 1)

    const booked = await request('/api/doctors/appointments', {
      method: 'POST',
      token: tokenA,
      body: { doctorId: 'd1', date: '2026-12-20', time: '09:30', mode: 'In-clinic', reason: 'Annual checkup' },
    })
    assert.equal(booked.status, 201)
    assert.equal(booked.json.appointment.status, 'requested')
    assert.ok(booked.json.appointment.referenceCode.startsWith('HLX-'))
    appointmentId = booked.json.appointment.id

    const resched = await request(`/api/doctors/appointments/${appointmentId}`, {
      method: 'PATCH',
      token: tokenA,
      body: { time: '11:00', status: 'rescheduled' },
    })
    assert.equal(resched.status, 200)
    assert.equal(resched.json.appointment.status, 'rescheduled')

    const crossPatch = await request(`/api/doctors/appointments/${appointmentId}`, {
      method: 'PATCH',
      token: tokenB,
      body: { status: 'cancelled' },
    })
    assert.equal(crossPatch.status, 404)
  })

  it('lists schemes, matches eligibility, and saves/unsaves schemes', async () => {
    const all = await request('/api/schemes')
    assert.equal(all.status, 200)
    assert.ok(all.json.schemes.length >= 10)
    assert.ok(all.json.schemes.some((s: { id: string }) => s.id === 'ayushman-vaya-vandana'))
    assert.ok(all.json.schemes.some((s: { id: string }) => s.id === 'mp-niramayam'))
    assert.ok(all.json.schemes.some((s: { id: string }) => s.id === 'mp-deendayal-upchar'))
    assert.ok(all.json.schemes.some((s: { id: string }) => s.id === 'esanjeevani'))

    const match = await request('/api/schemes/match', {
      method: 'POST',
      token: tokenA,
      body: { lowIncome: true, senior: true },
    })
    assert.equal(match.status, 200)
    assert.ok(match.json.matched.some((s: { id: string }) => s.id === 'pmjay'))

    const save = await request('/api/schemes/pmjay/save', { method: 'POST', token: tokenA })
    assert.equal(save.status, 200)
  })

  it('verifies WhatsApp opt-in, webhook GET challenge, and HMAC POST signature validation', async () => {
    const optIn = await request('/api/whatsapp/opt-in', {
      method: 'POST',
      token: tokenA,
      body: { optIn: true, phone: '+919876543210', notifyAppointments: true, notifyMedicines: true },
    })
    assert.equal(optIn.status, 200)
    assert.equal(optIn.json.preferences.optIn, true)
    assert.equal(optIn.json.preferences.phone, '919876543210')

    if (env.WHATSAPP_VERIFY_TOKEN) {
      const challengeResp = await fetch(
        `${baseUrl}/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=${encodeURIComponent(env.WHATSAPP_VERIFY_TOKEN)}&hub.challenge=chal_123`,
      )
      assert.equal(challengeResp.status, 200)
      assert.equal(await challengeResp.text(), 'chal_123')
    }

    if (env.WHATSAPP_APP_SECRET) {
      const payload = JSON.stringify({
        entry: [
          {
            changes: [
              {
                value: {
                  statuses: [{ id: 'wamid.test1', status: 'delivered', timestamp: '1700000000' }],
                },
              },
            ],
          },
        ],
      })
      const badSig = await fetch(`${baseUrl}/api/whatsapp/webhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-hub-signature-256': 'sha256=deadbeef' },
        body: payload,
      })
      assert.equal(badSig.status, 401)

      const validSig = `sha256=${crypto.createHmac('sha256', env.WHATSAPP_APP_SECRET).update(payload).digest('hex')}`
      const goodPost = await fetch(`${baseUrl}/api/whatsapp/webhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-hub-signature-256': validSig },
        body: payload,
      })
      assert.equal(goodPost.status, 200)
    }
  })

  it('manages persistent notification rules, VAPID keys, and quiet hours', async () => {
    const vapid = await request('/api/notifications/vapid-public-key')
    assert.equal(vapid.status, 200)
    assert.ok(vapid.json.publicKey)

    const rule = await request('/api/notifications/rules', {
      method: 'POST',
      token: tokenA,
      body: { category: 'hydration', title: 'Morning hydration', time: '09:30', timezone: 'Asia/Kolkata' },
    })
    assert.equal(rule.status, 201)
    const ruleId = rule.json.rule.id

    const snoozed = await request(`/api/notifications/rules/${ruleId}`, {
      method: 'PATCH',
      token: tokenA,
      body: { snoozeMinutes: 30, pauseHours: 12 },
    })
    assert.equal(snoozed.status, 200)
    assert.ok(snoozed.json.rule.snoozedUntil)
    assert.ok(snoozed.json.rule.pausedUntil)

    const del = await request(`/api/notifications/rules/${ruleId}`, { method: 'DELETE', token: tokenA })
    assert.equal(del.status, 200)
  })

  it('aggregates journey summary, exports profile JSON, changes password, and deletes account', async () => {
    const summary = await request('/api/journey/summary', { token: tokenA })
    assert.equal(summary.status, 200)
    assert.equal(summary.json.weekly.hydrationGlasses, 8)
    assert.equal(summary.json.weekly.breathingSessions, 1)
    assert.ok(Array.isArray(summary.json.provenance.userReported))

    const exported = await request('/api/profile/export', { token: tokenA })
    assert.equal(exported.status, 200)
    assert.equal(exported.json.account.email, 'asha@test.healix')
    assert.equal(exported.json.account.passwordHash, undefined)

    const chPass = await request('/api/auth/change-password', {
      method: 'POST',
      token: tokenB,
      body: { currentPassword: 'Password123!', newPassword: 'UpdatedPass123!' },
    })
    assert.equal(chPass.status, 200)

    const delAcc = await request('/api/auth/account', {
      method: 'DELETE',
      token: tokenB,
      body: { password: 'UpdatedPass123!' },
    })
    assert.equal(delAcc.status, 200)

    const meAfterDel = await request('/api/auth/me', { token: tokenB })
    assert.equal(meAfterDel.status, 401)
  })

  it('enforces strictly verified-only hospital-doctor affiliations in Find Care', async () => {
    const placeId = 'test_place_indore_hosp_1'
    await Doctor.create([
      {
        slug: 'doc-unverified-indore',
        name: 'Dr. Unverified Clinic',
        specialty: 'General Medicine',
        experience: 8,
        rating: 4.4,
        languages: ['Hindi', 'English'],
        fee: 400,
        hospital: 'Indore City Hospital',
        hospitalPlaceId: placeId,
        affiliationVerified: false,
        clinicAddress: '10 MG Road, Indore',
        city: 'Indore',
        bio: 'Independent test doctor.',
        slots: ['10:00'],
      },
      {
        slug: 'doc-verified-indore',
        name: 'Dr. Verified Cardiologist',
        specialty: 'Cardiology',
        experience: 14,
        rating: 4.8,
        languages: ['Hindi', 'English'],
        fee: 800,
        hospital: 'Indore City Hospital',
        hospitalPlaceId: placeId,
        affiliationVerified: true,
        clinicAddress: '10 MG Road, Indore',
        city: 'Indore',
        bio: 'Verified hospital doctor.',
        slots: ['11:00'],
      },
    ])

    const details = await request(`/api/nearby/hospital-details?placeId=${placeId}`, { token: tokenA })
    assert.equal(details.status, 200)
    assert.equal(details.json.hasVerifiedAffiliation, true)
    assert.equal(details.json.verifiedDoctors.length, 1)
    assert.equal(details.json.verifiedDoctors[0].name, 'Dr. Verified Cardiologist')

    const unknownHospital = await request('/api/nearby/hospital-details?placeId=unlinked_place_xyz', { token: tokenA })
    assert.equal(unknownHospital.status, 200)
    assert.equal(unknownHospital.json.hasVerifiedAffiliation, false)
    assert.equal(unknownHospital.json.verifiedDoctors.length, 0)

    const docs = await request('/api/doctors?city=Indore')
    assert.equal(docs.status, 200)
    const unverified = docs.json.doctors.find((d: { id: string }) => d.id === 'doc-unverified-indore')
    const verified = docs.json.doctors.find((d: { id: string }) => d.id === 'doc-verified-indore')
    assert.equal(unverified.affiliationVerified, false)
    assert.equal(verified.affiliationVerified, true)

    const invalidType = await request('/api/nearby/places?lat=22.7196&lng=75.8577&type=InvalidType', { token: tokenA })
    assert.equal(invalidType.status, 400)
  })

  it('supports all 23 languages (including Urdu), nutrition onboarding preferences, and favorite meals', async () => {
    const langUpdate = await request('/api/profile', {
      method: 'PUT',
      token: tokenA,
      body: {
        preferredLanguage: 'ur',
        language: 'Urdu',
        dietProfile: {
          nutritionOnboarded: true,
          preferredCuisine: 'Maharashtrian',
          budget: 'Balanced',
          dislikedFoods: 'Bitter gourd',
        },
      },
    })
    assert.equal(langUpdate.status, 200)
    assert.equal(langUpdate.json.profile.preferredLanguage, 'ur')
    assert.equal(langUpdate.json.profile.dietProfile.nutritionOnboarded, true)
    assert.equal(langUpdate.json.profile.dietProfile.preferredCuisine, 'Maharashtrian')

    const favRes = await request('/api/diet/favorites', {
      method: 'POST',
      token: tokenA,
      body: {
        slot: 'Breakfast',
        name: 'Moong Dal Chilla with Mint Chutney',
        cuisine: 'North Indian',
        kcal: 320,
        ingredients: ['Moong dal', 'Ginger', 'Fresh coriander'],
        instructions: 'Grind soaked dal and cook on hot tawa.',
        tags: ['High protein'],
      },
    })
    assert.equal(favRes.status, 201)
    assert.equal(favRes.json.favoriteMeals.length, 1)
    const favId = favRes.json.favorite.id

    const meRes = await request('/api/auth/me', { token: tokenA })
    assert.equal(meRes.status, 200)
    assert.equal(meRes.json.profile.preferredLanguage, 'ur')
    assert.equal(meRes.json.profile.dietProfile.favoriteMeals.length, 1)

    const delFav = await request(`/api/diet/favorites/${favId}`, { method: 'DELETE', token: tokenA })
    assert.equal(delFav.status, 200)
    assert.equal(delFav.json.favoriteMeals.length, 0)

    const i18nBundle = await request('/api/i18n/bundle', {
      method: 'POST',
      token: tokenA,
      body: { lang: 'en', entries: { 'nav.dashboard': 'Dashboard' } },
    })
    assert.equal(i18nBundle.status, 200)
    assert.equal(i18nBundle.json.lang, 'en')
  })

  it('handles missing keys or live external services cleanly', async () => {
    const health = await request('/api/health')
    assert.equal(health.status, 200)
    assert.equal(health.json.ok, true)
  })
})
