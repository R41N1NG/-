/**
 * @module      okh_ui_zero
 * @updated     2026-12-26 15:28
 * @status      active
 * @reason      1.1.0 R28.2：轻版零楼封面与 #0 顶部栏统一接入宿主三阶文件选择器 onPickAndImportPack（原生支持 TT 酒馆 Tauri 2 对话框，保留拖拽兜底并移除覆盖层代码瘦身）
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
    const isLitePack = Boolean(initPayload && initPayload.packMode === 'lite');
    const packCss = isLitePack
      ? ('\n#hostPackBox{width:100%;max-width:100%;display:flex;flex-direction:column;align-items:center;gap:6px;margin-top:2px}' +
        '#hostPackBtn{width:100%;max-width:100%;min-height:40px;padding:7px 14px;border-radius:10px;border:1px solid #f7d8a3b8;' +
        'background:linear-gradient(120deg,#1a3356e6,#0d1f3ae6);color:#ffe7b5;font-size:clamp(14px,1.02vw,17px);letter-spacing:.08em;box-shadow:0 4px 14px #040d1e66}' +
        '#hostPackBtn:hover:not(:disabled){border-color:#ffefc9;background:linear-gradient(120deg,#254572f0,#132a4cf0);color:#ffefc9;filter:brightness(1.08)}' +
        '#hostPackBtn.is-ready{border-color:#93dcb788;background:linear-gradient(120deg,#112d3be0,#0b1e2ee0);color:#c9f0db;box-shadow:0 3px 10px #040d1e48}' +
        '#hostPackBtn:disabled{opacity:.66;cursor:wait}' +
        '#hostPackNote{width:100%;max-width:100%;font-size:12px;line-height:1.45;color:#c9d6e7;letter-spacing:.02em;text-align:center;text-shadow:0 1px 6px #07152a}' +
        '#hostPackNote.is-err{color:#ffd0b0}' +
        '#zero.is-dragover::after{content:"松手即可导入离线图包 (.okhp)";position:fixed;inset:14px;z-index:20;display:grid;place-items:center;border:2px dashed #ffe6b2;border-radius:16px;background:#07162cd9;color:#ffefc9;font-size:clamp(16px,1.6vw,22px);letter-spacing:.12em;pointer-events:none}' +
        '#signed{top:calc(100% + 6px)}' +
        '@media(max-aspect-ratio:6/5),(max-width:720px) and (min-height:570px){#signed{top:calc(100% + 4px)}}' +
        '@media(max-height:640px) and (orientation:portrait){#hostPackBox{gap:4px}#hostPackBtn{min-height:35px;padding:5px 12px;font-size:13.5px}#hostPackNote{font-size:11px;line-height:1.35}}' +
        '@media(max-height:500px){#hostPackBox{gap:3px;margin-top:0}#hostPackBtn{min-height:32px;padding:4px 10px;font-size:13px}#hostPackNote{font-size:10.5px;line-height:1.3}#signed{top:calc(100% + 3px);font-size:12px}}')
      : '';
    const extraCss = '\n#hostReturn{position:absolute;z-index:5;top:calc(var(--edge) + 18px);right:calc(var(--edge) + 72px);' +
      'height:42px;padding:0 16px;border-radius:21px;background:#07162cd9;border:1px solid #ffe5af9e;' +
      'color:#ffecc6;font-size:14px;letter-spacing:.08em;backdrop-filter:blur(5px)}' +
      '#zero:not([data-page=home]) #hostReturn{display:none}' +
      '@media(max-width:720px){#hostReturn{top:calc(var(--edge) + 16px);right:calc(var(--edge) + 60px);height:36px;padding:0 12px;font-size:13px}}' +
      packCss;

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

    const packLines = isLitePack ? [
      '  if (cfg.packMode === "lite") {',
      '    var homeNav = root.querySelector("#home nav");',
      '    if (homeNav) {',
      '      var packBox = document.createElement("div");',
      '      packBox.id = "hostPackBox";',
      '      var packBtn = document.createElement("button");',
      '      packBtn.type = "button"; packBtn.id = "hostPackBtn";',
      '      var packNote = document.createElement("p");',
      '      packNote.id = "hostPackNote";',
      '      var packLoadedNow = Boolean(cfg.packLoaded);',
      '      try {',
      '        var initBridge = window.parent && window.parent.__OKH_ZERO_HOST__;',
      '        if (initBridge && initBridge.token === cfg.token && typeof initBridge.getPackStatus === "function") {',
      '          var livePk = initBridge.getPackStatus();',
      '          if (livePk && typeof livePk.loaded === "boolean") packLoadedNow = livePk.loaded;',
      '        }',
      '      } catch (e) {}',
      '      var packBusy = false;',
      '      var packToastTimer = 0;',
      '      function showPackToast(msg) {',
      '        var t = document.getElementById("toast");',
      '        if (!t) return;',
      '        clearTimeout(packToastTimer);',
      '        t.textContent = msg || "";',
      '        if (msg) packToastTimer = setTimeout(function(){ t.textContent = ""; }, 2800);',
      '      }',
      '      function applyPackUi(loaded, errMsg) {',
      '        packLoadedNow = Boolean(loaded);',
      '        packBtn.disabled = packBusy;',
      '        packBtn.classList.toggle("is-ready", !packBusy && packLoadedNow);',
      '        if (packBusy) {',
      '          packBtn.textContent = "正在导入图包…";',
      '          packNote.classList.remove("is-err");',
      '          packNote.textContent = "正在解析并缓存至本机，请稍候…";',
      '        } else if (errMsg) {',
      '          packBtn.textContent = packLoadedNow ? "✓ 图包已就绪（点击可更换）" : "导入离线图包";',
      '          packNote.classList.add("is-err");',
      '          packNote.textContent = errMsg;',
      '        } else if (packLoadedNow) {',
      '          packBtn.textContent = "✓ 图包已就绪（点击可更换）";',
      '          packNote.classList.remove("is-err");',
      '          packNote.textContent = "图包已缓存至本机，下次开启无需重复导入";',
      '        } else {',
      '          packBtn.textContent = "导入离线图包";',
      '          packNote.classList.remove("is-err");',
      '          packNote.textContent = "轻版推荐：直接将 frost_pack_v2.okhp 拖到本画面松手导入（网页酒馆亦可点击选择）";',
      '        }',
      '      }',
      '      window.__OKH_ZERO_SET_PACK__ = function(st) {',
      '        if (!st || typeof st !== "object") return;',
      '        if (typeof st.busy === "boolean") {',
      '          packBusy = st.busy;',
      '        } else if (packBusy) {',
      '          return;',
      '        }',
      '        var nextLoaded = typeof st.loaded === "boolean" ? st.loaded : packLoadedNow;',
      '        var nextErr = typeof st.errMsg === "string" ? st.errMsg : "";',
      '        applyPackUi(nextLoaded, nextErr);',
      '        if (typeof st.toastMsg === "string" && st.toastMsg) showPackToast(st.toastMsg);',
      '      };',
      '      applyPackUi(packLoadedNow, "");',
      '      packBtn.addEventListener("click", function() {',
      '        if (packBusy) return;',
      '        var bridge = window.parent && window.parent.__OKH_ZERO_HOST__;',
      '        if (!bridge || bridge.token !== cfg.token || typeof bridge.onPickAndImportPack !== "function") {',
      '          showPackToast("当前暂不支持导入");',
      '          return;',
      '        }',
      '        Promise.resolve(bridge.onPickAndImportPack()).catch(function() {',
      '          packBusy = false;',
      '          applyPackUi(packLoadedNow, "读取图包文件失败，请重试");',
      '          showPackToast("读取图包文件失败，请重试");',
      '        });',
      '      });',
      '      function readDropBuf(file) {',
      '        if (file && typeof file.arrayBuffer === "function") return file.arrayBuffer();',
      '        return new Promise(function(resolve, reject) {',
      '          var fr = new FileReader();',
      '          fr.onload = function(){ resolve(fr.result); };',
      '          fr.onerror = function(){ reject(new Error("read_failed")); };',
      '          fr.readAsArrayBuffer(file);',
      '        });',
      '      }',
      '      root.addEventListener("dragover", function(ev) { if (root.dataset.page === "home") { ev.preventDefault(); root.classList.add("is-dragover"); } });',
      '      root.addEventListener("dragleave", function(ev) { if (!ev || ev.target === root) root.classList.remove("is-dragover"); });',
      '      root.addEventListener("drop", function(ev) {',
      '        root.classList.remove("is-dragover");',
      '        if (root.dataset.page !== "home" || packBusy) return;',
      '        var file = ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files[0];',
      '        if (!file) return;',
      '        ev.preventDefault();',
      '        packBusy = true;',
      '        applyPackUi(packLoadedNow, "");',
      '        readDropBuf(file).then(function(buf) {',
      '          var bridge = window.parent && window.parent.__OKH_ZERO_HOST__;',
      '          if (!bridge || bridge.token !== cfg.token || typeof bridge.onImportPack !== "function") return { ok: false, reason: "当前暂不支持导入" };',
      '          return Promise.resolve(bridge.onImportPack(buf));',
      '        }).then(function(res) {',
      '          packBusy = false;',
      '          if (res && res.ok) {',
      '            applyPackUi(true, "");',
      '            showPackToast("图包导入成功，已缓存至本机");',
      '          } else {',
      '            var msg = (res && res.reason) || "图包导入失败，请确认文件是否正确";',
      '            applyPackUi(packLoadedNow, msg);',
      '            showPackToast(msg);',
      '          }',
      '        }).catch(function() {',
      '          packBusy = false;',
      '          applyPackUi(packLoadedNow, "读取图包文件失败，请重试");',
      '          showPackToast("读取图包文件失败，请重试");',
      '        });',
      '      });',
      '      packBox.append(packBtn, packNote);',
      '      var signedEl = document.getElementById("signed");',
      '      if (signedEl && signedEl.parentNode === homeNav) homeNav.insertBefore(packBox, signedEl);',
      '      else homeNav.appendChild(packBox);',
      '    }',
      '  }',
    ] : [];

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
    ].concat(packLines, [
      '  if (cfg.initialPage && cfg.initialPage !== "home") {',
      '    var targetBtn = root.querySelector(\'[data-go="\' + cfg.initialPage + \'"]\');',
      '    if (targetBtn) targetBtn.click();',
      '  }',
      '})();'
    ]).join('\n');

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
    let frameImporting = false;
    let closeTimer = 0;
    let activeToken = '';
    let bannerEl = null;
    let bannerSig = '';
    let bannerImporting = false;
    let bannerPackMsg = '';
    let lastPackStatus = null;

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
      frameImporting = false;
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

    function _pickAndImportFromFrame() {
      if (frameImporting) return Promise.resolve({ ok: false, cancelled: true });
      if (typeof hooks.onPickAndImportPack !== 'function') {
        const msg = '当前暂不支持导入';
        _pushPackToFrame({ busy: false, errMsg: msg, toastMsg: msg });
        return Promise.resolve({ ok: false, reason: msg });
      }
      const prevLoaded = Boolean((assets && assets.packStatus && assets.packStatus().loaded) || (lastPackStatus && lastPackStatus.loaded));
      return Promise.resolve(hooks.onPickAndImportPack(function () {
        frameImporting = true;
        _pushPackToFrame({ busy: true, loaded: prevLoaded });
      })).then(function (res) {
        frameImporting = false;
        if (!res || res.cancelled) return res || { ok: false, cancelled: true };
        if (res.ok) {
          const cur = (assets && typeof assets.packStatus === 'function') ? assets.packStatus() : { mode: 'lite', loaded: true };
          lastPackStatus = Object.assign({}, cur, { loaded: true });
          bannerPackMsg = '';
          _pushPackToFrame({ busy: false, loaded: true, errMsg: '', toastMsg: '图包导入成功，已缓存至本机' });
        } else {
          const msg = res.reason || '图包导入失败，请确认文件是否正确';
          _pushPackToFrame({ busy: false, loaded: prevLoaded, errMsg: msg, toastMsg: msg });
        }
        return res;
      }).catch(function () {
        frameImporting = false;
        const msg = '读取图包文件失败，请重试';
        _pushPackToFrame({ busy: false, loaded: prevLoaded, errMsg: msg, toastMsg: msg });
        return { ok: false, reason: msg };
      });
    }

    /**
     * 打开零楼全屏隔离沙箱（home 标题页 / profile 我的自设 / guide 旅途指南）
     */
    function open(initialPage, snap) {
      const zeroData = assets.zeroBundle();
      if (!zeroData || !zeroData.html) return false;
      _destroyFrameNow();

      const state = snap || {};
      const pk = (assets && typeof assets.packStatus === 'function') ? assets.packStatus() : null;
      const packMode = state.packMode || (pk && pk.mode) || 'full';
      const packLoaded = state.packLoaded !== undefined ? Boolean(state.packLoaded) : Boolean(pk ? pk.loaded : true);
      const packId = state.packId || (pk && pk.packId) || '';
      lastPackStatus = { mode: packMode, loaded: packLoaded, packId: packId };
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
        getPackStatus: function () {
          if (assets && typeof assets.packStatus === 'function') return assets.packStatus();
          return lastPackStatus || { mode: packMode, loaded: packLoaded, packId: packId };
        },
        onPickAndImportPack: _pickAndImportFromFrame,
        onImportPack: function (buf) {
          return hooks.onImportPack
            ? Promise.resolve(hooks.onImportPack(buf))
            : Promise.resolve({ ok: false, reason: '当前暂不支持导入' });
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

      if (packMode === 'lite') {
        wrap.addEventListener('dragover', function (ev) {
          if (ev && ev.preventDefault) ev.preventDefault();
          wrap.classList.add('is-dragover');
        });
        wrap.addEventListener('dragleave', function (ev) {
          if (!ev || ev.target === wrap) wrap.classList.remove('is-dragover');
        });
        wrap.addEventListener('drop', function (ev) {
          wrap.classList.remove('is-dragover');
          if (frameImporting) return;
          const file = ev && ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files[0];
          if (!file) return;
          if (ev.preventDefault) ev.preventDefault();
          const prevLoaded = Boolean((assets && assets.packStatus && assets.packStatus().loaded) || (lastPackStatus && lastPackStatus.loaded));
          frameImporting = true;
          _pushPackToFrame({ busy: true, loaded: prevLoaded });
          _readFileBuffer(file).then(function (buf) {
            return hooks.onImportPack ? Promise.resolve(hooks.onImportPack(buf)) : { ok: false, reason: '当前暂不支持导入' };
          }).then(function (res) {
            frameImporting = false;
            if (res && res.ok) {
              const cur = (assets && typeof assets.packStatus === 'function') ? assets.packStatus() : { mode: 'lite', loaded: true };
              lastPackStatus = Object.assign({}, cur, { loaded: true });
              bannerPackMsg = '';
              _pushPackToFrame({ busy: false, loaded: true, errMsg: '', toastMsg: '图包导入成功，已缓存至本机' });
            } else {
              const msg = (res && res.reason) || '图包导入失败，请确认文件是否正确';
              _pushPackToFrame({ busy: false, loaded: prevLoaded, errMsg: msg, toastMsg: msg });
            }
          }).catch(function () {
            frameImporting = false;
            const msg = '读取图包文件失败，请重试';
            _pushPackToFrame({ busy: false, loaded: prevLoaded, errMsg: msg, toastMsg: msg });
          });
        });
      }

      const frameRef = iframe;
      frameRef.addEventListener('load', function () {
        if (frameRef !== iframe) return;
        const curPk = (assets && typeof assets.packStatus === 'function') ? assets.packStatus() : lastPackStatus;
        _pushPackToFrame(curPk);
      });
      iframe.srcdoc = _buildZeroSrcdoc(assets, {
        token: activeToken,
        initialPage: initialPage || 'home',
        name: state.name || '',
        about: state.about || '',
        earlyNotes: Boolean(state.earlyNotes),
        hostUserName: state.hostUserName || '',
        alreadyBegun: Boolean(state.alreadyBegun),
        packMode: packMode,
        packLoaded: packLoaded,
        packId: packId
      });

      doc.body.classList.add('okh-zero-open');
      enterBadge.setVisible(false);
      return true;
    }

    function _pushPackToFrame(status) {
      if (!iframe || !iframe.contentWindow) return;
      try {
        if (typeof iframe.contentWindow.__OKH_ZERO_SET_PACK__ === 'function') {
          iframe.contentWindow.__OKH_ZERO_SET_PACK__(status || {});
        }
      } catch (err) {
        // 沙盒切换时忽略
      }
    }

    function syncPackState(status) {
      lastPackStatus = status ? Object.assign({}, status) : null;
      bannerPackMsg = '';
      if (!frameImporting) _pushPackToFrame(lastPackStatus);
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

    function _readFileBuffer(file) {
      if (file && typeof file.arrayBuffer === 'function') return file.arrayBuffer();
      return new Promise(function (resolve, reject) {
        const fr = new win.FileReader();
        fr.onload = function () { resolve(fr.result); };
        fr.onerror = function () { reject(new Error('read_failed')); };
        fr.readAsArrayBuffer(file);
      });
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

      const pk = (assets && typeof assets.packStatus === 'function') ? assets.packStatus() : null;
      const displayName = (snap && snap.displayName) || '你';
      const bio = (snap && snap.about) ? String(snap.about).replace(/\s+/g, ' ').trim() : '';
      const bioShort = bio
        ? (bio.length > 26 ? bio.slice(0, 26) + '…' : bio)
        : '二阶正规冒险者 · 可随时补充本局自设';
      const isOff = Boolean(snap && snap.layoutOff);
      const packMode = (snap && snap.packMode) || (pk && pk.mode) || 'full';
      const packLoaded = (snap && snap.packLoaded !== undefined) ? Boolean(snap.packLoaded) : Boolean(pk ? pk.loaded : true);
      const isLite = packMode === 'lite';
      const nextSig = [
        displayName, bioShort, isOff ? 'off' : 'on',
        isLite ? 'lite' : 'full', packLoaded ? '1' : '0',
        bannerImporting ? 'busy' : 'idle', bannerPackMsg
      ].join('|');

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

      if (isLite) {
        const packCls = 'okh-zero-chip okh-zero-pack' + (!bannerImporting && packLoaded ? ' is-ready' : '');
        const packLabel = bannerImporting ? '导入中…' : (packLoaded ? '图包已就绪' : '导入图包');
        const packBtn = _el(doc, acts, 'button', packCls, packLabel);
        packBtn.type = 'button';
        packBtn.disabled = bannerImporting;
        packBtn.title = packLoaded ? '图包已缓存至本机，点击可更换' : '一键导入配套 .okhp 离线图包';
        packBtn.onclick = function () {
          if (bannerImporting) return;
          if (typeof hooks.onPickAndImportPack !== 'function') {
            bannerPackMsg = '当前暂不支持导入';
            syncFloorBanner(chatEl, snap);
            return;
          }
          Promise.resolve(hooks.onPickAndImportPack(function () {
            bannerImporting = true;
            bannerPackMsg = '';
            syncFloorBanner(chatEl, snap);
          })).then(function (res) {
            bannerImporting = false;
            if (!res || res.cancelled) {
              syncFloorBanner(chatEl, snap);
              return;
            }
            const okNow = Boolean(res.ok);
            bannerPackMsg = okNow ? '' : (res.reason || '图包导入失败，请确认文件是否正确');
            syncFloorBanner(chatEl, Object.assign({}, snap || {}, { packMode: 'lite', packLoaded: okNow ? true : packLoaded }));
          }).catch(function () {
            bannerImporting = false;
            bannerPackMsg = '读取图包文件失败，请重试';
            syncFloorBanner(chatEl, snap);
          });
        };
      }

      if (isOff) {
        const enterBtn = _el(doc, acts, 'button', 'okh-zero-chip okh-zero-enter', '进入剧场');
        enterBtn.type = 'button';
        enterBtn.onclick = function () { if (hooks.onEnterTheater) hooks.onEnterTheater(); };
      }

      if (isLite && bannerPackMsg) {
        _el(doc, bannerEl, 'small', 'okh-zero-pack-msg', bannerPackMsg);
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
      bannerImporting = false;
      bannerPackMsg = '';
      lastPackStatus = null;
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
      syncPackState: syncPackState,
      syncFloorBanner: syncFloorBanner,
      syncEnterBadge: syncEnterBadge,
      onResize: onResize,
      destroy: destroy
    };
  }

  return { createZero: createZero };
})();