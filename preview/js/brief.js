'use strict';
// brief.js：信息简报和监管动态。用程序把已经收进来的公开信息按日期归在一起，不用 AI，也不含工作日志。

const LV = t => /立案|处罚|警示|问询|监管函|重大诉讼|诉讼|仲裁|冻结|退市|异常波动|停牌|复牌|控制权|重大资产|重组|业绩预告|预亏|更正|终止|违规/.test(t) ? '高' : /回购|减持|增持|担保|质押|关联交易|分红|利润分配|权益分派|年度报告|季度报告|募集资金|激励|债券|融资券|收购|投资/.test(t) ? '中' : '低';
const lvPill = v => pill(v, v === '高' ? 'stop' : v === '中' ? 'go' : '');
const BK = { 晨报: ['上个交易日之后到今天', -1, 1], 盘后: ['今天和下一个披露日', -1, 1], 周报: ['这一周', -7, 7], 月报: ['这个月', 0, 0] };
const pct = (l, a, b) => { const x = l.find(r => r[DT] === a), y = l.find(r => r[DT] === b); return x && y ? (y[C] / x[C] - 1) * 100 : null; };
const signp = n => n == null ? '—' : sign(n) + '%';

function digest(k, d) {
  const w0 = monday(d), m = d.slice(0, 7);
  const [a, b] = { 晨报: [addDay(stepTrade(d, -1), 1), d], 盘后: [d, stepTrade(d, 1)], 周报: [w0, addDay(w0, 6)], 月报: [m + '-01', monthEnd(m)] }[k];
  const [na, nb] = { 晨报: [d, addDay(d, 7)], 盘后: [addDay(d, 1), addDay(stepTrade(d, 1), 2)], 周报: [addDay(w0, 7), addDay(w0, 13)], 月报: [addMonth(m, 1) + '-01', monthEnd(addMonth(m, 1))] }[k];
  const hit = x => x >= a && x <= b, S = [];
  const mine = D.公告.filter(x => x.收录状态 !== '已忽略' && hit(x.公告披露日)).sort((x, y) => x.公告披露日.localeCompare(y.公告披露日));
  S.push({ name: '本公司公告', items: mine.map(x => ({ date: x.公告披露日, text: short(x.标题), url: x.原文链接, lv: LV(x.标题), t: '公告', id: x.唯一编号, tag: x.收录状态 === '待确认' ? '待确认' : '' })), none: '没有新公告' });
  // 股价：只用收盘数据
  const l = bars('sh600673'), sh = bars('sh000001'), day0 = k === '晨报' ? stepTrade(d, -1) : d, upto = l.filter(r => r[DT] <= (k === '周报' || k === '月报' ? b : day0)), r = upto.at(-1), it = [];
  if (r) {
    it.push({ date: r[DT], text: `收盘 ${px(r[C])} 元，${r[CH] == null ? '除息日不算涨跌' : `较上日 ${signp(r[PC])}`}，成交额 ${bigNum(r[A])}元`, href: '#quote' });
    const base = upto.filter(x => x[DT] < a).at(-1);
    if (['周报', '月报'].includes(k) && base && r[DT] >= a) it.push({ date: r[DT], text: `${k === '周报' ? '本周' : '本月'}累计 ${signp((r[C] / base[C] - 1) * 100)}，同期上证指数 ${signp(pct(sh, base[DT], r[DT]))}`, href: '#quote' });
    if (upto.length > 3) { const p = upto.at(-4), dv = pct(upto, p[DT], r[DT]) - (pct(sh, p[DT], r[DT]) ?? 0), exd = upto.slice(-3).some(x => ex(x[DT])); it.push({ date: r[DT], text: `近 3 个交易日偏离上证指数 ${signp(dv)}，异常波动的线是 ±20%。这是用上证指数粗算的，交易所用的是对应指数${exd ? '；期间有除息，要另外调整' : ''}`, href: '#quote', lv: Math.abs(dv) >= 15 ? '高' : '' }); }
  }
  S.push({ name: '股价', items: it, none: '没有行情数据' });
  const nx = [...D.日历节点.filter(c => isOn(c) && c.节点日期 >= na && c.节点日期 <= nb).map(c => ({ date: c.节点日期, text: c.标题, t: '日历节点', id: c.唯一编号, tag: c.日期性质 })), ...D.存量义务.filter(o => o.状态 === '履行中' && o.到期日 >= na && o.到期日 <= nb).map(o => ({ date: o.到期日, text: `${o.标题}（${o.责任主体}）`, t: '存量义务', id: o.唯一编号, tag: '到期' }))].sort((x, y) => x.date.localeCompare(y.date));
  S.push({ name: { 晨报: '7 天内的节点和到期义务', 盘后: '接下来几天', 周报: '下周', 月报: '下个月' }[k], items: nx, none: '没有' });
  const rule = (NEWS.监管 || []).filter(x => hit(x.日期)), peer = (NEWS.同行 || []).filter(x => hit(x.日期)), big = peer.filter(x => LV(x.标题) !== '低'), few = peer.length > 12 ? big.slice(0, 20) : peer;
  S.push({ name: '规则和监管动态', items: rule.map(x => ({ date: x.日期, text: x.标题, url: x.原文链接, tag: x.栏目 })), none: '上交所官网没有新的', note: NEWS.时间 ? '' : '还没有取过' });
  S.push({ name: '同行公告', items: few.map(x => ({ date: x.日期, text: `${x.栏目}：${x.标题.replace(new RegExp('^' + x.栏目 + '[:：]?'), '')}`, url: x.原文链接, lv: LV(x.标题) })), none: '没有新公告', note: peer.length > few.length ? `共 ${peer.length} 份，只列影响级别中以上的 ${few.length} 份` : '' });
  return { 题: `${{ 晨报: '公开信息晨报', 盘后: '盘后动态', 周报: '公开信息周报', 月报: '公开信息月报' }[k]}`, 段: k === '晨报' || k === '盘后' ? `${d.slice(0, 4)} 年 ${md(d)} ${week(d)}` : k === '周报' ? `${d.slice(0, 4)} 年 ${md(a)}至 ${md(b)}` : `${d.slice(0, 4)} 年 ${+m.slice(5)} 月`, S };
}
function briefing() {
  const f = F('brief'), k = BK[f.k] ? f.k : '晨报', d = isDate(f.d) ? f.d : iso(now()), g = digest(k, d), go = x => `#brief?k=${encodeURIComponent(k)}&d=${x}`;
  const [p, n] = k === '月报' ? [addMonth(d, -1) + '-01', addMonth(d, 1) + '-01'] : k === '周报' ? [addDay(d, -7), addDay(d, 7)] : [stepTrade(d, -1), stepTrade(d, 1)];
  const li = x => `<li><span class="num dim">${md(x.date)}</span><span>${x.t ? open(x.t, x.id, esc(x.text)) : x.url ? out(x.url, esc(x.text), 'open') : `<a class="open" href="${x.href || '#brief'}">${esc(x.text)}</a>`}${x.tag ? ` <span class="sub">${esc(x.tag)}</span>` : ''}</span><span class="r">${x.lv ? lvPill(x.lv) : ''}${x.url && x.t ? out(x.url, '原文') : ''}${READONLY ? '' : `<button class="link" data-keep="${esc(JSON.stringify({ 标题: x.text, 来源: x.url || '', 影响级别: x.lv || '' }))}">记进日志</button>`}</span></li>`;
  return `<div class="tabs">${Object.keys(BK).map(t => `<a href="#brief?k=${encodeURIComponent(t)}"${t === k ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</div><div class="lead2"><div class="step"><a href="${go(p)}" aria-label="前一份">${ic('next')}</a><b>${g.段}</b><a href="${go(n)}" aria-label="后一份">${ic('next')}</a>${d === iso(now()) ? '' : `<a class="src" href="#brief?k=${encodeURIComponent(k)}">回到今天</a>`}</div><div class="btns"><button data-copy="brief">复制文字</button>${READONLY ? '' : '<button data-word="brief">导出 Word</button>'}</div></div>
  ${g.S.map(s => `<section class="bs"><div class="sec"><h2>${s.name}</h2>${s.note ? `<span class="quiet">${s.note}</span>` : ''}</div>${s.items.length ? `<ul class="rows">${s.items.map(li).join('')}</ul>` : `<p class="quiet">${s.none}</p>`}</section>`).join('')}
  <section class="bs"><div class="sec"><h2>舆情和 e 互动</h2></div><p class="quiet">这两样没有能放心自动取数的公开来源，要自己去看：${out('https://sns.sseinfo.com/', '上证 e 互动')}。${READONLY ? '' : `看到要跟进的，<button class="link" data-keep='${esc(JSON.stringify({ 标题: '', 类型: '舆情', 台账: '舆情' }))}'>记一条舆情</button>。`}</p></section>
  <p class="quiet" style="margin-top:28px">高、中、低是程序按标题里的字判断的，只用来排先后。同行名单${READONLY ? '在电脑版设置' : '在<a class="src" href="#settings-source">设置</a>里改'}。</p>`;
}
// 复制和导出都用同一份内容：[{类, 文}]
function briefDoc() {
  const f = F('brief'), g = digest(BK[f.k] ? f.k : '晨报', isDate(f.d) ? f.d : iso(now())), P = [{ 类: '小字', 文: g.段 + '，内容都来自公开信息' }];
  for (const s of g.S) { P.push({ 类: '标题', 文: s.name }); if (!s.items.length) P.push({ 文: s.none }); for (const x of s.items) P.push({ 类: '条目', 文: `${md(x.date)}　${x.lv && x.lv !== '低' ? `【${x.lv}】` : ''}${x.text}${x.url ? `　${x.url}` : ''}` }); }
  return { 标题: g.题, 段: P };
}
const DOCS = { brief: briefDoc };
const docText = x => [x.标题, '', ...x.段.map(p => p.类 === '标题' ? `\n${p.文}` : p.类 === '条目' ? `- ${p.文}` : p.文)].join('\n').replace(/\n{3,}/g, '\n\n');
main.addEventListener('click', async e => { const b = e.target.closest('[data-copy]'); if (!b) return; try { await navigator.clipboard.writeText(docText(DOCS[b.dataset.copy]())); say('已复制'); } catch { say('浏览器没有允许复制，请手动选中'); } });

/* ---------- 监管动态 ---------- */
function newsPage() {
  const f = F('news'), A = [...(NEWS.监管 || []).map(x => ({ ...x, 来自: '上交所' })), ...(NEWS.同行 || []).map(x => ({ ...x, 来自: '同行' }))].sort((a, b) => b.日期.localeCompare(a.日期)), ws = split(f.kw || '');
  const l = A.filter(x => (!f.from || x.来自 === f.from) && (!f.kind || x.栏目 === f.kind) && has(x, ws, ['标题', '栏目'])), fail = Object.entries(NEWS.没成功 || {});
  return gTabs('news') + (fail.length ? `<div class="warn">${fail.map(([k, v]) => esc(`${k}没有更新：${v}`)).join('<br>')}。已有的照常能看。</div>` : '') + bar('news', kwBox('news', '标题或公司'), `${sel('news', 'from', '上交所和同行', ['上交所', '同行'])}${sel('news', 'kind', '全部栏目', uniq(A.filter(x => !f.from || x.来自 === f.from).map(x => x.栏目)))}`, `${l.length} 条`)
    + (l.length ? `<ul class="rows">${l.slice(0, 150).map(x => `<li><span class="num dim">${x.日期.slice(5)}</span><span>${out(x.原文链接, hl(x.标题, ws), 'open')}</span><span class="r">${esc(x.栏目)}</span></li>`).join('')}</ul>${l.length > 150 ? '<p class="quiet" style="margin-top:12px">只列最近 150 条，可以用关键词找更早的。</p>' : ''}` : '<p class="quiet">没有符合条件的。</p>')
    + `<p class="quiet" style="margin-top:20px">${NEWS.时间 ? `更新于 ${esc(NEWS.时间.slice(0, 16))}。` : ''}问询函和纪律处分的清单页要在上交所网站上查：${out('https://www.sse.com.cn/regulation/supervision/inquiries/', '监管问询')}、${out('https://www.sse.com.cn/regulation/supervision/measures/', '监管措施')}。</p>${READONLY ? '' : '<p class="btns"><button data-act="news">现在更新</button></p>'}`;
}
