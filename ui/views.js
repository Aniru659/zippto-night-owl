// The order of these fields matches sql/selection.sql and sql/summary.sql.
function unpack(a) {
  if (!a) return null;
  const [n, gmv, refund, rev, vc, fixed, ontime, buyers, repeats, discount, fees, riders] = a,
    cm = vc - fixed;
  return {
    n,
    gmv,
    refund,
    rev,
    vc,
    fixed,
    ontime,
    buyers,
    repeats,
    discount,
    fees,
    riders,
    cm,
    net: gmv - refund,
    aov: gmv / n,
    margin: cm / n,
    repeat: (100 * repeats) / buyers,
    otp: (100 * ontime) / n,
    refundRate: (100 * refund) / gmv,
  };
}
function selected(r, w = r.filters.week) {
  const f = r.filters;
  return unpack(r.values[[f.city, f.store, w].join('|')]);
}
function peers(r) {
  const F = r.filters;
  return Object.entries(r.values)
    .flatMap(([k, v]) => {
      const [city, store, w] = k.split('|');
      if (
        +w !== F.week ||
        (F.city === '*' ? city === '*' || store !== '*' : city !== F.city || store === '*')
      )
        return [];
      return [{ city, store, name: store === '*' ? city : store, ...unpack(v) }];
    })
    .sort((a, b) => b.margin - a.margin);
}
function nightStores() {
  return study.stores
    .filter((s) => s.night_enabled)
    .map((s) => ({ ...s, ...unpack(study.baseline[s.city + '|' + s.store_id]) }))
    .sort((a, b) => b.margin - a.margin);
}
function options(items, value) {
  return items
    .map(([key, label]) => `<option value="${key}" ${key === value ? 'selected' : ''}>${label}</option>`)
    .join('');
}
function select(label, attr, items, value, ico = '', active = false) {
  return `<div class="select ${active ? 'active' : ''} ${ico ? '' : 'sm'}">${ico ? icon(ico, 17) : ''}<select aria-label="${label}" ${attr}>${options(items, value)}</select>${icon('chevron-down', 15)}</div>`;
}
function filters() {
  const mk = (label, k, items, ico, active) =>
    select(label, 'data-filter="' + k + '"', items, f[k], ico, active);
  return `<div class="filters">
 ${mk('City', 'city', [['*', 'All cities'], ...cityList().map((x) => [x, x])], 'map-pin', f.city !== '*')}
 ${mk('Store', 'store', [['*', 'All stores'], ...storeList().map((x) => [x.store_id, x.store_id])], 'store', f.store !== '*')}
 ${mk(
   'Hour band',
   'band',
   [
     ['Night', 'Night · 00–04'],
     ['Day', 'Day · 04–24'],
     ['*', 'All hours'],
   ],
   f.band === 'Day' ? 'sun' : f.band === 'Night' ? 'moon' : 'clock-3',
   true,
 )}
 ${mk('Week', 'week', [[0, 'All 8 weeks'], ...range(8).map((i) => [i + 1, 'Week ' + (i + 1)])], 'calendar-days', !!f.week)}
 ${mk(
   'Experiment group',
   'arm',
   [
     ['*', 'Both groups'],
     ['control', 'Control'],
     ['free_delivery', 'Free delivery'],
   ],
   'flask-conical',
   f.arm !== '*',
 )}
 <button class="reset" data-action="reset" aria-label="Reset all filters">${icon('rotate-ccw', 16)}<span>Reset</span></button></div>`;
}
function title(h, sub = '', right = '') {
  return `<div class="row title"><div><h2>${h}</h2>${sub ? '<p>' + sub + '</p>' : ''}</div>${right}</div>`;
}
function intro(k, h, p, btn = '') {
  return `<section class="intro"><div><div class="cap">${k}</div><h2>${h}</h2><p>${p}</p></div>${btn}</section>`;
}
function stat(label, value, sub = '', cls = '') {
  return `<div class="panel stat"><h3>${label}</h3><b class="${cls}">${value}</b><small>${sub}</small></div>`;
}
function table(heads, rows) {
  return `<div class="table"><table><thead><tr>${heads.map((h) => '<th>' + h + '</th>').join('')}</tr></thead><tbody>${rows.map((row) => '<tr>' + row.map((td) => '<td>' + td + '</td>').join('') + '</tr>').join('')}</tbody></table></div>`;
}
function rule(label, value, cls = '', total = false) {
  return `<div class="rule ${total ? 'total' : ''}"><span>${label}</span><b class="${cls}">${value}</b></div>`;
}
const kpis = [
  ['n', 'Orders', 'shopping-bag', '#734cef', '#eee9ff', (x) => fmt(x)],
  ['gmv', 'Gross sales', 'wallet', '#119c93', '#e0f7f4', short],
  ['aov', 'Avg. order', 'receipt', '#3e84ed', '#e6f0ff', money],
  ['margin', 'Margin / order', 'trending-down', '#eb526a', '#ffe7ed', money],
  ['repeat', 'Repeat buyers', 'users-round', '#a04fe4', '#f4e8ff', pct],
  ['otp', 'On time', 'timer', '#e89a16', '#fff2d6', pct],
];
function hero(m) {
  const geo = f.store !== '*' ? f.store : f.city !== '*' ? f.city : 'All cities';
  const scope = [
    geo,
    f.week ? 'Week ' + f.week : '8 weeks',
    f.arm === '*' ? '' : f.arm === 'control' ? 'Control' : 'Free delivery',
  ]
    .filter(Boolean)
    .join(' &nbsp;·&nbsp; ');
  const name =
    f.band === 'Night' ? 'Night delivery' : f.band === 'Day' ? 'Day delivery' : 'All deliveries';
  const v = Math.abs(m.cm);
  const value = v >= 100000 ? money(v / 100000) + ' lakh' : money(v, 0);
  const isDefault = Object.keys(defaults).every((k) => defaults[k] === f[k]);
  let desc = isDefault
    ? 'Pilot ₹25 in Bengaluru. Test whether Mumbai can break even.'
    : `${money(m.rev / m.n)} net revenue less ${money((m.rev - m.vc + m.fixed) / m.n)} in costs per order.`;
  if (!isDefault && f.band === 'Night')
    desc = `${money(m.vc / m.n)} before store costs. Each order carries ${money(m.fixed / m.n)} in fixed costs.`;
  return `<section class="hero ${f.band === 'Day' ? 'sunlit' : ''}"><div class="heroText"><div class="cap">${icon(f.band === 'Day' ? 'sun' : 'moon', 15)} CFO brief &nbsp;/&nbsp; ${scope}</div>
 <h2>${name} ${m.cm < 0 ? 'lost' : 'earned'} <em>${value}</em></h2><p>${desc}</p>
 <div class="heroActions"><button class="briefBtn" data-slide="0">${icon('panel-top', 16)} Decision brief</button>
 <button ${f.band === 'Night' ? 'data-action="scenario"' : 'data-go="economics"'}>${f.band === 'Night' ? 'Explore break-even' : 'View unit economics'} ${icon('arrow-right', 16)}</button></div></div></section>`;
}
function home() {
  const m = selected(reply),
    weeks = range(8).map((i) => selected(reply, i + 1));
  if (!m)
    return (
      filters() +
      '<div class="panel empty">No delivered orders in this selection. Try another week or reset the filters.</div>'
    );
  const cards = kpis
    .map(([k, name, ico, color, tint, show], i) => {
      if (k === 'margin' && m.margin >= 0) {
        color = '#07987d';
        ico = 'trending-up';
        tint = '#e1faf3';
      }
      const ys = weeks.map((w) => w?.[k]);
      return `<button data-metric="${i}" class="card ${metric === i ? 'chosen' : ''}" title="View eight-week trend for ${name}" style="--clr:${color};--tile:${tint}"><span class="cardTitle"><span class="tile">${icon(ico, 17)}</span>${name}</span>
    <b class="${k === 'margin' ? sign(m[k]) : ''}">${show(m[k])}</b>${ys.every(Number.isFinite) ? spark(ys, color, i) : ''}</button>`;
    })
    .join('');
  const [key, name, , , tint, show] = kpis[metric],
    v = weeks.map((w) => w?.[key]);
  const chartColor = key === 'margin' && m.margin >= 0 ? '#119c93' : kpis[metric][3];
  const axis = (x) =>
    key === 'gmv'
      ? Math.max(...v) < 300000
        ? money(x / 1000, 1) + 'k'
        : money(x / 100000, 1) + 'L'
      : key === 'n'
        ? fmt(x)
        : key === 'aov' || key === 'margin'
          ? money(x, 1)
          : pct(x, 1);
  const chartBox = `<section class="panel" id="trend">${title(
    'Weekly trend',
    f.week
      ? 'Week ' + f.week + ' highlighted · Select again to clear'
      : 'Select a week to filter the overview',
    select(
      'Trend metric',
      'id="metric"',
      kpis.map((x, i) => [i, x[1]]),
      metric,
    ),
  )}
 ${v.every(Number.isFinite) ? chart({ series: [{ v, color: chartColor, area: true }], axis, labels: range(8).map((i) => 'W' + (i + 1)), active: f.week - 1, interactive: true, desc: 'Weekly ' + name, tooltip: (i) => roundDate(i * 7) + ' · ' + name + ' ' + show(v[i]) }) : '<p>Insufficient weekly observations.</p>'}
 </section>`;
  const rows = peers(reply).sort((a, b) => b[comparison] - a[comparison]),
    mx = Math.max(...rows.map((x) => Math.abs(x[comparison])));
  const cityPanel = `<section class="panel">
  ${title(
    (f.city === '*' ? 'City' : 'Store') + ' contribution',
    f.city === '*' ? 'Select a city to see its stores' : 'Select a store for its breakdown',
    '<div class="tabset"><button data-compare="margin" class="' +
      (comparison === 'margin' ? 'on' : '') +
      '">₹ / order</button><button data-compare="cm" class="' +
      (comparison === 'cm' ? 'on' : '') +
      '">Total</button></div>',
  )}
  <div class="citybars">${rows.map((x) => `<button data-city="${x.city}" data-store="${x.store}" class="citybar ${comparison === 'cm' ? 'wideNum' : ''}"><span>${x.name}</span><span class="track"><i class="${x[comparison] >= 0 ? 'up' : ''}" style="width:${(100 * Math.abs(x[comparison])) / (mx || 1)}%"></i></span><b class="${sign(x[comparison])}">${money(x[comparison], comparison === 'cm' ? 0 : 2)}</b>${icon('chevron-right', 15)}</button>`).join('')}</div>
  <div class="row barfoot">${f.city === '*' ? '<div class="legend"><span><i style="--c:#ed637c"></i>Loss</span><span><i style="--c:#26af96"></i>Profit</span></div>' : '<button class="link" data-city="*">All cities</button>'}<button class="link" data-go="calendar">Store calendar ${icon('arrow-right', 15)}</button></div></section>`;
  return (
    hero(m) +
    filters() +
    `<div class="cards">${cards}</div><div class="grid mt">${chartBox}${cityPanel}</div>
 <div class="grid equal mt"><section class="panel">${title('Where the money goes', 'Per delivered order · current selection', '<button class="link" data-q="6">Q06 ' + icon('code-xml', 17) + '</button>')}
 ${bridge(m)}<details class="mt"><summary>Reconcile every rupee</summary>${unitRows(m)}</details><p class="footnote">The cost sheet applies 22% to discounted GMV. Refunds reduce net GMV and are reported separately.</p></section>
 <section class="panel">${title('Behind the numbers', 'Selected orders, buyers and refunds', '<button data-action="csv" class="link">' + icon('download', 16) + ' CSV</button>')}
 ${rule('Net GMV', money(m.net))}${rule('Refunded GMV', money(m.refund) + ' · ' + pct(m.refundRate))}${rule('Buyers with 2+ orders', fmt(m.repeats) + ' of ' + fmt(m.buyers))}
 ${rule('Delivered on time', fmt(m.ontime) + ' of ' + fmt(m.n))}${rule('Total contribution', money(m.cm), sign(m.cm), true)}
 <p class="footnote">Repeat buyers are counted once within the current selection. The small charts show all eight weeks. Group filters allocate store rent before filtering.</p>
 <div class="callout">The fee test increased order frequency by <b>14.85%</b> but cut variable contribution by <b>₹12.48 per assigned user</b> across the study.<br><button class="link" data-go="experiment">Inspect the experiment ${icon('arrow-right', 15)}</button></div>
 </section></div>`
  );
}
function unitRows(m) {
  return (
    rule('GMV', money(m.gmv / m.n)) +
    rule('Discounts', money(-m.discount / m.n)) +
    rule('22% of discounted GMV', money((0.22 * (m.gmv - m.discount)) / m.n)) +
    rule('Delivery fee collected', money(m.fees / m.n)) +
    rule('Net revenue', money(m.rev / m.n)) +
    rule('Rider and packaging', money(-m.riders / m.n) + ' & ' + money(-7)) +
    rule('Night store allocation', money(-m.fixed / m.n)) +
    rule('Contribution per order', money(m.margin), sign(m.margin), true)
  );
}
function exportSelection() {
  const meta = ['city', 'store', 'band', 'week', 'arm'];
  const rows = [selected(reply), ...range(8).map((i) => selected(reply, i + 1))].filter(Boolean);
  const headers = Object.keys(rows[0]);
  const csv = [
    ['period', ...meta, ...headers],
    ...rows.map((m, i) => [
      i ? 'W' + i : 'Selection',
      ...meta.map((k) => (k === 'week' && i ? i : f[k])),
      ...headers.map((k) => m[k]),
    ]),
  ]
    .map((r) => r.join(','))
    .join('\r\n');
  download(URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), 'Night_Owl_selection.csv');
}

