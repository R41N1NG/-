// Test copy only. No host writes, network, message text, account or chat IDs in the output.
(() => {
 if(typeof eventOn!=='function'||typeof tavern_events==='undefined')return console.warn('OakLab: no helper')
 const old=globalThis.stopOakProbe;if(typeof old==='function')old()
 const stops=[],summary=[],t0=Date.now()
 function record(kind,details={}){
  const row={n:summary.length+1,ms:Date.now()-t0,kind,...details}
  summary.push(row);console.info('OakLab',JSON.stringify(row))
  if(summary.length>=400)stop()
 }
 function stop(){while(stops.length)stops.pop()?.stop?.()}
 globalThis.stopOakProbe=stop
 const on=(name,key)=>{if(!key)return;stops.push(eventOn(key,(p,...rest)=>{
  const meta={}
  try{
   if(name==='CHAT_COMPLETION_PROMPT_READY'||name==='GENERATE_AFTER_COMBINE_PROMPTS'){
    meta.dry=!!p?.dryRun
    const s=typeof p?.prompt==='string'?p.prompt:Array.isArray(p?.chat)?JSON.stringify(p.chat):null
    meta.observed=s!==null
    if(s!==null){meta.chars=s.length;meta.snow=s.split('SNOW_TEST_873').length-1;meta.ward=s.split('WARD_TEST_298').length-1}
   }else if(name.startsWith('MESSAGE_')&&Number.isInteger(p))meta.floor=p
   else if(name==='BEFORE_MESSAGE_UPDATE'){
    if(Number.isInteger(p?.message_id))meta.floor=p.message_id
    if(Number.isInteger(p?.swipe_id))meta.swipe=p.swipe_id
   }
   record(name,meta)
  }catch{record(name,{observed:false})}
 }))}
 for(const k of ['GENERATION_STARTED','GENERATION_AFTER_COMMANDS','MESSAGE_SENT','CHAT_COMPLETION_PROMPT_READY','GENERATE_AFTER_COMBINE_PROMPTS','MESSAGE_RECEIVED','GENERATION_ENDED','GENERATION_STOPPED','MESSAGE_SWIPED','MESSAGE_EDITED','MESSAGE_DELETED','CHAT_CHANGED'])on(k,tavern_events[k])
 const m=typeof Mvu!=='undefined'?Mvu.events:null
 for(const k of ['VARIABLE_INITIALIZED','VARIABLE_UPDATE_ENDED','BEFORE_MESSAGE_UPDATE'])on(k,m?.[k])
 record('start',{hasMVU:!!m});globalThis.addEventListener?.('pagehide',stop,{once:true})
})()
