# VisuTry Consumer — 10× Growth Discovery 深度研究 V2

> **最新产品边界更正（2026-11-02）：** VisuTry **不提供、销售、存储或预置 Gentle Monster 官方商品/SKU**。Gentle Monster 只是独立品牌搜索指南入口，真实 Try-On 由用户自行准备肖像与镜框图片。此前本研究提出的“缺乏品牌 SKU / 未自动加载商品”不得定义为现有产品缺陷或功能交付缺口；P0-2 应验证 **品牌搜索 → 自带镜框图的独立 Try-On / Advisor → 真实完成与付费**，不以是否试戴 Gentle Monster 官方商品作为验收条件。以下旧节保留历史证据，但如有策略解读冲突，以本更正和§14为准。

**研究时间：2026-11-02｜性质：市场与产品双向研究、反证与实验预注册｜状态：RESEARCH EXTENDED / NO 10× WINNER VALIDATED**  
**约束：** 不将已发布功能当作增长结果；不把 GSC 展示当作关键词市场搜索量；不凭零散 Reddit 帖子代表整体市场；不以 GA4 全站事件总数拼接个人漏斗；不改变免费 Detector 的端侧/隐私/CPU 边界；不释放付费 Face Analysis 个性化 Top Picks；不扰动 2026-11-01 已上线的 CTA 与品牌页面观察窗口。  
**归属：** 本文件是日期明确的 supporting research，不取代 GitHub `docs/strategy/analytics/gtm.md` 这个唯一的活动 GTM 策略，也不重启旧 1,000 页/批量外联计划。

## 0. 本轮增量发现（相对 V1.1）

