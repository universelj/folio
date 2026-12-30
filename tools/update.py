# 每天自动更新行情和新公告。只用 Python 自带的功能，不装任何东西。
# 写四个文件：data/quotes.json 行情，data/new.json 新公告，data/news.json 同行公告和监管动态，data/watch.json 质押等公开登记信息和本次运行结果。
# 只取每天收盘后的数据，不取盘中价格。取不到就保留原来的数据，并把原因写进 watch.json。
import datetime as dt, html, json, os, re, sys, time, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36'
CST = dt.timezone(dt.timedelta(hours=8)); NOW = dt.datetime.now(CST); PAUSE = 2
CODES = [('600673', 'sh', '东阳光'), ('000001', 'sh', '上证指数'), ('399001', 'sz', '深证成指'), ('399006', 'sz', '创业板指')]
START = '2024-01-01'

def path(n): return os.path.join(ROOT, 'data', n)
def read(n, d):
    try:
        with open(path(n), encoding='utf-8') as f: return json.load(f)
    except (OSError, ValueError): return d
def write(n, v, rows=False):
    with open(path(n), 'w', encoding='utf-8') as f:
        f.write('[\n' + ',\n'.join(json.dumps(x, ensure_ascii=False) for x in v) + '\n]\n' if rows else json.dumps(v, ensure_ascii=False, separators=(',', ':')) + '\n')
def get(url, data=None, ref=None):
    h = {'User-Agent': AGENT}
    if ref: h['Referer'] = ref
    req = urllib.request.Request(url, urllib.parse.urlencode(data).encode() if data else None, h)
    with urllib.request.urlopen(req, timeout=25) as r: return json.loads(r.read().decode('utf-8'))
def why(e):
    if isinstance(e, urllib.error.HTTPError): return f'网站返回错误 {e.code}'
    if isinstance(e, (OSError, TimeoutError)): return '连不上网站'
    return '返回的内容认不出来'

# ---------- 行情 ----------
# 每行：日期、开盘、最高、最低、收盘、成交量（股）、成交额（元）、涨跌额、涨跌幅（%）
def from_sse(code, mk, beg):
    if mk != 'sh': raise ValueError('上交所没有深圳指数')
    j = get(f'https://yunhq.sse.com.cn:32042/v1/sh1/dayk/{code}?begin=-{days(beg)}&end=-1&select=date,open,high,low,close,volume,amount', ref='https://www.sse.com.cn/')
    return [[f'{str(k[0])[:4]}-{str(k[0])[4:6]}-{str(k[0])[6:8]}', *map(float, k[1:7])] for k in j['kline']]
def from_em(code, mk, beg):
    j = get(f"https://push2his.eastmoney.com/api/qt/stock/kline/get?secid={1 if mk == 'sh' else 0}.{code}&klt=101&fqt=0&beg={beg.replace('-', '')}&end=20500101&fields1=f1,f2,f3&fields2=f51,f52,f53,f54,f55,f56,f57,f58,f59,f60,f61", ref='https://quote.eastmoney.com/')
    o = []
    for l in j['data']['klines']:
        p = l.split(',')
        o.append([p[0], float(p[1]), float(p[3]), float(p[4]), float(p[2]), float(p[5]) * 100, float(p[6]), float(p[9]), float(p[8])])
    return o
def from_tx(code, mk, beg):
    j = get(f'https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param={mk}{code},day,{beg},,640,', ref='https://gu.qq.com/')
    return [[p[0], float(p[1]), float(p[3]), float(p[4]), float(p[2]), float(p[5]) * 100, None] for p in j['data'][mk + code]['day']]
