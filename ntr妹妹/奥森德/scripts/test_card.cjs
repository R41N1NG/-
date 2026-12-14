'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),test=require('node:test'),crypto=require('node:crypto');
const ROOT=path.resolve(__dirname,'..'),card=JSON.parse(fs.readFileSync(path.join(ROOT,'最新角色卡/奥克赫斯.json'),'utf8'));
const input=JSON.parse(fs.readFileSync(path.join(__dirname,'inputs/card-fields.json'),'utf8'));
const script=card.data.extensions.tavern_helper.scripts[0],sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const header=fs.readFileSync(path.join(__dirname,'test_foundation.cjs'),'utf8').split('async function runTests()')[0],holder={exports:{}};
new Function('require','__dirname','module',header+'\nmodule.exports={createSandbox};')(require,__dirname,holder);
function nativeSandbox(vars={},chatId='card-import',extend=()=>{}){
 const listeners=new Map(),prompts=new Map(),ctx={chatId,chat:[{is_user:false,is_system:false,mes:card.data.first_mes}],event_types:{GENERATION_STARTED:'GENERATION_STARTED',MESSAGE_RECEIVED:'MESSAGE_RECEIVED',MESSAGE_EDITED:'MESSAGE_EDITED',MESSAGE_DELETED:'MESSAGE_DELETED',MESSAGE_SWIPED:'MESSAGE_SWIPED',GENERATION_STOPPED:'GENERATION_STOPPED',CHAT_CHANGED:'CHAT_CHANGED'},setExtensionPrompt:(id,text)=>{prompts.set(id,text);return true}};
 const sb={console:{log(){},warn(){},error(){}},setTimeout,clearTimeout,setInterval,clearInterval,Date,encodeURIComponent,
  SillyTavern:{getContext:()=>ctx},getCurrentChatId:()=>ctx.chatId,tavern_events:ctx.event_types,
  getVariables:options=>{assert.equal(options.type,'chat');return{...vars}},replaceVariables:(next,options)=>{assert.equal(options.type,'chat');for(const k of Object.keys(vars))delete vars[k];Object.assign(vars,next);return true},
  eventOn:(name,fn)=>listeners.set(name,fn),eventRemoveListener:(name,fn)=>{if(listeners.get(name)===fn)listeners.delete(name)}};
 extend(sb,ctx);
 sb.globalThis=sb;vm.createContext(sb);vm.runInContext(script.content,sb,{filename:'card-embedded-script.js'});return{sb,ctx,vars,listeners,prompts};
}
function display(text){for(const rule of card.data.extensions.regex_scripts){if(!rule.markdownOnly)continue;const [,pattern,flags]=rule.findRegex.match(/^\/([\s\S]*)\/([gimsuy]*)$/);text=text.replace(new RegExp(pattern,flags),rule.replaceString)}return text}
test('V2 card contains the thirty-four clean standard lore entries, characters and opening with confirmed geography corrections',()=>{
 assert.equal(card.spec,'chara_card_v2');assert.equal(card.spec_version,'2.0');assert.equal(card.data.name,input.fields.name);
 const entries=card.data.character_book.entries;assert.equal(entries.length,34);assert.equal(new Set(entries.map(e=>e.id)).size,34);
 assert.equal(fs.readFileSync(path.join(ROOT,'最新角色卡/奥克赫斯.json'),'utf8'),fs.readFileSync(path.join(ROOT,'../dist/奥克赫斯.json'),'utf8'));
 const banned=['极其','极度','彻底','臣服','献祭','近乎','近乎于','绝对','尽数','不可或缺','顺从','终极','神坛'];
 for(const e of entries){assert(e.content.length>50);for(const b of banned)assert(!e.content.includes(b),`Banned word ${b} in entry ${e.comment}`);}
 for(const k of ['description','personality','scenario','first_mes','mes_example','system_prompt','post_history_instructions']){
  for(const b of banned)assert(!(card.data[k]||'').includes(b),`Banned word ${b} in card.${k}`);
 }
 assert(card.data.character_book.token_budget>=8000,'Worldbook token_budget must accommodate constant + multi-character entries');
 assert(!/恶龙|古龙|真身/.test(card.data.character_book.description||''),'Worldbook description must stay spoiler-free');
 for(const e of entries)assert(!/恶龙|古龙阴谋|假借据|逼婚|乔装流亡|山庄幽禁|平叛凯旋|家产纠纷|胁迫筹码|翻案|断炊危机|\bV\s*阶宗师|毒舌|炸毛|傲娇/.test(e.content),`Static base worldbook entry must stay spoiler-free & clean: ${e.comment}`);
 assert(!card.data.personality.includes('迟钝'),'Player personality must stay neutral for user immersion');
 assert(card.data.description.includes('艾琳尚未抵镇'),'Description must not place Eileen at manor on Day 1');
 assert(card.data.mes_example.includes('古兰：[neutral]“别走得太远。”'),'mes_example must demonstrate standard bubble line format');
 const sbBan=holder.exports.createSandbox();
 for(const ev of sbBan.OKH_APP_DATA.EVENTS){
  const t=typeof ev.text==='string'?ev.text:String(ev.text||'');
  for(const b of banned)assert(!t.includes(b),`Banned word ${b} in event ${ev.id}`);
  for(const [ok,ov]of Object.entries(ev.outcomes||{})){
   const ot=typeof ov.text==='string'?ov.text:String(ov.text||'');
   for(const b of banned)assert(!ot.includes(b),`Banned word ${b} in outcome ${ev.id}.${ok}`);
  }
 }
 for(const tg of Object.values(sbBan.OKH_APP_TAGS.catalog)){
  for(const b of banned)assert(!(tg.desc||'').includes(b),`Banned word ${b} in tag ${tg.id}`);
 }
 assert.equal(entries.filter(e=>e.constant).length,5);
 assert.equal(entries.filter(e=>!e.constant).length,29);
 assert(entries.some(e=>e.constant && e.comment==='群像演出·多人话轮与互动调度' && e.extensions.depth===2));
 for(const key of ['mes_example','personality','scenario','alternate_greetings'])assert.deepEqual(card.data[key],input.fields[key]);
 assert(card.data.first_mes.includes('古兰：“今晚只能走到这里'));
 assert(card.data.first_mes.includes('<time elapsed="0" end="1日18:00" />'));
 assert(card.data.extensions.regex_scripts.some(r=>r.id==='okh-dialogue-bubble'));
 assert(card.data.description.includes('<room'));assert(card.data.description.includes('<economy'));assert(!card.data.description.includes('<injury'));
 assert.match(input.source_card_sha256,/^[a-f0-9]{64}$/);
 assert.equal(card.data.extensions.okh_build.source_card_sha256,input.source_card_sha256);
});
test('the character extension contains exactly one enabled native Tavern Helper script identical to the current standalone build',()=>{
 const helper=card.data.extensions.tavern_helper;assert.deepEqual(helper.variables,{});assert.equal(helper.scripts.length,1);
 assert.equal(script.type,'script');assert.equal(script.enabled,true);assert.equal(script.id,'okh-complete-autostart');assert.equal(script.button.enabled,false);
 assert.equal(script.content,fs.readFileSync(path.join(ROOT,'dist/okh_complete_autostart.js'),'utf8'));
 assert.equal(script.content,fs.readFileSync(path.join(ROOT,'../dist/okh_complete_autostart.js'),'utf8'));
 assert.equal(card.data.extensions.okh_build.runtime_sha256,sha(script.content));assert(!script.content.includes('__OKH_MAP_REGION__'));
 assert.equal(JSON.parse(JSON.stringify(card)).data.extensions.tavern_helper.scripts[0].content,script.content);
});

function withChatWorldbooks(sb, ctx) {
 const books = new Map(), bindings = new Map();
 Object.assign(sb, {
  getWorldbookNames: () => [...books.keys()],
  getChatWorldbookName: chat => {
   assert.equal(chat, 'current');
   return bindings.get(ctx.chatId) || null;
  },
  createWorldbook: async (name, entries) => {
   if (books.has(name)) return false;
   books.set(name, structuredClone(entries));
   return true;
  },
  getWorldbook: async name => structuredClone(books.get(name)),
  replaceWorldbook: async (name, entries) => {
   assert(books.has(name));
   books.set(name, structuredClone(entries));
  },
  rebindChatWorldbook: async (chat, name) => {
   assert.equal(chat, 'current');
   assert(name === null || books.has(name));
   bindings.set(ctx.chatId, name);
  },
  testBooks: books, testBindings: bindings
 });
}

