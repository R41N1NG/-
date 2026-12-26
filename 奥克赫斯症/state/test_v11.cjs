/**
 * @module      test_v11
 * @updated     2026-12-26 11:25
 * @status      active
 * @reason      全覆盖验收 1.1.0 后端全部 8 项交付及 R25/R26 修补：20 模块 sm_flow 护栏、#1 留影断魔收起修复、#2 六幕自动推进与怀表故事桥（含 D51 timeText 时钟昼夜优先判别）、#3 日记 4 人全采集与摘要去标签净化、#4 items 简写去重、#5 经济与群像机会桥、#6/#7 心声/灵感开关与多模态数组保留、#9 D14/D99 稀疏 _profile 双侧隔离与续玩继承、W09 7 条静态正则 use_regex 核验
 * @deps        check_deps, build_state_script, build_sealed_pack, png_card_codec
 * @provides    { runV11Tests }
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');

const { runStateDepsCheck } = require('./scripts/check_deps.cjs');
const { compileStateScript } = require('./build_state_script.cjs');
const { buildSealedRuntimePack } = require('./build_sealed_pack.cjs');
const { decodePngCard } = require('../tools/asset_pipeline/png_card_codec.cjs');
const { compileW09Artifacts } = require('../讨论归档/世界书重构/W09/build_w09.cjs');

const ROOT = path.resolve(__dirname, '..');
const CARD_PNG = path.join(ROOT, 'card', 'dist', '霜叶谷的初雪_融合界面测试卡.png');

const SPOILER_RE = /奥克赫斯症|西幻|现代|两界通用|双界|另一世界|医院|病房|管床|守夜|昏迷|衰退|病程|退稿|退了稿|换界|切幕/;
const MODERN_CURRENCY_RE = /人民币|生活费|¥/;
const BANNED_WORDS_RE = /极其|极度|彻底|臣服|献祭|近乎于|近乎|绝对|尽数|不可或缺|顺从|终极|神坛/;
const HTML5_ESCAPE_RE = /<\/(?:script|style)|<script|<!--|-->/i;

function _clone(val) { return JSON.parse(JSON.stringify(val)); }

function _buildLiveV11Fixture() {
  const baseCard = decodePngCard(fs.readFileSync(CARD_PNG));
  const compiled = compileStateScript();
  const pack = buildSealedRuntimePack();
  const liveCard = _clone(baseCard);
  liveCard.data.extensions.tavern_helper.scripts[1].content = compiled.script;
  liveCard.data.extensions.okh_state.sealedPack = pack.sealed;
  return { liveCard: liveCard, compiled: compiled, pack: pack };
}

function _bootV11Session(liveCard, chatId) {
  const hostBus = new EventEmitter();
  const helperBus = new EventEmitter();
  const extensionPrompts = {};
  const dispatchedEvents = [];
  const id = chatId || 'v11_main';
  const chats = {};
  chats[id] = [{
    name: liveCard.data.name, is_user: false, mes: liveCard.data.first_mes,
    swipes: [liveCard.data.first_mes], swipe_id: 0, variables: []
  }];
  let activeChatId = id;
  const context = {
    characterId: 0, name1: '瑾岐橘', name2: liveCard.data.name,
    get chatId() { return activeChatId; },
    get chat() { return chats[activeChatId]; },
    extensionPrompts: extensionPrompts,
    characters: [{ name: liveCard.data.name, data: { extensions: _clone(liveCard.data.extensions) } }],
    eventSource: hostBus,
    event_types: {
      CHAT_CHANGED: 'CHAT_CHANGED', MESSAGE_SENT: 'MESSAGE_SENT',
      GENERATION_STARTED: 'GENERATION_STARTED', CHAT_COMPLETION_PROMPT_READY: 'CHAT_COMPLETION_PROMPT_READY',
      GENERATE_AFTER_DATA: 'GENERATE_AFTER_DATA', CHAT_COMPLETION_SETTINGS_READY: 'CHAT_COMPLETION_SETTINGS_READY',
      GENERATION_STOPPED: 'GENERATION_STOPPED', GENERATION_ENDED: 'GENERATION_ENDED',
      MESSAGE_RECEIVED: 'MESSAGE_RECEIVED', MESSAGE_SWIPED: 'MESSAGE_SWIPED',
      MESSAGE_EDITED: 'MESSAGE_EDITED', MESSAGE_DELETED: 'MESSAGE_DELETED'
    },
    setExtensionPrompt: function (key, value, position, depth, scan, role) {
      if (position === -1 && !value) { delete extensionPrompts[key]; return; }
      extensionPrompts[key] = { value: value, position: position, depth: depth, scan: scan, role: role };
    },
    saveChatConditional: function () {}
  };
  const tavernHelper = {
    getVariables: function (opt) {
      const msg = context.chat[opt.message_id], sw = msg.swipe_id ?? 0;
      return _clone((msg.variables && msg.variables[sw]) || {});
    },
    replaceVariables: function (payload, opt) {
      const msg = context.chat[opt.message_id], sw = msg.swipe_id ?? 0;
      if (!Array.isArray(msg.variables)) msg.variables = [];
      msg.variables[sw] = _clone(payload);
    },
    setChatMessages: function (arr) {
      if (Array.isArray(arr) && arr[0] && arr[0].message_id === 0) {
        context.chat[0].mes = arr[0].message;
        context.chat[0].swipes = arr[0].swipes;
        context.chat[0].swipe_id = 0;
      }
    },
    eventOn: function (evt, fn) {
      helperBus.on(evt, fn);
      return function () { helperBus.off(evt, fn); };
    }
  };
  const fakeWin = {
    SillyTavern: { getContext: function () { return context; } },
    TavernHelper: tavernHelper,
    localStorage: { getItem: function () { return null; }, setItem: function () {} },
    addEventListener: function () {}, setTimeout: setTimeout, clearTimeout: clearTimeout,
    CustomEvent: function (t, init) { this.type = t; this.detail = init && init.detail; },
    dispatchEvent: function (ev) { dispatchedEvents.push(ev); }
  };
  fakeWin.parent = fakeWin;
  fakeWin.document = {};
  vm.runInNewContext(liveCard.data.extensions.tavern_helper.scripts[1].content, {
    window: fakeWin, globalThis: fakeWin, Date: Date, TextDecoder: TextDecoder, Uint8Array: Uint8Array
  });
  return {
    sm: fakeWin.__OKH_STATE__, hostBus: hostBus, helperBus: helperBus,
    context: context, extensionPrompts: extensionPrompts, dispatchedEvents: dispatchedEvents,
    pushTurn: function (userText, replyText, extra) {
      context.chat.push({ name: '瑾岐橘', is_user: true, mes: userText });
      hostBus.emit('MESSAGE_SENT', context.chat.length - 1);
      const msg = Object.assign({
        name: liveCard.data.name, is_user: false, mes: replyText,
        swipes: [replyText], swipe_id: 0, variables: []
      }, extra || {});
      context.chat.push(msg);
      const fid = context.chat.length - 1;
      hostBus.emit('MESSAGE_RECEIVED', fid);
      return fid;
    },
    captureLedger: function () {
      hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
      const text = Object.values(extensionPrompts).map(function (v) { return v && v.value ? v.value : ''; }).join('\n');
      hostBus.emit('GENERATION_ENDED');
      return text;
    }
  };
}

function runV11Tests() {
  // ── 组 1：20 模块静态护栏、1.1.0 版本、520 KiB 体积预算与密封包零剧透/禁词校验 ──
  const deps = runStateDepsCheck();
  assert.equal(deps.modules, 20, '1.1.0 状态机须包含 20 个合规单向依赖模块');
  const { liveCard, compiled, pack } = _buildLiveV11Fixture();
  assert.equal(compiled.version, '1.1.0', '1.1.0 构建版本须精确为 1.1.0');
  assert.ok(compiled.bytes < 520 * 1024, '20 模块编译态脚本体积须 < 520 KiB，实测: ' + compiled.bytes);
  assert.equal(SPOILER_RE.exec(compiled.script), null, '编译态脚本零跨期剧透词');
  assert.equal(MODERN_CURRENCY_RE.exec(compiled.script), null, '编译态脚本零明文现代货币词');
  assert.equal(BANNED_WORDS_RE.exec(compiled.script), null, '编译态脚本零 13 项禁用词');
  assert.equal(HTML5_ESCAPE_RE.exec(compiled.script), null, '编译态脚本零 HTML5 逃逸');
  assert.equal(SPOILER_RE.exec(pack.sealed), null, 'okh_sp1 密封载荷字面零剧透词');
  assert.equal(MODERN_CURRENCY_RE.exec(pack.sealed), null, 'okh_sp1 密封载荷字面零现代货币词');
  assert.ok(pack.rawPack.watchStoryUi && pack.rawPack.watchStoryUi.echoLabel && pack.rawPack.watchStoryUi.shiftLabel);
  assert.ok(pack.rawPack.actProgressionHints && pack.rawPack.actProgressionHints.act1Ready && pack.rawPack.actProgressionHints.act6);
  assert.equal(SPOILER_RE.exec(pack.rawPack.actProgressionHints.act1Ready), null, 'Act 1 进度提示严禁命中 SPOILER_RE');
  // R26：验证 W01 尾句与 okh_sparks 消冲突、W09 7 条含 /.../ 正则静态条目全启 use_regex
  const w09Art = compileW09Artifacts();
  assert.ok(w09Art.staticCard.data.description.indexOf('正文结尾顺着现场气氛自然收住，不在正文里附选项菜单或总结说明。') >= 0, 'R26：W01 主卡尾句须限定正文结尾消冲突');
  const regexStatics = w09Art.staticCard.data.character_book.entries.filter(function (e) {
    return e.keys.some(function (k) { return /^\/.*\/[gimsuy]*$/.test(k); });
  });
  assert.equal(regexStatics.length, 7, 'R26：W09 含 /.../ 正则关键词的静态条目须为 7 条');
  regexStatics.forEach(function (e) {
    assert.equal(e.use_regex, true, 'R26：顶层 use_regex 须为 true: ' + e.comment);
    assert.equal(e.extensions.use_regex, true, 'R26：extensions.use_regex 须为 true: ' + e.comment);
  });
  console.log('1/8 20 模块护栏、1.1.0 版本、体积 (' + compiled.bytes + ' B < 520 KiB)、W09 use_regex 与密封文案零剧透校验通过');

  // ── 组 2（#1）：sm_crystal 实机误判 failed 修复（稳住封存 + 断魔光影消散 + 延时留影冰晶片 + 剥离心声/灵感） ──
  {
    const s = _bootV11Session(liveCard, 'v11_crystal_fix');
    assert.equal(s.sm.version, '1.1.0');
    const f2 = s.pushTurn(
      '我站定往她那边靠了半步，看着她稳住留影晶片。',
      '第三点金光收束，妮丝念出短咏唱稳住封存，将两人在松林初雪里并肩的身影封进冰晶深处。你接过晶片注入一丝魔力点亮查看成片，画面清清楚楚；待你移开指尖、魔力一断，空中投影的光影随之消散，晶面恢复通透如一片薄冰片。\n\n妮丝：[开心]“成功啦，以后随时都能再点亮重看！”\n<okh_whisper>刚才风一吹差点以为导魔回路会溃散没拍成，还好稳住了。</okh_whisper>\n<Memory>\n[延时留影冰晶片]：已封存两人在霜叶谷并肩的初雪成片\n</Memory>\n<okh_sparks>\n夸她这次收尾很稳\n把冰晶片递回给她收好\n</okh_sparks>'
    );
    assert.equal(s.sm.getEffectiveState(f2).crystal.status, 'sealed', '#1：稳住封存 + 断魔投影光影消散 + 延时留影冰晶片须核定为 sealed 而非 failed');
    s.sm.stop();

    // 纯正文无 <Memory> 场景：稳住封存后收手断魔光影消散 -> 仍为 sealed
    const s2 = _bootV11Session(liveCard, 'v11_crystal_prose_only');
    const f2b = s2.pushTurn('点亮看看刚才封好的画面。', '金纹沉入晶石深处完成稳住封存。你点亮看了片刻，停止输入魔力后空中投影的光影自然消散，晶片变回一片安静的薄冰片。');
    assert.equal(s2.sm.getEffectiveState(f2b).crystal.status, 'sealed', '无 <Memory> 时正常收起投影不得把 sealed 降级为 failed');
    s2.sm.stop();

    // 反例保真：真正试拍失败与显式未封存表层魔力膜须照常判定
    const s3 = _bootV11Session(liveCard, 'v11_crystal_negatives');
    const fFail = s3.pushTurn('风太大了。', '一阵山风刮歪了树桩上的晶片，导魔回路当场散架溃散，什么也没留下，这次试拍失败了。');
    assert.equal(s3.sm.getEffectiveState(fFail).crystal.status, 'failed');
    s3.sm.stop();

    const s4 = _bootV11Session(liveCard, 'v11_crystal_captured');
    const fCap = s4.pushTurn('先拍下来。', '白光一闪，两人影像暂时浮在表层魔力膜里，还没来得及封存。\n<Memory>\n[延时留影冰晶片]：影像暂浮表层魔力膜，待封存\n</Memory>');
    assert.equal(s4.sm.getEffectiveState(fCap).crystal.status, 'captured');
    s4.sm.stop();
  }
  console.log('2/8 #1 sm_crystal 断魔收起投影不误判 failed、冰晶片识别与剥离心声/灵感校验通过');

  // ── 组 3（#2）：六幕自然推进桥、getWatchStoryBridge Act1-3 零剧透 / Act4-6 交互与 runWatchStoryCommand ──
  {
    const s = _bootV11Session(liveCard, 'v11_story_bridge');
    const f2 = s.pushTurn('在霜叶谷拍下第一张合影。', '妮丝稳住封存把留影锁进了冰晶片。\n妮丝：[开心]“太好了，总算封进去啦！”');
    const b1 = _clone(s.sm.getWatchStoryBridge(f2));
    assert.deepEqual(b1, { unlocked: false, act: 1, realm: 'r1' }, 'Act 1 怀表故事桥须严格仅含 3 个中性键、零敏感文案');
    const earlyLedger = s.captureLedger();
    assert.equal(earlyLedger.indexOf('enter_act2'), -1, 'Act 1 早期（messageId < 10）严禁注入切幕推进提示');
    assert.equal(SPOILER_RE.exec(earlyLedger), null, 'Act 1 早期台账零跨期剧透词');

    // 推进至 >=10 楼且已形成留影/好感进展，释放温和 act1Ready 提示
    for (let k = 0; k < 4; k++) s.pushTurn('继续聊会儿。', '两人顺着雪道慢慢往镇口走去。');
    assert.ok(s.context.chat.length - 1 >= 10);
    const readyLedger = s.captureLedger();
    assert.ok(readyLedger.indexOf('enter_act2') >= 0, 'Act 1 充分推进（>=10 楼）后从 okh_sp1 释放温和承接提示');
    assert.equal(SPOILER_RE.exec(readyLedger), null, 'Act 1 满 10 楼后的台账主请求仍须零命中 SPOILER_RE');

    // 通过 <UpdateVariable> storyAction / storyOps 自然推进至 Act 2 -> Act 3 -> Act 4
    const fAct2 = s.pushTurn('夜深了，合上眼睛。', "一阵白光淡去。\n<UpdateVariable>\n_.set('storyAction', 'enter_act2');\n</UpdateVariable>");
    assert.equal(s.sm.getEffectiveState(fAct2).locationText, '圣白桦特护区·七号房间');
    assert.deepEqual(_clone(s.sm.getWatchStoryBridge(fAct2)), { unlocked: false, act: 2, realm: 'r2' }, 'Act 2 未贯通前桥接仍保持 unlocked:false 零泄露');
    assert.ok(s.captureLedger().indexOf('settle_act2_intro') >= 0, 'Act 2 首轮注入对应本幕推进提示');

    const fAct3 = s.pushTurn('聊了一整周日常。', "她在床边本子上记下新算式。\n<UpdateVariable>\n_.insert('storyOps', { action: 'settle_act2_intro', toAct3: true });\n_.insert('memories', '约好出院后一起去海边看潮');\n</UpdateVariable>");
    assert.deepEqual(_clone(s.sm.getWatchStoryBridge(fAct3)), { unlocked: false, act: 3, realm: 'r2' }, 'Act 3 仍保持 unlocked:false');
    // 在 r2 记一条预警观察以验证 Act 4 紧急异象回响
    s.sm.runStoryAction(fAct3, 'record_observation', { side: 'r2', kind: 'episode', note: '夜间监护仪短促报警', warning: true });

    const fAct4 = s.pushTurn('轻声叫她的名字把她唤醒。', "她缓缓睁开眼认出了你。\n<UpdateVariable>\n_.insert('storyOps', { action: 'enter_act4', wokeByUser: true, bridgeNote: '醒来后听见风雪声' });\n</UpdateVariable>");
    const b4 = s.sm.getWatchStoryBridge(fAct4);
    assert.equal(b4.unlocked, true);
    assert.equal(b4.act, 4);
    assert.equal(b4.realm, 'r1');
    assert.equal(b4.echo.available, true);
    assert.ok(b4.echo.label.length > 0 && b4.echo.emergencyLabel.length > 0);
    assert.equal(b4.echo.emergency, true, '另一侧存在预警观察时回响须标出紧急异象');
    assert.equal(b4.shift.unlocked, false, 'Act 4 尚未开放主动凝神');

    const beforeEvents = s.dispatchedEvents.length;
    const echoRes = s.sm.runWatchStoryCommand('listen_echo');
    assert.equal(echoRes.ok, true);
    assert.ok(echoRes.message.length > 0);
    assert.ok(s.dispatchedEvents.length > beforeEvents, 'runWatchStoryCommand 写盘后须广播 okh:state-updated');

    // 推进至 Act 5 并解锁主动凝神
    const fAct5 = s.pushTurn('一切都说开了。', "两处记忆拼成完整图景。\n<UpdateVariable>\n_.insert('storyOps', { action: 'enter_act4_decline', afterCalmPeriod: true });\n_.insert('storyOps', { action: 'act5_reveal', unlockShift: true });\n</UpdateVariable>");
    const b5 = s.sm.getWatchStoryBridge(fAct5);
    assert.equal(b5.shift.unlocked, true);
    assert.equal(b5.shift.canShiftNow, true);
    assert.ok(b5.shift.label.length > 0 && b5.shift.arrivalLabels.next_morning.length > 0);

    // 白日拦截状态检测（含 R26 timeText='10:30' 强制白日拦截 & timeText='23:15'+活动含「明天下午」放行）
    const fDay = s.pushTurn('正午去镇口逛逛。', "阳光明晃晃照在雪地上。\n<UpdateVariable>\n_.set('weather', '正午晴朗');\n_.set('dateText', '霜月二十日');\n</UpdateVariable>");
    const b5Day = s.sm.getWatchStoryBridge(fDay);
    assert.equal(b5Day.shift.canShiftNow, false);
    assert.ok(b5Day.shift.blockReason.length > 0, '白日须展示不可凝神原因');

    const fClockDay = s.pushTurn('十点半整理行李。', "屋里安安静静。\n<UpdateVariable>\n_.set('weather', '微阴无风');\n_.set('activity', '整理行囊');\n_.set('dateText', '霜月二十日 10:30');\n</UpdateVariable>");
    assert.equal(s.sm.getWatchStoryBridge(fClockDay).shift.canShiftNow, false, 'R26：10:30 无白日词亦须拦截凝神');
    assert.equal(s.sm.runWatchStoryCommand('watch_shift', { timeText: '10:30', nightKey: '霜月二十日' }, { messageId: fClockDay }).ok, false, 'R26：timeText=10:30 须拒绝凝神');

    const fClockNight = s.pushTurn('夜里十一点多商量明天计划。', "炉火噼啪作响。\n<UpdateVariable>\n_.set('weather', '微阴无风');\n_.set('activity', '打算明天下午去集市买干粮');\n_.set('dateText', '霜月二十日 23:15');\n</UpdateVariable>");
    assert.equal(s.sm.getWatchStoryBridge(fClockNight).shift.canShiftNow, true, 'R26：23:15 虽含「明天下午」仍须判为夜晚放行');
    const shiftClockNight = s.sm.runWatchStoryCommand('watch_shift', { timeText: '23:15', nightKey: '霜月二十日', arrivalMode: 'next_morning' }, { messageId: fClockNight });
    assert.equal(shiftClockNight.ok, true, 'R26：timeText=23:15 + 活动含「明天下午」须允许安全夜晚凝神');
    assert.equal(shiftClockNight.meta.arrivalMode, 'next_morning');
    assert.equal(shiftClockNight.bridge.realm, 'r2');
    assert.equal(shiftClockNight.bridge.shift.cooldownActive, true);
    assert.equal(shiftClockNight.bridge.shift.canShiftNow, false);
    const shift2 = s.sm.runWatchStoryCommand('watch_shift', { isNight: true, nightKey: '霜月二十日' });
    assert.equal(shift2.ok, false, '同一夜二次凝神须被冷却拦截');

    // 次夜切回 r1 并指定 keep_night（验证 arrivalMode/arrivalPref 双通道均打通 targetBusyNight）
    const fNextNight = s.pushTurn('次夜再凝神回雪谷。', "夜风渐凉，表盖微温。\n<UpdateVariable>\n_.set('dateText', '11月13日');\n</UpdateVariable>");
    const shiftKeep = s.sm.runWatchStoryCommand('watch_shift', { isNight: true, nightKey: '11月13日', arrivalMode: 'keep_night' }, { messageId: fNextNight });
    assert.equal(shiftKeep.ok, true);
    assert.equal(shiftKeep.meta.arrivalMode, 'keep_night', 'arrivalMode: keep_night 须准确进入 keep_night 当晚保留态');
    assert.equal(shiftKeep.bridge.realm, 'r1');
    const fNextNight2 = s.pushTurn('再隔一夜用 arrivalPref 兼容字段切往 r2。', "雪夜安宁。\n<UpdateVariable>\n_.set('dateText', '霜月二十一日');\n</UpdateVariable>");
    const shiftPref = s.sm.runWatchStoryCommand('watch_shift', { isNight: true, nightKey: '霜月二十一日', arrivalPref: 'keep_night' }, { messageId: fNextNight2 });
    assert.equal(shiftPref.ok, true);
    assert.equal(shiftPref.meta.arrivalMode, 'keep_night', 'arrivalPref: keep_night 兼容通道亦须真通');
    assert.equal(shiftPref.bridge.realm, 'r2');

    // Act 6 双边安顿 -> 四步渐淡停驻 -> epilogue_switch 双侧暂停自由续玩
    const fAct6 = s.pushTurn('两边都安顿好了。', "怀表恢复了准点走针声。\n<UpdateVariable>\n_.insert('storyOps', { action: 'mark_settled', side: 'r1', note: '雪谷安顿' });\n_.insert('storyOps', { action: 'mark_settled', side: 'r2', note: '临床安顿' });\n_.insert('storyOps', { action: 'advance_fade', stage: 4 });\n</UpdateVariable>");
    const b6 = s.sm.getWatchStoryBridge(fAct6);
    assert.equal(b6.unlinked, true);
    assert.equal(b6.epilogue.ready, true);
    assert.equal(b6.epilogue.otherRealm, 'r1');
    assert.ok(b6.epilogue.title.length > 0 && b6.epilogue.body.length > 0 && b6.epilogue.switchLabel.length > 0 && b6.watchStillNote.length > 0);
    const epSwitch = s.sm.runWatchStoryCommand('epilogue_switch', { targetRealm: 'r1' });
    assert.equal(epSwitch.ok, true);
    assert.equal(epSwitch.bridge.realm, 'r1');
    assert.equal(epSwitch.bridge.epilogue.otherRealm, 'r2');
    assert.ok(epSwitch.bridge.epilogue.pausedOtherText.indexOf('圣白桦特护区') >= 0, '切往 r1 后 epilogue.pausedOtherText 须保留 r2 冻结停驻点');
    s.sm.stop();
  }
  console.log('3/8 #2 六幕自然推进桥、getWatchStoryBridge Act1-3 零剧透 / Act4-6 交互与 runWatchStoryCommand 通过');

  // ── 组 4（#3）：3 轮普通对话自动沉淀日记素材、翻阅接触触发与换版/删楼回滚 ──
  {
    const s = _bootV11Session(liveCard, 'v11_auto_diary');
    const f2 = s.pushTurn('陪妮丝调试完留影去镇口逛逛。', "雪道上积着一层新雪。\n\n妮丝：[开心]“今天步子放慢一点，刚好把松林拐角的风景也记在心里。”\n<UpdateVariable>\n_.add('bonds.c1', 1);\n_.set('dateText', '霜月十二日');\n</UpdateVariable>");
    const f4 = s.pushTurn('路过石木旅店和伊丝娜打招呼。', "大堂壁炉燃得正旺，炖肉香气飘满长桌。\n\n伊丝娜：[得意]“北坡的路线我已经标清楚啦，明早出发前不用再绕远路。”\n<UpdateVariable>\n_.set('locationText', '谷口驿镇·石木旅店大堂');\n_.add('bonds.c2', 1);\n</UpdateVariable>");
    const f6 = s.pushTurn('晚饭后帮奥罗拉整理草药篮。', "油灯照亮木桌，干草药和暖茶的气味淡淡散开，奥罗拉顺手把温热的护手膏推到你手边。\n\n奥罗拉：[微笑]“夜里风凉，明天出门记得先抹一点防风膏，别等手背裂口了才想起来。”");

    const snap3 = s.sm.getDiarySnapshot(f6);
    assert.ok(snap3.materials.length >= 3, '#3：3 轮普通对话须自动沉淀 >= 3 条日记素材，实测: ' + snap3.materials.length);
    assert.ok(snap3.queue.length >= 2, '自动素材须同步进入 C 合批待写队列');

    // 剧情翻阅未写页接触动作 -> 标记 queue slot 高优提醒
    const f8 = s.pushTurn('问她手记里记了什么。', '妮丝脸颊微红，犹豫半晌还是把法术笔记递给你翻开看，指着边缘那行刚写下的字。');
    const qAfterOpen = s.sm.getDiarySnapshot(f8).queue.filter(function (q) { return q.owner === 'c1' && q.priority === 'immediate'; });
    assert.ok(qAfterOpen.length >= 1, '#3：正文发生递出/翻开未写笔记动作须标为高优提醒 (immediate)');

    // 已写页翻阅：经 _.set('diaryOpen', 'c1') 标为已读 + _.insert('diary', ...) 手动补充素材
    const commitRes = s.sm.runDiaryAction(f8, 'commit_page', { owner: 'c1', dayKey: '霜月十二日', dayOrder: f2, body: '今天松林初雪的步子很慢，记了一整页。', markRead: false });
    assert.equal(commitRes.ok, true);
    const f10 = s.pushTurn('她把写好的那页给我看。', "妮丝把本子摊在你眼前。\n<UpdateVariable>\n_.set('diaryOpen', 'c1');\n_.insert('diary', { owner: 'c2', text: '伊丝娜记下北坡雪檐巡查路线' });\n</UpdateVariable>");
    const snap10 = s.sm.getDiarySnapshot(f10);
    assert.equal(snap10.pages.some(function (p) { return p.owner === 'c1' && p.readByUser === true; }), true, 'diaryOpen 须将已写页标记为已读');
    assert.equal(snap10.materials.some(function (m) { return m.owner === 'c2' && m.text.indexOf('雪檐') >= 0; }), true);

    // R26：4 人全员同场采集（支持粗体、无剧透短称谓后缀、前置神情括号）+ 纯对白摘要去标签净化
    const fAll4 = s.pushTurn(
      '四个人都在旅店大堂围炉聊起明天的安排。',
      '妮丝[微笑]：“明早咱们先去工坊拿新一批冰晶吧，顺便试试稳不稳。”\n**伊丝娜姐**：[坏笑]“行呀，不过路上谁请热汤可得先说好。”\n奥罗拉护士长：[微笑]“我都记在手账里了，早点出发刚好赶上早市。”\n**古兰教授[认真]**： “路线没问题，天亮前把行囊理好。”'
    );
    const matsAll4 = s.sm.getDiarySnapshot(fAll4).materials.filter(function (m) { return m.id.indexOf('_m' + fAll4 + '_') >= 0; });
    assert.equal(matsAll4.length, 4, 'R26：4 人同场须为全部 c1..c4 采集 4 份自动素材，实测: ' + matsAll4.length);
    const all4Owners = _clone(matsAll4.map(function (m) { return m.owner; })).sort();
    assert.deepEqual(all4Owners, ['c1', 'c2', 'c3', 'c4'], 'R26：4 份素材须完整覆盖 c1..c4');
    assert.equal(matsAll4[0].text.indexOf('妮丝'), -1, 'R26：纯对白摘要须剥离角色名前缀');
    assert.equal(matsAll4[0].text.indexOf('[微笑]'), -1, 'R26：纯对白摘要须剥离神情方括号标签');
    assert.equal(matsAll4[0].text.charAt(0), '明', 'R26：纯对白摘要须剥离外层引号');

    // R26：含非对白叙述行（>=10字）时优先用叙述行作摘要，且不把叙述动词行误认说话人
    const fNarr = s.pushTurn(
      '雪停之后大家去院子透气。',
      '古兰笑着说：“今天风势总算缓下来了，积雪也踩得稳当，去后院松林走两步正好暖暖身子。”\n妮丝：[开心]“太好啦，顺便看看清晨的阳光照在树梢上的样子！”'
    );
    const matsNarr = s.sm.getDiarySnapshot(fNarr).materials.filter(function (m) { return m.id.indexOf('_m' + fNarr + '_') >= 0; });
    assert.equal(matsNarr.length, 1, 'R26：「古兰笑着说：」不得被误判为对白行说话人，仅采妮丝');
    assert.equal(matsNarr[0].owner, 'c1');
    assert.ok(matsNarr[0].text.indexOf('古兰笑着说') >= 0, 'R26：存在非对白叙述行时优先采用叙述行作摘要');

    // 换版回滚：将 f10 切到另一分支，f10 新增素材与已读状态同步回滚
    s.context.chat[f10].swipes.push('大家各自回房休息，没有翻开任何本子。');
    s.context.chat[f10].swipe_id = 1;
    s.context.chat[f10].mes = s.context.chat[f10].swipes[1];
    s.hostBus.emit('MESSAGE_SWIPED', f10);
    const snapSwiped = s.sm.getDiarySnapshot(f10);
    assert.equal(snapSwiped.materials.some(function (m) { return m.text.indexOf('雪檐') >= 0; }), false, '换版后旧分支自动/手动日记素材须同步撤回');
    s.sm.stop();
  }
  console.log('4/8 #3 日记 3 轮自动沉淀素材、翻阅接触高优/已读触发及换版回滚通过');

  // ── 组 5（#4）：items 期末提示与纯字符串/对象宽容解析及按名去重更新 ──
  {
    const s = _bootV11Session(liveCard, 'v11_items_ops');
    const ledger = s.captureLedger();
    assert.ok(ledger.indexOf("_.insert('items'") >= 0 && ledger.indexOf("_.remove('items'") >= 0, '台账速查须含 items 增删提示');

    const f2 = s.pushTurn('买了一个栗子小蛋糕。', "纸盒还带着温热香气。\n<UpdateVariable>\n_.insert('items', '栗子小蛋糕');\n</UpdateVariable>");
    assert.equal(s.sm.getEffectiveState(f2).items.length, 1);
    assert.equal(s.sm.getEffectiveState(f2).items[0].name, '栗子小蛋糕');
    assert.equal(s.sm.getUiOverlay(f2).items[0].name, '栗子小蛋糕');

    const f4 = s.pushTurn('切开分了一半给妮丝。', "妮丝抿了一口奶油。\n<UpdateVariable>\n_.insert('items', { name: '栗子小蛋糕', holder: '共同', state: '剩下一半', desc: '甜度正好' });\n</UpdateVariable>");
    assert.equal(s.sm.getEffectiveState(f4).items.length, 1, '同名物品须按名去重更新而非堆叠重复项');
    assert.equal(s.sm.getEffectiveState(f4).items[0].state, '剩下一半');
    assert.equal(s.sm.getEffectiveState(f4).items[0].desc, '甜度正好');

    const f6 = s.pushTurn('剩下的也吃光了。', "两人分完了最后一口。\n<UpdateVariable>\n_.remove('items', '栗子小蛋糕');\n</UpdateVariable>");
    assert.equal(s.sm.getEffectiveState(f6).items.length, 0, 'remove 须移除同名随身物品');
    s.sm.stop();
  }
  console.log('5/8 #4 items 期末速查、字符串简写、同名去重更新与删除校验通过');

  // ── 组 6（#5）：经济进阶（specialFund / soldItems / economyOps）与群像事件机会（opportunityOps / opportunity.*）自动桥 ──
  {
    const s = _bootV11Session(liveCard, 'v11_econ_opp_bridge');
    const baseLedger = s.captureLedger();
    assert.equal(baseLedger.indexOf('specialFund.'), -1, '无专项款或委托时台账保持精炼不常驻注入专项款行');

    const f2 = s.pushTurn('学会拨下一笔专项研究款。', "信封里装着单独封存的研究经费。\n<UpdateVariable>\n_.set('specialFund.g_study', 500);\n_.insert('opportunityOps', { op: 'upsert', topicKey: 'dress_for_date', actors: ['c1'], progress: 'active', note: '商量赴约装束' });\n</UpdateVariable>");
    assert.equal(s.sm.getEconomySummary(f2).silver, 1200, '专项款子账户不混入可用旅费');
    assert.equal(s.sm.getEconomySummary(f2).specialFunds.length, 1);
    assert.equal(s.sm.getEconomySummary(f2).specialFunds[0].balance, 500);

    const ctxLedger = s.captureLedger();
    assert.ok(ctxLedger.indexOf('specialFund.') >= 0, '存在专项款时条件附带专项款与旧物提示');
    assert.ok(ctxLedger.indexOf('opportunity.') >= 0, '存在活跃群像机会时条件附带 opportunity 阶段提示');

    const f4 = s.pushTurn('从研究款买耗材，并卖掉旧披风，把衣裙定下来。', "摊主点齐银币找零。\n<UpdateVariable>\n_.add('specialFund.g_study', -120);\n_.insert('soldItems', { name: '旧旅途披风', amount: 35 });\n_.set('opportunity.dress_for_date', 'bought');\n</UpdateVariable>");
    assert.equal(s.sm.getEconomySummary(f4).specialFunds[0].balance, 380);
    assert.equal(s.sm.getEconomySummary(f4).silver, 1235, '售出旧物所得须计入可用旅费');
    const st4 = s.sm.getFloorState(f4, true);
    const opp = st4._events.opportunities.find(function (o) { return o.topicKey === 'dress_for_date'; });
    assert.ok(opp && opp.progress === 'bought', 'opportunity.<topicKey> 须直通 sm_events 更新阶段');
    s.sm.stop();
  }
  console.log('6/8 #5 经济进阶（specialFund/soldItems）与群像事件机会（opportunityOps/opportunity.*）自动桥通过');

  // ── 组 7（#6/#7）：okh_whisper 与 okh_sparks 开关控制、台账注卸、远期/全量历史裁剪与防误触 ──
  {
    const s = _bootV11Session(liveCard, 'v11_whisper_sparks');
    assert.deepEqual(_clone(s.sm.getTurnPrefs()), { whisperEnabled: true, sparksEnabled: true });
    assert.deepEqual(_clone(s.sm.getUiOverlay(0).turnPrefs), { whisperEnabled: true, sparksEnabled: true });

    const bothLedger = s.captureLedger();
    assert.ok(bothLedger.indexOf('<okh_whisper>') >= 0 && bothLedger.indexOf('<okh_sparks>') >= 0, '双开时台账须同时下发心声与灵感指令');
    assert.ok(bothLedger.indexOf('前台默认隐藏不展示') >= 0 && bothLedger.indexOf("Show Don't Tell") >= 0, '心声提示须明确前台默认隐藏并服务 Show Don\'t Tell 演出锚定');
    assert.ok(bothLedger.indexOf('人设性格') >= 0 && bothLedger.indexOf('120～260') >= 0, '心声提示须要求贴合各自人设性格并写足 120～260 字');
    assert.ok(bothLedger.indexOf('承上') >= 0 && bothLedger.indexOf('当下') >= 0 && bothLedger.indexOf('启下') >= 0, '心声提示须覆盖承上/当下/启下三层内容');
    assert.equal(SPOILER_RE.exec(bothLedger), null, '含心声提示的 Act 1 台账须零命中 SPOILER_RE');
    assert.equal(BANNED_WORDS_RE.exec(bothLedger), null, '含心声提示的台账须零命中 13 项禁用词');

    s.sm.setTurnPrefs({ whisperEnabled: false });
    const noWhisperLedger = s.captureLedger();
    assert.equal(noWhisperLedger.indexOf('<okh_whisper>'), -1, '关闭心声开关后台账不得注心声指令');
    assert.ok(noWhisperLedger.indexOf('<okh_sparks>') >= 0);

    s.sm.setTurnPrefs({ sparksEnabled: false });
    const neitherLedger = s.captureLedger();
    assert.equal(neitherLedger.indexOf('<okh_whisper>'), -1);
    assert.equal(neitherLedger.indexOf('<okh_sparks>'), -1, '双关时两类指令均零注入');
    assert.deepEqual(_clone(s.sm.getUiOverlay(0).turnPrefs), { whisperEnabled: false, sparksEnabled: false });

    // 历史清洗校验：仅对 role===assistant 剥离全历史 okh_sparks 与 >=4 远期 okh_whisper，严禁误删 role===system 台账中的语法示例
    s.sm.setTurnPrefs({ whisperEnabled: true, sparksEnabled: true });
    s.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
    const liveSysLedger = Object.values(s.extensionPrompts).map(function (v) { return v && v.value ? v.value : ''; }).join('\n');
    const outgoing = [
      { role: 'assistant', content: '远期正文A\n<okh_whisper>远期心声A</okh_whisper>\n<okh_sparks>远期灵感A</okh_sparks>' },
      { role: 'user', content: '玩家1' },
      { role: 'assistant', content: '中段正文B' },
      { role: 'user', content: '玩家2' },
      { role: 'assistant', content: '近期正文C\n<okh_whisper>近期心声C</okh_whisper>\n<okh_sparks>近期灵感C</okh_sparks>' },
      { role: 'system', content: liveSysLedger },
      { role: 'user', content: '玩家3' }
    ];
    s.hostBus.emit('CHAT_COMPLETION_PROMPT_READY', { chat: outgoing, dryRun: false });
    const sysAfter = outgoing.find(function (m) { return m.role === 'system'; }).content;
    assert.ok(sysAfter.indexOf('<okh_whisper>...</okh_whisper>') >= 0, '终态 system 台账中的 okh_whisper 语法示例必须完好保留');
    assert.ok(sysAfter.indexOf('<okh_sparks>...</okh_sparks>') >= 0, '终态 system 台账中的 okh_sparks 语法示例必须完好保留');
    const asstJoined = outgoing.filter(function (m) { return m.role === 'assistant'; }).map(function (m) { return m.content; }).join('\n');
    assert.equal(asstJoined.indexOf('远期心声A'), -1, 'dist >= 4 远期助手 okh_whisper 须自动裁剪');
    assert.ok(asstJoined.indexOf('近期心声C') >= 0, 'dist < 4 近期助手 okh_whisper 可在窗口内保留');
    assert.equal(asstJoined.indexOf('远期灵感A'), -1, '历史助手 okh_sparks 须全量剥离');
    assert.equal(asstJoined.indexOf('近期灵感C'), -1, '近期历史助手 okh_sparks 亦须全量剥离防污染');
    // R26：多模态数组型 msg.content 清洗时须保留原有非文本块（如 image_url / image）仅更新文本项
    const imgBlock = { type: 'image_url', image_url: { url: 'data:image/png;base64,OKH_TEST' } };
    const multiOutgoing = [
      { role: 'assistant', content: [imgBlock, { type: 'text', text: '近期图文正文\n<okh_sparks>应被剥离的灵感行</okh_sparks>' }] },
      { role: 'user', content: '继续' }
    ];
    s.hostBus.emit('CHAT_COMPLETION_PROMPT_READY', { chat: multiOutgoing, dryRun: false });
    assert.ok(Array.isArray(multiOutgoing[0].content), 'R26：数组型 msg.content 清洗后须保持数组结构');
    assert.equal(multiOutgoing[0].content.length, 2, 'R26：非文本块与文本块均须保留');
    assert.deepEqual(multiOutgoing[0].content[0], imgBlock, 'R26：image_url 非文本块不得被丢弃或篡改');
    assert.equal(multiOutgoing[0].content[1].text.indexOf('应被剥离的灵感行'), -1, 'R26：多模态文本块内 okh_sparks 须正常剥离');
    assert.ok(multiOutgoing[0].content[1].text.indexOf('近期图文正文') >= 0, 'R26：多模态正文内容须完好保留');
    s.hostBus.emit('GENERATION_ENDED');

    // 防误触：心声/灵感内假 UpdateVariable 被忽略，且结缘注释后附 okh_sparks 不阻断结缘
    const fBond = s.pushTurn(
      '妮丝，我想以恋人的身份和你在一起，可以吗？',
      '妮丝耳尖红透，握紧你的手指点了点头：“嗯，我也喜欢你，我们做恋人吧。”\n<okh_whisper><UpdateVariable>_.add(\'silver\', -999);</UpdateVariable></okh_whisper>\n<!-- 结缘 | 妮丝 | 相恋 | 我想以恋人的身份和你在一起 | 我也喜欢你，我们做恋人吧 -->\n<okh_sparks>\n轻轻把她揽进怀里\n替她拂去发梢雪花\n</okh_sparks>'
    );
    assert.equal(s.sm.getEffectiveState(fBond).silver, 1200, 'okh_whisper 内假变量指令不得生效');
    assert.equal(s.sm.getEffectiveState(fBond).bondEvents.length, 1, '结缘注释后接 okh_sparks 不得阻断结缘核验');
    assert.equal(s.sm.getEffectiveState(fBond).bonds.c1, 101);
    s.sm.stop();
  }
  console.log('7/8 #6/#7 okh_whisper 与 okh_sparks 开关、台账注卸、远期/全量裁剪及防误触通过');

  // ── 组 8（#9）：D14 亲密笔记与 D99-D102 轻冒险档案（_profile 双侧隔离、14 根键不变与跨聊续玩继承） ──
  {
    const s = _bootV11Session(liveCard, 'v11_profile_dual');
    const emptyOv = _clone(s.sm.getUiOverlay(0));
    assert.deepEqual(emptyOv.profile, {
      intimacy: { c1: [], c2: [], c3: [], c4: [] },
      adventure: { injuries: {}, skills: [], certs: [] }
    }, '无记录时 profile 投影为空集合');
    assert.equal(s.captureLedger().indexOf('【当前档案摘记】'), -1, '无档案记录时上半区零多余空行');

    const f2 = s.pushTurn('巡路时伊丝娜扭了一下脚，我学会了辨雪路。', "大家坐下来休整包扎。\n<UpdateVariable>\n_.insert('intimacy.c1', '喜欢被轻揉发尾');\n_.set('injuries.c2', '左踝轻度扭伤');\n_.insert('skills', '风雪路径识辨');\n_.insert('certs', '北境工会中级护行凭证');\n</UpdateVariable>");
    assert.equal(Object.keys(s.context.chat[f2].variables[0].stat_data).length, 14, '公开 stat_data 仍严守 14 根键，不泄露 _profile');
    const ovR1 = _clone(s.sm.getUiOverlay(f2));
    assert.deepEqual(ovR1.profile.intimacy.c1, ['喜欢被轻揉发尾']);
    assert.equal(ovR1.profile.adventure.injuries.c2, '左踝轻度扭伤');
    assert.deepEqual(ovR1.profile.adventure.skills, ['风雪路径识辨']);
    assert.deepEqual(ovR1.profile.adventure.certs, ['北境工会中级护行凭证']);
    assert.ok(s.captureLedger().indexOf('【当前档案摘记】') >= 0, '有记录时台账上半区回显简短现状');

    // 切入 r2：r1 档案严禁泄露至 r2；r2 独立写入、清除伤势并跨聊续玩继承双侧
    const f4 = s.pushTurn('进入第二幕。', '醒在清冷安静的病房里。');
    s.sm.runStoryAction(f4, 'enter_act2', { closing: false });
    const ovR2Empty = _clone(s.sm.getUiOverlay(f4));
    assert.deepEqual(ovR2Empty.profile.adventure.skills, [], 'r1 习得技能严禁串入 r2');
    assert.deepEqual(ovR2Empty.profile.intimacy.c1, [], 'r1 亲近笔记严禁串入 r2');

    const f6 = s.pushTurn('陪她换完药再读会儿书。', "她把笔放到床头。\n<UpdateVariable>\n_.insert('bodyNotes.c1', '夜里习惯听轻声翻书');\n_.set('injuries.c1', '手背输液轻微淤青');\n</UpdateVariable>");
    assert.deepEqual(_clone(s.sm.getUiOverlay(f6).profile.intimacy.c1), ['夜里习惯听轻声翻书']);
    assert.equal(s.sm.getUiOverlay(f6).profile.adventure.injuries.c1, '手背输液轻微淤青');

    const f8 = s.pushTurn('淤青消退了。', "手背已经恢复如常。\n<UpdateVariable>\n_.remove('injuries.c1');\n</UpdateVariable>");
    assert.deepEqual(_clone(s.sm.getUiOverlay(f8).profile.adventure.injuries), {}, 'remove injuries.c1 须清除伤势记录');

    // 跨聊天续玩导出与导入：r2 与 r1 两侧 _profile 完整保留
    const exp = s.sm.exportResumePackage();
    assert.equal(exp.ok, true);
    s.sm.stop();

    const fresh = _bootV11Session(liveCard, 'v11_profile_resumed');
    assert.equal(fresh.sm.importResumePackage(exp.bundle).ok, true);
    assert.deepEqual(_clone(fresh.sm.getUiOverlay(0).profile.intimacy.c1), ['夜里习惯听轻声翻书'], '跨聊续玩须保留 r2 _profile');
    const st0Full = _clone(fresh.sm.getFloorState(0, true));
    assert.deepEqual(st0Full._profile.r1.skills, ['风雪路径识辨'], '跨聊续玩须同步保留 r1 _profile');
    assert.deepEqual(st0Full._profile.r1.certs, ['北境工会中级护行凭证']);
    fresh.sm.stop();
  }
  console.log('8/8 #9 D14 亲密笔记与 D99-D102 轻冒险档案（_profile 双侧隔离、14 根键不变与续玩继承）通过');
}

if (require.main === module) {
  runV11Tests();
}

module.exports = { runV11Tests: runV11Tests };
