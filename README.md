# Skincare (wetyu)

A personal skincare app that installs on your phone's home screen. It shows what to use today and in what order, checks which products can be layered together, keeps a weekly night plan, warns before products expire, and logs how your skin feels.

It is a Progressive Web App: no App Store, no account, works offline. Your data stays on your phone (IndexedDB). Use **More → Data → Export** now and then for a backup.

## How to use it

The app has five tabs along the bottom of the screen. You can't break anything by tapping around: nothing is deleted without an Undo or a confirmation.

### Today (the sun icon)
Your routine for right now.
- It shows **morning** until 3 pm and **night** after that. Tap **Morning** or **Night** to switch by hand.
- At night it shows that day's plan (for example "Monday: Tretinoin").
- The coloured label at the top tells you if the routine is safe: **Good to go**, **Works, with care**, **Partly unknown** or **Split these up**. Any problems are listed under it.
- Steps are in the order to apply them. **Tap a step** to tick it off.
- Under **How does my skin feel?** pick Fine, Dry or Irritated. On a night with a retinoid, acid or azelaic acid, Dry or Irritated shows a suggestion to take a rest night. It's only a suggestion; your plan doesn't change.
- Add a note if you like, then tap **Done** to save the day to your history. Tapping Done again the same morning or night replaces that entry.

### Check (the tick icon)
Try out combinations before you use them.
- **Build a routine:** pick Morning or Night, then tap products to add or remove them. **Load today's plan** fills in today's routine, and **Clear** empties it. The result shows the verdict, any problems, and the order.
- **Compare two products:** pick two products to see if they go together and which goes on first.
- When the app has no rule for two actives, it says **"I don't know"** rather than guessing.

### Plan (the list icon)
Your weekly night plan.
- Each day is colour-coded: lavender for retinoid, peach for azelaic, teal for acid, sand for rest. Today is highlighted.
- If a day's products clash, its verdict shows on the right of the day.
- A note at the top warns about back-to-back strong nights, such as a retinoid night followed by an acid night. It's only a heads-up.
- **Tap a day** to edit it: rename it, change its colour, add a note, and tap products to add or remove them. The verdict updates as you go. Tap **Done editing** to close it.
- **Morning routine:** tap **+** to choose the morning products.
- **Every night:** tap **+** to choose what always goes first (your cleanser) and last (your moisturiser) every night.

### Products (the bottle icon)
Everything you own.
- **Add a product:** type its name, and the app guesses its type (you can change it). You can also add the date you opened it and its "use within" months, the number by the open-jar icon on the label (12M means 12 months), plus a note.
- Products are grouped by type. Each has **Pause/Resume**, **Edit** and **Delete**. After a delete, tap **Undo** to bring it back.
- A **Check these dates** box appears at the top when something is within 30 days of its use-by date or past it.

### More (the three dots)
- **History:** a calendar with coloured dots for the days you tapped Done: green for fine, amber for dry, red for irritated. Tap a day to see what you used and your note. Use ‹ and › to change months.
- **Rules reference:** every pairing rule the app uses, in plain words.
- **Data:** **Export** saves a backup file, **Import** loads one back, and **Reset** goes back to the starting products and plan (it asks first). Your data lives only on this phone, so export a backup now and then.

## Add it to your home screen

The app lives at **https://zephiragoodman-sys.github.io/wetyu/**. Open that address once on your phone, then:

**iPhone (Safari)**
1. Open the app's address in **Safari** (not Chrome or another browser).
2. Tap the **Share** button (the square with an arrow pointing up).
3. Scroll down and tap **Add to Home Screen**, then **Add**.
4. Open it from the new icon. It runs full screen and works offline.

**Android (Chrome)**
1. Open the app's address in **Chrome**.
2. Tap **⋮** (top right), then **Add to Home screen** or **Install app**.
3. Tap **Install**.

## Develop

```sh
npm install
npm test          # rules engine tests (Vitest)
npm run dev       # local dev server
npm run build     # type-check + production build into dist/
npm run preview   # serve dist/ locally
npm run icons     # regenerate the app icons in public/
```

To build for a sub-path (for example GitHub Pages at `/skincare/`): `BASE=/skincare/ npm run build`.

## How it's organised

- `src/data/rules.json` is the canonical rule set and `src/data/products.json` is the seed data. The app imports both. Rules are never hard-coded.
- `src/engine/` holds the rules engine (pure functions) and its tests.
- `src/screens/` holds the five tabs: Today, Check, Plan, Products, More.
- A pair of actives with no rule always shows **"I don't know"**.

General skincare guidance, not medical advice. Your prescriber's tretinoin instructions take priority.
