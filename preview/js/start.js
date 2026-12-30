'use strict';
// start.js：导航、切换页面和点击处理。

// 左侧导航：[分组名, [[地址, 名称], …]]。图标和右边的数量在下面两张表里
const NAV = [
  ['', [['home', '工作台'], ['quote', '股价行情']]],
  ['日常', [['rhythm', '工作节奏'], ['brief', '信息简报'], ['announcements', '公告'], ['matters', '重大事项'], ['calendar', '节点日历'], ['duties', '存量义务'], ['todos', '待办']]],
  ['仅本机', [['log', '工作日志'], ['ledger', '台账'], ['mine', '个人库']]],
  ['公司', [['company', '一页速览'], ['doc-历史沿革', '历史沿革'], ['doc-股权治理', '股权治理'], ['finance', '财务与监管'], ['bonds', '债券'], ['doc-核心问题', '核心问题'], ['entities', '关联主体']]],
  ['参考', [['laws', '法规与口径'], ['learn', '学习与自测'], ['upkeep', '数据维护']]],
  ['系统', [['settings', '设置']]]
];
const NAV_IC = { rhythm: 'beat', brief: 'brief', log: 'pen', ledger: 'books', mine: 'me', laws: 'book', home: 'home', quote: 'chart', announcements: 'doc', matters: 'flag', calendar: 'cal', duties: 'duty', todos: 'todo', company: 'glance', 'doc-历史沿革': 'past', 'doc-股权治理': 'gov', finance: 'fin', bonds: 'bond', 'doc-核心问题': 'core', entities: 'ent', learn: 'learn', upkeep: 'sync', settings: 'gear' };
const GROUP_IC = { 仅本机: 'lock', 日常: 'day', 公司: 'corp', 参考: 'ref', 系统: 'sys' };
const NAV_N = { log: () => (D.日志 || []).filter(x => x.处理状态 === '待办').length, announcements: () => kept().length, matters: () => D.重大事项.filter(live).length, calendar: () => D.日历节点.filter(isOn).length, duties: () => D.存量义务.filter(o => ['履行中', '待核实'].includes(o.状态)).length, todos: () => D.待办.filter(isOn).length };
// 每一页标题下面的一行说明，数字都现算
const SUB = {
  home: () => { const d = iso(now()); return `${+d.slice(0, 4)} 年 ${md(d)} ${week(d)}`; },
  quote: () => '每个交易日收盘后的数据，不含盘中价格',
  announcements: () => { const a = kept()[0]; return a ? `最近一份在 ${md(a.公告披露日)}披露，原文链接到巨潮资讯网` : '还没有收录公告'; },
  matters: () => `在途 ${D.重大事项.filter(live).length} 件，已结束 ${D.重大事项.filter(m => !live(m)).length} 件`,
  calendar: () => { const c = D.日历节点.find(c => isOn(c) && isDate(c.节点日期) && daysTo(c.节点日期) >= 0); return c ? `最近的一个在 ${md(c.节点日期)}，${left(c.节点日期)}` : '没有未完成的节点'; },
  duties: () => `${D.存量义务.filter(o => o.状态 === '履行中').length} 项履行中，${dutyDue(30).length} 项在 30 天内到期`,
  todos: () => `${D.待办.filter(isOn).length} 项没有完成`,
  company: () => '公司基本情况和最近的主要数字', 'doc-历史沿革': () => D.历史沿革.length ? `${D.历史沿革[0].日期.slice(0, 4)} 年至今的 ${D.历史沿革.length} 个节点，每条都附原文` : '', 'doc-股权治理': () => '控制链、董事高管和制度文件',
  finance: () => `已收录到 ${(uniq(D.财务数据.map(x => x.报告期)).sort().at(-1) || '—').replace(/年(\d)/, ' 年 $1').replace('月', ' 月')}`, bonds: () => `${D.债券.length} 只，含控股股东发行的`, 'doc-核心问题': () => '看懂这家公司要弄清楚的几件事', entities: () => `${D.主体.length} 个主体，和上市公司是什么关系`,
  laws: () => '法规目录、判断步骤和参考金额，结论需人工复核', rhythm: () => '每天、每周、每月、每季、每年要做的，到时候自动出现', brief: () => '把当天收进来的公开信息按日期归在一起，不含工作日志',
  log: () => `${D.日志.length} 条记录，${D.附件.length} 份文件，只存在这台电脑`, ledger: () => '12 本，每月核一遍，只存在这台电脑', mine: () => '和工作分开存，只存在这台电脑', learn: () => '规则、公司和岗位知识', upkeep: () => '每类数据从哪里来，多久更新一次', settings: () => '备份、来源、导入导出'
};
// 地址 → [页面函数, 左侧亮哪一项, 标题, 右上角新增什么]
const VIEW = {
  home: [home, 'home', '工作台', '待办'], quote: [quotePage, 'quote', '股价行情'],
  announcements: [announcements, 'announcements', '公告', '公告'], pending: [pendingPage, 'announcements', '公告', '公告'], ignored: [ignored, 'announcements', '公告', '公告'],
  matters: [matters, 'matters', '重大事项', '重大事项'], calendar: [calendar, 'calendar', '节点日历', '日历节点'], history: [historyPage, 'calendar', '节点日历', '往年披露'],
  duties: [duties, 'duties', '存量义务', '存量义务'], todos: [todos, 'todos', '待办', '待办'], stale: [stalePage, 'home', '该核验的记录'],
  company: [company, 'company', '一页速览', '公司概况'], finance: [finance, 'finance', '财务与监管', '财务数据'], bonds: [bonds, 'bonds', '债券', '债券'], entities: [entities, 'entities', '关联主体', '主体'],
  laws: [laws, 'laws', '法规与口径', '法规'], guides: [guides, 'laws', '法规与口径', '合规指引'], amounts: [amounts, 'laws', '法规与口径', '参考标准'], rules: [rulesPage, 'laws', '法规与口径', '规则条文'], news: [newsPage, 'laws', '法规与口径'],
  rhythm: [rhythm, 'rhythm', '工作节奏', '节奏'], brief: [briefing, 'brief', '信息简报'],
  log: [logPage, 'log', '工作日志', '日志'], 'log-sum': [logSum, 'log', '工作日志'], 'log-files': [logFiles, 'log', '工作日志'], 'log-trash': [logTrash, 'log', '工作日志'], ledger: [ledger, 'ledger', '台账'], mine: [mine, 'mine', '个人库', '个人记录'],
  learn: [learn, 'learn', '学习与自测', '文档', { 分组: '学习' }], quiz: [quiz, 'learn', '学习与自测', '自测题'], unknown: [unknown, 'learn', '学习与自测', '待核实'], upkeep: [upkeep, 'upkeep', '数据维护'],
  settings: [settings, 'settings', '设置'], 'settings-source': [setSource, 'settings', '设置'], 'settings-ai': [setAI, 'settings', '设置'], 'settings-io': [setIO, 'settings', '设置'], 'settings-trash': [setTrash, 'settings', '设置'], 'settings-log': [setLog, 'settings', '设置'],
  search: [search, '', '搜索']
};
for (const g of ['历史沿革', '股权治理', '核心问题']) VIEW['doc-' + g] = [g === '历史沿革' ? pastPage : id => docs(g, id), 'doc-' + g, g, g === '历史沿革' ? g : '文档', g === '历史沿革' ? {} : { 分组: g }];
const HOME_OF = { 法规: 'laws', 节奏: 'rhythm', 日志: 'log', 附件: 'log-files', 个人记录: 'mine', 个人附件: 'mine', 重大事项: 'matters', 时间线: 'matters', 公告: 'announcements', 日历节点: 'calendar', 存量义务: 'duties', 待办: 'todos', 主体: 'entities', 债券: 'bonds', 公司概况: 'company', 历史沿革: 'doc-历史沿革', 财务数据: 'finance', 规则条文: 'rules', 合规指引: 'guides', 参考基数: 'amounts', 参考标准: 'amounts', 自测题: 'quiz', 待核实: 'unknown', 往年披露: 'history', 待确认更新: 'pending', 分类规则: 'settings-source' };
// 这些记录本身就有整页内容，点链接不用再弹右侧面板
const FULL = ['重大事项', '时间线', '历史沿革', '文档', '合规指引', '规则条文', '自测题', '待确认更新', '分类规则'];
// 地址里带条件时的写法：#duties?due=14
const FILTER_OF = { duties: 'duty', announcements: 'ann', calendar: 'cal', laws: 'law', news: 'news', rhythm: 'rh', brief: 'brief', log: 'log', 'log-sum': 'logsum', ledger: 'ledger', mine: 'mine' };
// 这几页的条件只跟着地址走，点左侧栏进来就回到默认
const FRESH = ['rhythm', 'brief', 'log', 'log-sum', 'ledger', 'mine'];

