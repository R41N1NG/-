'use strict';
// 只读离线验证脚本（单进程零子进程依赖，兼容 Windows 沙盒与 Linux）。
// 覆盖：1. SHA-256 清单；2. W00 重构后 8 卷 45 主题与 W01 定稿结构；3. W02 定稿 9 主题 13 条 ENTRY；4. W03 定稿 7 主题 11 条 ENTRY；5. W04 定稿 9 主题 9 条 ENTRY；6. W05 定稿 5 主题 5 条 ENTRY；7. W06 定稿 4 主题 7 条按界隔离 ENTRY；8. W07 定稿 5 主题 10 条分幕子阶段隔离 ENTRY；9. W08 定稿 2 主题 2 条默认休眠两界无偏契约 ENTRY；10. 全八卷公开字段防剧透破壁词、分幕防抢跑词、修仙串味词、{{user}} 唯一律、零负面禁令词与全目录 13 项文风禁用词扫描；11. W09 静态候选卡（27 条）与动态反向注入包（31 条）总装路由及 15 套回归测试。
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { runAllW09Tests } = require('../W09/test_w09.cjs');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

const walkFiles = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => {
  const p = path.join(d, e.name);
  return e.isDirectory() ? walkFiles(p) : [path.relative(root, p).split(path.sep).join('/')];
});

// 先跑一遍 W09 构建与 13 套回归，确保 W09/dist 处于最新确定性状态后再核对或写入 SHA256SUMS
const w09Result = runAllW09Tests();

