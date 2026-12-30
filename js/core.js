'use strict';
// core.js：读取数据、和后台通信、各页面共用的小工具。

let D = {}, SET = {}, INFO = {}, SCHEMA = {}, NEWS = {}, READONLY = false;
const AFTER = []; // 换页以后还要做的事，由各文件自己加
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
  D = { ...Object.fromEntries(Object.entries(D).filter(([t]) => !(t in j.表))), ...j.表 }; SET = j.设置; // 只在本机的那几张表另外取，取回来之前先留着旧的
  INFO = { ...j, 任务: INFO.任务 }; await loadQuotes();
  try { NEWS = j.动态 || JSON.parse(SET.动态 || '{}'); } catch { NEWS = {}; }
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

/* ---------- 图标：同一粗细的线条，都画在 20 乘 20 的格子里 ---------- */
const ICON = {
  home: 'M3.500 9 10 3.500 16.500 9v7a.8.8 0 0 1-.8.8H4.300a.8.8 0 0 1-.8-.8zM8 13.500h4', chart: 'M3.500 3.500v13h13M6.500 12.500l3-3.500 2.500 2 4-5', doc: 'M5 3h6.500L15 6.500V17H5zM11.500 3v3.500H15M7.500 10.500h5M7.500 13.500h5',
  flag: 'M5 17.500V3M5 4h9.500l-2 3.500 2 3.500H5', cal: 'M3.500 5h13v11.500h-13zM3.500 8.500h13M7 3v3.500M13 3v3.500', duty: 'M6 4.500H4.500V17h11V4.500H14M7 3h6v3H7zM7.500 11.500l2 2 3.500-4', todo: 'M3.500 3.500h13v13h-13zM7 10l2.200 2.200L13.500 8',
  glance: 'M3.500 4h13v5h-13zM3.500 12h5.500v4.500H3.500zM12 12h4.500M12 16.500h4.500', past: 'M10 3.500a6.500 6.500 0 1 1-6.200 4.500M3.500 4v4h4M10 6.500V10l2.500 1.800', gov: 'M7.500 9a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM3 16.500c0-2.800 1.800-4.500 4.500-4.500s4.500 1.700 4.500 4.500M13 4.300a2.500 2.500 0 0 1 0 4.500M14.500 12.300c1.600.6 2.500 2 2.500 4.200',
  fin: 'M4 16.500V10M8 16.500V4.500M12 16.500V8M16 16.500v-4', bond: 'M4.500 3h11v14l-2.200-1.500L11.200 17 10 15.800 8.800 17l-2.100-1.500L4.500 17zM7.500 7h5M7.500 10.500h5', core: 'M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM8 8a2 2 0 1 1 2.800 1.900c-.5.300-.8.700-.8 1.300M10 13.800v.1',
  ent: 'M7.500 3.500h5v4h-5zM3 12.500h5v4H3zM12 12.500h5v4h-5zM10 7.500V10M5.500 12.500V10h9v2.500', book: 'M10 5.500C8.500 4.300 6.300 4 3.500 4v11.500c2.800 0 5 .3 6.500 1.500 1.500-1.200 3.700-1.500 6.500-1.500V4c-2.800 0-5 .3-6.500 1.500zM10 5.500V17', learn: 'M2.500 7.500 10 4l7.500 3.500L10 11zM5.500 9v4.500c2.500 2 6.500 2 9 0V9M17.500 7.500V12',
  sync: 'M16 8.500A6.300 6.300 0 0 0 4.500 7M4 11.500A6.300 6.300 0 0 0 15.500 13M4.200 3.500V7h3.500M15.800 16.500V13h-3.500', gear: 'M10 12.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM10 3v2M10 15v2M3 10h2M15 10h2M5 5l1.500 1.500M13.500 13.500 15 15M15 5l-1.500 1.500M6.500 13.500 5 15',
  day: 'M3.500 11 5.500 4h9l2 7v5.500h-13zM3.500 11h4l1 2h3l1-2h4', corp: 'M4 17V4.500l7-1.500v14M11 8h5v9M2.500 17h15M6.500 7.500h2M6.500 10.500h2M6.500 13.500h2M13.300 11h.1M13.300 14h.1', ref: 'M4 3.500h3.500v13H4zM7.500 3.500H11v13H7.500zM11.800 4.300l3-.8 3 12.200-3 .8z', sys: 'M3.500 6h7M14.500 6h2M12.500 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM3.500 14h2M9.500 14h7M7.500 16a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  lock: 'M4.500 9h11v7.500h-11zM7 9V6.500a3 3 0 0 1 6 0V9', shield: 'M10 3l6 2v4.500c0 3.700-2.500 6.200-6 7.500-3.500-1.300-6-3.800-6-7.500V5zM7.500 10l1.800 1.800L12.800 8', back: 'M4 7.500h9a3.500 3.500 0 0 1 0 7H7M7 4.500l-3 3 3 3', up: 'M3.500 14.500l4.500-5 3 2.500 5.500-6.500M12.500 5.500h4v4', deal: 'M3.500 6.500h11M11.500 3.500l3 3-3 3M16.500 13.500h-11M8.500 10.500l-3 3 3 3', tag: 'M3.500 3.500h6l7 7-6 6-7-7zM7 7h.1',
  beat: 'M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM10 6v4.200l2.800 1.800', brief: 'M4 3.500h12v13H4zM7 7h6M7 10h6M7 13h3.500', pen: 'M4 16l.8-3.300L13 4.500l2.500 2.500-8.200 8.200zM11.500 6l2.500 2.500', books: 'M4 4h3v12.500H4zM7 4h3v12.500H7zM11 5l2.800-.8 3 11.600-2.800.8z', me: 'M10 9.500a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM4 16.500c0-3 2.500-4.800 6-4.800s6 1.800 6 4.800',
  find: 'M9 14.500a5.500 5.500 0 1 0 0-11 5.500 5.500 0 0 0 0 11zM13 13l3.500 3.500', grid: 'M3.500 3.500h5v13h-5zM11.500 3.500h5v8h-5z', list: 'M3.500 5h13M3.500 10h13M3.500 15h13', line: 'M3 10h14M6 7.500v5M11 7.500v5M15 7.500v5', more: 'M3.500 5.500h13M3.500 10h13M3.500 14.500h13', chev: 'M6.500 8 10 11.500 13.500 8', next: 'M8 6l4 4-4 4', fold: 'M10.500 6 6.500 10l4 4M15 6l-4 4 4 4', rise: 'M10 16V4.500M5.500 9 10 4.500 14.500 9', fall: 'M10 4v11.500M5.500 11l4.500 4.500 4.500-4.500'
};
const ic = n => `<svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="${ICON[n] || ICON.tag}"/></svg>`;
const KIND_IC = { 定期报告: 'doc', 回购: 'back', 回购增持: 'back', 增持: 'up', 重组: 'deal', 债券: 'bond', 授权与协议: 'duty', 授权到期: 'duty', 质押: 'lock', 担保授权: 'shield', 担保: 'shield', 公开承诺: 'flag', 关联交易预计: 'ent', 子公司引资: 'corp', 重大合同: 'doc', 公司治理: 'gov', 募集资金: 'fin' };
// 记住界面上的选择（左侧栏收起、看板还是列表），存在这台电脑的浏览器里
const keep = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('wb-' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('wb-' + k, JSON.stringify(v)); } catch { /* 浏览器不让存，就只在这次有效 */ } } };

