/**
 * @module      build_worldbook
 * @updated     2026-12-12 00:47
 * @status      active
 * @reason      适配《医院》表象上限100、破表硬封顶120的情感越界机制，放宽预注入世界书好感阈值上限至120
 * @provides    { extractWorldbookEntries, extractPreinjectedPacks, readEntrySources }
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const DEFAULT_WORLDBOOK_DIR = path.join(ROOT, 'worldbook');
const DEFAULT_PREINJECTED_DIR = path.join(ROOT, 'src', 'preinjected-worldbook');

/**
 * 解析 Markdown 中的 <!-- ENTRY {...} --> + 代码块结构
 * @param {string} markdown 原始 Markdown 文本
 * @returns {Array<{meta: Object, content: string}>}
 */
function readEntrySources(markdown) {
  const blocks = /<!-- ENTRY (\{[\s\S]*?\}) -->\s*```(?:text|xml)?\n([\s\S]*?)\n```/g;
  return Array.from(markdown.replace(/\r\n/g, '\n').matchAll(blocks), ([, meta, body]) => ({
    meta: JSON.parse(meta),
    content: body.trim()
  }));
}

function _parsePreinjectSections(source, file) {
  const normalized = source.replace(/\r\n/g, '\n');
  const headerRe = /<!-- PREINJECT (\{[^\r\n]*\}) -->/g;
  const matches = Array.from(normalized.matchAll(headerRe));
  if (!matches.length) throw Error('预注入世界书缺少 PREINJECT 声明：' + file);
  return matches.map((m, idx) => {
    const start = m.index + m[0].length;
    const end = idx + 1 < matches.length ? matches[idx + 1].index : normalized.length;
    return { pack: JSON.parse(m[1]), body: normalized.slice(start, end) };
  });
}

function _validateFlagArray(arr, validId) {
  return Array.isArray(arr) && arr.every(item =>
    typeof item === 'string' && validId(item.startsWith('!') ? item.slice(1) : item)
  );
}

function _validatePackCondition(pack, file, validId) {
  const hasTrigger = Boolean(pack.requiredFlag || pack.afterEvents);
  if (pack.requiredFlag !== undefined && !validId(pack.requiredFlag)) {
    throw Error('预注入世界书 requiredFlag 非法：' + file);
  }
  if (pack.afterEvents !== undefined &&
      (!Array.isArray(pack.afterEvents) || !pack.afterEvents.length || !pack.afterEvents.every(validId))) {
    throw Error('预注入世界书 afterEvents 非法：' + file);
  }
  if (pack.worldFlags !== undefined && !_validateFlagArray(pack.worldFlags, validId)) {
    throw Error('预注入世界书 worldFlags 非法：' + file);
  }
  if (pack.playerTags !== undefined && !_validateFlagArray(pack.playerTags, validId)) {
    throw Error('预注入世界书 playerTags 非法：' + file);
  }
  if (pack.anyPlayerTags !== undefined && (!_validateFlagArray(pack.anyPlayerTags, validId) || !pack.anyPlayerTags.length)) {
    throw Error('预注入世界书 anyPlayerTags 非法：' + file);
  }
  const hasNpcRule = pack.minStage !== undefined || pack.maxStage !== undefined ||
    pack.minAffection !== undefined || pack.maxAffection !== undefined ||
    pack.npcFlags !== undefined || pack.anyNpcFlags !== undefined;
  if (hasNpcRule && !validId(pack.npc)) {
    throw Error('预注入世界书配置了角色条件但缺少合法 npc：' + file + ' / ' + pack.id);
  }
  if (pack.npc !== undefined && !validId(pack.npc)) {
    throw Error('预注入世界书 npc 非法：' + file);
  }
  if (pack.minStage !== undefined && (!Number.isSafeInteger(pack.minStage) || pack.minStage < 0)) {
    throw Error('预注入世界书 minStage 非法：' + file);
  }
  if (pack.maxStage !== undefined && (!Number.isSafeInteger(pack.maxStage) || pack.maxStage < 0)) {
    throw Error('预注入世界书 maxStage 非法：' + file);
  }
  // 120 = 破表好感硬封顶（表象分母恒定 / 100，破窗后允许溢出至 101..120）
  if (pack.minAffection !== undefined && (!Number.isSafeInteger(pack.minAffection) || pack.minAffection < 0 || pack.minAffection > 120)) {
    throw Error('预注入世界书 minAffection 非法：' + file);
  }
  if (pack.maxAffection !== undefined && (!Number.isSafeInteger(pack.maxAffection) || pack.maxAffection < 0 || pack.maxAffection > 120)) {
    throw Error('预注入世界书 maxAffection 非法：' + file);
  }
  if (pack.npcFlags !== undefined && !_validateFlagArray(pack.npcFlags, validId)) {
    throw Error('预注入世界书 npcFlags 非法：' + file);
  }
  if (pack.anyNpcFlags !== undefined && (!_validateFlagArray(pack.anyNpcFlags, validId) || !pack.anyNpcFlags.length)) {
    throw Error('预注入世界书 anyNpcFlags 非法：' + file);
  }
  if (pack.activeNpcs !== undefined && (!Array.isArray(pack.activeNpcs) || !pack.activeNpcs.length || !pack.activeNpcs.every(validId))) {
    throw Error('预注入世界书 activeNpcs 非法：' + file);
  }
  if (pack.fallbackKeysOnly !== undefined && typeof pack.fallbackKeysOnly !== 'boolean') {
    throw Error('预注入世界书 fallbackKeysOnly 非法：' + file);
  }
  if (pack.calmOnly !== undefined && (typeof pack.calmOnly !== 'boolean' || (!validId(pack.npc) && !pack.activeNpcs?.length))) {
    throw Error('预注入世界书 calmOnly 非法或缺少 npc/activeNpcs：' + file);
  }
  const hasDeclarative = Boolean(
    pack.worldFlags?.length || pack.playerTags?.length || pack.anyPlayerTags?.length ||
    pack.activeNpcs?.length || hasNpcRule || pack.npc
  );
  if (!hasTrigger && !hasDeclarative) {
    throw Error('预注入世界书未声明任何解锁条件：' + file + ' / ' + pack.id);
  }
}

