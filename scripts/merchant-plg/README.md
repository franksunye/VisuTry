# 商家增长漏斗 · #353 / #359

VisuTry `7ff661a678cc454f70409516c8206aacb009742b`。以下为离线复核与试验设计。没有生产样本，不能报告增长、主要流失点或真实转化率。

## 复验

仓库根目录使用 Node 24.2+。不依赖 Prisma 客户端、外网或账户。

```sh
node --test scripts/merchant-plg/cohorts.test.mjs
node scripts/merchant-plg/cohorts.mjs --sql
```

第一条用合成样本复验 168 小时边界、未成熟分母、去重、缺失证据、时序和分群。第二条只打印 SELECT，不建立数据库连接。SQL 依据 Prisma 模型编写，本次没有 PostgreSQL 实跑。正式测量前须在隔离库核对 SELECT 与 Admin 同时间窗的分子、分母，包括重复 A0、参考数据、空集合和窗口外事件。

已有经授权、按该 SELECT 投影的私有快照时，可在受控环境内直接分析。输入为单个 JSON 对象，不附列名或导出整表。真实快照与可重识别的小样本报告不得提交仓库。

```sh
node scripts/merchant-plg/cohorts.mjs < /private/snapshot.json
```

- [选型指南](https://www.visutry.com/en/business/resources/how-to-choose-eyewear-virtual-try-on-software) 第64行链接到 Demo Optical，第102、104行去 Store 与 Pricing。该页源码没有直达免费开通的专属 CTA。公共导航及全局埋点需分别验证。
- [Admin Merchant portfolio](https://www.visutry.com/admin/store) 使用 `src/app/(admin)/admin/store/page.tsx:171` 中无日期限定的全历史报告。不能拿全历史数字代替近两周数据。
- `src/modules/merchant/application/merchant-activation-report.ts:97–107,154–172` 定义成熟窗口及真实分类。首触字段见 `src/modules/merchant/domain/merchant-activation.ts:136–137`，实际覆盖度未知。

## 解读

只保留非参考、SELF_SERVICE_SIGNUP 的首个 A0。工作区以单次快照序号表示，不能跨快照关联。最近42天按 UTC 周一分组，比较时仅选 completeMatureWeek 为真的完整周，缺测不可补零。重复快照不能相加。

| 输出 | 解释 |
|---|---|
| confirmedReal | 真实自助来源工作区，仍可能经过人工协助 |
| confirmedUnassistedReal | 另有明确无协助证据的真实工作区，默认分母为空 |
| possibleExternal | 未核实候选，单列 |
| byWeek | 按注册周、真实分类、协助状态、首触入口及渠道拆分。汇总时加总分子分母，禁止平均各组比率 |
| mature / pending | 从 A0 起满168小时才进入分母，其余待观察 |
| a3 / a4 / a6 | 7天内首次商品、目录就绪、客户浏览器上报的私有预览。A6 含第168小时，比例0–1，分母为0返回 null |
| noItemOrPreview / itemWithoutReadyOrPreview / readyWithoutPreview | 三个未预览的互斥断点，加上 a6 等于 mature。inconsistentTimeline 单列缺失或逆序的上游记录，先核查事件再解释业务 |
| inspectionFailed | 发生商品检查失败的去重工作区，可同时已预览。不能代表全部导入错误 |
| medianItemMinutes / medianPreviewMinutes | 仅对已成熟且在窗口内达到对应事件的工作区统计 |

SQL 默认协助状态 UNKNOWN。若有支持、代配置或工程操作记录，须在授权环境去标识前核对来源、时段与覆盖，再给记录添加 assistance（ASSISTED、UNASSISTED、UNKNOWN）。未知不算无协助。

## 第一轮只选择一个增长改动

1. GA4 取两段完整可比的7天，剔除内部、测试及机器人，以同意追踪的合格入口独立访客为分母。按时间核对指南→Demo→Start Free 和指南→Start Free。首次免费开通前出现 Demo 的归辅助路径，直接路径排除这些访客。缺少可核实关联则归未知。首触 GUIDE 或 DEMO 仅解释 A0 来源，无法证明完整路径。禁止拿不同来源总数硬算转化。
2. 若已验证注册为最大可修复断点，只在指南示例旁增加一处“Start free with your own frames”，复用既有免费开通路径。若掉队集中在注册后，保留指南，仅修最高频单项导入错误恢复。两项不得同时发布。数据不足先补观测。
3. 预先冻结基线、最小有意义提升、样本量、7日激活护栏与停止标准。主指标分别为可归因真实新商家 / 合格入口独立访客，或已满7天真实商家的 A6 / 成熟 A0。至少比较两个完整变更前周和两个完整变更后周，剔除跨版本周，激活另等7天。节日、渠道变化或样本不足标记证据不足。前后对照仅说明关联。
