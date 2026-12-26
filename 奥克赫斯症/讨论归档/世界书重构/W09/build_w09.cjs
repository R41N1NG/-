/**
 * @module      build_w09
 * @updated     2026-12-26 11:25
 * @status      active
 * @reason      R26 加固：为含 `/.../` 正则关键词的 7 条静态世界书条目显式补齐顶层 `use_regex: true` 与 `extensions.use_regex: true`，兼容原版 SillyTavern 与 TT 酒馆原生正则触发
 * @provides    { compileW09Artifacts, buildW09 }
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');

const WORKSPACE_ROOT = path.resolve(__dirname, '..');
const PROJECT_ROOT = path.resolve(WORKSPACE_ROOT, '..', '..');
const CARD_OPENING_PATH = path.join(PROJECT_ROOT, 'card', 'src', 'opening.txt');
const DIST_DIR = path.join(__dirname, 'dist');

const STATIC_CARD_FILE = '霜叶谷的初雪_W09_静态基座候选.json';
const DYNAMIC_BUNDLE_FILE = '动态反向注入包_W09.json';
const MANIFEST_FILE = 'manifest_W09.json';

// 10000 = 规范02 v3.0 第 2.2 节多角色群像卡推荐世界书预算上限（8000~10000），保障五人全员同场加分幕条目时不发生预算截断
const STATIC_BOOK_TOKEN_BUDGET = 10000;
// 4 = 规范02 v3.0 第 2.2 节标准关键词扫描轮数，兼顾首轮开场白召回与近端注意力聚焦
const STATIC_BOOK_SCAN_DEPTH = 4;
// 4 = SillyTavern world-info.js Spec V2 extensions.position 枚举值（代表 at_depth 按深度插入）
const ST_AT_DEPTH_ENUM = 4;

const VOLUME_SOURCES = [
  { vol: 'W01', relPath: 'W01/第一卷_基础叙事与场面调度_定稿.md' },
  { vol: 'W02', relPath: 'W02/第二卷_人物档案_定稿.md' },
  { vol: 'W03', relPath: 'W03/第三卷_现代人物档案_定稿.md' },
  { vol: 'W04', relPath: 'W04/第四卷_西幻世界观与版图生活_定稿.md' },
  { vol: 'W05', relPath: 'W05/第五卷_现代世界观与城市生活_定稿.md' },
  { vol: 'W06', relPath: 'W06/第六卷_关系分寸与友谊物件_定稿.md' },
  { vol: 'W07', relPath: 'W07/第七卷_六幕演进与守夜真相_定稿.md' },
  { vol: 'W08', relPath: 'W08/第八卷_群像事件接入契约_定稿.md' }
];

// 按条目 comment 精确声明动态反向注入包路由门禁；未列入此表的条目归入静态基础世界书
const DYNAMIC_ROUTE_BY_COMMENT = Object.freeze({
  '回信里的退稿意见': { packId: 'fantasy_rejection_0207', world: 'fantasy', gate: 'rejection_evidence' },
  '床头的小黄铜怀表': { packId: 'modern_items_w06', world: 'modern', gate: 'modern_active' },
  '四人的私人记录与相册': { packId: 'modern_items_w06', world: 'modern', gate: 'modern_active' },
  '初到病房与眼前待回应的事': { packId: 'act2_arrival_0701a', world: 'modern', gate: 'act2_first_arrival' },
  '停在转场前的过往记忆与讲述分界': { packId: 'act2_3_memory_0701b', world: 'modern', gate: 'act2_3_modern' },
  '休学养病、认知掣肘与好转起伏': { packId: 'modern_illness_0702', world: 'modern', gate: 'modern_active' },
  '唤不醒的惊惧、握手回响与亲自唤醒': { packId: 'act4_wakeup_0703a', world: 'fantasy', gate: 'act4_waking_normal' },
  '熟练术式的偶发失手与渐进衰退': { packId: 'act4_decline_0703b', world: 'fantasy', gate: 'act4_plus_decline' },
  '十余年同源旧魔法与怀表凝神发端': { packId: 'act5_discovery_0704a', world: 'any', gate: 'act5_opening_discovery' },
  '安全夜晚凝神、回响同步与查证分界': { packId: 'act5_investigate_0704b', world: 'any', gate: 'act5_plus_connected' },
  '童年心愿、长夜清醒意志与耗损底里': { packId: 'act5_truth_0704c', world: 'any', gate: 'act5_truth_uncovered' },
  '守夜交接要件、一夜长短与自愿轮替': { packId: 'act6_handover_0705a', world: 'any', gate: 'act6_plus' },
  '联系渐淡、末次预感与断联后各自生活': { packId: 'epilogue_fade_0705b', world: 'any', gate: 'epilogue_both_settled' },
  '日常片段·单次起笔与同源去重': { packId: 'turn_hook_0801', world: 'any', gate: 'turn_candidate_hook' },
  '幕后生活、旁场余波与知情分界': { packId: 'offscreen_contract_0802', world: 'any', gate: 'offscreen_or_aftermath' }
});

// 静态基础书中可在两界共用、进入现代场次时无需挂起的三条无偏条目
const SHARED_STATIC_COMMENTS = new Set([
  '场面调度·视角、话轮与时间',
  '亲近距离、自主选择与感情分寸',
  '四人的六对横向友谊'
]);

const _sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');
const _formatJson = obj => JSON.stringify(obj, null, 2) + '\n';

function _extractBlockquoteText(rawSlice, contextLabel) {
  const lines = rawSlice.replace(/\r\n/g, '\n').trim().split('\n');
  assert.ok(lines.length > 0, '条目正文为空: ' + contextLabel);
  for (const line of lines) {
    assert.ok(line.startsWith('>'), '条目切片混入非引用行 (' + contextLabel + '): ' + line);
  }
  // 剥除审阅文档中包裹 {{user}} 与计量数值的行内反引号，向大模型输送干净无代码标记的自然白话
  return lines.map(line => line.replace(/^> ?/, '').replace(/`([^`\n]+)`/g, '$1')).join('\n').trim();
}

function _parseCardDescriptionHead(w01Text) {
  const normalized = w01Text.replace(/\r\n/g, '\n');
  const marker = '<!-- CARD_DESCRIPTION_HEAD -->\n';
  const start = normalized.indexOf(marker);
  assert.ok(start >= 0, 'W01 缺少 CARD_DESCRIPTION_HEAD 标记');
  const after = normalized.slice(start + marker.length);
  const end = after.indexOf('\n---');
  assert.ok(end > 0, 'W01 CARD_DESCRIPTION_HEAD 缺少分隔结束线');
  return _extractBlockquoteText(after.slice(0, end), 'W01:CARD_DESCRIPTION_HEAD');
}

function _parseVolumeEntries(vol, markdownText) {
  const normalized = markdownText.replace(/\r\n/g, '\n');
  const entryRe = /^<!-- ENTRY (\{.+\}) -->$/gm;
  const matches = [...normalized.matchAll(entryRe)];
  assert.ok(matches.length > 0, vol + ' 未提取到任何 ENTRY');

  return matches.map((match, idx) => {
    const meta = JSON.parse(match[1]);
    const sliceStart = match.index + match[0].length;
    const nextEntryIdx = matches[idx + 1] ? matches[idx + 1].index : normalized.length;
    const tail = normalized.slice(sliceStart, nextEntryIdx);
    // 截断至下一个 Markdown 二/三级标题或分隔线，防止把章节说明归入世界书正文
    const boundaryMatch = /\n(?:## |### |---\n)/.exec(tail);
    const quoteSlice = boundaryMatch ? tail.slice(0, boundaryMatch.index) : tail;
    const content = _extractBlockquoteText(quoteSlice, vol + ':' + meta.comment);
    return { vol, meta, content };
  });
}

function _toSpecV2StaticEntry(item, numericId) {
  const { meta, content, vol } = item;
  const depth = Number.isSafeInteger(meta.depth) ? meta.depth : 4;
  const order = Number.isSafeInteger(meta.order) ? meta.order : 100 + numericId;
  const enabled = meta.enabled !== false;
  const keys = Array.isArray(meta.keys) ? meta.keys.slice() : [];
  const hasRegexKey = keys.some(k => /^\/.*\/[gimsuy]*$/.test(k));
  return {
    id: numericId,
    keys,
    secondary_keys: [],
    comment: meta.comment,
    content,
    constant: Boolean(meta.constant),
    selective: false,
    insertion_order: order,
    enabled,
    use_regex: hasRegexKey,
    // Spec V2 顶层字段保持标准 'before_char'，具体 at_depth 深度、扫描窗口、正则开关与常驻预算保席写入 SillyTavern 原生 extensions
    position: 'before_char',
    extensions: {
      position: ST_AT_DEPTH_ENUM,
      depth,
      role: 0,
      scan_depth: STATIC_BOOK_SCAN_DEPTH,
      ignore_budget: Boolean(meta.constant),
      exclude_recursion: true,
      prevent_recursion: true,
      use_regex: hasRegexKey
    },
    _sourceVol: vol,
    _worldScope: SHARED_STATIC_COMMENTS.has(meta.comment) ? 'shared' : 'fantasy'
  };
}

function _stripInternalStaticFields(entry) {
  const { _sourceVol, _worldScope, ...publicEntry } = entry;
  return publicEntry;
}

function _classifyDynamicRoute(item) {
  if (item.vol === 'W03') {
    const isLynn = item.meta.comment === '数理系同学·林恩';
    return { packId: 'modern_cast_w03', world: 'modern', gate: isLynn ? 'modern_lynn_active' : 'modern_active' };
  }
  if (item.vol === 'W05') {
    return { packId: 'modern_world_w05', world: 'modern', gate: 'modern_active' };
  }
  return DYNAMIC_ROUTE_BY_COMMENT[item.meta.comment] || null;
}

/**
 * 从 W01—W08 定稿文件与 opening.txt 纯函数编译静态候选卡、动态反向注入包及元数据清单
 * @returns {{staticCard: Object, dynamicBundle: Object, manifest: Object, routingCatalog: Array<Object>}}
 */
