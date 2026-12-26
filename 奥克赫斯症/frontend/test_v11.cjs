/**
 * @module      test_v11
 * @updated     2026-12-25 21:10
 * @status      active
 * @reason      1.1.0 前端全量回归：4 条新正则（文末心声折叠/裁剪与 D93 灵感隐藏/剥离）及零污染、D93 灵感胶囊填草稿/撤回/开关同步、怀表故事流转桥 Act 1–3 零泄露与 Act 4–6 交互、items 动态合并、D81 沿途风景夹入回忆册与缩略图、D14/D99 历练亲近笔记及 1.1.0 门禁
 * @deps        build_ui_card, build_author_test_card, png_card_codec
 * @provides    { runV11FrontendTests }
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');

const { OUT, CARD_BASENAME, LITE_CARD_BASENAME, regexScripts } = require('./build_ui_card.cjs');
const { AUTHOR_CARD_BASENAME } = require('./build_author_test_card.cjs');
const { decodePngCard } = require('../tools/asset_pipeline/png_card_codec.cjs');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(__dirname, 'src');
const DIST = path.join(ROOT, 'card', 'dist');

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

function _sha256(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }

function _stRegexFromString(input) {
  const m = input.match(/(\/?)(.+)\1([a-z]*)/i);
  if (m[3] && !/^(?!.*?(.).*?\1)[gmixXsuUAJ]+$/.test(m[3])) return RegExp(input);
  return new RegExp(m[2], m[3]);
}

function _createFakeEnv(opts) {
  const o = opts || {};
  const cardBase = o.cardBasename || CARD_BASENAME;
  const cardJson = JSON.parse(fs.readFileSync(path.join(OUT, cardBase + '.json'), 'utf8'));
  const byId = new Map();
  const rafQueue = [];
  const hostBus = {};
  const inputEvents = [];

  function mkClassList() {
    const s = new Set();
    return {
      add: function () { for (let i = 0; i < arguments.length; i++) s.add(arguments[i]); },
      remove: function () { for (let i = 0; i < arguments.length; i++) s.delete(arguments[i]); },
      toggle: function (k, f) { if (f === undefined) { if (s.has(k)) { s.delete(k); return false; } s.add(k); return true; } if (f) s.add(k); else s.delete(k); return Boolean(f); },
      contains: function (k) { return s.has(k); }
    };
  }
  function mkEl(tag) {
    const listeners = {};
    const el = {
      nodeType: 1, tagName: String(tag || 'div').toUpperCase(), _id: '', className: '', _text: '', innerHTML: '',
      value: '', type: '', hidden: false, open: false, checked: false, disabled: false, src: '', alt: '',
      scrollTop: 0, scrollHeight: 200, clientHeight: 200, offsetParent: {}, isConnected: true, dataset: {}, attrs: {},
      style: { cssText: '', backgroundImage: '', transform: '', width: '', display: '', setProperty: function (k, v) { this[k] = v; }, removeProperty: function (k) { delete this[k]; }, getPropertyValue: function (k) { return this[k] || ''; } },
      classList: mkClassList(), children: [], parentNode: null,
      get firstChild() { return el.children[0] || null; },
      get nextSibling() { if (!el.parentNode) return null; const i = el.parentNode.children.indexOf(el); return (i >= 0 && i + 1 < el.parentNode.children.length) ? el.parentNode.children[i + 1] : null; },
      set id(v) { if (el._id) byId.delete(el._id); el._id = String(v || ''); if (el._id) byId.set(el._id, el); },
      get id() { return el._id; },
      set textContent(v) { el._text = String(v === undefined || v === null ? '' : v); },
      get textContent() { return el.children.length ? (el._text + el.children.map(function (c) { return c.textContent; }).join('')) : el._text; },
      appendChild: function (c) { c.parentNode = el; el.children.push(c); return c; },
      append: function () { for (let i = 0; i < arguments.length; i++) el.appendChild(arguments[i]); },
      insertBefore: function (n, r) {
        if (n.parentNode) n.parentNode.children = n.parentNode.children.filter(function (x) { return x !== n; });
        n.parentNode = el;
        const i = el.children.indexOf(r);
        if (i >= 0) el.children.splice(i, 0, n); else el.children.push(n);
        return n;
      },
      replaceChildren: function () { el.children.forEach(function (c) { c.parentNode = null; }); el.children.length = 0; },
      remove: function () { if (el._id) byId.delete(el._id); if (el.parentNode) el.parentNode.children = el.parentNode.children.filter(function (c) { return c !== el; }); el.parentNode = null; el.isConnected = false; },
      setAttribute: function (k, v) { el.attrs[k] = String(v); },
      getAttribute: function (k) { return Object.prototype.hasOwnProperty.call(el.attrs, k) ? el.attrs[k] : null; },
      removeAttribute: function (k) { delete el.attrs[k]; },
      closest: function (sel) {
        let cur = el;
        const tokens = String(sel || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
        while (cur && cur.nodeType === 1) {
          const cls = String(cur.className || '').split(/\s+/);
          for (const tk of tokens) {
            if (tk.startsWith('.') && cls.includes(tk.slice(1))) return cur;
            if (!tk.startsWith('.') && !tk.startsWith('[') && cur.tagName === tk.toUpperCase()) return cur;
          }
          cur = cur.parentNode;
        }
        return null;
      },
      getBoundingClientRect: function () { return { top: 0, bottom: 120, height: 120, left: 0, right: 320, width: 320 }; },
      focus: function () {},
      addEventListener: function (t, fn) { (listeners[t] = listeners[t] || []).push(fn); },
      removeEventListener: function (t, fn) { listeners[t] = (listeners[t] || []).filter(function (f) { return f !== fn; }); },
      dispatchEvent: function (ev) {
        if (el._id === 'send_textarea' && ev && ev.type === 'input') inputEvents.push(el.value);
        (listeners[ev.type] || []).forEach(function (fn) { fn(ev); });
        if (ev.type === 'click' && typeof el.onclick === 'function') el.onclick(ev);
      },
      click: function () { el.dispatchEvent({ type: 'click', target: el }); }
    };
    el.querySelectorAll = function (sel) {
      const out = [];
      const parts = String(sel).split(',').map(function (s) { return s.trim(); }).filter(Boolean);
      const matchOne = function (n, s) {
        if (s === '.mes') return String(n.className).split(/\s+/).includes('mes');
        if (s === '.mes[mesid="0"]') return String(n.className).split(/\s+/).includes('mes') && n.attrs.mesid === '0';
        if (s === '.mes_block') return String(n.className).split(/\s+/).includes('mes_block');
        if (s === '.mes_text') return String(n.className).split(/\s+/).includes('mes_text');
        if (s === '.okh-zero-bar') return String(n.className).split(/\s+/).includes('okh-zero-bar');
        if (s === '.okh-zero-pack') return String(n.className).split(/\s+/).includes('okh-zero-pack');
        if (s === '.okh-zero-pack-file') return String(n.className).split(/\s+/).includes('okh-zero-pack-file');
        if (s === '.okh-zero-pack-msg') return String(n.className).split(/\s+/).includes('okh-zero-pack-msg');
        if (s === '.okh-pack-fold') return String(n.className).split(/\s+/).includes('okh-pack-fold');
        if (s === '.okh-resume-dialog') return String(n.className).split(/\s+/).includes('okh-resume-dialog');
        if (s === '.custom-okh-line[data-who]') return String(n.className).split(/\s+/).includes('custom-okh-line') && n.attrs['data-who'] !== undefined;
        if (s === '.okh-line[data-who]') return String(n.className).split(/\s+/).includes('okh-line') && n.attrs['data-who'] !== undefined;
        if (s === '.okh-mark-thumb') return String(n.className).split(/\s+/).includes('okh-mark-thumb');
        if (s === '.okh-scenery-btn') return String(n.className).split(/\s+/).includes('okh-scenery-btn');
        if (s === '.okh-story-bridge') return String(n.className).split(/\s+/).includes('okh-story-bridge');
        if (s === '.okh-adv-card') return String(n.className).split(/\s+/).includes('okh-adv-card');
        if (s === '.okh-spark-chip') return String(n.className).split(/\s+/).includes('okh-spark-chip');
        if (s === '.okh-whisper-card') return String(n.className).split(/\s+/).includes('okh-whisper-card');
        if (s === '.okh-whisper-head') return String(n.className).split(/\s+/).includes('okh-whisper-head');
        if (s === '.okh-whisper-panel') return String(n.className).split(/\s+/).includes('okh-whisper-panel');
        if (s === '.okh-whisper-ava') return String(n.className).split(/\s+/).includes('okh-whisper-ava');
        if (s === '.okh-diary-consent') return String(n.className).split(/\s+/).includes('okh-diary-consent');
        if (s === 'details[open]') return n.tagName === 'DETAILS' && Boolean(n.open);
        if (s === 'details') return n.tagName === 'DETAILS';
        if (s === 'img.on') return n.tagName === 'IMG' && n.classList.contains('on');
        return false;
      };
      const walk = function (n) {
        if (!n || !n.children) return;
        for (let i = 0; i < n.children.length; i++) {
          const c = n.children[i];
          if (c && c.nodeType === 1 && parts.some(function (p) { return matchOne(c, p); })) out.push(c);
          walk(c);
        }
      };
      walk(el);
      return out;
    };
    el.querySelector = function (sel) { return el.querySelectorAll(sel)[0] || null; };
    return el;
  }

  const headEl = mkEl('head'), bodyEl = mkEl('body'), chatEl = mkEl('div');
  chatEl.id = 'chat';
  bodyEl.appendChild(chatEl);
  const formSheld = mkEl('div'); formSheld.id = 'form_sheld';
  const sendForm = mkEl('div'); sendForm.id = 'send_form';
  const ta = mkEl('textarea'); ta.id = 'send_textarea'; ta.value = '';
  sendForm.appendChild(ta);
  formSheld.appendChild(sendForm);
  bodyEl.appendChild(formSheld);

  const doc = {
    documentElement: mkEl('html'), head: headEl, body: bodyEl, hidden: false,
    createElement: mkEl, getElementById: function (id) { return byId.get(id) || null; },
    querySelectorAll: function (sel) { return bodyEl.querySelectorAll(sel); },
    querySelector: function (sel) { return bodyEl.querySelector(sel); },
    addEventListener: function () {}, removeEventListener: function () {}
  };

  const stateMock = o.stateMock || {};
  const chatArr = o.chatArr || [{ is_user: false, mes: '妮丝：[微笑]“哥哥，往左边一点。”' }];
  let chatIdNow = o.chatId || 'v11_test_chat_a';
  const fakeWin = {
    document: doc, navigator: { userAgent: 'node-v11' }, innerWidth: 1280, innerHeight: 800,
    matchMedia: function () { return { matches: false, addEventListener: function () {}, removeEventListener: function () {} }; },
    getComputedStyle: function () { return { overflowY: 'auto' }; },
    localStorage: { _m: {}, getItem: function (k) { return Object.prototype.hasOwnProperty.call(this._m, k) ? this._m[k] : null; }, setItem: function (k, v) { this._m[k] = String(v); }, removeItem: function (k) { delete this._m[k]; } },
    requestAnimationFrame: function (fn) { rafQueue.push(fn); return rafQueue.length; }, cancelAnimationFrame: function () {},
    setTimeout: function (fn) { fn(); return 1; }, clearTimeout: function () {}, setInterval: function () { return 1; }, clearInterval: function () {},
    addEventListener: function () {}, removeEventListener: function () {}, dispatchEvent: function () {},
    CustomEvent: function (t, init) { this.type = t; this.detail = init && init.detail; }, Event: function (t) { this.type = t; },
    MutationObserver: function () { return { observe: function () {}, disconnect: function () {} }; },
    SillyTavern: {
      getContext: function () {
        return {
          characterId: 0, chatId: chatIdNow, name1: '哥哥', chat: chatArr, chatMetadata: {},
          characters: [{ name: cardJson.data.name, data: { extensions: cardJson.data.extensions } }],
          eventSource: {
            on: function (t, fn) { (hostBus[t] = hostBus[t] || []).push(fn); },
            removeListener: function (t, fn) { hostBus[t] = (hostBus[t] || []).filter(function (f) { return f !== fn; }); }
          },
          eventTypes: { CHAT_CHANGED: 'CHAT_CHANGED', GENERATION_STARTED: 'GENERATION_STARTED', GENERATION_ENDED: 'GENERATION_ENDED', GENERATION_STOPPED: 'GENERATION_STOPPED', MESSAGE_RECEIVED: 'MESSAGE_RECEIVED', MESSAGE_SWIPED: 'MESSAGE_SWIPED', MESSAGE_EDITED: 'MESSAGE_EDITED', MESSAGE_DELETED: 'MESSAGE_DELETED' },
          setExtensionPrompt: function () {}
        };
      }
    },
    __OKH_STATE__: stateMock
  };
  fakeWin.window = fakeWin; fakeWin.parent = fakeWin;

  const uiBox = {
    window: fakeWin, document: doc, OKH: { CSS: '' },
    Object: Object, Array: Array, String: String, Number: Number, Boolean: Boolean, RegExp: RegExp, Math: Math,
    Set: Set, Map: Map, Promise: Promise, JSON: JSON, Date: Date, ArrayBuffer: ArrayBuffer, DataView: DataView, Uint8Array: Uint8Array, TextDecoder: TextDecoder, encodeURIComponent: encodeURIComponent
  };
  vm.createContext(uiBox);
  for (const mod of UI_MODULES) vm.runInContext(fs.readFileSync(path.join(SRC, mod), 'utf8'), uiBox, { filename: mod });

  async function flush() {
    for (let round = 0; round < 3; round++) {
      for (let i = 0; i < 16; i++) await Promise.resolve();
      await new Promise(function (r) { setImmediate(r); });
      while (rafQueue.length) rafQueue.shift()();
    }
  }
  function visTxt(n) { if (!n || n.hidden) return ''; return (n._text || '') + (n.children || []).map(visTxt).join('\n'); }
  function findBtns(n, acc) { const o2 = acc || []; if (n && n.tagName === 'BUTTON') o2.push(n); ((n && n.children) || []).forEach(function (c) { findBtns(c, o2); }); return o2; }

  return {
    cardJson, doc, chatEl, ta, inputEvents, fakeWin, uiBox, hostBus, mkEl, flush, visTxt, findBtns,
    setChatId: function (id) { chatIdNow = id; }
  };
}

function _testGroup1RegexesAndZeroPollution() {
  const card = JSON.parse(fs.readFileSync(path.join(OUT, CARD_BASENAME + '.json'), 'utf8'));
  const all = regexScripts(card.data.extensions.okh_ui.assets);
  assert.equal(all.length, 11, '1.1.0 随卡正则须为 11 条');
  const md = all.filter(function (r) { return r.markdownOnly; });
  const pr = all.filter(function (r) { return r.promptOnly; });
  assert.equal(md.length, 7);
  assert.equal(pr.length, 4);

  const applyMd = function (txt) { let out = txt; for (const r of md) out = out.replace(_stRegexFromString(r.findRegex), r.replaceString); return out; };
  const whisperRender = applyMd('正文。\n<okh_whisper>妮丝：刚才嘴上说着不冷，其实指尖早冻得发木了。</okh_whisper>\n<okh_sparks>\n- 帮她拂去雪沫\n- 问她手冷不冷\n</okh_sparks>');
  assert.doesNotMatch(whisperRender, /okh_whisper|指尖早冻得发木/, '正则 8 须在前台显示层剥离心声原文，交由宿主 DOM 原生挂载');
  assert.doesNotMatch(whisperRender, /帮她拂去雪沫|okh_sparks/, '前台显示正则须完全隐藏 <okh_sparks>');

  // 流式未闭合也须平滑隐藏原文不露标签
  assert.equal(applyMd('正文。\n<okh_whisper>还在流式输出的心声'), '正文。\n');
  assert.equal(applyMd('正文。\n<okh_sparks>\n- 半截灵感'), '正文。\n');

  // 提示层对外裁剪规则
  const whisperPrune = pr.find(function (r) { return r.minDepth === 4; });
  const sparksStrip = pr.find(function (r) { return r.scriptName.includes('灵感'); });
  assert.ok(whisperPrune && sparksStrip);
  assert.equal(sparksStrip.minDepth, null);
  assert.equal('前文<okh_whisper>心声</okh_whisper>后文'.replace(_stRegexFromString(whisperPrune.findRegex), ''), '前文后文');
  assert.equal('前文<okh_sparks>1. 起笔</okh_sparks>后文'.replace(_stRegexFromString(sparksStrip.findRegex), ''), '前文后文');

  // R26 对白正则 1–4 称谓后缀与神情括号前置兼容及零误伤核验
  for (const goodCase of [
    ['古兰教授：[认真]“先把这组数据再核一遍。”', 'c4', '认真', '古兰教授'],
    ['古兰主任：[微笑]“今晚辛苦了。”', 'c4', '微笑', '古兰主任'],
    ['古兰师傅：[平静]“收势稳住。”', 'c4', '平静', '古兰师傅'],
    ['奥罗拉护士长：[微笑]“别忘了按时吃晚饭。”', 'c3', '微笑', '奥罗拉护士长'],
    ['奥罗拉姐：[微笑]“坐下歇会儿吧。”', 'c3', '微笑', '奥罗拉姐'],
    ['伊丝娜姐：[坏笑]“怎么这就脸红了？”', 'c2', '坏笑', '伊丝娜姐'],
    ['妮丝[微笑]：“哥哥快看！”', 'c1', '微笑', '妮丝'],
    ['**妮丝[害羞]**：（小声）“别盯着我看……”', 'c1', '害羞', '妮丝']
  ]) {
    const out = applyMd(goodCase[0]);
    assert.match(out, new RegExp('class="okh-line" data-okh-dlg="1" data-who="' + goodCase[1] + '" data-emo="' + goodCase[2] + '"'), '对白正则须命中变体: ' + goodCase[0]);
    assert.ok(out.includes('<b class="okh-name">' + goodCase[3] + '</b>'), '气泡名须完整保留称谓: ' + goodCase[3]);
  }
  for (const badCase of [
    '古兰笑着说：“挺好的。”',
    '妮丝低声道：“别乱动。”',
    '古兰把杯子放下：“坐吧。”',
    '古兰沉声道：“过来。”',
    '奥罗拉轻声问：“还好吗？”'
  ]) {
    assert.doesNotMatch(applyMd(badCase), /okh-line/, '叙述句绝不得误命中对白气泡正则: ' + badCase);
  }
  for (const r of md) {
    assert.equal(SPOILER_RE.exec(r.findRegex), null, '对白显示正则源码严禁含剧透词: ' + r.scriptName);
  }

  // 纯函数解析层零污染与 R26 说话人扩展：心声与灵感里的假角色/假地名/假时钟/假结缘均不得污染，且称谓后缀与前置括号可提取
  const sb = { OKH: {}, Object: Object, Array: Array, String: String, Number: Number, Boolean: Boolean, RegExp: RegExp, Math: Math, Set: Set, Map: Map, encodeURIComponent: encodeURIComponent };
  vm.createContext(sb);
  for (const m of ['okh_ui_shot.js', 'okh_ui_scene.js', 'okh_ui_parse.js', 'okh_ui_assets.js']) {
    vm.runInContext(fs.readFileSync(path.join(SRC, m), 'utf8'), sb, { filename: m });
  }
  const OKH = sb.OKH;
  const assets = OKH.assets.createAssetIndex(card.data.extensions.okh_ui.assets);
  const r26Speakers = OKH.parse.extractDialogueSpeakers(
    '古兰教授：[认真]“核对好了。”\n奥罗拉护士长：[微笑]“慢点走。”\n伊丝娜姐：[坏笑]“捉到你了。”\n妮丝[微笑]：“哥哥！”',
    assets.speakerCodeOf
  );
  assert.deepEqual(Array.from(r26Speakers), ['c4', 'c3', 'c2', 'c1'], 'extractDialogueSpeakers 须同步识别称谓后缀与神情前置变体');
  assert.equal(assets.speakerCodeOf('古兰笑着说'), '', 'speakerCodeOf 不得误认叙述动词后缀');
  assert.equal(assets.speakerCodeOf('妮丝低声道'), '', 'speakerCodeOf 不得误认低声道');
  const polluted = [
    '🕰 起：霜月十二日 09:42 ｜ 霜叶谷·谷底松林空地 → 止：霜月十二日 09:50 ｜ 霜叶谷·谷底松林空地',
    '妮丝：[微笑]“哥哥再靠近一点。”',
    '<okh_whisper>伊丝娜：[坏笑]“心声里的假伊丝娜！”走进石木旅店二楼客房 23:45</okh_whisper>',
    '<okh_sparks>\n- 奥罗拉：[微笑]“灵感里的假奥罗拉！”回到家中壁炉旁 22:10\n- 凑过去看晶片\n</okh_sparks>'
  ].join('\n');
  assert.equal(OKH.scene.detectSingleText(polluted), 's01', '心声/灵感里的客房/家中不得劫持场景');
  assert.equal(OKH.scene.extractClockFromText(polluted), '09:50', '心声/灵感里的 23:45 不得劫持钟点');
  assert.deepEqual(Array.from(OKH.parse.extractDialogueSpeakers(polluted, assets.speakerCodeOf)), ['c1'], '心声/灵感里的未出场角色不得污染出场列表');
  console.log('1/7 4 条新随卡正则（心声剥原文/裁剪 + D93 灵感隐藏/剥离）与零场景/角色污染核验通过');
}

async function _testGroup2SparksAndTurnPrefs() {
  const prefCalls = [];
  const longWhisper = [
    '妮丝：刚才嘴上说着不冷，其实指尖早冻得发木了，还好哥哥顺手把围巾又帮我拢紧了一圈。伊丝娜：[坏笑]“假对白绝不得污染舞台！”',
    '这会儿看着他把冰晶片收进袋里，心里既松了口气，又忍不住掂量着待会儿进镇该怎么挑一家炉火旺些的落脚处，再偷偷试探他肯不肯多歇半日。'
  ].join('\n');
  const chatArr = [
    {
      is_user: false,
      mes: '妮丝：[微笑]“哥哥，往左边一点。”\n<okh_whisper>\n' + longWhisper + '\n</okh_whisper>'
    },
    {
      is_user: false,
      mes: '妮丝：[开心]“下雪啦。”\n<okh_sparks>\n1. 顺手替她拢紧围巾，看看耳尖红了没有\n2. 笑着往左边挪半步\n3. 弯腰看看树桩上的晶片\n</okh_sparks>\n<okh_whisper>妮丝：流式尚未闭合但已超八字的即时心声试读'
    }
  ];
  const env = _createFakeEnv({
    chatArr: chatArr,
    stateMock: {
      version: '1.1.0',
      getFloorState: function () { return { _act: 1, _realm: 'r1', _route: { closing: false } }; },
      getUiOverlay: function () { return { silver: 1200, economy: { realm: 'r1', silver: 1200, moneyText: '12 金 00 银', specialFunds: [] } }; },
      getEconomySummary: function () { return { realm: 'r1', silver: 1200, moneyText: '12 金 00 银', specialFunds: [] }; },
      getWatchStoryBridge: function () { return { unlocked: false, act: 1, realm: 'r1' }; },
      setTurnPrefs: function (p) { prefCalls.push(p); return p; },
      listVisibleMemories: function () { return { items: [], canUndo: false }; },
      getBookmarks: function () { return []; }
    }
  });
  const m0 = env.mkEl('div'); m0.className = 'mes'; m0.setAttribute('mesid', '0'); m0.setAttribute('is_user', 'false');
  const t0 = env.mkEl('div'); t0.className = 'mes_text';
  const realLn = env.mkEl('span'); realLn.className = 'okh-line'; realLn.setAttribute('data-who', 'c1'); realLn.setAttribute('data-emo', '微笑');
  t0.appendChild(realLn); m0.appendChild(t0); env.chatEl.appendChild(m0);
  const m1 = env.mkEl('div'); m1.className = 'mes'; m1.setAttribute('mesid', '1'); m1.setAttribute('is_user', 'false');
  const t1 = env.mkEl('div'); t1.className = 'mes_text'; m1.appendChild(t1); env.chatEl.appendChild(m1);

  env.uiBox.OKH.mount();
  await env.flush();

  const dock = env.doc.getElementById('okh-dock');
  assert.equal(env.visTxt(dock).includes('伊丝娜'), false, '原生心声卡片内的假角色名不得污染舞台与人物栏');
  assert.ok(prefCalls.length >= 1 && prefCalls[prefCalls.length - 1].whisperEnabled === true && prefCalls[prefCalls.length - 1].sparksEnabled === true);
  assert.equal(env.fakeWin.__OKH_UI__.getTurnPrefs().whisperVisible, false, '前台显示心声折叠卡默认须关闭');

  // 默认态（Show Don't Tell）：即使楼层原文含 <okh_whisper>，聊天区须 0 张 .okh-whisper-card，不显示任何心声横条
  assert.equal(env.chatEl.querySelectorAll('.okh-whisper-card').length, 0, '默认态前台须完全隐藏心声折叠卡（0 节点）');

  // 玩家到怀表「时间」页主动开启「前台显示心声折叠卡」后，立现默认折叠的原生心声卡，可展开且跨 DOM 重绘保态
  env.findBtns(dock).find(function (b) { return b.getAttribute('aria-label') === '时间'; }).click();
  env.findBtns(dock).find(function (b) { return b.getAttribute('aria-label') === '开启前台显示心声折叠卡'; }).click();
  await env.flush();
  assert.equal(env.fakeWin.__OKH_UI__.getTurnPrefs().whisperVisible, true);

  const wCards = env.chatEl.querySelectorAll('.okh-whisper-card');
  assert.equal(wCards.length, 2, '开启前台显示后，0 楼闭合心声与 1 楼超 8 字流式心声须立即挂载 .okh-whisper-card');
  const w0 = wCards[0];
  assert.equal(t0.nextSibling, w0, '.okh-whisper-card 须紧邻 .mes_text 之后为同级兄弟节点');
  const w0Head = w0.querySelector('.okh-whisper-head');
  const w0Panel = w0.querySelector('.okh-whisper-panel');
  assert.equal(w0Head.getAttribute('aria-expanded'), 'false', '开启前台显示后心声卡默认须折叠');
  assert.equal(w0Panel.hidden, true);
  assert.ok(w0Head.textContent.includes('✦ 此刻心声 · 妮丝') && w0Head.textContent.includes('点击展开心声'));
  assert.ok(w0.querySelector('.okh-whisper-ava'), '已知说话人须显示角色小头像圆点');

  w0Head.click();
  assert.equal(w0Head.getAttribute('aria-expanded'), 'true', '点击心声头须展开');
  assert.equal(w0Panel.hidden, false);
  assert.ok(env.visTxt(w0Panel).includes('指尖早冻得发木') && env.visTxt(w0Panel).includes('炉火旺些的落脚处'));

  // 模拟宿主 React 重绘抹掉卡片后重刷，须从 openStateMap 恢复展开态
  w0.remove();
  env.fakeWin.__OKH_UI__.refresh();
  await env.flush();
  const w0Rebuilt = m0.querySelector('.okh-whisper-card');
  assert.ok(w0Rebuilt && w0Rebuilt.querySelector('.okh-whisper-head').getAttribute('aria-expanded') === 'true', '跨 DOM 重绘须保留已展开状态');
  assert.equal(w0Rebuilt.querySelector('.okh-whisper-panel').hidden, false);

  const bar = env.doc.getElementById('okh-sparks-bar');
  assert.ok(bar && !bar.hidden, '有 <okh_sparks> 时灵感条须挂载可见');
  assert.equal(bar.parentNode && bar.parentNode.id, 'form_sheld', '灵感条须自然挂于 #send_form 之前不遮挡输入框');
  const toggleBtn = env.findBtns(bar).find(function (b) { return b.className.includes('okh-sparks-toggle'); });
  assert.equal(toggleBtn.getAttribute('aria-expanded'), 'false', '灵感条默认收起');
  assert.ok(toggleBtn.textContent.includes('✦ 起笔灵感 (3)') && toggleBtn.textContent.includes('点此展开'), '折叠态须带高辨识标题与首条截断预览');

  // 展开并点击第 2 条灵感：带序号徽章与提示、保留既有草稿且不把序号填进草稿、支持一键撤回
  env.ta.value = '先记一句草稿';
  toggleBtn.click();
  assert.equal(toggleBtn.getAttribute('aria-expanded'), 'true');
  assert.ok(env.visTxt(bar).includes('点选填入草稿，可编辑可撤回，不自动发送'));
  const chips = bar.querySelectorAll('.okh-spark-chip');
  assert.equal(chips.length, 3);
  chips[1].click();
  assert.equal(env.ta.value, '先记一句草稿\n笑着往左边挪半步');
  assert.equal(env.inputEvents.length, 1);

  const undoBtn = env.findBtns(bar).find(function (b) { return b.className.includes('okh-sparks-undo'); });
  assert.ok(undoBtn && !undoBtn.hidden);
  undoBtn.click();
  assert.equal(env.ta.value, '先记一句草稿', '点击「撤回填入」须精确还原填前草稿');
  assert.equal(env.inputEvents.length, 2);

  // 在怀表「时间」页关闭「可选起笔灵感」与「角色后台心声锚定」：灵感条隐藏，已开显隐时历史心声卡仍可读
  env.findBtns(dock).find(function (b) { return b.getAttribute('aria-label') === '关闭可选起笔灵感'; }).click();
  await env.flush();
  assert.equal(bar.hidden, true, '关闭灵感开关后灵感条须立即隐藏不占位');
  assert.equal(prefCalls[prefCalls.length - 1].sparksEnabled, false);

  env.findBtns(dock).find(function (b) { return b.getAttribute('aria-label') === '关闭角色后台心声锚定'; }).click();
  await env.flush();
  assert.equal(prefCalls[prefCalls.length - 1].whisperEnabled, false);
  assert.ok(m0.querySelector('.okh-whisper-card'), '前台显隐开启时关闭后台生成开关，既有历史心声卡仍须保留供重读');

  // 再次关闭「前台显示心声折叠卡」：立即清空全部 .okh-whisper-card 恢复隐藏
  env.findBtns(dock).find(function (b) { return b.getAttribute('aria-label') === '关闭前台显示心声折叠卡'; }).click();
  await env.flush();
  assert.equal(env.chatEl.querySelectorAll('.okh-whisper-card').length, 0, '关闭前台显隐开关须立即移除全部 .okh-whisper-card');

  // CSS 防怀表遮挡与层叠顺序断言：.is-float 须具备 z-index >= 3020 与 --okh-right 避让；390x460 紧凑规则须晚于桌面基础规则
  const cssTxt = fs.readFileSync(path.join(SRC, 'okh_ui.css'), 'utf8');
  assert.match(cssTxt, /#okh-sparks-bar\.is-float[\s\S]*?z-index:\s*3020/);
  assert.match(cssTxt, /#okh-sparks-bar\.is-float[\s\S]*?var\(--okh-right/);
  const firstSparksIdx = cssTxt.indexOf('#okh-sparks-bar {');
  const desktopToggleIdx = cssTxt.search(/#okh-sparks-bar\s+\.okh-sparks-toggle\s*\{[\s\S]*?min-height:\s*36px/);
  assert.ok(firstSparksIdx >= 0 && desktopToggleIdx > firstSparksIdx, '桌面版灵感胶囊须具备 min-height: 36px');
  const afterDesktopCss = cssTxt.slice(desktopToggleIdx);
  assert.match(afterDesktopCss, /@media\s*\(max-width:\s*1000px\)\s*and\s*\(max-height:\s*540px\)\s*\{[\s\S]*?#okh-sparks-bar\s+\.okh-sparks-toggle\s*\{[^}]*min-height:\s*0[\s\S]*?font-size:\s*12px[\s\S]*?#okh-sparks-bar\.is-float\s*\{\s*bottom:\s*56px/, '390x460 短视口紧凑版灵感条规则必须排在桌面基础规则之后，防止层叠覆盖');
  assert.equal(/#okh-sparks-bar/.test(cssTxt.slice(0, firstSparksIdx)), false, '桌面基础灵感条之前不得残留旧版短视口覆盖');

  env.fakeWin.__OKH_UI__.stop();
  assert.equal(env.chatEl.querySelectorAll('.okh-whisper-card').length, 0, '卸载时须清理全部 .okh-whisper-card');
  console.log('2/7 心声默认前台隐藏（Show Don\'t Tell）/按需显隐切换与高辨识 D93 灵感条核验通过');
}

async function _testGroup3WatchStoryBridge() {
  let bridgeState = { unlocked: false, act: 1, realm: 'r1' };
  const cmdCalls = [];
  const env = _createFakeEnv({
    stateMock: {
      version: '1.1.0',
      getFloorState: function () { return { _act: bridgeState.act, _realm: bridgeState.realm, _route: { closing: false } }; },
      getUiOverlay: function () { return { silver: 1200, economy: { realm: bridgeState.realm, silver: 1200, rmb: 8600, moneyText: bridgeState.realm === 'r2' ? '8,600 元' : '12 金 00 银', specialFunds: [] } }; },
      getEconomySummary: function () { return this.getUiOverlay().economy; },
      getWatchStoryBridge: function () { return bridgeState; },
      runWatchStoryCommand: function (cmd, payload) { cmdCalls.push({ cmd, payload }); return { ok: true, status: 'ok', message: '已执行：' + cmd }; },
      listVisibleMemories: function () { return { items: [], canUndo: false }; },
      getBookmarks: function () { return []; }
    }
  });
  env.uiBox.OKH.mount();
  await env.flush();

  const dock = env.doc.getElementById('okh-dock');
  env.findBtns(dock).find(function (b) { return b.getAttribute('aria-label') === '时间'; }).click();
  const bridgeCard = dock.querySelector('.okh-story-bridge');
  assert.ok(bridgeCard && bridgeCard.hidden && bridgeCard.children.length === 0, 'Act 1–3 故事桥卡片须 100% 隐藏且零子节点');

  // Act 4：贯通后展示回响与应急异象高亮
  bridgeState = {
    unlocked: true, act: 4, realm: 'r1', linked: true, watchShiftUnlocked: false, unlinked: false,
    echo: { available: true, pendingCount: 2, emergency: true, label: '凝听此刻回响', emergencyLabel: '表盘忽有急促震颤' },
    shift: { unlocked: false }, epilogue: { ready: false }
  };
  env.fakeWin.__OKH_UI__.refresh();
  await env.flush();
  assert.equal(bridgeCard.hidden, false);
  assert.ok(env.visTxt(bridgeCard).includes('表盘忽有急促震颤'));
  env.findBtns(bridgeCard).find(function (b) { return b.textContent.includes('凝听此刻回响'); }).click();
  assert.equal(cmdCalls[0].cmd, 'listen_echo');
  assert.ok(env.visTxt(bridgeCard).includes('已执行：listen_echo'));

  // Act 5：开放安全夜晚凝神 + 冷却禁点提示 + 切换 keep_night / next_morning 带 arrivalMode & targetBusyNight 触发
  bridgeState = {
    unlocked: true, act: 5, realm: 'r1', linked: true, watchShiftUnlocked: true, unlinked: false,
    echo: { available: false, emptyLabel: '此刻暂无新回响' },
    shift: { unlocked: true, canShiftNow: false, blockReason: '白昼暂不可凝神', label: '借怀表凝神前往对侧', arrivalLabels: { next_morning: '次晨醒来', keep_night: '留在该侧当晚' } },
    epilogue: { ready: false }
  };
  env.fakeWin.__OKH_UI__.refresh();
  await env.flush();
  let shiftBtn = env.findBtns(bridgeCard).find(function (b) { return b.textContent === '借怀表凝神前往对侧'; });
  assert.equal(shiftBtn.disabled, true);
  assert.ok(env.visTxt(bridgeCard).includes('白昼暂不可凝神'));

  bridgeState.shift.canShiftNow = true;
  bridgeState.shift.blockReason = '';
  env.fakeWin.__OKH_UI__.refresh();
  await env.flush();
  env.findBtns(bridgeCard).find(function (b) { return b.textContent === '留在该侧当晚'; }).click();
  shiftBtn = env.findBtns(bridgeCard).find(function (b) { return b.textContent === '借怀表凝神前往对侧'; });
  assert.equal(shiftBtn.disabled, false);
  shiftBtn.click();
  assert.equal(cmdCalls[1].cmd, 'watch_shift');
  assert.equal(cmdCalls[1].payload.arrivalMode, 'keep_night', '切换「留在该侧当晚」须向 sm_flow 传 arrivalMode=keep_night');
  assert.equal(cmdCalls[1].payload.targetBusyNight, true, 'keep_night 须同步传 targetBusyNight=true');

  // Act 6：完全断联后显示余韵句、自动弹出一次尾声说明框且可关闭重开并切换暂停续玩
  bridgeState = {
    unlocked: true, act: 6, realm: 'r1', linked: false, watchShiftUnlocked: false, unlinked: true, fadeStage: 4,
    watchStillNote: '表盘安静如常，余韵落在掌心。',
    epilogue: { ready: true, otherRealm: 'r2', pausedOtherText: '另一处仍停留在离开那刻。', title: '两处安顿后的自由续玩', body: '此刻起可随时在两处各自继续生活。', switchLabel: '前往另一处继续', pauseNote: '离开的那一处时间会静静停驻。' }
  };
  env.fakeWin.__OKH_UI__.refresh();
  await env.flush();
  const modal = env.doc.getElementById('okh-epilogue-modal');
  assert.ok(modal && !modal.hidden, 'Act 6 断联就绪首次须温和弹出尾声说明框');
  assert.ok(env.visTxt(bridgeCard).includes('表盘安静如常'));
  env.findBtns(modal).find(function (b) { return b.textContent === '留在这里继续'; }).click();
  assert.equal(modal.hidden, true);
  env.findBtns(bridgeCard).find(function (b) { return b.textContent === '两处安顿后的自由续玩'; }).click();
  assert.equal(modal.hidden, false, '怀表「时间」页须支持随时重开尾声说明框');
  env.findBtns(modal).find(function (b) { return b.textContent === '前往另一处继续'; }).click();
  assert.equal(cmdCalls[2].cmd, 'epilogue_switch');
  assert.equal(cmdCalls[2].payload.targetRealm, 'r2');

  env.fakeWin.__OKH_UI__.stop();
  console.log('3/7 怀表故事流转桥 Act 1–3 零泄露、Act 4 回响应急、Act 5 凝神门禁及 Act 6 尾声弹窗切换核验通过');
}

function _testGroup4ItemsDynamicMerge() {
  const card = JSON.parse(fs.readFileSync(path.join(OUT, CARD_BASENAME + '.json'), 'utf8'));
  const sb = { OKH: {}, Object: Object, Array: Array, String: String, Number: Number, Boolean: Boolean, RegExp: RegExp, Math: Math, Set: Set, Map: Map, Uint8Array: Uint8Array, TextDecoder: TextDecoder, encodeURIComponent: encodeURIComponent };
  vm.createContext(sb);
  for (const m of ['okh_ui_shot.js', 'okh_ui_scene.js', 'okh_ui_parse.js', 'okh_ui_assets.js']) {
    vm.runInContext(fs.readFileSync(path.join(SRC, m), 'utf8'), sb, { filename: m });
  }
  const OKH = sb.OKH;
  const assets = OKH.assets.createAssetIndex(card.data.extensions.okh_ui.assets);

  // r1：mvu.items 写入栗子小蛋糕 + 同名更新延时留影冰晶片，必须保留其余默认基准物而不抹空行囊
  const aggR1 = OKH.parse.aggregateTimelineState({
    realm: 'r1', floorSnaps: [{}], readIdx: 0, revealedIdx: 0, assets: assets,
    mvu: {
      crystal: { status: 'sealed', at: 0 },
      items: [
        { name: '延时留影冰晶片', holder: '妮丝', state: '已封存成片', desc: '封存了雪地并肩画面。' },
        { name: '栗子小蛋糕', holder: '妮丝', state: '温热', desc: '刚从街角面包铺买回。' }
      ]
    }
  });
  assert.equal(aggR1.items.length, 6, 'r1 须在 5 件基准物之上无损合并新获物品');
  assert.equal(aggR1.items[0].state, '已封存留影');
  assert.ok(aggR1.items.some(function (it) { return it.name === '共同旅行钱袋'; }), '合并新物不得丢失基准钱袋');
  assert.ok(aggR1.items.some(function (it) { return it.name === '栗子小蛋糕' && it.state === '温热'; }));

  // 后台移除栗子小蛋糕后不再残留
  const aggR1Removed = OKH.parse.aggregateTimelineState({
    realm: 'r1', floorSnaps: [{}], readIdx: 0, revealedIdx: 0, assets: assets,
    mvu: { items: [] }
  });
  assert.equal(aggR1Removed.items.some(function (it) { return it.name === '栗子小蛋糕'; }), false);

  // r2：在 4 件密封现代基准物之上合并草莓小蛋糕，并自动拦截任何西幻专属词物品
  assets.setActiveRealm('r2');
  const aggR2 = OKH.parse.aggregateTimelineState({
    realm: 'r2', floorSnaps: [{}], readIdx: 0, revealedIdx: 0, assets: assets, moneyText: '8,558 元',
    mvu: { items: ['草莓小蛋糕', '北境防寒行装'] }
  });
  assert.equal(aggR2.items.length, 5, 'r2 须保留 4 件密封现代基准物并合并草莓小蛋糕');
  assert.ok(aggR2.items.some(function (it) { return it.name === '草莓小蛋糕'; }));
  assert.equal(aggR2.items.some(function (it) { return /防寒行装/.test(it.name); }), false);
  // 同步验证 #1 前端只读解析：稳住封存后魔力一断光影消散恢复通透薄冰片，无 mvu.crystal 兜底亦须判 sealed 而非 failed
  const proseDismissSnap = OKH.parse.parseFloorSnapshot(
    '妮丝立刻念出修正短咏唱稳住封存，金纹沉入晶石深处。你点亮查看成片后松开手，魔力一断，空中浮动的投影光影随即消散，晶面恢复了通透的薄冰片模样。',
    false,
    assets.speakerCodeOf
  );
  assert.equal(proseDismissSnap.crystalOutcome, 'sealed', '断魔收起投影不得把已封存成片降级为 failed');
  const aggNoMvuCrystal = OKH.parse.aggregateTimelineState({
    realm: 'r1', floorSnaps: [proseDismissSnap], readIdx: 0, revealedIdx: 0, assets: assets, mvu: {}
  });
  assert.equal(aggNoMvuCrystal.items[0].state, '已封存留影', '无 mvu.crystal 兜底时也须正确展示已封存留影');
  const memDismissSnap = OKH.parse.parseFloorSnapshot(
    '你点亮查看成片后松开手，魔力一断，光影消散恢复通透薄冰片。\n<Memory><!--\n#物品追踪\n[延时留影冰晶片]|状态:已封存成片\n--></Memory>',
    false,
    assets.speakerCodeOf
  );
  const aggMemCrystal = OKH.parse.aggregateTimelineState({
    realm: 'r1', floorSnaps: [memDismissSnap], readIdx: 0, revealedIdx: 0, assets: assets, mvu: {}
  });
  assert.match(aggMemCrystal.items[0].state, /已封存/, '带 [延时留影冰晶片] Memory 与断魔收起描写时严禁降级为试拍未成');
  console.log('4/7 r1/r2 随身物品动态合并与断魔收起投影防误判 failed 核验通过');
}

async function _testGroup5And6SceneryClipAndProfile() {
  const bmStore = [];
  let profileData = null;
  const env = _createFakeEnv({
    stateMock: {
      version: '1.1.0',
      getFloorState: function () { return { _act: 1, _realm: 'r1', _route: { closing: false } }; },
      getUiOverlay: function () {
        return {
          silver: 1200,
          economy: { realm: 'r1', silver: 1200, moneyText: '12 金 00 银', specialFunds: [] },
          profile: profileData
        };
      },
      getEconomySummary: function () { return this.getUiOverlay().economy; },
      getWatchStoryBridge: function () { return { unlocked: false, act: 1, realm: 'r1' }; },
      listVisibleMemories: function () { return { items: [], canUndo: false }; },
      getBookmarks: function () { return bmStore.slice(); },
      addBookmark: function (spec) {
        const idx = bmStore.findIndex(function (b) { return b.id === spec.id; });
        const item = { id: spec.id, title: spec.title, summary: spec.summary, imageId: spec.imageId || '', origin: { messageId: spec.messageId || 0 }, people: [] };
        if (idx >= 0) bmStore[idx] = item; else bmStore.push(item);
        return item;
      },
      removeBookmark: function (id) {
        const idx = bmStore.findIndex(function (b) { return b.id === id; });
        if (idx >= 0) bmStore.splice(idx, 1);
      }
    }
  });
  env.uiBox.OKH.mount();
  await env.flush();

  const dock = env.doc.getElementById('okh-dock');
  // 5A. 无 profile 时「自身」与「人物详情」均不出现空框
  env.findBtns(dock).find(function (b) { return b.getAttribute('aria-label') === '自身'; }).click();
  const advBox = dock.querySelector('.okh-adv-card');
  assert.ok(advBox && advBox.hidden, '无历练与负伤记录时自身栏须隐藏历练卡不留空框');

  // 5B. D81 沿途风景夹入回忆册与缩略图
  env.findBtns(dock).find(function (b) { return b.getAttribute('aria-label') === '收藏'; }).click();
  const clipBtn = env.findBtns(dock).find(function (b) { return b.textContent === '夹入回忆册'; });
  assert.ok(clipBtn, '沿途风景卡片须提供「夹入回忆册」按钮');
  clipBtn.click();
  await env.flush();
  assert.equal(bmStore.length, 1);
  assert.equal(bmStore[0].id, 'bm_scene_s01');
  assert.equal(bmStore[0].imageId, 's01');
  assert.equal(bmStore[0].title, '霜叶谷');
  assert.ok(env.findBtns(dock).some(function (b) { return b.textContent === '已夹入'; }), '夹入后按钮须切换为「已夹入」');
  const thumbs = dock.querySelectorAll('.okh-mark-thumb');
  assert.equal(thumbs.length, 1, '带 imageId 的风景书签须在回忆册列表渲染缩略图');
  assert.ok(thumbs[0].style.backgroundImage.includes('data:image/webp;base64,'));
  // 5C. 夹入 #0 楼风景后不得与「收藏当前阅读楼层（#0）」互斥冲突，两者须独立共存
  const floorMarkBtn = env.findBtns(dock).find(function (b) { return b.textContent === '收藏当前阅读楼层（#0）'; });
  assert.ok(floorMarkBtn, '夹入风景卡片后，当前楼层 #0 按钮仍应为「收藏当前阅读楼层（#0）」而非误变取消');
  floorMarkBtn.click();
  await env.flush();
  assert.equal(bmStore.length, 2, '风景书签 bm_scene_s01 与楼层书签 bm_floor_0 须独立共存');
  assert.ok(bmStore.some(function (b) { return b.id === 'bm_scene_s01'; }) && bmStore.some(function (b) { return b.id === 'bm_floor_0'; }));

  // 6. 注入 D14/D99 profile 后，「自身」显示历练与状态、「人物详情 c1」显示负伤与亲近笔记
  profileData = {
    adventure: {
      injuries: { self: '左腕轻微冻伤', c1: '脚踝扭伤未全好' },
      skills: ['冰晶导魔稳流'],
      certs: ['二阶正规冒险者徽章']
    },
    intimacy: { c1: ['偏爱靠在哥哥左手边取暖'] }
  };
  env.fakeWin.__OKH_UI__.refresh();
  await env.flush();
  env.findBtns(dock).find(function (b) { return b.getAttribute('aria-label') === '自身'; }).click();
  assert.equal(advBox.hidden, false);
  const advTxt = env.visTxt(advBox);
  assert.ok(advTxt.includes('历练与状态') && advTxt.includes('冰晶导魔稳流') && advTxt.includes('二阶正规冒险者徽章') && advTxt.includes('左腕轻微冻伤'));

  env.findBtns(dock).find(function (b) { return b.getAttribute('aria-label') === '人物'; }).click();
  env.findBtns(dock).find(function (b) { return (b.getAttribute('aria-label') || '').includes('查看妮丝的详细状态'); }).click();
  const detailTxt = env.visTxt(dock);
  assert.ok(detailTxt.includes('亲近与身体笔记') && detailTxt.includes('偏爱靠在哥哥左手边取暖') && detailTxt.includes('脚踝扭伤未全好'));

  env.fakeWin.__OKH_UI__.stop();
  console.log('5/7 & 6/7 D81 沿途风景夹入回忆册缩略图及 D14/D99 历练与亲近笔记零空态/渲染核验通过');
}

async function _testGroup6bZeroEarlyNotesBidirectionalSync() {
  let latestAutoPrewrite = true;
  const chatMetaRef = {};
  const env = _createFakeEnv({
    chatId: 'v11_r26_zero_d70_sync',
    chatArr: [
      { is_user: false, mes: '妮丝：[微笑]“哥哥，往左边一点。”' },
      { is_user: true, mes: '好，我往左边挪半步。' },
      { is_user: false, mes: '妮丝：[开心]“就这样站稳别动哦！”' }
    ],
    stateMock: {
      version: '1.1.0',
      getFloorState: function () { return { _act: 1, _realm: 'r1', _route: { closing: false } }; },
      getUiOverlay: function () { return { silver: 1200, economy: { realm: 'r1', silver: 1200, moneyText: '12 金 00 银', specialFunds: [] } }; },
      getEconomySummary: function () { return { realm: 'r1', silver: 1200, moneyText: '12 金 00 银', specialFunds: [] }; },
      getWatchStoryBridge: function () { return { unlocked: false, act: 1, realm: 'r1' }; },
      listVisibleMemories: function () { return { items: [], canUndo: false }; },
      getBookmarks: function () { return []; },
      // 模拟真实多楼层场景：#0 楼旧快照仍为默认 autoPrewrite=true，而 setDiaryAutoPrewrite 写入最新楼（由 getDiarySnapshot() 返回）
      listVisibleDiary: function (q) {
        const atOldFloor = q && Number.isInteger(q.maxMessageId) && q.maxMessageId < 2;
        return {
          available: true,
          autoPrewrite: atOldFloor ? true : latestAutoPrewrite,
          pages: [],
          pendingItems: [],
          pendingCount: 0,
          materialCount: 0
        };
      },
      getDiarySnapshot: function (maxId) {
        const atOldFloor = Number.isInteger(maxId) && maxId < 2;
        return { autoPrewrite: atOldFloor ? true : latestAutoPrewrite, pages: [], materials: [], queue: [] };
      },
      setDiaryAutoPrewrite: function (en) { latestAutoPrewrite = Boolean(en); return { ok: true, autoPrewrite: latestAutoPrewrite }; }
    }
  });
  const origGetCtx = env.fakeWin.SillyTavern.getContext;
  env.fakeWin.SillyTavern.getContext = function () {
    const ctx = origGetCtx();
    ctx.chatMetadata = chatMetaRef;
    return ctx;
  };
  env.uiBox.OKH.mount();
  await env.flush();

  const CONSENT_KEY = env.uiBox.OKH.diaryRunner.CONSENT_KEY;
  assert.equal(env.fakeWin.localStorage.getItem(CONSENT_KEY), null, '未操作零楼前不应自动跳过 D70 确认');
  env.fakeWin.__OKH_UI__.openZero('home');
  assert.ok(env.fakeWin.__OKH_ZERO_HOST__, '零楼打开后应注册 __OKH_ZERO_HOST__ 桥接');

  // 1) 零楼确认开启 earlyNotes=true -> 立即写通 CONSENT_KEY='1' 与 autoPrewrite=true，怀表不再重复弹确认
  env.fakeWin.__OKH_ZERO_HOST__.onSaveEarly(true);
  await env.flush();
  assert.equal(env.fakeWin.localStorage.getItem(CONSENT_KEY), '1', '零楼确认 earlyNotes=true 须同步写入 CONSENT_KEY=1');
  assert.equal(env.fakeWin.__OKH_UI__.getDiaryRunnerStatus().costConsentAck, true);
  assert.equal(latestAutoPrewrite, true);
  assert.equal(chatMetaRef.okh_zero && chatMetaRef.okh_zero.earlyNotes, true);

  const dock = env.doc.getElementById('okh-dock');
  env.findBtns(dock).find(function (b) { return b.getAttribute('aria-label') === '收藏'; }).click();
  const consentBox = dock.querySelector('.okh-diary-consent');
  assert.ok(consentBox && consentBox.hidden === true, '零楼已确认后进怀表私人记录不得重复弹第二次确认');

  // 2) 零楼取消 earlyNotes=false -> 立即关闭自动预写
  env.fakeWin.__OKH_ZERO_HOST__.onSaveEarly(false);
  await env.flush();
  assert.equal(latestAutoPrewrite, false, '零楼关闭 earlyNotes=false 须同步关闭自动预写');
  assert.equal(chatMetaRef.okh_zero.earlyNotes, false);

  // 3) 零楼 onBegin({ earlyNotes: true }) -> 同步启用预写与确认态
  env.fakeWin.__OKH_ZERO_HOST__.onBegin({ profile: { name: '哥哥', about: '' }, earlyNotes: true });
  await env.flush();
  assert.equal(latestAutoPrewrite, true);
  assert.equal(env.fakeWin.localStorage.getItem(CONSENT_KEY), '1');
  assert.equal(chatMetaRef.okh_zero.earlyNotes, true);

  // 4) 反向同步与多楼层顶部滚动防弹回：视口停在 #0 楼时关闭再重开，按钮文案与 zeroState.earlyNotes 绝不弹回死锁
  const togglePreBtn = env.findBtns(dock).find(function (b) { return b.getAttribute('aria-label') === '切换日记自动预写'; });
  assert.ok(togglePreBtn, '怀表收藏页应有切换日记自动预写按钮');
  assert.equal(togglePreBtn.textContent, '关闭日记自动预写');
  togglePreBtn.click();
  await env.flush();
  assert.equal(latestAutoPrewrite, false);
  assert.equal(togglePreBtn.textContent, '开启日记自动预写', '视口停在旧楼 #0 时关闭预写后按钮文案须切为「开启日记自动预写」不得弹回');
  assert.equal(chatMetaRef.okh_zero.earlyNotes, false, '怀表关闭预写须反向同步 zeroState.earlyNotes=false');

  togglePreBtn.click();
  await env.flush();
  assert.equal(latestAutoPrewrite, true, '再次点击须成功重新开启自动预写而非重复提交 false');
  assert.equal(togglePreBtn.textContent, '关闭日记自动预写');
  assert.equal(chatMetaRef.okh_zero.earlyNotes, true, '怀表重开预写须反向同步 zeroState.earlyNotes=true');

  env.fakeWin.__OKH_UI__.stop();
  console.log('6b/7 R26 零楼 earlyNotes 与怀表 D70 预写引擎双向同步及多楼层顶部防弹回核验通过');
}

async function _testGroup6cZeroLitePackImport() {
  const mkZeroFloorDom = function (env) {
    const m0 = env.mkEl('div'); m0.className = 'mes'; m0.setAttribute('mesid', '0'); m0.setAttribute('is_user', 'false');
    const blk = env.mkEl('div'); blk.className = 'mes_block';
    const t0 = env.mkEl('div'); t0.className = 'mes_text';
    blk.appendChild(t0); m0.appendChild(blk); env.chatEl.appendChild(m0);
    return m0;
  };

  // 0) 源码去毒断言：okh_ui_host.js 不得再调用受 ACL 禁用的 Tauri dialog/fs 或在 WebView2 锁死的 showOpenFilePicker
  const hostSrc = fs.readFileSync(path.join(SRC, 'okh_ui_host.js'), 'utf8');
  assert.equal(hostSrc.includes('plugin:dialog|open'), false, 'okh_ui_host.js 不得再调用 plugin:dialog|open');
  assert.equal(hostSrc.includes('plugin:fs|'), false, 'okh_ui_host.js 不得再调用 plugin:fs|*');
  assert.equal(hostSrc.includes('showOpenFilePicker'), false, 'okh_ui_host.js 不得再调用 showOpenFilePicker');

  // 1) 轻版卡：零楼封面与 #0 顶栏导包 + Tauri 500ms 纯人话拖拽引导 + 非 Tauri 同步 input[type=file] + 三处拖拽导入全通
  const okhpPath = path.join(DIST, 'frost_pack_v2.okhp');
  const okhpBuf = fs.readFileSync(okhpPath);
  const okhpArrBuf = okhpBuf.buffer.slice(okhpBuf.byteOffset, okhpBuf.byteOffset + okhpBuf.byteLength);
  const badArrBuf = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]).buffer;
  const importedResumeTexts = [];

  const liteEnv = _createFakeEnv({
    cardBasename: LITE_CARD_BASENAME,
    chatId: 'v11_r28_lite_pack_chat',
    stateMock: {
      version: '1.1.0',
      getFloorState: function () { return { _act: 1, _realm: 'r1', _route: { closing: false } }; },
      getUiOverlay: function () { return { silver: 1200, economy: { realm: 'r1', silver: 1200, moneyText: '12 金 00 银', specialFunds: [] } }; },
      getEconomySummary: function () { return { realm: 'r1', silver: 1200, moneyText: '12 金 00 银', specialFunds: [] }; },
      getWatchStoryBridge: function () { return { unlocked: false, act: 1, realm: 'r1' }; },
      listVisibleMemories: function () { return { items: [], canUndo: false }; },
      getBookmarks: function () { return []; },
      importResumePackage: function (raw) { importedResumeTexts.push(String(raw || '')); return { ok: false, reason: '已收到拖入续玩包校验' }; }
    }
  });
  mkZeroFloorDom(liteEnv);
  liteEnv.uiBox.OKH.mount();
  await liteEnv.flush();

  const pkBefore = liteEnv.fakeWin.__OKH_UI__.getPackStatus();
  assert.equal(pkBefore.mode, 'lite', '轻版卡 packMode 须为 lite');
  assert.equal(pkBefore.loaded, false, '轻版卡初始未导入图包时 loaded 须为 false');

  const frameBefore = liteEnv.doc.getElementById('okh-zero-frame');
  assert.ok(frameBefore && frameBefore.srcdoc, '轻版首开应自动渲染零楼封面 iframe');
  assert.ok(frameBefore.srcdoc.includes('hostPackBtn') && frameBefore.srcdoc.includes('hostPackNote') && frameBefore.srcdoc.includes('onPickAndImportPack') && frameBefore.srcdoc.includes('getPackStatus') && frameBefore.srcdoc.includes('frost_pack_v2.okhp'), '轻版零楼 srcdoc 须含按钮、拖拽提示与桥接');
  assert.ok(frameBefore.srcdoc.includes('#signed{top:calc(100% + 4px)}'), '轻版竖屏零楼须补齐 #signed 防重叠偏移规则');
  assert.ok(frameBefore.srcdoc.includes('"packMode":"lite"') && frameBefore.srcdoc.includes('"packLoaded":false'), '轻版未导入态须向零楼透传 packMode=lite & packLoaded=false');

  const liteBar = liteEnv.chatEl.querySelector('.okh-zero-bar');
  assert.ok(liteBar, '轻版 #0 顶部快捷栏须已挂载');
  const litePackBtnBefore = liteBar.querySelector('.okh-zero-pack');
  assert.ok(litePackBtnBefore && litePackBtnBefore.tagName === 'BUTTON', '轻版 #0 顶部快捷栏导包控件须为 <button class="okh-zero-pack">');
  assert.equal(litePackBtnBefore.textContent, '导入图包');

  // 1a) 非 Tauri 环境：同步调用原生 <input type="file"> 正常选入 .okhp 与 .json（无 500ms 抢先超时）
  const hostMod = liteEnv.uiBox.OKH.host.createHost();
  const origCreateEl = liteEnv.doc.createElement;
  let mockFileToFeed = null;
  liteEnv.doc.createElement = function (tag) {
    const el = origCreateEl(tag);
    if (String(tag).toLowerCase() === 'input') {
      const origClick = el.click;
      el.click = function () {
        if (mockFileToFeed) {
          el.files = [mockFileToFeed];
          el.dispatchEvent({ type: 'change', target: el });
          return;
        }
        return origClick.call(el);
      };
    }
    return el;
  };
  mockFileToFeed = { name: 'frost_pack_v2.okhp', arrayBuffer: function () { return Promise.resolve(okhpArrBuf); } };
  const webOkhpRes = await hostMod.pickLocalFile({ accept: '.okhp', asText: false });
  assert.equal(webOkhpRes.ok, true);
  assert.equal(webOkhpRes.via, 'input');
  assert.equal(webOkhpRes.buffer.byteLength, okhpArrBuf.byteLength);
  mockFileToFeed = { name: 'resume.json', text: function () { return Promise.resolve('{"format":"okh_resume_v1"}'); } };
  const webJsonRes = await hostMod.pickLocalFile({ accept: '.json', asText: true });
  assert.equal(webJsonRes.ok, true);
  assert.equal(webJsonRes.via, 'input');
  assert.equal(webJsonRes.text, '{"format":"okh_resume_v1"}');
  mockFileToFeed = null;

  // 1b) Tauri 客户端静默拦截弹框（无 blur）：500ms 内返回纯人话 drag_hint（严禁任何 ACL/fsa/tauri 黑话）
  liteEnv.fakeWin.__TAURI_INTERNALS__ = {};
  const tauriHintOkhp = await hostMod.pickLocalFile({ accept: '.okhp', asText: false });
  assert.equal(tauriHintOkhp.ok, false);
  assert.equal(tauriHintOkhp.cancelled, false);
  assert.equal(tauriHintOkhp.via, 'drag_hint');
  assert.ok(tauriHintOkhp.reason.includes('拖到本画面') && !/tauri|ACL|fsa|WebView/i.test(tauriHintOkhp.reason), 'Tauri .okhp 引导须为纯人话零黑话');
  const tauriHintJson = await hostMod.pickLocalFile({ accept: '.json', asText: true });
  assert.equal(tauriHintJson.ok, false);
  assert.equal(tauriHintJson.via, 'drag_hint');
  assert.ok(tauriHintJson.reason.includes('拖入此弹窗') && !/tauri|ACL|fsa|WebView/i.test(tauriHintJson.reason), 'Tauri .json 引导须为纯人话零黑话');
  liteEnv.doc.createElement = origCreateEl;

  // 1c) #0 顶栏点击在 Tauri 下显示纯人话引导，随后经零楼 #okh-zero-wrap 拖入坏包报错再拖入真实 frost_pack_v2.okhp 成功就绪并清空栏内旧报错
  litePackBtnBefore.click();
  await liteEnv.flush();
  const hintNote = liteEnv.chatEl.querySelector('.okh-zero-pack-msg');
  assert.ok(hintNote && hintNote.textContent.includes('拖到本画面'), 'Tauri 下点 #0 顶栏须显示拖拽引导小字');

  const zeroWrap = liteEnv.doc.getElementById('okh-zero-wrap');
  const pushedToFrame = [];
  frameBefore.contentWindow = { __OKH_ZERO_SET_PACK__: function (st) { pushedToFrame.push(st); } };
  zeroWrap.dispatchEvent({ type: 'drop', preventDefault: function () {}, dataTransfer: { files: [{ name: 'bad.okhp', arrayBuffer: function () { return Promise.resolve(badArrBuf); } }] } });
  await liteEnv.flush();
  assert.equal(liteEnv.fakeWin.__OKH_UI__.getPackStatus().loaded, false);
  assert.ok(pushedToFrame.some(function (st) { return st && st.errMsg && st.errMsg.includes('格式不符'); }), '零楼拖入坏包须报错');

  zeroWrap.dispatchEvent({ type: 'drop', preventDefault: function () {}, dataTransfer: { files: [{ name: 'frost_pack_v2.okhp', arrayBuffer: function () { return Promise.resolve(okhpArrBuf); } }] } });
  await liteEnv.flush();
  const pkAfter = liteEnv.fakeWin.__OKH_UI__.getPackStatus();
  assert.equal(pkAfter.loaded, true, '零楼拖入真实 frost_pack_v2.okhp 须成功加载');
  assert.equal(pkAfter.hasPoses, true);
  assert.equal(pkAfter.hasScenes, true);
  assert.equal(pkAfter.hasR2, true);
  const litePackBtnAfter = liteEnv.chatEl.querySelector('.okh-zero-pack');
  assert.ok(litePackBtnAfter && litePackBtnAfter.textContent === '图包已就绪' && litePackBtnAfter.className.includes('is-ready'), '导入成功后 #0 顶栏须切为「图包已就绪」');
  assert.equal(liteEnv.chatEl.querySelectorAll('.okh-zero-pack-msg').length, 0, '零楼拖入成功后 #0 顶栏旧提示须清空');

  // 1d) 清除缓存后验证怀表「离线美术图包」卡片拖拽导入真实 frost_pack_v2.okhp
  await liteEnv.fakeWin.__OKH_UI__.clearArtPack();
  await liteEnv.flush();
  assert.equal(liteEnv.fakeWin.__OKH_UI__.getPackStatus().loaded, false);
  const watchDock = liteEnv.doc.getElementById('okh-dock');
  const packFoldEl = watchDock.querySelector('.okh-pack-fold');
  assert.ok(packFoldEl, '轻版怀表须存在 .okh-pack-fold 卡片');
  packFoldEl.dispatchEvent({ type: 'drop', preventDefault: function () {}, dataTransfer: { files: [{ name: 'frost_pack_v2.okhp', arrayBuffer: function () { return Promise.resolve(okhpArrBuf); } }] } });
  await liteEnv.flush();
  assert.equal(liteEnv.fakeWin.__OKH_UI__.getPackStatus().loaded, true, '怀表图包卡片拖入真实 frost_pack_v2.okhp 须成功加载');

  // 1e) 验证跨聊天续玩弹窗支持拖入 .json 文件读取并送交 importResumePackage
  liteEnv.fakeWin.__OKH_UI__.openResume();
  const resumeMask = liteEnv.doc.getElementById('okh-resume-modal');
  assert.ok(resumeMask && !resumeMask.hidden, '续玩弹窗须成功打开');
  resumeMask.dispatchEvent({ type: 'drop', preventDefault: function () {}, dataTransfer: { files: [{ name: 'save.json', text: function () { return Promise.resolve('{"format":"okh_resume_v1","tag":"drop_ok"}'); } }] } });
  await liteEnv.flush();
  assert.ok(importedResumeTexts.some(function (t) { return t.includes('drop_ok'); }), '续玩弹窗拖入 .json 须读取文本并送交导入流程');

  // 1f) 冷启动 iframe load 回放与重开零楼透传 packLoaded=true
  const replayList = [];
  frameBefore.contentWindow = { __OKH_ZERO_SET_PACK__: function (st) { replayList.push(st); } };
  frameBefore.dispatchEvent({ type: 'load', target: frameBefore });
  assert.ok(replayList.length === 1 && replayList[0].loaded === true);
  liteEnv.fakeWin.__OKH_UI__.openZero('home');
  const frameAfter = liteEnv.doc.getElementById('okh-zero-frame');
  assert.ok(frameAfter && frameAfter.srcdoc.includes('"packLoaded":true'));
  await liteEnv.fakeWin.__OKH_UI__.clearArtPack();
  await liteEnv.flush();
  const litePackBtnCleared = liteEnv.chatEl.querySelector('.okh-zero-pack');
  assert.ok(litePackBtnCleared && litePackBtnCleared.textContent === '导入图包' && !litePackBtnCleared.className.includes('is-ready'));
  liteEnv.fakeWin.__OKH_UI__.stop();

  // 2) 完整版卡：零楼首页 srcdoc 与 #0 顶部快捷栏均不渲染任何导入图包按钮
  const fullEnv = _createFakeEnv({ cardBasename: CARD_BASENAME, chatId: 'v11_r28_full_pack_chat' });
  mkZeroFloorDom(fullEnv);
  fullEnv.uiBox.OKH.mount();
  await fullEnv.flush();
  assert.equal(fullEnv.fakeWin.__OKH_UI__.getPackStatus().mode, 'full');
  const fullFrame = fullEnv.doc.getElementById('okh-zero-frame');
  assert.ok(fullFrame && fullFrame.srcdoc.includes('"packMode":"full"'));
  assert.equal(fullFrame.srcdoc.includes('hostPackBtn'), false, '完整版零楼 srcdoc 不得注入导入图包按钮');
  const fullBar = fullEnv.chatEl.querySelector('.okh-zero-bar');
  assert.ok(fullBar, '完整版 #0 顶部快捷栏须正常挂载');
  assert.equal(fullBar.querySelectorAll('.okh-zero-pack').length, 0, '完整版 #0 顶部快捷栏不得出现导入图包按钮');
  fullEnv.fakeWin.__OKH_UI__.stop();

  console.log('6c/7 R28.4 同步原生 file、Tauri 500ms 纯人话拖拽引导及零楼/怀表/续玩三处拖拽导入核验通过');
}

function _testGroup7ComplianceAndGates() {
  const extrasLines = fs.readFileSync(path.join(SRC, 'okh_ui_extras.js'), 'utf8').split(/\r?\n/).length;
  const runnerLines = fs.readFileSync(path.join(SRC, 'okh_ui_diary_runner.js'), 'utf8').split(/\r?\n/).length;
  const panelLines = fs.readFileSync(path.join(SRC, 'okh_author_panel.js'), 'utf8').split(/\r?\n/).length;
  assert.ok(extrasLines <= 600, 'okh_ui_extras.js 超过 600 行上限: ' + extrasLines);
  assert.ok(runnerLines <= 450, 'okh_ui_diary_runner.js 超过 450 行上限: ' + runnerLines);
  assert.ok(panelLines <= 600, 'okh_author_panel.js 超过 600 行上限: ' + panelLines);

  for (const mod of UI_MODULES) {
    const raw = fs.readFileSync(path.join(SRC, mod), 'utf8');
    const head = raw.slice(0, 580);
    for (const tag of ['@module', '@updated', '@status', '@reason']) {
      assert.ok(head.includes(tag), mod + ' 缺少头注释 ' + tag);
    }
    const sp = SPOILER_RE.exec(raw);
    assert.equal(sp, null, mod + ' 命中剧透词: ' + (sp && sp[0]));
    const mc = MODERN_CURRENCY_RE.exec(raw);
    assert.equal(mc, null, mod + ' 命中现代货币明文: ' + (mc && mc[0]));
    const bn = BANNED_RE.exec(raw);
    assert.equal(bn, null, mod + ' 命中 13 项禁用词: ' + (bn && bn[0]));
    assert.equal(HTML_ESCAPE_RE.exec(raw), null, mod + ' 含 HTML5 逃逸危险序列');
  }
  const cssRaw = fs.readFileSync(path.join(SRC, 'okh_ui.css'), 'utf8');
  assert.equal(SPOILER_RE.exec(cssRaw), null, 'okh_ui.css 命中剧透词');
  assert.equal(BANNED_RE.exec(cssRaw), null, 'okh_ui.css 命中 13 项禁用词');

  assert.equal(_sha256(fs.readFileSync(path.join(DIST, '霜叶谷的初雪_A01.json'))), EXPECTED_A01_SHA256);
  assert.equal(_sha256(fs.readFileSync(path.join(DIST, '霜叶谷的初雪_A01.1.json'))), EXPECTED_A011_SHA256);

  const manifestPath = path.join(DIST, 'manifest_v04_ui.json');
  const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : null;
  if (manifest && manifest.version === '1.1.0') {
    const uiScript = fs.readFileSync(path.join(OUT, 'okh_ui_script.js'), 'utf8');
    const scriptBytes = Buffer.byteLength(uiScript, 'utf8');
    assert.ok(scriptBytes < 520 * 1024, '1.1.0 okh_ui_script.js 体积超限: ' + scriptBytes);
    assert.equal(HTML_ESCAPE_RE.exec(uiScript), null);
    assert.equal(SPOILER_RE.exec(uiScript), null);
    assert.equal(MODERN_CURRENCY_RE.exec(uiScript), null);
    assert.equal(BANNED_RE.exec(uiScript), null);
    new vm.Script(uiScript, { filename: 'okh_ui_script.js' });

    assert.equal(manifest.modules.length, 11);
    assert.equal(manifest.stateModules.length, 20);
    assert.equal(manifest.regexCount, 11);
    const fullCard = decodePngCard(fs.readFileSync(path.join(DIST, CARD_BASENAME + '.png')));
    const liteCard = decodePngCard(fs.readFileSync(path.join(DIST, LITE_CARD_BASENAME + '.png')));
    const authorCard = decodePngCard(fs.readFileSync(path.join(DIST, AUTHOR_CARD_BASENAME + '.png')));
    assert.equal(fullCard.data.character_version, '1.1.0');
    assert.equal(liteCard.data.character_version, '1.1.0');
    assert.equal(fullCard.data.extensions.regex_scripts.length, 11);
    assert.equal(fullCard.data.extensions.okh_state.version, '1.1.0');
    assert.equal(fullCard.data.extensions.okh_state.modules.length, 20);
    assert.equal(authorCard.data.character_version, '1.1.0-author-test');
    console.log('7/7 1.1.0 全量门禁通过（11 模块 ' + scriptBytes + ' B < 520 KiB，extras ' + extrasLines + '/600、runner ' + runnerLines + '/450、panel ' + panelLines + '/600，11 正则，A01/A01.1 未动）');
  } else {
    console.log('7/7 1.1.0 前端 11 模块源码门禁通过（extras ' + extrasLines + '/600、runner ' + runnerLines + '/450、panel ' + panelLines + '/600，待合拢 1.1.0 总装）');
  }
}

async function runV11FrontendTests() {
  _testGroup1RegexesAndZeroPollution();
  await _testGroup2SparksAndTurnPrefs();
  await _testGroup3WatchStoryBridge();
  _testGroup4ItemsDynamicMerge();
  await _testGroup5And6SceneryClipAndProfile();
  await _testGroup6bZeroEarlyNotesBidirectionalSync();
  await _testGroup6cZeroLitePackImport();
  _testGroup7ComplianceAndGates();
}

if (require.main === module) {
  runV11FrontendTests().catch(function (err) {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { runV11FrontendTests: runV11FrontendTests };
