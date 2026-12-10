'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import { Bell, CheckCheck, Eye, LayoutGrid, LogOut, Mic, MoreHorizontal, Phone, Sparkles, User, Volume2, VolumeX, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { AlarmRunner } from '@/components/healix/alarm-runner'
import { LanguageSwitcher } from '@/components/healix/language-switcher'
import { Logo, LogoMark } from '@/components/healix/logo'
import { Pictogram } from '@/components/healix/pictograms'
import { speakOutLoud, stopSpeech } from '@/lib/alarm'
import { MODULES, type PictogramName } from '@/lib/demo-data'
import { BADGES, totalPoints, unlockedBadges } from '@/lib/health'
import { getLangMeta, type TKey } from '@/lib/i18n'
import { useApp } from '@/lib/store'
import { cn } from '@/lib/utils'

type NavItem = { href: string; label: TKey; icon?: PictogramName; lucide?: typeof LayoutGrid; id?: string }

const NAV: NavItem[] = [
  { href: '/dashboard', label: 'nav.dashboard', lucide: LayoutGrid },
  ...MODULES.map((m) => ({ href: m.href, label: m.label, icon: m.icon, id: m.id })),
  { href: '/journey', label: 'nav.journey', lucide: Sparkles },
  { href: '/profile', label: 'nav.profile', lucide: User },
]

