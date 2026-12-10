import crypto from 'crypto'
import { Router } from 'express'
import { z } from 'zod'
import { requireAuth } from '../middleware/auth'
import { HttpError } from '../middleware/errorHandler'
import { aiRateLimiter } from '../middleware/rateLimit'
import { Conversation } from '../models/Conversation'
import { HealthReading } from '../models/HealthReading'
import { Medicine } from '../models/Medicine'
import { SymptomAssessment } from '../models/SymptomAssessment'
import { UserProfile } from '../models/UserProfile'
import { ActivityRecord, DietPlan, LifestyleRoutinePlan, MealLog, SleepRecord, WaterIntake } from '../models/WellnessLogs'
import { analyzeSingleMealNutrition, generatePersonalizedLifestyleRoutine, generatePersonalizedMealPlan, replaceSingleDietMeal } from '../services/gemini'
import { awardPointsOnce, dateKey, ensureProgress, reconcileDailyChallenges } from '../services/wellness'

const router = Router()
router.use(requireAuth)

const dateRegex = /^\d{4}-\d{2}-\d{2}$/

router.post('/water', async (req, res, next) => {
  try {
    const body = z
      .object({
        delta: z.number().int().min(-16).max(16).optional(),
        glasses: z.number().int().min(0).max(20).optional(),
        goal: z.number().int().min(4).max(16).optional(),
        date: z.string().regex(dateRegex).optional(),
      })
      .parse(req.body)

    const userId = req.user!.id
    const date = body.date || dateKey()

    const existing = await WaterIntake.findOne({ userId, date })
    const prevGlasses = existing?.glasses ?? 0
    const nextGoal = body.goal ?? existing?.goal ?? 8

    let nextGlasses = prevGlasses
    if (body.glasses !== undefined) nextGlasses = body.glasses
    else if (body.delta !== undefined) nextGlasses = Math.max(0, Math.min(20, prevGlasses + body.delta))

    const doc = await WaterIntake.findOneAndUpdate(
      { userId, date },
      {
        $set: { glasses: nextGlasses, goal: nextGoal },
        ...(body.delta && body.delta > 0 ? { $push: { entries: { glasses: body.delta, loggedAt: new Date() } } } : {}),
      },
      { upsert: true, new: true },
    )

    if (body.goal !== undefined) {
      await UserProfile.updateOne({ userId }, { $set: { waterGoalGlasses: body.goal } })
    }

    const prog = await ensureProgress(userId)
    if (nextGlasses > prevGlasses) {
      for (let n = prevGlasses + 1; n <= nextGlasses; n++) {
        const key = `water-${date}-${n}`
        if (!prog.points.some((p: { key: string }) => p.key === key)) {
          prog.points.push({ key, label: 'Glass of water', points: 2, date })
        }
      }
      await prog.save()
    } else if (nextGlasses < prevGlasses) {
      prog.points = prog.points.filter((p: { key: string }) => {
        const m = p.key.match(new RegExp(`^water-${date}-(\\d+)$`))
        return !m || Number(m[1]) <= nextGlasses
      })
      await prog.save()
    }

    await reconcileDailyChallenges(userId, date)
    res.json({ water: doc.glasses, goal: doc.goal, date })
  } catch (err) {
    next(err)
  }
})

router.post('/sleep', async (req, res, next) => {
  try {
    const body = z
      .object({
        hours: z.number().min(0).max(24),
        bedTime: z.string().max(10).optional(),
        wakeTime: z.string().max(10).optional(),
        quality: z.enum(['restless', 'fair', 'good', 'restful']).optional(),
        notes: z.string().max(300).optional(),
        date: z.string().regex(dateRegex).optional(),
      })
      .parse(req.body)

    const userId = req.user!.id
    const date = body.date || dateKey()
    const hours = Math.round(body.hours * 10) / 10

    const record = await SleepRecord.findOneAndUpdate(
      { userId, date },
      { $set: { hours, bedTime: body.bedTime, wakeTime: body.wakeTime, quality: body.quality, notes: body.notes } },
      { upsert: true, new: true },
    )

    await awardPointsOnce(userId, `sleep-${date}`, 'Sleep logged', 5, date)
    await reconcileDailyChallenges(userId, date)

    res.json({ sleep: record.hours, date })
  } catch (err) {
    next(err)
  }
})

