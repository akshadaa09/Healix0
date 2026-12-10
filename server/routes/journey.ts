import { Router } from 'express'
import { z } from 'zod'
import { requireAuth } from '../middleware/auth'
import { MedicineReminder } from '../models/Medicine'
import { BreathingSession } from '../models/WellnessLibrary'
import { ActivityRecord, MealLog, SleepRecord, WaterIntake } from '../models/WellnessLogs'
import { Notification } from '../models/WellnessProgress'
import { dateKey, ensureProgress, reconcileDailyChallenges, shiftDate } from '../services/wellness'

const router = Router()
router.use(requireAuth)

router.get('/summary', async (req, res, next) => {
  try {
    const userId = req.user!.id
    const today = dateKey()
    const start30 = shiftDate(today, -29)
    const start7 = shiftDate(today, -6)

    const [waters, sleeps, activities, meals, doses, breathing] = await Promise.all([
      WaterIntake.find({ userId, date: { $gte: start30 } }).lean(),
      SleepRecord.find({ userId, date: { $gte: start30 } }).lean(),
      ActivityRecord.find({ userId, date: { $gte: start30 } }).lean(),
      MealLog.find({ userId, date: { $gte: start30 } }).lean(),
      MedicineReminder.find({ userId, scheduledDate: { $gte: start30 } }).lean(),
      BreathingSession.find({ userId, date: { $gte: start30 } }).lean(),
    ])

    const summarize = (from: string) => {
      const w = waters.filter((x) => x.date >= from)
      const sl = sleeps.filter((x) => x.date >= from)
      const ac = activities.filter((x) => x.date >= from)
      const ml = meals.filter((x) => x.date >= from)
      const ds = doses.filter((x) => x.scheduledDate >= from)
      const br = breathing.filter((x) => x.date >= from)

      return {
        hydrationGlasses: w.reduce((s, x) => s + (x.glasses || 0), 0),
        sleepAvgHours: sl.length ? Math.round((sl.reduce((s, x) => s + x.hours, 0) / sl.length) * 10) / 10 : null,
        activeMinutes: ac.reduce((s, x) => s + (x.activeMin || 0), 0),
        stepsTotal: ac.reduce((s, x) => s + (x.steps || 0), 0),
        mealsLogged: ml.length,
        medicinesTaken: ds.filter((d) => d.status === 'taken').length,
        medicinesScheduled: ds.length,
        breathingSessions: br.length,
        breathingMinutes: Math.round(br.reduce((s, x) => s + x.durationSeconds, 0) / 60),
      }
    }

    res.json({
      weekly: summarize(start7),
      monthly: summarize(start30),
      provenance: {
        userReported: ['Hydration glasses', 'Sleep hours', 'Activity & steps', 'Meals', 'Medicine dose confirmations'],
        systemTracked: ['Breathing session timer', 'Reminder adherence counts', 'Wellness streaks & points'],
      },
    })
  } catch (err) {
    next(err)
  }
})

router.post('/challenges/toggle', async (req, res, next) => {
  try {
    const body = z
      .object({
        id: z.string().min(1).max(40),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      })
      .parse(req.body)

    const userId = req.user!.id
    const date = body.date || dateKey()
    const prog = await ensureProgress(userId)

    const current = prog.manualChallenges.get(date) ?? []
    const nextList = current.includes(body.id) ? current.filter((x: string) => x !== body.id) : [...current, body.id]
    prog.manualChallenges.set(date, nextList)
    await prog.save()

    const { done } = await reconcileDailyChallenges(userId, date)
    res.json({ ok: true, manualChallenges: nextList, completedChallenges: done })
  } catch (err) {
    next(err)
  }
})

router.post('/recover-streak', async (req, res, next) => {
  try {
    const userId = req.user!.id
    const today = dateKey()
    const yesterday = shiftDate(today, -1)
    const prog = await ensureProgress(userId)

    const recentRecovery = prog.recoveries.some((r: string) => r >= shiftDate(today, -7))
    if (!recentRecovery && !prog.recoveries.includes(yesterday)) {
      prog.recoveries.push(yesterday)
      await prog.save()
    }
    res.json({ ok: true, recoveries: prog.recoveries })
  } catch (err) {
    next(err)
  }
})

router.post('/visit', async (req, res, next) => {
  try {
    const body = z.object({ moduleId: z.string().min(1).max(40) }).parse(req.body)
    const prog = await ensureProgress(req.user!.id)
    if (!prog.visited.includes(body.moduleId)) {
      prog.visited.push(body.moduleId)
      await prog.save()
    }
    res.json({ visited: prog.visited })
  } catch (err) {
    next(err)
  }
})

router.post('/badges/seen', async (req, res, next) => {
  try {
    const body = z.object({ ids: z.array(z.string()).max(20) }).parse(req.body)
    const prog = await ensureProgress(req.user!.id)
    prog.seenBadges = Array.from(new Set([...prog.seenBadges, ...body.ids]))
    await prog.save()
    res.json({ seenBadges: prog.seenBadges })
  } catch (err) {
    next(err)
  }
})

router.get('/notifications', async (req, res, next) => {
  try {
    const items = await Notification.find({ userId: req.user!.id }).sort({ createdAt: -1 }).limit(30).lean()
    res.json({
      notifications: items.map((n) => ({
        id: n._id.toString(),
        type: n.type,
        title: n.title,
        body: n.body,
        href: n.href,
        read: n.read,
        createdAt: n.createdAt.toISOString(),
      })),
    })
  } catch (err) {
    next(err)
  }
})

router.patch('/notifications/:id/read', async (req, res, next) => {
  try {
    await Notification.updateOne({ _id: req.params.id, userId: req.user!.id }, { $set: { read: true } })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

router.post('/notifications/read-all', async (req, res, next) => {
  try {
    await Notification.updateMany({ userId: req.user!.id, read: false }, { $set: { read: true } })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

export default router
