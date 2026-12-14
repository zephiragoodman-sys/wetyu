# Instructions for Claude Code

Build the app described in `SPEC.md`. It's a personal skincare PWA I'll install on my phone.

- `reference/current-checker.html` is a working single-page version. Open it in a browser to see the current behavior and look. Port its logic; don't copy its structure.
- `data/rules.json` is the canonical rule set and `data/products.json` is the seed data. Import both into the app instead of hard-coding them.
- Don't add, change or soften any skincare rule without asking me first. A pair of actives with no rule must show "I don't know".
- Work in this order:
  1. Write the rules engine and its tests first, and get `npm test` green.
  2. Build the screens.
  3. Add the PWA setup.
  4. Deploy.
- When finished, give me:
  - the live URL
  - the steps to add the app to my iPhone home screen
- Ask me before:
  - creating any account
  - pushing to a public repo (a public repo is fine; just confirm the name first)
