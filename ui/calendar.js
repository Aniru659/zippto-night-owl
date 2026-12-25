// One selectable cell per paid opening. A fixed dataset makes date indices stable.
let activeShift,
  calendarCity = '*',
  colorMode = 'profit';
function shiftTone(r) {
  if (colorMode === 'orders')
    return ['#e4e4ff', '#bcb5fd', '#9681ef', '#6741cb', '#422895'][
      r.n < 22 ? 0 : r.n < 31 ? 1 : r.n < 40 ? 2 : r.n < 50 ? 3 : 4
    ];
  return r.cm < -1500
    ? '#aa2348'
    : r.cm < -750
      ? '#df5268'
      : r.cm < 0
        ? '#f9ae9e'
        : r.cm === 0
          ? '#d1d2ec'
          : r.cm < 600
            ? '#55c5af'
            : '#0b8776';
}
function byShift(i) {
  return study.policy.openings[i];
}
function shiftInfo(i) {
  const r = byShift(i),
    week = 1 + Math.floor((i % 56) / 7);
  return `<div class="row"><div><div class="cap">${r.city} · ${r.store_id}</div><h2>${roundDate(i % 56, true)}</h2></div><button class="link" data-shiftweek="${i}">Inspect W${week} ${icon('arrow-up-right', 14)}</button></div>
 <div class="receipt">
  <div><small>Orders</small><b>${r.n}</b></div>
  <div><small>Revenue</small><b>${money(r.revenue)}</b></div>
  <div><small>Rider + pack</small><b>${money(-r.direct)}</b></div>
  <div><small>Night store</small><b>${money(-r.rent, 0)}</b></div>
  <div><small>Contribution</small><b class="${sign(r.cm)}">${signedMoney(r.cm, 2)}</b></div>
  <div><small>On time</small><b>${r.n ? pct((100 * r.ontime) / r.n, 1) : '—'}</b></div>
 </div>`;
}
function calendar() {
  const all = study.policy.openings,
    ids = all.map((d, i) => i).filter((i) => calendarCity === '*' || byShift(i).city === calendarCity);
  const subset = ids.map(byShift),
    wins = subset.filter((x) => x.cm > 0).length,
    net = subset.reduce((a, x) => a + x.cm, 0);
  if (!ids.includes(activeShift))
    activeShift = ids.find((i) => byShift(i).city === 'Hyderabad' && byShift(i).cm > 0) ?? ids[0];
  const locations = ['Bengaluru', 'Mumbai', 'Gurugram', 'Hyderabad'].filter(
    (c) => calendarCity === '*' || calendarCity === c,
  );
  let rows = '';
  for (const c of locations) {
    const stores = study.stores.filter((x) => x.night_enabled && x.city === c);
    stores.forEach(({ store_id }, j) => {
      const strip = ids.filter((i) => byShift(i).store_id === store_id);
      rows += `<div class="strip ${j === 0 ? 'boundary' : ''}"><b>${j === 0 ? c : ''}</b><span>${store_id}</span><div class="cells">${strip
        .map((i) => {
          const r = byShift(i);
          return `<button class="shift" data-shift="${i}" tabindex="${i === activeShift ? 0 : -1}" aria-pressed="${i === activeShift}" title="${r.store_id} · ${roundDate(i % 56)} · ${r.n} orders · ${money(r.cm)}" aria-label="${r.store_id}, ${roundDate(i % 56)}, ${r.n} orders, ${money(r.cm)} contribution" style="--tone:${shiftTone(r)}"></button>`;
        })
        .join('')}</div><strong>${strip.filter((i) => byShift(i).cm > 0).length}/56</strong></div>`;
    });
  }
  const shades =
    colorMode === 'orders'
      ? ['#e4e4ff', '#bcb5fd', '#9681ef', '#6741cb', '#422895']
      : ['#aa2348', '#df5268', '#f9ae9e', '#55c5af', '#0b8776'];
  const labels =
    colorMode === 'orders'
      ? ['<22', '22–30', '31–39', '40–49', '50+']
      : ['Below −₹1,500', '−₹1,500 to −₹750', '−₹750 to ₹0', '₹0 to ₹600', '₹600+'];
  return `<div class="stack">
 <section class="panel mapPanel">
 ${title(fmt(wins) + ' of ' + fmt(subset.length) + ' openings made money', 'Select a square to audit that store-night. The final column counts profitable nights.', select('Store calendar city', 'id="calendarCity"', [['*', 'All cities'], ...cityList().map((c) => [c, c])], calendarCity, 'map-pin'))}
 <div class="row heatTools"><div class="tabset"><button data-tone="profit" class="${colorMode === 'profit' ? 'on' : ''}">Contribution</button><button data-tone="orders" class="${colorMode === 'orders' ? 'on' : ''}">Orders</button></div>
 <span class="legend">${shades.map((col, i) => `<span><i style="--c:${col}"></i>${labels[i]}</span>`).join('')}</span></div>
 <div class="mapScroll"><div class="matrix"><div class="strip"><b>City</b><span>Store</span><div class="wkHead">${range(
   8,
 )
   .map((i) => `<span>${roundDate(i * 7)}</span>`)
   .join('')}</div><strong>Wins</strong></div>${rows}</div></div>
 <div class="row barfoot"><small>${signedMoney(net)} contribution · Each week starts Monday</small>
 <button class="link" data-action="shiftcsv">${icon('download', 16)} Export ${subset.length} rows</button></div>
 </section>
 <section class="panel" id="receipt" aria-live="polite">${shiftInfo(activeShift)}</section>
 <section class="panel">${title('Does the best store hold up?', 'SBEN01 · The only store with positive eight-week contribution')}
 <p>SBEN01 earned ₹2,611 in weeks 1–4 and lost ₹1,974 in weeks 5–8. Its full-period surplus of ₹637 hides that reversal. Compare the two halves before treating one positive store as a model for expansion.</p>
 <button data-slide="3" class="link mt">Test avoidable costs ${icon('arrow-right', 15)}</button></section></div>`;
}
function point(i, focus = false) {
  const node = document.querySelector('[data-shift="' + i + '"]');
  if (!node) return;
  const prev = document.querySelector('.shift[aria-pressed=true]');
  prev?.setAttribute('aria-pressed', 'false');
  if (prev) prev.tabIndex = -1;
  activeShift = i;
  node.setAttribute('aria-pressed', 'true');
  node.tabIndex = 0;
  $('#receipt').innerHTML = shiftInfo(i);
  if (focus) node.focus();
}
root.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.shift !== undefined) {
    point(+d.shift);
    $('#receipt').scrollIntoView({ block: 'nearest' });
  }
  if (d.tone) {
    colorMode = d.tone;
    draw();
  }
  if (d.shiftweek !== undefined) {
    const i = +d.shiftweek,
      r = byShift(i);
    page = 'overview';
    $('main').scrollTop = 0;
    send({ ...defaults, city: r.city, store: r.store_id, week: 1 + Math.floor((i % 56) / 7) });
  }
  if (d.action === 'shiftcsv') {
    const arr = study.policy.openings.filter((r) => calendarCity === '*' || r.city === calendarCity);
    const csv = [Object.keys(arr[0]), ...arr.map(Object.values)].map((r) => r.join(',')).join('\r\n');
    download(URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), 'Night_Owl_openings.csv');
  }
});
root.addEventListener('change', (e) => {
  if (e.target.id === 'calendarCity') {
    calendarCity = e.target.value;
    draw();
  }
});
root.addEventListener('keydown', (e) => {
  if (e.target.dataset.shift === undefined || !e.key.startsWith('Arrow')) return;
  e.preventDefault();
  const el = e.target,
    rows = Array.from(document.querySelectorAll('.strip .cells'));
  const parent = el.parentElement,
    index = Array.from(parent.children).indexOf(el),
    r = rows.indexOf(parent);
  const row = rows[r + (e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0)];
  const next = row?.children[index + (e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0)];
  if (next) point(+next.dataset.shift, true);
});
