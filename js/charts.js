import { escapeHtml } from './api.js';

/**
 * Grouped bar chart comparing Current Period vs Previous Period (Power BI-style).
 * @param {Array<{label: string, current: number, previous: number}>} rows
 */
export function renderComparisonBarChart(rows) {
  const width = 520;
  const height = 230;
  const padL = 42;
  const padR = 18;
  const padT = 22;
  const padB = 40;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const maxVal = Math.max(4, ...rows.flatMap((r) => [r.current, r.previous]));

  const groupW = plotW / Math.max(1, rows.length);
  const barW = Math.min(28, groupW * 0.28);

  const gridLines = [0, 0.25, 0.5, 0.75, 1]
    .map((f) => {
      const y = padT + plotH * (1 - f);
      const val = Math.round(maxVal * f);
      return `
        <line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="currentColor" stroke-opacity="0.1" />
        <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="currentColor" fill-opacity="0.55">${val}</text>
      `;
    })
    .join('');

  const bars = rows
    .map((r, i) => {
      const cx = padL + groupW * i + groupW / 2;
      const prevH = (r.previous / maxVal) * plotH;
      const curH = (r.current / maxVal) * plotH;
      const prevY = padT + (plotH - prevH);
      const curY = padT + (plotH - curH);
      return `
        <g>
          <title>${escapeHtml(r.label)} — Previous: ${r.previous}, Current: ${r.current}</title>
          <rect x="${cx - barW - 3}" y="${prevY}" width="${barW}" height="${Math.max(2, prevH)}" rx="4" fill="#6E7685" fill-opacity="0.6" />
          <rect x="${cx + 3}" y="${curY}" width="${barW}" height="${Math.max(2, curH)}" rx="4" fill="#F2A92C" />
          <text x="${cx + 3 + barW / 2}" y="${curY - 5}" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">${r.current}</text>
          <text x="${cx}" y="${height - 14}" text-anchor="middle" font-size="11.5" fill="currentColor" fill-opacity="0.8">${escapeHtml(r.label)}</text>
        </g>
      `;
    })
    .join('');

  return `
    <div>
      <div class="row-between" style="font-size:0.78rem;margin-bottom:8px;">
        <span class="muted">Period-over-Period Output</span>
        <span class="row-gap-sm">
          <span><span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:#6E7685;margin-right:4px;"></span>Previous</span>
          <span><span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:#F2A92C;margin-right:4px;"></span>Current</span>
        </span>
      </div>
      <svg viewBox="0 0 ${width} ${height}" width="100%" role="img" aria-label="Comparison bar chart of current versus previous period">
        ${gridLines}
        ${bars}
      </svg>
    </div>
  `;
}

/**
 * Multi-point area velocity chart for weekly task handovers & completions.
 * @param {Array<{date: string, handed_over: number, completed: number}>} points
 */
