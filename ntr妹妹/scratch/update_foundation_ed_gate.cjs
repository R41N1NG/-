'use strict';
const fs = require('node:fs');
const p = 'E:/角色卡制作/ntr妹妹/奥森德/scripts/test_foundation.cjs';
let s = fs.readFileSync(p, 'utf8');
s = s.replace(/<prologue_step flag="arrived_oakhaven"/g, (m, offset) => {
  const ctx = s.slice(Math.max(0, offset - 60), offset);
  if (ctx.includes('ed_joined')) return m;
  return '<prologue_step flag="ed_joined"/>' + m;
});
const anchor = `    await sbPro.OKH_APP.step(60, {\n      text: '<status_bar><time elapsed="60"/><prologue_step flag="ed_joined"/><prologue_step flag="arrived_oakhaven"/><move to="inn"/></status_bar>'\n    });`;
const negCheck = `    const pfNoEd = sbPro.OKH_APP_PARSE.buildFront('<status_bar><prologue_step flag="arrived_oakhaven"/><move to="inn"/></status_bar>', pw.timeMin + 30, pw, { config: pCfg, locations: sbPro.OKH_APP_CONFIG.LOCATIONS, canMove: sbPro.OKH_APP_CONFIG.canMove });\n    assert.strictEqual(pfNoEd.playerLocation, undefined, 'Cannot arrive in Oakhaven before rescuing Ed');\n`;
if (s.includes(anchor)) s = s.replace(anchor, negCheck + anchor);
fs.writeFileSync(p, s, 'utf8');
console.log('Updated test_foundation.cjs');
