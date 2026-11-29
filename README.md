# Token Radar

[![Token Radar](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![Rank](https://make.fun/badge/token-radar-01/Ronaldddfrm/token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01)
[![Reward](https://make.fun/badge/token-radar-01/Ronaldddfrm/token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01)

Ranks pre-token protocols by implied token value, with a farm plan for each.

## What it does

- Reads a snapshot of protocol records (TVL and related fields).
- Fits a Ridge model for market cap: `log(mcap) = 7.0212 + 0.5191 * log(TVL)`, ridge λ=3, tuned by deterministic inner leave-one-out. Fit on 128 protocols.
- Writes a ranked board of 203 protocols (163 early + 40 watchlist) with an implied value and farm steps for each.
- Ships a dashboard (board, detail view, filter) and a dossier.

## Run it

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json
```

## Layout

- `main.ts` — entry point; reads the snapshot, writes the board, dashboard data, and dossier.
- `lib/` — model and fit code.
- `dashboard/` — the reader-facing page (board, detail, filter).
- `screenshots/` — captures of the dashboard.
- `dossier.json` — the entry dossier.

Built for the make.fun bounty [token-radar-01](https://make.fun/bounty/token-radar-01).

Referral code: hvvdtetx
