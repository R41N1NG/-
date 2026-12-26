/**
 * @module      test_author_test_card
 * @updated     2026-12-25 17:28
 * @status      active
 * @reason      校验作者实机测试卡结构完整性、静态区零剧透同源、正式产物零污染及桥接/控制台在沙盒中的挂载/热更新/卸载与核心回调
 * @deps        build_author_test_card, png_card_codec
 * @provides    { runAuthorTestCardChecks }
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');

const { AUTHOR_CARD_BASENAME, AUTHOR_VERSION } = require('./build_author_test_card.cjs');
const { OUT, CARD_BASENAME } = require('./build_ui_card.cjs');
const { decodePngCard } = require('../tools/asset_pipeline/png_card_codec.cjs');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(__dirname, 'src');
const DIST = path.join(ROOT, 'card', 'dist');

const BANNED_RE = /极其|极度|彻底|臣服|献祭|近乎于|近乎|绝对|尽数|不可或缺|顺从|终极|神坛/;
const HTML_ESCAPE_HAZARD_RE = /<\/(?:script|style)|<script|<!--|-->/i;

function _sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function _createFakeDom() {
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
  function mkEl(tag) {
    const listeners = {};
    const el = {
      tagName: String(tag || 'div').toUpperCase(),
      _id: '',
      className: '',
      textContent: '',
      value: '',
      type: '',
      hidden: false,
      checked: false,
      disabled: false,
      src: '',
      alt: '',
      dataset: {},
      attrs: {},
      style: { cssText: '', setProperty: function () {}, removeProperty: function () {} },
      classList: mkClassList(),
      children: [],
      parentNode: null,
      set id(v) {
        if (el._id) byId.delete(el._id);
        el._id = String(v || '');
        if (el._id) byId.set(el._id, el);
      },
      get id() { return el._id; },
      appendChild: function (c) { c.parentNode = el; el.children.push(c); return c; },
      replaceChildren: function () { el.children.forEach(function (c) { c.parentNode = null; }); el.children.length = 0; },
      remove: function () {
        if (el._id) byId.delete(el._id);
        if (el.parentNode) el.parentNode.children = el.parentNode.children.filter(function (c) { return c !== el; });
        el.parentNode = null;
      },
      setAttribute: function (k, v) { el.attrs[k] = String(v); },
      getAttribute: function (k) { return Object.prototype.hasOwnProperty.call(el.attrs, k) ? el.attrs[k] : null; },
      removeAttribute: function (k) { delete el.attrs[k]; },
      addEventListener: function (type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
      removeEventListener: function (type, fn) { listeners[type] = (listeners[type] || []).filter(function (f) { return f !== fn; }); },
      dispatchEvent: function (ev) { (listeners[ev.type] || []).forEach(function (fn) { fn(ev); }); },
      click: function () { el.dispatchEvent({ type: 'click', target: el }); }
    };
    return el;
  }
  const head = mkEl('head');
  const body = mkEl('body');
  const doc = {
    head: head,
    body: body,
    createElement: mkEl,
    getElementById: function (id) { return byId.get(id) || null; }
  };
  return { doc: doc, byId: byId, mkEl: mkEl };
}

function _runBridgeSandbox() {
  const { doc } = _createFakeDom();
  const renders = [];
  let pocketOpened = 0;
  const fakeStage = {
    root: doc.createElement('section'),
    render: function (shot, nav, outfits) { renders.push({ shot: shot, nav: nav, outfits: outfits }); },
    destroy: function () {}
  };
  const win = {
    document: doc,
    __OKH_UI__: { refresh: function () {} }
  };
  win.window = win;
  win.parent = win;
  const sandbox = {
    window: win,
    document: doc,
    OKH: {
      assets: { createAssetIndex: function () { return { ok: true }; } },
      stage: { createStage: function () { return fakeStage; } },
      watch: { createWatch: function () { return { openPocket: function () { pocketOpened++; }, destroy: function () {} }; } }
    },
    Object: Object, Array: Array, String: String, JSON: JSON
  };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(SRC, 'okh_author_bridge.js'), 'utf8'), sandbox, { filename: 'okh_author_bridge.js' });

  const idx = sandbox.OKH.assets.createAssetIndex({ avatars: { c1: { smile: 'x' } } }, win);
  const st = sandbox.OKH.stage.createStage(doc, idx, {});
  const wt = sandbox.OKH.watch.createWatch();
  assert.ok(win.__OKH_AUTHOR_BRIDGE__);
  assert.equal(win.__OKH_AUTHOR_BRIDGE__.getAssets(), idx);
  st.render({ slots: ['c1'], active: 'c1', poses: { c1: 'daily' } }, { hasPrev: false, hasNext: false }, {});
  assert.equal(renders.length, 1);

  win.__OKH_AUTHOR_BRIDGE__.setStageOverride({ slots: ['c2', 'c4'], active: 'c4', poses: { c2: 'shy', c4: 'serious' }, outfits: {} });
  assert.deepEqual(Array.from(renders[renders.length - 1].shot.slots), ['c2', 'c4']);
  assert.equal(renders[renders.length - 1].shot.active, 'c4');
  // 模拟真实对话滚动触发重绘时仍保持作者覆盖
  st.render({ slots: ['c1'], active: 'c1', poses: { c1: 'daily' } }, { hasPrev: true, hasNext: false }, {});
  assert.deepEqual(Array.from(renders[renders.length - 1].shot.slots), ['c2', 'c4']);

  for (const bg of ['dark', 'gray', 'light', 'checker']) {
    win.__OKH_AUTHOR_BRIDGE__.setInspectBg(bg);
    assert.equal(fakeStage.root.getAttribute('data-okh-inspect-bg'), bg);
    assert.ok(doc.getElementById('okh-author-inspect-style'));
  }
  win.__OKH_AUTHOR_BRIDGE__.setInspectBg('normal');
  assert.equal(fakeStage.root.getAttribute('data-okh-inspect-bg'), null);
  assert.equal(win.__OKH_AUTHOR_BRIDGE__.openPocket(), true);
  assert.equal(pocketOpened, 1);

  win.__OKH_AUTHOR_BRIDGE__.clearStageOverride();
  assert.deepEqual(Array.from(renders[renders.length - 1].shot.slots), ['c1']);
  st.destroy();
  wt.destroy();
  assert.equal(doc.getElementById('okh-author-inspect-style'), null);
}

function _runPanelSandbox() {
  const { doc } = _createFakeDom();
  const busHandlers = {};
  const calls = { probe: null, story: [], route: [] };
  let activeChar = { name: '霜叶谷的初雪（作者测试）', data: { name: '霜叶谷的初雪（作者测试）', extensions: { okh_author_debug: { enabled: true }, regex_scripts: [] } } };
  const fakeEventSource = {
    on: function (k, fn) { (busHandlers[k] = busHandlers[k] || []).push(fn); },
    removeListener: function (k, fn) { busHandlers[k] = (busHandlers[k] || []).filter(function (f) { return f !== fn; }); }
  };
  const winListeners = {};
  const win = {
    document: doc,
    navigator: { userAgent: 'node-sandbox' },
    innerWidth: 1280,
    innerHeight: 800,
    Event: function (type) { this.type = type; },
    setTimeout: function () { return 1; },
    clearTimeout: function () {},
    addEventListener: function (t, fn) { (winListeners[t] = winListeners[t] || []).push(fn); },
    removeEventListener: function (t, fn) { winListeners[t] = (winListeners[t] || []).filter(function (f) { return f !== fn; }); },
    SillyTavern: {
      getContext: function () {
        return {
          characterId: 0,
          characters: [activeChar],
          chat: [{ mes: 'opening', is_user: false, is_system: false }, { mes: 'turn1', is_user: false, is_system: false }],
          eventSource: fakeEventSource,
          eventTypes: { CHAT_CHANGED: 'chat_id_changed' }
        };
      }
    },
    __OKH_STATE__: {
      version: '1.1.0',
      getFloorState: function (id, full) {
        const base = { silver: 1200, watchState: '走针平稳', bonds: { c1: 85, c2: 62, c3: 65, c4: 82 }, crystal: { status: 'pending' } };
        return full ? Object.assign({}, base, { _act: 1, _realm: 'r1', _route: { phase: '', gates: [], settled: 0, unlinked: false }, _story: { fadeStage: 0, duty: { r1: { holder: 'c1' }, r2: { holder: 'c1' } } }, _meta: { swipeId: 0 } }) : base;
      },
      configureProbe: function (cfg) { calls.probe = cfg; return cfg; },
      getPromptAudits: function () { return []; },
      getInjectionSnapshot: function () { return { count: 0 }; },
      getDiagnostics: function () { return []; },
      runStoryAction: function (id, act, spec) { calls.story.push({ id: id, act: act, spec: spec }); return { ok: true }; },
      applyRouteTransition: function (id, spec) { calls.route.push({ id: id, spec: spec }); return { ok: true }; },
      applyPatch: function () { return { ok: true }; }
    },
    __OKH_UI__: { version: '1.1.0', refresh: function () {}, setScene: function () {}, setState: function () {} },
    __OKH_AUTHOR_BRIDGE__: {
      getInspectBg: function () { return 'normal'; },
      setInspectBg: function () {},
      setStageOverride: function () {},
      clearStageOverride: function () {},
      getStageOverride: function () { return null; },
      openPocket: function () { return true; },
      getRawBundle: function () { return { avatars: { c1: {} } }; },
      cleanup: function () {}
    }
  };
  win.window = win;
  win.parent = win;
  const sandbox = { window: win, document: doc, Object: Object, Array: Array, String: String, Number: Number, Boolean: Boolean, JSON: JSON, RegExp: RegExp, Math: Math, Date: Date };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(SRC, 'okh_author_panel_data.js'), 'utf8'), sandbox, { filename: 'okh_author_panel_data.js' });
  vm.runInContext(fs.readFileSync(path.join(SRC, 'okh_author_panel.js'), 'utf8'), sandbox, { filename: 'okh_author_panel.js' });

  const inst1 = win.OKH_AUTHOR.mount();
  assert.equal(inst1.isMounted(), true);
  assert.ok(doc.getElementById('okh-author-fab'));
  assert.ok(doc.getElementById('okh-author-drawer'));

  // 热更新重挂：先清理旧节点再建新实例，无重复 DOM
  const inst2 = win.OKH_AUTHOR.mount();
  assert.equal(inst2.isMounted(), true);
  assert.equal(doc.body.children.filter(function (c) { return c.id === 'okh-author-fab'; }).length, 1);

  // 打开「实况审计」并触发探针开关
  inst2.open('audit');
  const findButtons = function (node, acc) {
    if (node.tagName === 'BUTTON') acc.push(node);
    (node.children || []).forEach(function (ch) { findButtons(ch, acc); });
    return acc;
  };
  const probeBtn = findButtons(doc.getElementById('okh-author-drawer'), []).find(function (b) { return b.textContent.indexOf('探针：') === 0; });
  assert.ok(probeBtn);
  probeBtn.click();
  assert.equal(calls.probe && calls.probe.enabled, true);

  // 打开「六幕双界」并点击进入二幕
  inst2.open('story');
  const act2Btn = findButtons(doc.getElementById('okh-author-drawer'), []).find(function (b) { return b.textContent === '进入二幕 (r2)'; });
  assert.ok(act2Btn);
  act2Btn.click();
  assert.equal(calls.story.length, 1);
  assert.equal(calls.story[0].id, 1);
  assert.equal(calls.story[0].act, 'enter_act2');

  // 切到正式卡时自动卸载清理
  activeChar = { name: '霜叶谷的初雪', data: { name: '霜叶谷的初雪', extensions: {} } };
  inst2.refresh();
  assert.equal(inst2.isMounted(), false);
  assert.equal(doc.getElementById('okh-author-fab'), null);
  assert.equal(doc.getElementById('okh-author-drawer'), null);
  assert.equal(doc.getElementById('okh-author-panel-style'), null);
  inst2.stop();
}

function runAuthorTestCardChecks() {
  // 1. 新增源码合规扫描
  const files = [
    path.join(SRC, 'okh_author_bridge.js'),
    path.join(SRC, 'okh_author_panel_data.js'),
    path.join(SRC, 'okh_author_panel.js'),
    path.join(__dirname, 'build_author_test_card.cjs'),
    path.join(__dirname, 'test_author_test_card.cjs')
  ];
  for (const fp of files) {
    const raw = fs.readFileSync(fp, 'utf8');
    const head = raw.slice(0, 520);
    for (const tag of ['@module', '@updated', '@status', '@reason']) {
      assert.ok(head.includes(tag), path.basename(fp) + ' 缺少头注释字段 ' + tag);
    }
    const lineCount = raw.split(/\r?\n/).length;
    assert.ok(lineCount <= 600, path.basename(fp) + ' 超过 600 行复核上限: ' + lineCount);
    const bannedHit = fp.endsWith('test_author_test_card.cjs') ? null : BANNED_RE.exec(raw);
    assert.equal(bannedHit, null, path.basename(fp) + ' 命中禁用词: ' + (bannedHit && bannedHit[0]));
  }
  console.log('1/5 新增 5 份源码模块头、<=600 行与禁用词扫描通过');

  // 2. 成品 PNG 解码、结构与语法校验
  const pngPath = path.join(DIST, AUTHOR_CARD_BASENAME + '.png');
  assert.ok(fs.existsSync(pngPath), '缺少作者实机测试卡 PNG');
  const card = decodePngCard(fs.readFileSync(pngPath));
  assert.equal(card.name, '霜叶谷的初雪（作者测试）');
  assert.equal(card.data.name, '霜叶谷的初雪（作者测试）');
  assert.equal(card.data.character_version, AUTHOR_VERSION);
  assert.equal(card.data.extensions.okh_author_debug.enabled, true);
  assert.equal(card.data.extensions.regex_scripts.length, 11);
  assert.equal(card.data.character_book.entries.length, 27);
  assert.equal(card.data.extensions.okh_state.dynamicEntries, 31);
  const scripts = card.data.extensions.tavern_helper.scripts;
  assert.equal(scripts.length, 3);
  for (const sc of scripts) {
    assert.equal(HTML_ESCAPE_HAZARD_RE.exec(sc.content), null, sc.name + ' 含 HTML5 逃逸危险序列');
    new vm.Script(sc.content, { filename: sc.name + '.js' });
  }
  console.log('2/5 作者测试卡 PNG 解码、3 脚本语法与元数据完整性通过');

  // 3. 静态发送区与正式 1.0.0-v09 完全一致
  const officialCard = decodePngCard(fs.readFileSync(path.join(DIST, CARD_BASENAME + '.png')));
  assert.equal(card.data.description, officialCard.data.description);
  assert.equal(card.data.personality, officialCard.data.personality);
  assert.equal(card.data.scenario, officialCard.data.scenario);
  assert.equal(card.data.first_mes, officialCard.data.first_mes);
  assert.deepEqual(card.data.character_book, officialCard.data.character_book);
  assert.deepEqual(card.data.extensions.regex_scripts, officialCard.data.extensions.regex_scripts);
  console.log('3/5 静态提示词、开场白、世界书与正则同正式 ' + officialCard.data.character_version + ' 逐字一致');

  // 4. 核验正式产物未被改动
  const officialManifest = JSON.parse(fs.readFileSync(path.join(DIST, 'manifest_v04_ui.json'), 'utf8'));
  assert.equal(_sha256(fs.readFileSync(path.join(DIST, officialManifest.file))), officialManifest.pngSha256);
  assert.equal(_sha256(fs.readFileSync(path.join(DIST, officialManifest.liteFile))), officialManifest.litePngSha256);
  assert.equal(_sha256(fs.readFileSync(path.join(DIST, officialManifest.okhpFile))), officialManifest.okhpSha256);
  assert.ok(fs.existsSync(path.join(OUT, 'manifest_author_test.json')));
  console.log('4/5 正式双体量交付件与 manifest_v04_ui.json 逐字节未改动');

  // 5. 无头沙盒实测桥接与控制台生命周期
  _runBridgeSandbox();
  _runPanelSandbox();
  console.log('5/5 舞台桥接、4 种抠图底色、热更新重挂、探针/跳幕调用与切卡卸载沙盒验证通过');
}

if (require.main === module) {
  runAuthorTestCardChecks();
}

module.exports = { runAuthorTestCardChecks: runAuthorTestCardChecks };
