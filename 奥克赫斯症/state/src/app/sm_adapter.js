/**
 * @module      sm_adapter
 * @updated     2026-12-25 21:00
 * @status      active
 * @reason      1.1.0 接入第 20 模块 sm_flow：暴露怀表故事桥与心声/灵感开关 API、扩展 getUiOverlay 档案投影并接通单楼自动流转补丁
 * @deps        sm_locator, sm_store, sm_inject, sm_schema, sm_crystal, sm_memory, sm_economy, sm_diary, sm_events, sm_story, sm_calibrate, sm_resume, sm_parse, sm_flow, sm_rules, sm_lore, sm_guard, sm_env
 * @provides    { createCoordinator, mountLive }
 */
(function (root) {
  'use strict';

  const NS = root.OKH_SM || (root.OKH_SM = {});
  // 48 = 仅在内存保留最近 48 条校验诊断记录，供作者定位非法更新且不写入聊天存档
  const MAX_DIAGNOSTICS = 48;

  /**
   * 严格解析明确的非负整数楼号（拒绝 null、空串与布尔值被 Number() 隐式转成 0 楼，兼容数字字符串与事件载荷对象）
   */
  function _parseExplicitFloorId(raw) {
    if (typeof raw === 'number') return (Number.isInteger(raw) && raw >= 0) ? raw : -1;
    if (typeof raw === 'string' && /^\d+$/.test(raw.trim())) return Number(raw.trim());
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      const nested = raw.message_id !== undefined ? raw.message_id : raw.messageId;
      return (typeof nested === 'number' || typeof nested === 'string') ? _parseExplicitFloorId(nested) : -1;
    }
    return -1;
  }

  /**
   * 创建状态与请求隔离协调器实例（可注入模拟宿主以在无头 Node 环境验证全部真机存取、反向注入与并发竞态路径）
   */
  function createCoordinator(hostEnv) {
    const locator = NS.locator, store = NS.store, schema = NS.schema, rules = NS.rules;
    const diagnostics = [], offs = [], bootTimers = [];
    const snapshotBackup = Object.create(null), adoptedOrigins = Object.create(null);
    let asyncEpoch = 1, allowExternalReconcile = true;
    let hostEventsBound = false, helperEventsBound = false, reconciling = false, stopped = false;

    function _bumpAsyncEpoch() { asyncEpoch++; }
    function _backupKey(scope, floor) { return [scope, floor.messageId, floor.swipeId, floor.digest].join('|'); }
    function _emitUpdated(messageId, status) { if (typeof hostEnv.notifyUpdated === 'function') hostEnv.notifyUpdated({ scope: hostEnv.getScope(), messageId: messageId, status: status }); }
    function _recordDiag(entry) { diagnostics.push(Object.assign({ ts: Date.now() }, entry)); if (diagnostics.length > MAX_DIAGNOSTICS) diagnostics.splice(0, diagnostics.length - MAX_DIAGNOSTICS); }
    function _prevUserTextOf(chat, targetMessageId) {
      for (let i = targetMessageId - 1; i >= 0; i--) { const info = locator.inspectFloor(chat, i); if (info.ok) return info.isUser ? info.text : ''; }
      return '';
    }
    function _buildFloorCtx(chat, scope, floor) {
      const rawMsg = Array.isArray(chat) ? chat[floor.messageId] : null;
      const extra = (rawMsg && rawMsg.extra && typeof rawMsg.extra === 'object') ? rawMsg.extra : {};
      return {
        chatScope: scope, messageId: floor.messageId, swipeId: floor.swipeId,
        digest: floor.digest, chainDigest: locator.computeAssistantChainDigest(chat, floor.messageId),
        text: floor.text, prevUserText: _prevUserTextOf(chat, floor.messageId),
        audience: (rawMsg && rawMsg.audience) || extra.audience || '',
        relayedToUser: Boolean((rawMsg && (rawMsg.relayedToUser || rawMsg.relayed_to_user)) || extra.relayed_to_user)
      };
    }
    function _writeFloorState(scope, floor, stateVal) {
      const split = schema.splitStorageSlots(stateVal), extra = {};
      extra[schema.INTERNAL_META_KEY] = split.internalMeta;
      const res = store.writeSlotNamespace(hostEnv, {
        chatScope: scope, messageId: floor.messageId, swipeId: floor.swipeId,
        expectedDigest: floor.digest, namespaceKey: schema.NAMESPACE_KEY,
        value: split.publicData, extraEntries: extra
      });
      if (res.ok) snapshotBackup[_backupKey(scope, floor)] = store.cloneValue(stateVal);
      return res;
    }

    function _matchesOriginFloorZero(chat, currentScope, originScope) {
      if (adoptedOrigins[currentScope] === originScope) return true;
      const f0 = locator.inspectFloor(chat, 0);
      if (!f0.ok) return false;
      const s0 = store.readSlotContainer(hostEnv, 0, f0.swipeId);
      const m0 = s0.ok ? schema.mergeStorageSlots(s0.container) : null;
      return Boolean(m0 && m0._meta && m0._meta.digest === f0.digest && m0._meta.chatScope === originScope);
    }
    /**
     * 识别酒馆“创建分支(/branch)”或重命名导入产生的合法派生多楼存档（单楼全新空白开场不采纳异源变量，严格隔离跨聊天残留）
     */
    function _isAdoptableBranchedState(chat, currentScope, floor, merged) {
      if (!Array.isArray(chat) || chat.length < 2 || !merged || !merged._meta) return false;
      const meta = merged._meta;
      if (!meta.chatScope || meta.chatScope === currentScope) return false;
      if (meta.messageId !== floor.messageId || meta.swipeId !== floor.swipeId || meta.digest !== floor.digest) return false;
      const matched = meta.chainDigest
        ? (meta.chainDigest === locator.computeAssistantChainDigest(chat, floor.messageId))
        : _matchesOriginFloorZero(chat, currentScope, meta.chatScope);
      if (matched) adoptedOrigins[currentScope] = meta.chatScope;
      return matched;
    }
    function _readOwnFloorState(scope, floor) {
      const slot = store.readSlotContainer(hostEnv, floor.messageId, floor.swipeId);
      let merged = slot.ok ? schema.mergeStorageSlots(slot.container) : null;
      if (!merged) return null;
      if (_isAdoptableBranchedState(hostEnv.getChat(), scope, floor, merged)) { merged = store.cloneValue(merged); merged._meta.chatScope = scope; }
      const mig = schema.migrateState(merged, scope, floor);
      if (!mig.validScope || !mig.state) return null;
      const meta = mig.state._meta;
      return (meta.messageId === floor.messageId && meta.swipeId === floor.swipeId && meta.digest === floor.digest) ? mig.state : null;
    }
    function _matchesParentMeta(meta, parentFloor) {
      if (!parentFloor) return meta.parentMessageId === -1;
      if (meta.parentMessageId !== parentFloor.messageId || meta.parentSwipeId !== parentFloor.swipeId) return false;
      return !meta.parentDigest || meta.parentDigest === parentFloor.digest;
    }
    function _hasIntactLineage(chat, scope, startFloor, startState) {
      if (startState._meta && startState._meta.chainDigest) {
        return startState._meta.chainDigest === locator.computeAssistantChainDigest(chat, startFloor.messageId);
      }
      let curFloor = startFloor, curState = startState;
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
      return {
        baseState: schema.createInitialState({
          chatScope: scope, messageId: 0, swipeId: floor0.ok ? floor0.swipeId : 0,
          digest: floor0.ok ? floor0.digest : '', chainDigest: locator.computeAssistantChainDigest(chat, 0)
        }),
        missingFloors: missing
      };
    }
    function _composeTextAutoPatch(parentState, floorCtx, shouldLogDiag) {
      if (NS.flow) return NS.flow.composeAutoFloorPatch(parentState, floorCtx, shouldLogDiag, _logVerdictErrors);
      if (floorCtx.messageId < 1) return null;
      const varRes = NS.parse ? NS.parse.parseVariableBlock(floorCtx.text, parentState) : { patch: null, diagnostics: [] };
      if (shouldLogDiag) _logVerdictErrors(floorCtx, varRes.diagnostics);
      return varRes.patch || null;
    }
    function _resolveTrustedParentState(chat, scope, targetMessageId) {
      const chain = _collectUnanchoredAncestors(chat, scope, targetMessageId);
      const f0 = locator.inspectFloor(chat, 0), st0 = f0.ok ? _readOwnFloorState(scope, f0) : null;
      let running = st0 ? NS.calibrate.replayAnchoredCalibrations(chain.baseState, st0, f0) : chain.baseState;
      for (let i = chain.missingFloors.length - 1; i >= 0; i--) {
        const mf = chain.missingFloors[i], fCtx = _buildFloorCtx(chat, scope, mf);
        let rebuilt = rules.validateAndApplyPatch(running, _composeTextAutoPatch(running, fCtx, false), fCtx).nextState;
        if (st0 && NS.calibrate) rebuilt = NS.calibrate.replayAnchoredCalibrations(rebuilt, st0, mf);
        _writeFloorState(scope, mf, rebuilt);
        running = rebuilt;
      }
      return running;
    }
    function _hasDualSlotsReady(container) {
      return Boolean(container && container[schema.NAMESPACE_KEY] && container[schema.INTERNAL_META_KEY] && !container[schema.NAMESPACE_KEY]._meta);
    }

    function _reuseOrMigrateZeroState(chat, scope, floor0, container) {
      let merged = schema.mergeStorageSlots(container);
      if (_isAdoptableBranchedState(chat, scope, floor0, merged)) { merged = store.cloneValue(merged); merged._meta.chatScope = scope; }
      const mig = schema.migrateState(merged, scope, floor0);
      if (!mig.validScope) { _recordDiag({ code: 'WARN_CROSS_CHAT_ISOLATED', messageId: 0, detail: '隔离非本聊天残留变量并重新初始化' }); return null; }
      const expectedChain0 = locator.computeAssistantChainDigest(chat, 0);
      if (mig.state._meta.digest !== floor0.digest) return null;
      const chainUpdated = mig.state._meta.chainDigest !== expectedChain0;
      if (chainUpdated) mig.state._meta.chainDigest = expectedChain0;
      if (!mig.changed && !chainUpdated && _hasDualSlotsReady(container) && container[schema.INTERNAL_META_KEY]._meta.chatScope === scope) {
        snapshotBackup[_backupKey(scope, floor0)] = store.cloneValue(mig.state);
        return { ok: true, status: 'already_initialized', initialized: false, state: mig.state };
      }
      const upRes = _writeFloorState(scope, floor0, mig.state);
      if (upRes.ok) _emitUpdated(0, 'migrated');
      return { ok: upRes.ok, status: upRes.ok ? 'migrated' : upRes.reason, initialized: false, state: mig.state };
    }
    function ensureInitialized() {
      if (stopped || !hostEnv.isOurCard()) return { ok: false, status: 'inactive' };
      const scope = hostEnv.getScope(), chat = hostEnv.getChat();
      if (!scope || !Array.isArray(chat) || !chat.length) return { ok: false, status: 'empty_chat' };
      const check0 = locator.isWritableAssistantFloor(chat, 0);
      if (!check0.ok) return { ok: false, status: check0.reason };
      const floor0 = check0.floor, existingSlot = store.readSlotContainer(hostEnv, 0, floor0.swipeId);
      if (existingSlot.ok && schema.mergeStorageSlots(existingSlot.container) !== null) {
        const reused = _reuseOrMigrateZeroState(chat, scope, floor0, existingSlot.container);
        if (reused) return reused;
      }
      const initVal = schema.createInitialState({ chatScope: scope, messageId: 0, swipeId: floor0.swipeId, digest: floor0.digest, chainDigest: locator.computeAssistantChainDigest(chat, 0) });
      const writeRes = _writeFloorState(scope, floor0, initVal);
      if (writeRes.ok) _emitUpdated(0, 'initialized');
      return { ok: writeRes.ok, status: writeRes.ok ? 'initialized' : writeRes.reason, initialized: writeRes.ok, state: initVal };
    }
    function createUpdateTicket(targetMessageId) {
      if (stopped || !hostEnv.isOurCard()) return null;
      const chat = hostEnv.getChat(), check = locator.isWritableAssistantFloor(chat, targetMessageId);
      if (!check.ok) return null;
      const f = check.floor;
      return { epoch: asyncEpoch, chatScope: hostEnv.getScope(), messageId: f.messageId, swipeId: f.swipeId, digest: f.digest, chainDigest: locator.computeAssistantChainDigest(chat, f.messageId) };
    }
    function _isValidTicket(ticket, currentScope, chat, floor) {
      if (!ticket || typeof ticket !== 'object' || ticket.epoch !== asyncEpoch || ticket.chatScope !== currentScope) return false;
      if (ticket.messageId !== floor.messageId || ticket.swipeId !== floor.swipeId || ticket.digest !== floor.digest) return false;
      return ticket.chainDigest === locator.computeAssistantChainDigest(chat, floor.messageId);
    }
    function _precheckTargetFloor(targetMessageId, options, currentScope) {
      if (options.expectedScope && options.expectedScope !== currentScope) {
        _recordDiag({ code: 'ERR_CHAT_SCOPE_MISMATCH', messageId: targetMessageId, detail: '迟到回调所属聊天与当前聊天不符' });
        return { ok: false, status: 'chat_scope_mismatch', errors: [{ code: 'ERR_CHAT_SCOPE_MISMATCH', path: '$' }] };
      }
      ensureInitialized();
      const chat = hostEnv.getChat(), targetCheck = locator.isWritableAssistantFloor(chat, targetMessageId);
      if (!targetCheck.ok) {
        _recordDiag({ code: 'ERR_INVALID_TARGET_FLOOR', messageId: targetMessageId, detail: targetCheck.reason });
        return { ok: false, status: targetCheck.reason, errors: [{ code: 'ERR_INVALID_TARGET_FLOOR', path: String(targetMessageId), detail: targetCheck.reason }] };
      }
      const floor = targetCheck.floor;
      if (options.ticket !== undefined && !_isValidTicket(options.ticket, currentScope, chat, floor)) {
        _recordDiag({ code: 'ERR_STALE_ASYNC_TICKET', messageId: targetMessageId, detail: '异步凭据因中途取消、换版、删改或切聊天已失效' });
        return { ok: false, status: 'stale_async_ticket', errors: [{ code: 'ERR_STALE_ASYNC_TICKET', path: '$' }] };
      }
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
      return !curIntactState || Boolean(verdict.applied || mode === 'reconcile');
    }
    function _resolveBaseForTarget(chat, scope, floor) {
      if (floor.messageId === 0) {
        return schema.createInitialState({
          chatScope: scope, messageId: 0, swipeId: floor.swipeId,
          digest: floor.digest, chainDigest: locator.computeAssistantChainDigest(chat, 0)
        });
      }
      return _resolveTrustedParentState(chat, scope, floor.messageId);
    }
    function _logVerdictErrors(floor, errs) {
      for (let i = 0; i < errs.length; i++) _recordDiag(Object.assign({ messageId: floor.messageId, swipeId: floor.swipeId }, errs[i]));
    }
    function applyPatch(targetMessageId, rawPatch, opts) {
      const options = (opts && typeof opts === 'object') ? opts : {};
      if (stopped || !hostEnv.isOurCard()) return { ok: false, status: 'inactive', errors: [] };
      const currentScope = hostEnv.getScope(), pre = _precheckTargetFloor(targetMessageId, options, currentScope);
      if (!pre.ok) return pre;
      const floor = pre.floor, parentState = _resolveBaseForTarget(pre.chat, currentScope, floor);
      const curIntact = _readCurrentFloorIntact(pre.chat, currentScope, floor);
      const verdict = rules.validateAndApplyPatch(parentState, rawPatch, _buildFloorCtx(pre.chat, currentScope, floor), {
        mode: options.mode || 'patch', token: options.token, c1Confirmed: Boolean(options.c1Confirmed), currentFloorState: curIntact
      });
      _logVerdictErrors(floor, verdict.errors);
      if (verdict.status === 'duplicate_ignored' || !_shouldPersistVerdict(curIntact, verdict, options.mode)) {
        return { ok: verdict.errors.length === 0, status: verdict.status, applied: false, state: verdict.nextState, errors: verdict.errors };
      }
      const writeRes = _writeFloorState(currentScope, floor, verdict.nextState);
      if (!writeRes.ok) {
        _recordDiag({ code: 'ERR_STORE_WRITE', messageId: floor.messageId, detail: writeRes.reason });
        return { ok: false, status: writeRes.reason, applied: false, state: parentState, errors: verdict.errors };
      }
      _emitUpdated(floor.messageId, verdict.status);
      return { ok: verdict.errors.length === 0 || verdict.applied, status: verdict.status, applied: verdict.applied, state: verdict.nextState, errors: verdict.errors };
    }
    /**
     * 受控写入经正文实证核实的场域、幕次与证据门禁转移（随楼分支持久化，换版或回退时随分支无损撤回）
     */
    function applyRouteTransition(targetMessageId, transitionSpec, opts) {
      const options = (opts && typeof opts === 'object') ? opts : {};
      if (stopped || !hostEnv.isOurCard()) return { ok: false, status: 'inactive', errors: [] };
      const currentScope = hostEnv.getScope(), pre = _precheckTargetFloor(targetMessageId, options, currentScope);
      if (!pre.ok) return pre;
      const floor = pre.floor, curIntact = _readCurrentFloorIntact(pre.chat, currentScope, floor);
      const baseState = curIntact || _resolveBaseForTarget(pre.chat, currentScope, floor);
      const verdict = rules.applyTrustedRouteTransition(baseState, transitionSpec, _buildFloorCtx(pre.chat, currentScope, floor));
      _logVerdictErrors(floor, verdict.errors);
      if (!verdict.applied && curIntact) {
        return { ok: verdict.ok, status: verdict.ok ? 'noop' : 'rejected', applied: false, state: verdict.nextState, errors: verdict.errors };
      }
      const writeRes = _writeFloorState(currentScope, floor, verdict.nextState);
      if (!writeRes.ok) {
        _recordDiag({ code: 'ERR_STORE_WRITE', messageId: floor.messageId, detail: writeRes.reason });
        return { ok: false, status: writeRes.reason, applied: false, state: baseState, errors: verdict.errors };
      }
      _emitUpdated(floor.messageId, 'route_updated');
      return { ok: verdict.ok, status: verdict.applied ? 'route_updated' : 'rejected', applied: verdict.applied, state: verdict.nextState, errors: verdict.errors };
    }

    function _buildAutoFloorPatch(chat, scope, targetFloor) {
      if (targetFloor.messageId < 1) return null;
      const parentState = _resolveBaseForTarget(chat, scope, targetFloor);
      return _composeTextAutoPatch(parentState, _buildFloorCtx(chat, scope, targetFloor), true);
    }

    function _enrichReconcileCandidate(chat, scope, targetFloor, candidate, fromEvent) {
      const parentState = _resolveBaseForTarget(chat, scope, targetFloor);
      const fCtx = _buildFloorCtx(chat, scope, targetFloor);
      // 当正文自身含有内联 <UpdateVariable> 时，以可信父楼+内联块唯一真源校准，杜绝外部 MVU 原地二次叠加或中文别名建脏键
      if (fromEvent && NS.parse && NS.parse.hasVariableBlock(targetFloor.text)) {
        const inlineNext = rules.validateAndApplyPatch(parentState, _composeTextAutoPatch(parentState, fCtx, false), fCtx).nextState;
        return schema.projectPublicView(inlineNext);
      }
      if (!NS.crystal || targetFloor.messageId < 1 || !candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
        return candidate;
      }
      const candStatus = candidate.crystal && candidate.crystal.status;
      if (candStatus !== undefined && candStatus !== parentState.crystal.status) return candidate;
      const autoPatch = NS.crystal.buildAutoCrystalPatch(parentState, fCtx);
      return autoPatch ? Object.assign({}, candidate, autoPatch) : candidate;
    }

    function _extractInternalMetaObj(container) {
      const box = container && typeof container === 'object' ? container[schema.INTERNAL_META_KEY] : null;
      return (box && box._meta && typeof box._meta === 'object') ? box._meta : null;
    }

    function _isStaleExternalContainer(chat, scope, targetFloor, slotContainer, rawHint) {
      const meta = _extractInternalMetaObj(rawHint) || _extractInternalMetaObj(slotContainer);
      if (!meta) return false;
      if (_isAdoptableBranchedState(chat, scope, targetFloor, schema.mergeStorageSlots(slotContainer))) return false;
      if (meta.chatScope !== scope || meta.messageId !== targetFloor.messageId || meta.swipeId !== targetFloor.swipeId) return true;
      return Boolean(meta.digest && meta.digest !== targetFloor.digest);
    }

    function _restoreAfterStaleOverwrite(chat, scope, targetFloor) {
      _recordDiag({ code: 'WARN_STALE_ASYNC_RESTORED', messageId: targetFloor.messageId, detail: '拦截跨聊天或跨分支迟到变量覆写并还原当前有效版' });
      const backed = snapshotBackup[_backupKey(scope, targetFloor)];
      if (backed) {
        _writeFloorState(scope, targetFloor, backed);
        _emitUpdated(targetFloor.messageId, 'stale_async_restored');
        return { ok: false, status: 'stale_async_restored', applied: false, state: store.cloneValue(backed), errors: [] };
      }
      return applyPatch(targetFloor.messageId, _buildAutoFloorPatch(chat, scope, targetFloor));
    }

    function _hasUnpermittedEventDrift(scope, targetFloor, slotContainer, fromEvent) {
      if (!fromEvent || allowExternalReconcile) return false;
      const backed = snapshotBackup[_backupKey(scope, targetFloor)];
      if (!backed || !slotContainer || !slotContainer[schema.NAMESPACE_KEY]) return false;
      return JSON.stringify(slotContainer[schema.NAMESPACE_KEY]) !== JSON.stringify(schema.projectPublicView(backed));
    }

    function reconcileFloor(targetMessageId, rawHintContainer, fromEvent) {
      if (reconciling || stopped || !hostEnv.isOurCard()) return { ok: false, status: 'skipped' };
      const chat = hostEnv.getChat();
      const scope = hostEnv.getScope();
      const explicitId = _parseExplicitFloorId(targetMessageId);
      const targetFloor = explicitId >= 0 ? locator.inspectFloor(chat, explicitId) : locator.locateLatestAssistantFloor(chat);
      if (!targetFloor || !targetFloor.ok || targetFloor.isUser) return { ok: false, status: 'no_valid_assistant_floor' };
      const slot = store.readSlotContainer(hostEnv, targetFloor.messageId, targetFloor.swipeId);
      if (_isStaleExternalContainer(chat, scope, targetFloor, slot.container, rawHintContainer) || _hasUnpermittedEventDrift(scope, targetFloor, slot.container, fromEvent)) {
        return _restoreAfterStaleOverwrite(chat, scope, targetFloor);
      }
      const candidate = slot.ok && slot.container ? slot.container[schema.NAMESPACE_KEY] : null;
      if (candidate === undefined || candidate === null) return applyPatch(targetFloor.messageId, _buildAutoFloorPatch(chat, scope, targetFloor));
      const enriched = _enrichReconcileCandidate(chat, scope, targetFloor, candidate, fromEvent);
      reconciling = true;
      try { return applyPatch(targetFloor.messageId, enriched, { mode: 'reconcile' }); } finally { reconciling = false; }
    }

    function getFloorState(messageId, includeProtected) {
      if (!hostEnv.isOurCard()) return null;
      const scope = hostEnv.getScope(), chat = hostEnv.getChat(), info = locator.inspectFloor(chat, messageId);
      if (!info.ok || info.isUser) return null;
      const intact = _readCurrentFloorIntact(chat, scope, info);
      return intact ? (includeProtected ? store.cloneValue(intact) : schema.projectPublicView(intact)) : null;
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

    function _resolveStateUpTo(maxMessageId) {
      return _findLatestIntactState(maxMessageId) || schema.createInitialState({ chatScope: hostEnv.getScope() });
    }
    let guard = null, story = null;
    const flow = NS.flow.createFlowFacade({
      getPack: function () { return guard ? guard.getPack() : null; },
      resolveStateUpTo: _resolveStateUpTo,
      getLatestAssistantId: function () { const f = locator.locateLatestAssistantFloor(hostEnv.getChat()); return f ? f.messageId : -1; },
      runStoryAction: function (id, act, sp, o) { return story ? story.runStoryAction(id, act, sp, o) : { ok: false, status: 'inactive', errors: [] }; }
    });
    guard = NS.guard.createRequestGuard({ hostEnv: hostEnv, resolveStateUpTo: _resolveStateUpTo, getTurnPrefs: flow.getTurnPrefs });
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
      const chat = hostEnv.getChat(), scope = hostEnv.getScope();
      const explicitId = _parseExplicitFloorId(rawId);
      const target = explicitId >= 0 ? locator.inspectFloor(chat, explicitId) : locator.locateLatestAssistantFloor(chat);
      if (!target || !target.ok || target.isUser) return;
      if (target.messageId === 0) { ensureInitialized(); return; }
      if (!getFloorState(target.messageId, true)) applyPatch(target.messageId, _buildAutoFloorPatch(chat, scope, target));
    }

    function _onMessageEdited(rawId) {
      _onFloorChanged(rawId);
      const tail = locator.locateLatestAssistantFloor(hostEnv.getChat());
      if (tail && tail.messageId > 0 && !getFloorState(tail.messageId, true)) _onFloorChanged(tail.messageId);
    }

    function _hydrateColdTailIfEmpty() {
      if (stopped || !hostEnv.isOurCard()) return;
      ensureInitialized();
      const chat = hostEnv.getChat(), tail = locator.locateLatestAssistantFloor(chat);
      if (!tail || tail.messageId < 1) return;
      const slot = store.readSlotContainer(hostEnv, tail.messageId, tail.swipeId);
      // 仅在冷启动末尾有效分支尚无存档快照（如纯文本导入或切版后未建档保存）时执行水合，不覆盖已有下游分支槽位
      if (slot.ok && schema.mergeStorageSlots(slot.container) === null) _onFloorChanged(tail.messageId);
    }
    function _onHelperUpdateEnded(firstArg, secondArg) {
      const idFromSecond = _parseExplicitFloorId(secondArg);
      const resolvedId = idFromSecond >= 0 ? idFromSecond : _parseExplicitFloorId(firstArg);
      const hintObj = (firstArg && typeof firstArg === 'object' && !Array.isArray(firstArg)) ? firstArg : null;
      reconcileFloor(resolvedId >= 0 ? resolvedId : undefined, hintObj, true);
    }
    function _bindPromptHooks(registerFn, useMakeLast) {
      const onPromptEv = function (ev, dry) { guard.onPromptReady(ev, dry); };
      const names = ['CHAT_COMPLETION_PROMPT_READY', 'GENERATE_AFTER_DATA', 'CHAT_COMPLETION_SETTINGS_READY'];
      for (let i = 0; i < names.length; i++) offs.push(registerFn(names[i], onPromptEv, Boolean(useMakeLast && names[i] === 'CHAT_COMPLETION_SETTINGS_READY')));
    }
    function bindEvents() {
      if (stopped) return;
      const canBindHost = typeof hostEnv.onHostEvent === 'function' && (typeof hostEnv.hasHostBus !== 'function' || hostEnv.hasHostBus());
      if (!hostEventsBound && canBindHost) {
        hostEventsBound = true;
        offs.push(hostEnv.onHostEvent('CHAT_CHANGED', function () { _bumpAsyncEpoch(); allowExternalReconcile = false; guard.reset('chat_changed'); _hydrateColdTailIfEmpty(); }));
        offs.push(hostEnv.onHostEvent('MESSAGE_SENT', function (arg) { guard.onMessageSent(_parseExplicitFloorId(arg)); }));
        offs.push(hostEnv.onHostEvent('GENERATION_STARTED', function (t, o, d) { allowExternalReconcile = true; guard.onGenerationStarted(t, o, d); }));
        _bindPromptHooks(hostEnv.onHostEvent, false);
        offs.push(hostEnv.onHostEvent('GENERATE_AFTER_COMBINE_PROMPTS', function (ev) { guard.onTextPromptReady(ev); }));
        offs.push(hostEnv.onHostEvent('GENERATION_STOPPED', function () { _bumpAsyncEpoch(); allowExternalReconcile = false; guard.onGenerationStopped(); }));
        offs.push(hostEnv.onHostEvent('GENERATION_ENDED', function () { guard.onGenerationEnded(); }));
        offs.push(hostEnv.onHostEvent('MESSAGE_RECEIVED', function (arg) { allowExternalReconcile = true; guard.onGenerationEnded(); _onFloorChanged(arg); }));
        offs.push(hostEnv.onHostEvent('MESSAGE_SWIPED', function (arg) { _bumpAsyncEpoch(); if (_parseExplicitFloorId(arg) >= 0) allowExternalReconcile = false; guard.reset('message_swiped'); _onFloorChanged(arg); }));
        offs.push(hostEnv.onHostEvent('MESSAGE_EDITED', function (arg) { _bumpAsyncEpoch(); allowExternalReconcile = true; _onMessageEdited(arg); }));
        offs.push(hostEnv.onHostEvent('MESSAGE_DELETED', function () { _bumpAsyncEpoch(); allowExternalReconcile = false; guard.reset('message_deleted'); _onFloorChanged(); }));
      }
      if (!helperEventsBound && typeof hostEnv.onHelperEvent === 'function') {
        helperEventsBound = true;
        _bindPromptHooks(hostEnv.onHelperEvent, true);
        offs.push(hostEnv.onHelperEvent('mag_variable_initialized', function () { _hydrateColdTailIfEmpty(); }));
        offs.push(hostEnv.onHelperEvent('mag_variable_update_ended', _onHelperUpdateEnded));
      }
      _hydrateColdTailIfEmpty();
    }

    function stop() {
      stopped = true;
      while (bootTimers.length) {
        const tid = bootTimers.pop();
        if (hostEnv.hostWin && typeof hostEnv.hostWin.clearTimeout === 'function') hostEnv.hostWin.clearTimeout(tid);
      }
      guard.reset('stop');
      while (offs.length) { const fn = offs.pop(); if (typeof fn === 'function') fn(); }
    }
    function getUiOverlay(maxMessageId) {
      const found = _findLatestIntactState(maxMessageId);
      if (!found) return null;
      const ov = schema.projectUiOverlay(found);
      if (ov && NS.economy) ov.economy = NS.economy.projectEconomySummary(found);
      if (ov && NS.flow) { ov.profile = NS.flow.projectProfileForRealm(found); ov.turnPrefs = flow.getTurnPrefs(); }
      return ov;
    }
    function recordMemory(targetMessageId, memInput, opts) { return applyPatch(targetMessageId, { memoryOps: [{ op: 'upsert', item: memInput }] }, opts); }
    function closeMemory(targetMessageId, memId, doneFlag, opts) { return applyPatch(targetMessageId, { memoryOps: [{ op: doneFlag ? 'done' : 'cancel', id: memId }] }, opts); }
    function recallMemories(queryOpts) {
      if (!hostEnv.isOurCard() || !NS.memory) return [];
      const q = (queryOpts && typeof queryOpts === 'object') ? queryOpts : {};
      return NS.memory.recallFacts(_resolveStateUpTo(Number.isInteger(q.maxMessageId) ? q.maxMessageId : undefined), q);
    }
    function _readZeroFloorFull() {
      if (stopped || !hostEnv.isOurCard() || !NS.memory) return null;
      ensureInitialized();
      const chat = hostEnv.getChat(), scope = hostEnv.getScope(), f0 = locator.inspectFloor(chat, 0);
      const st0 = f0.ok ? _readOwnFloorState(scope, f0) : null;
      return st0 ? { scope: scope, chat: chat, floor0: f0, state0: st0 } : null;
    }
    const calib = NS.calibrate.createCalibrationFacade({
      isActive: function () { return !stopped && hostEnv.isOurCard(); },
      readZeroFloorFull: _readZeroFloorFull, writeFloorState: _writeFloorState, emitUpdated: _emitUpdated,
      resolveStateUpTo: _resolveStateUpTo, findLatestIntactState: _findLatestIntactState,
      resolveBaseForTarget: _resolveBaseForTarget, getAdoptedScope: function (s) { return adoptedOrigins[s]; }
    });
    function _defaultReplaceZero(nextText) {
      if (typeof hostEnv.replaceZeroFloorMessage === 'function') return hostEnv.replaceZeroFloorMessage(nextText);
      const ch = hostEnv.getChat();
      if (!ch || !ch[0] || ch[0].is_user) return false;
      ch[0].mes = nextText; ch[0].swipes = [nextText]; ch[0].swipe_id = 0; ch[0].variables = [{}];
      return true;
    }
    function _defaultRestoreZero(orig) {
      if (typeof hostEnv.restoreRawZeroMessage === 'function') return hostEnv.restoreRawZeroMessage(orig);
      const ch = hostEnv.getChat();
      if (ch && orig) ch[0] = store.cloneValue(orig);
      return true;
    }
    const floorHooks = {
      isActive: function () { return !stopped && hostEnv.isOurCard(); },
      getChat: function () { return hostEnv.getChat(); }, getAdoptedScope: function (s) { return adoptedOrigins[s]; },
      precheckTargetFloor: function (id, o) { const sc = hostEnv.getScope(), p = _precheckTargetFloor(id, o, sc); return p.ok ? Object.assign({ scope: sc }, p) : p; },
      readCurrentFloorIntact: _readCurrentFloorIntact, resolveBaseForTarget: _resolveBaseForTarget, buildFloorCtx: _buildFloorCtx,
      logErrors: _logVerdictErrors, writeFloorState: _writeFloorState, emitUpdated: _emitUpdated, resolveStateUpTo: _resolveStateUpTo
    };
    const events = NS.events.createEventsFacade({ applyPatch: applyPatch, resolveStateUpTo: _resolveStateUpTo, getPack: guard.getPack });
    story = NS.story.createStoryFacade(floorHooks);
    const economy = NS.economy.createEconomyFacade(floorHooks);
    const diary = NS.diary.createDiaryFacade(floorHooks);
    const resume = NS.resume.createResumeFacade({
      isActive: floorHooks.isActive, ensureInitialized: ensureInitialized, getChat: floorHooks.getChat, getScope: function () { return hostEnv.getScope(); },
      resolveStateUpTo: _resolveStateUpTo, readZeroFloorFull: _readZeroFloorFull, writeFloorState: _writeFloorState, emitUpdated: _emitUpdated,
      getAdoptedScope: floorHooks.getAdoptedScope, replaceZeroMessage: _defaultReplaceZero, restoreRawZeroMessage: _defaultRestoreZero,
      bumpEpochAndResetGuard: function () { _bumpAsyncEpoch(); allowExternalReconcile = false; guard.reset('resume_imported'); }
    });
    return {
      version: '1.1.0', ensureInitialized: ensureInitialized, createUpdateTicket: createUpdateTicket,
      applyPatch: applyPatch, applyRouteTransition: applyRouteTransition,
      runStoryAction: story.runStoryAction, getStorySnapshot: story.getStorySnapshot,
      getWatchStoryBridge: flow.getWatchStoryBridge, runWatchStoryCommand: flow.runWatchStoryCommand,
      setTurnPrefs: flow.setTurnPrefs, getTurnPrefs: flow.getTurnPrefs,
      runEconomyAction: economy.runEconomyAction, getEconomySummary: economy.getEconomySummary, getEconomySnapshot: economy.getEconomySnapshot,
      runDiaryAction: diary.runDiaryAction, listVisibleDiary: diary.listVisibleDiary, setDiaryAutoPrewrite: diary.setDiaryAutoPrewrite,
      getDiarySnapshot: diary.getDiarySnapshot, prepareDiaryBatch: diary.prepareDiaryBatch, getDiaryReadKnowledge: diary.getDiaryReadKnowledge,
      recordMemory: recordMemory, closeMemory: closeMemory, recallMemories: recallMemories,
      recordOpportunity: events.recordOpportunity, previewTurnEvents: events.previewTurnEvents, getPovState: guard.getPovState,
      listVisibleMemories: calib.listVisibleMemories, previewMemoryCalibration: calib.previewMemoryCalibration,
      applyMemoryCalibration: calib.applyMemoryCalibration, undoMemoryCalibration: calib.undoMemoryCalibration,
      exportResumePackage: resume.exportResumePackage, importResumePackage: resume.importResumePackage, validateResumePackage: resume.validateResumePackage,
      addBookmark: calib.addBookmark, removeBookmark: calib.removeBookmark, getBookmarks: calib.getBookmarks,
      reconcileFloor: reconcileFloor, getFloorState: getFloorState, getEffectiveState: getEffectiveState,
      getUiOverlay: getUiOverlay, getTrace: getTrace, stageTurnHooks: guard.stageTurnHooks, configureProbe: guard.configureProbe,
      inspectPayload: guard.inspectPayload, getPromptAudits: guard.getPromptAudits, clearAudits: guard.clearAudits,
      getInjectionSnapshot: guard.getInjectionSnapshot, getDiagnostics: function () { return store.cloneValue(diagnostics); },
      isHostBound: function () { return hostEventsBound; }, trackBootTimer: function (tid) { bootTimers.push(tid); },
      bindEvents: bindEvents, stop: stop
    };
  }

  function mountLive() {
    const localWin = typeof window !== 'undefined' ? window : root, hostWin = NS.env.resolveHostWindow(localWin);
    if (hostWin && hostWin.__OKH_STATE__ && typeof hostWin.__OKH_STATE__.stop === 'function') {
      try { hostWin.__OKH_STATE__.stop(); } catch (err) { /* 旧实例卸载容错 */ }
    }
    const env = NS.env.createLiveHostEnv(localWin), coordinator = createCoordinator(env);
    coordinator.bindEvents();
    if (!coordinator.isHostBound() && env.hostWin && typeof env.hostWin.setTimeout === 'function') {
      const delays = [90, 320, 900];
      for (let i = 0; i < delays.length; i++) {
        coordinator.trackBootTimer(env.hostWin.setTimeout(function () { if (!coordinator.isHostBound()) coordinator.bindEvents(); }, delays[i]));
      }
    }
    if (hostWin) hostWin.__OKH_STATE__ = coordinator;
    if (localWin && typeof localWin.addEventListener === 'function') localWin.addEventListener('pagehide', function () { coordinator.stop(); }, { once: true });
    return coordinator;
  }

  NS.adapter = Object.freeze({ createCoordinator: createCoordinator, mountLive: mountLive });
})(typeof globalThis !== 'undefined' ? globalThis : this);
