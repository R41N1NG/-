'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const { extractWorldbookEntries } = require('./build_worldbook.cjs');
const { loadBubbleAvatars } = require('./build_bubble.cjs');
const { buildCatalog } = require('./build_album.cjs');
const { imagePattern } = require('../src/app/okh_app_echo_format.js');
const ROOT=path.resolve(__dirname,'..');
const SOURCE=path.join(__dirname,'inputs/card-fields.json');
const VERSION='0.3.28-prologue-mystery';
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
function buildCard({runtimePath=path.join(ROOT,'dist/okh_complete_autostart.js')}={}){
 const {fields,worldbook,source_card_sha256}=JSON.parse(readText(SOURCE));
 const d={
  name:fields.name,description:fields.description,personality:fields.personality,scenario:fields.scenario,
  first_mes:NEW_FIRST_MES,mes_example:fields.mes_example,creator_notes:'',
  system_prompt:fields.system_prompt,post_history_instructions:fields.post_history_instructions,
  alternate_greetings:fields.alternate_greetings,
  character_book:{
   name:'奥克赫斯·纯净标准世界书（34条）',
   description:'奥克赫斯边境要塞世界书，包含5大基础法则、5大核心场景与12位核心角色双轨档案。恶龙真身心智全案由后台状态机按剧情进度动态推送。',
   scan_depth:worldbook.scan_depth,token_budget:2800,recursive_scanning:worldbook.recursive_scanning,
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
  if(!runtime.includes('data:'+mime+';base64,'+bytes.toString('base64')))throw Error('运行库未内嵌地图素材：'+rel);
  assets[key]={path:'地图预览/'+rel,sha256:sha(bytes)};
 }
 const { images: bubbleImages, promptLines: bubblePrompt } = loadBubbleAvatars(ROOT);
 for (const [speaker, { forms }] of Object.entries(bubbleImages)) {
  for (const [form, faces] of Object.entries(forms)) {
   for (const [face, src] of Object.entries(faces)) {
    if (!runtime.includes(src)) throw Error('运行库未内嵌对白头像：'+speaker+'/'+form+'/'+face);
   }
  }
 }
 d.description=d.description.replace('艾尔德兰王国极东边陲，自治要塞城镇奥克赫斯。王权数十年不至，领主掌握本地权力。','艾尔德兰王国东境的边防重城奥克赫斯，由世袭领主雷蒙德伯爵治理。王室仍保有宗主权与巡查权。');
 d.description=d.description.replace('{{user}} 是见习战士伯里，古兰之子、妮丝之兄。','{{user}} 是冒险小队队长，初始职业由玩家选定，古兰之子、妮丝之兄。');
 d.description=d.description.replace('01 伯里（玩家）','01 {{user}}（玩家）');
 d.description=d.description.replace('镇内有领主山庄、圣辉大教堂、市井街区、旅店与地下赌场；城外是荒原与黑兽人前哨。','镇内有圣辉大教堂、市井街区、旅店与地下赌场；领主庄园位于镇外安全一侧的西北山上。农户分布在镇子周围，东南恶劣荒地是敌对的黑兽人前哨，与人类城镇没有相连道路。');
 d.description=d.description.replace('<focus> 与 <injury> 不使用 at。','<focus> 不使用 at。');
 d.description=d.description.replace(/【玩家伤情】[\s\S]*?(?=【后台与正文的边界】)/,'');
 d.description+='\n\n【地图、住宿与房间事实】\n地图由卡内脚本显示，包含全域、镇内、旅店一层与二层；浏览、切层、点门和拟定行动都不等于移动、拜访成功或时间推进。只有玩家发送行动，且正文确实发生对应事实后，才输出回执。未抵达镇子前不提供镇内和旅店地图，只有全域地形可供浏览。塞西莉亚是教堂人物，不属于初始队伍。不要在正文另造地图 HTML 或按钮。\n旅店二层同一侧一排六门：01 {{user}}（玩家）、02 古兰（母亲、独立住客）、03 伊丝娜、04 妮丝、05 奥萝拉、06 爱德。古兰不是领队，不属于冒险者小队。房号仅作界面导览，不新增后台地点 ID；未加入的爱德不提前入住。npc.location=inn 只证明人在旅店，不能证明在卧室；拜访先敲门，依据回应展开后续互动。\n<room npc="gulan" state="together" />\n仅当正文已经确认与古兰夜间同住时申报，须在抵镇后、双方均在旅店、夜晚或深夜，且满足后台好感和阶段条件。不能用此标签申报普通串门或和其他角色同房，也不能自行写固定房号状态。\n<room state="separate" />\n表示已经分开住宿。room 可用 at 指定本轮区间内发生时间；同住与分开都不是每轮重复申报的固定字段。\n\n【经济与补给事实】\n<economy op="work" tier="odd" />\nwork 的 tier 使用 odd（6小时）、guild_normal（8小时）、guild_high（24小时）、church_paid（3小时）、church_volunteer（3小时）。如实申报本轮实际工时，默认在轮末结算，开局及保底时间不能抵工时。短差（含伊丝娜 steady_work）、公会、教会付费帮工和爱德急件合计每个游戏日最多结算一次。志愿服务也占用工时。同一段时间不能用于两份差事。爱德急件 1 至 4 各需 3、2、4、1 小时，仅在工作完成时申报对应 event_resolve。\n<economy op="repay" npc="aurora" tier="part" />\nrepay 仅用于 aurora 或 nise，tier 为 part 或 all；必须实际还款且已知该债务。\n<economy op="donate" npc="cecilia" tier="small" />\ndonate 的 tier 为 small 或 large，仅申报实际完成的捐助。\n<economy op="buy_supply" count="5" />\n表示在镇上或旅店实际购入补给；count 为 1～99 的整数，后台按背包剩余容量和实际入库量收费。经济标签可用 at 指定本轮时间，不接受 amount、gold、delta、value、add 等金额数值字段。只有事实发生时才申报，不因点击界面草稿而自动结算。\n';
 d.description+='\n【回忆相册】\n相册开局固定显示古兰、伊丝娜、妮丝、奥萝拉四人的独立分区；后续女性角色须在相识并取得立绘后新增分区。相册由后台按已配置的数值、标记或事件条件自动收录，不因浏览或设为默认立绘而解锁。未配置的图片与条件不得自行编造；无需另写 CG HTML 或图片地址。\n';
 d.description+='\n【对白气泡与发言格式】\n将说话人姓名与对白单独起行，写作 角色名：“对白内容”。已有表情图的角色可用 角色名：[表情ID]“对白内容”，每条对白只标一次，同一人前后神情不同可分两条。根据说话人当下表现出的神情、语气和动作选择表情；情绪不明或没有匹配图时沿用普通对白格式。标记只表示每句对白的神情，造型由已结算的剧情和工作状态决定。保持叙事及回执要求，不替玩家写发言。\n'+bubblePrompt.join('\n')+'\n';
 d.creator_notes="奥克赫斯 0.3.28-prologue-mystery（V2）。\n叙事与回执严格遵循角色描述、系统提示及后台最新台账；不得提前剧透未揭晓的隐藏身份或未发生的暗线剧情。";
 d.description+='\n【同伴档案回执】\n仅在正文已经发生，且玩家在场并直接参与时记录古兰、伊丝娜、妮丝或奥萝拉的档案事实。\n<milestone npc="isna" kind="promise" note="约好次日清晨一同去公会。" />\nkind 使用 promise（约定）、entrustment（托付）或 shared_experience（关键共同经历），note 是不超过 100 字的单行事实摘要。普通聊天不记，已有 event_resolve 的同一事件不要再记一遍。\n<encounter npc="isna" />\n仅在本轮明确发生一场亲密经历时输出一次；可选 parts 为逗号分隔的 head,chest,hips,legs,hands，仅填正文明确记载的部位。position 填明确记载的体位（最多 24 字）；penetrative、internal 分别报告明确的插入、内射事实，值只可填 yes 或 no；仅在 internal=yes 且正文给出了精确毫升数时使用 volume_ml。无法确定的属性省略；不得猜测或补写数字、次数、过往经历。两类标签均可使用 at，省略时按轮末结算。\n';
 d.tags=[...new Set([...(d.tags||[]),'地图整合','回忆相册','对白气泡','同伴档案'])];
 const echoImages=buildCatalog(ROOT).filter(item=>item.unlock.some(rule=>rule.type==='echo'));
 d.extensions.regex_scripts=[
  {id:'okh-display-opening-marker',scriptName:'奥克赫斯 · 隐藏开场标记',findRegex:'/<!--okh-opening-->/g',replaceString:'',trimStrings:[],placement:[2],disabled:false,markdownOnly:true,promptOnly:false,runOnEdit:true,substituteRegex:0,minDepth:null,maxDepth:null},
  ...echoImages.map(({id,src})=>({
   id:'okh-display-echo-'+id,scriptName:'奥克赫斯 · 残响插图',
   findRegex:imagePattern(id).toString(),
   replaceString:'<img alt="残响插图" src="'+src+'">',trimStrings:[],placement:[2],disabled:false,
   markdownOnly:true,promptOnly:false,runOnEdit:true,substituteRegex:0,minDepth:null,maxDepth:null
  })),
  {id:'okh-display-hide-status',scriptName:'奥克赫斯 · 隐藏后台回执与流式片段',findRegex:'/<status_bar\\b[^>]*>[\\s\\S]*?(?:<\\/status_bar\\s*>|$)/gi',replaceString:'',trimStrings:[],placement:[2],disabled:false,markdownOnly:true,promptOnly:false,runOnEdit:true,substituteRegex:0,minDepth:null,maxDepth:null},
  {id:'okh-display-content-wrapper',scriptName:'奥克赫斯 · 去除正文包装',findRegex:'/<\\/?content\\b[^>]*>/gi',replaceString:'',trimStrings:[],placement:[2],disabled:false,markdownOnly:true,promptOnly:false,runOnEdit:true,substituteRegex:0,minDepth:null,maxDepth:null},
  {id:'okh-dialogue-bubble',scriptName:'奥克赫斯 · 对白气泡与发言美化',findRegex:'/(?:^|\\n)([\\u4e00-\\u9fa5A-Za-z0-9_]{1,10})[：:]\\s*(?:\\[(?:([A-Za-z0-9_-]{1,32})|[^\\]\\r\\n]{0,64})\\]\\s*)?[“「]((?:(?![\\r\\n]{2,}|[”」])[\\s\\S])+)[”」]/g',replaceString:'\n<div class="okh-dlg-row side-left" data-okh-dlg data-okh-speaker="$1" data-okh-face="$2" style="display:flex;align-items:flex-start;margin:16px 0;gap:12px;position:relative;box-sizing:border-box;"><div class="okh-avatar" data-okh-ava="$1" style="flex:0 0 64px;width:64px;height:80px;border-radius:4px;border:1px solid rgba(226,199,146,0.4);background:#181d25;background-size:cover;background-position:center;display:flex;align-items:center;justify-content:center;color:rgba(226,199,146,0.9);font-size:24px;font-weight:bold;cursor:pointer;box-sizing:border-box;box-shadow:0 2px 8px rgba(0,0,0,0.4);"></div><div class="okh-dlg-col" style="display:flex;flex-direction:column;max-width:min(82%,640px);align-items:flex-start;box-sizing:border-box;"><div class="okh-speaker-name" data-okh-dlg-name style="font-size:12px;color:#9b8764;margin-bottom:4px;letter-spacing:0.5px;text-align:left;padding-left:2px;">$1</div><div class="okh-dlg-bubble" data-okh-dlg-body style="padding:10px 16px;font-size:14.5px;line-height:1.68;box-shadow:0 4px 16px rgba(0,0,0,0.35);word-break:break-word;background:linear-gradient(135deg,rgba(27,32,40,0.96),rgba(18,22,28,0.94));border-left:2px solid rgba(226,199,146,0.55);border-right:1px solid rgba(211,216,222,0.12);border-top:1px solid rgba(211,216,222,0.12);border-bottom:1px solid rgba(211,216,222,0.12);border-radius:2px 12px 12px 12px;color:#f0dfbe;text-align:left;box-sizing:border-box;">$3</div></div></div>',trimStrings:[],placement:[2],disabled:false,markdownOnly:true,promptOnly:false,runOnEdit:true,substituteRegex:0,minDepth:null,maxDepth:null}
 ];
 d.extensions.tavern_helper={scripts:[{type:'script',enabled:true,id:'okh-complete-autostart',name:'奥克赫斯 · 地图与状态栏完整后台 2.1.1',content:runtime,info:'唯一完整后台；读取当前聊天存档，自动挂载地图手札，沿用原有计时、事件与回滚。',button:{enabled:false,buttons:[]},data:{},export_with:{data:true,button:true}}],variables:{}};
 d.extensions.okh_build={album_catalog_sha256:sha(readText(path.join(ROOT,'回忆相册/目录.json'))),album_catalog_count:JSON.parse(fs.readFileSync(path.join(ROOT,'回忆相册/目录.json'),'utf8')).length,format:1,core_version:'2.1.1',schema_version:3,source_card_sha256,runtime_sha256:sha(runtime),map_views:['region','town','ground','upper'],room_order:['player','gulan','isna','nise','aurora','ed'],assets,licenses:{'map-ink.woff':readText(path.join(ROOT,'地图预览/字体/OFL.txt'))}};
 const out=path.join(ROOT,'最新角色卡/奥克赫斯.json');fs.mkdirSync(path.dirname(out),{recursive:true});
 const text=JSON.stringify(card,null,2)+'\n';fs.writeFileSync(out,text);
 if(fs.readFileSync(out,'utf8')!==text)throw Error('角色卡写入回读不一致');
 const dist=path.resolve(ROOT,'../dist');fs.mkdirSync(dist,{recursive:true});
 fs.writeFileSync(path.join(dist,'奥克赫斯.json'),text);
 fs.writeFileSync(path.join(dist,'okh_complete_autostart.js'),runtime);
 console.log('已生成地图整合角色卡：'+out+' · '+Buffer.byteLength(text)+' 字节');return{card,path:out};
}
if(require.main===module)buildCard();
module.exports={buildCard,ASSETS};
