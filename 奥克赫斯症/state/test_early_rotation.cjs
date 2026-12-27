'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { buildSealedRuntimePack } = require('./build_sealed_pack.cjs');
const box = vm.createContext({});
for (const name of ['sm_schema','sm_memory','sm_event_catalog','sm_scene_follow','sm_events']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname,'src/app',name+'.js'),'utf8'),box);
}
const ns = box.OKH_SM;
const pack = buildSealedRuntimePack().rawPack;
const reverse = {eventCatalog:pack.eventCatalog.slice().reverse()};
function init(act,loc,present) {
  const st = ns.schema.createInitialState({});
  st._act=act; st._realm='r'+act; st._route.present=present;
  st.locationText=loc; st.crystal.status='sealed';
  return st;
}
function draw(st, history, text='继续', source=pack) {
  const plan=ns.events.selectTurnEventPlan(source,st,{userText:text,history:history.concat({role:'user',content:text})});
  return plan.candidate ? plan.candidate.id : '';
}
function run(act, places) {
  const st=init(act,places[0],['c1']), history=[], offers=[];
  for(let i=0;i<20;i++) {
    st._meta.messageId=2*i+2;
    st.locationText=places[Math.floor(i/5)];
    history.push({role:'assistant', content:'妮丝：[微笑]“嗯。”她朝这边看了一眼。'});
    const slice=history.slice(-15);
    const a=draw(st,slice);
    assert.equal(a,draw(st,slice,'继续',reverse),'目录反排');
    assert.equal(a,draw(st,slice),'重算');
    if (a) {
      assert.ok(!offers.slice(-2).some(Boolean),'间隔不足');
      assert.ok(!offers.slice(-3).includes(a),'重复太快');
    }
    history.push({role:'user',content:'继续',offer:a});
    offers.push(a);
  }
  const hits=offers.flatMap((x,i)=>x?[String(i+1)+'轮 '+x]:[]);
  assert.ok(hits.length>=3 && hits.length<=7);
  assert.ok(new Set(offers.filter(Boolean)).size>=3);
  console.log('幕'+act+' · 20 轮空闲输入 · '+hits.join('、'));
}
run(1,['霜叶谷·松林空地','霜叶谷·冰湖畔','驿镇早市','旅店大堂']);
run(2,Array(4).fill('圣白桦特护区·七号房间'));
const hist=[{role:'assistant',content:'妮丝：我们随便逛逛吧。'}];
const market=init(1,'驿镇早市',['c1','c2','c3']);
const seen={};
for(let i=0;i<200;i++) {
  market._meta.messageId=i*2+2;
  const id=draw(market,hist);seen[id]=(seen[id]||0)+1;
  assert.equal(id,draw(market,hist,'继续',reverse));
}
assert.ok(seen.e188 && seen.e125 && seen.e125>seen.e188);
market._route.present=['c1'];
assert.equal(draw(market,hist),'e188');
assert.equal(draw(market,hist,'妮丝，先别，赶路要紧。'),'');
assert.equal(draw(market,hist,'我有正事要谈，提到早市的面包摊。'),'');
assert.equal(draw(market,[{role:'assistant',content:'妮丝：我好累。'}]),'');
const snow=init(1,'霜叶谷·松林空地',['c1']);
snow.crystal.status='pending';
assert.equal(draw(snow,hist),'');
const bed=init(2,'七号房间',['c1']);
assert.equal(draw(bed,hist,'妮丝，要不要做道题？'),'e192');
assert.equal(draw(bed,hist,'妮丝，我不想做题。'),'');
assert.equal(draw(bed,hist,'妮丝，我不打牌。'),'');
assert.equal(draw(bed,hist,'妮丝，给你讲个故事。'),'e191');
assert.equal(draw(bed,hist,'妮丝，先跳到明天。'),'');
bed._route.phase='a2_init';
assert.equal(draw(bed,hist,'妮丝，要不要做道题？'),'');

// 通用无预设绑定正文提取、present=null 带神情对白/长回复、情绪护栏与 _busy 非误杀回归
const wrapGeneric = body =>
  '<custom_plan>内部构思：不要泄露</custom_plan>\n<content>\n<!--meta-clock:1|8|餐室-->\n<custom_weather>雪后微寒</custom_weather>\n' +
  body +
  '\n</content>\n<okh_whisper>暗流心声</okh_whisper>\n<UpdateVariable>_.set("weather","晴");</UpdateVariable>\n<okh_sparks>继续看看</okh_sparks>\n<Memory>归档摘要</Memory>';
const wrapThink = body => '<think>先想一下节奏</think>\n<story>\n' + body + '\n</story>';
const hallNull = init(1, '白橡木旅店一楼餐室', null);
const longFiller = '木桌上的铜壶已经凉透，窗外积雪在屋檐下反着淡光，远处街口偶尔传来马车轱辘声。'.repeat(18);
assert.equal(draw(hallNull, [{role:'assistant', content: wrapGeneric('妮丝[微笑]：“咱们等菜上桌吧。”\n' + longFiller + '\n茶面不再冒出白气，店员笑着说不用客气。')}], '继续'), 'e29', '通用预设包裹+present=null+长正文+茶面不再冒出白气须正常命中 e29');
assert.equal(draw(hallNull, [{role:'assistant', content: wrapThink('**妮丝**：[微笑]“先在这儿坐会儿吧。”\n茶面不再冒出白气。')}], '继续'), 'e29', 'think+story 包裹与粗体署名须正常命中 e29');
assert.equal(draw(hallNull, [{role:'assistant', content: wrapGeneric('妮丝哭得喘不过气，泪水往下掉，拉着你的衣袖问别走好不好？')}], '继续'), '', '包裹在 content 内的哭泣危急护栏不得被击穿');

const marketNull = init(1, '驿镇早市', null);
const longGroup = '妮丝[微笑]：“早市好热闹！”\n**伊丝娜姐**：[坏笑]“先去瞧瞧摊位。”\n奥罗拉护士长：[微笑]“别走太快。”\n' + longFiller;
assert.ok(['e125', 'e188'].includes(draw(marketNull, [{role:'assistant', content: wrapGeneric(longGroup)}], '继续')), 'present=null 长回复超过 320 字仍应识别三位在场角色');

const streetNull = init(1, '驿镇主街', null);
assert.equal(draw(streetNull, [{role:'assistant', content: wrapGeneric('妮丝[微笑]：“主街人真多呀。”')}], '继续'), 'e01', 'e01 在主街空闲段应具备自然可达性');

const hearth = init(1, '石木旅店大堂', ['c1']);
assert.equal(draw(hearth, hist, '要是冷咱们去壁炉边烤火吧。'), 'e187', '_busy 不得误杀「要是冷咱们去壁炉边烤火」');
assert.equal(draw(hearth, hist, '妮丝，咱们点亮冰晶片再看看成片吧。'), 'e186', 'e186 应响应冰晶片/成片');
const bedLive = init(2, '七号房间', ['c1']);
assert.equal(draw(bedLive, hist, '刚挂了电话，来玩扑克牌吧。'), 'e35', '_busy 不得误杀「刚挂了电话来玩扑克牌」');
assert.equal(draw(bedLive, hist, '接个紧急电话，先别玩扑克牌。'), '', '_busy 须继续拦截紧急电话/先别');
console.log('同场 200 个楼层种子 · '+JSON.stringify(seen)+' · 目录反排、同轮重算、缺席、拒绝、正事、初到、开场、通用预设包裹与非误杀均通过');
