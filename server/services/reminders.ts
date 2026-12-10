import { isDbConnected } from '../config/db'
import { Medicine, MedicineReminder } from '../models/Medicine'
import { ReminderRule } from '../models/PushNotification'
import { UserProfile } from '../models/UserProfile'
import { Notification } from '../models/WellnessProgress'
import { translateDynamicStrings } from './i18n'
import { getLocalTimeParts, sendWebPushToUser } from './push'
import { sendMedicineReminderWhatsApp } from './whatsapp'

async function localizeNotificationPair(
  userIdStr: string,
  langCache: Map<string, string>,
  title: string,
  body: string,
): Promise<{ title: string; body: string }> {
  let lang = langCache.get(userIdStr)
  if (!lang) {
    const prof = await UserProfile.findOne({ userId: userIdStr }).select('preferredLanguage').lean<{ preferredLanguage?: string } | null>()
    const resolved = prof?.preferredLanguage || 'en'
    lang = resolved
    langCache.set(userIdStr, resolved)
  }
  if (!lang || lang === 'en') return { title, body }
  try {
    const map = await translateDynamicStrings(lang, [title, body])
    return { title: map[title] || title, body: map[body] || body }
  } catch {
    return { title, body }
  }
}

function todayKey(d = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export async function syncMedicineReminders(now = new Date()): Promise<void> {
  if (!isDbConnected()) return

  const date = todayKey(now)
  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  const langCache = new Map<string, string>()

  const activeMeds = await Medicine.find({
    active: true,
    remindersEnabled: true,
    startDate: { $lte: date },
    $or: [{ endDate: { $exists: false } }, { endDate: '' }, { endDate: { $gte: date } }],
  }).lean()

  for (const med of activeMeds) {
    for (const time of med.times) {
      const [h, m] = time.split(':').map(Number)
      if (Number.isNaN(h) || Number.isNaN(m)) continue
      const schedMin = h * 60 + m

      const reminder = await MedicineReminder.findOneAndUpdate(
        {
          userId: med.userId,
          medicineId: med._id,
          scheduledDate: date,
          scheduledTime: time,
        },
        {
          $setOnInsert: {
            medicineName: med.name,
            dosage: med.dosage,
            status: 'pending',
          },
        },
        { upsert: true, new: true },
      )

      if (reminder.status === 'pending' && nowMinutes >= schedMin && nowMinutes <= schedMin + 15 && !reminder.notifiedAt) {
        await MedicineReminder.updateOne({ _id: reminder._id }, { $set: { notifiedAt: now } })
        const rawTitle = `Medicine reminder: ${med.name}`
        const rawBody = `${med.dosage} scheduled for ${time}${med.instructions ? ` (${med.instructions})` : ''}.`
        const loc = await localizeNotificationPair(med.userId.toString(), langCache, rawTitle, rawBody)
        await Notification.updateOne(
          { userId: med.userId, dedupeKey: `due-${med._id}-${date}-${time}` },
          {
            $setOnInsert: {
              userId: med.userId,
              type: 'medicine_reminder',
              title: loc.title,
              body: loc.body,
              href: '/medicines',
              dedupeKey: `due-${med._id}-${date}-${time}`,
            },
          },
          { upsert: true },
        )
        await sendWebPushToUser({
          userId: med.userId.toString(),
          title: loc.title,
          body: loc.body,
          href: '/medicines',
        }).catch(() => {})
        await sendMedicineReminderWhatsApp({
          userId: med.userId.toString(),
          medicineId: med._id.toString(),
          medicineName: med.name,
          dosage: med.dosage,
          instructions: med.instructions,
          date,
          time,
        }).catch(() => {})
      }

      if (reminder.status === 'pending' && nowMinutes > schedMin + 60) {
        await MedicineReminder.updateOne({ _id: reminder._id }, { $set: { status: 'missed' } })
        const missTitle = `Missed dose check-in: ${med.name}`
        const missBody = `Your ${time} dose of ${med.name} was not logged yet. Mark it if you already took it.`
        const locMiss = await localizeNotificationPair(med.userId.toString(), langCache, missTitle, missBody)
        await Notification.updateOne(
          { userId: med.userId, dedupeKey: `missed-${med._id}-${date}-${time}` },
          {
            $setOnInsert: {
              userId: med.userId,
              type: 'missed_dose',
              title: locMiss.title,
              body: locMiss.body,
              href: '/medicines',
              dedupeKey: `missed-${med._id}-${date}-${time}`,
            },
          },
          { upsert: true },
        )
      }
    }
  }

  // Automatic database stock-out, low-stock & dosage end-date notifications (no manual button click required)
  const stockAuditMeds = await Medicine.find({
    active: true,
    $or: [
      { remainingDoses: { $lte: 5 } },
      { endDate: { $exists: true, $ne: '', $lte: date } },
      { refillDate: { $exists: true, $ne: '', $lte: date } },
    ],
  }).lean()

  for (const med of stockAuditMeds) {
    const isOutOfStock = typeof med.remainingDoses === 'number' && med.remainingDoses === 0
    const isCourseEnded = Boolean(med.endDate) && med.endDate! <= date
    const isLowStock = typeof med.remainingDoses === 'number' && med.remainingDoses > 0 && med.remainingDoses <= 5
    const isRefillDue = Boolean(med.refillDate) && med.refillDate! <= date

    if (!isOutOfStock && !isCourseEnded && !isLowStock && !isRefillDue) continue

    const statusTag = isOutOfStock ? 'out' : isCourseEnded ? 'ended' : isLowStock ? 'low' : 'refill'
    const rawTitle = isOutOfStock
      ? `Out of stock: ${med.name}`
      : isCourseEnded
        ? `Dosage period completed: ${med.name}`
        : `Restock reminder: ${med.name}`

    const reasons: string[] = []
    if (isOutOfStock) reasons.push('0 doses remaining (out of stock)')
    else if (isLowStock) reasons.push(`Only ${med.remainingDoses} dose(s) left`)
    if (isCourseEnded) reasons.push(`course end date (${med.endDate}) reached`)
    if (isRefillDue && !isCourseEnded) reasons.push(`refill date (${med.refillDate}) reached`)

    const rawBody = `${med.name} (${med.dosage}): ${reasons.join(' · ')}. Please restock or review your schedule.`
    const locStock = await localizeNotificationPair(med.userId.toString(), langCache, rawTitle, rawBody)
    const dedupeKey = `stock-${med._id}-${date}-${statusTag}`

    const res = await Notification.updateOne(
      { userId: med.userId, dedupeKey },
      {
        $setOnInsert: {
          userId: med.userId,
          type: 'medicine_reminder',
          title: locStock.title,
          body: locStock.body,
          href: '/medicines',
          dedupeKey,
        },
      },
      { upsert: true },
    )
    if (res.upsertedCount > 0) {
      await sendWebPushToUser({
        userId: med.userId.toString(),
        title: locStock.title,
        body: locStock.body,
        href: '/medicines',
      }).catch(() => {})
    }
  }

  // Persistent ReminderRule evaluation (hydration, sleep, exercise, appointment, medicine)
  const rules = await ReminderRule.find({ enabled: true }).lean()
  for (const rule of rules) {
    if (rule.pausedUntil && new Date(rule.pausedUntil) > now) continue
    if (rule.snoozedUntil && new Date(rule.snoozedUntil) > now) continue

    const local = getLocalTimeParts(now, rule.timezone || 'Asia/Kolkata')
    if (rule.lastTriggeredDate === local.date) continue

    const [rh, rm] = rule.time.split(':').map(Number)
    if (Number.isNaN(rh) || Number.isNaN(rm)) continue
    const ruleMin = rh * 60 + rm

    if (local.minutes >= ruleMin && local.minutes <= ruleMin + 15) {
      await ReminderRule.updateOne(
        { _id: rule._id },
        { $set: { lastTriggeredDate: local.date, snoozedUntil: null } },
      )
      const hrefMap: Record<string, string> = {
        medicine: '/medicines',
        hydration: '/diet?tab=hydration',
        sleep: '/diet?tab=sleep',
        exercise: '/wellness',
        appointment: '/doctors',
      }
      const notifType = rule.category === 'medicine' ? 'medicine_reminder' : rule.category === 'appointment' ? 'appointment' : 'wellness'
      const rawBody = rule.body || `Scheduled ${rule.category} reminder (${rule.time})`
      const locRule = await localizeNotificationPair(rule.userId.toString(), langCache, rule.title, rawBody)
      await Notification.updateOne(
        { userId: rule.userId, dedupeKey: `rule-${rule._id}-${local.date}` },
        {
          $setOnInsert: {
            userId: rule.userId,
            type: notifType,
            title: locRule.title,
            body: locRule.body,
            href: hrefMap[rule.category] || '/notifications',
            dedupeKey: `rule-${rule._id}-${local.date}`,
          },
        },
        { upsert: true },
      )
      await sendWebPushToUser({
        userId: rule.userId.toString(),
        title: locRule.title,
        body: locRule.body,
        href: hrefMap[rule.category] || '/notifications',
      }).catch(() => {})
    }
  }
}

let timer: ReturnType<typeof setInterval> | null = null

export function startReminderScheduler(): void {
  if (timer) return
  syncMedicineReminders().catch(() => {})
  timer = setInterval(() => {
    syncMedicineReminders().catch(() => {})
  }, 60 * 1000)
}

export function stopReminderScheduler(): void {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
}