const edArchive = '<角色档案_古龙艾德_';
async function queueReveal(sb) {
 const world = sb.OKH_APP.world();
 Object.assign(world.flags, { arrived_oakhaven: true, ed_joined: true });
 Object.assign(world.npcs.gulan.values, { blood_density: 100, affection: 95 });
 world.npcs.ed.values.patience = 1;
 await sb.OKH_APP.save(world, { debug: true });
 await sb.OKH_APP.step(0);
 const waiting = sb.OKH_APP.world();
 assert(!waiting.flags.ed_revealed);
 const preReveal = await sb.OKH_APP.beforeGeneration();
 assert(!preReveal.text.includes(edArchive));
 assert(!preReveal.ids.some(id => id.includes('ed_showdown_')));
 await sb.OKH_APP.cancelGeneration();
 const ready = sb.OKH_APP.world();
 ready.npcs.ed.values.patience = 0;
 await sb.OKH_APP.save(ready, { debug: true });
 await sb.OKH_APP.step(0);
 const next = sb.OKH_APP.world();
 assert.equal(next.flags.ed_revealed, true);
 const reveal = next.bg.queue.find(event => event.definitionId === 'ed_showdown_good');
 assert.equal(reveal?.status, 'pending');
 return reveal.id;
}

async function deliverReveal(sb, ctx, listeners, revealId) {
 const batch = await sb.OKH_APP.beforeGeneration();
 assert(batch.ids.includes(revealId));
 assert(!batch.text.includes(edArchive));
 ctx.chat.push({ is_user: true, mes: '我留在古兰身边。' });
 ctx.chat.push({ is_user: false, mes: '<content>艾德显露真身。</content><status_bar><time elapsed="0" /><reveal_delivered id="ed_showdown_good" /></status_bar>' });
 await listeners.get('MESSAGE_RECEIVED')(ctx.chat.length - 1);
 assert.equal(sb.OKH_APP.world().bg.queue.find(event => event.id === revealId)?.status, 'delivered');
}

test('deferred worldbook entries follow the delivered reveal, chat scope and reply rollback',async()=>{
 const {sb,ctx,listeners}=nativeSandbox({}, 'ed-reveal', withChatWorldbooks);
 const dragonEntriesFor = chatId => {
  const b = sb.testBindings.get(chatId);
  return b ? (sb.testBooks.get(b) || []).filter(entry => entry.content.startsWith(edArchive)) : [];
 };
 try {
  await sb.OKH_CARD_READY;
  assert(!card.data.character_book.entries.some(entry => entry.content.includes(edArchive)));
  const revealId = await queueReveal(sb);
  assert.equal(dragonEntriesFor(ctx.chatId).length, 0);
  const abandoned = await sb.OKH_APP.beforeGeneration();
  assert(abandoned.ids.includes(revealId));
  await listeners.get('GENERATION_STOPPED')();
  assert.equal(dragonEntriesFor(ctx.chatId).length, 0);
  await deliverReveal(sb, ctx, listeners, revealId);
  const firstChat = ctx.chatId;
  const name = sb.testBindings.get(firstChat);
  const entries = sb.testBooks.get(name);
  const dragonEntries = entries.filter(entry => entry.content.startsWith(edArchive));
  assert.deepEqual(dragonEntries.map(entry => [entry.name, entry.strategy.type, entry.position.depth, entry.position.order]), [
   ['角色心智·古龙艾德', 'constant', 4, 262],
   ['角色全案·古龙艾德', 'constant', 6, 263]
  ]);
  assert(!(await sb.OKH_APP.beforeGeneration()).text.includes(edArchive));
  await sb.OKH_APP.cancelGeneration();
  assert.equal(sb.testBooks.get(name), entries);

  // A copied chat can inherit a binding but has its own save.
  const messages = ctx.chat;
  ctx.chatId = 'ed-reveal-fork';
  ctx.chat = [messages[0]];
  sb.testBindings.set(ctx.chatId, name);
  await listeners.get('CHAT_CHANGED')();
  assert.equal(sb.testBindings.get(ctx.chatId), null);
  assert.equal(sb.testBooks.get(name), entries);
  ctx.chatId = firstChat;
  ctx.chat = messages;
  await listeners.get('CHAT_CHANGED')();
  assert.equal(sb.testBindings.get(firstChat), name);

  const replacement = await sb.OKH_APP.beforeGeneration({ type: 'regenerate', replaceIndex: 2 });
  assert(replacement.ids.includes(revealId));
  assert(!replacement.text.includes(edArchive));
  assert.equal(dragonEntriesFor(firstChat).length, 0);
  await sb.OKH_APP.cancelGeneration();
  assert.equal(sb.testBindings.get(firstChat), name);
  ctx.chat.pop();
  await listeners.get('MESSAGE_DELETED')();
  assert.equal(dragonEntriesFor(firstChat).length, 0);
  assert.equal(sb.OKH_APP.world().bg.queue.find(event => event.id === revealId)?.status, 'pending');
 } finally {
  await sb.OKH_APP.stop();
 }
});

test('existing user chat worldbooks are preserved and the gated prompt supplies the revealed archive',async()=>{
 const {sb,ctx,listeners}=nativeSandbox({}, 'ed-custom-book', (sandbox, context) => {
  withChatWorldbooks(sandbox, context);
  sandbox.testBooks.set('我的世界书', []);
  sandbox.testBindings.set(context.chatId, '我的世界书');
 });
 try {
  await sb.OKH_CARD_READY;
  const revealId = await queueReveal(sb);
  await deliverReveal(sb, ctx, listeners, revealId);
  const next = await sb.OKH_APP.beforeGeneration();
  assert(next.text.includes(edArchive + '心智姿态>'));
  assert(next.text.includes(edArchive + '基础档案>'));
  assert.equal(sb.testBindings.get(ctx.chatId), '我的世界书');
  assert.equal(sb.testBooks.size, 1);
  assert.equal(sb.testBooks.get('我的世界书').length, 0);
 } finally {
  await sb.OKH_APP.stop();
 }
});

test('the finale remains private until its own batch produces a verified reveal reply',async()=>{
 const {sb,ctx,listeners}=nativeSandbox({}, 'ed-reveal-delivery', withChatWorldbooks);
 const reply = async text => {
  ctx.chat.push({ is_user: true, mes: '继续。' }, { is_user: false, mes: text });
  await listeners.get('MESSAGE_RECEIVED')(ctx.chat.length - 1);
 };
 const summary = '【终局·真血自立】';
 const proof = '<reveal_delivered id="ed_showdown_good" />';
 const revealText = '<content>艾德显露真身。</content>';
 const withStatus = (text, marker = '') => text + '<status_bar><time elapsed="0" />' + marker + '</status_bar>';
 try {
  await sb.OKH_CARD_READY;
  const revealId = await queueReveal(sb);
  const waiting = sb.OKH_APP.world();
  const backlog = Array.from({length:8}, (_, i) => ({
   id:'queued-'+i, definitionId:'queued-'+i, kind:'event', mode:'result',
   status:'pending', text:'早先发生的事件', at:waiting.timeMin, npcId:null
  }));
  waiting.bg.queue.unshift(...backlog);
  await sb.OKH_APP.save(waiting,{debug:true});

  const pending = () => sb.OKH_APP.world().bg.queue.find(event => event.id === revealId)?.status;
  const beforeReveal = await sb.OKH_APP.beforeGeneration();
  assert(!beforeReveal.ids.includes(revealId));
  assert(!beforeReveal.text.includes(summary));
  assert(!beforeReveal.text.includes('【幕后真身揭晓设定】'));
  assert(!beforeReveal.text.includes(proof));
  await reply(withStatus(revealText, proof));
  assert.equal(pending(), 'pending');
  assert.equal((sb.testBindings.get(ctx.chatId) ? sb.testBooks.get(sb.testBindings.get(ctx.chatId)).filter(e => e.content.startsWith(edArchive)).length : 0), 0);
  assert(sb.OKH_APP.world().bg.queue.filter(event=>event.id.startsWith('queued-'))
   .every(event=>event.status==='delivered'));

  for (const incomplete of [
   withStatus(revealText),
   withStatus('<content>爱德抬头望向巨龙。</content>', proof),
   withStatus('<content>爱德尚未显露真身。</content>', proof),
   withStatus(revealText, '<reveal_delivered id="ed_showdown_dark" />')
  ]) {
   const batch = await sb.OKH_APP.beforeGeneration();
   assert(batch.ids.includes(revealId));
   assert(batch.text.includes(proof));
   assert(!batch.text.includes(summary));
   await reply(incomplete);
   assert.equal(pending(), 'pending');
   assert.equal((sb.testBindings.get(ctx.chatId) ? sb.testBooks.get(sb.testBindings.get(ctx.chatId)).filter(e => e.content.startsWith(edArchive)).length : 0), 0);
  }
  await sb.OKH_APP.beforeGeneration();
  await reply(withStatus(revealText, proof));
  assert.equal(pending(), 'delivered');
  const book = sb.testBindings.get(ctx.chatId);
  assert.equal(sb.testBooks.get(book).filter(e => e.content.startsWith(edArchive)).length, 2);
  assert((await sb.OKH_APP.beforeGeneration()).text.includes(summary));
  await sb.OKH_APP.cancelGeneration();

  // Editing an earlier reply preserves the matching saved reveal proof.
  ctx.chat[1].mes = '我望向旅店门口。';
  await listeners.get('MESSAGE_EDITED')();
  assert.equal(pending(), 'delivered');
  assert.equal(sb.testBindings.get(ctx.chatId), book);
  const savedProof = sb.OKH_APP.W.readEnvelope().history.find(record => record.revealProof);
  assert.equal(savedProof.chatIndex, ctx.chat.length - 1);
  // Editing the confirmed reply into a different scene withdraws that proof.
  ctx.chat.at(-1).mes = withStatus('<content>爱德走过窗边。</content>', proof);
  await listeners.get('MESSAGE_EDITED')();
  assert.equal(pending(), 'pending');
  assert.equal(sb.testBindings.get(ctx.chatId), null);
 } finally {
  await sb.OKH_APP.stop();
 }
});
test('an older save corrects a pending curfew mistakenly issued after the purge',async()=>{
 const {sb}=nativeSandbox();
 try {
  await sb.OKH_CARD_READY;
  const world = sb.OKH_APP.world();
  Object.assign(world.flags, { arrived_oakhaven:true, baron_purged:true, road_blocked:true,
   curfew_active:true, grand_tier_3:true });
  const entry = (id, text) => ({ id, definitionId:id, kind:'event', mode:'result', text,
   npcId:null, at:world.timeMin, status:'pending' });
  world.bg.queue.push(entry('eileen_lancaster_purge', '雷蒙德已经伏诛。'),
   entry('ed_grand_stage_3', '峡谷塌方，雷蒙德领主下令全城宵禁。'));
  await sb.OKH_APP.save(world,{debug:true});
  const repaired = sb.OKH_APP.world();
  assert.equal(repaired.flags.curfew_active,false);
  assert.equal(repaired.flags.road_blocked,true);
  const batch = await sb.OKH_APP.beforeGeneration();
  assert(batch.ids.includes('ed_grand_stage_3'));
  assert.match(batch.text,/峡谷官道因塌方中断/);
  assert.doesNotMatch(batch.text,/雷蒙德领主下令|全城宵禁/);
 } finally {
  await sb.OKH_APP.stop();
 }
});

