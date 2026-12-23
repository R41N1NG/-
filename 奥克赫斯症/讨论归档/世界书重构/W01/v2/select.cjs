'use strict';
// 作者侧离线选择器。输入由当前聊天有效版本产生，不解析玩家文本。
const fs = require('node:fs');
const path = require('node:path');
const spec = require('./routing.json');
const read = (section, name) =>
  fs.readFileSync(path.join(__dirname,spec[section].directory,name+'.txt'),'utf8').trim();

// 四个槽分开返回。运行时只把选中槽里的正文交给模型。
// base 与 managed 互斥，不能在原西幻提示上叠加现代身份。
function prepare(s) {
  if (!s || !s.chat || !s.version || s.valid !== true) throw Error('缺少有效聊天或回复依据');
  if (!['fantasy','modern'].includes(s.world)) throw Error('当前地点未核实');
  if (s.world === 'modern' && s.entryConfirmed !== true) throw Error('入场尚未成立');
  // 转场收尾使用原现场快照。下一次生成才提交当地身份。
  const common = spec.common.parts.map(n=>read('common',n));
  const base = s.world === 'fantasy' ? spec.fantasy.parts.map(n=>read('fantasy',n)) : [];
  const managed = [];
  if (s.world === 'modern') {
    const names = [...spec.modern.parts];
    if (s.attending === true) names.push(...spec.modern.attending);
    if (s.firstArrival === true) names.push(...spec.modern.firstArrival);
    managed.push(...names.map(n=>read('modern',n)));
  }
  const route=spec.turn;
  let time = 'live';
  if (s.skipRequested === true) {
    if (!s.targetTime) throw Error('缺少目标时点');
    if (s.choice && s.pausedFor === s.choice) time = 'resume';
    else if (s.choice && s.important === true && s.requiresPlayer === true) time = 'pause';
    else time = 'advance';
  }
  // 在目标时点仍有效才保留旁场指向。切换立绘不构成转镜头。
  const focus = time !== 'live' && s.focusStillValid !== true ? 'live' : (s.focus ?? 'live');
  if (!Object.hasOwn(route.focus,focus)) throw Error('视角未核实');
  const oneShot = [...route.focus[focus], ...route.time[time]].map(n=>read('turn',n));
  return {common,base,managed,oneShot};
}

function select(s) {
  const {common,base,managed,oneShot}=prepare(s);
  return [...common,...base,...managed,...oneShot];
}

// 仅示范对已标注片段的筛选，未标注时省略。每个片段先由上游核对视角、知情与有效来源。
// 应将结果交给世界书扫描与历史装配，不能另把未过滤原文拼回。
function visible(s, segments) {
  if (!s || !s.chat || !s.version || !s.view || s.valid !== true) throw Error('缺少视角或有效版本');
  return segments.filter(p => p.chat === s.chat && p.version === s.version &&
    Array.isArray(p.allowed) && p.allowed.includes(s.view) && typeof p.text === 'string').map(p=>p.text);
}
module.exports = {prepare,select,visible};
