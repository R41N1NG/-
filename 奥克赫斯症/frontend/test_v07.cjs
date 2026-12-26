/**
 * @module      test_v07
 * @updated     2026-12-25 17:58
 * @status      active
 * @reason      验收 v0.7 融合表现与发行就绪：r1/r2 现代气泡头像前向兼容切换与回退恢复、双侧资金与私人记录零剧透及 D70 开关、500 楼长聊前端性能与旧档兼容、作者控制台升级隔离及全量禁用词/防剧透扫描
 * @deps        encode_ui_assets.py, png_card_codec, build_ui_card, build_author_test_card
 * @provides    { runV07Tests }
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { performance } = require('node:perf_hooks');

const { decodePngCard } = require('../tools/asset_pipeline/png_card_codec.cjs');
const { OUT, CARD_BASENAME, LITE_CARD_BASENAME, OKHP_FILENAME } = require('./build_ui_card.cjs');
const { AUTHOR_CARD_BASENAME } = require('./build_author_test_card.cjs');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(__dirname, 'src');
const DIST = path.join(ROOT, 'card', 'dist');
const PYTHON = process.env.PYTHON || (process.platform === 'win32' ? 'py' : 'python3');

const SPOILER_RE = /奥克赫斯症|西幻|现代|两界通用|双界|另一世界|医院|病房|管床|守夜|昏迷|衰退|病程|退稿|退了稿|换界|切幕/;
const MODERN_CURRENCY_RE = /人民币|生活费|¥/;
const BANNED_RE = /极其|极度|彻底|臣服|献祭|近乎于|近乎|绝对|尽数|不可或缺|顺从|终极|神坛/;
const HTML_ESCAPE_RE = /<\/(?:script|style)|<script|<!--|-->/i;

const EXPECTED_A01_SHA256 = '9ccac8bf1409447788b8c8828a19c0801ca8e079008cce4860d1d794f5dddc55';
const EXPECTED_A011_SHA256 = '14895157f9151936b69e421e778fa99f032c3cf34f1266faba9007dee56816e4';

const UI_MODULES = [
  'okh_ui_shot.js',
  'okh_ui_scene.js',
  'okh_ui_parse.js',
  'okh_ui_assets.js',
  'okh_ui_host.js',
  'okh_ui_diary_runner.js',
  'okh_ui_stage.js',
  'okh_ui_extras.js',
  'okh_ui_watch.js',
  'okh_ui_zero.js',
  'okh_ui_mount.js'
];

function _sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function _sealR2Object(obj) {
  const raw = Buffer.from(JSON.stringify(obj), 'utf8');
  const out = Buffer.alloc(raw.length);
  let s = 0x6f6b6835 >>> 0;
  for (let i = 0; i < raw.length; i++) {
    s ^= (s << 13) >>> 0;
    s ^= (s >>> 17) >>> 0;
    s ^= (s << 5) >>> 0;
    s >>>= 0;
    out[i] = raw[i] ^ (s & 0xff);
  }
  return 'okh_sp2:' + out.toString('base64');
}

function _buildSyntheticBundle(includeR2Avatars) {
  const chars = [
    { code: 'c1', name: '妮丝', aliases: ['阿格莉·妮丝', '妮丝'], rank: '二阶正规法师', color: '#f7cf96', defaultEmo: 'smile', pairScale: 0.92, initBond: 85, bondTrack: 'kin', outfit: '象牙白连衣裙', gear: '法杖', vitalLabel: '魔力与体感', vitalState: '魔力充盈', vitalDesc: '运转平稳。', initRecords: ['初始笔记'] },
    { code: 'c2', name: '伊丝娜', aliases: ['伊丝娜'], rank: '三阶精锐斥候', color: '#ffaca5', defaultEmo: 'smirk', pairScale: 1, initBond: 62, bondTrack: 'peer', outfit: '皮风衣', gear: '小皮包', vitalLabel: '体能与感知', vitalState: '轻捷敏锐', vitalDesc: '状态良好。', initRecords: [] },
    { code: 'c3', name: '奥罗拉', aliases: ['奥罗拉'], rank: '二阶正规牧师', color: '#a6d6ff', defaultEmo: 'smile', pairScale: 1, initBond: 65, bondTrack: 'peer', outfit: '牧师长裙', gear: '手账', vitalLabel: '神术与气息', vitalState: '温和充沛', vitalDesc: '平稳。', initRecords: [] },
    { code: 'c4', name: '古兰', aliases: ['古兰'], rank: '四阶重剑宗师', color: '#d8bfff', defaultEmo: 'neutral', pairScale: 1.035, initBond: 82, bondTrack: 'mentor', outfit: '黑金战裙', gear: '重剑', vitalLabel: '体魄与剑息', vitalState: '沉凝渊渟', vitalDesc: '沉稳。', initRecords: [] }
  ];
  const r1Avatars = {
    c1: { smile: 'data:image/webp;base64,R1_C1_SMILE', pout: 'data:image/webp;base64,R1_C1_POUT' },
    c2: { smirk: 'data:image/webp;base64,R1_C2_SMIRK', listen: 'data:image/webp;base64,R1_C2_LISTEN' },
    c3: { smile: 'data:image/webp;base64,R1_C3_SMILE' },
    c4: { neutral: 'data:image/webp;base64,R1_C4_NEUTRAL' }
  };
  const r2Payload = {
    schema: 'okh_r2_visual_v3',
    transparentPoses: true,
    defaultScene: 's14',
    userRank: '管床医师 · 课题组成员',
    moneyLabel: '个人生活费',
    moneyUnit: '元',
    moneySub: '个人日常可用生活费（人民币元）· 简餐约 25 元 / 两人便饭约 100 元',
    defaultR2Money: 8600,
    charOverrides: {
      c1: { rank: '数理系休学优等生', relation: '妹妹 · 第七特护病房' },
      c2: { rank: '夜班检验技师', relation: '院区同事 · 检验科' },
      c3: { rank: '特护病区护士长', relation: '院区同事 · 特护病区' },
      c4: { rank: '课题组主任 · 医学教授', relation: '导师 · 课题组上司' }
    },
    sceneDefs: {
      s14: { id: 's14', realm: 'r2', place: '第七特护病房', period: '深秋', label: '特护区', dialTime: '10:15', outdoor: false, snow: false, night: false, focus: 48, inlay: 'i14', tile: 't14', tint: 'rgba(22,34,52,.28)', rim: 'none', rimA: 0.2, activity: '病房陪护', weather: '深秋微凉', todo: '核对笔记', glow: null, pattern: '病房|病床' }
    },
    scenes: { s14: 'data:image/webp;base64,R2_BG_S14' },
    inlays: { i14: 'data:image/webp;base64,R2_INLAY_I14' },
    tiles: { t14: 'data:image/webp;base64,R2_TILE_T14' },
    poses: {
      c1: { daily: 'data:image/webp;base64,R2_POSE_C1' },
      c2: { daily: 'data:image/webp;base64,R2_POSE_C2' },
      c3: { daily: 'data:image/webp;base64,R2_POSE_C3' },
      c4: { daily: 'data:image/webp;base64,R2_POSE_C4' }
    },
    poseActions: { c1: { daily: '安静听着' } }
  };
  if (includeR2Avatars) {
    r2Payload.avatars = {
      c1: { smile: 'data:image/webp;base64,R2_C1_SMILE', pout: 'data:image/webp;base64,R2_C1_POUT' },
      c2: { smirk: 'data:image/webp;base64,R2_C2_SMIRK', listen: 'data:image/webp;base64,R2_C2_LISTEN' },
      c3: { smile: 'data:image/webp;base64,R2_C3_SMILE' },
      c4: { neutral: 'data:image/webp;base64,R2_C4_NEUTRAL' }
    };
  }
  return {
    schema: 'frost_ui_assets_v3',
    packMode: 'full',
    packId: 'frost_pack_v1',
    defaultScene: 's01',
    chars: chars,
    emoAlias: {
      c1: { smile: 'smile', 微笑: 'smile', pout: 'pout', 赌气: 'pout' },
      c2: { smirk: 'smirk', 坏笑: 'smirk', listen: 'listen', 竖耳: 'listen' },
      c3: { smile: 'smile', 微笑: 'smile' },
      c4: { neutral: 'neutral', 平静: 'neutral' }
    },
    poseOfEmo: { c1: { smile: 'daily', pout: 'displeased' }, c2: { smirk: 'playful', listen: 'serious' }, c3: { smile: 'daily' }, c4: { neutral: 'daily' } },
    poseActions: { c1: { daily: '含笑听着' } },
    poses: { c1: { daily: 'data:image/webp;base64,R1_POSE_C1' }, c2: { daily: 'data:image/webp;base64,R1_POSE_C2' }, c3: { daily: 'data:image/webp;base64,R1_POSE_C3' }, c4: { daily: 'data:image/webp;base64,R1_POSE_C4' } },
    outfitPoses: { c1: { winter: { daily: 'data:image/webp;base64,R1_WINTER_C1' } } },
    outfitPoseActions: {},
    outfitDescs: { c1: { winter: '霜叶谷冬装' } },
    avatars: r1Avatars,
    watch: { shell: 'data:image/webp;base64,W_SHELL', charm: 'data:image/webp;base64,W_CHARM' },
    watchFit: {},
    scenes: { s01: 'data:image/webp;base64,R1_BG_S01' },
    inlays: { i01: 'data:image/webp;base64,R1_INLAY_I01' },
    tiles: {},
    decor: { grain: 'data:image/jpeg;base64,GRAIN', leaf: 'data:image/svg+xml;base64,LEAF' },
    zero: null,
    sealedR2: _sealR2Object(r2Payload)
  };
}

function _createRichDom() {
  const byId = new Map();
  function mkClassList() {
    const set = new Set();
    return {
      add: function () { for (let i = 0; i < arguments.length; i++) set.add(arguments[i]); },
      remove: function () { for (let i = 0; i < arguments.length; i++) set.delete(arguments[i]); },
      toggle: function (k, force) {
        if (force === undefined) { if (set.has(k)) { set.delete(k); return false; } set.add(k); return true; }
        if (force) set.add(k); else set.delete(k);
        return Boolean(force);
      },
      contains: function (k) { return set.has(k); }
    };
  }
  function mkStyle() {
    const props = {};
    return {
      cssText: '',
      backgroundImage: '',
      transform: '',
      width: '',
      display: '',
      setProperty: function (k, v) { props[k] = String(v); },
      removeProperty: function (k) { delete props[k]; },
      getPropertyValue: function (k) { return props[k] || ''; }
    };
  }
  function _matchesSimple(el, sel) {
    const s = sel.trim();
    if (!s) return false;
    if (s.startsWith('.')) {
      const m = /^\.([A-Za-z0-9_-]+)(?:\[([^\]]+)\])?$/.exec(s);
      if (m) {
        const clsList = String(el.className || '').split(/\s+/);
        if (!clsList.includes(m[1]) && !el.classList.contains(m[1])) return false;
        if (m[2]) return el.attrs[m[2]] !== undefined;
        return true;
      }
    }
    if (s === 'details[open]') return el.tagName === 'DETAILS' && Boolean(el.open);
    if (s === 'details') return el.tagName === 'DETAILS';
    if (s === 'img.on') return el.tagName === 'IMG' && el.classList.contains('on');
    return false;
  }
  function _collectAll(node, pred, acc) {
    for (let i = 0; i < node.children.length; i++) {
      const ch = node.children[i];
      if (pred(ch)) acc.push(ch);
      _collectAll(ch, pred, acc);
    }
    return acc;
  }
  function mkEl(tag) {
    const listeners = {};
    const el = {
      nodeType: 1,
      tagName: String(tag || 'div').toUpperCase(),
      _id: '',
      className: '',
      _text: '',
      innerHTML: '',
      value: '',
      type: '',
      hidden: false,
      open: false,
      checked: false,
      disabled: false,
      src: '',
      alt: '',
      scrollTop: 0,
      scrollHeight: 200,
      clientHeight: 200,
      offsetParent: {},
      isConnected: true,
      dataset: {},
      attrs: {},
      style: mkStyle(),
      classList: mkClassList(),
      children: [],
      parentNode: null,
      get firstChild() { return el.children[0] || null; },
      get nextSibling() {
        if (!el.parentNode) return null;
        const idx = el.parentNode.children.indexOf(el);
        return (idx >= 0 && idx + 1 < el.parentNode.children.length) ? el.parentNode.children[idx + 1] : null;
      },
      set id(v) {
        if (el._id) byId.delete(el._id);
        el._id = String(v || '');
        if (el._id) byId.set(el._id, el);
      },
      get id() { return el._id; },
      set textContent(v) { el._text = String(v === undefined || v === null ? '' : v); },
      get textContent() {
        if (el.children.length === 0) return el._text;
        return el._text + el.children.map(function (c) { return c.textContent; }).join('');
      },
      appendChild: function (c) { c.parentNode = el; el.children.push(c); return c; },
      append: function () { for (let i = 0; i < arguments.length; i++) el.appendChild(arguments[i]); },
      insertBefore: function (n, ref) {
        if (n.parentNode) n.parentNode.children = n.parentNode.children.filter(function (x) { return x !== n; });
        n.parentNode = el;
        const idx = el.children.indexOf(ref);
        if (idx >= 0) el.children.splice(idx, 0, n);
        else el.children.push(n);
        return n;
      },
      replaceChildren: function () {
        el.children.forEach(function (c) { c.parentNode = null; });
        el.children.length = 0;
      },
      remove: function () {
        if (el._id) byId.delete(el._id);
        if (el.parentNode) el.parentNode.children = el.parentNode.children.filter(function (c) { return c !== el; });
        el.parentNode = null;
      },
      setAttribute: function (k, v) { el.attrs[k] = String(v); },
      getAttribute: function (k) { return Object.prototype.hasOwnProperty.call(el.attrs, k) ? el.attrs[k] : null; },
      removeAttribute: function (k) { delete el.attrs[k]; },
      querySelectorAll: function (sel) { return _collectAll(el, function (c) { return _matchesSimple(c, sel); }, []); },
      querySelector: function (sel) { return el.querySelectorAll(sel)[0] || null; },
      closest: function () { return null; },
      getBoundingClientRect: function () { return { top: 0, bottom: 80, height: 80, left: 0, right: 320, width: 320 }; },
      focus: function () {},
      addEventListener: function (t, fn) { (listeners[t] = listeners[t] || []).push(fn); },
      removeEventListener: function (t, fn) { listeners[t] = (listeners[t] || []).filter(function (f) { return f !== fn; }); },
      dispatchEvent: function (ev) {
        (listeners[ev.type] || []).forEach(function (fn) { fn(ev); });
        if (ev.type === 'click' && typeof el.onclick === 'function') el.onclick(ev);
      },
      click: function () { el.dispatchEvent({ type: 'click', target: el }); }
    };
    return el;
  }
  const htmlEl = mkEl('html');
  const headEl = mkEl('head');
  const bodyEl = mkEl('body');
  const chatEl = mkEl('div');
  chatEl.id = 'chat';
  bodyEl.appendChild(chatEl);
  const docListeners = {};
  const doc = {
    documentElement: htmlEl,
    head: headEl,
    body: bodyEl,
    hidden: false,
    createElement: mkEl,
    getElementById: function (id) { return byId.get(id) || null; },
    querySelectorAll: function (sel) { return bodyEl.querySelectorAll(sel); },
    querySelector: function (sel) { return bodyEl.querySelector(sel); },
    addEventListener: function (t, fn) { (docListeners[t] = docListeners[t] || []).push(fn); },
    removeEventListener: function (t, fn) { docListeners[t] = (docListeners[t] || []).filter(function (f) { return f !== fn; }); }
  };
  return { doc: doc, chatEl: chatEl, mkEl: mkEl };
}

function _visibleTextTree(node) {
  if (!node || node.hidden) return '';
  if (!node.children || !node.children.length) return node._text || '';
  return (node._text || '') + node.children.map(_visibleTextTree).join('\n');
}

function _findButtons(node, acc) {
  const out = acc || [];
  if (!node) return out;
  if (node.tagName === 'BUTTON') out.push(node);
  (node.children || []).forEach(function (c) { _findButtons(c, out); });
  return out;
}

function _testGroup1Pipeline() {
  const tmpDir = path.join(ROOT, 'dist-tmp', 'v07_test_r2bub');
  const sampleWebp = path.join(ROOT, 'assets', '气泡头像', '西幻', '妮丝', 'WebP', 'neutral.webp');
  assert.ok(fs.existsSync(sampleWebp), '缺少西幻样本 WebP');
  const westIdx = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', '气泡头像', '西幻', '四人索引.json'), 'utf8'));
  const sampleBuf = fs.readFileSync(sampleWebp);

  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });
  try {
    // 构造 95 非特殊 + 12 特殊（共 107 项）的合成现代索引以验证跳过 group=="特殊" 与零明文剧透
    const synthChars = westIdx.characters.map(function (ch) {
      const webpDir = path.join(tmpDir, ch.name, 'WebP');
      fs.mkdirSync(webpDir, { recursive: true });
      const exprs = ch.expressions.map(function (ex) {
        const relWebp = ch.name + '/WebP/' + ex.key + '.webp';
        fs.writeFileSync(path.join(tmpDir, relWebp), sampleBuf);
        return Object.assign({}, ex, { webp: relWebp, png: '' });
      });
      return { name: ch.name, count: exprs.length, expressions: exprs };
    });
    fs.writeFileSync(path.join(tmpDir, '四人索引.json'), JSON.stringify({ world: '现代', total: 107, characters: synthChars }), 'utf8');

    const pyCode = [
      'import json, sys',
      'from pathlib import Path',
      'sys.path.insert(0, str(Path(sys.argv[1])))',
      'import encode_ui_assets as enc',
      'empty_avas = enc._load_r2_avatars(Path(sys.argv[2]) / "nonexistent")',
      'sealed_full, st_full = enc._build_r2_sealed_payload(Path(sys.argv[2]))',
      'print(json.dumps({"emptyCount": len(empty_avas), "full": st_full, "fullHasSpoiler": ("第七特护病房" in sealed_full or "人民币" in sealed_full or "data:image/webp" in sealed_full or "okh_r2_visual" in sealed_full), "prefixOk": sealed_full.startswith("okh_sp2:")}))'
    ].join('\n');
    const out = execFileSync(PYTHON, ['-c', pyCode, path.join(ROOT, 'tools', 'asset_pipeline'), tmpDir], { encoding: 'utf8' });
    const parsed = JSON.parse(out.trim());
    assert.equal(parsed.emptyCount, 0, '缺失现代气泡头像目录时须优雅留空且不阻塞构建');
    assert.equal(parsed.full.r2Avatars, 95, '存在现代气泡头像索引时须精准编码 95 张并跳过特殊组');
    assert.equal(parsed.fullHasSpoiler, false, '含 95 张头像的密封载荷不得泄露明文剧透词或 data:image/webp');
    assert.equal(parsed.prefixOk, true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
  console.log('1/6 encode_ui_assets.py 前向兼容 95 张现代气泡头像密封与无目录优雅降级校验通过');
}

function _mountFullUiSandbox(bundle, stateMock) {
  const { doc, chatEl, mkEl } = _createRichDom();
  const mes0 = mkEl('div');
  mes0.className = 'mes';
  mes0.setAttribute('mesid', '0');
  const txt0 = mkEl('div');
  txt0.className = 'mes_text';
  const line0 = mkEl('span');
  line0.className = 'okh-line custom-okh-line';
  line0.setAttribute('data-who', 'c1');
  line0.setAttribute('data-emo', '微笑');
  line0.textContent = '妮丝：“哥哥，往左边一点。”';
  txt0.appendChild(line0);
  mes0.appendChild(txt0);
  chatEl.appendChild(mes0);

  const busHandlers = {};
  const rafQueue = [];
  const fakeEventSource = {
    on: function (k, fn) { (busHandlers[k] = busHandlers[k] || []).push(fn); },
    removeListener: function (k, fn) { busHandlers[k] = (busHandlers[k] || []).filter(function (f) { return f !== fn; }); },
    emit: function (k, arg) { (busHandlers[k] || []).slice().forEach(function (fn) { fn(arg); }); }
  };
  const chatArr = [{ name: '霜叶谷的初雪', is_user: false, mes: '妮丝：[微笑]“哥哥，往左边一点。”', swipes: ['妮丝：[微笑]“哥哥，往左边一点。”'], swipe_id: 0 }];
  const fakeWin = {
    document: doc,
    innerWidth: 1280,
    innerHeight: 800,
    matchMedia: function () { return { matches: false, addEventListener: function () {}, removeEventListener: function () {} }; },
    localStorage: { _m: {}, getItem: function (k) { return Object.prototype.hasOwnProperty.call(this._m, k) ? this._m[k] : null; }, setItem: function (k, v) { this._m[k] = String(v); }, removeItem: function (k) { delete this._m[k]; } },
    requestAnimationFrame: function (fn) { rafQueue.push(fn); return rafQueue.length; },
    cancelAnimationFrame: function () {},
    setTimeout: function (fn) { fn(); return 1; },
    clearTimeout: function () {},
    setInterval: function () { return 1; },
    clearInterval: function () {},
    addEventListener: function () {},
    removeEventListener: function () {},
    dispatchEvent: function () {},
    CustomEvent: function (t, init) { this.type = t; this.detail = init && init.detail; },
    Event: function (t) { this.type = t; },
    MutationObserver: function () { return { observe: function () {}, disconnect: function () {} }; },
    SillyTavern: {
      getContext: function () {
        return {
          characterId: 0,
          chatId: 'v07_sandbox_chat',
          name1: '哥哥',
          chat: chatArr,
          chatMetadata: {},
          characters: [{ name: '霜叶谷的初雪', data: { extensions: { okh_ui: { version: '1.1.0', packMode: 'full', assets: bundle } } } }],
          eventSource: fakeEventSource,
          eventTypes: { CHAT_CHANGED: 'CHAT_CHANGED', MESSAGE_RECEIVED: 'MESSAGE_RECEIVED', MESSAGE_SWIPED: 'MESSAGE_SWIPED', MESSAGE_EDITED: 'MESSAGE_EDITED', MESSAGE_DELETED: 'MESSAGE_DELETED' },
          setExtensionPrompt: function () {}
        };
      }
    },
    __OKH_STATE__: stateMock
  };
  fakeWin.window = fakeWin;
  fakeWin.parent = fakeWin;

  const sandbox = {
    window: fakeWin,
    document: doc,
    OKH: { CSS: '/* base */' },
    Object: Object, Array: Array, String: String, Number: Number, Boolean: Boolean,
    RegExp: RegExp, Math: Math, Set: Set, Map: Map, Promise: Promise, JSON: JSON, Date: Date,
    Uint8Array: Uint8Array, TextDecoder: TextDecoder, encodeURIComponent: encodeURIComponent
  };
  vm.createContext(sandbox);
  for (const mod of UI_MODULES) {
    vm.runInContext(fs.readFileSync(path.join(SRC, mod), 'utf8'), sandbox, { filename: mod });
  }
  sandbox.OKH.mount();

  function flushFrames() {
    let guard = 0;
    while (rafQueue.length && guard < 12) {
      const fn = rafQueue.shift();
      fn();
      guard++;
    }
  }
  return { fakeWin: fakeWin, doc: doc, bus: fakeEventSource, flushFrames: flushFrames, OKH: sandbox.OKH };
}

