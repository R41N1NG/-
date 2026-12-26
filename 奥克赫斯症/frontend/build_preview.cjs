/**
 * @module      build_preview
 * @updated     2026-12-25 12:04
 * @status      active
 * @reason      将第 2 楼霜叶谷室外雪地样例同步为妮丝冬装，使离线预览可直观验证室外冬装与旅店大堂室内白裙常服的自动切装
 * @deps        dist-tmp/v03_ui/霜叶谷的初雪_融合界面测试卡.json, okh_state_script.js, okh_ui_script.js
 * @provides    { buildPreview }
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'dist-tmp', 'v03_ui');
const CARD_JSON = path.join(OUT, '霜叶谷的初雪_融合界面测试卡.json');
const SCRIPT = path.join(OUT, 'okh_ui_script.js');
const STATE_SCRIPT = path.join(OUT, 'okh_state_script.js');

const SAMPLE_FLOORS = [
  { isUser: true, text: '{{user}}往妮丝那边靠了半步，笑着问她学会回信怎么说。' },
  {
    isUser: false,
    text: [
      '🕰 起：霜月十二日 09:42 ｜ 霜叶谷·谷底松林空地 → 止：霜月十二日 10:18 ｜ 霜叶谷·谷底松林空地 <!--wave-clock:1|1|北境群山·霜叶谷|常态|常规-->',
      '<wave_weather>\n当前天气：小雪转阴，北风清冽\n明天天气：多云转晴\n后天天气：晴间多云\n大后天天气：阴有小雪\n</wave_weather>',
      '冰晶片上的第三点金光亮起，白光一闪，又迅速敛回晶石深处。',
      '妮丝：[惊讶]“拍、拍到了吗？”',
      '她提着裙摆小跑着接住坠落的晶片，顺手用短咏唱稳住导魔纹路。林间小道上有采晶学徒牵着骡马经过，妮丝把晶片举到你面前，语气里满是得意。',
      '妮丝：[得意]“我早就想好名字了——就叫「阿格莉式自主留影术」！离手撑住了倒数，哥哥先亲手点亮看看成片！”',
      '<Memory><!--\n#主线摘要\n[霜月十二日,09:42-10:18]|内容:霜叶谷松林空地，冰晶片顺利完成倒数拍摄并由妮丝稳住封存，妮丝分享「阿格莉式自主留影术」命名并将成片递给瑾岐橘点亮。\n#角色档案\n[瑾岐橘]|年龄：26|性别：男|身份：二阶正规冒险者|当前位置：霜叶谷·谷底松林空地|生理：正常|待办事项：〔1〕霜月十二日 12:00·与妮丝回谷口驿镇石木旅店休整并整理留影实测记录（高）\n[阿格莉·妮丝|妮娅|妮丝]|年龄：20|性别：女|身份：二阶正规法师|当前位置：霜叶谷·谷底松林空地|生理：略感寒冷|着装：白毛领深孔雀蓝长袖绒边冬裙/白绒短披肩/红格厚围巾/棕皮腰带/深棕厚连裤袜/沾着雪沫的白毛边低跟短靴|待办事项：〔1〕霜月十三日 10:00·整理延时留影术实测稿件与补偿附录寄往王都魔法学会（中）\n#物品追踪\n[霜叶谷延时留影晶片]|物品描述：老巴特工坊精制的高纯度冰晶片，已成功封存两人在雪地里的第一张延时留影，中心泛着淡金光斑|物品位置：阿格莉·妮丝手中|持有者：阿格莉·妮丝|状态：已封存成片\n--></Memory>'
    ].join('\n\n')
  },
  { isUser: true, text: '傍晚收工后，{{user}}和妮丝一路下山推开了谷口驿镇石木旅店的大门。' },
  {
    isUser: false,
    text: [
      '🕰 起：霜月十二日 18:30 ｜ 谷口驿镇·石木旅店大堂 → 止：霜月十二日 18:45 ｜ 谷口驿镇·石木旅店大堂',
      '推开石木旅店厚重的木门，一层大堂壁炉里的松柴正噼啪作响，烘烤湿披风与麦酒热汤的暖意扑面而来。靠火的长木桌旁，一条熟悉的毛茸茸尾巴正搭在椅背上。',
      '伊丝娜：[坏笑]“哟，队长，靠火的这把椅子可是我替你抢来的。”',
      '奥罗拉：[带头胡闹]“是吗？刚刚我问你这里有没有人，你说你尾巴要坐。”',
      '伊丝娜：[惊讶]“我已经跟它商量过了！”',
      '妮丝：[吐舌做鬼脸]“那它的晚饭也给哥哥好了。”',
      '古兰：[平静]“先坐下，菜要凉了。”',
      '妮丝：[鼓脸赌气]“知道啦，母亲——”'
    ].join('\n\n')
  },
  { isUser: true, text: '晚饭后，{{user}}端着热茶上到二楼客房看看裙摆修补得怎么样。' },
  {
    isUser: false,
    text: [
      '🕰 起：霜月十二日 21:00 ｜ 石木旅店·二楼客房 → 止：霜月十二日 21:08 ｜ 石木旅店·二楼客房',
      '顺木梯上到旅店二楼客房，门上的横木闩已经稳稳插好，半掩的厚窗帘隔开了外头的风雪。床头小桌的黄铜油灯下，奥罗拉正拈着细金线替妮丝收尾最后两针。',
      '奥罗拉：[温声安抚]“手抬高一点，妮丝。还有最后两针，口袋正好装得下你的留影晶片。”',
      '妮丝：[害羞]“明明我走的时候，还特地绕开了那根树枝嘛。”'
    ].join('\n\n')
  }
];

function _parseRegex(src) {
  const idx = src.lastIndexOf('/');
  return new RegExp(src.slice(1, idx), src.slice(idx + 1));
}

function _formatLikeTavern(text, regexes, userName, isUser) {
  let str = text.replace(/\{\{user\}\}/g, userName)
    .replace(/<Memory>[\s\S]*?<\/Memory>/gi, '')
    .replace(/<wave_weather>[\s\S]*?<\/wave_weather>/gi, '')
    .trim();
  if (!isUser) {
    for (const rule of regexes) str = str.replace(_parseRegex(rule.findRegex), rule.replaceString);
  }
  str = str.replace(/“[^”\n]*”/g, function (m) { return '<q>' + m + '</q>'; });
  str = str.split(/\n{2,}/).map(function (para) {
    return '<p>' + para.replace(/\n/g, '<br>') + '</p>';
  }).join('');
  return str.replace(/class="([^"]+)"/g, function (_, cls) {
    return 'class="' + cls.split(/\s+/).map(function (x) { return 'custom-' + x; }).join(' ') + '"';
  });
}

function _mesHtml(isUser, name, html, idx) {
  return '<div class="mes" is_user="' + isUser + '" mesid="' + idx + '">' +
    '<div class="mesAvatarWrapper"><div class="avatar"></div><div class="mesIDDisplay">#' + idx + '</div></div>' +
    '<div class="mes_block"><div class="ch_name"><span class="name_text">' + name + '</span>' +
    '<small class="timestamp">December 24, 2026 12:10 PM</small></div>' +
    '<div class="mes_text">' + html + '</div></div></div>';
}

const TAVERN_CSS = `
:root{--fontScale:1;--mainFontSize:calc(var(--fontScale)*15px);--topBarBlockPadding:10px;--topBarIconSize:calc(var(--mainFontSize)*2);
--topBarBlockSize:calc(var(--topBarIconSize) + var(--topBarBlockPadding));--bottomFormBlockSize:calc(var(--mainFontSize)*2.5);--sheldWidth:50vw;
--SmartThemeBodyColor:rgb(220,220,210);--SmartThemeQuoteColor:rgb(225,138,36);--SmartThemeChatTintColor:rgba(23,23,23,.85);
--SmartThemeBlurTintColor:rgba(23,23,23,1);--SmartThemeBorderColor:rgba(0,0,0,.5);--mainFontFamily:"Noto Sans","Microsoft YaHei",sans-serif}
*{box-sizing:border-box}
body{margin:0;height:100dvh;overflow:hidden;font-family:var(--mainFontFamily);font-size:var(--mainFontSize);color:var(--SmartThemeBodyColor);
background:#2a221d linear-gradient(135deg,#3b2c22,#1b1512)}
#top-bar{position:absolute;left:0;right:0;margin:0 auto;width:var(--sheldWidth);height:var(--topBarBlockSize);background:rgba(23,23,23,.92);z-index:3005;box-shadow:0 2px 20px rgba(0,0,0,.7)}
#top-settings-holder{position:relative;margin:0 auto;width:var(--sheldWidth);display:flex;justify-content:space-around;align-items:center;height:var(--topBarBlockSize);z-index:3005;color:#9aa6b8;font-size:18px}
#sheld{position:absolute;left:0;right:0;margin:0 auto;top:var(--topBarBlockSize);width:var(--sheldWidth);display:flex;flex-direction:column;
height:calc(100dvh - var(--topBarBlockSize) - 1px);max-height:calc(100dvh - var(--topBarBlockSize) - 1px);z-index:30}
#chat{flex-grow:1;overflow-y:scroll;display:flex;flex-direction:column;background:var(--SmartThemeChatTintColor)}
.mes{display:flex;align-items:flex-start;padding:10px 10px 0 10px;width:100%;position:relative}
.mesAvatarWrapper{display:flex;flex-direction:column;align-items:center;padding-right:10px}
.avatar{width:50px;height:50px;border-radius:50%;background:#555}
.mesIDDisplay{font-size:.8em;opacity:.6}
.mes_block{flex:1;min-width:0}
.ch_name{display:flex;gap:8px;align-items:baseline}.name_text{font-weight:bold}.timestamp{font-size:.8em;opacity:.6}
.mes_text{padding:5px 0}.mes_text p{margin:0 0 1em}
q{color:var(--SmartThemeQuoteColor)}q::before,q::after{content:''}
#form_sheld{width:100%;margin-top:1px}
#send_form{display:flex;align-items:center;border:1px solid var(--SmartThemeBorderColor);border-radius:0 0 10px 10px;background:var(--SmartThemeBlurTintColor);min-height:var(--bottomFormBlockSize);padding:4px 10px}
#send_textarea{flex:1;background:transparent;border:0;color:inherit;font:inherit;resize:none;outline:none;min-height:1.6em}
@media screen and (max-width:1000px){#sheld,#top-bar{width:100dvw!important}}
`;

function buildPreview() {
  const card = JSON.parse(fs.readFileSync(CARD_JSON, 'utf8'));
  const script = fs.readFileSync(SCRIPT, 'utf8');
  const stateScript = fs.existsSync(STATE_SCRIPT) ? fs.readFileSync(STATE_SCRIPT, 'utf8') : '';
  const regexes = card.data.extensions.regex_scripts.filter(function (r) { return !r.disabled && r.markdownOnly !== false; });
  const userName = '瑾岐橘';

  const rawChat = [
    { name: card.data.name, is_user: false, is_system: false, mes: card.data.first_mes }
  ];
  const renderedFloors = [
    _mesHtml(false, card.data.name, _formatLikeTavern(card.data.first_mes, regexes, userName, false), 0)
  ];
  SAMPLE_FLOORS.forEach(function (item, idx) {
    const speaker = item.isUser ? userName : card.data.name;
    rawChat.push({
      name: speaker,
      is_user: Boolean(item.isUser),
      is_system: false,
      mes: item.text.replace(/\{\{user\}\}/g, userName)
    });
    renderedFloors.push(_mesHtml(item.isUser, speaker, _formatLikeTavern(item.text, regexes, userName, item.isUser), idx + 1));
  });

  const fakeChar = {
    name: card.data.name,
    avatar: '霜叶谷的初雪.png',
    tags: card.tags || [],
    data: {
      tags: (card.data && card.data.tags) || [],
      extensions: {
        regex_scripts: card.data.extensions.regex_scripts,
        tavern_helper: {
          scripts: card.data.extensions.tavern_helper.scripts.map(function (s) {
            return { id: s.id, name: s.name, enabled: s.enabled };
          })
        },
        okh_state: card.data.extensions.okh_state,
        okh_ui: card.data.extensions.okh_ui
      }
    }
  };
  const html = '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">\n' +
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n' +
    '<title>融合剧场界面预览 · ' + card.data.character_version + '</title><style>' + TAVERN_CSS + '</style></head><body>\n' +
    '<div id="top-bar"></div><div id="top-settings-holder"><span>☰</span><span>⚙</span><span>🔌</span><span>📖</span><span>👤</span><span>🖼</span><button id="option_select_chat" type="button" hidden>历史存档</button></div>\n' +
    '<div id="sheld"><div id="chat">' + renderedFloors.join('\n') + '</div>' +
    '<div id="form_sheld"><div id="send_form"><textarea id="send_textarea" placeholder="输入想发送的消息"></textarea></div></div></div>\n' +
    '<script>\n' +
    'window.__ST_EXT_PROMPTS__ = {};\n' +
    'window.__ST_HISTORY_OPENED__ = 0;\n' +
    'document.getElementById("option_select_chat").addEventListener("click", function () { window.__ST_HISTORY_OPENED__++; });\n' +
    'window.__ST_BUS__ = (function () {\n' +
    '  var map = {};\n' +
    '  return {\n' +
    '    on: function (k, fn) { (map[k] = map[k] || []).push(fn); },\n' +
    '    removeListener: function (k, fn) { if (map[k]) map[k] = map[k].filter(function (f) { return f !== fn; }); },\n' +
    '    emit: function (k) { (map[k] || []).slice().forEach(function (fn) { fn(); }); },\n' +
    '    count: function () { return Object.keys(map).reduce(function (s, k) { return s + (map[k] ? map[k].length : 0); }, 0); }\n' +
    '  };\n' +
    '})();\n' +
    'window.__ST_CTX__ = {\n' +
    '  characterId: 0, groupId: null, name1: "瑾岐橘", name2: ' + JSON.stringify(card.data.name) + ', chatId: "preview_chat_1",\n' +
    '  chat: ' + JSON.stringify(rawChat).replace(/<\//g, '<\\/') + ',\n' +
    '  chatMetadata: {},\n' +
    '  saveMetadataDebounced: function () { window.__ST_META_SAVES__ = (window.__ST_META_SAVES__ || 0) + 1; },\n' +
    '  extensionPrompts: window.__ST_EXT_PROMPTS__,\n' +
    '  setExtensionPrompt: function (key, value, position, depth, scan, role) {\n' +
    '    if (position === -1 && !value) { delete window.__ST_EXT_PROMPTS__[key]; return; }\n' +
    '    window.__ST_EXT_PROMPTS__[key] = { value: value, position: position, depth: depth, scan: scan, role: role };\n' +
    '  },\n' +
    '  characters: [' + JSON.stringify(fakeChar).replace(/<\//g, '<\\/') + '],\n' +
    '  eventSource: window.__ST_BUS__,\n' +
    '  eventTypes: { CHAT_CHANGED: "chat_id_changed", MESSAGE_SENT: "message_sent", GENERATION_STARTED: "generation_started", CHAT_COMPLETION_PROMPT_READY: "chat_completion_prompt_ready", GENERATE_AFTER_COMBINE_PROMPTS: "generate_after_combine_prompts", GENERATION_STOPPED: "generation_stopped", GENERATION_ENDED: "generation_ended", MESSAGE_RECEIVED: "message_received", MESSAGE_SWIPED: "message_swiped", MESSAGE_EDITED: "message_edited", MESSAGE_DELETED: "message_deleted" }\n' +
    '};\n' +
    'window.SillyTavern = { getContext: function () { return window.__ST_CTX__; } };\n' +
    // 对齐酒馆助手 JS-Slash-Runner src/panel/script/iframe.ts 的真实注入方式：不做外部 </script 替身转义，直接裸放入 <script type="module"> 检验无截断
    '</script>\n' +
    (stateScript ? '<script type="module">\n' + stateScript + '\n</script>\n' : '') +
    '<script type="module">\n' + script + '\n</script>\n' +
    '<script>var c=document.getElementById("chat");if(c)c.scrollTop=0;</script>\n' +
    '</body></html>';

  const file = path.join(OUT, 'preview.html');
  fs.writeFileSync(file, html, 'utf8');
  return { file: file, bytes: Buffer.byteLength(html, 'utf8') };
}

if (require.main === module) {
  const result = buildPreview();
  if (process.argv.includes('--bond')) {
    const controls = fs.readFileSync(path.join(__dirname, 'bond_preview.html'), 'utf8');
    const source = fs.readFileSync(result.file, 'utf8');
    const trial = source.replace('</body></html>', () => controls + '</body></html>');
    result.file = path.join(OUT, 'preview_bond.html');
    fs.writeFileSync(result.file, trial);
    result.bytes = Buffer.byteLength(trial);
  }
  console.log(JSON.stringify(result));
}

module.exports = { buildPreview: buildPreview };
