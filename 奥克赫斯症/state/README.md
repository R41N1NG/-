# 《奥克赫斯症》后台状态机、长期记忆归档、留影核定与请求隔离架构说明

> **定稿时间**：`2026-12-24 23:32` ｜ **最近修订**：`2026-12-26 11:25`
> **状态**：`active`（对应看板 `A03`—`A08` + `v0.2`—`v0.9` + `v1.1 游玩流转与沉浸补完` · 20 模块拓扑，正式版本 `1.1.0`；与根目录旧《医院》原型 `src/` 物理隔离）
> **遵循规范**：[`规范01_状态机与后台代码规范_v3.0.md`](../../制卡经验库/规范01_状态机与后台代码规范_v3.0.md)、[`规范02_通用架构与世界书提示词规范_v3.0.md`](../../制卡经验库/规范02_通用架构与世界书提示词规范_v3.0.md)

---

## 一、二十模块单向耦合拓扑（`3 Core + 17 App`）

满足 `0.3` 职责短语无重复核心词检验与 `2.1` 单向依赖白名单（由 [`scripts/check_deps.cjs`](scripts/check_deps.cjs) 静态强制扫描，圈复杂度 ≤ 15、嵌套 ≤ 4、单函数分支 ≤ 8、单文件 ≤ 600 行）：

| 层级 | 模块路径 | 职责短语 | 核心职责词 | 允许依赖白名单 |
|---|---|---|---|---|
| **Core** | [`src/core/sm_locator.js`](src/core/sm_locator.js) | 消息楼层定位器 | 定位器 | `[]`（零业务词、零 DOM，含滚动全链指纹 `computeAssistantChainDigest`） |
| **Core** | [`src/core/sm_store.js`](src/core/sm_store.js) | 版本变量存储器 | 存储器 | `['sm_locator']` |
| **Core** | [`src/core/sm_inject.js`](src/core/sm_inject.js) | 单次提示注入桥 | 注入桥 | `[]`（单飞互斥、独立世代标识、零递归扫描） |
| **App** | [`src/app/sm_schema.js`](src/app/sm_schema.js) | 数据结构声明表 | 声明表 | `[]` |
| **App** | [`src/app/sm_crystal.js`](src/app/sm_crystal.js) | 留影事实核定器 | 核定器 | `['sm_schema']` |
| **App** | [`src/app/sm_memory.js`](src/app/sm_memory.js) | 长期记忆归档库 | 归档库 | `['sm_schema']`（带来源版本、受众知情、`D44/D45/D63` 跨场域时序切点、当轮焦点加权与超限折叠保护） |
| **App** | [`src/app/sm_economy.js`](src/app/sm_economy.js) | 旅费资金账目器 | 账目器 | `['sm_schema']`（两界独立计价：`r1` 共同旅费 `1200` 银与 `r2` 个人生活费 `8600` 元、问价不扣、合并时段去重结算、余额不足防负债、专项研究款子账户、委托预付/尾款/多人分成、旧物按唯一 `itemId` 防重卖与纯人话按场域隔离台账） |
| **App** | [`src/app/sm_diary.js`](src/app/sm_diary.js) | 私人记录队列器 | 队列器 | `['sm_locator', 'sm_schema', 'sm_memory']`（`D66/D67/D69/D70` 四人双侧独立记录载体、随楼零请求积素材、`C` 低频合批与 `B` 首次翻阅缺页按当时材料补写、旧页严防未来污染、已写页重复翻阅零写盘、阅读最小知情、`autoPrewrite` 开关与换版/断联分支撤回） |
| **App** | [`src/app/sm_event_catalog.js`](src/app/sm_event_catalog.js) | 群像事件分卷目录器 | 目录器 | `['sm_schema']`（全六卷 × 每卷 6 则 = 36 则代表事件声明式门禁表：场域、幕次、`_isCharExcluded` 在场守卫、确认相恋前提、第 6 卷守夜余波知情、严格互斥组 `53/146`、前置链 `73→85`/`74→86`/`138→160` 与 `161/181` 禁无据推断重争执，简报全量密封） |
| **App** | [`src/app/sm_events.js`](src/app/sm_events.js) | 群像事件调度器 | 调度器 | `['sm_schema', 'sm_memory', 'sm_event_catalog']`（稀疏 `_events` 机会合并去重、`D32` 改期拒约保原约、对接 36 则密封事件分卷调度与编号归一、`D39/D40` 旁场转镜接回、`D41` `C` 类主动跳时、`D12/D29` 同事件防刷分与 `D38` 追求者底线） |
| **App** | [`src/app/sm_story.js`](src/app/sm_story.js) | 六幕主线演进器 | 演进器 | `['sm_schema', 'sm_memory', 'sm_economy']`（双侧独立现场存档、第二幕/第四幕关键切换与本局回归、怀表回响与安全夜晚限次凝神、双线独立观察与线索账本、交接三要件、四步渐淡与停驻后暂停续玩） |
| **App** | [`src/app/sm_calibrate.js`](src/app/sm_calibrate.js) | 记忆手动校准器 | 校准器 | `['sm_locator', 'sm_schema', 'sm_memory']`（`D71` 无剧透可见记忆筛选、修改与无原楼补录差异预览、一键撤销栈、旧楼清理重放锚点及收藏门面） |
| **App** | [`src/app/sm_resume.js`](src/app/sm_resume.js) | 跨聊续玩衔接器 | 衔接器 | `['sm_locator', 'sm_schema', 'sm_memory', 'sm_calibrate', 'sm_story', 'sm_economy', 'sm_diary']`（`D36` 续玩包导出含双侧 `_story`、`_economy` 与 `_diary` 存档、未发末尾草稿提取、连续换聊按原始出处唯一去重防嵌套与新聊天 `0` 楼安全恢复） |
| **App** | [`src/app/sm_parse.js`](src/app/sm_parse.js) | 变量回执解析器 | 解析器 | `['sm_schema']`（遵循宽进严算，零 `eval` 解析 `<UpdateVariable>`、JSON 补丁、`items` 去重、故事/日记/经济/群像/档案桥指令与结缘凭据种子） |
| **App** | [`src/app/sm_flow.js`](src/app/sm_flow.js) | 游玩流转桥接器 | 桥接器 | `['sm_schema', 'sm_crystal', 'sm_memory', 'sm_economy', 'sm_diary', 'sm_events', 'sm_story', 'sm_parse']`（`1.1.0` 六幕自动推进与怀表故事指令桥、日记日常素材自动沉淀与翻阅触发、经济/群像指令归一、`D14/D99` 稀疏 `_profile` 双侧隔离及心声/灵感开关提示） |
| **App** | [`src/app/sm_rules.js`](src/app/sm_rules.js) | 补丁校验判定器 | 判定器 | `['sm_schema', 'sm_crystal', 'sm_memory', 'sm_economy', 'sm_diary', 'sm_events', 'sm_story', 'sm_flow']` |
| **App** | [`src/app/sm_lore.js`](src/app/sm_lore.js) | 动态世界书路由器 | 路由器 | `['sm_schema', 'sm_crystal', 'sm_memory', 'sm_economy', 'sm_diary', 'sm_events', 'sm_story', 'sm_flow']` |
| **App** | [`src/app/sm_guard.js`](src/app/sm_guard.js) | 请求隔离守卫器 | 守卫器 | `['sm_locator', 'sm_inject', 'sm_schema', 'sm_lore', 'sm_events']` |
| **App** | [`src/app/sm_env.js`](src/app/sm_env.js) | 酒馆宿主连接器 | 连接器 | `['sm_store']` |
| **App** | [`src/app/sm_adapter.js`](src/app/sm_adapter.js) | 宿主事务协调器 | 协调器 | `['sm_locator', 'sm_store', 'sm_inject', 'sm_schema', 'sm_crystal', 'sm_memory', 'sm_economy', 'sm_diary', 'sm_events', 'sm_story', 'sm_calibrate', 'sm_resume', 'sm_parse', 'sm_flow', 'sm_rules', 'sm_lore', 'sm_guard', 'sm_env']` |

