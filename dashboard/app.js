(function () {
'use strict';
const R = window.RADAR;
const $ = function (id) { return document.getElementById(id); };
const esc = function (value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, function (character) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character];
  });
};
const fmtMoney = function (number) {
  if (!Number.isFinite(number)) return '—';
  const absolute = Math.abs(number);
  if (absolute >= 1e9) return '$' + (number / 1e9).toFixed(2).replace(/\.00$/, '') + 'B';
  if (absolute >= 1e6) return '$' + (number / 1e6).toFixed(2).replace(/\.00$/, '') + 'M';
  if (absolute >= 1e3) return '$' + (number / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
  return '$' + Math.round(number).toLocaleString('en-US');
};
const fmtPct = function (number) {
  return Number.isFinite(number) ? (number > 0 ? '+' : '') + number.toFixed(1) + '%' : '—';
};
const fmtX = function (number) { return 'x' + Number(number).toFixed(3); };
const state = { q: '', lane: 'All', category: 'All', watchlistOnly: false, sort: 'implied', selected: null };
let bound = false;

function renderMeta() {
  $('subtitle').textContent = 'Snapshot ' + R.as_of + ' · ' + R.source + ' · ' + R.board_size + ' pre-token protocols ranked by fitted value';
  $('foot').textContent = R.model_version + ' · Deterministic build: two runs produce identical output. Estimates are research signals, not token prices or financial advice.';
}

function renderKpis() {
  const walk = R.validation.walkForward;
  const peers = R.rows.map(function (row) { return row.peer_multiple; }).sort(function (a, b) { return a - b; });
  const peerMedian = peers.length ? peers[Math.floor(peers.length / 2)] : 0;
  const secondWalk = walk[1] ? ' · 75/25 ' + fmtX(walk[1].modelX) + ' vs ' + fmtX(walk[1].flatX) : '';
  $('kpis').innerHTML = [
    '<article class="kpi"><strong class="kpi-value">' + fmtX(walk[0].modelX) + '</strong><span class="kpi-label">Walk-forward error</span><small class="kpi-note">50/50 flat baseline ' + fmtX(walk[0].flatX) + esc(secondWalk) + '</small></article>',
    '<article class="kpi"><strong class="kpi-value">' + fmtX(R.validation.looModelX) + '</strong><span class="kpi-label">Leave-one-out error</span><small class="kpi-note">Flat baseline ' + fmtX(R.validation.looFlatX) + ' · lower is better</small></article>',
    '<article class="kpi"><strong class="kpi-value">' + R.rows.length + ' rows</strong><span class="kpi-label">Board coverage</span><small class="kpi-note">' + R.watchlist_size + ' watchlist + ' + R.early_size + ' early = ' + R.rows.length + ' rows · 86 rankable bridge / liquid-staking protocols excluded under the same watchlist rule</small></article>',
    '<article class="kpi"><strong class="kpi-value">n=' + R.fitted.n + '</strong><span class="kpi-label">Fitted model</span><small class="kpi-note">Median peer multiple ' + peerMedian.toFixed(2) + '×<br>' + esc(R.fitted.formula) + '</small></article>'
  ].join('');
}

function fillCategories() {
  const categories = Array.from(new Set(R.rows.map(function (row) { return row.category || 'Uncategorized'; }))).sort();
  $('category').innerHTML = '<option value="All">All categories</option>' + categories.map(function (category) {
    return '<option value="' + esc(category) + '">' + esc(category) + '</option>';
  }).join('');
}

function compareRows(a, b) {
  let difference = 0;
  if (state.sort === 'tvl') difference = b.tvl_usd - a.tvl_usd;
  else if (state.sort === 'growth') difference = (b.change_7d == null ? -Infinity : b.change_7d) - (a.change_7d == null ? -Infinity : a.change_7d);
  else if (state.sort === 'age') difference = (a.age_days == null ? Infinity : a.age_days) - (b.age_days == null ? Infinity : b.age_days);
  else if (state.sort === 'fdv') difference = b.fdv_usd - a.fdv_usd;
  else if (state.sort === 'likelihood') difference = b.likelihood - a.likelihood;
  else if (state.sort === 'per1k') difference = b.per_1k_usd - a.per_1k_usd;
  else if (state.sort === 'rank') difference = a.rank - b.rank;
  else difference = b.implied_value_usd - a.implied_value_usd;
  return difference || a.rank - b.rank || a.slug.localeCompare(b.slug);
}

function renderBoard() {
  const query = state.q.trim().toLowerCase();
  const filtered = R.rows.filter(function (row) {
    return (!query || (row.name + ' ' + row.slug).toLowerCase().includes(query)) &&
      (state.lane === 'All' || row.lane === state.lane) &&
      (state.category === 'All' || (row.category || 'Uncategorized') === state.category) &&
      (!state.watchlistOnly || row.watchlist);
  }).sort(compareRows);
  const laneOrder = R.lanes.map(function (lane) { return lane.lane; });
  const groups = new Map();
  filtered.forEach(function (row) {
    if (!groups.has(row.lane)) groups.set(row.lane, []);
    groups.get(row.lane).push(row);
  });
  const orderedLanes = Array.from(groups.keys()).sort(function (a, b) {
    const ai = laneOrder.indexOf(a), bi = laneOrder.indexOf(b);
    return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi) || a.localeCompare(b);
  });
  let html = '';
  orderedLanes.forEach(function (lane) {
    const rows = groups.get(lane);
    html += '<tr class="lane-row"><td colspan="11"><span class="chip">' + esc(lane) + '</span> <span class="muted">' + rows.length + ' protocols</span></td></tr>';
    rows.forEach(function (row) {
      const growthClass = row.change_7d == null ? 'muted' : row.change_7d >= 0 ? 'positive' : 'negative';
      html += '<tr data-slug="' + esc(row.slug) + '"' + (row.watchlist ? ' class="watchlist"' : '') + ' tabindex="0">' +
        '<td class="rank">' + row.rank + '</td>' +
        '<td><a class="protocol" href="#protocol=' + encodeURIComponent(row.slug) + '">' + (row.watchlist ? '<span class="wl" title="Watchlist protocol">W</span>' : '') + '<span><span class="protocol-name">' + esc(row.name) + '</span><span class="protocol-slug">' + esc(row.slug) + '</span></span></a></td>' +
        '<td><span class="chip">' + esc(row.lane) + '</span></td><td>' + esc(row.category || 'Uncategorized') + '</td>' +
        '<td class="muted">' + esc(row.chains.slice(0, 2).join(', ') || '—') + '</td>' +
        '<td class="num">' + fmtMoney(row.tvl_usd) + '</td><td class="num ' + growthClass + '">' + fmtPct(row.change_7d) + '</td>' +
        '<td class="num">' + fmtMoney(row.fdv_usd) + '</td><td class="num">' + row.likelihood.toFixed(2) + '</td>' +
        '<td class="num implied">' + fmtMoney(row.implied_value_usd) + '</td><td class="num">' + fmtMoney(row.per_1k_usd) + '</td></tr>';
    });
  });
  $('boardBody').innerHTML = html;
  $('resultCount').textContent = filtered.length + ' of ' + R.rows.length + ' protocols';
  $('empty').hidden = filtered.length > 0;
  $('board').querySelectorAll('th[data-sort]').forEach(function (heading) {
    heading.classList.toggle('num', ['tvl', 'growth', 'fdv', 'likelihood', 'implied', 'per1k'].includes(heading.dataset.sort));
    if (heading.dataset.sort === state.sort || (state.sort === 'implied' && heading.dataset.sort === 'rank')) heading.setAttribute('aria-sort', state.sort === 'age' || heading.dataset.sort === 'rank' ? 'ascending' : 'descending');
    else heading.removeAttribute('aria-sort');
  });
  if (!bound) bindEvents();
}

