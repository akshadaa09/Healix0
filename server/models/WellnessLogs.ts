import mongoose, { Schema, type Document } from 'mongoose'

export interface IWaterIntake extends Document {
  userId: mongoose.Types.ObjectId
  date: string
  glasses: number
  goal: number
  entries: { glasses: number; loggedAt: Date }[]
}

const WaterIntakeSchema = new Schema<IWaterIntake>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    glasses: { type: Number, min: 0, max: 30, default: 0 },
    goal: { type: Number, min: 4, max: 16, default: 8 },
    entries: [{ glasses: Number, loggedAt: { type: Date, default: Date.now } }],
  },
  { timestamps: true },
)
WaterIntakeSchema.index({ userId: 1, date: 1 }, { unique: true })

export interface ISleepRecord extends Document {
  userId: mongoose.Types.ObjectId
  date: string
  hours: number
  bedTime?: string
  wakeTime?: string
  quality?: 'restless' | 'fair' | 'good' | 'restful'
  notes?: string
}

const SleepRecordSchema = new Schema<ISleepRecord>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    hours: { type: Number, required: true, min: 0, max: 24 },
    bedTime: { type: String, trim: true, maxlength: 10 },
    wakeTime: { type: String, trim: true, maxlength: 10 },
    quality: { type: String, enum: ['restless', 'fair', 'good', 'restful'] },
    notes: { type: String, trim: true, maxlength: 300 },
  },
  { timestamps: true },
)
SleepRecordSchema.index({ userId: 1, date: 1 }, { unique: true })

export interface IActivityRecord extends Document {
  userId: mongoose.Types.ObjectId
  date: string
  steps: number
  activeMin: number
  activityType?: string
  notes?: string
}

const ActivityRecordSchema = new Schema<IActivityRecord>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    steps: { type: Number, min: 0, max: 100000, default: 0 },
    activeMin: { type: Number, min: 0, max: 1440, default: 0 },
    activityType: { type: String, trim: true, maxlength: 60 },
    notes: { type: String, trim: true, maxlength: 300 },
  },
  { timestamps: true },
)
ActivityRecordSchema.index({ userId: 1, date: 1 }, { unique: true })

export interface IMealLog extends Document {
  userId: mongoose.Types.ObjectId
  date: string
  slot: 'Breakfast' | 'Lunch' | 'Snack' | 'Dinner'
  name: string
  kcal: number
  portionSize?: string
  hungerBefore?: 'mild' | 'moderate' | 'very_hungry'
  digestiveFeedback?: 'light_energetic' | 'satisfied' | 'heavy_full' | 'acidity_bloating' | 'still_hungry'
  qualityTags?: string[]
  notes?: string
  macros?: { proteinG: number; carbsG: number; fatG: number; fiberG: number }
  vitaminsMinerals?: { name: string; amount: string }[]
  balanceSummary?: string
}

const MealLogSchema = new Schema<IMealLog>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    slot: { type: String, enum: ['Breakfast', 'Lunch', 'Snack', 'Dinner'], required: true },
    name: { type: String, required: true, trim: true, maxlength: 200 },
    kcal: { type: Number, min: 0, max: 5000, default: 0 },
    portionSize: { type: String, trim: true, maxlength: 80, default: '' },
    hungerBefore: { type: String, enum: ['mild', 'moderate', 'very_hungry'], default: 'moderate' },
    digestiveFeedback: {
      type: String,
      enum: ['light_energetic', 'satisfied', 'heavy_full', 'acidity_bloating', 'still_hungry'],
      default: 'satisfied',
    },
    qualityTags: { type: [String], default: [] },
    notes: { type: String, trim: true, maxlength: 240, default: '' },
    macros: {
      proteinG: { type: Number, default: 0 },
      carbsG: { type: Number, default: 0 },
      fatG: { type: Number, default: 0 },
      fiberG: { type: Number, default: 0 },
    },
    vitaminsMinerals: [
      {
        name: { type: String, required: true },
        amount: { type: String, default: '' },
      },
    ],
    balanceSummary: { type: String, trim: true, maxlength: 300, default: '' },
  },
  { timestamps: true },
)
MealLogSchema.index({ userId: 1, date: 1 })

export interface IDietPlan extends Document {
  userId: mongoose.Types.ObjectId
  date: string
  dietPreference: string
  dietaryRestrictions: string
  goals: string[]
  aiGenerated: boolean
  saved: boolean
  notes: string
  analysis?: {
    healthSummary: string
    behaviorInsights: string[]
    hydrationAndTimingTip: string
    focusAreas: string[]
    recordedSignals?: {
      avgWaterGlasses?: number
      waterGoal?: number
      avgSleepHours?: number
      avgSteps?: number
      activeMedicinesCount?: number
      recentSymptomsCount?: number
    }
  }
  dailyCheckIn?: Record<string, unknown>
    meals: {
      slot: 'Breakfast' | 'Lunch' | 'Snack' | 'Dinner'
      name: string
      portionSize?: string
      cuisine?: string
      kcal: number
      macros?: { proteinG: number; carbsG: number; fatG: number; fiberG: number }
      vitaminsMinerals?: { name: string; amount: string }[]
      ingredients?: string[]
      instructions?: string
      details: string
      alternatives: string[]
      tags: string[]
      image: string
    }[]
  }

