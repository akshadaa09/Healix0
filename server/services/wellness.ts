import { WellnessProgress } from '../models/WellnessProgress'
import { ActivityRecord, MealLog, SleepRecord, WaterIntake } from '../models/WellnessLogs'
import { MedicineReminder } from '../models/Medicine'

export const WATER_GOAL = 8
export const STEP_GOAL = 7000
export const SLEEP_GOAL = 7

export const CHALLENGES = [
  { id: 'hydration', title: 'Hydration challenge', detail: `Drink ${WATER_GOAL} glasses of water`, points: 20, auto: true },
  { id: 'eating', title: 'Healthy eating challenge', detail: 'Log 3 balanced meals', points: 20, auto: true },
  { id: 'movement', title: 'Daily movement challenge', detail: 'Move for 30 active minutes', points: 20, auto: true },
  { id: 'sleep', title: 'Sleep routine challenge', detail: 'Wind down screen-free by 10:30 PM', points: 15, auto: false },
] as const

export function dateKey(d = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function shiftDate(key: string, delta: number): string {
  const [y, m, d] = key.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  date.setDate(date.getDate() + delta)
  return dateKey(date)
}

export async function ensureProgress(userId: string) {
  let doc = await WellnessProgress.findOne({ userId })
  if (!doc) {
    doc = await WellnessProgress.create({ userId })
  }
  return doc
}

export async function awardPointsOnce(userId: string, key: string, label: string, points: number, date: string) {
  const prog = await ensureProgress(userId)
  if (prog.points.some((p: { key: string }) => p.key === key)) return prog
  prog.points.push({ key, label, points, date })
  await prog.save()
  return prog
}

export async function reconcileDailyChallenges(userId: string, date: string) {
  const [waterDoc, mealsCount, activityDoc, prog] = await Promise.all([
    WaterIntake.findOne({ userId, date }).lean(),
    MealLog.countDocuments({ userId, date }),
    ActivityRecord.findOne({ userId, date }).lean(),
    ensureProgress(userId),
  ])

  const manual = prog.manualChallenges.get(date) ?? []
  const done: string[] = []
  if ((waterDoc?.glasses ?? 0) >= WATER_GOAL) done.push('hydration')
  if (mealsCount >= 3) done.push('eating')
  if ((activityDoc?.activeMin ?? 0) >= 30) done.push('movement')
  if (manual.includes('sleep')) done.push('sleep')

  let changed = false
  for (const c of CHALLENGES) {
    const key = `challenge-${c.id}-${date}`
    const idx = prog.points.findIndex((p: { key: string }) => p.key === key)
    if (done.includes(c.id) && idx === -1) {
      prog.points.push({ key, label: `${c.title} completed`, points: c.points, date })
      changed = true
    } else if (!done.includes(c.id) && idx !== -1) {
      prog.points.splice(idx, 1)
      changed = true
    }
  }
  if (changed) await prog.save()
  return { prog, done }
}

export async function getUserSnapshot(userId: string, today = dateKey()) {
  const fromDate = shiftDate(today, -30)
  const [waters, sleeps, activities, meals, prog, reminders] = await Promise.all([
    WaterIntake.find({ userId, date: { $gte: fromDate } }).lean(),
    SleepRecord.find({ userId, date: { $gte: fromDate } }).lean(),
    ActivityRecord.find({ userId, date: { $gte: fromDate } }).lean(),
    MealLog.find({ userId, date: { $gte: fromDate } }).lean(),
    ensureProgress(userId),
    MedicineReminder.find({ userId, scheduledDate: { $gte: shiftDate(today, -7) } }).lean(),
  ])

  const days: Record<
    string,
    {
      water: number
      sleep?: number
      steps?: number
      activeMin?: number
      meals: {
        id: string
        slot: string
        name: string
        kcal: number
        portionSize?: string
        hungerBefore?: string
        digestiveFeedback?: string
        qualityTags?: string[]
        notes?: string
        macros?: { proteinG: number; carbsG: number; fatG: number; fiberG: number }
        vitaminsMinerals?: { name: string; amount: string }[]
        balanceSummary?: string
      }[]
    }
  > = {}

  const ensureDay = (d: string) => {
    if (!days[d]) days[d] = { water: 0, meals: [] }
    return days[d]
  }

  for (const w of waters) ensureDay(w.date).water = w.glasses
  for (const s of sleeps) ensureDay(s.date).sleep = s.hours
  for (const a of activities) {
    const day = ensureDay(a.date)
    day.steps = a.steps
    day.activeMin = a.activeMin
  }
  for (const m of meals) {
    ensureDay(m.date).meals.push({
      id: m._id.toString(),
      slot: m.slot,
      name: m.name,
      kcal: m.kcal,
      portionSize: m.portionSize || '',
      hungerBefore: m.hungerBefore || 'moderate',
      digestiveFeedback: m.digestiveFeedback || 'satisfied',
      qualityTags: m.qualityTags || [],
      notes: m.notes || '',
      macros: m.macros || undefined,
      vitaminsMinerals: m.vitaminsMinerals || [],
      balanceSummary: m.balanceSummary || '',
    })
  }

  const manualChallenges: Record<string, string[]> = {}
  prog.manualChallenges.forEach((v: string[], k: string) => {
    manualChallenges[k] = v
  })

  const doseLogs: Record<string, 'taken' | 'missed' | 'snoozed'> = {}
  for (const r of reminders) {
    if (r.status === 'taken' || r.status === 'missed' || r.status === 'snoozed') {
      doseLogs[`${r.medicineId.toString()}|${r.scheduledDate}|${r.scheduledTime}`] = r.status
    }
  }

  return {
    days,
    points: prog.points,
    manualChallenges,
    recoveries: prog.recoveries,
    visited: prog.visited,
    seenBadges: prog.seenBadges,
    doseLogs,
  }
}
