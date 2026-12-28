'use strict';
{
const FILES = ['meta', 'company', 'matters', 'timeline', 'entities', 'announcements', 'calendar', 'history', 'bonds', 'rules'];
const icon = d => `<svg viewBox="0 0 20 20" aria-hidden="true">${d}</svg>`;
const NAV = [
  ['home', '工作台', icon('<path d="M3 10h14M3 5h7M10 15h7"/><circle cx="13.5" cy="5" r="1.5"/><circle cx="6.5" cy="15" r="1.5"/>')],
  ['matters', '重大事项', icon('<path d="M5 3v14M5 4h10l-2.5 3.5L15 11H5"/>')],
  ['announcements', '公告', icon('<path d="M5 2.5h7l3.5 3.5v11.5H5zM12 2.5V6h3.5M7.5 10h5M7.5 13h5"/>')],
  ['calendar', '节点日历', icon('<path d="M3 4.5h14v12.5H3zM3 8.5h14M7 2.5v4M13 2.5v4"/>')],
  null,
  ['company', '公司概况', icon('<path d="M4 17V3h8v14M12 8h4v9M2.5 17h15M7 6.5h2M7 10h2M7 13.5h2"/>')],
  ['entities', '关联主体', icon('<path d="M7.5 3h5v4h-5zM2.5 13h5v4h-5zM12.500 13h5v4h-5zM10 7v3M5 13v-3h10v3"/>')],
  ['bonds', '债券', icon('<path d="M2.500 5h15v10h-15z"/><circle cx="10" cy="10" r="2.500"/><path d="M5 7.500v5M15 7.500v5"/>')],
  ['rules', '规则依据', icon('<path d="M10 5C8 3.500 5.500 3.200 3 3.500v12c2.500-.3 5 0 7 1.500 2-1.500 4.500-1.800 7-1.500v-12C14.500 3.200 12 3.500 10 5zM10 5v12"/>')]
];
const D = {}, PAGE = 20;
const $ = id => document.getElementById(id);
const main = $('main'), q = $('q'), tip = $('tip');
const filter = { kw: '', kind: '', matter: '', state: '', year: '' };
let page = 0;

/* ---------- 工具 ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const split = s => s.trim().toLowerCase().split(/\s+/).filter(Boolean);
const hl = (s, ws) => { // 先转义再标亮，数据只作为文字显示
  if (!ws?.length) return esc(s);
  const re = new RegExp('(' + ws.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi');
  return String(s ?? '').split(re).map((p, i) => i % 2 ? `<mark>${esc(p)}</mark>` : esc(p)).join('');
};
const out = (url, html, cls = '') => /^https?:\/\//.test(url) ? `<a${cls ? ` class="${cls}"` : ''} href="${esc(url)}" target="_blank" rel="noopener noreferrer">${html}</a>` : html;
const src = (r, text) => out(r.原文链接, esc(text || r.来源), 'src');
const uniq = a => [...new Set(a)].filter(Boolean);
const matter = id => D.matters.find(m => m.唯一编号 === id);
const state = s => `<span class="state ${['推进中', '进行中'].includes(s) ? 'go' : ['中止', '已终止'].includes(s) ? 'stop' : ['已完成', '已取消'].includes(s) ? 'off' : ''}">${esc(s)}</span>`;
const short = t => t.replace(/^东阳光(：|:)?/, ''); // 标题前都有公司简称，列表里省去
const DAY = 864e5, utc = s => Date.UTC(+s.slice(0, 4), s.slice(5, 7) - 1, +s.slice(8, 10));
const now = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); };
const week = s => '周' + '日一二三四五六'[new Date(utc(s)).getUTCDay()];
const md = s => `${+s.slice(5, 7)} 月 ${+s.slice(8, 10)} 日`;
const left = s => { const n = Math.round((utc(s) - now()) / DAY); return n === 0 ? '今天' : n === 1 ? '明天' : `还有 ${n} 天`; };
const tipAttr = (h, t) => `data-tip="${esc(h)}" data-tip2="${esc(t)}"`;

/* ---------- 工作台 ---------- */
function axis() {
  const t = new Date(now()), a = Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - 2, 1), b = Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 5, 7);
  const pos = x => (x - a) / (b - a) * 100, tp = pos(now()), inR = x => x >= a && x < b;
  const months = Array.from({ length: 7 }, (_, i) => new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - 2 + i, 1)));
  const lines = months.slice(1).map(m => `<i class="grid" style="left:${pos(+m)}%"></i>`).join('') + `<i class="today" style="left:${tp}%"></i>`;
  const head = `<div class="lane scale"><span></span><div class="track">${months.map((m, i) => `<span style="left:${pos(+m)}%">${i === 0 || m.getUTCMonth() === 0 ? m.getUTCFullYear() + ' 年 ' : ''}${m.getUTCMonth() + 1} 月</span>`).join('')}<span class="today-l" style="left:${tp}%">今天</span></div></div>`;
  const nodes = kind => {
    let last = -99;
    return D.calendar.filter(c => c.分类 === kind && c.状态 === '未开始' && c.节点日期 && inR(utc(c.节点日期)) && utc(c.节点日期) >= now()).map(c => {
      const p = pos(utc(c.节点日期)), show = p - last > 3.4; if (show) last = p;
      return `<a class="nd ${c.日期性质 === '法定截止' ? 'law' : ''}" href="#${c.唯一编号}" style="left:${p}%" aria-label="${esc(c.节点日期 + ' ' + c.标题)}" ${tipAttr(`${md(c.节点日期)} ${c.日期性质}`, c.标题)}></a>${show ? `<span class="dl num" style="left:${p}%">${+c.节点日期.slice(5, 7)}/${+c.节点日期.slice(8, 10)}</span>` : ''}`;
    }).join('');
  };
  const live = ['重组', '回购', '增持'].flatMap(g => D.matters.filter(m => m.分组 === g && !m.结束日));
  const rows = live.map(m => {
    const s = Math.max(pos(utc(m.开始日)), 0), stop = m.状态 === '中止';
    const evs = D.timeline.filter(e => e.所属事项 === m.唯一编号 && inR(utc(e.日期)));
    const open = D.calendar.find(c => c.分类 === m.分组 && !c.节点日期);
    return `<div class="lane"><a href="#${m.唯一编号}"><b>${esc(m.简称)}</b>${state(m.状态)}</a><div class="track">${lines}<i class="run ${stop ? 'stop' : ''}" style="left:${s}%;width:${tp - s}%"></i>${evs.map(e => `<a class="ev ${stop && /中止/.test(e.内容) ? 'stop' : ''}" href="#${m.唯一编号}" style="left:${pos(utc(e.日期))}%" aria-label="${esc(e.日期 + ' ' + e.内容)}" ${tipAttr(md(e.日期), e.内容)}></a>`).join('')}${nodes(m.分组)}${open ? `<a class="note" href="#${open.唯一编号}" style="left:${tp + 1.5}%">中止须在两个月内消除，起算日未披露</a>` : ''}</div></div>`;
  }).join('') + ['定期报告', '债券', '授权与协议'].map(k => `<div class="lane"><a href="#calendar"><b>${k}</b></a><div class="track">${lines}${nodes(k)}</div></div>`).join('');
  return `<div class="axis">${head}${rows}</div><div class="legend"><span><i></i>已披露的进展</span><span><i class="a"></i>法定截止</span><span><i class="b"></i>预约或约定日期</span></div>`;
}
const home = () => {
  const next = D.calendar.filter(c => c.状态 === '未开始' && c.节点日期 && utc(c.节点日期) >= now()).slice(0, 4);
  return `<section><div class="sec"><h2>最近节点</h2><a href="#calendar">全部节点</a></div><div class="next">${next.map(c => `<a href="#${c.唯一编号}"><div class="when"><b class="num">${md(c.节点日期)}</b><span>${left(c.节点日期)}</span></div><p>${esc(c.标题)}</p><p>${week(c.节点日期)}，${esc(c.日期性质)}</p></a>`).join('')}</div></section>
  <section><div class="sec"><h2>在途事项与节点</h2><a href="#matters">全部事项</a></div>${axis()}</section>
  <section><div class="sec"><h2>最新公告</h2><a href="#announcements">全部公告</a></div><table class="plain"><tbody>${D.announcements.slice(0, 6).map(a => `<tr><td class="num dim" style="width:110px">${esc(a.公告披露日)}</td><td>${out(a.原文链接, esc(short(a.标题)))}</td><td class="dim x r" style="width:130px">${esc(a.类别)}</td></tr>`).join('')}</tbody></table></section>`;
};

