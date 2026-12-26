# 霜叶谷的初雪 · 融合剧场界面、双体量图包与状态机构建 (`1.1.0`)

**1.1.0 · `R28` WebP 换装版 + R26 全链路修复 + 轻版零楼一键导入图包**　[获取完整版和 v2 图包](../card/dist/webp_v2/README.md) · [美术清单与复现说明](../assets/运行美术/README.md)

本地最新 `R28` 成品已直接构建至 `card/dist/`（推荐轻版 PNG 零楼一键导入 `frost_pack_v2.okhp`，或直用离线完整版 PNG；`v1` 图包仅供旧卡）。仓库 `card/dist/webp_v2/` 下分卷暂对应 `8dde66d1` 快照，推送 Git 前再统一按最新成品重新切卷。

**当前候选卡（双体量交付）**　图包轻版（首选 · 零楼一键导包）[霜叶谷的初雪_图包轻版.png](../card/dist/霜叶谷的初雪_图包轻版.png)（`4.11 MiB`，手机与桌面通用） + 去语义离线图包 [frost_pack_v2.okhp](../card/dist/webp_v2/README.md)（`62.88 MiB`，供轻版零楼或怀表一键导入缓存） · 离线完整版 [霜叶谷的初雪_融合界面测试卡.png](../card/dist/webp_v2/README.md)（`88.38 MiB`，开箱直用） · 作者内部实机测试卡 [霜叶谷的初雪_作者实机测试卡.png](../card/dist/霜叶谷的初雪_作者实机测试卡.png)（`1.1.0-author-test`，`88.47 MiB`，仅限内部联调） · [发布范围与兼容清单](../项目管理/发布范围与兼容清单.md) · [多模型与预设兼容验收矩阵](../项目管理/多模型与预设兼容验收矩阵.md) · [构建校验清单](../card/dist/manifest_v04_ui.json) · [状态机架构](../state/README.md) · [开发看板](../项目管理/开发看板.md)

本目录承载《奥克赫斯症》序章角色卡「霜叶谷的初雪」的酒馆原生融合剧场前端源码（**11 模块**，新增 `okh_ui_extras.js`）、双体量打包脚本与回归套件。构建产物保留 [`card/dist/霜叶谷的初雪_A01.1.json`](../card/dist/霜叶谷的初雪_A01.1.json) 文字基线逐字节不动，另行输出离线完整版 PNG、图包轻版 PNG 与去语义加密离线图包 `frost_pack_v2.okhp`：内置 157 张透明立绘（含 103 套两界换装与妮丝霜叶谷冬装 6 情绪室外/室内自动切装）、190 张两界对白头像、怀表「本景试穿」造型切换、`D78` 全 21 幅怀表内盖、`okh_sp2:` 密封现代演出资源（含 4 件现代随身基准物）、怀表双侧资金与私人记录 `D70` 预写执行器（含零楼 `earlyNotes`↔怀表 `D70` 双向同步及多楼层顶部防弹回）、遵循 Show Don't Tell 默认前台隐藏且可按需显隐的原生 JS 折叠心声卡（`.okh-whisper-card`）与放大版高辨识暖金 `D93` 可选起笔灵感条（`<okh_sparks>`，防怀表遮挡）、怀表 `D51`/`D52`/`D63` 故事流转交互与尾声弹窗（Act 1–3 零剧透）、`D81` 沿途风景一键夹入回忆册、`D14`/`D99–D102` 历练与亲近笔记、Claude/DeepSeek/Gemini 思考块防污染、1～3 字无剧透短称谓后缀与前置神情括号对白兼容、TT 酒馆 `ChatSurface` 嵌套滚动切态与流式 `r2` 零闪回，以及 **20 模块**后台状态机（含 `sm_flow.js` 与 `sm_guard.js` 多模态附图保护）、**11 条**随卡正则、鲜活度升级并精炼预算的世界书与密封 31 条动态包。

