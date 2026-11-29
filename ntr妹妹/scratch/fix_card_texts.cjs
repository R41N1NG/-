'use strict';
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const CARD_PATH = path.join(ROOT, 'dist', '奥克赫斯.json');
const CARD_COPY = path.join(ROOT, '奥森德', '最新角色卡', '奥克赫斯.json');
const CARD_FIELDS = path.join(ROOT, '奥森德', 'scripts', 'inputs', 'card-fields.json');
const BUILD_CARD = path.join(ROOT, '奥森德', 'scripts', 'build_card.cjs');

const CLEAN_CREATOR_NOTES = [
  '奥克赫斯 0.3.28-prologue-mystery（V2）。',
  '叙事与回执严格遵循角色描述、系统提示及后台最新台账；不得提前剧透未揭晓的隐藏身份或未发生的暗线剧情。'
].join('\n');

const card = JSON.parse(fs.readFileSync(CARD_PATH, 'utf8'));
const d = card.data || card;

// 1. Fix ranks in personality & description
d.personality = String(d.personality || '')
  .replace('妮丝：{{user}}之妹，见习法师，骄傲好胜，爱作弄哥哥。', '妮丝：{{user}}之妹，二阶正规法师，骄傲好胜，爱作弄哥哥。')
  .replace('奥萝拉：见习牧师兼随侍，柔弱温顺，身负重债。', '奥萝拉：二阶正规牧师兼随侍，柔弱温顺，身负重债。');

d.description = String(d.description || '')
  .replace('{{user}} 是见习战士（默认名伯里），古兰之子、妮丝之兄。', '{{user}} 是冒险小队队长，初始职业由玩家选定，古兰之子、妮丝之兄。');

// 2. Clean creator_notes for LLM-facing hygiene (no spoilers, no UI/install bloat)
d.creator_notes = CLEAN_CREATOR_NOTES;

const outText = JSON.stringify(card, null, 2) + '\n';
fs.writeFileSync(CARD_PATH, outText, 'utf8');
fs.writeFileSync(CARD_COPY, outText, 'utf8');

// Sync card-fields.json
const cf = JSON.parse(fs.readFileSync(CARD_FIELDS, 'utf8'));
cf.fields.personality = cf.fields.personality
  .replace('妮丝：伯里之妹，见习法师，骄傲好胜，爱作弄哥哥。', '妮丝：伯里之妹，二阶正规法师，骄傲好胜，爱作弄哥哥。')
  .replace('奥萝拉：见习牧师兼随侍，柔弱温顺，身负重债。', '奥萝拉：二阶正规牧师兼随侍，柔弱温顺，身负重债。');
fs.writeFileSync(CARD_FIELDS, JSON.stringify(cf, null, 2) + '\n', 'utf8');

// Sync build_card.cjs creator_notes
let bc = fs.readFileSync(BUILD_CARD, 'utf8');
bc = bc.replace(
  /d\.creator_notes='地图、相册与对白表情整合版[\s\S]*?d\.creator_notes=d\.creator_notes\.replace\([^;]+;/,
  `d.creator_notes=${JSON.stringify(CLEAN_CREATOR_NOTES)};`
);
fs.writeFileSync(BUILD_CARD, bc, 'utf8');

console.log('Updated personality, description, creator_notes, card-fields.json, and build_card.cjs');
