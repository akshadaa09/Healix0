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
  app.listen(env.PORT, () => {
    console.log(`[Healix API] Express server listening on http://127.0.0.1:${env.PORT}`)
  })
}

start()
