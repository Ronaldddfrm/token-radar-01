import { readFileSync, writeFileSync } from 'node:fs';

const input = '/home/hatch/workspace/makefun/token-radar-01-kit/input/snapshot.json';
const snapshot = JSON.parse(readFileSync(input, 'utf8'));
const protocols = snapshot.protocols;
const isLive = (protocol) => protocol.gecko_id !== null || protocol.symbol !== null;
const live = protocols.filter(isLive);
const preToken = protocols.filter((protocol) => !isLive(protocol));
const valuedLive = live.filter((protocol) => protocol.mcap_usd > 0 && protocol.tvl_usd > 0);
const categoryOf = (protocol) => protocol.category ?? '(uncategorized)';
const sorted = (values) => [...values].sort((a, b) => a - b);
const quantile = (values, q) => {
  const ordered = sorted(values);
  if (!ordered.length) return null;
  const position = (ordered.length - 1) * q;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  return ordered[lower] + (ordered[upper] - ordered[lower]) * (position - lower);
};
const median = (values) => quantile(values, 0.5);
const number = (value, digits = 2) => value === null ? 'n/a' : Number(value).toLocaleString('en-US', {
  maximumFractionDigits: digits,
  minimumFractionDigits: digits,
});
const money = (value) => value === null ? 'n/a' : `$${Math.round(value).toLocaleString('en-US')}`;
const stats = (values) => ({
  n: values.length,
  min: Math.min(...values),
  p10: quantile(values, 0.1),
  median: median(values),
  p90: quantile(values, 0.9),
  max: Math.max(...values),
  mean: values.reduce((sum, value) => sum + value, 0) / values.length,
});
const distribution = (label, values, formatter = number) => {
  const summary = stats(values);
  return `| ${label} | ${summary.n} | ${formatter(summary.min)} | ${formatter(summary.p10)} | ${formatter(summary.median)} | ${formatter(summary.p90)} | ${formatter(summary.max)} | ${formatter(summary.mean)} |`;
};
const countBy = (rows, keyOf) => {
  const counts = new Map();
  for (const row of rows) {
    const key = keyOf(row);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
};
const categoryCounts = countBy(protocols, categoryOf);
const categoryPreCounts = countBy(preToken, categoryOf);
const categoryLiveCounts = countBy(live, categoryOf);
const chainCounts = countBy(protocols.flatMap((protocol) => protocol.chains), (chain) => chain);
const dated = protocols.filter((protocol) => protocol.listed_at !== null).map((protocol) => protocol.listed_at).sort();
const lines = [];
lines.push('# Token Radar r3 — snapshot measurements');
lines.push('');
lines.push(`Source: \`${input}\``);
lines.push(`Snapshot: \`as_of=${snapshot.as_of}\`, \`floor_usd=${money(snapshot.floor_usd)}\`.`);
lines.push('');
lines.push('## Coverage');
lines.push('');
lines.push(`- Total protocols: **${protocols.length}**.`);
lines.push(`- Live-token records (CoinGecko id or symbol present): **${live.length}**.`);
lines.push(`- Pre-token records (both token identifiers null): **${preToken.length}**.`);
lines.push(`- Live-token records with positive mcap and TVL (model-fit eligible): **${valuedLive.length}**.`);
lines.push(`- Live-token records missing positive mcap or TVL: **${live.length - valuedLive.length}**.`);
lines.push(`- Watchlist: **${snapshot.watchlist.length}** slugs; all present: **${snapshot.watchlist.every((slug) => protocols.some((protocol) => protocol.slug === slug))}**.`);
lines.push(`- Dated records: **${dated.length}**; missing \`listed_at\`: **${protocols.length - dated.length}**; range: **${dated[0]} to ${dated.at(-1)}**.`);
lines.push('');
lines.push('## Categories');
lines.push('');
lines.push('| Category | Total | Pre-token | Live-token | Fit n | Median mcap/TVL | Ratio p10 | Ratio p90 |');
lines.push('|---|---:|---:|---:|---:|---:|---:|---:|');
for (const category of [...categoryCounts.keys()].sort((a, b) => a.localeCompare(b))) {
  const ratios = valuedLive.filter((protocol) => categoryOf(protocol) === category).map((protocol) => protocol.mcap_usd / protocol.tvl_usd);
  lines.push(`| ${category} | ${categoryCounts.get(category)} | ${categoryPreCounts.get(category) ?? 0} | ${categoryLiveCounts.get(category)} | ${ratios.length} | ${number(median(ratios), 4)} | ${number(quantile(ratios, 0.1), 4)} | ${number(quantile(ratios, 0.9), 4)} |`);
}
const globalRatios = valuedLive.map((protocol) => protocol.mcap_usd / protocol.tvl_usd);
lines.push(`| **All live-token** | **${protocols.length}** | **${preToken.length}** | **${live.length}** | **${globalRatios.length}** | **${number(median(globalRatios), 4)}** | **${number(quantile(globalRatios, 0.1), 4)}** | **${number(quantile(globalRatios, 0.9), 4)}** |`);
lines.push('');
lines.push('## Chains');
lines.push('');
lines.push(`There are **${chainCounts.size}** distinct chain names across **${[...chainCounts.values()].reduce((sum, count) => sum + count, 0)}** protocol-chain memberships. Counts include multi-chain protocols once per chain.`);
lines.push('');
lines.push('| Chain | Protocols | Chain | Protocols |');
lines.push('|---|---:|---|---:|');
const chains = [...chainCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
for (let index = 0; index < chains.length; index += 2) {
  const left = chains[index];
  const right = chains[index + 1];
  lines.push(`| ${left[0]} | ${left[1]} | ${right?.[0] ?? ''} | ${right?.[1] ?? ''} |`);
}
lines.push('');
lines.push('## TVL distribution');
lines.push('');
lines.push('| Set | n | Min | p10 | Median | p90 | Max | Mean |');
lines.push('|---|---:|---:|---:|---:|---:|---:|---:|');
lines.push(distribution('All', protocols.map((protocol) => protocol.tvl_usd), money));
lines.push(distribution('Pre-token', preToken.map((protocol) => protocol.tvl_usd), money));
lines.push(distribution('Live-token', live.map((protocol) => protocol.tvl_usd), money));
lines.push(distribution('Watchlist', protocols.filter((protocol) => snapshot.watchlist.includes(protocol.slug)).map((protocol) => protocol.tvl_usd), money));
lines.push('');
lines.push('## Seven-day TVL growth (percent)');
lines.push('');
lines.push('| Set | n | Min | p10 | Median | p90 | Max | Mean |');
lines.push('|---|---:|---:|---:|---:|---:|---:|---:|');
for (const [label, rows] of [['All', protocols], ['Pre-token', preToken], ['Live-token', live], ['Watchlist', protocols.filter((protocol) => snapshot.watchlist.includes(protocol.slug))]]) {
  const growth = rows.filter((protocol) => protocol.change_7d !== null).map((protocol) => protocol.change_7d);
  lines.push(distribution(`${label} (${rows.length - growth.length} null)`, growth, (value) => number(value, 2)));
}
lines.push('');
lines.push('## Watchlist slugs');
lines.push('');
snapshot.watchlist.forEach((slug, index) => lines.push(`${index + 1}. \`${slug}\``));
lines.push('');
lines.push('## Design inputs');
lines.push('');
lines.push('- Fit only on live-token rows with positive mcap and TVL; keep live-token records separate from the pre-token board.');
lines.push('- Use natural-log mcap as the target and natural-log TVL as the scale term; use listing age relative to the snapshot date and winsorized/missing-aware 7d growth as additional terms.');
lines.push('- Estimate category effects from fit-eligible live-token rows and shrink sparse categories toward the global fit. The category table above exposes sample sizes and raw ratio dispersion.');
lines.push('- Treat the global median mcap/TVL above as the flat-multiple baseline. Evaluate both chronological train/test splits and leave-one-out predictions using median absolute log-error converted to an x-fold ratio with `exp(error)`.');
lines.push('- Growth has extreme positive outliers and nulls, so a robust transform and explicit missing-growth handling are required; do not use raw growth linearly.');
lines.push('- `listed_at` is protocol tracking age, not token age; missing dates require an explicit fallback.');
lines.push('');
const output = `${lines.join('\n')}\n`;
if (process.argv[2]) writeFileSync(process.argv[2], output);
process.stdout.write(output);
