// Experiment separating bookmark UI from narrative recall. Input ancestry includes swipe and revision.
const bounded=(s,n=80)=>Array.from(s).slice(0,n).join('')
function remember(fact,origin){
 if(!origin||!fact.world||!fact.audience?.length||typeof fact.text!=='string')throw Error('missing attribution')
 return {...structuredClone(fact),origin,text:bounded(fact.text)}
}
function recall({history,ancestry,world,who,topic}){
 let seen=new Set(),result=[]
 for(let i=history.length-1;i>=0;i--){
  const f=history[i]
  if(!ancestry.has(f.origin)||f.world!==world||!f.audience.includes(who)||f.topic!==topic)continue
  if(seen.has(f.id))continue
  seen.add(f.id)
  if(f.closed)continue
  result.push(f.text)
  if(result.length===2)break
 }
 return result
}
function bookmark({origin,title,summary,people,imageId},ancestry){
 return {origin,title:bounded(title,32),summary:bounded(summary,200),people:[...people],imageId,detached:!ancestry.has(origin)}
}
module.exports={remember,recall,bookmark}
