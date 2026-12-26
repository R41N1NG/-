/**
 * @module      check_deps
 * @updated     2026-12-25 21:00
 * @status      active
 * @reason      扩充静态护栏至 20 模块单向耦合拓扑（新增 sm_flow 游玩流转桥接器），校验全槽位命名空间引用、职责短语唯一性、复杂度防线与防剧透/禁词净化
 * @provides    { MODULE_SPECS, runStateDepsCheck }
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
    id: 'sm_inject',
    relPath: 'core/sm_inject.js',
    layer: 'core',
    dutyPhrase: '单次提示注入桥',
    coreNoun: '注入桥',
    exportSlot: 'inject',
    allowedDeps: []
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
    id: 'sm_crystal',
    relPath: 'app/sm_crystal.js',
    layer: 'app',
    dutyPhrase: '留影事实核定器',
    coreNoun: '核定器',
    exportSlot: 'crystal',
    allowedDeps: ['sm_schema']
  },
  {
    id: 'sm_memory',
    relPath: 'app/sm_memory.js',
    layer: 'app',
    dutyPhrase: '长期记忆归档库',
    coreNoun: '归档库',
    exportSlot: 'memory',
    allowedDeps: ['sm_schema']
  },
  {
    id: 'sm_economy',
    relPath: 'app/sm_economy.js',
    layer: 'app',
    dutyPhrase: '旅费资金账目器',
    coreNoun: '账目器',
    exportSlot: 'economy',
    allowedDeps: ['sm_schema']
  },
  {
    id: 'sm_diary',
    relPath: 'app/sm_diary.js',
    layer: 'app',
    dutyPhrase: '私人记录队列器',
    coreNoun: '队列器',
    exportSlot: 'diary',
    allowedDeps: ['sm_locator', 'sm_schema', 'sm_memory']
  },
  {
    id: 'sm_event_catalog',
    relPath: 'app/sm_event_catalog.js',
    layer: 'app',
    dutyPhrase: '群像事件分卷目录器',
    coreNoun: '目录器',
    exportSlot: 'eventCatalog',
    allowedDeps: ['sm_schema']
  },
  {
    id: 'sm_scene_follow',
    relPath: 'app/sm_scene_follow.js',
    layer: 'app',
    dutyPhrase: '生活片段承接器',
    coreNoun: '承接器',
    exportSlot: 'sceneFollow',
    allowedDeps: []
  },
  {
    id: 'sm_events',
    relPath: 'app/sm_events.js',
    layer: 'app',
    dutyPhrase: '群像事件调度器',
    coreNoun: '调度器',
    exportSlot: 'events',
    allowedDeps: ['sm_schema', 'sm_memory', 'sm_event_catalog', 'sm_scene_follow']
  },
  {
    id: 'sm_story',
    relPath: 'app/sm_story.js',
    layer: 'app',
    dutyPhrase: '六幕主线演进器',
    coreNoun: '演进器',
    exportSlot: 'story',
    allowedDeps: ['sm_schema', 'sm_memory', 'sm_economy']
  },
  {
    id: 'sm_calibrate',
    relPath: 'app/sm_calibrate.js',
    layer: 'app',
    dutyPhrase: '记忆手动校准器',
    coreNoun: '校准器',
    exportSlot: 'calibrate',
    allowedDeps: ['sm_locator', 'sm_schema', 'sm_memory']
  },
  {
    id: 'sm_resume',
    relPath: 'app/sm_resume.js',
    layer: 'app',
    dutyPhrase: '跨聊续玩衔接器',
    coreNoun: '衔接器',
    exportSlot: 'resume',
    allowedDeps: ['sm_locator', 'sm_schema', 'sm_memory', 'sm_calibrate', 'sm_story', 'sm_economy', 'sm_diary']
  },
  {
    id: 'sm_parse',
    relPath: 'app/sm_parse.js',
    layer: 'app',
    dutyPhrase: '变量回执解析器',
    coreNoun: '解析器',
    exportSlot: 'parse',
    allowedDeps: ['sm_schema']
  },
  {
    id: 'sm_flow',
    relPath: 'app/sm_flow.js',
    layer: 'app',
    dutyPhrase: '游玩流转桥接器',
    coreNoun: '桥接器',
    exportSlot: 'flow',
    allowedDeps: ['sm_schema', 'sm_crystal', 'sm_memory', 'sm_economy', 'sm_diary', 'sm_events', 'sm_story', 'sm_parse']
  },
  {
    id: 'sm_rules',
    relPath: 'app/sm_rules.js',
    layer: 'app',
    dutyPhrase: '补丁校验判定器',
    coreNoun: '判定器',
    exportSlot: 'rules',
    allowedDeps: ['sm_schema', 'sm_crystal', 'sm_memory', 'sm_economy', 'sm_diary', 'sm_events', 'sm_story', 'sm_flow']
  },
  {
    id: 'sm_lore',
    relPath: 'app/sm_lore.js',
    layer: 'app',
    dutyPhrase: '动态世界书路由器',
    coreNoun: '路由器',
    exportSlot: 'lore',
    allowedDeps: ['sm_schema', 'sm_crystal', 'sm_memory', 'sm_economy', 'sm_diary', 'sm_events', 'sm_story', 'sm_flow']
  },
  {
    id: 'sm_guard',
    relPath: 'app/sm_guard.js',
    layer: 'app',
    dutyPhrase: '请求隔离守卫器',
    coreNoun: '守卫器',
    exportSlot: 'guard',
    allowedDeps: ['sm_locator', 'sm_inject', 'sm_schema', 'sm_lore', 'sm_events']
  },
  {
    id: 'sm_env',
    relPath: 'app/sm_env.js',
    layer: 'app',
    dutyPhrase: '酒馆宿主连接器',
    coreNoun: '连接器',
    exportSlot: 'env',
    allowedDeps: ['sm_store']
  },
  {
    id: 'sm_adapter',
    relPath: 'app/sm_adapter.js',
    layer: 'app',
    dutyPhrase: '宿主事务协调器',
    coreNoun: '协调器',
    exportSlot: 'adapter',
    allowedDeps: ['sm_locator', 'sm_store', 'sm_inject', 'sm_schema', 'sm_crystal', 'sm_memory', 'sm_economy', 'sm_diary', 'sm_events', 'sm_story', 'sm_calibrate', 'sm_resume', 'sm_parse', 'sm_flow', 'sm_rules', 'sm_lore', 'sm_guard', 'sm_env']
  }
]);

const SLOT_TO_MOD = Object.freeze({
  locator: 'sm_locator',
  store: 'sm_store',
  inject: 'sm_inject',
  schema: 'sm_schema',
  crystal: 'sm_crystal',
  memory: 'sm_memory',
  economy: 'sm_economy',
  diary: 'sm_diary',
  eventCatalog: 'sm_event_catalog',
  sceneFollow: 'sm_scene_follow',
  events: 'sm_events',
  story: 'sm_story',
  calibrate: 'sm_calibrate',
  resume: 'sm_resume',
  parse: 'sm_parse',
  flow: 'sm_flow',
  rules: 'sm_rules',
  lore: 'sm_lore',
  guard: 'sm_guard',
  env: 'sm_env',
  adapter: 'sm_adapter'
});

const SPOILER_RE = /奥克赫斯症|西幻|现代|两界通用|双界|另一世界|医院|病房|管床|守夜|昏迷|衰退|病程|退稿|退了稿|换界|切幕/;
const MODERN_CURRENCY_RE = /人民币|生活费|¥/;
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

    // 3. 防剧透词、现代货币词、13 项禁用词与 HTML5 脚本逃逸序列扫描
    const spoilerHit = SPOILER_RE.exec(raw);
    if (spoilerHit) violations.push(spec.id + ' 命中跨期或破壁剧透词: ' + spoilerHit[0]);
    const currHit = MODERN_CURRENCY_RE.exec(raw);
    if (currHit) violations.push(spec.id + ' 命中未密封的跨场域货币词: ' + currHit[0]);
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
    const nsRefRe = /\b(?:NS|OKH_SM)\.(locator|store|inject|schema|crystal|memory|economy|diary|eventCatalog|sceneFollow|events|story|calibrate|resume|parse|flow|rules|lore|guard|env|adapter)\b/g;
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
