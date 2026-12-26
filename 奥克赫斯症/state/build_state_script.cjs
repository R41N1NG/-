/**
 * @module      build_state_script
 * @updated     2026-12-25 21:00
 * @status      active
 * @reason      1.1.0 纳入第 20 模块 sm_flow（游玩流转桥接器）并将状态机版本统一升至 1.1.0，控制纯代码总体积 < 520 KiB
 * @deps        check_deps
 * @provides    { STATE_VERSION, STATE_MODULES, compileStateScript }
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { MODULE_SPECS, runStateDepsCheck } = require('./scripts/check_deps.cjs');

const STATE_VERSION = '1.1.0';
const SRC_ROOT = path.join(__dirname, 'src');
const STATE_MODULES = MODULE_SPECS.map(function (s) { return s.relPath; });

/**
 * 先执行静态依赖与复杂度护栏，再按拓扑顺序拼接内嵌状态机脚本
 * @returns {{version:string, script:string, bytes:number, modules:Array<string>}}
 */
function compileStateScript() {
  runStateDepsCheck();
  const parts = [
    '/* 《霜叶谷的初雪》后台状态与版本锚定 ' + STATE_VERSION + ' · 由 state/build_state_script.cjs 构建 */',
    '(function () {',
    "'use strict';",
    'const localRoot = {};'
  ];
  for (let i = 0; i < MODULE_SPECS.length; i++) {
    const spec = MODULE_SPECS[i];
    const code = fs.readFileSync(path.join(SRC_ROOT, spec.relPath), 'utf8')
      .trim()
      .replace(/\}\)\(typeof globalThis !== 'undefined' \? globalThis : this\);$/, '})(localRoot);');
    parts.push('\n/* === ' + spec.id + ' (' + spec.dutyPhrase + ') === */\n' + code);
  }
  parts.push('\nlocalRoot.OKH_SM.adapter.mountLive();', '})();');
  const script = parts.join('\n');
  return {
    version: STATE_VERSION,
    script: script,
    bytes: Buffer.byteLength(script, 'utf8'),
    modules: MODULE_SPECS.map(function (s) { return s.id; })
  };
}

if (require.main === module) {
  const out = compileStateScript();
  console.log('State script compiled:', JSON.stringify({ version: out.version, bytes: out.bytes, modules: out.modules }));
}

module.exports = {
  STATE_VERSION: STATE_VERSION,
  STATE_MODULES: STATE_MODULES,
  compileStateScript: compileStateScript
};
