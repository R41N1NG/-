/**
 * @module      sm_adapter
 * @updated     2026-12-25 00:06
 * @status      active
 * @reason      协调宿主与变量扩展生命周期，加固事件楼号解析、上游父楼换版/改字级联溯源校验与状态更新广播，防止空参误判0楼及下游残留失效分支状态
 * @deps        sm_locator, sm_store, sm_schema, sm_rules
 * @provides    { createCoordinator, mountLive }
 */
(function (root) {
  'use strict';

  const NS = root.OKH_SM || (root.OKH_SM = {});
  const CARD_TITLE_PREFIX = '霜叶谷的初雪';
  // 48 = 仅在内存保留最近 48 条校验诊断记录，供作者定位非法更新且不写入聊天存档
  const MAX_DIAGNOSTICS = 48;

  /**
   * 严格解析明确的非负整数楼号（拒绝 null、空串与布尔值被 Number() 隐式转成 0 楼，兼容数字字符串与事件载荷对象）
   */
  function _parseExplicitFloorId(raw) {
    if (typeof raw === 'number') {
      return (Number.isInteger(raw) && raw >= 0) ? raw : -1;
    }
    if (typeof raw === 'string' && /^\d+$/.test(raw.trim())) {
      return Number(raw.trim());
    }
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      const nested = raw.message_id !== undefined ? raw.message_id : raw.messageId;
      return (typeof nested === 'number' || typeof nested === 'string') ? _parseExplicitFloorId(nested) : -1;
    }
    return -1;
  }

  function _resolveHostWindow(localWin) {
    try {
      if (localWin && localWin.parent && localWin.parent !== localWin && localWin.parent.document) {
        return localWin.parent;
      }
    } catch (err) {
      // 跨域隔离环境安全退回当前窗口
    }
    return localWin;
  }

  function _createLiveHostEnv(localWin) {
    const hostWin = _resolveHostWindow(localWin);
    const th = (localWin && localWin.TavernHelper) || (hostWin && hostWin.TavernHelper) || null;

    function getContext() {
      try {
        return (hostWin && hostWin.SillyTavern && typeof hostWin.SillyTavern.getContext === 'function')
          ? hostWin.SillyTavern.getContext()
          : null;
      } catch (err) {
        return null;
      }
    }

    function isOurCard() {
      const context = getContext();
      if (!context || context.groupId) return false;
      const cid = context.characterId;
      if (cid === undefined || cid === null || cid === '') return false;
      const ch = context.characters ? context.characters[cid] : null;
      if (!ch) return false;
      const ext = ch.data && ch.data.extensions;
      if (ext && (ext.okh_state || ext.okh_ui)) return true;
      return String(ch.name || '').indexOf(CARD_TITLE_PREFIX) === 0 ||
        String(ch.avatar || '').indexOf(CARD_TITLE_PREFIX) === 0;
    }

    function getScope() {
      const context = getContext();
      if (!context) return '';
      const charPart = (context.characterId !== undefined && context.characterId !== null && context.characterId !== '')
        ? String(context.characterId)
        : CARD_TITLE_PREFIX;
      const chatPart = String(context.chatId || context.chat_id || 'default');
      return charPart + '::' + chatPart;
    }

    function getChat() {
      const context = getContext();
      return (context && Array.isArray(context.chat)) ? context.chat : null;
    }

    function readMessageVars(messageId, swipeId) {
      const chat = getChat();
      const msg = (chat && chat[messageId]) ? chat[messageId] : null;
      if (!msg) return {};
      const activeSwipe = Number.isInteger(msg.swipe_id) ? msg.swipe_id : 0;
      if (th && typeof th.getVariables === 'function' && swipeId === activeSwipe) {
        try {
          const res = th.getVariables({ type: 'message', message_id: messageId });
          if (res && typeof res === 'object') return res;
        } catch (err) {
          // 助手接口异常时退回原消息 variables 槽位直读
        }
      }
      if (Array.isArray(msg.variables) && msg.variables[swipeId] && typeof msg.variables[swipeId] === 'object') {
        return msg.variables[swipeId];
      }
      return {};
    }

    function _requestHostSave() {
      const context = getContext();
      if (!context) return;
      const saveFn = context.saveChatConditional || context.saveChatDebounced || context.saveChat;
      if (typeof saveFn === 'function') {
        try { saveFn.call(context); } catch (err) { /* 离线环境忽略存盘异常 */ }
      }
    }

    function _canWriteRawMessage(msg, swipeId) {
      if (!msg || Boolean(msg.is_system) || Boolean(msg.is_hidden) || Boolean(msg.is_user)) return false;
      const activeSwipe = Number.isInteger(msg.swipe_id) ? msg.swipe_id : 0;
      return swipeId === activeSwipe;
    }

    function writeMessageVars(messageId, swipeId, nextContainer) {
      const chat = getChat();
      const msg = (chat && chat[messageId]) ? chat[messageId] : null;
      if (!_canWriteRawMessage(msg, swipeId)) return false;
      // 严禁传 'latest'，必须传明确非负整数 messageId，杜绝末尾有系统消息时写错楼层
      if (th && typeof th.replaceVariables === 'function') {
        try {
          th.replaceVariables(nextContainer, { type: 'message', message_id: messageId });
          return true;
        } catch (err) {
          // 退回消息层槽位持久化
        }
      }
      if (!Array.isArray(msg.variables)) msg.variables = [];
      msg.variables[swipeId] = NS.store.cloneValue(nextContainer);
      _requestHostSave();
      return true;
    }

    function onHostEvent(eventName, handler) {
      const context = getContext();
      const src = context && context.eventSource;
      const types = context && (context.eventTypes || context.event_types);
      const key = (types && types[eventName]) || eventName;
      if (!src || !key || typeof src.on !== 'function') return function () {};
      src.on(key, handler);
      return function () {
        try {
          const offFn = src.removeListener || src.off;
          if (typeof offFn === 'function') offFn.call(src, key, handler);
        } catch (err) { /* 卸载时宿主已释放则忽略 */ }
      };
    }

    function onHelperEvent(eventName, handler) {
      const evOn = (localWin && localWin.eventOn) || (th && th.eventOn) || null;
      const evOff = (localWin && localWin.eventRemoveListener) || (th && th.eventRemoveListener) || null;
      if (typeof evOn !== 'function') return function () {};
      try {
        const stopHandle = evOn(eventName, handler);
        if (typeof stopHandle === 'function') return stopHandle;
        if (stopHandle && typeof stopHandle.stop === 'function') {
          return function () { stopHandle.stop(); };
        }
        return function () {
          if (typeof evOff === 'function') evOff(eventName, handler);
        };
      } catch (err) {
        return function () {};
      }
    }

    function notifyUpdated(detail) {
      if (!hostWin || typeof hostWin.dispatchEvent !== 'function' || typeof hostWin.CustomEvent !== 'function') return;
      try {
        hostWin.dispatchEvent(new hostWin.CustomEvent('okh:state-updated', { detail: detail || null }));
      } catch (err) { /* 离线无 DOM 事件构造器时静默忽略 */ }
    }

    return {
      hostWin: hostWin, isOurCard: isOurCard, getScope: getScope, getChat: getChat,
      readMessageVars: readMessageVars, writeMessageVars: writeMessageVars,
      onHostEvent: onHostEvent, onHelperEvent: onHelperEvent, notifyUpdated: notifyUpdated
    };
  }

  /**
   * 创建状态协调器实例（可注入模拟宿主以在无头 Node 环境验证全部真机存取与并发竞态路径）
   * @param {Object} hostEnv
   * @returns {Object}
   */
  function createCoordinator(hostEnv) {
    const locator = NS.locator;
    const store = NS.store;
    const schema = NS.schema;
    const rules = NS.rules;

    const diagnostics = [];
    const offs = [];
    let eventsBound = false;
    let reconciling = false;
    let stopped = false;

    function _emitUpdated(messageId, status) {
      if (typeof hostEnv.notifyUpdated === 'function') {
        hostEnv.notifyUpdated({ scope: hostEnv.getScope(), messageId: messageId, status: status });
      }
    }

    function _recordDiag(entry) {
      diagnostics.push(Object.assign({ ts: Date.now() }, entry));
      if (diagnostics.length > MAX_DIAGNOSTICS) {
        diagnostics.splice(0, diagnostics.length - MAX_DIAGNOSTICS);
      }
    }

    function _prevUserTextOf(chat, targetMessageId) {
      for (let i = targetMessageId - 1; i >= 0; i--) {
        const info = locator.inspectFloor(chat, i);
        if (!info.ok) continue;
        return info.isUser ? info.text : '';
      }
      return '';
    }

    function _buildFloorCtx(chat, scope, floor) {
      return {
        chatScope: scope, messageId: floor.messageId, swipeId: floor.swipeId,
        digest: floor.digest, text: floor.text, prevUserText: _prevUserTextOf(chat, floor.messageId)
      };
    }

    function _writeFloorState(scope, floor, stateVal) {
      return store.writeSlotNamespace(hostEnv, {
        chatScope: scope,
        messageId: floor.messageId,
        swipeId: floor.swipeId,
        expectedDigest: floor.digest,
        namespaceKey: schema.NAMESPACE_KEY,
        value: stateVal
      });
    }

    function _readOwnFloorState(scope, floor) {
      const slot = store.readSlotContainer(hostEnv, floor.messageId, floor.swipeId);
      const raw = slot.ok && slot.container ? slot.container[schema.NAMESPACE_KEY] : null;
      if (!raw) return null;
      const mig = schema.migrateState(raw, scope, floor);
      if (!mig.validScope || !mig.state) return null;
      const meta = mig.state._meta;
      const matchOwn = meta.messageId === floor.messageId && meta.swipeId === floor.swipeId && meta.digest === floor.digest;
      return matchOwn ? mig.state : null;
    }

    function _matchesParentMeta(meta, parentFloor) {
      if (!parentFloor) return meta.parentMessageId === -1;
      if (meta.parentMessageId !== parentFloor.messageId || meta.parentSwipeId !== parentFloor.swipeId) {
        return false;
      }
      // 兼容旧档空 parentDigest，一旦记录父楼指纹则须与当前活动父楼严格一致
      return !meta.parentDigest || meta.parentDigest === parentFloor.digest;
    }

    /**
     * 沿上游有效助手楼逐级溯源校核：若任一上游父楼已切换分支、编辑改字或删楼位移，下游旧快照立即判失效（不破坏原槽位，切回原分支可无损恢复）
     */
    function _hasIntactLineage(chat, scope, startFloor, startState) {
      let curFloor = startFloor;
      let curState = startState;
      while (curFloor.messageId > 0) {
        const parentFloor = locator.locateParentAssistantFloor(chat, curFloor.messageId);
        if (!_matchesParentMeta(curState._meta, parentFloor)) return false;
        if (!parentFloor) return true;
        const parentState = _readOwnFloorState(scope, parentFloor);
        if (!parentState) return false;
        curFloor = parentFloor;
        curState = parentState;
      }
      return true;
    }

    function _readCurrentFloorIntact(chat, scope, floor) {
      const own = _readOwnFloorState(scope, floor);
      return (own && _hasIntactLineage(chat, scope, floor, own)) ? own : null;
    }

    function _collectUnanchoredAncestors(chat, scope, targetMessageId) {
      const missing = [];
      let cursor = targetMessageId - 1;
      while (cursor >= 0) {
        const pFloor = locator.locateLatestAssistantFloor(chat, cursor);
        if (!pFloor) break;
        const pIntact = _readCurrentFloorIntact(chat, scope, pFloor);
        if (pIntact) return { baseState: pIntact, missingFloors: missing };
        if (pFloor.messageId > 0) missing.push(pFloor);
        cursor = pFloor.messageId - 1;
      }
      const floor0 = locator.inspectFloor(chat, 0);
      const initBase = schema.createInitialState({
        chatScope: scope, messageId: 0, swipeId: floor0.ok ? floor0.swipeId : 0, digest: floor0.ok ? floor0.digest : ''
      });
      return { baseState: initBase, missingFloors: missing };
    }

    /**
     * 读取不晚于指定楼号的可信父状态（自底向上补齐中间未建档的父助手楼基线，确保全链路分支与指纹均受锚定保护）
     */
    function _resolveTrustedParentState(chat, scope, targetMessageId) {
      const chain = _collectUnanchoredAncestors(chat, scope, targetMessageId);
      let running = chain.baseState;
      for (let i = chain.missingFloors.length - 1; i >= 0; i--) {
        const mf = chain.missingFloors[i];
        const inherited = rules.inheritFloorState(running, _buildFloorCtx(chat, scope, mf));
        _writeFloorState(scope, mf, inherited);
        running = inherited;
      }
      return running;
    }

    function _reuseOrMigrateZeroState(scope, floor0, rawExisting) {
      const mig = schema.migrateState(rawExisting, scope, floor0);
      if (!mig.validScope) {
        _recordDiag({ code: 'WARN_CROSS_CHAT_ISOLATED', messageId: 0, detail: '隔离非本聊天残留变量并重新初始化' });
        return null;
      }
      if (!mig.changed) return { ok: true, status: 'already_initialized', initialized: false, state: mig.state };
      const upRes = _writeFloorState(scope, floor0, mig.state);
      if (upRes.ok) _emitUpdated(0, 'migrated');
      return { ok: upRes.ok, status: upRes.ok ? 'migrated' : upRes.reason, initialized: false, state: mig.state };
    }

    /**
     * 幂等初始化当前聊天 0 楼活动分支（已有同作用域状态时零写入、零重置；跨聊天脏引用自动隔离重建）
     */
    function ensureInitialized() {
      if (stopped || !hostEnv.isOurCard()) return { ok: false, status: 'inactive' };
      const scope = hostEnv.getScope();
      const chat = hostEnv.getChat();
      if (!scope || !Array.isArray(chat) || chat.length === 0) return { ok: false, status: 'empty_chat' };
      const check0 = locator.isWritableAssistantFloor(chat, 0);
      if (!check0.ok) return { ok: false, status: check0.reason };
      const floor0 = check0.floor;
      const existingSlot = store.readSlotContainer(hostEnv, 0, floor0.swipeId);
      const rawExisting = existingSlot.ok && existingSlot.container ? existingSlot.container[schema.NAMESPACE_KEY] : undefined;
      if (rawExisting !== undefined) {
        const reused = _reuseOrMigrateZeroState(scope, floor0, rawExisting);
        if (reused) return reused;
      }
      const initVal = schema.createInitialState({ chatScope: scope, messageId: 0, swipeId: floor0.swipeId, digest: floor0.digest });
      const writeRes = _writeFloorState(scope, floor0, initVal);
      if (writeRes.ok) _emitUpdated(0, 'initialized');
      return { ok: writeRes.ok, status: writeRes.ok ? 'initialized' : writeRes.reason, initialized: writeRes.ok, state: initVal };
    }

    function _precheckTargetFloor(targetMessageId, options, currentScope) {
      if (options.expectedScope && options.expectedScope !== currentScope) {
        _recordDiag({ code: 'ERR_CHAT_SCOPE_MISMATCH', messageId: targetMessageId, detail: '迟到回调所属聊天与当前聊天不符' });
        return { ok: false, status: 'chat_scope_mismatch', errors: [{ code: 'ERR_CHAT_SCOPE_MISMATCH', path: '$' }] };
      }
      ensureInitialized();
      const chat = hostEnv.getChat();
      const targetCheck = locator.isWritableAssistantFloor(chat, targetMessageId);
      if (!targetCheck.ok) {
        _recordDiag({ code: 'ERR_INVALID_TARGET_FLOOR', messageId: targetMessageId, detail: targetCheck.reason });
        return {
          ok: false,
          status: targetCheck.reason,
          errors: [{ code: 'ERR_INVALID_TARGET_FLOOR', path: String(targetMessageId), detail: targetCheck.reason }]
        };
      }
      const floor = targetCheck.floor;
      if (Number.isInteger(options.expectedSwipeId) && options.expectedSwipeId !== floor.swipeId) {
        _recordDiag({ code: 'ERR_SWIPE_CHANGED', messageId: targetMessageId, detail: '目标分支在写入前已切换' });
        return { ok: false, status: 'swipe_changed', errors: [{ code: 'ERR_SWIPE_CHANGED', path: '$' }] };
      }
      if (typeof options.expectedDigest === 'string' && options.expectedDigest && options.expectedDigest !== floor.digest) {
        _recordDiag({ code: 'ERR_DIGEST_CHANGED', messageId: targetMessageId, detail: '目标正文在写入前已被编辑' });
        return { ok: false, status: 'digest_changed', errors: [{ code: 'ERR_DIGEST_CHANGED', path: '$' }] };
      }
      return { ok: true, chat: chat, floor: floor };
    }

    function _shouldPersistVerdict(curIntactState, verdict, mode) {
      if (!curIntactState) return true;
      return Boolean(verdict.applied || mode === 'reconcile');
    }

    function _resolveBaseForTarget(chat, scope, floor) {
      if (floor.messageId === 0) {
        return schema.createInitialState({ chatScope: scope, messageId: 0, swipeId: floor.swipeId, digest: floor.digest });
      }
      return _resolveTrustedParentState(chat, scope, floor.messageId);
    }

    /**
     * 对明确目标楼层校验并写入更新补丁（拒绝系统尾楼、玩家楼、跨聊天迟到回调与越权字段）
     */
    function applyPatch(targetMessageId, rawPatch, opts) {
      const options = (opts && typeof opts === 'object') ? opts : {};
      if (stopped || !hostEnv.isOurCard()) {
        return { ok: false, status: 'inactive', errors: [] };
      }
      const currentScope = hostEnv.getScope();
      const pre = _precheckTargetFloor(targetMessageId, options, currentScope);
      if (!pre.ok) return pre;

      const floor = pre.floor;
      const parentState = _resolveBaseForTarget(pre.chat, currentScope, floor);
      const curIntact = _readCurrentFloorIntact(pre.chat, currentScope, floor);
      const verdict = rules.validateAndApplyPatch(parentState, rawPatch, _buildFloorCtx(pre.chat, currentScope, floor), {
        mode: options.mode || 'patch',
        token: options.token,
        c1Confirmed: Boolean(options.c1Confirmed),
        currentFloorState: curIntact
      });

      for (let i = 0; i < verdict.errors.length; i++) {
        _recordDiag(Object.assign({ messageId: floor.messageId, swipeId: floor.swipeId }, verdict.errors[i]));
      }
      if (verdict.status === 'duplicate_ignored' || !_shouldPersistVerdict(curIntact, verdict, options.mode)) {
        return { ok: verdict.errors.length === 0, status: verdict.status, applied: false, state: verdict.nextState, errors: verdict.errors };
      }

      const writeRes = _writeFloorState(currentScope, floor, verdict.nextState);
      if (!writeRes.ok) {
        _recordDiag({ code: 'ERR_STORE_WRITE', messageId: floor.messageId, detail: writeRes.reason });
        return { ok: false, status: writeRes.reason, applied: false, state: parentState, errors: verdict.errors };
      }
      _emitUpdated(floor.messageId, verdict.status);
      return {
        ok: verdict.errors.length === 0 || verdict.applied,
        status: verdict.status, applied: verdict.applied, state: verdict.nextState, errors: verdict.errors
      };
    }

    /**
     * 对外部变量扩展已改写的楼层执行整表对账清洗（剥离未知根键、还原被整表覆盖的 _ 受保护字段与越权破限值）
     */
    function reconcileFloor(targetMessageId) {
      if (reconciling || stopped || !hostEnv.isOurCard()) {
        return { ok: false, status: 'skipped' };
      }
      const chat = hostEnv.getChat();
      const explicitId = _parseExplicitFloorId(targetMessageId);
      const targetFloor = explicitId >= 0
        ? locator.inspectFloor(chat, explicitId)
        : locator.locateLatestAssistantFloor(chat);
      if (!targetFloor || !targetFloor.ok || targetFloor.isUser) {
        return { ok: false, status: 'no_valid_assistant_floor' };
      }
      const slot = store.readSlotContainer(hostEnv, targetFloor.messageId, targetFloor.swipeId);
      const candidate = slot.ok && slot.container ? slot.container[schema.NAMESPACE_KEY] : null;
      if (candidate === undefined || candidate === null) {
        return applyPatch(targetFloor.messageId, null);
      }
      reconciling = true;
      try {
        return applyPatch(targetFloor.messageId, candidate, { mode: 'reconcile' });
      } finally {
        reconciling = false;
      }
    }

    function getFloorState(messageId, includeProtected) {
      if (!hostEnv.isOurCard()) return null;
      const scope = hostEnv.getScope();
      const chat = hostEnv.getChat();
      const info = locator.inspectFloor(chat, messageId);
      if (!info.ok || info.isUser) return null;
      const intact = _readCurrentFloorIntact(chat, scope, info);
      if (!intact) return null;
      return includeProtected ? store.cloneValue(intact) : schema.projectPublicView(intact);
    }

    function _findLatestIntactState(maxMessageId) {
      if (!hostEnv.isOurCard()) return null;
      ensureInitialized();
      const chat = hostEnv.getChat();
      if (!Array.isArray(chat) || !chat.length) return null;
      let cursor = Number.isInteger(maxMessageId) ? Math.min(chat.length - 1, maxMessageId) : (chat.length - 1);
      while (cursor >= 0) {
        const floor = locator.locateLatestAssistantFloor(chat, cursor);
        if (!floor) break;
        const full = getFloorState(floor.messageId, true);
        if (full) return full;
        cursor = floor.messageId - 1;
      }
      return null;
    }

    /**
     * 读取截至 maxMessageId（适配 D74 已揭示游标）的最新有效公开状态，自动跳过末尾系统楼与未落盘修订
     */
    function getEffectiveState(maxMessageId) {
      if (!hostEnv.isOurCard()) return null;
      const found = _findLatestIntactState(maxMessageId);
      if (found) return schema.projectPublicView(found);
      const scope = hostEnv.getScope();
      return scope ? schema.projectPublicView(schema.createInitialState({ chatScope: scope })) : null;
    }

    function getTrace(maxMessageId) {
      const found = _findLatestIntactState(maxMessageId);
      return (found && found._meta) ? store.cloneValue(found._meta) : null;
    }

    function _onFloorChanged(rawId) {
      if (stopped || !hostEnv.isOurCard()) return;
      ensureInitialized();
      const chat = hostEnv.getChat();
      const explicitId = _parseExplicitFloorId(rawId);
      const target = explicitId >= 0
        ? locator.inspectFloor(chat, explicitId)
        : locator.locateLatestAssistantFloor(chat);
      if (!target || !target.ok || target.isUser) return;
      if (target.messageId === 0) {
        ensureInitialized();
        return;
      }
      if (!getFloorState(target.messageId, true)) {
        // 新抵达、切换到尚未建档的备用分支、或上游/本楼编辑导致溯源链失效时，自动从可信父楼重建继承快照
        applyPatch(target.messageId, null);
      }
    }

    function _onHelperUpdateEnded(firstArg, secondArg) {
      const idFromSecond = _parseExplicitFloorId(secondArg);
      const resolvedId = idFromSecond >= 0 ? idFromSecond : _parseExplicitFloorId(firstArg);
      reconcileFloor(resolvedId >= 0 ? resolvedId : undefined);
    }

    function bindEvents() {
      if (eventsBound || stopped) {
        ensureInitialized();
        return;
      }
      eventsBound = true;
      if (typeof hostEnv.onHostEvent === 'function') {
        offs.push(hostEnv.onHostEvent('CHAT_CHANGED', function () { ensureInitialized(); }));
        offs.push(hostEnv.onHostEvent('MESSAGE_RECEIVED', _onFloorChanged));
        offs.push(hostEnv.onHostEvent('MESSAGE_SWIPED', _onFloorChanged));
        offs.push(hostEnv.onHostEvent('MESSAGE_EDITED', _onFloorChanged));
        offs.push(hostEnv.onHostEvent('MESSAGE_DELETED', function () { ensureInitialized(); }));
      }
      if (typeof hostEnv.onHelperEvent === 'function') {
        offs.push(hostEnv.onHelperEvent('mag_variable_initialized', function () { ensureInitialized(); }));
        offs.push(hostEnv.onHelperEvent('mag_variable_update_ended', _onHelperUpdateEnded));
      }
      ensureInitialized();
    }

    function stop() {
      stopped = true;
      while (offs.length) {
        const fn = offs.pop();
        if (typeof fn === 'function') fn();
      }
    }

    function getUiOverlay(maxMessageId) {
      const found = _findLatestIntactState(maxMessageId);
      return found ? schema.projectUiOverlay(found) : null;
    }

    return {
      version: '0.4.0-a03',
      ensureInitialized: ensureInitialized, applyPatch: applyPatch, reconcileFloor: reconcileFloor,
      getFloorState: getFloorState, getEffectiveState: getEffectiveState, getUiOverlay: getUiOverlay,
      getTrace: getTrace, getDiagnostics: function () { return store.cloneValue(diagnostics); },
      bindEvents: bindEvents, stop: stop
    };
  }

  /**
   * 在酒馆真实脚本环境中热插拔挂载（先清理旧实例监听再绑定新闭包，严禁顶层 return 拦截死锁）
   */
  function mountLive() {
    const localWin = typeof window !== 'undefined' ? window : root;
    const hostWin = _resolveHostWindow(localWin);
    if (hostWin && hostWin.__OKH_STATE__ && typeof hostWin.__OKH_STATE__.stop === 'function') {
      try { hostWin.__OKH_STATE__.stop(); } catch (err) { /* 旧实例卸载容错 */ }
    }
    const env = _createLiveHostEnv(localWin);
    const coordinator = createCoordinator(env);
    coordinator.bindEvents();
    if (hostWin) {
      hostWin.__OKH_STATE__ = coordinator;
    }
    if (localWin && typeof localWin.addEventListener === 'function') {
      localWin.addEventListener('pagehide', function () { coordinator.stop(); }, { once: true });
    }
    return coordinator;
  }

  NS.adapter = Object.freeze({
    createCoordinator: createCoordinator,
    mountLive: mountLive
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