function compileW09Artifacts() {
  const opening = fs.readFileSync(CARD_OPENING_PATH, 'utf8')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .trim();
  assert.ok(
    opening.includes('“三秒……”') && opening.endsWith('“哥哥，你倒是也靠过来一点呀！”'),
    'opening.txt 开场白未停在三秒倒数邀请处'
  );

  let cardDescription = '';
  const allParsed = [];
  for (const src of VOLUME_SOURCES) {
    const text = fs.readFileSync(path.join(WORKSPACE_ROOT, src.relPath), 'utf8');
    if (src.vol === 'W01') {
      cardDescription = _parseCardDescriptionHead(text);
    }
    allParsed.push(..._parseVolumeEntries(src.vol, text));
  }
  assert.equal(allParsed.length, 58, 'W01—W08 合计应提取出 58 条标准 ENTRY');

  const staticInternalEntries = [];
  const dynamicEntries = [];
  const seenComments = new Set();

  for (const item of allParsed) {
    const uniqueKey = item.vol + ':' + item.meta.comment;
    assert.ok(!seenComments.has(uniqueKey), '同卷存在重复条目名: ' + uniqueKey);
    seenComments.add(uniqueKey);

    const dynamicRoute = _classifyDynamicRoute(item);
    if (!dynamicRoute) {
      staticInternalEntries.push(_toSpecV2StaticEntry(item, staticInternalEntries.length + 1));
    } else {
      const paragraphs = item.content.split('\n\n');
      dynamicEntries.push({
        id: 'dyn_' + String(dynamicEntries.length + 1).padStart(2, '0'),
        sourceVol: item.vol,
        packId: dynamicRoute.packId,
        world: dynamicRoute.world,
        gate: dynamicRoute.gate,
        comment: item.meta.comment,
        keys: Array.isArray(item.meta.keys) ? item.meta.keys.slice() : [],
        constant: Boolean(item.meta.constant),
        defaultEnabled: item.meta.enabled !== false,
        depth: item.meta.depth,
        order: item.meta.order,
        scanDepth: STATIC_BOOK_SCAN_DEPTH,
        ignoreBudget: Boolean(item.meta.constant),
        content: item.content,
        // 02.07 物理保留第一段（信纸客观退稿事实）与全文（含妮丝怕失面子心思）的分级挂载能力
        letterFactOnlyContent: item.meta.comment === '回信里的退稿意见' ? paragraphs[0] : undefined,
        recursion: { prevent_incoming: true, prevent_outgoing: true }
      });
    }
  }

  assert.equal(staticInternalEntries.length, 27, '静态基础世界书应含 27 条 ENTRY');
  assert.equal(dynamicEntries.length, 31, '动态反向注入包应含 31 条受控 ENTRY');

  const publicStaticEntries = staticInternalEntries.map(_stripInternalStaticFields);
  // personality 与 scenario 置空，避免跨入圣白桦场次后永久残留霜叶谷/法师静态设定
  const identity = {
    name: '霜叶谷的初雪',
    description: cardDescription,
    personality: '',
    scenario: '',
    first_mes: opening,
    mes_example: ''
  };

  const staticCard = {
    spec: 'chara_card_v2',
    spec_version: '2.0',
    ...identity,
    data: {
      ...identity,
      character_version: '0.2.4-w09-rc5',
      creator: '',
      creator_notes: '霜叶谷旅途试作（W09 重构候选）。直接用自己的话回应妮丝即可；新建独立聊天时请确认导入并关联内嵌世界书「霜叶谷与旅途」。',
      system_prompt: '',
      post_history_instructions: '',
      alternate_greetings: [],
      tags: ['初雪', '旅途'],
      extensions: {},
      character_book: {
        name: '霜叶谷与旅途',
        scan_depth: STATIC_BOOK_SCAN_DEPTH,
        token_budget: STATIC_BOOK_TOKEN_BUDGET,
        recursive_scanning: false,
        extensions: {},
        entries: publicStaticEntries
      }
    }
  };

  const dynamicBundle = {
    schema: 'okh_syndrome_preinjected_w09_v1',
    version: '0.2.4-w09-rc5',
    staticScopeMap: Object.fromEntries(
      staticInternalEntries.map(e => [e.id, { comment: e.comment, sourceVol: e._sourceVol, worldScope: e._worldScope }])
    ),
    entries: dynamicEntries
  };

  const staticBytes = Buffer.from(_formatJson(staticCard), 'utf8');
  const dynamicBytes = Buffer.from(_formatJson(dynamicBundle), 'utf8');

  const manifest = {
    version: staticCard.data.character_version,
    staticCard: {
      file: STATIC_CARD_FILE,
      bytes: staticBytes.length,
      sha256: _sha256(staticBytes),
      entryCount: publicStaticEntries.length,
      enabledByDefaultCount: publicStaticEntries.filter(e => e.enabled).length
    },
    dynamicBundle: {
      file: DYNAMIC_BUNDLE_FILE,
      bytes: dynamicBytes.length,
      sha256: _sha256(dynamicBytes),
      entryCount: dynamicEntries.length
    },
    inputs: ['card/src/opening.txt', ...VOLUME_SOURCES.map(s => s.relPath)]
  };

  return { staticCard, dynamicBundle, manifest, routingCatalog: staticInternalEntries };
}

