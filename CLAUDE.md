# Ferments & Cures site

A personal, offline-capable website for one iPhone user. Static files, no server. Read `SPEC.md` before changing behavior.

## Commands

Needs Node 22 or later. There is nothing to install.

- Run: `node tools/serve.mjs`, then open `http://localhost:8080`
- Test everything: `node --test`. `tests/browser.test.mjs` uses a real browser when Playwright is available, and is skipped otherwise.
- After any change in `docs/`: `node tools/build-offline.mjs`, as the last step before committing. It writes checksums into `docs/sw.js`, and phones refuse a release whose checksums are wrong.
- Publish: merge to `main`. GitHub Pages publishes `docs/`.

## Rules

- The owner is not a developer. Explain steps they must do click by click, for Windows or iPhone. Merge only when they say so.
- **Public repository:** never commit names, email addresses, recipes, backups or other data of the owner.
- **No outside code or requests at runtime,** except to the online helper in `worker/`, when the owner asks for a link to be read, opens Settings (for the reminder key), or has turned reminders on. Its address is in `docs/js/helper-address.js` and in the policy in `docs/index.html`. The content security policy in `docs/index.html` enforces this.
- **Relative links only.** Other sites of the owner share this address's storage, so database, cache and `localStorage` names start with `ferments-site-`.
- **Protect saved data:** a change to stored data needs a new upgrade step in `docs/js/data/database.js`, a new `SCHEMA_VERSION` and a test. Never clear or rename the database. Backups must cover everything.
- Calculations go in `docs/js/core/`, without screen or storage code, and have tests.
- Typed text goes on screen as text, never as HTML.
- Raise `docs/js/version.js` with every release.
- Desktop tests can't prove Home Screen behavior, the share sheet or the file picker. Ask for an iPhone check.