async function _testGroup2And3DualRealmWatch() {
  let curRealm = 'r1';
  let curAct = 1;
  let diaryAutoPrewrite = true;
  let diaryToggleCalls = 0;
  let diaryReadWriteCalls = 0;

  // ── 组 2：r1 <-> r2 现代气泡头像切换、CSS 同步刷新与回退恢复（含无现代头像优雅降级） ──
  const stateV06 = {
    version: '1.1.0',
    getFloorState: function () { return { _act: curAct, _realm: curRealm, _route: { closing: false } }; },
    getUiOverlay: function () {
      if (curRealm === 'r2') {
        return {
          silver: 1140,
          economy: { realm: 'r2', rmb: 8600, rmbCents: 860000, moneyText: '8,600 元', specialFunds: [], lastDeltaText: '−100 元 两人便饭', note: '个人日常可用生活费（人民币元）' }
        };
      }
      return {
        silver: 1140,
        economy: {
          realm: 'r1',
          silver: 1140,
          moneyText: '11 金 40 银',
          specialFunds: [{ id: 'sf_lab', label: '学院晶材专款', balance: 300, balanceText: '3 金 00 银', purpose: '限定采买高纯度导魔晶片' }],
          lastDeltaText: '−60 银 空白留影晶片',
          note: '兄妹共用钱袋（1 金兑 100 银）'
        }
      };
    },
    getEconomySummary: function (id) { return this.getUiOverlay(id).economy; },
    listVisibleDiary: function (opts) {
      // 混入跨场域与未揭示角色页，验证前端二次防御过滤
      return {
        realm: curRealm,
        autoPrewrite: diaryAutoPrewrite,
        pages: [
          { id: 'p_r1_c1', who: 'c1', realm: 'r1', carrier: '法术笔记夹页', dateText: '霜月十二日', title: '霜叶谷试拍顺手记', content: '今天借高纯度冰晶稳住了倒数三秒。', read: true },
          { id: 'p_r1_c2', who: 'c2', realm: 'r1', carrier: '留影短注', dateText: '霜月十二日', title: '未揭示角色不应显示', content: '未出场同伴条目', read: true },
          { id: 'p_r2_c1', who: 'c1', realm: 'r2', carrier: '病房演算本', dateText: '深秋十月', title: '今天削了苹果', content: '今天他留下来削了一个苹果。', read: true }
        ],
        pendingCount: 1,
        materialCount: 3
      };
    },
    setDiaryAutoPrewrite: function (flag) {
      diaryToggleCalls++;
      diaryAutoPrewrite = Boolean(flag);
      return { ok: true, autoPrewrite: diaryAutoPrewrite, status: 'updated' };
    },
    listVisibleMemories: function () { return { items: [], canUndo: false }; },
    getBookmarks: function () { return []; }
  };

  async function settle(envRef) {
    for (let i = 0; i < 4; i++) await Promise.resolve();
    envRef.flushFrames();
  }
  function clickTab(dockEl, label) {
    const btn = _findButtons(dockEl).find(function (b) { return b.getAttribute('aria-label') === label; });
    assert.ok(btn, '缺少怀表页签按钮: ' + label);
    btn.click();
  }

  // 先验：无现代气泡头像时的优雅降级（不报错、沿用西幻头像）
  const envNoR2Ava = _mountFullUiSandbox(_buildSyntheticBundle(false), stateV06);
  await settle(envNoR2Ava);
  curRealm = 'r2'; curAct = 2;
  envNoR2Ava.fakeWin.__OKH_UI__.refresh();
  envNoR2Ava.flushFrames();
  const styleNoR2 = envNoR2Ava.doc.getElementById('okh-ui-style').textContent;
  assert.ok(styleNoR2.includes('R1_C1_SMILE'), '无现代气泡头像时切入 r2 须优雅沿用既有西幻头像');
  envNoR2Ava.fakeWin.__OKH_UI__.stop();

  // 再验：含现代气泡头像时 r1 -> r2 -> 换版/删楼回退 r1 全链路
  curRealm = 'r1'; curAct = 1;
  const env = _mountFullUiSandbox(_buildSyntheticBundle(true), stateV06);
  await settle(env);

  const styleEl = env.doc.getElementById('okh-ui-style');
  assert.ok(styleEl && styleEl.textContent.includes('R1_C1_SMILE'), 'r1 动态 CSS 须指向西幻头像');
  assert.equal(styleEl.textContent.includes('R2_C1_SMILE'), false, 'r1 动态 CSS 严禁泄露现代头像');

  // ── 组 3A：r1 资金、专项款、私人记录零剧透与 D70 开关 ──
  const dock = env.doc.getElementById('okh-dock');
  clickTab(dock, '自身');
  const r1SelfText = _visibleTextTree(dock);
  assert.ok(r1SelfText.includes('共同旅费') && r1SelfText.includes('11 金 40 银'), 'r1 须显示共同旅费，实测: ' + r1SelfText.slice(0, 300));
  assert.ok(r1SelfText.includes('学院晶材专款') && r1SelfText.includes('3 金 00 银'), 'r1 须显示独立专项款摘要');
  assert.ok(r1SelfText.includes('北境旅途常见物价参照'), 'r1 须保留北境物价表');
  assert.doesNotMatch(r1SelfText, /人民币|生活费|8,600 元/, '第一幕 r1 严禁露出任何现代货币');

  clickTab(dock, '收藏');
  const r1AlbumText = _visibleTextTree(dock);
  assert.doesNotMatch(r1AlbumText, /病房演算本|今天削了苹果/, '第一幕 r1 严禁露出 r2 私人记录页');
  assert.ok(r1AlbumText.includes('霜叶谷试拍顺手记'), 'r1 须显示已揭示的 r1 私人记录页');
  assert.equal(r1AlbumText.includes('未揭示角色不应显示'), false, '未揭示同伴记录页不得提前露出');

  // 点击 D70「关闭日记自动预写」开关并核验保留既有页与素材
  const toggleBtn = _findButtons(dock).find(function (b) { return b.textContent === '关闭日记自动预写'; });
  assert.ok(toggleBtn, '怀表收藏栏须提供「关闭日记自动预写」开关');
  toggleBtn.click();
  env.flushFrames();
  assert.equal(diaryToggleCalls, 1);
  assert.equal(diaryAutoPrewrite, false, '点击后须同步关闭后台自动预写');
  assert.equal(toggleBtn.textContent, '开启日记自动预写');
  assert.ok(_visibleTextTree(dock).includes('霜叶谷试拍顺手记'), 'D70 关闭自动预写后已有记录页须完整保留');
  assert.equal(diaryReadWriteCalls, 0, '翻阅与浏览私人记录须零额外写盘');

  // ── 组 2B & 3B：切入 r2 后对白气泡 CSS 同步换为现代头像 + 显示哥哥个人生活费（元） ──
  curRealm = 'r2'; curAct = 2;
  env.fakeWin.__OKH_UI__.refresh();
  env.flushFrames();
  assert.ok(styleEl.textContent.includes('R2_C1_SMILE') && styleEl.textContent.includes('R2_C2_LISTEN'), 'r2 时 _injectStyle 须立即将对白气泡 CSS 刷新为现代头像');
  assert.equal(styleEl.textContent.includes('R1_C1_SMILE'), false, 'r2 现代头像生效后不应残留西幻头像规则');
  clickTab(dock, '自身');
  const r2SelfText = _visibleTextTree(dock);
  assert.ok(r2SelfText.includes('个人生活费') && r2SelfText.includes('8,600 元'), '进入 r2 后须显示哥哥个人生活费（人民币元）');
  assert.equal(r2SelfText.includes('北境旅途常见物价参照'), false, 'r2 须隐藏北境物价表');
  clickTab(dock, '收藏');
  const r2AlbumText = _visibleTextTree(dock);
  assert.ok(r2AlbumText.includes('今天削了苹果'), 'r2 须展示 r2 已揭示记录页');
  assert.equal(r2AlbumText.includes('霜叶谷试拍顺手记'), false, 'r2 须按场域隔离不混入 r1 记录页');

  // ── 组 2C & 3C：换版 / 删楼回退回 r1：气泡 CSS、资金与记录立即复原零残留 ──
  curRealm = 'r1'; curAct = 1;
  env.bus.emit('MESSAGE_SWIPED', 0);
  env.flushFrames();
  assert.ok(styleEl.textContent.includes('R1_C1_SMILE'), '换版回退 r1 后气泡 CSS 须立即切回西幻头像');
  assert.equal(styleEl.textContent.includes('R2_C1_SMILE'), false, '换版回退 r1 后杜绝现代头像残留');
  clickTab(dock, '自身');
  const backR1Self = _visibleTextTree(dock);
  assert.ok(backR1Self.includes('共同旅费') && backR1Self.includes('11 金 40 银'));
  assert.doesNotMatch(backR1Self, /个人生活费|8,600 元/, '回退 r1 后不得残留现代货币');
  clickTab(dock, '收藏');
  assert.equal(_visibleTextTree(dock).includes('今天削了苹果'), false, '回退 r1 后不得残留 r2 记录页');
  env.fakeWin.__OKH_UI__.stop();

  // ── 组 3D：后端无 v0.6 接口时的优雅降级 ──
  curRealm = 'r1'; curAct = 1;
  const legacyEnv = _mountFullUiSandbox(_buildSyntheticBundle(false), null);
  await settle(legacyEnv);
  const legacyDock = legacyEnv.doc.getElementById('okh-dock');
  clickTab(legacyDock, '收藏');
  const diaryFoldLegacy = legacyDock.querySelector('.okh-diary-fold');
  assert.ok(diaryFoldLegacy && diaryFoldLegacy.hidden === true, '后端未就绪时私人记录面板须优雅隐藏且不报错');
  clickTab(legacyDock, '自身');
  assert.ok(_visibleTextTree(legacyDock).includes('12 金 00 银'), '后端未就绪时共同旅费默认基线仍正常展示');
  legacyEnv.fakeWin.__OKH_UI__.stop();
  console.log('2/6 & 3/6 r1<->r2 现代气泡头像切换与回退恢复、双侧资金/专项款、私人记录零剧透及 D70 开关核验通过');
}

