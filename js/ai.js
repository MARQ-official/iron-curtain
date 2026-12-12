/* =========================================================================
 * 铁幕博弈 · AI 决策
 * 依赖 engine.js 暴露的 IC.CARDS / IC.CHARS
 * ========================================================================= */
(function (root) {
  'use strict';
  const IC = root.IC;
  // qiongWar：给【穷兵】的战争额外扣分。穷兵每张战争花自己 2 点国力，
  // 在 4 人局里等于自削相对强度——实测扣分从 8 提到 30，大帝胜率 18.8% → 33.8%。
  const TUNE = { leaderWar: 2, leaderKill: 1, leaderOp: 0.5, qiongWar: 30, tempNormal: 3.2, tempHard: 1.4, tempEasy: 7,
    // magaPolicy: 'emergency' 只在国力濒危时发动 / 'always' 旧逻辑 / 'never' 不发动
    magaPolicy: 'emergency', magaRiskPower: 3 };
  IC.AI = IC.AI || {};
  IC.AI.TUNE = TUNE;

  function threats(game, seat) {
    const me = game.players[seat];
    return game.players.filter(p => p.alive && p.seat !== seat).map(p => {
      const ch = game.activeChar(p);
      const base = IC.CHARS[ch.id];
      let score = p.power * 1.9 - ch.hp * 1.4 + ch.sup * 0.4 + p.hand.length * 0.45;
      if (p.allyWith === seat) score -= 6;
      return { p, ch, base, score, power: p.power, hp: ch.hp, sup: ch.sup };
    }).sort((a, b) => b.score - a.score);
  }

  function bestBy(list, fn) {
    let best = null, bestV = -Infinity;
    list.forEach(x => { const v = fn(x); if (v > bestV) { bestV = v; best = x; } });
    return { best, value: bestV };
  }

  function cardOf(game, p, type) {
    return p.hand.find(c => c.type === type) || null;
  }

  // 估算“如果目标被消灭/下野”的收益
  function killBonus(game, t) {
    const p = t.p;
    const other = p.chars[(p.activeIdx + 1) % 2];
    if (other.status === 'dead') return 26;      // 击杀 = 直接出局
    if (other.status === 'retired') return 6;
    return 0;
  }

  function scoreBasic(game, seat, card, targetSeat) {
    const me = game.players[seat];
    const t = game.players[targetSeat];
    const tch = game.activeChar(t);
    const tbase = IC.CHARS[tch.id];
    const list = threats(game, seat);
    const leader = list[0];
    const isLeader = leader && leader.p.seat === targetSeat;
    let s = 0;
    switch (card.type) {
      case 'war': {
        const dmg = game.hasSkill(me, 'qiongbing') ? 4 : 2;
        const cost = game.hasSkill(me, 'qiongbing') ? 2 : 1;
        s = Math.min(dmg, t.power) * 3.2 + (isLeader ? TUNE.leaderWar : 0);
        if (t.power - dmg <= 0) s += 22 + killBonus(game, { p: t });
        if (me.power - cost <= 0) s -= 60;
        if (game.hasSkill(me, 'qiongbing')) s -= TUNE.qiongWar;
        if (game.hasSkill(me, 'lianpo') && (me.killStreak || 0) > 2) s += 9;
        if (me.power - cost === 1) s -= 6;
        break;
      }
      case 'kill': {
        s = 7 + (isLeader ? TUNE.leaderKill : 0);
        if (tch.hp <= 1) s += 14 + killBonus(game, { p: t });
        if (t.martial) s -= 99;
        break;
      }
      case 'opinion': {
        s = 4.5 + (isLeader ? TUNE.leaderOp : 0);
        if (tch.sup <= 1) s += 10;                       // 逼其下野
        if (t.hand.length > tch.sup - 1) s += 2.5;       // 压手牌上限
        if (tbase.skills.some(k => k.id === 'duba')) s -= 9; // 大帝免疫
        break;
      }
      case 'heal': {
        const ch = game.activeChar(me);
        const base = IC.CHARS[ch.id];
        if (ch.hp >= base.hp) return -99;
        s = 2.5 + (base.hp - ch.hp) * 2.2;
        if (ch.hp <= 1) s += 8;
        break;
      }
      case 'ally': {
        if (me.allyWith !== null && me.allyWith !== undefined) return -99;
        s = 1.2;
        if (cardOf(game, me, 'oil')) s += 5;
        if (leader) s += 1.5;
        break;
      }
    }
    return s;
  }

  // 软最大化抽样：分数越高越可能被选中，但不会把所有人集中打同一个目标
  function softPick(game, seats, scoreFn, temp) {
    const scored = seats.map(s => ({ s, v: scoreFn(s) })).filter(o => o.v > -50);
    if (!scored.length) return null;
    const max = Math.max.apply(null, scored.map(o => o.v));
    const T = Math.max(0.6, temp || 3);
    let sum = 0;
    const ws = scored.map(o => { const w = Math.exp((o.v - max) / T); sum += w; return w; });
    let r = game.rng() * sum;
    for (let i = 0; i < scored.length; i++) {
      r -= ws[i];
      if (r <= 0) return scored[i].s;
    }
    return scored[scored.length - 1].s;
  }

  function pickTarget(game, seat, card, difficulty) {
    const targets = game.validTargets(seat, card.uid);
    if (!targets.length) return null;
    const temp = difficulty === 'hard' ? TUNE.tempHard : difficulty === 'easy' ? TUNE.tempEasy : TUNE.tempNormal;
    const t = softPick(game, targets, s => scoreBasic(game, seat, card, s), temp);
    if (t === null) return null;
    if (card.type !== 'ally' && scoreBasic(game, seat, card, t) <= 0) return null;
    return t;
  }

  function decide(game, seat) {
    const me = game.players[seat];
    if (!me.alive || game.over) return { type: 'end' };
    const ch = game.activeChar(me);
    const base = IC.CHARS[ch.id];
    const others = game.players.filter(p => p.alive && p.seat !== seat);
    const list = threats(game, seat);
    const leader = list[0];
    const difficulty = game.cfg.difficulty || 'normal';
    const noisy = difficulty === 'easy';
    const smart = difficulty === 'hard';

    // ---- 0. 高级战略牌：石油永远值得打
    let oil = cardOf(game, me, 'oil');
    if (oil) return { type: 'play', uid: oil.uid, target: seat };

    // ---- 1. 限定 / 主动技能
    if (game.hasSkill(me, 'diaocha') && !me.diaochaUsed) {
      const cand = others.filter(o => o.hand.length);
      if (cand.length) {
        const t = cand.sort((a, b) => b.hand.length - a.hand.length)[0];
        return { type: 'skill', skill: 'diaocha', target: t.seat };
      }
    }
    if (game.hasSkill(me, 'jieyan') && !me.jieyanUsed) {
      const danger = ch.hp <= 2 || me.power <= 2 || (leader && leader.power >= 9);
      if (danger) return { type: 'skill', skill: 'jieyan' };
    }
    if (game.hasSkill(me, 'jiaoyi') && !me.jiaoyiUsed && me.hand.length >= 2 &&
      me.hand.length <= 5 && me.power <= 7) {
      const give = me.hand.filter(c => c.type !== 'oil' && c.type !== 'nuke')
        .sort((a, b) => game.handValue(a.type) - game.handValue(b.type))[0];
      if (give && others.length) {
        const friend = others.sort((a, b) => a.power - b.power)[0];
        return { type: 'skill', skill: 'jiaoyi', card: give.uid, target: friend.seat };
      }
    }

    // ---- 1.5 改革 / 开放：把国力换出来
    if (game.hasSkill(me, 'gaige') && !me.gaigeUsed && me.power <= 9) {
      return { type: 'skill', skill: 'gaige' };
    }
    if (game.hasSkill(me, 'kaifang') && !me.kaifangUsed && me.power <= 9 && ch.sup >= 4) {
      return { type: 'skill', skill: 'kaifang' };
    }
    // MAGA：支持度兑现国力 + 主动换将（继任者满状态上场，旧将保留、日后可被钟摆拉回）
    // 两条硬约束：
    //   1) 继任者已死时发动 = 下野后无人可继任 = 直接出局，绝对不能用；
    //   2) 过早发动会换掉自己的经济引擎，实测过频发动是负收益，故默认只在国力濒危时用。
    if (game.hasSkill(me, 'maga') && !me.magaUsed && ch.sup >= 3) {
      const other = me.chars[(me.activeIdx + 1) % 2];
      const successorAlive = other && other.status !== 'dead';
      const policy = TUNE.magaPolicy || 'emergency';
      if (successorAlive) {
        if (policy === 'always') {
          const dominant = me.power + ch.sup >= 13;
          const threatened = leader && leader.power >= me.power + 3;
          if (me.power <= 4 || dominant || (threatened && me.power <= 6)) {
            return { type: 'skill', skill: 'maga' };
          }
        } else if (policy === 'emergency' && me.power <= (TUNE.magaRiskPower || 3)) {
          return { type: 'skill', skill: 'maga' };
        }
      }
    }

    // ---- 2. 核威慑（在对手即将压死局势时）
    const nuke = cardOf(game, me, 'nuke');
    if (nuke && leader && ch.sup > 2 && game.canPlay(seat, nuke.uid).ok) {
      const emergency = leader.power >= 9 || (leader.power >= 6 && (me.power <= 3 || ch.hp <= 2));
      if (emergency) return { type: 'play', uid: nuke.uid, target: leader.p.seat };
    }

    // ---- 3. 基本牌
    let bestPlay = null, bestScore = -Infinity;
    me.hand.forEach(c => {
      const meta = IC.CARDS[c.type];
      if (meta.cat !== 'basic') return;
      if (!game.canPlay(seat, c.uid).ok) return;
      const t = pickTarget(game, seat, c, difficulty);
      if (t === null) return;
      let s = scoreBasic(game, seat, c, t);
      if (noisy) s += (game.rng() - 0.5) * 6;
      if (smart && leader && t === leader.p.seat) s += 4;
      if (s > bestScore) { bestScore = s; bestPlay = { uid: c.uid, target: t, type: c.type }; }
    });

    // 引战：不占手牌与基本牌次数，优先于普通出牌（前提：国力充足）
    if (game.hasSkill(me, 'yinzhan') && me.yinzhanCount < 1 && me.power >= 5 && list.length >= 2) {
      const victimSeat = softPick(game, list.map(x => x.p.seat), s => {
        const t = game.players[s];
        return t.power * 1.2 + game.activeChar(t).hp * 0.8 + (t.martial ? -99 : 0);
      }, difficulty === 'hard' ? 1.6 : 3.2);
      const victim = victimSeat !== null ? game.players[victimSeat] : null;
      const attacker = list.filter(x => x.p.seat !== victimSeat)[0];
      if (victim && attacker && !victim.martial && victim.seat !== attacker.p.seat) {
        return { type: 'skill', skill: 'yinzhan', attacker: attacker.p.seat, victim: victim.seat };
      }
    }

    if (bestPlay && bestScore > 0.5) {
      return { type: 'play', uid: bestPlay.uid, target: bestPlay.target };
    }
    if (nuke && leader && game.canPlay(seat, nuke.uid).ok) return { type: 'play', uid: nuke.uid, target: leader.p.seat };
    return { type: 'end' };
  }

  // 成为【谋算】目标时报不报
  function mousuan(game, seat, pend) {
    const me = game.players[seat];
    const cands = pend.candidates;
    if (!cands.length) return { accept: false };
    const ch = game.activeChar(me);
    const base = IC.CHARS[ch.id];
    let accept = false;
    if (pend.card === 'kill' && ch.hp <= 1) accept = true;
    if (pend.card === 'kill' && killBonus(game, { p: me }) >= 26) accept = true;
    if (pend.card === 'war' && me.power <= 3) accept = true;
    if (pend.card === 'opinion' && ch.sup <= 1) accept = true;
    if (pend.card === 'nuke') accept = true;
    if (pend.card === 'ally') accept = true;
    if (!accept) return { accept: false };
    // 弃置价值最低的两张
    const sorted = me.hand.slice().sort((a, b) => game.handValue(a.type) - game.handValue(b.type));
    const discard = sorted.slice(0, 2).map(c => c.uid);
    const newTarget = cands.slice().sort((a, b) => {
      const pa = game.players[a], pb = game.players[b];
      return pb.power - pa.power;
    })[0];
    return { accept: true, discard, newTarget };
  }

  function discard(game, seat, n) {
    const me = game.players[seat];
    const sorted = me.hand.slice().sort((a, b) => {
      const va = game.handValue(a.type), vb = game.handValue(b.type);
      return va - vb;
    });
    return sorted.slice(0, n).map(c => c.uid);
  }

  root.IC.AI = Object.assign(root.IC.AI || {}, { decide, mousuan, discard, threats, TUNE });
})(typeof window !== 'undefined' ? window : globalThis);
