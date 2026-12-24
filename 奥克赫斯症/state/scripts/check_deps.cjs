/**
 * @module      check_deps
 * @updated     2026-12-24 23:32
 * @status      active
 * @reason      静态校验状态机 5 模块的职责短语无重复、头注释必填项、单向依赖白名单、core 领域无关性、复杂度三指标与防剧透/禁用词红线
 * @provides    { runStateDepsCheck }
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const STATE_ROOT = path.resolve(__dirname, '..');
const SRC_ROOT = path.join(STATE_ROOT, 'src');

const MODULE_SPECS = Object.freeze([
  {
    id: 'sm_locator',
    relPath: 'core/sm_locator.js',
    layer: 'core',
    dutyPhrase: '消息楼层定位器',
    coreNoun: '定位器',
    exportSlot: 'locator',
    allowedDeps: []
  },
  {
    id: 'sm_store',
    relPath: 'core/sm_store.js',
    layer: 'core',
    dutyPhrase: '版本变量存储器',
    coreNoun: '存储器',
    exportSlot: 'store',
    allowedDeps: ['sm_locator']
  },
  {
    id: 'sm_schema',
    relPath: 'app/sm_schema.js',
    layer: 'app',
    dutyPhrase: '数据结构声明表',
    coreNoun: '声明表',
    exportSlot: 'schema',
    allowedDeps: []
  },
  {
    id: 'sm_rules',
    relPath: 'app/sm_rules.js',
    layer: 'app',
    dutyPhrase: '补丁校验判定器',
    coreNoun: '判定器',
    exportSlot: 'rules',
    allowedDeps: ['sm_schema']
  },
  {
    id: 'sm_adapter',
    relPath: 'app/sm_adapter.js',
    layer: 'app',
    dutyPhrase: '宿主事务协调器',
    coreNoun: '协调器',
    exportSlot: 'adapter',
    allowedDeps: ['sm_locator', 'sm_store', 'sm_schema', 'sm_rules']
  }
]);

const SLOT_TO_MOD = Object.freeze({
  locator: 'sm_locator',
  store: 'sm_store',
  schema: 'sm_schema',
  rules: 'sm_rules',
  adapter: 'sm_adapter'
});

const SPOILER_RE = /奥克赫斯症|西幻|现代|两界通用|双界|另一世界|医院|病房|管床|守夜|昏迷|衰退|病程|退稿|退了稿|换界|切幕/;
const BANNED_WORDS_RE = /极其|极度|彻底|臣服|献祭|近乎于|近乎|绝对|尽数|不可或缺|顺从|终极|神坛/;
const CORE_FORBIDDEN_RE = /妮丝|妮娅|伊丝娜|奥罗拉|古兰|霜叶谷|石木旅店|驿镇|\b(?:window|document|localStorage)\b|\bc[1-4]\b/;
const VAGUE_REASON_RE = /^(?:优化|调整|改了下|重构|修了\s*bug)$/i;

function _stripCommentsAndStrings(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, function (m) { return m.replace(/[^\n]/g, ' '); })
    .replace(/\/\/[^\n]*/g, '')
    .replace(/'(?:\\.|[^'\\\r\n])*'|"(?:\\.|[^"\\\r\n])*"/g, '""')
    .replace(/\/(?![*/])(?:\\.|\[(?:\\.|[^\]\\\r\n])*\]|[^/\\\r\n])+\/[gimsuy]*/g, '/re/');
}