---

## 二、状态锚定、双槽物理分离与校验边界（`A03` · `V03`、`V04`）

1. **明确整数楼号定位（禁传 `'latest'`）**：
   - 酒馆助手 `getVariables({type:'message', message_id:'latest'})` 跳过 `is_system` 楼，但 `replaceVariables(..., {message_id:'latest'})` 会写进末尾系统消息楼。
   - `sm_locator` 与 `sm_store` 统一过滤 `is_system`、`is_hidden`、未落稳 `swipe_desync` 及 `is_user` 楼，所有写入一律传入明确非负整数 `messageId`，写前写后二次校核 `chatScope`、`swipeId` 与 FNV-1a 原文指纹 `digest`，并原样保留同楼其他扩展写入的兄弟字段。
2. **双槽物理分离（防 MVU 副请求携带内部字段）**：
   - 单次 `replaceVariables` 原子写入两个并列消息槽：公开槽 `stat_data` 仅存放 14 项序章可见字段（`silver`、`locationText`、`dateText`、`weather`、`watchState`、`activity`、`bonds`、`bondAt`、`bondEvents`、`outfits`、`vitals`、`todos`、`items`、`crystal`），内部溯源与无剧透路由锚点（`_act`、`_realm`、`_meta`、`_route`）独立存入 `_okh_meta`（兼容早期单槽旧档幂等迁移）。
3. **0 楼多分支幂等初始化、跨聊天隔离与上游级联溯源**：
   - 仅当 `(chatScope, messageId: 0, swipeId)` 无本作用域记录时写入序章初值；重复初始化零重置、零多余存盘；异源 `chatScope` 自动隔离重建。
   - `_meta` 同时记录 `parentMessageId`、`parentSwipeId` 与 `parentDigest`；上游父楼换版或改字后下游依赖快照立即判失效，切回原分支可无损恢复。
4. **六类更新校验边界（`sm_rules` 纯函数）**：
   - 校验合法增量、错类型/越界值、未知根键与子键、外部整表覆盖（强制还原受保护字段并保留本楼已登记的受控路由锚点）、缺更新块无损继承及重复令牌单次幂等结算。

---

## 三、密封动态包、单飞反向注入与终态请求隔离（`A04` · `V05`）

1. **密封离线动态包（全卡 JSON 零明文剧透）**：
   - [`build_sealed_pack.cjs`](build_sealed_pack.cjs) 从 `W09` 单一真源确定性编译 27 条静态作用域索引与 31 条动态条目，采用固定种子 `0x6f6b6834` 流掩码密封为 `okh_sp1:...` 内嵌于 `extensions.okh_state.sealedPack`，运行时仅在私有闭包内存解码，不写回任何宿主变量或聊天存档。
2. **单飞可撤销注入与长聊零监听累积**：
   - `sm_inject` 采用不含点号与方括号的独立世代标识（`okhinj<inst>_<seq>_b<i>`），强制 `should_scan: false` 防递归串触发；宿主提供 `setExtensionPrompt` 时优先直写并在 `GENERATION_STOPPED` / `GENERATION_ENDED` / `CHAT_CHANGED` / `stop()` 时清空且 `delete` 对应键名（无 `setExtensionPrompt` 时自动回退 `TavernHelper.injectPrompts` + `uninject()`），500 轮连续生成零 `pagehide` 监听器增长、零字典残留。
3. **因果切点、玩家拒聊即时撤回与双管道终态清洗**：
   - **换版/重生因果回退**：`regenerate` / `swipe` 替换末尾助手楼时，自动回退至该楼的**父助手楼状态**并排除待替换尾楼自身文本重算；转场收尾当楼维持原场域快照，确认下一楼入场后才切换场域并在终态请求中剥离 24 条第一场域专属静态块。
   - **拒聊当轮撤回**：玩家在 `MESSAGE_SENT` 明确婉拒或岔开可选话题时（兼容宿主两种事件先后时序），当轮即时卸下 `08.01` 可选事件起笔。
   - **开场去重、历史隔离与主副请求分流**：在 `CHAT_COMPLETION_PROMPT_READY` 与 `GENERATE_AFTER_COMBINE_PROMPTS` 双管道自动去重重复挂载的静态世界书块（确保开场所需材料只出现一次），配合两条 `promptOnly: true` 正则双保险剥除 `cutaway:reader_only` 旁场私话与 `>= 6` 楼前陈旧 `<status_bar>`（本地原存档分毫不改）；排除 `dryRun`、`quiet`、`quiet_prompt` 与 `impersonate` 副请求挂载剧情提示，并在内存维护最多 32 条脱敏只读审计摘要（支持作者测试副本开启 `SNOW_TEST_873` / `WARD_TEST_298` 互斥探针核对）。

---

## 四、留影事件四态闭环与恢复防线（`A05`—`A06` · `V06`—`V08`）

