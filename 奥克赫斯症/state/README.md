# 《奥克赫斯症》A03 后台状态机架构说明与变更记录

> **定稿时间**：`2026-12-24 23:32` ｜ **最近修订**：`2026-12-25 00:06`
> **状态**：`active`（对应看板 `A03` · 验收 `V03`、`V04`；与根目录旧《医院》原型 `src/` 物理隔离）
> **遵循规范**：[`规范01_状态机与后台代码规范_v3.0.md`](../规范01_状态机与后台代码规范_v3.0.md)

---

## 一、五模块单向耦合拓扑（`2 Core + 3 App`）

满足 0.3 职责短语无重复核心词检验与 2.1 单向依赖白名单（由 [`scripts/check_deps.cjs`](scripts/check_deps.cjs) 静态强制扫描）：

| 层级 | 模块路径 | 职责短语 | 核心职责词 | 允许依赖白名单 |
|---|---|---|---|---|
| **Core** | [`src/core/sm_locator.js`](src/core/sm_locator.js) | 消息楼层定位器 | 定位器 | `[]`（零业务词、零 DOM） |
| **Core** | [`src/core/sm_store.js`](src/core/sm_store.js) | 版本变量存储器 | 存储器 | `['sm_locator']` |
| **App** | [`src/app/sm_schema.js`](src/app/sm_schema.js) | 数据结构声明表 | 声明表 | `[]` |
| **App** | [`src/app/sm_rules.js`](src/app/sm_rules.js) | 补丁校验判定器 | 判定器 | `['sm_schema']` |
| **App** | [`src/app/sm_adapter.js`](src/app/sm_adapter.js) | 宿主事务协调器 | 协调器 | `['sm_locator', 'sm_store', 'sm_schema', 'sm_rules']` |

---

## 二、MVU / 酒馆助手写入目标与校验边界（`V03`、`V04`）

1. **明确整数楼号定位（禁传 `'latest'`）**：
   - 酒馆助手 `getVariables({type:'message', message_id:'latest'})` 跳过 `is_system` 楼，但 `replaceVariables(..., {message_id:'latest'})` 会写进末尾系统消息楼。
   - `sm_locator` 与 `sm_store` 统一过滤 `is_system`、`is_hidden`、未落稳 `swipe_desync` 及 `is_user` 楼，所有写入一律传入明确非负整数 `messageId`，写前写后二次校核 `chatScope`、`swipeId` 与 FNV-1a 原文指纹 `digest`，并原样保留同楼其他扩展写入的兄弟字段。
2. **0 楼多分支幂等初始化与跨聊天隔离**：
   - 仅当当前 `(chatScope, messageId: 0, swipeId)` 无本作用域 `stat_data` 时写入序章初值（`silver: 1200`、四人初始好感 `85/62/65/82`、留影状态 `pending`）；重复加载、切标签或重进聊天零重置、零多余存盘；若检测到其他聊天克隆残留的异源 `chatScope`，自动隔离重建且不污染原聊天。
3. **六类更新校验边界（`sm_rules` 纯函数）**：
   - **合法增量与字段**：银币非负安全整数 `0..999999`，怀表枚举四态，好感日常封顶 `100`（仅 `c1` 具备当楼匹配的双方原文确认记录时开放 `101..200`）；
   - **错类型与越界**：拒绝非整数银币/好感、负值、超长字符串与非法枚举，原字段回退父快照并记入内存诊断队列；
   - **未知根键与子键**：严格白名单剥离（拦截 MVU 宽松对象放行的未知根键）；
   - **整表覆盖防护**：收到 `mag_variable_update_ended` 整表覆写时，所有 `_` 前缀受保护字段（`_act`、`_realm`、`_meta`）一律从可信父楼快照强制重建，无据破限或非法字段回退父楼值；
   - **缺块容错**：无更新块（`null` / `{}`）时平滑继承父楼有效状态，正常继续聊天；
   - **重复提交幂等**：按 `(messageId, swipeId, digest, token)` 去重，同一有效变化严格只结算一次。

   - **上游父楼换版/改字级联溯源与无损切回**：`_meta` 同时记录 `parentMessageId`、`parentSwipeId` 与 `parentDigest`；当上游楼层（如第 2 楼）切换分支或编辑改字时，依赖旧分支的下游快照（如第 4 楼）在读取与结算时立即判失效（零残留泄露），若玩家切回上游原分支且下游未改动，原下游进度可无损恢复。

---

## 三、本地验证命令

```sh
node state/scripts/check_deps.cjs
node state/test_a03.cjs
```

---

## 四、变更记录

| 修改时间 | 模块 | 状态 | 修改理由 |
|---|---|---|---|
| `2026-12-25 00:06` | `sm_schema`, `sm_rules`, `sm_adapter` | `active` | 深度复检加固：① 新增 `parentDigest` 上游全链路溯源校验（解决上游楼层换版或改字时下游已建档楼层残留旧分支状态的隐患，且支持切回原分支无损恢复）；② 加固 `_parseExplicitFloorId` 拦截 `null`/空串/布尔值被 `Number()` 误判为 `0` 楼；③ 新增 `okh:state-updated` 落盘广播通知剧场怀表即时刷新；`test_a03` 扩充至 9/9 通过 |
| `2026-12-24 23:32` | `sm_locator`, `sm_store`, `sm_schema`, `sm_rules`, `sm_adapter` | `active` | 完成 `A03` 状态初始化、有效消息/分支识别、系统尾楼隔离及 MVU 整表/增量校验边界，通过 `check_deps` 与 `test_a03`（`V03`、`V04`）无头回归测试 |
