import { Router } from 'express'
import { z } from 'zod'
import { requireAuth } from '../middleware/auth'
import { HttpError } from '../middleware/errorHandler'
import { HealthReading } from '../models/HealthReading'
import { User } from '../models/User'
import { UserProfile } from '../models/UserProfile'
import { Appointment } from '../models/Doctor'
import { Medicine, MedicineReminder, PrescriptionDocument } from '../models/Medicine'
import { ReminderRule } from '../models/PushNotification'
import { SavedScheme } from '../models/Scheme'
import { SymptomAssessment } from '../models/SymptomAssessment'
import { ActivityRecord, DietPlan, MealLog, SleepRecord, WaterIntake } from '../models/WellnessLogs'
import { BreathingSession } from '../models/WellnessLibrary'
import { WellnessProgress } from '../models/WellnessProgress'
import { awardPointsOnce, dateKey } from '../services/wellness'
import { generateDoctorReadySummary } from '../services/gemini'

const router = Router()

const LANG_ENUM = z.enum([
  'en',
  'hi',
  'as',
  'bn',
  'brx',
  'doi',
  'gu',
  'kn',
  'ks',
  'kok',
  'mai',
  'ml',
  'mni',
  'mr',
  'ne',
  'or',
  'pa',
  'sa',
  'sat',
  'sd',
  'ta',
  'te',
  'ur',
])

const SOUND_ENUM = z.enum(['soft-chime', 'water-drop', 'medical-beep', 'morning-bell'])

const profilePatchSchema = z.object({
  fullName: z.string().trim().max(120).optional(),
  dob: z.string().trim().max(20).optional(),
  age: z.string().trim().max(10).optional(),
  gender: z.enum(['', 'Prefer not to say', 'Female', 'Male', 'Non-binary', 'Other']).optional(),
  location: z.string().trim().max(160).optional(),
  language: z.string().trim().max(40).optional(),
  preferredLanguage: LANG_ENUM.optional(),
  height: z.string().trim().max(30).optional(),
  weight: z.string().trim().max(30).optional(),
  bloodGroup: z.string().trim().max(20).optional(),
  bloodPressure: z.string().trim().max(40).optional(),
  bloodSugar: z.string().trim().max(40).optional(),
  heartRate: z.string().trim().max(20).optional(),
  pulseRate: z.string().trim().max(20).optional(),
  bodyTemperature: z.string().trim().max(20).optional(),
  oxygenSaturation: z.string().trim().max(20).optional(),
  allergies: z.string().trim().max(300).optional(),
  conditions: z.string().trim().max(400).optional(),
  medications: z.string().trim().max(400).optional(),
  previousSurgeries: z.string().trim().max(400).optional(),
  food: z.string().trim().max(60).optional(),
  dietaryRestrictions: z.string().trim().max(300).optional(),
  sleepRoutine: z.string().trim().max(80).optional(),
  activityLevel: z.string().trim().max(60).optional(),
  waterIntake: z.string().trim().max(60).optional(),
  waterGoalGlasses: z.number().int().min(4).max(16).optional(),
  waterGlassMl: z.number().int().min(100).max(1000).optional(),
  fluidRestrictionEnabled: z.boolean().optional(),
  fluidRestrictionNote: z.string().trim().max(300).optional(),
  sleepScheduleBedtime: z.string().trim().max(10).optional(),
  sleepScheduleWakeTime: z.string().trim().max(10).optional(),
  quietHoursStart: z.string().trim().max(10).optional(),
  quietHoursEnd: z.string().trim().max(10).optional(),
  timezone: z.string().trim().max(60).optional(),
  phone: z.string().trim().max(30).optional(),
  emergencyContactName: z.string().trim().max(120).optional(),
  emergencyContactPhone: z.string().trim().max(30).optional(),
  emergencyContactRelation: z.string().trim().max(60).optional(),
  goals: z.array(z.string().max(80)).max(12).optional(),
  dietProfile: z
    .object({
      nutritionOnboarded: z.boolean().optional(),
      preferredCuisine: z.string().trim().max(80).optional(),
      budget: z.string().trim().max(40).optional(),
      dislikedFoods: z.string().trim().max(300).optional(),
    })
    .optional(),
  reminderSettings: z
    .object({
      hydrationEnabled: z.boolean().optional(),
      hydrationIntervalMin: z.number().int().min(30).max(240).optional(),
      hydrationStartTime: z.string().trim().regex(/^\d{2}:\d{2}$/).optional(),
      hydrationEndTime: z.string().trim().regex(/^\d{2}:\d{2}$/).optional(),
      hydrationSound: SOUND_ENUM.optional(),
      sleepBedtimeEnabled: z.boolean().optional(),
      sleepWakeEnabled: z.boolean().optional(),
      sleepSound: SOUND_ENUM.optional(),
      sleepWakeSound: SOUND_ENUM.optional(),
      medicineAlarmEnabled: z.boolean().optional(),
      medicineSound: SOUND_ENUM.optional(),
      speakAlerts: z.boolean().optional(),
      caregiverName: z.string().trim().max(120).optional(),
      caregiverPhone: z.string().trim().max(30).optional(),
      recurringVisits: z
        .array(
          z.object({
            id: z.string().min(1).max(60),
            title: z.string().trim().min(2).max(140),
            category: z.enum(['Vaccination', 'Dialysis / Kidney', 'Diagnostic Lab', 'Doctor Visit']),
            frequency: z.enum(['One-time', 'Weekly', 'Every 2 weeks', 'Monthly']),
            startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
            endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal('')).optional(),
            time: z.string().regex(/^\d{2}:\d{2}$/),
            clinic: z.string().trim().max(160).optional(),
            notes: z.string().trim().max(300).optional(),
            enabled: z.boolean(),
          }),
        )
        .max(40)
        .optional(),
    })
    .optional(),
  consent: z
    .object({
      healthDataGranted: z.boolean().optional(),
      aiContextGranted: z.boolean().optional(),
    })
    .optional(),
})

