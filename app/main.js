/* Union by Numbers — single-file app. Hash router, tile-grid map, SVG charts.
   All figures live in data.js; nothing is fetched from the network. */
import { STATES, NATIONAL, METRICS } from './data.js';

/* ---------- formatting ---------- */
const nf = new Intl.NumberFormat('en-US');
const nf1 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const fmt = {
  num: (v) => nf.format(v),
  money: (v) => '$' + nf.format(Math.round(v)),
  moneyM: (v) => '$' + nf1.format(v / 1000) + 'B',
  pct1: (v) => nf1.format(v) + '%',
  yrs: (v) => nf1.format(v) + ' yrs',
};
const metricByKey = Object.fromEntries(METRICS.map((m) => [m.key, m]));
const fmtVal = (key, v) => (v == null ? '—' : fmt[metricByKey[key].fmt](v));
const stateByAbbr = Object.fromEntries(STATES.map((s) => [s.abbr, s]));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- tile grid map ---------- */
/* col,row per state in a 12 x 8 tile grid (standard tile-gram layout). */
const TILES = {
  AK: [0, 0], ME: [11, 0], WI: [6, 1], VT: [10, 1], NH: [11, 1],
  WA: [0, 2], ID: [1, 2], MT: [2, 2], ND: [3, 2], MN: [4, 2], IL: [5, 2], MI: [6, 2], NY: [7, 2], MA: [8, 2], RI: [9, 2],
  OR: [0, 3], NV: [1, 3], WY: [2, 3], SD: [3, 3], IA: [4, 3], IN: [5, 3], OH: [6, 3], PA: [7, 3], NJ: [8, 3], CT: [9, 3],
  CA: [0, 4], UT: [1, 4], CO: [2, 4], NE: [3, 4], MO: [4, 4], KY: [5, 4], WV: [6, 4], VA: [7, 4], MD: [8, 4], DE: [9, 4],
  AZ: [1, 5], NM: [2, 5], KS: [3, 5], AR: [4, 5], TN: [5, 5], NC: [6, 5], SC: [7, 5], DC: [9, 5],
  OK: [3, 6], LA: [4, 6], MS: [5, 6], AL: [6, 6], GA: [7, 6],
  HI: [0, 7], TX: [3, 7], FL: [7, 7],
};
const SEQUENTIAL = ['#e8eef4', '#c3d5e4', '#8fb0cb', '#4f83ac', '#1d4a6e', '#12324e'];
const DIVERGING = ['#14655a', '#4d8a7f', '#9dbfb8', '#e8eef4', '#e8b7a8', '#c25e2e', '#8f3d1c'];
function colorFor(key, v) {
  const vals = STATES.map((s) => s[key]).filter((x) => x != null).sort((a, b) => a - b);
  const lo = vals[0], hi = vals[vals.length - 1];
  const badHigh = key === 'unemp' || key === 'poverty';
  if (badHigh) {
    const t = (v - lo) / (hi - lo);
    const idx = Math.min(DIVERGING.length - 1, Math.floor(t * DIVERGING.length));
    return DIVERGING[idx];
  }
  const t = (v - lo) / (hi - lo);
  const idx = Math.min(SEQUENTIAL.length - 1, Math.floor(t * SEQUENTIAL.length));
  return SEQUENTIAL[idx];
}
function tileMapHTML(metricKey, selectedAbbr) {
  const cells = [];
  const grid = Array.from({ length: 8 }, () => Array(12).fill(null));
  for (const [abbr, [c, r]] of Object.entries(TILES)) grid[r][c] = abbr;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 12; c++) {
      const abbr = grid[r][c];
      if (!abbr) { cells.push('<span class="tile empty" aria-hidden="true"></span>'); continue; }
      const s = stateByAbbr[abbr];
      const color = colorFor(metricKey, s[metricKey]);
      const val = fmtVal(metricKey, s[metricKey]);
      const light = ['#e8eef4', '#c3d5e4', '#9dbfb8'].includes(color);
      const tc = light ? 'color:#12324e;text-shadow:none' : '';
      cells.push(`<button type="button" class="tile${abbr === selectedAbbr ? ' sel' : ''}" style="background:${color};${tc}" data-abbr="${abbr}" title="${esc(s.name)} — ${esc(metricByKey[metricKey].label)}: ${val}">${abbr}<small>${val}</small></button>`);
    }
  }
  return `<div class="tilemap" role="group" aria-label="Map of the United States">${cells.join('')}</div>`;
}
function legendHTML(metricKey) {
  const badHigh = metricKey === 'unemp' || metricKey === 'poverty';
  const pal = badHigh ? DIVERGING : SEQUENTIAL;
  const lo = badHigh ? 'Low (better)' : 'Low';
  const hi = badHigh ? 'High (worse)' : 'High';
  return `<div class="legend"><span>${lo}</span><span class="swatches">${pal.map((c) => `<i style="background:${c}"></i>`).join('')}</span><span>${hi}</span></div>`;
}