/**
 * 提取动态反向注入世界书包（Tavern Helper WorldbookEntry 结构，目录不存在或为空时返回空数组）
 * @param {string} [dir=DEFAULT_PREINJECTED_DIR]
 * @returns {Array<Object>}
 */
function extractPreinjectedPacks(dir = DEFAULT_PREINJECTED_DIR) {
  if (!fs.existsSync(dir)) return [];
  const ids = new Set();
  const validId = value => typeof value === 'string' && /^[a-zA-Z][a-zA-Z0-9_]*$/.test(value);
  const packs = [];
  const mdFiles = fs.readdirSync(dir).filter(f => f.endsWith('.md') && !f.startsWith('00_')).sort();

  for (const file of mdFiles) {
    const source = fs.readFileSync(path.join(dir, file), 'utf8');
    for (const { pack, body } of _parsePreinjectSections(source, file)) {
      if (!validId(pack?.id) || ids.has(pack.id)) {
        throw Error('预注入世界书 id 缺失或重复：' + file + ' / ' + pack?.id);
      }
      _validatePackCondition(pack, file, validId);
      ids.add(pack.id);
      const names = new Set();
      const entries = readEntrySources(body).map(({ meta, content }) => {
        const isConst = meta.constant === true;
        const isSelective = meta.constant === false;
        if (!meta.comment || names.has(meta.comment) || !content || (!isConst && !isSelective) ||
            !Array.isArray(meta.keys) || !meta.keys.every(key => typeof key === 'string') ||
            (isSelective && !meta.keys.length) ||
            meta.position !== 'at_depth' || !Number.isSafeInteger(meta.depth) || meta.depth < 0 ||
            !Number.isSafeInteger(meta.order)) {
          throw Error('预注入世界书条目配置非法：' + file + ' / ' + meta.comment);
        }
        names.add(meta.comment);
        return {
          name: meta.comment,
          enabled: true,
          strategy: { type: isConst ? 'constant' : 'selective', keys: meta.keys },
          position: { type: 'at_depth', role: 'system', depth: meta.depth, order: meta.order },
          content,
          probability: 100,
          recursion: { prevent_incoming: true, prevent_outgoing: true },
          extra: {
            hosp_preinjected_id: pack.id + ':' + meta.comment,
            hosp_npc: (pack.fallbackKeysOnly || (pack.activeNpcs?.length ?? 0) > 1) ? null : (pack.npc || null),
            hosp_group_npcs: (!pack.fallbackKeysOnly && (pack.activeNpcs?.length ?? 0) > 1) ? pack.activeNpcs : null
          }
        };
      });
      if (!entries.length) throw Error('预注入世界书没有条目：' + file + ' / ' + pack.id);
      packs.push({ ...pack, entries });
    }
  }
  return packs;
}

/**
 * 按文件名排序自动扫描并提取符合 SillyTavern Spec V2 规范的静态世界书条目
 * @param {string} [dir=DEFAULT_WORLDBOOK_DIR]
 * @returns {Array<Object>}
 */
function extractWorldbookEntries(dir = DEFAULT_WORLDBOOK_DIR) {
  if (!fs.existsSync(dir)) {
    throw new Error(`静态世界书源目录不存在: ${dir}`);
  }
  const mdFiles = fs.readdirSync(dir).filter(f => f.endsWith('.md') && !f.startsWith('00_')).sort();
  const entries = [];
  let id = 0;

  for (const file of mdFiles) {
    const filePath = path.join(dir, file);
    for (const { meta, content } of readEntrySources(fs.readFileSync(filePath, 'utf8'))) {
      const isAtDepth = (meta.position || 'at_depth') === 'at_depth';
      const order = Number(meta.order) || 100;
      const depth = isAtDepth ? (Number.isSafeInteger(meta.depth) ? meta.depth : 4) : 4;

      entries.push({
        id,
        keys: Array.isArray(meta.keys) ? meta.keys : [],
        secondary_keys: [],
        comment: meta.comment || `条目_${id}`,
        content,
        constant: Boolean(meta.constant),
        selective: false,
        insertion_order: order,
        enabled: true,
        position: meta.position || 'at_depth',
        case_sensitive: false,
        name: meta.comment || `条目_${id}`,
        priority: order,
        extensions: {
          // 4 = SillyTavern Spec V2 at_depth 枚举值；0 = before_char
          position: isAtDepth ? 4 : 0,
          depth,
          role: 0,
          exclude_recursion: true
        }
      });
      id++;
    }
  }

  return entries;
}

module.exports = {
  readEntrySources,
  extractWorldbookEntries,
  extractPreinjectedPacks,
  DEFAULT_WORLDBOOK_DIR,
  DEFAULT_PREINJECTED_DIR
};
