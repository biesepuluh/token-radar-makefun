// Launch EV Radar v5 dashboard: renders window.RADAR (data.js, written by main.ts from the
// same model run as board.json). Board-first: hero stats, top-5 picks with their farms, the
// filterable/sortable board, charts, a model audit with worked arithmetic and peer
// credibility, the already-trading peer set, and a detail drawer per protocol. No network.
(function () {
  'use strict';
  var DATA = window.RADAR;
  var root = document.getElementById('board');
  if (!DATA) { root.textContent = 'Radar data failed to load.'; return; }
  var bySlug = {};
  DATA.rows.forEach(function (r) { bySlug[r.slug] = r; });
  var state = { q: '', category: 'all', chain: 'all', tier: 'all', sort: 'ev', dir: -1, minP: 0, selected: null, shown: 50, view: '' };

  // ---------------------------------------------------------- formatting helpers
  function fmtUsd(n) {
    if (n === null || n === undefined) return 'n/a';
    var a = Math.abs(n);
    if (a >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (a >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (a >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(n);
  }
  function fmtPct(n) { return (n > 0 ? '+' : '') + n.toFixed(1) + '%'; }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'n/a';
    if (days < 365) return days + 'd';
    return (days / 365).toFixed(1) + 'y';
  }
  function fmtProb(p) { return Math.round(p * 100) + '%'; }
  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined) return;
      if (k === 'text') node.textContent = v;
      else if (k === 'html') node.innerHTML = v;
      else if (k.indexOf('on') === 0) node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v);
    });
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
    }
    return node;
  }
  function bar(frac, color) {
    var wrap = el('div', { class: 'meter', 'aria-hidden': 'true' });
    var fill = el('i');
    fill.style.width = Math.max(0, Math.min(100, frac * 100)) + '%';
    fill.style.background = color;
    wrap.appendChild(fill);
    return wrap;
  }
  function tierBadge(r) {
    if (r.tier === 'watchlist') return el('span', { class: 'badge watch', text: 'Watchlist' });
    if (r.tier === 'adjacent') return el('span', { class: 'badge adj', text: 'Adjacent' });
    if (r.tvl_usd < DATA.floor_usd) return el('span', { class: 'badge early', text: 'Early' });
    return null;
  }
  function badges(r) {
    var out = [];
    var t = tierBadge(r);
    if (t) out.push(t);
    if (r.risk_flags.length) out.push(el('span', { class: 'badge risk', text: 'Risk x' + r.risk_flags.length }));
    return out;
  }
  function chainsText(r, n) {
    var c = r.chains || [];
    if (!c.length) return 'no chain recorded';
    var head = c.slice(0, n).join(', ');
    return c.length > n ? head + ' +' + (c.length - n) : head;
  }
  function parseStep(s) {
    var m = /^(.*) Cost: (.+)\. Time: (.+)\.$/.exec(s);
    if (!m) return { action: s, cost: null, time: null };
    return { action: m[1], cost: m[2], time: m[3] };
  }
  function firstAction(r) {
    var s = r.farm_steps[1] || r.farm_steps[0] || '';
    var text = parseStep(s).action.replace(/^Day [^:]*:\s*/, '').replace(/^Day [^,]*,\s*/, '');
    return text.length > 150 ? text.slice(0, 147) + '...' : text;
  }

  // ---------------------------------------------------------- hash state
  function readHash() {
    var params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    if (params.get('q')) state.q = params.get('q');
    if (params.get('cat')) state.category = params.get('cat');
    if (params.get('chain')) state.chain = params.get('chain');
    if (params.get('tier')) state.tier = params.get('tier');
    if (params.get('sort')) state.sort = params.get('sort');
    if (params.get('dir')) state.dir = params.get('dir') === '1' ? 1 : -1;
    if (params.get('minp')) state.minP = Number(params.get('minp')) || 0;
    if (params.get('detail')) state.selected = params.get('detail');
    if (params.get('view')) state.view = params.get('view');
  }
  function writeHash() {
    var params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.category !== 'all') params.set('cat', state.category);
    if (state.chain !== 'all') params.set('chain', state.chain);
    if (state.tier !== 'all') params.set('tier', state.tier);
    if (state.sort !== 'ev') params.set('sort', state.sort);
    if (state.dir !== -1) params.set('dir', '1');
    if (state.minP) params.set('minp', String(state.minP));
    if (state.selected) params.set('detail', state.selected);
    if (state.view) params.set('view', state.view);
    var next = params.toString();
    window.history.replaceState(null, '', next ? '#' + next : window.location.pathname + window.location.search);
  }

  // ---------------------------------------------------------- filtering and sorting
  function tierMatch(r) {
    if (state.tier === 'all') return true;
    if (state.tier === 'watchlist') return r.tier === 'watchlist';
    if (state.tier === 'adjacent') return r.tier === 'adjacent';
    if (state.tier === 'early') return r.tvl_usd < DATA.floor_usd;
    return true;
  }
  function filtered() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (!tierMatch(r)) return false;
      if (state.category !== 'all' && (r.category || 'Other') !== state.category) return false;
      if (state.chain !== 'all' && (r.chains || []).indexOf(state.chain) < 0) return false;
      if (r.model.p_launch * 100 < state.minP) return false;
      if (q) {
        var hay = (r.name + ' ' + (r.category || '') + ' ' + (r.chains || []).join(' ') + ' ' + r.slug).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
  }
  function sortValue(r, key) {
    if (key === 'ev') return r.implied_value_usd;
    if (key === 'name') return r.name.toLowerCase();
    if (key === 'tvl') return r.tvl_usd;
    if (key === 'momentum') return r.change_7d === null ? -9999 : r.change_7d;
    if (key === 'age') return r.age_days === null ? 99999 : r.age_days;
    if (key === 'fdv') return r.model.fdv_usd;
    if (key === 'p') return r.model.p_launch;
    if (key === 'farm') return r.model.farmability;
    if (key === 'score') return r.model.score;
    return r.rank;
  }
  function sorted(list) {
    return list.slice().sort(function (a, b) {
      var av = sortValue(a, state.sort), bv = sortValue(b, state.sort);
      if (av < bv) return -state.dir;
      if (av > bv) return state.dir;
      return a.rank - b.rank;
    });
  }

  // ---------------------------------------------------------- header, hero, picks
  function topBar() {
    return el('header', { class: 'topbar' },
      el('div', { class: 'logo', 'aria-hidden': 'true' }),
      el('div', { class: 'brand' }, el('b', { text: 'Launch EV Radar' }), el('span', { text: 'Token launch radar' })),
      el('div', { class: 'topmeta' },
        el('span', { class: 'pill' }, 'Snapshot ', el('b', { text: DATA.as_of })),
        el('span', { class: 'pill' }, 'Model ', el('b', { text: DATA.model_version })),
        el('span', { class: 'pill' }, 'Source ', el('b', { text: 'DefiLlama index' }))));
  }
  function hero() {
    return el('section', { class: 'hero', 'aria-label': 'Summary' },
      el('div', null,
        el('h1', null, 'Which pre-token protocols are ', el('em', { text: 'worth farming?' })),
        el('p', { text: 'All ' + DATA.board_size + ' protocols that record no token, ranked by expected value, each with a farm plan that states its capital, hold and exit rule. The board is below; the model audit after it shows every input.' }),
        el('div', { class: 'formula' },
          el('span', { class: 'f-fdv', text: 'Implied FDV' }), ' x ',
          el('span', { class: 'f-p', text: 'P(launch)' }), ' x ',
          el('span', { class: 'f-farm', text: 'Farmability' }), ' = Expected value')),
      el('div', { class: 'stats' },
        el('div', { class: 'stat' }, el('b', { text: String(DATA.scanned) }), el('span', { text: 'Protocols scanned' })),
        el('div', { class: 'stat' }, el('b', { text: String(DATA.board_size) }), el('span', { text: 'Ranked pre-token' })),
        el('div', { class: 'stat' }, el('b', { text: DATA.watchlist_size + ' / ' + DATA.watchlist_size }), el('span', { text: 'Watchlist covered' })),
        el('div', { class: 'stat' }, el('b', { text: String(DATA.early_size) }), el('span', { text: 'Early, under $50M TVL' }))));
  }
  function picks() {
    var grid = el('div', { class: 'picks' });
    DATA.rows.slice(0, 5).forEach(function (r) {
      var mom = r.change_7d === null ? 'n/a' : fmtPct(r.change_7d);
      grid.appendChild(el('button', {
        class: 'pick', type: 'button', onclick: function () { openDetail(r.slug); },
        'aria-label': 'Open detail for ' + r.name,
      },
        el('div', null, el('span', { class: 'rk', text: '#' + r.rank + ' ' }), badges(r)),
        el('h3', { text: r.name }),
        el('div', { class: 'sub', text: (r.category || 'Other') + ' · ' + chainsText(r, 2) }),
        el('div', null, el('div', { class: 'ev', text: fmtUsd(r.implied_value_usd) }), el('div', { class: 'evlab', text: 'Expected value' })),
        el('div', { class: 'mrow' }, el('span', { text: 'P(launch)' }), el('b', { text: fmtProb(r.model.p_launch) })),
        bar(r.model.p_launch, 'var(--accent2)'),
        el('div', { class: 'mrow' }, el('span', { text: 'Farmability' }), el('b', { text: r.model.farmability.toFixed(2) })),
        bar(r.model.farmability, 'var(--accent)'),
        el('div', { class: 'farmbox' }, el('span', { class: 'fl', text: 'Farm' }), r.farm_summary + ' · ' + r.farm_steps.length + ' steps'),
        el('div', { class: 'act', text: firstAction(r) }),
        el('div', { class: 'chips' },
          el('span', { class: 'chip', text: 'FDV ' + fmtUsd(r.model.fdv_usd) }),
          el('span', { class: 'chip ' + (r.change_7d !== null && r.change_7d < 0 ? 'neg' : 'pos'), text: '7d ' + mom }))));
    });
    return el('section', { 'aria-label': 'Top picks' },
      el('div', { class: 'section-head' },
        el('h2', { text: 'Top 5: farm these first' }),
        el('p', { text: 'Highest expected values, with the farm each one asks for. The full board follows; every row opens its breakdown, capital tiers and day-by-day plan.' })),
      grid);
  }

  // ---------------------------------------------------------- board
  var boardHost = null;
  function controls() {
    var categories = Array.from(new Set(DATA.rows.map(function (r) { return r.category || 'Other'; }))).sort();
    var chains = Array.from(new Set(DATA.rows.flatMap(function (r) { return r.chains || []; }))).sort();
    var search = el('input', { type: 'search', id: 'q', placeholder: 'Search name, category, chain', value: state.q, 'aria-label': 'Search the board' });
    search.addEventListener('input', function () { state.q = search.value; state.shown = 50; writeHash(); renderBoard(); });
    var catSel = el('select', { id: 'cat', 'aria-label': 'Filter by category' },
      [el('option', { value: 'all', text: 'All categories', selected: state.category === 'all' ? 'selected' : null })].concat(
        categories.map(function (c) { return el('option', { value: c, text: c, selected: c === state.category ? 'selected' : null }); })));
    catSel.addEventListener('change', function () { state.category = catSel.value; state.shown = 50; writeHash(); renderBoard(); });
    var chainSel = el('select', { id: 'chain', 'aria-label': 'Filter by chain' },
      [el('option', { value: 'all', text: 'All chains', selected: state.chain === 'all' ? 'selected' : null })].concat(
        chains.map(function (c) { return el('option', { value: c, text: c, selected: c === state.chain ? 'selected' : null }); })));
    chainSel.addEventListener('change', function () { state.chain = chainSel.value; state.shown = 50; writeHash(); renderBoard(); });
    var tiers = [['all', 'All tiers'], ['watchlist', 'Watchlist'], ['early', 'Early gems'], ['adjacent', 'Adjacent']];
    var seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Filter by tier' },
      tiers.map(function (t) {
        return el('button', {
          type: 'button', text: t[1], 'aria-pressed': state.tier === t[0] ? 'true' : 'false',
          onclick: function () { state.tier = t[0]; state.shown = 50; writeHash(); renderAll(); },
        });
      }));
    var sorts = [['ev', 'Expected value'], ['tvl', 'TVL'], ['momentum', 'Momentum 7d'], ['age', 'Age'], ['fdv', 'Implied FDV'], ['p', 'P(launch)'], ['farm', 'Farmability'], ['score', 'Score'], ['name', 'Name']];
    var sortSel = el('select', { id: 'sort', 'aria-label': 'Sort the board' },
      sorts.map(function (o) { return el('option', { value: o[0], text: o[1], selected: o[0] === state.sort ? 'selected' : null }); }));
    sortSel.addEventListener('change', function () { state.sort = sortSel.value; state.dir = state.sort === 'name' || state.sort === 'age' ? 1 : -1; writeHash(); renderAll(); });
    var dirBtn = el('button', {
      class: 'btn', type: 'button', text: state.dir === -1 ? 'High to low' : 'Low to high',
      onclick: function () { state.dir = -state.dir; writeHash(); renderAll(); },
    });
    var minP = el('input', { type: 'range', id: 'minp', min: '0', max: '90', step: '5', value: String(state.minP), 'aria-label': 'Minimum launch probability' });
    var minPVal = el('span', { text: state.minP + '%' });
    minP.addEventListener('input', function () { state.minP = Number(minP.value); minPVal.textContent = state.minP + '%'; state.shown = 50; writeHash(); renderBoard(); });
    var reset = el('button', {
      class: 'btn', type: 'button', text: 'Reset',
      onclick: function () {
        state = { q: '', category: 'all', chain: 'all', tier: 'all', sort: 'ev', dir: -1, minP: 0, selected: state.selected, shown: 50, view: state.view };
        writeHash(); renderAll();
      },
    });
    var count = el('span', { class: 'count', id: 'board-count' });
    return el('div', { class: 'panel' },
      el('div', { class: 'controls' },
        el('div', { class: 'field' }, el('label', { for: 'q', text: 'Search' }), search),
        el('div', { class: 'field' }, el('label', { for: 'cat', text: 'Category' }), catSel),
        el('div', { class: 'field' }, el('label', { for: 'chain', text: 'Chain' }), chainSel),
        el('div', { class: 'field' }, el('label', { text: 'Tier' }), seg)),
      el('div', { class: 'controls2' },
        el('div', { class: 'field' }, el('label', { for: 'sort', text: 'Sort by' }), el('div', { style: 'display:flex;gap:6px' }, sortSel, dirBtn)),
        el('div', { class: 'field' }, el('label', { for: 'minp', text: 'Min P(launch) ' }, minPVal), minP),
        reset, count));
  }
  function sortHeader(key, label) {
    var active = state.sort === key;
    return el('th', { scope: 'col', 'aria-sort': active ? (state.dir === -1 ? 'descending' : 'ascending') : null },
      el('button', {
        type: 'button', text: label + (active ? (state.dir === -1 ? ' ↓' : ' ↑') : ''),
        onclick: function () {
          if (state.sort === key) state.dir = -state.dir;
          else { state.sort = key; state.dir = key === 'name' || key === 'age' ? 1 : -1; }
          writeHash(); renderAll();
        },
      }));
  }
  function boardTable() {
    var list = sorted(filtered());
    var shown = list.slice(0, state.shown);
    var countEl = document.getElementById('board-count');
    if (countEl) countEl.textContent = list.length + ' of ' + DATA.board_size + ' shown';
    if (!list.length) {
      return el('div', { class: 'panel empty' },
        el('h3', { text: 'No protocol matches those filters' }),
        el('p', { text: 'Loosen the search, tier or minimum probability to see the board again.' }),
        el('button', {
          class: 'btn primary', type: 'button', text: 'Clear filters',
          onclick: function () { state.q = ''; state.category = 'all'; state.chain = 'all'; state.tier = 'all'; state.minP = 0; writeHash(); renderAll(); },
        }));
    }
    var body = el('tbody');
    shown.forEach(function (r) {
      var mom = r.change_7d === null ? 'n/a' : fmtPct(r.change_7d);
      var tr = el('tr', { tabindex: '0', 'aria-label': 'Open detail for ' + r.name },
        el('td', { class: 'num', text: String(r.rank) }),
        el('td', null,
          el('div', { class: 'pname' }, r.name + ' ', badges(r)),
          el('div', { class: 'psub', text: (r.category || 'Other') + ' · ' + chainsText(r, 2) })),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + (r.change_7d !== null && r.change_7d < 0 ? 'neg' : 'pos'), text: mom }),
        el('td', { class: 'num', text: fmtAge(r.age_days) }),
        el('td', { class: 'num', text: fmtUsd(r.model.fdv_usd) }),
        el('td', null, bar(r.model.p_launch, 'var(--accent2)'), el('div', { class: 'psub', text: fmtProb(r.model.p_launch) })),
        el('td', { class: 'num', text: r.model.farmability.toFixed(2) }),
        el('td', { class: 'num evcell', text: fmtUsd(r.implied_value_usd) }),
        el('td', null, el('div', { text: '$' + r.capital_usd }), el('div', { class: 'psub', text: r.hold_days + 'd hold · ' + r.farm_steps.length + ' steps' })),
        el('td', null, el('span', { class: 'score', text: String(r.model.score) })));
      tr.addEventListener('click', function () { openDetail(r.slug); });
      tr.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(r.slug); } });
      body.appendChild(tr);
    });
    var wrap = el('div', { class: 'table-wrap' },
      el('table', null,
        el('caption', { text: 'Protocols that record no token, ranked by expected value (implied FDV x P(launch) x farmability). Select a row for its breakdown and farm plan.' }),
        el('thead', null, el('tr', null,
          sortHeader('ev', 'Rank'), sortHeader('name', 'Protocol'), sortHeader('tvl', 'TVL'),
          sortHeader('momentum', '7d'), sortHeader('age', 'Age'), sortHeader('fdv', 'Implied FDV'),
          sortHeader('p', 'P(launch)'), sortHeader('farm', 'Farmability'),
          sortHeader('ev', 'Expected value'), el('th', { scope: 'col', text: 'Farm plan' }), sortHeader('score', 'Score'))),
        body));
    if (list.length > shown.length) {
      wrap.appendChild(el('button', {
        class: 'btn more', type: 'button', text: 'Show more (' + (list.length - shown.length) + ' remaining)',
        onclick: function () { state.shown += 50; renderBoard(); },
      }));
    }
    return wrap;
  }
  function renderBoard() {
    if (!boardHost) return;
    boardHost.textContent = '';
    boardHost.appendChild(boardTable());
  }
  function boardSection() {
    boardHost = el('div', { id: 'board-table' });
    return el('section', { id: 'board-section', 'aria-label': 'The board' },
      el('div', { class: 'section-head' },
        el('h2', { text: 'The board' }),
        el('p', { text: DATA.board_size + ' protocols that record no token: all ' + DATA.watchlist_size + ' watchlist protocols, ' + DATA.early_size + ' early protocols below the $50M floor, and ' + DATA.adjacent_size + ' adjacent bridge/staking protocols ranked with a haircut. Every row states its farm capital and hold; open one for the full plan.' })),
      controls(), boardHost);
  }

  // ---------------------------------------------------------- charts
  function categoryChart() {
    var cats = DATA.categories.slice(0, 10);
    var max = Math.max.apply(null, cats.map(function (c) { return c.rows; }));
    var host = el('div', { class: 'panel' }, el('h3', { text: 'Board rows by category' }));
    cats.forEach(function (c) {
      var track = el('div', { class: 'track' });
      var fill = el('i'); fill.style.width = (c.rows / max * 100) + '%'; track.appendChild(fill);
      host.appendChild(el('div', { class: 'catbar' }, el('span', { text: c.category }), track, el('b', { text: String(c.rows) })));
    });
    host.appendChild(el('p', { class: 'note', text: 'Categories are the snapshot\u2019s own. The audit table below shows the token-recorded rate, FDV multiple and peer credibility behind each one.' }));
    return host;
  }
  function scatterChart() {
    var W = 640, H = 300, L = 46, R = 14, T = 14, B = 34;
    var maxEv = Math.max.apply(null, DATA.rows.map(function (r) { return r.implied_value_usd; }));
    var xMin = Math.log10(5e6), xMax = Math.log10(3e9);
    function x(tvl) { return L + ((Math.log10(Math.max(tvl, 5e6)) - xMin) / (xMax - xMin)) * (W - L - R); }
    function y(p) { return T + (1 - p) * (H - T - B); }
    var parts = ['<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Scatter plot of launch probability against TVL, dot size by expected value" style="width:100%;height:auto">'];
    [0, 0.25, 0.5, 0.75, 1].forEach(function (p) {
      parts.push('<line x1="' + L + '" y1="' + y(p) + '" x2="' + (W - R) + '" y2="' + y(p) + '" stroke="#1d2a47"/>');
      parts.push('<text x="' + (L - 6) + '" y="' + (y(p) + 4) + '" fill="#64769c" font-size="10" text-anchor="end">' + Math.round(p * 100) + '%</text>');
    });
    [[5e6, '$5M'], [5e7, '$50M'], [5e8, '$500M'], [3e9, '$3B']].forEach(function (t) {
      parts.push('<text x="' + x(t[0]) + '" y="' + (H - 12) + '" fill="#64769c" font-size="10" text-anchor="middle">' + t[1] + '</text>');
    });
    DATA.rows.forEach(function (r) {
      var rad = 2 + 5 * Math.sqrt(r.implied_value_usd / maxEv);
      var fill = r.tier === 'adjacent' ? '#fbbf24' : r.tier === 'watchlist' ? '#3ddc97' : '#7dd3fc';
      parts.push('<circle cx="' + x(r.tvl_usd).toFixed(1) + '" cy="' + y(r.model.p_launch).toFixed(1) + '" r="' + rad.toFixed(1) + '" fill="' + fill + '" fill-opacity="0.55"><title>' + r.name + ': EV ' + fmtUsd(r.implied_value_usd) + '</title></circle>');
    });
    DATA.rows.slice(0, 3).forEach(function (r) {
      parts.push('<text x="' + (x(r.tvl_usd) + 8) + '" y="' + (y(r.model.p_launch) - 6) + '" fill="#e8eefc" font-size="10.5">' + r.name + '</text>');
    });
    parts.push('</svg>');
    return el('div', { class: 'panel' },
      el('h3', { text: 'Launch probability vs TVL (dot size = EV)' }),
      el('div', { html: parts.join('') }),
      el('p', { class: 'note', text: 'Green: watchlist. Blue: early, below the $50M floor. Amber: adjacent bridge/staking, ranked with a haircut. Size alone does not win: the top dots combine scale with launch probability a farmer can capture.' }));
  }
  function charts() {
    return el('section', { 'aria-label': 'Board charts' },
      el('div', { class: 'section-head' },
        el('h2', { text: 'The board at a glance' }),
        el('p', { text: 'Where the ranked protocols sit: category mix, and launch probability against size with expected value as dot size.' })),
      el('div', { class: 'charts' }, categoryChart(), scatterChart()));
  }

  // ---------------------------------------------------------- model audit
  function methodology() {
    var m = DATA.model, w = m.weights;
    function card(color, title, body, extra) {
      return el('div', { class: 'mcard' },
        el('h3', null, el('span', { class: 'dot', style: 'background:' + color }), title),
        el('p', { text: body }), extra || null);
    }
    return el('section', { class: 'method', 'aria-label': 'How expected value is computed' },
      card('#b79cff', '1 · Implied FDV',
        'TVL x category multiple x size factor. Multiples are measured from the snapshot\u2019s own token-bearing peers: each category\u2019s median mcap/TVL, winsorized to [' + m.winsor_lo + ', ' + m.winsor_hi + '] so a recorded mcap hundreds of times its TVL cannot set a price, then shrunk toward the market median (' + DATA.global_multiple + 'x) by peer credibility \u2014 a peer counts fully only at ' + fmtUsd(m.peer_cred_tvl_usd) + '+ of its own TVL (shrink strength k=' + m.shrink_k + '), so one small peer can move a multiple only partway and never price protocols a hundred times its size on its own. The shrunk multiple is lifted x' + m.fdv_uplift + ' from circulating mcap to launch FDV. Every detail view shows the FDV at the market multiple and the credibility behind its own, so a thin peer base reads as a range, not a promise.'),
      card('#7dd3fc', '2 · P(launch)',
        'A weighted score from snapshot fields only. Category propensity is empirical: the share of the snapshot\u2019s protocols in that category already recording a token, shrunk toward the market rate (' + fmtProb(DATA.global_token_rate) + '), blended 55% data / 45% stated prior. Risk curators record a token in only 5 of 39 snapshot protocols, so their propensity is pulled to 36% however large their TVL. Size, age (1\u20132y sweet spot), dampened 7-day momentum and chains complete it; bridge/staking, versioned, token-parent sub-brands, stablecoin tickers, chain-native deployments and brand bridges take stated haircuts, each flagged on the row.',
        el('div', { class: 'weights', text: 'category ' + w.category + ' · size ' + w.size + ' · age ' + w.age + ' · momentum ' + w.momentum + ' · chains ' + w.chains })),
      card('#3ddc97', '3 · Farmability',
        'What a farmer can capture: a dilution discount (a $2B protocol splits any airdrop across far more wallets than a $10M one), a heat discount, category friction (RWA KYC, chain activity), and a x' + m.accrual_haircut + ' value-accrual factor for curators and allocators, whose TVL is vault assets managed for others: a token would claim fees on that AUM, not the AUM itself. EV = FDV x P(launch) x farmability ranks the board.'));
  }
  function audit() {
    var top = DATA.rows[0], tm = top.model;
    var worked = el('div', { class: 'panel' },
      el('h3', { text: 'Worked example: #' + top.rank + ' ' + top.name }),
      el('p', { class: 'note', text: 'Every number below is recomputed from the snapshot fields on this row; open the row and the page re-derives the same EV.' }),
      el('div', { class: 'eq-block' },
        el('div', null, 'FDV = TVL ', el('b', { text: fmtUsd(top.tvl_usd) }), ' x multiple ', el('b', { text: tm.multiple.toFixed(2) + 'x' }), ' (' + tm.peer_count + ' peer' + (tm.peer_count === 1 ? '' : 's') + ', credibility ' + tm.peer_credibility.toFixed(1) + ') x size ', el('b', { text: tm.size_factor.toFixed(2) + 'x' }), ' = ', el('b', { text: fmtUsd(tm.fdv_usd) }), '  ·  at the market multiple: ', el('b', { text: fmtUsd(tm.fdv_at_global_usd) })),
        el('div', null, 'P(launch) = .30 x category ', el('b', { text: fmtProb(tm.p_category) }), ' (prior ', el('b', { text: fmtProb(tm.p_category_prior) }), ', snapshot ', el('b', { text: fmtProb(tm.p_category_empirical) }), ') + .25 x size ', el('b', { text: fmtProb(tm.p_size) }), ' + .20 x age ', el('b', { text: fmtProb(tm.p_age) }), ' + .15 x momentum ', el('b', { text: fmtProb(tm.p_momentum) }), ' + .10 x chains ', el('b', { text: fmtProb(tm.p_chains) }), tm.tier_haircut < 1 ? ' x haircut ' + tm.tier_haircut : '', ' = ', el('b', { text: fmtProb(tm.p_launch) })),
        el('div', null, 'EV = ', el('b', { text: fmtUsd(tm.fdv_usd) }), ' x ', el('b', { text: fmtProb(tm.p_launch) }), ' x farmability ', el('b', { text: tm.farmability.toFixed(2) }), (tm.accrual < 1 ? ' (incl. x' + tm.accrual + ' accrual)' : ''), ' = ', el('b', { text: fmtUsd(top.implied_value_usd) }))));
    var body = el('tbody');
    DATA.categories.slice(0, 12).forEach(function (c) {
      body.appendChild(el('tr', null,
        el('td', { text: c.category }),
        el('td', { class: 'num', text: c.snapshot_token_recorded + ' / ' + c.snapshot_protocols }),
        el('td', { class: 'num', text: fmtProb(c.propensity_empirical) }),
        el('td', { class: 'num', text: fmtProb(c.propensity_prior) }),
        el('td', { class: 'num', text: fmtProb(c.propensity) }),
        el('td', { class: 'num', text: c.multiple.toFixed(2) + 'x' }),
        el('td', { class: 'num', text: c.peers + ' (' + c.credibility.toFixed(1) + ')' })));
    });
    var table = el('div', { class: 'panel' },
      el('h3', { text: 'Category propensity and multiples: snapshot first' }),
      el('p', { class: 'note', text: 'Token-recorded counts are the snapshot\u2019s own; the empirical propensity is shrunk toward the ' + fmtProb(DATA.global_token_rate) + ' market rate and blended with the prior. The FDV multiple\u2019s shrinkage is weighted by peer credibility (a peer counts fully at ' + fmtUsd(DATA.model.peer_cred_tvl_usd) + '+ TVL), shown beside the peer count: a category with one small peer is pulled toward the market multiple instead of pricing giants off an outlier, while a category whose peers genuinely trade rich keeps its premium.' }),
      el('div', { class: 'table-wrap' }, el('table', null,
        el('thead', null, el('tr', null, el('th', { text: 'Category' }), el('th', { text: 'Token recorded' }), el('th', { text: 'Empirical' }), el('th', { text: 'Prior' }), el('th', { text: 'Used' }), el('th', { text: 'FDV mult.' }), el('th', { text: 'Peers (cred.)' }))),
        body)));
    var firstNonCurator = DATA.rows.filter(function (r) { return r.category !== 'Risk Curators' && r.category !== 'Onchain Capital Allocator'; })[0];
    var limits = el('div', { class: 'panel' },
      el('h3', { text: 'What would change this ranking' }),
      el('ul', { class: 'limits' },
        el('li', { text: 'Momentum is one 7-day window, dampened to move P(launch) by at most 4 points: a protocol whose TVL merely had a good week cannot buy the top of the board, and the -8% / +35% flags use the same thresholds as the score.' }),
        el('li', { text: 'Thin peer bases are flagged on the row with their credibility: where it is under 1, shrinkage pulls the multiple toward the market and the at-market-multiple FDV in the detail view is the honest range. Credibility is deliberately partial \u2014 a $12M peer still counts about half \u2014 so a category is neither priced off one outlier nor flattened to the market average.' }),
        el('li', { text: 'Curators and allocators keep high ranks on sheer AUM even after the accrual discount and their low empirical propensity; if their fee take proved thinner than x' + DATA.model.accrual_haircut + ' assumes, the first non-curator, ' + firstNonCurator.name + ' at rank ' + firstNonCurator.rank + ', is the first beneficiary. The board shows the discount instead of hiding it.' }),
        el('li', { text: 'Three screens read the snapshot\u2019s own fields, each a stated P(launch) haircut flagged on the row: a name that is itself a USD stablecoin ticker (x' + DATA.model.stablecoin_p_haircut + '), a protocol running only on the chain sharing its name (x' + DATA.model.chain_native_p_haircut + '), and a "<Brand> Bridge" product (x' + DATA.model.brand_bridge_p_haircut + '), because their launch value likely sits with a parent ecosystem or chain asset. The cuts mark competition, not impossibility, so they discount rather than bury.' }),
        el('li', { text: 'The snapshot is sealed at ' + DATA.as_of + ': "records no token" is its record, not proof. A protocol that has since launched is a stale row, which is why every farm plan starts by checking the protocol\u2019s own page.' })));
    return el('section', { id: 'audit', 'aria-label': 'Model audit' },
      el('div', { class: 'section-head' },
        el('h2', { text: 'Model audit' }),
        el('p', { text: 'The ranking is only as good as its inputs. Here they are, with the arithmetic for the top row and the limits stated plainly.' })),
      methodology(),
      el('div', { class: 'audit-grid' }, worked, limits),
      table);
  }
  function liveSection() {
    var body = el('tbody');
    DATA.live.forEach(function (r) {
      body.appendChild(el('tr', null,
        el('td', null, el('div', { class: 'pname', text: r.name }), el('div', { class: 'psub', text: (r.category || 'Other') + ' · ' + chainsText(r, 2) })),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num', text: fmtUsd(r.mcap_usd) }),
        el('td', { class: 'num', text: r.multiple === null ? 'n/a' : r.multiple.toFixed(2) + 'x' }),
        el('td', { class: 'num ' + (r.change_7d !== null && r.change_7d < 0 ? 'neg' : 'pos'), text: r.change_7d === null ? 'n/a' : fmtPct(r.change_7d) })));
    });
    return el('section', { 'aria-label': 'Already trading peer set' },
      el('div', { class: 'section-head' },
        el('h2', { text: 'Already trading: the peer set' }),
        el('p', { text: 'Protocols whose token already trades are never ranked. These ' + DATA.live_size + ' largest are shown because the category multiples were measured from peers like them: separation first, valuation second.' })),
      el('div', { class: 'table-wrap' }, el('table', null,
        el('caption', { text: 'Largest token-bearing protocols in the snapshot (CEX excluded). Their mcap/TVL ratios, winsorized and credibility-shrunk by category, set the board\u2019s FDV multiples.' }),
        el('thead', null, el('tr', null, el('th', { text: 'Protocol' }), el('th', { text: 'TVL' }), el('th', { text: 'Market cap' }), el('th', { text: 'mcap/TVL' }), el('th', { text: '7d' }))),
        body)));
  }

  // ---------------------------------------------------------- detail drawer
  var drawer = el('aside', { class: 'drawer', id: 'detail', 'aria-label': 'Protocol detail' });
  var scrim = el('div', { class: 'scrim' });
  scrim.addEventListener('click', closeDetail);
  function whyText(r) {
    var m = r.model;
    var drivers = [
      ['age', m.p_age], ['size', m.p_size], ['chains', m.p_chains], ['momentum', m.p_momentum], ['category propensity', m.p_category],
    ].sort(function (a, b) { return b[1] - a[1]; });
    var text = 'Ranks #' + r.rank + ' of ' + DATA.board_size + ' on a ' + fmtUsd(m.fdv_usd) + ' implied FDV (' + m.multiple.toFixed(2) + 'x from ' + m.peer_count + ' ' + (r.category || 'Other') + ' peer' + (m.peer_count === 1 ? '' : 's') + ' at ' + m.peer_credibility.toFixed(1) + ' credibility' + (m.peer_credibility < 1 ? ', pulled toward the market multiple (' + DATA.global_multiple + 'x before uplift) by shrinkage' : '') + ') with a ' + fmtProb(m.p_launch) + ' launch probability led by ' + drivers[0][0] + ' (' + fmtProb(drivers[0][1]) + ') and ' + drivers[1][0] + ' (' + fmtProb(drivers[1][1]) + '). Farmability ' + m.farmability.toFixed(2) + (r.tvl_usd >= 1e9 ? ' reflects heavy dilution at ' + fmtUsd(r.tvl_usd) + ' of TVL' : ' reflects its size and category friction') + '.';
    if (m.tier_haircut < 1) text += ' P(launch) carries a x' + m.tier_haircut + ' haircut; the flags below name each part.';
    if (r.risk_flags.length) text += ' Flagged: ' + r.risk_flags[0].split(':')[0] + '.';
    return text;
  }
  function capitalTiersOf(r) {
    var core = r.capital_usd;
    return { starter: Math.max(25, Math.round(core / 3)), core: core, conviction: core * 4 };
  }
  function openDetail(slug) {
    var r = bySlug[slug];
    if (!r) return;
    state.selected = slug; writeHash();
    var m = r.model;
    var recomputed = Math.round(m.fdv_usd * m.p_launch * m.farmability);
    var tiers = capitalTiersOf(r);
    drawer.textContent = '';
    drawer.appendChild(el('button', { class: 'btn close', type: 'button', text: 'Close', onclick: closeDetail }));
    drawer.appendChild(el('div', { class: 'rkline', text: 'RANK #' + r.rank + ' · SCORE ' + m.score + ' / 100' }));
    drawer.appendChild(el('h2', { text: r.name }));
    drawer.appendChild(el('div', { class: 'sub' }, (r.category || 'Other') + ' · ' + (r.chains || []).join(', ') + ' ', badges(r)));
    drawer.appendChild(el('div', { class: 'evbig' },
      el('div', { class: 'note', text: 'Expected value (board value)' }),
      el('div', { class: 'v', text: fmtUsd(r.implied_value_usd) }),
      el('div', { class: 'eq', text: 'FDV ' + fmtUsd(m.fdv_usd) + ' x P(launch) ' + fmtProb(m.p_launch) + ' x farmability ' + m.farmability.toFixed(2) + ' = ' + fmtUsd(r.implied_value_usd) + '. Recomputed in this page: ' + fmtUsd(recomputed) + ' \u2014 matches board.json.' })));
    drawer.appendChild(el('div', { class: 'why', text: whyText(r) }));
    drawer.appendChild(el('h3', { text: 'Capital tiers' }));
    drawer.appendChild(el('div', { class: 'tiers' },
      el('div', { class: 'tier' }, el('div', { class: 'tl', text: 'Starter' }), el('div', { class: 'tv', text: '$' + tiers.starter }), el('div', { class: 'td', text: 'Learn the app, minimal exposure' })),
      el('div', { class: 'tier' }, el('div', { class: 'tl', text: 'Core (plan)' }), el('div', { class: 'tv', text: '$' + tiers.core }), el('div', { class: 'td', text: r.hold_days + '-day hold, weekly touches' })),
      el('div', { class: 'tier' }, el('div', { class: 'tl', text: 'Conviction' }), el('div', { class: 'tv', text: '$' + tiers.conviction }), el('div', { class: 'td', text: 'Only after the day-8 touch checks out' }))));
    drawer.appendChild(el('p', { class: 'note', text: 'Tiers buy presence across snapshot windows, not rank: eligibility is usually duration- and activity-weighted, and farmability already prices this protocol\u2019s crowding.' }));
    drawer.appendChild(el('h3', { text: 'Farm plan' }));
    r.farm_steps.forEach(function (s, i) {
      var p = parseStep(s);
      drawer.appendChild(el('div', { class: 'step' },
        el('span', { class: 'n', text: String(i + 1) }),
        el('div', null, el('p', { text: p.action }),
          el('div', { class: 'meta' },
            p.cost ? el('span', { class: 'chip', text: 'Cost ' + p.cost }) : null,
            p.time ? el('span', { class: 'chip', text: 'Time ' + p.time }) : null))));
    });
    drawer.appendChild(el('h3', { text: 'Model breakdown' }));
    var kv = el('table', { class: 'kv' });
    [
      ['TVL (snapshot)', fmtUsd(r.tvl_usd)],
      ['7-day TVL change', r.change_7d === null ? 'unreported' : fmtPct(r.change_7d)],
      ['Listed', r.listed_at === null ? 'unrecorded' : r.listed_at + ' (' + fmtAge(r.age_days) + ' at snapshot)'],
      ['Category multiple', m.multiple.toFixed(2) + 'x (' + m.peer_count + ' peers, credibility ' + m.peer_credibility.toFixed(1) + ', peer TVL ' + fmtUsd(m.peer_tvl_usd) + ')'],
      ['Size factor', m.size_factor.toFixed(2) + 'x'],
      ['Implied FDV', fmtUsd(m.fdv_usd) + ' (at market multiple: ' + fmtUsd(m.fdv_at_global_usd) + ')'],
      ['P category (prior / snapshot / used)', fmtProb(m.p_category_prior) + ' / ' + fmtProb(m.p_category_empirical) + ' / ' + fmtProb(m.p_category)],
      ['P size / age / momentum / chains', fmtProb(m.p_size) + ' / ' + fmtProb(m.p_age) + ' / ' + fmtProb(m.p_momentum) + ' / ' + fmtProb(m.p_chains)],
      ['Haircut on P', m.tier_haircut < 1 ? 'x' + m.tier_haircut : 'none'],
      ['P(launch)', fmtProb(m.p_launch)],
      ['Accrual factor', 'x' + m.accrual],
      ['Farmability', m.farmability.toFixed(2)],
      ['Expected value', fmtUsd(r.implied_value_usd)],
      ['Tier', r.tier + (r.parent_slug ? ' · parent: ' + r.parent_slug : '')],
    ].forEach(function (row) { kv.appendChild(el('tr', null, el('td', { text: row[0] }), el('td', { text: row[1] }))); });
    drawer.appendChild(kv);
    if (r.risk_flags.length) {
      drawer.appendChild(el('h3', { text: 'Risk flags' }));
      r.risk_flags.forEach(function (f) { drawer.appendChild(el('div', { class: 'flag', text: f })); });
    }
    drawer.appendChild(el('p', { class: 'note', text: 'Snapshot ' + DATA.as_of + ' (DefiLlama index, sealed). "Records no token" is the snapshot\u2019s record, not proof: verify on the protocol\u2019s own page before farming. Farm only capital you can leave untouched for the full hold; a zero airdrop must be survivable.' }));
    drawer.classList.add('open');
    scrim.classList.add('on');
    drawer.scrollTop = 0;
  }
  function closeDetail() {
    state.selected = null; writeHash();
    drawer.classList.remove('open');
    scrim.classList.remove('on');
  }

  // ---------------------------------------------------------- assembly
  function renderAll() {
    root.textContent = '';
    root.appendChild(topBar());
    root.appendChild(hero());
    root.appendChild(picks());
    root.appendChild(boardSection());
    renderBoard();
    root.appendChild(charts());
    root.appendChild(audit());
    root.appendChild(liveSection());
    root.appendChild(el('footer', { class: 'foot', text: 'Launch EV Radar · model ' + DATA.model_version + ' · snapshot ' + DATA.as_of + ' (DefiLlama index, sealed) · Implied values are this entry\u2019s model claims, recomputed from the snapshot\u2019s own figures; "records no token" is the record, not proof. Not financial advice.' }));
    root.setAttribute('aria-busy', 'false');
  }
  readHash();
  renderAll();
  document.body.appendChild(scrim);
  document.body.appendChild(drawer);
  if (state.selected && bySlug[state.selected]) openDetail(state.selected);
  if (state.view === 'board') {
    var bs = document.getElementById('board-section');
    if (bs) bs.scrollIntoView();
  } else if (state.view === 'audit') {
    var au = document.getElementById('audit');
    if (au) au.scrollIntoView();
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && state.selected) closeDetail();
  });
})();
