import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { isDbConnected } from './config/db'
import { env } from './config/env'
import { errorHandler } from './middleware/errorHandler'
import { apiRateLimiter } from './middleware/rateLimit'
import assistantRoutes from './routes/assistant'
import authRoutes from './routes/auth'
import dietRoutes from './routes/diet'
import doctorRoutes from './routes/doctors'
import i18nRoutes from './routes/i18n'
import journeyRoutes from './routes/journey'
import medicineRoutes from './routes/medicines'
import nearbyRoutes from './routes/nearby'
import notificationRoutes from './routes/notifications'
import profileRoutes from './routes/profile'
import schemeRoutes from './routes/schemes'
import symptomRoutes from './routes/symptoms'
import wellnessRoutes from './routes/wellness'
import whatsappRoutes from './routes/whatsapp'
import { isWhatsAppConfigured } from './services/whatsapp'

export function createApp() {
  const app = express()
  app.set('trust proxy', 1)

  const allowedOrigins = Array.from(
    new Set(
      [env.FRONTEND_URL, process.env.RENDER_EXTERNAL_URL || '']
        .flatMap((v) => v.split(','))
        .map((v) => v.trim())
        .filter(Boolean),
    ),
  )

  app.use(
    helmet({
      contentSecurityPolicy: false, // Handled by Next.js / browser Maps scripts
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  )
  app.use(
    cors({
      origin: allowedOrigins.length <= 1 ? allowedOrigins[0] || env.FRONTEND_URL : allowedOrigins,
      credentials: true,
    }),
  )
  app.use(
    express.json({
      limit: '6mb',
      verify: (req, _res, buf) => {
        ;(req as unknown as { rawBody?: Buffer }).rawBody = buf
      },
    }),
  )
  app.use(cookieParser())
  app.use('/api', apiRateLimiter)

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'healix-api',
      dbConnected: isDbConnected(),
      geminiConfigured: Boolean(env.GEMINI_API_KEY),
      mapsConfigured: Boolean(env.GOOGLE_MAPS_SERVER_API_KEY),
      whatsappConfigured: isWhatsAppConfigured(),
      youtubeConfigured: Boolean(env.YOUTUBE_API_KEY),
      timestamp: new Date().toISOString(),
    })
  })

  app.use('/api/auth', authRoutes)
  app.use('/api/profile', profileRoutes)
  app.use('/api/assistant', assistantRoutes)
  app.use('/api/diet', dietRoutes)
  app.use('/api/medicines', medicineRoutes)
  app.use('/api/doctors', doctorRoutes)
  app.use('/api/schemes', schemeRoutes)
  app.use('/api/symptoms', symptomRoutes)
  app.use('/api/nearby', nearbyRoutes)
  app.use('/api/journey', journeyRoutes)
  app.use('/api/notifications', notificationRoutes)
  app.use('/api/wellness', wellnessRoutes)
  app.use('/api/whatsapp', whatsappRoutes)
  app.use('/api/i18n', i18nRoutes)

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' })
  })

  app.use(errorHandler)
  return app
}
