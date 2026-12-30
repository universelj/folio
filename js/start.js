'use strict';
// start.js：顶部功能栏、左侧导航、切换页面和点击处理。

// 顶部功能栏：[分类, [[地址, 名称], …]]。点哪一类，左侧就只显示这一类。每样东西只放在一个地方
const NAV = READONLY ? [
  ['首页', [['home', '首页']]],
  ['日常', [['rhythm', '工作节奏'], ['brief', '信息简报'], ['todos', '学习计划'], ['calendar', '节点日历']]],
  ['事项', [['matters', '重大事项'], ['duties', '存量义务']]],
  ['公开信息', [['announcements', '公告'], ['quote', '股价行情'], ['news', '监管动态']]],
  ['公司', [['company', '一页速览'], ['doc-历史沿革', '历史沿革'], ['doc-股权治理', '股权治理'], ['finance', '财务与监管'], ['bonds', '债券'], ['doc-核心问题', '核心问题'], ['entities', '关联主体']]],
  ['参考', [['laws', '法规与口径'], ['learn', '学习与自测'], ['upkeep', '数据维护']]]
] : [
  ['首页', [['home', '首页']]],
  ['日常', [['rhythm', '工作节奏'], ['brief', '信息简报'], ['confirm', '等你确认'], ['todos', '待办'], ['calendar', '节点日历'], ['ledger', '台账']]],
  ['事项', [['matters', '重大事项'], ['duties', '存量义务']]],
  ['公开信息', [['announcements', '公告'], ['quote', '股价行情'], ['opinion', '舆情'], ['news', '监管动态']]],
  ['工作日志', [['log', '工作日志'], ['mine', '个人库']]],
  ['公司', [['company', '一页速览'], ['doc-历史沿革', '历史沿革'], ['doc-股权治理', '股权治理'], ['finance', '财务与监管'], ['bonds', '债券'], ['doc-核心问题', '核心问题'], ['entities', '关联主体']]],
  ['参考', [['laws', '法规与口径'], ['cases', '监管案例库'], ['templates', '模板库'], ['learn', '学习与自测']]],
  ['设置', [['settings', '设置'], ['ai', 'AI'], ['upkeep', '数据维护']]]
];
const NAV_IC = { rhythm: 'beat', brief: 'brief', confirm: 'duty', log: 'pen', ledger: 'books', mine: 'me', laws: 'book', home: 'home', quote: 'chart', announcements: 'doc', matters: 'flag', calendar: 'cal', duties: 'lock', todos: 'todo', opinion: 'find', news: 'shield', cases: 'gov', templates: 'list', company: 'glance', 'doc-历史沿革': 'past', 'doc-股权治理': 'gov', finance: 'fin', bonds: 'bond', 'doc-核心问题': 'core', entities: 'ent', learn: 'learn', upkeep: 'sync', settings: 'gear', ai: 'line' };
const NAV_N = { announcements: () => kept().length, matters: () => D.重大事项.filter(live).length, calendar: () => D.日历节点.filter(isOn).length, duties: () => D.存量义务.filter(o => ['履行中', '待核实'].includes(o.状态)).length, opinion: () => D.舆情.length, cases: () => D.案例.length, templates: () => D.模板.length, bonds: () => D.债券.length, entities: () => D.主体.length };
// 要处理的：数字用红色，顶部对应的那一类也亮一个红点
const NAV_TODO = READONLY ? {} : { confirm: () => toConfirm(), todos: () => D.待办.filter(w => isOn(w) && isDate(w.截止日) && daysTo(w.截止日) <= 0).length, log: () => (D.日志 || []).filter(x => x.处理状态 === '待办' && isDate(x.责任时点) && daysTo(x.责任时点) <= 0).length };
// 有新内容的：看过这一页就灭
const NEWEST = READONLY ? {} : { brief: () => D.简报.map(x => x.做好时间).sort().at(-1), announcements: () => kept().map(a => a.公告披露日 + a.唯一编号).sort().at(-1), opinion: () => D.舆情.map(x => x.日期 + x.唯一编号).sort().at(-1), news: () => [...(NEWS.监管 || []), ...(NEWS.同行 || [])].map(x => x.日期).sort().at(-1) };
const isNew = h => { const v = NEWEST[h]?.(); if (!v) return false; const s = keep.get('seen', {}); if (s[h] === undefined) { keep.set('seen', { ...s, [h]: v }); return false; } return v > s[h]; };
const setSeen = h => { const v = NEWEST[h]?.(); if (v) keep.set('seen', { ...keep.get('seen', {}), [h]: v }); };
// 每一页标题下面的一行说明，数字都现算
const SUB = {
  home: () => { const d = iso(now()); return `${+d.slice(0, 4)} 年 ${md(d)} ${week(d)}`; },
  quote: () => '每个交易日收盘后的数据，不含盘中价格',
  announcements: () => { const a = kept()[0]; return a ? `最近一份在 ${md(a.公告披露日)}披露，原文链接到巨潮资讯网` : '还没有收录公告'; },
  matters: () => `在途 ${D.重大事项.filter(live).length} 件，已结束 ${D.重大事项.filter(m => !live(m)).length} 件`,
  calendar: () => { const c = D.日历节点.find(c => isOn(c) && isDate(c.节点日期) && daysTo(c.节点日期) >= 0); return c ? `最近的一个在 ${md(c.节点日期)}，${left(c.节点日期)}` : '没有未完成的节点'; },
  duties: () => `${D.存量义务.filter(o => o.状态 === '履行中').length} 项履行中，${dutyDue(30).length} 项在 30 天内到期`,
  todos: () => `${D.待办.filter(isOn).length} 项没有完成`, confirm: () => 'AI 和程序整理出来的金额、日期，点了才生效',
  opinion: () => { const l = D.舆情; return l.length ? `${l.map(x => x.日期).sort()[0].slice(0, 7).replace('-', ' 年 ')} 月以来 ${l.length} 条，最近一条在 ${md(l.map(x => x.日期).sort().at(-1))}` : '还没有收录'; },
  cases: () => `${D.案例.length} 个，附官方决定原文`, templates: () => `${D.模板.length} 份，来自上交所公告格式和公司已公开的文件`, ai: () => '自己到点采集、归类、写简报，每条都带原文出处', news: () => '上交所的规则和监管动态，还有同行的公告',
  company: () => '公司基本情况和最近的主要数字', 'doc-历史沿革': () => D.历史沿革.length ? `${D.历史沿革[0].日期.slice(0, 4)} 年至今的 ${D.历史沿革.length} 个节点，每条都附原文` : '', 'doc-股权治理': () => '控制链、董事高管和制度文件',
  finance: () => `已收录到 ${(uniq(D.财务数据.map(x => x.报告期)).sort().at(-1) || '—').replace(/年(\d)/, ' 年 $1').replace('月', ' 月')}`, bonds: () => `${D.债券.length} 只，含控股股东发行的`, 'doc-核心问题': () => '看懂这家公司要弄清楚的几件事', entities: () => `${D.主体.length} 个主体，和上市公司是什么关系`,
  laws: () => '法规目录、判断步骤和参考金额，结论需人工复核', rhythm: () => '程序能做的自动做好，只留要你做的', brief: () => READONLY ? '把当天收进来的公开信息按日期归在一起' : '到点自动做，做好的都留着',
  log: () => `${D.日志.length} 条记录，${D.附件.length} 份文件，只存在这台电脑`, ledger: () => '12 本，公开的自动归进来，内部的从工作日志来', mine: () => '和工作分开存，只存在这台电脑', learn: () => '规则、公司和岗位知识', upkeep: () => '每类数据谁在更新，从哪里来，多久一次', settings: () => '备份、来源、导入导出'
};
// 地址 → [页面函数, 左侧亮哪一项, 标题, 右上角新增什么]
const VIEW = {
  home: [home, 'home', '首页', '待办'], quote: [quotePage, 'quote', '股价行情'],
  announcements: [announcements, 'announcements', '公告', '公告'], ignored: [ignored, 'announcements', '公告', '公告'],
  matters: [matters, 'matters', '重大事项', '重大事项'], calendar: [calendar, 'calendar', '节点日历', '日历节点'], history: [historyPage, 'calendar', '节点日历', '往年披露'],
  duties: [duties, 'duties', '存量义务', '存量义务'], todos: [todos, 'todos', READONLY ? '学习计划' : '待办', '待办'],
  company: [company, 'company', '一页速览', '公司概况'], finance: [finance, 'finance', '财务与监管', '财务数据'], bonds: [bonds, 'bonds', '债券', '债券'], entities: [entities, 'entities', '关联主体', '主体'],
  laws: [laws, 'laws', '法规与口径', '法规'], guides: [guides, 'laws', '法规与口径', '合规指引'], amounts: [amounts, 'laws', '法规与口径', '参考标准'], rules: [rulesPage, 'laws', '法规与口径', '规则条文'], news: [newsPage, 'news', '监管动态'],
  rhythm: [rhythm, 'rhythm', '工作节奏', '节奏'], brief: [READONLY ? briefing : briefPage, 'brief', '信息简报'],
  learn: [learn, 'learn', '学习与自测', '文档', { 分组: '学习' }], quiz: [quiz, 'learn', '学习与自测', '自测题'], unknown: [unknown, 'learn', '学习与自测', '待核实'], upkeep: [upkeep, 'upkeep', '数据维护'],
  search: [search, '', '搜索'],
  ...(READONLY ? {} : {
    confirm: [confirmPage, 'confirm', '等你确认'], stale: [stalePage, 'confirm', '等你确认'], opinion: [opinionPage, 'opinion', '舆情', '舆情'], cases: [casesPage, 'cases', '监管案例库', '案例'], templates: [templatesPage, 'templates', '模板库', '模板'],
    log: [logPage, 'log', '工作日志', '日志'], 'log-sum': [logSum, 'log', '工作日志'], 'log-files': [logFiles, 'log', '工作日志'], 'log-trash': [logTrash, 'log', '工作日志'], ledger: [ledger, 'ledger', '台账'], mine: [mine, 'mine', '个人库', '个人记录'],
    ai: [aiPage, 'ai', 'AI'], settings: [settings, 'settings', '设置'], 'settings-source': [setSource, 'settings', '设置'], 'settings-io': [setIO, 'settings', '设置'], 'settings-trash': [setTrash, 'settings', '设置'], 'settings-log': [setLog, 'settings', '设置']
  })
};
for (const g of ['历史沿革', '股权治理', '核心问题']) VIEW['doc-' + g] = [g === '历史沿革' ? pastPage : id => docs(g, id), 'doc-' + g, g, g === '历史沿革' ? g : '文档', g === '历史沿革' ? {} : { 分组: g }];
const HOME_OF = { 法规: 'laws', 节奏: 'rhythm', 日志: 'log', 附件: 'log-files', 个人记录: 'mine', 个人附件: 'mine', 重大事项: 'matters', 时间线: 'matters', 公告: 'announcements', 日历节点: 'calendar', 存量义务: 'duties', 待办: 'todos', 主体: 'entities', 债券: 'bonds', 公司概况: 'company', 历史沿革: 'doc-历史沿革', 财务数据: 'finance', 规则条文: 'rules', 合规指引: 'guides', 参考基数: 'amounts', 参考标准: 'amounts', 自测题: 'quiz', 待核实: 'unknown', 往年披露: 'history', 待确认更新: 'confirm', 分类规则: 'settings-source', 舆情: 'opinion', 监管记录: 'finance', 案例: 'cases', 模板: 'templates', 公告读记: 'announcements', 简报: 'brief' };
// 旧的地址照样能用
const MOVED = { pending: 'confirm', 'settings-ai': 'ai' };
// 这些记录本身就有整页内容，点链接不用再弹右侧面板
const FULL = ['重大事项', '时间线', '历史沿革', '文档', '合规指引', '规则条文', '自测题', '待确认更新', '分类规则', '模板', '简报'];
// 地址里带条件时的写法：#duties?due=14
const FILTER_OF = { duties: 'duty', announcements: 'ann', calendar: 'cal', laws: 'law', news: 'news', rhythm: 'rh', brief: 'brief', log: 'log', 'log-sum': 'logsum', ledger: 'ledger', mine: 'mine', opinion: 'yq', cases: 'case', templates: 'tpl', ai: 'ai' };
// 这几页的条件只跟着地址走，点左侧栏进来就回到默认
const FRESH = ['rhythm', 'brief', 'log', 'log-sum', 'ledger', 'mine', 'templates', 'ai'];

