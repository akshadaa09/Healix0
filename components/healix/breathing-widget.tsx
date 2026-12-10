'use client'

import { motion } from 'framer-motion'
import { Pause, Play, Square, Wind } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Btn, Card, Chip } from '@/components/healix/ui'
import { apiFetch } from '@/lib/api'
import { useApp } from '@/lib/store'

type Pattern = {
  id: string
  name: string
  detail: string
  phases: { label: 'Inhale' | 'Hold' | 'Exhale' | 'Rest'; seconds: number; scale: number }[]
}

const PATTERNS: Pattern[] = [
  {
    id: '4-7-8',
    name: '4-7-8 Calm Breathing',
    detail: 'Deeply calming before sleep or during anxious moments',
    phases: [
      { label: 'Inhale', seconds: 4, scale: 1.25 },
      { label: 'Hold', seconds: 7, scale: 1.25 },
      { label: 'Exhale', seconds: 8, scale: 0.85 },
    ],
  },
  {
    id: 'box',
    name: 'Box Breathing (4-4-4-4)',
    detail: 'Steady focus and nervous-system balance',
    phases: [
      { label: 'Inhale', seconds: 4, scale: 1.22 },
      { label: 'Hold', seconds: 4, scale: 1.22 },
      { label: 'Exhale', seconds: 4, scale: 0.85 },
      { label: 'Rest', seconds: 4, scale: 0.85 },
    ],
  },
  {
    id: 'gentle',
    name: 'Gentle 4-6 Breathing',
    detail: 'Longer exhale to settle heart rate gently',
    phases: [
      { label: 'Inhale', seconds: 4, scale: 1.22 },
      { label: 'Exhale', seconds: 6, scale: 0.85 },
    ],
  },
]

export function BreathingWidget({
  onComplete,
  compact,
}: {
  onComplete?: () => void
  compact?: boolean
}) {
  const { refreshMe, tr } = useApp()
  const [patternId, setPatternId] = useState(PATTERNS[0].id)
  const [running, setRunning] = useState(false)
  const [paused, setPaused] = useState(false)
  const [elapsedSec, setElapsedSec] = useState(0)
  const [phaseIndex, setPhaseIndex] = useState(0)
  const [phaseRemaining, setPhaseRemaining] = useState(PATTERNS[0].phases[0].seconds)

  const pattern = useMemo(() => PATTERNS.find((p) => p.id === patternId) ?? PATTERNS[0], [patternId])
  const currentPhase = pattern.phases[phaseIndex % pattern.phases.length]
  const phaseIndexRef = useRef(phaseIndex)
  phaseIndexRef.current = phaseIndex

  useEffect(() => {
    if (!running || paused) return
    const timer = setInterval(() => {
      setElapsedSec((s) => s + 1)
      setPhaseRemaining((rem) => {
        if (rem > 1) return rem - 1
        const nextIdx = (phaseIndexRef.current + 1) % pattern.phases.length
        setPhaseIndex(nextIdx)
        return pattern.phases[nextIdx].seconds
      })
    }, 1000)
    return () => clearInterval(timer)
  }, [running, paused, pattern])

  function startSession() {
    setPhaseIndex(0)
    setPhaseRemaining(pattern.phases[0].seconds)
    setElapsedSec(0)
    setRunning(true)
    setPaused(false)
  }

  async function stopSession() {
    const duration = elapsedSec
    setRunning(false)
    setPaused(false)
    setPhaseIndex(0)
    setPhaseRemaining(pattern.phases[0].seconds)
    setElapsedSec(0)

    if (duration >= 15) {
      try {
        await apiFetch('/api/wellness/breathing', {
          method: 'POST',
          json: { pattern: pattern.name, durationSeconds: duration },
        })
        await refreshMe()
        toast.success(`Breathing session saved (${duration}s)`)
        onComplete?.()
      } catch {
        toast.error('Could not save breathing session')
      }
    }
  }

  const mm = String(Math.floor(elapsedSec / 60)).padStart(2, '0')
  const ss = String(elapsedSec % 60).padStart(2, '0')

  return (
    <Card className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Wind className="size-5 text-primary" />
          <h3 className="font-serif text-2xl text-primary">{tr('Guided breathing')}</h3>
        </div>
        <span className="font-mono text-sm text-muted-foreground">{mm}:{ss}</span>
      </div>

      {!compact && (
        <div className="flex flex-wrap gap-2">
          {PATTERNS.map((p) => (
            <Chip
              key={p.id}
              active={patternId === p.id}
              disabled={running}
              onClick={() => {
                setPatternId(p.id)
                setPhaseIndex(0)
                setPhaseRemaining(p.phases[0].seconds)
              }}
            >
              {tr(p.name)}
            </Chip>
          ))}
        </div>
      )}

      <p className="text-xs text-muted-foreground">{tr(pattern.detail)}</p>

      <div className="flex flex-col items-center justify-center py-4">
        <div className="relative flex size-48 items-center justify-center">
          <motion.div
            className="absolute inset-4 rounded-full bg-secondary"
            animate={{
              scale: running && !paused ? currentPhase.scale : 0.92,
            }}
            transition={{
              duration: running && !paused ? currentPhase.seconds : 0.6,
              ease: 'easeInOut',
            }}
          />
          <div className="relative z-10 flex flex-col items-center text-center">
            <span className="font-serif text-2xl text-primary">
              {running ? (paused ? tr('Paused') : tr(currentPhase.label)) : tr('Ready')}
            </span>
            <span className="mt-1 text-lg font-medium text-foreground">
              {running ? `${phaseRemaining}s` : `${pattern.phases[0].seconds}s`}
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        {!running ? (
          <Btn onClick={startSession}>
            <Play /> {tr('Start breathing')}
          </Btn>
        ) : (
          <>
            <Btn variant="secondary" onClick={() => setPaused((p) => !p)}>
              {paused ? <Play /> : <Pause />}
              {paused ? tr('Resume') : tr('Pause')}
            </Btn>
            <Btn variant="outline" onClick={stopSession}>
              <Square /> {tr('Stop & save')}
            </Btn>
          </>
        )}
      </div>
    </Card>
  )
}