1. **需求不是单一“脸型识别”，而是三层逐渐深入的任务：**（A）知道自己的脸型、（B）在大量选择中缩小到适合自己的框形、（C）确认某副**真实商品镜框**是否值得购买，包括是否太宽/太窄、镜梁与鼻托、照片中的实际效果和向朋友征询意见。站内 GSC 明确支持 A、B 及部分品牌 C；公开产品、专业购买指南和真实用户讨论为 C 提供定性外部证据，但没有 VisuTry 的相应付费 cohort 数据。
2. **两个新的负面竞争事实改变优先级：** 2026 市场已有 [Mirra](https://mirra.logicaleap.com/try) 的免注册、设备端、任意产品 URL 导入、按标称尺寸/PD 校准方案，以及 [SpecFit](https://specfit.app/) 的商品链接/TikTok 导入/免费 fit check。跨品牌、从任何商品链接试戴都不能继续当作“独占创新”。另一边 [GlassesOnMe](https://glassesonme.com/en/) 提供无账号免费低清图像试戴，很多单一体验比 VisuTry 首次注册路径更轻；但无真实品质/付费对比，不声明 VisuTry 弱或强。
3. **比较/信任问题比“再找一个免费功能”更值得研究。** [Reddit 2026-02 真实选镜讨论](https://www.reddit.com/r/glasses/comments/1qzft1i/does_anyone_else_struggle_with_choosing_glasses/) 讨论单副逐次试戴太慢、对 AI 建议不信任；[2026-09 试戴对比讨论](https://www.reddit.com/r/glassesadvice/comments/1wjxibg/please_help_me_pick_a_new_pair_of_glasses_virtual/) 的用户通过多图求助、关心 low bridge/PD；[2026-10 用户疑问](https://www.reddit.com/r/GenZ/comments/1xfzk7p/how_do_you_guys_select_glasses_when_buying_online/) 则担心 AI 预览会高估现实佩戴效果。都是**案例**，非定量需求规模。
4. **“准确物理尺寸”不是 VisuTry 目前可以对外作出的能力承诺。** [Zenni 官方](https://www.zennioptical.com/help/frames-fitting/virtual-try-on) 明确建议输入 PD 并在 VTO 之外核对真实尺寸；[VisuTry 当前试戴页](https://www.visutry.com/en/try-on/glasses) 也只承诺视觉预览，不保证实际镜梁/镜腿/度数兼容。新的 fit-confidence 内容可以做，但不得宣传为毫米级测量或“戴上一定合适”。
5. **GEO/Shopping 平台同时是渠道和潜在替代者。** [OpenAI 2026-03 的商品发现扩展](https://openai.com/index/powering-product-discovery-in-chatgpt/) 与 [ChatGPT Shopping 帮助页（2026-11-02 检索）](https://help.openai.com/en/articles/11128490-shopping-with-chatgpt-search) 明确已有商品比较及衣饰虚拟试穿场景；Google 的虚拟试穿商家说明当下仅列鞋、上衣、裤、连衣裙，**不含 accessories**，不能概括为“Google 已经为眼镜提供同类 try-on”。这提醒我们不押宝纯泛试戴，同时不能把 B2B Merchant Feed 与 Consumer GEO 混为一谈。
6. **正式定价/免费承诺需要使用当前生产网站事实而不是旧记忆：** 2026-11-02 查询 [pricing](https://www.visutry.com/en/pricing) 显示 **1 included credit**、$2.99 **30 credits**、Standard $8.99/90 credits per month；免费 Detector 始终免费。历史资料存在与此不同的额度，应在任何内容/营销实验时以生产真实计费代码再复核，不得用旧套餐数值写新落地页。本次仅只读核查，未确认支付后台的确切运行权益。

## 1. 证据清单与已知硬约束

### 1.1 一方基线（引用 2026-11-01 已核实窗口，**不是本次新读取的数据**）

| 指标 | 最近观察 | 解释边界 |
|---|---:|---|
| GA4 所有 sessions，2026-10-04～10-31 | 6,889（前期 7,804，-11.7%） | 包含尚未充分剔除的测试/非高质量访问，非严格 qualified |
| GA4 Organic Search | 5,015（前期 5,238，-4.3%） | 自然流量是主体，已经不是稳定上升趋势 |
| GA4 AI Assistant | 588（前期 850，-30.8%） | 与 GSC 生成式 AI 展示不能互换 |
| GA4 `begin_checkout` / `purchase` | 32 / 14，$41.86 GA4 | 全站事件且尚未 Stripe/Payment 核对 |
| GSC Web，2026-10-03～10-30 | 4,784 clicks / 120,491 impressions / 4.0% CTR | 本站搜索结果展示量，非市场月总搜索量 |
| EN Detector | 1,558 clicks / 54,546 impressions | 印度 mobile 曝光下降；不能直接判为页面技术故障 |
| EN Photo/AI guide | 967 / 20,374 | AI guide 有 4 GA4 落地页归因购买，待支付确认 |
| EN Gentle Monster 页面 | 532 / 1,610 | 高 CTR，但其真实试戴/付款质量未证 |
| EN Advisor 落地 | 454 GA4 sessions / 5 GA4 purchases | 需排除测试和 Stripe 一方核实 |
| EN Detector 落地 | 1,721 GA4 sessions / 0 landing-attributed purchase | 不能解释为跨页面“所有 detector 用户都不付钱” |
| GSC Image Search | 2,863 impressions / 5 clicks | 目前不是已证实的增长引擎 |

**10× 算术：** 历史约 1,824 sessions/月的 10× 为 18,240；相对最近 6,889/28d，还差 11,351 sessions，当前需再扩约 **2.65×**。严格说两个窗口并非完全同周期/同样 qualified 定义，因此这是规划参照，不是承诺。若仅靠新增 Google Web 曝光、维持约 4% CTR 和粗略假设每次点击≈一次 session，理论上需 **约 28.4 万新增 28d 曝光** 才对应这 11,351 次额外 visits；**这个是模型敏感性展示，不是关键词 volume 或可实现预测**。它否定了“小幅改标题就 10×”的简单叙事。

### 1.2 产品架构与当前页面的真实关系

| 实际用户任务 | 现有页面/能力 | 现有承诺与缺口 |
|---|---|---|
| 免费判断脸型 | `/en/face-shape-detector` | 无登录、照片在设备端；这是可规模化的低 CPU 获客工具；不产生个性 Top Picks |
| 哪种眼镜适合我 | `/en/blog/ai-face-analysis-for-glasses-guide` → `/en/face-analysis` | 通用建议免费、个人照片深度分析受 Credits/Unlock 保护；需要核实用户是否能理解边界 |
| 我就想试某一副 | `/en/try-on/glasses`, `/en/try-glasses-on-photo` | 用户必须自带个人头像和商品镜框图/截图；不能默认有品牌商品图已载入 |
| 具体品牌/镜框 | `/en/brand/gentle-monster` 等9个英文品牌页 | 现在给的是 **style directions 而非品牌 SKU**；对“试确切型号”的用户存在本质任务差异；#499 已澄清边界，仍待行动验证 |
| 对比后选一副 | Frame Compare（≤4生成框） | 已有能力，但跨渠道的自然分享/朋友投票回流尚无证据 |
| 确认物理尺寸 | `/en/glasses-guide/how-wide-should-glasses-be-for-my-face` | #500 新增真实尺寸指导；当前视觉生成不能等于物理 fit 判定 |

**高优先级诊断：** Gentle Monster 品牌页 Google CTR 很强，但页面明确四个示意 style，不是可直接使用的 Gentle Monster 官方商品。用户从搜索进入后，仍需额外寻找商品截图+上传肖像+登录才能看到自己佩戴的**特定款**。这是一条待实际测量的“需求→交付摩擦”链，不能简单归因于搜索算法。

## 2. 完整关键词意图研究：先建 taxonomy，再决定哪些值得研究

**标签规则：** `GSC` 表示上一轮已有 VisuTry 查询/页面数据；`EXTERNAL` 表示本轮公开竞品/用户/搜索结果证明有这一类问题或供给，但**没有搜索量**；`HYPOTHESIS` 表示合理扩词、未核验独立需求，**不得作为上线新页面的理由**。每个意图组内部按强相关购物→宽泛识别排序。所谓“关键词簇”是合并意图，不按单个同义词建 URL。

| 查询意图 | 核心/长尾种子（英文为主） | 证据类型 | 唯一推荐 owner / 决策 |
|---|---|---|---|
| **A. Free face shape** | `face shape detector`; `free face shape detector`; `face shape finder`; `face shape detector online free`; `face shape detector for glasses`; `what is my face shape`; `face shape test with photo`; `face shape detector without upload` | 前 5 项 GSC，其余部分 EXTERNAL/HYPOTHESIS | 统一 Detector + 现有 `face-shapes` 指南，不建免费 detector 同义页；India mobile 为搜索波动诊断对照 |
| **B. Photo eyewear decision** | `what glasses suit my face upload photo`; `what glasses suit my face upload photo online free`; `which glasses suit my face ai`; `which glasses suit my face ai free`; `glasses recommendation ai`; `glasses that suit my face from picture`; `recommend eyeglasses based on selfie`; `AI eyeglasses finder from photo` | 前 5 项 GSC，后 3 项 HYPOTHESIS | AI guide + Advisor；需区分“免费 face shape”与“credit-gated individual report” |
| **C. Direct frame-photo try-on** | `try glasses on photo`; `virtual glasses try on`; `virtual try on glasses upload photo`; `try eyeglasses from screenshot`; `upload glasses photo try on`; `try any glasses online`; `glasses product photo virtual try on`; `eyewear try on no app` | 泛试戴外部 Trends+SERP，截图/上传竞品 EXTERNAL；具体长尾量未知 | `/en/try-on/glasses` 与 `/en/try-glasses-on-photo` 两者必须单一意图归属，防止自相竞争；先看 exact URL 的 GSC |
| **D. Branded SKU / style** | `gentle monster virtual try on`; `gentle monster try on virtual`; `ray ban virtual try on`; `oakley virtual try on`; `warby parker virtual try on`; `zenni virtual try on`; `gentle monster [model] try on`; `ray ban [model] virtual try on`; `glasses from [brand] on my face` | 前六有 GSC/历史 Planner，型号级 HYPOTHESIS | 现有九品牌页/现有 Ray-Ban 指南；**型号级别未有真实商品 SKU 承载证据，禁止复制** |
| **E. Fit and frame size** | `how wide should glasses be for my face`; `frame width vs face width`; `52 18 145 glasses meaning`; `bridge width glasses fitting`; `low bridge fit glasses`; `glasses too wide for face`; `petite face glasses size`; `how accurate is virtual glasses try on`; `glasses virtual try on size accuracy`; `does try on match actual fit` | 现有 width-guide owner，用户/Zenni/竞品 EXTERNAL；逐词搜索量未知 | #500 现有 width-guide + 与 Try-On 的诚实边界；不谎称真实鼻梁/毫米级测量 |
| **F. Comparison / social validation** | `compare glasses frames on my face`; `which glasses look better on me`; `glasses before after comparison`; `side by side glasses virtual try on`; `help me choose between glasses`; `ask friends which glasses look best`; `glasses frame vote`; `share glasses try on results` | 外部 Reddit/产品场景 EXTERNAL，量未知 | 现有 Frame Compare/分享，不做“免费无限生成”；先量真实分享完成及回流 |
| **G. Sunglasses / style case** | `which sunglasses suit my face upload photo`; `sunglasses for round face`; `best rectangular frames for oval face`; `cat eye glasses for round face`; `oversized glasses petite face`; `browline glasses square face`; `sunglasses for low bridge` | 部分 GSC + 既有指南，其余 HYPOTHESIS | 既有 sunglasses/face-shape/style 组合页；避免批量造新页面 |
| **H. Privacy/trust** | `face shape detector safe`; `face shape detector without uploading photo`; `private glasses try on`; `glasses selfie photo privacy`; `AI glasses try on without login`; `will my photo be saved`; `are virtual glasses try on accurate` | JA “安全” GSC；竞品/社区 EXTERNAL；词级数量未知 | 免费 Detector 隐私优势 + 现有 Try-On/Privacy/FAQ；差异清晰呈现“端侧 Detector vs AI 生成要上传” |
| **I. Locale-specific** | `顔の形診断 カメラ 無料`; `顔の形診断カメラ 無料 安全`; `似合うメガネ 顔型 写真`; `gafas para mi forma de rostro`; `detector de forma de cara gratis`; `probar gafas virtualmente con foto`; `qué gafas me favorecen por foto` | JA 前两项 GSC；ES Detector 站内 URL 增长；其它 HYPOTHESIS/EXTERNAL | 现有 JA/ES 对应路由，先对付费/继续率做分组；不新增语言或大规模翻译 |
| **J. Non-core drift** | `face beauty score`; `best haircut for face shape`; `makeup by face shape`; `celebrity lookalike`; `general AR selfie filter` | 有公开竞品，非 eyewear 商业任务 | 不作为 Consumer 10× 主线；除非出现真实 eyewear 继续与收入证据 |

**本次比 V1.1 新增的关键候选群：** E 真实 fit/尺寸、F 多副并行比较和朋友确认、H 隐私信任，以及 C 的**现成商品截图/链接**入口摩擦。这里的“搜索种子”不是声称已找到大量新 Google search volume；真正开发之前必须以 GSC query×URL 与 Google Ads Planner（可用时）或独立需求样本复核。

## 3. 竞品按“用户完成任务”而非功能表评估

| 供给层 | 代表事实（公开产品资料） | VisuTry 机会 | 反证/威胁 |
|---|---|---|---|
| 眼镜零售商内部 | Warby Parker Advisor：脸扫/打分/推荐自有商品；Zenni：支持上传照片、PD校准、无限免费 VTO | 无商户绑定的第三方决策、跨店比较、用户自主选择 | 同店实际 SKU / 精确图 / 购买闭环明显有优势；宽泛品牌词偏官方导航 |
| 无账号一图试戴 | GlassesOnMe：无需账号的免费低清预览，邮件获取高清 | VisuTry 完整历史/Compare/付费 Advisor 形成深度 | VisuTry 登录和两图输入是首价值摩擦；不能凭“AI”证明领先 |
| 跨站 link-first | TryOnFrames / Mirra：产品链接导入；Mirra 设备端和 PD校准 | 用户不用手动找商品照片的任务价值真实存在 | 并非空白创新；URL 解析、版权、反盗链、质量与成本风险大，不应立即开发 |
| 分享型来源 | SpecFit：TikTok 分享导入，某些情况免费 fit check | 潜在社交→选镜链路，不依赖搜索长尾 | iOS 系统分享入口和源视频识别复杂，现有 VisuTry 浏览器能力差异显著 |
| 端侧免费识别+示意试戴 | FaceShapeDetector.app / FaceRater 等：免费本地检测与图形覆盖 | VisuTry 按需付费的写实生成+独立 Compare | 不能靠 Detector 本身的“免费、隐私”建立长期排他性 |
| 生成式 AI / Shopping 平台 | ChatGPT 已增加购物比较与部分品类 Try-on；Google 的官方 merchant try-on 当前文档不含 accessories | 为 Consumer 提供有可发现价值的独立、权威、诚实答案/工具入口 | 平台原生体验可能挤占“泛试戴工具”访问；GEO 引流不能依赖 llms.txt 或虚假引用 |

**SEO schema 严格边界：** Google [Merchant listings 文档](https://developers.google.com/search/docs/appearance/structured-data/merchant-listing) 说商品销售型 Merchant Listing 需要页面能够直接购买，单纯跳转到其他网站的独立 brand-style guide 不应假装是可购买 SKU page 或添加虚构 `Offer`；正确使用 editorial/product-snippet 需根据真实内容及结构化数据资格。这个边界尤其重要，避免为了 SEO 在九个品牌页伪造商品身份。

## 4. 用户真实痛点的方向性核验（小样本，非统计）

1. **不想逐副试、想同屏比较：** [2026-02 的 r/glasses 讨论](https://www.reddit.com/r/glasses/comments/1qzft1i/does_anyone_else_struggle_with_choosing_glasses/) 反映多框试戴步骤多且对 AI 推荐不信任。VisuTry 已有 Frame Compare，但使用者需要自己提交图片、消耗 credit；必须核实“完成多副比对”是否比只做单副 VTO 更能驱动付费。
2. **怕 VTO 把尺寸画得过于好看：** [2026-10 GenZ 求助](https://www.reddit.com/r/GenZ/comments/1xfzk7p/how_do_you_guys_select_glasses_when_buying_online/) 担心 $25 猫眼框在 VTO 看着好但实际太小；[2026-08 r/glasses 讨论](https://www.reddit.com/r/glasses/comments/1vvowkr/do_these_work_for_me/) 也建议真实尺寸对照；[2026-04 VTO 准确性讨论](https://www.reddit.com/r/glasses/comments/1sokvi2/virtual_try_on_accuracy/) 同样涉及 PD 与 bridge。品牌与第三方指导都反对将视觉图等于真实物理尺寸。
3. **选镜是带社会意见的决策：** [2026-09 r/glassesadvice](https://www.reddit.com/r/glassesadvice/comments/1wjxibg/please_help_me_pick_a_new_pair_of_glasses_virtual/) 用户上传多副 VTO 图片求反馈；具体需求可能是“哪副更好看”而非多生成 20 张图。现有 Frame Compare 能承载部分问题，但无增长回流实证。
4. **隐私/安全有吸引力也有边界：** JA `顔の形診断カメラ 無料 安全` 有本站 GSC 点击；VisuTry Detector 免费设备端；但 Advisor、Try-On 发送相片到 AI 服务的事实必须清楚，不能把 Detector 的“never upload”宣传延伸到整个服务。

## 5. 增长机制筛选：竞争、产品 fit、分发重复性、反证同看

| 假设 | 市场需求 | 当前产品可交付性 | 潜在可重复分发 | 最大反证 | 决策 |
|---|---|---|---|---|---|
| **H1 具体品牌→确切商品图 Try-On** | **较强**：Gentle Monster 既有实测，其他品牌差异极大 | **中**：两张图片可上传；品牌指南不是 exact SKU | 中：仅当多品牌/型号各自具备真实高意图和继续率 | GM 强流量却未上传真实镜框图，品牌误解/注册流失 | **P0 readback，暂不扩品牌或做 URL importer** |
| **H2 照片选镜→Advisor/Try-On→付费** | **较强**：多条 GSC 上传照片/AI 查询 | **高**：实际个性 Advisor 付费能力已有 | 中：自然搜索与高质量解释页可持续，但竞争激烈 | “free”搜索者只做 Detector、不付费，GA4 漏斗不可 join | **P0 商业质量主实验** |
| **H3 真实 fit/尺寸+视觉决策** | **中**：外部真实问题/竞品投入 | **中**：当前有尺寸指南和 VTO，非 true-to-size 引擎 | 中：尺寸问题长尾与可信原创图表可供检索引用 | 多数用户仅需要具体商品准确尺寸而非第三方服务 | **P1 desk-research + 原页低风险诊断** |
| **H4 Compare/Share/Vote 驱动回流** | **中**：多副比较定性需求 | **中高**：Compare 和分享已有部分基础 | **不明**：需要真实私密分享→访问→开始使用的 K 值 | 私密照片不愿公开、分享后朋友不愿再注册 | **P1 纯测量实验，不直接做社区/排行榜** |
| **H5 免费 Detector 海量 SEO** | 高站内曝光 | 高且低成本 | 高搜索但单一排名依赖、跨语种商业差异 | India mobile 展示下滑，0 直接归因购买 | **保卫、不作为单一 10×** |
| **H6 AI/GEO + Agent 链接发现** | AI Assistant 已有 588 sessions，Google GAI 曝光存在 | 中：公开产品内容/结构化基础已有 | 未证：平台固有强竞争且流量 -30.8% | 平台原生试戴/零点击答案吃掉直接访问 | **保留监测/原创内容，拒绝 GEO hacks** |
| **H7 站外 creator/专业引用/嵌入** | 有教程/工具讨论和网站产品模式 | 中：原始价值需具可引用的原创资产 | 可能，但当前没有内部有效转化证据 | 历史触达无回信、弱增量/低质量 | **P1 非接触性筛查，不批量外联** |

**权重说明：** 本轮不捏造“机会评分 92/100”；上表的强/中/不明是证据完备度而非市场规模或竞争难度量化。尤其 H3/H4 是**新研究线索，不等于批准新产品**。

### 5.1 10× 量级约束（情景而非 forecast）

- 过去 28d 6,889 sessions，目标历史算法 18,240，差额 11,351。两个小页面编辑无法单独解释如此大的规模。
- 即使 H1 增加 1,000 qualified sessions/月、H2 增加 2,000、H4 带来 500，也仅合计 **3,500**，仍距 11,351 差 **7,851**。这些数字仅是压力测试假设，不是真实预测。
- 若设想 H4 每位现有合格用户有 20% 自发分享、每次分享给 2 人、20% 的接收者访问，则平均每位仅产生 **0.08 次新增访问**，远未形成自传播爆发。真实数据若达不到高分享率、真实二次产品开始率，就不能将分享视作 10× 引擎。独立实验要测三段漏斗，而不是只数分享按钮。
- 真正足以支持 10× 的引擎必须满足：**可反复获得新增、相关的流量；用户能完成核心任务；新增用户总体付费质量与成本没有持续下降；可以在至少两个独立 cohort 或渠道复制。**

## 6. 立即可做的研究/实验设计，不改生产

### E1 — Brand intent mismatch audit（11/02～11/09）

**对照：** Gentle Monster（高 CTR）/ Ray-Ban（高展示低 CTR）/ Oakley（中低）三类，与品牌无关的 `/en/try-glasses-on-photo` 比。  
**第一个数据表：** GSC exact URL × exact brand-query × US/India/device × 最近/上个 28d；确认是否主要是官网导航。  
**第二个数据表：** GA4 Organic landing sessions；按 `seo_funnel_click` 的 `source_page`, `destination`, `cta_location` 统计事件，若不能去重只报事件。  
**第三个数据表：** Axiom `visutry-traffic-pro` 对相关 landing 去重 `consumer_funnel_id` 的实际 Try-On starts/completes、失败原因、7 天差异；生产 candidate 不等于已剔除内部。  
**第四个数据表：** 只读 Payment `COMPLETED` 按 `attribution.landing_page` 归属、退款和 Stripe 匹配，不推导个人 GSC 关键词。  
**假设被否证：** GM 的用户只是想看官方商品效果但找不到可直接使用的真实商品，`style-card` 点击后实际完成很低；若如此优先解决透明交接和素材摩擦，而不是推广更多品牌名。  
**不做：** 复制50个 brand pages、冒充官方、标记不销售的品牌页面为 Merchant `Offer`、未经验证直接建设 URL importer。

### E2 — Photo decision / commercial quality audit（11/02～11/09）

**对照：** `/en/blog/ai-face-analysis-for-glasses-guide` vs `/en/face-analysis` vs 免费 Detector（对照），再单列 direct custom try-on。  
**区分三种用户意图：** “只求免费的脸型标签”、 “想知道适合什么眼镜”、 “已经拿到某个商品想试戴”。这三类不能强迫走相同链路，也不能把后两类个性化能力免费化。  
**真正主要指标：** 去重合格 landing sessions → Advisor completed 或 Try-On completed → Stripe confirmed paid; 另列每完成一次实际 AI 生成的成本和失败率。  
**支付一致性：** 当前 `Payment` 模型有 `attribution` / `stripeSessionId` / `amount` / `status` / `completedAt`，但未天然关联 `consumer_funnel_id`；可以做 landing→verified-payment **聚合归因**，不能伪造逐用户 join。  
**不做：** 在 11/01 移动 CTA 观察期内修改 first-screen、降低付费个性 Advisor 边界或更改套餐。

### E3 — Trust/fit research (新增、仅桌面和现有资料，11/02～11/09)

对照现有 width-guide、低鼻梁、PD、frame-size 内容与问答，收集 **真实 GSC impression/CTR/query** 和业务 CTA；列“视觉效果能回答/不能回答”的用户任务矩阵。若已有高意图页面的 GSC/下游行为有证据，考虑**只更新该页一项原创示例图或解释**，不创造新 AI fit engine。依据 [Google 2026 生成式搜索指南](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide) 与 [Image SEO](https://developers.google.com/search/docs/appearance/google-images)，强调原创有效答案、可索引图片与真实 expertise；避免 LLMS.txt GEO 黑客、机械文本堆砌。

### E4 — Share/Compare research (新增、仅事件审计，11/02～11/09)

确认 `comparison_created/completed`、`tryon_shared` 等现有事件是否能区分 user-initiated share、打开量、新的产品行为；检查分享链接是否私密、过期、不会公开用户肖像；如果不能可靠量化传播回流，先补测量合同设计，不建公开投票和新社区。只有经过隐私审查和真实参与自愿分享，才试分享机制。

### D+7、D+14、D+28 可否证关口

| 检查日 | 充分可检验事项 | 停止/保留原则 |
|---|---|---|
| 11/08–09 | #484 移动 CTA 与 #499 品牌交接首次完整 7d；对照发布日期、CDN 可见时间、同周几 | 不把事件总数除以其它渠道 sessions；无可靠 join 判 `INCONCLUSIVE` |
| 11/15–16 | 新 GA4 自定义维度有实际事件后的人群分组、Axiom anonymized action cohort、Payment 聚合归因缺失率 | 付费样本少/内部排除无法核验，不以小样本“胜出” |
| 11/29 起（考虑 GSC 延迟） | 28d exact page/query 排名与 CTR、合格动作、Stripe-verified transaction、成本，严格同窗对照 | 仅当相关流量、真实完成和商业质量共同改善且可复制才 `PROMISING`；否则 `MODIFY/STOP` |

## 7. 数据取得状态与审计等级

- **VERIFIED (本轮公开外部)：** 竞争产品自述的已列能力、Warby Parker/Zenni 官方能力、Google Search Central/ChatGPT Shopping/Google Merchant Center 官方文档、VisuTry 当前公开页面 copy；这些不证明竞品实际输出质量或流量。
- **VERIFIED (既有 11/01 一方资料和代码)：** GA4/GSC 28d 基线、项目 current GTM、已发 #484/#499/#500/#503–#505，`Payment` 聚合字段/匿名服务端漏斗的代码契约。
- **DIRECTIONAL (本轮外部用户证据)：** 少量 Reddit 关于选择困难、真实镜框尺寸、试戴过于理想化、询问朋友的真实案例。非代表性样本、不能推算 TAM 或转化率。
- **OPEN / NOT REPRESENTED AS DONE：** 11/02 新鲜的已认证 GSC/GA4 分组、Google Keyword Planner 2026-11 实际按国家搜索量/竞争、Axiom 28d 去重 cohort、Stripe transaction reconciliation、跨品牌/平台的真实转化、任何 10× 新增流量实验结果。

**本轮结论：** 当前最值得押注的仍然是 H2 Photo Decision 和 H1 Exact-Frame Intent；新增可信的 H3 Fit Confidence/H4 Compare–Share 进入验证池，但**不直接成立**。现阶段最佳投入不是另建免费推荐工具，也不是再发布大量页面，而是对实际有需求的入口核实完成率/支付质量并锁定可复制的分发单元。

## 8. 核心来源与复核入口

### 内部
- [GTM v3.4 — 单一策略](https://github.com/franksunye/VisuTry/blob/main/docs/strategy/analytics/gtm.md)
- [Organic growth 11/01 证据](https://github.com/franksunye/VisuTry/blob/main/docs/ops/organic-growth-restart-2026-11-01.md)
- [SEO active backlog](https://github.com/franksunye/VisuTry/blob/main/docs/project/seo-backlog.md)
- [历史 Keyword Planner 官方账号区间](https://github.com/franksunye/VisuTry/blob/main/docs/strategy/seo/2026-07-27-google-keyword-planner-brand-opportunities.md)
- [VisuTry Price (live public)](https://www.visutry.com/en/pricing)
- [VisuTry Detector (live public)](https://www.visutry.com/en/face-shape-detector)
- [VisuTry Gentle Monster independent guide](https://www.visutry.com/en/brand/gentle-monster)
- [VisuTry Custom Try-On](https://www.visutry.com/en/try-on/glasses)

### 外部官方/产品
- [Warby Parker Advisor](https://www.warbyparker.com/advisor)
- [Zenni VTO and PD help](https://www.zennioptical.com/help/frames-fitting/virtual-try-on)
- [GlassesOnMe any-frame](https://glassesonme.com/en/)
- [Mirra private URL-to-try-on](https://mirra.logicaleap.com/try)
- [SpecFit TikTok URL-to-try-on](https://specfit.app/)
- [Google Search generative AI optimization official](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide)
- [Google Image SEO](https://developers.google.com/search/docs/appearance/google-images)
- [Google merchant listing eligibility](https://developers.google.com/search/docs/appearance/structured-data/merchant-listing)
- [Google Shopping try-on category support](https://support.google.com/merchants/answer/16159685?hl=en)
- [ChatGPT Shopping and Try On](https://help.openai.com/en/articles/11128490-shopping-with-chatgpt-search)
- [OpenAI product discovery launch](https://openai.com/index/powering-product-discovery-in-chatgpt/)
- [Consumer Reports 2026 buyer preferences](https://www.consumerreports.org/money/eyeglass-contact-lens-stores/best-and-worst-eyeglass-and-contact-lens-stores-a3561396052/)

### 外部用户样本（非整体统计）
- [r/glasses 选择困难与多框比较](https://www.reddit.com/r/glasses/comments/1qzft1i/does_anyone_else_struggle_with_choosing_glasses/)
- [r/glassesadvice 多副 VTO 求反馈](https://www.reddit.com/r/glassesadvice/comments/1wjxibg/please_help_me_pick_a_new_pair_of_glasses_virtual/)
- [r/GenZ 害怕 VTO 尺寸失真](https://www.reddit.com/r/GenZ/comments/1xfzk7p/how_do_you_guys_select_glasses_when_buying_online/)
- [r/glasses VTO size accuracy](https://www.reddit.com/r/glasses/comments/1sokvi2/virtual_try_on_accuracy/)

---

## 9. 增量证据与持续研究终局决策协议（2026-11-02）

**定位：** 本附录承接 [V2 深度研究](https://github.com/franksunye/VisuTry/blob/main/docs/ops/2026-11-02-10x-growth-discovery-deep-research.md)，不另立 GTM 战略。**状态：RESEARCH ACTIVE / NO SCALE DECISION**。

### A. 本轮新增独立证据及边界

1. **线上用户确实经常购买多副眼镜。** The Vision Council 于 2026-10-27 发布的 Q3 2026 美国代表性成人调查（N=12,099，2026-07-29～09-12）报告：53% 的线上眼镜买家购买多副，相对线下买家 36%。这说明“多副选择”的任务真实且常见，**不能**由此推断他们需要 VisuTry 的付费 AI Compare，或愿意公开分享照片。来源：https://thevisioncouncil.org/blog/new-research-vision-council-explores-consumer-behavior-q3-2026
2. **输入照片是独立 VTO 的重要行为摩擦。** Genlook 2026 Q3 自有商户端数据：890 个使用其 VTO 的商店、28.2万余次 Try-On；在约33万次打开 widget 的会话中，41.9% 添加照片，38.4% 获得试戴结果；92% 的 Try-On 在手机上完成。**只可作为产品研究的外部参照，不等于 VisuTry Consumer 登录/上传/二图生成的同口径转化率。** Genlook 自身为供应商，有客户自选择、cookie 同意、主要是服饰且非随机对照限制。来源：https://genlook.app/reports/state-of-virtual-try-on-2026-q3
3. **重复比较与购买同向相关，但非因果证据。** Genlook 同一报告：3次以上 try-on 的 shopper 有21%下单，一次 try-on 的为10%；自选的高购买意图同样可能导致更频繁试戴。眼镜类“试戴特定商品后30天内购买该商品”的比例报告为4.1%，比平台整体6.7%低。**不能把这个下单率用于预测 VisuTry 的消费者付费 credits**；两种转化事件、场景和人群不同。
4. **分享不能默认构成 10× 传播机制。** Genlook 报告中 5.8% 的试戴 shopper 点击 share，其中64%完成分享，但未提供由分享带来的新用户激活率；因此无法据此推导病毒系数。VisuTry 需先量真实分享→打开→完成动作→回流，且保持隐私和过期链接边界。
5. **独立学术证据支持“交互对体验有影响”，不直接证明长期成交。** 2025 发表的 265 人三组 eyewear VTO 实验比较无 AR、照片型 VTO 与实时高交互 AR，报告高交互增强 engagement 和 product enticement。实验研究的是心理指标，不是 VisuTry 生成式图片付费转换。来源：https://doi.org/10.1016/j.chbr.2025.100772
6. **Google 不要求 AI 专属 SEO 文件。** Google Search Central 明确 AI Overview/AI Mode 与常规搜索同样依赖可抓取、已索引、真实可信内容；不应把 `llms.txt` 等当作能够带来额外曝光的必要工程。来源：https://developers.google.com/search/docs/appearance/ai-features

**证据综合：** 相比“新增功能清单”，更值得研究 VisuTry 的 **真实商品图取得/双图输入 → 高质量完成一次试戴 → 多副比较 → 有效付费** 是否连续成立。此优先级是“证据驱动的研究排序”，不是已验证增长成功。

### B. 唯一可判断的 10× 定义

- **核心目标：** 在规定完整 28d 口径下，可重复出现的 **合格 Consumer sessions**；至少完成 Detector 后有效进入眼镜决策、完成 Advisor、完成 Try-On、Compare 或经核实支付中的某一适当定义动作。定义须排除 B2B Merchant 和已识别测试/内部访问，且不要将事件总数直接当作会话数。
- **经营护栏：** 每 1,000 合格 Consumer sessions 的 verified revenue、实际支付笔数、退款、每次有效生成成本及失败率；需要真实 Stripe/Payment 和可关联的采样边界。
- **历史参照而非已验收目标：** 2026-08-03 约1,824 total sessions/月，10× 算术值18,240；2026-10-04～10-31 total sessions 6,889（并非相同 qualified 定义）。必须先建立一个完整、去重且可重现的 qualified baseline，才能正式判定 10×。未取得该基线时报告 `METRIC BASELINE NOT VERIFIED`，不强行作达成率。

### C. 五个工作包：每次都要双向质询，并优先得出结论

| 包 | 市场→产品问题 | 产品→市场问题 | 关键数据 | 可否定条件 |
|---|---|---|---|---|
| E1 Branded exact frame | 搜索指定品牌/型号的人，究竟是找官网试戴还是愿用独立站？ | 目前 style reference + 需自带镜框图是否满足任务？ | GM/RB/OK exact query×page GSC；GA4 landing/CTA；Axiom Try-On completion；Payment landing 来源 | 有搜索点击但完成率低；主要是官方导航需求；误解为官方商品 |
| E2 Photo→Advisor | 免费识别与个性化购买建议对应哪些不同付费意愿？ | 现有 Guide→Advisor/直接 Try-On 路径是否留住高意图？ | Guide/Advisor/Detector 对照；去重完成；Verified payment；登录/Unlock dropoff | “free”带来非商业流量或实际解锁/付费无增长 |
| E3 Fit Confidence | 尺寸/桥宽/PD 的搜索需求有多大，消费者愿意信任哪种解释？ | 现有 width guide 能提供可靠非毫米级购买指导吗？ | 现有 URL exact GSC；CTA；用户问题；安全声明 | 市场需要真尺寸测量而非生成式预览；新增功能无法诚实交付 |
| E4 Compare/Share | 决策者会向朋友确认吗，接收者会成为独立用户吗？ | 现有 Compare/Share 完成后回流是否有可测量链路？ | comparison_created/completed；share→open→new qualified action 的合法聚合 | 分享率低，回访无独立激活或隐私风险高 |
| E5 New distribution | 在 SEO 以外，谁会不断产生新的眼镜决策需求流量？ | VisuTry 是否有可重复引用而不需要新大功能的资产？ | ChatGPT/Google AI/第三方可验证引用、真实 referral sessions 和下游质量 | 只增长曝光而没有有价值点击；外联无有效来源；获取成本过高 |

**禁止事项：** 不能预先选择一个方向后只找支持材料。每一包必须至少列一条可信反证和一个与已有产品契约的冲突；不释放免费照片个性化 Top Picks；不承诺真尺寸 fit；不批量新增薄 SEO 页面；不在 11/1 CTA 观察期重写页面。

### D. 研究的实质性终止标准

一个方向在以下任一结果出现时必须形成决策，不再无限扩大关键词池：

- **SCALE（可复制增长）**：至少两次完整可比观察窗或独立 cohort 复现正向增量，真实合格产品完成增长且付费/成本护栏不恶化；将潜在可扩规模估算与距 10× 的缺口对照。只凭 GM 一页点击增长不得 SCALE。
- **MODIFY（用户任务存在但产品摩擦显著）**：GSC/外部证据支持需求，但实际投入 Advisor/Try-On 或完成明显流失；优先针对识别出的唯一摩擦做小实验，不改变价格/免费边界。
- **STOP（不值得投入）**：需求不足、只能吸引泛娱乐流量、无法合法准确交付、付费质量不成立，或获得流量的边际成本显著不经济。
- **INCONCLUSIVE（证据不足）**：无法剔除测试、未取得授权支付核验、数据无会话关联、样本不足/窗口未完整；必须清楚列出唯一关键阻断和进一步最小数据取得方式。不得用“还要继续调研”代替结论格式。
- **NO 10× WINNER（允许的全局结论）**：若所有包完成初验证仍不能证明可复制的 10× 增长机制，明确否决近期大规模产品开发/内容生产，并改为“守住现有 SEO + 修补已证实的转化摩擦 + 探索新分发”的资源配置，而不是继续凑增长故事。

**主要节点：** 2026-11-08/09 既有 #484/#499 7 日初读；11-15/16 检查 GA4 新自定义维度和一方匿名 cohort；11-29 后读取 GSC 28 日完备窗、Payment/Stripe 对账与真正的跨期变化。观察时刻须以真实 Cloudflare canonical HTML 生效/Google GSC 延迟为准；无完整窗口不作因果判断。研究没有固定“保证找到赢法”的截止日，但每个节点必须形成 SCALE/MODIFY/STOP/INCONCLUSIVE 决策。

### E. 自动持续研究与数据权限边界

- 每周进行两次专门的 **10× 机制研究**，聚焦 H1/H2/H3/H4/H5 的用户任务→完成→付费→可复制性，不替代现有每周一的通用 SEO/GEO 周报。仅当有实质进展、阻断或研究终局时向用户发送通知。
- 研究档案必须保留来源、窗口、样本、能否关联、反证、下一决策，不再重复写新的并行 GTM 战略。需要的生产变更仍遵循分支/CI/审批/上线质量门槛。
- 不凭现有代码路径宣称已获得数据库/Stripe 真实读取；取不到就是 UNAVAILABLE。凡涉及个人照片、PII、具体账户和内部测试标记，分析优先使用安全的聚合数据。

---

## 10. 两个 P0 的实证裁决（2026-11-02）

**研究性质：** 将此前已登录 GA4/GSC 2026-11-01 导出的真实指标（不同渠道、窗口严格注明）与 GitHub #484/#499 的产品代码事实、当前可公开读取的页面对照。**本轮未获得新的 GA4 同会话探索结果、生产 Payment/Stripe 明细或 Axiom 28d 去重查询**，因此将已证实的发现与尚未证实的转换分开，禁止以历史流量代替新转化。

### P0-1：照片选镜 → 付费 Advisor

GA4 2026-10-04 至 10-31，Landing Page 归因：

| 入口 | Landing sessions | GA4 purchase 事件 | 事件数 / sessions（非已核实付款转化率） | 95% Wilson 描述性区间 |
|---|---:|---:|---:|---|
| EN AI glasses guide | 1,001 | 4 | 0.40% | 0.16%–1.02% |
| EN Face Analysis / Advisor | 454 | 5 | 1.10% | 0.47%–2.55% |
| EN free Detector（对照） | 1,721 | 0 | 0% | 0%–0.22% |

前两者有 1,455 个 landing sessions（占全属性 6,889 的 21.1%），关联 9/14（64.3%）的全属性 GA4 purchase 事件。**仅能说明当前落地归因集中，不证明产品产生增量收入**：未验证 Stripe Payment、渠道/国家/测试过滤和交易类型；5 次 Advisor landing-attributed purchase 可能买的是 Credits Pack、不是报告解锁。Advisor 1.10% 与指南 0.40% 都属于极小样本，区间重叠，不能称 Advisor 显著更优。

GSC 的对应需求真实存在：2026-10-03 至 10-30，照片词 “what glasses suit my face upload photo” 99 点击/1,313 展示、“...upload photo online free” 102/1,001、“which glasses suit my face ai” 75/834；宽泛 “which glasses suit my face” 22/1,449、“what glasses suit my face” 9/949。**GSC 点击并非购买同一批人，GSC impressions 并非市场搜索总量。** 当前 EN guide 明确导向免费 Detector、个人化 Advisor 或直接 Try-On，产品链路与意图大体匹配。反证是 “free” 意图可能仅接受免费检测，以及需要登录/解锁的进一步摩擦。

**阶段裁决：** 需求 VERIFIED；GA4 购买关联 VERIFIED-BUT-UNRECONCILED；“用户为个性化 Advisor 报告买单” INCONCLUSIVE；10× SCALE NOT APPROVED。**P0 顺位更高，但不开发免费的个人化 Top Picks，不在现有移动 CTA 七日观察期重写 Guide。**

### P0-2：品牌搜索 → 实际镜框 Try-On

GSC Web exact page，2026-10-03 至 10-30：

| 内容 owner | 点击 | 展示 | CTR | 重要对照 |
|---|---:|---:|---:|---|
| Gentle Monster 品牌页 | 535 | 1,604 | 33.4% | 同口径前28天 625/1,591，点击 -14.4%，CTR 39.3%→33.4%，没有稳定增长 |
| Oakley 品牌页 | 37 | 1,206 | 3.1% | 品牌 SERP 和用户意图不同，不是 GM 的随机对照 |
| Ray-Ban 指南（不是同型品牌页） | 26 | 4,128 | 0.6% | 不能将低 CTR 直接认定无市场需求 |

GitHub #499（2026-11-01 merged，https://github.com/franksunye/VisuTry/pull/499）证实：9 个 curated 品牌页展示的是独立风格图片，不是可自动预载的品牌商品；CTA 到 generic /en/try-on/glasses，用户仍必须自己获取具体镜框照片/截图，再上传自己的肖像。#499 改良了说明和 3 步指导，**没有取消双图输入门槛**。因此当前是真实存在的**自带镜框图（BYO-frame）操作路径**，不是需要 VisuTry 供应官方商品的缺陷；只可测试这个自助入口的产品完成率及商业价值，**不是已测量的流失比例**。公开页面抓取仍可能有旧文案缓存；不能仅凭抓取断言生产 CDN 版本。

同一 GA4 28d 整站记录 tryon_started 119、tryon_completed 56 个事件，但既非同一品牌 cohort，也不是品牌 GSC 点击者；**禁止直接相除推导品牌成功率**。目前没有 GM/Oakley/Ray-Ban 的去重 organic landing→CTA→实际生成完成→Verified Payment 漏斗，品牌商业成果仍未验证。

**阶段裁决：** 品牌搜索入口 VERIFIED-BUT-UNEVEN；实际商品试戴的产品任务匹配需要 MODIFY；品牌来源的真实完成/付费 INCONCLUSIVE；10× SCALE NOT APPROVED。**停止批量增加品牌页；优先复核现有三页在 #499 后的真实动作与支付，不因高 CTR 立即投资更多品牌或新模型功能。**

### 缺的不是更多关键词，而是一份可重现的真实商业 cohort 表

严格使用三个同周期但不同粒度的来源，不做伪造身份 join：

1. **GSC**：三个品牌与 Guide/Advisor/Detector owner 的 exact page × 真实查询 × 国家/设备点击、展示、CTR。查询为聚合而非交易身份。
2. **GA4 + Consumer Axiom**：organic landing sessions 为分母；同会话去重的 CTA、Advisor start/complete、Try-On start/complete；按 source_page / destination / cta_location / landing_page / source_class 分组。排除有证据的 TEST/INTERNAL/Reference，未知另列；免费 Detector 的完成事件故意不上报服务端，不能以 Axiom 作为所有 Detector 的总分母。2026-11-01 才注册的 GA4 自定义维度不可追溯历史。
3. **Production Payment + Stripe（只读授权）**：completedAt、status、amount、currency、productType、unlockTaskId、attribution、refundedAt，按唯一 stripeSessionId 去重及审核；**仅以 Advisor landing 路径不能判定交易属于 Advisor unlock，必须用 unlockTaskId / purchaseContext 及真实款项核验。** 客户端的 consumer_funnel_id 没有直接存在 Payment，不能把独立 Axiom 会话与交易近似时间强行配对。

六个固定 cohort：E2 Guide / E2 Advisor / E2 Detector（免费对照）；E1 Gentle Monster / E1 Oakley / E1 Ray-Ban guide。对每个输出 eligible organic landing sessions、实际去重 starts/completions、Payment completed USD、report unlock vs credits、退款、来源缺失率，以及对照窗口。一项缺失须保持 UNAVAILABLE，不能填零。

**研究终局标准：** 在两个完整可比窗口显示新增合格完成，且经核实付款和单位成本护栏不恶化，才从 PROMISING 提交 SCALE 评审；有需求但完成低则 MODIFY 已确认摩擦；商业质量不足则 STOP；身份与支付数据不足则 INCONCLUSIVE。现有 2026-11-01 的 #484 / #499 更新尚未满七日，不能作因果宣称。2026-11-08/09 首轮读取；随后 28 天复核。研究优先级 **E2 > E1**，两者均无已验证的 10× 成功机制。

**可追溯资料：** GitHub docs/ops/organic-growth-restart-2026-11-01.md、PR #484 / #499、docs/strategy/analytics/gtm.md；当前公开路径 https://www.visutry.com/en/brand/gentle-monster 、https://www.visutry.com/en/blog/ai-face-analysis-for-glasses-guide 、https://www.visutry.com/en/face-analysis 、https://www.visutry.com/en/try-on/glasses 。


---

## 11. P0 新一轮独立 GSC API 复核（2026-11-02）

**来源：** 已连接 Windsor.ai `searchconsole` 的 `https://www.visutry.com/`，按 exact `page` 读取 `clicks`, `impressions`, `ctr`, `position`。不是此前浏览器截图的重新引用。本轮查询 2026-10-03–10-30 vs 2026-09-05–10-02，均 28 日，Web 口径；同一时间窗的 Google API 细分数据可能因匿名查询和聚合方式与原始页面总计不一致。未获得此次 GA4/Stripe/Axiom 历史去重交易报表。

| URL owner | 先前 clicks | 最近 clicks | Δ clicks | 最近 impressions / CTR / position |
|---|---:|---:|---:|---|
| `/en/blog/ai-face-analysis-for-glasses-guide` | 1,118 | 967 | −13.5% | 20,374 / 4.75% / 8.10 |
| `/en/face-analysis` | 236 | 263 | +11.4% | 4,454 / 5.90% / 8.62 |
| `/en/face-shape-detector` | 1,901 | 1,558 | −18.0% | 54,546 / 2.86% / 8.04 |
| `/en/brand/gentle-monster` | 623 | 532 | −14.6% | 1,610 / 33.04% / 3.33 |
| `/en/brand/oakley` | 43 | 37 | −14.0% | 1,206 / 3.07% / 7.64 |
| `/en/blog/rayban-glasses-virtual-tryon-guide` | 34 | 26 | −23.5% | 4,128 / 0.63% / 8.01 |

**关键查询层复核（本窗口）：** Gentle Monster exact owner `gentle monster virtual try on` 85 clicks / 196 impressions；`gentle monster try on virtual` 52/92；`gentle monster try on` 41/75。Guide exact owner `what glasses suit my face upload photo online free` 101/991，`what glasses suit my face upload photo` 99/1,238，`which glasses suit my face ai free` 65/440，`which glasses suit my face ai` 63/701。Oakley owner `oakley virtual try on` 0/143，`oakley try on` 2/107。可见品牌间 CTR 差异显著，但没有随机控制国家/品牌官网竞争；不可据此推因果。

**重要取数质量警示：** 带 `country`/`device` 维度的 GSC 结果，在 GM owner 上返回的设备分行 click 合计为 233，少于无维度 exact owner 的 532；按国家分行也明显不足。**不要拿细分行除以 532 宣称地理/设备流量占比**。实际站点数据需要在原生 GSC 页面验证完整性，保留维度和过滤条件后使用。

**新证据裁决：** P0-1 的 Guide 下降与 Advisor 上升方向不同，无法凭排名/流量判定付费产品验证通过；P0-2 GM 仍有显著点击但近期未增长，其它两个对照弱。`SEARCH INTENT = VERIFIED`，`PAID ADVISOR / BRANDED TRY-ON BUSINESS OUTCOME = UNAVAILABLE / INCONCLUSIVE`。

**本轮数据访问边界：** 当前 Chat 工具仅能读取已经打开的浏览器标签；已打开 Axiom Stream 页面展示实时运行日志，不是可筛选的 28 日 consumer funnel 聚合。Stripe 和 GA4 登录态本身不足以授权当前工具打开新标签/操作控制台；此次浏览器标签列表里没有 Stripe 或 GA4 页面。Windsor 当前账号只连接了 Search Console，未连接 GA4 或 Stripe。要执行真实订单对账，需在具有浏览器导航/交互权限的 Work 模式访问原有已登录控制台，或显式连接可读取 GA4/Stripe 的数据源。避免误报“已访问并完成对账”。


---
## 12. Stripe–Neon 付款上下文与 Advisor 的双路径归因（2026-11-02）

**已获得 Stripe 付款人工对账（用户在当前对话提供；不是本轮自主查询）**：2026-10-04～10-31 UTC，20×$2.99 Credits Pack + 2×$8.99 Standard 月订阅，共 22 笔成功、$77.78，另 1 笔 $2.99 失败，退款 0。**GA4 旧报表 14 个 purchase/$41.86 与 Stripe 22 笔不能直接逐一映射**：UTC vs GA4 属性时区、客户端成功跳转/事件与 Stripe 已确认账务的差异都要逐单校正。

### 代码已确认的事实（GitHub main 的实际实现）

- prisma/schema.prisma: Payment 有 status/productType/stripeSessionId（unique）/amount/currency/completedAt/attribution（JSON）/unlockTaskId；FaceAnalysisTask 有 reportUnlocked/status/userId/createdAt；TryOnTask、GenerationRequest 可审计服务完成动作。
- src/app/api/payment/create-session/route.ts 153–191, 222–246：如果调用时提供 unlockTaskId，先验证同一用户已完成且未解锁的 FaceAnalysisTask，再在创建 Checkout 前将 unlockTaskId 与完整 attribution 保存到 Payment PENDING。未提供则作为一般 Credits/订阅付款。
- src/lib/stripe.ts 147–229：userId、productType、unlockTaskId、压缩 attribution 写入 **Stripe Checkout Session metadata**；不保证这些字段能在 PaymentIntent 的付款详情 metadata 直接看到。仅订阅上下文另写 subscription_data.metadata，不含 unlockTaskId。
- src/app/api/payment/webhook/route.ts 155–251：签名确认付款后，Payment 完成、Credits 发放（如有）、对指定 task reportUnlocked=true 同属一次 Prisma transaction；若 checkout 元信息压缩，优先合并原有完整 Payment.attribution。必须剔除失败/重复/退款并与 Stripe session ID 一一比对。
- src/app/api/payment/conversion/route.ts 55–68：purchaseContext 是响应时根据 Payment.unlockTaskId 推导的 face_analysis_report/pricing 标签，**不是 Prisma 表上的独立持久字段**。
- src/app/api/face-analysis/submit/route.ts 69–83：用户带 credit/subscription quota 成功提交新的 Face Analysis 时，调用 reportUnlocked: quotaSource !== 'free_trial'；这类 Advisor 使用即使 Payment.unlockTaskId 为空也能解锁，不属于用户在 Checkout 时绑定旧报告的 direct unlock。当前 FaceAnalysisTask 未单独持久化每次解锁的 credit 来源，历史确切资金消耗来源可能需要 quota 日志证实。

### 本轮实际连接状态

- 已登录 Vercel Neon Data Editor，直接看到 public.Payment 及上述列，页面显示共 123 行历史付款数据；当前只读浏览器工具不能在 Query 编辑器里输入/执行 SQL，且表格当前视口未显示用于审计的 attribution/unlockTaskId 列值。因此 **23 笔 Stripe 记录尚未与实际 Payment 行实现逐行对账**；不能填写未经执行的 Advisor direct unlock 数值。
- 必须在相同 UTC 窗口执行纯 SELECT 聚合；匹配字符串 stripeSessionId 与 Stripe Checkout Session，而非仅按金额/日期推断。
- 需要分成两个口径：A. Payment.unlockTaskId 非空且完成付款的 direct report checkout；B. FaceAnalysisTask.status=COMPLETED & reportUnlocked=true、无 direct linked checkout 的已解锁报告（可能来自之前购买的 credits/订阅，不等同新收入）。A+B 不等于该周期全部 Stripe 收入，也不应按用户和日期粗略 join 制造精确付款链路。
- 需要考虑历史 Task retention 清理：Payment 指向已清理任务时 join 不到 FaceAnalysisTask，并不意味着付款或解锁失败；未关联旧 task 的实际值由 Stripe/Webhook 审计与历史日志共同验证。

**最新裁决：** Stripe 实际 Consumer 收入规模 $77.78/22 payments 已确认（用户提供）；direct Advisor report checkout **INCONCLUSIVE，缺 Production Payment.unlockTaskId 聚合结果**；先买 Credits 后使用 Advisor **INCONCLUSIVE，缺已解锁 FaceAnalysisTask/服务端 quotaSource 去重结果**。不得把 $77.78 归为 Advisor 收入，也不能把 0 个 Stripe 专门 Advisor 商品当成零 Advisor 付费使用。

**只读 SQL 查询工具：** 见 /mnt/data/visutry-p0-advisor-payment-readonly.sql（本地会话工件，不代表已在 Neon 执行）。


---

## 13. Production Neon 实证裁决：Advisor 付款及付费后 Try-On（2026-11-02）

**证据属性：** 用户直接提供已在 Neon Production 执行的两轮 SQL 汇总结果。查询按 Payment.completedAt 2026-10-04 00:00 UTC 至 2026-11-01 00:00 UTC（左闭右开）；第二轮 SQL 源文件 `visutry-p0-remaining-evidence-readonly-v2.sql` 已核对。以下不把不同日期窗口/系统口径拼接成用户漏斗，也不披露个人身份。

### 13.1 付款时明确绑定 Advisor 报告

第一轮 Q1：Payment.COMPLETED 22 笔，总额 $71.78。16 笔 CREDITS_PACK / $47.84 有 unlockTaskId，属于 **direct Advisor report-attached Checkout**；另5笔 CREDITS_PACK / $14.95 和1笔 PREMIUM_MONTHLY / $8.99 没有 attached report。12个历史 attached task 当前不在 FaceAnalysisTask 保留表；不能因任务缺失推断未解锁，仍保留的4个均 reportUnlocked=true。

第一轮 Q3：同期创建的 FaceAnalysisTask，当前保留134条、完成101条，其中24个 completed reportUnlocked，分布13个用户；4个与 attached Checkout 关联，20个无直接 attached Checkout 但该用户存在先前成功支付。**20个不是额外20笔付款，也不能只凭历史付款记录证实逐任务花费来源**。

第一轮 Q2：Google Organic + landing EN AI guide 有6笔/$17.94，全部 attached Advisor；EN Face Analysis 有2笔/$5.98，2笔 attached；EN Detector 有2笔/$5.98，2笔 attached；Gentle Monster 品牌页有2笔/$5.98，2笔 attached。以上是 Payment attribution 中的首次 landing 与来源，不等于某次 Try-On 的精确来源。

### 13.2 付款用户 Try-On（第二轮已执行 SQL）

| First landing cohort（不限制来源） | Completed payments | Gross USD | Attached Advisor | Consumer Try-On 7d post | Completed Try-On 7d post | Payment records with >=1 completed Try-On post |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| EN AI guide | 6 | 17.94 | 6 | 26 | 25 | 5 |
| EN Face Analysis | 4 | 11.96 | 3 | 38 | 35 | 3 |
| EN Detector | 6 | 23.94 | 4 | 56 | 56 | 5 |
| Gentle Monster | 2 | 5.98 | 2 | 12 | 9 | 2 |
| Other landing | 4 | 11.96 | 1 | 28 | 16 | 2 |
| **Total（付款 cohort 的聚合，不是去重用户总数）** | **22** | **71.78** | **16** | **160** | **141** | **17** |

SQL 使用 payment.checkout_id 去重付款、task.id 去重任务；Try-On 仅限定 t.userId=Payment.userId、t.origin=CONSUMER、createdAt 在付款前/后7日。**141/160=88.1% 只是这批付费用户的付款后任务完成比例，不是全站 Try-On 完成率；17/22=77.3% 是付款记录有后续成功任务的覆盖比例，不是唯一付费用户率或因果转化率。** 一名用户可能多笔付款且多个窗口交叉；同一 Try-On 可在不同付款 cohort 计入多次，故总和可能重复，不能当全局去重任务。且2026-11-02查询时10月末付款的后7天观察**尚未成熟**，并且历史任务可能因留存策略被删除，付款前仅4次观察不代表没有先前使用。需固定成熟 cohort 后复核。

**P0-1 Decision：** `PAID DEMAND = VERIFIED`、`PAID BUYER PRODUCT USE = VERIFIED`、`10x REPLICABILITY = INCONCLUSIVE`。可针对已经带来 Advisor 付款的 Guide/Detector/Advisor 自然入口做小范围转换实验，保留付费个性化产品边界。

**P0-2 Decision：** Gentle Monster 的2笔来源付费均 attached Advisor；2笔付款后共关联12个 Consumer Try-On、其中9个完成，且2笔均对应付款用户后续有成功 Try-On。`BRAND-LANDING → PAYMENT → USER-LEVEL TRY-ON = VERIFIED`，没有可审计同会话 BYO-frame Try-On 来源证据，**`BRAND-LANDING → INDEPENDENT USER-SUPPLIED TRY-ON COMPLETION = UNVERIFIED`**；VisuTry 不供应品牌 SKU，**不将官方商品试戴作为目标或产品缺陷**。不能扩张9→90品牌，也不能声称这一入口已经实现10×。

### 13.3 失败 Checkout 与账务差额

第二轮 Q2：**14条 FAILED Payment，合计标价 $41.86，全部 statusReason=checkout_session_expired**，即结账会话过期/未完成，不是14次支付方式拒绝，也不是收入。GA4恰好14 purchase/$41.86属数值巧合，未经 stripeSessionId 关联不能推断为同一批交易。

第二轮 Q3：COMPLETED Payment 21 CREDITS_PACK/$62.79 + 1 PREMIUM_MONTHLY/$8.99，均 `stripe_webhook_paid`，且 createdAt 全在同期窗口内。**Stripe 用户提供的对账为20 Credits Pack/$59.80 +2月订阅/$17.98，共22笔/$77.78；Neon 总金额差$6、类型各差1，仍不可称逐单 reconcile PASS。** 当前代码 `invoice.payment_succeeded` 重置订阅配额但不记独立 Payment 收入行，可能解释部分续费漏记；必须核对 Stripe Checkout Session/Invoice/PaymentIntent ID 和具体事件时间后才能 RCA。

**行动门槛：** (1) Stripe/Neon 一笔笔对账消除$6差额或确认其原因；(2) 完整成熟7天的 paid-buyer task 窗口重新核算去重用户及避免交叉 cohort；(3) Axiom/GA4 的品牌页面→具体试戴同会话链路或合法品牌SKU来源证据。现阶段停止无依据的批量品牌内容扩张。


---

## 14. Brand BYO boundary correction & 两个 P0 的下一验证工作包（2026-11-02）

### 14.1 产品事实 / 不建设假 SKU

2026-11-02 用户明确：**VisuTry 没有提供 Gentle Monster 商品**。GitHub main 再次复核 `src/config/brand-try-on-content.ts`、`src/app/[locale]/(public)/brand/[brand]/page.tsx`、`src/components/analytics/GrowthFunnelLink.tsx`：

- 当前九个 curated brand 页面展示的是 **independent style references / editorial frame directions**，不是品牌官方产品、不在本站销售、不预设库存或预装镜框；页面明确非品牌授权/关联。
- 真实 Try-On 是用户自行上传人像和实际镜框图片/截图。通过 `GrowthFunnelLink` 到通用 `/en/try-on/glasses`，已经设置 `source_page`、`destination=glasses-try-on`、`cta_location`、`query_cluster` 等事件上下文。**不需要创建 GM SKU 目录，也不必去抓取品牌图或承诺品牌官方试戴**。
- **研究问题改为**：多少来自该品牌搜索入口的独立 Consumer 访客，理解并接受 BYO-frame 图像要求，完成自己选择的镜框试戴、继续 Advisor、并产生可核实的收入？此“品牌入口转为独立工具使用”的效果可以增长，即使实际上传的是其它品牌或无品牌镜框。
- 历史「两位 Gentle Monster landing 付款者在付款后 7d 内有12次 Consumer Try-On，其中9次成功」是 **payer-user-level correlation**，不是品牌产品级完成，也不是同一 session 内由页面 CTA 引导的完成；**不应该再用“没有 GM 官方商品”解释流失或提出 SKU 供给工程**。

### 14.2 证据与优先级

- **P0-1 Advisor**：生产 Neon 2026-10-04～31 完成 22 笔 Payment / $71.78，其中 16 笔 $47.84 在 Checkout 明确 attached `unlockTaskId`；Google Organic EN glasses guide 6 笔、其中 6 笔 Advisor attached。**Paid demand VERIFIED**，而非“Advisor 付费不确定”。未核实扩大获客后的边际转换率/10×可复制性。
- **P0-2 Brand BYO**：GSC 同期 GM 页面 532 点击/1610 展示（同口径早期623点击）；Neon GM first-landing + google organic 2 笔/$5.98，均 attached Advisor；该付款用户付款后7日任务12 / 完成9（但不是独立会话归因）。**Entry→paid Advisor association VERIFIED**，**brand entry→BYO actual task completion at same session UNVERIFIED**。
- **Stripe vs Neon reconciliation**：Stripe 用户核验 22笔/$77.78 (20 Credits, 2 Monthly)，Neon 22笔/$71.78 (21 Credits, 1 Monthly)；$6.00 差额及类型错配独立保持 OPEN。生产 webhook `invoice.payment_succeeded` 更新额度但不插入新的 `Payment` 收入记录，属于可审计潜在续费账务盲点，**不能在未匹配 Invoice/Checkout session 前断言其为本次 RCA**。
- **测量边界**：上轮付款后7天任务的用户级关联不能去重跨付款 cohort；10月底的新付款未完整经过7天；Free Detector 的核心使用不产生 per-use server log；不能强迫图片或私人内容加入 analytics。

### 14.3 P0 work gates（下一轮 1–2 个实质性改进，不是新增页目标）

| Gate | 立即可做的证据/实施 | 验收/否定条件 |
| --- | --- | --- |
| **A1 付费转化** | 以 EN guide / Advisor / Detector 的 eligible organic landing sessions（GA4）为分母；Neon verified `unlockTaskId` 和匿名事件为结果，先统一时区、内部流量和成功支付口径；对 2026-11-01 #484 移动 CTA 做 7 日后观察 | 观察是否提升真实支付及报告完成，而非仅点击；单个窗口样本低不能强行作统计显著结论 |
| **B1 品牌 BYO 漏斗** | 对九个品牌页（优先 GM）已有 `source_page` + `cta_location` 的 `seo_funnel_click` 和 `tryon_started/completed` 按匿名 `consumer_funnel_id` **同浏览器会话**结合；需确认当前 server-side Axiom 是否保留来源，若存在 join 缺口仅补最低限度、隐私安全事件 | **看有多少人真的提交自带镜框图片且生成成功**；不要求任何品牌商品 ID，不读取原照片内容，不构建 GM 库；绝不从两位付款用户反推整体品牌转化 |
| **C1 账务对账** | Stripe 2026-10-04～31 UTC `Checkout Session/PaymentIntent/Invoice` 与 Neon `Payment.stripeSessionId` 逐单核对，审视第二笔月订阅是首次购买还是续费；分别报告正反遗漏及时间边界 | 解释并分类 $6.00 差额、21/20 Credits 与 1/2 Monthly 错配；不得擅自将退款、过期 checkout、收入记账修成生产状态 |
| **D1 成熟 Cohort** | 在 2026-11-08 后重算所有 Oct31 付款可完整观察的7日 user-level Try-On；以用户第一笔真实付款为 anchor，避免交叉窗口重复，注明已清理任务造成右/左删失 | 复现启动率、成功率、合格付费；不将用户级同窗关联称为品牌/同会话因果归因 |

**执行顺序**：先 C1/A1 的真实商业收入/来源，再 B1 的 BYO 动作归因；不追加品牌商品工程、不批量新增页面、不干扰 Nov1 已部署 CTA 的观察窗口。任何新版本 UX 必须是小范围独立实验、完整 CI 与真实上线验收之后才能声称 lift。

**总体决策**：P0-1 `PAID DEMAND VERIFIED / SCALE UNPROVEN`；P0-2 `BRAND SEARCH → INDEPENDENT ADVISOR PAID VERIFIED / BYO TOOL SESSION COMPLETION UNPROVEN`；**没有任何 10× 增长赢家被证明**。



### 14.4 现有事件链路审计（main 代码可证实；生产事件未验证）

无需先开发新的品牌商品或新的服务器归因能力。已逐文件核验：

1. `src/app/[locale]/(public)/brand/[brand]/page.tsx` 用 `GrowthFunnelLink` 发送 `seo_funnel_click`，字段含 `source_page=/[locale]/brand/gentle-monster`、`destination=glasses-try-on`、`cta_location=hero-primary/style-card-1…4`。
2. `GrowthFunnelLink.tsx` 调用 `setGrowthContext`，将源页/意图写入会话的 `sessionStorage`；`analytics.ts` 的 `getSessionAttribution` 会同时保留首次 landing_page + 当前增长源页，`sendEvent` 传播到后续 `tryon_started/completed`。
3. `analytics-v2.ts` 给这些事件添加匿名 `consumer_funnel_id`，向 GA4/dataLayer 发送，同时通过 `recordConsumerFunnelEvent` 的受限白名单上报 first-party。
4. `/api/analytics/consumer-funnel` 的安全白名单允许 `landing_page/source_page/destination`，并以客户端不能伪造的服务器规则标记已知 TEST。该链路不会上传照片、SKU、用户 ID 或任意文字。
5. 免费 Detector 完成事件刻意**不上报服务器**，不要因为研究 P0-2 而新增对免费检测的每次 Vercel Function 调用。

**工程裁决：NO NEW INSTRUMENTATION YET。** 现在应先只读查询 `visutry-traffic-pro` 的 event_name + source_page + landing_page + consumer_funnel_id + traffic_class 与 `tryon_started/completed`。只有真实生产事件确认源页/任务结果丢失（不是数据读取权限不足）时，再提交精确的最低成本改动及测试计划。browser sessionStorage 生命周期、用户新开标签、登录跳转及 GA4 AdBlock 造成的缺失必须作为归因覆盖率单独记录，不应虚构为零转化。

**账务 RCA 唯一 Issue：** https://github.com/franksunye/VisuTry/issues/508 。配套私密 Neon Query 单语句本地文件 `visutry-p0-byo-finance-matured-cohorts-2026-11-02.sql`；尚未执行 Neon，不宣称产生新数据。


---

## 15. 第三轮 Neon 执行结果：22 笔 Checkout 精确列出，首付用户 7d 去重（2026-11-02）

**来源：** 用户粘贴 `Pasted text(4).txt`，Neon Production 单条只读 SQL 已实际执行产生 `CHECKOUT_SESSION_AUDIT` ×22、`PAYMENT_DAY_LEDGER` ×16、`MATURED_FIRST_PAYMENT_BUYER_7D` ×5，总计 **43 行**。对用户上传的 CSV 使用结构化解析，对三部分独立求和/去重核验：**22 个互不重复的 Checkout ID 尾段，21 笔 $2.99 Credits、1 笔 $8.99 月订阅，合计 $71.78；16 笔附着 Advisor unlock；按日小计与逐订单汇总完全一致。** 仅发布聚合结果，不将 Checkout / PaymentIntent 后12位发到 GitHub。

### 15.1 成熟首购用户 cohort（严禁混淆付款记录）

**SQL 口径**：全历史 Payment 查找每人最早 `COMPLETED`，anchor 必须在 2026-10-04（含）到 2026-10-26（不含），再取其付款后7天创建的 `CONSUMER` TryOnTask。新近10/26–10/31购买因为尚未完成7天观察而不进入。分组按用户**首次付款记录的 landing_page**，并不是某次试戴的同会话页面来源。任务已保留且落在7天窗口，不能重建已删任务；不同用户不重复，但只有当前保留样本。

| 首次付费来源（不限制 acquisition source） | 首购用户 | 首购附着 Advisor | 保留7d Try-On | 完成 Try-On | 至少完成一次的首购用户 |
| --- | ---: | ---: | ---: | ---: | ---: |
| EN Detector | 5 | 4 | 56 | 56 | 5 |
| EN AI guide | 5 | 5 | 22 | 21 | 4 |
| EN Face Analysis | 2 | 1 | 6 | 3 | 1 |
| Gentle Monster（BYO 独立品牌指南入口） | 1 | 1 | 8 | 5 | 1 |
| Other landing | 4 | 1 | 28 | 16 | 2 |
| **Total** | **17** | **12** | **120** | **101** | **13** |

**合法描述：** 13/17（76.5%）成熟首购用户在其付款后7d内有至少1次**保留的成功** Try-On；101/120（84.2%）为**该样本保留任务**的成功比例，非全站生成质量指标、非同会话有机来源转化率。单用户可能多任务，故不将 task 数除以访客数作为转化。免费 Detector 设备端行为仍非 first-party telemetry 的完整免费分母。

**Gentle Monster：** 十月该入口共有2笔 $2.99 已付 Advisor-attached Checkout；但成熟首购组只有**1 位**，其付款后8次保留 Consumer TryOn，其中5次完成。另1笔发生10/28、没有达到这次 SQL 的 maturity cutoff，**其未入组绝不能解读为未试戴**。不要要求/假设 VisuTry 拥有任何 Gentle Monster SKU/产品；成功定义是用户自行准备人像与镜框图完成通用试戴。

### 15.2 付款对账：单一数据库口径 PASS，跨系统仍 FAIL

22个 Checkout ID 的 **12位尾段全部唯一**，每条都有 `paid_at_utc`，且每笔 `CHECKOUT_SESSION_AUDIT` 金额/类型汇总与 `PAYMENT_DAY_LEDGER` 逐日小计完全一致；Neon 内部汇总的一致性 `PASS`。其中唯一月订阅 Checkout 在 **2026-10-27 02:17 UTC**；生产库的本次窗口无第二笔月订阅 Checkout。**Stripe 人工对账仍是20 Credits +2 Monthly=$77.78**，Neon 是21 Credits +1 Monthly=$71.78，差 $6。外部 Stripe 逐项 ID 数据尚未提供到当前报告，**Stripe↔Neon ID-level reconciliation = OPEN**。不能仅凭日维度或 ID 尾段判定哪笔错记；也不能把已成功付款的 `Payment` 任意更改成其它商品类别。

**Webhook code hypothesis retained, not RCA**：`invoice.payment_succeeded` 对续费只更新 `premiumUsageCount`，不写新 `Payment` 账务事件，是一个明确实现差异；是否解释实际第二笔 $8.99 月订阅还需查 Stripe Invoice/Checkout 事件，并从 Stripe 端核验额外 Credits 算在哪个统计窗口/产品中。Issue https://github.com/franksunye/VisuTry/issues/508 保持 OPEN。

### 15.3 工作优先级的更新

1. **P0-1 = PAID DEMAND VERIFIED / POST-PAYMENT USE OBSERVED / 10× INCONCLUSIVE**。十月16笔 direct Advisor Checkout 已证实；成熟首购 12/17 付款时绑定 Advisor，13/17 后续有成功 Try-On（这些并非同一个交集人数，不要错误拼接漏斗）。
2. **P0-2 = BRAND-ENTRY PAID ADVISOR VERIFIED / BYO FRAME USAGE BY BUYER OBSERVED / SAME-SESSION BRANDED LANDING FUNNEL INCONCLUSIVE**；无需 GM SKU，也不应把未来“是否使用 GM 品牌镜框”当作 P0 验收标准。
3. 下一步最小跨源证据：**Stripe 完整成功交易 Checkout Session/Invoice ID 或脱敏尾段+UTC时间+金额+类型**（须确认 Stripe 页面统计的是 Payments 还是 Invoices），与本轮22笔 Checkout 明细逐项比对。若能获得 Axiom 匿名 `consumer_funnel_id` 的 source_page→tryon_completed 同会话结果，再为 P0-2 评估是否进入 MODIFY/SCALE；若没有结果，记 UNAVAILABLE 而非 0%。


### 2026-11-03 — Independent GSC weekly cross-check (pre-release only; no 10× decision change)

**Source:** live connected Search Console URL-prefix `https://www.visutry.com/`, Web, exact canonical page aggregation; retrieved 2026-11-03. Compared two non-overlapping complete 7-day periods **Oct 18–24 vs Oct 25–31** (both BEFORE Nov 1 UX/Nov 2 SEO releases). Do not treat these as intervention outcomes.

| Canonical URL cohort | Oct 18–24 clicks / impressions | Oct 25–31 clicks / impressions | Readout |
| --- | ---: | ---: | --- |
| EN Detector | 399 / 14,090 | 395 / 15,623 | clicks −1.0%, impressions +10.9%; CTR 2.83%→2.53% (mix/ranking confounded) |
| EN AI glasses guide | 251 / 5,235 | 239 / 5,400 | clicks −4.8%, impressions +3.2%; CTR 4.79%→4.43% |
| EN Advisor landing | 60 / 1,145 | 81 / 1,395 | clicks +35.0%, impressions +21.8%; *not* proof of payment gain |
| EN Gentle Monster | 130 / 376 | 119 / 456 | clicks −8.5%, impressions +21.3%; CTR 34.6%→26.1%, may be query mix |
| EN Oakley | 13 / 296 | 8 / 340 | low-volume; no BYO completion conclusion |
| JA Detector | 109 / 1,016 | 122 / 967 | clicks +11.9% |
| ES Detector | 55 / 642 | 38 / 707 | clicks −30.9%; needs query/country decomposition |
| EN BYO photo | 1 / 105 | 3 / 144 | extremely small; no proven nonbrand demand from these page aggregates |

**Proof / contradiction / decision:** Demand exists for E2 Guide/Advisor and E1 GM; Advisor landing clicks grew while Guide clicks fell, contradicting a claim that all qualified search surfaces move together. The apparent GM CTR fall is not a post-#499 regression because both weeks precede that release. No production session-linked GA4/Axiom/Payment read in this run; Windsor connected accounts list has Search Console only (GA4 and Stripe **UNAVAILABLE via this connector**), and no Axiom session-linked data access established. Consequently **E2: INCONCLUSIVE (commercially promising from previously verified 6 attached Google Organic Guide payments)**; **E1: INCONCLUSIVE (two historically attached GM payments do not establish same-session BYO Try-On)**; **E3: HOLD research-only**, **E4: HOLD without share→open→independent completion evidence**, **E5: HOLD without repeatable attributable qualified referrals**. **Overall: NO SCALE / 10× unvalidated.**

**Next gated read:** Nov 8/9 first full post-Nov-1 7-day UX cohort, using actual same-session organic landings→starts→completed jobs and verified attached payments (or mark each unavailable); do not introduce a second UX experiment while observing. On/after Nov 29 evaluate complete post-release 28d GSC by exact URL/query and country/device. This entry adds a fresh *pre-intervention control* only; no code, entitlement, production or experiment change.


### 2026-11-06 — E1/E2 cross-window negative controls, E3/E4 demand check, observability gate

**Source / methods.** Read 2026-11-01 archived V1.1 and active GTM/SEO ledger, reviewed current main Consumer funnel implementation and live public product copy. Fresh authenticated connected Windsor.ai Search Console URL-prefix `https://www.visutry.com/`, **Google Web**, retrieval 2026-11-06; complete non-overlapping pre-intervention 28-day windows **2026-09-05–10-02 vs 2026-10-03–10-30**. The latter is the pre-Nov1 UX / pre-Nov2 SEO baseline. Additional latest daily GSC page rows were available through **2026-11-04** (Nov5 not yet returned), far too early for the 7d CTA and 28d SEO readout. GSC pages vs explicit query×page rows are distinct dimensions with query anonymization; never mix their sums or substitute for GA4 session cohorts.

| Owner / cohort, 28-day page totals | Sep 5–Oct 2 clicks / impressions / CTR | Oct 3–30 clicks / impressions / CTR | Decision-relevant read |
| --- | --- | --- | --- |
| EN Guide (E2) | 1,118 / 16,596 / 6.74% | **967 / 20,374 / 4.75%** | **−13.5% clicks despite +22.8% impressions**; SERP/intent performance had weakened *before* the Nov2 content release, not evidence that the new release failed |
| GM independent brand (E1) | 623 / 1,584 / 39.33% | **532 / 1,610 / 33.04%** | Existing very high search relevance but fewer clicks; avg pos 3.04→3.33 |
| Oakley independent brand (E1) | 43 / 1,299 / 3.31% | **37 / 1,206 / 3.07%** | Much weaker click capture than GM; avg pos 7.22→7.64 |
| Ray-Ban independent *blog guide* (E1) | 34 / 3,761 / 0.90% | **26 / 4,128 / 0.63%** | Site already has a distinct Ray-Ban editorial owner; 28d query contains `ray ban`: only **8 clicks / 2,060 visible query impressions**, mostly queries for official-brand virtual try-on; avg page pos 7.95→8.01. No evidence that cloning GM's brand template would replicate GM's top-ranking performance |

**Attribution caveat.** Different brand intents, content types, rankings, and SERP composition confound any naive GM-vs-Ray-Ban CTR comparison. GM's visible query `gentle monster virtual try on` alone returned 85 clicks / 196 impressions at avg pos 1.32; GM's full page clicks 532 are **not** all accounted for by individually exposed query rows. GSC click signal is not a BYO-frame uploaded/completed job, and VisuTry provides no official brand SKU. Public GM/Ray-Ban/Oakley pages explicitly state independent non-affiliation; public generic Try-On explains users bring their portrait and product photo/screenshot. Oakley's official site also has its own VTO, a **qualitative competition explanation**, not measured causality. **E1 expansion judgement: NO GO for scaled copy-and-paste brand landings; existing three owners remain research subjects; E1 same-session outcome INCONCLUSIVE.** This cross-window check reinforces V1.1's Ray-Ban mismatch, not a newly proven business failure.

**E3/E4 weak *site-level* demand evidence (Oct 3–30).** GSC exposed exact `query contains fit`: **7 clicks / 267 impressions** (many mean *which glasses suit my face*, not measurement); `frame width`: **0 visible query rows**; `width`: **2/11**; `compare`: **0/60** (includes French non-commercial questions). Existing EN sizing guide `/en/glasses-guide/how-wide-should-glasses-be-for-my-face` had **0 clicks / 4 impressions**, while all eight locale/root URLs with the same slug together had 3 clicks / 187 impressions. These are the site's **currently captured** queries, **not total market volume**. Thus no justified E3 fit-accuracy engineering investment or E4 sharing program yet; investigate only if first-party qualified completion or independent third-party referral evidence appears. E5 external/AI distribution has **no verified new same-session qualified referral or completed job in this run**; HOLD.

**Observable funnel contract reviewed from main, not from production event rows.** `GrowthFunnelLink` emits `seo_funnel_click` to GA4/dataLayer and sets `source_page` within `sessionStorage`. `analytics-v2.ts` attaches an anonymous per-browser-tab `consumer_funnel_id`; first-party `/api/analytics/consumer-funnel` forwards allowlisted actual `tryon_started/completed` events to traffic telemetry, with server test-cookie classification. **`seo_funnel_click` is not allowlisted to first-party Axiom**, so first-party alone does not count every link click/abandonment, although later starts/completes should retain `source_page` when storage/navigation persists. Detector's local completion intentionally causes **no per-use server event**; do not add CPU load to replace its missing server denominator. No production Axiom rows read, so no confirmed task-level joined result, event coverage, or precise paid conversion yet; new instrumentation is **NOT authorized or needed without read evidence**.

**Data-source status 2026-11-06:** Windsor connected accounts expose **GSC only**. GA4 and Stripe are **UNAVAILABLE** via current connection; Axiom/Neon read-only event/payment data **UNAVAILABLE** in this execution; connected Browser read blocked by missing originating browser context. Do not backfill fake zero results, calculate cross-system conversion percentages, or replay old Stripe/Neon reconciliation. Historic Oct report-attached Guide payments remain valid prior evidence only. Resource costs (AI/Vercel CPU), refunds and qualified session/payment deltas therefore **NOT MEASURED THIS RUN**.

**Important experiment contract correction.** Main `src/config/pricing.ts` current defaults are `FREE_TRIAL=1`, `CREDITS_PACK=30`, `MONTHLY_SUBSCRIPTION=90`, `YEARLY_SUBSCRIPTION=1260` (all environment-overridable); public `/en/pricing` likewise advertises **1 included credit / 30 pack**, not the outdated 3-free-use checkpoint inserted in the prior SEO ledger. This is **measurement-copy correction**, not a newly approved price/entitlement change; actual per-user live environment/entitlement was not read. Protect the presently advertised one-credit journey and paid Advisor unlock.

**Decision matrix (market↔product, with counterevidence):** E2 photo-based Advisor: **INCONCLUSIVE; PRIMARY** (stronger prior attached paid evidence and sustained Guide search demand, but negative CTR trajectory and no new completion/payments); E1 GM/Oakley/Ray-Ban independent BYO: **INCONCLUSIVE; NO BULK SCALE** (GM rank-outlier, Ray-Ban weak, no session-joined completed job); E3 sizing/fit: **HOLD** (product gap possible but no qualified demand/use proof); E4 Compare/Share: **HOLD** (no independent share→visitor→completed job); E5 GEO/external: **HOLD** (no attributable repeatable qualified referral). **No validated 10× growth engine; production unchanged.** Next decision checkpoint is **Nov 8/9** after Nov1 CTA has a complete observation window; compare eligible organic landing cohorts→actual Advisor/Consumer Try-On starts/completions→report-attached paid Checkouts/refunds with consistent session identities, if access is available. **On/after Nov29** evaluate first complete post-Nov2 SEO 28d *after documented re-crawl*, not an arbitrary calendar month. Insufficient post-release sample or data access ⇒ INCONCLUSIVE, not success or zero.


---

### 2026-11-10 — First post-release GSC 7d checkpoint: acquisition rose, qualified outcomes unobserved

**Pre-registered source and timing.** Connected first-party Windsor.ai Search Console account `https://www.visutry.com/`, Web, retrieved **2026-11-10**. Two fully disjoint 7-day, same-weekday comparison windows: **2026-10-25–31** (pre Nov1 CTA + pre Nov2 SEO) vs **2026-11-02–08** (after releases; Nov1 excluded because publication may have been partial). GSC dated through Nov8 at read time; its most recent days can still be revised. This is a **preliminary search acquisition checkpoint**, NOT a controlled A/B experiment, an index/crawl confirmation, or the promised browser-session 7-day CTA outcome readout. Four-page SEO release PR #509 changed copy simultaneously, and brand handoff PR #499 changed content, so temporal coincidence does not establish effect.

**Site total (sum of GSC date×page rows):** **1,295 clicks / 37,676 impressions, CTR 3.44% → 1,435 / 40,962, CTR 3.50%**; **+140 clicks (+10.8%)** and **+3,286 impressions (+8.7%)**. Query-level data may omit anonymized queries; do not reconcile visible query subtotals by assuming missing = nonbrand or zero. Country/device query-level rows returned substantially smaller totals than page-only rows: they are **not valid complete device/country denominators** in this connector response.

| Search owner (GSC exact canonical page) | Oct25–31 clicks/impressions | Nov2–8 clicks/impressions | Readout (not qualified completions) |
| --- | --- | --- | --- |
| EN Detector `/en/face-shape-detector` | 395 / 15,623 (2.53%) | **356 / 16,112 (2.21%)** | −39 clicks; exact `face shape detector` **173/10,225 (1.69%) → 174/9,848 (1.77%)**, while high-intent guard `face shape detector for glasses` **30/157 (19.1%, pos2.94) → 20/129 (15.5%, pos4.40)**; guardrail deterioration merits watch, not immediate causality/revert claim |
| EN Guide `/en/blog/ai-face-analysis-for-glasses-guide` | 239 / 5,400 (4.43%) | **253 / 6,073 (4.17%)** | +14 clicks but worse page CTR/avg position (7.93→8.64); exact `what glasses suit my face upload photo` **26/396 → 27/434**; broader `which glasses suit my face` **4/406 → 6/499**. Qualified paid Advisor outcomes *not available* |
| EN Advisor `/en/face-analysis` | 81 / 1,395 | **96 / 1,656** | +15 clicks; no safe inference of Advisor report starts or paid unlocks |
| Gentle Monster independent brand `/en/brand/gentle-monster` | 119 / 456 (26.10%) | **164 / 464 (35.34%)** | +45 clicks despite near-unchanged impressions; `gentle monster virtual try on` **22/55 → 31/62**, avg pos1.55→1.52. Stronger search capture; **NOT** proven GM→self-supplied-frame Try-On same-session |
| Oakley independent brand | 8 / 340 | **8 / 368** | Flat clicks; no GM-template replication case |
| Ray-Ban independent blog guide `/en/blog/rayban-glasses-virtual-tryon-guide` | 5 / 980 | **5 / 868** | Flat; large exposure but thin clicks, no direct BYO evidence |
| JA Detector | 122 / 967 (12.62%) | **181 / 1,487 (12.17%)** | **+59 clicks (+48.4%)**, almost all qualified-query evidence still about free on-device detection; primary `顔の形診断 カメラ 無料` **64/462 → 73/522**, pos6.10→5.29 |
| ES Detector | 38 / 707 | **47 / 902** | +9 clicks; growth mostly impression-led, CTR 5.37%→5.21% |
| EN user-supplied-frame photo landing `/en/try-glasses-on-photo` | 3 / 144 | **3 / 163** | No confirmed *visible* nonbrand clicks (2 visible brand clicks post; remaining click anonymized); no evidence screenshot entrance scaled |
| EN generic Try-On `/en/try-on/glasses` | 2 / 335 | **1 / 186** | Almost no search capture, not a near-term scalable generic head query |

**Mechanism attribution caution:** GM +45 and JA +59 sum to **104 / 140 (74%) of the *arithmetic* site-wide net click change**, **not** 104 incremental qualified users, not an inferred causal effect and not verified paid growth. Guide `what glasses suit my face upload photo online free` visible query **13/174 (pos2.14) → 0/108 (pos2.57)** warrants inspection, but this may reflect truthful exclusion of people expecting a *free personalized report*; do not optimize raw clicks at the expense of preserving paid individualized Top Picks. Search total click lift with no completed task/payment lift must be classified **acquisition-only / commercial INCONCLUSIVE**.

**Deployment/content and access:** Public web crawl fetched current EN Detector ("Free Face Shape Detector Online"), EN Guide ("What Glasses Suit My Face? Upload a Photo"), ES Detector and EN screenshot/BYO landing on Nov10 (web crawl says yesterday); JA URL could not be retrieved by web tool, so exact public JA HTML, Google index refresh, canonical/hreflang *not fully audited*. GitHub PR #499 remains merged; no new experiment this run. Windsor connected connector inventory exposes **Search Console only**; **GA4/Stripe absent**. Browser context unavailable (extension origin not present); production **Axiom/Neon/Stripe 2026-11-02–08 anonymous session/task/paid/refund/cost rows unavailable**. Vercel metrics schema lookup returned 404 and team integration listing 403; therefore do not manufacture CPA, AI cost, CPU or paid-conversion rate, and do not equate GSC click totals to eligible GA4 sessions.

**Decision / counterevidence / next falsifiable gate:**

| Hypothesis | Fresh evidence | Counterevidence / gap | Decision |
| --- | --- | --- | --- |
| **E2** Guide/Advisor/Detector→paid individualized Advisor | Guide +14 and Advisor +15 clicks; prior Oct Guide six real Advisor-attached payments remain historical proof | EN Detector −39 clicks; Guide CTR weaker; no post-CTA browser-session starts/completions or verified payments; guardrail `for glasses` declined | **INCONCLUSIVE / retain P0**, no second UX experiment and no SCALE; inspect first valid same-session/read-only Nov2–8 funnel before proceeding |
| **E1** independent GM/Oakley/Ray-Ban→user BYO Try-On | GM +45 clicks and 35.34% page CTR; true independent BYO instructions live | Other brand owners flat; no first-party session-linked two-image upload→actual `tryon_completed` nor new verified paid record | **INCONCLUSIVE / NO BULK SCALE**; preserve existing owners only |
| **E3** Fit confidence | No new support from paid qualified search/use | Physical fit cannot be validated solely by 2D try-on, existing captured fit demand thin | **HOLD product build** |
| **E4** Compare/share loop | Existing product capability | No share→independent visitor→completed task evidence | **HOLD distribution experiment** |
| **E5** GEO/offsite | Public content useful/indexable in part | No fresh verified third-party referral→qualified completion; no scalable proof | **HOLD scale** |

**Operating rule:** Until **one valid 7-day read-only session cohort** joins (a) source/landing and `consumer_funnel_id`, (b) real `tryon_started/completed` or Advisor report-completed, (c) report-linked `Payment.status=COMPLETED`/refund and AI/CPU cost, preserve **P0 E2 first, E1 second** and classify both **INCONCLUSIVE**, rather than reopening trivial ledger SQL or declaring 10×. The first available late-Nov 28-day search window must be interpreted **after a verified Google recrawl/processing date**, with preperiod and country/device/query composition checks. If two comparable 28-day commercial windows never show additional qualified completions with acceptable positive contribution margin, **NO GO for scaling that entry**; if the data feed itself is unavailable, state **INCONCLUSIVE, not zero**. No production/entitlement/pricing changes in this run.

### 2026-11-12 — 英文选镜 Guide 的首个双周商业验收

**E2 裁决：保留为首要自然入口，增量效果 INCONCLUSIVE。** 后窗有两笔 Guide Google 自然来源、结账时已绑定报告的实付订单，其中一份仍能直接验证已完成且解锁。GA4 中自然落地会话持平，启动和完成会话均减少。后一周多一笔订单不足以判断改版增量或贡献毛利。

| 英文 Guide，同名日历周 | 10 月 25–31 日 | 11 月 2–8 日 |
| --- | ---: | ---: |
| GSC Web，页面点击 / 展示 | 239 / 5,400 | 253 / 6,073 |
| GA4，Google 自然落地会话 | 238 | 240 |
| GA4，有 Advisor 启动事件的会话 | 19 | 14 |
| GA4，有 Advisor 完成事件的会话 | 18 | 14 |
| GA4，完成会话 / 同源自然落地会话 | 7.56% | 5.83% |
| Axiom，观察到 Advisor 完成的独立匿名浏览器会话 | 8 | 9 |
| Neon 已绑定报告且逐笔匹配 Stripe 成功付款 | 1 笔 / $2.99 | 2 笔 / $5.98 |
| 上行订单中，保留任务可确认完成且已解锁 / 当前无同一用户对应任务 | 0 / 1 | 1 / 1 |
| 上述订单截至 11 月 12 日的退款标记 / Stripe 已退款交易 | 0 / 0 | 0 / 0 |

- **流量和行为口径。** GSC 为 `www.visutry.com` 的英文 Guide 精确 URL。GA4 为 `visutry.com` 的着陆页报告，报告时区已核对为 China Time（UTC+8）。筛选 `Session source / medium = google / organic`、精确着陆路径 `/en/blog/ai-face-analysis-for-glasses-guide`，分别读取 Sessions，以及增加 `eventName = face_analysis_started` 或 `face_analysis_completed` 后的 Sessions。每一行按会话去重；事件分组未验证同一会话内的步骤顺序。Axiom 为生产 `visutry-traffic-pro`，按 UTC 半开区间、相同落地路径、Google 自然来源和 `traffic_class=production_candidate` 过滤 `face_analysis_completed`，按周及非空 `consumer_funnel_id` 分组后计数。两系统在会话标识、时区、来源判定与采集覆盖上有差异，完成数走势相反；不跨系统计算转化率。
- **交易和权益口径。** 生产 Neon 的 Payment 以 UTC `completedAt` 归窗，成功支付或随后退款的 Checkout 按唯一 `stripeSessionId` 计数；来源为 Payment 首次落地、Google 和 organic。指南的 3 笔均有 `unlockTaskId`，均按 PaymentIntent ID 匹配同窗 Stripe 成功交易，无普通未绑定订单。按任务 ID 及同一用户核对 `FaceAnalysisTask.status=COMPLETED` 与 `reportUnlocked=true`。当前未匹配的两份不能判为解锁失败，也不能算作已交付。相同 Google 归因口径下，直接落地英文 Advisor 的绑定订单 1→0，英文 Detector 0→0。同期 Stripe 全站成功付款为 6 笔/$23.94→5 笔/$20.95。10 月历史 6 笔基线包含本次前窗，不能累加。无 Guide 队列可核实的 AI 实付成本或 Vercel CPU 分摊，贡献毛利未定。
- **改动归因与后续。** [#484](https://github.com/franksunye/VisuTry/pull/484) 调整移动端 Detector 结果页，[#509](https://github.com/franksunye/VisuTry/pull/509) 更新指南搜索文案。Guide 直接进入 Advisor 与经 Detector 进入的路径都可贡献观察结果，不能把两周差额归给任何一个 CTA。[#519](https://github.com/franksunye/VisuTry/pull/519) 在原代码复现四种客户端解锁成功误报，草稿修复及关键交易测试通过；本表依据服务端权益与实付。仅准备一项英文文末对照实例 [#520](https://github.com/franksunye/VisuTry/pull/520)，沿用已批准的编辑素材，草稿未上线。11 月 29 日后核对完整 28 天和抓取状态，既定获客目标为 1,150 点击；只有可比窗口重复增加合格完成及实付、且可核实增量贡献为正才评 SCALE。点击增加、完成持续下降时判 MODIFY；样本或成本仍不足保持 INCONCLUSIVE。
### 2026-11-13 — 28d GSC readiness and GA4 navigation-context release

**Measurement gate; not a new growth lift.** Re-read the canonical 2026-11-12 two-week Guide evidence at main/commit `1eaa4f6c`, GTM "Organic acquisition aperture", and the SEO scorecard. Fresh connected Windsor.ai Search Console, account `https://www.visutry.com/`, exact Guide canonical URL, `date × page`, retrieved **2026-11-13**: **only 2026-11-02 through 2026-11-10** returned; no date rows **2026-11-11–29**. The 2026-11-02–08 seven-day Guide subtotal is **253 clicks / 6,073 impressions**, unchanged from the 2026-11-12 archived checkpoint; Nov 9 and Nov 10 are present, **36/919** and **42/934**, but are explicitly *not* extrapolated into a full result. An independent whole-site `date` query for Nov 9–13 returned only Nov 9 and 10, confirming the current reporting cutoff is not a Guide-page zero. Missing Nov 11–13 may be reporting latency; Nov 14–29 have not occurred. Preserve **2026-10-03–30 pre-change Guide baseline 967 clicks / 20,374 impressions** and **2026-11-02–29 prospective 28-day window**; 1,150 clicks is the predetermined target (+183, ~18.9% over that baseline), **not an observed outcome**. GSC reporting-day, GA4 China Time (UTC+8), Axiom/Neon UTC are kept distinct. A genuinely post-Google-recrawl full window must be reported separately if recrawl lag makes the nominal Nov2–29 cohort mixed; the web crawler's page fetch does **not** establish a Google re-crawl date.

**New, decision-relevant analytics change.** [PR #521](https://github.com/franksunye/VisuTry/pull/521) merged **2026-11-13 13:54 UTC**; the currently aliased Vercel production deployment [`919a4456`](https://github.com/franksunye/VisuTry/commit/919a4456d7b02f057115640e67f709fa56cbc592) became READY **13:59 UTC**, confirmed by reading the live `www.visutry.com` alias and its Git SHA. Prior `gtag('config')` set static `page_title` and `page_location` from the initial document. In the PR's offline reproduced client-navigation flows, a history page_view retained the correct destination URL but old landing **title**, while later non-pageview diagnostics retained **both** old title and URL. #521 removes these fixed overrides; production-only subsequent page context should be interpreted from the active route, subject to the documented delay when title changes after Google samples a navigation. This **does not correct historical rows**. It is a **2026-11-13 instrumentation discontinuity** for page-title/location-based GA4 event attribution: do not splice page-context event trends across it without a route-specific QA/control. A session's *first landing-page* report is a different dimension and is **not automatically invalidated**, but should be kept separate from current-page event context and from distinct anonymous first-party counts. The 2026-11-12 GA4 Google-organic Guide first-landing results (238→240 sessions, 19→14 started sessions, 18→14 completed sessions) remain the documented historical read, not a corrected re-estimate.

**Release and source gates.** [#519](https://github.com/franksunye/VisuTry/pull/519) (false client unlock-success diagnostic) and [#520](https://github.com/franksunye/VisuTry/pull/520) (English Guide footer illustration/content candidate) are both **OPEN / DRAFT / not merged** at this read and absent from the production main SHA. The live Guide still ends in its existing repeated CTA footer, not #520's alternate illustration. **No automatic merge/deploy.** The #520 removal/replacement of two footer links is a *whole-footer treatment*, not an isolated image experiment; review only after a complete, recrawl-qualified 28d outcome and verified paid reports/costs, not on partial GSC clicks. The Nov12 first-party evidence already established 1→2 Guide Google-organic report-attached Stripe-paid Checkouts ($2.99→$5.98), zero reported refunds, retained verified task 0→1, GA4 completion sessions 18→14, and Axiom anonymous completed sessions 8→9 in two 7d windows; small, disagreeing denominators and missing task retention are still non-causal. **No new GA4/Axiom/Neon/Stripe completed-28d data was obtained in this run**: Windsor continues to expose GSC alone, and connected Browser tab reads remain unavailable without an originating browser context. Incremental AI/CPU cost is still unverified; do not assign a zero.

**Decision:** E2 **INCONCLUSIVE / primary bounded research**, with paid Advisor demand previously VERIFIED but 10× and post-change net value unproven; E1 **INCONCLUSIVE / NO SCALE** (brand BYO same-session actual task completion still unproven); E3/E4/E5 **HOLD**. **#520 RELEASE REVIEW = HOLD**, not STOP or approve. Recheck date completeness and the actual Google re-crawl at the existing **2026-12-01 09:00 America/Los_Angeles** checkpoint; if Nov2–29 is not fully reported, specify each absent date and use the next established run, never judge an incomplete window. For the final decision, read separately: GSC exact-page clicks vs 1,150 target; GA4 `google / organic` first-landing/start/complete sessions (China Time); Axiom `production_candidate` distinct anonymous completion sessions (UTC and retention bound); Neon Checkout-attached report/retained unlocks plus Stripe real paid/refund IDs (UTC and record retention); independently allocable incremental AI/Vercel CPU costs. SCALE/MODIFY/STOP requires repeated comparable qualified completions and verified positive net contribution; absent data means INCONCLUSIVE.

### 2026-11-17 — GA4 live read recovered; E1 GM landing→Try-On event and 14d Guide checkpoint

**Read-only source gate / no final 28d outcome.** Re-read original 2026-11-12 two-week Guide result at `1eaa4f6c`, active GTM “Organic acquisition aperture”, SEO scorecard, and Nov 16 Consumer entry discovery. On **2026-11-17 America/Los_Angeles**, Windsor.ai returned an **actually connected GA4 account `508789390` (visutry.com)** as well as GSC `https://www.visutry.com/`. This resolves the previous Windsor GA4 connection blocker for **aggregated session/event reads only**; it does not provide raw `consumer_funnel_id`, Axiom, task, Payment, Stripe or cost joins. GA4 is configured **China Time (UTC+08)**; GSC uses its own performance-report date, not GA4 report time; Axiom/Neon Checkout use **UTC**. Do not combine unaligned daily cohorts or equate identities across platforms. GA4 weekly Sessions below were **queried at exact 7d level with no date dimension**, not sums of daily Session rows (daily sums can overcount cross-midnight sessions).

| Metric / exact landing | Pre 2026-10-25–31 | Post W1 2026-11-02–08 | Post W2 2026-11-09–15 |
| --- | ---: | ---: | ---: |
| EN Guide GSC Web page clicks / impressions | **239 / 5,400** (previously archived) | **253 / 6,073** | **291 / 6,894** |
| EN Guide GA4 `google / organic` first-landing Sessions | **238** | **240** | **264** |
| EN Guide, Sessions with `face_analysis_started` | **19** | **14** | **16** |
| EN Guide, Sessions with `face_analysis_completed` | **18** | **14** | **16** |
| GM Guide GSC Web page clicks / impressions | **119 / 456** (previously archived) | **164 / 464** | **137 / 488** |
| GM GA4 `google / organic` first-landing Sessions | **105** | **142** | **119** |
| GM landing Sessions with `tryon_started` | **2** | **6** | **5** |
| GM landing Sessions with `tryon_completed` | **2** | **6** | **4** |

**New E1 proof and hard limit.** The previously unavailable GA4 `landing_page + session_source_medium + event_name + sessions` report shows **10 first-landed GM Google-organic sessions with `tryon_completed` during Nov 2–15** (6 + 4, exact non-overlapping weeks), and **2** in the preceding Oct25–31 week. This is **positive same-GA4-session landing→client completion-event evidence**, *not* a client `seo_funnel_click` falsely labelled as a completed Try-On. Source code `src/lib/analytics-events.ts` separately defines `tryon_started` and `tryon_completed`; `src/lib/analytics-v2.ts` emits events to GA4/dataLayer and `src/lib/consumer-funnel.ts` sends allowlisted events with a sessionStorage anonymous `consumer_funnel_id` to the independent first-party sink. **However this connector returns aggregate sessions only, not `consumer_funnel_id`, payload, server task ID, two-image upload, actual `TryOnTask.status`, known-test classification, or purchase/refund.** Do **not** assert verified BYO two-image completed tasks, a particular Gentle Monster SKU, Google brand-*query* identities, or paid attribution. Even `tryon_started` and `tryon_completed` counts from separate event rows do not establish a within-session ordered funnel without event-level joins. The first-page context is a session dimension; #521's **Nov 13 page-title/current-page attribution fix** does not retrospectively repair raw events and is a discontinuity for non-landing current-page analysis. E1 now has a materially stronger **GA4 browser-session signal**, but **task-validity and brand-BYO commercial proof remain INCONCLUSIVE / NO SCALE**. Negative controls: Oakley GA4 first-landings **7→10→8** and Ray-Ban EN editorial guide **5→4→1**; zero returned `tryon_completed` event sessions for Oakley in these three weeks, and **one** for Ray-Ban in Nov2–8, none in Nov9–15. Absence in this aggregate is **not proof of zero server tasks**.

**E2 commercial test still open.** First-party Guide GSC Nov2–15 subtotal **544 clicks / 12,967 impressions**, 14 fully reported days; it is neither a 28-day result nor a forecast. GA4 Guide paid-analysis completion-bearing sessions **18→14→16** while Google natural first-landings **238→240→264**; the completion-session share within matching GA4 cohort is **7.56%→5.83%→6.06%**, *not* an event-sequence or cross-system revenue conversion. Week-2 GSC improvement **253→291** does **not** demonstrate paid Advisor uplift. Re-reading the archival **Oct3–30 Guide baseline 967 / 20,374** through Windsor now fails explicitly because the connector trial only exposes the latest **30 days**; preserve the previously captured baseline, do not replace it with a truncated period or pretend a successful fresh retrieval. Nominal **Nov2–29** target remains **1,150** clicks. Fresh GSC exact Guide date×page and independent all-site date read have a global latest reported date of **Nov15** at this read: missing **Nov16–17** (not returned yet; Nov17 ongoing in LA), and **Nov18–29** future. The third-party web crawler's “yesterday” on the English Guide is **not a verified Googlebot re-crawl date**; actual first Google post-change fetch / URL Inspection is **UNAVAILABLE**. If recrawl is late, preserve nominal Nov2–29 and additionally report a genuinely complete post-recrawl 28d window; never splice or infer missing days.

**Release and cost boundaries.** [#519](https://github.com/franksunye/VisuTry/pull/519) and [#520](https://github.com/franksunye/VisuTry/pull/520) both remain **open Draft, not merged** on Nov17; public Guide still has the repeated old footer CTA rather than #520 illustration. Vercel latest listed production READY was `636be5d530d630d2bab3435bdf655fb78bd4c3d0` (new genuine localized editorial edition work [#542](https://github.com/franksunye/VisuTry/pull/542)); official `www.visutry.com` alias confirmed, but Google-selected canonical/re-crawl and organic value **not** inferred. #542 expressly preserves the original English Guide; simultaneous JA/other localization and SEO changes are **sitewide/locale cohort confounders**, not a proof of Guide treatment effect. Browser connector still cannot read Axiom/Neon/Stripe without originating browser-extension context; Windsor's only connected accounts are GA4 and Search Console; therefore **new verified Checkout-attached payment, retained task unlock, refunds, Axiom production_candidate anonymous session, incremental AI and allocable Vercel CPU = UNAVAILABLE (not zero)**. Vercel observability schema returned 404 and billing charges returned 404 (Plan not found); do not invent cost or contribution margin. Historical Nov12 matched 1→2 Guide paid attached Checkouts ($2.99→$5.98) and one retained unlocked task remain *archived*, not new Nov9–15 facts. The old Stripe–Neon $6 ledger gap [#508](https://github.com/franksunye/VisuTry/issues/508) is still P2 non-blocking; no newly confirmed entitlement/refund defect.

**Decision table (bidirectional proof / counterevidence / gated action).**

| Track | New evidence | Counterevidence / missing business verification | Decision / bounded next action |
| --- | --- | --- | --- |
| **E2** Guide→paid Advisor | Guide Week2 GSC **291** vs **253**; GA4 actual completed-event sessions **16** vs **14**; historic verified attached payments | Both 7d post weeks still below **18** pre-week completed sessions despite more first-landings; payment/refund/unlock/cost and recrawl-qualified full 28d unavailable | **INCONCLUSIVE / P0-1**; hold #520 and any second conversion treatment until 28d and paid-quality gate |
| **E1** GM independent BYO | 10 GA4 Google-organic first-landing sessions report `tryon_completed` Nov2–15; source page to event now supported at *session aggregate* level | No verified two-image/real task completion or anonymous Axiom joined flow; GM GSC clicks **164→137**; Oakley/Ray-Ban do not replicate | **INCONCLUSIVE / evidence upgraded, NO SCALE**; one **read-only Axiom `consumer_funnel_id`→server task** validation before product/SEO changes |
| **E3 / E4 / E5** fit / share / offsite | Nov16 discovery identifies an *existing* size-guide draft opportunity, but GSC demand thin | No independently verified new paid completions or safe share-return cohorts; privacy review outstanding | **HOLD** any launch; do not trade privacy/payment bounds for speculative traffic |

**Release review for #520: HOLD.** No automated merge/deploy or pricing, entitlement, free Detector or AI Provider change. Next existing checkpoint should explicitly refresh GSC completeness, true Google re-crawl, GA4 page-first landing and completed sessions, Axiom first-party same-session task integrity, Neon/Stripe attached settlement/refunds and retained unlocks, allocable incremental costs. **Correction added Nov 21 following the user's early-review direction.** The full 28d window applies to the registered 28d SEO target. Complete comparable shorter windows can support interim allocation and bounded MODIFY / STOP decisions. The canonical GTM's 10× SCALE gate continues to require repeatable qualified completion, verified net payments and cost/refund protection. Missing or incomparable measures leave their specific claims INCONCLUSIVE.


### 2026-11-20 — 17/28d Guide partial read + actual production intervention boundary

**Fresh first-party evidence (Nov 20, America/Los_Angeles):** Windsor.ai connected Search Console (https://www.visutry.com/, Web, exact EN Guide canonical date × page) returns every Nov 2–18 date: **680 clicks / 16,454 impressions over 17/28 days**. The disjoint pieces are Nov 2–8 **253/6,073**, Nov 9–15 **291/6,894**, Nov 16–18 **136/3,487**. An independent site-wide date query ends **Nov 18**, so **Nov 19** is missing due to GSC reporting latency and **Nov 20–29** are not yet completed. The Oct 3–30 pre-change 28d baseline **967/20,374** remains the verified archived value (the connector's recent 30-day trial window prevents re-fetching it now). **No decision against the 1,150-click target using 17/28d.** Googlebot re-crawl / URL Inspection timestamp remains UNAVAILABLE; an unrelated public web crawler fetch is not evidence of Googlebot re-crawl.

**GA4 distinct, matched three-day diagnostic (property 508789390, China Time UTC+8):** Exact first-landed EN Guide with session_source_medium = google / organic, Nov 9–11 vs Nov 16–18, queried without a date dimension: session_start-bearing Sessions **105→136**, face_analysis_started-bearing Sessions **7→7**, face_analysis_completed-bearing Sessions **7→7**. GA4 client purchase-bearing Sessions **2** on Nov 16–18 are not proved Checkout paid, refunded, report-linked or net-positive. EN Gentle Monster organic first landing Nov 16–18 gives **53** session_start-bearing Sessions, **3** tryon_started and **3** tryon_completed-bearing Sessions. Combining disjoint windows with the previously archived Nov 2–15 **10** GM landing completion-event Sessions gives **13 for Nov 2–18**, but neither event order nor real user-supplied two-image completed server jobs, product-brand identity or Stripe-paid attribution are established.

**Important release confounder: verified from GitHub merges and Vercel production READY records (www.visutry.com alias).**
- [#544](https://github.com/franksunye/VisuTry/pull/544) merged **Nov 20 03:54:39 UTC**, production SHA 1e554d89: repaired Detector→Advisor local photo handoff and moved the **existing $2.99 report-unlock offer into the mobile first fold**. This is an actual paid conversion UX change, not merely measurement.
- [#519](https://github.com/franksunye/VisuTry/pull/519) merged **Nov 20 07:19:58 UTC**, production SHA 3fc46ee4: only emit face_analysis_unlock_success after an authenticated matching completed and unlocked report read. **Client event definition breaks on Nov 20**; historical client success counts may have false positives. Server Payment/Stripe and unlocked task evidence are authoritative. Existing paid/credits/entitlement behavior unchanged.
- [#545](https://github.com/franksunye/VisuTry/pull/545) merged **Nov 20 13:02:52 UTC**, latest READY production SHA **23a1ffdd**, www alias updated **13:06:50 UTC**: EN Detector-origin guest sees a contextual continuation/sign-in card. This is a second real conversion intervention, with its own previously scheduled seven-day review; no forced auth or paid feature change.
- [#520](https://github.com/franksunye/VisuTry/pull/520) remains **OPEN DRAFT, not merged or deployed; RELEASE REVIEW HOLD**. Its new footer would remove two links as well as insert imagery, so it is not an image-only experiment.

**Measurement contract:** Nominal Nov 2–29 can still evaluate *search acquisition* when all GSC dates arrive, but **must not be labelled one stable post-Nov2 E2 conversion treatment** after the actual #544/#545 launches (and #519 instrumentation definition change). For payments, starts, unlocks and verified tasks, split at real UTC production deployment timestamps and reconcile the GA4 UTC+8 date boundaries; preserve the separate Nov 13 #521 page-context attribution discontinuity. The new UX effects are **not** identifiable as Nov 2 SEO copy effects. Do not deploy #520 into this mixed window.

**Production-data gaps today, not zeros:** Connected Windsor sources are GA4 and GSC only. Browser connector cannot read Axiom/Neon/Stripe without originating browser context. New Axiom production_candidate anonymous session→task joins, Neon report-attached Checkout / retained reportUnlocked tasks, Stripe matched paid/refund IDs, and allocable AI/CPU incremental costs are **UNAVAILABLE**. Vercel billing charges returned 404 Plan not found, not zero cost. Earlier Nov 12 read verified Guide google-organic Stripe-matched 1→2 report-attached paid orders in the two complete 7d windows; that remains *historical proof*, not today's paid increment. #508 remains P2 NON-BLOCKING without proof of charge, entitlement or refund harm. On-device Detector completions are intentionally not server-observed.

**Proof / contradiction / decision:**
- **E2 Guide→paid Advisor: INCONCLUSIVE, P0.** 680/1,150 is an incomplete-window comparison, not a failure. Matched 3d GA4 landing sessions rose 105→136, completed sessions stayed 7→7; Stripe/refunds/unlocks/costs unavailable. Evaluate the completed 28d GSC window and coherent pre/post commercial cohorts separately; no SCALE or #520 review now.
- **E1 GM/Oakley/Ray-Ban independent BYO: INCONCLUSIVE, NO BULK SCALE.** GM has 13 GA4 completion-event landing Sessions through Nov 18, but no server task+session proof, commercial join, or cross-brand replication. Next high-value test is read-only Axiom consumer_funnel_id→actual TryOnTask validation.
- **E3 Fit, E4 Compare/Share, E5 GEO: HOLD.** No new repeatable qualified paid completions this run; no new expansion or production change.

**Next established Dec 1 gate:** recheck every Nov 2–29 GSC date, note absent days and recrawl uncertainty, report a distinct verified post-recrawl 28d if possible. If GSC incomplete, retain INCONCLUSIVE and revisit next existing run. Do not blend business outcomes across Nov 20 code/measurement changes or infer 10× from client events.

### 2026-11-21 — Early growth decision from two complete weeks

The user requested an immediate review of the recent traffic increase. **Acquisition growth and increased product-use signals now justify a resource-priority decision.** The scheduled full 28-day scorecard remains a separate evaluation of its stated target. Earlier wording that required 28 days before *any* SCALE / MODIFY / STOP decision was overly broad and is corrected below. The canonical strategy remains [Organic acquisition aperture](../strategy/analytics/gtm.md#organic-acquisition-aperture--gsc-verified-2026-11-02).

**Scope and reproducibility.** Read on Nov 21, starting at 16:48 Beijing time, with the production Neon query executed at 17:04:31, through the connected first-party GA4 and Search Console APIs. Compare **Nov 6–12 with Nov 13–19**, inclusive. GA4 property `508789390` uses China Time, with `hostname = www.visutry.com`. GSC uses the `https://www.visutry.com/` Web property's own reporting dates. These are comparable weeks within each system, with different system day boundaries. No identity or revenue conversion is inferred across systems. GSC `include_fresh_data=false` ends Nov 19. Nov 20 is preliminary at 271 clicks and is excluded. GA4 Nov 20 is also excluded, retaining a window before the Nov 20 conversion changes.

#### Acquisition and product use

| Metric | Nov 6–12 | Nov 13–19 | Change |
| --- | ---: | ---: | ---: |
| GA4 production Sessions, whole-window query | 1,772 | 2,738 | +54.5% |
| GA4 engaged Sessions | 1,318 | 2,140 | +62.4% |
| GA4 engagement rate | 74.38% | 78.16% | +3.78 percentage points |
| GSC Web clicks, property aggregation | 1,335 | 2,350 | +76.0% |
| GSC impressions, property aggregation | 35,069 | 52,896 | +50.8% |
| GA4 free Detector completion-bearing Sessions | 854 | 1,530 | +79.2% |
| GA4 Advisor completion-bearing Sessions | 87 | 123 | +41.4% |
| GA4 Try-On completion-bearing Sessions | 5 | 19 | +14 Sessions |

GA4 whole-window `session_primary_channel_group` shows Organic Search **1,396→2,297**, AI Assistant **87→109**, Direct **236→252**, and Referral **34→32**. The source/medium report shows `google / organic` **1,312→2,209**. Google's independent search increase is consistent with GA4 acquisition growth. The Nov 13 #521 title/current-page measurement repair alone cannot explain the GSC result. GA4 totals are queried directly without `date`; dimensioned session estimates and event-bearing Sessions can differ slightly from unsegmented Sessions and are not forced to reconcile by summation.

Product counts above are Sessions with a specified client event, individually deduplicated by GA4. They do not establish event order, unique people, a completed server task, or paid-report delivery. On-device Detector intentionally has no server completion event. `face_analysis_completed` event counts are **87→126**, versus **87→123 Sessions**. `tryon_completed` counts are **5→31**, versus **5→19 Sessions**. Advisor failed events **18→39** occurred in **10→15 Sessions**, including multiple failure-event emissions within a few sessions. Actual error causes and provider cost were unavailable, so neither task failure rate nor cost deterioration is established.

#### Which existing search entries expanded

| Exact canonical page | GSC clicks before | After | Additional clicks |
| --- | ---: | ---: | ---: |
| /en/face-shape-detector | 318 | 810 | 492 |
| /en/blog/ai-face-analysis-for-glasses-guide | 228 | 337 | 109 |
| /en/face-analysis | 111 | 199 | 88 |
| /ja/face-shape-detector | 165 | 229 | 64 |
| /es/face-shape-detector | 40 | 103 | 63 |

Page-aggregated site clicks are **1,340→2,365**, an increase of 1,025. These five existing pages contribute **816 / 1,025 = 79.6%** of page-level incremental clicks. Page aggregation and property aggregation have different totals. The top three pages' click share is **53.1%→58.2%**, and top ten **84.5%→84.7%**. Click-bearing URLs increased **78→89**. Current growth remains concentrated in established entry points.

For EN Detector, exact `face shape detector` clicks **162→416**, impressions **6,945→11,897**, CTR **2.33%→3.50%**, and average position **7.51→6.65**. This term accounts for 254 of the page's 492 additional clicks. The previously observed decline has reversed in this window.

For the existing Advisor tool page, `which glasses suit my face ai` clicks **5→13**, impressions **76→149**, position **7.16→5.58**; `best glasses for my face ai` clicks **0→8**, impressions **20→46**, position **7.10→5.13**. These task-matched queries support including the existing Advisor page in the first-priority acquisition work. They do not identify any individual payer. Visible queries cover only **37/111→47/199** of Advisor page clicks, so the intent of all incremental traffic is unknown. The Guide continues to own the stronger photo-upload query, with `what glasses suit my face upload photo` **24→31 clicks** at position **4.23→4.45**. Preserve distinct existing page tasks when selecting content work.

Country/device breakdowns from this connector have lower query-visible coverage than unsegmented page totals. For example, EN Detector segmented coverage is **254→632 clicks**, versus page totals **318→810**. India's **34→228** and the US **96→140** belong to that subset and cannot be presented as a complete country allocation.

#### Natural entry to reported completion

GA4 filters are exact production hostname, `session_source_medium = google / organic`, and the first `landing_page`. Landing entrants below are Sessions with `session_start`. All event rows are whole-window queries without a date dimension.

| First landing | Entrant Sessions | Advisor completion-bearing Sessions | Try-On completion-bearing Sessions |
| --- | ---: | ---: | ---: |
| EN Detector | 295→774 | 1→9 | no returned row→1 |
| EN Guide | 234→302 | 17→16 | no returned row→1 |
| EN Advisor | 108→183 | 12→28 | no returned row→1 |
| Gentle Monster editorial guide | 134→118 | 2→2 | 2→7 |
| JA Detector | 169→184 | no returned row in either window | no returned row in either window |
| ES Detector | 39→105 | 1→3 | no returned row in either window |

EN Detector completed Sessions **213→577**, `journey_continued` **74→190**, and Advisor sign-in-click Sessions **8→15**. JA Detector completion Sessions **86→106**, ES **26→68**. An absent event row is not proof of zero actual tasks. Sessions may span authentication attribution changes, and separate event rows do not prove a sequential funnel.

**Counterevidence matters.** The Guide gained entrants while Advisor completions stayed approximately flat. Direct Advisor landing increased both entrants and completed-event Sessions. GM increased Try-On completion signals while search clicks **141→138** and GA4 entrants fell. Oakley GSC **7→11** and GA4 entrants **9→9** have no returned completion row; Ray-Ban guide GSC **2→4** remains too small. These observations support different priorities for each existing path.


#### Production Payment and report verification

Following the user's restored Neon access, executed a bounded read-only aggregate on production `visutry-postgresql / main / neondb` at **2026-11-21 09:04:31 UTC**. Payment `completedAt` windows are **[Nov 5 16:00, Nov 12 16:00) UTC** and **[Nov 12 16:00, Nov 19 16:00) UTC**, matching the two GA4 China Time weeks.

The query deduplicates `stripeSessionId`, selects completed or subsequently refunded Checkouts by their completion timestamp, distinguishes live Checkout IDs and current USER / ADMIN roles, and joins an attached report by task ID plus matching user ID. Every returned paid row is a live Checkout for a current USER. No test/admin/unclassified paid row was returned. This does not identify every possible internal user. No paid-status row lacked `completedAt`.

| Production Payment metric | Nov 6–12 | Nov 13–19 |
| --- | ---: | ---: |
| Completed Checkout orders | **2** | **14** |
| Amount | **$5.98** | **$41.86** |
| Distinct paying users in the window | **2** | **13** |
| Report-attached Checkout orders | **2** | **11** |
| Report-attached amount | **$5.98** | **$32.89** |
| Orders with a current refund marker | 0 | 0 |

All sixteen orders across the two windows are Credits Pack purchases at $2.99 each. Distinct paying users are not necessarily first-time payers. The database currently records no refunds for these orders and no `refundedAt` activity in either window. Stripe settlement/refund amounts were not independently reread, following the user's instruction to proceed with Neon. Production Payment status supplies current paid evidence.

**Recent paid acquisition by the context saved at Checkout**

| Saved first landing and source | Paid orders | Distinct payers | Amount | Report-attached orders | Currently retained completed, unlocked matching reports |
| --- | ---: | ---: | ---: | ---: | ---: |
| EN Detector, Google organic | **8** | **7** | **$23.92** | **7** | **6** |
| EN Guide, Google organic | 2 | 2 | $5.98 | 1 | 1 |
| EN Advisor, Google organic | 1 | 1 | $2.99 | 1 | 1 |
| GM editorial guide, Google organic | 1 | 1 | $2.99 | 0 | 0 |
| EN Advisor, direct | 1 | 1 | $2.99 | 1 | 1 |
| Other landing, direct | 1 | 1 | $2.99 | 1 | 1 |

Google-organic saved acquisition contributes **12 paid Checkouts / $35.88**, including **9 report-attached**. The retained report verification identifies **10 distinct matching completed and unlocked reports** across the recent 11 attached orders. One Detector-attached task is missing at read time. The earlier two attached tasks are also missing. These missing rows cannot establish failed historical delivery. In particular, retained report counts of 0 and 10 cannot be used as a comparable historical delivery-rate improvement. Every retained attached report matched its payment's user, was completed and was unlocked.

**This changes the priority suggested by GA4 purchase attribution alone.** EN Detector is the largest verified paid acquisition source in this window. Its GA4 landing cohort returned no purchase event, while its saved Checkout acquisition has eight completed payments. GA4 session first landing and the acquisition context preserved at Checkout are different attribution scopes. No individual purchase session is paired to a Payment by approximate time, amount, query or aggregate counts, and their difference alone does not establish an attribution defect.

GA4 `purchase` and `checkout_return_verified` each increased **1→9 event-bearing Sessions**, with **1→10 events**. The recent natural first-landing purchase signals are EN Advisor **5 Sessions / 6 events**, Guide **3 / 3**, and GM **1 / 1**. Seven purchase events have `face_analysis_report` context, and three have `pricing` context. Context groups overlap in Sessions. These remain client observations alongside the separately verified Payment outcomes.

**Remaining commercial limits are now narrower.** Actual incremental AI/CPU cost and Stripe-level refund settlement are unavailable. The current `visutry-pro` production logging allowlist contains no billable cost field, and the mixed business `amount` field cannot supply provider cost. Axiom access was restored, but the current anonymous `visutry-traffic-pro` event schema lacks server task ID and two-image verification fields. This review therefore does not establish brand landing → server-verified BYO task continuity. These limits do not invalidate the newly verified completed payments and retained paid reports. [Cost logging contract](https://github.com/franksunye/VisuTry/blob/main/src/lib/logger.ts) · [Consumer event contract](https://github.com/franksunye/VisuTry/blob/main/src/lib/traffic-telemetry.ts)


#### Evidence, contradiction and decision

| Path | New proof | Contradiction or missing proof | Current decision |
| --- | --- | --- | --- |
| Existing EN Detector → paid Advisor | +492 GSC clicks; natural detection-completion Sessions 213→577; saved organic acquisition yields 8 real paid orders, 7 report-attached and 6 retained completed unlocked reports | One attached task missing; repeatability and incremental cost remain open | **MODIFY priority to first**; focus existing-page acquisition and evaluate the already shipped continuation treatment |
| Existing direct Advisor entry | Organic entrants 108→183; reported completions 12→28; one saved Google-organic paid attached order with its unlocked report | GA4 purchase attribution exceeds saved Checkout attribution because scopes differ; paid sample remains small | **CONTINUE** as a second existing high-intent entry |
| Guide → Advisor | More entrants; 2 saved Google-organic paid orders, one attached to a verified unlocked report | Reported completion Sessions 17→16 despite more visits | **CONTINUE / MODIFY content priorities**; preserve its proven photo-intent role and compare paid quality with Detector |
| E1 independent brand BYO | GM landing Try-On completion Sessions 2→7; one real Google-organic credit purchase | Traffic did not grow; the new payment has no attached report; actual two-image task/session continuity and cross-brand replication unknown | **INCONCLUSIVE** on scalable brand acquisition |
| E3 fit, E4 share, E5 offsite/GEO | AI Assistant Sessions 87→109 | This run did not establish incremental verified paid completion attributable to these mechanisms | **INCONCLUSIVE**; current incremental resources favor established natural paths |

**Overall decision is MODIFY the allocation toward EN Detector → paid Advisor, supported by simultaneous acquisition, product-use and verified-payment growth.** Direct Advisor and Guide remain useful secondary owners of distinct search intent. The commercial growth observation is now proved in production Payment. A repeatable, cost-qualified 10× SCALE claim remains INCONCLUSIVE given the two- versus fourteen-order samples and unavailable incremental cost.

The immediate objective is additional qualified natural entries and actual paid completed decisions through these existing pages. Use exact page/query acquisition and source-preserved paid report cohorts, including refunds and retained-task limitations. Preserve the currently running conversion treatment's observation window while selecting bounded existing-page acquisition improvements according to the canonical GTM.

The observed rise started around Nov 13–14, before the Nov 20 production releases. Fresh Vercel reads give #544 **11:57:29**, #519 **15:24:41**, and #545 **21:06:50 Beijing time on Nov 20**. The current comparison ends Nov 19. It is a pre-treatment baseline for those changes. #519 also changes unlock-success event validity. The broader Nov 17 content/localization work and unknown Google re-crawl timing prevent attribution of the aggregate increase to a single SEO change.

Use the already scheduled Nov 28 review of #545 for its first complete post-release week, measuring the same Detector first-landing cohort, contextual continuation, Advisor completion, matched paid report delivery and incremental cost. Proceed with existing-page acquisition work according to the canonical GTM. Select any further conversion treatment only after interpreting the current one. For a future content variant, require its own exact-page/query baseline and a useful task distinction; modify or stop if comparable qualified completion falls, existing owner demand is displaced, or actual paid quality/cost deteriorates. Missing measurement yields INCONCLUSIVE. A full 28-day target is assessed against 28 complete days; early growth/resource decisions can use the evidence available now.

Sources and release evidence: [GA4 property](https://analytics.google.com/analytics/web/#/a310444897p508789390/), [GSC property](https://search.google.com/search-console/performance/search-analytics?resource_id=https%3A%2F%2Fwww.visutry.com%2F), [#543 earlier first-landing audit](https://github.com/franksunye/VisuTry/issues/543), [#544 production](https://github.com/franksunye/VisuTry/pull/544#issuecomment-7029991636), [#519 production](https://github.com/franksunye/VisuTry/pull/519#issuecomment-7033613553), [#545 production](https://github.com/franksunye/VisuTry/pull/545#issuecomment-7040366805).

Reproduction fields are GA4 `sessions, engaged_sessions, engagement_rate` without date for the overall period, `session_primary_channel_group` or `session_source_medium` for acquisition, `landing_page, session_source_medium, event_name, sessions, event_count` for the product cohorts, and `customevent_purchase_context` for checkout context. GSC uses `include_fresh_data=false`, Web, date for property totals, page for page contributions, and exact page + query for the cited terms. Neon reproduction uses Payment completion time, unique Checkout ID, saved landing/source, report attachment, matching user/task and current refund markers.

### 2026-11-21 — Next acquisition work: existing winners and one native-language task

**Decision: MODIFY / continue bounded acquisition work; 10× SCALE remains INCONCLUSIVE.** The payment/source evidence immediately above determines the priority. This follow-up adds concrete acquisition work, with no new production deployment or additional conversion treatment. The canonical strategy remains GTM “Organic acquisition aperture”.

**New verified facts (GSC finalized Nov 13–19 unless otherwise stated):**

| Evidence | Growth implication | Counter-evidence / limit |
| --- | --- | --- |
| EN Detector head query: 416 clicks/11,897 impressions, CTR 3.50%, position 6.65. Existing page already has measurements, seven shape cards, FAQ and three images. | Enhance the established, commercially evidenced owner with a reproducible actual product result. | Repeating those existing sections has no new value; a current illustration is not proof of a real input→output result. |
| EN Guide broader what/which terms: 17 clicks/1,489 impressions, positions 7.54/7.33. | Refine this owner rather than create near-duplicate entries. | #520 already supplies the relevant same-face/two-frame candidate and remains OPEN Draft. The observed query scope alone is small. |
| JA selection owner `/find-glasses-for-my-face`: 32/619, position 11.45; four camera/photo diagnosis terms contribute 23/397. JA Detector has 229 page clicks. | Deepen one existing Japanese selection task and its path from Detector. | This does not establish Japanese paid demand. The 96 localized blog releases already happened. |
| Source audit: Detector shape-guide links are EN-only; B01 and B02 visual sections return null for non-EN. The JA selection landing has no example image in HTML. | Native tool-landing examples are a real remaining content gap. | Not an index outage. Do not indiscriminately promote the seven localized style pages: repeated numbered recommendation cards need editorial improvement. |
| GSC Image: Nov 6–12 3 clicks/1,204 impressions; Nov 13–19 3/1,716. Detector's three images are already in its image sitemap. | Reuse useful assets and keep discovery checks cheap. | No support for a new image batch. Sitemap inclusion is not an index verdict. |

**Sequential execution queue. Goals are working thresholds, not forecasts or causal claims.**

1. **EN Detector actual result example, ≤1 person-day.** Use an authorized demo input actually run in the current on-device tool; show a genuine screenshot, 2–3 actual ratios and how to read an approximate shape/retake warning. Improve the existing result-illustration slot, keeping URL, title, result CTA, sign-in and paid Top Picks boundary. The heuristic `landmark-v1` confidence must not be labeled validated accuracy. Target head-query CTR 3.50%→4.00% with comparable exposure, plus increased EN Google-organic landing sessions with Detector completion (currently 577/week). At unchanged impressions the CTR scenario is only ~59 additional clicks/week. Review at 7/14 days, recording release/crawl dates; unprocessed content or insufficient exposure is INCONCLUSIVE. Click growth without completed-use growth over two usable weeks calls for MODIFY, not replication. Do not attribute overlapping #545 payment changes to this content.
2. **Then one Japanese selection example plus contextual Detector link, ≤1 person-day.** Enrich existing `/ja/find-glasses-for-my-face` with a native example of choosing frames from a face result, physical-fit limits, and the existing free Detector / optional paid report / BYO options. Add a short JA Detector explanation and one contextual link, outside the result CTA. Verify the actual downstream copy before promoting it; some current JA Try-On text mixes languages. Target 32→45 owner clicks per complete week and increased actual task-completing JA landing cohorts. Interpret the first content readout before releasing this treatment. No useful-demand/completion gain over two usable weeks means do not replicate into ES or more locales. No new URL or batch translation.
3. **Reuse Guide draft #520, review ≤0.5 person-day.** Its broader-query example is already built. Select it only after interpreting the active conversion observation; it replaces a whole footer including CTA placements, not an image-only treatment. Target broader what/which CTR 1.14%→2.00% (~13 extra clicks/week at fixed impressions), protect photo-upload demand, and require actual Guide-origin completed-use improvement before expanding.
4. **Capped distribution preparation, ≤2 hours.** Reuse the real example as a citable source/method resource; identify at most three relevant independent optical/photo-tool tutorial articles and prepare specific citation pitches. Actual placements/cooperation are unverified; no messages or external posts have been sent. After separately authorized distribution, evaluate identifiable referral visits and completed use, not backlink count. No qualified opportunity within the cap means stop this probe. Keep bulk-image/paid-link/mass-submission work off the queue.

**Index and portfolio limits.** Live EN Detector/Guide/Advisor are 200, self-canonical, index/follow with language alternates; no general Google crawl block was found. This round did not read URL Inspection: status is UNAVAILABLE, while GSC clicks establish recent search exposure for named owners. E2 remains the main allocation; E1 remains a bounded existing-brand BYO track, without a catalog/SKU build. E3 fit comparator is already shipped (#530); E4 has no new independently attributed return-traffic proof here, so no duplicate build. E5 is the small distribution probe. The supplemental 28-day query read found no oval-vs-oblong comparison terms and little measurement-query demand: not proof of no market, but insufficient reason for a new P0 URL.

Sources: [GSC property](https://search.google.com/search-console/performance/search-analytics?resource_id=https%3A%2F%2Fwww.visutry.com%2F), [Detector source](https://github.com/franksunye/VisuTry/blob/main/src/app/%5Blocale%5D/%28public%29/face-shape-detector/page.tsx), [B01](https://github.com/franksunye/VisuTry/blob/main/src/components/seo/B01VisualSeoSections.tsx), [B02](https://github.com/franksunye/VisuTry/blob/main/src/components/seo/B02VisualSeoSections.tsx), [geometry classifier](https://github.com/franksunye/VisuTry/blob/main/src/lib/face-landmark-metrics.ts), [JA selection owner](https://www.visutry.com/ja/find-glasses-for-my-face), [#520](https://github.com/franksunye/VisuTry/pull/520). Reproduction: finalized Web `page,query,search_type,clicks,impressions,position` Nov 13–19; related measurement/shape queries Oct 23–Nov 19; Image `date,search_type,clicks,impressions` Nov 6–19 with `include_fresh_data=false`.

#### 2026-11-21 implementation checkpoint — three reviewable candidates

The three approved acquisition items are implemented on separate candidate branches, preserving the sequential release queue above. These are product/content deliverables, not evidence of new traffic or causal lift.

| Candidate | Implemented change | Reviewable source |
| --- | --- | --- |
| EN Detector | Replace the existing result illustration with an actual current on-device run of the approved synthetic demo portrait; explain three real ratios and the free Detector / paid Advisor boundary. The new direct WebP is 49,034 bytes versus the previous 66,982. | [#549](https://github.com/franksunye/VisuTry/pull/549), head `055c13b188c311b01762e890b2166e77dd105c0e` |
| JA selection | Add one native four-frame comparison and physical-fit explanation on the existing selection URL, plus a contextual JA Detector link. Reuse accepted artwork; retain existing completion actions. | [#548](https://github.com/franksunye/VisuTry/pull/548), head `d99d959f28c792c64f85ead60776635abb865988` |
| EN Guide | Update the existing draft against current main; retain the newer merchant resource link, correct A/B captions, and improve comparison typography. The treatment replaces the entire English footer, including its two duplicated links. | [#520](https://github.com/franksunye/VisuTry/pull/520), head `8c355d1182f88de67ec3a5688cbf98da3887cce5` |

The Detector example was actually measured through the unchanged compression/MediaPipe pipeline and real upload/result UI. Input ownership, source/model hashes, measurements and capture provenance are recorded in the candidate's [evidence manifest](https://github.com/franksunye/VisuTry/blob/055c13b188c311b01762e890b2166e77dd105c0e/docs/operations/evidence/2026-11-21-detector-result-example.md). The face-length ratio uses outer face width; photo-quality and geometry-match heuristics are not accuracy claims. No customer portrait or provider inference was used.

Existing targeted suites passed (EN 16, JA 13, Guide 21), with scoped lint and applicable TypeScript checks. Each final candidate passed actual browser and visual inspection at 1440×1100 and 430×932: HTTP 200, zero horizontal overflow, decoded images, no page errors, retained titles/canonical paths and ten language alternates. The test environment used localhost canonical hosts and no production credentials. JA's new cross-page anchor was verified. Guide metadata across nine locales, all eight non-English renders and English content outside the footer were unchanged; final typography only changes the new section.

All three remain Draft and unmerged. No production application release or additional conversion treatment occurred. Release EN first, interpret its first content readout before JA, and select Guide only after interpreting #545's November 28 observation. Current decision stays MODIFY; growth impact and 10× SCALE remain unproved. The temporary browser sandbox was stopped after evidence retrieval.

#### 2026-11-21 release checkpoint — user-approved three-item content batch

Ye approved all three final versions for production after the visual review and Detector copy simplification. This explicitly supersedes the sequential release/Guide hold described above. The shipped EN Detector uses final head `a72821d6ba45fc737f1e7d23d04c7513d10e9e7b`: 61 visible words, a genuine result screenshot, one plain-language result sentence and the free/paid boundary. The earlier three-ratio draft is not the released UI.

[#548](https://github.com/franksunye/VisuTry/pull/548), [#520](https://github.com/franksunye/VisuTry/pull/520) and [#549](https://github.com/franksunye/VisuTry/pull/549) were merged in that order. Final application SHA: `9adc631cc20f887d3bd1b146cf3a2eec532e7ae0`. [Production deployment](https://vercel.com/sunye/visutry/AQ8Me89djZf8ZRuXBkEc5btpVT2F) was READY at **10:50:59 UTC / 18:50:59 Beijing**, with the exact SHA and www alias. [Main Quality Gate](https://github.com/franksunye/VisuTry/actions/runs/44895932608) passed.

[Public HTML release run](https://github.com/franksunye/VisuTry/actions/runs/44896319910) succeeded at **10:53:10 UTC**. It verified Vercel independently, built/deployed the Cloudflare asset artifact, verified Worker routes, purged exactly seven URLs at **10:52:50 UTC**, and passed origin producer smoke. The runner's sole homepage bot challenge was resolved as an evidence gap by normal-client **200 MISS → 200 HIT** reads at 10:55:51–10:55:56 UTC; no challenge bypass or configuration weakening occurred.

**Production acceptance PASS, 10:53:25–10:54:49 UTC.** EN Detector, JA selection, JA Detector and EN Guide returned 200 with the approved new modules/anchor. Their titles, canonical, robots and all ten hreflang entries matched the pre-release baseline. Three images decoded; the new Detector WebP matched the approved 49,034-byte file and SHA256. EN/JA Advisor and BYO destinations returned 200 without redirects. Prior exact-head mobile/desktop browser QA remains separate from these live read-only checks. No live model job, account change or payment was triggered by acceptance.

Evidence: [page/image/link acceptance](../operations/evidence/2026-11-21-content-release-acceptance.json), [trusted homepage HIT](../operations/evidence/2026-11-21-content-release-homepage-hit.json), [release success capture](../operations/evidence/2026-11-21-content-release-success.png).

Record this as **one co-occurring content release batch**, overlapping #545. Its earlier isolated observation ends at this release; subsequent page-level results are descriptive combined effects, not causal lift assigned to one change. The Nov 28 review should report actual elapsed time, finalized data availability and complete comparable windows. Growth impact remains unmeasured at release; maintain the existing completion, paid-quality and cost criteria.

### 2026-11-21 — Google-only 10× acquisition direction

**User instruction:** acquire ten times current relevant Google search traffic; exclude conversion from this program. The canonical [Organic acquisition aperture](../strategy/analytics/gtm.md) now carries this scope, replacing its earlier sequential conversion-dependent acquisition gates. This is strategy/research only; no additional production code, content, redirects or indexing settings were changed.

**Fresh baseline:** finalized GSC Web Nov13–19 gives **2,350 property clicks / 52,896 impressions**, versus **1,335 / 35,069** on Nov6–12. Last finalized returned date is Nov19. The screenshot's 2.6K GA active users has a different source/definition. The Google Web target is **23,500 clicks/week**. An assumed 10% CTR at current exposure yields only ~5,290 clicks, so CTR changes alone do not support the target. A fivefold exposure / twofold CTR scenario is arithmetic, not a forecast or verified market size.

[Machine-readable source, dimensions and selected rows](../operations/evidence/2026-11-21-google-acquisition-baseline.json). Page aggregation is 2,365 clicks; query×page rows capture 1,338. These are not forced to reconcile with property totals. Own impressions are not external keyword volume.

| Mechanism | Verified evidence | Contradiction / missing proof | Decision |
| --- | --- | --- | --- |
| Broader face identification and photo selection | All-language Detector1,205 page clicks; photo Guide420; exact EN detector416/11,897 at position6.65 | Free/on-device tools already have competitors; today's three small changes do not establish10× | MODIFY into broader relevant query coverage on current owners |
| Face shape × glasses/sunglasses/fit | Code already has270 combination URLs plus63 ordinary-glasses and63 sunglasses URLs; exposed shape/fit family only30 clicks/2,782 impressions | Index verdicts unverified; URL count and tiny current exposure do not prove market capacity. EN style pages already contain substantial images | Develop a bounded second set of competitive existing owners, not bulk new pages |
| Native-language reach | Page clicks: JA268, ES154, PT67; each includes existing Detector/guide traffic | These overlap topic counts, not additional additive buckets;96 localized blog versions already shipped | Prioritize native JA/ES task quality, assess PT; no indiscriminate new-language batch |
| Images and earned references | Google Images3 clicks/1,716 impressions; primary Google guidance supports image discovery and landing-page quality | No current evidence of a large Image-click engine or earned-link lift | Bounded support, not the sole10× thesis |
| Adjacent face-shape/hair and photo-editing tasks | Public primary pages demonstrate these distinct task formats; VisuTry already has EN hair owners and a photo-try-on owner | Relevant external search volume, competitive attainability and VisuTry index state remain unverified | Research and pilot selectively; no unsupported product claims |

**Concrete source defects, not causal traffic diagnoses:** the sunglasses template renders the same per-shape goal for every style despite existing per-style `why` data; combination-page related links select the first four same-type entries rather than task relevance; JA/ES ordinary-glasses cards lack the English per-frame detail and shared visual sections are EN-only. These justify bounded improvement, not a claim that they caused low traffic. Existing cat-eye/oval illustrations and #530 width comparator must not be rebuilt.

The first candidate group comprises existing EN what-is-my-face-shape, glasses-for-face-shape, round/oval/diamond ordinary-glasses, round-face sunglasses and photo-try-on owners, with the eyebrows question as a small editorial pilot. Large-topic opportunity verification takes priority over optimizing a tiny query merely because it is easy. New URLs require a distinct unmet task. Preserve concise marketing presentation; use original/authorized examples and useful deeper answers without repeating paragraphs.

**Decision: MODIFY the allocation toward Google acquisition; 10× attainability remains INCONCLUSIVE pending a sufficiently large addressable search pool and actual repeatable growth.** Milestones4,700/11,750/23,500 weekly Web clicks are planning targets, not forecasts. Review new relevant queries, actual clicks and indexing after recrawl; two usable windows without meaningful acquisition gain call for MODIFY, while insufficient exposure is INCONCLUSIVE. No purchase/completion gate applies.

Primary public examples checked: [Warby Parker face-shape selection](https://www.warbyparker.com/learn/glasses-for-different-face-shapes), [round-face glasses](https://www.warbyparker.com/learn/best-glasses-for-round-faces), [JINS native diagnosis](https://www.jins.com/jp/ext/st/diagnosis/index.html), [L'Oréal round-face hairstyle topic](https://www.lorealparisusa.com/beauty-magazine/hair-style/hairstyle-trends/hairstyles-for-round-faces), [Google Image discovery](https://developers.google.com/search/docs/appearance/google-images), [Google localized-version guidance](https://developers.google.com/search/docs/specialty/international/localized-versions). These demonstrate available formats/topics, not market volumes or exact country-specific Google ranks.


### 2026-11-21 — three acquisition workstreams released (#551)

Ye authorized completing the three Google acquisition workstreams. [#551](https://github.com/franksunye/VisuTry/pull/551) is merged and released at application SHA `22fbafce61a0ca232617cb24e49824314c02a3dd`. This is a product/content delivery, not a claim of incremental clicks or validated 10× growth.

| Workstream | Delivered | Evidence / limit |
| --- | --- | --- |
| Existing EN topic owners | Eight owners improved: manual face identification, seven-shape frame hub, round/oval/diamond ordinary glasses, round sunglasses, BYO photo try-on, and the eyebrows question. Answers and links follow the task; the hub now explicitly owns seven-shape selection. Repeated sunglasses explanations and array-first-four related links were corrected. | All eight were actually indexed and self-canonical in authenticated URL Inspection before release. Sparse GSC rows did not mean unindexed pages. Detector and photo Guide titles were preserved. |
| Native JA/ES reach | 112 distinct frame explanations across 28 existing ordinary-glasses/sunglasses pages, native frame/shape terminology, practical physical-fit checks and clear lens-specification boundaries. | No new locale/URL batch, no blanket noindex removal, no English-label diagrams added to native owners. Render QA also found and corrected duplicate FAQ labels/React keys. |
| Image discovery and citation preparation | Existing 30 combination illustrations now appear under their eight actual sitemap owners; JA selection, EN Guide A/B and a new original eyebrow-position diagram have correct image entries. Figures have stable citation anchors. | Discovery infrastructure is verified; new Image clicks are not. [Three tailored editorial citation drafts](../operations/evidence/2026-11-21-editorial-citation-drafts.md) are PREPARED/UNSENT, not obtained placements. |

**Release and acceptance PASS.** Final code head `47683ddf33b1a129f5925a6ad3756ea0ab361c5b` passed all required GitHub checks. Isolated Chromium covered 12 pages × desktop/mobile (24 visits): correct HTTP/H1/canonical/hreflang/robots, expected copy, decoded images, no overflow and zero page/console errors. Actual screenshots were reviewed. Production Vercel was READY with the exact SHA and www alias at **12:04:24 UTC / 20:04:24 Beijing**. [Public HTML release](https://github.com/franksunye/VisuTry/actions/runs/44902244923) succeeded at **12:07:32 UTC / 20:07:32 Beijing**, including the new Cloudflare asset artifact, exact seven-URL purge and origin smoke. Normal-client reads confirmed 12/12 target pages, both image sitemaps and the exact SVG hash; all seven HTML cache URLs subsequently returned 200/HIT at 12:09:32–12:09:46 UTC. This also closes the runner's single homepage security-challenge evidence gap. No security configuration was changed.

[Inspection, QA, deployment and live acceptance evidence](../operations/evidence/2026-11-21-search-acquisition-release.json); [actual public page capture](../operations/evidence/2026-11-21-search-acquisition-public.jpg); [release success](../operations/evidence/2026-11-21-search-acquisition-release-success.jpg). No account, upload, model job, payment, entitlement or database behavior was changed or exercised by acceptance. The isolated QA sandbox was stopped.

**Decision: MODIFY executed; growth outcome INCONCLUSIVE at release.** Continue measuring finalized Google Web clicks and relevant-query breadth against the 2,350/week baseline, with 4,700 → 11,750 → 23,500 as objectives only; Images separately. These changes overlap the earlier same-day #548/#520/#549 release. Do not assign causal lift from combined aggregates. Read actual recrawl dates; after two usable post-recrawl windows, MODIFY if relevant coverage/clicks do not improve, STOP duplicated/unsupported-intent expansion or net displacement of a proven owner, and retain INCONCLUSIVE where exposure is insufficient. No conversion/payment gate applies to this acquisition program. The existing 10× research automation now prioritizes this current direction while retaining its schedule.

### 2026-11-21 — Arabic search acquisition: present, concentrated, underdeveloped

Read-only response to Ye's question about apparent absence of Arabic/Middle Eastern traffic. [Reproducible first-party diagnostic](../operations/evidence/2026-11-21-arabic-acquisition-diagnostic.json). No product change or deployment is part of this diagnostic.

**Finalized GSC Web, October 23–November 19:** Arabic page aggregation has **190 clicks / 4,121 impressions**, not zero. The three leaders are `/ar/what-is-my-face-shape` **85/2,825**, `/ar/find-glasses-for-my-face` **58/380**, and the Arabic AI glasses Guide **27/345**: 170 of 190 Arabic-page clicks. The Arabic Detector itself has only **3/58**. The actual winning owner allocation differs from English. The exact query `كيف اعرف شكل وجهي` (“how do I know my face shape?”) has **36 clicks / 804 impressions, average position 4.40**, on the what-is page. Query rows are incomplete and own impressions are not market volume.

| Observation | Evidence | Interpretation / contradiction |
| --- | --- | --- |
| Arabic traffic exists and has recently increased | November 6–12: **43/930**; November 13–19: **51/1,090** clicks/impressions | +18.6% clicks on a small sample; no causal or 10× claim |
| Gulf traffic exists across page languages | Country-only clicks: Saudi Arabia **73**, UAE **64**, Qatar **18**, Oman **13**, Kuwait **7**, Bahrain **3**; total **178** | Country is not Arabic language or nationality. Egypt separately has **88** clicks |
| English already serves part of the region | GA4 Gulf-country Google-organic landing-page report: **113** English-page sessions, **48** Arabic-page sessions | Separate GA4 report, not a GSC conversion rate or language-demand census |
| No blanket core Arabic indexability block found | Production HTTP checks: four core owners **200**, Arabic `lang`, RTL `dir`, self canonical, `index, follow`; sitemap/config support exists | Current Google URL Inspection remains unperformed; this does not prove all Arabic pages indexed |
| Native task quality is incomplete | Existing what-is/find pages lack specific visual/answer sections present in EN/JA. Generic shape/frame explanations repeat; Detector result copy contains English | Real content/experience deficits, not proven causes of click volume |

**Data limits:** The previous 28-day window was **UNAVAILABLE via Windsor** because its trial history is limited to 30 days; the two complete weekly windows above were obtained instead. Country×page GSC returns **97** Gulf clicks versus **178** in the country-only report; that unresolved scope/retrieval gap is explicitly retained, and no exact GSC country-language share is claimed. GA4 country/source sums to 164 Google-organic sessions versus 165 with added landing/browser dimensions; do not force reconciliation. No market keyword-volume, country-localized rank, conversion or payment claim is made.

[Eyewa's Arabic FAQ](https://eyewa.com/ae-ar/faqs) directly covers choosing glasses by face shape and frame sizing. It demonstrates existing Arabic content competition, not market size or relative Google rankings.

**Decision: MODIFY the next-locale candidate assessment; Arabic market scale remains INCONCLUSIVE.** Arabic has enough real search evidence for a bounded improvement of its existing two winning owners. Proposed work: concise native face-identification comparisons, one useful authorized frame comparison with Arabic explanation, and relevant Arabic links between these owners/Guide/BYO page. Preserve winning URLs and title intent, free on-device Detector and paid Advisor boundaries; no new duplicate routes, blanket translation release or bulk noindex removal. This is a **proposed candidate, not implemented by this diagnostic**.

A working test objective is **at least 250 Arabic-page Web clicks per comparable finalized 28 days**, from 190, together with wider relevant nonbrand-query coverage; it is a planning target, not a forecast. After confirmed recrawl and two usable windows, MODIFY if net topic clicks/coverage do not improve, STOP duplicate expansion or displacement without net gain, and retain INCONCLUSIVE where exposure is insufficient. No purchase/completion gate applies to this acquisition program.

### 2026-11-21 — global SEO headroom: numerator verified, market denominator unavailable

Ye approved the two-owner Arabic improvement, then asked for the all-language related-search market total and VisuTry's captured percentage before implementation. [Evidence and arithmetic](../operations/evidence/2026-11-21-seo-market-headroom.json).

| Scope | November 13–19 | October 23–November 19 |
| --- | ---: | ---: |
| GA4 all-channel sessions (date report) | 2,741 | 8,387 |
| GSC finalized Web clicks | 2,350 | 6,476 |
| GSC property impressions | 52,896 | 162,412 |
| GSC CTR | 4.44% | 3.99% |

**CTR is not market share.** GSC counts the property's appearances and clicks, not all related Google searches or all sites' organic clicks. Current-week × four is a 9,400-click/28d run-rate scenario, distinct from the actual 6,476 preceding-28d clicks. No cross-source rate is computed.

The public [Semrush October 2026 report for detect-face-shape.com](https://www.semrush.com/website/detect-face-shape.com/overview/) (updated November 11) estimates **135,000 monthly searches for “face shape detector” in India**. This is relevant external scale evidence, not a global total or first-party measurement. The report also shows a 55.99K estimated organic-traffic widget whose geographic scope is not explicit; no share is calculated from it. Historical US/English brand Keyword Planner ranges remain historical and partly mismatched to BYO intent.

**Current global market total/share: UNAVAILABLE.** Windsor connects GA4/GSC, not keyword volume. A bounded read-only attempt to access the previously used Google Keyword Planner encountered its ad-blocker dialog. No settings, campaigns, accounts or spend were changed. [Google's historical metrics](https://developers.google.com/google-ads/api/docs/keyword-planning/generate-historical-metrics) require aligned country/time/network scope and close-variant deduplication. Search counts also differ from available organic clicks.

At unchanged 52,896 weekly impressions, hypothetical 6%/8%/10% CTR yields 3,174/4,232/5,290 weekly clicks (**1.35×/1.80×/2.25×**). Reaching **23,500 clicks/week** at an assumed 8–10% CTR requires **235,000–293,750 impressions/week**, or **4.44–5.55×** current exposure. These are requirements, not forecasts or proof of attainable rankings.

**Decision:** relevant demand and expansion opportunities are evidenced; exact remaining market share and attainable 10× remain **INCONCLUSIVE**. Build a deduplicated topic-demand denominator when current volume access is restored, while retaining the approved bounded Arabic owner work. This diagnostic does not implement that work or restore a conversion/payment gate.

### 2026-11-21 — follow-up: quantified demand sample and allocation decision

Ye correctly noted that the preceding response did not deliver the requested market conclusion. A second bounded read-only investigation obtained new external volume data without signup, payment, campaign creation, or browser-setting changes. Keyword Planner still displayed its ad-blocker dialog; Keyword Tool's official free Guest MCP returned cached metrics.

[Requests, returned keyword data, same-query GSC and limitations](../operations/evidence/2026-11-21-keyword-demand-sample.json). Fifteen worldwide seed requests were completed, then stopped. Only three rows had cached volume: **face shape detector 201,000/month**, **ai face shape detector 6,600/month**, **virtual glasses try on 12,100/month**. Taking the larger face-detection variant and adding the distinct try-on task produces an observed sample calculation of **213,100/month**. Missing free-cache data is not zero. The sample excludes unquantified eyewear-selection, manual face-shape and multilingual demand.

These are provider-cached average monthly search volumes, not actual November searches. The response omits cache dates and exact represented months; Guest cannot confirm Google-only rather than search-network scope. **213,100 is not the full market, a statistical lower bound, unique people or available organic clicks.** Do not divide all-site clicks by it.

Matched GSC Web, October 23–November 19: exact `face shape detector` **923 clicks / 40,169 impressions, position 7.11**; exact `virtual glasses try on` **0 / 94, position 64.59**. An illustrative same-term 923/201,000 comparison is about **0.46%**, indicating order of magnitude only; it is not a measured market share because time/cache/network scopes differ. No global VisuTry share is inferred.

**Allocation decision: GO on organic acquisition; prioritize substantial face-identification and eyewear-selection tasks.** The highly related detect-face-shape.com has a [Semrush October model estimate](https://www.semrush.com/website/detect-face-shape.com/overview/) of **55,990 organic visits/month**, giving an external scale reference around the existing 5x milestone. It does not guarantee VisuTry can reach it. Two smaller comparable tools also have negligible modelled traffic, so a similar product or more pages is insufficient.

Keep the existing **2x → 5x → 10x** milestones. The sample and benchmark justify pursuing scale; **10x attainability remains unvalidated**, and two head terms plus two Arabic improvements do not constitute an adequate 10x execution thesis. Arabic's approved two-owner work remains a bounded experiment. Exact all-language total/share is still unresolved, now with a reproducible quantified sample instead of no external volume data.


### 2026-11-24 — Arabic two-owner release confirmed live

**Delivery PASS; growth impact remains INCONCLUSIVE.** [PR #552](https://github.com/franksunye/VisuTry/pull/552) merged on November 21 at 13:12:16 UTC as `36af59ed689743f093af69509ff23f9e029ec378`. The matching [Vercel production deployment](https://vercel.com/sunye/visutry/124b7Dd8GyyCTW9K9x6ZY8sCCp5M) reached READY at **13:15:29 UTC / 21:15:29 Asia/Shanghai**, with the www alias. This closes the earlier proposed Arabic implementation item.

- `/ar/what-is-my-face-shape`: seven original schematic outlines and concise native observable clues, round/oval and heart/diamond comparisons, mixed-shape caveat, and relevant Arabic links; generic principle cards replaced.
- `/ar/find-glasses-for-my-face`: same-face two-frame editorial comparison using the existing owned VSEO-020 image, two practical comparison steps, physical-fit limitation and three Arabic content links. CSS focuses the unchanged image on the frames, excluding embedded English labels.
- Exact-owner image sitemap: Arabic Find has only `/images/seo/core/glasses-frame-a-vs-b.webp`; Arabic What-is uses inline SVG and correctly has no external image entry.

**Current delivery verification, November 24 00:42:40 UTC / 08:42:40 Asia/Shanghai:** both exact public URLs returned HTTP 200, preserved Arabic titles, `lang=ar`, `dir=rtl`, self canonicals, `index, follow`, ten hreflang links, and the new visible section text/IDs. Core sitemap returned 200 with the mappings above; the unchanged image returned 200 / 93,104 bytes. The current www deployment is READY at `bb2486b81503026a2cc8bc5a84e65e27e8bf07ec` (#553), and still serves these Arabic changes.

**Historical pre-merge QA:** [Quality Gate](https://github.com/franksunye/VisuTry/actions/runs/44906785074) passed on exact head `ef3a166dba9388de8d1e8a3b23d5e23311873a50`; isolated Chromium completed six visits with no failures or uncaught errors. Subsequent mobile full-page checks confirmed 430px viewport, 398px content and 16px margins, with no child overflow. These are November 21 session observations; local PNG/JSON artifacts were later removed by workspace maintenance and are not presented as retained repository evidence or fresh November 24 browser tests.

The separate manual Public HTML release workflow was **not completed by this session** because browser authentication was interrupted. It must not be labeled PASS. The two Arabic owners are outside its seven-URL Consumer offload allowlist; current public delivery above independently confirms the actual Arabic release. No forced purge, browser sign-in retry, product/API/payment/AI change, new URL batch or Google reindex request was performed in this confirmation. The existing acquisition objective and post-recrawl decision rules remain unchanged; no traffic uplift or 10× conclusion is inferred from deployment.

### 2026-11-24 — acquisition checkpoint: Japanese selection emerges as a distinct search owner

**Scope:** canonical GTM Organic acquisition aperture (Google Web clicks and relevant query coverage only). Fresh connected Windsor Search Console, property `https://www.visutry.com/`, `include_fresh_data=false`, retrieved Nov 24. Finalized dates returned through **Nov 22**; Nov 23–24 absent, not zeros. Latest two disjoint same-weekday windows Nov 9–15 vs Nov 16–22. Both contain pre-Nov21 release data; the latter contains only Nov21–22 as release-day/after days. Neither is a recrawl-qualified post-release test. Latest complete 28d Oct 26–Nov 22: **6,946 property Web clicks / 172,604 impressions**. No conversion/payment gate or new production change.

| GSC slice | Nov 9–15 clicks/impressions | Nov 16–22 clicks/impressions |
| --- | ---: | ---: |
| Property/date Web | 1,760 / 42,593 | 2,423 / 54,223 |
| Property/date Image (separate) | 1 / 1,373 | 5 / 1,921 |
| EN Detector | 534 / 17,063 | 726 / 21,057 |
| EN photo Guide | 291 / 6,894 | 348 / 7,877 |
| EN Advisor | 145 / 2,230 | 213 / 2,792 |
| JA Detector | 182 / 1,579 | 295 / 2,685 |
| JA selection /find-glasses-for-my-face | 12 / 362 | **54 / 727** |
| ES Detector | 67 / 1,207 | 97 / 2,125 |
| ES photo Guide | 32 / 574 | 52 / 782 |
| Eight #551 EN owners, page rows | 6 / 537 | 14 / 1,179 |
| JA 14 ordinary/sun style owners, returned rows | 0 / 40 | 0 / 50 |
| ES 14 ordinary/sun style owners, returned rows | 1 / 22 | 0 / 38 |
| AR two #552 owners | 38 / 718 | 48 / 846 |

Fixed Nov13–19 baseline independently reproduced 2,350/52,896; latest 2,423 is +3.1% against that overlapping reference, +37.7% against preceding disjoint week; **51.6% of 2× milestone 4,700**. Keep 2,350 as baseline. Page-level sum 1,767→2,441 differs from property sum; EN Detector/Guide/Advisor + JA/ES Detectors account for 460 of 674 page-sum net additional clicks. Click-bearing pages 84→89; query×page visible unique queries 2,662→3,248, clicked queries 236→304, clicks 995→1,355. 79 clicked query strings absent in the earlier returned rows contribute 102 visible clicks, including ambiguous/other-brand terms; not 79 newly ranked relevant keywords. Explicit examples: `glasses for diamond face shape` newly returned on its owner 1/28, and `似合うメガネ診断 写真` 0/18→5/36 on JA selection. Query anonymization/coverage prevents classifying all traffic as nonbrand.

**Decision-relevant distinct intent evidence.** JA selection exact `似合うメガネ診断 カメラ 無料` 7/133→28/387, position 6.65→7.24; 28 of latest 54 page clicks attributable to this visible query. JA Detector exact `顔の形診断 カメラ 無料` 49/454→70/493, pos5.40→4.84, on a different owner. JA selection visible query count 38→57, clicked queries 4→7, visible clicks 10→40. JA total page clicks 195→351; ES 108→167; AR 48→62; PT 43→48. Country-only property clicks India 290→405, Japan 208→362, US 251→318, Spain 36→54; device-only mobile 1,454→1,992, desktop 276→381, tablet 30→50. Country/device totals independently equal property clicks in these windows, but do not equate Japan to JA locale. JA selection's 54 exceeds its prior 45/week working threshold descriptively; not evidence that #548 caused it. JINS [selection guide](https://www.jins.com/jp/guide/eyewear/select_glasses.html) and [questionnaire](https://www.jins.com/jp/ext/st/diagnosis/index.html) illustrate local competition and terminology; camera/photo independent choice is a distinct task, not a claim of market size or localized SERP ranking. ES Guide is a plausible next native owner; queries include `como saber que tipo de lentes me quedan segun mi rostro` (1/1) and `tipo de lentes segun tu cara` (1/2); exposed query coverage is very thin. [Media.io ES](https://www.media.io/ai/es/image-to-image/glasses-face-shape-finder) and [Somake ES](https://www.somake.ai/es/tools/face-shape-detector) show competing photo-first formats; no validated volume advantage.

**Counterevidence and ownership:** Eight EN owners' visible query breadth 96→206, visible clicks remain 2→2 (one brand query in first window, two relevant nonbrand clicks in second); page totals 6→14 cannot establish exact nonbrand net. The EN face-shape hub 2/251→6/378 remains at pos34.24, diamond 2/218, BYO 3/169→3/379, eyebrow 1/94→2/188. Round and round sunglasses had no returned rows in either week; all eight were positively indexed before release, not evidence of no index or no demand. Core exact `face shape detector` 278/9,662→373/10,979, position 7.18→6.39; Guide exact photo-upload 29/477→31/450, and `best glasses for my face ai` Guide 8→23, Advisor 1→7. Broad what/which terms remain primarily Guide, no clear displacement; preserve owners and do not retarget the new hub at the Guide's winning photo query. JA/ES style-card upgrades have not established incremental clicks. Image 5 vs 1 remains tiny; no new image batch or claim of earned citations.

**Release verification:** Fresh GitHub reads confirm #548/#520/#549/#551/#552 all merged Nov21. #551 merge SHA 22fbafce61a0ca232617cb24e49824314c02a3dd; archived [release acceptance](../operations/evidence/2026-11-21-search-acquisition-release.json) records production READY 12:04:24 UTC, normal bare-www 12/12 target pages with expected markers, both image sitemaps and seven cache URLs HIT. Fresh [Cloudflare release workflow jobs](https://github.com/franksunye/VisuTry/actions/runs/44902244923) confirm SUCCESS including Vercel verification, asset deployment, routes, exact purge and origin smoke. Current Vercel www alias independently READY on main `cfaa31e4d8704762cccefeb7524a8bfab916258d` (deployment dpl_FGdWrgefAQ1pFv9JGMFqWFodK2Ff). Direct historical #551 deployment lookup today returned 404; do not label a fresh re-read of that exact historical deployment PASS; original record and workflow corroborate release. Public web read of [BYO exact URL](https://www.visutry.com/en/try-glasses-on-photo) marked today and shows the new screenshot instructions; other sampled web extracts have older crawl dates/old content and cannot validate present origin HTML or Googlebot recrawl. Browser access lacks originating context; direct normal-client fetch unavailable (DNS). **New Google URL Inspection / recrawl timestamps UNAVAILABLE**, not unindexed or failed delivery. Do not issue reindex requests or force purge in this run. #552 delivery separately confirmed in preceding appendix; manual Arabic public HTML workflow not completed, distinct from #551 success. Three editorial citation drafts PREPARED_UNSENT per release evidence.

**Allocation decision (two actions, no new launch authorized):**
1. **Prioritize native JA photo/camera glasses-selection intent on the existing #548 owner**, preserving Detector's separate diagnosis task. Keep shipped example and links; first inspect Google recrawl and current snippets; prepare a bounded title/description/intro alignment to natural Japanese camera/photo wording only if current metadata misses the task after recrawl. State exactly what is free (on-device face shape), not free personalized glasses recommendation/try-on. Working checkpoint 70 clicks/week from observed 54 plus relevant clicked-query breadth, not a forecast; guard combined JA Detector+selection (194→349 clicks) against owner displacement. Two usable post-recrawl windows without net relevant click/breadth gain → MODIFY, no duplicate URL.
2. **Prepare one ES photo-selection native pilot on existing Guide** (not another 14-card or locale batch): review current localized text and question/answer coverage for gafas/lentes and camera/photo variants; reuse a real authorized comparison only if a substantive content gap exists; verify exact owner overlap before proposing edits. Baseline 52 clicks/week, working checkpoint 70 plus relevant breadth. Counterevidence: visible exact Spanish glasses query clicks remain very sparse; no automatic replication. #551 EN and JA/ES style work remain INCONCLUSIVE until actual recrawl and two usable windows; maintain existing #551 changes, no repeat thin pages. Images supportive only. Global 10× remains unvalidated, acquisition work continues; no commerce, conversion, or SQL as gate.

**Reproduction:** Windsor searchconsole exact property, finalized `date,search_type,clicks,impressions` Oct26–Nov24; Web `page,search_type,clicks,impressions,position` Nov9–15/16–22 and Oct26–Nov22; `query,page,search_type,clicks,impressions,position` same two weeks; `country` or `device` independently with Web click/impressions. Style cohorts path `/{ja|es}/{style|sunglasses-for}/<shape>` only. Reference [GSC](https://search.google.com/search-console/performance/search-analytics?resource_id=https%3A%2F%2Fwww.visutry.com%2F). No code/content/purge/index or external distribution writes performed.


### 2026-11-27 — acquisition checkpoint: Japan offsets EN Detector decline; English selection emerges

**Source and scope:** canonical GTM Organic acquisition aperture, connected Windsor GSC `https://www.visutry.com/`, finalized `include_fresh_data=false`, read November 27. Last returned Web reporting date **Nov25**; Nov26–27 not finalized. Compare nonoverlapping same-weekday Nov12–18 vs Nov19–25; 28 complete days Oct29–Nov25. Latest week contains two pre-release days, release day and four later days. No post-recrawl causal claim, commerce gate, conversion experiment or production modification.

| Web slice | Nov12–18 clicks/impressions | Nov19–25 clicks/impressions |
| --- | ---: | ---: |
| Property/date | 2,266 / 50,849 | 2,281 / 55,099 |
| EN Detector | 792 / 21,519 | 566 / 19,207 |
| EN photo Guide | 320 / 7,573 | 360 / 7,979 |
| EN Advisor | 187 / 2,524 | 188 / 2,954 |
| EN selection /find-glasses-for-my-face | 14 / 964 | 52 / 1,609 |
| JA Detector | 218 / 1,922 | 307 / 3,021 |
| JA selection | 28 / 548 | 59 / 877 |
| ES Detector | 108 / 1,750 | 86 / 2,223 |
| ES photo Guide | 44 / 679 | 62 / 965 |
| Eight #551 EN owners | 7 / 781 | 16 / 1,288 |
| JA ordinary/sun styles | 0 / 50 | 0 / 48 |
| ES ordinary/sun styles | 1 / 32 | 0 / 39 |
| AR two #552 owners | 42 / 781 | 45 / 950 |
| Image (separate surface) | 2 / 1,609 | 5 / 2,013 |

Property Web latest +0.7% vs disjoint preceding week, -2.9% vs fixed 2,350 baseline; 48.5% of 4,700 milestone. CTR 4.46%→4.14%. Latest 28d **7,334 Web clicks / 181,700 impressions**; Image 14/5,920. EN Guide 1,183 page clicks over this rolling 28d (not registered Nov2–29 window); no final verdict on that window. Page aggregation totals 2,279→2,301 and 7,389 rolling 28d, not property totals. Locale page clicks EN 1,505→1,389, JA 248→368, ES 160→167, AR 51→65, PT 51→50. Country-only India 418→334, US 335→264, Japan 265→372, UK 95→119. Device-only mobile 1,885→1,837, desktop 344→390, tablet 37→54. Country/device totals independently match property totals, not locale attribution.

**Important concentration risk:** exact EN Detector `face shape detector` 412/11,612→281/9,667, position 6.89→6.30. Filtered exact query+page country×device sums reconcile to these exact-query totals in these two windows (not to page totals). India mobile 154/4,958→66/3,423, position 7.07→6.78, CTR 3.11%→1.93%; 88 of the 131 lost exact-query clicks. US mobile 61/1,505→52/1,696, position 7.02→5.49. Better average positions despite fewer clicks contradict simple rank-collapse explanation. Cannot establish market demand changes, snippets, SERP feature or release causality from GSC; no speculative rollback. Compare actual mobile snippets and SERP composition and verify crawl before changing Detector metadata. Protect existing free on-device promise.

**Expansion beyond Detector:** EN selection 14→52, visible queries 115→204, clicked queries 3→16, visible clicks 3→18 (not all page clicks). Relevant examples `test glasses on my face` 2/13 and `find glasses for my face` 1/31, but some intent overlap/ambiguity (e.g. finding exact frames from picture). EN Guide also grew 320→360, exact photo-upload 30/477→29/390, broad `which glasses suit my face` 4/587→9/553, `which glasses suit my face ai` 27/234→32/234. No aggregate evidence of displacement yet; avoid making selection a second duplicate Guide or exact-product try-on. JA selection 28→59, visible clicked queries 6→5 despite more exposed query strings 55→79, exact `似合うメガネ診断 カメラ 無料` 10/237→35/441; 35 of 41 visible clicks concentrated on one query. JA Detector exact `顔の形診断 カメラ 無料` 60/491→64/468. Combined two JA pages 246→366. ES Guide visible clicks 3→5, visible query strings 29→50, examples `app para ver que tipo de lentes me quedan` 2/3, `como saber que gafas me quedan bien` 1/28. ES Detector lost 22 clicks, so combined ES Detector/Guide 152→148, counterevidence against broad locale expansion. Site query×page visible strings 3,088→3,388, clicked strings 274→316, visible clicks 1,297→1,235; not a count of new relevant rankings and not all nonbrand. Some new strings (e.g. face witness free) may reflect competitor/navigation intent.

**Delivery gate:** fresh GitHub #551/#548/#520/#549 reads all merged Nov21; #551 SHA 22fbafce61a0ca232617cb24e49824314c02a3dd; [Cloudflare workflow 44902244923](https://github.com/franksunye/VisuTry/actions/runs/44902244923) fresh job/step read all success including exact seven-URL purge and Vercel verification. [Archived live acceptance](../operations/evidence/2026-11-21-search-acquisition-release.json) 12/12 and both sitemaps. Current www alias independently READY on main SHA de14156d7ef3afa6ec22c221daccc73b22e81008, deployment dpl_6AqzfTCmNr8HwRfrDeebv9sfvdqc. Public crawl of [JA selection](https://www.visutry.com/ja/find-glasses-for-my-face) dated two days ago contains new four-frame example, free device-side vs paid report wording; [EN BYO](https://www.visutry.com/en/try-glasses-on-photo) three days ago contains new screenshot instructions; EN selection crawl three weeks old; ES Guide public fetch unavailable. These are public cached extracts, not fresh all-page HTTP acceptance or Googlebot inspections. Browser connector requires originating browser context; updated Google URL Inspection unavailable, so all #551 and #552 treatment effects remain INCONCLUSIVE (not unindexed). No force purge, reindex or new launch. Three editorial citations remain PREPARED_UNSENT.

**Decision: MODIFY research allocation (not published edits), two actions.** (1) Prioritize the India mobile EN Detector exact-query diagnosis. Compare observed rank/CTR/impression shifts and actual SERP snippets after verified recrawl; no new title or rollback without evidence. Recovery checkpoint 154 weekly India-mobile clicks vs latest 66, not forecast. (2) Promote existing EN selection as second distinct owner alongside continued JA selection research; target EN selection 70/week from 52 and JA 70 from 59, guard combined Guide/selection and JA Detector/selection net clicks and genuinely related query breadth. Review actual current copy, title/snippet and overlap before a bounded candidate; existing JA example already covers visual comparison, physical-fit limits and free/paid boundary, so do not repeat it. ES Guide remains a research candidate, not a new content batch. #551 EN 7→16 is small and mixed-window; no repeat production until two usable post-recrawl observations warrant it. Image discovery supportive, not standalone 10×. Global scale remains unvalidated.

**Reproduction:** GSC finalized date/search_type/clicks/impressions Oct29–Nov27; exact page and query×page Web Nov12–18/Nov19–25; page Web Oct29–Nov25; independent country and device Web in the two weeks; exact EN Detector page + exact head query with country/device both windows. [GSC property](https://search.google.com/search-console/performance/search-analytics?resource_id=https%3A%2F%2Fwww.visutry.com%2F).


### 2026-12-01 — Guide acquisition target met; exposure expands without corresponding click growth

**Scope:** Current canonical GTM Organic acquisition aperture (Google Web clicks and relevant query coverage only). Connected Windsor Search Console exact property `https://www.visutry.com/`, `include_fresh_data=false`, read Dec 1. Latest finalized returned date Nov29; Nov30/Dec1 not returned. Nov16–22 vs Nov23–29 are disjoint equal-weekday weeks; Nov2–29 has all 28 dates. Fixed baseline remains Nov13–19 2,350 property clicks/52,896 impressions; 4,700/11,750/23,500 weekly targets unchanged.

| Slice | Nov16–22 clicks/impressions | Nov23–29 clicks/impressions |
| --- | ---: | ---: |
| Property Web | 2,423 / 54,223 | 2,335 / 63,064 |
| EN Detector | 726 / 21,057 | 562 / 20,253 |
| EN photo Guide | 348 / 7,877 | 391 / 9,224 |
| EN Advisor | 213 / 2,792 | 132 / 2,357 |
| EN selection | 39 / 1,304 | 53 / 2,032 |
| JA Detector | 295 / 2,685 | 311 / 3,717 |
| JA selection | 54 / 727 | 61 / 1,101 |
| ES Detector | 97 / 2,125 | 108 / 2,991 |
| ES photo Guide | 52 / 782 | 67 / 1,333 |
| #551 eight EN owners | 14 / 1,179 | 7 / 1,194 |
| JA ordinary/sun style owners | 0 / 50 | 0 / 53 |
| ES ordinary/sun style owners | 0 / 38 | 0 / 71 |
| AR two #552 owners | 48 / 846 | 37 / 1,272 |
| Images (separate) | 5 / 1,921 | 6 / 2,114 |

Latest property clicks -3.6% week-on-week, -0.6% vs fixed baseline; impressions +16.3%, CTR 4.47%→3.70%; Nov2–29 7,941 clicks/198,906 impressions and Image 17/6,559. Page aggregation 2,441→2,348 and 7,991 for 28d; never force to property sum. Visible query×page unique strings 3,248→3,728, clicked strings 304→320, visible clicks 1,355→1,252; not all related/nonbrand nor all new ranks. Locale page clicks EN 1,542→1,396, JA 351→374, ES 167→195, AR 62→54, PT 48→64. Country-only Japan 362→377, India 405→328, US 318→263, UK 105→130. Device-only mobile 1,992→1,901, desktop 381→390, tablet 50→44. Independent country/device totals match property, not page/locale rows.

**Priority evidence and counterevidence:** Exact EN Detector `face shape detector` 373/10,979→259/8,901, position 6.39→6.14. India mobile exact 114/4,435→55/2,372, position 6.61→6.83, CTR 2.57%→2.32%; 59/114 of lost exact-query clicks. US mobile 57/1,603→61/1,812, position 6.09→4.66. Latest India loss is mainly lower observed exposure, not simply rank/CTR collapse; no market-volume inference. Current public Detector extract (web crawl yesterday) already includes free/no-login/on-device, photo/camera, seven shapes, landmark mesh, quality checks. Competing [detectfaceshape.ai](https://detectfaceshape.ai/) and [PFPmaker](https://pfpmaker.com/face-shape-detector) also advertise on-device/photo/free and measurements; these are public competitor copy, NOT India mobile Google SERP ranks or verified technical parity. No speculative title rollback or generic free/AI keyword duplication. Obtain authenticated Google recrawl and India-mobile SERP samples; compare result type, snippet and query-specific exposure before proposing a bounded change. Preserve proven owner.

EN selection 39→53, visible query strings 163→199 and clicked strings 11→17; JA selection 54→61, visible strings 57→98, clicked strings 7→9. Relevant EN `find glasses that suit my face` 2/3 latest; JA `似合うメガネ診断 カメラ 無料` 28/387→28/494, pos7.24→8.53; `自分に合うメガネ診断` 2/6 latest. JA Detector+selection 349→372. ES Guide 52→67, visible clicked queries 3→9, visible clicks 3→10; `app para ver que tipo de lentes me quedan` 2/5, `como saber que gafas me quedan bien` 1/37 latest. ES Detector+Guide 149→175. Counterexample: EN Guide+Advisor+selection 600→576 despite selection/Guide growth; exact `which glasses suit my face ai` Guide 29→40, Advisor 10→3; `best glasses for my face ai` Guide 23→9, Advisor 7→1. Not evidence of new-page causal cannibalization but a reason to track cluster net, not individual owner wins. EN selection existing live public extract already has separate shortlisting vs exact frame task; JA already has four-frame comparison and paid/free boundary. Do not duplicate existing examples. Propose one native ES Guide query/answer alignment pilot (gafas/lentes, photo/camera, truthful free vs paid) only after checking source/current copy; preserve distinct manual/AI/BYO roles. Working checkpoint 85/week from 67, relevant breadth and combined ES Detector+Guide net growth; monitor JA/EN selection toward 70/week without additional near-duplicate pages. No broad new translation batch.

**Registered Guide 28-day acquisition checkpoint:** exact EN Guide daily query returns all 28 days Nov2–29: 1,283 clicks/30,068 impressions versus archived Oct3–30 967/20,374. +32.7% clicks, +47.6% impressions, CTR 4.75%→4.27%; exceeds 1,150 target by 133 (+11.6%). Nominal calendar target PASS; post-recrawl attribution INCONCLUSIVE because Google crawl timestamp not available and #520 shipped Nov21, not throughout the window. Keep Guide, no rollback; no #520 release review (already merged). Separate historical commercial check: Windsor GA4 property 508789390, China Time, exact first landing, hostname www, google / organic, Nov2–29 whole-window event-bearing Sessions: session_start 1,195, face_analysis_started 110, completed 106, purchase 7, face_analysis_unlock_success 6, tryon_completed 3. These are separate client session aggregates, not an ordered funnel or verified paid reports. Pre Oct3–30 GA4 re-read explicitly blocked by connector 30-day trial; historical weekly evidence remains separate. #521 Nov13 and #519/#544/#545 Nov20 and #520 Nov21 disrupt stable commercial treatment/measurement. Axiom anonymous completed sessions, Neon/Stripe matched real paid/refunds, retained unlocks, allocable incremental AI/CPU costs UNAVAILABLE (browser originating context absent; Windsor only GA4/GSC). Historical commercial SCALE verdict INCONCLUSIVE, no new SQL or commerce gate for current acquisition.

**Release proof:** Fresh GitHub reads #551/#548/#520/#549/#552 merged Nov21 and #519 Nov20; #551 merge 22fbafce61a0ca232617cb24e49824314c02a3dd. [Cloudflare run 44902244923](https://github.com/franksunye/VisuTry/actions/runs/44902244923) fresh jobs all success, including Vercel proof, asset deployment, Worker routes and exact seven URL purge. Archived [12/12 bare URL acceptance and both sitemaps](../operations/evidence/2026-11-21-search-acquisition-release.json) remains release proof. Current Vercel www alias independently maps to READY production `dpl_FPMepxMBBNdwopRHQYy5Aw8wUujR`, source CLI, Git SHA absent; no claim of current exact Git SHA. Public web extracts from yesterday show current JA selection four-frame example and EN BYO screenshot instructions, EN selection extract four days old; ES Guide retrieval unavailable. These are sampled public crawl extracts, not a fresh full origin/cache or Googlebot verification. Authenticated URL Inspection unavailable because Browser requires originating context; all eight EN owners known indexed before release. #551 eight EN 14→7, native styles zero clicks, AR two owners 48→37 despite more exposure; no replication until two usable post-recrawl windows. Images tiny; three editorial drafts remain PREPARED_UNSENT.

**One-time Axiom access check (close reporting after this alert):** Browser access failed with missing originating context; no Axiom query action or connected source in this environment. Old report credential Last used API vs ingest, actual report-runtime binding, and authorized v5 minimal aggregations against visutry-pro and visutry-traffic-pro cannot be verified. Do not infer lost permission or runtime dependency. Old credential expiry supplied as Dec2 09:36 UTC (17:36 Beijing). Potential impact is read-only reports if still using old credential, not established ingest disruption; Google Web acquisition unaffected. Minimal suggestion: in existing authorized report environment run read-only two-dataset smoke with intended v5 and check binding/last-use metadata before expiry; no key display or changes by this run. Do not repeat this one-time item in subsequent growth checkpoints.

**Decision:** MODIFY acquisition allocation toward recovering high-volume EN Detector and advancing existing native selection intent (one ES pilot candidate; EN/JA protect net owner clusters). Guide nominal click target PASS, #551/AR treatment effects INCONCLUSIVE until recrawl and comparable windows; 10× remains unvalidated. No production, reindex, cache, credential or external distribution changes. Reproduction: finalized Search Console date×search_type property Nov2–Dec1; Web page/position and query×page/position on both weeks, page on Nov2–29, exact Guide date×page Nov2–29, country/device separately and exact EN Detector head query × country × device. [GSC property](https://search.google.com/search-console/performance/search-analytics?resource_id=https%3A%2F%2Fwww.visutry.com%2F).


### 2026-12-04 — acquisition measurement blocked by Windsor plan; ES owner overlap found

**New material blocker.** The connected Windsor Search Console read for finalized daily Web/Image data (Nov5–Dec4) explicitly refused access: two connected accounts (one GA4, one GSC) exceed the Free plan's one-account allowance and real data reads are paused. Account inventory independently confirms both accounts. Browser read also fails because originating browser context is absent; no other authorized Search Console/URL Inspection action is available here. Therefore latest finalized date, new disjoint 7d and rolling 28d totals, query/page/country/device, Image results, and actual Google recrawl dates are **UNAVAILABLE**, not zero or flat. The Dec1 archived data through Nov29 remains historical (2,335 property Web clicks Nov23–29, 7,941 Nov2–29); no extrapolation. Minimal recovery: in [Windsor dashboard](https://onboard.windsor.ai/) retain GSC and remove GA4 only if the owner confirms other GA4-dependent reporting is not affected; otherwise a plan supporting both accounts or independently authorized GSC read is needed. No subscription/connection changes made. This is not a payment or Axiom gate. The earlier one-time Axiom check is closed and not repeated.

**Release read:** fresh GitHub #551/#548/#520/#549 reads show merged Nov21; #551 SHA 22fbafce61a0ca232617cb24e49824314c02a3dd. [Cloudflare workflow 44902244923](https://github.com/franksunye/VisuTry/actions/runs/44902244923) fresh job/step read success including Vercel proof, asset deployment, Worker routes, exact seven-URL purge and producer smoke. [Archived acceptance](../operations/evidence/2026-11-21-search-acquisition-release.json) is the original 12/12 normal-client release proof. Current www Vercel deployment READY on main SHA a340245a5b0fb528a2ff75c645fb49aef7b04853, deployment dpl_CQcGXGkYXmMGAQqeaMSqCFS2ru5x. Public cached extracts for [JA selection](https://www.visutry.com/ja/find-glasses-for-my-face) and [EN BYO](https://www.visutry.com/en/try-glasses-on-photo) crawled two days ago show their shipped examples/instructions; EN what-is, glasses hub and diamond extracts last week show differentiated copy; other EN style/sunglasses/eyebrow extracts can predate release. ES Guide and Find bare-URL web reads unavailable. This is not fresh 12-page HTTP acceptance or Googlebot recrawl verification. All eight EN owners positively indexed before release; do not infer present recrawl or rank from these extracts. Editorial citation drafts remain PREPARED_UNSENT; no new distribution.

**New source finding / refine ES pilot before editing.** The existing [ES what-glasses-suit-my-face](https://www.visutry.com/es/what-glasses-suit-my-face) already targets the broad question “¿Qué gafas me quedan bien?” and a photo-based shortlist; its public extract is two weeks old. The main route code for both what-glasses-suit-my-face and find-glasses-for-my-face uses SearchToToolLanding; the Spanish selection base and what-glasses override in [phase-a locale copy](https://github.com/franksunye/VisuTry/blob/main/src/config/search-to-tool-phase-a-locales.ts) and [route overrides](https://github.com/franksunye/VisuTry/blob/main/src/config/search-to-tool-route-overrides.ts) both describe photo → facial proportions → shortlist → visual validation, with similar FAQ and fit caveats. Find's actual page has native example components for JA and AR only, not ES. These are source-level overlap and a real content gap on Find, NOT proven Google cannibalization or permission to duplicate a comparison in multiple owners. ES Guide was 52→67 clicks and 3→9 clicked visible queries in Dec1 archived weeks; ES Guide and Detector net 149→175, but that pair omits the other selection owners. Competition [TryFrame Spanish guide](https://tryframe.app/es/blog/que-gafas-me-favorecen-segun-mi-cara/) and [Lentelia guide](https://lentelia.com/blogs/guias/que-gafas-me-quedan-segun-mi-cara) already supply localized face-shape selection answers; [LessLens photo vs live camera guide](https://lesslens.com/es/guides/try-on-glasses-with-photo) illustrates distinct exact-frame preview intent. These are public editorial formats, not local Google rank/volume or measured product superiority.

**Decision:** MODIFY ES pilot preparation: first map exact Spanish query×page for Guide, What, Find, Advisor and Detector (plus BYO as distinct exact-frame intent); group gafas/lentes and photo/camera variants and compare combined page-level clicks and visible relevant nonbrand query breadth, before choosing a single owner for substantive improvement. Keep existing Guide's demonstrated demand; do not add identical metadata/FAQ or new URL. If the cluster gains no net clicks and one existing owner merely loses to another, STOP duplicative treatment. Target Guide 85 weekly clicks remains a working checkpoint only if it remains the appropriate owner. English Detector India-mobile recovery remains priority when data access returns; do not roll back without query/recrawl evidence. Current release effects and overall 10× remain INCONCLUSIVE; no new production work, cache purge, reindex, billing, credential, or external messages. The research remains useful and the access blocker recoverable; retain ongoing research.


### 2026-12-08 — Official November GSC summary; Japanese camera-intent product gap

**New first-party evidence despite connector outage.** Read the Google Search Console Team monthly performance email for `https://www.visutry.com/`, received Dec 8 01:47 UTC (Dec 7 17:47 Pacific). This is Google's **calendar November** Web search summary, with rounded figures, not a new finalized daily API export. 8.55K clicks, 216K impressions, approximately 3.96% CTR from rounded totals; 94 pages with first impressions (Google's estimate, not newly indexed URL count). Top pages EN Detector 2.34K, EN photo Guide 1.38K, JA Detector 1.04K; approximately 55.7% of monthly clicks combined, subject to rounding and aggregation. Fastest growing pages vs October: EN Detector +642, JA Detector +637, EN Advisor +327. Fastest growing queries: `face shape detector` +455, `顔の形診断 カメラ` +138, `顔の形診断 カメラ 無料` +88. Top query clicks respectively reported for `face shape detector` 1.17K, `顔の形診断 カメラ 無料` 281, and `visutry` 199. Country-only top three India 1.30K, Japan 1.23K, US 1.08K; device-only mobile 6.99K, desktop 1.40K, tablet 154 (approximately 82% mobile). These are separate rounded cuts; do not combine country with device/query or reconstruct exact historical totals. The earlier Google 28-day milestone email reported 8K as of Nov30; not equivalent to November calendar or a complete weekly report. Fixed 2,350/week property baseline and 4,700/11,750/23,500 objectives remain unchanged.

**New code-level opportunity, not a causal ranking finding.** Japanese camera-related search variants account for two of the top three rising query strings in Google's November summary. [Current Japanese Detector public extract](https://www.visutry.com/ja/face-shape-detector) has title “顔の形診断 カメラ・写真で無料チェック” but a photo-selection prompt; [FreeFaceShapeDetector.tsx](https://github.com/franksunye/VisuTry/blob/main/src/components/face-shape/FreeFaceShapeDetector.tsx) already supports mobile dual actions (front-camera file capture using `capture="user"` and photo library) only when both `takeSelfie` and `chooseFromPhotos` are configured. [JA UI copy](https://github.com/franksunye/VisuTry/blob/main/src/config/face-shape-detector-ui-locales.ts) defines neither, and the getter returns the locale entry directly. Thus JA currently falls back to one generic photo-picker control, rather than exposing the existing dedicated camera action. A system file picker may still offer camera access; this is not a claim that JA cannot take a picture. Actual physical-device capture behavior has not been retested. Competing Japanese pages [FaceStats](https://facestats.app/ja/tools/face-shape-calculator) and [Facia](https://faceshapestudio.com/ja) explicitly offer camera plus photo options and on-device processing; [YouCam](https://yce.perfectcorp.com/ja/face-shape-detector) also targets camera queries. These establish competing formats, not their market share, actual rank in Japan or technical performance.

**Proposed priority: MODIFY resource allocation.** Prepare one small JA Detector candidate on its existing URL: localize the existing two mobile actions as “カメラで撮影する” and “写真から選ぶ”, use clear camera-or-photo wording in visible guidance/FAQ consistent with existing title, maintain local free analysis, no new URL, no model, entitlement or paid Advisor change. Keep existing metadata initially; do not duplicate the already shipped JA selection example. Check 430×932 plus real iOS/Android capture, MIME handling, fallback to photo selection, no horizontal overflow, unchanged canonical/index/hreflang. This is proposal only, no production change. Counterevidence: existing title already targets camera; privacy/free features are no longer unique; a UI improvement may not affect clicks. Once data restored, record exact JA Detector and camera-query cluster baseline across two complete 7d windows; after release and confirmed recrawl compare two usable windows on relevant query coverage, clicks and net JA Detector + selection/Guide topic clicks. No payment or completion gate. If no meaningful incremental acquisition, MODIFY rather than replicate; if displacement without net topic gain, STOP. ES owner mapping and EN India-mobile loss diagnosis remain pending actual GSC slices; do not bulk translate or roll back. No global 10× proof.

**Access / release limits:** Dec8 Windsor finalized daily query Nov9–Dec7 still refuses real reads because two accounts exceed Free plan's one-account allowance; Browser still requires originating context. Latest two disjoint complete 7d windows, rolling 28d exact counts, page/query/country/device cross-sections, Images and Google recrawl timestamps UNAVAILABLE; prior verified API data ends Nov29. Google's monthly email cannot replace these. Recommend a durable direct read-only Search Console API path using the `webmasters.readonly` OAuth scope, independent of Windsor, with Search Analytics `type=web`, `dataState=final` and date-first completeness check, plus URL Inspection `lastCrawlTime`/canonical for exact owners. [Official Search Analytics](https://developers.google.com/webmaster-tools/v1/searchanalytics/query) and [Inspection result fields](https://developers.google.com/webmaster-tools/v1/urlInspection.index/UrlInspectionResult). Requires an authorized property principal and secure runtime credential setup; none created or changed here. Keep existing GA4 connection rather than silently disconnect it. #551/#548/#520/#549 confirmed merged Nov21; [Cloudflare workflow 44902244923](https://github.com/franksunye/VisuTry/actions/runs/44902244923) all steps success, archived 12/12 acceptance remains original delivery evidence. Current www alias was READY on main SHA 25c7693143a1fdc67b894d96649b2a78e8c934c8 (deployment dpl_4WDH3ikFte7CmRhHDJp4wWXWsaH4). Public extracts EN hub, EN round, JA selection and ES round show updated content (third-party crawls, not Google recrawl or fresh full HTTP QA). #558 remains open, not a shipped repair. Three editorial drafts remain PREPARED_UNSENT as recorded; no outreach, production code, cache, indexing or billing changes. No repeat of closed one-time Axiom check.


### 2026-12-11 — Camera-intent scope audit and direct GSC measurement contract

**New source evidence refines the Dec8 JA candidate.** [Detector locale config](https://github.com/franksunye/VisuTry/blob/main/src/config/face-shape-detector-ui-locales.ts) defines both `takeSelfie` and `chooseFromPhotos` only in EN; the other eight locales (FR/RU/DE/ES/PT/JA/ID/AR) lack both. [Shared component](https://github.com/franksunye/VisuTry/blob/main/src/components/face-shape/FreeFaceShapeDetector.tsx) uses mobile `capture="user"` for a still-photo file input, not continuous video face tracking. Its strict MIME whitelist JPEG/PNG/WebP and 10 MiB cap run **before** compression; HEIC/HEIF or a photo over the cap can be rejected. Real-device frequency is unknown; no actual iOS/Android failure is claimed. Public EN and ES URL extracts on Dec11 independently show two buttons in EN and one generic picker in ES; the JA URL could not be freshly fetched, so JA status relies on main source rather than live browser confirmation. [ES public detector](https://www.visutry.com/es/face-shape-detector). This is a shared localization gap, not eight independent new product features.

**Counterevidence / search-intent boundary:** [FitMyFrames Spanish detector](https://fitmyframes.com/es/detector-forma-de-cara/) advertises a live camera scan plus still photo, while [CutMuse Spanish detector](https://www.cutmuse.com/es/detector-forma-de-rostro) offers taking/uploading a photo and lists HEIC. [FaceRater's JA face-type tool](https://facerater.ai/ja/tools/face-type/) explicitly targets an eight-type fashion diagnosis (child/adult and straight/curved axes), distinct from seven geometric outlines, illustrated by its separate [face-shape tool](https://facerater.ai/ja/tools/face-shape/). These public formats are not country-specific Google rank or search volume. Do not target broad Japanese 顔タイプ診断 or promise live scanning simply because camera terms are growing; the existing product measures still photos and seven geometric shape categories. Another overlap candidate, [ES what-is-my-face-shape](https://www.visutry.com/es/what-is-my-face-shape), uses photo-based face identification language similar to the actual Detector; distinguish manual explanation from tool intent in a future query×page map, not an automatic redirect or canonical change.

**Decision:** retain JA as the first small camera-action pilot (November Google camera-query growth is archived Dec8). Add real iOS/Android capture, file-type/size/error and fallback QA as explicit release acceptance; a button by itself does not ensure capture compatibility. No new live-video engine, format dependency or eight-locale rollout without proof. ES is a conditional second candidate only after own query evidence and net topic-click read; no automatic duplication. No new URLs, free/paid or model change. Existing camera title already targets the query, so no guaranteed SEO uplift. After confirmed recrawl, use two comparable finalized weeks and net related JA pages/visible query coverage to assess; MODIFY no meaningful gain, STOP displacement/unsupported intent. This is a refined proposal, not implementation authorization or a release.

**Data channel — executable measurement contract, still unprovisioned.** Dec11 Windsor `get_data` for finalized Web/Image Nov12–Dec11 explicitly refuses real reads (GA4+GSC exceeds Free one-account limit); connected Browser still lacks originating context. No new GSC email beyond the November summary as of this read. Repository default-branch code searches for `searchanalytics.query`, `urlInspection.index.inspect`, `webmasters.readonly`, `searchconsole.googleapis.com` returned no matches; this is not exhaustive proof that no external collector exists. Prior finalized day Nov29, latest weekly/28d detailed results, new query/page/country/device/Image slices, actual Google recrawl UNAVAILABLE. Native Google API is free within quotas per [official export guide](https://support.google.com/webmasters/answer/12919192); [Search Analytics query](https://developers.google.com/webmaster-tools/v1/searchanalytics/query) and [daily collection guidance](https://developers.google.com/webmaster-tools/v1/how-tos/all-your-data) support the following minimal external/offline read-only collector:
- Exact URL-prefix property `https://www.visutry.com/`, authorized `webmasters.readonly` principal. No credentials in repository or client runtime; no production application changes needed.
- First request last ten days date-only, `type=web`, `dataState=final`, `aggregationType=byProperty`; establish last reported date and contiguous 14/28 days rather than assuming yesterday. Backfill missing finalized dates; separate `type=image`.
- Separate daily page, query×page, country, device reads and EN Detector exact head-query country×device diagnostic. Use auto/page aggregation when page is a dimension or filter; preserve exact request, response aggregation and raw rows, dates and row-limit/pagination. Paginate at 25,000, acknowledge API top-row limits/anonymized queries; do not force sums to property total. Retain daily snapshots outside product hot path; avoid repeated full-month pulls.
- URL Inspection only for eight #551 EN owners and small candidate set; store lastCrawlTime, coverage verdict and Google/user canonical against actual release timestamp. No indexing submission. First acceptance: both disjoint 7d windows + complete 28d property totals, exact-page slices and current inspection for those owners, not merely credential creation. Google-authorized principal still needs setup; no permission, payment, data connection or secret changed by this run.

**Release checks:** Fresh #551/#548/#520/#549 GitHub reads confirm merged Nov21; [Cloudflare run](https://github.com/franksunye/VisuTry/actions/runs/44902244923) all steps success including seven-URL purge. Current Vercel www production READY at main `e6790759c2c8ae8104ff0cd42249ef4599d4bced`, deployment `dpl_2x2Ftua1EW6EV1FP3SYZJpVmsHjV`. Public EN BYO extract shows exact-frame screenshot explanation, EN hub shows differentiated seven-shape guidance; these are sampled public crawler extracts, not Googlebot crawl dates or full live HTTP acceptance. #558 remains open, not a release. Three editorial drafts remain PREPARED_UNSENT per existing archive. #551 native styles and image outcomes remain INCONCLUSIVE; no replication or fresh causal claim. Fixed baseline and 4,700/11,750/23,500 targets unchanged. Overall 10× unvalidated; MODIFY candidate scope, not measured growth. No production code, publication, external messages or billing changes. No repeat of closed Axiom check.


### 2026-12-13 — Live consumer paid divergence and merchant acquisition checkpoint

**Scope and access.** User explicitly requested separate current answers for Consumer paid growth and Merchant traffic. This is a commercial diagnostic alongside, not a replacement for, the canonical traffic-only Organic acquisition aperture program. Windsor GA4 and GSC reads were actually attempted and remain paused by the Free-plan two-account limit. The originating connected Chrome session successfully exposed authenticated GA4, Search Console and production VisuTry admin; these live UI reads supersede the earlier “latest data unavailable” status for this checkpoint. Neon presented a sign-in screen and was not queried; Stripe and Axiom were not queried. No credentials, subscription, connection, production code or entitlements were changed. No outreach sent.

**Windows and evidence boundaries.** GA4 report comparison: **2026-11-15–28 → 2026-11-29–12-12**, two completed 14-calendar-day periods in the existing property. GSC Web comparison: **2026-11-13–26 → 2026-11-27–12-10**; deliberately stops before the freshest displayed days (UI chart available through Dec11). This is a live UI report, not a new API export with a verified dataState field. Do not combine the different GSC/GA date windows into a conversion rate. Admin payment cohorts below use the literal **Payment Completed date displayed by the server-rendered admin**, with identical date labels to the GA comparison; code uses toLocaleString without explicit timeZone and production TZ was not independently established. Dates were parsed as calendar fields, not through a browser-timezone Date conversion. No cross-system conversion rate is asserted.

#### Consumer — real payment decline, with the weak point after report completion

| Metric | Prior period | Recent period | Interpretation |
|---|---:|---:|---|
| GA4 all-channel sessions | 5,754 | 6,627 | +15.17% |
| GA4 Organic Search sessions | 4,786 | 5,214 | +8.94%; not Google-only |
| GA4 Direct sessions | 601 | 1,021 | +69.88%; source quality/internal contribution unresolved |
| GA4 AI Assistant sessions | 208 | 187 | −10.10% |
| GA4 measured revenue | $41.86 | $29.90 | Tracking result, not the payment ledger |
| Production COMPLETED live Checkout orders | 25 | 13 | −48.0% |
| Distinct payment users within each admin cohort | 22 | 13 | Not necessarily new customers |
| Completed Checkout amount | $74.75 | $38.87 | All USD, all $2.99 Credits Pack; not all Stripe renewal revenue |
| Checkout deliberately attached to a report | 18 | 10 | Nonempty report-unlock context, not a proof of every retained AI report's quality |
| Pricing / no report attached at Checkout | 7 | 3 | Does not mean these users never used Advisor |

Payment verification: read the four newest COMPLETED-list pages, then each of their **40 order-detail pages** (38 within these displayed-date cohorts, plus two older boundary guards). Checked live Stripe Checkout prefix, amount/currency, checkout context and Payment Completed field. All 38 in-window rows displayed completion on the same date as creation, typically minutes later. Latest displayed completion was Dec12 03:06:50; older guards were Nov13 and Nov12. Deduplicated by order-detail identity; payer counts by the linked user identity, without publishing identifiers. Internal/live QA purchases were not independently role-filtered. Admin REFUNDED list returned no rows; this is **not** verification of all Stripe refunds or net settlement. The historic #508 discrepancy remains P2 and is not reopened here.

**Acquisition composition (GA4 landing sessions, all channels):** EN Detector 1,427→1,504; JA Detector 531→785; ES Detector 200→326. These three free-tool entries together gained 457 sessions. EN Guide 702→738, with measured GA revenue $11.96→$14.95, is positive counterevidence against a blanket “all organic visitors became worse” claim. Direct EN Advisor fell 427→323 (−24.36%), with measured GA revenue $20.93→$5.98. EN Guide+Advisor combined landing sessions 1,129→1,061. These rows are entry-level observations, not keyword-to-payer identification.

**The more decisive product evidence is that report reach grew while buying actions did not.** GA4 total users bearing each event, not a linked or sequential funnel:

| Event / scope | Prior users | Recent users |
|---|---:|---:|
| face_analysis_signin_click, whole property | 688 | 764 |
| face_analysis_started, whole property | 356 | 415 |
| face_analysis_completed, whole property | 329 | 399 |
| face_analysis_failed, whole property | 58 | 49 |
| face_analysis_completed on /en/face-analysis | 234 | 269 |
| purchase_intent_clicked on /en/face-analysis | 13 | 12 |
| begin_checkout on /en/face-analysis | 13 | 12 |
| begin_checkout, whole property | 21 | 20 |
| face_analysis_unlock_success, whole property | 13 | 10 |

Whole-property purchase_intent_clicked was 20→18 users, but includes Try-On/other products and is not used as a report-unlock total. Page breakdown isolates the EN report page. Exact report intent parameters in source are intent_type=face_analysis_unlock and product_path=face_analysis; begin_checkout distinguishes purchase_context=face_analysis_report from pricing. Current report completed events can include algorithm-only fallback and restored reports; they are not a fresh-task or AI-assisted-delivery ledger. Users may use existing credits/entitlements. Event users can overlap across dates and steps; do not divide these aggregates into a causal funnel or divide them by payments.

**Evidence / explanation / contradiction.**
- Growing free/multilingual entry traffic and shrinking direct EN Advisor traffic support a composition change. They do not explain the full 48% Checkout reduction: EN report completion-event users themselves rose 15%.
- The clearest next hypothesis is weak incremental purchase intent after seeing the report. It remains a hypothesis about perceived value/intent, not a proved psychological cause, price objection or confirmed payment malfunction.
- Continued live payments, the Guide's positive direction, and fewer observed failed-event users oppose a blanket sitewide payment/analysis outage explanation. They do not rule out a localized failure.
- [Dec1 KIE incident and fix](../operations/face-analysis-kie-timeout-fix-2026-12-01.md) establishes a real historical fallback/deduction problem; do not relabel it as a current measured failure rate. AI-assisted vs algorithm-only mix, actual delivery costs and full refund settlement remain unverified this round. The current EN-only continuation condition means non-EN growth does not receive exactly the same #545 flow; this is a secondary testable factor, not a reason to stop relevant multilingual acquisition.

**Decision: MODIFY Consumer commercial work; 10× paid scale not validated.** Prioritize one bounded candidate: [#546 real personalized report preview](https://github.com/franksunye/VisuTry/pull/546), still draft/unreleased at this read. Prepare current-main rebase and reviewable QA, then test one clear truthful preview of the report's actual personalized findings and what the existing $2.99 unlock adds. Keep free Detector, paid Top Picks, price/credits, trial and Checkout boundaries. Do not fabricate AI findings for fallback results. AI-assisted/fallback is a quality stratum/guardrail using existing metadata when available, not a new open-ended accounting prerequisite. Evaluate same eligible EN locked-report cohort for intent, Checkout and real report-attached payment; inspect first complete 14 days and decide after a bounded 28-day observation. Payment/quality improvement, not extra button clicks alone, is required to SCALE; insufficient cohort linkage/sample is INCONCLUSIVE; increased intent without real paid improvement calls for MODIFY/STOP. No candidate deployed in this research turn. Continue the separate relevant-search acquisition program.

#### Google acquisition status — growing, far from the fixed 10× target

GSC property Web clicks **4,615→5,098 (+10.47%)**, impressions **108,511→142,179 (+31.03%)**, displayed CTR 4.3%→3.6%, average position 8.5→9.2, over the GSC windows above. The recent 14-day total averages 2,549 clicks/week arithmetically; this is not a separately measured seven-day result. The canonical 23,500/week target and baseline remain unchanged; no 10× claim.

Selected page rows (page aggregation is not property aggregation): EN Detector 1,361→1,336 clicks; JA Detector 542→807; ES Detector 195→294; EN Guide 692→751; EN Advisor 381→248. EN Advisor impressions fell 5,595→4,361. Thus the direct Advisor search contraction is independently observable, while JA/ES free-tool reach grows. Do not assign a particular query to any payment, infer one release's causal lift, or call impressions market volume.

#### Merchant — early visibility, no sustained organic acquisition yet

**VisuTry merchant-customer acquisition**, /business paths, GA4 all-channel landing sessions **18→10**. Prior sources: 11 Direct, 4 ChatGPT, 3 explicitly qa-release/manual. Recent: **9 Direct + 1 ChatGPT**, with no returned Google-organic landing row. Nine recent Direct sessions show 0s average engagement; the ChatGPT platform-page session shows 92s and two key events, not a verified lead. Legacy /en/store and /ru/store marketing roots add two recent Direct sessions and are separate from shopper Store URLs.

GSC /business-filtered Web **0→0 clicks**, **119→283 impressions (+137.82%)**, average position **23.7→19.5**. UI warns filtered totals/rows may be incomplete. The software-selection resource accounts for 16→121 impressions; main Business 58→75; frame-photography resource 18→50. Returned query examples include small counts for virtual try on software, best virtual try on glasses software and eyewear plugin; the largest visible query is the off-target-looking visu commerce (75 impressions). These are early visibility signals, not validated keyword market volume or qualified leads.

**Merchant shopper surfaces**, separated from selling VisuTry to merchants:
- Store-slug landing rows: **4→28 sessions**, after removing /business/store and bare /store marketing roots from the /store search result.
- Campaign /c/ landing report: **27→80 sessions**. Recent rows are Direct and nearly all show 0s; the report includes demo/reference paths and locale variants. This is not proof of new commercial merchants or shopper demand, and not proof all traffic is bot/internal.
- /discover report: **5→14 sessions**, including directory roots and Canary frame pages; all shown sources Direct. Do not combine users across these reports into a deduplicated shopper total.

Read-only production checks on Dec13 found /business/store and both Canary Store/Campaign return 200 with self-canonical/index,follow; robots does not block Google search. Dynamic sitemap still contains only **8 Canary URLs (1 Store, 1 Campaign, 6 frame details)**, not a scaled merchant catalogue. The public Canary Store and Campaign still say Try-On is unavailable because the plan period ended; this limitation was already recorded in #553, not a new regression. No entitlement was restored. Passive pageviews do not necessarily create MerchantSession; database session absence must not be treated as no visitors.

**Decision: MODIFY Merchant acquisition; repeatable demand remains INCONCLUSIVE.** There is now fresh evidence of visibility expansion, but zero observed Google clicks and tiny, mostly Direct landing traffic do not support SCALE. Concentrate on the existing software-selection owner (121 recent impressions), a usable authorized demonstration and a small attributable distribution test; do not bulk-create more pages. First acquisition checkpoint is real relevant nonbrand clicks/external landing traffic beyond QA, followed separately by merchant inquiries/activation. The current expired Canary cannot be used to reject Try-On demand. No external message, publication, plan extension or product change was performed.

**Reproduction / source links:** [GA4 traffic comparison](https://analytics.google.com/analytics/web/#/a310444897p508789390/reports/explorer?params=_u.comparisonOption%3DlastPeriodMdw%26_u.date00%3D20261129%26_u.date01%3D20261212&r=lifecycle-traffic-acquisition-v2); [GA4 events](https://analytics.google.com/analytics/web/#/a310444897p508789390/reports/explorer?params=_u.comparisonOption%3DlastPeriodMdw%26_u.date00%3D20261129%26_u.date01%3D20261212&r=top-events); [production completed orders](https://www.visutry.com/admin/orders?status=COMPLETED); [GSC current comparison](https://search.google.com/search-console/performance/search-analytics?resource_id=https%3A%2F%2Fwww.visutry.com%2F&start_date=20261127&end_date=20261210&compare_start_date=20261113&compare_end_date=20261126&breakdown=page); [GSC merchant comparison](https://search.google.com/search-console/performance/search-analytics?resource_id=https%3A%2F%2Fwww.visutry.com%2F&start_date=20261127&end_date=20261210&compare_start_date=20261113&compare_end_date=20261126&breakdown=page&page=*%2Fbusiness); [dynamic sitemap](https://www.visutry.com/sitemaps/dynamic.xml); [Canary Store](https://www.visutry.com/en/store/visutry-demo); [Canary Campaign](https://www.visutry.com/en/c/visutry-demo/everyday-fit). Report and admin tabs preserved for the owner. This appendix contains aggregate evidence only, with no customer identity, image, order/payment secret or raw credential.


### 2026-12-15 — Size-marking acquisition pilot on shipped capability; archived search growth arithmetic

**Evidence source and measurement boundary.** Read the current canonical Organic acquisition aperture, both November 21 evidence JSON files and the December 13 appendix (commit [88e649a](https://github.com/franksunye/VisuTry/commit/88e649a55d0d13dabe454ab2116a5e97374925a3)). The latter is an authenticated UI read archived by the project, not a new direct GSC pull in this turn: Web property Nov13–26 vs Nov27–Dec10 = 4,615→5,098 clicks (+10.47%), 108,511→142,179 impressions (+31.03%); exact 28-day total of those disjoint windows is 9,713 clicks / 250,690 impressions, not a newer rolling window. No independently measured 7-day split or verified API dataState. Recent equivalent 2,549 clicks/week is 1.085× fixed 2,350 baseline, not a weekly observation. At 71,089.5 observed impressions/week equivalent, 4,700 clicks would require 6.61% CTR if exposure held; even a hypothetical 10% CTR yields ~7,109 clicks/week. The 23,500 target at that hypothetical CTR would need 235,000 impressions/week (~3.31× recent exposure). These are scenarios, not forecasts or market demand. JA/ES Detector page rows gained 265 and 99 clicks respectively (542→807, 195→294), while EN Detector 1,361→1,336 and EN Advisor 381→248; avoid equating page aggregation with property aggregation. This supports retaining the already-scoped [#560](https://github.com/franksunye/VisuTry/issues/560) rather than rolling back EN or copying content across languages.

**New market/product finding — a second search task without a new tool.** On Dec15, the normal public extract of the [existing EN frame-width guide](https://www.visutry.com/en/glasses-guide/how-wide-should-glasses-be-for-my-face) displays the shipped client-only comparator (two lens/bridge/temple triplets, Compare markings action), explains the 2×52+18 example and explicitly distinguishes lens-and-bridge span from outer width. [#530](https://github.com/franksunye/VisuTry/pull/530) was independently confirmed merged Nov16 07:06 UTC, and the [BYO page](https://www.visutry.com/en/try-glasses-on-photo) links to this exact guide. HTML extract confirms presence, not browser interaction QA. [Shape of My Face](https://shapeofmyface.com/glasses-size-calculator) explicitly targets comparing a new frame with a known pair without a selfie; [LessLens](https://lesslens.com/glasses-size) and [FitMyFrames](https://fitmyframes.com/) offer camera-size tools (FitMyFrames page dated Dec6). They demonstrate distinct competing formats and a counterexample to uniqueness, not Google rank, search volume or verified physical accuracy. The no-photo measurement comparison is a distinct search job from identifying face shape or visually trying on a product, and already has a real VisuTry capability. Historical exact width owner baseline Oct17–Nov13 is only 1 click/21 impressions (#529); no claim that this is current or that the comparator has improved acquisition.

**Decision — one small candidate under existing #529 (not a new execution queue).** Keep the current EN width guide as owner of “compare glasses sizes / glasses size numbers / frame size calculator” when intent is interpreting and comparing printed markings. Candidate: add a concise first-screen cue/link to the existing comparator (“Compare the size numbers on two pairs of glasses”), make the existing answer and sample easy to find, and test a descriptive title/snippet only if query-owner data shows this intent is not already served. Do not market calibrated face/PD measurement, full outer-width calculation, individualized free Advisor or a new URL; no new AI calls, server or image production. Estimated scope is one small copy/navigation change plus regression QA (proposal, not scheduled effort). The existing guide already explains sizing and includes a tool; do not rebuild it. Before implementation get current finalized 28-day page/query baseline and URL Inspection; check related fit guide/FAQ and BYO owners for intent displacement. Suggested provisional pilot hurdle: >=10 incremental relevant nonbrand clicks per 28 days across the size/fit cluster versus its fresh baseline, plus new relevant query breadth and no loss of incumbent owner clicks; a deliberately small evidence threshold, not a 10× forecast. Evaluate two usable post-recrawl windows, MODIFY if no meaningful net gain, INCONCLUSIVE if thin/uncrawled, STOP if overlap without net gains or misrepresented accuracy. Retain existing #560's scoped camera/photo pilot, with its >=15% directional camera-query target; current main JA config blob 0c521a98ec4fc8c86ca47dbb46933ffcf5e86b51 still lacks takeSelfie/chooseFromPhotos. No true device capture test performed. No additional localization rollout or production release authorized by this evidence. E1 BYO public page truthfully distinguishes user-supplied image from inventory; E2 Guide/Advisor remain separate paid-product boundary; E3 size pilot above; E4 private share expansion remains #531-gated; E5 prepared citation drafts remain unsent. No conversion, order, cost or accounting gate for Google acquisition.

**Release / data access.** Reconfirmed #548/#520/#549 merged Nov21 10:46 UTC and #551 merged 12:00:41 UTC (22fbafce61a0ca232617cb24e49824314c02a3dd); [Cloudflare 44902244923](https://github.com/franksunye/VisuTry/actions/runs/44902244923) release job and all returned steps succeeded. Vercel www production was READY at 3a1178d2923d54a200c619f2c3e0b3b0aaf273fb at this read. Current public BYO extract shows revised two-image guidance and correct boundaries; JA Detector and ES diamond guide fetches failed in this environment, not evidence of HTTP failure or deindexing. Prior release archive establishes twelve accepted pages/seven cache URLs, eight EN indexed/self-canonical before edits and three PREPARED_UNSENT citations; no new complete all-page/asset live or Google recrawl verification. Fresh Windsor finalized daily request Nov16–Dec14 again refused real data because two connected accounts exceed free allowance; originating browser unavailable here. Thus recent exact 7d×2, newer rolling 28d, page/query/country/device, Images, nonbrand breadth and post-release recrawl remain UNAVAILABLE in this run; #551 / JA-ES / Images effects INCONCLUSIVE. Do not repeat old Axiom check or treat access gaps as zero. Keep direct read-only GSC path as recommended; no credential/connection changes. Dynamic execution managed only in [Project #3](https://github.com/users/franksunye/projects/3), #532/#560/#529. Overall MODIFY resource allocation, acquisition effects INCONCLUSIVE, 10× not validated. No production code changed, no external messages sent.


### 2026-12-18 — First post-release Google recrawl evidence; 10K search milestone

**New first-party evidence.** Google Search Console Team email received Dec18 02:21 UTC reports the 10K Google search clicks/28-day milestone dated Dec16 ([notification](https://mail.google.com/mail/u/?authuser=franksunye%40gmail.com#all/1a286f49598a52fc)). It is a milestone, not an exact finalized Web property/day export or a new seven-day total; its search-type scope is not verified. Do not divide by four as a measured week or use it to attribute #551 lift. Last archived detailed GSC UI comparison remains Nov13–26 vs Nov27–Dec10 (4,615→5,098 Web clicks; 9,713 combined), as documented Dec15. Baseline 2,350 and goals 4,700→11,750→23,500 per finalized Web week unchanged.

**Breakthrough: URL Inspection works independently of the blocked performance pull.** Authenticated Windsor URL Inspection Dec18, exact URL-prefix property https://www.visutry.com/, returned PASS / Submitted and indexed / successful fetch / robots allowed / exact self-selected canonical on all eight EN #551 owners. Last crawl in UTC (release Nov21 12:07:32 UTC):
| Owner | Last crawl UTC | After release |
| --- | --- | --- |
| /en/style/round-face | 2026-11-20 01:41:02 | No |
| /en/sunglasses-for/round-face | 2026-10-25 09:36:11 | No |
| /en/glasses-for-face-shape | 2026-12-16 17:42:15 | Yes |
| /en/style/oval-face | 2026-12-14 04:56:01 | Yes |
| /en/style/diamond-face | 2026-12-14 15:48:48 | Yes |
| /en/try-glasses-on-photo | 2026-12-11 15:43:34 | Yes |
| /en/glasses-guide/should-glasses-cover-your-eyebrows | 2026-11-30 12:39:56 | Yes |
| /en/what-is-my-face-shape | 2026-12-12 09:57:40 | Yes |

Inspection links: [round](https://search.google.com/search-console/inspect?resource_id=https://www.visutry.com/&id=3ngmZ7KofYsehw1puy1xeA), [sunglasses round](https://search.google.com/search-console/inspect?resource_id=https://www.visutry.com/&id=lDrmSrowY6o6KJmTuJYwHg), [hub](https://search.google.com/search-console/inspect?resource_id=https://www.visutry.com/&id=u31C5oBhs7w3Xkthpm9Bjw), [oval](https://search.google.com/search-console/inspect?resource_id=https://www.visutry.com/&id=DAjnA-F20Yqt9a9BittXVA), [diamond](https://search.google.com/search-console/inspect?resource_id=https://www.visutry.com/&id=bXDKtw9VVzI79pF4cL5tOg), [BYO](https://search.google.com/search-console/inspect?resource_id=https://www.visutry.com/&id=Dg0prlSbcWnPdLx02DV1kg), [eyebrows](https://search.google.com/search-console/inspect?resource_id=https://www.visutry.com/&id=OpEbpFsmj5R-g9DXzBKWqQ), [manual face shape](https://search.google.com/search-console/inspect?resource_id=https://www.visutry.com/&id=-jXvbxxCs6HBJRUnxkbUNQ). This is last observed crawl, not first crawl or proof of parsed changed content/rank improvement. Conservative full-day post-crawl comparisons start the next UTC calendar day (GSC Pacific reporting dates must be aligned conservatively). Six of eight have post-release crawl evidence; only eyebrows has enough elapsed time for two full weeks by Dec18, subject to finalized data. Do not reset crawl observation or modify content on the basis of recrawl alone.

Additional samples also PASS/self canonical: JA Detector Dec16 17:54:20Z; JA ordinary round Dec13 15:24:32Z; JA sunglasses round Dec2 15:16:30Z; ES ordinary diamond Dec11 01:09:52Z; ES sunglasses diamond Nov1 04:46:33Z (pre-release); EN width guide Dec4 12:01:37Z (after #530). Sample is not a census of all JA/ES owners. Sitemap list returned root sitemap.xml last downloaded Dec10 19:16:20Z, pending false, 0 errors/0 warnings; not proof of individual image indexing or image clicks. Three citation drafts remain PREPARED_UNSENT per repository evidence.

**Release/public checks:** #548/#520/#549 merged Nov21 10:46 UTC, #551 Nov21 12:00:41 UTC, Cloudflare [44902244923](https://github.com/franksunye/VisuTry/actions/runs/44902244923) successful including seven-URL purge and origin smoke. Current Vercel www alias points to READY main f2c0f8c30d738051989587762633a00185c31595 ([deployment](https://vercel.com/sunye/visutry/F7RzJR4pVx7NMeVKCD8wbr5WudRP)). Normal public web extracts for seven EN owners (all except eyebrows) show substantive guide content; BYO and width guide extracts include exact-frame guidance and existing comparator. Extracts may be cached and do not replace direct all-page/asset HTTP or device QA. Eyebrows, JA Detector, ES diamond and root sitemap public extraction failed here; not HTTP failure or deindexing evidence. #558 still open/unmerged, outside this acquisition pilot.

**Performance access:** Fresh finalized Web/Image daily request Nov19–Dec17 refused by Windsor because GA4+GSC exceeds Free one-account allowance; originating browser context unavailable. Recent comparable 7d×2, newer 28d, finalized date, query/page/country/device and Image clicks UNAVAILABLE. Inspection success does not mean performance access recovered. Keep read-only GSC path or restore authorized reporting access; do not disconnect GA4 or incur charges automatically. No need to recheck expired one-time Axiom item or ledger.

**Decision:** MODIFY resource allocation, specific #551/JA-ES/Image click effects remain INCONCLUSIVE. (1) Prioritize recovering Search Analytics performance reads and compare crawled owners after two usable complete windows before changing them. For two uncrawled EN round owners, audit existing incoming links/last-modified/sitemap consistency first; no duplicate pages or automated indexing submission. (2) Maintain #560 scoped JA photo/camera pilot, not expansion into a hairstyle product or live scanner. Fresh competitive counterexample [kaogata](https://kaogata.com/) already offers camera or local photo, browser-only free no-login processing; [Perfect Corp](https://yce.perfectcorp.com/ja/face-shape-detector) also answers camera intent with still-photo upload. Thus privacy alone is not unique and camera keywords need not imply live scanning. Current #529 size comparator is indexed and already shipped; [Zenni size guide](https://www.zennioptical.com/help/frames-fitting/size-tools-measurements) uses same three markings to filter inventory, a retailer task VisuTry does not provide. Retain no-photo comparison as a separate bounded intent but defer copy expansion until fresh query baseline. No new scope, production code, indexing request, credentials, subscription or external message changed. No 10× proof.

### 2026-12-22 — Japanese camera pilot shipped; post-release crawl evidence and targeted next action

**New delivery evidence, not new clicks.** [#585](https://github.com/franksunye/VisuTry/pull/585) merged Dec19 10:06:56 UTC (f6fecb8f2dd6ca59f2ae5ebb93c1a4860dec53d2); PR head [Quality Gate](https://github.com/franksunye/VisuTry/actions/runs/50473737072) succeeded. The immediate merge-SHA push Quality Gate and Production Smoke were cancelled, not passes; [#560 release comment](https://github.com/franksunye/VisuTry/issues/560#issuecomment-7865246533) records subsequent main five checks passed, production deployment 9f68064 at Dec19 10:15:13 UTC and www JA page 200 with camera and explanatory copy. Independently verified current www Vercel alias resolves to READY production deployment [dpl_2BUwNTwAgR7FRZjvFkMXbtdEbJZC](https://vercel.com/sunye/visutry/dpl_2BUwNTwAgR7FRZjvFkMXbtdEbJZC) at e1bfc7e5f9421e5a3417a080746db9b10df90175, and exact deployed Git ref config contains JA takeSelfie and chooseFromPhotos fields ([source](https://github.com/franksunye/VisuTry/blob/e1bfc7e5f9421e5a3417a080746db9b10df90175/src/config/face-shape-detector-ui-locales.ts)). Prior PR reports 20 unit tests and isolated Chromium 390/430/1440; native iOS/Android picker/permission/cancel remain unverified; HEIC rejection/fallback reported, not native HEIC support. Fresh public extraction of JA URL failed and local DNS unavailable, so not a new live browser verification. Authenticated Inspection returned PASS/indexed/self-canonical, latest crawl Dec21 20:53:23 UTC, after the Dec19 production release. This is crawl evidence, not proof Google parsed the revised mobile UI or ranking increased.

**Inspection deltas, Dec22 UTC.** All eight #551 EN URLs still PASS, indexed/self-canonical with robots allowed and fetch successful; six of eight have post-Nov21 release crawl evidence. Compared with Dec18, observed latest crawl advanced for diamond (Dec14→Dec22 12:40:39Z), BYO (Dec11→Dec22 00:35:49Z), eyebrows (Nov30→Dec12 05:42:28Z). Still pre-release: [ordinary round](https://search.google.com/search-console/inspect?resource_id=https://www.visutry.com/&id=cqEC787lSzdvDl1UMOmLdg&utm_medium=link&utm_source=api) Nov20 01:41:02Z; [round sunglasses](https://search.google.com/search-console/inspect?resource_id=https://www.visutry.com/&id=IJDuMY5mja16QBrFpl4PSg&utm_medium=link&utm_source=api) Oct25 09:36:11Z. Do not restart the observation clock on every subsequent crawl. JA round sunglasses advanced to Dec22 12:33:58Z, JA ordinary round unchanged Dec13; ES ordinary diamond unchanged Dec11, ES diamond sunglasses pre-release Nov1. All five sampled JA/ES pages PASS/self-canonical; not a full census of 28 native owners. Root sitemap last downloaded Dec21 00:05:46Z, 0 errors/warnings, not evidence of image indexing. No newer milestone email than Dec16 10K. Image clicks remain unavailable.

**Release and public counterexamples.** Reconfirmed #548/#520/#549/#551 merged and [#551 Cloudflare release](https://github.com/franksunye/VisuTry/actions/runs/44902244923) job successful including exact seven-URL purge/origin smoke. Public extracts of the [EN glasses hub](https://www.visutry.com/en/glasses-for-face-shape), [sunglasses hub](https://www.visutry.com/en/sunglasses-for-face-shape) and [round sunglasses owner](https://www.visutry.com/en/sunglasses-for/round-face) show direct navigation to each round owner (extracts can be cached; not fresh raw HTTP proof). Thus do not presume an orphan page or add duplicate round pages solely because Google has not recrawled; verify live anchor/lastmod consistency first. [BYO page](https://www.visutry.com/en/try-glasses-on-photo) continues to show permitted portrait plus exact frame image/screenshot workflow and no inventory/fit guarantee; [AnyTry](https://anytry.app/en/glasses-try-on) and [Aurcue](https://www.aurcue.com/virtual-glasses-try-on) offer competing user-supplied image flows, and [Mirra](https://mirra.logicaleap.com/contact) advertises product-link or image and device-local preview (marketing claims, not validated performance). This is evidence of distinct competing search formats, not rank or volume or a reason to copy link scraping/free claims. [kaogata](https://kaogata.com/) still offers camera/photo/browser-only diagnosis, confirming camera control itself is not unique. No new brand catalog, URL, content batch, indexing request or outbound message; prepared editor drafts remain unsent.

**Data and decision.** Fresh Windsor finalized daily Web/Image query Nov23–Dec21 returned plan-blocked (GA4+GSC two accounts vs Free one); browser connector lacked originating context; no new 7d×2/28d, page/query/country/device or Images rows or finalized date. Latest archived detailed comparison remains through Dec10; do not substitute milestone or GA4. Overall MODIFY resource allocation, specific #551/JA-ES/Image effects and #585 incremental acquisition INCONCLUSIVE. (1) #560: stop duplicate implementation of camera labels, complete only native-device QA when available, and compare camera/photo query-family clicks plus total relevant JA Detector clicks using two complete 14-day windows after observed crawl, conservatively Dec22–Jan4 and Jan5–18 Pacific reporting dates, once finalized. +15% directional target, not forecast. (2) Restore authorized Search Analytics access; diagnose two stale round owners' current sitemap and internal-link evidence before any further content revision, and protect already proven owners. Do not disconnect GA4 or change billing/credentials automatically. No new production feature or public outreach authorized or performed in this research turn; no 10× claim. Canonical GTM and goals unchanged.
