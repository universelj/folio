'use strict';
// rhythm.js：工作节奏。每日、每周、每月、每季、每年和事件触发的清单，到时候自动出现。
// 清单本身是公开内容；勾没勾只存在电脑版的工作日志里，公开网页上没有勾选框。

/* ---------- 交易日和周期 ---------- */
const offDays = () => new Set((SET.休市日 || '').split(/[、，,\s]+/));
const isTrade = d => { const w = new Date(utc(d)).getUTCDay(); return w > 0 && w < 6 && !offDays().has(d); };
const addDay = (d, n) => iso(utc(d) + n * DAY);
const stepTrade = (d, n) => { do d = addDay(d, n); while (!isTrade(d)); return d; };
const monday = d => addDay(d, -((new Date(utc(d)).getUTCDay() + 6) % 7));
const monthEnd = m => iso(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0));
const addMonth = (m, n) => iso(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1)).slice(0, 7);
const quarter = d => Math.ceil(+d.slice(5, 7) / 3), pad2 = n => String(n).padStart(2, '0');
const nthTrade = (m, n) => { let d = addDay(m + '-01', -1); while (n--) d = stepTrade(d, 1); return d; };

// 某条清单在 d 这一天属于哪个周期：什么时候出现、最晚哪天、用什么记号存勾选
function turn(r, d) {
  const m = d.slice(0, 7), y = d.slice(0, 4), q = quarter(d), lim = r.期限;
  if (r.周期 === '每日') return isTrade(d) && { key: d, from: d, due: d };
  if (r.周期 === '每周') { const a = monday(d), n = '一二三四五六日'.indexOf((lim || r.时段).slice(-1)), s = '一二三四五六日'.indexOf(r.时段.slice(-1)); return { key: '周' + a, from: addDay(a, Math.max(s, 0)), due: addDay(a, n < 0 ? 4 : n) }; }
  if (r.周期 === '每月') { const s = +(r.时段.match(/\d+/) || [1])[0], n = lim.match(/^(\d+)个交易日/); return { key: m, from: `${m}-${pad2(s)}`, due: n ? nthTrade(m, +n[1]) : /^\d+$/.test(lim) ? `${m}-${pad2(lim)}` : monthEnd(m) }; }
  if (r.周期 === '每季') { const last = `${y}-${pad2(q * 3)}`, first = `${y}-${pad2(q * 3 - 2)}`; return lim === '1个月' ? (q === 2 || q === 4) && { key: `${y}季${q}`, from: first + '-01', due: monthEnd(first) } : { key: `${y}季${q}`, from: last + '-16', due: monthEnd(last) }; }
  if (r.周期 === '每年') { const k = `${y}-${pad2(parseInt(r.时段) || 1)}`; return { key: '年' + k, from: k + '-01', due: monthEnd(k) }; }
  return null;
}
const beats = () => D.节奏.filter(r => r.启用 !== '否').sort((a, b) => a.顺序 - b.顺序);
const ticked = (id, key) => (D.勾选 || []).find(x => x.清单 === id && x.周期键 === key);
// 到 d 这一天该出现的事：已经到了出现日、还在本周期里。年度的只在当月出现。
// 开始用工作台以前就过了期限的不补；公开网页没有勾选，过了期限的也不列
const onDay = d => beats().map(r => ({ r, t: turn(r, d) })).filter(({ r, t }) => t && t.from <= d && (r.周期 !== '每年' || t.due.slice(0, 7) === d.slice(0, 7)) && (t.due >= (READONLY ? d : SET.开始使用日 || '') || ticked(r.唯一编号, t.key)));

