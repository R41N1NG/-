'use strict';
// Reassemble the two release files locally, without downloads or dependencies.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const dest = path.resolve(__dirname, '..');
const m = require('../manifest_v04_ui.json');
const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const size = 4 * 1024 * 1024;

function assemble(name, count, expected) {
  if (path.basename(name) !== name || !Number.isSafeInteger(count) || count < 1 || count > 128 * 1024 * 1024) {
    throw new Error('发布清单异常');
  }
  const out = path.join(dest, name);
  if (fs.existsSync(out)) {
    if (hash(fs.readFileSync(out)) !== expected) throw new Error('同名文件内容不同，请先备份并移开 ' + out);
    console.log('已核对', name);
    return;
  }
  const bytes = Buffer.alloc(count);
  for (let offset = 0, i = 1; offset < count; offset += size, i++) {
    const part = name + '.' + String(i).padStart(3, '0');
    const file = path.join(__dirname, part);
    if (!fs.existsSync(file)) throw new Error('缺少分卷 ' + part);
    const block = fs.readFileSync(file);
    if (block.length !== Math.min(size, count - offset)) throw new Error('分卷长度异常 ' + part);
    block.copy(bytes, offset);
  }
  if (hash(bytes) !== expected) throw new Error('SHA-256 校验失败 ' + name);
  fs.writeFileSync(out, bytes, {flag: 'wx'});
  console.log('已还原并核对', out, expected);
}
try {
  if (m.artRelease !== 'frost_pack_v2') throw new Error('清单与本版分卷不匹配');
  assemble(m.file, m.pngBytes, m.pngSha256);
  assemble(m.okhpFile, m.okhpBytes, m.okhpSha256);
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
