/**
 * @module      build_sealed_pack
 * @updated     2026-12-25 19:05
 * @status      active
 * @reason      扩充密封群像事件库至全六卷共 60 则事件（原有 36 则及一二幕增补 24 则），同 31 条动态包与 r2 资金标签统一编入 okh_sp1 密封载荷
 * @deps        build_w09
 * @provides    { SEAL_PREFIX, GATE_CODE_MAP, encodeSealedBytes, buildSealedRuntimePack }
 */
'use strict';

const assert = require('node:assert/strict');
const { compileW09Artifacts } = require('../讨论归档/世界书重构/W09/build_w09.cjs');

const SEAL_PREFIX = 'okh_sp1:';
// 0x6f6b6834 = 'okh4' 固定流掩码种子，保证连续两次构建字节完全一致（确定性构建 V01）
const STREAM_SEED = 0x6f6b6834;

const GATE_CODE_MAP = Object.freeze({
  rejection_evidence: 'g_0207',
  modern_active: 'g_r2',
  modern_lynn_active: 'g_r2_lynn',
  act2_first_arrival: 'g_a2_open',
  act2_3_modern: 'g_a23_mem',
  act4_waking_normal: 'g_a4_calm',
  act4_plus_decline: 'g_a4_wane',
  act5_opening_discovery: 'g_a5_open',
  act5_plus_connected: 'g_a5_link',
  act5_truth_uncovered: 'g_a5_core',
  act6_plus: 'g_a6',
  epilogue_both_settled: 'g_a6_end',
  turn_candidate_hook: 'g_h0801',
  offscreen_or_aftermath: 'g_h0802'
});

function _nextMaskByte(stateObj) {
  let x = stateObj.s >>> 0;
  x ^= (x << 13) >>> 0;
  x ^= (x >>> 17) >>> 0;
  x ^= (x << 5) >>> 0;
  stateObj.s = x >>> 0;
  return (x & 0xff) >>> 0;
}

/**
 * 对 UTF-8 字符串执行确定性流掩码加 Base64 密封编码（防止文本编辑器或全卡明文扫描直接暴露未解锁条目词面）
 * @param {string} plainJson
 * @returns {string}
 */
function encodeSealedBytes(plainJson) {
  const src = Buffer.from(plainJson, 'utf8');
  const out = Buffer.allocUnsafe(src.length);
  const st = { s: STREAM_SEED };
  for (let i = 0; i < src.length; i++) {
    out[i] = src[i] ^ _nextMaskByte(st);
  }
  return SEAL_PREFIX + out.toString('base64');
}

function _pickProbeFingerprint(content, staticCompactCorpus) {
  const compact = String(content || '').replace(/\s+/g, '');
  const baseStart = Math.min(12, Math.max(0, Math.floor(compact.length / 4)));
  for (let offset = baseStart; offset + 18 <= compact.length; offset += 3) {
    const slice = compact.slice(offset, offset + 18);
    if (!/[<>]/.test(slice) && staticCompactCorpus.indexOf(slice) < 0) {
      return slice;
    }
  }
  const fallback = compact.slice(baseStart, baseStart + 18);
  assert.ok(fallback.length >= 12 && staticCompactCorpus.indexOf(fallback) < 0, '无法提取与静态书互斥的动态特征串');
  return fallback;
}

function _mapRealmCode(worldStr) {
  if (worldStr === 'fantasy') return 'r1';
  if (worldStr === 'modern') return 'r2';
  return 'any';
}

/**
 * 从 W01—W08 真源编译密封运行时数据包及摘要元数据
 * @returns {{sealed:string, staticCount:number, dynamicCount:number, rawPack:Object}}
 */