1. **留影四态纯函数核定（`sm_crystal` · `V06`）**：
   - 先整体剥除 `<wave_plan>/<think>` 与双注释旁场块 `cutaway:reader_only`，再剥离反事实风险提醒后半句（如「要是不赶紧封存……画面就全没了」），过滤疑问句、愿望句（「要是……就好了」）及触发前及时收手，按楼内语句真实时序核定 `pending` / `captured`（已显影待封存） / `sealed`（已封存成片） / `failed`（试拍未成）。
   - `verifyCrystalClaim` 硬性拦截无正文事实依据的越级 `sealed` 申报（`ERR_UNVERIFIED_FACT`）；单枚成片封存后跨轮重看与闲聊保持来源锚点 `(at, swipe, digest)` 恒定不增殖；`buildCrystalFactPrompt` 在后续轮次注入 `< 70` 字纯自然中文现状短句（开场首轮零注入）。
2. **异步世代锁、分支继承与旧楼清理链式恢复（`sm_adapter` · `V07`、`V08`）**：
   - `createUpdateTicket` 签发绑定 `(epoch, chatScope, messageId, swipeId, digest, chainDigest)` 的写入凭据，`GENERATION_STOPPED`、`MESSAGE_SWIPED`、`MESSAGE_EDITED`、`MESSAGE_DELETED`、`CHAT_CHANGED` 立即递增世代使在途回调失效；无凭据外部 `replaceVariables` 跨聊天/跨分支或换版静止期局部漂移由 `snapshotBackup` 与 `allowExternalReconcile` 双重识破并自动还原。
   - `_isAdoptableBranchedState` 结合 `adoptedOrigins` 与全链哈希 `chainDigest` 自动采纳酒馆 `/branch` 派生多楼存档（单楼全新空白开场仍严格隔离异源残留），冷启动空尾楼自动依已存正文水合。
   - `_meta.chainDigest` 覆盖从 `#0` 至当前楼的全部助手楼滚动 FNV-1a 哈希：MVU `cleanup_variables` 清理中间旧楼 `variables` 后冷启动仍保持有效；一旦编辑已被清理的中间旧楼，`chainDigest` 立即失配并从 `#0` 楼依正文内联 `<UpdateVariable>` 与留影事实级联重建。
3. **双宿主兼容 MVU 自动变量更新闭环（`sm_parse` + `sm_lore.buildTurnLedgerPrompt`）**：
   - **近端动态台账上下分区**：`sm_lore` 在主请求 `depth: 1` 注入遵循规范 02 §1.2 的单槽现场台账——上半区以纯自然中文展示所在位置、日期、天象、怀表、当前行程约定、`r1` 共同旅费及留影实况（零代码与标签污染）；下半区以 `---` 分隔提供按场域过滤的 `<UpdateVariable>` 期末选填速查（进入 `r2` 自动隐去北境金银币字段）。
   - **宽进严算零 `eval` 解析与双宿主防双扣**：未安装外部 MVU 插件时，本卡在 `MESSAGE_RECEIVED` / `MESSAGE_SWIPED` / `MESSAGE_EDITED` / 冷启动水合时直接通过 `sm_parse` 解析 `<UpdateVariable>`（兼容 `_.set` / `_.add` / `_.assign` / `_.insert` / `_.push` / `_.remove`、带符号相对增量、单位后缀、中文角色名归一与 JSON 回退；严拦未闭合/双块与 `_` 受保护路径）并单次落盘；同时安装外部 MVU 插件时，对含内联 `<UpdateVariable>` 的楼层以「可信父楼 + 内联块唯一真源」校准对账，杜绝外部 MVU 原地二次扣费或中文角色名建脏键，对无内联块的独立副模型写槽仍照常整表校验接纳。
   - **展示隐藏与远期裁剪**：配套 1 条 `markdownOnly: true` 前台隐藏正则（含流式未闭合 `<UpdateVariable>` 尾块）与 `minDepth: 6` 的 `promptOnly: true` 远期裁剪正则。
4. **长期事实记忆来源、人物受众知情与跨场域时序门禁（`v0.2 B01` · `sm_memory`）**：
   - **并列内部槽隔离**：长期事实记忆 `_mem`（上限 `240` 条）与玩家个人收藏 `_bookmarks` 存于 `_okh_meta` 内部槽位，公开 `stat_data` 恒定保持 14 项当前状态字段，防止外部 MVU 副请求携带跨界旧事或旁场秘密。
   - **多源归档与愿望/旁场过滤**：既从新增 `todos` 自动衍生带来源 `(chatScope, messageId, swipeId, digest)` 的 `promise` 记录，也支持 `<UpdateVariable>` 内单行 `_.insert('memories', ...)` / `_.remove('memories', ...)`；自动拦截愿望假想句（`ERR_UNVERIFIED_FACT`），并对仅出现在 `cutaway:reader_only` 或整楼 `reader_only` 旁场中的事实自动剥离 `'user'` 受众（当事人自身视角仍可查，哥哥视角零泄露；半句转述仅开放已转述部分）。
   - **双界时序切点（`D44` / `D45` / `D63`）与脱离分支收藏（`D79`）**：首次由 `r1` 切入 `r2` 时自动锁定单调序号 `_route.switchCutSeq`（不依赖楼号，天然兼容跨聊天续玩），第二、三幕允许哥哥回忆切点前亲历的 `r1` 旧约并标注「仅你本人记得，眼前同伴未亲历」，严禁召回切点后的 `r1` 新事或让当地人物共享记忆；第六幕断联锁定 `_route.unlinkCutSeq` 冻结跨侧新增同步。个人收藏持久化于 `0` 楼 `_okh_meta._bookmarks`，换版或删楼脱离当前分支后标明 `detached: true` 供玩家回看，绝不回流正文提示词。
5. **玩家无剧透记忆校准、无原楼补录与无插件跨聊天续玩（`v0.2 B02—B04` · `sm_calibrate` + `sm_resume`）**：
   - **`D71` 记忆查阅、改期、无原楼补录与撤销（`sm_calibrate`）**：`listPlayerVisibleMemories` 严格限定在当前分支截至 `D74` 已揭示楼层游标且为 `'user'` 所知的公开白名单内过滤检索（旁场私话、未登场角色自动记忆及未开放隐藏剧情零命中零暗示；玩家本人亲手提交的 `manual_d71` 校准即使在回看旧楼时也即时回显）；修改已有约定（如周六旧书市改期至周日）同步更新 `stat_data.todos`，无原楼手动补录同时落入 `0` 楼 `_calibrations` 分支锚点与当前尾楼，确保 MVU `cleanup_variables` 清理中间旧楼后触发上游重放或冷启动重载仍持久有效，并配备最多 `16` 步按分支隔离的一键撤销栈。
   - **`D36 + D86` 无插件跨聊天续玩（`sm_resume`）**：从源聊天最近可信有效助手楼（跳过系统尾楼与未转述旁场楼，保留未获回复的末尾玩家输入至 `pendingUserDraft` 供新聊天草稿框取回、不自动重发）导出 `okh_resume_v1` 数据包，剥除 `<UpdateVariable>`、`<Memory>`、`<wave_plan>` 与 `cutaway:reader_only` 旁场代码，按逻辑 `id` 折叠保留最新有效记录与最原始 `origin.chatScope`（连续多次换聊天零嵌套、零重复膨胀）；在新建空白聊天（防覆盖非空在玩聊天）校验角色身份与结构后，优先通过 `TavernHelper.setChatMessages` 原子替换 `#0` 楼为源聊天末尾可见场景对白并写入迁入双槽状态（底层写盘异常自动回滚原开场），全程 `0` 次额外模型请求。
   - **`D37` 500 楼长聊清理优化**：`sm_lore` 与 `sm_guard` 采用倒序定长历史扫描窗口（`16` 楼缓冲 / `scanDepth: 4`）与字符串前置短路，结合当轮最新发言焦点加权（`focusText`）与超限同 ID 折叠保护，使 500 楼 MVU `cleanup_variables` 存档缩减 `87.7%`，热态单轮脚本总处理保持毫秒级。
