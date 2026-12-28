'use strict';
// readonly.js：只读网页用。代替 edit.js 和 settings.js，没有后台，数据来自 data 文件夹里的 JSON。

READONLY = true;
document.body.classList.add('ro');
const LABEL = {}, ACT = {}, drawer = $('drawer');
const blankPage = () => '';
const settings = blankPage, setSource = blankPage, setAI = blankPage, setIO = blankPage, setTrash = blankPage, setLog = blankPage;
const quick = async () => {}, revert = quick, previewImport = quick;

api = async path => {
  if (path !== 'data') throw Error('这是只读网页');
  const get = async f => (await fetch(`data/${f}.json`, { cache: 'no-cache' })).json(), m = await get('meta'), 表 = {};
  await Promise.all(Object.keys(SCHEMA.表).map(async t => { 表[t] = m.文件[t] ? await get(m.文件[t]) : []; }));
  document.querySelector('.brand').innerHTML = m.名称.startsWith('东阳光') ? `<b>东阳光</b><span>${esc(m.名称.slice(3))}</span>` : `<b>${esc(m.名称)}</b>`;
  $('asof').innerHTML = [`数据截至 ${m.数据截至}`, m.提示].filter(Boolean).map(esc).join('<br>'); $('foot').textContent = m.声明;
  NAME = m.名称; NAV.splice(NAV.findIndex(x => x && x[0] === 'settings') - 1, 2);
  return { 表, 设置: m.设置, 备份: [] };
};

// 点标题时，右侧打开这条记录的全部内容
function openDrawer(t, id) {
  const r = rec(t, id); if (!r) return;
  const show = (k, f) => {
    const v = r[k]; if (!v || !v.length || ['收录状态', '排序'].includes(k)) return '';
    if (f.型 === '网址' || k === '补充来源') return lines(v).map(u => out(u, esc(u))).join('<br>');
    if (f.型 === '关联') return [].concat(v).map(i => rec(f.表, i) ? `<a class="src" href="#${esc(i)}" data-close>${esc(nameOf(f.表, rec(f.表, i)))}</a>` : '').filter(Boolean).join('<br>');
    if (Array.isArray(v)) return v.map(x => x.链接 ? out(x.链接, esc(x.名称)) : esc(x)).join('<br>');
    return k === '资料' ? v.split(/[；;、\s]+/).filter(Boolean).map(refLink).join('<br>') : esc(v);
  };
  const next = t === '公告' ? D.公告.filter(a => (a.前序公告 || []).includes(id)) : [];
  drawer.innerHTML = `<header><h2 id="dtitle">${esc(nameOf(t, r))}</h2><button class="link" data-close>关闭</button></header><div class="body"><dl class="facts view">${Object.entries(SCHEMA.表[t].字段).filter(([k]) => k !== SCHEMA.表[t].标题字段).map(([k, f]) => { const h = show(k, f); return h ? `<div><dt>${k}</dt><dd>${h}</dd></div>` : ''; }).join('')}${next.length ? `<div><dt>后续公告</dt><dd>${next.map(a => `<a class="src" href="#${a.唯一编号}" data-close>${esc(`${a.公告编号} ${short(a.标题)}`)}</a>`).join('<br>')}</dd></div>` : ''}</dl></div>`;
  drawer.showModal(); drawer.querySelector('.body').scrollTop = 0;
}
drawer.addEventListener('click', e => { if (e.target === drawer || e.target.closest('[data-close]')) drawer.close(); });