function economics() {
  const stores = nightStores(),
    positive = stores.filter((x) => x.cm > 0),
    base = unpack(study.baseline['*|*']);
  const cut = (city, hr) =>
    study.hours
      .filter((x) => (city === '*' || x.city === city) && hr(x.hr))
      .reduce((a, x) => ({ n: a.n + x.orders, cm: a.cm + x.cm }), { n: 0, cm: 0 });
  const day = cut('*', (h) => h >= 4);
  const cityRows = cityList()
    .map((c) => {
      const m = unpack(study.baseline[c + '|*']),
        d = cut(c, (h) => h >= 4);
      return { c, m, d };
    })
    .sort((a, b) => b.m.margin - a.m.margin);
  const hourly = range(24).map((h) => cut(selectedHour, (x) => x === h)),
    v = hourly.map((x) => x.cm / x.n);
  const drillLink = (c, s = '*') =>
    `<button class="link" data-city="${c}" data-store="${s}">${s === '*' ? c : s} ${icon('arrow-up-right', 14)}</button>`;
  return `<div class="stack">
 ${intro('56 nights · 16 enabled stores', 'Store costs turn a positive ₹48.71 into a ₹21.52 loss per order.', 'Each store costs ₹2,300 per night. At the observed sales mix, it takes ' + fmt(2300 / (base.vc / base.n), 1) + ' orders per store-night to break even. Actual volume averaged ' + fmt(base.n / 896, 1) + '.', '<button class="btn primary" data-go="lab">Test a fee ' + icon('arrow-right', 16) + '</button>')}
 <div class="tiles">${stat('Night margin', money(base.margin), 'Per delivered order', 'bad')}${stat('Day margin', money(day.cm / day.n), 'Per delivered order', 'good')}${stat('Fixed night cost', short(base.fixed), '16 stores × 56 nights')}${stat('Profitable stores', positive.length + ' / ' + stores.length, positive.map((x) => x.store_id).join(', '), 'violet')}</div>
 <section class="panel">${title('Unit economics by city', 'All eight weeks · Select a city to open its night orders', '<button class="link" data-q="7">View Q07 ' + icon('code-xml') + '</button>')}
 ${table(
   [
     'City',
     'Night orders',
     'Before fixed / order',
     'Fixed / order',
     'Night CM / order',
     'Night total CM',
     'Day CM / order',
   ],
   cityRows.map(({ c, m, d }) => [
     drillLink(c),
     fmt(m.n),
     money(m.vc / m.n),
     money(m.fixed / m.n),
     '<b class="' + sign(m.margin) + '">' + money(m.margin) + '</b>',
     money(m.cm, 0),
     money(d.cm / d.n),
   ]),
 )}
 <div class="callout"><b>Two different priorities.</b> Hyderabad loses the most per order. Gurugram loses the most in total rupees. Review both before opening another location.</div></section>
 <div class="grid"><section class="panel">${title('Margin by hour', '₹ per order · Placed hour in IST', select('City by hour', 'id="hourCity"', [['*', 'All cities'], ...cityList().map((c) => [c, c])], selectedHour))}
 ${chart({ id: 'hour', series: [{ v, straight: true }], axis: (x) => money(x, 0), labels: range(24).map((h) => (h % 3 ? '' : String(h).padStart(2, '0') + 'h')), compact: true, height: 258, baseline: 0, desc: 'Hourly contribution margin per order', tooltip: (i) => i + ':00 · ' + money(v[i]) + ' · ' + fmt(hourly[i].n) + ' orders' })}
 <p class="footnote">There were no delivered orders placed from 04:00 to 05:59 IST. The gap has no per-order margin. Each night’s cost is split across that store’s orders.</p></section>
 <section class="panel">${title('Average night order', 'All cities · Both fee groups')}${unitRows(base)}</section></div>
 <section class="panel">${title('All 16 night stores', 'Ranked by contribution per order · Click a store to inspect its orders')}
 ${table(
   ['Store', 'City', 'Orders', 'Orders / night', 'Break-even / night', 'CM / order', 'Total CM'],
   stores.map((x) => [
     drillLink(x.city, x.store_id),
     x.city,
     fmt(x.n),
     fmt(x.n / 56, 1),
     fmt(2300 / (x.vc / x.n), 1),
     money(x.margin),
     '<b class="' + sign(x.cm) + '">' + money(x.cm, 0) + '</b>',
   ]),
 )}
 <p class="footnote">Break-even uses each store’s own contribution before fixed cost. The calendar contains 896 store-nights including zero-order openings. All 896 had orders in v1.1.</p></section></div>`;
}

