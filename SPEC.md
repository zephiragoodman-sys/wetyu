# Skincare app — build spec

## Goal

A personal skincare app that I install on my phone's home screen. I enter my products, and it tells me:

- what to use today and in what order
- which products can be used together, at different times of day, or only on different nights
- when something should be paused because my skin is irritated

It builds on the working checker in `reference/current-checker.html`. Keep everything that page does, and add the features marked **New** below.

## Platform

- **Progressive Web App (PWA)**: installable from Safari (iPhone) or Chrome (Android) with "Add to Home Screen". It opens full screen with its own icon and works offline. No App Store and no developer account needed.
- **Stack**: Vite + TypeScript, `vite-plugin-pwa` for the manifest and service worker, plus a small UI layer (Preact or vanilla TS; keep the bundle small). No backend.
- **Storage**: IndexedDB (through a tiny wrapper such as `idb-keyval`), with export and import to a JSON file.
- **Hosting**: a free static host, GitHub Pages or Netlify, served over HTTPS (installing as an app requires HTTPS).
- **Tests**: Vitest unit tests for the rules engine.

## Source of truth

- `data/rules.json`: product types, layering order, time-of-day rules, pair rules, fallbacks, keywords for guessing a type, and verdict colors and labels. **The engine must read rules from this file.**
  - Do not add, remove or soften pair rules without my approval.
  - Any pair of actives that has no rule must return **"I don't know"**. It must never return a guessed verdict.
- `data/products.json`: my products, morning routine, weekly night plan, and irritation fallbacks. This is the seed data on first launch only. After that, the user's saved data wins.

## Rules engine (pure functions, fully unit-tested)

- `guessType(name) → typeKey` — the first matching keyword list in `typeGuessKeywords` wins; if none matches, use `oth`.
- `pairVerdict(typeA, typeB) → {level, title, detail}`, checked in this order:
  1. an explicit pair in `rules.json` (order-insensitive)
  2. the same active type twice → `sameActive`
  3. `oth` paired with an active → `otherWithActive`
  4. two actives with no rule → `unknownActives`
  5. otherwise → `default`
- `timeIssues(product, am|pm)`:
  - `pm-only` used in the morning, or `am-only` used at night → level `split`
  - `*-preferred` used at the other time → level `care`
  - `any` → no issue
- `buildRoutine(products, am|pm) → {verdict, issues[], steps[], sunscreenReminder}`
  - Steps are sorted by `orderOverride ?? types[type].order`.
  - Issues come from time issues, paused products, and every pair verdict that isn't `ok`.
  - Skip sunscreen pair checks, except for retinoid + sunscreen.
  - Sort issues by severity, highest first.
  - Overall verdict from the worst severity: 0 = "Good to go", 1 = "Partly unknown", 2 = "Works, with care", 3 or more = "Split these up".
  - Show the sunscreen reminder if any product is a retinoid or an acid.

### Required tests

- Every pair in `rules.json` returns its level in both orders (A, B and B, A).
- `aza + pep`, `pep + ret` and `bpo + pep` return `unk`.
- Tretinoin in the morning → a `split` issue. Azelaic acid in the morning → no issue.
- The Monday night routine (cleanser, tretinoin, Illiyoon gel) → "Good to go", in that order.
- Tretinoin + Some By Mi toner → "Split these up".
- The morning routine (cleanser, vitamin C, hyaluronic serum, eye cream, Illiyoon gel, sunscreen) → "Good to go", in that order, with the eye cream after the serum and the sunscreen last.
- `guessType` handles: "Paula's Choice 2% BHA" → `acid`, "Differin gel" → `ret` (the retinoid keyword beats "gel"), "CeraVe hydrating cleanser" → `cln`.

## Screens (bottom tab bar, phone-first)

### 1. Today (home) — New

- Greeting card with the date and a sun icon or moon icon. It switches automatically: morning until 3 pm, then night. A manual toggle is available too.
- Today's routine as a checklist, in order, with tips. Tapping a step checks it off.
  - Night = the "always first" steps + the steps for today in the weekly plan + the "always last" steps.
- Verdict banner and any issues, from `buildRoutine`.
- A "How does my skin feel?" row with three choices: Fine / Dry / Irritated.
  - If Dry or Irritated is chosen on a night that uses a retinoid, acid or azelaic acid, show a gentle suggestion: "Consider a rest night: skip the active, use Avène Cicalfate or the hyaluronic healing cream." Read those products from `irritationFallback`.
  - It is a suggestion only. Never change the plan automatically.
- "Done" saves a log entry: date, am or pm, the products used, how skin felt, and an optional note.

### 2. Check

- **Build a routine**: the same as the current page. A Morning/Night toggle, product chips, and the result panel with verdict, issues, numbered steps and tips.
- **Compare two products**: two pickers, a verdict card, and the order to apply them.

### 3. Plan — New: editable

- The weekly night plan, Sunday through Saturday, with today highlighted. Each day is color-coded by theme: retinoid lavender, azelaic peach, acid teal, rest sand.
- Tap a day to edit which products it uses. Run `buildRoutine` live as products are picked, and warn if the day itself has a conflict.
- Edit the morning routine and the "always first/last" night steps.
- **Week-level check**: flag a retinoid night directly followed by an acid night or another retinoid night. This is informational only ("back-to-back strong nights").

### 4. Products

- Add a product: name, type (guessed from the name, editable), and optional fields:
  - **New**: opened date, period-after-opening in months (the jar icon on the label, e.g. 12M), and a note
- List grouped by type, with a color dot on each. Pause/resume, edit, and delete with undo.
- **New**: an expiry warning when the opened date plus the period-after-opening falls within 30 days or has already passed.

### 5. More

- **History** (New): a simple calendar showing which days were logged and how skin felt, as colored dots. Tap a day to see the details.
- **Rules reference**: every pair rule, readable.
- **Data**:
  - export everything to a `.json` file (download/share)
  - import from a file
  - reset to seed data (asks for confirmation inside the app; no browser `confirm()`)
- Disclaimer from `rules.json`.

## Design

- Calm and clean, phone-first, readable at arm's length in a bathroom.
- Sun icon for morning, moon icon for night.
- Colors:
  - Accent: dusty rose `#a8405f` (light mode) / `#ec8fab` (dark mode)
  - Background: warm white `#fbf6f2`; dark background `#17141a`
  - Product type and verdict colors come from `rules.json`.
- Font: Manrope. Bundle it locally so it works offline.
- Follows the system dark mode. 44 px tap targets, 16 px inputs (stops iOS from zooming), visible focus, honors reduced motion.
- App icon: a simple sun-and-moon mark on dusty rose. Generate 192, 512 and maskable PNGs, plus a 180 px `apple-touch-icon`.
- `display: standalone`, theme color `#a8405f`, safe-area padding for the iPhone notch and home bar.

## Later (not v1)

- Reminder notifications. On iPhone this works only for home-screen web apps (iOS 16.4+), and it needs a push server, so it is out of scope for v1.
- Sync between phone and laptop (needs an account or backend).
- Barcode or ingredient-list scanning to guess a product's type.

## Acceptance checklist

- [ ] `npm test` passes, including every required test above.
- [ ] `npm run build` produces a PWA that scores as installable in a Lighthouse PWA check.
- [ ] Works fully offline after the first visit (test in airplane mode).
- [ ] On first launch the seed data loads. Data I edit survives closing and reopening the app.
- [ ] Export, then reset, then import restores everything.
- [ ] Deployed to an HTTPS URL. README has the "Add to Home Screen" steps for iPhone and Android.
