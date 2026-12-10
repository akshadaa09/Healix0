import mongoose, { Schema, type Document } from 'mongoose'

export interface IChatMessage {
  _id?: mongoose.Types.ObjectId
  role: 'user' | 'assistant'
  content: string
  ts: number
  attachment?: string
  attachmentDocId?: mongoose.Types.ObjectId
  emergencyDetected?: boolean
}

export interface IConversation extends Document {
  userId: mongoose.Types.ObjectId
  title: string
  language: string
  messages: IChatMessage[]
  createdAt: Date
  updatedAt: Date
}

const ChatMessageSchema = new Schema<IChatMessage>(
  {
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true, maxlength: 20000 },
    ts: { type: Number, required: true, default: () => Date.now() },
    attachment: { type: String, trim: true, maxlength: 255 },
    attachmentDocId: { type: Schema.Types.ObjectId, ref: 'PrescriptionDocument' },
    emergencyDetected: { type: Boolean, default: false },
  },
  { _id: true },
)

const ConversationSchema = new Schema<IConversation>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    language: { type: String, default: 'en' },
    messages: { type: [ChatMessageSchema], default: [] },
  },
  { timestamps: true },
)

ConversationSchema.index({ userId: 1, updatedAt: -1 })

export const Conversation =
  mongoose.models.Conversation || mongoose.model<IConversation>('Conversation', ConversationSchema)
