'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'
import { ArrowRight, CheckCircle2, HeartPulse, ShieldCheck, Stethoscope, UserCheck } from 'lucide-react'
import { Eyebrow, btnClass } from '@/components/healix/ui'
import { PortalTopBar } from '@/components/portals/portal-shared'
import { useApp } from '@/lib/store'

export function PortalSelector() {
  const { session } = useApp()

  const portals = [
    {
      id: 'patient',
      pill: 'Patient Care',
      icon: HeartPulse,
      iconWrap: 'bg-primary text-primary-foreground',
      title: 'Patient Portal',
      subtitle: 'Complete daily health ecosystem with AI guidance, nutrition planning, reminders, and emergency support.',
      features: [
        'AI Health Assistant, Patterns & Visit Prep',
        'Interactive 3D Pinpoint Symptom Map & Face Scanner',
        'AI Diet Planner & Dynamic Smart Grocery List',
        'Automatic Medicine Stock & Refill Alarms + SOS',
      ],
      primaryHref: session ? '/dashboard' : '/login',
      primaryLabel: session ? 'Open Dashboard' : 'Sign In',
      primaryVariant: 'primary' as const,
      secondaryHref: session ? '/symptoms' : '/signup',
      secondaryLabel: session ? 'Open Symptom Map' : 'Create Account',
    },
    {
      id: 'doctor',
      pill: 'Clinical Workspace',
      icon: Stethoscope,
      iconWrap: 'bg-secondary text-primary',
      title: 'Doctor Portal',
      subtitle: 'Dedicated workspace for physicians to manage appointments, inspect patient health reports, and review vitals.',
      features: [
        'Physician Overview & Consultation Schedule',
        'Incoming Appointment Requests & Confirmations',
        'Patient-Shared Lab Reports & Clinical Notes',
        'Active Patient Roster & Status Workflow',
      ],
      primaryHref: '/doctor-portal',
      primaryLabel: 'Sign In',
      primaryVariant: 'secondary' as const,
      secondaryHref: '/doctor-portal?mode=signup',
      secondaryLabel: 'Create Account',
    },
    {
      id: 'admin',
      pill: 'Operations Console',
      icon: ShieldCheck,
      iconWrap: 'bg-accent/35 text-accent-foreground',
      title: 'Admin Portal',
      subtitle: 'Centralized platform management for clinician verification, patient safety, analytics, and health content.',
      features: [
        'Platform Growth & Module Analytics',
        'Doctor Verification & Credential Review Queue',
        'Patient & Caregiver Account Management',
        'Healthcare Schemes & Clinical Content Publishing',
      ],
      primaryHref: '/admin-portal',
      primaryLabel: 'Sign In',
      primaryVariant: 'coral' as const,
      secondaryHref: '',
      secondaryLabel: '',
    },
  ]

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <PortalTopBar activePortal="selector" />

      <main className="mx-auto max-w-7xl px-5 py-12 md:px-8 md:py-16">
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-4 text-center">
          <Eyebrow>Healix Healthcare Ecosystem</Eyebrow>
          <h1 className="text-display text-4xl text-balance text-primary sm:text-5xl md:text-6xl">
            Choose your <em className="text-accent-foreground/85 italic">Healix</em> portal
          </h1>
          <p className="max-w-2xl leading-relaxed text-pretty text-muted-foreground">
            Sign in or create your account for the portal that fits your role across patient care, clinical consultations, and platform administration.
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          {portals.map((p, idx) => {
            const Icon = p.icon
            return (
              <motion.section
                key={p.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: idx * 0.08 }}
                className="flex flex-col justify-between rounded-3xl border border-border bg-card p-6 transition hover:border-primary/40 md:p-7"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <span className={`flex size-12 shrink-0 items-center justify-center rounded-2xl ${p.iconWrap}`}>
                      <Icon className="size-6" />
                    </span>
                    <span className="inline-flex items-center rounded-full bg-secondary px-3 py-1 text-[11px] font-medium text-primary">
                      {p.pill}
                    </span>
                  </div>

                  <h2 className="mt-5 font-serif text-3xl text-primary">{p.title}</h2>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{p.subtitle}</p>

                  <ul className="mt-5 space-y-2.5 border-t border-border/70 pt-4">
                    {p.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5 text-xs font-medium text-foreground">
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 flex flex-col gap-2.5 pt-2">
                  <Link href={p.primaryHref} className={btnClass(p.primaryVariant, 'lg')}>
                    {p.primaryLabel} <ArrowRight />
                  </Link>
                  {p.secondaryHref && p.secondaryLabel && (
                    <Link href={p.secondaryHref} className={btnClass('outline', 'md')}>
                      {p.secondaryLabel}
                    </Link>
                  )}
                </div>
              </motion.section>
            )
          })}
        </div>

        <div className="mt-8 flex items-center justify-center gap-4 text-xs text-muted-foreground">
          <Link href="/" className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline">
            <UserCheck className="size-3.5" /> Return to Healix Landing Page
          </Link>
        </div>
      </main>
    </div>
  )
}