test('all four map views, parchment and font are embedded byte-for-byte with their license',()=>{
 const assets=card.data.extensions.okh_build.assets;
 assert.deepEqual(Object.keys(assets),['region','town','ground','upper','journal','ink']);
 for(const [id,asset]of Object.entries(assets)){const bytes=fs.readFileSync(path.join(ROOT,asset.path));assert.equal(asset.sha256,sha(bytes));assert(script.content.includes('data:'+(id==='ink'?'font/woff':'image/webp')+';base64,'+bytes.toString('base64')),id)}
 assert(card.data.extensions.okh_build.licenses['map-ink.woff'].includes('SIL OPEN FONT LICENSE'));
});
test('display-only regexes hide complete, repeated and streaming receipts without adding a second HUD or changing raw messages',()=>{
 const promptTrimmer=card.data.extensions.regex_scripts.find(r=>r.id==='okh-prompt-trim-old-status');
 assert(promptTrimmer,'card must include old status_bar prompt trimmer');
 assert.equal(promptTrimmer.disabled,false);assert.equal(promptTrimmer.promptOnly,true);assert.equal(promptTrimmer.markdownOnly,false);assert.equal(promptTrimmer.runOnEdit,false);assert.equal(promptTrimmer.minDepth,6);assert.deepEqual(promptTrimmer.placement,[2]);
 for(const rule of card.data.extensions.regex_scripts.filter(r=>r.id!=='okh-prompt-trim-old-status')){assert.equal(rule.disabled,false);assert.equal(rule.markdownOnly,true);assert.equal(rule.promptOnly,false);assert.deepEqual(rule.placement,[2]);assert.equal(rule.runOnEdit,true)}
 for(const tail of ['<status_bar><time elapsed="5"/></status_bar>','<status_bar><time elapsed="5"/></status_bar><status_bar><time elapsed="10"/></status_bar>','<status_bar><time elapsed="5"','<STATUS_BAR>unfinished','```xml\n<status_bar><time elapsed="5"/></status_bar>\n```']){
  const raw='<content>正文。</content>\n'+tail,out=display(raw);assert(out.includes('正文。'));assert(!/<\/?(?:status_bar|content)\b/i.test(out));assert(!out.includes('```'));assert(!out.includes('data-okh-hud'));assert(raw.includes(tail));
 }
 const cotRaw='<thinking>记住要在最后输出 <status_bar> 块</thinking>\n<content>正文还在。</content>\n<status_bar><time elapsed="5"/></status_bar>\n<twintail>小剧场保留。</twintail>';
 const cotDisplayed=display(cotRaw);
 assert(cotDisplayed.includes('正文还在。') && cotDisplayed.includes('小剧场保留。'), 'Unclosed <status_bar> mention inside <thinking> must never swallow story or twintail prose');
 assert(!/<status_bar><time/i.test(cotDisplayed), 'Real trailing status_bar is still hidden');
 const trimMatch=/^\/([\s\S]+)\/([gimsuy]*)$/.exec(promptTrimmer.findRegex);
 const trimRe=new RegExp(trimMatch[1],trimMatch[2]);
 const cotTrimmed=cotRaw.replace(trimRe,promptTrimmer.replaceString);
 assert(cotTrimmed.includes('正文还在。') && cotTrimmed.includes('小剧场保留。') && !/<status_bar><time/i.test(cotTrimmed), 'Prompt trimmer preserves story across <thinking> mention');
 const taRaw='<ta_plan>结尾记得写 <status_bar> 记账</ta_plan>\n<ta_zh>双马尾正文保留。</ta_zh>\n<status_bar><time elapsed="5"/></status_bar>';
 const taDisplayed=display(taRaw);
 assert(taDisplayed.includes('双马尾正文保留。') && !/<status_bar><time/i.test(taDisplayed), 'Unclosed <status_bar> mention inside <ta_plan> preserves <ta_zh> prose');
 assert(!'正文。\n```xml\n<status_bar><time elapsed="5"/></status_bar>\n```'.replace(trimRe,promptTrimmer.replaceString).includes('```'), 'Prompt trimmer also strips enclosing code fence');
 const dlgSample=display('<content>妮丝：[smirk]“跟紧了！”\n酒保：“两杯黑啤。”\n他：“快走。”\n有人：「那边有光！」\n古兰沉声道：“先别动。”\n酒保笑着说：“里边请。”\n木牌上写着：“禁止入内。”\n本轮构思：“先让妮丝接话”</content>');
 assert(dlgSample.includes('data-okh-speaker="妮丝"') && dlgSample.includes('data-okh-face="smirk"'), 'Named character renders bubble with face');
 assert(dlgSample.includes('data-okh-speaker="酒保"'), 'Valid passerby title renders bubble');
 for (const fake of ['他','有人','古兰沉声道','酒保笑着说','木牌上写着','本轮构思']) {
  assert(!dlgSample.includes('data-okh-speaker="'+fake+'"'), 'Non-speaker prefix must not misrender as bubble: '+fake);
 }
});
test('avatar forms follow settled character stages, route and confirmed duty',async()=>{
 const {sb}=nativeSandbox();
 try{
  await sb.OKH_CARD_READY;
  const {formsFor}=sb.OKH_BUBBLE_SIDE,world=sb.OKH_APP.world(),{aurora,isna,gulan,nise,eileen,cecilia}=world.npcs;
  const forms=()=>JSON.parse(JSON.stringify(formsFor(world)));
  isna.flags.captured_orc=true;isna.flags.isna_fallen_labyrinth=true;
  gulan.flags.gulan_final_fall_done=true;gulan.stage=2;nise.stage=2;eileen.stage=2;cecilia.stage=3;
  aurora.location='manor';aurora.flags.manor_service_active=true;
  assert.deepEqual(forms(),{},'A hint, temporary captivity or mere arrival at the manor leaked a form');
  aurora.flags.aurora_worked_manor_day=1;
  assert.deepEqual(forms(),{aurora:'maid'});
  aurora.location='inn';assert.deepEqual(forms(),{});
  aurora.location='manor';world.timeMin=5*1440;aurora.flags.aurora_worked_manor_day=6;
  assert.deepEqual(forms(),{},'Weekend off duty');
  aurora.stage=3;isna.flags.isna_fallen_orc=true;gulan.stage=3;nise.stage=3;eileen.stage=3;
  assert.deepEqual(forms(),{aurora:'fallen',isna:'fallen',gulan:'fallen',nise:'fallen',eileen:'fallen'});
 }finally{await sb.OKH_APP.stop()}
});
test('dialogue forms survive the checkpoint window and prune with restored replies',async()=>{
 const {sb,ctx}=nativeSandbox();
 try{
  await sb.OKH_CARD_READY;
  const app=sb.OKH_APP,key=index=>'reply:'+ctx.chatId+':'+index;
  const reply=async()=>{
   ctx.chat.push({is_user:false,is_system:false,mes:'伊丝娜：[smile]“我知道了。”\n<status_bar><time elapsed="0"/></status_bar>'});
   await app.onMessage(ctx.chat.length-1);
  };
  await reply();
  const world=app.world();world.npcs.isna.flags.isna_fallen_orc=true;
  await app.save(world,{debug:true});
  for(let i=0;i<=app.W.historyLimit();i++)await reply();
  const last=ctx.chat.length-1;
  const before=app.W.dialogueForms();
  assert.equal(Object.hasOwn(before,key(1)),true);
  assert.equal(before[key(1)].isna,undefined);
  assert.equal(before[key(2)].isna,'fallen');
  assert.equal(app.W.readEnvelope().history.some(record=>record.id===key(2)),false);
  await app.restore(key(last));
  const restored=app.W.dialogueForms();
  assert.equal(Object.hasOwn(restored,key(last)),false);
  assert.equal(restored[key(2)].isna,'fallen');
 }finally{await sb.OKH_APP.stop()}
});
test('the preserved opening and example parse against the bundled clock, locations and current receipt grammar',()=>{
 const sb=holder.exports.createSandbox(),cfg=sb.OKH_APP_CONFIG.buildConfig();
 for(const [id,text]of [['opening',card.data.first_mes],['example',card.data.mes_example.split('{{char}}: ')[1]]]){
  const w=sb.OKHBackground.init(sb.OKH_APP_CONFIG.buildInitialWorld(),cfg),parsed=sb.OKH_APP_PARSE.parseStatusBar(text);
  const end=w.timeMin+parsed.elapsed;assert.equal(parsed.endMin,end);
  const front=sb.OKH_APP_PARSE.buildFront(text,end,w,{config:cfg,locations:sb.OKH_APP_CONFIG.LOCATIONS,canMove:cfg.canMove});assert.equal(front.diagnostics.length,0);
  const next=sb.OKHBackground.advance(w,{id,revision:'r1',toMin:end,interactingIds:front.interactingIds,front},cfg).state;
  assert.equal(next.playerLocation,'wilds');assert.equal(next.flags.arrived_oakhaven,false);assert.equal(next.npcs.ed.monitored,false);
 }
});
test('imported card autostarts through native helper APIs, processes greeting once, and preserves progress on a fresh script context',async()=>{
 const first=nativeSandbox();let second;
 try{
  await first.sb.OKH_CARD_READY;assert(first.listeners.has('GENERATION_STARTED'));assert(first.listeners.has('MESSAGE_RECEIVED'));
  const app=first.sb.OKH_APP;assert.equal(app.info().coreVersion,'2.1.1');assert.equal(app.world().timeMin,1080);assert.equal(app.world().npcs.ed.monitored,false);
  const once=JSON.stringify(app.world());await first.listeners.get('MESSAGE_RECEIVED')(0);assert.equal(JSON.stringify(app.world()),once);
  await app.step(10);const progressed=JSON.stringify(app.world());await app.stop();second=nativeSandbox(first.vars);await second.sb.OKH_CARD_READY;
  assert.equal(JSON.stringify(second.sb.OKH_APP.world()),progressed);
 }finally{await first.sb.OKH_APP.stop();if(second)await second.sb.OKH_APP.stop()}
});
test('character script waits for chat allocation before creating a save',async()=>{
 const h=nativeSandbox({},null);
 try{await new Promise(resolve=>setImmediate(resolve));assert.equal(Object.keys(h.vars).length,0);h.ctx.chatId='card-import';await h.sb.OKH_CARD_READY;assert.equal(h.sb.OKH_APP.world().timeMin,1080)}finally{await h.sb.OKH_APP.stop()}
});
test('compiled card description retains combat_temper contract and creator_notes tracks current version',()=>{
 assert(card.data.description.includes('【实战磨砺】') && card.data.description.includes('<combat_temper'), 'description must retain combat_temper contract');
 assert(!card.data.description.includes('【玩家伤情】'), 'legacy injury section remains stripped');
 assert(card.data.creator_notes.includes(card.data.character_version), 'creator_notes must track current character_version');
});

