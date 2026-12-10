import fs from 'fs'
import path from 'path'
import { Router } from 'express'
import { z } from 'zod'
import { env } from '../config/env'
import { requireAuth } from '../middleware/auth'
import { HttpError } from '../middleware/errorHandler'
import { aiRateLimiter } from '../middleware/rateLimit'
import { extractDocumentText, uploadMedicalDocument } from '../middleware/upload'
import { HealthReading } from '../models/HealthReading'
import { Medicine, MedicineReminder, PrescriptionDocument } from '../models/Medicine'
import { UserProfile } from '../models/UserProfile'
import { Notification } from '../models/WellnessProgress'
import { checkMedicineInteractions, scanPrescriptionOrMedicine } from '../services/gemini'
import { syncMedicineReminders } from '../services/reminders'
import { awardPointsOnce, dateKey, ensureProgress } from '../services/wellness'

const router = Router()
router.use(requireAuth)

const medicineSchema = z.object({
  name: z.string().trim().min(2, 'Enter the medicine name.').max(140),
  dosage: z.string().trim().min(1, 'Enter the prescribed dosage.').max(140),
  frequency: z.string().trim().max(80).optional().default('Daily'),
  times: z.array(z.string().regex(/^\d{2}:\d{2}$/, 'Invalid time format (HH:MM).')).min(1).max(8),
  instructions: z.string().trim().max(300).optional().default(''),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal('')).optional(),
  refillDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal('')).optional(),
  remainingDoses: z.number().int().min(0).max(500).nullable().optional(),
  remindersEnabled: z.boolean().optional().default(true),
})

router.get('/', async (req, res, next) => {
  try {
    const userId = req.user!.id
    await syncMedicineReminders().catch(() => {})
    const [medicines, reminders, prescriptions] = await Promise.all([
      Medicine.find({ userId, active: true }).sort({ createdAt: 1 }).lean(),
      MedicineReminder.find({ userId }).sort({ scheduledDate: -1, scheduledTime: 1 }).limit(100).lean(),
      PrescriptionDocument.find({ userId }).sort({ uploadedAt: -1 }).lean(),
    ])

    res.json({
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
      reminders: reminders.map((r) => ({
        id: r._id.toString(),
        medicineId: r.medicineId.toString(),
        medicineName: r.medicineName,
        dosage: r.dosage,
        scheduledDate: r.scheduledDate,
        scheduledTime: r.scheduledTime,
        status: r.status,
      })),
      prescriptions: prescriptions.map((p) => ({
        id: p._id.toString(),
        name: p.originalName,
        date: p.uploadedAt.toISOString().slice(0, 10),
        category: p.category,
      })),
    })
  } catch (err) {
    next(err)
  }
})

router.post('/', async (req, res, next) => {
  try {
    const body = medicineSchema.parse(req.body)
    const med = await Medicine.create({
      userId: req.user!.id,
      name: body.name,
      dosage: body.dosage,
      frequency: body.frequency,
      times: Array.from(new Set(body.times)).sort(),
      instructions: body.instructions,
      startDate: body.startDate || dateKey(),
      endDate: body.endDate || undefined,
      refillDate: body.refillDate || undefined,
      remainingDoses: body.remainingDoses ?? undefined,
      remindersEnabled: body.remindersEnabled,
    })

    await syncMedicineReminders().catch(() => {})

    res.status(201).json({
      medicine: {
        id: med._id.toString(),
        name: med.name,
        dosage: med.dosage,
        frequency: med.frequency,
        times: med.times,
        instructions: med.instructions,
        startDate: med.startDate,
        endDate: med.endDate || '',
        refillDate: med.refillDate || '',
        remainingDoses: med.remainingDoses ?? null,
        remindersEnabled: med.remindersEnabled,
      },
    })
  } catch (err) {
    next(err)
  }
})

