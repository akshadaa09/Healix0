'use client'

import Link from 'next/link'
import { Bell, BellOff, CheckCheck, Clock, Moon, Pause, Play, Plus, Send, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Btn, Card, Field, Modal, PageHeader, Tabs, inputClass } from '@/components/healix/ui'
import { ApiError, apiFetch } from '@/lib/api'
import { formatTime } from '@/lib/medicines'
import { useApp, type AppNotification } from '@/lib/store'
import { cn } from '@/lib/utils'

type ReminderRuleItem = {
  id: string
  category: 'medicine' | 'hydration' | 'sleep' | 'exercise' | 'appointment'
  title: string
  body: string
  time: string
  timezone: string
  enabled: boolean
  pausedUntil: string | null
  snoozedUntil: string | null
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  return Uint8Array.from([...rawData].map((char) => char.charCodeAt(0)))
}

export function NotificationCentre() {
  const { t, tr, data, updateProfile, markNotificationRead, markAllNotificationsRead } = useApp()
  const [tab, setTab] = useState<'inbox' | 'rules' | 'settings'>('inbox')
  const [rules, setRules] = useState<ReminderRuleItem[]>([])
  const [notifications, setNotifications] = useState<AppNotification[]>(data?.notifications || [])
  const [pushCount, setPushCount] = useState(0)
  const [pushBusy, setPushBusy] = useState(false)

  const [quietStart, setQuietStart] = useState(data?.profile.quietHoursStart || '22:30')
  const [quietEnd, setQuietEnd] = useState(data?.profile.quietHoursEnd || '07:00')
  const [timezone, setTimezone] = useState(data?.profile.timezone || 'Asia/Kolkata')

  const [ruleOpen, setRuleOpen] = useState(false)
  const [ruleForm, setRuleForm] = useState({
    category: 'hydration' as ReminderRuleItem['category'],
    title: 'Drink a glass of water',
    body: 'Gentle hydration check-in',
    time: '11:00',
  })

  const loadCentre = useCallback(async () => {
    try {
      const res = await apiFetch<{
        pushSubscribedCount: number
        quietHours: { start: string; end: string; timezone: string }
        notifications: AppNotification[]
        rules: ReminderRuleItem[]
      }>('/api/notifications')
      setPushCount(res.pushSubscribedCount)
      setQuietStart(res.quietHours.start)
      setQuietEnd(res.quietHours.end)
      setTimezone(res.quietHours.timezone)
      setNotifications(res.notifications || [])
      setRules(res.rules || [])
    } catch {
      // keep existing state
    }
  }, [])

  useEffect(() => {
    loadCentre()
  }, [loadCentre])

  if (!data) return null

  async function enableWebPush() {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      return toast.error('Web Push is not supported in this browser. In-app notifications remain active.')
    }
    setPushBusy(true)
    try {
      const perm = await Notification.requestPermission()
      if (perm !== 'granted') {
        setPushBusy(false)
        return toast('Push permission declined — in-app notifications remain active.')
      }
      const reg = await navigator.serviceWorker.register('/sw.js')
      await navigator.serviceWorker.ready
      const { publicKey } = await apiFetch<{ publicKey: string }>('/api/notifications/vapid-public-key')
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      })
      const json = sub.toJSON()
      await apiFetch('/api/notifications/subscribe', {
        method: 'POST',
        json: {
          endpoint: sub.endpoint,
          keys: json.keys,
        },
      })
      await loadCentre()
      toast.success('Web Push notifications enabled')
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to subscribe to Web Push')
    } finally {
      setPushBusy(false)
    }
  }

  async function disableWebPush() {
    setPushBusy(true)
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration('/sw.js')
        const sub = await reg?.pushManager.getSubscription()
        if (sub) {
          await apiFetch('/api/notifications/subscribe', { method: 'DELETE', json: { endpoint: sub.endpoint } })
          await sub.unsubscribe()
        }
      } else {
        await apiFetch('/api/notifications/subscribe', { method: 'DELETE' })
      }
      await loadCentre()
      toast('Web Push unsubscribed')
    } catch {
      toast.error('Could not unsubscribe')
    } finally {
      setPushBusy(false)
    }
  }

  async function sendTestPush() {
    setPushBusy(true)
    try {
      await apiFetch('/api/notifications/test-push', { method: 'POST' })
      toast.success('Test push dispatched to your browser')
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Could not send push')
    } finally {
      setPushBusy(false)
    }
  }

  async function createRule(e: React.FormEvent) {
    e.preventDefault()
    try {
      await apiFetch('/api/notifications/rules', {
        method: 'POST',
        json: { ...ruleForm, timezone },
      })
      await loadCentre()
      setRuleOpen(false)
      toast.success('Reminder schedule saved')
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to create rule')
    }
  }

  async function patchRule(id: string, body: Record<string, unknown>, msg: string) {
    try {
      await apiFetch(`/api/notifications/rules/${id}`, { method: 'PATCH', json: body })
      await loadCentre()
      toast.success(msg)
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to update rule')
    }
  }

  async function deleteRule(id: string) {
    try {
      await apiFetch(`/api/notifications/rules/${id}`, { method: 'DELETE' })
      await loadCentre()
      toast('Reminder schedule deleted')
    } catch {
      toast.error('Failed to delete rule')
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow={t('notif.title')}
        title={tr('Smart Notification Centre')}
        description={tr('Persistent backend schedules, Web Push notifications with in-app fallback, snooze, pause and quiet hours.')}
        action={
          <Btn onClick={() => setRuleOpen(true)}>
            <Plus /> {tr('Add reminder')}
          </Btn>
        }
      />

      <Tabs
        tabs={[
          { id: 'inbox', label: `${tr('Inbox')} (${notifications.filter((n) => !n.read).length})` },
          { id: 'rules', label: `${tr('Schedules')} (${rules.length})` },
          { id: 'settings', label: tr('Push & quiet hours') },
        ]}
        value={tab}
        onChange={setTab}
        className="self-start"
      />

      {tab === 'inbox' && (
        <Card className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl text-primary">{t('notif.title')}</h2>
            {notifications.some((n) => !n.read) && (
              <Btn
                size="sm"
                variant="secondary"
                onClick={async () => {
                  await markAllNotificationsRead()
                  await loadCentre()
                }}
              >
                <CheckCheck /> {t('notif.markAll')}
              </Btn>
            )}
          </div>
          {notifications.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">{t('notif.empty')}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {notifications.map((n) => (
                <li key={n.id} className={cn('flex items-start justify-between gap-4 py-3.5', !n.read && 'bg-secondary/20 px-3 rounded-2xl')}>
                  <Link
                    href={n.href || '/dashboard'}
                    onClick={() => {
                      if (!n.read) markNotificationRead(n.id)
                    }}
                    className="min-w-0 flex-1"
                  >
                    <p className="font-medium text-foreground">{tr(n.title)}</p>
                    <p className="text-sm text-muted-foreground">{tr(n.body)}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{new Date(n.createdAt).toLocaleString('en-IN')}</p>
                  </Link>
                  {!n.read && (
                    <Btn
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        await markNotificationRead(n.id)
                        await loadCentre()
                      }}
                    >
                      {tr('Mark read')}
                    </Btn>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === 'rules' && (
        <div className="flex flex-col gap-4">
          {rules.length === 0 ? (
            <Card className="py-12 text-center">
              <p className="font-serif text-2xl text-primary">No custom reminder schedules yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Add recurring hydration, sleep wind-down, exercise, or medicine schedules that persist across server restarts.
              </p>
              <Btn className="mt-4" onClick={() => setRuleOpen(true)}>
                <Plus /> Add reminder
              </Btn>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {rules.map((r) => (
                <Card key={r.id} className="flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-medium uppercase text-primary">
                        {r.category}
                      </span>
                      <h3 className="mt-1 font-serif text-xl text-primary">{r.title}</h3>
                      <p className="text-xs text-muted-foreground">
                        {formatTime(r.time)} · {r.timezone}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => patchRule(r.id, { enabled: !r.enabled }, r.enabled ? 'Reminder paused' : 'Reminder enabled')}
                      className={cn(
                        'relative h-7 w-12 cursor-pointer rounded-full transition',
                        r.enabled ? 'bg-primary' : 'bg-muted',
                      )}
                      aria-label={`Toggle ${r.title}`}
                    >
                      <span className={cn('absolute top-1 size-5 rounded-full bg-card shadow transition-all', r.enabled ? 'left-6' : 'left-1')} />
                    </button>
                  </div>
                  {r.body && <p className="text-sm text-muted-foreground">{r.body}</p>}
                  {(r.pausedUntil || r.snoozedUntil) && (
                    <p className="text-xs text-accent-foreground">
                      {r.pausedUntil ? `Paused until ${new Date(r.pausedUntil).toLocaleString('en-IN')}` : ''}
                      {r.snoozedUntil ? `Snoozed until ${new Date(r.snoozedUntil).toLocaleTimeString('en-IN')}` : ''}
                    </p>
                  )}
                  <div className="mt-auto flex flex-wrap gap-2 pt-1">
                    <Btn size="sm" variant="secondary" onClick={() => patchRule(r.id, { snoozeMinutes: 30 }, 'Snoozed 30 minutes')}>
                      <Clock /> Snooze 30m
                    </Btn>
                    {r.pausedUntil ? (
                      <Btn size="sm" variant="outline" onClick={() => patchRule(r.id, { pauseHours: 0 }, 'Resumed')}>
                        <Play /> Resume
                      </Btn>
                    ) : (
                      <Btn size="sm" variant="outline" onClick={() => patchRule(r.id, { pauseHours: 24 }, 'Paused for 24h')}>
                        <Pause /> Pause 24h
                      </Btn>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteRule(r.id)}
                      className="ml-auto flex size-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-destructive"
                      aria-label={`Delete ${r.title}`}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'settings' && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card className="flex flex-col gap-4">
            <div className="flex items-center gap-2 text-primary">
              {pushCount > 0 ? <Bell className="size-5" /> : <BellOff className="size-5" />}
              <h2 className="font-serif text-2xl">Browser Web Push (VAPID)</h2>
            </div>
            <p className="text-sm text-muted-foreground">
              {pushCount > 0
                ? `Active on ${pushCount} device/browser subscription(s). In-app inbox fallback is always enabled.`
                : 'Enable Service Worker Web Push notifications to receive alerts even when Healix is in a background tab.'}
            </p>
            <div className="flex flex-wrap gap-2">
              {pushCount === 0 ? (
                <Btn onClick={enableWebPush} disabled={pushBusy}>
                  <Bell /> Enable Web Push
                </Btn>
              ) : (
                <>
                  <Btn variant="secondary" onClick={sendTestPush} disabled={pushBusy}>
                    <Send /> Test push notification
                  </Btn>
                  <Btn variant="outline" onClick={disableWebPush} disabled={pushBusy}>
                    Disable push
                  </Btn>
                </>
              )}
            </div>
          </Card>

          <Card className="flex flex-col gap-4">
            <div className="flex items-center gap-2 text-primary">
              <Moon className="size-5" />
              <h2 className="font-serif text-2xl">Quiet hours & time zone</h2>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                await updateProfile({ quietHoursStart: quietStart, quietHoursEnd: quietEnd, timezone })
                toast.success('Quiet hours & timezone saved')
              }}
              className="flex flex-col gap-3"
            >
              <div className="grid grid-cols-2 gap-3">
                <Field label="Quiet from" htmlFor="qh-start">
                  <input id="qh-start" type="time" value={quietStart} onChange={(e) => setQuietStart(e.target.value)} className={inputClass} />
                </Field>
                <Field label="Quiet until" htmlFor="qh-end">
                  <input id="qh-end" type="time" value={quietEnd} onChange={(e) => setQuietEnd(e.target.value)} className={inputClass} />
                </Field>
              </div>
              <Field label="Time zone" htmlFor="qh-tz">
                <select id="qh-tz" value={timezone} onChange={(e) => setTimezone(e.target.value)} className={inputClass}>
                  <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                  <option value="UTC">UTC</option>
                  <option value="Asia/Dubai">Asia/Dubai</option>
                  <option value="Asia/Singapore">Asia/Singapore</option>
                  <option value="Europe/London">Europe/London</option>
                  <option value="America/New_York">America/New_York</option>
                </select>
              </Field>
              <Btn type="submit" size="sm" className="self-start">
                {t('common.save')}
              </Btn>
            </form>
          </Card>
        </div>
      )}

      <Modal open={ruleOpen} onClose={() => setRuleOpen(false)} title="Create reminder schedule">
        <form onSubmit={createRule} className="flex flex-col gap-4">
          <Field label="Category" htmlFor="rule-cat">
            <select
              id="rule-cat"
              value={ruleForm.category}
              onChange={(e) => setRuleForm((f) => ({ ...f, category: e.target.value as ReminderRuleItem['category'] }))}
              className={inputClass}
            >
              <option value="hydration">Hydration</option>
              <option value="sleep">Sleep wind-down</option>
              <option value="exercise">Exercise / walk</option>
              <option value="medicine">Medicine</option>
              <option value="appointment">Appointment prep</option>
            </select>
          </Field>
          <Field label="Reminder title" htmlFor="rule-title">
            <input id="rule-title" value={ruleForm.title} onChange={(e) => setRuleForm((f) => ({ ...f, title: e.target.value }))} className={inputClass} required />
          </Field>
          <Field label="Time" htmlFor="rule-time">
            <input id="rule-time" type="time" value={ruleForm.time} onChange={(e) => setRuleForm((f) => ({ ...f, time: e.target.value }))} className={inputClass} required />
          </Field>
          <Field label="Note" htmlFor="rule-body" optional="Optional">
            <input id="rule-body" value={ruleForm.body} onChange={(e) => setRuleForm((f) => ({ ...f, body: e.target.value }))} className={inputClass} />
          </Field>
          <div className="flex justify-end gap-2">
            <Btn variant="ghost" onClick={() => setRuleOpen(false)}>{t('common.cancel')}</Btn>
            <Btn type="submit">{t('common.save')}</Btn>
          </div>
        </form>
      </Modal>
    </div>
  )
}