function buildSealedRuntimePack() {
  const { staticCard, dynamicBundle } = compileW09Artifacts();
  const leadSet = new Set(['角色心智·妮丝', '角色全案·妮丝']);

  const staticEntries = staticCard.data.character_book.entries.map(function (entry) {
    const scopeInfo = dynamicBundle.staticScopeMap[entry.id];
    const realmScope = (scopeInfo && scopeInfo.worldScope === 'shared') ? 'shared' : 'r1';
    return {
      uid: 'static_' + entry.id,
      id: entry.id,
      comment: entry.comment,
      keys: entry.keys.slice(),
      constant: Boolean(entry.constant),
      enabled: Boolean(entry.enabled),
      ignoreBudget: Boolean(entry.extensions && entry.extensions.ignore_budget),
      depth: entry.extensions.depth,
      order: entry.insertion_order,
      realmScope: realmScope,
      isLeadProfile: leadSet.has(entry.comment),
      isOptLeon: entry.comment === '学院旧识·莱昂',
      isFriendship: entry.comment === '四人的六对横向友谊',
      content: entry.content
    };
  });

  const staticCompactCorpus = staticEntries.map(function (s) {
    return String(s.content || '').replace(/\s+/g, '');
  }).join('\n');

  const dynamicEntries = dynamicBundle.entries.map(function (dyn) {
    const gateCode = GATE_CODE_MAP[dyn.gate];
    assert.ok(gateCode, '未映射的动态路由门禁: ' + dyn.gate);
    return {
      uid: dyn.id,
      comment: dyn.comment,
      keys: dyn.keys.slice(),
      constant: Boolean(dyn.constant),
      ignoreBudget: Boolean(dyn.ignoreBudget),
      depth: dyn.depth,
      order: dyn.order,
      realm: _mapRealmCode(dyn.world),
      gate: gateCode,
      isLeadProfile: leadSet.has(dyn.comment),
      content: dyn.content,
      partialContent: dyn.letterFactOnlyContent || '',
      fingerprint: _pickProbeFingerprint(dyn.letterFactOnlyContent || dyn.content, staticCompactCorpus)
    };
  });

  // v0.8 全六卷共 36 则代表群像事件压缩起笔（每卷 6 则，2-3 句留白简报，经 okh_sp1 流掩码密封存储）
  const eventCatalog = [
    // ── 卷 01（6 则）：相处与回声 ──
    {
      id: 'e54',
      volume: 1,
      realm: 'r2',
      topicKey: 'dress_pick',
      pickBrief: '奥罗拉请妮丝帮忙挑一条周末穿的裙子。妮丝指了指其中一条，“这条你给我看三次了。你是不是就等着我说它好看？”',
      knownTargetBrief: '奥罗拉请妮丝一起参详周末出门要穿的裙子款式与配色（妮丝已知同行对象，略去揭晓包袱，只自然聊裙子与搭配）；聊过不代表已经买下。',
      afterMissedBrief: '周末那次约定未能成行，奥罗拉独自穿着之前买下的裙子逛了旧书市，顺手发来一张书市照片并问起买裙子的店名；不替主角补记失约过错。'
    },
    {
      id: 'e60',
      volume: 1,
      realm: 'r2',
      topicKey: 'exam_paper_entrust',
      entrustBrief: '妮丝翻出旧本子里一张挑出题意漏洞的满分试卷，郑重嘱托若有机会向另一边讲起自己，别从生病讲起，要从自己从前厉害的地方讲起；只留下托付，不越界送达。'
    },
    {
      id: 'e61',
      volume: 1,
      realm: 'any',
      topicKey: 'exam_paper_reply',
      r1QuestionBrief: '听完关于替老师重出试卷的趣事，小法师觉得既解气又威风，顺口托你日后帮她问一句：那张卷子最后有没有人拿到满分？问完停在此处等待往后实际转述。',
      r2AnswerBrief: '听到你转述来的那句追问，妮丝笑着答起当年唯一拿满分的同学，又忽然追问你当初究竟是从哪一段开始向对方介绍自己的，把回答留给玩家。'
    },
    {
      id: 'e47',
      volume: 1,
      realm: 'r1',
      topicKey: 'scout_commission',
      agreedBrief: '商队领队与伊丝娜核清北境险段的路线估价与分成条款、收好委托书后，才另拿出一张庆典节目单单独询问她闭幕当晚愿不愿同行听曲；公事与私邀分开留白，是否婉拒或看单交由当事人当下决定。'
    },
    {
      id: 'e03',
      volume: 1,
      realm: 'r2',
      topicKey: 'old_notebook_quiz',
      existingBrief: '妮丝精神不错，翻开手边旧演算本递出一张当年自己拟的试卷，最后一道只写了题目、底下整页空白，姓名栏旁还留着一行小字批注；只落到递本子与留白处，答不答题交给玩家。',
      freshBrief: '妮丝拿旧演算本垫纸写字，忽然翻到一页空白，抬眼问哥哥愿不愿意做两道她现出的题。嘴上问得客气，笔尖已经在纸上方悬了好一会儿。'
    },
    {
      id: 'e53',
      volume: 1,
      realm: 'r2',
      topicKey: 'reclaim_entrust',
      teasingBrief: '趁着今天精神不错，妮丝半开玩笑地问奥罗拉，从前病重时拜托她多照看哥哥的那件事现在收回还来不来得及；奥罗拉合上手里的书，温和答道受托的那份今天就结束、明天起是自己想见他，余下话头留给在场的人接。',
      colleagueBrief: '妮丝试探着提起从前病重时的嘱托，奥罗拉合上手里的书，只温和问清她眼下究竟在担心什么，不替两人凭空生出未成立的恋情；留出空间让妮丝自己把话说完。'
    },

    // ── 卷 02（6 则）：私话与恋情公开 ──
    {
      id: 'e79',
      volume: 2,
      realm: 'r2',
      topicKey: 'pair_reveal_c3',
      withDressBrief: '你与奥罗拉商量好向妮丝说明正在交往的事，奥罗拉先征询是否由她亲口告诉妮丝；妮丝安静片刻后认出并问起那天赴约穿的是不是自己挑的那条裙子，其余反应按当下情理留白。',
      plainBrief: '你与奥罗拉商量好向妮丝说明正在交往的事，奥罗拉先征询是否由她亲口告诉妮丝；略去未发生过的挑裙子细节，由妮丝自然表达自己眼下想听多少。'
    },
    {
      id: 'e73',
      volume: 2,
      realm: 'r1',
      topicKey: 'four_names_vote',
      playfulBrief: '窗外雨势渐大，众人围坐矮桌晾着头发，伊丝娜拿出四张纸提议各写一个明天最不放心单独和队长去逛庆典的名字、折起同拆；允许留白、同票或各自给出真实理由，具体结果与次日是否提起全凭当下走势。',
      familyBrief: '雨夜同住大客房时，伊丝娜拿纸提议写下最怕逛庆典乱花钱的人，古兰从容写下妮丝的名字并轻轻搁开桌边水杯；仅停留在家人同伴间的打趣，不替未动心的人添写情意。'
    },
    {
      id: 'e74',
      volume: 2,
      realm: 'r2',
      topicKey: 'ten_char_note_game',
      withDressBrief: '下班后妮丝精神不错，伊丝娜提议每人用不超过十字不署名写一句约人出门的话，奥罗拉顺手借着挑裙子的趣事落笔，众人各自换笔迹猜作者；纸条只当私下游戏草稿，发不发出去全由本人决定。',
      plainBrief: '下班后妮丝精神不错，伊丝娜提议每人用不超过十字不署名写一句约人出门的话并互相猜作者（略去未发生过的挑裙细节，奥罗拉写下想让你来接她一类的句子）；草稿不算已发送，留给众人打趣。'
    },
    {
      id: 'e77',
      volume: 2,
      realm: 'r1',
      topicKey: 'pair_reveal_c1',
      slipBrief: '早饭桌上，妮丝原本打好腹稿打算郑重宣布两人正在交往，却在伸手时顺口让奥罗拉把草莓果酱递给男朋友，惹得伊丝娜憋着笑反复追问；妮丝收起折得方正的稿纸看向你，轻声问往后在外头遇上熟人能否也这样介绍你，等玩家亲口定分寸。',
      settledBrief: '既已商量好公开分寸，早饭桌上妮丝顺口将你介绍给同桌伙伴，众人各自反应依真实交情留白；她笑眯眯提议饭后去熟人多的主街走走，去不去交由玩家作答。'
    },
    {
      id: 'e85',
      volume: 2,
      realm: 'r1',
      topicKey: 'extra_vote_morning',
      brief: '次日早饭桌旁，参与者主动提起昨晚那场没分出胜负的纸条表决，妮丝把纸笔推到你面前请你补写一票，还添了一行小字要求简述理由并提出解决办法；秘密选票只由本人自愿揭晓，去留与答法全交给玩家。'
    },
    {
      id: 'e86',
      volume: 2,
      realm: 'r2',
      topicKey: 'note_game_round2',
      sharedBrief: '手机收到一张只拍了四张无署名十字纸条的照片，旁边还躺着半瓣橘子，邀你猜哪句出自谁手；照片只展示经本人同意分享的内容，你猜笔迹、猜口吻或追问算不算真邀约都由你定。',
      promptOnlyBrief: '姑娘们暂且把昨晚各自的纸条留作私密，只拍来一张新写的小纸条说现在轮到你出题；愿不愿意接着玩、写什么内容全凭你兴致。'
    },

    // ── 卷 03（6 则）：恋爱以后的生活 ──
    {
      id: 'e89',
      volume: 3,
      realm: 'r1',
      topicKey: 'separate_festival_date',
      brief: '约好去逛庆典的清晨，已换好衣服的妮丝临出门却从门缝探出半张脸，请你先一步去广场喷泉边等她，想试一回在人群里一眼彼此认出的正式约会；是顺着她先去广场还是在门口陪她一起走，留给玩家接话。'
    },
    {
      id: 'e94',
      volume: 3,
      realm: 'r2',
      topicKey: 'wednesday_schedule',
      campusRomanceBrief: '妮丝翻开那本停在十九岁深秋的旧演算本，指着新抄好的课表推到你面前，把几处改动用彩笔圈出来，说星期三满课又有同学聚餐、转而认真问你星期四有没有空；两人对着日程商量见面时间，留给玩家作答。',
      wardRomanceBrief: '妮丝翻到旧演算本最后留白的那一页，提笔添下一行想先挑条喜欢的裙子试试的小字，盘算着往后见面怎么安排；不替未来擅自定日期，只停在她抬头征询你意见的地方。',
      familyPickupBrief: '妮丝翻到旧演算本里记着奖学金与复学规划的折页，把新抄好的课表推过来，圈出星期三下午满课的那一行，笑着问哥哥星期四放学顺不顺路来接她；纯按家人相处留白，不添未成立的恋爱称呼。'
    },
    {
      id: 'e95',
      volume: 3,
      realm: 'r2',
      topicKey: 'three_photos_miss_you',
      brief: '班次错开的傍晚，伊丝娜接连发来三张随手拍的路边小摊、神似熟人的流浪猫和荒唐货车标语，隔了会儿才又补来一句说前面三条其实都是想你了；她没催你立刻回电，留给玩家忙完后自由接句。'
    },
    {
      id: 'e101',
      volume: 3,
      realm: 'r1',
      topicKey: 'third_request_date',
      brief: '约会临近尾声、刚陪她逛过两处小铺，路过路口热果酒摊时奥罗拉笑了一下却放慢脚步没有过去，坦白说出门前约定今天最多只提两个要求怕没完没了；停在路口灯影下，留给你决定要不要陪她再迟一点回去。'
    },
    {
      id: 'e107',
      volume: 3,
      realm: 'r1',
      topicKey: 'pottery_workshop',
      romanceBrief: '两人头一回在镇上手工作坊学拉陶坯，轮盘停下时古兰手里剩下一只壁厚得几乎盛不下几口水的小杯子，却坦然请师傅再讲一遍刚才没学会的地方；若你也动手试了一只，烧不烧制留作纪念全看两人商量。',
      familyBrief: '路过镇上手工作坊试着学做陶器时，古兰拉出一只壁厚结实的小杯子，端详片刻后平心静气请师傅再演示一遍手法；按同行家人与长辈日常相处留白，邀不邀你一起试试交给玩家。'
    },
    {
      id: 'e108',
      volume: 3,
      realm: 'r2',
      topicKey: 'movie_front_row',
      brief: '按约定来到影厅，原本选了正中视野的古兰快入场时却留意到前一排边上有两个连着且扶手能抬起的空位，轻声问你要不要换过去试试牵着手看会不会漏掉情节；换不换位与如何作答全交给玩家。'
    },

    // ── 卷 04（6 则）：六对友谊与街坊 ──
    {
      id: 'e_chip',
      volume: 4,
      realm: 'r1',
      topicKey: 'crystal_workshop_pick',
      normalBrief: '在霜叶谷冰晶工坊挑练习片时，妮丝一连退回三块带纹毛片，举起第四块对着窗光指给你看那道浅纹恰好绕开了要刻术式的一角；挑片与问价暂不自动扣款，是否再添购精制片留给两人当场商量。',
      tightBudgetBrief: '在霜叶谷冰晶工坊挑练习片时，妮丝对着窗光仔细甄选出浅纹恰好绕开刻纹区的练习片，盘算着替共同旅费省下开销；不替玩家强买高价精制片，成交与否全看现场决定。'
    },
    {
      id: 'e123',
      volume: 4,
      realm: 'r1',
      topicKey: 'hotspring_bath',
      groupTicketBrief: '温泉镇浴场门口，散票每人五银、十次澡票一册二十银；伊丝娜先向柜台打听清楚整本能否拆开共用，才回头数今天来了几人并问大家怎么凑最划算，实付金额按最终敲定方式结算。',
      bathStayBrief: '晚饭已有旁人照管，奥罗拉与古兰结伴去浴场泡汤，原本说好谁先觉得热就先开口，结果两人都耐着性子等对方，出来后并排坐在廊下喝酸梅水；留给玩家随后碰见时自由搭话。'
    },
    {
      id: 'e130',
      volume: 4,
      realm: 'r2',
      topicKey: 'borrowed_notes_margin',
      warmBrief: '老同学发消息想再借一次传了好几届的课程笔记，妮丝翻开页边看见历届借阅人添上的几句打趣批注；她要不要挑一条回复、或趁有精神添上一句，按当下兴致与意愿留白。',
      boundaryBrief: '老同学想再借课程笔记，翻页时发现从前有人在页边添了字；若妮丝介意私人笔记被乱画，对方会认真致歉并商量另留一份复印副本，绝不强求她配合。'
    },
    {
      id: 'e114',
      volume: 4,
      realm: 'r2',
      topicKey: 'supermarket_price_check',
      brief: '刚下夜班的伊丝娜往群里连拍两张超市纸巾与洗衣液价签，央着妮丝帮她算哪份单价更划算，打趣说被吐槽两句更能提神；若妮丝眼下有精神便顺手比价反问，不想算也能随时回一句暂停营业。'
    },
    {
      id: 'e119',
      volume: 4,
      realm: 'r1',
      topicKey: 'tailor_tail_pocket',
      pendantBrief: '伊丝娜请奥罗拉改旧外套，除了量腰身还照着吩咐试坐试蹲，成衣后摆留出方便尾巴活动的暗褶，衣袋内侧还另缝了一个刚够放下那两枚坠子的小暗袋；留给现场众人打趣试穿，不替伊丝娜泄露额外秘密。',
      plainBrief: '伊丝娜请奥罗拉改旧外套，照着要求试了几个伸展动作，成衣后摆留出方便尾巴活动的暗褶，内侧还替她平时常怕弄丢的随身小物单独缝了合手的小暗袋；试穿与搭话留给玩家接续。'
    },
    {
      id: 'e122',
      volume: 4,
      realm: 'r2',
      topicKey: 'secret_bus_breakfast',
      codeBrief: '伊丝娜下夜班常与一早去河边的古兰搭上同一班清晨早车去那家刚开门的早餐铺，两人早约好碰头就发鹅表情当暗号；此刻古兰正对着聊天框里一排相近的禽类图标短促叹气，分不清哪只才是鹅，留给旁人自由搭话。',
      firstBrief: '清晨早班车刚好把刚下夜班的伊丝娜和准备去河边的古兰送到同一家刚开门的早餐铺，两人拼桌聊起河边那只总抢座位的鹅，自然留下一份休息日的小默契。'
    },

    // ── 卷 05（6 则）：偏心与失和 ──
    {
      id: 'e138',
      volume: 5,
      realm: 'r2',
      topicKey: 'group_assignment_80',
      brief: '提起从前一次小组作业，旧组员坦言当年妮丝半夜重改了全组稿件又临场替人讲完，虽然拿了高分请过奶茶，却让搭档上台手足无措；若妮丝翻群聊查见凌晨三点多发出的终稿时间，让她自己面对那行时间记录，不强迫玩家替任何一方评理。'
    },
    {
      id: 'e145',
      volume: 5,
      realm: 'r1',
      topicKey: 'math_problem_tease',
      brief: '妮丝把伊丝娜某次算错账的趣事隐去名字编成了算术题，席间伊丝娜跟着笑完，回去却破天荒向旅店掌柜借纸自己算账，点出那三枚磕了缺口的银币细节任谁都认得出；妮丝要不要立刻换题、两人如何收场留给当下互动。'
    },
    {
      id: 'e146',
      volume: 5,
      realm: 'r2',
      topicKey: 'reclaim_entrust',
      brief: '重提从前病重时把哥哥托付给奥罗拉的旧话，奥罗拉说那份托付今日起就算结束、明天起是自己想见他，这回妮丝没笑，声音发紧地说自己那时以为快撑不住了、鼓了好大勇气才敢来认后悔，请奥罗拉先别赢她；把两人的难处与停顿原样留住，不替主角插话裁决。'
    },
    {
      id: 'e147',
      volume: 5,
      realm: 'r1',
      topicKey: 'declined_without_asking',
      brief: '学院送来一份需要远行的邀约，古兰在城里遇上来人便先代妮丝回绝了，得知对方已经换人后，妮丝声音很轻地说自己其实也打算不去，只是想亲手写信说明缘由并问下回还能不能再请她；母女间的僵局留给她们自己开口，玩家是否搭话全看意愿。'
    },
    {
      id: 'e150',
      volume: 5,
      realm: 'r1',
      topicKey: 'ledger_dispute_seat',
      brief: '小队饭桌上临时同伴嫌账目分得不公，奥罗拉原想听对方把话说完，古兰在旁坐下只平静问了一句哪一笔，对方立刻改口说自己记错了；饭后奥罗拉搁下筷子请古兰下回对账时坐远些，两边各有委屈与缘由，按实际账目留白不急着判谁对错。'
    },
    {
      id: 'e160',
      volume: 5,
      realm: 'r2',
      topicKey: 'she_waited_this_time',
      brief: '再与旧组员合写一份简短通讯稿时，妮丝在自己副本上润色好了两句顺序却忍住没直接替人改，只发消息问对方要不要看一眼；次日收到对方回复说还是喜欢原来的版本，妮丝把两份稿子摊到你面前问实话，忍不忍得住照原稿交上去留给当下发展。'
    },

    // ── 卷 06（6 则）：争吵与次日余波 ──
    {
      id: 'e161',
      volume: 6,
      realm: 'r1',
      topicKey: 'spell_demo_quarrel',
      brief: '又有人请妮丝演示小术式，她刚站起来，伊丝娜已经笑着替她推掉了。人散后，妮丝还攥着伊丝娜的袖口，声音压得很低。“你怎么又替我答了？”'
    },
    {
      id: 'e162',
      volume: 6,
      realm: 'r2',
      topicKey: 'same_day_invite_clash',
      knewDateBrief: '妮丝得知奥罗拉选在同一天邀你出门，脱口说自己不该什么都讲，奥罗拉停下手里的活承认听见她的计划时心里确实动过念头，且知晓具体日期；两人把真实心思摊在明面上，邀约去留由各自决定，不替玩家安排行程。',
      unknowingDateBrief: '妮丝得知奥罗拉恰好打算在同一天邀你出门，忍不住疑心她故意抢先，奥罗拉坦然承认自己也喜欢你，却同样动气地反问自己根本不知今天是什么日子、为何连问都不问一声；误会与委屈如实摊开，留待当场说清。'
    },
    {
      id: 'e166',
      volume: 6,
      realm: 'r2',
      topicKey: 'finish_my_sentence',
      brief: '一场共同讨论中，古兰二度准确归纳了奥罗拉的前半段意见便准备转向下一位，奥罗拉没有坐下，当场礼貌却坚定地请她让自己把最后一句反对意见说完；散会后的尴尬与两人各自的原委原样留出，交由在场各方商量。'
    },
    {
      id: 'e179',
      volume: 6,
      realm: 'r1',
      topicKey: 'watch_cost_r1_doubt',
      planBrief: '翻到从前写下的一份宽裕研究计划，妮丝算着当年遇险时古兰和路人的距离，轻声问你有没有想过假如当年没有许下那个愿、你那天也许本来就能活下来，那样她今天还能照旧当她的法师；别急着替她把话收回，允许她发泄一时酸楚、独处或等你回答。',
      generalBrief: '望着眼前本想亲手做完却力不从心的事，妮丝翻来覆去算起当年那场意外的各种可能，压着声音问你有没有想过万一那天你本来就能撑下来、她不必付出这么多代价会怎样；停在她的沉默处，不替旁白证实另一种可能，把回应留给玩家。'
    },
    {
      id: 'e180',
      volume: 6,
      realm: 'r2',
      topicKey: 'watch_handover_r2_doubt',
      askBrief: '得知或许存在换人接手歇一歇的办法后，妮丝愣了半晌，看着还在权衡风险的你一时失控问出你怎么还不开口，话出口自己先怔住，低声坦白刚才竟真在等你替她；玩家可迟疑、拒绝冒险或提出条件，绝不因此自动触发交接。',
      offeredBrief: '既然你早先已经主动提过愿意替她接手，妮丝安静片刻，抬头轻轻问你当初说那句话的时候她是不是不小心笑了出来，又怕你真的去熬那些最难熬的日子；情绪与顾虑都留给两人慢慢商量。',
      lightBrief: '夜色深了，妮丝见你伏在桌边疲倦睡着，小声嘀咕了一句好不容易想撒一回娇你怎么比我还困；只停留在寻常一晚的体谅与撒娇，不提前吐露她尚未得知的任何真相。'
    },
    {
      id: 'e181',
      volume: 6,
      realm: 'r1',
      topicKey: 'pass_the_salt',
      after161Brief: '那场演示争执之后，晚饭桌上，妮丝和伊丝娜坐得伸手就能碰到，却偏要隔着你传一次盐。伊丝娜把盐瓶递到你手里，客客气气地又加了一句，“劳驾，替我提醒她，盖子松了。”',
      lightBrief: '晚饭桌旁妮丝与伊丝娜正因未解的小别扭暗暗赌气，盐瓶就在手边一臂之内却偏要隔着你来回递送和传话；只围绕眼前这顿怄气的晚饭留白，任你选择照传还是换个座位，不凭空推断此前发生过更重的争执。'
    }
  ];

  // 按现场与对话筛选，候选的先后次序不参与评分。
  eventCatalog.push(...require('./early_events.json'));

  const rawPack = {
    schema: 'okh_runtime_lore_v1',
    version: dynamicBundle.version,
    tokenBudget: staticCard.data.character_book.token_budget,
    scanDepth: staticCard.data.character_book.scan_depth,
    friendshipPattern: '朋友们|姐妹',
    heroines: [
      { code: 'c1', pattern: '妮丝|阿格莉|妮娅|妹妹' },
      { code: 'c2', pattern: '伊丝娜|野猫' },
      { code: 'c3', pattern: '奥罗拉|护士长' },
      { code: 'c4', pattern: '古兰|母亲|古兰师傅|教授|导师' }
    ],
    staticEntries: staticEntries,
    dynamicEntries: dynamicEntries,
    eventCatalog: eventCatalog,
    r2EconomyLabels: {
      balanceLabel: '个人生活费',
      grantLabel: '专项经费',
      unitLabel: '元',
      varHintLine: "_.add('rmb', -49); // 日常开销填负数、明确到账填正数（单位：元；仅问价或未实际付款勿写）"
    },
    watchStoryUi: {
      echoLabel: '轻按表盖 · 接收异地回响',
      echoEmptyLabel: '怀表安静走针，眼下暂无新的回响',
      echoEmergencyLabel: '表壳骤然发烫，另一侧似有紧急异象传来',
      echoReceivedTpl: '怀表轻轻一震，收到 {count} 条来自另一侧的回响片段。',
      echoNoneResult: '指尖贴着温热表壳静听片刻，眼下暂无新的回响传来。',
      shiftLabel: '夜深凝神 · 借怀表赴另一侧',
      arrivalLabels: {
        next_morning: '接至当地次晨',
        keep_night: '留在该侧当晚'
      },
      shiftSuccessTpl: '表盖合拢又微温一闪，意识已稳稳落向另一侧现场。',
      shiftFinalSuccess: '完成了这最后一次跨侧同步后，表盖温度缓缓退去，只余准点清脆的机械走针声。',
      blockLocked: '须待第五幕开场揭示落定后，方能主动凝神跨侧',
      blockUnlinked: '联系已自然停驻，怀表只剩准点走针声',
      blockDanger: '眼下身处险情或急事之中，怀表不提供脱险特权',
      blockDaytime: '仅限安全夜晚主动凝神触发，白日与寻常入睡不自行换界',
      blockCooldown: '同一夜已凝神往返一次，须待次夜方再恢复',
      epilogueTitle: '联系已停驻 · 两侧各自安好',
      epilogueBody: '两条时线各自安稳落地，怀表恢复成一枚寻常的旧黄铜表。过往回忆都留在心里，此后你可以随时在两处现场之间自由切换续玩——离开的一边会精确停在当下这一刻，等你回来接着往下走。',
      switchToR2Label: '暂别雪谷 · 切往现代病房续玩',
      switchToR1Label: '暂别病房 · 切回霜叶谷续玩',
      epiloguePauseNote: '离开的一侧将精确停留在离开那一刻，日期不追赶、新记忆不跨侧',
      epilogueDefaultPause: '对方正停在你上回离开那一刻，随时可回去接着往下聊',
      epilogueSwitchedTpl: '画面柔和定格，已回到另一侧你上回离开的那一刻。',
      watchStillNote: '联系已停驻，怀表只剩准点机械走针声，过往记忆长存。'
    },
    actProgressionHints: {
      act1Ready: "【阶段推进参考（仅当本轮剧情自然走到离别或沉睡收尾节点时选填，绝不强行提前推进阶段）】若本轮已走到第一幕自然转折收尾，可在末尾 <UpdateVariable> 选填 _.insert('storyOps', { action: 'enter_act2', closing: true, bridgeNote: '承接上一刻余留的牵挂或动作' }); 或正式入场时填 _.set('storyAction', 'enter_act2');。",
      act2Init: "【阶段推进参考】第二幕刚落入圣白桦第七特护病房，待初醒认清现场并接住眼前话头后，可在末尾选填 _.set('storyAction', 'settle_act2_intro'); 转入常规日常。",
      act2Daily: "【阶段推进参考】第二幕日常与观察渐稳、准备进入更深的相处与查证阶段时，可选填 _.insert('storyOps', { action: 'settle_act2_intro', toAct3: true });；确有临床观察或线索实证时可选填 _.insert('storyOps', { action: 'record_observation', kind: 'check', note: '简短记录' }); 或 _.insert('storyOps', { action: 'record_clue', level: 'observation', note: '线索简记' });。",
      act3: "【阶段推进参考】第三幕仅在主角亲自呼唤并唤醒霜叶谷那一刻，方可在末尾选填 _.insert('storyOps', { action: 'enter_act4', wokeByUser: true, bridgeNote: '醒来承接句' }); 回归第一侧（严禁旁人代唤）。",
      act4Calm: "【阶段推进参考】第四幕回归后先过一段如常日子；仅在经历足够平稳日常后再出现偶发失手时，可选填 _.insert('storyOps', { action: 'enter_act4_decline', afterCalmPeriod: true });；倾听怀表回响可填 _.set('storyAction', 'listen_echo');。",
      act4Wane: "【阶段推进参考】第四幕偶发失手阶段出现关键真相裂口时，可选填 _.insert('storyOps', { action: 'act5_reveal', unlockShift: false, bridgeNote: '揭示起笔' }); 进入第五幕开场揭示。",
      act5Open: "【阶段推进参考】第五幕开场揭示完整说清后，可选填 _.insert('storyOps', { action: 'act5_reveal', unlockShift: true }); 开放安全夜晚主动凝神。",
      act5Link: "【阶段推进参考】第五幕贯通期：核实守夜核心或交接原理时可选填 _.insert('storyOps', { action: 'record_clue', level: 'verified', revealsCore: true, revealsMethod: true, informC1: true, note: '已核实结论' });；仅在双方清醒真实同意后方可选填 _.insert('storyOps', { action: 'attempt_handover', toHolder: 'user', userWilling: true, partnerConsented: true, partnerAwake: true, takerAble: true });。",
      act6: "【阶段推进参考】第六幕：双方清醒交接可填 attempt_handover；某侧安顿可填 _.insert('storyOps', { action: 'mark_settled', note: '安顿近况' });；仅两边皆安顿后方可按 1→4 顺序填 _.insert('storyOps', { action: 'advance_fade', stage: 1 });，停驻断联后自由切换续玩可填 switch_epilogue_side。"
    }
  };

  const sealed = encodeSealedBytes(JSON.stringify(rawPack));
  return {
    sealed: sealed,
    staticCount: staticEntries.length,
    dynamicCount: dynamicEntries.length,
    rawPack: rawPack
  };
}

if (require.main === module) {
  const res = buildSealedRuntimePack();
  console.log('Sealed pack built:', JSON.stringify({
    staticCount: res.staticCount,
    dynamicCount: res.dynamicCount,
    sealedBytes: Buffer.byteLength(res.sealed, 'utf8')
  }));
}

module.exports = {
  SEAL_PREFIX: SEAL_PREFIX,
  GATE_CODE_MAP: GATE_CODE_MAP,
  encodeSealedBytes: encodeSealedBytes,
  buildSealedRuntimePack: buildSealedRuntimePack
};
