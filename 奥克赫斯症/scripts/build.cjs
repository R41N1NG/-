/**
 * @module      build
 * @updated     2026-12-12 10:25
 * @status      active
 * @reason      实现《医院》双体量Spec V2构建管线：按严格拓扑顺序拼装8模块IIFE运行库、静态世界书13条、动态预注入世界书8组、4条正则管道及13件WebP资产，同步产出离线完整版与图链轻版
 * @provides    { buildAll, assembleRuntimeBundle, loadWebpDataUris }
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { extractWorldbookEntries, extractPreinjectedPacks } = require('./build_worldbook.cjs');
const { buildRegexScripts } = require('./build_regex.cjs');
const { buildCardMeta } = require('../src/card/card_meta.cjs');
const DATA = require('../src/app/hosp_app_data.js');

const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');

// 严格按单向依赖拓扑顺序拼接 8 个运行模块（Core -> Data -> Parse/Rules/Worldbook/Ledger -> Adapter -> HUD）
const MODULE_BUILD_ORDER = [
  'src/core/hosp_core_store.js',
  'src/app/hosp_app_data.js',
  'src/app/hosp_app_parse.js',
  'src/app/hosp_app_rules.js',
  'src/app/hosp_app_worldbook.js',
  'src/app/hosp_app_ledger.js',
  'src/app/hosp_app_adapter.js',
  'src/app/hosp_app_hud.js'
];

// 默认图链轻版远端 WebP 前缀（支持宿主 IndexedDB / 本地目录 / 远程 CDN / 纯 CSS 降级）
const DEFAULT_CDN_BASE = 'https://raw.githubusercontent.com/R41N1NG/-/main/hospital';

/**
 * 读取全部 13 件生产级 WebP 文件并校验 RIFF....WEBP 魔数字节头，返回 Base64 Data URI 映射
 */
function loadWebpDataUris() {
  const out = {};
  for (const [key, relPath] of Object.entries(DATA.ASSET_MANIFEST)) {
    const abs = path.join(ROOT, relPath);
    if (!fs.existsSync(abs)) {
      throw new Error('构建缺件：未找到 WebP 资产 ' + abs);
    }
    const buf = fs.readFileSync(abs);
    if (buf.slice(0, 4).toString('ascii') !== 'RIFF' || buf.slice(8, 12).toString('ascii') !== 'WEBP') {
      throw new Error('WebP 魔数字节头校验失败：' + relPath);
    }
    out[key] = 'data:image/webp;base64,' + buf.toString('base64');
  }
  return out;
}

/**
 * 拼接 IIFE 单文件运行库（离线版内嵌 13 件 WebP Data URI，轻版走图链降级）
 */
function assembleRuntimeBundle(options = {}) {
  const mode = options.mode === 'light' ? 'light' : 'offline';
  const packs = extractPreinjectedPacks();
  const assetsMap = mode === 'offline' ? loadWebpDataUris() : {};
  const cdnBase = mode === 'light' ? (options.cdnBase || DEFAULT_CDN_BASE) : '';

  const parts = [
    '/* 《医院》状态机与双形态 HUD 单文件运行库 (' + mode + ' build · generated 2026-12-12) */',
    '(function (root) {',
    '  "use strict";',
    '  root.HOSP_PREINJECTED_PACKS = ' + JSON.stringify(packs) + ';',
    '  root.HOSP_UI_ASSETS = ' + JSON.stringify(assetsMap) + ';',
    '  root.HOSP_UI_CDN_BASE = ' + JSON.stringify(cdnBase) + ';',
    '})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this));'
  ];

  for (const rel of MODULE_BUILD_ORDER) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8').trim();
    parts.push('\n/* === MODULE: ' + rel + ' === */\n' + code);
  }

  // 宿主自动引导胶水（热插拔先 stop 再挂载，兼容 Tavern Helper 事件总线与浏览器环境）
  parts.push([
    '\n/* === BOOTSTRAP === */',
    '(function (root) {',
    '  "use strict";',
    '  if (!root.HOSP_APP_ADAPTER || !root.HOSP_APP_HUD) return;',
    '  var storage = null;',
    '  try {',
    '    if (typeof localStorage !== "undefined") {',
    '      storage = {',
    '        read: function (k) { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; },',
    '        write: function (k, payload) { localStorage.setItem(k, JSON.stringify(payload)); },',
    '        remove: function (k) { localStorage.removeItem(k); }',
    '      };',
    '    }',
    '  } catch (_) { storage = null; }',
    '  var host = root.HOSP_HOST_BRIDGE || {};',
    '  var eventBus = root.eventSource || (root.TavernHelper && root.TavernHelper.eventBus) || null;',
    '  var adapter = root.HOSP_APP_ADAPTER.installGlobalAdapter({',
    '    storage: storage,',
    '    preinjectedPacks: root.HOSP_PREINJECTED_PACKS || [],',
    '    host: host',
    '  }, eventBus);',
    '  root.HOSP_APP_HUD.mountHud({',
    '    adapter: adapter,',
    '    assets: root.HOSP_UI_ASSETS || {},',
    '    cdnBase: root.HOSP_UI_CDN_BASE || ""',
    '  });',
    '})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this));'
  ].join('\n'));

  return parts.join('\n');
}

