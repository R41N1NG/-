/**
 * @module      test_a04
 * @updated     2026-12-25 00:52
 * @status      active
 * @reason      覆盖 A04（V05 酒馆最终请求）十大组无头与模拟宿主全链路回归：密封包等价性、开场去重、雪地/病房互斥探针、主副请求双路隔离、取消零残留、玩家拒聊当轮撤回、换版父楼重算、旁场与远期状态栏清洗、02.07 二级裁剪及 500 轮零泄漏
 * @deps        build_sealed_pack, build_state_script, png_card_codec, W09/router
 * @provides    { runA04Tests }
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');

const { buildSealedRuntimePack } = require('./build_sealed_pack.cjs');
const { _loadStateNamespace } = require('./test_a03.cjs');
const { decodePngCard } = require('../tools/asset_pipeline/png_card_codec.cjs');
const { resolveActiveEntries, simulateSillyTavernScan } = require('../讨论归档/世界书重构/W09/router.cjs');
const { compileW09Artifacts } = require('../讨论归档/世界书重构/W09/build_w09.cjs');

const ROOT = path.resolve(__dirname, '..');
const DELIVERED_PNG = path.join(ROOT, 'card', 'dist', '霜叶谷的初雪_融合界面测试卡.png');

const SPOILER_RE = /奥克赫斯症|西幻|现代|两界通用|双界|另一世界|医院|病房|管床|守夜|昏迷|衰退|病程|退稿|退了稿|换界|切幕/;
const BANNED_WORDS_RE = /极其|极度|彻底|臣服|献祭|近乎于|近乎|绝对|尽数|不可或缺|顺从|终极|神坛/;

function _plain(val) {
  return val === undefined ? undefined : JSON.parse(JSON.stringify(val));
}

function _createA04SimulatedTavern(card, opts) {
  const options = opts || {};
  const hostBus = new EventEmitter();
  const helperBus = new EventEmitter();
  const extensionPrompts = {};
  const pagehideCallbacks = [];
  let uninjectCalls = 0;

  const chats = {
    chat_main: [
      {
        name: card.data.name,
        is_user: false,
        mes: card.data.first_mes,
        swipes: [card.data.first_mes],
        swipe_id: 0,
        variables: []
      }
    ],
    chat_branch: [
      {
        name: card.data.name,
        is_user: false,
        mes: card.data.first_mes,
        swipes: [card.data.first_mes],
        swipe_id: 0,
        variables: []
      }
    ]
  };

  let activeChatId = 'chat_main';
  const context = {
    characterId: 0,
    get chatId() { return activeChatId; },
    get chat() { return chats[activeChatId]; },
    extensionPrompts: extensionPrompts,
    characters: [
      {
        name: card.data.name,
        avatar: '霜叶谷的初雪.png',
        data: { extensions: JSON.parse(JSON.stringify(card.data.extensions)) }
      }
    ],
    eventSource: hostBus,
    event_types: {
      CHAT_CHANGED: 'CHAT_CHANGED',
      MESSAGE_SENT: 'MESSAGE_SENT',
      GENERATION_STARTED: 'GENERATION_STARTED',
      CHAT_COMPLETION_PROMPT_READY: 'CHAT_COMPLETION_PROMPT_READY',
      GENERATE_AFTER_COMBINE_PROMPTS: 'GENERATE_AFTER_COMBINE_PROMPTS',
      GENERATION_STOPPED: 'GENERATION_STOPPED',
      GENERATION_ENDED: 'GENERATION_ENDED',
      MESSAGE_RECEIVED: 'MESSAGE_RECEIVED',
      MESSAGE_SWIPED: 'MESSAGE_SWIPED',
      MESSAGE_EDITED: 'MESSAGE_EDITED',
      MESSAGE_DELETED: 'MESSAGE_DELETED'
    },
    saveChatConditional: function () {}
  };

  if (!options.disableDirectSetPrompt) {
    context.setExtensionPrompt = function (key, value, position, depth, scan, role) {
      if (position === -1 && !value) {
        delete extensionPrompts[key];
        return;
      }
      extensionPrompts[key] = { value: value, position: position, depth: depth, scan: scan, role: role };
    };
  }

  const tavernHelper = {
    getVariables: function (opt) {
      const chat = context.chat;
      const idx = opt.message_id;
      const msg = chat[idx];
      const sw = msg.swipe_id ?? 0;
      return JSON.parse(JSON.stringify((msg.variables && msg.variables[sw]) || {}));
    },
    replaceVariables: function (payload, opt) {
      const chat = context.chat;
      const msg = chat[opt.message_id];
      const sw = msg.swipe_id ?? 0;
      if (!Array.isArray(msg.variables)) msg.variables = [];
      msg.variables[sw] = JSON.parse(JSON.stringify(payload));
    },
    injectPrompts: function (items) {
      const ids = [];
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        ids.push(it.id);
        extensionPrompts[it.id] = { value: it.content, position: 1, depth: it.depth, scan: Boolean(it.should_scan), role: 0 };
      }
      return {
        uninject: function () {
          uninjectCalls++;
          for (let k = 0; k < ids.length; k++) delete extensionPrompts[ids[k]];
        }
      };
    },
    eventOn: function (evt, fn) {
      helperBus.on(evt, fn);
      return function () { helperBus.off(evt, fn); };
    }
  };

  const fakeWin = {
    SillyTavern: { getContext: function () { return context; } },
    TavernHelper: tavernHelper,
    eventOn: tavernHelper.eventOn,
    addEventListener: function (ev, fn) {
      if (ev === 'pagehide') pagehideCallbacks.push(fn);
    },
    CustomEvent: function (type, init) { this.type = type; this.detail = init && init.detail; },
    dispatchEvent: function () {}
  };
  fakeWin.parent = fakeWin;

  const stateScript = card.data.extensions.tavern_helper.scripts[1].content;
  vm.runInNewContext(stateScript, { window: fakeWin, globalThis: fakeWin, Date: Date, TextDecoder: TextDecoder, Uint8Array: Uint8Array });

  /**
   * 模拟酒馆原生组包管道：静态 character_book 扫描 + 聊天历史 + extensionPrompts 合成为将发往模型的 messages 数组
   */
  function assembleNativeOutgoingChat(extraDuplicateEntryId) {
    const bookEntries = card.data.character_book.entries;
    const rawHistory = context.chat.filter(function (m) { return !m.is_system && !m.is_hidden; });
    const scanText = rawHistory.slice(-4).map(function (m) { return m.mes; }).join('\n');
    const out = [
      { role: 'system', content: card.data.description },
      { role: 'system', content: card.data.personality + '\n' + card.data.scenario }
    ];

    for (let i = 0; i < bookEntries.length; i++) {
      const e = bookEntries[i];
      if (!e.enabled) continue;
      let hit = Boolean(e.constant);
      if (!hit) {
        for (let k = 0; k < e.keys.length; k++) {
          const key = e.keys[k];
          const rm = /^\/([\w\W]+?)\/([gimsuy]*)$/.exec(key);
          if (rm ? new RegExp(rm[1], rm[2]).test(scanText) : scanText.indexOf(key) >= 0) {
            hit = true;
            break;
          }
        }
      }
      if (hit) {
        out.push({ role: 'system', content: e.content });
        if (extraDuplicateEntryId && e.id === extraDuplicateEntryId) {
          // 模拟玩家同时在全局世界书与角色世界书重复勾选导致的双份静态条目拼装
          out.push({ role: 'system', content: e.content });
        }
      }
    }

    for (let m = 0; m < rawHistory.length; m++) {
      const msg = rawHistory[m];
      out.push({
        role: msg.is_user ? 'user' : 'assistant',
        content: msg.mes,
        audience: msg.audience,
        relayedToUser: msg.relayedToUser
      });
    }

    const extKeys = Object.keys(extensionPrompts);
    for (let x = 0; x < extKeys.length; x++) {
      const ep = extensionPrompts[extKeys[x]];
      if (ep && ep.value && ep.position >= 0) {
        assert.equal(ep.scan, false, '动态反向注入条目必须强制 should_scan:false 防递归串触发');
        out.push({ role: 'system', content: ep.value });
      }
    }
    return out;
  }

  return {
    api: fakeWin.__OKH_STATE__,
    chats: chats,
    hostBus: hostBus,
    extensionPrompts: extensionPrompts,
    pagehideCallbacks: pagehideCallbacks,
    getUninjectCalls: function () { return uninjectCalls; },
    switchChat: function (id) { activeChatId = id; hostBus.emit('CHAT_CHANGED'); },
    assembleNativeOutgoingChat: assembleNativeOutgoingChat
  };
}

