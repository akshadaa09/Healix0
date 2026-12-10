import { Router } from 'express'
import { z } from 'zod'
import { requireAuth } from '../middleware/auth'
import { aiRateLimiter } from '../middleware/rateLimit'
import { SymptomAssessment } from '../models/SymptomAssessment'
import { UserProfile } from '../models/UserProfile'
import { BreathingSession, WellnessFavorite, WellnessFlowPlan } from '../models/WellnessLibrary'
import { DietPlan, SleepRecord } from '../models/WellnessLogs'
import { answerWellnessQuestionWithAi, generatePersonalizedWellnessFlow } from '../services/gemini'
import { searchWellnessVideos, type WellnessCategory } from '../services/youtube'
import { awardPointsOnce, dateKey } from '../services/wellness'

const router = Router()
router.use(requireAuth)

router.get('/videos', async (req, res, next) => {
  try {
    const category = z
      .enum(['Yoga', 'Stretching', 'Walking', 'Workouts', 'Meditation', 'Relaxation'])
      .optional()
      .default('Yoga')
      .parse(req.query.category)
    const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 100) : ''

    const result = await searchWellnessVideos({ category: category as WellnessCategory, q })
    res.json(result)
  } catch (err) {
    next(err)
  }
})

router.get('/favorites', async (req, res, next) => {
  try {
    const favs = await WellnessFavorite.find({ userId: req.user!.id }).sort({ savedAt: -1 }).lean()
    res.json({
      favorites: favs.map((f) => ({
        videoId: f.videoId,
        title: f.title,
        channelTitle: f.channelTitle,
        thumbnail: f.thumbnail,
        category: f.category,
        savedAt: f.savedAt.toISOString(),
      })),
    })
  } catch (err) {
    next(err)
  }
})

router.post('/favorites', async (req, res, next) => {
  try {
    const body = z
      .object({
        videoId: z.string().min(3).max(40),
        title: z.string().min(1).max(240),
        channelTitle: z.string().max(160).optional().default(''),
        thumbnail: z.string().max(400).optional().default(''),
        category: z.string().max(40).optional().default('Yoga'),
      })
      .parse(req.body)

    await WellnessFavorite.updateOne(
      { userId: req.user!.id, videoId: body.videoId },
      { $set: { ...body, savedAt: new Date() } },
      { upsert: true },
    )
    res.status(201).json({ ok: true })
  } catch (err) {
    next(err)
  }
})

