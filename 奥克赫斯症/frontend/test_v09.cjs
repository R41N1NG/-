/**
 * @module      test_v09
 * @updated     2026-12-25 19:45
 * @status      active
 * @reason      全面回归验收 v0.9（1.0.0-v09 正式总装）：D70 首启费用确认、正文让路、8 轮与 10 分钟频控防刷费、单批合写 <=3 页、换版切聊迟到作废、失败保素材、关预写仍可单页补写、三大模型思维链与包裹预设防污染、作者台增强、TT 酒馆真机修复及全卡版本/零剧透/禁词/体积门禁
 * @deps        build_ui_card, build_author_test_card, png_card_codec
 * @provides    { runV09Tests }
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');

const { OUT, CARD_BASENAME, LITE_CARD_BASENAME, regexScripts } = require('./build_ui_card.cjs');
const { AUTHOR_CARD_BASENAME } = require('./build_author_test_card.cjs');
const { decodePngCard } = require('../tools/asset_pipeline/png_card_codec.cjs');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(__dirname, 'src');
const DIST = path.join(ROOT, 'card', 'dist');

const SPOILER_RE = /奥克赫斯症|西幻|现代|两界通用|双界|另一世界|医院|病房|管床|守夜|昏迷|衰退|病程|退稿|退了稿|换界|切幕/;
const MODERN_CURRENCY_RE = /人民币|生活费|¥/;
const BANNED_RE = /极其|极度|彻底|臣服|献祭|近乎于|近乎|绝对|尽数|不可或缺|顺从|终极|神坛/;
const HTML_ESCAPE_RE = /<\/(?:script|style)|<script|<!--|-->/i;
const EXPECTED_A01_SHA256 = '9ccac8bf1409447788b8c8828a19c0801ca8e079008cce4860d1d794f5dddc55';
const EXPECTED_A011_SHA256 = '14895157f9151936b69e421e778fa99f032c3cf34f1266faba9007dee56816e4';

const UI_MODULES = [
  'okh_ui_shot.js',
  'okh_ui_scene.js',
  'okh_ui_parse.js',
  'okh_ui_assets.js',
  'okh_ui_host.js',
  'okh_ui_diary_runner.js',
  'okh_ui_stage.js',
  'okh_ui_extras.js',
  'okh_ui_watch.js',
  'okh_ui_zero.js',
  'okh_ui_mount.js'
];

function _sha256(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }

function _stRegexFromString(input) {
  const m = input.match(/(\/?)(.+)\1([a-z]*)/i);
  return new RegExp(m[2], m[3]);
}

function _loadStateEngine() {
  const stateScript = fs.readFileSync(path.join(OUT, 'okh_state_script.js'), 'utf8');
  return stateScript;
}

function _buildStateAndRunnerEnv(opts) {
  const o = opts || {};
  let nowMs = o.startTime || 1766640000000;
  let activeChatId = 'v09_diary_chat_A';
  let generatingFlag = false;
  const chat = [
    { name: '霜叶谷的初雪', is_user: false, mes: '妮丝：[微笑]“哥哥，往左边一点。”', swipes: ['妮丝：[微笑]“哥哥，往左边一点。”'], swipe_id: 0, variables: [] },
    { name: '哥哥', is_user: true, mes: '好，我站稳了。' },
    { name: '霜叶谷的初雪', is_user: false, mes: '妮丝：[开心]“成功拍下第一张啦！”', swipes: ['妮丝：[开心]“成功拍下第一张啦！”', '妮丝：[困惑]“风吹歪了晶片。”'], swipe_id: 0, variables: [] }
  ];
  const lsMap = {};
  const bus = {};
  const pendingTimers = [];
  const cardJson = JSON.parse(fs.readFileSync(path.join(OUT, CARD_BASENAME + '.json'), 'utf8'));
  const fakeWin = {
    localStorage: {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(lsMap, k) ? lsMap[k] : null; },
      setItem: function (k, v) { lsMap[k] = String(v); },
      removeItem: function (k) { delete lsMap[k]; }
    },
    setTimeout: function (fn, ms) { const id = pendingTimers.length + 1; pendingTimers.push({ id: id, fn: fn, ms: ms, active: true }); return id; },
    clearTimeout: function (id) { const hit = pendingTimers.find(function (t) { return t.id === id; }); if (hit) hit.active = false; },
    addEventListener: function () {},
    removeEventListener: function () {},
    dispatchEvent: function () {},
    CustomEvent: function (t, init) { this.type = t; this.detail = init && init.detail; },
    SillyTavern: {
      getContext: function () {
        return {
          characterId: 0,
          chatId: activeChatId,
          name1: '哥哥',
          isStreaming: generatingFlag,
          chat: chat,
          chatMetadata: {},
          characters: [{ name: cardJson.data.name, data: { extensions: cardJson.data.extensions } }],
          eventSource: {
            on: function (k, fn) { (bus[k] = bus[k] || []).push(fn); },
            removeListener: function (k, fn) { bus[k] = (bus[k] || []).filter(function (f) { return f !== fn; }); }
          },
          eventTypes: {
            CHAT_CHANGED: 'CHAT_CHANGED', MESSAGE_SENT: 'MESSAGE_SENT',
            GENERATION_STARTED: 'GENERATION_STARTED', GENERATION_ENDED: 'GENERATION_ENDED',
            GENERATION_STOPPED: 'GENERATION_STOPPED', MESSAGE_RECEIVED: 'MESSAGE_RECEIVED',
            MESSAGE_SWIPED: 'MESSAGE_SWIPED', MESSAGE_EDITED: 'MESSAGE_EDITED', MESSAGE_DELETED: 'MESSAGE_DELETED'
          },
          setExtensionPrompt: function () {}
        };
      }
    },
    TavernHelper: o.tavernHelper || null
  };
  fakeWin.window = fakeWin;
  fakeWin.parent = fakeWin;

  // 挂载真实状态机（含 sm_diary）
  vm.runInNewContext(_loadStateEngine(), {
    window: fakeWin, globalThis: fakeWin, Date: Date, TextDecoder: TextDecoder, Uint8Array: Uint8Array
  });
  const sm = fakeWin.__OKH_STATE__;
  sm.ensureInitialized();

  // 挂载前端 okh_ui_parse + okh_ui_host + okh_ui_diary_runner
  const uiBox = {
    window: fakeWin, document: {}, OKH: {},
    Object: Object, Array: Array, String: String, Number: Number, Boolean: Boolean,
    RegExp: RegExp, Math: Math, Set: Set, Map: Map, Promise: Promise, JSON: JSON, Date: Date
  };
  vm.createContext(uiBox);
  for (const mod of ['okh_ui_parse.js', 'okh_ui_host.js', 'okh_ui_diary_runner.js']) {
    vm.runInContext(fs.readFileSync(path.join(SRC, mod), 'utf8'), uiBox, { filename: mod });
  }
  const host = uiBox.OKH.host.createHost();
  let curRealm = 'r1';
  let revealed = ['c1'];
  const runner = uiBox.OKH.diaryRunner.createDiaryRunner({
    host: host,
    getRealm: function () { return curRealm; },
    getRevealedChars: function () { return revealed; },
    nowFn: function () { return nowMs; },
    deferDelayMs: 10
  });

  function pushTurns(n) {
    for (let i = 0; i < n; i++) {
      const idx = chat.length;
      chat.push({ name: '哥哥', is_user: true, mes: '第 ' + idx + ' 楼继续前行。' });
      const aiText = '妮丝：[微笑]“第 ' + (idx + 1) + ' 楼雪停了。”';
      chat.push({ name: '霜叶谷的初雪', is_user: false, mes: aiText, swipes: [aiText], swipe_id: 0, variables: [] });
    }
  }
  function flushTimers() {
    const copy = pendingTimers.splice(0, pendingTimers.length);
    for (const t of copy) if (t.active) t.fn();
  }

  return {
    fakeWin: fakeWin, sm: sm, host: host, runner: runner, OKH: uiBox.OKH, chat: chat,
    setNow: function (ms) { nowMs = ms; },
    advanceMs: function (delta) { nowMs += delta; },
    setGenerating: function (flag) { generatingFlag = flag; },
    setChatId: function (cid) { activeChatId = cid; },
    setRealm: function (r) { curRealm = r; },
    setRevealed: function (arr) { revealed = arr.slice(); },
    pushTurns: pushTurns,
    flushTimers: flushTimers
  };
}

async function _testGroup1ConsentAndYield() {
  const env = _buildStateAndRunnerEnv();
  const { sm, runner } = env;
  let calls = 0;
  runner.setGenerator(async function (prompt, meta) {
    calls++;
    const blocks = meta.pageIds.map(function (pid) {
      return '===PAGE:' + pid + '===\n标题：霜叶谷手记\n今天在松林空地顺利稳住了导魔纹路。\n===END===';
    });
    return blocks.join('\n');
  });

  // 录入 1 条待写素材
  const r1 = sm.runDiaryAction(2, 'record_material', { owner: 'c1', realm: 'r1', dayKey: '霜月十二日', dayOrder: 1, text: '霜叶谷试拍导魔回路稳住了倒数三秒。' });
  assert.equal(r1.ok, true);

  // 1A. D70 首启未确认前严禁发起自动预写调用
  assert.equal(runner.getStatus().costConsentAck, false);
  const blockedNoConsent = await runner.runAutoBatch();
  assert.equal(blockedNoConsent.ok, false);
  assert.equal(blockedNoConsent.reason, 'consent_required');
  assert.equal(blockedNoConsent.needsConsent, true);
  assert.equal(calls, 0, 'D70 未确认费用说明前不得发起任何副模型请求');

  // 关闭后再次尝试开启，未确认时返回 needsConsent 而非直接开启
  runner.setAutoPrewrite(false);
  const tryEnable = runner.setAutoPrewrite(true);
  assert.equal(tryEnable.ok, false);
  assert.equal(tryEnable.needsConsent, true);

  // 明确确认费用说明后启用
  const ack = runner.confirmConsentAndEnable();
  assert.equal(ack.ok, true);
  assert.equal(runner.getStatus().costConsentAck, true);
  assert.equal(runner.getStatus().effectiveAutoEnabled, true);

  // 1B. 正文优先让路：主模型正在生成时自动推迟，不发起请求
  runner.onGenerationStarted();
  const yieldedBatch = await runner.runAutoBatch();
  assert.equal(yieldedBatch.deferred, true);
  assert.equal(yieldedBatch.reason, 'deferred_busy');
  assert.equal(calls, 0, '主对话生成期间自动预写须让路');

  const yieldedSingle = await runner.backfillSinglePage({ pageId: r1.meta.queuedPageId, owner: 'c1' });
  assert.equal(yieldedSingle.deferred, true);
  assert.equal(calls, 0, '主对话生成期间按需单页补写亦须让路');

  // 正文结束后自动唤醒挂起队列并落盘
  runner.onGenerationEnded();
  env.flushTimers();
  await new Promise(function (resolve) { setTimeout(resolve, 25); });
  assert.equal(calls, 1, '正文结束后挂起的自动预写队列应恢复执行');
  const snapAfter = sm.getDiarySnapshot(2);
  assert.equal(snapAfter.pages.length, 1);
  assert.equal(snapAfter.pages[0].source, 'batch_c');
  runner.stop();
  console.log('1/9 D70 首启费用确认拦截、确认后启用与正文优先让路恢复队列核验通过');
}

async function _testGroup2BatchCapCooldownAndStaleBranch() {
  const env = _buildStateAndRunnerEnv();
  const { sm, runner, chat } = env;
  const capturedPrompts = [];
  let calls = 0;

  runner.confirmConsentAndEnable();

  // 录入 5 天共 5 页素材（含第 1 天固定锚点与第 20 天后发事实，以及未揭示角色 c2）
  const q1 = sm.runDiaryAction(2, 'record_material', { owner: 'c1', realm: 'r1', dayKey: '霜月一日', dayOrder: 1, text: '第一天在雪地捡到一枚透明冰晶。' });
  sm.runDiaryAction(2, 'lock_prose_anchor', { owner: 'c1', realm: 'r1', pageId: q1.meta.queuedPageId, dayKey: '霜月一日', dayOrder: 1, anchorText: '那块冰晶在阳光下微微发亮。' });
  sm.runDiaryAction(2, 'record_material', { owner: 'c1', realm: 'r1', dayKey: '霜月二日', dayOrder: 2, text: '第二天在旅店壁炉旁画了一张算式草图。' });
  sm.runDiaryAction(2, 'record_material', { owner: 'c1', realm: 'r1', dayKey: '霜月三日', dayOrder: 3, text: '第三天买了两个热苹果派。' });
  sm.runDiaryAction(2, 'record_material', { owner: 'c1', realm: 'r1', dayKey: '霜月四日', dayOrder: 4, text: '第四天路过青石主街工坊。' });
  sm.runDiaryAction(2, 'record_material', { owner: 'c1', realm: 'r1', dayKey: '霜月二十日', dayOrder: 20, text: '第二十天远行的未来秘密素材。' });
  sm.runDiaryAction(2, 'record_material', { owner: 'c2', realm: 'r1', dayKey: '霜月一日', dayOrder: 1, text: '未揭示同伴伊丝娜的私密备忘。' });

  runner.setGenerator(async function (prompt, meta) {
    calls++;
    capturedPrompts.push({ prompt: prompt, meta: meta });
    // 验证只喂当时材料：单批严禁超过 3 页，首批仅含第 1/2/3 天，严禁混入未揭示角色 c2
    assert.ok(meta.pageIds.length <= 3, '单批合写严禁超过 3 页');
    if (calls === 1) {
      assert.equal(meta.pageIds.length, 3, '5 页积压时首批应恰好合写 3 页');
      assert.equal(prompt.includes('第二十天远行的未来秘密素材'), false, '单批简报严禁混入未来日期素材');
      assert.ok(prompt.includes('那块冰晶在阳光下微微发亮。'), '须原样下发正文已固定锚点句');
    } else if (calls === 2) {
      assert.equal(meta.pageIds.length, 2, '第 2 批应恰好合写剩余 2 页');
    }
    assert.equal(prompt.includes('未揭示同伴伊丝娜的私密备忘'), false, '单批简报严禁混入未揭示同伴素材');
    return meta.pageIds.map(function (pid, idx) {
      const anchor = (calls === 1 && idx === 0) ? '那块冰晶在阳光下微微发亮。' : '';
      return '===PAGE:' + pid + '===\n标题：第' + (idx + 1) + '日随笔\n' + anchor + '今天顺手记下当日的点滴。\n===END===';
    }).join('\n');
  });

  // 2A. 5 页积压 -> 单次 1 次副模型调用合写恰好 3 页
  const batch1 = await runner.runAutoBatch();
  assert.equal(batch1.ok, true);
  assert.equal(batch1.committedCount, 3);
  assert.equal(calls, 1, '3 页应合并为 1 次副模型调用');

  // 2B. 硬性冷却防刷费验证：仅过 11 分钟但未满 8 轮 -> 拦截
  env.advanceMs(11 * 60 * 1000);
  env.pushTurns(3);
  const cdTurns = await runner.runAutoBatch();
  assert.equal(cdTurns.ok, false);
  assert.equal(cdTurns.reason, 'cooldown_turns');
  assert.equal(cdTurns.remainingTurns, 5);
  assert.equal(calls, 1);

  // 补齐到 8 轮但重置时间模拟刚过 4 分钟 -> 时间冷却拦截
  env.pushTurns(6);
  env.setNow(env.runner.getStatus().lastBatchAt + 4 * 60 * 1000);
  const cdTime = await runner.runAutoBatch();
  assert.equal(cdTime.ok, false);
  assert.equal(cdTime.reason, 'cooldown_time');
  assert.ok(cdTime.remainingMs > 0);
  assert.equal(calls, 1);

  // 同时满足 >= 8 轮 且 >= 10 分钟 -> 放行第 2 批（剩余 2 页，1 次调用完成）
  env.advanceMs(7 * 60 * 1000);
  const latestId = chat.length - 1;
  // 先在新尾楼确认状态延续后再合批
  sm.ensureInitialized();
  const batch2 = await runner.runAutoBatch();
  assert.equal(batch2.ok, true);
  assert.equal(batch2.committedCount, 2);
  assert.equal(calls, 2);
  assert.equal(sm.getDiarySnapshot(latestId).pages.length, 5);

  // 2C. 换版与切聊迟到回执作废验证
  runner.resetCooldown();
  const qLate = sm.runDiaryAction(latestId, 'record_material', { owner: 'c1', realm: 'r1', dayKey: '霜月廿一日', dayOrder: 21, text: '换版前积累的素材。' });
  let releaseSwipeGen;
  runner.setGenerator(function (prompt, meta) {
    return new Promise(function (resolve) {
      releaseSwipeGen = function () {
        resolve('===PAGE:' + meta.pageIds[0] + '===\n标题：迟到草稿\n这条迟到回执不应落盘到新分支。\n===END===');
      };
    });
  });
  const lateSwipePromise = runner.backfillSinglePage({ pageId: qLate.meta.queuedPageId, owner: 'c1' });
  // 模拟生成等待期间用户 Swipe 换版
  chat[latestId].swipes.push('妮丝：[平静]“这是换版后的另一条分支。”');
  chat[latestId].swipe_id = 1;
  chat[latestId].mes = chat[latestId].swipes[1];
  runner.onBranchInvalidated();
  releaseSwipeGen();
  const swipeRes = await lateSwipePromise;
  assert.equal(swipeRes.ok, false);
  assert.equal(swipeRes.status, 'discarded_stale_branch');
  assert.equal(swipeRes.committedCount, 0);
  assert.equal(sm.getDiarySnapshot(latestId).pages.some(function (p) { return p.pageId === qLate.meta.queuedPageId; }), false, '换版后迟到回执严禁落盘污染新分支');

  // 模拟生成等待期间切聊（CHAT_CHANGED）
  const qChat = sm.runDiaryAction(latestId, 'record_material', { owner: 'c1', realm: 'r1', dayKey: '霜月廿二日', dayOrder: 22, text: '切聊前素材。' });
  let releaseChatGen;
  runner.setGenerator(function (prompt, meta) {
    return new Promise(function (resolve) {
      releaseChatGen = function () {
        resolve('===PAGE:' + meta.pageIds[0] + '===\n标题：旧聊迟到\n切聊后绝不写入新聊天。\n===END===');
      };
    });
  });
  const lateChatPromise = runner.backfillSinglePage({ pageId: qChat.meta.queuedPageId, owner: 'c1' });
  env.setChatId('v09_diary_chat_B');
  runner.onBranchInvalidated();
  releaseChatGen();
  const chatRes = await lateChatPromise;
  assert.equal(chatRes.ok, false);
  assert.equal(chatRes.status, 'discarded_stale_branch');
  assert.equal(chatRes.committedCount, 0);

  // 模拟生成等待期间有新助手楼到达（防止回执错落旧楼成为孤儿页）
  const envAdvance = _buildStateAndRunnerEnv();
  const qAdv = envAdvance.sm.runDiaryAction(2, 'record_material', { owner: 'c1', realm: 'r1', dayKey: '霜月廿三日', dayOrder: 23, text: '推进新楼前派发的素材。' });
  let releaseAdvGen;
  envAdvance.runner.setGenerator(function (prompt, meta) {
    return new Promise(function (resolve) {
      releaseAdvGen = function () {
        resolve('===PAGE:' + meta.pageIds[0] + '===\n标题：旧楼孤儿稿\n不应错落到已被超越的旧楼。\n===END===');
      };
    });
  });
  const advPromise = envAdvance.runner.backfillSinglePage({ pageId: qAdv.meta.queuedPageId, owner: 'c1' });
  envAdvance.pushTurns(1);
  envAdvance.sm.applyPatch(4, { locationText: '谷口驿镇·青石主街' });
  releaseAdvGen();
  const advRes = await advPromise;
  assert.equal(advRes.ok, false);
  assert.equal(advRes.status, 'discarded_stale_branch');
  assert.equal(advRes.committedCount, 0);
  assert.equal(envAdvance.sm.getDiarySnapshot(2).pages.length, 0, '新楼到达后旧楼迟到回执严禁错落旧楼产生孤儿页');
  assert.equal(envAdvance.sm.getDiarySnapshot(4).pages.length, 0);
  assert.equal(envAdvance.sm.getDiarySnapshot(4).materials.length, 1, '拦截孤儿页后原素材须完整保留在新楼');
  envAdvance.runner.stop();

  // 防御纵深：即便直接向 buildDiaryPrompt 误传未来日期/跨场域/跨角色素材，亦须被过滤
  const leakedPrompt = env.OKH.diaryRunner.buildDiaryPrompt([{
    pageId: 'pg_guard', realm: 'r1', owner: 'c1', carrierName: '法术手记与演算夹页', dayKey: '霜月一日', cutoffDayOrder: 1,
    materials: [
      { text: '当日合法素材', realm: 'r1', owner: 'c1', dayOrder: 1 },
      { text: '不应泄露的未来素材', realm: 'r1', owner: 'c1', dayOrder: 9 },
      { text: '不应泄露的跨场域素材', realm: 'r2', owner: 'c1', dayOrder: 1 },
      { text: '不应泄露的其他角色素材', realm: 'r1', owner: 'c2', dayOrder: 1 }
    ]
  }]);
  assert.ok(leakedPrompt.includes('当日合法素材'));
  assert.equal(leakedPrompt.includes('不应泄露的'), false, 'buildDiaryPrompt 须纵深拦截未来/跨场域/跨角色素材');

  // 切到较短新聊时：10 分钟全局时间频控仍生效防切聊刷费，过 10 分钟后轮次计数按新聊清零不锁死
  env.setChatId('v09_diary_chat_C');
  const shortChatCd = runner.getStatus();
  assert.equal(shortChatCd.turnsRemaining, 0, '切入新聊后旧聊轮次计数不得锁死新聊');

  runner.stop();
  console.log('2/9 单批 <=3 页与只喂当时材料、8 轮/10 分钟硬频控防刷费及换版/切聊迟到作废核验通过');
}

async function _testGroup3FailurePreserveAndOffDemand() {
  // 3A. 宿主无静默副模型接口 -> 优雅降级并完整保留原素材
  const envNoApi = _buildStateAndRunnerEnv({ tavernHelper: {} });
  const rNoApi = envNoApi.sm.runDiaryAction(2, 'record_material', { owner: 'c1', realm: 'r1', dayKey: '霜月十三日', dayOrder: 13, text: '无接口时须保留的珍贵素材。' });
  const failNoApi = await envNoApi.runner.backfillSinglePage({ pageId: rNoApi.meta.queuedPageId, owner: 'c1' });
  assert.equal(failNoApi.ok, false);
  assert.equal(failNoApi.status, 'generator_unavailable');
  assert.equal(failNoApi.preservedMaterials, true);
  assert.equal(envNoApi.sm.getDiarySnapshot(2).materials.length, 1);
  assert.equal(envNoApi.sm.getDiarySnapshot(2).queue[0].status, 'queued');
  envNoApi.runner.stop();

  // 3B. 副模型抛错 -> 完整保留原素材；关闭自动预写 -> 仍支持单页按需补写（含 generateQuietPrompt & generateRaw）且重复翻阅 0 调用
  let quietCalls = 0;
  let rawCalls = 0;
  const envQuiet = _buildStateAndRunnerEnv({
    tavernHelper: {
      generateQuietPrompt: async function (args) {
        quietCalls++;
        assert.ok(args && args.quiet_prompt);
        const m = /pageId=([^\s｜]+)/.exec(args.quiet_prompt);
        return '<think>草稿思考不应写入最终日记正文</think>\n===PAGE:' + m[1] + '===\n标题：炉火边随记\n今晚围着炉火核对了留影算式。\n===END===';
      }
    }
  });
  const qA = envQuiet.sm.runDiaryAction(2, 'record_material', { owner: 'c1', realm: 'r1', dayKey: '霜月十四日', dayOrder: 14, text: '围着炉火核对留影算式。' });

  // 先模拟一次网络抛错，验证素材完整保留
  const errRes = await envQuiet.runner.backfillSinglePage({ pageId: qA.meta.queuedPageId, owner: 'c1' }, {
    generateFn: async function () { throw new Error('模拟网络超时'); }
  });
  assert.equal(errRes.ok, false);
  assert.equal(errRes.status, 'failed');
  assert.equal(errRes.preservedMaterials, true);
  assert.equal(envQuiet.sm.getDiarySnapshot(2).materials.length, 1);
  assert.equal(envQuiet.sm.getDiarySnapshot(2).queue[0].status, 'queued');

  // 关闭自动预写，验证 auto batch 被拒、已有素材完好、主动单页补写经 generateQuietPrompt 成功
  envQuiet.runner.setAutoPrewrite(false);
  const autoOff = await envQuiet.runner.runAutoBatch();
  assert.equal(autoOff.reason, 'auto_prewrite_disabled');
  assert.equal(quietCalls, 0);

  const singleOk = await envQuiet.runner.backfillSinglePage({ pageId: qA.meta.queuedPageId, owner: 'c1' });
  assert.equal(singleOk.ok, true);
  assert.equal(singleOk.committedCount, 1);
  assert.equal(quietCalls, 1);
  const savedPage = envQuiet.sm.getDiarySnapshot(2).pages[0];
  assert.equal(savedPage.source, 'on_demand_b');
  assert.equal(savedPage.readByUser, true);
  assert.equal(savedPage.body.includes('草稿思考'), false, '副模型输出中的 <think> 思考块须被剥离');

  // 重复翻阅已写页 -> 直接读缓存，0 次额外调用
  const reread = await envQuiet.runner.backfillSinglePage({ pageId: qA.meta.queuedPageId, owner: 'c1' });
  assert.equal(reread.ok, true);
  assert.equal(reread.cached, true);
  assert.equal(reread.modelCalls, 0);
  assert.equal(quietCalls, 1);
  envQuiet.runner.stop();

  // 3C. 仅暴露 TavernHelper.generateRaw 时的降级适配
  const envRaw = _buildStateAndRunnerEnv({
    tavernHelper: {
      generateRaw: async function (args) {
        rawCalls++;
        assert.ok(args && args.user_input && args.should_stream === false);
        return '标题：早集见闻\n清晨在青石街买了热果饮。';
      }
    }
  });
  const qB = envRaw.sm.runDiaryAction(2, 'record_material', { owner: 'c1', realm: 'r1', dayKey: '霜月十五日', dayOrder: 15, text: '青石街买了热果饮。' });
  const rawOk = await envRaw.runner.backfillSinglePage({ pageId: qB.meta.queuedPageId, owner: 'c1' });
  assert.equal(rawOk.ok, true);
  assert.equal(rawCalls, 1);
  assert.equal(envRaw.sm.getDiarySnapshot(2).pages[0].title, '早集见闻');
  envRaw.runner.stop();
  // 3D. 副模型返回 ```json 与无语言标签 ``` 围栏包裹回执须正确解包解析（同时仍剥离思考块与 thinking 围栏）
  const envFenced = _buildStateAndRunnerEnv();
  const parsedJsonFence = envFenced.OKH.diaryRunner.parseDiaryOutput(
    '<think>草稿思考</think>\n```thinking\n围栏思考\n```\n```json\n{"pageId":"pg_f1","title":"围栏JSON页","body":"今天雪晴了，顺手记下实验参数。"}\n```',
    [{ pageId: 'pg_f1', dayKey: '霜月十六日' }]
  );
  assert.equal(parsedJsonFence.pg_f1 && parsedJsonFence.pg_f1.title, '围栏JSON页');
  assert.equal(parsedJsonFence.pg_f1.body, '今天雪晴了，顺手记下实验参数。');
  const parsedPlainFence = envFenced.OKH.diaryRunner.parseDiaryOutput(
    '```\n===PAGE:pg_f2===\n标题：无标签围栏页\n无标签代码围栏里的正式记录也应保留。\n===END===\n```',
    [{ pageId: 'pg_f2', dayKey: '霜月十七日' }]
  );
  assert.equal(parsedPlainFence.pg_f2 && parsedPlainFence.pg_f2.title, '无标签围栏页');
  assert.equal(parsedPlainFence.pg_f2.body, '无标签代码围栏里的正式记录也应保留。');
  envFenced.runner.stop();

  console.log('3/9 失败与无接口保素材降级、关预写仍可单页按需补写、重读零调用及 generateQuietPrompt/generateRaw 双接口核验通过');
}

function _testGroup4MultiModelAndPresetCompat() {
  const card = JSON.parse(fs.readFileSync(path.join(OUT, CARD_BASENAME + '.json'), 'utf8'));
  const sandbox = {
    OKH: {}, Object: Object, Array: Array, String: String, Number: Number, Boolean: Boolean,
    RegExp: RegExp, Math: Math, Set: Set, Map: Map, encodeURIComponent: encodeURIComponent
  };
  vm.createContext(sandbox);
  for (const mod of ['okh_ui_shot.js', 'okh_ui_scene.js', 'okh_ui_parse.js', 'okh_ui_assets.js']) {
    vm.runInContext(fs.readFileSync(path.join(SRC, mod), 'utf8'), sandbox, { filename: mod });
  }
  const OKH = sandbox.OKH;
  const assets = OKH.assets.createAssetIndex(card.data.extensions.okh_ui.assets);

  // 4A. Claude: <thinking> + <antThinking> 中埋藏假台词、假地名、假时间、假金额/好感 <Memory> + <content> + 粗体对白
  const claudeMsg = [
    '<thinking>',
    '🕰 起：霜月三十日 23:55 ｜ 家中·壁炉旁 → 止：霜月三十日 23:59 ｜ 石木旅店·二楼客房',
    '走进家中壁炉旁。怀表：指针卡停',
    '伊丝娜：[坏笑]“思考块里的伊丝娜假台词！”',
    '<wave_weather>\n当前天气：特大暴雪\n明天天气：冰雹\n</wave_weather>',
    '<Memory><!--\n#角色状态\n[阿格莉·妮丝]|好感度:99\n#物品追踪\n[共同旅行钱袋]|状态:99 金 00 银\n--></Memory>',
    '</thinking>',
    '<antThinking>奥罗拉：[微笑]“内部思考草稿也不应出现”</antThinking>',
    '<content>',
    '🕰 起：霜月十二日 09:40 ｜ 霜叶谷·谷底松林空地 → 止：霜月十二日 10:15 ｜ 霜叶谷·谷底松林空地',
    '<wave_weather>\n当前天气：初雪微风\n明天天气：晴冷\n</wave_weather>',
    '**妮丝**：[微笑] **“哥哥，这边雪松下光线正好！”**',
    '<Memory><!--\n#角色状态\n[阿格莉·妮丝]|好感度:87\n--></Memory>',
    '</content>'
  ].join('\n');
  const snapClaude = OKH.parse.parseFloorSnapshot(claudeMsg, false, assets.speakerCodeOf);
  assert.equal(snapClaude.dateText, '霜月十二日', 'Claude <thinking> 中的假日期不得污染');
  assert.equal(snapClaude.subPlace, '霜叶谷·谷底松林空地', 'Claude <thinking> 中的假地名不得污染');
  assert.equal(snapClaude.weather && snapClaude.weather.now, '初雪微风', 'Claude <thinking> 中的假天气不得污染');
  assert.equal(snapClaude.watchState, '', 'Claude <thinking> 中的假怀表状态不得污染');
  assert.equal(snapClaude.memory.bonds.c1, 87, 'Claude <thinking> 中的假好感 99 不得覆盖真实 87');
  assert.equal(snapClaude.memory.items.length, 0, 'Claude <thinking> 中的假钱袋金额不得污染物品追踪');
  assert.equal(OKH.scene.detectSingleText(claudeMsg), 's01', 'Claude <thinking> 中的家中/客房不得劫持场景');
  assert.equal(OKH.scene.extractClockFromText(claudeMsg), '10:15', 'Claude <thinking> 中的 23:59 不得劫持怀表钟点');
  assert.deepEqual(Array.from(OKH.parse.extractDialogueSpeakers(claudeMsg, assets.speakerCodeOf)), ['c1'], 'Claude 思考块内的伊丝娜/奥罗拉不得污染出场角色');

  // 4B. DeepSeek: 超长 <think> + 代码围栏草稿 + 无空格英文冒号对白 + 流式未闭合 <think>
  const longThink = '<think>\n' + '规划推进与节奏核对。'.repeat(80) + '\n古兰：[平静]“思考里的古兰”\n22:45 推开客房木门走进客房。\n</think>\n';
  const deepseekMsg = longThink + [
    '```thinking',
    '伊丝娜:“围栏思考里的假对白”',
    '```',
    '🕰 霜月十三日 08:05 → 08:20 ｜ 谷口驿镇·青石主街 ｜ 晴冷',
    '妮丝:[得意]“无空格冒号也能正常识别！”',
    '妮丝:“纯无空格英文冒号台词。”'
  ].join('\n');
  const snapDs = OKH.parse.parseFloorSnapshot(deepseekMsg, false, assets.speakerCodeOf);
  assert.equal(snapDs.dateText, '霜月十三日', '超长 <think> 后的状态头须正常提取不被截断');
  assert.equal(OKH.scene.detectSingleText(deepseekMsg), 's04');
  assert.equal(OKH.scene.extractClockFromText(deepseekMsg), '08:20');
  assert.deepEqual(Array.from(OKH.parse.extractDialogueSpeakers(deepseekMsg, assets.speakerCodeOf)), ['c1']);

  // 流式未闭合 <think> 与无语言标签代码围栏均不得污染场景与钟点
  const streamingThink = '<think>\n正在思考：走进石木旅店二楼客房 23:30\n伊丝娜：[坏笑]“还没闭合的思考”';
  assert.equal(OKH.scene.detectSingleText(streamingThink), null);
  assert.equal(OKH.scene.extractClockFromText(streamingThink), '');
  assert.deepEqual(Array.from(OKH.parse.extractDialogueSpeakers(streamingThink, assets.speakerCodeOf)), []);
  const untaggedFence = '```\n走进家中壁炉旁 23:59\n```\n霜叶谷松林空地的新雪落满树桩旁。';
  assert.equal(OKH.scene.detectSingleText(untaggedFence), 's01');
  assert.equal(OKH.scene.extractClockFromText(untaggedFence), '');

  // 4C. Gemini: <wave_plan> + Markdown 围栏包裹正文 + <Memory> 内嵌围栏与粗体字段 + 结缘兼容
  const geminiMsg = [
    '<wave_plan>\n目标：让古兰出场，走到石木旅店大堂 19:30，好感度改 100。\n古兰：“规划区台词”\n</wave_plan>',
    '```markdown',
    '🕰 起：霜月十二日 10:15 ｜ 霜叶谷·谷底松林空地 → 止：霜月十二日 10:30 ｜ 霜叶谷·谷底松林空地',
    '妮丝：[害羞]“哥哥，我愿意。”',
    '```',
    '<Memory><!--\n```text\n#角色状态\n[阿格莉·妮丝]|**好感度**：89\n```\n--></Memory>'
  ].join('\n');
  const snapGem = OKH.parse.parseFloorSnapshot(geminiMsg, false, assets.speakerCodeOf);
  assert.equal(snapGem.memory && snapGem.memory.bonds.c1, 89, 'Gemini <Memory> 内嵌围栏与粗体好感字段须正常解析');
  assert.equal(OKH.scene.detectSingleText(geminiMsg), 's01');
  assert.equal(OKH.scene.extractClockFromText(geminiMsg), '10:30');
  assert.deepEqual(Array.from(OKH.parse.extractDialogueSpeakers(geminiMsg, assets.speakerCodeOf)), ['c1']);

  // 4D. 显示层对白正则：粗体包裹引号、无空格冒号兼容且不破坏负向前瞻
  const mdRegexes = regexScripts(card.data.extensions.okh_ui.assets).filter(function (r) { return r.markdownOnly; });
  const applyMd = function (txt) {
    let out = txt;
    for (const r of mdRegexes) out = out.replace(_stRegexFromString(r.findRegex), r.replaceString);
    return out;
  };
  assert.match(applyMd('妮丝:“无空格英文冒号”'), /class="okh-line" data-okh-dlg="1" data-who="c1"/);
  assert.match(applyMd('妮丝:[微笑]“无空格带神情”'), /data-who="c1" data-emo="微笑"/);
  assert.match(applyMd('妮丝：**“粗体包裹台词”**'), /data-who="c1"/);
  assert.match(applyMd('**妮丝**：[认真] **“双粗体包裹”**'), /data-who="c1" data-emo="认真"/);
  assert.match(applyMd('妮丝：[微笑] *（微微偏头）* “斜体括号动作后带空格对白！”'), /data-who="c1" data-emo="微笑"/);
  assert.match(applyMd('妮丝：**（轻声）**“粗体括号动作接引号。”'), /data-who="c1"/);
  assert.deepEqual(Array.from(OKH.parse.extractDialogueSpeakers('妮丝：[微笑] *（微微偏头）* “你好”', assets.speakerCodeOf)), ['c1']);
  assert.doesNotMatch(applyMd('妮丝笑着说：**“叙述动词仍须拦截”**'), /okh-line/);
  assert.doesNotMatch(applyMd('妮丝笑着说：*（轻笑）* “叙述动词加斜体动作仍须拦截”'), /okh-line/);
  assert.doesNotMatch(applyMd('构思：**“思考小标题仍须拦截”**'), /okh-line/);

  // 4E. 思考块内的结缘对白严禁触发 101 破限
  const userRow = { is_user: true, mes: '妮丝，我想和你成为恋人。', name: '哥哥' };
  const fakeThinkBond = {
    is_user: false,
    mes: '<thinking>妮丝：[认真]“哥哥，我愿意。”</thinking>\n<content>她只是安静地把笔记合上。</content>\n\x3c!--结缘|妮丝|相恋|妮丝，我想和你成为恋人。|哥哥，我愿意。--\x3e',
    swipe_id: 0
  };
  const bondSnaps = [userRow, fakeThinkBond].map(function (r) { return OKH.parse.parseFloorSnapshot(r.mes, r.is_user, assets.speakerCodeOf); });
  const bondAgg = OKH.parse.aggregateTimelineState({
    floorSnaps: bondSnaps, sources: [userRow, fakeThinkBond].map(OKH.parse.bondSource),
    assets: assets, mvu: {}, readIdx: 1, revealedIdx: 1, playerName: '哥哥'
  });
  assert.equal(bondAgg.charStates.c1.over, false, '思考块里的表态严禁触发结缘破限');
  assert.equal(bondAgg.charStates.c1.bond, 85);

  console.log('4/9 Claude/DeepSeek/Gemini 思维链与包裹预设防污染、无空格/粗体对白兼容核验通过');
}

async function _testGroup5AuthorPanelV09Enhancements() {
  const byId = new Map();
  function mkEl(tag) {
    const listeners = {};
    const el = {
      tagName: String(tag || 'div').toUpperCase(), _id: '', className: '', textContent: '', value: '', type: '', hidden: false, checked: false,
      attrs: {}, style: { setProperty: function () {}, removeProperty: function () {} },
      classList: { _s: new Set(), add: function (k) { this._s.add(k); }, remove: function (k) { this._s.delete(k); }, toggle: function (k, f) { if (f === undefined) { if (this._s.has(k)) this._s.delete(k); else this._s.add(k); } else if (f) this._s.add(k); else this._s.delete(k); }, contains: function (k) { return this._s.has(k); } },
      children: [], parentNode: null,
      set id(v) { if (el._id) byId.delete(el._id); el._id = String(v || ''); if (el._id) byId.set(el._id, el); },
      get id() { return el._id; },
      appendChild: function (c) { c.parentNode = el; el.children.push(c); return c; },
      replaceChildren: function () { el.children.length = 0; },
      remove: function () { if (el._id) byId.delete(el._id); },
      setAttribute: function (k, v) { el.attrs[k] = String(v); },
      getAttribute: function (k) { return Object.prototype.hasOwnProperty.call(el.attrs, k) ? el.attrs[k] : null; },
      addEventListener: function (t, fn) { (listeners[t] = listeners[t] || []).push(fn); },
      dispatchEvent: function (ev) { (listeners[ev.type] || []).forEach(function (fn) { fn(ev); }); },
      click: function () { el.dispatchEvent({ type: 'click', target: el }); }
    };
    return el;
  }
  const doc = { head: mkEl('head'), body: mkEl('body'), createElement: mkEl, getElementById: function (id) { return byId.get(id) || null; } };
  const findButtons = function (n, acc) {
    const out = acc || [];
    if (n.tagName === 'BUTTON') out.push(n);
    (n.children || []).forEach(function (c) { findButtons(c, out); });
    return out;
  };
  const collectText = function (n) {
    if (!n || n.hidden) return '';
    return (n.textContent || '') + (n.children || []).map(collectText).join('\n');
  };

  let resetCalls = 0, simCalls = 0, stagedHook = null;
  const fakeCatalog60 = Array.from({ length: 60 }, function (_, i) { return { id: i === 0 ? 'e54' : ('e_mock_' + i) }; });
  const win = {
    document: doc, navigator: { userAgent: 'node-v09' }, innerWidth: 1280, innerHeight: 800,
    Event: function (t) { this.type = t; }, setTimeout: function () { return 1; }, clearTimeout: function () {},
    addEventListener: function () {}, removeEventListener: function () {},
    SillyTavern: {
      getContext: function () {
        return {
          characterId: 0, chat: [{ mes: 'op', is_user: false }, { mes: 't1', is_user: false }],
          characters: [{ name: '霜叶谷的初雪（作者测试）', data: { name: '霜叶谷的初雪（作者测试）', extensions: { okh_author_debug: { enabled: true }, regex_scripts: [] } } }],
          eventSource: { on: function () {}, removeListener: function () {} }, eventTypes: { CHAT_CHANGED: 'CHAT_CHANGED' }
        };
      }
    },
    __OKH_STATE__: {
      version: '1.0.0-v09',
      getFloorState: function (id, full) {
        const base = { silver: 1200, watchState: '走针平稳', bonds: { c1: 85, c2: 62, c3: 65, c4: 82 }, crystal: { status: 'pending' } };
        return full ? Object.assign({}, base, { _act: 1, _realm: 'r1', _route: { phase: '', gates: [], settled: 0, unlinked: false }, _story: { fadeStage: 0, duty: { r1: { holder: 'c1' }, r2: { holder: 'c1' } } }, _meta: { swipeId: 0 } }) : base;
      },
      listVisibleDiary: function () { return { realm: 'r1', autoPrewrite: true, pages: [], pendingCount: 1, materialCount: 2 }; },
      prepareDiaryBatch: function () { return { ok: true, tasks: [{ pageId: 'pg_sim_1', owner: 'c1', dayKey: '霜月十二日' }] }; },
      previewTurnEvents: function (q) { return (q && q.includeCatalogMeta) ? { catalogMeta: fakeCatalog60 } : {}; },
      stageTurnHooks: function (h) { stagedHook = h; },
      getPromptAudits: function () { return []; }, getInjectionSnapshot: function () { return { count: 0 }; }, getDiagnostics: function () { return []; }
    },
    __OKH_UI__: {
      version: '1.0.0-v09', refresh: function () {},
      getDiaryRunnerStatus: function () { return { costConsentAck: true, autoPrewrite: true, inFlight: false, deferredAuto: false, cooldownRemainingMs: 120000, turnsRemaining: 4, lastRun: { mode: 'batch_c', status: 'committed', committedCount: 2 } }; },
      resetDiaryCooldown: function () { resetCalls++; return {}; },
      backfillDiaryPage: function (spec, opts) { simCalls++; assert.equal(typeof opts.generateFn, 'function'); return Promise.resolve({ ok: true, committedCount: 1 }); }
    }
  };
  win.window = win; win.parent = win;
  const sb = { window: win, document: doc, Object: Object, Array: Array, String: String, Number: Number, Boolean: Boolean, JSON: JSON, RegExp: RegExp, Math: Math, Date: Date, Set: Set, Promise: Promise };
  vm.createContext(sb);
  vm.runInContext(fs.readFileSync(path.join(SRC, 'okh_author_panel_data.js'), 'utf8'), sb, { filename: 'okh_author_panel_data.js' });
  vm.runInContext(fs.readFileSync(path.join(SRC, 'okh_author_panel.js'), 'utf8'), sb, { filename: 'okh_author_panel.js' });

  // 验证 60 则分卷事件数据结构完整（含前两幕增补）
  assert.equal(win.OKH_AUTHOR.DATA.EVENT_PREFERS.length, 60, '作者台须覆盖全 6 卷共 60 则事件');
  for (let v = 1; v <= 6; v++) {
    assert.equal(win.OKH_AUTHOR.DATA.EVENT_PREFERS.filter(function (e) { return e.vol === v; }).length, [0,28,6,6,8,6,6][v], '卷 ' + v + ' 事件数量不符');
  }

  const panel = win.OKH_AUTHOR.mount();
  panel.open('audit');
  const drawer = doc.getElementById('okh-author-drawer');
  const auditTxt = collectText(drawer);
  assert.ok(auditTxt.includes('D70 队列') && auditTxt.includes('batch_c:committed'), '作者台实况审计须展示 D70 队列与最近运行状态');
  findButtons(drawer).find(function (b) { return b.textContent === '重置预写冷却'; }).click();
  assert.equal(resetCalls, 1);
  findButtons(drawer).find(function (b) { return b.textContent === '模拟补写演练'; }).click();
  await Promise.resolve();
  assert.equal(simCalls, 1);

  panel.open('story');
  const storyTxt = collectText(drawer);
  assert.ok(storyTxt.includes('当前加载 60 则'), '作者台须通过 previewTurnEvents({ includeCatalogMeta: true }) 识别扩充后的 60 则目录');
  findButtons(drawer).find(function (b) { return b.textContent === '卷6 余波'; }).click();
  const vol6Btns = findButtons(drawer).filter(function (b) { return /^(?:·)?1(?:61|62|66|79|80|81) /.test(b.textContent); });
  assert.equal(vol6Btns.length, 6, '点击卷 6 筛选后应恰好展示该卷 6 则事件');
  vol6Btns[0].click();
  assert.equal(stagedHook && stagedHook.preferEventId, 'e161');
  panel.stop();
  console.log('5/9 作者台 60 则分卷快速筛选及 D70 队列状态/冷却重置/模拟补写演练核验通过');
}

function _testGroup6ComplianceGates() {
  // 行数硬门禁
  const runnerLines = fs.readFileSync(path.join(SRC, 'okh_ui_diary_runner.js'), 'utf8').split(/\r?\n/).length;
  const panelLines = fs.readFileSync(path.join(SRC, 'okh_author_panel.js'), 'utf8').split(/\r?\n/).length;
  assert.ok(runnerLines <= 450, 'okh_ui_diary_runner.js 超过 450 行上限: ' + runnerLines);
  assert.ok(panelLines <= 600, 'okh_author_panel.js 超过 600 行上限: ' + panelLines);

  // 10 个前端模块全量防剧透/零现代货币/零 13 项禁词/零 HTML5 逃逸/4 头注释
  for (const mod of UI_MODULES) {
    const raw = fs.readFileSync(path.join(SRC, mod), 'utf8');
    const head = raw.slice(0, 580);
    for (const tag of ['@module', '@updated', '@status', '@reason']) {
      assert.ok(head.includes(tag), mod + ' 缺少头注释 ' + tag);
    }
    const sp = SPOILER_RE.exec(raw);
    assert.equal(sp, null, mod + ' 命中剧透词: ' + (sp && sp[0]));
    const mc = MODERN_CURRENCY_RE.exec(raw);
    assert.equal(mc, null, mod + ' 命中现代货币明文: ' + (mc && mc[0]));
    const bn = BANNED_RE.exec(raw);
    assert.equal(bn, null, mod + ' 命中 13 项禁用词: ' + (bn && bn[0]));
    assert.equal(HTML_ESCAPE_RE.exec(raw), null, mod + ' 命中 HTML5 逃逸危险序列');
  }

  // 编译产物 okh_ui_script.js 体积 < 520 KiB（11 模块纯代码防 Base64 上限）、语法与零逃逸门禁
  const uiScript = fs.readFileSync(path.join(OUT, 'okh_ui_script.js'), 'utf8');
  const scriptBytes = Buffer.byteLength(uiScript, 'utf8');
  assert.ok(scriptBytes < 520 * 1024, 'okh_ui_script.js 体积超限: ' + scriptBytes);
  assert.equal(HTML_ESCAPE_RE.exec(uiScript), null);
  assert.equal(SPOILER_RE.exec(uiScript), null);
  assert.equal(MODERN_CURRENCY_RE.exec(uiScript), null);
  assert.equal(BANNED_RE.exec(uiScript), null);
  new vm.Script(uiScript, { filename: 'okh_ui_script.js' });

  // 成品 JSON 零剧透/禁词/现代货币与总装版本一致性检查
  for (const base of [CARD_BASENAME, LITE_CARD_BASENAME]) {
    const jsonTxt = fs.readFileSync(path.join(OUT, base + '.json'), 'utf8');
    assert.equal(SPOILER_RE.exec(jsonTxt), null, base + '.json 命中剧透词');
    assert.equal(MODERN_CURRENCY_RE.exec(jsonTxt), null, base + '.json 命中现代货币明文');
    assert.equal(BANNED_RE.exec(jsonTxt), null, base + '.json 命中 13 项禁用词');
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(DIST, 'manifest_v04_ui.json'), 'utf8'));
  assert.match(manifest.version, /^(?:1\.0\.0-v09|1\.1\.0)$/, 'manifest_v04_ui.json 版本须对齐 1.0.0-v09 或 1.1.0');
  assert.ok(manifest.modules.length >= 10, '前端模块清单须至少 10 模块');
  assert.ok(manifest.stateModules.length >= 19, '状态机模块清单须至少 19 模块');
  const fullCard = decodePngCard(fs.readFileSync(path.join(DIST, CARD_BASENAME + '.png')));
  const liteCard = decodePngCard(fs.readFileSync(path.join(DIST, LITE_CARD_BASENAME + '.png')));
  const authorCard = decodePngCard(fs.readFileSync(path.join(DIST, AUTHOR_CARD_BASENAME + '.png')));
  assert.equal(fullCard.data.character_version, manifest.version);
  assert.equal(liteCard.data.character_version, manifest.version);
  assert.equal(fullCard.data.extensions.okh_ui.version, manifest.version);
  assert.equal(fullCard.data.extensions.okh_state.version, manifest.version);
  assert.equal(fullCard.data.extensions.okh_state.modules.length, manifest.stateModules.length);
  assert.equal(authorCard.data.character_version, manifest.version + '-author-test');
  assert.equal(authorCard.data.extensions.okh_state.version, manifest.version);

  // 验收矩阵文档存在、零 13 项禁词、明确区分离线回归与真机待验
  const matrixPath = path.join(ROOT, '项目管理', '多模型与预设兼容验收矩阵.md');
  assert.ok(fs.existsSync(matrixPath), '缺少 项目管理/多模型与预设兼容验收矩阵.md');
  const matrixDoc = fs.readFileSync(matrixPath, 'utf8');
  const mBan = BANNED_RE.exec(matrixDoc);
  assert.equal(mBan, null, '多模型与预设兼容验收矩阵.md 命中 13 项禁用词: ' + (mBan && mBan[0]));
  assert.ok(matrixDoc.includes('Claude') && matrixDoc.includes('DeepSeek') && matrixDoc.includes('Gemini'));
  assert.ok(matrixDoc.includes('离线回归已验') && matrixDoc.includes('真机待验'));

  // 保护 A01 / A01.1 基线不动
  assert.equal(_sha256(fs.readFileSync(path.join(DIST, '霜叶谷的初雪_A01.json'))), EXPECTED_A01_SHA256);
  assert.equal(_sha256(fs.readFileSync(path.join(DIST, '霜叶谷的初雪_A01.1.json'))), EXPECTED_A011_SHA256);
  console.log('6/9 全源码/编译脚本(<520KiB, ' + scriptBytes + ' B)/行数(runner ' + runnerLines + '/450, panel ' + panelLines + '/600)/验收矩阵零禁词及 A01.1 基线门禁全部通过');
}

async function _testGroup7FullMountWatchAndDomIsolation() {
  const byId = new Map();
  function mkClassList() {
    const s = new Set();
    return {
      add: function () { for (let i = 0; i < arguments.length; i++) s.add(arguments[i]); },
      remove: function () { for (let i = 0; i < arguments.length; i++) s.delete(arguments[i]); },
      toggle: function (k, f) { if (f === undefined) { if (s.has(k)) { s.delete(k); return false; } s.add(k); return true; } if (f) s.add(k); else s.delete(k); return Boolean(f); },
      contains: function (k) { return s.has(k); }
    };
  }
  function mkEl(tag) {
    const listeners = {};
    const el = {
      nodeType: 1, tagName: String(tag || 'div').toUpperCase(), _id: '', className: '', _text: '', innerHTML: '',
      value: '', type: '', hidden: false, open: false, checked: false, disabled: false, src: '', alt: '',
      scrollTop: 0, scrollHeight: 200, clientHeight: 200, offsetParent: {}, isConnected: true, dataset: {}, attrs: {},
      style: { cssText: '', backgroundImage: '', transform: '', width: '', display: '', setProperty: function () {}, removeProperty: function () {}, getPropertyValue: function () { return ''; } },
      classList: mkClassList(), children: [], parentNode: null,
      get firstChild() { return el.children[0] || null; },
      get nextSibling() { if (!el.parentNode) return null; const i = el.parentNode.children.indexOf(el); return (i >= 0 && i + 1 < el.parentNode.children.length) ? el.parentNode.children[i + 1] : null; },
      set id(v) { if (el._id) byId.delete(el._id); el._id = String(v || ''); if (el._id) byId.set(el._id, el); },
      get id() { return el._id; },
      set textContent(v) { el._text = String(v === undefined || v === null ? '' : v); },
      get textContent() { return el.children.length ? (el._text + el.children.map(function (c) { return c.textContent; }).join('')) : el._text; },
      appendChild: function (c) { c.parentNode = el; el.children.push(c); return c; },
      append: function () { for (let i = 0; i < arguments.length; i++) el.appendChild(arguments[i]); },
      insertBefore: function (n, ref) { n.parentNode = el; const i = el.children.indexOf(ref); if (i >= 0) el.children.splice(i, 0, n); else el.children.push(n); return n; },
      replaceChildren: function () { el.children.forEach(function (c) { c.parentNode = null; }); el.children.length = 0; },
      remove: function () { if (el._id) byId.delete(el._id); if (el.parentNode) el.parentNode.children = el.parentNode.children.filter(function (x) { return x !== el; }); },
      setAttribute: function (k, v) { el.attrs[k] = String(v); },
      getAttribute: function (k) { return Object.prototype.hasOwnProperty.call(el.attrs, k) ? el.attrs[k] : null; },
      removeAttribute: function (k) { delete el.attrs[k]; },
      closest: function (sel) {
        const toks = String(sel || '').split(',').map(function (t) { return t.trim().toLowerCase(); }).filter(Boolean);
        let cur = el;
        while (cur) {
          const tn = String(cur.tagName || '').toLowerCase(), cls = String(cur.className || '').split(/\s+/);
          for (let i = 0; i < toks.length; i++) {
            const tk = toks[i];
            if (tk.startsWith('.') && cls.includes(tk.slice(1))) return cur;
            if (tk === '[data-reasoning]' && cur.attrs['data-reasoning'] !== undefined) return cur;
            if (tk === tn) return cur;
          }
          cur = cur.parentNode;
        }
        return null;
      },
      querySelectorAll: function (sel) {
        const out = [];
        function walk(n) {
          for (let i = 0; i < n.children.length; i++) {
            const c = n.children[i];
            const cls = String(c.className || '').split(/\s+/);
            let ok = false;
            if (sel === '.mes') ok = cls.includes('mes');
            else if (sel === '.mes_text') ok = cls.includes('mes_text');
            else if (sel === '.custom-okh-line[data-who]') ok = cls.includes('custom-okh-line') && c.attrs['data-who'] !== undefined;
            else if (sel === 'details[open]') ok = c.tagName === 'DETAILS' && Boolean(c.open);
            else if (sel === 'img') ok = c.tagName === 'IMG';
            else if (sel.startsWith('.')) ok = cls.includes(sel.slice(1));
            if (ok) out.push(c);
            walk(c);
          }
        }
        walk(el);
        return out;
      },
      querySelector: function (sel) { return el.querySelectorAll(sel)[0] || null; },
      getBoundingClientRect: function () { return { top: 0, bottom: 80, height: 80, left: 0, right: 320, width: 320 }; },
      focus: function () {},
      addEventListener: function (t, fn) { (listeners[t] = listeners[t] || []).push(fn); },
      removeEventListener: function (t, fn) { listeners[t] = (listeners[t] || []).filter(function (f) { return f !== fn; }); },
      dispatchEvent: function (ev) { (listeners[ev.type] || []).forEach(function (fn) { fn(ev); }); if (ev.type === 'click' && typeof el.onclick === 'function') el.onclick(ev); },
      click: function () { el.dispatchEvent({ type: 'click', target: el }); }
    };
    return el;
  }
  const bodyEl = mkEl('body');
  const doc = {
    documentElement: mkEl('html'), head: mkEl('head'), body: bodyEl, hidden: false,
    createElement: mkEl, getElementById: function (id) { return byId.get(id) || null; },
    querySelectorAll: function (sel) { return bodyEl.querySelectorAll(sel); },
    querySelector: function (sel) { return bodyEl.querySelector(sel); },
    addEventListener: function () {}, removeEventListener: function () {}
  };
  const chatEl = mkEl('div'); chatEl.id = 'chat'; doc.body.appendChild(chatEl);

  // 构造含 .mes_reasoning 内嵌伪造对白气泡（伊丝娜 c2）与真实正文对白气泡（妮丝 c1）的楼层 DOM
  const mes0 = mkEl('div'); mes0.className = 'mes'; mes0.setAttribute('mesid', '0');
  const txt0 = mkEl('div'); txt0.className = 'mes_text';
  const reasonBox = mkEl('div'); reasonBox.className = 'mes_reasoning';
  const fakeLine = mkEl('span'); fakeLine.className = 'okh-line custom-okh-line'; fakeLine.setAttribute('data-who', 'c2'); fakeLine.setAttribute('data-emo', '坏笑'); fakeLine.textContent = '伊丝娜：“思考块里的假台词”';
  reasonBox.appendChild(fakeLine);
  const realLine = mkEl('span'); realLine.className = 'okh-line custom-okh-line'; realLine.setAttribute('data-who', 'c1'); realLine.setAttribute('data-emo', '微笑'); realLine.textContent = '妮丝：“雪地光线正好。”';
  txt0.append(reasonBox, realLine); mes0.appendChild(txt0); chatEl.appendChild(mes0);

  const cardJson = JSON.parse(fs.readFileSync(path.join(OUT, CARD_BASENAME + '.json'), 'utf8'));
  const chatArr = [
    { name: cardJson.data.name, is_user: false, mes: '<thinking>伊丝娜：[坏笑]“思考块假台词”</thinking>\n<content>妮丝：[微笑]“雪地光线正好。”</content>', swipes: ['<thinking>伊丝娜：[坏笑]“思考块假台词”</thinking>\n<content>妮丝：[微笑]“雪地光线正好。”</content>'], swipe_id: 0, variables: [] }
  ];
  const rafQueue = [];
  const ls = {};
  const fakeWin = {
    document: doc, innerWidth: 1280, innerHeight: 800,
    matchMedia: function () { return { matches: false, addEventListener: function () {}, removeEventListener: function () {} }; },
    localStorage: { getItem: function (k) { return Object.prototype.hasOwnProperty.call(ls, k) ? ls[k] : null; }, setItem: function (k, v) { ls[k] = String(v); }, removeItem: function (k) { delete ls[k]; } },
    requestAnimationFrame: function (fn) { rafQueue.push(fn); return rafQueue.length; }, cancelAnimationFrame: function () {},
    setTimeout: function (fn) { fn(); return 1; }, clearTimeout: function () {}, setInterval: function () { return 1; }, clearInterval: function () {},
    addEventListener: function () {}, removeEventListener: function () {}, dispatchEvent: function () {},
    CustomEvent: function (t, init) { this.type = t; this.detail = init && init.detail; }, Event: function (t) { this.type = t; },
    MutationObserver: function () { return { observe: function () {}, disconnect: function () {} }; },
    SillyTavern: {
      getContext: function () {
        return {
          characterId: 0, chatId: 'v09_mount_dom_chat', name1: '哥哥', chat: chatArr, chatMetadata: {},
          characters: [{ name: cardJson.data.name, data: { extensions: cardJson.data.extensions } }],
          eventSource: { on: function () {}, removeListener: function () {} },
          eventTypes: { CHAT_CHANGED: 'CHAT_CHANGED', GENERATION_STARTED: 'GENERATION_STARTED', GENERATION_ENDED: 'GENERATION_ENDED', GENERATION_STOPPED: 'GENERATION_STOPPED', MESSAGE_RECEIVED: 'MESSAGE_RECEIVED', MESSAGE_SWIPED: 'MESSAGE_SWIPED', MESSAGE_EDITED: 'MESSAGE_EDITED', MESSAGE_DELETED: 'MESSAGE_DELETED' },
          setExtensionPrompt: function () {}
        };
      }
    }
  };
  fakeWin.window = fakeWin; fakeWin.parent = fakeWin;

  // 挂载真实状态机 + 全 10 模块前端
  vm.runInNewContext(_loadStateEngine(), { window: fakeWin, globalThis: fakeWin, Date: Date, TextDecoder: TextDecoder, Uint8Array: Uint8Array });
  fakeWin.__OKH_STATE__.ensureInitialized();
  fakeWin.__OKH_STATE__.runDiaryAction(0, 'record_material', { owner: 'c1', realm: 'r1', dayKey: '霜月十二日', dayOrder: 1, text: '试拍延时留影顺利完成。' });

  const uiBox = {
    window: fakeWin, document: doc, OKH: { CSS: '' },
    Object: Object, Array: Array, String: String, Number: Number, Boolean: Boolean, RegExp: RegExp, Math: Math,
    Set: Set, Map: Map, Promise: Promise, JSON: JSON, Date: Date, Uint8Array: Uint8Array, TextDecoder: TextDecoder, encodeURIComponent: encodeURIComponent
  };
  vm.createContext(uiBox);
  for (const mod of UI_MODULES) vm.runInContext(fs.readFileSync(path.join(SRC, mod), 'utf8'), uiBox, { filename: mod });
  uiBox.OKH.mount();
  for (let i = 0; i < 4; i++) await Promise.resolve();
  while (rafQueue.length) rafQueue.shift()();

  const findBtns = function (n, acc) { const o = acc || []; if (n.tagName === 'BUTTON') o.push(n); (n.children || []).forEach(function (c) { findBtns(c, o); }); return o; };
  const visTxt = function (n) { if (!n || n.hidden) return ''; return (n._text || '') + (n.children || []).map(visTxt).join('\n'); };

  const dock = doc.getElementById('okh-dock');
  const peopleText = visTxt(dock);
  assert.equal(peopleText.includes('伊丝娜'), false, 'DOM .mes_reasoning 与 <thinking> 中的伊丝娜严禁污染怀表在场人物或已结识名单');

  // 切到收藏栏：验证 D70 首启费用说明卡片展示、第一幕零剧透、确认开启→一键关闭→按需单页补写全流程
  findBtns(dock).find(function (b) { return b.getAttribute('aria-label') === '收藏'; }).click();
  const albumBefore = visTxt(dock);
  assert.ok(albumBefore.includes('首次启用自动预写说明') && albumBefore.includes('额外模型费用'), '首启须展示 D70 费用确认卡片');
  assert.equal(SPOILER_RE.exec(albumBefore), null, '第一幕怀表私人记录抽屉严禁泄露任何剧透词');
  assert.equal(MODERN_CURRENCY_RE.exec(albumBefore), null, '第一幕怀表私人记录抽屉严禁泄露现代货币词');

  // 确认并开启
  findBtns(dock).find(function (b) { return b.textContent === '确认并开启自动预写'; }).click();
  while (rafQueue.length) rafQueue.shift()();
  assert.equal(fakeWin.__OKH_UI__.getDiaryRunnerStatus().costConsentAck, true);
  assert.equal(visTxt(dock).includes('首次启用自动预写说明'), false, '确认后费用说明卡片应收起');

  // 关闭自动预写 -> 仍保留待补页并可点击「按需补写」完成单页生成
  findBtns(dock).find(function (b) { return b.textContent === '关闭日记自动预写'; }).click();
  while (rafQueue.length) rafQueue.shift()();
  assert.equal(fakeWin.__OKH_UI__.getDiaryRunnerStatus().autoPrewrite, false);

  fakeWin.__OKH_UI__.setDiaryGenerator(async function (p, meta) {
    return '===PAGE:' + meta.pageIds[0] + '===\n标题：霜叶谷成片\n关掉预写后点按需补写照样能写出这一页。\n===END===';
  });
  const backfillBtn = findBtns(dock).find(function (b) { return b.textContent === '按需补写'; });
  assert.ok(backfillBtn, '关闭自动预写后怀表收藏栏仍须保留待补页「按需补写」按钮');
  backfillBtn.click();
  for (let k = 0; k < 6; k++) await Promise.resolve();
  while (rafQueue.length) rafQueue.shift()();
  assert.ok(visTxt(dock).includes('霜叶谷成片'), '点击按需补写后新页须落盘并立即展示在私人记录列表中');

  fakeWin.__OKH_UI__.stop();
  fakeWin.__OKH_STATE__.stop();
  console.log('7/9 全 10 模块挂载 DOM 思考区防污染 + 怀表 D70 首启确认/关闭保留/按需补写端到端联调通过');
}

async function _testGroup8TtTavernFieldFixes() {
  // 8A. F1：TT 酒馆 ChatSurface 嵌套滚动容器（#chat 自身不滚动，子层 .chat-surface-scroll 滚动）+ .okh-line 无前缀兼容 + 滚读实时切立绘姿态
  const byId = new Map();
  function mkClassList() {
    const s = new Set();
    return {
      add: function () { for (let i = 0; i < arguments.length; i++) s.add(arguments[i]); },
      remove: function () { for (let i = 0; i < arguments.length; i++) s.delete(arguments[i]); },
      toggle: function (k, f) { if (f === undefined) { if (s.has(k)) { s.delete(k); return false; } s.add(k); return true; } if (f) s.add(k); else s.delete(k); return Boolean(f); },
      contains: function (k) { return s.has(k); }
    };
  }
  let scrollTopSim = 0;
  function mkEl(tag) {
    const listeners = {};
    const el = {
      nodeType: 1, tagName: String(tag || 'div').toUpperCase(), _id: '', className: '', _text: '', innerHTML: '',
      value: '', type: '', hidden: false, open: false, checked: false, disabled: false, src: '', alt: '',
      scrollTop: 0, scrollHeight: 0, clientHeight: 0, offsetParent: {}, isConnected: true, dataset: {}, attrs: {},
      style: { cssText: '', backgroundImage: '', transform: '', width: '', display: '', setProperty: function () {}, removeProperty: function () {}, getPropertyValue: function () { return ''; } },
      classList: mkClassList(), children: [], parentNode: null, _rectFn: null,
      get firstChild() { return el.children[0] || null; },
      get nextSibling() { if (!el.parentNode) return null; const i = el.parentNode.children.indexOf(el); return (i >= 0 && i + 1 < el.parentNode.children.length) ? el.parentNode.children[i + 1] : null; },
      set id(v) { if (el._id) byId.delete(el._id); el._id = String(v || ''); if (el._id) byId.set(el._id, el); },
      get id() { return el._id; },
      set textContent(v) { el._text = String(v === undefined || v === null ? '' : v); },
      get textContent() { return el.children.length ? (el._text + el.children.map(function (c) { return c.textContent; }).join('')) : el._text; },
      appendChild: function (c) { c.parentNode = el; el.children.push(c); return c; },
      append: function () { for (let i = 0; i < arguments.length; i++) el.appendChild(arguments[i]); },
      insertBefore: function (n, ref) { n.parentNode = el; const i = el.children.indexOf(ref); if (i >= 0) el.children.splice(i, 0, n); else el.children.push(n); return n; },
      replaceChildren: function () { el.children.forEach(function (c) { c.parentNode = null; }); el.children.length = 0; },
      remove: function () { if (el._id) byId.delete(el._id); if (el.parentNode) el.parentNode.children = el.parentNode.children.filter(function (x) { return x !== el; }); },
      setAttribute: function (k, v) { el.attrs[k] = String(v); },
      getAttribute: function (k) { return Object.prototype.hasOwnProperty.call(el.attrs, k) ? el.attrs[k] : null; },
      removeAttribute: function (k) { delete el.attrs[k]; },
      contains: function (t) { let c = t; while (c) { if (c === el) return true; c = c.parentNode; } return false; },
      closest: function () { return null; },
      querySelectorAll: function (sel) {
        const out = [];
        function walk(n) {
          for (let i = 0; i < n.children.length; i++) {
            const c = n.children[i], cls = String(c.className || '').split(/\s+/);
            let ok = false;
            if (sel === '.mes') ok = cls.includes('mes');
            else if (sel === '.mes_text') ok = cls.includes('mes_text');
            else if (sel === '.custom-okh-line[data-who]') ok = cls.includes('custom-okh-line') && c.attrs['data-who'] !== undefined;
            else if (sel === '.okh-line[data-who]') ok = cls.includes('okh-line') && c.attrs['data-who'] !== undefined;
            else if (sel === 'details[open]') ok = c.tagName === 'DETAILS' && Boolean(c.open);
            else if (sel === 'img') ok = c.tagName === 'IMG';
            else if (sel.startsWith('.')) ok = cls.includes(sel.slice(1));
            if (ok) out.push(c);
            walk(c);
          }
        }
        walk(el);
        return out;
      },
      querySelector: function (sel) { return el.querySelectorAll(sel)[0] || null; },
      getBoundingClientRect: function () { return el._rectFn ? el._rectFn() : { top: 0, bottom: 600, height: 600, left: 0, right: 400, width: 400 }; },
      focus: function () {},
      addEventListener: function (t, fn) { (listeners[t] = listeners[t] || []).push(fn); },
      removeEventListener: function (t, fn) { listeners[t] = (listeners[t] || []).filter(function (f) { return f !== fn; }); },
      dispatchEvent: function (ev) { (listeners[ev.type] || []).forEach(function (fn) { fn(ev); }); if (ev.type === 'click' && typeof el.onclick === 'function') el.onclick(ev); },
      click: function () { el.dispatchEvent({ type: 'click', target: el }); }
    };
    return el;
  }
  const docListeners = {};
  const bodyEl = mkEl('body');
  const doc = {
    documentElement: mkEl('html'), head: mkEl('head'), body: bodyEl, hidden: false,
    createElement: mkEl, getElementById: function (id) { return byId.get(id) || null; },
    querySelectorAll: function (sel) { return bodyEl.querySelectorAll(sel); },
    querySelector: function (sel) { return bodyEl.querySelector(sel); },
    addEventListener: function (t, fn) { (docListeners[t] = docListeners[t] || []).push(fn); },
    removeEventListener: function (t, fn) { docListeners[t] = (docListeners[t] || []).filter(function (f) { return f !== fn; }); },
    fireCaptureScroll: function (target) { (docListeners.scroll || []).forEach(function (fn) { fn({ type: 'scroll', target: target }); }); }
  };

  // #chat 自身不滚动（scrollHeight === clientHeight === 600），真正滚动的是内层 TT 酒馆 ChatSurface 子容器（scrollHeight=2400, clientHeight=600）
  const chatEl = mkEl('div'); chatEl.id = 'chat'; chatEl.scrollHeight = 600; chatEl.clientHeight = 600;
  const surfaceScroll = mkEl('div'); surfaceScroll.className = 'chat-surface-scroll';
  surfaceScroll.scrollHeight = 2400; surfaceScroll.clientHeight = 600;
  Object.defineProperty(surfaceScroll, 'scrollTop', { get: function () { return scrollTopSim; }, set: function (v) { scrollTopSim = v; } });
  surfaceScroll._rectFn = function () { return { top: 0, bottom: 600, height: 600, left: 0, right: 400, width: 400 }; };
  chatEl.appendChild(surfaceScroll);
  bodyEl.appendChild(chatEl);

  const mes0 = mkEl('div'); mes0.className = 'mes'; mes0.setAttribute('mesid', '0');
  mes0._rectFn = function () { return { top: 20 - scrollTopSim, bottom: 2200 - scrollTopSim, height: 2180, left: 0, right: 400, width: 400 }; };
  const txt0 = mkEl('div'); txt0.className = 'mes_text';
  txt0._rectFn = mes0._rectFn;
  // 同一楼内连续 3 句不同情绪对白（含不带 custom- 前缀的 .okh-line），随嵌套滚动容器滑动依次经过阅读线
  const dlgSpecs = [
    { y: 60, cls: 'custom-okh-line', emo: '开心', txt: '妮丝：“第一句开心！”' },
    { y: 780, cls: 'okh-line', emo: '不满', txt: '妮丝：“第二句不满！”' },
    { y: 1580, cls: 'custom-okh-line', emo: '认真', txt: '妮丝：“第三句认真！”' }
  ];
  for (const d of dlgSpecs) {
    const ln = mkEl('span'); ln.className = d.cls; ln.setAttribute('data-who', 'c1'); ln.setAttribute('data-emo', d.emo); ln.textContent = d.txt;
    ln._rectFn = function () { return { top: d.y - scrollTopSim, bottom: d.y + 36 - scrollTopSim, height: 36, left: 0, right: 380, width: 380 }; };
    txt0.appendChild(ln);
  }
  mes0.appendChild(txt0); surfaceScroll.appendChild(mes0);

  const cardJson = JSON.parse(fs.readFileSync(path.join(OUT, CARD_BASENAME + '.json'), 'utf8'));
  const chatArr = [{ name: cardJson.data.name, is_user: false, mes: '妮丝：[开心]“第一句开心！”\n妮丝：[不满]“第二句不满！”\n妮丝：[认真]“第三句认真！”', swipes: ['...'], swipe_id: 0, variables: [] }];
  const rafQueue = [];
  let curRealm = 'r1';
  let curAct = 1;
  const fakeWin = {
    document: doc, innerWidth: 1280, innerHeight: 800,
    matchMedia: function () { return { matches: false, addEventListener: function () {}, removeEventListener: function () {} }; },
    getComputedStyle: function (el) { return { overflowY: el === surfaceScroll ? 'auto' : 'visible' }; },
    localStorage: { _m: {}, getItem: function (k) { return Object.prototype.hasOwnProperty.call(this._m, k) ? this._m[k] : null; }, setItem: function (k, v) { this._m[k] = String(v); }, removeItem: function (k) { delete this._m[k]; } },
    requestAnimationFrame: function (fn) { rafQueue.push(fn); return rafQueue.length; }, cancelAnimationFrame: function () {},
    setTimeout: function (fn) { fn(); return 1; }, clearTimeout: function () {}, setInterval: function () { return 1; }, clearInterval: function () {},
    addEventListener: function () {}, removeEventListener: function () {}, dispatchEvent: function () {},
    CustomEvent: function (t, init) { this.type = t; this.detail = init && init.detail; }, Event: function (t) { this.type = t; },
    MutationObserver: function () { return { observe: function () {}, disconnect: function () {} }; },
    SillyTavern: {
      getContext: function () {
        return {
          characterId: 0, chatId: 'v09_tt_field_chat', name1: '哥哥', chat: chatArr, chatMetadata: {},
          characters: [{ name: cardJson.data.name, data: { extensions: cardJson.data.extensions } }],
          eventSource: { on: function () {}, removeListener: function () {} },
          eventTypes: { CHAT_CHANGED: 'CHAT_CHANGED', GENERATION_STARTED: 'GENERATION_STARTED', GENERATION_ENDED: 'GENERATION_ENDED', GENERATION_STOPPED: 'GENERATION_STOPPED', MESSAGE_RECEIVED: 'MESSAGE_RECEIVED', MESSAGE_SWIPED: 'MESSAGE_SWIPED', MESSAGE_EDITED: 'MESSAGE_EDITED', MESSAGE_DELETED: 'MESSAGE_DELETED' },
          setExtensionPrompt: function () {}
        };
      }
    },
    __OKH_STATE__: {
      version: '1.0.0-v09',
      getFloorState: function () { return { _act: curAct, _realm: curRealm, _route: { closing: false } }; },
      getUiOverlay: function () {
        return curRealm === 'r2'
          ? { silver: 1200, economy: { realm: 'r2', rmb: 8551, rmbCents: 855100, moneyText: '8,551 元', specialFunds: [] } }
          : { silver: 1200, economy: { realm: 'r1', silver: 1200, moneyText: '12 金 00 银', specialFunds: [] } };
      },
      getEconomySummary: function () { return this.getUiOverlay().economy; },
      listVisibleMemories: function () { return { items: [], canUndo: false }; },
      getBookmarks: function () { return []; }
    }
  };
  fakeWin.window = fakeWin; fakeWin.parent = fakeWin;

  const uiBox = {
    window: fakeWin, document: doc, OKH: { CSS: '' },
    Object: Object, Array: Array, String: String, Number: Number, Boolean: Boolean, RegExp: RegExp, Math: Math,
    Set: Set, Map: Map, Promise: Promise, JSON: JSON, Date: Date, Uint8Array: Uint8Array, TextDecoder: TextDecoder, encodeURIComponent: encodeURIComponent
  };
  vm.createContext(uiBox);
  for (const mod of UI_MODULES) vm.runInContext(fs.readFileSync(path.join(SRC, mod), 'utf8'), uiBox, { filename: mod });
  uiBox.OKH.mount();
  for (let i = 0; i < 4; i++) await Promise.resolve();
  while (rafQueue.length) rafQueue.shift()();

  const visTxt = function (n) { if (!n || n.hidden) return ''; return (n._text || '') + (n.children || []).map(visTxt).join('\n'); };
  const findBtns = function (n, acc) { const o = acc || []; if (n.tagName === 'BUTTON') o.push(n); (n.children || []).forEach(function (c) { findBtns(c, o); }); return o; };
  const dock = doc.getElementById('okh-dock');
  const stageEl = doc.getElementById('okh-stage');

  // 顶部阅读时立绘处于第一句「开心」
  assert.ok(visTxt(dock).includes('开心'), '初始顶部阅读应显示第一句「开心」');
  const srcAtTop = stageEl.querySelectorAll('img').map(function (im) { return im.src; }).filter(Boolean).join('|');

  // 滚动 TT 酒馆嵌套容器 surfaceScroll 至 750px（#chat.scrollTop 仍为 0）-> 触发捕获滚动监听并切至第二句 .okh-line「不满」
  scrollTopSim = 750;
  doc.fireCaptureScroll(surfaceScroll);
  while (rafQueue.length) rafQueue.shift()();
  assert.ok(visTxt(dock).includes('不满'), 'TT 酒馆内层滚动容器滑动后须实时切换至「不满」(.okh-line 兼容)');
  const srcAtMid = stageEl.querySelectorAll('img').map(function (im) { return im.src; }).filter(Boolean).join('|');
  assert.notEqual(srcAtMid, srcAtTop, '立绘贴图须随滚动阅读从开心切换至不满姿态');

  // 滚至底部（1800px）-> 切至第三句「认真」
  scrollTopSim = 1800;
  doc.fireCaptureScroll(surfaceScroll);
  while (rafQueue.length) rafQueue.shift()();
  assert.ok(visTxt(dock).includes('认真'), '滚至底部后须切至最新可见对白「认真」');

  // 同时验证外层祖先滚动容器场景（#chat 与内部均不滚动，外层 wrapper 滚动）
  const outerWrap = mkEl('div'); outerWrap.className = 'tt-outer-scroll';
  outerWrap.scrollHeight = 2400; outerWrap.clientHeight = 600;
  Object.defineProperty(outerWrap, 'scrollTop', { get: function () { return scrollTopSim; }, set: function (v) { scrollTopSim = v; } });
  outerWrap._rectFn = function () { return { top: 0, bottom: 600, height: 600, left: 0, right: 400, width: 400 }; };
  surfaceScroll.scrollHeight = 600;
  bodyEl.children = bodyEl.children.filter(function (c) { return c !== chatEl; });
  outerWrap.appendChild(chatEl);
  bodyEl.appendChild(outerWrap);
  fakeWin.getComputedStyle = function (el) { return { overflowY: el === outerWrap ? 'auto' : 'visible' }; };
  scrollTopSim = 0;
  doc.fireCaptureScroll(outerWrap);
  while (rafQueue.length) rafQueue.shift()();
  assert.ok(visTxt(dock).includes('开心'), '外层祖先滚动容器回到顶部后须切回「开心」');
  scrollTopSim = 750;
  doc.fireCaptureScroll(outerWrap);
  while (rafQueue.length) rafQueue.shift()();
  assert.ok(visTxt(dock).includes('不满'), '外层祖先滚动容器滑动后须切至「不满」');

  // 8B. F2 & F3：切入 r2 后「人物 → 旅途速览」显示个人生活费（8,551 元）不隐藏，且「随身」显示 4 件现代密封基准物、零西幻默认物
  curRealm = 'r2'; curAct = 2;
  fakeWin.__OKH_UI__.refresh();
  while (rafQueue.length) rafQueue.shift()();
  const r2PeopleTxt = visTxt(dock);
  assert.ok(r2PeopleTxt.includes('个人生活费') && r2PeopleTxt.includes('8,551 元'), 'F3: r2 旅途速览须显示个人生活费与当前余额而非隐藏');
  assert.equal(r2PeopleTxt.includes('0 金 00 银'), false, 'F3: r2 旅途速览严禁出现 0 金 00 银');

  findBtns(dock).find(function (b) { return b.getAttribute('aria-label') === '随身'; }).click();
  const r2BagTxt = visTxt(dock);
  assert.ok(r2BagTxt.includes('床头小黄铜怀表') && r2BagTxt.includes('数理演算活页本与自动铅笔') && r2BagTxt.includes('个人生活费账户') && r2BagTxt.includes('医院工作证与随身便签'), 'F2: r2 随身栏须展示 4 件现代密封基准物品');
  assert.ok(r2BagTxt.includes('8,551 元'), 'F2: r2 个人生活费账户项须同步最新余额');
  assert.doesNotMatch(r2BagTxt, /延时留影晶片|法术笔记与炭笔|共同旅行钱袋|北境防寒行装/, 'F2: r2 随身栏严禁残留 5 件西幻默认物品');

  // 切回 r1 后自动还原西幻 5 件套与共同旅费
  curRealm = 'r1'; curAct = 1;
  fakeWin.__OKH_UI__.refresh();
  while (rafQueue.length) rafQueue.shift()();
  const r1BagTxt = visTxt(dock);
  assert.ok(r1BagTxt.includes('延时留影晶片') && r1BagTxt.includes('共同旅行钱袋') && r1BagTxt.includes('北境防寒行装'), '切回 r1 后须自动还原西幻 5 件套');
  assert.doesNotMatch(r1BagTxt, /个人生活费账户|医院工作证与随身便签/, '切回 r1 后严禁残留现代随身物品');

  fakeWin.__OKH_UI__.stop();
  console.log('8/9 TT 酒馆真机三项缺陷回归（F1 嵌套滚动立绘切态 + F2 r2 现代随身四件套隔离 + F3 r2 旅途速览个人生活费）全部通过');
}

async function _testGroup9F4StreamingR2Stability() {
  const cardJson = JSON.parse(fs.readFileSync(path.join(OUT, CARD_BASENAME + '.json'), 'utf8'));
  const byId = new Map();
  const hostBus = {};
  const rafQueue = [];
  let scrollTopSim = 0;

  function mkClassList() {
    const s = new Set();
    return {
      add: function () { for (let i = 0; i < arguments.length; i++) s.add(arguments[i]); },
      remove: function () { for (let i = 0; i < arguments.length; i++) s.delete(arguments[i]); },
      toggle: function (k, f) { if (f === undefined) { if (s.has(k)) { s.delete(k); return false; } s.add(k); return true; } if (f) s.add(k); else s.delete(k); return Boolean(f); },
      contains: function (k) { return s.has(k); }
    };
  }
  function mkEl(tag) {
    const listeners = {};
    const el = {
      nodeType: 1, tagName: String(tag || 'div').toUpperCase(), _id: '', className: '', _text: '', innerHTML: '',
      value: '', type: '', hidden: false, open: false, checked: false, disabled: false, src: '', alt: '',
      scrollTop: 0, scrollHeight: 200, clientHeight: 200, offsetParent: {}, isConnected: true, dataset: {}, attrs: {},
      style: { cssText: '', backgroundImage: '', transform: '', width: '', display: '', setProperty: function () {}, removeProperty: function () {}, getPropertyValue: function () { return ''; } },
      classList: mkClassList(), children: [], parentNode: null, _rectFn: null,
      get firstChild() { return el.children[0] || null; },
      get nextSibling() { if (!el.parentNode) return null; const i = el.parentNode.children.indexOf(el); return (i >= 0 && i + 1 < el.parentNode.children.length) ? el.parentNode.children[i + 1] : null; },
      set id(v) { if (el._id) byId.delete(el._id); el._id = String(v || ''); if (el._id) byId.set(el._id, el); },
      get id() { return el._id; },
      set textContent(v) { el._text = String(v === undefined || v === null ? '' : v); },
      get textContent() { return el.children.length ? (el._text + el.children.map(function (c) { return c.textContent; }).join('')) : el._text; },
      appendChild: function (c) { c.parentNode = el; el.children.push(c); return c; },
      append: function () { for (let i = 0; i < arguments.length; i++) el.appendChild(arguments[i]); },
      insertBefore: function (n, r) { n.parentNode = el; const i = el.children.indexOf(r); if (i >= 0) el.children.splice(i, 0, n); else el.children.push(n); return n; },
      replaceChildren: function () { el.children.forEach(function (c) { c.parentNode = null; }); el.children.length = 0; },
      remove: function () { if (el._id) byId.delete(el._id); if (el.parentNode) el.parentNode.children = el.parentNode.children.filter(function (c) { return c !== el; }); el.parentNode = null; },
      setAttribute: function (k, v) { el.attrs[k] = String(v); },
      getAttribute: function (k) { return Object.prototype.hasOwnProperty.call(el.attrs, k) ? el.attrs[k] : null; },
      removeAttribute: function (k) { delete el.attrs[k]; },
      closest: function () { return null; },
      getBoundingClientRect: function () { return el._rectFn ? el._rectFn() : { top: 0, bottom: 80, height: 80, left: 0, right: 320, width: 320 }; },
      focus: function () {},
      addEventListener: function (t, fn) { (listeners[t] = listeners[t] || []).push(fn); },
      removeEventListener: function (t, fn) { listeners[t] = (listeners[t] || []).filter(function (f) { return f !== fn; }); },
      dispatchEvent: function (ev) { (listeners[ev.type] || []).forEach(function (fn) { fn(ev); }); if (ev.type === 'click' && typeof el.onclick === 'function') el.onclick(ev); },
      click: function () { el.dispatchEvent({ type: 'click', target: el }); }
    };
    el.querySelectorAll = function (sel) {
      const out = [];
      const parts = String(sel).split(',').map(function (s) { return s.trim(); }).filter(Boolean);
      const matchOne = function (n, s) {
        if (s === '.mes') return String(n.className).split(/\s+/).includes('mes');
        if (s === '.mes_text') return String(n.className).split(/\s+/).includes('mes_text');
        if (s === '.custom-okh-line[data-who]') return String(n.className).split(/\s+/).includes('custom-okh-line') && n.attrs['data-who'] !== undefined;
        if (s === '.okh-line[data-who]') return String(n.className).split(/\s+/).includes('okh-line') && n.attrs['data-who'] !== undefined;
        if (s === 'img.on') return n.tagName === 'IMG' && n.classList.contains('on');
        if (s === 'img') return n.tagName === 'IMG';
        return false;
      };
      const walk = function (n) {
        if (!n || !n.children) return;
        for (let i = 0; i < n.children.length; i++) {
          const c = n.children[i];
          if (c && c.nodeType === 1 && parts.some(function (p) { return matchOne(c, p); })) out.push(c);
          walk(c);
        }
      };
      walk(el);
      return out;
    };
    el.querySelector = function (sel) { return el.querySelectorAll(sel)[0] || null; };
    return el;
  }

  const headEl = mkEl('head'), bodyEl = mkEl('body'), chatEl = mkEl('div');
  chatEl.id = 'chat';
  chatEl.scrollHeight = 2600;
  chatEl.clientHeight = 600;
  Object.defineProperty(chatEl, 'scrollTop', { get: function () { return scrollTopSim; }, set: function (v) { scrollTopSim = v; } });
  chatEl._rectFn = function () { return { top: 0, bottom: 600, height: 600, left: 0, right: 400, width: 400 }; };
  bodyEl.appendChild(chatEl);
  const doc = {
    documentElement: mkEl('html'), head: headEl, body: bodyEl, hidden: false,
    createElement: mkEl, getElementById: function (id) { return byId.get(id) || null; },
    querySelectorAll: function (sel) { return bodyEl.querySelectorAll(sel); },
    querySelector: function (sel) { return bodyEl.querySelector(sel); },
    addEventListener: function () {}, removeEventListener: function () {}
  };

  function mkMes(id, isUser, baseY, height, lineSpecs, rawText) {
    const m = mkEl('div');
    m.className = 'mes';
    m.setAttribute('mesid', String(id));
    m.setAttribute('is_user', isUser ? 'true' : 'false');
    m._rectFn = function () { return { top: baseY - scrollTopSim, bottom: baseY + height - scrollTopSim, height: height, left: 0, right: 380, width: 380 }; };
    const t = mkEl('div');
    t.className = 'mes_text';
    t._rectFn = m._rectFn;
    if (rawText) t.appendChild({ nodeType: 3, nodeValue: rawText, textContent: rawText });
    (lineSpecs || []).forEach(function (sp, idx) {
      const ln = mkEl('span');
      ln.className = 'okh-line';
      ln.setAttribute('data-who', sp.who);
      ln.setAttribute('data-emo', sp.emo);
      ln._rectFn = function () { return { top: baseY + 20 + idx * 40 - scrollTopSim, bottom: baseY + 50 + idx * 40 - scrollTopSim, height: 30, left: 0, right: 360, width: 360 }; };
      ln.appendChild({ nodeType: 3, nodeValue: sp.text, textContent: sp.text });
      t.appendChild(ln);
    });
    m.appendChild(t);
    return m;
  }

  // 初始构造 0 楼 r1 + 1 楼用户 + 2 楼已入 r2（但先停在顶部 0 楼检验 D74 不提前剧透）
  const floorStates = {
    0: { _act: 1, _realm: 'r1', _route: { closing: false }, rmb: 8600 },
    1: null,
    2: { _act: 2, _realm: 'r2', _route: { closing: false }, rmb: 8600 }
  };
  const chatArr = [
    { is_user: false, mes: '妮丝：[微笑]“哥哥，往左边一点。”' },
    { is_user: true, mes: '切入新的一幕。' },
    { is_user: false, mes: '🕰 10:15 ｜ 第七特护病房\n妮丝：[微笑]“哥哥，你回来啦。”' }
  ];
  chatEl.appendChild(mkMes(0, false, 0, 120, [{ who: 'c1', emo: '微笑', text: '妮丝：[微笑]“哥哥，往左边一点。”' }]));
  chatEl.appendChild(mkMes(1, true, 700, 80, [], '切入新的一幕。'));
  chatEl.appendChild(mkMes(2, false, 820, 160, [{ who: 'c1', emo: '微笑', text: '妮丝：[微笑]“哥哥，你回来啦。”' }], '🕰 10:15 ｜ 第七特护病房\n'));

  const fakeWin = {
    document: doc, navigator: { userAgent: 'node-v09-f4' }, innerWidth: 1280, innerHeight: 800,
    matchMedia: function () { return { matches: false, addEventListener: function () {}, removeEventListener: function () {} }; },
    getComputedStyle: function (el) { return { overflowY: el === chatEl ? 'auto' : 'visible' }; },
    localStorage: { _m: {}, getItem: function (k) { return Object.prototype.hasOwnProperty.call(this._m, k) ? this._m[k] : null; }, setItem: function (k, v) { this._m[k] = String(v); }, removeItem: function (k) { delete this._m[k]; } },
    requestAnimationFrame: function (fn) { rafQueue.push(fn); return rafQueue.length; }, cancelAnimationFrame: function () {},
    setTimeout: function (fn) { fn(); return 1; }, clearTimeout: function () {}, setInterval: function () { return 1; }, clearInterval: function () {},
    addEventListener: function () {}, removeEventListener: function () {}, dispatchEvent: function () {},
    CustomEvent: function (t, init) { this.type = t; this.detail = init && init.detail; }, Event: function (t) { this.type = t; },
    MutationObserver: function (cb) { fakeWin._moCb = cb; return { observe: function () {}, disconnect: function () {} }; },
    SillyTavern: {
      getContext: function () {
        return {
          characterId: 0, chatId: 'v09_f4_stream_chat', name1: '哥哥', chat: chatArr, chatMetadata: {},
          characters: [{ name: cardJson.data.name, data: { extensions: cardJson.data.extensions } }],
          eventSource: {
            on: function (t, fn) { (hostBus[t] = hostBus[t] || []).push(fn); },
            removeListener: function (t, fn) { hostBus[t] = (hostBus[t] || []).filter(function (f) { return f !== fn; }); }
          },
          eventTypes: { CHAT_CHANGED: 'CHAT_CHANGED', GENERATION_STARTED: 'GENERATION_STARTED', GENERATION_ENDED: 'GENERATION_ENDED', GENERATION_STOPPED: 'GENERATION_STOPPED', MESSAGE_RECEIVED: 'MESSAGE_RECEIVED', MESSAGE_SWIPED: 'MESSAGE_SWIPED', MESSAGE_EDITED: 'MESSAGE_EDITED', MESSAGE_DELETED: 'MESSAGE_DELETED' },
          setExtensionPrompt: function () {}
        };
      }
    },
    __OKH_STATE__: {
      version: '1.0.0-v09',
      getFloorState: function (id) {
        return Object.prototype.hasOwnProperty.call(floorStates, id) ? floorStates[id] : null;
      },
      getUiOverlay: function (maxId) {
        const cap = Number.isInteger(maxId) ? maxId : (chatArr.length - 1);
        for (let fid = cap; fid >= 0; fid--) {
          if (floorStates[fid]) {
            const st = floorStates[fid];
            return st._realm === 'r2'
              ? { silver: 1200, economy: { realm: 'r2', rmb: st.rmb, rmbCents: st.rmb * 100, moneyText: st.rmb.toLocaleString('en-US') + ' 元', specialFunds: [] } }
              : { silver: 1200, economy: { realm: 'r1', silver: 1200, moneyText: '12 金 00 银', specialFunds: [] } };
          }
        }
        return { silver: 1200, economy: { realm: 'r1', silver: 1200, moneyText: '12 金 00 银', specialFunds: [] } };
      },
      getEconomySummary: function (maxId) { return this.getUiOverlay(maxId).economy; },
      listVisibleMemories: function () { return { items: [], canUndo: false }; },
      getBookmarks: function () { return []; }
    }
  };
  fakeWin.window = fakeWin; fakeWin.parent = fakeWin;

  const uiBox = {
    window: fakeWin, document: doc, OKH: { CSS: '' },
    Object: Object, Array: Array, String: String, Number: Number, Boolean: Boolean, RegExp: RegExp, Math: Math,
    Set: Set, Map: Map, Promise: Promise, JSON: JSON, Date: Date, Uint8Array: Uint8Array, TextDecoder: TextDecoder, encodeURIComponent: encodeURIComponent
  };
  vm.createContext(uiBox);
  for (const mod of UI_MODULES) vm.runInContext(fs.readFileSync(path.join(SRC, mod), 'utf8'), uiBox, { filename: mod });

  // 监测 setActiveRealm 调用序列，捕捉哪怕单帧瞬态闪回 r1 的缺陷
  const realmSwitches = [];
  const origCreateAssetIndex = uiBox.OKH.assets.createAssetIndex;
  const r1PoseSet = new Set();
  uiBox.OKH.assets.createAssetIndex = function (bundle, winRef) {
    const idx = origCreateAssetIndex(bundle, winRef);
    for (const who of ['c1', 'c2', 'c3', 'c4']) {
      for (const pk of ['daily', 'playful', 'shy', 'serious', 'displeased', 'downcast']) {
        const s1 = idx.pose(who, pk);
        if (s1) r1PoseSet.add(s1);
        const sW = idx.pose(who, pk, 'winter');
        if (sW) r1PoseSet.add(sW);
      }
    }
    const origSet = idx.setActiveRealm;
    idx.setActiveRealm = function (next) {
      realmSwitches.push(next);
      return origSet(next);
    };
    return idx;
  };

  const hostProbe = uiBox.OKH.host.createHost();
  const flush = async function () {
    for (let i = 0; i < 3; i++) await Promise.resolve();
    while (rafQueue.length) rafQueue.shift()();
  };
  const visTxt = function (n) { if (!n || n.hidden) return ''; return (n._text || '') + (n.children || []).map(visTxt).join('\n'); };
  const findBtns = function (n, acc) { const o = acc || []; if (n.tagName === 'BUTTON') o.push(n); (n.children || []).forEach(function (c) { findBtns(c, o); }); return o; };
  const activeStageSrcs = function () {
    return doc.getElementById('okh-stage').querySelectorAll('img.on').map(function (im) { return im.src; }).filter(Boolean);
  };

  uiBox.OKH.mount();
  await flush();

  // 9A. D74 防剧透：停在顶部 0 楼（未揭示 2 楼 r2）时，readRealm(0) 与 activeRealm 均严格保持 r1，严禁偷看未来楼层
  assert.equal(hostProbe.readRealm(0).realm, 'r1', 'D74: readRealm(0) 严禁越界偷看 2 楼 r2');
  assert.equal(hostProbe.readRealm(1).realm, 'r1', 'D74: readRealm(1) 向下回溯至 0 楼仍应为 r1');
  assert.equal(fakeWin.__OKH_UI__.getActiveRealm(), 'r1', '未揭示 2 楼前舞台必须停留在 r1');
  assert.ok(activeStageSrcs().every(function (s) { return r1PoseSet.has(s); }), '未揭示 r2 前舞台应展示西幻立绘');

  // 9B. 滚动揭示 2 楼进入 r2 后，清空切换计数并校验 r2 立绘、场景与随身 4 件套就位
  scrollTopSim = 800;
  fakeWin.__OKH_UI__.refresh();
  await flush();
  assert.equal(fakeWin.__OKH_UI__.getActiveRealm(), 'r2');
  const r2SrcAt2 = activeStageSrcs();
  assert.ok(r2SrcAt2.length > 0 && r2SrcAt2.every(function (s) { return !r1PoseSet.has(s); }), '进入 r2 后舞台须展示现代立绘');
  realmSwitches.length = 0;

  // 9C. 玩家发送 3 楼用户消息（is_user=true，getFloorState(3)===null）：readRealm(3) 稳定回溯 2 楼 r2，零闪回
  chatArr.push({ is_user: true, mes: '我把刚买回来的草莓小蛋糕放在床头柜上。' });
  floorStates[3] = null;
  chatEl.appendChild(mkMes(3, true, 1020, 80, [], '我把刚买回来的草莓小蛋糕放在床头柜上。'));
  scrollTopSim = 1000;
  assert.equal(hostProbe.readRealm(3).realm, 'r2', 'F4: 用户楼 3 须向下回溯 2 楼稳定返回 r2');
  if (fakeWin._moCb) fakeWin._moCb();
  await flush();
  assert.equal(fakeWin.__OKH_UI__.getActiveRealm(), 'r2');
  assert.equal(realmSwitches.includes('r1'), false, 'F4: 玩家刚发用户楼时严禁向 r1 瞬时闪回');
  assert.ok(activeStageSrcs().every(function (s) { return !r1PoseSet.has(s); }), 'F4: 用户楼后舞台仍应保持现代立绘');

  // 9D. 4 楼 AI 流式输出三阶段（尚未落库，getFloorState(4)===null）
  // 阶段 1：仅 <wave_plan> 思考块，可见正文为空
  chatArr.push({ is_user: false, mes: '<wave_plan>规划本轮剧情：先让妮丝看到蛋糕笑起来，暂不提霜叶谷旧事</wave_plan>' });
  floorStates[4] = null;
  const mes4 = mkMes(4, false, 1140, 120, [], '<wave_plan>规划本轮剧情：先让妮丝看到蛋糕笑起来，暂不提霜叶谷旧事</wave_plan>');
  chatEl.appendChild(mes4);
  scrollTopSim = 1200;
  assert.equal(hostProbe.readRealm(4).realm, 'r2', 'F4: 流式未落库 4 楼须向下回溯 2 楼稳定返回 r2');
  (hostBus.GENERATION_STARTED || []).forEach(function (fn) { fn(); });
  if (fakeWin._moCb) fakeWin._moCb();
  await flush();
  assert.equal(fakeWin.__OKH_UI__.getActiveRealm(), 'r2', 'F4 阶段 1（仅 <wave_plan>）须保持 r2');
  assert.equal(realmSwitches.includes('r1'), false, 'F4 阶段 1 严禁出现 r1 闪回');
  assert.ok(activeStageSrcs().length > 0 && activeStageSrcs().every(function (s) { return !r1PoseSet.has(s); }), 'F4 阶段 1 舞台必须保持现代立绘');
  const dock = doc.getElementById('okh-dock');
  findBtns(dock).find(function (b) { return b.getAttribute('aria-label') === '随身'; }).click();
  const bagStage1 = visTxt(dock);
  assert.ok(bagStage1.includes('床头小黄铜怀表') && bagStage1.includes('个人生活费账户'), 'F4 阶段 1 随身 4 件套须稳定留在 r2');

  // 阶段 2：流式输出半句台词（尚未闭合、未落库）
  chatArr[4].mes = '<wave_plan>规划完成</wave_plan>\n妮丝：[开心]“哇，是草莓';
  const t4 = mes4.querySelector('.mes_text');
  t4.replaceChildren();
  t4.appendChild({ nodeType: 3, nodeValue: chatArr[4].mes, textContent: chatArr[4].mes });
  if (fakeWin._moCb) fakeWin._moCb();
  await flush();
  assert.equal(fakeWin.__OKH_UI__.getActiveRealm(), 'r2', 'F4 阶段 2（半句流式）须保持 r2');
  assert.equal(realmSwitches.includes('r1'), false, 'F4 阶段 2 严禁出现 r1 闪回');
  assert.ok(activeStageSrcs().length > 0 && activeStageSrcs().every(function (s) { return !r1PoseSet.has(s); }), 'F4 阶段 2 舞台必须保持现代立绘');

  // 9E. MESSAGE_SWIPED 触发换版重生成（会重置 maxRevealedNumericId = 0 且 4 楼无状态）-> 单次探针后仍须零闪回 r1
  (hostBus.MESSAGE_SWIPED || []).forEach(function (fn) { fn(4); });
  await flush();
  assert.equal(fakeWin.__OKH_UI__.getActiveRealm(), 'r2', 'F4: MESSAGE_SWIPED 重生成瞬间须保持 r2');
  assert.equal(realmSwitches.includes('r1'), false, 'F4: MESSAGE_SWIPED 重置揭示游标瞬间严禁闪回 r1');
  assert.ok(activeStageSrcs().length > 0 && activeStageSrcs().every(function (s) { return !r1PoseSet.has(s); }), 'F4: 换版重生成瞬间舞台必须保持现代立绘');

  // 阶段 3：流式完成并落库（rmb 扣款 42 -> 8558）
  chatArr[4].mes = '<wave_plan>规划完成</wave_plan>\n妮丝：[开心]“哇，是草莓小蛋糕！”';
  floorStates[4] = { _act: 2, _realm: 'r2', _route: { closing: false }, rmb: 8558 };
  t4.replaceChildren();
  const ln4 = mkEl('span');
  ln4.className = 'okh-line';
  ln4.setAttribute('data-who', 'c1');
  ln4.setAttribute('data-emo', '开心');
  ln4._rectFn = function () { return { top: 1160 - scrollTopSim, bottom: 1190 - scrollTopSim, height: 30, left: 0, right: 360, width: 360 }; };
  ln4.appendChild({ nodeType: 3, nodeValue: '妮丝：[开心]“哇，是草莓小蛋糕！”', textContent: '妮丝：[开心]“哇，是草莓小蛋糕！”' });
  t4.appendChild(ln4);
  (hostBus.MESSAGE_RECEIVED || []).forEach(function (fn) { fn(4); });
  (hostBus.GENERATION_ENDED || []).forEach(function (fn) { fn(); });
  await flush();
  assert.equal(fakeWin.__OKH_UI__.getActiveRealm(), 'r2');
  assert.equal(realmSwitches.includes('r1'), false, 'F4 全程（用户楼 → 流式三阶段 → 换版 → 落库）严禁发生任何一次 r1 闪回');
  assert.ok(activeStageSrcs().length > 0 && activeStageSrcs().every(function (s) { return !r1PoseSet.has(s); }), 'F4 阶段 3 落库后须稳定呈现现代立绘');
  assert.ok(visTxt(dock).includes('8,558 元'), 'F4 落库后 r2 个人生活费须实时更新为 8,558 元');

  fakeWin.__OKH_UI__.stop();
  console.log('9/9 F4 流式传输 r2 零闪回（用户楼回溯 + <wave_plan>/半句/完整三阶段 + MESSAGE_SWIPED 零回跳 + D74 防剧透）全部通过');
}

async function runV09Tests() {
  await _testGroup1ConsentAndYield();
  await _testGroup2BatchCapCooldownAndStaleBranch();
  await _testGroup3FailurePreserveAndOffDemand();
  _testGroup4MultiModelAndPresetCompat();
  await _testGroup5AuthorPanelV09Enhancements();
  _testGroup6ComplianceGates();
  await _testGroup7FullMountWatchAndDomIsolation();
  await _testGroup8TtTavernFieldFixes();
  await _testGroup9F4StreamingR2Stability();
}

if (require.main === module) {
  runV09Tests().catch(function (err) {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { runV09Tests: runV09Tests };
