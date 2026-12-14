'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const { extractWorldbookEntries } = require('./build_worldbook.cjs');
const { loadBubbleAvatars } = require('./build_bubble.cjs');
const { buildCatalog } = require('./build_album.cjs');
const { imagePattern } = require('../src/app/okh_app_echo_format.js');
const ROOT=path.resolve(__dirname,'..');
const SOURCE=path.join(__dirname,'inputs/card-fields.json');
const COVER_PNG=path.join(__dirname,'inputs/card-cover.png');
const VERSION='0.3.66-freedom-smart-calib';
const PNG_SIG=Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]);
const CRC_TABLE=(()=>{
 const t=new Uint32Array(256);
 for(let n=0;n<256;n++){
  let c=n;
  for(let k=0;k<8;k++)c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1);
  t[n]=c>>>0;
 }
 return t;
})();
function pngCrc32(typeBuf,dataBuf){
 let c=0xffffffff;
 for(let i=0;i<typeBuf.length;i++)c=CRC_TABLE[(c^typeBuf[i])&0xff]^(c>>>8);
 for(let i=0;i<dataBuf.length;i++)c=CRC_TABLE[(c^dataBuf[i])&0xff]^(c>>>8);
 return (c^0xffffffff)>>>0;
}
function makePngChunk(type,dataBuf){
 const typeBuf=Buffer.from(type,'latin1');
 const out=Buffer.allocUnsafe(12+dataBuf.length);
 out.writeUInt32BE(dataBuf.length,0);
 typeBuf.copy(out,4);
 dataBuf.copy(out,8);
 out.writeUInt32BE(pngCrc32(typeBuf,dataBuf),8+dataBuf.length);
 return out;
}
function embedCardPng(coverBytes,jsonText){
 if(coverBytes.length<8||!coverBytes.subarray(0,8).equals(PNG_SIG))throw Error('封面底图不是合法 PNG 文件');
 const chunks=[PNG_SIG];
 const b64=Buffer.from(jsonText,'utf8').toString('base64');
 const charaChunk=makePngChunk('tEXt',Buffer.concat([Buffer.from('chara\0','latin1'),Buffer.from(b64,'latin1')]));
 let offset=8,inserted=false;
 while(offset<coverBytes.length){
  if(offset+12>coverBytes.length)throw Error('封面 PNG 块头截断');
  const len=coverBytes.readUInt32BE(offset);
  const end=offset+12+len;
  if(end>coverBytes.length)throw Error('封面 PNG 块体越界');
  const type=coverBytes.toString('latin1',offset+4,offset+8);
  const data=coverBytes.subarray(offset+8,offset+8+len);
  if(type==='tEXt'){
   const nul=data.indexOf(0);
   const key=nul>=0?data.toString('latin1',0,nul):'';
   if(key==='chara'||key==='ccv3'){offset=end;continue;}
  }
  if(type==='IEND'){
   chunks.push(charaChunk);
   inserted=true;
  }
  chunks.push(coverBytes.subarray(offset,end));
  offset=end;
  if(type==='IEND')break;
 }
 if(!inserted)throw Error('封面 PNG 缺少 IEND 结束块');
 return Buffer.concat(chunks);
}
function extractCardJsonFromPng(pngBytes){
 if(pngBytes.length<8||!pngBytes.subarray(0,8).equals(PNG_SIG))throw Error('PNG 签名非法');
 let offset=8;
 while(offset<pngBytes.length){
  const len=pngBytes.readUInt32BE(offset);
  const typeBuf=pngBytes.subarray(offset+4,offset+8);
  const type=typeBuf.toString('latin1');
  const data=pngBytes.subarray(offset+8,offset+8+len);
  const crc=pngBytes.readUInt32BE(offset+8+len);
  if(pngCrc32(typeBuf,data)!==crc)throw Error('PNG CRC32 校验失败：'+type);
  if(type==='tEXt'){
   const nul=data.indexOf(0);
   if(nul>=0&&data.toString('latin1',0,nul)==='chara'){
    return Buffer.from(data.toString('latin1',nul+1),'base64').toString('utf8');
   }
  }
  offset+=12+len;
  if(type==='IEND')break;
 }
 throw Error('PNG 角色卡未找到 tEXt chara 元数据块');
}
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const readText=file=>fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n');
const ASSETS=[
 ['region','全域图/regional-art.webp','image/webp'],['town','镇内图/town-art.webp','image/webp'],
 ['ground','室内图/断剑与麦酒旅店/ground-scene.webp','image/webp'],['upper','室内图/断剑与麦酒旅店/upper-scene.webp','image/webp'],
 ['journal','手札素材/journal-page.webp','image/webp'],['ink','字体/map-ink.woff','font/woff']
];

