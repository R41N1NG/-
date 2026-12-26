/**
 * @module      sm_rules
 * @updated     2026-12-25 21:00
 * @status      active
 * @reason      1.1.0 接入 sm_flow 归一化桥接指令、稀疏 _profile 档案槽与 storyOps 执行，保持公开 stat_data 14 根键与双槽隔离契约不变
 * @deps        sm_schema, sm_crystal, sm_memory, sm_economy, sm_diary, sm_events, sm_story, sm_flow
 * @provides    { inheritFloorState, validateAndApplyPatch, applyTrustedRouteTransition }
 */
(function (root) {
  'use strict';

  const NS = root.OKH_SM || (root.OKH_SM = {});

  // 999999 = 银币安全上限（约 9999 金 99 银），防止异常溢出或拼接字符串污染数值计算
  const MAX_SILVER = 999999;
  const SURFACE_BOND_CAP = 100;
  const OVER_BOND_CAP = 200;

  function _isPlainObject(val) { return Boolean(val) && typeof val === 'object' && !Array.isArray(val); }
  function _clone(val) { return JSON.parse(JSON.stringify(val)); }
  function _isSafeInt(val) { return typeof val === 'number' && Number.isSafeInteger(val); }
  function _pushErr(errors, code, path, detail) { errors.push({ code: code, path: path, detail: detail }); }

  function _computePatchToken(floorCtx, rawPatch, explicitToken) {
    if (typeof explicitToken === 'string' && explicitToken.trim()) return explicitToken.trim();
    const serialized = JSON.stringify(rawPatch);
    let hash = 2166136261;
    for (let i = 0; i < serialized.length; i++) {
      hash ^= serialized.charCodeAt(i);
      hash = Math.imul(hash, 16777619) >>> 0;
    }
    return ['p', floorCtx.messageId, floorCtx.swipeId, floorCtx.digest || '0', hash.toString(16)].join(':');
  }

  function _isSameFloorMeta(meta, floorCtx) {
    return Boolean(meta.messageId === floorCtx.messageId && meta.swipeId === floorCtx.swipeId && meta.digest === floorCtx.digest);
  }

  function _resolveInheritedParentId(isZeroFloor, sameFloor, prevParentId, prevOwnId) {
    if (isZeroFloor) return -1;
    if (sameFloor) return _isSafeInt(prevParentId) ? prevParentId : -1;
    return _isSafeInt(prevOwnId) ? prevOwnId : -1;
  }

  function _resolveInheritedParentDigest(isZeroFloor, sameFloor, prevParentDigest, prevOwnDigest) {
    if (isZeroFloor) return '';
    if (sameFloor) return typeof prevParentDigest === 'string' ? prevParentDigest : '';
    return typeof prevOwnDigest === 'string' ? prevOwnDigest : '';
  }

  function _inheritRouteMeta(parentRoute, sameFloor) {
    const clean = NS.schema.createInitialRouteMeta(parentRoute);
    if (!sameFloor) {
      // 跨入下一有效回复楼层后：单轮刚解锁直注标记自动退回关键词按需召回，转场收尾当楼保原界标记自动解除，第二幕首轮入场引导自动卸下
      clean.freshGates = [];
      clean.closing = false;
      clean.fromRealm = '';
      if (clean.phase === 'a2_init') clean.phase = '';
    }
    return clean;
  }

  function _inheritStorySlot(rawStory, sameFloor) {
    if (!rawStory || !NS.story) return rawStory || null;
    const norm = NS.story.normalizeStoryState(rawStory);
    if (!sameFloor) { norm.pendingBridge = ''; norm.pendingArrivalMode = ''; }
    return norm;
  }
  function _inheritAuxSlots(base, sameFloor) {
    base._mem = NS.memory ? NS.memory.normalizeMemState(base._mem) : { seq: 0, records: [] };
    base._events = NS.events ? NS.events.normalizeEventsState(base._events) : { opportunities: [], bondGuard: [] };
    base._story = _inheritStorySlot(base._story, sameFloor);
    base._economy = (base._economy && NS.economy) ? NS.economy.normalizeEconomyState(base._economy, base) : (base._economy || null);
    base._diary = (base._diary && NS.diary) ? NS.diary.normalizeDiaryState(base._diary) : (base._diary || null);
    base._profile = (base._profile && NS.flow) ? (NS.flow.isProfileNonDefault(base._profile) ? NS.flow.normalizeProfileState(base._profile) : null) : (base._profile || null);
  }
  function inheritFloorState(parentState, floorCtx) {
    const schema = NS.schema, base = _isPlainObject(parentState) ? _clone(parentState) : schema.createInitialState(floorCtx);
    const parentMeta = _isPlainObject(base._meta) ? base._meta : {};
    const isZeroFloor = floorCtx.messageId === 0, sameFloor = _isSameFloorMeta(parentMeta, floorCtx);
    const prevTokens = Array.isArray(parentMeta.appliedTokens) ? parentMeta.appliedTokens.slice(0, 16) : [];
    base._act = (_isSafeInt(base._act) && base._act >= 1 && base._act <= 6) ? base._act : 1;
    base._realm = schema.REALM_CODES.indexOf(base._realm) >= 0 ? base._realm : 'r1';
    base._route = _inheritRouteMeta(base._route, sameFloor);
    _inheritAuxSlots(base, sameFloor);
    base._meta = {
      schemaVersion: schema.SCHEMA_VERSION, chatScope: floorCtx.chatScope,
      messageId: floorCtx.messageId, swipeId: floorCtx.swipeId,
      digest: floorCtx.digest || '', chainDigest: typeof floorCtx.chainDigest === 'string' ? floorCtx.chainDigest : '',
      parentMessageId: _resolveInheritedParentId(isZeroFloor, sameFloor, parentMeta.parentMessageId, parentMeta.messageId),
      parentSwipeId: _resolveInheritedParentId(isZeroFloor, sameFloor, parentMeta.parentSwipeId, parentMeta.swipeId),
      parentDigest: _resolveInheritedParentDigest(isZeroFloor, sameFloor, parentMeta.parentDigest, parentMeta.digest),
      rev: _isSafeInt(parentMeta.rev) ? parentMeta.rev : 0, appliedTokens: sameFloor ? prevTokens : []
    };
    return base;
  }

  function _checkRootKeys(rawPatch, parentState, isReconcile, errors) {
    const allowedPublic = NS.schema.PUBLIC_ROOT_KEYS, allowedPatch = NS.schema.PATCH_ONLY_KEYS;
    const keys = Object.keys(rawPatch);
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      if (!key || key.indexOf('_') === 0 || key.indexOf('.') >= 0) {
        // 整表协调模式下仅当受保护字段与父快照不一致（即被越权篡改）时记错；补丁模式下出现即拦截
        if (!isReconcile || JSON.stringify(rawPatch[key]) !== JSON.stringify(parentState[key])) {
          _pushErr(errors, 'ERR_PROTECTED_KEY', key || '$', '禁止直接改写受保护或带点号的系统字段');
        }
        continue;
      }
      if (allowedPublic.indexOf(key) < 0 && (isReconcile || allowedPatch.indexOf(key) < 0)) {
        _pushErr(errors, 'ERR_UNKNOWN_KEY', key, '未在状态白名单中登记的根字段');
      }
    }
  }

  function _applySilverAbsolute(next, rawSilver, errors) {
    if (rawSilver === undefined) return false;
    if (!_isSafeInt(rawSilver)) { _pushErr(errors, 'ERR_TYPE', 'silver', '旅费银币数须为整数'); return false; }
    if (rawSilver < 0 || rawSilver > MAX_SILVER) { _pushErr(errors, 'ERR_RANGE', 'silver', '旅费银币数超出允许区间'); return false; }
    if (next.silver === rawSilver) return false;
    next.silver = rawSilver;
    return true;
  }

  function _applySilverDelta(next, rawDelta, errors) {
    if (rawDelta === undefined) return false;
    if (!_isSafeInt(rawDelta)) { _pushErr(errors, 'ERR_TYPE', 'silverDelta', '旅费增减量须为整数'); return false; }
    const candidate = next.silver + rawDelta;
    if (candidate < 0 || candidate > MAX_SILVER) { _pushErr(errors, 'ERR_RANGE', 'silverDelta', '旅费结算后超出非负安全区间'); return false; }
    if (rawDelta === 0) return false;
    next.silver = candidate;
    return true;
  }

  function _applySilverFields(next, rawPatch, errors) { return _applySilverAbsolute(next, rawPatch.silver, errors) || _applySilverDelta(next, rawPatch.silverDelta, errors); }
  function _applySingleTextField(next, rawPatch, key, errors) {
    if (rawPatch[key] === undefined) return false;
    if (typeof rawPatch[key] !== 'string') { _pushErr(errors, 'ERR_TYPE', key, '文本状态字段须为字符串'); return false; }
    if (rawPatch[key].length > 160) { _pushErr(errors, 'ERR_RANGE', key, '文本状态字段超过 160 字符上限'); return false; }
    const trimmed = rawPatch[key].trim();
    if (next[key] === trimmed) return false;
    next[key] = trimmed;
    return true;
  }
  function _applyTextAndWatchFields(next, rawPatch, errors) {
    let changed = false;
    const textKeys = ['locationText', 'dateText', 'weather', 'activity'];
    for (let i = 0; i < textKeys.length; i++) if (_applySingleTextField(next, rawPatch, textKeys[i], errors)) changed = true;
    if (rawPatch.watchState !== undefined) {
      if (typeof rawPatch.watchState !== 'string' || NS.schema.WATCH_STATES.indexOf(rawPatch.watchState) < 0) _pushErr(errors, 'ERR_ENUM', 'watchState', '怀表状态不在允许枚举内');
      else if (next.watchState !== rawPatch.watchState) { next.watchState = rawPatch.watchState; changed = true; }
    }
    return changed;
  }

  function _hasValidBondEventHeader(ev, floorCtx) {
    if (!_isPlainObject(ev)) return false;
    if (NS.schema.resolveCharCode(ev.who) !== 'c1' || ev.kind !== '相恋') return false;
    if (ev.at !== floorCtx.messageId || ev.swipe !== floorCtx.swipeId) return false;
    return typeof ev.source === 'string' && Boolean(floorCtx.text) && ev.source === floorCtx.text;
  }

  function _verifyBondEventRecord(ev, floorCtx) {
    if (!_hasValidBondEventHeader(ev, floorCtx)) return false;
    if (typeof ev.player !== 'string' || typeof ev.partner !== 'string') return false;
    const pClean = ev.player.trim().replace(/[。！!…]+$/, '');
    const qClean = ev.partner.trim().replace(/[。！!…]+$/, '');
    if (!pClean || !qClean) return false;
    // 原句须真实出现在本楼正文与紧邻玩家输入中，杜绝无原文凭据的空口写入
    if (floorCtx.text.indexOf(qClean) < 0) return false;
    if (typeof floorCtx.prevUserText === 'string' && floorCtx.prevUserText.indexOf(pClean) < 0) {
      return false;
    }
    return true;
  }

  function _isSameBondEvent(oldEv, newEv) {
    return Boolean(newEv) && oldEv.at === newEv.at && oldEv.swipe === newEv.swipe && oldEv.source === newEv.source;
  }

  function _applyBondEvents(next, rawPatch, floorCtx, errors) {
    if (rawPatch.bondEvents === undefined) return false;
    if (!Array.isArray(rawPatch.bondEvents)) {
      _pushErr(errors, 'ERR_TYPE', 'bondEvents', '关系事件记录须为数组');
      return false;
    }
    let changed = false;
    const existing = Array.isArray(next.bondEvents) ? next.bondEvents : [];
    for (let i = 0; i < rawPatch.bondEvents.length; i++) {
      const ev = rawPatch.bondEvents[i];
      if (existing.some(function (oldEv) { return _isSameBondEvent(oldEv, ev); })) continue;
      if (!_verifyBondEventRecord(ev, floorCtx)) {
        _pushErr(errors, 'ERR_UNVERIFIED_FACT', 'bondEvents[' + i + ']', '关系破限事件缺少匹配的当楼原文证据');
      } else {
        const savedEv = _clone(ev);
        savedEv.realm = NS.schema.REALM_CODES.indexOf(savedEv.realm) >= 0 ? savedEv.realm : ((next._route && next._route.closing && next._route.fromRealm) || next._realm || 'r1');
        existing.push(savedEv);
        changed = true;
      }
    }
    next.bondEvents = existing;
    return changed;
  }

  function _isC1Confirmed(next, floorCtx) {
    if (Boolean(floorCtx && floorCtx.c1Confirmed)) return true;
    if (!Array.isArray(next.bondEvents)) return false;
    return next.bondEvents.some(function (ev) {
      return _isPlainObject(ev) && _isSafeInt(ev.at) && ev.at >= 1 && ev.at <= floorCtx.messageId;
    });
  }

  function _applyDeltaBond(next, code, num, maxCap, fieldPath, floorCtx, errors) {
    if (num < -50 || num > 50) {
      _pushErr(errors, 'ERR_RANGE', fieldPath, '单次好感变化超出 [-50, 50] 边界');
      return false;
    }
    const clamped = Math.max(0, Math.min(maxCap, next.bonds[code] + num));
    if (clamped === next.bonds[code]) return false;
    next.bonds[code] = clamped;
    next.bondAt[code] = floorCtx.messageId;
    return true;
  }

  function _applyDirectBond(next, code, num, maxCap, fieldPath, floorCtx, errors) {
    if (num < 0 || num > OVER_BOND_CAP) {
      _pushErr(errors, 'ERR_RANGE', fieldPath, '好感值超出 [0, 200] 区间');
      return false;
    }
    if (num > maxCap) {
      // 未经双方原文确认前严禁直接把好感写成 101+，防止单靠数值覆写越过破限门槛
      _pushErr(errors, 'ERR_UNAUTHORIZED_OVERCAP', fieldPath, '未满足双方确认证据前好感上限为 100');
      return false;
    }
    if (next.bonds[code] === num) return false;
    next.bonds[code] = num;
    next.bondAt[code] = floorCtx.messageId;
    return true;
  }

  function _applySingleBondEntry(next, rawKey, num, isDelta, c1Confirmed, floorCtx, errors) {
    const fieldName = isDelta ? 'bondDelta' : 'bonds';
    const fieldPath = fieldName + '.' + rawKey;
    const code = NS.schema.resolveCharCode(rawKey);
    if (!code) {
      _pushErr(errors, 'ERR_UNKNOWN_KEY', fieldPath, '未知角色标识');
      return false;
    }
    if (!_isSafeInt(num)) {
      _pushErr(errors, 'ERR_TYPE', fieldPath, '好感数值须为整数');
      return false;
    }
    const maxCap = (code === 'c1' && c1Confirmed) ? OVER_BOND_CAP : SURFACE_BOND_CAP;
    return isDelta
      ? _applyDeltaBond(next, code, num, maxCap, fieldPath, floorCtx, errors)
      : _applyDirectBond(next, code, num, maxCap, fieldPath, floorCtx, errors);
  }

  function _applyBondMap(next, rawMap, isDelta, c1Confirmed, floorCtx, errors) {
    const fieldName = isDelta ? 'bondDelta' : 'bonds';
    if (!_isPlainObject(rawMap)) {
      _pushErr(errors, 'ERR_TYPE', fieldName, '好感字段须为键值对象');
      return false;
    }
    let changed = false;
    const keys = Object.keys(rawMap);
    for (let i = 0; i < keys.length; i++) {
      if (_applySingleBondEntry(next, keys[i], rawMap[keys[i]], isDelta, c1Confirmed, floorCtx, errors)) {
        changed = true;
      }
    }
    return changed;
  }

  function _isValidCharDesc(val) { return typeof val === 'string' && Boolean(val.trim()) && val.length <= 160; }
  function _isValidTodoString(item) { return typeof item === 'string' && Boolean(item.trim()) && item.length <= 120; }
  function _strField(raw, maxLen, fallback) { return typeof raw === 'string' ? raw.trim().slice(0, maxLen) : fallback; }
  function _isValidItemSeed(it) { return _isPlainObject(it) && typeof it.name === 'string' && Boolean(it.name.trim()) && it.name.length <= 48; }

  function _applyCharStringMap(next, rawMap, fieldName, errors) {
    if (rawMap === undefined) return false;
    if (!_isPlainObject(rawMap)) {
      _pushErr(errors, 'ERR_TYPE', fieldName, fieldName + ' 须为对象');
      return false;
    }
    let changed = false;
    const keys = Object.keys(rawMap);
    for (let i = 0; i < keys.length; i++) {
      const rawKey = keys[i];
      const code = NS.schema.resolveCharCode(rawKey);
      if (!code) _pushErr(errors, 'ERR_UNKNOWN_KEY', fieldName + '.' + rawKey, '未知角色标识');
      else if (!_isValidCharDesc(rawMap[rawKey])) _pushErr(errors, 'ERR_TYPE', fieldName + '.' + rawKey, '角色状态描述须为 1..160 字非空字符串');
      else if (next[fieldName][code] !== rawMap[rawKey].trim()) { next[fieldName][code] = rawMap[rawKey].trim(); changed = true; }
    }
    return changed;
  }

  function _applyTodosField(next, rawTodos, errors) {
    if (rawTodos === undefined) return false;
    if (!Array.isArray(rawTodos)) {
      _pushErr(errors, 'ERR_TYPE', 'todos', '约定列表须为字符串数组');
      return false;
    }
    const cleanTodos = [];
    for (let i = 0; i < rawTodos.length && cleanTodos.length < 12; i++) {
      if (!_isValidTodoString(rawTodos[i])) _pushErr(errors, 'ERR_TYPE', 'todos[' + i + ']', '单条约定须为 1..120 字非空字符串');
      else if (cleanTodos.indexOf(rawTodos[i].trim()) < 0) cleanTodos.push(rawTodos[i].trim());
    }
    if (JSON.stringify(cleanTodos) === JSON.stringify(next.todos)) return false;
    next.todos = cleanTodos;
    return true;
  }

  function _normalizeSingleItem(it) {
    return {
      key: _strField(it.key, 24, ''), name: it.name.trim(),
      kind: _strField(it.kind, 24, '随身') || '随身', holder: _strField(it.holder, 24, ''),
      state: _strField(it.state, 32, ''), desc: _strField(it.desc, 200, '')
    };
  }

  function _applyItemsField(next, rawItems, errors) {
    if (rawItems === undefined) return false;
    if (!Array.isArray(rawItems)) {
      _pushErr(errors, 'ERR_TYPE', 'items', '随身物品列表须为数组');
      return false;
    }
    const cleanItems = [];
    for (let j = 0; j < rawItems.length && cleanItems.length < 32; j++) {
      if (!_isValidItemSeed(rawItems[j])) _pushErr(errors, 'ERR_TYPE', 'items[' + j + ']', '物品项须含 1..48 字非空 name');
      else cleanItems.push(_normalizeSingleItem(rawItems[j]));
    }
    if (JSON.stringify(cleanItems) === JSON.stringify(next.items)) return false;
    next.items = cleanItems;
    return true;
  }

  function _applyTodosAndItems(next, rawPatch, errors) {
    const tChanged = _applyTodosField(next, rawPatch.todos, errors);
    const iChanged = _applyItemsField(next, rawPatch.items, errors);
    return tChanged || iChanged;
  }

  function _hasCrystalEvidenceContext(floorCtx) {
    return Boolean(floorCtx && floorCtx.messageId >= 1 && typeof floorCtx.text === 'string' && floorCtx.text.trim());
  }

  function _applyCrystalField(next, rawCrystal, floorCtx, errors) {
    if (rawCrystal === undefined) return false;
    if (!_isPlainObject(rawCrystal) || NS.schema.CRYSTAL_STATES.indexOf(rawCrystal.status) < 0) {
      _pushErr(errors, 'ERR_ENUM', 'crystal.status', '留影状态须为 pending/captured/sealed/failed 之一');
      return false;
    }
    const nextStatus = rawCrystal.status;
    if (nextStatus === next.crystal.status) return false;
    if (nextStatus !== 'pending') {
      // 0 楼倒数尚未揭晓成败，任何非 pending 结论必须落在 >=1 楼且具备非空正文来源
      if (!_hasCrystalEvidenceContext(floorCtx)) {
        _pushErr(errors, 'ERR_UNVERIFIED_FACT', 'crystal', '留影结果变更缺少有效回复楼层或正文凭据');
        return false;
      }
      if (rawCrystal.at !== undefined && rawCrystal.at !== floorCtx.messageId) {
        _pushErr(errors, 'ERR_UNVERIFIED_FACT', 'crystal.at', '留影来源楼号与当前目标回复楼不一致');
        return false;
      }
      if (NS.crystal && !NS.crystal.verifyCrystalClaim(nextStatus, floorCtx)) {
        _pushErr(errors, 'ERR_UNVERIFIED_FACT', 'crystal.status', '留影状态变更缺少当楼正文依据或与现场描述冲突');
        return false;
      }
      next.crystal = { status: nextStatus, at: floorCtx.messageId, swipe: floorCtx.swipeId, digest: floorCtx.digest || '' };
      return true;
    }
    next.crystal = { status: 'pending', at: -1, swipe: -1, digest: '' };
    return true;
  }

  function _matchCurrentFloorState(candidate, floorCtx) {
    if (!_isPlainObject(candidate) || !_isPlainObject(candidate._meta)) return null;
    return _isSameFloorMeta(candidate._meta, floorCtx) && candidate._meta.chatScope === floorCtx.chatScope
      ? candidate
      : null;
  }

  function _filterDedupedBondDelta(next, rawPatch) {
    const rawDelta = rawPatch.bondDelta;
    const bKey = (typeof rawPatch.bondEventKey === 'string') ? rawPatch.bondEventKey.trim() : '';
    if (!NS.events || !bKey || !_isPlainObject(rawDelta)) return rawDelta;
    const out = {};
    const ks = Object.keys(rawDelta);
    for (let i = 0; i < ks.length; i++) {
      const code = NS.schema.resolveCharCode(ks[i]);
      if (!code || !NS.events.evaluateBondDedupe(next._events, bKey, code).duplicate) out[ks[i]] = rawDelta[ks[i]];
    }
    return out;
  }

  function _checkSuitorBoundaryOps(rawPatch, isReconcile, errors) {
    if (!NS.events || isReconcile || !Array.isArray(rawPatch.memoryOps)) return true;
    for (let mIdx = 0; mIdx < rawPatch.memoryOps.length; mIdx++) {
      const op = rawPatch.memoryOps[mIdx];
      const t = typeof op === 'string' ? op : (op && (typeof op.item === 'string' ? op.item : (op.item && op.item.text)));
      if (!NS.events.checkSuitorBoundaryText(t)) {
        _pushErr(errors, 'ERR_D38_SUITOR_BOUNDARY', 'memoryOps[' + mIdx + ']', 'D38 边界：禁止替角色答应他人追求或补出第三方恋情');
        return false;
      }
    }
    return true;
  }

  function _runSubsystemValidators(next, effPatch, isReconcile, floorCtx, errors) {
    const out = [];
    if (NS.memory) out.push(NS.memory.applyPatchMemories(next, effPatch, isReconcile, floorCtx, errors));
    if (NS.events) out.push(NS.events.applyPatchEvents(next, effPatch, isReconcile, floorCtx, errors));
    if (NS.economy) { NS.economy.syncPublicSilver(next); out.push(NS.economy.applyPatchEconomyOps(next, effPatch, isReconcile, floorCtx, errors)); }
    if (NS.diary) out.push(NS.diary.applyPatchDiaryOps(next, effPatch, isReconcile, floorCtx, errors));
    if (NS.flow) out.push(NS.flow.applyPatchFlowOps(next, effPatch, isReconcile, floorCtx, errors));
    return out.indexOf(true) >= 0;
  }
  function _runAllFieldValidators(next, rawPatch, isReconcile, floorCtx, errors) {
    if (!_checkSuitorBoundaryOps(rawPatch, isReconcile, errors)) return false;
    const effPatch = (!isReconcile && NS.flow) ? NS.flow.normalizeBridgeOps(next, rawPatch) : rawPatch;
    const flags = [_applySilverFields(next, effPatch, errors), _applyTextAndWatchFields(next, effPatch, errors), _applyBondEvents(next, effPatch, floorCtx, errors)];
    const c1Confirmed = _isC1Confirmed(next, floorCtx);
    if (effPatch.bonds !== undefined) flags.push(_applyBondMap(next, effPatch.bonds, false, c1Confirmed, floorCtx, errors));
    if (!isReconcile && effPatch.bondDelta !== undefined) flags.push(_applyBondMap(next, _filterDedupedBondDelta(next, effPatch), true, c1Confirmed, floorCtx, errors));
    if (c1Confirmed && next.bonds.c1 <= SURFACE_BOND_CAP) { next.bonds.c1 = SURFACE_BOND_CAP + 1; next.bondAt.c1 = floorCtx.messageId; flags.push(true); }
    flags.push(_applyCharStringMap(next, effPatch.outfits, 'outfits', errors), _applyCharStringMap(next, effPatch.vitals, 'vitals', errors), _applyTodosAndItems(next, effPatch, errors), _applyCrystalField(next, effPatch.crystal, floorCtx, errors));
    flags.push(_runSubsystemValidators(next, effPatch, isReconcile, floorCtx, errors));
    return flags.indexOf(true) >= 0;
  }

  function _recordAppliedToken(next, token, changed, isReconcile) {
    if (!isReconcile) {
      next._meta.appliedTokens.push(token);
      if (next._meta.appliedTokens.length > 16) next._meta.appliedTokens = next._meta.appliedTokens.slice(-16);
    }
    if (changed) next._meta.rev = (_isSafeInt(next._meta.rev) ? next._meta.rev : 0) + 1;
  }

  function _checkEmptyOrNonObjectPatch(rawPatch, next, errors) {
    if (rawPatch === null || rawPatch === undefined) {
      return { ok: true, status: 'inherited', applied: false, token: '', nextState: next, errors: errors };
    }
    if (!_isPlainObject(rawPatch)) {
      _pushErr(errors, 'ERR_ROOT_TYPE', '$', '状态更新包须为普通对象');
      return { ok: false, status: 'rejected', applied: false, token: '', nextState: next, errors: errors };
    }
    if (Object.keys(rawPatch).length === 0) {
      return { ok: true, status: 'inherited', applied: false, token: '', nextState: next, errors: errors };
    }
    return null;
  }

  /**
   * 校验并计算目标回复楼的新状态快照（纯函数：不改入参，无更新可继续，重复令牌幂等跳过，越权字段全部拦截并定位）
   * @param {Object} parentState
   * @param {*} rawPatch
   * @param {Object} floorCtx
   * @param {Object} [opts]
   * @returns {{ok:boolean, status:string, applied:boolean, token:string, nextState:Object, errors:Array}}
   */
  function validateAndApplyPatch(parentState, rawPatch, floorCtx, opts) {
    const options = _isPlainObject(opts) ? opts : {};
    const isReconcile = options.mode === 'reconcile';
    const currentSameFloor = _matchCurrentFloorState(options.currentFloorState, floorCtx);
    const baseSource = (!isReconcile && currentSameFloor) ? currentSameFloor : parentState;
    const next = inheritFloorState(baseSource, floorCtx);
    if (isReconcile && currentSameFloor) {
      next._act = currentSameFloor._act; next._realm = currentSameFloor._realm;
      next._route = _clone(currentSameFloor._route); next._mem = _clone(currentSameFloor._mem);
      next._events = _clone(currentSameFloor._events); next._story = _clone(currentSameFloor._story);
      next._economy = _clone(currentSameFloor._economy); next._diary = _clone(currentSameFloor._diary);
      next._profile = _clone(currentSameFloor._profile);
    }
    const errors = [];

    const early = _checkEmptyOrNonObjectPatch(rawPatch, next, errors);
    if (early) return early;

    const token = _computePatchToken(floorCtx, rawPatch, options.token);
    if (!isReconcile && next._meta.appliedTokens.indexOf(token) >= 0) {
      return { ok: true, status: 'duplicate_ignored', applied: false, token: token, nextState: next, errors: errors };
    }

    _checkRootKeys(rawPatch, baseSource || next, isReconcile, errors);
    const changed = _runAllFieldValidators(next, rawPatch, isReconcile, floorCtx, errors);
    _recordAppliedToken(next, token, changed, isReconcile);

    const status = changed ? 'applied' : (errors.length ? 'rejected' : 'noop');
    return { ok: errors.length === 0 || changed, status: status, applied: changed, token: token, nextState: next, errors: errors };
  }

  function _applyTrustedActAndRealm(next, spec, errors) {
    let changed = false;
    if (spec.act !== undefined) {
      if (!_isSafeInt(spec.act) || spec.act < 1 || spec.act > 6) _pushErr(errors, 'ERR_RANGE', 'route.act', '幕次须为 1..6 整数');
      else if (next._act !== spec.act) { next._act = spec.act; changed = true; }
    }
    if (spec.realm !== undefined) {
      if (NS.schema.REALM_CODES.indexOf(spec.realm) < 0) _pushErr(errors, 'ERR_ENUM', 'route.realm', '场域代号须为 r1 或 r2');
      else if (next._realm !== spec.realm) { next._realm = spec.realm; changed = true; }
    }
    return changed;
  }
  function _applyTrustedRouteFlags(route, spec, errors) {
    let changed = false;
    if (spec.phase !== undefined) {
      if (NS.schema.ROUTE_PHASES.indexOf(spec.phase) < 0) _pushErr(errors, 'ERR_ENUM', 'route.phase', '未知幕内子阶段代号');
      else if (route.phase !== spec.phase) { route.phase = spec.phase; changed = true; }
    }
    if (spec.closing !== undefined && route.closing !== Boolean(spec.closing)) { route.closing = Boolean(spec.closing); changed = true; }
    if (spec.fromRealm !== undefined) {
      const fr = spec.fromRealm === '' ? '' : (NS.schema.REALM_CODES.indexOf(spec.fromRealm) >= 0 ? spec.fromRealm : null);
      if (fr === null) _pushErr(errors, 'ERR_ENUM', 'route.fromRealm', '原场域须为 r1/r2 或空串');
      else if (route.fromRealm !== fr) { route.fromRealm = fr; changed = true; }
    }
    return changed;
  }
  function _applyTrustedEpilogueAndCast(route, spec, errors) {
    let changed = false;
    if (spec.settled !== undefined) {
      if (!_isSafeInt(spec.settled) || spec.settled < 0 || spec.settled > 2) _pushErr(errors, 'ERR_RANGE', 'route.settled', '安顿进度须为 0..2 整数');
      else if (route.settled !== spec.settled) { route.settled = spec.settled; changed = true; }
    }
    if (spec.unlinked !== undefined && route.unlinked !== Boolean(spec.unlinked)) { route.unlinked = Boolean(spec.unlinked); changed = true; }
    if (spec.present !== undefined) {
      const nextPresent = spec.present === null ? null : NS.schema.createInitialRouteMeta({ present: spec.present }).present;
      if (JSON.stringify(route.present) !== JSON.stringify(nextPresent)) { route.present = nextPresent; changed = true; }
    }
    return changed;
  }
  function _applyTrustedUnlockGates(route, unlockList, floorCtx, errors) {
    if (unlockList === undefined) return false;
    if (!Array.isArray(unlockList)) { _pushErr(errors, 'ERR_TYPE', 'route.unlockGates', '解锁门禁列表须为数组'); return false; }
    if (!floorCtx || floorCtx.messageId < 1 || !floorCtx.text || !floorCtx.text.trim()) {
      _pushErr(errors, 'ERR_UNVERIFIED_FACT', 'route.unlockGates', '0 楼开场或空回复不得解锁受限门禁');
      return false;
    }
    let changed = false;
    for (let i = 0; i < unlockList.length; i++) {
      const g = unlockList[i];
      if (NS.schema.EVIDENCE_GATES.indexOf(g) < 0) _pushErr(errors, 'ERR_ENUM', 'route.unlockGates[' + i + ']', '未注册的证据门禁代号');
      else if (route.gates.indexOf(g) < 0) { route.gates.push(g); if (route.freshGates.indexOf(g) < 0) route.freshGates.push(g); changed = true; }
    }
    return changed;
  }

  function _lockTemporalMemoryCuts(prevState, next, spec) {
    let changed = false;
    const prevRealm = (prevState && prevState._realm) || 'r1';
    const curSeq = (next._mem && _isSafeInt(next._mem.seq)) ? next._mem.seq : 0;
    if (prevRealm === 'r1' && next._realm === 'r2' && next._route.switchCutSeq < 0) {
      // D45：首次进入第二场域时锁定第一场域亲历记忆上限序号，后续不得偷补切后新事
      next._route.switchCutSeq = curSeq;
      changed = true;
    }
    if (prevRealm !== next._realm && NS.economy) {
      NS.economy.onRealmSwitch(next, prevRealm, next._realm, null, prevState ? prevState.silver : undefined);
      changed = true;
    }
    if (spec.unlinked === true && next._route.unlinkCutSeq < 0) {
      next._route.unlinkCutSeq = curSeq;
      changed = true;
    }
    return changed;
  }

  /**
   * 仅由受控内部实证通道调用的场域、幕次与证据门禁转移判定（纯函数，不改入参，0 楼严禁提前解锁受限证据）
   * @param {Object} baseState
   * @param {Object} transitionSpec
   * @param {Object} floorCtx
   * @returns {{ok:boolean, applied:boolean, nextState:Object, errors:Array}}
   */
  function applyTrustedRouteTransition(baseState, transitionSpec, floorCtx) {
    const next = inheritFloorState(baseState, floorCtx);
    const errors = [];
    if (!_isPlainObject(transitionSpec)) {
      _pushErr(errors, 'ERR_ROOT_TYPE', 'route', '路由转移描述须为对象');
      return { ok: false, applied: false, nextState: next, errors: errors };
    }
    const flags = [
      _applyTrustedActAndRealm(next, transitionSpec, errors),
      _applyTrustedRouteFlags(next._route, transitionSpec, errors),
      _applyTrustedEpilogueAndCast(next._route, transitionSpec, errors),
      _applyTrustedUnlockGates(next._route, transitionSpec.unlockGates, floorCtx, errors),
      _lockTemporalMemoryCuts(baseState, next, transitionSpec)
    ];
    const changed = flags.indexOf(true) >= 0;
    if (changed) next._meta.rev = (_isSafeInt(next._meta.rev) ? next._meta.rev : 0) + 1;
    return { ok: errors.length === 0, applied: changed, nextState: next, errors: errors };
  }

  NS.rules = Object.freeze({
    inheritFloorState: inheritFloorState,
    validateAndApplyPatch: validateAndApplyPatch,
    applyTrustedRouteTransition: applyTrustedRouteTransition
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
