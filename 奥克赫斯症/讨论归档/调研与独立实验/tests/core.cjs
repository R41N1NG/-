const fs=require('node:fs'), assert=require('node:assert/strict')
const {Lab,view,side,fresh,acceptPatch,reduce}=require('../lab/guide.js').OakLab
let passed=[],checks=(name,fn)=>{fn();passed.push(name)}
const to2={cut:true,familyNow:true},to3={modernLife:true},to4={cut:true,severe:true,wish:true}
const make=()=>{let a=new Lab();a.play(to2);return a}
checks('01 本地存取与聊天边界',()=>{
 let a=make();a.play({scene:'经历中'},{energy:1});let x=Lab.load(a.export(),a.id);assert.deepEqual(x.state,a.state);assert.throws(()=>Lab.load(a.export(),'别处'))
})
checks('02 超界、非法路径、混合字段、封顶',()=>{
 let a=make();a.play({},{energy:8,bondDelta:1,_act:4,flags:{},'':{},world:'雪地','_act.x':true});assert.equal(a.state.energy,2);assert.equal(a.state.affection,86);assert.equal(a.state.act,2);assert.equal(a.rows.at(-1).errors.length,6)
 for(let i=0;i<80;i++)a.play({},{bondDelta:1});assert.equal(a.state.affection,100);assert.equal(a.state.act,2)
})
checks('03 当轮旧景，下一轮新景；第三幕未满足双条件留在现代',()=>{
 let a=new Lab();a.play({cut:true});assert.equal(a.state.act,1)
 let t=a.begin();a.finish(t,to2);assert(!t.prompt.includes('椅子'));assert(a.begin().prompt.includes('椅子'))
 a.play({scene:'错过'});a.play(to3);a.play({request:true});assert.equal(a.state.talk,'已托话')
 a.play({cut:true,severe:true});assert.equal(a.state.act,3);a.play({cut:true,wish:true});assert.equal(a.state.act,3)
 a.play(to4);assert.equal(a.state.act,4);assert(!side(a.state).id);a.play({deliver:true});assert.equal(side(a.state).id,'61')
})
checks('04 双哨兵、无关字段、私记与反向隔离',()=>{
 let a=new Lab();a.play({memory:'SNOW_TEST_873',public:true});a.play({memory:'WARD_TEST_298'})
 let s=a.state;s.future='WARD_TEST_298';assert(!JSON.stringify(view(s)).includes('WARD_TEST_298'));assert(view(s).prompt.includes('SNOW_TEST_873'))
 a.play(to2);a.play({memory:'WARD_TEST_298',public:true});assert(!a.begin().prompt.includes('SNOW_TEST_873'));assert(a.begin().prompt.includes('WARD_TEST_298'))
 a.play({scene:'婉拒'});a.play(to3);a.play(to4);assert(!a.begin().prompt.includes('WARD_TEST_298'))
})
checks('05 取消、重复提交、静默、重生成',()=>{
 let a=make(),t=a.begin();a.stop();assert(!a.finish(t,{scene:'陪伴'}));assert.equal(a.begin({dry:true}),null);assert.equal(a.begin({quiet:true}),null)
 t=a.begin();assert(a.finish(t,{scene:'陪伴'},{bondDelta:1}));assert(!a.finish(t,{},{bondDelta:1}));let r=a.begin({},true);assert(r.prompt.includes('椅子'));a.finish(r,{scene:'婉拒'},{bondDelta:1},'改答',1);assert.equal(a.state.affection,86);assert.equal(a.state.chair,'婉拒')
})
checks('06 自由行动、拒绝、绕行、暂离、配角独立机会与条件互斥',()=>{
 for(let act of ['陪伴','婉拒','另约','错过']){
 let a=make();let t=a.begin({refusal:act==='婉拒'});if(act==='婉拒')assert(!t.prompt.includes('椅子'))
 a.finish(t,{scene:act},{},'人工标注的自由输入结果');a.play({scene:'经历中'});assert.equal(a.state.chair,act);assert(!view(a.state).optional)
 }
 let skip=make();skip.play({pause:true});assert(!view(skip.state).optional);assert(!skip.begin().prompt.includes('椅子'));skip.play(to3);assert.equal(skip.state.act,3);assert.equal(skip.state.chair,'未开始');
 let a=make();a.play({scene:'经历中'});a.play({});assert.equal(a.state.chair,'经历中');assert(!view(a.state,{focus:true}).optional)
 a.play({scene:'错过'});a.play(to3);let s=a.state
 let f=s.flags={free:true,together:true,plan:true,unaware:true};assert.equal(side(s).id,'54a');assert(!side(s,{urgent:true}).id);s.energy=1;assert(!side(s).id)
 s.energy=2;f.chosen=true;f.bought=true;f.weekend=true;f.market=true;assert(!side(s).id);f.dateMissed=true;assert.equal(side(s).id,'54b')
 f.wore=true;assert(!side(s).id);f.dateMissed=false;f.dating=true;f.agreed=true;f.tellNow=true;assert(side(s).text.includes('裙子'));f.bought=false;f.wore=false;assert.equal(side(s).id,'79');assert(!side(s).text.includes('裙子'))
 f.done79=true;f.wants=true;f.telling=true;assert.equal(side(s).id,'60')
})
checks('07 500 楼、限长、回退与保存重载',()=>{
 let a=make();for(let i=1;i<=500;i++)a.play({memory:'样本'+i,public:true});assert.equal(a.state.logs.length,12);assert.equal(view(a.state).mem.length,2);let b=Lab.load(a.export(),a.id);b.edit(102);assert.equal(b.state.logs.at(-1).text,'样本100')
})
checks('08 删、改、分叉、旧请求与同名不同聊天对象',()=>{
 let a=make();a.play({scene:'陪伴'});let b=a.fork('副本'),t=a.begin();a.back();assert(!a.finish(t,{scene:'陪伴'}));assert.equal(b.state.chair,'陪伴');assert.equal(a.state.chair,'未开始')
 b.edit(1);assert.equal(b.state.act,1);t=a.begin();let c=new Lab(a.id);assert(!c.finish(t,{}));a.edit(1);assert(!a.finish(t,{}))
})
let a=make(),ms=[],bytes=[],size=x=>Buffer.byteLength(x),before=size(a.export())
for(let i=1;i<=500;i++){
 let t=performance.now(),tx=a.begin();a.finish(tx,{memory:'妮丝在整理笔记。这是第'+i+'条示例。',public:true})
 ms.push(performance.now()-t);bytes.push(size(tx.prompt))
}
let sorted=[...ms].sort((a,b)=>a-b)
let result={passed,node:process.version,bench:{n:500,fromBytes:before,toBytes:size(a.export()),maxProjectionBytes:Math.max(...bytes),meanMs:ms.reduce((a,b)=>a+b)/500,p95Ms:sorted[474],maxMs:sorted.at(-1)}}
fs.mkdirSync('report',{recursive:true});fs.writeFileSync('report/core.json',JSON.stringify(result,null,2));console.log(result)
