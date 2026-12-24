# 霜叶谷的初雪 · 融合剧场界面构建 (`0.4.0-rc1`)

[下载正式测试卡 PNG](../card/dist/霜叶谷的初雪_融合界面测试卡.png) · [构建校验清单](../card/dist/manifest_v04_ui.json) · [前端融合方案](../讨论归档/前端融合/前端融合方案.md) · [开发看板](../项目管理/开发看板.md)

本目录承载《奥克赫斯症》序章角色卡「霜叶谷的初雪」的酒馆原生融合剧场前端源码、打包脚本与回归套件。构建产物保留 [`card/dist/霜叶谷的初雪_A01.1.json`](../card/dist/霜叶谷的初雪_A01.1.json) 文字基线逐字节不动，另行输出内嵌完整美术、零楼沙箱、对白正则、怀表状态栏与 `W09` 27 条北境静态世界书的单文件 PNG 角色卡。

## 酒馆导入说明

1. 在 TT 酒馆或原版 SillyTavern（搭配酒馆助手 `Tavern Helper 4.13.x`）直接导入 [`card/dist/霜叶谷的初雪_融合界面测试卡.png`](../card/dist/霜叶谷的初雪_融合界面测试卡.png)。
2. 弹窗提示导入内嵌世界书「霜叶谷与旅途」、局部正则与酒馆助手脚本时全部确认允许。
3. 新建聊天默认打开零楼序幕标题页（可选填本局称呼与补充自设，留空则沿用酒馆人设），点击「启程」即进入三栏立绘剧场（手机端自动切换为上舞台、下正文与底部怀表抽屉）。

## 本地复现与回归测试

在仓库 `奥克赫斯症/` 目录下执行（需 Node.js 22+ 与 Python 3 + Pillow）：

```sh
node frontend/build_ui_card.cjs
node frontend/build_preview.cjs
node frontend/test_ui_card.cjs
```

- `build_ui_card.cjs`：编码 WebP 立绘/头像/五景/怀表与零楼子集字体，编译 9 模块剧场脚本，输出正式卡至 `card/dist/霜叶谷的初雪_融合界面测试卡.png` 与 `card/dist/manifest_v04_ui.json`（中间调试文件置于本地 `dist-tmp/v03_ui/`）。
- `build_preview.cjs`：在 `dist-tmp/v03_ui/preview.html` 生成跨场景多楼层仿酒馆离线预览页。
- `test_ui_card.cjs`：执行 14 项全卡门禁校验（模块头注释、HTML5 脚本零逃逸序列、PNG `tEXt(chara)` 往返解码、`A01.1` 基线零污染、全卡零剧透词与零禁词扫描、世界书正则键、对白三合一负向前瞻、18 神情全覆盖、跨楼镜头延续、场景路由、零楼字体授权、全局气泡脚本自动避让契约、四人真源状态与 `D74` 双游标聚合）。