test('phased and 90-affection preinjected entries stay clean, swap across stages, and roll back cleanly',async()=>{
 const {extractPreinjectedPacks}=require('./build_worldbook.cjs');
 const packs=extractPreinjectedPacks();
 assert.equal(packs.length,59);
 const banned=['极其','极度','彻底','臣服','献祭','近乎','近乎于','绝对','尽数','不可或缺','顺从','终极','神坛','魔道','伯里'];
 for(const p of packs){
  for(const e of p.entries){
   assert(e.content.length>50,`Preinjected entry too short: ${e.name}`);
   for(const b of banned)assert(!e.content.includes(b),`Banned/legacy token ${b} in preinjected ${e.name}`);
  }
 }
 const {sb,ctx}=nativeSandbox({},'phased-wb',withChatWorldbooks);
 try{
  await sb.OKH_CARD_READY;
  assert.equal(sb.testBindings.get(ctx.chatId)||null,null,'Day-1 initial state must not bind any spoiler entries');
  assert.equal(sb.testBooks.size,0);

  const activeNames=()=>{
   const book=sb.testBindings.get(ctx.chatId);
   return book?(sb.testBooks.get(book)||[]).map(e=>e.name):[];
  };

  // Nise Stage 1 -> mounts dealer entry as selective at depth 3
  let w=sb.OKH_APP.world();
  w.npcs.nise.stage=1;w.npcs.nise.values.gamble_debt=35;
  await sb.OKH_APP.save(w,{debug:true});await sb.OKH_APP_HOOK.refreshWorldbook();
  assert.deepEqual(activeNames(),['阶段态·妮丝·荷官隐瞒']);
  const bookName=sb.testBindings.get(ctx.chatId);
  const niseEntry=sb.testBooks.get(bookName)[0];
  assert.equal(niseEntry.strategy.type,'selective');
  assert.equal(niseEntry.position.depth,3);

  // Nise Stage 2 -> replaces dealer entry with secretary entry
  w=sb.OKH_APP.world();
  w.npcs.nise.stage=2;w.npcs.nise.values.gamble_debt=65;
  await sb.OKH_APP.save(w,{debug:true});await sb.OKH_APP_HOOK.refreshWorldbook();
  assert.deepEqual(activeNames(),['阶段态·妮丝·内室受制']);

  // Nise heist redemption + Gulan 90 bond + Ed town displacement
  w=sb.OKH_APP.world();
  w.npcs.nise.values.gamble_debt=0;w.npcs.nise.flags.nise_gamble_immune=true;
  w.tags.player.push('bond_gulan_90');
  w.flags.ed_permanently_joined=true;
  await sb.OKH_APP.save(w,{debug:true});await sb.OKH_APP_HOOK.refreshWorldbook();
  assert.deepEqual(activeNames().sort(),[
   '群像记忆·伊丝娜与妮丝·市井老手与小法师',
   '群像记忆·古兰与妮丝·劫后母女默契',
   '羁绊态·古兰·逆鳞相托',
   '阶段态·妮丝·劫后收敛',
   '阶段态·爱德·店铺家变'
  ].sort());

  // Resetting back to clean Day-1 state unbinds the managed chat worldbook
  w=sb.OKH_APP.world();
  w.npcs.nise.stage=0;w.npcs.nise.flags={};
  w.tags.player=w.tags.player.filter(t=>t!=='bond_gulan_90');
  w.flags.ed_permanently_joined=false;
  await sb.OKH_APP.save(w,{debug:true});await sb.OKH_APP_HOOK.refreshWorldbook();
  assert.equal(sb.testBindings.get(ctx.chatId),null);
 }finally{
  await sb.OKH_APP.stop();
 }
});