const readingSchema = z.object({
  type: z.enum(['blood_pressure', 'blood_glucose', 'weight', 'height', 'other']),
  label: z.string().trim().max(80).optional().default(''),
  value: z.string().trim().min(1, 'Please enter a reading value.').max(80),
  unit: z.string().trim().max(30).optional().default(''),
  measuredAt: z.string().optional(),
  source: z.enum(['self-reported', 'lab-report', 'clinic', 'device']).optional().default('self-reported'),
  notes: z.string().trim().max(300).optional().default(''),
})

router.use(requireAuth)

router.put('/', async (req, res, next) => {
  try {
    const patch = profilePatchSchema.parse(req.body)
    const userId = req.user!.id

    const updateObj: Record<string, unknown> = { ...patch }
    if (patch.dietProfile) {
      delete updateObj.dietProfile
      if (patch.dietProfile.nutritionOnboarded !== undefined) {
        updateObj['dietProfile.nutritionOnboarded'] = patch.dietProfile.nutritionOnboarded
      }
      if (patch.dietProfile.preferredCuisine !== undefined) {
        updateObj['dietProfile.preferredCuisine'] = patch.dietProfile.preferredCuisine
      }
      if (patch.dietProfile.budget !== undefined) {
        updateObj['dietProfile.budget'] = patch.dietProfile.budget
      }
      if (patch.dietProfile.dislikedFoods !== undefined) {
        updateObj['dietProfile.dislikedFoods'] = patch.dietProfile.dislikedFoods
      }
    }
    if (patch.reminderSettings) {
      delete updateObj.reminderSettings
      for (const [k, v] of Object.entries(patch.reminderSettings)) {
        if (v !== undefined) {
          updateObj[`reminderSettings.${k}`] = v
        }
      }
    }
    if (patch.consent) {
      delete updateObj.consent
      if (patch.consent.healthDataGranted !== undefined) {
        updateObj['consent.healthDataGranted'] = patch.consent.healthDataGranted
        if (patch.consent.healthDataGranted) updateObj['consent.consentedAt'] = new Date()
      }
      if (patch.consent.aiContextGranted !== undefined) {
        updateObj['consent.aiContextGranted'] = patch.consent.aiContextGranted
      }
    }

    const profile = await UserProfile.findOneAndUpdate(
      { userId },
      { $set: updateObj },
      { new: true, upsert: true },
    ).lean()

    // Synchronize ReminderRule records in MongoDB so Notification Centre & scheduler match profile reminderSettings
    if (patch.reminderSettings || patch.sleepScheduleBedtime || patch.sleepScheduleWakeTime) {
      const rs = profile?.reminderSettings
      const tz = profile?.timezone || 'Asia/Kolkata'
      const ops: Promise<unknown>[] = []
      if (patch.reminderSettings?.hydrationEnabled !== undefined || patch.reminderSettings?.hydrationStartTime || patch.reminderSettings?.hydrationIntervalMin) {
        ops.push(
          ReminderRule.findOneAndUpdate(
            { userId, category: 'hydration', title: 'Water intake reminder' },
            {
              $set: {
                enabled: Boolean(rs?.hydrationEnabled),
                time: rs?.hydrationStartTime || '08:00',
                body: `Every ${rs?.hydrationIntervalMin || 90} minutes — drink a glass of water`,
                timezone: tz,
              },
            },
            { upsert: true },
          ),
        )
      }
      if (patch.reminderSettings?.sleepBedtimeEnabled !== undefined || patch.sleepScheduleBedtime !== undefined) {
        const bedTime = profile?.sleepScheduleBedtime || '22:00'
        ops.push(
          ReminderRule.findOneAndUpdate(
            { userId, category: 'sleep', title: 'Bedtime sleep reminder' },
            {
              $set: {
                enabled: Boolean(rs?.sleepBedtimeEnabled),
                time: bedTime,
                body: `Bedtime wind-down scheduled for ${bedTime}`,
                timezone: tz,
              },
            },
            { upsert: true },
          ),
        )
      }
      if (patch.reminderSettings?.sleepWakeEnabled !== undefined || patch.sleepScheduleWakeTime !== undefined) {
        const wakeTime = profile?.sleepScheduleWakeTime || '06:00'
        ops.push(
          ReminderRule.findOneAndUpdate(
            { userId, category: 'sleep', title: 'Early wake-up alarm' },
            {
              $set: {
                enabled: Boolean(rs?.sleepWakeEnabled),
                time: wakeTime,
                body: `Early wake-up alarm scheduled for ${wakeTime}`,
                timezone: tz,
              },
            },
            { upsert: true },
          ),
        )
      }
      await Promise.all(ops).catch(() => {})
    }

    if (patch.fullName) {
      await User.updateOne({ _id: userId }, { $set: { name: patch.fullName } })
    }

    res.json({ profile })
  } catch (err) {
    next(err)
  }
})

