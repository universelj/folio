'use strict';
// quote.js：股价和指数。只有每天收盘后的数据，没有盘中价格。图都用 SVG 画，不依赖别的库。

let QT = { 行情: {} };
const QS = { code: 'sh600673', span: '6 个月', mode: '走势', page: 0 };
const SPAN = { '1 个月': 22, '3 个月': 63, '6 个月': 125, '1 年': 245, '全部': 9999 };
const bars = c => QT.行情[c]?.日线 || [];
// 每行的顺序：日期、开盘、最高、最低、收盘、成交量（股）、成交额（元）、涨跌额、涨跌幅
const [DT, O, H, L, C, V, A, CH, PC] = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const loadQuotes = async () => { QT = await api('quotes').catch(() => QT); };
const px = n => n == null ? '—' : (+n).toFixed(2);
const sign = n => n == null ? '—' : (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toFixed(2);
const tone = n => n > 0 ? 'up' : n < 0 ? 'down' : 'flat';
const ex = d => QT.行情.sh600673?.除权?.[d];
const move = r => r[CH] == null ? (ex(r[DT]) ? '除息日' : '—') : `${sign(r[CH])}（${sign(r[PC])}%）`;
const bigNum = n => n == null ? '—' : n >= 1e12 ? (n / 1e12).toFixed(2) + ' 万亿' : n >= 1e8 ? (n / 1e8).toFixed(2) + ' 亿' : (n / 1e4).toFixed(0) + ' 万';

// 首页的点阵走势：每一列是一个交易日的收盘价，点越高价格越高，最近 5 个交易日用棕色
function dots(l, n, rows) {
  const p = l.slice(-n).map(r => r[C]); if (p.length < 2) return '';
  const lo = Math.min(...p), k = (Math.max(...p) - lo) || 1, S = 8, h = rows * S;
  return `<svg class="dots" viewBox="0 0 ${p.length * S} ${h}" aria-hidden="true">${p.map((v, i) => { const on = i >= p.length - 5, top = 1 + Math.round((v - lo) / k * (rows - 1)); return `<g${on ? ' class="on"' : ''}>${Array.from({ length: top }, (_, j) => `<circle cx="${i * S + S / 2}" cy="${h - j * S - S / 2}" r="1.9"/>`).join('')}</g>`; }).join('')}</svg>`;
}
const quoteList = () => Object.entries(QT.行情).sort(([a], [b]) => (b === 'sh600673') - (a === 'sh600673')); // 东阳光排第一
const srcNames = () => uniq(Object.values(QT.行情).map(x => x.来源)).join('、');
const chg = r => r[CH] == null ? pill(ex(r[DT]) ? '除息日' : '—') : `<span class="pill ${tone(r[CH])}">${r[CH] ? ic(r[CH] > 0 ? 'rise' : 'fall') : ''}${Math.abs(r[PC]).toFixed(2)}%</span>`;
function board() {
  const l = quoteList().filter(([, x]) => x.日线?.length); if (!l.length) return '';
  const last = l[0][1].日线.at(-1)[DT];
  return `<section><div class="board">${l.map(([k, x], i) => { const r = x.日线.at(-1); return `<a class="${i ? '' : 'lead'}" href="#quote?code=${k}"><span class="top"><span>${i ? '' : ic('chart')}${esc(x.名称)}</span>${chg(r)}</span><b class="fig-n">${px(r[C])}</b><span class="lb">${r[DT] === last ? '' : `${md(r[DT])}，`}${r[CH] == null ? '收盘价' : `较上日 <span class="${tone(r[CH])}">${sign(r[CH])}</span>`}</span>${i ? dots(x.日线, 28, 7) : dots(x.日线, 52, 9)}</a>`; }).join('')}</div>
  <p class="cap"><span>${md(last)} ${week(last)}收盘</span><span>来源：${esc(srcNames())}</span><span>点阵是近期每个交易日的收盘价，棕色为最近 5 天</span><button class="link" data-act="fetch-quotes">更新行情</button></p></section>`;
}

/* ---------- 详情页 ---------- */
function quotePage() {
  const x = QT.行情[QS.code]; if (!x?.日线?.length) return '<p class="quiet">还没有行情数据。</p><p class="btns"><button data-act="fetch-quotes">更新行情</button></p>';
  const l = x.日线, r = l.at(-1), y = l.slice(-245), hi = y.reduce((a, b) => b[H] > a[H] ? b : a), lo = y.reduce((a, b) => b[L] < a[L] ? b : a);
  const last = Math.ceil(l.length / 20) - 1; QS.page = Math.min(QS.page, last);
  const rows = [...l].reverse().slice(QS.page * 20, QS.page * 20 + 20), me = QS.code === 'sh600673';
  const seg = (k, list) => `<div class="seg" role="group">${list.map(v => `<button data-q="${k}" data-v="${v}" aria-pressed="${QS[k] === v}">${v}</button>`).join('')}</div>`;
  const cell = (k, v, t = '') => `<div ${t}><dt>${k}</dt><dd>${v}</dd></div>`;
  return `<div class="tabs">${quoteList().map(([k, v]) => `<a href="#quote?code=${k}"${k === QS.code ? ' aria-current="page"' : ''}>${esc(v.名称)}</a>`).join('')}</div>
  <div class="qh fig-n"><span class="p">${px(r[C])}</span><span class="c ${tone(r[CH])}">${sign(r[CH])}</span>${chg(r)}</div>
  <p class="cap" style="margin-top:4px"><span>${r[DT]} ${week(r[DT])}收盘</span><span>来源：${esc(x.来源)}</span><span>取数时间 ${esc(QT.更新时间)}</span><button class="link" data-act="fetch-quotes">更新行情</button></p>
  <dl class="qst">${cell('今开', px(r[O]))}${cell('最高', px(r[H]))}${cell('最低', px(r[L]))}${cell('昨收', r[CH] == null ? '—' : px(r[C] - r[CH]))}${cell('成交量', bigNum(r[V]) + '股')}${cell('成交额', bigNum(r[A]))}${cell('近一年最高', px(hi[H]), tipAttr(hi[DT], '近一年盘中最高价'))}${cell('近一年最低', px(lo[L]), tipAttr(lo[DT], '近一年盘中最低价'))}</dl>
  <div class="qbar">${seg('mode', me ? ['走势', 'K 线', '对比上证'] : ['走势', 'K 线'])}${seg('span', Object.keys(SPAN))}</div>
  <div id="chart" tabindex="0" role="img" aria-label="${esc(x.名称)}${QS.span}${QS.mode}图，具体数字见下面的历史数据"></div>
  <p class="cap"><span id="span"></span><span>价格未复权</span>${me && QS.mode !== '对比上证' ? '<span>底部圆点是公司披露的重大事项进展，点它可以看内容</span>' : ''}</p>
  <section><div class="sec"><h2>历史数据</h2><button class="link" data-csv>下载表格</button></div><div class="wide"><table><thead><tr><th>日期</th><th class="r">收盘</th><th class="r">涨跌额</th><th class="r">涨跌幅</th><th class="r">开盘</th><th class="r">最高</th><th class="r">最低</th><th class="r">成交量（股）</th><th class="r">成交额（元）</th></tr></thead><tbody>${rows.map(b => `<tr><td class="num">${b[DT]}</td><td class="r num">${px(b[C])}</td>${b[CH] == null ? `<td class="r num dim" colspan="2">${ex(b[DT]) && me ? `除息，${esc(ex(b[DT]))}` : '—'}</td>` : `<td class="r num ${tone(b[CH])}">${sign(b[CH])}</td><td class="r num ${tone(b[CH])}">${sign(b[PC])}%</td>`}<td class="r num">${px(b[O])}</td><td class="r num">${px(b[H])}</td><td class="r num">${px(b[L])}</td><td class="r num">${bigNum(b[V])}</td><td class="r num">${bigNum(b[A])}</td></tr>`).join('')}</tbody></table></div>
  <div class="pager"><span>${l[0][DT]} 至 ${r[DT]}，共 ${l.length} 个交易日</span><div><button data-qp="-1"${QS.page ? '' : ' disabled'}>上一页</button><button data-qp="1"${QS.page < last ? '' : ' disabled'}>下一页</button></div></div></section>`;
}

let hud = null; // 当前图的数据，鼠标和键盘移动时用
function drawChart() {
  const box = $('chart'); if (!box) return;
  const all = bars(QS.code), l = all.slice(-SPAN[QS.span]), W = box.clientWidth || 1000, small = W < 560, R = 52, HP = small ? 220 : 300, HV = small ? 44 : 64, T = 12, gap = 34, w = W - R;
  const cmp = QS.mode === '对比上证', m = cmp ? Object.fromEntries(bars('sh000001').map(r => [r[DT], r[C]])) : {};
  const n = l.length, x = i => n < 2 ? w / 2 : 4 + i * (w - 8) / (n - 1);
  const base = m[l[0][DT]], a = l.map(r => cmp ? (r[C] / l[0][C] - 1) * 100 : r[C]), b = cmp ? l.map(r => m[r[DT]] ? (m[r[DT]] / base - 1) * 100 : null) : [];
  const vals = QS.mode === 'K 线' ? l.flatMap(r => [r[H], r[L]]) : [...a, ...b.filter(v => v != null)];
  let lo = Math.min(...vals), hi = Math.max(...vals); const pad = (hi - lo || 1) * .06; lo -= pad; hi += pad;
  const y = v => T + (hi - v) / (hi - lo) * HP;
  const raw = (hi - lo) / 6, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(k => k * mag).find(k => k >= raw), ticks = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) ticks.push(v);
  const lab = v => cmp ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(step < 1 ? 1 : 0)}%` : v.toFixed(step < .1 ? 2 : step < 1 ? 1 : 0);
  let g = ticks.map(v => `<path d="M0 ${y(v).toFixed(1)}H${w}" stroke="${cmp && Math.abs(v) < 1e-9 ? '#bdbdbd' : '#eee'}"/><text x="${w + 8}" y="${(y(v) + 4).toFixed(1)}">${lab(v)}</text>`).join('');
  const maxLab = small ? 4 : 8; let at = -99, ml = '', prev = l[0][DT].slice(0, 7);
  const months = l.map((r, i) => [r[DT].slice(0, 7), i]).filter(([k]) => k !== prev && (prev = k)), every = Math.max(1, Math.ceil(months.length / maxLab));
  if (months.length < 2) for (let i = 0; i < n; i += Math.max(1, Math.ceil(n / (small ? 4 : 6)))) { if (x(i) < w - 24) ml += `<text x="${x(i).toFixed(1)}" y="${T + HP + 20}"${i ? ' text-anchor="middle"' : ''}>${+l[i][DT].slice(5, 7)}/${+l[i][DT].slice(8)}</text>`; }
  else months.forEach(([k, i], j) => { if (j % every || x(i) - at < 44 || x(i) > w - 30) return; at = x(i); ml += `<path d="M${at.toFixed(1)} ${T + HP}v4" stroke="#bdbdbd"/><text x="${at.toFixed(1)}" y="${T + HP + 20}" text-anchor="middle">${k.slice(5) === '01' || !ml ? `${k.slice(0, 4)}/${+k.slice(5)}` : +k.slice(5) + ' 月'}</text>`; });
  const path = s => s.map((v, i) => v == null ? '' : `${x(i).toFixed(1)},${y(v).toFixed(1)}`).filter(Boolean).join(' '), bw = Math.max(1, Math.min(9, (w - 8) / n * .68));
  let body = '';
  if (QS.mode === 'K 线') body = l.map((r, i) => { const up = r[C] >= r[O], t = y(Math.max(r[O], r[C])), h = Math.max(1, Math.abs(y(r[O]) - y(r[C]))), c = up ? 'var(--up)' : 'var(--down)'; return `<path d="M${x(i).toFixed(1)} ${y(r[H]).toFixed(1)}V${y(r[L]).toFixed(1)}" stroke="${c}"/><rect x="${(x(i) - bw / 2).toFixed(1)}" y="${t.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" fill="${up && bw > 3 ? '#fff' : c}" stroke="${c}"/>`; }).join('');
  else body = (cmp ? `<polyline points="${path(b)}" stroke="#b09673" stroke-width="2"/>` : `<polygon points="${x(0).toFixed(1)},${T + HP} ${path(a)} ${x(n - 1).toFixed(1)},${T + HP}" fill="#b09673" fill-opacity=".13"/>`) + `<polyline points="${path(a)}" stroke="${cmp ? '#101010' : '#77603f'}" stroke-width="2"/>`;
  if (cmp) { let ya = y(a.at(-1)), yb = y(b.at(-1) ?? 0); if (Math.abs(ya - yb) < 16) ya < yb ? ya = yb - 16 : ya = yb + 16; body += `<text x="${w - 6}" y="${(ya - 7).toFixed(1)}" text-anchor="end" class="halo" style="fill:#101010;font-weight:700">东阳光 ${lab2(a.at(-1))}</text><text x="${w - 6}" y="${(yb + (ya < yb ? 17 : -7)).toFixed(1)}" text-anchor="end" class="halo" style="fill:#77603f;font-weight:700">上证指数 ${lab2(b.at(-1))}</text>`; }
  const mv = Math.max(...l.map(r => r[V] || 0)) || 1, vt = T + HP + gap;
  const vol = l.map((r, i) => { const h = (r[V] || 0) / mv * HV; return `<rect x="${(x(i) - bw / 2).toFixed(1)}" y="${(vt + HV - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(h, .5).toFixed(1)}" fill="#cfc6b9"/>`; }).join('') + `<path d="M0 ${vt + HV}H${w}" stroke="#d0d0d0"/><text x="${w + 8}" y="${vt + 9}">成交量</text><text x="${w + 8}" y="${vt + 25}">${bigNum(mv)}</text>`;
  // 公司披露的进展标在底部，只标日期，不解释涨跌
  const ev = {}; if (QS.code === 'sh600673' && !cmp) for (const t of D.时间线) { const i = l.findIndex(r => r[DT] >= t.日期); if (i >= 0 && t.日期 >= l[0][DT]) (ev[i] ||= []).push(t); }
  const dots = Object.entries(ev).map(([i, t]) => `<a href="#${t[0].所属事项}" aria-label="${esc(t[0].日期 + ' ' + t[0].内容)}" ${tipAttr(t[0].日期, t.map(k => k.内容).join('；').slice(0, 120))}><circle cx="${x(+i).toFixed(1)}" cy="${T + HP}" r="${small ? 3.500 : 4.500}" fill="#313131" stroke="#fff" stroke-width="1.5"/></a>`).join('');
  const HT = vt + HV + 4;
  box.innerHTML = `<svg viewBox="0 0 ${W} ${HT}" height="${HT}">${g}<path d="M0 ${T + HP}H${w}" stroke="#bdbdbd"/>${body}${vol}${ml}<g class="cross" hidden><path d="M0 ${T}V${vt + HV}" stroke="#8a8a8a" stroke-dasharray="3 3"/><circle r="4" fill="#77603f" stroke="#fff" stroke-width="2"/></g>${dots}</svg><div class="hud" hidden></div>`;
  hud = { l, x, y, a, b, n, w, W, i: n - 1, cmp };
  $('span').textContent = `${l[0][DT]} 至 ${l.at(-1)[DT]}，收盘价由 ${px(l[0][C])} 到 ${px(l.at(-1)[C])}，${sign((l.at(-1)[C] / l[0][C] - 1) * 100)}%`;
}
const lab2 = v => v == null ? '' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}%`;
function point(i) {
  const box = $('chart'), c = box?.querySelector('.cross'), h = box?.querySelector('.hud'); if (!hud || !c) return;
  if (i == null) { c.setAttribute('hidden', ''); h.hidden = true; return; }
  i = hud.i = Math.max(0, Math.min(hud.n - 1, i)); const r = hud.l[i], X = hud.x(i);
  c.removeAttribute('hidden'); c.firstChild.setAttribute('transform', `translate(${X} 0)`); c.lastChild.setAttribute('cx', X); c.lastChild.setAttribute('cy', hud.y(hud.a[i]));
  h.innerHTML = `<b class="num">${r[DT]} ${week(r[DT])}</b><br>` + (hud.cmp ? `<span>东阳光</span>${lab2(hud.a[i])}<br><span>上证指数</span>${lab2(hud.b[i])}` : `<span>收盘</span>${px(r[C])} <b class="${tone(r[CH])}">${move(r)}</b><br><span>开盘</span>${px(r[O])}<br><span>最高、最低</span>${px(r[H])}、${px(r[L])}<br><span>成交量</span>${bigNum(r[V])}股<br><span>成交额</span>${bigNum(r[A])}`);
  h.hidden = false; h.style.left = X < hud.W / 2 ? X + 14 + 'px' : ''; h.style.right = X < hud.W / 2 ? '' : hud.W - X + 14 + 'px';
}
main.addEventListener('pointermove', e => { const b = e.target.closest?.('#chart'); if (!b || !hud) return point(null); const p = e.clientX - b.getBoundingClientRect().left; point(Math.round((p - 4) / ((hud.w - 8) / Math.max(1, hud.n - 1)))); });
main.addEventListener('pointerleave', () => point(null));
main.addEventListener('keydown', e => { if (e.target.id !== 'chart' || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return; e.preventDefault(); point(hud.i + (e.key === 'ArrowLeft' ? -1 : 1)); });
let resizeT; addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(drawChart, 150); });
main.addEventListener('click', e => {
  const b = e.target.closest('[data-q],[data-qp],[data-csv]'); if (!b) return; const d = b.dataset;
  if (d.q) { QS[d.q] = d.v; const y0 = scrollY; draw(); scrollTo(0, y0); main.querySelector(`[data-q="${d.q}"][data-v="${d.v}"]`)?.focus({ preventScroll: true }); }
  else if (d.qp) { QS.page += +d.qp; const y0 = scrollY; draw(); scrollTo(0, y0); }
  else {
    const x = QT.行情[QS.code], t = '\ufeff' + [['日期', '开盘', '最高', '最低', '收盘', '成交量（股）', '成交额（元）', '涨跌额', '涨跌幅（%）'], ...x.日线].map(r => r.map(v => v ?? '').join(',')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/csv' })); a.download = `${x.名称}_日线_${x.日线.at(-1)[DT]}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
});