function renderLive() {
  $('live').innerHTML = '<table><thead><tr><th>Protocol</th><th>Category</th><th class="num">TVL</th><th class="num">Market cap</th><th class="num">7d</th></tr></thead><tbody>' + R.live.map(function (row) {
    return '<tr><td>' + esc(row.name) + '</td><td>' + esc(row.category || 'Uncategorized') + '</td><td class="num">' + fmtMoney(row.tvl_usd) + '</td><td class="num">' + fmtMoney(row.mcap_usd) + '</td><td class="num ' + (row.change_7d >= 0 ? 'positive' : 'negative') + '">' + fmtPct(row.change_7d) + '</td></tr>';
  }).join('') + '</tbody></table>';
}

function readHash() {
  const protocol = location.hash.match(/(?:^#|&)protocol=([^&]+)/);
  const category = location.hash.match(/(?:^#|&)category=([^&]+)/);
  if (category) {
    state.category = decodeURIComponent(category[1]);
    $('category').value = state.category;
    renderBoard();
  }
  if (protocol) {
    state.selected = decodeURIComponent(protocol[1]);
    openDetail(state.selected);
  } else if (state.selected) {
    state.selected = null;
    if ($('dialog').open) $('dialog').close();
  }
}

function bindEvents() {
  bound = true;
  $('q').addEventListener('input', function () { state.q = this.value; renderBoard(); });
  $('lane').addEventListener('change', function () { state.lane = this.value || 'All'; renderBoard(); });
  $('category').addEventListener('change', function () { state.category = this.value || 'All'; renderBoard(); });
  $('watchlistOnly').addEventListener('change', function () { state.watchlistOnly = this.checked; renderBoard(); });
  $('sort').addEventListener('change', function () { state.sort = this.value; renderBoard(); });
  document.querySelectorAll('#board th[data-sort]').forEach(function (heading) {
    heading.querySelector('button').addEventListener('click', function () {
      if (['protocol', 'lane', 'category', 'chains'].includes(heading.dataset.sort)) return;
      state.sort = heading.dataset.sort;
      $('sort').value = ['implied', 'tvl', 'growth', 'age', 'fdv'].includes(state.sort) ? state.sort : 'implied';
      renderBoard();
    });
  });
  $('boardBody').addEventListener('click', function (event) {
    const row = event.target.closest('tr[data-slug]');
    if (row && !event.target.closest('a')) location.hash = '#protocol=' + encodeURIComponent(row.dataset.slug);
  });
  $('boardBody').addEventListener('keydown', function (event) {
    const row = event.target.closest('tr[data-slug]');
    if (row && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); location.hash = '#protocol=' + encodeURIComponent(row.dataset.slug); }
  });
  window.addEventListener('keydown', function (event) { if (event.key === 'Escape' && $('dialog').open) $('dialog').close(); });
  window.addEventListener('hashchange', function () { readHash(); renderBoard(); });
}
function openDetail(slug) {
  const row = R.rows.find(function (candidate) { return candidate.slug === slug; });
  const dialog = $('dialog');
  if (!row) { if (dialog.open) dialog.close(); return; }
  const definition = function (label, value, className) {
    return '<dt>' + esc(label) + '</dt><dd' + (className ? ' class="' + className + '"' : '') + '>' + value + '</dd>';
  };
  const steps = row.farm_steps.map(function (step) {
    const costAt = step.indexOf(' Cost: ');
    const timeAt = step.lastIndexOf(' Time: ');
    const action = costAt >= 0 ? step.slice(0, costAt) : step;
    const cost = costAt >= 0 ? step.slice(costAt + 7, timeAt > costAt ? timeAt : undefined) : '';
    const time = timeAt >= 0 ? step.slice(timeAt + 7).replace(/\.$/, '') : '';
    return '<li>' + esc(action) + (cost || time ? '<span class="step-meta">' + esc(cost) + (cost && time ? ' · ' : '') + esc(time) + '</span>' : '') + '</li>';
  }).join('');
  const comparables = row.comparables.map(function (peer) {
    return '<tr><td>' + esc(peer.name) + '</td><td class="num">' + fmtMoney(peer.mcap_usd) + '</td><td class="num">' + fmtMoney(peer.tvl_usd) + '</td><td class="num">' + peer.ratio.toFixed(4) + '</td></tr>';
  }).join('');
  dialog.innerHTML = '<div class="detail-head"><div><h3>' + (row.watchlist ? '<span class="wl" title="Watchlist protocol">W</span> ' : '') + esc(row.name) + '</h3><p>' + esc(row.slug) + ' · fitted pre-token estimate</p></div><button class="close" type="button" data-close>Close</button></div>' +
    '<div class="detail-value">' + fmtMoney(row.implied_value_usd) + '</div>' +
    '<dl>' + definition('Rank', '#' + row.rank + ' of ' + R.rows.length) + definition('Lane', esc(row.lane)) + definition('Category', esc(row.category || 'Uncategorized')) + definition('Chains', esc(row.chains.join(', ') || 'Unknown')) + definition('TVL', fmtMoney(row.tvl_usd)) + definition('7d growth', fmtPct(row.change_7d), row.change_7d >= 0 ? 'positive' : 'negative') + definition('Age', row.age_days == null ? 'unknown' : row.age_days + ' days') + definition('Predicted FDV', fmtMoney(row.fdv_usd)) + definition('Fitted multiple', row.fitted_multiple.toFixed(4)) + definition('Peer median multiple', row.peer_multiple.toFixed(4)) + definition('Likelihood', row.likelihood.toFixed(2)) + definition('Likelihood · size', row.size_part.toFixed(2)) + definition('Likelihood · growth', row.growth_part.toFixed(2)) + definition('Likelihood · maturity', row.maturity_part.toFixed(2)) + definition('Implied value', '<strong>' + fmtMoney(row.implied_value_usd) + '</strong>') + definition('Per $1k farmed', fmtMoney(row.per_1k_usd) + ' <span class="muted">model ratio, not a payout</span>') + '</dl>' +
    '<section class="detail-section"><h4>Farm plan</h4><ol class="steps">' + steps + '</ol></section>' +
    '<section class="detail-section"><h4>Nearest live-token comparables</h4><table class="comparables"><thead><tr><th>Protocol</th><th class="num">Market cap</th><th class="num">TVL</th><th class="num">mcap/TVL</th></tr></thead><tbody>' + comparables + '</tbody></table></section>' +
    '<p class="detail-note">Model estimates only; likelihood is assumed, not fitted. No airdrop is guaranteed.</p>';
  dialog.querySelector('[data-close]').addEventListener('click', function () { dialog.close(); });
  dialog.onclick = function (event) { if (event.target === dialog) dialog.close(); };
  dialog.onclose = function () {
    if (state.selected) {
      state.selected = null;
      if (location.hash.includes('protocol=')) history.replaceState(null, '', location.pathname + location.search);
    }
  };
  if (!dialog.open) dialog.showModal();
}

function renderMethod() {
  const walk = R.validation.walkForward;
  $('methodText').innerHTML = [
    '<p><strong>Value model (fitted):</strong> <code>' + esc(R.fitted.formula) + '</code>. Fitted on 128 live-token protocols by ridge regression on log market cap against log TVL only; lambda tuned by inner leave-one-out over [3,10,30,100] (chosen lambda 3 on the full snapshot); no age, growth or category terms in the fit &mdash; growth and age still enter only through the stated-assumption likelihood.</p>',
    '<p><strong>Held-out validation:</strong> walk-forward splits by listing date give a median error of ' + fmtX(walk[0].modelX) + ' (flat multiple baseline ' + fmtX(walk[0].flatX) + ') on the 50/50 split and ' + fmtX(walk[1].modelX) + ' (flat ' + fmtX(walk[1].flatX) + ') on the 75/25 split; leave-one-out gives ' + fmtX(R.validation.looModelX) + ' (flat ' + fmtX(R.validation.looFlatX) + '). The flat baseline is a single global median market-cap/TVL. Errors are median absolute log-errors, shown as x-fold errors.</p>',
    '<p><strong>Likelihood is a STATED ASSUMPTION, not fitted:</strong> likelihood = 0.30 + 0.30 × size + 0.20 × growth + 0.20 × maturity, clamped to 0.05–0.95. Size uses normalized log TVL, growth uses clamped 7-day change, and maturity uses listing age capped at three years. Implied value = predicted FDV × 7.5% airdrop share × likelihood.</p>',
    '<p><strong>Note on counts:</strong> an older design note cites 262 live-token protocols, but this snapshot yields ' + R.fitted.n + ' fittable ones; the entry uses the snapshot’s own ' + R.fitted.n + ' and says so.</p>',
    '<p><strong>Board:</strong> ' + R.watchlist_size + ' watchlist + ' + R.early_size + ' early = ' + R.rows.length + ' rows, ranked by implied value, strictly decreasing. 86 rankable protocols in bridge / liquid-staking categories (Bridge, Canonical Bridge, Liquid Staking, Liquid Restaking and Restaked BTC) are excluded under the same rule as the watchlist: wrappers, bridges and staked derivatives, not first-token launches. Live-token protocols are shown separately and never ranked.</p>'
  ].join('');
}

function init() {
  renderMeta();
  fillCategories();
  renderKpis();
  renderBoard();
  renderLive();
  renderMethod();
  readHash();
  $('app').setAttribute('aria-busy', 'false');
}
init();
})();
