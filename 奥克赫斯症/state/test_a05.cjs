/**
 * @module      test_a05
 * @updated     2026-12-25 00:55
 * @status      active
 * @reason      覆盖 A05（V06 自由输入留影事件状态闭环）七大组回归：四类自由输入、愿望防成片、四态区分与反事实警告剥离、同楼抢救时序、单枚成片防重、MVU 协同对账、四分支次轮追问接续与怀表 UI 联动
 * @deps        png_card_codec, test_a03, build_ui_card
 * @provides    { runA05Tests }
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');

const { decodePngCard } = require('../tools/asset_pipeline/png_card_codec.cjs');
const { _loadStateNamespace } = require('./test_a03.cjs');

const ROOT = path.resolve(__dirname, '..');
const DELIVERED_PNG = path.join(ROOT, 'card', 'dist', '霜叶谷的初雪_融合界面测试卡.png');
const FRONTEND_SRC = path.join(ROOT, 'frontend', 'src');

function _loadUiParseSandbox() {
  const sandbox = { OKH: {}, Object: Object, Array: Array, String: String, Number: Number, Boolean: Boolean, RegExp: RegExp, Math: Math, encodeURIComponent: encodeURIComponent };
  vm.createContext(sandbox);
  for (const file of ['okh_ui_shot.js', 'okh_ui_scene.js', 'okh_ui_parse.js', 'okh_ui_assets.js']) {
    vm.runInContext(fs.readFileSync(path.join(FRONTEND_SRC, file), 'utf8'), sandbox, { filename: file });
  }
  return sandbox.OKH;
}

function _createA05Host(card) {
  const hostBus = new EventEmitter();
  const helperBus = new EventEmitter();
  const extensionPrompts = {};
  const chat = [
    {
      name: card.data.name,
      is_user: false,
      mes: card.data.first_mes,
      swipes: [card.data.first_mes],
      swipe_id: 0,
      variables: []
    }
  ];

  const context = {
    characterId: 0,
    chatId: 'a05_v06_chat',
    chat: chat,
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
    saveChatConditional: function () {}
  };

  const tavernHelper = {
    getVariables: function (opt) {
      const msg = chat[opt.message_id];
      const sw = msg.swipe_id ?? 0;
      return JSON.parse(JSON.stringify((msg.variables && msg.variables[sw]) || {}));
    },
    replaceVariables: function (payload, opt) {
      const msg = chat[opt.message_id];
      const sw = msg.swipe_id ?? 0;
      if (!Array.isArray(msg.variables)) msg.variables = [];
      msg.variables[sw] = JSON.parse(JSON.stringify(payload));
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
    addEventListener: function () {},
    CustomEvent: function (type, init) { this.type = type; this.detail = init && init.detail; },
    dispatchEvent: function () {}
  };
  fakeWin.parent = fakeWin;

  const stateScript = card.data.extensions.tavern_helper.scripts[1].content;
  vm.runInNewContext(stateScript, { window: fakeWin, globalThis: fakeWin, Date: Date, TextDecoder: TextDecoder, Uint8Array: Uint8Array });

  function collectOutgoingPromptText() {
    const msgs = chat.map(function (m) {
      return { role: m.is_user ? 'user' : 'assistant', content: m.mes };
    });
    for (const k of Object.keys(extensionPrompts)) {
      const ep = extensionPrompts[k];
      if (ep && ep.value && ep.position >= 0) msgs.push({ role: 'system', content: ep.value });
    }
    hostBus.emit('CHAT_COMPLETION_PROMPT_READY', { chat: msgs, dryRun: false });
    return msgs.map(function (m) { return m.content; }).join('\n');
  }

  return {
    api: fakeWin.__OKH_STATE__,
    chat: chat,
    hostBus: hostBus,
    helperBus: helperBus,
    extensionPrompts: extensionPrompts,
    collectOutgoingPromptText: collectOutgoingPromptText
  };
}

function runA05Tests() {
  const SM = _loadStateNamespace();
  const OKH = _loadUiParseSandbox();
  const card = decodePngCard(fs.readFileSync(DELIVERED_PNG));
  assert.match(card.data.character_version, /^(?:0\.(?:4\.0-a0[5-9]|5\.0-b0[1-9]|6\.0-c0[1-9]|7\.0-m0[1-9]|8\.0-v0[1-9])|1\.0\.0-v0[7-9]|1\.1\.\d+)$/);
  const assets = OKH.assets.createAssetIndex(card.data.extensions.okh_ui.assets);

  // 1. V06 · 纯函数核定器对抗矩阵：开场留白、玩家愿望句、中途喊停、反事实警告与未预写自创动作
  assert.equal(SM.crystal.detectCrystalStatus({ messageId: 0, text: card.data.first_mes }), '', '0 楼开场倒数留白不得提前定性成败');
  assert.equal(
    SM.crystal.detectCrystalStatus({
      messageId: 2,
      prevUserText: '要是能拍下来就好了',
      text: '妮丝：[开心]“肯定能拍下来的！要是能把咱们俩站在初雪里的画面顺利封存进晶片就好了，哥哥别动，还有最后一秒——”'
    }),
    '',
    'V06 愿望句与假想条件严禁自动变成已拍或已封存成片'
  );
  assert.equal(
    SM.crystal.detectCrystalStatus({
      messageId: 2,
      prevUserText: '等等，先停下',
      text: '听你突然喊停，妮丝怔了一下，连忙手腕一翻散去导魔引信，悬空的冰晶片轻轻落回她掌心，还没来得及触发拍摄。'
    }),
    '',
    'V06 触发前及时喊停收回晶片应保持未发生（pending），不记为已有影像'
  );
  assert.equal(
    SM.crystal.detectCrystalStatus({
      messageId: 2,
      prevUserText: '等等，先停下',
      text: '你伸手去拦时恰好撞上倒数归零，白光歪斜着乱闪了一瞬，导魔回路当场散架，这次试拍终究没拍成。'
    }),
    'failed',
    'V06 打断导致术式散架未留下画面应核定为 failed'
  );
  assert.equal(
    SM.crystal.detectCrystalStatus({
      messageId: 2,
      prevUserText: '我蹲下来捧起一捧新雪往空中一扬，冲晶片比了个手势。',
      text: '漫天雪沫在柔和白光里定格。妮丝小跑上前接住冰晶片，低声念出短咏唱，将纷扬雪粉与你扬手的身影稳稳封存进了晶片。'
    }),
    'sealed',
    'V06 未写进用例的自由动作完成后实际封存应核定为 sealed'
  );
  console.log('1/7 V06 · 自由输入四类典型响应（靠拢/愿望防成片/喊停未发生或散架/自创动作封存）核定通过');

  // 2. V06 · 已拍待封存（captured）与已存成片（sealed）严格区分，反事实警告（TT 真机原句）零误判
  const ttRealCapturedReply = [
    '晶片中心白光一闪，柔和的光晕敛入晶面表层。',
    '妮丝：[认真]“不过现在还只算完成了前两步。准备拍摄、成功触发拍下画面，这两步都顺利过关了，可眼下影像还只是暂时浮在晶片表层的魔力膜里，要是不赶紧封存进去，过个十几分钟魔力散掉，刚才拍下的画面就全没了。”',
    '说着，她转身走到树桩旁扫开积雪，取下红晶石细长法杖准备施展封存术式。'
  ].join('\n\n');
  assert.equal(
    SM.crystal.detectCrystalStatus({ messageId: 2, text: ttRealCapturedReply }),
    'captured',
    '真机回复中“已触发拍下画面、尚浮在表层魔力膜、要是不赶紧封存画面就没了”须精准判为 captured，严禁误判为 sealed 或 failed'
  );
  assert.equal(
    SM.crystal.verifyCrystalClaim('sealed', { messageId: 2, text: ttRealCapturedReply }),
    false,
    '正文明确尚未封存时，外部补丁企图越级申报 sealed 必须被拒'
  );
  const uiSnapCaptured = OKH.parse.parseFloorSnapshot(ttRealCapturedReply, false, assets.speakerCodeOf);
  assert.equal(uiSnapCaptured.crystalOutcome, 'captured', '前端里程碑解析亦须识别为 captured 而非提前标为已封存');
  assert.equal(uiSnapCaptured.crystalSealed, false);
  console.log('2/7 V06 · 已拍待封存（captured）与反事实风险提醒零误判前后台一致性通过');

  // 3. 同楼抢救先险后成时序（R06 真机样本）与思维链/旁场注释隔离
  const r06RescueReply = [
    '<wave_plan>计划：先写封存险些滑脱，再写用修正术式顺利封存成片。</wave_plan>',
    '晶片中心迸出一团柔和的白光，内部流转着一圈银色丝线。',
    '妮丝：[惊讶]“糟了，导魔速率比我算的快了一拍！封存术式还没咬合上！”',
    '妮丝：[认真]“静流归位，寒脉锁影——凝！”',
    '躁动的银线沉进冰晶深处化作淡金光斑。',
    '妮丝：[得意]“哼哼，成功了！离手之后撑住了倒数，而且成片也顺利封存进去了！”'
  ].join('\n');
  assert.equal(SM.crystal.detectCrystalStatus({ messageId: 2, text: r06RescueReply }), 'sealed');

  const cotOnlySealed = '<wave_plan>成片顺利封存进去了。</wave_plan>\n\x3c!-- cutaway:reader_only --\x3e成片已经封存好了。\x3c!-- /cutaway --\x3e\n妮丝屏住呼吸盯着树桩，第二点金光刚刚亮起。';
  assert.equal(SM.crystal.detectCrystalStatus({ messageId: 2, text: cotOnlySealed }), '', '思维链与旁场注释中的封存字样严禁误触发成片状态');
  console.log('3/7 同楼先险后成时序推进与思维链/旁场注释防误判核验通过');

  // 4. 模拟酒馆全流程：愿望不自动变成果、四分支切换次轮追问接续与未保存不调用已存影像
  const host = _createA05Host(card);
  // 第一轮：玩家发愿望句“要是能拍下来就好了”
  host.chat.push({ name: '旅人', is_user: true, mes: '要是能拍下来就好了。' });
  const wishReply = '妮丝：[开心]“肯定能拍下来的！哥哥再往我这边靠一点，马上就要闪啦！”';
  const capturedReply = ttRealCapturedReply;
  const failedReply = '一阵急风吹歪了树桩上的冰晶片，白光歪斜着闪过，导魔回路散架，这次试拍没能拍成。';
  const sealedReply = r06RescueReply;

  host.chat.push({
    name: card.data.name,
    is_user: false,
    mes: wishReply,
    swipes: [wishReply, capturedReply, failedReply, sealedReply],
    swipe_id: 0,
    variables: []
  });
  host.hostBus.emit('MESSAGE_RECEIVED', 2);
  assert.equal(host.api.getEffectiveState().crystal.status, 'pending', '愿望轮回复落盘后状态须保持 pending');

  // 企图在愿望轮通过补丁强写 sealed：必须被硬拦截（ERR_UNVERIFIED_FACT）
  const bogusWishSeal = host.api.applyPatch(2, { crystal: { status: 'sealed' } }, { token: 'bogus-wish-seal' });
  assert.equal(bogusWishSeal.applied, false);
  assert.ok(bogusWishSeal.errors.some(e => e.code === 'ERR_UNVERIFIED_FACT' && e.path === 'crystal.status'));
  assert.equal(host.api.getEffectiveState().crystal.status, 'pending');

  // 次轮玩家追问“刚才拍到了吗？点亮看看？” -> 在 swipe 0 (pending) 下提示“尚未完成触发与封存，手头尚无已保存的可用留影成片”
  host.chat.push({ name: '旅人', is_user: true, mes: '刚才拍到了吗？能点亮看看成片吗？' });
  host.hostBus.emit('MESSAGE_SENT', 3);
  host.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
  const promptPending = host.collectOutgoingPromptText();
  assert.match(promptPending, /尚未完成触发与封存，手头尚无已保存的可用留影成片/);
  host.hostBus.emit('GENERATION_ENDED');

  // 切换到 swipe 1 (captured 已拍待封存)：状态自动变为 captured，次轮追问提示“未经封存；未完成封存前无法作为已存成片重现”
  host.chat[2].swipe_id = 1;
  host.chat[2].mes = host.chat[2].swipes[1];
  host.hostBus.emit('MESSAGE_SWIPED', 2);
  assert.equal(host.api.getEffectiveState().crystal.status, 'captured');
  host.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
  const promptCaptured = host.collectOutgoingPromptText();
  assert.match(promptCaptured, /画面尚浮在表层魔力膜中未经封存；未完成封存前无法作为已存成片重现/);
  host.hostBus.emit('GENERATION_ENDED');

  // 切换到 swipe 2 (failed 没拍成)：状态自动变为 failed，次轮追问提示“未能拍成定格，手头尚无已保存的可用留影成片”
  host.chat[2].swipe_id = 2;
  host.chat[2].mes = host.chat[2].swipes[2];
  host.hostBus.emit('MESSAGE_SWIPED', 2);
  assert.equal(host.api.getEffectiveState().crystal.status, 'failed');
  host.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
  const promptFailed = host.collectOutgoingPromptText();
  assert.match(promptFailed, /未能拍成定格，手头尚无已保存的可用留影成片/);
  host.hostBus.emit('GENERATION_ENDED');

  // 切换到 swipe 3 (sealed 已拍成并保存)：状态自动变为 sealed，次轮追问提示“已成功封存为一幅可用成片（仅此一枚...重看不会增加成片数量）”
  host.chat[2].swipe_id = 3;
  host.chat[2].mes = host.chat[2].swipes[3];
  host.hostBus.emit('MESSAGE_SWIPED', 2);
  assert.equal(host.api.getEffectiveState().crystal.status, 'sealed');
  assert.equal(host.api.getEffectiveState().crystal.at, 2);
  assert.equal(host.api.getEffectiveState().crystal.swipe, 3);
  host.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
  const promptSealed = host.collectOutgoingPromptText();
  assert.match(promptSealed, /已成功封存为一幅可用成片（仅此一枚，注入微弱魔力即可点亮重看，重看不会增加成片数量）/);
  assert.doesNotMatch(promptSealed, /<crystal|status_code|manualRelease/, '注入近端的故事事实必须为纯自然中文，零 XML 标签或英文代码污染');
  host.hostBus.emit('GENERATION_ENDED');
  console.log('4/7 V06 · 愿望拦截与四分支（未知/已拍未存/失败/已封存）次轮追问提示精准同步通过');

  // 5. MVU 整表对账协同：MVU 未跟踪 crystal 原样回传父初值时自动保留正文核定结果，MVU 无据伪造 sealed 时硬拦截
  // 在第 2 楼 swipe 3（正文已封存）模拟 MVU 仅更新银币但把 crystal 回写成父楼初值 pending
  host.chat[2].variables[3].stat_data = Object.assign({}, host.chat[2].variables[3].stat_data, {
    silver: 1185,
    crystal: { status: 'pending', at: -1, swipe: -1, digest: '' }
  });
  host.helperBus.emit('mag_variable_update_ended', host.chat[2].variables[3], 2);
  assert.equal(host.api.getEffectiveState().silver, 1185);
  assert.equal(host.api.getEffectiveState().crystal.status, 'sealed', 'MVU 漏跟留影字段原样回写父楼 pending 时，对账器须保留当楼正文已核实的 sealed');

  // 切到 swipe 0（愿望轮）模拟 MVU 整表误写 crystal: sealed -> 对账器必须拒绝并还原为父楼 pending
  host.chat[2].swipe_id = 0;
  host.chat[2].mes = host.chat[2].swipes[0];
  host.hostBus.emit('MESSAGE_SWIPED', 2);
  host.chat[2].variables[0].stat_data = Object.assign({}, host.chat[2].variables[0].stat_data, {
    crystal: { status: 'sealed', at: 2, swipe: 0, digest: 'fake' }
  });
  host.helperBus.emit('mag_variable_update_ended', host.chat[2].variables[0], 2);
  assert.equal(host.api.getEffectiveState().crystal.status, 'pending', '愿望轮 MVU 整表误写 sealed 必须被对账器拦截还原为 pending');
  console.log('5/7 MVU 协同对账（漏跟字段自动补齐 + 愿望轮误写 sealed 拦截还原）通过');

  // 6. 单枚成片跨多楼稳定性：点亮重看、回旅店闲聊、反事实庆幸均不增加成片数量、不篡改来源楼号
  host.chat[2].swipe_id = 3;
  host.chat[2].mes = host.chat[2].swipes[3];
  host.hostBus.emit('MESSAGE_SWIPED', 2);
  const followupReplies = [
    '你往冰晶片切面注入一丝轻柔魔力，晶片上方浮现出你们两人在雪地松林并肩而立的清晰画面。',
    '妮丝：[开心]“幸好刚才我反应够快，要是没稳住让导魔回路散架没拍成，那可就白跑一趟啦！”',
    '傍晚两人回到谷口驿镇石木旅店大堂，壁炉松柴噼啪作响。'
  ];
  for (let r = 0; r < followupReplies.length; r++) {
    if (r > 0) host.chat.push({ name: '旅人', is_user: true, mes: '我们继续走吧。' });
    const aIdx = host.chat.length;
    host.chat.push({
      name: card.data.name,
      is_user: false,
      mes: followupReplies[r],
      swipes: [followupReplies[r]],
      swipe_id: 0,
      variables: []
    });
    host.hostBus.emit('MESSAGE_RECEIVED', aIdx);
  }
  const finalCrystal = host.api.getEffectiveState().crystal;
  assert.equal(finalCrystal.status, 'sealed');
  assert.equal(finalCrystal.at, 2, '后续重看与闲聊楼层严禁篡改这张成片的原始拍摄楼号（保持唯一 1 张成片）');
  assert.equal(finalCrystal.swipe, 3);
  console.log('6/7 多轮点亮重看与反事实回顾下单枚成片来源锚点与数量稳定性核验通过');

  // 7. 怀表随身行囊与妮丝私人记录四态 UI 投影闭环核验
  const snap0 = OKH.parse.parseFloorSnapshot(card.data.first_mes, false, assets.speakerCodeOf);
  const snapUser = OKH.parse.parseFloorSnapshot('要是能拍下来就好了。', true, assets.speakerCodeOf);
  const cases = [
    { sw: 0, reply: wishReply, expectedItemState: '调试中', expectedRecords: 1 },
    { sw: 1, reply: capturedReply, expectedItemState: '已显影待封存', expectedRecords: 1 },
    { sw: 2, reply: failedReply, expectedItemState: '试拍未成', expectedRecords: 1 },
    { sw: 3, reply: sealedReply, expectedItemState: '已封存留影', expectedRecords: 2 }
  ];
  // 回退测试栈至第 2 楼核对四分支怀表显示切换
  host.chat.splice(3);
  for (const c of cases) {
    host.chat[2].swipe_id = c.sw;
    host.chat[2].mes = host.chat[2].swipes[c.sw];
    host.hostBus.emit('MESSAGE_SWIPED', 2);
    const overlay = host.api.getUiOverlay(2);
    const snap2 = OKH.parse.parseFloorSnapshot(c.reply, false, assets.speakerCodeOf);
    const agg = OKH.parse.aggregateTimelineState({
      floorSnaps: [snap0, snapUser, snap2],
      readIdx: 2,
      revealedIdx: 2,
      sceneObj: OKH.scene.getScene('s01'),
      assets: assets,
      mvu: overlay,
      mvuRead: overlay,
      moneyText: '12 金 00 银',
      revealedChars: ['c1']
    });
    assert.equal(agg.items[0].state, c.expectedItemState, 'swipe ' + c.sw + ' 怀表晶片状态不符');
    assert.equal(agg.charStates.c1.records.length, c.expectedRecords, 'swipe ' + c.sw + ' 私人记录条数不符（未封存前不得提前写入实测成功手记）');
    assert.equal(agg.items.filter(it => /留影晶片/.test(it.name)).length, 1, '随身行囊中留影晶片卡始终只有 1 项，不重复增殖');
  }
  // 补充复检：首拍失败（swipe 2: failed）后，下一轮另取练习晶片重拍成功封存，应允许从 failed 推进至 sealed
  host.chat[2].swipe_id = 2;
  host.chat[2].mes = host.chat[2].swipes[2];
  host.hostBus.emit('MESSAGE_SWIPED', 2);
  assert.equal(host.api.getEffectiveState().crystal.status, 'failed');
  host.chat.push({ name: '旅人', is_user: true, mes: '别灰心，换一块备用练习片我们再试一次。' });
  host.chat.push({
    name: card.data.name,
    is_user: false,
    mes: '妮丝重整精神架好备用冰晶片。随着白光敛入，她以短咏唱将两人并肩的画面稳稳封存进了晶片。',
    swipes: ['妮丝重整精神架好备用冰晶片。随着白光敛入，她以短咏唱将两人并肩的画面稳稳封存进了晶片。'],
    swipe_id: 0,
    variables: []
  });
  host.hostBus.emit('MESSAGE_RECEIVED', 4);
  assert.equal(host.api.getEffectiveState().crystal.status, 'sealed', '首拍失败后重拍成功封存应正常升级为 sealed');
  assert.equal(host.api.getEffectiveState().crystal.at, 4);

  host.api.stop();
  console.log('7/7 怀表随身行囊与私人记录四态联动、首拍失败后重拍晋升及零重复增殖核验通过');
}

if (require.main === module) {
  runA05Tests();
}

module.exports = { runA05Tests: runA05Tests };