router.delete('/favorites/:videoId', async (req, res, next) => {
  try {
    await WellnessFavorite.deleteOne({ userId: req.user!.id, videoId: req.params.videoId })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

router.get('/breathing', async (req, res, next) => {
  try {
    const sessions = await BreathingSession.find({ userId: req.user!.id }).sort({ completedAt: -1 }).limit(30).lean()
    res.json({
      sessions: sessions.map((s) => ({
        id: s._id.toString(),
        date: s.date,
        pattern: s.pattern,
        durationSeconds: s.durationSeconds,
        completedAt: s.completedAt.toISOString(),
      })),
    })
  } catch (err) {
    next(err)
  }
})

router.post('/breathing', async (req, res, next) => {
  try {
    const body = z
      .object({
        pattern: z.string().trim().min(2).max(80),
        durationSeconds: z.number().int().min(10).max(3600),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      })
      .parse(req.body)

    const date = body.date || dateKey()
    const session = await BreathingSession.create({
      userId: req.user!.id,
      date,
      pattern: body.pattern,
      durationSeconds: body.durationSeconds,
      completedAt: new Date(),
    })

    await awardPointsOnce(req.user!.id, `breathing-${date}`, 'Breathing & relaxation session', 10, date)

    res.status(201).json({
      session: {
        id: session._id.toString(),
        date: session.date,
        pattern: session.pattern,
        durationSeconds: session.durationSeconds,
        completedAt: session.completedAt.toISOString(),
      },
    })
  } catch (err) {
    next(err)
  }
})

router.get('/plan', async (req, res, next) => {
  try {
    const plan = await WellnessFlowPlan.findOne({ userId: req.user!.id }).sort({ createdAt: -1 }).lean()
    res.json({
      plan: plan
        ? {
            id: plan._id.toString(),
            title: plan.title,
            goalFocus: plan.goalFocus,
            totalMinutes: plan.totalMinutes,
            dietAlignmentNote: plan.dietAlignmentNote,
            safetyNote: plan.safetyNote,
            stepMention: plan.stepMention,
            steps: plan.steps,
            createdAt: plan.createdAt?.toISOString?.() || new Date().toISOString(),
          }
        : null,
    })
  } catch (err) {
    next(err)
  }
})

router.post('/plan/generate', aiRateLimiter, async (req, res, next) => {
  try {
    const body = z
      .object({
        goalFocus: z.string().trim().max(160).optional().default('Balanced Yoga, Exercise & Meditation'),
        totalMinutes: z.number().int().min(10).max(90).optional().default(25),
        lang: z.string().optional().default('en'),
      })
      .parse(req.body)

    const userId = req.user!.id
    const [profile, latestDiet, recentSymptoms, latestSleep] = await Promise.all([
      UserProfile.findOne({ userId }).lean(),
      DietPlan.findOne({ userId }).sort({ createdAt: -1 }).lean(),
      SymptomAssessment.find({ userId }).sort({ createdAt: -1 }).limit(3).lean(),
      SleepRecord.findOne({ userId }).sort({ date: -1 }).lean(),
    ])

    const dietPlanSummary = latestDiet
      ? `${latestDiet.dietPreference} · ${latestDiet.notes || ''} · Meals: ${(latestDiet.meals || []).map((m: { slot: string; name: string; kcal: number }) => `${m.slot}: ${m.name} (${m.kcal} kcal)`).join(', ')}`
      : undefined

    const generated = await generatePersonalizedWellnessFlow({
      profile,
      goalFocus: body.goalFocus,
      totalMinutes: body.totalMinutes,
      dietPlanSummary,
      recentSymptoms: recentSymptoms.map((s) => ({
        regions: s.regions || [],
        symptoms: s.symptoms || [],
        severity: s.severity || 'mild',
      })),
      sleepHours: latestSleep?.hours ?? null,
      lang: body.lang,
    })

    const saved = await WellnessFlowPlan.create({
      userId,
      ...generated,
    })

    res.status(201).json({
      plan: {
        id: saved._id.toString(),
        title: saved.title,
        goalFocus: saved.goalFocus,
        totalMinutes: saved.totalMinutes,
        dietAlignmentNote: saved.dietAlignmentNote,
        safetyNote: saved.safetyNote,
        stepMention: saved.stepMention,
        steps: saved.steps,
      },
    })
  } catch (err) {
    next(err)
  }
})

router.post('/ask', aiRateLimiter, async (req, res, next) => {
  try {
    const body = z
      .object({
        question: z.string().trim().min(3, 'Please enter a question.').max(500),
        lang: z.string().optional().default('en'),
      })
      .parse(req.body)

    const userId = req.user!.id
    const [profile, latestDiet, recentSymptoms] = await Promise.all([
      UserProfile.findOne({ userId }).lean(),
      DietPlan.findOne({ userId }).sort({ createdAt: -1 }).lean(),
      SymptomAssessment.find({ userId }).sort({ createdAt: -1 }).limit(3).lean(),
    ])

    const dietPlanSummary = latestDiet
      ? `${latestDiet.dietPreference} · Meals: ${(latestDiet.meals || []).map((m: { name: string }) => m.name).join(', ')}`
      : undefined

    const reply = await answerWellnessQuestionWithAi({
      question: body.question,
      profile,
      dietPlanSummary,
      recentSymptoms: recentSymptoms.map((s) => `[${s.severity}] ${s.regions.join(', ')}: ${s.symptoms.join(', ')}`),
      lang: body.lang,
    })

    res.json(reply)
  } catch (err) {
    next(err)
  }
})

export default router
