/**
 * @module      sm_parse
 * @updated     2026-12-25 20:55
 * @status      active
 * @reason      1.1.0 扩展解析器：剥离 okh_whisper/okh_sparks、items 字符串简写与按名去重更新，并支持 storyAction/storyOps、diary/diaryOpen、economyOps/specialFund/soldItems、opportunityOps/opportunity 与 intimacy/injuries/skills/certs
 * @deps        sm_schema
 * @provides    { UPDATE_VAR_TAG_RE, hasVariableBlock, parseVariableBlock, extractBondEventPatch }
 */
(function (root) {
  'use strict';

  const NS = root.OKH_SM || (root.OKH_SM = {});

  const OPEN_TAG_RE = /<UpdateVariable\b[^>]*>/gi;
  const FULL_BLOCK_RE = /<UpdateVariable\b[^>]*>([\s\S]*?)<\/UpdateVariable\s*>/gi;
  const NON_BODY_ZONE_RE = /<(?:wave_plan|think|thinking|details|okh_whisper|okh_sparks)\b[^>]*>[\s\S]*?(?:<\/(?:wave_plan|think|thinking|details|okh_whisper|okh_sparks)\s*>|$)/gi;
  const CUTAWAY_ZONE_RE = /\x3c!--\s*cutaway:reader_only\s*--\x3e[\s\S]*?(?:\x3c!--\s*\/cutaway\s*--\x3e|$)/gi;
  const BOND_TAG_HEAD_RE = /\x3c!--\s*结缘\s*\|/g;
  const BOND_TAG_FULL_RE = /(?:^|\n)[ \t]*\x3c!--\s*结缘\s*\|\s*([^|\r\n<>]+?)\s*\|\s*相恋\s*\|\s*([^|\r\n<>]+?)\s*\|\s*([^|\r\n<>]+?)\s*--\x3e/;
  const BOND_TAIL_STRIP_RE = /<\/content\s*>|<(?:Memory|status_bar|UpdateVariable|JSONPatch|okh_whisper|okh_sparks)\b[^>]*>[\s\S]*?<\/(?:Memory|status_bar|UpdateVariable|JSONPatch|okh_whisper|okh_sparks)\s*>/gi;
  const BOND_REJECT_RE = /假如|假设|如果|要是|倘若|幻想|做梦|梦见|梦里|开玩笑|演练|扮演|假装|并没有|没有说|没说|未曾说|不愿(?!意吗)|不能答应|不答应|拒绝|没答应|不喜欢|不想(?!再只)|不可以|不接受|没有答应|还没想好|只当|只做|只想做兄妹|只是兄妹|只做兄妹|当妹妹|另有所爱|算了吧|还没准备好|从未答应|再考虑|考虑一下/;
  const BOND_PAIR_RE = /恋人|交往|情侣|男女朋友|女朋友|男朋友|爱人|伴侣|相恋|结婚|嫁给|娶你|在一起|我也喜欢你|我也爱你|相爱/;

  const QUOTE_CHARS = Object.freeze({ '"': 1, "'": 1, '\x60': 1 });
  const BRACKET_DELTA = Object.freeze({ '(': 1, '[': 1, '{': 1, ')': -1, ']': -1, '}': -1 });

  const FIELD_ALIASES = Object.freeze({
    silver: 'silver', silverDelta: 'silverDelta', rmb: 'rmb', rmbDelta: 'rmbDelta',
    locationText: 'locationText', location: 'locationText', dateText: 'dateText', date: 'dateText',
    weather: 'weather', watchState: 'watchState', watch: 'watchState', activity: 'activity',
    todos: 'todos', items: 'items', crystal: 'crystal', memories: 'memories', memory: 'memories',
    storyAction: 'storyAction', storyOps: 'storyOps', diary: 'diary', diaryOps: 'diaryOps', diaryOpen: 'diaryOpen',
    economyOps: 'economyOps', specialFund: 'specialFund', soldItems: 'soldItems',
    opportunityOps: 'opportunityOps', eventOps: 'opportunityOps', opportunity: 'opportunity', opportunities: 'opportunity',
    intimacy: 'intimacy', bodyNotes: 'intimacy', injuries: 'injuries', injury: 'injuries', skills: 'skills', certs: 'certs'
  });

  const MAP_ROOT_ALIASES = Object.freeze({
    bonds: 'bonds', bond: 'bonds', bondDelta: 'bondDelta',
    outfits: 'outfits', outfit: 'outfits', vitals: 'vitals', vital: 'vitals'
  });

  function _isPlainObj(val) { return Boolean(val) && typeof val === 'object' && !Array.isArray(val); }

  function _stripCodeFenceAndComments(rawInner) {
    return String(rawInner || '').replace(/^\s*\x60{3}[a-zA-Z]*\s*/i, '').replace(/\s*\x60{3}\s*$/i, '')
      .replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\r\n]*/g, '$1').trim();
  }
  function _coerceLooseInt(val) {
    if (typeof val === 'number' && Number.isFinite(val)) return Math.round(val);
    if (typeof val !== 'string') return null;
    const cleaned = val.trim().replace(/[银币金点分\s]+$/g, '');
    return /^[+-]?\d+(?:\.\d+)?$/.test(cleaned) ? Math.round(Number(cleaned)) : null;
  }
  function _coerceLooseDecimal(val) {
    if (typeof val === 'number' && Number.isFinite(val)) return Math.round(val * 100) / 100;
    if (typeof val !== 'string') return null;
    const cleaned = val.trim().replace(/^[\u00a5\uffe5\s]+/, '').replace(/[元块圆\s]+$/g, '');
    return /^[+-]?\d+(?:\.\d+)?$/.test(cleaned) ? (Math.round(Number(cleaned) * 100) / 100) : null;
  }
  function _appendQuotedChar(ch, quote, escState) {
    if (escState.esc) { escState.esc = false; return (quote === "'" && ch === "'") ? "'" : ('\\' + ch); }
    if (ch === '\\') { escState.esc = true; return ''; }
    if (ch === quote) { escState.quote = ''; return '"'; }
    return (quote === "'" && ch === '"') ? '\\"' : ch;
  }
  function _normalizeSingleQuotedJson(expr) {
    let out = '';
    const st = { quote: '', esc: false };
    for (let i = 0; i < expr.length; i++) {
      const ch = expr[i];
      if (st.quote) out += _appendQuotedChar(ch, st.quote, st);
      else if (QUOTE_CHARS[ch]) { st.quote = ch; out += '"'; }
      else out += ch;
    }
    return out.replace(/,\s*([\]}])/g, '$1');
  }

  /**
   * 零 eval 解析受限字面量（支持数字、带单位数字、布尔、单双引号字符串及 JSON 数组/对象）
   */
  function _parseSafeLiteral(rawExpr) {
    const expr = String(rawExpr || '').trim();
    if (!expr) return { ok: false, value: undefined };
    if (expr === 'true' || expr === '是') return { ok: true, value: true };
    if (expr === 'false' || expr === '否') return { ok: true, value: false };
    if (expr === 'null') return { ok: true, value: null };
    if (/^[+-]?\d+(?:\.\d+)?$/.test(expr)) return { ok: true, value: Number(expr) };

    try {
      return { ok: true, value: JSON.parse(expr) };
    } catch (e1) {
      try {
        const norm = _normalizeSingleQuotedJson(expr)
          .replace(/([{,]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:/g, '$1"$2":');
        return { ok: true, value: JSON.parse(norm) };
      } catch (e2) {
        const num = _coerceLooseInt(expr);
        if (num !== null) return { ok: true, value: num };
        return { ok: false, value: undefined };
      }
    }
  }

  function _advanceQuoteState(ch, state) {
    if (state.esc) { state.esc = false; return; }
    if (ch === '\\') { state.esc = true; return; }
    if (ch === state.quote) state.quote = '';
  }

  function _readBalancedCallArgs(src, startIdx) {
    const args = [];
    const st = { quote: '', esc: false, depth: 1, segStart: startIdx };
    for (let i = startIdx; i < src.length; i++) {
      const ch = src[i];
      if (st.quote) { _advanceQuoteState(ch, st); continue; }
      if (QUOTE_CHARS[ch]) { st.quote = ch; continue; }
      const delta = BRACKET_DELTA[ch] || 0;
      if (delta !== 0) {
        st.depth += delta;
        if (st.depth === 0) {
          const tail = src.slice(st.segStart, i).trim();
          if (tail) args.push(tail);
          return { args: args, endIdx: i };
        }
      } else if (ch === ',' && st.depth === 1) {
        args.push(src.slice(st.segStart, i).trim());
        st.segStart = i + 1;
      }
    }
    return null;
  }

  /**
   * 使用括号与引号平衡扫描提取 _.method(arg1, arg2, ...) 调用列表，防止数组或台词内含括号截断
   */
  function _scanMethodCalls(src) {
    const calls = [];
    const headRe = /_\s*\.\s*(set|add|assign|insert|push|remove|unset)\s*\(/g;
    let m;
    while ((m = headRe.exec(src)) !== null) {
      const method = m[1];
      const openIdx = src.indexOf('(', m.index);
      const parsed = _readBalancedCallArgs(src, openIdx + 1);
      if (!parsed) return { ok: false, calls: calls };
      calls.push({ method: method, args: parsed.args });
      headRe.lastIndex = parsed.endIdx + 1;
    }
    return { ok: true, calls: calls };
  }

  function _normalizePath(rawPath) {
    return String(rawPath || '')
      .trim()
      .replace(/^(?:stat_data|\$)\./, '')
      .replace(/\[['"]?([^'"\]]+)['"]?\]/g, '.$1');
  }

  function _isSignedDeltaExpr(rawExpr) {
    return /^(?:['"\x60]\s*[+-]|[+-])/.test(String(rawExpr || '').trim());
  }

  function _applySilverOp(method, val, isSigned, patch, diag) {
    const num = _coerceLooseInt(val);
    if (num === null) {
      diag.push({ code: 'WARN_INVALID_SILVER_VAL', path: 'silver', detail: '旅费数值无法解析为整数，已跳过该行' });
      return;
    }
    if (method === 'add' || isSigned || num < 0) patch.silverDelta = (patch.silverDelta || 0) + num;
    else if (method === 'set') patch.silver = num;
  }

  function _applyRmbOp(method, val, isSigned, patch, diag) {
    const num = _coerceLooseDecimal(val);
    if (num === null) {
      diag.push({ code: 'WARN_INVALID_RMB_VAL', path: 'rmb', detail: '账目数值无法解析为数字，已跳过该行' });
      return;
    }
    if (method === 'add' || isSigned || num < 0) patch.rmbDelta = Math.round(((patch.rmbDelta || 0) + num) * 100) / 100;
    else if (method === 'set') patch.rmb = num;
  }

  function _applyBondSubOp(code, subKey, method, rootType, val, isSigned, patch, diag) {
    const num = _coerceLooseInt(val);
    if (num === null) {
      diag.push({ code: 'WARN_INVALID_BOND_VAL', path: rootType + '.' + subKey, detail: '好感值非整数，已忽略' });
      return;
    }
    if (method === 'add' || rootType === 'bondDelta' || isSigned || num < 0) {
      patch.bondDelta = patch.bondDelta || {};
      patch.bondDelta[code] = (patch.bondDelta[code] || 0) + num;
    } else if (method === 'set') {
      patch.bonds = patch.bonds || {};
      patch.bonds[code] = num;
    }
  }

  function _applyCharSubfieldOp(rootType, subKey, method, val, isSigned, patch, diag) {
    const code = NS.schema.resolveCharCode(subKey);
    if (!code) {
      diag.push({ code: 'WARN_UNKNOWN_CHAR', path: rootType + '.' + subKey, detail: '未登记角色称呼，已单条忽略' });
      return;
    }
    if (rootType === 'bonds' || rootType === 'bondDelta') {
      _applyBondSubOp(code, subKey, method, rootType, val, isSigned, patch, diag);
      return;
    }
    if (method === 'set' && typeof val === 'string' && val.trim()) {
      patch[rootType] = patch[rootType] || {};
      patch[rootType][code] = val.trim();
    }
  }

  function _resolveBaseArray(listKey, baseState, patch) {
    if (Array.isArray(patch[listKey])) return patch[listKey].slice();
    if (baseState && Array.isArray(baseState[listKey])) return JSON.parse(JSON.stringify(baseState[listKey]));
    return [];
  }

  function _normalizeItemEntry(raw) {
    if (typeof raw === 'string' && raw.trim()) {
      return { key: '', name: raw.trim().slice(0, 48), kind: '随身', holder: '', state: '随身', desc: '' };
    }
    if (!_isPlainObj(raw) || typeof raw.name !== 'string' || !raw.name.trim()) return null;
    return {
      key: typeof raw.key === 'string' ? raw.key.trim().slice(0, 24) : '',
      name: raw.name.trim().slice(0, 48),
      kind: (typeof raw.kind === 'string' && raw.kind.trim()) ? raw.kind.trim().slice(0, 24) : '随身',
      holder: typeof raw.holder === 'string' ? raw.holder.trim().slice(0, 24) : '',
      state: typeof raw.state === 'string' ? raw.state.trim().slice(0, 32) : '随身',
      desc: typeof raw.desc === 'string' ? raw.desc.trim().slice(0, 200) : ''
    };
  }
  function _upsertItemByName(arr, item) {
    const idx = arr.findIndex(function (it) { return _isPlainObj(it) && it.name === item.name; });
    if (idx < 0) { arr.push(item); return; }
    const cur = arr[idx];
    arr[idx] = {
      key: item.key || cur.key || '', name: cur.name, kind: item.kind || cur.kind || '随身',
      holder: item.holder || cur.holder || '', state: item.state || cur.state || '', desc: item.desc || cur.desc || ''
    };
  }
  function _applyItemListOp(method, val, baseState, patch) {
    const baseArr = _resolveBaseArray('items', baseState, patch);
    if (method === 'set') {
      const next = [], rawList = Array.isArray(val) ? val : [val];
      for (let i = 0; i < rawList.length; i++) { const norm = _normalizeItemEntry(rawList[i]); if (norm) _upsertItemByName(next, norm); }
      patch.items = next;
      return;
    }
    if (method === 'insert' || method === 'push') {
      const norm = _normalizeItemEntry(val);
      if (norm) { _upsertItemByName(baseArr, norm); patch.items = baseArr; }
      return;
    }
    if (method === 'remove' || method === 'unset') {
      const target = typeof val === 'string' ? val.trim() : (_isPlainObj(val) && typeof val.name === 'string' ? val.name.trim() : '');
      if (target) patch.items = baseArr.filter(function (it) { return !(_isPlainObj(it) && it.name === target); });
    }
  }
  function _applyListOp(listKey, method, val, baseState, patch) {
    if (listKey === 'items') { _applyItemListOp(method, val, baseState, patch); return; }
    const baseArr = _resolveBaseArray(listKey, baseState, patch);
    if (method === 'set') {
      if (Array.isArray(val)) patch[listKey] = val;
      else if (listKey === 'todos' && typeof val === 'string' && val.trim()) patch.todos = [val.trim()];
    } else if ((method === 'insert' || method === 'push') && val !== undefined && val !== null) {
      baseArr.push(val);
      patch[listKey] = baseArr;
    } else if (method === 'remove' || method === 'unset') {
      patch[listKey] = baseArr.filter(function (it) { return typeof it === 'string' ? it !== val : (it && it.name !== val); });
    }
  }
  function _pushOpList(patch, key, item) {
    if (!item) return;
    patch[key] = Array.isArray(patch[key]) ? patch[key] : [];
    patch[key].push(item);
  }
  function _applyStoryOp(isActionKey, method, val, patch) {
    if (isActionKey) {
      if (typeof val === 'string' && val.trim()) _pushOpList(patch, 'storyOps', { action: val.trim() });
      else if (_isPlainObj(val) && typeof val.action === 'string') _pushOpList(patch, 'storyOps', val);
      return;
    }
    const list = (method === 'set' && Array.isArray(val)) ? val : [val];
    for (let i = 0; i < list.length; i++) {
      if (_isPlainObj(list[i])) _pushOpList(patch, 'storyOps', list[i]);
      else if (typeof list[i] === 'string' && list[i].trim()) _pushOpList(patch, 'storyOps', { action: list[i].trim() });
    }
  }
  function _applyDiaryParseOp(kind, val, patch) {
    if (kind === 'diaryOpen') {
      if (typeof val === 'string' && val.trim()) _pushOpList(patch, 'diaryOps', { action: 'open_page', owner: val.trim(), readVia: 'shown' });
      else if (_isPlainObj(val)) _pushOpList(patch, 'diaryOps', Object.assign({ action: 'open_page', readVia: 'shown' }, val));
      return;
    }
    if (kind === 'diary') {
      if (typeof val === 'string' && val.trim()) _pushOpList(patch, 'diaryOps', { action: 'record_material', owner: 'c1', text: val.trim() });
      else if (_isPlainObj(val)) _pushOpList(patch, 'diaryOps', Object.assign({ action: 'record_material' }, val));
      return;
    }
    const list = Array.isArray(val) ? val : [val];
    for (let i = 0; i < list.length; i++) if (_isPlainObj(list[i])) _pushOpList(patch, 'diaryOps', list[i]);
  }
  function _applySpecialFundOp(tail, method, val, patch) {
    if (tail) {
      const num = _coerceLooseDecimal(val);
      if (num !== null) _pushOpList(patch, 'economyOps', { action: 'special_fund_bridge', grantId: tail.trim(), mode: method === 'set' ? 'set' : 'add', amount: num });
    } else if (_isPlainObj(val) && (val.grantId || val.id)) {
      _pushOpList(patch, 'economyOps', Object.assign({ action: 'create_grant', grantId: val.grantId || val.id }, val));
    }
  }
  function _applyEconomyBridgeOp(kind, tail, method, val, patch) {
    if (kind === 'economyOps') {
      const list = Array.isArray(val) ? val : [val];
      for (let i = 0; i < list.length; i++) if (_isPlainObj(list[i])) _pushOpList(patch, 'economyOps', list[i]);
      return;
    }
    if (kind === 'soldItems') {
      if (_isPlainObj(val) && typeof val.name === 'string' && val.name.trim()) {
        const price = val.salePrice !== undefined ? val.salePrice : val.amount;
        _pushOpList(patch, 'economyOps', { action: 'sell_item', itemId: val.itemId || ('sold_' + val.name.trim()), name: val.name.trim(), salePrice: price });
      }
      return;
    }
    if (kind === 'specialFund') _applySpecialFundOp(tail, method, val, patch);
  }
  function _applyOpportunityBridgeOp(kind, tail, val, patch) {
    if (kind === 'opportunityOps') {
      const list = Array.isArray(val) ? val : [val];
      for (let i = 0; i < list.length; i++) if (_isPlainObj(list[i])) _pushOpList(patch, 'eventOps', list[i]);
      return;
    }
    if (kind === 'opportunity' && tail) {
      const tKey = tail.trim();
      if (_isPlainObj(val)) _pushOpList(patch, 'eventOps', Object.assign({ op: 'upsert', topicKey: tKey }, val));
      else if (typeof val === 'string' && val.trim()) _pushOpList(patch, 'eventOps', { op: 'stage_bridge', topicKey: tKey, stage: val.trim() });
    }
  }
  function _applyProfileParseOp(kind, tail, method, val, patch, diag) {
    if (kind === 'intimacy' || kind === 'injuries') {
      const code = NS.schema.resolveCharCode(tail);
      if (!code) { diag.push({ code: 'WARN_UNKNOWN_CHAR', path: kind + '.' + tail, detail: '未登记角色称呼，已忽略' }); return; }
      const rm = method === 'remove' || method === 'unset';
      _pushOpList(patch, 'profileOps', { kind: kind, op: rm ? 'remove' : (method === 'set' ? 'set' : 'add'), charCode: code, value: val });
      return;
    }
    const rmList = method === 'remove' || method === 'unset';
    _pushOpList(patch, 'profileOps', { kind: kind, op: rmList ? 'remove' : (method === 'set' ? 'set' : 'add'), value: val });
  }

  function _applyCrystalOp(subKey, method, val, patch) {
    if (method !== 'set') return;
    if (!subKey && _isPlainObj(val) && typeof val.status === 'string') {
      patch.crystal = { status: val.status.trim() };
    } else if ((!subKey || subKey === 'status') && typeof val === 'string') {
      patch.crystal = { status: val.trim() };
    }
  }

  function _dispatchCharMapOp(targetRoot, tail, method, val, isSigned, patch, diag) {
    if (tail) {
      _applyCharSubfieldOp(targetRoot, tail, method, val, isSigned, patch, diag);
      return true;
    }
    if ((method === 'set' || method === 'assign') && _isPlainObj(val)) {
      const subMethod = method === 'assign' ? 'set' : method;
      const ks = Object.keys(val);
      for (let i = 0; i < ks.length; i++) {
        const subVal = val[ks[i]];
        const subSigned = typeof subVal === 'string' && /^[+-]/.test(subVal.trim());
        _applyCharSubfieldOp(targetRoot, ks[i], subMethod, subVal, subSigned, patch, diag);
      }
      return true;
    }
    return false;
  }

  function _applyMemoryOp(method, val, patch) {
    patch.memoryOps = Array.isArray(patch.memoryOps) ? patch.memoryOps : [];
    if (method === 'remove' || method === 'unset') {
      if (typeof val === 'string' && val.trim()) patch.memoryOps.push({ op: 'cancel', id: val.trim() });
      return;
    }
    if (method === 'set' && Array.isArray(val)) {
      for (let i = 0; i < val.length; i++) patch.memoryOps.push({ op: 'upsert', item: val[i] });
      return;
    }
    if (val !== undefined && val !== null) {
      patch.memoryOps.push({ op: 'upsert', item: val });
    }
  }

  const FIELD_DISPATCH_TABLE = Object.freeze({
    silver: function (ctx) { _applySilverOp(ctx.method, ctx.val, ctx.isSigned, ctx.patch, ctx.diag); },
    silverDelta: function (ctx) { _applySilverOp('add', ctx.val, true, ctx.patch, ctx.diag); },
    rmb: function (ctx) { _applyRmbOp(ctx.method, ctx.val, ctx.isSigned, ctx.patch, ctx.diag); },
    rmbDelta: function (ctx) { _applyRmbOp('add', ctx.val, true, ctx.patch, ctx.diag); },
    todos: function (ctx) { _applyListOp('todos', ctx.method, ctx.val, ctx.baseState, ctx.patch); },
    items: function (ctx) { _applyListOp('items', ctx.method, ctx.val, ctx.baseState, ctx.patch); },
    crystal: function (ctx) { _applyCrystalOp(ctx.tail, ctx.method, ctx.val, ctx.patch); },
    memories: function (ctx) { _applyMemoryOp(ctx.method, ctx.val, ctx.patch); },
    storyAction: function (ctx) { _applyStoryOp(true, ctx.method, ctx.val, ctx.patch); },
    storyOps: function (ctx) { _applyStoryOp(false, ctx.method, ctx.val, ctx.patch); },
    diary: function (ctx) { _applyDiaryParseOp('diary', ctx.val, ctx.patch); },
    diaryOps: function (ctx) { _applyDiaryParseOp('diaryOps', ctx.val, ctx.patch); },
    diaryOpen: function (ctx) { _applyDiaryParseOp('diaryOpen', ctx.val, ctx.patch); },
    economyOps: function (ctx) { _applyEconomyBridgeOp('economyOps', ctx.tail, ctx.method, ctx.val, ctx.patch); },
    specialFund: function (ctx) { _applyEconomyBridgeOp('specialFund', ctx.tail, ctx.method, ctx.val, ctx.patch); },
    soldItems: function (ctx) { _applyEconomyBridgeOp('soldItems', ctx.tail, ctx.method, ctx.val, ctx.patch); },
    opportunityOps: function (ctx) { _applyOpportunityBridgeOp('opportunityOps', ctx.tail, ctx.val, ctx.patch); },
    opportunity: function (ctx) { _applyOpportunityBridgeOp('opportunity', ctx.tail, ctx.val, ctx.patch); },
    intimacy: function (ctx) { _applyProfileParseOp('intimacy', ctx.tail, ctx.method, ctx.val, ctx.patch, ctx.diag); },
    injuries: function (ctx) { _applyProfileParseOp('injuries', ctx.tail, ctx.method, ctx.val, ctx.patch, ctx.diag); },
    skills: function (ctx) { _applyProfileParseOp('skills', ctx.tail, ctx.method, ctx.val, ctx.patch, ctx.diag); },
    certs: function (ctx) { _applyProfileParseOp('certs', ctx.tail, ctx.method, ctx.val, ctx.patch, ctx.diag); }
  });

  function _dispatchSingleOp(method, normPath, val, isSigned, baseState, patch, diag) {
    if (!normPath || normPath[0] === '_') {
      diag.push({ code: 'ERR_PROTECTED_KEY', path: normPath || '$', detail: '严算拦截受保护下划线系统路径' });
      return;
    }
    const dotIdx = normPath.indexOf('.');
    const head = dotIdx >= 0 ? normPath.slice(0, dotIdx) : normPath;
    const tail = dotIdx >= 0 ? normPath.slice(dotIdx + 1) : '';

    if (MAP_ROOT_ALIASES[head] && _dispatchCharMapOp(MAP_ROOT_ALIASES[head], tail, method, val, isSigned, patch, diag)) {
      return;
    }
    const mapped = FIELD_ALIASES[head];
    if (!mapped) {
      diag.push({ code: 'WARN_SKIPPED_VAR_OP', path: normPath, detail: '忽略未登记的次要变量路径' });
      return;
    }
    const handler = FIELD_DISPATCH_TABLE[mapped];
    if (handler) {
      handler({ method: method, tail: tail, val: val, isSigned: isSigned, baseState: baseState, patch: patch, diag: diag });
    } else if (method === 'set' && typeof val === 'string') {
      patch[mapped] = val.trim();
    }
  }

  function _foldJsonPatchObject(obj, baseState, patch, diag) {
    const keys = Object.keys(obj);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const v = obj[k];
      const isSigned = typeof v === 'string' && /^[+-]/.test(v.trim());
      const opKind = (k === 'silverDelta' || k === 'rmbDelta' || k === 'bondDelta') ? 'add' : 'set';
      _dispatchSingleOp(opKind, _normalizePath(k), v, isSigned, baseState, patch, diag);
    }
  }

  function _stripNonStoryZones(rawText) {
    return String(rawText || '').replace(NON_BODY_ZONE_RE, ' ').replace(CUTAWAY_ZONE_RE, ' ');
  }

  function _executeScannedCalls(calls, baseState, patch, diag) {
    for (let i = 0; i < calls.length; i++) {
      const call = calls[i];
      const pathLit = _parseSafeLiteral(call.args[0]);
      if (!pathLit.ok || typeof pathLit.value !== 'string') {
        diag.push({ code: 'WARN_BAD_VAR_PATH', path: '$', detail: '跳过路径非字符串的语句' });
        continue;
      }
      const rawValExpr = call.args.length > 1 ? call.args[1] : '';
      const valLit = call.args.length > 1 ? _parseSafeLiteral(rawValExpr) : { ok: true, value: undefined };
      if (!valLit.ok) {
        diag.push({ code: 'WARN_BAD_VAR_VALUE', path: pathLit.value, detail: '跳过参数字面量无法解析的语句' });
        continue;
      }
      _dispatchSingleOp(call.method, _normalizePath(pathLit.value), valLit.value, _isSignedDeltaExpr(rawValExpr), baseState, patch, diag);
    }
  }

  function _executeJsonFallback(inner, baseState, patch, diag) {
    if (inner[0] !== '{') return;
    const jsonLit = _parseSafeLiteral(inner);
    if (jsonLit.ok && _isPlainObj(jsonLit.value)) {
      _foldJsonPatchObject(jsonLit.value, baseState, patch, diag);
    } else {
      diag.push({ code: 'ERR_VAR_SYNTAX', path: 'UpdateVariable', detail: '非法的 JSON 变量块' });
    }
  }

  /**
   * 检测正文是否包含 <UpdateVariable> 标签（用于协调器区分内联回执与外部独立副模型写槽）
   * @param {string} rawText
   * @returns {boolean}
   */
  function hasVariableBlock(rawText) {
    const cleaned = _stripNonStoryZones(rawText);
    OPEN_TAG_RE.lastIndex = 0;
    return OPEN_TAG_RE.test(cleaned);
  }

  /**
   * 从单楼回复正文中提取并归一化 <UpdateVariable> 状态增量补丁（纯函数：严拦结构破损与受保护键，宽容单条偏差）
   * @param {string} rawText
   * @param {Object} [baseState]
   * @returns {{ok:boolean, hasBlock:boolean, patch:Object|null, diagnostics:Array}}
   */
  function parseVariableBlock(rawText, baseState) {
    const cleaned = _stripNonStoryZones(rawText);
    const openHits = cleaned.match(OPEN_TAG_RE);
    if (!openHits || openHits.length === 0) {
      return { ok: true, hasBlock: false, patch: null, diagnostics: [] };
    }
    const closedBlocks = [];
    FULL_BLOCK_RE.lastIndex = 0;
    let m;
    while ((m = FULL_BLOCK_RE.exec(cleaned)) !== null) closedBlocks.push(m[1]);

    if (openHits.length !== 1 || closedBlocks.length !== 1) {
      return {
        ok: false, hasBlock: true, patch: null,
        diagnostics: [{ code: 'ERR_VAR_BLOCK_MALFORMED', path: 'UpdateVariable', detail: '变量回执块未闭合或单楼超过1个' }]
      };
    }

    const inner = _stripCodeFenceAndComments(closedBlocks[0]);
    if (!inner) return { ok: true, hasBlock: true, patch: null, diagnostics: [] };

    const patch = {};
    const diag = [];
    const scanned = _scanMethodCalls(inner);
    if (!scanned.ok) {
      diag.push({ code: 'ERR_VAR_SYNTAX', path: 'UpdateVariable', detail: '指令括号未闭合' });
      return { ok: false, hasBlock: true, patch: null, diagnostics: diag };
    }
    if (scanned.calls.length > 0) _executeScannedCalls(scanned.calls, baseState, patch, diag);
    else _executeJsonFallback(inner, baseState, patch, diag);

    return { ok: true, hasBlock: true, patch: Object.keys(patch).length > 0 ? patch : null, diagnostics: diag };
  }

  function _isValidBondQuotes(playerQuote, partnerQuote) {
    const p = String(playerQuote || '').trim();
    const q = String(partnerQuote || '').trim();
    if (!p || !q || p.length > 240 || q.length > 240) return false;
    if (BOND_REJECT_RE.test(p) || BOND_REJECT_RE.test(q)) return false;
    return BOND_PAIR_RE.test(p) || BOND_PAIR_RE.test(q);
  }

  /**
   * 提取正文末尾唯一合规的结缘注释种子，交由 sm_rules 对照当楼与玩家原文核验后记入 bondEvents（解锁 101..200 增长区间）
   * @param {Object} floorCtx
   * @returns {Object|null}
   */
  function extractBondEventPatch(floorCtx) {
    if (!floorCtx || floorCtx.messageId < 1 || typeof floorCtx.text !== 'string') return null;
    const raw = floorCtx.text;
    const hits = raw.match(BOND_TAG_HEAD_RE);
    if (!hits || hits.length !== 1) return null;
    const m = BOND_TAG_FULL_RE.exec(raw);
    if (!m || NS.schema.resolveCharCode(m[1].trim()) !== 'c1') return null;
    const tail = raw.slice(m.index + m[0].length).replace(BOND_TAIL_STRIP_RE, ' ').trim();
    if (tail || !_isValidBondQuotes(m[2], m[3])) return null;
    return {
      bondEvents: [{
        who: m[1].trim(), kind: '相恋', player: m[2].trim(), partner: m[3].trim(),
        at: floorCtx.messageId, swipe: floorCtx.swipeId, source: raw
      }]
    };
  }

  NS.parse = Object.freeze({
    UPDATE_VAR_TAG_RE: FULL_BLOCK_RE,
    hasVariableBlock: hasVariableBlock,
    parseVariableBlock: parseVariableBlock,
    extractBondEventPatch: extractBondEventPatch
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);