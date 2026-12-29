# Manillen Evening Scorekeeper — Build Prompt

Build a small, standalone web app that keeps score for a single evening of
4-player manillen (2 fixed teams). It is **not** a tournament tracker.

## Locked-in decisions (from requirements grilling)

| Topic | Decision |
|---|---|
| Placement | Own folder `evening-scorekeeper/` in this repo, separate from the Angular tournament app |
| Tech | Plain HTML + CSS + JS. No framework, no build step, no dependencies |
| Design system | Hand-rolled CSS inspired by Taiga UI, driven by design tokens in `:root` (styling is finetuned in a later pass) |
| Device | Mobile-first, usable one-handed on a phone |
| Languages | Dutch (default) + English via i18n; the top-right toggle is hidden for now (logic kept), choice persisted |
| Players | 4 players with editable names, 2 fixed teams (player 1 + 3 vs player 2 + 4); editable team names, defaults `Wulder` and `Zulder` |
| Scoring input | Per round: points scored by each team (two numbers) |
| Win condition | First team with a total **strictly over 120** wins. Exactly 120 does **not** win; play continues |
| Persistence | localStorage; a reload mid-evening keeps the game; "New evening" resets |
| Roles | One person keeps score and enters all numbers |

## Files

- `index.html` — markup for the three views
- `styles.css` — Taiga-like design tokens + base components (shared with the style guide)
- `style-guide.html` — static page rendering every token/component for visual finetuning (open directly in a browser)
- `i18n.js` — all UI strings in `nl` and `en`
- `app.js` — state, rendering, scoring logic, persistence

## Views / flow

0. **Home** — a fixed header on every screen holds the wordmark logo in a stable grid slot so it never shifts when the back button appears, a transparent back button (SVG icon) that returns to Home from every other view, and a ghost pill (top right, game name) on every screen except Home once a game is chosen. If a session with saved rounds is running, an in-app modal warns first ("scores will be lost"). Starting a new game over an existing session also warns. Home itself has the heading "Kies het spel"/"Choose the game" and a list of game cards: "Manillen", "Kleurenwiezen", "Suites & Trixes", "Hartenjagen". Manillen → variant picker; Hartenjagen → setup directly (no variants); the others lead to a "coming soon" page. "App by StijnVVL" sits in tiny print in the footer, pinned to the bottom of the page on every screen.
1. **Versions** — title "Kies de variant"/"Choose the variant" (the selected game is shown via the header ghost pill, no breadcrumb), then non-bold options with SVG chevrons: "Manillen met 4" (highlighted as the default, with a "Standaard"/"Default" chip), "Manillen met 3", "Manillen met 2" (rules for 3/2 come later; for now all variants lead to the existing setup).
2. **Setup** — 2-column grid; each column has 3 inputs: team name (defaults `Wulder` / `Zulder`), player 1 name, player 2 name. Left column = team A, right column = team B; clockwise deal order alternates columns (A1, B1, A2, B2). Language toggle, "Start the Game" button.
3. **Dealer pick** — one button per player (the 4 named players); selecting one sets `firstDealer` and starts the game (phase → scoring).
4. **Scoring** — current totals for both teams, a subtle one-line dealer indication (`○ Name · ● Name` bullets, filled accent bullet = current dealer; dealer rotates clockwise each completed round, `dealer = (firstDealer + rounds.length) % 4`), round number chip (no target chip), one numeric input for the round's points (`inputmode="numeric"`) plus a single row of three outcome buttons — team 1, team 2, "Plat"/"Flat". The losing team always gets 0; Plat means nobody wins and is saved as 0–0 via the same "Score opslaan" button; a multiplier button placed before the save button, cycling ×1 → ×2 → ×4 (×1 labeled "Geen verdubbeling"/"No doubling"; ×2 = double, ×4 = counter-double; applies to that round's points and shown in the round summary when > 1), the "Score opslaan"/"Save score" button ("Sla ronde {n} op" while editing), and a round history list of collapsible cards (native `<details>`): collapsed shows round number, `Plat`/`Flat` chip on 0–0 rounds, the round's dealer `● name`, the score with the winning team highlighted in its team color plus a winner chip, and ×2/×4 when doubled; expanding reveals the edit/delete buttons, and the most recent card also carries the inline "Undo last round" button. No cancel-edit button. Totals recompute on edit/delete. Language toggle. The whole scoring view (scores, dealer line, inputs, buttons) must fit one default smartphone screen in portrait without scrolling; history may fall below the fold. After every change: if a team's total is `> 120`, go to Final. If a team is at exactly `120`, stay on Scoring — the game is not won yet.
5. **Final** — winner banner, final totals, full round-by-round breakdown, "New evening" button (clears rounds, back to Setup).

A small footer link ("Sessie wissen en opnieuw beginnen" / "Clear session and start over") is shown on the scoring and final views; it wipes localStorage and reloads to a fresh Setup.

## Scoring rules