let READY = false, view = 'home', arg = '', NAME = '东阳光证券事务工作台';
function route() {
  const [h0, qs] = decodeURIComponent(location.hash.slice(1)).split('?'), h = MOVED[h0] || h0, ps = Object.fromEntries(new URLSearchParams(qs || ''));
  if (Object.hasOwn(VIEW, h || 'home')) {
    const v = h || 'home';
    if (FILTER_OF[v] && (qs || FRESH.includes(v))) filter[FILTER_OF[v]] = { page: 0, ...ps };
    if (v === 'quote' && QT.行情[ps.code]) { if (QS.code !== ps.code) QS.page = 0; QS.code = ps.code; if (QS.mode === '对比上证' && ps.code !== 'sh600673') QS.mode = '走势'; } else if (v === 'quote' && !qs) QS.code = 'sh600673';
    return [v, ''];
  }
  const t = tableOf(h);
  if (t === '文档') { const g = rec(t, h)?.分组; return [{ 一页速览: 'company', 财务与监管: 'finance', 债券: 'bonds', 学习: 'learn' }[g] || 'doc-' + g, h]; }
  return t ? [HOME_OF[t] || 'home', h] : ['home', ''];
}
const groupOf = on => NAV.find(([, l]) => l.some(([h]) => h === on))?.[0] || '';
const inNav = l => l.filter(([h]) => h !== 'mine' || SET.显示个人库 !== '否');
let atGroup = '首页';
function side(on) {
  const g = groupOf(on) || atGroup, list = inNav(NAV.find(x => x[0] === g)[1]); atGroup = g;
  $('groups').innerHTML = NAV.map(([n, l]) => { const todo = inNav(l).reduce((s, [h]) => s + (NAV_TODO[h]?.() || 0), 0), fresh = !todo && l.some(([h]) => h !== on && isNew(h)); return `<a href="#${l[0][0]}"${n === g && on ? ' aria-current="true"' : ''}>${n}${todo ? `<b title="有 ${todo} 件要处理">${todo > 99 ? '99+' : todo}</b>` : fresh ? '<i class="dot" title="有新内容"></i>' : ''}</a>`; }).join('');
  document.body.classList.toggle('solo', list.length < 2 || !on);
  const item = ([h, t]) => { const k = NAV_N[h]?.(), todo = NAV_TODO[h]?.(); return `<a href="#${h}"${h === on ? ' aria-current="page"' : ''}>${ic(NAV_IC[h])}<span>${t}</span>${todo ? `<b class="hot">${todo}</b>` : h !== on && isNew(h) ? '<i class="dot" title="有新内容"></i>' : k ? `<b>${k}</b>` : ''}</a>${h === 'matters' && on === 'matters' ? `<div class="tree">${D.重大事项.filter(live).map(m => `<a href="#${m.唯一编号}"${m.唯一编号 === arg ? ' aria-current="true"' : ''} title="${esc(m.简称)}"><span>${esc(m.简称.replace(/（.*/, ''))}</span>${m.状态 === '中止' ? '<b>中止</b>' : ''}</a>`).join('')}</div>` : ''}`; };
  $('nav').innerHTML = list.map(item).join('');
  for (const [box, el] of [[$('groups'), $('groups').querySelector('[aria-current]')], [$('nav'), $('nav').querySelector('[aria-current=page]')]]) if (el && box.scrollWidth > box.clientWidth) box.scrollLeft = el.offsetLeft - box.offsetLeft - box.clientWidth / 2 + el.offsetWidth / 2;
  const r = bars('sh600673').at(-1), js = k => { try { return JSON.parse(SET[k]).时间; } catch { return ''; } }, W = INFO.监测 || {}, t = s => s ? esc(s.slice(5, 16)) : '还没有';
  $('asof').innerHTML = `<div><dt>行情</dt><dd>${r ? r[DT].slice(5) + ' 收盘' : '还没有'}</dd></div><div><dt>公告更新</dt><dd>${t(READONLY ? W.公告 : js('拉取状态'))}</dd></div>${READONLY ? `<div><dt>资料核验</dt><dd>${esc((INFO.数据截至 || '').slice(5))}</dd></div>` : ''}`;
}
document.querySelectorAll('[data-ic]').forEach(e => e.insertAdjacentHTML('afterbegin', ic(e.dataset.ic)));
function draw() {
  const [fn, on, title, add] = VIEW[view] || VIEW.home;
  try { main.innerHTML = fn(arg); } catch (e) { console.error(e); main.innerHTML = `<p class="bad">这一页没有打开：${esc(e.message)}</p>${INFO.用源代码 ? '<p class="quiet">现在用的是“源代码”文件夹里的界面。如果刚改过，先看看改的地方；把“源代码”文件夹改个名字再打开，就会用程序自带的。</p>' : ''}`; }
  $('title').textContent = title; $('sub').textContent = SUB[on]?.() || '';
  document.title = title === '首页' ? NAME : `${title} - ${NAME}`;
  $('add').hidden = !add; if (add) $('add').textContent = '新增' + (LABEL[add] || add);
  if (!document.hidden) setSeen(on); side(on); tip.hidden = true;
  if (view === 'quote') drawChart();
  const tab = main.querySelector('.tabs [aria-current]'); if (tab) tab.parentElement.scrollLeft = tab.offsetLeft + tab.offsetWidth - tab.parentElement.clientWidth + 60; // 标签多时，让当前这个露出来
}
function show(typing) {
  const same = view; [view, arg] = route();
  if (view !== 'search' && !typing) q.value = '';
  if (view === 'announcements' && arg) { if (tableOf(arg) === '公告读记') arg = rec('公告读记', arg)?.公告 || ''; const i = kept().findIndex(a => a.唯一编号 === arg); if (i < 0) view = rec('公告', arg)?.收录状态 === '已忽略' ? 'ignored' : 'confirm'; filter.ann = { page: Math.max(0, Math.floor(i / PAGE)) }; }
  if (view === 'duties' && arg) filter.duty = {};
  if (view === 'opinion' && arg) filter.yq = { page: Math.max(0, Math.floor(opinions().findIndex(x => x.唯一编号 === arg) / PAGE)) };
  if (view === 'cases' && arg) filter.case = {};
  if (view === 'calendar' && arg) filter.cal = { done: !['未开始', '进行中'].includes(rec('日历节点', arg)?.状态) };
  draw();
  const t = tableOf(arg), el = arg && !['matters', 'guides'].includes(view) && $(arg);
  // 用链接直接打开某一条时，把它的内容也展开
  if (arg && t && !FULL.includes(t) && rec(t, arg)) setTimeout(() => openDrawer(t, arg), 0);
  if (t === '历史沿革' && el) return el.scrollIntoView({ block: 'start' });
  if (t === '文档' && !typing && view !== 'doc-历史沿革') { if (view === 'bonds') main.querySelector('.tabs')?.scrollIntoView(); else scrollTo(0, 0); return; }
  if (el) el.scrollIntoView({ block: t === '文档' ? 'start' : 'center' }); else if (!typing && !(same === view && view === 'quote')) scrollTo(0, 0);
  if (view === 'settings-trash') api('trash').then(d => { trashData = d; draw(); }).catch(fail);
  if (view === 'settings-log') api('history').then(d => { logData = d; draw(); }).catch(fail);
  AFTER.forEach(f => f());
}
async function refresh() { await load(); if (view === 'settings-trash') trashData = await api('trash'); if (view === 'settings-log') logData = await api('history'); draw(); AFTER.forEach(f => f()); }

