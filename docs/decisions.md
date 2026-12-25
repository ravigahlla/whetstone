# Decisions

1. **Installable web app rather than native.** It needs no App Store or Xcode, and doesn't expire weekly as free-account native installs do. The cost is no scheduled notifications.
2. **No dependencies.** This leaves no supply chain to audit and nothing to break over years of daily use.
3. **All data on the phone.** No server or account. The user can save a backup file themselves.
4. **Verified puzzles.** Deductions are checked against every possible arrangement, and ordering puzzles against every order.
5. **Scores resist gaming.** Guessing scores nothing in Deduction, Pairs Back and Hold Back.
6. **Streaks forgive.** Three exercises keep a day, and up to two missed days can be covered by freezes.
7. **Offline files are versioned by content hash.** An update applies after the app is fully closed, never mid-exercise.
8. **Answers are checked twice.** Sums and races are re-solved before they appear. Tests also read the displayed wording of every puzzle type and solve it with separate code.
9. **Three skills, not five.** On 25 December 2026 the user chose to focus on memory, calculation and focus, and to follow world events outside the app. How Sure? and its facts were removed. Saved results from it are kept but not shown. The other logic and discernment exercises became optional extras, and the monthly check lost those two parts. Its other three parts are unchanged, so results still compare.
10. **Training follows the evidence.** Card Review and Memory Palace have the best support. Steady Breath was added because pooled trials show small gains in attention. Pairs Back mostly improves itself and Hold Back is a test, so neither is in Short or Standard sessions. Sources are in `RESEARCH` in `src/content.js`. The app never says "clinically proven".