/* ---------- 一条清单 ---------- */
const goTo = p => { if (!p) return ''; const [h, k] = p.split(':'); return h === 'brief' ? `#brief?k=${encodeURIComponent(k)}` : h === 'log' ? (READONLY ? '' : `#log${k ? `?book=${encodeURIComponent(k)}` : ''}`) : h === 'ledger' && READONLY ? '' : '#' + h; };
const PAGE_NAME = { brief: '信息简报', quote: '股价行情', log: '工作日志', todos: '待办', announcements: '公告', duties: '存量义务', calendar: '节点日历', ledger: '台账', matters: '重大事项', laws: '法规目录', amounts: '参考金额', news: '监管动态', guides: '合规场景', finance: '财务' };
function beat({ r, t }, d, showDue = true) {
  const x = t && ticked(r.唯一编号, t.key), late = t && !x && t.due < iso(now()) && t.due < d, h = goTo(r.相关页面), id = `k-${r.唯一编号}`;
  const box = READONLY || !t ? '' : `<input type="checkbox" id="${id}" data-tick="${r.唯一编号}" data-key="${esc(t.key)}"${x ? ' checked' : ''}>`;
  const when = !t || !showDue || r.周期 === '每日' ? (r.周期 === '每日' && /:/.test(r.期限) ? `${r.期限} 前` : '') : `${md(t.due)}前`;
  return `<li class="${x ? 'done' : ''}">${box}<div><${box ? `label for="${id}"` : 'b'} class="t">${esc(r.动作)}</${box ? 'label' : 'b'}>${when ? `<em class="${late ? 'bad' : ''}">${when}</em>` : ''}<p>${esc(r.具体做什么)}</p><p class="lk">${r.依据 ? open('节奏', r.唯一编号, esc(r.依据)) : ''}${h ? `<a class="src" href="${h}">去${PAGE_NAME[r.相关页面.split(':')[0]]}</a>` : ''}${READONLY ? '' : `<button class="link" data-note="${r.唯一编号}">记一笔</button>`}</p></div></li>`;
}
const beatCol = (key, icon, name, list, d, note = '') => list.length ? `<section class="col"><div class="ch">${ic(icon)}<span>${esc(name)}</span><b>${list.filter(x => x.t && ticked(x.r.唯一编号, x.t.key)).length ? `${list.filter(x => ticked(x.r.唯一编号, x.t.key)).length} / ${list.length}` : list.length}</b></div>${note}<ul class="chk">${list.map(x => beat(x, d)).join('')}</ul></section>` : '';
const groupBy = (l, f) => uniq(l.map(f)).map(k => [k, l.filter(x => f(x) === k)]);

