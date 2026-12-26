/**
 * @module      sm_story
 * @updated     2026-12-25 18:05
 * @status      active
 * @reason      联动 sm_economy.onRealmSwitch 在双侧切换时懒初始化 r2 日常资金并保持两侧资金零收支独立隔离
 * @deps        sm_schema, sm_memory, sm_economy
 * @provides    { MAX_OBSERVATIONS, MAX_CLUES, createInitialStoryState, normalizeStoryState, captureSideSnapshot, applySideSnapshot, isStoryNonDefault, runStoryAction, buildStoryLedgerLines, createStoryFacade }
 */
(function (root) {
  'use strict';

  const NS = root.OKH_SM || (root.OKH_SM = {});
  // 32 / 24 = 稀疏存档上限，保留关键观察与查证节点并控制单楼变量体积
  const MAX_OBSERVATIONS = 32;
  const MAX_CLUES = 24;
  const OBS_KINDS = Object.freeze(['check', 'episode', 'recovery', 'spell_test', 'fatal']);
  const CLUE_LEVELS = Object.freeze(['observation', 'hypothesis', 'verified']);
  const SIDE_FIELDS = Object.freeze([
    'silver', 'locationText', 'dateText', 'weather', 'watchState', 'activity',
    'bonds', 'bondAt', 'bondEvents', 'outfits', 'vitals', 'todos', 'items', 'crystal'
  ]);

  function _isObj(val) { return Boolean(val) && typeof val === 'object' && !Array.isArray(val); }
  function _clone(val) { return JSON.parse(JSON.stringify(val)); }
  function _cleanStr(val, cap) { return typeof val === 'string' ? val.trim().slice(0, cap) : ''; }

  function _defaultDutySide(qualUser) {
    return { holder: 'c1', qualUser: Boolean(qualUser), handoverCount: 0, nightSwapped: false, settled: false, settledNote: '' };
  }

  function createInitialStoryState() {
    return {
      sides: { r1: null, r2: null },
      linked: false, lastSyncedSeq: 0,
      watchShiftUnlocked: false, lastShiftNightKey: '',
      pendingBridge: '', pendingArrivalMode: '',
      observations: [], clues: [],
      methodKnown: false, c1Aware: { r1: false, r2: false },
      // r2 在故事开始前已由长期照护唤起接替资格；r1 须待第四阶段亲自唤醒方才具备（D91）
      duty: { r1: _defaultDutySide(false), r2: _defaultDutySide(true) },
      fadeStage: 0
    };
  }

  function _normalizeDutySide(raw, fallbackQual) {
    const src = _isObj(raw) ? raw : {};
    return {
      holder: src.holder === 'user' ? 'user' : 'c1',
      qualUser: typeof src.qualUser === 'boolean' ? src.qualUser : Boolean(fallbackQual),
      handoverCount: (Number.isInteger(src.handoverCount) && src.handoverCount >= 0) ? src.handoverCount : 0,
      nightSwapped: Boolean(src.nightSwapped),
      settled: Boolean(src.settled),
      settledNote: _cleanStr(src.settledNote, 96)
    };
  }

  function _normalizeObsList(rawList) {
    const out = [];
    if (!Array.isArray(rawList)) return out;
    for (let i = 0; i < rawList.length && out.length < MAX_OBSERVATIONS; i++) {
      const it = rawList[i], note = _isObj(it) ? _cleanStr(it.note, 140) : '';
      if (!note) continue;
      out.push({
        id: _cleanStr(it.id, 40) || ('obs_' + (out.length + 1)),
        side: NS.schema.REALM_CODES.indexOf(it.side) >= 0 ? it.side : 'r1',
        dateText: _cleanStr(it.dateText, 32),
        kind: OBS_KINDS.indexOf(it.kind) >= 0 ? it.kind : 'check',
        note: note, warning: Boolean(it.warning)
      });
    }
    return out;
  }

  function _normalizeClueList(rawList) {
    const out = [];
    if (!Array.isArray(rawList)) return out;
    for (let i = 0; i < rawList.length && out.length < MAX_CLUES; i++) {
      const it = rawList[i], note = _isObj(it) ? _cleanStr(it.note, 140) : '';
      if (!note) continue;
      out.push({
        id: _cleanStr(it.id, 40) || ('clue_' + (out.length + 1)),
        side: NS.schema.REALM_CODES.indexOf(it.side) >= 0 ? it.side : 'r1',
        level: CLUE_LEVELS.indexOf(it.level) >= 0 ? it.level : 'observation',
        topic: _cleanStr(it.topic, 32), note: note
      });
    }
    return out;
  }

  function _normalizeSideSnapshot(raw) {
    if (!_isObj(raw)) return null;
    const snap = {};
    for (let i = 0; i < SIDE_FIELDS.length; i++) {
      if (raw[SIDE_FIELDS[i]] !== undefined) snap[SIDE_FIELDS[i]] = _clone(raw[SIDE_FIELDS[i]]);
    }
    if (_isObj(raw.pausedAt)) {
      snap.pausedAt = {
        dateText: _cleanStr(raw.pausedAt.dateText, 32),
        locationText: _cleanStr(raw.pausedAt.locationText, 64),
        activity: _cleanStr(raw.pausedAt.activity, 120)
      };
    }
    return snap;
  }

  function normalizeStoryState(raw) {
    const base = createInitialStoryState();
    if (!_isObj(raw)) return base;
    const sides = _isObj(raw.sides) ? raw.sides : {};
    const aware = _isObj(raw.c1Aware) ? raw.c1Aware : {};
    const duty = _isObj(raw.duty) ? raw.duty : {};
    return {
      sides: { r1: _normalizeSideSnapshot(sides.r1), r2: _normalizeSideSnapshot(sides.r2) },
      linked: Boolean(raw.linked),
      lastSyncedSeq: (Number.isInteger(raw.lastSyncedSeq) && raw.lastSyncedSeq >= 0) ? raw.lastSyncedSeq : 0,
      watchShiftUnlocked: Boolean(raw.watchShiftUnlocked),
      lastShiftNightKey: _cleanStr(raw.lastShiftNightKey, 32),
      pendingBridge: _cleanStr(raw.pendingBridge, 160),
      pendingArrivalMode: ['next_morning', 'keep_night', 'epilogue_resume'].indexOf(raw.pendingArrivalMode) >= 0 ? raw.pendingArrivalMode : '',
      observations: _normalizeObsList(raw.observations),
      clues: _normalizeClueList(raw.clues),
      methodKnown: Boolean(raw.methodKnown),
      c1Aware: { r1: Boolean(aware.r1), r2: Boolean(aware.r2) },
      duty: { r1: _normalizeDutySide(duty.r1, false), r2: _normalizeDutySide(duty.r2, true) },
      fadeStage: (Number.isInteger(raw.fadeStage) && raw.fadeStage >= 0 && raw.fadeStage <= 4) ? raw.fadeStage : 0
    };
  }

  function isStoryNonDefault(rawStory) {
    return _isObj(rawStory) && JSON.stringify(normalizeStoryState(rawStory)) !== JSON.stringify(createInitialStoryState());
  }

  function captureSideSnapshot(state, markPaused) {
    const snap = {};
    for (let i = 0; i < SIDE_FIELDS.length; i++) {
      if (state[SIDE_FIELDS[i]] !== undefined) snap[SIDE_FIELDS[i]] = _clone(state[SIDE_FIELDS[i]]);
    }
    if (markPaused) {
      snap.pausedAt = {
        dateText: _cleanStr(state.dateText, 32),
        locationText: _cleanStr(state.locationText, 64),
        activity: _cleanStr(state.activity, 120)
      };
    }
    return snap;
  }

  function _defaultSideTemplate(side, overrides) {
    const ov = _isObj(overrides) ? overrides : {};
    if (side === 'r2') {
      return {
        silver: 0, locationText: _cleanStr(ov.locationText, 64) || '圣白桦特护区·七号房间',
        dateText: _cleanStr(ov.dateText, 32) || '', weather: _cleanStr(ov.weather, 40) || '深秋清冷',
        watchState: _cleanStr(ov.watchState, 24) || '走针平稳',
        activity: _cleanStr(ov.activity, 140) || '陪在妮丝身旁回应她眼下在意的事。',
        bonds: _isObj(ov.bonds) ? _clone(ov.bonds) : { c1: 85, c2: 60, c3: 64, c4: 72 },
        bondAt: {}, bondEvents: [],
        outfits: _isObj(ov.outfits) ? _clone(ov.outfits) : {},
        vitals: _isObj(ov.vitals) ? _clone(ov.vitals) : {},
        todos: Array.isArray(ov.todos) ? _clone(ov.todos) : ['陪妮丝核对她写在本子上的问题'],
        items: Array.isArray(ov.items) ? _clone(ov.items) : [],
        crystal: { status: 'pending', at: -1, swipe: -1, digest: '' }
      };
    }
    return captureSideSnapshot(NS.schema.createInitialState({}), false);
  }

  function applySideSnapshot(nextState, side, overrides) {
    const stored = nextState._story && nextState._story.sides ? nextState._story.sides[side] : null;
    const tpl = stored ? _clone(stored) : _defaultSideTemplate(side, overrides);
    const ov = _isObj(overrides) ? overrides : {};
    for (let i = 0; i < SIDE_FIELDS.length; i++) {
      const k = SIDE_FIELDS[i];
      if (ov[k] !== undefined) nextState[k] = _clone(ov[k]);
      else if (tpl[k] !== undefined) nextState[k] = _clone(tpl[k]);
    }
  }

  function _fail(state, code, detail) {
    return { ok: false, applied: false, state: state, errors: [{ code: code, path: '_story', detail: detail }], meta: {} };
  }
  function _ok(nextState, meta) { return { ok: true, applied: true, state: nextState, errors: [], meta: meta || {} }; }

  function _collectUnsyncedFromSide(state, sourceSide, sinceSeq) {
    const mem = NS.memory.normalizeMemState(state._mem), out = [];
    for (let i = 0; i < mem.records.length; i++) {
      const r = mem.records[i];
      if (r.status === 'cancelled' || r.realm !== sourceSide || r.seq <= sinceSeq || r.audience.indexOf('user') < 0) continue;
      out.push(_clone(r));
    }
    return out;
  }

  function _opEnterAct2(next, spec) {
    if (spec.closing) {
      next._route.closing = true;
      next._route.fromRealm = next._realm || 'r1';
      next._story.pendingBridge = _cleanStr(spec.bridgeNote, 160);
      return _ok(next, { stage: 'act2_closing', realm: next._realm });
    }
    if ((next._realm || 'r1') === 'r1') {
      next._story.sides.r1 = captureSideSnapshot(next, false);
      if (next._route.switchCutSeq < 0) next._route.switchCutSeq = NS.memory.normalizeMemState(next._mem).seq;
    }
    next._act = 2; next._realm = 'r2';
    next._route.closing = false; next._route.fromRealm = ''; next._route.phase = 'a2_init';
    applySideSnapshot(next, 'r2', spec.r2Seed);
    if (NS.economy) NS.economy.onRealmSwitch(next, 'r1', 'r2', spec.r2Seed);
    next._story.pendingBridge = _cleanStr(spec.bridgeNote || next._story.pendingBridge, 160);
    next._story.pendingArrivalMode = '';
    return _ok(next, { stage: 'act2_entered', switchCutSeq: next._route.switchCutSeq });
  }

  function _opSettleAct2Or3(next, spec) {
    if (next._realm !== 'r2' || next._act < 2) return _fail(next, 'ERR_STAGE_ORDER', '仅在第二阶段进入目标侧后可推进至常规日常');
    next._route.phase = ''; next._story.pendingBridge = '';
    if (spec.toAct3 && next._act < 3) next._act = 3;
    return _ok(next, { act: next._act, phase: '' });
  }

  function _opEnterAct4(next, spec) {
    if (spec.wokeByUser !== true) return _fail(next, 'ERR_ACT4_REQUIRE_USER_WAKE', '第四阶段须保留主角亲自呼唤并唤醒她的一刻，不得由旁人代劳');
    if (next._realm === 'r2') next._story.sides.r2 = captureSideSnapshot(next, false);
    const memNow = NS.memory.normalizeMemState(next._mem);
    const syncedFromR2 = _collectUnsyncedFromSide(next, 'r2', next._story.lastSyncedSeq);
    next._act = 4; next._realm = 'r1';
    next._route.closing = false; next._route.fromRealm = ''; next._route.phase = 'a4_calm';
    applySideSnapshot(next, 'r1', spec.r1Seed);
    if (NS.economy) NS.economy.onRealmSwitch(next, 'r2', 'r1', spec.r1Seed);
    next._story.linked = true; next._story.duty.r1.qualUser = true;
    next._story.lastSyncedSeq = memNow.seq;
    next._story.pendingBridge = _cleanStr(spec.bridgeNote, 160);
    next._story.pendingArrivalMode = '';
    return _ok(next, { stage: 'act4_calm', syncedRecords: syncedFromR2 });
  }

  function _opEnterAct4Decline(next, spec) {
    if (next._act !== 4 || next._realm !== 'r1') return _fail(next, 'ERR_STAGE_ORDER', '须先完成第四阶段回归方能进入后续偶发失手阶段');
    if (spec.afterCalmPeriod !== true) return _fail(next, 'ERR_ACT4_CALM_REQUIRED', '刚醒来时应先经历一段如常日子，不得立刻写成失常');
    next._route.phase = 'a4_wane'; next._story.pendingBridge = '';
    return _ok(next, { stage: 'act4_wane' });
  }

  function _opListenEcho(next) {
    if (!next._story.linked) return _fail(next, 'ERR_ECHO_NOT_LINKED', '两侧记忆尚未贯通，当前无法借怀表接收回响');
    if (next._route.unlinked) return _fail(next, 'ERR_ECHO_UNLINKED', '联系已停驻，怀表不再传来新的异地回响');
    const otherSide = next._realm === 'r1' ? 'r2' : 'r1';
    const memNow = NS.memory.normalizeMemState(next._mem);
    const synced = _collectUnsyncedFromSide(next, otherSide, next._story.lastSyncedSeq);
    next._story.lastSyncedSeq = memNow.seq;
    return _ok(next, { syncedCount: synced.length, syncedRecords: synced, fromSide: otherSide });
  }

  function _opAct5RevealOrUnlock(next, spec) {
    if (next._act < 4) return _fail(next, 'ERR_STAGE_ORDER', '须先完成第四阶段经历方可进入第五阶段揭示');
    next._act = Math.max(next._act, 5);
    if (spec.unlockShift) {
      next._route.phase = 'a5_link'; next._story.watchShiftUnlocked = true; next._story.pendingBridge = '';
      return _ok(next, { stage: 'act5_link', watchShiftUnlocked: true });
    }
    next._route.phase = 'a5_open'; next._story.watchShiftUnlocked = false;
    next._story.pendingBridge = _cleanStr(spec.bridgeNote, 160);
    return _ok(next, { stage: 'act5_open', watchShiftUnlocked: false });
  }

  function _validateShiftPreconditions(next, spec) {
    if (next._act < 5 || !next._story.watchShiftUnlocked) return { code: 'ERR_SHIFT_LOCKED', detail: '第五阶段开场揭示完成前不得主动凝神跨侧' };
    if (next._route.unlinked || next._story.fadeStage >= 4) return { code: 'ERR_SHIFT_UNLINKED', detail: '联系已停驻，怀表仅剩走针声，不再跨侧凝神' };
    if (spec.inDanger) return { code: 'ERR_SHIFT_UNSAFE', detail: '交手或急性险情期间怀表不提供脱险特权' };
    if (spec.isNight !== true || spec.deliberate !== true) return { code: 'ERR_SHIFT_NOT_DELIBERATE_NIGHT', detail: '仅限安全夜晚主动凝神触发，寻常入睡或看表不自行跨侧' };
    const nightKey = _cleanStr(spec.nightKey, 32);
    if (!nightKey || nightKey === next._story.lastShiftNightKey) return { code: 'ERR_SHIFT_NIGHT_LIMIT', detail: '同一夜仅限主动凝神一次，次夜恢复' };
    return null;
  }

  function _opShiftByWatch(next, spec) {
    const err = _validateShiftPreconditions(next, spec);
    if (err) return _fail(next, err.code, err.detail);
    const fromSide = next._realm || 'r1', toSide = fromSide === 'r1' ? 'r2' : 'r1';
    const memNow = NS.memory.normalizeMemState(next._mem);
    const syncedFromTarget = _collectUnsyncedFromSide(next, toSide, next._story.lastSyncedSeq);
    const syncedFromOrigin = _collectUnsyncedFromSide(next, fromSide, next._story.lastSyncedSeq);
    next._story.sides[fromSide] = captureSideSnapshot(next, false);
    next._realm = toSide; next._route.closing = false; next._route.fromRealm = '';
    applySideSnapshot(next, toSide, spec.targetSeed);
    if (NS.economy) NS.economy.onRealmSwitch(next, fromSide, toSide, spec.targetSeed);
    next._story.lastShiftNightKey = _cleanStr(spec.nightKey, 32);
    next._story.lastSyncedSeq = memNow.seq;
    next._story.pendingArrivalMode = spec.targetBusyNight ? 'keep_night' : 'next_morning';
    next._story.pendingBridge = _cleanStr(spec.bridgeNote, 160);
    // D65：处于末次预感窗口（fadeStage=3）的最后一次跨侧完整同步后自然步入停驻断联
    let finalLinkCompleted = false;
    if (next._story.fadeStage === 3) {
      next._story.fadeStage = 4; next._route.unlinked = true;
      next._route.unlinkCutSeq = memNow.seq; next.watchState = '走针平稳';
      finalLinkCompleted = true;
    }
    return _ok(next, {
      fromSide: fromSide, toSide: toSide, arrivalMode: next._story.pendingArrivalMode,
      syncedBothCount: syncedFromTarget.length + syncedFromOrigin.length,
      syncedFromTarget: syncedFromTarget, finalLinkCompleted: finalLinkCompleted
    });
  }

  function _opRecordObservation(next, spec) {
    const side = NS.schema.REALM_CODES.indexOf(spec.side) >= 0 ? spec.side : next._realm;
    const kind = OBS_KINDS.indexOf(spec.kind) >= 0 ? spec.kind : 'check';
    const note = _cleanStr(spec.note, 140);
    if (!note) return _fail(next, 'ERR_OBS_EMPTY', '观察记录内容不能为空');
    if (kind === 'fatal' && !next._story.observations.some(function (o) { return o.side === side && o.warning; })) {
      return _fail(next, 'ERR_UNWARRANTED_FATAL', '缺乏前期预警与实际干预窗口，不得凭空判离世（D53）');
    }
    const item = {
      id: _cleanStr(spec.id, 40) || ('obs_' + (next._story.observations.length + 1)),
      side: side, dateText: _cleanStr(spec.dateText || next.dateText, 32),
      kind: kind, note: note, warning: Boolean(spec.warning)
    };
    next._story.observations.push(item);
    if (next._story.observations.length > MAX_OBSERVATIONS) next._story.observations = next._story.observations.slice(-MAX_OBSERVATIONS);
    return _ok(next, { recorded: item });
  }

  function _opRecordClue(next, spec) {
    const side = NS.schema.REALM_CODES.indexOf(spec.side) >= 0 ? spec.side : next._realm;
    const level = CLUE_LEVELS.indexOf(spec.level) >= 0 ? spec.level : 'observation';
    const note = _cleanStr(spec.note, 140);
    if (!note) return _fail(next, 'ERR_CLUE_EMPTY', '线索记录内容不能为空');
    const clue = {
      id: _cleanStr(spec.id, 40) || ('clue_' + (next._story.clues.length + 1)),
      side: side, level: level, topic: _cleanStr(spec.topic, 32), note: note
    };
    const idx = next._story.clues.findIndex(function (c) { return c.id === clue.id; });
    if (idx >= 0) next._story.clues[idx] = clue;
    else next._story.clues.push(clue);
    if (next._story.clues.length > MAX_CLUES) next._story.clues = next._story.clues.slice(-MAX_CLUES);
    // D91：第四阶段之前即便取得线索，绝不提前赋予 r1 资格或提前贯通两侧记忆
    if (level === 'verified' && next._act >= 5 && spec.revealsCore) {
      if (next._route.gates.indexOf('g_a5_core') < 0) next._route.gates.push('g_a5_core');
      if (spec.informC1) next._story.c1Aware[side] = true;
    }
    if (level === 'verified' && next._act >= 5 && spec.revealsMethod) next._story.methodKnown = true;
    return _ok(next, { clue: clue, methodKnown: next._story.methodKnown });
  }

  function _opAttemptHandover(next, spec) {
    const side = NS.schema.REALM_CODES.indexOf(spec.side) >= 0 ? spec.side : next._realm;
    const toHolder = spec.toHolder === 'none' ? 'none' : (spec.toHolder === 'c1' ? 'c1' : 'user');
    if (toHolder === 'none') return _fail(next, 'ERR_HANDOVER_GAP', '承担不能出现无人接手的空档');
    const dutySide = next._story.duty[side];
    if (toHolder === 'user' && !dutySide.qualUser) return _fail(next, 'ERR_HANDOVER_NO_QUAL', '接替方在当前生活侧尚未具备承担资格');
    if (spec.userWilling !== true || spec.partnerConsented !== true || spec.partnerAwake === false) {
      return _fail(next, 'ERR_HANDOVER_PRECONDITION', '交接须双方清醒且真实同意，不得趁睡代劳或凭好感与暗号替代');
    }
    if (spec.takerAble === false) return _fail(next, 'ERR_HANDOVER_ABILITY', '接手方眼下缺乏足够余力，须另作商量');
    dutySide.holder = toHolder; dutySide.handoverCount += 1; dutySide.nightSwapped = toHolder === 'user';
    next._act = Math.max(next._act, 6); next._story.pendingBridge = '';
    return _ok(next, { side: side, holder: dutySide.holder, handoverCount: dutySide.handoverCount, nightSwapped: dutySide.nightSwapped });
  }

  function _opMarkSettled(next, spec) {
    const side = NS.schema.REALM_CODES.indexOf(spec.side) >= 0 ? spec.side : next._realm;
    const dutySide = next._story.duty[side];
    dutySide.settled = spec.settled !== false;
    dutySide.settledNote = _cleanStr(spec.note, 96);
    const count = (next._story.duty.r1.settled ? 1 : 0) + (next._story.duty.r2.settled ? 1 : 0);
    next._route.settled = count;
    if (count > 0 && next._act < 6) next._act = 6;
    return _ok(next, { side: side, settledCount: count });
  }

  function _opAdvanceFade(next, spec) {
    if (next._route.settled < 2) return _fail(next, 'ERR_FADE_ONE_SIDED', '仅一边安顿时联系照常维系，须两边皆安顿方才进入渐淡（D62）');
    const target = Number.isInteger(spec.stage) ? spec.stage : (next._story.fadeStage + 1);
    if (target < 1 || target > 4 || target < next._story.fadeStage) return _fail(next, 'ERR_FADE_STAGE', '渐淡阶段须按 1 至 4 顺序推进');
    next._act = Math.max(next._act, 6); next._story.fadeStage = target;
    if (target === 4) {
      next._route.unlinked = true;
      next._route.unlinkCutSeq = NS.memory.normalizeMemState(next._mem).seq;
      next.watchState = '走针平稳';
    }
    return _ok(next, { fadeStage: target, unlinked: next._route.unlinked });
  }

  function _opSwitchPostEpilogue(next, spec) {
    if (!next._route.unlinked || next._story.fadeStage < 4) return _fail(next, 'ERR_NOT_UNLINKED', '联系尚未停驻，请按正常途径继续游玩');
    const fromSide = next._realm || 'r1';
    const targetSide = NS.schema.REALM_CODES.indexOf(spec.targetSide) >= 0 ? spec.targetSide : (fromSide === 'r1' ? 'r2' : 'r1');
    if (targetSide === fromSide) return _ok(next, { side: targetSide, unchanged: true });
    next._story.sides[fromSide] = captureSideSnapshot(next, true);
    next._realm = targetSide;
    applySideSnapshot(next, targetSide, null);
    if (NS.economy) NS.economy.onRealmSwitch(next, fromSide, targetSide, null);
    const resumedSnap = next._story.sides[targetSide];
    next._story.pendingArrivalMode = 'epilogue_resume'; next._story.pendingBridge = '';
    return _ok(next, {
      fromSide: fromSide, toSide: targetSide,
      pausedFrom: next._story.sides[fromSide].pausedAt || null,
      resumedPausedAt: (resumedSnap && resumedSnap.pausedAt) ? _clone(resumedSnap.pausedAt) : null
    });
  }

  const ACTION_HANDLERS = Object.freeze({
    enter_act2: _opEnterAct2, settle_act2_intro: _opSettleAct2Or3,
    enter_act4: _opEnterAct4, enter_act4_decline: _opEnterAct4Decline,
    listen_echo: _opListenEcho, act5_reveal: _opAct5RevealOrUnlock,
    shift_watch: _opShiftByWatch, record_observation: _opRecordObservation,
    record_clue: _opRecordClue, attempt_handover: _opAttemptHandover,
    mark_settled: _opMarkSettled, advance_fade: _opAdvanceFade,
    switch_epilogue_side: _opSwitchPostEpilogue
  });

  function runStoryAction(baseState, actionName, rawSpec, floorCtx) {
    const handler = ACTION_HANDLERS[actionName];
    if (typeof handler !== 'function') return _fail(baseState, 'ERR_UNKNOWN_STORY_ACTION', '未登记的主线演进动作: ' + String(actionName));
    const next = _clone(baseState);
    next._story = normalizeStoryState(next._story);
    next._route = NS.schema.createInitialRouteMeta(next._route);
    const res = handler(next, _isObj(rawSpec) ? rawSpec : {});
    if (!res.ok) return _fail(baseState, res.errors[0].code, res.errors[0].detail);
    if (_isObj(floorCtx)) {
      next._meta.messageId = Number.isInteger(floorCtx.messageId) ? floorCtx.messageId : next._meta.messageId;
      next._meta.swipeId = Number.isInteger(floorCtx.swipeId) ? floorCtx.swipeId : next._meta.swipeId;
      if (typeof floorCtx.digest === 'string' && floorCtx.digest) next._meta.digest = floorCtx.digest;
      if (typeof floorCtx.chainDigest === 'string') next._meta.chainDigest = floorCtx.chainDigest;
      next._meta.rev = (Number.isInteger(next._meta.rev) ? next._meta.rev : 0) + 1;
    }
    return res;
  }

  function _appendFadeLines(lines, fadeStage) {
    if (fadeStage === 1) lines.push('【怀表近况】近来回响比往常迟来，联系已有缓淡迹象。');
    else if (fadeStage === 2) lines.push('【怀表近况】凝神时的景象与声响渐趋模糊，隐约已有联系将尽的预感。');
    else if (fadeStage === 3) lines.push('【怀表近况】当前处于最后一次完整同步窗口，是否趁此刻道别或平静合盖全由本人决定。');
    else if (fadeStage >= 4) lines.push('【怀表近况】联系已停驻，怀表只剩准点机械走针声，过往记忆留存、此后不再传来新消息。');
  }

  function buildStoryLedgerLines(stateSnap) {
    if (!_isObj(stateSnap)) return [];
    const act = Number.isInteger(stateSnap._act) ? stateSnap._act : 1;
    const realm = NS.schema.REALM_CODES.indexOf(stateSnap._realm) >= 0 ? stateSnap._realm : 'r1';
    if (act <= 1 && realm === 'r1') return [];
    const st = normalizeStoryState(stateSnap._story), lines = [];
    if (st.pendingBridge) lines.push('【现场承接】' + st.pendingBridge);
    if (st.pendingArrivalMode === 'next_morning') lines.push('【到场时段】当地原已歇息，此番自然接到次日晨起继续推进。');
    else if (st.pendingArrivalMode === 'keep_night') lines.push('【到场时段】当地当晚仍有事务或约定，保留当晚现场。');
    else if (st.pendingArrivalMode === 'epilogue_resume') lines.push('【独立续玩】回到离开那一刻的当下现场，原有时日与对话照常续接。');
    if (act >= 5 && st.watchShiftUnlocked && !stateSnap._route.unlinked) {
      lines.push('【怀表节律】安全的夜晚可主动凝神一次（每夜限一次，寻常入睡或看表不触发）。');
    }
    if (st.duty[realm] && st.duty[realm].holder === 'user') {
      lines.push('【承担现状】当前由本人接手承担长夜，一夜体感较以往更为漫长，妮丝得以真正安睡。');
    }
    _appendFadeLines(lines, st.fadeStage);
    return lines;
  }

  function createStoryFacade(hooks) {
    function _exec(targetMessageId, actionName, spec, opts) {
      if (!hooks.isActive()) return { ok: false, status: 'inactive', errors: [] };
      const pre = hooks.precheckTargetFloor(targetMessageId, opts || {});
      if (!pre.ok) return pre;
      const curIntact = hooks.readCurrentFloorIntact(pre.chat, pre.scope, pre.floor);
      const baseState = curIntact || hooks.resolveBaseForTarget(pre.chat, pre.scope, pre.floor);
      const verdict = runStoryAction(baseState, actionName, spec, hooks.buildFloorCtx(pre.chat, pre.scope, pre.floor));
      hooks.logErrors(pre.floor, verdict.errors);
      if (!verdict.ok) return { ok: false, status: 'rejected', applied: false, state: baseState, errors: verdict.errors, meta: {} };
      const wr = hooks.writeFloorState(pre.scope, pre.floor, verdict.state);
      if (!wr.ok) return { ok: false, status: wr.reason, applied: false, state: baseState, errors: [{ code: 'ERR_STORE_WRITE', path: '_story' }], meta: {} };
      hooks.emitUpdated(pre.floor.messageId, 'story_' + actionName);
      return { ok: true, status: 'applied', applied: true, state: verdict.state, errors: [], meta: verdict.meta };
    }
    return {
      runStoryAction: _exec,
      getStorySnapshot: function (maxMessageId) {
        const st = hooks.resolveStateUpTo(maxMessageId);
        return st ? normalizeStoryState(st._story) : createInitialStoryState();
      }
    };
  }

  NS.story = Object.freeze({
    MAX_OBSERVATIONS: MAX_OBSERVATIONS, MAX_CLUES: MAX_CLUES,
    createInitialStoryState: createInitialStoryState, normalizeStoryState: normalizeStoryState,
    captureSideSnapshot: captureSideSnapshot, applySideSnapshot: applySideSnapshot,
    isStoryNonDefault: isStoryNonDefault, runStoryAction: runStoryAction,
    buildStoryLedgerLines: buildStoryLedgerLines, createStoryFacade: createStoryFacade
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
