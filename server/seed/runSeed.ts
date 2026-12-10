import { connectDB } from '../config/db'
import { seedCatalog, seedDemoUsers } from './seedData'

async function run() {
  await connectDB()
  await seedCatalog()
  await seedDemoUsers()
  console.log('Healix database seeded successfully.')
  process.exit(0)
}

run().catch((err) => {
  console.error('Seed failed:', err)
  process.exit(1)
})
