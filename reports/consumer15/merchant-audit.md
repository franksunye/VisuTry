# #645 商家公开页面与资产审计 · #648

代码基线 e62337fade15。以下为源文件清单。未运行浏览器，未读取线上库存或客户数据。L 使用 en、id、ar、ru、de、ja、es、pt、fr，除特别标明均检查匿名入口。PC 1440×960、手机 430×932，另测 360、768 和 RTL。截图及实测字节待本地记录。

## Discover、活动和店铺

/L/discover 按 src/config/discover.ts 取六个候选。首屏直接取前三个，若全部可用，前两张均为 neutral-eyewear.jpg。精选卡重复首屏全部图片。服务端按活动图、第一张可用镜框图顺序取图，缺图有货的活动被过滤，空地址、重复及加载失败需单测。列表仅首字母，未使用 logoUrl。metadata 有九语，主要界面和意图仍为英语。建议首屏展示平台自有 1.5 示例，保留卡片次序并对重复图采用中性设计，不错配镜框。分享 OG 和 JSON-LD 保持原商家与商品来源。

下表按 pilot/*/experiences/*.json 实际配置枚举，可见性仍取决于运行态准入。路径前加 /L。图位在 /experience-heroes/，均为 1600×1000 参考案例摄影，仅配 referenceData 披露保留。neutral 来源 Unsplash，另三张来自 Pexels，依据 public/experience-heroes/SOURCES.md，不代表商家授权背书。目录图片为原 CSV 的 image_url，保留与 SKU 的绑定，未独立核实第三方素材授权，不能拿来做平台广告。

| 路径 | Discover 精选序号 | 主图 | 本地文件字节 | 配置选款数 |
|---|---|---|---:|---:|
| /c/akila/current-edit | — | editorial-eyewear.jpg | 314420 | 9 |
| /c/akila/statement-frames | 4 | statement-eyewear.jpg | 174851 | 9 |
| /store/akila | — | statement-eyewear.jpg | 174851 | 10 |
| /c/article-one/active-eyewear | 3 | urban-eyewear.jpg | 270314 | 9 |
| /c/article-one/find-your-fit | 2 | neutral-eyewear.jpg | 215175 | 9 |
| /store/article-one | — | urban-eyewear.jpg | 270314 | 10 |
| /c/ello-sunglasses/petite-fit | 1 | neutral-eyewear.jpg | 215175 | 10 |
| /store/ello-sunglasses | — | neutral-eyewear.jpg | 215175 | 10 |
| /c/ello-sunglasses/summer-sunglasses | — | statement-eyewear.jpg | 174851 | 6 |
| /c/framed-ewe/find-your-frames | 6 | urban-eyewear.jpg | 270314 | 11 |
| /store/framed-ewe | — | urban-eyewear.jpg | 270314 | 10 |
| /c/framed-ewe/sunglasses-edit | — | editorial-eyewear.jpg | 314420 | 12 |
| /c/lowercase-nyc/find-your-frame | — | urban-eyewear.jpg | 270314 | 10 |
| /store/lowercase-nyc | — | urban-eyewear.jpg | 270314 | 10 |
| /c/lowercase-nyc/sunglasses-edit | 5 | editorial-eyewear.jpg | 314420 | 10 |

/L/store/[merchantSlug] 以已发布设计为准，保留商家自定焦点、Logo、颜色和字体。无发布设计和活动共用 ExperienceDiscoveryContent，首张镜框回退目前 object-cover 有裁切风险。两类路径另有 /kiosk，保留独立共享设备行为。归档、无发布资格、无图、重复图、长名、空目录及一件和多件均待实测。/L/store 为独立营销页，StoreMarketingVisual 在图片加载失败时向访客暴露上传文件指示，应换成面向访客的回退。该页三张原 PNG 共 3969128 字节，保留真实产品语境，确认授权和现行界面后再使用。

| 使用位置 | 资源 | 本地字节 |
|---|---|---:|
| Luxe A | /assets/design/luxe.webp | 328840 |
| Modern B、VEYRA | /assets/demo/veyra-hero.webp | 391408 |
| Studio C | /assets/design/studio.webp | 201052 |
| VEYRA CSS 场景 | /assets/demo/veyra-scenes.webp | 384438 |
| /L/store | /images/store/store-hero-shopper.png | 1384125 |
| /L/store | /images/store/store-owner-dashboard.png | 1048713 |
| /L/store | /images/store/store-shopper-experience.png | 1536290 |

## 示范与详情

/en/store/visutry-demo-optical 仅合格时启用 VEYRA，其他语言走普通展示。docs/assets/local-demo/visutry-demo-catalog-v1.json 是平台自有合成目录，非卖品。下表详情为 /L/demo/frames/ 后缀，只有 en 可索引。只有前两款可使用预制试戴，须校验服务端 PREPARED_DEMO 及对应 ID。另有 /en/discover/frames/[frameId] 独立 Canary，非英文 404。/L/try/[slug] 从 glasses-prisma 独立取图，不能以示范店库存代替。

| SKU | 款式 | 详情后缀 | 产品图 | 本地字节 |
|---|---|---|---|---:|
| VT-DEMO-001 | VT Rowan | round | /assets/glasses-presets/round-classic.jpg | 85482 |
| VT-DEMO-002 | VT Lane | rectangle | /assets/glasses-presets/rectangle-classic.jpg | 81085 |
| VT-DEMO-003 | VT Vale | oval | /assets/glasses-presets/oval-classic.jpg | 69920 |
| VT-DEMO-004 | VT Arden | browline | /assets/glasses-presets/browline-classic.jpg | 81174 |
| VT-DEMO-005 | VT North | aviator | /assets/glasses-presets/aviator-classic.jpg | 79805 |
| VT-DEMO-006 | VT Sable | cat-eye | /assets/glasses-presets/cat-eye-classic.jpg | 77511 |
| VT-DEMO-007 | VT Solis | — | /assets/glasses-presets/demo-v1/vt-solis.png | 1231942 |
| VT-DEMO-008 | VT Lumen | — | /assets/glasses-presets/demo-v1/vt-lumen.png | 769013 |
| VT-DEMO-009 | VT Cove | — | /assets/glasses-presets/demo-v1/vt-cove.png | 903553 |
| VT-DEMO-010 | VT Mira | — | /assets/glasses-presets/demo-v1/vt-mira.png | 783407 |

## 隔离验证

Linux 空白 checkout 无 .env 和 .env.local，npm ci 后运行 `VISUTRY_CONTAINER_E2E_SUITE=discovery npm run test:e2e:merchant:container`。脚本使用临时 PGlite 127.0.0.1:5439/visutry_local_container_e2e，Next 127.0.0.1:3003，APP_ENV=local、NODE_ENV=test、ENABLE_MOCKS=true、TEST_MODE=true、VISUTRY_LOCAL_DEMO_PROVIDER_MODE=blocked。基础种子只有 ello-sunglasses，检查 /en/discover、/en/store/ello-sunglasses 和 /en/c/ello-sunglasses/petite-fit。测试过程中另建 visutry-demo/everyday-fit，检查实际 frameId、reference-check、private-check 与 ja/discover。完整套件另执行 npm run test:e2e:merchant:container。商家公共入口不应自动建立试戴会话。主动选款后再测试戴、比较、回商家及 source、medium、surface、campaign。

旗舰店需另用专用临时库 visutry_demo_e2e_*，VISUTRY_LOCAL_DEMO_ISOLATED_DATABASE=1 与 VISUTRY_DATABASE_IDENTITY 和本地连接完全一致，使用 scripts/seed-local-demo.ts。默认 5439 的库名不被旗舰店种子接受，不得通过改校验或使用开发库绕过。三套主题、其余四家店和旧目录需要补充独立样本。以上命令尚未执行。

