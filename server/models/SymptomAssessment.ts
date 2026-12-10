import mongoose, { Schema, type Document } from 'mongoose'

export interface ISymptomAssessment extends Document {
  userId: mongoose.Types.ObjectId
  view: 'front' | 'back' | 'both'
  regions: string[]
  symptoms: string[]
  customDescription: string
  duration: string
  severity: 'mild' | 'moderate' | 'severe'
  painType: string
  associatedSymptoms: string[]
  followUpAnswers: Map<string, string>
  language: string
  emergencyDetected: boolean
  report: {
    summary: string
    possibleGeneralExplanations: string[]
    warningSigns: string[]
    selfCareGuidance: string[]
    questionsForDoctor: string[]
    urgencyLevel: 'routine' | 'prompt_medical_review' | 'urgent_emergency'
    disclaimer: string
  }
  createdAt: Date
  updatedAt: Date
}

const SymptomAssessmentSchema = new Schema<ISymptomAssessment>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    view: { type: String, enum: ['front', 'back', 'both'], default: 'front' },
    regions: { type: [String], required: true, validate: [(v: string[]) => v.length >= 1, 'Select at least one region'] },
    symptoms: { type: [String], default: [] },
    customDescription: { type: String, trim: true, maxlength: 2000, default: '' },
    duration: { type: String, trim: true, maxlength: 80, default: '1–3 days' },
    severity: { type: String, enum: ['mild', 'moderate', 'severe'], default: 'mild' },
    painType: { type: String, trim: true, maxlength: 60, default: 'none' },
    associatedSymptoms: { type: [String], default: [] },
    followUpAnswers: { type: Map, of: String, default: () => new Map() },
    language: { type: String, default: 'en' },
    emergencyDetected: { type: Boolean, default: false },
    report: {
      summary: { type: String, required: true },
      possibleGeneralExplanations: { type: [String], default: [] },
      warningSigns: { type: [String], default: [] },
      selfCareGuidance: { type: [String], default: [] },
      questionsForDoctor: { type: [String], default: [] },
      urgencyLevel: {
        type: String,
        enum: ['routine', 'prompt_medical_review', 'urgent_emergency'],
        default: 'routine',
      },
      disclaimer: { type: String, required: true },
    },
  },
  { timestamps: true },
)

SymptomAssessmentSchema.index({ userId: 1, createdAt: -1 })

export const SymptomAssessment =
  mongoose.models.SymptomAssessment ||
  mongoose.model<ISymptomAssessment>('SymptomAssessment', SymptomAssessmentSchema)
