'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const WB_DIR = path.join(ROOT, '世界书条目');
const WORLDBOOK_FILES = [
  '01_静态总纲与法则层.md',
  '02_场景空间层.md',
  '03_小队全员档案.md',
  '04_外部特派与修会角色.md',
  '05_潜伏幕后角色.md',
  '06_反派与地方势力角色.md',
  '07_城镇支线与特殊角色.md'
];

const raw97 = execFileSync('git', ['-C', path.resolve(ROOT, '..'), 'show', '9716845:ntr妹妹/dist/奥克赫斯.json'], {
  maxBuffer: 64 * 1024 * 1024,
  encoding: 'utf8'
});
const wb97 = (JSON.parse(raw97).data || JSON.parse(raw97)).character_book.entries;
if (wb97.length !== 34) throw new Error('Expected 34 entries in 9716845, got ' + wb97.length);

let idx = 0;
for (const file of WORLDBOOK_FILES) {
  const filePath = path.join(WB_DIR, file);
  const raw = fs.readFileSync(filePath, 'utf8').replace(/\r\n/g, '\n');
  const blocks = /<!-- ENTRY (\{[\s\S]*?\}) -->\s*```(text|xml)?\n([\s\S]*?)\n```/g;
  const updated = raw.replace(blocks, (full, metaStr, fenceLang) => {
    const e97 = wb97[idx++];
    if (!e97) throw new Error('Ran out of 9716845 entries at ' + file);
    const meta = JSON.parse(metaStr);
    meta.comment = e97.comment;
    meta.keys = e97.keys;
    meta.constant = Boolean(e97.constant);
    const lang = fenceLang || '';
    return `<!-- ENTRY ${JSON.stringify(meta)} -->\n\`\`\`${lang}\n${e97.content}\n\`\`\``;
  });
  fs.writeFileSync(filePath, updated, 'utf8');
}
if (idx !== wb97.length) throw new Error(`Count mismatch: updated ${idx} vs ${wb97.length}`);
console.log('Synced all 34 worldbook entries from 9716845 into 世界书条目/*.md');
