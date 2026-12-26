/**
 * @module      sm_inject
 * @updated     2026-12-25 00:35
 * @status      active
 * @reason      封装单飞互斥、独立世代标识与零递归扫描的单次提示注入桥，防止同名覆盖、取消残留、试算串入及长聊监听器累积
 * @provides    { isEligibleGenerationKind, createInjectionBridge }
 */
(function (root) {
  'use strict';

  const NS = root.OKH_SM || (root.OKH_SM = {});
  let instanceCounter = 0;

  /**
   * 判定生成类型是否允许挂载剧情提示（排除 dryRun 试算、静默副请求与代写模拟，防止污染额外请求）
   * @param {string} kind
   * @param {boolean} dryRun
   * @param {boolean} isQuiet
   * @returns {boolean}
   */
  function isEligibleGenerationKind(kind, dryRun, isQuiet) {
    if (Boolean(dryRun) || Boolean(isQuiet)) return false;
    const norm = typeof kind === 'string' ? kind.trim().toLowerCase() : 'normal';
    return norm !== 'quiet' && norm !== 'impersonate';
  }

  function _sanitizeIdToken(raw) {
    return String(raw || '').replace(/[^A-Za-z0-9_]/g, '');
  }

  function _releaseFlightResources(sink, flight) {
    if (!flight) return 0;
    const removedCount = flight.ids.length;
    for (let h = 0; h < flight.handles.length; h++) {
      const handle = flight.handles[h];
      if (handle && typeof handle.uninject === 'function') {
        try { handle.uninject(); } catch (err) { /* 卸载容错 */ }
      }
    }
    if (sink && typeof sink.clearPrompt === 'function') {
      for (let i = 0; i < flight.ids.length; i++) {
        try { sink.clearPrompt(flight.ids[i]); } catch (err) { /* 清理容错 */ }
      }
    }
    flight.ids.length = 0;
    flight.handles.length = 0;
    return removedCount;
  }

  function _normalizeBlock(rawBlock) {
    if (!rawBlock || typeof rawBlock !== 'object') return null;
    const text = typeof rawBlock.content === 'string' ? rawBlock.content.trim() : '';
    if (!text) return null;
    const depth = (Number.isInteger(rawBlock.depth) && rawBlock.depth >= 0) ? rawBlock.depth : 3;
    const role = (Number.isInteger(rawBlock.role) && rawBlock.role >= 0) ? rawBlock.role : 0;
    return { content: text, depth: depth, role: role };
  }

  function _writeBlocksToSink(sink, flight, validBlocks) {
    const canTryDirect = Boolean(sink && typeof sink.setPrompt === 'function');
    const hasInjectOnce = Boolean(sink && typeof sink.injectOnce === 'function');
    if (!canTryDirect && !hasInjectOnce) return 0;

    const helperItems = [];
    for (let i = 0; i < validBlocks.length; i++) {
      const blk = validBlocks[i];
      // 使用不含点号与方括号的独立世代标识，避免上游同名句柄误删新注册提示
      const promptId = flight.flightId + '_b' + i;
      // 优先运行期动态尝试宿主原生扩展提示槽；若宿主当时尚未就绪或不支持则返回 false 平滑回退 injectOnce
      const wroteDirect = canTryDirect && sink.setPrompt(promptId, blk.content, blk.depth, blk.role) !== false;
      if (wroteDirect) {
        flight.ids.push(promptId);
      } else if (hasInjectOnce) {
        flight.ids.push(promptId);
        helperItems.push({
          id: promptId,
          position: 'in_chat',
          depth: blk.depth,
          role: blk.role === 1 ? 'user' : (blk.role === 2 ? 'assistant' : 'system'),
          content: blk.content,
          should_scan: false
        });
      }
    }
    if (helperItems.length > 0 && hasInjectOnce) {
      const handle = sink.injectOnce(helperItems);
      if (handle) flight.handles.push(handle);
    }
    return flight.ids.length;
  }

  /**
   * 创建单飞互斥提示注入桥实例
   * @param {Object} sink
   * @returns {Object}
   */
  function createInjectionBridge(sink) {
    const prefix = 'okhinj' + (++instanceCounter) + '_';
    let seq = 0;
    let activeFlight = null;

    function clearActive(reason) {
      if (!activeFlight) {
        return { cleared: false, removedCount: 0, reason: reason || '' };
      }
      const prev = activeFlight;
      activeFlight = null;
      const count = _releaseFlightResources(sink, prev);
      return { cleared: true, removedCount: count, flightId: prev.flightId, reason: reason || '' };
    }

    function beginFlight(meta) {
      clearActive('preempt');
      const info = (meta && typeof meta === 'object') ? meta : {};
      if (!info.chatScope || !isEligibleGenerationKind(info.kind, info.dryRun, info.isQuiet)) {
        return { ok: false, skipped: true, flightId: '' };
      }
      const flightId = _sanitizeIdToken(prefix + (++seq));
      activeFlight = {
        flightId: flightId,
        chatScope: String(info.chatScope),
        parentKey: String(info.parentKey || ''),
        kind: String(info.kind || 'normal'),
        ids: [],
        handles: []
      };
      return { ok: true, skipped: false, flightId: flightId };
    }

    function _isMatchingFlight(flightId, payload) {
      if (!activeFlight || !flightId || activeFlight.flightId !== flightId) return false;
      if (!payload || payload.chatScope !== activeFlight.chatScope) return false;
      return String(payload.parentKey || '') === activeFlight.parentKey;
    }

    function commitFlight(flightId, payload) {
      if (!activeFlight || activeFlight.flightId !== flightId) {
        return { ok: false, reason: 'stale_flight', injectedCount: 0, ids: [] };
      }
      if (!_isMatchingFlight(flightId, payload)) {
        clearActive('context_mismatch');
        return { ok: false, reason: 'context_mismatch', injectedCount: 0, ids: [] };
      }
      // 同一次生成从预备阶段步进到用户写楼复核阶段时，先撤下同批次旧块再按最新筛选集合重装
      _releaseFlightResources(sink, activeFlight);
      const rawBlocks = Array.isArray(payload.blocks) ? payload.blocks : [];
      const cleanBlocks = [];
      for (let i = 0; i < rawBlocks.length; i++) {
        const norm = _normalizeBlock(rawBlocks[i]);
        if (norm) cleanBlocks.push(norm);
      }
      const count = cleanBlocks.length > 0 ? _writeBlocksToSink(sink, activeFlight, cleanBlocks) : 0;
      return { ok: true, reason: '', injectedCount: count, ids: activeFlight.ids.slice() };
    }

    function getActiveSnapshot() {
      return {
        active: Boolean(activeFlight),
        flightId: activeFlight ? activeFlight.flightId : '',
        chatScope: activeFlight ? activeFlight.chatScope : '',
        parentKey: activeFlight ? activeFlight.parentKey : '',
        ids: activeFlight ? activeFlight.ids.slice() : []
      };
    }

    return {
      beginFlight: beginFlight,
      commitFlight: commitFlight,
      clearActive: clearActive,
      getActiveSnapshot: getActiveSnapshot
    };
  }

  NS.inject = Object.freeze({
    isEligibleGenerationKind: isEligibleGenerationKind,
    createInjectionBridge: createInjectionBridge
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
