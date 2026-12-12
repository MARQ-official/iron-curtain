/* 手牌经济 & 被针对度 统计
 * 1) 每角色：回合开始时平均手牌、每回合平均出牌数
 * 2) 每角色：被打出的牌指向的次数（被集火程度）
 */
const IC = require('../js/engine.js');
require('../js/ai.js');

const N = Number(process.argv[2] || 40);

function runOne(seed, starter) {
  const g = new IC.Game({ humanChar: starter, humanSucc: starter, difficulty: 'normal', seed, aiCount: 3 });
  g.setup();

  const stat = {
    opp: g.players.map(p => g.activeChar(p).id),
    handAtTurn: g.players.map(() => []),
    plays: g.players.map(() => 0),
    targeted: g.players.map(() => 0),
    turns: g.players.map(() => 0)
  };

  // 记录指向
  const origResolve = g.resolveCard.bind(g);
  g.resolveCard = function (cs, type, ts, extra) {
    if (ts !== undefined && ts !== null && g.players[ts]) stat.targeted[ts]++;
    return origResolve(cs, type, ts, extra);
  };
  // 记录出牌
  const origPlay = g.playCard.bind(g);
  g.playCard = function (seat, uid, target) {
    stat.plays[seat]++;
    return origPlay(seat, uid, target);
  };
  // 记录回合开始手牌
  const origBegin = g.beginTurn.bind(g);
  g.beginTurn = function () {
    const cur = g.current;
    if (g.players[cur]) {
      stat.handAtTurn[cur].push(g.players[cur].hand.length);
      stat.turns[cur]++;
    }
    return origBegin();
  };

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
  return { over: g.over, stat, winner: g.over ? g.winner : null };
}

// 汇总：按「角色」聚合（不论坐哪个座位）
const agg = {};
IC.CHAR_LIST.forEach(id => {
  agg[id] = { hand: [], plays: [], targeted: [], turns: 0, games: 0 };
});

let done = 0;
for (let i = 0; i < N; i++) {
  const starter = IC.CHAR_LIST[i % IC.CHAR_LIST.length];
  const r = runOne(7000000 + i, starter);
  if (!r.over) continue;
  done++;
  r.stat.opp.forEach((id, seat) => {
    if (!agg[id]) return;
    agg[id].turns += r.stat.turns[seat];
    r.stat.plays[seat] && agg[id].plays.push(r.stat.plays[seat] / Math.max(1, r.stat.turns[seat]));
    r.stat.targeted[seat] && agg[id].targeted.push(r.stat.targeted[seat] / Math.max(1, r.stat.turns[seat]));
    r.stat.handAtTurn[seat].forEach(h => agg[id].hand.push(h));
    agg[id].games++;
  });
}

const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
console.log('');
console.log('手牌经济 / 被针对度 · 共 ' + done + ' 局');
console.log('-'.repeat(60));
console.log('角色'.padEnd(12) + '平均手牌'.padEnd(12) + '每回合出牌'.padEnd(12) + '每回合被指向');
console.log('-'.repeat(60));
const rows = IC.CHAR_LIST.map(id => ({
  id,
  name: IC.CHARS[id].name,
  hand: avg(agg[id].hand),
  plays: avg(agg[id].plays),
  tgt: avg(agg[id].targeted),
  sup: IC.CHARS[id].sup,
  hp: IC.CHARS[id].hp
})).sort((a, b) => b.hand - a.hand);
rows.forEach(r => {
  console.log(
    (r.name + '　　').slice(0, 6).padEnd(12) +
    r.hand.toFixed(2).padEnd(12) +
    r.plays.toFixed(2).padEnd(12) +
    r.tgt.toFixed(2)
  );
});
console.log('-'.repeat(60));
console.log('（手牌上限 = 支持度；金正恩支持度 8，故上限最高）');
console.log('');