router.post('/onboarding', async (req, res, next) => {
  try {
    const body = profilePatchSchema.parse(req.body)
    const userId = req.user!.id
    if (!body.fullName || body.fullName.trim().length < 2) {
      throw new HttpError(400, 'Please provide your full name.')
    }

    const updateObj: Record<string, unknown> = {
      ...body,
      onboarded: true,
    }
    delete updateObj.consent

    const hasSensitiveMedical = [
      body.bloodGroup,
      body.bloodPressure,
      body.bloodSugar,
      body.allergies,
      body.conditions,
      body.medications,
      body.previousSurgeries,
    ].some((v) => v && v !== 'unknown' && v !== 'later')

    if (hasSensitiveMedical && body.consent?.healthDataGranted === false) {
      throw new HttpError(400, 'Please confirm your consent before storing sensitive medical details, or mark them as "Add later".')
    }

    if (body.consent) {
      updateObj['consent.healthDataGranted'] = Boolean(body.consent.healthDataGranted)
      updateObj['consent.aiContextGranted'] = body.consent.aiContextGranted ?? true
      if (body.consent.healthDataGranted) updateObj['consent.consentedAt'] = new Date()
    }

    const profile = await UserProfile.findOneAndUpdate(
      { userId },
      { $set: updateObj },
      { new: true, upsert: true },
    ).lean()

    await User.updateOne({ _id: userId }, { $set: { name: body.fullName.trim() } })

    // Record initial baseline health readings with date & source when provided
    const readingOps: Promise<unknown>[] = []
    const now = new Date()
    if (body.bloodPressure && !['unknown', 'later'].includes(body.bloodPressure)) {
      readingOps.push(
        HealthReading.create({
          userId,
          type: 'blood_pressure',
          label: 'Onboarding baseline',
          value: body.bloodPressure,
          unit: 'mmHg',
          measuredAt: now,
          source: 'self-reported',
        }),
      )
    }
    if (body.bloodSugar && !['unknown', 'later'].includes(body.bloodSugar)) {
      readingOps.push(
        HealthReading.create({
          userId,
          type: 'blood_glucose',
          label: 'Onboarding baseline',
          value: body.bloodSugar,
          unit: 'mg/dL',
          measuredAt: now,
          source: 'self-reported',
        }),
      )
    }
    if (body.weight && !['unknown', 'later'].includes(body.weight)) {
      readingOps.push(
        HealthReading.create({
          userId,
          type: 'weight',
          label: 'Onboarding baseline',
          value: body.weight,
          unit: 'kg',
          measuredAt: now,
          source: 'self-reported',
        }),
      )
    }
    await Promise.all(readingOps)
    await awardPointsOnce(userId, 'onboarding', 'Completed your health profile', 50, dateKey())

    res.json({ ok: true, profile })
  } catch (err) {
    next(err)
  }
})

