function draw(top = false) {
  const offset = top ? 0 : $('main')?.scrollTop || 0;
  const overview = page === 'overview';
  const view = {
    overview: home,
    brief: briefing,
    calendar,
    economics,
    experiment,
    lab,
    forecast,
    ask: askPage,
    evidence,
    memo,
  }[page];
  root.innerHTML = `<div class="overlay" data-action="menu"></div>
 <aside><div class="logo"><img src="owl.svg" alt=""><div><b>Night Owl</b><span>ZIPPTO</span></div><button class="mobile" aria-label="Close menu" data-action="menu">${icon('x')}</button></div>
 <div class="cap">Analytics</div>${nav('overview', 'economics', 'calendar', 'experiment')}
 <div class="cap">Explore</div>${nav('lab', 'forecast', 'ask')}
 <div class="cap">Resources</div>${nav('brief', 'evidence', 'memo')}
 <div class="spacer"></div><button data-action="source" class="source"><i class="dot ${onDevice ? 'offline' : ''}"></i><span>${onDevice ? 'Preview mode' : 'DuckDB connected'}<small>${onDevice ? 'Saved snapshot' : source()}</small></span>${icon('info', 15)}</button>
 <div class="foot"><span>Dataset v1.1</span><span>IST · 8 weeks</span></div></aside>
 <main><div class="wrapper"><header><div class="row"><button class="btnIcon mobile" data-action="menu" aria-label="Menu">${icon('menu')}</button><h1>${overview ? 'Performance overview' : pages[page][1]}</h1></div>
 <div class="row"><div class="date">${icon('calendar-days', 17)}${dates(overview ? f.week : 0)}</div>
 <button class="btn primary" data-action="pdf" aria-label="Download report PDF">${icon('download', 17)}<span class="desk">Download report</span><span class="mobile">PDF</span></button></div></header>
 ${view()}
 <div class="pageFoot"><span>Zippto Night Owl &nbsp;·&nbsp; ${overview ? 'Placed time in IST &nbsp;·&nbsp; Delivered orders only' : 'Full study &nbsp;·&nbsp; India Standard Time'}</span>
 <button data-action="source">${icon('database', 14)}${source()}${overview && !onDevice ? ' · ' + reply.ms + ' ms' : ''}</button></div>
 </div></main><div id="progress">${request ? '<i></i>' : ''}</div>`;
  document.body.classList.remove('menu');
  $('main').scrollTop = offset;
  if (page === 'ask' && messages.length) $('#chatForm').scrollIntoView({ block: 'nearest' });
  if (page === 'evidence' && focusQ) {
    $('#q' + focusQ)?.scrollIntoView({ block: 'start' });
    focusQ = 0;
  }
}
function go(k) {
  page = k;
  draw(true);
}
function download(url, name) {
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 20000);
}
function pdf() {
  const bytes = Uint8Array.from(atob(study.report), (q) => q.charCodeAt(0));
  download(URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })), 'Night_Owl_Report.pdf');
}
function drill(city, store = '*') {
  if (page !== 'overview') {
    page = 'overview';
    $('main').scrollTop = 0;
    send({ ...defaults, city, store });
  } else send({ ...f, city, store });
}
root.addEventListener('click', (e) => {
  const el = e.target.closest(
    '[data-go],[data-action],[data-city],[data-week],[data-q],[data-metric],[data-prompt],[data-preset]',
  );
  if (!el) return;
  const d = el.dataset;
  if (d.go === 'brief') slide = 0;
  if (d.go) go(d.go);
  if (d.city) drill(d.city, d.store || '*');
  if (d.week) send({ ...f, week: +d.week === f.week ? 0 : +d.week });
  if (d.q) {
    focusQ = +d.q;
    go('evidence');
  }
  if (d.metric) {
    metric = +d.metric;
    draw();
    $('#trend').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  if (d.prompt) askQuestion(d.prompt);
  if (d.preset) {
    scenario = { ...scenario, ...presets[d.preset] };
    draw();
  }
  switch (d.action) {
    case 'menu':
      document.body.classList.toggle('menu');
      break;
    case 'reset':
      metric = 0;
      comparison = 'margin';
      send({ ...defaults });
      break;
    case 'pdf':
      pdf();
      break;
    case 'source':
      go('evidence');
      $('#source').open = true;
      $('#source').scrollIntoView({ block: 'start' });
      break;
    case 'register': {
      const data = study.qa.map((a, i) => ({
        number: i + 1,
        question: a.q,
        results: a.rows,
        sql: a.sql,
        definition: qnotes[i],
      }));
      download(
        URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })),
        'Zippto_12_answers_and_SQL.json',
      );
      break;
    }
    case 'csv':
      exportSelection();
      break;
    case 'clear':
      messages = [];
      draw();
      break;
    case 'scenario':
      scenario.location = f.city + '|' + f.store;
      if (!study.baseline[scenario.location]) scenario.location = f.city + '|*';
      go('lab');
      break;
  }
});
root.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.filter) {
    const key = el.dataset.filter,
      p = { ...f, [key]: key === 'week' ? Number(el.value) : el.value };
    if (key === 'city') p.store = '*';
    if (key === 'store' && p.store !== '*')
      p.city = study.stores.find((x) => x.store_id === p.store).city;
    if (
      key === 'band' &&
      p.band === 'Night' &&
      p.store !== '*' &&
      !study.stores.find((x) => x.store_id === p.store).night_enabled
    )
      p.store = '*';
    send(p);
  }
  if (el.id === 'metric') {
    metric = +el.value;
    draw();
  }
  if (el.id === 'hourCity') {
    selectedHour = el.value;
    draw();
  }
  if (el.id === 'location') {
    scenario.location = el.value;
    draw();
  }
});
root.addEventListener('input', (e) => {
  const k = e.target.dataset.slider;
  if (k) {
    scenario[k] = +e.target.value;
    $('#val-' + k).textContent = sliderVal(k);
    $('#labOutput').innerHTML = labOutput();
    $('#comparison').innerHTML = cityComparison();
  }
});
root.addEventListener('submit', (e) => {
  e.preventDefault();
  if (e.target.id === 'chatForm') askQuestion($('#chat').value);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') document.body.classList.remove('menu');
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.hit[data-week]')) {
    e.preventDefault();
    e.target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  }
});
if (onDevice) {
  study = window.PREVIEW;
  receive({ id: 'preview', ...previewSlice(defaults) });
} else {
  window.addEventListener('message', (e) => {
    if (e.source !== parent || e.data?.type !== 'streamlit:render') return;
    const args = e.data.args;
    study = args.study;
    receive(args.reply);
    post('setFrameHeight', { height: window.innerHeight });
  });
  post('componentReady', { apiVersion: 1 });
}
