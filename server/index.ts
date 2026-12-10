import next from 'next'
import { createApp } from './app'
import { connectDB } from './config/db'
import { env } from './config/env'
import { seedCatalog } from './seed/seedData'
import { startReminderScheduler } from './services/reminders'

async function start() {
  try {
    await connectDB()
    console.log('[Healix API] Connected to MongoDB Atlas')
    await seedCatalog()
    startReminderScheduler()
  } catch (err) {
    console.error('[Healix API] Failed to connect to MongoDB Atlas:', err instanceof Error ? err.message : err)
    console.error('[Healix API] Check MONGODB_URI and Atlas Network Access (IP allowlist).')
    process.exit(1)
  }

  const app = createApp()
  const serveFrontend =
    process.argv.includes('--serve-frontend') ||
    process.env.SERVE_FRONTEND === 'true' ||
    env.IS_PROD

  if (serveFrontend) {
    const nextApp = next({ dev: false, dir: process.cwd() })
    await nextApp.prepare()
    const handle = nextApp.getRequestHandler()

    // Forward all non-/api page refreshes, App Router routes, and static assets to Next.js
    app.use((req, res) => {
      return handle(req, res)
    })

    app.listen(env.PORT, '0.0.0.0', () => {
      console.log(`[Healix] Unified Web + API server listening on http://0.0.0.0:${env.PORT}`)
    })
    return
  }

  app.listen(env.PORT, () => {
    console.log(`[Healix API] Express server listening on http://127.0.0.1:${env.PORT}`)
  })
}

start()
