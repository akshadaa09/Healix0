import { Router } from 'express'
import { z } from 'zod'
import { env } from '../config/env'
import { requireAuth } from '../middleware/auth'
import { HttpError } from '../middleware/errorHandler'
import { UserProfile } from '../models/UserProfile'
import { WhatsAppMessageLog, WhatsAppWebhookEvent } from '../models/WhatsAppLog'
import {
  isValidWhatsAppPhone,
  isWhatsAppConfigured,
  normalizePhoneNumber,
  sendWhatsAppMessage,
  verifyWebhookSignature,
} from '../services/whatsapp'

const router = Router()

// Meta Webhook Verification (GET)
router.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode']
  const token = req.query['hub.verify_token']
  const challenge = req.query['hub.challenge']

  if (!env.WHATSAPP_VERIFY_TOKEN) {
    res.status(503).send('WHATSAPP_VERIFY_TOKEN is not configured.')
    return
  }

  if (mode === 'subscribe' && token === env.WHATSAPP_VERIFY_TOKEN && typeof challenge === 'string') {
    res.status(200).send(challenge)
    return
  }

  res.status(403).send('Webhook verification failed.')
})

// Meta Webhook Events (POST) with X-Hub-Signature-256 verification
router.post('/webhook', async (req, res, next) => {
  try {
    if (env.WHATSAPP_APP_SECRET) {
      const signature = req.headers['x-hub-signature-256']
      const rawBody = (req as unknown as { rawBody?: Buffer }).rawBody
      if (!rawBody || !verifyWebhookSignature(rawBody, typeof signature === 'string' ? signature : undefined)) {
        res.status(401).json({ error: 'Invalid webhook signature.' })
        return
      }
    }

    const body = req.body as {
      entry?: Array<{
        changes?: Array<{
          value?: {
            statuses?: Array<{
              id: string
              status: 'sent' | 'delivered' | 'read' | 'failed'
              timestamp?: string
              errors?: Array<{ code?: number; title?: string; message?: string }>
            }>
            messages?: Array<{
              id: string
              from: string
              text?: { body?: string }
            }>
          }
        }>
      }>
    }

    for (const entry of body.entry || []) {
      for (const change of entry.changes || []) {
        const val = change.value
        if (!val) continue

        for (const st of val.statuses || []) {
          const eventKey = `status:${st.id}:${st.status}:${st.timestamp || ''}`
          try {
            await WhatsAppWebhookEvent.create({ eventKey, eventType: 'status' })
          } catch {
            // Duplicate webhook event — safely skip
            continue
          }

          const errInfo = st.errors?.[0]
          await WhatsAppMessageLog.updateOne(
            { metaMessageId: st.id },
            {
              $set: {
                status: st.status,
                ...(errInfo
                  ? {
                      errorCode: errInfo.code ? String(errInfo.code) : undefined,
                      errorMessage: errInfo.message || errInfo.title,
                    }
                  : {}),
              },
            },
          )
        }

        for (const msg of val.messages || []) {
          const eventKey = `msg:${msg.id}`
          try {
            await WhatsAppWebhookEvent.create({ eventKey, eventType: 'message' })
          } catch {
            continue
          }

          const bodyText = (msg.text?.body || '').trim().toUpperCase()
          const phone = normalizePhoneNumber(msg.from || '')
          if (bodyText === 'STOP') {
            await UserProfile.updateMany(
              { 'whatsapp.phone': phone },
              { $set: { 'whatsapp.optIn': false } },
            )
          } else if (bodyText === 'START') {
            await UserProfile.updateMany(
              { 'whatsapp.phone': phone },
              { $set: { 'whatsapp.optIn': true, 'whatsapp.optedInAt': new Date() } },
            )
          }
        }
      }
    }

    res.status(200).json({ received: true })
  } catch (err) {
    next(err)
  }
})

router.get('/status', requireAuth, async (req, res, next) => {
  try {
    const [profile, logs] = await Promise.all([
      UserProfile.findOne({ userId: req.user!.id }).lean(),
      WhatsAppMessageLog.find({ userId: req.user!.id }).sort({ createdAt: -1 }).limit(15).lean(),
    ])

    res.json({
      configured: isWhatsAppConfigured(),
      hasVerifyToken: Boolean(env.WHATSAPP_VERIFY_TOKEN),
      hasAppSecret: Boolean(env.WHATSAPP_APP_SECRET),
      preferences: {
        optIn: Boolean(profile?.whatsapp?.optIn),
        phone: profile?.whatsapp?.phone || '',
        notifyAppointments: profile?.whatsapp?.notifyAppointments ?? true,
        notifyMedicines: profile?.whatsapp?.notifyMedicines ?? true,
      },
      logs: logs.map((l) => ({
        id: l._id.toString(),
        category: l.category,
        messageType: l.messageType,
        messagePreview: l.messagePreview,
        status: l.status,
        errorCode: l.errorCode,
        errorMessage: l.errorMessage,
        createdAt: l.createdAt.toISOString(),
      })),
    })
  } catch (err) {
    next(err)
  }
})

router.post('/opt-in', requireAuth, async (req, res, next) => {
  try {
    const body = z
      .object({
        optIn: z.boolean(),
        phone: z.string().trim().max(25),
        notifyAppointments: z.boolean().optional().default(true),
        notifyMedicines: z.boolean().optional().default(true),
      })
      .parse(req.body)

    const normalized = body.phone ? normalizePhoneNumber(body.phone) : ''
    if (body.optIn && !isValidWhatsAppPhone(normalized)) {
      throw new HttpError(400, 'Enter a valid WhatsApp mobile number with country code (e.g. +919876543210).')
    }

    const profile = await UserProfile.findOneAndUpdate(
      { userId: req.user!.id },
      {
        $set: {
          'whatsapp.optIn': body.optIn,
          'whatsapp.phone': normalized,
          'whatsapp.notifyAppointments': body.notifyAppointments,
          'whatsapp.notifyMedicines': body.notifyMedicines,
          ...(body.optIn ? { 'whatsapp.optedInAt': new Date() } : {}),
        },
      },
      { new: true, upsert: true },
    ).lean()

    res.json({
      preferences: {
        optIn: Boolean(profile?.whatsapp?.optIn),
        phone: profile?.whatsapp?.phone || '',
        notifyAppointments: profile?.whatsapp?.notifyAppointments ?? true,
        notifyMedicines: profile?.whatsapp?.notifyMedicines ?? true,
      },
    })
  } catch (err) {
    next(err)
  }
})

router.post('/test', requireAuth, async (req, res, next) => {
  try {
    const body = z
      .object({
        mode: z.enum(['text', 'template']).optional().default('template'),
      })
      .parse(req.body || {})

    const profile = await UserProfile.findOne({ userId: req.user!.id }).lean()
    if (!profile?.whatsapp?.optIn || !profile.whatsapp.phone) {
      throw new HttpError(400, 'Please opt in and save a valid WhatsApp phone number first.')
    }

    const result = await sendWhatsAppMessage({
      userId: req.user!.id,
      toPhone: profile.whatsapp.phone,
      category: 'test',
      ...(body.mode === 'template'
        ? { templateName: 'hello_world', templateLanguage: 'en_US' }
        : { text: 'Healix test notification: your WhatsApp reminders are connected.' }),
    })

    if (!result.sent) {
      res.status(502).json({
        sent: false,
        error: result.error,
        errorCode: result.errorCode,
      })
      return
    }

    res.json({
      sent: true,
      metaMessageId: result.metaMessageId,
      status: result.status,
    })
  } catch (err) {
    next(err)
  }
})

export default router
