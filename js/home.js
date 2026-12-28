'use strict';
// home.js：首页。先看股价和四个数字，再看接下来的日子、在途事项和新公告。

function axis() {
  const t = new Date(now()), M = k => Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + k, 1), a = M(-2), b = M(5) + 6 * DAY;
  const pos = x => (x - a) / (b - a) * 100, tp = pos(now()), inR = d => isDate(d) && utc(d) >= a && utc(d) < b;
  const months = Array.from({ length: 7 }, (_, i) => new Date(M(i - 2)));
  const grid = months.slice(1).map(m => `<i class="grid" style="left:${pos(+m)}%"></i>`).join('') + `<i class="today" style="left:${tp}%"></i>`;
  const head = `<div class="lane scale"><span></span><div class="track">${months.map((m, i) => `<span${tp - pos(+m) > 0 && tp - pos(+m) < 15 ? ' class="near"' : ''} style="left:${pos(+m)}%">${i === 0 || m.getUTCMonth() === 0 ? m.getUTCFullYear() + ' 年 ' : ''}${m.getUTCMonth() + 1} 月</span>`).join('')}<span class="today-l" style="left:${tp}%">今天</span></div></div>`;
  const nodes = kind => {
    let last = -99;
    return D.日历节点.filter(c => (c.分类 || '其他') === kind && ['未开始', '进行中'].includes(c.状态) && inR(c.节点日期) && utc(c.节点日期) >= now()).map(c => {
      const p = pos(utc(c.节点日期)), show = p - last > 3.8; if (show) last = p;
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
  }).join('') + ['重组', '回购', '增持', '定期报告', '债券', '授权与协议', '其他'].filter(k => !drawn.has(k)).map(k => { const n = nodes(k); return n ? `<div class="lane"><a href="#calendar?kind=${encodeURIComponent(k)}"><b>${k}</b></a><div class="track">${grid}${n}</div></div>` : ''; }).join('');
  return `<div class="axis">${head}${rows}</div><div class="legend"><span><i></i>已披露的进展</span><span><i class="a"></i>法定截止</span><span><i class="b"></i>其他日期</span></div>`;
}

const fetchState = () => { try { return JSON.parse(SET.拉取状态); } catch { return null; } };
const lastBackup = () => INFO.备份[0];
// 接下来要到的日子：节点和义务合在一起，按日期排
function coming(days) {
  const inR = d => isDate(d) && daysTo(d) >= 0 && daysTo(d) <= days;
  return [
    ...D.日历节点.filter(c => ['未开始', '进行中'].includes(c.状态) && inR(c.节点日期)).map(c => ({ t: '日历节点', r: c, d: c.节点日期, k: c.日期性质 })),
    ...D.存量义务.filter(o => o.状态 === '履行中' && inR(o.到期日)).map(o => ({ t: '存量义务', r: o, d: o.到期日, k: o.标签 }))
  ].sort((a, b) => a.d.localeCompare(b.d));
}

