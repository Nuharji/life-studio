/* Life Studio — small charts as SVG: a line (weight, strength over time) and columns (calories per day). One series
   each, in the theme's accent color; the grid stays quiet; every point / column tells its value on hover. */
'use strict';

/* „Nice“ axis steps: 1, 2, 2.5, 5 × 10^n. */
function niceRange(min, max, ticks = 4) {
  if (!isFinite(min) || !isFinite(max)) return {lo: 0, hi: 1, step: 1};
  if (min === max) { min -= 1; max += 1; }
  const raw = (max - min) / ticks, mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw) || 10 * mag;
  return {lo: Math.floor(min / step) * step, hi: Math.ceil(max / step) * step, step};
}

/* points: [{x: 'YYYY-MM-DD', y, label?}] in date order; opts: {unit, digits, goal, goalLabel, h} */
function lineChart(points, opts = {}) {
  if (!points.length) return `<div class="chart-empty">${esc(t('chart.empty'))}</div>`;
  const W = 640, H = opts.h || 200, L = 44, R = 12, T = 12, B = 24;
  const xs = points.map(p => parseDay(p.x).getTime()), x0 = Math.min(...xs), x1 = Math.max(...xs);
  let ys = points.map(p => p.y);
  if (opts.goal != null) ys = ys.concat(opts.goal);
  const {lo, hi, step} = niceRange(Math.min(...ys), Math.max(...ys));
  const X = v => x1 === x0 ? L + (W - L - R) / 2 : L + (v - x0) / (x1 - x0) * (W - L - R);
  const Y = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const d = opts.digits ?? 1, unit = opts.unit ? ' ' + opts.unit : '';
  let grid = '';
  for (let v = lo; v <= hi + step / 2; v += step) grid += `<line class="grid" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text class="ax" x="${L - 6}" y="${Y(v) + 3.5}" text-anchor="end">${num(v, d)}</text>`;
  const labels = [0, Math.floor((points.length - 1) / 2), points.length - 1].filter((v, i, a) => a.indexOf(v) === i)
    .map(i => `<text class="ax" x="${X(xs[i])}" y="${H - 6}" text-anchor="${i === 0 && points.length > 1 ? 'start' : i === points.length - 1 && points.length > 1 ? 'end' : 'middle'}">${esc(shortDate(points[i].x))}</text>`).join('');
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${X(xs[i]).toFixed(1)} ${Y(p.y).toFixed(1)}`).join(' ');
  const goal = opts.goal != null ? `<line class="goal" x1="${L}" x2="${W - R}" y1="${Y(opts.goal)}" y2="${Y(opts.goal)}"/><text class="ax goal-t" x="${W - R}" y="${Y(opts.goal) - 4}" text-anchor="end">${esc(opts.goalLabel || '')}</text>` : '';
  const dots = points.length <= 60 ? points.map((p, i) => `<circle class="dot" cx="${X(xs[i])}" cy="${Y(p.y)}" r="3"/>`).join('') : '';
  const last = points[points.length - 1];
  const hits = points.map((p, i) => `<circle class="hit" cx="${X(xs[i])}" cy="${Y(p.y)}" r="9"><title>${esc(dayLabel(p.x))}: ${esc(num(p.y, d) + unit)}${p.label ? ' · ' + esc(p.label) : ''}</title></circle>`).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.title || '')}">${grid}${goal}<path class="line" d="${path}"/>${dots}
    <circle class="dot last" cx="${X(xs[xs.length - 1])}" cy="${Y(last.y)}" r="4.5"/><text class="val" x="${Math.min(X(xs[xs.length - 1]), W - R - 2)}" y="${Y(last.y) - 9}" text-anchor="end">${esc(num(last.y, d) + unit)}</text>${labels}${hits}</svg>`;
}

/* bars: [{label, v, title, today?}]; opts: {goal, goalLabel, h, unit} */
function barChart(bars, opts = {}) {
  const W = 640, H = opts.h || 170, L = 44, R = 12, T = 12, B = 22;
  const max = Math.max(1, ...bars.map(b => b.v), opts.goal || 0);
  const {hi, step} = niceRange(0, max, 3);
  const Y = v => T + (1 - v / hi) * (H - T - B);
  const n = bars.length, slot = (W - L - R) / n, bw = Math.max(4, Math.min(40, slot - 6));
  let grid = '';
  for (let v = 0; v <= hi + step / 2; v += step) grid += `<line class="grid" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text class="ax" x="${L - 6}" y="${Y(v) + 3.5}" text-anchor="end">${num(v)}</text>`;
  const cols = bars.map((b, i) => {
    const x = L + i * slot + (slot - bw) / 2, y = Y(b.v), h = Math.max(0, Y(0) - y);
    const r = Math.min(4, bw / 2, h);
    const shape = h > 0 ? `<path class="col${b.today ? ' today' : ''}${opts.goal && b.v > opts.goal * 1.05 ? ' over' : ''}" d="M${x} ${Y(0)}V${y + r}q0 -${r} ${r} -${r}h${bw - 2 * r}q${r} 0 ${r} ${r}V${Y(0)}z"/>` : '';
    return `${shape}<text class="ax${b.today ? ' strong' : ''}" x="${x + bw / 2}" y="${H - 6}" text-anchor="middle">${esc(b.label)}</text>
      <rect class="hit" x="${L + i * slot}" y="${T}" width="${slot}" height="${H - T - B}"><title>${esc(b.title || '')}</title></rect>`;
  }).join('');
  const goal = opts.goal ? `<line class="goal" x1="${L}" x2="${W - R}" y1="${Y(opts.goal)}" y2="${Y(opts.goal)}"/><text class="ax goal-t" x="${W - R}" y="${Y(opts.goal) - 4}" text-anchor="end">${esc(opts.goalLabel || '')}</text>` : '';
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.title || '')}">${grid}${cols}${goal}</svg>`;
}
