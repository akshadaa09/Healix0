import { Router } from 'express'
import { z } from 'zod'
import { i18nRateLimiter } from '../middleware/rateLimit'
import { getOrTranslateBundle, translateDynamicStrings } from '../services/i18n'

const router = Router()

const SUPPORTED_LANGS = z.enum([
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

router.post('/bundle', i18nRateLimiter, async (req, res, next) => {
  try {
    const body = z
      .object({
        lang: SUPPORTED_LANGS,
        entries: z.record(z.string(), z.string().max(1000)).default({}),
      })
      .parse(req.body)

    if (Object.keys(body.entries).length > 350) {
      res.status(400).json({ message: 'Too many keys in translation bundle request.' })
      return
    }

    const bundle = await getOrTranslateBundle(body.lang, body.entries)
    res.json({ lang: body.lang, bundle })
  } catch (err) {
    next(err)
  }
})

router.post('/translate', i18nRateLimiter, async (req, res, next) => {
  try {
    const body = z
      .object({
        lang: SUPPORTED_LANGS,
        texts: z.array(z.string().max(600)).max(30),
      })
      .parse(req.body)

    const translations = await translateDynamicStrings(body.lang, body.texts)
    res.json({ lang: body.lang, translations })
  } catch (err) {
    next(err)
  }
})

export default router
