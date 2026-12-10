import type { Lang } from './i18n'
import type { Profile } from './health'

/**
 * INTEGRATION POINT — AI assistant
 * This demo uses a local, rule-based responder so the prototype runs without any API keys.
 * Replace `respond()` with a call to your backend, e.g. POST /api/assistant { messages, profile, lang },
 * where the Express server calls the model provider and streams the reply back.
 */

export const EMERGENCY_RE = /chest pain|can'?t breathe|cannot breathe|breathless|unconscious|faint|stroke|seizure|suicid|bleeding heavily|heart attack|poison|overdose/i

type Rule = { match: RegExp; reply: (p: Profile) => string }

const RULES: Rule[] = [
  {
    match: /sleep|insomnia|neend/i,
    reply: () =>
      'A few gentle habits help most people sleep better:\n\n• Keep the same wake-up time every day, even on weekends.\n• Dim screens and bright lights 30–60 minutes before bed.\n• Avoid tea or coffee after 3 PM.\n• A light dinner 2–3 hours before sleeping helps digestion.\n• Try 4-7-8 breathing: inhale 4s, hold 7s, exhale 8s.\n\nIf you regularly sleep under 6 hours or snore loudly, it is worth speaking to a doctor.',
  },
  {
    match: /hba1c|sugar|diabet/i,
    reply: (p) =>
      `HbA1c reflects your average blood sugar over roughly 3 months.\n\n• Below 5.7% — usually considered normal\n• 5.7–6.4% — prediabetes range\n• 6.5% or above — may indicate diabetes\n\n${p.bloodSugar === 'unknown' || p.bloodSugar === 'later' || !p.bloodSugar ? 'I notice your blood sugar isn’t recorded in your profile yet. A simple fasting test at any lab can fill that gap.' : `Your profile notes a blood sugar of ${p.bloodSugar} mg/dL.`}\n\nOnly a doctor can interpret your result in context — bring your report to your next visit.`,
  },
  {
    match: /paracetamol|bp medicine|blood pressure|hypertension/i,
    reply: () =>
      'Paracetamol is generally considered safer than painkillers like ibuprofen for people on blood pressure medicines, because NSAIDs can raise BP and affect the kidneys.\n\nStill, please confirm with your doctor or pharmacist — dose limits depend on your liver health, weight and other medicines. Never exceed the dose on the label.',
  },
  {
    match: /dehydrat|water|thirst|paani/i,
    reply: () =>
      'Early signs of dehydration include:\n\n• Dark yellow urine or urinating less often\n• Dry mouth and lips\n• Headache or tiredness\n• Dizziness when standing up\n\nSip water steadily through the day, and add ORS in hot weather or after diarrhoea. Seek care quickly if there is confusion, very little urine, or fainting.',
  },
  {
    match: /breakfast|heart|diet|food|khana|meal/i,
    reply: (p) =>
      `Here are a few heart-friendly Indian breakfasts${p.food ? ` that suit a ${p.food.toLowerCase()} diet` : ''}:\n\n• Vegetable oats upma with peanuts\n• Moong dal chilla with mint chutney\n• Ragi dosa with sambar\n• Poha with vegetables, lemon and a handful of sprouts\n\nKeep oil light, add a fruit like guava or papaya, and go easy on salt.`,
  },
  {
    match: /thyro/i,
    reply: () =>
      'For thyroid tablets like levothyroxine: take them on an empty stomach with plain water, then wait 30–60 minutes before tea, coffee or breakfast. Keep calcium and iron supplements at least 4 hours apart. Regular TSH tests help your doctor adjust the dose.',
  },
  {
    match: /fever|bukhar|cold|cough/i,
    reply: () =>
      'For a mild fever, cough or cold: rest, drink plenty of fluids, and paracetamol can ease fever if your doctor has said it’s fine for you.\n\nPlease see a doctor if the fever is above 102°F, lasts over 3 days, or comes with breathlessness, a rash, severe headache or confusion.',
  },
  {
    match: /stress|anxi|tension|mental/i,
    reply: () =>
      'I’m sorry things feel heavy. A few things that can help right now: slow breathing for two minutes, a short walk outside, and talking to someone you trust.\n\nIf stress is affecting your sleep or daily life, Tele-MANAS (14416) offers free, confidential support in many Indian languages, 24×7.',
  },
]

const FALLBACK = (p: Profile) =>
  `Thanks for asking${p.fullName ? `, ${p.fullName.split(' ')[0]}` : ''}. I can help explain symptoms, reports, medicines, food and everyday wellness. Could you tell me a little more — for example, how long this has been happening and whether anything makes it better or worse?`

const EMERGENCY_REPLY =
  'This could be a medical emergency. Please call 112 (or 108 for an ambulance) right away, or go to the nearest emergency department. If someone is with you, ask them to stay with you. I’m here for information, but urgent symptoms need in-person care immediately.'

const PREFIX: Partial<Record<Lang, string>> = {
  hi: '(डेमो: विस्तृत हिन्दी उत्तर बैकएंड से आएंगे)\n\n',
}

export function respond(message: string, profile: Profile, lang: Lang, attachment?: string): string {
  if (EMERGENCY_RE.test(message)) return EMERGENCY_REPLY
  if (attachment)
    return `${PREFIX[lang] ?? ''}I’ve received “${attachment}”. In the full version, Healix reads the values in your report and explains each one in simple language, flagging anything outside the usual range.\n\nFor now, tell me which values you’d like explained — for example “What does TSH 6.2 mean?”`
  const rule = RULES.find((r) => r.match.test(message))
  return (PREFIX[lang] ?? '') + (rule ? rule.reply(profile) : FALLBACK(profile))
}
