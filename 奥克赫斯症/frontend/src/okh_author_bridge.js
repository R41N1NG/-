/**
 * @module      okh_author_bridge
 * @updated     2026-12-25 17:50
 * @status      active
 * @reason      升级作者实机测试卡桥接层：补充只读解包现代密封气泡头像（getR2Avatars）供作者台对照检视，保持正式卡零侵入
 * @deps        OKH.assets, OKH.stage, OKH.watch
 * @provides    { window.__OKH_AUTHOR_BRIDGE__ }
 */
(function () {
  'use strict';

  const VALID_INSPECT_BGS = Object.freeze(['normal', 'dark', 'gray', 'light', 'checker']);
  const R2_PREFIX = 'okh_sp2:';
  const R2_SEED = 0x6f6b6835;
  const B64_ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let hostWin = window;
  try {
    if (window.parent && window.parent !== window && window.parent.document) {
      hostWin = window.parent;
    }
  } catch (err) {
    hostWin = window;
  }

  let currentAssets = null;
  let currentRawBundle = null;
  let cachedR2Avatars = null;
  let cachedR2Source = '';
  let currentStage = null;
  let currentWatch = null;
  let stageOverride = null;
  let inspectBgMode = 'normal';
  let lastRealRender = null;

  function _resolveDoc() {
    return (hostWin && hostWin.document) || (typeof document !== 'undefined' ? document : null);
  }

  function _ensureInspectStyle() {
    const doc = _resolveDoc();
    if (!doc || !doc.head) return null;
    let el = doc.getElementById('okh-author-inspect-style');
    if (!el) {
      el = doc.createElement('style');
      el.id = 'okh-author-inspect-style';
      el.textContent = [
        '#okh-stage[data-okh-inspect-bg="dark"],#okh-stage[data-okh-inspect-bg="gray"],#okh-stage[data-okh-inspect-bg="light"],#okh-stage[data-okh-inspect-bg="checker"]{background-image:none !important;}',
        '#okh-stage[data-okh-inspect-bg="dark"]{background-color:#1c2028 !important;}',
        '#okh-stage[data-okh-inspect-bg="gray"]{background-color:#6c6870 !important;}',
        '#okh-stage[data-okh-inspect-bg="light"]{background-color:#f3f5f8 !important;}',
        '#okh-stage[data-okh-inspect-bg="checker"]{background-color:#9b9fa8 !important;background-image:linear-gradient(45deg,#c9cdd4 25%,transparent 25%),linear-gradient(-45deg,#c9cdd4 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#c9cdd4 75%),linear-gradient(-45deg,transparent 75%,#c9cdd4 75%) !important;background-size:24px 24px !important;background-position:0 0,0 12px,12px -12px,-12px 0 !important;}',
        '#okh-stage[data-okh-inspect-bg="dark"] .okh-back,#okh-stage[data-okh-inspect-bg="dark"] .okh-fire,#okh-stage[data-okh-inspect-bg="dark"] .okh-glaze,#okh-stage[data-okh-inspect-bg="dark"] .okh-flakes,',
        '#okh-stage[data-okh-inspect-bg="gray"] .okh-back,#okh-stage[data-okh-inspect-bg="gray"] .okh-fire,#okh-stage[data-okh-inspect-bg="gray"] .okh-glaze,#okh-stage[data-okh-inspect-bg="gray"] .okh-flakes,',
        '#okh-stage[data-okh-inspect-bg="light"] .okh-back,#okh-stage[data-okh-inspect-bg="light"] .okh-fire,#okh-stage[data-okh-inspect-bg="light"] .okh-glaze,#okh-stage[data-okh-inspect-bg="light"] .okh-flakes,',
        '#okh-stage[data-okh-inspect-bg="checker"] .okh-back,#okh-stage[data-okh-inspect-bg="checker"] .okh-fire,#okh-stage[data-okh-inspect-bg="checker"] .okh-glaze,#okh-stage[data-okh-inspect-bg="checker"] .okh-flakes{display:none !important;}',
        '#okh-stage[data-okh-inspect-bg] .okh-actor::after{opacity:0 !important;}'
      ].join('\n');
      doc.head.appendChild(el);
    }
    return el;
  }

  function _removeInspectStyle() {
    const doc = _resolveDoc();
    if (!doc || typeof doc.getElementById !== 'function') return;
    const el = doc.getElementById('okh-author-inspect-style');
    if (el && typeof el.remove === 'function') el.remove();
  }

  function _applyInspectAttr() {
    if (!currentStage || !currentStage.root) return;
    const rootEl = currentStage.root;
    if (inspectBgMode === 'normal') {
      if (typeof rootEl.removeAttribute === 'function') rootEl.removeAttribute('data-okh-inspect-bg');
      else if (rootEl.dataset) delete rootEl.dataset.okhInspectBg;
    } else {
      _ensureInspectStyle();
      if (typeof rootEl.setAttribute === 'function') rootEl.setAttribute('data-okh-inspect-bg', inspectBgMode);
      else if (rootEl.dataset) rootEl.dataset.okhInspectBg = inspectBgMode;
    }
  }

  function _buildRenderArgs(ov) {
    const slots = Array.isArray(ov.slots) ? ov.slots.filter(Boolean).slice(0, 2) : [];
    const active = ov.active && slots.indexOf(ov.active) >= 0 ? ov.active : (slots[0] || '');
    const poses = {};
    const outfits = {};
    for (let i = 0; i < slots.length; i++) {
      const code = slots[i];
      poses[code] = (ov.poses && ov.poses[code]) || 'daily';
      if (ov.outfits && ov.outfits[code]) outfits[code] = ov.outfits[code];
    }
    return {
      shot: { slots: slots, active: active, poses: poses, emos: {} },
      nav: (lastRealRender && lastRealRender.nav) ? lastRealRender.nav : { hasPrev: false, hasNext: false },
      outfits: outfits
    };
  }

  function _wrapAssets() {
    if (!OKH.assets || typeof OKH.assets.createAssetIndex !== 'function') return;
    const origCreateAssets = OKH.assets.createAssetIndex;
    OKH.assets.createAssetIndex = function (bundle, winRef) {
      currentRawBundle = bundle || null;
      currentAssets = origCreateAssets.apply(this, arguments);
      return currentAssets;
    };
  }

  function _wrapStage() {
    if (!OKH.stage || typeof OKH.stage.createStage !== 'function') return;
    const origCreateStage = OKH.stage.createStage;
    OKH.stage.createStage = function (doc, assets, hooks) {
      const stage = origCreateStage.call(this, doc, assets, hooks);
      currentStage = stage;
      const origRender = stage.render;
      const origDestroy = stage.destroy;
      stage.render = function (shot, nav, outfits) {
        lastRealRender = {
          shot: shot || { slots: [], active: '', poses: {}, emos: {} },
          nav: nav || { hasPrev: false, hasNext: false },
          outfits: outfits ? Object.assign({}, outfits) : {}
        };
        if (stageOverride) {
          const ovArgs = _buildRenderArgs(stageOverride);
          return origRender.call(this, ovArgs.shot, ovArgs.nav, ovArgs.outfits);
        }
        return origRender.apply(this, arguments);
      };
      stage._authorOrigRender = origRender;
      stage.destroy = function () {
        stageOverride = null;
        inspectBgMode = 'normal';
        lastRealRender = null;
        _removeInspectStyle();
        if (currentStage === stage) currentStage = null;
        return origDestroy.apply(this, arguments);
      };
      _applyInspectAttr();
      return stage;
    };
  }

  function _wrapWatch() {
    if (!OKH.watch || typeof OKH.watch.createWatch !== 'function') return;
    const origCreateWatch = OKH.watch.createWatch;
    OKH.watch.createWatch = function () {
      const watch = origCreateWatch.apply(this, arguments);
      currentWatch = watch;
      const origDestroy = watch.destroy;
      watch.destroy = function () {
        if (currentWatch === watch) currentWatch = null;
        return origDestroy.apply(this, arguments);
      };
      return watch;
    };
  }

  function setStageOverride(ov) {
    if (!ov || typeof ov !== 'object' || !Array.isArray(ov.slots) || !ov.slots.length) {
      return clearStageOverride();
    }
    stageOverride = {
      slots: ov.slots.filter(Boolean).slice(0, 2),
      active: ov.active || ov.slots[0] || '',
      poses: ov.poses ? Object.assign({}, ov.poses) : {},
      outfits: ov.outfits ? Object.assign({}, ov.outfits) : {}
    };
    if (currentStage && typeof currentStage._authorOrigRender === 'function') {
      const args = _buildRenderArgs(stageOverride);
      currentStage._authorOrigRender(args.shot, args.nav, args.outfits);
    }
    return getStageOverride();
  }

  function clearStageOverride() {
    stageOverride = null;
    if (currentStage && typeof currentStage._authorOrigRender === 'function' && lastRealRender) {
      currentStage._authorOrigRender(lastRealRender.shot, lastRealRender.nav, lastRealRender.outfits);
    }
    if (hostWin && hostWin.__OKH_UI__ && typeof hostWin.__OKH_UI__.refresh === 'function') {
      hostWin.__OKH_UI__.refresh();
    }
    return null;
  }

  function getStageOverride() {
    return stageOverride ? JSON.parse(JSON.stringify(stageOverride)) : null;
  }

  function setInspectBg(mode) {
    const target = VALID_INSPECT_BGS.indexOf(mode) >= 0 ? mode : 'normal';
    inspectBgMode = target;
    _applyInspectAttr();
    return inspectBgMode;
  }

  function openPocket() {
    if (currentWatch && typeof currentWatch.openPocket === 'function') {
      currentWatch.openPocket();
      return true;
    }
    return false;
  }

  function _decodeR2Avatars(sealedStr) {
    if (typeof sealedStr !== 'string' || sealedStr.indexOf(R2_PREFIX) !== 0) return null;
    if (cachedR2Source === sealedStr) return cachedR2Avatars;
    try {
      const clean = sealedStr.slice(R2_PREFIX.length).replace(/[^A-Za-z0-9+/=]/g, '');
      const raw = [];
      for (let i = 0; i < clean.length; i += 4) {
        const c0 = B64_ABC.indexOf(clean[i]), c1 = B64_ABC.indexOf(clean[i + 1]);
        const c2 = clean[i + 2] === '=' ? -1 : B64_ABC.indexOf(clean[i + 2]);
        const c3 = clean[i + 3] === '=' ? -1 : B64_ABC.indexOf(clean[i + 3]);
        if (c0 < 0 || c1 < 0) break;
        const tri = (c0 << 18) | (c1 << 12) | ((c2 > 0 ? c2 : 0) << 6) | (c3 > 0 ? c3 : 0);
        raw.push((tri >>> 16) & 0xff);
        if (c2 >= 0) raw.push((tri >>> 8) & 0xff);
        if (c3 >= 0) raw.push(tri & 0xff);
      }
      const out = new Uint8Array(raw.length);
      let s = R2_SEED >>> 0;
      for (let j = 0; j < raw.length; j++) {
        s ^= (s << 13) >>> 0; s ^= (s >>> 17) >>> 0; s ^= (s << 5) >>> 0; s >>>= 0;
        out[j] = raw[j] ^ (s & 0xff);
      }
      const txt = typeof TextDecoder !== 'undefined'
        ? new TextDecoder('utf-8').decode(out)
        : String.fromCharCode.apply(null, Array.from(out));
      const parsed = JSON.parse(txt);
      cachedR2Source = sealedStr;
      cachedR2Avatars = (parsed && parsed.avatars && typeof parsed.avatars === 'object') ? parsed.avatars : null;
      return cachedR2Avatars;
    } catch (err) {
      return null;
    }
  }

  function getR2Avatars() {
    return currentRawBundle ? _decodeR2Avatars(currentRawBundle.sealedR2) : null;
  }

  function cleanup() {
    clearStageOverride();
    inspectBgMode = 'normal';
    _applyInspectAttr();
    _removeInspectStyle();
  }

  _wrapAssets();
  _wrapStage();
  _wrapWatch();

  hostWin.__OKH_AUTHOR_BRIDGE__ = {
    setStageOverride: setStageOverride,
    clearStageOverride: clearStageOverride,
    getStageOverride: getStageOverride,
    setInspectBg: setInspectBg,
    getInspectBg: function () { return inspectBgMode; },
    openPocket: openPocket,
    getAssets: function () { return currentAssets; },
    getRawBundle: function () { return currentRawBundle; },
    getR2Avatars: getR2Avatars,
    getStageRoot: function () { return currentStage ? currentStage.root : null; },
    cleanup: cleanup
  };
})();