function _analyzeFunctions(cleanSrc, fileId) {
  const fnRe = /function\s+([A-Za-z0-9_$]+)?\s*\([^)]*\)\s*\{/g;
  const violations = [];
  let match;
  while ((match = fnRe.exec(cleanSrc)) !== null) {
    const fnName = match[1] || '<anonymous>';
    if (!match[1] && match.index < 80) continue; // 跳过外层 IIFE 包装壳
    const openBraceIdx = cleanSrc.indexOf('{', match.index);
    let depth = 0;
    let endIdx = openBraceIdx;
    for (let i = openBraceIdx; i < cleanSrc.length; i++) {
      const ch = cleanSrc[i];
      if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) {
          endIdx = i;
          break;
        }
      }
    }
    const body = cleanSrc.slice(openBraceIdx + 1, endIdx);
    // 剔除内嵌子函数体，仅统计当前函数自身的分支、圈复杂度与控制块嵌套深度
    const ownBody = _stripNestedFunctions(body);
    const metrics = _measureOwnBody(ownBody);
    if (metrics.maxControlNest > 4) {
      violations.push(fileId + '#' + fnName + ' 控制流嵌套深度 ' + metrics.maxControlNest + ' > 4');
    }
    if (metrics.branches > 8) {
      violations.push(fileId + '#' + fnName + ' 分支数 ' + metrics.branches + ' > 8');
    }
    if (metrics.cyclomatic > 15) {
      violations.push(fileId + '#' + fnName + ' 圈复杂度 ' + metrics.cyclomatic + ' > 15');
    }
  }
  return violations;
}

function _stripNestedFunctions(body) {
  let out = '';
  let i = 0;
  const subFnRe = /function\s*[A-Za-z0-9_$]*\s*\([^)]*\)\s*\{/g;
  let m;
  while ((m = subFnRe.exec(body)) !== null) {
    out += body.slice(i, m.index) + 'void 0;';
    const startBrace = body.indexOf('{', m.index);
    let depth = 0;
    let closeAt = startBrace;
    for (let k = startBrace; k < body.length; k++) {
      if (body[k] === '{') depth++;
      else if (body[k] === '}') {
        depth--;
        if (depth === 0) { closeAt = k; break; }
      }
    }
    i = closeAt + 1;
    subFnRe.lastIndex = i;
  }
  out += body.slice(i);
  return out;
}