/* ---------- 现在能提交什么公告 ---------- */
const SLOT_URL = 'https://www.sse.com.cn/lawandrules/guide2025/stock/zbxxpljg/ssgszljg/c/c_20251107_10816811.shtml';
function slotNow() {
  const n = new Date(), d = iso(now()), t = n.getHours() * 60 + n.getMinutes(), at = (h, m = 0) => h * 60 + m, L = [];
  if (isTrade(d)) {
    if (t >= at(7, 30) && t < at(8, 30)) L.push('早间披露：停复牌、澄清、签订合同等几类，8:30 截止');
    if (t >= at(7, 30) && t < at(12, 30)) L.push('午间披露：停复牌、澄清，12:30 截止');
    if (t >= at(7, 30) && t < at(17)) L.push('盘后披露：非直通到 17:00，直通到 19:00'); else if (t >= at(17) && t < at(19)) L.push('盘后披露：只剩直通，19:00 截止');
  } else if (isTrade(addDay(d, 1))) { if (t < at(13)) L.push('今天 13:00 至 17:00 可以交直通公告'); else if (t < at(17)) L.push('直通公告，17:00 截止'); }
  return L.length ? '现在可以提交：' + L.join('；') : isTrade(d) ? '现在不在提交时段，下一个时段从下个交易日 7:30 开始' : `今天休市，不收公告。下一个交易日是 ${md(stepTrade(d, 1))}，休市最后一天 13:00 至 17:00 可以交直通公告`;
}
const slots = () => `<div class="wide"><table class="cards"><thead><tr><th style="width:18%">什么时候披露</th><th style="width:16%">哪种公告</th><th style="width:16%">提交时间</th><th>能交什么</th><th style="width:24%">注意</th></tr></thead><tbody>${[
  ['交易日盘后', '直通', '7:30 至 19:00', '全部公告类别', '提交并发布后再确认一次，才算提交完'],
  ['交易日盘后', '非直通', '7:30 至 17:00', '全部公告类别', '15:00 以后开始审，审过了还要自己确认发布'],
  ['交易日早间', '两种都行', '7:30 至 8:30', '停复牌提示、澄清与说明、签订合同、境外发行产生的其他融资产品公告', '非直通的，8:40 前确认发布'],
  ['交易日午间', '两种都行', '7:30 至 12:30', '停复牌提示、澄清与说明', '非直通的，12:40 前确认发布'],
  ['非交易日', '只有直通', '13:00 至 17:00', '直通类别的公告', '只在单独一天休市，或者连续休市的最后一天']
].map(r => `<tr>${r.map((c, i) => `<td${i && i < 3 ? ' class="m num"' : ''}>${i ? c : `<b>${c}</b>`}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
  <p class="quiet" style="margin-top:14px">同一次申请里只要有一份不能直通，整批都不能直通。依据是上交所业务办理指南第一号（2025 年 4 月修订），${out(SLOT_URL, '看原文')}。</p>`;

/* ---------- 页面 ---------- */
const rTabs = on => `<div class="tabs">${['今天', '本周', '本月', '本季', '全年', '事件触发', '提交时段'].map(t => `<a href="#rhythm?t=${encodeURIComponent(t)}"${t === on ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</div>`;
const bar100 = (n, all) => `<span class="meter"><i style="width:${all ? n / all * 100 : 0}%"></i></span>`;
const TAB_OF = { 每日: '今天', 每周: '本周', 每月: '本月', 每季: '本季', 每年: '全年', 事件: '事件触发' };
function rhythm(id) {
  const f = F('rh'), t = f.t || TAB_OF[rec('节奏', id)?.周期] || '今天', d = isDate(f.d) ? f.d : iso(now()), all = onDay(d);
  const nav = (a, b, label) => `<div class="step"><a href="#rhythm?t=${encodeURIComponent(t)}&d=${a}" aria-label="前一个">${ic('next')}</a><b>${label}</b><a href="#rhythm?t=${encodeURIComponent(t)}&d=${b}" aria-label="后一个">${ic('next')}</a>${d === iso(now()) ? '' : `<a class="src" href="#rhythm?t=${encodeURIComponent(t)}">回到今天</a>`}</div>`;
  const prog = l => { const l2 = l.filter(x => x.t), n = l2.filter(x => ticked(x.r.唯一编号, x.t.key)).length; return READONLY ? '' : `<div class="prog">${bar100(n, l2.length)}<span>${l2.length} 件，做完 ${n} 件</span></div>`; };
  if (t === '提交时段') return rTabs(t) + `<p class="now">${slotNow()}</p>` + slots();
  if (t === '事件触发') return rTabs(t) + `<p class="quiet" style="margin-bottom:16px">不看日历，出了事就照着做。${READONLY ? '' : '点“记一次”，会把这几步放进一条新的工作日志。'}</p>` + cols(groupBy(beats().filter(r => r.周期 === '事件'), r => r.时段).map(([k, l]) => beatCol('e' + k, 'flag', k, l.map(r => ({ r })), d, READONLY ? '' : `<button class="rest" data-case="${esc(k)}">记一次</button>`)));
  if (t === '全年') return rTabs(t) + yearView(f);
  if (t === '今天') {
    const day_ = all.filter(x => x.r.周期 === '每日'), rest = all.filter(x => x.r.周期 !== '每日'), due = soonList(d, 7);
    return rTabs(t) + `<div class="lead2">${nav(addDay(d, -1), addDay(d, 1), `${md(d)} ${week(d)}`)}${prog(all)}</div>${d === iso(now()) ? `<p class="now">${slotNow()}　<a class="src" href="#rhythm?t=${encodeURIComponent('提交时段')}">全部时段</a></p>` : ''}
    ${day_.length ? cols(groupBy(day_, x => x.r.时段).map(([k, l]) => beatCol('d' + k, { 开盘前: 'book', 盘中: 'chart', 盘后: 'doc', 收尾: 'duty' }[k] || 'cal', k, l, d))) : `<p class="quiet">${md(d)}休市，没有每日的事。</p>`}
    <section class="duo"><div><div class="sec"><h2>到了时候的</h2></div>${rest.length ? groupBy(rest, x => x.r.周期).map(([k, l]) => `<h3 class="mini-h">${{ 每周: '这一周', 每月: '这个月', 每季: '这一季', 每年: '每年这个月' }[k]}</h3><ul class="chk box">${l.sort((a, b) => a.t.due.localeCompare(b.t.due)).map(x => beat(x, d)).join('')}</ul>`).join('') : '<p class="quiet">没有。</p>'}</div>
    <div><div class="sec"><h2>7 天内到期</h2><a href="#calendar">节点日历</a></div>${due.length ? `<ul class="rows">${due.map(([w, k, id, name]) => `<li><span class="num dim">${md(w)}</span><span>${open(k, id, esc(name))}</span><span class="r${daysTo(w) < 0 ? ' bad' : ''}">${left(w)}</span></li>`).join('')}</ul>` : '<p class="quiet">7 天内没有到期的节点、义务和待办。</p>'}</div></section>`;
  }
  const P = { 本周: ['每周', addDay(d, -7), addDay(d, 7), `${md(monday(d))}至 ${md(addDay(monday(d), 6))}`], 本月: ['每月', addMonth(d, -1) + '-01', addMonth(d, 1) + '-01', `${d.slice(0, 4)} 年 ${+d.slice(5, 7)} 月`], 本季: ['每季', addMonth(d, -3) + '-01', addMonth(d, 3) + '-01', `${d.slice(0, 4)} 年第 ${quarter(d)} 季度`] }[t] || ['每周', d, d, ''];
  const l = beats().filter(r => r.周期 === P[0]).map(r => ({ r, t: turn(r, d) })).filter(x => x.t);
  return rTabs(t) + `<div class="lead2">${nav(P[1], P[2], P[3])}${prog(l)}</div>` + cols(groupBy(l, x => x.r.时段).map(([k, g]) => beatCol(t + k, 'cal', k, g, d)));
}
// 节点、义务、待办和工作日志里有日期的，合在一起排
function soonList(d, n) {
  const ok = w => isDate(w) && daysTo(w) <= daysTo(d) + n && w >= addDay(d, -30), L = [];
  D.日历节点.forEach(c => { if (isOn(c) && ok(c.节点日期)) L.push([c.节点日期, '日历节点', c.唯一编号, c.标题]); });
  D.存量义务.forEach(o => { if (['履行中', '待核实'].includes(o.状态) && ok(o.到期日) && o.到期日 >= d) L.push([o.到期日, '存量义务', o.唯一编号, o.标题]); });
  D.待办.forEach(w => { if (isOn(w) && !w.关联记录 && ok(w.截止日)) L.push([w.截止日, '待办', w.唯一编号, w.标题]); });
  (D.日志 || []).forEach(x => { if (x.处理状态 === '待办' && ok(x.责任时点)) L.push([x.责任时点, '日志', x.唯一编号, x.需动作 || x.标题]); });
  return L.sort((a, b) => a[0].localeCompare(b[0]));
}
function yearView(f) {
  const cur = iso(now()), y = f.y || (cur.slice(5, 7) === '12' ? String(+cur.slice(0, 4) + 1) : cur.slice(0, 4)), Y = beats().filter(r => r.周期 === '每年');
  const ys = uniq([cur.slice(0, 4), String(+cur.slice(0, 4) + 1), y]).sort();
  return `<div class="lead2"><div class="seg" role="group">${ys.map(v => `<a href="#rhythm?t=${encodeURIComponent('全年')}&y=${v}"${v === y ? ' aria-current="true"' : ''}>${v} 年</a>`).join('')}</div><span class="quiet">实心圆点是节点日历里的日期，清单是每年都要做的事</span></div><div class="year">${Array.from({ length: 12 }, (_, i) => {
    const m = `${y}-${pad2(i + 1)}`, l = Y.filter(r => parseInt(r.时段) === i + 1).map(r => ({ r, t: turn(r, m + '-15') })), n = D.日历节点.filter(c => c.状态 !== '已取消' && c.节点日期.startsWith(m));
    return `<section class="mon${m === cur.slice(0, 7) ? ' at' : ''}"><h3>${i + 1} 月</h3>${n.length ? `<ul class="pts">${n.map(c => `<li><span class="num">${+c.节点日期.slice(8)} 日</span>${open('日历节点', c.唯一编号, esc(c.标题))}</li>`).join('')}</ul>` : ''}<ul class="chk">${l.map(x => beat(x, m + '-15', false)).join('')}</ul></section>`;
  }).join('')}</div>`;
}
// 首页的一条：今天要做的，只列没做完的前几件
function todayStrip() {
  const d = iso(now()), all = onDay(d), left_ = all.filter(x => !ticked(x.r.唯一编号, x.t.key)), n = all.length - left_.length, rank = x => x.t.due < d ? 0 : x.r.周期 === '每日' ? 1 : 2;
  return `<section><div class="bh"><h2>今天要做</h2><div class="prog">${bar100(n, all.length)}<span>${n} / ${all.length}</span></div><a class="src" href="#rhythm">全部清单</a></div>${left_.length ? `<ul class="chk box three">${left_.sort((a, b) => rank(a) - rank(b) || a.r.顺序 - b.r.顺序).slice(0, 6).map(x => beat(x, d)).join('')}</ul>` : '<p class="quiet">今天的都做完了。</p>'}</section>`;
}
