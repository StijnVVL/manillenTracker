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
| Languages | Dutch (default) + English, UI toggle, choice persisted |
| Players | 4 players, 2 fixed teams; editable team names, defaults `Wulder` and `Zulder` |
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

1. **Setup** — team name inputs (defaults `Wulder` / `Zulder`), language toggle, "Start evening" button.
2. **Scoring** — current totals for both teams, round number, two numeric inputs (points per team, `inputmode="numeric"`), "Add round" button, "Undo last round", a round history list (past rounds editable/deletable, totals recomputed), language toggle. After every change: if a team's total is `> 120`, go to Final. If a team is at exactly `120`, stay on Scoring — the game is not won yet.
3. **Final** — winner banner, final totals, full round-by-round breakdown, "New evening" button (clears state, back to Setup).

## Scoring rules

- State shape: `{ teamA: { name, total }, teamB: { name, total }, rounds: [{ a, b }], lang, phase }`
- Adding a round pushes `{ a, b }` and adds both to the totals.
- Win check after every add/edit/delete: `total > 120` → that team wins. `total === 120` → not won.
- Soft hint only, never block input: in manillen a round usually sums to 120 card points (`a + b === 120`); allow other sums for house-rule bonuses.

## Design tokens (Taiga-like)

Grounded in the actual `@taiga-ui/core` 4.21 light theme (palette.less / variables.less),
exposed as our own CSS custom properties in `:root` so styling can be finetuned
without touching markup or logic.

```css
:root {
  /* Font: Taiga uses Manrope; listed first, system fallback keeps the app dependency-free */
  --font: 'Manrope', -apple-system, 'Segoe UI', system-ui, sans-serif;

  /* Colors (Taiga light theme) */
  --bg-page: #f6f6f6;              /* page background            */
  --bg-surface: #ffffff;           /* cards, dialogs             */
  --bg-subtle: rgba(0, 0, 0, 0.04);/* chips, hover fills         */
  --accent: #526ed3;               /* primary actions            */
  --accent-hover: #6c86e2;
  --accent-pressed: #314692;
  --on-accent: #ffffff;            /* text on accent             */
  --accent-2: #ff7043;             /* secondary accent           */
  --text: rgba(27, 31, 59, 1);
  --text-secondary: rgba(27, 31, 59, 0.65);
  --text-tertiary: rgba(27, 31, 59, 0.4);
  --border: rgba(0, 0, 0, 0.1);
  --positive: #4ac99b;
  --negative: #f4571f;
  --warning: #ffc700;
  --info: #70b6f6;

  /* Radii */
  --radius-s: 0.5rem;    /* 8px  chips, small inputs */
  --radius-m: 0.625rem;  /* 10px buttons */
  --radius-l: 0.75rem;   /* 12px cards */
  --radius-xl: 1.5rem;   /* 24px hero / final banner */

  /* Control heights (44px minimum touch target) */
  --h-s: 2rem;
  --h-m: 2.75rem;
  --h-l: 3.5rem;         /* score entry inputs */

  /* Spacing */
  --pad-s: 0.625rem; --pad-m: 0.75rem; --pad-l: 1rem;
  --space-1: 0.5rem; --space-2: 0.75rem; --space-3: 1rem;
  --space-4: 1.5rem;  --space-5: 2rem;

  /* Shadows */
  --shadow-s: 0 0.25rem 1.25rem rgba(0, 0, 0, 0.10);
  --shadow-m: 0 0.375rem 2rem rgba(0, 0, 0, 0.12);
  --shadow-popup: 0 1.25rem 3rem rgba(0, 0, 0, 0.20);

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
- Page background `--bg-page`; every view sits on white `--bg-surface` cards with `--radius-l`, hairline `--border` and `--shadow-s`.
- Primary button: `--accent` background, `--on-accent` text, `--radius-m`, height `--h-m` (44px), hover/pressed states from `--accent-hover`/`--accent-pressed`. All buttons ≥ 44px tall.
- Score entry inputs: height `--h-l` (56px), `--radius-s`, `--border`, focus ring in `--accent`.
- Team totals render in `--score`; section titles in `--h5`/`--h6`; secondary info in `--text-secondary`.
- Winner banner on Final view uses `--positive`; destructive actions (delete round, new evening) use `--negative`.
- Transitions use `--duration`; disabled elements use `--disabled-opacity`.
- Mobile-first single column, max content width ~ 30rem, safe-area padding.
