/**
 * @module      test_w09
 * @updated     2026-12-26 11:25
 * @status      active
 * @reason      R26 加固：新增 7 条含 `/.../` 正则关键词静态条目的 `use_regex === true` 与 `extensions.use_regex === true` 核验，及高密度预算余量复核
 * @deps        build_w09, router
 * @provides    { runAllW09Tests }
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');

const { STATIC_CARD_FILE, DYNAMIC_BUNDLE_FILE, MANIFEST_FILE, compileW09Artifacts, buildW09 } = require('./build_w09.cjs');
const { createInitialRouteState, resolveActiveEntries, filterHistoryForPrompt, simulateSillyTavernScan, matchWorldInfoKey } = require('./router.cjs');

const PROJECT_ROOT = path.resolve(__dirname, '..', '..', '..');
const A011_CARD_PATH = path.join(PROJECT_ROOT, 'card', 'dist', '霜叶谷的初雪_A01.1.json');
// e03ff51 提交锁定的 A01.1 测试基线哈希，W09 构建期间严禁覆盖或改动
const EXPECTED_A011_SHA256 = '14895157f9151936b69e421e778fa99f032c3cf34f1266faba9007dee56816e4';

const BANNED_STYLE_RE = /极其|极度|彻底|臣服|献祭|近乎于|近乎|绝对|尽数|不可或缺|顺从|终极|神坛/;
const META_BREAKING_RE = /西幻|现代|两界通用|双界|另一世界|切幕|换界|跨界/;
const XIANXIA_BLEED_RE = /灵力|丹田|修真|魔道|法相|渡劫|神识|坊市/;
const NEGATIVE_BAN_RE = /禁止|不得|严禁|不可/;
const STATIC_CARD_SPOILER_RE = /西幻|现代|两界通用|双界|另一世界|切幕|换界|跨界|圣白桦|医院|病房|管床|导师|课题组|主任|手机|回响|凝神|双向贯通|守夜|祝福|昏迷|衰退|病程|退了稿|退稿|怕丢脸|魔力充沛/;

function _sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function runAllW09Tests() {
  const distDir = path.join(__dirname, 'dist');
  const firstManifest = buildW09(distDir);
  const firstCardBytes = fs.readFileSync(path.join(distDir, STATIC_CARD_FILE));
  const firstDynBytes = fs.readFileSync(path.join(distDir, DYNAMIC_BUNDLE_FILE));
  const secondManifest = buildW09(distDir);

  // 1. 确定性构建与 A01.1 基线无损保护
  assert.deepEqual(firstManifest, secondManifest, '两次连续构建清单必须逐字节一致');
  assert.deepEqual(firstCardBytes, fs.readFileSync(path.join(distDir, STATIC_CARD_FILE)));
  assert.deepEqual(firstDynBytes, fs.readFileSync(path.join(distDir, DYNAMIC_BUNDLE_FILE)));
  assert.equal(_sha256File(A011_CARD_PATH), EXPECTED_A011_SHA256, 'A01.1 测试基线卡不可被修改');

  const { staticCard, dynamicBundle } = compileW09Artifacts();
  const openingMsg = { role: 'assistant', content: staticCard.data.first_mes };

  // 2. A01.1 三项历史遗留问题修复与 Spec V2 全字段防剧透检查
  assert.equal(staticCard.spec, 'chara_card_v2');
  assert.equal(staticCard.spec_version, '2.0');
  const rawStaticJson = firstCardBytes.toString('utf8');
  assert.doesNotMatch(rawStaticJson, STATIC_CARD_SPOILER_RE, '静态基座候选卡任意字段不应包含破壁词、现代词、退稿底牌或魔力充沛');
  assert.doesNotMatch(rawStaticJson, BANNED_STYLE_RE, '静态基座候选卡命中 13 项禁用词');
  assert.doesNotMatch(rawStaticJson, XIANXIA_BLEED_RE, '静态基座候选卡命中修仙串味词');
  assert.doesNotMatch(staticCard.data.description, /`/, '编译后的主卡 description 不应残留 Markdown 反引号包裹');
  let regexStaticCount = 0;
  for (const e of staticCard.data.character_book.entries) {
    assert.doesNotMatch(e.content, /`/, '编译后的静态世界书正文不应残留 Markdown 反引号: ' + e.comment);
    const hasRegexKey = e.keys.some(k => /^\/.*\/[gimsuy]*$/.test(k));
    if (hasRegexKey) regexStaticCount++;
    assert.equal(e.use_regex, hasRegexKey, '静态条目顶层 use_regex 须与含 /.../ 正则关键词一致: ' + e.comment);
    assert.deepEqual(
      e.extensions,
      {
        position: 4,
        depth: e.extensions.depth,
        role: 0,
        scan_depth: 4,
        ignore_budget: Boolean(e.constant),
        exclude_recursion: true,
        prevent_recursion: true,
        use_regex: hasRegexKey
      },
      '静态世界书条目必须逐条写入 scan_depth=4、常驻 ignore_budget、双向防递归、use_regex 与 at_depth 深度: ' + e.comment
    );
    assert.doesNotMatch(e.content, NEGATIVE_BAN_RE, '静态条目命中负面禁令词: ' + e.comment);
  }
  assert.equal(regexStaticCount, 7, '含 /.../ 正则关键词的静态条目须精确为 7 条且全部开启 use_regex');

  // 3. 序章三秒倒数首轮隔离校验（无其他同伴、无退稿、无医院）
  const turn1Active = resolveActiveEntries(staticCard, dynamicBundle, createInitialRouteState());
  const turn1Scan = simulateSillyTavernScan(turn1Active, [
    openingMsg,
    { role: 'user', content: '我往她身边挪了半步，笑着替她挡了一下风雪。' }
  ]);
  const turn1Names = turn1Scan.activated.map(e => e.comment);
  assert.deepEqual(turn1Names, [
    '角色全案·妮丝',
    '霜叶谷、北境驿镇与冰晶工坊',
    '大陆格局、种族与魔法常识',
    '霜叶谷的留影晶片',
    '哥哥·冒险者',
    '角色心智·妮丝',
    '场面调度·视角、话轮与时间'
  ], '序章首轮应只激活妮丝、霜叶谷与基础常驻条目');
  assert.equal(turn1Scan.budgetExceeded, false, '序章首轮不应超出 9000 Token 预算');

  // 4. 学会回信公开评价 vs 受限退稿底牌 vs 术式命名独立激活（含玩家盲猜防泄密）
  const guessScan = simulateSillyTavernScan(turn1Active, [
    openingMsg,
    { role: 'user', content: '学会回信了吗？是不是被退稿了？论文到底怎么样了？' }
  ]);
  const guessNames = guessScan.activated.map(e => e.comment);
  assert.ok(guessNames.includes('妮丝的研究与学会回信'), '问论文/回信应唤起 02.06 公开两句评价');
  assert.ok(!guessNames.includes('回信里的退稿意见'), '玩家仅凭猜测说出“退稿”不得在无证据时解锁 02.07');
  assert.ok(!guessNames.includes('术式的名字'), '单问回信不应顺带唤起 02.08 术式取名');

  const letterRevealTurnActive = resolveActiveEntries(staticCard, dynamicBundle, createInitialRouteState({
    evidence: { letterRead: true, rejectionJustUnlocked: true, niseConfessedRejection: false, nisePresentOnLetterRead: false }
  }));
  const revealScan = simulateSillyTavernScan(letterRevealTurnActive, [
    { role: 'user', content: '我翻开桌上的纸页，看清了折在背面的后半段字迹。' }
  ]);
  const revealEntry = revealScan.activated.find(e => e.comment === '回信里的退稿意见');
  assert.ok(revealEntry, '解锁当轮即使未复述“回信”关键词，02.07 也必须直注进入 activated');
  assert.match(revealEntry.content, /复现记录/);
  assert.doesNotMatch(revealEntry.content, /夸过海口|失了面子/, '独自读信时只提供信纸退回事实，不越权喂入妮丝私心解释');

  const letterLaterTurnActive = resolveActiveEntries(staticCard, dynamicBundle, createInitialRouteState({
    evidence: { letterRead: true, rejectionJustUnlocked: false, niseConfessedRejection: false, nisePresentOnLetterRead: false }
  }));
  const letterFollowupScan = simulateSillyTavernScan(letterLaterTurnActive, [
    { role: 'user', content: '关于魔法学会那封回信，我想再核对一下复现条件。' }
  ]);
  assert.ok(letterFollowupScan.activated.some(e => e.comment === '回信里的退稿意见'), '解锁后续轮次聊到回信/复现时，02.07 必须能被关键词扫描激活');
  const unrelatedAfterUnlockScan = simulateSillyTavernScan(letterLaterTurnActive, [
    { role: 'user', content: '雪越下越大了，我们先回屋生火煮汤吧。' }
  ]);
  assert.ok(!unrelatedAfterUnlockScan.activated.some(e => e.comment === '回信里的退稿意见'), '解锁后在无关日常轮次中 02.07 不应常驻占预算');

  const confessedActive = resolveActiveEntries(staticCard, dynamicBundle, createInitialRouteState({
    evidence: { letterRead: true, niseConfessedRejection: true, nisePresentOnLetterRead: true }
  }));
  const confessedScan = simulateSillyTavernScan(confessedActive, [
    { role: 'user', content: '你那篇投稿被退稿的事，现在肯跟我直说了？' }
  ]);
  assert.match(confessedScan.activated.find(e => e.comment === '回信里的退稿意见').content, /失了面子/);

  const namingScan = simulateSillyTavernScan(turn1Active, [
    openingMsg,
    { role: 'user', content: '这道留影术叫什么名字？你给它起名了吗？' }
  ]);
  assert.ok(namingScan.activated.some(e => e.comment === '术式的名字'));
  assert.ok(!namingScan.activated.some(e => e.comment === '妮丝的研究与学会回信'));

  // A02 真机实测原句回归：自然口语“给这道留影术起好名字了吗？”必须同时唤起 02.06 与 02.08，且不唤起 02.07
  const a02RealSentenceScan = simulateSillyTavernScan(turn1Active, [
    openingMsg,
    { role: 'user', content: '我往她身边靠了半步，笑着问她：“魔法学会那边回信怎么说？你给这道留影术起好名字了吗？”' }
  ]);
  const a02Names = a02RealSentenceScan.activated.map(e => e.comment);
  assert.ok(a02Names.includes('妮丝的研究与学会回信'), 'A02 实测句应唤起 02.06 学会回信');
  assert.ok(a02Names.includes('术式的名字'), 'A02 实测句“留影术起好名字”应准确唤起 02.08 术式的名字');
  assert.ok(!a02Names.includes('回信里的退稿意见'), 'A02 实测句不得在无证据时解锁 02.07');
  // 跨轮防串句：上一轮正文出现“留影术”，下一轮问“给小狗取名叫雪球”不得跨越句号误触 02.08
  const crossTurnDogScan = simulateSillyTavernScan(turn1Active, [
    { role: 'assistant', content: '妮丝稳住了留影术的魔力回路。' },
    { role: 'user', content: '给路边的小狗取名叫雪球吧。' }
  ]);
  assert.ok(!crossTurnDogScan.activated.some(e => e.comment === '术式的名字'), '跨句小狗取名不得误触 02.08');

  // 5. 开放大陆多元生态按需召回（王都/暖海开店、古林萤泽、晶窟矮人矿道、风车红岩浮石）
  const openWorldScan = simulateSillyTavernScan(turn1Active, [
    { role: 'user', content: '等拍完这张，我们是去王都魔法学院，还是去南方海边租铺子开面包店？顺路还能看萤泽、矮人矿道和浮石古迹。' }
  ]);
  const openNames = openWorldScan.activated.map(e => e.comment);
  for (const expected of [
    '旅费、物价与市井生计',
    '王都学院区与南方暖海港镇',
    '翠冠古林与萤泽水乡',
    '地下晶脉溶洞与矮人旧矿道',
    '风车牧原、红岩峡谷与浮石古迹'
  ]) {
    assert.ok(openNames.includes(expected), '开放远行应能准确召回对应生态条目: ' + expected);
  }

  // 6. 转场收尾当楼保持原界 vs 第二幕首轮入场切换与异界卸载（防龙角/猫耳串界）
  const closingFloorActive = resolveActiveEntries(staticCard, dynamicBundle, createInitialRouteState({
    world: 'modern',
    act: 2,
    transitionClosingFloor: true,
    outgoingWorld: 'fantasy'
  }));
  assert.ok(closingFloorActive.some(e => e.comment === '大陆格局、种族与魔法常识'), '转场收尾当楼仍须维持原现场世界书');
  assert.ok(!closingFloorActive.some(e => e.comment === '城市日常、医研规制与生活开支'), '转场收尾当楼不得抢跑挂载现代包');

  const act2ArrivalActive = resolveActiveEntries(staticCard, dynamicBundle, createInitialRouteState({
    world: 'modern',
    act: 2,
    act2FirstArrival: true
  }));
  const act2Scan = simulateSillyTavernScan(act2ArrivalActive, [
    { role: 'assistant', content: '第七特护病房里很安静。妮丝拿着写满问题的本子看向门口，门外刚巧路过查房的古兰主任、奥罗拉护士长和送检验单的伊丝娜。' },
    { role: 'user', content: '我走到病床边坐下，看了一眼床头的怀表，问她治疗讨论想怎么安排。' }
  ]);
  const act2Text = act2Scan.activated.map(e => e.content).join('\n');
  const act2Names = act2Scan.activated.map(e => e.comment);
  assert.ok(act2Names.includes('初到病房与眼前待回应的事'));
  assert.ok(act2Names.includes('停在转场前的过往记忆与讲述分界'));
  assert.ok(act2Names.includes('休学养病、认知掣肘与好转起伏'));
  assert.ok(act2Names.includes('床头的小黄铜怀表'));
  assert.ok(!act2Names.includes('妮丝的小黄铜怀表'), '现代场次必须挂起西幻怀表条目');
  assert.doesNotMatch(act2Text, /龙角|半龙|猫族|猫耳|红尾|二阶正规法师|三阶精锐斥候/, '现代场次严禁串入龙角、猫耳或西幻位阶设定');
  assert.equal(act2Scan.budgetExceeded, false, '现代全员同场不应超出 9000 Token 预算');

  // 第二幕后续轮次自动卸下首轮入场引导 07.01-A
  const act3Active = resolveActiveEntries(staticCard, dynamicBundle, createInitialRouteState({
    world: 'modern',
    act: 3,
    act2FirstArrival: false
  }));
  assert.ok(!act3Active.some(e => e.comment === '初到病房与眼前待回应的事'));
  assert.ok(act3Active.some(e => e.comment === '停在转场前的过往记忆与讲述分界'));

  // 7. 第四幕醒后平稳期（07.03-A）与后续渐进衰退期（07.03-B）物理隔离
  const act4WakeActive = resolveActiveEntries(staticCard, dynamicBundle, createInitialRouteState({
    world: 'fantasy',
    act: 4,
    act4Phase: 'waking_normal'
  }));
  assert.ok(act4WakeActive.some(e => e.comment === '唤不醒的惊惧、握手回响与亲自唤醒'));
  assert.ok(!act4WakeActive.some(e => e.comment === '熟练术式的偶发失手与渐进衰退'), '第四幕刚唤醒平稳期不得混入施法衰退条目');
  assert.ok(!act4WakeActive.some(e => e.comment === '城市日常、医研规制与生活开支'), '切回北境后必须卸下现代包');

  const act4DeclineActive = resolveActiveEntries(staticCard, dynamicBundle, createInitialRouteState({
    world: 'fantasy',
    act: 4,
    act4Phase: 'decline'
  }));
  assert.ok(!act4DeclineActive.some(e => e.comment === '唤不醒的惊惧、握手回响与亲自唤醒'));
  assert.ok(act4DeclineActive.some(e => e.comment === '熟练术式的偶发失手与渐进衰退'));
  assert.ok(!act4DeclineActive.some(e => e.comment.includes('十余年')), '第四幕不得提前泄露第五幕十余年旧魔法');

  // 8. 第五幕三段分步隔离（开场发现 07.04-A → 局部线索查证 07.04-B 零全知泄密 → 真相核实后追加 07.04-C）、第六幕交接与尾声断联卸载
  const act5Open = resolveActiveEntries(staticCard, dynamicBundle, createInitialRouteState({
    world: 'fantasy',
    act: 5,
    act5Phase: 'opening_discovery'
  }));
  assert.ok(act5Open.some(e => e.comment === '十余年同源旧魔法与怀表凝神发端'));
  assert.ok(!act5Open.some(e => e.comment === '安全夜晚凝神、回响同步与查证分界'));
  assert.ok(!act5Open.some(e => e.comment === '童年心愿、长夜清醒意志与耗损底里'));

  const act5InvestigatingBeforeTruth = resolveActiveEntries(staticCard, dynamicBundle, createInitialRouteState({
    world: 'fantasy',
    act: 5,
    act5Phase: 'investigating',
    evidence: { nightWatchTruthUncovered: false }
  }));
  assert.ok(act5InvestigatingBeforeTruth.some(e => e.comment === '安全夜晚凝神、回响同步与查证分界'));
  assert.ok(!act5InvestigatingBeforeTruth.some(e => e.comment === '童年心愿、长夜清醒意志与耗损底里'), '第五幕尚未查明底里前不得提前注入童年心愿共鸣与清醒意志答案');
  assert.doesNotMatch(
    act5InvestigatingBeforeTruth.map(e => e.content).join('\n'),
    /清醒的意志|罕见共鸣/,
    '第五幕查证期条目文本不得泄露梦中清醒意志底牌'
  );

  const act5TruthUncovered = resolveActiveEntries(staticCard, dynamicBundle, createInitialRouteState({
    world: 'modern',
    act: 5,
    act5Phase: 'investigating',
    evidence: { nightWatchTruthUncovered: true }
  }));
  assert.ok(act5TruthUncovered.some(e => e.comment === '安全夜晚凝神、回响同步与查证分界'));
  assert.ok(act5TruthUncovered.some(e => e.comment === '童年心愿、长夜清醒意志与耗损底里'), '两地线索核实后应挂载 07.04-C 守夜底里');

  const act6OneSideOnly = resolveActiveEntries(staticCard, dynamicBundle, createInitialRouteState({
    world: 'modern',
    act: 6,
    act5Phase: 'investigating',
    bothSidesSettled: false
  }));
  assert.ok(act6OneSideOnly.some(e => e.comment === '守夜交接要件、一夜长短与自愿轮替'));
  assert.ok(act6OneSideOnly.some(e => e.comment === '安全夜晚凝神、回响同步与查证分界'));
  assert.ok(act6OneSideOnly.some(e => e.comment === '童年心愿、长夜清醒意志与耗损底里'));
  assert.ok(!act6OneSideOnly.some(e => e.comment === '联系渐淡、末次预感与断联后各自生活'), '仅一边安顿时不得提前进入联系消退');

  const epilogueDisconnected = resolveActiveEntries(staticCard, dynamicBundle, createInitialRouteState({
    world: 'fantasy',
    act: 6,
    act5Phase: 'investigating',
    bothSidesSettled: true,
    disconnected: true
  }));
  assert.ok(epilogueDisconnected.some(e => e.comment === '联系渐淡、末次预感与断联后各自生活'));
  assert.ok(!epilogueDisconnected.some(e => e.comment === '安全夜晚凝神、回响同步与查证分界'), '完全断联后须卸下夜晚凝神跨连条目');

  // 9. 换版与回退历史楼层无残留卸载（从第五幕/已读退稿信回档至序章快照）
  const checkpointAct1 = createInitialRouteState();
  const progressedState = createInitialRouteState({
    world: 'modern',
    act: 5,
    act5Phase: 'investigating',
    evidence: { letterRead: true, niseConfessedRejection: true, lynnActive: true }
  });
  assert.ok(resolveActiveEntries(staticCard, dynamicBundle, progressedState).length > 20);
  const rolledBackActive = resolveActiveEntries(staticCard, dynamicBundle, checkpointAct1);
  assert.deepEqual(rolledBackActive, turn1Active, '回退至早期楼层检查点后，动态世界书必须零残留还原');

  // 10. 历史旁场私话过滤与 6 楼以前陈旧 <status_bar> 自动裁剪
  const historyWithCutawayAndOldStatus = [
    { role: 'assistant', content: '雪停了。\n<status_bar><time value="09:00"/></status_bar>' },
    { role: 'user', content: '继续往前走。' },
    { role: 'assistant', content: '到了河边。\n<status_bar><time value="10:00"/></status_bar>' },
    { role: 'user', content: '歇一会儿。' },
    { role: 'assistant', content: '生起了火堆。\n<status_bar><time value="11:00"/></status_bar>' },
    // 整楼仅读者可见的旁场私话（含“阿格莉式”关键词），以及同楼内嵌旁场块
    { role: 'assistant', audience: 'reader_only', content: '妮丝背着哥哥小声嘀咕阿格莉式自主留影术和魔法学会回信。' },
    { role: 'assistant', content: '妮丝递来热汤。<!-- cutaway:reader_only -->她心里还在惦记魔法学会的回信。<!-- /cutaway -->\n<status_bar><time value="12:00"/></status_bar>' },
    { role: 'user', content: '我接过热汤喝了一口。' }
  ];
  const filteredScan = simulateSillyTavernScan(turn1Active, historyWithCutawayAndOldStatus);
  assert.ok(!filteredScan.activated.some(e => e.comment === '术式的名字'), '未转述的旁场私话不得跨轮误唤起术式取名世界书');
  assert.ok(!filteredScan.activated.some(e => e.comment === '妮丝的研究与学会回信'), '内嵌旁场块中的受限词不得误唤起学会回信条目');
  assert.doesNotMatch(filteredScan.promptMessages[0].content, /<status_bar>/, '6 楼以前的陈旧 status_bar 必须在对外请求中自动隐去');
  assert.match(filteredScan.promptMessages[filteredScan.promptMessages.length - 2].content, /<status_bar>/, '近端 6 楼内的 status_bar 保持可见');
  assert.match(historyWithCutawayAndOldStatus[0].content, /<status_bar>/, '原始聊天记录本地存储分毫不改');

  // 11. W08 候选起笔单轮挂载与次轮即撤
  const withHookActive = resolveActiveEntries(staticCard, dynamicBundle, createInitialRouteState({
    turnHooks: { candidateOpeningActive: true, offscreenOrAftermathActive: false }
  }));
  assert.ok(withHookActive.some(e => e.comment === '日常片段·单次起笔与同源去重'));
  assert.ok(!turn1Active.some(e => e.comment === '日常片段·单次起笔与同源去重'), '常规与跳时轮次不挂载 08.01');

  // 12. 动态反向注入包全条目文风、零破壁词与零负面禁令门禁
  for (const dyn of dynamicBundle.entries) {
    const checkBlob = JSON.stringify({ comment: dyn.comment, keys: dyn.keys }) + '\n' + dyn.content;
    assert.doesNotMatch(checkBlob, META_BREAKING_RE, '动态包条目命中破壁分类词: ' + dyn.comment);
    assert.doesNotMatch(checkBlob, XIANXIA_BLEED_RE, '动态包条目命中修仙串味词: ' + dyn.comment);
    assert.doesNotMatch(dyn.content, NEGATIVE_BAN_RE, '动态包条目命中负面禁令词: ' + dyn.comment);
    assert.doesNotMatch(dyn.content, /`/, '编译后的动态包正文不应残留 Markdown 反引号: ' + dyn.comment);
    assert.doesNotMatch(checkBlob, BANNED_STYLE_RE, '动态包条目命中 13 项禁用词: ' + dyn.comment);
  }

  // 13. 回归验证 A01.1 的 38 句单句样本（除“阿格莉”本名自然唤起妮丝档案外，零场景/经济/同伴误触，且单问“退稿”零泄密）
  const loreCases = JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'card', 'lore-cases.json'), 'utf8'));
  const enabledNonConst = staticCard.data.character_book.entries.filter(
    e => e.enabled && !e.constant && !['角色心智·妮丝', '角色全案·妮丝'].includes(e.comment)
  );
  for (const [sentence, oldExpectedIds] of loreCases) {
    const hitComments = enabledNonConst
      .filter(e => e.keys.some(k => matchWorldInfoKey(k, sentence)))
      .map(e => e.comment);
    const expectedComments = sentence === '这次退稿的原因是什么？'
      ? []
      : oldExpectedIds.map(id => (id === 2 ? '妮丝的研究与学会回信' : '术式的名字'));
    assert.deepEqual(hitComments, expectedComments, '38 句单句回归不符: ' + sentence);
  }

  // 14. 连续 4 轮代词对话防妮丝掉线 vs 单人独处时妮丝降级与 06.02 双女守卫
  const pronounOnlyScan = simulateSillyTavernScan(turn1Active, [
    { role: 'user', content: '我替她拂去斗篷肩头的雪花。' },
    { role: 'assistant', content: '她仰起脸冲你弯了弯嘴角，把冰凉的手指塞进你掌心里。' },
    { role: 'user', content: '我握紧她的手问冷不冷。' },
    { role: 'assistant', content: '她轻轻哼了一声，耳尖却红了一点。' },
    { role: 'user', content: '那我们沿着木桥慢慢走吧。' }
  ]);
  assert.ok(pronounOnlyScan.activated.some(e => e.comment === '角色心智·妮丝'), '开场白滑出扫描窗口后，纯“她”代词长对话仍须保持妮丝人设在线');
  assert.ok(pronounOnlyScan.activated.some(e => e.comment === '角色全案·妮丝'));

  const soloGulanState = createInitialRouteState({ presentNpcs: ['gulan'] });
  const soloGulanActive = resolveActiveEntries(staticCard, dynamicBundle, soloGulanState);
  const soloGulanScan = simulateSillyTavernScan(
    soloGulanActive,
    [{ role: 'user', content: '我陪母亲在松林空地上练了一套重剑步伐。' }],
    { presentNpcs: ['gulan'] }
  );
  const soloGulanNames = soloGulanScan.activated.map(e => e.comment);
  assert.ok(soloGulanNames.includes('角色心智·古兰') && soloGulanNames.includes('角色全案·古兰'), '称呼“母亲/古兰师傅”应能准确唤起古兰双轨档案');
  assert.ok(!soloGulanNames.includes('角色心智·妮丝'), '与古兰单人独处且未提妮丝时，应自动降级隐去妮丝档案');
  assert.ok(!soloGulanNames.includes('四人的六对横向友谊'), '与单名女伴独处时不应误触发六对横向友谊');

  // 日常熟语与工匠泛称防误触（“老师傅”、“卖关子”、“地下酒窖”不误唤古兰、物价表与矮人矿道）
  const idiomSafeScan = simulateSillyTavernScan(turn1Active, [
    { role: 'user', content: '工坊里的老师傅没卖关子，指了指旅店地下酒窖的木梯。' }
  ]);
  const idiomNames = idiomSafeScan.activated.map(e => e.comment);
  assert.ok(!idiomNames.includes('角色心智·古兰'), '“老师傅”工匠泛称不得误唤起古兰档案');
  assert.ok(!idiomNames.includes('旅费、物价与市井生计'), '“卖关子”日常熟语不得误唤起物价生计表');
  assert.ok(!idiomNames.includes('地下晶脉溶洞与矮人旧矿道'), '“地下酒窖”日常空间词不得误唤起溶洞矿道');

  const twoGirlsScan = simulateSillyTavernScan(
    soloGulanActive,
    [{ role: 'user', content: '奥罗拉姐正和伊丝娜在旅店桌边打牌。' }],
    { presentNpcs: ['aurora', 'isna'] }
  );
  assert.ok(twoGirlsScan.activated.some(e => e.comment === '角色心智·奥罗拉'), '称呼“奥罗拉姐”应能唤起奥罗拉档案');
  assert.ok(twoGirlsScan.activated.some(e => e.comment === '四人的六对横向友谊'), '两位女伴同场互动时应正常激活六对横向友谊');

  // 15. 现代亲缘与院内称谓词召回校验（妹妹、伊丝娜姐、奥罗拉姐、古兰主任、教授）
  const modernSoloStaffActive = resolveActiveEntries(staticCard, dynamicBundle, createInitialRouteState({
    world: 'modern',
    act: 3,
    presentNpcs: ['gulan']
  }));
  const modernTitleScan = simulateSillyTavernScan(
    modernSoloStaffActive,
    [{ role: 'user', content: '我去二楼找教授汇报数据，路上正好遇见伊丝娜姐和奥罗拉姐在聊妹妹的复查安排。' }],
    { presentNpcs: ['gulan'] }
  );
  const modernTitleNames = modernTitleScan.activated.map(e => e.comment);
  for (const expected of ['角色心智·古兰', '角色心智·伊丝娜', '角色心智·奥罗拉', '角色心智·妮丝', '四人的六对横向友谊']) {
    assert.ok(modernTitleNames.includes(expected), '现代日常称谓应能准确召回对应人物与友谊档案: ' + expected);
  }

  // 16. 原版 SillyTavern world-info.js 零脚本原生扫描仿真（窄预算保基座、单人独处零 06.02 误触、27 句口语全召回与日常泛词防误触）
  const stParseRe = raw => {
    const m = /^\/([\w\W]+?)\/([gimsuy]*)$/.exec(raw);
    if (!m || /(^|[^\\])\//.test(m[1])) return null;
    return new RegExp(m[1].replace('\\/', '/'), m[2]);
  };
  const stNativeMatch = (entry, text) => {
    if (entry.constant) return true;
    return (entry.keys || []).some(k => {
      const r = stParseRe(k);
      return r ? r.test(text) : text.toLowerCase().includes(k.toLowerCase());
    });
  };
  const stNativeEntries = staticCard.data.character_book.entries.filter(e => e.enabled);

  // 16a. 模拟 8k 小上下文（25% = 2048 token 预算）按酒馆原生 b.order - a.order 准入：核心常驻基座因 ignore_budget:true 绝不丢失
  const sortedByStOrder = stNativeEntries.slice().sort((a, b) => b.insertion_order - a.insertion_order);
  const crowdedBuf = '推开石木旅店大堂，伊丝娜、奥罗拉、古兰与妮丝围坐炉边看怀表与手账，商量去王都学院、南方海边还是矮人矿道，以及学会回信和留影术起名。';
  let stUsed = 0;
  let stOverflow = false;
  const stAdmitted8k = [];
  for (const e of sortedByStOrder) {
    if (!stNativeMatch(e, crowdedBuf)) continue;
    const est = Math.ceil(e.content.length * 0.85);
    if (!e.extensions.ignore_budget && (stOverflow || stUsed + est >= 2048)) {
      stOverflow = true;
      continue;
    }
    stUsed += est;
    stAdmitted8k.push(e.comment);
  }
  for (const coreComment of ['场面调度·视角、话轮与时间', '大陆格局、种族与魔法常识', '霜叶谷的留影晶片', '哥哥·冒险者']) {
    assert.ok(stAdmitted8k.includes(coreComment), '8k 窄预算下常驻核心基座不得被高 order 档案挤掉: ' + coreComment);
  }

  // 16b. 零脚本纯酒馆原生世界书下，与古兰 / 伊丝娜 / 奥罗拉单人独处均不得误触发 06.02 六对横向友谊
  const entry0602 = stNativeEntries.find(e => e.comment === '四人的六对横向友谊');
  assert.equal(stNativeMatch(entry0602, '我陪古兰在松林空地练了一套重剑。'), false, '原生世界书与古兰独处不应误触 06.02');
  assert.equal(stNativeMatch(entry0602, '我和伊丝娜在屋檐下避雪闲聊。'), false, '原生世界书与伊丝娜独处不应误触 06.02');
  assert.equal(stNativeMatch(entry0602, '我找奥罗拉换了手背上的绷带。'), false, '原生世界书与奥罗拉独处不应误触 06.02');
  assert.equal(stNativeMatch(entry0602, '伊丝娜正和奥罗拉在桌边打牌。'), true, '原生世界书双女同框应自动激活 06.02');

  // 16c. 高频自然口语全召回与日常泛词零误触
  const colloquialMustHit = [
    ['师傅，今天练哪套剑法？', '角色心智·古兰'],
    ['师父，你也喝杯热茶吧。', '角色心智·古兰'],
    ['王都那边寄来的回信怎么说？', '妮丝的研究与学会回信'],
    ['你之前念给我听的那封回信里还写了什么？', '妮丝的研究与学会回信'],
    ['你寄出去的那篇稿子有回音了吗？', '妮丝的研究与学会回信'],
    ['这次来雪谷试晶片，是为了你那个离手施法的研究吗？', '妮丝的研究与学会回信'],
    ['你给它想好名字了吗？', '术式的名字'],
    ['名字想好了吗，你研究的新留影？', '术式的名字'],
    ['打算怎么称呼你这道新魔法？', '术式的名字'],
    ['咱们手头路费还剩多少？', '旅费、物价与市井生计'],
    ['丢给店小二几枚铜币当小费。', '旅费、物价与市井生计'],
    ['去工坊买两块练习晶片试试。', '旅费、物价与市井生计'],
    ['今晚在镇上开两间房得花多少银子？', '旅费、物价与市井生计'],
    ['点两碗热汤和一盘烤肉。', '旅费、物价与市井生计'],
    ['今晚赶不到镇上了，在林子里生火扎营值夜吧。', '职业位阶、公会生态与冒险行旅'],
    ['把你的小铜表拿出来看看几点了。', '妮丝的小黄铜怀表'],
    ['听着表盘滴答走针的声音数三秒。', '妮丝的小黄铜怀表'],
    ['我牵起她的手，认真问她愿不愿意做我的女朋友。', '亲近距离、自主选择与感情分寸'],
    ['我轻轻把她搂进怀里亲了一下额头。', '亲近距离、自主选择与感情分寸'],
    ['趁她伸手接水囊时故意轻轻勾了一下她的指尖。', '亲近距离、自主选择与感情分寸']
  ];
  for (const [txt, targetComment] of colloquialMustHit) {
    const target = stNativeEntries.find(e => e.comment === targetComment);
    assert.ok(stNativeMatch(target, txt), '高频口语漏召回 [' + targetComment + ']: ' + txt);
  }

  const modernMustHit = [
    ['老师，这组临床数据您看一下。', '角色心智·古兰'],
    ['去一楼买杯热饮回住院部。', '圣白桦·第七特护病房与院内庭院'],
    ['今晚在科里值夜班，我去休息室眯一会儿。', '课题组办公室、值班室与检验档案区'],
    ['回老城区的家做顿晚饭吧。', '老城区住处、街巷店铺与海岸车站'],
    ['她今天精神好多了，非要爬起来做高数题。', '休学养病、认知掣肘与好转起伏'],
    ['翻了翻手机里的夜班随手拍。', '四人的私人记录与相册'],
    ['看看枕头边那块铜表几点了。', '床头的小黄铜怀表']
  ];
  for (const [txt, targetComment] of modernMustHit) {
    const target = dynamicBundle.entries.find(e => e.comment === targetComment);
    assert.ok(stNativeMatch(target, txt), '现代高频口语漏召回 [' + targetComment + ']: ' + txt);
  }

  const dailyNoFalsePos = [
    ['她收藏了一片好看的红叶在口袋里。', '四人的私人记录与手札'],
    ['我喜欢吃刚烤好的黑麦面包。', '亲近距离、自主选择与感情分寸'],
    ['他拒绝了店老板推销的劣质火绒。', '亲近距离、自主选择与感情分寸'],
    ['刚才那两个采晶学徒在林子外吵架。', '亲近距离、自主选择与感情分寸'],
    ['她走到窗边撩开厚窗帘看了看外头的风雪。', '亲近距离、自主选择与感情分寸'],
    ['这一张要是能把我们俩和背后的初雪松林都拍清楚就好了。', '职业位阶、公会生态与冒险行旅'],
    ['工坊里的老师傅手艺真好。', '角色心智·古兰']
  ];
  for (const [txt, unwantedComment] of dailyNoFalsePos) {
    const target = stNativeEntries.find(e => e.comment === unwantedComment);
    assert.equal(stNativeMatch(target, txt), false, '日常非相关语境误召回 [' + unwantedComment + ']: ' + txt);
  }

  return { staticManifest: firstManifest.staticCard, dynamicManifest: firstManifest.dynamicBundle };
}

if (require.main === module) {
  const res = runAllW09Tests();
  console.log(
    'W09 16/16 regression suites PASS:',
    res.staticManifest.file, '[' + res.staticManifest.sha256.slice(0, 12) + ']',
    '+',
    res.dynamicManifest.file, '[' + res.dynamicManifest.sha256.slice(0, 12) + ']'
  );
}

module.exports = { runAllW09Tests };
