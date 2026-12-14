# 方向 C · 同伴跨角色群像交互与共同记忆锚点专项定稿

> **定稿时间**：2026-12-09 09:16
> **状态**：已确认定稿（生效）
> **设计原则**：奥卡姆剃刀原则（不新建 `N×N` 跨角色好感矩阵、不增设无意义的日常数值条；全部锚定主线重大患难与 8 项一次性群像里程碑标记，通过 `activeNpcs` 多角色在队守卫、`calmOnly` 危机暂停守卫与单轮防拥堵队列守卫，让小队与盟友呈现出活生生的跨角色记忆与人际化学反应）。

---

## 一、明确裁撤的冗余范围与防坑准则

1. **不建同伴互评好感表**：跨角色关系质变全部由真实发生过的剧情里程碑（壁炉夜话、赌场脱困、血契拔除、教堂谈心、平叛凯旋、银月翻案、营地失伴）与后台 `activeNpcs` 存活在队状态驱动。
2. **多角色状态联动防线（`activeNpcs` + `calmOnly`）**：
   - 双人或多人记忆卡必须声明 `activeNpcs: [...]`，要求涉及角色均存活、在队、未沉沦（`stage < 3`）且未离境；
   - 温情日常向群像卡统一启用 `calmOnly: true`，一旦组内任一成员陷入活跃危机（被俘、真血失控、血契潜伏、赌债受制、山庄受扰/夜侍、修道院断炊受辱），该温情群像卡自动暂停，解危后自动恢复；
   - 回退模式（无原生聊天世界书接口时）对多人卡仅在同地至少有 2 名组内成员在场或近 4 楼提及对应关键词时注入，避免单人在外误带出双人卡。
3. **空间在场铁律（对齐 `00-B`）**：所有群像导演卡均写明“仅在台账 `同地点` 同时列出相关角色时演绎当面互动；不在场者仅可借台词或随身物件自然提及，严禁隔空瞬移进场”。
4. **单轮防拥堵守卫（`noPendingQueueEvent`）**：8 项一次性群像事件统一置 `priority: 2`（低于主线 `priority: 4~15`）并要求当前回合队列尚无任何 `pending` 事件，确保单轮最多只触发一件日常群像小事，永远礼让主线剧情先行。

---

## 二、第一层：8 组四段式群像记忆动态导演卡（`05_群像羁绊与共同记忆.md`，`depth: 3`）

每组均采用「共同记忆与群像底色 / 跨角色言语与日常化学反应 / 具象微动作与站位呼应 / 演出边界与空间纪律」四段式高密度编写：

| 序号 | 包 ID | 解锁与在队守卫 | 覆盖关系与核心戏味 |
| :--- | :--- | :--- | :--- |
| 1 | `group_squad_hearth_family` | `worldFlags: ["squad_hearth_evening_done", "!ed_revealed"]`, `activeNpcs: ["gulan","isna","nise","aurora"]`, `calmOnly: true` | **小队四人（壁炉家人底色）**：休整期形成自然家务与战术默契，拌嘴护短间透出一家人的烟火气 |
| 2 | `group_gulan_nise_mother_daughter` | `activeNpcs: ["gulan","nise"]`, `calmOnly: true`, `npc: "nise"`, `maxStage: 2`, `npcFlags: ["!nise_contract_done","!nise_fled_casino"]`, `anyNpcFlags: ["nise_heist_done","casino_debt_frozen","nise_gamble_immune"]` | **古兰 × 妮丝（劫后母女默契）**：赌债风波平息后妮丝收起盲目自负，古兰不翻旧账、督导严整却暗中留心退路 |
| 3 | `group_isna_nise_comrades` | `activeNpcs: ["isna","nise"]`, `calmOnly: true`, `npc: "nise"`, `maxStage: 2`, `npcFlags: ["!nise_contract_done","!nise_fled_casino"]`, `anyNpcFlags: ["nise_heist_done","casino_debt_frozen","nise_gamble_immune"]` | **伊丝娜 × 妮丝（市井老手与小法师）**：赌场脱困后伊丝娜常拿市井防骗门道敲打妮丝，两人嘴上互损、遇事护短 |
| 4 | `group_isna_aurora_care` | `activeNpcs: ["isna","aurora"]`, `calmOnly: true`, `npc: "isna"`, `maxStage: 2`, `npcFlags: ["isnaMudSealCleared","!isna_fallen_orc"]` | **伊丝娜 × 奥萝拉（药茶姐妹照应）**：奥萝拉备安神药茶不揭伤疤，伊丝娜唯独对她收起促狭尖刺、暗中护持 |
| 5 | `group_aurora_cecilia_bond` | `worldFlags: ["cecilia_aurora_talk_done"]`, `activeNpcs: ["aurora","cecilia"]`, `calmOnly: true` | **奥萝拉 × 塞西莉亚（晨曦同道）**：同场共理药柜、交换草药配比，互相留心气色而不互揭难堪心事 |
| 6 | `group_eileen_squad_allies` | `worldFlags: ["baron_purged"]`, `activeNpcs: ["eileen","gulan"]`, `calmOnly: true` | **艾琳 × 小队众人（平叛过命同盟）**：保有兰开斯特名门礼数却平辈相交，敬重古兰宗师风范、能从容接下队内玩笑 |
| 7 | `group_alice_ed_squad_kin` | `worldFlags: ["alice_rescued", "!ed_revealed"]`, `activeNpcs: ["ed"]` | **爱丽丝 × 爱德 × 小队（银月铺亲友港湾）**：重掌银月铺后视小队为亲友后盾，放心留幼弟随队历练、登门奉茶养护随身器物 |
| 8 | `group_isna_tragedy_shadow` | `worldFlags: ["gulan_escape_confessed", "!ed_revealed"]`, `npc: "gulan"`, `maxStage: 2` | **全队失伴阴影（黑暗线真实回响）**：伊丝娜陨落营地火海后，餐桌空出一席、灰鼠留人照看，提及荒原旧事时沉静克制 |

