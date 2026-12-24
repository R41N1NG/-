/**
 * @module      test_bond
 * @updated     2026-12-24 23:08
 * @status      active
 * @reason      从实际交付 PNG 解码，核对关系事实、自然行文与自设称呼边界、真机预设尾部包裹、读档回放和数值边界
 * @deps        png_card_codec, node:vm
 * @provides    node frontend/test_bond.cjs
 */
'use strict';
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const assert = require('node:assert/strict');
const {decodePngCard} = require('../tools/asset_pipeline/png_card_codec.cjs');
const png = fs.readFileSync(process.argv[2] || path.join(__dirname,'../card/dist/霜叶谷的初雪_融合界面测试卡.png'));
const card = decodePngCard(png).data;
const script = card.extensions.tavern_helper.scripts[0].content;
const OKH = {};
for(const name of ['assets','parse']) {
  const file = 'okh_ui_'+name+'.js';
  const source = fs.readFileSync(path.join(__dirname,'src',file),'utf8').trim();
  assert.ok(script.includes(source),file);
  vm.runInNewContext(source,{OKH},{filename:file});
}
const assets = OKH.assets.createAssetIndex(card.extensions.okh_ui.assets);
const ai = mes => ({mes,is_user:false}), user = mes => ({mes,is_user:true,name:'旅人'});
const p='妮丝，我想和你成为恋人。', q='哥哥，我愿意。';
const say = (s=q) => '妮丝：[认真]“'+s+'”';
const tag = (a=p,b=q,n='妮丝')=>'\n<!--结缘|'+n+'|相恋|'+a+'|'+b+'-->';
const pair = [user(p),ai(say()+tag())];
const ledger = value=>ai('<Memory>\n#角色状态\n[妮丝]|好感度:'+value+'\n[古兰]|好感度:135\n</Memory>');
const event={at:1,swipe:0,who:'妮丝',kind:'相恋',player:p,partner:q,source:say()};
function get(rows,mvu={},rev=rows.length-1,memTable,playerName='') {
 const snaps=rows.map(r=>OKH.parse.parseFloorSnapshot(r.mes,r.is_user,assets.speakerCodeOf));
 return OKH.parse.aggregateTimelineState({floorSnaps:snaps,sources:rows.map(OKH.parse.bondSource),assets,
  mvu,readIdx:0,revealedIdx:rev,memTable,playerName}).charStates;
}
let count=0;
function check(title,rows,want,mvu={},rev,table,playerName) {
 const states=get(rows,mvu,rev,table,playerName);
 assert.equal(states.c1.bond,want,title);
 assert.equal(states.c1.over,want>100,title);
 for(const code of ['c2','c3','c4']) {
   assert.equal(states[code].over,false,title);
   assert.ok(states[code].bond<=100,title);
 }
 console.log(++count,title,'✓');
}
check('开场85',[],85);
check('停在99',[],99,{bonds:{妮丝:99}});
check('停在100',[],100,{bonds:{c1:100}});
check('四人越界输入截断',[],100,{bonds:{c1:111,c2:105,c3:111,c4:200}});
check('布尔标记无效',[],100,{affection:{妮丝:'109'},confirmed:true});
check('空值回退',[],85,{bonds:{c1:''}});
check('负值回退',[],85,{bonds:{c1:-1}});
check('记忆表越界',[],100,{},0,{character_status:[{values:{角色名:'妮丝',好感度:150}}]});
check('楼层越界',[ledger(109)],100);
check('尚未读到结果',pair,85,{},0);
check('有效回答',pair,101);
check('没有分值前置',pair,101,{bonds:{c1:69}});
check('旧的高分不结转',[ledger(120),...pair],101);
check('确认后楼层更新',[...pair,ledger(111)],111);
check('后续变量携带楼层',[...pair,ai('后来')],106,{bonds:{c1:106},bondAt:{c1:2}});
check('新楼无重复结算',[...pair,...pair],101);
check('只说出一方',[user(p),ai('妮丝没有答话。'+tag())],85);
check('模型替玩家回答',[user('我看着她。'),ai(p+'\n'+say()+tag())],85);
check('编辑证据失效',[user('古兰，我想和你成为恋人。'),pair[1]],85);
check('换版撤回',[user(p),ai(say())],85);
check('删除确认楼',[user(p)],85);
check('其他人不能破限',[user(p),ai('古兰：“好。”'+tag(p,'好。','古兰'))],85,{bonds:{c4:117}});
check('来源不符',[user(p),ai('伊丝娜：“'+q+'”'+tag())],85);
check('完整标签才结算',[user(p),ai(say()+tag().slice(0,-1))],85);
check('玩家贴标签无效',[user(p+tag()),ai(say())],85);
check('思考区无效',[user(p),ai('<think>'+say()+'</think>\n她合上笔记。'+tag())],85);
check('系统楼无效',[user(p),{...pair[1],is_system:true}],85);
check('日常误标',[user('我们去旅店。'),ai(say()+tag('我们去旅店。'))],85);
for (const no of ['我不愿意。','对不起。','假如我愿意。','我只把你当哥哥。','我再考虑一下。']) check(no,[user(p),ai(say(no)+tag(p,no))],85);
check('本人先开口',[ai(say('我们交往吧。')),user('我愿意。'),ai('她笑了。'+tag('我愿意。','我们交往吧。'))],101);
check('玩家代写双方',[user('旅人：“'+p+'”\n'+say()),ai('她笑了。'+tag())],101);
check('MVU核对原文',[user(p),ai(say())],101,{bondEvents:[event]});
check('MVU错误版本',[user(p),ai(say())],85,{bondEvents:[{...event,swipe:1}]});
check('MVU原文不符',[user(p),ai(say()+'她笑了。')],85,{bondEvents:[event]});
check('当前选中分支不符',[user(p),{...pair[1],swipes:[pair[1].mes,'她没有回答。'],swipe_id:1}],85);
check('回看仍保留双方确认',[...pair,ai('继续')],101,{},2);
check('景物与动作起手自然行文',[user('山风渐停，我握住妮丝微凉的手，认真对她说：“'+p+'”'),pair[1]],101);
check('单句无逗号动作冒号起手',[user('我握住她的手认真说：“'+p+'”'),pair[1]],101);
check('零楼自设姓名第三人称起手',[user('瑾岐橘往前靠了半步，看着她的眼睛：“'+p+'”'),pair[1]],101,{},undefined,undefined,'瑾岐橘');
check('零楼自设姓名具名冒号台词',[user('瑾岐橘：（握紧她的手）“'+p+'”'),pair[1]],101,{},undefined,undefined,'瑾岐橘');
check('单行多段引号与多句摘录核心句',[user('“听我说，”我深吸一口气，“今天在霜叶谷拍下的留影我会一直收好。'+p+'”'),pair[1]],101);
check('星号动作包裹与无引号多句输入',[user('*握住妮丝微凉的手* 我停下脚步。'+p),pair[1]],101);
check('同伴双前缀与多句回应',[user(p),ai('妮丝：[害羞]（小声）“嗯……让你久等了。'+q+'”'+tag())],101);
check('真机预设content与Memory尾部包裹',[user(p),ai('<wave_plan>规划</wave_plan>\n<content>\n'+say()+tag()+'\n</content>\n<Memory><!--\n#剧情摘要\n--></Memory>')],101);
check('玩家行文实为她人发问不误判',[user('风雪中，她轻声问：“'+p+'”'),pair[1]],85);
check('玩家行文后置她人反问不误判',[user('“'+p+'”她歪着头反问我。'),pair[1]],85);
check('玩家行文他人打趣不误判',[user('伊丝娜笑着打趣道：“'+p+'”'),pair[1]],85);
check('玩家行文路人具名冒号不误判',[user('采晶汉子：“'+p+'”'),pair[1]],85);
check('玩家否定叙述包裹引号不误判',[user('我并没有对她说“'+p+'”'),pair[1]],85);
console.log('通过', count, '组');