function runA04Tests() {
  // 1. 密封包确定性构建、纯 JS 双路径 UTF-8 解码与 W09 全分幕路由等价性核验
  const packA = buildSealedRuntimePack();
  const packB = buildSealedRuntimePack();
  assert.equal(packA.sealed, packB.sealed, '两次构建的密封动态世界书包必须逐字节一致（V01）');
  assert.equal(packA.staticCount, 27);
  assert.equal(packA.dynamicCount, 31);
  assert.equal(SPOILER_RE.exec(packA.sealed), null, '密封串字面不得命中任何跨期或破壁剧透词');
  assert.equal(BANNED_WORDS_RE.exec(packA.sealed), null);

  const SM = _loadStateNamespace();
  const decodedRuntime = SM.lore.decodeSealedPack(packA.sealed);
  assert.ok(decodedRuntime && decodedRuntime.dynamicEntries.length === 31);
  assert.equal(decodedRuntime.staticEntries.length, 27);

  // 验证无 TextDecoder 环境下的纯 JS UTF-8 回退解码完全等价
  const sandboxNoTD = { OKH_SM: {}, JSON: JSON, Object: Object, Array: Array, String: String, Number: Number, Boolean: Boolean, Math: Math, RegExp: RegExp, Set: Set, Uint8Array: Uint8Array };
  sandboxNoTD.globalThis = sandboxNoTD;
  vm.createContext(sandboxNoTD);
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'src/app/sm_schema.js'), 'utf8'), sandboxNoTD);
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'src/app/sm_lore.js'), 'utf8'), sandboxNoTD);
  const decodedPureJs = sandboxNoTD.OKH_SM.lore.decodeSealedPack(packA.sealed);
  assert.deepEqual(JSON.parse(JSON.stringify(decodedPureJs)), JSON.parse(JSON.stringify(decodedRuntime)), '无 TextDecoder 时纯 JS UTF-8 解码须与原生解码逐字段一致');

  const entry0207 = decodedRuntime.dynamicEntries.find(e => e.gate === 'g_0207');
  const uid0207 = entry0207.uid;
  const para1Of0207 = entry0207.partialContent.trim();
  const para2Of0207 = entry0207.content.slice(entry0207.partialContent.length).trim();
  assert.ok(para1Of0207.length > 20 && para2Of0207.length > 20, '02.07 应具备非空的首段信面事实与次段人物心迹');
  const uidA2Open = decodedRuntime.dynamicEntries.find(e => e.gate === 'g_a2_open').uid;
  const uidLynn = decodedRuntime.dynamicEntries.find(e => e.gate === 'g_r2_lynn').uid;
  const hook0801Entry = decodedRuntime.dynamicEntries.find(e => e.gate === 'g_h0801');
  const uidHook0801 = hook0801Entry.uid;
  const hook0801Body = hook0801Entry.content.trim();

  // 对照 W09 离线路由器核对 7 个关键分幕与知情裁剪状态的激活结果一致性
  const w09 = compileW09Artifacts();
  const equivalenceMatrix = [
    {
      label: 'Act1 r1 开场常态',
      messages: [{ role: 'user', content: '魔法学会回信怎么说？给留影术起好名字了吗？' }],
      w09State: { world: 'fantasy', act: 1 },
      smState: { _act: 1, _realm: 'r1', _route: {} }
    },
    {
      label: 'Act1 r1 主角独自读到原信单段裁剪',
      messages: [{ role: 'user', content: '走出门吹吹风。' }],
      w09State: { world: 'fantasy', act: 1, evidence: { letterRead: true, rejectionJustUnlocked: true } },
      smState: { _act: 1, _realm: 'r1', _route: { gates: ['g0207_doc'], freshGates: ['g0207_doc'] } }
    },
    {
      label: 'Act2 r2 首轮抵达',
      messages: [{ role: 'user', content: '这里是哪里？林恩和护士长奥罗拉都在吗？' }],
      w09State: { world: 'modern', act: 2, act2FirstArrival: true, evidence: { lynnActive: true } },
      smState: { _act: 2, _realm: 'r2', _route: { phase: 'a2_init', gates: ['g_lynn'] } }
    },
    {
      label: 'Act4 r1 魔力转弱子阶段',
      messages: [{ role: 'user', content: '妮丝今天施法好像有些吃力。' }],
      w09State: { world: 'fantasy', act: 4, act4Phase: 'decline' },
      smState: { _act: 4, _realm: 'r1', _route: { phase: 'a4_wane' } }
    },
    {
      label: 'Act5 r2 核心原委揭明',
      messages: [{ role: 'user', content: '古兰教授，把整件事的来龙去脉告诉我吧。' }],
      w09State: { world: 'modern', act: 5, act5Phase: 'connected', evidence: { nightWatchTruthUncovered: true } },
      smState: { _act: 5, _realm: 'r2', _route: { phase: 'a5_link', gates: ['g_a5_core'] } }
    },
    {
      label: 'Act6 r1 两边安顿尾声（保持联通）',
      messages: [{ role: 'user', content: '春天到了，大家一起在院子里喝茶。' }],
      w09State: { world: 'fantasy', act: 6, act5Phase: 'connected', bothSidesSettled: true },
      smState: { _act: 6, _realm: 'r1', _route: { settled: 2 } }
    },
    {
      label: 'Act6 r1 两边安顿尾声（断联独立续玩）',
      messages: [{ role: 'user', content: '春天到了，大家一起在院子里喝茶。' }],
      w09State: { world: 'fantasy', act: 6, act5Phase: 'connected', bothSidesSettled: true, disconnected: true },
      smState: { _act: 6, _realm: 'r1', _route: { settled: 2, unlinked: true } }
    }
  ];

  for (const c of equivalenceMatrix) {
    const w09Pool = resolveActiveEntries(w09.staticCard, w09.dynamicBundle, c.w09State);
    const expected = simulateSillyTavernScan(w09Pool, c.messages);
    const poolRes = SM.lore.resolveActivePool(decodedRuntime, c.smState, {});
    const actual = SM.lore.selectScannedEntries(decodedRuntime, poolRes.pool, c.messages, { present: poolRes.present });
    assert.deepEqual(
      Array.from(actual.activated, e => e.uid),
      expected.activated.map(e => e.uid),
      c.label + ' 运行时路由与 W09 离线真源不一致'
    );
    for (let idx = 0; idx < actual.activated.length; idx++) {
      assert.equal(actual.activated[idx].content, expected.activated[idx].content, c.label + ' 条目裁剪正文不一致');
    }
  }
  console.log('1/10 密封包确定性构建、纯 JS 双路径解码与 W09 六幕路由全等价核验通过');

  // 2. V05 · 直接解码交付单文件 PNG 验证开场首轮请求：所需材料仅出现 1 次、重复静态块自动去重、零未开放泄露
  assert.ok(fs.existsSync(DELIVERED_PNG), '缺少交付单文件 PNG: ' + DELIVERED_PNG);
  const deliveredCard = decodePngCard(fs.readFileSync(DELIVERED_PNG));
  assert.match(deliveredCard.data.character_version, /^(?:0\.(?:4\.0-a0[4-9]|5\.0-b0[1-9]|6\.0-c0[1-9]|7\.0-m0[1-9]|8\.0-v0[1-9])|1\.0\.0-v0[7-9]|1\.1\.\d+)$/);

  const sim = _createA04SimulatedTavern(deliveredCard);
  sim.chats.chat_main.push({
    name: '旅人',
    is_user: true,
    mes: '我往她身边靠了半步，笑着问她：“魔法学会那边回信怎么说？你给这道留影术起好名字了吗？”'
  });
  sim.hostBus.emit('MESSAGE_SENT', 1);
  sim.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);

  // 故意传入重复的静态条目 id=1（模拟宿主双重挂载同一世界书），检验守卫器去重后开场材料仅保留 1 份
  const outTurn1 = sim.assembleNativeOutgoingChat(1);
  sim.hostBus.emit('CHAT_COMPLETION_PROMPT_READY', { chat: outTurn1, dryRun: false });
  const audits1 = _plain(sim.api.getPromptAudits());
  assert.equal(audits1.length, 1);
  const a1 = audits1[0];
  assert.equal(a1.requestKind, 'main');
  assert.equal(a1.realm, 'r1');
  assert.deepEqual(a1.injectedIds, [], '开场首轮不应注入任何未解锁动态条目');
  assert.equal(a1.maxStaticCopies, 1, 'V05 开场所需材料在最终对外请求中必须只出现 1 次');
  assert.ok(a1.dedupedStaticCount >= 1, '重复挂载的静态世界书副本必须被自动去重');
  assert.equal(a1.suspendedLeakCount, 0);
  assert.deepEqual(a1.lockedLeakIds, [], '31 条未开放动态条目特征串必须零泄露');
  assert.equal(a1.hasCutawayLeak, false);
  assert.equal(a1.hasInternalMetaLeak, false);
  assert.deepEqual(a1.probeCounts, { r1: 0, r2: 0 }, '正式游玩默认关闭测试探针标记');

  // 同步验证文本补全（GENERATE_AFTER_COMBINE_PROMPTS）管道去重与审计
  const combinedDupPrompt = outTurn1.map(m => m.content).join('\n\n') + '\n\n' + deliveredCard.data.character_book.entries[0].content;
  const textEv = { prompt: combinedDupPrompt, dryRun: false };
  sim.hostBus.emit('GENERATE_AFTER_COMBINE_PROMPTS', textEv);
  const a1Text = sim.api.getPromptAudits().pop();
  assert.equal(a1Text.maxStaticCopies, 1, '文本补全合流管道亦须确保静态材料仅出现 1 次');
  assert.equal(a1Text.dedupedStaticCount, 1);
  sim.hostBus.emit('GENERATION_ENDED');
  console.log('2/10 V05 · 开场首轮材料仅出现 1 次（双管道静态去重）与 31 条未开放内容零泄露核验通过');

  // 3. V05 · 互斥探针标记（SNOW_TEST_873 / WARD_TEST_298）、转场收尾当楼保原界与入 r2 剥离 24 条 r1 静态块
  sim.api.configureProbe({ enabled: true, r1Marker: 'SNOW_TEST_873', r2Marker: 'WARD_TEST_298' });
  sim.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
  const outProbeR1 = sim.assembleNativeOutgoingChat();
  sim.hostBus.emit('CHAT_COMPLETION_PROMPT_READY', { chat: outProbeR1, dryRun: false });
  const auditProbeR1 = _plain(sim.api.getPromptAudits().pop());
  assert.deepEqual(auditProbeR1.probeCounts, { r1: 1, r2: 0 }, 'r1 场域下互斥标记须为 SNOW=1, WARD=0');
  sim.hostBus.emit('GENERATION_ENDED');

  // 落盘第 2 楼并标记为“转场收尾当楼”（closing: true, fromRealm: 'r1', realm: 'r2'）：当楼继续续写时仍须维持原场域 r1
  sim.chats.chat_main.push({
    name: deliveredCard.data.name,
    is_user: false,
    mes: '妮丝把留影晶片妥善收进衣袋，夜色渐深。',
    swipes: ['妮丝把留影晶片妥善收进衣袋，夜色渐深。'],
    swipe_id: 0,
    variables: []
  });
  sim.hostBus.emit('MESSAGE_RECEIVED', 2);
  const trClosing = sim.api.applyRouteTransition(2, { act: 2, realm: 'r2', closing: true, fromRealm: 'r1' });
  assert.equal(trClosing.ok, true);

  sim.hostBus.emit('GENERATION_STARTED', 'continue', {}, false);
  const outClosing = sim.assembleNativeOutgoingChat();
  sim.hostBus.emit('CHAT_COMPLETION_PROMPT_READY', { chat: outClosing, dryRun: false });
  const auditClosing = _plain(sim.api.getPromptAudits().pop());
  assert.equal(auditClosing.realm, 'r1', '转场收尾当楼尚未确认下一楼入场前须维持原场域 r1');
  assert.deepEqual(auditClosing.probeCounts, { r1: 1, r2: 0 });
  sim.hostBus.emit('GENERATION_ENDED');

  // 推进至第 4 楼确认真实进入第二场域 r2（Act 2 首轮入场）
  sim.chats.chat_main.push({ name: '旅人', is_user: true, mes: '我睁开眼睛环顾四周，奥罗拉和林恩都在吗？' });
  sim.chats.chat_main.push({
    name: deliveredCard.data.name,
    is_user: false,
    mes: '走廊灯光安静柔和，奥罗拉停下脚步看向这边。',
    swipes: ['走廊灯光安静柔和，奥罗拉停下脚步看向这边。'],
    swipe_id: 0,
    variables: []
  });
  sim.hostBus.emit('MESSAGE_RECEIVED', 4);
  const trEnterR2 = sim.api.applyRouteTransition(4, { act: 2, realm: 'r2', phase: 'a2_init', unlockGates: ['g_lynn'] });
  assert.equal(trEnterR2.ok, true);

  sim.chats.chat_main.push({ name: '旅人', is_user: true, mes: '奥罗拉，林恩刚才去哪儿了？' });
  sim.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
  const outProbeR2 = sim.assembleNativeOutgoingChat();
  sim.hostBus.emit('CHAT_COMPLETION_PROMPT_READY', { chat: outProbeR2, dryRun: false });
  const auditProbeR2 = _plain(sim.api.getPromptAudits().pop());
  assert.equal(auditProbeR2.realm, 'r2');
  assert.deepEqual(auditProbeR2.probeCounts, { r1: 0, r2: 1 }, '确认进入 r2 后互斥标记须翻转为 SNOW=0, WARD=1');
  assert.equal(auditProbeR2.suspendedLeakCount, 0, '进入 r2 后宿主原生挂入的 24 条 r1 专属静态条目必须从终态请求中剥离清零');
  assert.equal(auditProbeR2.staticHitCount, 2, '进入 r2 单女主对话时仅保留 2 条常驻共用基础调度条目（第 3 条共用横向友谊按需休眠）');
  assert.ok(auditProbeR2.injectedIds.includes(uidA2Open) && auditProbeR2.injectedIds.includes(uidLynn));
  assert.deepEqual(auditProbeR2.lockedLeakIds, [], 'Act 4/5/6 未到期动态条目在 Act 2 r2 中仍须零泄露');
  sim.hostBus.emit('GENERATION_ENDED');

  // 关闭测试探针后两边标记均归零
  sim.api.configureProbe({ enabled: false });
  sim.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
  const outProbeOff = sim.assembleNativeOutgoingChat();
  sim.hostBus.emit('CHAT_COMPLETION_PROMPT_READY', { chat: outProbeOff, dryRun: false });
  assert.deepEqual(_plain(sim.api.getPromptAudits().pop().probeCounts), { r1: 0, r2: 0 });
  sim.hostBus.emit('GENERATION_ENDED');
  console.log('3/10 V05 · 雪地/病房互斥探针翻转、转场收尾保原界与 r2 剥离 24 条 r1 静态块核验通过');

  // 4. V05 · 主请求与额外副请求（quiet / quiet_prompt / dryRun / MVU stat_data 序列化）双路分开核查
  sim.api.configureProbe({ enabled: true });

  // 4a. dryRun 试算：不向宿主注入动态块，审计归入 dry_run
  sim.hostBus.emit('GENERATION_STARTED', 'normal', {}, true);
  assert.equal(Object.keys(sim.extensionPrompts).length, 0, 'dryRun 试算不得向宿主写入动态扩展提示');
  sim.hostBus.emit('CHAT_COMPLETION_PROMPT_READY', { chat: sim.assembleNativeOutgoingChat(), dryRun: true });
  assert.equal(sim.api.getPromptAudits().pop().requestKind, 'dry_run');

  // 4b. quiet / quiet_prompt 额外副请求：零动态注入、零探针串入，且同样剥除跨场域静态块
  sim.hostBus.emit('GENERATION_STARTED', 'quiet', { quiet_prompt: '生成简短章节摘要' }, false);
  assert.equal(Object.keys(sim.extensionPrompts).length, 0, 'quiet 额外请求不得挂载剧情反向注入条目');
  const quietOut = sim.assembleNativeOutgoingChat();
  sim.hostBus.emit('CHAT_COMPLETION_PROMPT_READY', { chat: quietOut, dryRun: false });
  const quietAudit = _plain(sim.api.getPromptAudits().pop());
  assert.equal(quietAudit.requestKind, 'extra');
  assert.deepEqual(quietAudit.injectedIds, []);
  assert.deepEqual(quietAudit.probeCounts, { r1: 0, r2: 0 });
  assert.equal(quietAudit.suspendedLeakCount, 0, 'quiet 额外请求在 r2 下同样剥离 r1 静态块防串界污染摘要');
  sim.hostBus.emit('GENERATION_ENDED');

  // 4c. MVU 独立副请求载荷核查：直接序列化消息槽 stat_data，确认零内部元数据与零未开放字段泄露
  const rawSavedStatData = sim.chats.chat_main[4].variables[0].stat_data;
  assert.deepEqual(
    Object.keys(rawSavedStatData).sort(),
    _plain(SM.schema.PUBLIC_ROOT_KEYS).sort(),
    '存档消息槽 stat_data 必须仅含 14 项公开字段，严禁混入 _act/_realm/_meta/_route'
  );
  const mvuSubPayload = {
    messages: [
      { role: 'system', content: '根据最新一轮对话增量更新 JSON 变量。' },
      { role: 'user', content: JSON.stringify(rawSavedStatData) }
    ]
  };
  const mvuAudit = _plain(sim.api.inspectPayload(mvuSubPayload.messages, { requestKind: 'extra', genType: 'mvu_subrequest' }));
  assert.equal(mvuAudit.requestKind, 'extra');
  assert.equal(mvuAudit.hasInternalMetaLeak, false, 'MVU 变量副请求不得泄露任何 _okh_meta/_route 内部字段');
  assert.deepEqual(mvuAudit.lockedLeakIds, []);
  console.log('4/10 V05 · 主请求与 dryRun/quiet/MVU 额外副请求双路隔离核查通过');

  // 5. V05 · 生成中途停止取消（GENERATION_STOPPED）后零残留与过期 flightId 抢占拦截
  sim.api.stageTurnHooks({ hook0801: true });
  sim.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
  assert.equal(sim.api.getInjectionSnapshot().active, true);
  assert.ok(Object.keys(sim.extensionPrompts).length >= 2, '生成进行中动态条目与探针已挂载');

  // 玩家在流式返回前点击停止（取消）
  sim.hostBus.emit('GENERATION_STOPPED');
  assert.equal(sim.api.getInjectionSnapshot().active, false, '取消后单飞状态须立即归零');
  assert.equal(Object.keys(sim.extensionPrompts).length, 0, '取消后 extensionPrompts 字典须清空且删除键名');

  // 取消后关闭探针再发一次普通请求：此前暂存的 hook0801 与旧探针均零残留
  sim.api.configureProbe({ enabled: false });
  sim.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
  const afterCancelOut = sim.assembleNativeOutgoingChat();
  sim.hostBus.emit('CHAT_COMPLETION_PROMPT_READY', { chat: afterCancelOut, dryRun: false });
  const afterCancelAudit = _plain(sim.api.getPromptAudits().pop());
  assert.equal(afterCancelAudit.injectedIds.includes(uidHook0801), false, '取消上一轮生成后，未发出的单轮钩子不得残留到下一轮');
  assert.deepEqual(afterCancelAudit.probeCounts, { r1: 0, r2: 0 });
  sim.hostBus.emit('GENERATION_ENDED');

  // 直接校验 sm_inject 过期 flightId 迟到回调无法覆盖新批次
  const sinkLog = {};
  const rawBridge = SM.inject.createInjectionBridge({
    setPrompt: function (id, txt) { sinkLog[id] = txt; },
    clearPrompt: function (id) { delete sinkLog[id]; }
  });
  const fOld = rawBridge.beginFlight({ chatScope: '0::c1', parentKey: '2:0:abc', kind: 'normal' });
  const fNew = rawBridge.beginFlight({ chatScope: '0::c1', parentKey: '2:0:abc', kind: 'normal' });
  const staleCommit = rawBridge.commitFlight(fOld.flightId, { chatScope: '0::c1', parentKey: '2:0:abc', blocks: [{ content: 'STALE', depth: 3 }] });
  assert.equal(staleCommit.ok, false);
  assert.equal(staleCommit.reason, 'stale_flight');
  assert.equal(Object.keys(sinkLog).length, 0);
  rawBridge.commitFlight(fNew.flightId, { chatScope: '0::c1', parentKey: '2:0:abc', blocks: [{ content: 'FRESH', depth: 3 }] });
  assert.equal(Object.keys(sinkLog).length, 1);
  rawBridge.clearActive('done');
  assert.equal(Object.keys(sinkLog).length, 0);
  console.log('5/10 V05 · 生成中途取消（GENERATION_STOPPED）后零残留与过期 flightId 拦截通过');

  // 6. 玩家在 MESSAGE_SENT 拒绝或岔开话题时当轮即时撤回 08.01 可选起笔（兼容两种宿主事件先后顺序）
  // 顺序 A：MESSAGE_SENT 先于 GENERATION_STARTED（SillyTavern 原生发送顺序）
  sim.api.stageTurnHooks({ hook0801: true });
  sim.chats.chat_main.push({ name: '旅人', is_user: true, mes: '算了，先别提那件事，我想安静歇一会儿。' });
  sim.hostBus.emit('MESSAGE_SENT', sim.chats.chat_main.length - 1);
  sim.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
  const outRefuseA = sim.assembleNativeOutgoingChat();
  sim.hostBus.emit('CHAT_COMPLETION_PROMPT_READY', { chat: outRefuseA, dryRun: false });
  const auditRefuseA = sim.api.getPromptAudits().pop();
  assert.equal(auditRefuseA.injectedIds.includes(uidHook0801), false, '玩家明确拒聊时当轮必须撤下 08.01 可选起笔');
  assert.equal(auditRefuseA.hook0801Withdrawn, true);
  sim.hostBus.emit('GENERATION_ENDED');

  // 顺序 B：GENERATION_STARTED 先挂载，随后 MESSAGE_SENT 落楼复核并即时重装撤下
  sim.api.stageTurnHooks({ hook0801: true });
  sim.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
  assert.ok(Object.values(sim.extensionPrompts).some(p => p.value === hook0801Body));
  sim.chats.chat_main.push({ name: '旅人', is_user: true, mes: '不想聊这个，换个话题吧。' });
  sim.hostBus.emit('MESSAGE_SENT', sim.chats.chat_main.length - 1);
  assert.equal(Object.values(sim.extensionPrompts).some(p => p.value === hook0801Body), false, 'MESSAGE_SENT 复核拒聊后须立即从 extensionPrompts 卸下 08.01');
  const outRefuseB = sim.assembleNativeOutgoingChat();
  sim.hostBus.emit('CHAT_COMPLETION_PROMPT_READY', { chat: outRefuseB, dryRun: false });
  assert.equal(sim.api.getPromptAudits().pop().hook0801Withdrawn, true);
  sim.hostBus.emit('GENERATION_ENDED');
  console.log('6/10 玩家拒聊当轮即时撤下 08.01 可选起笔（双事件时序）核验通过');

  // 7. V07/V08 · 重生与换版（regenerate / swipe）从父助手楼基线重算，旧分支解锁内容零残留
  sim.switchChat('chat_branch');
  sim.chats.chat_branch.push({ name: '旅人', is_user: true, mes: '妮丝，能让我看看那封回信吗？' });
  sim.chats.chat_branch.push({
    name: deliveredCard.data.name,
    is_user: false,
    mes: '妮丝犹豫片刻，把原信递了过来，坦言了学会的批注。',
    swipes: ['妮丝犹豫片刻，把原信递了过来，坦言了学会的批注。'],
    swipe_id: 0,
    variables: []
  });
  sim.hostBus.emit('MESSAGE_RECEIVED', 2);
  // 在第 2 楼 swipe 0 解锁 02.07 并切入 r2 测试回退完整性
  sim.api.applyRouteTransition(2, { act: 2, realm: 'r2', unlockGates: ['g0207_conf'] });

  // 此时第 2 楼仍在栈尾，玩家点击换版（swipe）生成第 2 楼的新候选回复：因果基线必须回退到第 2 楼的父助手楼（#0：Act 1, r1, gates:[]）！
  sim.hostBus.emit('GENERATION_STARTED', 'swipe', {}, false);
  const swipeOut = sim.assembleNativeOutgoingChat();
  sim.hostBus.emit('CHAT_COMPLETION_PROMPT_READY', { chat: swipeOut, dryRun: false });
  const swipeAudit = _plain(sim.api.getPromptAudits().pop());
  assert.equal(swipeAudit.realm, 'r1', '对第 2 楼发起 swipe 时必须回退至父楼 #0 的 r1 场域重算');
  assert.equal(swipeAudit.act, 1);
  assert.deepEqual(swipeAudit.injectedIds, [], '第 2 楼 swipe 0 解锁的 02.07 与 r2 条目严禁串入第 2 楼 swipe 1 的生成请求');
  sim.hostBus.emit('GENERATION_ENDED');

  // 新分支 swipe 1 落楼（未解锁 02.07，留在 r1），验证分支切换与切回 swipe 0 各自隔离
  sim.chats.chat_branch[2].swipes.push('妮丝笑着摆摆手说回旅店再找出来给你看。');
  sim.chats.chat_branch[2].swipe_id = 1;
  sim.chats.chat_branch[2].mes = sim.chats.chat_branch[2].swipes[1];
  sim.hostBus.emit('MESSAGE_SWIPED', 2);
  assert.equal(sim.api.getFloorState(2, true)._realm, 'r1');
  assert.deepEqual(_plain(sim.api.getFloorState(2, true)._route.gates), []);

  sim.chats.chat_branch[2].swipe_id = 0;
  sim.chats.chat_branch[2].mes = sim.chats.chat_branch[2].swipes[0];
  sim.hostBus.emit('MESSAGE_SWIPED', 2);
  assert.equal(sim.api.getFloorState(2, true)._realm, 'r2');
  assert.deepEqual(_plain(sim.api.getFloorState(2, true)._route.gates), ['g0207_conf']);
  // 切回 swipe 1 保持干净 r1 供后续用例继续测试
  sim.chats.chat_branch[2].swipe_id = 1;
  sim.chats.chat_branch[2].mes = sim.chats.chat_branch[2].swipes[1];
  sim.hostBus.emit('MESSAGE_SWIPED', 2);
  console.log('7/10 重生/换版（regenerate/swipe）从父助手楼基线重算与分支状态无损隔离通过');

  // 8. 旁场私话（含流式中断未闭合块與整楼 reader_only）零误触零泄露 + minDepth:6 仅按对话轮数裁助手楼且保护系统提示契约
  const oldFloorWithBarAndCutaway = '雪停了一些。\x3c!-- cutaway:reader_only --\x3e奥罗拉与古兰在远处提起伊丝娜的尾巴\x3c!-- /cutaway --\x3e\n<status_bar>{"old":true}</status_bar>';
  sim.chats.chat_branch.push({ name: '旅人', is_user: true, mes: '继续往前走两步。' });
  sim.chats.chat_branch.push({
    name: deliveredCard.data.name,
    is_user: false,
    mes: oldFloorWithBarAndCutaway,
    swipes: [oldFloorWithBarAndCutaway],
    swipe_id: 0,
    variables: []
  });
  sim.hostBus.emit('MESSAGE_RECEIVED', 4);

  // 追加一楼整楼仅读者可见且未转述给主角的旁场楼，内含莱昂关键词（若未隔离则会误触莱昂/伊丝娜）
  sim.chats.chat_branch.push({
    name: deliveredCard.data.name,
    is_user: false,
    audience: 'reader_only',
    relayedToUser: false,
    mes: '另一边，莱昂与伊丝娜在集市擦肩而过。',
    swipes: ['另一边，莱昂与伊丝娜在集市擦肩而过。'],
    swipe_id: 0,
    variables: []
  });

  // 追加一楼流式中断未闭合的半截旁场，检验未闭合旁场亦能被完整剥除
  sim.chats.chat_branch.push({ name: '旅人', is_user: true, mes: '四下静悄悄的。' });
  sim.chats.chat_branch.push({
    name: deliveredCard.data.name,
    is_user: false,
    mes: '风掠过松针。\x3c!-- cutaway:reader_only --\x3e未闭合的私下议论与秘密线索',
    swipes: ['风掠过松针。\x3c!-- cutaway:reader_only --\x3e未闭合的私下议论与秘密线索'],
    swipe_id: 0,
    variables: []
  });

  // 再追加 6 条普通对话，把第 4 楼推到距离末尾 >= 6 的远期深度，同时在近端最后一楼保留新 <status_bar>
  for (let turn = 0; turn < 3; turn++) {
    sim.chats.chat_branch.push({ name: '旅人', is_user: true, mes: '雪地很安静。' });
    const recentBar = turn === 2 ? '\n<status_bar>{"recent":true}</status_bar>' : '';
    sim.chats.chat_branch.push({
      name: deliveredCard.data.name,
      is_user: false,
      mes: '松枝上的积雪轻轻滑落。' + recentBar,
      swipes: ['松枝上的积雪轻轻滑落。' + recentBar],
      swipe_id: 0,
      variables: []
    });
  }

  sim.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
  const historyScrubOut = sim.assembleNativeOutgoingChat();
  // 在首条 system 消息放入 <status_bar> 格式契约，并在尾端追加多条 system 提示，验证 system 契约不被误删且近端助手楼不被 system 块挤出 6 楼窗口
  historyScrubOut.unshift({ role: 'system', content: '格式说明示例：<status_bar>{"contract_example":1}</status_bar>' });
  for (let tailSys = 0; tailSys < 8; tailSys++) {
    historyScrubOut.push({ role: 'system', content: '后置系统约束 ' + tailSys });
  }
  sim.hostBus.emit('CHAT_COMPLETION_PROMPT_READY', { chat: historyScrubOut, dryRun: false });
  const scrubAudit = sim.api.getPromptAudits().pop();
  const joinedOut = historyScrubOut.map(m => m.content).join('\n');
  assert.equal(scrubAudit.hasCutawayLeak, false, '闭合与未闭合旁场注释块均严禁进入对外请求');
  assert.doesNotMatch(joinedOut, /未闭合的私下议论/, '流式中断未闭合的旁场尾部必须完整剥除');
  assert.doesNotMatch(joinedOut, /奥罗拉与古兰在远处提起/, '旁场私话正文必须从对外请求中完整剥除');
  assert.doesNotMatch(joinedOut, /莱昂与伊丝娜在集市/, '未转述给主角的整楼 reader_only 旁场必须从对外请求中剔除');
  assert.doesNotMatch(joinedOut, /\{"old":true\}/, '距离末尾 >=6 条对话的陈旧 <status_bar> 必须对外自动裁剪');
  assert.match(joinedOut, /\{"recent":true\}/, '近端助手楼即使后方跟随多条 system 注入块也必须保留 <status_bar>');
  assert.match(joinedOut, /\{"contract_example":1\}/, '顶层 system 提示中的 <status_bar> 语法契约示例严禁被裁剪');
  assert.match(sim.chats.chat_branch[4].mes, /cutaway:reader_only[\s\S]*\{"old":true\}/, '本地原始聊天存档必须分毫不改，保障回看与回档完整');
  sim.hostBus.emit('GENERATION_ENDED');
  console.log('8/10 旁场（含未闭合块）隔离、system 契约保护与按真实对话深度裁剪远期状态栏核验通过');

  // 9. 02.07 受限信件条目：盲猜防泄密、独自读信单段裁剪与「首轮直注 -> 次轮按需召回 -> 坦白后全段开放」闭环
  const lastIdxBefore0207 = sim.chats.chat_branch.length - 1;
  sim.chats.chat_branch.push({ name: '旅人', is_user: true, mes: '那封学会回信是不是批注嫌高纯度天然冰晶太贵、不好推广？' });
  sim.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
  const blindGuessOut = sim.assembleNativeOutgoingChat();
  sim.hostBus.emit('CHAT_COMPLETION_PROMPT_READY', { chat: blindGuessOut, dryRun: false });
  const blindAudit = _plain(sim.api.getPromptAudits().pop());
  assert.equal(blindAudit.injectedIds.includes(uid0207), false, '未获实证解锁前，玩家盲猜关键词严禁撞开 02.07');
  assert.deepEqual(blindAudit.lockedLeakIds, []);
  sim.hostBus.emit('GENERATION_ENDED');
  sim.chats.chat_branch.pop();

  // 在当前末尾助手楼解锁 g0207_doc（主角独自读到信件原件，妮丝尚未当面坦白）
  const unlockDoc = sim.api.applyRouteTransition(lastIdxBefore0207, { unlockGates: ['g0207_doc'] });
  assert.equal(unlockDoc.ok, true);

  // 刚解锁后紧邻下一轮：即便玩家未提“回信”关键词，也必须首轮强制直注，且只给第一段信面事实（不含第二段妮丝内心隐瞒动机）
  sim.chats.chat_branch.push({ name: '旅人', is_user: true, mes: '我合上本子走到窗边看了看雪。' });
  sim.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
  const freshDocOut = sim.assembleNativeOutgoingChat();
  sim.hostBus.emit('CHAT_COMPLETION_PROMPT_READY', { chat: freshDocOut, dryRun: false });
  const freshDocAudit = sim.api.getPromptAudits().pop();
  assert.ok(freshDocAudit.injectedIds.includes(uid0207), '02.07 刚解锁当轮须忽略关键词强制直注一次');
  const freshJoined = freshDocOut.map(m => m.content).join('\n');
  assert.ok(freshJoined.includes(para1Of0207), '独自读信应包含第一段信面正式批注事实');
  assert.equal(freshJoined.includes(para2Of0207), false, '妮丝未当面坦白或同场确认前，不得提前注入第二段个人隐瞒动机');
  sim.hostBus.emit('GENERATION_ENDED');

  // 落下一楼助手回复后，freshGates 自动退回按需召回：闲聊无关话题不再注入，重提回信则按关键词召回；解锁 g0207_conf 后开放完整两段
  const nextAsstIdx = sim.chats.chat_branch.length;
  sim.chats.chat_branch.push({
    name: deliveredCard.data.name,
    is_user: false,
    mes: '窗外雪花静静飘落。',
    swipes: ['窗外雪花静静飘落。'],
    swipe_id: 0,
    variables: []
  });
  sim.hostBus.emit('MESSAGE_RECEIVED', nextAsstIdx);

  sim.chats.chat_branch.push({ name: '旅人', is_user: true, mes: '今晚喝点热汤暖暖身子吧。' });
  sim.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
  sim.hostBus.emit('CHAT_COMPLETION_PROMPT_READY', { chat: sim.assembleNativeOutgoingChat(), dryRun: false });
  assert.equal(sim.api.getPromptAudits().pop().injectedIds.includes(uid0207), false, '次轮无关闲聊应退回关键词按需休眠，不常驻抢注意力');
  sim.hostBus.emit('GENERATION_ENDED');

  // 当面坦白解锁 g0207_conf
  sim.chats.chat_branch.pop();
  sim.api.applyRouteTransition(nextAsstIdx, { unlockGates: ['g0207_conf'] });
  sim.chats.chat_branch.push({ name: '旅人', is_user: true, mes: '说说学会回信后半页的事吧。' });
  sim.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
  const fullConfOut = sim.assembleNativeOutgoingChat();
  sim.hostBus.emit('CHAT_COMPLETION_PROMPT_READY', { chat: fullConfOut, dryRun: false });
  const fullConfJoined = fullConfOut.map(m => m.content).join('\n');
  assert.ok(fullConfJoined.includes(para1Of0207) && fullConfJoined.includes(para2Of0207), '当面坦白解锁后须注入完整两段 02.07 内容');
  sim.hostBus.emit('GENERATION_ENDED');
  console.log('9/10 02.07 盲猜防泄密、独自读信单段裁剪与「首轮直注 -> 次轮按需召回 -> 坦白全段」闭环通过');

  // 10. TavernHelper injectPrompts 回退兼容与 500 轮连续生成循环零监听器/零字典泄漏压测
  const fallbackSim = _createA04SimulatedTavern(deliveredCard, { disableDirectSetPrompt: true });
  fallbackSim.api.configureProbe({ enabled: true });
  fallbackSim.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
  assert.equal(Object.keys(fallbackSim.extensionPrompts).length, 1, '无 setExtensionPrompt 时应自动回退 TavernHelper.injectPrompts');
  fallbackSim.hostBus.emit('GENERATION_STOPPED');
  assert.equal(fallbackSim.getUninjectCalls(), 1, '回退模式下取消生成须显式调用 handle.uninject()');
  assert.equal(Object.keys(fallbackSim.extensionPrompts).length, 0);
  fallbackSim.api.stop();

  const basePagehideCount = sim.pagehideCallbacks.length;
  const baseStartedListeners = sim.hostBus.listenerCount('GENERATION_STARTED');
  sim.api.configureProbe({ enabled: true });
  for (let round = 0; round < 500; round++) {
    const mode = round % 10 === 0 ? 'quiet' : (round % 7 === 0 ? 'swipe' : 'normal');
    sim.hostBus.emit('GENERATION_STARTED', mode, mode === 'quiet' ? { quiet_prompt: '摘要' } : {}, false);
    if (round % 5 === 0) {
      sim.hostBus.emit('GENERATION_STOPPED');
    } else {
      sim.hostBus.emit('CHAT_COMPLETION_PROMPT_READY', { chat: [{ role: 'user', content: '测试轮次 ' + round }], dryRun: false });
      sim.hostBus.emit('GENERATION_ENDED');
    }
  }
  assert.equal(sim.pagehideCallbacks.length, basePagehideCount, '500 轮连续生成不得向 window 追加任何额外 pagehide 监听器');
  assert.equal(sim.hostBus.listenerCount('GENERATION_STARTED'), baseStartedListeners, '500 轮连续生成宿主监听器计数须零增长');
  assert.equal(Object.keys(sim.extensionPrompts).length, 0, '500 轮循环结束后 extensionPrompts 必须零残留');
  assert.ok(sim.api.getPromptAudits().length <= 32, '审计环形缓冲区须严格封顶 32 条防内存膨胀');

  // 检验冷启动延迟就绪竞态：脚本挂载时 SillyTavern.getContext() 尚为 null，90ms 定时器触发后自动补绑事件总线并启用 setExtensionPrompt
  let delayedReady = false;
  const pendingTimers = [];
  const delayedBus = new EventEmitter();
  const delayedPrompts = {};
  const delayedCtx = {
    characterId: 0,
    chatId: 'delayed_boot_chat',
    chat: [{ name: deliveredCard.data.name, is_user: false, mes: deliveredCard.data.first_mes, swipes: [deliveredCard.data.first_mes], swipe_id: 0, variables: [] }],
    extensionPrompts: delayedPrompts,
    characters: [{ name: deliveredCard.data.name, data: { extensions: JSON.parse(JSON.stringify(deliveredCard.data.extensions)) } }],
    eventSource: delayedBus,
    event_types: { GENERATION_STARTED: 'GENERATION_STARTED', GENERATION_STOPPED: 'GENERATION_STOPPED' },
    setExtensionPrompt: function (k, v, pos) { if (pos === -1 && !v) delete delayedPrompts[k]; else delayedPrompts[k] = v; }
  };
  const delayedWin = {
    SillyTavern: { getContext: function () { return delayedReady ? delayedCtx : null; } },
    setTimeout: function (fn) { pendingTimers.push(fn); return pendingTimers.length; },
    clearTimeout: function () {},
    addEventListener: function () {}
  };
  delayedWin.parent = delayedWin;
  vm.runInNewContext(deliveredCard.data.extensions.tavern_helper.scripts[1].content, { window: delayedWin, globalThis: delayedWin, Date: Date, TextDecoder: TextDecoder, Uint8Array: Uint8Array });
  assert.equal(delayedWin.__OKH_STATE__.isHostBound(), false, '宿主未就绪前不假标已绑定');
  delayedReady = true;
  pendingTimers[0]();
  assert.equal(delayedWin.__OKH_STATE__.isHostBound(), true, '宿主延迟就绪后重试定时器须自动完成事件绑定与 0 楼初始化');
  delayedWin.__OKH_STATE__.configureProbe({ enabled: true });
  delayedBus.emit('GENERATION_STARTED', 'normal', {}, false);
  assert.equal(Object.keys(delayedPrompts).length, 1, '延迟就绪后 setExtensionPrompt 仍须动态直连生效');
  delayedBus.emit('GENERATION_STOPPED');
  assert.equal(Object.keys(delayedPrompts).length, 0);
  delayedWin.__OKH_STATE__.stop();

  sim.api.stop();
  assert.equal(sim.hostBus.listenerCount('GENERATION_STARTED'), 0, 'stop() 卸载后全部生成守卫监听归零');
  console.log('10/10 宿主延迟就绪补绑、injectPrompts 回退兼容与 500 轮连续生成零泄漏压测通过');
}

if (require.main === module) {
  runA04Tests();
}

module.exports = { runA04Tests: runA04Tests };