---

## 三、第二层：8 项防拥堵一次性群像事件（`okh_app_data.js`，`mode: 'result'`，`priority: 2`）

全部经日程表（`ACTIONS`）可达性校验，确保不依赖控制台改位置即可在正常游玩中自然触发：

1. **`squad_inn_hearth_evening`**：抵城满 3 天 · 夜晚 `inn` · 非欠账 · 四女均在 `inn` 健康空闲 → 断剑酒馆壁炉夜话，置 `squad_hearth_evening_done: true`，四人好感各 `+1`。
2. **`gulan_aurora_morning_tea`**：抵城满 4 天 · 上午 `inn` · 非欠账 · 古兰与奥萝拉同在 `inn` 健康空闲 → 清晨擦剑与热茶叮嘱，置 `gulan_aurora_tea_done: true`，两人好感各 `+1`。
3. **`nise_ed_inn_homework`**：`ed_permanently_joined && !ed_revealed` · 白昼或夜晚 `inn` · 妮丝与爱德同在 `inn` 健康空闲 → 旅店长桌教心算记账，置 `nise_ed_homework_done: true`，妮丝好感 `+1`。
4. **`isna_aurora_herbs_quiet`**：`isnaMudSealCleared` · 夜晚 `inn` · 伊丝娜与奥萝拉同在 `inn` 健康空闲 → 夜半安神药茶照拂，置 `isna_aurora_herbs_done: true`，两人好感各 `+2`。
5. **`nise_isna_alley_banter`**：妮丝赌债已解（`casino_debt_frozen || nise_gamble_immune`）· 白昼 `town` · 妮丝与伊丝娜同在 `town` 健康空闲 → 商业街斗嘴分肉干，置 `nise_isna_banter_done: true`，两人好感各 `+2`。
6. **`gulan_nise_sword_and_staff`**：抵城满 6 天 · 白昼 `training_grounds` 或 `inn` · 古兰与妮丝同处该地健康空闲 → 重剑掩护与短杖咏唱节拍演练（按演武场 / 旅店后院马厩空地动态分流文案），置 `gulan_nise_drill_done: true`，两人好感各 `+2`。
7. **`gulan_eileen_post_purge_respect`**：`baron_purged` · 白昼 `manor`（艾琳驻山庄善后且古兰在镇内空闲随行登门，结算同步将古兰移入 `manor` 对齐台账 `同地点`）或二人同地 → 宗师与名门平辈致礼，置 `gulan_eileen_respect_done: true`，两人好感各 `+2`。
8. **`alice_shop_girls_tea`**：`alice_rescued && !ed_revealed` · 白昼 `town` · 妮丝或奥萝拉至少一人同在 `town` 健康空闲 → 商业街银月珠宝铺前偶遇并受爱丽丝邀入后堂奉茶，养护金丝圆框眼镜架 / 红晶短法杖镶座，置 `alice_girls_tea_done: true`，实际在场同伴好感各 `+2`。
