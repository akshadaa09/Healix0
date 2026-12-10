import { Router } from 'express'
import { z } from 'zod'
import { env } from '../config/env'
import { requireAuth } from '../middleware/auth'
import { HttpError } from '../middleware/errorHandler'
import { aiRateLimiter } from '../middleware/rateLimit'
import { HealthcareScheme, SavedScheme } from '../models/Scheme'
import { explainSchemeWithAi } from '../services/gemini'
import { searchWellnessVideos } from '../services/youtube'

const router = Router()

router.get('/', async (req, res, next) => {
  try {
    const { category, q } = req.query
    const filter: Record<string, unknown> = {}
    if (typeof category === 'string' && category && category !== 'All') {
      filter.category = category
    }
    if (typeof q === 'string' && q.trim()) {
      const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
      filter.$or = [{ name: regex }, { short: regex }, { benefit: regex }, { category: regex }]
    }

    const schemes = await HealthcareScheme.find(filter).sort({ name: 1 }).lean()
    res.json({
      schemes: schemes.map((s) => ({
        id: s.slug,
        dbId: s._id.toString(),
        name: s.name,
        short: s.short,
        category: s.category,
        benefit: s.benefit,
        eligibility: s.eligibility,
        documents: s.documents,
        steps: s.steps,
        url: s.url,
        helpline: s.helpline || '',
        stateScope: s.stateScope || 'All India',
        tutorialQuery: s.tutorialQuery || '',
        sourceLabel: s.sourceLabel,
        lastVerified: s.lastVerified,
        tags: s.tags,
      })),
    })
  } catch (err) {
    next(err)
  }
})

router.post('/match', requireAuth, async (req, res, next) => {
  try {
    const answers = z
      .object({
        lowIncome: z.boolean().optional(),
        senior: z.boolean().optional(),
        pregnant: z.boolean().optional(),
        govEmployee: z.boolean().optional(),
        age: z.number().int().min(0).max(120).optional(),
      })
      .parse(req.body)

    const isSenior = Boolean(answers.senior || (answers.age !== undefined && answers.age >= 70))
    const schemes = await HealthcareScheme.find({}).lean()

    const matched = schemes
      .map((s) => {
        const reasons: string[] = []
        if (s.tags?.anyone) reasons.push('Open to all residents')
        if (answers.lowIncome && s.tags?.lowIncome) reasons.push('Matches low-income / BPL / SECC household support')
        if (isSenior && s.tags?.senior) reasons.push('Includes senior citizen (70+) coverage')
        if (answers.pregnant && s.tags?.pregnant) reasons.push('Supports maternal & antenatal care')
        if (answers.govEmployee && s.tags?.govEmployee) reasons.push('Designed for central government employees & pensioners')
        return {
          id: s.slug,
          name: s.name,
          short: s.short,
          category: s.category,
          benefit: s.benefit,
          eligibility: s.eligibility,
          documents: s.documents,
          steps: s.steps,
          url: s.url,
          sourceLabel: s.sourceLabel,
          lastVerified: s.lastVerified,
          reasons,
          score: reasons.length,
        }
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)

    res.json({
      matched,
      disclaimer:
        'Matching is informational only and does not guarantee approval. Final eligibility is verified on the official government portal or centre.',
    })
  } catch (err) {
    next(err)
  }
})

router.post('/:slug/explain', requireAuth, aiRateLimiter, async (req, res, next) => {
  try {
    const scheme = await HealthcareScheme.findOne({ slug: req.params.slug }).lean()
    if (!scheme) throw new HttpError(404, 'Scheme not found.')

    if (!env.GEMINI_API_KEY) {
      throw new HttpError(
        503,
        'Gemini API key is not configured on the server. Add GEMINI_API_KEY in .env for AI eligibility explanations.',
        'AI_NOT_CONFIGURED',
      )
    }

    const body = z
      .object({
        answers: z.record(z.string(), z.unknown()).optional().default({}),
        lang: z.string().optional().default('en'),
      })
      .parse(req.body)

    const explanation = await explainSchemeWithAi({
      schemeName: scheme.name,
      eligibility: scheme.eligibility,
      benefit: scheme.benefit,
      answers: body.answers,
      lang: body.lang,
    })

    res.json({ explanation })
  } catch (err) {
    next(err)
  }
})

router.get('/:slug/tutorials', requireAuth, async (req, res, next) => {
  try {
    const scheme = await HealthcareScheme.findOne({ slug: req.params.slug }).lean()
    if (!scheme) throw new HttpError(404, 'Scheme not found.')
    const query = scheme.tutorialQuery || `${scheme.name} official government tutorial`
    const result = await searchWellnessVideos({ category: 'Relaxation', q: query })
    res.json({ videos: result.videos.slice(0, 3), cached: result.cached })
  } catch (err) {
    next(err)
  }
})

router.post('/:slug/save', requireAuth, async (req, res, next) => {
  try {
    const scheme = await HealthcareScheme.findOne({ slug: req.params.slug }).lean()
    if (!scheme) throw new HttpError(404, 'Scheme not found.')

    await SavedScheme.updateOne(
      { userId: req.user!.id, schemeId: scheme._id },
      { $set: { schemeSlug: scheme.slug, savedAt: new Date() } },
      { upsert: true },
    )
    res.json({ ok: true, slug: scheme.slug })
  } catch (err) {
    next(err)
  }
})

router.delete('/:slug/save', requireAuth, async (req, res, next) => {
  try {
    await SavedScheme.deleteOne({ userId: req.user!.id, schemeSlug: req.params.slug })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

export default router