router.post('/activity', async (req, res, next) => {
  try {
    const body = z
      .object({
        steps: z.number().int().min(0).max(100000),
        activeMin: z.number().int().min(0).max(1440),
        activityType: z.string().max(60).optional(),
        notes: z.string().max(300).optional(),
        date: z.string().regex(dateRegex).optional(),
      })
      .parse(req.body)

    const userId = req.user!.id
    const date = body.date || dateKey()

    const record = await ActivityRecord.findOneAndUpdate(
      { userId, date },
      {
        $set: {
          steps: body.steps,
          activeMin: body.activeMin,
          activityType: body.activityType,
          notes: body.notes,
        },
      },
      { upsert: true, new: true },
    )

    await awardPointsOnce(userId, `activity-${date}`, 'Activity logged', 5, date)
    await reconcileDailyChallenges(userId, date)

    res.json({ steps: record.steps, activeMin: record.activeMin, date })
  } catch (err) {
    next(err)
  }
})

router.post('/meals/analyze', aiRateLimiter, async (req, res, next) => {
  try {
    const body = z
      .object({
        name: z.string().trim().min(2, 'Please describe the meal.').max(200),
        portionSize: z.string().trim().max(80).optional().default(''),
        slot: z.string().trim().max(24).optional().default('Meal'),
        lang: z.string().optional().default('en'),
      })
      .parse(req.body)

    const result = await analyzeSingleMealNutrition(body)
    res.json(result)
  } catch (err) {
    next(err)
  }
})

router.post('/meals', async (req, res, next) => {
  try {
    const body = z
      .object({
        slot: z.enum(['Breakfast', 'Lunch', 'Snack', 'Dinner']),
        name: z.string().trim().min(2, 'Please describe the meal.').max(200),
        kcal: z.number().min(0).max(5000).optional().default(0),
        portionSize: z.string().trim().max(80).optional().default(''),
        hungerBefore: z.enum(['mild', 'moderate', 'very_hungry']).optional().default('moderate'),
        digestiveFeedback: z
          .enum(['light_energetic', 'satisfied', 'heavy_full', 'acidity_bloating', 'still_hungry'])
          .optional()
          .default('satisfied'),
        qualityTags: z.array(z.string().max(40)).max(6).optional().default([]),
        notes: z.string().trim().max(240).optional().default(''),
        macros: z
          .object({
            proteinG: z.number().min(0).max(500).default(0),
            carbsG: z.number().min(0).max(500).default(0),
            fatG: z.number().min(0).max(500).default(0),
            fiberG: z.number().min(0).max(200).default(0),
          })
          .optional(),
        vitaminsMinerals: z
          .array(z.object({ name: z.string().max(60), amount: z.string().max(40) }))
          .max(8)
          .optional()
          .default([]),
        balanceSummary: z.string().trim().max(300).optional().default(''),
        date: z.string().regex(dateRegex).optional(),
      })
      .parse(req.body)

    const userId = req.user!.id
    const date = body.date || dateKey()

    const meal = await MealLog.create({
      userId,
      date,
      slot: body.slot,
      name: body.name,
      kcal: Math.round(body.kcal),
      portionSize: body.portionSize,
      hungerBefore: body.hungerBefore,
      digestiveFeedback: body.digestiveFeedback,
      qualityTags: body.qualityTags,
      notes: body.notes,
      macros: body.macros,
      vitaminsMinerals: body.vitaminsMinerals,
      balanceSummary: body.balanceSummary,
    })

    const count = await MealLog.countDocuments({ userId, date })
    if (count <= 4) {
      await awardPointsOnce(userId, `meal-${date}-${count}`, `${body.slot} logged`, 5, date)
    }
    await reconcileDailyChallenges(userId, date)

    res.status(201).json({
      meal: {
        id: meal._id.toString(),
        slot: meal.slot,
        name: meal.name,
        kcal: meal.kcal,
        portionSize: meal.portionSize,
        hungerBefore: meal.hungerBefore,
        digestiveFeedback: meal.digestiveFeedback,
        qualityTags: meal.qualityTags,
        notes: meal.notes,
        macros: meal.macros,
        vitaminsMinerals: meal.vitaminsMinerals,
        balanceSummary: meal.balanceSummary,
      },
    })
  } catch (err) {
    next(err)
  }
})