## 酒馆导入、双体量选型与回退恢复说明

1. **标准安装（按设备任选其一）**：
   - **离线完整版**：在电脑端或内存充裕的 TT 酒馆 / 原版 SillyTavern（搭配 `Tavern Helper 4.13.x`）直接导入 [`card/dist/霜叶谷的初雪_融合界面测试卡.png`](../card/dist/webp_v2/README.md)，无需额外步骤即享全部立绘、场景与 21 幅怀表内盖。
   - **图包轻版 + `.okhp` 图包**：手机端或低内存环境可先导入仅 `4.11 MiB` 的 [`card/dist/霜叶谷的初雪_图包轻版.png`](../card/dist/霜叶谷的初雪_图包轻版.png)（自带 95 张表情头像、手绘怀表与零楼序幕，不导图包也能用柔和文字占位流畅对话）；需要完整大图时，直接在**零楼封面首页、`#0` 顶部快捷栏或右侧怀表「时间 → 离线美术图包」**一键导入随卡附带的 [`card/dist/frost_pack_v2.okhp`](../card/dist/webp_v2/README.md)，导入后自动缓存在本机 `IndexedDB`，普通相册与文件管理器不可直接预览任何单图。
2. **权限确认与强刷清缓存**：弹窗提示导入内嵌世界书「霜叶谷与旅途」、局部正则（11 条）与酒馆助手脚本（2 条）时全部确认允许；**覆盖导入新版后请重启酒馆或按 `Ctrl+R` / `F5` 强制刷新页面**清理旧脚本缓存。
3. **开局入场**：新建聊天默认打开零楼序幕标题页（可选填本局称呼与补充自设，留空则沿用酒馆人设），点击「启程」即进入三栏立绘剧场（手机端自动切换为上舞台、下正文与底部怀表抽屉）。
4. **存档兼容与失败回退**：
   - `1.1.0` 向下幂等兼容 `0.4.0-a08`、`0.5.0-b04`、`0.6.0-c04`、`0.7.0-m04`、`0.8.0-v05`、`1.0.0-v07`、`1.0.0-v09` 消息槽变量及无预存 `variables` 的纯文本历史聊天（冷启动按保存正文自动水合留影进展；详见 [发布范围与兼容清单](../项目管理/发布范围与兼容清单.md)）。
   - 如需回退旧构建，先在酒馆导出当前聊天 JSON 备份，再于新建隔离聊天中导入历史基线 [`card/dist/霜叶谷的初雪_A01.1.json`](../card/dist/霜叶谷的初雪_A01.1.json) 或上一提交版本角色卡；换卡或停用本卡脚本时，界面 DOM、样式与扩展提示词槽自动清空还原。

## 本地复现与回归测试

在仓库 `奥克赫斯症/` 目录下执行（需 Node.js 22+ 与 Python 3 + Pillow）：

```sh
node state/scripts/check_deps.cjs
node frontend/build_ui_card.cjs
node frontend/build_author_test_card.cjs
node frontend/build_preview.cjs
node frontend/build_preview.cjs --bond
node state/test_a03.cjs
node state/test_a04.cjs
node state/test_a05.cjs
node state/test_a06.cjs
node state/test_mvu.cjs
node state/test_b01.cjs
node state/test_b02.cjs
node state/test_b03.cjs
node state/test_b04.cjs
node state/test_v03.cjs
node state/test_v04.cjs
node state/test_v06.cjs
node state/test_v07.cjs
node state/test_v08.cjs
node state/test_v11.cjs
node frontend/test_v05.cjs
node frontend/test_v07.cjs
node frontend/test_v09.cjs
node frontend/test_v11.cjs
node frontend/test_wardrobe.cjs
node frontend/test_a07.cjs
node frontend/test_ui_card.cjs
node frontend/test_bond.cjs
node state/test_a08.cjs
node frontend/test_author_test_card.cjs
```

