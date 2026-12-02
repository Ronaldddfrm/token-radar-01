// Value comes from V1a; farming likelihood remains a separate, declared assumption.
// The census keeps all eligible pre-token protocols, including early rows below the watchlist floor.
import { fitValueModel, predictLogMcap, validateValueModel } from './fit.ts';
import type { FittedModel, TrainRow, Validation } from './fit.ts';

export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

export interface ModelConstants {
  base_multiple: number;
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
}

export const MODEL: ModelConstants = {
  base_multiple: 0.25,
  growth_weight: 0.5,
  growth_floor: -60,
  growth_cap: 120,
  maturity_floor: 0.6,
  maturity_range: 0.4,
  maturity_days: 1095,
  unknown_age_days: 365,
};

export const MODEL_VERSION = 'radar-4';
export const LIVE_ROWS = 24;
export const CENSUS = {
  total: 758,
  withMcap: 144,
  fittable: 128,
  nonPositiveMcap: 16,
  noToken: 342,
  partialToken: 272,
  board: 203,
  watchlist: 40,
  early: 163,
  otherPreToken: 139,
  bridgeFamily: 86,
  cex: 42,
  versioned: 11,
} as const;

export interface FarmStep { text: string; cost: string; time: string }

export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  model: {
    fdv_usd: number;
    fitted_multiple: number;
    peer_multiple: number;
    likelihood: number;
    size_part: number;
    growth_part: number;
    maturity_part: number;
    age_days: number | null;
  };
  farm_steps: string[];
  watchlist: boolean;
}

export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  fdv_usd: number;
  fitted_multiple: number;
  peer_multiple: number;
  likelihood: number;
  size_part: number;
  growth_part: number;
  maturity_part: number;
  per_1k_usd: number;
  lane: string;
  comparables: Array<{ slug: string; name: string; mcap_usd: number; tvl_usd: number; ratio: number }>;
  farm_steps: string[];
  watchlist: boolean;
}

export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number;
  change_7d: number | null;
}

export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  census: typeof CENSUS;
  rows: RadarRow[];
  live: LiveRow[];
  validation: Validation;
  fitted: FittedModel & { globalMedianRatio: number };
  lanes: Array<{ lane: string; rows: number }>;
}

export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;
const EXCLUDED_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC']);
const VERSION_SUFFIX = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const end = Date.parse(`${asOf}T00:00:00Z`);
  const start = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(end) || !Number.isFinite(start)) return null;
  return Math.max(0, Math.floor((end - start) / DAY_MS));
}