- State shape: `{ phase: home|versions|soon|setup|dealer|scoring|final, lang, game: manillen|kleurenwiezen|suites-trixes|hartenjagen|null, version, teamA, teamB, players: [4 names], firstDealer, rounds: [{ a, b, mult }], heartsRounds: [{ points: [4 ints], dealer }] }`
- **Hartenjagen (Hearts):** 4 players, no teams, no variants. Setup shows only 4 player name fields. Scoring has one points input per player (0 is valid); no target chip on screen (end rule comes later, logic still ends the game at 100). Every heart = 1 point, queen of clubs = 13 (max 26/round, no multiplier, no Plat). **A round is only saved when the four entered points sum to exactly 26** — otherwise a warning shows and saving is blocked. Checked before the moon rule. Shoot-the-moon rule: if one player takes all 26 in a round, that player gets 0 and the other three get 26 each. Game ends when any player reaches 100 — that player loses; winner = fewest points. Each hearts round logs its dealer in the history.
- Adding a round pushes `{ a, b, mult }`; totals add `a * mult` and `b * mult`. `mult` is 1 (no doubling), 2 (doubled) or 4 (countered).
- **Flat/Plat rule:** a 0–0 round is valid and labeled "Plat"/"Flat". The next round is then automatically at least ×2 — the multiplier button only offers ×2/×4 while the previous round was flat (never ×1). A hint on the score page states this.
- Dealer: `firstDealer` is chosen in the dealer-pick step; current dealer = `(firstDealer + rounds.length) % 4`, round i's dealer = `(firstDealer + i) % 4`. Shown as a bullet line on the score page (dealer's bullet filled/accent) and per round in the history. Rotates clockwise each round until the game is won.
- Win check after every add/edit/delete: `total > 120` → that team wins. `total === 120` → not won.
- No per-round validation: 120 is only the winning threshold, rounds may total anything. Empty score fields convert to 0; the only validation is that entered points are integers ≥ 0.

## Design tokens ("evening" dark theme)

Dark, warm, playful-but-soft palette inspired by Taiga's dark theme, re-tinted for an
evening mood: deep plum page, candle-amber primary accent, soft coral secondary.
All values live in `:root` in `styles.css` so styling can be finetuned without
touching markup or logic. `color-scheme: dark` keeps native controls consistent.

```css
:root {
  color-scheme: dark;
  /* Font: Taiga uses Manrope; listed first, system fallback keeps the app dependency-free */
  --font: 'Manrope', -apple-system, 'Segoe UI', system-ui, sans-serif;

  /* Colors (evening dark theme) */
  --bg-page: #16131f;               /* deep plum page background  */
  --bg-surface: #221e33;            /* cards, dialogs             */
  --bg-subtle: rgba(255, 255, 255, 0.06); /* chips, filled inputs, hovers */
  --accent: #f0b35c;                /* candle amber — primary     */
  --accent-hover: #f6c47e;
  --accent-pressed: #d99a3f;
  --on-accent: #2a1e07;             /* dark text on amber         */
  --accent-2: #ff8f6b;              /* soft coral — secondary     */
  --text: rgba(243, 239, 255, 0.94);
  --text-secondary: rgba(243, 239, 255, 0.62);
  --text-tertiary: rgba(243, 239, 255, 0.42);
  --border: rgba(255, 255, 255, 0.12);
  --positive: #5fd0a5;
  --positive-pale: rgba(95, 208, 165, 0.14);
  --negative: #ff8c66;
  --negative-pale: rgba(255, 140, 102, 0.14);
  --warning: #ffd166;
  --info: #8ecbff;
  --focus-ring: rgba(240, 179, 92, 0.32);

  /* Radii (rounder = playful) */
  --radius-s: 0.5rem;    /* 8px   inputs, chips */
  --radius-m: 0.75rem;   /* 12px  small elements */
  --radius-l: 1rem;      /* 16px  cards */
  --radius-xl: 1.5rem;   /* 24px  hero / final banner */
  --radius-pill: 999px; /* buttons */

  /* Control heights (44px minimum touch target) */
  --h-s: 2rem;
  --h-m: 2.75rem;
  --h-l: 3.5rem;         /* score entry inputs */

  /* Spacing */
  --pad-s: 0.625rem; --pad-m: 0.75rem; --pad-l: 1rem;
  --space-1: 0.5rem; --space-2: 0.75rem; --space-3: 1rem;
  --space-4: 1.5rem;  --space-5: 2rem;

  /* Shadows (deeper blacks for dark surfaces) */
  --shadow-s: 0 0.25rem 1.25rem rgba(0, 0, 0, 0.45);
  --shadow-m: 0 0.375rem 2rem rgba(0, 0, 0, 0.5);
  --shadow-popup: 0 1.25rem 3rem rgba(0, 0, 0, 0.6);

  /* Type scale */
  --text-s: 0.8125rem/1.25rem;
  --text-m: 1rem/1.5rem;
  --text-l: 1.0625rem/1.75rem;
  --h6: bold 1.25rem/1.5rem;
  --h5: bold 1.5rem/1.75rem;
  --h4: bold 1.75rem/2rem;
  --score: bold 3.125rem/3.5rem;   /* team totals */

  /* Misc */
  --duration: 0.3s;
  --disabled-opacity: 0.56;
}
```

### Usage rules
- Page background `--bg-page`; every view sits on `--bg-surface` cards with `--radius-l`, hairline `--border` and `--shadow-s`.
- Buttons are pill-shaped (`--radius-pill`), height `--h-m` (44px) minimum; primary = `--accent` bg with `--on-accent` text, hover/pressed from `--accent-hover`/`--accent-pressed`.
- Score entry inputs: height `--h-l` (56px), `--radius-s`, filled `--bg-subtle`, focus ring `--focus-ring` with `--accent` border.
- Team totals render in `--score`: team A in `--accent` (amber), team B in `--accent-2` (coral). Section titles in `--h5`/`--h6`; secondary info in `--text-secondary`.
- Winner banner on Final view uses `--positive`/`--positive-pale`; destructive actions (delete round, new evening) use `--negative`.
- Transitions use `--duration`; disabled elements use `--disabled-opacity`.
- Mobile-first single column, max content width ~ 30rem, safe-area padding.
- Page title and in-app title are both "Scorekeeper".
