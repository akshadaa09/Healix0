import mongoose, { Schema, type Document } from 'mongoose'

export interface IHealthcareScheme extends Document {
  slug: string
  name: string
  short: string
  category: 'Insurance' | 'Medicines' | 'Maternal' | 'Digital' | 'Financial aid'
  benefit: string
  eligibility: string[]
  documents: string[]
  steps: string[]
  url: string
  helpline?: string
  stateScope?: string
  tutorialQuery?: string
  sourceLabel: string
  lastVerified: string
  tags: {
    lowIncome?: boolean
    pregnant?: boolean
    senior?: boolean
    anyone?: boolean
    govEmployee?: boolean
  }
}

const HealthcareSchemeSchema = new Schema<IHealthcareScheme>(
  {
    slug: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    short: { type: String, required: true },
    category: {
      type: String,
      enum: ['Insurance', 'Medicines', 'Maternal', 'Digital', 'Financial aid'],
      required: true,
      index: true,
    },
    benefit: { type: String, required: true },
    eligibility: { type: [String], default: [] },
    documents: { type: [String], default: [] },
    steps: { type: [String], default: [] },
    url: { type: String, required: true },
    helpline: { type: String, default: '' },
    stateScope: { type: String, default: 'All India' },
    tutorialQuery: { type: String, default: '' },
    sourceLabel: { type: String, default: 'Official Government Portal' },
    lastVerified: { type: String, default: '2026-12-08' },
    tags: {
      lowIncome: Boolean,
      pregnant: Boolean,
      senior: Boolean,
      anyone: Boolean,
      govEmployee: Boolean,
    },
  },
  { timestamps: true },
)

export interface ISavedScheme extends Document {
  userId: mongoose.Types.ObjectId
  schemeId: mongoose.Types.ObjectId
  schemeSlug: string
  matchReason?: string
  savedAt: Date
}

const SavedSchemeSchema = new Schema<ISavedScheme>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    schemeId: { type: Schema.Types.ObjectId, ref: 'HealthcareScheme', required: true },
    schemeSlug: { type: String, required: true },
    matchReason: { type: String, default: '' },
    savedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
)

SavedSchemeSchema.index({ userId: 1, schemeId: 1 }, { unique: true })

export const HealthcareScheme =
  mongoose.models.HealthcareScheme || mongoose.model<IHealthcareScheme>('HealthcareScheme', HealthcareSchemeSchema)
export const SavedScheme =
  mongoose.models.SavedScheme || mongoose.model<ISavedScheme>('SavedScheme', SavedSchemeSchema)
