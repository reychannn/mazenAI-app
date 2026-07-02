# iterative_step1.md — Redesign pass 1

> Delta spec against the current build. Read `plan.md` first; this file changes it, it does not replace it. Goal of this pass: fewer perceived steps, professional feel, minimal interactions, a property-browse home, a map-style journey, free navigation until property selection, no em-dashes anywhere.
>
> Hand this to the CLI as: "Read iterative_step1.md. This is a redesign of the existing app. Apply sections in build order (section 12). Do not rebuild the backend; the schema stays."

---

## 1. The one structural change everything depends on

Split the app into two modes. This is the fix for "too many steps" and "looks basic" at once.

**Free-roam mode (before a property is selected).**
No journey rail. No step ladder. No progress indicator. Just an app the user moves through freely via a bottom nav bar. Sections: Home/AI, Search (browse properties), Profile, Messages, Vault. The user can visit any of these in any order. Nothing is locked. There is deliberately no visible "process" here, because there is no sequence yet.

**Transaction mode (after a property is selected).**
Selecting a property is the pivot. At that moment the journey map appears and the sequential track begins. Only now does gating exist, and only for the closing track, which is genuinely sequential (you cannot close before you are under contract).

This delivers, in one move: the 12-item rail disappears from the default experience, the app stops feeling like a form to fill, and the "map you progress along" only shows the part that is actually a progression.

---

## 2. Navigation rules (explicit)

- Everything is reachable before selection. No stage is locked in free-roam.
- Building the profile is **encouraged, not required**, to enter transaction mode. It powers the Fit score (section 9). A user can browse and even open a property without a complete profile.
- Selecting a property is the **only** hard gate. Post-selection stages unlock in order as each is completed.
- The user can always return to free-roam surfaces (Search, Profile, Vault) while in transaction mode. Transaction mode adds the journey map; it does not remove the nav.

---

## 3. Step reduction: 12 down to 6

The current build exposes 12 stages in a left rail. Collapse to 6 transaction milestones. The pre-selection stages stop being "steps" and become app sections.

| Old (12 rail items) | New treatment |
|---|---|
| Account | Not a step. Auth, happens once. |
| Profile | Not a step. A nav section (free-roam). Optional-but-encouraged. |
| Property | The pivot. Search + select. End of free-roam. |
| Analysis | Folded into **Readiness** (one screen). |
| Gaps | Folded into **Readiness**. |
| Financing | Folded into **Readiness**. |
| Experts | Not a top-level step. Handoff cards appear **in context** inside Readiness and Closing. |
| Report | The output of **Readiness**, not a separate node. |
| Offer | Milestone. |
| Contract | Milestone. |
| Closing | Milestone. |
| Deed | Milestone (terminal). |

**The 6 journey-map milestones (transaction mode only):**

1. **Selected** — property locked, journey begins.
2. **Get ready** — analysis + gaps + financing + report, as one guided scroll (section 8). Ends when the readiness report is generated.
3. **Make an offer** — offer packet prepared. Handoff: licensed agent.
4. **Under contract** — contract confirmed. Handoff: title company.
5. **Close** — closing checklist. Handoff: closing attorney.
6. **Deed recorded** — terminal, calm completion.

(certain) This removes 6 top-level nodes and merges 3 separate screens (Analysis, Gaps, Financing) into one. That is the single biggest reduction in perceived length.

---

## 4. Bars: where each one lives

You asked for the nav bar and the progress bar both at the bottom. Do not stack two bars at the bottom; they compete and the map reads as a footer.

**Recommended:**
- **Bottom nav bar** (persistent app chrome, both modes): Home/AI · Search · Profile · Messages · Vault. Center item (Home/AI) is the visually emphasized action, matching the reference (the raised circular AI button).
- **Journey map**: a slim **sticky strip at the top of the content**, transaction mode only. Prominent, always answers "where am I," does not fight the nav.

**If you insist on bottom placement for the map:** put it as a strip **directly above** the nav bar, visually distinct (different background, the route line motif), and shrink it to a single row of node dots with the active label. Accept that this costs vertical space and reads lower in the hierarchy. My recommendation stands: map on top, nav on bottom.

(guessing) On desktop the top strip also lets the map stretch horizontally as a real route, which is where the coastline motif (section 6) actually reads. A bottom strip on a wide desktop viewport tends to look like a toolbar.

---

## 5. Property browse home (the Image 1 screen)

This becomes the default Home surface in free-roam. Rebuild it to feel considered, not like a card dump.

**Layout (desktop, responsive):**
```
┌─────────────────────────────────────────────────────────┐
│  eyebrow: MATCHED TO YOUR PROFILE   (only if profile set)│
│  H1: Homes for you                                        │
│  ┌───────────────────────────────────────────────┐  ⚙︎  │
│  │ 🔍  Miami-Dade · 2 bed · under $490k          │      │  <- search/filter bar
│  └───────────────────────────────────────────────┘      │
│                                                           │
│  ┌───────────────┐  ┌───────────────┐  ┌──────────────┐ │
│  │ [img]  Fit 91 │  │ [img]  Fit 84 │  │ [img] Fit 78 │ │  <- property cards, grid on
│  │ Flood AE      │  │ Low flood     │  │ Low flood    │ │     desktop, stacked on mobile
│  │ Brickell Bay  │  │ Edgewater     │  │ ...          │ │
│  │ $489,000      │  │ $465,000      │  │ ...          │ │
│  │ 2bd 2ba 1180  │  │ 2bd 2ba 1075  │  │ ...          │ │
│  └───────────────┘  └───────────────┘  └──────────────┘ │
└─────────────────────────────────────────────────────────┘
        [ Home/AI ]  [ Search ]  [ Profile ]  [ Messages ]  [ Vault ]
```

