import { readFileSync } from 'node:fs';
import { fitValueModel, validateValueModel } from './lib/fit.ts';

const snapshot = JSON.parse(readFileSync('../token-radar-01-kit/input/snapshot.json', 'utf8'));
const asOf = Date.parse(`${snapshot.as_of ?? '2026-11-14'}T00:00:00Z`);
const rows = snapshot.protocols.map((protocol) => {
  const listed = protocol.listed_at === null ? Number.NaN : Date.parse(protocol.listed_at);
  return {
    slug: protocol.slug,
    tvl: protocol.tvl_usd,
    mcap: protocol.mcap_usd,
    category: protocol.category,
    ageDays: Number.isFinite(listed) ? Math.max(0, Math.floor((asOf - listed) / 86_400_000)) : null,
    growthPct: protocol.change_7d,
    listedAt: protocol.listed_at,
  };
});

const model = fitValueModel(rows);
const validation = validateValueModel(rows);
console.log(JSON.stringify({
  coefficients: {
    intercept: model.intercept,
    tvlCoef: model.tvlCoef,
    ageCoef: model.ageCoef,
    growthCoef: model.growthCoef,
    ridgeLambda: model.ridgeLambda,
  },
  formula: model.formula,
  n: model.n,
}, null, 2));
console.log(JSON.stringify(validation, null, 2));
