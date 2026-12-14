/**
 * @module      hosp_app_data
 * @updated     2026-12-12 10:08
 * @status      active
 * @reason      建立《医院》全卡静态配置、枚举别名映射、13件WebP资产清单与v1至v2幂等存档迁移真源
 * @deps        无
 * @provides    { SCHEMA_VERSION, REALMS, LIMITS, LOCATIONS, PERIODS, PERIOD_ALIASES, WATCH_STATES, INTERACT_EFFECTS, INTERACT_ALIASES, MED_EFFECTS, MED_ALIASES, MILESTONE_ALIASES, CAST_PROFILES, ASSET_MANIFEST, buildInitialWorld, migrateWorld, clamp }
 */
(function (root) {
  'use strict';

  var SCHEMA_VERSION = 2;

  var REALMS = Object.freeze({
    FANTASY: 'fantasy',
    MODERN: 'modern'
  });

  // 数值常量严格对齐《状态机_架构说明.md》第五节公式真源
  var LIMITS = Object.freeze({
    BOND_MIN: 60,                   // 兄妹羁绊下限：受挫筑墙而不退成陌生人
    BOND_INIT: 85,                  // 无血缘养兄妹开局高初始羁绊
    BOND_SURFACE_MAX: 100,          // 表象刻度分母与破窗前软锁上限
    BOND_OVERFLOW_CAP: 110,         // 跨过 100 节点后的半明牌期上限
    BOND_HARD_MAX: 120,             // 跨过 110 节点后的硬封顶
    DUAL_RESONANCE_BOND_MIN: 115,   // 第四幕【双界同调】高共鸣门槛
    VITAL_MIN: 10,                  // 西幻魔力安定下限（保留垂危抢救空间）
    VITAL_MAX: 100,
    STABLE_MIN: 0,
    STABLE_MAX: 100,
    ALERT_MIN: 0,
    ALERT_MAX: 100,
    GULAN_ALERT_CRITICAL: 80,       // 古兰主任启动撤权会诊警戒线
    STRANDING_MIN_DOSES: 2,         // 滞留期首轮靶向疗程达标剂次
    STRANDING_MIN_STABLE: 74,       // 滞留期阳性好转回归稳定度门槛
    STRANDING_OVERRIDE_ALERT: 8     // 滞留期违背规程被院方代签的额外警觉增幅
  });

  var LOCATIONS = Object.freeze({
    inn: Object.freeze({
      id: 'inn', realm: 'fantasy', label: '灰鹿旅店 · 一楼火塘', shortLabel: '灰鹿旅店',
      aliases: ['灰鹿旅店', '旅店', '火塘', '旅馆', '灰鹿', 'inn']
    }),
    road: Object.freeze({
      id: 'road', realm: 'fantasy', label: '雾林古道 · 避风岩棚', shortLabel: '雾林古道',
      aliases: ['雾林古道', '古道', '雾林', '荒野', '岩棚', '北境商道', 'road']
    }),
    abbey: Object.freeze({
      id: 'abbey', realm: 'fantasy', label: '白石旧修道院 · 钟楼', shortLabel: '白石旧修道院',
      aliases: ['白石旧修道院', '旧修道院', '修道院', '残破钟楼', '钟楼', 'abbey']
    }),
    ward7: Object.freeze({
      id: 'ward7', realm: 'modern', label: '圣白桦临床医学中心 · 第七特护病房', shortLabel: '第七特护病房',
      aliases: ['第七特护病房', '七号病房', '特护病房', '病房', '七号床', 'ward7']
    }),
    office: Object.freeze({
      id: 'office', realm: 'modern', label: '特护课题组 · 办公室与值班室', shortLabel: '课题组办公室',
      aliases: ['课题组办公室', '办公室', '值班室', '督导室', '诊室', 'office']
    }),
    basement: Object.freeze({
      id: 'basement', realm: 'modern', label: '地下一层 · 检验科与封存病历库', shortLabel: '地下一层档案室',
      aliases: ['地下一层档案室', '封存档案室', '封存病历库', '档案室', '检验科', '地下一层', '地下室', 'basement']
    })
  });

  var PERIODS = Object.freeze(['清晨', '上午', '午后', '傍晚', '深夜']);

  var PERIOD_ALIASES = Object.freeze({
    '清晨': '清晨', '早晨': '清晨', '凌晨': '清晨', '拂晓': '清晨', '黎明': '清晨',
    '上午': '上午', '早查房': '上午', '白天': '上午',
    '午后': '午后', '中午': '午后', '下午': '午后', '正午': '午后',
    '傍晚': '傍晚', '黄昏': '傍晚', '日暮': '傍晚', '晚间': '傍晚', '晚上': '傍晚',
    '深夜': '深夜', '夜里': '深夜', '夜晚': '深夜', '午夜': '深夜', '半夜': '深夜', '值夜': '深夜'
  });

  var WATCH_STATES = Object.freeze({
    normal: Object.freeze({ id: 'normal', label: '走针平稳', aliases: ['走针平稳', '平稳', '正常', '走动平稳', 'normal'] }),
    sync: Object.freeze({ id: 'sync', label: '表壳微温', aliases: ['表壳微温', '微温', '同频', '同频滴答', '节拍异化', 'sync'] }),
    jammed: Object.freeze({ id: 'jammed', label: '指针卡停', aliases: ['指针卡停', '卡停', '卡死', '卡死骤停', '骤停', '停摆', 'jammed'] })
  });

  var INTERACT_EFFECTS = Object.freeze({
    warm: 1,
    tease: 1,
    intimate: 2,
    cold: -2,
    none: 0
  });

  var INTERACT_ALIASES = Object.freeze({
    '暖心': 'warm', '温暖': 'warm', '温情': 'warm', '关心': 'warm', '照料': 'warm', '安慰': 'warm', 'warm': 'warm',
    '打趣': 'tease', '斗嘴': 'tease', '拌嘴': 'tease', '嘴硬': 'tease', '挑刺': 'tease', 'tease': 'tease',
    '亲密': 'intimate', '越界': 'intimate', '越界试探': 'intimate', '拥抱': 'intimate', '亲吻': 'intimate', '相依': 'intimate', 'intimate': 'intimate',
    '疏远': 'cold', '冷淡': 'cold', '冷落': 'cold', '争执': 'cold', '推开': 'cold', 'cold': 'cold',
    '无': 'none', '常规': 'none', '平淡': 'none', 'none': 'none'
  });

  var MED_EFFECTS = Object.freeze({
    give: Object.freeze({ stable: 10, vital: -16, alert: -5 }),
    reduce: Object.freeze({ stable: -6, vital: 6, alert: 10 }),
    skip: Object.freeze({ stable: -14, vital: 14, alert: 20 }),
    none: Object.freeze({ stable: 0, vital: 0, alert: 0 })
  });

  var MED_ALIASES = Object.freeze({
    '足量': 'give', '按嘱': 'give', '按嘱给药': 'give', '足量给药': 'give', '给药': 'give', '服药': 'give', 'give': 'give',
    '减量': 'reduce', '减药': 'reduce', '半量': 'reduce', 'reduce': 'reduce',
    '停药': 'skip', '扣药': 'skip', '暂缓': 'skip', '暂缓给药': 'skip', '调包': 'skip', 'skip': 'skip',
    '未给药': 'none', '无': 'none', '未到给药': 'none', 'none': 'none'
  });

  var MILESTONE_ALIASES = Object.freeze({
    '无': 'none', 'none': 'none',
    '初探交心': 'm1_done', '第一幕完成': 'm1_done', 'm1_done': 'm1_done',
    '钟楼归来': 'm2_done', '庆功异响': 'm2_done', '第二幕完成': 'm2_done', 'm2_done': 'm2_done',
    '怀表卡停回归': 'stranding_return', '怀表骤停': 'stranding_return', '好转之夜回归': 'stranding_return', 'stranding_return': 'stranding_return',
    '切换现实': 'realm_shift', '梦醒切换': 'realm_shift', '跨界切屏': 'realm_shift', 'realm_shift': 'realm_shift',
    '痛点独处': 'm3_done', '第三幕中段': 'm3_done', 'm3_done': 'm3_done',
    '大限临界': 'm4_done', '进入终幕': 'm4_done', 'm4_done': 'm4_done',
    '破窗越界': 'bond_100', '心防突破': 'bond_100', 'bond_100': 'bond_100',
    '死生定情': 'bond_110', '伴侣定情': 'bond_110', 'bond_110': 'bond_110',
    '结局现代': 'ending_modern', 'modern_sky': 'ending_modern', 'ending_modern': 'ending_modern',
    '结局西幻': 'ending_fantasy', 'fantasy_hearth': 'ending_fantasy', 'ending_fantasy': 'ending_fantasy',
    '结局同调': 'ending_dual', 'dual_resonance': 'ending_dual', 'ending_dual': 'ending_dual'
  });

  var CAST_PROFILES = Object.freeze({
    nise: Object.freeze({
      id: 'nise', name: '妮丝', aliases: ['妮丝', '妹妹', '七号床', 'nise'],
      fantasyRole: '二阶法师 · 养妹',
      modernRole: '特护患者 · 养妹',
      fantasyOutfit: '白色立领短披肩法袍、红丝带结、纯白过膝长袜、白色短靴',
      modernOutfit: '略显宽大的蓝白条纹病号服、白色发带、手背贴着留置针胶布'
    }),
    gulan: Object.freeze({
      id: 'gulan', name: '古兰', aliases: ['古兰', '古兰主任', '主任', 'gulan'],
      fantasyRole: '四阶重剑士 · 队长',
      modernRole: '特护课题组首席主任',
      fantasyOutfit: '深灰银纹轻板甲与暗红斗篷',
      modernOutfit: '剪裁利落的白色医师长袍、黑色高领针织衫'
    }),
    aurora: Object.freeze({
      id: 'aurora', name: '奥萝拉', aliases: ['奥萝拉', '护士长', 'aurora'],
      fantasyRole: '二阶圣光牧师',
      modernRole: '特护病区护士长',
      fantasyOutfit: '银白镶蓝边修女牧师袍、金丝圆框眼镜',
      modernOutfit: '白底浅蓝翻领护士长制服、金丝圆框眼镜'
    }),
    isna: Object.freeze({
      id: 'isna', name: '伊丝娜', aliases: ['伊丝娜', '伊丝娜姐', '技师', 'isna'],
      fantasyRole: '三阶斥候',
      modernRole: '地下一层夜间检验技师',
      fantasyOutfit: '深棕贴身皮甲与轻便短披风',
      modernOutfit: '微皱的白色检验科实验服、深棕针织衫'
    })
  });

  var ASSET_MANIFEST = Object.freeze({
    fantasy_bg_tex: 'assets/ui/webp/ui_fantasy_bg_tex.webp',
    fantasy_corner: 'assets/ui/webp/ui_fantasy_corner.webp',
    crystal_normal: 'assets/ui/webp/ui_crystal_normal.webp',
    crystal_cracked: 'assets/ui/webp/ui_crystal_cracked.webp',
    bond_seal: 'assets/ui/webp/ui_bond_seal.webp',
    watch_brass: 'assets/ui/webp/ui_watch_brass.webp',
    watch_jammed: 'assets/ui/webp/ui_watch_jammed.webp',
    watch_tray_bg: 'assets/ui/webp/ui_watch_tray_bg.webp',
    modern_bg_tex: 'assets/ui/webp/ui_modern_bg_tex.webp',
    modern_corner: 'assets/ui/webp/ui_modern_corner.webp',
    modern_bond_lock: 'assets/ui/webp/ui_modern_bond_lock.webp',
    modern_med_vial: 'assets/ui/webp/ui_modern_med_vial.webp',
    modern_clip: 'assets/ui/webp/ui_modern_clip.webp'
  });

  function clamp(num, min, max) {
    var n = Number(num);
    if (!Number.isFinite(n)) return min;
    return Math.max(min, Math.min(max, Math.round(n)));
  }

  function buildInitialWorld() {
    return {
      version: SCHEMA_VERSION,
      realm: REALMS.FANTASY,
      displayRealm: REALMS.FANTASY,
      act: 1,
      loc: 'inn',
      period: '傍晚',
      watch: 'normal',
      nise: {
        bond: LIMITS.BOND_INIT,
        overflowUnlocked: false,
        partnerUnlocked: false,
        fantasyVital: LIMITS.VITAL_MAX,
        modernStable: 58
      },
      clinic: {
        strandingDoses: 0,
        lastMed: 'none',
        gulanAlert: 15,
        archiveChecked: false
      },
      flags: {
        in_modern: false,
        modern_stranding: false,
        stranding_return_ready: false,
        modern_entry_pending: false,
        fantasy_return_pending: false,
        returned_from_modern: false,
        visited_road: false,
        visited_abbey: false,
        m1_done: false,
        m2_done: false,
        m3_done: false,
        m4_done: false,
        ending: null
      }
    };
  }

  /**
   * 幂等存档迁移（v0 / v1 -> v2）：连续执行多次输出严格一致
   * @param {Object} raw 原始存档对象
   */
  function migrateWorld(raw) {
    var base = buildInitialWorld();
    if (!raw || typeof raw !== 'object') return base;

    var realm = raw.realm === REALMS.MODERN ? REALMS.MODERN : REALMS.FANTASY;
    // 兼容 v1 旧档无 displayRealm 字段时以 realm 兜底，避免首次加载皮肤错位
    var displayRealm = (raw.displayRealm === REALMS.MODERN || raw.displayRealm === REALMS.FANTASY)
      ? raw.displayRealm
      : realm;
    var locInfo = LOCATIONS[raw.loc];
    var validLoc = locInfo && locInfo.realm === realm
      ? raw.loc
      : (realm === REALMS.MODERN ? 'ward7' : 'inn');
    var validPeriod = PERIODS.indexOf(raw.period) >= 0 ? raw.period : base.period;
    var validWatch = WATCH_STATES[raw.watch] ? raw.watch : base.watch;

    var rawNise = raw.nise && typeof raw.nise === 'object' ? raw.nise : {};
    var overflowUnlocked = Boolean(rawNise.overflowUnlocked || Number(rawNise.bond) > LIMITS.BOND_SURFACE_MAX);
    var partnerUnlocked = Boolean(rawNise.partnerUnlocked || Number(rawNise.bond) > LIMITS.BOND_OVERFLOW_CAP);
    var maxBond = partnerUnlocked
      ? LIMITS.BOND_HARD_MAX
      : (overflowUnlocked ? LIMITS.BOND_OVERFLOW_CAP : LIMITS.BOND_SURFACE_MAX);

    var rawClinic = raw.clinic && typeof raw.clinic === 'object' ? raw.clinic : {};
    var rawFlags = raw.flags && typeof raw.flags === 'object' ? raw.flags : {};
    var validEndings = ['modern_sky', 'fantasy_hearth', 'dual_resonance'];

    return {
      version: SCHEMA_VERSION,
      realm: realm,
      displayRealm: displayRealm,
      act: clamp(raw.act || 1, 1, 4),
      loc: validLoc,
      period: validPeriod,
      watch: validWatch,
      nise: {
        bond: clamp(rawNise.bond !== undefined ? rawNise.bond : base.nise.bond, LIMITS.BOND_MIN, maxBond),
        overflowUnlocked: overflowUnlocked,
        partnerUnlocked: partnerUnlocked,
        fantasyVital: clamp(rawNise.fantasyVital !== undefined ? rawNise.fantasyVital : base.nise.fantasyVital, LIMITS.VITAL_MIN, LIMITS.VITAL_MAX),
        modernStable: clamp(rawNise.modernStable !== undefined ? rawNise.modernStable : base.nise.modernStable, LIMITS.STABLE_MIN, LIMITS.STABLE_MAX)
      },
      clinic: {
        strandingDoses: Math.max(0, Math.floor(Number(rawClinic.strandingDoses) || 0)),
        lastMed: MED_EFFECTS[rawClinic.lastMed] ? rawClinic.lastMed : 'none',
        gulanAlert: clamp(rawClinic.gulanAlert !== undefined ? rawClinic.gulanAlert : base.clinic.gulanAlert, LIMITS.ALERT_MIN, LIMITS.ALERT_MAX),
        archiveChecked: Boolean(rawClinic.archiveChecked)
      },
      flags: {
        in_modern: realm === REALMS.MODERN,
        modern_stranding: Boolean(rawFlags.modern_stranding && realm === REALMS.MODERN),
        stranding_return_ready: Boolean(
          rawFlags.modern_stranding && realm === REALMS.MODERN &&
          (Math.max(0, Math.floor(Number(rawClinic.strandingDoses) || 0)) >= LIMITS.STRANDING_MIN_DOSES ||
           clamp(rawNise.modernStable !== undefined ? rawNise.modernStable : base.nise.modernStable, LIMITS.STABLE_MIN, LIMITS.STABLE_MAX) >= LIMITS.STRANDING_MIN_STABLE)
        ),
        modern_entry_pending: Boolean(rawFlags.modern_entry_pending && realm === REALMS.MODERN),
        fantasy_return_pending: Boolean(rawFlags.fantasy_return_pending && realm === REALMS.FANTASY),
        returned_from_modern: Boolean(rawFlags.returned_from_modern),
        visited_road: Boolean(rawFlags.visited_road || rawFlags.m1_done || validLoc === 'road'),
        visited_abbey: Boolean(rawFlags.visited_abbey || rawFlags.m2_done || validLoc === 'abbey'),
        m1_done: Boolean(rawFlags.m1_done),
        m2_done: Boolean(rawFlags.m2_done),
        m3_done: Boolean(rawFlags.m3_done),
        m4_done: Boolean(rawFlags.m4_done),
        ending: validEndings.indexOf(rawFlags.ending) >= 0 ? rawFlags.ending : null
      }
    };
  }

  var api = Object.freeze({
    SCHEMA_VERSION: SCHEMA_VERSION,
    REALMS: REALMS,
    LIMITS: LIMITS,
    LOCATIONS: LOCATIONS,
    PERIODS: PERIODS,
    PERIOD_ALIASES: PERIOD_ALIASES,
    WATCH_STATES: WATCH_STATES,
    INTERACT_EFFECTS: INTERACT_EFFECTS,
    INTERACT_ALIASES: INTERACT_ALIASES,
    MED_EFFECTS: MED_EFFECTS,
    MED_ALIASES: MED_ALIASES,
    MILESTONE_ALIASES: MILESTONE_ALIASES,
    CAST_PROFILES: CAST_PROFILES,
    ASSET_MANIFEST: ASSET_MANIFEST,
    clamp: clamp,
    buildInitialWorld: buildInitialWorld,
    migrateWorld: migrateWorld
  });

  root.HOSP_APP_DATA = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
