/* Independent reference lab. All scene observations are fixtures supplied by a tester.
   No API calls, implicit word matching, model-authored routes, timers, or forced choices. */
(function(root){
'use strict';
const clone=structuredClone, fmt=x=>JSON.stringify(x), key='OAK_LAB_01';
const fresh=()=>({act:1,world:'雪地',affection:85,energy:2,chair:'未开始',talk:'未提',logs:[],facts:[],flags:{}})
const eventRules=[
 ['54a','挑裙',f=>f.free&&f.together&&f.plan&&f.unaware&&!f.chosen&&!f.declined,'奥罗拉在挑见你时穿的衣服，妮丝还在认真帮忙。'],
 ['54b','书市',f=>f.bought&&f.dateMissed&&!f.wore&&f.weekend&&f.market,'奥罗拉自己穿着那条裙子逛了旧书市，想问妮丝店名。'],
 ['79','公开',f=>f.dating&&f.agreed&&f.tellNow,'两人商量过向妮丝说明恋情。'],
 ['60','托话',f=>f.wants&&f.telling,'她想让那边的自己知道她从前解过什么题。'],
 ['61','转述',f=>f.delivered,'这边的妮丝真的听过试卷的事，她有自己的疑问。']
]
function side(s,{rest=false,urgent=false,focus=false}={}){
 if(rest||urgent||focus)return {reason:'当前场景优先'}
 let f=s.flags
 for(let [id,label,match,text] of eventRules){
  if(id==='61'?s.act<4||s.world!=='雪地':s.world!=='病房')continue
  if(id==='60'&&s.act!==3)continue
  if(id==='54a'&&!(s.energy>=2))continue
  if(f['done'+id]||!match(f))continue
  if(id==='79'&&f.wore&&f.chosen)text+='她认得那天一起挑的裙子。'
  return {id,label,text}
 }
 return {reason:'没有合适的新前情'}
}
const labels={未开始:'讨论前，妮丝把旁边的空椅子往外拉了一点。',经历中:'妮丝说，她想让哥哥作为家属陪自己参加讨论。',陪伴:'那天讨论时，你坐在妮丝身边。',婉拒:'这次没能一起坐。妮丝打算自己先把问题写下来。',错过:'这次讨论已经结束。',另约:'你们另外约了时间，原来的座位不再保留。'}
function view(s,mode={}){
 const west=s.world==='雪地',chair=s.act===2,ongoing=chair&&['未开始','经历中'].includes(s.chair)
 const optional=ongoing&&!s.flags.paused&&!mode.focus&&!mode.refusal&&!mode.urgent&&!mode.rest
 const led=west?(s.act===1?'霜叶谷刚下过雪，妮丝的留影术还剩三秒。':'妮丝刚出现严重的魔力异常。你已经能想起那间病房。'):chair?labels[s.chair]:'妮丝今天在整理以前做过的试卷。'
 const mem=s.logs.filter(x=>x.world===s.world&&x.public).slice(-2).map(x=>x.text)
 const extra=ongoing||mode.refusal?{reason:'优先接当前对话'}:side(s,mode)
 const line=(chair&&s.flags.paused)||mode.focus||mode.refusal||mode.rest||mode.urgent?'接住此刻的行动。':led
 return {line,mem,optional,extra,draft:optional?'我把椅子拉到她身边，问她想先谈哪件事。':'',
 prompt:[line,...mem,extra.text||''].filter(Boolean).join('\n')}
}
function acceptPatch(s,patch={}){
 const r=clone(s),errors=[]
 for(let [k,v] of Object.entries(patch)){
  if(k==='energy'&&Number.isInteger(v)&&v>=0&&v<=3&&r.world==='病房')r.energy=v
  else if(k==='bondDelta'&&Number.isInteger(v)&&[-1,0,1].includes(v))r.affection=Math.min(100,Math.max(0,r.affection+v))
  else errors.push(k)
 }
 return {value:r,errors}
}
function reduce(parent,obs={},patch={}){
 const {value:s,errors}=acceptPatch(parent,patch)
 const ev=obs.scene
 if(s.act===2&&obs.pause)s.flags.paused=true
 if(s.act===2&&ev&&Object.hasOwn(labels,ev))delete s.flags.paused
 if(s.act===2&&['未开始','经历中'].includes(s.chair)&&Object.hasOwn(labels,ev)&&ev!=='未开始')s.chair=ev
 if(s.act===3&&obs.request)s.talk='已托话'
 if(s.act===3&&s.talk==='已托话'&&obs.promise)s.talk='已答应'
 if(s.act>=4&&s.world==='雪地'&&obs.deliver){s.talk='已转述';s.flags.delivered=true}
 if(s.act===1&&obs.cut&&obs.familyNow){s.act=2;s.world='病房'}
 else if(s.act===2&&obs.modernLife)s.act=3
 else if(s.act===3&&obs.severe&&obs.wish&&obs.cut){s.act=4;s.world='雪地'}
 if(obs.memory&&typeof obs.memory==='string')s.logs.push({world:parent.world,text:obs.memory.slice(0,80),public:obs.public===true})
 s.logs=s.logs.slice(-12)
 return {s,errors}
}
class Lab{
 constructor(id='样本'){this.id=id;this.rows=[{s:fresh(),source:'初始',swipe:0}];this.epoch=0;this.live=null}
 get state(){return clone(this.rows.at(-1).s)}
 stop(){this.epoch++;this.live=null}
 begin(mode={},regen=false){
  this.stop()
  if(mode.dry||mode.quiet)return null
  let at=this.rows.length-Number(regen&&this.rows.length>1)
  let from=this.rows[at-1],v=view(from.s,mode)
  const tx={owner:this,epoch:this.epoch,at,from,prompt:v.prompt,regen}
  this.live=tx;return tx
 }
 finish(tx,obs,patch,source='fixture',swipe=0){
  if(!tx||this.live!==tx||tx.owner!==this||tx.epoch!==this.epoch||tx.from!==this.rows[tx.at-1])return false
  const result=reduce(tx.from.s,obs,patch)
  this.rows.splice(tx.at,Infinity,{s:result.s,source,swipe,errors:result.errors})
  this.stop();return true
 }
 play(obs,patch,mode){return this.finish(this.begin(mode),obs,patch)}
 back(){this.stop();if(this.rows.length>1)this.rows.pop()}
 edit(i){this.stop();if(!Number.isInteger(i)||i<1||i>=this.rows.length)return false;this.rows.splice(i);return true}
 fork(id){let b=new Lab(id);b.rows=clone(this.rows);return b}
 export(){return fmt({key,id:this.id,rows:this.rows})}
 static load(str,id){const o=JSON.parse(str);if(o.key!==key||id!==o.id||!o.rows?.length)throw Error('存档不匹配');let b=new Lab(id);b.rows=o.rows;return b}
}
root.OakLab={Lab,view,side,fresh,acceptPatch,reduce}
})(typeof module!=='undefined'?module.exports:globalThis);