if (process.argv.includes('--write-sums')) {
  const out = walkFiles(root).filter(f => f !== 'SHA256SUMS.txt').sort().map(f => {
    const lf = Buffer.from(fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n'), 'utf8');
    return crypto.createHash('sha256').update(lf).digest('hex') + '  ' + f;
  });
  fs.writeFileSync(path.join(root, 'SHA256SUMS.txt'), out.join('\n') + '\n', 'utf8');
}

// 1. 核对 SHA256SUMS.txt（除清单自身外全覆盖，兼容 Git 检出时的 CRLF/LF 换行差异）
const lines = read('SHA256SUMS.txt').trimEnd().split(/\r?\n/);
const seen = new Set();
for (const line of lines) {
  const m = /^([a-f0-9]{64})  (.+)$/.exec(line);
  assert.ok(m, '清单行格式不符: ' + line);
  const [, expected, name] = m;
  assert.ok(
    !seen.has(name) && !name.includes('\\') && !name.split('/').includes('..') &&
    !path.isAbsolute(name) && !name.includes(':'),
    '非法路径: ' + name
  );
  seen.add(name);
  const raw = fs.readFileSync(path.join(root, name));
  const hashRaw = crypto.createHash('sha256').update(raw).digest('hex');
  const hashLf = crypto.createHash('sha256').update(Buffer.from(raw.toString('utf8').replace(/\r\n/g, '\n'), 'utf8')).digest('hex');
  assert.ok(hashRaw === expected || hashLf === expected, '文件内容与归档清单不符: ' + name);
}
console.log('1/11 SHA-256 OK:', seen.size, 'files');

// 2. 核对重构后 W00 八卷 45 主题与 W01 定稿双块结构
const toc = read('W00/奥克赫斯症_新版世界书目录与条目结构_定稿.md');
const topics = [...toc.matchAll(/^\| (\d{2}\.\d{2})/gm)].map(x => x[1]);
assert.equal(topics.length, 45, '重构后总目录应为 45 个真实模型侧主题');
assert.equal(new Set(topics).size, 45);
assert.equal(new Set(topics.map(x => x.slice(0, 2))).size, 8);

const w01 = read('W01/第一卷_基础叙事与场面调度_定稿.md');
assert.ok(w01.includes('<!-- CARD_DESCRIPTION_HEAD -->'), 'W01 缺少卡面基座标记');
const w01Entries = [...w01.matchAll(/^<!-- ENTRY (\{.+\}) -->$/gm)].map(m => JSON.parse(m[1]));
assert.equal(w01Entries.length, 1, 'W01 应只含 1 条常驻世界书 ENTRY');
assert.equal(w01Entries[0].comment, '场面调度·视角、话轮与时间');
assert.equal(w01Entries[0].constant, true);
assert.equal(w01Entries[0].depth, 2);

const w01FormalSection = w01.split('## 二、正式装载正文')[1].split('## 三、运行时边界')[0];
const w01Quotes = w01FormalSection.split(/\r?\n/).filter(l => l.startsWith('>')).join('\n');
assert.ok(w01Quotes.length > 400, 'W01 正式正文长度异常');
assert.match(w01Quotes, /\{\{user\}\}/, 'W01 须使用酒馆标准 {{user}} 宏');
assert.doesNotMatch(w01Quotes.replace('第二人称「你」', ''), /你/, 'W01 设定规则中除说明第二人称「你」外不应混用“你”');
console.log('2/11 W00 重构目录与 W01 定稿结构 OK: 8 卷 45 主题，W01 全量采用 {{user}} 并收拢为双块基座');

// 3. 核对 W02 定稿九主题与 13 条 ENTRY 装载规格
const w02 = read('W02/第二卷_人物档案_定稿.md');
const w02Titles = [...w02.matchAll(/^## (02\.\d{2})　(.+)$/gm)];
assert.deepEqual(w02Titles.map(x => x[1]), topics.filter(x => x.startsWith('02.')));
for (const kind of ['角色心智', '角色全案']) {
  const names = [...w02.matchAll(new RegExp('^### ' + kind + '·(.+)$', 'gm'))].map(x => x[1]);
  assert.deepEqual(names, ['妮丝', '伊丝娜', '奥罗拉', '古兰']);
}
const w02Entries = [...w02.matchAll(/^<!-- ENTRY (\{.+\}) -->$/gm)].map(m => JSON.parse(m[1]));
assert.equal(w02Entries.length, 13, 'W02 应包含 13 条标准 ENTRY');
const w02Parts = w02Titles.map((m, i) => w02.slice(m.index, w02Titles[i + 1]?.index));
const entry0206 = JSON.parse(w02Parts[5].match(/^<!-- ENTRY (\{.+\}) -->$/m)[1]);
const entry0207 = JSON.parse(w02Parts[6].match(/^<!-- ENTRY (\{.+\}) -->$/m)[1]);
assert.ok(!entry0206.keys.includes('退稿') && !entry0206.keys.includes('退了稿'), '02.06 静态公开条目严禁包含退稿触发词');
assert.ok(entry0207.keys.includes('退稿') && entry0207.keys.includes('复现'), '02.07 动态隔离条目须具备解锁后的回信/退稿话题召回词');
const entry0209 = JSON.parse(w02Parts[8].match(/^<!-- ENTRY (\{.+\}) -->$/m)[1]);
assert.equal(entry0209.enabled, false, '02.09 候选配角默认 enabled:false');

const w02Quotes = w02Parts.map(p => p.split(/\r?\n/).filter(l => l.startsWith('>')).join('\n')).join('\n');
assert.match(w02Quotes, /\{\{user\}\}/, 'W02 须使用 {{user}} 宏');
assert.doesNotMatch(w02Quotes, /你/, 'W02 正式注入正文不应混用裸“你”字');
console.log('3/11 W02 定稿结构核对 OK: 9 主题 13 条 ENTRY，全量采用 {{user}} 且零裸“你”字');

// 4. 核对 W03 定稿七主题与 11 条 ENTRY 装载规格（现代反向注入层）
const w03 = read('W03/第三卷_现代人物档案_定稿.md');
const w03Titles = [...w03.matchAll(/^## (03\.\d{2})　(.+)$/gm)];
assert.deepEqual(w03Titles.map(x => x[1]), topics.filter(x => x.startsWith('03.')));
for (const kind of ['角色心智', '角色全案']) {
  const names = [...w03.matchAll(new RegExp('^### ' + kind + '·(.+)$', 'gm'))].map(x => x[1]);
  assert.deepEqual(names, ['妮丝', '伊丝娜', '奥罗拉', '古兰']);
}
const w03Entries = [...w03.matchAll(/^<!-- ENTRY (\{.+\}) -->$/gm)].map(m => JSON.parse(m[1]));
assert.equal(w03Entries.length, 11, 'W03 应包含 11 条标准 ENTRY');
const w03Parts = w03Titles.map((m, i) => w03.slice(m.index, w03Titles[i + 1]?.index));
const entry0307 = JSON.parse(w03Parts[6].match(/^<!-- ENTRY (\{.+\}) -->$/m)[1]);
assert.equal(entry0307.enabled, false, '03.07 候选配角默认 enabled:false');

const w03Quotes = w03Parts.map(p => p.split(/\r?\n/).filter(l => l.startsWith('>')).join('\n')).join('\n');
assert.match(w03Quotes, /\{\{user\}\}/, 'W03 须使用 {{user}} 宏');
assert.doesNotMatch(w03Quotes, /你/, 'W03 正式注入正文不应混用裸“你”字');
console.log('4/11 W03 定稿结构核对 OK: 7 主题 11 条 ENTRY，全量采用 {{user}} 且零裸“你”字');

// 5. 核对 W04 定稿九主题与 9 条 ENTRY 装载规格（西幻世界观与多元生态版图生活）
const w04 = read('W04/第四卷_西幻世界观与版图生活_定稿.md');
const w04Titles = [...w04.matchAll(/^## (04\.\d{2})　(.+)$/gm)];
assert.deepEqual(w04Titles.map(x => x[1]), topics.filter(x => x.startsWith('04.')));
const w04Entries = [...w04.matchAll(/^<!-- ENTRY (\{.+\}) -->$/gm)].map(m => JSON.parse(m[1]));
assert.equal(w04Entries.length, 9, 'W04 应包含 9 条标准 ENTRY');
assert.equal(w04Entries[0].constant, true, '04.01 大陆格局与常识应为静态基础书常驻');
const w04Parts = w04Titles.map((m, i) => w04.slice(m.index, w04Titles[i + 1]?.index));
const w04Quotes = w04Parts.map(p => p.split(/\r?\n/).filter(l => l.startsWith('>')).join('\n')).join('\n');
assert.match(w04Quotes, /\{\{user\}\}/, 'W04 须使用 {{user}} 宏');
assert.doesNotMatch(w04Quotes, /你/, 'W04 正式注入正文不应混用裸“你”字');
console.log('5/11 W04 定稿结构核对 OK: 9 主题 9 条静态 ENTRY，全量采用 {{user}} 且零裸“你”字');

// 6. 核对 W05 定稿五主题与 5 条 ENTRY 装载规格（现代世界观与城市空间生活，反向注入层）
const w05 = read('W05/第五卷_现代世界观与城市生活_定稿.md');
const w05Titles = [...w05.matchAll(/^## (05\.\d{2})　(.+)$/gm)];
assert.deepEqual(w05Titles.map(x => x[1]), topics.filter(x => x.startsWith('05.')));
const w05Entries = [...w05.matchAll(/^<!-- ENTRY (\{.+\}) -->$/gm)].map(m => JSON.parse(m[1]));
assert.equal(w05Entries.length, 5, 'W05 应包含 5 条标准 ENTRY');
assert.equal(w05Entries[0].constant, true, '05.01 现代城市日常与医研开支应为现代场常驻');
const w05Parts = w05Titles.map((m, i) => w05.slice(m.index, w05Titles[i + 1]?.index));
const w05Quotes = w05Parts.map(p => p.split(/\r?\n/).filter(l => l.startsWith('>')).join('\n')).join('\n');
assert.match(w05Quotes, /\{\{user\}\}/, 'W05 须使用 {{user}} 宏');
assert.doesNotMatch(w05Quotes, /你/, 'W05 正式注入正文不应混用裸“你”字');
console.log('6/11 W05 定稿结构核对 OK: 5 主题 5 条现代反注 ENTRY，全量采用 {{user}} 且零裸“你”字');

// 7. 核对 W06 定稿四主题与 7 条按界物理隔离 ENTRY 装载规格（关系分寸、六对友谊与核心物件）
const w06 = read('W06/第六卷_关系分寸与友谊物件_定稿.md');
const w06Titles = [...w06.matchAll(/^## (06\.\d{2})　(.+)$/gm)];
assert.deepEqual(w06Titles.map(x => x[1]), topics.filter(x => x.startsWith('06.')));
const w06EntryMatches = [...w06.matchAll(/^<!-- ENTRY (\{.+\}) -->$/gm)];
const w06Entries = w06EntryMatches.map(m => JSON.parse(m[1]));
assert.equal(w06Entries.length, 7, 'W06 应包含 7 条按界隔离 ENTRY（2 共用 + 3 静态 + 2 现代反注）');
assert.equal(w06Entries[2].comment, '霜叶谷的留影晶片');
assert.equal(w06Entries[2].constant, true, '留影晶片原理应作为静态基础书常驻替换原 ID 1');
const w06EntryBlocks = w06EntryMatches.map((m, i) => {
  const chunk = w06.slice(m.index, w06EntryMatches[i + 1]?.index);
  const linesOnly = chunk.split(/\r?\n/).filter(l => /^(<!-- ENTRY |> )/.test(l)).join('\n');
  const quoteOnly = chunk.split(/\r?\n/).filter(l => l.startsWith('>')).join('\n');
  return { meta: w06Entries[i], linesOnly, quoteOnly };
});
const w06Quotes = w06EntryBlocks.map(b => b.quoteOnly).join('\n');
assert.match(w06Quotes, /\{\{user\}\}/, 'W06 须使用 {{user}} 宏');
assert.doesNotMatch(w06Quotes, /你/, 'W06 正式注入正文不应混用裸“你”字');
console.log('7/11 W06 定稿结构核对 OK: 4 主题拆 7 条按界隔离 ENTRY，全量采用 {{user}} 且零裸“你”字');

// 8. 核对 W07 定稿五主题与 10 条分幕子阶段隔离 ENTRY 装载规格（六幕演进、双线病程与守夜真相）
const w07 = read('W07/第七卷_六幕演进与守夜真相_定稿.md');
const w07Titles = [...w07.matchAll(/^## (07\.\d{2})　(.+)$/gm)];
assert.deepEqual(w07Titles.map(x => x[1]), topics.filter(x => x.startsWith('07.')));
const w07EntryMatches = [...w07.matchAll(/^<!-- ENTRY (\{.+\}) -->$/gm)];
const w07Entries = w07EntryMatches.map(m => JSON.parse(m[1]));
assert.equal(w07Entries.length, 10, 'W07 应包含 10 条分步动态反向注入 ENTRY');
for (const e of w07Entries) {
  assert.equal(e.depth, 3, 'W07 分幕反向注入条目均应挂载于 depth: 3: ' + e.comment);
}
const w07EntryBlocks = w07EntryMatches.map((m, i) => {
  const chunk = w07.slice(m.index, w07EntryMatches[i + 1]?.index);
  const linesOnly = chunk.split(/\r?\n/).filter(l => /^(<!-- ENTRY |> )/.test(l)).join('\n');
  const quoteOnly = chunk.split(/\r?\n/).filter(l => l.startsWith('>')).join('\n');
  return { meta: w07Entries[i], linesOnly, quoteOnly };
});
const w07Quotes = w07EntryBlocks.map(b => b.quoteOnly).join('\n');
assert.match(w07Quotes, /\{\{user\}\}/, 'W07 须使用 {{user}} 宏');
assert.doesNotMatch(w07Quotes, /你|玩家/, 'W07 正式注入正文不应混用裸“你”字或“玩家”破壁词');
console.log('8/11 W07 定稿结构核对 OK: 5 主题拆 10 条 depth:3 分步反注 ENTRY，全量采用 {{user}} 且零裸“你”字');

// 9. 核对 W08 定稿两主题与 2 条默认休眠两界无偏契约 ENTRY（184 则群像事件接入契约）
const w08 = read('W08/第八卷_群像事件接入契约_定稿.md');
const w08Titles = [...w08.matchAll(/^## (08\.\d{2})　(.+)$/gm)];
assert.deepEqual(w08Titles.map(x => x[1]), topics.filter(x => x.startsWith('08.')));
const w08FormalSection = w08.split('## 二、正式装载正文')[1].split('## 三、184 则素材库运行时投喂协议')[0];
const w08EntryMatches = [...w08FormalSection.matchAll(/^<!-- ENTRY (\{.+\}) -->$/gm)];
const w08Entries = w08EntryMatches.map(m => JSON.parse(m[1]));
assert.equal(w08Entries.length, 2, 'W08 应包含 2 条按需临时挂载契约 ENTRY');
for (const e of w08Entries) {
  assert.equal(e.enabled, false, 'W08 契约条目在静态基线中默认必须 enabled:false 不占常驻预算: ' + e.comment);
  assert.equal(e.depth, 3, 'W08 契约条目临时启用时应位于 depth:3: ' + e.comment);
}
const w08EntryBlocks = w08EntryMatches.map((m, i) => {
  const chunk = w08FormalSection.slice(m.index, w08EntryMatches[i + 1]?.index);
  const linesOnly = chunk.split(/\r?\n/).filter(l => /^(<!-- ENTRY |> )/.test(l)).join('\n');
  const quoteOnly = chunk.split(/\r?\n/).filter(l => l.startsWith('>')).join('\n');
  return { meta: w08Entries[i], linesOnly, quoteOnly };
});
const w08Quotes = w08EntryBlocks.map(b => b.quoteOnly).join('\n');
assert.match(w08Quotes, /\{\{user\}\}/, 'W08 须使用 {{user}} 宏');
assert.doesNotMatch(w08Quotes, /你|玩家|184|事件库|素材库/, 'W08 正式注入正文不应混用裸“你”字或工程编号/玩家破壁词');
console.log('9/11 W08 定稿结构核对 OK: 2 主题 2 条默认休眠两界无偏 ENTRY，全量采用 {{user}} 且零破壁词');

// 10. 全公开字段防剧透破壁词、分幕子阶段防抢跑词、修仙串味词、零负面禁令词与全目录 13 项文风禁用词扫描
const fantasyStaticSpoilers = /西幻|两界通用|双界|另一世界|现代|医院|病房|管床|导师|课题组|主任|怀表|守夜|昏迷|衰退|病程|切幕|退了稿|退稿|怕丢脸/;
const modernEntrySpoilers = /西幻|现代|两界通用|双界|另一世界|北境|霜叶谷|魔法|术式|法杖|留影晶片|冒险者|二阶|三阶|四阶|斥候|牧师|半龙|龙角|猫族|猫耳|兽耳|守夜|祝福|怀表|切幕/;
const metaBreakingLabels = /西幻|现代|两界通用|双界|另一世界|切幕|换界|跨界/;
const xianxiaBleed = /灵力|丹田|修真|魔道|法相|渡劫|神识|坊市/;
const negativeBans = /禁止|不得|严禁|不可/;
const bannedStyleWords = new RegExp(['极其', '极度', '彻底', '臣服', '献祭', '近乎于', '近乎', '绝对', '尽数', '不可或缺', '顺从', '终极', '神坛'].join('|'));

const w01CheckTarget = JSON.stringify(w01Entries[0]) + '\n' + w01Quotes;
assert.doesNotMatch(w01CheckTarget, fantasyStaticSpoilers, 'W01 定稿命中跨界或破壁剧透词');
assert.doesNotMatch(w01CheckTarget, negativeBans, 'W01 定稿命中负面禁令词');

for (const i of [0, 1, 2, 3, 4, 5, 7, 8]) {
  const fields = w02Parts[i].split(/\r?\n/).filter(l => /^(<!-- ENTRY |> )/.test(l)).join('\n');
  assert.ok(fields.includes('> '), 'W02 缺少正式正文: ' + w02Titles[i][1]);
  assert.doesNotMatch(fields, fantasyStaticSpoilers, 'W02 公开字段命中跨期或破壁词: ' + w02Titles[i][1]);
  assert.doesNotMatch(fields, xianxiaBleed, 'W02 命中修仙串味词: ' + w02Titles[i][1]);
}
assert.doesNotMatch(w02Quotes, negativeBans, 'W02 正式注入正文命中负面禁令词');
assert.doesNotMatch(w02Parts[5], /阿格莉式|复现记录|丢脸|只挑/);

for (let i = 0; i < w03Parts.length; i++) {
  const fields = w03Parts[i].split(/\r?\n/).filter(l => /^(<!-- ENTRY |> )/.test(l)).join('\n');
  assert.ok(fields.includes('> '), 'W03 缺少正式正文: ' + w03Titles[i][1]);
  assert.doesNotMatch(fields, modernEntrySpoilers, 'W03 注入字段命中破壁词或异界串味词: ' + w03Titles[i][1]);
  assert.doesNotMatch(fields, xianxiaBleed, 'W03 命中修仙串味词: ' + w03Titles[i][1]);
}
assert.doesNotMatch(w03Quotes, negativeBans, 'W03 正式注入正文命中负面禁令词');

for (let i = 0; i < w04Parts.length; i++) {
  const fields = w04Parts[i].split(/\r?\n/).filter(l => /^(<!-- ENTRY |> )/.test(l)).join('\n');
  assert.ok(fields.includes('> '), 'W04 缺少正式正文: ' + w04Titles[i][1]);
  assert.doesNotMatch(fields, fantasyStaticSpoilers, 'W04 公开字段命中跨期或破壁词: ' + w04Titles[i][1]);
  assert.doesNotMatch(fields, xianxiaBleed, 'W04 命中修仙串味词: ' + w04Titles[i][1]);
}
assert.doesNotMatch(w04Quotes, negativeBans, 'W04 正式注入正文命中负面禁令词');

for (let i = 0; i < w05Parts.length; i++) {
  const fields = w05Parts[i].split(/\r?\n/).filter(l => /^(<!-- ENTRY |> )/.test(l)).join('\n');
  assert.ok(fields.includes('> '), 'W05 缺少正式正文: ' + w05Titles[i][1]);
  assert.doesNotMatch(fields, modernEntrySpoilers, 'W05 注入字段命中破壁词或异界串味词: ' + w05Titles[i][1]);
  assert.doesNotMatch(fields, xianxiaBleed, 'W05 命中修仙串味词: ' + w05Titles[i][1]);
}
assert.doesNotMatch(w05Quotes, negativeBans, 'W05 正式注入正文命中负面禁令词');

// W06 分包隔离校验
const watchFutureSpoilers = /回响|凝神|换界|跨界|双向贯通|守夜|祝福|昏迷|衰退|切幕/;
for (const idx of [0, 1]) {
  assert.doesNotMatch(w06EntryBlocks[idx].linesOnly, fantasyStaticSpoilers, 'W06 共用条目命中跨界剧透词: ' + w06EntryBlocks[idx].meta.comment);
  assert.doesNotMatch(w06EntryBlocks[idx].linesOnly, modernEntrySpoilers, 'W06 共用条目命中单界专有词: ' + w06EntryBlocks[idx].meta.comment);
}
assert.doesNotMatch(w06EntryBlocks[2].linesOnly, fantasyStaticSpoilers, 'W06 留影晶片条目命中跨期剧透词');
assert.doesNotMatch(w06EntryBlocks[2].linesOnly, /魔力充沛/, 'W06 留影晶片须清除 A01.1 魔力充沛常驻诱导');
assert.doesNotMatch(w06EntryBlocks[3].linesOnly, /西幻|两界通用|双界|另一世界|现代|医院|病房|管床|导师|课题组|主任|手机/, 'W06 静态怀表命中现代或破壁词');
assert.doesNotMatch(w06EntryBlocks[3].linesOnly, watchFutureSpoilers, 'W06 静态怀表提前泄露后期换界/回响能力');
assert.doesNotMatch(w06EntryBlocks[4].linesOnly, /西幻|现代|两界通用|双界|另一世界|北境|霜叶谷|魔法|术式|法杖|留影晶片|冒险者|二阶|三阶|四阶|斥候|牧师|半龙|龙角|猫族|猫耳|兽耳/, 'W06 现代怀表命中西幻或破壁词');
assert.doesNotMatch(w06EntryBlocks[4].linesOnly, watchFutureSpoilers, 'W06 现代怀表提前泄露后期换界/回响能力');
assert.doesNotMatch(w06EntryBlocks[5].linesOnly, fantasyStaticSpoilers, 'W06 静态私人记录命中现代或破壁词');
assert.doesNotMatch(w06EntryBlocks[5].linesOnly, /手机/, 'W06 静态私人记录不应混入手机相册');
assert.doesNotMatch(w06EntryBlocks[6].linesOnly, modernEntrySpoilers, 'W06 现代私人记录命中西幻或破壁词');
for (const b of w06EntryBlocks) {
  assert.doesNotMatch(b.linesOnly, xianxiaBleed, 'W06 命中修仙串味词: ' + b.meta.comment);
}
assert.doesNotMatch(w06Quotes, negativeBans, 'W06 正式注入正文命中负面禁令词');

// W07 分幕子阶段防抢跑与零破壁词校验
for (const b of w07EntryBlocks) {
  assert.doesNotMatch(b.linesOnly, metaBreakingLabels, 'W07 条目命中破壁工程分类词: ' + b.meta.comment);
  assert.doesNotMatch(b.linesOnly, xianxiaBleed, 'W07 条目命中修仙串味词: ' + b.meta.comment);
  assert.doesNotMatch(b.quoteOnly, /“[^”]+”/, 'W07 条目正文不应写入易被模型照抄的引号死台词样句: ' + b.meta.comment);
}
assert.doesNotMatch(w07EntryBlocks[0].linesOnly, /霜叶谷|北境|魔法|术式|昏迷|衰退|失手|回响|凝神|守夜|祝福|十余年|断联/, '07.01-A 初入病房不应泄露后幕或异界魔法词');
assert.doesNotMatch(w07EntryBlocks[1].linesOnly, /昏迷|衰退|失手|回响|凝神|守夜|祝福|十余年|断联/, '07.01-B 第二三幕记忆停驻不应泄露第四幕后变故');
assert.doesNotMatch(w07EntryBlocks[2].linesOnly, /霜叶谷|北境|魔法|术式|魔力|法杖|留影晶片|半龙|猫族|昏迷|衰退|回响|凝神|守夜|祝福|十余年|断联/, '07.02 现代病程不应混入西幻词或提前揭晓守夜底里');
assert.doesNotMatch(w07EntryBlocks[3].linesOnly, /衰退|失手|失魔|蜡烛|凝神|守夜|祝福|十余年|断联/, '07.03-A 第四幕亲自唤醒平稳期不应抢跑施法衰退或第五幕设定');
assert.doesNotMatch(w07EntryBlocks[4].linesOnly, /守夜|祝福|十余年|交通事故|魔物袭村|断联/, '07.03-B 第四幕渐进衰退期不应提前揭晓第五幕十余年旧魔法与守夜真相');
assert.doesNotMatch(w07EntryBlocks[5].linesOnly, /交通事故|魔物袭村|换班|轮替|断联/, '07.04-A 第五幕开场揭示期不应直接塞入童年灾祸全貌或第六幕换班');
assert.doesNotMatch(w07EntryBlocks[6].linesOnly, /清醒的意志|罕见共鸣|交通事故|魔物袭村|换班|轮替|断联/, '07.04-B 第五幕查证期不应提前揭晓童年灾祸共鸣与清醒意志底里');
assert.doesNotMatch(w07EntryBlocks[7].linesOnly, /换班|轮替|断联/, '07.04-C 第五幕真相底里不应抢跑第六幕换班轮替与尾声断联');
assert.doesNotMatch(w07EntryBlocks[8].linesOnly, /渐淡|断联/, '07.05-A 第六幕交接期不应抢跑尾声渐淡断联');
assert.doesNotMatch(w07Quotes, negativeBans, 'W07 正式注入正文命中负面禁令词');

// W08 两界无偏共用与零破壁/零死台词校验
for (const b of w08EntryBlocks) {
  assert.doesNotMatch(b.linesOnly, fantasyStaticSpoilers, 'W08 契约条目命中跨期或现代剧透词: ' + b.meta.comment);
  assert.doesNotMatch(b.linesOnly, modernEntrySpoilers, 'W08 契约条目命中单界专有词: ' + b.meta.comment);
  assert.doesNotMatch(b.linesOnly, metaBreakingLabels, 'W08 契约条目命中破壁分类词: ' + b.meta.comment);
  assert.doesNotMatch(b.linesOnly, xianxiaBleed, 'W08 契约条目命中修仙串味词: ' + b.meta.comment);
  assert.doesNotMatch(b.quoteOnly, /“[^”]+”/, 'W08 契约正文不应写入引号死台词样句: ' + b.meta.comment);
}
assert.doesNotMatch(w08Quotes, negativeBans, 'W08 正式注入正文命中负面禁令词');

for (const mdFile of walkFiles(root).filter(f => f.endsWith('.md'))) {
  const text = read(mdFile);
  assert.doesNotMatch(text, bannedStyleWords, '世界书重构归档文档命中 13 项文风禁用词: ' + mdFile);
}
console.log('10/11 全八卷跨界防剧透破壁词、分幕防抢跑、修仙串味词、零负面禁令词与全目录 13 项文风禁用词扫描全部通过');
console.log(
  '11/11 W09 静态候选卡（27 条）与动态反向注入包（31 条）16 套路由与隔离回归通过:',
  w09Result.staticManifest.sha256.slice(0, 12),
  '/',
  w09Result.dynamicManifest.sha256.slice(0, 12)
);
