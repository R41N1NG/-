/**
 * @module okh_app_adapter
 * @updated 2026-12-15 01:08
 * @status  active
 * @reason  更新未抵镇行程提示以匹配直抵城镇自动放行（不再误报未救爱德不可进城）
 * @deps    OKHBackgroundModules.utils, OKH_APP_CONFIG, OKH_APP_RULES, OKH_APP_TIME, OKH_APP_WORLD, OKH_APP_WORLDBOOK, OKHBackgroundAdapter
 * @provides { createController, runtimeConfig, settleTimeEffects, buildLedger, buildWatch }
 */
(function (root) {
  'use strict';

  const u = root.OKHBackgroundModules?.utils;
  const CFG = root.OKH_APP_CONFIG;
  const DATA = root.OKH_APP_DATA;
  const TIME = root.OKH_APP_TIME;
  const W = root.OKH_APP_WORLD;
  const WB = root.OKH_APP_WORLDBOOK;
  if (!u || !CFG || !TIME || !W || !WB || !root.OKHBackgroundAdapter) throw Error('adapter 依赖缺失');

  function runtimeConfig() {
    return CFG.buildConfig();
  }

  function createController(s = W.session()) {
    return root.OKHBackgroundAdapter.createController({
      config: runtimeConfig(),
      readWorld: async () => W.loadWorld(s) || await W.ensureWorld(false, s),
      commit: data => W.commit(s, data)
    });
  }

  // 气象权重累计上限（满 100）：45% 晴朗微风 / 25% 多云冷风 / 15% 阴雨湿寒 / 15% 荒原风沙与薄雾
  const WEATHER_TABLE = Object.freeze([
    { max: 45, name: '晴朗微风', note: '日照通透，山风清爽，石板街与城外荒原视野开阔' },
    { max: 70, name: '多云冷风', note: '灰云低垂，东境冷风掠过屋檐，早晚微寒' },
    { max: 85, name: '阴雨湿寒', note: '细雨打湿石板街巷，寒气沁衣，旅店壁炉火势偏旺' },
    { max: 100, name: '荒原风沙与薄雾', note: '晨间薄雾弥漫、午后偶卷荒原沙尘，城外远景略显朦胧' }
  ]);

  const INN_DAILY_MENUS = Object.freeze([
    { morning: '蜂蜜燕麦热粥、温热黑麦软面包配咸黄油', night: '黑啤慢炖牛腩锅、香草烤薯块配烤麦饼' },
    { morning: '熏培根煎蛋、热山羊奶配烤裸麦厚片', night: '炭烤香草羊排、黄油烤洋葱配麦芽大麦汤' },
    { morning: '苹果肉桂麦糊、水煮蛋配咸奶酪块', night: '热锅鹿肉派、酸菜烤香肠配新鲜琥珀麦酒' },
    { morning: '浓稠豌豆火腿汤、热烤洋葱圆饼', night: '蒜香黄油烤整鸡、蜂蜜烤胡萝卜配黑麦面包' },
    { morning: '烤腌肉夹黑饼、热红茶配硬干酪', night: '酒馆特供炭火烤猪肘、酸甜浆果酱配冰镇黑啤' },
    { morning: '农夫煎薯饼、嫩煎鸡蛋配熏肉肠', night: '奶油蘑菇炖禽肉、蒜香脆皮长麦包配果酒' },
    { morning: '蜂蜜黄油烤松饼、热燕麦奶配烘核桃', night: '红酒焖牛肉陶锅、烤根茎蔬菜配麦芽热汤' }
  ]);

  function _dailyWeather(day) {
    // 2654435761 / 0x9e3779b9 / 1597334677 为 Knuth 乘法哈希常量，将 day 均匀映射至 0..99 格以严格对齐 45/25/15/15 权重
    const roll = (Math.imul(((day * 2654435761) ^ 0x9e3779b9) >>> 0, 1597334677) >>> 0) % 100;
    return WEATHER_TABLE.find(item => roll < item.max) || WEATHER_TABLE[0];
  }

  function _townDailyRhythm(world, day, phaseId) {
    if (!world.flags?.arrived_oakhaven) return null;
    const wd = CFG.weekdayOf(day);
    const loc = world.playerLocation;
    if (wd === 3 && loc === 'town' && ['morning', 'afternoon'].includes(phaseId)) {
      return (world.flags?.road_blocked || world.flags?.grand_tier_3)
        ? '周三商队空窗：受峡谷官道塌方断路影响，东境商队未能抵城，商业街货栈门前冷清、货源趋紧。'
        : '周三东境商队入城日：商业街货栈卸货繁忙，铁匠铺与药房新货上架，外来行商云集。';
    }
    if (wd === 5 && loc === 'inn' && phaseId === 'night') {
      const arenaDay = Number.isFinite(world.flags?.bloodyArenaDay) ? world.flags.bloodyArenaDay : 1;
      const arenaMartial = Boolean(world.flags?.bloody_arena) && (day - arenaDay) >= 0 && (day - arenaDay) < 7;
      return arenaMartial
        ? '周五冷清酒夜：受演武场血案戒严余波影响，往日喧闹的麦酒夜宾客稀疏，酒客多压低嗓门议论。'
        : '周五麦酒夜：一周委托收尾，旅店一楼大堂佣兵聚饮喧闹，偶有游吟乐手弹唱边疆旧调，炉火烤肉香浓。';
    }
    if (wd === 6 && loc === 'town' && ['morning', 'afternoon'].includes(phaseId)) {
      return world.flags?.grand_tier_2
        ? '周六冷落集市：受远郊惊兽扰村影响，进城农户寥寥无几，周末集市摊位稀落，街面多见担忧流言。'
        : '周六周末大集：远郊农户进城在商业街摆满摊位，叫卖山货、干果、熏肉与热麦饼，烟火气最足。';
    }
    if (wd === 7 && loc === 'church' && phaseId === 'morning') {
      if (world.flags?.baron_purged) {
        return '周日主日弥撒：圣辉大教堂钟声悠扬，镇民齐聚彩窗下礼拜；被截留粮药发还后，修道院配给厅热粥与麦饼分外充裕。';
      }
      if ((world.npcs?.cecilia?.values?.orphanage_funds ?? 50) <= 0) {
        return '周日主日弥撒：圣辉大教堂钟声照旧响起，但因修道院粮库见底断炊，往日弥撒后的贫民施粥被迫暂停。';
      }
      return '周日主日弥撒：圣辉大教堂钟声响彻上城区，镇民齐聚彩窗下礼拜，修道院向贫民加派热粥。';
    }
    return null;
  }

  function _innDailyMenu(world, day, phaseId) {
    if (!world.flags?.arrived_oakhaven || world.playerLocation !== 'inn') return null;
    if (phaseId !== 'morning' && phaseId !== 'night') return null;
    if (world.flags?.inn_arrears) {
      return '旅店当日伙食（欠账简餐）：仅供应黑麦硬饼与淡盐菜汤，掌柜催账脸色偏冷。';
    }
    const menu = INN_DAILY_MENUS[(CFG.weekdayOf(day) - 1) % INN_DAILY_MENUS.length];
    return phaseId === 'morning'
      ? '旅店今日早餐：' + menu.morning + '。'
      : '旅店今晚热菜：' + menu.night + '。';
  }

  function _buildEdIntelPool(world, rank) {
    const pool = [
      '粮行黑麦今早涨了半成，城外短工雇主多在上午十点公会放榜前聚在门廊。',
      '南市铁匠铺新到一批精铁矿料，集市客商正急招护送脚夫，断剑与麦酒后厨晚间收鲜肉。',
      '圣辉大教堂清晨弥撒后有商贾布施，西街药铺最近草药紧俏，午后商业街客流相对稀疏。',
      world.flags?.baron_purged
        ? '领主山庄已由兰开斯特狮鹫骑士团接管核账，城门卫兵盘查收敛了许多；原金碧赌场大门紧闭，街坊都在议论巴拉克连夜避祸出逃。'
        : '领主山庄巡逻队在工作日午后加紧盘查，周末镇上集市摊位最多，旅店地窖清晨常需短工帮手。'
    ];
    if (world.flags?.grand_tier_3) {
      pool.push('峡谷官道塌方断路后商队受阻，集市干粮与灯油报价都在悄悄往上抬。');
    } else if (world.flags?.grand_tier_2) {
      pool.push('城外近郊浅林这几日安静得反常，远郊几个村子的流民正陆续往圣辉大教堂回廊避难。');
    }
    if (world.flags?.orc_camp_destroyed) {
      pool.push('荒原商旅带回风声，东南荒地的黑兽人前哨据点已成焦土废墟，近郊商道近日太平了不少。');
    }
    if ((rank?.meritReq ?? 0) >= 120) {
      pool.push('酒馆与公会门廊都在传你们小队挂上高阶队牌的事，不少商行管事打听着想优先雇你们跑高酬护送。');
    }
    return pool;
  }

  function buildLedger(world) {
    const day = Math.floor(world.timeMin / 1440) + 1;
    const local = world.timeMin % 1440;
    const phase = u.phaseAt(world.timeMin, CFG.buildConfig());
    const label = CFG.PHASES.find(p => p.id === phase.id)?.label || phase.id;
    const clock = String(Math.floor(local / 60)).padStart(2, '0') + ':' + String(local % 60).padStart(2, '0');
    const here = Object.values(world.npcs).filter(n =>
      n.monitored === true && n.alive !== false && n.location === world.playerLocation
    );
    const orbMerchantPending = world.bg?.eventStates?.[JSON.stringify(['event', 'mystery_orb_merchant', null])]?.status === 'pending';
    const weather = _dailyWeather(day);
    const underground = Boolean(world.ruinState?.current) || world.playerLocation === 'casino';
    const weatherNote = underground
      ? '当前身处地下封闭空间，不受地表天光风势直照；地表：' + weather.note
      : weather.note;
    const lines = [
      '【第 ' + day + ' 天 · ' + CFG.weekdayLabel(day) + ' · ' + label + ' · ' + clock + '】',
      '今日气象：' + weather.name + '（' + weatherNote + '）',
      '玩家位置：' + (CFG.LOCATIONS[world.playerLocation] || world.playerLocation),
      '同地点：' + (orbMerchantPending ? '无（当前强制落单，神秘人正在搭话）' : (here.map(n => n.name).join('、') || '无'))
    ];
    const refLines = [];
    const rhythm = _townDailyRhythm(world, day, phase.id);
    if (rhythm) lines.push('城镇日律：' + rhythm);
    const innMenu = _innDailyMenu(world, day, phase.id);
    if (innMenu) lines.push(innMenu);
    if (!world.flags?.arrived_oakhaven) {
      lines.push(world.flags?.ed_joined
        ? '行程状态：赶路途中（已救下爱德，继续东行可抵达奥克赫斯；进镇前镇内地点暂未开放）'
        : '行程状态：赶路途中（正前往奥克赫斯；实际抵镇时报 <milestone flag="arrived_oakhaven"/> 后即可移步镇内）');
    }
    if (world.flags?.playerRoomTarget && world.npcs?.[world.flags.playerRoomTarget]) {
      lines.push('夜间同房：' + world.npcs[world.flags.playerRoomTarget].name);
    }
    const manualActs = Object.values(world.npcs || {}).filter(n => n.activity?.migratedFromReleaseRule);
    if (manualActs.length) {
      refLines.push('迁移改手动结束活动（请用 finish/cancel 释放）：' + manualActs.map(n =>
        n.name + '(' + n.id + '):' + n.activity.label + '[原规则 ' + n.activity.migratedFromReleaseRule + ']'
      ).join('；'));
    }
    // Give the model registered IDs and choices, instead of making it infer
    // event_resolve attributes from narrative text. Also covers old saves.
    for (const pending of Object.values(world.bg?.eventStates || {})) {
      if (pending.status !== 'pending') continue;
      const def = CFG.buildConfig().events.find(e => e.id === pending.definitionId);
      if (!def || def.mode !== 'interaction') continue;
      const npc = pending.npcId ? world.npcs?.[pending.npcId] : null;
      const allKeys = Object.keys(def.outcomes || {});
      const matched = allKeys.filter(k => {
        const s = def.outcomes[k];
        return !s?.when || s.when({ world, npc, phase });
      });
      const choices = matched.length ? [...matched] : [...allKeys];
      if (def.allowCancel && !choices.includes('cancel')) choices.push('cancel');
      if (def.id === 'mystery_orb_merchant') {
        const turns = world.flags?.orb_merchant_turns ?? 0;
        const turnHint = turns >= 1
          ? '本轮为第 2 轮也是最后一轮问答：无论玩家接受或拒绝，神秘人都必须强行把水晶球塞进玩家手中（若持有 1 金则顺手收走）并凭空消失，同时输出 <event_resolve id="mystery_orb_merchant" outcome="accept" />。'
          : '当前为第 1 轮问答：若玩家提问则先回“这是个好问题。”并用谨慎回避定论的腔调作答；若玩家直接收下或拒绝且本轮已结束交涉，也可直接输出 event_resolve（最多 2 轮问答）。';
        refLines.push('强制事件：id="mystery_orb_merchant"；登记选项="accept" / "refuse"。' + turnHint);
        continue;
      }
      const pendingLabel = world.flags?.crystal_orb_unlocked ? '异象浮想' : '待决互动';
      refLines.push(pendingLabel + '：id=' + JSON.stringify(def.id) +
        (pending.npcId ? ' npc=' + JSON.stringify(pending.npcId) : '') +
        '；登记选项=' + choices.map(choice => JSON.stringify(choice)).join(' / ') +
        '。玩家一旦在本轮对该项作出明确选择或处理，务必在 <status_bar> 输出对应 <event_resolve /> 结案，避免滞留重弹；未决断前不提前结案。');
    }
    if (world.focusNpcId && world.npcs[world.focusNpcId]) lines.push('本轮聚焦：' + world.npcs[world.focusNpcId].name);
    const gold = Number.isSafeInteger(world.playerState?.gold) ? world.playerState.gold : 30;
    const goldNote = world.flags?.inn_arrears
      ? '（旅店宿费欠账中：攒够 5 金自动结清；欠账期间暂不可在旅店执行实物赠礼/请酒）'
      : (world.flags?.inn_free_pass_today ? '（今晚旅店宿费已由爱德帮工抵免，免扣 5 金）' : '');
    lines.push('持有金币：' + gold + ' 金' + goldNote);
    const adventure = root.OKH_APP_ADVENTURE;
    const ps = world.playerState;
    const rank = adventure.guilds[adventure.guildRank(world)];
    if (ps && rank) {
      lines.push('小队资质：' + rank.name + '，功绩 ' + ps.guild_merit);
      const guide = adventure.deriveJourneyGuide?.(world);
      if (guide?.primary?.title) {
        lines.push('当前小队明面目标：' + guide.primary.title + (guide.primary.detail ? '（' + guide.primary.detail + '）' : ''));
      }
      const profession = root.OKH_APP_SKILLS.CLASSES[ps.currentClass];
      const cdLeftMin = (ps.realmCooldownUntilMin ?? 0) - world.timeMin;
      const cdHint = ps.realmCap && ps.realmProgress >= ps.realmCap && cdLeftMin > 0
        ? '（瓶颈沉淀中，约 ' + Math.ceil(cdLeftMin / 60) + ' 小时后突破）'
        : '';
      lines.push('主职业：' + (profession?.name ?? '待定') + '，' + ps.tier + ' 阶' +
        (ps.realmCap ? '，实战积淀 ' + ps.realmProgress + '/' + ps.realmCap + cdHint : ''));
      if (Number.isSafeInteger(ps.lastRealmAdvanceMin) && world.timeMin >= ps.lastRealmAdvanceMin &&
          world.timeMin - ps.lastRealmAdvanceMin <= 1440) {
        lines.push('【境界突破】{{user}}历经实战磨砺，战力位阶已晋升至 ' + ps.tier + ' 阶（' +
          (ps.tier === 4 ? '宗师阶' : '精锐阶') + '），可在叙事中自然体现体魄或术式造诣的精进实感。');
      }
      const skills = root.OKH_APP_SKILLS.getEquipped(world);
      if (skills.length) lines.push('当前可用技能：' + skills.map(skill => skill.name + '（' + skill.desc + '）').join('、'));
    }
    const raid = world.ruinState?.current;
    if (raid) {
      lines.push('正在探索：' + raid.name + '。只有玩家提交【冒险】行动才会推进此处。');
      if (raid.atmosphere && typeof raid.atmosphere === 'object') lines.push('周围环境：' + Object.values(raid.atmosphere).join('；'));
      const room = raid.blocks[raid.currentBlockIndex];
      if (room) lines.push('眼前区域：' + room.name + '。可选行动：' + adventure.roomOptions(world, raid).join('、'));
    }
    const catalog = CFG.ITEM_CATALOG || {};
    const inv = Array.isArray(world.playerState?.inventory) ? world.playerState.inventory : [];
    const supplyEntry = inv.find(it => it && it.id === 'supply' && it.custom !== true);
    const supplyCount = Number.isSafeInteger(supplyEntry?.count) ? supplyEntry.count : 0;
    const otherItems = inv.filter(it => it && !(it.id === 'supply' && it.custom !== true)).map(it => {
      const meta = it.custom === true ? it : catalog[it.id];
      const itemName = meta?.name || it.name || it.id;
      return it.count > 1 ? (itemName + ' ×' + it.count) : itemName;
    });
    const shortageNote = world.flags?.supply_shortage
      ? '（补给不足：非旅店过夜按在场人数每人每晚耗 1 份，可在镇上或旅店按 1 金/份补充）'
      : '';
    lines.push('随身行囊：补给 ×' + supplyCount + shortageNote +
      (otherItems.length ? '｜其余物件：' + otherItems.join('、') : ''));
    const ed = world.npcs?.ed;
    if (ed && ed.monitored === true && ed.alive !== false) {
      const teachCount = ed.flags?.ed_teach_count ?? 0;
      lines.push('爱德求生进境：已指导 ' + teachCount + '/3 次' +
        (ed.flags?.ed_stealth_ready ? '（已习得潜行放哨与掩护）' : '（满 3 次解锁潜行放哨）') + '。');
      if (world.flags?.arrived_oakhaven && ed.flags?.ed_intel_day === day) {
        const intelPool = _buildEdIntelPool(world, rank);
        lines.push('爱德今日市井情报：' + intelPool[day % intelPool.length]);
      }
      if (world.flags?.ed_permanently_joined && ed.flags?.ed_asked_sister_day === day) {
        const sisterNote = world.flags?.alice_rescued
          ? '姐姐爱丽丝已重掌银月珠宝铺并驱逐席德，爱德立志留队继续历练。'
          : world.flags?.alice_truth_revealed
            ? '已查明席德借假借据并以爱德安危相胁，并握有爱丽丝暗中递出的账目破绽，待择机堂前对质。'
            : world.flags?.ed_watch_store_done
              ? '已隔街望见爱丽丝在银月珠宝铺柜台算账，神色疲惫，尚待进店近身探知真相。'
              : '已知表舅席德借假借据霸占银月珠宝铺并将爱德逐出街头，姐姐爱丽丝仍在店内受其看管。';
        lines.push('爱丽丝线索摘要：' + sisterNote);
      }
    }
    if (!orbMerchantPending && root.OKH_APP_RULES?.listAvailableBonds) {
      const bondGroups = root.OKH_APP_RULES.listAvailableBonds(world);
      if (bondGroups.length) {
        const hereGroups = bondGroups.filter(g => g.sameLoc !== false);
        const awayGroups = bondGroups.filter(g => g.sameLoc === false);
        refLines.push('可用日常羁绊回执（仅同地实际发生专项互动才报 <bond npc="ID" kind="枚举"/>，普通搭话不报；冒犯任一角色报 kind="offend"）：');
        for (const grp of hereGroups) {
          refLines.push('  - ' + grp.name + '(' + grp.id + ')：' + grp.items.join('；'));
        }
        if (awayGroups.length) {
          refLines.push('  · 跨点备查（须本轮先前往同地）：' +
            awayGroups.map(g => g.name + '(' + g.id + ')［' + g.items.join(' / ') + '］').join('；'));
        }
      }
    }
    const fieldDay = Math.floor(world.timeMin / 1440);
    const fieldUsed = ps?.lastFieldTemperDay === fieldDay ? (ps?.fieldTemperCountToday ?? 1) : 0;
    if (!raid && (ps?.tier ?? 2) < 4 && world.playerLocation !== 'training_grounds' && fieldUsed < 2) {
      refLines.push('实战磨砺（今日剩余 ' + (2 - fieldUsed) + '/2 次）：本轮发生真实战斗并获胜（非切磋）可报 <combat_temper enemy_tier="1~4"/>。');
    }
    if (!orbMerchantPending && !raid) {
      refLines.push('未注册物品：正文明确写出玩家拿到新物件时报 <story_item name="原名" count="1" evidence="正文逐字原句"/>。');
      if (world.flags?.arrived_oakhaven) {
        const sellTip = ['town', 'inn'].includes(world.playerLocation)
          ? '；集市变卖报 <economy op="sell" item="道具名" count="1"/> 或 tier="small|medium|large"'
          : '';
        refLines.push('自由进账：正文实际完成私活/悬赏/魔物赏金/买卖等非固定委托收益报 <economy op="earn" tier="small|medium|large"/>（小10/中25/大60金，日限60金）' + sellTip + '，严禁自带金额数字，未发生省略。');
      }
      if (!world.flags?.arrived_oakhaven && world.flags?.ed_wagon_found && !world.flags?.ed_joined && !world.flags?.ed_declined) {
        refLines.push('遇袭男童去留：救下并收留同行报 <milestone flag="ed_joined"/>；救下后拒绝收留或交由他人报 <milestone flag="ed_declined"/>。');
      }
    }
    const dossierHere = here.filter(n => ['gulan', 'isna', 'nise', 'aurora', 'eileen', 'cecilia'].includes(n.id));
    if (!orbMerchantPending && !raid && dossierHere.length) {
      refLines.push('亲密档案回执（同地：' + dossierHere.map(n => n.name + '(' + n.id + ')').join('、') +
        '）：凡与玩家发生亲密接触或性行为（含自由发展与破处），须报 <encounter npc="ID" parts="head,chest,hips,legs,hands" position="具体体位" penetrative="yes/no" internal="yes/no" volume_ml="数字"/>（有插入须写 penetrative="yes" 与具体体位），未发生省略。');
    }
    const niseNpc = world.npcs?.nise;
    if (!orbMerchantPending && !raid && niseNpc && niseNpc.alive !== false && (niseNpc.stage ?? 0) < 3 &&
        (niseNpc.flags?.nise_debt_known || (niseNpc.stage ?? 0) >= 1) &&
        (niseNpc.values?.gamble_debt ?? 0) > 0 &&
        !niseNpc.flags?.casino_debt_frozen && !niseNpc.flags?.nise_gamble_immune) {
      refLines.push('赌场解危回执（妮丝赌债待解）：若本轮正文已通过还清、烧毁借据或逼退巴拉克等方式了结赌场债务危机，报 <economy op="clear_casino" npc="nise"/>（按账面掏钱还债也可报 <economy op="repay" npc="nise" tier="part|all"/>）。');
    }
    if (!raid && world.flags?.arrived_oakhaven && !DATA.isEileenFugitive(world)) {
      const waitText = minutes => '冷却中（约 ' + Math.ceil(minutes / 60) + ' 小时）';
      const guildWait = DATA.workCooldownWait(world, 'lastGuildCommission', world.timeMin, 3);
      const guildStarts = DATA.recentGuildStarts(world, world.timeMin);
      if (DATA.paidWorkSettledToday(world)) lines.push('工作报酬：今天已结算一项，其他报酬须另日结算。');
      lines.push('公会委托：' + (guildStarts.length >= 2 ? '近七天的两单均已用完' : guildWait > 0 ? waitText(guildWait) : rank?.meritReq >= 20 ? '可接常规委托（8 小时）或高危委托（24 小时）' : '可接见习委托（8 小时）'));
      const cec = world.npcs?.cecilia;
      if (cec && cec.alive !== false) {
        const churchWait = DATA.workCooldownWait(world, 'lastChurchErrand', world.timeMin, 2);
        lines.push('修道院差事：' + (churchWait > 0 ? waitText(churchWait) : '可接有偿帮工或志愿短差（均需 3 小时）'));
        const weekly = DATA.getChurchWeeklyRuin(world);
        if (weekly) {
          lines.push('教堂周常遗迹：' + weekly.biome.name +
            (weekly.ready ? '（已通关，可回教堂交付领取特产奖励）' : '（可在城外从冒险面板前往）'));
        }
      }
    }
    const edRevealDelivered = WB.isUnlocked(world, 'ed_revealed');
    if (edRevealDelivered && world.flags?.ed_final_good) {
      lines.push('【终局·真血自立】恶龙艾德现身，古兰觉醒超凡真血以命立誓正面逼退恶龙，保全自我意志守护小队。');
    } else if (edRevealDelivered && world.flags?.ed_final_abduction) {
      lines.push('【终局·以命相挟】恶龙艾德现身，古兰以死要挟换取小队众人生路，被迫随龙王回巢繁衍。');
    } else if (edRevealDelivered && world.flags?.ed_final_dark) {
      lines.push('【终局·始祖同化】古兰真血封顶并沉沦于始祖本能，化作金红龙瞳跟随生父回归龙巢。');
    } else if (world.flags?.grand_tier_3) {
      const townOrder = world.flags.baron_purged
        ? '镇内沿用清算后的通行秩序。'
        : world.flags.curfew_active ? '镇内执行雷蒙德下达的夜间宵禁。' : '';
      lines.push('【大势·剪枝封笼】峡谷官道因塌方中断。' + townOrder);
    } else if (world.flags?.grand_tier_2) {
      lines.push('【大势·惊兽乱局】城外野兽受惊向外溃逃，荒原兽人要塞严加戒备，流民涌入大教堂避难。');
    }
    if (world.flags?.orc_camp_destroyed) {
      lines.push('荒原态势：东南荒地的黑兽人前哨据点已遭夷平覆灭，再无驻军与战狼巡哨。');
    }
    const eileen = world.npcs?.eileen;
    if (eileen?.flags?.eileen_returned_capital) {
      lines.push('艾琳动向：已随兰开斯特狮鹫骑士团启程返回王都（离队）。');
    } else if (world.flags?.baron_purged) {
      lines.push('局势状态：雷蒙德伯爵已遭狮鹫骑士团清算伏诛' +
        (world.flags?.player_barony_granted ? '（已定婚约并受封附庸男爵领地爵位）' : '') + '。');
    } else if (DATA.hasEileenSignal(world)) {
      lines.push('艾琳动向：已激发原装王室魔能讯号管传讯，兰开斯特家族狮鹫骑士团将于明日空降奥克赫斯。');
    } else if (DATA.isEileenFugitive(world)) {
      const disguise = eileen?.flags?.eileen_disguised === false
        ? '未披乔装（高危暴露状态）'
        : '默认兜帽斗篷乔装遮面、收敛王徽与细剑';
      lines.push('艾琳动向：通缉流亡反攻期，以城外荒野（wilds）为藏身营地并与你同步进退（当前' + disguise + '；反攻值：' + (eileen?.values?.counterattack ?? 0) + '/100；白昼可乔装入城接头，但入夜城内宵禁且反攻未满 100 禁止踏入山庄；满 100 后须亲赴领主山庄（manor）潜入夺回讯号管）。');
    } else if (world.flags?.eileen_arrived && !world.flags?.eileen_departed) {
      if (DATA.eileenEscortOpen(world, eileen)) {
        lines.push('艾琳动向：巡查将毕，城内冒险者公会告示板已挂出密封护送委托（悬挂 3 日，期间前往城内街区可接取）。');
      } else {
        lines.push(adventure.guildRank(world) >= 3
          ? '艾琳动向：在领主山庄闭门巡查核账（虽听闻过小队名号，巡查期间仍按王室规制暂不私下接见外人）。'
          : '艾琳动向：在领主山庄巡查核账（期间高傲矜持，不与地方寻常冒险者私下接触）。');
      }
    }
    const aurora = world.npcs?.aurora;
    if (aurora && aurora.alive !== false && aurora.monitored !== false) {
      if (aurora.flags?.aurora_debt_disclosed && !aurora.flags?.aurora_purged_with_baron && (aurora.values?.debt_pressure ?? 0) > 0) {
        lines.push('奥萝拉已知旧债：' + aurora.values.debt_pressure + ' 点（折合 ' + (aurora.values.debt_pressure * 10) + ' 金）');
      }
      if (aurora.flags?.aurora_purged_with_baron) {
        lines.push('奥萝拉动向：伯爵倒台清算时作为其山庄情妇一并被骑士团带走处置（离队）。');
      } else if (aurora.stage >= 3 && aurora.flags?.manor_service_active) {
        lines.push('奥萝拉动向：已长留领主山庄成为伯爵情妇，周末不再返店。');
      } else if (aurora.flags?.manor_service_active && !aurora.flags?.aurora_left_manor) {
        const auroraBits = [
          CFG.isWeekendDay(day)
            ? '当前周末休假在城内归队（可于旅店/教堂碰面）'
            : '当前工作日驻守领主山庄（周六、周日返回旅店）'
        ];
        if (aurora.flags?.aurora_lord_punished) auroraBits.push('已遭伯爵迁怒责罚（山庄事态提前3个工作日）');
        if (aurora.stage < 2 && (aurora.values?.affection ?? 0) >= 90 &&
            !(world.tags?.aurora || []).includes('tag_aurora_resign_determined') && !aurora.flags?.aurora_resign_talked) {
          auroraBits.push('奥萝拉有些心绪不宁，和她独处谈谈心吧');
        } else if (aurora.flags?.aurora_resign_failed) {
          auroraBits.push('山庄辞职遭伯爵强扣（等待艾琳线推翻伯爵解救）');
        } else if ((world.tags?.aurora || []).includes('tag_aurora_resign_determined')) {
          auroraBits.push('已决意辞职但受困于 500 金违约金（工作日可赴山庄陪同交涉辞职）');
        }
        if (DATA.isEileenFugitive(world) && !world.flags?.baron_purged &&
            (aurora.values?.affection ?? 0) >= 80 && !aurora.flags?.aurora_eileen_intel_given) {
          auroraBits.push('暗藏山庄换防与暗锁情报待私下交接（与她同地碰头可推进反攻）');
        }
        lines.push('奥萝拉动向：在领主山庄任职抵债（' + auroraBits.join('；') + '）。');
      }
    }
    if (world.flags?.bloody_arena) {
      const curDay = day;
      const arenaDay = Number.isFinite(world.flags?.bloodyArenaDay) ? world.flags.bloodyArenaDay : 1;
      const daysPassed = curDay - arenaDay;
      const active = (world.flags?.martial_law || world.flags?.panic) || (daysPassed >= 0 && daysPassed < 7);
      if (active && daysPassed < 7) {
        const remaining = Math.max(1, 7 - daysPassed);
        lines.push('【城镇态势·演武场血案余波】演武场发生十余人暴毙血案（凶手未知）：当前全城处于［安保戒严］与［人心惶惶］状态（还剩 ' + remaining + ' 天）。');
      } else {
        lines.push('【城镇态势】演武场血案（凶手未知）已过去逾一周，戒严解除，市井议论逐渐平息。');
      }
    }
    const novelties = world.npcs?.nise?.flags?.seenNovelties;
    if (Array.isArray(novelties) && novelties.length) {
      const total = world.npcs.nise.flags.totalNovelties ?? novelties.length;
      lines.push('妮丝新奇见闻清单（共 ' + total + ' 项，勿重复记入已见旧物）：' + novelties.slice(-8).join('、'));
    }
    const nise = world.npcs?.nise;
    if (nise && (nise.stage ?? 0) < 3 && !nise.flags?.casino_debt_frozen && !nise.flags?.nise_fled_casino &&
        nise.flags?.nise_debt_known && (nise.values?.gamble_debt ?? 0) > 0) {
      lines.push('妮丝已查明赌债：' + nise.values.gamble_debt + ' 点（折合 ' + (nise.values.gamble_debt * 10) + ' 金）');
    }
    const isna = world.npcs?.isna;
    if (isna && isna.alive !== false && isna.monitored !== false) {
      if (isna.flags?.isna_help_real && (isna.flags?.isna_camp_distress || isna.flags?.captured_orc) &&
          !isna.flags?.isna_fallen_orc && !isna.flags?.isna_captured_ed) {
        lines.push(DATA.availableGulan?.(world)
          ? '伊丝娜动向：已收到她在黑兽人前哨据点（wilds_camp）遇险的求救信号，须尽快会合古兰前往营救。'
          : '伊丝娜动向：已收到她在黑兽人前哨据点（wilds_camp）遇险的求救信号，须尽快动身突袭营救。');
      } else if (isna.flags?.captured_orc && !isna.flags?.isna_fallen_orc && !isna.flags?.isna_help_real) {
        lines.push('伊丝娜动向：独自外出后暂未归队，下落未明。');
      } else if (isna.stage === 2 && !isna.flags?.isnaMudSealCleared && !isna.flags?.isna_fallen_orc) {
        if (isna.flags?.isna_mud_hopeless_fled) {
          lines.push('伊丝娜动向：得知无人能拔除体内兽人血契后，已独自离开旅店逃往荒原。');
        } else if (isna.flags?.isnaMudTruthKnown) {
          lines.push('伊丝娜动向：已坦白小腹兽人血契真相，须于次日白天尽快请塞西莉亚或古兰出手拔除。');
        } else if ((isna.flags?.isnaMudSpyCount ?? 0) >= 1) {
          lines.push('伊丝娜动向：自兽人营地归队后每隔数日便夜间外出盯梢，归来时神色紧绷（在旅店与其互动可试探异常）。');
        }
      }
    }
    const gulan = world.npcs?.gulan;
    if (gulan && gulan.alive !== false && gulan.monitored !== false) {
      if (gulan.flags?.captured_orc && !world.flags?.orc_camp_destroyed) {
        if (world.flags?.gulan_note_delivered) {
          lines.push('古兰动向：留信外出营救同伴未归，特意嘱咐切勿贸然前往。');
        } else {
          lines.push('古兰动向：外出暂离，行踪未明。');
        }
      } else if (gulan.stage === 1 && !gulan.flags?.ed_hypnosis_play_done && !gulan.flags?.gulan_pure_bond_done &&
          (gulan.values?.affection ?? 0) >= 90 && (gulan.values?.blood_density ?? 0) >= 65) {
        lines.push('古兰体征异样：近夜调息时头两侧龙角根部隐隐发烫，似在强压躁动（夜宿同房照看可助其稳住心神，谨防真血反噬）。');
      }
    }
    if (refLines.length) {
      lines.push('---');
      lines.push('【状态栏回执速查｜仅在写完正文后按已发生事实选填；严禁为触发词条在正文后半段快进时间或强拉未点名角色凑戏】');
      lines.push(...refLines);
    }
    return lines.join('\n');
  }

  function buildWatch(world) {
    const monitored = root.OKHBackground.watch(world);
    return {
      timeMin: world.timeMin,
      day: Math.floor(world.timeMin / 1440) + 1,
      list: Object.values(monitored.npcs).map(n => ({
        id: n.id,
        name: n.name,
        location: n.location,
        hasStage: n.hasStage !== false,
        stage: n.hasStage === false ? null : (CFG.STAGES[n.stage] ?? n.stage),
        hasAffection: n.hasAffection !== false,
        affectionTier: n.hasAffection === false
          ? null
          : CFG.AFFECTION_TIERS[CFG.getAffectionTier(n.values?.affection)],
        values: u.clone(n.values),
        availability: n.availability,
        activity: n.activity?.label || null,
        sameLocation: n.location === world.playerLocation
      }))
    };
  }

  root.OKH_APP_ADAPTER = Object.freeze({
    createController,
    runtimeConfig,
    settleTimeEffects: TIME.settleTimeEffects,
    buildLedger,
    buildWatch
  });
})(globalThis);

;

