'use strict';
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const WORLDBOOK_DIR = path.resolve(ROOT, '..', '世界书条目');
const PREINJECTED_DIR = path.join(ROOT, 'src', 'preinjected-worldbook');

const WORLDBOOK_FILES = [
  '01_静态总纲与法则层.md',
  '02_场景空间层.md',
  '03_小队全员档案.md',
  '04_外部特派与修会角色.md',
  '05_潜伏幕后角色.md',
  '06_反派与地方势力角色.md',
  '07_城镇支线与特殊角色.md'
];

function readEntrySources(markdown) {
  const blocks = /<!-- ENTRY (\{[\s\S]*?\}) -->\s*```(?:text|xml)?\n([\s\S]*?)\n```/g;
  return Array.from(markdown.replace(/\r\n/g, '\n').matchAll(blocks), ([, meta, body]) => ({
    meta: JSON.parse(meta),
    content: body.trim()
  }));
}

function parsePreinjectSections(source, file) {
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

function validateFlagArray(arr, validId) {
  return Array.isArray(arr) && arr.every(item =>
    typeof item === 'string' && validId(item.startsWith('!') ? item.slice(1) : item)
  );
}

function validatePackCondition(pack, file, validId) {
  const hasLegacy = Boolean(pack.requiredFlag || pack.afterEvents);
  if (pack.requiredFlag !== undefined && !validId(pack.requiredFlag)) {
    throw Error('预注入世界书 requiredFlag 非法：' + file);
  }
  if (pack.afterEvents !== undefined &&
      (!Array.isArray(pack.afterEvents) || !pack.afterEvents.length || !pack.afterEvents.every(validId))) {
    throw Error('预注入世界书 afterEvents 非法：' + file);
  }
  if (pack.worldFlags !== undefined && !validateFlagArray(pack.worldFlags, validId)) {
    throw Error('预注入世界书 worldFlags 非法：' + file);
  }
  if (pack.playerTags !== undefined && !validateFlagArray(pack.playerTags, validId)) {
    throw Error('预注入世界书 playerTags 非法：' + file);
  }
  if (pack.anyPlayerTags !== undefined && (!validateFlagArray(pack.anyPlayerTags, validId) || !pack.anyPlayerTags.length)) {
    throw Error('预注入世界书 anyPlayerTags 非法：' + file);
  }
  if (pack.minPlayerTier !== undefined && (!Number.isSafeInteger(pack.minPlayerTier) || pack.minPlayerTier < 1)) {
    throw Error('预注入世界书 minPlayerTier 非法：' + file);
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
  if (pack.minAffection !== undefined && (!Number.isSafeInteger(pack.minAffection) || pack.minAffection < 0 || pack.minAffection > 100)) {
    throw Error('预注入世界书 minAffection 非法：' + file);
  }
  if (pack.maxAffection !== undefined && (!Number.isSafeInteger(pack.maxAffection) || pack.maxAffection < 0 || pack.maxAffection > 100)) {
    throw Error('预注入世界书 maxAffection 非法：' + file);
  }
  if (pack.npcFlags !== undefined && !validateFlagArray(pack.npcFlags, validId)) {
    throw Error('预注入世界书 npcFlags 非法：' + file);
  }
  if (pack.anyNpcFlags !== undefined && (!validateFlagArray(pack.anyNpcFlags, validId) || !pack.anyNpcFlags.length)) {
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
  const hasDeclarative = Boolean(pack.worldFlags?.length || pack.playerTags?.length ||
    pack.anyPlayerTags?.length || pack.minPlayerTier !== undefined || pack.activeNpcs?.length || hasNpcRule || pack.npc);
  if (!hasLegacy && !hasDeclarative) {
    throw Error('预注入世界书未声明任何解锁条件：' + file + ' / ' + pack.id);
  }
}

/** Build deferred entries in Tavern Helper's WorldbookEntry format. */
function extractPreinjectedPacks() {
  const ids = new Set();
  const validId = value => typeof value === 'string' && /^[a-zA-Z][a-zA-Z0-9_]*$/.test(value);
  const packs = [];
  for (const file of fs.readdirSync(PREINJECTED_DIR).filter(f => f.endsWith('.md')).sort()) {
    const source = fs.readFileSync(path.join(PREINJECTED_DIR, file), 'utf8');
    for (const { pack, body } of parsePreinjectSections(source, file)) {
      if (!validId(pack?.id) || ids.has(pack.id)) {
        throw Error('预注入世界书 id 缺失或重复：' + file + ' / ' + pack?.id);
      }
      validatePackCondition(pack, file, validId);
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
            okh_preinjected_id: pack.id + ':' + meta.comment,
            okh_npc: (pack.fallbackKeysOnly || (pack.activeNpcs?.length ?? 0) > 1) ? null : (pack.npc || null),
            okh_group_npcs: (!pack.fallbackKeysOnly && (pack.activeNpcs?.length ?? 0) > 1) ? pack.activeNpcs : null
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
 * 提取并构建符合 SillyTavern Spec V2 规范的 34 项纯净标准世界书条目
 * @returns {Array<Object>}
 */
function extractWorldbookEntries() {
  const entries = [];
  let id = 0;

  for (const file of WORLDBOOK_FILES) {
    const filePath = path.join(WORLDBOOK_DIR, file);
    if (!fs.existsSync(filePath)) {
      throw new Error(`世界书源文件不存在: ${filePath}`);
    }
    for (const { meta, content } of readEntrySources(fs.readFileSync(filePath, 'utf8'))) {
      const isAtDepth = meta.position === 'at_depth';
      const order = Number(meta.order) || 100;
      const depth = isAtDepth ? (Number(meta.depth) || 4) : 4;

      const entry = {
        id: id,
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
          position: isAtDepth ? 4 : 0,
          depth: depth,
          role: 0,
          exclude_recursion: true
        }
      };

      entries.push(entry);
      id++;
    }
  }

  if (entries.length !== 34) {
    throw new Error(`世界书条目数量异常：预期 34 项，实际提取到 ${entries.length} 项`);
  }

  return entries;
}

module.exports = {
  extractWorldbookEntries,
  extractPreinjectedPacks,
  WORLDBOOK_FILES,
  WORLDBOOK_DIR
};