/* ---------- 卡片和分栏看板 ---------- */
const pill = (t, c = '') => t ? `<span class="pill ${c}">${esc(t)}</span>` : '';
const stateTone = s => ['推进中', '进行中', '已恢复'].includes(s) ? 'go' : ['中止', '已终止'].includes(s) ? 'stop' : '';
const card = o => `<a class="card${o.off ? ' off' : ''}" href="#${esc(o.id)}"${o.t ? ` data-open="${o.t}" data-id="${esc(o.id)}"` : ''}><span class="top"><span>${ic(o.icon)}${esc(o.kind)}</span>${o.pill || ''}</span><span class="nm">${esc(o.name)}</span>${o.big ? `<span class="big">${o.big}</span>` : ''}${o.text ? `<span class="tx">${esc(o.text)}</span>` : ''}<span class="ft"><span>${ic('cal')}${o.date}</span><span>${o.foot || ''}</span></span></a>`;
const opened = {}; // 哪几栏已经展开看全部
const col = o => { const n = o.max || 6, all = opened[o.key] || o.list.length <= n + 1; return `<section class="col"><${o.href ? `a href="${o.href}"` : 'div'} class="ch" data-col="${o.key}">${ic(o.icon)}<span>${esc(o.name)}</span><b>${o.n ?? o.list.length}</b>${o.href ? ic('next') : ''}</${o.href ? 'a' : 'div'}>${(all ? o.list : o.list.slice(0, n)).join('') || `<p class="none">${o.none || '没有'}</p>`}${all || o.href ? '' : `<button class="rest" data-rest="${o.key}">再看 ${o.list.length - n} 项</button>`}</section>`; };
const cols = l => `<div class="cols" tabindex="0" role="group" aria-label="分栏看板">${l.join('')}</div>`;
const inDays = s => { const n = daysTo(s); return n === 0 ? '今天' : n < 0 ? `过了 <b>${-n}</b> 天` : `<b>${n}</b> 天后`; };
const day = s => isDate(s) ? `${s.slice(0, 4) === iso(now()).slice(0, 4) ? '' : s.slice(0, 4) + ' 年 '}${md(s)}` : esc(s);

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
// 要人看一眼的在途记录：日期过了还没办完，或者公告好几天没更新成功、记录又很久没核过。
// 公告更新正常时，有新进展会自动改，没有新公告就是没有变化，不用一条条重核
function stale() {
  let fresh = false; try { fresh = -daysTo(JSON.parse(SET.拉取状态).上次成功.slice(0, 10)) <= 7; } catch { /* 还没更新过 */ }
  const max = +SET.核验过期天数 || 30, old = r => !fresh && isDate(r.最后核验日) && -daysTo(r.最后核验日) > max;
  return [
    ...D.重大事项.filter(m => live(m) && old(m)).map(r => ['重大事项', r]),
    ...D.存量义务.filter(o => ['履行中', '待核实'].includes(o.状态) && (old(o) || isDate(o.到期日) && daysTo(o.到期日) < 0 || !fresh && isDate(o.下一核查日) && daysTo(o.下一核查日) < 0)).map(r => ['存量义务', r]),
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
function ask(text, yes = '确定', danger = false, no = '取消') {
  const d = $('ask'); d.querySelector('p').textContent = text;
  d.querySelector('[value=no]').textContent = no; const b = d.querySelector('[value=yes]'); b.textContent = yes; b.className = danger ? 'danger' : 'primary';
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
