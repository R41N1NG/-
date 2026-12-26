/**
 * @module      build_author_test_card
 * @updated     2026-12-25 21:05
 * @status      active
 * @reason      1.1.0-author-test 正式总装：同步 11 前端模块（含 okh_ui_extras.js）、20 状态机模块、11 条随卡正则与 1.1.0 快捷演练台
 * @deps        build_ui_card, png_card_codec, build_w09, build_state_script, build_sealed_pack, encode_ui_assets.py
 * @provides    { buildAuthorTestCard, AUTHOR_CARD_BASENAME, AUTHOR_VERSION }
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const { regexScripts, OUT } = require('./build_ui_card.cjs');
const { encodePngCard } = require('../tools/asset_pipeline/png_card_codec.cjs');
const { compileW09Artifacts } = require('../讨论归档/世界书重构/W09/build_w09.cjs');
const { compileStateScript } = require('../state/build_state_script.cjs');
const { buildSealedRuntimePack } = require('../state/build_sealed_pack.cjs');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(__dirname, 'src');
const PUBLISHED_DIST = path.join(ROOT, 'card', 'dist');
const PYTHON = process.env.PYTHON || (process.platform === 'win32' ? 'py' : 'python3');

const AUTHOR_CARD_NAME = '霜叶谷的初雪（作者测试）';
const AUTHOR_CARD_BASENAME = '霜叶谷的初雪_作者实机测试卡';
const AUTHOR_VERSION = '1.1.0-author-test';
const BASE_VERSION = '1.1.0';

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

function _uuidFrom(seed) {
  const hash = crypto.createHash('sha256').update('frost-author-test::' + seed).digest('hex');
  return [hash.slice(0, 8), hash.slice(8, 12), '4' + hash.slice(13, 16), '8' + hash.slice(17, 20), hash.slice(20, 32)].join('-');
}

function _loadFullAssets() {
  const fullFile = path.join(OUT, 'ui_assets.json');
  const coverFile = path.join(OUT, '_cover.png');
  if (!fs.existsSync(fullFile) || !fs.existsSync(coverFile)) {
    execFileSync(PYTHON, [path.join(ROOT, 'tools', 'asset_pipeline', 'encode_ui_assets.py'), OUT], { encoding: 'utf8' });
  }
  return {
    bundle: JSON.parse(fs.readFileSync(fullFile, 'utf8')),
    coverBuf: fs.readFileSync(coverFile)
  };
}

function _compactCss(rawCss) {
  return String(rawCss || '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/^[ \t]+|[ \t]+$/gm, '')
    .replace(/[ \t]*([{};,])[ \t]*/g, '$1')
    .replace(/\n+/g, '\n')
    .trim();
}

