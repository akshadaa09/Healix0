import mongoose, { Schema, type Document } from 'mongoose'

export interface IPointsEntry {
  key: string
  label: string
  points: number
  date: string
}

export interface IWellnessProgress extends Document {
  userId: mongoose.Types.ObjectId
  points: IPointsEntry[]
  manualChallenges: Map<string, string[]>
  recoveries: string[]
  visited: string[]
  seenBadges: string[]
  updatedAt: Date
}

const PointsEntrySchema = new Schema<IPointsEntry>(
  {
    key: { type: String, required: true },
    label: { type: String, required: true },
    points: { type: Number, required: true, min: 0 },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  },
  { _id: false },
)

const WellnessProgressSchema = new Schema<IWellnessProgress>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    points: { type: [PointsEntrySchema], default: [] },
    manualChallenges: { type: Map, of: [String], default: () => new Map() },
    recoveries: { type: [String], default: [] },
    visited: { type: [String], default: [] },
    seenBadges: { type: [String], default: [] },
  },
  { timestamps: true },
)

export interface INotification extends Document {
  userId: mongoose.Types.ObjectId
  type: 'medicine_reminder' | 'missed_dose' | 'appointment' | 'badge' | 'wellness'
  title: string
  body: string
  href?: string
  read: boolean
  dedupeKey?: string
  createdAt: Date
}

const NotificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: ['medicine_reminder', 'missed_dose', 'appointment', 'badge', 'wellness'],
      required: true,
    },
    title: { type: String, required: true, maxlength: 160 },
    body: { type: String, required: true, maxlength: 400 },
    href: { type: String },
    read: { type: Boolean, default: false },
    dedupeKey: { type: String },
  },
  { timestamps: true },
)

NotificationSchema.index({ userId: 1, dedupeKey: 1 }, { unique: true, sparse: true })
NotificationSchema.index({ userId: 1, createdAt: -1 })

export const WellnessProgress =
  mongoose.models.WellnessProgress || mongoose.model<IWellnessProgress>('WellnessProgress', WellnessProgressSchema)
export const Notification =
  mongoose.models.Notification || mongoose.model<INotification>('Notification', NotificationSchema)
