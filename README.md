# Whetstone

A daily training app for memory, calculation and focus. It installs to an iPhone home screen, works offline and keeps all results on the phone.

**[Try the demo](https://ravigahlla.github.io/whetstone/?demo)** (made-up progress, nothing is saved)

## Run it

```bash
npm start
```

Then open http://localhost:4173. There are no dependencies and no build step.

## Test it

```bash
npm test
```

After changing any app file, run `npm run stamp`. It updates the version in `sw.js` so installed copies pick up the change. A test fails if you forget.

## Security checks

Install [pre-commit](https://pre-commit.com) and [gitleaks](https://github.com/gitleaks/gitleaks), then run `pre-commit install`. Each commit then runs gitleaks, semgrep, a dependency audit and the tests. CI repeats them on every pull request.

## Layout

| Path | Purpose |
|---|---|
| `src/core.js` | Training logic: generators, scoring, levels, streaks, card spacing, report |
| `src/content.js` | Words, facts, arguments, lessons, the 12-month plan |
| `src/exercises.js` | The exercises and monthly check |
| `src/app.js` | Screens and navigation |
| `src/store.js` | On-phone storage and backup validation |
| `src/mind.js` | Steady Mind: calming, thought checks, worry tests and an anger plan |
| `src/demo.js` | Demo mode with made-up progress |
| `src/vault.js` | Encrypted storage for Steady Mind entries |
| `src/passkey.js` | Face ID or Touch ID unlock for those entries |
| `src/voice.js` | Optional spoken answers |
| `sw.js` | Offline support |

See [docs/PRD.md](docs/PRD.md) and [docs/decisions.md](docs/decisions.md).