function _measureOwnBody(ownBody) {
  const ifCount = (ownBody.match(/\bif\s*\(/g) || []).length;
  const caseCount = (ownBody.match(/\bcase\b/g) || []).length;
  const catchCount = (ownBody.match(/\bcatch\s*\(/g) || []).length;
  const loopCount = (ownBody.match(/\b(?:for|while)\s*\(/g) || []).length;
  const logicOps = (ownBody.match(/&&|\|\||\?\?(?!\w)|\?(?![.?])/g) || []).length;

  const branches = ifCount + caseCount + catchCount;
  const cyclomatic = 1 + branches + loopCount + logicOps;

  // 统计控制流大括号嵌套深度（忽略普通对象字面量）
  const tokenRe = /\b(?:if|for|while|switch|try|catch)\b|\{|\}/g;
  const stack = [];
  let pendingControl = false;
  let controlDepth = 0;
  let maxControlNest = 0;
  let tok;
  while ((tok = tokenRe.exec(ownBody)) !== null) {
    const t = tok[0];
    if (t !== '{' && t !== '}') {
      pendingControl = true;
    } else if (t === '{') {
      const isCtrl = pendingControl;
      pendingControl = false;
      stack.push(isCtrl);
      if (isCtrl) {
        controlDepth++;
        if (controlDepth > maxControlNest) maxControlNest = controlDepth;
      }
    } else if (t === '}') {
      const popped = stack.pop();
      if (popped) controlDepth--;
    }
  }
  return { branches: branches, cyclomatic: cyclomatic, maxControlNest: maxControlNest };
}

function runStateDepsCheck() {
  // 1. 0.3 职责描述检验：无重复核心职责词
  const coreNouns = MODULE_SPECS.map(s => s.coreNoun);
  assert.equal(new Set(coreNouns).size, MODULE_SPECS.length, '存在重复模块核心职责词: ' + coreNouns.join(', '));

  const violations = [];
  for (const spec of MODULE_SPECS) {
    const fullPath = path.join(SRC_ROOT, spec.relPath);
    assert.ok(fs.existsSync(fullPath), '缺少状态机模块文件: ' + spec.relPath);
    const raw = fs.readFileSync(fullPath, 'utf8');
    const lineCount = raw.split(/\r?\n/).length;
    if (lineCount > 600) {
      violations.push(spec.id + ' 超过 600 行复核阈值 (' + lineCount + ' 行) 且未登记豁免');
    }

    // 2. 头注释四必填检验
    const head = raw.slice(0, 620);
    const modMatch = /@module\s+(\S+)/.exec(head);
    const updMatch = /@updated\s+(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2})/.exec(head);
    const stMatch = /@status\s+(active|deprecated|legacy|archived)\b/.exec(head);
    const rsnMatch = /@reason\s+([^\r\n]+)/.exec(head);
    if (!modMatch || modMatch[1] !== spec.id) violations.push(spec.id + ' @module 缺失或与文件名不一致');
    if (!updMatch) violations.push(spec.id + ' @updated 缺失或未精确到 YYYY-MM-DD HH:mm');
    if (!stMatch) violations.push(spec.id + ' @status 缺失或非法');
    if (!rsnMatch || VAGUE_REASON_RE.test(rsnMatch[1].trim())) violations.push(spec.id + ' @reason 缺失或过于笼统');

    // 3. 防剧透词、13 项禁用词与 HTML5 脚本逃逸序列扫描
    const spoilerHit = SPOILER_RE.exec(raw);
    if (spoilerHit) violations.push(spec.id + ' 命中跨期或破壁剧透词: ' + spoilerHit[0]);
    const bannedHit = BANNED_WORDS_RE.exec(raw);
    if (bannedHit) violations.push(spec.id + ' 命中 13 项文风禁用词: ' + bannedHit[0]);
    if (/<\/(?:script|style)|<script|<!--|-->/i.test(raw)) {
      violations.push(spec.id + ' 含 HTML5 脚本分词危险逃逸序列');
    }

    // 4. core 层领域无关检验
    if (spec.layer === 'core') {
      const coreHit = CORE_FORBIDDEN_RE.exec(raw);
      if (coreHit) violations.push(spec.id + ' (core 层) 违规混入业务名或浏览器全局对象: ' + coreHit[0]);
    }

    // 5. 静态依赖方向扫描（禁止反向、越级、未声明依赖及直接 import/require）
    const clean = _stripCommentsAndStrings(raw);
    if (/\b(?:import|require)\s*\(/.test(clean) || /^import\s/m.test(clean)) {
      violations.push(spec.id + ' 违规使用静态 import/require，须通过受控命名空间通信');
    }
    const usedDeps = new Set();
    const nsRefRe = /\b(?:NS|OKH_SM)\.(locator|store|schema|rules|adapter)\b/g;
    let ref;
    while ((ref = nsRefRe.exec(clean)) !== null) {
      const targetMod = SLOT_TO_MOD[ref[1]];
      if (targetMod && targetMod !== spec.id) usedDeps.add(targetMod);
    }
    for (const dep of usedDeps) {
      if (spec.allowedDeps.indexOf(dep) < 0) {
        violations.push(spec.id + ' 存在越级或未授权依赖 -> ' + dep + '（白名单: [' + spec.allowedDeps.join(', ') + ']）');
      }
    }

    // 6. 代码复杂度三指标扫描
    violations.push(..._analyzeFunctions(clean, spec.id));
  }

  if (violations.length > 0) {
    throw new Error('状态机静态护栏扫描未通过:\n - ' + violations.join('\n - '));
  }
  return { modules: MODULE_SPECS.length, ok: true };
}

if (require.main === module) {
  const res = runStateDepsCheck();
  console.log('check_deps PASS:', res.modules, 'modules verified (duty/header/DAG/core-purity/complexity/spoiler-free)');
}

module.exports = { MODULE_SPECS: MODULE_SPECS, runStateDepsCheck: runStateDepsCheck };
