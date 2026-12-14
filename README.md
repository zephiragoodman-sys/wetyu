# Skincare

A personal skincare app that installs on your phone's home screen. It shows what to use today and in what order, checks which products can be layered together, keeps a weekly night plan, warns before products expire, and logs how your skin feels.

It is a Progressive Web App: no App Store, no account, works offline. Your data stays on your phone (IndexedDB). Use **More → Data → Export** now and then for a backup.

## Add it to your home screen

The app has to be opened from its HTTPS address first.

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