router.put('/:id', async (req, res, next) => {
  try {
    const body = medicineSchema.partial().parse(req.body)
    const update: Record<string, unknown> = { ...body }
    if (body.times) update.times = Array.from(new Set(body.times)).sort()
    if (body.endDate === '') update.endDate = undefined
    if (body.refillDate === '') update.refillDate = undefined
    if (body.remainingDoses === null) update.remainingDoses = undefined

    const med = await Medicine.findOneAndUpdate(
      { _id: req.params.id, userId: req.user!.id, active: true },
      { $set: update },
      { new: true },
    )
    if (!med) throw new HttpError(404, 'Medicine not found.')

    await syncMedicineReminders().catch(() => {})

    res.json({
      medicine: {
        id: med._id.toString(),
        name: med.name,
        dosage: med.dosage,
        frequency: med.frequency,
        times: med.times,
        instructions: med.instructions,
        startDate: med.startDate,
        endDate: med.endDate || '',
        refillDate: med.refillDate || '',
        remainingDoses: med.remainingDoses ?? null,
        remindersEnabled: med.remindersEnabled,
      },
    })
  } catch (err) {
    next(err)
  }
})

router.delete('/:id', async (req, res, next) => {
  try {
    const med = await Medicine.findOneAndUpdate(
      { _id: req.params.id, userId: req.user!.id },
      { $set: { active: false } },
      { new: true },
    )
    if (!med) throw new HttpError(404, 'Medicine not found.')
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

router.post('/doses', async (req, res, next) => {
  try {
    const body = z
      .object({
        medicineId: z.string(),
        time: z.string().regex(/^\d{2}:\d{2}$/),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        status: z.enum(['taken', 'missed', 'snoozed']).nullable(),
        snoozeMinutes: z.number().int().min(5).max(180).optional().default(30),
      })
      .parse(req.body)

    const userId = req.user!.id
    const date = body.date || dateKey()
    const med = await Medicine.findOne({ _id: body.medicineId, userId })
    if (!med) throw new HttpError(404, 'Medicine not found.')

    const prevReminder = await MedicineReminder.findOne({
      userId,
      medicineId: med._id,
      scheduledDate: date,
      scheduledTime: body.time,
    }).lean()

    const pKey = `dose-${body.medicineId}|${date}|${body.time}`
    const prog = await ensureProgress(userId)
    prog.points = prog.points.filter((p: { key: string }) => p.key !== pKey)
    await prog.save()

    if (body.status === null) {
      await MedicineReminder.findOneAndUpdate(
        { userId, medicineId: med._id, scheduledDate: date, scheduledTime: body.time },
        { $set: { status: 'pending', takenAt: undefined, snoozedUntil: undefined } },
        { upsert: true },
      )
    } else if (body.status === 'snoozed') {
      const snoozedUntil = new Date(Date.now() + body.snoozeMinutes * 60 * 1000)
      await MedicineReminder.findOneAndUpdate(
        { userId, medicineId: med._id, scheduledDate: date, scheduledTime: body.time },
        { $set: { medicineName: med.name, dosage: med.dosage, status: 'snoozed', snoozedUntil } },
        { upsert: true },
      )
    } else {
      await MedicineReminder.findOneAndUpdate(
        { userId, medicineId: med._id, scheduledDate: date, scheduledTime: body.time },
        {
          $set: {
            medicineName: med.name,
            dosage: med.dosage,
            status: body.status,
            snoozedUntil: undefined,
            ...(body.status === 'taken' ? { takenAt: new Date() } : {}),
          },
        },
        { upsert: true },
      )
      if (body.status === 'taken') {
        await awardPointsOnce(userId, pKey, 'Medicine dose logged', 5, date)
        if (prevReminder?.status !== 'taken' && typeof med.remainingDoses === 'number' && med.remainingDoses > 0) {
          med.remainingDoses = Math.max(0, med.remainingDoses - 1)
          await med.save()
          if (med.remainingDoses <= 5) {
            await syncMedicineReminders().catch(() => {})
          }
        }
      }
    }

    res.json({ ok: true, status: body.status })
  } catch (err) {
    next(err)
  }
})

router.post('/scan', aiRateLimiter, uploadMedicalDocument.single('file'), async (req, res, next) => {
  try {
    if (!req.file) throw new HttpError(400, 'Please upload a prescription or medicine strip photo/PDF.')
    const extractedText = await extractDocumentText(req.file.path, req.file.mimetype)
    const lang = typeof req.body?.lang === 'string' ? req.body.lang : 'en'

    const doc = await PrescriptionDocument.create({
      userId: req.user!.id,
      originalName: req.file.originalname,
      storedFilename: req.file.filename,
      mimeType: req.file.mimetype,
      sizeBytes: req.file.size,
      category: 'prescription',
      extractedText,
    })

    const scan = await scanPrescriptionOrMedicine({
      filePath: req.file.path,
      mimeType: req.file.mimetype,
      extractedText,
      lang,
    })

    res.status(201).json({
      document: {
        id: doc._id.toString(),
        name: doc.originalName,
        date: doc.uploadedAt.toISOString().slice(0, 10),
        category: doc.category,
      },
      candidates: scan.candidates,
      warnings: scan.warnings,
      requiresVerification: true,
    })
  } catch (err) {
    next(err)
  }
})

router.post('/prescriptions', uploadMedicalDocument.single('file'), async (req, res, next) => {
  try {
    if (!req.file) throw new HttpError(400, 'Please attach a PDF, PNG, or JPG file.')
    const extractedText = await extractDocumentText(req.file.path, req.file.mimetype)

    const doc = await PrescriptionDocument.create({
      userId: req.user!.id,
      originalName: req.file.originalname,
      storedFilename: req.file.filename,
      mimeType: req.file.mimetype,
      sizeBytes: req.file.size,
      category: 'prescription',
      extractedText,
    })

    res.status(201).json({
      prescription: {
        id: doc._id.toString(),
        name: doc.originalName,
        date: doc.uploadedAt.toISOString().slice(0, 10),
        category: doc.category,
      },
    })
  } catch (err) {
    next(err)
  }
})

router.get('/prescriptions/:id/download', async (req, res, next) => {
  try {
    const doc = await PrescriptionDocument.findOne({ _id: req.params.id, userId: req.user!.id }).lean()
    if (!doc) throw new HttpError(404, 'Document not found.')

    const fullPath = path.resolve(env.UPLOAD_DIR, doc.storedFilename)
    if (!fullPath.startsWith(env.UPLOAD_DIR) || !fs.existsSync(fullPath)) {
      throw new HttpError(404, 'File binary is unavailable on disk.')
    }

    res.setHeader('Content-Type', doc.mimeType)
    res.setHeader('Content-Disposition', `attachment; filename="${doc.originalName.replace(/"/g, '')}"`)
    fs.createReadStream(fullPath).pipe(res)
  } catch (err) {
    next(err)
  }
})

router.delete('/prescriptions/:id', async (req, res, next) => {
  try {
    const doc = await PrescriptionDocument.findOneAndDelete({ _id: req.params.id, userId: req.user!.id }).lean()
    if (!doc) throw new HttpError(404, 'Document not found.')

    const fullPath = path.resolve(env.UPLOAD_DIR, doc.storedFilename)
    if (fullPath.startsWith(env.UPLOAD_DIR) && fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath)
    }
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

router.post('/interactions', aiRateLimiter, async (req, res, next) => {
  try {
    const body = z
      .object({
        candidateName: z.string().trim().max(140).optional(),
        lang: z.string().trim().max(12).optional().default('en'),
      })
      .parse(req.body || {})

    const userId = req.user!.id
    const [medicines, profile] = await Promise.all([
      Medicine.find({ userId, active: true }).lean(),
      UserProfile.findOne({ userId }).lean(),
    ])

    if (medicines.length === 0 && !body.candidateName) {
      return res.json({
        summary: 'Add at least one medicine to run an interaction and duplicate ingredient check.',
        warnings: [],
      })
    }

    const result = await checkMedicineInteractions({
      medicines,
      candidateName: body.candidateName,
      allergies: profile?.allergies,
      conditions: profile?.conditions,
      lang: body.lang,
    })

    res.json(result)
  } catch (err) {
    next(err)
  }
})

router.post('/side-effect', async (req, res, next) => {
  try {
    const body = z
      .object({
        medicineName: z.string().trim().min(1).max(140),
        symptom: z.string().trim().min(2).max(80),
        severity: z.enum(['Mild', 'Moderate', 'Severe']).optional().default('Mild'),
        notes: z.string().trim().max(240).optional().default(''),
      })
      .parse(req.body)

    const reading = await HealthReading.create({
      userId: req.user!.id,
      type: 'other',
      label: `Side Effect · ${body.medicineName}`,
      value: `${body.symptom} (${body.severity})`.slice(0, 80),
      unit: '',
      measuredAt: new Date(),
      source: 'self-reported',
      notes: body.notes,
    })

    res.status(201).json({
      entry: {
        id: reading._id.toString(),
        label: reading.label,
        value: reading.value,
        measuredAt: reading.measuredAt,
        notes: reading.notes,
      },
    })
  } catch (err) {
    next(err)
  }
})

export default router
