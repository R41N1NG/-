'use strict';
const fs = require('node:fs');
const p = 'E:/角色卡制作/ntr妹妹/奥森德/src/app/okh_app_echoes.js';
let s = fs.readFileSync(p, 'utf8');
const pairs = [
  ['echo_gulan_final_fall', 'cg_gulan_final_fall'],
  ['echo_gulan_final_fall_virgin', 'cg_gulan_final_fall_virgin'],
  ['echo_gulan_arena_fall', 'cg_gulan_arena_fall'],
  ['echo_gulan_arena_fallen', 'cg_gulan_arena_fallen'],
  ['echo_isna_camp_torture', 'cg_isna_camp_torture'],
  ['echo_isna_mud_spy', 'cg_isna_mud_spy'],
  ['echo_isna_fallen_pet', 'cg_isna_fallen_pet'],
  ['echo_nise_casino_dealer', 'cg_nise_casino_dealer'],
  ['echo_nise_casino_secretary', 'cg_nise_casino_secretary'],
  ['echo_nise_casino_contract', 'cg_nise_casino_contract'],
  ['echo_aurora_manor_hush', 'cg_aurora_manor_hush'],
  ['echo_aurora_night_service', 'cg_aurora_night_service'],
  ['echo_aurora_baron_mistress', 'cg_aurora_baron_mistress']
];
for (const [eid, cid] of pairs) {
  const idx = s.indexOf(`'${eid}'`);
  const cgIdx = s.indexOf('cgId: null', idx);
  if (idx < 0 || cgIdx < 0 || cgIdx - idx > 400) throw new Error('Failed for ' + eid);
  s = s.slice(0, cgIdx) + `cgId: '${cid}'` + s.slice(cgIdx + 'cgId: null'.length);
}
fs.writeFileSync(p, s, 'utf8');
console.log('Updated 13 cgIds in okh_app_echoes.js');
