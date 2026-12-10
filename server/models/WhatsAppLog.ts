import mongoose, { Schema, type Document } from 'mongoose'

export interface IWhatsAppMessageLog extends Document {
  userId?: mongoose.Types.ObjectId
  toPhone: string
  category: 'appointment' | 'medicine_reminder' | 'test' | 'other'
  messageType: 'text' | 'template'
  messagePreview: string
  metaMessageId?: string
  status: 'sent' | 'delivered' | 'read' | 'failed'
  errorCode?: string
  errorMessage?: string
  dedupeKey?: string
  createdAt: Date
  updatedAt: Date
}

const WhatsAppMessageLogSchema = new Schema<IWhatsAppMessageLog>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    toPhone: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['appointment', 'medicine_reminder', 'test', 'other'],
      default: 'other',
    },
    messageType: { type: String, enum: ['text', 'template'], default: 'text' },
    messagePreview: { type: String, required: true, maxlength: 500 },
    metaMessageId: { type: String, index: true, sparse: true },
    status: { type: String, enum: ['sent', 'delivered', 'read', 'failed'], required: true },
    errorCode: { type: String },
    errorMessage: { type: String, maxlength: 500 },
    dedupeKey: { type: String },
  },
  { timestamps: true },
)

WhatsAppMessageLogSchema.index({ dedupeKey: 1 }, { unique: true, sparse: true })
WhatsAppMessageLogSchema.index({ userId: 1, createdAt: -1 })

export interface IWhatsAppWebhookEvent extends Document {
  eventKey: string
  eventType: 'status' | 'message'
  receivedAt: Date
}

const WhatsAppWebhookEventSchema = new Schema<IWhatsAppWebhookEvent>({
  eventKey: { type: String, required: true, unique: true, index: true },
  eventType: { type: String, enum: ['status', 'message'], required: true },
  receivedAt: { type: Date, default: Date.now },
})

export const WhatsAppMessageLog =
  mongoose.models.WhatsAppMessageLog ||
  mongoose.model<IWhatsAppMessageLog>('WhatsAppMessageLog', WhatsAppMessageLogSchema)

export const WhatsAppWebhookEvent =
  mongoose.models.WhatsAppWebhookEvent ||
  mongoose.model<IWhatsAppWebhookEvent>('WhatsAppWebhookEvent', WhatsAppWebhookEventSchema)
