# Manillen — 4 players (default variant)

## Players & teams
- 4 players, 2 fixed teams with editable names (defaults **Wulder** / **Zulder**).
- Setup screen: 2 columns, each with team name + player 1 + player 2.
- Clockwise deal order alternates columns: A1, B1, A2, B2.
- A dealer-pick step chooses the first dealer; dealer rotates clockwise each round.

## Trump selection (with passing)
- The **dealer has first choice of trump**. If his hand is bad, he may **pass the trump** to the next player in rotation; the **dealership stays with the dealer**, only the trump choice passes on.
- If the second player passes, the third gets the chance; if he passes too, the **dealer is forced to make trump**.
- The app tracks **who makes trump per round** (default = the dealer) and shows it in the round history.
- After dealing, the remaining cards lie on the table; the player who makes trump declares trump first, then may **swap 1 or both table cards** with cards from his hand. Once swapped it is permanent (no reswapping). *Rules only — no app logic for the swap.*

## Scoring
- Each round: one points value + an outcome pick — [team A] [team B] [Plat]. Saved via "Score opslaan".
- The losing team always gets **0**; the winner gets the entered points.
- **Plat** = 0–0, nobody wins. The next round is automatically at least **×2** (multiplier offers only ×2/×4, never ×1), with a hint on screen.
- Multiplier per round: ×1 ("Geen verdubbeling" / "No doubling"), ×2 (double), ×4 (counter-double after dealing). Applies to that round's points for both teams.
- Empty score fields convert to 0. No per-round sum validation.
- Win condition: first team with a total **strictly over 120** wins. Exactly 120 does **not** win; play continues.

## History
- Collapsible cards: round number, Plat chip on 0–0, dealer (`● name`), trump-maker, score with the winner highlighted in its team color + winner team chip, ×2/×4 when doubled.
- Edit/delete per round; "Undo last round" inline on the most recent card. Totals recompute.

## Implementation notes
- State: `rounds: [{ a, b, mult }]`, `firstDealer`, totals derived as `sum(a*mult)`.
- Dealer of round i = `(firstDealer + i) % 4`; current dealer = `(firstDealer + rounds.length) % 4`.
- Win check after every add/edit/delete: `total > 120` → final screen.
