# Token Radar r3 — fit notes (radar-2)

## Baseline (radar-1)
log(mcap) = 6.8952 + 0.5226*log(TVL) - 0.0404*ageYears - 1.7051*growth01 + shrunk category effect, ridge lambda 1 (hardcoded). Category effects were post-hoc shrunk mean residuals, total/(n+3).
Walk-forward 50/50 x3.161 (flat x5.329), 75/25 x3.259 (flat x4.682), leave-one-out x4.05 (flat x5.092). 5-split walk-forward median x4.322.

## Final (radar-2)
log(mcap) = 7.0212 + 0.5191*log(TVL), ridge lambda 3 tuned by inner leave-one-out over [3,10,30,100].
Walk-forward 50/50 x3.020 (flat x5.329), 75/25 x3.385 (flat x4.682), leave-one-out x3.458 (flat x5.092). 5-split walk-forward median x3.020 (folds x4.170, x1.722, x3.020, x2.421, x5.682).
Error metric everywhere is exp(median |log error|), n = 128 live-token rows with mcap > 0 and TVL > 0.

## Candidates tested (same splits, lambda tuned by inner leave-one-out)
- TVL-only, no category terms: LOO x3.458, WF5 median x3.020 — WINNER.
- TVL-only + joint category dummies penalized 100x: LOO x3.451, WF5 median x3.003 — 0.2% better, a tie; rejected as more complex.
- log(ageDays+1), no category terms: LOO x3.624.
- log(ageDays+1) + joint category dummies penalized 100x: LOO x3.586.

## Rejected
- Growth: dropping it costs nothing (LOO x4.061 without vs x4.05 with); its -1.7051 coefficient was noise exploitation on 128 rows.
- Age: log-age tuned LOO x3.624, worse than TVL-only.
- Category effects: post-hoc empirical-Bayes LOO x4.24, post-hoc total/(n+3) LOO x4.12, both worse than no-category; joint heavily-penalized dummies only tie.
- Huber/IRLS robust loss: LOO x3.736 and worse, no gain.
- log(TVL)^2: LOO x3.568 vs x3.574 without it, no gain.

## How lambda is tuned
Inside fitValueModel, for each lambda in [3,10,30,100] the inner leave-one-out error on the training rows is computed and the smallest is picked (ties go to the smaller lambda); the tuning re-runs inside every validation fold, so the reported validation numbers are honest. Full-data chosen lambda is 3; full-data inner-LOO error x3.405.

## Honest caveats
- WF75 got slightly worse (x3.385 vs x3.259) while LOO and WF50 improved; the 5-split walk-forward median improved from x4.322 to x3.020. LOO (128 folds) is the primary criterion because the walk-forward folds are small (nTest 48 and 24) and noisy.
- The fitted model is deliberately simple: on 128 rows, every extra term tested so far has hurt or tied out-of-sample error.
