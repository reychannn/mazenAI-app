# PropClose AI — Web → React Native + Expo Migration Plan

## Context

The app is currently a **Vite + React 18 + React Router + Tailwind + Supabase web app**
(a Miami-Dade buyer-side POC that walks a buyer through a 12-stage journey to a recorded
deed). There is **no React Native or Expo present today** — so this is a genuine migration,
not a config tweak. The goal: a **mobile-first app runnable in Expo Go on Android**, keeping
the **same design, same screens, same Supabase backend, same API calls** — only the
presentation layer is rebuilt with native primitives and it re-flows for a phone.

**Decisions locked in:**
- **Styling:** `StyleSheet.create` + a shared JS theme (tokens extracted from `tailwind.config.js`).
- **Navigation:** Expo Router (file-based).
- **Layout:** Faithful mobile port — same look, re-flowed to single-column + bottom tab bar.
- **Repo:** Convert **in place on the `mobile-app` branch** (already created & pushed).
  `web-app` branch stays frozen as the reference.

### What carries over unchanged (do NOT rewrite)
- **Entire Supabase backend:** `supabase/` (migrations, RLS, `handle_new_user` trigger,
  Storage bucket, `property-lookup` Edge Function, `seed.sql`). Same project — data continuity.
- **All business logic:** `src/lib/{analysis,fit,listings,types}.ts`, `src/lib/api.ts`,
  `src/journey/{milestones,requirements}.ts`. Pure TS, zero DOM — port as-is.
- **Data hub & auth logic:** `src/journey/useJourney.tsx` and `src/auth/AuthProvider.tsx`
  (all `supabase.from / functions.invoke / auth` calls are platform-agnostic). Only the
  `<input type=file>` upload in `GapRow.tsx` needs an RN replacement.

### What must be rebuilt
- Every screen/component is plain HTML + Tailwind `className` → RN primitives + StyleSheet.
- `react-router-dom` → Expo Router. `import.meta.env` (Vite) → `process.env.EXPO_PUBLIC_*`.
- Supabase client needs `AsyncStorage` + `react-native-url-polyfill`.
- Dead code to skip entirely: `src/components/ExpertCard.tsx`, `src/components/PropertyCard.tsx`.

---

## Target structure (Expo Router, on `mobile-app`)

```
mazen_poc/
  app.json                     # NEW — Expo config (name, slug, scheme, android package)
  babel.config.js              # NEW — babel-preset-expo
  index.ts / expo entry        # NEW — imports url polyfill, then expo-router/entry
  tsconfig.json                # EDIT — extend expo/tsconfig.base
  package.json                 # EDIT — swap web deps for Expo deps (see below)
  .env                         # EDIT — rename keys to EXPO_PUBLIC_* (values unchanged)

  app/                         # NEW — Expo Router route tree
    _layout.tsx                #   root: url polyfill, font loading, AuthProvider, session gate
    (auth)/sign-in.tsx         #   Auth.tsx ported (shown when no session)
    (app)/_layout.tsx          #   JourneyProvider wraps the authed stack
    (app)/(tabs)/_layout.tsx   #   bottom Tabs: Home · Search · Get ready · Messages · Vault · Profile
    (app)/(tabs)/index.tsx     #   Home         (BrowseHome)
    (app)/(tabs)/search.tsx    #   Search       (BrowseHome search)
    (app)/(tabs)/ready.tsx     #   GetReady
    (app)/(tabs)/messages.tsx  #   Messages
    (app)/(tabs)/vault.tsx     #   Vault
    (app)/(tabs)/profile.tsx   #   Profile (+ Sign out moves here)
    (app)/property/[id].tsx    #   PropertyDetail (stack, pushed over tabs)
    (app)/offer.tsx            #   ChecklistStage stage="offer"
    (app)/contract.tsx         #   ChecklistStage stage="contract"
    (app)/close.tsx            #   ChecklistStage stage="closing"
    (app)/deed.tsx             #   Deed

  src/
    theme/tokens.ts            # NEW — colors/fonts/radii/shadows from tailwind.config.js
    auth/AuthProvider.tsx      # KEEP (logic unchanged)
    journey/*                  # KEEP (milestones, requirements, useJourney)
    lib/*                      # KEEP; supabaseClient.ts EDITED
    components/                # REWRITTEN to RN: Button, Pill, Ring(react-native-svg),
                               #   EmptyState, ListingCard, GapRow(expo-document-picker),
                               #   HandoffCard, JourneyRoute(react-native-svg),
                               #   Screen container + PageHeader (replaces Shell)

  supabase/                    # UNCHANGED

  # Web-only files removed on this branch (kept on web-app):
  #   index.html, vite.config.ts, vite-env.d.ts, postcss.config.js, dist/,
  #   src/main.tsx, src/App.tsx, src/styles/tokens.css, src/components/Shell.tsx,
  #   src/components/TopNav.tsx
  # tailwind.config.js kept temporarily as the token source for theme/tokens.ts, then removed.
```

