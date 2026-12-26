/**
 * @module      build_ui_card
 * @updated     2026-12-26 13:52
 * @status      active
 * @reason      1.1.0 R27 正式总装：合拢 WebP v2（438 张美术 / 103 套换装 / 95 张现代头像 / frost_pack_v2）与 R26 对白正则 1–4 称谓后缀与神情前置括号兼容
 * @deps        png_card_codec, build_w09, build_state_script, build_sealed_pack, encode_ui_assets.py
 * @provides    { buildUiCard, regexScripts, OUT, CARD_BASENAME, LITE_CARD_BASENAME, OKHP_FILENAME }
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const { encodePngCard } = require('../tools/asset_pipeline/png_card_codec.cjs');
const { compileW09Artifacts } = require('../讨论归档/世界书重构/W09/build_w09.cjs');
const { compileStateScript } = require('../state/build_state_script.cjs');
const { buildSealedRuntimePack } = require('../state/build_sealed_pack.cjs');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(__dirname, 'src');
const OUT = path.join(ROOT, 'dist-tmp', 'v03_ui');
const PUBLISHED_DIST = path.join(ROOT, 'card', 'dist');
const PYTHON = process.env.PYTHON || (process.platform === 'win32' ? 'py' : 'python3');
const CARD_BASENAME = '霜叶谷的初雪_融合界面测试卡';
const LITE_CARD_BASENAME = '霜叶谷的初雪_图包轻版';
const OKHP_FILENAME = 'frost_pack_v2.okhp';
const UI_VERSION = '1.1.0';

// 严格按单向依赖拓扑拼接：纯函数推算、场景匹配与台账提取在前，资源、宿主与日记预写执行器居中，渲染组件与扩展交互随后，装配入口殿后
const MODULES = [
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
  const hash = crypto.createHash('sha256').update('frost-ui::' + seed).digest('hex');
  return [hash.slice(0, 8), hash.slice(8, 12), '4' + hash.slice(13, 16), '8' + hash.slice(17, 20), hash.slice(20, 32)].join('-');
}

function _escRe(raw) {
  return raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function _loadAssets(skipEncode) {
  const fullFile = path.join(OUT, 'ui_assets.json');
  const liteFile = path.join(OUT, 'ui_assets_lite.json');
  const okhpFile = path.join(OUT, OKHP_FILENAME);
  const liteCoverFile = path.join(OUT, '_cover_lite.png');
  if (!skipEncode || !fs.existsSync(fullFile) || !fs.existsSync(liteFile) || !fs.existsSync(okhpFile) || !fs.existsSync(liteCoverFile)) {
    execFileSync(PYTHON, [path.join(ROOT, 'tools', 'asset_pipeline', 'encode_ui_assets.py'), OUT], { encoding: 'utf8' });
  }
  return {
    full: JSON.parse(fs.readFileSync(fullFile, 'utf8')),
    lite: JSON.parse(fs.readFileSync(liteFile, 'utf8')),
    okhpBuf: fs.readFileSync(okhpFile)
  };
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
  // 无剧透通用短称谓后缀（1～3 汉字，排斥动词/叙述起手与语态尾字，放行各类身份称谓而不引入任何跨界字面）
  const titleSuffix = '(?:(?![\\u4e00-\\u9fff]{0,2}[说道问答喊叫喝笑叹骂吼斥劝喃想写语声着了过起下完住])(?![沉冷柔温轻低高急忙缓慢微偷暗强忍挑皱眨眯抿咬勾扬偏歪抬转摇点看听盯望瞧瞥走跑停站坐蹲拿递翻拉推抓握抱把被向朝对跟和与给在从到往来去又也才刚却正还就都])[\\u4e00-\\u9fff]{1,3})?';
  // 20 = 覆盖最长英文表情键 experiment_failed(17 字符)，并过滤引号尖括号防破坏 HTML 属性；兼容神情括号位于冒号前/后两种写法
  const emoReq = st + '[\\[【]' + sp + '([^\\]】"<>\\s]{1,20})' + sp + '[\\]】]' + st + sp;
  const emoOpt = '(?:' + emoReq + ')?';
  const quoteBody = '((?:\\*{1,2})?(?:[（(][^）)\\r\\n]{1,24}[）)](?:\\*{1,2})?' + sp + ')?(?:\\*{1,2})?[“"「『＂«][^\\r\\n]*)';

  const displayRules = bundle.chars.map(function (ch) {
    const names = ch.aliases.slice().sort(function (a, b) { return b.length - a.length; }).map(_escRe).join('|');
    const find = '/^' + linePrefix + nonSpeaker + st + '(' + names + titleSuffix + ')' + st + noVerbTail + sp +
      '(?:' + emoReq + '[：:]' + st + sp + '|[：:]' + st + sp + emoOpt + ')' + quoteBody + '$/gm';
    return {
      id: _uuidFrom('regex-' + ch.code),
      scriptName: '霜叶谷的初雪·对白演出与气泡·' + ch.name,
      findRegex: find,
      replaceString: '$1<span class="okh-line" data-okh-dlg="1" data-who="' + ch.code + '" data-emo="$3$4"><span class="okh-ava"></span><b class="okh-name">$2</b><span class="okh-say">$5</span></span>',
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

  // 前台隐藏变量回执块（含流式未闭合尾块），保证聊天阅读区不露出变量脚本代码
  displayRules.push({
    id: _uuidFrom('regex-hide-update-variable'),
    scriptName: '霜叶谷的初雪·隐藏变量同步回执块',
    findRegex: '/<(?:UpdateVariable|status_bar|JSONPatch)\\b[^>]*>[\\s\\S]*?(?:<\\/(?:UpdateVariable|status_bar|JSONPatch)\\s*>|$)/gi',
    replaceString: '',
    trimStrings: [],
    placement: [2],
    disabled: false,
    markdownOnly: true,
    promptOnly: false,
    runOnEdit: true,
    substituteRegex: 0,
    minDepth: null,
    maxDepth: null
  });

  // 正则 8：前台隐藏文末角色心声原文，由 okh_ui_extras.syncFloorWhispers 在 .mes_text 外挂载原生折叠心声卡（免疫 HTML 净化器吞损）
  displayRules.push({
    id: _uuidFrom('regex-render-okh-whisper'),
    scriptName: '霜叶谷的初雪·文末隐藏角色心声折叠',
    findRegex: '/<okh_whisper\\b[^>]*>[\\s\\S]*?(?:<\\/okh_whisper\\s*>|$)/gi',
    replaceString: '',
    trimStrings: [],
    placement: [2],
    disabled: false,
    markdownOnly: true,
    promptOnly: false,
    runOnEdit: true,
    substituteRegex: 0,
    minDepth: null,
    maxDepth: null
  });

  // 正则 10：前台隐藏 D93 可选起笔灵感块（兼容流式未闭合，绝不在正文中渲染选项菜单）
  displayRules.push({
    id: _uuidFrom('regex-hide-okh-sparks'),
    scriptName: '霜叶谷的初雪·隐藏可选起笔灵感块',
    findRegex: '/<okh_sparks\\b[^>]*>[\\s\\S]*?(?:<\\/okh_sparks\\s*>|$)/gi',
    replaceString: '',
    trimStrings: [],
    placement: [2],
    disabled: false,
    markdownOnly: true,
    promptOnly: false,
    runOnEdit: true,
    substituteRegex: 0,
    minDepth: null,
    maxDepth: null
  });

  // 提示层对外历史清洗正则（规范02 v3.0 §1.3 & §4.1）：仅作用于对外 Prompt，分毫不改本地聊天存档
  const promptIsolationRules = [
    {
      id: _uuidFrom('regex-prune-old-status-bar'),
      scriptName: '霜叶谷的初雪·远期状态栏与变量块对外裁剪',
      findRegex: '/<(?:status_bar|UpdateVariable|JSONPatch)\\b[^>]*>[\\s\\S]*?<\\/(?:status_bar|UpdateVariable|JSONPatch)\\s*>/gi',
      replaceString: '',
      trimStrings: [],
      placement: [2],
      disabled: false,
      markdownOnly: false,
      promptOnly: true,
      runOnEdit: false,
      substituteRegex: 0,
      minDepth: 6,
      maxDepth: null
    },
    {
      id: _uuidFrom('regex-strip-reader-cutaway'),
      scriptName: '霜叶谷的初雪·旁场视角对外隔离',
      findRegex: '/\\x3c!--\\s*cutaway:reader_only\\s*--\\x3e[\\s\\S]*?(?:\\x3c!--\\s*\\/cutaway\\s*--\\x3e|$)/gi',
      replaceString: '',
      trimStrings: [],
      placement: [2],
      disabled: false,
      markdownOnly: false,
      promptOnly: true,
      runOnEdit: false,
      substituteRegex: 0,
      minDepth: null,
      maxDepth: null
    },
    {
      id: _uuidFrom('regex-prune-old-okh-whisper'),
      scriptName: '霜叶谷的初雪·远期角色心声对外裁剪',
      findRegex: '/<okh_whisper\\b[^>]*>[\\s\\S]*?(?:<\\/okh_whisper\\s*>|$)/gi',
      replaceString: '',
      trimStrings: [],
      placement: [2],
      disabled: false,
      markdownOnly: false,
      promptOnly: true,
      runOnEdit: false,
      substituteRegex: 0,
      minDepth: 4,
      maxDepth: null
    },
    {
      id: _uuidFrom('regex-strip-okh-sparks'),
      scriptName: '霜叶谷的初雪·可选起笔灵感对外剥离',
      findRegex: '/<okh_sparks\\b[^>]*>[\\s\\S]*?(?:<\\/okh_sparks\\s*>|$)/gi',
      replaceString: '',
      trimStrings: [],
      placement: [2],
      disabled: false,
      markdownOnly: false,
      promptOnly: true,
      runOnEdit: false,
      substituteRegex: 0,
      minDepth: null,
      maxDepth: null
    }
  ];

  return displayRules.concat(promptIsolationRules);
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

function _scriptContent(baseCss) {
  const parts = [
    '/* 《霜叶谷的初雪》酒馆剧场界面 ' + UI_VERSION + ' · 由 frontend/build_ui_card.cjs 构建，请编辑 frontend/src 后重编 */',
    '(function () {',
    "'use strict';",
    'const OKH = {};',
    'OKH.CSS = ' + JSON.stringify(_compactCss(baseCss)).replace(/<\//g, '<\\/') + ';'
  ];
  for (const modName of MODULES) {
    parts.push('\n/* === ' + modName + ' === */\n' + fs.readFileSync(path.join(SRC, modName), 'utf8').trim());
  }
  parts.push('\nOKH.mount();', '})();');
  return parts.join('\n');
}

