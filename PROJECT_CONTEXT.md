# HEALIX — Project Context

Last updated: Phase 1 Kickoff (2026-12-08)

## Architecture Overview
- **Frontend**: Next.js 16.4.6 (App Router, React 19, TypeScript, Tailwind CSS v4, Framer Motion, Recharts, Lucide React, Sonner).
  - Visual system: Warm Ivory (`#faf9f6`), Pure White (`#ffffff`), Soft Sage (`#dce8df`), Forest Green (`#254c3b`), Muted Coral (`#d8a18a`), `DM Serif Display` + `Inter` + `Noto Sans Devanagari`.
  - Next.js rewrites `/api/:path*` -> `http://127.0.0.1:4000/api/:path*` (`next.config.mjs`).
  - Central client state: `lib/store.tsx` (`AppProvider`), calling Express backend via `lib/api.ts` (`apiFetch`).
- **Backend**: Node.js + Express.js (`server/app.ts`, `server/index.ts`, port `4000`).
  - Database: MongoDB Atlas (`MONGODB_URI`, `MONGODB_DB_NAME=healix`, Mongoose).
  - Auth: JWT (`healix_token` httpOnly cookie + Bearer header) + bcryptjs password hashing + `requireAuth` middleware.
  - Security: Helmet, CORS (`FRONTEND_URL`), `express-rate-limit`, Zod input validation, owner-scoped Mongo queries, private `uploads/` directory outside `public/`.