test('Direction A living-world overrides, prestige tiers, events, and dynamic Ed intel stay aligned',async()=>{
 const {sb,ctx}=nativeSandbox({},'living-world-a',withChatWorldbooks);
 try{
  await sb.OKH_CARD_READY;
  const activeNames=()=>{
   const book=sb.testBindings.get(ctx.chatId);
   return book?(sb.testBooks.get(book)||[]).map(e=>e.name):[];
  };

  // 1. Orc camp destroyed + Balak grudge + Silver guild rank
  let w=sb.OKH_APP.world();
  w.flags.arrived_oakhaven=true;
  w.flags.orc_camp_destroyed=true;
  w.playerLocation='casino';
  w.playerState.guild_merit=65;
  w.tags.player=['guild_silver','tag_balak_grudge'];
  await sb.OKH_APP.save(w,{debug:true});await sb.OKH_APP_HOOK.refreshWorldbook();
  let names=activeNames();
  assert(names.includes('世界态势·黑兽人营地焦土废墟'));
  assert(names.includes('世界态势·赌场账房失窃戒备'));
  assert(names.includes('声望变迁·白银小队市井认可'));
  assert(sb.OKH_APP_ADAPTER.buildLedger(w).includes('黑兽人前哨据点已遭夷平覆灭'));

  // Trigger balak_grudge_warning in casino
  let r=sb.OKHBackground.advance(w,{id:'lw-1',revision:'r1',toMin:w.timeMin+30},sb.OKH_APP_CONFIG.buildConfig());
  assert(r.state.flags.balak_grudge_warned===true,'balak_grudge_warning should fire in casino with tag_balak_grudge');

  // 2. Gold guild acclaim in inn + Master tier demeanor
  w=r.state;
  w.playerLocation='inn';
  w.playerState.guild_merit=125;
  w.playerState.tier=4;
  w.tags.player=['guild_gold','tag_balak_grudge'];
  await sb.OKH_APP.save(w,{debug:true});await sb.OKH_APP_HOOK.refreshWorldbook();
  names=activeNames();
  assert(!names.includes('声望变迁·白银小队市井认可'));
  assert(names.includes('声望变迁·黄金秘银边城劲旅'));
  assert(names.includes('声望变迁·主角四阶宗师威仪'));
  r=sb.OKHBackground.advance(w,{id:'lw-2',revision:'r1',toMin:w.timeMin+30},sb.OKH_APP_CONFIG.buildConfig());
  assert.equal(r.state.flags.squad_gold_acclaim_done,true);
  assert.equal(r.state.flags.inn_free_pass_today,true);

  // 3. Baron purged + barony granted + Ed intel pool has no stale Raymond patrol line
  w=r.state;
  w.flags.baron_purged=true;
  w.flags.player_barony_granted=true;
  w.npcs.ed.monitored=true;
  w.npcs.ed.flags.ed_intel_day=Math.floor(w.timeMin/1440)+1;
  await sb.OKH_APP.save(w,{debug:true});await sb.OKH_APP_HOOK.refreshWorldbook();
  names=activeNames();
  assert(names.includes('世界态势·领主山庄清算与附庸男爵'));
  assert(!names.includes('世界态势·领主山庄骑士团接管'));
  assert(names.includes('世界态势·金碧赌场失伞停摆'));
  assert(names.includes('世界态势·修道院拨款发还纾困'));
  assert(!names.includes('世界态势·赌场账房失窃戒备'));
  for(let d=1;d<=8;d++){
   w.timeMin=(d-1)*1440+720;
   w.npcs.ed.flags.ed_intel_day=d;
   const ledger=sb.OKH_APP_ADAPTER.buildLedger(w);
   assert(!ledger.includes('领主山庄巡逻队在工作日午后加紧盘查'),'Ed intel must not report stale Raymond patrol after baron_purged');
  }
 }finally{
  await sb.OKH_APP.stop();
 }
});

test('Direction A daily weather weights, 7-day town rhythms with crisis linkages, and inn fantasy menu rotation',async()=>{
 const {sb}=nativeSandbox({},'living-world-daily',withChatWorldbooks);
 try{
  await sb.OKH_CARD_READY;
  const w=sb.OKH_APP.world();
  w.flags.arrived_oakhaven=true;

  // 1. Weather weight distribution over 1000 days matches 45% / 25% / 15% / 15% within +-3% and is stable within same day
  const counts={'晴朗微风':0,'多云冷风':0,'阴雨湿寒':0,'荒原风沙与薄雾':0};
  for(let d=1;d<=1000;d++){
   w.timeMin=(d-1)*1440+480;
   const m=sb.OKH_APP_ADAPTER.buildLedger(w).match(/今日气象：([^（]+)（/);
   assert(m && Object.hasOwn(counts,m[1]),`Unexpected weather on day ${d}`);
   counts[m[1]]++;
  }
  assert(Math.abs(counts['晴朗微风']/1000-0.45)<0.03,`clear ratio=${counts['晴朗微风']/1000}`);
  assert(Math.abs(counts['多云冷风']/1000-0.25)<0.03,`cloudy ratio=${counts['多云冷风']/1000}`);
  assert(Math.abs(counts['阴雨湿寒']/1000-0.15)<0.03,`rain ratio=${counts['阴雨湿寒']/1000}`);
  assert(Math.abs(counts['荒原风沙与薄雾']/1000-0.15)<0.03,`fog ratio=${counts['荒原风沙与薄雾']/1000}`);

  w.timeMin=2*1440+480;
  const wMorn=sb.OKH_APP_ADAPTER.buildLedger(w).match(/今日气象：[^\n]+/)[0];
  w.timeMin=2*1440+1200;
  const wNight=sb.OKH_APP_ADAPTER.buildLedger(w).match(/今日气象：[^\n]+/)[0];
  assert.equal(wMorn,wNight,'Same-day weather must stay consistent across phases');

  // 2. Weekday town rhythms & crisis linkages
  // Wednesday (day 3) town afternoon: normal vs road_blocked
  w.playerLocation='town';w.timeMin=2*1440+720;
  assert(sb.OKH_APP_ADAPTER.buildLedger(w).includes('周三东境商队入城日'));
  w.flags.road_blocked=true;
  assert(sb.OKH_APP_ADAPTER.buildLedger(w).includes('周三商队空窗'));
  w.flags.road_blocked=false;

  // Friday (day 5) inn night: normal vs bloody_arena martial law
  w.playerLocation='inn';w.timeMin=4*1440+1200;
  assert(sb.OKH_APP_ADAPTER.buildLedger(w).includes('周五麦酒夜'));
  w.flags.bloody_arena=true;w.flags.bloodyArenaDay=3;
  assert(sb.OKH_APP_ADAPTER.buildLedger(w).includes('周五冷清酒夜'));
  w.flags.bloody_arena=false;

  // Saturday (day 6) town afternoon: normal vs grand_tier_2
  w.playerLocation='town';w.timeMin=5*1440+720;
  assert(sb.OKH_APP_ADAPTER.buildLedger(w).includes('周六周末大集'));
  w.flags.grand_tier_2=true;
  assert(sb.OKH_APP_ADAPTER.buildLedger(w).includes('周六冷落集市'));
  w.flags.grand_tier_2=false;

  // Sunday (day 7) church morning: normal vs baron_purged
  w.playerLocation='church';w.timeMin=6*1440+480;
  assert(sb.OKH_APP_ADAPTER.buildLedger(w).includes('修道院向贫民加派热粥'));
  w.flags.baron_purged=true;
  assert(sb.OKH_APP_ADAPTER.buildLedger(w).includes('被截留粮药发还后'));
  w.flags.baron_purged=false;

  // 3. 7-day Western Fantasy tavern menu rotation & arrears degradation
  w.playerLocation='inn';
  const breakfasts=new Set(),dinners=new Set();
  for(let d=1;d<=7;d++){
   w.timeMin=(d-1)*1440+480;
   const bm=sb.OKH_APP_ADAPTER.buildLedger(w).match(/旅店今日早餐：[^\n]+/);
   assert(bm,`Missing breakfast on day ${d}`);
   breakfasts.add(bm[0]);
   w.timeMin=(d-1)*1440+1200;
   const dm=sb.OKH_APP_ADAPTER.buildLedger(w).match(/旅店今晚热菜：[^\n]+/);
   assert(dm,`Missing dinner on day ${d}`);
   dinners.add(dm[0]);
  }
  assert.equal(breakfasts.size,7,'7 distinct breakfasts across the week');
  assert.equal(dinners.size,7,'7 distinct dinners across the week');
  w.timeMin=720;
  assert(!sb.OKH_APP_ADAPTER.buildLedger(w).includes('旅店今日早餐'));
  w.flags.inn_arrears=true;w.timeMin=1200;
  assert(sb.OKH_APP_ADAPTER.buildLedger(w).includes('欠账简餐'));
 }finally{
  await sb.OKH_APP.stop();
 }
});