SOURCES = [('上海证券交易所', from_sse), ('东方财富', from_em), ('腾讯证券', from_tx)]
def days(beg): return max(10, (NOW.date() - dt.date.fromisoformat(beg)).days * 5 // 7 + 5)

def check(rows):
    if not rows: raise ValueError('没有数据')
    for r in rows:
        dt.date.fromisoformat(r[0])
        if not (0 < r[3] <= min(r[1], r[4]) and max(r[1], r[4]) <= r[2]): raise ValueError('价格前后对不上')
    return rows

def quotes(log):
    old = read('quotes.json', {}); have = old.get('行情', {}); done = NOW.strftime('%H:%M') >= '15:30'; ok = True
    last = {k: v['日线'][-1][0] for k, v in have.items() if v.get('日线')}
    if '--全部' not in sys.argv and len(last) == len(CODES) and set(last.values()) == {NOW.strftime('%Y-%m-%d')}: print('当天行情已经有了，这次不取'); return False
    out = {}
    for code, mk, name in CODES:
        cur = have.get(mk + code, {}); rows = {r[0]: r for r in cur.get('日线', [])}
        beg = (dt.date.fromisoformat(max(rows)) - dt.timedelta(days=15)).isoformat() if rows and '--全部' not in sys.argv else START
        fails, used = [], ''
        for sname, fn in SOURCES:
            if mk == 'sz' and fn is from_sse: continue
            try: new = check(fn(code, mk, beg)); used = sname
            except Exception as e: fails.append(f'{sname}：{why(e)}'); print(name, sname, repr(e)[:200]); time.sleep(PAUSE); continue
            break
        time.sleep(PAUSE)
        if not used:
            ok = False; log.append(f'{name}没有更新（{"；".join(fails)}）'); out[mk + code] = cur; continue
        # 上交所不给涨跌额。除权除息日不能直接减前一天收盘价，所以再问一次东方财富，两边收盘价一致才用它的涨跌
        if used == '上海证券交易所':
            try:
                em = {r[0]: r for r in check(from_em(code, mk, beg))}; same = 0
                for i, r in enumerate(new):
                    e = em.get(r[0])
                    if e and abs(e[4] - r[4]) < 0.011: new[i] = r + e[7:9]; same += 1
                print(name, '和东方财富核对', same, '天收盘价一致，', len([r for r in new if r[0] in em]) - same, '天不一致')
            except Exception as e: print(name, '没有做第二来源核对', repr(e)[:120])
            time.sleep(PAUSE)
        for r in new:
            if r[0] < START or r[0] > NOW.date().isoformat() or (r[0] == NOW.date().isoformat() and not done): continue
            o = rows.get(r[0]); r = r + [None] * (9 - len(r))
            if o and r[6] is None and o[4] == r[4]: r[6] = o[6]
            rows[r[0]] = r
        l = [rows[k] for k in sorted(rows)]
        for i, r in enumerate(l): # 有的来源不给涨跌，用前一天收盘价算
            if r[7] is None and i and r[0] not in cur.get('除权', {}): r[7] = round(r[4] - l[i - 1][4], 4); r[8] = round((r[4] / l[i - 1][4] - 1) * 100, 2)
        out[mk + code] = {'名称': name, '来源': used, '日线': l}
        print(name, used, len(new), '行，最新', l[-1])
    # 除权除息日的涨跌要按除权参考价算，来源里给的是直接相减的数，所以这一天不显示涨跌
    ex = have.get('sh600673', {}).get('除权', {})
    try:
        for r in get('https://www.cninfo.com.cn/data20/companyOverview/getCompanyHisDividend?scode=600673', ref='https://www.cninfo.com.cn/')['data']['records'] or []:
            if r.get('F020D') and r['F020D'] >= START: ex[r['F020D']] = r['F007V']
    except Exception as e: print('分红', repr(e)[:120])
    if out.get('sh600673'):
        out['sh600673']['除权'] = ex
        for r in out['sh600673']['日线']:
            if r[0] in ex: r[7] = r[8] = None
    if any(out.values()): write('quotes.json', {'更新时间': NOW.strftime('%Y-%m-%d %H:%M'), '行情': out})
    return ok

# ---------- 新公告 ----------
def norm(t): return re.sub(r'[\s　:：()（）\-—－“”"《》、，,。.]', '', t).removeprefix('东阳光')
def announcements(log):
    known = read('announcements.json', []); mine = read('new.json', []); meta = read('meta.json', {}); rules = meta.get('分类规则', [])
    link = {a['原文链接'] for a in known}; key = {norm(a['标题']) + a['公告披露日'] for a in known}
    mine = [a for a in mine if a['原文链接'] not in link and norm(a['标题']) + a['公告披露日'] not in key]
    seen = {a['原文链接'] for a in mine}; live = [m for m in read('matters.json', []) if m['状态'] not in ('已完成', '已终止')]
    last = max([a['公告披露日'] for a in known + mine] or [START]); frm = (dt.date.fromisoformat(last) - dt.timedelta(days=10)).isoformat(); to = (NOW.date() + dt.timedelta(days=5)).isoformat()
    page, got = 1, []
    try:
        while page <= 10:
            j = get('https://www.cninfo.com.cn/new/hisAnnouncement/query', {'pageNum': page, 'pageSize': 30, 'column': 'sse', 'tabName': 'fulltext', 'plate': '', 'stock': '600673,gssh0600673', 'searchkey': '', 'secid': '', 'category': '', 'trade': '', 'seDate': f'{frm}~{to}', 'sortName': '', 'sortType': '', 'isHLtitle': 'true'})
            got += j['announcements'] or []
            if len(got) >= j['totalAnnouncement'] or not j['announcements']: break
            page += 1; time.sleep(PAUSE)
    except Exception as e:
        print('公告', repr(e)[:200]); log.append(f'公告没有更新（巨潮资讯网：{why(e)}）'); return False
    n = 0
    for a in got:
        u = 'https://static.cninfo.com.cn/' + a['adjunctUrl'].lstrip('/'); t = html.unescape(re.sub(r'<[^>]*>', '', a['announcementTitle'])).strip(); d = dt.datetime.fromtimestamp(a['announcementTime'] / 1000, CST).strftime('%Y-%m-%d')
        if u in link or u in seen or norm(t) + d in key: continue
        kind, group = next(((r['类别'], r['事项分组']) for r in rules for w in re.split('[、，, ]', r['关键词']) if w and w in t), ('其他', ''))
        m = [x['唯一编号'] for x in live if group and x['分组'] == group]
        mine.append({'唯一编号': f"A-{a['announcementId']}", '标题': t, '公告披露日': d, '公告编号': '', '类别': kind, '所属事项': m if len(m) == 1 else [], '状态': '有效', '状态说明': '', '前序公告': [], '原文链接': u, '来源': '巨潮资讯网', '核验程度': '待核实', '最后核验日': '', '收录状态': '已确认', '自动收录': NOW.strftime('%Y-%m-%d %H:%M')}); n += 1
    mine.sort(key=lambda a: a['公告披露日'], reverse=True); write('new.json', mine, True); print('公告：查到', len(got), '份，新增', n, '份')
    return True

# ---------- 股份质押登记信息（巨潮资讯网的公开资料页） ----------
def pledge(log):
    try:
        l = None
        for i in range(3): # 有时会返回空的，等一下再试
            l = get('https://www.cninfo.com.cn/data20/stockholderCapital/getEquityPledge?scode=600673', ref='https://www.cninfo.com.cn/new/disclosure/stock?stockCode=600673&orgId=gssh0600673')['data']['records']
            if l: break
            time.sleep(5)
        cut = (NOW.date() - dt.timedelta(days=90)).isoformat()
        o = [{'公告日': r['DECLAREDATE'], '股东': r['F001V'], '内容': r['F008V']} for r in l if r['DECLAREDATE'] >= cut]
        print('质押：近 90 天', len(o), '条'); return o
    except Exception as e:
        print('质押', repr(e)[:200]); log.append(f'质押登记信息没有更新（巨潮资讯网：{why(e)}）'); return None

# ---------- 同行公告（巨潮资讯网）和上交所的规则、监管动态、新闻 ----------
SSE = 'https://www.sse.com.cn'
FEEDS = [('主板业务规则', '/lawandrules/sselawsrules2025/stocks/mainipo/s_list.shtml'), ('监管动态', '/regulation/supervision/dynamic/s_list.shtml'), ('公开征求意见', '/lawandrules/publicadvice/s_list.shtml'), ('上交所新闻', '/aboutus/mediacenter/hotandd/s_list.shtml')]
def feed(kind, page):
    with urllib.request.urlopen(urllib.request.Request(SSE + page, headers={'User-Agent': AGENT}), timeout=25) as r: t = r.read().decode('utf-8', 'replace')
    if '@memo@' in t: rows = [(p[1], p[3], p[2]) for p in (x.split('@memo@') for x in t[t.index('id="sourceHtml"'):].split('@doc@')) if len(p) >= 4]
    else: rows = [(a, c, b) for a, b, c in re.findall(r'(?s)<dd>\s*<span>\s*(\d{4}-\d{2}-\d{2})\s*</span>\s*<a[^>]*href="([^"]+)"[^>]*>(.*?)</a>', t)]
    o = []
    for d, name, u in rows:
        d, u, name = d.strip(), u.strip(), ' '.join(html.unescape(re.sub(r'<[^>]*>', '', name)).split())
        if u.startswith('/'): u = SSE + u.removeprefix('/sse')
        if re.fullmatch(r'\d{4}-\d{2}-\d{2}', d) and name and u.startswith(SSE + '/'): o.append({'日期': d, '标题': name, '原文链接': u, '栏目': kind})
    if not o: raise ValueError('网页改版了')
    return o
def merge(new, old, days_):
    cut = (NOW.date() - dt.timedelta(days=days_)).isoformat(); seen, o = set(), []
    for x in new + old:
        if x['原文链接'] not in seen and x['日期'] >= cut: seen.add(x['原文链接']); o.append(x)
    return sorted(o, key=lambda x: x['日期'], reverse=True)
def news(log):
    n = read('news.json', {})
    if n.get('时间', '')[:13] == NOW.strftime('%Y-%m-%d %H'): return
    got, fail, org = [], {}, n.get('编号') or {}
    for kind, page in FEEDS:
        try: got += feed(kind, page)
        except Exception as e: fail[kind] = why(e); print(kind, repr(e)[:160])
        time.sleep(PAUSE)
    names = read('meta.json', {}).get('设置', {}).get('同行公司', ''); codes = re.findall(r'\d{6}', names); peer = []
    try:
        if any(c not in org for c in codes): org = {x['code']: x['orgId'] for x in get('https://www.cninfo.com.cn/new/data/szse_stock.json')['stockList'] if x['code'] in codes}; time.sleep(PAUSE)
        page = 1
        while codes and page <= 10:
            j = get('https://www.cninfo.com.cn/new/hisAnnouncement/query', {'pageNum': page, 'pageSize': 30, 'column': 'szse', 'tabName': 'fulltext', 'plate': '', 'stock': ';'.join(f'{c},{org[c]}' for c in codes if c in org), 'searchkey': '', 'secid': '', 'category': '', 'trade': '', 'seDate': f"{(NOW.date() - dt.timedelta(days=45)).isoformat()}~{(NOW.date() + dt.timedelta(days=5)).isoformat()}", 'sortName': '', 'sortType': '', 'isHLtitle': 'true'})
            clean = lambda s: html.unescape(re.sub(r'<[^>]*>', '', s)).strip()
            peer += [{'日期': dt.datetime.fromtimestamp(a['announcementTime'] / 1000, CST).strftime('%Y-%m-%d'), '标题': clean(a['announcementTitle']), '原文链接': 'https://static.cninfo.com.cn/' + a['adjunctUrl'].lstrip('/'), '栏目': clean(a['secName'])} for a in j['announcements'] or []]
            if len(peer) >= j['totalAnnouncement'] or not j['announcements']: break
            page += 1; time.sleep(PAUSE)
    except Exception as e: fail['同行公告'] = why(e); print('同行', repr(e)[:160])
    write('news.json', {'时间': NOW.strftime('%Y-%m-%d %H:%M'), '监管': merge(got, n.get('监管') or [], 365), '同行': merge(peer, [x for x in n.get('同行') or [] if x['栏目'] in names], 100), '编号': org, '没成功': fail})
    print('监管', len(got), '条，同行', len(peer), '份'); log += [f'{k}没有更新（{v}）' for k, v in fail.items()]

if __name__ == '__main__':
    log = []; w = read('watch.json', {}); t = NOW.strftime('%Y-%m-%d %H:%M')
    if quotes(log): w['行情'] = t
    if announcements(log): w['公告'] = t
    news(log)
    p = pledge(log)
    if p is not None: w['质押'] = t; w['质押登记'] = p
    w['本次运行'] = t; w['没有成功'] = log
    write('watch.json', w); print('\n'.join(log) or '全部成功')