/* ---------- SVG charts ---------- */
function lineChart(series, { w = 640, h = 240, yfmt = (v) => v, color = '#c25e2e' } = {}) {
  const padL = 56, padR = 14, padT = 14, padB = 30;
  const xs = series.map((p) => p[0]), ys = series.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const y0 = Math.min(...ys) * 0.92, y1 = Math.max(...ys) * 1.04;
  const X = (x) => padL + ((x - x0) / (x1 - x0 || 1)) * (w - padL - padR);
  const Y = (y) => padT + (1 - (y - y0) / (y1 - y0 || 1)) * (h - padT - padB);
  const pts = series.map(([x, y]) => `${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join(' ');
  const area = `M${X(x0)},${Y(y0)} L` + series.map(([x, y]) => `${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join(' L') + ` L${X(x1)},${Y(y0)} Z`;
  const ticks = 4;
  let grid = '';
  for (let i = 0; i <= ticks; i++) {
    const v = y0 + ((y1 - y0) * i) / ticks;
    grid += `<line class="gridline" x1="${padL}" y1="${Y(v)}" x2="${w - padR}" y2="${Y(v)}"/><text class="tick" x="${padL - 7}" y="${Y(v) + 4}" text-anchor="end">${yfmt(v)}</text>`;
  }
  const labels = series.filter((_, i) => i % 2 === 0 || i === series.length - 1)
    .map(([x]) => `<text class="tick" x="${X(x)}" y="${h - 8}" text-anchor="middle">${x}</text>`).join('');
  const last = series[series.length - 1];
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Line chart">
    ${grid}<path class="area" d="${area}"/><polyline class="line" points="${pts}" style="stroke:${color}"/>
    <circle class="dot" cx="${X(last[0])}" cy="${Y(last[1])}" r="4"/>
    <text class="tick" x="${X(last[0]) - 8}" y="${Y(last[1]) - 10}" text-anchor="end" font-weight="700" fill="#16232e">${yfmt(last[1])}</text>
    ${labels}</svg>`;
}
function hbarChart(rows, { w = 640, barH = 26, gap = 10, fmtV = (v) => v } = {}) {
  const max = Math.max(...rows.map((r) => r[1]));
  const labelW = 150, valW = 86;
  const h = rows.length * (barH + gap) + 8;
  const bars = rows.map(([label, v, hot], i) => {
    const y = 4 + i * (barH + gap);
    const bw = Math.max(2, ((w - labelW - valW - 12) * v) / max);
    return `<text class="tick" x="${labelW - 8}" y="${y + barH / 2 + 4}" text-anchor="end" font-size="12.5" fill="#3d4f5e">${esc(label)}</text>
      <rect class="bar${hot ? ' hot' : ''}" x="${labelW}" y="${y}" width="${bw.toFixed(1)}" height="${barH}" rx="3"/>
      <text class="tick" x="${labelW + bw + 8}" y="${y + barH / 2 + 4}" font-weight="700" fill="#16232e">${fmtV(v)}</text>`;
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Bar chart">${bars}</svg>`;
}

/* ---------- shared bits ---------- */
function kpiCards() {
  const n = NATIONAL;
  return `<div class="kpis">
    <div class="kpi"><div class="k-label">Population</div><div class="k-value">${nf.format(n.pop2025)}</div><div class="k-sub">July 1, 2025 estimate · U.S. Census Bureau</div></div>
    <div class="kpi warm"><div class="k-label">Gross domestic product</div><div class="k-value">$${nf1.format(n.gdp_annual_b['2024'] / 1000)} trillion</div><div class="k-sub">2024, current dollars · BEA via FRED, annual average</div></div>
    <div class="kpi green"><div class="k-label">Median household income</div><div class="k-value">${fmt.money(n.income2023)}</div><div class="k-sub">American Community Survey, 2023</div></div>
    <div class="kpi"><div class="k-label">Unemployment rate</div><div class="k-value">${nf1.format(n.unemp_latest)}%</div><div class="k-sub">Bureau of Labor Statistics, ${esc(n.unemp_latest_date.slice(0, 7))}</div></div>
    <div class="kpi warm"><div class="k-label">Life expectancy at birth</div><div class="k-value">${nf1.format(n.life2023)} years</div><div class="k-sub">CDC, National Vital Statistics System, 2023</div></div>
    <div class="kpi green"><div class="k-label">Poverty rate</div><div class="k-value">${nf1.format(n.poverty2023)}%</div><div class="k-sub">American Community Survey, 2023</div></div>
  </div>`;
}
function rankOf(key, abbr, desc = true) {
  const sorted = [...STATES].sort((a, b) => desc ? b[key] - a[key] : a[key] - b[key]);
  return sorted.findIndex((s) => s.abbr === abbr) + 1;
}
function stateLink(s) { return `<a href="#/state/${s.abbr}">${esc(s.name)}</a>`; }
function setNav(route) {
  document.querySelectorAll('.mainnav a').forEach((a) => {
    a.classList.toggle('active', a.dataset.nav === route);
  });
}

/* ---------- views ---------- */
function viewHome() {
  const n = NATIONAL;
  const gdpSeries = Object.entries(n.gdp_annual_b).map(([y, v]) => [+y, v]);
  const unempSeries = Object.entries(n.unemp_annual).map(([y, v]) => [+y, v]);
  const popSeries = Object.entries(n.pop_annual_k).map(([y, v]) => [+y, Math.round(v / 1000)]);
  const topPop = [...STATES].sort((a, b) => b.pop2025 - a.pop2025).slice(0, 6)
    .map((s) => [s.name, s.pop2025 / 1e6, s.abbr === 'CA']).reverse();
  const topGdp = [...STATES].sort((a, b) => b.gdp2024 - a.gdp2024).slice(0, 6)
    .map((s) => [s.name, s.gdp2024, s.abbr === 'CA']).reverse();
  const fastest = [...STATES].sort((a, b) => b.growth - a.growth).slice(0, 5);
  return `
  <h1>The United States in figures</h1>
  <p class="lede">One country, fifty states and a federal district — <b>${nf.format(n.pop2025)} people</b>, a <b>$${nf1.format(n.gdp_annual_b['2024'] / 1000)} trillion</b> economy and a median household income of <b>${fmt.money(n.income2023)}</b>. Explore every state below, compare them head to head, or start with the map.</p>
  ${kpiCards()}
  <div class="section-head"><h2>Every state at a glance</h2><span class="small">Tile map — each square is one state, coloured by the chosen measure. Tap a tile for its full profile.</span></div>
  <div class="card map-panel">
    <div class="map-tools"><span class="lbl">Colour by:</span><span id="metric-chips"></span></div>
    <div id="map-holder"></div>
    <div id="map-legend"></div>
    <p class="map-readout" id="map-readout">Choose a state on the map to see its headline numbers.</p>
  </div>
  <div class="grid-2" style="margin-top:18px">
    <div class="card"><h3>National output, 2015–2025</h3>
      ${lineChart(gdpSeries, { yfmt: (v) => '$' + Math.round(v / 1000) + 'T' })}
      <p class="chart-note">Nominal GDP, $ billion, annual average of quarterly figures. Source: Bureau of Economic Analysis via FRED.</p></div>
    <div class="card"><h3>Unemployment, 2015–2026</h3>
      ${lineChart(unempSeries, { yfmt: (v) => v.toFixed(0) + '%', color: '#14655a' })}
      <p class="chart-note">Annual average unemployment rate; 2026 covers January–September. Source: Bureau of Labor Statistics via FRED. The 2020 spike is the pandemic recession.</p></div>
  </div>
  <div class="grid-2" style="margin-top:18px">
    <div class="card"><h3>Largest states by population</h3>
      ${hbarChart(topPop, { fmtV: (v) => nf1.format(v) + 'M' })}
      <p class="chart-note">Population, millions, July 1 2025 estimates. Source: U.S. Census Bureau.</p></div>
    <div class="card"><h3>Largest state economies</h3>
      ${hbarChart(topGdp, { fmtV: (v) => '$' + nf.format(Math.round(v / 1000)) + 'B' })}
      <p class="chart-note">GDP, 2024, current dollars. Source: Bureau of Economic Analysis. California alone is larger than most countries.</p></div>
  </div>
  <div class="card" style="margin-top:18px"><h3>Fastest-growing states since the 2020 census</h3>
    <p class="small" style="margin-top:0">Population change, April 2020 → July 2025. The South and Mountain West keep gaining; the Northeast and Midwest mostly stand still.</p>
    <div class="table-scroll"><table class="data"><thead><tr><th>State</th><th>2020</th><th>2025</th><th>Change</th></tr></thead><tbody>
    ${fastest.map((s) => `<tr><td>${stateLink(s)}</td><td class="num">${nf.format(s.pop2020)}</td><td class="num">${nf.format(s.pop2025)}</td><td class="num"><b>+${nf1.format(s.growth)}%</b></td></tr>`).join('')}
    </tbody></table></div></div>`;
}

function viewStates() {
  return `
  <h1>All 50 states &amp; the District of Columbia</h1>
  <p class="lede">Every jurisdiction, sortable on any measure. Tap a state name for its full profile.</p>
  <div class="searchrow"><input type="search" id="q" placeholder="Search a state…" aria-label="Search states"><span class="small" id="count"></span></div>
  <div class="card table-scroll"><table class="data" id="states-table">
    <thead><tr>
      <th class="sortable" data-k="name">State</th><th class="sortable" data-k="pop2025">Population</th>
      <th class="sortable" data-k="gdp2024">GDP</th><th class="sortable" data-k="gdp_pc">GDP / capita</th>
      <th class="sortable" data-k="income2023">Median income</th><th class="sortable" data-k="unemp">Unemployment</th>
      <th class="sortable" data-k="life2023">Life exp.</th><th class="sortable" data-k="poverty">Poverty</th>
    </tr></thead><tbody id="states-body"></tbody></table></div>
  <p class="small">Population: Census Bureau, July 1 2025. GDP: BEA 2024. Income &amp; poverty: ACS 2023. Unemployment: BLS, August 2026. Life expectancy: CDC 2023.</p>`;
}
function renderStatesTable(sortKey = 'pop2025', desc = true, query = '') {
  const body = document.getElementById('states-body');
  if (!body) return;
  let rows = STATES.filter((s) => s.name.toLowerCase().includes(query.toLowerCase()));
  rows.sort((a, b) => {
    const va = a[sortKey], vb = b[sortKey];
    if (typeof va === 'string') return desc ? vb.localeCompare(va) : va.localeCompare(vb);
    return desc ? vb - va : va - vb;
  });
  body.innerHTML = rows.map((s) => `<tr>
    <td>${stateLink(s)}</td><td class="num">${nf.format(s.pop2025)}</td>
    <td class="num">${fmt.moneyM(s.gdp2024)}</td><td class="num">${fmt.money(s.gdp_pc)}</td>
    <td class="num">${fmt.money(s.income2023)}</td><td class="num">${nf1.format(s.unemp)}%</td>
    <td class="num">${nf1.format(s.life2023)}</td><td class="num">${nf1.format(s.poverty)}%</td></tr>`).join('');
  const c = document.getElementById('count');
  if (c) c.textContent = `${rows.length} of 51 jurisdictions`;
}

function viewState(abbr) {
  const s = stateByAbbr[abbr];
  if (!s) return `<div class="error"><h1>Unknown state</h1><p>There is no state with the code “${esc(abbr)}”. <a href="#/states">Browse all states</a>.</p></div>`;
  const n = NATIONAL;
  const vsRows = [
    ['Population', s.pop2025, n.pop2025, (v) => nf.format(v), false],
    ['GDP', s.gdp2024, n.gdp2024_m / 51, (v) => fmt.moneyM(v), false],
    ['GDP per capita', s.gdp_pc, Math.round(n.gdp2024_m * 1e6 / n.pop2025), (v) => fmt.money(v), false],
    ['Median household income', s.income2023, n.income2023, (v) => fmt.money(v), false],
    ['Unemployment rate', s.unemp, n.unemp_latest, (v) => nf1.format(v) + '%', true],
    ['Life expectancy', s.life2023, n.life2023, (v) => nf1.format(v) + ' yrs', false],
    ['Poverty rate', s.poverty, n.poverty2023, (v) => nf1.format(v) + '%', true],
  ];
  const chips = [
    [`#${rankOf('pop2025', abbr)} in population`, false],
    [`#${rankOf('gdp2024', abbr)} in GDP`, false],
    [`#${rankOf('income2023', abbr)} in median income`, false],
    [`#${rankOf('unemp', abbr, false)} lowest unemployment`, rankOf('unemp', abbr, false) > 25],
    [`#${rankOf('life2023', abbr)} in life expectancy`, false],
  ];
  return `
  <div class="state-hero">
    <div><h1 style="margin-bottom:2px">${esc(s.name)}</h1>
    <p class="lede" style="margin-bottom:0">${esc(s.name)} is home to <b>${nf.format(s.pop2025)} people</b> and produces <b>${fmt.moneyM(s.gdp2024)}</b> of output a year — <b>${fmt.money(s.gdp_pc)}</b> per resident.</p></div>
    <span class="abbr-badge">${s.abbr}</span>
  </div>
  <div class="rank-chips">${chips.map(([t, low]) => `<span class="rank-chip${low ? ' low' : ''}">${t}</span>`).join('')}</div>
  ${kpiCardsForState(s)}
  <div class="grid-2" style="margin-top:18px">
    <div class="card"><h3>${esc(s.name)} vs. the United States</h3>
      <p class="legend-inline"><i style="background:#1d4a6e"></i>${esc(s.name)}<i class="us"></i>U.S. average / typical state</p>
      ${vsRows.map(([label, v, us, f]) => {
        const max = Math.max(v, us) * 1.08;
        return `<div class="vsbar-row"><div class="vsbar-lab">${label}<small>U.S.: ${f(us)}</small></div>
        <div class="vsbar-track"><div class="vsbar-fill" style="width:${(v / max * 100).toFixed(1)}%"></div><div class="vsbar-mark" style="left:${(us / max * 100).toFixed(1)}%"></div></div>
        <div class="vsbar-val">${f(v)}</div></div>`;
      }).join('')}
      <p class="chart-note">Bars are ${esc(s.name)}; the orange tick is the national figure (for GDP, the average state).</p></div>
    <div class="card"><h3>At a glance</h3>
      <table class="data"><tbody>
      <tr><td>Population (July 1, 2025)</td><td class="num"><b>${nf.format(s.pop2025)}</b></td></tr>
      <tr><td>Population (April 1, 2020)</td><td class="num">${nf.format(s.pop2020)}</td></tr>
      <tr><td>Growth since 2020</td><td class="num"><b>${s.growth >= 0 ? '+' : ''}${nf1.format(s.growth)}%</b> — rank #${rankOf('growth', abbr)} of 51</td></tr>
      <tr><td>GDP (2024)</td><td class="num"><b>${fmt.moneyM(s.gdp2024)}</b></td></tr>
      <tr><td>GDP per capita (2024)</td><td class="num">${fmt.money(s.gdp_pc)} — rank #${rankOf('gdp_pc', abbr)} of 51</td></tr>
      <tr><td>Median household income (2023)</td><td class="num">${fmt.money(s.income2023)}</td></tr>
      <tr><td>Unemployment (Aug 2026)</td><td class="num">${nf1.format(s.unemp)}%</td></tr>
      <tr><td>Life expectancy (2023)</td><td class="num">${nf1.format(s.life2023)} years</td></tr>
      <tr><td>Poverty rate (2023)</td><td class="num">${nf1.format(s.poverty)}%</td></tr>
      </tbody></table>
      <p class="chart-note">Sources: Census Bureau; Bureau of Economic Analysis; American Community Survey; Bureau of Labor Statistics; CDC.</p>
      <p><a href="#/compare">Compare ${esc(s.name)} with other states →</a></p></div>
  </div>`;
}
function kpiCardsForState(s) {
  return `<div class="kpis">
    <div class="kpi"><div class="k-label">Population</div><div class="k-value">${nf.format(s.pop2025)}</div><div class="k-sub">${s.growth >= 0 ? '+' : ''}${nf1.format(s.growth)}% since the 2020 census</div></div>
    <div class="kpi warm"><div class="k-label">GDP</div><div class="k-value">${fmt.moneyM(s.gdp2024)}</div><div class="k-sub">${fmt.money(s.gdp_pc)} per resident</div></div>
    <div class="kpi green"><div class="k-label">Median household income</div><div class="k-value">${fmt.money(s.income2023)}</div><div class="k-sub">U.S. median: ${fmt.money(NATIONAL.income2023)}</div></div>
  </div>`;
}

function viewCompare() {
  return `
  <h1>Compare states</h1>
  <p class="lede">Pick up to three states and see them side by side on every measure we track.</p>
  <div class="compare-picks"><label for="cmp-add"><b>Add a state:</b></label>
    <select id="cmp-add"><option value="">Choose…</option>${STATES.map((s) => `<option value="${s.abbr}">${esc(s.name)}</option>`).join('')}</select>
    <span id="cmp-picked"></span></div>
  <div id="cmp-out"><p class="small">Add two or three states to compare. Try California, Texas and New York — the three largest economies.</p></div>`;
}
let cmpPicked = ['CA', 'TX'];
function renderCompare() {
  const out = document.getElementById('cmp-out');
  const pickedEl = document.getElementById('cmp-picked');
  if (!out) return;
  if (pickedEl) pickedEl.innerHTML = cmpPicked.map((a) => `<span class="picked">${esc(stateByAbbr[a].name)} <button type="button" data-rm="${a}" aria-label="Remove ${esc(stateByAbbr[a].name)}">×</button></span>`).join('');
  if (cmpPicked.length < 2) { out.innerHTML = '<p class="small">Add at least two states to compare.</p>'; return; }
  const rows = METRICS.filter((m) => m.key !== 'growth');
  out.innerHTML = `<div class="card"><h3>${cmpPicked.map((a) => esc(stateByAbbr[a].name)).join(' vs. ')}</h3>
    <div class="table-scroll"><table class="data"><thead><tr><th>Measure</th>${cmpPicked.map((a) => `<th>${a}</th>`).join('')}</tr></thead><tbody>
    ${rows.map((m) => `<tr><td>${m.label} <span class="small">(${m.note})</span></td>${cmpPicked.map((a) => `<td class="num"><b>${fmtVal(m.key, stateByAbbr[a][m.key])}</b></td>`).join('')}</tr>`).join('')}
    </tbody></table></div>
    ${rows.map((m) => {
      const items = cmpPicked.map((a, i) => [stateByAbbr[a].name, stateByAbbr[a][m.key], i]);
      const max = Math.max(...items.map((x) => x[1]));
      return `<h3 style="margin-top:22px">${m.label}</h3>` + items.map(([name, v, i]) =>
        `<div class="cmp-bar"><div>${esc(name)}</div><div class="vsbar-track"><div class="vsbar-fill c${i}" style="width:${(v / max * 100).toFixed(1)}%"></div></div><div class="vsbar-val">${fmtVal(m.key, v)}</div></div>`).join('');
    }).join('')}
  </div>`;
}

function viewRankings() {
  const lists = [
    ['pop2025', 'Largest populations', true],
    ['gdp2024', 'Largest economies', true],
    ['gdp_pc', 'Richest per resident', true],
    ['income2023', 'Highest median incomes', true],
    ['unemp', 'Lowest unemployment', false],
    ['life2023', 'Longest lives', true],
    ['poverty', 'Lowest poverty', false],
    ['growth', 'Fastest-growing since 2020', true],
  ];
  return `
  <h1>Rankings</h1>
  <p class="lede">The top ten — and the bottom line — on every measure. Every ranking is drawn from the same official figures as the rest of the site.</p>
  <div class="grid-2">${lists.map(([key, title, desc]) => {
    const sorted = [...STATES].sort((a, b) => desc ? b[key] - a[key] : a[key] - b[key]).slice(0, 10);
    return `<div class="card"><h3>${title}</h3><ol class="rank-list">
      ${sorted.map((s, i) => `<li><span><span class="pos">${i + 1}.</span> ${stateLink(s)}</span><span class="v">${fmtVal(key, s[key])}</span></li>`).join('')}
    </ol><p class="chart-note">${esc(metricByKey[key].note)} · <a href="#/states">Full table →</a></p></div>`;
  }).join('')}</div>`;
}

function viewAbout() {
  return `
  <h1>Sources &amp; methods</h1>
  <p class="lede">Union by Numbers is an independent reference. Every figure on this site is a published official statistic; nothing is estimated by us except the two derived figures noted below.</p>
  <div class="card"><h3>Where every number comes from</h3>
  <div class="table-scroll"><table class="data source-table"><thead><tr><th>Measure</th><th>Source</th><th>Release</th></tr></thead><tbody>
  <tr><td>Population</td><td>U.S. Census Bureau, Population Estimates Program</td><td>July 1, 2025 estimates; April 1, 2020 census</td></tr>
  <tr><td>Gross domestic product</td><td>Bureau of Economic Analysis</td><td>GDP by state, 2024, current dollars</td></tr>
  <tr><td>Median household income</td><td>U.S. Census Bureau, American Community Survey</td><td>2023 1-year estimates</td></tr>
  <tr><td>Poverty rate</td><td>U.S. Census Bureau, American Community Survey</td><td>2023 1-year estimates</td></tr>
  <tr><td>Unemployment rate</td><td>Bureau of Labor Statistics, Local Area Unemployment Statistics</td><td>August 2026, seasonally adjusted</td></tr>
  <tr><td>Life expectancy</td><td>CDC, National Vital Statistics System</td><td>Final data for 2023</td></tr>
  <tr><td>National GDP &amp; jobs trends</td><td>Bureau of Economic Analysis / Bureau of Labor Statistics, via FRED</td><td>Quarterly &amp; monthly series to 2025–26</td></tr>
  </tbody></table></div></div>
  <div class="card" style="margin-top:18px"><h3>Methods &amp; notes</h3>
  <ul>
    <li><b>Derived figures.</b> GDP per capita is a state's GDP divided by its July 1, 2025 population. Population growth is the change from the April 1, 2020 census to the July 1, 2025 estimate.</li>
    <li><b>National totals.</b> The national population shown (341,785,457) is the sum of the 50 states and the District of Columbia. National GDP ($29.4 trillion) is the BEA's 2024 figure via FRED, an annual average of quarterly estimates; the state GDP figures sum to $29.1 trillion because the national total includes activity the state accounts do not allocate.</li>
    <li><b>District of Columbia.</b> Included throughout and ranked with the states; it is not a state, and its small population makes its per-capita figures unusually high.</li>
    <li><b>Rounding.</b> Dollar figures are rounded to the nearest dollar or billion as labelled; percentages to one decimal place.</li>
    <li><b>Currency.</b> All money figures are nominal U.S. dollars for the year stated, not adjusted for inflation or for differences in the cost of living between states.</li>
  </ul></div>
  <div class="callout"><p><b>Corrections.</b> If a figure on this site disagrees with the source release linked above, the source is right and we want to know — the figures were transcribed from the releases listed in November 2026.</p></div>`;
}

/* ---------- router ---------- */
const app = document.getElementById('app');
let mapMetric = 'pop2025';
let mapSelected = null;

function render() {
  const hash = location.hash || '#/';
  const parts = hash.replace(/^#\//, '').split('/');
  const route = parts[0] || '';
  let html = '';
  if (route === '' || route === 'home') { setNav('home'); html = viewHome(); }
  else if (route === 'states') { setNav('states'); html = viewStates(); }
  else if (route === 'state') { setNav('states'); html = viewState((parts[1] || '').toUpperCase()); }
  else if (route === 'compare') { setNav('compare'); html = viewCompare(); }
  else if (route === 'rankings') { setNav('rankings'); html = viewRankings(); }
  else if (route === 'about') { setNav('about'); html = viewAbout(); }
  else { setNav('home'); html = viewHome(); }
  app.innerHTML = html;
  window.scrollTo(0, 0);

  if (route === '' || route === 'home') initHomeMap();
  if (route === 'states') initStatesTable();
  if (route === 'compare') { renderCompare(); initCompare(); }
}
function initHomeMap() {
  const chipsEl = document.getElementById('metric-chips');
  const holder = document.getElementById('map-holder');
  const legend = document.getElementById('map-legend');
  const readout = document.getElementById('map-readout');
  if (!holder) return;
  const draw = () => {
    chipsEl.innerHTML = METRICS.map((m) => `<button type="button" class="chip${m.key === mapMetric ? ' on' : ''}" data-m="${m.key}">${m.label}</button>`).join('');
    holder.innerHTML = tileMapHTML(mapMetric, mapSelected);
    legend.innerHTML = legendHTML(mapMetric);
  };
  draw();
  chipsEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-m]');
    if (!b) return;
    mapMetric = b.dataset.m;
    draw();
  });
  holder.addEventListener('click', (e) => {
    const t = e.target.closest('[data-abbr]');
    if (!t) return;
    const s = stateByAbbr[t.dataset.abbr];
    mapSelected = s.abbr;
    draw();
    readout.innerHTML = `<b>${esc(s.name)}</b> — population ${nf.format(s.pop2025)} · GDP ${fmt.moneyM(s.gdp2024)} · median income ${fmt.money(s.income2023)} · unemployment ${nf1.format(s.unemp)}% · life expectancy ${nf1.format(s.life2023)} yrs. <a href="#/state/${s.abbr}">Full profile →</a>`;
  });
}
function initStatesTable() {
  let sortKey = 'pop2025', desc = true;
  renderStatesTable(sortKey, desc, '');
  const q = document.getElementById('q');
  q.addEventListener('input', () => renderStatesTable(sortKey, desc, q.value));
  document.querySelectorAll('#states-table th.sortable').forEach((th) => {
    th.addEventListener('click', () => {
      const k = th.dataset.k;
      if (k === sortKey) desc = !desc; else { sortKey = k; desc = true; }
      renderStatesTable(sortKey, desc, q.value);
    });
  });
}
function initCompare() {
  const add = document.getElementById('cmp-add');
  add.addEventListener('change', () => {
    const v = add.value;
    if (v && !cmpPicked.includes(v) && cmpPicked.length < 3) cmpPicked.push(v);
    add.value = '';
    renderCompare();
  });
  document.getElementById('cmp-out').addEventListener('click', (e) => {
    const b = e.target.closest('[data-rm]');
    if (!b) return;
    cmpPicked = cmpPicked.filter((a) => a !== b.dataset.rm);
    renderCompare();
  });
}

window.addEventListener('hashchange', render);
render();
