# 《奥克赫斯症》美术处理与 Spec V2 PNG 封卡管线

> **建立时间**：`2026-12-23 22:56` ｜ **状态**：`active`（对应前端与美术构建路线 **Step 2**，落实 [`D27/D28`](../../讨论归档/长期记忆、日记与美术防剧透.md) 去语义防剧透与五级可见域封装）

---

## 一、模块职责划分（遵循 `规范01 v3.0` 一文件一职责）

| 文件 | 职责短语 | 说明 |
| --- | --- | --- |
| [`png_card_codec.cjs`](png_card_codec.cjs) | PNG 角色卡编码解码器 | 纯 Node 内置库读写 PNG `tEXt(chara)` 数据块并执行全块 IEEE 802.3 CRC32 校验，零外部 npm 依赖 |
| [`encode_assets.py`](encode_assets.py) | 美术压缩与去语义封包器 | 调用本机 `Python 3.12 + Pillow` 校验母版 SHA-256、剔除备选/限定参考图、将衣橱原画压为 WebP 并生成五级去语义图包 |
| [`build_pipeline.cjs`](build_pipeline.cjs) | 构建流水线总装入口 | 串联 `W09` 世界书编译、WebP 图包生成与封面 PNG 合成，输出至 gitignore 隔离目录 `dist-tmp/v02_art_pack/` |
| [`test_pipeline.cjs`](test_pipeline.cjs) | 封包与防剧透回归测试 | 验证 PNG 卡往返无损解码、255 件资产计数、文件名/索引零剧透词、五级可见域隔离及 `OKHPK001` 容器 `O(1)` 切片还原 |

---

## 二、运行命令与产物说明

在项目根目录或本目录下执行：

```powershell
& "C:\Program Files\nodejs\node.exe" "e:\角色卡制作\奥克赫斯症\tools\asset_pipeline\test_pipeline.cjs"
```

输出目录 `dist-tmp/v02_art_pack/`（位于 `.gitignore` 隔离区，不向 Git 提交大体积派生二进制）：

1. **`霜叶谷的初雪_W09_测试卡.png`**：带 `600×900` 妮丝初雪提灯封面与完整 `W09`（`0.2.2-w09-rc3`）世界书的 Spec V2 PNG 角色卡，可直接拖入原版 SillyTavern / TT 酒馆替换无头像 `.json` 卡；
2. **`okh_media_v1.dat`**：以 `OKHPK001` 非图片魔数封装的单文件本地图包（防止系统相册与文件管理器缩略图提前剧透现代病房与终局画面，前端通过 `Blob.slice(dataOffset, dataOffset + length)` 零拷贝直取单张 WebP）；
3. **`cdn_webp/k_<12位短哈希>.webp`**：扁平去语义在线图链目录（共 `255` 件正式运行资产：24 姿态 + 107 气泡头像 + 123 正式衣橱主图 + 1 双人彩蛋 CG；自动剔除 9 张备选稿与 2 张画风限定参考稿）；
4. **`runtime_asset_index.json`**：零剧透描述词的前端运行期槽位路由表（含 `tier 1 ~ 5` 五级解锁门禁与 `p01 ~ p21` 怀表内盖预留槽位；后续将怀表内盖原图放入 `assets/怀表/` 重跑即可自动编入）。
