/**
 * @module      sm_diary
 * @updated     2026-12-25 18:05
 * @status      active
 * @reason      加固 sm_diary 三处跨场域/跨角色隔离防线（open_page 队列场域校验、commit_page 队列归属校验、materialIds 场域与角色一致性核验）
 * @deps        sm_locator, sm_schema, sm_memory
 * @provides    { MAX_MATERIALS, MAX_PAGES, MAX_QUEUE, CARRIER_CATALOG, createInitialDiaryState, normalizeDiaryState, isDiaryNonDefault, listCarriersForRealm, listVisibleDiary, prepareBatchC, getReadKnowledge, runDiaryAction, applyPatchDiaryOps, buildDiaryLedgerLines, exportDiaryForResume, createDiaryFacade }
 */
(function (root) {
  'use strict';

  const NS = root.OKH_SM || (root.OKH_SM = {});

  // 160 / 96 / 48 = 私人记录素材、已写页面与待写队列上限，控单档体积且覆盖长篇游玩
  const MAX_MATERIALS = 160;
  const MAX_PAGES = 96;
  const MAX_QUEUE = 48;
  const READ_VIAS = Object.freeze(['shown', 'gifted', 'tidying', 'glimpse', 'peek']);
  const PAGE_SOURCES = Object.freeze(['prewritten', 'batch_c', 'on_demand_b', 'prose_anchor']);

  // D69 四人在两个场域各自独立的私人记录载体目录（零破壁词、零跨侧混用）
  const CARRIER_CATALOG = Object.freeze({
    r1: Object.freeze({
      c1: Object.freeze({ carrierId: 'r1_c1', owner: 'c1', realm: 'r1', name: '法术手记与演算夹页' }),
      c2: Object.freeze({ carrierId: 'r1_c2', owner: 'c2', realm: 'r1', name: '留影收藏匣' }),
      c3: Object.freeze({ carrierId: 'r1_c3', owner: 'c3', realm: 'r1', name: '旅途手账与剪贴' }),
      c4: Object.freeze({ carrierId: 'r1_c4', owner: 'c4', realm: 'r1', name: '术式批注录' })
    }),
    r2: Object.freeze({
      c1: Object.freeze({ carrierId: 'r2_c1', owner: 'c1', realm: 'r2', name: '日记本与演算纸' }),
      c2: Object.freeze({ carrierId: 'r2_c2', owner: 'c2', realm: 'r2', name: '私人相册' }),
      c3: Object.freeze({ carrierId: 'r2_c3', owner: 'c3', realm: 'r2', name: '生活手账与日程贴页' }),
      c4: Object.freeze({ carrierId: 'r2_c4', owner: 'c4', realm: 'r2', name: '研究笔记与私人批注' })
    })
  });

  function _isObj(val) { return Boolean(val) && typeof val === 'object' && !Array.isArray(val); }
  function _clone(val) { return JSON.parse(JSON.stringify(val)); }
  function _cleanStr(val, cap) { return typeof val === 'string' ? val.trim().slice(0, cap) : ''; }
  function _isSafeInt(val) { return typeof val === 'number' && Number.isSafeInteger(val); }
  function _nonNeg(val, fb) { return (_isSafeInt(val) && val >= 0) ? val : fb; }
  function _pickEnum(list, val, fb) { return list.indexOf(val) >= 0 ? val : fb; }
  function _cleanIdList(raw) { return Array.isArray(raw) ? raw.map(function (s) { return _cleanStr(s, 48); }).filter(Boolean).slice(0, 24) : []; }

  function _fnvHex(text) {
    const str = String(text || '');
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h.toString(16);
  }

  function createInitialDiaryState() { return { seq: 0, autoPrewrite: true, materials: [], queue: [], pages: [] }; }

  function _normalizeOrigin(raw, fb) {
    const src = _isObj(raw) ? raw : {}, fall = _isObj(fb) ? fb : {};
    return {
      chatScope: _cleanStr(src.chatScope, 64) || _cleanStr(fall.chatScope, 64),
      messageId: _isSafeInt(src.messageId) ? src.messageId : _nonNeg(fall.messageId, 0),
      swipeId: _isSafeInt(src.swipeId) ? src.swipeId : _nonNeg(fall.swipeId, 0),
      digest: _cleanStr(src.digest, 48) || _cleanStr(fall.digest, 48)
    };
  }

  function _normalizeMaterial(raw) {
    if (!_isObj(raw)) return null;
    const owner = NS.schema.resolveCharCode(raw.owner), text = _cleanStr(raw.text, 160);
    if (!owner || !text) return null;
    const realm = _pickEnum(NS.schema.REALM_CODES, raw.realm, 'r1');
    const dayKey = _cleanStr(raw.dayKey, 32) || '未注日期';
    return {
      id: _cleanStr(raw.id, 48) || ('mat_' + realm + '_' + owner + '_' + _fnvHex(dayKey + '|' + text)),
      seq: (_isSafeInt(raw.seq) && raw.seq >= 1) ? raw.seq : 1,
      realm: realm, owner: owner, dayKey: dayKey, dayOrder: _nonNeg(raw.dayOrder, 0),
      text: text, knownBoundarySeq: _nonNeg(raw.knownBoundarySeq, 0),
      tone: _cleanStr(raw.tone, 32), isGuess: Boolean(raw.isGuess), canWrite: raw.canWrite !== false,
      origin: _normalizeOrigin(raw.origin, null)
    };
  }

  function _normalizeQueueItem(raw) {
    if (!_isObj(raw)) return null;
    const owner = NS.schema.resolveCharCode(raw.owner), pageId = _cleanStr(raw.pageId, 56);
    if (!owner || !pageId) return null;
    return {
      pageId: pageId, realm: _pickEnum(NS.schema.REALM_CODES, raw.realm, 'r1'), owner: owner,
      dayKey: _cleanStr(raw.dayKey, 32) || '未注日期', dayOrder: _nonNeg(raw.dayOrder, 0),
      materialIds: _cleanIdList(raw.materialIds), maxMaterialSeq: _nonNeg(raw.maxMaterialSeq, 0),
      priority: raw.priority === 'immediate' ? 'immediate' : 'batch',
      status: _pickEnum(['queued', 'written', 'failed'], raw.status, 'queued'),
      fixedAnchorText: _cleanStr(raw.fixedAnchorText, 240), torn: Boolean(raw.torn),
      origin: _normalizeOrigin(raw.origin, null)
    };
  }

  function _normalizePage(raw) {
    if (!_isObj(raw)) return null;
    const owner = NS.schema.resolveCharCode(raw.owner), pageId = _cleanStr(raw.pageId, 56), body = _cleanStr(raw.body, 1200);
    if (!owner || !pageId || !body) return null;
    return {
      pageId: pageId, realm: _pickEnum(NS.schema.REALM_CODES, raw.realm, 'r1'), owner: owner,
      dayKey: _cleanStr(raw.dayKey, 32) || '未注日期', dayOrder: _nonNeg(raw.dayOrder, 0),
      title: _cleanStr(raw.title, 48), body: body, source: _pickEnum(PAGE_SOURCES, raw.source, 'on_demand_b'),
      materialIds: _cleanIdList(raw.materialIds), cutoffDayOrder: _nonNeg(raw.cutoffDayOrder, 0),
      cutoffSeq: _nonNeg(raw.cutoffSeq, 0), readByUser: Boolean(raw.readByUser),
      readAt: _isSafeInt(raw.readAt) ? raw.readAt : -1, readVia: _pickEnum(READ_VIAS, raw.readVia, ''),
      torn: Boolean(raw.torn), origin: _normalizeOrigin(raw.origin, null)
    };
  }

  function normalizeDiaryState(raw) {
    const base = createInitialDiaryState();
    if (!_isObj(raw)) return base;
    base.autoPrewrite = raw.autoPrewrite !== false;
    let maxSeq = _nonNeg(raw.seq, 0);
    const mats = Array.isArray(raw.materials) ? raw.materials : [];
    for (let i = 0; i < mats.length; i++) {
      const m = _normalizeMaterial(mats[i]);
      if (m) { if (m.seq > maxSeq) maxSeq = m.seq; base.materials.push(m); }
    }
    const qs = Array.isArray(raw.queue) ? raw.queue : [];
    for (let j = 0; j < qs.length; j++) { const q = _normalizeQueueItem(qs[j]); if (q) base.queue.push(q); }
    const pgs = Array.isArray(raw.pages) ? raw.pages : [];
    for (let k = 0; k < pgs.length; k++) { const p = _normalizePage(pgs[k]); if (p) base.pages.push(p); }
    base.seq = maxSeq;
    base.materials = base.materials.slice(-MAX_MATERIALS);
    base.queue = base.queue.slice(-MAX_QUEUE);
    base.pages = base.pages.slice(-MAX_PAGES);
    return base;
  }

  function isDiaryNonDefault(raw) {
    return _isObj(raw) && JSON.stringify(normalizeDiaryState(raw)) !== JSON.stringify(createInitialDiaryState());
  }

  function listCarriersForRealm(realm) {
    const code = _pickEnum(NS.schema.REALM_CODES, realm, 'r1');
    return Object.values(CARRIER_CATALOG[code]).map(function (c) { return Object.assign({}, c); });
  }

  function _resolveRealm(stateSnap, explicitRealm) {
    if (NS.schema.REALM_CODES.indexOf(explicitRealm) >= 0) return explicitRealm;
    const route = stateSnap && stateSnap._route;
    if (route && route.closing && route.fromRealm) return route.fromRealm;
    return _pickEnum(NS.schema.REALM_CODES, stateSnap && stateSnap._realm, 'r1');
  }

  function _makePageId(realm, owner, dayKey, dayOrder) {
    return 'pg_' + realm + '_' + owner + '_' + ((_isSafeInt(dayOrder) && dayOrder > 0) ? ('d' + dayOrder) : _fnvHex(dayKey || '0'));
  }

  function _findPage(diary, pageId, realm, owner, dayKey) {
    for (let i = diary.pages.length - 1; i >= 0; i--) {
      const p = diary.pages[i];
      if (pageId && p.pageId === pageId) return p;
      if (!pageId && p.realm === realm && p.owner === owner && p.dayKey === dayKey) return p;
    }
    return null;
  }

  function _findQueueSlot(diary, pageId, realm, owner, dayKey) {
    for (let i = diary.queue.length - 1; i >= 0; i--) {
      const q = diary.queue[i];
      if (pageId && q.pageId === pageId) return q;
      if (!pageId && q.realm === realm && q.owner === owner && q.dayKey === dayKey) return q;
    }
    return null;
  }

  /** 为指定日期页面筛出严格受时间与知情边界约束的素材集合（严禁混入晚于该页日期的新事实） */
  function _collectBoundedMaterials(diary, realm, owner, cutoffDayOrder, cutoffSeq) {
    const out = [];
    for (let i = 0; i < diary.materials.length; i++) {
      const m = diary.materials[i];
      if (m.realm !== realm || m.owner !== owner || m.dayOrder > cutoffDayOrder) continue;
      if (cutoffSeq > 0 && m.seq > cutoffSeq && m.dayOrder === cutoffDayOrder) continue;
      out.push(_clone(m));
    }
    return out;
  }

  function _buildBackfillBrief(diary, qItem, mode) {
    const carrier = CARRIER_CATALOG[qItem.realm] && CARRIER_CATALOG[qItem.realm][qItem.owner];
    const bounded = _collectBoundedMaterials(diary, qItem.realm, qItem.owner, qItem.dayOrder, qItem.maxMaterialSeq);
    return {
      mode: mode, pageId: qItem.pageId, realm: qItem.realm, owner: qItem.owner,
      carrierName: carrier ? carrier.name : '私人记录', dayKey: qItem.dayKey,
      cutoffDayOrder: qItem.dayOrder, cutoffSeq: qItem.maxMaterialSeq,
      fixedAnchorText: qItem.fixedAnchorText || '', torn: Boolean(qItem.torn),
      materials: bounded, materialIds: bounded.map(function (m) { return m.id; }), origin: _clone(qItem.origin)
    };
  }

  /** C 路径低频合批计划生成器（零写盘）：按 (realm, owner, dayOrder) 隔离分组防未来污染 */
  function prepareBatchC(stateSnap, opts) {
    const options = _isObj(opts) ? opts : {}, diary = normalizeDiaryState(stateSnap && stateSnap._diary);
    if (!diary.autoPrewrite && !options.force) return { ok: true, skipped: true, reason: 'auto_prewrite_disabled', tasks: [] };
    const filterRealm = _resolveRealm(stateSnap, options.realm);
    const maxBatch = (_isSafeInt(options.maxBatch) && options.maxBatch > 0) ? Math.min(8, options.maxBatch) : 4;
    const tasks = [];
    for (let i = 0; i < diary.queue.length && tasks.length < maxBatch; i++) {
      const q = diary.queue[i];
      if (q.status !== 'queued' || q.realm !== filterRealm || _findPage(diary, q.pageId, q.realm, q.owner, q.dayKey)) continue;
      tasks.push(_buildBackfillBrief(diary, q, 'batch_c'));
    }
    tasks.sort(function (a, b) { return a.cutoffDayOrder - b.cutoffDayOrder; });
    return { ok: true, skipped: false, reason: '', tasks: tasks };
  }

  function _toVisiblePageDto(p) {
    const carrier = CARRIER_CATALOG[p.realm] && CARRIER_CATALOG[p.realm][p.owner];
    return {
      id: p.pageId, pageId: p.pageId, who: p.owner, realm: p.realm,
      carrier: carrier ? carrier.name : '私人记录', dateText: p.dayKey,
      title: p.title || p.dayKey, content: p.body, read: Boolean(p.readByUser), readVia: p.readVia || ''
    };
  }

  function _countRealmStats(diary, realm) {
    let pending = 0, mats = 0;
    for (let q = 0; q < diary.queue.length; q++) if (diary.queue[q].realm === realm && diary.queue[q].status === 'queued') pending++;
    for (let m = 0; m < diary.materials.length; m++) if (diary.materials[m].realm === realm) mats++;
    return { pendingCount: pending, materialCount: mats };
  }

  /** 面向前端怀表的只读私人记录列表（零写盘；默认仅返当前场域已实际翻阅过的页面） */
  function listVisibleDiary(stateSnap, opts) {
    const options = _isObj(opts) ? opts : {}, diary = normalizeDiaryState(stateSnap && stateSnap._diary);
    const realm = _resolveRealm(stateSnap, options.realm), includeUnread = Boolean(options.includeUnread);
    const revealed = (Array.isArray(options.revealedChars) && options.revealedChars.length) ? options.revealedChars : null;
    const pages = [];
    for (let i = 0; i < diary.pages.length; i++) {
      const p = diary.pages[i];
      if (p.realm !== realm || (!includeUnread && !p.readByUser)) continue;
      if (revealed && revealed.indexOf(p.owner) < 0) continue;
      pages.push(_toVisiblePageDto(p));
    }
    const counts = _countRealmStats(diary, realm);
    return { realm: realm, autoPrewrite: diary.autoPrewrite, pages: pages, pendingCount: counts.pendingCount, materialCount: counts.materialCount };
  }

  function getReadKnowledge(stateSnap, opts) {
    const options = _isObj(opts) ? opts : {}, diary = normalizeDiaryState(stateSnap && stateSnap._diary);
    const realm = _resolveRealm(stateSnap, options.realm), ownerFilter = options.owner ? NS.schema.resolveCharCode(options.owner) : '';
    const out = [];
    for (let i = 0; i < diary.pages.length; i++) {
      const p = diary.pages[i];
      if (p.realm !== realm || !p.readByUser || (ownerFilter && p.owner !== ownerFilter)) continue;
      out.push({ pageId: p.pageId, owner: p.owner, realm: p.realm, dayKey: p.dayKey, dayOrder: p.dayOrder, title: p.title, body: p.body, readAt: p.readAt, readVia: p.readVia });
    }
    return out;
  }

  function _fail(state, code, detail) {
    return { ok: false, applied: false, status: 'rejected', diskWritten: false, needsWrite: false, state: state, errors: [{ code: code, path: '_diary', detail: detail }], meta: {} };
  }

  function _enqueueMaterialForC(diary, mat, pageIdSeed, floorCtx) {
    const pageId = _cleanStr(pageIdSeed, 56) || _makePageId(mat.realm, mat.owner, mat.dayKey, mat.dayOrder);
    if (_findPage(diary, pageId, mat.realm, mat.owner, mat.dayKey)) return pageId;
    const existing = _findQueueSlot(diary, pageId, mat.realm, mat.owner, mat.dayKey);
    if (existing) {
      if (existing.materialIds.indexOf(mat.id) < 0) existing.materialIds.push(mat.id);
      if (mat.seq > existing.maxMaterialSeq) existing.maxMaterialSeq = mat.seq;
      existing.origin = _normalizeOrigin(null, floorCtx);
      return existing.pageId;
    }
    diary.queue.push({
      pageId: pageId, realm: mat.realm, owner: mat.owner, dayKey: mat.dayKey, dayOrder: mat.dayOrder,
      materialIds: [mat.id], maxMaterialSeq: mat.seq, priority: 'batch', status: 'queued',
      fixedAnchorText: '', torn: false, origin: _normalizeOrigin(null, floorCtx)
    });
    if (diary.queue.length > MAX_QUEUE) diary.queue = diary.queue.slice(-MAX_QUEUE);
    return pageId;
  }

  function _isRealmBlockedByUnlink(next, realm) {
    return Boolean(next._route && next._route.unlinked && realm !== _resolveRealm(next, ''));
  }

  function _opRecordMaterial(next, diary, spec, floorCtx) {
    const owner = NS.schema.resolveCharCode(spec.owner), text = _cleanStr(spec.text, 160);
    if (!owner || !text) return _fail(next, 'ERR_DIARY_MATERIAL', '记录素材须包含有效角色与具体内容');
    const realm = _resolveRealm(next, spec.realm);
    if (_isRealmBlockedByUnlink(next, realm)) return _fail(next, 'ERR_DIARY_REALM_ISOLATED', '断联后各侧独立记录，不得跨侧写入素材');
    diary.seq += 1;
    const dayKey = _cleanStr(spec.dayKey || next.dateText, 32) || ('第' + diary.seq + '日');
    const memSeq = _nonNeg(next._mem && next._mem.seq, 0);
    const mat = {
      id: _cleanStr(spec.id, 48) || ('mat_' + realm + '_' + owner + '_' + diary.seq),
      seq: diary.seq, realm: realm, owner: owner, dayKey: dayKey, dayOrder: _nonNeg(spec.dayOrder, diary.seq),
      text: text, knownBoundarySeq: _nonNeg(spec.knownBoundarySeq, memSeq), tone: _cleanStr(spec.tone, 32),
      isGuess: Boolean(spec.isGuess), canWrite: spec.canWrite !== false, origin: _normalizeOrigin(spec.origin, floorCtx)
    };
    diary.materials.push(mat);
    if (diary.materials.length > MAX_MATERIALS) diary.materials = diary.materials.slice(-MAX_MATERIALS);
    const queuedPageId = mat.canWrite ? _enqueueMaterialForC(diary, mat, spec.pageId, floorCtx) : '';
    return { ok: true, applied: true, status: 'material_recorded', needsWrite: false, state: next, errors: [], meta: { material: _clone(mat), queuedPageId: queuedPageId } };
  }

  function _opLockProseAnchor(next, diary, spec, floorCtx) {
    const owner = NS.schema.resolveCharCode(spec.owner);
    if (!owner) return _fail(next, 'ERR_DIARY_OWNER', '固定正文锚点须指明角色');
    const realm = _resolveRealm(next, spec.realm), dayKey = _cleanStr(spec.dayKey, 32) || '未注日期';
    const dayOrder = _nonNeg(spec.dayOrder, diary.seq + 1);
    const pageId = _cleanStr(spec.pageId, 56) || _makePageId(realm, owner, dayKey, dayOrder);
    const existingPage = _findPage(diary, pageId, realm, owner, dayKey);
    if (existingPage) {
      if (spec.torn === true) existingPage.torn = true;
      return { ok: true, applied: Boolean(spec.torn), status: 'anchor_applied', needsWrite: false, state: next, errors: [], meta: { pageId: existingPage.pageId } };
    }
    let q = _findQueueSlot(diary, pageId, realm, owner, dayKey);
    if (!q) {
      q = { pageId: pageId, realm: realm, owner: owner, dayKey: dayKey, dayOrder: dayOrder, materialIds: [], maxMaterialSeq: diary.seq, priority: 'batch', status: 'queued', fixedAnchorText: '', torn: false, origin: _normalizeOrigin(null, floorCtx) };
      diary.queue.push(q);
    }
    const anchor = _cleanStr(spec.anchorText, 240);
    if (anchor) q.fixedAnchorText = anchor;
    if (spec.torn === true) q.torn = true;
    return { ok: true, applied: true, status: 'anchor_locked', needsWrite: false, state: next, errors: [], meta: { pageId: q.pageId, fixedAnchorText: q.fixedAnchorText, torn: q.torn } };
  }

  function _opOpenPage(next, diary, spec, floorCtx) {
    const activeRealm = _resolveRealm(next, ''), reqRealm = _resolveRealm(next, spec.realm);
    if (reqRealm !== activeRealm) return _fail(next, 'ERR_DIARY_REALM_MISMATCH', '私人记录载体留在当地，无法在当前场域直接翻阅另一侧实物');
    const owner = NS.schema.resolveCharCode(spec.owner), pageId = _cleanStr(spec.pageId, 56), dayKey = _cleanStr(spec.dayKey, 32);
    const existing = _findPage(diary, pageId, reqRealm, owner, dayKey);
    if (existing) {
      if (existing.realm !== activeRealm) return _fail(next, 'ERR_DIARY_REALM_MISMATCH', '无法跨场域翻阅实体日记页');
      if (existing.readByUser) return { ok: true, applied: false, status: 'read_cached', needsWrite: false, state: next, errors: [], meta: { page: _clone(existing) } };
      existing.readByUser = true;
      existing.readAt = floorCtx ? floorCtx.messageId : 0;
      existing.readVia = _pickEnum(READ_VIAS, spec.readVia, 'shown');
      return { ok: true, applied: true, status: 'opened_first_time', needsWrite: false, state: next, errors: [], meta: { page: _clone(existing) } };
    }
    const qItem = _findQueueSlot(diary, pageId, reqRealm, owner, dayKey);
    if (!qItem) return _fail(next, 'ERR_DIARY_PAGE_NOT_FOUND', '当前记录载体中尚未积累该日页面素材');
    if (qItem.realm !== activeRealm) return _fail(next, 'ERR_DIARY_REALM_MISMATCH', '无法跨场域翻阅或补写另一侧实体记录页');
    return { ok: true, applied: false, status: 'needs_backfill', needsWrite: true, state: next, errors: [], meta: { brief: _buildBackfillBrief(diary, qItem, 'on_demand_b') } };
  }

  function _checkMaterialIsolation(diary, usedIds, target) {
    if (!Array.isArray(usedIds) || !usedIds.length) return null;
    for (let i = 0; i < usedIds.length; i++) {
      const m = diary.materials.find(function (x) { return x.id === usedIds[i]; });
      if (!m) continue;
      if (m.realm !== target.realm || m.owner !== target.owner) {
        return { code: 'ERR_DIARY_MATERIAL_SCOPE', detail: '严禁向私人记录页混入跨场域或其他角色的素材' };
      }
      if (m.dayOrder > target.dayOrder) {
        return { code: 'ERR_DIARY_FUTURE_POLLUTION', detail: '旧页严禁混入晚于该页日期的未来事实素材' };
      }
    }
    return null;
  }

  function _resolveCommitTarget(next, diary, spec) {
    const owner = NS.schema.resolveCharCode(spec.owner), body = _cleanStr(spec.body, 1200);
    const realm = _resolveRealm(next, spec.realm), dayKey = _cleanStr(spec.dayKey, 32) || '未注日期';
    const rawId = _cleanStr(spec.pageId, 56);
    const qSlot = _findQueueSlot(diary, rawId, realm, owner, dayKey);
    const dayOrder = qSlot ? qSlot.dayOrder : _nonNeg(spec.dayOrder, 0);
    const pageId = (qSlot && qSlot.pageId) || rawId || _makePageId(realm, owner, dayKey, dayOrder);
    return { owner: owner, body: body, realm: realm, dayKey: qSlot ? qSlot.dayKey : dayKey, dayOrder: dayOrder, pageId: pageId, qSlot: qSlot };
  }

  function _validateCommitTarget(next, diary, target, spec) {
    if (!target.owner || !target.body) return { code: 'ERR_DIARY_COMMIT', detail: '落盘日记页须具备有效角色与非空正文' };
    if (_isRealmBlockedByUnlink(next, target.realm)) return { code: 'ERR_DIARY_REALM_ISOLATED', detail: '断联后严禁向另一侧写入日记页' };
    if (target.qSlot && (target.qSlot.realm !== target.realm || target.qSlot.owner !== target.owner)) {
      return { code: 'ERR_DIARY_REALM_MISMATCH', detail: '待写页面归属场域或角色与提交目标不一致' };
    }
    if (_findPage(diary, target.pageId, target.realm, target.owner, target.dayKey)) return { code: 'ERR_DIARY_PAGE_IMMUTABLE', detail: '已生成的日记页固定保存，不得覆盖重写' };
    const matErr = _checkMaterialIsolation(diary, spec.materialIds, target);
    if (matErr) return matErr;
    if (target.qSlot && target.qSlot.fixedAnchorText && target.body.indexOf(target.qSlot.fixedAnchorText) < 0) return { code: 'ERR_DIARY_ANCHOR_MISMATCH', detail: '补写日记页必须保留正文已固定的原句锚点' };
    return null;
  }

  function _opCommitPage(next, diary, spec, floorCtx) {
    const target = _resolveCommitTarget(next, diary, spec);
    const err = _validateCommitTarget(next, diary, target, spec);
    if (err) return _fail(next, err.code, err.detail);
    const cutoffSeq = target.qSlot ? target.qSlot.maxMaterialSeq : diary.seq;
    const matIds = Array.isArray(spec.materialIds) ? _cleanIdList(spec.materialIds) : _collectBoundedMaterials(diary, target.realm, target.owner, target.dayOrder, cutoffSeq).map(function (m) { return m.id; });
    const markRead = Boolean(spec.markRead);
    const page = {
      pageId: target.pageId, realm: target.realm, owner: target.owner, dayKey: target.dayKey, dayOrder: target.dayOrder,
      title: _cleanStr(spec.title, 48), body: target.body, source: _pickEnum(PAGE_SOURCES, spec.source, 'on_demand_b'),
      materialIds: matIds, cutoffDayOrder: target.dayOrder, cutoffSeq: cutoffSeq,
      readByUser: markRead, readAt: markRead ? _nonNeg(floorCtx && floorCtx.messageId, 0) : -1,
      readVia: markRead ? _pickEnum(READ_VIAS, spec.readVia, 'shown') : '',
      torn: Boolean(target.qSlot && target.qSlot.torn), origin: _normalizeOrigin(spec.origin, floorCtx)
    };
    diary.pages.push(page);
    if (diary.pages.length > MAX_PAGES) diary.pages = diary.pages.slice(-MAX_PAGES);
    if (target.qSlot) target.qSlot.status = 'written';
    return { ok: true, applied: true, status: 'page_committed', needsWrite: false, state: next, errors: [], meta: { page: _clone(page) } };
  }

  function _opSetAutoPrewrite(next, diary, spec) {
    const enabled = Boolean(spec.enabled);
    if (diary.autoPrewrite === enabled) return { ok: true, applied: false, status: 'noop', needsWrite: false, state: next, errors: [], meta: { autoPrewrite: enabled } };
    diary.autoPrewrite = enabled;
    return { ok: true, applied: true, status: 'auto_prewrite_updated', needsWrite: false, state: next, errors: [], meta: { autoPrewrite: enabled } };
  }

  const ACTION_HANDLERS = Object.freeze({
    record_material: _opRecordMaterial, lock_prose_anchor: _opLockProseAnchor,
    open_page: _opOpenPage, commit_page: _opCommitPage, set_auto_prewrite: _opSetAutoPrewrite
  });

  function _stampMeta(next, floorCtx) {
    if (!_isObj(floorCtx)) return;
    next._meta.messageId = _isSafeInt(floorCtx.messageId) ? floorCtx.messageId : next._meta.messageId;
    next._meta.swipeId = _isSafeInt(floorCtx.swipeId) ? floorCtx.swipeId : next._meta.swipeId;
    if (typeof floorCtx.digest === 'string' && floorCtx.digest) next._meta.digest = floorCtx.digest;
    if (typeof floorCtx.chainDigest === 'string') next._meta.chainDigest = floorCtx.chainDigest;
    next._meta.rev = _nonNeg(next._meta.rev, 0) + 1;
  }

  function runDiaryAction(baseState, actionName, rawSpec, floorCtx) {
    const handler = ACTION_HANDLERS[actionName];
    if (typeof handler !== 'function') return _fail(baseState, 'ERR_UNKNOWN_DIARY_ACTION', '未登记的记录动作: ' + String(actionName));
    const next = _clone(baseState);
    next._diary = normalizeDiaryState(next._diary);
    const res = handler(next, next._diary, _isObj(rawSpec) ? rawSpec : {}, floorCtx);
    if (!res.ok || !res.applied) return Object.assign({}, res, { diskWritten: false, state: baseState });
    _stampMeta(next, floorCtx);
    return Object.assign({}, res, { diskWritten: true });
  }

  function applyPatchDiaryOps(nextState, rawPatch, isReconcile, floorCtx, errors) {
    if (isReconcile || !Array.isArray(rawPatch.diaryOps) || !rawPatch.diaryOps.length) return false;
    let changed = false, cur = nextState;
    for (let i = 0; i < rawPatch.diaryOps.length; i++) {
      const op = rawPatch.diaryOps[i];
      if (!_isObj(op)) continue;
      const res = runDiaryAction(cur, op.action || op.op, op, floorCtx);
      if (!res.ok) errors.push.apply(errors, res.errors);
      else if (res.applied) { cur = res.state; changed = true; }
    }
    if (changed) nextState._diary = cur._diary;
    return changed;
  }

  function _isOriginValidOnChat(chat, scope, adoptedScope, origin) {
    if (!origin || !origin.chatScope || (origin.chatScope !== scope && adoptedScope !== origin.chatScope)) return true;
    if (!Array.isArray(chat)) return false;
    const info = NS.locator.inspectFloor(chat, origin.messageId);
    return Boolean(info.ok && info.swipeId === origin.swipeId && (!origin.digest || info.digest === origin.digest));
  }

  function _dedupeByKey(list, keyName) {
    const seen = Object.create(null), out = [];
    for (let i = list.length - 1; i >= 0; i--) {
      const k = list[i] && list[i][keyName];
      if (!k || seen[k]) continue;
      seen[k] = true;
      out.unshift(_clone(list[i]));
    }
    return out;
  }

  function exportDiaryForResume(stateSnap, chat, scope, adoptedScope) {
    if (!_isObj(stateSnap) || !isDiaryNonDefault(stateSnap._diary)) return null;
    const norm = normalizeDiaryState(stateSnap._diary);
    const keepFn = function (it) { return _isOriginValidOnChat(chat, scope, adoptedScope, it.origin); };
    return {
      seq: norm.seq, autoPrewrite: norm.autoPrewrite,
      materials: _dedupeByKey(norm.materials.filter(keepFn), 'id'),
      queue: _dedupeByKey(norm.queue.filter(keepFn), 'pageId'),
      pages: _dedupeByKey(norm.pages.filter(keepFn), 'pageId')
    };
  }

  function buildDiaryLedgerLines(stateSnap, resolvedRealm) {
    if (!_isObj(stateSnap) || !stateSnap._diary) return [];
    const readPages = getReadKnowledge(stateSnap, { realm: resolvedRealm });
    if (!readPages.length) return [];
    const items = readPages.slice(-2).map(function (p) {
      const snippet = p.body.length > 36 ? (p.body.slice(0, 36) + '…') : p.body;
      return '· ' + p.dayKey + '（' + CARRIER_CATALOG[p.realm][p.owner].name + '）：' + snippet;
    });
    return ['你曾实际读到过的私人记录页（未读页与其余内容仍属个人隐私）：'].concat(items);
  }

  function _checkSourceOriginActive(chat, scope, adoptedScope, rawOrigin) {
    if (!_isObj(rawOrigin)) return true;
    if (rawOrigin.chatScope && rawOrigin.chatScope !== scope && adoptedScope !== rawOrigin.chatScope) return false;
    const info = NS.locator.inspectFloor(chat, rawOrigin.messageId);
    return Boolean(info.ok && info.swipeId === rawOrigin.swipeId && (!rawOrigin.digest || info.digest === rawOrigin.digest));
  }

  function createDiaryFacade(hooks) {
    function runAction(targetMessageId, actionName, spec, opts) {
      if (!hooks.isActive()) return { ok: false, status: 'inactive', diskWritten: false, needsWrite: false, errors: [] };
      const pre = hooks.precheckTargetFloor(targetMessageId, opts || {});
      if (!pre.ok) return Object.assign({ diskWritten: false, needsWrite: false }, pre);
      if (actionName === 'commit_page' && _isObj(spec) && spec.sourceOrigin && !_checkSourceOriginActive(pre.chat, pre.scope, hooks.getAdoptedScope(pre.scope), spec.sourceOrigin)) {
        return { ok: false, status: 'branch_mismatch', applied: false, diskWritten: false, needsWrite: false, errors: [{ code: 'ERR_DIARY_BRANCH_MISMATCH', path: '_diary', detail: '迟到日记补写结果对应旧分支或已删改楼层，已撤回' }], meta: {} };
      }
      const curIntact = hooks.readCurrentFloorIntact(pre.chat, pre.scope, pre.floor);
      const baseState = curIntact || hooks.resolveBaseForTarget(pre.chat, pre.scope, pre.floor);
      const verdict = runDiaryAction(baseState, actionName, spec, hooks.buildFloorCtx(pre.chat, pre.scope, pre.floor));
      hooks.logErrors(pre.floor, verdict.errors);
      if (!verdict.ok || !verdict.applied) return { ok: verdict.ok, status: verdict.status, applied: false, diskWritten: false, needsWrite: Boolean(verdict.needsWrite), state: baseState, errors: verdict.errors, meta: verdict.meta };
      const wr = hooks.writeFloorState(pre.scope, pre.floor, verdict.state);
      if (!wr.ok) return { ok: false, status: wr.reason, applied: false, diskWritten: false, needsWrite: false, state: baseState, errors: [{ code: 'ERR_STORE_WRITE', path: '_diary' }], meta: {} };
      hooks.emitUpdated(pre.floor.messageId, 'diary_' + actionName);
      return { ok: true, status: verdict.status, applied: true, diskWritten: true, needsWrite: false, state: verdict.state, errors: [], meta: verdict.meta };
    }
    return {
      runDiaryAction: runAction,
      listVisibleDiary: function (opts) { const q = _isObj(opts) ? opts : {}; return listVisibleDiary(hooks.resolveStateUpTo(Number.isInteger(q.maxMessageId) ? q.maxMessageId : undefined), q); },
      setDiaryAutoPrewrite: function (enabled, targetMessageId) {
        if (!hooks.isActive()) return { ok: false, autoPrewrite: Boolean(enabled), status: 'inactive' };
        const latest = Number.isInteger(targetMessageId) ? { messageId: targetMessageId } : NS.locator.locateLatestAssistantFloor(hooks.getChat());
        const res = runAction(latest ? latest.messageId : 0, 'set_auto_prewrite', { enabled: Boolean(enabled) }, {});
        return { ok: Boolean(res.ok), autoPrewrite: Boolean(enabled), status: res.status };
      },
      getDiarySnapshot: function (maxMessageId) { const st = hooks.resolveStateUpTo(maxMessageId); return normalizeDiaryState(st && st._diary); },
      prepareDiaryBatch: function (maxMessageId, opts) { return prepareBatchC(hooks.resolveStateUpTo(maxMessageId), opts); },
      getDiaryReadKnowledge: function (opts) { const q = _isObj(opts) ? opts : {}; return getReadKnowledge(hooks.resolveStateUpTo(Number.isInteger(q.maxMessageId) ? q.maxMessageId : undefined), q); }
    };
  }

  NS.diary = Object.freeze({
    MAX_MATERIALS: MAX_MATERIALS, MAX_PAGES: MAX_PAGES, MAX_QUEUE: MAX_QUEUE, CARRIER_CATALOG: CARRIER_CATALOG,
    createInitialDiaryState: createInitialDiaryState, normalizeDiaryState: normalizeDiaryState,
    isDiaryNonDefault: isDiaryNonDefault, listCarriersForRealm: listCarriersForRealm,
    listVisibleDiary: listVisibleDiary, prepareBatchC: prepareBatchC, getReadKnowledge: getReadKnowledge,
    runDiaryAction: runDiaryAction, applyPatchDiaryOps: applyPatchDiaryOps, buildDiaryLedgerLines: buildDiaryLedgerLines,
    exportDiaryForResume: exportDiaryForResume, createDiaryFacade: createDiaryFacade
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