const presets = {
  paid: { fee: 25, volume: 0, saving: 0 },
  free: { fee: 0, volume: 0, saving: 0 },
  stress: { fee: 25, volume: -15, saving: 0 },
};
function sliderVal(k) {
  return k === 'fee' ? money(scenario[k], 0) : pct(scenario[k], 0);
}
function slider(k, label, min, max) {
  return `<label class="slider"><span class="row">${label}<b id="val-${k}">${sliderVal(k)}</b></span>
 <input data-slider="${k}" type="range" min="${min}" max="${max}" step="1" value="${scenario[k]}" aria-label="${label}"><span class="row sub"><span>${min}${k === 'fee' ? '' : '%'}</span><span>${max}${k === 'fee' ? '' : '%'}</span></span></label>`;
}
function lab() {
  const options = [['*|*', 'All cities']];
  cityList().forEach((c) => {
    options.push([c + '|*', c]);
    study.stores
      .filter((s) => s.city === c && s.night_enabled)
      .forEach((s) => options.push([c + '|' + s.store_id, c + ' · ' + s.store_id]));
  });
  return `<div class="stack">${intro('What if · All 56 nights', 'Which combination of price and demand breaks even?', 'Replace the observed mix of paid and free orders with a single fee. Adjust demand separately to see how much room the business has.')}
 <div class="grid labGrid"><section class="panel controls">${title('Change the assumptions', 'Both groups · Original store footprint')}
 <div><b>Night operation</b>${select('Night operation', 'id="location"', options, scenario.location, 'store')}</div>
 ${slider('fee', 'New fee per delivery', 0, 60)}${slider('volume', 'Change in order volume', -50, 80)}${slider('saving', 'Reduction in fixed cost', 0, 50)}
 <div><div class="cap">Try a scenario</div><div class="questions" style="margin-top:10px"><button data-preset="free">Free for all</button><button data-preset="paid">₹25 for all</button><button data-preset="stress">15% fewer orders</button></div></div>
 <small>Illustration only. The fee and demand assumptions are independent. The randomized test compared ₹0 with ₹25.</small></section>
 <div id="labOutput" class="stack">${labOutput()}</div></div><section class="panel" id="comparison">${cityComparison()}</section><div class="intro"><div><h2>What if customers change their behaviour?</h2><p>The simulator lets you set demand. Compare this with the observed ₹25 control group.</p></div><button data-slide="2" class="btn primary">See paid projection ${icon('arrow-right', 16)}</button></div></div>`;
}
function cityComparison() {
  const { fee, volume, saving } = scenario;
  let rows = cityList()
    .map((city) => {
      const m = unpack(study.baseline[city + '|*']);
      const unit = (m.vc - m.fees) / m.n + fee,
        threshold = (m.fixed * (1 - saving / 100)) / unit;
      const n = Math.round(m.n * (1 + volume / 100)),
        cm = n * unit - m.fixed * (1 - saving / 100);
      return { city, n, threshold, cm, change: 100 * (threshold / m.n - 1) };
    })
    .sort((a, b) => b.cm - a.cm);
  return (
    title(
      'Would the same policy work elsewhere?',
      'All four cities · ' +
        money(fee, 0) +
        ' delivery fee · ' +
        pct(volume, 0) +
        ' volume change · ' +
        pct(saving, 0) +
        ' reduction in fixed cost',
    ) +
    table(
      [
        'City',
        'Assumed orders',
        'Orders to break even',
        'Volume vs observed to break even',
        'Projected contribution',
      ],
      rows.map((x) => [
        x.city,
        fmt(x.n),
        fmt(Math.ceil(x.threshold)),
        x.change < 0 ? 'Can fall ' + pct(-x.change, 1) : 'Must rise ' + pct(x.change, 1),
        '<b class="' + sign(x.cm) + '">' + money(x.cm, 0) + '</b>',
      ]),
    ) +
    '<p class="footnote">These are conditional estimates. Each city retains its own basket mix and variable costs. Individual city order counts are rounded separately.</p>'
  );
}
function labOutput() {
  const { location, fee, volume, saving } = scenario,
    b = unpack(study.baseline[location]);
  const base = (b.vc - b.fees) / b.n,
    unit = base + fee,
    rent = b.fixed * (1 - saving / 100),
    n = Math.round(b.n * (1 + volume / 100)),
    cm = unit * n - rent;
  const need = Math.ceil(rent / unit),
    minFee = Math.ceil(Math.max(0, rent / n - base) * 100) / 100;
  const points = range(14).map((i) => -50 + 10 * i),
    v = points.map((x) => Math.round(b.n * (1 + x / 100)) * unit - rent);
  return `<div class="tiles">${stat('Projected contribution', short(cm), money(cm - b.cm, 0) + ' vs observed', sign(cm))}
 ${stat('Margin / order', money(cm / n), fmt(n) + ' assumed orders', sign(cm))}
 ${stat('Break-even fee', money(minFee), 'At this volume', 'violet')}</div>
 <section class="panel">${title(cm < 0 ? fmt(need - n) + ' more orders needed' : fmt(n - need) + ' orders above break-even', 'Contribution over 56 nights · Dot marks your volume assumption')}
 ${chart({ id: 'break', series: [{ v, straight: true, color: '#6642da' }], height: 195, baseline: 0, marker: { at: (volume + 50) / 10, value: cm }, labels: points.map((x, i) => (i % 2 ? pct(x, 0) : '')), axis: (x) => (Math.max(...v.map(Math.abs)) > 200000 ? money(x / 100000, 1) + 'L' : money(x / 1000, 1) + 'k'), compact: true, desc: 'Break-even stress test', tooltip: (i) => pct(points[i], 0) + ' volume · ' + money(v[i], 0) })}
 ${rule('Observed contribution', money(b.cm, 0))}${rule('Required orders at ' + money(fee, 0) + ' fee', fmt(need))}${rule('Projected contribution', money(cm), sign(cm), true)}
 <p class="footnote">Calculation uses (${money(base)} before fees + ${money(fee, 0)}) × ${fmt(n)} orders − ${money(rent, 0)} fixed cost. Full precision is used. Product mix and per-order operating costs stay constant.</p></section>`;
}
function experiment() {
  const e = study.experiment,
    s = e.stats;
  const reportRows = ([k, name, units, places]) => {
    const m = s[k],
      show = (x) => (units === '₹' ? money(x, places) : fmt(x, places) + (units === 'pp' ? '%' : ''));
    const delta = (x) =>
      units === '₹' ? money(x, places) : fmt(x, places) + (units === 'pp' ? ' pp' : '');
    return [
      name,
      show(m.control),
      show(m.free),
      '<b>' + delta(m.delta) + '</b>',
      delta(m.lo) + ' to ' + delta(m.hi),
      pval(m.p),
    ];
  };
  const w = e.weekly;
  return `<div class="stack">
 ${intro('Randomized fee test · 42,000 assigned customers', 'Free delivery increased frequency and reduced contribution.', 'The ₹25 waiver increased night orders per assigned user by 14.85%. Each assigned user generated ₹12.48 less variable contribution. The experiment tests the fee while stores remain open.', '<button class="btn primary" data-q="12">View Q12 ' + icon('code-xml') + '</button>')}
 <div class="tiles">
 ${stat('Frequency lift', '+' + pct((100 * s.orders.delta) / s.orders.control), '95% CI +' + pct(study.policy.lift[0]) + ' to +' + pct(study.policy.lift[2]), 'good')}
 ${stat('Conversion change', '+' + fmt(s.converted.delta, 2) + ' pp', '95% interval crosses zero')}
 ${stat('Contribution / user', money(s.cm.delta), 'Before shared rent', 'bad')}
 ${stat('Basket value change', '+' + money(s.aov.delta), 'No clear separation')}
 </div>
 <div class="grid">
 <section class="panel">${title('Did the lift last?', 'Extra night orders per assigned customer · Free minus control')}
 ${chart({ id: 'exp', series: [{ v: w.map((x) => x.delta), straight: true }], intervals: w.map((x) => [x.lo, x.hi]), baseline: 0, axis: (x) => fmt(x, 3), labels: range(8).map((i) => 'W' + (i + 1)), desc: 'Weekly effect with pointwise 95% intervals', tooltip: (i) => 'W' + (i + 1) + ' · ' + fmt(w[i].delta, 4) + ' · p ' + (w[i].p < 0.001 ? '<0.001' : fmt(w[i].p, 3)) })}
 <div class="legend"><span><i style="--c:#7049ed"></i>Weekly difference</span><span><i style="--c:#dcd1ff"></i>Pointwise 95% interval</span></div>
 <div class="callout">The gap fell from ${fmt(w[0].delta, 4)} in week 1 to almost zero in week 8. The average gap in weeks 7–8 was ${fmt(-s.decay.delta, 4)} lower than in weeks 1–2 (95% CI ${fmt(s.decay.lo, 4)} to ${fmt(s.decay.hi, 4)}, p ${pval(s.decay.p)}). This is consistent with a fading effect.</div></section>
 <section class="panel">${title('Randomization checks', 'Expected split of 50% per group')}
 ${rule('Control · ₹25', fmt(e.groups.control))}${rule('Free delivery · ₹0', fmt(e.groups.free_delivery))}
 ${rule('Group size balance', 'p = ' + pval(e.srm))}${rule('City mix', 'p = ' + pval(e.city_p))}${rule('Pre-launch orders', 'p = ' + pval(s.pre.p))}${rule('Pre-launch GMV', 'p = ' + pval(s.baseline_gmv.p))}
 <p class="footnote">The checks show no clear imbalance. They cannot rule out all differences. Customers with no night orders remain in their assigned groups.</p></section></div>
 <section class="panel">${title('Treatment effects', 'Free delivery minus control · Full eight weeks')}
 ${table(
   ['Outcome', 'Control', 'Free', 'Difference', '95% confidence interval', 'p-value'],
   [
     ['orders', 'Orders / assigned user', '', 4],
     ['converted', 'Conversion', 'pp', 2],
     ['aov', 'Order value', '₹', 2],
     ['cm', 'Variable CM / assigned user', '₹', 2],
     ['variable_per_order', 'Variable CM / order', '₹', 2],
     ['day_change', 'Day order change / user', '', 4],
   ].map(reportRows),
 )}
 <p class="footnote">Two-sided normal approximations use customers as the independent units. Ratio metrics use a customer-level delta method. Conversion is at least one delivered night order. Secondary comparisons are exploratory, without a multiple-testing adjustment. The shared rent is outside the incremental fee comparison.</p></section>
 ${extraExperiment()}<section class="panel">${title('Do night customers order more during the day?', 'Observed cohorts · Per customer in each eight-week period')}
 ${table(
   ['Cohort', 'Users', 'Before launch', 'Day orders after launch', 'Change'],
   e.cohorts.map((x, i) => [
     i ? 'Night buyer' : 'No night orders',
     fmt(x.n),
     fmt(x.pre, 3),
     fmt(x.daytime, 3),
     fmt(x.day_change, 3),
   ]),
 )}
 <div class="callout">Day purchases were almost identical across cohorts. Night buyers selected themselves. The randomized waiver comparison also leaves uncertainty about daytime effects (p = ${pval(s.day_change.p)}). There is no clear evidence of a daytime habit benefit.</div></section></div>`;
}
function forecast() {
  const d = study.forecast,
    n = d.history.length,
    mae = Math.min(...d.mae);
  const totals = range(4).map((i) => d.daily.slice(7 * i, 7 * i + 7).reduce((a, b) => a + b, 0));
  const past = range(8).map((i) => d.history.slice(7 * i, 7 * i + 7).reduce((a, b) => a + b, 0));
  return `<div class="stack">
 ${intro('Four-week outlook · 23 November – 20 December 2026', 'Plan for ' + fmt(d.total) + ' night orders over the next 28 days.', 'This projection repeats demand by weekday under unchanged operations. A fee or footprint change could alter demand.')}
 <div class="tiles">${stat('Daily average', fmt(d.total / 28, 1), 'Across the next four weeks')}
 ${stat('Largest projected day', fmt(Math.max(...d.daily)), roundDate(n + d.daily.indexOf(Math.max(...d.daily))) + ' and weekly repeats')}
 ${stat('Typical absolute error', fmt(mae, 1), 'Mean orders per day in backtests')}
 ${stat('90th percentile error', fmt(d.typical, 1), 'Absolute daily error in backtests')}</div>
 <div class="grid"><section class="panel">${title('Weekly night orders', 'Eight observed weeks and four projected weeks')}
 <div class="legend"><span><i style="--c:#7049ed"></i>Observed</span><span><i style="--c:#109c90"></i>Projected</span></div>
 <div class="mt">${weeklyForecast(past, totals)}</div><p class="footnote">The weekly total stays level because the model repeats the final seven days. Daily values preserve the weekday pattern.</p>
 </section><section class="panel">${title('Why this forecast?', 'Two 28-day backtests from days 21 and 28')}
 ${rule('Last week repeated', fmt(d.mae[0], 2) + ' MAE')}${rule('3-week weekday mean', fmt(d.mae[1], 2) + ' MAE')}
 ${rule('Lower mean absolute error', d.method, 'violet', true)}
 <p class="footnote">The two forecast horizons overlap, and only 56 days of history are available. The errors describe these tests. They do not guarantee future performance. Holiday effects and new promotions are excluded.</p>
 </section></div><section class="panel">${title('Check each 28-day backtest', 'Each prediction uses only information observed before that test.')}
 ${table(
   ['Training days', 'Actual orders', 'Predicted orders', 'Daily MAE', 'WAPE', '3-week MAE'],
   d.folds.map((t) => [
     t.train,
     fmt(t.actual),
     fmt(t.predicted),
     fmt(t.mae[0], 2),
     pct(t.wape),
     fmt(t.mae[1], 2),
   ]),
 )}
 <p class="footnote">WAPE divides total absolute error by actual orders. Both tests contributed to model selection, so their accuracy is descriptive. The projection excludes any fee change.</p></section>
 <section class="panel">${title('Daily staffing reference', 'Projected orders by weekday · All night-enabled stores')}
 ${table(
   ['Week starting', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Total'],
   totals.map((t, i) => [
     roundDate(n + 7 * i),
     ...d.daily.slice(7 * i, 7 * i + 7).map((x) => fmt(x)),
     fmt(t),
   ]),
 )}</section></div>`;
}
function weeklyForecast(past, future) {
  const all = past.concat(future),
    mx = Math.max(...all);
  return `<div class="projection">${all.map((v, i) => `<div><b>${fmt(v)}</b><i class="${i >= 8 ? 'future' : ''}" style="height:${(v / mx) * 75}%"></i><small>W${i + 1}</small></div>`).join('')}</div>`;
}

