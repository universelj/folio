# 上市公司公开资料工作台

个人整理，非公司官方网站，不构成投资建议，以公告原文为准。

- 内容：一家上市公司的公司概况、关联主体、重大事项时间线、公告、公开节点、债券概览和相关规则要点。
- 范围：只收录看过原文的公开信息，每条附原文链接和最后核验日。没有看到后续公告的，只表示在已检索的公开渠道中未发现后续披露。
- 数据截止日期：见 `data/meta.json`。

## 文件

| 文件 | 内容 |
|---|---|
| `index.html`、`assets/` | 网页代码，不含数据 |
| `data/meta.json` | 标题、声明、数据截至日期 |
| `data/company.json` | 公司概况 |
| `data/entities.json` | 关联主体 |
| `data/matters.json`、`data/timeline.json` | 重大事项和时间线 |
| `data/announcements.json` | 公告 |
| `data/calendar.json`、`data/history.json` | 公开节点、往年披露日期 |
| `data/bonds.json` | 债券 |
| `data/rules.json` | 规则要点 |

网页是纯静态的，只读，网页代码不收集访问者信息。页面声明了不希望被搜索引擎收录，但这不等于保密：知道网址的人都能打开。
