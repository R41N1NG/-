/**
 * @module      hosp_app_adapter
 * @updated     2026-12-12 10:12
 * @status      active
 * @reason      实现酒馆事件钩子与事务协调器，贯通生成前世界书/台账同步、收楼原子结算、重roll/删楼回滚、胶囊直通与热插拔先stop后挂载生命周期
 * @deps        HOSP_CORE_STORE, HOSP_APP_DATA, HOSP_APP_PARSE, HOSP_APP_RULES, HOSP_APP_WORLDBOOK, HOSP_APP_LEDGER
 * @provides    { createAdapter, installGlobalAdapter }
 */
(function (root) {
  'use strict';

  var STORE = root.HOSP_CORE_STORE || (typeof require === 'function' ? require('../core/hosp_core_store.js') : null);
  var DATA = root.HOSP_APP_DATA || (typeof require === 'function' ? require('./hosp_app_data.js') : null);
  var PARSE = root.HOSP_APP_PARSE || (typeof require === 'function' ? require('./hosp_app_parse.js') : null);
  var RULES = root.HOSP_APP_RULES || (typeof require === 'function' ? require('./hosp_app_rules.js') : null);
  var WORLDBOOK = root.HOSP_APP_WORLDBOOK || (typeof require === 'function' ? require('./hosp_app_worldbook.js') : null);
  var LEDGER = root.HOSP_APP_LEDGER || (typeof require === 'function' ? require('./hosp_app_ledger.js') : null);

  /**
   * 创建宿主协调器实例（兼顾 TT 酒馆真机桥接与无头 Node 自动化测试）
   * @param {Object} options { storage, preinjectedPacks, host }
   */
  function createAdapter(options) {
    var opts = options || {};
    var packs = Array.isArray(opts.preinjectedPacks) ? opts.preinjectedPacks : [];
    var host = opts.host || {};
    var store = STORE.createStore({
      initialFactory: DATA.buildInitialWorld,
      migrateFn: DATA.migrateWorld,
      storage: opts.storage
    });

    var activeChatId = 'default';
    var listeners = [];
    var unbindFns = [];
    var stopped = false;

    function _emit(chatId, eventType, extra) {
      var view = getDisplayState(chatId);
      for (var i = 0; i < listeners.length; i++) {
        try {
          listeners[i](view, eventType, extra || null);
        } catch (_) {
          // 单个前端监听异常不得阻断中控主数据流
        }
      }
    }

    /**
     * 供前端 HUD 读取的只读展示视图（严格锁定 displayRealm，杜绝换界当楼提前穿帮）
     */
    function getDisplayState(chatId) {
      var cid = chatId || activeChatId;
      var w = store.getState(cid);
      var viewRealm = w.displayRealm;
      return Object.freeze({
        chatId: cid,
        displayRealm: viewRealm,
        pendingShift: w.realm !== w.displayRealm,
        act: w.act,
        loc: w.loc,
        period: w.period,
        watch: w.watch,
        bond: w.nise.bond,
        stageLabel: RULES.getBondStageLabel(w.nise.bond, viewRealm),
        fantasyVital: w.nise.fantasyVital,
        modernStable: w.nise.modernStable,
        gulanAlert: w.clinic.gulanAlert,
        bpm: RULES.calcClinicalBpm(w),
        lastMed: w.clinic.lastMed,
        archiveChecked: w.clinic.archiveChecked
      });
    }

    function getRawState(chatId) {
      return store.getState(chatId || activeChatId);
    }

    function subscribe(fn) {
      if (typeof fn !== 'function') return function () {};
      listeners.push(fn);
      return function () {
        var idx = listeners.indexOf(fn);
        if (idx >= 0) listeners.splice(idx, 1);
      };
    }

    /**
     * 生成前钩子：同步动态世界书 + 生成 depth=0 台账（必要时拼入自定义书降级条目）
     */
    function onBeforeGenerate(chatId, recentMessages) {
      var cid = chatId || activeChatId;
      activeChatId = cid;
      var world = store.getState(cid);
      var wbResult = WORLDBOOK.syncChatWorldbook(world, packs, host.worldbook, recentMessages);
      var ledgerText = LEDGER.buildLedger(world);
      var promptPayload = wbResult.fallbackText
        ? wbResult.fallbackText + '\n\n' + ledgerText
        : ledgerText;

      if (typeof host.injectPrompt === 'function') {
        host.injectPrompt('hosp_ledger', promptPayload, { position: 'in_chat', depth: 0, role: 'system' });
      }
      return {
        world: world,
        worldbook: wbResult,
        ledger: ledgerText,
        promptPayload: promptPayload
      };
    }

    /**
     * 收到 AI 回复后的原子结算事务：解析失败或存储写入失败时原状态与检查点分毫不改
     */
    function onMessageReceived(chatId, messageIndex, replyText) {
      var cid = chatId || activeChatId;
      activeChatId = cid;
      var before = store.getState(cid);
      var parsed;
      try {
        parsed = PARSE.parseStatusBlock(replyText, before.realm);
      } catch (err) {
        return {
          ok: false,
          error: err.message || String(err),
          world: before,
          updatedText: replyText,
          diagnostics: ['parse_rejected']
        };
      }

      var settled = RULES.settleTurn(before, parsed);
      var committed;
      try {
        committed = store.commitTurn(cid, messageIndex, settled.nextWorld, {
          didShift: settled.didShift,
          renderRealm: settled.renderSnapshot.r
        });
      } catch (storeErr) {
        return {
          ok: false,
          error: storeErr.message || String(storeErr),
          world: store.getState(cid),
          updatedText: replyText,
          diagnostics: ['commit_failed_atomic_preserved']
        };
      }

      var wbResult = WORLDBOOK.syncChatWorldbook(committed, packs, host.worldbook, [replyText]);
      var updatedText = parsed.found
        ? PARSE.upsertEmbeddedSnapshot(replyText, settled.renderSnapshot)
        : replyText;

      if (typeof host.updateMessageText === 'function' && updatedText !== replyText) {
        host.updateMessageText(messageIndex, updatedText);
      }

      _emit(cid, 'turn_committed', { messageIndex: messageIndex, didShift: settled.didShift });
      return {
        ok: true,
        world: committed,
        renderSnapshot: settled.renderSnapshot,
        didShift: settled.didShift,
        updatedText: updatedText,
        worldbook: wbResult,
        diagnostics: (parsed.diagnostics || []).concat(settled.diagnostics || [])
      };
    }

    /**
     * 重生成（Swipe）或编辑某楼：先无损回滚到 messageIndex - 1，再按新文本重新结算
     */
    function onSwipeOrEdit(chatId, messageIndex, newReplyText) {
      var cid = chatId || activeChatId;
      store.rollbackTo(cid, Number(messageIndex) - 1);
      return onMessageReceived(cid, messageIndex, newReplyText);
    }

    /**
     * 删除尾部楼层：回滚至最新保留楼层并立即同步卸载未达标世界书
     */
    function onMessageDeleted(chatId, remainingLastIndex) {
      var cid = chatId || activeChatId;
      activeChatId = cid;
      var restored = store.rollbackTo(cid, remainingLastIndex);
      var wbResult = WORLDBOOK.syncChatWorldbook(restored, packs, host.worldbook, []);
      _emit(cid, 'rolled_back', { remainingLastIndex: remainingLastIndex });
      return { ok: true, world: restored, worldbook: wbResult };
    }

    /**
     * 切换聊天会话：隔离载入目标会话存档并同步世界书
     */
    function onChatChanged(newChatId) {
      activeChatId = String(newChatId || 'default');
      var loaded = store.load(activeChatId);
      var wbResult = WORLDBOOK.syncChatWorldbook(loaded, packs, host.worldbook, []);
      _emit(activeChatId, 'chat_changed', null);
      return { ok: true, world: loaded, worldbook: wbResult };
    }

    /**
     * 前端怀表胶囊结构化动作直通引擎（零自然语言正则猜词）
     */
    function runLocalAction(chatId, action) {
      var cid = chatId || activeChatId;
      var before = store.getState(cid);
      var res = RULES.applyLocalAction(before, action);
      if (!res.ok) {
        return { ok: false, reason: res.reason, toast: res.toast || '', world: before };
      }
      var committed = store.saveState(cid, res.nextWorld);
      _emit(cid, 'local_action', { action: action, toast: res.toast });
      return { ok: true, toast: res.toast, world: committed, diagnostics: res.diagnostics };
    }

    function mount(eventBus) {
      if (stopped) return;
      if (!eventBus || typeof eventBus.on !== 'function') return;
      var bind = function (evt, handler) {
        eventBus.on(evt, handler);
        unbindFns.push(function () {
          if (typeof eventBus.off === 'function') eventBus.off(evt, handler);
        });
      };
      bind('GENERATION_STARTED', function (ctx) {
        onBeforeGenerate(ctx && ctx.chatId, ctx && ctx.recentMessages);
      });
      bind('MESSAGE_RECEIVED', function (ctx) {
        if (ctx) onMessageReceived(ctx.chatId, ctx.messageIndex, ctx.text);
      });
      bind('MESSAGE_SWIPED', function (ctx) {
        if (ctx) onSwipeOrEdit(ctx.chatId, ctx.messageIndex, ctx.text);
      });
      bind('MESSAGE_EDITED', function (ctx) {
        if (ctx) onSwipeOrEdit(ctx.chatId, ctx.messageIndex, ctx.text);
      });
      bind('MESSAGE_DELETED', function (ctx) {
        if (ctx) onMessageDeleted(ctx.chatId, ctx.remainingLastIndex);
      });
      bind('CHAT_CHANGED', function (ctx) {
        onChatChanged(ctx && ctx.chatId);
      });
    }

    function stop() {
      stopped = true;
      for (var i = 0; i < unbindFns.length; i++) {
        try { unbindFns[i](); } catch (_) {}
      }
      unbindFns = [];
      listeners = [];
    }

    return Object.freeze({
      getDisplayState: getDisplayState,
      getRawState: getRawState,
      listCheckpoints: function (cid) { return store.listCheckpoints(cid || activeChatId); },
      subscribe: subscribe,
      onBeforeGenerate: onBeforeGenerate,
      onMessageReceived: onMessageReceived,
      onSwipeOrEdit: onSwipeOrEdit,
      onMessageDeleted: onMessageDeleted,
      onChatChanged: onChatChanged,
      runLocalAction: runLocalAction,
      mount: mount,
      stop: stop
    });
  }

  /**
   * 热插拔全局安装器：先调用旧实例 stop() 清理监听，再挂载新实例（严禁顶层 return 死锁）
   */
  function installGlobalAdapter(options, eventBus) {
    if (root.HOSP_ACTIVE_ADAPTER && typeof root.HOSP_ACTIVE_ADAPTER.stop === 'function') {
      root.HOSP_ACTIVE_ADAPTER.stop();
    }
    var instance = createAdapter(options);
    if (eventBus) instance.mount(eventBus);
    root.HOSP_ACTIVE_ADAPTER = instance;
    return instance;
  }

  var api = Object.freeze({
    createAdapter: createAdapter,
    installGlobalAdapter: installGlobalAdapter
  });

  root.HOSP_APP_ADAPTER = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