- `build_ui_card.cjs`：编码 WebP v2 全量运行美术（157 张透明立绘含 103 套两界换装与妮丝冬装 6 情绪差分 / 190 张两界头像 / 场景 / 21 幅内盖 / 怀表与零楼子集字体），编译 **11 模块**剧场脚本（含 `okh_ui_diary_runner.js` 与 `okh_ui_extras.js`）、**20 模块**状态机脚本（含 `sm_flow.js`、双界经济、私人记录 `C+B` 与全六卷 36 则密封群像事件）、密封 `W09` 31 条动态反向注入包及 **11 条**正则，输出正式双体量候选卡与 `frost_pack_v2.okhp` 至 `card/dist/` 与 `card/dist/manifest_v04_ui.json`（中间调试文件置于本地 `dist-tmp/v03_ui/`）。
- `build_author_test_card.cjs`：独立构建带左下角悬浮控制台的内部实机测试卡 `card/dist/霜叶谷的初雪_作者实机测试卡.png`（`1.1.0-author-test`，含 36 则分卷事件筛选、`D70` 队列演练与心声/灵感/回响自检按钮；仅限作者内部联调，零侵入正式双体量交付件与 `A01.1` 基线）。
- `test_wardrobe.cjs`：核验离线完整版 PNG 与图包轻版 PNG + `frost_pack_v2.okhp` 双路全部 347 项核心 WebP 资源、103 套两界换装（`r1` 38 + `r2` 65）与 24 张预留近景不入卡逐字节一致，及清除缓存恢复行为。
- `test_v11.cjs`：验证 4 条新随卡正则（心声剥原文/裁剪与 `D93` 灵感隐藏/剥离）零污染、心声默认前台隐藏（Show Don't Tell 0 节点）与怀表按需显隐切换（多段展开/跨重绘保态/零舞台污染）、高辨识放大版 `D93` 灵感胶囊预览/填草稿/撤回/开关同步与防怀表遮挡、怀表故事流转桥 Act 1–3 零泄露与 Act 4–6 交互、`items` 动态合并与断魔收起防误判、`D81` 风景夹入回忆册缩略图、`D14/D99–D102` 历练亲近笔记、零楼 `earlyNotes`↔怀表 `D70` 双向同步与多楼层顶部防弹回、以及轻版零楼封面/`#0` 顶部栏一键导入图包与完整版零冗余隐藏。
- `test_v07.cjs`：验证现代气泡头像前向兼容密封与无目录降级、`r1↔r2` 头像与动态 CSS 同步刷新/回退清理、双侧资金/专项款与私人记录 `D70` 开关零剧透隔离、500 楼长聊前端汇总性能与旧档兼容、作者控制台升级隔离及全源码/文档防剧透禁词扫描。
- `test_v09.cjs`：验证 `D70` 首启费用确认、正文生成让路、8 轮且 10 分钟硬频控、单批合写 ≤ 3 页、换版/切聊/新楼迟到回执作废、失败与无接口保素材降级、关预写仍可单页按需补写、Claude / DeepSeek / Gemini 思维链与包裹预设防污染、作者台 36 则事件与 `D70` 演练按钮、以及 TT 酒馆真机四项修复（`F1` 嵌套/祖先滚动立绘切态、`F2` `r2` 现代随身四件套密封隔离、`F3` `r2` 旅途速览个人生活费直显、`F4` 流式输出/新用户楼/换版 `r2` 立绘零闪回与 `D74` 防剧透）。
- `build_preview.cjs`：在 `dist-tmp/v03_ui/preview.html` 生成同步载入 `okh_state_script.js` 与 `okh_ui_script.js` 的跨场景多楼层仿酒馆离线预览页（覆盖霜叶谷室外冬装与石木旅店大堂/客房室内白裙常服自动切装）。
- `test_a07.cjs`：验证 `V09` 结果在末段才揭示的长回复（先读半段不提前暴露末段成片/新物品/全篇摘要、滚到底读完揭示唯一 1 张成片、反复回看零写盘零增减、切版按当前版恢复、未就绪窗口防越界读取与零调试字段泄露）。
- `test_ui_card.cjs`：执行 16 项全卡门禁校验（模块头注释、HTML5 脚本零逃逸序列、PNG `tEXt(chara)` 往返解码、`A01.1` 基线零污染、全卡零剧透词与零禁词扫描、世界书正则键、对白三合一负向前瞻、18 神情全覆盖、跨楼镜头延续、场景路由、零楼字体授权、全局气泡脚本自动避让契约、四人真源状态、`D74` 双游标聚合、`A03` 状态机稀疏投影联动与妮丝室外冬装/室内白裙/正文显式着装覆盖切装）。

