(function () {
  'use strict';

  const R = window.RADAR;
  const byId = (id) => document.getElementById(id);
  const escapeHtml = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
  const money = (value) => {
    const number = Number(value);
    if (!Number.isFinite(number)) return '—';
    const absolute = Math.abs(number);
    if (absolute >= 1e9) return '$' + (number / 1e9).toFixed(2).replace(/\.00$/, '') + 'B';
    if (absolute >= 1e6) return '$' + (number / 1e6).toFixed(2).replace(/\.00$/, '') + 'M';
    if (absolute >= 1e3) return '$' + (number / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
    return '$' + Math.round(number).toLocaleString('en-US');
  };
  const percent = (value) => value == null || !Number.isFinite(Number(value)) ? '—' : (value > 0 ? '+' : '') + Number(value).toFixed(1) + '%';
  const multiple = (value) => Number(value).toFixed(4) + '×';
  const fold = (value) => '×' + Number(value).toFixed(3);
  const state = { q: '', lane: '', category: '', sort: 'implied', watchlistOnly: false, selected: null };
  let returnFocus = null;
  let routing = false;

  function renderMeta() {
    byId('subtitle').textContent = R.board_size + ' rankable pre-token protocols · ' + R.watchlist_size + ' watchlist + ' + R.early_size + ' early · fitted from the sealed ' + R.as_of + ' snapshot.';
    byId('foot').textContent = R.model_version + ' · ' + R.source + ' · Deterministic, offline research estimates—not launch predictions, token prices or financial advice.';
  }

  function renderKpis() {
    const v = R.validation;
    const cards = [
      [String(R.board_size), 'Rankable census', R.watchlist_size + ' watchlist + ' + R.early_size + ' early'],
      ['n=' + R.fitted.n, 'Fitted value model', R.fitted.formula],
      [fold(v.loo), 'Leave-one-out error', 'Flat baseline ' + fold(v.looFlat)],
      [fold(v.wf50), 'Snapshot-order 50/50', 'Flat baseline ' + fold(v.wf50Flat)],
      [fold(v.wf75) + ' / ' + fold(v.wf5Median), 'Snapshot-order 75/25 / five-split', 'Flat ' + fold(v.wf75Flat) + ' / ' + fold(v.wf5MedianFlat)]
    ];
    byId('kpis').innerHTML = cards.map(([value, label, note]) =>
      '<article class="kpi"><strong class="kpi-value" title="' + escapeHtml(value) + '">' + escapeHtml(value) + '</strong><span class="kpi-label">' + escapeHtml(label) + '</span><small class="kpi-note">' + escapeHtml(note) + '</small></article>'
    ).join('');
  }

  function populateCategories() {
    const categories = [...new Set(R.rows.map((row) => row.category || 'Uncategorized'))].sort((a, b) => a.localeCompare(b));
    byId('category').innerHTML = '<option value="">All categories</option>' + categories.map((category) =>
      '<option value="' + escapeHtml(category) + '">' + escapeHtml(category) + '</option>'
    ).join('');
  }

  function compare(a, b) {
    let difference = 0;
    if (state.sort === 'tvl') difference = b.tvl_usd - a.tvl_usd;
    else if (state.sort === 'growth') difference = (b.change_7d ?? -Infinity) - (a.change_7d ?? -Infinity);
    else if (state.sort === 'age') difference = (b.age_days ?? -Infinity) - (a.age_days ?? -Infinity);
    else if (state.sort === 'fdv') difference = b.fdv_usd - a.fdv_usd;
    else difference = b.implied_value_usd - a.implied_value_usd;
    return difference || a.rank - b.rank || a.slug.localeCompare(b.slug);
  }

  function visibleRows() {
    const query = state.q.trim().toLowerCase();
    return R.rows.filter((row) =>
      (!query || (row.name + ' ' + row.slug).toLowerCase().includes(query)) &&
      (!state.lane || row.lane === state.lane) &&
      (!state.category || (row.category || 'Uncategorized') === state.category) &&
      (!state.watchlistOnly || row.watchlist)
    ).sort(compare);
  }

  function renderBoard() {
    const rows = visibleRows();
    byId('boardBody').innerHTML = rows.map((row) => {
      const growthClass = row.change_7d == null ? 'muted' : row.change_7d >= 0 ? 'positive' : 'negative';
      const chains = row.chains.join(', ') || 'Unknown';
      return '<tr data-slug="' + escapeHtml(row.slug) + '" tabindex="0" role="button" aria-label="Open ' + escapeHtml(row.name) + ' details"' + (row.watchlist ? ' class="watchlist"' : '') + '>' +
        '<td class="num rank">' + row.rank + '</td>' +
        '<td><div class="protocol"><button class="protocol-button" type="button"><span class="protocol-name">' + escapeHtml(row.name) + '</span>' + (row.watchlist ? '<span class="wl" title="Snapshot watchlist">W</span>' : '') + '<span class="protocol-slug">' + escapeHtml(row.slug) + '</span></button></div></td>' +
        '<td><span class="chip">' + escapeHtml(row.lane) + '</span></td>' +
        '<td title="' + escapeHtml(row.category || 'Uncategorized') + '">' + escapeHtml(row.category || 'Uncategorized') + '</td>' +
        '<td class="col-chains" title="' + escapeHtml(chains) + '">' + escapeHtml(chains) + '</td>' +
        '<td class="num">' + money(row.tvl_usd) + '</td>' +
        '<td class="num ' + growthClass + '">' + percent(row.change_7d) + '</td>' +
        '<td class="num">' + money(row.fdv_usd) + '</td>' +
        '<td class="num">' + (row.likelihood * 100).toFixed(1) + '%</td>' +
        '<td class="num implied" title="' + money(row.implied_value_usd) + '">' + money(row.implied_value_usd) + '</td>' +
        '<td class="num" title="' + money(row.per_1k_usd) + '">' + money(row.per_1k_usd) + '</td></tr>';
    }).join('');
    byId('resultCount').textContent = rows.length + ' of ' + R.board_size + ' rows';
    byId('empty').hidden = rows.length !== 0;
    byId('board').hidden = rows.length === 0;
  }

  function renderLive() {
    byId('live').innerHTML = '<div class="live-cards">' + R.live.map((row) =>
      '<article class="live-card"><div><h3>' + escapeHtml(row.name) + '</h3><p>' + escapeHtml(row.category || 'Uncategorized') + '</p></div>' +
      '<dl><div><dt>Market cap</dt><dd>' + money(row.mcap_usd) + '</dd></div><div><dt>TVL</dt><dd>' + money(row.tvl_usd) + '</dd></div><div><dt>7d</dt><dd class="' + (row.change_7d >= 0 ? 'positive' : 'negative') + '">' + percent(row.change_7d) + '</dd></div></dl></article>'
    ).join('') + '</div>';
  }

  function renderMethod() {
    const v = R.validation;
    const c = R.census;
    byId('methodText').innerHTML =
      '<div class="method-grid">' +
      '<article class="method-card"><h3>Fitted value</h3><p><code>' + escapeHtml(R.fitted.formula) + '</code></p><p>Ridge regression on ' + R.fitted.n + ' live-token protocols with positive market cap and TVL. Fixed penalties: TVL ' + R.fitted.ridgeLambda.tvl + ', growth ' + R.fitted.ridgeLambda.growth + '. Growth is clipped to −60%…+120%; missing growth is neutral. Age is not a value-regression term.</p></article>' +
      '<article class="method-card"><h3>Held-out checks</h3><p>LOO <strong>' + fold(v.loo) + '</strong> vs flat ' + fold(v.looFlat) + '; WF 50/50 <strong>' + fold(v.wf50) + '</strong> vs ' + fold(v.wf50Flat) + '; WF 75/25 <strong>' + fold(v.wf75) + '</strong> vs ' + fold(v.wf75Flat) + '; five-split median <strong>' + fold(v.wf5Median) + '</strong> vs ' + fold(v.wf5MedianFlat) + '.</p><p>Errors are exponentiated upper-middle median absolute log errors. Flat uses each training fold’s median market-cap/TVL ratio.</p></article>' +
      '<article class="method-card"><h3>Stated likelihood assumption</h3><p>Likelihood = 0.30 + 0.30 × size + 0.20 × growth + 0.20 × maturity, bounded at 0.05–0.95. It is an assumption, not a fitted launch probability. Age affects this likelihood only—never fitted value.</p><p>Implied value = fitted FDV × 7.5% assumed airdrop share × likelihood.</p></article></div>' +
      '<p class="footnote">Census footnote: ' + c.total + ' total = ' + c.withMcap + ' with mcap (' + c.fittable + ' fittable; ' + c.nonPositiveMcap + ' with mcap at or below zero) + ' + c.noToken + ' no token + ' + c.partialToken + ' partial-token fields. Board ' + c.board + ' = ' + c.watchlist + ' watchlist + ' + c.early + ' early. A further ' + c.otherPreToken + ' pre-token rows comprise ' + c.bridgeFamily + ' bridge-family + ' + c.cex + ' CEX + ' + c.versioned + ' versioned names. Live-token protocols are separate market references and are never ranked.</p>';
  }

  function openDetails(slug, updateHash) {
    const row = R.rows.find((item) => item.slug === slug);
    if (!row) return;
    const dialog = byId('dialog');
    if (state.selected !== slug) returnFocus = document.activeElement;
    state.selected = slug;
    dialog.innerHTML = '<div class="dialog-head"><div><p class="eyebrow">Rank #' + row.rank + ' · ' + escapeHtml(row.lane) + '</p><h2>' + escapeHtml(row.name) + '</h2><p class="detail-note">' + escapeHtml(row.slug) + ' · ' + escapeHtml(row.category || 'Uncategorized') + ' · ' + escapeHtml(row.chains.join(', ') || 'Unknown chain') + '</p></div><button class="dialog-close" type="button" aria-label="Close details">×</button></div>' +
      '<div class="dialog-body"><section><h3>Valuation snapshot</h3><dl class="detail-stats">' +
      [['TVL', money(row.tvl_usd)], ['7d TVL change', percent(row.change_7d)], ['Age', row.age_days == null ? 'Unknown' : row.age_days.toLocaleString('en-US') + ' days'], ['Fitted FDV', money(row.fdv_usd)], ['Fitted mcap/TVL', multiple(row.fitted_multiple)], ['Category peer median', multiple(row.peer_multiple)], ['Implied value', money(row.implied_value_usd)], ['Assumed likelihood', (row.likelihood * 100).toFixed(1) + '%'], ['Per $1k', money(row.per_1k_usd)]].map(([label, value]) => '<div><dt>' + label + '</dt><dd>' + escapeHtml(value) + '</dd></div>').join('') + '</dl></section>' +
      '<section><h3>Likelihood components</h3><p class="detail-note">Size ' + (row.size_part * 100).toFixed(1) + '% · growth ' + (row.growth_part * 100).toFixed(1) + '% · maturity ' + (row.maturity_part * 100).toFixed(1) + '%. These are stated assumptions; age never enters the value fit.</p></section>' +
      '<section><h3>Live-token comparables</h3><table class="comparables"><thead><tr><th>Protocol</th><th class="num">Market cap</th><th class="num">TVL</th><th class="num">mcap/TVL</th></tr></thead><tbody>' + row.comparables.map((peer) => '<tr><td>' + escapeHtml(peer.name) + '</td><td class="num">' + money(peer.mcap_usd) + '</td><td class="num">' + money(peer.tvl_usd) + '</td><td class="num">' + multiple(peer.ratio) + '</td></tr>').join('') + '</tbody></table></section>' +
      '<section><h3>Farm plan</h3><ol class="steps">' + row.farm_steps.map((step) => '<li>' + escapeHtml(step) + '</li>').join('') + '</ol><p class="detail-note">A token or reward is not guaranteed. Verify official documentation, contracts, eligibility and risks before committing funds.</p></section></div>';
    dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
    if (!dialog.open) dialog.showModal();
    if (updateHash !== false && location.hash !== '#protocol=' + encodeURIComponent(slug)) {
      routing = true;
      location.hash = 'protocol=' + encodeURIComponent(slug);
      routing = false;
    }
  }

  function closeDetails() {
    state.selected = null;
    if (returnFocus && returnFocus.isConnected) returnFocus.focus();
    returnFocus = null;
  }

  function readHash() {
    if (routing) return;
    const hash = location.hash.slice(1);
    const protocol = hash.match(/(?:^|&)protocol=([^&]+)/);
    const category = hash.match(/(?:^|&)category=([^&]+)/);
    if (category) {
      const value = decodeURIComponent(category[1]);
      if ([...byId('category').options].some((option) => option.value === value)) {
        state.category = value;
        byId('category').value = value;
        renderBoard();
      }
    }
    if (protocol) openDetails(decodeURIComponent(protocol[1]), false);
    else if (byId('dialog').open) byId('dialog').close();
  }

  function bind() {
    ['q', 'lane', 'category', 'sort', 'watchlistOnly'].forEach((id) => {
      byId(id).addEventListener(id === 'q' ? 'input' : 'change', () => {
        state[id] = id === 'watchlistOnly' ? byId(id).checked : byId(id).value;
        renderBoard();
      });
    });
    byId('boardBody').addEventListener('click', (event) => {
      const row = event.target.closest('tr[data-slug]');
      if (row) openDetails(row.dataset.slug, true);
    });
    byId('boardBody').addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const row = event.target.closest('tr[data-slug]');
      if (row) { event.preventDefault(); openDetails(row.dataset.slug, true); }
    });
    const dialog = byId('dialog');
    dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => {
      closeDetails();
      if (location.hash.includes('protocol=')) history.replaceState(null, '', location.pathname + location.search);
    });
    window.addEventListener('hashchange', readHash);
  }

  renderMeta();
  renderKpis();
  populateCategories();
  renderBoard();
  renderLive();
  renderMethod();
  bind();
  readHash();
  byId('app').setAttribute('aria-busy', 'false');
})();
