'use strict';
// 只读离线验证脚本（单进程零子进程依赖，兼容 Windows 沙盒与 Linux）。
// 覆盖：1. SHA-256 清单；2. W00 八卷 55 主题与 W02 结构；3. W01 v2 选择器 10 组隔离断言；4. 公开字段防剧透词与 13 项禁用词扫描。
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

if (process.argv.includes('--write-sums')) {
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => {
    const p = path.join(d, e.name);
    return e.isDirectory() ? walk(p) : [path.relative(root, p).split(path.sep).join('/')];
  });
  const out = walk(root).filter(f => f !== 'SHA256SUMS.txt').sort().map(f => {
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
console.log('1/4 SHA-256 OK:', seen.size, 'files');

// 2. 核对 W00 八卷 55 主题与 W02 九主题结构
const toc = read('W00/奥克赫斯症_新版世界书目录与条目结构_审阅稿.md');
const topics = [...toc.matchAll(/^\| (\d{2}\.\d{2})/gm)].map(x => x[1]);
assert.equal(topics.length, 55);
assert.equal(new Set(topics).size, 55);
assert.equal(new Set(topics.map(x => x.slice(0, 2))).size, 8);

const v2 = 'W01/v2/';
const baseCommit = 'e03ff5178e567bf343a1c988b184983ac0a8648b';
assert.equal(JSON.parse(read(v2 + 'routing.json')).reference, baseCommit);

const draft = read('W02/第二卷_人物档案_审阅稿.md');
const titles = [...draft.matchAll(/^## (02\.\d{2})　(.+)$/gm)];
assert.deepEqual(titles.map(x => x[1]), topics.filter(x => x.startsWith('02.')));
for (const kind of ['角色心智', '角色全案']) {
  const names = [...draft.matchAll(new RegExp('^### ' + kind + '·(.+)$', 'gm'))].map(x => x[1]);
  assert.deepEqual(names, ['妮丝', '伊丝娜', '奥罗拉', '古兰']);
}
const parts = titles.map((m, i) => draft.slice(m.index, titles[i + 1]?.index));
assert.equal(parts[0].match(/^> (.+)$/m)[1], read(v2 + 'static/worldbook/fantasy.txt').trim());
assert.doesNotMatch(parts[6], /^\*\*关键词/m);
assert.match(parts[6], /无关键词直接触发/);
assert.match(parts[8], /暂不装载/);
console.log('2/4 结构核对 OK: W00 8 卷 55 主题，W02 9 主题 4 组双轨，哥哥与 W01 一致');

// 3. 单进程直接执行 W01/v2 选择器全部 10 项隔离断言
const { prepare, select, visible } = require(path.join(root, v2, 'select.cjs'));
{
  const s = { chat: 'A', version: 'A1', valid: true, world: 'fantasy', view: 'brother' };
  const m = { ...s, world: 'modern', version: 'A2', entryConfirmed: true, firstArrival: true, attending: true };
  const request = x => select(x).join('\n');
  const opening = request(s);

  // (1) 只选当下正文
  assert.match(opening, /二阶冒险者/);
  assert.doesNotMatch(opening, /导师|病房|现代|管床|住院|守夜|双界|衰退|退稿|首次|切幕|禁止|不得|严禁|不可|01\.|depth|version|fantasy|modern/);
  // (2) 玩家提及未来词与待切标志不改变收尾快照
  assert.equal(request({ ...s, userText: '管床医师、守夜、论文', pendingWorld: 'modern', firstArrival: true, attending: true }), opening);
  // (3) 无有效入场依据不装载
  assert.throws(() => select({ ...m, entryConfirmed: false }));
  assert.throws(() => select({ ...s, valid: false }));
  assert.throws(() => select({ ...s, world: undefined }));
  // (4) 现代入场只取当地身份及首次提示
  assert.match(request(m), /管床医师/);
  assert.match(request(m), /旁白/);
  assert.doesNotMatch(request(m), /二阶|收养|法师|术式|晶片/);
  assert.doesNotMatch(request({ ...m, firstArrival: false, attending: false }), /管床医师|旁白/);
  // (5) 回退旧版无残留
  request(m);
  assert.equal(request(s), opening);
  assert.equal(request({ ...s, chat: 'B' }), opening);
  assert.equal(new Set(select(m)).size, select(m).length);
  // (6) 旁场与立绘切换分离
  assert.match(request({ ...s, focus: 'follow' }), /镜头留在/);
  assert.match(request({ ...s, focus: 'aside' }), /短暂切去/);
  assert.match(request({ ...s, focus: 'back' }), /亲眼所见/);
  assert.equal(request({ ...s, portrait: '妮丝' }), opening);
  // (7) 同楼公私片段过滤
  const x = { chat: 'A', version: 'A1', allowed: ['brother'], text: '门开了。' };
  const msgs = [
    x,
    { ...x, text: '私聊论文', allowed: ['aside'] },
    { ...x, version: 'A0', text: '已撤回' },
    { ...x, chat: 'B', text: '另一聊天' },
    { ...x, allowed: null, text: '未知' }
  ];
  assert.deepEqual(visible(s, msgs), ['门开了。']);
  assert.deepEqual(visible({ ...s, view: 'aside' }, msgs), ['私聊论文']);
  assert.doesNotMatch(visible(s, msgs).join(''), /论文/);
  // (8) 跳时与关键选择暂停一次
  const q = { ...s, choice: 'C', important: true, requiresPlayer: true, skipRequested: true, targetTime: '清晨', focus: 'aside' };
  assert.match(request(q), /停在他作答之前/);
  assert.match(request({ ...q, pausedFor: 'C' }), /尚未给出的答复/);
  assert.match(request({ ...q, pausedFor: 'D' }), /停在他作答之前/);
  assert.match(request({ ...q, requiresPlayer: false }), /先写眼前的变化/);
  assert.doesNotMatch(request(q), /短暂切去/);
  assert.throws(() => select({ ...q, targetTime: null }));
  // (9) 槽位互斥与回档清空动态包
  const start = prepare(s), enter = prepare(m), back = prepare(s);
  assert.equal(start.base.length, 1);
  assert.deepEqual(start.managed, []);
  assert.equal(enter.base.length, 0);
  assert.equal(enter.managed.length, 3);
  assert.deepEqual(enter.common, start.common);
  assert.deepEqual(back, start);
  assert.equal(prepare({ ...m, firstArrival: false, attending: false }).managed.length, 1);
  // (10) 仅凭静态目录即可拼出开场（无需读取 preinjected-worldbook；使用纯读写拷贝避开沙盒 cpSync 限制）
  const copyTree = (src, dst) => {
    const st = fs.statSync(src);
    if (st.isDirectory()) {
      fs.mkdirSync(dst, { recursive: true });
      for (const name of fs.readdirSync(src)) copyTree(path.join(src, name), path.join(dst, name));
    } else {
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.writeFileSync(dst, fs.readFileSync(src));
    }
  };
  const scratch = fs.mkdtempSync(path.join(__dirname, '.tmp-w01-'));
  try {
    for (const item of ['static', 'routing.json', 'select.cjs']) {
      copyTree(path.join(root, v2, item), path.join(scratch, item));
    }
    delete require.cache[require.resolve(path.join(scratch, 'select.cjs'))];
    assert.deepEqual(require(path.join(scratch, 'select.cjs')).prepare(s), prepare(s));
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}
console.log('3/4 W01/v2 选择器 OK: 10/10 项隔离与回退断言通过');

// 4. 公开样本字段防剧透词 + 13 项文风禁用词扫描
const spoilerMarkers = /西幻|两界通用|双界|现代|医院|病房|管床|守夜|切幕|退了稿|退稿|怕丢脸/;
const bannedStyleWords = /极其|极度|彻底|臣服|献祭|近乎于|近乎|绝对|尽数|不可或缺|顺从|终极|神坛/;

const allV2Txt = [...seen].filter(n => /^W01\/v2\/.+\.txt$/.test(n));
assert.equal(allV2Txt.length, 13);
for (const file of allV2Txt) {
  const txt = read(file);
  assert.doesNotMatch(txt, bannedStyleWords, '命中 13 项文风禁用词: ' + file);
  if (/^W01\/v2\/(static|turn)\//.test(file)) {
    assert.doesNotMatch(txt, spoilerMarkers, '静态/当轮公开文本命中跨期或破壁词: ' + file);
  }
}
for (const i of [0, 1, 2, 3, 4, 5, 7]) {
  const fields = parts[i].split(/\r?\n/).filter(l => /^(## |### |\*\*关键词|> )/.test(l));
  assert.ok(fields.some(l => l.startsWith('> ')));
  const joined = fields.join('\n');
  assert.doesNotMatch(joined, spoilerMarkers, 'W02 公开字段命中跨期或破壁词: ' + titles[i][1]);
  assert.doesNotMatch(joined, bannedStyleWords, 'W02 公开字段命中 13 项文风禁用词: ' + titles[i][1]);
}
assert.doesNotMatch(parts[5], /阿格莉式|复现记录|丢脸|只挑/);
console.log('4/4 公开字段防剧透词与 13 项文风禁用词扫描通过（仅覆盖离线审阅材料，不替代酒馆真机请求验收）');