router.put('/meals/:id', async (req, res, next) => {
  try {
    const body = z
      .object({
        slot: z.enum(['Breakfast', 'Lunch', 'Snack', 'Dinner']).optional(),
        name: z.string().trim().min(2, 'Please describe the meal.').max(200).optional(),
        kcal: z.number().min(0).max(5000).optional(),
        portionSize: z.string().trim().max(80).optional(),
        hungerBefore: z.enum(['mild', 'moderate', 'very_hungry']).optional(),
        digestiveFeedback: z
          .enum(['light_energetic', 'satisfied', 'heavy_full', 'acidity_bloating', 'still_hungry'])
          .optional(),
        qualityTags: z.array(z.string().max(40)).max(6).optional(),
        notes: z.string().trim().max(240).optional(),
        macros: z
          .object({
            proteinG: z.number().min(0).max(500),
            carbsG: z.number().min(0).max(500),
            fatG: z.number().min(0).max(500),
            fiberG: z.number().min(0).max(200),
          })
          .optional(),
        vitaminsMinerals: z
          .array(z.object({ name: z.string().max(60), amount: z.string().max(40) }))
          .max(8)
          .optional(),
        balanceSummary: z.string().trim().max(300).optional(),
      })
      .parse(req.body)

    const meal = await MealLog.findOneAndUpdate(
      { _id: req.params.id, userId: req.user!.id },
      { $set: body },
      { new: true },
    )
    if (!meal) throw new HttpError(404, 'Meal log not found.')

    res.json({
      meal: {
        id: meal._id.toString(),
        slot: meal.slot,
        name: meal.name,
        kcal: meal.kcal,
        portionSize: meal.portionSize,
        hungerBefore: meal.hungerBefore,
        digestiveFeedback: meal.digestiveFeedback,
        qualityTags: meal.qualityTags,
        notes: meal.notes,
        macros: meal.macros,
        vitaminsMinerals: meal.vitaminsMinerals,
        balanceSummary: meal.balanceSummary,
      },
    })
  } catch (err) {
    next(err)
  }
})

