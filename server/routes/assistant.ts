import fs from 'fs'
import path from 'path'
import { Router } from 'express'
import { z } from 'zod'
import { env } from '../config/env'
import { requireAuth } from '../middleware/auth'
import { HttpError } from '../middleware/errorHandler'
import { aiRateLimiter } from '../middleware/rateLimit'
import { extractDocumentText, uploadMedicalDocument } from '../middleware/upload'
import { Conversation, type IChatMessage } from '../models/Conversation'
import { Medicine, PrescriptionDocument } from '../models/Medicine'
import { SymptomAssessment } from '../models/SymptomAssessment'
import { UserProfile } from '../models/UserProfile'
import {
  detectHealthPatterns,
  generateAiWellnessInsights,
  generateConsultationSummary,
  generateDoctorVisitPrep,
  generateHealthChatReply,
  verifyHealthMyth,
} from '../services/gemini'
import { getUserSnapshot } from '../services/wellness'

const router = Router()
router.use(requireAuth)

const chatSchema = z.object({
  conversationId: z.string().optional(),
  message: z.string().trim().min(1, 'Please enter a message.').max(6000),
  lang: z
    .enum([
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
    .optional()
    .default('en'),
  attachmentId: z.string().optional(),
  includeSymptoms: z.boolean().optional().default(false),
  assessmentId: z.string().optional(),
})

router.get('/conversations', async (req, res, next) => {
  try {
    const chats = await Conversation.find({ userId: req.user!.id }).sort({ updatedAt: -1 }).limit(40).lean()
    res.json({
      conversations: chats.map((c) => ({
        id: c._id.toString(),
        title: c.title,
        language: c.language,
        createdAt: c.createdAt.getTime(),
        messages: c.messages,
      })),
    })
  } catch (err) {
    next(err)
  }
})

router.post('/upload', uploadMedicalDocument.single('file'), async (req, res, next) => {
  try {
    if (!req.file) throw new HttpError(400, 'Please attach a PDF, PNG, or JPG file.')
    const extractedText = await extractDocumentText(req.file.path, req.file.mimetype)
    const category = req.body?.category === 'prescription' ? 'prescription' : 'report'

    const doc = await PrescriptionDocument.create({
      userId: req.user!.id,
      originalName: req.file.originalname,
      storedFilename: req.file.filename,
      mimeType: req.file.mimetype,
      sizeBytes: req.file.size,
      category,
      extractedText,
    })

    res.status(201).json({
      document: {
        id: doc._id.toString(),
        name: doc.originalName,
        date: doc.uploadedAt.toISOString().slice(0, 10),
        category: doc.category,
        hasExtractedText: Boolean(extractedText),
      },
    })
  } catch (err) {
    next(err)
  }
})

router.post('/chat', aiRateLimiter, async (req, res, next) => {
  try {
    const body = chatSchema.parse(req.body)
    const userId = req.user!.id

    const [profile, attachmentDoc, linkedAssessment, recentAssessments] = await Promise.all([
      UserProfile.findOne({ userId }).lean(),
      body.attachmentId ? PrescriptionDocument.findOne({ _id: body.attachmentId, userId }).lean() : null,
      body.assessmentId ? SymptomAssessment.findOne({ _id: body.assessmentId, userId }).lean() : null,
      body.includeSymptoms && !body.assessmentId
        ? SymptomAssessment.find({ userId }).sort({ createdAt: -1 }).limit(3).lean()
        : Promise.resolve([]),
    ])

    const assessmentsForContext = linkedAssessment ? [linkedAssessment] : recentAssessments
    const symptomContext =
      assessmentsForContext.length > 0
        ? assessmentsForContext
            .map(
              (a) =>
                `[${a.createdAt.toISOString().slice(0, 10)}] Regions: ${a.regions.join(', ')} | Symptoms: ${a.symptoms.join(', ')} | Duration: ${a.duration} | Severity: ${a.severity} | Summary: ${a.report?.summary || ''}`,
            )
            .join('\n')
        : undefined

    let convo = body.conversationId
      ? await Conversation.findOne({ _id: body.conversationId, userId })
      : null

    if (!convo) {
      convo = new Conversation({
        userId,
        title: (body.message || attachmentDoc?.originalName || 'Health conversation').slice(0, 56),
        language: body.lang,
        messages: [],
      })
    }

    const userMsg = {
      role: 'user' as const,
      content: body.message,
      ts: Date.now(),
      attachment: attachmentDoc?.originalName,
      attachmentDocId: attachmentDoc?._id,
    }

    const historyForModel = [
      ...convo.messages.map((m: IChatMessage) => ({ role: m.role, content: m.content })),
      { role: 'user' as const, content: body.message },
    ]

    const reply = await generateHealthChatReply({
      messages: historyForModel,
      profile,
      lang: body.lang,
      symptomContext,
      attachment: attachmentDoc
        ? {
            filePath: path.join(env.UPLOAD_DIR, attachmentDoc.storedFilename),
            mimeType: attachmentDoc.mimeType,
            extractedText: attachmentDoc.extractedText,
            originalName: attachmentDoc.originalName,
          }
        : undefined,
    })

    const combinedTurn = `${body.message}\n${reply.content}`.toLowerCase()
    const moduleSuggestions: Array<{ type: 'symptoms' | 'diet' | 'medicines' | 'nearby'; href: string; labelKey: string }> = []

    if (/pain|ache|fever|cough|headache|stiff|dizzy|nausea|rash|swelling|throat|chest|back|knee|symptom|दर्द|बुखार|खांसी|चक्कर/.test(combinedTurn)) {
      moduleSuggestions.push({
        type: 'symptoms',
        href: `/symptoms?fromAssistant=1&concern=${encodeURIComponent(body.message.slice(0, 80))}`,
        labelKey: 'ai.connectSymptom',
      })
    }
    if (/diet|meal|food|eat|gas|bloating|acidity|digestion|protein|sugar|nutrition|breakfast|lunch|dinner|आहार|भोजन|खाना|गैस|पाचन/.test(combinedTurn)) {
      moduleSuggestions.push({
        type: 'diet',
        href: `/diet?fromAssistant=1&topic=${encodeURIComponent(body.message.slice(0, 80))}`,
        labelKey: 'ai.connectDiet',
      })
    }
    if (/medicine|tablet|pill|dose|dosage|capsule|syrup|reminder|prescription|timing|दवा|गोली|खुराक|रिमाइंडर/.test(combinedTurn)) {
      moduleSuggestions.push({
        type: 'medicines',
        href: `/medicines?fromAssistant=1&instructions=${encodeURIComponent(`From AI chat: ${body.message.slice(0, 80)}`)}`,
        labelKey: 'ai.connectMedicine',
      })
    }
    if (reply.emergencyDetected || /doctor|hospital|clinic|specialist|emergency|checkup|डॉक्टर|अस्पताल|क्लिनिक/.test(combinedTurn)) {
      const loc = profile?.location ? `&q=${encodeURIComponent(profile.location)}` : ''
      moduleSuggestions.push({
        type: 'nearby',
        href: `/nearby?fromAssistant=1${loc}${reply.emergencyDetected ? '&type=Emergency' : ''}`,
        labelKey: 'ai.connectCare',
      })
    }

    const assistantMsg = {
      role: 'assistant' as const,
      content: reply.content,
      ts: Date.now(),
      emergencyDetected: reply.emergencyDetected,
    }

    convo.messages.push(userMsg, assistantMsg)
    convo.language = body.lang
    await convo.save()

    res.json({
      conversation: {
        id: convo._id.toString(),
        title: convo.title,
        language: convo.language,
        createdAt: convo.createdAt.getTime(),
        messages: convo.messages.map((m: IChatMessage) => ({
          role: m.role,
          content: m.content,
          ts: m.ts,
          attachment: m.attachment,
          emergencyDetected: m.emergencyDetected,
        })),
      },
      emergencyDetected: reply.emergencyDetected,
      moduleSuggestions,
    })
  } catch (err) {
    next(err)
  }
})

router.delete('/conversations/:id', async (req, res, next) => {
  try {
    const deleted = await Conversation.findOneAndDelete({ _id: req.params.id, userId: req.user!.id })
    if (!deleted) throw new HttpError(404, 'Conversation not found.')
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

router.get('/insights', async (req, res, next) => {
  try {
    const userId = req.user!.id
    const lang = typeof req.query.lang === 'string' ? req.query.lang : 'en'
    const [profile, medsCount, snapshot] = await Promise.all([
      UserProfile.findOne({ userId }).lean(),
      Medicine.countDocuments({ userId, active: true }),
      getUserSnapshot(userId),
    ])

    const recentDays = Object.entries(snapshot.days)
      .sort(([a], [b]) => b.localeCompare(a))
      .slice(0, 7)
      .map(([date, d]) => ({
        date,
        water: d.water,
        sleep: d.sleep,
        steps: d.steps,
        activeMin: d.activeMin,
        mealsCount: d.meals.length,
      }))

    if (!env.GEMINI_API_KEY) {
      res.json({ source: 'missing-key', insights: [] })
      return
    }

    const result = await generateAiWellnessInsights({
      profile,
      recentDays,
      medicinesCount: medsCount,
      lang,
    })
    res.json({ source: 'gemini', insights: result.insights })
  } catch (err) {
    next(err)
  }
})

router.post('/consultation-summary', aiRateLimiter, async (req, res, next) => {
  try {
    const body = z
      .object({
        conversationId: z.string().optional(),
        lang: z.string().trim().max(12).optional().default('en'),
      })
      .parse(req.body || {})

    const userId = req.user!.id
    const [convo, symptoms, profile] = await Promise.all([
      body.conversationId
        ? Conversation.findOne({ _id: body.conversationId, userId }).lean()
        : Conversation.findOne({ userId }).sort({ updatedAt: -1 }).lean(),
      SymptomAssessment.find({ userId }).sort({ createdAt: -1 }).limit(8).lean(),
      UserProfile.findOne({ userId }).lean(),
    ])

    const result = await generateConsultationSummary({
      messages: (convo?.messages || []).map((m: IChatMessage) => ({ role: m.role, text: m.content })),
      symptoms: symptoms.map((s) => ({
        bodyPart: s.regions?.join(', '),
        symptoms: s.symptoms,
        severity: s.severity,
        createdAt: s.createdAt,
      })),
      profile,
      lang: body.lang,
    })

    res.json(result)
  } catch (err) {
    next(err)
  }
})

router.post('/patterns', aiRateLimiter, async (req, res, next) => {
  try {
    const body = z.object({ lang: z.string().trim().max(12).optional().default('en') }).parse(req.body || {})
    const userId = req.user!.id
    const [profile, snapshot, symptoms, medicines] = await Promise.all([
      UserProfile.findOne({ userId }).lean(),
      getUserSnapshot(userId),
      SymptomAssessment.find({ userId }).sort({ createdAt: -1 }).limit(12).lean(),
      Medicine.find({ userId, active: true }).lean(),
    ])

    const days = Object.entries(snapshot.days)
      .sort(([a], [b]) => b.localeCompare(a))
      .slice(0, 14)
      .map(([date, d]) => ({
        date,
        water: d.water,
        sleep: d.sleep,
        steps: d.steps,
        activeMin: d.activeMin,
        mealsCount: d.meals.length,
      }))

    const result = await detectHealthPatterns({
      profile,
      days,
      symptoms: symptoms.map((s) => ({
        regions: s.regions || [],
        symptoms: s.symptoms || [],
        severity: s.severity || 'mild',
        createdAt: s.createdAt,
      })),
      medicines: medicines.map((m) => ({ name: m.name, dosage: m.dosage, frequency: m.frequency })),
      lang: body.lang,
    })

    res.json(result)
  } catch (err) {
    next(err)
  }
})

router.post('/myth-buster', aiRateLimiter, async (req, res, next) => {
  try {
    const body = z
      .object({
        claim: z.string().trim().min(4, 'Enter a health claim or myth to verify.').max(400),
        lang: z.string().trim().max(12).optional().default('en'),
      })
      .parse(req.body)

    const profile = await UserProfile.findOne({ userId: req.user!.id }).lean()
    const result = await verifyHealthMyth({
      claim: body.claim,
      profile,
      lang: body.lang,
    })

    res.json(result)
  } catch (err) {
    next(err)
  }
})

router.post('/doctor-prep', aiRateLimiter, async (req, res, next) => {
  try {
    const body = z
      .object({
        visitGoal: z.string().trim().max(300).optional().default('General health check-up & symptom review'),
        conversationId: z.string().optional(),
        lang: z.string().trim().max(12).optional().default('en'),
      })
      .parse(req.body || {})

    const userId = req.user!.id
    const [profile, symptoms, medicines, convo] = await Promise.all([
      UserProfile.findOne({ userId }).lean(),
      SymptomAssessment.find({ userId }).sort({ createdAt: -1 }).limit(8).lean(),
      Medicine.find({ userId, active: true }).lean(),
      body.conversationId
        ? Conversation.findOne({ _id: body.conversationId, userId }).lean()
        : Conversation.findOne({ userId }).sort({ updatedAt: -1 }).lean(),
    ])

    const result = await generateDoctorVisitPrep({
      visitGoal: body.visitGoal,
      profile,
      symptoms: symptoms.map((s) => ({
        regions: s.regions || [],
        symptoms: s.symptoms || [],
        severity: s.severity || 'mild',
      })),
      medicines: medicines.map((m) => ({ name: m.name, dosage: m.dosage, frequency: m.frequency })),
      recentChat: (convo?.messages || []).map((m: IChatMessage) => ({ role: m.role, text: m.content })),
      lang: body.lang,
    })

    res.json(result)
  } catch (err) {
    next(err)
  }
})

export default router
