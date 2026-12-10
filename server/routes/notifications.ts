import { Router } from 'express'
import { z } from 'zod'
import { requireAuth } from '../middleware/auth'
import { HttpError } from '../middleware/errorHandler'
import { PushSubscriptionModel, ReminderRule } from '../models/PushNotification'
import { UserProfile } from '../models/UserProfile'
import { Notification } from '../models/WellnessProgress'
import { getVapidKeys, sendWebPushToUser } from '../services/push'

const router = Router()

router.get('/vapid-public-key', async (_req, res, next) => {
  try {
    const keys = await getVapidKeys()
    res.json({ publicKey: keys.publicKey })
  } catch (err) {
    next(err)
  }
})

router.use(requireAuth)

router.get('/', async (req, res, next) => {
  try {
    const userId = req.user!.id
    const [notifications, rules, subsCount, profile] = await Promise.all([
      Notification.find({ userId }).sort({ createdAt: -1 }).limit(40).lean(),
      ReminderRule.find({ userId }).sort({ time: 1 }).lean(),
      PushSubscriptionModel.countDocuments({ userId }),
      UserProfile.findOne({ userId }).lean(),
    ])

    res.json({
      pushSubscribedCount: subsCount,
      quietHours: {
        start: profile?.quietHoursStart || '22:30',
        end: profile?.quietHoursEnd || '07:00',
        timezone: profile?.timezone || 'Asia/Kolkata',
      },
      notifications: notifications.map((n) => ({
        id: n._id.toString(),
        type: n.type,
        title: n.title,
        body: n.body,
        href: n.href,
        read: n.read,
        createdAt: n.createdAt.toISOString(),
      })),
      rules: rules.map((r) => ({
        id: r._id.toString(),
        category: r.category,
        title: r.title,
        body: r.body,
        time: r.time,
        timezone: r.timezone,
        enabled: r.enabled,
        pausedUntil: r.pausedUntil?.toISOString() || null,
        snoozedUntil: r.snoozedUntil?.toISOString() || null,
      })),
    })
  } catch (err) {
    next(err)
  }
})

router.post('/subscribe', async (req, res, next) => {
  try {
    const body = z
      .object({
        endpoint: z.string().url(),
        keys: z.object({
          p256dh: z.string().min(10),
          auth: z.string().min(6),
        }),
      })
      .parse(req.body)

    await PushSubscriptionModel.updateOne(
      { userId: req.user!.id, endpoint: body.endpoint },
      {
        $set: {
          keys: body.keys,
          userAgent: String(req.headers['user-agent'] || '').slice(0, 200),
        },
      },
      { upsert: true },
    )
    res.status(201).json({ ok: true })
  } catch (err) {
    next(err)
  }
})

router.delete('/subscribe', async (req, res, next) => {
  try {
    const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint : ''
    if (endpoint) {
      await PushSubscriptionModel.deleteOne({ userId: req.user!.id, endpoint })
    } else {
      await PushSubscriptionModel.deleteMany({ userId: req.user!.id })
    }
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

router.post('/test-push', async (req, res, next) => {
  try {
    const result = await sendWebPushToUser({
      userId: req.user!.id,
      title: 'Healix Notifications Active',
      body: 'Your persistent reminders and gentle wellness nudges are ready.',
      href: '/notifications',
      respectQuietHours: false,
    })
    if (result.deliveredCount === 0) {
      throw new HttpError(400, 'No active Web Push subscription found for this browser. Enable browser push first.')
    }
    res.json({ ok: true, deliveredCount: result.deliveredCount })
  } catch (err) {
    next(err)
  }
})

const ruleSchema = z.object({
  category: z.enum(['medicine', 'hydration', 'sleep', 'exercise', 'appointment']),
  title: z.string().trim().min(2).max(140),
  body: z.string().trim().max(300).optional().default(''),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  timezone: z.string().trim().max(60).optional().default('Asia/Kolkata'),
  enabled: z.boolean().optional().default(true),
})

router.post('/rules', async (req, res, next) => {
  try {
    const body = ruleSchema.parse(req.body)
    const rule = await ReminderRule.create({
      userId: req.user!.id,
      ...body,
    })
    res.status(201).json({
      rule: {
        id: rule._id.toString(),
        category: rule.category,
        title: rule.title,
        body: rule.body,
        time: rule.time,
        timezone: rule.timezone,
        enabled: rule.enabled,
        pausedUntil: null,
        snoozedUntil: null,
      },
    })
  } catch (err) {
    next(err)
  }
})

router.patch('/rules/:id', async (req, res, next) => {
  try {
    const body = z
      .object({
        title: z.string().trim().min(2).max(140).optional(),
        body: z.string().trim().max(300).optional(),
        time: z.string().regex(/^\d{2}:\d{2}$/).optional(),
        enabled: z.boolean().optional(),
        pauseHours: z.number().int().min(0).max(720).optional(),
        snoozeMinutes: z.number().int().min(0).max(240).optional(),
      })
      .parse(req.body)

    const update: Record<string, unknown> = {}
    if (body.title !== undefined) update.title = body.title
    if (body.body !== undefined) update.body = body.body
    if (body.time !== undefined) update.time = body.time
    if (body.enabled !== undefined) update.enabled = body.enabled
    if (body.pauseHours !== undefined) {
      update.pausedUntil = body.pauseHours > 0 ? new Date(Date.now() + body.pauseHours * 3600 * 1000) : null
    }
    if (body.snoozeMinutes !== undefined) {
      update.snoozedUntil = body.snoozeMinutes > 0 ? new Date(Date.now() + body.snoozeMinutes * 60 * 1000) : null
    }

    const rule = await ReminderRule.findOneAndUpdate(
      { _id: req.params.id, userId: req.user!.id },
      { $set: update },
      { new: true },
    )
    if (!rule) throw new HttpError(404, 'Reminder rule not found.')

    res.json({
      rule: {
        id: rule._id.toString(),
        category: rule.category,
        title: rule.title,
        body: rule.body,
        time: rule.time,
        timezone: rule.timezone,
        enabled: rule.enabled,
        pausedUntil: rule.pausedUntil?.toISOString() || null,
        snoozedUntil: rule.snoozedUntil?.toISOString() || null,
      },
    })
  } catch (err) {
    next(err)
  }
})

router.delete('/rules/:id', async (req, res, next) => {
  try {
    const deleted = await ReminderRule.findOneAndDelete({ _id: req.params.id, userId: req.user!.id })
    if (!deleted) throw new HttpError(404, 'Reminder rule not found.')
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

export default router