---

## Dependency changes (`package.json`)

**Remove:** `vite`, `@vitejs/plugin-react`, `react-router-dom`, `react-dom`, `tailwindcss`,
`postcss`, `autoprefixer`, `@types/react-dom`.

**Add (all Expo Go–compatible, no custom native build needed):**
- `expo`, `expo-router`, `expo-status-bar`, `react-native`
- `react-native-safe-area-context`, `react-native-screens` (expo-router peers)
- `@react-native-async-storage/async-storage` — Supabase session storage
- `react-native-url-polyfill` — required for `@supabase/supabase-js` in RN
- `react-native-svg` — `Ring`, `JourneyRoute`
- `expo-linear-gradient` — hero gradient overlay
- `expo-font`, `@expo-google-fonts/fraunces`, `@expo-google-fonts/plus-jakarta-sans`
- `expo-image` — remote Unsplash images (cover, caching)
- `expo-document-picker` (+ `expo-file-system`, `base64-arraybuffer`) — Storage upload in `GapRow`
- `@react-native-picker/picker` — replaces `<select>` (price/beds/flood/profile fields)
- `@react-native-community/datetimepicker` — profile `dob` field (optional; text input fallback)

Keep: `react`, `@supabase/supabase-js`, `typescript`, `@types/react`.

---

## Key edits to portable files

**`src/lib/supabaseClient.ts`** — the single most important change:
```ts
import AsyncStorage from '@react-native-async-storage/async-storage'
const url  = process.env.EXPO_PUBLIC_SUPABASE_URL
const anon = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY
export const supabase = createClient(url ?? '', anon ?? '', {
  auth: { storage: AsyncStorage, persistSession: true,
          autoRefreshToken: true, detectSessionInUrl: false },
})
```
Also add `import 'react-native-url-polyfill/auto'` at the app entry (before any supabase import).
Delete `vite-env.d.ts`. Rename `.env` keys `VITE_*` → `EXPO_PUBLIC_*` (values unchanged).

**`src/components/GapRow.tsx`** — replace `<input type=file>`/`File` with `expo-document-picker`;
read the picked uri via `expo-file-system` (base64) → `decode()` from `base64-arraybuffer` →
`supabase.storage.from('documents').upload(path, arrayBuffer, { contentType, upsert: true })`.
The Storage path convention (`<uid>/<journey_id>/<file>`) and RLS stay the same.

---

## Web → React Native conversion mapping (applies to every screen/component)

| Web | React Native |
|---|---|
| `<div>` / `<section>` / `<header>` | `<View>` |
| bare text in a tag | `<Text>` (every string must be wrapped) |
| `<button onClick>` | `<Pressable onPress>` (+ `pressed` state for old `hover:`) |
| `<img src>` | `<Image source={{uri}}>` (expo-image), `contentFit="cover"` |
| `<input>` | `<TextInput>` |
| `<select>` | `<Picker>` (`@react-native-picker/picker`) |
| `<input type=checkbox>` | `<Pressable>` toggle (checklist items) |
| `<svg>` | `react-native-svg` (`Ring`, `JourneyRoute`) |
| `className="grid grid-cols-N"` | single-column `<View>` stack / `flexWrap` (faithful mobile) |
| `sticky` / `fixed` nav | bottom Tabs bar + header outside `ScrollView` |
| `bg-gradient-to-b` (hero) | `<LinearGradient>` (expo-linear-gradient) |
| `clamp()` / `vw` font sizes | fixed mobile sizes in `theme/tokens.ts` |
| `useNavigate()` → `nav('/x')` | `useRouter()` → `router.push('/x')` |
| `nav(-1)` | `router.back()` |
| `useLocation()` active state | `usePathname()` / `useSegments()` |
| `useSearchParams` (search filters) | local component state in the Search tab |
| Tailwind `className` | `StyleSheet.create` referencing `theme/tokens.ts` |