router.delete('/meals/:id', async (req, res, next) => {
  try {
    const userId = req.user!.id
    const deleted = await MealLog.findOneAndDelete({ _id: req.params.id, userId })
    if (!deleted) throw new HttpError(404, 'Meal log not found.')

    const count = await MealLog.countDocuments({ userId, date: deleted.date })
    const prog = await ensureProgress(userId)
    prog.points = prog.points.filter((p: { key: string }) => {
      const m = p.key.match(new RegExp(`^meal-${deleted.date}-(\\d+)$`))
      return !m || Number(m[1]) <= count
    })
    await prog.save()
    await reconcileDailyChallenges(userId, deleted.date)

    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

router.get('/plans', async (req, res, next) => {
  try {
    const plans = await DietPlan.find({ userId: req.user!.id }).sort({ createdAt: -1 }).limit(10).lean()
    res.json({
      plans: plans.map((p) => ({
        id: p._id.toString(),
        date: p.date,
        dietPreference: p.dietPreference,
        dietaryRestrictions: p.dietaryRestrictions,
        goals: p.goals,
        aiGenerated: p.aiGenerated,
        notes: p.notes,
        analysis: p.analysis || undefined,
        meals: p.meals,
      })),
    })
  } catch (err) {
    next(err)
  }
})

router.post('/plans/generate', aiRateLimiter, async (req, res, next) => {
  try {
    const body = z
      .object({
        dietPreference: z.string().max(60).optional(),
        dietaryRestrictions: z.string().max(300).optional(),
        preferredCuisine: z.string().max(80).optional(),
        budget: z.string().max(40).optional(),
        dislikedFoods: z.string().max(300).optional(),
        goals: z.array(z.string().max(80)).optional(),
        lang: z.string().optional().default('en'),
        dailyContext: z
          .object({
            wantToEat: z.string().max(200).optional(),
            currentConcerns: z.string().max(240).optional(),
            energyAndSleepToday: z.string().max(120).optional(),
            cravings: z.string().max(160).optional(),
            portionStyle: z.enum(['light', 'balanced', 'filling']).optional(),
            availableIngredients: z.string().max(240).optional(),
            varietyMode: z.boolean().optional(),
            topicNote: z.string().max(240).optional(),
          })
          .optional(),
      })
      .parse(req.body)

    const userId = req.user!.id
    const [
      profile,
      recentPlans,
      waterLogs,
      sleepLogs,
      activityLogs,
      mealLogs,
      medicines,
      symptoms,
      readings,
      chats,
    ] = await Promise.all([
      UserProfile.findOne({ userId }).lean(),
      DietPlan.find({ userId }).sort({ createdAt: -1 }).limit(3).lean(),
      WaterIntake.find({ userId }).sort({ date: -1 }).limit(7).lean(),
      SleepRecord.find({ userId }).sort({ date: -1 }).limit(7).lean(),
      ActivityRecord.find({ userId }).sort({ date: -1 }).limit(7).lean(),
      MealLog.find({ userId }).sort({ date: -1, createdAt: -1 }).limit(12).lean(),
      Medicine.find({ userId, active: true }).limit(10).lean(),
      SymptomAssessment.find({ userId }).sort({ createdAt: -1 }).limit(5).lean(),
      HealthReading.find({ userId }).sort({ measuredAt: -1 }).limit(10).lean(),
      Conversation.find({ userId }).sort({ updatedAt: -1 }).limit(3).lean(),
    ])
    const dietPreference = body.dietPreference || profile?.food || 'Vegetarian'
    const dietaryRestrictions = body.dietaryRestrictions ?? profile?.dietaryRestrictions ?? ''
    const goals = body.goals?.length ? body.goals : profile?.goals || []
    const recentMealNames = recentPlans.flatMap((p) => (p.meals || []).map((m: { name: string }) => m.name)).slice(0, 12)
    const favoriteMealNames = (profile?.dietProfile?.favoriteMeals || []).map((m: { name: string }) => m.name)

    const avgWaterGlasses = waterLogs.length
      ? Math.round((waterLogs.reduce((s, w) => s + (w.glasses || 0), 0) / waterLogs.length) * 10) / 10
      : 0
    const waterGoal = profile?.waterGoalGlasses || waterLogs[0]?.goal || 8
    const avgSleepHours = sleepLogs.length
      ? Math.round((sleepLogs.reduce((s, x) => s + (x.hours || 0), 0) / sleepLogs.length) * 10) / 10
      : null
    const avgSteps = activityLogs.length
      ? Math.round(activityLogs.reduce((s, x) => s + (x.steps || 0), 0) / activityLogs.length)
      : null
    const avgActiveMin = activityLogs.length
      ? Math.round(activityLogs.reduce((s, x) => s + (x.activeMin || 0), 0) / activityLogs.length)
      : null

    const assistantTopics =
      profile?.consent?.aiContextGranted === false
        ? []
        : chats
            .flatMap((c) => (c.messages || []).filter((m: { role: string }) => m.role === 'user').map((m: { content: string }) => m.content))
            .slice(-4)
            .map((s) => s.slice(0, 100))

    const behaviorSnapshot = {
      avgWaterGlasses,
      waterGoal,
      avgSleepHours,
      avgSteps,
      avgActiveMin,
      recentLoggedMeals: mealLogs
        .slice(0, 8)
        .map(
          (m) =>
            `${m.slot}: ${m.name}${m.portionSize ? ` (${m.portionSize})` : ''}${m.kcal ? ` ~${m.kcal} kcal` : ''}${m.digestiveFeedback && m.digestiveFeedback !== 'satisfied' ? ` [felt: ${m.digestiveFeedback}]` : ''}${m.qualityTags?.length ? ` [${m.qualityTags.join(', ')}]` : ''}`,
        ),
      activeMedicines: medicines.map((m) => ({
        name: m.name,
        dosage: m.dosage || '',
        instructions: m.instructions || '',
      })),
      recentSymptoms: symptoms.map((s) => ({
        regions: s.regions || [],
        symptoms: s.symptoms || [],
        severity: s.severity || 'mild',
        duration: s.duration || '',
        notes: s.customDescription || '',
      })),
      healthReadings: readings.slice(0, 6).map((r) => ({
        label: r.label,
        value: r.value,
        unit: r.unit,
      })),
      assistantTopics,
    }

    const generated = await generatePersonalizedMealPlan({
      profile,
      lang: body.lang,
      dietPreference,
      dietaryRestrictions,
      goals,
      preferredCuisine: body.preferredCuisine,
      budget: body.budget,
      dislikedFoods: body.dislikedFoods,
      dailyContext: body.dailyContext,
      behaviorSnapshot,
      recentMealNames,
      favoriteMealNames,
    })

    const recordedSignals = {
      avgWaterGlasses,
      waterGoal,
      avgSleepHours: avgSleepHours ?? undefined,
      avgSteps: avgSteps ?? undefined,
      activeMedicinesCount: medicines.length,
      recentSymptomsCount: symptoms.length,
    }
    const analysisPayload = {
      ...generated.analysis,
      recordedSignals,
    }

    const plan = await DietPlan.create({
      userId,
      date: dateKey(),
      dietPreference,
      dietaryRestrictions,
      goals,
      aiGenerated: true,
      saved: true,
      notes: generated.notes,
      analysis: analysisPayload,
      dailyCheckIn: body.dailyContext || {},
      meals: generated.meals,
    })

    await UserProfile.updateOne(
      { userId },
      { $inc: { 'dietProfile.interactionCount': 1 } },
      { upsert: true },
    ).catch(() => {})

    res.status(201).json({
      plan: {
        id: plan._id.toString(),
        date: plan.date,
        dietPreference: plan.dietPreference,
        dietaryRestrictions: plan.dietaryRestrictions,
        goals: plan.goals,
        aiGenerated: plan.aiGenerated,
        notes: plan.notes,
        analysis: plan.analysis,
        meals: plan.meals,
      },
    })
  } catch (err) {
    next(err)
  }
})

router.post('/plans/:id/replace-meal', aiRateLimiter, async (req, res, next) => {
  try {
    const body = z
      .object({
        slot: z.enum(['Breakfast', 'Lunch', 'Snack', 'Dinner']),
        note: z.string().max(160).optional(),
        lang: z.string().optional().default('en'),
      })
      .parse(req.body)

    const userId = req.user!.id
    const [plan, profile] = await Promise.all([
      DietPlan.findOne({ _id: req.params.id, userId }),
      UserProfile.findOne({ userId }).lean(),
    ])
    if (!plan) throw new HttpError(404, 'Diet plan not found.')

    const idx = plan.meals.findIndex((m: { slot: string }) => m.slot === body.slot)
    if (idx === -1) throw new HttpError(404, 'Meal slot not found in plan.')

    const currentMeal = plan.meals[idx]
    const otherMeals = plan.meals
      .filter((_: unknown, i: number) => i !== idx)
      .map((m: { name: string }) => m.name)

    const replacement = await replaceSingleDietMeal({
      profile,
      lang: body.lang,
      slot: body.slot,
      currentMealName: currentMeal.name,
      otherMeals,
      dietPreference: plan.dietPreference || profile?.food || 'Vegetarian',
      dietaryRestrictions: plan.dietaryRestrictions || profile?.dietaryRestrictions || '',
      dislikedFoods: profile?.dietProfile?.dislikedFoods,
      preferredCuisine: profile?.dietProfile?.preferredCuisine,
      note: body.note,
    })

    plan.meals[idx] = replacement
    await plan.save()

    res.json({
      plan: {
        id: plan._id.toString(),
        date: plan.date,
        dietPreference: plan.dietPreference,
        dietaryRestrictions: plan.dietaryRestrictions,
        goals: plan.goals,
        aiGenerated: plan.aiGenerated,
        notes: plan.notes,
        analysis: plan.analysis || undefined,
        meals: plan.meals,
      },
    })
  } catch (err) {
    next(err)
  }
})

router.post('/favorites', async (req, res, next) => {
  try {
    const body = z
      .object({
        slot: z.string().min(2).max(24),
        name: z.string().min(2).max(180),
        cuisine: z.string().max(80).optional().default(''),
        kcal: z.number().min(0).max(3000).optional().default(0),
        ingredients: z.array(z.string().max(120)).max(15).optional().default([]),
        instructions: z.string().max(600).optional().default(''),
        tags: z.array(z.string().max(40)).max(6).optional().default([]),
        image: z.string().max(500).optional().default(''),
      })
      .parse(req.body)

    const userId = req.user!.id
    const fav = {
      id: crypto.randomBytes(6).toString('hex'),
      ...body,
    }
    const profile = await UserProfile.findOneAndUpdate(
      { userId },
      { $push: { 'dietProfile.favoriteMeals': fav } },
      { new: true, upsert: true },
    ).lean()

    res.status(201).json({ favorite: fav, favoriteMeals: profile?.dietProfile?.favoriteMeals || [] })
  } catch (err) {
    next(err)
  }
})

router.delete('/favorites/:id', async (req, res, next) => {
  try {
    const userId = req.user!.id
    const profile = await UserProfile.findOneAndUpdate(
      { userId },
      { $pull: { 'dietProfile.favoriteMeals': { id: req.params.id } } },
      { new: true },
    ).lean()
    res.json({ favoriteMeals: profile?.dietProfile?.favoriteMeals || [] })
  } catch (err) {
    next(err)
  }
})

router.get('/routine', async (req, res, next) => {
  try {
    const routine = await LifestyleRoutinePlan.findOne({ userId: req.user!.id }).sort({ createdAt: -1 }).lean()
    res.json({
      routine: routine
        ? {
            id: routine._id.toString(),
            durationWeeks: routine.durationWeeks,
            goalFocus: routine.goalFocus,
            summary: routine.summary,
            dailyStepGuidance: routine.dailyStepGuidance,
            dailySchedule: routine.dailySchedule,
            days: routine.days,
            createdAt: routine.createdAt?.toISOString?.() || new Date().toISOString(),
          }
        : null,
    })
  } catch (err) {
    next(err)
  }
})

router.post('/routine/generate', aiRateLimiter, async (req, res, next) => {
  try {
    const body = z
      .object({
        durationWeeks: z.union([z.literal(1), z.literal(2)]).optional().default(1),
        goalFocus: z.string().trim().max(160).optional().default('Balanced nutrition, energy & sleep routine'),
        dailyMinutes: z.number().int().min(10).max(180).optional().default(35),
        lang: z.string().optional().default('en'),
      })
      .parse(req.body)

    const userId = req.user!.id
    const [profile, latestDiet, recentSymptoms, medicines] = await Promise.all([
      UserProfile.findOne({ userId }).lean(),
      DietPlan.findOne({ userId }).sort({ createdAt: -1 }).lean(),
      SymptomAssessment.find({ userId }).sort({ createdAt: -1 }).limit(3).lean(),
      Medicine.find({ userId, active: true }).limit(8).lean(),
    ])

    const latestDietSummary = latestDiet
      ? `${latestDiet.dietPreference}: ${(latestDiet.meals || []).map((m: { slot: string; name: string; kcal: number }) => `${m.slot} ${m.name} (${m.kcal} kcal)`).join(', ')}`
      : undefined

    const generated = await generatePersonalizedLifestyleRoutine({
      profile,
      durationWeeks: body.durationWeeks,
      goalFocus: body.goalFocus,
      dailyMinutes: body.dailyMinutes,
      latestDietSummary,
      recentSymptoms: recentSymptoms.map((s) => `[${s.severity}] ${s.regions.join(', ')}: ${s.symptoms.join(', ')}`),
      medicinesSummary: medicines.map((m) => `${m.name}${m.instructions ? ` (${m.instructions})` : ''}`).join('; '),
      lang: body.lang,
    })

    const saved = await LifestyleRoutinePlan.create({
      userId,
      durationWeeks: body.durationWeeks,
      ...generated,
    })

    res.status(201).json({
      routine: {
        id: saved._id.toString(),
        durationWeeks: saved.durationWeeks,
        goalFocus: saved.goalFocus,
        summary: saved.summary,
        dailyStepGuidance: saved.dailyStepGuidance,
        dailySchedule: saved.dailySchedule,
        days: saved.days,
      },
    })
  } catch (err) {
    next(err)
  }
})

export default router