6. **群像事件调度、旁场转镜、`C` 类跳时与关系边界（`v0.3 C01—C04` · `sm_events`）**：
   - **稀疏 `_events` 槽与同源去重（`C01` · `D30/D31/D32`）**：仅按本局实际发生过讨论、邀约、改期或转述的条目稀疏存储 `opportunities`（上限 `32`）与 `bondGuard`（上限 `32`），零预建空表。第 54 则挑裙与同一次动态私人计划按 `(topicKey, inviteRef)` 自动合并去重；已知约会对象时裁去揭晓包袱，存疑时暂缓重复提示；讨论、买下、赴约阶段分离且随换版撤回。拒绝改期（`reschedule_declined`）保留原约定；明确取消原约（`cancel_original`）停止提醒但保留未退票券。
   - **四则代表事件独立前因与密封起笔（`C02` · `54 / 60 / 61 / 79`）**：[`build_sealed_pack.cjs`](build_sealed_pack.cjs) 将四则事件 2～3 句留白起笔简报密封进 `okh_sp1:...`（全卡 JSON 零明文剧透），运行时按门禁挂载 `08.01` 单次起笔简报：第 60 则只留本地托付不跨界自动送达；第 61 则拆分为 `r1_question` 与 `r2_answer` 两段实转述门禁；第 79 则无第 54 则亦可独立触发并按是否穿裙赴约切换有无裙子细节分支。
   - **玩家主动旁场转镜与 `C` 类跳时（`C03` · `D39/D40/D41`）**：区分主角亲自联系（打电话/发消息）与玩家主动切入旁场（「与此同时，某人那边」），进入旁场后挂载 `08.02`、不移动主角位置、支持多楼追问，主角回到主现场后自动接回主视角并从对外历史与哥哥记忆剥离未转述旁场私话。`D41` 主动跳时对普通约会直接推进不拦截，附带共同经历概写提示按整段计一次，仅遇关键待决（`criticalPending`）轻停一次且再次明确略过立即放行。
   - **同事件防刷分与追求者幕后底线（`C04` · `D12/D29/D38`）**：按 `bondEventKey` 跨楼去重防同一场饭局或同一旧事重复加分，换版自动撤回旧令牌确保单次干净结算；情绪与边界摩擦记录独立于长期好感不清空好感；`ERR_D38_SUITOR_BOUNDARY` 硬拦截幕后替四位角色答应外部追求者或补出第三方恋情，同时放行体面婉拒与正常共事。
7. **六幕双侧主线、怀表凝神与停驻独立续玩（`v0.4 M01—M04` · `sm_story`）**：
   - **双侧独立现场存档与两次关键切换（`M01` · `D42—D47/D90—D91`）**：在 `_okh_meta._story` 稀疏保存 `r1/r2` 各自独立现场快照（好感、地点、行囊、约定、银币互不混串）；第二幕支持收尾保原界与次楼入场两步切换并锁定 `switchCutSeq`（第二、三幕只记切换前旧约，不提前赋资格或贯通记忆）；第四幕强制校验由主角亲自唤醒（`ERR_ACT4_REQUIRE_USER_WAKE`），无损还原第一幕本局真实经历，先经醒后如常平稳期（`a4_calm`）再转偶发失手阶段（`a4_wane`）。
   - **怀表回响、安全夜晚凝神与换界恢复（`M02` · `D48/D50/D51/D52/D56/D57`）**：第四幕仅开放批量听回响（`listen_echo`）并硬拦截主动跨侧；第五幕开场揭示完成后解锁安全夜晚主动凝神（四道硬门禁：非险情、夜晚主动凝神、同一夜限一次、未断联），成功跨侧自动双向同步一次未收记忆并按当晚事务区分保留当晚或接到次晨；换界当楼中途停止、换版、冷启动重载与跨聊天续玩均完整保真原分支所属世界与本夜额度。
   - **双线独立观察与单侧追查（`M03` · `D53/D58/D62/D76`）**：两地身心观察与用药/施法记录互不反噬，缺乏前期预警与干预窗口时硬拦无前因病逝（`ERR_UNWARRANTED_FATAL`）；两地线索区分观察/推想/实证，任一侧独立查证均可解锁守夜真相（`g_a5_core`）与通用交接原理，且两边妮丝知情状态分开记录。
   - **第六幕交接三要件、四步渐淡与暂停独立续玩（`M04` · `D08/D60—D65`）**：硬拦截无接手空档、趁睡偷换、单方牺牲与缺乏余力，双方清醒同意交接后自动翻转 `nightSwapped` 一夜长短体感并支持永久资格自愿轮替；仅一边安顿时禁止启动渐淡（`ERR_FADE_ONE_SIDED`），两边皆安顿后按 1→4 步推进并在第 3 步末次跨侧完整同步后自然停驻断联；断联后可无限次在两边自由切换续玩，离开的一边精确冻结停留在当刻（`pausedAt`），日期不追赶、新记忆不跨侧。

