# Hartenjagen (Hearts)

## Players
- 4 players only, **no teams** — every player for themselves. No variant screen.
- Setup shows only 4 player name fields.
- Dealer-pick step chooses the first dealer; dealer rotates clockwise each round and is **logged per round** in the history.

## Scoring
- One points input per player per round; empty fields convert to 0 (0 is a valid score).
- Points: every heart = **1 point**, queen of clubs = **13 points** → max **26 per round**.
- **A round can only be saved when the four points sum to exactly 26** — otherwise a warning shows and saving is blocked (checked before the moon rule).
- **Shoot the moon:** if one player takes all 26 (`26-0-0-0`), that player gets **0** and the other three get **26** each. Entering the pre-converted `0-26-26-26` is left untouched (rule only fires on the exact raw pattern).
- No multiplier, no Plat.

## Win condition
- The first player to reach **100 loses**; the winner is the player with the **fewest points**. (End-rule text is not shown on the scoring screen yet; logic still ends the game at 100.)
- Final screen: winner banner + per-round history with dealer and per-player points.

## Implementation notes
- State: `heartsRounds: [{ points: [4 ints], dealer }]`; totals = per-player sums.
- Dealer of round i = `(firstDealer + i) % 4`, stored on the round at save time.
- Game over when `max(totals) >= 100`; winner = `argmin(totals)`.
