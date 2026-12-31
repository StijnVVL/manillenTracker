# Manillen — 3 players (met 3)

Approved ruleset (grill answers 2026-12, based on Pagat + house rules).

## Players
- 3 players, **every player for himself** — no teams. Setup shows 3 player name fields.
- Dealer-pick step chooses the first dealer; dealer rotates clockwise each round and is logged in the history.

## Trump selection (with passing)
- The **dealer has first choice of trump**; if his hand is bad he may **pass the trump** to the next player in rotation (dealership stays with the dealer, only the trump choice passes).
- Second player passes → third gets the chance; if the third passes too, the **dealer is forced to make trump**.
- The app tracks **who makes trump per round** (default = the dealer).
- After dealing, the **2 remaining cards lie face-up on the table**. The trump-maker declares trump first, then may **swap 1 or both table cards** with cards from his hand; once swapped it is permanent. *Rules only — no app logic for the swap.*

## Scoring per round
- One points value + an outcome pick: **[Troefmaker] [Tegenstanders] [Plat]**, saved via "Score opslaan".
- The **trump maker goes solo against the other two** (the dealer only makes trump by default; if he passes, the next player who makes trump is the solo one).
- Trump maker wins → the trump maker gets the points, the other two get 0.
- Opponents win → **both opponents get the entered points**, trump maker gets 0 (Pagat: "both score the points they have over 30", in scorekeeper-friendly form).
- **Plat** → 0 for everyone, nobody wins; the next round is automatically at least **×2**.
- Empty fields convert to 0. No sum constraint.
- Card points behind the scenes: 10=5, A=4, K=3, Q=2, J=1 (60 per deal), but the scorekeeper enters the *scored* points directly.

## Doubling
- Same as 4-player: ×1 ("Geen verdubbeling"), ×2 ("Ik ga mee" / klop), ×4 ("Ik ga tegen"); Plat forces next round ≥ ×2.

## Win condition
- First player with a total **strictly over 120** wins; exactly 120 does not win.

## Implementation notes
- State: `met3Rounds: [{ dealer, trumpMaker, outcome: trump|opponents|flat, points, mult }]`; totals per player. Outcome `trump` = trump maker wins solo; legacy saved value `dealer` is migrated to `trump`.
- Dealer of round i = `(firstDealer + i) % 3`; trumpMaker defaults to the dealer of that round.
- Win check after every change: `max(totals) > 120` → final screen; winner = highest total.
