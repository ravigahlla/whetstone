# Whetstone

Offline web app for one person's iPhone. Plain JavaScript modules, no dependencies, no build.

- Results must never leave the phone. Don't add analytics, accounts, remote fonts or network calls. Keep the Content Security Policy in `index.html` strict.
- Keep `src/core.js` free of DOM, storage and clock access, and test anything added there.
- Steady Mind entries are highly private. Store them only through `src/vault.js`, drafts included. Never put them in the main state, logs, links, tests or the repository, and never add a way to recover a forgotten passcode.
- Demo mode (`?demo`) must never read or write storage, and leaves Steady Mind out. Keep its progress clearly labelled as made up.
- Insert text with the `h()` helper in `src/ui.js`, never as HTML.
- If the saved state's shape changes, update `freshState` and `validState` in `src/store.js` and migrate old data in `load()`. Losing someone's streak or cards is the worst bug this app can have.
- Every generated puzzle must be checked for correctness by code, not by eye.
- The monthly check must stay the same, or results stop being comparable.
- Run `npm run stamp` then `npm test` after any change to app files.
- Don't claim that training raises IQ, or that Steady Mind is treatment. Keep its help numbers visible without unlocking.
