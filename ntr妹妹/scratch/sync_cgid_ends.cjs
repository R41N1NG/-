'use strict';
const fs = require('node:fs');
const p = 'E:/角色卡制作/ntr妹妹/奥森德/src/app/okh_app_echoes.js';
let s = fs.readFileSync(p, 'utf8');
const pairs = [
  ['echo_gulan_ed_hypnosis', 'cg_gulan_hypnosis_1', 'cg_gulan_hypnosis_1_v2'],
  ['echo_gulan_final_fall_virgin', 'cg_gulan_final_fall_virgin', 'cg_gulan_final_fall_virgin_v2'],
  ['echo_gulan_arena_fall', 'cg_gulan_arena_fall', 'cg_gulan_arena_fall_v2'],
  ['echo_gulan_arena_fallen', 'cg_gulan_arena_fallen', 'cg_gulan_arena_fallen_v2'],
  ['echo_isna_camp_torture', 'cg_isna_camp_torture', 'cg_isna_camp_torture_v2'],
  ['echo_isna_mud_spy', 'cg_isna_mud_spy', 'cg_isna_mud_spy_v2'],
  ['echo_aurora_manor_hush', 'cg_aurora_manor_hush', 'cg_aurora_manor_hush_v2'],
  ['echo_aurora_baron_mistress', 'cg_aurora_baron_mistress', 'cg_aurora_baron_mistress_v2']
];
for (const [eid, cid, cidEnd] of pairs) {
  const target = `cgId: '${cid}'`;
  const idx = s.indexOf(`'${eid}'`);
  const cgIdx = s.indexOf(target, idx);
  if (idx < 0 || cgIdx < 0 || cgIdx - idx > 400) throw new Error('Failed for ' + eid);
  if (!s.slice(cgIdx, cgIdx + 80).includes('cgIdEnd:')) {
    s = s.slice(0, cgIdx + target.length) + `,\n      cgIdEnd: '${cidEnd}'` + s.slice(cgIdx + target.length);
  }
}
fs.writeFileSync(p, s, 'utf8');
console.log('Added cgIdEnd to 8 echoes in okh_app_echoes.js');
