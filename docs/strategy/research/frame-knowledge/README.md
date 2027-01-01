# VisuTry 镜框知识库 · 1.2

**Status:** Living supporting reference  
**Owner:** Product / Catalog research  
**Last reviewed:** 2027-01-01  
**Scope:** 32 款内置正视参考图的外观词典、可复核标注及维护方法。仅供研究。  

本库帮助回答“保留哪些特征，换一副后还会改变什么”。品牌、真实尺寸、材质、装配、光学性能、舒适度和在售状态均未核实。产品行为以[产品规格](../../../product/specs/style-explorer-frame-catalog.md)和实际配置为准。这里的标注不会修改展示名称、线上排序或试戴生成。

| 使用目的 | 入口 |
| --- | --- |
| 看原图，比较候选与限制 | 本页逐款索引，点击编号回到标注时的图片 |
| 维护概念和取值 | [词典 dictionary.json](dictionary.json)，含定义、单选或多选、外部映射和实物字段边界 |
| 维护当前逐款标注 | [frames.json](frames.json)，按 preset_id 和图片对象定位每一版 |
| 查看一致率、18 款的逐项处理及变更 | [2027-01-01 复核报告](review-2027-01-01.md) |
| 复算三位 Agent 的观察和原始取点 | [原始复核记录](evidence-2027-01-01.json)，历史证据只追加新版本，不覆盖 |

## 怎么使用一条记录

- **先选对象。** B 为基础预设，S 为 Style Explorer。编号只供阅读。用原配置的 preset_id 加 Git 图片对象标识区分同名不同图，同图也不代表同一 SKU。
- **再看字段。** 每款的 values 给出本轮参考判断，grade 逐项标记一致、暂定、边界或不适用。split 列出全部二比一字段，range_test 保留压力测试可能出现的其他档位。多选不分先后。
- **最后做取舍。** 一致指三方同判且通过适用的取点检查，只用于描述这张图片。暂定指多数票。边界指线宽或框高稍有变化就可能跨档，优先于暂定。暂定和边界都不能作硬筛选或自动训练标签。不适用为 null，不能填 0。
- 旧款名只作检索别名。B01 的配置名为 Round，三位复核者观察到略扁的椭圆。B03 的配置名为 Rectangle，三位中两位归为梯形。保留 Rectangle 作为入口，也允许检索下收轮廓，不能据此排除矩形需求。
- **看得见的差异优先。** B13 与 B14 都是柔方，视觉重点分别在上沿和下沿。S07 有透明围带，S15 未见围带。S13 是连片外观，S14 为平顶双眼分区。S14 的桥部连续并不表示两眼共用一片镜片。

## 逐款索引

展示的是检索摘要。末列列出暂定和边界的全部字段，可能包括未展示的特征。单项有疑问不必否定同款其余标注。旧版观察值在本轮证据中留存。对照栏链接到另一张参考图，比较理由见 frames.json 的 R01。

### 基础预设

