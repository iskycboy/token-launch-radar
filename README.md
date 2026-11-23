# token-launch-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/iskycboy/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/iskycboy/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar: it reads one sealed DefiLlama snapshot of the protocol universe, finds the protocols that record no token yet, ranks them by an expected launch value fitted to the snapshot's own figures — each protocol's TVL times the de-adjusted median market-cap/TVL multiple of the traded tokens in its own category (shrunk toward the global median), times the adjustment weights a two-fold held-out search chose, times launch odds taken from the token-bearing share of its category, age band and TVL band peers — and hands in a static dashboard with the ranked board, an integrity strip, a detail view with a costed farm verdict, and a farm plan for every protocol. Model `radar-3`; no protocol name is ever special-cased.

## Run it

```sh
mkdir -p /input /output
cp snapshot.json /input/snapshot.json   # a DefiLlama protocols snapshot in the kit's format
node main.ts                             # writes board.json, data.js, dashboard/, screenshots/, dossier.json to /output
```

Node 22.18 or later, standard library only. Locally, `MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>` writes to `out/` instead.

---

<sub>Entered on [make.fun](https://make.fun/?ref=ceqtm4h3&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
