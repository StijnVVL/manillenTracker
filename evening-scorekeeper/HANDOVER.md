# Hand-off — Evening Scorekeeper

Standalone, dependency-free scorekeeping web app for a single evening of card
games, living in `evening-scorekeeper/` (separate from the Angular tournament
app in `src/`). Plain HTML + CSS + JS, no build step.

## Git context

- Repo: `StijnVVL/manillenTracker` — https://github.com/StijnVVL/manillenTracker
- PR: **#10** (draft) — https://github.com/StijnVVL/manillenTracker/pull/10
- Work happens on branch **`homepage`** (the PR head branch). Commit and push
  directly to it: `git push origin homepage`
- Pull locally: `git fetch origin && git checkout homepage && git pull`
- Run: open `evening-scorekeeper/index.html` in a browser. Verify JS with
  `node --check app.js i18n.js`.

## Files (`evening-scorekeeper/`)

| File | Purpose |
|---|---|
| `index.html` | All views: home, versions, soon, setup, dealer, scoring (manillen-4 / hearts / met-3), final, modal, footer |
| `styles.css` | Dark "evening" theme; all tokens in `:root` (Taiga-like). Components: `.card`, `.btn` (pill, min 44px), `.input`/`.input-compact`, `.chip`, `.segmented`/`.seg`, `.entry-section`, `.score-calc`, `.score-h0/h1/h2`, `.team-a/.team-b`, `.dealer-item.dealer` |
| `style-guide.html` | Visual reference for every token/component — open directly in browser |
| `app.js` | State, rendering, scoring logic, localStorage persistence (key `manillen-evening-v1`) |
| `i18n.js` | All UI strings, `nl` (default) + `en`; `t(key, vars)` with `{var}` interpolation |
| `PROMPT.md` | Original build spec (historical; some details superseded below) |
| `games/*.md` | Rules per game; `manillen-3.md` is the approved met-3 ruleset |
| `logo.svg` | Header wordmark |

## App flow

Home (game list) → Versions (manillen: met 4 default / met 3 / met 2) → Setup
(names) → Dealer pick → Scoring ⇄ Final. Back button warns via modal if saved
scores exist. State persists across refresh; footer link clears session.

**State shape:** `{ phase, lang, game, version, teamA, teamB, players[], firstDealer, rounds[], heartsRounds[], met3Rounds[] }`

- **Manillen met 4:** `rounds: [{a, b, mult}]`; win = total **strictly > 120**
- **Hartenjagen:** `heartsRounds: [{points[4], dealer}]`; round valid only if points sum to exactly 26; shoot-the-moon (one player takes 26 → that player 0, others 26); ends at 100, that player loses, lowest wins
- **Met 3:** `met3Rounds: [{outcome: trump|opponents|flat, points, mult, trumpMaker, dealer}]`; dealer of round i = `(firstDealer + i) % 3`; win = max total **> 120**

## Met-3 rules (approved, see `games/manillen-3.md`)

- 3 players, everyone for himself. Dealer has first choice of trump; passing
  moves the trump choice to the next player — **the trump maker goes solo
  against the other two** (NOT the dealer; legacy saves with outcome `dealer`
  are migrated to `trump` in `load()`)
- Outcome `trump` → trump maker gets points; `opponents` → both others get points; `flat` → 0 for all, next round forced ≥ ×2
- Multiplier ×1/×2/×4; ×1 disabled after a flat round

## Current met-3 scoring screen layout

- Score card: compact 3-cell grid, stable per-player colors
  (`score-h0` amber / `score-h1` coral / `score-h2` blue), dealer `●` on their
  name; chip: "Ronde N · {dealer} deelt"
- Entry card, two `.entry-section`s separated by a hairline:
  - **Vóór de ronde** (`preround`): "Troef gemaakt door" segmented pills (♛ on
    selection, defaults to dealer, freely changeable) + "Verdubbeling"
    segmented (Geen/×2/×4)
  - **Na de ronde** (`postround`): points input with live `--text-xs` calc
    line under it when doubled (`15 × 4 = 60`), then "Winnaar" segmented
    (Troefmaker / Tegenstanders / Plat)
  - Save button full-width at bottom
- History: collapsed row = round number → score → winner chip; expanded body =
  `● dealer` + `♛ trump maker` + Bewerk/Verwijder/Undo buttons

Met-4 scoring screen has the same preround/postround sections (preround = doubling
segments `btn-mult4-*`, postround = points input + live calc `score-calc` + winner
row + save). Dealer-line player names are color-coded by team (team A amber =
players 1&3, team B coral = players 2&4), dealer bold accent.

## Changes made on this branch (top = newest)

- `b7ab50d` Met 4: color-code dealer-line player names by team
- `e876b35` Met 4: preround/postround sections + live calc
- `32de95b` Met 3: multiplier as 3-option segmented control; live calc on input
- `d697774` Met 3: doubled-points math in tiny print under points input
- `0d11ab2` Met 3: entry card split into preround/postround sections
- `0ebabdc` Met 3 history: round/score/winner in summary, dealer & trump in fold
- `603dd2f` Met 3: solo player is the trump maker, not the dealer
- `104f039` Fix met-3 refresh: `load()` normalizes players to 3 for met-3
- `80162bd` Met 3: "deelt" wording, step alignment, "Winnaar" label, trump toggle
- `0af58d3` Met 3 scoring restyle (numbered steps + segmented selectors)

## Bugs fixed / pitfalls (don't regress)

1. `load()` must not force `players` to length 4 — met-3 has 3. It normalizes
   to the expected count per game/variant (3 for met-3, else 4). Forcing 4 made
   `renderScoringMet3` throw on missing `btn-trump-3`, blanking buttons.
2. Trump-maker draft must be `null`-when-unset, defaulted to the dealer in
   `renderScoringMet3` only then — never reset on every render, or user picks
   are erased.
3. Live calc: points `input` handler must call the calc updater directly (no full
   render needed); calc is computed after mult normalization (flat → forced ×2).
4. Element IDs must stay unique across views (`btn-mult-*` met-3 vs
   `btn-mult4-*` met-4).

## Verification pattern

`node --check` on JS files + Node smoke scripts that stub `document`/
`localStorage`, load `i18n.js` + `app.js` via `new Function(...)`, mutate state,
call render functions, and assert on generated HTML/text.

## Open items

- Lang toggle in header is hidden but functional; choice persisted
- Met-2 leads to the 4-player setup (rules TBD)
- Table-card swap after trump declaration is rules-only, no app logic
- PR #10 is still draft; the Angular app under `src/` is a separate legacy
  tournament tracker — don't mix the two