const DietPlanSchema = new Schema<IDietPlan>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    dietPreference: { type: String, default: 'Vegetarian' },
    dietaryRestrictions: { type: String, default: '' },
    goals: { type: [String], default: [] },
    aiGenerated: { type: Boolean, default: false },
    saved: { type: Boolean, default: true },
    notes: { type: String, default: '' },
    analysis: {
      healthSummary: { type: String, default: '' },
      behaviorInsights: { type: [String], default: [] },
      hydrationAndTimingTip: { type: String, default: '' },
      focusAreas: { type: [String], default: [] },
      recordedSignals: {
        avgWaterGlasses: Number,
        waterGoal: Number,
        avgSleepHours: Number,
        avgSteps: Number,
        activeMedicinesCount: Number,
        recentSymptomsCount: Number,
      },
    },
    dailyCheckIn: { type: Schema.Types.Mixed, default: {} },
    meals: [
      {
        slot: { type: String, enum: ['Breakfast', 'Lunch', 'Snack', 'Dinner'], required: true },
        name: { type: String, required: true },
        portionSize: { type: String, default: '' },
        cuisine: { type: String, default: '' },
        kcal: { type: Number, default: 0 },
          macros: {
            proteinG: { type: Number, default: 0 },
            carbsG: { type: Number, default: 0 },
            fatG: { type: Number, default: 0 },
            fiberG: { type: Number, default: 0 },
          },
          vitaminsMinerals: [
            {
              name: { type: String, required: true },
              amount: { type: String, default: '' },
            },
          ],
        ingredients: { type: [String], default: [] },
        instructions: { type: String, default: '' },
        details: { type: String, default: '' },
        alternatives: { type: [String], default: [] },
        tags: { type: [String], default: [] },
        image: { type: String, default: '/images/meal-lunch.png' },
      },
    ],
  },
  { timestamps: true },
)
DietPlanSchema.index({ userId: 1, date: -1 })

export interface ILifestyleRoutinePlan extends Document {
  userId: mongoose.Types.ObjectId
  durationWeeks: 1 | 2
  goalFocus: string
  summary: string
  dailyStepGuidance: string
  dailySchedule: { timeWindow: string; activity: string; purpose: string }[]
  days: {
    day: number
    label: string
    focus: string
    mealHabit: string
    movementAndSteps: string
    mindfulnessAndRest: string
  }[]
}

const LifestyleRoutinePlanSchema = new Schema<ILifestyleRoutinePlan>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    durationWeeks: { type: Number, enum: [1, 2], default: 1 },
    goalFocus: { type: String, default: '' },
    summary: { type: String, default: '' },
    dailyStepGuidance: { type: String, default: '' },
    dailySchedule: [
      {
        timeWindow: { type: String, default: '' },
        activity: { type: String, default: '' },
        purpose: { type: String, default: '' },
      },
    ],
    days: [
      {
        day: { type: Number, required: true },
        label: { type: String, default: '' },
        focus: { type: String, default: '' },
        mealHabit: { type: String, default: '' },
        movementAndSteps: { type: String, default: '' },
        mindfulnessAndRest: { type: String, default: '' },
      },
    ],
  },
  { timestamps: true },
)
LifestyleRoutinePlanSchema.index({ userId: 1, createdAt: -1 })

export const WaterIntake = mongoose.models.WaterIntake || mongoose.model<IWaterIntake>('WaterIntake', WaterIntakeSchema)
export const SleepRecord = mongoose.models.SleepRecord || mongoose.model<ISleepRecord>('SleepRecord', SleepRecordSchema)
export const ActivityRecord = mongoose.models.ActivityRecord || mongoose.model<IActivityRecord>('ActivityRecord', ActivityRecordSchema)
export const MealLog = mongoose.models.MealLog || mongoose.model<IMealLog>('MealLog', MealLogSchema)
export const DietPlan = mongoose.models.DietPlan || mongoose.model<IDietPlan>('DietPlan', DietPlanSchema)
export const LifestyleRoutinePlan =
  mongoose.models.LifestyleRoutinePlan ||
  mongoose.model<ILifestyleRoutinePlan>('LifestyleRoutinePlan', LifestyleRoutinePlanSchema)