| 原图 | 预设名 | 主轮廓 | 风格线索 | 重点 | 对照图 | 暂定或边界 |
| --- | --- | --- | --- | --- | --- | --- |
| [B01](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/round-classic.jpg) | Round | 椭圆 | 椭圆 | 均衡 | [B15](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/large-round-classic.jpg) | V02, V03, V06, V08 |
| [B02](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/aviator-classic.jpg) | Aviator | 水滴 | 飞行员 | 均衡 | [B08](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/oval-classic.jpg) | V06 |
| [B03](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/rectangle-classic.jpg) | Rectangle | 梯形 | 梯形经典 | 均衡 | [B11](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/narrow-rectangle-classic.jpg) | V01, V04, V06, V08 |
| [B04](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/browline-classic.jpg) | Browline | 柔方 | 方框、眉线 | 上沿 | [B13](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/top-accent-classic.jpg) | — |
| [B05](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/wayfarer-classic.jpg) | Wayfarer | 梯形 | 梯形经典 | 均衡 | [B12](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/square-classic.jpg) | V04, V05, V06 |
| [B06](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/geometric-classic.jpg) | Geometric | 多边形 | 几何 | 均衡 | [B08](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/oval-classic.jpg) | V03, V06 |
| [B07](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/cat-eye-classic.jpg) | Cat-Eye | 上扬形 | 猫眼 | 上沿 | [B13](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/top-accent-classic.jpg) | — |
| [B08](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/oval-classic.jpg) | Oval | 椭圆 | 椭圆 | 均衡 | [B06](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/geometric-classic.jpg) | V06 |
| [B09](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/rimless-light.jpg) | Light Rimless | 柔方 | 方框、无框感 | 弱轮廓 | [B03](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/rectangle-classic.jpg) | — |
| [B10](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/oversized-classic.jpg) | Oversized | 柔方 | 方框 | 上沿 | [B16](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/oversized-square-classic.jpg) | V05, V06 |
| [B11](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/narrow-rectangle-classic.jpg) | Narrow Rectangle | 矩形 | 矩形 | 均衡 | [B03](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/rectangle-classic.jpg) | V04, V05, V06 |
| [B12](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/square-classic.jpg) | Square | 梯形 | 梯形经典 | 上沿 | [B05](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/wayfarer-classic.jpg) | V06, V08 |
| [B13](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/top-accent-classic.jpg) | Top-Accent | 柔方 | 方框、眉线 | 上沿 | [B14](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/bottom-weighted-classic.jpg) | — |
| [B14](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/bottom-weighted-classic.jpg) | Bottom-Weighted | 柔方 | 方框 | 下沿 | [B13](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/top-accent-classic.jpg) | V05, V10 |
| [B15](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/large-round-classic.jpg) | Large Round | 近圆 | 圆框 | 均衡 | [B01](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/round-classic.jpg) | V04, V06 |
| [B16](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/oversized-square-classic.jpg) | Oversized Square | 方形 | 方框 | 上沿 | [B10](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/oversized-classic.jpg) | V05, V06 |

### Style Explorer

| 原图 | 预设名 | 主轮廓 | 风格线索 | 重点 | 对照图 | 暂定或边界 |
| --- | --- | --- | --- | --- | --- | --- |
| [S01](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/style-explorer/sun-wayfarer-black.jpg) | Classic Black Wayfarer | 梯形 | 梯形经典 | 均衡 | [B05](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/wayfarer-classic.jpg) | V01, V05, V06, V08 |
| [S02](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/style-explorer/sun-aviator-gold.jpg) | Gold Aviator | 水滴 | 飞行员 | 均衡 | [B02](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/aviator-classic.jpg) | V06 |
| [S03](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/style-explorer/sun-cat-eye-black.jpg) | Black Cat-Eye | 上扬形 | 猫眼 | 上沿 | [B07](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/cat-eye-classic.jpg) | V03, V05, V06 |
| [S04](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/style-explorer/sun-oversized-gradient.jpg) | Oversized Gradient | 方形 | 方框 | 均衡 | [B10](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/oversized-classic.jpg) | V02, V06, V10 |
| [S05](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/style-explorer/sun-narrow-rectangle-black.jpg) | Narrow Rectangle | 矩形 | 矩形 | 均衡 | [B11](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/narrow-rectangle-classic.jpg) | V05 |
| [S06](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/style-explorer/sun-round-tortoise.jpg) | Tortoise Round | 近圆 | 圆框 | 均衡 | [B15](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/large-round-classic.jpg) | V04, V05, V06, V10 |
| [S07](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/style-explorer/optical-transparent-geometric.jpg) | Transparent Geometric | 多边形 | 几何 | 均衡 | [S15](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/style-explorer/optical-rimless-geometric.jpg) | V03, V04, V05 |
| [S08](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/style-explorer/optical-statement-color.jpg) | Statement Color | 梯形 | 几何、梯形经典 | 上沿 | [B12](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/square-classic.jpg) | V01, V03, V05, V08 |
| [S09](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/style-explorer/optical-warm-tortoise.jpg) | Warm Tortoise Acetate | 柔方 | 方框 | 均衡 | [S11](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/style-explorer/optical-clear-soft-square.jpg) | V04, V05, V08, V10 |
| [S10](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/style-explorer/optical-thin-gold-oval.jpg) | Thin Gold Metal Oval | 椭圆 | 椭圆 | 均衡 | [B08](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/oval-classic.jpg) | V06 |
| [S11](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/style-explorer/optical-clear-soft-square.jpg) | Clear Soft Square | 柔方 | 方框 | 均衡 | [S07](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/style-explorer/optical-transparent-geometric.jpg) | V04, V05, V06 |
| [S12](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/style-explorer/optical-slim-browline.jpg) | Slim Browline | 柔方 | 方框、眉线 | 上沿 | [B13](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/top-accent-classic.jpg) | V03, V04 |
| [S13](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/style-explorer/sun-shield-wraparound-black.jpg) | Black Shield Wraparound | 连片 | 盾式 | — | [S14](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/style-explorer/sun-curved-flat-top-black.jpg) | — |
| [S14](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/style-explorer/sun-curved-flat-top-black.jpg) | Curved Flat-Top Black | 梯形 | 平顶、梯形经典 | 上沿 | [S01](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/style-explorer/sun-wayfarer-black.jpg) | — |
| [S15](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/style-explorer/optical-rimless-geometric.jpg) | Rimless Geometric | 多边形 | 几何、无框感 | 弱轮廓 | [S07](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/style-explorer/optical-transparent-geometric.jpg) | V03 |
| [S16](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/style-explorer/optical-slim-black-oval.jpg) | Slim Black Oval | 椭圆 | 椭圆 | 均衡 | [B08](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/public/assets/glasses-presets/oval-classic.jpg) | V03, V04, V05, V06 |

