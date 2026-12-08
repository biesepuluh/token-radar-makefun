// Launch EV Radar dashboard. Reads window.RADAR (data.js, written by main.ts from the same
// board as board.json) and renders the ranked board, top picks, charts, a filterable table
// and a per-protocol detail drawer with the full model breakdown and farm plan.
// No network: every byte shown comes from data.js; there are no external requests to make.
(function () {
  'use strict';
  var DATA = window.RADAR;
  if (!DATA) return;
  var app = document.getElementById('board');
  var state = { q: '', category: 'all', chain: 'all', tier: 'all', sort: 'ev', dir: -1, minP: 0, selected: null, shown: 50 };
  var bySlug = {};
  DATA.rows.forEach(function (r) { bySlug[r.slug] = r; });

  // ---------------------------------------------------------- formatting helpers
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return '$' + Math.round(n);
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(1) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }
  function fmtProb(p) { return Math.round(p * 100) + '%'; }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'class') node.className = attrs[k];
      else if (k === 'text') node.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
    });
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }
  function bar(frac, cls) {
    return el('div', { class: 'bar ' + (cls || ''), 'aria-hidden': 'true' },
      el('i', { style: 'width:' + Math.max(2, Math.min(100, Math.round(frac * 100))) + '%' }));
  }
  function badges(r) {
    var out = [];
    if (r.tier === 'watchlist') out.push(el('span', { class: 'badge watch', text: 'Watchlist' }));
    else if (r.tier === 'adjacent') out.push(el('span', { class: 'badge adj', text: 'Adjacent' }));
    else if (r.tvl_usd < DATA.floor_usd) out.push(el('span', { class: 'badge early', text: 'Early' }));
    if (r.risk_flags.length) out.push(el('span', { class: 'badge risk', text: 'Risk x' + r.risk_flags.length }));
    return out;
  }
  function chainsText(r, n) {
    if (!r.chains || !r.chains.length) return 'chain unrecorded';
    var shown = r.chains.slice(0, n || 2).join(', ');
    return r.chains.length > (n || 2) ? shown + ' +' + (r.chains.length - (n || 2)) : shown;
  }

  // ---------------------------------------------------------- hash routing (deep links + screenshots)
  function readHash() {
    var hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    var params = new URLSearchParams(hash);
    if (params.get('q')) state.q = params.get('q');
    if (params.get('cat')) state.category = params.get('cat');
    if (params.get('chain')) state.chain = params.get('chain');
    if (params.get('tier')) state.tier = params.get('tier');
    if (params.get('sort')) state.sort = params.get('sort');
    if (params.get('p')) state.selected = params.get('p');
    if (params.get('tier') || params.get('cat') || params.get('q') || params.get('chain')) state.scrollToBoard = true;
  }
  function writeHash() {
    var params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.category !== 'all') params.set('cat', state.category);
    if (state.chain !== 'all') params.set('chain', state.chain);
    if (state.tier !== 'all') params.set('tier', state.tier);
    if (state.sort !== 'ev') params.set('sort', state.sort);
    if (state.selected) params.set('p', state.selected);
    var next = params.toString();
    window.history.replaceState(null, '', next ? '#' + next : window.location.pathname + window.location.search);
  }

  // ---------------------------------------------------------- filtering and sorting
  function filtered() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (state.tier === 'watchlist' && r.tier !== 'watchlist') return false;
      if (state.tier === 'early' && !(r.tier === 'core' && r.tvl_usd < DATA.floor_usd)) return false;
      if (state.tier === 'adjacent' && r.tier !== 'adjacent') return false;
      if (state.category !== 'all' && (r.category || 'Other') !== state.category) return false;
      if (state.chain !== 'all' && (r.chains || []).indexOf(state.chain) < 0) return false;
      if (r.model.p_launch < state.minP) return false;
      if (!q) return true;
      var hay = [r.name, r.slug, r.category || '', (r.chains || []).join(' ')].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }
  function sortValue(r, key) {
    if (key === 'fdv') return r.model.fdv_usd;
    if (key === 'p') return r.model.p_launch;
    if (key === 'score') return r.model.score;
    if (key === 'tvl') return r.tvl_usd;
    if (key === 'momentum') return r.change_7d === null ? -Infinity : r.change_7d;
    if (key === 'age') return r.age_days === null ? Infinity : r.age_days;
    if (key === 'name') return r.name.toLowerCase();
    return r.implied_value_usd;
  }
  function sorted(list) {
    return list.slice().sort(function (a, b) {
      var av = sortValue(a, state.sort), bv = sortValue(b, state.sort);
      if (av < bv) return -state.dir;
      if (av > bv) return state.dir;
      return a.rank - b.rank;
    });
  }

  // ---------------------------------------------------------- header, hero, methodology
  function topBar() {
    return el('header', { class: 'top' },
      el('div', { class: 'brand' },
        el('span', { class: 'mark', 'aria-hidden': 'true' }),
        el('div', null,
          el('span', { class: 'brand-name', text: 'Launch EV Radar' }),
          el('span', { class: 'brand-tag', text: 'Token launch radar' }))),
      el('div', { class: 'top-meta' },
        el('span', { class: 'pill' }, 'Snapshot ', el('b', { text: DATA.as_of })),
        el('span', { class: 'pill' }, 'Model ', el('b', { text: DATA.model_version })),
        el('span', { class: 'pill' }, 'Source ', el('b', { text: 'DefiLlama index' }))));
  }
  function hero() {
    return el('section', { class: 'hero' },
      el('div', null,
        el('h1', null, 'Which pre-token protocols are ', el('em', { text: 'worth farming' }), '?'),
        el('p', { text: 'Every protocol in the snapshot that records no token, ranked by expected value: what a launch could be worth, how likely a launch looks, and how much of it a farmer can realistically capture. Each row carries a concrete farm plan with costs and times.' }),
        el('div', { class: 'formula-line' },
          el('span', { class: 'f-fdv', text: 'Implied FDV' }), ' x ',
          el('span', { class: 'f-p', text: 'P(launch)' }), ' x ',
          el('span', { class: 'f-farm', text: 'Farmability' }), ' = Expected value')),
      el('div', { class: 'stats' },
        el('div', { class: 'stat' }, el('b', { text: String(DATA.scanned) }), el('span', { text: 'Protocols scanned' })),
        el('div', { class: 'stat' }, el('b', { text: String(DATA.board_size) }), el('span', { text: 'Ranked pre-token' })),
        el('div', { class: 'stat' }, el('b', { text: DATA.watchlist_size + ' / ' + DATA.watchlist_size }), el('span', { text: 'Watchlist covered' })),
        el('div', { class: 'stat' }, el('b', { text: String(DATA.early_size) }), el('span', { text: 'Early, under $50M TVL' }))));
  }
  function methodology() {
    var m = DATA.model, w = m.weights;
    function card(color, title, body, extra) {
      return el('div', { class: 'mcard' },
        el('h3', null, el('span', { class: 'dot', style: 'background:' + color }), title),
        el('p', { text: body }), extra || null);
    }
    return el('section', { class: 'method', 'aria-label': 'How expected value is computed' },
      card('#b79cff', '1 · Implied FDV',
        'TVL x category multiple x size factor. Multiples are measured from the snapshot\u2019s own token-bearing peers: each category\u2019s median mcap/TVL, winsorized and shrunk toward the market median (' + DATA.global_multiple + 'x), then lifted x' + m.fdv_uplift + ' from circulating mcap to launch FDV. A size factor (' + m.size_floor + 'x at $5M rising to 1x at $500M+) keeps small protocols from absurd valuations.'),
      card('#7dd3fc', '2 · P(launch)',
        'A weighted score from snapshot fields only: category propensity (DEXs, derivatives and prediction markets launch most; bridges and staking products least), protocol size, age with no token (the 1\u20132 year sweet spot scores highest), 7-day momentum, and chain footprint. Bridge/staking "adjacent" protocols take a x' + m.adjacent_p_haircut + ' haircut: their value may accrue to a parent or chain token.',
        el('div', { class: 'weights', text: 'category ' + w.category + ' · size ' + w.size + ' · age ' + w.age + ' · momentum ' + w.momentum + ' · chains ' + w.chains })),
      card('#3ddc97', '3 · Farmability',
        'A dilution discount: a $2B protocol splits any airdrop across far more wallets than a $10M one, hot momentum draws crowds, and RWA, chain and payment categories add KYC or activity friction. EV = FDV x P(launch) x farmability is the board\u2019s ranking value; the detail view shows every component.'));
  }

  // ---------------------------------------------------------- top picks
  function picks() {
    var top = DATA.rows.slice(0, 10);
    var grid = el('div', { class: 'picks' });
    top.forEach(function (r) {
      var mom = r.change_7d === null ? 'n/a' : fmtPct(r.change_7d);
      grid.appendChild(el('button', {
        class: 'pick', type: 'button', onclick: function () { openDetail(r.slug); },
        'aria-label': 'Open detail for ' + r.name,
      },
        el('div', { class: 'rank' }, '#', el('b', { text: String(r.rank) }), ' ', badges(r)),
        el('h3', { text: r.name }),
        el('div', { class: 'meta', text: (r.category || 'Other') + ' · ' + chainsText(r) }),
        el('div', { class: 'ev', text: fmtUsd(r.implied_value_usd) }),
        el('div', { class: 'ev-label', text: 'Expected value' }),
        el('div', { class: 'mini' },
          el('div', { class: 'row' }, el('span', { text: 'P(launch)' }), el('b', { text: fmtProb(r.model.p_launch) })),
          bar(r.model.p_launch),
          el('div', { class: 'row', style: 'margin-top:6px' }, el('span', { text: 'Farmability' }), el('b', { text: r.model.farmability.toFixed(2) })),
          bar(r.model.farmability, 'farm')),
        el('div', { style: 'margin-top:9px;display:flex;gap:6px;flex-wrap:wrap' },
          el('span', { class: 'chip', text: 'FDV ' + fmtUsd(r.model.fdv_usd) }),
          el('span', { class: 'chip ' + (r.change_7d !== null && r.change_7d >= 0 ? 'pos' : 'neg'), text: '7d ' + mom }))));
    });
    return el('section', null,
      el('div', { class: 'section-head' },
        el('h2', { text: 'Top 10 picks' }),
        el('p', { text: 'The highest expected values on the board. Open any pick for its score breakdown and farm plan.' })),
      grid);
  }

  // ---------------------------------------------------------- charts
  function categoryChart() {
    var cats = DATA.categories.slice(0, 10);
    var max = Math.max.apply(null, cats.map(function (c) { return c.rows; }));
    var wrap = el('div', { class: 'panel' },
      el('h3', { text: 'Where the candidates are' }),
      el('p', { class: 'note', text: 'Ranked protocols by category, with the FDV multiple measured from that category\u2019s token-bearing peers.' }));
    cats.forEach(function (c) {
      wrap.appendChild(el('div', { class: 'catbar' },
        el('span', { class: 'cname', text: c.category }),
        el('div', { class: 'track' }, el('i', { style: 'width:' + Math.round((c.rows / max) * 100) + '%' })),
        el('span', { class: 'cval', text: c.rows + ' rows · ' + c.multiple.toFixed(2) + 'x' })));
    });
    return wrap;
  }
  function scatterChart() {
    var W = 640, H = 330, L = 46, R = 14, T = 16, B = 40;
    var xMin = Math.log10(5e6), xMax = Math.log10(3e9);
    var maxEv = Math.max.apply(null, DATA.rows.map(function (r) { return r.implied_value_usd; }));
    function x(tvl) { return L + ((Math.log10(Math.max(tvl, 5e6)) - xMin) / (xMax - xMin)) * (W - L - R); }
    function y(p) { return T + (1 - p) * (H - T - B); }
    var colors = { watchlist: '#3ddc97', core: '#7dd3fc', adjacent: '#fbbf24' };
    var parts = [];
    parts.push('<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Scatter plot of launch probability against TVL, dot size by expected value">');
    [0, 0.25, 0.5, 0.75, 1].forEach(function (p) {
      parts.push('<line x1="' + L + '" y1="' + y(p) + '" x2="' + (W - R) + '" y2="' + y(p) + '" stroke="#1d2a47" stroke-width="1"/>');
      parts.push('<text x="' + (L - 7) + '" y="' + (y(p) + 4) + '" fill="#64769c" font-size="11" text-anchor="end" font-family="monospace">' + Math.round(p * 100) + '%</text>');
    });
    [[5e6, '$5M'], [5e7, '$50M'], [5e8, '$500M'], [3e9, '$3B']].forEach(function (t) {
      parts.push('<line x1="' + x(t[0]) + '" y1="' + T + '" x2="' + x(t[0]) + '" y2="' + (H - B) + '" stroke="#16223d" stroke-width="1"/>');
      parts.push('<text x="' + x(t[0]) + '" y="' + (H - B + 18) + '" fill="#64769c" font-size="11" text-anchor="middle" font-family="monospace">' + t[1] + '</text>');
    });
    parts.push('<text x="' + L + '" y="11" fill="#93a4c7" font-size="11.5">P(launch)</text>');
    parts.push('<text x="' + (W - R) + '" y="' + (H - 4) + '" fill="#93a4c7" font-size="11.5" text-anchor="end">TVL (log)</text>');
    DATA.rows.forEach(function (r) {
      var rad = 2.2 + 5.2 * Math.sqrt(r.implied_value_usd / maxEv);
      parts.push('<circle cx="' + x(r.tvl_usd).toFixed(1) + '" cy="' + y(r.model.p_launch).toFixed(1) + '" r="' + rad.toFixed(1) +
        '" fill="' + colors[r.tier] + '" fill-opacity="0.55" stroke="' + colors[r.tier] + '" stroke-opacity="0.8"><title>' +
        esc(r.name) + ' · EV ' + fmtUsd(r.implied_value_usd) + ' · P ' + fmtProb(r.model.p_launch) + '</title></circle>');
    });
    DATA.rows.slice(0, 3).forEach(function (r, i) {
      var cx = x(r.tvl_usd), cy = y(r.model.p_launch);
      // Hand-staggered label slots for the crowded top-right corner.
      var anchor = i === 2 ? 'start' : 'end';
      var lx = anchor === 'end' ? cx - 10 : cx + 10;
      var ly = cy + (i === 0 ? 19 : -15);
      parts.push('<text x="' + lx.toFixed(1) + '" y="' + ly.toFixed(1) + '" fill="#e8eefc" font-size="11.5" font-weight="700" text-anchor="' + anchor + '">' + esc(r.name) + '</text>');
    });
    parts.push('</svg>');
    var wrap = el('div', { class: 'panel' },
      el('h3', { text: 'Size vs launch probability' }),
      el('p', { class: 'note', text: 'Each dot is a ranked protocol; dot size grows with expected value. The top-right is the crowded end: big and likely, but diluted.' }));
    var sw = el('div', { class: 'scatter-wrap' });
    sw.innerHTML = parts.join('');
    wrap.appendChild(sw);
    wrap.appendChild(el('div', { class: 'legend' },
      el('span', null, el('span', { class: 'sw', style: 'background:#3ddc97' }), 'Watchlist (house floor)'),
      el('span', null, el('span', { class: 'sw', style: 'background:#7dd3fc' }), 'Core pre-token'),
      el('span', null, el('span', { class: 'sw', style: 'background:#fbbf24' }), 'Adjacent (bridge/staking)')));
    return wrap;
  }
  function charts() {
    return el('section', null,
      el('div', { class: 'section-head' },
        el('h2', { text: 'The board at a glance' }),
        el('p', { text: 'Category depth and the size/probability trade-off behind the ranking.' })),
      el('div', { class: 'charts' }, categoryChart(), scatterChart()));
  }

  // ---------------------------------------------------------- controls + table
  function controls() {
    var categories = Array.from(new Set(DATA.rows.map(function (r) { return r.category || 'Other'; }))).sort();
    var chains = Array.from(new Set(DATA.rows.flatMap(function (r) { return r.chains || []; }))).sort();
    var search = el('input', { type: 'search', id: 'q', placeholder: 'Search name, category, chain', value: state.q, 'aria-label': 'Search the board' });
    search.addEventListener('input', function () { state.q = search.value; state.shown = 50; writeHash(); renderBoard(); });
    var catSel = el('select', { id: 'cat', 'aria-label': 'Filter by category' },
      el('option', { value: 'all', text: 'All categories' }),
      categories.map(function (c) { return el('option', { value: c, text: c, selected: c === state.category ? 'selected' : null }); }));
    catSel.addEventListener('change', function () { state.category = catSel.value; state.shown = 50; writeHash(); renderBoard(); });
    var chainSel = el('select', { id: 'chain', 'aria-label': 'Filter by chain' },
      el('option', { value: 'all', text: 'All chains' }),
      chains.map(function (c) { return el('option', { value: c, text: c, selected: c === state.chain ? 'selected' : null }); }));
    chainSel.addEventListener('change', function () { state.chain = chainSel.value; state.shown = 50; writeHash(); renderBoard(); });
    var tiers = [['all', 'All tiers'], ['watchlist', 'Watchlist'], ['early', 'Early gems'], ['adjacent', 'Adjacent']];
    var seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Filter by tier' },
      tiers.map(function (t) {
        return el('button', { type: 'button', 'aria-pressed': state.tier === t[0] ? 'true' : 'false', text: t[1], onclick: function () { state.tier = t[0]; state.shown = 50; writeHash(); render(); } });
      }));
    var sortSel = el('select', { id: 'sort', 'aria-label': 'Sort the board' },
      [['ev', 'Expected value'], ['fdv', 'Implied FDV'], ['p', 'P(launch)'], ['score', 'EV score'], ['tvl', 'TVL'], ['momentum', 'Momentum 7d'], ['age', 'Age'], ['name', 'Name']]
        .map(function (o) { return el('option', { value: o[0], text: o[1], selected: o[0] === state.sort ? 'selected' : null }); }));
    sortSel.addEventListener('change', function () { state.sort = sortSel.value; state.dir = state.sort === 'name' || state.sort === 'age' ? 1 : -1; writeHash(); renderBoard(); });
    var dirBtn = el('button', { class: 'btn', type: 'button', text: state.dir < 0 ? 'High to low' : 'Low to high', onclick: function () { state.dir = -state.dir; render(); } });
    var range = el('input', { type: 'range', id: 'minp', min: '0', max: '0.9', step: '0.05', value: String(state.minP), 'aria-label': 'Minimum launch probability' });
    var rangeVal = el('span', { class: 'num', text: fmtProb(state.minP) });
    range.addEventListener('input', function () { state.minP = Number(range.value); rangeVal.textContent = fmtProb(state.minP); state.shown = 50; renderBoard(); });
    var reset = el('button', { class: 'btn', type: 'button', text: 'Reset', onclick: function () {
      state = { q: '', category: 'all', chain: 'all', tier: 'all', sort: 'ev', dir: -1, minP: 0, selected: state.selected, shown: 50 };
      writeHash(); render();
    } });
    return el('div', { class: 'controls', id: 'board-controls' },
      el('div', { class: 'field' }, el('label', { for: 'q', text: 'Search' }), search),
      el('div', { class: 'field' }, el('label', { for: 'cat', text: 'Category' }), catSel),
      el('div', { class: 'field' }, el('label', { for: 'chain', text: 'Chain' }), chainSel),
      el('div', { class: 'field' }, el('span', { class: 'lab', text: 'Tier' }), seg),
      el('div', { class: 'field' }, el('label', { for: 'sort', text: 'Sort by' }), el('div', { style: 'display:flex;gap:6px' }, sortSel, dirBtn)),
      el('div', { class: 'field' }, el('label', { for: 'minp', text: 'Min P(launch)' }), el('div', { style: 'display:flex;gap:8px;align-items:center' }, range, rangeVal)),
      el('div', { class: 'field' }, el('span', { class: 'lab', text: 'Filters' }), reset),
      el('span', { class: 'count', id: 'board-count', text: '' }));
  }
  function sortHeader(key, label) {
    var active = state.sort === key;
    return el('th', { scope: 'col' },
      el('button', { type: 'button', onclick: function () {
        if (state.sort === key) state.dir = -state.dir;
        else { state.sort = key; state.dir = key === 'name' || key === 'age' ? 1 : -1; }
        writeHash(); render();
      } }, label + (active ? (state.dir < 0 ? ' \u2193' : ' \u2191') : '')));
  }
  function boardTable() {
    var list = sorted(filtered());
    var count = document.getElementById('board-count');
    if (count) count.textContent = list.length + ' of ' + DATA.board_size + ' shown';
    if (!list.length) {
      return el('div', { class: 'table-panel' }, el('div', { class: 'empty' },
        el('h3', { text: 'No protocol matches those filters' }),
        el('p', { text: 'Loosen the search, tier or minimum probability to see the board again.' }),
        el('button', { class: 'btn primary', type: 'button', text: 'Clear filters', onclick: function () {
          state.q = ''; state.category = 'all'; state.chain = 'all'; state.tier = 'all'; state.minP = 0; writeHash(); render();
        } })));
    }
    var maxEv = list[0].implied_value_usd || 1;
    var tbody = el('tbody');
    list.slice(0, state.shown).forEach(function (r) {
      var momCls = r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg';
      tbody.appendChild(el('tr', {
        'data-selected': state.selected === r.slug ? 'true' : 'false', tabindex: '0',
        onclick: function () { openDetail(r.slug); },
        onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(r.slug); } },
      },
        el('td', { class: 'rank' }, el('b', { text: String(r.rank) })),
        el('td', null,
          el('div', { class: 'pname' }, r.name, ' ', badges(r)),
          el('div', { class: 'psub', text: (r.category || 'Other') + ' · ' + chainsText(r, 3) })),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + momCls, text: fmtPct(r.change_7d) }),
        el('td', { class: 'num', text: fmtAge(r.age_days) }),
        el('td', { class: 'num', text: fmtUsd(r.model.fdv_usd) }),
        el('td', null, bar(r.model.p_launch), el('span', { class: 'num', text: fmtProb(r.model.p_launch) })),
        el('td', { class: 'num', text: r.model.farmability.toFixed(2) }),
        el('td', null, bar(r.implied_value_usd / maxEv, 'evbar'), el('span', { class: 'num', style: 'font-weight:800', text: fmtUsd(r.implied_value_usd) })),
        el('td', null, el('span', { class: 'score' + (r.model.score >= 70 ? ' hi' : ''), text: String(r.model.score) }))));
    });
    var panel = el('div', { class: 'table-panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { text: 'Protocols that record no token, ranked by expected value (implied FDV x P(launch) x farmability). Select a row for its breakdown and farm plan.' }),
          el('thead', null, el('tr', null,
            sortHeader('ev', 'Rank'), sortHeader('name', 'Protocol'), sortHeader('tvl', 'TVL'),
            sortHeader('momentum', '7d'), sortHeader('age', 'Age'), sortHeader('fdv', 'Implied FDV'),
            sortHeader('p', 'P(launch)'), el('th', { scope: 'col', text: 'Farm' }),
            sortHeader('ev', 'Expected value'), sortHeader('score', 'Score'))),
          tbody)));
    if (list.length > state.shown) {
      panel.appendChild(el('div', { class: 'more' },
        el('button', { class: 'btn', type: 'button', text: 'Show 50 more', onclick: function () { state.shown += 50; renderBoard(); } }),
        el('button', { class: 'btn primary', type: 'button', text: 'Show all ' + list.length, onclick: function () { state.shown = list.length; renderBoard(); } })));
    }
    return panel;
  }
  function renderBoard() {
    var slot = document.getElementById('board-slot');
    if (!slot) { render(); return; }
    slot.textContent = '';
    slot.appendChild(boardTable());
  }

  // ---------------------------------------------------------- detail drawer
  var scrim = el('div', { class: 'scrim', onclick: function () { closeDetail(); } });
  var drawer = el('aside', { class: 'drawer', id: 'detail', 'aria-label': 'Protocol detail' });
  function compRow(label, frac, valText) {
    return el('div', { class: 'comp' },
      el('span', { class: 'cname', text: label }), bar(frac), el('span', { class: 'cval', text: valText }));
  }
  function whyRank(r) {
    var m = r.model;
    var drivers = [
      ['category propensity', m.p_category], ['size', m.p_size], ['age', m.p_age],
      ['momentum', m.p_momentum], ['chain footprint', m.p_chains],
    ].sort(function (a, b) { return b[1] - a[1]; });
    var text = 'Ranks #' + r.rank + ' of ' + DATA.board_size + ' on a ' + fmtUsd(m.fdv_usd) + ' implied FDV (' +
      m.multiple.toFixed(2) + 'x from ' + m.peer_count + ' ' + (r.category || 'Other') + ' peer' + (m.peer_count === 1 ? '' : 's') +
      ') with a ' + fmtProb(m.p_launch) + ' launch probability led by ' + drivers[0][0] + ' (' + fmtProb(drivers[0][1]) + ') and ' +
      drivers[1][0] + ' (' + fmtProb(drivers[1][1]) + '). Farmability ' + m.farmability.toFixed(2) +
      (m.farmability < 0.55 ? ' reflects heavy dilution at ' + fmtUsd(r.tvl_usd) + ' of TVL.' : ' keeps most of the value capturable at ' + fmtUsd(r.tvl_usd) + ' of TVL.');
    if (m.tier_haircut < 1) text += ' A x' + m.tier_haircut + ' tier haircut is applied (bridge/staking or versioned-deployment uncertainty).';
    if (r.risk_flags.length) text += ' Flagged: ' + r.risk_flags[0].charAt(0).toLowerCase() + r.risk_flags[0].slice(1) + '.';
    return text;
  }
  function parseStep(s) {
    var costAt = s.indexOf(' Cost: ');
    var timeAt = s.indexOf(' Time: ');
    if (costAt < 0 || timeAt < 0) return { action: s, cost: null, time: null };
    return {
      action: s.slice(0, costAt),
      cost: s.slice(costAt + 7, timeAt).replace(/\.$/, ''),
      time: s.slice(timeAt + 7).replace(/\.$/, ''),
    };
  }
  function openDetail(slug) {
    var r = bySlug[slug];
    if (!r) return;
    state.selected = slug;
    writeHash();
    var m = r.model, w = DATA.model.weights;
    var recomputed = Math.max(1, Math.round(m.fdv_usd * m.p_launch * m.farmability));
    drawer.textContent = '';
    drawer.appendChild(el('button', { class: 'btn close', type: 'button', text: 'Close', 'aria-label': 'Close details', onclick: function () { closeDetail(); } }));
    drawer.appendChild(el('div', { class: 'd-rank', text: 'RANK #' + r.rank + ' · SCORE ' + m.score + ' / 100' }));
    drawer.appendChild(el('h2', { text: r.name }));
    drawer.appendChild(el('div', { class: 'sub' }, (r.category || 'Other') + ' · ' + (r.chains.length ? r.chains.join(', ') : 'chain unrecorded') + ' ', badges(r)));
    drawer.appendChild(el('div', { class: 'd-ev' },
      el('div', { class: 'sub', text: 'Expected value (board value)' }),
      el('div', { class: 'big', text: fmtUsd(r.implied_value_usd) }),
      el('div', { class: 'eq' },
        'FDV ', el('b', { text: fmtUsd(m.fdv_usd) }), ' x P(launch) ', el('b', { text: fmtProb(m.p_launch) }),
        ' x farmability ', el('b', { text: m.farmability.toFixed(2) }), ' = ', el('b', { text: fmtUsd(r.implied_value_usd) }),
        el('br'), 'Recomputed in this page: ' + fmtUsd(recomputed) + (recomputed === r.implied_value_usd ? ' — matches board.json.' : ' — differs from board.json (stale data).'))));
    drawer.appendChild(el('div', { class: 'why', text: whyRank(r) }));
    var pSec = el('section', { class: 'd-sec' }, el('h3', { text: 'P(launch) breakdown' }));
    pSec.appendChild(compRow('Category (' + w.category + ')', m.p_category, fmtProb(m.p_category)));
    pSec.appendChild(compRow('Size (' + w.size + ')', m.p_size, fmtProb(m.p_size)));
    pSec.appendChild(compRow('Age (' + w.age + ')', m.p_age, fmtProb(m.p_age)));
    pSec.appendChild(compRow('Momentum (' + w.momentum + ')', m.p_momentum, fmtProb(m.p_momentum)));
    pSec.appendChild(compRow('Chains (' + w.chains + ')', m.p_chains, fmtProb(m.p_chains)));
    if (m.tier_haircut < 1) pSec.appendChild(compRow('Tier haircut', m.tier_haircut, 'x' + m.tier_haircut));
    pSec.appendChild(compRow('P(launch)', m.p_launch, fmtProb(m.p_launch)));
    drawer.appendChild(pSec);
    var fSec = el('section', { class: 'd-sec' }, el('h3', { text: 'Implied FDV inputs' }));
    fSec.appendChild(el('div', { class: 'facts-grid' },
      el('div', { class: 'fact' }, el('span', { text: 'TVL' }), el('b', { text: fmtUsd(r.tvl_usd) })),
      el('div', { class: 'fact' }, el('span', { text: 'Category multiple' }), el('b', { text: m.multiple.toFixed(2) + 'x' })),
      el('div', { class: 'fact' }, el('span', { text: 'Peers measured' }), el('b', { text: String(m.peer_count) })),
      el('div', { class: 'fact' }, el('span', { text: 'Size factor' }), el('b', { text: m.size_factor.toFixed(2) + 'x' })),
      el('div', { class: 'fact' }, el('span', { text: '7d momentum' }), el('b', { class: r.change_7d !== null && r.change_7d >= 0 ? 'pos' : 'neg', text: fmtPct(r.change_7d) })),
      el('div', { class: 'fact' }, el('span', { text: 'Age, no token' }), el('b', { text: fmtAge(r.age_days) + (r.listed_at ? ' · since ' + r.listed_at : '') }))));
    var catStat = DATA.categories.filter(function (c) { return c.category === (r.category || 'Other'); })[0];
    if (catStat) fSec.appendChild(el('p', { class: 'sub', style: 'margin-top:10px', text: 'Category context: ' + catStat.rows + ' ranked ' + catStat.category + ' protocols, median EV ' + fmtUsd(catStat.median_ev_usd) + '; multiple from ' + catStat.peers + ' token-bearing peer' + (catStat.peers === 1 ? '' : 's') + ' (market median ' + DATA.global_multiple + 'x).' }));
    drawer.appendChild(fSec);
    var rSec = el('section', { class: 'd-sec' }, el('h3', { text: 'Risk flags' }));
    if (r.risk_flags.length) {
      rSec.appendChild(el('ul', { class: 'flags' }, r.risk_flags.map(function (f) { return el('li', { text: f }); })));
    } else {
      rSec.appendChild(el('ul', { class: 'flags' }, el('li', { class: 'ok', text: 'No flags from the snapshot fields: momentum, age, chains and crowding all read clean.' })));
    }
    drawer.appendChild(rSec);
    var sSec = el('section', { class: 'd-sec' }, el('h3', { text: 'Farm plan' }));
    var ol = el('ol', { class: 'steps' });
    r.farm_steps.forEach(function (s) {
      var p = parseStep(s);
      ol.appendChild(el('li', null, p.action,
        el('div', { class: 'meta' },
          p.cost ? el('span', null, 'Cost ', el('b', { text: p.cost })) : null,
          p.time ? el('span', null, 'Time ', el('b', { text: p.time })) : null)));
    });
    sSec.appendChild(ol);
    sSec.appendChild(el('p', { class: 'sub', style: 'margin-top:10px', text: 'Plans are generated from the protocol\u2019s category, chains, TVL tier and age — the same steps board.json carries for this row. An airdrop is never guaranteed; farm only capital you can leave deployed for the full hold.' }));
    drawer.appendChild(sSec);
    scrim.classList.add('open');
    drawer.classList.add('open');
    drawer.scrollTop = 0;
    var closeBtn = drawer.querySelector('.close');
    if (closeBtn) closeBtn.focus();
    renderBoard();
  }
  function closeDetail() {
    state.selected = null;
    writeHash();
    scrim.classList.remove('open');
    drawer.classList.remove('open');
    renderBoard();
  }

  // ---------------------------------------------------------- safety, peers, footer
  function safety() {
    var cards = [
      ['One wallet, sustained use', 'Eligibility snapshots reward wallets with months of genuine activity. One consistent wallet per protocol beats a cluster of one-shot wallets, which sybil filters are built to remove.'],
      ['Vary amounts and timing', 'Identical deposits at identical times read as a script. Vary sizes, days and actions (deposit, borrow, swap, vote) so the history looks like a person using the product.'],
      ['Never pay to claim', 'A real airdrop claim costs only gas. Any page asking for a "claim fee", a seed phrase, or an approval to spend your tokens is a drainer, however official it looks.'],
      ['Verify links from official docs', 'Reach claim and points pages from the protocol\u2019s own site or documentation, never from search ads, DMs or reply threads. Bookmark the official page on day one.'],
      ['Size for a zero airdrop', 'Most farmed protocols may never launch, and TVL can fall while you wait. Deploy only capital you can leave untouched for the full hold, and set your exit rule before you enter.'],
      ['Keep a farm log', 'Record wallet, dates, amounts and transaction hashes for every position. The log proves duration, stops you farming the same protocol twice, and makes unwinding clean.'],
    ];
    return el('section', null,
      el('div', { class: 'section-head' },
        el('h2', { text: 'How to farm safely' }),
        el('p', { text: 'The habits that separate eligible farmers from filtered-out sybils and scam victims.' })),
      el('div', { class: 'safe' }, cards.map(function (c) {
        return el('div', { class: 'scard' }, el('h3', { text: c[0] }), el('p', { text: c[1] }));
      })));
  }
  function peers() {
    var liveBody = el('tbody');
    DATA.live.forEach(function (r) {
      liveBody.appendChild(el('tr', null,
        el('td', null, el('span', { class: 'pname', text: r.name }), el('div', { class: 'psub', text: (r.category || 'Other') })),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num', text: fmtUsd(r.mcap_usd) }),
        el('td', { class: 'num', text: r.multiple === null ? 'n/a' : r.multiple.toFixed(2) + 'x' })));
    });
    var catBody = el('tbody');
    DATA.categories.slice(0, 14).forEach(function (c) {
      catBody.appendChild(el('tr', null,
        el('td', { text: c.category }),
        el('td', { class: 'num', text: String(c.peers) }),
        el('td', { class: 'num', text: c.multiple.toFixed(2) + 'x' }),
        el('td', { class: 'num', text: String(c.rows) }),
        el('td', { class: 'num', text: fmtUsd(c.median_ev_usd) })));
    });
    return el('section', null,
      el('div', { class: 'section-head' },
        el('h2', { text: 'The market\u2019s own multiples' }),
        el('p', { text: 'Protocols whose token already trades are never ranked; they are the measuring stick. Category multiples are medians of these peers\u2019 mcap/TVL, shrunk toward the ' + DATA.global_multiple + 'x market median.' })),
      el('div', { class: 'peers' },
        el('div', { class: 'panel' }, el('h3', { text: 'Live-token peers (largest market caps)' }),
          el('div', { class: 'table-wrap' }, el('table', null,
            el('thead', null, el('tr', null, el('th', { text: 'Protocol' }), el('th', { text: 'TVL' }), el('th', { text: 'Market cap' }), el('th', { text: 'mcap/TVL' }))),
            liveBody))),
        el('div', { class: 'panel' }, el('h3', { text: 'Category multiples used' }),
          el('div', { class: 'table-wrap' }, el('table', null,
            el('thead', null, el('tr', null, el('th', { text: 'Category' }), el('th', { text: 'Peers' }), el('th', { text: 'FDV mult.' }), el('th', { text: 'Rows' }), el('th', { text: 'Median EV' }))),
            catBody)))));
  }
  function footer() {
    return el('footer', null,
      el('div', null, el('b', { text: 'Data: ' }), DATA.source + ' · snapshot as of ' + DATA.as_of + ' · watchlist floor ' + fmtUsd(DATA.floor_usd) + ' TVL.'),
      el('div', { text: 'Implied FDV, P(launch) and expected value are model estimates derived from the snapshot\u2019s fields, not prices, predictions or promises. "Records no token" describes the snapshot\u2019s record; a protocol may have a token its record does not carry. Airdrops are never guaranteed and this page is not financial advice.' }),
      el('div', { text: 'Model ' + DATA.model_version + ': EV = FDV x P(launch) x farmability, computed identically for every row by lib/model.ts and recomputed in this page for the open protocol. Tokens that already trade are shown only as peers, never ranked.' }));
  }

  // ---------------------------------------------------------- render
  function render() {
    app.textContent = '';
    var shell = el('div', { class: 'shell' });
    shell.appendChild(topBar());
    shell.appendChild(hero());
    shell.appendChild(methodology());
    shell.appendChild(picks());
    shell.appendChild(charts());
    shell.appendChild(el('div', { class: 'section-head' },
      el('h2', { text: 'The board' }),
      el('p', { text: DATA.board_size + ' protocols that record no token: all ' + DATA.watchlist_size + ' watchlist protocols, ' + DATA.early_size + ' early protocols below the $50M floor, and ' + DATA.adjacent_size + ' adjacent bridge/staking protocols ranked with a haircut. Filter, sort, and open any row.' })));
    shell.appendChild(controls());
    var slot = el('div', { id: 'board-slot' });
    shell.appendChild(slot);
    shell.appendChild(safety());
    shell.appendChild(peers());
    shell.appendChild(footer());
    app.appendChild(shell);
    app.appendChild(scrim);
    app.appendChild(drawer);
    app.setAttribute('aria-busy', 'false');
    slot.appendChild(boardTable());
    if (state.selected && bySlug[state.selected]) openDetail(state.selected);
    if (state.scrollToBoard) {
      state.scrollToBoard = false;
      var c = document.getElementById('board-controls');
      if (c) c.scrollIntoView();
    }
  }
  readHash();
  render();
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && state.selected) closeDetail();
  });
})();
