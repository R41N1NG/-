# 01　MVU 与酒馆助手技术调研

> **源码调研与模拟结果。** 版本与适用范围见正文，不能代替 TT 真机结论。 [返回归档目录](../README.md)

《奥克赫斯症》 · 2026-12-17 · 作者与开发者用，含剧透

**建议采纳 B，先在一场对话上验证。** 由人和环境把机会带进正文，MVU 留下已经发生的变化，少量脚本负责选材、防串线、回退和显示。玩家直接拉开椅子，应该与借用一句开头再改写一样有效。两种方式都必须等事情写进这一版对话，才能算发生。

最值得先做的实验，是当玩家明确说“今天别提治疗”时，把本轮原本准备给模型的治疗讨论提示撤掉。即使模型漏记这次拒绝，也不要让三个人轮流再问一次。下文按这一轮的实际顺序检查可行性。

## 1　证据分到哪一层

| 来源 | 本次检查 | 结论适用范围 |
|---|---|---|
| [本仓设定 05](https://github.com/R41N1NG/-/blob/9ec347fd65112d1ab321c061cbd457f601d51015/奥克赫斯症/设定_05_守夜与双界六幕故事讨论纪要.md)、[09](https://github.com/R41N1NG/-/blob/9ec347fd65112d1ab321c061cbd457f601d51015/奥克赫斯症/设定_09_群像事件索引与使用原则.md) 和[旧工程](https://github.com/R41N1NG/-/blob/9ec347fd65112d1ab321c061cbd457f601d51015/奥克赫斯症/状态机_架构说明.md) | 固定提交 9ec347fd。核对总纲、目录、六卷锚点和旧适配思路 | 当前六幕设定优先，仓库中仍有旧运行代码 |
| [ST 1.19.1](https://github.com/SillyTavern/SillyTavern/blob/210c84f12f8e44d4df1fda517a4f4135da458093/package.json)、[TT 前端](https://github.com/Darkatse/TauriTavern/blob/9e19cdfae3044ec95ca99b84e220abb5d3ca37d7/src/script.js) | 分别读普通生成、用户写楼和提示就绪路径 | 是两个仓库的源码观察。用户设备的构建号和扩展顺序未知 |
| [酒馆助手 4.13.1](https://github.com/N0VI028/JS-Slash-Runner/blob/95e70517470d1349888a48990783f4fa09f4fd12/manifest.json) | 在模拟事件总线和变量容器上运行原注入函数、变量读写片段 | 验证了函数行为。未连接真实聊天存储 |
| [MVU](https://github.com/MagicalAstrogy/MagVarUpdate/blob/d8c59bf2d5981d4a0f0d5185b5b5f4cf10bcc4d6/src/main.ts)，固定 d8c59bf2 | 核对初始化、更新、清理、重放。实际运行原清理函数 | 未完整启动 MVU、异步额外模型或 TT |
| [StageDog 示例](https://github.com/StageDog/tavern_resource/blob/4a9997f3a97f90fb3741cc99e6ed7b21245ff401/示例/角色卡示例/index.yaml)、[MVU 理理示例](https://github.com/MagicalAstrogy/MagVarUpdate/blob/d8c59bf2d5981d4a0f0d5185b5b5f4cf10bcc4d6/example/理理/角色事件-告白.yaml) | 比较人物阶段、事件触发和变量输出。用 Zod 4.4.3、Lodash 4.17.21 运行示例校验器 | 只证明这两份公开写法的行为，不推断流行度或实玩效果 |
| 前作实玩反馈与[前作解析器](https://github.com/R41N1NG/-/blob/9ec347fd65112d1ab321c061cbd457f601d51015/ntr妹妹/奥森德/src/app/okh_app_parse.js) | 对照用户提供的 0.3.54 至 0.3.66 复盘，运行合成输入 | 未取得原始实玩聊天、完整预设或《祈求宽恕》工程。未重跑前作全量门禁 |

所有源码链接指向固定提交。实验包的 `tests/sources.json` 列引用位置，`tests/lock.json` 只锁实际用于外部函数实验及索引校验的文件。原始结果见 `report` 目录。TT 指 TauriTavern，发行版与本次抽查源码可能有差别。

## 2　什么时候能读到刚才的拒绝

| 普通发送顺序 | ST | TT | 本卡动作 |
|---|---|---|---|
| 生成开始及命令处理后 | [4299–4321](https://github.com/SillyTavern/SillyTavern/blob/210c84f12f8e44d4df1fda517a4f4135da458093/public/script.js#L4299-L4321) | [5341–5363](https://github.com/Darkatse/TauriTavern/blob/9e19cdfae3044ec95ca99b84e220abb5d3ca37d7/src/script.js#L5341-L5363) | 丢弃旧注入，建立一次生成的标识。此时只取确定的背景 |
| 读取输入、发送用户消息 | [4401–4453](https://github.com/SillyTavern/SillyTavern/blob/210c84f12f8e44d4df1fda517a4f4135da458093/public/script.js#L4401-L4453) | [5444–5498](https://github.com/Darkatse/TauriTavern/blob/9e19cdfae3044ec95ca99b84e220abb5d3ca37d7/src/script.js#L5444-L5498) | 这才读取输入框。TT 普通路径通过 [provider barrier](https://github.com/Darkatse/TauriTavern/blob/9e19cdfae3044ec95ca99b84e220abb5d3ca37d7/src/script.js#L7403-L7413) 调用写楼函数 |
| 已追加用户楼 | [5917](https://github.com/SillyTavern/SillyTavern/blob/210c84f12f8e44d4df1fda517a4f4135da458093/public/script.js#L5917) | [7384–7394](https://github.com/Darkatse/TauriTavern/blob/9e19cdfae3044ec95ca99b84e220abb5d3ca37d7/src/script.js#L7384-L7394) | 在 `MESSAGE_SENT` 按事件楼号复核。只对本次普通输入激活现场建议 |
| 组装世界书 | [4635](https://github.com/SillyTavern/SillyTavern/blob/210c84f12f8e44d4df1fda517a4f4135da458093/public/script.js#L4635) | [5720](https://github.com/Darkatse/TauriTavern/blob/9e19cdfae3044ec95ca99b84e220abb5d3ca37d7/src/script.js#L5720) | 之前必须完成撤换。不能寄望提示就绪后才阻止递归 |
| 检查成品提示 | [聊天](https://github.com/SillyTavern/SillyTavern/blob/210c84f12f8e44d4df1fda517a4f4135da458093/public/scripts/openai.js#L1619) · [文本](https://github.com/SillyTavern/SillyTavern/blob/210c84f12f8e44d4df1fda517a4f4135da458093/public/script.js#L5243) | [聊天](https://github.com/Darkatse/TauriTavern/blob/9e19cdfae3044ec95ca99b84e220abb5d3ca37d7/src/scripts/openai.js#L2638) · [文本](https://github.com/Darkatse/TauriTavern/blob/9e19cdfae3044ec95ca99b84e220abb5d3ca37d7/src/script.js#L6351) | 调试时检查两种载荷和 dryRun。只读，不自动改正文 |

表中的数字为对应文件源码行号。函数定义在后面，运行时在被调用的位置执行。TT [另有直接提交提示的路径](https://github.com/Darkatse/TauriTavern/blob/9e19cdfae3044ec95ca99b84e220abb5d3ca37d7/src/script.js#L4933-L4946)。观察到“提示就绪”并不能反推本次走过普通输入流程。一次请求也可能没有新用户消息。

实装时可用 `injectPrompts` 返回的 `uninject`，明确传 `once: true`、`should_scan: false`，使用不含点和方括号的独立 ID。若普通发送拿不到可靠的新楼或对话中正在争执，保留现场事实，撤去主动建议。不靠盲猜“没回答就是婉拒”。重生成从原回答的父位置重算，继续写优先承接现有半句。静默、试算、身份模拟不推进剧情。

[助手声明](https://github.com/N0VI028/JS-Slash-Runner/blob/95e70517470d1349888a48990783f4fa09f4fd12/@types/function/inject.d.ts#L20-L46)和[实现](https://github.com/N0VI028/JS-Slash-Runner/blob/95e70517470d1349888a48990783f4fa09f4fd12/src/function/inject.ts#L21-L60)共同说明了单次注入和显式卸载。模拟中，停生成、结束、手动撤销和页面离开都能移除内容。同名注册后，旧句柄会删掉新内容。不同 ID 能防旧句柄误删，但全局结束事件仍可能同时清理多次请求。首版同一会话仅允许一份卡片引导在途，交叠时放弃本次附加材料。每次注册还绑定 pagehide，长聊需测监听器增长，不能仅看提示字典为空。

[官方世界书说明](https://docs.sillytavern.app/usage/core-concepts/worldinfo/)列出了递归、最少激活数与预算限制。系统可以挑出一则素材，宿主也可能因为预算没有放进去。所以调试面板分开显示候选、已注入、成品可见、正文发生。每一层都可能停下。

## 3　变量从哪来，能信到什么程度

1. [MVU 入口](https://github.com/MagicalAstrogy/MagVarUpdate/blob/d8c59bf2d5981d4a0f0d5185b5b5f4cf10bcc4d6/src/function/global/index.ts#L20-L55)的读取和整体替换转交助手。明确读取消息层，先取整表，保留其他扩展字段。普通回复走解析链，只有校准时才考虑整表写回。更新前后比对聊天、分支、楼、swipe 和原文版本。检查无法做到宿主级原子写，冲突时放弃结果。
2. [助手读取](https://github.com/N0VI028/JS-Slash-Runner/blob/95e70517470d1349888a48990783f4fa09f4fd12/src/function/variables.ts#L56-L70)的 latest 跳过系统楼，[写入](https://github.com/N0VI028/JS-Slash-Runner/blob/95e70517470d1349888a48990783f4fa09f4fd12/src/function/variables.ts#L128-L150)按末楼定位。两楼样本读到 0、写到 1。改传楼 0 后只改当前 swipe 1，切回 swipe 0 仍是原值。模拟保存请求两次，未验证磁盘落盘。取父楼时参照 [MVU 倒序搜索](https://github.com/MagicalAstrogy/MagVarUpdate/blob/d8c59bf2d5981d4a0f0d5185b5b5f4cf10bcc4d6/src/util.ts#L12-L27)，右端不包含指定楼。
3. [初始化常量](https://github.com/MagicalAstrogy/MagVarUpdate/blob/d8c59bf2d5981d4a0f0d5185b5b5f4cf10bcc4d6/src/variable_def.ts#L176-L178)和[外部声明](https://github.com/N0VI028/JS-Slash-Runner/blob/95e70517470d1349888a48990783f4fa09f4fd12/@types/iframe/exported.mvu.d.ts#L74)存在拼写差别。绑定运行时 `Mvu.events`，启动时探测所需接口，等待初始化后再读。开局既有状态时绝不重置。每个开场 swipe 独立验证。
4. [消息监听](https://github.com/MagicalAstrogy/MagVarUpdate/blob/d8c59bf2d5981d4a0f0d5185b5b5f4cf10bcc4d6/src/function/update/index.ts#L13-L30)也处理玩家消息。该基线对接收事件有 3000 ms 前沿节流。不能假定每次收到回复后都有同样次数的变量更新，需实测连发、重生、手动编辑、流式停止。
5. [更新结束](https://github.com/MagicalAstrogy/MagVarUpdate/blob/d8c59bf2d5981d4a0f0d5185b5b5f4cf10bcc4d6/src/function/update_variables.ts#L1640-L1656)后还有协调和 Zod 事件。[写前事件](https://github.com/MagicalAstrogy/MagVarUpdate/blob/d8c59bf2d5981d4a0f0d5185b5b5f4cf10bcc4d6/src/function/update_variables.ts#L1690-L1704)携带楼、swipe 和正文，适合最后校核助手消息。实际[写变量](https://github.com/MagicalAstrogy/MagVarUpdate/blob/d8c59bf2d5981d4a0f0d5185b5b5f4cf10bcc4d6/src/function/update_variables.ts#L1760-L1769)在后面。写前事件和 UI 显示均不能证明保存成功。收到下一次可验证读回才把新状态投给模型。读不到时不补造记录。
6. [自动清理默认值](https://github.com/MagicalAstrogy/MagVarUpdate/blob/d8c59bf2d5981d4a0f0d5185b5b5f4cf10bcc4d6/src/store.ts#L309-L317)为开，最近留 20 楼，间隔 50，恢复触发范围 10。按 [清理函数](https://github.com/MagicalAstrogy/MagVarUpdate/blob/d8c59bf2d5981d4a0f0d5185b5b5f4cf10bcc4d6/src/function/cleanup/cleanup_variables.ts)直接测试 0–100 楼，每楼两版。98 楼至少一版被清理，手工标记 snapshot 的第 7 楼第二版保留。未清掉自定义字段，说明把长文挪到别的键仍会膨胀。[恢复路径](https://github.com/MagicalAstrogy/MagVarUpdate/blob/d8c59bf2d5981d4a0f0d5185b5b5f4cf10bcc4d6/src/function/cleanup/restore_variables.ts#L45-L75)直接重放 updateVariables，不能指望它总能走写前事件。手动修改、换界等不可由正文重放的记录需独立验证快照及失效条件。

## 4　公开样例里可拿走什么

[白娅阶段](https://github.com/StageDog/tavern_resource/blob/4a9997f3a97f90fb3741cc99e6ed7b21245ff401/示例/角色卡示例/世界书/角色/角色阶段.yaml)把角色当前的行为倾向拆开，[结构定义](https://github.com/StageDog/tavern_resource/blob/4a9997f3a97f90fb3741cc99e6ed7b21245ff401/示例/角色卡示例/schema.ts)用变换限制数值。[理理告白](https://github.com/MagicalAstrogy/MagVarUpdate/blob/d8c59bf2d5981d4a0f0d5185b5b5f4cf10bcc4d6/example/理理/角色事件-告白.yaml)同时看关系和数值。这两点适合“今天她有余力认真挑裙子吗”。分数无法回答她有没有实际买下、穿去赴约、决定公开。后者要看本局的事实。

两份范例的[变量输出一](https://github.com/StageDog/tavern_resource/blob/4a9997f3a97f90fb3741cc99e6ed7b21245ff401/示例/角色卡示例/世界书/变量/变量列表.txt)和[变量输出二](https://github.com/MagicalAstrogy/MagVarUpdate/blob/d8c59bf2d5981d4a0f0d5185b5b5f4cf10bcc4d6/example/理理/变量输出.yaml)都值得在移植前检查。如果把整份 stat_data 展开，另一个世界的词会在没有触发事件时进入模型。首版只投影白名单字段，未知字段也不可出现在变量更新规则、补全请求、摘要或调试文案里。

[示例 Zod 适配](https://github.com/StageDog/tavern_resource/blob/4a9997f3a97f90fb3741cc99e6ed7b21245ff401/util/mvu_zod.ts#L3-L12)把根对象转换为宽松对象。[路径保护](https://github.com/StageDog/tavern_resource/blob/4a9997f3a97f90fb3741cc99e6ed7b21245ff401/util/mvu_zod.ts#L75-L100)拦截直接写带下划线的字段。实验中合法数字 2 得以保留，200 与字符串报错，未知根键通过，整对象更新能改写受保护值。结束时[清空命令及辅助数据](https://github.com/StageDog/tavern_resource/blob/4a9997f3a97f90fb3741cc99e6ed7b21245ff401/util/mvu_zod.ts#L222-L232)。因此在执行命令前只允许具体叶子及操作，执行后从可信父版重建受保护字段。显示以核准事实为准。只在独立环境跑可信输入，不把样例的通用表达式求值带入新卡。

## 5　实测对前作判断的影响

前作容错解析器对普通、思考块加正文、计划块、转义、全角、多块六种合成输入读出预期 15 分钟，缺块为 null。严格模式遇多块会抛错。另一个对照更重要，带揭露回执的“假如艾德就是古龙呢？”被判为已揭露。见[判定代码](https://github.com/R41N1NG/-/blob/9ec347fd65112d1ab321c061cbd457f601d51015/ntr妹妹/奥森德/src/app/okh_app_parse.js#L277-L293)。解析成功最多说明读到了候选值。

本卡对话里的“明天我能坐这边吗”“我会陪你”“我刚在她旁边坐下”分别是请求、承诺、行动。若语义不清，处理成本最低的方案是停在最后一个有证据的阶段，角色继续说话，不把确认工作转嫁给玩家。接下来优先测玩家完全不碰界面时，能否得到和按钮玩家一样的待遇。