8. **两界经济系统、私人记录 `C+B` 队列与第二批密封代表事件（`v0.6` · `sm_economy` + `sm_diary` + `sm_events`）**：
   - **双侧独立资金账目（`sm_economy`）**：存于 `_okh_meta._economy` 并与 `stat_data.silver` 在 `r1` 双向同步，`r1` 共同旅费默认 `1200` 银（12 金 00 银），`r2` 个人生活费首次进入时懒初始化为 `8600` 元（内部按整数分核算），跨界与回看零收支、无每日自动扣费；支持问价不扣、实付交易、合并时段结算（自动排除已付/包餐/免单/自带干粮，防重复扣款）、余额不足拦截（不凭空负债、保留原款原物）、专项研究款独立子账户（不计入可用旅费）、委托预付/尾款/多人分成核算与旧物按唯一 `itemId` 防重复出售；近端台账与 `getUiOverlay().economy` 按场域严格隔离。
   - **四人双侧私人记录与日记 `C+B` 队列（`sm_diary` · `D66/D67/D69/D70`）**：为四人在 `r1`/`r2` 建立各自独立载体，随楼零请求积累带 `realm`/来源版本/日期/知情边界的素材；支持 `C` 低频合批按日期与知情边界隔离分组、`B` 首次翻阅缺页按当时材料补写（旧页严格屏蔽晚于该页日期的新事实并校验正文锚点）、已写页固定保存且重复翻阅零写盘零请求、阅读进度仅开放实际读到页的最小知情、玩家随时开关 `autoPrewrite`（关闭后保留既有页与素材，主动翻阅仍可补写）、换版/删楼/断联按分支撤回，并完整接入 `sm_resume` 跨聊天续玩迁移。
   - **第二批五则密封代表事件（`e47` / `e_chip` / `e123` / `e03` / `e130`）**：覆盖北境委托分账、霜叶谷工坊挑片、温泉镇澡票/生活互动与现代旧本子/借笔记批注记录交互，全部经 `okh_sp1:` 密封（全卡 JSON 零明文剧透），每则具备独立前因门禁与反例边界。

9. **全六卷 36 则密封群像事件库与声明式分卷目录（`v0.8` · `sm_event_catalog` + `sm_events` + `build_sealed_pack`）**：
   - **全六卷均衡覆盖（6 卷 × 6 则 = 36 则）**：在既有 9 则代表事件（`e54/e60/e61/e79/e47/e_chip/e123/e03/e130`）基础上扩充至覆盖《设定 09》全部六卷的 36 则精选事件——卷 01（`e54/e60/e61/e47/e03/e53`）、卷 02（`e79/e73/e74/e77/e85/e86`）、卷 03（`e89/e94/e95/e101/e107/e108`）、卷 04（`e_chip/e123/e130/e114/e119/e122`）、卷 05（`e138/e145/e146/e147/e150/e160`）、卷 06（`e161/e162/e166/e179/e180/e181`），全部 2～3 句留白起笔简报统一编入 `okh_sp1:` 密封载荷，编译态脚本与卡面 JSON 零明文泄露。
   - **表驱动精准门禁与串联/互斥防线**：`sm_event_catalog.js`（仅依赖 `sm_schema`）统一校验所在场域（`r1`/`r2`/`any`）、幕次范围、所需人物在场守卫（`_isCharExcluded`）、相恋实证前提（`bondEvents` / `pair_<char>_<realm>` / `datingC*` 且不跨界串通，兼顾 `e94/e107` 亲情双轨）、第 6 卷守夜余波幕次与当地知情（联动 `sm_story.c1Aware`）、同次谈话严格互斥组（`e53/e146` 双向锁）、前置串联核实（`e73→e85`、`e74→e86`、`e138→e160`）与 `e161/e181` 禁无据推断重争执；支持数字编号归一（`'54'` ↔ `'e54'`）与 `previewTurnEvents({ includeCatalogMeta: true, volume })` 只读无剧透清单查询，随 `MESSAGE_SWIPED` 换版完整撤回。

---

## 五、本地验证命令

```sh
node state/scripts/check_deps.cjs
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
node frontend/test_a07.cjs
node state/test_a08.cjs
```

---

## 六、变更记录

