// SVG plots are generated from the selected observations. No external chart service.
function curve(xs, ys) {
  let s = `M${xs[0]},${ys[0]}`;
  for (let i = 1; i < xs.length; i++) {
    const h = (xs[i] - xs[i - 1]) / 3;
    const slope = (j) => {
      if (!j) return ys[1] - ys[0];
      if (j === ys.length - 1) return ys[j] - ys[j - 1];
      const a = ys[j] - ys[j - 1],
        b = ys[j + 1] - ys[j];
      return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
    };
    s += ` C${xs[i - 1] + h},${ys[i - 1] + slope(i - 1) / 3} ${xs[i] - h},${ys[i] - slope(i) / 3} ${xs[i]},${ys[i]}`;
  }
  return s;
}
function spark(v, col, id) {
  const a = Math.min(...v),
    b = Math.max(...v);
  const xs = range(v.length).map((i) => (i * 130) / (v.length - 1)),
    ys = v.map((d) => (b === a ? 14 : 25 - ((d - a) * 22) / (b - a)));
  const line = curve(xs, ys);
  return `<svg class="spark" viewBox="0 0 130 32" preserveAspectRatio="none" aria-hidden="true">
 <defs><linearGradient id="g${id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${col}" stop-opacity=".24"/><stop offset="1" stop-color="${col}" stop-opacity=".025"/></linearGradient></defs>
 <path d="${line}V32H0Z" fill="url(#g${id})"/><path d="${line}" stroke="${col}" stroke-linecap="round" stroke-width="2.1" fill="none" vector-effect="non-scaling-stroke"/></svg>`;
}
function nice(lo, hi) {
  const dist = hi - lo || Math.abs(hi) * 0.05 || 1;
  const unit = 10 ** Math.floor(Math.log10(dist / 4));
  const step = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 7.5, 8, 10, 12.5]
    .map((x) => x * unit)
    .find((x) => x >= dist / 4 - 1e-10);
  const min = Math.floor((lo - dist * 0.08) / step) * step,
    max = Math.ceil((hi + dist * 0.06) / step) * step;
  return { min, max, step, count: Math.round((max - min) / step) };
}
function chart({
  id = 'weekly',
  series,
  labels,
  tooltip,
  axis = fmt,
  active = -1,
  interactive = false,
  desc = '',
  height = 215,
  width = 610,
  intervals = null,
  baseline = null,
  compact = false,
  marker = null,
}) {
  const mobile = window.innerWidth < 545;
  if (mobile) {
    height = 230;
    width = 386;
  }
  const all = series.flatMap((s) => s.v).filter(Number.isFinite);
  if (intervals) all.push(...intervals.flat());
  if (Number.isFinite(baseline)) all.push(baseline);
  if (!all.length) return '<div class="empty">No observations</div>';
  const { min, max, count, step } = nice(Math.min(...all), Math.max(...all));
  const L = mobile ? 58 : 64,
    R = mobile ? 23 : 22,
    T = 13,
    B = height - 32,
    n = labels.length,
    span = (width - L - R) / (n - 1);
  const X = (i) => L + i * span,
    Y = (v) => T + ((B - T) * (max - v)) / (max - min);
  const xs = range(n).map(X);
  let plot = '';
  for (let j = 0; j <= count; j++) {
    const v = +(min + j * step).toFixed(6),
      y = Y(v);
    plot += `<line x1="${L}" x2="${width - R}" y1="${y}" y2="${y}" stroke="${v === baseline ? '#b8b6d4' : '#e1e4f0'}" stroke-dasharray="4 4"/><text text-anchor="end" x="${L - 12}" y="${y + 4}">${axis(v)}</text>`;
  }
  if (baseline !== null)
    plot += `<path d="M${L} ${Y(baseline)}H${width - R}" stroke="#9d9ab2" stroke-dasharray="5 4"/>`;
  if (intervals) {
    const pts = intervals
      .map((a, i) => [X(i), Y(a[1])])
      .concat(intervals.map((a, i) => [X(i), Y(a[0])]).reverse());
    plot += `<polygon points="${pts.map((x) => x.join(',')).join(' ')}" fill="#8268f2" opacity=".16"/>`;
  }
  series.forEach((s, k) => {
    const colour = s.color || '#7049ed',
      ys = s.v.map(Y);
    const line = s.straight
      ? xs
          .map((x, i) =>
            Number.isFinite(ys[i]) ? `${Number.isFinite(ys[i - 1]) ? 'L' : 'M'}${x} ${ys[i]}` : '',
          )
          .join(' ')
      : curve(xs, ys);
    if (s.area)
      plot += `<defs><linearGradient id="fill${id}${k}" x2="0" y2="1"><stop stop-color="${colour}" stop-opacity=".26"/><stop offset="1" stop-color="${colour}" stop-opacity=".015"/></linearGradient></defs><path d="${line} L${xs[n - 1]} ${B} H${L}Z" fill="url(#fill${id}${k})"/>`;
    plot += `<path d="${line}" fill="none" stroke="${colour}" vector-effect="non-scaling-stroke" stroke-width="${s.straight ? 2.25 : 3}" stroke-linecap="round" stroke-linejoin="round" ${s.dash ? 'stroke-dasharray="6 4"' : ''}/>`;
    if (!compact)
      xs.forEach((x, i) => {
        if (active === i)
          plot += `<circle cx="${x}" cy="${ys[i]}" r="10" fill="${colour}" opacity=".21"/>`;
        plot += `<circle cx="${x}" cy="${ys[i]}" r="4.9" fill="${colour}" stroke="white" stroke-width="2.3"/>`;
      });
  });
  if (marker) {
    const x = X(marker.at),
      y = Y(marker.value);
    plot += `<path d="M${x} ${B}V${y}" stroke="#6340dd" stroke-dasharray="3 3"/><circle cx="${x}" cy="${y}" r="11" fill="#7857e5" opacity=".17"/><circle cx="${x}" cy="${y}" r="5.4" class="focus"/>`;
  }
  labels.forEach((l, i) => {
    const x = X(i),
      left = Math.max(L - 14, x - span / 2),
      right = Math.min(width - R + 14, x + span / 2);
    if (l)
      plot += `<text x="${x}" y="${height - 6}" text-anchor="middle" class="${i === active ? 'data' : ''}">${l}</text>`;
    plot += `<rect x="${left}" y="0" width="${right - left}" height="${B + 7}" class="hit" rx="5" tabindex="${compact ? -1 : 0}" data-x="${x / width}" data-tip="${esc(tooltip(i))}" aria-label="${esc(tooltip(i))}" ${interactive ? 'role="button" data-week="' + (i + 1) + '"' : ''}/>`;
  });
  return `<div class="chart"><svg class="plot" viewBox="0 0 ${width} ${height}" role="group" aria-label="${esc(desc)}">${plot}</svg><div class="tooltip" role="tooltip"></div></div>`;
}
function showTip(ev) {
  const target = ev.target.closest('.hit');
  if (!target) return;
  const panel = target.closest('.chart'),
    tip = panel.querySelector('.tooltip');
  tip.textContent = target.dataset.tip;
  tip.style.left =
    Math.max(
      0,
      Math.min(
        panel.clientWidth - tip.offsetWidth,
        panel.clientWidth * +target.dataset.x - tip.offsetWidth / 2,
      ),
    ) + 'px';
  tip.classList.add('show');
}
['pointerover', 'focusin'].forEach((type) => document.addEventListener(type, showTip));
['pointerout', 'focusout'].forEach((type) =>
  document.addEventListener(type, (ev) =>
    ev.target.closest('.hit')?.closest('.chart').querySelector('.tooltip').classList.remove('show'),
  ),
);
