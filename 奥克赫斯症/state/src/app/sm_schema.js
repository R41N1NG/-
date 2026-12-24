/**
 * @module      sm_schema
 * @updated     2026-12-25 00:06
 * @status      active
 * @reason      集中声明序章状态白名单、父楼原文指纹溯源字段、开局真源默认值与幂等升级逻辑，防止未开放字段或过期父分支混入运行时
 * @provides    { NAMESPACE_KEY, SCHEMA_VERSION, CHAR_CODES, CHAR_NAME_MAP, WATCH_STATES, CRYSTAL_STATES, PUBLIC_ROOT_KEYS, PATCH_ONLY_KEYS, resolveCharCode, createInitialState, isScopeMatchedState, migrateState, projectPublicView, projectUiOverlay }
 */
(function (root) {
  'use strict';

  const NS = root.OKH_SM || (root.OKH_SM = {});

  const NAMESPACE_KEY = 'stat_data';
  // 1 = v0.1 序章状态结构版本，供跨小版本读档幂等迁移识别
  const SCHEMA_VERSION = 1;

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
    'bondDelta'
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
      parentMessageId: Number.isInteger(src.parentMessageId) ? src.parentMessageId : -1,
      parentSwipeId: Number.isInteger(src.parentSwipeId) ? src.parentSwipeId : -1,
      parentDigest: typeof src.parentDigest === 'string' ? src.parentDigest : '',
      rev: (Number.isInteger(src.rev) && src.rev >= 0) ? src.rev : 0,
      appliedTokens: Array.isArray(src.appliedTokens) ? src.appliedTokens.slice(0, 16) : []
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
    let changed = _fillMissingDefaults(next, base);

    if (!Number.isInteger(next._act) || next._act < 1) {
      next._act = 1;
      changed = true;
    }
    if (typeof next._realm !== 'string' || !next._realm) {
      next._realm = 'r1';
      changed = true;
    }
    if (next._meta.schemaVersion !== SCHEMA_VERSION) {
      next._meta.schemaVersion = SCHEMA_VERSION;
      changed = true;
    }
    if (typeof next._meta.parentDigest !== 'string') {
      next._meta.parentDigest = '';
      changed = true;
    }
    if (!Array.isArray(next._meta.appliedTokens)) {
      next._meta.appliedTokens = [];
      changed = true;
    }
    return { validScope: true, changed: changed, state: next };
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

  NS.schema = Object.freeze({
    NAMESPACE_KEY: NAMESPACE_KEY,
    SCHEMA_VERSION: SCHEMA_VERSION,
    CHAR_CODES: CHAR_CODES,
    CHAR_NAME_MAP: CHAR_NAME_MAP,
    WATCH_STATES: WATCH_STATES,
    CRYSTAL_STATES: CRYSTAL_STATES,
    PUBLIC_ROOT_KEYS: PUBLIC_ROOT_KEYS,
    PATCH_ONLY_KEYS: PATCH_ONLY_KEYS,
    resolveCharCode: resolveCharCode,
    createInitialState: createInitialState,
    isScopeMatchedState: isScopeMatchedState,
    migrateState: migrateState,
    projectPublicView: projectPublicView,
    projectUiOverlay: projectUiOverlay
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