**Property card, upgraded:**
- Real image area (use a placeholder photo service or a seeded image URL per property, not a house glyph on a gradient; the glyph is what reads "basic").
- **Fit score** is the signature chip: mono figure, teal, top-right of the image. This is the one place the profile-driven intelligence shows on the browse surface. Treat it as the memorable element, styled with care.
- **Flood badge** top-left, color-coded (amber for AE/VE, green for X/low). This is a live-data moment (FEMA), lean into it. Real Florida buyers care.
- Details row: beds · baths · sqft · HOA, in the utility/mono face, evenly spaced.
- A single tap on the card opens the **property detail**.

**Property detail screen:**
- Larger image, address, price, key facts, flood zone (FEMA), county parcel data (folio, year built, assessed value).
- A "why this fits" panel: 3 short profile-driven reasons (affordability, flood tolerance, timeline). Framed as factors, not verdicts.
- One primary action: **Select this property**. This is the pivot to transaction mode. One tap, no confirmation modal (fewest interactions); show an inline "You can change this later" affordance instead.

---

## 6. The journey map (signature element)

Design the transaction track as a **route**, not a progress bar. Tie it to the subject: Florida, water, coastline. The nodes are stops along a flowing line that reads like a coast, echoing your Image 2 reference but intentional rather than decorative.

**Desktop top strip:**
```
  ●━━━━━╮        ╭━━━━━●━━━━━╮        ╭━━━━━●
Selected ╰──●────╯       Offer ╰──●────╯    Deed
        Get ready            Under contract   Close
   (done)   (active)   (locked)   (locked)  (locked)
```
- Completed nodes filled teal, active node ringed and slightly larger, locked nodes muted with a small lock.
- The connecting line is a single flowing path (SVG), not straight segments; this is the coastline read.
- Active label is always visible; others show on hover (desktop) or are compact (mobile).
- Tapping a completed node reviews it. Locked nodes are not clickable to advance, but preview on tap.

**Motion (restrained):** when a milestone completes, the route draws forward to the next node once, smoothly. No confetti, no bounce. One orchestrated moment, calm. Respect `prefers-reduced-motion` (snap, no draw).

This is the **only** bold element. Everything else stays quiet.

---

## 7. Design tokens (kill the "basic" look)

The current build is default Tailwind: system font, flat cards, even teal everywhere. Replace with a considered token set.

**Palette (4 to 6 named values):**
- `--ink` deep navy `#0B2A4A` (text, headers, depth)
- `--teal` `#1FB6A6` (single accent: Fit scores, active states, primary actions; use with restraint, not on everything)
- `--paper` warm off-white `#FAF9F5` (app background)
- `--surface` `#FFFFFF` (cards)
- `--line` `#E7E4DC` (hairlines, borders)
- `--flood-warn` amber `#C77D2E` / `--flood-ok` green `#3FA372` (flood badges only)

Discipline: teal is the accent, not the theme. Right now teal is on cards, pills, rings, and buttons simultaneously, which flattens it. Reserve teal for the active/primary and for the Fit score. Let navy and paper carry the rest.

**Typography (2 to 3 roles, off the system default):**
- Display: a characterful grotesque, not Inter and not a system stack. (guessing) Candidates: **Bricolage Grotesque** (the risk, modern and distinctive) or **Hanken Grotesk** (the safer choice). Used for H1/H2 only, with tight tracking.
- Body: **Inter** or **Geist**. Neutral, legible, for everything conversational.
- Data/utility: a tabular mono, **Geist Mono** or **IBM Plex Mono**, for prices, Fit scores, sqft, folios. Numbers in a considered mono is what makes data-heavy real-estate UI feel intentional rather than generic.

All three are free (Google Fonts / open source). This pairing is a lever, not gospel; the requirement is simply that display differs from body and figures are tabular.

**Spacing and shape:**
- One spacing scale (4 / 8 / 12 / 16 / 24 / 32 / 48). Use it consistently; inconsistent padding is half of why the current build reads unfinished.
- Card radius consistent (12 to 14px). Soft shadow, single elevation, not a shadow on every element.
- Generous whitespace around the H1 and the search bar; density in the data rows.

**Quality floor (non-negotiable):** responsive to mobile, visible keyboard focus rings, reduced-motion honored, empty states written as invitations (section 10).

---

## 8. Merge Analysis + Gaps + Financing into one "Get ready" flow

Three screens with three "Continue" buttons is three interactions where one belongs. Fold them into a single scrolling Readiness view (milestone 2):

