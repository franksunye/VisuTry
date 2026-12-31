# Face Analysis 付费履约与恢复观察

执行看板 [Consumer Revenue](https://github.com/users/franksunye/projects/3)，验收见 #660、#661、#662。生产仅运行汇总 SELECT。禁止传图探测、重放历史请求、切换供应商或人工写回。

## 履约

照片仍按原期限清理。存储删除成功后，保留已解锁报告原 ID、报告内容和必要的额度结算标记，移除媒体引用和重放凭据。自助删除或注销仍删除报告。在途订单从创建起预留 48 小时，届时仍未解锁的报告在下一次清理时移除。已发起但未完成的订单不算付费。观察过期清理后的 archived、deleted、failed 和用户主动删除。旧的物理删除无法由本次变更恢复。

付款月份按订单实际完成时间统计，所有时间界限按团队月报时区定义。以下为近 7 天已付订单及原报告的当前可用状态。缺失可能包括用户主动删除，逐笔核实后才能归因。真实 MPU 按全部有效付款账户去重，不能把报告专项人数直接加到其他路径上。

```sql
SELECT count(*) AS paid_orders, count(distinct p."userId") AS paid_users,
 count(*) FILTER (WHERE t.id IS NULL) AS missing_now,
 count(*) FILTER (WHERE t."reportUnlocked" AND t."fullResult" IS NOT NULL) AS delivered_now,
 count(*) FILTER (WHERE t."reportUnlocked" AND t."fullResult" IS NOT NULL AND t."userImageUrl"='') AS archived_now
FROM "Payment" p LEFT JOIN "FaceAnalysisTask" t
 ON t.id=p."unlockTaskId" AND t."userId"=p."userId"
WHERE p."unlockTaskId" IS NOT NULL AND p.status='COMPLETED'
 AND p."completedAt" >= (now() AT TIME ZONE 'UTC') - interval '7 days';
```

## KIE

使用真实自然流量。HTTP 失败看 httpStatus，成功响应中的业务异常看 providerCode，仅接受三位状态码。日志 code 为对应业务码。以最终报告的 analysisSource 为准，接口返回成功及算法降级均不能证明 AI 已恢复。建议连续 3 次 AI 成功且最近 30 分钟内有成功、无降级或失败，再把状态标为恢复观察。无新请求维持待确认。降级扣费数必须为零。

```sql
WITH recent AS (
 SELECT "createdAt" AS ts, status,
   metadata->>'analysisSource' AS src, metadata->>'quotaConsumed' AS charged,
   coalesce(metadata#>>'{aiFailure,providerCode}',metadata#>>'{aiFailure,httpStatus}') AS code,
   row_number() over (ORDER BY "createdAt" DESC,id DESC) AS seq
 FROM "FaceAnalysisTask"
 WHERE metadata->>'provider'='kie' AND status IN ('COMPLETED','FAILED')
 AND "createdAt" >= (now() AT TIME ZONE 'UTC') - interval '24 hours'
)
SELECT max(ts) AS last_task_utc,
 max(ts) FILTER (WHERE src='ai-assisted' AND status='COMPLETED') AS last_ai_utc,
 count(*) FILTER (WHERE seq<=3 AND src='ai-assisted' AND status='COMPLETED') AS ai_in_last_three,
 count(*) FILTER (WHERE ts >= (now() AT TIME ZONE 'UTC') - interval '30 minutes' AND src='ai-assisted' AND status='COMPLETED') AS ai_30m,
 count(*) FILTER (WHERE ts >= (now() AT TIME ZONE 'UTC') - interval '30 minutes' AND (src IS DISTINCT FROM 'ai-assisted' OR status='FAILED')) AS exceptions_30m,
 count(*) FILTER (WHERE code='503') AS observed_503_24h,
 count(*) FILTER (WHERE src='algorithm-only' AND charged='true') AS charged_fallback_24h
FROM recent;
```

## 前端漏斗

按同一 consumer_funnel_id 的会话、时间顺序、语言和设备分组，剔除测试流量。以首个预览的 analysis_source 区分 AI、算法与未知。一个会话可能包含多个报告，不能用会话推算实际订单或人口。新增事件沿用 GA4 与 dataLayer，不新增服务器请求。选择单一采集源，勿重复计数。同一标签页连续打开同一报告，60 秒内对相同展示、曝光及解锁确认去重。禁用会话存储时无法跨页去重。

| 阶段 | 口径 |
| --- | --- |
| 免费报告 | face_report_preview_view，完成且有基础结果，按组件实例内每报告一次 |
| 入口可见 | face_report_unlock_visible，实际主按钮至少一半进入视口，不支持观察的浏览器单列缺数 |
| 点击与弹窗 | purchase_intent_clicked 的 intent_type 为 face_analysis_unlock，paywall_viewed 的 source 为 face_analysis_unlock，同一次点击可能先记录弹窗 |
| 中断 | face_report_paywall_dismissed、face_report_checkout_failed、checkout_cancelled 分开统计，重试后可继续成交 |
| 创建与返回 | begin_checkout、checkout_return_verified、checkout_context_result，按报告来源过滤，重放单列 |
| 报告呈现 | face_report_unlocked_view，含历史回看与已有权益。结合已验证返回分析，不能当作新增成交 |
| 付款与履约 | 服务端订单关联报告核对。浏览器拦截、跨设备、无返回单列缺口。无需在新事件中发送用户、任务、照片或报告内容 |
