(function () {
  'use strict';

  const data = window.RADAR;
  const element = (id) => document.getElementById(id);
  const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
  const money = (value) => {
    const amount = Number(value);
    if (!Number.isFinite(amount)) return '—';
    const magnitude = Math.abs(amount);
    if (magnitude >= 1e9) return '$' + (amount / 1e9).toFixed(2).replace(/\.00$/, '') + 'B';
    if (magnitude >= 1e6) return '$' + (amount / 1e6).toFixed(2).replace(/\.00$/, '') + 'M';
    if (magnitude >= 1e3) return '$' + (amount / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
    return '$' + Math.round(amount).toLocaleString('en-US');
  };
  const percent = (value) => value == null || !Number.isFinite(Number(value)) ? '—' : (value > 0 ? '+' : '') + Number(value).toFixed(1) + '%';
  const ratio = (value) => Number(value).toFixed(4) + '×';
  const errorFactor = (value) => '×' + Number(value).toFixed(3);
  const state = { q: '', lane: '', category: '', sort: 'implied', watchlistOnly: false, selected: null };
  let focusBeforeDialog = null;
  let writingHash = false;

  function renderMeta() {
    element('subtitle').textContent = data.board_size + ' rankable pre-token protocols · ' + data.watchlist_size + ' watchlist + ' + data.early_size + ' early · fitted from the sealed ' + data.as_of + ' snapshot.';
    element('foot').textContent = data.model_version + ' · ' + data.source + ' · Deterministic, offline research estimates—not launch predictions, token prices or financial advice.';
  }

  function renderKpis() {
    const validation = data.validation;
    const cards = [
      [String(data.board_size), 'Rankable census', data.watchlist_size + ' watchlist + ' + data.early_size + ' early'],
      ['n=' + data.fitted.n, 'Fitted value model', data.fitted.formula],
      [errorFactor(validation.loo), 'Leave-one-out error', 'Flat baseline ' + errorFactor(validation.looFlat)],
      [errorFactor(validation.wf50), 'Snapshot-order 50/50', 'Flat baseline ' + errorFactor(validation.wf50Flat)],
      [errorFactor(validation.wf75) + ' / ' + errorFactor(validation.wf5Median), 'Snapshot-order 75/25 / five-split', 'Flat ' + errorFactor(validation.wf75Flat) + ' / ' + errorFactor(validation.wf5MedianFlat)]
    ];
    element('kpis').innerHTML = cards.map(([value, label, note]) =>
      '<article class="kpi"><strong class="kpi-value" title="' + esc(value) + '">' + esc(value) + '</strong><span class="kpi-label">' + esc(label) + '</span><small class="kpi-note">' + esc(note) + '</small></article>'
    ).join('');
  }

  function populateCategories() {
    const categories = [...new Set(data.rows.map((row) => row.category || 'Uncategorized'))].sort((left, right) => left.localeCompare(right));
    element('category').innerHTML = '<option value="">All categories</option>' + categories.map((category) =>
      '<option value="' + esc(category) + '">' + esc(category) + '</option>'
    ).join('');
  }

  function compareRows(left, right) {
    let difference = 0;
    if (state.sort === 'tvl') difference = right.tvl_usd - left.tvl_usd;
    else if (state.sort === 'growth') difference = (right.change_7d ?? -Infinity) - (left.change_7d ?? -Infinity);
    else if (state.sort === 'age') difference = (right.age_days ?? -Infinity) - (left.age_days ?? -Infinity);
    else if (state.sort === 'fdv') difference = right.fdv_usd - left.fdv_usd;
    else difference = right.implied_value_usd - left.implied_value_usd;
    return difference || left.rank - right.rank || left.slug.localeCompare(right.slug);
  }

  function matchingRows() {
    const query = state.q.trim().toLowerCase();
    return data.rows.filter((row) =>
      (!query || (row.name + ' ' + row.slug).toLowerCase().includes(query)) &&
      (!state.lane || row.lane === state.lane) &&
      (!state.category || (row.category || 'Uncategorized') === state.category) &&
      (!state.watchlistOnly || row.watchlist)
    ).sort(compareRows);
  }

  function renderBoard() {
    const rows = matchingRows();
    element('boardBody').innerHTML = rows.map((row) => {
      const growthClass = row.change_7d == null ? 'muted' : row.change_7d >= 0 ? 'positive' : 'negative';
      const chains = row.chains.join(', ') || 'Unknown';
      return '<tr data-slug="' + esc(row.slug) + '" tabindex="0" role="button" aria-label="Open ' + esc(row.name) + ' details"' + (row.watchlist ? ' class="watchlist"' : '') + '>' +
        '<td class="num rank">' + row.rank + '</td>' +
        '<td><div class="protocol"><button class="protocol-button" type="button"><span class="protocol-name">' + esc(row.name) + '</span>' + (row.watchlist ? '<span class="wl" title="Snapshot watchlist">W</span>' : '') + '<span class="protocol-slug">' + esc(row.slug) + '</span></button></div></td>' +
        '<td><span class="chip">' + esc(row.lane) + '</span></td>' +
        '<td title="' + esc(row.category || 'Uncategorized') + '">' + esc(row.category || 'Uncategorized') + '</td>' +
        '<td class="col-chains" title="' + esc(chains) + '">' + esc(chains) + '</td>' +
        '<td class="num">' + money(row.tvl_usd) + '</td>' +
        '<td class="num ' + growthClass + '">' + percent(row.change_7d) + '</td>' +
        '<td class="num">' + money(row.fdv_usd) + '</td>' +
        '<td class="num">' + (row.likelihood * 100).toFixed(1) + '%</td>' +
        '<td class="num implied" title="' + money(row.implied_value_usd) + '">' + money(row.implied_value_usd) + '</td>' +
        '<td class="num" title="' + money(row.per_1k_usd) + '">' + money(row.per_1k_usd) + '</td></tr>';
    }).join('');
    element('resultCount').textContent = rows.length + ' of ' + data.board_size + ' rows';
    element('empty').hidden = rows.length !== 0;
    element('board').hidden = rows.length === 0;
  }

  function renderLive() {
    element('live').innerHTML = '<div class="live-cards">' + data.live.map((row) =>
      '<article class="live-card"><div><h3>' + esc(row.name) + '</h3><p>' + esc(row.category || 'Uncategorized') + '</p></div>' +
      '<dl><div><dt>Market cap</dt><dd>' + money(row.mcap_usd) + '</dd></div><div><dt>TVL</dt><dd>' + money(row.tvl_usd) + '</dd></div><div><dt>7d</dt><dd class="' + (row.change_7d >= 0 ? 'positive' : 'negative') + '">' + percent(row.change_7d) + '</dd></div></dl></article>'
    ).join('') + '</div>';
  }

  function renderMethod() {
    const validation = data.validation;
    const census = data.census;
    element('methodText').innerHTML =
      '<div class="method-grid">' +
      '<article class="method-card"><h3>Fitted value</h3><p><code>' + esc(data.fitted.formula) + '</code></p><p>Ridge regression on ' + data.fitted.n + ' live-token protocols with positive market cap and TVL. Fixed penalties: TVL ' + data.fitted.ridgeLambda.tvl + ', growth ' + data.fitted.ridgeLambda.growth + '. Growth is clipped to −60%…+120%; missing growth is neutral. Age is not a value-regression term.</p></article>' +
      '<article class="method-card"><h3>Held-out checks</h3><p>LOO <strong>' + errorFactor(validation.loo) + '</strong> vs flat ' + errorFactor(validation.looFlat) + '; WF 50/50 <strong>' + errorFactor(validation.wf50) + '</strong> vs ' + errorFactor(validation.wf50Flat) + '; WF 75/25 <strong>' + errorFactor(validation.wf75) + '</strong> vs ' + errorFactor(validation.wf75Flat) + '; five-split median <strong>' + errorFactor(validation.wf5Median) + '</strong> vs ' + errorFactor(validation.wf5MedianFlat) + '.</p><p>Errors are exponentiated upper-middle median absolute log errors. Flat uses each training fold’s median market-cap/TVL ratio.</p></article>' +
      '<article class="method-card"><h3>Stated likelihood assumption</h3><p>Likelihood = 0.30 + 0.30 × size + 0.20 × growth + 0.20 × maturity, bounded at 0.05–0.95. It is an assumption, not a fitted launch probability. Age affects this likelihood only—never fitted value.</p><p>Implied value = fitted FDV × 7.5% assumed airdrop share × likelihood.</p></article></div>' +
      '<p class="footnote">Census footnote: ' + census.total + ' total = ' + census.withMcap + ' with mcap (' + census.fittable + ' fittable; ' + census.nonPositiveMcap + ' with mcap at or below zero) + ' + census.noToken + ' no token + ' + census.partialToken + ' partial-token fields. Board ' + census.board + ' = ' + census.watchlist + ' watchlist + ' + census.early + ' early. A further ' + census.otherPreToken + ' pre-token rows comprise ' + census.bridgeFamily + ' bridge-family + ' + census.cex + ' CEX + ' + census.versioned + ' versioned names. Live-token protocols are separate market references and are never ranked.</p>';
  }

  function farmStep(step) {
    const costAt = step.indexOf(' Cost: ');
    const timeAt = step.lastIndexOf(' Time: ');
    const action = costAt >= 0 ? step.slice(0, costAt) : step;
    const cost = costAt >= 0 ? step.slice(costAt + 7, timeAt > costAt ? timeAt : undefined) : '';
    const time = timeAt >= 0 ? step.slice(timeAt + 7).replace(/\.$/, '') : '';
    return '<li>' + esc(action) + (cost || time ? '<span class="step-meta">' + esc(cost) + (cost && time ? ' · ' : '') + esc(time) + '</span>' : '') + '</li>';
  }

  function openDetails(slug, updateHash) {
    const row = data.rows.find((candidate) => candidate.slug === slug);
    if (!row) return;
    const dialog = element('dialog');
    if (state.selected !== slug) focusBeforeDialog = document.activeElement;
    state.selected = slug;
    dialog.innerHTML = '<div class="dialog-head"><div><p class="eyebrow">Rank #' + row.rank + ' · ' + esc(row.lane) + '</p><h2>' + esc(row.name) + '</h2><p class="detail-note">' + esc(row.slug) + ' · ' + esc(row.category || 'Uncategorized') + ' · ' + esc(row.chains.join(', ') || 'Unknown chain') + '</p></div><button class="dialog-close" type="button" aria-label="Close details">×</button></div>' +
      '<div class="dialog-body"><section><h3>Valuation snapshot</h3><dl class="detail-stats">' +
      [['TVL', money(row.tvl_usd)], ['7d TVL change', percent(row.change_7d)], ['Age', row.age_days == null ? 'Unknown' : row.age_days.toLocaleString('en-US') + ' days'], ['Fitted FDV', money(row.fdv_usd)], ['Fitted mcap/TVL', ratio(row.fitted_multiple)], ['Category peer median', ratio(row.peer_multiple)], ['Implied value', money(row.implied_value_usd)], ['Assumed likelihood', (row.likelihood * 100).toFixed(1) + '%'], ['Per $1k', money(row.per_1k_usd)]].map(([label, value]) => '<div><dt>' + label + '</dt><dd>' + esc(value) + '</dd></div>').join('') + '</dl></section>' +
      '<section><h3>Likelihood components</h3><p class="detail-note">Size ' + (row.size_part * 100).toFixed(1) + '% · growth ' + (row.growth_part * 100).toFixed(1) + '% · maturity ' + (row.maturity_part * 100).toFixed(1) + '%. These are stated assumptions; age never enters the value fit.</p></section>' +
      '<section><h3>Live-token comparables</h3><table class="comparables"><thead><tr><th>Protocol</th><th class="num">Market cap</th><th class="num">TVL</th><th class="num">mcap/TVL</th></tr></thead><tbody>' + row.comparables.map((peer) => '<tr><td>' + esc(peer.name) + '</td><td class="num">' + money(peer.mcap_usd) + '</td><td class="num">' + money(peer.tvl_usd) + '</td><td class="num">' + ratio(peer.ratio) + '</td></tr>').join('') + '</tbody></table></section>' +
      '<section><h3>Farm plan</h3><ol class="steps">' + row.farm_steps.map(farmStep).join('') + '</ol><p class="detail-note">A token or reward is not guaranteed. Verify official documentation, contracts, eligibility and risks before committing funds.</p></section></div>';
    dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
    if (!dialog.open) dialog.showModal();
    if (updateHash !== false && location.hash !== '#protocol=' + encodeURIComponent(slug)) {
      writingHash = true;
      location.hash = 'protocol=' + encodeURIComponent(slug);
      writingHash = false;
    }
  }

  function closeDetails() {
    state.selected = null;
    if (focusBeforeDialog && focusBeforeDialog.isConnected) focusBeforeDialog.focus();
    focusBeforeDialog = null;
  }

  function readHash() {
    if (writingHash) return;
    const hash = location.hash.slice(1);
    const protocol = hash.match(/(?:^|&)protocol=([^&]+)/);
    const category = hash.match(/(?:^|&)category=([^&]+)/);
    if (category) {
      const value = decodeURIComponent(category[1]);
      if ([...element('category').options].some((option) => option.value === value)) {
        state.category = value;
        element('category').value = value;
        renderBoard();
      }
    }
    if (protocol) openDetails(decodeURIComponent(protocol[1]), false);
    else if (element('dialog').open) element('dialog').close();
  }

  function bindEvents() {
    ['q', 'lane', 'category', 'sort', 'watchlistOnly'].forEach((id) => {
      element(id).addEventListener(id === 'q' ? 'input' : 'change', () => {
        state[id] = id === 'watchlistOnly' ? element(id).checked : element(id).value;
        renderBoard();
      });
    });
    element('boardBody').addEventListener('click', (event) => {
      const row = event.target.closest('tr[data-slug]');
      if (row) openDetails(row.dataset.slug, true);
    });
    element('boardBody').addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const row = event.target.closest('tr[data-slug]');
      if (row) {
        event.preventDefault();
        openDetails(row.dataset.slug, true);
      }
    });
    const dialog = element('dialog');
    dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => {
      closeDetails();
      if (location.hash.includes('protocol=')) history.replaceState(null, '', location.pathname + location.search);
    });
    window.addEventListener('keydown', (event) => { if (event.key === 'Escape' && dialog.open) dialog.close(); });
    window.addEventListener('hashchange', readHash);
  }

  renderMeta();
  renderKpis();
  populateCategories();
  renderBoard();
  renderLive();
  renderMethod();
  bindEvents();
  readHash();
  element('app').setAttribute('aria-busy', 'false');
})();
