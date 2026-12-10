import mongoose from 'mongoose'
import { env } from './env'

let connected = false

export async function connectDB(uri = env.MONGODB_URI): Promise<typeof mongoose> {
  if (connected && mongoose.connection.readyState === 1) {
    return mongoose
  }
  if (!uri) {
    throw new Error('MongoDB connection string (MONGODB_URI) is not configured.')
  }
  mongoose.set('strictQuery', true)
  const conn = await mongoose.connect(uri, {
    dbName: env.MONGODB_DB_NAME,
    serverSelectionTimeoutMS: 10000,
  })
  connected = true
  return conn
}

export function isDbConnected(): boolean {
  return mongoose.connection.readyState === 1
}
