import mongoose, { Schema, type Document } from 'mongoose'

export interface IAppConfig extends Document {
  key: string
  value: Record<string, unknown>
}

const AppConfigSchema = new Schema<IAppConfig>(
  {
    key: { type: String, required: true, unique: true, index: true },
    value: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true },
)

export interface IPushSubscription extends Document {
  userId: mongoose.Types.ObjectId
  endpoint: string
  keys: {
    p256dh: string
    auth: string
  }
  userAgent: string
  createdAt: Date
}

const PushSubscriptionSchema = new Schema<IPushSubscription>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    endpoint: { type: String, required: true },
    keys: {
      p256dh: { type: String, required: true },
      auth: { type: String, required: true },
    },
    userAgent: { type: String, default: '' },
  },
  { timestamps: true },
)
PushSubscriptionSchema.index({ userId: 1, endpoint: 1 }, { unique: true })

export interface IReminderRule extends Document {
  userId: mongoose.Types.ObjectId
  category: 'medicine' | 'hydration' | 'sleep' | 'exercise' | 'appointment'
  title: string
  body: string
  time: string
  timezone: string
  enabled: boolean
  pausedUntil?: Date
  snoozedUntil?: Date
  lastTriggeredDate?: string
  createdAt: Date
  updatedAt: Date
}

const ReminderRuleSchema = new Schema<IReminderRule>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    category: {
      type: String,
      enum: ['medicine', 'hydration', 'sleep', 'exercise', 'appointment'],
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    body: { type: String, trim: true, maxlength: 300, default: '' },
    time: { type: String, required: true, match: /^\d{2}:\d{2}$/ },
    timezone: { type: String, default: 'Asia/Kolkata' },
    enabled: { type: Boolean, default: true },
    pausedUntil: { type: Date },
    snoozedUntil: { type: Date },
    lastTriggeredDate: { type: String },
  },
  { timestamps: true },
)
ReminderRuleSchema.index({ userId: 1, category: 1, time: 1 })

export const AppConfig = mongoose.models.AppConfig || mongoose.model<IAppConfig>('AppConfig', AppConfigSchema)
export const PushSubscriptionModel =
  mongoose.models.PushSubscription ||
  mongoose.model<IPushSubscription>('PushSubscription', PushSubscriptionSchema)
export const ReminderRule =
  mongoose.models.ReminderRule || mongoose.model<IReminderRule>('ReminderRule', ReminderRuleSchema)