## 字段速查

| ID | 字段 | 当前允许值 | 例子 |
| --- | --- | --- | --- |
| V01 | 主轮廓 | 近圆、椭圆、矩形、方形、柔方、梯形、水滴、多边形、上扬形 | B01 横向略宽按椭圆记录。B15 近圆。 |
| V02 | 边角走势 | 圆弧、柔角、切角、下收、外角上扬、下缘外垂、近直侧 | S08 的斜切与下收可以同时存在。 |
| V03 | 相对框高 | 浅、常规、深 | B11 浅，B04 常规，B10 深。 |
| V04 | 上沿线宽 | 细、中、粗 | B06 细，B01 中，B13 粗。 |
| V05 | 下沿线宽 | 细、中、粗 | B09 与 S15 不填零。 |
| V06 | 视觉重点 | 上沿、下沿、均衡、弱轮廓 | B13 上沿，B14 下沿，B09 弱轮廓。 |
| V07 | 桥部外观 | 单桥、双桥、连续一体 | B02 双桥，S14 横贯连续。 |
| V08 | 风格线索 | 圆框、飞行员、矩形、眉线、梯形经典、几何、猫眼、椭圆、无框感、方框、盾式、平顶 | S12 同时有方框与眉线。 |
| V09 | 前部布局 | 双眼分区、连片外观 | S13 连片，S14 双眼分区。 |
| V10 | 前框色调 | 黑灰、金色、银灰、棕琥珀、酒红、无色 | S12 有黑灰及金色。 |
| V11 | 框面表现 | 素面、斑纹、清透 | S07 清透，S06 斑纹。 |
| V12 | 镜片明暗 | 近无色、均匀有色、上深下浅 | S03 上深下浅，S05 均匀有色。 |
| V13 | 横贯平顶 | 是、否 | S14 是，S13 否。 |
| V14 | 独立围边 | 可见围带、未见围带、局部可见 | S07 可见围带，S15 未见围带。 |

## 标注规范

