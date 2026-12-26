/**
 * @module      okh_author_panel_data
 * @updated     2026-12-25 19:28
 * @status      active
 * @reason      扩充作者实机测试控制台真源索引表：接入 v0.8 全六卷 60 则群像事件分卷目录（兼容当前 9 则与扩充后 60 则），保持与生产 UI 解耦
 * @provides    { OKH_AUTHOR.DATA }
 */
(function () {
  'use strict';

  const NS = window.OKH_AUTHOR || (window.OKH_AUTHOR = {});

  const CSS = [
    '#okh-author-fab{position:fixed;left:14px;bottom:14px;z-index:2147482000;display:flex;align-items:center;gap:6px;padding:7px 12px;border-radius:999px;border:1px solid rgba(235,196,118,.68);background:rgba(18,22,30,.92);color:#f6dfad;font:600 12px/1.2 "Microsoft YaHei",system-ui,sans-serif;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,.45);backdrop-filter:blur(8px);user-select:none;}',
    '#okh-author-fab:hover{background:rgba(32,38,52,.96);border-color:#f6d48a;}',
    '#okh-author-fab .okh-at-dot{width:8px;height:8px;border-radius:50%;background:#63d89f;flex:0 0 8px;}',
    '#okh-author-fab.is-r2 .okh-at-dot{background:#7cb8ff;}',
    '#okh-author-drawer{position:fixed;left:14px;bottom:56px;width:min(480px,calc(100vw - 28px));max-height:min(76vh,680px);z-index:2147482001;display:flex;flex-direction:column;border-radius:14px;border:1px solid rgba(226,192,126,.45);background:rgba(15,19,27,.95);color:#e9eef7;font:12px/1.45 "Microsoft YaHei",system-ui,sans-serif;box-shadow:0 16px 40px rgba(0,0,0,.62);backdrop-filter:blur(12px);overflow:hidden;}',
    '#okh-author-drawer[hidden]{display:none !important;}',
    '#okh-author-drawer *{box-sizing:border-box;}',
    '#okh-author-drawer .at-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 12px;border-bottom:1px solid rgba(255,255,255,.1);background:rgba(24,30,42,.9);}',
    '#okh-author-drawer .at-title{font-weight:700;font-size:13px;color:#f5deb0;display:flex;align-items:center;gap:6px;}',
    '#okh-author-drawer .at-badge{padding:1px 6px;border-radius:6px;font-size:10px;background:rgba(99,216,159,.16);color:#8be8ba;border:1px solid rgba(99,216,159,.35);}',
    '#okh-author-drawer .at-badge.is-r2{background:rgba(124,184,255,.16);color:#9ccbff;border-color:rgba(124,184,255,.35);}',
    '#okh-author-drawer .at-tabs{display:flex;flex-wrap:nowrap;overflow-x:auto;gap:4px;padding:6px 8px;border-bottom:1px solid rgba(255,255,255,.08);background:rgba(20,25,36,.85);}',
    '#okh-author-drawer .at-tab{flex:1 0 auto;padding:5px 8px;border-radius:7px;border:1px solid transparent;background:transparent;color:#aeb9cc;font-size:11px;cursor:pointer;white-space:nowrap;}',
    '#okh-author-drawer .at-tab.on{background:rgba(235,196,118,.18);border-color:rgba(235,196,118,.5);color:#f9e4b7;font-weight:600;}',
    '#okh-author-drawer .at-body{flex:1 1 auto;overflow-y:auto;padding:10px 12px 14px;display:flex;flex-direction:column;gap:10px;}',
    '#okh-author-drawer .at-card{padding:9px 10px;border-radius:9px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);display:flex;flex-direction:column;gap:7px;}',
    '#okh-author-drawer .at-sec-title{font-size:11px;font-weight:700;color:#e5c98e;letter-spacing:.3px;display:flex;align-items:center;justify-content:space-between;gap:6px;}',
    '#okh-author-drawer .at-grid{display:flex;flex-wrap:wrap;gap:5px;}',
    '#okh-author-drawer .at-grid-2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;}',
    '#okh-author-drawer .at-grid-3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;}',
    '#okh-author-drawer .at-btn{padding:5px 8px;border-radius:6px;border:1px solid rgba(255,255,255,.15);background:rgba(36,44,60,.85);color:#e7edf7;font-size:11px;line-height:1.25;cursor:pointer;text-align:center;}',
    '#okh-author-drawer .at-btn:hover{border-color:rgba(235,196,118,.6);background:rgba(52,62,82,.92);}',
    '#okh-author-drawer .at-btn.on,#okh-author-drawer .at-btn.gold{border-color:rgba(235,196,118,.78);background:rgba(204,158,76,.26);color:#fff0cb;font-weight:600;}',
    '#okh-author-drawer .at-btn.warn{border-color:rgba(244,124,114,.55);background:rgba(155,46,42,.32);color:#ffd2cd;}',
    '#okh-author-drawer .at-row{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;}',
    '#okh-author-drawer .at-kv{display:grid;grid-template-columns:86px 1fr;gap:3px 8px;font-size:11px;}',
    '#okh-author-drawer .at-kv span{color:#9aa7bd;}',
    '#okh-author-drawer .at-kv strong{color:#f1f5fb;font-weight:500;word-break:break-all;}',
    '#okh-author-drawer select,#okh-author-drawer input[type="text"],#okh-author-drawer input[type="number"]{padding:4px 7px;border-radius:6px;border:1px solid rgba(255,255,255,.18);background:#10151f;color:#eef3fb;font-size:11px;max-width:100%;}',
    '#okh-author-drawer .at-pre{margin:0;padding:7px 8px;border-radius:6px;background:rgba(6,9,14,.85);border:1px solid rgba(255,255,255,.08);color:#c8d8f0;font:11px/1.4 ui-monospace,Consolas,monospace;white-space:pre-wrap;word-break:break-all;max-height:190px;overflow-y:auto;}',
    '#okh-author-drawer .at-table{width:100%;border-collapse:collapse;font-size:10px;}',
    '#okh-author-drawer .at-table th,#okh-author-drawer .at-table td{padding:3px 4px;border-bottom:1px solid rgba(255,255,255,.08);text-align:left;vertical-align:top;}',
    '#okh-author-drawer .at-table th{color:#d8be86;font-weight:600;}',
    '#okh-author-drawer .at-ava-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(62px,1fr));gap:6px;}',
    '#okh-author-drawer .at-ava-item{display:flex;flex-direction:column;align-items:center;gap:2px;padding:4px;border-radius:6px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.07);}',
    '#okh-author-drawer .at-ava-item img{width:42px;height:42px;border-radius:50%;object-fit:cover;background:#1c2330;}',
    '#okh-author-drawer .at-ava-item span{font-size:9px;color:#b8c4d9;text-align:center;word-break:break-all;}',
    '#okh-author-drawer .at-toast{padding:6px 10px;border-top:1px solid rgba(255,255,255,.09);background:rgba(22,30,44,.95);color:#9ee8be;font-size:11px;min-height:26px;}',
    '#okh-author-drawer .at-toast.err{color:#ffada5;}',
    '#okh-author-drawer .at-note{margin:0;color:#9eb0c9;font-size:11px;line-height:1.4;}',
    '@media (max-width:1000px){#okh-author-fab{left:10px;bottom:76px;padding:6px 10px;font-size:11px;}#okh-author-drawer{left:8px;right:8px;bottom:112px;width:auto;max-height:66vh;}}'
  ].join('\n');

  const CHARS = Object.freeze([
    { code: 'c1', name: '妮丝' },
    { code: 'c2', name: '伊丝娜' },
    { code: 'c3', name: '奥罗拉' },
    { code: 'c4', name: '古兰' }
  ]);

  const POSES = Object.freeze([
    { key: 'daily', name: '01 日常' },
    { key: 'playful', name: '02 俏皮' },
    { key: 'shy', name: '03 羞涩' },
    { key: 'serious', name: '04 认真' },
    { key: 'displeased', name: '05 不满' },
    { key: 'downcast', name: '06 低落' }
  ]);

  const INSPECT_BGS = Object.freeze([
    { key: 'normal', name: '正常场景' },
    { key: 'dark', name: '深炭灰' },
    { key: 'gray', name: '中灰' },
    { key: 'light', name: '浅白' },
    { key: 'checker', name: '棋盘格' }
  ]);

  const WATCH_STATES = Object.freeze(['走针平稳', '表壳微温', '指针卡停', '指针卡顿']);

  const R1_SCENES = Object.freeze([
    { id: 's01', name: '霜叶谷(雪)' },
    { id: 's02', name: '旅店大堂' },
    { id: 's03', name: '旅店客房' },
    { id: 's04', name: '青石早集' },
    { id: 's05', name: '家中炉火' }
  ]);

  // i01–i13 共 13 幅北境怀表内盖，sceneId 指定搭配查看的底图场景
  const R1_INLAYS = Object.freeze([
    { id: 'i01', name: 'i01 霜叶谷', sceneId: 's01' },
    { id: 'i02', name: 'i02 面包铺', sceneId: 's04' },
    { id: 'i03', name: 'i03 溪木桥', sceneId: 's01' },
    { id: 'i04', name: 'i04 雪夜温泉', sceneId: 's01' },
    { id: 'i05', name: 'i05 冬日庆典', sceneId: 's04' },
    { id: 'i06', name: 'i06 魔法学院', sceneId: 's04' },
    { id: 'i07', name: 'i07 北境旅店', sceneId: 's02' },
    { id: 'i08', name: 'i08 海边灯塔', sceneId: 's04' },
    { id: 'i09', name: 'i09 术式研究室', sceneId: 's03' },
    { id: 'i10', name: 'i10 冒险者公会', sceneId: 's02' },
    { id: 'i11', name: 'i11 教堂', sceneId: 's04' },
    { id: 'i12', name: 'i12 林间营地', sceneId: 's01' },
    { id: 'i13', name: 'i13 城镇集市', sceneId: 's04' }
  ]);

  // s14–s21 / i14–i21 共 8 处现代场景与内盖
  const R2_SCENES = Object.freeze([
    { id: 's14', inlay: 'i14', name: 's14/i14 特护病房' },
    { id: 's15', inlay: 'i15', name: 's15/i15 家中餐桌' },
    { id: 's16', inlay: 'i16', name: 's16/i16 临床中心' },
    { id: 's17', inlay: 'i17', name: 's17/i17 医院庭院' },
    { id: 's18', inlay: 'i18', name: 's18/i18 雨夜车站' },
    { id: 's19', inlay: 'i19', name: 's19/i19 街角咖啡厅' },
    { id: 's20', inlay: 'i20', name: 's20/i20 旧书店' },
    { id: 's21', inlay: 'i21', name: 's21/i21 校园教室' }
  ]);

  const EVIDENCE_GATES = Object.freeze([
    { code: 'g0207_doc', label: '02.07 文书线索' },
    { code: 'g0207_conf', label: '02.07 亲口坦白' },
    { code: 'g0207_pres', label: '02.07 在场见证' },
    { code: 'g_leon', label: '莱昂线激活' },
    { code: 'g_lynn', label: '林恩线激活' },
    { code: 'g_a5_core', label: '五幕核心实证' }
  ]);

  const SAMPLE_INPUTS = Object.freeze([
    { label: '留影试拍', text: '我走近树桩旁，帮妮丝扶稳留影晶片的位置：“准备好了就触发吧。”' },
    { label: '晶片/退稿边界', text: '我想学会怎么点亮延时留影晶片，这一步该怎么稳住纹路？' },
    { label: '学会回信查询', text: '学会那边最近有来消息了吗？' },
    { label: '主动旁场转镜', text: '与此同时，另一边伊丝娜独自在街角收拢背包。' },
    { label: '进旅店切景', text: '雪越下越大了，我们先下山回谷口驿镇的石木旅店一层大堂烤烤火吧。' },
    { label: '结缘回应试句', text: '我握住她的手认真说：“我答应你，从今天起我们作为恋人在一起。”' }
  ]);

  const EVENT_VOLUMES = Object.freeze([
    { vol: 0, label: '全部 (60)' },
    { vol: 1, label: '卷1 回声' },
    { vol: 2, label: '卷2 公开' },
    { vol: 3, label: '卷3 恋后' },
    { vol: 4, label: '卷4 友谊' },
    { vol: 5, label: '卷5 失和' },
    { vol: 6, label: '卷6 余波' }
  ]);

  // 兼容当前 9 则（base9: true）与 v0.8 扩充后的全 6 卷 60 则分卷事件
  const EVENT_PREFERS = Object.freeze([
    { id: 'e01', vol: 1, realm: 'r1', label: '01 她想听第三人称' },
    { id: 'e29', vol: 1, realm: 'r1', label: '29 退房以前' },
    { id: 'e31', vol: 1, realm: 'r1', label: '31 全场最便宜的礼物' },
    { id: 'e125', vol: 4, realm: 'r1', label: '125 今天谁当大人' },
    { id: 'e194', vol: 1, realm: 'r1', label: '194 倒着走的脚印' },
    { id: 'e195', vol: 1, realm: 'r1', label: '195 给风起个名字' },
    { id: 'e196', vol: 1, realm: 'r2', label: '196 今天的窗景' },
    { id: 'e197', vol: 1, realm: 'r2', label: '197 这句归你' },
    { id: 'e185', vol: 1, realm: 'r1', label: '185 各数各的' },
    { id: 'e186', vol: 1, realm: 'r1', label: '186 写在背面的那一行' },
    { id: 'e187', vol: 1, realm: 'r1', label: '187 狼还没学会叫' },
    { id: 'e188', vol: 4, realm: 'r1', label: '188 第一位客人' },
    { id: 'e189', vol: 1, realm: 'r1', label: '189 照我写的来' },
    { id: 'e05', vol: 1, realm: 'r1', label: '05 贵客可以赊账' },
    { id: 'e10', vol: 1, realm: 'r1', label: '10 口袋的位置' },
    { id: 'e13', vol: 1, realm: 'r1', label: '13 尚可' },
    { id: 'e190', vol: 1, realm: 'r2', label: '190 纸翻过来再说' },
    { id: 'e191', vol: 1, realm: 'r2', label: '191 先讲他那一段' },
    { id: 'e192', vol: 1, realm: 'r2', label: '192 借我存个数' },
    { id: 'e04', vol: 1, realm: 'r2', label: '04 你先别给我买' },
    { id: 'e35', vol: 1, realm: 'r2', label: '35 这张牌刚才来过' },
    { id: 'e22', vol: 1, realm: 'r2', label: '22 出给老师的题' },
    { id: 'e193', vol: 1, realm: 'r2', label: '193 请勿打扰' },
    { id: 'e08', vol: 1, realm: 'r2', label: '08 到站叫我' },
    { id: 'e54', vol: 1, realm: 'r2', base9: true, label: '54 挑裙' },
    { id: 'e60', vol: 1, realm: 'r2', base9: true, label: '60 本地托付' },
    { id: 'e61', vol: 1, realm: 'any', base9: true, label: '61 两段转述' },
    { id: 'e47', vol: 1, realm: 'r1', base9: true, label: '47 斥候生意' },
    { id: 'e03', vol: 1, realm: 'r2', base9: true, label: '03 旧本出题' },
    { id: 'e53', vol: 1, realm: 'r2', base9: false, label: '53 玩笑收回' },
    { id: 'e79', vol: 2, realm: 'r2', base9: true, label: '79 公开奥罗拉' },
    { id: 'e73', vol: 2, realm: 'r1', base9: false, label: '73 四个名字' },
    { id: 'e74', vol: 2, realm: 'r2', base9: false, label: '74 最短情书' },
    { id: 'e77', vol: 2, realm: 'r1', base9: false, label: '77 公开妮丝' },
    { id: 'e85', vol: 2, realm: 'r1', base9: false, label: '85 多出一票' },
    { id: 'e86', vol: 2, realm: 'r2', base9: false, label: '86 第二轮纸条' },
    { id: 'e89', vol: 3, realm: 'r1', base9: false, label: '89 分开出门' },
    { id: 'e94', vol: 3, realm: 'r2', base9: false, label: '94 星期三不行' },
    { id: 'e95', vol: 3, realm: 'r2', base9: false, label: '95 三张照片' },
    { id: 'e101', vol: 3, realm: 'r1', base9: false, label: '101 第三请求' },
    { id: 'e107', vol: 3, realm: 'r1', base9: false, label: '107 陶艺工坊' },
    { id: 'e108', vol: 3, realm: 'r2', base9: false, label: '108 往前一排' },
    { id: 'e_chip', vol: 4, realm: 'r1', base9: true, label: '工坊挑片' },
    { id: 'e123', vol: 4, realm: 'r1', base9: true, label: '123 温泉澡票' },
    { id: 'e130', vol: 4, realm: 'r2', base9: true, label: '130 借笔记' },
    { id: 'e114', vol: 4, realm: 'r2', base9: false, label: '114 超市比价' },
    { id: 'e119', vol: 4, realm: 'r1', base9: false, label: '119 量尾改衣' },
    { id: 'e122', vol: 4, realm: 'r2', base9: false, label: '122 秘密早班' },
    { id: 'e138', vol: 5, realm: 'r2', base9: false, label: '138 八十分组' },
    { id: 'e145', vol: 5, realm: 'r1', base9: false, label: '145 算术打趣' },
    { id: 'e146', vol: 5, realm: 'r2', base9: false, label: '146 认真收回' },
    { id: 'e147', vol: 5, realm: 'r1', base9: false, label: '147 擅自回绝' },
    { id: 'e150', vol: 5, realm: 'r1', base9: false, label: '150 账本坐远' },
    { id: 'e160', vol: 5, realm: 'r2', base9: false, label: '160 这回她等' },
    { id: 'e161', vol: 6, realm: 'r1', base9: false, label: '161 演示争执' },
    { id: 'e162', vol: 6, realm: 'r2', base9: false, label: '162 邀约撞车' },
    { id: 'e166', vol: 6, realm: 'r2', base9: false, label: '166 让我说完' },
    { id: 'e179', vol: 6, realm: 'r1', base9: false, label: '179 守夜代价' },
    { id: 'e180', vol: 6, realm: 'r2', base9: false, label: '180 交接犹疑' },
    { id: 'e181', vol: 6, realm: 'r1', base9: false, label: '181 递盐冷场' }
  ]);

  NS.DATA = Object.freeze({
    CSS: CSS,
    CHARS: CHARS,
    POSES: POSES,
    INSPECT_BGS: INSPECT_BGS,
    WATCH_STATES: WATCH_STATES,
    R1_SCENES: R1_SCENES,
    R1_INLAYS: R1_INLAYS,
    R2_SCENES: R2_SCENES,
    EVIDENCE_GATES: EVIDENCE_GATES,
    SAMPLE_INPUTS: SAMPLE_INPUTS,
    EVENT_VOLUMES: EVENT_VOLUMES,
    EVENT_PREFERS: EVENT_PREFERS
  });
})();
