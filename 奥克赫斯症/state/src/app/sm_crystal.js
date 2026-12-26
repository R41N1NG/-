/**
 * @module      sm_crystal
 * @updated     2026-12-25 20:55
 * @status      active
 * @reason      修复实机查看成片后断魔收起投影被误判 failed 的缺陷：剥离 okh_whisper/okh_sparks、识别正常收起投影描写、扩展自然封存与冰晶片匹配并在已成 sealed 时禁止软降级
 * @deps        sm_schema
 * @provides    { CRYSTAL_QUERY_RE, detectCrystalStatus, verifyCrystalClaim, buildAutoCrystalPatch, buildCrystalFactPrompt }
 */
(function (root) {
  'use strict';

  const NS = root.OKH_SM || (root.OKH_SM = {});

  const CRYSTAL_QUERY_RE = /(?:拍到|拍成|拍好|没拍|留影|成片|晶片|点亮|画面|影像|重看|封存)/;
  const NON_STORY_TAG_RE = /<(?:wave_plan|think|thinking|details|pre|code|wave_weather|Memory|status_bar|UpdateVariable|JSONPatch|okh_whisper|okh_sparks)\b[^>]*>[\s\S]*?(?:<\/(?:wave_plan|think|thinking|details|pre|code|wave_weather|Memory|status_bar|UpdateVariable|JSONPatch|okh_whisper|okh_sparks)\s*>|$)/gi;
  const CUTAWAY_BLOCK_RE = /\x3c!--\s*cutaway:reader_only\s*--\x3e[\s\S]*?(?:\x3c!--\s*\/cutaway\s*--\x3e|$)/gi;
  const COMMENT_BLOCK_RE = /\x3c!--[\s\S]*?(?:--\x3e|$)/g;
  // 剥离“要是不赶紧封存，画面就全没了”这类反事实警告后半句，防止把风险提醒误判为已封存或已溃散
  const COUNTERFACTUAL_TAIL_RE = /(?:[，,；;]\s*)?(?:要是不|若不|如果不|如不|倘若不|不然的话|不然|否则)[^。！？!?\r\n]*/g;

  const UNREAL_PREFIX_RE = /(?:^|[，,；;\s“"「『])(?:要是|如果|假如|倘若|但愿|希望|盼着|真想|一旦|只要|除非|万一|等(?:到|把|我|咱们|我们|回|拍)|待会儿|稍后|接下来先|得赶紧|必须先|先得)/;
  const UNREAL_SUFFIX_RE = /(?:就好了|才好|该多好|多好啊|多好|再说吧|也不迟)[”"」』]?$/;
  const QUESTION_CUE_RE = /(?:[?？]$|有没有|成没成|拍到了吗|拍成了吗|封存了吗|能不能|要不要)/;

  const NEGATED_SEAL_RE = /(?:还没|尚未|未曾|没来得及|没能|未能|无法|不能|难以|怎么|如何)[^，。！？；\n]{0,12}(?:封存|锁影|咬合|保存|留住)/;
  const NEGATED_SHOT_RE = /(?:还没|尚未|未曾|没来得及)[^，。！？；\n]{0,12}(?:触发|拍下|显影|拍摄|闪光)/;

  const SEALED_POSITIVE_RE = /(?:成片|画面|影像|留影|光影|身影|银色丝线|银线|纹路|金纹|银纹|晶片|冰晶)[^。！？\n]{0,24}(?:顺利|成功|稳稳|妥善|已经|已)?(?:(?:封存|锁入|封入|锁进|沉入)(?:进了|入了|在了|进|入|在)(?:冰晶|晶石|晶片|晶面|里面|内部|深处)|(?:封存|锁入|定格封存)(?:了)?(?:进去|完成|完毕|好了|妥当|下来|住)|封进去|沉入晶)|(?:稳住|顺利|成功|妥善)封存|(?:封存|锁影)(?:术式)?[^。！？\n]{0,14}(?:顺利完成|成功咬合|稳稳锁住|封存成功|加固完成|顺利落定)|(?:短咏唱|修正术式)[^。！？\n]{0,14}稳住[^。！？\n]{0,12}(?:导魔)?(?:纹路|银丝|银色丝线|银线|封存)|(?:亲手|注入[^。！？\n]{0,14}魔力[^。！？\n]{0,18})?点亮[^。！？\n]{0,18}(?:看看|查看|重看)?(?:刚才的?)?(?:成片|刚才拍下|并肩|画面|影像|留影)/;
  const EXPLICIT_SURFACE_UNSEALED_RE = /(?:暂时|还只是|只是|仅|尚)[^。！？\n]{0,10}浮在[^。！？\n]{0,14}(?:表层|魔力膜)/;
  const CAPTURED_POSITIVE_RE = /(?:成功触发拍下|拍下画面|触发拍摄|捕获[^。！？\n]{0,10}(?:画面|影像|光影))|(?:影像|画面|光影|银色丝线)[^。！？\n]{0,18}(?:暂时浮在|仅浮在|浮在|流转在)[^。！？\n]{0,14}(?:晶片|晶面|晶石|魔力膜)|(?:晶片|晶石)(?:中心)?[^。！？\n]{0,14}(?:迸出|闪过|亮起)[^。！？\n]{0,12}白光|白光一闪[^。！？\n]{0,20}敛入晶/;
  const PROJECTION_DISMISS_RE = /(?:断魔|魔力一断|断开魔力|切断魔力|停下魔力|停止(?:输入|注入|输送)?魔力|收回(?:魔力|手|指尖)|撤去魔力|移开(?:手|指尖)|松开(?:手|晶片)|看完|收起(?:成片|晶片|投影))[^。！？\n]{0,28}(?:光影|投影|画面|影像|虚影|人影|白光|晶面)[^。！？\n]{0,24}(?:消散|散去|淡去|隐去|褪去|熄灭|恢复通透|变回|归于平静|沉寂|薄冰片|安静下来)|(?:空中|上方|浮动|投出)?(?:投影|光影|虚影)[^。！？\n]{0,18}(?:随(?:着)?(?:断魔|魔力(?:一)?断|收手|停止输入)?(?:消散|散去|淡去|隐去)|消散(?:后|不见)[^。！？\n]{0,20}(?:恢复通透|薄冰片|通透|揣回|收进|放进|安静))|恢复(?:了)?通透[^。！？\n]{0,16}薄冰片/;
  const HARD_FAIL_RE = /(?:没拍成|没能拍成|未能拍成|试拍失败|拍摄失败|拍糊了|拍废了|报废|空片|没能留下|未能留下|什么也没留下)/;
  const FAILED_POSITIVE_RE = /(?:没拍成|没能拍成|未能拍成|试拍失败|拍摄失败|拍糊了|拍废了)|(?:留影|试拍|画面|影像|光影|银丝|银色丝线|导魔回路|术式|魔力膜)[^，。！？；\n]{0,18}(?:散架|溃散|散逸殆尽|消散|全散了|散掉了|全没了|冲散|报废|落空|没能留下|未能留下|什么也没留下)|(?:打断|中断|散去|掐断|撤去)[^，。！？；\n]{0,14}(?:留影|倒数|术式)[^，。！？；\n]{0,16}(?:没拍成|作罢|失败)/;

  const PAUSED_BEFORE_SHOT_RE = /(?:散去|收起|停下|撤去|按住)[^。！？\n]{0,16}(?:引信|倒数|术式|晶片)[^。！？\n]{0,18}(?:还没|尚未|未曾|没来得及)(?:触发|拍摄|闪)/;

  function _inspectMemoryItemStatus(rawText) {
    const memMatch = /<Memory>([\s\S]*?)<\/Memory>/i.exec(String(rawText || ''));
    if (!memMatch) return '';
    const lines = memMatch[1].split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i].trim();
      if (ln[0] !== '[' || !/留影(?:冰)?晶(?:片|石)|留影水晶/.test(ln)) continue;
      if (/(?:试拍未成|试拍失败|未拍成|拍摄失败|已溃散|已消散|空片|报废)/.test(ln)) return 'failed';
      if (/(?:待封存|尚未封存|未封存|表层魔力膜)/.test(ln)) return 'captured';
      if (/(?:已封存|成功封存|顺利封存|封存成片|已定格|已封入|成片已存)/.test(ln)) return 'sealed';
    }
    return '';
  }

  function _isUnrealSentence(sent) {
    if (!sent) return true;
    return QUESTION_CUE_RE.test(sent) || UNREAL_PREFIX_RE.test(sent) || UNREAL_SUFFIX_RE.test(sent);
  }

  function _classifySingleSentence(rawSent) {
    const sent = rawSent.replace(COUNTERFACTUAL_TAIL_RE, '').trim();
    if (!sent || _isUnrealSentence(sent)) return '';
    if (PAUSED_BEFORE_SHOT_RE.test(sent)) return 'paused';
    if (PROJECTION_DISMISS_RE.test(sent)) return '';
    if (FAILED_POSITIVE_RE.test(sent)) return HARD_FAIL_RE.test(sent) ? 'hard_failed' : 'failed';
    if (!NEGATED_SEAL_RE.test(sent) && SEALED_POSITIVE_RE.test(sent)) return 'sealed';
    if (NEGATED_SEAL_RE.test(sent)) return 'unsealed_note';
    if (!NEGATED_SHOT_RE.test(sent) && CAPTURED_POSITIVE_RE.test(sent)) return 'captured';
    return '';
  }

  function _advanceRunningStatus(running, tag) {
    if (tag === 'sealed') return 'sealed';
    if (tag === 'hard_failed') return 'failed';
    if (tag === 'failed') return running === 'sealed' ? 'sealed' : 'failed';
    if (tag === 'captured') return running === 'sealed' ? 'sealed' : 'captured';
    if (tag === 'paused' && running !== 'sealed') return '';
    return running;
  }

  function _mergeProseAndMemoryVerdict(running, memVerdict, sawExplicitUnsealed, sawHardFail) {
    if (memVerdict === 'sealed' && !sawExplicitUnsealed && !sawHardFail && (running === 'captured' || running === 'failed')) {
      return 'sealed';
    }
    return running || memVerdict;
  }

  /**
   * 从单楼有效助手回复提取留影结果（无确凿状态转移时返回空串以保持父楼状态，愿望/假想/中途暂停不产生成片）
   * @param {Object} floorCtx
   * @returns {string} '' | 'captured' | 'sealed' | 'failed'
   */
  function detectCrystalStatus(floorCtx) {
    if (!floorCtx || !Number.isInteger(floorCtx.messageId) || floorCtx.messageId < 1) return '';
    const raw = typeof floorCtx.text === 'string' ? floorCtx.text : '';
    if (!raw.trim()) return '';

    // 必须先整体剥除双注释包裹的旁场块，再剥除普通单条 HTML 注释，否则旁场内部正文会裸露混入事实核定
    const visible = raw.replace(NON_STORY_TAG_RE, '\n').replace(CUTAWAY_BLOCK_RE, ' ').replace(COMMENT_BLOCK_RE, ' ');
    const sentences = visible.split(/[。！？!?；;\r\n]+/);
    let running = '';
    let sawExplicitUnsealed = false;
    let sawHardFail = false;
    for (let i = 0; i < sentences.length; i++) {
      const s = sentences[i].trim();
      if (!s) continue;
      const tag = _classifySingleSentence(s);
      if (tag === 'hard_failed') sawHardFail = true;
      if (tag === 'unsealed_note' || EXPLICIT_SURFACE_UNSEALED_RE.test(s)) sawExplicitUnsealed = true;
      if (tag === 'sealed') { sawExplicitUnsealed = false; sawHardFail = false; }
      if (tag) running = _advanceRunningStatus(running, tag);
    }
    return _mergeProseAndMemoryVerdict(running, _inspectMemoryItemStatus(raw), sawExplicitUnsealed, sawHardFail);
  }

  const CLAIM_FALLBACK_VALIDATORS = Object.freeze({
    sealed: function (visible) {
      return !NEGATED_SEAL_RE.test(visible) && !UNREAL_SUFFIX_RE.test(visible) && /(?:封存|锁影|成片)/.test(visible) && !/(?:尚未|还没|未曾|要是|如果|假如)/.test(visible);
    },
    captured: function (visible) {
      return !NEGATED_SHOT_RE.test(visible) && /(?:晶片|晶石|白光|显影|画面|影像)/.test(visible);
    },
    failed: function (visible) {
      return /(?:晶片|晶石|留影|山风|晃|歪|散|断|停|没|败)/.test(visible);
    }
  });

  function _hasValidFloorText(floorCtx) {
    return Boolean(floorCtx && Number.isInteger(floorCtx.messageId) && floorCtx.messageId >= 1 && typeof floorCtx.text === 'string' && floorCtx.text.trim());
  }

  /**
   * 校验外部或补丁申报的留影状态是否具备当楼文本依据且不与现场事实冲突
   * @param {string} claimedStatus
   * @param {Object} floorCtx
   * @returns {boolean}
   */
  function verifyCrystalClaim(claimedStatus, floorCtx) {
    if (claimedStatus === 'pending') return true;
    if (!_hasValidFloorText(floorCtx)) return false;

    const detected = detectCrystalStatus(floorCtx);
    if (detected === claimedStatus) return true;
    if (detected && detected !== claimedStatus) return false;

    const visible = floorCtx.text.replace(NON_STORY_TAG_RE, ' ').replace(CUTAWAY_BLOCK_RE, ' ').replace(COMMENT_BLOCK_RE, ' ');
    if (PAUSED_BEFORE_SHOT_RE.test(visible)) return false;
    const checker = CLAIM_FALLBACK_VALIDATORS[claimedStatus];
    return typeof checker === 'function' ? checker(visible) : false;
  }

  /**
   * 为新抵达或编辑重算的助手楼构造零标签自动留影补丁（已封存成片保持单枚稳定，不重复累加、不因日常闲聊丢失）
   * @param {Object} parentState
   * @param {Object} floorCtx
   * @returns {Object|null}
   */
  function buildAutoCrystalPatch(parentState, floorCtx) {
    const prev = (parentState && parentState.crystal && parentState.crystal.status) || 'pending';
    if (prev === 'sealed') return null;
    const detected = detectCrystalStatus(floorCtx);
    if (!detected || detected === prev) return null;
    return { crystal: { status: detected } };
  }

  /**
   * 生成注入下一轮近端现场的纯人话留影事实短句（开场首轮零注入；后续按当前有效分支提供单一权威事实，零代码标签污染）
   * @param {Object} stateSnap
   * @param {string} scanBuffer
   * @returns {string}
   */
  function buildCrystalFactPrompt(stateSnap, scanBuffer) {
    if (!stateSnap || stateSnap._realm === 'r2') return '';
    const crystal = (stateSnap.crystal && typeof stateSnap.crystal === 'object') ? stateSnap.crystal : { status: 'pending', at: -1 };
    if (crystal.status === 'sealed') {
      return '当前随身留影晶片现状：此前在霜叶谷试拍的延时留影已成功封存为一幅可用成片（仅此一枚，注入微弱魔力即可点亮重看，重看不会增加成片数量）。';
    }
    if (crystal.status === 'captured') {
      return '当前随身留影晶片现状：晶片刚触发显影捕获光影，画面尚浮在表层魔力膜中未经封存；未完成封存前无法作为已存成片重现，拖延过久将散逸。';
    }
    if (crystal.status === 'failed') {
      return '当前随身留影晶片现状：上一回延时留影试拍未能拍成定格，手头尚无已保存的可用留影成片，未重拍并封存前不可点亮或调用已存画面。';
    }
    const hasProgressed = Boolean(stateSnap._meta && Number.isInteger(stateSnap._meta.messageId) && stateSnap._meta.messageId >= 1);
    if (hasProgressed && CRYSTAL_QUERY_RE.test(String(scanBuffer || ''))) {
      return '当前随身留影晶片现状：本局延时留影尚未完成触发与封存，手头尚无已保存的可用留影成片，未实际拍成并封存前不可调用已存画面。';
    }
    return '';
  }

  NS.crystal = Object.freeze({
    CRYSTAL_QUERY_RE: CRYSTAL_QUERY_RE,
    detectCrystalStatus: detectCrystalStatus,
    verifyCrystalClaim: verifyCrystalClaim,
    buildAutoCrystalPatch: buildAutoCrystalPatch,
    buildCrystalFactPrompt: buildCrystalFactPrompt
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
