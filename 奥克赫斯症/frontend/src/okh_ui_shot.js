/**
 * @module      okh_ui_shot
 * @updated     2026-12-24 12:00
 * @status      active
 * @reason      将 D104 定档镜头规则实现为纯函数，在真实自由生成中自动推算单人居中、双人原位交替高亮与第三人换镜，不偷看未来句且不改写正文
 * @provides    { computeShots, defaultShot }
 */
OKH.shot = (function () {
  'use strict';

  /**
   * 按一楼内对白出现顺序推算每一句对应的立绘槽位、姿态与神情（纯函数，无副作用）
   * @param {Array<{who:string, emo:string}>} lines   本楼对白序列（emo 已归一为表情键，可为空）
   * @param {function(string,string):(string|null)} poseOf  (who, emoKey) → 姿态键；查不到返回 null
   * @param {Object} [seed]  上一楼末尾镜头状态，用于跨楼平滑延续
   * @returns {Array<{slots:string[], active:string, poses:Object, emos:Object}>}
   */
  function computeShots(lines, poseOf, seed) {
    let slots = seed && Array.isArray(seed.slots) ? seed.slots.slice() : [];
    const poses = Object.assign({}, seed && seed.poses);
    const emos = Object.assign({}, seed && seed.emos);
    let lastSpeaker = seed ? seed.active || null : null;
    const out = [];

    for (const line of lines) {
      const who = line.who;
      if (line.emo) {
        emos[who] = line.emo;
        const nextPose = poseOf(who, line.emo);
        // 仅在明确标注了神情且映射到有效姿态时才换动作，避免逐句频繁跳姿势
        if (nextPose) poses[who] = nextPose;
      }
      if (!poses[who]) poses[who] = 'daily';

      if (!slots.length) {
        slots = [who];
      } else if (slots.indexOf(who) >= 0) {
        // 同一组两人往返接话：固定各自左右站位，仅切换明暗高亮
      } else if (slots.length === 1) {
        // 第二人接话：原居中人物让到左侧，新开口人物站右侧
        slots = [slots[0], who];
      } else {
        // 第三人插话：画面上限两人，只保留上一位开口者作听者并维持她原本的左右槽位
        const keep = slots.indexOf(lastSpeaker) >= 0 ? lastSpeaker : slots[0];
        const keepIdx = slots.indexOf(keep);
        const nextSlots = ['', ''];
        nextSlots[keepIdx] = keep;
        nextSlots[1 - keepIdx] = who;
        slots = nextSlots;
      }
      out.push({
        slots: slots.slice(),
        active: who,
        poses: Object.assign({}, poses),
        emos: Object.assign({}, emos)
      });
      lastSpeaker = who;
    }
    return out;
  }

  function defaultShot(who) {
    return { slots: [who], active: who, poses: { [who]: 'daily' }, emos: {} };
  }

  return { computeShots: computeShots, defaultShot: defaultShot };
})();
