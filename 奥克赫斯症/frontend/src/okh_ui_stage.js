/**
 * @module      okh_ui_stage
 * @updated     2026-12-25 13:26
 * @status      active
 * @reason      接入 v0.5 柔和画框肖像模式（data-framed）与无图/断图安全降级占位（onerror 零破图零报错不阻断正文阅读）
 * @deps        OKH.scene
 * @provides    { createStage, ICONS }
 */
OKH.stage = (function () {
  'use strict';

  const ICONS = {
    prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg>',
    fold: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M1.7 12s3.9-7 10.3-7 10.3 7 10.3 7-4 7-10.3 7S1.7 12 1.7 12Z"/><circle cx="12" cy="12" r="3.2"/></svg>',
    eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M1.7 12s3.9-7 10.3-7 10.3 7 10.3 7-4 7-10.3 7S1.7 12 1.7 12Z"/><circle cx="12" cy="12" r="3.2"/><path d="M4 20 20 4"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M6 18 18 6"/></svg>',
    watch: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="14" r="8"/><path d="M12 9v5l3 2M10 2h4M12 2v4"/></svg>',
    pair: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="7" r="3.4"/><path d="M2.5 20v-1.8a6.5 5.5 0 0 1 13 0V20"/><circle cx="16.5" cy="7.5" r="2.8"/><path d="M16.5 13.5c3 0 5 1.8 5 5V20"/></svg>',
    hero: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2q5 4 9 4v6q-1 7-9 10-8-3-9-10V6q4 0 9-4Z"/><path d="m12 6.5 1.3 4.1 3.4 1.3-3.4 1.1L12 16.8l-1.3-3.8-3.4-1.1 3.4-1.3Z"/></svg>',
    bag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 11V9a7 6 0 0 1 14 0v10q0 2-2 2H7q-2 0-2-2ZM9 4V2h6v2M8 21v-7h8v7M8 16h8"/><path d="M10 9h4"/></svg>',
    album: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="m3 16 5-5 6 6m-2-2 3-3 6 6"/><circle cx="15.5" cy="8.5" r="1.5"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12v18l-6-4.6L6 21z"/></svg>',
    land: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2 19l7-12 5 8 3-5 5 9H2Z"/><circle cx="18" cy="5" r="2"/></svg>',
    exit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m12 2 2.2 6.3L20.5 10.5l-6.3 2.2L12 19l-2.2-6.3L3.5 10.5l6.3-2.2Z"/><path d="M19 16v4M17 18h4"/></svg>',
    theater: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></svg>'
  };

  function _el(doc, parent, tag, cls, text) {
    const node = doc.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    if (parent) parent.appendChild(node);
    return node;
  }

  /**
   * 创建整屏环境底层、过场幕布与左侧/顶栏立绘舞台
   * @param {Document} doc    宿主父页面文档
   * @param {Object} assets   OKH.assets 资源索引
   * @param {Object} hooks    { onPrev, onNext, onFold, onCharm, onPlaceClick }
   */
  function createStage(doc, assets, hooks) {
    const backdrop = _el(doc, null, 'div');
    backdrop.id = 'okh-backdrop';
    backdrop.setAttribute('aria-hidden', 'true');
    _el(doc, backdrop, 'div', 'okh-backdrop-pic');
    _el(doc, backdrop, 'div', 'okh-backdrop-grain');

    const cutVeil = _el(doc, null, 'div');
    cutVeil.id = 'okh-cut';
    cutVeil.setAttribute('aria-hidden', 'true');

    const root = _el(doc, null, 'section');
    root.id = 'okh-stage';
    root.setAttribute('aria-label', '立绘舞台');

    _el(doc, root, 'div', 'okh-back');
    _el(doc, root, 'div', 'okh-fire');
    _el(doc, root, 'div', 'okh-glaze');
    const flakesBox = _el(doc, root, 'div', 'okh-flakes');
    const actorsBox = _el(doc, root, 'div', 'okh-actors');
    const actors = {};

    const subtitle = _el(doc, root, 'div', 'okh-subtitle');
    const subSmall = _el(doc, subtitle, 'small');
    const subBold = _el(doc, subtitle, 'b');

    /* 舞台顶栏：怀表挂件 + 当前地点时段 + 净空看景 + 收起舞台 */
    const sky = _el(doc, root, 'div', 'okh-sky');
    const charmBtn = _el(doc, sky, 'button', 'okh-brooch');
    charmBtn.type = 'button';
    charmBtn.title = '展开或查看怀表';
    charmBtn.setAttribute('aria-label', '展开或查看怀表');
    const charmUrl = assets.watchLayer('charm');
    if (charmUrl) {
      const charmImg = _el(doc, charmBtn, 'img');
      charmImg.alt = '';
      charmImg.src = charmUrl;
    }
    charmBtn.onclick = function () { if (hooks.onCharm) hooks.onCharm(); };

    const placeBtn = _el(doc, sky, 'button', 'okh-place');
    placeBtn.type = 'button';
    placeBtn.title = '切换舞台背景或界面设置';
    const placeName = _el(doc, placeBtn, 'strong');
    const placeSub = _el(doc, placeBtn, 'small');
    placeBtn.onclick = function () { if (hooks.onPlaceClick) hooks.onPlaceClick(); };

    const tools = _el(doc, sky, 'div', 'okh-tools');
    const eyeBtn = _el(doc, tools, 'button', 'okh-pill-btn');
    eyeBtn.type = 'button';
    eyeBtn.title = '隐藏或显示立绘以欣赏背景原画';
    eyeBtn.setAttribute('aria-label', '隐藏或显示立绘');
    eyeBtn.innerHTML = ICONS.eye + '<span>看景</span>';
    eyeBtn.onclick = function () {
      const empty = root.classList.toggle('okh-empty');
      eyeBtn.setAttribute('aria-pressed', String(empty));
    };

    const foldBtn = _el(doc, tools, 'button', 'okh-pill-btn');
    foldBtn.type = 'button';
    foldBtn.title = '收起立绘舞台（可在左侧原位重新展开）';
    foldBtn.setAttribute('aria-label', '收起立绘舞台');
    foldBtn.innerHTML = ICONS.prev + '<span>收起</span>';
    foldBtn.onclick = function () { if (hooks.onFold) hooks.onFold(); };

    const mobileExitBtn = _el(doc, tools, 'button', 'okh-pill-btn okh-mobile-exit');
    mobileExitBtn.type = 'button';
    mobileExitBtn.title = '退出剧场，回到酒馆原版界面';
    mobileExitBtn.setAttribute('aria-label', '退出剧场');
    mobileExitBtn.innerHTML = ICONS.exit + '<span>原版</span>';
    mobileExitBtn.onclick = function () { if (hooks.onExitTheater) hooks.onExitTheater(); };

    /* 舞台底栏：位阶 + 说话人彩名 + 前后对白定位 */
    const plate = _el(doc, root, 'div', 'okh-plate');
    const metaEl = _el(doc, plate, 'div', 'okh-meta');
    const whoRow = _el(doc, plate, 'div', 'okh-who');
    const prevBtn = _el(doc, whoRow, 'button', 'okh-arrow');
    prevBtn.type = 'button';
    prevBtn.innerHTML = ICONS.prev;
    prevBtn.title = '上一句对白';
    prevBtn.setAttribute('aria-label', '上一句对白');
    prevBtn.onclick = function () { if (hooks.onPrev) hooks.onPrev(); };
    const nameEl = _el(doc, whoRow, 'b');
    const nextBtn = _el(doc, whoRow, 'button', 'okh-arrow');
    nextBtn.type = 'button';
    nextBtn.innerHTML = ICONS.next;
    nextBtn.title = '下一句对白';
    nextBtn.setAttribute('aria-label', '下一句对白');
    nextBtn.onclick = function () { if (hooks.onNext) hooks.onNext(); };

    let currentSnowKey = '';

    function _setRootVar(name, val) {
      doc.documentElement.style.setProperty(name, val);
    }

    function _rebuildSnow(enabled) {
      const nextKey = enabled ? 'snow46' : 'none';
      if (nextKey === currentSnowKey) return;
      currentSnowKey = nextKey;
      flakesBox.replaceChildren();
      if (!enabled) return;
      // 46 片三层视差雪：26 远（1px 慢）、15 中（2px）、5 近（3~4px 微虚化快），室内场景不生成
      for (let idx = 0; idx < 46; idx++) {
        const flake = _el(doc, flakesBox, 'i');
        const tier = idx < 26 ? 0 : idx < 41 ? 1 : 2;
        const size = [1, 2, 3 + (idx % 2)][tier];
        const duration = [18, 12, 7][tier] + (idx % 4) * 0.72;
        const opacity = [0.35, 0.6, 0.64][tier];
        const delay = -(duration * ((idx * 17) % 47) / 47);
        flake.style.cssText =
          'left:' + (((idx * 47) % 108) - 7) + '%;width:' + size + 'px;height:' + size + 'px;opacity:' + opacity +
          ';animation-duration:' + duration.toFixed(2) + 's;animation-delay:' + delay.toFixed(2) +
          's;filter:blur(' + (tier === 2 ? 1 : 0) + 'px)';
      }
    }

    function _ensureActor(who) {
      if (actors[who]) return actors[who];
      const box = _el(doc, actorsBox, 'div', 'okh-actor');
      box.dataset.who = who;
      const fb = _el(doc, box, 'div', 'okh-actor-fallback');
      fb.hidden = true;
      const fbAva = _el(doc, fb, 'span', 'okh-fb-ava');
      const fbName = _el(doc, fb, 'b', 'okh-fb-name');
      const fbSub = _el(doc, fb, 'small', 'okh-fb-sub');
      actors[who] = { box: box, imgs: {}, pose: '', fallback: { wrap: fb, ava: fbAva, name: fbName, sub: fbSub } };
      return actors[who];
    }

    function _showFallback(actor, who, poseKey, outfitKey) {
      const info = assets.info(who);
      actor.box.classList.add('is-fallback');
      actor.box.dataset.pose = poseKey;
      actor.box.dataset.outfit = outfitKey || 'default';
      actor.box.style.removeProperty('--okh-src');
      for (const key in actor.imgs) actor.imgs[key].classList.remove('on');
      const avaUrl = assets.avatar(who, '');
      actor.fallback.ava.style.backgroundImage = avaUrl ? ('url("' + avaUrl + '")') : 'none';
      actor.fallback.ava.textContent = avaUrl ? '' : (info.name ? info.name.slice(0, 1) : '?');
      actor.fallback.name.textContent = info.name || who;
      actor.fallback.sub.textContent = assets.poseAction(who, poseKey, outfitKey) || info.rank || '当前在场';
      actor.fallback.wrap.hidden = false;
    }

    function _setPose(actor, who, poseKey, outfitKey) {
      const normOutfit = outfitKey || '';
      const framed = Boolean(assets.isFramedMode && assets.isFramedMode());
      const realmTag = assets.getActiveRealm ? assets.getActiveRealm() : 'r1';
      actor.box.dataset.framed = framed ? '1' : '0';
      const url = assets.pose(who, poseKey, normOutfit);
      if (!url) {
        actor.pose = '';
        _showFallback(actor, who, poseKey, normOutfit);
        return;
      }
      const single = normOutfit && normOutfit !== 'winter';
      const cacheKey = realmTag + ':' + (single ? normOutfit : (normOutfit ? (normOutfit + ':' + poseKey) : poseKey));
      actor.box.dataset.pose = poseKey;
      if (actor.pose !== cacheKey || actor.box.classList.contains('is-fallback')) {
        // Keep only the current special outfit in the decoded image cache.
        for (const old of Object.keys(actor.imgs)) {
          if (old !== cacheKey && (old.indexOf(realmTag + ':') !== 0 || /^r[12]:[WM][0-9]/.test(old))) {
            actor.imgs[old].onerror = null;
            actor.imgs[old].remove();
            delete actor.imgs[old];
          }
        }
        let img = actor.imgs[cacheKey];
        if (!img) {
          img = _el(doc, actor.box, 'img');
          img.alt = '';
          img.decoding = 'async';
          img.onerror = function () {
            img.dataset.broken = '1';
            _showFallback(actor, who, poseKey, normOutfit);
          };
          img.src = url;
          actor.imgs[cacheKey] = img;
        }
        if (img.dataset.broken === '1') {
          _showFallback(actor, who, poseKey, normOutfit);
          return;
        }
        actor.box.classList.remove('is-fallback');
        actor.fallback.wrap.hidden = true;
        for (const key in actor.imgs) {
          actor.imgs[key].classList.toggle('on', key === cacheKey);
        }
        actor.pose = cacheKey;
        actor.box.dataset.pose = poseKey;
        actor.box.dataset.outfit = normOutfit || 'default';
        if (framed) actor.box.style.removeProperty('--okh-src');
        else actor.box.style.setProperty('--okh-src', 'url("' + url + '")');
      }
    }

    /**
     * 切换舞台场景、整屏底色渗透、火光闪烁与落雪层
     * @param {Object} sceneObj        OKH.scene 场景定义
     * @param {string} clockText       已确认故事时刻（无明确钟点时为空串）
     * @param {boolean} withTransition 是否播放 1s 过场与 4.7s 地点字幕
     */
    function applyScene(sceneObj, clockText, withTransition, weatherShort) {
      if (!sceneObj) return;
      const bgUrl = assets.sceneBg(sceneObj.id);
      _setRootVar('--okh-pic', bgUrl ? 'url("' + bgUrl + '")' : 'none');
      _setRootVar('--okh-focus', sceneObj.focus + '%');
      _setRootVar('--okh-tint', sceneObj.tint);
      _setRootVar('--okh-rim', sceneObj.rim || 'none');
      _setRootVar('--okh-rim-a', String(sceneObj.rimA || 0));
      _setRootVar('--okh-glow', OKH.scene.glowDataUri(sceneObj.glow));
      _setRootVar('--okh-paper-tint', sceneObj.night ? 'rgba(14,24,40,.84)' : 'rgba(24,40,62,.78)');
      _setRootVar('--okh-dock-tint', sceneObj.night ? 'rgba(12,21,36,.88)' : 'rgba(20,36,58,.82)');

      if (doc.body) doc.body.classList.toggle('okh-day', !sceneObj.night);
      root.classList.toggle('okh-flick', Boolean(sceneObj.glow));
      _rebuildSnow(Boolean(sceneObj.outdoor && sceneObj.snow));

      placeName.textContent = sceneObj.place;
      const wTag = weatherShort || sceneObj.period;
      placeSub.textContent = clockText ? (clockText + ' · ' + wTag) : sceneObj.label;

      if (withTransition) {
        cutVeil.classList.remove('shift');
        void cutVeil.offsetWidth;
        cutVeil.classList.add('shift');

        subSmall.textContent = sceneObj.period;
        subBold.textContent = sceneObj.place;
        subtitle.classList.remove('appear');
        void subtitle.offsetWidth;
        subtitle.classList.add('appear');
      }
    }

    /**
     * 按当前对白镜头刷新舞台出镜人物与底栏姓名
     * @param {Object} shot     { slots, active, poses }
     * @param {Object} nav      { hasPrev, hasNext }
     * @param {Object} [outfits] 各角色当前换装键映射，如 { c1: 'winter' }
     */
    function render(shot, nav, outfits) {
      const slots = shot && shot.slots ? shot.slots.filter(Boolean) : [];
      const isPair = slots.length === 2;
      actorsBox.classList.toggle('duo', isPair);
      for (const who of slots) _ensureActor(who);

      for (const who in actors) {
        const actor = actors[who];
        const pos = slots.indexOf(who);
        if (pos < 0) {
          actor.box.classList.remove('show', 'speak', 'listen');
          continue;
        }
        actor.box.dataset.slot = isPair ? (pos === 0 ? 'left' : 'right') : 'center';
        const outfitKey = (outfits && outfits[who]) || '';
        _setPose(actor, who, (shot.poses && shot.poses[who]) || 'daily', outfitKey);
        actor.box.classList.add('show');
        actor.box.classList.toggle('speak', who === shot.active);
        actor.box.classList.toggle('listen', isPair && who !== shot.active);
      }

      const activeCode = (slots.length && shot) ? shot.active : '';
      const info = assets.info(activeCode);
      plate.hidden = slots.length === 0;
      nameEl.textContent = activeCode ? info.name : '';
      root.style.setProperty('--okh-speaker', info.color || '#fff9eb');
      metaEl.textContent = activeCode ? info.rank : '';
      prevBtn.disabled = !(nav && nav.hasPrev);
      nextBtn.disabled = !(nav && nav.hasNext);
    }

    function resetView() {
      root.classList.remove('okh-empty');
      eyeBtn.setAttribute('aria-pressed', 'false');
    }

    function simulateBrokenImage(who) {
      const actor = actors[who];
      if (!actor) return false;
      const activeImg = actor.box.querySelector('img.on');
      if (activeImg && typeof activeImg.onerror === 'function') {
        activeImg.onerror();
        return true;
      }
      _showFallback(actor, who, actor.box.dataset.pose || 'daily', actor.box.dataset.outfit || '');
      return true;
    }

    function destroy() {
      backdrop.remove();
      cutVeil.remove();
      root.remove();
      const vars = [
        '--okh-pic', '--okh-focus', '--okh-tint',
        '--okh-rim', '--okh-rim-a', '--okh-glow', '--okh-paper-tint', '--okh-dock-tint', '--okh-tile'
      ];
      for (const name of vars) doc.documentElement.style.removeProperty(name);
    }

    return {
      backdrop: backdrop,
      cutVeil: cutVeil,
      root: root,
      applyScene: applyScene,
      render: render,
      resetView: resetView,
      simulateBrokenImage: simulateBrokenImage,
      destroy: destroy
    };
  }

  return { createStage: createStage, ICONS: ICONS };
})();
