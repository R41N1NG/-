'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const test = require('node:test');

const file = '霜叶谷的初雪_A01.1.json';
const manifestFile = 'manifest.json';
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'frost-a01-'));
const read = (...parts) => fs.readFileSync(path.join(...parts));
const parse = (...parts) => JSON.parse(read(...parts).toString('utf8'));
const published = path.join(__dirname, 'dist');
function keys(obj, names) {
  assert.deepEqual(Object.keys(obj).sort(), names.slice().sort());
}
function run(id, change = () => {}) {
  // 仅复制构建所需文件。不同工作目录和旧版诱饵用于发现越界读取或写入。
  const root = path.join(scratch, id);
  const project = path.join(root, 'card');
  const old = path.join(root, 'dist');
  fs.mkdirSync(project, { recursive: true });
  fs.mkdirSync(old);
  fs.writeFileSync(path.join(old, 'keep.txt'), 'HOSP_OLD');
  fs.cpSync(path.join(__dirname, 'src'), path.join(project, 'src'), { recursive: true });
  fs.copyFileSync(path.join(__dirname, 'build.cjs'), path.join(project, 'build.cjs'));
  fs.writeFileSync(path.join(project, 'src', 'unused.txt'), 'WARD_TEST_298');
  change(path.join(project, 'src'));
  const result = spawnSync(process.execPath, [path.join(project, 'build.cjs')], {
    cwd: root, encoding: 'utf8'
  });
  if (result.error) throw result.error;
  assert.deepEqual(fs.readdirSync(old), ['keep.txt']);
  assert.equal(read(old, 'keep.txt').toString(), 'HOSP_OLD');
  return { result, out: path.join(project, 'dist') };
}
test.after(() => fs.rmSync(scratch, { recursive: true, force: true }));

test('V01 两次独立构建，与发布卡及清单逐字节相同', () => {
  for (const name of ['一', 'two spaces']) {
    const { result, out } = run(name);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(fs.readdirSync(out).sort(), [file, manifestFile].sort());
    for (const f of [file, manifestFile]) assert.deepEqual(read(out, f), read(published, f));
  }
});

test('V01 卡体、兼容字段、世界书和脚本清单', () => {
  const bytes = read(published, file);
  const card = JSON.parse(bytes.toString('utf8'));
  const d = card.data;
  const core = ['name', 'description', 'personality', 'scenario', 'first_mes', 'mes_example'];
  keys(card, ['spec', 'spec_version', 'data', ...core]);
  assert.equal(card.spec, 'chara_card_v2');
  assert.equal(card.spec_version, '2.0');
  for (const k of core) assert.equal(card[k], d[k]);
  keys(d, [...core, 'creator', 'creator_notes', 'character_version', 'system_prompt',
    'post_history_instructions', 'alternate_greetings', 'tags', 'extensions', 'character_book']);
  for (const [k, v] of Object.entries(d)) {
    if (!['tags', 'alternate_greetings', 'extensions', 'character_book'].includes(k))
      assert.equal(typeof v, 'string', k);
  }
  assert.equal(d.name, '霜叶谷的初雪');
  assert.equal(d.character_version, '0.1.0-a01.1');
  assert.deepEqual(d.alternate_greetings, []);
  assert(d.tags.every(s => typeof s === 'string'));
  for (const k of ['system_prompt', 'post_history_instructions', 'mes_example']) assert.equal(d[k], '');
  assert.deepEqual(d.extensions, {});
  const book = d.character_book;
  keys(book, ['name', 'recursive_scanning', 'extensions', 'entries']);
  assert.deepEqual(book.extensions, {});
  assert.equal(book.recursive_scanning, false);
  assert.deepEqual(book.entries.map(e => [e.id, e.constant]), [[1, true], [2, false], [3, false]]);
  for (const [n, e] of book.entries.entries()) {
    keys(e, ['id', 'keys', 'comment', 'content', 'enabled', 'constant', 'extensions',
      'selective', 'secondary_keys', 'insertion_order', 'position']);
    assert.deepEqual(e.extensions, { exclude_recursion: true, prevent_recursion: true });
    assert.equal(e.enabled, true);
    assert.equal(e.position, 'before_char');
    assert.equal(e.insertion_order, 100 + n);
    assert(e.keys.length && e.keys.every(k => typeof k === 'string' && k.trim()));
    assert(e.content.trim());
  }
  assert.deepEqual(parse(published, manifestFile), {
    file, version: d.character_version, bytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    inputs: ['src/scene.json', 'src/opening.txt', 'src/lore.json'],
    loreIds: [1, 2, 3], scripts: [], regex: [], resources: []
  });
});