function _testGroup4LongChatAndLegacyCompat() {
  const sandbox = { OKH: {}, Object: Object, Array: Array, String: String, Number: Number, Boolean: Boolean, RegExp: RegExp, Math: Math, Set: Set, Map: Map, encodeURIComponent: encodeURIComponent };
  vm.createContext(sandbox);
  for (const mod of ['okh_ui_shot.js', 'okh_ui_scene.js', 'okh_ui_parse.js', 'okh_ui_assets.js']) {
    vm.runInContext(fs.readFileSync(path.join(SRC, mod), 'utf8'), sandbox, { filename: mod });
  }
  const OKH = sandbox.OKH;
  const assets = OKH.assets.createAssetIndex(_buildSyntheticBundle(false), null);

  // 合成 500 楼长聊
  const rawChat = [];
  for (let i = 0; i < 500; i++) {
    if (i % 2 === 1) {
      rawChat.push({ name: '哥哥', is_user: true, mes: '第 ' + i + ' 楼：继续沿山道前行，顺手整整行囊。' });
    } else {
      const place = (i % 4 === 0) ? '霜叶谷·谷底松林空地' : '谷口驿镇·石木旅店大堂';
      const msg = '🕰 起：霜月十二日 09:42 ｜ ' + place + ' → 止：霜月十二日 10:05 ｜ ' + place + '\n' +
        '妮丝：[微笑]“第 ' + i + ' 楼的记录也写得很清楚呢。”\n' +
        (i === 498 ? '<Memory><!--\n#角色状态\n[阿格莉·妮丝]|好感度:88\n#物品追踪\n[霜叶谷延时留影晶片]|持有者：妮丝|状态：已封存成片\n--></Memory>' : '');
      rawChat.push({ name: '霜叶谷的初雪', is_user: false, mes: msg, swipes: [msg], swipe_id: 0 });
    }
  }

  const t0 = performance.now();
  const snaps = rawChat.map(function (m) { return OKH.parse.parseFloorSnapshot(m.mes, Boolean(m.is_user), assets.speakerCodeOf); });
  const sources = rawChat.map(OKH.parse.bondSource);
  const agg500 = OKH.parse.aggregateTimelineState({
    floorSnaps: snaps,
    sources: sources,
    readIdx: 499,
    revealedIdx: 499,
    sceneObj: OKH.scene.getScene('s01', 'r1'),
    assets: assets,
    mvu: { silver: 1080, bonds: { c1: 88 }, bondAt: { c1: 498 }, crystal: { status: 'sealed', at: 2 } },
    moneyText: '10 金 80 银',
    playerName: '哥哥',
    revealedChars: ['c1', 'c2']
  });
  const totalMs = performance.now() - t0;
  assert.ok(totalMs < 600, '500 楼长聊前端解析汇总耗时过高: ' + totalMs.toFixed(2) + ' ms');
  assert.equal(agg500.charStates.c1.bond, 88);
  assert.equal(agg500.items.filter(function (it) { return /留影晶片/.test(it.name); }).length, 1);

  // 增量单楼复算耗时校验
  const tInc0 = performance.now();
  OKH.parse.parseFloorSnapshot(rawChat[498].mes, false, assets.speakerCodeOf);
  OKH.parse.aggregateTimelineState({
    floorSnaps: snaps, sources: sources, readIdx: 499, revealedIdx: 499,
    sceneObj: OKH.scene.getScene('s02', 'r1'), assets: assets, mvu: { silver: 1080 }, moneyText: '10 金 80 银', playerName: '哥哥', revealedChars: ['c1']
  });
  const incMs = performance.now() - tInc0;
  assert.ok(incMs < 80, '500 楼增量汇总耗时过高: ' + incMs.toFixed(2) + ' ms');

  // 旧档兼容：0.4.0-a08 / 0.5.0-b04 / 0.8.0-v05 / 纯文本无变量覆盖层均无报错无重置
  const legacyOverlays = [
    { name: '0.4.0-a08', mvu: { silver: 1140, crystal: { status: 'sealed', at: 2, swipe: 0 } } },
    { name: '0.5.0-b04', mvu: { silver: 1096, todos: ['看海之约'], watchState: '表壳微温' } },
    { name: '0.8.0-v05', mvu: { silver: 1200, bonds: { c1: 86 }, bondAt: { c1: 4 } } },
    { name: 'pure-text-legacy', mvu: {} }
  ];
  for (const leg of legacyOverlays) {
    const out = OKH.parse.aggregateTimelineState({
      floorSnaps: snaps.slice(0, 6), sources: sources.slice(0, 6),
      readIdx: 5, revealedIdx: 5, sceneObj: OKH.scene.getScene('s01', 'r1'),
      assets: assets, mvu: leg.mvu, moneyText: '11 金 40 银', playerName: '哥哥', revealedChars: ['c1']
    });
    assert.ok(out && out.charStates && out.charStates.c1, leg.name + ' 旧档兼容聚合失败');
  }
  console.log('4/6 500 楼长聊前端汇总（全量 ' + totalMs.toFixed(1) + 'ms / 增量 ' + incMs.toFixed(1) + 'ms）与旧档兼容校验通过');
}

