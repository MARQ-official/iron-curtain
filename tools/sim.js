/* ????????????????????????????????????????*/
const IC = require('../js/engine.js');
require('../js/ai.js');

function runOne(seed, opts = {}) {
  const g = new IC.Game(Object.assign({ seed, aiCount: 3, difficulty: opts.difficulty || 'normal' }, opts));
  g.setup();
  let guard = 0;
  const errors = [];
  while (!g.over && guard++ < 4000) {
    if (g.pending) {
      if (g.pending.kind === 'mousuan') {
        const d = IC.AI.mousuan(g, g.pending.seat, g.pending);
        g.resolvePending(d);
        continue;
      }
      if (g.pending.kind === 'discard') {
        const uids = IC.AI.discard(g, g.current, g.pending.excess);
        g.commitDiscard(uids);
        continue;
      }
      if (g.pending.kind === 'forced-end') {
        g.pending = null;
        g.endPlay();
        continue;
      }
      errors.push('unknown pending ' + JSON.stringify(g.pending));
      g.pending = null;
      continue;
    }
    if (g.over) break;
    if (g.phase === 'play') {
      const acts = [];
      const act = IC.AI.decide(g, g.current);
      if (act.type === 'play') {
        const chk = g.canPlay(g.current, act.uid);
        if (!chk.ok) { errors.push('illegal play ' + chk.why + ' ' + act.uid); g.endPlay(); continue; }
        g.playCard(g.current, act.uid, act.target);
      } else if (act.type === 'skill') {
        const chk = g.canUseSkill(g.current, act.skill);
        if (!chk.ok) { errors.push('illegal skill ' + chk.why + ' ' + act.skill); g.endPlay(); continue; }
        g.useSkill(g.current, act.skill, act);
      } else {
        g.endPlay();
      }
      continue;
    }
    errors.push('stuck phase ' + g.phase);
    break;
  }
  const players = g.players.map(p => ({
    name: p.name, alive: p.alive, power: p.power, char: IC.CHARS[g.activeChar(p).id].name,
    reason: p.eliminated, chars: p.chars.map(c => c.id + ':' + c.status).join(',')
  }));
  return { over: g.over, turns: g.turn, winner: g.winner ? g.winner.name : null, winnerSeat: g.winner ? g.winner.seat : null, players, errors, logs: g.logs.length, guard };
}

const N = Number(process.argv[2] || 200);
const diff = process.argv[3] || 'normal';
const HUMAN = process.argv[4] || 'abe';
let wins = [0, 0, 0, 0], totalTurns = 0, stuck = 0, errs = [], reasons = {};
let maxTurns = 0, minTurns = 999;
for (let i = 0; i < N; i++) {
  const r = runOne(1000 + i * 37, { difficulty: diff, humanChar: HUMAN });
  totalTurns += r.turns;
  maxTurns = Math.max(maxTurns, r.turns);
  minTurns = Math.min(minTurns, r.turns);
  if (!r.over) stuck++;
  if (r.winnerSeat !== null) wins[r.winnerSeat]++;
  r.players.forEach(p => { if (!p.alive) reasons[p.reason] = (reasons[p.reason] || 0) + 1; });
  errs = errs.concat(r.errors);
}
console.log(JSON.stringify({
  games: N, diff, avgTurns: +(totalTurns / N).toFixed(2), minTurns, maxTurns,
  unfinished: stuck, winBySeat: wins, elimReasons: reasons,
  errorCount: errs.length, sampleErrors: [...new Set(errs)].slice(0, 8)
}, null, 2));

