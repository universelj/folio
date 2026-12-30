'use strict';
// home.js：首页。电脑版先看最近一份简报、要你做的、等你确认的，再看股价和分栏看板；公开网页从股价开始。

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
  return `<div class="axis box">${head}${rows}</div><div class="legend"><span><i></i>已披露的进展</span><span><i class="a"></i>法定截止</span><span><i class="b"></i>其他日期</span></div>`;
}

// 看板、列表、时间轴之间切换，记住上次的选择
const views = (k, l) => `<div class="tabs mini" role="group" aria-label="换一种看法">${l.map(([t, i]) => `<button data-view="${k}" data-v="${t}" aria-pressed="${VW(k) === t}">${ic(i)}${t}</button>`).join('')}</div>`;
const VW = k => arg && ['calendar', 'duties'].includes(k) ? '列表' : keep.now?.[k] || keep.get('view', {})[k] || '看板';
const fetchState = () => { try { return JSON.parse(SET.拉取状态); } catch { return null; } };
const lastBackup = () => INFO.备份[0];
const isOn = c => ['未开始', '进行中'].includes(c.状态);
const nodeCard = c => card({ t: '日历节点', id: c.唯一编号, icon: KIND_IC[c.分类], kind: c.分类 || '其他', pill: pill(isOn(c) ? c.日期性质 : c.状态, isOn(c) && c.日期性质 === '法定截止' ? 'go' : ''), name: c.标题, big: isOn(c) && isDate(c.节点日期) && inDays(c.节点日期), date: day(c.节点日期), foot: isDate(c.节点日期) ? week(c.节点日期) : '', off: !isOn(c) });
const dutyCard = o => card({ t: '存量义务', id: o.唯一编号, icon: KIND_IC[o.标签], kind: o.标签, pill: o.状态 === '履行中' ? '' : pill(o.状态), name: o.标题.replace(/^单笔担保到期：/, ''), big: ['履行中', '待核实'].includes(o.状态) && isDate(o.到期日) && inDays(o.到期日), date: day(o.到期日), foot: `<em>${esc(o.责任主体)}</em>`, off: !['履行中', '待核实'].includes(o.状态) });
const matterNext = m => { const l = D.日历节点.filter(c => c.分类 === m.分组 && isOn(c) && live(m)); return l.find(c => isDate(c.节点日期) && daysTo(c.节点日期) >= 0) || l.find(c => !isDate(c.节点日期)); };
const matterCard = m => { const c = matterNext(m); return card({ id: m.唯一编号, icon: KIND_IC[m.分组], kind: m.分组, pill: pill(m.状态, stateTone(m.状态)), name: m.简称, text: live(m) ? m.最新进展 : m.关键数字 || m.最新进展, date: day(m.最新进展披露日) + '披露', foot: c && isDate(c.节点日期) ? `<em>下一步 ${md(c.节点日期)}</em>` : '', off: !live(m) }); };
const annCard = a => card({ t: '公告', id: a.唯一编号, icon: KIND_IC[a.类别] || 'doc', kind: a.类别, pill: a.收录状态 === '待确认' ? pill('待确认', 'stop') : a.自动收录 ? pill('未核对') : '', name: short(a.标题), date: day(a.公告披露日), foot: esc(a.公告编号) });
const asDate = s => isDate(s) ? s : '9999';

