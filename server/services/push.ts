import * as webpushMod from 'web-push'
import { env } from '../config/env'
import { isDbConnected } from '../config/db'
import { AppConfig, PushSubscriptionModel } from '../models/PushNotification'
import { UserProfile } from '../models/UserProfile'

const webpush = ((webpushMod as unknown as { default?: typeof webpushMod }).default ?? webpushMod) as typeof webpushMod

let cachedVapid: { publicKey: string; privateKey: string } | null = null

export async function getVapidKeys(): Promise<{ publicKey: string; privateKey: string }> {
  if (env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY) {
    return { publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY }
  }
  if (cachedVapid) return cachedVapid

  if (isDbConnected()) {
    const existing = await AppConfig.findOne({ key: 'vapid_keys' }).lean()
    const val = existing?.value as { publicKey?: string; privateKey?: string } | undefined
    if (val?.publicKey && val?.privateKey) {
      cachedVapid = { publicKey: val.publicKey, privateKey: val.privateKey }
      return cachedVapid
    }
    const generated = webpush.generateVAPIDKeys()
    await AppConfig.updateOne(
      { key: 'vapid_keys' },
      { $setOnInsert: { key: 'vapid_keys', value: generated } },
      { upsert: true },
    )
    cachedVapid = generated
    return generated
  }

  cachedVapid = webpush.generateVAPIDKeys()
  return cachedVapid
}

export function getLocalTimeParts(now: Date, timeZone = 'Asia/Kolkata'): { date: string; hhmm: string; minutes: number } {
  try {
    const fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
    const parts = fmt.formatToParts(now)
    const get = (t: string) => parts.find((p) => p.type === t)?.value || '00'
    const y = get('year')
    const m = get('month')
    const d = get('day')
    const h = Number(get('hour')) % 24
    const min = Number(get('minute'))
    return {
      date: `${y}-${m}-${d}`,
      hhmm: `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`,
      minutes: h * 60 + min,
    }
  } catch {
    const y = now.getFullYear()
    const m = String(now.getMonth() + 1).padStart(2, '0')
    const d = String(now.getDate()).padStart(2, '0')
    const h = now.getHours()
    const min = now.getMinutes()
    return {
      date: `${y}-${m}-${d}`,
      hhmm: `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`,
      minutes: h * 60 + min,
    }
  }
}

export function isWithinQuietHours(now: Date, start = '22:30', end = '07:00', timeZone = 'Asia/Kolkata'): boolean {
  if (!start || !end || start === end) return false
  const [sh, sm] = start.split(':').map(Number)
  const [eh, em] = end.split(':').map(Number)
  if ([sh, sm, eh, em].some(Number.isNaN)) return false

  const { minutes } = getLocalTimeParts(now, timeZone)
  const sMin = sh * 60 + sm
  const eMin = eh * 60 + em

  if (sMin < eMin) {
    return minutes >= sMin && minutes < eMin
  }
  // Overnight quiet hours (e.g. 22:30 to 07:00)
  return minutes >= sMin || minutes < eMin
}

export async function sendWebPushToUser(params: {
  userId: string
  title: string
  body: string
  href?: string
  respectQuietHours?: boolean
}): Promise<{ deliveredCount: number; skippedQuietHours?: boolean }> {
  const profile = await UserProfile.findOne({ userId: params.userId }).lean()
  if (
    params.respectQuietHours !== false &&
    profile &&
    isWithinQuietHours(
      new Date(),
      profile.quietHoursStart || '22:30',
      profile.quietHoursEnd || '07:00',
      profile.timezone || 'Asia/Kolkata',
    )
  ) {
    return { deliveredCount: 0, skippedQuietHours: true }
  }

  const subs = await PushSubscriptionModel.find({ userId: params.userId }).lean()
  if (subs.length === 0) return { deliveredCount: 0 }

  const keys = await getVapidKeys()
  webpush.setVapidDetails(env.VAPID_SUBJECT, keys.publicKey, keys.privateKey)

  const payload = JSON.stringify({
    title: params.title,
    body: params.body,
    href: params.href || '/notifications',
  })

  let deliveredCount = 0
  for (const sub of subs) {
    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: sub.keys,
        },
        payload,
      )
      deliveredCount++
    } catch (err: unknown) {
      const status = (err as { statusCode?: number })?.statusCode
      if (status === 404 || status === 410) {
        await PushSubscriptionModel.deleteOne({ _id: sub._id }).catch(() => {})
      }
    }
  }
  return { deliveredCount }
}