router.delete('/health-data', async (req, res, next) => {
  try {
    const userId = req.user!.id
    await Promise.all([
      UserProfile.updateOne(
        { userId },
        {
          $set: {
            bloodGroup: '',
            bloodPressure: '',
            bloodSugar: '',
            allergies: '',
            conditions: '',
            medications: '',
            previousSurgeries: '',
            'consent.healthDataGranted': false,
            'consent.aiContextGranted': false,
          },
        },
      ),
      HealthReading.deleteMany({ userId }),
    ])
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

router.get('/readings', async (req, res, next) => {
  try {
    const readings = await HealthReading.find({ userId: req.user!.id }).sort({ measuredAt: -1 }).limit(100).lean()
    res.json({
      readings: readings.map((r) => ({
        id: r._id.toString(),
        type: r.type,
        label: r.label,
        value: r.value,
        unit: r.unit,
        measuredAt: r.measuredAt.toISOString(),
        source: r.source,
        notes: r.notes,
      })),
    })
  } catch (err) {
    next(err)
  }
})

router.post('/readings', async (req, res, next) => {
  try {
    const body = readingSchema.parse(req.body)
    const reading = await HealthReading.create({
      userId: req.user!.id,
      type: body.type,
      label: body.label,
      value: body.value,
      unit: body.unit,
      measuredAt: body.measuredAt ? new Date(body.measuredAt) : new Date(),
      source: body.source,
      notes: body.notes,
    })

    // Sync latest reading back to summary profile fields
    const profileSync: Record<string, string> = {}
    if (body.type === 'blood_pressure') profileSync.bloodPressure = body.value
    if (body.type === 'blood_glucose') profileSync.bloodSugar = body.value
    if (body.type === 'weight') profileSync.weight = body.value
    if (body.type === 'height') profileSync.height = body.value
    if (Object.keys(profileSync).length) {
      await UserProfile.updateOne({ userId: req.user!.id }, { $set: profileSync })
    }

    res.status(201).json({
      reading: {
        id: reading._id.toString(),
        type: reading.type,
        label: reading.label,
        value: reading.value,
        unit: reading.unit,
        measuredAt: reading.measuredAt.toISOString(),
        source: reading.source,
        notes: reading.notes,
      },
    })
  } catch (err) {
    next(err)
  }
})

router.delete('/readings/:id', async (req, res, next) => {
  try {
    const deleted = await HealthReading.findOneAndDelete({ _id: req.params.id, userId: req.user!.id })
    if (!deleted) throw new HttpError(404, 'Health reading not found.')
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

router.get('/export', async (req, res, next) => {
  try {
    const userId = req.user!.id
    const [
      profile,
      readings,
      medicines,
      reminders,
      prescriptions,
      appointments,
      symptoms,
      waters,
      sleeps,
      activities,
      meals,
      dietPlans,
      breathing,
      savedSchemes,
      progress,
    ] = await Promise.all([
      UserProfile.findOne({ userId }).lean(),
      HealthReading.find({ userId }).lean(),
      Medicine.find({ userId }).lean(),
      MedicineReminder.find({ userId }).lean(),
      PrescriptionDocument.find({ userId }).select('-storedFilename').lean(),
      Appointment.find({ userId }).lean(),
      SymptomAssessment.find({ userId }).lean(),
      WaterIntake.find({ userId }).lean(),
      SleepRecord.find({ userId }).lean(),
      ActivityRecord.find({ userId }).lean(),
      MealLog.find({ userId }).lean(),
      DietPlan.find({ userId }).lean(),
      BreathingSession.find({ userId }).lean(),
      SavedScheme.find({ userId }).lean(),
      WellnessProgress.findOne({ userId }).lean(),
    ])

    res.setHeader('Content-Disposition', 'attachment; filename="healix-health-export.json"')
    res.json({
      exportedAt: new Date().toISOString(),
      account: { id: userId, name: req.user!.name, email: req.user!.email },
      profile,
      healthReadings: readings,
      medicines,
      medicineReminders: reminders,
      prescriptions,
      appointments,
      symptomAssessments: symptoms,
      wellnessLogs: { waters, sleeps, activities, meals, dietPlans, breathingSessions: breathing },
      savedSchemes,
      wellnessProgress: progress,
    })
  } catch (err) {
    next(err)
  }
})

function flagReadingStatus(type: string, value: string): 'elevated' | 'low' | 'normal' {
  const txt = String(value || '').trim()
  if (type === 'blood_pressure') {
    const m = txt.match(/(\d{2,3})\s*\/\s*(\d{2,3})/)
    if (m) {
      const sys = Number(m[1])
      const dia = Number(m[2])
      if (sys >= 140 || dia >= 90) return 'elevated'
      if (sys < 90 || dia < 60) return 'low'
    }
  } else if (type === 'blood_sugar') {
    const num = parseFloat(txt)
    if (!Number.isNaN(num)) {
      if (num >= 140) return 'elevated'
      if (num < 70) return 'low'
    }
  } else if (type === 'heart_rate') {
    const num = parseFloat(txt)
    if (!Number.isNaN(num)) {
      if (num > 100) return 'elevated'
      if (num < 50) return 'low'
    }
  }
  return 'normal'
}

router.post('/summary', async (req, res, next) => {
  try {
    const body = z.object({ lang: LANG_ENUM.optional().default('en') }).parse(req.body || {})
    const userId = req.user!.id
    const [profile, readings, medicines, symptoms, prescriptions] = await Promise.all([
      UserProfile.findOne({ userId }).lean(),
      HealthReading.find({ userId }).sort({ measuredAt: -1 }).limit(15).lean(),
      Medicine.find({ userId }).lean(),
      SymptomAssessment.find({ userId }).sort({ createdAt: -1 }).limit(10).lean(),
      PrescriptionDocument.find({ userId }).select('originalName').lean(),
    ])

    const flaggedReadings = readings.map((r) => ({
      id: r._id.toString(),
      type: r.type,
      value: r.value,
      unit: r.unit,
      measuredAt: r.measuredAt,
      status: flagReadingStatus(r.type, r.value),
    }))

    let summary = ''
    try {
      const aiRes = await generateDoctorReadySummary({
        userName: req.user!.name,
        profile,
        readings,
        medicines,
        symptoms,
        reportNames: prescriptions.map((p) => p.originalName),
        lang: body.lang,
      })
      summary = aiRes.summary
    } catch {
      const abnormal = flaggedReadings.filter((x) => x.status !== 'normal')
      summary = [
        `Patient: ${req.user!.name}`,
        `Blood Group: ${profile?.bloodGroup || 'Not set'} | Allergies: ${profile?.allergies || 'None'} | Conditions: ${profile?.conditions || 'None'}`,
        `Active Medicines: ${medicines.length ? medicines.map((m) => `${m.name} (${m.dosage})`).join(', ') : 'None'}`,
        `Flagged Readings: ${abnormal.length ? abnormal.map((a) => `${a.type} ${a.value} ${a.unit} [${a.status.toUpperCase()}]`).join(', ') : 'None'}`,
        `Uploaded Reports: ${prescriptions.length ? prescriptions.map((p) => p.originalName).join(', ') : 'None'}`,
      ].join('\n')
    }

    res.json({ summary, flaggedReadings })
  } catch (err) {
    next(err)
  }
})

export default router
