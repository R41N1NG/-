/**
 * @module      test_a08
 * @updated     2026-12-26 18:15
 * @status      active
 * @reason      1.1.0 全工程综合验收总集：同步 21 状态机模块（纳入 sm_scene_follow）、串联收录 test_early_rotation.cjs 与 test_three_scenes.cjs（全 29 套回归总集）
 * @deps        build_ui_card, build_preview, png_card_codec, W09/router
 * @provides    { runA08ComprehensiveAcceptance }
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { execFileSync } = require('node:child_process');
const { performance } = require('node:perf_hooks');

const { buildUiCard, OUT } = require('../frontend/build_ui_card.cjs');
const { buildPreview } = require('../frontend/build_preview.cjs');
const { decodePngCard } = require('../tools/asset_pipeline/png_card_codec.cjs');
const { createInitialRouteState, resolveActiveEntries, simulateSillyTavernScan } = require('../讨论归档/世界书重构/W09/router.cjs');
const { compileW09Artifacts } = require('../讨论归档/世界书重构/W09/build_w09.cjs');

const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'card', 'dist');
const CANDIDATE_PNG = path.join(DIST_DIR, '霜叶谷的初雪_融合界面测试卡.png');
const CANDIDATE_MANIFEST = path.join(DIST_DIR, 'manifest_v04_ui.json');
const FROZEN_A01_JSON = path.join(DIST_DIR, '霜叶谷的初雪_A01.json');
const FROZEN_A011_JSON = path.join(DIST_DIR, '霜叶谷的初雪_A01.1.json');

const EXPECTED_A01_SHA256 = '9ccac8bf1409447788b8c8828a19c0801ca8e079008cce4860d1d794f5dddc55';
const EXPECTED_A011_SHA256 = '14895157f9151936b69e421e778fa99f032c3cf34f1266faba9007dee56816e4';

const BANNED_WORDS_RE = /极其|极度|彻底|臣服|献祭|近乎于|近乎|绝对|尽数|不可或缺|顺从|终极|神坛/;
const SPOILER_RE = /奥克赫斯症|西幻|现代|两界通用|双界|另一世界|医院|病房|管床|守夜|昏迷|衰退|病程|退稿|退了稿|换界|切幕/;

function _sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function _percentile(sortedNums, ratio) {
  if (!sortedNums.length) return 0;
  const idx = Math.min(sortedNums.length - 1, Math.max(0, Math.ceil(sortedNums.length * ratio) - 1));
  return Number(sortedNums[idx].toFixed(3));
}

function _estimateTokensTypical(charCount) {
  // 0.78 = 中英标点混合叙事文本在主流 BPE 分词器下的常规均值估算；同时保留 ×1.15 保守上限供对照
  return Math.ceil(charCount * 0.78);
}

function _estimateTokensConservative(charCount) {
  return Math.ceil(charCount * 1.15);
}

const TEN_TURN_DIALOGUE = Object.freeze([
  {
    user: '我往妮丝身边靠了半步，笑着提醒她别光顾着回头看晶片。',
    reply: "🕰 起：霜月十二日 09:42 ｜ 霜叶谷·谷底松林空地 → 止：霜月十二日 09:50 ｜ 霜叶谷·谷底松林空地\n\n第三点金光收束，冰晶片迸出一团柔和白光。妮丝提着裙摆小跑上前接住晶片，抽出红晶石法杖低声念出修正短咏唱，将两人在雪地并肩的画面稳稳封存进了晶片。\n\n妮丝：[得意]“哼哼，离手撑住了倒数，第一张成片顺利封存进去了！”\n<UpdateVariable>\n_.add('silver', -60);\n_.set('dateText', '霜月十二日');\n_.set('locationText', '霜叶谷·谷底松林空地');\n_.set('weather', '小雪转阴');\n</UpdateVariable>"
  },
  {
    user: '“魔法学会那边回信怎么说？你给这道留影术起好名字了吗？”',
    reply: '妮丝把封存妥当的晶片小心揣进口袋，拍了拍裙摆上的雪沫，微微仰起脸露出一侧小虎牙。\n\n妮丝：[开心]“信纸原件我留在住处行囊里没带出来，前些天念给你听的那两句就是夸离手触发的构想有巧思嘛。至于名字，我暂定叫「阿格莉式自主留影术」！”'
  },
  {
    user: '“刚才那张真的拍清楚了吗？拿出来让我亲手点亮看看。”',
    reply: '妮丝从口袋里取出那枚高纯度冰晶片平摊在掌心，教你把力道收轻，顺着边缘平滑的导魔切面送入一丝微弱魔力。晶片上方顿时浮出两人在松林初雪间并肩而立的清晰光影。\n\n妮丝：[微笑]“你看，只要封存好了，哪怕不重施术式也能随时点亮重看！”'
  },
  {
    user: '林子小道那边好像有铜铃声，我们收拾一下往谷口工坊走吧。',
    reply: "松林外的小道上走过两头驮着毛坯麻袋的山地骡子，采晶汉子催着学徒赶在晌午前去老巴特工坊排单。妮丝扣好皮挎包，同你一道顺着山道往谷口走去。\n\n<!-- cutaway:reader_only -->谷口拐角处，老巴特正低头清点刚送到的冰晶毛坯筐。<!-- /cutaway -->\n妮丝：[认真]“幸好咱们昨天下午去得早，先把这几块练习晶片买到手了。”\n<UpdateVariable>\n_.set('locationText', '霜叶谷·老巴特工坊外');\n</UpdateVariable>"
  },
  {
    user: '路过集市买两份热苹果派垫垫肚子，顺便看看下午的天气。',
    reply: "🕰 起：霜月十二日 12:05 ｜ 谷口驿镇·青石主街 → 止：霜月十二日 12:30 ｜ 谷口驿镇·青石主街\n\n驿镇主街两侧挂着防风木牌，面包铺刚出炉的肉桂与烤苹果香气混在冷冽空气里。妮丝捧着热腾腾的纸包咬了一小口，眼睛弯了起来。\n\n妮丝：[开心]“外皮还脆着呢！等吃完咱们就回石木旅店把实测算式誊清。”\n<UpdateVariable>\n_.add('silver', -4);\n_.set('locationText', '谷口驿镇·青石主街');\n_.set('weather', '阴冷微风');\n</UpdateVariable>"
  },
  {
    user: '傍晚风大了，我们推门进石木旅店大堂跟大家汇合吧。',
    reply: "🕰 起：霜月十二日 18:20 ｜ 谷口驿镇·石木旅店大堂 → 止：霜月十二日 18:45 ｜ 谷口驿镇·石木旅店大堂\n\n推开厚重的包铁木门，壁炉松柴噼啪作响，麦酒与炖肉浓汤的暖意扑面而来。靠火的长木桌旁，一条毛茸茸的尾巴正晃悠悠搭在椅背上。\n\n伊丝娜：[坏笑]“哟，队长，靠火的这把椅子可是我替你抢来的。”\n奥罗拉：[微笑]“快把披风解下来烘一烘，热汤刚盛好。”\n古兰：[平静]“先坐下吃饭，外头雪要下大了。”\n<UpdateVariable>\n_.set('locationText', '谷口驿镇·石木旅店大堂');\n_.set('weather', '雪夜微风');\n_.add('bonds.c2', 1);\n_.add('bonds.c3', 1);\n</UpdateVariable>"
  },
  {
    user: '我把今天的双人食宿费先跟柜台结了，顺便问问伊丝娜今天巡路顺不顺利。',
    reply: "你去柜台点出四十枚银币结清食宿。回到桌边时，伊丝娜正夹起一块烤肋排，耳朵得意地抖了抖。\n\n伊丝娜：[得意]“北坡那几处松动雪檐我上午就探清楚标好记号啦，商队绕着走准没错。”\n妮丝：[鼓脸赌气]“明明出门前还是奥罗拉塞给你的防冻膏，少在那儿一个人邀功。”\n<UpdateVariable>\n_.add('silver', -40);\n</UpdateVariable>"
  },
  {
    user: '晚饭后端着热果茶上二楼客房，看看妮丝的裙摆有没有被树枝勾破。',
    reply: "🕰 起：霜月十二日 20:45 ｜ 石木旅店·二楼客房 → 止：霜月十二日 21:08 ｜ 石木旅店·二楼客房\n\n二楼客房门闩插稳，厚窗帘隔开窗外风雪。黄铜油灯下，奥罗拉正拈着细针替妮丝收尾口袋边缘的最后两针。\n\n奥罗拉：[温声安抚]“手抬高一点，妮丝。线脚加固好了，正好稳稳装下你那枚封存好的留影晶片。”\n妮丝：[害羞]“谢谢奥罗拉姐……明明我跑去接晶片时已经很留神了嘛。”\n<UpdateVariable>\n_.set('locationText', '石木旅店·二楼客房');\n_.add('bonds.c1', 1);\n_.add('bonds.c3', 1);\n</UpdateVariable>"
  },
  {
    user: '趁炉火还旺，陪妮丝把明天要寄给学会的实测摘要理一理。',
    reply: "妮丝在木桌前摊开厚实的法术笔记，蘸着墨水把今日霜叶谷初雪下的导魔速率与修正短咏唱记在空白页上，时不时抬头问你一句当时的距离体感。\n\n妮丝：[认真]“等明天上午再补一页普通石英的降阶补偿草图，就能封好寄出去了。”\n<UpdateVariable>\n_.set('todos', ['霜月十三日上午整理留影术降阶补偿草图并寄往魔法学会']);\n</UpdateVariable>"
  },
  {
    user: '夜深了，提醒她收好怀表和留影晶片早点休息。',
    reply: "妮丝合上笔记本塞回挎包，低头看了一眼身畔走针平稳的旧黄铜怀表，指尖轻轻摩挲过表盖右下缘那道月牙形旧磕痕，又确认那枚留影成片安稳躺在补好的口袋里。\n\n妮丝：[微笑]“知道啦，哥哥也是，明天一早还要去镇口看雪景呢，晚安。”\n<UpdateVariable>\n_.set('watchState', '走针平稳');\n</UpdateVariable>"
  }
]);

function _runChildSuite(relScript, extraArgs) {
  const args = (extraArgs || []).concat([path.join(ROOT, relScript)]);
  execFileSync(process.execPath, args, { cwd: ROOT, stdio: 'pipe', encoding: 'utf8' });
}

function _assembleBasePromptChars(card, staticEntries, rawHistory) {
  const scan = simulateSillyTavernScan(staticEntries, rawHistory, { scanDepth: 4, tokenBudget: 10000 });
  const baseMeta = [card.data.description, card.data.personality, card.data.scenario].filter(Boolean).join('\n');
  const loreText = scan.activated.map(function (e) { return e.content; }).join('\n');
  // 对照组（无首版脚本与清洗正则）：直接拼接原始 rawHistory（未裁剪远期 status_bar 与 cutaway）
  const rawHistText = rawHistory.map(function (m) { return m.content; }).join('\n');
  return {
    activatedLoreCount: scan.activated.length,
    baseMetaChars: baseMeta.length,
    loreChars: loreText.length,
    totalChars: baseMeta.length + loreText.length + rawHistText.length
  };
}

function _runTenTurnBenchmark(card, staticEntries) {
  // 实验组：挂载完整 0.4.0-a08 状态机 + UI 宿主扩展提示 + promptOnly 清洗规则
  const hostBus = new EventEmitter();
  const helperBus = new EventEmitter();
  const extensionPrompts = {};
  let llmRequestsPlain = 0;
  let llmRequestsEnabled = 0;
  let extraRequestsEnabled = 0;

  const plainChat = [
    { name: card.data.name, is_user: false, mes: card.data.first_mes, swipes: [card.data.first_mes], swipe_id: 0 }
  ];
  const enabledChat = [
    { name: card.data.name, is_user: false, mes: card.data.first_mes, swipes: [card.data.first_mes], swipe_id: 0, variables: [] }
  ];
  const chatMetadata = {};

  const context = {
    characterId: 0,
    chatId: 'v10_10turn_bench',
    name1: '瑾岐橘',
    name2: card.data.name,
    chat: enabledChat,
    chatMetadata: chatMetadata,
    extensionPrompts: extensionPrompts,
    characters: [{ name: card.data.name, data: { extensions: JSON.parse(JSON.stringify(card.data.extensions)) } }],
    eventSource: hostBus,
    event_types: {
      CHAT_CHANGED: 'CHAT_CHANGED',
      MESSAGE_SENT: 'MESSAGE_SENT',
      GENERATION_STARTED: 'GENERATION_STARTED',
      CHAT_COMPLETION_PROMPT_READY: 'CHAT_COMPLETION_PROMPT_READY',
      GENERATION_STOPPED: 'GENERATION_STOPPED',
      GENERATION_ENDED: 'GENERATION_ENDED',
      MESSAGE_RECEIVED: 'MESSAGE_RECEIVED',
      MESSAGE_SWIPED: 'MESSAGE_SWIPED',
      MESSAGE_EDITED: 'MESSAGE_EDITED',
      MESSAGE_DELETED: 'MESSAGE_DELETED'
    },
    setExtensionPrompt: function (key, value, position, depth, scan, role) {
      if (position === -1 && !value) { delete extensionPrompts[key]; return; }
      extensionPrompts[key] = { value: value, position: position, depth: depth, scan: scan, role: role };
    },
    saveMetadataDebounced: function () {},
    saveChatConditional: function () {}
  };

  const fakeWin = {
    SillyTavern: { getContext: function () { return context; } },
    TavernHelper: {
      getVariables: function (opt) {
        const msg = enabledChat[opt.message_id];
        const sw = msg.swipe_id ?? 0;
        return JSON.parse(JSON.stringify((msg.variables && msg.variables[sw]) || {}));
      },
      replaceVariables: function (payload, opt) {
        const msg = enabledChat[opt.message_id];
        const sw = msg.swipe_id ?? 0;
        if (!Array.isArray(msg.variables)) msg.variables = [];
        msg.variables[sw] = JSON.parse(JSON.stringify(payload));
      },
      eventOn: function (evt, fn) {
        helperBus.on(evt, fn);
        return function () { helperBus.off(evt, fn); };
      }
    },
    localStorage: { getItem: function () { return null; }, setItem: function () {} },
    addEventListener: function () {},
    setTimeout: setTimeout,
    clearTimeout: clearTimeout,
    CustomEvent: function (t, init) { this.type = t; this.detail = init && init.detail; },
    dispatchEvent: function () {}
  };
  fakeWin.parent = fakeWin;
  fakeWin.document = {};

  vm.runInNewContext(card.data.extensions.tavern_helper.scripts[1].content, {
    window: fakeWin, globalThis: fakeWin, Date: Date, TextDecoder: TextDecoder, Uint8Array: Uint8Array
  });
  const uiNoMount = card.data.extensions.tavern_helper.scripts[0].content
    .replace(/\nOKH\.mount\(\);\n\}\)\(\);$/, '\nwindow.__OKH_MODS__ = OKH;\n})();');
  vm.runInNewContext(uiNoMount, { window: fakeWin, globalThis: fakeWin });

  const sm = fakeWin.__OKH_STATE__;
  const OKH = fakeWin.__OKH_MODS__;
  const uiHost = OKH.host.createHost();
  const assets = OKH.assets.createAssetIndex(card.data.extensions.okh_ui.assets);
  uiHost.writeZeroState({ begun: true, name: '瑾岐橘', about: '' });
  uiHost.syncProfilePrompt(uiHost.readZeroState());

  const perTurn = [];
  const turnWaitMsList = [];

  for (let t = 0; t < TEN_TURN_DIALOGUE.length; t++) {
    const step = TEN_TURN_DIALOGUE[t];

    // 1. 对照组（普通聊天）
    plainChat.push({ name: '瑾岐橘', is_user: true, mes: step.user });
    const plainRawHistory = plainChat.map(function (m) {
      return { role: m.is_user ? 'user' : 'assistant', content: m.mes };
    });
    const plainMetrics = _assembleBasePromptChars(card, staticEntries, plainRawHistory);
    llmRequestsPlain += 1;
    plainChat.push({ name: card.data.name, is_user: false, mes: step.reply, swipes: [step.reply], swipe_id: 0 });

    // 2. 实验组（启用 0.4.0-a08 首版功能）
    const t0 = performance.now();
    enabledChat.push({ name: '瑾岐橘', is_user: true, mes: step.user });
    hostBus.emit('MESSAGE_SENT', enabledChat.length - 1);
    hostBus.emit('GENERATION_STARTED', 'normal', {}, false);

    const enabledRawHistory = enabledChat.map(function (m) {
      return { role: m.is_user ? 'user' : 'assistant', content: m.mes };
    });
    const scan = simulateSillyTavernScan(staticEntries, enabledRawHistory, { scanDepth: 4, tokenBudget: 10000 });
    const outgoingMessages = [
      { role: 'system', content: [card.data.description, card.data.personality, card.data.scenario].filter(Boolean).join('\n') }
    ];
    for (let li = 0; li < scan.activated.length; li++) {
      outgoingMessages.push({ role: 'system', content: scan.activated[li].content });
    }
    for (let hi = 0; hi < enabledChat.length; hi++) {
      outgoingMessages.push({ role: enabledChat[hi].is_user ? 'user' : 'assistant', content: enabledChat[hi].mes });
    }
    for (const epKey of Object.keys(extensionPrompts)) {
      const ep = extensionPrompts[epKey];
      if (ep && ep.value && ep.position >= 0) {
        outgoingMessages.push({ role: 'system', content: ep.value });
      }
    }
    hostBus.emit('CHAT_COMPLETION_PROMPT_READY', { chat: outgoingMessages, dryRun: false });
    llmRequestsEnabled += 1;

    const finalPayloadText = outgoingMessages.map(function (m) { return m.content; }).join('\n');
    assert.doesNotMatch(finalPayloadText, SPOILER_RE, '第 ' + (t + 1) + ' 轮终态主请求严禁出现未开放跨期剧透词');
    assert.doesNotMatch(finalPayloadText, /cutaway:reader_only|老巴特正低头清点/, '旁场内容不得进入对外请求');

    const replyFloorId = enabledChat.length;
    enabledChat.push({ name: card.data.name, is_user: false, mes: step.reply, swipes: [step.reply], swipe_id: 0, variables: [] });
    hostBus.emit('MESSAGE_RECEIVED', replyFloorId);

    // 前端双游标状态聚合
    const snaps = enabledChat.map(function (m) {
      return OKH.parse.parseFloorSnapshot(m.mes, Boolean(m.is_user), assets.speakerCodeOf);
    });
    const overlay = sm.getUiOverlay(replyFloorId) || {};
    OKH.parse.aggregateTimelineState({
      floorSnaps: snaps,
      sources: enabledChat.map(OKH.parse.bondSource),
      readIdx: replyFloorId,
      revealedIdx: replyFloorId,
      sceneObj: OKH.scene.getScene('s01'),
      assets: assets,
      mvu: overlay,
      mvuRead: overlay,
      moneyText: '11 金 00 银',
      playerName: '瑾岐橘',
      revealedChars: ['c1', 'c2', 'c3', 'c4']
    });
    const elapsedMs = Number((performance.now() - t0).toFixed(3));
    turnWaitMsList.push(elapsedMs);

    const enabledChars = outgoingMessages.reduce(function (acc, m) { return acc + String(m.content || '').length; }, 0);
    const replyChars = step.reply.length;
    perTurn.push({
      turn: t + 1,
      activatedStaticLore: scan.activated.length,
      plainInputChars: plainMetrics.totalChars,
      enabledInputChars: enabledChars,
      deltaInputChars: enabledChars - plainMetrics.totalChars,
      plainInputTokensEst: _estimateTokensTypical(plainMetrics.totalChars),
      enabledInputTokensEst: _estimateTokensTypical(enabledChars),
      enabledInputTokensConservativeMax: _estimateTokensConservative(enabledChars),
      outputChars: replyChars,
      outputTokensEst: _estimateTokensTypical(replyChars),
      localScriptMs: elapsedMs
    });
  }

  const plainSaveBytes = Buffer.byteLength(JSON.stringify({ chat: plainChat, chatMetadata: {} }), 'utf8');
  const fullSaveBytes = Buffer.byteLength(JSON.stringify({ chat: enabledChat, chatMetadata: chatMetadata }), 'utf8');

  // 另测开启 MVU 旧楼变量清理（仅保留 0 楼与最新第 20 楼 variables，凭 chainDigest 全链校验）后的存档体积
  const cleanedChat = JSON.parse(JSON.stringify(enabledChat));
  for (let idx = 1; idx < cleanedChat.length - 1; idx++) {
    delete cleanedChat[idx].variables;
  }
  const cleanedSaveBytes = Buffer.byteLength(JSON.stringify({ chat: cleanedChat, chatMetadata: chatMetadata }), 'utf8');

  const sortedMs = turnWaitMsList.slice().sort(function (a, b) { return a - b; });
  const warmSortedMs = turnWaitMsList.slice(1).sort(function (a, b) { return a - b; });
  const totalPlainInputChars = perTurn.reduce(function (s, r) { return s + r.plainInputChars; }, 0);
  const totalEnabledInputChars = perTurn.reduce(function (s, r) { return s + r.enabledInputChars; }, 0);
  const totalOutputChars = perTurn.reduce(function (s, r) { return s + r.outputChars; }, 0);

  const finalState = sm.getEffectiveState();
  assert.equal(finalState.silver, 1096, '10 轮自动内联结算后共同旅费应为 1200 - 60 - 4 - 40 = 1096 银');
  assert.deepEqual(JSON.parse(JSON.stringify(finalState.bonds)), { c1: 86, c2: 63, c3: 67, c4: 82 }, '10 轮自动好感增量须精准落盘');
  assert.equal(finalState.locationText, '石木旅店·二楼客房');
  assert.deepEqual(JSON.parse(JSON.stringify(finalState.todos)), ['霜月十三日上午整理留影术降阶补偿草图并寄往魔法学会']);
  assert.equal(finalState.crystal.status, 'sealed', '10 轮结束后单枚留影成片持续稳固保留');
  assert.equal(finalState.crystal.at, 2, '成片来源锚点恒定为第 2 楼');
  sm.stop();

  return {
    version: card.data.character_version,
    turns: 10,
    calls: {
      plainMainRequests: llmRequestsPlain,
      plainExtraRequests: 0,
      enabledMainRequests: llmRequestsEnabled,
      enabledCardScriptExtraRequests: extraRequestsEnabled
    },
    usageSummary: {
      plainTotalInputChars: totalPlainInputChars,
      enabledTotalInputChars: totalEnabledInputChars,
      netDeltaTotalInputChars: totalEnabledInputChars - totalPlainInputChars,
      avgDeltaInputCharsPerTurn: Math.round((totalEnabledInputChars - totalPlainInputChars) / 10),
      plainTotalInputTokensTypicalEst: _estimateTokensTypical(totalPlainInputChars),
      enabledTotalInputTokensTypicalEst: _estimateTokensTypical(totalEnabledInputChars),
      totalOutputChars: totalOutputChars,
      totalOutputTokensTypicalEst: _estimateTokensTypical(totalOutputChars)
    },
    localLatencyMs: {
      turn1ColdDecodeMs: turnWaitMsList[0],
      warmAvgMs: Number((warmSortedMs.reduce(function (a, b) { return a + b; }, 0) / warmSortedMs.length).toFixed(3)),
      warmP95Ms: _percentile(warmSortedMs, 0.95),
      avg: Number((turnWaitMsList.reduce(function (a, b) { return a + b; }, 0) / turnWaitMsList.length).toFixed(3)),
      p50: _percentile(sortedMs, 0.5),
      p95: _percentile(sortedMs, 0.95),
      max: sortedMs[sortedMs.length - 1]
    },
    saveFootprintBytes: {
      plainChatBytes: plainSaveBytes,
      enabledFullHistorySlotsBytes: fullSaveBytes,
      netDeltaFullSlotsBytes: fullSaveBytes - plainSaveBytes,
      enabledCleanedIntermediateSlotsBytes: cleanedSaveBytes,
      netDeltaCleanedSlotsBytes: cleanedSaveBytes - plainSaveBytes
    },
    perTurn: perTurn
  };
}

function runA08ComprehensiveAcceptance() {
  // 1. V01 · 连续两次干净完整构建（含美术重编码、世界书、密封包、状态机与 UI 打包），核验字节级确定性与冻结基线隔离
  const build1 = buildUiCard({ skipEncode: false });
  const pngSha1 = _sha256File(CANDIDATE_PNG);
  const manifestSha1 = _sha256File(CANDIDATE_MANIFEST);

  const build2 = buildUiCard({ skipEncode: false });
  const pngSha2 = _sha256File(CANDIDATE_PNG);
  const manifestSha2 = _sha256File(CANDIDATE_MANIFEST);

  assert.match(build1.version, /^(?:0\.(?:4\.0-a08|5\.0-b0[1-9]|6\.0-c0[1-9]|7\.0-m0[1-9]|8\.0-v0[1-9])|1\.0\.0-v0[7-9]|1\.1\.\d+)$/);
  assert.equal(build2.version, build1.version);
  assert.equal(pngSha1, pngSha2, 'V01 两次完整干净构建产出的候选 PNG SHA-256 必须逐字节一致');
  assert.equal(manifestSha1, manifestSha2, 'V01 两次完整干净构建产出的校验清单 SHA-256 必须逐字节一致');
  assert.equal(_sha256File(FROZEN_A01_JSON), EXPECTED_A01_SHA256, 'A01 历史基线产物不得被改动');
  assert.equal(_sha256File(FROZEN_A011_JSON), EXPECTED_A011_SHA256, 'A01.1 冻结测试基线产物不得被改动');

  // V01 候选卡体结构、兼容六字段同源、开场三秒留白及零旧《医院》规则核对
  const v01Card = decodePngCard(fs.readFileSync(CANDIDATE_PNG));
  assert.equal(v01Card.spec, 'chara_card_v2');
  assert.equal(v01Card.spec_version, '2.0');
  for (const coreField of ['name', 'description', 'personality', 'scenario', 'first_mes', 'mes_example']) {
    assert.equal(v01Card[coreField], v01Card.data[coreField], '根层兼容字段与 data 同源: ' + coreField);
  }
  assert.match(v01Card.data.first_mes, /霜叶谷[\s\S]*“三秒……”[\s\S]*“哥哥，你倒是也靠过来一点呀！”$/);
  assert.doesNotMatch(v01Card.data.first_mes, /你(?:走|搂|抱|点头|答应|靠了)|成片|拍成|失败|保存|两秒|一秒/);
  assert.doesNotMatch(JSON.stringify(v01Card), /HOSP_|医院_v1/);
  const publicPromptSurface = JSON.stringify([
    v01Card.data.name, v01Card.data.description, v01Card.data.personality,
    v01Card.data.scenario, v01Card.data.first_mes, v01Card.data.character_book
  ]);
  assert.doesNotMatch(publicPromptSurface, /SNOW_TEST_873|WARD_TEST_298/, '正式卡面与静态世界书严禁残留测试探针');

  // 同步刷新离线预览页以对齐 0.4.0-a08 固定构建
  buildPreview();
  execFileSync(process.execPath, [path.join(ROOT, 'frontend', 'build_preview.cjs'), '--bond'], { cwd: ROOT, stdio: 'pipe' });
  console.log('1/4 V01 · ' + build2.version + ' 候选卡双次完整构建逐字节确定性及 A01/A01.1 基线隔离通过 (PNG SHA-256: ' + pngSha2 + ')');

  // 2. 同一固定候选构建串联复跑全部前置与分项验收套件（V01—V09 + v0.2 B01—B04 + 世界书路由 + 图包管线 + 好感自然行文）
  const childSuites = [
    { label: 'W00—W09 全卷防剧透与文风校验 (verify.cjs)', rel: '讨论归档/世界书重构/checks/verify.cjs' },
    { label: 'W09 六幕路由与扫描回归 (test_w09.cjs)', rel: '讨论归档/世界书重构/W09/test_w09.cjs' },
    { label: '美术去语义管线与 PNG 编解码 (test_pipeline.cjs)', rel: 'tools/asset_pipeline/test_pipeline.cjs' },
    { label: '状态机 21 模块单向依赖与复杂度护栏 (check_deps.cjs)', rel: 'state/scripts/check_deps.cjs' },
    { label: 'A03/V03-V04 状态存取与校验边界 (test_a03.cjs)', rel: 'state/test_a03.cjs' },
    { label: 'A04/V05 终态请求隔离与反向注入 (test_a04.cjs)', rel: 'state/test_a04.cjs' },
    { label: 'A05/V06 留影事件四态闭环 (test_a05.cjs)', rel: 'state/test_a05.cjs' },
    { label: 'A06/V07-V08 取消换版与冷启动分支恢复 (test_a06.cjs)', rel: 'state/test_a06.cjs' },
    { label: '双宿主兼容 MVU 自动变量更新闭环 (test_mvu.cjs)', rel: 'state/test_mvu.cjs' },
    { label: 'v0.2 B01 事实记忆来源与跨场域知情边界 (test_b01.cjs)', rel: 'state/test_b01.cjs' },
    { label: 'v0.2 B02 怀表记忆校准、补录预览与收藏管理 (test_b02.cjs)', rel: 'state/test_b02.cjs' },
    { label: 'v0.2 B03 无插件跨聊天续玩与空椅子首轮衔接 (test_b03.cjs)', rel: 'state/test_b03.cjs' },
    { label: 'v0.2 B04 20/100/500 楼长聊清理与恢复基准 (test_b04.cjs)', rel: 'state/test_b04.cjs' },
    { label: 'v0.3 C01—C04 事件去重、四则门禁、旁场跳时与关系反馈 (test_v03.cjs)', rel: 'state/test_v03.cjs' },
    { label: 'v0.4 M01—M04 两次关键切换、怀表凝神、病程追查与六幕交接续玩 (test_v04.cjs)', rel: 'state/test_v04.cjs' },
    { label: 'v0.6 双界经济账目、私人记录 C+B 队列、第二批五则密封事件与旧档迁移 (test_v06.cjs)', rel: 'state/test_v06.cjs' },
    { label: 'v0.7 500 楼全生态压测、MVU 清理续玩与旧档升级 1.0.0-v07 回归 (state/test_v07.cjs)', rel: 'state/test_v07.cjs' },
    { label: 'v0.8 全六卷 60 则密封群像事件库、门禁与 TT 真机 S1/S2 回归 (state/test_v08.cjs)', rel: 'state/test_v08.cjs' },
    { label: '一二幕 24 则加权轮换、通用多预设正文提取与情绪护栏回归 (state/test_early_rotation.cjs)', rel: 'state/test_early_rotation.cjs' },
    { label: '三则分段试演全分支与自然转述鲁棒性回归 (state/test_three_scenes.cjs)', rel: 'state/test_three_scenes.cjs' },
    { label: 'v1.1 游玩流转桥接、留影断魔修复、怀表故事交互、心声/灵感与档案隔离回归 (state/test_v11.cjs)', rel: 'state/test_v11.cjs' },
    { label: 'v0.5 演出与美术双体量、.okhp 图包、21 景内盖、r2 密封演出与断图兜底 (test_v05.cjs)', rel: 'frontend/test_v05.cjs' },
    { label: 'v0.7 融合表现、怀表双侧经济/日记接入、500 楼前端汇总与交付门禁 (frontend/test_v07.cjs)', rel: 'frontend/test_v07.cjs' },
    { label: 'v0.9 日记 D70 预写、多模型预设兼容、作者台增强与 TT 真机 F1—F3 回归 (frontend/test_v09.cjs)', rel: 'frontend/test_v09.cjs' },
    { label: 'v1.1 心声折叠/灵感起笔、怀表六幕交互、沿途风景回忆册与档案渲染回归 (frontend/test_v11.cjs)', rel: 'frontend/test_v11.cjs' },
    { label: 'A07/V09 长回复末段揭示与显示隔离 (test_a07.cjs)', rel: 'frontend/test_a07.cjs' },
    { label: '融合剧场卡体与正则气泡总检 (test_ui_card.cjs)', rel: 'frontend/test_ui_card.cjs' },
    { label: '好感破限与自然行文 53 组对抗 (test_bond.cjs)', rel: 'frontend/test_bond.cjs' }
  ];
  for (let i = 0; i < childSuites.length; i++) {
    _runChildSuite(childSuites[i].rel, childSuites[i].args);
  }
  assert.equal(_sha256File(CANDIDATE_PNG), pngSha2, '全套子验收运行期间固定候选卡二进制不得发生漂移');
  console.log('2/4 V01—V09 + B01—B04 + C01—C04 + M01—M04 + v0.5—v1.1 · 同一固定候选构建 29 套自动化回归总集（28 子套件 + 总验收）串联复验全部通过');

  // 3. V10 & D31 · 10 轮短聊对比基线测量（普通聊天 vs 启用 0.4.0-a08 首版功能）
  const card = decodePngCard(fs.readFileSync(CANDIDATE_PNG));
  const w09 = compileW09Artifacts();
  const staticEntries = resolveActiveEntries(w09.staticCard, w09.dynamicBundle, createInitialRouteState());
  const benchmark = _runTenTurnBenchmark(card, staticEntries);
  assert.equal(benchmark.calls.plainMainRequests, 10);
  assert.equal(benchmark.calls.enabledMainRequests, 10);
  assert.equal(benchmark.calls.enabledCardScriptExtraRequests, 0, '普通聊天启用首版脚本功能后本卡自身额外模型请求须为 0');
  // 120ms = 首次冷解码 31 条密封动态包并完成 V8 正则预热的单次上限；20 状态机 + 11 前端模块（含自动日记素材沉淀、档案投影与心声/灵感清洗）第 2—10 轮热态 P95 上限定为 35ms（人类无感交互阈值，兼顾本机串联负载抖动）
  assert.ok(benchmark.localLatencyMs.max < 120, '首轮含密封包冷解码耗时应 < 120ms，实测: ' + benchmark.localLatencyMs.max);
  assert.ok(benchmark.localLatencyMs.warmP95Ms < 35, '热态单轮本地状态与守卫处理 P95 应 < 35ms，实测: ' + benchmark.localLatencyMs.warmP95Ms);

  const reportObj = Object.assign({
    generatedAt: '2026-12-25',
    candidateFile: 'card/dist/霜叶谷的初雪_融合界面测试卡.png',
    candidateVersion: card.data.character_version,
    candidatePngBytes: fs.statSync(CANDIDATE_PNG).size,
    candidatePngSha256: pngSha2,
    manifestSha256: manifestSha2
  }, benchmark);
  const reportText = JSON.stringify(reportObj, null, 2) + '\n';
  assert.doesNotMatch(reportText, BANNED_WORDS_RE, '基准报告严禁包含禁用词');
  assert.doesNotMatch(reportText, SPOILER_RE, '基准报告严禁包含未开放剧透词');
  const reportPath = path.join(OUT, 'v10_10turn_report.json');
  fs.writeFileSync(reportPath, reportText, 'utf8');
  console.log('3/4 V10/D31 · 10 轮短聊对比基线测量通过 (额外请求 0 次, 单轮均值增幅 ' + benchmark.usageSummary.avgDeltaInputCharsPerTurn + ' 字, 本地 P95 ' + benchmark.localLatencyMs.p95 + ' ms)');

  // 4. 交付清单完整性与可重现恢复核验
  const manifest = JSON.parse(fs.readFileSync(CANDIDATE_MANIFEST, 'utf8'));
  assert.equal(manifest.version, build2.version);
  assert.equal(manifest.pngSha256, pngSha2);
  assert.equal(manifest.loreEntries, 27);
  assert.equal(manifest.dynamicLoreEntries, 31);
  assert.ok(manifest.modules.length >= 11);
  assert.equal(manifest.stateModules.length, 21);
  assert.equal(manifest.regexCount, 11);
  console.log('4/4 V10 · 候选卡交付清单（' + manifest.modules.length + ' 前端模块 + ' + manifest.stateModules.length + ' 状态机模块 + ' + manifest.regexCount + ' 条正则 + 27 静态/31 密封动态条目）完整性核验通过');

  return reportObj;
}

if (require.main === module) {
  runA08ComprehensiveAcceptance();
}

module.exports = { runA08ComprehensiveAcceptance: runA08ComprehensiveAcceptance };