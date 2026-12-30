'use strict';
// view.js：点标题时，右侧先看这条记录的全部内容。正式版里再点“编辑”才进表单。

const EXTRA = {}; // 有的表在内容下面还要多列一块，例如工作日志的文件
function viewHTML(t, id) {
  const r = rec(t, id), S = SCHEMA.表[t], skip = ['收录状态', '排序', '摘录', '关联记录', '改动', '指纹', '要点', '内容', S.标题字段];
  const show = (k, f) => {
    const v = r[k]; if (!v || !v.length || skip.includes(k)) return '';
    if (f.型 === '网址' || k === '补充来源') return lines(v).map(u => out(u, esc(u.length > 70 ? u.slice(0, 67) + '…' : u))).join('<br>');
    if (f.型 === '关联') return [].concat(v).map(i => rec(f.表, i) ? `<a class="src" href="#${esc(i)}" data-close>${esc(nameOf(f.表, rec(f.表, i)))}</a>` : '').filter(Boolean).join('<br>');
    if (Array.isArray(v)) return v.map(x => x.链接 ? out(x.链接, esc(x.名称)) : esc(x)).join('<br>');
    return k === '资料' ? v.split(/[；;、\s]+/).filter(Boolean).map(refLink).join('<br>') : esc(v);
  };
  const next = t === '公告' ? D.公告.filter(a => (a.前序公告 || []).includes(id)) : [];
  const day = { 日历节点: r.节点日期, 存量义务: r.到期日 }[t], has = day !== undefined && D.待办.some(w => (w.关联记录 || '').startsWith(id + '|') && ['未开始', '进行中'].includes(w.状态));
  return `<header><h2 id="dtitle">${esc(nameOf(t, r))}</h2><button class="link" data-close>关闭</button></header><div class="body">${r.自动收录 ? `<p class="quiet" style="margin-bottom:14px">${esc(r.自动收录)} 自动收录，编号、类别和效力还没有对照原文核对。</p>` : ''}<dl class="facts view">${Object.entries(S.字段).map(([k, f]) => { const h = show(k, f); return h ? `<div><dt>${k}</dt><dd>${h}</dd></div>` : ''; }).join('')}${next.length ? `<div><dt>后续公告</dt><dd>${next.map(a => `<a class="src" href="#${a.唯一编号}" data-close>${esc(`${a.公告编号} ${short(a.标题)}`)}</a>`).join('<br>')}</dd></div>` : ''}</dl>${EXTRA[t]?.(r, t) || ''}<div id="past"></div></div>
  <footer class="edit"><button class="primary" data-edit="${t}" data-id="${esc(id)}">编辑</button>${day === undefined ? '' : has ? '<span class="quiet">已经在待办里</span>' : `<button data-todo="${esc(id)}">加入待办</button>`}</footer>`;
}
function view1(t, id) {
  if (!rec(t, id)) return;
  drawer.innerHTML = viewHTML(t, id); if (!drawer.open) drawer.showModal(); drawer.querySelector('.body').scrollTop = 0;
}
