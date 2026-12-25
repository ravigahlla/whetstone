# Decisions

1. **Installable web app rather than native.** It needs no App Store or Xcode, and doesn't expire weekly as free-account native installs do. The cost is no scheduled notifications.
2. **No dependencies.** This leaves no supply chain to audit and nothing to break over years of daily use.
3. **All data on the phone.** No server or account. The user can save a backup file themselves.
4. **Verified puzzles.** Deductions are checked against every possible arrangement, and ordering puzzles against every order.
5. **Scores resist gaming.** Guessing scores nothing in Deduction, Pairs Back and Hold Back, and confidence uses a proper scoring rule.
6. **Streaks forgive.** Three exercises keep a day, and up to two missed days can be covered by freezes.
7. **Offline files are versioned by content hash.** An update applies after the app is fully closed, never mid-exercise.
8. **Answers are checked twice.** Sums and races are re-solved before they appear. Tests also read the displayed wording of every puzzle type and solve it with separate code.
9. **Facts are sourced.** The dates, areas and atomic numbers in How Sure? were compared with Wikidata, Wikipedia and web sources on 24 December 2026. Disputed or ambiguous entries were removed. The user can look up any fact, and marking it wrong retires it.
