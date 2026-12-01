# Token Radar r6 — fit notes (radar-4)

## Final model: V1a

The entry fits value at runtime from the sealed snapshot. Its measured full-data fit is:

```
log(mcap) = 7.008880 + 0.519252*log(TVL) - 0.098546*(growth/100)
n = 128 live-token protocols with mcap > 0 and TVL > 0
ridge penalties: TVL = 3, growth = 30 (the intercept is unpenalised)
```

Growth is seven-day TVL change clipped to `[-60, 120]`, with null mapped to zero, divided by 100. The fitted growth coefficient produces a `0.837459×` swing from −60% to +120%. Age is deliberately absent from the value regression; it enters only the separately stated farming-likelihood assumption.

Validation measured by the entry's `validateValueModel`:

| Snapshot-order split | V1a model | Flat baseline |
| --- | ---: | ---: |
| Leave-one-out | ×3.404151 | ×5.092389 |
| 50/50 | ×2.938851 | ×4.888287 |
| 75/25 | ×3.068958 | ×4.058674 |
| Five-split median | ×3.024968 | ×4.244602 |

Error is `exp(upper-middle median |log error|)`. The flat baseline predicts `log(TVL) + log(training median mcap/TVL)` and is refitted on every training fold. These are **snapshot-order (slug/index-order) splits**, not chronological or time-based walk-forward splits. The 50/50 and 75/25 test folds contain 64 and 32 rows respectively, so their differences are noisy.

## Census

The ranked view covers the full rankable pre-token census: **203 rows = 40 watchlist + 163 early**.

Footnote arithmetic for the sealed 2026-11-14 snapshot: 758 total = 144 recording a market cap (128 fittable with positive market cap and TVL; 16 with market cap at or below zero) + 342 recording no token + 272 recording only partial token fields. A further 139 pre-token rows outside the rankable census comprise 86 bridge-family rows + 42 CEX + 11 versioned names. Live-token protocols are shown separately at their recorded market values and never ranked.

## Candidates tested in r6

All candidates used the same log-market-cap target, snapshot-order splits, upper-middle median, and fold-local fitting. LOO is the primary comparison; split results are included to expose instability.

| Candidate | LOO | 50/50 | 75/25 | Five-split median |
| --- | ---: | ---: | ---: | ---: |
| **V1a: TVL + growth, penalties 3/30** | **3.404151** | 2.938851 | 3.068958 | 3.024968 |
| TVL-only, TVL penalty 3 | 3.404824 | 2.939041 | 3.071497 | 3.027757 |
| V1b: TVL + growth, penalties 3/10 | 3.412545 | **2.938484** | **3.064203** | 3.071027 |
| V4a: V1a + category dummies | 3.423853 | 2.941084 | **2.998750** | 3.034952 |
| V2b: two-stage, adjustment penalties 100/100 | 3.539244 | 2.940758 | 3.070881 | 3.038218 |
| V2a: two-stage, adjustment penalties 30/30 | 3.593010 | 2.993899 | 3.068449 | 3.045728 |
| V2c: two-stage, adjustment penalties 10/10 | 3.606128 | 3.042447 | 3.060498 | 3.144686 |
| V3: TVL + growth + age, penalties 3/10/30 | 3.642254 | 2.996034 | 3.067119 | 3.084232 |
| V4b: V3 + category dummies | 3.659509 | 2.999761 | 3.002472 | **3.018961** |

V1a wins narrowly on LOO and also improves on TVL-only in all three split summaries while retaining a real fitted growth effect. V1b has slightly better small-fold results but worse LOO and a much less stable five-split result. V4a improves the 75/25 split but loses on LOO and the other split summaries; V4b's five-split win does not offset its poor LOO. The two-stage variants do not beat V1a on LOO; V2c is especially unstable. V3's lightly penalised age term materially worsens LOO.

## Why the growth coefficient is small and negative

Conditional on TVL, this 128-row cross-section offers little evidence that a strong seven-day TVL change should raise market value. Once scale is controlled for, the fitted residual relationship is slightly negative. That may reflect short-term mean reversion, TVL moving before market cap, category mix, or noise; the snapshot cannot distinguish those mechanisms. The coefficient is therefore kept modest rather than turned into a causal story. It is still material to relative estimates: the full clipped growth range changes fitted market value by about 16%.

## Rejected variants and why

- **TVL-only:** essentially tied with V1a on LOO, but provides no growth sensitivity and is marginally worse on every reported split.
- **Age in value (V3 and V4b):** listing age is not a reliable value signal in these tests; age remains only in the explicitly assumed likelihood.
- **Two-stage residual adjustments (V2a/b/c):** extra fitting complexity did not improve LOO and worsened several split summaries.
- **Category dummies (V4a/b):** nine categories had at least five training rows. Strongly penalised dummies produced only small coefficients and inconsistent held-out gains, not enough evidence to justify extra dimensions.
- **Weak growth penalty (V1b):** larger growth sensitivity did not improve LOO and increased split variability.

## How the lambdas are chosen

The TVL penalty of 3 was selected by inner LOO over `[3, 10, 30, 100]` for the TVL-only baseline. The r6 candidate grid then compared fixed growth and age penalties; V1a's `[3, 30]` was selected from that exploration on LOO and split stability. The selected penalties are **fixed before the entry's reported validation** and are never re-tuned inside its folds. Exploration and final validation share the same snapshot, so these comparisons are model-selection evidence, not a pristine untouched-final-test estimate.

## Honest caveats

- V1a's LOO advantage over TVL-only is only 0.000673 in error-factor units: effectively a tie, not proof that growth generalises.
- The split labels describe computation order only. Snapshot-order folds are not chronological, causal, or forward-in-time tests.
- Small test folds (64 and 32 rows) and the upper-middle median make individual split comparisons noisy.
- Market cap is an imperfect proxy for the hypothetical value of a future token; the fitted FDV is a cross-sectional estimate, not a price forecast.
- The 7.5% airdrop share and size/growth/maturity likelihood are stated assumptions, not fitted probabilities or promises of a launch or reward.
- Category peer medians are presentation aids and do not alter the V1a value fit.
- Null growth is treated as neutral, not as evidence of zero economic change.
- Rebuilding twice from the same snapshot produces byte-identical `board.json`, `data.js`, and `dossier.json`.