function _buildUiWithBridgeScript(baseCss) {
  const parts = [
    '/* 《霜叶谷的初雪（作者测试）》剧场界面 ' + AUTHOR_VERSION + ' · 含无侵入舞台桥接层 */',
    '(function () {',
    "'use strict';",
    'const OKH = {};',
    'OKH.CSS = ' + JSON.stringify(_compactCss(baseCss)).replace(/<\//g, '<\\/') + ';'
  ];
  for (const modName of UI_MODULES) {
    parts.push('\n/* === ' + modName + ' === */\n' + fs.readFileSync(path.join(SRC, modName), 'utf8').trim());
  }
  parts.push('\n/* === okh_author_bridge.js === */\n' + fs.readFileSync(path.join(SRC, 'okh_author_bridge.js'), 'utf8').trim());
  parts.push('\nOKH.mount();', '})();');
  return parts.join('\n');
}

function _buildAuthorPanelScript() {
  const dataSrc = fs.readFileSync(path.join(SRC, 'okh_author_panel_data.js'), 'utf8').trim();
  const panelSrc = fs.readFileSync(path.join(SRC, 'okh_author_panel.js'), 'utf8').trim();
  return [
    '/* 《霜叶谷的初雪（作者测试）》实机测试控制台 ' + AUTHOR_VERSION + ' · 请勿随正式版发布 */',
    dataSrc,
    panelSrc,
    'if (window.OKH_AUTHOR && typeof window.OKH_AUTHOR.mount === "function") { window.OKH_AUTHOR.mount(); }'
  ].join('\n\n');
}

function buildAuthorTestCard() {
  fs.mkdirSync(OUT, { recursive: true });
  fs.mkdirSync(PUBLISHED_DIST, { recursive: true });

  const { bundle, coverBuf } = _loadFullAssets();
  const baseCss = fs.readFileSync(path.join(SRC, 'okh_ui.css'), 'utf8');
  const uiOpening = fs.readFileSync(path.join(SRC, 'opening_ui.txt'), 'utf8')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .trim();

  const uiScript = _buildUiWithBridgeScript(baseCss);
  const stateCompiled = compileStateScript();
  const sealedRuntime = buildSealedRuntimePack();
  const authorPanelScript = _buildAuthorPanelScript();

  fs.writeFileSync(path.join(OUT, 'okh_author_panel_script.js'), authorPanelScript, 'utf8');

  const { staticCard } = compileW09Artifacts();
  const card = JSON.parse(JSON.stringify(staticCard));

  // 严格保留静态 description/personality/scenario/character_book 与正式卡完全一致，仅替换名称、版本、说明与脚本列表
  card.name = AUTHOR_CARD_NAME;
  card.data.name = AUTHOR_CARD_NAME;
  card.first_mes = uiOpening;
  card.data.first_mes = uiOpening;
  card.data.character_version = AUTHOR_VERSION;
  const note = '作者内部实机测试专用卡（基于 ' + BASE_VERSION + ' 离线完整版），内嵌左下角「作者测试」悬浮控制台，支持六幕跳测、21 景与立绘覆盖、抠图检视底色、互斥探针与对外请求审计。请勿公开发布。导入时请允许附带正则、全部 3 条酒馆助手脚本与内嵌世界书「' + card.data.character_book.name + '」。';
  card.data.creator_notes = note;
  card.creatorcomment = note;
  card.talkativeness = '0.5';
  card.fav = false;

  const uiTags = Array.isArray(card.data.tags) ? card.data.tags.slice() : [];
  if (uiTags.indexOf('对白气泡') < 0) uiTags.push('对白气泡');
  card.tags = uiTags;
  card.data.tags = uiTags.slice();

  card.data.extensions = {
    talkativeness: '0.5',
    fav: false,
    world: card.data.character_book.name,
    okh_author_debug: { enabled: true, baseVersion: BASE_VERSION },
    regex_scripts: regexScripts(bundle),
    tavern_helper: {
      scripts: [
        {
          type: 'script',
          enabled: true,
          name: '霜叶谷的初雪（作者测试）·剧场界面',
          id: _uuidFrom('script-ui'),
          content: uiScript,
          info: '与正式版同源的立绘剧场界面，附加无侵入作者舞台桥接句柄。',
          button: { enabled: false, buttons: [] },
          data: {}
        },
        {
          type: 'script',
          enabled: true,
          name: '霜叶谷的初雪（作者测试）·状态机',
          id: _uuidFrom('script-state'),
          content: stateCompiled.script,
          info: '与正式版同源的 ' + stateCompiled.modules.length + ' 模块后台状态机与请求隔离守卫。',
          button: { enabled: false, buttons: [] },
          data: {}
        },
        {
          type: 'script',
          enabled: true,
          name: '霜叶谷的初雪（作者测试）·作者实机测试控制台',
          id: _uuidFrom('script-author-panel'),
          content: authorPanelScript,
          info: '仅在作者测试卡激活的悬浮实机测试台，切回其他角色自动卸载清理。',
          button: { enabled: false, buttons: [] },
          data: {}
        }
      ],
      variables: {}
    },
    okh_state: {
      version: stateCompiled.version,
      modules: stateCompiled.modules,
      dynamicEntries: sealedRuntime.dynamicCount,
      sealedPack: sealedRuntime.sealed
    },
    okh_ui: { version: BASE_VERSION, packMode: 'full', assets: bundle }
  };

  const json = JSON.stringify(card);
  const jsonPath = path.join(OUT, AUTHOR_CARD_BASENAME + '.json');
  fs.writeFileSync(jsonPath, json, 'utf8');

  const png = encodePngCard(coverBuf, card);
  const pngFilename = AUTHOR_CARD_BASENAME + '.png';
  const outPngPath = path.join(PUBLISHED_DIST, pngFilename);
  fs.writeFileSync(outPngPath, png);

  const manifest = {
    file: pngFilename,
    name: card.data.name,
    version: AUTHOR_VERSION,
    baseVersion: BASE_VERSION,
    pngBytes: png.length,
    pngSha256: crypto.createHash('sha256').update(png).digest('hex'),
    jsonBytes: Buffer.byteLength(json, 'utf8'),
    jsonSha256: crypto.createHash('sha256').update(Buffer.from(json, 'utf8')).digest('hex'),
    worldbookName: card.data.character_book.name,
    loreEntries: card.data.character_book.entries.length,
    dynamicLoreEntries: sealedRuntime.dynamicCount,
    regexCount: card.data.extensions.regex_scripts.length,
    scriptCount: card.data.extensions.tavern_helper.scripts.length,
    panelScriptBytes: Buffer.byteLength(authorPanelScript, 'utf8')
  };
  fs.writeFileSync(path.join(OUT, 'manifest_author_test.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  return manifest;
}

if (require.main === module) {
  const res = buildAuthorTestCard();
  console.log('Author test card built:', JSON.stringify(res));
}

module.exports = {
  buildAuthorTestCard: buildAuthorTestCard,
  AUTHOR_CARD_BASENAME: AUTHOR_CARD_BASENAME,
  AUTHOR_VERSION: AUTHOR_VERSION
};