## 怀表与关系核验

人物页显示发言人、好感和旅途速览，可直接跳转到旅费、行囊与约定。随身物品可展开阅读。用 `node frontend/build_preview.cjs --bond` 在已构建的工程生成 `dist-tmp/v03_ui/preview_bond.html`。分支切换按钮只用于试演。

妮丝开局 85。单方告白或单纯高分最多显示 100。双方明确回应且当前分支证据成立后，妮丝首次显示 101/100。其余三人最多显示 100，各自的恋爱剧情独立。核验按 D11、D17、D29、D74、D75、D92 执行，不改写宿主变量，不按好感切换剧情。

- 本卡提示词槽 `frostleaf_pair_fact` 请求模型按语境在回复末尾另起一行提交 `<!--结缘|同伴姓名|相恋|玩家原句|同伴原句-->`（兼容落在 `</content>` 前或 `<Memory>` 后的真机预设结构）。玩家原句取自紧邻输入（兼容景物/动作起手自然行文、零楼自设姓名、星号动作与单行多段引号），同伴台词可来自本轮、上一条回复或玩家代写的具名对白。换版、编辑或删除后按有效楼层重算。
- 可选接口为 `stat_data.bondEvents` 或 `window.__OKH_UI__.setState({bondEvents:[event]})`。事件包含 `at`（从零开始的楼号）、`swipe`（版本索引）、`source`（该楼完整原文）、`who`、`kind`（相恋）、`player` 和 `partner`（双方原句）。后续采用新楼的 Memory 角色状态，或带有效更新楼号的 `bonds.c1` 与 `bondAt.c1`。见 [53 组用例](test_bond.cjs)。
- 实机待测。模型漏标、隐晦或跨多楼回应、宿主过滤注释、旧档缺失原文均可能漏判。试演不验证模型回传率。
- 交付产物（`1.1.0` `R28`）SHA-256（登记于 [`card/dist/manifest_v04_ui.json`](../card/dist/manifest_v04_ui.json)，清单 SHA-256：`48b9663c1f15680ff45b5135536ff46311822eabc0f0b029866f4f106f1f417a`）：
  - 图包轻版 PNG（首选 · 零楼一键导包）：`77ba4c4522b23bf7070b59fc49dbdcd9a634ce229e34cdb52468d4445d4aadef`（`4.11 MiB` / `4,307,596 B` `< 4.5 MB`）
  - 去语义离线图包 `frost_pack_v2.okhp`：`9fb7ab71be44f9043afa16cc07abf3a0980ce756410f0c63e9d374bc3bd44f4c`（`62.88 MiB` / `65,930,162 B`）
  - 离线完整版 PNG：`8cb5aa144e4ecba6fd0e43a3bad6ca5682ee42a3ff96392e4c1152f5eea9eb25`（`88.38 MiB` / `92,673,022 B`）
  - 作者内部实机测试卡 PNG（已随 R28 同步重编，`1.1.0-author-test`，严禁公开发布）：`a85c11d6ca7869db398a753cb38a1da0f9b6684f46fe451d13e4faa5a8caecad`（`88.47 MiB` / `92,765,402 B`）
