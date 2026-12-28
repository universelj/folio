'use strict';
// home.js：首页。回答三件事：有什么要处理、最近的节点是哪天、有什么新公告。

function axis() {
  const t = new Date(now()), M = k => Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + k, 1), a = M(-2), b = M(5) + 6 * DAY;
  const pos = x => (x - a) / (b - a) * 100, tp = pos(now()), inR = d => isDate(d) && utc(d) >= a && utc(d) < b;
  const months = Array.from({ length: 7 }, (_, i) => new Date(M(i - 2)));
  const grid = months.slice(1).map(m => `<i class="grid" style="left:${pos(+m)}%"></i>`).join('') + `<i class="today" style="left:${tp}%"></i>`;
  const head = `<div class="lane scale"><span></span><div class="track">${months.map((m, i) => `<span style="left:${pos(+m)}%">${i === 0 || m.getUTCMonth() === 0 ? m.getUTCFullYear() + ' 年 ' : ''}${m.getUTCMonth() + 1} 月</span>`).join('')}<span class="today-l" style="left:${tp}%">今天</span></div></div>`;
  const nodes = kind => {
    let last = -99;
    return D.日历节点.filter(c => (c.分类 || '其他') === kind && ['未开始', '进行中'].includes(c.状态) && inR(c.节点日期) && utc(c.节点日期) >= now()).map(c => {
      const p = pos(utc(c.节点日期)), show = p - last > 3.4; if (show) last = p;
      return `<a class="nd ${c.日期性质 === '法定截止' ? 'law' : ''}" href="#${c.唯一编号}" data-open="日历节点" data-id="${c.唯一编号}" style="left:${p}%" aria-label="${esc(c.节点日期 + ' ' + c.标题)}" ${tipAttr(`${md(c.节点日期)} ${c.日期性质}`, c.标题)}></a>${show ? `<span class="dl num" style="left:${p}%">${+c.节点日期.slice(5, 7)}/${+c.节点日期.slice(8, 10)}</span>` : ''}`;
    }).join('');
  };
  const going = ['重组', '回购', '增持', '其他'].flatMap(g => D.重大事项.filter(m => m.分组 === g && live(m)));
  const drawn = new Set();
  const rows = going.map(m => {
    const s = isDate(m.开始日) ? Math.max(pos(utc(m.开始日)), 0) : tp - 4, stop = m.状态 === '中止', first = !drawn.has(m.分组); drawn.add(m.分组);
    const evs = D.时间线.filter(e => e.所属事项 === m.唯一编号 && inR(e.日期));
    const wait = first && D.日历节点.find(c => c.分类 === m.分组 && !isDate(c.节点日期) && c.状态 === '进行中');
    return `<div class="lane"><a href="#${m.唯一编号}"><b>${esc(m.简称)}</b>${state(m.状态)}</a><div class="track">${grid}<i class="run ${stop ? 'stop' : ''}" style="left:${s}%;width:${Math.max(tp - s, 0)}%"></i>${evs.map(e => `<a class="ev ${stop && /中止/.test(e.内容) ? 'stop' : ''}" href="#${m.唯一编号}" style="left:${pos(utc(e.日期))}%" aria-label="${esc(e.日期 + ' ' + e.内容)}" ${tipAttr(md(e.日期), e.内容)}></a>`).join('')}${first ? nodes(m.分组) : ''}${wait && tp < 60 ? `<a class="open note" href="#${wait.唯一编号}" data-open="日历节点" data-id="${wait.唯一编号}" style="left:${tp + 1.5}%">${esc(wait.标题.replace(/^[^：]*：/, '').split('，')[0].slice(0, 30))}</a>` : ''}</div></div>`;
  }).join('') + ['重组', '回购', '增持', '定期报告', '债券', '授权与协议', '其他'].filter(k => !drawn.has(k)).map(k => { const n = nodes(k); return n ? `<div class="lane"><a href="#calendar"><b>${k}</b></a><div class="track">${grid}${n}</div></div>` : ''; }).join('');
  return `<div class="axis">${head}${rows}</div><div class="legend"><span><i></i>已披露的进展</span><span><i class="a"></i>法定截止</span><span><i class="b"></i>其他日期</span></div>`;
}

const fetchState = () => { try { return JSON.parse(SET.拉取状态); } catch { return null; } };
const lastBackup = () => INFO.备份[0];