function home() {
  const soon = +SET.提醒提前天数 || 14, wait = READONLY ? kept().filter(a => a.自动收录).length : pending().length + sugs().length, old = READONLY ? 0 : stale().length;
  const due = dutyDue(soon).length, going = D.重大事项.filter(live), m = iso(now()).slice(0, 7), mon = D.日历节点.filter(c => c.节点日期.startsWith(m) && ['未开始', '进行中'].includes(c.状态)).length;
  const next30 = D.日历节点.filter(c => ['未开始', '进行中'].includes(c.状态) && isDate(c.节点日期) && daysTo(c.节点日期) >= 0 && daysTo(c.节点日期) <= 30).length;
  const kpi = (n, t, h, hot) => `<a href="${h}"${hot && n ? ' class="hot"' : ''}><b class="fig-n">${n}</b>${t}</a>`;
  const next = coming(45), todo = D.待办.filter(w => ['未开始', '进行中'].includes(w.状态) && w.类型 !== '请教').sort((a, b) => (a.截止日 || '9').localeCompare(b.截止日 || '9'));
  const f = fetchState(), b = lastBackup(), bOld = !b || -daysTo(b.时间.slice(0, 10)) > 1;
  return `${baseExpired() || baseDue() ? `<p class="warn">${baseExpired() ? '合规参考金额的基数已过期，勿使用。' : '年报的预约披露日已到，合规参考金额还在用旧年度的基数，请先看新年报披露没有。'}<a class="src" href="#amounts">查看</a></p>` : ''}${board()}
  <section><div class="kpi">${kpi(due, `项义务 ${soon} 天内到期`, `#duties?due=${soon}`, true)}${kpi(going.length, '件重大事项在途', '#matters')}${READONLY ? kpi(wait, '份新公告待核对', '#announcements?new=1') : kpi(wait, '项更新等你确认', '#pending', true)}${old ? kpi(old, '条记录该核验了', '#stale', true) : kpi(next30, '个节点在 30 天内', '#calendar?in=30')}</div></section>
  <section><div class="sec"><h2>在途事项与节点</h2><a href="#matters">全部事项</a></div>${axis()}</section>
  <div class="two"><section><div class="sec"><h2>接下来的日子</h2><a href="#calendar">节点日历</a></div><ul class="rows">${next.slice(0, 8).map(x => `<li><span class="num">${md(x.d)}</span><span>${open(x.t, x.r.唯一编号, esc(x.r.标题))}</span><span class="r${daysTo(x.d) <= 7 ? ' bad' : ''}">${left(x.d)}</span></li>`).join('') || '<li>45 天内没有节点和到期义务。</li>'}</ul></section>
  <section><div class="sec"><h2>最新公告</h2><a href="#announcements">全部公告</a></div><ul class="rows">${D.公告.filter(a => a.收录状态 !== '已忽略').slice(0, 8).map(a => `<li><span class="num dim">${esc(a.公告披露日.slice(5))}</span><span>${open('公告', a.唯一编号, esc(short(a.标题)))}</span><span class="r${a.收录状态 === '待确认' ? ' bad' : ''}">${a.收录状态 === '待确认' ? '待确认' : a.自动收录 ? '未核对' : esc(a.类别.slice(0, 5))}</span></li>`).join('')}</ul></section></div>
  <section><div class="sec"><h2>${READONLY ? '学习计划' : '待办'}</h2><a href="#todos">全部待办</a></div>${todo.length ? `<ul class="todo">${todo.slice(0, READONLY ? 4 : 6).map(todoItem).join('')}</ul>` : '<p class="quiet">没有待办。</p>'}</section>
  <div class="runs edit"><span class="${f && !f.成功 ? 'bad' : ''}">${f ? (f.成功 ? `公告更新于 ${esc(f.时间.slice(5, 16))}，${f.新增 ? `新增 ${f.新增} 份` : '没有新公告'}${f.说明 ? '。' + esc(f.说明) : ''}` : `${esc(f.时间.slice(5, 16))} 没有取到公告。${esc(f.说明)}`) : '还没有取过公告'}</span><button class="link" data-act="fetch">现在更新公告</button><span class="${bOld ? 'bad' : ''}">${b ? `最近备份 ${esc(b.时间.slice(5, 16))}` : '还没有备份'}</span><a class="src" href="#upkeep">各项数据的更新情况</a></div>`;
}
const linked = w => { const id = (w.关联记录 || '').split('|')[0], t = id && tableOf(id); return t && rec(t, id) ? [t, rec(t, id)] : null; };
const todoItem = w => { const k = linked(w); return `<li><input type="checkbox" data-done="${w.唯一编号}" aria-label="完成 ${esc(w.标题)}"${w.状态 === '已完成' ? ' checked' : ''}><div>${open('待办', w.唯一编号, esc(w.标题))}<div class="sub">${[isDate(w.截止日) ? `${md(w.截止日)}，${left(w.截止日)}` : '', w.状态 === '进行中' ? '进行中' : '', k ? `来自${{ 日历节点: '节点日历', 存量义务: '存量义务' }[k[0]] || k[0]}，${open(k[0], k[1].唯一编号, '看原记录')}` : ''].filter(Boolean).join('，')}</div></div></li>`; };
