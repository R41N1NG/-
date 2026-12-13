/**
 * @module      check_deps
 * @updated     2026-12-12 10:15
 * @status      active
 * @reason      登记已实现的1个core与6个app后台模块单向依赖白名单，并加装core层零业务角色/地名硬编码静态守卫
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const ARCH_DOC = path.join(ROOT, '状态机_架构说明.md');

// 严格单向依赖白名单（对齐《状态机_架构说明.md》v2.0 第一节）
const CORE_ALLOWED = {
  hosp_core_store: []
};
const APP_ALLOWED = {
  hosp_app_data: [],
  hosp_app_parse: ['HOSP_APP_DATA'],
  hosp_app_rules: ['HOSP_APP_DATA'],
  hosp_app_worldbook: ['HOSP_APP_DATA'],
  hosp_app_ledger: ['HOSP_APP_DATA'],
  hosp_app_adapter: [
    'HOSP_CORE_STORE',
    'HOSP_APP_DATA',
    'HOSP_APP_PARSE',
    'HOSP_APP_RULES',
    'HOSP_APP_WORLDBOOK',
    'HOSP_APP_LEDGER'
  ],
  hosp_app_hud: ['HOSP_APP_DATA', 'HOSP_APP_ADAPTER']
};
const OWN_EXPORT = {
  hosp_core_store: 'HOSP_CORE_STORE',
  hosp_app_data: 'HOSP_APP_DATA',
  hosp_app_parse: 'HOSP_APP_PARSE',
  hosp_app_rules: 'HOSP_APP_RULES',
  hosp_app_worldbook: 'HOSP_APP_WORLDBOOK',
  hosp_app_ledger: 'HOSP_APP_LEDGER',
  hosp_app_adapter: 'HOSP_APP_ADAPTER',
  hosp_app_hud: 'HOSP_APP_HUD'
};
const CORE_FORBIDDEN_DOMAIN_WORDS = ['妮丝', '古兰', '奥萝拉', '伊丝娜', '灰鹿旅店', '圣白桦', '七号病房', '修道院'];

// BANNED_LIST_DEF: 13 项一票否决极端词与霸总支配词
const BANNED_WORDS = ['极其', '极度', '彻底', '臣服', '献祭', '近乎于', '近乎', '绝对', '尽数', '不可或缺', '顺从', '终极', '神坛']; // BANNED_LIST_DEF

// LEAK_LIST_DEF: 旧工程角色专名与修仙玄幻串味黑名单
const GENRE_LEAK_WORDS = ['赵无忧', '孤月', '叶红缨', '修真流派', '修道百艺', '丹田', '元婴', '金丹', '筑基', '渡劫', '坊市初识']; // LEAK_LIST_DEF

// 允许列举禁用词或串味反例的规范定义行特征
const RULE_DEF_EXEMPT_RE = /(重点禁用清单|禁用清单|全面封杀清单|BANNED_LIST_DEF|LEAK_LIST_DEF|禁异质修仙串味|严禁混入修仙)/;

const errors = [];
const warnings = [];
const archDoc = fs.existsSync(ARCH_DOC) ? fs.readFileSync(ARCH_DOC, 'utf8') : '';

function scanLayer(subDir, allowedMap, isCore) {
  const dir = path.join(SRC, subDir);
  if (!fs.existsSync(dir)) {
    if (Object.keys(allowedMap).length > 0) {
      errors.push(`已登记 ${subDir} 模块白名单，但目录不存在：${dir}`);
    }
    return;
  }

  const files = fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort();

  for (const name of Object.keys(allowedMap)) {
    if (!files.includes(name + '.js')) {
      errors.push(`缺少白名单预期模块：src/${subDir}/${name}.js`);
    }
  }

  for (const file of files) {
    const mod = file.replace(/\.js$/, '');
    const full = path.join(dir, file);
    const content = fs.readFileSync(full, 'utf8');
    const lineCount = content.split(/\r?\n/).length;

    for (const tag of ['@module', '@updated', '@status', '@reason']) {
      if (!content.includes(tag)) {
        errors.push(`src/${subDir}/${file} 缺少必填头注释字段 ${tag}`);
      }
    }

    if (!Object.hasOwn(allowedMap, mod)) {
      errors.push(`未在 check-deps.js 依赖白名单登记的模块：src/${subDir}/${file}`);
      continue;
    }

    if (isCore && /\bHOSP_APP(?:_\w+)?\b/.test(content)) {
      errors.push(`core 层越权引用 app 层标识：src/${subDir}/${file}`);
    }
    if (isCore) {
      for (const dw of CORE_FORBIDDEN_DOMAIN_WORDS) {
        if (content.includes(dw)) {
          errors.push(`core 层出现业务角色/地点硬编码「${dw}」：src/${subDir}/${file}`);
        }
      }
    }

    const refs = new Set();
    for (const m of content.matchAll(/(?:root|registry)\.(HOSP_(?:CORE|APP)(?:_\w+)?)\b/g)) {
      const sym = m[1];
      if (sym === OWN_EXPORT[mod]) continue;
      refs.add(sym);
    }

    const allowed = new Set(allowedMap[mod]);
    for (const ref of refs) {
      if (!allowed.has(ref)) {
        errors.push(`src/${subDir}/${file} 出现白名单外依赖：${ref}（允许：[${allowedMap[mod].join(', ')}]）`);
      }
    }

    // 600 = 规范01 第六节单文件行数复核阈值，超出须在架构说明备案
    if (lineCount > 600) {
      const documented = archDoc.includes(mod) && (archDoc.includes('600') || archDoc.includes('复核'));
      if (!documented) {
        errors.push(`src/${subDir}/${file} 共 ${lineCount} 行 (>600)，但 状态机_架构说明.md 未写明复核依据`);
      } else {
        warnings.push(`src/${subDir}/${file} 共 ${lineCount} 行 (>600)，已在架构说明备案豁免`);
      }
    }
  }
}

function walkTextFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules' || entry.name === '_archive' || entry.name === 'dist') {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkTextFiles(full, out);
    } else if (/\.(md|js|cjs|json)$/i.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function scanTextHygiene() {
  const files = walkTextFiles(ROOT);
  for (const full of files) {
    const rel = path.relative(ROOT, full).replace(/\\/g, '/');
    const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (RULE_DEF_EXEMPT_RE.test(line)) continue;

      for (const word of BANNED_WORDS) {
        if (line.includes(word)) {
          errors.push(`[禁用词命中] ${rel}:${i + 1} 出现禁用词「${word}」 -> ${line.trim()}`);
        }
      }
      for (const leak of GENRE_LEAK_WORDS) {
        if (line.includes(leak)) {
          errors.push(`[旧工程/修仙串味残留] ${rel}:${i + 1} 出现「${leak}」 -> ${line.trim()}`);
        }
      }
    }
  }
  return files.length;
}

scanLayer('core', CORE_ALLOWED, true);
scanLayer('app', APP_ALLOWED, false);
const scannedFiles = scanTextHygiene();

for (const w of warnings) console.log('WARN:', w);
if (errors.length) {
  for (const e of errors) console.error('ERROR:', e);
  process.exit(1);
}

console.log(
  `PASS: ${Object.keys(CORE_ALLOWED).length} core + ${Object.keys(APP_ALLOWED).length} app modules, ` +
  `${scannedFiles} workspace text files verified (0 banned words, 0 legacy leaks).`
);
