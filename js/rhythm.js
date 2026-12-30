'use strict';
// rhythm.js：工作节奏。每日、每周、每月、每季、每年和事件触发的清单，到时候自动出现。
// 程序能看出来的（公告披露了没有、偏离值多少、下周有什么）自动算做完并写明依据；只有要人去办的才留勾选框。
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

/* ---------- 哪些程序自己做，凭什么算做完 ---------- */
// 每一条返回：didIt(依据, 去哪看) 已经做好；notYet(说明) 还没到时候；mine(原因) 要你看一眼；null 这次没有触发，不用列
const didIt = (say, href) => ({ st: '做好', say, href }), notYet = say => ({ st: '等着', say }), mine_ = (say, href) => ({ st: '你', say, href });
const annsIn = (a, b, re, kind) => D.公告.filter(x => x.收录状态 !== '已忽略' && x.公告披露日 >= a && x.公告披露日 <= b && (!re || re.test(x.标题)) && (!kind || kind.test(x.类别)));
const cut = (t, n) => t.length > n ? t.slice(0, n - 1).replace(/[；，、\s]+$/, '') + '…' : t;
const seenAnn = (l, more = '') => l.length ? didIt(`${md(l.at(-1).公告披露日)}披露了“${cut(short(l.at(-1).标题), 34)}”${more}`, '#' + l.at(-1).唯一编号) : null;
const briefOf = (job, a, b = a) => (D.简报 || []).filter(x => x.任务 === job && x.日期 >= a && x.日期 <= b).sort((x, y) => x.做好时间.localeCompare(y.做好时间)).at(-1);
const byBrief = (job, a, b, say) => { const x = briefOf(job, a, b); return x ? didIt(`${say ? say + '。' : ''}写在${md(x.日期)}的${x.任务 === '周报' ? '周报' : x.任务 === '月末' ? '月末简报' : x.任务}里`, '#' + x.唯一编号) : null; };
const yq = (a, b) => (D.舆情 || []).filter(x => x.日期 >= a && x.日期 <= b);
const newsIn = (k, a, b) => (NEWS[k] || []).filter(x => x.日期 >= a && x.日期 <= b);
// 监管动态和同行公告只存最近一段，存的范围盖不住这段时间，就不下结论
const newsOK = (k, a) => (NEWS[k] || []).length > 0 && NEWS[k].reduce((m, x) => x.日期 < m ? x.日期 : m, '9999') <= a;
const nodesIn = (a, b) => D.日历节点.filter(c => c.状态 !== '已取消' && c.节点日期 >= a && c.节点日期 <= b);
const endsIn = (a, b, tags) => D.存量义务.filter(o => ['履行中', '待核实'].includes(o.状态) && o.到期日 >= a && o.到期日 <= b && (!tags || tags.includes(o.标签)));
// d 这天收盘时，连续 3 个交易日比上证指数多涨了多少个百分点
function drift(d) { const l = bars('sh600673').filter(r => r[DT] <= d), s = bars('sh000001'); if (l.length < 4) return null; const a = l.at(-4)[DT], b = l.at(-1)[DT], x = pct(l, a, b), y = pct(s, a, b); return x == null || y == null ? null : [b, x - y, l.at(-1)]; }
// 董事、高管不能买卖的日子：年报、半年报公告前 15 日，季报、业绩预告、业绩快报公告前 5 日
function windows(from) {
  return D.日历节点.filter(c => c.分类 === '定期报告' && isDate(c.节点日期) && c.节点日期 >= from && c.日期性质 !== '建议倒排' && /报告|业绩/.test(c.标题) && !/配套/.test(c.标题)).map(c => { const n = /年年度报告|半年度报告|年报/.test(c.标题) && !/业绩/.test(c.标题) ? 15 : 5; return { a: addDay(c.节点日期, -n), b: addDay(c.节点日期, -1), c }; });
}
const PROOF = { // 每年的事，看到公告就算办完：[标题里有的字, 从哪天, 到哪天]，日期写月日
  'RH-46': [/年度业绩预告/, '01-01', '01-31'], 'RH-51': [/召开.*年度股东会的通知|召开.*年度股东大会的通知/, '03-01', '06-10'], 'RH-53': [/年度股东(大)?会决议/, '04-01', '06-30'], 'RH-54': [/说明会/, '04-01', '06-15'], 'RH-55': [/权益分派实施/, '04-15', '08-31'], 'RH-58': [/半年度业绩预告/, '06-15', '07-15'], 'RH-59': [/半年度报告/, '07-15', '08-31'], 'RH-61': [/第三季度报告/, '10-01', '10-31']
};
const AUTO = {
  'RH-01': d => { const p = stepTrade(d, -1), a = annsIn(addDay(p, 1), d), s = `本公司 ${a.length} 份${newsOK('同行', p) ? `，同行 ${newsIn('同行', addDay(p, 1), d).length} 份` : ''}${newsOK('监管', p) ? `，上交所 ${newsIn('监管', addDay(p, 1), d).length} 条` : ''}`; return byBrief('晨报', d, d, s) || (d < iso(now()) || READONLY ? didIt(s, '#announcements') : notYet('晨报做好就有')); },
  'RH-02': d => { const l = bars('sh600673').filter(r => r[DT] < d).at(-1); return l ? didIt(`${md(l[DT])}收盘 ${px(l[C])} 元，${l[PC] == null ? '除息日不算涨跌' : signp(l[PC])}，成交额 ${bigNum(l[A])}元`, '#quote') : notYet('还没有行情'); },
  'RH-03': d => { if (READONLY) return null; const l = yq(stepTrade(d, -1), d), bad = l.filter(x => x.倾向 === '负面' && x.影响级别 === '高'); return bad.length ? mine_(`有 ${bad.length} 条影响大的负面消息：${bad[0].标题}`, '#' + bad[0].唯一编号) : didIt(l.length ? `新收 ${l.length} 条，没有影响大的负面消息` : '没有新的报道', '#opinion'); },
  'RH-05': d => { const x = drift(d); if (!x) return notYet('收盘后算'); if (x[0] < d && d === iso(now())) return notYet('收盘后算'); return Math.abs(x[1]) >= 20 ? mine_(`3 个交易日累计偏离 ${signp(x[1])}，到了异常波动的线（用上证指数粗算）`, '#quote') : didIt(`3 个交易日累计偏离 ${signp(x[1])}，没到 ±20%`, '#quote'); },
  'RH-07': d => { const x = drift(stepTrade(d, -1)), bad = yq(d, d).filter(y => y.倾向 === '负面' && y.影响级别 === '高'); return x && Math.abs(x[1]) >= 20 || bad.length ? mine_(bad.length ? `今天有影响大的负面报道：${bad[0].标题}` : '昨天收盘已经到异常波动的线', bad.length ? '#' + bad[0].唯一编号 : '#quote') : null; },
  'RH-08': d => { const n = stepTrade(d, 1), l = [...nodesIn(addDay(d, 1), n).filter(c => isOn(c) && /披露|公告|进展/.test(c.标题)).map(c => [c.标题, c.唯一编号]), ...D.待办.filter(w => isOn(w) && w.截止日 > d && w.截止日 <= n && /披露|公告/.test(w.标题)).map(w => [w.标题, w.唯一编号])]; return l.length ? mine_(`下一个披露日要发：${cut(l.map(x => x[0]).join('；'), 80)}`, '#' + l[0][1]) : null; },
  'RH-09': d => { const l = annsIn(d, d); return l.length ? mine_(`今天挂网 ${l.length} 份：${cut(l.map(a => short(a.标题)).join('；'), 80)}`, '#announcements') : null; },
  'RH-10': d => { const l = annsIn(d, d); return didIt(l.length ? `${l.length} 份公告已收进公告库，${l.filter(a => a.所属事项.length).length} 份挂到了事项上，台账跟着更新` : '今天没有新公告，台账没有变化', '#announcements'); },
  'RH-11': d => { const w = windows(d), now_ = w.find(x => x.a <= d && x.b >= d), e = endsIn(d, addDay(d, 3)); return didIt(`${now_ ? `窗口期内，董事高管到 ${md(now_.b)}都不能买卖` : w[0] ? `不在窗口期，下一次从 ${md(w.map(x => x.a).sort()[0])}开始` : '不在窗口期'}；3 天内到期 ${e.length} 项`, '#duties'); },
  'RH-12': d => { const l = [...yq(d, d).filter(x => x.影响级别 === '高'), ...annsIn(d, d).filter(a => LV(a.标题) === '高')], o = D.待办.filter(w => isOn(w) && isDate(w.截止日) && w.截止日 <= d); return l.length + o.length ? mine_([l.length && `影响大的消息 ${l.length} 条`, o.length && `到期没办完的 ${o.length} 件`].filter(Boolean).join('，'), l.length ? '#brief' : '#todos') : null; },
  'RH-13': d => { const a = monday(d), l = soonIn(a, addDay(a, 6)); return didIt(`这一周有 ${l.length} 件：${l.slice(0, 3).map(x => `${md(x[0])} ${x[3]}`).join('；') || '没有到期的'}`, '#calendar'); },
  'RH-15': d => { const a = monday(d), l = yq(a, addDay(a, 6)); return byBrief('周报', a, addDay(a, 6), `${l.length} 条，负面 ${l.filter(x => x.倾向 === '负面').length} 条`) || notYet('周五晚上的周报里有'); },
  'RH-16': d => { const a = monday(d); return byBrief('周报', a, addDay(a, 6), `增持、质押、回购类公告 ${annsIn(a, addDay(a, 6), null, /质押|增持|回购|股权变动/).length} 份`) || notYet('周五晚上的周报里有'); },
  'RH-17': d => { const a = monday(d), l = newsIn('监管', a, addDay(a, 6)); return byBrief('周报', a, addDay(a, 6), newsOK('监管', a) ? `上交所新消息 ${l.length} 条` : '') || notYet('周五晚上的周报里有'); },
  'RH-18': d => { const a = addDay(monday(d), 7), l = soonIn(a, addDay(a, 6)); return didIt(l.length ? `下周 ${l.length} 件：${cut(l.slice(0, 3).map(x => `${md(x[0])} ${x[3]}`).join('；'), 100)}` : '下周没有到期的', '#calendar'); },
  'RH-19': d => { const l = [...D.待办.filter(w => isOn(w) && isDate(w.截止日) && w.截止日 < iso(now())), ...(D.日志 || []).filter(x => x.处理状态 === '待办' && isDate(x.责任时点) && x.责任时点 < iso(now()))]; return d < monday(iso(now())) ? null : l.length ? mine_(`过了日期没办完的 ${l.length} 件：${l.slice(0, 2).map(x => x.标题).join('；')}`, '#todos') : didIt('没有过了日期还没办的', '#todos'); },
  'RH-22': d => { const m = d.slice(0, 7), on = D.重大事项.filter(x => x.分组 === '回购' && x.开始日 < m && (live(x) || x.结束日 >= m)), l = annsIn(m + '-01', nthTrade(m, 3), /回购.*进展/); return l.length ? seenAnn(l) : !on.length ? null : d > nthTrade(m, 3) ? mine_('在回购期内，但前 3 个交易日没有看到进展公告', '#' + on[0].唯一编号) : mine_(`要在 ${md(nthTrade(m, 3))}前披露`, '#' + on[0].唯一编号); },
  'RH-23': d => { const m = addMonth(d, -1), l = annsIn(m + '-01', monthEnd(m)), n = l.filter(a => !a.公告编号); return didIt(`${+m.slice(5)} 月 ${l.length} 份都收了${n.length ? `，${n.length} 份原文上没有编号` : '，编号齐全'}`, '#announcements'); },
  'RH-24': d => { const w = windows(d.slice(0, 7) + '-01').filter(x => x.a <= monthEnd(addMonth(d, 1))); return didIt(w.length ? w.map(x => `${x.c.标题.replace(/^披露 /, '')}：${md(x.a)}至 ${md(x.b)}`).join('；') : '这个月和下个月没有窗口期', '#calendar'); },
  'RH-25': d => ['01', '04', '07', '10'].includes(d.slice(5, 7)) ? mine_('这个月要判断要不要发业绩预告，数字要问财务', '#finance') : null,
  'RH-27': d => READONLY ? null : didIt(`工作日志里投资者关系 ${D.日志.filter(x => x.台账 === '投资者关系' && x.日期.startsWith(d.slice(0, 7))).length} 条，e 互动收录 ${D.舆情.filter(x => x.类型 === 'e 互动' && x.日期.startsWith(d.slice(0, 7))).length} 条，都进了台账`, '#ledger?n=' + encodeURIComponent('投资者关系')),
  'RH-28': d => { const l = endsIn(d.slice(0, 7) + '-01', monthEnd(addMonth(d, 1)), ['担保', '担保授权']), g = D.存量义务.filter(o => o.标签 === '担保授权' && o.状态 === '履行中').length; return didIt(`担保部分：在履行 ${g} 项，下月底前到期 ${l.length} 项。资金占用要问财务，在“一次问齐”里`, '#duties'); },
  'RH-31': d => { if (!newsOK('监管', d.slice(0, 7) + '-01')) return notYet(NEWS.时间 ? '这个月的没有存全' : '还没有取过监管动态'); const l = newsIn('监管', d.slice(0, 7) + '-01', monthEnd(d.slice(0, 7))).filter(x => /规则|征求意见|指引|办法/.test(x.栏目 + x.标题)); return didIt(l.length ? `这个月 ${l.length} 条，最近一条：${cut(l[0].标题, 40)}` : '这个月上交所没有发新规则', '#news'); },
  'RH-32': () => READONLY ? null : didIt('公开的部分自动归好了，内部的跟着工作日志走', '#ledger'),
  'RH-35': d => { const m = addMonth(d, 1), l = soonIn(m + '-01', monthEnd(m)); return didIt(`${+m.slice(5)} 月 ${l.length} 件：${cut(l.slice(0, 3).map(x => `${md(x[0])} ${x[3]}`).join('；'), 100)}`, '#calendar'); },
  'RH-36': d => { const m = d.slice(0, 7); return READONLY ? null : byBrief('月末', m + '-01', monthEnd(m)) || notYet('月末晚上自动写'); },
  'RH-37': d => { const l = D.存量义务.filter(o => o.标签 === '公开承诺' && o.状态 === '履行中'), e = l.filter(o => isDate(o.到期日) && o.到期日 <= addDay(monthEnd(d.slice(0, 7)), 90)); return didIt(`承诺 ${l.length} 项在履行，3 个月内到期 ${e.length} 项。持股变动按公告更新`, '#duties?tag=' + encodeURIComponent('公开承诺')); },
  'RH-39': d => { const y = d.slice(0, 4), q = quarter(d); return seenAnn(annsIn(`${y}-${q === 2 ? '04-01' : '10-01'}`, `${y}-${q === 2 ? '04-30' : '10-31'}`, q === 2 ? /第一季度报告/ : /第三季度报告/)) || mine_('还没有看到季报', '#calendar'); },
  'RH-42': () => { const l = D.存量义务.filter(o => o.状态 === '履行中'); return didIt(`授权、协议、回购类 ${l.filter(o => ['授权到期', '回购增持', '公司治理'].includes(o.标签)).length} 项在履行，按公告更新`, '#duties'); },
  'RH-44': d => { const y = d.slice(0, 4), q = quarter(d), a = `${y}-${pad2(q * 3 - 2)}-01`, b = monthEnd(`${y}-${pad2(q * 3)}`), l = annsIn(a, b, /更正|补充公告|问询|监管函|警示/); return didIt(l.length ? `更正、补充、问询类 ${l.length} 份：${cut(l.slice(0, 2).map(x => short(x.标题)).join('；'), 70)}` : '这一季没有更正、补充和问询类公告', '#announcements'); },
  'RH-50': d => { const y = d.slice(0, 4), a = annsIn(y + '-01-15', y + '-04-30', /年年度报告/), b = annsIn(y + '-04-01', y + '-04-30', /第一季度报告/); return a.length && b.length ? didIt(`年报 ${md(a.at(-1).公告披露日)}，一季报 ${md(b.at(-1).公告披露日)}`, '#' + a.at(-1).唯一编号) : null; },
  'RH-57': () => didIt('评价期到 6 月 30 日截止，上一年度的公告都在公告库里', '#announcements'),
  'RH-60': d => { const y = d.slice(0, 4); return seenAnn(annsIn(y + '-07-15', y + '-10-31', /(半年度|中期|前三季度).*(利润分配|权益分派)/)) || (iso(now()) > y + '-10-31' ? didIt('没有看到中期分红的公告') : null); },
  'RH-64': () => READONLY ? null : didIt('台账随时能导出成表格', '#ledger')
};
for (const [id, [re, a, b]] of Object.entries(PROOF)) AUTO[id] = d => { const y = d.slice(0, 4), l = annsIn(`${y}-${a}`, `${y}-${b}`, re); return seenAnn(l) || (iso(now()) > `${y}-${b}` && ['RH-46', 'RH-58'].includes(id) ? didIt('期限已过，没有看到业绩预告公告') : null); };
// 都是去问别的部门的，合成一次问齐
const ASK = { 每月: ['RH-20', 'RH-26', 'RH-29', 'RH-30'], 每季: ['RH-40', 'RH-43', 'RH-45'] };
const ASK_TEXT = { 每月: '各位好，月初例行问一次上个月的情况，有就回我一句，没有也说一声：\n1. 业务和法务：新签或变更的大额合同、对外投资、资产买卖，有没有？\n2. 财务：有没有和关联方之间的资金往来、代垫款项、资金拆借？新增担保和到期担保？\n3. 财务：募集资金专户的流水、闲置资金理财、项目进度。\n4. 法务：新的诉讼、仲裁、行政处罚、账户或股权冻结。\n5. 人事和行政：大额政府补助、重要人事变动。\n麻烦在 5 日前回复。', 每季: '各位好，季末例行核对，麻烦回一下：\n1. 财务：今年日常关联交易实际发生额，和年初预计的额度差多少？\n2. 财务：本季度的收入、利润，和已经发过的业绩预告、临时公告里的数字对不对得上？\n3. 董事、高管和大股东：本季度持股有没有变动？\n麻烦在季末前回复。' };

