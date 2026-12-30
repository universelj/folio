'use strict';
// readonly.js：只读网页用。代替 edit.js、extract.js 和 settings.js，没有后台，数据来自 data 文件夹里的 JSON。

READONLY = true;
document.body.classList.add('ro');
const LABEL = {}, ACT = {}, drawer = $('drawer');
const blankPage = () => '';
const settings = blankPage, setSource = blankPage, setAI = blankPage, setIO = blankPage, setTrash = blankPage, setLog = blankPage, logPage = blankPage, logSum = blankPage, logFiles = blankPage, logTrash = blankPage, ledger = blankPage, mine = blankPage;
const quick = async () => {}, revert = quick, previewImport = quick, editDrawer = quick, addTodo = quick, pickAll = quick, shut = () => drawer.close(), tryShut = shut;

const file = async f => { const r = await fetch(`data/${f}.json`, { cache: 'no-cache' }); if (!r.ok) throw Error('数据没有读到，请刷新再试'); return r.json(); };
api = async path => {
  if (path === 'quotes') return file('quotes');
  if (path !== 'data') throw Error('这是只读网页');
  const m = await file('meta'), 表 = {}, some = f => file(f).catch(() => null);
  await Promise.all(Object.keys(SCHEMA.表).map(async t => { 表[t] = m.文件[t] ? await file(m.文件[t]) : []; }));
  // 每天自动收录的新公告单独放一个文件；电脑版核对过的以电脑版为准
  const [add, watch, news] = await Promise.all([some('new'), some('watch'), some('news')]), has = new Set(表.公告.map(a => a.原文链接));
  表.公告.push(...(add || []).filter(a => !has.has(a.原文链接)));
  $('foot').textContent = m.声明; NAME = m.名称; for (const g of ['仅本机', '系统']) { const i = NAV.findIndex(x => x[0] === g); if (i >= 0) NAV.splice(i, 1).forEach(([, l]) => l.forEach(([h]) => Object.keys(VIEW).forEach(v => { if (v === h || v.startsWith(h + '-')) delete VIEW[v]; }))); }
  return { 表, 设置: m.设置, 备份: [], 监测: watch || {}, 动态: news || {}, 数据截至: m.数据截至, 快照: m.快照 };
};
const openDrawer = view1;
drawer.addEventListener('click', e => { const o = e.target.closest('[data-open]'); if (o) { e.preventDefault(); return view1(o.dataset.open, o.dataset.id); } if (e.target === drawer || e.target.closest('[data-close]')) drawer.close(); });
