'use strict';
// start.js：导航、切换页面和点击处理。

const icon = d => `<svg viewBox="0 0 20 20" aria-hidden="true">${d}</svg>`;
const NAV = [
  ['home', '工作台', icon('<path d="M3 10h14M3 5h7M10 15h7"/><circle cx="13.5" cy="5" r="1.5"/><circle cx="6.5" cy="15" r="1.5"/>')],
  ['announcements', '公告', icon('<path d="M5 2.5h7l3.5 3.5v11.5H5zM12 2.5V6h3.5M7.5 10h5M7.5 13h5"/>')],
  ['matters', '重大事项', icon('<path d="M5 3v14M5 4h10l-2.5 3.5L15 11H5"/>')],
  ['calendar', '节点日历', icon('<path d="M3 4.5h14V17H3zM3 8.500h14M7 2.500v4M13 2.500v4"/>')],
  ['duties', '存量义务', icon('<path d="M4 3.500h12v13H4zM7 7.500h6M7 10.500h6M7 13.500h3"/>')],
  ['todos', '待办', icon('<path d="M3.500 5.500l1.500 1.500 2.500-3M3.500 13l1.500 1.500 2.500-3M10.500 5.500H17M10.500 13H17"/>')],
  null,
  ['company', '认识公司', icon('<path d="M4 17V3h8v14M12 8h4v9M2.500 17h15M7 6.500h2M7 10h2M7 13.500h2"/>')],
  ['guides', '合规指引', icon('<path d="M10 3v14M5 17h10M4 6h12M4 6l-2 5h4zM16 6l-2 5h4z"/>')],
  ['learn', '学习', icon('<path d="M10 5C8 3.500 5.500 3.200 3 3.500v12c2.500-.3 5 0 7 1.500 2-1.500 4.500-1.800 7-1.500v-12C14.500 3.200 12 3.500 10 5zM10 5v12"/>')],
  null,
  ['settings', '设置', icon('<path d="M3 6h8M15 6h2M3 14h2M9 14h8"/><circle cx="13" cy="6" r="2"/><circle cx="7" cy="14" r="2"/>')]
];
// 地址 → [页面函数, 左侧亮哪一项, 标题, 右上角新增什么]
const VIEW = {
  home: [home, 'home', '工作台', '待办'], announcements: [announcements, 'announcements', '公告', '公告'], pending: [pendingPage, 'announcements', '公告', '公告'], ignored: [ignored, 'announcements', '公告', '公告'],
  matters: [matters, 'matters', '重大事项', '重大事项'], calendar: [calendar, 'calendar', '节点日历', '日历节点'], history: [historyPage, 'calendar', '节点日历', '往年披露'],
  duties: [duties, 'duties', '存量义务', '存量义务'], todos: [todos, 'todos', '待办', '待办'], stale: [stalePage, 'home', '该核验的记录'],
  company: [company, 'company', '一页速览', '公司概况'], finance: [finance, 'company', '财务与监管', '财务数据'], bonds: [bonds, 'company', '债券', '债券'], entities: [entities, 'company', '关联主体', '主体'],
  guides: [guides, 'guides', '合规指引', '合规指引'], amounts: [amounts, 'guides', '合规指引', '参考标准'], rules: [rulesPage, 'guides', '合规指引', '规则条文'],
  learn: [learn, 'learn', '学习', '文档', { 分组: '学习' }], quiz: [quiz, 'learn', '学习', '自测题'], unknown: [unknown, 'learn', '学习', '待核实'],
  settings: [settings, 'settings', '设置'], 'settings-source': [setSource, 'settings', '设置'], 'settings-ai': [setAI, 'settings', '设置'], 'settings-io': [setIO, 'settings', '设置'], 'settings-trash': [setTrash, 'settings', '设置'], 'settings-log': [setLog, 'settings', '设置'],
  search: [search, '', '搜索']
};
for (const g of ['历史沿革', '股权治理', '核心问题']) VIEW['doc-' + g] = [g === '历史沿革' ? pastPage : id => coTabs('doc-' + g) + docs(g, id), 'company', g, g === '历史沿革' ? g : '文档', g === '历史沿革' ? {} : { 分组: g }];
const HOME_OF = { 重大事项: 'matters', 时间线: 'matters', 公告: 'announcements', 日历节点: 'calendar', 存量义务: 'duties', 待办: 'todos', 主体: 'entities', 债券: 'bonds', 公司概况: 'company', 历史沿革: 'doc-历史沿革', 财务数据: 'finance', 规则条文: 'rules', 合规指引: 'guides', 参考基数: 'amounts', 参考标准: 'amounts', 自测题: 'quiz', 待核实: 'unknown', 往年披露: 'history' };

