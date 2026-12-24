/**
 * @module      build_ui_card
 * @updated     2026-12-24 23:38
 * @status      active
 * @reason      合入 A03 后台状态锚定与版本校验脚本（5 模块单向耦合），升级卡片版本至 0.4.0-a03 并直出单文件 PNG
 * @deps        png_card_codec, build_w09, build_state_script, encode_ui_assets.py
 * @provides    { buildUiCard, regexScripts, OUT, CARD_BASENAME }
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const { encodePngCard } = require('../tools/asset_pipeline/png_card_codec.cjs');
const { compileW09Artifacts } = require('../讨论归档/世界书重构/W09/build_w09.cjs');
const { compileStateScript } = require('../state/build_state_script.cjs');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(__dirname, 'src');
const OUT = path.join(ROOT, 'dist-tmp', 'v03_ui');
const PUBLISHED_DIST = path.join(ROOT, 'card', 'dist');
const PYTHON = 'C:\\WINDOWS\\py.exe';
const CARD_BASENAME = '霜叶谷的初雪_融合界面测试卡';
const UI_VERSION = '0.4.0-a03';

// 严格按单向依赖拓扑拼接：纯函数推算、场景匹配与台账提取在前，资源与宿主居中，渲染组件随后，装配入口殿后
const MODULES = [
  'okh_ui_shot.js',
  'okh_ui_scene.js',
  'okh_ui_parse.js',
  'okh_ui_assets.js',
  'okh_ui_host.js',
  'okh_ui_stage.js',
  'okh_ui_watch.js',
  'okh_ui_zero.js',
  'okh_ui_mount.js'
];

function _uuidFrom(seed) {
  const hash = crypto.createHash('sha256').update('frost-ui::' + seed).digest('hex');
  return [hash.slice(0, 8), hash.slice(8, 12), '4' + hash.slice(13, 16), '8' + hash.slice(17, 20), hash.slice(20, 32)].join('-');
}

function _escRe(raw) {
  return raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function _loadAssets(skipEncode) {
  const file = path.join(OUT, 'ui_assets.json');
  if (!skipEncode || !fs.existsSync(file)) {
    execFileSync(PYTHON, [path.join(ROOT, 'tools', 'asset_pipeline', 'encode_ui_assets.py'), OUT], { encoding: 'utf8' });
  }
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/**
 * 显示层对白正则（遵循规范02 v3.0 §4.1）：
 * 1. 仅作用于 markdownOnly 显示层，分毫不改聊天原文与对外 Prompt；
 * 2. 挂载代词/思维链/物件小标题与叙述动词后缀 O(1) 负向前瞻，且要求台词以引号（或短括号动作加引号）起手，防止状态摘要或叙述冒号句被误画成气泡。
 */
function regexScripts(bundle) {
  const linePrefix = '([ \\t\\u3000]*(?:>[ \\t\\u3000]*)?)';
  const sp = '[ \\t\\u3000]*';
  const st = '\\*{0,2}';
  const nonSpeaker = '(?!(?:他|她|它|我|你|您|有人|众人|旁白|对方|少女|女人|男人|声音|心声|独白|构思|计划|目标|大纲|草案|摘要|提示|注意|气象|日律|早餐|热菜|告示|木牌|招牌|纸条|信上|信中|账本|借据)(?:[ \\t\\u3000：:*]|$))';
  const noVerbTail = '(?![说道问答喊叫喝笑叹骂吼斥劝喃想写])';
  // 20 = 覆盖最长英文表情键 experiment_failed(17 字符)，并过滤引号尖括号防破坏 HTML 属性
  const emoPart = '(?:' + st + '[\\[【]' + sp + '([^\\]】"<>\\s]{1,20})' + sp + '[\\]】]' + st + sp + ')?';
  const quoteBody = '((?:[（(][^）)\\r\\n]{1,24}[）)]' + sp + ')?[“"「『＂«][^\\r\\n]*)';

  return bundle.chars.map(function (ch) {
    const names = ch.aliases.slice().sort(function (a, b) { return b.length - a.length; }).map(_escRe).join('|');
    const find = '/^' + linePrefix + nonSpeaker + st + '(' + names + ')' + st + noVerbTail + sp +
      '[：:]' + st + sp + emoPart + quoteBody + '$/gm';
    return {
      id: _uuidFrom('regex-' + ch.code),
      scriptName: '霜叶谷的初雪·对白演出与气泡·' + ch.name,
      findRegex: find,
      replaceString: '$1<span class="okh-line" data-okh-dlg="1" data-who="' + ch.code + '" data-emo="$3"><span class="okh-ava"></span><b class="okh-name">$2</b><span class="okh-say">$4</span></span>',
      trimStrings: [],
      // 2 = SillyTavern regex_placement.AI_OUTPUT：仅渲染 AI 正文对白，不误改玩家输入楼层
      placement: [2],
      disabled: false,
      markdownOnly: true,
      promptOnly: false,
      runOnEdit: true,
      substituteRegex: 0,
      minDepth: null,
      maxDepth: null
    };
  });
}