function _testGroup5AuthorPanelUpgrade() {
  const { doc } = _createRichDom();
  const bundle = _buildSyntheticBundle(true);
  let activeChar = { name: '霜叶谷的初雪（作者测试）', data: { name: '霜叶谷的初雪（作者测试）', extensions: { okh_author_debug: { enabled: true }, regex_scripts: [] } } };
  const win = {
    document: doc,
    navigator: { userAgent: 'node-v07' },
    innerWidth: 1280,
    innerHeight: 800,
    Event: function (t) { this.type = t; },
    setTimeout: function () { return 1; },
    clearTimeout: function () {},
    addEventListener: function () {},
    removeEventListener: function () {},
    SillyTavern: {
      getContext: function () {
        return { characterId: 0, characters: [activeChar], chat: [{ mes: 'opening', is_user: false }, { mes: 't1', is_user: false }], eventSource: { on: function () {}, removeListener: function () {} }, eventTypes: { CHAT_CHANGED: 'CHAT_CHANGED' } };
      }
    },
    __OKH_STATE__: {
      version: '1.1.0',
      getFloorState: function (id, full) {
        const base = { silver: 1140, watchState: '走针平稳', bonds: { c1: 85, c2: 62, c3: 65, c4: 82 }, crystal: { status: 'sealed' } };
        return full ? Object.assign({}, base, { _act: 1, _realm: 'r1', _route: { phase: '', gates: [], settled: 0, unlinked: false }, _story: { fadeStage: 0, duty: { r1: { holder: 'c1' }, r2: { holder: 'c1' } } }, _meta: { swipeId: 0 } }) : base;
      },
      getEconomySnapshot: function () {
        return {
          r1: { realm: 'r1', silver: 1140, moneyText: '11 金 40 银', specialFunds: [{ id: 'sf1', label: '研究专款', balanceText: '2 金 00 银' }] },
          r2: { realm: 'r2', rmb: 8600, moneyText: '8,600 元', specialFunds: [] }
        };
      },
      listVisibleDiary: function () {
        return { realm: 'r1', autoPrewrite: false, pages: [{ id: 'd1', read: true }, { id: 'd2', read: false }], pendingCount: 1, materialCount: 4 };
      },
      getPromptAudits: function () { return []; },
      getInjectionSnapshot: function () { return { count: 0 }; },
      getDiagnostics: function () { return []; }
    },
    __OKH_UI__: { version: '1.1.0', refresh: function () {} }
  };
  win.window = win;
  win.parent = win;

  const sandbox = {
    window: win, document: doc,
    OKH: {
      assets: { createAssetIndex: function () { return { ok: true }; } },
      stage: { createStage: function () { return { root: doc.createElement('section'), render: function () {}, destroy: function () {} }; } },
      watch: { createWatch: function () { return { openPocket: function () {}, destroy: function () {} }; } }
    },
    Object: Object, Array: Array, String: String, Number: Number, Boolean: Boolean,
    JSON: JSON, RegExp: RegExp, Math: Math, Date: Date, Uint8Array: Uint8Array, TextDecoder: TextDecoder
  };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(SRC, 'okh_author_bridge.js'), 'utf8'), sandbox, { filename: 'okh_author_bridge.js' });
  vm.runInContext(fs.readFileSync(path.join(SRC, 'okh_author_panel_data.js'), 'utf8'), sandbox, { filename: 'okh_author_panel_data.js' });
  vm.runInContext(fs.readFileSync(path.join(SRC, 'okh_author_panel.js'), 'utf8'), sandbox, { filename: 'okh_author_panel.js' });

  sandbox.OKH.assets.createAssetIndex(bundle, win);
  const r2Map = win.__OKH_AUTHOR_BRIDGE__.getR2Avatars();
  assert.ok(r2Map && r2Map.c1 && r2Map.c1.smile === 'data:image/webp;base64,R2_C1_SMILE', '作者桥接须支持只读解码现代密封头像');

  const panel = win.OKH_AUTHOR.mount();
  panel.open('audit');
  const auditTxt = _visibleTextTree(doc.getElementById('okh-author-drawer'));
  assert.ok(auditTxt.includes('经济与日记状态') && auditTxt.includes('11 金 40 银') && auditTxt.includes('8,600 元') && auditTxt.includes('已关闭'), '作者台实况审计须只读显示双界经济与日记状态');

  panel.open('vars');
  const drawer = doc.getElementById('okh-author-drawer');
  const r2AvaBtn = _findButtons(drawer).find(function (b) { return b.textContent === '现代 r2 头像'; });
  assert.ok(r2AvaBtn, '作者台数值气泡页须提供 r1/r2 头像图鉴切换钮');
  r2AvaBtn.click();
  assert.ok(_visibleTextTree(drawer).includes('现代 r2 · 2 张'), '切至现代 r2 图鉴后须正确统计并展示现代头像');

  // 切回正式卡自动卸载清理
  activeChar = { name: '霜叶谷的初雪', data: { name: '霜叶谷的初雪', extensions: {} } };
  panel.refresh();
  assert.equal(panel.isMounted(), false, '切回正式卡时作者台须立即卸载');
  assert.equal(doc.getElementById('okh-author-fab'), null);
  panel.stop();

  for (const af of ['okh_author_panel.js', 'okh_author_bridge.js', 'okh_author_panel_data.js']) {
    const raw = fs.readFileSync(path.join(SRC, af), 'utf8');
    const lines = raw.split(/\r?\n/).length;
    assert.ok(lines <= 600, af + ' 超过 600 行上限: ' + lines);
    assert.equal(BANNED_RE.exec(raw), null, af + ' 命中 13 项禁用词');
    assert.equal(HTML_ESCAPE_RE.exec(raw), null, af + ' 含 HTML5 逃逸危险序列');
  }
  console.log('5/6 作者实机测试卡现代头像图鉴对照、经济/日记只读、切卡卸载及 <=600 行红线核验通过');
}

