'use client'

import { Award, Flame, RotateCcw, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { PictogramBadge } from '@/components/healix/pictograms'
import { ProgressRing } from '@/components/healix/progress-ring'
import { ChallengesList } from '@/components/healix/trackers'
import { Btn, Card, PageHeader, Tabs } from '@/components/healix/ui'
import { apiFetch } from '@/lib/api'
import type { PictogramName } from '@/lib/demo-data'
import {
  BADGES,
  badgeProgress,
  canRecoverStreak,
  currentStreak,
  longestStreak,
  totalPoints,
} from '@/lib/health'
import { useApp } from '@/lib/store'
import { cn } from '@/lib/utils'

type PeriodStats = {
  hydrationGlasses: number
  sleepAvgHours: number | null
  activeMinutes: number
  stepsTotal: number
  mealsLogged: number
  medicinesTaken: number
  medicinesScheduled: number
  breathingSessions: number
  breathingMinutes: number
}

export function Journey() {
  const { t, tr, data, today, recoverStreak } = useApp()
  const [range, setRange] = useState<'weekly' | 'monthly'>('weekly')
  const [summary, setSummary] = useState<{
    weekly: PeriodStats
    monthly: PeriodStats
    provenance: { userReported: string[]; systemTracked: string[] }
  } | null>(null)

  useEffect(() => {
    apiFetch<{
      weekly: PeriodStats
      monthly: PeriodStats
      provenance: { userReported: string[]; systemTracked: string[] }
    }>('/api/journey/summary')
      .then(setSummary)
      .catch(() => {})
  }, [data?.points.length])

  if (!data) return null

  const points = totalPoints(data)
  const streak = currentStreak(data, today)
  const bestStreak = longestStreak(data)
  const recoverable = canRecoverStreak(data, today)
  const progress = badgeProgress(data)
  const recentPoints = [...(data.points || [])].reverse().slice(0, 15)
  const stats = summary ? summary[range] : null

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow={t('nav.journey')}
        title={t('jr.title')}
        description={tr('Genuine cross-module activity aggregated from your hydration, sleep, meals, medicines, activity and breathing sessions.')}
      />

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="flex items-center gap-4 bg-primary text-primary-foreground">
          <span className="flex size-12 items-center justify-center rounded-full bg-primary-foreground/15">
            <Sparkles className="size-6" />
          </span>
          <div>
            <p className="text-xs opacity-80">{t('dash.points')}</p>
            <p className="font-serif text-4xl">{points.toLocaleString('en-IN')}</p>
          </div>
        </Card>

        <Card className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <span className="flex size-12 items-center justify-center rounded-full bg-secondary text-primary">
              <Flame className="size-6 text-coral" />
            </span>
            <div>
              <p className="text-xs text-muted-foreground">{t('dash.streak')}</p>
              <p className="font-serif text-4xl text-primary">{streak} days</p>
            </div>
          </div>
          {recoverable && (
            <Btn
              size="sm"
              variant="secondary"
              onClick={async () => {
                await recoverStreak()
                toast.success('Yesterday restored — your streak continues!')
              }}
            >
              <RotateCcw /> Recover
            </Btn>
          )}
        </Card>

        <Card className="flex items-center gap-4">
          <span className="flex size-12 items-center justify-center rounded-full bg-secondary text-primary">
            <Award className="size-6" />
          </span>
          <div>
            <p className="text-xs text-muted-foreground">Best streak</p>
            <p className="font-serif text-4xl text-primary">{bestStreak} days</p>
          </div>
        </Card>
      </div>

      {stats && (
        <Card className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-2xl text-primary">{tr('Cross-module summary')}</h2>
              <p className="text-xs text-muted-foreground">
                {tr('User-reported logs vs system-tracked breathing timers & dose records — never fabricated.')}
              </p>
            </div>
            <Tabs
              tabs={[
                { id: 'weekly', label: tr('Last 7 days') },
                { id: 'monthly', label: tr('Last 30 days') },
              ]}
              value={range}
              onChange={setRange}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-2xl bg-secondary/40 p-3.5">
              <span className="text-[11px] uppercase text-muted-foreground">{tr('Hydration')}</span>
              <p className="mt-1 font-serif text-2xl text-primary">{stats.hydrationGlasses} {t('dash.glasses')}</p>
            </div>
            <div className="rounded-2xl bg-secondary/40 p-3.5">
              <span className="text-[11px] uppercase text-muted-foreground">{tr('Sleep avg')}</span>
              <p className="mt-1 font-serif text-2xl text-primary">{stats.sleepAvgHours !== null ? `${stats.sleepAvgHours}h` : '—'}</p>
            </div>
            <div className="rounded-2xl bg-secondary/40 p-3.5">
              <span className="text-[11px] uppercase text-muted-foreground">{tr('Activity')}</span>
              <p className="mt-1 font-serif text-2xl text-primary">{stats.activeMinutes} min</p>
            </div>
            <div className="rounded-2xl bg-secondary/40 p-3.5">
              <span className="text-[11px] uppercase text-muted-foreground">{tr('Meals logged')}</span>
              <p className="mt-1 font-serif text-2xl text-primary">{stats.mealsLogged}</p>
            </div>
            <div className="rounded-2xl bg-secondary/40 p-3.5">
              <span className="text-[11px] uppercase text-muted-foreground">{tr('Doses tracked')}</span>
              <p className="mt-1 font-serif text-2xl text-primary">{stats.medicinesTaken}/{stats.medicinesScheduled}</p>
            </div>
            <div className="rounded-2xl bg-secondary/40 p-3.5">
              <span className="text-[11px] uppercase text-muted-foreground">{tr('Breathing')}</span>
              <p className="mt-1 font-serif text-2xl text-primary">{stats.breathingSessions} ({stats.breathingMinutes}m)</p>
            </div>
          </div>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <Card className="flex flex-col gap-4">
          <h2 className="font-serif text-2xl text-primary">{t('dash.challenges')}</h2>
          <ChallengesList />
        </Card>

        <Card className="flex flex-col gap-4">
          <h2 className="font-serif text-2xl text-primary">{tr('Recent wellness activity')}</h2>
          {recentPoints.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">
              {tr('Log a glass of water, meal, sleep, breathing session or medicine dose to start your wellness log.')}
            </p>
          ) : (
            <ul className="flex max-h-80 flex-col divide-y divide-border overflow-y-auto">
              {recentPoints.map((p, idx) => (
                <li key={`${p.key}-${idx}`} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">{tr(p.label)}</p>
                    <p className="text-xs text-muted-foreground">{p.date}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-primary">
                    +{p.points} {t('common.points')}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <section className="flex flex-col gap-4">
        <h2 className="font-serif text-3xl text-primary">{t('dash.achievements')}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {BADGES.map((b) => {
            const p = progress[b.id]
            const unlocked = p.value >= p.target
            return (
              <Card
                key={b.id}
                className={cn(
                  'flex flex-col items-center gap-3 text-center',
                  unlocked ? 'border-primary/25' : 'border-dashed opacity-85',
                )}
              >
                <ProgressRing value={p.value / p.target} size={80} stroke={6} color={unlocked ? 'var(--primary)' : 'var(--coral)'} label={tr(b.title)}>
                  <PictogramBadge name={b.icon as PictogramName} size="sm" bare className={unlocked ? 'text-primary' : 'text-muted-foreground'} />
                </ProgressRing>
                <div>
                  <p className="font-medium text-foreground">{tr(b.title)}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{tr(b.detail)}</p>
                  <p className="mt-2 text-xs font-semibold text-primary">
                    {unlocked ? tr('Unlocked') : `${Math.min(p.value, p.target)} / ${p.target}`}
                  </p>
                </div>
              </Card>
            )
          })}
        </div>
      </section>
    </div>
  )
}
