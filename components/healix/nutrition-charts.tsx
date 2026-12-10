'use client'

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import type { MealMacros, NutrientMicronutrient } from '@/lib/health'
import { useApp } from '@/lib/store'
import { cn } from '@/lib/utils'

const SLICE_COLORS = ['#254c3b', '#4d8b6f', '#0f766e', '#d8a18a']

export function computeMacroDistribution(macros?: MealMacros) {
  if (!macros) return null
  const p = Math.max(0, macros.proteinG || 0)
  const c = Math.max(0, macros.carbsG || 0)
  const fib = Math.max(0, macros.fiberG || 0)
  const f = Math.max(0, macros.fatG || 0)
  const totalGrams = Math.max(1, p + c + fib + f)
  const proteinPct = Math.round((p / totalGrams) * 100)
  const carbsPct = Math.round((c / totalGrams) * 100)
  const fiberPct = Math.round((fib / totalGrams) * 100)
  const fatPct = Math.max(0, 100 - proteinPct - carbsPct - fiberPct)

  const balanceLabel =
    p >= 14 && fib >= 6
      ? 'Balanced high-protein & high-fibre meal'
      : fib >= 5
        ? 'Fibre-rich balanced meal'
        : p >= 12
          ? 'Protein-balanced meal'
          : 'Light balanced nourishment'

  return { proteinPct, carbsPct, fiberPct, fatPct, balanceLabel }
}

export function NutritionPieChart({
  macros,
  kcal,
  size = 'sm',
  className,
}: {
  macros?: MealMacros
  kcal?: number
  size?: 'sm' | 'md'
  className?: string
}) {
  const { tr } = useApp()
  const dist = computeMacroDistribution(macros)
  if (!macros || !dist) return null

  const chartData = [
    { name: tr('Protein'), pct: dist.proteinPct, grams: macros.proteinG },
    { name: tr('Carbs'), pct: dist.carbsPct, grams: macros.carbsG },
    { name: tr('Dietary fibre'), pct: dist.fiberPct, grams: macros.fiberG },
    { name: tr('Fats'), pct: dist.fatPct, grams: macros.fatG },
  ]

  const dim = size === 'sm' ? 104 : 152
  const inner = size === 'sm' ? 28 : 44
  const outer = size === 'sm' ? 46 : 66

  return (
    <div className={cn('flex flex-col gap-2.5 rounded-2xl bg-secondary/40 p-3.5', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">
          {tr('Balanced diet nutrition breakdown')}
        </span>
        {kcal !== undefined && kcal > 0 && (
          <span className="rounded-full bg-card px-2.5 py-0.5 text-xs font-semibold text-primary">
            {kcal.toLocaleString('en-IN')} kcal
          </span>
        )}
      </div>

      <div className="flex items-center gap-3">
        <div className="shrink-0" style={{ width: dim, height: dim }}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                dataKey="pct"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={inner}
                outerRadius={outer}
                paddingAngle={2}
                strokeWidth={0}
              >
                {chartData.map((_, i) => (
                  <Cell key={i} fill={SLICE_COLORS[i]} />
                ))}
              </Pie>
              <Tooltip
                formatter={(value: unknown, _name: unknown, entry: { payload?: { name?: string; grams?: number } }) => [
                  `${value}% (${entry?.payload?.grams ?? 0}g)`,
                  entry?.payload?.name || '',
                ]}
                contentStyle={{
                  borderRadius: 12,
                  border: '1px solid var(--border)',
                  background: 'var(--card)',
                  fontSize: 11,
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="min-w-0 flex-1 space-y-1 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-foreground">
              <span className="size-2 rounded-full bg-[#254c3b]" /> {tr('Protein')}
            </span>
            <span className="font-semibold text-primary">
              {dist.proteinPct}% · {macros.proteinG}g
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-foreground">
              <span className="size-2 rounded-full bg-[#4d8b6f]" /> {tr('Carbs')}
            </span>
            <span className="font-medium text-foreground">
              {dist.carbsPct}% · {macros.carbsG}g
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-foreground">
              <span className="size-2 rounded-full bg-[#0f766e]" /> {tr('Dietary fibre')}
            </span>
            <span className="font-semibold text-primary">
              {dist.fiberPct}% · {macros.fiberG}g
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-foreground">
              <span className="size-2 rounded-full bg-[#d8a18a]" /> {tr('Fats')}
            </span>
            <span className="font-medium text-foreground">
              {dist.fatPct}% · {macros.fatG}g
            </span>
          </div>
        </div>
      </div>

      <p className="border-t border-border/50 pt-1.5 text-[11px] font-medium text-primary">
        {tr(dist.balanceLabel)}
      </p>
    </div>
  )
}

export function VitaminsBadges({
  items,
  label,
}: {
  items?: NutrientMicronutrient[]
  label?: string
}) {
  const { tr } = useApp()
  if (!items || items.length === 0) return null
  return (
    <div className="flex flex-col gap-1.5">
      {label && <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">{tr(label)}</p>}
      <div className="flex flex-wrap gap-1.5">
        {items.map((v, idx) => (
          <span
            key={`${v.name}-${idx}`}
            className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-card px-2.5 py-0.5 text-[11px] text-foreground"
          >
            <span className="font-medium text-primary">{tr(v.name)}</span>
            {v.amount ? <span className="text-muted-foreground">· {tr(v.amount)}</span> : null}
          </span>
        ))}
      </div>
    </div>
  )
}
