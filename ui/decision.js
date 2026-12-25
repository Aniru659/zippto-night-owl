// Four questions the CFO can inspect without changing the dashboard's filters.
let slide = 0,
  focusCity = 'Mumbai',
  comparison = 'margin',
  costAvoided = 50;
const stories = ['Costs', 'Free delivery', 'Paid pilot', 'Store hours'];
const signedMoney = (x, d = 0) => (x > 0 ? '+' : '') + money(x, d);
function bridge(m) {
  // Floating bars follow the balance at each stage. All columns share a zero.
  const revenue = m.rev / m.n,
    direct = (m.rev - m.vc) / m.n,
    variable = m.vc / m.n;
  const bars = [
    ['Revenue', 0, revenue, '#7154e6', money(revenue)],
    ['Rider + pack', revenue, variable, '#f4a25c', money(-direct)],
    ['Before rent', 0, variable, '#379dba', money(variable)],
    ['Night cost', variable, m.margin, '#f4a25c', money(-m.fixed / m.n)],
    ['Margin', 0, m.margin, m.margin >= 0 ? '#0f9e82' : '#e85872', money(m.margin)],
  ];
  const hi = Math.max(revenue, variable, m.margin, 1),
    lo = Math.min(0, m.margin, variable),
    Y = (v) => 29 + (132 * (hi - v)) / (hi - lo);
  return `<svg class="bridge" viewBox="0 0 550 211" role="img" aria-label="${bars.map((a) => a[0] + ' ' + a[4]).join(', ')}">
 <path d="M8 ${Y(0)}H542" stroke="#a1a5bc" stroke-dasharray="4 4"/>
 ${bars
   .map(([label, a, b, col, amount], i) => {
     const x = 110 * i + 19,
       top = Y(Math.max(a, b)),
       bottom = Y(Math.min(a, b));
     return `<rect x="${x}" y="${top}" width="72" height="${Math.max(1, bottom - top)}" rx="5" fill="${col}"/>
    ${i === 4 ? '' : `<path d="M${x + 72} ${Y(b)}h38" stroke="#a3a4b3" stroke-dasharray="4 3"/>`}
    <text x="${x + 36}" y="${i === 4 && b < 0 ? bottom + 17 : top - 9}" text-anchor="middle" fill="${i === 4 ? col : '#303448'}" font-size="15" font-weight="750">${amount}</text>
    <text x="${x + 36}" y="201" text-anchor="middle" fill="#626582" font-size="13" font-weight="550">${label}</text>`;
   })
   .join('')}</svg>`;
}
function briefing() {
  const d = study.policy,
    b = unpack(study.baseline['*|*']),
    e = study.experiment,
    s = e.stats;
  const pages = [
    [
      '₹48.71 per order remains to cover store costs.',
      'The average share of store cost is ₹70.23. At the current mix, the service loses ₹21.52 per order.',
      'Observed · 56 nights',
    ],
    [
      'Free delivery bought frequency. Did it buy a habit?',
      'The waiver increased night orders per assigned user. By week eight, the gap had almost disappeared.',
      'Randomized · 42,000 users',
    ],
    [
      focusCity === 'Mumbai'
        ? 'Two demand assumptions flip Mumbai’s result.'
        : 'Would ₹25 cover costs in ' +
          (focusCity === 'All cities' ? 'all four cities' : focusCity) +
          '?',
      'Simply adding ₹25 to every free order assumes nobody leaves. The paid group gives us a second way to estimate demand.',
      'Projection · Same eight weeks',
    ],
    [
      'Only 1 of 448 store-nights made money.',
      'Across Gurugram and Hyderabad, 447 openings lost money. Whether closing helps depends on the costs that would actually disappear.',
      'Sensitivity · Two cities',
    ],
  ];
  const [heading, sub, kicker] = pages[slide];
  let detail = '';
  if (slide === 0)
    detail = `<div class="grid">
  <section class="panel">${title('One night order', 'Contribution bridge in ₹ · After discounts and delivery fees')}
   ${bridge(b)}<div class="callout">Gross basket <b>${money(b.aov)}</b> less <b>${money(b.discount / b.n)}</b> in discounts. Take 22% and add the average fee of <b>${money(b.fees / b.n)}</b> to get revenue. The chart uses unrounded values.</div></section>
  <section class="panel">${title('Can volume cover rent?', '16 stores × 56 nights × ₹2,300')}
   ${rule('Orders per store-night', fmt(b.n / 896, 1))}${rule('Needed at today’s mix', fmt(((b.fixed / b.vc) * b.n) / 896, 1))}
   ${rule('Gap in volume', pct((b.fixed / b.vc - 1) * 100, 1), 'bad')}
   ${rule('Night contribution', money(b.cm, 0), 'bad', true)}
   <p class="footnote">If Zippto also absorbed each refund in full, the loss would widen to ${money(d.stressCM)} per order. Q06 follows the stated cost sheet.</p>
   <button class="link mt" data-q="6">Inspect Q06 ${icon('arrow-right', 15)}</button></section></div>`;
  if (slide === 1)
    detail = `<div class="grid">
 <section class="panel">${title('What changed per assigned user?', 'Variable contribution · Free minus paid · 95% intervals')}
 ${forest([
   ['Night', s.cm],
   ['Day', d.tests.day_cm],
   ['All hours', d.tests.all_cm],
 ])}
 <div class="callout">Daytime contribution might offset some night losses. The combined estimate is <b>${money(d.tests.all_cm.delta)} per user</b>. The daytime interval includes zero.</div></section>
 <section class="panel">${title('Watch the denominator', 'Night orders ÷ everyone assigned')}
 ${rule('Control', fmt(d.armOrders[0]) + ' / ' + fmt(d.counts[0]))}${rule('Free delivery', fmt(d.armOrders[1]) + ' / ' + fmt(d.counts[1]))}
 ${rule('Relative lift', '+' + pct(d.lift[1]), 'good', true)}
 <p class="footnote">95% interval for relative lift is ${pct(d.lift[0])} to ${pct(d.lift[2])}. The conversion change is ${fmt(s.converted.delta, 2)} percentage points, p = ${pval(s.converted.p)}. We cannot establish a lasting habit.</p>
 <button class="link mt" data-go="experiment">View weekly effects ${icon('arrow-right', 15)}</button></section></div>`;
  if (slide === 2) detail = policyPanel();
  if (slide === 3)
    detail = `<div class="grid"><section class="panel">${title('What if both cities closed at night?', 'Illustration for the observed 56 nights · No demand transfers')}
 <label class="slider"><span class="row">Share of fixed cost avoided<b id="avoidLabel">${pct(costAvoided, 0)}</b></span><input aria-label="Avoidable fixed cost" type="range" min="0" max="100" value="${costAvoided}" id="avoid"></label>
 <div id="avoidOut">${avoidOutput()}</div>
 </section><section class="panel">${title('Proposed 28-night test', 'Keep a matched comparison group.')}
 <ol class="lists"><li><b>Bengaluru</b> · Pilot ₹25 delivery. Continue only if contribution covers rent and service holds up.</li><li><b>Mumbai</b> · Keep a controlled test. The paid scenario straddles break-even.</li><li><b>Gurugram and Hyderabad</b> · Verify shift savings before reducing hours. Measure orders displaced to nearby stores and daytime.</li></ol>
 <button class="link mt" data-go="calendar">Inspect 896 openings ${icon('arrow-right', 15)}</button></section></div>`;
  return `<div class="stack brief"><div class="steps">${stories.map((x, i) => `<button data-slide="${i}" aria-pressed="${i === slide}"><span>0${i + 1}</span>${x}</button>`).join('')}</div>
 <section class="briefTitle"><div class="cap">${kicker}</div><h2>${heading}</h2><p>${sub}</p></section>
 ${detail}
 <div class="row"><button class="btn" ${slide ? 'data-slide="' + (slide - 1) + '"' : 'data-go="overview"'}>${icon('arrow-left', 16)} ${slide ? 'Back' : 'Overview'}</button>
 <span class="sub desk">${slide + 1} / 4 &nbsp; · &nbsp; Arrow keys to navigate</span>
 <button class="btn primary" ${slide === 3 ? 'data-go="memo"' : 'data-slide="' + (slide + 1) + '"'}>${slide === 3 ? 'Read CFO memo' : stories[slide + 1]} ${icon('arrow-right', 16)}</button></div></div>`;
}
function avoidOutput() {
  const d = study.policy,
    saved = (d.combinedCost * costAvoided) / 100,
    change = saved - d.combinedVC;
  return (
    rule('Savings on openings', money(saved, 0)) +
    rule('Contribution forfeited before rent', money(-d.combinedVC, 0)) +
    rule('Change vs staying open', signedMoney(change), sign(change), true) +
    `<p class="footnote">At least <b>${pct((d.combinedVC / d.combinedCost) * 100)}</b> of the fixed cost must disappear to break even on closure. This ignores rerouted demand, customer loss and shutdown costs. The fee test cannot identify the effect of closing stores.</p>`
  );
}
function forest(rows) {
  const x = (v) => 144 + (v + 16) * 11;
  return `<svg viewBox="0 0 530 193" class="bridge" role="img" aria-label="Differences in rupees with confidence intervals">
 <line x1="${x(0)}" x2="${x(0)}" y1="4" y2="160" stroke="#969ab0" stroke-dasharray="3 3"/>
 ${rows
   .map(([k, m], i) => {
     const color = m.hi < 0 ? '#da4864' : '#6a50dc',
       y = 29 + i * 53;
     return `<text x="3" y="${y + 3}" font-size="15" font-weight="700" fill="#232941">${k}</text>
   <text x="3" y="${y + 21}" font-size="13" fill="#656884">${signedMoney(m.delta, 2)}</text>
   <path d="M${x(m.lo)} ${y}H${x(m.hi)}" stroke="${color}" stroke-linecap="round" stroke-width="5"/>
   <circle cx="${x(m.delta)}" cy="${y}" r="7" fill="${color}" stroke="white" stroke-width="2.5"/>
   <g font-size="12" fill="#585976"><text text-anchor="end" x="${x(m.lo) - 8}" y="${y + 4}">${fmt(m.lo, 2)}</text><text x="${x(m.hi) + 8}" y="${y + 4}">${fmt(m.hi, 2)}</text></g>`;
   })
   .join('')}
 ${[-15, -10, -5, 0, 5, 10, 15].map((v) => `<text x="${x(v)}" y="187" text-anchor="middle" font-size="13" fill="#6a7087">${money(v, 0)}</text>`).join('')}</svg>`;
}
function policyPanel() {
  const d = study.policy,
    data = { 'All cities': d.network, ...d.cities },
    c = data[focusCity];
  const on = focusCity === 'All cities';
  const conf = c.lo > 0 ? 'Above break-even' : c.hi < 0 ? 'Below break-even' : 'Break-even is uncertain';
  return `<section class="panel">
  ${title(
    'Would a paid night service cover its costs?',
    'Projected contribution after store costs · ₹25 policy',
    select(
      'Paid scenario city',
      'id="policyCity"',
      Object.keys(data).map((k) => [k, k]),
      focusCity,
      'map-pin',
    ),
  )}
  <div class="tiles forecastTiles">
   ${stat('Observed fee mix', signedMoney(c.observed), fmt(c.orders) + ' orders', sign(c.observed))}
   ${stat('₹25 · Same demand', signedMoney(c.static), fmt(c.orders) + ' orders · arithmetic only', sign(c.static))}
   ${stat('₹25 · Based on paid users', signedMoney(c.paid), fmt(c.paidOrders) + ' estimated orders', sign(c.paid))}
  </div>
  <div class="callout"><b>${conf}.</b> The approximate 95% interval for the paid projection is ${money(c.lo, 0)} to ${money(c.hi, 0)}. ${on ? 'The network still needs lower costs or higher demand.' : focusCity === 'Mumbai' ? 'Test the policy before expanding. The simpler calculation changes the sign of the decision.' : focusCity === 'Bengaluru' ? 'Start here and monitor whether the gain survives at rollout.' : 'A fee change alone is unlikely to cover current opening costs.'}</div>
  ${
    on
      ? ''
      : `<details class="mt"><summary>Does the paid estimate hold in both halves?</summary>
   ${table(
     ['Paid scenario', 'Total', 'Approx. 95% interval'],
     ['early_cm', 'late_cm'].map((period, i) => {
       const [value, lo, hi] = c.halves[period];
       return [i ? 'Weeks 5–8' : 'Weeks 1–4', signedMoney(value), money(lo, 0) + ' to ' + money(hi, 0)];
     }),
   )}
   <p class="footnote">${focusCity === 'Mumbai' ? 'The point estimate switches sign, but both intervals cross zero. A sustained turnaround is uncertain.' : focusCity === 'Bengaluru' ? 'Both halves clear zero under the paid scenario. A pilot would test whether this survives a wider rollout.' : 'Neither period covers store costs in the paid scenario.'} Each half includes 28 nights of costs and the same assigned customers. The intervals are pointwise and cannot test the difference between halves.</p></details>`
  }
  <details class="mt"><summary>How the two estimates differ</summary>
   <p>Same demand adds ₹25 to each formerly free order. The second method scales the paid group’s variable contribution per assigned user to that city’s full assigned population, then subtracts all scheduled store costs.</p>
   ${on ? '' : rule('Paid mean × all assigned − cost', money(c.paidMean, 5) + ' × ' + fmt(c.size) + ' − ' + money(c.fixed, 0))}
   ${table(
     ['City', 'Paid users', 'Assigned', 'Paid CM / user', 'Projected CM'],
     Object.entries(d.cities).map(([k, m]) => [
       k,
       fmt(m.controls),
       fmt(m.size),
       money(m.paidMean),
       signedMoney(m.paid),
     ]),
   )}
   <p class="footnote">The network sums city estimates. Normal intervals use the paid-user sample standard deviation divided by √n and scaled by each city’s population. These exploratory pointwise intervals cover sampling uncertainty only. The projection assumes stable demand under rollout, no interference, unchanged costs and the same user mix. It is neither a forecast nor a randomized test of closing stores.</p>
  </details></section>`;
}
function extraExperiment() {
  const d = study.policy,
    s = study.experiment.stats;
  return `<section class="panel">${title('Could daytime purchases offset the subsidy?', 'Variable contribution per assigned user · Eight-week differences')}
 <div class="grid equal"><div>${forest([
   ['Night', s.cm],
   ['Day', d.tests.day_cm],
   ['All hours', d.tests.all_cm],
 ])}</div>
 <div>${rule('Daytime effect', signedMoney(d.tests.day_cm.delta, 2) + ' · p = ' + pval(d.tests.day_cm.p))}${rule('All-hours effect', signedMoney(d.tests.all_cm.delta, 2) + ' · p = ' + pval(d.tests.all_cm.p))}
 <p class="footnote">Each customer’s day and night contributions are added before estimating the combined interval. This preserves within-user correlation. Daytime effects alone are uncertain. All-hours results are exploratory.</p>
 <p class="footnote">If each refund is also charged in full, the waiver changes night contribution by ${money(d.tests.refund_stress.delta)} per user. This is a sensitivity check outside the cost-sheet definition.</p></div></div></section>`;
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-slide],[data-compare]');
  if (a?.dataset.slide !== undefined) {
    slide = Number(a.dataset.slide);
    if (slide === 2) focusCity = a.dataset.targetcity || 'Mumbai';
    go('brief');
  }
  if (a?.dataset.compare) {
    comparison = a.dataset.compare;
    draw();
  }
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'policyCity') {
    focusCity = e.target.value;
    draw();
  }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'avoid') {
    costAvoided = +e.target.value;
    $('#avoidLabel').textContent = pct(costAvoided, 0);
    $('#avoidOut').innerHTML = avoidOutput();
  }
});
document.addEventListener('keydown', (e) => {
  if (
    page === 'brief' &&
    !e.target.matches('select,input,textarea') &&
    ['ArrowLeft', 'ArrowRight'].includes(e.key)
  ) {
    e.preventDefault();
    const next = slide + (e.key === 'ArrowRight' ? 1 : -1);
    if (next >= 0 && next < 4) document.querySelector('[data-slide="' + next + '"]').click();
  }
});