```
Get ready                                   [property chip]
──────────────────────────────────────────────────────────
Readiness ring (derived)         Band: Nearly ready

▸ What's possible        (factors, not verdicts)
▸ Needs attention        (flood, HOA)
▸ Missing                (docs, pre-approval)

Close your gaps          (inline, resolve by upload/check)
  □ Pre-approval letter        [Upload]
  □ Condo governance docs      [Upload]
  □ Flood insurance quote      [Get a quote → insurance handoff]

Financing pathway        (descriptive options, pick one → lender handoff)
  ○ Conventional  ○ FHA  ○ Foreign national  ○ ITIN

→ Generate readiness report      (completes milestone 2)
```
- Experts appear here as **contextual handoff cards** next to the gap or pathway that needs them, not as a separate destination.
- The report is the artifact produced at the end, viewable in Vault. It is not its own milestone.

Result: one screen, one completion action, experts surfaced where relevant. Interactions drop sharply.

---

## 9. Fit score and the profile dependency

The browse screen shows "Fit 91." That number requires a profile. In a free-roam-first app where profile is optional, resolve it explicitly:

- **Demo default:** pre-populate the demo persona's profile so Fit scores always render on first open. Cleanest for a client walkthrough.
- **Correct degradation (build it anyway):** if no profile exists, cards render **without** the Fit chip and show a quiet "Complete your profile to see your fit" affordance on the browse header. Once the profile is completed, cards re-render with Fit scores. The architecture must not assume a profile exists.

(Likely) This is also where your suitability thesis lives now. The Fit score is the profile doing work on the property-first surface. Keep the scoring logic real (a deterministic function over profile + property + flood + affordability), even if simple, so the "matched to your profile" claim is not cosmetic.

---

## 10. Copy and em-dash purge

- **Remove every em-dash from the app.** The current build has them ("each step unlocks the next", "does not pick a loan for you", "does not make this decision for you"). Replace with a period, a colon, or a rewrite. En-dashes only in numeric ranges (for example 3–20). Do a global pass over all UI strings and seed data.
- Rewrite copy from the user's side of the screen (per the design system): name things by what the person controls, active voice, sentence case. "Select this property," not "Confirm selection." The button that says "Upload" produces a toast that says "Uploaded."
- Empty states are invitations, not mood. Empty Vault: "Nothing saved yet. Documents you upload will live here." Empty search: "No homes match these filters. Try widening the price or area."
- Handoff copy stays plain and non-advisory: "This step is completed with a licensed [role]." No disclaimer essays.

---

## 11. State machine changes

- Pre-selection: **no gating.** All free-roam surfaces open. `current_stage` stays null/`browsing` until a property is selected.
- Selection writes the property to the journey and sets `current_stage = selected`, then unlocks milestone 2.
- Transaction milestones (2 to 6) gate in order, as before, but there are now only 5 gated transitions instead of 11.
- Persist milestone status to `journey_stages` as already specified in `plan.md`. Map the 6 milestones onto the existing rows; retire the intermediate stage keys (analysis/gaps/financing/experts/report) as **sub-state inside milestone 2**, not top-level stages.
- Requirement predicates for milestone 2 completion: report generated (which itself requires blocking gaps resolved + a financing pathway chosen).

Backend schema does not change. This is a frontend and state-labeling pass.

---

## 12. Build order for the CLI (this pass)

Apply in this sequence; commit and review after each.

1. **Tokens first.** Install the type pairing, set the palette, fix the spacing scale, correct teal overuse. Nothing else. This alone lifts the "basic" feel. Review a screenshot before proceeding.
2. **Two modes.** Introduce free-roam vs transaction. Add the bottom nav bar. Remove the left journey rail from free-roam. Gate only on selection.
3. **Browse home + property detail** (Image 1 style, section 5). Real images, Fit chip, flood badge. Selection pivots to transaction mode.
4. **Journey map** (section 6) as the top sticky strip in transaction mode. Coastline route, 6 nodes, restrained draw animation.
5. **Merge Readiness** (section 8): collapse Analysis + Gaps + Financing into one screen with contextual expert handoffs.
6. **Copy + em-dash purge** (section 10) across all strings and seed data.
7. **Fit-score degradation** (section 9) and empty states.

---

## 13. Do not

- Do not stack the nav bar and the journey map both at the bottom.
- Do not show a step ladder or progress indicator in free-roam. There is no progress before selection.
- Do not keep the house-glyph-on-gradient card. Use real images.
- Do not spread teal across every element. One accent, used with restraint.
- Do not reintroduce em-dashes.
- Do not make Fit scores cosmetic. The scoring function runs on the real profile.
- Do not rebuild the backend. Schema stays; this is a UI and state-labeling pass.

---

## Open question for Hasan (decide before the CLI runs)

You have now committed to a property-first, browse-led app with the profile as a matching layer. That is Mazen's sequencing, reached deliberately. Confirm you want the **demo** to open on the browse screen (property-first), not the profile. If yes, this plan is correct as written. If you want the client to see profile-first, the browse home moves behind a "build your profile" first-run and section 5 becomes a secondary surface. One-line change either way, but it decides the story the demo tells.
