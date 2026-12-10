# Healix Backend API Reference

Base URL: `/api` (proxied by Next.js to Express on `PORT=4000`).

Authentication uses JWT signed with `JWT_SECRET`, delivered via `httpOnly` cookie (`healix_token`) and/or `Authorization: Bearer <token>` header.

## Health Check
- `GET /api/health` — Returns service status, MongoDB Atlas connectivity, and whether `GEMINI_API_KEY`, `GOOGLE_MAPS_SERVER_API_KEY`, and WhatsApp Cloud API credentials are configured.

## Authentication (`/api/auth`)
- `POST /api/auth/register` — `{ name, email, password }` → creates User, UserProfile, WellnessProgress, returns `{ token, user }`.
- `POST /api/auth/login` — `{ email, password, remember }` → verifies bcrypt hash, returns `{ token, user }`.
- `POST /api/auth/logout` — Clears auth cookie.
- `GET /api/auth/me` *(auth)* — Returns full authenticated user snapshot (profile, medicines, doseLogs, days, chats, appointments, prescriptions, savedSchemeSlugs, healthReadings, dietPlans, notifications).
- `POST /api/auth/forgot-password` — Generates SHA-256 hashed 30-min reset token.
- `POST /api/auth/reset-password` — `{ token, password }` → updates password hash.

## Profile & Health Readings (`/api/profile`, *auth*)
- `PUT /api/profile` — Updates basic/medical/lifestyle profile, preferred language, and consent settings.
- `POST /api/profile/onboarding` — Completes onboarding, enforces health data consent when sensitive values are entered, records baseline `HealthReading`s with measurement date & source, awards +50 points once.
- `DELETE /api/profile/health-data` — Clears sensitive medical fields and reading history.
- `GET /api/profile/readings` — Lists user's recorded `HealthReading` entries.
- `POST /api/profile/readings` — Adds a reading (`type`, `value`, `unit`, `measuredAt`, `source`, `notes`).
- `DELETE /api/profile/readings/:id` — Deletes an owner-scoped reading.

## AI Health Assistant (`/api/assistant`, *auth*)
- `GET /api/assistant/conversations` — Lists user's conversations.
- `POST /api/assistant/upload` — Multipart upload (`file`: PDF/PNG/JPG <= 10 MB) stored in private `uploads/` with PDF text extraction.
- `POST /api/assistant/chat` — `{ conversationId?, message, lang, attachmentId? }` → sends context (respecting consent) to Google Gemini API, detects emergency symptoms, persists messages.
- `DELETE /api/assistant/conversations/:id` — Deletes an owner-scoped conversation.
- `GET /api/assistant/insights` — Generates Gemini wellness insights from stored user records (or reports `missing-key` when `GEMINI_API_KEY` is unset).

## Diet & Lifestyle (`/api/diet`, *auth*)
- `POST /api/diet/water` — `{ delta?, glasses?, goal?, date? }` → updates daily water intake & goal, reconciles points & hydration challenge.
- `POST /api/diet/sleep` — `{ hours, bedTime?, wakeTime?, quality?, date? }` → logs sleep record.
- `POST /api/diet/activity` — `{ steps, activeMin, activityType?, date? }` → logs daily activity.
- `POST /api/diet/meals` — `{ slot, name, kcal?, date? }` → logs meal.
- `DELETE /api/diet/meals/:id` — Removes meal log and reconciles points.
- `GET /api/diet/plans` — Lists saved meal plans.
- `POST /api/diet/plans/generate` — Generates and saves a personalised meal plan via Gemini API.

## Medicines & Prescriptions (`/api/medicines`, *auth*)
- `GET /api/medicines` — Lists active medicines, synced reminders, and prescriptions.
- `POST /api/medicines` — Creates a medicine schedule.
- `PUT /api/medicines/:id` — Updates an owner-scoped medicine.
- `DELETE /api/medicines/:id` — Soft-deactivates an owner-scoped medicine.
- `POST /api/medicines/doses` — `{ medicineId, time, date?, status }` → logs `'taken' | 'missed' | null`.
- `POST /api/medicines/prescriptions` — Multipart prescription upload to private storage.
- `GET /api/medicines/prescriptions/:id/download` — Owner-verified file download.
- `DELETE /api/medicines/prescriptions/:id` — Deletes document record and file.

## Doctors & Appointments (`/api/doctors`)
- `GET /api/doctors` — Public directory supporting `?specialty=`, `?city=`, `?language=`, `?q=`.
- `GET /api/doctors/appointments` *(auth)* — Lists user's appointment requests.
- `POST /api/doctors/appointments` *(auth)* — Creates an internal appointment request (`status: 'requested'`, `referenceCode`).
- `PATCH /api/doctors/appointments/:id` *(auth)* — Reschedules or cancels an owner-scoped appointment.

## Government Healthcare Schemes (`/api/schemes`)
- `GET /api/schemes` — Directory supporting `?category=` and `?q=`.
- `POST /api/schemes/match` *(auth)* — Matches schemes from questionnaire criteria without guaranteeing approval.
- `POST /api/schemes/:slug/explain` *(auth)* — Uses Gemini API to explain eligibility criteria in simple language.
- `POST /api/schemes/:slug/save` & `DELETE /api/schemes/:slug/save` *(auth)* — Bookmark/unbookmark scheme.

## Nearby Healthcare Services (`/api/nearby`)
- `GET /api/nearby/config` — Reports Google Maps & Places configuration status.
- `GET /api/nearby/geocode?q=...` *(auth)* — Geocodes manual location query via Google Geocoding API.
- `GET /api/nearby/places?lat=...&lng=...&type=...` *(auth)* — Searches nearby care via Google Places API (New).
- `POST /api/nearby/route` *(auth)* — Computes route distance and travel duration via Google Routes API.

## Wellness Journey & Notifications (`/api/journey`, *auth*)
- `POST /api/journey/challenges/toggle` — Toggles manual daily challenge (e.g. sleep routine).
- `POST /api/journey/recover-streak` — Restores a missed yesterday once per 7 days.
- `POST /api/journey/visit` — Tracks module exploration badge progress.
- `POST /api/journey/badges/seen` — Marks unlocked badge notifications as seen.
- `GET /api/journey/notifications` — Lists user notifications.
- `PATCH /api/journey/notifications/:id/read` & `POST /api/journey/notifications/read-all` — Marks notifications read.

## WhatsApp Cloud API (`/api/whatsapp`)
- `GET /api/whatsapp/webhook` — Meta Cloud API webhook verification (`hub.mode`, `hub.verify_token`, `hub.challenge`).
- `POST /api/whatsapp/webhook` — Meta Cloud API webhook event receiver with `X-Hub-Signature-256` HMAC-SHA256 verification and event deduplication.
- `GET /api/whatsapp/status` *(auth)* — Returns configuration state, opt-in preferences, and recent `WhatsAppMessageLog` statuses.
- `POST /api/whatsapp/opt-in` *(auth)* — Updates WhatsApp opt-in status, phone number, and appointment/medicine notification toggles.
- `POST /api/whatsapp/test` *(auth)* — Sends a live test message via Meta Graph API to the user's opted-in WhatsApp number.
