# Token Radar r7 — model and delivery notes

## Final model: V1a (kept)

V1a remains the runtime value model. It uses the 128 live-token protocols with
positive market cap and TVL in the sealed snapshot:

```
log(mcap) = 7.008880 + 0.519252*log(TVL) - 0.098546*(growth/100)
n = 128; ridge penalties [TVL, growth] = [3, 30]; intercept unpenalised
```

Growth is seven-day TVL change clipped to [-60, 120], divided by 100; null growth
is neutral. Age is not a value-regression term. Fitted FDV is multiplied by an
assumed flat 7.5% airdrop share and a separately stated likelihood to obtain the
board's implied value.

## Validation

All numbers below come from a fresh `out/data.js`. Error is the exponentiated
upper-middle median absolute log error. Splits follow snapshot order; they are
not chronological or forward-in-time tests. The flat baseline predicts log(TVL)
plus the log of each training fold's median market-cap/TVL ratio.

| Check | V1a | Flat baseline |
| --- | ---: | ---: |
| Leave-one-out | ×3.404151 | ×5.092389 |
| WF 50/50 | ×2.938851 | ×4.888287 |
| WF 75/25 | ×3.068958 | ×4.058674 |
| Five-split median | ×3.024968 | ×4.244602 |

## Census

The ranked board contains 203 rows: 40 watchlist protocols plus 163 early rows.
The 758-protocol snapshot comprises 144 recording a market cap (128 fittable and
16 with non-positive market cap), 342 recording no token, and 272 with partial
token fields. A further 139 pre-token rows are outside the rankable census: 86
bridge-family, 42 CEX, and 11 versioned names. Live tokens remain separate
market references and are never ranked.

## Candidates tested in r7

The following ten rows are the complete `explore.py` comparison. Coefficients
are listed in model order: intercept, log(TVL), growth, then any age or category
terms. The two-stage row shows its TVL base and residual adjustment separately.
Growth swing is `exp(growth coefficient * 1.8)`; age swing covers log age from
31 to 1096 days. Category coefficients follow the script's eligible-category
ordering.

| Candidate | LOO | WF50 | WF75 | Five | Coefficients | Growth swing | Age swing |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| V1a baseline | 3.404151 | 2.938851 | 3.068958 | 3.024968 | 7.008880; 0.519252; -0.098546 | 0.837459 | 1.000000 |
| TVL-only [3] | 3.404824 | 2.939041 | 3.071497 | 3.027757 | 7.021188; 0.519068 | 1.000000 | 1.000000 |
| Growth lighter [3,10] | 3.412545 | 2.938484 | 3.064203 | 3.071027 | 6.986128; 0.519591; -0.280727 | 0.603320 | 1.000000 |
| Growth lighter [3,3] | 3.482218 | 2.937330 | 3.135114 | 3.096613 | 6.921856; 0.520550; -0.795343 | 0.238922 | 1.000000 |
| Age heavy [3,30,100] | 3.497061 | 2.943852 | 3.100399 | 3.063957 | 7.364018; 0.518131; -0.098621; -0.052234 | 0.837345 | 0.830078 |
| Age heavy [3,30,300] | 3.433029 | 2.940753 | 3.081358 | 3.040534 | 7.156626; 0.518786; -0.098578; -0.021730 | 0.837411 | 0.925447 |
| Age heavy [3,10,300] | 3.457752 | 2.940387 | 3.076729 | 3.064868 | 7.134026; 0.519125; -0.280816; -0.021754 | 0.603223 | 0.925369 |
| Category dummies λ30 | 3.455867 | 3.129435 | 3.025038 | 3.129435 | 7.253161; 0.506201; -0.103833; 0.205334; -0.016712; 0.176602; 0.154864; 0.027847; -0.199175; -0.228173; 0.042042; -0.172710 | 0.829527 | 1.000000 |
| Category dummies λ100 | 3.423853 | 2.941084 | 2.998750 | 3.034952 | 7.096778; 0.514579; -0.100403; 0.071566; -0.005123; 0.062159; 0.054783; 0.011830; -0.076074; -0.081383; 0.015582; -0.060551 | 0.834665 | 1.000000 |
| Two-stage, adjustment [100,100] | 3.493061 | 2.943599 | 3.101580 | 3.067533 | Base 7.021188; 0.519068. Adjustment 0.331885; -0.030157; -0.052134 | 0.947165 | 0.830373 |

No candidate beat V1a on LOO; the closest challenger was category-λ100 at
3.423853. Every fitted age coefficient was negative. Lighter growth penalties
made the growth coefficient more negative while worsening LOO. The adoption
rule required LOO <= 3.404 and WF50, WF75, and the five-split median each no
worse than V1a. Nothing passed, so V1a stays.

## Interpretation and assumptions

**Why growth is small and negative.** Conditional on TVL, this 128-row
cross-section offers little evidence that stronger seven-day growth should raise
market value. Short-term mean reversion, TVL moving before market cap, category
mix, and noise are all possible explanations; the snapshot cannot distinguish
them. The coefficient is therefore kept modest rather than treated as causal.
It still changes fitted value by about 16% across the clipped growth range
(the exact full-range factor is 0.837459).

**Why age stays out of value.** Age terms worsened LOO at penalties 100 and 300
and were negative throughout. Age enters only the explicitly assumed farming
likelihood. Its likelihood weights cannot be fitted directly because the
snapshot contains no launch-event target.

**Why the airdrop share stays flat at 7.5%.** No snapshot data supports varying
this share by category. Category information already enters the presentation
through peer medians shrunk toward the global median; inventing category-specific
airdrop shares would add unsupported assumptions rather than fitted evidence.

## K3 farm-plan fix

Farm plans now name each protocol, its primary chain, its position size, and a
category-appropriate core action and maintenance action. Known programs are
named only where confidence is sufficient; otherwise the plan says to verify
whether an official program exists. The detail view parses `Cost:` and `Time:`
into styled metadata beneath each action. Every board step remains within the
required 20–600 characters.

## Dossier size: pending, not done

The three screenshots are still the r6 copies, sized 162,057, 400,496, and
147,260 bytes. Re-capture is blocked in this environment: Chromium cannot render
inside the Codex sandbox because seccomp blocks socket and file-lock syscalls
needed during startup. The LD_PRELOAD shim, headless shell, and single-process
mode advanced to a renderer that hung without producing a PNG after 240 seconds.

The current `out/dossier.json` is 979,454 bytes. Replacing the screenshots with
real r7 renders of roughly 120–130 KB each should bring it to approximately
550 KB or below. This work remains **pending**; no successful r7 screenshot or
dossier-size reduction is claimed here.