let view = 'home', arg = '', NAME = '东阳光证券事务工作台';
function route() {
  const [h, qs] = decodeURIComponent(location.hash.slice(1)).split('?'), ps = Object.fromEntries(new URLSearchParams(qs || ''));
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
function side(on) {
  const n = pending().length + sugs().length, fresh = READONLY ? kept().filter(a => a.自动收录).length : n, shut = keep.get('shut', []), cur = h => h === on ? ' aria-current="page"' : '';
  const dot = h => h === 'announcements' && fresh ? `<i class="dot" title="${fresh} 份${READONLY ? '待核对' : '待确认'}"></i>` : '';
  const item = ([h, t]) => { const k = NAV_N[h]?.(); return `<a href="#${h}"${cur(h)} title="${t}" aria-label="${t}">${ic(NAV_IC[h])}<span>${t}</span>${dot(h)}${k ? `<b>${k}</b>` : ''}</a>${h === 'matters' ? `<div class="tree">${D.重大事项.filter(live).map(m => `<a href="#${m.唯一编号}"${m.唯一编号 === arg ? ' aria-current="true"' : ''}><span>${esc(m.简称.replace(/（.*/, ''))}</span>${m.状态 === '中止' ? '<b>中止</b>' : ''}</a>`).join('')}</div>` : ''}`; };
  $('nav').innerHTML = NAV.map(([g, l]) => [g, l.filter(([h]) => h !== 'mine' || SET.显示个人库 !== '否')]).map(([g, l]) => { const off = g && shut.includes(g) && g !== groupOf(on); return `<div class="g${off ? ' shut' : ''}">${g ? `<button data-group="${g}" aria-expanded="${!off}">${g}${ic('chev')}${off && l.some(([h]) => dot(h)) ? '<i class="dot"></i>' : ''}</button>` : ''}<div>${l.map(item).join('')}</div></div>`; }).join('');
  const at = $('nav').querySelector('[aria-current=page]'), nv = $('nav'); if (at) { const a = at.offsetTop - nv.offsetTop, b = a + at.offsetHeight; if (a < nv.scrollTop || b > nv.scrollTop + nv.clientHeight) nv.scrollTop = a - nv.clientHeight / 2; }
  document.querySelectorAll('.dock a').forEach(a => a.getAttribute('href') === '#' + on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  const r = bars('sh600673').at(-1), js = k => { try { return JSON.parse(SET[k]).时间; } catch { return ''; } }, W = INFO.监测 || {}, t = s => s ? esc(s.slice(5, 16)) : '还没有';
  $('asof').innerHTML = `<div><dt>行情</dt><dd>${r ? r[DT].slice(5) + ' 收盘' : '还没有'}</dd></div><div><dt>公告更新</dt><dd>${t(READONLY ? W.公告 : js('拉取状态'))}</dd></div>${READONLY ? `<div><dt>资料核验</dt><dd>${esc((INFO.数据截至 || '').slice(5))}</dd></div>` : ''}`;
}
const slim = on => { document.body.classList.toggle('slim', on); $('fold').setAttribute('aria-expanded', !on); $('fold').title = on ? '展开左侧栏' : '收起左侧栏'; };
slim(keep.get('slim', false));
$('fold').innerHTML = ic('fold');
$('fold').addEventListener('click', () => { const on = !document.body.classList.contains('slim'); slim(on); keep.set('slim', on); if (view === 'quote') drawChart(); });
$('nav').addEventListener('click', e => { const g = e.target.closest('[data-group]')?.dataset.group; if (!g) return; const l = keep.get('shut', []), box = e.target.closest('.g'), off = !box.classList.contains('shut'); box.classList.toggle('shut', off); e.target.closest('button').setAttribute('aria-expanded', !off); keep.set('shut', off ? [...l.filter(x => x !== g), g] : l.filter(x => x !== g)); });
document.querySelectorAll('[data-ic]').forEach(e => e.insertAdjacentHTML('afterbegin', ic(e.dataset.ic)));
// 顶部的面包屑：分组 > 页面 > 某一条
function trail(on, title) {
  const g = groupOf(on), r = arg && ['matters', 'guides'].includes(view) && rec(tableOf(arg) === '时间线' ? '重大事项' : tableOf(arg), tableOf(arg) === '时间线' ? rec('时间线', arg)?.所属事项 : arg), last = r && (r.简称 || r.场景);
  $('trail').innerHTML = [g && `<span>${ic(GROUP_IC[g])}${g}</span>`, `<${last ? `a href="#${on}"` : 'b'}>${ic(NAV_IC[on] || 'find')}${title}</${last ? 'a' : 'b'}>`, last && `<b>${esc(last)}</b>`].filter(Boolean).join(ic('next'));
}
function draw() {
  const [fn, on, title, add] = VIEW[view] || VIEW.home;
  main.innerHTML = fn(arg);
  $('title').textContent = title; $('sub').textContent = SUB[on]?.() || ''; trail(on, title);
  document.title = title === '工作台' ? NAME : `${title} - ${NAME}`;
  $('add').hidden = !add; if (add) $('add').textContent = '新增' + (LABEL[add] || add);
  side(on); tip.hidden = true;
  if (view === 'quote') drawChart();
  const tab = main.querySelector('.tabs [aria-current]'); if (tab) tab.parentElement.scrollLeft = tab.offsetLeft + tab.offsetWidth - tab.parentElement.clientWidth + 60; // 标签多时，让当前这个露出来
}
const menu = on => { $('side').classList.toggle('on', on); $('more').setAttribute('aria-expanded', on); };
function show(typing) {
  menu(false);
  const same = view; [view, arg] = route();
  if (view !== 'search' && !typing) q.value = '';
  if (view === 'announcements' && arg) { const i = kept().findIndex(a => a.唯一编号 === arg); if (i < 0) view = 'pending'; filter.ann = { page: Math.max(0, Math.floor(i / PAGE)) }; }
  if (view === 'duties' && arg) filter.duty = {};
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

const toSearch = () => { if (!D.公告) return; if (location.hash === '#search') { view = 'search'; draw(); } else if (q.value.trim()) location.hash = 'search'; };
$('form').addEventListener('submit', e => { e.preventDefault(); toSearch(); });
q.addEventListener('input', e => { if (!e.isComposing) toSearch(); });
q.addEventListener('compositionend', toSearch);
$('add').addEventListener('click', () => { const v = VIEW[view]; editDrawer(v[3], '', v[4]); });
$('more').addEventListener('click', () => menu(!$('side').classList.contains('on')));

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
// 采纳自动发现的更新：只保存勾选的几行，用页面上改过的值
async function adopt(id) {
  const x = rec('待确认更新', id), box = main.querySelector(`[data-sug="${id}"]`), list = [];
  box.querySelectorAll('[data-pickrow]').forEach(c => { if (!c.checked) return; const i = c.dataset.pickrow, v = box.querySelector(`[data-newval="${i}"]`), e = x.改动[i]; list.push({ 表: e.表, 记录: { ...e.记录, [v.dataset.key]: v.value.trim(), 最后核验日: iso(now()) } }); });
  if (!list.length) throw Error('先勾选要采纳的项目');
  await api('save', [...list, { 表: '待确认更新', 记录: { 唯一编号: id, 状态: '已采纳' } }]); await refresh(); say(`已采纳 ${list.length} 项`);
}
main.addEventListener('click', async e => {
  const era = e.target.closest('[data-era]'); if (era) { e.preventDefault(); return $('era-' + era.dataset.era).scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
  const b = e.target.closest('button,[data-open]'); if (!b) return; const d = b.dataset;
  if (d.edit) return editDrawer(d.edit, d.id);
  if (d.view) { keep.now = { ...keep.get('view', {}), ...keep.now, [d.view]: d.v }; keep.set('view', keep.now); if (arg && view !== 'matters') { location.hash = view; return; } const y0 = scrollY; draw(); scrollTo(0, y0); return main.querySelector(`[data-view="${d.view}"][data-v="${d.v}"]`)?.focus({ preventScroll: true }); }
  if (d.rest) { opened[d.rest] = true; const y0 = scrollY, x0 = b.closest('.cols').scrollLeft; draw(); scrollTo(0, y0); main.querySelector('.cols').scrollLeft = x0; return; }
  if (d.fold) { F(d.fold).fold = !F(d.fold).fold; return draw(); }
  if (d.adopt) { b.disabled = true; return adopt(d.adopt).catch(x => { fail(x); b.disabled = false; }); }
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
  else if (d.act) { const t = b.textContent; b.disabled = true; try { await ACT[d.act](b); } catch (x) { fail(x); } if (b.isConnected) { b.disabled = false; if (['fetch', 'fetch-quotes', 'watch', 'news'].includes(d.act)) b.textContent = t; } }
});
const showTip = e => {
  const t = e.target.closest?.('[data-tip]'); if (!t) { tip.hidden = true; return; }
  tip.innerHTML = `<b>${esc(t.dataset.tip)}</b>${esc(t.dataset.tip2)}`; tip.hidden = false;
  const r = t.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = Math.min(Math.max(r.left + r.width / 2 - w / 2, 8), innerWidth - w - 8) + 'px';
  tip.style.top = (r.top - h - 10 > 8 ? r.top - h - 10 : r.bottom + 10) + 'px';
};
main.addEventListener('mouseover', showTip); main.addEventListener('focusin', showTip); main.addEventListener('mouseleave', () => { tip.hidden = true; });
addEventListener('hashchange', () => { if (!D.公告) return; if (drawer.open) shut(); show(location.hash === '#search'); });

load().then(() => {
  show(false);
  if (READONLY) return;
  // 启动后后台会拉一次公告，过一会儿刷新一下；之后每 5 分钟看一眼有没有新的
  const poll = async () => { if (drawer.open || $('ask').open || document.hidden || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return; const k = () => [SET.拉取状态, SET.行情状态, SET.检查状态, pending().length, sugs().length].join(), s = k(); await load().catch(() => {}); if (k() !== s) draw(); pickAll(); };
  setTimeout(poll, 9000); setTimeout(poll, 45000); setInterval(poll, 5 * 60000);
}).catch(e => { main.innerHTML = `<p class="bad">${esc(e.message)}</p>`; });
