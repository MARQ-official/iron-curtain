/* =========================================================================
 * 角色平衡性模拟（正式版）
 *
 * 方法：目标角色固定坐第 0 席，另外三席固定为同一组对手，
 *       每个角色都面对完全一样的对手组合，统计夺冠率。
 *       4 人局理论均等胜率 = 25%。
 *
 * 用法：node tools/balance2.js [每人局数] [难度] [效死策略]
 *   效死策略：always（够 2 点就挡） / lethal（只在会被打死时挡）
 * ========================================================================= */
const IC = require('../js/engine.js');
require('../js/ai.js');

const N = Number(process.argv[2] || 150);
const DIFF = process.argv[3] || 'normal';
const XIAOSI = process.argv[4] || 'always';

function runOne(seed, line) {
  const g = new IC.Game({
    humanChar: line[0], humanSucc: line[1],
    difficulty: DIFF, seed, aiCount: 3, xiaosiPolicy: XIAOSI
  });
  g.setup();
  let guard = 0;
  while (!g.over && guard++ < 8000) {
    if (g.pending) {
      if (g.pending.kind === 'mousuan') { g.resolvePending(IC.AI.mousuan(g, g.pending.seat, g.pending)); continue; }
      if (g.pending.kind === 'discard') { g.commitDiscard(IC.AI.discard(g, g.current, g.pending.excess)); continue; }
      if (g.pending.kind === 'forced-end') { g.pending = null; g.endPlay(); continue; }
      g.pending = null; continue;
    }
    if (g.over) break;
    if (g.phase === 'play') {
      const act = IC.AI.decide(g, g.current);
      if (act.type === 'play') {
        if (!g.canPlay(g.current, act.uid).ok) { g.endPlay(); continue; }
        g.playCard(g.current, act.uid, act.target);
      } else if (act.type === 'skill') {
        if (!g.canUseSkill(g.current, act.skill).ok) { g.endPlay(); continue; }
        g.useSkill(g.current, act.skill, act);
      } else g.endPlay();
      continue;
    }
    if (g.phase === 'idle') { g.nextSeat(); continue; }
    break;
  }
  return { over: g.over, winner: g.over ? g.winner : null, turns: g.turn };
}

const results = {};
IC.CHAR_LIST.forEach((target, ti) => {
  const opp = IC.CHAR_LIST.filter(c => c !== target).slice(0, 3);
  const line = [target, target, opp[0], opp[1], opp[2]];
  let wins = 0, plays = 0, turns = [];
  for (let i = 0; i < N; i++) {
    const r = runOne(500000 + ti * 20000 + i, line);
    if (!r.over) continue;
    plays++;
    turns.push(r.turns);
    if (r.winner && r.winner.seat === 0) wins++;
  }
  turns.sort((a, b) => a - b);
  const c = IC.CHARS[target];
  results[target] = {
    name: c.name, country: c.country,
    hp: c.hp, sup: c.supStart === undefined ? c.sup : c.supStart,
    skills: c.skills.map(s => s.name).join('/'),
    plays, wins,
    rate: plays ? wins / plays * 100 : 0,
    medianTurns: turns.length ? turns[Math.floor(turns.length / 2)] : 0
  };
});

const rows = Object.keys(results).map(k => Object.assign({ id: k }, results[k]))
  .sort((a, b) => b.rate - a.rate);

console.log('');
console.log(`角色平衡模拟 · 每人 ${N} 局 · 难度 ${DIFF} · 效死策略 ${XIAOSI}`);
console.log('4 人局理论均等胜率 25%\n');
console.log('角色      国  血/支   技能            胜率     中位回合');
console.log('-'.repeat(66));
rows.forEach(r => {
  const nameW = 10;
  const nm = (r.name + '　'.repeat(6)).slice(0, nameW);
  console.log(
    nm +
    r.country + '   ' +
    (r.hp + '/' + r.sup).padEnd(8) +
    r.skills.padEnd(17) +
    (r.rate.toFixed(1) + '%').padEnd(9) +
    r.medianTurns
  );
});
console.log('-'.repeat(66));
const rates = rows.map(r => r.rate);
const avg = rates.reduce((a, b) => a + b, 0) / rates.length;
const max = Math.max(...rates), min = Math.min(...rates);
console.log(`平均 ${avg.toFixed(1)}%  最高 ${max.toFixed(1)}%  最低 ${min.toFixed(1)}%  极差 ${(max - min).toFixed(1)} 点`);
console.log('');
