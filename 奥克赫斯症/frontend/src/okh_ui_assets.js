/**
 * @module      okh_ui_assets
 * @updated     2026-12-26 13:52
 * @status      active
 * @reason      1.1.0 R27 合拢：保留 WebP v2 / 103 套换装 / frost_pack_v2 解码，合入 R26 speakerCodeOf 无剧透短称谓后缀匹配
 * @provides    { createAssetIndex }
 */
OKH.assets = (function () {
  'use strict';

  const R2_PREFIX = 'okh_sp2:';
  // 0x6f6b6835 / 0x6f6b6836 = 与 encode_ui_assets.py 严格对齐的确定性流掩码种子
  const R2_SEED = 0x6f6b6835;
  const OKHP_SEED = 0x6f6b6836;
  const BASE64_ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const IDB_NAME = 'okh_art_pack_v1';
  const IDB_STORE = 'packs';

  function _cssStr(raw) {
    return String(raw).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  }

  function _base64ToBytes(b64) {
    const clean = String(b64 || '').replace(/[^A-Za-z0-9+/=]/g, '');
    if (typeof Uint8Array.fromBase64 === 'function') return Uint8Array.fromBase64(clean);
    // Keep memory bounded in older WebViews.
    const out = new Uint8Array(Math.ceil(clean.length * .75));
    let at = 0;
    for (let i = 0; i < clean.length; i += 4) {
      const c0 = BASE64_ABC.indexOf(clean[i]);
      const c1 = BASE64_ABC.indexOf(clean[i + 1]);
      const c2 = clean[i + 2] === '=' ? -1 : BASE64_ABC.indexOf(clean[i + 2]);
      const c3 = clean[i + 3] === '=' ? -1 : BASE64_ABC.indexOf(clean[i + 3]);
      if (c0 < 0 || c1 < 0) break;
      const triple = (c0 << 18) | (c1 << 12) | ((c2 > 0 ? c2 : 0) << 6) | (c3 > 0 ? c3 : 0);
      out[at++] = (triple >>> 16) & 0xff;
      if (c2 >= 0) out[at++] = (triple >>> 8) & 0xff;
      if (c3 >= 0) out[at++] = triple & 0xff;
    }
    return out.subarray(0, at);
  }

  function _unmaskBytes(bytes, seed) {
    const out = new Uint8Array(bytes.length);
    let s = seed >>> 0;
    for (let i = 0; i < bytes.length; i++) {
      s ^= (s << 13) >>> 0;
      s ^= (s >>> 17) >>> 0;
      s ^= (s << 5) >>> 0;
      s >>>= 0;
      out[i] = bytes[i] ^ (s & 0xff);
    }
    return out;
  }

  function _utf8Decode(bytes) {
    if (typeof TextDecoder !== 'undefined') return new TextDecoder('utf-8').decode(bytes);
    let str = '';
    for (let i = 0; i < bytes.length; i++) str += String.fromCharCode(bytes[i]);
    return str;
  }

  function _decodeSealedR2(sealedStr) {
    if (typeof sealedStr !== 'string' || sealedStr.indexOf(R2_PREFIX) !== 0) return null;
    try {
      const cipher = _base64ToBytes(sealedStr.slice(R2_PREFIX.length));
      const plain = _utf8Decode(_unmaskBytes(cipher, R2_SEED));
      const parsed = JSON.parse(plain);
      return (parsed && (parsed.schema === 'okh_r2_visual_v1' || parsed.schema === 'okh_r2_visual_v2' || parsed.schema === 'okh_r2_visual_v3')) ? parsed : null;
    } catch (err) {
      return null;
    }
  }

  function _decodeOkhpBuffer(rawBuf) {
    try {
      const bytes = rawBuf instanceof Uint8Array ? rawBuf : new Uint8Array(rawBuf);
      // 核对魔数 "OKHP1\0" (0x4f, 0x4b, 0x48, 0x50, 0x31, 0x00)
      if (bytes.length < 16 || bytes[0] !== 0x4f || bytes[1] !== 0x4b || bytes[2] !== 0x48 || bytes[3] !== 0x50 || bytes[4] !== 0x31 || bytes[5] !== 0x00) {
        return { ok: false, reason: '图包文件格式不符（需使用官方 .okhp 图包）' };
      }
      const plain = _utf8Decode(_unmaskBytes(bytes.subarray(6), OKHP_SEED));
      const parsed = JSON.parse(plain);
      if (!parsed || parsed.schema !== 'okhp_v1') {
        return { ok: false, reason: '图包版本与当前角色卡不匹配' };
      }
      return { ok: true, pack: parsed };
    } catch (err) {
      return { ok: false, reason: '图包文件已损坏或无法解析' };
    }
  }

  function _openIdb(winRef) {
    return new Promise(function (resolve) {
      try {
        const idb = winRef && winRef.indexedDB;
        if (!idb) { resolve(null); return; }
        const req = idb.open(IDB_NAME, 1);
        req.onupgradeneeded = function () {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
      } catch (err) {
        resolve(null);
      }
    });
  }

  async function _idbPut(winRef, key, value) {
    const db = await _openIdb(winRef);
    if (!db) return false;
    return new Promise(function (resolve) {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(value, key);
        tx.oncomplete = function () { db.close(); resolve(true); };
        tx.onerror = function () { db.close(); resolve(false); };
      } catch (err) {
        try { db.close(); } catch (e2) { /* ignore */ }
        resolve(false);
      }
    });
  }

  async function _idbGet(winRef, key) {
    const db = await _openIdb(winRef);
    if (!db) return null;
    return new Promise(function (resolve) {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(key);
        req.onsuccess = function () { db.close(); resolve(req.result || null); };
        req.onerror = function () { db.close(); resolve(null); };
      } catch (err) {
        try { db.close(); } catch (e2) { /* ignore */ }
        resolve(null);
      }
    });
  }

  async function _idbDelete(winRef, key) {
    const db = await _openIdb(winRef);
    if (!db) return false;
    return new Promise(function (resolve) {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).delete(key);
        tx.oncomplete = function () { db.close(); resolve(true); };
        tx.onerror = function () { db.close(); resolve(false); };
      } catch (err) {
        try { db.close(); } catch (e2) { /* ignore */ }
        resolve(false);
      }
    });
  }

  function createAssetIndex(bundle, hostWin) {
    const data = bundle ? Object.assign({}, bundle) : {};
    const winRef = hostWin || (typeof window !== 'undefined' ? window : null);
    const packMode = data.packMode === 'lite' ? 'lite' : 'full';
    const packId = data.packId || 'frost_pack_v1';
    let externalLoaded = false;
    let activeRealm = 'r1';
    let r2Cache = null;

    const chars = Array.isArray(data.chars) ? data.chars : [];
    const byCode = {};
    const aliasToCode = {};
    const fuzzyPairsByCode = {};
    for (const item of chars) {
      byCode[item.code] = item;
      aliasToCode[item.code] = item.code;
      if (item.name) aliasToCode[String(item.name).trim()] = item.code;
      if (Array.isArray(item.aliases)) {
        for (const al of item.aliases) {
          if (al) aliasToCode[String(al).trim()] = item.code;
        }
      }
      const table = (data.emoAlias && data.emoAlias[item.code]) || {};
      fuzzyPairsByCode[item.code] = Object.entries(table)
        .filter(function (pair) { return pair[0].length >= 2 && /[\u4e00-\u9fa5]/.test(pair[0]); })
        .sort(function (a, b) { return b[0].length - a[0].length; });
    }

    function _applyExternalPackObj(packObj) {
      if (!packObj || typeof packObj !== 'object' || packMode !== 'lite' || packObj.packId !== packId) return false;
      if (packId === 'frost_pack_v2' && (!packObj.avatars || !packObj.looks || !packObj.outfitPoses || !packObj.sealedR2)) return false;
      if (packObj.avatars) data.avatars = packObj.avatars;
      if (packObj.looks) data.looks = packObj.looks;
      if (packObj.poses) data.poses = packObj.poses;
      if (packObj.outfitPoses) data.outfitPoses = packObj.outfitPoses;
      if (packObj.scenes) data.scenes = packObj.scenes;
      if (packObj.inlays) data.inlays = packObj.inlays;
      if (packObj.tiles) data.tiles = packObj.tiles;
      if (packObj.sealedR2) data.sealedR2 = packObj.sealedR2;
      r2Cache = null;
      externalLoaded = true;
      if (activeRealm === 'r2') _ensureR2Decoded();
      return true;
    }

    function _ensureR2Decoded() {
      if (r2Cache) return r2Cache;
      if (data.sealedR2) r2Cache = _decodeSealedR2(data.sealedR2);
      return r2Cache;
    }

    function setActiveRealm(nextRealm) {
      const target = nextRealm === 'r2' ? 'r2' : 'r1';
      activeRealm = target;
      if (target === 'r2') {
        const dec = _ensureR2Decoded();
        return dec ? (dec.sceneDefs || null) : null;
      }
      r2Cache = null;
      return null;
    }

    function getActiveRealm() { return activeRealm; }
    function isFramedMode() {
      if (activeRealm !== 'r2') return false;
      const dec = _ensureR2Decoded();
      return !(dec && dec.transparentPoses);
    }
    function getR2SceneDefs() {
      if (activeRealm !== 'r2') return null;
      const dec = _ensureR2Decoded();
      return dec ? (dec.sceneDefs || null) : null;
    }
    function hasR2Avatars() {
      if (activeRealm !== 'r2') return false;
      const dec = _ensureR2Decoded();
      if (!dec || !dec.avatars || typeof dec.avatars !== 'object') return false;
      return Object.keys(dec.avatars).some(function (code) {
        return dec.avatars[code] && Object.keys(dec.avatars[code]).length > 0;
      });
    }
    function moneyMeta() {
      if (activeRealm !== 'r2') return null;
      const dec = _ensureR2Decoded();
      if (!dec) return null;
      const defVal = Number(dec.defaultR2Money);
      return {
        label: dec.moneyLabel || '',
        unit: dec.moneyUnit || '',
        sub: dec.moneySub || '',
        defaultAmount: Number.isFinite(defVal) ? defVal : null
      };
    }
    function defaultItems() {
      if (activeRealm !== 'r2') return null;
      const dec = _ensureR2Decoded();
      if (!dec || !Array.isArray(dec.defaultItems) || !dec.defaultItems.length) return null;
      return dec.defaultItems.map(function (it) { return Object.assign({}, it); });
    }
    function userRank(fallback) {
      if (activeRealm === 'r2') {
        const dec = _ensureR2Decoded();
        if (dec && dec.userRank) return dec.userRank;
      }
      return fallback || '二阶正规冒险者';
    }

    async function importExternalPack(rawBuffer) {
      const parsed = _decodeOkhpBuffer(rawBuffer);
      if (!parsed.ok) return parsed;
      if (!_applyExternalPackObj(parsed.pack)) return { ok: false, reason: '请导入与此卡配套的图包' };
      const cached = await _idbPut(winRef, packId, rawBuffer instanceof Uint8Array ? rawBuffer.slice() : new Uint8Array(rawBuffer));
      return { ok: true, cached: cached, status: packStatus() };
    }

    async function hydrateCachedPack() {
      if (packMode !== 'lite' || externalLoaded) return false;
      const stored = await _idbGet(winRef, packId);
      if (!stored) return false;
      const parsed = _decodeOkhpBuffer(stored);
      if (!parsed.ok) return false;
      return _applyExternalPackObj(parsed.pack);
    }

    async function clearCachedPack() {
      await _idbDelete(winRef, packId);
      if (packMode === 'lite') {
        data.avatars = bundle.avatars;
        data.looks = {};
        data.poses = {};
        data.outfitPoses = {};
        data.scenes = {};
        data.inlays = {};
        data.tiles = {};
        data.sealedR2 = '';
        r2Cache = null;
        externalLoaded = false;
      }
      return packStatus();
    }

    function packStatus() {
      const hasPoses = Boolean(data.poses && Object.keys(data.poses).length > 0);
      const hasScenes = Boolean(data.scenes && Object.keys(data.scenes).length > 0);
      const hasR2 = Boolean(data.sealedR2 && data.sealedR2.indexOf(R2_PREFIX) === 0);
      return {
        mode: packMode,
        packId: packId,
        loaded: packMode === 'full' || externalLoaded,
        hasPoses: hasPoses,
        hasScenes: hasScenes,
        hasR2: hasR2
      };
    }

    function emoKey(who, raw) {
      if (!raw) return '';
      const table = (data.emoAlias && data.emoAlias[who]) || {};
      const trimmed = String(raw).trim();
      const direct = table[trimmed] || table[trimmed.toLowerCase()];
      if (direct) return direct;
      const fuzzy = fuzzyPairsByCode[who] || [];
      for (let idx = 0; idx < fuzzy.length; idx++) {
        if (trimmed.indexOf(fuzzy[idx][0]) >= 0) return fuzzy[idx][1];
      }
      return '';
    }
    function _r2AvatarSet(who) {
      if (activeRealm !== 'r2') return null;
      const dec = _ensureR2Decoded();
      const map = dec && dec.avatars && dec.avatars[who];
      return (map && typeof map === 'object' && Object.keys(map).length > 0) ? map : null;
    }
    function avatar(who, key) {
      const baseSet = (data.avatars && data.avatars[who]) || {};
      const fallback = byCode[who] ? byCode[who].defaultEmo : '';
      const r2Set = _r2AvatarSet(who);
      if (r2Set) return r2Set[key] || r2Set[fallback] || baseSet[key] || baseSet[fallback] || '';
      return baseSet[key] || baseSet[fallback] || '';
    }
    function emoName(who, key) {
      const aliasMap = (data.emoAlias && data.emoAlias[who]) || {};
      for (const [alias, target] of Object.entries(aliasMap)) {
        if (target === key && /[\u4e00-\u9fa5]/.test(alias)) return alias;
      }
      return '';
    }
    function lookData() {
      return activeRealm === 'r2' ? (_ensureR2Decoded() || {}) : data;
    }
    function variantOf(who, key) {
      if (!key) return null;
      const m = lookData().outfitPoses;
      const set = m && m[who];
      return set && Object.prototype.hasOwnProperty.call(set, key) ? set[key] : null;
    }
    function hasOutfit(who, key) { return !!variantOf(who, key); }
    function listLooks(who) {
      const catalog = lookData().looks;
      const map = (catalog && catalog[who]) || {};
      const rows = Object.keys(map).filter(function (key) { return hasOutfit(who, key); })
        .map(function (key) { return { key: key, name: map[key][0] }; });
      if (hasOutfit(who, 'winter')) rows.unshift({key:'winter', name:'霜叶谷冬装'});
      return rows;
    }
    function outfitDesc(who, outfitKey) {
      const info = lookData();
      const looks = info.looks && info.looks[who];
      if (looks && hasOutfit(who, outfitKey) && looks[outfitKey]) return looks[outfitKey][0];
      return (info.outfitDescs && info.outfitDescs[who] && info.outfitDescs[who][outfitKey]) || '';
    }
    function resolveOutfitKey(who, sceneObj, explicitOutfitText) {
      const text = String(explicitOutfitText || '').trim();
      if (text) {
        if (/^(?:换回|穿回|恢复)?(?:默认|日常|原来[的那套]*)?(?:常服|原装|默认装束)$/.test(text)) return '';
        const map = (lookData().looks || {})[who] || {};
        let best = '', size = 0;
        for (const k of Object.keys(map)) {
          if (!hasOutfit(who, k)) continue;
          if (text.toLowerCase() === k.toLowerCase()) return k;
          for (const word of map[k]) {
            const pos = text.lastIndexOf(word);
            if (pos < 0 || /(?:脱下|脱掉|换下|收起|未穿|没穿|不穿|褪去)(?:了|那件)?$/.test(text.slice(0, pos))) continue;
            if (word.length > size) { best = k; size = word.length; }
          }
        }
        if (best) return best;
      }
      if (activeRealm === 'r2' || !hasOutfit(who, 'winter')) return '';
      if (text) {
        if (/白裙|象牙白连衣裙|象牙白立领|荷叶短披肩|纯白连裤袜|白连裤袜|脱下(?:外衣|大衣|披肩|冬装|围巾)|换回白裙/.test(text)) {
          return '';
        }
        if (/冬装|孔雀蓝|红格围巾|白绒披肩|绒边短披肩|深棕厚连裤袜|白毛边|冬靴|防寒冬裙/.test(text)) {
          return 'winter';
        }
      }
      return (sceneObj && sceneObj.outdoor) ? 'winter' : '';
    }
    function pose(who, poseKey, outfitKey) {
      const chosen = variantOf(who, outfitKey);
      if (chosen && (chosen[poseKey] || chosen.daily)) return chosen[poseKey] || chosen.daily;
      if (activeRealm === 'r2') {
        const dec = _ensureR2Decoded();
        const r2Set = (dec && dec.poses && dec.poses[who]) || {};
        return r2Set[poseKey] || r2Set.daily || '';
      }
      const set = (data.poses && data.poses[who]) || {};
      return set[poseKey] || set.daily || '';
    }
    const R2_POSE_ACTIONS = {
      daily: '神色平稳，正留心听着',
      playful: '神情轻快，带着几分笑意',
      shy: '微微偏过视线，有些不好意思',
      serious: '眉目专注，认真思索着',
      displeased: '微微蹙眉，神色不太痛快',
      downcast: '垂下目光，安静沉默着'
    };
    function poseAction(who, poseKey, outfitKey) {
      if (outfitKey && outfitKey !== 'winter' && hasOutfit(who, outfitKey)) return outfitDesc(who, outfitKey);
      if (activeRealm === 'r2') {
        const dec = _ensureR2Decoded();
        const r2Act = dec && dec.poseActions && dec.poseActions[who];
        if (r2Act && (r2Act[poseKey] || r2Act.daily)) return r2Act[poseKey] || r2Act.daily;
        return R2_POSE_ACTIONS[poseKey] || R2_POSE_ACTIONS.daily;
      }
      if (outfitKey && data.outfitPoseActions && data.outfitPoseActions[who] && data.outfitPoseActions[who][outfitKey]) {
        const variant = data.outfitPoseActions[who][outfitKey];
        if (variant[poseKey] || variant.daily) return variant[poseKey] || variant.daily;
      }
      const set = (data.poseActions && data.poseActions[who]) || {};
      return set[poseKey] || set.daily || '';
    }
    function poseOf(who, key) {
      const table = (data.poseOfEmo && data.poseOfEmo[who]) || {};
      return table[key] || null;
    }
    function info(who) {
      const base = byCode[who] || {
        code: who, name: who, fullName: who, rank: '', figure: '', color: '#f7d8a3', pairScale: 1,
        relation: '同行伙伴', recordTitle: '随身记录', initBond: 60, bondTrack: 'peer',
        outfit: '旅途常服', gear: '', vitalLabel: '当前状态', vitalState: '状态平稳',
        vitalDesc: '气息平稳如常。', initRecords: []
      };
      if (activeRealm === 'r2') {
        const dec = _ensureR2Decoded();
        const ov = dec && dec.charOverrides && dec.charOverrides[who];
        if (ov) return Object.assign({}, base, ov);
      }
      return base;
    }
    function stageLabel(who, bondVal) {
      const val = Number(bondVal);
      const track = (byCode[who] && byCode[who].bondTrack) || 'peer';
      if (!Number.isFinite(val)) return '同行相伴';
      if (track === 'kin') {
        if (val >= 111) return '死生同心';
        if (val > 100) return '越界相守';
        if (val === 100) return '满弦临界';
        if (val >= 85) return '偏爱相依';
        if (val >= 70) return '亲近依赖';
        return '心存芥蒂';
      }
      if (track === 'mentor') {
        if (val >= 90) return activeRealm === 'r2' ? '倾囊相托' : '生死相托';
        if (val >= 60) return activeRealm === 'r2' ? '亦师亦长' : '慈严养母';
        return '严师长辈';
      }
      if (val >= 80) return who === 'c3' ? '情意深笃' : '倾心相许';
      if (val >= 60) return who === 'c3' ? '信赖伙伴' : '熟稔伙伴';
      if (val >= 40) return '投缘同行';
      return '礼貌相待';
    }
    function watchLayer(name) {
      return (data.watch && data.watch[name]) || '';
    }
    function sceneBg(sceneId) {
      if (activeRealm === 'r2') {
        const dec = _ensureR2Decoded();
        if (dec && dec.scenes && dec.scenes[sceneId]) return dec.scenes[sceneId];
        if (dec && dec.scenes && dec.defaultScene && dec.scenes[dec.defaultScene]) return dec.scenes[dec.defaultScene];
        return '';
      }
      const map = data.scenes || {};
      return map[sceneId] || map[data.defaultScene] || '';
    }
    function inlay(inlayId) {
      if (!inlayId) return '';
      if (activeRealm === 'r2') {
        const dec = _ensureR2Decoded();
        if (dec && dec.inlays && dec.inlays[inlayId]) return dec.inlays[inlayId];
      }
      const map = data.inlays || {};
      if (map[inlayId]) return map[inlayId];
      const scenes = data.scenes || {};
      return scenes[inlayId] || '';
    }
    function tile(tileId) {
      if (!tileId) return '';
      if (activeRealm === 'r2') {
        const dec = _ensureR2Decoded();
        if (dec && dec.tiles && dec.tiles[tileId]) return dec.tiles[tileId];
      }
      return (data.tiles && data.tiles[tileId]) || '';
    }
    function decor(name) {
      return (data.decor && data.decor[name]) || '';
    }
    const aliasKeysSorted = Object.keys(aliasToCode)
      .filter(function (k) { return !/^c\d+$/.test(k); })
      .sort(function (a, b) { return b.length - a.length; });
    const SAFE_TITLE_SUFFIX_RE = /^(?![\u4e00-\u9fff]{0,2}[说道问答喊叫喝笑叹骂吼斥劝喃想写语声着了过起下完住])(?![沉冷柔温轻低高急忙缓慢微偷暗强忍挑皱眨眯抿咬勾扬偏歪抬转摇点看听盯望瞧瞥走跑停站坐蹲拿递翻拉推抓握抱把被向朝对跟和与给在从到往来去又也才刚却正还就都])[\u4e00-\u9fff]{1,3}$/;

    function zeroBundle() {
      return data.zero || null;
    }
    function speakerCodeOf(rawName) {
      if (!rawName) return '';
      const key = String(rawName).replace(/^\*+|\*+$/g, '').trim();
      if (!key) return '';
      if (aliasToCode[key]) return aliasToCode[key];
      for (let i = 0; i < aliasKeysSorted.length; i++) {
        const base = aliasKeysSorted[i];
        if (key.length > base.length && key.indexOf(base) === 0) {
          const tail = key.slice(base.length);
          if (SAFE_TITLE_SUFFIX_RE.test(tail)) return aliasToCode[base];
        }
      }
      return '';
    }

    function buildDynamicCss() {
      const rules = [];
      const grainUri = decor('grain');
      const leafUri = decor('leaf');
      const rootVars = [];
      if (grainUri) rootVars.push('--okh-grain:url("' + grainUri + '")');
      if (leafUri) rootVars.push('--okh-leaf:url("' + leafUri + '")');
      if (rootVars.length) rules.push(':root{' + rootVars.join(';') + '}');

      for (const ch of chars) {
        const baseSet = (data.avatars && data.avatars[ch.code]) || {};
        const r2Set = _r2AvatarSet(ch.code);
        const set = r2Set ? Object.assign({}, baseSet, r2Set) : baseSet;
        const baseSel = '.custom-okh-line[data-who="' + ch.code + '"] .custom-okh-ava';
        if (set[ch.defaultEmo]) {
          rules.push(baseSel + '{background-image:url("' + set[ch.defaultEmo] + '")}');
        }
        const aliasesByKey = {};
        const aliasMap = (data.emoAlias && data.emoAlias[ch.code]) || {};
        for (const [alias, targetKey] of Object.entries(aliasMap)) {
          (aliasesByKey[targetKey] = aliasesByKey[targetKey] || []).push(alias);
        }
        for (const [key, uri] of Object.entries(set)) {
          if (key === ch.defaultEmo) continue;
          const list = aliasesByKey[key] || [key];
          const selectors = list.map(function (alias) {
            return '.custom-okh-line[data-who="' + ch.code + '"][data-emo="' + _cssStr(alias) + '"] .custom-okh-ava';
          });
          selectors.push('.custom-okh-line[data-who="' + ch.code + '"][data-emo-key="' + _cssStr(key) + '"] .custom-okh-ava');
          rules.push(selectors.join(',') + '{background-image:url("' + uri + '")}');
        }
      }
      return rules.join('\n');
    }

    return {
      ready: Boolean(bundle),
      codes: chars.map(function (ch) { return ch.code; }),
      defaultScene: data.defaultScene || 's01',
      setActiveRealm: setActiveRealm,
      getActiveRealm: getActiveRealm,
      isFramedMode: isFramedMode,
      getR2SceneDefs: getR2SceneDefs,
      hasR2Avatars: hasR2Avatars,
      moneyMeta: moneyMeta,
      defaultItems: defaultItems,
      userRank: userRank,
      importExternalPack: importExternalPack,
      hydrateCachedPack: hydrateCachedPack,
      clearCachedPack: clearCachedPack,
      packStatus: packStatus,
      emoKey: emoKey,
      emoName: emoName,
      avatar: avatar,
      listLooks: listLooks,
      hasOutfit: hasOutfit,
      outfitDesc: outfitDesc,
      resolveOutfitKey: resolveOutfitKey,
      pose: pose,
      poseAction: poseAction,
      poseOf: poseOf,
      info: info,
      stageLabel: stageLabel,
      watchLayer: watchLayer,
      sceneBg: sceneBg,
      inlay: inlay,
      tile: tile,
      decor: decor,
      zeroBundle: zeroBundle,
      speakerCodeOf: speakerCodeOf,
      buildDynamicCss: buildDynamicCss
    };
  }

  return { createAssetIndex: createAssetIndex };
})();