const toSearch = () => { if (!READY) return; if (location.hash === '#search') { view = 'search'; draw(); } else if (q.value.trim()) location.hash = 'search'; };
$('form').addEventListener('submit', e => { e.preventDefault(); toSearch(); });
q.addEventListener('input', e => { if (!e.isComposing) toSearch(); });
q.addEventListener('compositionend', toSearch);
$('add').addEventListener('click', () => { const v = VIEW[view]; editDrawer(v[3], '', v[4]); });

function onFilter(e) {
  const { p, f } = e.target.dataset; if (!p || !f) return;
  F(p)[f] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; F(p).page = 0;
  const at = e.target.selectionStart; draw();
  const again = main.querySelector(`[data-p="${p}"][data-f="${f}"]`); again.focus(); if (f === 'kw') again.setSelectionRange(at, at);
}
main.addEventListener('input', e => { if (e.target.type === 'search' && !e.isComposing) onFilter(e); });
main.addEventListener('compositionend', onFilter);
main.addEventListener('change', async e => {
  const d = e.target.dataset;
  if (e.target.id === 'files') return previewImport();
  if ('jump' in d) { location.hash = e.target.value; return; }
  if (d.done) return doneTodo(d.done, e.target.checked);
  if (e.target.type !== 'search') onFilter(e);
});
// 完成从节点或义务来的待办时，问一句要不要把原记录也更新
async function doneTodo(id, on) {
  const w = rec('待办', id), k = on && linked(w); await quick('待办', { 唯一编号: id, 状态: on ? '已完成' : '未开始' }, on ? '已完成' : '放回待办'); if (!k) return;
  const [t, r] = k; if (t === '日历节点' && ['未开始', '进行中'].includes(r.状态) && await ask(`把节点“${r.标题}”也标为已完成？`, '标为已完成')) quick(t, { 唯一编号: r.唯一编号, 状态: '已完成' }, '节点已标为完成');
  if (t === '存量义务' && r.状态 === '履行中' && await ask(`去更新存量义务“${r.标题}”的状态？`, '去更新')) editDrawer(t, r.唯一编号);
}
main.addEventListener('click', async e => {
  const era = e.target.closest('[data-era]'); if (era) { e.preventDefault(); return $('era-' + era.dataset.era).scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
  const b = e.target.closest('button,[data-open]'); if (!b) return; const d = b.dataset;
  if (d.edit) return editDrawer(d.edit, d.id);
  if (d.view) { keep.now = { ...keep.get('view', {}), ...keep.now, [d.view]: d.v }; keep.set('view', keep.now); if (arg && view !== 'matters') { location.hash = view; return; } const y0 = scrollY; draw(); scrollTo(0, y0); return main.querySelector(`[data-view="${d.view}"][data-v="${d.v}"]`)?.focus({ preventScroll: true }); }
  if (d.rest) { opened[d.rest] = true; const y0 = scrollY, x0 = b.closest('.cols').scrollLeft; draw(); scrollTo(0, y0); main.querySelector('.cols').scrollLeft = x0; return; }
  if (d.fold) { F(d.fold).fold = !F(d.fold).fold; return draw(); }
  if (d.seen || d.skip) return quick('待确认更新', { 唯一编号: d.seen || d.skip, 状态: d.seen ? '已采纳' : '已忽略' }, d.seen ? '已核对' : '已忽略，不会再提');
  if (d.open) { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); openDrawer(d.open, d.id); }
  else if (d.new) editDrawer(d.new, '', JSON.parse(d.preset || '{}'));
  else if (d.page) { F('ann').page += +d.page; draw(); scrollTo(0, 0); }
  else if (d.clear) { filter[d.clear] = { page: 0 }; draw(); }
  else if (d.ignore) quick('公告', { 唯一编号: d.ignore, 收录状态: '已忽略' }, '已忽略，在“已忽略”里可以找回');
  else if (d.unignore) quick('公告', { 唯一编号: d.unignore, 收录状态: '待确认' }, '已放回');
  else if (d.checked) quick(tableOf(d.checked), { 唯一编号: d.checked, 最后核验日: iso(now()), ...(rec('存量义务', d.checked)?.下一核查日 && daysTo(rec('存量义务', d.checked).下一核查日) < 0 ? { 下一核查日: iso(now() + (+SET.核验过期天数 || 30) * DAY) } : {}) }, '核验日期已更新');
  else if (d.answer) { const a = $(d.answer).querySelector('.ans'); a.hidden = !a.hidden; b.textContent = a.hidden ? '看答案' : '收起答案'; }
  else if (d.quiz) quick('自测题', { 唯一编号: d.quiz, 掌握情况: d.v }, '已记下');
  else if (d.revert) revert(d.revert);
  else if (d.back) { try { await api('trash', { 表: tableOf(d.back), 编号: d.back, 恢复: true }); await refresh(); say('已拿回来'); } catch (x) { fail(x); } }
  else if (d.restore) { if (await ask('恢复到这一份备份？现在的数据会先自动备份一份。', '恢复')) { try { await api('restore', { 文件: d.restore }); await refresh(); say('已恢复'); } catch (x) { fail(x); } } }
  else if (d.act) { const t = b.textContent; b.disabled = true; try { await ACT[d.act](b); } catch (x) { fail(x); } if (b.isConnected) { b.disabled = false; if (['fetch', 'fetch-quotes', 'watch', 'news', 'fetch-opinion'].includes(d.act)) b.textContent = t; } }
});
const showTip = e => {
  const t = e.target.closest?.('[data-tip]'); if (!t) { tip.hidden = true; return; }
  tip.innerHTML = `<b>${esc(t.dataset.tip)}</b>${esc(t.dataset.tip2)}`; tip.hidden = false;
  const r = t.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = Math.min(Math.max(r.left + r.width / 2 - w / 2, 8), innerWidth - w - 8) + 'px';
  tip.style.top = (r.top - h - 10 > 8 ? r.top - h - 10 : r.bottom + 10) + 'px';
};
main.addEventListener('mouseover', showTip); main.addEventListener('focusin', showTip); main.addEventListener('mouseleave', () => { tip.hidden = true; });
addEventListener('hashchange', () => { if (!READY) return; if (drawer.open) shut(); show(location.hash === '#search'); });

load().then(() => {
  READY = true; show(false); window.OPENED = true;
  if (READONLY) return;
  // 启动后后台会拉一次公告，过一会儿刷新一下；之后每分钟看一眼有没有新做好的
  const poll = async () => { if (drawer.open || $('ask').open || document.hidden || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return; const k = () => [SET.拉取状态, SET.行情状态, SET.检查状态, SET.舆情状态, SET.AI状态, INFO.运行中, toConfirm(), D.待办.length, D.简报.length, D.舆情.length, D.公告.length].join(), s = k(); await load().catch(() => {}); if (k() !== s) draw(); pickAll(); };
  setTimeout(poll, 9000); setTimeout(poll, 45000); setInterval(poll, 60000); // 只问本机，不连外网
  addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
}).catch(e => { main.innerHTML = `<p class="bad">${esc(e.message)}</p>`; });
