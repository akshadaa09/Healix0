import crypto from 'crypto'
import bcrypt from 'bcryptjs'
import { Router } from 'express'
import { z } from 'zod'
import { env } from '../config/env'
import { clearAuthCookie, requireAuth, setAuthCookie, signAuthToken } from '../middleware/auth'
import { HttpError } from '../middleware/errorHandler'
import { authRateLimiter } from '../middleware/rateLimit'
import { Appointment } from '../models/Doctor'
import { Conversation, type IChatMessage } from '../models/Conversation'
import { HealthReading } from '../models/HealthReading'
import { Medicine, PrescriptionDocument } from '../models/Medicine'
import { SavedScheme } from '../models/Scheme'
import { SymptomAssessment } from '../models/SymptomAssessment'
import { User } from '../models/User'
import { UserProfile } from '../models/UserProfile'
import { ActivityRecord, DietPlan, LifestyleRoutinePlan, MealLog, SleepRecord, WaterIntake } from '../models/WellnessLogs'
import { BreathingSession, WellnessFavorite, WellnessFlowPlan } from '../models/WellnessLibrary'
import { PushSubscriptionModel, ReminderRule } from '../models/PushNotification'
import { WhatsAppMessageLog } from '../models/WhatsAppLog'
import { Notification, WellnessProgress } from '../models/WellnessProgress'
import fs from 'fs'
import path from 'path'
import { syncMedicineReminders } from '../services/reminders'
import { ensureProgress, getUserSnapshot } from '../services/wellness'

const router = Router()

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your full name.').max(120),
  email: z.string().trim().email('Please enter a valid email address.').toLowerCase(),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
})

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').toLowerCase(),
  password: z.string().min(1, 'Please enter your password.'),
  remember: z.boolean().optional().default(true),
})

const forgotSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').toLowerCase(),
})

const resetSchema = z.object({
  token: z.string().min(10, 'Invalid reset token.'),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
})

router.post('/register', authRateLimiter, async (req, res, next) => {
  try {
    const body = registerSchema.parse(req.body)
    const exists = await User.findOne({ email: body.email }).lean()
    if (exists) {
      throw new HttpError(409, 'An account with this email already exists.')
    }

    const passwordHash = await bcrypt.hash(body.password, 10)
    const user = await User.create({
      name: body.name,
      email: body.email,
      passwordHash,
      lastLoginAt: new Date(),
    })

    await Promise.all([
      UserProfile.create({
        userId: user._id,
        fullName: body.name,
        onboarded: false,
      }),
      ensureProgress(user._id.toString()),
    ])

    const token = signAuthToken({ id: user._id.toString(), email: user.email, role: user.role }, true)
    setAuthCookie(res, token, true)

    res.status(201).json({
      token,
      user: { id: user._id.toString(), name: user.name, email: user.email, role: user.role },
    })
  } catch (err) {
    next(err)
  }
})

router.post('/login', authRateLimiter, async (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body)
    const user = await User.findOne({ email: body.email }).select('+passwordHash')
    if (!user) {
      throw new HttpError(401, 'Email or password is incorrect.')
    }

    const valid = await bcrypt.compare(body.password, user.passwordHash)
    if (!valid) {
      throw new HttpError(401, 'Email or password is incorrect.')
    }

    user.lastLoginAt = new Date()
    await user.save()

    const token = signAuthToken(
      { id: user._id.toString(), email: user.email, role: user.role },
      body.remember,
    )
    setAuthCookie(res, token, body.remember)

    res.json({
      token,
      user: { id: user._id.toString(), name: user.name, email: user.email, role: user.role },
    })
  } catch (err) {
    next(err)
  }
})

router.post('/logout', (_req, res) => {
  clearAuthCookie(res)
  res.json({ ok: true })
})

