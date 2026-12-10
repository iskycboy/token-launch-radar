# token-launch-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/iskycboy/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/iskycboy/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar: it reads one sealed DefiLlama snapshot of the protocol universe, finds the protocols that record no token yet, ranks them by an expected launch value fitted to the snapshot's own figures — each protocol's TVL times the de-adjusted median market-cap/TVL multiple of the traded tokens in its own category (shrunk toward the global median), times the adjustment weights a two-fold held-out search chose, times launch odds taken from the token-bearing share of its category, age band and TVL band peers — and hands in a static dashboard with the ranked board, an integrity strip, a detail view with a costed farm verdict, and a farm plan for every protocol. Model `radar-4`; no protocol name is ever special-cased.

What radar-4 adds over radar-3, each piece measured rather than asserted:

- **A size curve, fitted and honestly rejected.** A robust (Huber-loss) log-log size curve is fitted on the same traded comps and put through the same two held-out folds, alone and as a 50/50 blend with the category multiples. On this snapshot the curve's mean |ln error| is 2.8658 and the blend's 2.0635, against the multiples' 1.7781 — neither wins, so the board keeps the multiples and every row prints the curve's implied multiple as a cross-check. The contest runs every fit; if a future snapshot's curve wins, the predictor switches and the dashboard says so.
- **Validated launch odds.** The same two-fold split predicts all 758 protocols' token-bearing status held-out: AUC 0.7434, Brier 0.2211 against 0.2476 for predicting the base rate for everyone. The integrity strip prints both.
- **A full ledger.** Every one of the 758 protocols lands in a named lane (ranked, already trading, or set aside with the reason), printed at the foot of the dashboard; the lanes sum to the whole snapshot.
- **Bootstrap rank ranges.** The board is refit 200 times on seeded resamples of the traded comps; each row carries the 5th–95th percentile range and median of its refit ranks.
- **Break-even farm economics.** Each verdict also prices the plan's active work (about 2.08 hours) and the opportunity cost of its locked capital at a 4.5% yearly hurdle, and states the reward at which the plan pays for itself.

## Run it

```sh
mkdir -p /input /output
cp snapshot.json /input/snapshot.json   # a DefiLlama protocols snapshot in the kit's format
node main.ts                             # writes board.json, data.js, dashboard/, screenshots/, dossier.json to /output
```

Node 22.18 or later, standard library only. Locally, `MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>` writes to `out/` instead.

---

<sub>Entered on [make.fun](https://make.fun/?ref=ceqtm4h3&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