function _scriptContent(baseCss) {
  const parts = [
    '/* 《霜叶谷的初雪》酒馆剧场界面 ' + UI_VERSION + ' · 由 frontend/build_ui_card.cjs 构建，请编辑 frontend/src 后重编 */',
    '(function () {',
    "'use strict';",
    'const OKH = {};',
    'OKH.CSS = ' + JSON.stringify(baseCss).replace(/<\//g, '<\\/') + ';'
  ];
  for (const modName of MODULES) {
    parts.push('\n/* === ' + modName + ' === */\n' + fs.readFileSync(path.join(SRC, modName), 'utf8').trim());
  }
  parts.push('\nOKH.mount();', '})();');
  return parts.join('\n');
}

function buildUiCard(opts) {
  const options = opts || {};
  fs.mkdirSync(OUT, { recursive: true });
  const bundle = _loadAssets(Boolean(options.skipEncode));
  const baseCss = fs.readFileSync(path.join(SRC, 'okh_ui.css'), 'utf8');
  const script = _scriptContent(baseCss);
  const stateCompiled = compileStateScript();
  fs.writeFileSync(path.join(OUT, 'okh_ui_script.js'), script, 'utf8');
  fs.writeFileSync(path.join(OUT, 'okh_state_script.js'), stateCompiled.script, 'utf8');

  const uiOpening = fs.readFileSync(path.join(SRC, 'opening_ui.txt'), 'utf8')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .trim();

  const { staticCard } = compileW09Artifacts();
  const card = JSON.parse(JSON.stringify(staticCard));
  // 融合卡单独使用带角色名与神情示范的开场白，保持 card/src/opening.txt 的 A01.1 基线原封不动
  card.first_mes = uiOpening;
  card.data.first_mes = uiOpening;
  card.data.character_version = UI_VERSION;
  card.data.creator_notes = '霜叶谷旅途试作（融合剧场界面测试版）。导入时请允许本卡附带的正则与酒馆助手脚本，并关联内嵌世界书「霜叶谷与旅途」。右侧怀表状态栏可查看在场人物、自身旅费、随身物品、沿途收藏与驻留时间。';
  card.creatorcomment = card.data.creator_notes;
  card.talkativeness = '0.5';
  card.fav = false;
  // 附带「对白气泡」原生功能标签：使玩家全局安装的通用对白气泡脚本即使在角色数据未展开态也能立即识别并静默退让
  const uiTags = Array.isArray(card.data.tags) ? card.data.tags.slice() : [];
  if (uiTags.indexOf('对白气泡') < 0) uiTags.push('对白气泡');
  card.tags = uiTags;
  card.data.tags = uiTags.slice();
  card.data.extensions = {
    talkativeness: '0.5',
    fav: false,
    // 绑定与 character_book.name 同名的世界书标识：首次导入照常弹窗导入，后续覆盖更新卡面时保持世界书不断链
    world: card.data.character_book.name,
    regex_scripts: regexScripts(bundle),
    tavern_helper: {
      scripts: [
        {
          type: 'script',
          enabled: true,
          name: '霜叶谷的初雪·剧场界面与对白气泡',
          id: _uuidFrom('script-main'),
          content: script,
          info: '立绘舞台、场景冷暖光影、对白高亮与手绘怀表面板。仅在本卡生效，换卡自动还原酒馆原貌。',
          button: { enabled: false, buttons: [] },
          data: {}
        },
        {
          type: 'script',
          enabled: true,
          name: '霜叶谷的初雪·状态锚定与版本校验',
          id: _uuidFrom('script-state'),
          content: stateCompiled.script,
          info: '按聊天、明确楼号与选中分支维护序章状态，隔离系统尾楼与越权写入，换卡自动卸载。',
          button: { enabled: false, buttons: [] },
          data: {}
        }
      ],
      variables: {}
    },
    okh_state: { version: stateCompiled.version, modules: stateCompiled.modules },
    okh_ui: { version: UI_VERSION, assets: bundle }
  };

  const json = JSON.stringify(card);
  fs.writeFileSync(path.join(OUT, CARD_BASENAME + '.json'), json, 'utf8');
  const png = encodePngCard(fs.readFileSync(path.join(OUT, '_cover.png')), card);
  const pngFilename = CARD_BASENAME + '.png';
  fs.writeFileSync(path.join(OUT, pngFilename), png);

  // 同步发布正式可导入 PNG 角色卡与校验清单至受 Git 跟踪的 card/dist/（严禁触碰 A01 / A01.1 基线文件）
  fs.mkdirSync(PUBLISHED_DIST, { recursive: true });
  fs.writeFileSync(path.join(PUBLISHED_DIST, pngFilename), png);
  const pngSha256 = crypto.createHash('sha256').update(png).digest('hex');
  const jsonSha256 = crypto.createHash('sha256').update(Buffer.from(json, 'utf8')).digest('hex');
  const uiManifest = {
    file: pngFilename,
    name: card.data.name,
    version: UI_VERSION,
    pngBytes: png.length,
    pngSha256: pngSha256,
    jsonBytes: Buffer.byteLength(json, 'utf8'),
    jsonSha256: jsonSha256,
    scriptBytes: Buffer.byteLength(script, 'utf8'),
    stateScriptBytes: stateCompiled.bytes,
    worldbookName: card.data.character_book.name,
    loreEntries: card.data.character_book.entries.length,
    regexCount: card.data.extensions.regex_scripts.length,
    modules: MODULES.slice(),
    stateModules: stateCompiled.modules.slice()
  };
  fs.writeFileSync(path.join(PUBLISHED_DIST, 'manifest_v04_ui.json'), JSON.stringify(uiManifest, null, 2) + '\n', 'utf8');

  return {
    version: UI_VERSION,
    jsonBytes: uiManifest.jsonBytes,
    pngBytes: png.length,
    pngSha256: pngSha256,
    scriptBytes: uiManifest.scriptBytes,
    cssBytes: Buffer.byteLength(baseCss, 'utf8')
  };
}

if (require.main === module) {
  const res = buildUiCard();
  console.log('UI card built:', JSON.stringify(res));
}

module.exports = { buildUiCard: buildUiCard, regexScripts: regexScripts, OUT: OUT, CARD_BASENAME: CARD_BASENAME };