const NEW_FIRST_MES = `<!--okh-opening--><content>
你是{{user}}，带着一支初出茅庐的小队往东走。古兰熟悉长途跋涉，伊丝娜能从乱石里找出脚印，妮丝一路惦记着第一份悬赏，奥萝拉把仅剩的绷带分成了两卷。今天的路还没走完，风已经起来了。

古兰：“今晚只能走到这里。背风处可以生火，取水还得往低处走。{{user}}，你先安排哪一件？”
</content>
<status_bar>
<time elapsed="0" end="1日18:00" />
<move to="wilds" />
<interact npc="gulan" />
<focus npc="gulan" />
</status_bar>`;
function buildCard({runtimePath=path.join(ROOT,'dist/okh_complete_autostart.js'),outName='奥克赫斯.json',distRuntimeName='okh_complete_autostart.js',cdnBase=''}={}){
 const cleanCdn=cdnBase?String(cdnBase).replace(/\/+$/,''):'';
 const {fields,worldbook,source_card_sha256}=JSON.parse(readText(SOURCE));
 const d={
  name:fields.name,description:fields.description,personality:fields.personality,scenario:fields.scenario,
  first_mes:NEW_FIRST_MES,mes_example:fields.mes_example,creator_notes:'',
  system_prompt:fields.system_prompt,post_history_instructions:fields.post_history_instructions,
  alternate_greetings:fields.alternate_greetings,
  character_book:{
   name:'奥克赫斯·纯净标准世界书（34条）',
   description:'奥克赫斯边境要塞世界书，包含7大基础法则、5大核心场景与11位核心角色双轨档案。其余60条分阶段演进、好感成长、世界变迁与群像记忆条目由后台状态机按剧情进度动态挂载，防剧透且支持回档自动同步。',
   scan_depth:worldbook.scan_depth,token_budget:9000,recursive_scanning:worldbook.recursive_scanning,
   extensions:worldbook.extensions,entries:extractWorldbookEntries()
  },
  tags:fields.tags,creator:fields.creator,character_version:VERSION,extensions:{}
 };
 const card={spec:'chara_card_v2',spec_version:'2.0',data:d};
 const runtime=readText(runtimePath);
 if(!runtime.includes('root.OKH_APP_MAP')||/__OKH_MAP_[A-Z_]+__/.test(runtime))throw Error('请先构建包含地图资源的完整自动启动脚本');
 const assets={};
 for(const [key,rel,mime]of ASSETS){
  const bytes=fs.readFileSync(path.join(ROOT,'地图预览',rel));
  if(cleanCdn&&key!=='ink'){
   const expectedUrl=`${cleanCdn}/map/${key}.webp`;
   if(!runtime.includes(expectedUrl))throw Error('图链运行库未写入地图链接：'+expectedUrl);
   assets[key]={path:'地图预览/'+rel,url:expectedUrl,sha256:sha(bytes)};
  }else{
   if(!runtime.includes('data:'+mime+';base64,'+bytes.toString('base64')))throw Error('运行库未内嵌地图素材：'+rel);
   assets[key]={path:'地图预览/'+rel,sha256:sha(bytes)};
  }
 }
 const { images: bubbleImages, promptLines: bubblePrompt } = loadBubbleAvatars(ROOT);
 for (const [speaker, { forms }] of Object.entries(bubbleImages)) {
  for (const [form, faces] of Object.entries(forms)) {
   for (const [face, src] of Object.entries(faces)) {
    if (!runtime.includes(src)) throw Error('运行库未内嵌对白头像：'+speaker+'/'+form+'/'+face);
   }
  }
 }
 d.description+='\n\n【对白气泡与发言格式】\n每句台词单独起行，写作 角色名：“对白内容”；已有表情图的角色写作 角色名：[表情ID]“对白内容”（情绪不明或无匹配图时省略方括号，引号跟随预设统一用“”或「」）。拒绝一口气背诵大段说明文式长台词：较长发言须将动作、神态或停顿穿插在台词之间的独立叙述段中切分语流；同一角色分段连续发言时，每段台词均重复角色名并按当下神情更新表情ID，不替玩家写发言。\n'+bubblePrompt.join('\n')+'\n';
 d.creator_notes=`奥克赫斯 ${VERSION}（V2）。\n叙事与回执严格遵循角色描述、系统提示及后台最新台账；不得提前剧透未揭晓的隐藏身份或未发生的暗线剧情。`;
 d.tags=[...new Set([...(d.tags||[]),'地图整合','回忆相册','对白气泡','同伴档案'])];
 const echoImages=buildCatalog(ROOT).filter(item=>item.unlock.some(rule=>rule.type==='echo'));
 d.extensions.regex_scripts=[
  {id:'okh-display-opening-marker',scriptName:'奥克赫斯 · 隐藏开场标记',findRegex:'/<!--okh-opening-->/g',replaceString:'',trimStrings:[],placement:[2],disabled:false,markdownOnly:true,promptOnly:false,runOnEdit:true,substituteRegex:0,minDepth:null,maxDepth:null},
  ...echoImages.map(({id})=>({
   id:'okh-display-echo-'+id,scriptName:'奥克赫斯 · 残响插图',
   findRegex:imagePattern(id).toString(),
   replaceString:'<img alt="残响插图" data-okh-echo-img="'+id+'" style="display:block;max-width:100%;border-radius:4px;margin:10px auto;">',trimStrings:[],placement:[2],disabled:false,
   markdownOnly:true,promptOnly:false,runOnEdit:true,substituteRegex:0,minDepth:null,maxDepth:null
  })),
  {id:'okh-prompt-trim-old-status',scriptName:'奥克赫斯 · 裁剪远期历史回执防干扰',findRegex:'/(?:```[a-zA-Z0-9_-]*[ \\t]*\\r?\\n?)?<status_bar\\b[^>]*>(?:(?!<\\/(?:thinking|thought|think|cot|reasoning|details|(?:ta|tw)_plan)\\b|<(?:content|(?:ta|tw)_(?:zh|source))\\b|<status_bar\\b)[\\s\\S])*?<\\/status_bar\\s*>(?:\\r?\\n?[ \\t]*```)?/gi',replaceString:'',trimStrings:[],placement:[2],disabled:false,markdownOnly:false,promptOnly:true,runOnEdit:false,substituteRegex:0,minDepth:6,maxDepth:null},
  {id:'okh-display-hide-status',scriptName:'奥克赫斯 · 隐藏后台回执与流式片段',findRegex:'/(?:```[a-zA-Z0-9_-]*[ \\t]*\\r?\\n?)?<status_bar\\b[^>]*>(?:(?!<\\/(?:thinking|thought|think|cot|reasoning|details|(?:ta|tw)_plan)\\b|<(?:content|(?:ta|tw)_(?:zh|source))\\b|<status_bar\\b)[\\s\\S])*?(?:<\\/status_bar\\s*>(?:\\r?\\n?[ \\t]*```)?|$)/gi',replaceString:'',trimStrings:[],placement:[2],disabled:false,markdownOnly:true,promptOnly:false,runOnEdit:true,substituteRegex:0,minDepth:null,maxDepth:null},
  {id:'okh-display-content-wrapper',scriptName:'奥克赫斯 · 去除正文包装',findRegex:'/<\\/?content\\b[^>]*>/gi',replaceString:'',trimStrings:[],placement:[2],disabled:false,markdownOnly:true,promptOnly:false,runOnEdit:true,substituteRegex:0,minDepth:null,maxDepth:null},
  {id:'okh-dialogue-bubble',scriptName:'奥克赫斯 · 对白气泡与发言美化',findRegex:'/(?:^|\\n)(?!(?:他|她|它|我|你|您|他们|她们|我们|你们|有人|众人|旁白|对方|少女|女人|男人|声音|心声|独白|提示|注意|备注|附注|说明|[\\u4e00-\\u9fa5A-Za-z0-9_·]{1,11}(?:说|问|答|喊|叫|喝|笑|叹|骂|吼|斥|劝|喃|想|说着|喊着|叫着|笑着|叹着|问着|答着)|[\\u4e00-\\u9fa5A-Za-z0-9_·]{2,11}道|[\\u4e00-\\u9fa5A-Za-z0-9_·]{0,10}(?:写着|写道|刻着|印着|挂着|贴着|构思|计划|目标|大纲|草案|摘要|气象|日律|早餐|热菜|位置|金币|资质|行囊|委托|差事|告示|木牌|招牌|纸条|信件|信上|信中|账本|借据))[：:])([\\u4e00-\\u9fa5A-Za-z0-9_·]{1,12})[：:]\\s*(?:\\[(?:([A-Za-z0-9_-]{1,32})|[^\\]\\r\\n]{0,64})\\]\\s*)?[“「『]((?:(?![\\r\\n]{2,}|[”」』])[\\s\\S])+)[”」』]/g',replaceString:'\n<div class="okh-dlg-row side-left" data-okh-dlg data-okh-speaker="$1" data-okh-face="$2" style="display:flex;align-items:flex-start;margin:16px 0;gap:12px;position:relative;box-sizing:border-box;"><div class="okh-avatar" data-okh-ava="$1" style="flex:0 0 64px;width:64px;height:80px;border-radius:4px;border:1px solid rgba(226,199,146,0.4);background:#181d25;background-size:cover;background-position:center;display:flex;align-items:center;justify-content:center;color:rgba(226,199,146,0.9);font-size:24px;font-weight:bold;cursor:pointer;box-sizing:border-box;box-shadow:0 2px 8px rgba(0,0,0,0.4);"></div><div class="okh-dlg-col" style="display:flex;flex-direction:column;max-width:min(82%,640px);align-items:flex-start;box-sizing:border-box;"><div class="okh-speaker-name" data-okh-dlg-name style="font-size:12px;color:#9b8764;margin-bottom:4px;letter-spacing:0.5px;text-align:left;padding-left:2px;">$1</div><div class="okh-dlg-bubble" data-okh-dlg-body style="padding:10px 16px;font-size:14.5px;line-height:1.68;box-shadow:0 4px 16px rgba(0,0,0,0.35);word-break:break-word;background:linear-gradient(135deg,rgba(27,32,40,0.96),rgba(18,22,28,0.94));border-left:2px solid rgba(226,199,146,0.55);border-right:1px solid rgba(211,216,222,0.12);border-top:1px solid rgba(211,216,222,0.12);border-bottom:1px solid rgba(211,216,222,0.12);border-radius:2px 12px 12px 12px;color:#f0dfbe;text-align:left;box-sizing:border-box;">$3</div></div></div>',trimStrings:[],placement:[2],disabled:false,markdownOnly:true,promptOnly:false,runOnEdit:true,substituteRegex:0,minDepth:null,maxDepth:null}
 ];
 d.extensions.tavern_helper={scripts:[{type:'script',enabled:true,id:'okh-complete-autostart',name:'奥克赫斯 · 地图与状态栏完整后台 2.1.1',content:runtime,info:'唯一完整后台；读取当前聊天存档，自动挂载地图手札，沿用原有计时、事件与回滚。',button:{enabled:false,buttons:[]},data:{},export_with:{data:true,button:true}}],variables:{}};
 d.extensions.okh_build={album_catalog_sha256:sha(readText(path.join(ROOT,'回忆相册/目录.json'))),album_catalog_count:JSON.parse(fs.readFileSync(path.join(ROOT,'回忆相册/目录.json'),'utf8')).length,format:1,core_version:'2.1.1',schema_version:3,source_card_sha256,runtime_sha256:sha(runtime),map_views:['region','town','ground','upper'],room_order:['player','gulan','isna','nise','aurora','ed'],assets,licenses:{'map-ink.woff':readText(path.join(ROOT,'地图预览/字体/OFL.txt'))}};
 const out=path.join(ROOT,'最新角色卡',outName);fs.mkdirSync(path.dirname(out),{recursive:true});
 const text=JSON.stringify(card,null,2)+'\n';fs.writeFileSync(out,text);
 if(fs.readFileSync(out,'utf8')!==text)throw Error('角色卡写入回读不一致');
 const dist=path.resolve(ROOT,'../dist');fs.mkdirSync(dist,{recursive:true});
 fs.writeFileSync(path.join(dist,outName),text);
 fs.writeFileSync(path.join(dist,distRuntimeName),runtime);
 const pngName=outName.replace(/\.json$/i,'.png');
 let pngOut=null;
 if(fs.existsSync(COVER_PNG)){
  const pngBytes=embedCardPng(fs.readFileSync(COVER_PNG),text);
  if(extractCardJsonFromPng(pngBytes)!==text)throw Error('PNG 角色卡 chara 元数据回读不一致');
  pngOut=path.join(ROOT,'最新角色卡',pngName);
  fs.writeFileSync(pngOut,pngBytes);
  fs.writeFileSync(path.join(dist,pngName),pngBytes);
  console.log('已生成带封面 PNG 角色卡：'+pngOut+' · '+pngBytes.length+' 字节');
 }
 console.log('已生成'+(cleanCdn?'图链轻版':'地图整合')+'角色卡：'+out+' · '+Buffer.byteLength(text)+' 字节');return{card,path:out,pngPath:pngOut};
}
if(require.main===module)buildCard();
module.exports={buildCard,ASSETS,embedCardPng,extractCardJsonFromPng};
