/* 组合维度：首发 × 继任 的胜率矩阵
 * 用于展示角色生态位（哪个组合强、哪个角色适合什么位置）
 * 用法：node tools/pair_matrix.js [每组局数]
 */
const IC = require('../js/engine.js');
require('../js/ai.js');

const N = Number(process.argv[2] || 20);

function runOne(seed, starter, succ) {
  const g = new IC.Game({ humanChar: starter, humanSucc: succ, difficulty: 'normal', seed, aiCount: 3 });
  g.setup();
  let guard = 0;
  while (!g.over && guard++ < 9000) {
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
  return { over: g.over, winner: g.over ? g.winner : null };
}

const list = IC.CHAR_LIST;
const names = {};
list.forEach(id => { names[id] = IC.CHARS[id].name; });

const matrix = {};
let seedBase = 9100000;
list.forEach((starter, si) => {
  matrix[starter] = {};
  list.forEach((succ, ci) => {
    if (starter === succ) return;
    let wins = 0, plays = 0;
    for (let i = 0; i < N; i++) {
      const r = runOne(seedBase + si * 100000 + ci * 1000 + i, starter, succ);
      if (!r.over) continue;
      plays++;
      if (r.winner && r.winner.seat === 0) wins++;
    }
    matrix[starter][succ] = plays ? wins / plays * 100 : 0;
  });
});

// 输出矩阵
const head = '首发\\继任'.padEnd(12) + list.map(id => (names[id] + '　　').slice(0, 6)).join('');
console.log('');
console.log('组合胜率矩阵（%）· 每组 ' + N + ' 局 · 行=首发，列=继任');
console.log('-'.repeat(12 + list.length * 6));
console.log(head);
list.forEach(starter => {
  const row = list.map(succ => {
    if (starter === succ) return '  -   ';
    return (matrix[starter][succ].toFixed(0) + '%').padEnd(6);
  }).join('');
  console.log((names[starter] + '　　').slice(0, 6).padEnd(12) + row);
});
console.log('-'.repeat(12 + list.length * 6));

// 汇总：作为首发 / 作为继任 的平均表现
console.log('');
console.log('角色汇总（平均胜率）');
console.log('角色'.padEnd(10) + '作为首发'.padEnd(10) + '作为继任'.padEnd(10) + '最佳搭档');
console.log('-'.repeat(52));
const summary = list.map(id => {
  const asStarter = list.filter(s => s !== id).map(s => matrix[id][s]);
  const asSucc = list.filter(s => s !== id).map(s => matrix[s][id]);
  const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
  const best = list.filter(s => s !== id)
    .map(s => ({ s, v: matrix[id][s] }))
    .sort((a, b) => b.v - a.v)[0];
  return { id, starter: avg(asStarter), succ: avg(asSucc), best };
}).sort((a, b) => b.starter - a.starter);
summary.forEach(r => {
  console.log(
    (names[r.id] + '　　').slice(0, 6).padEnd(10) +
    (r.starter.toFixed(1) + '%').padEnd(10) +
    (r.succ.toFixed(1) + '%').padEnd(10) +
    names[r.best.s] + '（' + r.best.v.toFixed(0) + '%）'
  );
});
console.log('-'.repeat(52));
console.log('');
