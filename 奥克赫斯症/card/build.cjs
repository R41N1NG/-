'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const assert = require('node:assert/strict');

const inputs = ['src/scene.json', 'src/opening.txt', 'src/lore.json'];
const filename = '霜叶谷的初雪_A01.1.json';
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const json = data => JSON.stringify(data, null, 2) + '\n';

// A01 的输入清单是封闭的。不要自动搜索上级目录的世界书或发布包。
function source(file) {
  assert(inputs.includes('src/' + file));
  return fs.readFileSync(path.join(__dirname, 'src', file), 'utf8')
    .replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
}
function fields(obj, expected) {
  assert.deepEqual(Object.keys(obj).sort(), expected.slice().sort(), '源文件字段不符');
}
function plain(value) {
  assert(typeof value === 'string' && value.trim(), '缺少正文');
  assert(!/医院|病房|病程|现代|守夜|换界|双界|怀表|魔力衰退|反噬|hosp_|SNOW_TEST_|WARD_TEST_|调试|<[^>]*>|\{\{|https?:|data:|!\[|\uFFFD/i.test(value),
    '含后续情节、旧工程标记或非纯文本内容');
  return value;
}

function assemble() {
  const scene = JSON.parse(source('scene.json'));
  fields(scene, ['name', 'description', 'personality', 'scenario']);
  Object.values(scene).forEach(plain);
  const opening = plain(source('opening.txt'));
  assert(!/拍成|拍好|拍下|拍到了|留影成功|没拍到|已经保存|存入|倒数结束|影像浮现|两秒|一秒/.test(opening), '开场提前结算');
  assert(opening.includes('“三秒……”') &&
    opening.endsWith('“哥哥，你倒是也靠过来一点呀！”'), '开场必须停在三秒倒数的邀请');
  const lore = JSON.parse(source('lore.json'));
  assert(Array.isArray(lore) && lore.length > 0, '世界书为空');
  const ids = new Set();
  const entries = lore.map((entry, index) => {
    fields(entry, ['id', 'comment', 'keys', 'constant', 'content']);
    const { id, comment, keys, constant, content } = entry;
    assert(Number.isSafeInteger(id) && id > 0 && !ids.has(id), '世界书编号重复或无效');
    ids.add(id);
    assert.equal(typeof constant, 'boolean');
    assert(Array.isArray(keys) && keys.length && new Set(keys).size === keys.length, '世界书关键词缺失或重复');
    for (const key of keys) {
      assert(plain(key) === key.trim() && !key.startsWith('/'), '世界书只收无首尾空格的字面关键词');
    }
    return {
      id, comment: plain(comment), keys, content: plain(content),
      enabled: true, constant, selective: false, secondary_keys: [],
      insertion_order: 100 + index, position: 'before_char',
      // 原版酒馆另有全局递归开关，逐条禁止世界书互相唤起。
      extensions: { exclude_recursion: true, prevent_recursion: true }
    };
  });
  const identity = {
    name: scene.name, description: scene.description, personality: scene.personality,
    scenario: scene.scenario, first_mes: opening, mes_example: ''
  };
  const data = {
    ...identity, character_version: '0.1.0-a01.1', creator: '',
    creator_notes: '霜叶谷序章试作。直接用自己的话回应妮丝即可。请新建独立聊天，导入并关联内嵌世界书「初雪与留影 A01.1」。',
    system_prompt: '', post_history_instructions: '', alternate_greetings: [],
    tags: ['西幻', '旅行'], extensions: {},
    character_book: { name: '初雪与留影 A01.1', recursive_scanning: false, extensions: {}, entries }
  };
  return { spec: 'chara_card_v2', spec_version: '2.0', ...identity, data };
}

function build() {
  const card = assemble();
  const bytes = Buffer.from(json(card));
  const manifest = {
    file: filename, version: card.data.character_version,
    bytes: bytes.length, sha256: sha256(bytes),
    inputs,
    loreIds: card.data.character_book.entries.map(e => e.id),
    scripts: [], regex: [], resources: []
  };
  const out = path.join(__dirname, 'dist');
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, filename), bytes);
  fs.writeFileSync(path.join(out, 'manifest.json'), json(manifest));
  console.log(manifest.sha256, filename, manifest.bytes, 'bytes');
}

if (require.main === module) build();
