import mongoose, { Schema, type Document } from 'mongoose'

export interface IHealthReading extends Document {
  userId: mongoose.Types.ObjectId
  type: 'blood_pressure' | 'blood_glucose' | 'weight' | 'height' | 'other'
  label: string
  value: string
  unit: string
  measuredAt: Date
  source: 'self-reported' | 'lab-report' | 'clinic' | 'device'
  notes: string
  createdAt: Date
  updatedAt: Date
}

const HealthReadingSchema = new Schema<IHealthReading>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      required: true,
      enum: ['blood_pressure', 'blood_glucose', 'weight', 'height', 'other'],
    },
    label: { type: String, trim: true, maxlength: 80, default: '' },
    value: { type: String, required: true, trim: true, maxlength: 80 },
    unit: { type: String, trim: true, maxlength: 30, default: '' },
    measuredAt: { type: Date, required: true, default: Date.now },
    source: {
      type: String,
      enum: ['self-reported', 'lab-report', 'clinic', 'device'],
      default: 'self-reported',
    },
    notes: { type: String, trim: true, maxlength: 300, default: '' },
  },
  { timestamps: true },
)

HealthReadingSchema.index({ userId: 1, type: 1, measuredAt: -1 })

export const HealthReading =
  mongoose.models.HealthReading || mongoose.model<IHealthReading>('HealthReading', HealthReadingSchema)