router.post('/forgot-password', authRateLimiter, async (req, res, next) => {
  try {
    const body = forgotSchema.parse(req.body)
    const user = await User.findOne({ email: body.email })

    let devResetUrl: string | undefined
    if (user) {
      const rawToken = crypto.randomBytes(32).toString('hex')
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex')
      user.resetPasswordTokenHash = tokenHash
      user.resetPasswordExpires = new Date(Date.now() + 30 * 60 * 1000) // 30 minutes
      await user.save()

      const resetUrl = `${env.FRONTEND_URL}/reset-password?token=${rawToken}`
      if (!env.IS_PROD && !env.SMTP_HOST) {
        // Return link in dev mode when no SMTP server is configured so local flows can be verified end-to-end
        devResetUrl = resetUrl
      }
    }

    res.json({
      ok: true,
      message: 'If an account exists for this email, a password reset link has been generated.',
      ...(devResetUrl ? { devResetUrl } : {}),
    })
  } catch (err) {
    next(err)
  }
})

router.post('/reset-password', authRateLimiter, async (req, res, next) => {
  try {
    const body = resetSchema.parse(req.body)
    const tokenHash = crypto.createHash('sha256').update(body.token).digest('hex')

    const user = await User.findOne({
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpires: { $gt: new Date() },
    }).select('+resetPasswordTokenHash +resetPasswordExpires +passwordHash')

    if (!user) {
      throw new HttpError(400, 'This reset link is invalid or has expired.')
    }

    user.passwordHash = await bcrypt.hash(body.password, 10)
    user.resetPasswordTokenHash = undefined
    user.resetPasswordExpires = undefined
    await user.save()

    res.json({ ok: true, message: 'Password updated successfully. You can now log in.' })
  } catch (err) {
    next(err)
  }
})

router.post('/change-password', requireAuth, async (req, res, next) => {
  try {
    const body = z
      .object({
        currentPassword: z.string().min(1, 'Enter your current password.'),
        newPassword: z.string().min(8, 'New password must be at least 8 characters.').max(128),
      })
      .parse(req.body)

    const user = await User.findById(req.user!.id).select('+passwordHash')
    if (!user) throw new HttpError(404, 'Account not found.')

    const valid = await bcrypt.compare(body.currentPassword, user.passwordHash)
    if (!valid) throw new HttpError(400, 'Current password is incorrect.')

    user.passwordHash = await bcrypt.hash(body.newPassword, 10)
    await user.save()
    res.json({ ok: true, message: 'Password changed successfully.' })
  } catch (err) {
    next(err)
  }
})