let view = 'home', arg = '', NAME = '东阳光证券事务工作台';
function route() {
  const h = decodeURIComponent(location.hash.slice(1)) || 'home';
  if (Object.hasOwn(VIEW, h)) return [h, ''];
  const t = tableOf(h);
  if (t === '文档') { const g = rec(t, h)?.分组; return [{ 一页速览: 'company', 财务与监管: 'finance', 债券: 'bonds', 学习: 'learn' }[g] || 'doc-' + g, h]; }
  return t ? [HOME_OF[t] || 'home', h] : ['home', ''];
}
function draw() {
  const [fn, on, title, add] = VIEW[view] || VIEW.home;
  main.innerHTML = fn(arg);
  $('title').textContent = title;
  document.title = title === '工作台' ? NAME : `${title} - ${NAME}`;
  $('add').hidden = !add; if (add) $('add').textContent = '新增' + (LABEL[add] || add);
  const n = pending().length;
  // “认识公司”下面的各部分直接列在导航里，一眼能找到
  const subs = GROUPS.map(([h, t]) => `<a class="sub" href="#${h}"${h === view ? ' aria-current="page"' : ''}>${t}</a>`).join('');
  $('nav').innerHTML = NAV.map(x => !x ? '<hr>' : x[0] === 'company' ? `<a class="top${on === 'company' ? ' on' : ''}" href="#company">${x[2]}${x[1]}</a>${subs}` : `<a href="#${x[0]}"${x[0] === on ? ' aria-current="page"' : ''}>${x[2]}${x[1]}${x[0] === 'announcements' && n ? `<span class="n">${n}</span>` : ''}</a>`).join('');
  tip.hidden = true;
}
function show(typing) {
  [view, arg] = route();
  if (view !== 'search' && !typing) q.value = '';
  if (view === 'announcements' && arg) { const i = kept().findIndex(a => a.唯一编号 === arg); filter.ann = { page: Math.max(0, Math.floor(i / PAGE)) }; }
  if (view === 'finance' && tableOf(arg) === '财务数据') setTimeout(() => openDrawer('财务数据', arg), 0);
  if (view === 'calendar' && arg) filter.cal = { page: 0, done: !['未开始', '进行中'].includes(rec('日历节点', arg)?.状态) };
  draw();
  const el = arg && !['matters', 'guides'].includes(view) && $(arg);
  if (tableOf(arg) === '历史沿革' && el && !typing) { el.scrollIntoView({ block: 'start' }); return; }
  if (tableOf(arg) === '文档' && !typing && view !== 'doc-历史沿革') { if (view === 'bonds') main.querySelector('.docs')?.scrollIntoView(); else scrollTo(0, 0); return; }
  if (el) el.scrollIntoView({ block: 'center' }); else if (!typing) scrollTo(0, 0);
  if (view === 'settings-trash') api('trash').then(d => { trashData = d; draw(); }).catch(fail);
  if (view === 'settings-log') api('history').then(d => { logData = d; draw(); }).catch(fail);
}
async function refresh() { await load(); if (view === 'settings-trash') trashData = await api('trash'); if (view === 'settings-log') logData = await api('history'); draw(); }

