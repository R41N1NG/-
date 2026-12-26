/**
 * @module      sm_schema
 * @updated     2026-12-25 20:55
 * @status      active
 * @reason      1.1.0 补丁通道登记 storyOps 与 profileOps，并在内部槽 _okh_meta 增设稀疏 _profile 保护槽（严守公开 stat_data 14 根键不变）
 * @provides    { NAMESPACE_KEY, INTERNAL_META_KEY, SCHEMA_VERSION, REALM_CODES, ROUTE_PHASES, EVIDENCE_GATES, CHAR_CODES, CHAR_NAME_MAP, WATCH_STATES, CRYSTAL_STATES, PUBLIC_ROOT_KEYS, PATCH_ONLY_KEYS, resolveCharCode, createInitialRouteMeta, createInitialState, isScopeMatchedState, migrateState, splitStorageSlots, mergeStorageSlots, projectPublicView, projectUiOverlay }
 */
(function (root) {
  'use strict';

  const NS = root.OKH_SM || (root.OKH_SM = {});

  const NAMESPACE_KEY = 'stat_data';
  // 与 stat_data 并列存放受保护的楼层指纹与场域路由元数据，避免 MVU 展开 stat_data 时将系统元数据送入副请求
  const INTERNAL_META_KEY = '_okh_meta';
  // 2 = v0.1 A04 状态结构版本（新增无剧透 _route 分支路由快照并分离公开/内部存储槽位）
  const SCHEMA_VERSION = 2;

  const REALM_CODES = Object.freeze(['r1', 'r2']);
  const ROUTE_PHASES = Object.freeze(['', 'a2_init', 'a4_calm', 'a4_wane', 'a5_open', 'a5_link']);
  const EVIDENCE_GATES = Object.freeze([
    'g0207_doc',
    'g0207_conf',
    'g0207_pres',
    'g_leon',
    'g_lynn',
    'g_a5_core'
  ]);

  const CHAR_CODES = Object.freeze(['c1', 'c2', 'c3', 'c4']);
  const CHAR_NAME_MAP = Object.freeze({
    c1: 'c1',
    c2: 'c2',
    c3: 'c3',
    c4: 'c4',
    '妮丝': 'c1',
    '阿格莉·妮丝': 'c1',
    '妮娅': 'c1',
    '伊丝娜': 'c2',
    '奥罗拉': 'c3',
    '古兰': 'c4'
  });

  const INITIAL_BONDS = Object.freeze({
    c1: 85,
    c2: 62,
    c3: 65,
    c4: 82
  });

  const WATCH_STATES = Object.freeze(['走针平稳', '表壳微温', '指针卡停', '指针卡顿']);
  const CRYSTAL_STATES = Object.freeze(['pending', 'captured', 'sealed', 'failed']);

  const PUBLIC_ROOT_KEYS = Object.freeze([
    'silver',
    'locationText',
    'dateText',
    'weather',
    'watchState',
    'activity',
    'bonds',
    'bondAt',
    'bondEvents',
    'outfits',
    'vitals',
    'todos',
    'items',
    'crystal'
  ]);

  const PATCH_ONLY_KEYS = Object.freeze([
    'silverDelta',
    'rmb',
    'rmbDelta',
    'bondDelta',
    'bondEventKey',
    'memoryOps',
    'eventOps',
    'economyOps',
    'diaryOps',
    'storyOps',
    'profileOps'
  ]);

  function _isPlainObject(val) {
    return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
  }

  function _clonePlain(val) {
    return JSON.parse(JSON.stringify(val));
  }

  /**
   * 将角色代号或常用姓名归一为内部稳定编码（c1..c4），未知称呼返回空串
   * @param {string} rawKey
   * @returns {string}
   */
  function resolveCharCode(rawKey) {
    const key = typeof rawKey === 'string' ? rawKey.trim() : '';
    return Object.prototype.hasOwnProperty.call(CHAR_NAME_MAP, key) ? CHAR_NAME_MAP[key] : '';
  }

  function _buildMeta(seed) {
    const src = _isPlainObject(seed) ? seed : {};
    const msgId = Number.isInteger(src.messageId) ? src.messageId : 0;
    const swpId = Number.isInteger(src.swipeId) ? src.swipeId : 0;
    return {
      schemaVersion: SCHEMA_VERSION,
      chatScope: typeof src.chatScope === 'string' ? src.chatScope : '',
      messageId: msgId,
      swipeId: swpId,
      digest: typeof src.digest === 'string' ? src.digest : '',
      chainDigest: typeof src.chainDigest === 'string' ? src.chainDigest : '',
      parentMessageId: Number.isInteger(src.parentMessageId) ? src.parentMessageId : -1,
      parentSwipeId: Number.isInteger(src.parentSwipeId) ? src.parentSwipeId : -1,
      parentDigest: typeof src.parentDigest === 'string' ? src.parentDigest : '',
      rev: (Number.isInteger(src.rev) && src.rev >= 0) ? src.rev : 0,
      appliedTokens: Array.isArray(src.appliedTokens) ? src.appliedTokens.slice(0, 16) : []
    };
  }

  function _cleanGateArray(rawArr) {
    if (!Array.isArray(rawArr)) return [];
    const out = [];
    for (let i = 0; i < rawArr.length; i++) {
      const code = rawArr[i];
      if (typeof code === 'string' && EVIDENCE_GATES.indexOf(code) >= 0 && out.indexOf(code) < 0) {
        out.push(code);
      }
    }
    return out;
  }

  function _cleanPresentList(rawPresent) {
    if (!Array.isArray(rawPresent)) return null;
    const out = [];
    for (let i = 0; i < rawPresent.length; i++) {
      const code = resolveCharCode(rawPresent[i]);
      if (code && out.indexOf(code) < 0) out.push(code);
    }
    return out;
  }

  /**
   * 构造无剧透的分支路由元数据（开局为空数组与中性枚举代号，绝不预建未发生的剧情键名）
   * @param {Object} [seed]
   * @returns {Object}
   */
  function createInitialRouteMeta(seed) {
    const src = _isPlainObject(seed) ? seed : {};
    const fromRealm = REALM_CODES.indexOf(src.fromRealm) >= 0 ? src.fromRealm : '';
    const phase = ROUTE_PHASES.indexOf(src.phase) >= 0 ? src.phase : '';
    const settled = (Number.isInteger(src.settled) && src.settled >= 0 && src.settled <= 2) ? src.settled : 0;
    const switchCutSeq = (Number.isInteger(src.switchCutSeq) && src.switchCutSeq >= 0) ? src.switchCutSeq : -1;
    const unlinkCutSeq = (Number.isInteger(src.unlinkCutSeq) && src.unlinkCutSeq >= 0) ? src.unlinkCutSeq : -1;
    return {
      closing: Boolean(src.closing),
      fromRealm: fromRealm,
      phase: phase,
      settled: settled,
      unlinked: Boolean(src.unlinked),
      switchCutSeq: switchCutSeq,
      unlinkCutSeq: unlinkCutSeq,
      present: _cleanPresentList(src.present),
      gates: _cleanGateArray(src.gates),
      freshGates: _cleanGateArray(src.freshGates)
    };
  }

  /**
   * 创建序章 0 楼开局基准状态（倒数三秒留白，留影结果保持 pending 待定）
   * @param {Object} metaSeed
   * @returns {Object}
   */
  function createInitialState(metaSeed) {
    return {
      _act: 1,
      _realm: 'r1',
      _meta: _buildMeta(metaSeed),
      _route: createInitialRouteMeta(metaSeed && metaSeed.route),
      _mem: { seq: 0, records: [] },
      _events: { opportunities: [], bondGuard: [] },
      _story: null,
      _economy: null,
      _diary: null,
      _profile: null,
      _bookmarks: [],
      _calibrations: { rev: 0, entries: [], undoStack: [] },
      // 1200 = 12 金 00 银（1 金兑 100 银），对齐序章兄妹共同旅费基准
      silver: 1200,
      locationText: '霜叶谷·松林空地',
      dateText: '',
      weather: '初雪微风',
      watchState: '走针平稳',
      activity: '在霜叶谷松林空地配合妮丝调试延时留影晶片。',
      bonds: {
        c1: INITIAL_BONDS.c1,
        c2: INITIAL_BONDS.c2,
        c3: INITIAL_BONDS.c3,
        c4: INITIAL_BONDS.c4
      },
      bondAt: {},
      bondEvents: [],
      outfits: {},
      vitals: {},
      todos: ['在霜叶谷协助妮丝完成延时留影术试拍'],
      items: [],
      crystal: {
        status: 'pending',
        at: -1,
        swipe: -1,
        digest: ''
      }
    };
  }

  /**
   * 判定候选状态是否属于当前聊天作用域（防止新建或切换聊天时误继承其他聊天的残留变量）
   * @param {*} candidate
   * @param {string} expectedScope
   * @returns {boolean}
   */
  function isScopeMatchedState(candidate, expectedScope) {
    if (!_isPlainObject(candidate) || !_isPlainObject(candidate._meta)) return false;
    if (!expectedScope || typeof expectedScope !== 'string') return false;
    return candidate._meta.chatScope === expectedScope && Number.isInteger(candidate._meta.schemaVersion);
  }

  function _fillMissingDefaults(target, defaults) {
    let changed = false;
    for (let i = 0; i < PUBLIC_ROOT_KEYS.length; i++) {
      const key = PUBLIC_ROOT_KEYS[i];
      if (target[key] === undefined) {
        target[key] = _clonePlain(defaults[key]);
        changed = true;
      }
    }
    for (let c = 0; c < CHAR_CODES.length; c++) {
      const code = CHAR_CODES[c];
      if (!_isPlainObject(target.bonds)) {
        target.bonds = _clonePlain(defaults.bonds);
        changed = true;
      } else if (typeof target.bonds[code] !== 'number') {
        target.bonds[code] = defaults.bonds[code];
        changed = true;
      }
    }
    return changed;
  }

  function _migrateProtectedFields(next) {
    let changed = false;
    if (!Number.isInteger(next._act) || next._act < 1) { next._act = 1; changed = true; }
    if (typeof next._realm !== 'string' || REALM_CODES.indexOf(next._realm) < 0) { next._realm = 'r1'; changed = true; }
    const normRoute = createInitialRouteMeta(next._route);
    if (JSON.stringify(next._route) !== JSON.stringify(normRoute)) { next._route = normRoute; changed = true; }
    return changed;
  }

  function _migrateAuxSlots(next) {
    let changed = false;
    if (!_isPlainObject(next._events) || !Array.isArray(next._events.opportunities) || !Array.isArray(next._events.bondGuard)) {
      next._events = { opportunities: [], bondGuard: [] };
      changed = true;
    }
    const optSlots = ['_story', '_economy', '_diary', '_profile'];
    for (let i = 0; i < optSlots.length; i++) {
      const k = optSlots[i];
      if (next[k] !== null && !_isPlainObject(next[k])) { next[k] = null; changed = true; }
    }
    if (!Array.isArray(next._bookmarks)) { next._bookmarks = []; changed = true; }
    if (!_isPlainObject(next._calibrations) || !Array.isArray(next._calibrations.entries) || !Array.isArray(next._calibrations.undoStack)) {
      next._calibrations = { rev: 0, entries: [], undoStack: [] };
      changed = true;
    }
    return changed;
  }

  function _migrateMetaAndMemSlots(next) {
    let changed = false;
    if (next._meta.schemaVersion !== SCHEMA_VERSION) { next._meta.schemaVersion = SCHEMA_VERSION; changed = true; }
    if (typeof next._meta.parentDigest !== 'string') { next._meta.parentDigest = ''; changed = true; }
    if (typeof next._meta.chainDigest !== 'string') { next._meta.chainDigest = ''; changed = true; }
    if (!Array.isArray(next._meta.appliedTokens)) { next._meta.appliedTokens = []; changed = true; }
    if (!_isPlainObject(next._mem) || !Array.isArray(next._mem.records) || !Number.isInteger(next._mem.seq)) {
      next._mem = { seq: 0, records: [] };
      changed = true;
    }
    return _migrateAuxSlots(next) || changed;
  }

  /**
   * 幂等补齐同作用域旧版存档缺失字段（连跑多次结果严格一致，绝不重置既有有效进度）
   * @param {*} rawState
   * @param {string} expectedScope
   * @param {Object} [floorSeed]
   * @returns {{validScope:boolean, changed:boolean, state:Object|null}}
   */
  function migrateState(rawState, expectedScope, floorSeed) {
    if (!isScopeMatchedState(rawState, expectedScope)) {
      return { validScope: false, changed: false, state: null };
    }
    const base = createInitialState(Object.assign({}, floorSeed || {}, { chatScope: expectedScope }));
    const next = _clonePlain(rawState);
    const c1 = _fillMissingDefaults(next, base);
    const c2 = _migrateProtectedFields(next);
    const c3 = _migrateMetaAndMemSlots(next);
    return { validScope: true, changed: Boolean(c1 || c2 || c3), state: next };
  }

  /**
   * 投影只读公开视图（剥离全部 _ 前缀受保护系统字段，供前端状态栏消费）
   * @param {Object} state
   * @returns {Object|null}
   */
  function projectPublicView(state) {
    if (!_isPlainObject(state)) return null;
    const view = {};
    for (let i = 0; i < PUBLIC_ROOT_KEYS.length; i++) {
      const key = PUBLIC_ROOT_KEYS[i];
      if (state[key] !== undefined) {
        view[key] = _clonePlain(state[key]);
      }
    }
    return view;
  }

  function _copyChangedStrings(overlay, state, defaults) {
    const keys = ['locationText', 'dateText', 'weather', 'watchState', 'activity'];
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (typeof state[k] === 'string' && state[k] && state[k] !== defaults[k]) {
        overlay[k] = state[k];
      }
    }
  }

  function _extractChangedBonds(state) {
    if (!_isPlainObject(state.bonds) || !_isPlainObject(state.bondAt)) return null;
    const activeBonds = {};
    for (let c = 0; c < CHAR_CODES.length; c++) {
      const code = CHAR_CODES[c];
      if (Number.isInteger(state.bondAt[code]) && typeof state.bonds[code] === 'number') {
        activeBonds[code] = state.bonds[code];
      }
    }
    return Object.keys(activeBonds).length > 0 ? activeBonds : null;
  }

  function _hasChangedTodos(state, defaults) {
    return Array.isArray(state.todos) && JSON.stringify(state.todos) !== JSON.stringify(defaults.todos);
  }

  /**
   * 投影面向剧场怀表 UI 的稀疏覆盖层（仅输出已实际发生结算变更的字段，避免 0 楼静态默认文案遮蔽后续楼层的实时场景与天象提取）
   * @param {Object} state
   * @returns {Object|null}
   */
  function projectUiOverlay(state) {
    if (!_isPlainObject(state)) return null;
    const defaults = createInitialState({});
    const overlay = {
      silver: typeof state.silver === 'number' ? state.silver : defaults.silver,
      bondAt: _isPlainObject(state.bondAt) ? _clonePlain(state.bondAt) : {},
      bondEvents: Array.isArray(state.bondEvents) ? _clonePlain(state.bondEvents) : [],
      outfits: _isPlainObject(state.outfits) ? _clonePlain(state.outfits) : {},
      vitals: _isPlainObject(state.vitals) ? _clonePlain(state.vitals) : {}
    };
    const activeBonds = _extractChangedBonds(state);
    if (activeBonds) overlay.bonds = activeBonds;
    if (_hasChangedTodos(state, defaults)) overlay.todos = _clonePlain(state.todos);
    if (Array.isArray(state.items) && state.items.length > 0) overlay.items = _clonePlain(state.items);
    if (_isPlainObject(state.crystal)) overlay.crystal = _clonePlain(state.crystal);
    _copyChangedStrings(overlay, state, defaults);
    return overlay;
  }

  function _hasAnyEntries(box, keyA, keyB) {
    if (!_isPlainObject(box)) return false;
    return (Array.isArray(box[keyA]) && box[keyA].length > 0) || (Array.isArray(box[keyB]) && box[keyB].length > 0);
  }

  /**
   * 将完整状态拆为纯公开 stat_data 槽与受保护内部 _okh_meta 槽（防止 MVU 副请求序列化 stat_data 时暴露内部溯源字段）
   * @param {Object} fullState
   * @returns {{publicData:Object, internalMeta:Object}|null}
   */
  function splitStorageSlots(fullState) {
    if (!_isPlainObject(fullState)) return null;
    const internalMeta = {
      _act: Number.isInteger(fullState._act) ? fullState._act : 1,
      _realm: REALM_CODES.indexOf(fullState._realm) >= 0 ? fullState._realm : 'r1',
      _meta: _buildMeta(fullState._meta),
      _route: createInitialRouteMeta(fullState._route),
      _mem: _isPlainObject(fullState._mem) ? _clonePlain(fullState._mem) : { seq: 0, records: [] }
    };
    if (_hasAnyEntries(fullState._events, 'opportunities', 'bondGuard')) {
      internalMeta._events = _clonePlain(fullState._events);
    }
    if (_isPlainObject(fullState._story)) {
      internalMeta._story = _clonePlain(fullState._story);
    }
    if (_isPlainObject(fullState._economy)) {
      internalMeta._economy = _clonePlain(fullState._economy);
    }
    if (_isPlainObject(fullState._diary)) {
      internalMeta._diary = _clonePlain(fullState._diary);
    }
    if (_isPlainObject(fullState._profile)) {
      internalMeta._profile = _clonePlain(fullState._profile);
    }
    if (Array.isArray(fullState._bookmarks) && fullState._bookmarks.length > 0) {
      internalMeta._bookmarks = _clonePlain(fullState._bookmarks);
    }
    if (_hasAnyEntries(fullState._calibrations, 'entries', 'undoStack')) {
      internalMeta._calibrations = _clonePlain(fullState._calibrations);
    }
    return {
      publicData: projectPublicView(fullState),
      internalMeta: internalMeta
    };
  }

  /**
   * 从消息变量容器合并还原完整状态（兼容早期 A03 将 _meta 直接放在 stat_data 内的存档）
   * @param {Object} container
   * @returns {Object|null}
   */
  function mergeStorageSlots(container) {
    if (!_isPlainObject(container)) return null;
    const rawPublic = container[NAMESPACE_KEY];
    const rawInternal = container[INTERNAL_META_KEY];
    if (!_isPlainObject(rawPublic) && !_isPlainObject(rawInternal)) return null;
    const merged = _isPlainObject(rawPublic) ? _clonePlain(rawPublic) : {};
    if (_isPlainObject(rawInternal)) {
      merged._act = rawInternal._act;
      merged._realm = rawInternal._realm;
      merged._meta = _clonePlain(rawInternal._meta);
      merged._route = _clonePlain(rawInternal._route);
      merged._mem = _isPlainObject(rawInternal._mem) ? _clonePlain(rawInternal._mem) : { seq: 0, records: [] };
      merged._events = _isPlainObject(rawInternal._events)
        ? _clonePlain(rawInternal._events)
        : { opportunities: [], bondGuard: [] };
      merged._story = _isPlainObject(rawInternal._story) ? _clonePlain(rawInternal._story) : null;
      merged._economy = _isPlainObject(rawInternal._economy) ? _clonePlain(rawInternal._economy) : null;
      merged._diary = _isPlainObject(rawInternal._diary) ? _clonePlain(rawInternal._diary) : null;
      merged._profile = _isPlainObject(rawInternal._profile) ? _clonePlain(rawInternal._profile) : null;
      merged._bookmarks = Array.isArray(rawInternal._bookmarks) ? _clonePlain(rawInternal._bookmarks) : [];
      merged._calibrations = _isPlainObject(rawInternal._calibrations)
        ? _clonePlain(rawInternal._calibrations)
        : { rev: 0, entries: [], undoStack: [] };
    }
    return merged;
  }

  NS.schema = Object.freeze({
    NAMESPACE_KEY: NAMESPACE_KEY,
    INTERNAL_META_KEY: INTERNAL_META_KEY,
    SCHEMA_VERSION: SCHEMA_VERSION,
    REALM_CODES: REALM_CODES,
    ROUTE_PHASES: ROUTE_PHASES,
    EVIDENCE_GATES: EVIDENCE_GATES,
    CHAR_CODES: CHAR_CODES,
    CHAR_NAME_MAP: CHAR_NAME_MAP,
    WATCH_STATES: WATCH_STATES,
    CRYSTAL_STATES: CRYSTAL_STATES,
    PUBLIC_ROOT_KEYS: PUBLIC_ROOT_KEYS,
    PATCH_ONLY_KEYS: PATCH_ONLY_KEYS,
    resolveCharCode: resolveCharCode,
    createInitialRouteMeta: createInitialRouteMeta,
    createInitialState: createInitialState,
    isScopeMatchedState: isScopeMatchedState,
    migrateState: migrateState,
    splitStorageSlots: splitStorageSlots,
    mergeStorageSlots: mergeStorageSlots,
    projectPublicView: projectPublicView,
    projectUiOverlay: projectUiOverlay
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