router.delete('/account', requireAuth, async (req, res, next) => {
  try {
    const body = z.object({ password: z.string().min(1, 'Confirm your password to delete your account.') }).parse(req.body)
    const userId = req.user!.id
    const user = await User.findById(userId).select('+passwordHash')
    if (!user) throw new HttpError(404, 'Account not found.')

    const valid = await bcrypt.compare(body.password, user.passwordHash)
    if (!valid) throw new HttpError(400, 'Incorrect password.')

    const docs = await PrescriptionDocument.find({ userId }).lean()
    for (const doc of docs) {
      const fullPath = path.resolve(env.UPLOAD_DIR, doc.storedFilename)
      if (fullPath.startsWith(env.UPLOAD_DIR) && fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath)
      }
    }

    await Promise.all([
      UserProfile.deleteMany({ userId }),
      HealthReading.deleteMany({ userId }),
      Conversation.deleteMany({ userId }),
      WaterIntake.deleteMany({ userId }),
      SleepRecord.deleteMany({ userId }),
      ActivityRecord.deleteMany({ userId }),
      MealLog.deleteMany({ userId }),
      DietPlan.deleteMany({ userId }),
      LifestyleRoutinePlan.deleteMany({ userId }),
      Medicine.deleteMany({ userId }),
      PrescriptionDocument.deleteMany({ userId }),
      Appointment.deleteMany({ userId }),
      SavedScheme.deleteMany({ userId }),
      SymptomAssessment.deleteMany({ userId }),
      WellnessProgress.deleteMany({ userId }),
      Notification.deleteMany({ userId }),
      WellnessFavorite.deleteMany({ userId }),
      WellnessFlowPlan.deleteMany({ userId }),
      BreathingSession.deleteMany({ userId }),
      PushSubscriptionModel.deleteMany({ userId }),
      ReminderRule.deleteMany({ userId }),
      WhatsAppMessageLog.deleteMany({ userId }),
      User.deleteOne({ _id: userId }),
    ])

    clearAuthCookie(res)
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id
    await syncMedicineReminders().catch(() => {})

    const [profileDoc, medicines, chats, appointments, prescriptions, savedSchemes, readings, dietPlans, notifications, symptomAssessments, snapshot] =
      await Promise.all([
        UserProfile.findOne({ userId }).lean(),
        Medicine.find({ userId, active: true }).sort({ createdAt: 1 }).lean(),
        Conversation.find({ userId }).sort({ updatedAt: -1 }).limit(30).lean(),
        Appointment.find({ userId }).sort({ date: -1, time: -1 }).lean(),
        PrescriptionDocument.find({ userId }).sort({ uploadedAt: -1 }).lean(),
        SavedScheme.find({ userId }).lean(),
        HealthReading.find({ userId }).sort({ measuredAt: -1 }).limit(50).lean(),
        DietPlan.find({ userId }).sort({ createdAt: -1 }).limit(5).lean(),
        Notification.find({ userId }).sort({ createdAt: -1 }).limit(30).lean(),
        SymptomAssessment.find({ userId }).sort({ createdAt: -1 }).limit(15).lean(),
        getUserSnapshot(userId),
      ])

    const profile = profileDoc || (await UserProfile.create({ userId, fullName: req.user!.name })).toObject()

    res.json({
      user: req.user,
      onboarded: Boolean(profile.onboarded),
      profile: {
        fullName: profile.fullName || req.user!.name,
        dob: profile.dob || '',
        age: profile.age || '',
        gender: profile.gender || '',
        location: profile.location || '',
        language: profile.language || 'English',
        preferredLanguage: profile.preferredLanguage || 'en',
        height: profile.height || '',
        weight: profile.weight || '',
        bloodGroup: profile.bloodGroup || '',
        bloodPressure: profile.bloodPressure || '',
        bloodSugar: profile.bloodSugar || '',
        heartRate: profile.heartRate || '',
        pulseRate: profile.pulseRate || '',
        bodyTemperature: profile.bodyTemperature || '',
        oxygenSaturation: profile.oxygenSaturation || '',
        allergies: profile.allergies || '',
        conditions: profile.conditions || '',
        medications: profile.medications || '',
        previousSurgeries: profile.previousSurgeries || '',
        food: profile.food || '',
        dietaryRestrictions: profile.dietaryRestrictions || '',
        sleepRoutine: profile.sleepRoutine || '',
        activityLevel: profile.activityLevel || '',
        waterIntake: profile.waterIntake || '',
        waterGoalGlasses: profile.waterGoalGlasses || 8,
        waterGlassMl: profile.waterGlassMl || 250,
        fluidRestrictionEnabled: Boolean(profile.fluidRestrictionEnabled),
        fluidRestrictionNote: profile.fluidRestrictionNote || '',
        sleepScheduleBedtime: profile.sleepScheduleBedtime || '22:30',
        sleepScheduleWakeTime: profile.sleepScheduleWakeTime || '06:30',
        quietHoursStart: profile.quietHoursStart || '22:30',
        quietHoursEnd: profile.quietHoursEnd || '07:00',
        timezone: profile.timezone || 'Asia/Kolkata',
        phone: profile.phone || '',
        email: req.user!.email || '',
        emergencyContactName: profile.emergencyContactName || '',
        emergencyContactPhone: profile.emergencyContactPhone || '',
        emergencyContactRelation: profile.emergencyContactRelation || '',
        goals: profile.goals || [],
        dietProfile: profile.dietProfile || {
          nutritionOnboarded: false,
          preferredCuisine: 'Pan-Indian',
          budget: 'Balanced',
          dislikedFoods: '',
          interactionCount: 0,
          favoriteMeals: [],
        },
        reminderSettings: profile.reminderSettings || {
          hydrationEnabled: false,
          hydrationIntervalMin: 90,
          hydrationStartTime: '08:00',
          hydrationEndTime: '21:00',
          hydrationSound: 'water-drop',
          sleepBedtimeEnabled: false,
          sleepWakeEnabled: false,
          sleepSound: 'soft-chime',
          sleepWakeSound: 'morning-bell',
          medicineAlarmEnabled: true,
          medicineSound: 'medical-beep',
          speakAlerts: true,
        },
        consent: profile.consent || { healthDataGranted: false, aiContextGranted: true, version: '1.0' },
        whatsapp: profile.whatsapp || { optIn: false, phone: '', notifyAppointments: true, notifyMedicines: true },
      },
      medicines: medicines.map((m) => ({
        id: m._id.toString(),
        name: m.name,
        dosage: m.dosage,
        frequency: m.frequency,
        times: m.times,
        instructions: m.instructions,
        startDate: m.startDate,
        endDate: m.endDate || '',
        refillDate: m.refillDate || '',
        remainingDoses: m.remainingDoses ?? null,
        remindersEnabled: m.remindersEnabled,
      })),
      chats: chats.map((c) => ({
        id: c._id.toString(),
        title: c.title,
        language: c.language,
        createdAt: c.createdAt.getTime(),
        messages: c.messages.map((msg: IChatMessage) => ({
          role: msg.role,
          content: msg.content,
          ts: msg.ts,
          attachment: msg.attachment,
          emergencyDetected: msg.emergencyDetected,
        })),
      })),
      appointments: appointments.map((a) => ({
        id: a._id.toString(),
        doctorId: a.doctorSlug,
        doctorDbId: a.doctorId ? a.doctorId.toString() : undefined,
        doctorName: a.doctorName,
        doctorSpecialty: a.doctorSpecialty,
        hospital: a.hospital,
        city: a.city,
        phone: a.phone,
        date: a.date,
        time: a.time,
        mode: a.mode,
        reason: a.reason,
        status: a.status,
        referenceCode: a.referenceCode,
      })),
      prescriptions: prescriptions.map((p) => ({
        id: p._id.toString(),
        name: p.originalName,
        date: p.uploadedAt.toISOString().slice(0, 10),
        category: p.category,
        mimeType: p.mimeType,
        sizeBytes: p.sizeBytes,
      })),
      savedSchemeSlugs: savedSchemes.map((s) => s.schemeSlug),
      healthReadings: readings.map((r) => ({
        id: r._id.toString(),
        type: r.type,
        label: r.label,
        value: r.value,
        unit: r.unit,
        measuredAt: r.measuredAt.toISOString(),
        source: r.source,
        notes: r.notes,
      })),
      dietPlans: dietPlans.map((d) => ({
        id: d._id.toString(),
        date: d.date,
        dietPreference: d.dietPreference,
        dietaryRestrictions: d.dietaryRestrictions,
        goals: d.goals,
        aiGenerated: d.aiGenerated,
        notes: d.notes,
        analysis: d.analysis || undefined,
        meals: d.meals,
      })),
      notifications: notifications.map((n) => ({
        id: n._id.toString(),
        type: n.type,
        title: n.title,
        body: n.body,
        href: n.href,
        read: n.read,
        createdAt: n.createdAt.toISOString(),
      })),
      symptomAssessments: symptomAssessments.map((s) => ({
        id: s._id.toString(),
        view: s.view,
        regions: s.regions,
        symptoms: s.symptoms,
        customDescription: s.customDescription,
        duration: s.duration,
        severity: s.severity,
        painType: s.painType,
        associatedSymptoms: s.associatedSymptoms,
        language: s.language,
        emergencyDetected: s.emergencyDetected,
        report: s.report,
        createdAt: s.createdAt.toISOString(),
      })),
      ...snapshot,
    })
  } catch (err) {
    next(err)
  }
})

export default router
