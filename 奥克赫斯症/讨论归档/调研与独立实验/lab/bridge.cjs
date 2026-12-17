// Integration seam. Exercise against the real injectPrompts implementation in a simulated host.
// No direct subscriptions. Caller supplies trusted context and a screen verdict, never player text.
module.exports=function bridge(injectPrompts){
 let seq=0,active=null
 const prefix='oak_'+Math.random().toString(36).slice(2)+'_'
 function stop(){active?.handle?.uninject();active=null}
 function begin({chat,branch,parent,kind='normal',dry=false,base}){
  stop()
  if(dry||kind!=='normal'||!chat||!branch||!parent)return null
  active={chat,branch,parent,id:prefix+(++seq),base}
  return active.id
 }
 function sent(id,{chat,branch,parent,verdict,optional}){
  if(!active||id!==active.id)return false
  if(active.chat!==chat||active.branch!==branch||active.parent!==parent){stop();return false}
  active.handle?.uninject()
  const content=[active.base,verdict==='open'?optional:null].filter(Boolean).join('\n')
  if(!content)return false
  active.handle=injectPrompts([{id,position:'in_chat',depth:1,role:'system',content,should_scan:false}],{once:true})
  return true
 }
 return {begin,sent,stop}
}