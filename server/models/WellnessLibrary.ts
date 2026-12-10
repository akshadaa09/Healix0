import mongoose, { Schema, type Document } from 'mongoose'

export interface IYouTubeCache extends Document {
  cacheKey: string
  category: string
  query: string
  videos: {
    videoId: string
    title: string
    channelTitle: string
    thumbnail: string
    publishedAt: string
    description: string
  }[]
  expiresAt: Date
  createdAt: Date
}

const YouTubeCacheSchema = new Schema<IYouTubeCache>(
  {
    cacheKey: { type: String, required: true, unique: true, index: true },
    category: { type: String, required: true },
    query: { type: String, required: true },
    videos: [
      {
        videoId: { type: String, required: true },
        title: { type: String, required: true },
        channelTitle: { type: String, required: true },
        thumbnail: { type: String, required: true },
        publishedAt: { type: String, default: '' },
        description: { type: String, default: '' },
      },
    ],
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
)

YouTubeCacheSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

export interface IWellnessFavorite extends Document {
  userId: mongoose.Types.ObjectId
  videoId: string
  title: string
  channelTitle: string
  thumbnail: string
  category: string
  savedAt: Date
}

const WellnessFavoriteSchema = new Schema<IWellnessFavorite>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    videoId: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    channelTitle: { type: String, trim: true, default: '' },
    thumbnail: { type: String, trim: true, default: '' },
    category: { type: String, trim: true, default: 'Yoga' },
    savedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
)

WellnessFavoriteSchema.index({ userId: 1, videoId: 1 }, { unique: true })

export interface IBreathingSession extends Document {
  userId: mongoose.Types.ObjectId
  date: string
  pattern: string
  durationSeconds: number
  completedAt: Date
}

const BreathingSessionSchema = new Schema<IBreathingSession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    pattern: { type: String, required: true, trim: true, maxlength: 80 },
    durationSeconds: { type: Number, required: true, min: 10, max: 3600 },
    completedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
)

BreathingSessionSchema.index({ userId: 1, date: -1 })

export interface IWellnessFlowPlan extends Document {
  userId: mongoose.Types.ObjectId
  title: string
  goalFocus: string
  totalMinutes: number
  dietAlignmentNote: string
  safetyNote: string
  stepMention: string
  steps: {
    order: number
    kind: 'exercise' | 'meditation' | 'follow_up_exercise' | 'recovery'
    title: string
    durationMin: number
    instructions: string
    transitionNote: string
    searchQuery: string
    videoCategory: 'Yoga' | 'Stretching' | 'Walking' | 'Workouts' | 'Meditation' | 'Relaxation'
  }[]
}

const WellnessFlowPlanSchema = new Schema<IWellnessFlowPlan>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, default: '' },
    goalFocus: { type: String, default: '' },
    totalMinutes: { type: Number, default: 25 },
    dietAlignmentNote: { type: String, default: '' },
    safetyNote: { type: String, default: '' },
    stepMention: { type: String, default: '' },
    steps: [
      {
        order: { type: Number, required: true },
        kind: {
          type: String,
          enum: ['exercise', 'meditation', 'follow_up_exercise', 'recovery'],
          default: 'exercise',
        },
        title: { type: String, required: true },
        durationMin: { type: Number, default: 5 },
        instructions: { type: String, default: '' },
        transitionNote: { type: String, default: '' },
        searchQuery: { type: String, default: '' },
        videoCategory: {
          type: String,
          enum: ['Yoga', 'Stretching', 'Walking', 'Workouts', 'Meditation', 'Relaxation'],
          default: 'Yoga',
        },
      },
    ],
  },
  { timestamps: true },
)
WellnessFlowPlanSchema.index({ userId: 1, createdAt: -1 })

export const YouTubeCache =
  mongoose.models.YouTubeCache || mongoose.model<IYouTubeCache>('YouTubeCache', YouTubeCacheSchema)
export const WellnessFavorite =
  mongoose.models.WellnessFavorite || mongoose.model<IWellnessFavorite>('WellnessFavorite', WellnessFavoriteSchema)
export const BreathingSession =
  mongoose.models.BreathingSession || mongoose.model<IBreathingSession>('BreathingSession', BreathingSessionSchema)
export const WellnessFlowPlan =
  mongoose.models.WellnessFlowPlan || mongoose.model<IWellnessFlowPlan>('WellnessFlowPlan', WellnessFlowPlanSchema)