/* ---------- 重大事项 ---------- */
const matters = id => {
  const groups = [['在途', D.matters.filter(m => !m.结束日)], ['已完成', D.matters.filter(m => m.结束日)]];
  const m = matter(id) || groups[0][1][0], ev = D.timeline.filter(t => t.所属事项 === m.唯一编号), n = D.announcements.filter(a => a.所属事项.includes(m.唯一编号)).length;
  return `<div class="split"><div class="pick">${groups.map(([t, l]) => `<h2>${t}</h2>${l.map(x => `<a href="#${x.唯一编号}"${x === m ? ' aria-current="true"' : ''}>${esc(x.简称)}${x.结束日 ? '' : `<br>${state(x.状态)}`}</a>`).join('')}`).join('')}</div>
  <article class="detail"><h2>${esc(m.标题)}</h2><div class="meta">${state(m.状态)}<span>最近披露 ${esc(m.最新进展披露日)}</span>${src(m)}</div>
  <dl class="facts"><div><dt>最新进展</dt><dd>${esc(m.最新进展)}</dd></div><div><dt>关键数字</dt><dd><ul>${m.关键数字.split('；').map(x => `<li>${esc(x)}</li>`).join('')}</ul></dd></div>${m.尚待程序 ? `<div><dt>尚待程序</dt><dd>${esc(m.尚待程序)}</dd></div>` : ''}${m.结束日 ? '' : `<div><dt>后续披露</dt><dd>截至 ${esc(D.meta.数据截至)}，在已检索的公开渠道中未发现后续披露</dd></div>`}</dl>
  <h3>时间线</h3><ol class="steps">${ev.map(t => `<li id="${t.唯一编号}"${/中止/.test(t.内容) ? ' class="stop"' : ''}><div><span class="num dim">${esc(t.日期)}</span><span>${esc(t.内容)}</span>${src(t, t.公告编号)}</div></li>`).join('')}</ol>
  ${n ? `<p style="margin-top:28px"><button data-matter="${m.唯一编号}">查看相关公告（${n} 份）</button></p>` : ''}</article></div>`;
};

