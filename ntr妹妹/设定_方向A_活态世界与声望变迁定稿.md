# 方向 A · 活态世界与声望变迁专项定稿

> **定稿时间**：2026-12-08 09:11（2026-12-08 18:16 增补第五节日常节律定稿；2026-12-09 08:55 复查加固边界与措辞）
> **状态**：已确认定稿（生效）
> **设计原则**：奥卡姆剃刀原则（系统做减法、零冗余数值条、100% 锚定现有后台真源字段与已建档 8 处地点 / 11 位角色，消除静态世界书与已结算世界态的穿帮，接通悬空恩怨标签）。

---

## 一、明确裁撤的冗余范围（不做清单）

1. **不新增城镇声望值 / 派系好感表**：直接复用 `world.tags.player` 中的现成公会阶位标签（`guild_novice` ~ `guild_mithril`）、`world.playerState.tier`（`2`/`3`/`4` 阶）、以及现有 `world.flags` 与恩怨标签（`tag_balak_grudge`、`tag_lord_grudge`）。
2. **不新增原著外地点、店铺或随机路人刷街事件**：全部落点限定在既有地点与已建档势力。
3. **不重复 `bloody_arena` 7 日戒严世界书包**：`okh_app_adapter.js` 已按 `daysPassed < 7` 精确播报剩余戒严天数，避免布尔标记在满 7 日后无法自动卸载导致失真。

---

## 二、预注入引擎最小扩展

在 `奥森德/scripts/build_worldbook.cjs` 与 `奥森德/src/app/okh_app_worldbook.js` 中补齐两项声明式解锁谓词（仅读现成状态，不增存档字段）：
- `anyPlayerTags`：任一标签命中 `world.tags.player` 即通过（支持 `!` 取反前缀），用于合并判定 `guild_gold` / `guild_mithril`。
- `minPlayerTier`：校验 `(world.playerState?.tier ?? 2) >= pack.minPlayerTier`，用于主角踏入 IV 阶宗师时的全局气机反馈。
- `fallbackKeysOnly`：当条目以角色标记（如 `aurora_left_manor`）作为世界态势判定条件时，回退拼接仅按自身场景/人物关键词触发，不因该角色在旅店同地而误注入。

---

## 三、第一层：动态场景与声望覆写包（`03_世界态势与场景变迁.md`）

全部采用 `constant: false`（关键词按需触发）、`position: "at_depth"`、`depth: 3`，在对应世界态达成后自动覆写基础世界书（`depth: 4/6`）中过期的开局设定，回档时自动卸载。

| 序号 | 包 ID | 解锁条件 | 触发关键词范围 | 核心覆写意图 |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `orc_camp_ruins` | `worldFlags: ["orc_camp_destroyed"]` | 黑兽人营地、兽人据点、前哨营地、荒原前哨、黑兽人、千夫长、克罗格 | 覆写条目 07/30/31：前哨化为焦黑废墟，克罗格与驻军全灭无活口 |
| 2 | `manor_purged_knights` | `worldFlags: ["baron_purged", "!player_barony_granted"]` | 领主山庄、领主府、领主宅邸、山庄、伯爵、雷蒙德 | 覆写条目 05/26/27：雷蒙德伏诛、客卿退散，山庄由狮鹫骑士团军管查封 |
| 3 | `manor_purged_barony` | `worldFlags: ["baron_purged", "player_barony_granted"]` | 领主山庄、领主府、领主宅邸、山庄、伯爵、雷蒙德、男爵 | 覆写条目 05/26/27：同上清算态，并体现 `{{user}}` 与艾琳定婚获封附庸男爵礼遇 |
| 4 | `casino_post_purge` | `worldFlags: ["baron_purged"]` | 地下赌场、赌场、金碧赌场、黑巨汉、巴拉克、打手 | 覆写条目 06/28/29：失去伯爵庇护后巴拉克三人组卷款避祸潜逃，地下赌厅停摆 |
| 5 | `church_post_purge` | `worldFlags: ["baron_purged"]` | 圣辉大教堂、晨曦修道院、教堂、修道院、孤儿院 | 覆写条目 04 困境段：骑士团清库发还教会拨款与冬春粮药，不再受领主拿捏 |
| 6 | `casino_balak_grudge` | `worldFlags: ["!baron_purged"]`, `playerTags: ["tag_balak_grudge"]` | 地下赌场、赌场、金碧赌场、黑巨汉、巴拉克、打手 | 接通悬空标签：夜盗借据后暗哨收紧，巴拉克收起假笑阴冷盯防，拒绝赌桌优待 |
| 7 | `manor_lord_grudge` | `fallbackKeysOnly: true`, `worldFlags: ["!baron_purged"]`, `npc: "aurora"`, `npcFlags: ["aurora_left_manor"]` | 领主山庄、领主府、领主宅邸、山庄、伯爵、雷蒙德 | 接通 `tag_lord_grudge`：迫于宗师威慑放人离职后，伯爵暗怀记恨、门卫冷硬盘查 |
| 8 | `grand_tier_2_refugees` | `worldFlags: ["grand_tier_2", "!ed_revealed"]` | 圣辉大教堂、晨曦修道院、教堂、修道院、荒原、城外、城门 | 补充终局前夕实感：近郊浅林反常无兽，远郊流民伤员涌入大教堂回廊避难 |
| 9 | `prestige_town_silver` | `worldFlags: ["arrived_oakhaven"]`, `playerTags: ["guild_silver"]` | 断剑酒馆、断剑与麦酒、酒馆、商业街、市井、城门、卫兵、掌柜 | 白银小队声望：摘掉底层生面孔标签，酒馆商铺与卫兵查验多留客气 |
| 10 | `prestige_town_gold` | `worldFlags: ["arrived_oakhaven"]`, `anyPlayerTags: ["guild_gold", "guild_mithril"]` | 断剑酒馆、断剑与麦酒、酒馆、商业街、市井、城门、卫兵、掌柜 | 黄金/秘银劲旅声望：边城牌面劲旅，进出哨卡商行均获礼遇，佣兵侧目敬重 |
| 11 | `player_master_demeanor` | `worldFlags: ["arrived_oakhaven"]`, `minPlayerTier: 4` | 断剑酒馆、商业街、城门、卫兵、练武场、演武场、领主山庄、地下赌场、宗师 | 主角 IV 阶宗师排面：寻常卫兵、打手与三阶精锐近身对峙时能感到宗师气机威慑 |

