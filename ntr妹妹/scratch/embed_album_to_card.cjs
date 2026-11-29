'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { buildCatalog } = require('../奥森德/scripts/build_album.cjs');
const { imagePattern } = require('../奥森德/src/app/okh_app_echo_format.js');

const ROOT = path.resolve(__dirname, '..');
const OKH_ROOT = path.join(ROOT, '奥森德');
const CARD_PATH = path.join(ROOT, 'dist', '奥克赫斯.json');
const CARD_COPY = path.join(OKH_ROOT, '最新角色卡', '奥克赫斯.json');
const RUNTIME_COPY = path.join(ROOT, 'dist', 'okh_complete_autostart.js');

const sha = s => crypto.createHash('sha256').update(s, 'utf8').digest('hex');

const catalog = buildCatalog(OKH_ROOT);
const packedJson = JSON.stringify(JSON.stringify(catalog));
const echoImages = catalog.filter(item => item.unlock.some(rule => rule.type === 'echo'));
console.log('Catalog entries:', catalog.length, '| Echo CGs:', echoImages.length);

const card = JSON.parse(fs.readFileSync(CARD_PATH, 'utf8'));
const d = card.data || card;

let runtime = d.extensions.tavern_helper.scripts[0].content;

// 1. Update packed catalog in okh_app_album
const mPacked = runtime.match(/const packed = "(?:\\.|[^"\\])*"/);
if (!mPacked) throw new Error('Could not find const packed in okh_app_album');
runtime = runtime.slice(0, mPacked.index) + 'const packed = ' + packedJson + runtime.slice(mPacked.index + mPacked[0].length);

// 2. Sync okh_app_album echo validation for cgIdEnd
runtime = runtime.replace(
  "u.check(echo?.cgId === item.id && echo.npc === item.npc, '相册引用了未知残响或不匹配的图片')",
  "u.check((echo?.cgId === item.id || echo?.cgIdEnd === item.id) && echo.npc === item.npc, '相册引用了未知残响或不匹配的图片')"
);

// 3. Sync okh_app_echoes cgIdEnd & replayEntry
const endPairs = [
  ['echo_gulan_ed_hypnosis', 'cg_gulan_hypnosis_1', 'cg_gulan_hypnosis_1_v2'],
  ['echo_gulan_final_fall_virgin', 'cg_gulan_final_fall_virgin', 'cg_gulan_final_fall_virgin_v2'],
  ['echo_gulan_arena_fall', 'cg_gulan_arena_fall', 'cg_gulan_arena_fall_v2'],
  ['echo_gulan_arena_fallen', 'cg_gulan_arena_fallen', 'cg_gulan_arena_fallen_v2'],
  ['echo_isna_camp_torture', 'cg_isna_camp_torture', 'cg_isna_camp_torture_v2'],
  ['echo_isna_mud_spy', 'cg_isna_mud_spy', 'cg_isna_mud_spy_v2'],
  ['echo_aurora_manor_hush', 'cg_aurora_manor_hush', 'cg_aurora_manor_hush_v2'],
  ['echo_aurora_baron_mistress', 'cg_aurora_baron_mistress', 'cg_aurora_baron_mistress_v2']
];
for (const [eid, cid, cidEnd] of endPairs) {
  const idx = runtime.indexOf(`'${eid}'`);
  const target = `cgId: '${cid}'`;
  const cgIdx = runtime.indexOf(target, idx);
  if (idx >= 0 && cgIdx >= 0 && cgIdx - idx < 400 && !runtime.slice(cgIdx, cgIdx + 80).includes('cgIdEnd:')) {
    runtime = runtime.slice(0, cgIdx + target.length) + `,\n      cgIdEnd: '${cidEnd}'` + runtime.slice(cgIdx + target.length);
  }
}
runtime = runtime.replace(
  /function replayEntry\(world, command, findImage\) \{[\s\S]*?\n  \}/,
  `function replayEntry(world, command, findImage) {
    if (!world.flags?.crystal_orb_unlocked) return null
    const def = DELAYED_ECHOES.find(item => item.triggerCommand === FORMAT.commandLine(command))
    if (!def || !records(world).some(echo => echo.id === def.id && isVisible(world, echo))) return null
    if (!def.cgId) return { def, marker: null, endMarker: null }
    const cg = findImage(def.cgId)
    if (!cg) return null
    const cgEnd = def.cgIdEnd ? findImage(def.cgIdEnd) : null
    return {
      def,
      marker: \`![\${cg.title}](okh-echo:\${cg.id})\`,
      endMarker: cgEnd ? \`![\${cgEnd.title}](okh-echo:\${cgEnd.id})\` : null
    }
  }`
);

// 4. Sync okh_app_hook dual-marker injection
runtime = runtime.replace(
  `          ...(echo.marker ? [
            '在本轮 <content> 正文回放中另起一行，原样写出以下插图标记。不要放进代码块或状态栏。',
            echo.marker
          ] : []),`,
  `          ...(echo.marker && echo.endMarker ? [
            '在本轮 <content> 正文回放的开头另起一行，原样写出以下开篇插图标记（不要放进代码块或状态栏）：',
            echo.marker,
            '在本轮 <content> 正文回放的结尾另起一行，原样写出以下收尾插图标记（不要放进代码块或状态栏）：',
            echo.endMarker
          ] : echo.marker ? [
            '在本轮 <content> 正文回放中另起一行，原样写出以下插图标记。不要放进代码块或状态栏。',
            echo.marker
          ] : []),`
);

d.extensions.tavern_helper.scripts[0].content = runtime;

// 5. Rebuild okh-display-echo-* regexes for all 22 echo images (14 primary + 8 end variants)
const otherRegexes = d.extensions.regex_scripts.filter(r => !String(r.id || '').startsWith('okh-display-echo-'));
const echoRegexes = echoImages.map(({ id, src }) => ({
  id: 'okh-display-echo-' + id,
  scriptName: '奥克赫斯 · 残响插图',
  findRegex: imagePattern(id).toString(),
  replaceString: '<img alt="残响插图" src="' + src + '">',
  trimStrings: [],
  placement: [2],
  disabled: false,
  markdownOnly: true,
  promptOnly: false,
  runOnEdit: true,
  substituteRegex: 0,
  minDepth: null,
  maxDepth: null
}));
d.extensions.regex_scripts = [...echoRegexes, ...otherRegexes];

d.creator_notes = String(d.creator_notes || '').replace(
  /已内嵌 \d+ 张相册立绘与水晶球残响图[^。\n]*。|当前图片目录留空，等待后续导入素材和指定解锁条件。/,
  `已内嵌 ${catalog.length} 张相册立绘与水晶球残响图（含 ${echoImages.length} 张残响 CG 与常态/阶段立绘）。`
);
if (d.extensions.okh_build) {
  d.extensions.okh_build.album_catalog_sha256 = sha(fs.readFileSync(path.join(OKH_ROOT, '回忆相册/目录.json'), 'utf8').replace(/\r\n/g, '\n'));
  d.extensions.okh_build.album_catalog_count = catalog.length;
  d.extensions.okh_build.runtime_sha256 = sha(runtime);
}

const outText = JSON.stringify(card, null, 2) + '\n';
fs.writeFileSync(CARD_PATH, outText, 'utf8');
fs.writeFileSync(CARD_COPY, outText, 'utf8');
fs.writeFileSync(RUNTIME_COPY, runtime, 'utf8');
console.log('Updated card:', CARD_PATH, 'size:', Buffer.byteLength(outText, 'utf8'), 'bytes');
