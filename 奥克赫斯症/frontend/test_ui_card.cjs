/**
 * @module      test_ui_card
 * @updated     2026-12-25 21:05
 * @status      active
 * @reason      同步前端 11 模块头注释清单（新增 okh_ui_extras.js）、520 KiB 纯代码上限与 11 条随卡正则校验
 * @deps        build_ui_card, png_card_codec
 * @provides    { runUiCardTests }
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');

const { OUT, CARD_BASENAME } = require('./build_ui_card.cjs');
const { decodePngCard } = require('../tools/asset_pipeline/png_card_codec.cjs');

const SRC_DIR = path.join(__dirname, 'src');
const JS_MODULES = [
  'okh_ui_shot.js',
  'okh_ui_scene.js',
  'okh_ui_parse.js',
  'okh_ui_assets.js',
  'okh_ui_host.js',
  'okh_ui_diary_runner.js',
  'okh_ui_stage.js',
  'okh_ui_extras.js',
  'okh_ui_watch.js',
  'okh_ui_zero.js',
  'okh_ui_mount.js'
];

// A01.1 冻结测试基线校验和，任何前端构建均严禁触碰
const A011_JSON_SHA256 = '14895157f9151936b69e421e778fa99f032c3cf34f1266faba9007dee56816e4';

function _loadPureSandbox() {
  const sandbox = { OKH: {}, Object: Object, Array: Array, String: String, Number: Number, Boolean: Boolean, RegExp: RegExp, Math: Math, encodeURIComponent: encodeURIComponent };
  vm.createContext(sandbox);
  for (const file of ['okh_ui_shot.js', 'okh_ui_scene.js', 'okh_ui_parse.js', 'okh_ui_assets.js']) {
    vm.runInContext(fs.readFileSync(path.join(SRC_DIR, file), 'utf8'), sandbox, { filename: file });
  }
  return sandbox.OKH;
}

/**
 * 复刻 SillyTavern public/scripts/utils.js 的 regexFromString（显示正则解析器）
 */
function _stRegexFromString(input) {
  const m = input.match(/(\/?)(.+)\1([a-z]*)/i);
  if (m[3] && !/^(?!.*?(.).*?\1)[gmixXsuUAJ]+$/.test(m[3])) return RegExp(input);
  return new RegExp(m[2], m[3]);
}

/**
 * 复刻 SillyTavern public/scripts/world-info.js 的 parseRegexFromString（世界书正则关键词解析器）
 */