// 首页最上面：最近一份简报。先看提要，再看影响大的几条，点开有全文
function briefTop() {
  const x = [...D.简报].sort((a, b) => a.做好时间.localeCompare(b.做好时间)).at(-1), busy = INFO.运行中;
  const foot = `${busy ? `<span class="busy">正在做：${esc({ 晨报: '公开信息晨报', 盘后: '当日动态', 周报: '周报', 月末: '月末简报' }[busy] || busy)}</span>` : ''}${INFO.有密钥 ? '' : '<a class="src" href="#ai">填上 AI 密钥，就由 AI 来归类和写提要</a>'}`;
  if (!x) return `<section class="lead-b"><div class="bh"><h2>今天的简报</h2>${foot}</div><p class="quiet">第一份正在准备，做好会自动出现在这里。</p></section>`;
  const l = (x.内容 || []).filter(i => i.类 !== '股价'), next_ = i => i.类 === '节点' || i.类 === '到期', top = [...l.filter(i => i.影响 === '高' && !next_(i)), ...l.filter(i => i.影响 === '中' && !next_(i))].slice(0, 6);
  return `<section class="lead-b"><div class="bh"><h2>${esc(x.标题)}</h2>${howMade(x)}<span class="quiet">${md(x.做好时间)} ${esc(x.做好时间.slice(11, 16))}</span>${foot}<a class="src" href="#${x.唯一编号}">看全文</a></div><p class="say">${br(x.提要)}</p>${top.length ? `<ul class="rows">${top.map(briefRow).join('')}</ul>` : ''}${l.length > top.length ? `<p class="quiet" style="margin-top:10px">还有 ${l.length - top.length} 条在全文里。</p>` : ''}</section>`;
}
function home() {
  const soon = +SET.提醒提前天数 || 14, wait = READONLY ? kept().filter(a => a.自动收录).length : 0;
  const due = dutyDue(soon).sort((a, b) => a.到期日.localeCompare(b.到期日)), going = D.重大事项.filter(live).sort((a, b) => b.最新进展披露日.localeCompare(a.最新进展披露日)), nodes = D.日历节点.filter(c => isOn(c) && isDate(c.节点日期) && daysTo(c.节点日期) >= 0);
  const in30 = nodes.filter(c => daysTo(c.节点日期) <= 30), ann = D.公告.filter(a => a.收录状态 !== '已忽略');
  const f = fetchState(), b = lastBackup(), bOld = !b || -daysTo(b.时间.slice(0, 10)) > 1;
  const note = (n, t, h) => n ? `<a class="note-l" href="${h}"><i></i>${n} ${t}</a>` : '';
  const study = () => { const l = D.待办.filter(w => isOn(w) && w.类型 !== '请教').sort((a, b) => (a.截止日 || '9').localeCompare(b.截止日 || '9')); return `<section><div class="bh"><h2>学习计划</h2><a class="src" href="#todos">全部 ${D.待办.filter(isOn).length} 项</a></div>${l.length ? `<ul class="todo box">${l.slice(0, 4).map(todoItem).join('')}</ul>` : '<p class="quiet">没有。</p>'}</section>`; };
  const [mineL, autoN] = READONLY ? [[], 0] : mineToday(), conf = READONLY ? 0 : toConfirm();
  const work_ = () => `<section class="duo even"><div><div class="bh"><h2>要你做的</h2><a class="src" href="#rhythm">全部清单</a></div>${mineL.length ? `<ul class="todo box">${mineL.slice(0, 7).join('')}</ul>${mineL.length > 7 ? `<p class="quiet" style="margin-top:10px">还有 ${mineL.length - 7} 件，在<a class="src" href="#rhythm">工作节奏</a>和<a class="src" href="#todos">待办</a>里。</p>` : ''}` : '<p class="quiet">今天没有要你做的。</p>'}<p class="quiet" style="margin-top:10px">清单里另外 ${autoN} 件，程序已经做好。</p></div>
    <div><div class="bh"><h2>等你确认</h2>${conf ? `<a class="src" href="#confirm">逐条看 ${conf} 项</a>` : ''}</div>${conf ? confirmTop() : '<p class="quiet">没有。AI 整理出来的金额和日期会先放这里，点了才生效。</p>'}</div></section>`;
  return `${INFO.源代码 ? `<p class="warn">${esc(INFO.源代码)}　<button class="link" data-act="src-seen">知道了</button></p>` : ''}${baseExpired() || baseDue() ? `<p class="warn">${baseExpired() ? '合规参考金额的基数已过期，勿使用。' : '年报的预约披露日已到，合规参考金额还在用旧年度的基数，请先看新年报披露没有。'}<a class="src" href="#amounts">查看</a></p>` : ''}${READONLY ? '' : briefTop() + work_()}${board()}
  <section><div class="bh"><h2>事务总览</h2>${views('home', [['看板', 'grid'], ['时间轴', 'line']])}<span class="notes">${note(wait, '份新公告待核对', '#announcements?new=1')}</span></div>${VW('home') === '时间轴' ? axis() : cols([
    col({ key: 'h1', icon: 'cal', name: '30 天内的节点', n: in30.length, href: '#calendar?in=30', list: (in30.length ? in30 : nodes).slice(0, 3).map(nodeCard), none: '没有未完成的节点' }),
    col({ key: 'h2', icon: 'duty', name: `${soon} 天内到期的义务`, n: due.length, href: `#duties?due=${soon}`, list: due.slice(0, 3).map(dutyCard), none: `${soon} 天内没有到期的义务` }),
    col({ key: 'h3', icon: 'flag', name: '在途事项', n: going.length, href: '#matters', list: going.slice(0, 3).map(matterCard), none: '没有在途事项' }),
    col({ key: 'h4', icon: 'doc', name: '最新公告', n: ann.length, href: '#announcements', list: ann.slice(0, 3).map(annCard), none: '还没有公告' })])}</section>
  ${READONLY ? study() : ''}
  <div class="runs edit"><span class="${f && !f.成功 ? 'bad' : ''}">${f ? (f.成功 ? `公告更新于 ${esc(f.时间.slice(5, 16))}，${f.新增 ? `新增 ${f.新增} 份` : '没有新公告'}${f.说明 ? '。' + esc(f.说明) : ''}` : `${esc(f.时间.slice(5, 16))} 没有取到公告。${esc(f.说明)}`) : '还没有取过公告'}</span><button class="link" data-act="fetch">现在更新公告</button><span class="${bOld ? 'bad' : ''}">${b ? `最近备份 ${esc(b.时间.slice(5, 16))}` : '还没有备份'}</span><a class="src" href="#upkeep">各项数据的更新情况</a></div>`;
}
const linked = w => { const id = (w.关联记录 || '').split('|')[0], t = id && tableOf(id); return t && rec(t, id) ? [t, rec(t, id)] : null; };
const todoItem = w => { const k = linked(w); return `<li><input type="checkbox" data-done="${w.唯一编号}" aria-label="完成 ${esc(w.标题)}"${w.状态 === '已完成' ? ' checked' : ''}><div>${open('待办', w.唯一编号, esc(w.标题))}<div class="sub">${[isDate(w.截止日) ? `${md(w.截止日)}，${left(w.截止日)}` : '', /^AI /.test(w.来源) ? `从${esc(w.来源.slice(3))}的简报来` : '', w.状态 === '进行中' ? '进行中' : '', k ? `${{ 日历节点: '到日子了', 存量义务: '到期，看要不要续办或披露' }[k[0]] || '来自' + k[0]}，${open(k[0], k[1].唯一编号, '看原记录')}` : ''].filter(Boolean).join('，')}</div></div></li>`; };