const toSearch = () => { if (!D.公告) return; if (location.hash === '#search') { view = 'search'; draw(); } else if (q.value.trim()) location.hash = 'search'; };
$('form').addEventListener('submit', e => { e.preventDefault(); toSearch(); });
q.addEventListener('input', e => { if (!e.isComposing) toSearch(); });
q.addEventListener('compositionend', toSearch);
$('add').addEventListener('click', () => { const v = VIEW[view]; openDrawer(v[3], '', v[4]); });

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
  if (d.done) return quick('待办', { 唯一编号: d.done, 状态: e.target.checked ? '已完成' : '未开始' }, e.target.checked ? '已完成' : '放回待办');
  if (e.target.type !== 'search') onFilter(e);
});
main.addEventListener('click', async e => {
  const b = e.target.closest('button,[data-open]'); if (!b) return; const d = b.dataset;
  if (d.open) { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); openDrawer(d.open, d.id); }
  else if (d.new) openDrawer(d.new, '', JSON.parse(d.preset || '{}'));
  else if (d.page) { F('ann').page += +d.page; draw(); scrollTo(0, 0); }
  else if (d.clear) { filter[d.clear] = { page: 0 }; draw(); }
  else if (d.goMatter) { filter.ann = { page: 0, matter: d.goMatter }; location.hash = 'announcements'; }
  else if (d.ignore) quick('公告', { 唯一编号: d.ignore, 收录状态: '已忽略' }, '已忽略，在“已忽略”里可以找回');
  else if (d.unignore) quick('公告', { 唯一编号: d.unignore, 收录状态: '待确认' }, '已放回');
  else if (d.checked) quick(tableOf(d.checked), { 唯一编号: d.checked, 最后核验日: iso(now()), ...(rec('存量义务', d.checked)?.下一核查日 && daysTo(rec('存量义务', d.checked).下一核查日) < 0 ? { 下一核查日: iso(now() + (+SET.核验过期天数 || 30) * DAY) } : {}) }, '核验日期已更新');
  else if (d.answer) { const a = $(d.answer).querySelector('.ans'); a.hidden = !a.hidden; b.textContent = a.hidden ? '看答案' : '收起答案'; }
  else if (d.quiz) quick('自测题', { 唯一编号: d.quiz, 掌握情况: d.v }, '已记下');
  else if (d.revert) revert(d.revert);
  else if (d.back) { try { await api('trash', { 表: tableOf(d.back), 编号: d.back, 恢复: true }); await refresh(); say('已拿回来'); } catch (x) { fail(x); } }
  else if (d.restore) { if (await ask('恢复到这一份备份？现在的数据会先自动备份一份。', '恢复')) { try { await api('restore', { 文件: d.restore }); await refresh(); say('已恢复'); } catch (x) { fail(x); } } }
  else if (d.act) { const t = b.textContent; b.disabled = true; try { await ACT[d.act](b); } catch (x) { fail(x); } if (b.isConnected) { b.disabled = false; if (d.act === 'fetch') b.textContent = t; } }
});
const showTip = e => {
  const t = e.target.closest?.('[data-tip]'); if (!t) { tip.hidden = true; return; }
  tip.innerHTML = `<b>${esc(t.dataset.tip)}</b>${esc(t.dataset.tip2)}`; tip.hidden = false;
  const r = t.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = Math.min(Math.max(r.left + r.width / 2 - w / 2, 8), innerWidth - w - 8) + 'px';
  tip.style.top = (r.top - h - 10 > 8 ? r.top - h - 10 : r.bottom + 10) + 'px';
};
main.addEventListener('mouseover', showTip); main.addEventListener('focusin', showTip); main.addEventListener('mouseleave', () => { tip.hidden = true; });
addEventListener('hashchange', () => { if (D.公告) show(location.hash === '#search'); });

load().then(() => {
  show(false);
  if (READONLY) return;
  // 启动后后台会拉一次公告，过一会儿刷新一下；之后每 5 分钟看一眼有没有新的
  const poll = async () => { if (drawer.open || $('ask').open || document.hidden || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return; const n = pending().length, s = SET.拉取状态; await load().catch(() => {}); if (SET.拉取状态 !== s || pending().length !== n) draw(); };
  setTimeout(poll, 9000); setInterval(poll, 5 * 60000);
}).catch(e => { main.innerHTML = `<p class="bad">${esc(e.message)}</p>`; });
