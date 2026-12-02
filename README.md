# Token Radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/Ronaldddfrm/token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/Ronaldddfrm/token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token Radar is a fitted-value radar for the full rankable pre-token census in the
sealed 2026-11-14 DefiLlama snapshot. It ranks 203 protocols: all 40 watchlist
entries plus 163 earlier opportunities below or outside the watchlist. Live-token
protocols appear separately as market references and are never ranked.

## Value model

The entry retains V1a, fitted at runtime on 128 live-token protocols with positive
market cap and TVL:

```
log(mcap) = 7.0089 + 0.5193*log(TVL) − 0.0985*(growth/100)
```

Growth is seven-day TVL change clipped to −60%…+120%; missing growth is neutral.
The ridge penalties are TVL 3 and growth 30, with an unpenalised intercept. Age is
not a value-regression term. Implied value is fitted FDV multiplied by an assumed
7.5% airdrop share and a separately stated size/growth/maturity likelihood.

Validation uses snapshot-order splits and exponentiated upper-middle median
absolute log error. Leave-one-out is ×3.404, WF 50/50 is ×2.939, WF 75/25 is
×3.069, and the five-split median is ×3.025. Each is shown against a flat
median-multiple baseline refitted on every training fold. These ordered splits
are not chronological or forward-in-time tests.

## Census

The 758 snapshot protocols comprise 144 recording a market cap, 342 recording no
token, and 272 with partial token fields. The 203-row rankable census excludes a
further 139 pre-token rows in bridge-family, CEX, or versioned-name groups.
Category peer medians and nearest live-token comparables provide context in each
detail view without changing the fitted value.

## Dashboard

The offline dashboard provides search, lane and category filters, sorting, a
watchlist-only view, keyboard-operable rows, a skip link, and protocol dialogs.
Every protocol has a six-step farm plan tailored to its category and chain, with
Cost:/Time: displayed as styled metadata beneath each action. Costs and holding
periods are planning estimates, not guarantees of a launch or reward.

A “How to judge this entry” panel summarises coverage, the fitted model and its
validation, farm-plan construction, comparables, and accessibility features.
The methodology section also distinguishes fitted estimates from assumptions.

## Build

From the repository root:

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts --input ../token-radar-01-r6-kit/input/snapshot.json
```

The build reads the sealed snapshot and writes `out/board.json`, `out/data.js`,
`out/dashboard/`, `out/screenshots/`, and `out/dossier.json`. The dossier is built
from the delivered dashboard and screenshots with `buildDossier`. No network
access or third-party runtime dependency is required.