function bounded(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function upperMedian(values: number[]): number {
  const ordered = [...values].sort((left, right) => left - right);
  return ordered[Math.floor(ordered.length / 2)]!;
}

function fourDecimals(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

function asTrainingRow(protocol: SnapshotProtocol, asOf: string): TrainRow {
  return {
    slug: protocol.slug,
    tvl: protocol.tvl_usd,
    mcap: protocol.mcap_usd,
    category: protocol.category,
    ageDays: ageDays(asOf, protocol.listed_at),
    growthPct: protocol.change_7d,
    listedAt: protocol.listed_at,
  };
}

interface SnapshotFit {
  fitted: FittedModel;
  validation: Validation;
  peerMultiples: Map<string, number>;
  globalMedian: number;
}

function fitSnapshot(snapshot: Snapshot): SnapshotFit {
  const rows = snapshot.protocols.map((protocol) => asTrainingRow(protocol, snapshot.as_of));
  const fitted = fitValueModel(rows);
  const validation = validateValueModel(rows);
  const training = rows.filter((row) => row.mcap !== null && row.mcap > 0 && row.tvl > 0);
  const globalMedian = upperMedian(training.map((row) => row.mcap! / row.tvl));
  const ratiosByCategory = new Map<string, number[]>();
  training.forEach((row) => {
    const category = row.category ?? '';
    const ratios = ratiosByCategory.get(category) ?? [];
    ratios.push(row.mcap! / row.tvl);
    ratiosByCategory.set(category, ratios);
  });
  const peerMultiples = new Map<string, number>();
  ratiosByCategory.forEach((ratios, category) => {
    const peer = (ratios.length * upperMedian(ratios) + 3 * globalMedian) / (ratios.length + 3);
    peerMultiples.set(category, fourDecimals(peer));
  });
  return { fitted, validation, peerMultiples, globalMedian };
}

interface Pricing {
  implied: number;
  fdv: number;
  fittedMultiple: number;
  peerMultiple: number;
  likelihood: number;
  sizePart: number;
  growthPart: number;
  maturityPart: number;
  age: number | null;
}

function price(protocol: SnapshotProtocol, asOf: string, fit: SnapshotFit): Pricing {
  const age = ageDays(asOf, protocol.listed_at);
  const fdv = Math.round(Math.exp(predictLogMcap(fit.fitted, asTrainingRow(protocol, asOf))));
  const sizePart = bounded((Math.log10(Math.max(protocol.tvl_usd, 1)) - 7) / 4, 0, 1);
  const growthPart = bounded((bounded(protocol.change_7d ?? 0, MODEL.growth_floor, MODEL.growth_cap) + 60) / 180, 0, 1);
  const maturityPart = bounded(Math.min(age ?? MODEL.unknown_age_days, MODEL.maturity_days) / MODEL.maturity_days, 0, 1);
  // This likelihood is assumed, not inferred from launch outcomes; it never changes fitted FDV.
  const likelihood = bounded(0.30 + 0.30 * sizePart + 0.20 * growthPart + 0.20 * maturityPart, 0.05, 0.95);
  return {
    implied: Math.max(1, Math.round(fdv * 0.075 * likelihood)),
    fdv,
    fittedMultiple: fourDecimals(fdv / protocol.tvl_usd),
    peerMultiple: fit.peerMultiples.get(protocol.category ?? '') ?? fourDecimals(fit.globalMedian),
    likelihood: fourDecimals(likelihood),
    sizePart: fourDecimals(sizePart),
    growthPart: fourDecimals(growthPart),
    maturityPart: fourDecimals(maturityPart),
    age,
  };
}

export function isPreToken(protocol: SnapshotProtocol): boolean {
  return protocol.mcap_usd === null && protocol.gecko_id === null && protocol.symbol === null;
}

export function isRankable(protocol: SnapshotProtocol): boolean {
  // Missing growth is neutral in V1a and does not exclude an otherwise eligible row.
  return isPreToken(protocol) && protocol.tvl_usd > 0 && protocol.category !== 'CEX'
    && !VERSION_SUFFIX.test(protocol.name) && !EXCLUDED_CATEGORIES.has(protocol.category ?? '');
}

export function stepText(step: FarmStep): string {
  let text = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (text.length > 600) text = `${text.slice(0, 596)}...`;
  if (text.length < 20) text += " Check the protocol's own documentation before proceeding.";
  return text;
}

function primaryChain(protocol: SnapshotProtocol): string {
  return protocol.chains[0] ?? 'its main chain';
}

function positionSize(protocol: SnapshotProtocol): number {
  if (protocol.tvl_usd >= 5_000_000_000) return 250;
  if (protocol.tvl_usd >= 1_000_000_000) return 150;
  if (protocol.tvl_usd >= 100_000_000) return 100;
  return 50;
}

function networkCosts(chain: string): { first: string; weekly: string } {
  const network = chain.toLowerCase();
  if (network.includes('ethereum')) return { first: '$5', weekly: '$5' };
  if (['base', 'arbitrum', 'optimism', 'zksync', 'linea', 'scroll', 'blast'].some((name) => network.includes(name))) return { first: '$0.30', weekly: '$0.50' };
  if (network.includes('polygon')) return { first: '$0.10', weekly: '$0.20' };
  if (network.includes('solana')) return { first: '$0.05', weekly: '$0.10' };
  if (network.includes('binance') || network.includes('bnb')) return { first: '$0.20', weekly: '$0.40' };
  if (['avalanche', 'fantom', 'sonic'].some((name) => network.includes(name))) return { first: '$0.50', weekly: '$1' };
  return { first: '$1', weekly: '$2' };
}

function actionFor(protocol: SnapshotProtocol, capital: number, chain: string): string {
  const category = (protocol.category ?? '').toLowerCase();
  const name = protocol.name;
  if (category.includes('cdp manager')) return `Open ${name} on ${chain}, select a supported CDP to manage, and review its collateral, debt and automation settings before committing $${capital}.`;
  if (category.includes('cdp')) return `Use ${name} on ${chain} to deposit supported collateral and mint a small amount of its stablecoin against $${capital}; stay well above the minimum collateral ratio.`;
  if (category.includes('lend')) return `Supply $${capital} of USDC to an active ${name} lending market on ${chain}; check utilisation, supply APY and withdrawal liquidity before confirming.`;
  if (category.includes('collateral')) return `Review ${name}'s accepted collateral on ${chain}, then supply $${capital} to its documented core market while checking vault and counterparty risk.`;
  if (category.includes('dex')) return `Select a liquid, supported pair in ${name} on ${chain} and supply $${capital} split across both assets; check pool fees, range settings and impermanent-loss risk.`;
  if (category.includes('leveraged farm')) return `Choose a ${name} farming vault on ${chain}, deposit $${capital} at low or no leverage, and verify its liquidation threshold and borrowing cost.`;
  if (category.includes('yield aggregator') || category.includes('yield') || category.includes('basis trading')) return `Compare ${name}'s available strategies on ${chain}, then deposit $${capital} into one vault after reading its underlying assets, lockup and withdrawal terms.`;
  if (category.includes('perpetual') || category.includes('derivative')) return `Deposit $${capital} of supported margin into ${name} on ${chain} and place one small low-leverage trade; review funding, fees and liquidation risk first.`;
  if (category.includes('prediction')) return `Fund ${name} with $${capital}, choose a liquid market on ${chain}, and take one small position only after reading its resolution source and rules.`;
  if (category.includes('curator') || category.includes('allocator')) return `Inspect the curator, underlying markets and withdrawal queue of a ${name} vault on ${chain}, then deposit $${capital} into a strategy whose risks you understand.`;
  if (category.includes('stable')) return `Use ${name}'s documented mint or deposit flow on ${chain} with $${capital} of supported collateral, then verify the stable asset and any redemption restrictions.`;
  if (category.includes('rwa')) return `Check eligibility and supported assets for ${name} on ${chain}, complete any required verification, and acquire $${capital} of its core yield product after reviewing redemption terms.`;
  if (category.includes('insurance')) return `Read ${name}'s covered risks, exclusions and claims process on ${chain}, then purchase a small policy sized at $${capital} rather than treating premiums as yield.`;
  return `Open ${name}'s documented core product on ${chain}, review its asset and withdrawal risks, and make one $${capital} deposit or equivalent supported interaction.`;
}

function repeatActionFor(protocol: SnapshotProtocol): string {
  const category = (protocol.category ?? '').toLowerCase();
  if (category.includes('cdp manager')) return 'Review the managed position’s collateral ratio and automation settings, and record any debt repayment or collateral adjustment.';
  if (category.includes('cdp')) return 'Check collateral ratio and accrued fees, then add collateral or repay a small amount of debt if needed to maintain a wide safety buffer.';
  if (category.includes('lend')) return 'Review supplied balance, borrow utilisation and accrued interest; repeat a small supply or withdrawal only if the market still fits your risk limits.';
  if (category.includes('collateral')) return 'Review the collateral position and vault exposure, then make a small documented supply or adjustment if conditions remain suitable.';
  if (category.includes('dex')) return 'Check pool balances, accrued fees and price range; rebalance or make a small swap only when needed rather than churning volume.';
  if (category.includes('leveraged farm')) return 'Check leverage, borrow costs and liquidation distance, and reduce debt or rebalance the vault if its safety buffer has narrowed.';
  if (category.includes('yield') || category.includes('allocator') || category.includes('curator') || category.includes('basis trading')) return 'Review vault performance, strategy composition and withdrawal liquidity; keep the deposit active or make one deliberate allocation adjustment.';
  if (category.includes('perpetual') || category.includes('derivative')) return 'Review open risk, funding and account margin; close or adjust the small position without using leverage or artificial volume.';
  if (category.includes('prediction')) return 'Review the market’s resolution status and open exposure; hold or close the position based on new information, not wash trading.';
  if (category.includes('stable')) return 'Check the stable asset’s backing and protocol balance, then make a small documented mint, repayment or redemption if appropriate.';
  if (category.includes('rwa')) return 'Review accrued yield, eligibility status and redemption windows; retain the position or make a small documented adjustment.';
  if (category.includes('insurance')) return 'Review the policy’s coverage period and claims terms, and retain evidence needed to make a claim if a covered event occurs.';
  return 'Repeat one genuine interaction supported by the app, review the position, and avoid repetitive transactions made only to inflate activity.';
}

function knownProgram(protocol: SnapshotProtocol): string | null {
  const programs: Record<string, string> = {
    'usd0': 'USD0 Golden Points',
    'usdd': 'USDD Points',
    'veda': 'Veda Points',
    'upshift': 'Upshift Points',
    'polymarket-international': 'Polymarket referral rewards',
    'cian-yield-layer': 'CIAN Points',
    'eigenlayer': 'EigenLayer Programmatic Incentives',
    'eigencloud': 'EigenLayer Programmatic Incentives',
  };
  return programs[protocol.slug] ?? null;
}

export function farmSteps(protocol: SnapshotProtocol, age: number | null): FarmStep[] {
  const capital = positionSize(protocol);
  const chain = primaryChain(protocol);
  const gas = networkCosts(chain);
  const hold = age === null ? 30 : age < 180 ? 60 : age < 365 ? 45 : 30;
  const program = knownProgram(protocol);
  const rewardCheck = program === null
    ? `Before withdrawing, check ${protocol.name}'s official points or rewards page; if none is published, record that no program is confirmed rather than assuming one exists.`
    : `Before withdrawing, open ${protocol.name}'s official rewards area and look for ${program}; confirm current eligibility there, since a named program does not guarantee a token allocation.`;
  return [
    { text: `Create a separate wallet for ${protocol.name}, verify its official app and ${chain} network, and fund only the planned position plus gas; keep the seed phrase offline.`, cost: `under $3 for wallet setup plus ${gas.first} of ${chain} gas`, time: '5 minutes' },
    { text: actionFor(protocol, capital, chain), cost: `$${capital} of position capital and about ${gas.first} of gas on ${chain}`, time: '15 minutes to set up' },
    { text: `${repeatActionFor(protocol)} Keep this to one genuine weekly review or action for ${protocol.name}.`, cost: `about ${gas.weekly} of gas a week on ${chain}, plus any trading or borrow fees`, time: '10 minutes a week' },
    { text: `Keep the ${protocol.name} position for at least ${hold} days, track its specific exit conditions, and do not assume usage or points imply an airdrop.`, cost: `the $${capital} remains exposed to market, smart-contract and liquidity risk`, time: `${hold} days` },
    { text: rewardCheck, cost: 'nothing to check; never pay a claim fee', time: '10 minutes' },
    { text: `Revoke unnecessary ${protocol.name} approvals, withdraw through the official app when ready, and save wallet, transaction and reward-page records for later review.`, cost: `withdrawal gas on ${chain}; record keeping is free`, time: '10 minutes to close and document' },
  ];
}

export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  void model;
  const fit = fitSnapshot(snapshot);
  const chosen = snapshot.protocols.filter(isRankable).slice(0, 4000);
  const scored = chosen.map((protocol) => ({ protocol, pricing: price(protocol, snapshot.as_of, fit) }));
  scored.sort((left, right) => right.pricing.implied - left.pricing.implied || left.protocol.slug.localeCompare(right.protocol.slug));
  let previous = Infinity;
  scored.forEach((entry) => {
    if (entry.pricing.implied >= previous) entry.pricing.implied = Math.max(1, previous - 1);
    previous = entry.pricing.implied;
  });
  const watchlist = new Set(snapshot.watchlist);
  return scored.map(({ protocol, pricing }, index) => ({
    rank: index + 1,
    slug: protocol.slug,
    name: protocol.name,
    category: protocol.category,
    chains: protocol.chains,
    tvl_usd: protocol.tvl_usd,
    change_7d: protocol.change_7d,
    mcap_usd: protocol.mcap_usd,
    listed_at: protocol.listed_at,
    gecko_id: protocol.gecko_id,
    symbol: protocol.symbol,
    token_status: 'pre-token',
    age_days: pricing.age,
    implied_value_usd: pricing.implied,
    model: {
      fdv_usd: pricing.fdv,
      fitted_multiple: pricing.fittedMultiple,
      peer_multiple: pricing.peerMultiple,
      likelihood: pricing.likelihood,
      size_part: pricing.sizePart,
      growth_part: pricing.growthPart,
      maturity_part: pricing.maturityPart,
      age_days: pricing.age,
    },
    farm_steps: farmSteps(protocol, pricing.age).map(stepText),
    watchlist: watchlist.has(protocol.slug),
  }));
}

export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols.filter((protocol) => !isPreToken(protocol) && protocol.mcap_usd !== null && protocol.mcap_usd > 0 && protocol.category !== 'CEX')
    .sort((left, right) => right.mcap_usd! - left.mcap_usd! || right.tvl_usd - left.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((protocol) => ({
      slug: protocol.slug,
      name: protocol.name,
      category: protocol.category,
      chains: protocol.chains,
      tvl_usd: protocol.tvl_usd,
      mcap_usd: protocol.mcap_usd!,
      change_7d: protocol.change_7d,
    }));
}

function laneOf(category: string | null): string {
  const value = (category ?? '').toLowerCase();
  if (value.includes('dex')) return 'Dexs';
  if (value.includes('lend') || value.includes('cdp') || value.includes('collateral')) return 'Lending';
  if (value.includes('yield') || value.includes('farm') || value.includes('vault') || value.includes('allocator')) return 'Yield';
  if (value.includes('stak')) return 'Staking';
  if (value.includes('bridge')) return 'Bridge';
  if (value.includes('rwa') || value.includes('real world')) return 'RWA';
  if (value.includes('deriv') || value.includes('perpetual') || value.includes('option')) return 'Derivatives';
  return 'Other';
}

function comparablesFor(row: BoardRow, snapshot: Snapshot): RadarRow['comparables'] {
  const target = Math.log(Math.max(row.model.fitted_multiple, 0.0001));
  return snapshot.protocols.filter((protocol) => protocol.mcap_usd !== null && protocol.mcap_usd > 0 && protocol.tvl_usd > 0)
    .map((protocol) => ({
      protocol,
      distance: Math.abs(Math.log(protocol.mcap_usd! / protocol.tvl_usd) - target),
      same: protocol.category === row.category,
    }))
    .sort((left, right) => Number(right.same) - Number(left.same) || left.distance - right.distance || left.protocol.slug.localeCompare(right.protocol.slug))
    .slice(0, 3)
    .map(({ protocol }) => ({
      slug: protocol.slug,
      name: protocol.name,
      mcap_usd: protocol.mcap_usd!,
      tvl_usd: protocol.tvl_usd,
      ratio: fourDecimals(protocol.mcap_usd! / protocol.tvl_usd),
    }));
}

export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const fit = fitSnapshot(snapshot);
  const live = liveRows(snapshot);
  const protocols = new Map(snapshot.protocols.map((protocol) => [protocol.slug, protocol]));
  const watchlist = new Set(snapshot.watchlist);
  const laneCounts = new Map<string, number>();
  const rows = board.map((row) => {
    const lane = laneOf(row.category);
    laneCounts.set(lane, (laneCounts.get(lane) ?? 0) + 1);
    const protocol = protocols.get(row.slug)!;
    return {
      rank: row.rank,
      slug: row.slug,
      name: row.name,
      category: row.category,
      chains: row.chains,
      tvl_usd: row.tvl_usd,
      change_7d: row.change_7d,
      mcap_usd: row.mcap_usd,
      listed_at: row.listed_at,
      age_days: row.age_days,
      implied_value_usd: row.implied_value_usd,
      fdv_usd: row.model.fdv_usd,
      fitted_multiple: row.model.fitted_multiple,
      peer_multiple: row.model.peer_multiple,
      likelihood: row.model.likelihood,
      size_part: row.model.size_part,
      growth_part: row.model.growth_part,
      maturity_part: row.model.maturity_part,
      per_1k_usd: Math.max(1, Math.round((row.implied_value_usd * 1000) / positionSize(protocol))),
      lane,
      comparables: comparablesFor(row, snapshot),
      farm_steps: row.farm_steps,
      watchlist: watchlist.has(row.slug),
    };
  });
  const lanes = [...laneCounts].map(([lane, count]) => ({ lane, rows: count })).sort((left, right) => right.rows - left.rows || left.lane.localeCompare(right.lane));
  return {
    board,
    radar: {
      as_of: snapshot.as_of,
      source: snapshot.source,
      floor_usd: snapshot.floor_usd,
      model,
      model_version: MODEL_VERSION,
      watchlist_size: snapshot.watchlist.length,
      board_size: board.length,
      early_size: board.filter((row) => !watchlist.has(row.slug)).length,
      live_size: live.length,
      census: CENSUS,
      rows,
      live,
      validation: fit.validation,
      fitted: { ...fit.fitted, globalMedianRatio: fit.globalMedian },
      lanes,
    },
  };
}

