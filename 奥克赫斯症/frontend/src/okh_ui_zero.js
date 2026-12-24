/**
 * @module      okh_ui_zero
 * @updated     2026-12-24 19:16
 * @status      active
 * @reason      加固零楼子页窄屏返回按钮显隐、费用确认弹窗关闭清理与悬浮入场徽章避让酒馆顶栏拖拽下限，并移除头注释中的尖括号标签字面量
 * @deps        OKH.stage
 * @provides    { createZero }
 */
OKH.zero = (function () {
  'use strict';

  // 6 = 区分点击与拖拽的最小像素位移阈值，防手指轻触时抖动误判为拖拽
  const DRAG_THRESHOLD_PX = 6;
  // 12 = 悬浮按钮距视口四边的安全留白，防止拖出可视边界无法找回
  const VIEWPORT_MARGIN_PX = 12;

  function _el(doc, parent, tag, cls, text) {
    const node = doc.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    if (parent) parent.appendChild(node);
    return node;
  }

  function _clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function _replaceAllLiteral(source, needle, replacement) {
    return String(source || '').split(needle).join(replacement);
  }

  /**
   * 组装零楼隔离 iframe 的完整 HTML 文档（复用既有怀表挂件与妮丝气泡头像，保留 SIL OFL 1.1 字体授权声明）
   */
  function _buildZeroSrcdoc(assets, initPayload) {
    const zero = assets.zeroBundle();
    if (!zero || !zero.html) return '';

    const pairs = [
      ['art/cover.webp', zero.cover || ''],
      ['art/title.woff2', zero.titleFont || ''],
      ['art/book.woff', zero.bookFont || ''],
      ['art/watch.png', assets.watchLayer('charm') || ''],
      ['art/1smile.webp', assets.avatar('c1', 'smile') || ''],
      ['art/1neutral.webp', assets.avatar('c1', 'neutral') || ''],
      ['art/1teasing.webp', assets.avatar('c1', 'teasing') || '']
    ];

    let html = zero.html;
    let css = zero.css || '';
    let js = zero.js || '';
    for (let idx = 0; idx < pairs.length; idx++) {
      const from = pairs[idx][0];
      const to = pairs[idx][1];
      html = _replaceAllLiteral(html, from, to);
      css = _replaceAllLiteral(css, from, to);
      js = _replaceAllLiteral(js, from, to);
    }

    // 为已启程会话重开序幕页时补充右上角「返回剧场」胶囊样式（仅在标题首页显示，进入自设/指南子页时自动隐藏防窄屏顶栏重叠）
    const extraCss = '\n#hostReturn{position:absolute;z-index:5;top:calc(var(--edge) + 18px);right:calc(var(--edge) + 72px);' +
      'height:42px;padding:0 16px;border-radius:21px;background:#07162cd9;border:1px solid #ffe5af9e;' +
      'color:#ffecc6;font-size:14px;letter-spacing:.08em;backdrop-filter:blur(5px)}' +
      '#zero:not([data-page=home]) #hostReturn{display:none}' +
      '@media(max-width:720px){#hostReturn{top:calc(var(--edge) + 16px);right:calc(var(--edge) + 60px);height:36px;padding:0 12px;font-size:13px}}';

    const payloadJson = JSON.stringify(initPayload).replace(/<\//g, '<\\/');
    const openingJson = JSON.stringify(zero.opening || '').replace(/<\//g, '<\\/');

    // 前置桥接：在 zero.js 执行前以会话隔离内存表接管 frostleaf.zero.demo.v1.* 存储前缀，杜绝跨角色/跨聊天串档
    const preBootstrap = [
      '(function(){',
      '  var cfg = ' + payloadJson + ';',
      '  window.__OKH_ZERO_CFG__ = cfg;',
      '  window.frostleafOpening = ' + openingJson + ';',
      '  var prefix = "frostleaf.zero.demo.v1.";',
      '  var mem = {',
      '    profile: JSON.stringify({ name: cfg.name || "", about: cfg.about || "" }),',
      '    earlyNotes: JSON.stringify(Boolean(cfg.earlyNotes)),',
      '    slots: "[]"',
      '  };',
      '  function notifyHost(shortKey, rawVal) {',
      '    try {',
      '      var bridge = window.parent && window.parent.__OKH_ZERO_HOST__;',
      '      if (!bridge || bridge.token !== cfg.token) return;',
      '      if (shortKey === "profile") bridge.onSaveProfile(JSON.parse(rawVal));',
      '      else if (shortKey === "earlyNotes") bridge.onSaveEarly(Boolean(JSON.parse(rawVal)));',
      '    } catch (e) {}',
      '  }',
      '  try {',
      '    var proto = window.Storage && window.Storage.prototype;',
      '    if (proto) {',
      '      var origGet = proto.getItem, origSet = proto.setItem, origRem = proto.removeItem;',
      '      proto.getItem = function(k){',
      '        if (typeof k === "string" && k.indexOf(prefix) === 0) {',
      '          var sk = k.slice(prefix.length);',
      '          return Object.prototype.hasOwnProperty.call(mem, sk) ? mem[sk] : null;',
      '        }',
      '        return origGet.call(this, k);',
      '      };',
      '      proto.setItem = function(k, v){',
      '        if (typeof k === "string" && k.indexOf(prefix) === 0) {',
      '          var sk = k.slice(prefix.length);',
      '          mem[sk] = String(v);',
      '          notifyHost(sk, mem[sk]);',
      '          return;',
      '        }',
      '        return origSet.call(this, k, v);',
      '      };',
      '      proto.removeItem = function(k){',
      '        if (typeof k === "string" && k.indexOf(prefix) === 0) { delete mem[k.slice(prefix.length)]; return; }',
      '        return origRem.call(this, k);',
      '      };',
      '    }',
      '  } catch (e) {}',
      '})();'
    ].join('\n');

    // 后置桥接：注册 frostleaf:begin / frostleaf:restore 同步接管事件、动态称呼占位提示与 D70 额外请求确认说明
    const postBootstrap = [
      '(function(){',
      '  var cfg = window.__OKH_ZERO_CFG__ || {};',
      '  var root = document.getElementById("zero");',
      '  if (!root) return;',
      '  function hostCall(method, arg) {',
      '    try {',
      '      var bridge = window.parent && window.parent.__OKH_ZERO_HOST__;',
      '      if (bridge && bridge.token === cfg.token && typeof bridge[method] === "function") {',
      '        bridge[method](arg);',
      '      }',
      '    } catch (e) {}',
      '  }',
      '  var nameInput = document.getElementById("name");',
      '  if (nameInput && cfg.hostUserName) {',
      '    nameInput.placeholder = "留空沿用酒馆称呼（当前：" + cfg.hostUserName + "）";',
      '  }',
      '  var modeEl = document.getElementById("mode");',
      '  if (modeEl) {',
      '    modeEl.textContent = "本局自设与偏好仅随当前聊天存档保存，不会改动酒馆全局个人资料。当前常规对话不产生额外模型调用；后续版本启用私人记录提前补写时可能产生额外请求与费用，可随时在此关闭。";',
      '  }',
      '  var allowBox = document.getElementById("allow");',
      '  var feeAck = Boolean(cfg.earlyNotes);',
      '  if (allowBox) {',
      '    allowBox.addEventListener("change", function() {',
      '      if (!allowBox.checked || feeAck) return;',
      '      var dlg = document.getElementById("detail");',
      '      if (!dlg || typeof dlg.showModal !== "function") { feeAck = true; return; }',
      '      allowBox.checked = false;',
      '      try { localStorage.setItem("frostleaf.zero.demo.v1.earlyNotes", "false"); } catch (e) { hostCall("onSaveEarly", false); }',
      '      dlg.querySelector("h3").textContent = "私人记录提前补写说明";',
      '      var p = dlg.querySelector("p");',
      '      p.textContent = "开启后，后续版本在接近翻阅日记或手账时可提前在后台生成记录内容以减少等待，这会产生普通对话之外的模型请求与 API 费用。关闭时仍可在主动翻阅缺页时按需补写。是否确认开启？";',
      '      var row = dlg.querySelector(".host-confirm-row");',
      '      if (row) row.remove();',
      '      row = document.createElement("div");',
      '      row.className = "row host-confirm-row";',
      '      var cancelBtn = document.createElement("button");',
      '      cancelBtn.type = "button"; cancelBtn.className = "plain"; cancelBtn.textContent = "暂不开启";',
      '      var okBtn = document.createElement("button");',
      '      okBtn.type = "button"; okBtn.className = "main gold"; okBtn.innerHTML = "<span>确认开启</span>";',
      '      var cleanupRow = function(){ if (row && row.parentNode) row.remove(); };',
      '      var dismissBtn = document.getElementById("dismiss");',
      '      if (dismissBtn) dismissBtn.addEventListener("click", cleanupRow, { once: true });',
      '      dlg.addEventListener("cancel", cleanupRow, { once: true });',
      '      dlg.addEventListener("close", cleanupRow, { once: true });',
      '      cancelBtn.onclick = function(){ cleanupRow(); dlg.close(); };',
      '      okBtn.onclick = function(){ feeAck = true; allowBox.checked = true; try { localStorage.setItem("frostleaf.zero.demo.v1.earlyNotes", "true"); } catch (e) { hostCall("onSaveEarly", true); } cleanupRow(); dlg.close(); };',
      '      row.append(cancelBtn, okBtn);',
      '      dlg.append(row);',
      '      dlg.showModal();',
      '    });',
      '  }',
      '  root.addEventListener("frostleaf:begin", function(ev) {',
      '    ev.preventDefault();',
      '    hostCall("onBegin", ev.detail || {});',
      '  });',
      '  root.addEventListener("frostleaf:restore", function(ev) {',
      '    ev.preventDefault();',
      '    hostCall("onRestore", ev.detail || {});',
      '  });',
      '  if (cfg.alreadyBegun) {',
      '    var retBtn = document.createElement("button");',
      '    retBtn.type = "button"; retBtn.id = "hostReturn"; retBtn.textContent = "返回剧场";',
      '    retBtn.onclick = function(){ hostCall("onClose"); };',
      '    root.appendChild(retBtn);',
      '    document.addEventListener("keydown", function(ev) {',
      '      var dlg = document.getElementById("detail");',
      '      if (ev.key === "Escape" && (!dlg || !dlg.open) && root.dataset.page === "home") {',
      '        hostCall("onClose");',
      '      }',
      '    });',
      '  }',
      '  if (cfg.initialPage && cfg.initialPage !== "home") {',
      '    var targetBtn = root.querySelector(\'[data-go="\' + cfg.initialPage + \'"]\');',
      '    if (targetBtn) targetBtn.click();',
      '  }',
      '})();'
    ].join('\n');

    // 严禁在随卡脚本源码（含注释）中出现连续的 HTML 脚本闭合标签字面量：酒馆助手将脚本直接插在模块标签内，任何闭合字面量均会被 HTML 分词器提前截断
    const TAG_COMMENT_OPEN = '<' + '!--\n';
    const TAG_COMMENT_CLOSE = '\n--' + '>\n';
    const TAG_STYLE_OPEN = '<sty' + 'le>';
    const TAG_STYLE_CLOSE = '<' + '/sty' + 'le>';
    const TAG_SCRIPT_OPEN = '<scr' + 'ipt>';
    const TAG_SCRIPT_CLOSE = '<' + '/scr' + 'ipt>';
    const RE_CLOSE_STYLE = new RegExp('<' + '/sty' + 'le', 'gi');
    const RE_CLOSE_SCRIPT = new RegExp('<' + '/scr' + 'ipt', 'gi');
    const RE_COMMENT_END = new RegExp('--' + '>', 'g');

    const licenseComment = TAG_COMMENT_OPEN + String(zero.license || '').replace(RE_COMMENT_END, '-- >') + TAG_COMMENT_CLOSE;
    const fullCss = TAG_STYLE_OPEN + (css + extraCss).replace(RE_CLOSE_STYLE, '<\\/style') + TAG_STYLE_CLOSE;
    const fullScript = TAG_SCRIPT_OPEN + (preBootstrap + '\n' + js + '\n' + postBootstrap).replace(RE_CLOSE_SCRIPT, '<\\/script') + TAG_SCRIPT_CLOSE;

    const targetLink = '<link rel="stylesheet" href="zero.css">';
    const targetScripts = '<scr' + 'ipt src="opening.js">' + TAG_SCRIPT_CLOSE + '<scr' + 'ipt src="zero.js">' + TAG_SCRIPT_CLOSE;
    let out = html.replace(targetLink, function () { return licenseComment + fullCss; });
    out = out.replace(targetScripts, function () { return fullScript; });
    return out;
  }

  /**
   * 创建可自由拖动且防出界吸附的「进入剧场」暖金怀表悬浮徽章
   */
  function _createDraggableEnterBadge(win, doc, assets, hooks) {
    const box = _el(doc, null, 'div');
    box.id = 'okh-enter-float';
    box.hidden = true;

    const btn = _el(doc, box, 'button', 'okh-enter-main');
    btn.type = 'button';
    btn.title = '点击进入三栏立绘剧场（按住可自由拖动位置）';
    btn.setAttribute('aria-label', '进入剧场，按住可拖动位置');

    const charmUri = assets.watchLayer('charm');
    if (charmUri) {
      const img = _el(doc, btn, 'img', 'okh-enter-charm');
      img.alt = '';
      img.src = charmUri;
    } else {
      const iconWrap = _el(doc, btn, 'span', 'okh-enter-icon');
      iconWrap.innerHTML = OKH.stage.ICONS.watch;
    }

    const txtBox = _el(doc, btn, 'span', 'okh-enter-copy');
    _el(doc, txtBox, 'b', '', '进入剧场');
    _el(doc, txtBox, 'small', '', '可拖动');
    _el(doc, btn, 'i', 'okh-enter-grip').setAttribute('aria-hidden', 'true');

    let posRatio = hooks.initialPos || null;
    let dragState = null;
    let suppressNextClick = false;

    function _minTop() {
      // 避开酒馆顶栏 #top-bar（z-index: 3005），防止徽章被拖进顶栏下方遮住上半截
      const topBar = doc.getElementById('top-bar');
      if (topBar) {
        const tb = topBar.getBoundingClientRect();
        if (tb.height > 0 && tb.bottom > 0 && tb.bottom < 120) {
          return Math.max(VIEWPORT_MARGIN_PX, Math.ceil(tb.bottom) + 8);
        }
      }
      return VIEWPORT_MARGIN_PX;
    }

    function applyPosition() {
      if (box.hidden) return;
      const vw = Math.max(320, win.innerWidth || doc.documentElement.clientWidth || 1280);
      const vh = Math.max(320, win.innerHeight || doc.documentElement.clientHeight || 800);
      const rect = box.getBoundingClientRect();
      const bw = rect.width || 148;
      const bh = rect.height || 50;
      const minY = _minTop();
      const maxX = Math.max(VIEWPORT_MARGIN_PX, vw - bw - VIEWPORT_MARGIN_PX);
      const maxY = Math.max(minY, vh - bh - VIEWPORT_MARGIN_PX);

      let left;
      let top;
      if (posRatio && Number.isFinite(posRatio.xRatio) && Number.isFinite(posRatio.yRatio)) {
        left = VIEWPORT_MARGIN_PX + posRatio.xRatio * (maxX - VIEWPORT_MARGIN_PX);
        top = minY + posRatio.yRatio * (maxY - minY);
      } else {
        // 默认锚定在聊天输入框右上方顺手视野区，避开右上角扩展工具栏盲区
        left = vw - bw - 28;
        top = vh - bh - 96;
      }
      box.style.left = Math.round(_clamp(left, VIEWPORT_MARGIN_PX, maxX)) + 'px';
      box.style.top = Math.round(_clamp(top, minY, maxY)) + 'px';
    }

    btn.addEventListener('pointerdown', function (ev) {
      if (ev.button !== undefined && ev.button !== 0) return;
      const rect = box.getBoundingClientRect();
      dragState = {
        pointerId: ev.pointerId,
        startX: ev.clientX,
        startY: ev.clientY,
        baseLeft: rect.left,
        baseTop: rect.top,
        width: rect.width || 148,
        height: rect.height || 50,
        moved: false
      };
      try {
        btn.setPointerCapture(ev.pointerId);
      } catch (err) {
        // 合成事件无 pointerId 时忽略
      }
    });

    btn.addEventListener('pointermove', function (ev) {
      if (!dragState || ev.pointerId !== dragState.pointerId) return;
      const dx = ev.clientX - dragState.startX;
      const dy = ev.clientY - dragState.startY;
      if (!dragState.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
      dragState.moved = true;
      box.classList.add('dragging');
      const vw = Math.max(320, win.innerWidth || 1280);
      const vh = Math.max(320, win.innerHeight || 800);
      const minY = _minTop();
      const maxX = Math.max(VIEWPORT_MARGIN_PX, vw - dragState.width - VIEWPORT_MARGIN_PX);
      const maxY = Math.max(minY, vh - dragState.height - VIEWPORT_MARGIN_PX);
      const nextLeft = _clamp(dragState.baseLeft + dx, VIEWPORT_MARGIN_PX, maxX);
      const nextTop = _clamp(dragState.baseTop + dy, minY, maxY);
      box.style.left = Math.round(nextLeft) + 'px';
      box.style.top = Math.round(nextTop) + 'px';
      const spanX = Math.max(1, maxX - VIEWPORT_MARGIN_PX);
      const spanY = Math.max(1, maxY - minY);
      posRatio = {
        xRatio: Number(((nextLeft - VIEWPORT_MARGIN_PX) / spanX).toFixed(4)),
        yRatio: Number(((nextTop - minY) / spanY).toFixed(4))
      };
    });

    function finishPointer(ev) {
      if (!dragState || (ev && ev.pointerId !== dragState.pointerId)) return;
      const wasMoved = dragState.moved;
      try {
        if (btn.hasPointerCapture && btn.hasPointerCapture(dragState.pointerId)) {
          btn.releasePointerCapture(dragState.pointerId);
        }
      } catch (err) {
        // 忽略释放异常
      }
      dragState = null;
      box.classList.remove('dragging');
      if (wasMoved) {
        suppressNextClick = true;
        win.setTimeout(function () { suppressNextClick = false; }, 260);
        if (hooks.onSaveEnterPos && posRatio) hooks.onSaveEnterPos(posRatio);
      }
    }

    btn.addEventListener('pointerup', finishPointer);
    btn.addEventListener('pointercancel', finishPointer);

    btn.addEventListener('click', function (ev) {
      if (suppressNextClick) {
        suppressNextClick = false;
        ev.preventDefault();
        ev.stopPropagation();
        return;
      }
      if (hooks.onEnterTheater) hooks.onEnterTheater();
    });

    function setVisible(visible) {
      const want = Boolean(visible);
      if (box.hidden === !want) return;
      box.hidden = !want;
      if (want) win.requestAnimationFrame(applyPosition);
    }

    return {
      el: box,
      setVisible: setVisible,
      clampToViewport: applyPosition
    };
  }

  /**
   * @param {Window} win
   * @param {Document} doc
   * @param {Object} assets
   * @param {Object} hooks
   */
  function createZero(win, doc, assets, hooks) {
    let wrap = null;
    let iframe = null;
    let closeTimer = 0;
    let activeToken = '';
    let bannerEl = null;
    let bannerSig = '';

    const enterBadge = _createDraggableEnterBadge(win, doc, assets, {
      initialPos: hooks.initialEnterPos || null,
      onSaveEnterPos: hooks.onSaveEnterPos,
      onEnterTheater: hooks.onEnterTheater
    });
    doc.body.appendChild(enterBadge.el);

    function isOpen() {
      return Boolean(wrap && !wrap.classList.contains('closing'));
    }

    function _destroyFrameNow() {
      win.clearTimeout(closeTimer);
      closeTimer = 0;
      if (win.__OKH_ZERO_HOST__ && win.__OKH_ZERO_HOST__.token === activeToken) {
        win.__OKH_ZERO_HOST__ = null;
      }
      activeToken = '';
      if (iframe) {
        try { iframe.srcdoc = ''; } catch (err) { /* ignore */ }
        iframe.remove();
        iframe = null;
      }
      if (wrap) {
        wrap.remove();
        wrap = null;
      }
      doc.body.classList.remove('okh-zero-open');
    }

    /**
     * 打开零楼全屏隔离沙箱（home 标题页 / profile 我的自设 / guide 旅途指南）
     */
    function open(initialPage, snap) {
      const zeroData = assets.zeroBundle();
      if (!zeroData || !zeroData.html) return false;
      _destroyFrameNow();

      const state = snap || {};
      activeToken = 'zf_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
      win.__OKH_ZERO_HOST__ = {
        token: activeToken,
        onSaveProfile: function (prof) {
          if (hooks.onSaveProfile) hooks.onSaveProfile(prof);
        },
        onSaveEarly: function (flag) {
          if (hooks.onSaveEarly) hooks.onSaveEarly(Boolean(flag));
        },
        onBegin: function (detail) {
          if (hooks.onBegin) hooks.onBegin(detail);
        },
        onRestore: function () {
          if (hooks.onRestore) hooks.onRestore();
        },
        onClose: function () {
          close(false);
          if (hooks.onClose) hooks.onClose();
        }
      };

      wrap = _el(doc, doc.body, 'div');
      wrap.id = 'okh-zero-wrap';
      iframe = _el(doc, wrap, 'iframe');
      iframe.id = 'okh-zero-frame';
      iframe.title = '霜叶谷的初雪 · 序幕与自设';
      iframe.setAttribute('allowtransparency', 'true');
      iframe.srcdoc = _buildZeroSrcdoc(assets, {
        token: activeToken,
        initialPage: initialPage || 'home',
        name: state.name || '',
        about: state.about || '',
        earlyNotes: Boolean(state.earlyNotes),
        hostUserName: state.hostUserName || '',
        alreadyBegun: Boolean(state.alreadyBegun)
      });

      doc.body.classList.add('okh-zero-open');
      enterBadge.setVisible(false);
      return true;
    }

    /**
     * 关闭并完整销毁零楼隔离文档，释放 iframe 内存
     */
    function close(immediate) {
      if (!wrap) return;
      if (immediate) {
        _destroyFrameNow();
        return;
      }
      if (wrap.classList.contains('closing')) return;
      wrap.classList.add('closing');
      doc.body.classList.remove('okh-zero-open');
      closeTimer = win.setTimeout(_destroyFrameNow, 250);
    }

    /**
     * 在 #0 零楼消息框顶部（.mes_text 外部）挂载只读旅途自设与进入剧场快捷栏，不污染消息原文
     */
    function syncFloorBanner(chatEl, snap) {
      const mes0 = chatEl ? chatEl.querySelector('.mes[mesid="0"]') : null;
      const block = mes0 ? mes0.querySelector('.mes_block') : null;
      const mesText = block ? block.querySelector('.mes_text') : null;
      if (!block || !mesText) {
        if (bannerEl) {
          bannerEl.remove();
          bannerEl = null;
          bannerSig = '';
        }
        return;
      }

      const displayName = (snap && snap.displayName) || '你';
      const bio = (snap && snap.about) ? String(snap.about).replace(/\s+/g, ' ').trim() : '';
      const bioShort = bio
        ? (bio.length > 26 ? bio.slice(0, 26) + '…' : bio)
        : '二阶正规冒险者 · 可随时补充本局自设';
      const isOff = Boolean(snap && snap.layoutOff);
      const nextSig = displayName + '|' + bioShort + '|' + (isOff ? 'off' : 'on');

      if (!bannerEl || bannerEl.parentNode !== block) {
        if (bannerEl) bannerEl.remove();
        Array.prototype.forEach.call(block.querySelectorAll('.okh-zero-bar'), function (stale) {
          stale.remove();
        });
        bannerEl = _el(doc, null, 'div', 'okh-zero-bar');
        bannerEl.setAttribute('data-okh-ui-only', 'true');
        block.insertBefore(bannerEl, mesText);
        bannerSig = '';
      }

      if (nextSig === bannerSig) return;
      bannerSig = nextSig;
      bannerEl.replaceChildren();

      const meta = _el(doc, bannerEl, 'div', 'okh-zero-bar-meta');
      _el(doc, meta, 'strong', '', '旅人 · ' + displayName);
      _el(doc, meta, 'small', '', bioShort);

      const acts = _el(doc, bannerEl, 'div', 'okh-zero-bar-acts');
      const profBtn = _el(doc, acts, 'button', 'okh-zero-chip', '我的自设');
      profBtn.type = 'button';
      profBtn.onclick = function () { if (hooks.onOpenZero) hooks.onOpenZero('profile'); };

      const coverBtn = _el(doc, acts, 'button', 'okh-zero-chip', '序幕封面');
      coverBtn.type = 'button';
      coverBtn.onclick = function () { if (hooks.onOpenZero) hooks.onOpenZero('home'); };

      if (isOff) {
        const enterBtn = _el(doc, acts, 'button', 'okh-zero-chip okh-zero-enter', '进入剧场');
        enterBtn.type = 'button';
        enterBtn.onclick = function () { if (hooks.onEnterTheater) hooks.onEnterTheater(); };
      }
    }

    function syncEnterBadge(layoutOff) {
      enterBadge.setVisible(Boolean(layoutOff) && !isOpen());
    }

    function onResize() {
      enterBadge.clampToViewport();
    }

    function destroy() {
      _destroyFrameNow();
      if (bannerEl) {
        bannerEl.remove();
        bannerEl = null;
        bannerSig = '';
      }
      Array.prototype.forEach.call(doc.querySelectorAll('.okh-zero-bar'), function (stale) {
        stale.remove();
      });
      enterBadge.el.remove();
    }

    return {
      open: open,
      close: close,
      isOpen: isOpen,
      syncFloorBanner: syncFloorBanner,
      syncEnterBadge: syncEnterBadge,
      onResize: onResize,
      destroy: destroy
    };
  }

  return { createZero: createZero };
})();