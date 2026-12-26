/**
 * @module      test_mvu
 * @updated     2026-12-25 07:15
 * @status      active
 * @reason      专项验证双宿主兼容 MVU 自动变量更新闭环：无 MVU 宿主内联落盘、有 MVU 宿主防双扣与防中文脏键、宽进严算对抗、上下分区按界台账、清理区级联重放与结缘共存破限
 * @deps        png_card_codec, test_a03, okh_ui_parse
 * @provides    { runMvuTests }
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
const SPOILER_RE = /奥克赫斯症|西幻|现代|两界通用|双界|另一世界|医院|病房|管床|守夜|昏迷|衰退|病程|退稿|退了稿|换界|切幕/;

function _clone(val) {
  return JSON.parse(JSON.stringify(val));
}

function _loadUiParseSandbox() {
  const sandbox = { OKH: {}, Object: Object, Array: Array, String: String, Number: Number, Boolean: Boolean, RegExp: RegExp, Math: Math, encodeURIComponent: encodeURIComponent };
  vm.createContext(sandbox);
  for (const file of ['okh_ui_shot.js', 'okh_ui_scene.js', 'okh_ui_parse.js', 'okh_ui_assets.js']) {
    vm.runInContext(fs.readFileSync(path.join(FRONTEND_SRC, file), 'utf8'), sandbox, { filename: file });
  }
  return sandbox.OKH;
}

function _bootMvuTavernSession(card, initialChats, startChatId) {
  const hostBus = new EventEmitter();
  const helperBus = new EventEmitter();
  const extensionPrompts = {};
  const chats = initialChats ? _clone(initialChats) : {
    mvu_chat: [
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

  let activeChatId = startChatId || Object.keys(chats)[0];
  const context = {
    characterId: 0,
    get chatId() { return activeChatId; },
    get chat() { return chats[activeChatId]; },
    extensionPrompts: extensionPrompts,
    characters: [{ name: card.data.name, data: { extensions: _clone(card.data.extensions) } }],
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
      const msg = context.chat[opt.message_id];
      const sw = msg.swipe_id ?? 0;
      return _clone((msg.variables && msg.variables[sw]) || {});
    },
    replaceVariables: function (payload, opt) {
      const msg = context.chat[opt.message_id];
      const sw = msg.swipe_id ?? 0;
      if (!Array.isArray(msg.variables)) msg.variables = [];
      msg.variables[sw] = _clone(payload);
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

  vm.runInNewContext(card.data.extensions.tavern_helper.scripts[1].content, {
    window: fakeWin, globalThis: fakeWin, Date: Date, TextDecoder: TextDecoder, Uint8Array: Uint8Array
  });

  function captureOutgoingMessages(userInput) {
    const chat = context.chat;
    if (userInput) {
      chat.push({ name: '瑾岐橘', is_user: true, mes: userInput });
      hostBus.emit('MESSAGE_SENT', chat.length - 1);
    }
    hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
    const msgs = chat.map(function (m) {
      return { role: m.is_user ? 'user' : 'assistant', content: m.mes };
    });
    const ledgerTexts = [];
    for (const k of Object.keys(extensionPrompts)) {
      const ep = extensionPrompts[k];
      if (ep && ep.value && ep.position >= 0) {
        msgs.push({ role: 'system', content: ep.value });
        ledgerTexts.push(ep.value);
      }
    }
    hostBus.emit('CHAT_COMPLETION_PROMPT_READY', { chat: msgs, dryRun: false });
    hostBus.emit('GENERATION_ENDED');
    return {
      messages: msgs,
      fullText: msgs.map(function (m) { return m.content; }).join('\n'),
      injectedText: ledgerTexts.join('\n')
    };
  }

  return {
    api: fakeWin.__OKH_STATE__,
    chats: chats,
    hostBus: hostBus,
    helperBus: helperBus,
    tavernHelper: tavernHelper,
    extensionPrompts: extensionPrompts,
    captureOutgoingMessages: captureOutgoingMessages
  };
}

function runMvuTests() {
  const SM = _loadStateNamespace();
  const OKH = _loadUiParseSandbox();
  const card = decodePngCard(fs.readFileSync(DELIVERED_PNG));
  const assets = OKH.assets.createAssetIndex(card.data.extensions.okh_ui.assets);

  // 1. 无 MVU 宿主（仅酒馆 + Tavern Helper，纯净预设无 <Memory>）：单靠 <UpdateVariable> 全自动落盘并驱动怀表 UI
  const sess = _bootMvuTavernSession(card);
  const turn1Out = sess.captureOutgoingMessages('拍完留影我们就回石木旅店结清房钱烤火吧。');
  const splitParts = turn1Out.injectedText.split('\n---\n');
  assert.equal(splitParts.length, 2, '动态现场台账须以 --- 划分为上故事现场、下期末速查两个物理分区');
  assert.doesNotMatch(splitParts[0], /<|>|_|bonds|locationText|silverDelta/, '台账上半区须为纯自然中文人话，零标签与变量代码污染');
  assert.match(splitParts[0], /共同旅费：12 金 00 银（折合 1200 银）/);
  assert.match(splitParts[1], /<UpdateVariable>/);
  assert.doesNotMatch(turn1Out.injectedText, SPOILER_RE, 'r1 动态台账与速查契约严禁出现跨期或破壁剧透词');

  const reply1 = [
    '白光敛入冰晶片，妮丝念出修正短咏唱将两人在初雪松林并肩的画面稳稳封存进晶片。随后两人回到石木旅店结清双人食宿。',
    '妮丝：[开心]“烘过火之后暖和多了！明天上午我再把降阶补偿草图补上。”',
    '<UpdateVariable>',
    "_.add('silver', -40);",
    "_.set('locationText', '谷口驿镇·石木旅店大堂');",
    "_.set('dateText', '霜月十二日');",
    "_.set('weather', '雪夜微风');",
    "_.set('activity', '围炉烘衣歇脚');",
    "_.add('bonds.c1', 2);",
    "_.set('outfits.c1', '烘暖的象牙白连衣裙与纯白连裤袜');",
    "_.set('vitals.c1', '身子回暖');",
    "_.set('todos', ['明日上午整理留影术降阶补偿草图']);",
    "_.insert('items', { key: 'pie', name: '热肉桂苹果派', kind: '餐食', holder: '妮丝', state: '温热', desc: '刚出炉的苹果派' });",
    '</UpdateVariable>'
  ].join('\n');

  sess.chats.mvu_chat.push({
    name: card.data.name,
    is_user: false,
    mes: reply1,
    swipes: [reply1],
    swipe_id: 0,
    variables: []
  });
  sess.hostBus.emit('MESSAGE_RECEIVED', 2);
  // 重复收到事件或对账均须严格单次幂等，不二次扣款
  sess.hostBus.emit('MESSAGE_RECEIVED', 2);

  const st1 = sess.api.getEffectiveState();
  assert.equal(st1.silver, 1160, '无 MVU 宿主收到带 <UpdateVariable> 的回复后须自动单次扣除 40 银');
  assert.equal(st1.bonds.c1, 87, '好感须从 85 自动单次增至 87');
  assert.equal(st1.locationText, '谷口驿镇·石木旅店大堂');
  assert.equal(st1.dateText, '霜月十二日');
  assert.equal(st1.weather, '雪夜微风');
  assert.equal(st1.activity, '围炉烘衣歇脚');
  assert.equal(st1.outfits.c1, '烘暖的象牙白连衣裙与纯白连裤袜');
  assert.equal(st1.vitals.c1, '身子回暖');
  assert.deepEqual(_clone(st1.todos), ['明日上午整理留影术降阶补偿草图']);
  assert.equal(st1.items.length, 1);
  assert.equal(st1.items[0].name, '热肉桂苹果派');
  assert.equal(st1.crystal.status, 'sealed', '内联变量更新与正文留影封存核定须同楼协同生效');

  const overlay1 = sess.api.getUiOverlay(2);
  const snaps1 = sess.chats.mvu_chat.map(function (m) {
    return OKH.parse.parseFloorSnapshot(m.mes, Boolean(m.is_user), assets.speakerCodeOf);
  });
  const agg1 = OKH.parse.aggregateTimelineState({
    floorSnaps: snaps1,
    sources: sess.chats.mvu_chat.map(OKH.parse.bondSource),
    readIdx: 2,
    revealedIdx: 2,
    sceneObj: OKH.scene.getScene('s02'),
    assets: assets,
    mvu: overlay1,
    mvuRead: overlay1,
    moneyText: '11 金 60 银',
    revealedChars: ['c1']
  });
  assert.equal(agg1.subPlace, '谷口驿镇·石木旅店大堂');
  assert.equal(agg1.dateText, '霜月十二日');
  assert.equal(agg1.weatherNow, '雪夜微风');
  assert.equal(agg1.charStates.c1.bond, 87);
  assert.equal(agg1.charStates.c1.outfit, '烘暖的象牙白连衣裙与纯白连裤袜');
  assert.equal(agg1.charStates.c1.vitalState, '身子回暖');
  assert.ok(agg1.items.some(function (it) { return it.name === '热肉桂苹果派'; }));
  console.log('1/5 无 MVU 宿主全自动 <UpdateVariable> 单次幂等落盘与怀表 UI 投影闭环通过');

  // 2. 同时安装外部 MVU 插件宿主协同：防原地二次双扣、防中文角色名创脏键拍扁好感、兼容无内联块独立副模型写槽
  // 2a. 模拟外部 MVU 插件在当前槽位 stat_data(1160, 87) 上又执行了一遍 <UpdateVariable> 写成 1120 与 89 并触发 mag_variable_update_ended
  const doubleDeductedSlot = sess.tavernHelper.getVariables({ type: 'message', message_id: 2 });
  doubleDeductedSlot.stat_data.silver = 1120;
  doubleDeductedSlot.stat_data.bonds.c1 = 89;
  sess.tavernHelper.replaceVariables(doubleDeductedSlot, { type: 'message', message_id: 2 });
  sess.helperBus.emit('mag_variable_update_ended', doubleDeductedSlot, 2);
  assert.equal(sess.api.getEffectiveState().silver, 1160, '外部 MVU 原地二次叠加扣费必须被校准还原为单次 1160 银');
  assert.equal(sess.api.getEffectiveState().bonds.c1, 87, '外部 MVU 原地二次叠加好感必须被校准还原为单次 87');

  // 2b. 模型写中文角色名 _.add('bonds.妮丝', 2)，外部 MVU 原生 Lodash 在 undefined 上加 2 创出脏键 bonds['妮丝']=2
  sess.chats.mvu_chat.push({ name: '瑾岐橘', is_user: true, mes: '给妮丝和奥罗拉倒杯热茶。' });
  const replyChineseKey = [
    '奥罗拉微笑着接过茶杯，妮丝捧着热茶小口抿着。',
    '<UpdateVariable>',
    "_.add('bonds.妮丝', 2);",
    "_.set('outfits.奥罗拉', '室内素净修女常服');",
    '</UpdateVariable>'
  ].join('\n');
  sess.chats.mvu_chat.push({
    name: card.data.name,
    is_user: false,
    mes: replyChineseKey,
    swipes: [replyChineseKey],
    swipe_id: 0,
    variables: []
  });
  sess.hostBus.emit('MESSAGE_RECEIVED', 4);
  const dirtyMvuSlot = sess.tavernHelper.getVariables({ type: 'message', message_id: 4 });
  dirtyMvuSlot.stat_data.bonds['妮丝'] = 2;
  dirtyMvuSlot.stat_data.outfits['奥罗拉'] = '室内素净修女常服';
  sess.tavernHelper.replaceVariables(dirtyMvuSlot, { type: 'message', message_id: 4 });
  sess.helperBus.emit('mag_variable_update_ended', dirtyMvuSlot, 4);

  const stAfterDirty = sess.api.getEffectiveState();
  assert.equal(stAfterDirty.bonds.c1, 89, '中文角色名增量须准确累加至 c1(87+2=89)，严禁被脏键拍成 2');
  assert.equal(stAfterDirty.bonds['妮丝'], undefined, '公开 stat_data.bonds 不得残留中文脏键');
  assert.equal(stAfterDirty.outfits.c3, '室内素净修女常服', '奥罗拉中文名装束更新须准确归一至 c3');

  // 2c. 无内联 <UpdateVariable> 的普通回复楼：外部独立副模型 MVU 写槽仍正常通过整表对账接纳合法更新
  sess.chats.mvu_chat.push({ name: '瑾岐橘', is_user: true, mes: '向酒保添一碟烤坚果。' });
  sess.chats.mvu_chat.push({
    name: card.data.name,
    is_user: false,
    mes: '酒保端来一碟温热的盐烤榛子放在木桌上。',
    swipes: ['酒保端来一碟温热的盐烤榛子放在木桌上。'],
    swipe_id: 0,
    variables: []
  });
  sess.hostBus.emit('MESSAGE_RECEIVED', 6);
  const subModelSlot = sess.tavernHelper.getVariables({ type: 'message', message_id: 6 });
  subModelSlot.stat_data.silver = 1155;
  subModelSlot.stat_data._act = 5;
  sess.tavernHelper.replaceVariables(subModelSlot, { type: 'message', message_id: 6 });
  sess.helperBus.emit('mag_variable_update_ended', subModelSlot, 6);
  assert.equal(sess.api.getEffectiveState().silver, 1155, '无内联块时外部独立副模型 MVU 的合法旅费更新应正常接纳');
  assert.equal(sess.api.getFloorState(6, true)._act, 1, '外部副模型混入的受保护 _act 篡改须被剥离');
  console.log('2/5 双宿主 MVU 协同对账（零二次双扣、中文别名归一零脏键、独立副模型写槽兼容）通过');

  // 3. sm_parse「宽进严算」对抗集：破损块/双块/越权键/思维链严格拦截，代码块/单位/括号内逗号/未知次要键/JSON 回退宽容吸收
  assert.equal(SM.parse.parseVariableBlock('<UpdateVariable>_.add("silver", -20);').ok, false, '未闭合块须严算拒绝');
  assert.equal(
    SM.parse.parseVariableBlock('<UpdateVariable>_.add("silver", -5);</UpdateVariable><UpdateVariable>_.add("silver", -5);</UpdateVariable>').ok,
    false,
    '单楼双 <UpdateVariable> 块须严算拒绝'
  );
  assert.equal(SM.parse.parseVariableBlock('<UpdateVariable>_.add("silver", -20</UpdateVariable>').ok, false, '括号未闭合须严算拒绝');
  assert.equal(
    SM.parse.hasVariableBlock('<wave_plan><UpdateVariable>_.add("silver", -999);</UpdateVariable></wave_plan>\x3c!-- cutaway:reader_only --\x3e<UpdateVariable>_.add("silver", -999);</UpdateVariable>\x3c!-- /cutaway --\x3e正文无标签'),
    false,
    '思维链与旁场注释内的变量块必须完整隔离忽略'
  );

  const looseSample = [
    '正文段落。',
    '<UpdateVariable>',
    '```javascript',
    '// 带代码块、注释、stat_data 前缀、单位后缀、括号内逗号与未知次要装饰键',
    "_.add('stat_data.silver', '-15银');",
    "_.set('location', '谷口驿镇·早集摊位');",
    "_.set('todos', ['明日（霜月十三日，清晨）寄出留影术信件', '顺路买热果茶']);",
    "_.set('mood_theme', 'warm');",
    "_.set('_act', 6);",
    "_.set('_realm', 'r2');",
    "_.set('bonds.伊丝娜', '+3点');",
    '```',
    '</UpdateVariable>'
  ].join('\n');
  const parsedLoose = SM.parse.parseVariableBlock(looseSample, stAfterDirty);
  assert.equal(parsedLoose.ok, true);
  assert.equal(parsedLoose.patch.silverDelta, -15);
  assert.equal(parsedLoose.patch.locationText, '谷口驿镇·早集摊位');
  assert.equal(parsedLoose.patch.bondDelta.c2, 3);
  assert.equal(parsedLoose.patch.todos.length, 2);
  assert.equal(parsedLoose.patch._act, undefined, '受保护 _act 严禁进入解析补丁');
  assert.equal(parsedLoose.patch._realm, undefined, '受保护 _realm 严禁进入解析补丁');
  assert.ok(parsedLoose.diagnostics.some(function (d) { return d.code === 'ERR_PROTECTED_KEY'; }));
  assert.ok(parsedLoose.diagnostics.some(function (d) { return d.code === 'WARN_SKIPPED_VAR_OP'; }));

  const jsonFallbackRes = SM.parse.parseVariableBlock("<UpdateVariable>{ 'silverDelta': -8, 'weather': '晴冷微风' }</UpdateVariable>", stAfterDirty);
  assert.equal(jsonFallbackRes.ok, true);
  assert.equal(jsonFallbackRes.patch.silverDelta, -8);
  assert.equal(jsonFallbackRes.patch.weather, '晴冷微风');
  console.log('3/5 sm_parse 宽进严算对抗集（未闭合/双块/受保护键硬拦 + 单位/别名/括号逗号/JSON 回退软容错）通过');

  // 4. 动态台账跨场域字段隔离（r2 自动隐去北境金银币）、minDepth:6 远期 <UpdateVariable> 对外裁剪与清理区上游改字级联重放
  // 4a. 验证推进至6楼以上后，远期第2楼的 <UpdateVariable> 在对外 Prompt 中被自动裁除，而近端楼与本地存档原封不动
  for (let extraTurn = 0; extraTurn < 3; extraTurn++) {
    sess.chats.mvu_chat.push({ name: '瑾岐橘', is_user: true, mes: '继续围炉夜话 ' + extraTurn });
    const fIdx = sess.chats.mvu_chat.length;
    const tailVar = extraTurn === 2 ? "\n<UpdateVariable>_.set('weather', '深夜雪停');</UpdateVariable>" : '';
    sess.chats.mvu_chat.push({
      name: card.data.name,
      is_user: false,
      mes: '炉火映着木桌（段 ' + extraTurn + '）。' + tailVar,
      swipes: ['炉火映着木桌（段 ' + extraTurn + '）。' + tailVar],
      swipe_id: 0,
      variables: []
    });
    sess.hostBus.emit('MESSAGE_RECEIVED', fIdx);
  }
  const deepCheckOut = sess.captureOutgoingMessages('外头雪停了吗？');
  assert.doesNotMatch(deepCheckOut.fullText, /围炉烘衣歇脚/, '距离末尾 >=6 条对话的旧 <UpdateVariable> 须从对外请求自动裁剪');
  assert.match(deepCheckOut.fullText, /深夜雪停/, '近端回复的 <UpdateVariable> 在 6 楼窗口内保持可见');
  assert.match(sess.chats.mvu_chat[2].mes, /围炉烘衣歇脚/, '本地聊天存档原文必须分毫不改');

  // 4b. 模拟 MVU cleanup_variables 清空所有中间楼 variables，仅保留 0 楼与尾楼；随后直接编辑上游第 2 楼的 <UpdateVariable>（把 -40 改为 -20）
  const tailAssistantIdx = sess.chats.mvu_chat.length - 2;
  for (let mid = 1; mid < tailAssistantIdx; mid++) {
    delete sess.chats.mvu_chat[mid].variables;
  }
  // 注意：第 6 楼之前的 -5 是无内联块的外部副模型写槽，清理第 6 楼 variables 后重建只重放有正文凭据的内联 <UpdateVariable>（第 2 楼 -20 银，第 4 楼 +2 好感）
  sess.chats.mvu_chat[2].mes = sess.chats.mvu_chat[2].mes.replace("_.add('silver', -40);", "_.add('silver', -20);");
  sess.chats.mvu_chat[2].swipes[0] = sess.chats.mvu_chat[2].mes;
  sess.hostBus.emit('MESSAGE_EDITED', 2);
  assert.equal(sess.api.getEffectiveState().silver, 1180, '单次 MESSAGE_EDITED(2) 须自动级联重放清理区下游全链，旅费立即更新为 1200-20=1180');
  assert.equal(sess.api.getEffectiveState().bonds.c1, 89, '下游第 4 楼正文内的 _.add(妮丝,+2) 须在级联重建中自动重放保留(85+2+2=89)');
  assert.equal(sess.api.getEffectiveState().weather, '深夜雪停', '尾楼自身的天气更新须在级联重建后保留');

  // 4c. 切入 r2 场域后，动态台账自动隐去北境金银币字段与 _.add('silver') 速查行
  sess.api.applyRouteTransition(tailAssistantIdx, { act: 2, realm: 'r2', phase: 'a2_init' });
  const r2Out = sess.captureOutgoingMessages('环顾走廊四周。');
  assert.doesNotMatch(r2Out.injectedText, /共同旅费|金\s*\d+\s*银|silver/, '进入 r2 场域后动态台账与速查契约须自动隐去北境金银币字段');
  console.log('4/5 跨场域台账字段隔离（r2 隐去北境旅费）、minDepth:6 远期变量块裁剪与清理区单次编辑级联重放通过');

  // 5. 结缘注释 + <UpdateVariable> 同楼共存破限（101+）与跨楼持续增长、换版同步撤回闭环
  const loveSess = _bootMvuTavernSession(card);
  loveSess.chats.mvu_chat.push({ name: '瑾岐橘', is_user: true, mes: '“妮丝，我也喜欢你，我们做恋人吧。”' });
  const confessionReply = [
    '妮丝耳根微热，轻轻握住你的手指抬眼望过来。',
    '妮丝：[害羞]“嗯……我答应做哥哥的恋人，以后也要一直并肩走下去。”',
    '\x3c!--结缘|妮丝|相恋|妮丝，我也喜欢你，我们做恋人吧|我答应做哥哥的恋人，以后也要一直并肩走下去--\x3e',
    '<UpdateVariable>',
    "_.add('bonds.c1', 15);",
    '</UpdateVariable>'
  ].join('\n');
  const normalSwipeReply = '妮丝：[害羞]“哥哥突然说什么胡话呀，快看路啦！”';

  loveSess.chats.mvu_chat.push({
    name: card.data.name,
    is_user: false,
    mes: confessionReply,
    swipes: [confessionReply, normalSwipeReply],
    swipe_id: 0,
    variables: []
  });
  loveSess.hostBus.emit('MESSAGE_RECEIVED', 2);

  const bondRow = OKH.parse.bondSource(loveSess.chats.mvu_chat[2]);
  assert.ok(bondRow && bondRow.fact && bondRow.fact.kind === '相恋', '回复末尾附带 <UpdateVariable> 时不得干扰结缘注释识别');
  assert.equal(loveSess.api.getEffectiveState().bondEvents.length, 1, '状态机须自动核验当楼结缘原文并记入 bondEvents');
  assert.equal(loveSess.api.getEffectiveState().bonds.c1, 101, '结缘成立同楼须突破 100 表层上限晋升至 101');

  // 下一楼继续日常增进感情：因 bondEvents 已在链上继承，_.add('bonds.c1', 2) 可平滑增长至 103
  loveSess.chats.mvu_chat.push({ name: '瑾岐橘', is_user: true, mes: '牵着她的手穿过雪林小道。' });
  const afterConfessReply = "妮丝并肩走在身侧。\n<UpdateVariable>_.add('bonds.c1', 2);</UpdateVariable>";
  loveSess.chats.mvu_chat.push({
    name: card.data.name,
    is_user: false,
    mes: afterConfessReply,
    swipes: [afterConfessReply],
    swipe_id: 0,
    variables: []
  });
  loveSess.hostBus.emit('MESSAGE_RECEIVED', 4);
  assert.equal(loveSess.api.getEffectiveState().bonds.c1, 103, '结缘成立后后续楼层的 <UpdateVariable> 好感增量须可在 101..200 区间持续累积');

  // 将上游第 2 楼换版至未答应的 swipe 1：下游破限资格与 >100 数值立即失效回退
  loveSess.chats.mvu_chat[2].swipe_id = 1;
  loveSess.chats.mvu_chat[2].mes = normalSwipeReply;
  loveSess.hostBus.emit('MESSAGE_SWIPED', 2);
  assert.equal(loveSess.api.getEffectiveState().bondEvents.length, 0, '换版撤回结缘楼后 bondEvents 必须同步归零');
  assert.ok(loveSess.api.getEffectiveState().bonds.c1 <= 100, '换版撤回结缘楼后好感不得残留 >100');

  loveSess.api.stop();
  sess.api.stop();
  console.log('5/5 结缘注释与 <UpdateVariable> 同楼共存破限、后续楼层 101+ 持续增长及换版撤回闭环通过');
}

if (require.main === module) {
  runMvuTests();
}

module.exports = { runMvuTests: runMvuTests };