export function renderVelocityAreaChart(points) {
  if (!points || points.length < 2) {
    return `<p class="muted" style="padding:24px 0;">Collecting weekly delivery snapshots — complete tasks on the Workflow board to populate trend points.</p>`;
  }
  const width = 520;
  const height = 230;
  const padL = 36;
  const padR = 16;
  const padT = 20;
  const padB = 36;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const maxY = Math.max(4, ...points.flatMap((p) => [p.handed_over || 0, p.completed || 0]));

  const coord = (idx, val) => {
    const x = padL + (idx / (points.length - 1)) * plotW;
    const y = padT + plotH - ((val || 0) / maxY) * plotH;
    return [x, y];
  };

  const handPts = points.map((p, i) => coord(i, p.handed_over));
  const compPts = points.map((p, i) => coord(i, p.completed));

  const linePath = (pts) => pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const areaPath = (pts) =>
    `${linePath(pts)} L${pts[pts.length - 1][0].toFixed(1)},${padT + plotH} L${pts[0][0].toFixed(1)},${padT + plotH} Z`;

  const dots = compPts
    .map(
      ([x, y], i) => `
      <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.8" fill="#29B29F">
        <title>${escapeHtml(points[i].date)}: ${points[i].completed} completed, ${points[i].handed_over} handed over</title>
      </circle>
    `
    )
    .join('');

  const xLabels = points
    .filter((_, i) => i % Math.max(1, Math.floor(points.length / 4)) === 0 || i === points.length - 1)
    .map((p) => {
      const idx = points.indexOf(p);
      const [x] = coord(idx, 0);
      return `<text x="${x.toFixed(1)}" y="${height - 10}" text-anchor="middle" font-size="10.5" fill="currentColor" fill-opacity="0.65">${escapeHtml(p.date.slice(5))}</text>`;
    })
    .join('');

  return `
    <div>
      <div class="row-between" style="font-size:0.78rem;margin-bottom:8px;">
        <span class="muted">8-Week Handover &amp; Completion Trend</span>
        <span class="row-gap-sm">
          <span><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#F2A92C;margin-right:4px;"></span>Handovers</span>
          <span><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#29B29F;margin-right:4px;"></span>Completed</span>
        </span>
      </div>
      <svg viewBox="0 0 ${width} ${height}" width="100%" role="img" aria-label="Weekly handover and completion velocity chart">
        <line x1="${padL}" y1="${padT + plotH}" x2="${width - padR}" y2="${padT + plotH}" stroke="currentColor" stroke-opacity="0.15" />
        <path d="${areaPath(handPts)}" fill="#F2A92C" fill-opacity="0.14" />
        <path d="${linePath(handPts)}" fill="none" stroke="#F2A92C" stroke-width="2.2" />
        <path d="${areaPath(compPts)}" fill="#29B29F" fill-opacity="0.16" />
        <path d="${linePath(compPts)}" fill="none" stroke="#29B29F" stroke-width="2.2" />
        ${dots}
        ${xLabels}
      </svg>
    </div>
  `;
}

/**
 * Crisp SVG Donut Chart with legend.
 * @param {Array<{label: string, value: number, color?: string}>} slices
 */
export function renderDonutChart(slices, centerLabel = 'Total') {
  const palette = ['#F2A92C', '#29B29F', '#E66440', '#5DA9E9', '#C9A26B', '#7D8A99'];
  const total = slices.reduce((s, x) => s + (Number(x.value) || 0), 0);
  if (!total) return `<p class="muted">No data yet.</p>`;

  const r = 54;
  const c = 2 * Math.PI * r;
  let acc = 0;

  const arcs = slices
    .map((s, idx) => {
      const val = Number(s.value) || 0;
      const frac = val / total;
      const dash = frac * c;
      const offset = -acc * c;
      acc += frac;
      const color = s.color || palette[idx % palette.length];
      return `
        <circle
          cx="75" cy="75" r="${r}"
          fill="none"
          stroke="${color}"
          stroke-width="18"
          stroke-dasharray="${dash.toFixed(2)} ${(c - dash).toFixed(2)}"
          stroke-dashoffset="${offset.toFixed(2)}"
          transform="rotate(-90 75 75)"
        >
          <title>${escapeHtml(s.label)}: ${val} (${Math.round(frac * 100)}%)</title>
        </circle>
      `;
    })
    .join('');

  const legend = slices
    .map((s, idx) => {
      const color = s.color || palette[idx % palette.length];
      const pct = Math.round(((Number(s.value) || 0) / total) * 100);
      return `
        <div class="row-between" style="font-size:0.84rem;padding:4px 0;">
          <span class="row-gap-sm">
            <span style="width:10px;height:10px;border-radius:3px;background:${color};display:inline-block;"></span>
            <span>${escapeHtml(s.label)}</span>
          </span>
          <span class="mono">${s.value} <span class="muted">(${pct}%)</span></span>
        </div>
      `;
    })
    .join('');

  return `
    <div style="display:grid;grid-template-columns:150px 1fr;gap:16px;align-items:center;">
      <svg viewBox="0 0 150 150" width="150" height="150" role="img" aria-label="${escapeHtml(centerLabel)} breakdown">
        <circle cx="75" cy="75" r="${r}" fill="none" stroke="currentColor" stroke-opacity="0.08" stroke-width="18" />
        ${arcs}
        <text x="75" y="72" text-anchor="middle" font-size="18" font-weight="750" fill="currentColor">${total}</text>
        <text x="75" y="90" text-anchor="middle" font-size="10" fill="currentColor" fill-opacity="0.6">${escapeHtml(centerLabel)}</text>
      </svg>
      <div>${legend}</div>
    </div>
  `;
}