| 修改时间 | 模块 | 状态 | 修改理由 |
|---|---|---|---|
| `2026-12-26 11:25` | `sm_flow`, `sm_guard`, `test_v11`, `W01/W02/W03/W09`, `README` | `active` | 完成 `1.1.0` R26 后端与世界书 5 项缺陷收口：① `W01` 卡面尾句限定正文收住，解除与 `<okh_sparks>`/`<okh_whisper>` 尾块字面冲突；② `W09/build_w09.cjs` 为 7 条含 `/.../` 正则关键词的静态条目补齐顶层与 `extensions.use_regex: true` 并接入 `W09/test_w09.cjs` 断言；③ 精炼 `W02`/`W03` 冗余修饰压低高密度同场 Token 预算（保留 R25 性格反差、互动火花与原图锚点）；④ `sm_flow.js` 补齐 `D51` 凝神 `timeText`/`dateText` 时钟昼夜优先判定、自动日记取消 2 人截断支持 4 人全采集、升级无剧透短称谓/粗体/前置神情括号识别及纯对白摘要去标签净化；⑤ `sm_guard.js` `_writeMessageText` 保留多模态数组型 `msg.content` 中的 `image_url`/`image` 非文本块 |
| `2026-12-26 00:22` | `sm_flow`, `test_v11`, `W01/W02/W03/W06`, `README` | `active` | 完成 `1.1.0` R25「防照单念衣着 / 防开会式排排报数 + Show Don't Tell 隐藏心声」升级：① 升级 `sm_flow` `<okh_whisper>` 台账契约，明确前台默认隐藏仅作暗流锚定（要求正文把情绪演成神态/停顿/肢体/拌嘴而非靠心声剧透），保持 `120～260` 字、1～2 段、「角色名：」按人设性格/口吻/傲气与思维习惯直写及 ①承上/②当下/③启下三层结构，兼容 `</content>` 与黑箱预设，同步升级 `test_v11.cjs` 组 7 断言；② 升级 `W01/W02/W03/W06` 场面调度、两界八条角色心智/全案与 `06.02` 横向友谊张力，全量刷新 `SHA256SUMS.txt` 与 `W09/dist` 确定性编译产物 |
| `2026-12-25 22:24` | `sm_flow`, `test_v11`, `README` | `active` | 按 TT 酒馆 2.5.0 实机反馈升级 `<okh_whisper>` 台账契约至 `120～260` 字（1～2 自然段、同场多角以「角色名：」分段起手、承上/当下/启下三层桥接、兼容 `</content>` 后与黑箱正文独立输出，零 `SPOILER_RE` 与零 13 禁用词），同步在 `test_v11.cjs` 组 7 补齐篇幅/三层结构/防剧透/零禁词断言 |
| `2026-12-25 21:08` | `sm_flow`, `sm_crystal`, `sm_schema`, `sm_parse`, `sm_rules`, `sm_lore`, `sm_guard`, `sm_resume`, `sm_adapter`, `build_sealed_pack`, `build_state_script`, `check_deps`, `test_v11`, `test_a08`, `README` | `active` | 完成 `1.1.0` 后端全线 8 项交付并升至 20 模块单向拓扑（`STATE_VERSION = '1.1.0'`，纯代码体积上限按 20 模块防 Base64 混入上调至 `520 KiB`）：① 新增第 20 模块 `sm_flow`（游玩流转桥接器）并在 `hostWin.__OKH_STATE__` 暴露 `getWatchStoryBridge` / `runWatchStoryCommand` / `setTurnPrefs` / `getTurnPrefs`，扩展 `getUiOverlay` 返回 `profile` 与 `turnPrefs`（严守公开 `stat_data` 14 根键）；② 修复 `sm_crystal` 查看成片后断魔收起投影被误判 `failed` 缺陷，兼容 `[延时留影冰晶片]` 并剥离 `<okh_whisper>`/`<okh_sparks>`；③ 在 `okh_sp1:` 密封新增 `watchStoryUi` 与 `actProgressionHints`，打通 `storyAction`/`storyOps` 六幕推进桥（Act 1–3 桥接零敏感字样）；④ 落地日记 3 轮自动沉淀素材队列与正文翻阅接触高优/已读触发；⑤ 补齐 `items` 期末速查、字符串简写与按名去重更新；⑥ 接通 `specialFund`/`soldItems`/`economyOps`/`opportunityOps`/`opportunity.*` 条件桥；⑦ 落地 `<okh_whisper>`（`dist >= 4` 裁剪）与 `<okh_sparks>`（全历史剥离）开关注卸与防误触清洗；⑧ 在 `_okh_meta` 增设稀疏 `_profile` 双侧隔离槽（`D14` 亲密笔记 + `D99–D102` 负伤/技能/凭证）并接通跨聊续玩；新增 `test_v11.cjs`（`8/8`）并同步串联 `test_a08.cjs`（27 套总集） |
| `2026-12-25 20:22` | `sm_env`, `sm_guard`, `sm_adapter`, `test_v08`, `README` | `active` | 完成 TT 酒馆 2.5.0 + 浪潮预设真机抓包（`llm-api-1281.request.json`）S1-TT 挂钩修复：① `sm_env` 为 `onHostEvent` / `onHelperEvent` 补齐缺失 `eventTypes` 全大写转小写 snake_case 回退（保持 `mag_variable_*` 原样）、`tavern_events` 映射优先与 `eventMakeLast` 末位注册；② `sm_guard.onPromptReady(eventData, extraDryRun)` 扩展兼容 `eventData.chat` / `messages` / `prompt`（数组）/ `tools` 及 `(data, dryRun)` 双参，多钩子同载荷幂等清洗并合并审计防膨胀；③ `sm_adapter` 在宿主与助手双总线挂接 `CHAT_COMPLETION_PROMPT_READY`、`GENERATE_AFTER_DATA` 与 `CHAT_COMPLETION_SETTINGS_READY`（helper 总线走 `makeLast=true`，兼顾浪潮搬运前洗 `messages` 与搬运后洗 `tools`）并在 `stop()` 零残留解绑；④ `test_v08.cjs` 扩充至 `10/10` 覆盖全部 S1-TT 对抗路径 |
| `2026-12-25 19:40` | `build_state_script`, `sm_adapter`, `test_a08`, `test_v08`, `README` | `active` | 完成 `1.0.0-v09` 最终合拢状态机步骤 A 收口：① `build_state_script` 与 `sm_adapter` 统一升版至 `1.0.0-v09`，汇总 19 模块单向拓扑、全六卷 36 则密封群像事件库及 TT 酒馆 S1（`{{user}}`/`{{char}}` 宏替换 + CRLF + 浪潮 `eventData.tools` 剥离与 500 楼 O(1) 探针热路径优化）/ S2（无外部 MVU 下 `r2` 密封速查与 `_.add/set('rmb')` 自动结算）两项真机后端修复；② `test_a08.cjs` 正式串联纳入 `state/test_v08.cjs` 与 `frontend/test_v09.cjs`（全工程 25 套自动化回归总集：24 子套件 + 总验收）并放行 `1.0.0-v09` 与 19 模块，`check_deps` / `test_v08` / `test_a03` 全绿 |
| `2026-12-25 19:28` | `sm_guard`, `sm_env`, `sm_parse`, `sm_economy`, `sm_schema`, `sm_lore`, `build_sealed_pack`, `test_v08`, `README` | `active` | 完成 TT 酒馆实机抓包两项高优后端修复（S1 + S2）：① **S1 跨场域静态块宏替换与工具包装剥离**：`sm_env` 新增 `getUserName()`/`getCharName()`，`sm_guard` 升级支持 `{{user}}`/`{{char}}` 宏替换、CRLF 换行、非空白前缀锚点与 `eventData.tools`（如浪潮预设 `wave_context_reference` 嵌入式消息数组及纯文本说明）剥离清洗，经 `llm-api-1280.request.json` 真实载荷复放验证 `r1` 静态块归零且 `r2` 正文与工具 JSON 结构完好；② **S2 无外部 MVU 下 `r2` `rmb` 内联自动结算**：在 `build_sealed_pack` 密封 `r2EconomyLabels` 补充 `varHintLine`（保持编译态脚本与 `r1` 零明文现代货币词），`sm_schema`/`sm_parse`/`sm_economy`/`sm_lore` 打通 `_.add('rmb', delta)`/`_.set('rmb', val)`（仅 `r2` 生效、支持小数与单位后缀、防余额不足负债与重复令牌双扣，保持 `stat_data` 14 根键不变）；`test_v08.cjs` 扩充至 `9/9`、19 模块 `check_deps` 全绿（`418,990 B < 420 KB`，含字面锚点 O(1) 短路使 500 楼热态 P95 保持 `59.5 ms < 150 ms`） |
| `2026-12-25 19:18` | `sm_event_catalog`, `sm_events`, `sm_rules`, `build_sealed_pack`, `build_state_script`, `check_deps`, `test_v08`, `test_a03`, `test_v06`, `test_v07`, `test_a08`, `README` | `active` | 完成 `v0.8 群像事件库扩充`：① 新增第 19 个模块 `sm_event_catalog`（仅依赖 `sm_schema`）以声明式表驱动覆盖《设定 09》全六卷共 36 则代表事件（每卷 6 则，完整保留既有 9 则）的全部场域/幕次/在场/相恋/守夜余波（含已交接与断联拦截）/互斥组（`53/146` 含 `withdrawn`/`blockFlags` 防死锁）与串联链（`73→85`、`74→86`、`138→160`、`161/181`）门禁；② 在 `sm_rules._applyBondEvents` 补记结缘来源场域 `realm` 配合有效场域（含转场收尾楼）严防跨场域恋情串通；③ 将全部 36 则 2–3 句留白起笔简报统一密封入 `build_sealed_pack.cjs` 的 `okh_sp1:` 载荷（全零明文剧透/零现代货币明文/零 13 项禁用词/零 HTML5 逃逸）；④ 在 `sm_events` 接入编号归一、分卷筛选与无剧透 `includeCatalogMeta` 查询；⑤ 新增 `test_v08.cjs`（`7/7`）并同步兼容 `check_deps`（19 模块全绿，脚本 `408,141 B < 420 KB`）及 `test_v06`/`test_v07`/`test_a03`/`test_a08` |
| `2026-12-25 18:04` | `build_state_script`, `sm_adapter`, `test_v07`, `test_a08`, `test_v06`, `check_deps`, `build_sealed_pack`, `sm_economy`, `sm_diary`, `sm_events`, `sm_lore`, `sm_story` | `active` | 完成 `v0.7 (1.0.0-v07)` 状态机合拢就绪：① 统一升级状态机版本号至 `1.0.0-v07`；② 将 `r2` 资金显示标签迁入 `okh_sp1:` 密封载荷并在 `check_deps.cjs` 增设明文现代货币词拦截，修复 `r2Seed` 自设初始额优先、作者台 `getEconomySnapshot()` 契约字段、同名旧物精准移出、`sm_diary` 跨场域/跨角色隔离与 `e123` 在场守卫；③ 新增 `state/test_v07.cjs`（500 楼全生态压测、MVU 清理态冷启动/跨聊续玩与 `0.4.0-a08`/`0.5.0-b04`/`0.8.0-v05` 旧档升级 `1.0.0-v07` 无损迁移）并在 `test_a08.cjs` 正式串联 `test_v06`、`state/test_v07` 与 `frontend/test_v07` |
| `2026-12-25 18:02` | `sm_economy`, `sm_diary`, `sm_events`, `build_sealed_pack`, `sm_schema`, `sm_story`, `sm_resume`, `sm_rules`, `sm_lore`, `sm_adapter`, `check_deps`, `build_state_script`, `test_v06`, `test_a03` | `active` | 完成 `v0.6 内容与生活生态` 状态机三大模块（升级至 18 模块单向耦合拓扑与版本号 `0.8.0-v06`）：① 新增 `sm_economy`（旅费资金账目器）落地两界独立资金、实付/合并去重结算、余额不足防负债、专项研究款子账户、委托预付/尾款/多人分成、旧物按 `itemId` 防重卖及按场域隔离台账与怀表 `economy` 摘要；② 新增 `sm_diary`（私人记录队列器）落地四人双侧独立载体、零请求积素材、`C+B` 防未来污染补写、重复翻阅零写盘、阅读最小知情、`D70` 预写开关、换版/断联分支撤回与跨聊天续玩迁移；③ 在 `build_sealed_pack` 与 `sm_events` 扩展第二批 5 则密封代表事件（`e47/e_chip/e123/e03/e130`）；`check_deps` 18 模块全绿、`test_v06`（`6/6`）及全部既有 `state` 回归套全绿 |
| `2026-12-25 14:02` | `build_state_script`, `sm_adapter`, `test_a08`（联动前端 `v0.5`） | `active` | 完成 `v0.5 演出与美术` 全部任务 `P01—P04`（锁定双体量候选版本 `0.8.0-v05`）：① 状态机脚本版本号统一对齐 `0.8.0-v05` 并与前端 `okh_ui_host.readRealm` 实时联动驱动双侧演出切换与回退卸载；② `test_a08.cjs` 接入 `frontend/test_v05.cjs`（`6/6`），同一固定候选构建双次完整确定性打包并串联通过全工程 20 套自动化回归总集与 Chromium 五视口实测 |
| `2026-12-25 12:34` | `sm_story`, `sm_schema`, `sm_memory`, `sm_rules`, `sm_lore`, `sm_resume`, `sm_adapter`, `check_deps`, `test_v04`, `test_a08` | `active` | 完成 `v0.4 双界与主线` 全部任务 `M01—M04`（锁定候选卡 `0.7.0-m04`）：① 新增第 16 模块 `sm_story`（六幕主线演进器），落地双侧独立现场存档、第二幕两步切换与 `D44/D45/D91` 守卫、第四幕亲自唤醒本局回归与平稳→衰退分步、第四幕怀表回响与第五幕安全夜晚限次凝神（含换界取消/换版/冷启动/跨聊续玩恢复）、双线独立观察与 `D53` 预警边界、单侧独立线索查证、第六幕交接三要件与 `D60/D61` 轮替、两边安顿四步渐淡与 `D65` 末次同步及 `D63/D64` 断联暂停续玩；② `check_deps.cjs` 扩充至 16 模块全绿，`test_v04.cjs`（`6/6`）与全工程 19 套自动化回归总集及 Chromium 联调全绿 |
| `2026-12-25 12:08` | `sm_events`, `build_sealed_pack`, `sm_schema`, `sm_rules`, `sm_lore`, `sm_guard`, `sm_adapter`, `check_deps`, `test_v03`, `test_a08` | `active` | 完成 `v0.3 事件与关系` 全部任务 `C01—C04`（锁定候选卡 `0.6.0-c04`，同步合入妮丝霜叶谷冬装 6 情绪立绘与室外/室内切装）：① 新增第 15 模块 `sm_events`（群像事件调度器），落地稀疏 `_events` 同源机会合并去重、`D32` 拒绝改期保原约与取消不删未退票、第 `54/60/61/79` 四则代表事件独立门禁与密封留白起笔、`D39/D40` 玩家主动旁场转镜/多楼追问/接回主视角与私话隔离、`D41` `C` 类主动跳时单次停顿放行、`D12/D29` 同事件跨楼防刷分与换版单次重结及 `D38` 追求者幕后底线硬拦截；② `check_deps.cjs` 扩充至 15 模块全绿，`test_v03.cjs`（`6/6`）与全工程 18 套回归总集及 Chromium 浏览器实测全绿 |
| `2026-12-25 09:45` | `sm_calibrate`, `sm_resume`, `sm_memory`, `sm_lore`, `sm_guard`, `sm_env`, `sm_adapter`, `test_b02`, `test_b03`, `test_b04`, `test_a08` | `active` | 完成 `v0.2` 剩余全部任务 `B02—B04`（锁定候选卡 `0.5.0-b04`）：① 新增第 13 模块 `sm_calibrate`（记忆手动校准器），实现 `D71` 无剧透可见记忆筛选、旧书市改期同步 `todos`、无原楼看海补录 `0` 楼锚点重放、差异预览与一键撤销栈；② 新增第 14 模块 `sm_resume`（跨聊续玩衔接器）与 `sm_env` 首楼原子改写/回滚接口，通过 `D36`「第二幕的空椅子」首轮 `"好。"` 无插件接话、连续二次换聊按原始出处唯一去重及五类失败保护；③ 优化 `sm_memory` 当轮最新发言焦点权重与 `sm_guard`/`sm_lore` 定长扫描窗口，通过 `B04` 20/100/500 楼长聊清理与恢复基准（500 楼 MVU 清理体积缩减 `87.7%`，17 套自动化回归总集与 Chromium 四视口实测全绿） |
| `2026-12-25 08:12` | `sm_memory`, `sm_schema`, `sm_parse`, `sm_rules`, `sm_lore`, `sm_adapter`, `test_b01` | `active` | 完成 `v0.2` 首项任务 `B01`（事实记忆来源、人物知情与双界时序隔离，构建版本 `0.5.0-b01`）：① 新增第 12 个模块 `sm_memory`（长期记忆归档库），实现 `todos` 承诺自动衍生、`_.insert('memories', ...)` 归档、愿望句拦截与行内/整楼旁场 `'user'` 受众自动剥离；② 在 `_route` 引入不依赖楼号的 `switchCutSeq` / `unlinkCutSeq` 单调切点，落地 `D44/D45` 第二三幕跨界旧约回忆与切后防偷补及 `D63` 断联冻结；③ 实现 `0` 楼跨分支个人收藏持久化（脱离分支标 `detached: true` 且零回流正文）；`test_b01.cjs`（5/5）与全工程 14 套回归总集全绿 |
| `2026-12-25 07:22` | `sm_parse`, `sm_lore`, `sm_adapter`, `build_ui_card`, `test_mvu`, `test_a08` | `active` | 补齐双宿主兼容 MVU 自动变量更新闭环：① 新增 `sm_parse`（变量回执解析器）零 `eval` 宽进严算解析 `<UpdateVariable>`、带符号增量、中文角色名归一与结缘凭据种子；② 在 `sm_lore` 接入遵循「上故事现场、下期末速查」按场域隔离的动态台账并同步裁剪 `>= 6` 楼前旧 `<UpdateVariable>`；③ 在 `sm_adapter` 实现无 MVU 宿主自动落盘、外部 MVU 同装防二次双扣/防脏键及清理区单次编辑级联重放；④ 新增 `test_mvu.cjs`（5/5）并升级 `test_a08.cjs` 为 10 轮真实 `<UpdateVariable>` 全自动结算基准（13 套回归总集全绿，本卡额外请求 `0` 次、热态本地 P95 `14.058 ms`） |
| `2026-12-25 02:42` | `build_state_script`, `sm_crystal`, `sm_adapter`, `test_a08` | `active` | 完成 `A08`（`V10`）首版综合验收与 `A07` 浏览器多视口联调复检：① 补强 `sm_crystal` 对「短咏唱稳住导魔纹路+点亮成片」及无未封存限定时 `<Memory>` 成片记录的识别；② 锁定候选卡版本 `0.4.0-a08`（双次干净构建 PNG SHA-256 一致），新增 `test_a08.cjs` 串联复验 12 套回归总集并产出 10 轮短聊对比基线报告（本卡额外请求 `0` 次、单轮均值净增 `+4` 字、热态 P95 `18.288 ms`） |
| `2026-12-25 02:05` | `sm_locator`, `sm_schema`, `sm_rules`, `sm_adapter`, `test_a06` | `active` | 完成 `A06`（`V07`、`V08`）及深度复检：① 新增 `computeAssistantChainDigest` 全链滚动指纹，兼容 MVU 清理中间旧楼变量后的冷启动保持与上游编辑失效重建；② 新增 `createUpdateTicket` 世代锁、`adoptedOrigins` 分支溯源采纳、冷启动空尾楼水合及换版静止期局部漂移还原；`test_a06` `7/7` 全绿 |
| `2026-12-25 00:58` | `sm_crystal`, `sm_rules`, `sm_lore`, `sm_env`, `sm_adapter`, `test_a05` | `active` | 完成 `A05`（`V06`）留影事件状态闭环与 `A04` 深度复检：① 新增 `sm_crystal` 四态核定、愿望/反事实警告剥离、无据成片硬拦截与次轮纯中文事实同步；② 独立拆出 `sm_env` 酒馆宿主连接器；③ 修复 `sm_guard` 按真实 `user/assistant` 对话轮距裁剪远期 `<status_bar>` 以保护顶层 `system` 契约，并兼容未闭合旁场注释；`check_deps` `10/10`、`test_a05` `7/7` 全绿 |
| `2026-12-25 00:56` | `build_sealed_pack`, `sm_store`, `sm_inject`, `sm_schema`, `sm_rules`, `sm_lore`, `sm_guard`, `sm_adapter` | `active` | 完成 `A04`（`V05`）动态反向注入与剧透隔离：① 新增密封动态世界书运行时解码与 14 类门禁/知情二级裁剪路由（与 `W09` 真源全分幕等价）；② 拆分公开 `stat_data` 与并列内部 `_okh_meta` 双槽，杜绝 MVU 副请求携带内部字段；③ 实现单飞世代提示注入桥、换版父楼因果回退、玩家拒聊即时撤回 `08.01`、转场收尾保原界、入第二场域剥离 24 条原场域静态块、双管道静态去重、旁场与远期状态栏清洗及主/副请求脱敏审计；`check_deps` 8/8、`test_a03` 9/9、`test_a04` 10/10 全绿 |
| `2026-12-25 00:06` | `sm_schema`, `sm_rules`, `sm_adapter` | `active` | 深度复检加固：① 新增 `parentDigest` 上游全链路溯源校验（解决上游楼层换版或改字时下游已建档楼层残留旧分支状态的隐患，且支持切回原分支无损恢复）；② 加固 `_parseExplicitFloorId` 拦截 `null`/空串/布尔值被 `Number()` 误判为 `0` 楼；③ 新增 `okh:state-updated` 落盘广播通知剧场怀表即时刷新；`test_a03` 扩充至 9/9 通过 |
| `2026-12-24 23:32` | `sm_locator`, `sm_store`, `sm_schema`, `sm_rules`, `sm_adapter` | `active` | 完成 `A03` 状态初始化、有效消息/分支识别、系统尾楼隔离及 MVU 整表/增量校验边界，通过 `check_deps` 与 `test_a03`（`V03`、`V04`）无头回归测试 |