function _testGroup6ComplianceAndRelease() {
  // 扫描全部正式前端源码与样式：零剧透词、零现代货币明文、零 13 项禁用词、零 HTML5 逃逸序列、4 必填头注释
  for (const mod of UI_MODULES) {
    const raw = fs.readFileSync(path.join(SRC, mod), 'utf8');
    const head = raw.slice(0, 560);
    for (const tag of ['@module', '@updated', '@status', '@reason']) {
      assert.ok(head.includes(tag), mod + ' 缺少头注释必填字段 ' + tag);
    }
    const sp = SPOILER_RE.exec(raw);
    assert.equal(sp, null, mod + ' 命中剧透词: ' + (sp && sp[0]));
    const mc = MODERN_CURRENCY_RE.exec(raw);
    assert.equal(mc, null, mod + ' 泄露现代货币明文: ' + (mc && mc[0]));
    const bn = BANNED_RE.exec(raw);
    assert.equal(bn, null, mod + ' 命中 13 项禁用词: ' + (bn && bn[0]));
    assert.equal(HTML_ESCAPE_RE.exec(raw), null, mod + ' 含 HTML5 逃逸序列');
  }
  const cssRaw = fs.readFileSync(path.join(SRC, 'okh_ui.css'), 'utf8');
  assert.equal(SPOILER_RE.exec(cssRaw), null, 'okh_ui.css 命中剧透词');
  assert.equal(BANNED_RE.exec(cssRaw), null, 'okh_ui.css 命中 13 项禁用词');

  // 扫描发行清单与管线脚本零 13 项禁用词
  const scopeDocPath = path.join(ROOT, '项目管理', '发布范围与兼容清单.md');
  assert.ok(fs.existsSync(scopeDocPath), '缺少 项目管理/发布范围与兼容清单.md');
  const scopeDoc = fs.readFileSync(scopeDocPath, 'utf8');
  assert.equal(BANNED_RE.exec(scopeDoc), null, '发布范围与兼容清单.md 命中 13 项禁用词');
  assert.ok(scopeDoc.includes('Tavern Helper') && scopeDoc.includes('0.4.0-a08') && scopeDoc.includes('0.5.0-b04') && scopeDoc.includes('0.8.0-v05'), '发布范围与兼容清单缺少必要兼容版本说明');
  const encRaw = fs.readFileSync(path.join(ROOT, 'tools', 'asset_pipeline', 'encode_ui_assets.py'), 'utf8');
  assert.equal(BANNED_RE.exec(encRaw), null, 'encode_ui_assets.py 命中 13 项禁用词');

  // 保护 A01 / A01.1 冻结基线
  assert.equal(_sha256(fs.readFileSync(path.join(DIST, '霜叶谷的初雪_A01.json'))), EXPECTED_A01_SHA256, 'A01 基线被意外改动');
  assert.equal(_sha256(fs.readFileSync(path.join(DIST, '霜叶谷的初雪_A01.1.json'))), EXPECTED_A011_SHA256, 'A01.1 基线被意外改动');

  // 若已合拢构建至 1.0.0-v07~v09 或 1.1.0，额外执行正式交付物全量门禁复检
  const manifestPath = path.join(DIST, 'manifest_v04_ui.json');
  const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : null;
  if (manifest && /^(?:1\.0\.0-v0[7-9]|1\.1\.0)$/.test(manifest.version)) {
    const ver = manifest.version;
    const fullPng = fs.readFileSync(path.join(DIST, CARD_BASENAME + '.png'));
    const litePng = fs.readFileSync(path.join(DIST, LITE_CARD_BASENAME + '.png'));
    const okhpBuf = fs.readFileSync(path.join(DIST, OKHP_FILENAME));
    const authorPng = fs.readFileSync(path.join(DIST, AUTHOR_CARD_BASENAME + '.png'));
    assert.equal(_sha256(fullPng), manifest.pngSha256);
    assert.equal(_sha256(litePng), manifest.litePngSha256);
    assert.equal(_sha256(okhpBuf), manifest.okhpSha256);
    assert.ok(litePng.length < 4.5 * 1024 * 1024, ver + ' 图包轻版 PNG 须 < 4.5 MB');
    const fullCard = decodePngCard(fullPng);
    const liteCard = decodePngCard(litePng);
    const authorCard = decodePngCard(authorPng);
    assert.equal(fullCard.data.character_version, ver);
    assert.equal(liteCard.data.character_version, ver);
    assert.equal(authorCard.data.character_version, ver + '-author-test');
    const fullJson = fs.readFileSync(path.join(OUT, CARD_BASENAME + '.json'), 'utf8');
    const liteJson = fs.readFileSync(path.join(OUT, LITE_CARD_BASENAME + '.json'), 'utf8');
    assert.equal(SPOILER_RE.exec(fullJson), null, ver + ' 完整版 JSON 含剧透词');
    assert.equal(SPOILER_RE.exec(liteJson), null, ver + ' 轻版 JSON 含剧透词');
    assert.equal(BANNED_RE.exec(fullJson), null, ver + ' 完整版 JSON 含禁用词');
    assert.equal(BANNED_RE.exec(liteJson), null, ver + ' 轻版 JSON 含禁用词');
    assert.equal(MODERN_CURRENCY_RE.exec(fullJson), null, ver + ' 完整版 JSON 含明文现代货币词');
    assert.equal(MODERN_CURRENCY_RE.exec(liteJson), null, ver + ' 轻版 JSON 含明文现代货币词');
    console.log('6/6 全前端合规扫描 + ' + ver + ' 双体量/作者卡交付物与 A01.1 基线核验全部通过');
  } else {
    console.log('6/6 全前端源码/CSS/发行清单防剧透与禁用词扫描及 A01.1 基线核验通过（待总装）');
  }
}

async function runV07Tests() {
  _testGroup1Pipeline();
  await _testGroup2And3DualRealmWatch();
  _testGroup4LongChatAndLegacyCompat();
  _testGroup5AuthorPanelUpgrade();
  _testGroup6ComplianceAndRelease();
}

if (require.main === module) {
  runV07Tests().catch(function (err) {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { runV07Tests: runV07Tests };
