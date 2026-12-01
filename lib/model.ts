// A fitted market-value model and a separate, explicitly assumed farming-likelihood layer.
// Census: 758 total = 144 with mcap (128 fittable; 16 mcap <= 0) + 342 no token + 272 partial-token.
// The full rankable pre-token census is 203 rows = 40 watchlist + 163 early. A further 139 pre-token
// rows comprise 86 bridge-family + 42 CEX + 11 versioned names. Live tokens never enter the ranking.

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
const BRIDGE_FAMILY = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC']);
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const end = Date.parse(`${asOf}T00:00:00Z`);
  const start = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(end) || !Number.isFinite(start)) return null;
  return Math.max(0, Math.floor((end - start) / DAY_MS));
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)]!;
}

function round4(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

function trainRow(protocol: SnapshotProtocol, asOf: string): TrainRow {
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
  const rows = snapshot.protocols.map((protocol) => trainRow(protocol, snapshot.as_of));
  const fitted = fitValueModel(rows);
  const validation = validateValueModel(rows);
  const training = rows.filter((row) => row.mcap !== null && row.mcap > 0 && row.tvl > 0);
  const globalMedian = median(training.map((row) => row.mcap! / row.tvl));
  const categoryRatios = new Map<string, number[]>();
  for (const row of training) {
    const key = row.category ?? '';
    if (!categoryRatios.has(key)) categoryRatios.set(key, []);
    categoryRatios.get(key)!.push(row.mcap! / row.tvl);
  }
  const peerMultiples = new Map<string, number>();
  for (const [category, ratios] of categoryRatios) {
    const shrunk = (ratios.length * median(ratios) + 3 * globalMedian) / (ratios.length + 3);
    peerMultiples.set(category, round4(shrunk));
  }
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
  const fdv = Math.round(Math.exp(predictLogMcap(fit.fitted, trainRow(protocol, asOf))));
  const sizePart = clamp((Math.log10(Math.max(protocol.tvl_usd, 1)) - 7) / 4, 0, 1);
  const growthPart = clamp((clamp(protocol.change_7d ?? 0, MODEL.growth_floor, MODEL.growth_cap) + 60) / 180, 0, 1);
  const maturityPart = clamp(Math.min(age ?? MODEL.unknown_age_days, MODEL.maturity_days) / MODEL.maturity_days, 0, 1);
  // STATED ASSUMPTION: age affects launch/farming likelihood only, never fitted market value.
  const likelihood = clamp(0.30 + 0.30 * sizePart + 0.20 * growthPart + 0.20 * maturityPart, 0.05, 0.95);
  return {
    implied: Math.max(1, Math.round(fdv * 0.075 * likelihood)),
    fdv,
    fittedMultiple: round4(fdv / protocol.tvl_usd),
    peerMultiple: fit.peerMultiples.get(protocol.category ?? '') ?? round4(fit.globalMedian),
    likelihood: round4(likelihood),
    sizePart: round4(sizePart),
    growthPart: round4(growthPart),
    maturityPart: round4(maturityPart),
    age,
  };
}

export function isPreToken(protocol: SnapshotProtocol): boolean {
  return protocol.mcap_usd === null && protocol.gecko_id === null && protocol.symbol === null;
}

export function isRankable(protocol: SnapshotProtocol): boolean {
  // Null-growth rows remain rankable: clipGrowth treats their growth as 0.
  return isPreToken(protocol) && protocol.tvl_usd > 0 && protocol.category !== 'CEX'
    && !VERSIONED.test(protocol.name) && !BRIDGE_FAMILY.has(protocol.category ?? '');
}

export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  void model;
  const fit = fitSnapshot(snapshot);
  const chosen = snapshot.protocols.filter(isRankable).slice(0, 4000);
  const scored = chosen.map((protocol) => ({ protocol, pricing: price(protocol, snapshot.as_of, fit) }));
  scored.sort((a, b) => b.pricing.implied - a.pricing.implied || a.protocol.slug.localeCompare(b.protocol.slug));
  let previous = Infinity;
  for (const score of scored) {
    if (score.pricing.implied >= previous) score.pricing.implied = Math.max(1, previous - 1);
    previous = score.pricing.implied;
  }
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

export function stepText(step: FarmStep): string {
  let text = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (text.length > 600) text = `${text.slice(0, 596)}...`;
  if (text.length < 20) text += " Check the protocol's own documentation before proceeding.";
  return text;
}

function chainOf(protocol: SnapshotProtocol): string {
  return protocol.chains[0] ?? 'its main chain';
}

function capitalFor(protocol: SnapshotProtocol): number {
  if (protocol.tvl_usd >= 5_000_000_000) return 250;
  if (protocol.tvl_usd >= 1_000_000_000) return 150;
  if (protocol.tvl_usd >= 100_000_000) return 100;
  return 50;
}

function gasFor(chain: string): { first: string; weekly: string } {
  const name = chain.toLowerCase();
  if (name.includes('ethereum')) return { first: '$5', weekly: '$5' };
  if (['base', 'arbitrum', 'optimism', 'zksync', 'linea', 'scroll', 'blast'].some((item) => name.includes(item))) return { first: '$0.30', weekly: '$0.50' };
  if (name.includes('polygon')) return { first: '$0.10', weekly: '$0.20' };
  if (name.includes('solana')) return { first: '$0.05', weekly: '$0.10' };
  if (name.includes('binance') || name.includes('bnb')) return { first: '$0.20', weekly: '$0.40' };
  if (['avalanche', 'fantom', 'sonic'].some((item) => name.includes(item))) return { first: '$0.50', weekly: '$1' };
  return { first: '$1', weekly: '$2' };
}

function actionFor(protocol: SnapshotProtocol, capital: number, chain: string): string {
  const category = (protocol.category ?? '').toLowerCase();
  const name = protocol.name;
  if (category.includes('lend') || category.includes('cdp') || category.includes('collateral')) return `Supply $${capital} of USDC to ${name} on ${chain}; understand liquidation and smart-contract risk first.`;
  if (category.includes('dex') || category.includes('yield') || category.includes('leveraged farm')) return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain}, sizing for impermanent-loss risk.`;
  if (category.includes('perpetual') || category.includes('derivative')) return `Deposit $${capital} of USDC as margin on ${name} and make one small, hedged trade.`;
  if (category.includes('prediction')) return `Fund ${name} with $${capital} and take one small position after reviewing its resolution rules.`;
  if (category.includes('curator') || category.includes('allocator')) return `Deposit $${capital} into a ${name} vault on ${chain} and review its strategy and withdrawal terms.`;
  if (category.includes('stable')) return `Mint or deposit $${capital} of the supported stable asset through ${name} on ${chain}.`;
  if (category.includes('rwa')) return `Acquire $${capital} of ${name}'s supported yield asset on ${chain}, subject to eligibility checks.`;
  if (category.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} after reading its claims terms.`;
  return `Connect to ${name} on ${chain} and make a $${capital} deposit or another documented core action supported by its app.`;
}

export function farmSteps(protocol: SnapshotProtocol, age: number | null): FarmStep[] {
  const capital = capitalFor(protocol);
  const chain = chainOf(protocol);
  const gas = gasFor(chain);
  const hold = age === null ? 30 : age < 180 ? 60 : age < 365 ? 45 : 30;
  return [
    { text: 'Use a dedicated wallet holding only farming funds; verify the official app and keep the seed phrase offline.', cost: 'under $3 of gas for wallet setup', time: '5 minutes' },
    { text: actionFor(protocol, capital, chain), cost: `$${capital} of capital and about ${gas.first} of gas on ${chain}`, time: '15 minutes to set up' },
    { text: 'Repeat one genuine core action each week that the protocol documents, such as a deposit, borrow, swap or vote.', cost: `about ${gas.weekly} of gas a week on ${chain}`, time: '10 minutes a week' },
    { text: `Hold the position for at least ${hold} days, monitor protocol risk, and never assume activity guarantees a reward.`, cost: `the $${capital} remains at risk in the position`, time: `${hold} days` },
    { text: "Before withdrawing, check the protocol's official points or rewards page; claim only from its published link and never pay a claim fee.", cost: 'nothing to check; never pay to claim', time: '10 minutes' },
    { text: 'Avoid unlimited approvals and blind signatures. Record wallet, dates and transactions so you can review or unwind the position.', cost: 'nothing but the activity log', time: '5 minutes' },
  ];
}

export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols.filter((protocol) => !isPreToken(protocol) && protocol.mcap_usd !== null && protocol.mcap_usd > 0 && protocol.category !== 'CEX')
    .sort((a, b) => b.mcap_usd! - a.mcap_usd! || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((protocol) => ({ slug: protocol.slug, name: protocol.name, category: protocol.category, chains: protocol.chains, tvl_usd: protocol.tvl_usd, mcap_usd: protocol.mcap_usd!, change_7d: protocol.change_7d }));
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
    .map((protocol) => ({ protocol, distance: Math.abs(Math.log(protocol.mcap_usd! / protocol.tvl_usd) - target), same: protocol.category === row.category }))
    .sort((a, b) => Number(b.same) - Number(a.same) || a.distance - b.distance || a.protocol.slug.localeCompare(b.protocol.slug))
    .slice(0, 3)
    .map(({ protocol }) => ({ slug: protocol.slug, name: protocol.name, mcap_usd: protocol.mcap_usd!, tvl_usd: protocol.tvl_usd, ratio: round4(protocol.mcap_usd! / protocol.tvl_usd) }));
}

export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const fit = fitSnapshot(snapshot);
  const live = liveRows(snapshot);
  const index = new Map(snapshot.protocols.map((protocol) => [protocol.slug, protocol]));
  const watchlist = new Set(snapshot.watchlist);
  const laneCounts = new Map<string, number>();
  const rows = board.map((row) => {
    const lane = laneOf(row.category);
    laneCounts.set(lane, (laneCounts.get(lane) ?? 0) + 1);
    const protocol = index.get(row.slug)!;
    const per1k = Math.max(1, Math.round((row.implied_value_usd * 1000) / capitalFor(protocol)));
    return {
      rank: row.rank, slug: row.slug, name: row.name, category: row.category, chains: row.chains,
      tvl_usd: row.tvl_usd, change_7d: row.change_7d, mcap_usd: row.mcap_usd, listed_at: row.listed_at,
      age_days: row.age_days, implied_value_usd: row.implied_value_usd, fdv_usd: row.model.fdv_usd,
      fitted_multiple: row.model.fitted_multiple, peer_multiple: row.model.peer_multiple,
      likelihood: row.model.likelihood, size_part: row.model.size_part, growth_part: row.model.growth_part,
      maturity_part: row.model.maturity_part, per_1k_usd: per1k, lane,
      comparables: comparablesFor(row, snapshot), farm_steps: row.farm_steps, watchlist: watchlist.has(row.slug),
    };
  });
  const lanes = [...laneCounts].map(([lane, count]) => ({ lane, rows: count })).sort((a, b) => b.rows - a.rows || a.lane.localeCompare(b.lane));
  return {
    board,
    radar: {
      as_of: snapshot.as_of, source: snapshot.source, floor_usd: snapshot.floor_usd, model,
      model_version: MODEL_VERSION, watchlist_size: snapshot.watchlist.length, board_size: board.length,
      early_size: board.filter((row) => !watchlist.has(row.slug)).length, live_size: live.length,
      census: CENSUS, rows, live, validation: fit.validation,
      fitted: { ...fit.fitted, globalMedianRatio: fit.globalMedian }, lanes,
    },
  };
}

export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new SnapshotError('snapshot.json is not JSON'); }
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) throw new SnapshotError('snapshot.json must be an object');
  const input = raw as Record<string, unknown>;
  if (typeof input.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(input.as_of)) throw new SnapshotError('as_of must be YYYY-MM-DD');
  if (typeof input.source !== 'string') throw new SnapshotError('source must be a string');
  if (typeof input.floor_usd !== 'number' || !Number.isSafeInteger(input.floor_usd) || input.floor_usd <= 0) throw new SnapshotError('floor_usd must be a positive safe integer');
  if (!Array.isArray(input.protocols)) throw new SnapshotError('protocols must be an array');
  if (!Array.isArray(input.watchlist) || !input.watchlist.every((slug) => typeof slug === 'string')) throw new SnapshotError('watchlist must be an array of strings');
  const protocols = input.protocols.map((value, index): SnapshotProtocol => {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new SnapshotError(`protocol ${index} must be an object`);
    const p = value as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) throw new SnapshotError(`protocol ${index} needs string slug/name and finite tvl_usd`);
    const numberOrNull = (field: unknown): number | null => typeof field === 'number' && Number.isFinite(field) ? field : null;
    const stringOrNull = (field: unknown): string | null => typeof field === 'string' ? field : null;
    return {
      slug: p.slug, name: p.name, category: stringOrNull(p.category),
      chains: Array.isArray(p.chains) ? p.chains.filter((chain): chain is string => typeof chain === 'string') : [],
      tvl_usd: p.tvl_usd, change_7d: numberOrNull(p.change_7d), mcap_usd: numberOrNull(p.mcap_usd),
      listed_at: stringOrNull(p.listed_at), gecko_id: stringOrNull(p.gecko_id), symbol: stringOrNull(p.symbol),
    };
  });
  return { as_of: input.as_of, source: input.source, floor_usd: input.floor_usd, protocols, watchlist: input.watchlist as string[] };
}

export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((row) => row.slug));
  for (const slug of snapshot.watchlist) if (!slugs.has(slug)) return `watchlist slug missing: ${slug}`;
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