test('Direction B post-event growth cards, mutually exclusive affection cutoffs, and milestone events work cleanly',async()=>{
 const {sb,ctx}=nativeSandbox({},'char-growth-b',withChatWorldbooks);
 try{
  await sb.OKH_CARD_READY;
  const activeNames=()=>{
   const book=sb.testBindings.get(ctx.chatId);
   return book?(sb.testBooks.get(book)||[]).map(e=>e.name):[];
  };

  // 1. Cecilia affection cutoffs: 20 (none) -> 45 (40) -> 75 (70, replaces 40) -> 95 (90, replaces 70) -> stage 3 (unmounts)
  let w=sb.OKH_APP.world();
  w.flags.arrived_oakhaven=true;
  w.npcs.cecilia.values.affection=45;
  await sb.OKH_APP.save(w,{debug:true});await sb.OKH_APP_HOOK.refreshWorldbook();
  let names=activeNames();
  assert(names.includes('好感态·塞西莉亚·40友好信赖'));
  assert(!names.includes('好感态·塞西莉亚·70亲密撕扯'));

  w=sb.OKH_APP.world();w.npcs.cecilia.values.affection=75;
  await sb.OKH_APP.save(w,{debug:true});await sb.OKH_APP_HOOK.refreshWorldbook();
  names=activeNames();
  assert(!names.includes('好感态·塞西莉亚·40友好信赖'));
  assert(names.includes('好感态·塞西莉亚·70亲密撕扯'));

  w=sb.OKH_APP.world();w.npcs.cecilia.values.affection=95;
  await sb.OKH_APP.save(w,{debug:true});await sb.OKH_APP_HOOK.refreshWorldbook();
  names=activeNames();
  assert(!names.includes('好感态·塞西莉亚·70亲密撕扯'));
  assert(names.includes('好感态·塞西莉亚·90爱恋托付'));

  w=sb.OKH_APP.world();w.npcs.cecilia.stage=3;
  await sb.OKH_APP.save(w,{debug:true});await sb.OKH_APP_HOOK.refreshWorldbook();
  names=activeNames();
  assert(!names.includes('好感态·塞西莉亚·90爱恋托付'),'Fallen stage 3 must unmount affection cutoff cards');

  // 2. Isna 70 cutoff hands off cleanly to bond_isna_90 + cleansed growth
  w=sb.OKH_APP.world();
  w.npcs.isna.values.affection=75;w.npcs.isna.flags.isnaMudSealCleared=true;
  await sb.OKH_APP.save(w,{debug:true});await sb.OKH_APP_HOOK.refreshWorldbook();
  names=activeNames();
  assert(names.includes('好感态·伊丝娜·70亲密试探'));
  assert(names.includes('成长态·伊丝娜·血契初愈'));

  w=sb.OKH_APP.world();w.tags.player.push('bond_isna_90');
  await sb.OKH_APP.save(w,{debug:true});await sb.OKH_APP_HOOK.refreshWorldbook();
  names=activeNames();
  assert(!names.includes('好感态·伊丝娜·70亲密试探'),'bond_isna_90 replaces 70 cutoff without overlap');
  assert(names.includes('羁绊态·伊丝娜·双坠定情'));

  // 3. Gulan master acknowledgement & Aurora new chapter events + growth cards
  w=sb.OKH_APP.world();
  w.playerLocation='inn';
  w.playerState.tier=4;
  w.npcs.gulan.location='inn';w.npcs.gulan.stage=0;
  w.npcs.aurora.location='inn';w.npcs.aurora.stage=0;w.npcs.aurora.flags.aurora_left_manor=true;
  w.tags.aurora=['trait_timid_yield'];
  await sb.OKH_APP.save(w,{debug:true});await sb.OKH_APP_HOOK.refreshWorldbook();
  names=activeNames();
  assert(names.includes('成长态·古兰·同阶并肩'));
  assert(names.includes('成长态·奥萝拉·离庄自立'));

  const res=sb.OKHBackground.advance(w,{id:'gb-1',revision:'r1',toMin:w.timeMin+30},sb.OKH_APP_CONFIG.buildConfig());
  assert.equal(res.state.npcs.gulan.flags.gulan_master_ack_done,true);
  assert.equal(res.state.npcs.aurora.flags.aurora_new_chapter_done,true);
  assert(!(res.state.tags.aurora||[]).includes('trait_timid_yield'),'aurora_new_chapter should remove trait_timid_yield');
 }finally{
  await sb.OKH_APP.stop();
 }
});

test('Step 1 A+B audit hardening: exited/crisis guards, fallbackKeysOnly, underground weather, event collision & prose purity',async()=>{
 const {extractPreinjectedPacks}=require('./build_worldbook.cjs');
 const packs=extractPreinjectedPacks();
 const disallowed=[
  '极其','极度','彻底','臣服','献祭','近乎','近乎于','绝对','尽数','不可或缺','顺从','终极','神坛',
  '魔道','法相','伯里','傲娇','毒舌','炸毛','瓷娃娃','找回场子','武道定力','吐司','麦棍'
 ];
 for(const p of packs){
  for(const e of p.entries){
   for(const bad of disallowed){
    assert(!e.content.includes(bad),`Disallowed token "${bad}" found in preinjected entry ${p.id}:${e.name}`);
   }
  }
 }

 const {sb,ctx}=nativeSandbox({},'ab-audit-hardening',withChatWorldbooks);
 try{
  await sb.OKH_CARD_READY;
  const activeNames=()=>{
   const book=sb.testBindings.get(ctx.chatId);
   return book?(sb.testBooks.get(book)||[]).map(e=>e.name):[];
  };

  // 1. Exited / fled / betrothed deduplication guards
  let w=sb.OKH_APP.world();
  w.flags.arrived_oakhaven=true;
  w.npcs.nise.flags.nise_gamble_immune=true;
  w.npcs.nise.flags.nise_fled_casino=true;
  w.flags.baron_purged=true;
  w.npcs.eileen.monitored=true;
  w.npcs.eileen.values.affection=75;
  w.npcs.isna.values.affection=75;
  w.npcs.isna.flags.isnaMudSealCleared=true;
  await sb.OKH_APP.save(w,{debug:true});await sb.OKH_APP_HOOK.refreshWorldbook();
  let names=activeNames();
  assert(!names.includes('阶段态·妮丝·劫后收敛'),'Fled Nise must not mount redeemed pack');
  assert(names.includes('阶段态·艾琳·平叛凯旋'));
  assert(names.includes('好感态·艾琳·70亲密动心'));
  assert(names.includes('好感态·伊丝娜·70亲密试探'));
  assert(names.includes('成长态·伊丝娜·血契初愈'));

  w=sb.OKH_APP.world();
  w.flags.player_barony_granted=true;
  w.npcs.eileen.flags.eileen_betrothed=true;
  await sb.OKH_APP.save(w,{debug:true});await sb.OKH_APP_HOOK.refreshWorldbook();
  names=activeNames();
  assert(!names.includes('阶段态·艾琳·平叛凯旋'),'Betrothed partner card cleanly replaces generic purge triumph');
  assert(names.includes('成长态·艾琳·婚约共理'));

  w=sb.OKH_APP.world();
  w.npcs.eileen.flags.eileen_returned_capital=true;
  w.npcs.isna.flags.isna_captured_ed=true;
  await sb.OKH_APP.save(w,{debug:true});await sb.OKH_APP_HOOK.refreshWorldbook();
  names=activeNames();
  assert(!names.includes('成长态·艾琳·婚约共理') && !names.includes('好感态·艾琳·70亲密动心'),'Returned-to-capital Eileen must unmount active packs');
  assert(!names.includes('好感态·伊丝娜·70亲密试探') && !names.includes('成长态·伊丝娜·血契初愈'),'Ed-captured Isna must unmount active packs');

  // 2. Active crisis calmOnly pause & recovery
  w=sb.OKH_APP.world();
  w.flags.baron_purged=false;
  w.npcs.cecilia.stage=1;w.npcs.cecilia.values.affection=75;
  w.npcs.aurora.stage=1;w.npcs.aurora.values.affection=75;w.npcs.aurora.flags.manor_service_active=true;
  w.playerState.tier=4;w.npcs.gulan.stage=2;w.npcs.gulan.flags.gulan_pure_bond_done=false;
  await sb.OKH_APP.save(w,{debug:true});await sb.OKH_APP_HOOK.refreshWorldbook();
  names=activeNames();
  assert(names.includes('阶段态·塞西莉亚·忍辱求款') && !names.includes('好感态·塞西莉亚·70亲密撕扯'));
  assert(names.includes('阶段态·奥萝拉·隐忍受扰') && !names.includes('好感态·奥萝拉·70亲密依恋'));
  assert(names.includes('阶段态·古兰·防线摇曳') && !names.includes('成长态·古兰·同阶并肩'));

  w=sb.OKH_APP.world();
  w.flags.baron_purged=true;
  w.npcs.aurora.flags.aurora_left_manor=true;
  w.npcs.gulan.flags.gulan_pure_bond_done=true;
  await sb.OKH_APP.save(w,{debug:true});await sb.OKH_APP_HOOK.refreshWorldbook();
  names=activeNames();
  assert(names.includes('好感态·塞西莉亚·70亲密撕扯') && names.includes('成长态·塞西莉亚·修院纾困'));
  assert(names.includes('好感态·奥萝拉·70亲密依恋') && names.includes('成长态·奥萝拉·离庄自立'));
  assert(names.includes('成长态·古兰·同阶并肩') && names.includes('成长态·古兰·真血定心'));

  // 3. Adapter underground weather note, Sunday church shortage & purified 7-day menus
  w.playerLocation='casino';
  assert(sb.OKH_APP_ADAPTER.buildLedger(w).includes('当前身处地下封闭空间，不受地表天光风势直照；地表：'));
  w.playerLocation='wilds';w.ruinState={current:{name:'迷雾林地遗迹',blocks:[],currentBlockIndex:0}};
  assert(sb.OKH_APP_ADAPTER.buildLedger(w).includes('当前身处地下封闭空间，不受地表天光风势直照；地表：'));
  w.ruinState={current:null};
  w.flags.baron_purged=false;w.playerLocation='church';w.timeMin=6*1440+480;w.npcs.cecilia.values.orphanage_funds=0;
  assert(sb.OKH_APP_ADAPTER.buildLedger(w).includes('修道院粮库见底断炊，往日弥撒后的贫民施粥被迫暂停'));
  w.playerLocation='inn';w.flags.inn_arrears=false;
  for(let d=1;d<=7;d++){
   for(const mins of [480,1200]){
    w.timeMin=(d-1)*1440+mins;
    const led=sb.OKH_APP_ADAPTER.buildLedger(w);
    for(const bad of disallowed)assert(!led.includes(bad),`Disallowed token "${bad}" in ledger on day ${d}`);
   }
  }

  // 4. Hardened event timing, arrears, indoor sword-wiping & anti-double-fire guards
  const es=nativeSandbox({},'ab-events-clean');
  try{
   await es.sb.OKH_CARD_READY;
   const cfg=es.sb.OKH_APP_CONFIG.buildConfig();
   let ew=es.sb.OKH_APP.world();
   ew.flags.arrived_oakhaven=true;
   ew.playerLocation='inn';
   ew.playerState.guild_merit=130;
   ew.playerState.tier=4;
   ew.npcs.gulan.location='inn';
   // Deep night (01:00) blocks squad_gold_acclaim and gulan_master_acknowledgement
   ew.timeMin=1440+60;
   let er=es.sb.OKHBackground.advance(ew,{id:'ah-1',revision:'r1',toMin:ew.timeMin+10},cfg);
   assert(!er.state.flags.squad_gold_acclaim_done,'squad_gold_acclaim must not fire in deep_night');
   assert(!er.state.npcs.gulan.flags.gulan_master_ack_done,'gulan_master_acknowledgement must not fire in deep_night');
   // Morning with inn_arrears still blocks squad_gold_acclaim; active interactingIds allows on-screen talk while npc.activity blocks it
   ew=er.state;ew.flags.inn_arrears=true;ew.timeMin=1440+480;
   ew.npcs.gulan.activity={id:'act_guard',kind:'important',label:'巡视',source:'narrative',startedAt:ew.timeMin,releaseRule:'manualRelease'};
   er=es.sb.OKHBackground.advance(ew,{id:'ah-2a',revision:'r1',toMin:ew.timeMin+10,interactingIds:['gulan']},cfg);
   assert(!er.state.npcs.gulan.flags.gulan_master_ack_done,'gulan_master_acknowledgement must wait until ongoing npc.activity finishes');
   ew=er.state;ew.npcs.gulan.activity=null;
   er=es.sb.OKHBackground.advance(ew,{id:'ah-2b',revision:'r1',toMin:ew.timeMin+10,interactingIds:['gulan']},cfg);
   assert(!er.state.flags.squad_gold_acclaim_done,'squad_gold_acclaim must not fire during inn_arrears');
   assert.equal(er.state.npcs.gulan.flags.gulan_master_ack_done,true,'gulan_master_acknowledgement must fire even when gulan is in interactingIds');
   const gulanEv=er.state.bg.queue.find(e=>e.definitionId==='gulan_master_acknowledgement');
   assert(gulanEv && gulanEv.text.includes('正在擦拭重剑的'),'Inn acknowledgement must use sword-wiping text rather than sparring');

   // Aurora at affection 92 after leaving manor yields to aurora_shared_debt_vow first (no double fire)
   ew=er.state;ew.flags.inn_arrears=false;
   ew.npcs.aurora.location='inn';ew.npcs.aurora.values.affection=92;ew.npcs.aurora.flags.aurora_left_manor=true;
   er=es.sb.OKHBackground.advance(ew,{id:'ah-3',revision:'r1',toMin:ew.timeMin+10},cfg);
   assert.equal(er.state.flags.squad_gold_acclaim_done,true);
   assert(er.state.bg.queue.some(e=>e.definitionId==='aurora_shared_debt_vow' && e.status==='pending'));
   assert(!er.state.npcs.aurora.flags.aurora_new_chapter_done,'aurora_new_chapter must yield while aurora_shared_debt_vow is pending');
  }finally{
   await es.sb.OKH_APP.stop();
  }
 }finally{
  await sb.OKH_APP.stop();
 }

 // 5. fallbackKeysOnly prevents manor_lord_grudge from injecting in inn merely because Aurora is co-present
 const fb=nativeSandbox({},'ab-fallback-only');
 try{
  await fb.sb.OKH_CARD_READY;
  const fw=fb.sb.OKH_APP.world();
  fw.flags.arrived_oakhaven=true;
  fw.playerLocation='inn';
  fw.npcs.aurora.location='inn';
  fw.npcs.aurora.flags.aurora_left_manor=true;
  await fb.sb.OKH_APP.save(fw,{debug:true});
  let entries=await fb.sb.OKH_APP_WORLDBOOK.sync(fb.sb.OKH_APP_WORLD.session(),fw);
  assert(entries.some(e=>e.name==='成长态·奥萝拉·离庄自立'));
  assert(!entries.some(e=>e.name==='世界态势·领主府记恨冷遇'),'fallbackKeysOnly must not match on co-present Aurora alone');
  fb.ctx.chat.push({is_user:true,is_system:false,mes:'最近雷蒙德伯爵那边有什么动静？'});
  entries=await fb.sb.OKH_APP_WORLDBOOK.sync(fb.sb.OKH_APP_WORLD.session(),fw);
  assert(entries.some(e=>e.name==='世界态势·领主府记恨冷遇'),'fallbackKeysOnly must match when chat mentions manor/Raymond keys');
 }finally{
  await fb.sb.OKH_APP.stop();
 }
});

