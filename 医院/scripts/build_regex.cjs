/**
 * @module      build_regex
 * @updated     2026-12-12 10:20
 * @status      active
 * @reason      生成《医院》4条标准SillyTavern/TT酒馆正则脚本（RX0远期状态栏裁剪、RX1隐藏后台快照、RX2双形态内嵌卡片、RX3三合一负向前瞻防误伤对白气泡）
 * @provides    { buildRegexScripts, compileRegexScript, applyRegexScript }
 */
'use strict';

/**
 * 构造符合 SillyTavern Spec V2 extensions.regex_scripts 规格的四条正则管道
 * 严守规范02 §4.1：展示层(markdownOnly)与提示层(promptOnly)严格分离，气泡正则O(1)三合一负向前瞻禁无界反向后行
 */
function buildRegexScripts() {
  // RX 3 三合一负向前瞻排除清单（代词泛称 + 叙述动词后缀 + 思维链/物件/状态块小标题）
  const pronounBlock = '(?:他|她|它|我|你|您|他们|她们|我们|你们|有人|众人|旁白|对方|少女|女人|男人|声音|心声|独白)';
  const verbSuffixBlock = '[^\\r\\n：:「“"]{0,12}(?:说|道|问|答|喊|叫|喝|笑|叹|骂|吼|斥|劝|喃|想|写着|写道|说着|笑着)';
  const headingBlock = '[^\\r\\n：:「“"]{0,10}(?:构思|计划|目标|大纲|草案|摘要|提示|注意|气象|日律|早餐|热菜|告示|木牌|招牌|纸条|信上|信中|账本|借据|时间|地点|怀表|互动|进度|给药|档案|想法|穿着)';

  const bubbleFindRegex = '/^(?!'
    + pronounBlock + '[：:]|'
    + verbSuffixBlock + '[：:]|'
    + headingBlock + '[：:]'
    + ')([\\u4e00-\\u9fa5A-Za-z·]{1,8})[：:]\\s*(?:\\[([a-zA-Z0-9_-]{1,20})\\])?\\s*([「“][^\\r\\n」”]+[」”])/gm';

  return [
    {
      id: 'hosp_rx0_prune_old_status',
      scriptName: '[医院]裁剪远期旧状态栏',
      findRegex: '/<hospStatus>[\\s\\S]*?<\\/hospStatus>/g',
      replaceString: '',
      trimStrings: [],
      placement: [2],
      disabled: false,
      markdownOnly: false,
      promptOnly: true,
      runOnEdit: false,
      substituteRegex: 0,
      // 6 = 规范02 第1.3条规定：对外发送提示词时裁掉6楼前旧状态栏，分毫不改本地存档
      minDepth: 6,
      maxDepth: null
    },
    {
      id: 'hosp_rx1_hide_snapshot_prompt',
      scriptName: '[医院]隐藏后台真值注释',
      findRegex: '/\\s*<!--HOSP:\\{[^\\r\\n]*?\\}-->/g',
      replaceString: '',
      trimStrings: [],
      placement: [2],
      disabled: false,
      markdownOnly: false,
      promptOnly: true,
      runOnEdit: false,
      substituteRegex: 0,
      minDepth: null,
      maxDepth: null
    },
    {
      id: 'hosp_rx2_inline_status_card',
      scriptName: '[医院]双形态内嵌状态卡片',
      findRegex: '/(?:```[a-zA-Z]*\\s*)?<hospStatus>([\\s\\S]*?)<\\/hospStatus>(?:\\s*```)?(?:\\s*<!--HOSP:(\\{[^\\r\\n]*?\\})-->)?/g',
      replaceString: '<div class="hosp-card" data-hosp-snap=\'$2\'><details class="hosp-card-fallback"><summary>状态记录</summary><pre>$1</pre></details></div>',
      trimStrings: [],
      placement: [2],
      disabled: false,
      markdownOnly: true,
      promptOnly: false,
      runOnEdit: true,
      substituteRegex: 0,
      minDepth: null,
      maxDepth: null
    },
    {
      id: 'hosp_rx3_dialogue_bubble',
      scriptName: '[医院]对白气泡美化',
      findRegex: bubbleFindRegex,
      replaceString: '<div class="hosp-bubble" data-speaker="$1" data-expr="$2"><span class="hosp-spk" data-hosp-ava="$1">$1</span><span class="hosp-line">$3</span></div>',
      trimStrings: [],
      placement: [2],
      disabled: false,
      markdownOnly: true,
      promptOnly: false,
      runOnEdit: true,
      substituteRegex: 0,
      minDepth: null,
      maxDepth: null
    }
  ];
}

/**
 * 将 SillyTavern "/pattern/flags" 字符串编译为标准 JS RegExp（供自动化测试直接验证）
 */
function compileRegexScript(script) {
  const m = String(script.findRegex || '').match(/^\/([\s\S]*)\/([gimsuy]*)$/);
  if (!m) throw new Error('非法 findRegex 格式：' + script.id);
  return new RegExp(m[1], m[2]);
}

function applyRegexScript(script, text) {
  const re = compileRegexScript(script);
  return String(text || '').replace(re, script.replaceString);
}

module.exports = {
  buildRegexScripts,
  compileRegexScript,
  applyRegexScript
};