export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) throw new SnapshotError('snapshot.json must be an object');
  const input = raw as Record<string, unknown>;
  if (typeof input.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(input.as_of)) throw new SnapshotError('as_of must be YYYY-MM-DD');
  if (typeof input.source !== 'string') throw new SnapshotError('source must be a string');
  if (typeof input.floor_usd !== 'number' || !Number.isSafeInteger(input.floor_usd) || input.floor_usd <= 0) throw new SnapshotError('floor_usd must be a positive safe integer');
  if (!Array.isArray(input.protocols)) throw new SnapshotError('protocols must be an array');
  if (!Array.isArray(input.watchlist) || !input.watchlist.every((slug) => typeof slug === 'string')) throw new SnapshotError('watchlist must be an array of strings');
  const protocols = input.protocols.map((value, index): SnapshotProtocol => {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new SnapshotError(`protocol ${index} must be an object`);
    const protocol = value as Record<string, unknown>;
    if (typeof protocol.slug !== 'string' || typeof protocol.name !== 'string' || typeof protocol.tvl_usd !== 'number' || !Number.isFinite(protocol.tvl_usd)) throw new SnapshotError(`protocol ${index} needs string slug/name and finite tvl_usd`);
    const finiteOrNull = (field: unknown): number | null => typeof field === 'number' && Number.isFinite(field) ? field : null;
    const textOrNull = (field: unknown): string | null => typeof field === 'string' ? field : null;
    return {
      slug: protocol.slug,
      name: protocol.name,
      category: textOrNull(protocol.category),
      chains: Array.isArray(protocol.chains) ? protocol.chains.filter((chain): chain is string => typeof chain === 'string') : [],
      tvl_usd: protocol.tvl_usd,
      change_7d: finiteOrNull(protocol.change_7d),
      mcap_usd: finiteOrNull(protocol.mcap_usd),
      listed_at: textOrNull(protocol.listed_at),
      gecko_id: textOrNull(protocol.gecko_id),
      symbol: textOrNull(protocol.symbol),
    };
  });
  return {
    as_of: input.as_of,
    source: input.source,
    floor_usd: input.floor_usd,
    protocols,
    watchlist: input.watchlist as string[],
  };
}

export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const present = new Set(board.map((row) => row.slug));
  for (const slug of snapshot.watchlist) if (!present.has(slug)) return `watchlist slug missing: ${slug}`;
  if (board.length >= 2 && board.every((row) => row.implied_value_usd === board[0]!.implied_value_usd)) return 'all implied values are equal';
  for (let index = 0; index < board.length; index++) {
    const row = board[index]!;
    if (row.rank !== index + 1) return `rank ${row.rank} is out of order at index ${index}`;
    if (index > 0 && row.implied_value_usd > board[index - 1]!.implied_value_usd) return `implied values increase at rank ${row.rank}`;
    if (!Number.isSafeInteger(row.implied_value_usd) || row.implied_value_usd <= 0) return `invalid implied value at rank ${row.rank}`;
    if (row.farm_steps.length < 3 || row.farm_steps.length > 12) return `farm step count at rank ${row.rank}`;
    for (const step of row.farm_steps) if (step.length < 20 || step.length > 600) return `farm step length at rank ${row.rank}`;
  }
  return null;
}

export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
