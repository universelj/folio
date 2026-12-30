'use strict';
// pages.js：除首页和设置以外的各个页面。每个函数返回一段网页。

const filter = {}; // 每个页面各自记住筛选条件
const F = p => filter[p] ||= { page: 0 };
const PAGE = 20;
const tabs = (list, on) => `<div class="tabs">${list.map(([h, t]) => `<a href="#${h}"${h === on ? ' aria-current="page"' : ''}>${esc(t)}</a>`).join('')}</div>`;
// 筛选条：电脑上排成一行，手机上收进“筛选”按钮
const bar = (p, kw, more, n, sw = '') => `<div class="filters${F(p).fold ? ' on' : ''}">${sw}${kw}<button class="fold" data-fold="${p}" aria-expanded="${!!F(p).fold}">筛选</button><div class="more">${more}${Object.entries(F(p)).some(([k, v]) => v && !['page', 'fold'].includes(k)) ? `<button data-clear="${p}">清除筛选</button>` : ''}</div>${n == null ? '' : `<span class="cnt" id="n">${n}</span>`}</div>`;
const jump = (home, name, list, on) => `<div class="crumb"><a href="#${home}">返回${name}</a><select data-jump aria-label="切换${name}">${list.map(([v, x]) => `<option value="${esc(v)}"${v === on ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></div>`;
const editBtn = (t, id, text = '编辑') => `<button class="link" data-edit="${t}" data-id="${esc(id)}">${text}</button>`;
const sel = (p, k, all, opts) => `<select data-p="${p}" data-f="${k}" aria-label="${all}"><option value="">${all}</option>${opts.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}"${F(p)[k] === v ? ' selected' : ''}>${esc(t)}</option>`; }).join('')}</select>`;
const kwBox = (p, hint) => `<input type="search" data-p="${p}" data-f="kw" value="${esc(F(p).kw || '')}" placeholder="${hint}" aria-label="${hint}">`;
const has = (r, ws, keys) => { const t = keys.map(k => r[k]).join(' ').toLowerCase(); return ws.every(w => t.includes(w)); };

/* ---------- 重大事项 ---------- */
function matters(id) {
  const t = rec('时间线', id); if (t) id = t.所属事项;
  const m = rec('重大事项', id), nodes = m => D.日历节点.filter(c => c.分类 === m.分组 && ['未开始', '进行中'].includes(c.状态) && live(m));
  if (!m) {
    const row = m => { const c = matterNext(m); return `<tr><td><a class="open" href="#${m.唯一编号}"><b>${esc(m.简称)}</b></a><span class="sub">${esc(m.标题)}</span></td><td class="m">${state(m.状态)}</td><td>${esc(m.最新进展.slice(0, 90))}${m.最新进展.length > 90 ? '…' : ''}</td><td class="num m">${esc(m.最新进展披露日)}</td><td class="m">${c ? `<span class="num">${isDate(c.节点日期) ? md(c.节点日期) : esc(c.节点日期)}</span><span class="sub">${esc(c.标题.replace(/^(第.轮回购|重组)：/, ''))}</span>` : ''}</td></tr>`; };
    const by = (n, i, f) => { const l = D.重大事项.filter(f).sort((a, b) => b.最新进展披露日.localeCompare(a.最新进展披露日)); return l.length ? [col({ key: 'm' + n, icon: i, name: n, list: l.map(matterCard) })] : []; };
    const sw = `<div class="filters">${views('matters', [['看板', 'grid'], ['列表', 'list']])}<span class="cnt">${D.重大事项.length} 件</span></div>`;
    if (D.重大事项.length && VW('matters') === '看板') return sw + cols([...by('推进中', 'up', m => live(m) && m.状态 !== '中止'), ...by('中止', 'flag', m => m.状态 === '中止'), ...by('已完成', 'duty', m => m.状态 === '已完成'), ...by('已终止', 'lock', m => m.状态 === '已终止')]);
    return D.重大事项.length ? sw + `<div class="wide"><table class="cards"><thead><tr><th style="width:27%">事项</th><th style="width:90px">状态</th><th>最新进展</th><th style="width:106px">最近披露</th><th style="width:20%">下一个节点</th></tr></thead><tbody>${[['在途', D.重大事项.filter(live)], ['已结束', D.重大事项.filter(m => !live(m))]].filter(g => g[1].length).map(([n, l]) => `<tr class="month"><td colspan="5">${n}</td></tr>${l.map(row).join('')}`).join('')}</tbody></table></div>` : '<p class="quiet">还没有重大事项，点右上角新增。</p>';
  }
  const ev = D.时间线.filter(t => t.所属事项 === m.唯一编号), an = kept().filter(a => a.所属事项.includes(m.唯一编号)), nd = nodes(m);
  const row = (k, v) => v ? `<div><dt>${k}</dt><dd>${v}</dd></div>` : '';
  return jump('matters', '重大事项', D.重大事项.map(x => [x.唯一编号, x.简称]), m.唯一编号) + `<article class="detail"><div class="dochead" style="margin:0"><h2>${esc(m.标题)}</h2>${editBtn('重大事项', m.唯一编号)}</div><div class="meta">${state(m.状态)}<span>最近披露 ${esc(m.最新进展披露日)}</span><span>核验 ${esc(m.最后核验日)}</span>${m.核验程度 !== '已看原文' ? `<span>${esc(m.核验程度)}</span>` : ''}${src(m)}</div>
  <dl class="facts">${row('最新进展', br(m.最新进展))}${row('关键数字', m.关键数字 && `<ul>${m.关键数字.split('；').map(x => `<li>${esc(x)}</li>`).join('')}</ul>`)}${row('尚待程序', br(m.尚待程序))}${row('接下来', nd.length && nd.slice(0, 5).map(c => `${isDate(c.节点日期) ? md(c.节点日期) : esc(c.节点日期)}　${open('日历节点', c.唯一编号, esc(c.标题.replace(/^第三轮回购：/, '')))}`).join('<br>'))}${row('备注', br(m.备注))}</dl>
  <div class="sec" style="margin:32px 0 10px"><h3 style="margin:0">时间线</h3><button class="link" data-new="时间线" data-preset='${esc(JSON.stringify({ 所属事项: m.唯一编号 }))}'>加一条</button></div>
  <ol class="steps">${ev.map(t => `<li id="${t.唯一编号}"${/中止|终止/.test(t.内容) ? ' class="stop"' : ''}><div><span class="num dim">${esc(t.日期)}</span><span>${open('时间线', t.唯一编号, esc(t.内容))}</span>${src(t, t.公告编号)}</div></li>`).join('')}</ol>
  ${an.length ? `<section><div class="sec"><h2>相关公告</h2><a href="#announcements?matter=${m.唯一编号}">全部 ${an.length} 份</a></div><ul class="rows">${an.slice(0, 6).map(a => `<li><span class="num dim">${esc(a.公告披露日)}</span><span>${open('公告', a.唯一编号, esc(short(a.标题)))}</span><span class="r">${src(a, a.公告编号 || '原文')}</span></li>`).join('')}</ul></section>` : ''}</article>`;
}

/* ---------- 公告 ---------- */
const sugs = () => (D.待确认更新 || []).filter(x => x.状态 === '待确认');
const annTabs = on => READONLY ? '' : tabs([['announcements', '公告库'], ['pending', `待确认${pending().length + sugs().length ? ` ${pending().length + sugs().length}` : ''}`], ['ignored', '已忽略']], on);
function announcements() {
  const f = F('ann'), A = kept();
  const r = A.filter(a => (!f.kind || a.类别 === f.kind) && (!f.matter || a.所属事项.includes(f.matter)) && (!f.state || a.状态 === f.state) && (!f.year || a.公告披露日.startsWith(f.year)) && (!f.trust || a.核验程度 === f.trust) && (!f.new || a.自动收录) && has(a, split(f.kw || ''), ['标题', '公告编号', '摘要']));
  const last = Math.max(Math.ceil(r.length / PAGE) - 1, 0); f.page = Math.min(f.page || 0, last); const ws = split(f.kw || '');
  return annTabs('announcements') + bar('ann', kwBox('ann', '标题或公告编号'), `${sel('ann', 'kind', '全部类别', uniq(A.map(a => a.类别)))}${sel('ann', 'matter', '全部事项', D.重大事项.map(m => [m.唯一编号, m.简称]))}${sel('ann', 'state', '全部效力', uniq(A.map(a => a.状态)))}${sel('ann', 'trust', '全部核验程度', uniq(A.map(a => a.核验程度)))}${sel('ann', 'year', '全部年份', uniq(A.map(a => a.公告披露日.slice(0, 4))))}`, `${r.length} 份`)
  + (f.new ? '<p class="quiet" style="margin-bottom:14px">这些是每天自动从巨潮资讯网收录的新公告，编号、类别和效力还没有对照原文核对。</p>' : '')
  + (r.length ? `<div class="wide"><table class="cards"><thead><tr><th style="width:104px">披露日</th><th>标题</th><th style="width:118px">类别</th><th style="width:104px">公告编号</th><th style="width:88px">效力</th><th style="width:44px">原文</th></tr></thead><tbody>${r.slice(f.page * PAGE, f.page * PAGE + PAGE).map(a => `<tr id="${a.唯一编号}"${a.唯一编号 === arg ? ' class="at"' : ''}><td class="num dim">${esc(a.公告披露日)}</td><td>${open('公告', a.唯一编号, hl(short(a.标题), ws))}${a.摘要 ? `<span class="sub">${hl(a.摘要.slice(0, 80), ws)}</span>` : ''}${a.状态 === '有效' ? '' : `<span class="sub">${esc(a.状态说明)}</span>`}${a.自动收录 ? '<span class="sub">自动收录，未核对</span>' : trust(a)}</td><td class="num m">${esc(a.类别)}</td><td class="num dim m">${hl(a.公告编号, ws)}</td><td class="num m${a.状态 === '有效' ? ' dim' : ' bad'}">${esc(a.状态)}</td><td class="m">${src(a, '原文')}</td></tr>`).join('')}</tbody></table></div>
  ${last ? `<div class="pager"><span>第 ${f.page + 1} 页，共 ${last + 1} 页</span><div><button data-page="-1"${f.page ? '' : ' disabled'}>上一页</button><button data-page="1"${f.page < last ? '' : ' disabled'}>下一页</button></div></div>` : ''}` : '<p class="quiet">没有符合条件的公告。</p>');
}
// 自动发现的数据更新：逐条列出现在的值和建议的值，可以改，点“采纳”才生效
function sugHTML(x) {
  const one = (e, i) => {
    const cur = e.记录.唯一编号 && rec(e.表, e.记录.唯一编号), S = SCHEMA.表[e.表], name = e.表 === '财务数据' ? `${e.记录.指标}（${e.记录.单位}）` : nameOf(e.表, cur || e.记录);
    const key = { 财务数据: '数值', 参考基数: '金额', 日历节点: '节点日期' }[e.表] || S.标题字段;
    return `<tr><td style="width:36px"><input type="checkbox" checked data-pickrow="${i}" aria-label="采纳 ${esc(name)}"></td><td>${esc(name)}</td><td class="old num">${cur ? esc(cur[key]) : '现在没有'}</td><td style="width:230px"><input data-newval="${i}" data-key="${key}" value="${esc(e.记录[key])}" aria-label="${esc(name)}的新值"></td></tr>`;
  };
  return `<div class="sug" id="${x.唯一编号}" data-sug="${x.唯一编号}"><div class="dochead" style="margin-bottom:4px"><b>${esc(x.标题)}</b><span class="num quiet">${esc(x.发现日)}</span></div><p class="quiet">${esc(x.说明)}　${out(x.原文链接, '对照原文')}</p>${x.改动.length ? `<div class="wide"><table><thead><tr><th></th><th>项目</th><th>现在</th><th>建议改为</th></tr></thead><tbody>${x.改动.map(one).join('')}</tbody></table></div>` : ''}<div class="btns">${x.改动.length ? `<button class="primary" data-adopt="${x.唯一编号}">采纳勾选的</button>` : `<button class="primary" data-seen="${x.唯一编号}">已核对</button>`}<button data-skip="${x.唯一编号}">忽略</button></div></div>`;
}
const picked = a => (a.摘录 || []).length ? `<span class="sub">${esc(a.摘录.slice(0, 2).map(x => x.内容).join('；').slice(0, 110))}</span>` : '';
const pendingPage = () => annTabs('pending')
  + (pending().length ? `<section><div class="sec"><h2>新公告</h2></div><p class="quiet" style="margin-bottom:12px">类别和事项按标题判断，标题下面是从原文自动摘出的数字。核对后收录，才会进时间线、节点和义务。</p><div class="wide"><table class="rec cards"><thead><tr><th style="width:104px">披露日</th><th>标题</th><th style="width:118px">建议类别</th><th style="width:118px">建议事项</th><th style="width:140px"></th></tr></thead><tbody>${pending().map(a => `<tr id="${a.唯一编号}"><td class="num dim">${esc(a.公告披露日)}</td><td>${open('公告', a.唯一编号, esc(short(a.标题)))}${picked(a)}${a.核验程度 === '仅见转载' ? '<span class="sub">来自备用来源，还没有公告原文链接</span>' : ''}</td><td class="num m">${esc(a.类别)}</td><td class="num m">${a.所属事项.map(i => esc(rec('重大事项', i)?.简称)).join('<br>')}</td><td class="num r">${editBtn('公告', a.唯一编号, '核对收录')}<button class="link" data-ignore="${a.唯一编号}">忽略</button></td></tr>`).join('')}</tbody></table></div></section>` : '')
  + (sugs().length ? `<section><div class="sec"><h2>数据更新</h2></div>${sugs().map(sugHTML).join('')}</section>` : '')
  + (pending().length + sugs().length ? '' : `<p class="quiet">没有等你确认的更新。工作台开着并且联网时，公告每 ${esc(SET.拉取间隔小时 || '4')} 小时看一次，财务、质押和日历每天看一次。</p><p class="btns"><button data-act="fetch">现在更新公告</button><button data-act="watch">现在检查其他数据</button></p>`);
const ignored = () => { const l = D.公告.filter(a => a.收录状态 === '已忽略'); return annTabs('ignored') + (l.length ? `<table class="rec"><thead><tr><th>披露日</th><th>标题</th><th></th></tr></thead><tbody>${l.map(a => `<tr><td class="num dim">${esc(a.公告披露日)}</td><td>${open('公告', a.唯一编号, esc(short(a.标题)))}</td><td class="r"><button class="link" data-unignore="${a.唯一编号}">放回待确认</button></td></tr>`).join('')}</tbody></table>` : '<p class="quiet">没有忽略过公告。</p>'); };

/* ---------- 节点日历 ---------- */
const calTabs = on => tabs([['calendar', '节点'], ['history', '往年披露日期']], on);
// 看板分栏：按离今天多远分，没有日期的单独一栏
const span = (l, d, a, b) => l.filter(x => isDate(x[d]) && daysTo(x[d]) >= a && daysTo(x[d]) <= b);
const calBoard = l => {
  const on = l.filter(isOn), c = (key, name, list, icon = 'cal') => list.length ? [col({ key, icon, name, list: list.map(nodeCard) })] : [];
  return cols([...c('c0', '日期已过', span(on, '节点日期', -9999, -1), 'past'), ...c('c1', '30 天内', span(on, '节点日期', 0, 30)), ...c('c2', '31 至 90 天', span(on, '节点日期', 31, 90)), ...c('c3', '90 天以后', span(on, '节点日期', 91, 99999)), ...c('c4', '日期待定', on.filter(x => !isDate(x.节点日期)), 'core'), ...c('c5', '已完成和已取消', l.filter(x => !isOn(x)), 'duty')]) + (l.length ? '' : '<p class="quiet">没有符合条件的节点。</p>');
};
function calendar() {
  const f = F('cal'), act = c => ['未开始', '进行中'].includes(c.状态), l = D.日历节点.filter(c => (!f.kind || c.分类 === f.kind) && (!f.nature || c.日期性质 === f.nature) && (!f.in || isDate(c.节点日期) && daysTo(c.节点日期) >= 0 && daysTo(c.节点日期) <= +f.in) && (f.done || act(c)));
  const key = c => isDate(c.节点日期) ? c.节点日期.slice(0, 7) : '';
  const months = [...uniq(l.map(key)).sort(), ...(l.some(c => !key(c)) ? [''] : [])];
  return calTabs('calendar') + bar('cal', '', `${sel('cal', 'in', '全部日期', [['7', '7 天内'], ['30', '30 天内'], ['90', '90 天内']])}${sel('cal', 'kind', '全部分类', uniq(D.日历节点.map(c => c.分类)))}${sel('cal', 'nature', '全部日期性质', uniq(D.日历节点.map(c => c.日期性质)))}<label><input type="checkbox" data-p="cal" data-f="done"${f.done ? ' checked' : ''}>包括已完成和已取消</label>`, `${l.length} 个`, views('calendar', [['看板', 'grid'], ['列表', 'list']])) + (VW('calendar') === '看板' ? calBoard(l) : `
  <div class="wide"><table class="cards"><thead><tr><th style="width:136px">日期</th><th>节点</th><th style="width:92px">日期性质</th><th style="width:32%">依据</th><th style="width:72px">状态</th></tr></thead><tbody>${months.map(m => `<tr class="month"><td colspan="5">${m ? `${+m.slice(0, 4)} 年 ${+m.slice(5)} 月` : '日期待定'}</td></tr>` + l.filter(c => key(c) === m).map(c => `<tr id="${c.唯一编号}" class="${act(c) ? '' : 'past'}${c.唯一编号 === arg ? ' at' : ''}"><td class="num">${isDate(c.节点日期) ? `${md(c.节点日期)} <span class="dim">${week(c.节点日期)}</span>${act(c) ? `<span class="sub${daysTo(c.节点日期) <= 7 ? ' bad' : ''}">${left(c.节点日期)}</span>` : ''}` : esc(c.节点日期)}</td><td>${open('日历节点', c.唯一编号, esc(c.标题))}<span class="sub">${esc(c.说明)}</span>${trust(c)}</td><td class="num m">${esc(c.日期性质)}</td><td class="m">${esc(c.依据)}<span class="sub">${src(c)}</span></td><td class="num m">${esc(c.状态)}</td></tr>`).join('')).join('')}</tbody></table></div>${l.length ? '' : '<p class="quiet">没有符合条件的节点。</p>'}`);
}
function historyPage() {
  const ys = uniq(D.往年披露.map(h => h.报告年度)).sort();
  return calTabs('history') + `<div class="wide"><table><thead><tr><th>事项</th>${ys.map(y => `<th style="width:${Math.floor(66 / ys.length)}%">${esc(y)} 年度</th>`).join('')}</tr></thead><tbody>${uniq(D.往年披露.map(h => h.事项)).map(n => `<tr><td>${esc(n)}</td>${ys.map(y => { const h = D.往年披露.find(x => x.事项 === n && x.报告年度 === y); return `<td class="num">${h ? open('往年披露', h.唯一编号, h.披露日) + ' ' + src(h, '原文') : '<span class="dim">未检索到</span>'}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
}

/* ---------- 存量义务 ---------- */
const dutyDue = n => D.存量义务.filter(o => o.状态 === '履行中' && isDate(o.到期日) && daysTo(o.到期日) >= 0 && daysTo(o.到期日) <= n);
const dutyBoard = (l, act) => {
  const on = l.filter(act), c = (key, name, list, icon = 'cal') => list.length ? [col({ key, icon, name, list: list.map(dutyCard) })] : [];
  return cols([...c('d1', '30 天内到期', span(on, '到期日', 0, 30)), ...c('d2', '31 至 90 天', span(on, '到期日', 31, 90)), ...c('d3', '90 天以后', span(on, '到期日', 91, 99999)), ...c('d4', '没有固定日期', on.filter(o => !isDate(o.到期日)), 'duty'), ...c('d0', '已过期未结清', span(on, '到期日', -9999, -1), 'past'), ...c('d5', '已结束', l.filter(o => !act(o)), 'todo')]) + (l.length ? '' : '<p class="quiet">没有符合条件的义务。</p>');
};
function duties() {
  const f = F('duty'), soon = +SET.提醒提前天数 || 14, act = o => ['履行中', '待核实'].includes(o.状态);
  // 先列没到期的，再列没有具体日期的，然后是过了期还没结清的，最后是已经结束的
  const rank = o => !act(o) ? 3 : !isDate(o.到期日) ? 1 : daysTo(o.到期日) < 0 ? 2 : 0;
  const l = D.存量义务.filter(o => (!f.tag || o.标签 === f.tag) && (!f.state || o.状态 === f.state) && (!f.due || (f.due === '过期' ? act(o) && isDate(o.到期日) && daysTo(o.到期日) < 0 : dutyDue(+f.due).includes(o))) && has(o, split(f.kw || ''), ['标题', '内容', '责任主体'])).sort((a, b) => rank(a) - rank(b) || dated(a.到期日).localeCompare(dated(b.到期日)));
  const days = uniq(['14', '30', '90', String(soon), f.due !== '过期' && f.due]).sort((a, b) => a - b);
  return bar('duty', kwBox('duty', '标题、内容或主体'), `${sel('duty', 'due', '全部到期日', [...days.map(n => [n, `${n} 天内到期`]), ['过期', '已过期未结清']])}${sel('duty', 'tag', '全部标签', uniq(D.存量义务.map(o => o.标签)))}${sel('duty', 'state', '全部状态', uniq(D.存量义务.map(o => o.状态)))}`, `${l.length} 项`, views('duties', [['看板', 'grid'], ['列表', 'list']])) + (VW('duties') === '看板' ? dutyBoard(l, act) : `
  <div class="wide"><table class="cards"><thead><tr><th style="width:112px">到期日</th><th>义务</th><th style="width:106px">标签</th><th style="width:19%">责任主体</th><th style="width:92px">状态</th><th style="width:44px">原文</th></tr></thead><tbody>${l.map(o => { const n = isDate(o.到期日) ? daysTo(o.到期日) : 999; return `<tr id="${o.唯一编号}" class="${act(o) ? '' : 'past'}${o.唯一编号 === arg ? ' at' : ''}"><td class="num">${esc(o.到期日)}${act(o) && n <= soon ? `<span class="sub bad">${left(o.到期日)}</span>` : ''}${isDate(o.下一核查日) ? `<span class="sub${act(o) && daysTo(o.下一核查日) < 0 ? ' bad' : ''}">核查 ${o.下一核查日.slice(5)}</span>` : ''}</td><td>${open('存量义务', o.唯一编号, esc(o.标题))}<span class="sub">${esc([o.内容, o.到期说明].filter(Boolean).join('。'))}</span>${trust(o)}</td><td class="num m">${esc(o.标签)}</td><td class="m">${esc(o.责任主体)}</td><td class="num m">${state(o.状态)}</td><td class="m">${src(o, '原文')}</td></tr>`; }).join('')}</tbody></table></div>${l.length ? '' : '<p class="quiet">没有符合条件的义务。</p>'}`);
}

/* ---------- 待办 ---------- */
function todos() {
  const on = D.待办.filter(w => ['未开始', '进行中'].includes(w.状态)).sort((a, b) => (a.截止日 || '9').localeCompare(b.截止日 || '9')), off = D.待办.filter(w => !on.includes(w));
  return `<p class="bad edit" style="margin-bottom:20px">严禁录入未公开内幕信息。</p>${uniq(on.map(w => w.类型 || '待办')).map(t => `<section><div class="sec"><h2>${esc(t)}</h2></div><ul class="todo">${on.filter(w => (w.类型 || '待办') === t).map(todoItem).join('')}</ul></section>`).join('') || '<p class="quiet">没有待办，点右上角新增。</p>'}${off.length ? `<section><div class="sec"><h2>已结束</h2></div><ul class="todo quiet">${off.map(todoItem).join('')}</ul></section>` : ''}`;
}

/* ---------- 公司 ---------- */
// 一组资料：几份资料用上面的标签切换；只有一份时直接显示。lead 是排在最前面的内容（例如财务数据表）
const brief = d => d.短名 || d.标题.slice(0, 8);
const docBody = d => `<div class="dochead"><h2>${esc(d.标题)}</h2><span class="num"><span class="quiet">核验 ${esc(d.最后核验日)}</span>　${editBtn('文档', d.唯一编号)}</span></div><div class="doc">${markdown(d.正文)}</div>`;
function docs(g, id, lead) {
  const l = D.文档.filter(d => d.分组 === g), d = l.find(x => x.唯一编号 === id) || (lead ? null : l[0]);
  if (!l.length && !lead) return '<p class="quiet">这一部分还没有资料，点右上角新增。</p>';
  if (l.length + (lead ? 1 : 0) === 1) return d ? docBody(d) : lead.html;
  return tabs([...(lead ? [[lead.hash, lead.title]] : []), ...l.map(x => [x.唯一编号, brief(x)])], d ? d.唯一编号 : lead.hash) + `<article>${d ? docBody(d) : lead.html}</article>`;
}
// 历史沿革：上面一条按阶段跳转，下面是时间线。每个节点说清楚发生了什么、为什么、留下什么
function pastPage(id) {
  const h = D.历史沿革, st = uniq(h.map(x => x.阶段)), l = D.文档.filter(d => d.分组 === '历史沿革'), first = l[0];
  const yr = s => { const a = h.filter(x => x.阶段 === s).map(x => x.日期.slice(0, 4)); return a[0] === a.at(-1) ? a[0] : `${a[0]}—${a.at(-1)}`; };
  const name = s => s.replace(/^[一二三四五六七八九十]+、/, ''), row = (k, v, n) => v ? `<div><dt>${k}</dt><dd>${br(v)}${n ? `<span class="tag">${esc(n)}</span>` : ''}</dd></div>` : '';
  const edit = d => editBtn('文档', d.唯一编号);
  const node = x => `<li id="${x.唯一编号}"><div class="node"><div class="when"><b class="num">${esc(x.日期)}</b><span>${esc(x.日期性质)}</span></div><div><h4>${open('历史沿革', x.唯一编号, esc(x.事件))}</h4><p>${br(x.事件说明)}</p><dl>${row('原因', x.公司解释的原因)}${row('影响', x.对今天的影响, x.影响性质)}</dl><p class="from">${x.核验程度 !== '已看原文' ? `<span class="bad">${esc(x.核验程度)}</span>　` : ''}${src(x, [/^临/.test(x.公告编号) ? x.公告编号 : '', x.来源].filter(Boolean).join('　'))}${lines(x.补充来源).map((u, i) => '　' + out(u, `补充来源${lines(x.补充来源).length > 1 ? ` ${i + 1}` : ''}`)).join('')}</p></div></div></li>`;
  return (first ? `<section id="${first.唯一编号}"><div class="sec"><h2>${esc(first.标题)}</h2>${edit(first)}</div><div class="doc lead">${markdown(first.正文)}</div></section>` : '')
    + (h.length ? `<section><div class="eras">${st.map((s, i) => `<a href="#era-${i}" data-era="${i}"><span>${yr(s)}</span>${esc(name(s))}</a>`).join('')}</div>${st.map((s, i) => `<div class="era"><h3 id="era-${i}">${esc(name(s))}<span class="num">${yr(s)}</span></h3><ol class="past">${h.filter(x => x.阶段 === s).map(node).join('')}</ol></div>`).join('')}</section>` : '')
    + l.slice(1).map(d => `<section id="${d.唯一编号}"><div class="sec"><h2>${esc(d.标题)}</h2>${edit(d)}</div><div class="doc">${markdown(d.正文)}</div></section>`).join('');
}
function company() {
  const num = c => /营业收入|净利润/.test(c.项目);
  return `<section><div class="fig">${D.公司概况.filter(num).map(c => `<div id="${c.唯一编号}"><span class="quiet">${esc(c.项目)}</span><b class="num" title="${esc(c.内容)}">${money(parseFloat(c.内容.replace(/,/g, '')))}</b><span class="quiet">${esc(c.说明)}</span><br>${src(c)}</div>`).join('')}</div></section>
  <section><div class="about">${D.公司概况.filter(c => !num(c)).map(c => `<div id="${c.唯一编号}"><span class="quiet">${esc(c.项目)}</span><span>${open('公司概况', c.唯一编号, esc(c.内容))}${c.说明 ? `，${esc(c.说明)}` : ''}</span>${src(c, '原文')}</div>`).join('')}</div></section>${D.文档.some(d => d.分组 === '一页速览') ? `<section>${docs('一页速览')}</section>` : ''}`;
}
// 元为单位的大数换成亿元显示，鼠标停在上面能看到原数
function shown(x) {
  const n = parseFloat(String(x.数值).replace(/,/g, ''));
  return x.单位 === '元' && isFinite(n) ? (n / 1e8).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : x.数值;
}
function finance(id) {
  const l = D.财务数据, cats = uniq(l.map(x => x.分类 || '主要指标'));
  const html = cats.map(c => {
    const r = l.filter(x => (x.分类 || '主要指标') === c), ps = uniq(r.map(x => x.报告期)).sort();
    return `<section><div class="sec"><h2>${esc(c)}</h2></div><div class="wide"><table><thead><tr><th>指标</th><th>单位</th>${ps.map(p => `<th class="r">${esc(p.replace(/年1—/, ' 年 1—').replace('年度', ''))}</th>`).join('')}</tr></thead><tbody>${uniq(r.map(x => x.指标 + '|' + x.单位)).map(k => { const [n, u] = k.split('|'); return `<tr><td>${esc(n)}</td><td class="num dim">${u === '元' ? '亿元' : esc(u)}</td>${ps.map(p => { const x = r.find(y => y.指标 === n && y.单位 === u && y.报告期 === p); return `<td class="r num">${x ? `<a class="open num" href="#${x.唯一编号}" data-open="财务数据" data-id="${x.唯一编号}" ${tipAttr(`${x.数值} ${x.单位}`, [x.口径, x.是否追溯调整 && `追溯调整：${x.是否追溯调整}`, x.说明].filter(Boolean).join('。'))}>${esc(shown(x))}</a>` : ''}</td>`; }).join('')}</tr>`; }).join('')}</tbody></table></div></section>`;
  }).join('');
  return docs('财务与监管', id, l.length ? { title: '财务数据', hash: 'finance', html } : null);
}
const CHAIN = { 上市公司: '控制链', 控股股东: '控制链', 实际控制人: '控制链' };
function entities() {
  const g = e => CHAIN[e.类别] || e.类别;
  return `<div class="wide"><table class="cards"><thead><tr><th style="width:27%">主体</th><th style="width:25%">法律关系</th><th style="width:21%">与上市公司的关系</th><th>说明</th><th style="width:80px">原文</th></tr></thead><tbody>${uniq(D.主体.map(g)).map(k => `<tr class="month"><td colspan="5">${esc(k)}</td></tr>` + D.主体.filter(e => g(e) === k).map(e => `<tr id="${e.唯一编号}"><td>${open('主体', e.唯一编号, esc(e.主体名称))}<span class="sub">${esc([CHAIN[e.类别] ? e.类别 : '', e.代码或识别号].filter(Boolean).join('，'))}</span>${trust(e)}</td><td>${esc(e.法律关系)}</td><td>${esc(e.与上市公司的关系)}</td><td>${esc(e.说明)}</td><td class="m">${[{ 名称: e.来源, 链接: e.原文链接 }, ...e.其他来源].filter(o => o.链接).map((o, i, a) => `<a class="src num" href="${esc(o.链接)}" target="_blank" rel="noopener noreferrer" ${tipAttr('来源', o.名称)}>原文${a.length > 1 ? ' ' + (i + 1) : ''}</a>`).join('<br>')}</td></tr>`).join('')).join('')}</tbody></table></div>`;
}
const bonds = id => `<div class="wide"><table class="cards"><thead><tr><th style="width:20%">债券</th><th style="width:16%">金额</th><th style="width:11%">票面利率</th><th style="width:12%">到期日</th><th>付息兑付</th><th style="width:17%">原文</th></tr></thead><tbody>${uniq(D.债券.map(b => b.归属)).map(g => `<tr class="month"><td colspan="6">${esc(g)}发行</td></tr>` + D.债券.filter(b => b.归属 === g).map(b => `<tr id="${b.唯一编号}"><td>${open('债券', b.唯一编号, esc(b.债券简称))}<span class="sub">${esc([b.代码, b.类型.replace(/（.*/, '')].filter(Boolean).join('，'))}</span>${trust(b)}</td><td class="m">${esc(b.余额或发行额)}</td><td class="num m">${esc(b.票面利率) || '<span class="dim">待补</span>'}</td><td class="num m">${esc(b.到期日)}</td><td>${esc(b.付息兑付节点)}<span class="sub">${esc(b.说明)}</span></td><td class="m">${src(b)}</td></tr>`).join('')).join('')}</tbody></table></div>${D.文档.some(d => d.分组 === '债券') ? `<section>${docs('债券', id)}</section>` : ''}`;

/* ---------- 合规指引 ---------- */
const gTabs = on => tabs([['laws', '法规目录'], ['guides', '按场景'], ['amounts', '参考金额'], ['rules', '条文要点'], ['news', '监管动态']], on);
// 法规目录：按效力从高到低排。核验程度单独一列，没看过原文的一眼能分出来
function laws() {
  const f = F('law'), ws = split(f.kw || ''), l = D.法规.filter(x => (!f.lv || x.层级 === f.lv) && (!f.st || x.效力状态 === f.st) && (!f.trust || x.核验程度 === f.trust) && (!f.kind || x.关联公告类型.includes(f.kind)) && has(x, ws, ['名称', '文号', '高频条款', '关键词', '关联公告类型']));
  const name = s => s.replace(/^\d+ /, ''), kinds = uniq(D.法规.flatMap(x => x.关联公告类型.split('、')));
  return gTabs('laws') + bar('law', kwBox('law', '名称、条款或关键词'), `${sel('law', 'lv', '全部层级', uniq(D.法规.map(x => x.层级)).sort().map(v => [v, name(v)]))}${sel('law', 'kind', '全部公告类型', kinds)}${sel('law', 'trust', '全部核验程度', uniq(D.法规.map(x => x.核验程度)))}`, `${l.length} 部`)
    + (l.length ? `<div class="wide"><table class="cards"><thead><tr><th style="width:31%">名称</th><th>常用条款</th><th style="width:112px">生效日期</th><th style="width:92px">核验程度</th><th style="width:44px">原文</th></tr></thead><tbody>${uniq(l.map(x => x.层级)).sort().map(g => `<tr class="month"><td colspan="5">${esc(name(g))}</td></tr>` + l.filter(x => x.层级 === g).map(x => `<tr id="${x.唯一编号}"><td>${open('法规', x.唯一编号, hl(x.名称, ws))}<span class="sub">${esc(x.文号)}${x.效力状态 === '现行有效' ? '' : `　<span class="bad">${esc(x.效力状态)}</span>`}</span></td><td class="lines">${lines(x.高频条款).slice(0, 4).map(s => hl(s, ws)).join('<br>')}${lines(x.高频条款).length > 4 ? `<span class="sub">还有 ${lines(x.高频条款).length - 4} 条</span>` : ''}</td><td class="num m">${esc(x.生效日期)}</td><td class="m">${x.核验程度 === '已看原文' ? '已看原文' : `<span class="bad">${esc(x.核验程度)}</span>`}</td><td class="m">${x.原文链接 ? out(x.原文链接, '原文') : ''}</td></tr>`).join('')).join('')}</tbody></table></div>` : '<p class="quiet">没有符合条件的。</p>')
    + '<p class="quiet" style="margin-top:20px">“已看原文”是打开官方网站的原文对过条款；“待核实”是官网这次打不开，或者只对过文号和日期，用之前先看原文。条款是要点，引用时以原文为准。</p>';
}
const REVIEW = '<p class="quiet" style="margin-top:20px">这里只帮助判断，不代替结论。条件不足或规则有解释空间的，需人工复核。未公开交易的测算，须在公司许可的环境里完成。</p>';
function guides(id) {
  const g = rec('合规指引', id);
  if (!g) return gTabs('guides') + (D.合规指引.length ? `<div class="wide"><table class="cards"><thead><tr><th style="width:24%">场景</th><th style="width:30%">现行规则</th><th>公司章程</th></tr></thead><tbody>${D.合规指引.map(x => `<tr><td><a class="open" href="#${x.唯一编号}"><b>${esc(x.场景)}</b></a></td><td class="m">${esc(x.现行规则)}</td><td>${esc(lines(x.公司章程权限).map(s => s.replace(/[；。]$/, '')).join('；').slice(0, 110))}${(x.公司章程权限 || '').length > 110 ? '…' : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="quiet">还没有指引。</p>') + REVIEW;
  const row = (k, v, ol) => v ? `<div><dt>${k}</dt><dd>${lines(v).length > 1 ? `<${ol ? 'ol' : 'ul'}>${lines(v).map(x => `<li>${esc(x)}</li>`).join('')}</${ol ? 'ol' : 'ul'}>` : esc(v)}</dd></div>` : '';
  return jump('guides', '按场景', D.合规指引.map(x => [x.唯一编号, x.场景]), g.唯一编号) + `<article class="detail"><div class="dochead" style="margin:0"><h2>${esc(g.场景)}</h2>${editBtn('合规指引', g.唯一编号)}</div><div class="meta"><span>${esc(g.版本)}</span>${g.生效日期 ? `<span>${esc(g.生效日期)} 起施行</span>` : ''}${src(g, '规则原文')}</div>
  <dl class="facts guide">${row('现行规则', g.现行规则)}${row('判断步骤', g.判断步骤, true)}${row('所需数据', g.所需数据项)}${row('累计计算', g.累计计算)}${row('关联关系', g.关联关系识别)}${row('豁免要点', g.豁免要点)}${row('公司章程', g.公司章程权限)}</dl><p style="margin-top:18px"><a class="src" href="#amounts">对照参考金额</a></p>${REVIEW}</article>`;
}
function amounts() {
  const bad = baseExpired(), base = id => rec('参考基数', id), period = uniq(D.参考基数.map(b => b.报告期));
  const val = k => { const b = base(k.基数), a = b && k.比例 ? b.金额 * k.比例 / 100 : null; return a; };
  return gTabs('amounts') + (bad ? '<div class="warn">基数已过期，勿使用。请按新年报更新下面的基数。</div>' : baseDue() ? `<div class="warn">年报的预约披露日已到，下面还是 ${esc(period.join('、'))}的基数，可能已经过期，请先看新年报披露没有。</div>` : '') + `<section><div class="sec"><h2>基数（${esc(period.join('、'))}）</h2></div><div class="fig" style="grid-template-columns:repeat(${D.参考基数.length},minmax(0,1fr))">${D.参考基数.map(b => `<div><span class="quiet">${esc(b.指标)}</span><b class="num">${money(b.金额)}</b>${editBtn('参考基数', b.唯一编号, '更新')}　${src(b, '原文')}</div>`).join('')}</div>${period.length > 1 ? '<p class="bad" style="margin-top:12px">基数的报告期不一致，请先统一更新。</p>' : ''}</section>
  ${uniq(D.参考标准.map(k => k.场景)).map(s => `<section><div class="sec"><h2>${esc(s)}</h2></div><div class="wide"><table class="${bad ? 'void' : ''}"><thead><tr><th>要做什么</th><th>看哪个数</th><th>比例标准</th><th class="r">折算金额</th><th class="r">绝对金额标准</th><th>关系</th><th>条文</th></tr></thead><tbody>${D.参考标准.filter(k => k.场景 === s).map((k, i, all) => `<tr id="${k.唯一编号}"><td>${esc(k.层级)}</td><td>${open('参考标准', k.唯一编号, esc(k.情形))}${k.说明 && k.说明 !== all[i - 1]?.说明 ? `<span class="sub">${esc(k.说明)}</span>` : ''}</td><td>${k.比例 ? `${esc(base(k.基数)?.指标)}的 ${esc(k.比例)}%` : '—'}</td><td class="r num">${val(k) != null ? money(val(k)) : '—'}</td><td class="r num">${k.绝对金额 ? money(k.绝对金额) : '—'}</td><td class="num">${esc(k.关系)}</td><td class="num">${out(k.原文链接, esc(k.条文))}</td></tr>`).join('')}</tbody></table></div></section>`).join('')}${REVIEW}`;
}
const rulesPage = () => gTabs('rules') + D.规则条文.map(r => `<article class="rule" id="${r.唯一编号}"><div class="dochead" style="margin:0"><h2>${esc(r.名称)}</h2>${editBtn('规则条文', r.唯一编号)}</div><div class="meta">${[r.文号, r.施行].filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('')}<span>核验 ${esc(r.最后核验日)}</span>${src(r, '原文')}</div><ul>${lines(r.要点).map(p => `<li>${esc(p)}</li>`).join('')}</ul></article>`).join('');

/* ---------- 学习 ---------- */
const lTabs = on => tabs([...D.文档.filter(d => d.分组 === '学习').map((d, i) => [i ? d.唯一编号 : 'learn', brief(d)]), ['quiz', '自测题'], ['unknown', '待核实清单']], on);
function learn(id) { const l = D.文档.filter(d => d.分组 === '学习'), d = l.find(x => x.唯一编号 === id) || l[0]; return lTabs(!d || d === l[0] ? 'learn' : d.唯一编号) + (d ? docBody(d) : '<p class="quiet">还没有资料，点右上角新增。</p>'); }
function quiz() {
  const l = D.自测题, ok = l.filter(x => x.掌握情况 === '会了').length;
  return lTabs('quiz') + (l.length ? `<p class="quiet" style="margin-bottom:8px">共 ${l.length} 题，已掌握 ${ok} 题。</p>` : '<p class="quiet">还没有自测题，点右上角新增。</p>') + uniq(l.map(x => x.章节)).map(c => `<section><div class="sec"><h2>${esc(c)}</h2></div>${l.filter(x => x.章节 === c).map(x => `<div class="quiz" id="${x.唯一编号}"><p>${open('自测题', x.唯一编号, esc(x.题目))}</p><div class="act"><button class="link" data-answer="${x.唯一编号}">看答案</button>${['会了', '再看看'].map(s => `<button class="link" data-quiz="${x.唯一编号}" data-v="${s}"${x.掌握情况 === s ? ' style="font-weight:700;color:var(--ink)"' : ''}>${s}</button>`).join('')}</div><div class="ans" hidden>${esc(x.答案)}${x.资料 ? '\n' + uniq(x.资料.split(/[；;、\s]+/)).map(k => refLink(k)).join('　') : ''}</div></div>`).join('')}</section>`).join('');
}
// 资料可以写编号或网址，都变成能点的链接
const refLink = k => /^https?:/.test(k) ? out(k, '原文') : tableOf(k) && rec(tableOf(k), k) ? `<a class="src" href="#${esc(k)}">${esc(nameOf(tableOf(k), rec(tableOf(k), k)).slice(0, 30))}</a>` : esc(k);
const unknown = () => lTabs('unknown') + `<p class="quiet" style="margin-bottom:14px">编号中间有空缺，是因为有几项核实后已经移出清单，编号不再重复使用。</p><div class="wide"><table class="cards"><thead><tr><th style="width:26%">事项</th><th style="width:90px">状态</th><th>现状</th><th style="width:26%">怎么补</th></tr></thead><tbody>${D.待核实.map(u => `<tr id="${u.唯一编号}"${u.状态 === '已解决' ? ' class="past"' : ''}><td>${open('待核实', u.唯一编号, esc(u.事项))}</td><td class="num m">${esc(u.状态)}</td><td>${esc(u.现状)}<span class="sub">${esc(u.影响)}</span></td><td>${esc(u.怎么补)}</td></tr>`).join('')}</tbody></table></div>`;

const stalePage = () => { const l = stale(); return l.length ? `<p class="quiet" style="margin-bottom:20px">这些记录还在进行，但超过 ${esc(SET.核验过期天数)} 天没有核验，或者日期已经过了。对照公告看一下，没有变化就点“已核验”。</p><table class="rec cards"><thead><tr><th>类型</th><th>记录</th><th>最后核验</th><th></th></tr></thead><tbody>${l.map(([t, r]) => `<tr><td class="num">${t}</td><td>${open(t, r.唯一编号, esc(nameOf(t, r)))}<span class="sub">${esc([r.状态, r.节点日期 || r.到期日].filter(Boolean).join('，'))}</span></td><td class="num">${esc(r.最后核验日)}</td><td class="r"><button class="link" data-checked="${r.唯一编号}">已核验，没有变化</button></td></tr>`).join('')}</tbody></table>` : '<p class="quiet">在途记录都在核验期内。</p>'; };

/* ---------- 搜索 ---------- */
function search() {
  const ws = split(q.value);
  if (!ws.length) return '<p class="quiet">在上方输入关键词，例如“质押”“担保”。多个词用空格隔开。</p>';
  const order = ['重大事项', '公告', '日历节点', '存量义务', '待办', '时间线', '历史沿革', '公司概况', '主体', '债券', '财务数据', '文档', '合规指引', '法规', '规则条文', '节奏', '参考标准', '自测题', '待核实', '往年披露'];
  const skip = ['唯一编号', '更新时间', '删除时间', '原文链接', '摘录', '关联记录', '自动收录', '短名', '核验程度', '最后核验日', '收录状态', '来源', '其他来源', '排序'];
  const hits = order.flatMap(t => D[t].filter(r => r.收录状态 !== '已忽略').map(r => {
    const title = t === '公告' ? short(r.标题) : nameOf(t, r), rest = Object.entries(r).filter(([k, v]) => !skip.includes(k) && k !== SCHEMA.表[t].标题字段 && v && v.length).map(([k, v]) => k === '所属事项' ? [v].flat().map(i => rec('重大事项', i)?.简称).join('，') : k === '前序公告' ? '' : String(v)).filter(Boolean).join('，').replace(/\n/g, ' ');
    const all = (title + ' ' + rest).toLowerCase(); if (!ws.every(w => all.includes(w))) return null;
    const p = Math.max(...ws.map(w => rest.toLowerCase().indexOf(w))), from = Math.max(0, p - 40);
    return [t, r, title, (from ? '…' : '') + rest.slice(from, from + 130)];
  }).filter(Boolean));
  const date = r => r.公告披露日 || r.节点日期 || r.最新进展披露日 || r.到期日 || r.日期 || r.截止日 || '';
  const n = hits.length;
  return `<p class="quiet" role="status" id="n" style="margin-bottom:16px">${n ? `“${esc(q.value.trim())}”共 ${n} 条${n > 200 ? '，只显示前 200 条' : ''}` : `没有找到“${esc(q.value.trim())}”，可以换个说法或减少关键词。`}</p>${hits.slice(0, 200).map(([t, r, a, b]) => `<div class="found"><span class="quiet">${t}</span><div>${['重大事项', '历史沿革', '文档', '合规指引'].includes(t) ? `<a href="#${r.唯一编号}">${hl(a, ws)}</a>` : open(t, r.唯一编号, hl(a, ws))}<p>${hl(b, ws)}</p></div><span class="num quiet">${esc(date(r))}</span></div>`).join('')}${READONLY ? '' : `<p class="quiet" style="margin-top:18px">这里只搜公开资料。<a class="src" href="#log?kw=${encodeURIComponent(q.value.trim())}">到工作日志里找“${esc(q.value.trim())}”</a></p>`}`;
}

/* ---------- 数据维护 ---------- */
// 每一类数据从哪里来、多久看一次、哪一步要人确认，以及上次什么时候更新的
function upkeep() {
  const js = k => { try { return JSON.parse(SET[k]) || {}; } catch { return {}; } }, W = INFO.监测 || {};
  const q1 = js('行情状态'), an = js('拉取状态'), ck = js('检查状态'), t = s => s ? esc(s.slice(5, 16)) : '还没有';
  const when = READONLY
    ? { 公告: t(W.公告), 行情: t(W.行情), 质押: t(W.质押), 其他: '跟电脑版一起更新' }
    : { 公告: an.成功 === false ? `<span class="bad">${t(an.时间)} 没有成功</span>` : t(an.时间), 行情: q1.成功 === false ? `<span class="bad">${t(q1.上次尝试)} 没有成功</span>` : t(q1.时间) };
  const c = k => ck.没成功?.[k] ? `<span class="bad">${esc(ck.没成功[k])}</span>` : t(ck.各项?.[k]);
  const snap = INFO.快照 ? '跟 Claude 重新发布时一起更新' : '';
  const L = READONLY ? [
    ['公司公告', '巨潮资讯网', snap || '每天晚上看两次，工作日收盘后再看三次', '新公告自动列出，标“自动收录，未核对”；核对后的编号、类别和效力从电脑版更新', when.公告],
    ['股价和指数', '上海证券交易所、东方财富', snap || '工作日收盘后', '全自动，两个来源的收盘价互相核对', when.行情],
    ['同行公告、监管动态', '巨潮资讯网、上交所官网', snap || '每天晚上', '全自动，只存标题、日期和原文链接', t(NEWS.时间)],
    ['财务数据、参考基数', '定期报告', '新报告披露后', '在电脑版确认后更新', when.其他],
    ['重大事项、存量义务、节点', '公告原文', '有新进展时', '在电脑版确认后更新', when.其他],
    ['历史沿革、股权治理、核心问题', '公告和年报', '有变化时', '人工维护', when.其他]
  ] : [
    ['公司公告', '巨潮资讯网，失败时用东方财富', `打开时，之后每 ${esc(SET.拉取间隔小时)} 小时`, '自动收进“待确认”，你核对后收录', when.公告],
    ['公告里的金额和日期', '公告原文', '收到新公告时', '自动摘出原句和页码，你点了才进时间线和日历', '随公告'],
    ['股价和指数', '上海证券交易所、东方财富、腾讯证券', '工作日收盘后一次', '全自动，不取盘中价格', when.行情],
    ['同行公告、监管动态', '巨潮资讯网、上交所官网', '每天一次', '全自动，只存标题、日期和原文链接', Object.keys(NEWS.没成功 || {}).length ? '<span class="bad">有的没成功</span>' : t(NEWS.时间)],
    ['财务数据', '巨潮资讯网', '每天看一次有没有新的报告期', '自动取 13 项主要数字放进“待确认”；其余项目从报告里补', c('财务数据')],
    ['合规参考金额的基数', '年报', '新年报披露后', '总资产、营业收入、净利润自动提建议；归母净资产和主营业务收入手工填', c('财务数据')],
    ['股份质押', '公告，用巨潮的质押登记核对', '每天一次', '登记里有而没收到公告的会提醒；数量和比例你核对后改', c('质押登记')],
    ['对外担保', '担保公告', '收到新公告时', '自动摘出总额和占比，你核对后改；没有可靠的公开数据表可以自动取', '随公告'],
    ['节点日历', '上市规则和回购指引', '每天一次', '按规则推算未来半年的法定日期，缺的放进“待确认”', c('日历节点')],
    ['存量义务', '公告原文', `到期前 ${esc(SET.提醒提前天数)} 天`, '自动加一条待办，状态由你改', t(ck.时间)],
    ['历史沿革、股权治理、核心问题', '公告和年报', '有变化时', '人工维护，超过核验期会提醒', '']
  ];
  const fail = [...(W.没有成功 || []), an.成功 === false && `公告：${an.说明}`, q1.成功 === false && `行情：${q1.说明}`, ...Object.entries(NEWS.没成功 || {}).map(([k, v]) => `${k}：${v}`), ...Object.entries(ck.没成功 || {}).map(([k, v]) => `${k}：${v}`)].filter(Boolean);
  return `${snap ? `<p class="quiet" style="margin-bottom:16px">这一份是 ${esc(INFO.快照)} 的快照，自己不会更新。每天自动更新的是公开网页和电脑版。</p>` : ''}${fail.length ? `<div class="warn">${fail.map(esc).join('<br>')}。已有数据照常使用，下次会自动再试。</div>` : ''}<div class="wide"><table class="cards"><thead><tr><th style="width:17%">数据</th><th style="width:21%">来源</th><th style="width:20%">多久看一次</th><th>自动到哪一步</th><th style="width:13%">上次更新</th></tr></thead><tbody>${L.map(r => `<tr><td><b>${r[0]}</b></td><td class="m">${r[1]}</td><td class="m">${r[2]}</td><td>${r[3]}</td><td class="num m">${r[4]}</td></tr>`).join('')}</tbody></table></div>
  <div class="btns edit"><button data-act="fetch">更新公告</button><button data-act="fetch-quotes">更新行情</button><button data-act="watch">检查财务、质押和日历</button><button data-act="news">更新同行公告和监管动态</button></div>
  <section><div class="sec"><h2>三种日期</h2></div><dl class="facts"><div><dt>更新时间</dt><dd>程序去网站取数的时间，显示在这一页和左下角。</dd></div><div><dt>披露日</dt><dd>公告上写的日期。公司晚上提交的公告，披露日往往写第二天，所以会比更新时间晚一天。</dd></div><div><dt>核验日</dt><dd>对照公告原文核对这条记录的日期，写在每条记录里。</dd></div></dl></section>`;
}
