'use strict';
// core.js：读取数据、和后台通信、各页面共用的小工具。

let D = {}, SET = {}, INFO = {}, SCHEMA = {}, READONLY = false;
const $ = id => document.getElementById(id);
const main = $('main'), q = $('q'), tip = $('tip');

/* ---------- 和后台通信 ---------- */
async function api(path, data) {
  let r;
  try {
    r = await fetch('/api/' + path, data === undefined ? {} : { method: 'POST', headers: { 'X-Workbench': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  } catch { throw Error('工作台已经退出，请重新双击打开'); }
  const j = await r.json().catch(() => ({ 错误: '工作台没有正常回应，请重新打开' }));
  if (!r.ok) throw Error(j.错误 || '没有成功');
  return j;
}
async function load() {
  if (!SCHEMA.表) SCHEMA = await (await fetch('schema.json', { cache: 'no-cache' })).json();
  const j = await api('data');
  D = j.表; SET = j.设置; INFO = j; await loadQuotes();
  D.公告.sort((a, b) => b.公告披露日.localeCompare(a.公告披露日) || b.唯一编号.localeCompare(a.唯一编号));
  D.日历节点.sort((a, b) => dated(a.节点日期).localeCompare(dated(b.节点日期)));
  D.时间线.sort((a, b) => a.日期.localeCompare(b.日期));
  D.历史沿革.sort((a, b) => a.日期.localeCompare(b.日期));
  D.文档.sort((a, b) => a.排序 - b.排序);
  D.合规指引.sort((a, b) => a.排序 - b.排序);
}
const dated = d => /^\d{4}-/.test(d) ? d : '9999';

/* ---------- 文字 ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const br = s => esc(s).replace(/\n/g, '<br>');
const split = s => s.trim().toLowerCase().split(/\s+/).filter(Boolean);
const hl = (s, ws) => {
  if (!ws?.length) return esc(s);
  const re = new RegExp('(' + ws.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi');
  return String(s ?? '').split(re).map((p, i) => i % 2 ? `<mark>${esc(p)}</mark>` : esc(p)).join('');
};
const out = (url, html, cls = 'src') => /^https?:\/\//.test(url) ? `<a class="${cls}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${html}</a>` : html;
const src = (r, text) => r.原文链接 ? out(r.原文链接, esc(text || r.来源 || '原文')) : `<span class="dim">${esc(r.来源 || '')}</span>`;
const lines = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);
const uniq = a => [...new Set(a)].filter(Boolean);
const short = t => t.replace(/^东阳光(：|:)?/, '');
const state = s => `<span class="state ${['推进中', '进行中', '履行中', '已恢复'].includes(s) ? 'go' : ['中止', '已终止'].includes(s) ? 'stop' : ['已完成', '已取消', '已履行', '已解除'].includes(s) ? 'off' : ''}">${esc(s)}</span>`;
const trust = r => r.核验程度 && r.核验程度 !== '已看原文' ? `<span class="sub">${esc(r.核验程度)}</span>` : '';
const open = (t, id, html) => `<a class="open" href="#${esc(id)}" data-open="${t}" data-id="${esc(id)}">${html}</a>`;
const tipAttr = (h, t) => `data-tip="${esc(h)}" data-tip2="${esc(t)}"`;
const money = n => { n = +n; return Math.abs(n) >= 1e8 ? (n / 1e8).toLocaleString('zh-CN', { maximumFractionDigits: 2 }) + ' 亿元' : (n / 1e4).toLocaleString('zh-CN', { maximumFractionDigits: 2 }) + ' 万元'; };

/* ---------- 日期 ---------- */
const DAY = 864e5, utc = s => Date.UTC(+s.slice(0, 4), s.slice(5, 7) - 1, +s.slice(8, 10));
const now = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); };
const iso = t => new Date(t).toISOString().slice(0, 10);
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s);
const week = s => '周' + '日一二三四五六'[new Date(utc(s)).getUTCDay()];
const md = s => `${+s.slice(5, 7)} 月 ${+s.slice(8, 10)} 日`;
const daysTo = s => Math.round((utc(s) - now()) / DAY);
const left = s => { const n = daysTo(s); return n === 0 ? '今天' : n === 1 ? '明天' : n < 0 ? `过了 ${-n} 天` : `还有 ${n} 天`; };

