# 霜叶谷的初雪 · 融合剧场界面与状态机构建 (`0.4.0-a03`)

**当前测试卡**　[霜叶谷的初雪_融合界面测试卡.png](../card/dist/霜叶谷的初雪_融合界面测试卡.png)（单文件 PNG 直出，无需解压） · [构建校验清单](../card/dist/manifest_v04_ui.json) · [A03 状态机说明](../state/README.md) · [前端融合方案](../讨论归档/前端融合/前端融合方案.md) · [开发看板](../项目管理/开发看板.md)

本目录承载《奥克赫斯症》序章角色卡「霜叶谷的初雪」的酒馆原生融合剧场前端源码、打包脚本与回归套件。构建产物保留 [`card/dist/霜叶谷的初雪_A01.1.json`](../card/dist/霜叶谷的初雪_A01.1.json) 文字基线逐字节不动，另行输出内嵌完整美术、零楼沙箱、对白正则、怀表状态栏与 `W09` 27 条北境静态世界书的单文件 PNG 角色卡。

## 酒馆导入说明

1. 在 TT 酒馆或原版 SillyTavern（搭配酒馆助手 `Tavern Helper 4.13.x`）直接导入 [`card/dist/霜叶谷的初雪_融合界面测试卡.png`](../card/dist/霜叶谷的初雪_融合界面测试卡.png)。
2. 弹窗提示导入内嵌世界书「霜叶谷与旅途」、局部正则与酒馆助手脚本时全部确认允许。
3. 新建聊天默认打开零楼序幕标题页（可选填本局称呼与补充自设，留空则沿用酒馆人设），点击「启程」即进入三栏立绘剧场（手机端自动切换为上舞台、下正文与底部怀表抽屉）。

## 本地复现与回归测试

在仓库 `奥克赫斯症/` 目录下执行（需 Node.js 22+ 与 Python 3 + Pillow）：

```sh
node state/scripts/check_deps.cjs
node state/test_a03.cjs
node frontend/build_ui_card.cjs
node frontend/build_preview.cjs
node frontend/test_ui_card.cjs
node frontend/test_bond.cjs
node frontend/build_preview.cjs --bond
```

- `build_ui_card.cjs`：编码 WebP 立绘/头像/五景/怀表与零楼子集字体，编译 9 模块剧场脚本与 5 模块 `A03` 状态机脚本，输出正式卡至 `card/dist/霜叶谷的初雪_融合界面测试卡.png` 与 `card/dist/manifest_v04_ui.json`（中间调试文件置于本地 `dist-tmp/v03_ui/`）。
- `build_preview.cjs`：在 `dist-tmp/v03_ui/preview.html` 生成同步载入 `okh_state_script.js` 与 `okh_ui_script.js` 的跨场景多楼层仿酒馆离线预览页。
- `test_ui_card.cjs`：执行 15 项全卡门禁校验（模块头注释、HTML5 脚本零逃逸序列、PNG `tEXt(chara)` 往返解码、`A01.1` 基线零污染、全卡零剧透词与零禁词扫描、世界书正则键、对白三合一负向前瞻、18 神情全覆盖、跨楼镜头延续、场景路由、零楼字体授权、全局气泡脚本自动避让契约、四人真源状态、`D74` 双游标聚合与 `A03` 状态机稀疏投影联动）。

## 怀表与关系核验

人物页显示发言人、好感和旅途速览，可直接跳转到旅费、行囊与约定。随身物品可展开阅读。用 `node frontend/build_preview.cjs --bond` 在已构建的工程生成 `dist-tmp/v03_ui/preview_bond.html`。分支切换按钮只用于试演。

妮丝开局 85。单方告白或单纯高分最多显示 100。双方明确回应且当前分支证据成立后，妮丝首次显示 101/100。其余三人最多显示 100，各自的恋爱剧情独立。核验按 D11、D17、D29、D74、D75、D92 执行，不改写宿主变量，不按好感切换剧情。

- 本卡提示词槽 `frostleaf_pair_fact` 请求模型按语境在回复末尾另起一行提交 `<!--结缘|同伴姓名|相恋|玩家原句|同伴原句-->`（兼容落在 `</content>` 前或 `<Memory>` 后的真机预设结构）。玩家原句取自紧邻输入（兼容景物/动作起手自然行文、零楼自设姓名、星号动作与单行多段引号），同伴台词可来自本轮、上一条回复或玩家代写的具名对白。换版、编辑或删除后按有效楼层重算。
- 可选接口为 `stat_data.bondEvents` 或 `window.__OKH_UI__.setState({bondEvents:[event]})`。事件包含 `at`（从零开始的楼号）、`swipe`（版本索引）、`source`（该楼完整原文）、`who`、`kind`（相恋）、`player` 和 `partner`（双方原句）。后续采用新楼的 Memory 角色状态，或带有效更新楼号的 `bonds.c1` 与 `bondAt.c1`。见 [53 组用例](test_bond.cjs)。
- 实机待测。模型漏标、隐晦或跨多楼回应、宿主过滤注释、旧档缺失原文均可能漏判。试演不验证模型回传率。
- 交付 PNG 的 SHA-256 为 `f71b55768ecc2c827e95614d5b2354bbd53e7f6751a7bb7f93f462c6e9311a82`（登记于 [`card/dist/manifest_v04_ui.json`](../card/dist/manifest_v04_ui.json)）。