function _assembleCard(staticCard, bundle, script, stateCompiled, sealedRuntime, uiOpening, isLite) {
  const card = JSON.parse(JSON.stringify(staticCard));
  // 融合卡单独使用带角色名与神情示范的开场白，保持 card/src/opening.txt 的 A01.1 基线原封不动
  card.first_mes = uiOpening;
  card.data.first_mes = uiOpening;
  card.data.character_version = UI_VERSION;
  card.data.creator_notes = isLite
    ? '霜叶谷旅途试作（图包轻版）。体积精简，导入后可直接轻装游玩，亦可在右侧怀表「时间 → 离线美术图包」中导入配套 frost_pack_v2.okhp 获取完整立绘与场景。导入时请允许附带的正则与酒馆助手脚本，并关联内嵌世界书「霜叶谷与旅途」。'
    : '霜叶谷旅途试作（融合剧场界面离线完整版）。导入时请允许本卡附带的正则与酒馆助手脚本，并关联内嵌世界书「霜叶谷与旅途」。右侧怀表状态栏可查看在场人物、自身旅费、随身物品、沿途收藏与驻留时间。';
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
          info: '按聊天、明确楼号与选中分支维护状态、单飞提示注入与对外请求隔离，换卡自动卸载。',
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
    okh_ui: { version: UI_VERSION, packMode: isLite ? 'lite' : 'full', assets: bundle }
  };
  return card;
}

