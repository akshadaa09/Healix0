import mongoose, { Schema, type Document } from 'mongoose'

export interface ITranslationCache extends Document {
  lang: string
  entries: Map<string, string>
  updatedAt: Date
}

const TranslationCacheSchema = new Schema<ITranslationCache>(
  {
    lang: { type: String, required: true, unique: true, index: true },
    entries: { type: Map, of: String, default: {} },
  },
  { timestamps: true },
)

export const TranslationCache =
  mongoose.models.TranslationCache || mongoose.model<ITranslationCache>('TranslationCache', TranslationCacheSchema)
