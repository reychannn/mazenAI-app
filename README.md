# EVOLVV / PropClose — Buyer-Side POC (Mobile)

A buyer-only proof-of-concept: a **React Native + Expo** mobile app that walks a
Miami-Dade buyer from first app-open to **title deed recorded**, gated by a real
journey state machine, with **live Miami-Dade government data** (FEMA flood zone +
county parcel) and everything else seeded.

> This is the **mobile** branch (`mobile-app`). The original React + Vite **web**
> app is preserved on the `web-app` branch. Both share the same Supabase backend.

## Stack
- **App:** React Native 0.81 + Expo SDK 54 + Expo Router (file-based) + TypeScript
  (SDK 54 to match the Expo Go build published on the Play Store)
- **Styling:** `StyleSheet` with a shared theme (`src/theme/tokens.ts`), Fraunces +
  Plus Jakarta Sans via `@expo-google-fonts`
- **Backend:** Supabase — Auth (AsyncStorage session), Postgres + RLS, Storage, one
  Edge Function (`property-lookup`). Unchanged from the web app.

## Run it on your phone (Expo Go)
1. **Env:** `cp .env.example .env`, fill `EXPO_PUBLIC_SUPABASE_URL` and
   `EXPO_PUBLIC_SUPABASE_ANON_KEY` (anon key only — never the service-role key).
2. **Install:** `npm install`  (native/plain-JS deps that hit a peer conflict were
   installed with `--legacy-peer-deps`; if a fresh install errors, re-run with that flag).
3. **Start:** `npx expo start`  → install **Expo Go** on your Android device, ensure
   it's on the **same Wi-Fi**, and scan the QR code from the terminal.
   - If the phone can't reach the Metro server, run `npx expo start --tunnel`.

## Backend setup (once, shared with web)
```bash
supabase link --project-ref <ref>
supabase db push                              # applies supabase/migrations/*
psql "$DATABASE_URL" -f supabase/seed.sql     # experts + cost-transparency services
supabase functions deploy property-lookup
```

## The journey (6 milestones, 12-stage spine)
`selected → get_ready → offer → contract → close → deed`

Gating is derived from persisted data (`src/journey/requirements.ts` + `milestones.ts`)
and reconciled back to Postgres, so it survives reload/login. Every regulated stage
renders a **HandoffCard** — the platform prepares, a licensed human decides.

## Structure (mobile)
```
app.json · tsconfig · expo-router entry
src/
  app/                 Expo Router tree
    _layout.tsx        fonts + splash + AuthProvider + session gate
    (auth)/sign-in     unauthenticated screen
    (app)/_layout      JourneyProvider + stack (guarded)
    (app)/(tabs)/      Home · Search · Get ready · Messages · Vault · Profile
    (app)/property/[id] · offer · contract · close · deed
  theme/tokens.ts      colors · fonts · radii · shadows · type scale
  components/          Button · Pill · Ring(svg) · EmptyState · Screen/PageHeader ·
                      ListingCard · GapRow(upload) · HandoffCard · JourneyRoute · ChecklistStage
  journey/            milestones · requirements · useJourney  (unchanged from web)
  lib/                supabaseClient(RN) · api · analysis · fit · listings · types
supabase/             migrations · functions/property-lookup · seed.sql  (unchanged)
```

See `EXPO_NATIVE_PLAN.md` for the full migration plan and `plan.md` for the product spec.