function buildUiCard(opts) {
  const options = opts || {};
  fs.mkdirSync(OUT, { recursive: true });
  const loaded = _loadAssets(Boolean(options.skipEncode));
  const bundle = loaded.full;
  const liteBundle = loaded.lite;
  const okhpBuf = loaded.okhpBuf;
  const baseCss = fs.readFileSync(path.join(SRC, 'okh_ui.css'), 'utf8');
  const script = _scriptContent(baseCss);
  const stateCompiled = compileStateScript();
  const sealedRuntime = buildSealedRuntimePack();
  fs.writeFileSync(path.join(OUT, 'okh_ui_script.js'), script, 'utf8');
  fs.writeFileSync(path.join(OUT, 'okh_state_script.js'), stateCompiled.script, 'utf8');

  const uiOpening = fs.readFileSync(path.join(SRC, 'opening_ui.txt'), 'utf8')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .trim();

  const { staticCard } = compileW09Artifacts();
  const coverBuf = fs.readFileSync(path.join(OUT, '_cover.png'));
  const coverLiteBuf = fs.readFileSync(path.join(OUT, '_cover_lite.png'));

  const card = _assembleCard(staticCard, bundle, script, stateCompiled, sealedRuntime, uiOpening, false);
  const json = JSON.stringify(card);
  fs.writeFileSync(path.join(OUT, CARD_BASENAME + '.json'), json, 'utf8');
  const png = encodePngCard(coverBuf, card);
  const pngFilename = CARD_BASENAME + '.png';
  fs.writeFileSync(path.join(OUT, pngFilename), png);

  const liteCard = _assembleCard(staticCard, liteBundle, script, stateCompiled, sealedRuntime, uiOpening, true);
  const liteJson = JSON.stringify(liteCard);
  fs.writeFileSync(path.join(OUT, LITE_CARD_BASENAME + '.json'), liteJson, 'utf8');
  const litePng = encodePngCard(coverLiteBuf, liteCard);
  const litePngFilename = LITE_CARD_BASENAME + '.png';
  fs.writeFileSync(path.join(OUT, litePngFilename), litePng);

  // 同步发布双体量 PNG 角色卡、去语义 .okhp 离线图包与校验清单至受 Git 跟踪的 card/dist/（严禁触碰 A01 / A01.1 基线文件）
  fs.mkdirSync(PUBLISHED_DIST, { recursive: true });
  fs.writeFileSync(path.join(PUBLISHED_DIST, pngFilename), png);
  fs.writeFileSync(path.join(PUBLISHED_DIST, litePngFilename), litePng);
  fs.writeFileSync(path.join(PUBLISHED_DIST, OKHP_FILENAME), okhpBuf);

  const pngSha256 = crypto.createHash('sha256').update(png).digest('hex');
  const jsonSha256 = crypto.createHash('sha256').update(Buffer.from(json, 'utf8')).digest('hex');
  const litePngSha256 = crypto.createHash('sha256').update(litePng).digest('hex');
  const liteJsonSha256 = crypto.createHash('sha256').update(Buffer.from(liteJson, 'utf8')).digest('hex');
  const okhpSha256 = crypto.createHash('sha256').update(okhpBuf).digest('hex');

  const uiManifest = {
    artRelease: bundle.packId,
    file: pngFilename,
    name: card.data.name,
    version: UI_VERSION,
    pngBytes: png.length,
    pngSha256: pngSha256,
    jsonBytes: Buffer.byteLength(json, 'utf8'),
    jsonSha256: jsonSha256,
    liteFile: litePngFilename,
    litePngBytes: litePng.length,
    litePngSha256: litePngSha256,
    liteJsonBytes: Buffer.byteLength(liteJson, 'utf8'),
    liteJsonSha256: liteJsonSha256,
    okhpFile: OKHP_FILENAME,
    okhpBytes: okhpBuf.length,
    okhpSha256: okhpSha256,
    scriptBytes: Buffer.byteLength(script, 'utf8'),
    stateScriptBytes: stateCompiled.bytes,
    sealedPackBytes: Buffer.byteLength(sealedRuntime.sealed, 'utf8'),
    worldbookName: card.data.character_book.name,
    loreEntries: card.data.character_book.entries.length,
    dynamicLoreEntries: sealedRuntime.dynamicCount,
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
    litePngBytes: litePng.length,
    litePngSha256: litePngSha256,
    okhpBytes: okhpBuf.length,
    okhpSha256: okhpSha256,
    scriptBytes: uiManifest.scriptBytes,
    cssBytes: Buffer.byteLength(baseCss, 'utf8')
  };
}

if (require.main === module) {
  const res = buildUiCard();
  console.log('UI card built:', JSON.stringify(res));
}

module.exports = {
  buildUiCard: buildUiCard,
  regexScripts: regexScripts,
  OUT: OUT,
  CARD_BASENAME: CARD_BASENAME,
  LITE_CARD_BASENAME: LITE_CARD_BASENAME,
  OKHP_FILENAME: OKHP_FILENAME
};