test('Direction C group memory director cards, multi-NPC active/crisis guards, fallback co-presence & anti-congestion group events',async()=>{
 const {extractPreinjectedPacks}=require('./build_worldbook.cjs');
 const packs=extractPreinjectedPacks();
 assert.equal(packs.length,59,'Expected 59 total preinjected packs after adding 8 Direction C group cards');
 const disallowed=[
  '极其','极度','彻底','臣服','献祭','近乎','近乎于','绝对','尽数','不可或缺','顺从','终极','神坛',
  '魔道','法相','伯里','傲娇','毒舌','炸毛','瓷娃娃','找回场子','武道定力','吐司','麦棍','发带银扣'
 ];
 for(const p of packs){
  for(const e of p.entries){
   for(const bad of disallowed){
    assert(!e.content.includes(bad),`Disallowed token "${bad}" in preinjected entry ${p.id}:${e.name}`);
   }
  }
 }

 const {sb,ctx}=nativeSandbox({},'group-bonds-c',withChatWorldbooks);
 try{
  await sb.OKH_CARD_READY;
  const activeNames=()=>{
   const book=sb.testBindings.get(ctx.chatId);
   return book?(sb.testBooks.get(book)||[]).map(e=>e.name):[];
  };

  // Scan all 138 events (including dynamic text branches) for disallowed tokens
  const sampleWorld=sb.OKH_APP.world();
  for(const ev of sb.OKH_APP_DATA.EVENTS){
   const texts=[];
   if(typeof ev.text==='function'){
    for(const loc of ['inn','town','training_grounds','manor','church']){
     const cw=structuredClone(sampleWorld);cw.playerLocation=loc;
     cw.npcs.nise.location=loc;cw.npcs.aurora.location=loc;
     texts.push(String(ev.text({world:cw,npc:cw.npcs.gulan})||''));
    }
   }else if(typeof ev.text==='string'){
    texts.push(ev.text);
   }
   for(const txt of texts){
    for(const bad of disallowed)assert(!txt.includes(bad),`Disallowed token "${bad}" in event ${ev.id}`);
   }
  }

  // 1. Multi-NPC active & crisis guards across all 8 Direction C cards
  let w=sb.OKH_APP.world();
  w.flags.arrived_oakhaven=true;
  w.flags.squad_hearth_evening_done=true;
  w.flags.cecilia_aurora_talk_done=true;
  w.flags.baron_purged=true;
  w.flags.alice_rescued=true;
  w.npcs.ed.monitored=true;
  w.npcs.eileen.monitored=true;
  w.npcs.nise.flags.nise_heist_done=true;
  w.npcs.isna.flags.isnaMudSealCleared=true;
  await sb.OKH_APP.save(w,{debug:true});await sb.OKH_APP_HOOK.refreshWorldbook();
  let names=activeNames();
  assert(names.includes('群像记忆·小队壁炉夜话与家人底色'));
  assert(names.includes('群像记忆·古兰与妮丝·劫后母女默契'));
  assert(names.includes('群像记忆·伊丝娜与妮丝·市井老手与小法师'));
  assert(names.includes('群像记忆·伊丝娜与奥萝拉·药茶姐妹照应'));
  assert(names.includes('群像记忆·奥萝拉与塞西莉亚·晨曦同道'));
  assert(names.includes('群像记忆·艾琳与小队·平叛过命同盟'));
  assert(names.includes('群像记忆·爱丽丝与小队·银月亲友港湾'));

  // If Isna enters stage 2 blood-seal crisis, group cards involving Isna pause while unaffected pairs stay active
  w=sb.OKH_APP.world();
  w.npcs.isna.stage=2;w.npcs.isna.flags.isnaMudSealCleared=false;
  await sb.OKH_APP.save(w,{debug:true});await sb.OKH_APP_HOOK.refreshWorldbook();
  names=activeNames();
  assert(!names.includes('群像记忆·小队壁炉夜话与家人底色'),'4-person warm card must pause while Isna is in blood-seal crisis');
  assert(!names.includes('群像记忆·伊丝娜与妮丝·市井老手与小法师'),'Isna-Nise card must pause while Isna is in crisis');
  assert(names.includes('群像记忆·古兰与妮丝·劫后母女默契'),'Unaffected Gulan-Nise pair remains active');

  // If Isna dies in orc camp fire (gulan_escape_confessed), Isna pair cards unmount and bereavement shadow mounts
  w=sb.OKH_APP.world();
  w.npcs.isna.alive=false;
  w.flags.gulan_escape_confessed=true;
  await sb.OKH_APP.save(w,{debug:true});await sb.OKH_APP_HOOK.refreshWorldbook();
  names=activeNames();
  assert(!names.includes('群像记忆·伊丝娜与妮丝·市井老手与小法师'));
  assert(!names.includes('群像记忆·伊丝娜与奥萝拉·药茶姐妹照应'));
  assert(names.includes('群像记忆·营地火海失伴后的小队沉静回响'));
 }finally{
  await sb.OKH_APP.stop();
 }

 // 2. Fallback mode okh_group_npcs requires >=2 co-present members (or keyword hit)
 const fb=nativeSandbox({},'group-fallback-c');
 try{
  await fb.sb.OKH_CARD_READY;
  const fw=fb.sb.OKH_APP.world();
  fw.flags.arrived_oakhaven=true;
  fw.flags.cecilia_aurora_talk_done=true;
  fw.playerLocation='wilds';
  fw.npcs.aurora.location='wilds';
  fw.npcs.cecilia.location='church';
  await fb.sb.OKH_APP.save(fw,{debug:true});
  let entries=await fb.sb.OKH_APP_WORLDBOOK.sync(fb.sb.OKH_APP_WORLD.session(),fw);
  assert(!entries.some(e=>e.name==='群像记忆·奥萝拉与塞西莉亚·晨曦同道'),'Single member alone in wilds must not pull 2-person group card');
  fw.playerLocation='church';fw.npcs.aurora.location='church';
  entries=await fb.sb.OKH_APP_WORLDBOOK.sync(fb.sb.OKH_APP_WORLD.session(),fw);
  assert(entries.some(e=>e.name==='群像记忆·奥萝拉与塞西莉亚·晨曦同道'),'Co-presence of both Aurora & Cecilia in church pulls group card');
 }finally{
  await fb.sb.OKH_APP.stop();
 }

 // 3. Single-turn anti-congestion guard & schedule reachability for post-purge manor & Silvermoon tea
 const es=nativeSandbox({},'group-events-c');
 try{
  await es.sb.OKH_CARD_READY;
  const cfg=es.sb.OKH_APP_CONFIG.buildConfig();
  let ew=es.sb.OKH_APP.world();
  ew.flags.arrived_oakhaven=true;
  ew.flags.arrivedDay=1;
  ew.flags.ed_permanently_joined=true;
  ew.playerLocation='inn';
  for(const id of ['gulan','isna','nise','aurora','ed']){
   ew.npcs[id].monitored=true;
   ew.npcs[id].location='inn';
  }
  // Day 4 night (19:00): BOTH squad_inn_hearth_evening and nise_ed_inn_homework qualify, but anti-congestion fires ONLY ONE!
  ew.timeMin=3*1440+1140;
  let r1=es.sb.OKHBackground.advance(ew,{id:'gc-1',revision:'r1',toMin:ew.timeMin+15},cfg);
  assert.equal(r1.state.flags.squad_hearth_evening_done,true);
  assert(!r1.state.flags.nise_ed_homework_done,'Anti-congestion guard must hold nise_ed_homework for a later turn');

  // Mark pending queue delivered, then advance 15 min -> nise_ed_inn_homework fires cleanly on turn 2!
  ew=r1.state;
  for(const q of ew.bg.queue)if(q.status==='pending'){q.status='delivered';q.generationId='gen-1';}
  let r2=es.sb.OKHBackground.advance(ew,{id:'gc-2',revision:'r1',toMin:ew.timeMin+15},cfg);
  assert.equal(r2.state.flags.nise_ed_homework_done,true);

  // Post-purge manor visit brings Gulan along so buildLedger co-locates Gulan & Eileen
  ew=r2.state;
  for(const q of ew.bg.queue)if(q.status==='pending'){q.status='delivered';q.generationId='gen-2';}
  ew.flags.baron_purged=true;
  ew.npcs.eileen.monitored=true;ew.npcs.eileen.location='manor';
  ew.npcs.gulan.location='inn';
  ew.playerLocation='manor';
  ew.timeMin=4*1440+540; // Day 5 morning 09:00
  let r3=es.sb.OKHBackground.advance(ew,{id:'gc-3',revision:'r1',toMin:ew.timeMin+15},cfg);
  assert(!r3.state.flags.gulan_eileen_respect_done,'Group respect vignette yields on first post-purge turn while purge settlement events fire');
  ew=r3.state;
  for(const q of ew.bg.queue)if(q.status==='pending'){q.status='delivered';q.generationId='gen-3a';}
  r3=es.sb.OKHBackground.advance(ew,{id:'gc-3b',revision:'r1',toMin:ew.timeMin+15},cfg);
  assert.equal(r3.state.flags.gulan_eileen_respect_done,true);
  assert.equal(r3.state.npcs.gulan.location,'manor','Gulan moves to manor so ledger co-location matches event narration');

  // Alice Silvermoon tea awards affection only to the companion(s) actually in town (after early-game orb merchant is done)
  ew=r3.state;
  for(const q of ew.bg.queue)if(q.status==='pending'){q.status='delivered';q.generationId='gen-3';}
  ew.flags.orb_merchant_done=true;
  ew.flags.alice_rescued=true;
  ew.playerLocation='town';
  ew.npcs.nise.location='town';
  ew.npcs.aurora.location='inn';
  let niseBefore=ew.npcs.nise.values.affection,auroraBefore=ew.npcs.aurora.values.affection;
  let r4=es.sb.OKHBackground.advance(ew,{id:'gc-4',revision:'r1',toMin:ew.timeMin+15},cfg);
  if(!r4.state.flags.alice_girls_tea_done){
   // Another town event (e.g. nise_isna_alley_banter / ed_arrive_oakhaven) took this turn slot via anti-congestion; drain cleanly
   for(let step=0;step<4 && !r4.state.flags.alice_girls_tea_done;step++){
    ew=r4.state;
    for(const q of ew.bg.queue)if(q.status==='pending'){q.status='delivered';q.generationId='gen-4-'+step;}
    ew.playerLocation='town';ew.npcs.nise.location='town';ew.npcs.aurora.location='inn';
    niseBefore=ew.npcs.nise.values.affection;
    r4=es.sb.OKHBackground.advance(ew,{id:'gc-4b-'+step,revision:'r1',toMin:ew.timeMin+15},cfg);
   }
  }
  assert.equal(r4.state.flags.alice_girls_tea_done,true);
  assert.equal(r4.state.npcs.nise.values.affection,niseBefore+2);
  assert.equal(r4.state.npcs.aurora.values.affection,auroraBefore,'Off-site Aurora must not be phantom-pulled into Silvermoon tea');
 }finally{
  await es.sb.OKH_APP.stop();
 }
});

test('PNG cover character cards (offline full & CDN light) carry valid CRC32 chunks and roundtrip Spec V2 JSON byte-for-byte',()=>{
 const {extractCardJsonFromPng}=require('./build_card.cjs');
 for(const base of ['奥克赫斯','奥克赫斯_图链轻版']){
  const latestPng=fs.readFileSync(path.join(ROOT,'最新角色卡',base+'.png'));
  const distPng=fs.readFileSync(path.join(ROOT,'../dist',base+'.png'));
  const distJson=fs.readFileSync(path.join(ROOT,'../dist',base+'.json'),'utf8');
  assert(latestPng.equals(distPng),`${base}.png must stay byte-identical between 最新角色卡 and dist`);
  assert.equal(latestPng.toString('latin1',12,16),'IHDR');
  assert.equal(latestPng.readUInt32BE(16),669,'Cover PNG width must match 669px');
  assert.equal(latestPng.readUInt32BE(20),1024,'Cover PNG height must match 1024px');
  const extracted=extractCardJsonFromPng(distPng);
  assert.equal(extracted,distJson,`${base}.png tEXt chara payload must match ${base}.json byte-for-byte`);
 }
});