## Configured Environment Variables (names only — never store secrets here)
- `PORT`, `NODE_ENV`, `MONGODB_URI`, `MONGODB_DB_NAME`, `FRONTEND_URL`, `BACKEND_URL`
- `JWT_SECRET`, `JWT_EXPIRES_IN`
- `GEMINI_API_KEY`, `GEMINI_MODEL`
- `GOOGLE_MAPS_SERVER_API_KEY` (Places + Routes keys in `.env`), `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`
- `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_BUSINESS_ACCOUNT_ID`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`
- `YOUTUBE_API` (for Phase 2)

## Existing Database Models (`server/models/`)
- `User.ts` (`User`)
- `UserProfile.ts` (`UserProfile` — includes `consent`, `whatsapp`, `preferredLanguage`, `goals`, medical & lifestyle fields)
- `HealthReading.ts` (`HealthReading`)
- `Conversation.ts` (`Conversation` + embedded `ChatMessage`)
- `WellnessLogs.ts` (`WaterIntake`, `SleepRecord`, `ActivityRecord`, `MealLog`, `DietPlan`)
- `Medicine.ts` (`Medicine`, `MedicineReminder`, `PrescriptionDocument`)
- `Doctor.ts` (`Doctor`, `Appointment`)
- `Scheme.ts` (`HealthcareScheme`, `SavedScheme`)
- `WellnessProgress.ts` (`WellnessProgress`, `Notification`)
- `WhatsAppLog.ts` (`WhatsAppMessageLog`, `WhatsAppWebhookEvent`)

## Existing API Routes (`server/routes/`)
- `/api/health`
- `/api/auth/*` (`register`, `login`, `logout`, `forgot-password`, `reset-password`, `me`)
- `/api/profile/*` (`PUT /`, `POST /onboarding`, `DELETE /health-data`, `GET/POST/DELETE /readings`)
- `/api/assistant/*` (`conversations`, `upload`, `chat`, `insights`)
- `/api/diet/*` (`water`, `sleep`, `activity`, `meals`, `plans`, `plans/generate`)
- `/api/medicines/*` (`CRUD`, `doses`, `prescriptions` upload/download/delete)
- `/api/doctors/*` (`doctors`, `appointments` create/reschedule/cancel)
- `/api/schemes/*` (`list`, `match`, `explain`, `save`)
- `/api/nearby/*` (`config`, `geocode`, `places`, `route`)
- `/api/journey/*` (`challenges/toggle`, `recover-streak`, `visit`, `badges/seen`, `notifications`)
- `/api/whatsapp/*` (`webhook` GET/POST, `status`, `opt-in`, `test`)

## Completed Baseline & Verification
- MongoDB Atlas live CRUD verified.
- Gemini live Chat + Diet generation verified (using fallback chain `gemini-2.5-flash` -> `gemini-3.5-flash` -> `gemini-3.8-flash` -> `gemini-3.5-flash-lite` on transient 503).
- Google Places + Routes + Places-based geocoding live verified.
- WhatsApp Cloud API backend/webhooks/opt-in implemented; live Meta Graph API returns OAuth error code 200 subcode 5258005 ("API access blocked") requiring Meta Developer Console app/token resolution.
- Webpack production build (`npx next build --webpack`) succeeds (`next build` Turbopack panics on Node v26 PostCSS worker subprocess).

## Completed Phases
- **Phase 1 (Completed)**:
  - **22 Eighth Schedule Languages**: Registered all 22 languages in `lib/i18n.ts` + `lib/i18n/indic-core.ts` (`en`, `hi`, `as`, `bn`, `brx`, `doi`, `gu`, `kn`, `ks`, `kok`, `mai`, `ml`, `mni`, `mr`, `ne`, `or`, `pa`, `sa`, `sat`, `sd`, `ta`, `te`), with RTL support (`ks`, `sd`), full `en`/`hi` dictionaries, native-script core UI translations with honest English fallback for the remaining 20 languages, and full 22-language Gemini prompting.
  - **Interactive Symptom Awareness & Body Map**: `SymptomAssessment` schema (`server/models/SymptomAssessment.ts`), `/api/symptoms` (`GET /`, `GET /:id`, `POST /assess`, `DELETE /:id`), `lib/symptoms-data.ts`, `components/modules/symptoms.tsx`, `app/(app)/symptoms/page.tsx` with front/back interactive SVG map, multi-region selection, dynamic follow-up questions, Gemini structured non-diagnostic report, emergency escalation, and cross-links to AI Assistant & Nearby Care.
  - **AI Assistant & Dashboard**: Added consented symptom context (`includeSymptoms`, `assessmentId`) to `/api/assistant/chat` and `components/modules/assistant.tsx`; added Symptom Awareness overview card to `components/dashboard/dashboard.tsx`.
  - **Verification**: `tsc --noEmit` (0 errors), `npm run test:api` (11/11 passed), `npx next build --webpack` (18/18 routes built).
- **Phase 2 (Completed)**:
  - **Diet & Adult BMI**: Added meal editing (`PUT /api/diet/meals/:id`), adult BMI calculator with WHO categories and South Asian clinical awareness note in `components/modules/diet.tsx`.
  - **Yoga, Exercise, Breathing & YouTube Library**: Created `YouTubeCache` (24h TTL), `WellnessFavorite`, `BreathingSession` (`server/models/WellnessLibrary.ts`), YouTube Data API v3 proxy (`server/services/youtube.ts` using `YOUTUBE_API`), `/api/wellness/*` routes (`server/routes/wellness.ts`), `BreathingWidget` (`components/healix/breathing-widget.tsx`), and `/wellness` page (`components/modules/wellness.tsx`).
  - **Verification**: Live YouTube API verified (9 Yoga videos + MongoDB cache hit on repeat request), live Hindi Symptom Awareness Gemini call verified, `npm run test:api` (12/12 passed), `npx next build --webpack` (19/19 routes built).
- **Phase 3 (Completed)**:
  - **Hydration & Sleep**: Added custom glass size (`waterGlassMl`), medical fluid restriction awareness (`fluidRestrictionEnabled`, `fluidRestrictionNote`), bedtime/wake schedules (`sleepScheduleBedtime`, `sleepScheduleWakeTime`), and "Can't Sleep" interactive breathing panel inside `components/modules/diet.tsx` & `components/healix/trackers.tsx`.
  - **Medicine & Prescription Scanner**: Added `POST /api/medicines/scan` using Gemini Vision/PDF extraction (`scanPrescriptionOrMedicine`) with strict anti-guessing rules and mandatory user verification modal before saving; added dose `snoozed` state, `refillDate`, and `remainingDoses` refill alerts.
  - **Verification**: `tsc --noEmit` (0 errors), `npm run test:api` (12/12 passed), `npx next build --webpack` (19/19 routes built).

- **Phase 4 (Completed)**:
  - **Smart Notification Centre**: `public/sw.js` Service Worker, Web Push + VAPID (`server/services/push.ts`, `AppConfig`, `PushSubscriptionModel`), persistent `ReminderRule` scheduling (`server/services/reminders.ts`), quiet hours & timezone support, `/api/notifications/*`, `/notifications` page.
  - **Find Care Near You & Emergency Access**: Business-listing disclaimer, 112/108 emergency quick strip, doctor directory cross-links.
- **Phase 5 (Completed)**:
  - **Government Healthcare Schemes**: Seeded & verified PM-JAY, Ayushman Vaya Vandana (70+), CGHS, eSanjeevani, ABDM (ABHA), Ayushman Bharat Niramayam MP, Deendayal Antyodaya Upchar Yojana (MP), JSY, PMSMA, Jan Aushadhi with official URLs, helplines, last-verified dates, and YouTube tutorials (`GET /api/schemes/:slug/tutorials`).
- **Phase 6 (Completed)**:
  - **Wellness Journey**: Cross-module 7-day & 30-day aggregation (`GET /api/journey/summary`) distinguishing user-reported vs system-tracked data.
  - **Profile & Privacy**: Emergency contact, password change (`POST /api/auth/change-password`), JSON archive export (`GET /api/profile/export`), and full account deletion (`DELETE /api/auth/account`).

## Known Limitations / External Requirements
- **WhatsApp Cloud API**: Backend, opt-in, webhook GET/POST HMAC verification, and deduplication are implemented; live Meta Graph API currently returns `OAuthException code 200 / subcode 5258005` ("API access blocked"), requiring Meta Developer Console app/permission/token configuration and a public HTTPS URL for webhooks.
- **Google Maps Geocoding API**: Not activated on the project's Google Cloud keys (`REQUEST_DENIED`), so `server/services/places.ts` uses Places API (New) text search to resolve manual addresses.
- **Regional Language Depth**: English and Hindi have full UI coverage; the remaining 20 Eighth Schedule languages have native-script navigation/core UI strings with English fallback for secondary copy, while Gemini AI responds directly in all 22 selected languages.
- **Next.js Production Build**: Uses `next build --webpack` (`package.json` `build` script) because Turbopack panics on PostCSS child processes under Node v26.


## Phase 7: Find Care Upgrade & Connected Healthcare Ecosystem
### Find Care (Google Maps, Places & Routes + Verified Affiliations)
- **Schema (`server/models/Doctor.ts`)**: Added optional `hospitalPlaceId`, `affiliationVerified` (default `false`), `clinicAddress`, `lat`, `lng`, `phone`, `verificationNote`.
- **Services & Routes (`server/services/places.ts`, `server/routes/nearby.ts`, `server/routes/doctors.ts`)**:
  - Added `'Doctor'` place category alongside `'Hospital'`, `'Clinic'`, `'Pharmacy'`, `'Lab'`, and `'Emergency'`.
  - Added `describeCoordinates` / `GET /api/nearby/reverse` for human-readable GPS location labels.
  - Scoped `searchNearbyHealthcare` using `locationBias` + locality anchor (`locationLabel`) and local distance filtering so searched cities (e.g., Indore) return local results rather than distant cities.
  - Enriched `/api/nearby/places` and added `GET /api/nearby/hospital-details?placeId=...` returning only doctors where `affiliationVerified: true && hospitalPlaceId === placeId`. Unlinked doctors/clinics never invent hospital affiliations.
- **UI (`components/modules/nearby.tsx`, `components/modules/doctors.tsx`)**:
  - Auto-requests browser Geolocation on load (with graceful denied-permission fallback & manual city/PIN search + `"Change location"` + `"Save location"`).
  - Separates hospital-affiliated doctors (verified-only Hospital Details Modal) from independent clinics & city-scoped Healix directory doctors (Doctor/Clinic Details Modal with route calculation across `DRIVE`, `TWO_WHEELER`, `WALK`).

### Connected Cross-Module Workflows (Protected: AI Assistant & Diet untouched)
- **Symptom Awareness → Yoga & Exercise (`components/modules/symptoms.tsx`, `components/modules/wellness.tsx`)**:
  - Transparent safety rule (`evaluateMovementSafety`) gates gentle Yoga/Stretching/Relaxation suggestions only to low-risk reports without red-flag symptoms; `"Explore Recommended Exercises"` passes consented context to `/wellness`.
  - Exercise recommendations are suppressed when `urgent_emergency`, `prompt_medical_review`, `severe`, or red-flag keywords are detected, prioritizing Find Care instead.
- **Symptom Awareness → Find Care & Assistant (`components/modules/symptoms.tsx`, `components/modules/nearby.tsx`)**:
  - `"Find Care Near You"` passes concern, region, urgency, and `assessmentId` to `/nearby` with a clear context banner and `"Back to Symptom Check"` navigation without claiming unverified specialist matching.
  - Optional user-triggered `/assistant?assessmentId=...` link preserved without modifying `assistant.tsx`.
- **Find Care → Medicine Tracker (`components/modules/nearby.tsx`, `components/modules/doctors.tsx`, `components/modules/medicines.tsx`)**:
  - Optional `"Log prescription manually"` actions open `/medicines?fromCare=1&provider=...` with an explicit manual-entry modal (no AI-invented medicine names or dosages).
- **Wellness Connections**: Safe contextual links to `/journey` hydration/sleep tracking on low-risk symptom & wellness views without modifying Diet & Nutrition.


## Phase 8: Full 23-Language i18n, AI Assistant Voice/TTS, 3D Body, Dynamic AI Diet Planner & Modal Focus Fix
- **Medicine Input Bug Fix (`components/healix/ui.tsx`)**: Resolved root cause where `Modal`'s `useEffect([open, onClose])` fired `panel.current?.focus()` on every parent keystroke re-render because inline `onClose` lambdas created new references; stabilized via `onCloseRef` and checking `!panel.current.contains(document.activeElement)`.
- **Medicine Tracker Schedule & Connections (`components/modules/medicines.tsx`)**: Separated **Upcoming & Due** vs **Completed Today** sections; added `?fromAssistant=1` draft pre-fill flow alongside `?fromCare=1`.
- **23-Language System (`lib/i18n.ts`, `lib/i18n/indic-core.ts`, `lib/store.tsx`, `server/models/TranslationCache.ts`, `server/services/i18n.ts`, `server/routes/i18n.ts`)**:
  - Added Urdu (`ur`, RTL) alongside English and the other 21 Scheduled Languages (all 22 Eighth Schedule languages + English = 23 total) across backend schemas (`UserProfile`, `profile.ts`, `assistant.ts`, `gemini.ts`) and frontend `LANGUAGES` with BCP-47 `speechLang` codes.
  - Built `/api/i18n/bundle` and `/api/i18n/translate` backed by Gemini + persistent MongoDB `TranslationCache` so UI labels, module content, awareness cards, diet/symptom labels, and dynamic text translate cleanly into the user's selected language across sessions.
- **AI Health Assistant Voice, TTS & Module Links (`components/modules/assistant.tsx`, `server/routes/assistant.ts`)**:
  - Added browser SpeechRecognition voice input bound to `speechLang` (with review/edit before sending + permission/unsupported fallbacks) and Text-to-Speech listen + mute/stop controls.
  - Added contextual cross-module quick actions (`Open 3D Symptom Check`, `Open AI Diet Planner`, `Add Medicine Reminder`, `Find Care Near You`).
- **Interactive 3D Human Body (`components/healix/body-3d.tsx`, `components/modules/symptoms.tsx`)**:
  - Replaced flat 2D SVG body map with an interactive WebGL Three.js 3D anatomical human model featuring OrbitControls rotation/zoom, front/back camera presets, raycast hover/click highlighting across all 12 body regions, and internal heart/lung/digestive/spinal indicators.
- **Personalized AI Diet & Nutrition Planner (`components/modules/diet.tsx`, `server/routes/diet.ts`, `server/services/gemini.ts`, `server/services/mealImage.ts`, `server/models/UserProfile.ts`, `server/models/WellnessLogs.ts`)**:
  - Replaced static meal cards with first-time nutrition onboarding (`dietProfile`), a daily check-in modal (cravings, portion lightness, home ingredients, variety toggle, adaptive streamlining after 3 interactions), macros/ingredients/prep steps, single-meal AI replacement (`/api/diet/plans/:id/replace-meal`), saved favourites (`/api/diet/favorites`), and dynamic Wikimedia PageImages dish photography.

### Diet Planner Completion Details
- Removed static hardcoded `MEAL_PLAN` from `lib/demo-data.ts` so every plan originates dynamically from MongoDB `DietPlan` & Gemini.
- Added `portionSize` to `DietPlanSchema` (`server/models/WellnessLogs.ts`), `DietPlanMeal` (`lib/health.ts`), and Gemini prompts/parsers (`server/services/gemini.ts`), ensuring every meal specifies food name, portion size, calories, nutrients (`proteinG`, `carbsG`, `fatG`, `fiberG`), ingredients, preparation steps, and alternatives.
- Connected all 10 profile parameters (age, height, weight, goals, activity level, food preference, allergies/restrictions, health conditions, budget, and daily routine) plus daily mood/ingredients check-in and `tr(...)` rendering in the user's selected language.
- Improved Gemini model fallback resilience (`server/services/gemini.ts`): `httpOptions.timeout` tuned to `28000ms` (allowing structured 4-meal JSON generation without premature aborts), `modelCooldownUntil` skips transiently `503`/`429` models (e.g., intermittent `gemini-2.5-flash` 503 spikes), `validateText` retries structurally invalid outputs on healthy fallback models, and candidate chain prioritizes active quota flash-lite models (`gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-2.5-flash`, `gemini-3.8-flash`, `gemini-2.5-pro`).
- Holistic AI Diet & Behaviour Analysis (`server/routes/diet.ts`, `server/models/WellnessLogs.ts`, `server/routes/auth.ts`, `lib/store.tsx`, `lib/api.ts`, `components/modules/diet.tsx`):
  - `POST /api/diet/plans/generate` aggregates the user's holistic Healix records (`UserProfile`, `WaterIntake`, `SleepRecord`, `ActivityRecord`, `MealLog`, `Medicine`, `SymptomAssessment`, `HealthReading`, `Conversation`) alongside expanded interactive questionnaire answers (`currentConcerns`, `energyAndSleepToday`, `wantToEat`, `cravings`, `portionStyle`, `availableIngredients`, `varietyMode`).
  - Gemini generates and persists `DietPlan.analysis` (`healthSummary`, `behaviorInsights`, `hydrationAndTimingTip`, `focusAreas`, `recordedSignals`) right alongside the 4 tailored meals (`Breakfast`, `Lunch`, `Snack`, `Dinner`).
  - `lib/api.ts` defaults `cache: 'no-store'` and `lib/store.tsx` immediately updates `data.dietPlans` on `generateDietPlan` and `replaceDietMeal` so the newly generated plan renders immediately on screen.
  - Removed all static meal pictures (`meal-*.png`) from `components/modules/diet.tsx` meal cards, replacing them with dynamic calorie/macro distribution bars, portion sizes, alternatives, ingredients/preparation steps, and the holistic AI health & behaviour analysis panel.
- **Extended Diet Meal Log & Multi-Sound Reminder Alarms (`lib/alarm.ts`, `components/healix/alarm-runner.tsx`, `components/healix/trackers.tsx`, `components/modules/diet.tsx`, `components/modules/medicines.tsx`, `server/models/UserProfile.ts`, `server/models/WellnessLogs.ts`, `server/routes/profile.ts`, `server/routes/diet.ts`)**:
  - Extended `MealLog` with `portionSize`, `hungerBefore`, `digestiveFeedback`, `qualityTags`, and `notes`, displaying daily home-cooked/protein/digestion insights and feeding them into Gemini meal analysis.
  - Added persisted `UserProfile.reminderSettings` for Water interval reminders (`60`/`90`/`120 min` active window), Sleep bedtime (`22:00`) & early wake-up (`06:00`) alarms, and Medicine dose alarms.
  - Built Web Audio synthesizer + WAV fallback + optional SpeechSynthesis spoken reminders in `lib/alarm.ts` (`soft-chime`, `water-drop`, `medical-beep`, `morning-bell`) and global `AlarmRunner` in `AppShell` with grace-window schedule matching, browser notification permission requests, and live Snooze / Stop Sound / `+1 Glass Done` / `Mark Taken` controls.
  - Synchronized `UserProfile.reminderSettings` changes in `server/routes/profile.ts` into MongoDB `ReminderRule` records so Notification Centre and backend scheduler reflect enabled Water, Sleep Bedtime, and Early Wake-Up schedules cleanly.
- **Per-Meal Nutrition Pie Charts & Vitamins Breakdown (`components/healix/nutrition-charts.tsx`, `POST /api/diet/meals/analyze`, `server/services/gemini.ts`)**:
  - Added `vitaminsMinerals` (`name`, `amount`) to every AI-generated meal (`generatePersonalizedMealPlan`, `replaceSingleDietMeal`) and single-meal AI estimator (`analyzeSingleMealNutrition`).
  - Placed Recharts Donut/Pie charts (`NutritionPieChart`, `VitaminsBadges`), recipe search/video links, and unified single `Generate AI plan` (Save + Generate) inside `components/modules/diet.tsx` meal cards.
- **All-India GPS Issue-Based & Rating-Bifurcated Doctors (`server/routes/doctors.ts`, `server/services/places.ts`, `components/modules/doctors.tsx`)**:
  - Added `GET /api/doctors/nearby` mapping health issues/specialties to Google Places API queries around the user's GPS or any searched Indian city/town/PIN code, bifurcating `topRated` (`rating >= 4.0`, highest-rated first) from `otherNearby` (`< 4.0` or unrated, sorted by distance).
  - Replaced the metro-only browse directory in `components/modules/doctors.tsx` with live GPS/city Places results matched to the user's issue or latest symptom check-in.
- **Extreme Pain Practitioner Advisory Pop-Up (`components/modules/symptoms.tsx`)**:
  - Added `getPractitionerRecommendation` mapping body regions, pain severity (`Severe / Extreme pain`), pain types, and warning keywords to recommended medical practitioners (`Emergency Physician / Cardiologist`, `Orthopedic Specialist`, `Gastroenterologist`, `Neurologist`, `Ophthalmologist`, `ENT Specialist`, `Gynecologist / Urologist`, `Dermatologist`, `General Physician`).
  - Automatically opens an interactive **Practitioner guidance for extreme pain** pop-up (`Modal`) when selecting `Severe / Extreme pain` or generating a severe/urgent report, linking directly to **Find Top-Rated Specialists Near Me** (`/doctors?issue=...`), **Nearest Emergency / Hospital** (`/nearby?...&type=Emergency`), and `112`/`108` emergency calls.
- **4-Slice Balanced Diet Pie Charts & 1–2 Week AI Routine Planner (`components/healix/nutrition-charts.tsx`, `components/modules/diet.tsx`, `server/models/WellnessLogs.ts`, `server/routes/diet.ts`)**:
  - Updated `NutritionPieChart` inside each meal card to display a 4-slice balanced distribution (`Protein`, `Carbs`, `Dietary fibre`, `Fats`) with exact grams, percentages, calories, and a balanced-diet indicator.
  - Replaced the manual step counter on `/diet` (`tab=activity`) with `POST /api/diet/routine/generate` (`LifestyleRoutinePlan`) creating personalized 7-day (1-week) or 14-day (2-week) schedules mentioning tailored daily step/walking guidance alongside meal, movement, and rest plans.
- **AI-First Sequenced Yoga, Exercise & Meditation Planner (`components/modules/wellness.tsx`, `server/models/WellnessLibrary.ts`, `server/routes/wellness.ts`)**:
  - Placed personalized AI sequenced planning ahead of the YouTube library (`POST /api/wellness/plan/generate` / `WellnessFlowPlan`), aligning `exercise` → `5-min meditation` → `follow_up_exercise` → `recovery` with the user's AI diet plan, sleep, and symptom safety profile.
  - Added an interactive **Ask AI Yoga & Exercise Coach** (`POST /api/wellness/ask`) and step-to-video/breathing shortcuts.
- Verified runtime requirement: both Next.js (`:3000`) and Express API (`:4000`) must run concurrently via `npm run dev` or `npm run start` so `/api/*` rewrites reach the current Express backend rather than a stale/missing backend process.