const qlabels = [
  'Clean deliveries',
  'Net GMV by city',
  'Night share',
  'Average order value',
  'On-time deliveries',
  'Contribution per order',
  'Lowest night margin',
  'Night repeat rate',
  'Refund rate',
  'Duplicate rows',
  'UTC timestamps',
  'Free delivery lift',
];
const qnotes = [
  'All 16 weeks. Keep non-test delivered orders once.',
  'Original delivered GMV less linked refunds. Rank on the unrounded amounts.',
  'Divide delivered night orders by all delivered orders after launch.',
  'Gross merchandise value divided by orders.',
  'Deliveries at or below the promised minutes count as on time.',
  'Sum contribution first. Divide by orders after subtracting all night openings.',
  'Rank the cities by night contribution per order.',
  'Count buyers with at least two delivered night orders among buyers with at least one.',
  'Divide the amount refunded by gross GMV.',
  'Count excess records ahead of status exclusions.',
  'Count Z-suffixed timestamps in the raw file before deduplication.',
  'Compare orders per assigned customer. Keep users who placed zero night orders.',
];
function qAnswer(i) {
  const r = study.qa[i].rows,
    a = r[0];
  const per = (name, show) => r.map((t) => t.band + ' ' + show(t[name])).join(' &nbsp;·&nbsp; ');
  switch (i + 1) {
    case 1:
      return fmt(a.deliveries) + ' deliveries';
    case 2:
      return r.map((x, j) => j + 1 + '. ' + x.city + ' ' + money(x.net_gmv)).join('<br>');
    case 3:
      return pct(a.night_pct);
    case 4:
      return per('aov', money);
    case 5:
      return per('on_time_pct', pct);
    case 6:
      return per('cm_per_order', money);
    case 7:
      return a.city + ' &nbsp;·&nbsp; ' + money(a.night_cm_per_order);
    case 8:
      return pct(a.repeat_pct);
    case 9:
      return per('refund_pct', pct);
    case 10:
      return fmt(a.duplicates_removed) + ' excess rows';
    case 11:
      return fmt(a.utc_rows) + ' raw rows';
    case 12:
      return (
        'Free ' +
        fmt(a.free_per_user, 6) +
        ' &nbsp;·&nbsp; Control ' +
        fmt(a.control_per_user, 6) +
        ' &nbsp;·&nbsp; Lift ' +
        pct(a.lift_pct)
      );
  }
}
const qnum = (i) => 'Q' + String(i + 1).padStart(2, '0');
function evidence() {
  const a = study.audit,
    utc = study.qa[10].rows[0].utc_rows;
  const counts = [
    ['Raw events', a.raw_count],
    ['Distinct events', a.unique_count],
    ['After test exclusions', a.unique_count - a.tests],
    ['After cancellations', a.unique_count - a.tests - a.cancelled],
    ['Delivered orders', study.qa[0].rows[0].deliveries],
    ['Since launch', a.post_count],
  ];
  const text = onDevice
    ? 'This preview reads an embedded snapshot. Run the Streamlit app to query DuckDB.'
    : study.mode === 'orders'
      ? 'The server verified nine local files and queries the cleaned order ledger in DuckDB.'
      : 'DuckDB queries published group totals in metrics.csv. These include distinct customer counts for each selection. No raw order files are available in this deployment.';
  return `<div class="stack">${intro('Dataset v1.1 · Independent cross-check', 'All 12 SQL answers matched the pandas calculation.', 'Both methods use the organizer’s definitions. The verification compares the two calculations within 0.000001.')}
 <div class="tiles">${stat('Changed time band', fmt(study.policy.hourSwitch), 'Raw UTC rows moved across the night boundary')}${stat('Crossed launch', fmt(study.policy.launchSwitch), 'Raw UTC rows placed after midnight IST')}${stat('Non-buyers retained', fmt(study.policy.zeroBuyers.reduce((a, b) => a + b)), 'Assigned users with no night orders')}</div>
 <details id="source"><summary>${icon('database', 17)} &nbsp; Data source and query details</summary>
 <p>${text} The experiment, opening calendar, 12 answers, hourly results, scenario baselines, forecast and PDF are fixed study outputs.</p>
 <pre>${esc(study.source.url)}
SHA-256   ${esc(study.source.sha256)}
${esc(study.source.questions)}</pre>
 ${!onDevice ? `<h3 class="mt">Overview query</h3><p>Filter parameters from the latest overview selection</p><pre>${esc(JSON.stringify(f))}</pre><pre>${esc(study.query)}</pre>` : ''}</details>
 <section class="panel">${title('The 12 business questions', 'Open a question to see the SQL and calculation rule. These answers always use the scope of the brief.', '<button class="btn" data-action="register">Export answers + SQL</button>')}
 ${study.qa
   .map(
     (
       q,
       i,
     ) => `<details id="q${i + 1}" ${focusQ === i + 1 ? 'open' : ''}><summary><span class="chip">${qnum(i)}</span>${qlabels[i]}</summary>
 <p>${esc(q.q)}</p><div class="callout"><b>${qAnswer(i)}</b><br>${qnotes[i]}</div>
 <pre>${esc(q.sql)}</pre></details>`,
   )
   .join('')}</section>
 <div class="grid equal"><section class="panel">${title('Cleaning audit', 'Row counts follow the order of exclusions.')}
 ${counts.map(([l, n], i) => rule(l, fmt(n), i === 5 ? 'violet' : '', i === 5)).join('')}
 <p class="footnote">Launch began at 00:00 IST on 28 September 2026. The final delivered order date is 22 November. Later refunds remain linked to their original sales.</p>
 <details class="mt"><summary>What if a store has zero orders?</summary><p>The 896 scheduled store-nights all had orders in v1.1. In a separate test, one simulated empty opening reduced total contribution by exactly ₹2,300 without adding a delivery. The test rolls back the change. See test_policy.py and the economics view in sql/prepare.sql.</p></details></section>
 <section class="panel">${title('Issues and fixes', 'Normalization changes can overlap.')}
 <ul class="lists"><li><b>${fmt(utc)} UTC timestamps.</b> Convert to IST before classifying hours. Leave unmarked local timestamps unchanged.</li>
 <li><b>${fmt(a.mapped)} city labels.</b> Match to the city of the assigned store. No change in row count.</li>
 <li><b>${fmt(a.raw_count - a.unique_count)} duplicates.</b> Normalize first, remove repeated payloads and check one event per ID.</li>
 <li><b>${fmt(a.tests)} tests and ${fmt(a.cancelled)} cancellations.</b> Exclude these from the sales base.</li>
 <li><b>${fmt(a.refunds)} refund rows.</b> Strip the final -R, sum refunds and attach them to the original sale.</li></ul></section></div>
 <section class="panel">${title('AI judgment', 'What the checks caught')}
 <p>AI assisted with SQL, Python, statistical calculations, interface design and the report. An early exact-row deduplication removed only 1,133 records. Matching refunds then failed because order IDs still repeated.</p>
 <div class="callout"><b>Order O0000129</b> appears as Mumbai at 01:39:24 UTC and as mumbai at 07:09:24 IST. These represent the same event. Normalization revealed 2,569 additional duplicates. The build checks unique event IDs and reruns the 12 answers through an independent pandas implementation.</div>
 <p class="footnote">A second check traces ₹397.47 less a ₹369.65 refund to ₹27.82 on order O0306630. The assistant in this dashboard supports defined metrics and fixed questions only.</p></section></div>`;
}
function memo() {
  return `<div class="stack">
 ${intro('Decision memo · Eight weeks through 22 Nov', 'Pause the fee waiver. Pilot ₹25 in Bengaluru.', 'Hold expansion. Review opening costs in Gurugram and Hyderabad first. Preserve a comparison group during the next test.', '<button class="btn primary" data-action="pdf">' + icon('file-down') + ' Memo on page 1</button>')}
 <div class="tiles">${stat('01 · Night service', '−₹6.32 lakh', '29,343 orders across 56 nights', 'bad')}
 ${stat('02 · Closest city', '−₹1.77', 'Per night order in Bengaluru')}
 ${stat('03 · Waiver effect', '−₹12.48', 'Variable contribution per assigned user', 'bad')}</div>
 ${policyPanel()}
 <div class="grid equal">
 <section class="panel">${title('Why this decision')}
 <ol class="lists"><li><b>Costs outrun demand.</b> ₹113.71 of revenue pays ₹65 in rider and packaging costs and ₹70.23 in night store costs. The resulting contribution is −₹21.52 per order. <button class="link" data-q="6">Q06</button></li>
 <li><b>Location matters.</b> Bengaluru is close to break-even while Hyderabad loses ₹52.14 per order. Only one of 16 stores has a positive full-period margin. <button class="link" data-go="economics">Stores</button></li>
 <li><b>Frequency rose but value fell.</b> Free delivery lifted orders per assigned user by 14.85%. Its incremental variable contribution is negative even at the upper 95% bound of −₹10.80. <button class="link" data-go="experiment">Fee test</button></li></ol></section>
 <section class="panel">${title('Risks and next test')}
 <p>Stopping night delivery was never randomized. Users may shift to other hours, leave the platform or order from another store. Opening costs may also be contractual.</p>
 <div class="callout"><b>Proposed 28-night pilot.</b> Randomize fee policy within Bengaluru and retain zero-order users in the comparison. Track contribution per assigned customer, total store contribution after rent, repeat usage, refunds and on-time delivery. Set a sample size and review date before launch.</div>
 <p class="footnote">Expand only after fully loaded contribution is positive and service standards are met. Test closing locations separately, with matched store-nights and explicit checks for demand displacement.</p>
 <button class="link mt" data-go="lab">Stress-test the assumptions ${icon('arrow-right', 16)}</button></section></div></div>`;
}
function askPage() {
  const prompts = [
    'What should Zippto do?',
    'Which city loses the most per order?',
    'Mumbai night orders week 3',
    'Bengaluru ka night margin per order?',
    'What was the fee lift?',
    'Which store made money?',
    'Compare Mumbai and Bengaluru margin per order',
    'Why test ₹25 in Mumbai?',
    'How many profitable store-nights?',
    'Rank cities by orders in week 3',
    'Q11',
  ];
  return `<div class="stack">${intro('Ask Owl · Guided data assistant', 'What would you like to check?', 'Ask for a recommendation, explore night losses or compare two cities for one metric and week. Type Q1–Q12 to see the official questions. Each answer shows its scope.')}
 <section class="panel">${title('Ask about Zippto', onDevice ? 'This file uses the saved results.' : 'Metric questions use DuckDB. Study questions use the checked answer register.', messages.length ? '<button class="link" data-action="clear">Clear chat</button>' : '')}
 <div class="questions">${prompts.map((t) => `<button data-prompt="${esc(t)}">${esc(t)}</button>`).join('')}</div>
 ${messages.map(([q, a]) => `<div class="prompt">${esc(q)}</div><div class="reply">${a}</div>`).join('')}
 <form id="chatForm"><input id="chat" autocomplete="off" maxlength="220" required aria-label="Ask a data question" placeholder="Try ‘Hyderabad night orders’"><button class="btn primary" type="submit" aria-label="Ask Owl">${icon('send', 17)}<span class="desk">Ask</span></button></form>
 <p class="footnote">Defaults to all cities, night, both groups and all eight weeks. Supported terms include orders, GMV, AOV, margin, loss, repeat rate, refunds and on-time delivery. Use a city name or a store code. Answers use matching rules and approved queries. No external AI call is made.</p></section></div>`;
}
function addMessage(q, a) {
  messages.push([q, a]);
  if (messages.length > 14) messages.shift();
  draw();
  if (page === 'ask') $('#chat').focus({ preventScroll: true });
}
function answerMetric({ key, label, show, compare, rank }, r) {
  const p = r.filters,
    m = selected(r),
    scope = [
      p.store === '*' ? '' : p.store,
      p.city === '*' ? 'All cities' : p.city,
      p.band === '*' ? 'All hours' : p.band,
      p.week ? 'Week ' + p.week : '8 weeks',
      p.arm === '*' ? 'Both groups' : p.arm.replace('_', ' '),
    ]
      .filter(Boolean)
      .join(' · ');
  if (rank) {
    const rows = peers(r).filter(x => x.n > 0 && Number.isFinite(x[key]));
    rows.sort((a,b) => rank * (a[key]-b[key]) || a.city.localeCompare(b.city));
    if (!rows.length) return 'No matching deliveries.';
    return `<div class="cap">${source()} · City ranking</div>
      <h3>${rows[0].city} · ${show(rows[0][key])}</h3>
      <p>${label} · ${rank===1?'Lowest first':'Highest first'} · ${scope}</p>
      ${table(['City',label,'Buyers'], rows.map(x=>[x.city,show(x[key]),fmt(x.buyers)]))}
      <small>${onDevice?'Saved results':study.mode==='orders'?'selection.sql':'summary.sql'} · Cities with deliveries only</small>`;
  }
  if (compare) {
    const rows = peers(r)
      .filter((x) => compare.includes(x.city))
      .sort((a, b) => compare.indexOf(a.city) - compare.indexOf(b.city));
    if (rows.length !== 2) return 'There is no comparable pair of city results for this selection.';
    return `<div class="cap">${source()} · City comparison</div><h3>${label}</h3>
     ${table(
       ['City', label, 'Buyers'],
       rows.map((x) => [x.city, show(x[key]), fmt(x.buyers)]),
     )}
     <p>${scope.split(' · ').slice(1).join(' · ')}</p><small>${onDevice ? 'Saved results' : (study.mode === 'orders' ? 'selection.sql' : 'summary.sql') + ' · ' + r.ms + ' ms'} · Same filters and date range</small>`;
  }
  return `<div class="cap">${source()}</div><h3>${label} &nbsp; ${m ? show(m[key]) : 'No orders'}</h3><p>${scope}</p>
 <small>${m ? fmt(m.n) + ' deliveries · ' : ''}${onDevice ? 'Saved snapshot' : 'Parameterized query in ' + (study.mode === 'orders' ? 'selection.sql' : 'summary.sql') + ' · ' + r.ms + ' ms'}</small>`;
}
function askQuestion(q) {
  q = q.trim().slice(0, 220);
  if (!q || request) return;
  const t = q.toLowerCase().replace(/\ball (?:8|eight) weeks\b/g,'').replace(/\b(bangalore|blr)\b/g,'bengaluru').replace(/\bgurgaon\b/g,'gurugram'),
    a = (s) => addMessage(q, s);
  const question = (i) =>
    a(
      `<span class="chip">${qnum(i)} · Full study</span><p>${esc(study.qa[i].q)}</p><b>${qAnswer(i)}</b><br><button class="link" data-q="${i + 1}">Check SQL ${icon('arrow-right', 15)}</button>`,
    );
  const direct = t.match(/^(?:q(?:uestion)?\s*#?)?0?([1-9]|1[0-2])\s*[?.]?$/);
  if (direct) return question(+direct[1] - 1);
  // A narrower question must never silently receive a network-wide figure.
  const subset = cityList().some(c=>t.includes(c.toLowerCase())) || /\b(?:week|wk|w\d+|s[a-z]{3}\d+|control|paid|free|day|daytime|din)\b/.test(t);
  if (/\b(?:indore|delhi|pune|kolkata|chennai|jaipur|noida|ahmedabad|patna|bhopal|panna|lucknow|surat|kanpur|nagpur)\b/.test(t))
    return a('That city is outside this dataset. Choose Bengaluru, Mumbai, Gurugram or Hyderabad.');
  if (/\b(?:weeks?|wk|w)\s*\d+\s*(?:-|–|to|through|and|,|&)\s*(?:week|wk|w)?\s*\d+/.test(t) || /\b(?:week|wk|w)\s*\d+\b/g.test(t) && (t.match(/\b(?:week|wk|w)\s*\d+\b/g)||[]).length>1)
    return a('Choose one week from 1 to 8, or omit the week to see all eight weeks.');
  if (subset && /\b(?:share|conversion|convert|duplicates?|utc|lift|waiver)\b|night\s*%/.test(t) && !/\b(?:free delivery|fee)\s+lift\b/.test(t))
    return a('That breakdown is unavailable in Ask Owl. The full-study figures are in Evidence &amp; SQL and Fee experiment. For a filtered result, ask for orders, GMV or margin.');
  const advice = guidance(t);
  if(advice) return a(advice);
  const fallback = () =>
    a(
      'I could not match that request to a supported Zippto calculation. Try <b>What should Zippto do?</b>, <b>Mumbai night orders week 3</b> or <b>Q6</b>.',
    );
  const metricSpec = () => [
    [/refund.*(?:rate|%)/, 'refundRate', 'Refund rate', pct],
    [/refund/, 'refund', 'Refunded GMV', money],
    [/net gmv/, 'net', 'Net GMV', money],
    [/aov|avg|average order/, 'aov', 'Average order value', money],
    [/gmv|gross sales/, 'gmv', 'Gross sales', money],
    [/on[ -]?time|timely/, 'otp', 'On time', pct],
    [/repeat/, 'repeat', 'Repeat buyers', pct],
    [
      /(margin|contribution|loss|profit|nuksan).*per|per order/,
      'margin',
      'Margin per order',
      money,
    ],
    [/margin|contribution|loss|profit|nuksan/, 'cm', 'Total contribution', money],
    [/orders?|delivery count/, 'n', 'Orders', (x) => fmt(x)],
  ].find(([re]) => re.test(t));

  // Parse scope before answering a ranking. No typed text is executed as SQL.
  if (/\b(delhi|pune|kolkata|chennai|jaipur|yesterday|tomorrow)\b/.test(t)) return fallback();
  const periods = [...t.matchAll(/\b(?:week|wk|w)\s*(\d+)\b/g)];
  const daytime = /\b(day|daytime|din)\b/.test(t);
  const named = cityList().filter(c => t.includes(c.toLowerCase()));
  const scoped = periods.length || named.length || /\bs[a-z]{3}\d+\b|bangalore|gurgaon|blr\b/.test(t);
  if (/\b(city|cities|shehar)\b/.test(t) &&
      /which|rank|highest|lowest|most|least|worst|best|sabse|biggest|largest/.test(t)) {
    if (named.length || /bangalore|gurgaon|blr\b|\bstore|experiment|lift|conversion|forecast|\bvs\b|\bversus\b/.test(t) ||
        periods.length>1 || periods.some(m=>+m[1]<1||+m[1]>8) ||
        (/\b(week|wk|weeks)\b/.test(t)&&!periods.length) ||
        (daytime && /night|raat/.test(t)) || (/free/.test(t)&&/control|paid/.test(t))) return fallback();
    const loss = /los[est]|nuksan/.test(t);
    const spec = loss ? (/per order/.test(t) ? [null,'margin','Margin per order',money] :
      [null,'cm','Total contribution',money]) : metricSpec();
    if (!spec) return fallback();
    const [,key,label,show]=spec;
    const low = loss ? !/least|smallest|lowest|kam\b/.test(t) :
      /lowest|least|fewest|kam\b/.test(t) || (key==='refundRate'?/best/.test(t):/worst/.test(t));
    return send({...defaults,week:periods.length?+periods[0][1]:0,
      band:daytime?'Day':/all hours|overall/.test(t)?'*':'Night',
      arm:/control|paid/.test(t)?'control':/free/.test(t)?'free_delivery':'*'},
      {q,key,label,show,rank:low?1:-1});
  }
  if (scoped && /forecast|projection|conversion|lift|waiver|break[ -]?even|which.*store|best.*store/.test(t))
    return a('That study result is only available for the full network. Try a city metric such as Mumbai night orders week 3.');
  if (/store[ -]?nights?|openings?/.test(t) && (periods.length || daytime || /free|control|paid|\bs[a-z]{3}\d+\b/.test(t))) return fallback();
  if (/store[ -]?nights?|openings?/.test(t) && /positive|profit|made money/.test(t) && !/week/.test(t)) {
    const cx = cityList().filter((c) => t.includes(c.toLowerCase()));
    const rows = study.policy.openings.filter((x) => !cx.length || cx.includes(x.city));
    return a(
      `<b>${fmt(rows.filter((x) => x.cm > 0).length)} of ${fmt(rows.length)} store-nights</b> had positive contribution after the ₹2,300 cost. ${cx.join(' and ') || 'All cities'} · 56 nights.<br><button class="link" data-go="calendar">Inspect the calendar</button>`,
    );
  }
  if (/clos(e|ing|ure)|avoidable/.test(t)) {
    const d = study.policy;
    return a(
      `For Gurugram and Hyderabad combined, avoiding more than <b>${pct((100 * d.combinedVC) / d.combinedCost)} of night costs</b> improves contribution if all orders are lost and there are no other costs. This is a scenario for 56 nights.<br><button class="link" data-slide="3">Change the assumption</button>`,
    );
  }
  if (/\b25\b|pilot|why.*mumbai|policy/.test(t) && !/week/.test(t)) {
    const cx = cityList().filter((c) => t.includes(c.toLowerCase()));
    if (cx.length > 1) return fallback();
    const c = study.policy.cities[cx[0]] || study.policy.network;
    return a(
      `<b>${cx[0] || 'All cities'} · ₹25 fee for eight weeks</b><p>Unchanged demand gives ${signedMoney(c.static)}. Scaling paid users’ actual contribution gives ${signedMoney(c.paid)} after store costs (approximate 95% interval ${money(c.lo, 0)} to ${money(c.hi, 0)}). This is a projection.</p><button class="link" data-slide="2" data-targetcity="${cx[0] || 'All cities'}">Inspect paid pilot</button>`,
    );
  }
  if (/forecast|projection|next (month|4 weeks)/.test(t))
    return a(
      `<b>${fmt(study.forecast.total)} projected night orders</b> · 23 Nov to 20 Dec 2026.<br><button class="link" data-go="forecast">Read the backtest</button>`,
    );
  if (
    /(?:which|profitable|positive|best).*(?:store)|store.*(?:money|profit)/.test(t) &&
    !/week/.test(t)
  ) {
    const x = nightStores()[0];
    return a(
      `<b>${x.store_id}</b> was the only profitable night store at ${money(x.cm)} across all eight weeks.<br><button data-go="economics" class="link">Inspect the stores</button>`,
    );
  }
  if (/duplicate/.test(t)) return question(9);
  if (/utc/.test(t)) return question(10);
  if (
    /(free|waiver|fee|experiment).*(profit|loss|contribution|margin|paisa)/.test(t) &&
    !/week|bengaluru|mumbai|hyderabad|gurugram/.test(t)
  ) {
    const x = study.experiment.stats.cm;
    return a(
      '<b>' +
        money(x.delta) +
        ' in variable contribution per assigned user</b> for free delivery versus control. The 95% interval is ' +
        money(x.lo) +
        ' to ' +
        money(x.hi) +
        ' across 42,000 assigned customers.<br><button class="link" data-go="experiment">Review the experiment</button>',
    );
  }
  if (/conversion|convert/.test(t))
    return a(
      'Night conversion rose by <b>0.35 percentage points</b> in the waiver group. The 95% interval includes zero (−0.43 to +1.14 points).<br><button class="link" data-go="experiment">Review the experiment</button>',
    );
  if (/lift|experiment|waiver/.test(t)) return question(11);
  if (/break[ -]?even|simulat|what if/.test(t))
    return a(
      'Open Scenario lab to test your own assumptions. At unchanged demand and costs, the network would need a fee of about ₹33.10 per order.<br><button class="link" data-go="lab">Open Scenario lab</button>',
    );
  if (/share|night %/.test(t)) return question(2);
  if (/16 weeks|after cleaning/.test(t)) return question(0);
  if (/net gmv.*cit|rank.*cit/.test(t)) return question(1);
  if (
    /\bday\b/.test(t) &&
    /\bnight\b/.test(t) &&
    !/week|city|bengaluru|hyderabad|mumbai|gurugram/.test(t)
  ) {
    if (/aov|average/.test(t)) return question(3);
    if (/time|timely/.test(t)) return question(4);
    if (/margin|loss|profit/.test(t)) return question(5);
    if (/refund/.test(t)) return question(8);
  }
  const cities = cityList().filter(
    (c) =>
      t.includes(c.toLowerCase()) ||
      (c === 'Bengaluru' && /bangalore|blr\b/.test(t)) ||
      (c === 'Gurugram' && /gurgaon/.test(t)),
  );
  const stores = study.stores.filter((x) => t.includes(x.store_id.toLowerCase()));
  const weeks = [...t.matchAll(/\b(?:week|wk|w)\s*(\d+)\b/g)];
  const day = /\b(day|daytime|din)\b/.test(t),
    night = /\b(night|raat|rat)\b/.test(t);
  if (
    cities.length > 2 ||
    (cities.length === 2 && stores.length) ||
    (/control|paid/.test(t) && /free/.test(t)) ||
    stores.length > 1 ||
    weeks.length > 1 ||
    weeks.some((x) => +x[1] < 1 || +x[1] > 8) ||
    (cities.length !== 2 && /vs\b|compare|versus|\band\b/.test(t)) ||
    /which|why|tomorrow|yesterday|delhi|pune|kolkata|chennai|jaipur/.test(t) ||
    (day && night)
  )
    return fallback();
  if (stores.length && cities.length && stores[0].city !== cities[0]) return fallback();
  const p = {
    city: stores[0]?.city || cities[0] || '*',
    store: stores[0]?.store_id || '*',
    week: weeks.length ? +weeks[0][1] : 0,
    band: day ? 'Day' : /all hours|overall/.test(t) ? '*' : 'Night',
    arm: /control|paid/.test(t) ? 'control' : /free/.test(t) ? 'free_delivery' : '*',
  };
  if ((/\b(?:week|wk)\b/.test(t) && !weeks.length) || (/\bs[a-z]{3}\d+\b/.test(t) && !stores.length))
    return fallback();
  // Decline unrecognized locations and qualifiers in free-form metric lookups.
  const extra = t.replace(/\bs[a-z]{3}\d+\b/g,' ').replace(/\b(?:week|wk|w)\s*[1-8]\b/g,' ')
    .replace(/\b(?:mumbai|hyderabad|bengaluru|gurugram|all|cities|city|zippto|total|in|the|of|for|by|during|with|across|since|launch|period|last|eight|weeks|what|is|was|were|are|did|get|had|has|have|how|many|much|show|me|give|tell|please|count|number|compare|vs|versus|and|to|group|users|control|free|paid|delivery|both|night|raat|rat|day|daytime|din|hours|overall|sales|gross|gmv|net|aov|avg|average|value|orders?|repeat|buyers|customers|on|time|timely|refunds?|rate|per|contribution|margin|loss|profit|nuksan|ka|ki|ke|mein|me|kitna|kitne|kitni|hai|h|hua|huye|batao|store|placed|delivered)\b/g,' ');
  if (/[a-z0-9]/.test(extra)) return fallback();
  const spec = metricSpec();
  if (!spec) return fallback();
  const [, key, label, show] = spec;
  if (cities.length === 2) {
    p.city = '*';
    const compare = cities.sort((a, b) => t.indexOf(a.toLowerCase()) - t.indexOf(b.toLowerCase()));
    return send(p, { q, key, label, show, compare });
  }
  send(p, { q, key, label, show });
}

// Interpret business questions separately from scoped metric queries.
function guidance(t) {
  const p = study.policy;
  const text = t.replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
  const last = messages.at(-1);
  const previous = last?.[0].toLowerCase() || '';
  const findCity = s => Object.keys(p.cities).filter(c => s.includes(c.toLowerCase()));
  const names = findCity(text);
  const follow = /^(why|why so|kyu|kyun|explain|tell me more|kaise|how come|why is that)$/.test(text);
  const active = names[0] || (follow && findCity(previous).length===1 ? findCity(previous)[0] : null);
  const button = (label,attr) => `<button class="link" ${attr}>${label} →</button>`;
  const brief = button('Check the calculation','data-slide="0"');
  const fees = button('Review the experiment','data-go="experiment"');
  const pilot = c=>button('Inspect paid scenario',`data-slide="2" data-targetcity="${c}"`);
  const tips = '<div class="questions">'+['What should Zippto do?','Why are nights losing money?','Should we offer free delivery?'].map(x=>button(x,`data-prompt="${x}"`)).join('')+'</div>';
  if (/^(hi+|hey|hii+|hello|namaste|help|what can you do|how to use|how do i use this)( owl| bhai)?$/.test(text))
    return 'Hi! I can explain Zippto’s night losses, compare cities or show the SQL. Pick a question below or type Q6.'+tips;
  if(names.length>1 || /\b(week|wk|w\d+|day|daytime|store|stores|s[a-z]{3}\d+|delhi|pune|jaipur|chennai|kolkata)\b/.test(text))return;
  const advise=/should|recommend|suggest|advice|advise|next step|what to do|what do i do|decision|strategy|kya kar|kya kr|kya kru|kya kare|kaise sudhar|kaise badha|how to (improve|reduce)|what would you do|action plan|what now|what next/.test(text);
  if (active && (advise||follow||text===active.toLowerCase()||/what about|why|kyu|how about|aur /.test(text))){
    const c=p.cities[active];
    const action=c.lo>0?'Pilot ₹25 and monitor service and contribution.':c.hi<0?'Review avoidable opening costs before reducing hours. A fee alone looks insufficient.':'Keep a controlled test. The range includes both a loss and a surplus.';
    return `<b>${active} · 8 weeks of night service</b><p>${action}</p>Observed contribution was ${money(c.observed,0)}. Charging ₹25 at unchanged volume gives ${signedMoney(c.static)}. Scaling paid customers’ behaviour gives ${signedMoney(c.paid)} after store costs. Approximate 95% range for that scenario is ${money(c.lo,0)} to ${money(c.hi,0)}. Actual rollout demand may change.<br>${pilot(active)}`;
  }
  if (follow && /week|\bw\d|\bwk|\bday\b|compare|\bvs\b/.test(previous))
    return 'The previous result describes a specific selection. To investigate its drivers, compare fees, discounts and allocated costs in the same period. A difference alone cannot establish its cause.<br>'+button('Inspect costs','data-go="economics"');
  if ((advise||follow||/why|kyu/.test(text)) && /waiver|free delivery|free fee|subsid|experiment|q12/.test(follow?previous:text)){
    const cm=study.experiment.stats.cm;
    return `<b>Pause blanket free delivery.</b><p>Across 42,000 assigned users, night orders per user rose ${pct(p.lift[1])}, while variable contribution fell by ${money(-cm.delta)} per user. The 95% interval for the change is ${money(cm.lo)} to ${money(cm.hi)}. The week-eight order gap was nearly zero.</p>${fees}`;
  }
  if (follow || /why.*(los|margin|profit|night|negative)|loss.*(kyu|reason)|nuksan.*kyu|explain.*(loss|margin|profit)|making or losing|are night.*profit|how.*margin.*calcul/.test(text)){
    const m=unpack(study.baseline['*|*']);
    return `<b>Store costs exceed the amount left per delivery.</b><p>Across all eight weeks, each night order brought in ${money(m.rev/m.n)} after discounts and fees. Rider and packaging cost ${money((m.rev-m.vc)/m.n)}, leaving ${money(m.vc/m.n)} to cover ${money(m.fixed/m.n)} in store costs. That gives ${money(m.margin)} per order.</p>${brief}`;
  }
  if(advise && !/invest|stock|weather|career|resume|job|exam|laptop|food|eat|bitcoin/.test(text)){
    const hinglish=/kya|kaise|karu|kru/.test(text);
    return `<b>${hinglish?'Pehle Bengaluru mein ₹25 delivery fee test karo.':'Pilot a ₹25 night fee in Bengaluru first.'}</b><p>${hinglish?'8 hafton mein night delivery ka loss ₹6.32 lakh tha. Sabko free delivery dene se bacho. Mumbai mein pehle test karo.':'Night service lost ₹6.32 lakh over eight weeks. Pause the blanket waiver. Keep Mumbai in a controlled test.'}</p>Under the paid scenario, Bengaluru projects ${signedMoney(p.cities.Bengaluru.paid)} and Mumbai ${signedMoney(p.cities.Mumbai.paid)}. Mumbai’s range crosses zero. Check actual cost savings before cutting hours in Hyderabad or Gurugram.<br>${pilot('Bengaluru')} &nbsp; ${fees}${tips}`;
  }
}
