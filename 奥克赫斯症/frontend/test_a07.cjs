/**
 * @module      test_a07
 * @updated     2026-12-25 02:18
 * @status      active
 * @reason      覆盖 A07（V09 状态显示、末段才揭示的长回复防提前显示、回看零结算零增减、切版恢复、自由输入与作者/调试信息隔离）回归测试
 * @deps        png_card_codec
 * @provides    { runA07Tests }
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');

const { decodePngCard } = require('../tools/asset_pipeline/png_card_codec.cjs');

const ROOT = path.resolve(__dirname, '..');
const DELIVERED_PNG = path.join(ROOT, 'card', 'dist', '霜叶谷的初雪_融合界面测试卡.png');

function _loadUiNamespace(card) {
  const uiScript = card.data.extensions.tavern_helper.scripts[0].content;
  const trimmed = uiScript.replace(/\nOKH\.mount\(\);\n\}\)\(\);$/, '\nwindow.__OKH_MODS__ = OKH;\n})();');
  const sandbox = { window: {}, globalThis: {} };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(trimmed, sandbox);
  return sandbox.__OKH_MODS__;
}

function _buildLongEndRevealReply() {
  const filler = [];
  for (let i = 1; i <= 28; i++) {
    filler.push(
      '松杉枝头的细雪簌簌滑落（第 ' + i + ' 段）。山风掠过谷底空地，妮丝一边护着掌心的导魔回路，一边同你闲谈冬日采晶工坊的排单规矩与北境山路的防滑脚扣。'
    );
  }
  return [
    '> **🕰 起：霜月十二日 09:42:00 ｜ 霜叶谷·谷底松林空地 → 止：霜月十二日 10:18:00 ｜ 霜叶谷·谷底松林空地** <!--wave-clock:1|1|北境群山·霜叶谷|常态|常规-->',
    '<wave_weather>\n当前天气：小雪转阴，北风清冽\n明天天气：多云转晴\n后天天气：晴间多云\n大后天天气：阴有小雪\n</wave_weather>',
    '妮丝：[微笑]“哥哥再站稳一点，倒数马上就要走完啦。”',
    filler.join('\n\n'),
    '直到长谈将尽，树桩上方的冰晶片才终于迸出一团柔和白光。妮丝快步上前念出修正短咏唱，将两人在雪地并肩的画面稳稳封存进了晶片。',
    '妮丝：[得意]“成功啦！这道术式我定名为「阿格莉式自主留影术」，成片已经封存好啦！”',
    '<Memory><!--\n#主线摘要\n[霜月十二日,09:42-10:18]|内容:漫长寒暄后冰晶片在末段完成拍摄并成功封存成片，妮丝揭晓「阿格莉式自主留影术」命名并取出魔法学会回信。\n#角色档案\n[阿格莉·妮丝|妮娅|妮丝]|年龄：20|性别：女|身份：二阶正规法师|当前位置：霜叶谷·谷底松林空地|生理：略感寒冷|待办事项：〔1〕霜月十三日 10:00·寄出延时留影术实测记录（高）\n#物品追踪\n[霜叶谷延时留影晶片]|物品描述：高纯度冰晶片，末段已成功封存第一张并肩留影|物品位置：阿格莉·妮丝手中|持有者：阿格莉·妮丝|状态：已封存成片\n[魔法学会回信]|物品描述：夹在法术笔记里的米黄色回信|物品位置：皮挎包内|持有者：阿格莉·妮丝|状态：完好\n--></Memory>'
  ].join('\n\n');
}

function runA07Tests() {
  const card = decodePngCard(fs.readFileSync(DELIVERED_PNG));
  assert.match(card.data.character_version, /^(?:0\.(?:4\.0-a0[7-9]|5\.0-b0[1-9]|6\.0-c0[1-9]|7\.0-m0[1-9]|8\.0-v0[1-9])|1\.0\.0-v0[7-9]|1\.1\.0)$/);
  const OKH = _loadUiNamespace(card);
  const assets = OKH.assets.createAssetIndex(card.data.extensions.okh_ui.assets);

  const LONG_REPLY_A = _buildLongEndRevealReply();
  const SHORT_REPLY_B = '一阵山风猛地吹歪了树桩上的冰晶片，白光散乱闪过，导魔回路散架，这次试拍没拍成。';

  // 启动后台状态机模拟宿主（验证“写入已在 #2 楼完成，但前端按阅读揭示进度延迟展示，且回看零写盘”）
  const hostBus = new EventEmitter();
  let saveCalls = 0;
  const chat = [
    { name: card.data.name, is_user: false, mes: card.data.first_mes, swipes: [card.data.first_mes], swipe_id: 0, variables: [] },
    { name: '旅人', is_user: true, mes: '我往妮丝身边靠了半步，陪她等倒数。' },
    { name: card.data.name, is_user: false, mes: LONG_REPLY_A, swipes: [LONG_REPLY_A, SHORT_REPLY_B], swipe_id: 0, variables: [] }
  ];
  const fakeWin = {
    SillyTavern: {
      getContext: function () {
        return {
          characterId: 0,
          chatId: 'v09_display_chat',
          name1: '瑾岐橘',
          chat: chat,
          chatMetadata: {
            yuzukiMemory: {
              records: {
                item_tracking: [{ values: { 物品名称: '末段宿主全局表物品', 状态: '不应在半段提前出现' } }]
              }
            }
          },
          characters: [{ name: card.data.name, data: { extensions: card.data.extensions } }],
          eventSource: hostBus,
          event_types: {
            CHAT_CHANGED: 'CHAT_CHANGED',
            MESSAGE_RECEIVED: 'MESSAGE_RECEIVED',
            MESSAGE_SWIPED: 'MESSAGE_SWIPED',
            MESSAGE_EDITED: 'MESSAGE_EDITED',
            MESSAGE_DELETED: 'MESSAGE_DELETED'
          },
          saveChatConditional: function () { saveCalls++; }
        };
      }
    },
    TavernHelper: {
      getVariables: function (opt) {
        if (opt && opt.type === 'chat') {
          return JSON.parse(JSON.stringify((chat[2].variables && chat[2].variables[chat[2].swipe_id]) || {}));
        }
        const m = chat[opt.message_id];
        return JSON.parse(JSON.stringify((m.variables && m.variables[m.swipe_id ?? 0]) || {}));
      },
      replaceVariables: function (payload, opt) {
        const m = chat[opt.message_id];
        const sw = m.swipe_id ?? 0;
        if (!Array.isArray(m.variables)) m.variables = [];
        m.variables[sw] = JSON.parse(JSON.stringify(payload));
        saveCalls++;
      },
      eventOn: function () { return function () {}; }
    },
    addEventListener: function () {},
    CustomEvent: function (t, init) { this.type = t; this.detail = init && init.detail; },
    dispatchEvent: function () {}
  };
  fakeWin.parent = fakeWin;
  vm.runInNewContext(card.data.extensions.tavern_helper.scripts[1].content, {
    window: fakeWin, globalThis: fakeWin, Date: Date, TextDecoder: TextDecoder, Uint8Array: Uint8Array
  });
  const sm = fakeWin.__OKH_STATE__;
  hostBus.emit('MESSAGE_RECEIVED', 2);
  sm.applyPatch(2, { silverDelta: -60 }, { token: 'v09-crystal-fee' });
  assert.equal(sm.getEffectiveState().crystal.status, 'sealed', '后台在回复到达时已锚定第 2 楼成片状态');
  assert.equal(sm.getEffectiveState().silver, 1140);

  const floorSnaps = chat.map(function (m) {
    return OKH.parse.parseFloorSnapshot(m.mes, Boolean(m.is_user), assets.speakerCodeOf);
  });
  const sceneS01 = OKH.scene.getScene('s01');

  function projectAtCursor(readIdx, settledRevealedIdx) {
    const mvu = sm.getUiOverlay(settledRevealedIdx) || {};
    const effReadVarsIdx = Math.min(readIdx, settledRevealedIdx);
    const mvuRead = effReadVarsIdx === settledRevealedIdx ? mvu : (sm.getUiOverlay(effReadVarsIdx) || {});
    const g = Math.floor((mvu.silver ?? 1200) / 100);
    const s = Math.abs((mvu.silver ?? 1200) % 100);
    const moneyText = g + ' 金 ' + String(s).padStart(2, '0') + ' 银';
    return OKH.parse.aggregateTimelineState({
      floorSnaps: floorSnaps,
      sources: chat.map(OKH.parse.bondSource),
      readIdx: readIdx,
      revealedIdx: settledRevealedIdx,
      sceneObj: sceneS01,
      assets: assets,
      mvu: mvu,
      mvuRead: mvuRead,
      memTable: fakeWin.SillyTavern.getContext().chatMetadata.yuzukiMemory.records,
      moneyText: moneyText,
      playerName: '瑾岐橘',
      revealedChars: ['c1']
    });
  }

  // 1. V09 步骤一：先读长回复半段（readIdx = 2, settledRevealedIdx = 1）-> 未读末段结果绝不提前显示
  const halfRead = projectAtCursor(2, 1);
  assert.equal(halfRead.dateText, '霜月十二日', '长楼顶部已读到的日期头应正常显示');
  assert.equal(halfRead.subPlace, '霜叶谷·谷底松林空地', '长楼顶部已读到的地点头应正常显示');
  assert.equal(halfRead.items[0].state, '调试中', '只读半段时末段才封存的成片不得提前显示');
  assert.equal(halfRead.items[3].state, '12 金 00 银', '只读半段时未揭示的后台银币变动不得提前显示');
  assert.equal(halfRead.items.some(function (it) { return it.name === '魔法学会回信'; }), false, '末段 <Memory> 新物品不得在半段提前出现');
  assert.equal(halfRead.items.some(function (it) { return it.name === '末段宿主全局表物品'; }), false, '宿主全局记忆表不得在未读达末楼前提前合并');
  assert.equal(halfRead.charStates.c1.records.length, 1, '末段才揭晓的术式命名与成片手记不得在半段提前出现');
  assert.doesNotMatch(halfRead.activityText, /成功封存成片/, '楼末 <Memory> 全篇总结不得在半段提前暴露');
  console.log('1/4 V09 · 长回复先读半段：顶部时空正常跟随，末段成片/物品/手记/摘要零提前泄露通过');

  // 2. V09 步骤二 & 三：半段先回看 #0 楼 -> 仍未显；随后滚到底读完 -> 揭示唯一 1 张成片
  const savesBeforeBrowse = saveCalls;
  const rewindBeforeFinish = projectAtCursor(0, 1);
  assert.equal(rewindBeforeFinish.items[0].state, '调试中', '未读完长楼前回看 #0 楼仍不得显示成片');
  assert.equal(rewindBeforeFinish.charStates.c1.records.length, 1);

  const fullRead = projectAtCursor(2, 2);
  const crystalCardsAfterFinish = fullRead.items.filter(function (it) { return /留影晶片/.test(it.name); });
  assert.equal(crystalCardsAfterFinish.length, 1, '读完后随身行囊只能有唯一 1 枚留影晶片条目，不重复增殖');
  assert.equal(crystalCardsAfterFinish[0].state, '已封存留影');
  assert.equal(fullRead.items[3].state, '11 金 40 银');
  assert.equal(fullRead.items.some(function (it) { return it.name === '魔法学会回信'; }), true);
  assert.equal(fullRead.charStates.c1.records.length, 3, '读完末段后术式命名与留影成片手记正式进入私人记录');
  console.log('2/4 V09 · 半段回看未显 -> 滚到底读完正式揭示唯一 1 张成片与私人手记通过');

  // 3. V09 步骤四 & 五：读完后反复回看半段与 #0 楼（不增减影像、零写盘零结算），随后实际切版按 B 版恢复
  for (let r = 0; r < 12; r++) {
    const backToZero = projectAtCursor(0, 2);
    const backToHalf = projectAtCursor(2, 2);
    assert.equal(backToZero.dateText, '', '回看 #0 楼时现场日期回到开场基准');
    assert.equal(backToZero.items.filter(function (it) { return /留影晶片/.test(it.name); }).length, 1);
    assert.equal(backToZero.items[0].state, '已封存留影', '读完后回看 #0 楼已揭示成片保持 1 张不丢失');
    assert.equal(backToHalf.items.filter(function (it) { return /留影晶片/.test(it.name); }).length, 1);
    assert.equal(backToHalf.charStates.c1.records.length, 3, '反复回看私人记录条数恒定不重复累加');
  }
  assert.equal(saveCalls, savesBeforeBrowse, '反复回看旧楼层必须零写盘、零重复结算');

  // 实际切版至 B 版（未拍成版）
  chat[2].swipe_id = 1;
  chat[2].mes = SHORT_REPLY_B;
  hostBus.emit('MESSAGE_SWIPED', 2);
  floorSnaps[2] = OKH.parse.parseFloorSnapshot(chat[2].mes, false, assets.speakerCodeOf);
  const swipedToB = projectAtCursor(2, 2);
  assert.equal(swipedToB.items[0].state, '试拍未成', '切到未拍成 B 版后怀表立即按 B 版恢复为试拍未成');
  assert.equal(swipedToB.items[3].state, '12 金 00 银', '切到 B 版后旅费按 B 版恢复为 12 金 00 银');
  assert.equal(swipedToB.items.some(function (it) { return it.name === '魔法学会回信'; }), false);
  assert.equal(swipedToB.charStates.c1.records.length, 1, '切到 B 版后 A 版的成片手记同步撤回');

  // 再切回 A 版：按 A 版恢复唯一 1 张成片
  chat[2].swipe_id = 0;
  chat[2].mes = LONG_REPLY_A;
  hostBus.emit('MESSAGE_SWIPED', 2);
  floorSnaps[2] = OKH.parse.parseFloorSnapshot(chat[2].mes, false, assets.speakerCodeOf);
  const swipedBackA = projectAtCursor(2, 2);
  assert.equal(swipedBackA.items[0].state, '已封存留影');
  assert.equal(swipedBackA.items.filter(function (it) { return /留影晶片/.test(it.name); }).length, 1);
  console.log('3/4 V09 · 读完反复回看零写盘零增减 + 实际切版 B/A 按选中版即时恢复通过');

  // 4. OKH.host.readVars 在状态机尚未就绪窗口期的防越界读取 + 玩家可见输出零调试黑话扫描
  const hostOnlySandbox = {
    window: {
      SillyTavern: fakeWin.SillyTavern,
      TavernHelper: {
        getVariables: function (opt) {
          if (opt && opt.type === 'chat') {
            return { stat_data: { silver: 999, crystal: { status: 'sealed', at: 2, swipe: 0 } } };
          }
          if (opt && opt.type === 'message' && opt.message_id === 0) {
            return { stat_data: { silver: 1200, crystal: { status: 'pending', at: -1, swipe: 0 } } };
          }
          return {};
        }
      },
      setTimeout: setTimeout,
      clearTimeout: clearTimeout
    }
  };
  hostOnlySandbox.window.parent = hostOnlySandbox.window;
  hostOnlySandbox.window.document = {};
  const uiScriptNoMount = card.data.extensions.tavern_helper.scripts[0].content
    .replace(/\nOKH\.mount\(\);\n\}\)\(\);$/, '\nwindow.__H__ = OKH.host.createHost();\n})();');
  vm.runInNewContext(uiScriptNoMount, { window: hostOnlySandbox.window, globalThis: hostOnlySandbox.window });
  const earlyReadAt0 = hostOnlySandbox.window.__H__.readVars(0);
  assert.equal(earlyReadAt0.silver, 1200, '状态机未就绪时 readVars(0) 不得越界读取尾楼 chat 变量');
  assert.equal(earlyReadAt0.crystal.status, 'pending');

  const serializedVisible = JSON.stringify(fullRead);
  assert.doesNotMatch(
    serializedVisible,
    /_okh_meta|chainDigest|parentDigest|g0207_doc|SNOW_TEST_873|WARD_TEST_298|ERR_[A-Z_]+/,
    '聚合给前端展示的状态树严禁暴露任何调试字段、探针标记或内部错误码'
  );
  sm.stop();
  console.log('4/4 V09 · 未就绪窗口防越界读取与可见状态树零调试字段隔离核验通过');
}

if (require.main === module) {
  runA07Tests();
}

module.exports = { runA07Tests: runA07Tests };