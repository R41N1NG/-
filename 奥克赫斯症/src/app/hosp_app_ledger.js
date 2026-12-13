/**
 * @module      hosp_app_ledger
 * @updated     2026-12-12 10:12
 * @status      active
 * @reason      实现depth=0近端动态台账生成器，严守「上故事纯人话零代码、下速查按当前现实层折叠」及粉红大象纯西幻零剧透铁律
 * @deps        HOSP_APP_DATA
 * @provides    { buildLedger, describeFantasyVital, describeModernStable, describeGulanAlert }
 */
(function (root) {
  'use strict';

  var DATA = root.HOSP_APP_DATA || (typeof require === 'function' ? require('./hosp_app_data.js') : null);

  function describeFantasyVital(vital) {
    if (vital <= 45) return '气息骤寒，魔力回路枯竭滞涩，面色泛白却仍强撑嘴硬';
    if (vital <= 72) return '精力略显倦怠，魔力流转偶有微滞';
    return '精神充沛，魔力温润顺畅';
  }

  function describeModernStable(stable) {
    if (stable <= 35) return '体征明显滑坡，神经阵痛与低热风险走高，监护仪心率偏快';
    if (stable >= 74) return '临床指标显著回稳，面色稍见血色，呼吸平稳';
    return '体征维持在观察基线内，偶有疲倦与夜间失眠';
  }

  function describeGulanAlert(alert) {
    if (alert >= DATA.LIMITS.GULAN_ALERT_CRITICAL) return '高度警觉，已起草撤换管床权与紧急阻断会诊预案';
    if (alert >= 45) return '明显起疑，密切盯防七号床排班与药单核对';
    return '按常规课题组纪律冷面抽查';
  }

  function _describeBondTone(nise, isModern) {
    if (nise.partnerUnlocked) return isModern ? '生死相托的私密伴侣（人前维持兄妹体面，独处毫无设防）' : '死生同心的私密伴侣（人前仍守分寸，独处彼此托付）';
    if (nise.overflowUnlocked) return '兄妹窗户纸已破，人前克制、独处时藏不住滚烫试探与偏爱';
    if (nise.bond >= DATA.LIMITS.BOND_SURFACE_MAX) return '情意蓄至满弦，只差独处关头捅破最后一层纸';
    return isModern ? '彼此相依的收养兄妹，她怕拖累你而强装乖巧' : '相依为命的收养兄妹，嘴硬好强又事事护着你';
  }

  function _listFantasyMilestones(world) {
    var items = ['无'];
    if (world.act === 1 && world.flags.visited_road && !world.flags.m1_done) items.push('初探交心');
    if (world.act >= 2 && world.flags.m1_done && world.flags.visited_abbey && !world.flags.m2_done) items.push('钟楼归来');
    if (world.flags.returned_from_modern) {
      items.push('梦醒切换');
      if (!world.flags.m3_done) items.push('痛点独处');
      if (world.flags.m3_done && !world.flags.m4_done) items.push('大限临界');
    }
    if (world.nise.bond >= DATA.LIMITS.BOND_SURFACE_MAX && !world.nise.overflowUnlocked) items.push('破窗越界');
    if (world.nise.bond >= DATA.LIMITS.BOND_OVERFLOW_CAP && world.nise.overflowUnlocked && !world.nise.partnerUnlocked) items.push('死生定情');
    if (world.act === 4) {
      items.push('结局西幻');
      if (world.nise.bond >= DATA.LIMITS.DUAL_RESONANCE_BOND_MIN) items.push('结局同调');
    }
    return items.join(' / ');
  }

  function _listModernMilestones(world) {
    var items = ['无'];
    if (world.flags.modern_stranding) {
      var ready = world.clinic.strandingDoses >= DATA.LIMITS.STRANDING_MIN_DOSES ||
        world.nise.modernStable >= DATA.LIMITS.STRANDING_MIN_STABLE;
      if (ready) items.push('怀表卡停回归');
    } else if (world.flags.returned_from_modern) {
      items.push('梦醒切换');
      if (!world.flags.m3_done) items.push('痛点独处');
      if (world.flags.m3_done && !world.flags.m4_done) items.push('大限临界');
    }
    if (world.nise.bond >= DATA.LIMITS.BOND_SURFACE_MAX && !world.nise.overflowUnlocked) items.push('破窗越界');
    if (world.nise.bond >= DATA.LIMITS.BOND_OVERFLOW_CAP && world.nise.overflowUnlocked && !world.nise.partnerUnlocked) items.push('死生定情');
    if (world.act === 4) {
      items.push('结局现代');
      if (world.nise.bond >= DATA.LIMITS.DUAL_RESONANCE_BOND_MIN) items.push('结局同调');
    }
    return items.join(' / ');
  }

  function _buildFantasyUpper(world) {
    var loc = DATA.LOCATIONS[world.loc] || DATA.LOCATIONS.inn;
    var watchLabel = (DATA.WATCH_STATES[world.watch] || DATA.WATCH_STATES.normal).label;
    var lines = [
      '【当下现场】',
      '时间与地点：' + world.period + '，身处' + loc.label + '。',
      '同行人物：妮丝（与你同行）、古兰、奥萝拉、伊丝娜（按当下自然在场情况互动，勿排队汇报）。',
      '妮丝近况：' + describeFantasyVital(world.nise.fantasyVital) + '；与你的关系处于' + _describeBondTone(world.nise, false) + '。',
      '随身旧黄铜怀表：目前' + watchLabel + '（挂于妮丝腰间读秒，表盖右下缘带月牙旧磕痕）。'
    ];
    if (world.flags.returned_from_modern) {
      lines.push('当下处境：妮丝近来无端偶发深寒与魔力跌落，圣光查不出伤源，小队正沿北境探寻解厄之法。');
    } else if (!world.flags.visited_road) {
      lines.push('当下目标：盘缠与法术触媒渐紧，可先在驿镇歇脚打听老采药人异闻，或揭下白石旧修道院悬赏入雾林古道前哨探查。');
    } else if (!world.flags.m1_done) {
      lines.push('当下目标：已探查雾林古道外围与古钟异响，待回营或回驿镇入夜休整，盘点明日破雾入修道院之策。');
    } else if (!world.flags.visited_abbey) {
      lines.push('当下目标：深入白石旧修道院，循书库残卷《白石守夜录》与回廊线索登顶残破钟楼，查清古钟自鸣根源。');
    } else {
      lines.push('当下目标：白石旧修道院探查已成，携凭证返回灰鹿旅店领赏庆功、围炉休整。');
    }
    return lines.join('\n');
  }

  function _buildModernUpper(world) {
    var loc = DATA.LOCATIONS[world.loc] || DATA.LOCATIONS.ward7;
    var watchLabel = (DATA.WATCH_STATES[world.watch] || DATA.WATCH_STATES.normal).label;
    var lines = [
      '【当下现场】',
      '时间与地点：' + world.period + '，身处' + loc.label + '。',
      '在院相关人员：七号床患者妮丝、课题组古兰主任、病区护士长奥萝拉、地下一层夜班技师伊丝娜。',
      '七号床近况：' + describeModernStable(world.nise.modernStable) + '；兄妹关系处于' + _describeBondTone(world.nise, true) + '。',
      '课题组督导态势：古兰主任目前' + describeGulanAlert(world.clinic.gulanAlert) + '。',
      '枕边旧黄铜怀表：目前' + watchLabel + '（收在妮丝枕下听声入睡，表盖右下缘带月牙旧磕痕）。'
    ];
    if (world.flags.modern_stranding) {
      lines.push('疗程进度：首轮靶向药物观察周期推进中（已完成 ' + world.clinic.strandingDoses + ' 轮常规给药观察），院内无人知晓任何异界之事。');
    } else {
      lines.push('封存档案状态：' + (world.clinic.archiveChecked ? '已借道探查地下一层封存病历库，两套互不击穿的线索悬而未决。' : '地下一层封存病历库尚未探查。'));
    }
    return lines.join('\n');
  }

  /**
   * 生成 depth: 0 动态台账（严格分区：上半区纯中文人话零代码，下半区按现实层折叠速查）
   * @param {Object} world 当前状态（以 world.realm 决定下一轮上下文）
   */
  function buildLedger(world) {
    var w = DATA.migrateWorld(world);
    var isModern = w.realm === DATA.REALMS.MODERN;
    var upper = isModern ? _buildModernUpper(w) : _buildFantasyUpper(w);

    var lowerLines = [
      '【期末状态块速查（仅在写完正文后按已发生事实选填，严禁看表凑戏或自行填写任何数字）】',
      '时间：清晨 / 上午 / 午后 / 傍晚 / 深夜',
      isModern
        ? '地点：第七特护病房 / 课题组办公室 / 地下一层档案室'
        : '地点：灰鹿旅店 / 雾林古道 / 白石旧修道院',
      '怀表：走针平稳 / 表壳微温 / 指针卡停',
      '互动：暖心 / 打趣 / 亲密 / 疏远 / 无'
    ];

    if (isModern) {
      lowerLines.push('给药：未给药 / 足量 / 减量 / 停药');
      lowerLines.push('档案：未查 / 已查');
      lowerLines.push('进度：' + _listModernMilestones(w));
    } else {
      lowerLines.push('进度：' + _listFantasyMilestones(w));
    }
    lowerLines.push('人物短记：每楼附写【妮丝】想法与穿着；其余在场同伴仅当楼实际出场互动时附写。');

    return upper + '\n---\n' + lowerLines.join('\n');
  }

  var api = Object.freeze({
    buildLedger: buildLedger,
    describeFantasyVital: describeFantasyVital,
    describeModernStable: describeModernStable,
    describeGulanAlert: describeGulanAlert
  });

  root.HOSP_APP_LEDGER = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