---

## 四、第二层：轻量反插入事件与台账去穿帮

1. **`balak_grudge_warning`（`okh_app_data.js`，一次性 `scope: 'world'` `mode: 'result'`）**：
   - 条件：`arrived_oakhaven && !baron_purged && !balak_grudge_warned && !ruinState?.current && !isEileenFugitive(world) && playerTags 含 tag_balak_grudge`，且玩家踏入 `casino` 或夜间经过 `town`。
   - 结算：置 `worldFlags.balak_grudge_warned = true`，巴拉克带戈尔、鲁克在门廊冷冷点破先前二楼失窃，警告场内已记下暗账并严加盯防、不再提供赌桌优待（与 `canMove('casino')` 通行规则保持一致）。
2. **`squad_gold_acclaim`（`okh_app_data.js`，一次性 `scope: 'world'` `mode: 'result'`）**：
   - 条件：`arrived_oakhaven && !squad_gold_acclaim_done && !inn_arrears && !ruinState?.current && !isEileenFugitive(world) && ['morning','afternoon','night'] && guild_merit >= 120 && playerLocation === 'inn'`。
   - 结算：置 `worldFlags.squad_gold_acclaim_done = true`（未受封男爵时另赠 `inn_free_pass_today = true` 免当晚 5 金宿费；已受封男爵则改为恭敬献上陈酿麦酒道贺）。
3. **爱德 `ask_intel` 动态市井情报池 & `orc_camp_destroyed` 台账单行同步（`okh_app_adapter.js`）**：
   - 爱德每日打听的风声按 `baron_purged`、`orc_camp_destroyed`、`grand_tier_2`/`grand_tier_3`、`bloody_arena`（7 日内）与黄金阶位动态生成，消除伯爵伏诛后仍汇报“领主山庄巡逻队盘查”的静态穿帮。
   - `buildLedger` 在 `orc_camp_destroyed` 为真时补充 1 行荒原态势摘要。

---

## 五、第三层：日常气象、七日城镇节律与断剑酒馆西幻菜谱（2026-12-08 18:16 增补定稿）

零新增存档字段、零弹窗打断，全部由当前天数 `day` 与既有世界标记纯函数推导并输出至 `buildLedger`：

### 5.1 确定性边城气象公式（严格百分比权重）
- 哈希桶公式：`roll = ((Math.imul((day * 2654435761) ^ 0x9e3779b9, 1597334677) >>> 0) % 100)`，均匀映射至 `0..99` 共 100 格，同一游戏日全天连贯不穿帮：
  - `0 <= roll < 45`（**45%**）：`晴朗微风`
  - `45 <= roll < 70`（**25%**）：`多云冷风`
  - `70 <= roll < 85`（**15%**）：`阴雨湿寒`
  - `85 <= roll < 100`（**15%**）：`荒原风沙与薄雾`
  - **地下封闭空间保护**：当身处遗迹副本（`ruinState.current`）或地下赌场（`casino`）时，自动标注「当前身处地下封闭空间，不受地表天光风势直照」，防止室内外气象穿帮。

### 5.2 七日城镇生活节律与主线联动
仅在玩家已抵城（`arrived_oakhaven`）且身处对应地点与时段时注入 1 行：
- **周三白昼（`town` · `morning`/`afternoon`）**：常规为「东境商队入城日」；若 `road_blocked` 或 `grand_tier_3` 为真，自动切换为「商道塌方断绝、商队未能抵城、货栈冷清」。
- **周五夜晚（`inn` · `night`）**：常规为「断剑酒馆麦酒夜」；若处于 `bloody_arena` 7 日戒严期内，自动切换为「戒严余波下酒夜冷清」。
- **周六白昼（`town` · `morning`/`afternoon`）**：常规为「周末街市大集」；若 `grand_tier_2` 为真，自动切换为「受远郊惊兽扰村影响，周末集市摊位稀落」。
- **周日上午（`church` · `morning`）**：常规为「圣辉大教堂主日弥撒」；若 `baron_purged` 为真，自动体现「被截留粮药发还后配给厅热粥麦饼充裕」；若未平叛且 `orphanage_funds <= 0`，自动切换为「修道院粮库见底断炊，弥撒后贫民施粥被迫暂停」。

### 5.3 断剑酒馆七日西幻菜谱轮换
- 仅在 `arrived_oakhaven` 且玩家位于 `inn` 的 `morning` / `night` 时按 `weekdayOf(day)`（周一至周日 7 套早/晚西幻餐食）输出 1 行；
- 若处于欠账态（`inn_arrears === true`），自动降级为「欠账简餐（黑麦硬饼配淡盐菜汤，掌柜催账脸色偏冷）」。