/* ---------- 数据里的共同判断 ---------- */
const rec = (t, id) => (D[t] || []).find(r => r.唯一编号 === id);
const tableOf = id => Object.keys(SCHEMA.表).find(t => id.startsWith(SCHEMA.表[t].前缀 + '-'));
const nameOf = (t, r) => r ? r[SCHEMA.表[t].标题字段] : '';
const live = m => !['已完成', '已终止'].includes(m.状态);
const pending = () => D.公告.filter(a => a.收录状态 === '待确认');
const kept = () => D.公告.filter(a => a.收录状态 === '已确认');
// 在途的记录，太久没有核验就提醒
function stale() {
  const max = +SET.核验过期天数 || 30, old = r => isDate(r.最后核验日) && -daysTo(r.最后核验日) > max;
  return [
    ...D.重大事项.filter(m => live(m) && old(m)).map(r => ['重大事项', r]),
    ...D.存量义务.filter(o => ['履行中', '待核实'].includes(o.状态) && (old(o) || isDate(o.下一核查日) && daysTo(o.下一核查日) < 0)).map(r => ['存量义务', r]),
    ...D.日历节点.filter(c => ['未开始', '进行中'].includes(c.状态) && (old(c) || isDate(c.节点日期) && daysTo(c.节点日期) < 0)).map(r => ['日历节点', r])
  ];
}
// 预约的年报披露日到了，而基数还是更早的年度，先提醒去看年报
const baseDue = () => D.日历节点.some(c => c.日期性质 === '公司预约' && /(\d{4}) ?年年度报告/.test(c.标题) && isDate(c.节点日期) && daysTo(c.节点日期) <= 0 && D.参考基数.some(b => b.报告期.slice(0, 4) < c.标题.match(/(\d{4}) ?年年度报告/)[1]));
// 新年报出来以后，参考金额的基数就不能再用
const baseExpired = () => isDate(SET.基数过期日) && daysTo(SET.基数过期日) < 0 || !!SET.基数过期标题 && D.公告.some(a => a.收录状态 !== '已忽略' && a.标题.replace(/\s/g, '').includes(SET.基数过期标题) && !/摘要|更正|预约/.test(a.标题));

/* ---------- 提示 ---------- */
let sayTimer;
function say(t) { $('say').textContent = t; $('say').hidden = false; clearTimeout(sayTimer); sayTimer = setTimeout(() => { $('say').hidden = true; }, 3200); }
function ask(text, yes = '确定', danger = false) {
  const d = $('ask'); d.querySelector('p').textContent = text;
  const b = d.querySelector('[value=yes]'); b.textContent = yes; b.className = danger ? 'danger' : 'primary';
  d.showModal();
  return new Promise(ok => { d.querySelectorAll('button').forEach(x => x.onclick = () => { d.close(); ok(x.value === 'yes'); }); d.oncancel = () => ok(false); });
}
const fail = e => say(e.message);

/* ---------- 把 Markdown 显示成网页（只支持常用写法，所有文字先转义） ---------- */
function markdown(text) {
  const inline = s => esc(s)
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '$1');
  const L = String(text || '').replace(/\r/g, '').split('\n'), o = [];
  const cells = l => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|'));
  for (let i = 0; i < L.length; i++) {
    const l = L[i];
    let m;
    if (!l.trim()) continue;
    if ((m = l.match(/^(#{1,6})\s+(.*)/))) { const n = Math.min(m[1].length, 4); o.push(`<h${n}>${inline(m[2])}</h${n}>`); continue; }
    if (/^\s*([-*_])\1{2,}\s*$/.test(l)) { o.push('<hr>'); continue; }
    if (l.trim().startsWith('|') && /^[\s|:-]+$/.test(L[i + 1] || '')) {
      const h = cells(l), rows = []; i += 2;
      while (i < L.length && L[i].trim().startsWith('|')) rows.push(cells(L[i++])); i--;
      o.push(`<div class="wide"><table><thead><tr>${h.map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${h.map((_, k) => `<td>${inline(r[k] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`); continue;
    }
    if (/^\s*>/.test(l)) { const b = []; while (i < L.length && /^\s*>/.test(L[i])) b.push(inline(L[i++].replace(/^\s*>\s?/, ''))); i--; o.push(`<blockquote>${b.join('<br>')}</blockquote>`); continue; }
    if ((m = l.match(/^\s*([-*+]|\d+[.、)])\s+/))) {
      const num = /\d/.test(m[1]), b = [], re = num ? /^\s*\d+[.、)]\s+/ : /^\s*[-*+]\s+/;
      while (i < L.length && L[i].trim() && (re.test(L[i]) || /^\s{2,}\S/.test(L[i]))) { if (re.test(L[i])) b.push(inline(L[i].replace(re, ''))); else b[b.length - 1] += '<br>' + inline(L[i].trim().replace(/^[-*+]\s+/, '')); i++; } i--;
      o.push(`<${num ? 'ol' : 'ul'}>${b.map(x => `<li>${x}</li>`).join('')}</${num ? 'ol' : 'ul'}>`); continue;
    }
    const p = [l]; while (i + 1 < L.length && L[i + 1].trim() && !/^(#|\s*[-*+]\s|\s*\d+[.、)]\s|\s*>|\s*\|)/.test(L[i + 1])) p.push(L[++i]);
    o.push(`<p>${p.map(inline).join('<br>')}</p>`);
  }
  return o.join('');
}