// 一条清单在 d 这个周期的情况。自己勾过的照旧算做完；程序做的不用勾
function howIs(r, t, d) {
  if (t && ticked(r.唯一编号, t.key)) return { st: '你做完' };
  const f = AUTO[r.唯一编号]; if (!f) return { st: '你' };
  const v = f(d), past_ = d < iso(now()) && t && t.due < iso(now());
  if (!v) return r.周期 === '每年' ? { st: '你' } : { st: '没有' };
  return v.st === '等着' && past_ ? { st: '没有' } : v;
}
// 到 d 这一天该出现的事。已经过去的周期，只列公开记录能看出来的
const inTurn = (l, d) => { const t0 = iso(now()); return l.map(r => ({ r, t: turn(r, d) })).filter(x => x.t).map(x => ({ ...x, v: howIs(x.r, x.t, d) })).filter(x => x.v.st !== '没有' && !(x.v.st === '你' && x.t.due < (READONLY ? t0 : SET.开始使用日 || t0))); };
const onDay = d => inTurn(beats(), d).filter(({ r, t }) => t.from <= d && (r.周期 !== '每年' || t.due.slice(0, 7) === d.slice(0, 7)));

/* ---------- 一条清单 ---------- */
const goTo = p => { if (!p) return ''; const [h, k] = p.split(':'); return h === 'brief' ? '#brief' : h === 'log' ? (READONLY ? '' : `#log${k ? `?book=${encodeURIComponent(k)}` : ''}`) : h === 'ledger' && READONLY ? '' : '#' + h; };
const PAGE_NAME = { brief: '信息简报', quote: '股价行情', log: '工作日志', todos: '待办', announcements: '公告', duties: '存量义务', calendar: '节点日历', ledger: '台账', matters: '重大事项', laws: '法规目录', amounts: '参考金额', news: '监管动态', guides: '合规场景', finance: '财务' };
const dueSay = ({ r, t }) => !t ? '' : r.周期 === '每日' ? (/:/.test(r.期限) ? `${r.期限} 前` : '') : `${md(t.due)}前`;
function beat(x, d, showDue = true) {
  const { r, t, v, ids } = x, fin = v?.st === '你做完', late = t && !fin && t.due < iso(now()), h = v?.href || goTo(r.相关页面), id = `k-${r.唯一编号}`;
  const box = READONLY || !t ? '' : `<input type="checkbox" id="${id}" data-tick="${(ids || [r.唯一编号]).join()}" data-key="${esc(t.key)}"${fin ? ' checked' : ''}>`, when = showDue ? dueSay(x) : '';
  return `<li class="${fin ? 'done' : ''}">${box}<div><${box ? `label for="${id}"` : 'b'} class="t">${esc(r.动作)}</${box ? 'label' : 'b'}>${when ? `<em class="${late ? 'bad' : ''}">${when}</em>` : ''}${v?.say ? `<p class="why">${esc(v.say)}</p>` : ''}<p>${esc(r.具体做什么)}</p><p class="lk">${r.依据 ? open('节奏', r.唯一编号, esc(r.依据)) : ''}${h && !ids && !(h.startsWith('#log') && !READONLY) ? `<a class="src" href="${h}">${v?.href ? '去看' : `去${PAGE_NAME[r.相关页面.split(':')[0]] || '看'}`}</a>` : ''}${ids ? `<button class="link" data-asktext="${r.周期}">复制要问的话</button>` : ''}${READONLY ? '' : `<button class="link" data-note="${ids ? ids[0] : r.唯一编号}">记一笔</button>`}</p></div></li>`;
}
// 要你做的：问别的部门的几条合成一条，勾一次就都算做完
function yours(l) {
  const mine = l.filter(x => ['你', '你做完'].includes(x.v.st)), o = [];
  for (const x of mine) {
    const g = ASK[x.r.周期]; if (READONLY || !g?.includes(x.r.唯一编号)) { o.push(x); continue; }
    if (o.some(y => y.ids && y.r.周期 === x.r.周期)) continue;
    const all = mine.filter(y => g.includes(y.r.唯一编号)); if (all.length < 2) { o.push(x); continue; }
    o.push({ ids: all.map(y => y.r.唯一编号), t: all.reduce((a, b) => a.t.due > b.t.due ? a : b).t, v: { st: all.every(y => y.v.st === '你做完') ? '你做完' : '你' }, r: { ...x.r, 动作: x.r.周期 === '每月' ? '一次问齐各部门上个月的事' : '季末一次问齐', 具体做什么: all.map(y => y.r.动作).join('、'), 依据: '', 相关页面: '' } });
  }
  return o;
}
const autoRow = x => `<li><span class="mk${x.v.st === '做好' ? ' on' : ''}" title="${x.v.st === '做好' ? '已经做好' : '还没到时候'}"></span><div><b>${esc(x.r.动作)}</b><p>${esc(x.v.say)}</p></div>${x.v.href ? `<a class="src" href="${x.v.href}">看</a>` : `<span class="quiet">${x.v.st === '等着' ? '等着' : ''}</span>`}</li>`;
const TAGGED = { 每日: '', 每周: '这一周', 每月: '这个月', 每季: '这一季', 每年: '今年这个月' };
// 两块：上面要你做的，下面程序已经做好的
function twoParts(l, d) {
  const me = yours(l), auto = l.filter(x => ['做好', '等着'].includes(x.v.st)), left_ = me.filter(x => x.v.st === '你'), by = g => groupBy(g, x => x.r.周期).map(([k, a]) => [TAGGED[k] ?? k, a]);
  return `<section><div class="sec"><h2>${READONLY ? '要人来做的' : '要你做的'}</h2><span class="quiet">${me.length ? READONLY ? `${me.length} 件` : `${me.length} 件，做完 ${me.length - left_.length} 件` : ''}</span></div>${me.length ? by(me).map(([k, a]) => `${k ? `<h3 class="mini-h">${k}</h3>` : ''}<ul class="chk box">${a.sort((x, y) => x.t.due.localeCompare(y.t.due) || x.r.顺序 - y.r.顺序).map(x => beat(x, d)).join('')}</ul>`).join('') : `<p class="quiet">${isTrade(d) || !l.length ? '没有要你做的。' : '休市，没有每天要做的事。'}</p>`}</section>
  <section><div class="sec"><h2>程序自己做的</h2><span class="quiet">${auto.length ? `${auto.filter(x => x.v.st === '做好').length} / ${auto.length} 做好，不用你勾` : ''}</span></div>${auto.length ? `<ul class="auto box">${auto.map(autoRow).join('')}</ul>` : '<p class="quiet">没有。</p>'}</section>`;
}
const beatCol = (key, icon, name, list, d, note = '') => list.length ? `<section class="col"><div class="ch">${ic(icon)}<span>${esc(name)}</span><b>${list.length}</b></div>${note}<ul class="chk">${list.map(x => beat(x, d)).join('')}</ul></section>` : '';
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
  const f = F('rh'), t = f.t || TAB_OF[rec('节奏', id)?.周期] || '今天', d = isDate(f.d) ? f.d : iso(now());
  const nav = (a, b, label) => `<div class="step"><a href="#rhythm?t=${encodeURIComponent(t)}&d=${a}" aria-label="前一个">${ic('next')}</a><b>${label}</b><a href="#rhythm?t=${encodeURIComponent(t)}&d=${b}" aria-label="后一个">${ic('next')}</a>${d === iso(now()) ? '' : `<a class="src" href="#rhythm?t=${encodeURIComponent(t)}">回到今天</a>`}</div>`;
  if (t === '提交时段') return rTabs(t) + `<p class="now">${slotNow()}</p>` + slots();
  if (t === '事件触发') return rTabs(t) + `<p class="quiet" style="margin-bottom:16px">不看日历，出了事就照着做。${READONLY ? '' : '点“记一次”，会把这几步放进一条新的工作日志。'}</p>` + cols(groupBy(beats().filter(r => r.周期 === '事件'), r => r.时段).map(([k, l]) => beatCol('e' + k, 'flag', k, l.map(r => ({ r })), d, READONLY ? '' : `<button class="rest" data-case="${esc(k)}">记一次</button>`)));
  if (t === '全年') return rTabs(t) + yearView(f);
  if (t === '今天') return rTabs(t) + `<div class="lead2">${nav(addDay(d, -1), addDay(d, 1), `${md(d)} ${week(d)}`)}</div>${d === iso(now()) ? `<p class="now">${slotNow()}　<a class="src" href="#rhythm?t=${encodeURIComponent('提交时段')}">全部时段</a></p>` : ''}` + twoParts(onDay(d), d);
  const P = { 本周: ['每周', addDay(d, -7), addDay(d, 7), `${md(monday(d))}至 ${md(addDay(monday(d), 6))}`], 本月: ['每月', addMonth(d, -1) + '-01', addMonth(d, 1) + '-01', `${d.slice(0, 4)} 年 ${+d.slice(5, 7)} 月`], 本季: ['每季', addMonth(d, -3) + '-01', addMonth(d, 3) + '-01', `${d.slice(0, 4)} 年第 ${quarter(d)} 季度`] }[t] || ['每周', d, d, ''];
  return rTabs(t) + `<div class="lead2">${nav(P[1], P[2], P[3])}</div>` + twoParts(inTurn(beats().filter(r => r.周期 === P[0]), d), d);
}
// 节点、义务、待办和工作日志里有日期的，合在一起排
function soonIn(a, b) {
  const ok = w => isDate(w) && w >= a && w <= b, L = [];
  D.日历节点.forEach(c => { if (isOn(c) && ok(c.节点日期)) L.push([c.节点日期, '日历节点', c.唯一编号, c.标题]); });
  D.存量义务.forEach(o => { if (['履行中', '待核实'].includes(o.状态) && ok(o.到期日)) L.push([o.到期日, '存量义务', o.唯一编号, o.标题]); });
  D.待办.forEach(w => { if (isOn(w) && !w.关联记录 && ok(w.截止日)) L.push([w.截止日, '待办', w.唯一编号, w.标题]); });
  (D.日志 || []).forEach(x => { if (x.处理状态 === '待办' && ok(x.责任时点)) L.push([x.责任时点, '日志', x.唯一编号, x.需动作 || x.标题]); });
  return L.sort((a, b) => a[0].localeCompare(b[0]));
}
function yearView(f) {
  const cur = iso(now()), y = f.y || cur.slice(0, 4), Y = beats().filter(r => r.周期 === '每年'), ys = uniq([...(READONLY ? [] : ['2025']), '2026', cur.slice(0, 4), String(+cur.slice(0, 4) + 1), y]).sort();
  return `<div class="lead2"><div class="seg" role="group">${ys.map(v => `<a href="#rhythm?t=${encodeURIComponent('全年')}&y=${v}"${v === y ? ' aria-current="true"' : ''}>${v} 年</a>`).join('')}</div><span class="quiet">圆点是节点日历里的日期。实心方块是公告里已经看到办完的</span></div><div class="year">${Array.from({ length: 12 }, (_, i) => {
    const m = `${y}-${pad2(i + 1)}`, l = inTurn(Y.filter(r => parseInt(r.时段) === i + 1), m + '-15'), n = D.日历节点.filter(c => c.状态 !== '已取消' && c.节点日期.startsWith(m)), me = yours(l), auto = l.filter(x => x.v.st === '做好');
    return `<section class="mon${m === cur.slice(0, 7) ? ' at' : ''}"><h3>${i + 1} 月</h3>${n.length ? `<ul class="pts">${n.map(c => `<li><span class="num">${+c.节点日期.slice(8)} 日</span>${open('日历节点', c.唯一编号, esc(c.标题))}</li>`).join('')}</ul>` : ''}${auto.length ? `<ul class="auto">${auto.map(autoRow).join('')}</ul>` : ''}<ul class="chk">${me.map(x => beat(x, m + '-15', false)).join('')}</ul>${n.length + l.length ? '' : '<p class="quiet none">没有记录。</p>'}</section>`;
  }).join('')}</div>`;
}
// 首页“要你做的”：清单里轮到的，加上到期和快到期的待办，合成一张单子
function mineToday() {
  const d = iso(now()), l = yours(onDay(d)).filter(x => x.v.st === '你'), auto = onDay(d).filter(x => x.v.st === '做好'), todo = D.待办.filter(w => isOn(w) && w.类型 === '待办' && isDate(w.截止日) && daysTo(w.截止日) <= 7), rank = x => x.t.due < d ? 0 : x.r.周期 === '每日' ? 1 : 2;
  const logs = (D.日志 || []).filter(x => x.处理状态 === '待办' && isDate(x.责任时点) && daysTo(x.责任时点) <= 7).map(x => `<li><span class="mk"></span><div>${open('日志', x.唯一编号, esc(x.需动作 || x.标题))}<div class="sub">${md(x.责任时点)}，${left(x.责任时点)}，来自工作日志</div></div></li>`);
  const L = [...todo.sort((a, b) => a.截止日.localeCompare(b.截止日)).map(todoItem), ...logs, ...l.sort((a, b) => rank(a) - rank(b) || a.t.due.localeCompare(b.t.due)).map(x => `<li><input type="checkbox" data-tick="${(x.ids || [x.r.唯一编号]).join()}" data-key="${esc(x.t.key)}" aria-label="做完 ${esc(x.r.动作)}"><div>${x.ids ? `<b class="t">${esc(x.r.动作)}</b>` : open('节奏', x.r.唯一编号, esc(x.r.动作))}<div class="sub">${esc([dueSay(x), x.v.say || x.r.具体做什么].filter(Boolean).join('，'))}</div></div></li>`)];
  return [L, auto.length];
}