1. 登记参考图的来源、图片版本、像素、拍摄角度、使用权限和可见范围。遮挡、斜拍或照片不足时，应标为看不清。缺少合适概念时记为缺词并附原话，不能靠默认值补全。两种情况都保留 null 和原因，区别于不适用。
2. 首轮只发编号图和不带答案的规则，隐藏预设名、营销词、模型提示和历史答案。每人独立记录取点及理由，提交后锁定。请勿用提示词验证图片本身。
3. 先判前部布局 V09 与围带 V14，再看单眼轮廓与桥部。连片跳过 V01–V06。未见围带跳过 V04、V05。边界清楚时可从镜片轮廓读 V03，透明带只说明可见宽度，不表示深色存在感。V07 连续一体描述桥部连续，V09 另判左右眼外缘能否单独描出。
4. 以画面左侧单眼的正视外轮廓估读原图宽、高，排除桩头、铰链、镜腿和桥。沿中央区域识别镜圈内外边界，避开镜腿、眩光和阴影。保留原图像素读数与取法。不可把有色镜片算进边线。
5. 对原始值计算后再显示小数。框高比低于 0.58 为浅，达到 0.84 为深，其余常规。线宽占单眼外宽低于 3% 为细，达到 5% 为粗，其余中。上沿至少为下沿 1.30 倍时记上沿，反向同理，其余均衡。无可辨围带且边缘很淡时记弱轮廓。以上为内部约定。
6. 用字段级一致率和敏感性分别复核。修订受影响的条目、旧值和裁定理由。不以“标了多少”代替“是否稳定”。没有独立复标的新款保留未复核状态，不继承邻近款结论。
7. 一条对照关系必须说明共同点、所改特征和附带变化。可选的真实商品仍需商家变体和有效供应证据。购买积分、试戴生成或未选中都不是购买或拒绝某副眼镜的证据。

## 维护和扩展

| 变化 | 应更新的内容 | 复核要点 |
| --- | --- | --- |
| 新图、新预设 | 为每个新图片版本新增记录，沿用稳定 ID 或分配新 ID。锁定图像路径、对象标识和来源提交。 | 不重复编号，不搬运旧图结论。复核前不标一致。 |
| 新词、别名、多语言 | 先查同义词。确需新增概念时在词典记录定义、适用对象、正反例、版本。 | 翻译不改变 ID。只出现一个营销名时先作别名。不得将旧 ID 改作其他含义。 |
| 修改判定方法 | 改词典版本，保留旧定义、受影响记录、原始取点和新旧差异。 | 用未参与定义的新图独立复测。记录缺失、分歧、样本范围及分母。 |
| 新一轮复核 | 更新当前标注、新增有日期的复核报告与证据，并更新本页入口。 | 复查条目数、字段枚举、空值原因、投票数、压力测试、对照引用及链接。 |
| 未来涉及真实商品 | 在获得可靠来源后另存生产商、款色码、变体、部件、测量方法与有效期。 | 不用预设图片冒充商品档案。不同商家的 SKU、报价与库存分开。 |

**维护边界。** 触发条件为目录、原图、术语或证据变化。以 Git 历史追溯更正，原始复核批次不可因新结论而覆盖。未来若纳入正式规格，应单独审批并标明替代关系。此处没有接入应用、建立执行日程或收集用户数据。

## 参考依据

ISO 7998 用来统一部件名，ISO 8624 与 GB/T 38004 提供测量语境。SPECTARIS 的造型、包边、桥、颜色、材料与尺寸各有独立字段，不能直接用视觉观察替代。商品标识参考 GS1，词表关系参考 SKOS。以下链接为公开目录及资料，本库不构成标准符合性声明。

- [ISO 7998:2005 · 部件与多语术语](https://www.iso.org/standard/41203.html)
- [ISO 8624:2020 · 对称前框的测量系统](https://www.iso.org/standard/75385.html)
- [ISO 12870:2024 · 未装片处方镜架的要求和试验](https://www.iso.org/standard/75916.html)
- [SPECTARIS Schema 2.0 · Frames / Sunglasses](https://docs.look4optics.com/optics-formats/en/v2/templates/OverviewFeatureTemplates.html)
- [SPECTARIS · 商业目录](https://docs.look4optics.com/optics-formats/en/v2/formats/Catalog.html)
- [GS1 · 商品变体](https://support.gs1.org/support/solutions/articles/43000734071-how-many-gs1-gtins-do-i-need-for-my-products-)
- [W3C SKOS · 词表关系](https://www.w3.org/TR/skos-reference/)
- [中国 GB/T 38004-2019 · 测量系统和术语](https://std.samr.gov.cn/gb/search/gbDetailed?id=R2%2BXDoWFu1o%3D&mode=p)
- [B 组原配置](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/src/config/glasses-presets.ts#L45-L192)
- [S 组原配置](https://github.com/franksunye/VisuTry/blob/023dd84ef911102179e489236e768d05fb1a1988/src/config/style-explorer-presets.ts)
