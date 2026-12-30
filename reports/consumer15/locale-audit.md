# #645 / #646 多语言消费端静态审计

基线 `e62337fade15bd0929b76e72d10fc66e82707acd`。以下为仓库源文件字节数及引用点，实际网络传输、授权文件与双端截图需另核。

九语 en、ar、de、es、fr、id、ja、pt、ru。en 作为回归对照，ar 为 RTL。各语言按相同路径加语言前缀。营销素材适用非英匿名页，尚无独立许可记录的旧图仅登记，不外传或再利用。

|页面|身份及位置|决策和约束|
|---|---|---|
|/|匿名，首页流程和轮播|替换旧方脸报告、Sophia、Ethan 及比较图。同步模型脸型和示例名。ar/es/id/pt/ru 缺少 marketing.home.journey 的四个键。|
|/face-shape-detector|匿名，免费实测|保留本地分析、网格和测量、质量、重拍、结果及续接。英文接续条件需独立验证。|
|/face-analysis|匿名首屏和 OG、登录后报告|替换两图及分享图，保留无坐标时的脸部线框示意和用户结果。showPreview 有英文限定，严禁用改样式扩大权益。|
|/try-on、/try-on/glasses|匿名轮播、登录后工作区|替换旧截图。保留当前语言重定向、预设、上传和回跳。|
|/try-on/glasses/compare|匿名轮播、登录后比较|替换两图，保持 ComparePageClient 英文 1 其余 4 的入口差异，另查实际选择数和余额 0–4。|
|/try-on/outfit、/try-on/shoes、/try-on/accessories|匿名及登录|保留各自素材和地址，不套用眼镜样例。|
|/style-explorer|匿名轮播、步骤、OG、登录后生成|替换五图和 OG。保留安全回跳及纯演示边界。|
|/auth/signin、/pricing、/payments、/success、/cancel|匿名、登录、支付回跳|保留消费者与商家分流、金额周期、来源、权益刷新、取消重试。|
|/dashboard、/dashboard/history、/share/[id]|登录，授权分享|保留用户实际上传和结果。仅以合成数据检查空态、分页、错误、下载、授权和回流。|

ConsumerShell 的 isConsumerPage、ConsumerNav 目前均为英文专用。改造不能把语言切回 /en 或隐藏泛试戴。下表列出源文件中的旧图、线框以及独立例外。TryOnShowcase 无静态调用，不能计入活跃页。B 端资源页与 #647 共用图未全部退役前保留源文件。

|资产|字节|静态引用|处理|
|---|---:|---|---|
| /assets/face-analysis/model-face-square-report.jpg | 342286 | src/components/face-analysis/FaceAnalysisPreviewVisual.tsx:60<br>src/components/face-analysis/FaceAnalysisPreviewVisual.tsx:172<br>src/components/face-analysis/FaceAnalysisPreviewVisual.tsx:199<br>src/components/face-analysis/FaceAnalysisPreviewVisual.tsx:302 | 替换 #646 消费端活跃引用 |
| /assets/face-analysis/neutral-face-wireframe.png | 216515 | src/components/face-analysis/FaceAnalysisResult.tsx:1508 | 保留无坐标示意 |
| /assets/marketing/compare-slide-man.png | 106479 | src/components/marketing/CompareLandingSlides.tsx:19<br>src/components/marketing/ModelTryOnSlides.tsx:55<br>src/app/[locale]/(business)/business/resources/show-eyewear-on-different-face-shapes/page.tsx:53 | 替换 #646 消费端活跃引用 |
| /assets/marketing/compare-slide-woman.png | 119420 | src/components/marketing/CompareLandingSlides.tsx:12<br>src/components/marketing/ModelTryOnSlides.tsx:49<br>src/app/[locale]/(business)/business/resources/show-eyewear-on-different-face-shapes/page.tsx:49 | 替换 #646 消费端活跃引用 |
| /assets/marketing/face-analysis-landing-art.jpg | 286535 | src/components/marketing/FaceAnalysisLandingSlides.tsx:19<br>src/app/[locale]/(consumer-app)/face-analysis/page.tsx:25 | 替换 #646 消费端活跃引用 |
| /assets/marketing/face-analysis-slide-report.png | 117483 | src/components/marketing/FaceAnalysisLandingSlides.tsx:12 | 替换 #646 消费端活跃引用 |
| /assets/marketing/style-explorer-female-results.jpg | 276488 | src/components/style-explorer/StyleExplorerMarketing.tsx:26<br>src/app/[locale]/(consumer-app)/style-explorer/page.tsx:36 | 替换 #646 消费端活跃引用 |
| /assets/marketing/style-explorer-male-results.jpg | 244708 | src/components/style-explorer/StyleExplorerMarketing.tsx:29 | 替换 #646 消费端活跃引用 |
| /assets/marketing/style-explorer-step-1-style-direction.jpg | 101182 | src/components/style-explorer/StyleExplorerMarketing.tsx:34 | 替换 #646 消费端活跃引用 |
| /assets/marketing/style-explorer-step-2-frame-selection.jpg | 96628 | src/components/style-explorer/StyleExplorerMarketing.tsx:35 | 替换 #646 消费端活跃引用 |
| /assets/marketing/style-explorer-step-3-generated-looks.jpg | 147071 | src/components/style-explorer/StyleExplorerMarketing.tsx:36 | 替换 #646 消费端活跃引用 |
| /assets/marketing/visutry-new-logo.png | 779402 | src/lib/seo.ts:107 | 保留品牌标志 |
| /home/Alex-try-on-glasses-screen.jpg | 149152 | src/components/home/TryOnShowcase.tsx:16 | 未引用组件，防止复用 |
| /home/Ethan-try-on-glasses-screen.jpg | 140987 | src/components/home/TryOnShowcase.tsx:21<br>src/components/marketing/ModelTryOnSlides.tsx:40 | 替换 #646 消费端活跃引用 |
| /home/Sophia-try-on-glasses-screen.jpg | 167409 | src/config/blog-art.ts:28<br>src/components/marketing/ModelTryOnSlides.tsx:34 | 替换 #646 消费端活跃引用 |
| /home/Sophia-try-on-outfit-screen.jpg | 155218 | src/components/home/TryOnShowcase.tsx:26 | 未引用组件，防止复用 |

## 本地检查入口

仅限隔离的 localhost 或 127.0.0.1，端口 3001 / 3002。APP_ENV=local，NODE_ENV=test，ENABLE_MOCKS=true，TEST_MODE=true，PLAYWRIGHT_BASE_URL 指向本地。检查 tests/e2e 下的 consumer-detector-advisor-bridge、consumer-face-analysis-paywall、consumer-credit-return、private-try-on、consumer-tryon、style-explorer-static-handoff。现有覆盖集中于英文，模拟接口不能单独证明交易与数据库的实际效果。需补齐双端 1440×960、430×932，压力版 360、768，逐语种核查截图、非首张、OG、图片失败、授权和付款成功、取消、重试。