function buildSpecV2Card(mode, runtimeCode) {
  const meta = buildCardMeta();
  const staticEntries = extractWorldbookEntries();
  const regexScripts = buildRegexScripts();

  const characterBook = {
    name: '霜叶谷 · 静态基础世界书',
    description: '北境霜叶谷纯西幻开局基础设定（13 条 Spec V2 基准条目）',
    // 9000 = 规范02 §2.2 群像卡充裕世界书预算，防常驻法则饿死同场角色双轨档案
    token_budget: 9000,
    scan_depth: 4,
    recursive_scanning: false,
    extensions: {},
    entries: staticEntries
  };

  const dataBlock = {
    name: meta.name,
    description: meta.description,
    personality: meta.personality,
    scenario: meta.scenario,
    first_mes: meta.first_mes,
    mes_example: meta.mes_example,
    creator_notes: meta.creator_notes,
    system_prompt: '',
    post_history_instructions: '',
    alternate_greetings: [],
    character_book: characterBook,
    tags: meta.tags,
    creator: '医院工程组',
    character_version: meta.character_version,
    extensions: {
      hosp_build_mode: mode,
      regex_scripts: regexScripts,
      tavern_helper: {
        scripts: [
          {
            id: 'hosp_state_runtime_' + mode,
            name: '《医院》中控状态机与双形态 HUD（' + (mode === 'offline' ? '离线完整版' : '图链轻版') + '）',
            enabled: true,
            content: runtimeCode
          }
        ]
      }
    }
  };

  return {
    spec: 'chara_card_v2',
    spec_version: '2.0',
    name: dataBlock.name,
    description: dataBlock.description,
    personality: dataBlock.personality,
    scenario: dataBlock.scenario,
    first_mes: dataBlock.first_mes,
    mes_example: dataBlock.mes_example,
    data: dataBlock
  };
}

function buildAll() {
  fs.mkdirSync(DIST_DIR, { recursive: true });

  const offlineRuntime = assembleRuntimeBundle({ mode: 'offline' });
  const lightRuntime = assembleRuntimeBundle({ mode: 'light' });

  const offlineCard = buildSpecV2Card('offline', offlineRuntime);
  const lightCard = buildSpecV2Card('light', lightRuntime);

  const outputs = [
    { file: 'hosp_runtime_offline.js', content: offlineRuntime },
    { file: 'hosp_runtime_light.js', content: lightRuntime },
    { file: '医院_v1.0_离线完整版.json', content: JSON.stringify(offlineCard, null, 2) },
    { file: '医院_v1.0_图链轻版.json', content: JSON.stringify(lightCard, null, 2) }
  ];

  const report = [];
  for (const item of outputs) {
    const dest = path.join(DIST_DIR, item.file);
    fs.writeFileSync(dest, item.content, 'utf8');
    report.push({ file: item.file, kb: +(Buffer.byteLength(item.content, 'utf8') / 1024).toFixed(1) });
  }
  return report;
}

if (require.main === module) {
  const report = buildAll();
  console.log('=== 《医院》双体量 Spec V2 构建完成 ===');
  for (const r of report) {
    console.log(`  [BUILT] dist/${r.file} (${r.kb} KB)`);
  }
}

module.exports = {
  buildAll,
  assembleRuntimeBundle,
  loadWebpDataUris
};
