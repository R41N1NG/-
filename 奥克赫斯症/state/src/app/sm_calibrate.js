/**
 * @module      sm_calibrate
 * @updated     2026-12-25 08:42
 * @status      active
 * @reason      实现 v0.2 B02（D71 + D22）玩家无剧透可见记忆筛选、修改与无原楼补录差异预览、一键撤销栈、旧楼清理重放锚点及收藏批注编辑
 * @deps        sm_locator, sm_schema, sm_memory
 * @provides    { MAX_UNDO_STEPS, createInitialCalibrationState, normalizeCalibrationState, listPlayerVisibleMemories, buildCalibrationPreview, executeCalibrationOnStates, undoLastCalibrationOnStates, replayAnchoredCalibrations, checkBookmarkOriginActive, createCalibrationFacade }
 */
(function (root) {
  'use strict';

  const NS = root.OKH_SM || (root.OKH_SM = {});

  // 16 = 单档保留最近 16 步玩家手动校准撤销快照，兼顾多步反悔与极小存档体积
  const MAX_UNDO_STEPS = 16;
  const CALIB_OPS = Object.freeze(['add', 'edit', 'status']);
  const VALID_KINDS = Object.freeze(['promise', 'fact', 'preference', 'boundary', 'relay']);
  const VALID_STATUSES = Object.freeze(['open', 'done', 'cancelled']);
  const KIND_LABELS = Object.freeze({
    promise: '约定',
    fact: '经历',
    preference: '偏好',
    boundary: '分寸',
    relay: '转述',
    bond: '羁绊',
    milestone: '节点'
  });

  function _isObj(val) {
    return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
  }

  function _clone(val) {
    return JSON.parse(JSON.stringify(val));
  }

  function _fnvHex(text) {
    const str = String(text || '');
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h.toString(16);
  }

  function createInitialCalibrationState() {
    return { rev: 0, entries: [], undoStack: [] };
  }

  function _normalizeAnchor(rawAnchor) {
    const src = _isObj(rawAnchor) ? rawAnchor : {};
    return {
      chatScope: typeof src.chatScope === 'string' ? src.chatScope : '',
      messageId: Number.isInteger(src.messageId) && src.messageId >= 0 ? src.messageId : 0,
      swipeId: Number.isInteger(src.swipeId) && src.swipeId >= 0 ? src.swipeId : 0,
      digest: typeof src.digest === 'string' ? src.digest : ''
    };
  }

  function normalizeCalibrationState(raw) {
    if (!_isObj(raw)) return createInitialCalibrationState();
    const rev = Number.isInteger(raw.rev) && raw.rev >= 0 ? raw.rev : 0;
    const entries = Array.isArray(raw.entries) ? _clone(raw.entries).slice(-64) : [];
    const undoStack = Array.isArray(raw.undoStack) ? _clone(raw.undoStack).slice(-MAX_UNDO_STEPS) : [];
    return { rev: rev, entries: entries, undoStack: undoStack };
  }

  function _filterActorsToRevealed(actors, revealedChars) {
    if (!Array.isArray(actors)) return [];
    if (!Array.isArray(revealedChars) || !revealedChars.length) return actors.slice();
    return actors.filter(function (code) { return revealedChars.indexOf(code) >= 0; });
  }

  function _hasUnrevealedActorOnly(actors, revealedChars) {
    if (!Array.isArray(actors) || actors.length === 0) return false;
    if (!Array.isArray(revealedChars) || revealedChars.length === 0) return false;
    for (let i = 0; i < actors.length; i++) {
      if (revealedChars.indexOf(actors[i]) < 0) return true;
    }
    return false;
  }

  function _matchesSearchText(item, cleanQuery) {
    if (!cleanQuery) return true;
    const hay = [item.text, item.topic || '', item.kindLabel || ''].join(' ').toLowerCase();
    return hay.indexOf(cleanQuery) >= 0;
  }

  /**
   * 列出当前分支截至已揭示位置、且为主角（user）所知的可见事实记忆（D71 防剧透：搜索仅在此安全白名单内过滤）
   */
  function listPlayerVisibleMemories(stateSnap, opts) {
    const options = _isObj(opts) ? opts : {};
    const recalled = NS.memory.recallFacts(stateSnap, {
      viewer: 'user',
      includeAll: true,
      includeCancelled: Boolean(options.includeCancelled),
      limit: MAX_MEMORY_SCAN_LIMIT
    });
    const revealed = Array.isArray(options.revealedChars) && options.revealedChars.length
      ? options.revealedChars
      : null;
    const query = typeof options.query === 'string' ? options.query.trim().toLowerCase() : '';
    const out = [];
    for (let i = 0; i < recalled.length; i++) {
      const rec = recalled[i];
      const isManual = Boolean(rec.origin && rec.origin.digest === 'manual_d71');
      if (!isManual && revealed && _hasUnrevealedActorOnly(rec.actors, revealed)) continue;
      const viewItem = {
        id: rec.id,
        seq: rec.seq,
        kind: rec.kind,
        kindLabel: KIND_LABELS[rec.kind] || '经历',
        topic: rec.topic || '',
        text: rec.text,
        status: rec.status,
        crossRealm: Boolean(rec.crossRealm),
        manual: isManual,
        actors: _filterActorsToRevealed(rec.actors, revealed),
        originMessageId: (rec.origin && Number.isInteger(rec.origin.messageId)) ? rec.origin.messageId : -1
      };
      if (_matchesSearchText(viewItem, query)) out.push(viewItem);
    }
    out.sort(function (a, b) { return b.seq - a.seq; });
    return out;
  }

  const MAX_MEMORY_SCAN_LIMIT = 240;

  function _findLatestVisibleRecordById(stateSnap, targetId) {
    if (!targetId) return null;
    const list = listPlayerVisibleMemories(stateSnap, { includeCancelled: true });
    for (let i = 0; i < list.length; i++) {
      if (list[i].id === targetId) return list[i];
    }
    return null;
  }

  function _syncTodosForAdd(baseTodos, defaultTodo, nextText, nextKind, nextStatus, syncTodoFlag) {
    const shouldAdd = (syncTodoFlag !== undefined ? Boolean(syncTodoFlag) : nextKind === 'promise') && nextStatus === 'open';
    if (!shouldAdd || baseTodos.indexOf(nextText) >= 0) {
      return { changed: false, beforeTodos: baseTodos, afterTodos: baseTodos };
    }
    const cleaned = baseTodos.filter(function (t) { return t !== defaultTodo; });
    cleaned.push(nextText);
    return { changed: true, beforeTodos: baseTodos, afterTodos: cleaned };
  }

  function _syncTodosForEdit(baseTodos, oldIdx, prevText, nextText, nextStatus, syncTodoFlag) {
    if (oldIdx < 0) {
      if (syncTodoFlag === true && nextStatus === 'open' && baseTodos.indexOf(nextText) < 0) {
        return { changed: true, beforeTodos: baseTodos, afterTodos: baseTodos.concat([nextText]) };
      }
      return { changed: false, beforeTodos: baseTodos, afterTodos: baseTodos };
    }
    const updated = baseTodos.slice();
    if (nextStatus === 'done' || nextStatus === 'cancelled') updated.splice(oldIdx, 1);
    else if (nextText && nextText !== prevText) updated[oldIdx] = nextText;
    return {
      changed: JSON.stringify(updated) !== JSON.stringify(baseTodos),
      beforeTodos: baseTodos,
      afterTodos: updated
    };
  }

  function _computeTodoSyncResult(curTodos, op, prevText, nextText, nextKind, nextStatus, syncTodoFlag) {
    const defaults = NS.schema.createInitialState({});
    const baseTodos = Array.isArray(curTodos) ? curTodos.slice() : [];
    if (op === 'add') {
      return _syncTodosForAdd(baseTodos, defaults.todos[0], nextText, nextKind, nextStatus, syncTodoFlag);
    }
    const oldIdx = prevText ? baseTodos.indexOf(prevText) : -1;
    return _syncTodosForEdit(baseTodos, oldIdx, prevText, nextText, nextStatus, syncTodoFlag);
  }

  function _pickValidEnum(list, candidate, fallback) {
    return list.indexOf(candidate) >= 0 ? candidate : fallback;
  }

  function _resolveTargetOp(rawSpec) {
    if (CALIB_OPS.indexOf(rawSpec.op) >= 0) return rawSpec.op;
    return rawSpec.id ? 'edit' : 'add';
  }

  function _validateEditSpec(stateSnap, rawSpec) {
    if (!_isObj(rawSpec)) return { ok: false, reason: '校准参数不能为空' };
    const op = _resolveTargetOp(rawSpec);
    const idStr = typeof rawSpec.id === 'string' ? rawSpec.id.trim() : '';
    const existing = op === 'add' ? null : _findLatestVisibleRecordById(stateSnap, idStr);
    if (op !== 'add' && !existing) {
      return { ok: false, reason: '未找到可修改的对应可见记录' };
    }
    const cleanText = typeof rawSpec.text === 'string' ? rawSpec.text.trim().slice(0, 120) : '';
    const finalText = op === 'status' ? existing.text : cleanText;
    if (!finalText) return { ok: false, reason: '请填写具体的约定或经历内容' };
    return {
      ok: true,
      op: op,
      existing: existing,
      nextText: finalText,
      nextKind: _pickValidEnum(VALID_KINDS, rawSpec.kind, existing ? existing.kind : 'promise'),
      nextStatus: _pickValidEnum(VALID_STATUSES, rawSpec.status, existing ? existing.status : 'open'),
      topic: typeof rawSpec.topic === 'string' ? rawSpec.topic.trim().slice(0, 32) : (existing ? existing.topic : ''),
      syncTodo: rawSpec.syncTodo
    };
  }

  /**
   * 生成落盘前的无剧透差异预览（不写入状态、零模型请求）
   */
  function buildCalibrationPreview(stateSnap, rawSpec) {
    const st = _isObj(stateSnap) ? stateSnap : NS.schema.createInitialState({});
    const parsed = _validateEditSpec(st, rawSpec);
    if (!parsed.ok) return { ok: false, reason: parsed.reason };

    const prevText = parsed.existing ? parsed.existing.text : '';
    const prevStatus = parsed.existing ? parsed.existing.status : '';
    const todoSync = _computeTodoSyncResult(
      st.todos, parsed.op, prevText, parsed.nextText, parsed.nextKind, parsed.nextStatus, parsed.syncTodo
    );
    const noop = Boolean(
      parsed.existing &&
      prevText === parsed.nextText &&
      prevStatus === parsed.nextStatus &&
      parsed.existing.kind === parsed.nextKind &&
      !todoSync.changed
    );

    return {
      ok: true,
      noop: noop,
      op: parsed.op,
      targetId: parsed.existing ? parsed.existing.id : ('manual_' + (st._realm || 'r1') + '_' + _fnvHex(parsed.nextText)),
      beforeText: prevText,
      afterText: parsed.nextText,
      beforeStatus: prevStatus,
      afterStatus: parsed.nextStatus,
      kind: parsed.nextKind,
      kindLabel: KIND_LABELS[parsed.nextKind] || '经历',
      topic: parsed.topic,
      todoChanged: todoSync.changed,
      beforeTodos: todoSync.beforeTodos,
      afterTodos: todoSync.afterTodos
    };
  }

  function _applySingleCalibrationEntry(targetState, entry) {
    const next = _clone(targetState);
    const mem = NS.memory.normalizeMemState(next._mem);
    const effRealm = (next._route && next._route.closing && next._route.fromRealm)
      ? next._route.fromRealm
      : (next._realm || 'r1');
    mem.seq += 1;
    const recSeed = {
      id: entry.targetId,
      seq: mem.seq,
      realm: entry.realm || effRealm,
      act: Number.isInteger(next._act) ? next._act : 1,
      kind: entry.kind,
      topic: entry.topic || '',
      text: entry.afterText,
      audience: ['user'].concat(Array.isArray(entry.actors) ? entry.actors : []),
      status: entry.afterStatus,
      origin: {
        chatScope: entry.anchor.chatScope,
        messageId: entry.anchor.messageId,
        swipeId: entry.anchor.swipeId,
        digest: 'manual_d71'
      }
    };
    mem.records.push(recSeed);
    next._mem = NS.memory.normalizeMemState(mem);
    if (entry.todoChanged && Array.isArray(entry.afterTodos)) {
      next.todos = entry.afterTodos.slice(0, 12);
    }
    return next;
  }

  /**
   * 在零楼校准账本与当前分支尾楼状态上原子执行玩家记忆修改或无原楼补录，并压入撤销快照
   */
  function executeCalibrationOnStates(zeroState, tailState, rawSpec, anchorMeta) {
    const preview = buildCalibrationPreview(tailState, rawSpec);
    if (!preview.ok) return { ok: false, status: 'invalid_spec', reason: preview.reason };
    if (preview.noop) return { ok: true, status: 'noop', applied: false, preview: preview, zeroState: zeroState, tailState: tailState };

    const anchor = _normalizeAnchor(anchorMeta);
    const cal = normalizeCalibrationState(zeroState._calibrations);
    cal.rev += 1;
    const effRealm = (tailState._route && tailState._route.closing && tailState._route.fromRealm)
      ? tailState._route.fromRealm
      : (tailState._realm || 'r1');

    const entry = {
      calId: 'cal_' + cal.rev + '_' + _fnvHex(preview.afterText),
      op: preview.op,
      targetId: preview.targetId,
      realm: effRealm,
      kind: preview.kind,
      topic: preview.topic,
      beforeText: preview.beforeText,
      afterText: preview.afterText,
      beforeStatus: preview.beforeStatus,
      afterStatus: preview.afterStatus,
      todoChanged: preview.todoChanged,
      afterTodos: preview.afterTodos,
      anchor: anchor
    };

    cal.undoStack.push({
      calId: entry.calId,
      anchor: anchor,
      prevMem: _clone(NS.memory.normalizeMemState(tailState._mem)),
      prevTodos: Array.isArray(tailState.todos) ? tailState.todos.slice() : []
    });
    if (cal.undoStack.length > MAX_UNDO_STEPS) {
      cal.undoStack.splice(0, cal.undoStack.length - MAX_UNDO_STEPS);
    }
    cal.entries.push(entry);

    const nextTail = _applySingleCalibrationEntry(tailState, entry);
    const nextZero = anchor.messageId === 0 ? _clone(nextTail) : _clone(zeroState);
    nextZero._calibrations = cal;
    if (anchor.messageId === 0) nextTail._calibrations = _clone(cal);

    return {
      ok: true,
      status: 'calibrated',
      applied: true,
      preview: preview,
      entry: entry,
      canUndo: cal.undoStack.length > 0,
      zeroState: nextZero,
      tailState: nextTail
    };
  }

  /**
   * 撤销当前有效分支最近一次玩家手动记忆校准（恢复原 _mem 与 todos，不触碰聊天正文）
   */
  function undoLastCalibrationOnStates(zeroState, tailState, currentAnchor) {
    const cal = normalizeCalibrationState(zeroState && zeroState._calibrations);
    if (!cal.undoStack.length) {
      return { ok: false, status: 'empty_undo', reason: '当前没有可撤销的手动校准记录' };
    }
    const anchor = _normalizeAnchor(currentAnchor);
    let hitIdx = -1;
    for (let i = cal.undoStack.length - 1; i >= 0; i--) {
      const snap = cal.undoStack[i];
      if (snap.anchor.messageId === anchor.messageId && snap.anchor.swipeId === anchor.swipeId) {
        hitIdx = i;
        break;
      }
    }
    if (hitIdx < 0) {
      return { ok: false, status: 'branch_mismatch', reason: '最近一次校准不在当前楼层版本，已随分支隔离' };
    }

    const popped = cal.undoStack.splice(hitIdx, 1)[0];
    cal.entries = cal.entries.filter(function (e) { return e.calId !== popped.calId; });
    cal.rev += 1;

    const nextTail = _clone(tailState);
    nextTail._mem = NS.memory.normalizeMemState(popped.prevMem);
    nextTail.todos = Array.isArray(popped.prevTodos) ? popped.prevTodos.slice() : nextTail.todos;

    const nextZero = anchor.messageId === 0 ? _clone(nextTail) : _clone(zeroState);
    nextZero._calibrations = cal;
    if (anchor.messageId === 0) nextTail._calibrations = _clone(cal);

    return {
      ok: true,
      status: 'undone',
      undoneCalId: popped.calId,
      canUndo: cal.undoStack.length > 0,
      zeroState: nextZero,
      tailState: nextTail
    };
  }

  /**
   * 当 MVU 清理中间旧楼变量后触发上游祖先重放时，在对应分支锚点重放玩家曾确认的手动补录/改期
   */
  function replayAnchoredCalibrations(runningState, zeroState, floorInfo) {
    const cal = normalizeCalibrationState(zeroState && zeroState._calibrations);
    if (!cal.entries.length || !floorInfo) return runningState;
    let next = runningState;
    for (let i = 0; i < cal.entries.length; i++) {
      const entry = cal.entries[i];
      const anc = entry.anchor;
      if (!anc || anc.messageId !== floorInfo.messageId || anc.swipeId !== floorInfo.swipeId) continue;
      if (anc.digest && floorInfo.digest && anc.digest !== floorInfo.digest) continue;
      next = _applySingleCalibrationEntry(next, entry);
    }
    return next;
  }

  function checkBookmarkOriginActive(chat, scope, adoptedScope, origin) {
    if (!origin || !Array.isArray(chat)) return false;
    if (origin.chatScope && origin.chatScope !== scope && adoptedScope !== origin.chatScope) return false;
    const info = NS.locator.inspectFloor(chat, origin.messageId);
    return Boolean(info.ok && info.swipeId === origin.swipeId && (!origin.digest || info.digest === origin.digest));
  }

  /**
   * 绑定协调器存储回调，构建面向前端怀表的记忆校准与个人收藏接口门面
   */
  function createCalibrationFacade(hooks) {
    function _resolvePair() {
      const ctx0 = hooks.readZeroFloorFull();
      if (!ctx0) return null;
      const tail = NS.locator.locateLatestAssistantFloor(ctx0.chat) || ctx0.floor0;
      const tailSt = tail.messageId === 0
        ? ctx0.state0
        : (hooks.findLatestIntactState(tail.messageId) || hooks.resolveBaseForTarget(ctx0.chat, ctx0.scope, tail));
      const anchor = { chatScope: ctx0.scope, messageId: tail.messageId, swipeId: tail.swipeId, digest: tail.digest };
      return { ctx0: ctx0, tail: tail, tailState: tailSt, anchor: anchor };
    }

    function _persistPair(pair, nextZero, nextTail, evtStatus) {
      const w0 = hooks.writeFloorState(pair.ctx0.scope, pair.ctx0.floor0, nextZero);
      const wt = pair.tail.messageId === 0 ? w0 : hooks.writeFloorState(pair.ctx0.scope, pair.tail, nextTail);
      const ok = Boolean(w0.ok && wt.ok);
      if (ok) hooks.emitUpdated(pair.tail.messageId, evtStatus);
      return ok;
    }

    function addBookmark(rawSpec) {
      const ctx0 = hooks.readZeroFloorFull();
      if (!ctx0) return { ok: false, status: 'inactive' };
      const targetId = (_isObj(rawSpec) && Number.isInteger(rawSpec.messageId)) ? rawSpec.messageId : (ctx0.chat.length - 1);
      const tf = NS.locator.inspectFloor(ctx0.chat, targetId);
      const fb = tf.ok ? { chatScope: ctx0.scope, messageId: tf.messageId, swipeId: tf.swipeId, digest: tf.digest } : { chatScope: ctx0.scope };
      const res = NS.memory.upsertBookmarkList(ctx0.state0._bookmarks, rawSpec, fb);
      if (!res) return { ok: false, status: 'invalid_bookmark' };
      ctx0.state0._bookmarks = res.list;
      const wr = hooks.writeFloorState(ctx0.scope, ctx0.floor0, ctx0.state0);
      if (wr.ok) hooks.emitUpdated(0, 'bookmark_saved');
      return { ok: wr.ok, status: wr.ok ? 'saved' : wr.reason, bookmark: res.bookmark };
    }

    function removeBookmark(bookmarkId) {
      const ctx0 = hooks.readZeroFloorFull();
      if (!ctx0) return { ok: false, status: 'inactive' };
      const res = NS.memory.removeBookmarkList(ctx0.state0._bookmarks, bookmarkId);
      ctx0.state0._bookmarks = res.list;
      const wr = hooks.writeFloorState(ctx0.scope, ctx0.floor0, ctx0.state0);
      if (wr.ok) hooks.emitUpdated(0, 'bookmark_removed');
      return { ok: wr.ok, removed: res.removed };
    }

    function getBookmarks() {
      const ctx0 = hooks.readZeroFloorFull();
      if (!ctx0) return [];
      const adopted = hooks.getAdoptedScope(ctx0.scope);
      return NS.memory.projectBookmarks(ctx0.state0._bookmarks, function (orig) {
        return checkBookmarkOriginActive(ctx0.chat, ctx0.scope, adopted, orig);
      });
    }

    function listVisibleMemories(opts) {
      if (!hooks.isActive()) return { items: [], canUndo: false };
      const q = _isObj(opts) ? opts : {};
      const snap = hooks.resolveStateUpTo(Number.isInteger(q.maxMessageId) ? q.maxMessageId : undefined);
      const pair = _resolvePair();
      const stack = pair && pair.ctx0.state0._calibrations && pair.ctx0.state0._calibrations.undoStack;
      const canUndo = Boolean(Array.isArray(stack) && stack.some(function (u) {
        return u.anchor && u.anchor.messageId === pair.anchor.messageId && u.anchor.swipeId === pair.anchor.swipeId;
      }));
      const items = listPlayerVisibleMemories(snap, q);
      if (pair && Number.isInteger(q.maxMessageId) && q.maxMessageId < pair.tail.messageId) {
        // D74 + D71：未读后文的模型自动记忆仍严格隐藏，但玩家本人亲手提交的手动校准即使在回看旧楼时也立即回显
        const seenIds = Object.create(null);
        for (let i = 0; i < items.length; i++) seenIds[items[i].id] = true;
        const tailItems = listPlayerVisibleMemories(pair.tailState, q);
        for (let j = 0; j < tailItems.length; j++) {
          if (tailItems[j].manual && !seenIds[tailItems[j].id]) items.unshift(tailItems[j]);
        }
      }
      return { items: items, canUndo: canUndo };
    }

    function previewMemoryCalibration(rawSpec) {
      const pair = _resolvePair();
      return pair ? buildCalibrationPreview(pair.tailState, rawSpec) : { ok: false, reason: '当前聊天未激活' };
    }

    function applyMemoryCalibration(rawSpec) {
      const pair = _resolvePair();
      if (!pair) return { ok: false, status: 'inactive' };
      const res = executeCalibrationOnStates(pair.ctx0.state0, pair.tailState, rawSpec, pair.anchor);
      if (!res.ok || !res.applied) return res;
      const saved = _persistPair(pair, res.zeroState, res.tailState, 'memory_calibrated');
      return { ok: saved, status: saved ? 'calibrated' : 'write_failed', preview: res.preview, canUndo: res.canUndo };
    }

    function undoMemoryCalibration() {
      const pair = _resolvePair();
      if (!pair) return { ok: false, status: 'inactive' };
      const res = undoLastCalibrationOnStates(pair.ctx0.state0, pair.tailState, pair.anchor);
      if (!res.ok) return res;
      const saved = _persistPair(pair, res.zeroState, res.tailState, 'memory_calibration_undone');
      return { ok: saved, status: res.status, canUndo: res.canUndo };
    }

    return {
      addBookmark: addBookmark,
      removeBookmark: removeBookmark,
      getBookmarks: getBookmarks,
      listVisibleMemories: listVisibleMemories,
      previewMemoryCalibration: previewMemoryCalibration,
      applyMemoryCalibration: applyMemoryCalibration,
      undoMemoryCalibration: undoMemoryCalibration
    };
  }

  NS.calibrate = Object.freeze({
    MAX_UNDO_STEPS: MAX_UNDO_STEPS,
    createInitialCalibrationState: createInitialCalibrationState,
    normalizeCalibrationState: normalizeCalibrationState,
    listPlayerVisibleMemories: listPlayerVisibleMemories,
    buildCalibrationPreview: buildCalibrationPreview,
    executeCalibrationOnStates: executeCalibrationOnStates,
    undoLastCalibrationOnStates: undoLastCalibrationOnStates,
    replayAnchoredCalibrations: replayAnchoredCalibrations,
    checkBookmarkOriginActive: checkBookmarkOriginActive,
    createCalibrationFacade: createCalibrationFacade
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
