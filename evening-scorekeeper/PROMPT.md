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
- `styles.css` — Taiga-like design tokens + mobile-first layout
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

## Styling direction (finetune later)

- Taiga-like: light neutral page background, white card surfaces, ~16px radius, soft shadow, one accent color, generous spacing, large touch targets (≥ 44px), system font stack.
- All colors, radii and shadows live as CSS custom properties in `:root`, so styling can be finetuned without touching markup or logic.