function _stParseLoreRegex(input) {
  const match = input.match(/^\/([\w\W]+?)\/([gimsuy]*)$/);
  if (!match) return null;
  let [, pattern, flags] = match;
  if (pattern.match(/(^|[^\\])\//)) return null;
  pattern = pattern.replace('\\/', '/');
  try {
    return new RegExp(pattern, flags);
  } catch (err) {
    return null;
  }
}

function runUiCardTests() {
  // 1. 模块头注释规范校验（规范01 §4.1）
  for (const file of JS_MODULES) {
    const src = fs.readFileSync(path.join(SRC_DIR, file), 'utf8');
    const head = src.slice(0, 520);
    for (const tag of ['@module', '@updated', '@status', '@reason']) {
      assert.ok(head.includes(tag), file + ' 缺少必填头注释字段: ' + tag);
    }
  }
  console.log('1/16 前端 11 模块头注释必填字段核验通过');

  // 2. 脚本体积、语法与 HTML5 模块脚本分词安全检查（严禁任何闭合标签或 HTML 注释逃逸序列）
  const scriptPath = path.join(OUT, 'okh_ui_script.js');
  const scriptCode = fs.readFileSync(scriptPath, 'utf8');
  const scriptBytes = Buffer.byteLength(scriptCode, 'utf8');
  assert.doesNotMatch(scriptCode, /data:(?:image|font)\/[^;]+;base64,/, '助手脚本源码不应静态内联 Base64 位图或字体');
  assert.doesNotMatch(scriptCode, /<\/(?:script|style)|<script|<!--|-->/i, '助手脚本严禁出现 </script、</style、<script、<!-- 或 --> 字面量（防触发 HTML5 脚本分词器提前闭合或双逃逸状态）');
  // 520 KiB = 11 个未压缩前端模块（含 B02/B03、v0.5 双侧演出/图包管理、v0.9 D70 日记执行器与 1.1.0 扩展互动）加样式表的纯代码上限，用于拦截误把位图 Base64 拼回脚本
  assert.ok(scriptBytes < 520 * 1024, '助手脚本体积异常膨胀 (' + scriptBytes + 'B)，疑似混入静态 Base64 资源');
  new vm.Script(scriptCode, { filename: 'okh_ui_script.js' });
  console.log('2/16 助手脚本语法、HTML5 分词零逃逸序列与精简体积核验通过:', scriptBytes, 'bytes (<520KiB)');

  // 3. 卡体 Spec V2 字段完备性、PNG tEXt(chara) 往返解码与 A01.1 基线零污染核验
  const jsonPath = path.join(OUT, CARD_BASENAME + '.json');
  const pngPath = path.join(OUT, CARD_BASENAME + '.png');
  const card = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  const decoded = decodePngCard(fs.readFileSync(pngPath));
  assert.equal(decoded.data.character_version, card.data.character_version);
  assert.equal(decoded.data.character_book.entries.length, 27);
  assert.equal(card.first_mes, card.data.first_mes);
  assert.equal(card.creatorcomment, card.data.creator_notes);
  assert.equal(card.data.extensions.world, card.data.character_book.name, '须绑定 extensions.world 防覆盖更新卡面时世界书断链');
  assert.match(card.data.first_mes, /^妮丝：\[微笑\]“哥哥，往左边一点。/);

  const a01Opening = fs.readFileSync(path.join(__dirname, '..', 'card', 'src', 'opening.txt'), 'utf8');
  assert.doesNotMatch(a01Opening, /^妮丝：/, 'A01.1 冻结基线的 opening.txt 不应被前端前缀改写');
  const a01DistBuf = fs.readFileSync(path.join(__dirname, '..', 'card', 'dist', '霜叶谷的初雪_A01.1.json'));
  assert.equal(crypto.createHash('sha256').update(a01DistBuf).digest('hex'), A011_JSON_SHA256, 'A01.1 产物 SHA-256 须保持原封不动');
  console.log('3/14 Spec V2 世界书关联、PNG 往返解码与 A01.1 基线校验和核验通过');

  // 4. 全卡粉红大象防剧透与 13 项文风禁用词全表扫描（含正则名、脚本源码、素材键名与注释）
  const fullCardText = fs.readFileSync(jsonPath, 'utf8');
  const spoilerRe = /奥克赫斯症|西幻|现代|两界通用|双界|另一世界|医院|病房|管床|守夜|昏迷|衰退|病程|退稿|退了稿|换界|切幕/;
  const bannedWordsRe = /极其|极度|彻底|臣服|献祭|近乎于|近乎|绝对|尽数|不可或缺|顺从|终极|神坛/;
  const spoilerHit = spoilerRe.exec(fullCardText);
  assert.equal(spoilerHit, null, '成品卡命中跨期或破壁剧透词: ' + (spoilerHit && spoilerHit[0]));
  const bannedHit = bannedWordsRe.exec(fullCardText);
  assert.equal(bannedHit, null, '成品卡命中 13 项文风禁用词: ' + (bannedHit && bannedHit[0]));
  console.log('4/14 全卡 JSON（含脚本源码与正则元数据）零剧透词、零禁用词扫描通过');

  // 5. 对照酒馆 world-info.js 核验内嵌世界书 27 条目属性与正则关键词合法性
  const book = card.data.character_book;
  assert.equal(book.token_budget, 10000);
  assert.equal(book.scan_depth, 4);
  assert.equal(book.recursive_scanning, false);
  let validLoreRegexCount = 0;
  for (const entry of book.entries) {
    assert.equal(entry.extensions.position, 4, entry.comment + ' 应采用 at_depth (4) 注入位');
    assert.equal(entry.extensions.exclude_recursion, true);
    assert.equal(entry.extensions.prevent_recursion, true);
    for (const k of entry.keys) {
      if (k.startsWith('/') || k.includes('(?') || k.includes('[^')) {
        const parsed = _stParseLoreRegex(k);
        assert.ok(parsed instanceof RegExp, '世界书正则键无法通过酒馆原生 parseRegexFromString: ' + entry.comment + ' -> ' + k);
        validLoreRegexCount++;
      }
    }
  }
  assert.equal(validLoreRegexCount, 16, '静态世界书全部 16 条正则关键词均应通过酒馆原生 parseRegexFromString 编译');
  assert.doesNotMatch(card.data.description, /`/, '成品卡 description 不应残留 Markdown 反引号包裹');
  const coreConstants = book.entries.filter(e => e.constant);
  assert.ok(coreConstants.length >= 6 && coreConstants.every(e => e.extensions.ignore_budget === true && e.extensions.scan_depth === 4));
  console.log('5/14 内嵌世界书 27 条目规格与酒馆原生 parseRegexFromString 兼容性核验通过');

  // 6. 对白正则对抗集、三合一负向前瞻防误伤与提示层对外历史隔离正则测试（规范02 §1.3 & §4.1）
  const allRegexes = card.data.extensions.regex_scripts;
  const regexes = allRegexes.filter(r => r.markdownOnly);
  const promptRegexes = allRegexes.filter(r => r.promptOnly);
  assert.equal(allRegexes.length, 11);
  assert.equal(regexes.length, 7);
  assert.equal(promptRegexes.length, 4);
  for (const r of regexes) {
    assert.deepEqual(r.placement, [2], '对白与展示正则应仅作用于 AI_OUTPUT([2])，不误改玩家输入楼层');
    assert.equal(r.markdownOnly, true);
    assert.equal(r.promptOnly, false);
  }
  for (const pr of promptRegexes) {
    assert.deepEqual(pr.placement, [2]);
    assert.equal(pr.promptOnly, true);
    assert.equal(pr.markdownOnly, false);
    assert.equal(pr.runOnEdit, false);
  }
  const statusPruneRule = promptRegexes.find(r => r.minDepth === 6);
  const whisperPruneRule = promptRegexes.find(r => r.minDepth === 4);
  const cutawayRule = promptRegexes.find(r => r.scriptName.includes('旁场'));
  const sparksPruneRule = promptRegexes.find(r => r.scriptName.includes('灵感'));
  assert.ok(statusPruneRule && whisperPruneRule && cutawayRule && sparksPruneRule, '应完整配备 4 条提示层对外隔离正则（状态栏/心声/旁场/灵感）');
  assert.equal('正文<status_bar>x</status_bar><UpdateVariable>_.add("silver",-10)</UpdateVariable>'.replace(_stRegexFromString(statusPruneRule.findRegex), ''), '正文');
  const cutawaySample = '前文\x3c!-- cutaway:reader_only --\x3e私下商议\x3c!-- /cutaway --\x3e后文';
  assert.equal(cutawaySample.replace(_stRegexFromString(cutawayRule.findRegex), ''), '前文后文');
  const applyRegexes = function (txt) {
    let res = txt;
    for (const r of regexes) res = res.replace(_stRegexFromString(r.findRegex), r.replaceString);
    return res;
  };
  assert.match(applyRegexes('妮丝：[微笑]“哥哥快看！”'), /class="okh-line" data-okh-dlg="1" data-who="c1" data-emo="微笑"/);
  assert.match(applyRegexes('**阿格莉·妮丝**：（小声）“别出声。”'), /data-who="c1"/);
  assert.match(applyRegexes('**妮丝：[微笑]**“粗体包裹神情也能识别！”'), /data-who="c1" data-emo="微笑"/);
  assert.match(applyRegexes('妮丝：**[认真]**“单独粗体神情也能识别。”'), /data-who="c1" data-emo="认真"/);
  assert.match(applyRegexes('妮丝：*[害羞]*“斜体神情也能识别。”'), /data-who="c1" data-emo="害羞"/);
  assert.match(applyRegexes('> 妮丝：[ 微笑 ]“引用块与括号内留白。”'), /^> <span class="okh-line" data-okh-dlg="1" data-who="c1" data-emo="微笑">/);
  assert.match(applyRegexes('妮丝：[experiment_failed]“长英文表情键！”'), /data-emo="experiment_failed"/);
  assert.match(applyRegexes('古兰：[平静]＂全角引号台词。＂'), /data-who="c4" data-emo="平静"/);
  assert.equal(applyRegexes('正文结尾\n<UpdateVariable>\n_.add("silver", -40);'), '正文结尾\n', '流式未闭合的 UpdateVariable 须在前台显示层完全隐藏');
  const crlfOut = applyRegexes('第一行旁白。\r\n伊丝娜：[坏笑]“CRLF 换行不吞回车。”\r\n下一行。');
  assert.doesNotMatch(crlfOut, /\r<\/span>/, 'CRLF 换行不得把 \\r 吞进 .okh-say 标签内');

  for (const bad of [
    '古兰沉声道：“过来。”',
    '妮丝笑着说：“成功啦！”',
    '奥罗拉轻声问：“还好吗？”',
    '妮丝：年龄20，二阶正规法师',
    '木牌：“今日工坊排满”',
    '旁白：“风雪渐紧。”',
    '他：“走吧。”',
    '妮丝：[恶意"注入]“破坏属性引号应被拒配”'
  ]) {
    assert.doesNotMatch(applyRegexes(bad), /okh-line/, '对白正则误伤或放过非法属性行: ' + bad);
  }
  console.log('6/14 对白正则 9 类格式变体、CRLF 边界与三合一负向前瞻防误伤测试通过');

  // 7. W01 十八项标准神情全覆盖、复合中文神情宽进与 95 张头像姿态映射完备性测试
  const OKH = _loadPureSandbox();
  const assets = OKH.assets.createAssetIndex(card.data.extensions.okh_ui.assets);
  assert.equal(assets.codes.length, 4);
  const W01_EMOTIONS = [
    '平静', '微笑', '开心', '得意', '坏笑', '害羞', '认真', '困惑', '惊讶',
    '不满', '愤怒', '难过', '忍泪', '哭泣', '闭眼', '疲惫', '惊恐', '嫌弃'
  ];
  for (const code of assets.codes) {
    for (const emo of W01_EMOTIONS) {
      const key = assets.emoKey(code, emo);
      assert.ok(key, code + ' 缺少 W01 标准神情别名映射: ' + emo);
      assert.ok(assets.avatar(code, key), code + ' 缺少神情头像资源: ' + key);
      assert.ok(assets.poseOf(code, key), code + ' 缺少神情对应常服姿态: ' + key);
    }
  }
  assert.equal(assets.emoKey('c1', '脸红'), 'embarrassed');
  assert.equal(assets.emoKey('c1', '有些害羞'), 'embarrassed', '复合自然语言神情应按词根宽进归一');
  assert.equal(assets.emoKey('c2', '挑眉坏笑'), 'smirk', '复合自然语言神情应按词根宽进归一');
  assert.equal(assets.emoKey('c1', '赌气'), 'pout');
  assert.equal(assets.poseAction('c1', 'daily'), '双手垂在裙侧，含笑听着');
  assert.ok(assets.pose('c1', 'daily').length > 150000, '立绘应采用 1024×1536 原尺寸编码');
  const dynCss = assets.buildDynamicCss();
  assert.ok(dynCss.includes('--okh-grain:url(') && dynCss.includes('[data-emo-key="embarrassed"]'));
  console.log('7/14 W01 十八神情四角色全覆盖、复合词根宽进与 data-emo-key 头像样式核验通过');

  // 8. D104 单楼与跨楼同场景连续镜头推算测试
  const seqFloorA = [
    { who: 'c1', emo: 'smile' },
    { who: 'c2', emo: 'smirk' },
    { who: 'c3', emo: 'mischief' },
    { who: 'c4', emo: 'neutral' }
  ];
  const shotsA = OKH.shot.computeShots(seqFloorA, assets.poseOf);
  assert.deepEqual(Array.from(shotsA[0].slots), ['c1']);
  assert.deepEqual(Array.from(shotsA[1].slots), ['c1', 'c2']);
  assert.deepEqual(Array.from(shotsA[2].slots), ['c3', 'c2']);
  assert.deepEqual(Array.from(shotsA[3].slots), ['c3', 'c4']);
  // 下一楼仍在同一场景，c3 先接话时须承接上一楼末 seed，保持 [c3, c4] 双人原槽位不退回单人或翻转左右
  const shotsB = OKH.shot.computeShots([{ who: 'c3', emo: 'reassure' }], assets.poseOf, shotsA[shotsA.length - 1]);
  assert.deepEqual(Array.from(shotsB[0].slots), ['c3', 'c4']);
  assert.equal(shotsB[0].active, 'c3');
  assert.equal(shotsB[0].poses.c4, shotsA[3].poses.c4);
  console.log('8/14 D104 单楼与跨楼同场景 seed 连续镜头推算核验通过');

  // 9. D77 场景光影路由器与对抗边界测试（尾随状态段、同楼离场→到场先后顺序、箭头止点时刻与思维链隔离）
  const r06TrickyFloor = [
    '🕰 起：霜月十二日 09:42:00 ｜ 霜叶谷·谷底松林空地 → 止：霜月十二日 10:18:00 ｜ 霜叶谷·谷底松林空地',
    '鞋底踩进松软的新雪里。山风顺着松杉树梢掠过。',
    '妮丝：“不过名字可以等回旅店烤着火慢慢想。现在看看第一张成片！”',
    '采晶汉子：“趁中午把毛坯送到老巴特工坊里去。”',
    '<Memory><!-- 待办：12:00 在谷口驿镇石木旅店休整 --></Memory>',
    '<wave_plan>计划：走进家中壁炉旁 23:59</wave_plan>'
  ].join('\n');
  assert.equal(OKH.scene.detectSceneFromTexts([card.data.first_mes, r06TrickyFloor], 's01'), 's01');
  assert.equal(OKH.scene.extractClockFromText(r06TrickyFloor), '10:18');
  assert.equal(OKH.scene.extractClockFromText(card.data.first_mes), '');
  // 末尾带“｜ 小雪”天气段与无“止”字箭头时钟
  assert.equal(
    OKH.scene.detectSingleText('🕰 霜月十三日 08:00 → 08:15 ｜ 谷口驿镇·青石主街 ｜ 晴冷\n清晨走上街头。'),
    's04'
  );
  assert.equal(
    OKH.scene.extractClockFromText('🕰 霜月十三日 08:00 → 08:15 ｜ 谷口驿镇·青石主街 ｜ 晴冷'),
    '08:15'
  );
  assert.equal(
    OKH.scene.extractClockFromText('【霜月十二日 18：45】石木旅店一层'),
    '18:45'
  );
  // 同楼先推开客房木门下楼、后回到一层大堂壁炉旁：须按叙事最终抵达位置判为 s02 大堂而非 s03 客房
  assert.equal(
    OKH.scene.detectSingleText('两人推开客房木门走下楼梯，回到旅店一层大堂壁炉旁的长木桌边坐下。'),
    's02'
  );
  // 无换行粘连的二楼客房状态头
  assert.equal(
    OKH.scene.detectSingleText('🕰 起：霜月十二日 21:00 ｜ 石木旅店·二楼客房 → 止：霜月十二日 21:08 ｜ 石木旅店·二楼客房顺木梯上到旅店二楼客房，门上的横木闩已经稳稳插好。'),
    's03'
  );
  console.log('9/14 D77 场景路由（尾随天气段、同楼离场→到场时序、箭头时钟与思维链隔离）核验通过');

  // 10. D86 零楼序幕资产包完备性、OFL 1.1 授权保留与位图复用去重校验
  const zeroBundle = assets.zeroBundle();
  assert.ok(zeroBundle && typeof zeroBundle === 'object', '应内嵌零楼序幕资源包');
  assert.match(zeroBundle.html, /id="zero"/, '零楼模板须含 #zero 根节点');
  assert.match(zeroBundle.js, /frostleaf:/, '零楼脚本须保留 frostleaf:* 宿主接管事件契约');
  assert.match(zeroBundle.cover, /^data:image\/webp;base64,/, '零楼横幅封面须为 WebP Data URI');
  assert.match(zeroBundle.titleFont, /^data:font\/woff2;base64,/, '零楼标题书法字体须为 WOFF2');
  assert.match(zeroBundle.bookFont, /^data:font\/woff;base64,/, '零楼正文字体须为 WOFF');
  assert.match(zeroBundle.license, /SIL OPEN FONT LICENSE Version 1\.1/, '须完整保留两款内嵌字体的 SIL OFL 1.1 版权与许可证声明');
  assert.equal(zeroBundle.watch, undefined, '怀表挂件应直接复用 watch.charm，禁止重复打包');
  console.log('10/14 D86 零楼序幕资产包、SIL OFL 1.1 字体授权声明与位图去重核验通过');

  // 11. 全局「通用对白气泡」脚本四重自动避让契约校验（防注入无神情格式冲突提示词）
  assert.ok(Array.isArray(card.tags) && card.tags.includes('对白气泡'), '顶层 tags 须含「对白气泡」以支持浅加载态避让');
  assert.ok(Array.isArray(card.data.tags) && card.data.tags.includes('对白气泡'), 'data.tags 须含「对白气泡」');
  const dlgRegexes = regexes.filter(r => /气泡/.test(r.scriptName));
  assert.ok(dlgRegexes.length === 4 && dlgRegexes.every(r => /data-okh-dlg/.test(r.replaceString)), '局部对白正则须命中通用气泡脚本判据 1 与判据 4');
  const thMainScript = card.data.extensions.tavern_helper.scripts[0];
  assert.match(thMainScript.name, /对白气泡/, '随卡助手脚本名须命中通用气泡脚本判据 2');
  console.log('11/14 全局「通用对白气泡」脚本四重自动避让契约核验通过');

  // 12. 角色别名反查编码与酒馆助手 createSrcContent 内联模块边界核验
  assert.equal(assets.speakerCodeOf('妮丝'), 'c1');
  assert.equal(assets.speakerCodeOf('**阿格莉·妮丝**'), 'c1');
  assert.equal(assets.speakerCodeOf('伊丝娜'), 'c2');
  assert.equal(assets.speakerCodeOf('奥罗拉'), 'c3');
  assert.equal(assets.speakerCodeOf('古兰'), 'c4');
  assert.equal(assets.speakerCodeOf('采晶汉子'), '');
  const jsrWrappedHtml = '<!DOCTYPE html><html><body><script type="module">\n' + thMainScript.content + '\n</script></body></html>';
  const scriptBlockMatches = jsrWrappedHtml.match(/<\/script>/gi) || [];
  assert.equal(scriptBlockMatches.length, 1, '酒馆助手 createSrcContent 包裹后整个 HTML 文档必须有且仅有末尾唯一 1 处 </script> 闭合点');
  console.log('12/14 角色别名反查与酒馆助手 createSrcContent 唯一闭合点核验通过');

  // 13. 四人真源好感基准、关系阶段映射、W02 常服锚点与 D75 零破限预留防泄密校验
  const niseInfo = assets.info('c1');
  assert.equal(niseInfo.initBond, 85, '妮丝开局好感须对齐 D11 真源 85');
  assert.equal(assets.stageLabel('c1', 85), '偏爱相依');
  assert.equal(assets.stageLabel('c1', 100), '满弦临界');
  assert.equal(assets.stageLabel('c1', 101), '越界相守');
  assert.equal(assets.stageLabel('c2', 62), '熟稔伙伴');
  assert.equal(assets.stageLabel('c3', 65), '信赖伙伴');
  assert.equal(assets.stageLabel('c4', 82), '慈严养母');
  assert.match(niseInfo.outfit, /纯白连裤袜/, '妮丝常服须严格对齐 W02 原图纯白连裤袜锚点');
  assert.match(assets.info('c2').outfit, /三条|三道铜扣皮带/, '伊丝娜常服须对齐 W02 原图皮带锚点');
  assert.match(assets.info('c3').outfit, /深灰褐连裤袜/, '奥罗拉常服须对齐 W02 原图连裤袜锚点');
  assert.match(assets.info('c4').outfit, /双高衩长战裙/, '古兰常服须对齐 W02 原图战裙锚点');
  const watchSrc = fs.readFileSync(path.join(SRC_DIR, 'okh_ui_watch.js'), 'utf8');
  assert.doesNotMatch(watchSrc, /\/\s*10[01]\b/, '状态栏视图严禁显示 /100 或 /101 预留分母防提前暴露破限（D75）');
  console.log('13/14 四人真源好感阶段、W02 原图常服锚点与 D75 零破限预留防泄密核验通过');

  // 14. OKH.parse 多源台账快照提取与 D74 阅读位置/已揭示双游标聚合测试
  const snap0 = OKH.parse.parseFloorSnapshot(card.data.first_mes, false, assets.speakerCodeOf);
  const snapUser = OKH.parse.parseFloorSnapshot('我猜明天是霜月二十日，捡到神器法杖', true, assets.speakerCodeOf);
  assert.equal(snapUser.dateText, '', '玩家输入楼层不得触发日期或里程碑提取');
  const r06FullSample = [
    '> **🕰 起：霜月十二日 09:42:00 ｜ 霜叶谷·谷底松林空地 → 止：霜月十二日 10:18:00 ｜ 霜叶谷·谷底松林空地** <!--wave-clock:1|1|北境群山·霜叶谷|常态|常规-->',
    '<wave_weather>\n当前天气：小雪转阴，北风清冽\n明天天气：多云转晴\n后天天气：晴间多云\n大后天天气：阴有小雪\n</wave_weather>',
    '妮丝用修正术式稳住纹路，成片顺利封存进去了！她提到私下取名「阿格莉式自主留影术」。',
    '<Memory><!--\n#主线摘要\n[霜月十二日,09:42-10:18]|内容:霜叶谷松林空地完成首张延时留影封存。\n#角色档案\n[阿格莉·妮丝|妮娅|妮丝]|当前位置：霜叶谷·谷底松林空地|生理：略感寒冷|着装：象牙白连衣裙/纯白连裤袜/沾雪短靴|待办事项：〔1〕霜月十二日 12:00·回石木旅店整理实测数据（高）\n#物品追踪\n[霜叶谷延时留影晶片]|物品描述：已封存首张同框留影|持有者：阿格莉·妮丝|状态：完好\n[魔法学会回信]|物品描述：带暗蓝蜡封残痕的回信|物品位置：皮挎包法术笔记内|持有者：阿格莉·妮丝|状态：完好\n--></Memory>'
  ].join('\n');
  const snap2 = OKH.parse.parseFloorSnapshot(r06FullSample, false, assets.speakerCodeOf);
  assert.equal(snap2.dateText, '霜月十二日');
  assert.equal(snap2.subPlace, '霜叶谷·谷底松林空地');
  assert.equal(snap2.weather.now, '小雪转阴，北风清冽');
  assert.equal(snap2.weather.tomorrow, '多云转晴');
  assert.equal(snap2.crystalSealed, true);
  assert.equal(snap2.namedSpell, true);
  // 粘连无换行头部提取防污染测试
  const gluedSnap = OKH.parse.parseFloorSnapshot(
    '🕰 起：霜月十二日 21:00 ｜ 石木旅店·二楼客房 → 止：霜月十二日 21:08 ｜ 石木旅店·二楼客房顺木梯上到旅店二楼客房。',
    false, assets.speakerCodeOf
  );
  assert.equal(gluedSnap.subPlace, '石木旅店·二楼客房');

  // D74 双游标测试：首读在第 0 楼（readIdx=0, revealedIdx=0）不泄露第 2 楼新物品与待办
  const aggFirstRead = OKH.parse.aggregateTimelineState({
    floorSnaps: [snap0, snapUser, snap2],
    readIdx: 0,
    revealedIdx: 0,
    sceneObj: OKH.scene.getScene('s01'),
    assets: assets,
    mvu: {},
    moneyText: '12 金 00 银',
    revealedChars: ['c1']
  });
  assert.equal(aggFirstRead.items.some(it => it.name === '魔法学会回信'), false, 'D74 首读未到第 2 楼前不得提前展示后文物品');
  assert.equal(aggFirstRead.charStates.c1.records.length, 1);

  // D74 回看测试：已读到第 2 楼后回看第 0 楼（readIdx=0, revealedIdx=2），现场回到第 0 楼但持续物品与记录保留最新已揭示状态
  const aggRewindRead = OKH.parse.aggregateTimelineState({
    floorSnaps: [snap0, snapUser, snap2],
    readIdx: 0,
    revealedIdx: 2,
    sceneObj: OKH.scene.getScene('s01'),
    assets: assets,
    mvu: {},
    moneyText: '12 金 00 银',
    revealedChars: ['c1']
  });
  assert.equal(aggRewindRead.dateText, '', '回看第 0 楼时现场日期应回到第 0 楼');
  assert.equal(aggRewindRead.items.some(it => it.name === '魔法学会回信'), true, '回看第 0 楼时持续随身物品应保留已揭示最新值（D74）');
  assert.match(aggRewindRead.charStates.c1.vitalState, /略感寒冷/);
  assert.equal(aggRewindRead.charStates.c1.records.length, 3, '已揭示的术式命名与留影实测记录应保留在私人记录抽屉中');
  assert.doesNotMatch(aggRewindRead.todos[0], /〔1〕|（高）/, '玩家可见待办应剥离开发编号与优先级黑话');
  console.log('14/15 OKH.parse 多源台账提取、无换行粘连防卫与 D74 双游标聚合核验通过');

  // 15. A03 后台状态机内嵌脚本与 UI 稀疏投影联合校验（防 0 楼默认文案遮蔽后文场景天象）
  const thStateScript = card.data.extensions.tavern_helper.scripts[1];
  assert.ok(thStateScript && thStateScript.enabled === true, '应内嵌启用 A03 状态机助手脚本');
  assert.match(thStateScript.name, /状态锚定与版本校验/);
  assert.doesNotMatch(thStateScript.content, /<\/(?:script|style)|<script|<!--|-->/i);
  new vm.Script(thStateScript.content, { filename: 'okh_state_script.js' });
  const fakeChat = [{ name: '霜叶谷的初雪', is_user: false, mes: card.data.first_mes, swipes: [card.data.first_mes], swipe_id: 0, variables: [] }];
  const fakeStateWin = {
    SillyTavern: {
      getContext: function () {
        return { characterId: 0, chatId: 'ui_join_test', chat: fakeChat, characters: [{ name: '霜叶谷的初雪', data: { extensions: { okh_state: card.data.extensions.okh_state } } }] };
      }
    },
    addEventListener: function () {}
  };
  assert.equal(card.data.extensions.okh_state.dynamicEntries, 31, '应内嵌密封 31 条 W09 动态反向注入包');
  assert.match(card.data.extensions.okh_state.sealedPack, /^okh_sp1:/);
  fakeStateWin.parent = fakeStateWin;
  vm.runInNewContext(thStateScript.content, { window: fakeStateWin, globalThis: fakeStateWin, Date: Date });
  const overlay0 = fakeStateWin.__OKH_STATE__.getUiOverlay(0);
  assert.equal(overlay0.silver, 1200);
  assert.equal(overlay0.weather, undefined, '0 楼未改动的默认天气不应进入 UI 覆盖层遮蔽后续 <wave_weather>');
  assert.equal(overlay0.bonds, undefined, '0 楼未发生变动的好感不应进入 UI 覆盖层遮蔽 <Memory> 增量');
  const aggWithOverlay = OKH.parse.aggregateTimelineState({
    floorSnaps: [snap0, snapUser, snap2],
    readIdx: 2,
    revealedIdx: 2,
    sceneObj: OKH.scene.getScene('s01'),
    assets: assets,
    mvu: overlay0,
    moneyText: '12 金 00 银',
    revealedChars: ['c1']
  });
  assert.equal(aggWithOverlay.weatherNow, '小雪转阴，北风清冽', '挂载 A03 覆盖层后第 2 楼实时天象须正常透出');

  // 验证 A03 crystal 状态在怀表随身行囊与私人记录中的权威映射，以及 D74 回看游标（mvuRead vs mvu）隔离
  fakeChat.push({ name: '旅人', is_user: true, mes: '快看看拍成没有。' });
  fakeChat.push({ name: '霜叶谷的初雪', is_user: false, mes: '山风吹晃了晶片。', swipes: ['山风吹晃了晶片。'], swipe_id: 0, variables: [] });
  fakeStateWin.__OKH_STATE__.applyPatch(2, {
    silverDelta: -15,
    dateText: '霜月十二日',
    locationText: '霜叶谷·老巴特工坊外',
    weather: '阵雪微寒',
    crystal: { status: 'failed' },
    todos: ['去老巴特工坊补购练习冰晶片']
  }, { token: 'ui-crystal-failed' });
  const overlay2Fail = fakeStateWin.__OKH_STATE__.getUiOverlay(2);
  const aggFailed = OKH.parse.aggregateTimelineState({
    floorSnaps: [snap0, snapUser, snap2],
    readIdx: 0,
    revealedIdx: 2,
    sceneObj: OKH.scene.getScene('s01'),
    assets: assets,
    mvu: overlay2Fail,
    mvuRead: overlay0,
    moneyText: '11 金 85 银',
    revealedChars: ['c1']
  });
  assert.equal(aggFailed.items[0].state, '试拍未成', 'A03 权威 crystal:failed 须优先驱动随身晶片状态且不被正文封存词误覆写');
  assert.equal(aggFailed.dateText, '', 'D74 回看第 0 楼时 mvuRead 保持第 0 楼空日期，不串入第 2 楼 A03 日期');
  assert.equal(aggFailed.subPlace, '', 'D74 回看第 0 楼时 mvuRead 保持第 0 楼子地点，不串入第 2 楼 A03 地点');
  assert.equal(aggFailed.todos[0], '去老巴特工坊补购练习冰晶片', 'D74 回看第 0 楼时持续约定列表仍保留第 2 楼已揭示更新');
  fakeStateWin.__OKH_STATE__.stop();
  console.log('15/16 A03 内嵌状态机脚本挂载、留影状态闭环与 D74 双游标稀疏投影核验通过');

  // 16. 妮丝霜叶谷冬装六情绪立绘差分、室外室内自动切装与正文显式着装覆盖核验
  assert.equal(assets.hasOutfit('c1', 'winter'), true, '妮丝应内嵌霜叶谷冬装换装差分包');
  assert.equal(assets.hasOutfit('c2', 'winter'), false, '其余未建冬装组角色应安全回退默认常服');
  assert.match(assets.outfitDesc('c1', 'winter'), /孔雀蓝长袖冬裙.*白毛边棕皮系带冬靴/);
  for (const poseKey of ['daily', 'playful', 'shy', 'serious', 'displeased', 'downcast']) {
    const winterUri = assets.pose('c1', poseKey, 'winter');
    const defaultUri = assets.pose('c1', poseKey);
    assert.ok(winterUri && winterUri.length > 100000, '妮丝冬装 ' + poseKey + ' 应采用 1024×1536 高清 WebP 编码');
    assert.notEqual(winterUri, defaultUri, '妮丝冬装 ' + poseKey + ' 应与默认白裙常服立绘明确区分');
    assert.ok(assets.poseAction('c1', poseKey, 'winter'), '妮丝冬装 ' + poseKey + ' 应登记动作说明');
  }
  assert.equal(assets.resolveOutfitKey('c1', OKH.scene.getScene('s01'), ''), 'winter', 's01 霜叶谷室外默认穿冬装');
  assert.equal(assets.resolveOutfitKey('c1', OKH.scene.getScene('s04'), ''), 'winter', 's04 谷口驿镇室外默认穿冬装');
  assert.equal(assets.resolveOutfitKey('c1', OKH.scene.getScene('s02'), ''), '', 's02 旅店大堂室内默认切回白裙常服');
  assert.equal(assets.resolveOutfitKey('c1', OKH.scene.getScene('s03'), ''), '', 's03 旅店客房室内默认切回白裙常服');
  assert.equal(assets.resolveOutfitKey('c1', OKH.scene.getScene('s05'), ''), '', 's05 家中壁炉旁默认切回白裙常服');
  assert.equal(assets.resolveOutfitKey('c1', OKH.scene.getScene('s01'), '纯象牙白立领长袖连衣裙、纯白连裤袜'), '', '正文显式声明白裙时应尊重正文切回白裙');
  assert.equal(assets.resolveOutfitKey('c1', OKH.scene.getScene('s02'), '孔雀蓝长袖冬裙、暗红格纹围巾'), 'winter', '正文显式声明冬装时室内也应尊重正文维持冬装');
  const aggWinter = OKH.parse.aggregateTimelineState({
    floorSnaps: [snap0],
    readIdx: 0,
    revealedIdx: 0,
    sceneObj: OKH.scene.getScene('s01'),
    assets: assets,
    mvu: {},
    moneyText: '12 金 00 银',
    revealedChars: ['c1']
  });
  assert.equal(aggWinter.charStates.c1.outfitKey, 'winter');
  assert.match(aggWinter.charStates.c1.outfit, /孔雀蓝长袖冬裙/);
  const aggIndoor = OKH.parse.aggregateTimelineState({
    floorSnaps: [snap0],
    readIdx: 0,
    revealedIdx: 0,
    sceneObj: OKH.scene.getScene('s02'),
    assets: assets,
    mvu: {},
    moneyText: '12 金 00 银',
    revealedChars: ['c1']
  });
  assert.equal(aggIndoor.charStates.c1.outfitKey, '');
  assert.match(aggIndoor.charStates.c1.outfit, /纯白连裤袜/);
  console.log('16/16 妮丝霜叶谷冬装六情绪立绘差分、室外室内自动切装与正文显式着装覆盖核验通过');
}

if (require.main === module) {
  runUiCardTests();
}

module.exports = { runUiCardTests: runUiCardTests };