test('V01 序章、D59 与公开范围', () => {
  const c = parse(published, file);
  const opening = c.data.first_mes;
  assert.match(opening, /霜叶谷[\s\S]*“三秒……”[\s\S]*“哥哥，你倒是也靠过来一点呀！”$/);
  assert.doesNotMatch(opening, /你(?:走|搂|抱|点头|答应|靠了)|成片|拍成|失败|保存|两秒|一秒/);
  assert.match(c.description, /阿格莉·妮丝/);
  assert.match(c.scenario, /没保存的影像无法重现/);
  assert.match(c.data.character_book.entries[0].content, /哥哥也能注入极少魔力/);
  assert.doesNotMatch(JSON.stringify(c), /医院|现代|守夜|双界|病房|魔力衰退|给药|反噬|换界|hosp_|_TEST_|调试|https?:|data:|<|\{\{|\.webp|\.png|\.js\b/i);
});

for (const [label, filename, mutate, pattern] of [
  ['旧规则', 'scene.json', s => s.replace('妮丝', 'HOSP_RULES'), /非纯文本/],
  ['世界书重复编号', 'lore.json', s => s.replace('"id": 2', '"id": 1'), /编号重复/],
  ['关键词首尾空白', 'lore.json', s => s.replace('"论文"', '" 论文"'), /字面关键词/],
  ['关键词重复', 'lore.json', s => s.replace('"论文"', '"投稿"'), /关键词缺失或重复/],
  ['提前认定留影结果', 'opening.txt', s => '留影成功。' + s, /开场提前结算/],
  ['倒数后替玩家行动', 'opening.txt', s => s + '你点了点头。', /开场必须停在/],
  ['非预期扩展', 'scene.json', s => JSON.stringify({ ...JSON.parse(s), extensions: {} }), /源文件字段/],
  ['外链', 'lore.json', s => s.replace('霜叶谷', 'https://example.invalid/'), /非纯文本/]
]) {
  test('V01 阻止' + label, () => {
    const { result, out } = run(label, src => {
      fs.writeFileSync(path.join(src, filename), mutate(read(src, filename).toString('utf8')));
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, pattern);
    assert(!fs.existsSync(out));
  });
}

test('世界书 · 晶片常驻，命名与回信分开，开场不激活其他条目', () => {
  const d = parse(published, file).data;
  const book = d.character_book;
  assert.equal(book.name, '初雪与留影 A01.1');
  assert(d.creator_notes.includes(book.name));
  const [crystal, study, naming] = book.entries;
  assert.doesNotMatch(crystal.content, /学会|退稿|退了稿|阿格莉式/);
  assert.match(study.content, /退了稿/);
  assert.match(study.content, /实际听到或读到/);
  assert.doesNotMatch(study.content, /阿格莉式|低年级/);
  assert.match(naming.content, /阿格莉式自主留影术/);
  assert.doesNotMatch(naming.content, /退稿|退了稿|学会|投稿|论文/);
  for (const e of [study, naming]) {
    for (const k of e.keys) {
      assert(!['学会', '取名', '起名', '名字', '法术', '术式', '晶片', '留影', '哥哥'].includes(k), k);
      assert(!d.first_mes.includes(k), k);
      assert(!crystal.content.includes(k), k);
    }
  }
});

test('世界书 · 对成品卡做单句字面匹配，期望值只列非常驻条目', () => {
  const entries = parse(published, file).data.character_book.entries;
  const cases = parse(__dirname, 'lore-cases.json');
  assert(cases.length > 0);
  for (const [line, expected] of cases) {
    const actual = entries.filter(e => e.enabled && !e.constant && e.keys.some(k => line.includes(k)));
    assert.deepEqual(actual.map(e => e.id), expected, line);
  }
});
