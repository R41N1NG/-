'use strict';
const fs = require('node:fs');
const data = fs.readFileSync('E:/角色卡制作/ntr妹妹/奥森德/src/app/okh_app_data.js', 'utf8');
for (const id of ['gulan_rescue_player_rush_camp', 'isna_stage_3', 'nise_stage_1', 'nise_stage_2', 'nise_stage_3', 'nise_first_taste', 'aurora_stage_2', 'aurora_stage_3']) {
  const idx = data.indexOf(`id: '${id}'`);
  console.log('===', id, '===');
  if (idx >= 0) console.log(data.slice(idx, idx + 450).replace(/\n/g, ' '));
  else console.log('NOT FOUND');
}