function NavIcon({ item, className }: { item: NavItem; className?: string }) {
  if (item.icon) return <Pictogram name={item.icon} className={cn('size-5', className)} strokeWidth={2.2} />
  const Icon = item.lucide!
  return <Icon className={cn('size-5', className)} aria-hidden="true" />
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    hydrated,
    session,
    data,
    account,
    lang,
    t,
    tr,
    logout,
    visitModule,
    markBadgesSeen,
    markNotificationRead,
    markAllNotificationsRead,
  } = useApp()
  const langMeta = getLangMeta(lang)
  const router = useRouter()
  const pathname = usePathname()
  const [moreOpen, setMoreOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [elderlyMode, setElderlyMode] = useState(false)
  const [readingPage, setReadingPage] = useState(false)

  useEffect(() => {
    try {
      const saved = localStorage.getItem('healix:elderlyMode') === '1'
      setElderlyMode(saved)
      document.documentElement.dataset.elderly = saved ? 'true' : 'false'
    } catch {
      // ignore storage errors
    }
  }, [])

  function toggleElderlyMode() {
    const next = !elderlyMode
    setElderlyMode(next)
    try {
      localStorage.setItem('healix:elderlyMode', next ? '1' : '0')
      document.documentElement.dataset.elderly = next ? 'true' : 'false'
    } catch {
      // ignore
    }
    toast.success(next ? tr('Elderly Mode enabled: larger bold text, buttons & voice reader') : tr('Standard view restored'))
  }

  function toggleReadPageAloud() {
    if (readingPage) {
      stopSpeech()
      setReadingPage(false)
      return
    }
    const mainEl = document.querySelector('main')
    const raw = (mainEl?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 1400)
    if (!raw) return
    setReadingPage(true)
    const ok = speakOutLoud(raw, langMeta.speechLang || 'en-IN', () => setReadingPage(false))
    if (!ok) {
      setReadingPage(false)
      toast.error(tr('Voice playback is unavailable in this browser.'))
    }
  }

  useEffect(() => {
    if (!hydrated) return
    if (!session) router.replace(`/login?next=${encodeURIComponent(pathname)}`)
    else if (data && !data.onboarded) router.replace('/onboarding')
  }, [hydrated, session, data, router, pathname])

  const moduleId = MODULES.find((m) => pathname.startsWith(m.href))?.id
  useEffect(() => {
    if (moduleId && data && !data.visited.includes(moduleId)) visitModule(moduleId)
  }, [moduleId, data, visitModule])

  useEffect(() => {
    setMoreOpen(false)
    setNotifOpen(false)
  }, [pathname])

  const unlocked = data ? unlockedBadges(data) : []
  const fresh = data ? unlocked.filter((id) => !data.seenBadges.includes(id)) : []
  const freshKey = fresh.join(',')
  useEffect(() => {
    if (!freshKey) return
    const ids = freshKey.split(',')
    ids.forEach((id) => {
      const b = BADGES.find((x) => x.id === id)
      if (b) toast.success(`${tr('Badge unlocked')} · ${tr(b.title)}`, { description: tr(b.detail) })
    })
    markBadgesSeen(ids)
  }, [freshKey, markBadgesSeen, tr])

  if (!hydrated || !session || !data?.onboarded) {
    return (
      <div className="flex min-h-dvh items-center justify-center" aria-busy="true">
        <LogoMark className="size-12 animate-pulse" />
        <span className="sr-only">Loading Healix…</span>
      </div>
    )
  }

  const isActive = (href: string) => (href === '/dashboard' ? pathname === href : pathname.startsWith(href))
  const points = totalPoints(data)
  const notifications = data.notifications || []
  const unreadCount = notifications.filter((n) => !n.read).length
  const primaryMobile = NAV.filter((n) => ['/dashboard', '/assistant', '/diet', '/medicines'].includes(n.href))
  const moreMobile = NAV.filter((n) => !primaryMobile.includes(n))

  async function handleLogout() {
    await logout()
    toast(tr('Logged out'), { description: tr('See you soon. Take care.') })
    router.replace('/')
  }

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[264px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-border bg-card px-4 py-6 lg:flex">
        <div className="px-3">
          <Logo href="/dashboard" />
        </div>
        <nav aria-label="App" className="mt-8 flex flex-1 flex-col gap-0.5 overflow-y-auto">
          {NAV.map((item) => {
            const active = isActive(item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition',
                  active ? 'font-medium text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                {active && <motion.span layoutId="nav-active" className="absolute inset-0 rounded-xl bg-secondary" transition={{ type: 'spring', damping: 30, stiffness: 400 }} />}
                <NavIcon item={item} className="relative" />
                <span className="relative">{t(item.label)}</span>
              </Link>
            )
          })}
        </nav>
        <div className="flex flex-col gap-3 border-t border-border pt-4">
          <Link href="/journey" className="flex items-center justify-between rounded-2xl bg-primary px-4 py-3 text-primary-foreground">
            <span className="text-xs opacity-80">{t('dash.points')}</span>
            <span className="font-serif text-xl">{points.toLocaleString('en-IN')}</span>
          </Link>
          <div className="flex items-center gap-3 px-1">
            <Link href="/profile" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary font-serif text-primary">
              {(data.profile.fullName || account?.name || 'H').charAt(0)}
            </Link>
            <Link href="/profile" className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-medium text-foreground">{data.profile.fullName || account?.name}</span>
              <span className="truncate text-xs text-muted-foreground">{account?.email}</span>
            </Link>
            <button type="button" onClick={handleLogout} className="flex size-9 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground" aria-label={t('nav.logout')}>
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border/60 bg-background/85 px-5 backdrop-blur-md md:px-8">
          <div className="lg:hidden">
            <Logo href="/dashboard" />
          </div>
          <p className="hidden text-sm text-muted-foreground lg:block">
            {new Date().toLocaleDateString(langMeta.speechLang || 'en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleElderlyMode}
              title={tr('Toggle Elderly-Friendly Mode (larger bold controls & audio assistance)')}
              className={cn(
                'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition',
                elderlyMode
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-card text-foreground hover:border-primary/40',
              )}
            >
              <Eye className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{tr('Elderly Mode')}</span>
            </button>
            <button
              type="button"
              onClick={toggleReadPageAloud}
              title={tr('Listen to this page read aloud')}
              className={cn(
                'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition',
                readingPage
                  ? 'border-primary bg-secondary text-primary'
                  : 'border-border bg-card text-foreground hover:border-primary/40',
              )}
            >
              {readingPage ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
              <span className="hidden md:inline">{readingPage ? tr('Stop Audio') : tr('Listen')}</span>
            </button>
            <a href="tel:112" className="hidden h-9 items-center gap-2 rounded-full border border-destructive/30 px-3.5 text-sm font-medium text-destructive transition hover:bg-destructive/10 sm:inline-flex">
              <Phone className="size-3.5" aria-hidden="true" /> {t('common.emergency')} 112
            </a>
            {data?.profile.emergencyContactPhone && (
              <a
                href={`tel:${data.profile.emergencyContactPhone}`}
                title={data.profile.emergencyContactName || data.profile.emergencyContactRelation || 'Emergency Contact'}
                className="hidden h-9 items-center gap-1.5 rounded-full border border-primary/30 bg-secondary/50 px-3 text-xs font-medium text-primary transition hover:bg-secondary md:inline-flex"
              >
                <Phone className="size-3.5" aria-hidden="true" />
                <span className="max-w-[120px] truncate">
                  {data.profile.emergencyContactName || data.profile.emergencyContactRelation || 'ICE'}: {data.profile.emergencyContactPhone}
                </span>
              </a>
            )}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative flex size-9 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-foreground transition hover:border-primary/40"
                aria-label={t('notif.title')}
                aria-expanded={notifOpen}
              >
                <Bell className="size-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full bg-accent text-[10px] font-semibold text-accent-foreground">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 top-11 z-50 w-80 rounded-3xl border border-border bg-card p-4 shadow-[0_20px_50px_-24px_rgba(37,76,59,0.45)] sm:w-96">
                  <div className="mb-3 flex items-center justify-between">
                    <Link href="/notifications" onClick={() => setNotifOpen(false)} className="font-serif text-lg text-primary hover:underline">
                      {t('notif.title')}
                    </Link>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => markAllNotificationsRead()}
                        className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-primary hover:underline"
                      >
                        <CheckCheck className="size-3.5" /> {t('notif.markAll')}
                      </button>
                    )}
                  </div>
                  {notifications.length === 0 ? (
                    <p className="py-6 text-center text-sm text-muted-foreground">{t('notif.empty')}</p>
                  ) : (
                    <ul className="flex max-h-80 flex-col gap-2 overflow-y-auto">
                      {notifications.map((n) => (
                        <li
                          key={n.id}
                          className={cn(
                            'rounded-2xl border p-3 text-sm transition',
                            n.read ? 'border-border/60 bg-background/60' : 'border-primary/25 bg-secondary/40',
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              href={n.href || '/dashboard'}
                              onClick={() => {
                                if (!n.read) markNotificationRead(n.id)
                                setNotifOpen(false)
                              }}
                              className="flex flex-1 flex-col gap-0.5"
                            >
                              <span className="font-medium text-foreground">{tr(n.title)}</span>
                              <span className="text-xs leading-relaxed text-muted-foreground">{tr(n.body)}</span>
                            </Link>
                            {!n.read && (
                              <button
                                type="button"
                                onClick={() => markNotificationRead(n.id)}
                                className="mt-1 size-2.5 shrink-0 cursor-pointer rounded-full bg-primary"
                                aria-label="Mark as read"
                              />
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                  <Link
                    href="/notifications"
                    onClick={() => setNotifOpen(false)}
                    className="mt-3 block rounded-full bg-secondary py-2 text-center text-xs font-medium text-primary hover:bg-secondary/70"
                  >
                    {tr('Manage schedules & push alerts')}
                  </Link>
                </div>
              )}
            </div>
            <LanguageSwitcher />
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-5 pb-32 pt-8 md:px-8 lg:pb-16">
          <AnimatePresence mode="wait">
            <motion.div key={pathname} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}>
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile bottom navigation */}
      <nav aria-label="Mobile app" className="fixed inset-x-3 bottom-3 z-40 flex items-center justify-between rounded-3xl border border-border bg-card/95 px-2 py-2 shadow-[0_20px_50px_-24px_rgba(37,76,59,0.45)] backdrop-blur lg:hidden">
        {primaryMobile.map((item) => {
          const active = isActive(item.href)
          return (
            <Link key={item.href} href={item.href} aria-current={active ? 'page' : undefined} className={cn('flex flex-1 flex-col items-center gap-1 rounded-2xl py-1.5 text-[10px] font-medium', active ? 'bg-secondary text-primary' : 'text-muted-foreground')}>
              <NavIcon item={item} />
              <span className="max-w-16 truncate">{t(item.label)}</span>
            </Link>
          )
        })}
        <button type="button" onClick={() => setMoreOpen(true)} className={cn('flex flex-1 cursor-pointer flex-col items-center gap-1 rounded-2xl py-1.5 text-[10px] font-medium', moreMobile.some((m) => isActive(m.href)) ? 'bg-secondary text-primary' : 'text-muted-foreground')} aria-haspopup="dialog" aria-expanded={moreOpen}>
          <MoreHorizontal className="size-5" aria-hidden="true" />
          {t('nav.more')}
        </button>
      </nav>

      <AnimatePresence>
        {moreOpen && (
          <motion.div className="fixed inset-0 z-50 bg-foreground/30 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMoreOpen(false)}>
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={t('nav.more')}
              className="absolute inset-x-0 bottom-0 rounded-t-3xl bg-card p-5 pb-8"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 320 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-4 flex items-center justify-between">
                <span className="font-serif text-2xl text-primary">{t('nav.more')}</span>
                <button type="button" onClick={() => setMoreOpen(false)} className="flex size-9 cursor-pointer items-center justify-center rounded-full bg-muted" aria-label={t('common.close')}>
                  <X className="size-4" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {moreMobile.map((item) => (
                  <Link key={item.href} href={item.href} className={cn('flex flex-col items-center gap-2 rounded-2xl border p-3 text-center text-xs', isActive(item.href) ? 'border-primary bg-secondary text-primary' : 'border-border text-foreground')}>
                    <NavIcon item={item} className="size-6 text-primary" />
                    {t(item.label)}
                  </Link>
                ))}
              </div>
              <div className="mt-4 flex flex-col gap-2">
                <a href="tel:112" className="flex items-center justify-center gap-2 rounded-full border border-destructive/30 py-2.5 text-sm font-medium text-destructive">
                  <Phone className="size-4" /> {t('common.emergency')} 112
                </a>
                {data?.profile.emergencyContactPhone && (
                  <a
                    href={`tel:${data.profile.emergencyContactPhone}`}
                    className="flex items-center justify-center gap-2 rounded-full border border-primary/30 bg-secondary/50 py-2.5 text-sm font-medium text-primary"
                  >
                    <Phone className="size-4" />
                    {data.profile.emergencyContactName || data.profile.emergencyContactRelation || 'ICE'}: {data.profile.emergencyContactPhone}
                  </a>
                )}
                <button type="button" onClick={handleLogout} className="flex cursor-pointer items-center justify-center gap-2 rounded-full bg-muted py-2.5 text-sm">
                  <LogOut className="size-4" /> {t('nav.logout')}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <AlarmRunner />
      {elderlyMode && (
        <div className="fixed bottom-20 left-4 z-40 flex flex-wrap items-center gap-2 rounded-full border-2 border-primary bg-card/95 px-3 py-2 shadow-xl backdrop-blur lg:bottom-6 lg:left-72">
          <button
            type="button"
            onClick={toggleReadPageAloud}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground"
          >
            {readingPage ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
            {readingPage ? tr('Stop Reading') : tr('Listen to Page')}
          </button>
          <Link
            href="/assistant"
            className="inline-flex items-center gap-2 rounded-full border-2 border-primary bg-secondary px-4 py-2 text-sm font-bold text-primary"
          >
            <Mic className="size-4" /> {tr('Voice Helper')}
          </Link>
        </div>
      )}
    </div>
  )
}
