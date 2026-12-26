/**
 * @module      sm_economy
 * @updated     2026-12-25 19:25
 * @status      active
 * @reason      补齐无外部 MVU 场景下 r2 场域 rmb/rmbDelta 内联补丁直通结算（仅 r2 生效、防不足负债与幂等去重），保持双侧零串账
 * @deps        sm_schema
 * @provides    { INITIAL_R1_SILVER, INITIAL_R2_RMB_CENTS, MAX_SILVER, MAX_RMB_CENTS, formatSilverText, formatRmbText, createInitialEconomyState, normalizeEconomyState, isEconomyNonDefault, ensureRealmAccount, syncPublicSilver, onRealmSwitch, runEconomyAction, applyPatchEconomyOps, buildEconomyLedgerLines, projectEconomySummary, exportEconomyForResume, createEconomyFacade }
 */
(function (root) {
  'use strict';

  const NS = root.OKH_SM || (root.OKH_SM = {});

  // 1200 = r1 初始共同旅费（12 金 00 银，1 金兑 100 银）；860000 = r2 首次入场默认分制基准（8600）
  const INITIAL_R1_SILVER = 1200, INITIAL_R2_RMB_CENTS = 860000;
  const MAX_SILVER = 999999, MAX_RMB_CENTS = 999999900;
  // 24 / 8 = r1 普通双人房每晚与单人三餐基准银币（两人一日食宿共 40 银）
  const STD_ROOM_SILVER = 24, STD_MEAL_PER_PERSON = 8;
  const MAX_TX_KEYS = 96, MAX_PERIOD_KEYS = 48, MAX_SOLD_ITEMS = 64, MAX_COMMISSIONS = 24, MAX_GRANTS = 16, MAX_PENDING_REVIEWS = 16;
  const EXCLUDE_TAGS = Object.freeze(['already_paid', 'hosted', 'free', 'rations']);

  function _isObj(val) { return Boolean(val) && typeof val === 'object' && !Array.isArray(val); }
  function _clone(val) { return JSON.parse(JSON.stringify(val)); }
  function _cleanStr(val, cap) { return typeof val === 'string' ? val.trim().slice(0, cap) : ''; }
  function _isSafeInt(val) { return typeof val === 'number' && Number.isSafeInteger(val); }
  function _intIn(val, min, max, fb) { return (_isSafeInt(val) && val >= min && val <= max) ? val : fb; }
  function _maxBalance(realm) { return realm === 'r2' ? MAX_RMB_CENTS : MAX_SILVER; }
  function _getBalance(acct, realm) { return realm === 'r2' ? acct.rmbCents : acct.silver; }
  function _setBalance(acct, realm, val) { if (realm === 'r2') acct.rmbCents = val; else acct.silver = val; }

  function _newAccount(realm, seed) {
    const base = { grants: {}, commissions: {}, settledPeriods: [], soldItemIds: [], txKeys: [], pendingReviews: [], lastDeltaText: '', note: '' };
    if (realm === 'r2') base.rmbCents = _intIn(seed, 0, MAX_RMB_CENTS, INITIAL_R2_RMB_CENTS);
    else base.silver = _intIn(seed, 0, MAX_SILVER, INITIAL_R1_SILVER);
    return base;
  }

  function formatSilverText(silver) {
    const num = _intIn(silver, 0, MAX_SILVER, INITIAL_R1_SILVER);
    return Math.floor(num / 100) + ' 金 ' + String(num % 100).padStart(2, '0') + ' 银';
  }
  function formatRmbText(cents, unitLabel) {
    const num = _intIn(cents, 0, MAX_RMB_CENTS, INITIAL_R2_RMB_CENTS);
    const text = (num % 100 === 0) ? String(num / 100) : (num / 100).toFixed(2).replace(/0$/, '');
    return text + ' ' + (_cleanStr(unitLabel, 8) || '元');
  }
  function _toUnits(realm, rawAmount, rawCents) {
    if (realm === 'r2') return _isSafeInt(rawCents) ? rawCents : ((typeof rawAmount === 'number' && Number.isFinite(rawAmount)) ? Math.round(rawAmount * 100) : null);
    return _isSafeInt(rawAmount) ? rawAmount : null;
  }
  function _cleanStringArray(raw, cap, itemLen) {
    const out = [];
    if (!Array.isArray(raw)) return out;
    for (let i = 0; i < raw.length; i++) { const s = _cleanStr(raw[i], itemLen); if (s && out.indexOf(s) < 0) out.push(s); }
    return out.slice(-cap);
  }
  function _normalizeGrants(raw, maxCap) {
    const out = {};
    if (!_isObj(raw)) return out;
    const ks = Object.keys(raw).slice(0, MAX_GRANTS);
    for (let i = 0; i < ks.length; i++) {
      const id = _cleanStr(ks[i], 36), g = raw[ks[i]];
      if (!id || !_isObj(g)) continue;
      const bal = _intIn(g.balance, 0, maxCap, 0);
      out[id] = { id: id, label: _cleanStr(g.label, 48) || id, purpose: _cleanStr(g.purpose, 80), initial: _intIn(g.initial, bal, maxCap, bal), balance: bal };
    }
    return out;
  }
  function _normalizeCommissionEntry(id, c, maxCap) {
    const total = _intIn(c.totalReward, 0, maxCap, 0), partySize = _intIn(c.partySize, 1, 12, 2);
    const pairShares = _intIn(c.pairShares, 1, partySize, Math.min(2, partySize));
    const st = ['accepted', 'completed', 'cancelled'].indexOf(c.status) >= 0 ? c.status : 'accepted';
    return {
      id: id, title: _cleanStr(c.title, 64) || id, totalReward: total,
      advancePaid: _intIn(c.advancePaid, 0, total, 0), finalPaid: _intIn(c.finalPaid, 0, total, 0),
      partySize: partySize, pairShares: pairShares, terms: _cleanStr(c.terms, 96), status: st
    };
  }
  function _normalizeCommissions(raw, maxCap) {
    const out = {};
    if (!_isObj(raw)) return out;
    const ks = Object.keys(raw).slice(0, MAX_COMMISSIONS);
    for (let i = 0; i < ks.length; i++) { const id = _cleanStr(ks[i], 36); if (id && _isObj(raw[ks[i]])) out[id] = _normalizeCommissionEntry(id, raw[ks[i]], maxCap); }
    return out;
  }
  function _normalizeReviews(raw) {
    const out = [];
    if (!Array.isArray(raw)) return out;
    for (let i = 0; i < raw.length && out.length < MAX_PENDING_REVIEWS; i++) {
      const it = raw[i], label = _isObj(it) ? _cleanStr(it.label, 64) : '';
      if (label) out.push({ id: _cleanStr(it.id, 36) || ('rev_' + (out.length + 1)), label: label, note: _cleanStr(it.note, 96) });
    }
    return out;
  }
  function _normalizeRealmAccount(raw, realm, fallbackBalance) {
    const base = _newAccount(realm, fallbackBalance);
    if (!_isObj(raw)) return base;
    const cap = _maxBalance(realm), balKey = realm === 'r2' ? 'rmbCents' : 'silver';
    base[balKey] = _intIn(raw[balKey], 0, cap, base[balKey]);
    base.grants = _normalizeGrants(raw.grants, cap); base.commissions = _normalizeCommissions(raw.commissions, cap);
    base.settledPeriods = _cleanStringArray(raw.settledPeriods, MAX_PERIOD_KEYS, 48);
    base.soldItemIds = _cleanStringArray(raw.soldItemIds, MAX_SOLD_ITEMS, 48);
    base.txKeys = _cleanStringArray(raw.txKeys, MAX_TX_KEYS, 64); base.pendingReviews = _normalizeReviews(raw.pendingReviews);
    base.lastDeltaText = _cleanStr(raw.lastDeltaText, 64); base.note = _cleanStr(raw.note, 80);
    return base;
  }

  function createInitialEconomyState(silverSeed) {
    // 第一幕默认仅建 r1 账目，r2 保持 null 直至首次正式进入第二场域
    return { r1: _newAccount('r1', silverSeed), r2: null };
  }

  function _inferR1SilverFromState(stateSnap) {
    if (!_isObj(stateSnap)) return INITIAL_R1_SILVER;
    if ((stateSnap._realm || 'r1') === 'r1' && _isSafeInt(stateSnap.silver)) return stateSnap.silver;
    const sideR1 = stateSnap._story && stateSnap._story.sides && stateSnap._story.sides.r1;
    return (_isObj(sideR1) && _isSafeInt(sideR1.silver)) ? sideR1.silver : INITIAL_R1_SILVER;
  }

  /** 规范化双侧经济账目（兼容无 _economy 的旧存档，保留其既有 silver 不重置） */
  function normalizeEconomyState(rawEconomy, stateSnap) {
    const r1Seed = _inferR1SilverFromState(stateSnap);
    const inR2 = Boolean(_isObj(stateSnap) && stateSnap._realm === 'r2');
    if (!_isObj(rawEconomy)) {
      const init = createInitialEconomyState(r1Seed);
      if (inR2) init.r2 = _newAccount('r2', INITIAL_R2_RMB_CENTS);
      return init;
    }
    const r1 = _normalizeRealmAccount(rawEconomy.r1, 'r1', r1Seed);
    const r2 = (_isObj(rawEconomy.r2) || inR2) ? _normalizeRealmAccount(rawEconomy.r2, 'r2', INITIAL_R2_RMB_CENTS) : null;
    return { r1: r1, r2: r2 };
  }

  function isEconomyNonDefault(rawEconomy) {
    return _isObj(rawEconomy) && JSON.stringify(normalizeEconomyState(rawEconomy, null)) !== JSON.stringify(createInitialEconomyState(INITIAL_R1_SILVER));
  }

  function ensureRealmAccount(econ, realm, seedBalance) {
    if (realm === 'r2') { if (!econ.r2) econ.r2 = _newAccount('r2', seedBalance); return econ.r2; }
    if (!econ.r1) econ.r1 = _newAccount('r1', seedBalance);
    return econ.r1;
  }

  function _resolveRealm(stateSnap, specRealm) {
    if (NS.schema.REALM_CODES.indexOf(specRealm) >= 0) return specRealm;
    const route = stateSnap && stateSnap._route;
    if (route && route.closing && route.fromRealm) return route.fromRealm;
    return (stateSnap && NS.schema.REALM_CODES.indexOf(stateSnap._realm) >= 0) ? stateSnap._realm : 'r1';
  }

  function syncPublicSilver(stateObj) {
    if (!_isObj(stateObj) || !_isObj(stateObj._economy)) return;
    if (_resolveRealm(stateObj, '') === 'r1' && _isSafeInt(stateObj.silver) && stateObj.silver >= 0) {
      ensureRealmAccount(stateObj._economy, 'r1', stateObj.silver).silver = stateObj.silver;
    }
  }

  function _pickLeavingR1Silver(stateObj, hint) {
    if (_isSafeInt(hint) && hint >= 0) return hint;
    const sideR1 = stateObj._story && stateObj._story.sides && stateObj._story.sides.r1;
    if (_isObj(sideR1) && _isSafeInt(sideR1.silver)) return sideR1.silver;
    return _isSafeInt(stateObj.silver) ? stateObj.silver : -1;
  }

  function _resolveR2SeedCents(targetSeed) {
    if (!_isObj(targetSeed)) return INITIAL_R2_RMB_CENTS;
    const parsed = _toUnits('r2', targetSeed.rmb, targetSeed.rmbCents);
    return (parsed !== null && parsed >= 0 && parsed <= MAX_RMB_CENTS) ? parsed : INITIAL_R2_RMB_CENTS;
  }

  /** 场域切换时仅懒初始化目标侧账目（首次入 r2 尊重自设初始额）与同步槽位显示，严格零收支不串账 */
  function onRealmSwitch(stateObj, fromRealm, toRealm, targetSeed, fromSilverHint) {
    if (!_isObj(stateObj)) return;
    const hadR2 = Boolean(_isObj(stateObj._economy) && _isObj(stateObj._economy.r2));
    const econ = normalizeEconomyState(stateObj._economy, stateObj);
    if (fromRealm === 'r1') {
      const r1Val = _pickLeavingR1Silver(stateObj, fromSilverHint);
      if (r1Val >= 0) econ.r1.silver = r1Val;
    }
    if (toRealm === 'r2') {
      if (!hadR2) econ.r2 = _newAccount('r2', _resolveR2SeedCents(targetSeed));
      else ensureRealmAccount(econ, 'r2', INITIAL_R2_RMB_CENTS);
    } else if (toRealm === 'r1') {
      const r1Acct = ensureRealmAccount(econ, 'r1', INITIAL_R1_SILVER);
      if (_isObj(targetSeed) && _isSafeInt(targetSeed.silver) && targetSeed.silver >= 0) r1Acct.silver = targetSeed.silver;
      stateObj.silver = r1Acct.silver;
    }
    stateObj._economy = econ;
  }

  function _fail(state, code, detail) { return { ok: false, applied: false, status: 'rejected', state: state, errors: [{ code: code, path: '_economy', detail: detail }], meta: {} }; }
  function _noop(state, status, meta) { return { ok: true, applied: false, status: status, state: state, errors: [], meta: meta || {} }; }
  function _ok(state, meta) { return { ok: true, applied: true, status: 'applied', state: state, errors: [], meta: meta || {} }; }
  function _hasTxKey(acct, txKey) { return Boolean(txKey && acct.txKeys.indexOf(txKey) >= 0); }
  function _recordTxKey(acct, txKey) { if (!txKey) return; acct.txKeys.push(txKey); if (acct.txKeys.length > MAX_TX_KEYS) acct.txKeys = acct.txKeys.slice(-MAX_TX_KEYS); }
  function _syncStateSilverIfR1(next, realm, acct) { if (realm === 'r1' && _resolveRealm(next, '') === 'r1') next.silver = acct.silver; }

  function _fmtDelta(realm, sign, amount, label) {
    const amtText = realm === 'r2' ? formatRmbText(amount) : formatSilverText(amount);
    const tail = _cleanStr(label, 28);
    return sign + amtText + (tail ? ('　' + tail) : '');
  }

  function _pushBoughtItem(next, realm, rawItem) {
    const name = _isObj(rawItem) ? _cleanStr(rawItem.name, 48) : '';
    if (!name || _resolveRealm(next, '') !== realm) return;
    if (!Array.isArray(next.items)) next.items = [];
    if (next.items.length >= 32) return;
    next.items.push({
      key: _cleanStr(rawItem.id || rawItem.key, 24), name: name, kind: _cleanStr(rawItem.kind, 24) || '随身',
      holder: _cleanStr(rawItem.holder, 24), state: _cleanStr(rawItem.state, 32), desc: _cleanStr(rawItem.desc, 200)
    });
  }

  function _resolvePayAmount(realm, spec) {
    const direct = _toUnits(realm, spec.amount, spec.amountCents);
    if (direct !== null) return { ok: true, amount: direct };
    const fallback = _toUnits(realm, spec.quotedPrice !== undefined ? spec.quotedPrice : spec.standardPrice, null);
    return fallback !== null ? { ok: true, amount: fallback } : { ok: false, amount: 0 };
  }

  function _spendFromGrant(next, realm, acct, grantId, amount, txKey, item) {
    const grant = acct.grants[grantId];
    if (!grant) return _fail(next, 'ERR_GRANT_NOT_FOUND', '未登记的专项研究款账户');
    if (amount > grant.balance) return _fail(next, 'ERR_INSUFFICIENT_GRANT', '专项研究款余额不足，不自动挪用旅费');
    grant.balance -= amount;
    _recordTxKey(acct, txKey);
    _pushBoughtItem(next, realm, item);
    return _ok(next, { realm: realm, grantId: grantId, charged: amount, grantBalance: grant.balance });
  }

  function _opPay(next, realm, acct, spec) {
    if (spec.quoteOnly === true || spec.status === 'quote' || spec.status === 'intent') return _noop(next, 'quote_no_charge', { realm: realm, charged: 0 });
    const txKey = _cleanStr(spec.txKey, 64);
    if (_hasTxKey(acct, txKey)) return _noop(next, 'duplicate_ignored', { realm: realm, txKey: txKey });
    const amt = _resolvePayAmount(realm, spec);
    if (!amt.ok) {
      acct.pendingReviews.push({ id: txKey || ('rev_' + (acct.pendingReviews.length + 1)), label: _cleanStr(spec.label, 64) || '待核交易', note: '缺少明确成交金额，保留上次可靠余额' });
      acct.pendingReviews = acct.pendingReviews.slice(-MAX_PENDING_REVIEWS);
      return _ok(next, { realm: realm, pendingReview: true, charged: 0 });
    }
    if (amt.amount <= 0) return _fail(next, 'ERR_INVALID_AMOUNT', '实付金额须为正数');
    const grantId = _cleanStr(spec.grantId, 36);
    if (grantId) return _spendFromGrant(next, realm, acct, grantId, amt.amount, txKey, spec.item);
    const cur = _getBalance(acct, realm);
    if (amt.amount > cur) return _fail(next, 'ERR_INSUFFICIENT_FUNDS', '余额不足，保留原款与原物，不凭空负债');
    _setBalance(acct, realm, cur - amt.amount);
    acct.lastDeltaText = _fmtDelta(realm, '-', amt.amount, spec.label || (spec.item && spec.item.name) || '');
    _recordTxKey(acct, txKey);
    _syncStateSilverIfR1(next, realm, acct);
    _pushBoughtItem(next, realm, spec.item);
    return _ok(next, { realm: realm, charged: amt.amount, balance: _getBalance(acct, realm) });
  }

  function _opIncome(next, realm, acct, spec) {
    const txKey = _cleanStr(spec.txKey, 64);
    if (_hasTxKey(acct, txKey)) return _noop(next, 'duplicate_ignored', { realm: realm, txKey: txKey });
    const amount = _toUnits(realm, spec.amount, spec.amountCents);
    if (amount === null || amount <= 0) return _fail(next, 'ERR_INVALID_AMOUNT', '收入金额须为正数');
    const grantId = _cleanStr(spec.toGrantId, 36);
    if (grantId) {
      const g = acct.grants[grantId];
      if (!g) return _fail(next, 'ERR_GRANT_NOT_FOUND', '未登记的目标专项账户');
      if (g.balance + amount > _maxBalance(realm)) return _fail(next, 'ERR_RANGE', '专项款超出安全上限');
      g.balance += amount;
      _recordTxKey(acct, txKey);
      return _ok(next, { realm: realm, grantId: grantId, added: amount, grantBalance: g.balance });
    }
    const cur = _getBalance(acct, realm);
    if (cur + amount > _maxBalance(realm)) return _fail(next, 'ERR_RANGE', '账户余额超出安全上限');
    _setBalance(acct, realm, cur + amount);
    acct.lastDeltaText = _fmtDelta(realm, '+', amount, spec.label || '');
    _recordTxKey(acct, txKey);
    _syncStateSilverIfR1(next, realm, acct);
    return _ok(next, { realm: realm, added: amount, balance: _getBalance(acct, realm) });
  }

  function _calcEntriesNet(realm, entries) {
    let gross = 0, excluded = 0;
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i], u = _isObj(e) ? _toUnits(realm, e.amount, e.amountCents) : null;
      if (u === null || u <= 0) continue;
      gross += u;
      if (EXCLUDE_TAGS.indexOf(e.tag) >= 0) excluded += u;
    }
    return { gross: gross, excluded: excluded, net: Math.max(0, gross - excluded) };
  }

  function _calcR1Exclusions(spec, nights, days, heads, roomRate, mealRate, grossRoom, grossMeals) {
    const freeRoom = Boolean(spec.freeLodging || spec.camping || spec.lodgingIncluded);
    const freeMeals = Boolean(spec.freeBoard || spec.hosted || spec.mealIncluded);
    const paidNights = Math.min(nights, _intIn(spec.paidNights, 0, nights, 0));
    const rationDays = Math.min(days, _intIn(spec.rationsDays, 0, days, 0));
    const exclRoom = freeRoom ? grossRoom : (paidNights * roomRate);
    const exclMeals = freeMeals ? grossMeals : (rationDays * heads * mealRate);
    return exclRoom + exclMeals + _intIn(spec.alreadyPaid, 0, MAX_SILVER, 0);
  }

  function _calcR1StandardPeriod(spec) {
    const days = _intIn(spec.days, 0, 365, 0);
    const nights = _intIn(spec.nights, 0, 365, days);
    const heads = _intIn(spec.headcount, 1, 12, 2);
    const roomRate = _intIn(spec.roomRate, 0, 10000, STD_ROOM_SILVER);
    const mealRate = _intIn(spec.mealPerPersonDay, 0, 1000, STD_MEAL_PER_PERSON);
    const grossRoom = nights * roomRate, grossMeals = days * heads * mealRate, gross = grossRoom + grossMeals;
    const excluded = Math.min(gross, _calcR1Exclusions(spec, nights, days, heads, roomRate, mealRate, grossRoom, grossMeals));
    return { gross: gross, excluded: excluded, net: Math.max(0, gross - excluded) };
  }

  function _opSettlePeriod(next, realm, acct, spec) {
    if (spec.unclear === true || spec.hasBasis === false) return _noop(next, 'unclear_no_charge', { realm: realm, charged: 0 });
    const periodKey = _cleanStr(spec.periodKey, 48);
    if (periodKey && acct.settledPeriods.indexOf(periodKey) >= 0) return _noop(next, 'duplicate_ignored', { realm: realm, periodKey: periodKey });
    const calc = Array.isArray(spec.entries) ? _calcEntriesNet(realm, spec.entries) : (realm === 'r1' ? _calcR1StandardPeriod(spec) : { gross: 0, excluded: 0, net: 0 });
    if (calc.gross === 0 && !periodKey) return _noop(next, 'unclear_no_charge', { realm: realm, charged: 0 });
    const cur = _getBalance(acct, realm);
    if (calc.net > cur) return _fail(next, 'ERR_INSUFFICIENT_FUNDS', '合并结算余额不足，保留原款不凭空负债');
    _setBalance(acct, realm, cur - calc.net);
    if (calc.net > 0) acct.lastDeltaText = _fmtDelta(realm, '-', calc.net, spec.label || '时段食宿结算');
    if (periodKey) { acct.settledPeriods.push(periodKey); if (acct.settledPeriods.length > MAX_PERIOD_KEYS) acct.settledPeriods = acct.settledPeriods.slice(-MAX_PERIOD_KEYS); }
    _syncStateSilverIfR1(next, realm, acct);
    return _ok(next, { realm: realm, gross: calc.gross, excluded: calc.excluded, charged: calc.net, balance: _getBalance(acct, realm) });
  }

  function _opCreateGrant(next, realm, acct, spec) {
    const grantId = _cleanStr(spec.grantId, 36), amount = _toUnits(realm, spec.amount, spec.amountCents);
    if (!grantId || amount === null || amount < 0 || amount > _maxBalance(realm)) return _fail(next, 'ERR_INVALID_GRANT', '专项款须提供有效编号与非负金额');
    if (acct.grants[grantId]) return _noop(next, 'duplicate_ignored', { realm: realm, grantId: grantId });
    acct.grants[grantId] = { id: grantId, label: _cleanStr(spec.label, 48) || grantId, purpose: _cleanStr(spec.purpose, 80) || '专项研究', initial: amount, balance: amount };
    return _ok(next, { realm: realm, grantId: grantId, grantBalance: amount });
  }

  function _calcShare(totalUnits, partySize, pairShares) { return Math.floor((totalUnits * pairShares) / partySize); }

  function _opCommissionAccept(next, realm, acct, spec) {
    const cid = _cleanStr(spec.commissionId, 36), total = _toUnits(realm, spec.totalReward, spec.totalRewardCents);
    if (!cid || total === null || total <= 0 || total > _maxBalance(realm)) return _fail(next, 'ERR_INVALID_COMMISSION', '委托须包含有效编号与正数整单报酬');
    if (acct.commissions[cid]) return _noop(next, 'duplicate_ignored', { realm: realm, commissionId: cid });
    const partySize = _intIn(spec.partySize, 1, 12, 2);
    const pairShares = _intIn(spec.pairShares, 1, partySize, Math.min(2, partySize));
    acct.commissions[cid] = {
      id: cid, title: _cleanStr(spec.title, 64) || cid, totalReward: total,
      advancePaid: 0, finalPaid: 0, partySize: partySize, pairShares: pairShares,
      terms: _cleanStr(spec.terms, 96), status: 'accepted'
    };
    return _ok(next, { realm: realm, commissionId: cid, received: 0 });
  }

  function _opCommissionAdvance(next, realm, acct, spec) {
    const cid = _cleanStr(spec.commissionId, 36), comm = acct.commissions[cid];
    if (!comm) return _fail(next, 'ERR_COMMISSION_NOT_FOUND', '未登记的委托单');
    if (comm.status !== 'accepted') return _fail(next, 'ERR_COMMISSION_CLOSED', '委托已结案或已取消');
    if (comm.advancePaid > 0) return _noop(next, 'duplicate_ignored', { realm: realm, commissionId: cid });
    const advTotal = _toUnits(realm, spec.amount, spec.amountCents);
    if (advTotal === null || advTotal <= 0 || advTotal > comm.totalReward) return _fail(next, 'ERR_INVALID_AMOUNT', '预付款须为正数且不超过整单报酬');
    const pairGot = _calcShare(advTotal, comm.partySize, comm.pairShares), cur = _getBalance(acct, realm);
    if (cur + pairGot > _maxBalance(realm)) return _fail(next, 'ERR_RANGE', '收款后余额超出上限');
    comm.advancePaid = advTotal;
    _setBalance(acct, realm, cur + pairGot);
    acct.lastDeltaText = _fmtDelta(realm, '+', pairGot, comm.title + '预付');
    _syncStateSilverIfR1(next, realm, acct);
    return _ok(next, { realm: realm, commissionId: cid, advanceTotal: advTotal, pairReceived: pairGot, remainingTotal: comm.totalReward - comm.advancePaid });
  }

  function _opCommissionSettle(next, realm, acct, spec) {
    const cid = _cleanStr(spec.commissionId, 36), comm = acct.commissions[cid];
    if (!comm) return _fail(next, 'ERR_COMMISSION_NOT_FOUND', '未登记的委托单');
    if (comm.status === 'completed') return _noop(next, 'duplicate_ignored', { realm: realm, commissionId: cid });
    if (comm.status === 'cancelled') return _fail(next, 'ERR_COMMISSION_CLOSED', '已取消委托不能结算尾款');
    const partySize = _intIn(spec.partySize, 1, 12, comm.partySize);
    const pairShares = _intIn(spec.pairShares, 1, partySize, comm.pairShares);
    const remainTotal = Math.max(0, comm.totalReward - comm.advancePaid);
    const pairFinal = Math.max(0, _calcShare(comm.totalReward, partySize, pairShares) - _calcShare(comm.advancePaid, comm.partySize, comm.pairShares));
    const cur = _getBalance(acct, realm);
    if (cur + pairFinal > _maxBalance(realm)) return _fail(next, 'ERR_RANGE', '结款后余额超出上限');
    comm.partySize = partySize; comm.pairShares = pairShares; comm.finalPaid = remainTotal; comm.status = 'completed';
    _setBalance(acct, realm, cur + pairFinal);
    acct.lastDeltaText = _fmtDelta(realm, '+', pairFinal, comm.title + '尾款');
    _syncStateSilverIfR1(next, realm, acct);
    return _ok(next, { realm: realm, commissionId: cid, remainingTotal: remainTotal, pairReceived: pairFinal, balance: _getBalance(acct, realm) });
  }

  function _opCommissionCancel(next, realm, acct, spec) {
    const cid = _cleanStr(spec.commissionId, 36), comm = acct.commissions[cid];
    if (!comm) return _fail(next, 'ERR_COMMISSION_NOT_FOUND', '未登记的委托单');
    if (comm.status !== 'accepted') return _noop(next, 'duplicate_ignored', { realm: realm, commissionId: cid });
    const refund = spec.refundAdvance ? _calcShare(comm.advancePaid, comm.partySize, comm.pairShares) : 0, cur = _getBalance(acct, realm);
    if (refund > cur) return _fail(next, 'ERR_INSUFFICIENT_FUNDS', '退还预付时余额不足，请另行协商条款');
    if (refund > 0) { _setBalance(acct, realm, cur - refund); _syncStateSilverIfR1(next, realm, acct); }
    comm.status = 'cancelled';
    return _ok(next, { realm: realm, commissionId: cid, refunded: refund });
  }

  function _resolveSalePrice(realm, spec) {
    const direct = _toUnits(realm, spec.salePrice, spec.salePriceCents);
    if (direct !== null) return direct;
    if (typeof spec.newPrice === 'number' && spec.newPrice > 0) {
      const ratio = (typeof spec.conditionRatio === 'number' && spec.conditionRatio > 0 && spec.conditionRatio <= 1) ? spec.conditionRatio : 0.5;
      return _toUnits(realm, Math.round(spec.newPrice * ratio), null);
    }
    return null;
  }

  function _removeSoldItemOnce(items, itemId, itemName) {
    const out = items.slice();
    const byKey = out.findIndex(function (it) { return it && it.key === itemId; });
    if (byKey >= 0) { out.splice(byKey, 1); return out; }
    if (itemName) {
      const byNameOnly = out.findIndex(function (it) { return it && !it.key && it.name === itemName; });
      if (byNameOnly >= 0) out.splice(byNameOnly, 1);
    }
    return out;
  }

  function _opSellItem(next, realm, acct, spec) {
    const itemId = _cleanStr(spec.itemId, 48);
    if (!itemId) return _fail(next, 'ERR_INVALID_ITEM', '出售旧物须提供唯一 itemId 标识');
    if (acct.soldItemIds.indexOf(itemId) >= 0) return _fail(next, 'ERR_ITEM_ALREADY_SOLD', '该件旧物已售出，严禁同一物品反复出售');
    const price = _resolveSalePrice(realm, spec);
    if (price === null || price <= 0) return _fail(next, 'ERR_INVALID_AMOUNT', '旧物成交价须为正数');
    const cur = _getBalance(acct, realm);
    if (cur + price > _maxBalance(realm)) return _fail(next, 'ERR_RANGE', '收款后余额超出上限');
    acct.soldItemIds.push(itemId);
    if (acct.soldItemIds.length > MAX_SOLD_ITEMS) acct.soldItemIds = acct.soldItemIds.slice(-MAX_SOLD_ITEMS);
    _setBalance(acct, realm, cur + price);
    acct.lastDeltaText = _fmtDelta(realm, '+', price, spec.name || '售出旧物');
    _syncStateSilverIfR1(next, realm, acct);
    if (_resolveRealm(next, '') === realm && Array.isArray(next.items)) {
      next.items = _removeSoldItemOnce(next.items, itemId, _cleanStr(spec.name, 48));
    }
    return _ok(next, { realm: realm, itemId: itemId, received: price, balance: _getBalance(acct, realm) });
  }

  const ACTION_HANDLERS = Object.freeze({
    pay: _opPay, spend: _opPay, buy: _opPay, income: _opIncome, receive: _opIncome,
    settle_period: _opSettlePeriod, create_grant: _opCreateGrant,
    commission_accept: _opCommissionAccept, commission_advance: _opCommissionAdvance,
    commission_settle: _opCommissionSettle, commission_cancel: _opCommissionCancel, sell_item: _opSellItem
  });

  function _stampMeta(next, floorCtx) {
    if (!_isObj(floorCtx)) return;
    next._meta.messageId = _isSafeInt(floorCtx.messageId) ? floorCtx.messageId : next._meta.messageId;
    next._meta.swipeId = _isSafeInt(floorCtx.swipeId) ? floorCtx.swipeId : next._meta.swipeId;
    if (typeof floorCtx.digest === 'string' && floorCtx.digest) next._meta.digest = floorCtx.digest;
    if (typeof floorCtx.chainDigest === 'string') next._meta.chainDigest = floorCtx.chainDigest;
    next._meta.rev = _intIn(next._meta.rev, 0, MAX_SILVER, 0) + 1;
  }

  function runEconomyAction(baseState, actionName, rawSpec, floorCtx) {
    const handler = ACTION_HANDLERS[actionName];
    if (typeof handler !== 'function') return _fail(baseState, 'ERR_UNKNOWN_ECONOMY_ACTION', '未登记的账目动作: ' + String(actionName));
    const spec = _isObj(rawSpec) ? rawSpec : {}, next = _clone(baseState);
    const realm = _resolveRealm(next, spec.realm);
    next._economy = normalizeEconomyState(next._economy, next);
    const res = handler(next, realm, ensureRealmAccount(next._economy, realm), spec);
    if (!res.ok || !res.applied) return Object.assign({}, res, { state: baseState });
    _stampMeta(next, floorCtx);
    return res;
  }

  function _applyRmbPatchValue(nextState, rawVal, isDelta, errors) {
    const pathKey = isDelta ? 'rmbDelta' : 'rmb';
    if (_resolveRealm(nextState, '') !== 'r2') { errors.push({ code: 'ERR_REALM_MISMATCH', path: pathKey, detail: '当前场域不支持该账目字段' }); return false; }
    const units = _toUnits('r2', rawVal, null);
    if (units === null) { errors.push({ code: 'ERR_TYPE', path: pathKey, detail: '账目数值须为有效数字' }); return false; }
    nextState._economy = normalizeEconomyState(nextState._economy, nextState);
    const acct = ensureRealmAccount(nextState._economy, 'r2'), nextVal = isDelta ? (acct.rmbCents + units) : units;
    if (nextVal < 0 || nextVal > MAX_RMB_CENTS) { errors.push({ code: nextVal < 0 ? 'ERR_INSUFFICIENT_FUNDS' : 'ERR_RANGE', path: pathKey, detail: nextVal < 0 ? '余额不足，保留原款不凭空负债' : '账目超出安全上限' }); return false; }
    const delta = nextVal - acct.rmbCents;
    if (delta === 0) return false;
    acct.rmbCents = nextVal;
    acct.lastDeltaText = _fmtDelta('r2', delta > 0 ? '+' : '-', Math.abs(delta), delta > 0 ? '账目入账' : '日常开销');
    return true;
  }

  function applyPatchEconomyOps(nextState, rawPatch, isReconcile, floorCtx, errors) {
    if (isReconcile) return false;
    let changed = false, cur = nextState;
    if (rawPatch.rmb !== undefined && _applyRmbPatchValue(cur, rawPatch.rmb, false, errors)) changed = true;
    if (rawPatch.rmbDelta !== undefined && _applyRmbPatchValue(cur, rawPatch.rmbDelta, true, errors)) changed = true;
    const ops = Array.isArray(rawPatch.economyOps) ? rawPatch.economyOps : [];
    for (let i = 0; i < ops.length; i++) {
      if (!_isObj(ops[i])) continue;
      const res = runEconomyAction(cur, ops[i].action || ops[i].op, ops[i], floorCtx);
      if (!res.ok) errors.push.apply(errors, res.errors);
      else if (res.applied) { cur = res.state; changed = true; }
    }
    if (changed) { nextState._economy = cur._economy; nextState.silver = cur.silver; nextState.items = cur.items; }
    return changed;
  }

  function _appendGrantLines(lines, realm, grants, r2Labels) {
    const ks = Object.keys(grants || {}), lbl = _isObj(r2Labels) ? r2Labels : {};
    const r2GrantTitle = _cleanStr(lbl.grantLabel, 24) || '专项经费', r2BalTitle = _cleanStr(lbl.balanceLabel, 24) || '本地日常资金', r2Unit = _cleanStr(lbl.unitLabel, 8) || '元';
    for (let i = 0; i < ks.length; i++) {
      const g = grants[ks[i]];
      if (!g || g.balance <= 0) continue;
      lines.push(realm === 'r1' ? ('专项研究款（' + g.label + '）：' + formatSilverText(g.balance) + '（专款专用，不计入可用旅费）') : (r2GrantTitle + '（' + g.label + '）：' + formatRmbText(g.balance, r2Unit) + '（专款专用，不计入' + r2BalTitle + '）'));
    }
  }

  function _appendCommissionLines(lines, realm, commissions, r2Labels) {
    const ks = Object.keys(commissions || {});
    const unit = (_isObj(r2Labels) && _cleanStr(r2Labels.unitLabel, 8)) || '元';
    const fmt = realm === 'r1' ? formatSilverText : function (v) { return formatRmbText(v, unit); };
    for (let i = 0; i < ks.length; i++) {
      const c = commissions[ks[i]];
      if (!c || c.status !== 'accepted') continue;
      lines.push('进行中委托（' + c.title + '）：整单 ' + fmt(c.totalReward) + '，已收预付 ' + fmt(c.advancePaid) + '，待结尾款 ' + fmt(Math.max(0, c.totalReward - c.advancePaid)));
    }
  }

  /** 构造纯人话近端资金台账片段（按场域严格隔离，r2 专属文案由密封包解码注入） */
  function buildEconomyLedgerLines(stateSnap, resolvedRealm, r2Labels) {
    const realm = NS.schema.REALM_CODES.indexOf(resolvedRealm) >= 0 ? resolvedRealm : _resolveRealm(stateSnap, '');
    const econ = normalizeEconomyState(stateSnap && stateSnap._economy, stateSnap), lines = [];
    if (realm === 'r1') {
      const silverVal = econ.r1 ? econ.r1.silver : _inferR1SilverFromState(stateSnap);
      lines.push('共同旅费：' + formatSilverText(silverVal) + '（折合 ' + silverVal + ' 银）');
      if (econ.r1) { _appendGrantLines(lines, 'r1', econ.r1.grants); _appendCommissionLines(lines, 'r1', econ.r1.commissions); }
      return lines;
    }
    const lbl = _isObj(r2Labels) ? r2Labels : {}, r2Acct = econ.r2 || _newAccount('r2', INITIAL_R2_RMB_CENTS);
    const balTitle = _cleanStr(lbl.balanceLabel, 24) || '本地日常资金', unit = _cleanStr(lbl.unitLabel, 8) || '元';
    lines.push(balTitle + '：' + formatRmbText(r2Acct.rmbCents, unit));
    _appendGrantLines(lines, 'r2', r2Acct.grants, lbl);
    _appendCommissionLines(lines, 'r2', r2Acct.commissions, lbl);
    return lines;
  }

  function _projectGrantsForSummary(realm, grants) {
    const out = [], ks = Object.keys(grants || {});
    for (let i = 0; i < ks.length; i++) {
      const g = grants[ks[i]];
      if (!g) continue;
      if (realm === 'r2') out.push({ id: g.id, label: g.label, balance: g.balance / 100, balanceCents: g.balance, balanceText: formatRmbText(g.balance), purpose: g.purpose });
      else out.push({ id: g.id, label: g.label, balance: g.balance, balanceText: formatSilverText(g.balance), purpose: g.purpose });
    }
    return out;
  }

  function projectEconomySummary(stateSnap, resolvedRealm) {
    const realm = NS.schema.REALM_CODES.indexOf(resolvedRealm) >= 0 ? resolvedRealm : _resolveRealm(stateSnap, '');
    const econ = normalizeEconomyState(stateSnap && stateSnap._economy, stateSnap);
    if (realm === 'r2') {
      const r2 = econ.r2 || _newAccount('r2', INITIAL_R2_RMB_CENTS);
      return { realm: 'r2', rmb: r2.rmbCents / 100, rmbCents: r2.rmbCents, moneyText: formatRmbText(r2.rmbCents), specialFunds: _projectGrantsForSummary('r2', r2.grants), lastDeltaText: r2.lastDeltaText || '', note: r2.note || '' };
    }
    const r1 = econ.r1 || _newAccount('r1', _inferR1SilverFromState(stateSnap));
    return { realm: 'r1', silver: r1.silver, moneyText: formatSilverText(r1.silver), specialFunds: _projectGrantsForSummary('r1', r1.grants), lastDeltaText: r1.lastDeltaText || '', note: r1.note || '' };
  }

  function exportEconomyForResume(stateSnap) {
    return (_isObj(stateSnap) && isEconomyNonDefault(stateSnap._economy)) ? normalizeEconomyState(stateSnap._economy, stateSnap) : null;
  }

  function _projectEconomySnapshot(econ) {
    const r1Money = econ.r1 ? formatSilverText(econ.r1.silver) : '';
    const r2Money = econ.r2 ? formatRmbText(econ.r2.rmbCents) : '';
    return {
      r1: econ.r1 ? Object.assign({}, _clone(econ.r1), { display: r1Money, moneyText: r1Money, specialFunds: _projectGrantsForSummary('r1', econ.r1.grants) }) : null,
      r2: econ.r2 ? Object.assign({}, _clone(econ.r2), { rmb: econ.r2.rmbCents / 100, display: r2Money, moneyText: r2Money, specialFunds: _projectGrantsForSummary('r2', econ.r2.grants) }) : null
    };
  }

  function createEconomyFacade(hooks) {
    function runAction(targetMessageId, actionName, spec, opts) {
      if (!hooks.isActive()) return { ok: false, status: 'inactive', errors: [] };
      const pre = hooks.precheckTargetFloor(targetMessageId, opts || {});
      if (!pre.ok) return pre;
      const curIntact = hooks.readCurrentFloorIntact(pre.chat, pre.scope, pre.floor);
      const baseState = curIntact || hooks.resolveBaseForTarget(pre.chat, pre.scope, pre.floor);
      const verdict = runEconomyAction(baseState, actionName, spec, hooks.buildFloorCtx(pre.chat, pre.scope, pre.floor));
      hooks.logErrors(pre.floor, verdict.errors);
      if (!verdict.ok || !verdict.applied) return { ok: verdict.ok, status: verdict.status, applied: false, state: baseState, errors: verdict.errors, meta: verdict.meta };
      const wr = hooks.writeFloorState(pre.scope, pre.floor, verdict.state);
      if (!wr.ok) return { ok: false, status: wr.reason, applied: false, state: baseState, errors: [{ code: 'ERR_STORE_WRITE', path: '_economy' }], meta: {} };
      hooks.emitUpdated(pre.floor.messageId, 'economy_' + actionName);
      return { ok: true, status: 'applied', applied: true, state: verdict.state, errors: [], meta: verdict.meta };
    }
    return {
      runEconomyAction: runAction,
      getEconomySummary: function (maxMessageId) { const st = hooks.resolveStateUpTo(maxMessageId); return st ? projectEconomySummary(st) : null; },
      getEconomySnapshot: function (maxMessageId) { const st = hooks.resolveStateUpTo(maxMessageId); return _projectEconomySnapshot(normalizeEconomyState(st && st._economy, st)); }
    };
  }

  NS.economy = Object.freeze({
    INITIAL_R1_SILVER: INITIAL_R1_SILVER, INITIAL_R2_RMB_CENTS: INITIAL_R2_RMB_CENTS,
    MAX_SILVER: MAX_SILVER, MAX_RMB_CENTS: MAX_RMB_CENTS, formatSilverText: formatSilverText, formatRmbText: formatRmbText,
    createInitialEconomyState: createInitialEconomyState, normalizeEconomyState: normalizeEconomyState,
    isEconomyNonDefault: isEconomyNonDefault, ensureRealmAccount: ensureRealmAccount, syncPublicSilver: syncPublicSilver,
    onRealmSwitch: onRealmSwitch, runEconomyAction: runEconomyAction, applyPatchEconomyOps: applyPatchEconomyOps,
    buildEconomyLedgerLines: buildEconomyLedgerLines, projectEconomySummary: projectEconomySummary,
    exportEconomyForResume: exportEconomyForResume, createEconomyFacade: createEconomyFacade
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
