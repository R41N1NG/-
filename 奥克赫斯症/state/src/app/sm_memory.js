/**
 * @module      sm_memory
 * @updated     2026-12-25 12:30
 * @status      active
 * @reason      支持受控内部对象写入显式合法 realm 以配合 v0.4 跨侧切点与批量回响校验，同时保持普通字符串记忆严格锚定当前场域
 * @deps        sm_schema
 * @provides    { MAX_MEMORY_RECORDS, createInitialMemState, normalizeMemState, applyPatchMemories, recallFacts, formatRecalledLines, normalizeBookmarkSpec, upsertBookmarkList, removeBookmarkList, projectBookmarks }
 */
(function (root) {
  'use strict';

  const NS = root.OKH_SM || (root.OKH_SM = {});

  // 240 = 单档活跃事实记忆上限（约覆盖 500+ 楼核心约定、偏好、边界与转述，单档体积增量 <18KB）
  const MAX_MEMORY_RECORDS = 240;
  // 4 = 单轮近端台账最多召回的关联旧事条数，防止挤占当轮正文注意力
  const DEFAULT_RECALL_LIMIT = 4;

  const MEMORY_KINDS = Object.freeze(['promise', 'fact', 'preference', 'boundary', 'relay', 'bond', 'milestone']);
  const MEMORY_STATUSES = Object.freeze(['open', 'done', 'cancelled']);
  const WISH_GUARD_RE = /(?:要是|假如|如果|倘若|但愿)[^。！？!?\r\n]{0,40}(?:就好了|该多好)|^(?:幻想|梦见|做梦|假装)/;
  const RECALL_CUE_RE = /答应|约好|约定|承诺|上次|之前|以前|从前|记得|想起|提过|说过|那回|旧约|托我|捎话|带话/;
  const CUTAWAY_SPLIT_RE = /\x3c!--\s*cutaway:reader_only\s*--\x3e([\s\S]*?)(?:\x3c!--\s*\/cutaway\s*--\x3e|$)/gi;
  const NON_PROSE_STRIP_RE = /<(?:UpdateVariable|status_bar|JSONPatch|Memory|wave_plan|think|thinking|details)\b[^>]*>[\s\S]*?(?:<\/(?:UpdateVariable|status_bar|JSONPatch|Memory|wave_plan|think|thinking|details)\s*>|$)/gi;
  const STOP_TOKENS = Object.freeze({
    '答应': 1, '约好': 1, '约定': 1, '一起': 1, '哥哥': 1, '我们': 1, '你们': 1, '他们': 1,
    '今天': 1, '明天': 1, '以后': 1, '时候': 1, '已经': 1, '可以': 1, '准备': 1, '打算': 1
  });

  const CHAR_DISPLAY_NAMES = Object.freeze({ c1: '妮丝', c2: '伊丝娜', c3: '奥罗拉', c4: '古兰' });

  function _isPlainObj(val) {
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

  function createInitialMemState() {
    return { seq: 0, records: [] };
  }

  function _cleanAudienceToken(raw) {
    const t = typeof raw === 'string' ? raw.trim() : '';
    if (!t) return '';
    if (t === 'user' || t === 'player' || t === '哥哥' || t === '你' || t === '我') return 'user';
    if (t === 'reader' || t === 'reader_only') return '';
    return NS.schema.resolveCharCode(t);
  }

  function _normalizeAudienceList(rawList, fallbackList) {
    const src = Array.isArray(rawList) ? rawList : (Array.isArray(fallbackList) ? fallbackList : ['user']);
    const out = [];
    for (let i = 0; i < src.length; i++) {
      const code = _cleanAudienceToken(src[i]);
      if (code && out.indexOf(code) < 0) out.push(code);
    }
    return out;
  }

  function _normalizeActorList(rawActors, textHint) {
    const out = [];
    if (Array.isArray(rawActors)) {
      for (let i = 0; i < rawActors.length; i++) {
        const c = NS.schema.resolveCharCode(rawActors[i]);
        if (c && out.indexOf(c) < 0) out.push(c);
      }
    }
    const str = String(textHint || '');
    const names = Object.keys(NS.schema.CHAR_NAME_MAP);
    for (let j = 0; j < names.length; j++) {
      const nm = names[j];
      if (nm.length >= 2 && !/^c[1-4]$/.test(nm) && str.indexOf(nm) >= 0) {
        const code = NS.schema.CHAR_NAME_MAP[nm];
        if (out.indexOf(code) < 0) out.push(code);
      }
    }
    return out;
  }

  function _normalizeOrigin(rawOrigin, fallbackCtx) {
    const src = _isPlainObj(rawOrigin) ? rawOrigin : {};
    const fb = _isPlainObj(fallbackCtx) ? fallbackCtx : {};
    return {
      chatScope: typeof src.chatScope === 'string' && src.chatScope ? src.chatScope : String(fb.chatScope || ''),
      messageId: Number.isInteger(src.messageId) ? src.messageId : (Number.isInteger(fb.messageId) ? fb.messageId : 0),
      swipeId: Number.isInteger(src.swipeId) ? src.swipeId : (Number.isInteger(fb.swipeId) ? fb.swipeId : 0),
      digest: typeof src.digest === 'string' && src.digest ? src.digest : String(fb.digest || '')
    };
  }

  function _normalizeSavedRecord(rec) {
    if (!_isPlainObj(rec) || typeof rec.text !== 'string' || !rec.text.trim()) return null;
    const text = rec.text.trim().slice(0, 120);
    const actors = _normalizeActorList(rec.actors, text);
    return {
      id: (typeof rec.id === 'string' && rec.id.trim()) ? rec.id.trim().slice(0, 48) : ('m_' + _fnvHex(text)),
      seq: (Number.isInteger(rec.seq) && rec.seq >= 1) ? rec.seq : 1,
      realm: NS.schema.REALM_CODES.indexOf(rec.realm) >= 0 ? rec.realm : 'r1',
      act: (Number.isInteger(rec.act) && rec.act >= 1 && rec.act <= 6) ? rec.act : 1,
      kind: MEMORY_KINDS.indexOf(rec.kind) >= 0 ? rec.kind : 'fact',
      topic: typeof rec.topic === 'string' ? rec.topic.trim().slice(0, 32) : '',
      text: text,
      actors: actors,
      audience: _normalizeAudienceList(rec.audience, ['user'].concat(actors)),
      status: MEMORY_STATUSES.indexOf(rec.status) >= 0 ? rec.status : 'open',
      origin: _normalizeOrigin(rec.origin, null)
    };
  }

  function _isProtectedRecord(rec) {
    if (rec && rec.origin && rec.origin.digest === 'manual_d71') return true;
    return Boolean(rec && rec.status === 'open' && String(rec.id || '').indexOf('todo_') !== 0 &&
      (rec.kind === 'promise' || rec.kind === 'boundary' || rec.kind === 'bond' || rec.kind === 'milestone'));
  }

  function _compactRecordsOverLimit(records) {
    if (records.length <= MAX_MEMORY_RECORDS) return records;
    const seen = Object.create(null);
    const deduped = [];
    for (let i = records.length - 1; i >= 0; i--) {
      const r = records[i];
      if (seen[r.id]) continue;
      seen[r.id] = true;
      deduped.unshift(r);
    }
    if (deduped.length <= MAX_MEMORY_RECORDS) return deduped;
    const out = deduped.slice();
    let idx = 0;
    while (out.length > MAX_MEMORY_RECORDS && idx < out.length) {
      if (!_isProtectedRecord(out[idx])) out.splice(idx, 1);
      else idx++;
    }
    if (out.length > MAX_MEMORY_RECORDS) out.splice(0, out.length - MAX_MEMORY_RECORDS);
    return out;
  }

  function normalizeMemState(rawMem) {
    if (!_isPlainObj(rawMem)) return createInitialMemState();
    const list = Array.isArray(rawMem.records) ? rawMem.records : [];
    let clean = [];
    let maxSeq = Number.isInteger(rawMem.seq) && rawMem.seq >= 0 ? rawMem.seq : 0;
    for (let i = 0; i < list.length; i++) {
      const item = _normalizeSavedRecord(list[i]);
      if (!item) continue;
      if (item.seq > maxSeq) maxSeq = item.seq;
      clean.push(item);
    }
    clean = _compactRecordsOverLimit(clean);
    return { seq: maxSeq, records: clean };
  }

  function _splitVisibleAndCutaway(rawFloorText) {
    const proseOnly = String(rawFloorText || '').replace(NON_PROSE_STRIP_RE, ' ');
    const cutParts = [];
    CUTAWAY_SPLIT_RE.lastIndex = 0;
    let m;
    while ((m = CUTAWAY_SPLIT_RE.exec(proseOnly)) !== null) cutParts.push(m[1]);
    const visible = proseOnly.replace(CUTAWAY_SPLIT_RE, ' ');
    return { visible: visible, cutaway: cutParts.join('\n') };
  }

  function _extractKeywords(text) {
    const clean = String(text || '').replace(/[，。！？、；：“”‘’（）()【】\[\]\s·—…]+/g, ' ').trim();
    const out = [];
    const segs = clean.split(' ');
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      if (s.length < 2) continue;
      for (let k = 0; k <= s.length - 2 && out.length < 18; k++) {
        const bi = s.slice(k, k + 2);
        if (!STOP_TOKENS[bi] && out.indexOf(bi) < 0) out.push(bi);
      }
    }
    return out;
  }

  function _isCutawayExclusiveFact(factText, topicText, floorCtx) {
    if (!floorCtx) return false;
    if (floorCtx.audience === 'reader_only' && !floorCtx.relayedToUser) return true;
    if (typeof floorCtx.text !== 'string' || floorCtx.text.indexOf('cutaway:reader_only') < 0) return false;
    const zones = _splitVisibleAndCutaway(floorCtx.text);
    if (!zones.cutaway.trim()) return false;
    const tokens = _extractKeywords((topicText || '') + ' ' + factText);
    let cutHits = 0;
    let visHits = 0;
    for (let i = 0; i < tokens.length; i++) {
      if (zones.cutaway.indexOf(tokens[i]) >= 0) cutHits++;
      if (zones.visible.indexOf(tokens[i]) >= 0) visHits++;
    }
    return cutHits > 0 && visHits === 0;
  }

  function _inferDefaultAudience(actors, stateSnap, cutawayOnly) {
    const present = (stateSnap && stateSnap._route && Array.isArray(stateSnap._route.present))
      ? stateSnap._route.present
      : ['c1'];
    const base = actors.length > 0 ? actors.slice() : present.slice();
    if (!cutawayOnly && base.indexOf('user') < 0) base.unshift('user');
    return _normalizeAudienceList(base, []);
  }

  function _resolveEffectiveRealm(stateSnap) {
    const route = stateSnap && stateSnap._route;
    if (route && route.closing && route.fromRealm) return route.fromRealm;
    return (stateSnap && NS.schema.REALM_CODES.indexOf(stateSnap._realm) >= 0) ? stateSnap._realm : 'r1';
  }

  function _resolveAudienceForSeed(rawObj, actors, stateSnap, cutawayOnly) {
    const base = Array.isArray(rawObj.audience)
      ? _normalizeAudienceList(rawObj.audience, [])
      : _inferDefaultAudience(actors, stateSnap, cutawayOnly);
    return cutawayOnly ? base.filter(function (a) { return a !== 'user'; }) : base;
  }

  function _isDuplicateLatestRecord(records, cand) {
    for (let i = records.length - 1; i >= 0; i--) {
      const prev = records[i];
      if (prev.id !== cand.id) continue;
      return prev.text === cand.text && prev.status === cand.status && JSON.stringify(prev.audience) === JSON.stringify(cand.audience);
    }
    return false;
  }

  function _buildMemoryCandidate(rawObj, text, stateSnap, floorCtx) {
    const topic = typeof rawObj.topic === 'string' ? rawObj.topic.trim().slice(0, 32) : '';
    const cutawayOnly = Boolean(rawObj.readerOnly) || _isCutawayExclusiveFact(text, topic, floorCtx);
    const actors = _normalizeActorList(rawObj.actors || rawObj.who, text);
    const effRealm = (typeof rawObj.realm === 'string' && NS.schema.REALM_CODES.indexOf(rawObj.realm) >= 0)
      ? rawObj.realm
      : _resolveEffectiveRealm(stateSnap);
    return {
      id: (typeof rawObj.id === 'string' && rawObj.id.trim()) ? rawObj.id.trim().slice(0, 48) : ('m_' + effRealm + '_' + _fnvHex(text)),
      realm: effRealm,
      act: (stateSnap && Number.isInteger(stateSnap._act)) ? stateSnap._act : 1,
      kind: MEMORY_KINDS.indexOf(rawObj.kind) >= 0 ? rawObj.kind : 'fact',
      topic: topic,
      text: text,
      actors: actors,
      audience: _resolveAudienceForSeed(rawObj, actors, stateSnap, cutawayOnly),
      status: MEMORY_STATUSES.indexOf(rawObj.status) >= 0 ? rawObj.status : 'open',
      origin: _normalizeOrigin(rawObj.origin, floorCtx)
    };
  }

  function _upsertSingleMemory(memState, seed, stateSnap, floorCtx, errors) {
    const rawObj = typeof seed === 'string' ? { text: seed } : seed;
    if (!_isPlainObj(rawObj) || typeof rawObj.text !== 'string' || !rawObj.text.trim()) {
      errors.push({ code: 'ERR_TYPE', path: 'memoryOps', detail: '记忆条目须包含非空 text 字符串' });
      return false;
    }
    const text = rawObj.text.trim().slice(0, 120);
    if (WISH_GUARD_RE.test(text)) {
      errors.push({ code: 'ERR_UNVERIFIED_FACT', path: 'memoryOps.text', detail: '愿望或假想句不得记为已发生长期事实' });
      return false;
    }
    const cand = _buildMemoryCandidate(rawObj, text, stateSnap, floorCtx);
    if (_isDuplicateLatestRecord(memState.records, cand)) return false;

    memState.seq += 1;
    cand.seq = memState.seq;
    memState.records.push(cand);
    if (memState.records.length > MAX_MEMORY_RECORDS) {
      memState.records = _compactRecordsOverLimit(memState.records);
    }
    return true;
  }

  function _closeMemoryById(memState, targetId, nextStatus, floorCtx) {
    const cleanId = typeof targetId === 'string' ? targetId.trim() : '';
    if (!cleanId) return false;
    for (let i = memState.records.length - 1; i >= 0; i--) {
      const rec = memState.records[i];
      if (rec.id !== cleanId && rec.text !== cleanId) continue;
      if (rec.status === nextStatus) return false;
      memState.seq += 1;
      memState.records.push(Object.assign({}, _clone(rec), {
        seq: memState.seq,
        status: nextStatus,
        origin: _normalizeOrigin(null, floorCtx)
      }));
      return true;
    }
    return false;
  }

  function _deriveTodoPromises(nextState, floorCtx, defaultTodoText, memState, errors) {
    if (!floorCtx || floorCtx.messageId < 1 || !Array.isArray(nextState.todos)) return false;
    let changed = false;
    for (let i = 0; i < nextState.todos.length; i++) {
      const t = nextState.todos[i];
      if (!t || t === defaultTodoText) continue;
      const effRealm = (nextState._route && nextState._route.closing && nextState._route.fromRealm)
        ? nextState._route.fromRealm
        : (nextState._realm || 'r1');
      const ok = _upsertSingleMemory(memState, {
        id: 'todo_' + effRealm + '_' + _fnvHex(t),
        kind: 'promise',
        text: t
      }, nextState, floorCtx, errors);
      if (ok) changed = true;
    }
    return changed;
  }

  /**
   * 在补丁校验阶段同步写入显式 memoryOps 并从新增约定（todos）自动衍生带来源的承诺记忆
   */
  function applyPatchMemories(nextState, rawPatch, isReconcile, floorCtx, errors) {
    nextState._mem = normalizeMemState(nextState._mem);
    let changed = false;
    const ops = (!isReconcile && Array.isArray(rawPatch.memoryOps)) ? rawPatch.memoryOps : [];
    for (let i = 0; i < ops.length; i++) {
      const op = ops[i];
      if (!_isPlainObj(op)) continue;
      if (op.op === 'cancel' || op.op === 'done') {
        if (_closeMemoryById(nextState._mem, op.id, op.op === 'done' ? 'done' : 'cancelled', floorCtx)) changed = true;
      } else if (_upsertSingleMemory(nextState._mem, op.item !== undefined ? op.item : op, nextState, floorCtx, errors)) {
        changed = true;
      }
    }
    if (rawPatch.todos !== undefined) {
      const defaults = NS.schema.createInitialState({});
      if (_deriveTodoPromises(nextState, floorCtx, defaults.todos[0], nextState._mem, errors)) changed = true;
    }
    return changed;
  }

  function _canRecallAcrossRealm(rec, viewer, curRealm, curAct, route) {
    if (viewer !== 'user') return false;
    if (curRealm === 'r2' && (curAct === 2 || curAct === 3)) {
      // D44 / D45：第二、三幕仅允许回忆首次切换前已为哥哥本人所知的第一场域经历，切换后新增概不可知
      return rec.realm === 'r1' && Number.isInteger(route.switchCutSeq) && route.switchCutSeq >= 0 && rec.seq <= route.switchCutSeq;
    }
    if (curAct < 4) return false;
    if (route.unlinked) {
      // D63：断联独立续玩后仅保留断联切点前已同步的过往记忆，断联后对侧新增经历不再同步
      return Number.isInteger(route.unlinkCutSeq) && route.unlinkCutSeq >= 0 && rec.seq <= route.unlinkCutSeq;
    }
    return true;
  }

  function _countKeywordScore(rec, q) {
    let score = (rec.topic && q.indexOf(rec.topic) >= 0) ? 5 : 0;
    const kws = _extractKeywords(rec.text);
    for (let i = 0; i < kws.length; i++) {
      if (q.indexOf(kws[i]) >= 0) score += 2;
    }
    for (let a = 0; a < rec.actors.length; a++) {
      const nm = CHAR_DISPLAY_NAMES[rec.actors[a]];
      if (nm && q.indexOf(nm) >= 0) score += 1;
    }
    return score;
  }

  function _scoreMemoryRelevance(rec, queryText, forceAllOpen, focusText) {
    if (forceAllOpen) return rec.status !== 'cancelled' ? 5 : 0;
    if (!queryText) return 0;
    const cleanQ = String(queryText).replace(NON_PROSE_STRIP_RE, ' ');
    const baseScore = _countKeywordScore(rec, cleanQ);
    const focusScore = focusText ? (_countKeywordScore(rec, String(focusText).replace(NON_PROSE_STRIP_RE, ' ')) * 2) : 0;
    const total = baseScore + focusScore;
    const hasCueBonus = total > 0 && RECALL_CUE_RE.test(cleanQ);
    return total + (hasCueBonus ? 3 : 0);
  }

  function _dedupeLatestRecords(records) {
    const latest = [];
    const seenIds = Object.create(null);
    for (let i = records.length - 1; i >= 0; i--) {
      const r = records[i];
      if (seenIds[r.id]) continue;
      seenIds[r.id] = true;
      latest.push(r);
    }
    return latest;
  }

  function _isStatusEligible(rec, options) {
    if (rec.status === 'cancelled' && !options.includeCancelled) return false;
    return !(rec.status === 'done' && options.onlyOpen);
  }

  /**
   * 按当前分支、视角受众（viewer）、场域与跨场域时序切点检索有效事实记忆（纯函数，零外部请求）
   */
  function recallFacts(stateSnap, opts) {
    const options = _isPlainObj(opts) ? opts : {};
    const st = _isPlainObj(stateSnap) ? stateSnap : NS.schema.createInitialState({});
    const mem = normalizeMemState(st._mem);
    const viewer = (typeof options.viewer === 'string' && options.viewer) ? _cleanAudienceToken(options.viewer) : 'user';
    const route = NS.schema.createInitialRouteMeta(st._route);
    const curRealm = options.realm || _resolveEffectiveRealm(st);
    const curAct = Number.isInteger(st._act) ? st._act : 1;
    const limit = (Number.isInteger(options.limit) && options.limit > 0) ? options.limit : DEFAULT_RECALL_LIMIT;
    const latestById = _dedupeLatestRecords(mem.records);

    const candidates = [];
    for (let j = 0; j < latestById.length; j++) {
      const rec = latestById[j];
      if (!_isStatusEligible(rec, options) || rec.audience.indexOf(viewer) < 0) continue;
      const crossRealm = rec.realm !== curRealm;
      if (crossRealm && !_canRecallAcrossRealm(rec, viewer, curRealm, curAct, route)) continue;
      const score = _scoreMemoryRelevance(rec, options.queryText, Boolean(options.includeAll), options.focusText);
      if (score > 0) candidates.push({ record: rec, crossRealm: crossRealm, score: score });
    }

    candidates.sort(function (a, b) {
      return (b.score - a.score) || (b.record.seq - a.record.seq);
    });
    return candidates.slice(0, limit).map(function (c) {
      return Object.assign({}, _clone(c.record), { crossRealm: c.crossRealm, score: c.score });
    });
  }

  /**
   * 将召回的事实记忆格式化为动态台账上半区的纯自然中文短句（与当前 todos 完全同文且未跨界时不重复打印）
   */
  function formatRecalledLines(recalledList, activeTodos) {
    if (!Array.isArray(recalledList) || recalledList.length === 0) return [];
    const todos = Array.isArray(activeTodos) ? activeTodos : [];
    const body = [];
    for (let i = 0; i < recalledList.length; i++) {
      const item = recalledList[i];
      if (!item.crossRealm && todos.indexOf(item.text) >= 0) continue;
      const suffix = item.status === 'done' ? '（已践行）' : '';
      const prefix = item.crossRealm ? '· [仅你本人记得的过往经历，眼前同伴未亲历] ' : '· ';
      body.push(prefix + item.text + suffix);
    }
    return body.length > 0 ? ['相关前情与旧约：'].concat(body) : [];
  }

  function normalizeBookmarkSpec(rawSpec, floorCtx) {
    if (!_isPlainObj(rawSpec)) return null;
    const title = typeof rawSpec.title === 'string' ? rawSpec.title.trim().slice(0, 32) : '';
    const summary = typeof rawSpec.summary === 'string' ? rawSpec.summary.trim().slice(0, 200) : '';
    if (!title && !summary) return null;
    const origin = _normalizeOrigin(rawSpec.origin, floorCtx);
    const id = (typeof rawSpec.id === 'string' && rawSpec.id.trim())
      ? rawSpec.id.trim().slice(0, 48)
      : ('bm_' + origin.messageId + '_' + origin.swipeId + '_' + _fnvHex(title + '|' + summary));
    return {
      id: id,
      title: title || '旅途片段收藏',
      summary: summary,
      people: _normalizeActorList(rawSpec.people, title + ' ' + summary),
      imageId: typeof rawSpec.imageId === 'string' ? rawSpec.imageId.trim().slice(0, 48) : '',
      origin: origin
    };
  }

  function upsertBookmarkList(rawList, rawSpec, fallbackCtx) {
    const norm = normalizeBookmarkSpec(rawSpec, fallbackCtx);
    if (!norm) return null;
    const list = Array.isArray(rawList) ? rawList.filter(function (b) { return b && b.id !== norm.id; }) : [];
    list.push(norm);
    return { list: list, bookmark: norm };
  }

  function removeBookmarkList(rawList, bookmarkId) {
    const prev = Array.isArray(rawList) ? rawList : [];
    const next = prev.filter(function (b) { return b && b.id !== bookmarkId; });
    return { list: next, removed: next.length < prev.length };
  }

  /**
   * 投影玩家个人收藏列表并标注当前分支脱离状态（detached:true 的收藏仅供玩家回看，绝不进入剧情召回）
   */
  function projectBookmarks(rawBookmarks, isOriginActiveFn) {
    const list = Array.isArray(rawBookmarks) ? rawBookmarks : [];
    const checkFn = typeof isOriginActiveFn === 'function' ? isOriginActiveFn : function () { return true; };
    const out = [];
    for (let i = 0; i < list.length; i++) {
      const norm = normalizeBookmarkSpec(list[i], null);
      if (!norm) continue;
      out.push(Object.assign({}, norm, { detached: !Boolean(checkFn(norm.origin)) }));
    }
    return out;
  }

  NS.memory = Object.freeze({
    MAX_MEMORY_RECORDS: MAX_MEMORY_RECORDS,
    createInitialMemState: createInitialMemState,
    normalizeMemState: normalizeMemState,
    applyPatchMemories: applyPatchMemories,
    recallFacts: recallFacts,
    formatRecalledLines: formatRecalledLines,
    normalizeBookmarkSpec: normalizeBookmarkSpec,
    upsertBookmarkList: upsertBookmarkList,
    removeBookmarkList: removeBookmarkList,
    projectBookmarks: projectBookmarks
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
