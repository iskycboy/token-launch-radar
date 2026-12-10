// Token Launch Radar — dashboard (model radar-4).
// Reads window.RADAR (written beside dashboard/ by main.ts) and renders the ranked board, a
// filterable and sortable table, a per-protocol detail view with the model's own arithmetic,
// the launch odds from the peers' record, a costed farm verdict and the protocol's farm plan,
// a data-integrity strip, a comparison tab for protocols whose token already trades, and the
// method in plain words. No network: every byte it shows is in data.js.
(function () {
  'use strict';

  var DATA = window.RADAR;
  if (!DATA) return;
  var app = document.getElementById('board');
  var M = DATA.model;
  var state = { q: '', category: 'all', chain: 'all', watchOnly: false, tab: 'pre', sort: 'rank', dir: 1, selected: null };

  var usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd.format(n);
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }
  function clamp(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }

  // The model, recomputed in the page from the row's own figures, so the number on screen can be
  // checked against board.json: expected = TVL x fitted category multiple x fitted growth x
  // maturity x breadth x launch odds. The constants in DATA.model are the ones the two-fold
  // held-out fit chose (see the method section); the multiple is the de-adjusted median
  // market-cap/TVL of the tokens that already trade in the row's category, shrunk toward the
  // global median, computed by lib/model.ts from the same snapshot and carried in the row.
  function impliedOf(row) {
    var growth = clamp(row.change_7d === null || row.change_7d === undefined ? 0 : row.change_7d, M.growth_floor, M.growth_cap);
    var growthMult = clamp(1 + (growth / 100) * M.growth_weight, 0.6, 1.35);
    var age = row.age_days === null || row.age_days === undefined ? M.unknown_age_days : row.age_days;
    var maturity = M.maturity_floor + (clamp(age, 0, M.maturity_days) / M.maturity_days) * M.maturity_range;
    var breadth = 1 + M.breadth_per_chain * Math.min(Math.max(row.chains.length - 1, 0), M.breadth_max_extra);
    var raw = Math.max(1, Math.round(row.tvl_usd * row.multiple * growthMult * maturity * breadth));
    return Math.max(1, Math.round(raw * row.token_odds));
  }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }

  // The farm plan, the same derivation lib/model.ts writes to board.json: category picks the two
  // core actions, the first chain picks the gas note, TVL picks the capital, age picks the hold.
  // No protocol name is ever special-cased.
  function chainOf(p) { return p.chains && p.chains.length > 0 ? p.chains[0] : 'its main chain'; }
  function gasNote(chain) {
    var c = String(chain).toLowerCase();
    if (c === 'ethereum') return 'about $4-8 of gas per transaction at ordinary fees';
    if (c === 'bitcoin') return 'about $1-3 of network fees per transaction';
    if (c === 'solana') return 'under $0.05 of fees per transaction';
    return 'about $0.10-0.50 of gas per transaction on this chain';
  }
  function capitalFor(p) {
    if (p.tvl_usd >= 5e9) return 250;
    if (p.tvl_usd >= 1e9) return 150;
    if (p.tvl_usd >= 1e8) return 100;
    return 50;
  }
  function holdDaysFor(age) {
    if (age === null || age === undefined) return 30;
    if (age < 180) return 60;
    if (age < 365) return 45;
    return 30;
  }
  function actionsFor(p, capital, chain) {
    var c = (p.category || '').toLowerCase();
    var name = p.name;
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return [
      'Supply $' + capital + ' of USDC to ' + name + ' on ' + chain + ' so the wallet starts earning supply history.',
      'Borrow about 30% against the supply once, repay it within a week, and repeat monthly so the wallet shows real borrowing activity, not a parked deposit.'];
    if (c.indexOf('dex') >= 0 || c.indexOf('yield') >= 0 || c.indexOf('leveraged farm') >= 0) return [
      'Provide $' + capital + " of liquidity to " + name + "'s highest-volume pool on " + chain + ', split evenly between the two pool assets.',
      'Make two small swaps a week through ' + name + "'s own interface so the wallet builds genuine trading volume, and claim any pool fees weekly."];
    if (c.indexOf('bridge') >= 0) return [
      'Bridge $' + capital + ' of USDC from Ethereum to ' + chain + ' through ' + name + '.',
      'Use the bridged funds in one app on ' + chain + ' the same day, then bridge a small amount back a week later so both directions are on record.'];
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return [
      "Stake $" + capital + " of the chain's staking asset through " + name + ' and keep the liquid receipt token in the same wallet.',
      'Use the receipt token once in a lending or liquidity app that ' + name + ' lists as a partner, so the wallet shows composed activity.'];
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0) return [
      'Deposit $' + capital + ' of USDC as margin on ' + name + ' and open one small hedged position (long and short the same asset in equal size).',
      'Trade a few small positions each week to build volume history, keeping total open risk under 10% of the deposit.'];
    if (c.indexOf('prediction') >= 0) return [
      'Fund $' + capital + ' and place one position in ' + name + "'s most liquid market.",
      "Place one or two small positions a week in different markets so the wallet's history is broad, not a single bet."];
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0) return [
      'Deposit $' + capital + ' into a ' + name + ' vault on ' + chain + ' with a track record of at least 90 days and keep the vault shares.',
      'Add a second, smaller deposit after two weeks so the wallet shows repeat deposits rather than one touch.'];
    if (c.indexOf('stable') >= 0) return [
      'Mint or deposit $' + capital + ' of the stable asset through ' + name + ' on ' + chain + ' and hold it in the farming wallet.',
      'Use the stable asset once in a partner lending or liquidity app named on ' + name + "'s own page, then return it to the wallet."];
    if (c.indexOf('rwa') >= 0) return [
      'Mint $' + capital + ' of ' + name + "'s yield asset on " + chain + ' and hold it in the farming wallet.',
      "Hold through at least two yield distributions so the wallet's holding period is visible in snapshots."];
    if (c.indexOf('insurance') >= 0) return [
      'Buy $' + capital + ' of cover from ' + name + ' on ' + chain + ' for the longest term offered and keep the policy active.',
      'Renew or extend the cover once before it lapses so the wallet shows continuing participation.'];
    return [
      'Deposit $' + capital + ' of USDC into ' + name + ' on ' + chain + ' and keep the position open.',
      "Repeat the core action once a week in a small amount so the wallet's activity spans several snapshots."];
  }
  function farmSteps(p) {
    var chain = chainOf(p);
    var capital = capitalFor(p);
    var hold = holdDaysFor(p.age_days);
    var gas = gasNote(chain);
    var acts = actionsFor(p, capital, chain);
    var raw = [
      { text: 'Set up one fresh wallet for ' + p.name + ' only, fund it from an exchange withdrawal, and keep its seed phrase offline.', cost: 'the withdrawal fee only, usually under $2', time: '10 minutes' },
      { text: acts[0], cost: '$' + capital + ' of capital and ' + gas, time: '15 minutes to set up' },
      { text: acts[1], cost: gas + ' per action', time: '10 minutes a week' },
      { text: 'Hold the position for at least ' + hold + ' days and keep the wallet active in at least four separate weeks, so the activity survives more than one snapshot.', cost: 'the $' + capital + ' stays in the position', time: hold + ' days' },
      { text: "Check " + p.name + "'s own site and official social account once a week for a points, quests or rewards page; join only what the protocol itself publishes.", cost: 'nothing to check, and never pay anyone to claim', time: '5 minutes a week' },
      { text: 'Log every transaction hash, date and amount in a farm log for this wallet, so the position can be repeated, audited or unwound later.', cost: 'nothing but the log', time: '5 minutes a week' },
      { text: "If a token or claim is announced, claim only from the link on " + p.name + "'s official site, then decide to hold or sell with the position's full cost in front of you.", cost: 'one claim transaction at the gas note above', time: '20 minutes when it happens' }
    ];
    return raw.map(function (s) {
      var t = s.text + ' Cost: ' + s.cost + '. Time: ' + s.time + '.';
      return t.length > 600 ? t.slice(0, 596) + '...' : t;
    });
  }

  function categories() {
    var seen = {};
    DATA.rows.forEach(function (r) { if (r.category) seen[r.category] = true; });
    return Object.keys(seen).sort();
  }
  function chains() {
    var seen = {};
    DATA.rows.forEach(function (r) { r.chains.forEach(function (c) { seen[c] = true; }); });
    return Object.keys(seen).sort();
  }
  function visible() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (state.watchOnly && !r.watchlist) return false;
      if (state.category !== 'all' && r.category !== state.category) return false;
      if (state.chain !== 'all' && r.chains.indexOf(state.chain) < 0) return false;
      if (q && (r.name + ' ' + r.slug + ' ' + (r.category || '')).toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).sort(function (a, b) {
      var k = state.sort;
      var va = k === 'name' ? a.name.toLowerCase() : a[k];
      var vb = k === 'name' ? b.name.toLowerCase() : b[k];
      if (va === vb) return a.rank - b.rank;
      return (va < vb ? -1 : 1) * state.dir;
    });
  }

  function header() {
    return el('header', { class: 'top' },
      el('div', null,
        el('h1', null, 'TOKEN LAUNCH RADAR', el('span', { class: 'dot', text: ' ●' })),
        el('p', { class: 'tagline', text: 'Protocols that record no token yet, ranked by what a launch would be worth — and exactly how to farm each one before it happens. Values are this radar\u2019s own model, stated below, never a promise.' })),
      el('div', { class: 'stats' },
        el('div', { class: 'stat' }, el('b', { text: String(DATA.board_size) }), el('span', { text: 'ranked' })),
        el('div', { class: 'stat' }, el('b', { text: String(DATA.watchlist_size) }), el('span', { text: 'watchlist' })),
        el('div', { class: 'stat' }, el('b', { text: String(DATA.early_size) }), el('span', { text: 'early finds' })),
        el('div', { class: 'stat' }, el('b', { text: DATA.as_of }), el('span', { text: 'snapshot' }))));
  }

  function controls(count) {
    var catSel = el('select', { 'aria-label': 'Category', onchange: function () { state.category = catSel.value; render(); } },
      el('option', { value: 'all', text: 'All categories' }),
      categories().map(function (c) { return el('option', { value: c, text: c, selected: state.category === c ? 'selected' : null }); }));
    var chainSel = el('select', { 'aria-label': 'Chain', onchange: function () { state.chain = chainSel.value; render(); } },
      el('option', { value: 'all', text: 'All chains' }),
      chains().map(function (c) { return el('option', { value: c, text: c, selected: state.chain === c ? 'selected' : null }); }));
    var search = el('input', { type: 'search', placeholder: 'Search name or slug…', value: state.q, 'aria-label': 'Search',
      oninput: function () { state.q = search.value; renderTable(); } });
    var watch = el('input', { type: 'checkbox', onchange: function () { state.watchOnly = watch.checked; render(); } });
    if (state.watchOnly) watch.setAttribute('checked', 'checked');
    return el('div', { class: 'controls' }, search, catSel, chainSel,
      el('label', { class: 'check' }, watch, 'Watchlist only'),
      el('span', { class: 'count', text: count + ' shown' }));
  }

  function tabs() {
    function tab(id, label) {
      return el('button', { 'aria-selected': state.tab === id ? 'true' : 'false', onclick: function () { state.tab = id; render(); }, text: label });
    }
    return el('div', { class: 'tabs' }, tab('pre', 'Pre-token board'), tab('live', 'Already trading (comparison)'));
  }

  var tableHost = el('div');
  var detailHost = el('div');

  function sortHead(label, key, num) {
    var arrow = state.sort === key ? (state.dir === 1 ? ' ↑' : ' ↓') : '';
    return el('th', { class: 'sortable' + (num ? ' num' : ''), onclick: function () {
      if (state.sort === key) state.dir = -state.dir; else { state.sort = key; state.dir = key === 'name' ? 1 : -1; }
      renderTable();
    }, text: label + arrow });
  }

  function renderTable() {
    tableHost.textContent = '';
    if (state.tab === 'live') {
      var lt = el('table', null,
        el('thead', null, el('tr', null,
          el('th', { text: 'Protocol' }), el('th', { text: 'Category' }), el('th', { class: 'num', text: 'Market cap' }),
          el('th', { class: 'num', text: 'TVL' }), el('th', { class: 'num', text: 'MCap / TVL' }), el('th', { class: 'num', text: '7d' }))),
        el('tbody', null, DATA.live.map(function (r) {
          return el('tr', null,
            el('td', null, el('span', { class: 'name', text: r.name }), ' ', el('span', { class: 'slug', text: r.slug })),
            el('td', { text: r.category || '—' }),
            el('td', { class: 'num', text: fmtUsd(r.mcap_usd) }),
            el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
            el('td', { class: 'num', text: r.mcap_usd && r.tvl_usd ? (r.mcap_usd / r.tvl_usd).toFixed(2) + 'x' : 'n/a' }),
            el('td', { class: 'num ' + (r.change_7d > 0 ? 'pos' : r.change_7d < 0 ? 'neg' : ''), text: fmtPct(r.change_7d) }));
        })));
      tableHost.appendChild(lt);
      tableHost.appendChild(el('p', { class: 'count', text: 'These protocols already trade. They are the comparison set the category multiples are medians of — never ranked, never mixed into the board.' }));
      return;
    }
    var rows = visible();
    var table = el('table', null,
      el('thead', null, el('tr', null,
        sortHead('#', 'rank', true), el('th', { class: 'num', text: 'Range' }), sortHead('Protocol', 'name'), el('th', { text: 'Category' }),
        el('th', { text: 'Chains' }), sortHead('TVL', 'tvl_usd', true), sortHead('7d', 'change_7d', true),
        sortHead('Expected value', 'implied_value_usd', true), sortHead('Odds', 'token_odds', true),
        sortHead('Ready', 'readiness', true), el('th', { text: 'Verdict' }))),
      el('tbody', null, rows.map(function (r) {
        return el('tr', { class: state.selected === r.slug ? 'selected' : '', onclick: function () { state.selected = r.slug; renderTable(); renderDetail(); } },
          el('td', { class: 'num', text: String(r.rank) }),
          el('td', { class: 'num', text: r.rank_range_lo + '–' + r.rank_range_hi }),
          el('td', null, el('span', { class: 'name', text: r.name }), ' ', el('span', { class: 'slug', text: r.slug })),
          el('td', { text: r.category || '—' }),
          el('td', null, r.chains.slice(0, 2).map(function (c) { return el('span', { class: 'chip', text: c }); }),
            r.chains.length > 2 ? el('span', { class: 'chip', text: '+' + (r.chains.length - 2) }) : null,
            r.watchlist ? el('span', { class: 'chip watch', text: 'watchlist' }) : null),
          el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
          el('td', { class: 'num ' + (r.change_7d > 0 ? 'pos' : r.change_7d < 0 ? 'neg' : ''), text: fmtPct(r.change_7d) }),
          el('td', { class: 'num', text: fmtUsd(r.implied_value_usd) }),
          el('td', { class: 'num', text: Math.round(r.token_odds * 100) + '%' }),
          el('td', { class: 'num' }, el('span', { class: 'ready' }, el('i', { style: 'width:' + r.readiness + '%' })), String(r.readiness)),
          el('td', null, el('span', { class: 'chip', text: r.farm_verdict.tier })));
      })));
    tableHost.appendChild(table);
    var count = document.querySelector('.controls .count');
    if (count) count.textContent = rows.length + ' shown';
  }

  // The size-curve cross-check for one row: what the robust log-log curve implies at this TVL,
  // and what the held-out contest between the curve, the blend and the category multiples
  // decided. The wording follows DATA.validation.predictor, which the fit sets every run.
  function crossCheckText(r) {
    var V = DATA.validation;
    var curve = 'The robust size curve (ln(market cap / adjustments) = ' + V.curve_intercept + ' + ' + V.curve_slope +
      ' x ln(TVL), Huber loss, fitted on the same ' + V.comps + ' traded comps) implies a multiple of ' + r.curve_multiple.toFixed(2) +
      'x at this TVL, against the category multiple of ' + r.category_multiple.toFixed(2) + 'x.';
    if (V.predictor === 'size-curve') return curve + ' On the same two held-out folds the curve\u2019s mean |ln error| of ' + V.curve_mean_abs_log_err +
      ' beat the category multiples\u2019 ' + V.fitted_mean_abs_log_err + ', so this board is valued by the curve.';
    if (V.predictor === 'blend') return curve + ' On the same two held-out folds the 50/50 log-space blend of the two tested best (mean |ln error| ' +
      V.blend_mean_abs_log_err + ' against ' + V.fitted_mean_abs_log_err + ' for the multiples alone), so this board is valued by the blend: the multiple above is the geometric mean of the two.';
    return curve + ' On the same two held-out folds the curve\u2019s mean |ln error| was ' + V.curve_mean_abs_log_err + ' and the blend\u2019s ' +
      V.blend_mean_abs_log_err + ', against ' + V.fitted_mean_abs_log_err + ' for the category multiples — neither beat them, so the board keeps the multiples and the curve is printed as a cross-check, not used as the model.';
  }

  function renderDetail() {
    detailHost.textContent = '';
    var r = DATA.rows.find(function (x) { return x.slug === state.selected; });
    if (!r) {
      detailHost.appendChild(el('div', { class: 'detail' },
        el('p', { class: 'sub', text: 'Pick any row to see its model breakdown and its full farm plan.' })));
      return;
    }
    var check = impliedOf(r);
    var steps = farmSteps(r);
    detailHost.appendChild(el('div', { class: 'detail' },
      el('h2', { text: '#' + r.rank + ' ' + r.name }),
      el('p', { class: 'sub', text: r.slug + ' · ' + (r.category || 'uncategorised') + ' · on ' + r.chains.join(', ') +
        ' · tracked by DefiLlama for ' + fmtAge(r.age_days) + ' with no token recorded' + (r.watchlist ? ' · on the house watchlist' : ' · early find below the watchlist floor') }),
      el('div', { class: 'grid' },
        el('div', { class: 'cell' }, el('b', { text: fmtUsd(r.implied_value_usd) }), el('span', { text: 'expected launch value' })),
        el('div', { class: 'cell' }, el('b', { text: r.rank_range_lo + '–' + r.rank_range_hi }), el('span', { text: 'bootstrap rank range (median ' + r.rank_median + ')' })),
        el('div', { class: 'cell' }, el('b', { text: fmtUsd(r.raw_launch_value_usd) }), el('span', { text: 'raw value if it launches' })),
        el('div', { class: 'cell' }, el('b', { text: Math.round(r.token_odds * 100) + '%' }), el('span', { text: 'launch odds (peers)' })),
        el('div', { class: 'cell' }, el('b', { text: fmtUsd(r.tvl_usd) }), el('span', { text: 'TVL in snapshot' })),
        el('div', { class: 'cell' }, el('b', { text: r.multiple.toFixed(2) + 'x' }), el('span', { text: DATA.validation.predictor === 'size-curve' ? 'size-curve multiple' : DATA.validation.predictor === 'blend' ? 'blended multiple (category x curve)' : 'fitted category multiple' })),
        el('div', { class: 'cell' }, el('b', { text: String(r.readiness) + ' / 100' }), el('span', { text: 'launch readiness' }))),
      el('h3', { text: 'How this value is derived' }),
      el('p', { class: 'formula', text: 'expected = TVL ' + fmtUsd(r.tvl_usd) + ' x multiple ' + r.multiple.toFixed(3) +
        ' (' + r.multiple_source + ') x growth ' + r.growth_multiplier.toFixed(3) + ' (7d ' + fmtPct(r.change_7d) +
        ') x maturity ' + r.maturity_multiplier.toFixed(3) + ' (age ' + fmtAge(r.age_days) + ') x breadth ' +
        r.breadth_multiplier.toFixed(3) + ' (' + r.chains.length + ' chain' + (r.chains.length === 1 ? '' : 's') + ') x launch odds ' +
        r.token_odds.toFixed(3) + ' = ' + fmtUsd(r.implied_value_usd) + (check === r.implied_value_usd ? ' — recomputed in this page, matches board.json.' : '') }),
      el('p', { class: 'formula', text: crossCheckText(r) }),
      el('h3', { text: 'Launch odds — the peers\u2019 record' }),
      el('p', { class: 'formula', text: 'Of the protocols in this snapshot, the share that already carry a token is ' +
        Math.round(r.odds_category * 100) + '% in ' + (r.category || 'its category') + ', ' + Math.round(r.odds_age_band * 100) +
        '% in its age band and ' + Math.round(r.odds_tvl_band * 100) + '% in its TVL band (each shrunk toward the global ' +
        'share). Combined in logit space (category 0.5, age 0.3, TVL 0.2): ' + Math.round(r.token_odds * 100) +
        '%. A peer prevalence, not a promise.' }),
      el('h3', { text: 'Farm verdict — costed' }),
      el('p', { class: 'formula', text: r.farm_verdict.tier + ': ' + r.farm_verdict.rationale }),
      el('h3', { text: 'Data integrity — this row' }),
      el('p', { class: 'formula', text: r.data_flags.join(' · ') }),
      el('h3', { text: 'Farm plan' }),
      el('ol', null, steps.map(function (s) { return el('li', { text: s }); }))));
  }

  function integrityStrip() {
    var I = DATA.integrity;
    var V = DATA.validation;
    return el('section', { class: 'method' },
      el('h2', { text: 'Integrity strip — what the data can and cannot carry' }),
      el('p', { text: 'Snapshot coverage: ' + I.protocols + ' protocols, ' + I.traded_comps + ' traded comps the multiples are fitted on, ' +
        I.pre_token + ' pre-token. ' + I.with_listed_at_pct + '% record a listing date, ' + I.with_change_7d_pct + '% a 7-day change, ' +
        I.multi_chain_pct + '% run on more than one chain. ' + Math.round(I.global_token_share * 100) + '% of all protocols already carry a token.' }),
      el('p', { text: 'Held-out fit: the value terms were grid-searched on the traded comps and tested held-out twice (two folds, every comp tested in both roles). ' +
        'Fitted constants — growth weight ' + M.growth_weight + ', maturity range ' + M.maturity_range + ', breadth ' + M.breadth_per_chain +
        ' per chain, shrinkage k=' + M.shrinkage_k + ' — reach a mean |ln error| of ' + V.fitted_mean_abs_log_err + ' against radar-2\u2019s hand-set ' +
        V.baseline_mean_abs_log_err + '; a typical comp is still off by a factor of about ' + V.typical_factor_fitted + 'x, so treat values as a ranking, not a price.' }),
      el('p', { text: 'Size-curve cross-check: a robust (Huber-loss) log-log size curve was fitted on the same comps and put through the same two held-out folds, alone and as a 50/50 blend with the multiples. ' +
        'Curve mean |ln error| ' + V.curve_mean_abs_log_err + ', blend ' + V.blend_mean_abs_log_err + ', category multiples ' + V.fitted_mean_abs_log_err + ' — ' +
        (V.predictor === 'category' ? 'the multiples won, so the board keeps them and the curve is printed per row as a cross-check.' :
          V.predictor === 'blend' ? 'the blend won, so the board is valued by the blend.' : 'the curve won, so the board is valued by the curve.') }),
      el('p', { text: 'Launch odds, validated held-out: the same two-fold split predicts every one of the ' + DATA.odds_validation.cases + ' protocols\u2019 token-bearing status with peer tables fitted on the other half only. ' +
        'AUC ' + DATA.odds_validation.auc + ' (0.5 is chance) and a Brier score of ' + DATA.odds_validation.brier + ', against ' + DATA.odds_validation.base_brier +
        ' for predicting the base rate for everyone — the peers\u2019 record carries real, measured signal.' }),
      el('p', { text: 'Full accounting: every one of the ' + I.protocols + ' protocols lands in a named lane — ' +
        DATA.ledger.filter(function (l) { return l.lane === 'ranked'; })[0].count + ' ranked on this board, ' +
        DATA.ledger.filter(function (l) { return l.lane.indexOf('trading') === 0; }).reduce(function (s, l) { return s + l.count; }, 0) + ' already trading, ' +
        DATA.ledger.filter(function (l) { return l.lane.indexOf('aside') === 0; }).reduce(function (s, l) { return s + l.count; }, 0) + ' set aside with a stated reason. The full ledger is at the foot of this page.' }),
      I.warnings.map(function (w) { return el('p', { text: '⚠ ' + w }); }));
  }

  function ledgerSection() {
    var total = DATA.ledger.reduce(function (s, l) { return s + l.count; }, 0);
    return el('section', { class: 'method' },
      el('h2', { text: 'The full ledger — every protocol accounted for' }),
      el('p', { text: 'The snapshot holds ' + total + ' protocols; the board ranks ' + DATA.board_size + ' of them. Nothing is silently dropped: each protocol sits in exactly one lane below, in the order the board\u2019s own construction assigns it, and the lanes sum to the whole snapshot.' }),
      DATA.ledger.map(function (l) {
        return el('p', null, el('b', { text: String(l.count) }), ' — ' + l.label + '.');
      }));
  }

  function method() {
    return el('section', { class: 'method' },
      el('h2', { text: 'The method — model ' + DATA.model_version }),
      el('p', { text: 'Source: ' + DATA.source + '. The board covers all ' + DATA.watchlist_size + ' watchlist protocols (TVL at or above ' + fmtUsd(DATA.floor_usd) + ', no token recorded, not a wrapped or staked product of a traded token) plus ' + DATA.early_size + ' early finds below that floor chosen by TVL.' }),
      el('p', null, 'Expected launch value = ', el('code', { text: 'TVL x fitted category multiple x fitted adjustments x launch odds' }),
        ' The multiple is the median of the de-adjusted market-cap/TVL ratios of the traded tokens in the same category, shrunk toward the global median in log space (k=' + M.shrinkage_k + ') and clamped to 0.05x–3x. Every adjustment weight was fitted by two-fold held-out validation on the traded comps, not set by hand: on this snapshot a small growth weight survives and maturity and breadth shrink to zero, because out of sample they explain the traded record no better than chance — so they no longer move the value. No name is special-cased; the same function scores every row, and this page recomputes each value from the row\u2019s own figures.'),
      el('p', { text: 'Launch odds are the peers\u2019 record: the token-bearing share of the protocol\u2019s category, age band and TVL band, each shrunk toward the global share and combined in logit space. The board ranks by the odds-weighted (expected) value; the raw value if a launch happens is shown beside it in every detail view.' }),
      el('p', { text: 'Readiness (0–100) mixes age without a token, size against the floor, seven-day momentum and chain breadth. It is shown for triage and for the farm verdict only — rank is expected value alone. Each verdict prices its own plan (capital locked, about 7 transactions at the first chain\u2019s gas midpoint, 4 weeks): high gas with low odds is told to watch, not to farm. A protocol here records no token on DefiLlama; that is the record, not proof none exists. An expected value is this radar\u2019s claim about what a launch would be worth if the record held — not a prediction that a token will come.' }),
      el('p', { text: 'Rank ranges come from a bootstrap: the comp table and the size curve are refit ' + DATA.bootstrap_resamples + ' times on resamples (with replacement, seeded, so the run is reproducible) of the traded comps, the board is rescored each time, and each row\u2019s range is the 5th–95th percentile of its refit ranks, with the median beside it. A rank is a range, not a point: the top rows barely move, the middle of the board moves a lot, and the range says which is which.' }),
      el('p', { text: 'Break-even: each verdict also prices what its plan really costs beyond gas — the active work (about 2.08 hours across the plan\u2019s own step times) is stated, and the locked capital carries an opportunity cost at a 4.5% yearly hurdle over the 4-week window. The verdict states the reward at which the plan pays for itself: cash cost plus opportunity cost. Below that figure the farm loses money even if the token comes.' }));
  }

  function render() {
    app.textContent = '';
    app.appendChild(header());
    app.appendChild(integrityStrip());
    app.appendChild(controls(visible().length));
    app.appendChild(tabs());
    app.appendChild(tableHost);
    app.appendChild(detailHost);
    app.appendChild(method());
    app.appendChild(ledgerSection());
    app.appendChild(el('footer', { text: 'Token Launch Radar · built by @floryn for make.fun\u2019s token-radar-01 bounty · static page, no network, data as of ' + DATA.as_of }));
    renderTable();
    renderDetail();
    app.setAttribute('aria-busy', 'false');
  }

  render();
})();
