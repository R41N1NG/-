/**
 * @module      hosp_app_hud
 * @updated     2026-12-12 10:20
 * @status      active
 * @reason      实现独立怀表托盘与胶囊交互视图及楼层内嵌13件WebP状态卡片动态活化器，落实先stop后挂载热插拔、全量DOM判空、胶囊直通与换界再切换防穿帮
 * @deps        HOSP_APP_DATA, HOSP_APP_ADAPTER
 * @provides    { buildWatchMarkup, buildCardMarkup, hydrateCardElement, mountHud, resolveAssetSrc }
 */
(function (root) {
  'use strict';

  var DATA = root.HOSP_APP_DATA || (typeof require === 'function' ? require('./hosp_app_data.js') : null);
  var ADAPTER_MOD = root.HOSP_APP_ADAPTER || (typeof require === 'function' ? require('./hosp_app_adapter.js') : null);

  var STYLE_ID = 'hosp-hud-style';
  var DOCK_ID = 'hosp-watch-dock';

  function _esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /**
   * 四级降级解析 13 件 WebP 资产路径（优先离线内嵌 Base64，其次本地/CDN 路径）
   * @param {string} key 资产键名
   * @param {Object} [assets] 运行时内嵌表
   * @param {string} [cdnBase] 远程图链前缀
   */
  function resolveAssetSrc(key, assets, cdnBase) {
    if (assets && typeof assets[key] === 'string' && assets[key]) return assets[key];
    var rel = DATA && DATA.ASSET_MANIFEST ? DATA.ASSET_MANIFEST[key] : '';
    if (!rel) return '';
    if (cdnBase) return String(cdnBase).replace(/\/+$/, '') + '/' + rel;
    return rel;
  }

  function _watchStateText(watchId) {
    if (watchId === 'jammed') return '表镜细裂 · 指针卡停';
    if (watchId === 'sync') return '表壳微温';
    return '走针平稳';
  }

  function _stageLabel(bond, isModern) {
    if (bond >= 111) return isModern ? '生死相托' : '死生同心';
    if (bond > 100) return isModern ? '界线失守' : '越界相守';
    if (bond === 100) return '满弦临界';
    if (bond >= 85) return isModern ? '深度依赖' : '偏爱相依';
    return '试探犹疑';
  }

  function _calcBpmFromSnap(snap) {
    var st = Number(snap.st != null ? snap.st : 60);
    var ga = Number(snap.ga != null ? snap.ga : 15);
    var b = Number(snap.b != null ? snap.b : 85);
    var base = 62 + Math.round((100 - st) * 0.24) + Math.round(ga * 0.18);
    if (b > 100) base += 12 + Math.round((b - 100) * 0.72);
    return DATA.clamp(base, 58, 128);
  }

  /**
   * 纯函数生成独立黄铜怀表托盘 HTML（严守 displayRealm 与纯沉浸零剧透文案，零手动切界按钮）
   */
  function buildWatchMarkup(displayState, assets, cdnBase, expanded, toast) {
    var ds = displayState || {};
    var isModern = ds.displayRealm === DATA.REALMS.MODERN;
    var watchId = ds.watch || 'normal';
    var trayBg = resolveAssetSrc('watch_tray_bg', assets, cdnBase);
    var watchOk = resolveAssetSrc('watch_brass', assets, cdnBase);
    var watchJam = resolveAssetSrc('watch_jammed', assets, cdnBase);

    var note = isModern
      ? '收在妮丝枕下听声入睡 · 表盖右下缘有一道月牙旧磕痕'
      : '挂于妮丝腰间读秒 · 表盖右下缘有一道月牙旧磕痕';
    var clue = watchId === 'jammed'
      ? '表镜斜着裂出一道细纹，上沿凝着冷霜，秒针死死卡在原地微微打颤。'
      : (isModern
        ? '表盖右下缘有一道月牙旧磕痕，妮丝夜里睡不着时总要把表贴在枕边听秒针走动。'
        : '表盖右下缘有一道月牙旧磕痕，发条上满后，走针每秒一跳。');

    var capsules = ds.pendingShift
      ? [{ type: 'watch_wind', label: '替怀表上发条' }]
      : (isModern
        ? [
          { type: 'med_give', label: '按嘱给药' },
          { type: 'med_skip', label: '暂缓给药' },
          { type: 'watch_wind', label: '替怀表上发条' }
        ]
        : [
          { type: 'care_cloak', label: '替她拢紧斗篷' },
          { type: 'watch_wind', label: '替怀表上发条' }
        ]);

    var capHtml = capsules.map(function (c) {
      return '<button type="button" class="hosp-brass-btn" data-hosp-action="' + _esc(c.type) + '">' + _esc(c.label) + '</button>';
    }).join('');

    var handsSvg = ''
      + '<svg class="hosp-watch-hands" viewBox="0 0 100 100" aria-hidden="true">'
      + '<line x1="50" y1="56.5" x2="50" y2="39" stroke="#f0d290" stroke-width="2.3" stroke-linecap="round" />'
      + '<line x1="50" y1="56.5" x2="65" y2="56.5" stroke="#d5ac5e" stroke-width="1.7" stroke-linecap="round" />'
      + '<g class="hosp-w-sec"><line x1="50" y1="63" x2="50" y2="31" stroke="#e94b5c" stroke-width="1.35" stroke-linecap="round" /></g>'
      + '<circle cx="50" cy="56.5" r="2.7" fill="#faebc1" stroke="#5a3d16" stroke-width="0.9" />'
      + '</svg>';

    return ''
      + '<div class="hosp-brass-vault" data-watch="' + _esc(watchId) + '" data-realm="' + _esc(isModern ? 'modern' : 'fantasy') + '">'
      + (trayBg ? '<img class="hosp-tray-bg" src="' + _esc(trayBg) + '" alt="" />' : '')
      + '<div class="hosp-tray-scrim"></div>'
      + '<div class="hosp-vault-inner">'
      + '  <div class="hosp-watch-head" data-hosp-toggle="watch">'
      + '    <div class="hosp-watch-row">'
      + '      <div class="hosp-watch-dial sm">'
      + (watchOk ? '<img class="hosp-w-img ok" src="' + _esc(watchOk) + '" alt="旧黄铜怀表" />' : '')
      + (watchJam ? '<img class="hosp-w-img jam" src="' + _esc(watchJam) + '" alt="卡停怀表" />' : '')
      + handsSvg
      + '      </div>'
      + '      <div class="hosp-watch-copy">'
      + '        <div class="hosp-watch-title">旧黄铜怀表（' + _esc(_watchStateText(watchId)) + '）</div>'
      + '        <div class="hosp-watch-sub">' + _esc(note) + '</div>'
      + '      </div>'
      + '    </div>'
      + '    <span class="hosp-watch-hint">' + (expanded ? '收起 ▴' : '检视 ▾') + '</span>'
      + '  </div>'
      + (expanded
        ? ('  <div class="hosp-watch-body">'
          + '    <div class="hosp-watch-dial lg">'
          + (watchOk ? '<img class="hosp-w-img ok" src="' + _esc(watchOk) + '" alt="" />' : '')
          + (watchJam ? '<img class="hosp-w-img jam" src="' + _esc(watchJam) + '" alt="" />' : '')
          + handsSvg
          + '    </div>'
          + '    <div class="hosp-watch-panel">'
          + '      <div class="hosp-watch-clue">' + _esc(clue) + '</div>'
          + '      <div class="hosp-watch-caps">' + capHtml + '</div>'
          + '      <div class="hosp-watch-toast">' + _esc(toast || '') + '</div>'
          + '    </div>'
          + '  </div>')
        : '')
      + '</div></div>';
  }

  /**
   * 依据某楼不可变快照与当楼短记生成纯沉浸内嵌状态卡片 HTML（13 件 WebP 全实装）
   */
  function buildCardMarkup(snap, rawMeta, assets, cdnBase) {
    var s = snap || { r: 'fantasy', loc: 'inn', p: '傍晚', b: 85, vt: 100, st: 58, ga: 15, w: 'normal', m: 'none', rf: 0 };
    var meta = rawMeta || {};
    var isModern = s.r === DATA.REALMS.MODERN;
    var isOver = Number(s.b) > 100;
    var isSoft = Number(s.b) === 100;
    var vital = Number(s.vt != null ? s.vt : 100);
    var stable = Number(s.st != null ? s.st : 58);
    var alertVal = Number(s.ga != null ? s.ga : 15);
    var bpm = _calcBpmFromSnap(s);
    var vitalBand = vital <= 45 ? 'critical' : (vital <= 72 ? 'warn' : 'normal');
    var ecgBand = (bpm >= 104 || isOver || stable <= 35) ? 'danger' : ((bpm >= 84 || alertVal >= 60) ? 'warn' : 'calm');
    var alertBand = alertVal >= 75 ? 'danger' : (alertVal >= 45 ? 'warn' : 'low');

    var locInfo = DATA.LOCATIONS[s.loc] || (isModern ? DATA.LOCATIONS.ward7 : DATA.LOCATIONS.inn);
    var niseProfile = DATA.CAST_PROFILES.nise;
    var thought = meta.thought || (isModern ? '哥哥黑眼圈好重……我得乖乖吃药，别拖累他。' : '笨蛋哥哥刚才看我的眼神怪怪的，才不是因为怕冷才往他袖口蹭。');
    var outfit = meta.outfit || (isModern ? niseProfile.modernOutfit : niseProfile.fantasyOutfit);
    var medWithheld = s.m === 'skip' || s.m === 'reduce';
    var crackAlpha = Math.max(0, Math.min(1, (80 - vital) / 45));
    var overPx = isOver ? (10 + Math.round((Math.max(0, Number(s.b) - 100) / 20) * 20)) : 0;

    var bgSrc = resolveAssetSrc(isModern ? 'modern_bg_tex' : 'fantasy_bg_tex', assets, cdnBase);
    var cornerSrc = resolveAssetSrc(isModern ? 'modern_corner' : 'fantasy_corner', assets, cdnBase);
    var stopperSrc = resolveAssetSrc(isModern ? 'modern_bond_lock' : 'bond_seal', assets, cdnBase);
    var clipSrc = isModern ? resolveAssetSrc('modern_clip', assets, cdnBase) : '';
    var vialSrc = isModern ? resolveAssetSrc('modern_med_vial', assets, cdnBase) : '';
    var cNormSrc = !isModern ? resolveAssetSrc('crystal_normal', assets, cdnBase) : '';
    var cCrackSrc = !isModern ? resolveAssetSrc('crystal_cracked', assets, cdnBase) : '';

    var cornerCls = isModern ? 'hosp-m-corner' : 'hosp-f-corner';
    var cornersHtml = cornerSrc
      ? ('<div class="hosp-corners" aria-hidden="true">'
        + '<img class="' + cornerCls + ' tl" src="' + _esc(cornerSrc) + '" alt="" />'
        + '<img class="' + cornerCls + ' tr" src="' + _esc(cornerSrc) + '" alt="" />'
        + '<img class="' + cornerCls + ' bl" src="' + _esc(cornerSrc) + '" alt="" />'
        + '<img class="' + cornerCls + ' br" src="' + _esc(cornerSrc) + '" alt="" />'
        + '</div>')
      : '';

    var rightInstrument = isModern
      ? ('<div class="hosp-inst hosp-inst-m">'
        + '  <div class="hosp-inst-hd"><span><i class="hosp-led"></i>ST.BIRCH · BED-07</span><span>' + _esc(isOver ? 'ALRM · TACHY' : (ecgBand === 'danger' ? 'ALRM · UNSTABLE' : 'SINUS · NORM')) + '</span></div>'
        + '  <div class="hosp-ecg-nums"><div><span class="hosp-heart">♥</span><strong>' + _esc(bpm) + '</strong><small>BPM</small></div><div class="hosp-stab"><small>STAB</small><b>' + _esc(stable) + '%</b></div></div>'
        + '  <div class="hosp-cvs-box"><canvas class="hosp-ecg-cvs" width="320" height="78"></canvas><span class="hosp-lbl-t">II · ECG</span><span class="hosp-lbl-b">CH2 · EEG</span></div>'
        + '  <div class="hosp-inst-ft"><span>' + _esc(medWithheld ? '暂缓给药 · 督导复核中' : '临床观察 · 规程内') + '</span><span>古兰警觉 <b>' + _esc(alertVal) + '%</b></span></div>'
        + '</div>')
      : ('<div class="hosp-inst hosp-inst-f">'
        + '  <div class="hosp-inst-hd"><span>魔脉测候</span><span>' + _esc(vitalBand === 'critical' ? '警兆 · 骤寒' : (vitalBand === 'warn' ? '波动 · 滞涩' : (isOver ? '炽盛 · 共鸣' : '平稳 · 暖流'))) + '</span></div>'
        + '  <div class="hosp-crys-row">'
        + '    <div class="hosp-crys-box">'
        + (cNormSrc ? '<img class="hosp-crys-img" src="' + _esc(cNormSrc) + '" style="opacity:' + (1 - crackAlpha * 0.92).toFixed(2) + '" alt="" />' : '')
        + (cCrackSrc ? '<img class="hosp-crys-img" src="' + _esc(cCrackSrc) + '" style="opacity:' + crackAlpha.toFixed(2) + '" alt="" />' : '')
        + '    </div>'
        + '    <div class="hosp-crys-meta"><small>魔力安定</small><strong>' + _esc(vital) + '%</strong><span>' + _esc(vitalBand === 'critical' ? '回路受阻 · 寒意反噬' : (vitalBand === 'warn' ? '流转略滞 · 气息不稳' : '回路充盈 · 温润顺畅')) + '</span></div>'
        + '  </div>'
        + '  <div class="hosp-mana-box"><canvas class="hosp-mana-cvs" width="300" height="28"></canvas></div>'
        + '</div>');

    var riftBar = s.rf
      ? ('<div class="hosp-rift-bar"><span>' + _esc(isModern ? '监护仪底噪夹杂灼热杂波 · 读数偏离常规警戒' : '耳畔一瞬掠过清冷规律的滴答，与当下声响重拍') + '</span><b>' + _esc(isModern ? (isOver ? (s.b + ' / 100') : '波形异常') : '节拍重叠') + '</b></div>')
      : '';

    return ''
      + '<div class="hosp-card-shell' + (s.rf ? ' has-rift' : '') + '" data-realm="' + _esc(isModern ? 'modern' : 'fantasy') + '"'
      + ' data-vital-band="' + _esc(vitalBand) + '" data-ecg-band="' + _esc(ecgBand) + '"'
      + ' data-alert-band="' + _esc(alertBand) + '" data-overflow="' + (isOver ? 'true' : 'false') + '"'
      + ' style="--beat:' + (60 / bpm).toFixed(3) + 's;">'
      + (clipSrc ? '<div class="hosp-clip-wrap"><img class="hosp-clip-img" src="' + _esc(clipSrc) + '" alt="" /></div>' : '')
      + '<div class="hosp-bg-layer">' + (bgSrc ? '<img class="hosp-bg-img" src="' + _esc(bgSrc) + '" alt="" />' : '') + '<div class="hosp-bg-veil"></div></div>'
      + cornersHtml
      + '<div class="hosp-top"><div><span class="hosp-seal">' + _esc(isModern ? 'WARD-07' : '北境旅途') + '</span><b>' + _esc(locInfo.label) + '</b><small>' + _esc(s.p || '傍晚') + '</small></div><small class="hosp-code">' + _esc(isModern ? 'PT-07-NISE' : 'ARCANE · II') + '</small></div>'
      + '<div class="hosp-grid">'
      + '  <div class="hosp-col-l">'
      + '    <div class="hosp-hero"><div class="hosp-ava"><b>妮</b><small>' + _esc(isModern ? 'BED-07' : 'MAGE·II') + '</small></div>'
      + '      <div class="hosp-hero-tx"><div class="hosp-hero-t"><b>妮丝</b><small>' + _esc(isModern ? niseProfile.modernRole : niseProfile.fantasyRole) + '</small><span class="hosp-stage' + (isOver ? ' over' : '') + '">' + _esc(_stageLabel(Number(s.b), isModern)) + '</span></div>'
      + '      <div class="hosp-outfit">穿着：' + _esc(outfit) + '</div></div></div>'
      + '    <div class="hosp-bond"><div class="hosp-bond-hd"><span>' + _esc(isModern ? '情感依存' : '兄妹羁绊') + '</span><b class="' + (isOver ? 'over' : '') + '">' + _esc(s.b) + ' <small>/ 100</small></b></div>'
      + '      <div class="hosp-bond-bar"><div class="hosp-rail">'
      + (stopperSrc ? '<img class="hosp-stopper' + (isOver ? ' broken' : (isSoft ? ' soft' : '')) + '" src="' + _esc(stopperSrc) + '" alt="" />' : '')
      + '        <div class="hosp-fill" style="width:' + Math.min(100, Number(s.b)) + '%"></div>'
      + '        <div class="hosp-breach' + (isOver ? ' active' : '') + '" style="width:' + overPx + 'px"></div>'
      + '      </div></div>'
      + '      <div class="hosp-bond-ft"><span>0</span><span>' + (isOver ? '数值越出常规刻度' : '') + '</span><span>100</span></div></div>'
      + '    <div class="hosp-mind-row"><div class="hosp-mind"><small>' + _esc(isModern ? '患者心声' : '妮丝心声') + '</small><div>' + _esc(thought) + '</div></div>'
      + (isModern && vialSrc ? ('<div class="hosp-vial' + (medWithheld ? ' withheld' : '') + '"><img src="' + _esc(vialSrc) + '" alt="" /><span>' + _esc(medWithheld ? '暂缓给药' : '按嘱给药') + '</span></div>') : '')
      + '    </div>'
      + '  </div>'
      + rightInstrument
      + '</div>'
      + riftBar
      + '<div class="hosp-bot"><span>旧黄铜怀表：' + _esc(_watchStateText(s.w)) + '</span><span>' + _esc(isModern ? (medWithheld ? '医嘱：暂缓给药 · 督导复核' : '医嘱：按嘱临床观察') : '北境小队同行中') + '</span></div>'
      + '</div>';
  }

  function _extractNiseFallbackMeta(rawText) {
    var out = { thought: '', outfit: '' };
    var text = String(rawText || '').replace(/\r\n/g, '\n');
    var block = text.match(/【妮丝】([\s\S]*?)(?=【[^】]+】|$)/);
    if (!block) return out;
    var tm = block[1].match(/(?:想法|心声)[：:]\s*([^\n]+)/);
    var om = block[1].match(/(?:穿着|服装)[：:]\s*([^\n]+)/);
    if (tm) out.thought = tm[1].trim().slice(0, 80);
    if (om) out.outfit = om[1].trim().slice(0, 80);
    return out;
  }

  /**
   * 活化单个由 RX 2 输出的 .hosp-card 容器（全量 DOM 判空）
   */
  function hydrateCardElement(cardEl, assets, cdnBase) {
    if (!cardEl || cardEl.getAttribute('data-hosp-hydrated') === '1') return false;
    var rawSnap = cardEl.getAttribute('data-hosp-snap') || '';
    var snap = null;
    if (rawSnap) {
      try { snap = JSON.parse(rawSnap); } catch (_) { snap = null; }
    }
    var preEl = cardEl.querySelector ? cardEl.querySelector('pre') : null;
    var fromPre = _extractNiseFallbackMeta(preEl ? preEl.textContent : '');
    var rawMeta = {
      thought: cardEl.getAttribute('data-hosp-thought') || fromPre.thought,
      outfit: cardEl.getAttribute('data-hosp-outfit') || fromPre.outfit
    };
    cardEl.innerHTML = buildCardMarkup(snap, rawMeta, assets, cdnBase);
    cardEl.setAttribute('data-hosp-hydrated', '1');
    return true;
  }

  function _samplePqrst(u) {
    if (u > 0.10 && u < 0.20) return -0.14 * Math.sin((u - 0.10) / 0.10 * Math.PI);
    if (u >= 0.24 && u < 0.27) return 0.18 * ((u - 0.24) / 0.03);
    if (u >= 0.27 && u < 0.305) return 0.18 - 1.18 * ((u - 0.27) / 0.035);
    if (u >= 0.305 && u < 0.34) return -1.0 + 1.38 * ((u - 0.305) / 0.035);
    if (u >= 0.34 && u < 0.37) return 0.38 * (1 - (u - 0.34) / 0.03);
    if (u >= 0.46 && u < 0.62) return -0.24 * Math.sin((u - 0.46) / 0.16 * Math.PI);
    return 0;
  }

  function _hudStylesText() {
    return ''
      + '.hosp-card-shell{position:relative;border-radius:12px;margin:10px 0 8px;font-size:12px;line-height:1.45;overflow:visible}'
      + '.hosp-card-shell[data-realm="fantasy"]{background:#0f1118;border:1px solid rgba(196,146,92,.44);color:#f0e5e7}'
      + '.hosp-card-shell[data-realm="modern"]{margin-top:24px;background:#eff5fa;border:1px solid #b4c6d6;color:#172536}'
      + '.hosp-clip-wrap{position:absolute;top:-20px;left:50%;transform:translateX(-50%);width:104px;height:43px;pointer-events:none;z-index:10}'
      + '.hosp-clip-img{width:100%;height:100%;object-fit:contain;display:block}'
      + '.hosp-bg-layer{position:absolute;inset:0;border-radius:inherit;overflow:hidden;pointer-events:none;z-index:0}'
      + '.hosp-bg-img{width:100%;height:100%;object-fit:cover;opacity:.92}'
      + '.hosp-bg-veil{position:absolute;inset:0;background:linear-gradient(180deg,rgba(8,9,14,.18),rgba(8,9,14,.36))}'
      + '.hosp-card-shell[data-realm="modern"] .hosp-bg-veil{background:linear-gradient(180deg,rgba(255,255,255,.12),rgba(206,222,235,.2))}'
      + '.hosp-corners{position:absolute;inset:0;pointer-events:none;z-index:7}'
      + '.hosp-f-corner,.hosp-m-corner{position:absolute;object-fit:contain}'
      + '.hosp-f-corner{width:48px;height:48px}.hosp-m-corner{width:40px;height:40px}'
      + '.tl{top:-2px;left:-2px}.tr{top:-2px;right:-2px;transform:scaleX(-1)}.bl{bottom:-2px;left:-2px;transform:scaleY(-1)}.br{bottom:-2px;right:-2px;transform:scale(-1,-1)}'
      + '.hosp-top,.hosp-grid,.hosp-rift-bar,.hosp-bot{position:relative;z-index:4}'
      + '.hosp-top{display:flex;justify-content:space-between;align-items:center;padding:12px 22px 8px;border-bottom:1px solid rgba(180,150,120,.2)}'
      + '.hosp-card-shell[data-realm="modern"] .hosp-top{padding-top:18px;border-bottom-color:rgba(152,176,196,.45)}'
      + '.hosp-seal{display:inline-block;padding:1px 8px;border-radius:4px;font-weight:700;margin-right:8px;background:rgba(214,69,80,.3);border:1px solid rgba(244,142,152,.5);color:#ffd6da}'
      + '.hosp-card-shell[data-realm="modern"] .hosp-seal{background:#1a3347;border-color:#305573;color:#7ee8d8;font-family:monospace}'
      + '.hosp-grid{display:grid;grid-template-columns:1.15fr 1fr;gap:12px;padding:11px 18px}'
      + '@media(max-width:600px){.hosp-grid{grid-template-columns:1fr}}'
      + '.hosp-col-l{display:flex;flex-direction:column;gap:8px;min-width:0}'
      + '.hosp-hero{display:flex;gap:10px;align-items:center}'
      + '.hosp-ava{width:46px;height:46px;border-radius:8px;display:flex;flex-direction:column;align-items:center;justify-content:center;flex-shrink:0;border:1px solid rgba(218,168,112,.5);background:rgba(38,12,18,.88);color:#ffe2e5}'
      + '.hosp-card-shell[data-realm="modern"] .hosp-ava{background:#eef4f9;border-color:#95afc4;color:#1e3a52}'
      + '.hosp-hero-tx{flex:1;min-width:0}.hosp-hero-t{display:flex;align-items:center;gap:6px;flex-wrap:wrap}'
      + '.hosp-outfit{opacity:.76;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}'
      + '.hosp-stage{margin-left:auto;padding:1px 8px;border-radius:99px;font-weight:600;border:1px solid rgba(240,174,118,.48);background:rgba(217,122,69,.2);color:#fbd0a5}'
      + '.hosp-stage.over{border-color:#ff5c72;background:rgba(235,52,78,.28);color:#ffa8b4}'
      + '.hosp-card-shell[data-realm="modern"] .hosp-stage{background:#e0eef8;border-color:#aac4d8;color:#264c68}'
      + '.hosp-card-shell[data-realm="modern"] .hosp-stage.over{background:#ffe2e6;border-color:#e11d48;color:#be123c}'
      + '.hosp-bond{padding:8px 10px;border-radius:8px;background:rgba(9,8,13,.6);border:1px solid rgba(218,174,120,.16)}'
      + '.hosp-card-shell[data-realm="modern"] .hosp-bond{background:rgba(255,255,255,.8);border-color:#c5d6e4}'
      + '.hosp-bond-hd,.hosp-bond-ft{display:flex;justify-content:space-between;align-items:center}.hosp-bond-hd b.over{color:#ff5568}'
      + '.hosp-bond-bar{height:11px;padding-right:28px;margin:6px 0 4px}.hosp-rail{position:relative;height:100%;border-radius:99px;background:#14101a;border:1px solid rgba(218,174,120,.24)}'
      + '.hosp-card-shell[data-realm="modern"] .hosp-rail{background:#dce6ef;border-color:#b5c8d8}'
      + '.hosp-fill{height:100%;border-radius:99px;background:linear-gradient(90deg,#8e3124,#eb4458,#ff9aa3)}'
      + '.hosp-card-shell[data-realm="modern"] .hosp-fill{background:linear-gradient(90deg,#2e6d94,#38b2ac,#5eead4)}'
      + '.hosp-stopper{position:absolute;right:-12px;top:50%;width:24px;height:34px;object-fit:contain;transform:translateY(-50%);z-index:6}'
      + '.hosp-stopper.broken{transform:translateY(-54%) rotate(15deg) scale(1.1);filter:drop-shadow(0 0 10px rgba(255,56,85,.95))}'
      + '.hosp-breach{position:absolute;left:100%;top:-2px;bottom:-2px;border-radius:0 99px 99px 0;background:linear-gradient(90deg,#ff2848,#ff6b7d,transparent);opacity:0}'
      + '.hosp-breach.active{opacity:1}'
      + '.hosp-mind-row{display:flex;gap:8px;align-items:stretch}'
      + '.hosp-mind{flex:1;padding:7px 10px;border-radius:8px;background:rgba(12,10,16,.64);border-left:3px solid #e04f5e}'
      + '.hosp-card-shell[data-realm="modern"] .hosp-mind{background:rgba(255,255,255,.86);border-left-color:#2f6c8f}'
      + '.hosp-vial{width:76px;flex-shrink:0;border-radius:8px;padding:5px;background:rgba(255,255,255,.88);border:1px solid #b8cddf;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}'
      + '.hosp-vial img{width:34px;height:40px;object-fit:contain}.hosp-vial.withheld{border-color:#e11d48;background:#fff1f3;color:#be123c}'
      + '.hosp-inst{border-radius:10px;padding:9px 11px;display:flex;flex-direction:column;justify-content:space-between}'
      + '.hosp-inst-f{background:radial-gradient(circle at 38% 48%,rgba(214,46,66,.22),rgba(8,8,13,.92));border:1px solid rgba(218,164,110,.32)}'
      + '.hosp-inst-m{background:linear-gradient(175deg,#091119,#050a0f);border:1px solid #22384c;color:#d8ecf8}'
      + '.hosp-inst-hd,.hosp-inst-ft,.hosp-ecg-nums{display:flex;justify-content:space-between;align-items:center}'
      + '.hosp-crys-row{display:flex;align-items:center;gap:10px}.hosp-crys-box{position:relative;width:108px;height:108px;flex-shrink:0}'
      + '.hosp-crys-img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}'
      + '.hosp-crys-meta{display:flex;flex-direction:column;gap:2px}.hosp-crys-meta strong{font-size:24px;font-family:monospace}'
      + '.hosp-mana-box{height:28px;border-radius:6px;background:#06050a;overflow:hidden;margin-top:4px}'
      + '.hosp-cvs-box{position:relative;height:78px;border-radius:6px;background:#03070b;border:1px solid rgba(78,240,212,.22);overflow:hidden;margin:4px 0}'
      + '.hosp-cvs-box canvas,.hosp-mana-box canvas{width:100%;height:100%;display:block}'
      + '.hosp-lbl-t,.hosp-lbl-b{position:absolute;left:6px;font-size:10px;font-family:monospace;opacity:.75}.hosp-lbl-t{top:3px;color:#7ee8d8}.hosp-lbl-b{bottom:3px;color:#7dd3fc}'
      + '.hosp-heart{color:#4ef0d4;margin-right:6px;font-size:16px}.hosp-led{display:inline-block;width:6px;height:6px;border-radius:50%;background:#4ef0d4;margin-right:5px}'
      + '.hosp-rift-bar{margin:0 18px 8px;padding:5px 10px;border-radius:6px;display:flex;justify-content:space-between;background:rgba(12,24,34,.92);border:1px solid rgba(78,240,212,.5);color:#9bf5e6}'
      + '.hosp-card-shell[data-realm="modern"] .hosp-rift-bar{background:rgba(36,12,20,.94);border-color:rgba(235,68,86,.6);color:#ffc2c9}'
      + '.hosp-bot{display:flex;justify-content:space-between;padding:7px 22px 8px;border-top:1px solid rgba(180,150,120,.16);opacity:.85}'
      + '#' + DOCK_ID + '{position:fixed;right:14px;bottom:14px;z-index:9990;max-width:440px;width:calc(100vw - 28px);font-size:12px}'
      + '.hosp-brass-vault{position:relative;border-radius:10px;background:#16110d;border:1px solid rgba(197,155,82,.64);color:#ebe2d3;overflow:hidden;box-shadow:0 10px 26px rgba(0,0,0,.46)}'
      + '.hosp-tray-bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.92;pointer-events:none}'
      + '.hosp-tray-scrim{position:absolute;inset:0;background:linear-gradient(90deg,rgba(16,10,6,.2),rgba(10,7,5,.65));pointer-events:none}'
      + '.hosp-vault-inner{position:relative;z-index:2}'
      + '.hosp-watch-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 12px;cursor:pointer}'
      + '.hosp-watch-row{display:flex;align-items:center;gap:10px;min-width:0}'
      + '.hosp-watch-dial{position:relative;flex-shrink:0}.hosp-watch-dial.sm{width:44px;height:44px}.hosp-watch-dial.lg{width:76px;height:76px}'
      + '.hosp-w-img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}.hosp-w-img.jam{opacity:0}'
      + '.hosp-brass-vault[data-watch="jammed"] .hosp-w-img.ok{opacity:.06}.hosp-brass-vault[data-watch="jammed"] .hosp-w-img.jam{opacity:1}'
      + '.hosp-watch-hands{position:absolute;inset:0;width:100%;height:100%}'
      + '.hosp-watch-copy{min-width:0}.hosp-watch-title{font-weight:700;color:#f4d898;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
      + '.hosp-watch-sub{opacity:.82;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
      + '.hosp-watch-body{display:flex;gap:12px;align-items:center;padding:10px 12px;border-top:1px solid rgba(197,155,82,.3)}'
      + '.hosp-watch-panel{flex:1;min-width:0;display:flex;flex-direction:column;gap:7px}'
      + '.hosp-watch-caps{display:flex;flex-wrap:wrap;gap:6px}'
      + '.hosp-brass-btn{border:1px solid rgba(218,178,104,.55);background:rgba(197,155,82,.22);color:#f8e9c6;padding:4px 9px;border-radius:6px;cursor:pointer;font-size:12px}'
      + '.hosp-watch-toast{color:#f4d898;min-height:16px}';
  }

  /**
   * 热插拔挂载独立怀表托盘 HUD + 楼层卡片活化器（先调旧实例 stop()，严禁顶层 return 死锁）
   * @param {Object} options { adapter, assets, cdnBase, documentRef, container }
   */
  function mountHud(options) {
    var opts = options || {};
    if (root.HOSP_ACTIVE_HUD && typeof root.HOSP_ACTIVE_HUD.stop === 'function') {
      root.HOSP_ACTIVE_HUD.stop();
    }

    var doc = opts.documentRef || (typeof document !== 'undefined' ? document : null);
    var adapter = opts.adapter || root.HOSP_ACTIVE_ADAPTER || null;
    var assets = opts.assets || root.HOSP_UI_ASSETS || {};
    var cdnBase = opts.cdnBase || '';
    var expanded = false;
    var lastToast = '';
    var rafId = null;
    var observer = null;
    var unsub = null;
    var dockEl = null;
    var styleEl = null;
    var stopped = false;

    function _renderDock(displayState) {
      if (!dockEl || stopped) return;
      var ds = displayState || (adapter && typeof adapter.getDisplayState === 'function' ? adapter.getDisplayState() : null);
      if (!ds) return;
      dockEl.innerHTML = buildWatchMarkup(ds, assets, cdnBase, expanded, lastToast);
    }

    function _scanCards() {
      if (!doc || typeof doc.querySelectorAll !== 'function') return;
      var nodes = doc.querySelectorAll('.hosp-card[data-hosp-snap]');
      for (var i = 0; i < nodes.length; i++) {
        hydrateCardElement(nodes[i], assets, cdnBase);
      }
    }

    function _startOscilloscopes() {
      if (!doc || typeof root.requestAnimationFrame !== 'function') return;
      var phase = 0;
      var manaT = 0;
      var tick = function () {
        if (stopped) return;
        phase = (phase + 0.018) % 1;
        manaT += 0.05;
        var ecgNodes = doc.querySelectorAll ? doc.querySelectorAll('.hosp-ecg-cvs') : [];
        for (var i = 0; i < ecgNodes.length; i++) {
          var cvs = ecgNodes[i];
          var ctx = cvs && cvs.getContext ? cvs.getContext('2d') : null;
          if (!ctx) continue;
          var w = cvs.width, h = cvs.height;
          ctx.fillStyle = '#03070b';
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = '#4ef0d4';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          for (var x = 0; x < w; x += 2) {
            var u = ((x / w) * 2.2 + phase) % 1;
            var y = 32 + _samplePqrst(u) * 20;
            if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        var manaNodes = doc.querySelectorAll ? doc.querySelectorAll('.hosp-mana-cvs') : [];
        for (var j = 0; j < manaNodes.length; j++) {
          var mc = manaNodes[j];
          var mctx = mc && mc.getContext ? mc.getContext('2d') : null;
          if (!mctx) continue;
          var mw = mc.width, mh = mc.height;
          mctx.fillStyle = '#06050a';
          mctx.fillRect(0, 0, mw, mh);
          mctx.strokeStyle = '#ea5262';
          mctx.lineWidth = 1.6;
          mctx.beginPath();
          for (var mx = 0; mx < mw; mx += 2) {
            var my = mh / 2 + Math.sin(mx * 0.06 - manaT) * 8 * Math.sin((mx / mw) * Math.PI);
            if (mx === 0) mctx.moveTo(mx, my); else mctx.lineTo(mx, my);
          }
          mctx.stroke();
        }
        rafId = root.requestAnimationFrame(tick);
      };
      rafId = root.requestAnimationFrame(tick);
    }

    function _onDockClick(ev) {
      var target = ev && ev.target;
      if (!target || typeof target.closest !== 'function') return;
      var actBtn = target.closest('[data-hosp-action]');
      if (actBtn && adapter && typeof adapter.runLocalAction === 'function') {
        var actType = actBtn.getAttribute('data-hosp-action');
        var res = adapter.runLocalAction(null, { type: actType });
        lastToast = res && res.toast ? res.toast : '';
        _renderDock();
        return;
      }
      if (target.closest('[data-hosp-toggle="watch"]')) {
        expanded = !expanded;
        _renderDock();
      }
    }

    // 全量 DOM 判空守卫：无头测试或非完整宿主环境中不抛异常
    if (doc && doc.head && doc.body) {
      var oldStyle = doc.getElementById ? doc.getElementById(STYLE_ID) : null;
      if (oldStyle && oldStyle.parentNode) oldStyle.parentNode.removeChild(oldStyle);
      styleEl = doc.createElement('style');
      styleEl.id = STYLE_ID;
      styleEl.textContent = _hudStylesText();
      doc.head.appendChild(styleEl);

      var oldDock = doc.getElementById ? doc.getElementById(DOCK_ID) : null;
      if (oldDock && oldDock.parentNode) oldDock.parentNode.removeChild(oldDock);
      dockEl = doc.createElement('div');
      dockEl.id = DOCK_ID;
      dockEl.addEventListener('click', _onDockClick);
      (opts.container || doc.body).appendChild(dockEl);

      _renderDock();
      _scanCards();
      _startOscilloscopes();

      if (typeof root.MutationObserver === 'function') {
        observer = new root.MutationObserver(function () { _scanCards(); });
        observer.observe(doc.body, { childList: true, subtree: true });
      }
    }

    if (adapter && typeof adapter.subscribe === 'function') {
      unsub = adapter.subscribe(function (ds) {
        _renderDock(ds);
        _scanCards();
      });
    }

    var handle = Object.freeze({
      refresh: function () { _renderDock(); _scanCards(); },
      stop: function () {
        stopped = true;
        if (rafId && typeof root.cancelAnimationFrame === 'function') {
          root.cancelAnimationFrame(rafId);
        }
        rafId = null;
        if (observer && typeof observer.disconnect === 'function') observer.disconnect();
        observer = null;
        if (typeof unsub === 'function') unsub();
        unsub = null;
        if (dockEl) {
          if (typeof dockEl.removeEventListener === 'function') dockEl.removeEventListener('click', _onDockClick);
          if (dockEl.parentNode) dockEl.parentNode.removeChild(dockEl);
        }
        if (styleEl && styleEl.parentNode) styleEl.parentNode.removeChild(styleEl);
        dockEl = null;
        styleEl = null;
      }
    });

    root.HOSP_ACTIVE_HUD = handle;
    return handle;
  }

  var api = Object.freeze({
    ADAPTER_READY: Boolean(ADAPTER_MOD),
    resolveAssetSrc: resolveAssetSrc,
    buildWatchMarkup: buildWatchMarkup,
    buildCardMarkup: buildCardMarkup,
    hydrateCardElement: hydrateCardElement,
    mountHud: mountHud
  });

  root.HOSP_APP_HUD = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