**Navigation shape:** 6 `TopNav` links → **bottom Tab bar** (Home, Search, Get ready, Messages,
Vault, Profile). Transaction-flow screens (`property/[id]`, offer, contract, close, deed) are
**stack screens pushed over the tabs**. The `Auth` screen sits in a separate `(auth)` group,
gated in the root `_layout.tsx` by the Supabase session (redirect if signed out / in).
`Sign out` (was top-right) relocates to the **Profile** tab. Each screen becomes a
`SafeAreaView + ScrollView` container; the compact `JourneyRoute` strip renders above content
on non-home screens in transaction mode (same as web `Shell`).

---

## Phased execution (each phase ends runnable in Expo Go)

**Phase 0 — Scaffold & boot.** Commit `EXPO_NATIVE_PLAN.md` (a repo copy of this plan) to
`mobile-app`. Rewrite `package.json`, add `app.json` / `babel.config.js` / expo entry / tsconfig,
`npm install`. Add url polyfill + `expo-font` loading of Fraunces + Plus Jakarta Sans in root
`_layout.tsx`. Goal: blank Expo Go app loads on the phone.

**Phase 1 — Data layer.** Edit `supabaseClient.ts` (AsyncStorage + env), rename `.env` keys,
port `AuthProvider`. Wire the root session gate + `(auth)/sign-in.tsx` (port `Auth.tsx`).
Goal: sign in on the phone against the existing Supabase project.

**Phase 2 — Theme & primitives.** Build `src/theme/tokens.ts` from `tailwind.config.js`
(ink/teal/paper/line/flood palette, Fraunces/Jakarta fonts, radii, shadows). Rewrite `Button`,
`Pill`, `Ring` (react-native-svg), `EmptyState`, and the `Screen`/`PageHeader` container.

**Phase 3 — Navigation skeleton.** Expo Router `(app)/(tabs)/_layout.tsx` bottom tabs + stack
screens as stubs. Goal: tab bar + navigation working end-to-end with placeholders.

**Phase 4 — Port screens & remaining components.** One at a time, reusing `useJourney`:
Home → Search → PropertyDetail → Profile → GetReady → ChecklistStage (offer/contract/close) →
Vault → Messages → Deed; plus `ListingCard`, `HandoffCard`, `JourneyRoute`, `GapRow`.

**Phase 5 — Mobile polish.** Hero `LinearGradient`, `expo-image` for Unsplash, file upload
flow, optional `fade-rise` via `Animated`, splash/status bar, safe-area padding. Full journey
walk-through on Android.

---

## Verification

1. `npx expo start` → scan QR with **Expo Go on Android** (same Wi-Fi).
2. **Auth:** sign up / sign in — confirm session **persists across app reload** (validates the
   AsyncStorage adapter).
3. **Live data:** open a listing → "Select this property" triggers `property-lookup` Edge
   Function (Census→FEMA→Miami-Dade). Confirm flood zone / parcel data renders.
4. **Full journey:** profile → get ready (analysis, gaps, financing) → offer → contract → close
   → deed. Confirm gating persists (same Postgres state as web).
5. **File upload:** resolve a gap via document upload → verify the row lands in Supabase Storage
   under `<uid>/<journey_id>/…`.
6. **Cross-check** against the `web-app` branch running `npm run dev` to confirm parity.

## Risks / gotchas
- **Supabase in RN silently fails without** `react-native-url-polyfill` + `AsyncStorage` — do
  these first (Phase 1) and test auth before building UI.
- **6 bottom tabs** is at the upper limit; acceptable on Android, but flag if it feels crowded.
- **File upload** is the fiddliest carryover (base64 → ArrayBuffer path) — isolate & test alone.
- **Fonts must load before first render** (splash gate) or headings flash the system font.
- Metro only bundles imported files, so the large `Mazen AI - MVP v2 (Standalone).html`,
  `design-refs/`, and docs are ignored automatically — no cleanup needed for bundling.
- All chosen libraries run in **Expo Go** (no `expo prebuild` / dev client required).
