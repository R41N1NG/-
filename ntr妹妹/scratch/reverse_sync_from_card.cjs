'use strict';
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const CARD_PATH = path.join(ROOT, 'dist', '奥克赫斯.json');
const APP_DIR = path.join(ROOT, '奥森德', 'src', 'app');

const card = JSON.parse(fs.readFileSync(CARD_PATH, 'utf8'));
const d = card.data || card;
const runtime = d.extensions.tavern_helper.scripts[0].content;
const chunks = runtime.split(/(?=\/\*\*\s*\n\s*\* @module\s+)/).slice(1);
const getMod = name => {
  const c = chunks.find(x => new RegExp(`@module\\s+${name}\\b`).test(x));
  if (!c) throw new Error('Missing module in card: ' + name);
  return c.replace(/\n;\n$/, '\n').replace(/\r?\n/g, '\n');
};

// 1. Direct copy for pure app modules + new okh_app_opening
for (const name of [
  'okh_app_skills', 'okh_app_echoes', 'okh_app_data', 'okh_app_adventure',
  'okh_app_world', 'okh_app_parse', 'okh_app_hook', 'okh_app_opening'
]) {
  let code = getMod(name);
  if (!code.endsWith('\n')) code += '\n';
  fs.writeFileSync(path.join(APP_DIR, name + '.js'), code, 'utf8');
  console.log('Synced', name + '.js', code.length);
}

// 2. okh_app_hud.js (restore DOSSIERS placeholder)
{
  let hud = getMod('okh_app_hud');
  const start = hud.indexOf('const DOSSIERS = ');
  const end = hud.indexOf('\n  // 酒馆助手脚本可能运行在同源', start);
  if (start < 0 || end < 0) throw new Error('Missing DOSSIERS bounds in okh_app_hud');
  hud = hud.slice(0, start) + 'const DOSSIERS = /* __OKH_DOSSIER_PANELS__ */ {}' + hud.slice(end);
  if (!hud.endsWith('\n')) hud += '\n';
  fs.writeFileSync(path.join(APP_DIR, 'okh_app_hud.js'), hud, 'utf8');
  console.log('Synced okh_app_hud.js', hud.length);
}

// 3. okh_bubble_side.js + 对白头像/目录.json & 资源.json (extract 神秘人 3 faces)
{
  let bub = getMod('okh_bubble_side');
  const marker = 'const EXPRESSION_AVATARS = ';
  const start = bub.indexOf(marker);
  const end = bub.indexOf(';\n', start);
  if (start < 0 || end < 0) throw new Error('Missing EXPRESSION_AVATARS in okh_bubble_side');
  const avatars = JSON.parse(bub.slice(start + marker.length, end));
  bub = bub.slice(0, start + marker.length) + '/* __OKH_BUBBLE_AVATARS__ */ {}' + bub.slice(end);
  if (!bub.endsWith('\n')) bub += '\n';
  fs.writeFileSync(path.join(APP_DIR, 'okh_bubble_side.js'), bub, 'utf8');
  console.log('Synced okh_bubble_side.js', bub.length);

  if (avatars['神秘人']) {
    const catPath = path.join(ROOT, '奥森德', '对白头像', '目录.json');
    const resPath = path.join(ROOT, '奥森德', '对白头像', '资源.json');
    const cat = JSON.parse(fs.readFileSync(catPath, 'utf8'));
    const res = JSON.parse(fs.readFileSync(resPath, 'utf8'));
    cat['神秘人'] = {
      npc: 'mystery_person',
      faces: ['neutral', 'smile', 'surprise'],
      promptLine: '神秘人仅使用以下表情：neutral（平淡）、smile（轻笑）、surprise（惊讶）。'
    };
    res['神秘人'] = { normal: {} };
    for (const [f, src] of Object.entries(avatars['神秘人'].forms.normal)) {
      res['神秘人'].normal[f] = src.replace(/^data:image\/webp;base64,/, '');
    }
    fs.writeFileSync(catPath, JSON.stringify(cat, null, 2) + '\n', 'utf8');
    fs.writeFileSync(resPath, JSON.stringify(res, null, 2) + '\n', 'utf8');
    console.log('Synced 神秘人 into 对白头像/目录.json & 资源.json');
  }
}

// 4. Sync card-fields.json
{
  const cfPath = path.join(ROOT, '奥森德', 'scripts', 'inputs', 'card-fields.json');
  const cf = JSON.parse(fs.readFileSync(cfPath, 'utf8'));
  cf.fields.personality = d.personality;
  cf.fields.scenario = d.scenario;
  cf.fields.system_prompt = d.system_prompt;
  cf.fields.post_history_instructions = d.post_history_instructions;
  fs.writeFileSync(cfPath, JSON.stringify(cf, null, 2) + '\n', 'utf8');
  console.log('Synced card-fields.json');
}