/* ---------- 公告 ---------- */
const announcements = () => {
  const A = D.announcements, sel = (k, all, opts) => `<select id="f-${k}" data-f="${k}" aria-label="${all}"><option value="">${all}</option>${opts.map(([v, t]) => `<option value="${esc(v)}"${filter[k] === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  const same = a => uniq(a).map(v => [v, v]);
  return `<div class="filters"><input id="f-kw" type="search" data-f="kw" value="${esc(filter.kw)}" placeholder="标题或公告编号" aria-label="标题或公告编号">${sel('kind', '全部类别', same(A.map(a => a.类别)))}${sel('matter', '全部事项', D.matters.map(m => [m.唯一编号, m.简称]))}${sel('state', '全部状态', same(A.map(a => a.状态)))}${sel('year', '全部年份', same(A.map(a => a.公告披露日.slice(0, 4))))}<button id="clear">清除</button></div><div id="rows"></div>`;
};
function fillRows() {
  const box = $('rows'); if (!box) return;
  const ws = split(filter.kw);
  const r = D.announcements.filter(a => (!filter.kind || a.类别 === filter.kind) && (!filter.matter || a.所属事项.includes(filter.matter)) && (!filter.state || a.状态 === filter.state) && (!filter.year || a.公告披露日.startsWith(filter.year)) && ws.every(w => (a.标题 + a.公告编号).toLowerCase().includes(w)));
  const last = Math.max(Math.ceil(r.length / PAGE) - 1, 0); page = Math.min(page, last);
  $('clear').disabled = !Object.values(filter).some(Boolean);
  box.innerHTML = r.length ? `<div class="wide"><table><thead><tr><th>披露日</th><th>标题</th><th>类别</th><th>公告编号</th><th>状态</th></tr></thead><tbody>${r.slice(page * PAGE, page * PAGE + PAGE).map(a => `<tr id="${a.唯一编号}"><td class="num dim">${esc(a.公告披露日)}</td><td>${out(a.原文链接, hl(short(a.标题), ws))}${a.状态 === '有效' ? '' : `<span class="sub">${esc(a.状态说明)}</span>`}</td><td class="num">${esc(a.类别)}</td><td class="num dim">${hl(a.公告编号, ws)}</td><td class="num${a.状态 === '有效' ? ' dim' : ''}">${esc(a.状态)}</td></tr>`).join('')}</tbody></table></div>
  <div class="pager"><span id="n">共 ${r.length} 份</span><div><button data-p="-1"${page ? '' : ' disabled'}>上一页</button><button data-p="1"${page < last ? '' : ' disabled'}>下一页</button></div></div>` : '<p class="quiet" id="n">没有符合条件的公告，清除筛选后可以看到全部。</p>';
}

/* ---------- 节点日历 ---------- */
const tabs = on => `<div class="tabs"><a href="#calendar"${on ? '' : ' aria-current="page"'}>未来节点</a><a href="#history"${on ? ' aria-current="page"' : ''}>往年披露日期</a></div>`;
const calendar = () => {
  const key = c => c.节点日期 ? c.节点日期.slice(0, 7) : '';
  const months = [...uniq(D.calendar.map(key)).sort(), ...(D.calendar.some(c => !key(c)) ? [''] : [])];
  return tabs(0) + `<div class="wide"><table><thead><tr><th style="width:130px">日期</th><th>节点</th><th style="width:100px">日期性质</th><th style="width:36%">依据</th><th style="width:96px">状态</th></tr></thead><tbody>${months.map(m => `<tr class="month"><td colspan="5">${m ? `${+m.slice(0, 4)} 年 ${+m.slice(5)} 月` : '日期待定'}</td></tr>` + D.calendar.filter(c => key(c) === m).map(c => `<tr id="${c.唯一编号}"${['已取消', '已完成'].includes(c.状态) ? ' class="past"' : ''}><td class="num">${c.节点日期 ? `${md(c.节点日期)} <span class="dim">${week(c.节点日期)}</span>` : '起算日未披露'}</td><td>${esc(c.标题)}<span class="sub">${esc(c.说明)}</span></td><td class="num">${esc(c.日期性质)}</td><td>${esc(c.依据)}<span class="sub">${src(c)}</span></td><td class="num">${esc(c.状态)}</td></tr>`).join('')).join('')}</tbody></table></div>`;
};
const history_ = () => tabs(1) + `<div class="wide"><table><thead><tr><th>事项</th>${(D.history[0]?.各年 || []).map((_, i) => D.history.map(h => h.各年[i]).find(Boolean).报告年度).map(y => `<th style="width:20%">${y} 年度</th>`).join('')}</tr></thead><tbody>${D.history.map(h => `<tr id="${h.唯一编号}"><td>${esc(h.事项)}</td>${h.各年.map(y => `<td class="num">${y ? out(y.原文链接, y.披露日) : '<span class="dim">未检索到</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

/* ---------- 资料 ---------- */
const company = () => {
  const num = c => /营业收入|净利润/.test(c.项目);
  return `<section><div class="about">${D.company.filter(c => !num(c)).map(c => `<div id="${c.唯一编号}"><span class="quiet">${esc(c.项目)}</span><span>${esc(c.内容)}${c.说明 ? `，${esc(c.说明)}` : ''}</span>${src(c, '原文')}</div>`).join('')}</div></section>
  <section><div class="sec"><h2>主要财务数据</h2></div><div class="fig">${D.company.filter(num).map(c => `<div id="${c.唯一编号}"><span class="quiet">${esc(c.项目)}</span><b class="num" title="${esc(c.内容)}">${(parseFloat(c.内容.replace(/,/g, '')) / 1e8).toFixed(2)} 亿元</b><span class="quiet">${esc(c.说明)}</span><br>${src(c)}</div>`).join('')}</div></section>`;
};
const GROUP = { 上市公司: '控制链', 控股股东: '控制链', 实际控制人: '控制链' };
const entities = () => {
  const g = e => GROUP[e.类别] || e.类别;
  return `<div class="wide"><table><thead><tr><th style="width:27%">主体</th><th style="width:25%">法律关系</th><th style="width:21%">与上市公司的关系</th><th>说明</th><th style="width:80px">原文</th></tr></thead><tbody>${uniq(D.entities.map(g)).map(k => `<tr class="month"><td colspan="5">${esc(k)}</td></tr>` + D.entities.filter(e => g(e) === k).map(e => `<tr id="${e.唯一编号}"><td>${esc(e.主体名称)}<span class="sub">${esc([GROUP[e.类别] ? e.类别 : '', e.代码或识别号].filter(Boolean).join('，'))}</span></td><td>${esc(e.法律关系)}</td><td>${esc(e.与上市公司的关系)}</td><td>${esc(e.说明)}</td><td>${[{ 名称: e.来源, 链接: e.原文链接 }, ...e.其他来源].map((o, i, a) => `<a class="src num" href="${esc(o.链接)}" target="_blank" rel="noopener noreferrer" ${tipAttr('来源', o.名称)}>原文${a.length > 1 ? ' ' + (i + 1) : ''}</a>`).join('<br>')}</td></tr>`).join('')).join('')}</tbody></table></div>`;
};
const bonds = () => `<div class="wide"><table><thead><tr><th style="width:20%">债券</th><th style="width:16%">金额</th><th style="width:11%">票面利率</th><th style="width:12%">到期日</th><th>付息兑付</th><th style="width:21%">原文</th></tr></thead><tbody>${uniq(D.bonds.map(b => b.归属)).map(g => `<tr class="month"><td colspan="6">${esc(g)}发行</td></tr>` + D.bonds.filter(b => b.归属 === g).map(b => `<tr id="${b.唯一编号}"><td>${esc(b.债券简称)}<span class="sub">${esc([b.代码, b.类型.replace(/（.*/, '')].filter(Boolean).join('，'))}</span></td><td>${esc(b.余额或发行额)}</td><td class="num">${b.票面利率 ? esc(b.票面利率) : '<span class="dim">来源未载明</span>'}</td><td class="num">${esc(b.到期日)}</td><td>${esc(b.付息兑付节点)}<span class="sub">${esc(b.说明)}</span></td><td>${src(b)}</td></tr>`).join('')).join('')}</tbody></table></div><p class="quiet" style="margin-top:20px">只列看过原文的债券，不是完整存续清单。</p>`;
const rules = () => D.rules.map(r => `<article class="rule" id="${r.唯一编号}"><h2>${esc(r.名称)}</h2><div class="meta">${r.文号 ? `<span>${esc(r.文号)}</span>` : ''}${src(r, '上交所原文')}</div><ul>${r.要点.map(p => `<li>${esc(p)}</li>`).join('')}</ul></article>`).join('');

/* ---------- 搜索 ---------- */
const search = () => {
  const ws = split(q.value);
  if (!ws.length) return '<p class="quiet">在右上角输入关键词，例如“质押”“担保”。多个词用空格隔开。</p>';
  const join = a => a.filter(Boolean).join('，');
  const all = [
    ...D.matters.map(m => ['重大事项', m.标题, join([m.状态, m.最新进展, m.关键数字]), '#' + m.唯一编号, m.最新进展披露日]),
    ...D.announcements.map(a => ['公告', short(a.标题), join([a.公告编号, a.类别, a.状态 === '有效' ? '' : a.状态说明, ...a.所属事项.map(i => matter(i)?.简称)]), a.原文链接, a.公告披露日]),
    ...D.calendar.map(c => ['节点', c.标题, join([c.日期性质, c.状态, c.依据, c.说明]), '#' + c.唯一编号, c.节点日期 || '日期待定']),
    ...D.timeline.map(t => ['时间线', t.内容, join([matter(t.所属事项)?.简称, t.公告编号]), '#' + t.唯一编号, t.日期]),
    ...D.company.map(c => ['公司概况', c.项目, join([c.内容, c.说明]), '#' + c.唯一编号, '']),
    ...D.entities.map(e => ['关联主体', e.主体名称, join([e.代码或识别号, e.类别, e.法律关系, e.与上市公司的关系, e.说明]), '#' + e.唯一编号, '']),
    ...D.bonds.map(b => ['债券', b.债券简称, join([b.代码, b.类型, b.发行主体, b.余额或发行额, b.票面利率, b.付息兑付节点, b.说明]), '#' + b.唯一编号, b.到期日]),
    ...D.history.map(h => ['往年披露', h.事项, join(h.各年.filter(Boolean).map(y => `${y.报告年度} 年度 ${y.披露日}`)), '#' + h.唯一编号, '']),
    ...D.rules.flatMap(r => r.要点.map(p => ['规则依据', r.名称, p, '#' + r.唯一编号, '']))
  ].filter(r => { const t = r.slice(0, 3).join(' ').toLowerCase(); return ws.every(w => t.includes(w)); });
  return `<p class="quiet" role="status" id="n" style="margin-bottom:16px">${all.length ? `“${esc(q.value.trim())}”共 ${all.length} 条` : `没有找到“${esc(q.value.trim())}”，可以换个说法或减少关键词。`}</p>${all.map(([k, t, s, u, d]) => `<div class="found"><span class="quiet">${k}</span><div>${u[0] === '#' ? `<a href="${u}">${hl(t, ws)}</a>` : out(u, hl(t, ws))}<p>${hl(s, ws)}</p></div><span class="num quiet">${esc(d)}</span></div>`).join('')}`;
};

/* ---------- 切换 ---------- */
const VIEW = { home, matters, announcements, calendar, history: history_, company, entities, bonds, rules, search };
const OWNER = { P: 'company', E: 'entities', M: 'matters', T: 'matters', A: 'announcements', C: 'calendar', H: 'history', B: 'bonds', L: 'rules' };
function show(typing) {
  const h = location.hash.slice(1) || 'home', v = Object.hasOwn(VIEW, h) ? h : /^[A-Z]-/.test(h) && OWNER[h[0]] || 'home';
  if (v !== 'search' && !typing) q.value = '';
  const t = h[0] === 'T' && D.timeline.find(x => x.唯一编号 === h);
  main.innerHTML = VIEW[v](t ? t.所属事项 : h);
  if (v === 'announcements') fillRows();
  const on = v === 'history' ? 'calendar' : v;
  $('title').textContent = v === 'search' ? '搜索' : NAV.find(n => n && n[0] === on)[1];
  $('nav').innerHTML = NAV.map(n => n ? `<a href="#${n[0]}"${n[0] === on ? ' aria-current="page"' : ''}>${n[2]}${n[1]}</a>` : '<hr>').join('');
  tip.hidden = true;
  const el = h !== v && v !== 'matters' && $(h);
  if (el) el.scrollIntoView({ block: 'center' }); else if (!typing) scrollTo(0, 0);
}
const toSearch = () => { if (!D.meta) return; if (location.hash === '#search') show(true); else if (q.value.trim()) location.hash = 'search'; };
$('form').addEventListener('submit', e => { e.preventDefault(); toSearch(); });
q.addEventListener('input', e => { if (!e.isComposing) toSearch(); });
q.addEventListener('compositionend', toSearch);
main.addEventListener('input', e => { const k = e.target.dataset.f; if (k) { filter[k] = e.target.value; page = 0; fillRows(); } });
main.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.p) { page += +b.dataset.p; fillRows(); scrollTo(0, 0); }
  if (b.dataset.matter || b.id === 'clear') { Object.keys(filter).forEach(k => filter[k] = ''); page = 0; }
  if (b.dataset.matter) { filter.matter = b.dataset.matter; location.hash = 'announcements'; }
  if (b.id === 'clear') show();
});
const showTip = e => {
  const t = e.target.closest?.('[data-tip]'); if (!t) { tip.hidden = true; return; }
  tip.innerHTML = `<b>${esc(t.dataset.tip)}</b>${esc(t.dataset.tip2)}`; tip.hidden = false;
  const r = t.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = Math.min(Math.max(r.left + r.width / 2 - w / 2, 8), innerWidth - w - 8) + 'px';
  tip.style.top = (r.top - h - 10 > 8 ? r.top - h - 10 : r.bottom + 10) + 'px';
};
main.addEventListener('mouseover', showTip); main.addEventListener('focusin', showTip);
main.addEventListener('mouseleave', () => { tip.hidden = true; });
addEventListener('hashchange', () => { if (D.meta) show(location.hash === '#search'); });

Promise.all(FILES.map(f => fetch(`data/${f}.json`).then(r => { if (!r.ok) throw Error(f); return r.json(); }).then(j => { D[f] = j; })))
  .then(() => { document.title = D.meta.名称; $('brand').innerHTML = D.meta.名称.startsWith('东阳光') ? `<b>东阳光</b><span>${esc(D.meta.名称.slice(3))}</span>` : `<b>${esc(D.meta.名称)}</b>`; $('asof').textContent = `数据截至 ${D.meta.数据截至}`; $('foot').textContent = D.meta.声明 || ''; show(true); })
  .catch(() => { main.innerHTML = '<p class="quiet">数据没有读取成功，请刷新页面。</p>'; });
}
