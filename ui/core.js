'use strict';
// Shared state for the local preview and the Streamlit component.
const $ = (s) => document.querySelector(s);
const root = $('#root');
const icon = (name, size = 18) =>
  `<svg class="icon" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${icons[name] || icons.info}</svg>`;
const esc = (t) =>
  String(t).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const fmt = (x, d = 0) =>
  Number.isFinite(x)
    ? Number(x)
        .toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d })
        .replace('-', '−')
    : '—';
const money = (x, d = 2) => (Number.isFinite(x) ? (x < 0 ? '−' : '') + '₹' + fmt(Math.abs(x), d) : '—');
const short = (x) => (Math.abs(x) >= 100000 ? money(x / 100000) + ' L' : money(x, 0));
const pct = (x, d = 2) => (Number.isFinite(x) ? fmt(x, d) + '%' : '—');
const sign = (x) => (x >= 0 ? 'good' : 'bad');
const pval = (x) => (x < 0.001 ? '&lt;0.001' : fmt(x, 3));
const range = (n) => Array.from({ length: n }, (_, k) => k);
const roundDate = (offset, long = false) =>
  new Date(Date.UTC(2026, 8, 28 + offset)).toLocaleDateString('en-GB', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    ...(long ? { year: 'numeric' } : {}),
  });
const dates = (w) =>
  w ? roundDate((w - 1) * 7) + ' – ' + roundDate(w * 7 - 1, true) : '28 Sep – 22 Nov 2026';
const pages = {
  brief: ['panel-top', 'Decision brief'],
  calendar: ['calendar-days', 'Store calendar'],
  overview: ['layout-dashboard', 'Overview'],
  economics: ['store', 'Unit economics'],
  experiment: ['flask-conical', 'Fee experiment'],
  lab: ['sliders-horizontal', 'Scenario lab'],
  forecast: ['chart-no-axes-combined', 'Demand forecast'],
  ask: ['sparkles', 'Ask Owl'],
  evidence: ['database', 'Evidence & SQL'],
  memo: ['file-text', 'CFO memo'],
};
const defaults = { city: '*', store: '*', week: 0, arm: '*', band: 'Night' };
let f = { ...defaults },
  study,
  reply,
  request = null,
  lastID = '',
  page = 'overview',
  metric = 0,
  focusQ = 0,
  selectedHour = '*';
let scenario = { location: '*|*', fee: 25, volume: 0, saving: 0 },
  messages = [],
  timer;
const cityList = () => [...new Set(study.stores.map((x) => x.city))];
const storeList = () =>
  study.stores.filter(
    (x) => (f.city === '*' || f.city === x.city) && (f.band !== 'Night' || x.night_enabled),
  );
const onDevice = !!window.PREVIEW;
const source = () =>
  onDevice ? 'Offline preview' : study.mode === 'orders' ? 'Order-level SQL' : 'Aggregate SQL';
function toast(t) {
  $('#toast').textContent = t;
  $('#toast').classList.add('show');
  clearTimeout(timer);
  timer = setTimeout(() => $('#toast').classList.remove('show'), 2800);
}
function post(type, extra) {
  window.parent.postMessage({ isStreamlitMessage: true, type: 'streamlit:' + type, ...extra }, '*');
}
function previewSlice(p) {
  const values = {};
  for (const [key, v] of Object.entries(study.metrics)) {
    const [c, s, w, a, b] = key.split('|');
    if (a !== p.arm || b !== p.band) continue;
    if (
      (c === p.city && s === p.store) ||
      (+w === p.week && (p.city === '*' ? c !== '*' && s === '*' : c === p.city && s !== '*'))
    )
      values[[c, s, w].join('|')] = v;
  }
  return { filters: p, values };
}
function send(p, ask = null) {
  if (request) {
    toast('One query is still running.');
    draw();
    return;
  }
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2);
  request = { id, ask };
  $('#progress').innerHTML = '<i></i>';
  if (onDevice) {
    receive({ ...previewSlice(p), id });
    return;
  }
  post('setComponentValue', { dataType: 'json', value: { id, filters: p } });
  setTimeout(() => {
    if (request?.id === id) {
      request = null;
      draw();
      toast('Query timed out. Retry the selection.');
    }
  }, 20000);
}
function receive(r) {
  if (!r || r.id === lastID || (request && request.id !== r.id)) return;
  if (!request && reply) return;
  lastID = r.id;
  const ask = request?.ask;
  request = null;
  if (r.error) {
    draw();
    toast(r.error);
    return;
  }
  if (ask) {
    addMessage(ask.q, answerMetric(ask, r));
    return;
  }
  reply = r;
  f = r.filters;
  draw();
}
function nav(...ids) {
  return `<nav>${ids.map((k) => `<button data-go="${k}" class="${page === k ? 'selected' : ''}" ${page === k ? 'aria-current="page"' : ''}>${icon(pages[k][0], 19)}${pages[k][1]}</button>`).join('')}</nav>`;
}