function home() {
  const soon = +SET.提醒提前天数 || 14, wait = pending().length, old = stale().length;
  const due = D.存量义务.filter(o => o.状态 === '履行中' && isDate(o.到期日) && daysTo(o.到期日) >= 0 && daysTo(o.到期日) <= soon);
  const notes = [
    wait && ['新公告等你确认', `${wait} 份`, '#pending'],
    old && ['在途记录该核验了', `${old} 条`, '#stale'],
    due.length && [`存量义务 ${soon} 天内到期`, `${due.length} 条`, '#duties'],
    baseExpired() && ['合规参考金额的基数', '已过期', '#amounts']
  ].filter(Boolean);
  const next = D.日历节点.filter(c => ['未开始', '进行中'].includes(c.状态) && isDate(c.节点日期) && daysTo(c.节点日期) >= 0).slice(0, 4);
  const todo = D.待办.filter(w => ['未开始', '进行中'].includes(w.状态) && w.类型 !== '请教').sort((a, b) => (a.截止日 || '9').localeCompare(b.截止日 || '9'));
  const f = fetchState(), b = lastBackup(), bOld = !b || -daysTo(b.时间.slice(0, 10)) > 1;
  return `${notes.length ? `<section><div class="notice-list">${notes.map(([t, n, h]) => `<a href="${h}"><b class="num">${n}</b>${t}</a>`).join('')}</div></section>` : ''}
  <section><div class="sec"><h2>最近节点</h2><a href="#calendar">全部节点</a></div><div class="next">${next.map(c => `<a href="#${c.唯一编号}"><div class="when"><b class="num">${md(c.节点日期)}</b><span>${left(c.节点日期)}</span></div><p>${esc(c.标题)}</p><p>${week(c.节点日期)}，${esc(c.日期性质)}</p></a>`).join('') || '<p class="quiet" style="padding:20px">没有未来的节点，可以在“节点日历”里新增。</p>'}</div></section>
  <section><div class="sec"><h2>在途事项与节点</h2><a href="#matters">全部事项</a></div>${axis()}</section>
  <div class="split2"><section><div class="sec"><h2>最新公告</h2><a href="#announcements">全部公告</a></div><table class="plain"><tbody>${D.公告.filter(a => a.收录状态 !== '已忽略').slice(0, 6).map(a => `<tr><td class="num dim" style="width:104px">${esc(a.公告披露日)}</td><td>${open('公告', a.唯一编号, esc(short(a.标题)))}</td><td class="dim x r num" style="width:104px">${a.收录状态 === '待确认' ? '<span class="bad">待确认</span>' : esc(a.类别)}</td></tr>`).join('')}</tbody></table></section>
  <section><div class="sec"><h2>待办</h2><a href="#todos">全部待办</a></div>${todo.length ? `<ul class="todo">${todo.slice(0, 6).map(todoItem).join('')}</ul>` : '<p class="quiet">没有待办。</p>'}</section></div>
  <div class="runs"><span class="${f && !f.成功 ? 'bad' : ''}">${f ? (f.成功 ? `公告更新于 ${esc(f.时间.slice(5, 16))}，${f.新增 ? `新增 ${f.新增} 份` : '没有新公告'}${f.说明 ? '。' + esc(f.说明) : ''}` : `${esc(f.时间.slice(5, 16))} 没有拉取成功。${esc(f.说明)}`) : '还没有拉取过公告'}</span><button class="link" data-act="fetch">现在拉取</button><span class="${bOld ? 'bad' : ''}">${b ? `最近备份 ${esc(b.时间.slice(5, 16))}` : '还没有备份'}</span><a class="src" href="#settings">状态与备份</a></div>`;
}
const todoItem = w => `<li><input type="checkbox" data-done="${w.唯一编号}" aria-label="完成 ${esc(w.标题)}"${w.状态 === '已完成' ? ' checked' : ''}><div>${open('待办', w.唯一编号, esc(w.标题))}<div class="sub">${[w.类型 !== '待办' ? w.类型 : '', isDate(w.截止日) ? `${md(w.截止日)}，${left(w.截止日)}` : '', w.状态 === '进行中' ? '进行中' : ''].filter(Boolean).map(esc).join('，')}</div></div></li>`;
