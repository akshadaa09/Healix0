'use client'

import { Languages } from 'lucide-react'
import { LANGUAGES, type Lang } from '@/lib/i18n'
import { useApp } from '@/lib/store'
import { cn } from '@/lib/utils'

export function LanguageSwitcher({ className }: { className?: string }) {
  const { lang, setLang, t } = useApp()
  return (
    <label className={cn('relative inline-flex items-center', className)}>
      <span className="sr-only">{t('common.language')}</span>
      <Languages className="pointer-events-none absolute left-3 size-4 text-primary" aria-hidden="true" />
      <select
        value={lang}
        onChange={(e) => setLang(e.target.value as Lang)}
        className="h-9 cursor-pointer appearance-none rounded-full border border-border bg-card pl-9 pr-4 text-sm font-medium text-foreground outline-none transition hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring/40"
      >
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>
            {l.native} ({l.label})
          </option>
        ))}
      </select>
    </label>
  )
}
