# Token Radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/Ronaldddfrm/token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/Ronaldddfrm/token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A transparent radar for valuing pre-token protocols and turning each estimate into a concrete farming plan. Built for the [Token Radar bounty](https://make.fun/bounty/token-radar-01) on make.fun.

## What it does

- **Ranks 203 pre-token protocols by fitted implied value:** the complete rankable census of 40 watchlist protocols plus 163 early protocols. Another 24 live-token protocols appear separately at their recorded market values and are never ranked.
- **Fits value with V1a (`radar-4`):** `log(mcap) = 7.008880 + 0.519252*log(TVL) - 0.098546*(growth/100)`, using ridge regression on 128 live-token protocols with fixed penalties of TVL 3 and growth 30. Growth carries material weight: its clipped range produces about a 16% fitted-value swing. Age is **not** in the value regression; it enters only the explicitly stated likelihood assumption.
- **Reports held-out validation honestly:** leave-one-out ×3.404 versus flat ×5.092; 50/50 ×2.939 versus ×4.888; 75/25 ×3.069 versus ×4.059; five-split median ×3.025 versus ×4.245. Splits preserve snapshot order, not chronology. Error is the exponentiated upper-middle median absolute log error, and flat is each training fold's median market-cap/TVL baseline.
- **Makes every row actionable:** six costed farm steps with time estimates, protocol-specific actions and per-$1k figures. Implied value = fitted FDV × 7.5% assumed airdrop share × stated likelihood. Neither a launch nor a reward is promised.
- **Provides a static, network-free dashboard:** sortable/filterable board, per-protocol details with comparables and farm plans, live-token market references, and a complete method section.

*Census footnote: the snapshot holds 758 protocols. A further 139 pre-token rows outside the rankable census comprise 86 bridge-family + 42 CEX + 11 versioned names. See `FIT-NOTES.md` for complete accounting.*

## What changed in r6

- Replaced r5's value fit with **V1a**: growth now has a material fitted effect at penalty 30, while age moves out of the regression and remains solely in the stated-assumption likelihood.
- Restored the full **203-row board** by treating null growth as neutral in ranking and valuation; this recovers `estate-protocol` and `swan-dao` without special-casing either protocol.
- Describes validation splits accurately as **snapshot-order splits**, never chronological walk-forward tests, and documents small-fold noise and model-selection caveats.
- Re-authored the dashboard with compact numeric columns and a hard-capped Chains column so Rank through Per $1k fit in a 1440px screenshot.
- Re-took all screenshots from the actual r6 dashboard: board, protocol detail and filtered view.

## Run it

Requires **Node 24** and has **no dependencies**.

```sh
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts --input <path-to-snapshot.json>
```

The entry reads the sealed snapshot, fits and validates the model, then writes:

- `out/board.json` — the ranked 203-row board with farm steps.
- `out/data.js` — the dashboard's data.
- `out/dashboard/` — the three-file static dashboard.
- `out/screenshots/` — three dashboard captures.
- `out/dossier.json` — the make.fun dossier built from the output.

Re-running against the same snapshot produces byte-identical `board.json`, `data.js`, and `dossier.json`.

## Files

- `main.ts` — entrypoint, output writer and dossier generation.
- `lib/model.ts` — census selection, pricing, likelihood, comparables and farm plans.
- `lib/fit.ts` — V1a ridge fitting, prediction and fold-aware validation.
- `dashboard/` — `index.html`, `app.js` and `app.css`.
- `FIT-NOTES.md` — candidate measurements, model choice, census and caveats.
