import Link from 'next/link'
import { cn } from '@/lib/utils'

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn('size-8', className)} fill="none">
      <circle cx="16" cy="16" r="15" fill="var(--primary)" />
      <path
        d="M11 8.5c0 5 10 5 10 7.5s-10 2.5-10 7.5M21 8.5c0 5-10 5-10 7.5s10 2.5 10 7.5"
        stroke="var(--primary-foreground)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="16" cy="16" r="1.8" fill="var(--coral)" />
    </svg>
  )
}

export function Logo({ href = '/', className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn('inline-flex items-center gap-2.5', className)} aria-label="HEALIX home">
      <LogoMark />
      <span className="font-serif text-2xl tracking-wide text-primary">Healix</span>
    </Link>
  )
}
