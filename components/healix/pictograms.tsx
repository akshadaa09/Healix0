import { cn } from '@/lib/utils'
import type { PictogramName } from '@/lib/demo-data'

type Shape = { main: string[]; accent?: string[]; circles?: [number, number, number, boolean?][] }

const SHAPES: Record<PictogramName, Shape> = {
  heart: {
    main: ['M24 39s-14-8.2-14-18.6a7.9 7.9 0 0 1 14-5.1 7.9 7.9 0 0 1 14 5.1C38 30.8 24 39 24 39z'],
    accent: ['M13 24h6.5l2.2-4.5 3.3 9 2.3-4.5H35'],
  },
  brain: {
    main: [
      'M22.5 11.5a5.8 5.8 0 0 0-9.6 3.9 6 6 0 0 0-2.6 9.6 6 6 0 0 0 3.6 9.2 6 6 0 0 0 8.6 1.6V11.5z',
      'M25.5 11.5a5.8 5.8 0 0 1 9.6 3.9 6 6 0 0 1 2.6 9.6 6 6 0 0 1-3.6 9.2 6 6 0 0 1-8.6 1.6V11.5z',
      'M15.5 20.5c2.2 0 3.5 1.2 3.5 3.4',
      'M17 30.5c1.8-.9 3.6-.5 5.5.8',
    ],
    accent: ['M33.2 19.2a3.6 3.6 0 1 1-4.4 4.4 2.8 2.8 0 0 0 4.4-4.4z'],
  },
  lungs: {
    main: [
      'M24 7v15',
      'M24 17c-1.6 3-3.6 4.4-6 5',
      'M24 17c1.6 3 3.6 4.4 6 5',
      'M19.5 14.5c-5.6 1.2-9 9.4-9 17.5 0 5 2.8 7.4 6.8 6.6 3.2-.7 4.2-3 4.2-7V17',
      'M28.5 14.5c5.6 1.2 9 9.4 9 17.5 0 5-2.8 7.4-6.8 6.6-3.2-.7-4.2-3-4.2-7V17',
    ],
    accent: ['M14.5 31c1.5-1 3-1 4.5 0', 'M29 31c1.5-1 3-1 4.5 0'],
  },
  hydration: {
    main: ['M24 6.5c6.4 8.2 12.3 14.3 12.3 21.3a12.3 12.3 0 0 1-24.6 0C11.7 20.8 17.6 14.7 24 6.5z', 'M18.5 24.5a7 7 0 0 1 3.5-4.8'],
    accent: ['M15.5 31c2.8 1.8 5.6 1.8 8.5 0s5.7-1.8 8.5 0'],
  },
  nutrition: {
    main: ['M8.5 25h31a15.5 15.5 0 0 1-31 0z', 'M18 40h12'],
    accent: ['M24.5 21.5c0-7 4.8-11.5 11.5-11.5 0 6.6-4.6 11.5-11.5 11.5z', 'M24.5 21.5l6.5-6.5', 'M21.5 21.5c-.6-4.2-3.6-6.8-8-6.8.2 4 3.3 6.6 8 6.8z'],
  },
  medicine: {
    main: [
      'M14.6 33.4a6 6 0 0 1 0-8.5l10.3-10.3a6 6 0 0 1 8.5 8.5L23.1 33.4a6 6 0 0 1-8.5 0z',
    ],
    accent: ['M19.8 19.7l8.5 8.5', 'M33 39l5.5-5.5'],
    circles: [[35.8, 36.2, 4.4]],
  },
  activity: {
    main: ['M26.5 16.5l-4.2 9 6 4.2-2 9', 'M22.3 25.5l-6.3 1.8', 'M25 17.5l6 4 5-1.8', 'M23.8 30.8l-6 6.7'],
    circles: [[29, 10.5, 3]],
    accent: ['M7 40h34'],
  },
  doctor: {
    main: ['M13 8v10a8 8 0 0 0 16 0V8', 'M11 8h4', 'M27 8h4', 'M21 26v4.5a8 8 0 0 0 16 0V27'],
    circles: [[37, 23, 4, true]],
  },
  scheme: {
    main: ['M24 6.5l14 5v10.2c0 8.8-5.8 15.2-14 19.3-8.2-4.1-14-10.5-14-19.3V11.5z'],
    accent: ['M24 17.5v10.5', 'M18.8 22.8h10.4'],
  },
  location: {
    main: ['M24 41s12.5-10.7 12.5-21a12.5 12.5 0 0 0-25 0C11.5 30.3 24 41 24 41z'],
    accent: ['M24 14.5v10', 'M19 19.5h10'],
  },
  assistant: {
    main: ['M9.5 14a5 5 0 0 1 5-5h19a5 5 0 0 1 5 5v12.5a5 5 0 0 1-5 5H20.5l-7.5 6.5v-6.5a3.5 3.5 0 0 1-3.5-3.5z'],
    accent: ['M24 13.5l1.6 3.7 3.7 1.6-3.7 1.6L24 24.1l-1.6-3.7-3.7-1.6 3.7-1.6z'],
  },
}

export function Pictogram({
  name,
  className,
  animate = false,
  strokeWidth = 1.6,
}: {
  name: PictogramName
  className?: string
  animate?: boolean
  strokeWidth?: number
}) {
  const s = SHAPES[name]
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={cn('size-6', animate && 'pictogram-draw', className)}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {s.main.map((d) => (
        <path key={d} d={d} stroke="currentColor" />
      ))}
      {s.circles?.map(([cx, cy, r, accent]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} stroke={accent ? 'var(--coral)' : 'currentColor'} />
      ))}
      {s.accent?.map((d) => (
        <path key={d} d={d} stroke="var(--coral)" />
      ))}
    </svg>
  )
}

export function PictogramBadge({
  name,
  size = 'md',
  tone = 'sage',
  className,
  animate,
  bare,
}: {
  name: PictogramName
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  tone?: 'sage' | 'white' | 'forest'
  className?: string
  animate?: boolean
  bare?: boolean
}) {
  const sizes = {
    xs: 'size-6 [&_svg]:size-4',
    sm: 'size-10 [&_svg]:size-6',
    md: 'size-14 [&_svg]:size-8',
    lg: 'size-20 [&_svg]:size-11',
    xl: 'size-28 [&_svg]:size-16',
  }
  const tones = {
    sage: 'bg-secondary text-primary',
    white: 'bg-card text-primary ring-1 ring-border',
    forest: 'bg-primary text-primary-foreground',
  }
  return (
    <span className={cn('inline-flex shrink-0 items-center justify-center rounded-full', sizes[size], !bare && tones[tone], className)}>
      <Pictogram name={name} animate={animate} />
    </span>
  )
}
