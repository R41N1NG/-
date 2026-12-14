# 方向 B · 角色事件后成长与好感截断变化专项定稿

> **定稿时间**：2026-12-09 05:21（2026-12-09 08:55 复查补齐离队/危机互斥守卫与防双弹边界）
> **状态**：已确认定稿（生效）
> **设计原则**：双轴聚焦（① 经历重大事件后的正向心智成长；② 跨过好感截断节点的互斥区间变化），全部遵循《写作指导.md》四段式导演卡结构（处境与心态定调 / 言语与人前人后反差 / 具象微动作与矛盾张力 / 硬性互动边界），保有原有人设风骨，严禁沦为附庸工具人，零新增存档字段。

---

## 一、预注入引擎扩展

在 `奥森德/scripts/build_worldbook.cjs` 与 `奥森德/src/app/okh_app_worldbook.js` 中补齐两项角色好感截断谓词：
- `minAffection` / `maxAffection`（整型 `0..100`，归属 `npc` 规则）：读取 `npc.values.affection`，跨过 `40 / 70 / 90` 档位时自动卸载旧档并挂载新档；若好感回落或角色沉沦至 `stage === 3`（`maxStage: 2` 失效），立即卸载不与黑暗阶段冲突。
- `_isNpcExited` 统一离队卸载：凡 `maxStage <= 2` 的正向条目，在角色永久离队/流落（`eileen_returned_capital`、`nise_fled_casino`、`aurora_purged_with_baron`、`isna_captured_ed`、`gulan_departed && !monitored`）时自动卸载；`eileen_purge_triumph` 增加 `!eileen_betrothed` 以在缔结婚约后被 `eileen_betrothed_partner` 无缝替换。
- `calmOnly` 危机暂停守卫：角色处于被俘囚禁、真血失控摇曳期、血契未除/荒原求救、赌债受制、山庄受扰/夜侍或孤儿院断炊忍辱期时，暂停挂载日常温情向好感截断卡与成长卡，待危机解除自动恢复。

---

## 二、主轴 ①：经历事件后的成长导演卡（6 组）与高光事件（2 项）

全部存放于 `奥森德/src/preinjected-worldbook/04_角色成长与好感截断.md`（`constant: false`、`depth: 3`、关键词按需触发；妮丝已有 `nise_casino_redeemed` 不重复）：

| 序号 | 包 ID | 解锁条件 | 核心成长跨度 |
| :--- | :--- | :--- | :--- |
| 1 | `gulan_blood_stabilized` | `npc: "gulan"`, `maxStage: 2`, `npcFlags: ["gulan_pure_bond_done"]` | 三夜守夜稳住龙血反噬后，不再向晚辈隐瞒隐疾硬扛 |
| 2 | `gulan_peer_master` | `npc: "gulan"`, `maxStage: 2`, `worldFlags: ["arrived_oakhaven"]`, `minPlayerTier: 4` | 主角踏入 IV 阶宗师后，由护雏严师转为平视并肩的同阶武者 |
| 3 | `isna_seal_cleansed` | `npc: "isna"`, `maxStage: 2`, `npcFlags: ["isnaMudSealCleared", "!isna_fallen_orc"]` | 拔除兽人血契后保留兽人恐惧阴影，戒掉孤身逞强，认准小队归宿 |
| 4 | `aurora_freed_growth` | `npc: "aurora"`, `maxStage: 2`, `npcFlags: ["aurora_left_manor", "!aurora_purged_with_baron"]` | 脱离领主山庄契约重压后，温婉本色不变但不再遇事低头揽责硬扛 |
| 5 | `cecilia_sanctuary_restored` | `npc: "cecilia"`, `maxStage: 2`, `worldFlags: ["baron_purged"]` | 截留粮药发还后卸下孤儿院断炊梦魇，重拾清朗温润修女长气度 |
| 6 | `eileen_betrothed_partner` | `npc: "eileen"`, `maxStage: 2`, `worldFlags: ["baron_purged", "player_barony_granted"]`, `npcFlags: ["eileen_betrothed"]` | 缔结婚约留驻边城，保有兰开斯特名门体面并与主角共理边城 |

### 配套一次性高光事件（`okh_app_data.js` · `mode: 'result'`）
1. **`gulan_master_acknowledgement`**：已抵城、非流亡期、`playerState.tier >= 4`、古兰在队空闲（`!npc.activity`）且未离队/被俘、`stage < 3`、非 `deep_night`，同处 `training_grounds`（白昼收剑文案）或 `inn`（室内擦剑检视气机文案，避免室内挥重剑穿帮） → `affection +3`、`npcFlags.gulan_master_ack_done = true`。
2. **`aurora_new_chapter`**：已抵城、非流亡期、`aurora_left_manor`、空闲（`!npc.activity`）且 `stage < 3`、`!aurora_purged_with_baron`、非 `deep_night`、同处 `inn` 或 `church`（若 `affection >= 90` 且 `aurora_shared_debt_vow` 尚未完成则先礼让誓约互动，防同轮双弹；台词兼容谈判离职与平叛解救双路线） → `affection +3`、`npcFlags.aurora_new_chapter_done = true`、移除 `trait_timid_yield` 标签。

---

## 三、主轴 ②：好感突破节点的截断变化（8 组互斥区间导演卡）

按各角色开局初始好感严格去重（古兰/妮丝初始 `70`，起始档已由基础卡覆盖，90+ 已有信物羁绊包），所有截断包均要求 `maxStage: 2`：

| 角色 | 开局好感 | 截断包 ID | 好感区间与互斥守卫 | 阶段定位与红线 |
| :--- | :---: | :--- | :--- | :--- |
| 伊丝娜 | `60` | `isna_aff_70_intimate` | `minAffection: 70` + `playerTags: ["!bond_isna_90"]` | 70 亲密档：卸下流浪戒备但仍爱嘴硬试探，守住定情红线直至交付吊坠 |
| 奥萝拉 | `50` | `aurora_aff_70_intimate` | `minAffection: 70` + `playerTags: ["!bond_aurora_90"]` | 70 亲密档：卸下客套拘谨，独处愿轻声倾诉依赖，仍守礼克制直至交换银戒 |
| 塞西莉亚 | `20` | `cecilia_aff_40_friendly` | `40 ~ 69` | 40 友好档：信赖盟友，愿吐露修道院实情，严守圣职距离零暧昧 |
| 塞西莉亚 | `20` | `cecilia_aff_70_intimate` | `70 ~ 89` | 70 亲密档：凡心悸动与贞洁誓愿拉扯，含羞克制守住最后底线 |
| 塞西莉亚 | `20` | `cecilia_aff_90_love` | `90 ~ 100` | 90 爱恋档：卸下赎罪符号的清澈托付，人前保有修女长端庄仪态 |
| 艾琳 | `0` | `eileen_aff_40_friendly` | `40 ~ 69` | 40 友好档：收起王都俯视官腔，平视认可小队实力，保持公事礼数 |
| 艾琳 | `0` | `eileen_aff_70_intimate` | `70 ~ 89` | 70 亲密档：流露名门千金的克制在意与护短，坚守贵族分寸底线 |
| 艾琳 | `0` | `eileen_aff_90_love` | `90 ~ 100` | 90 爱恋档：认定并肩终身伴侣，外冷内热、私下卸下防备但不失名门体面 |
