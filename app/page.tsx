import { Hero } from '@/components/landing/hero'
import { LandingHeader } from '@/components/landing/landing-header'
import {
  AiShowcase,
  FinalCta,
  Footer,
  GamificationPreview,
  ModulesPreview,
  TrustSection,
} from '@/components/landing/sections'

export default function HomePage() {
  return (
    <>
      <LandingHeader />
      <main>
        <Hero />
        <ModulesPreview />
        <AiShowcase />
        <GamificationPreview />
        <TrustSection />
        <FinalCta />
      </main>
      <Footer />
    </>
  )
}