/**
 * 将编译产物写入 W09/dist/ 目录
 * @param {string} [outDir=DIST_DIR]
 * @returns {Object} 构建清单 manifest
 */
function buildW09(outDir = DIST_DIR) {
  const { staticCard, dynamicBundle, manifest } = compileW09Artifacts();
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, STATIC_CARD_FILE), _formatJson(staticCard), 'utf8');
  fs.writeFileSync(path.join(outDir, DYNAMIC_BUNDLE_FILE), _formatJson(dynamicBundle), 'utf8');
  fs.writeFileSync(path.join(outDir, MANIFEST_FILE), _formatJson(manifest), 'utf8');
  return manifest;
}

if (require.main === module) {
  const manifest = buildW09();
  console.log(
    'W09 Built:',
    manifest.staticCard.file, '(' + manifest.staticCard.bytes + 'B, ' + manifest.staticCard.entryCount + ' static entries) +',
    manifest.dynamicBundle.file, '(' + manifest.dynamicBundle.bytes + 'B, ' + manifest.dynamicBundle.entryCount + ' dynamic entries)'
  );
}

module.exports = {
  STATIC_CARD_FILE,
  DYNAMIC_BUNDLE_FILE,
  MANIFEST_FILE,
  compileW09Artifacts,
  buildW09
};
