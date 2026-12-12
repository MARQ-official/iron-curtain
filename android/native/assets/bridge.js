/* bridge.js —— 运行在隐藏的引擎 WebView 里，负责把规则引擎的状态推给原生界面 */
(function () {
  'use strict';
  var G = null;
  var started = false;

  function bridge() {
    try { return window.AndroidBridge; } catch (e) { return null; }
  }

  function push(kind, payload) {
    var b = bridge();
    if (!b) return;
    try { b.post(kind, payload); } catch (e) { }
  }

  function snapshot() {
    if (!G) return;
    var players = G.players.map(function (p) {
      var ch = G.activeChar(p);
      var base = IC.CHARS[ch.id];
      var bench = p.chars[(p.activeIdx + 1) % 2];
      return {
        seat: p.seat,
        name: p.name,
        human: !!p.human,
        alive: !!p.alive,
        power: p.power,
        hand: p.hand.length,
        charId: ch.id,
        charName: base.name,
        country: base.country,
        hp: ch.hp,
        maxHp: base.hp,
        sup: ch.sup,
        maxSup: base.sup,
        status: ch.status,
        bench: bench ? (bench.status === 'dead' ? 'dead' : bench.status === 'retired' ? 'retired' : 'bench') : 'none',
        martial: !!p.martial,
        silenced: !!p.silenced,
        ally: p.allyWith,
        skills: base.skills.map(function (s) { return { id: s.id, name: s.name, kind: s.kind, desc: s.desc }; })
      };
    });
    var mine = G.players[0] || { hand: [] };
    var card = function (c) {
      var m = IC.CARDS[c.type];
      return { uid: c.uid, type: c.type, name: m.name, cat: m.cat, desc: m.desc };
    };
    push('snapshot', JSON.stringify({
      turn: G.turn,
      round: G.round,
      current: G.current,
      phase: G.phase,
      over: G.over,
      winner: G.winner ? G.winner.seat : -1,
      pending: G.pending ? G.pending.kind : '',
      players: players,
      hand: mine.hand.map(card),
      log: G.logs.slice(-12).map(function (l) { return l.html.replace(/<[^>]+>/g, ''); })
    }));
  }

  function after(ms) {
    window.setTimeout(snapshot, ms || 120);
  }

  window.ICNative = {
    start: function (humanChar, humanSucc, difficulty) {
      G = new IC.Game({
        humanChar: humanChar,
        humanSucc: humanSucc,
        difficulty: difficulty || 'normal',
        seed: (Math.random() * 1e9) | 0,
        aiCount: 3
      });
      G.setup();
      started = true;
      snapshot();
      return 'started';
    },
    play: function (uid, target) {
      if (!G || G.over) return;
      G.playCard(0, uid, target);
      after(200);
      if (G.pending && G.pending.kind === 'mousuan' && G.pending.seat === 0) {
        push('toast', 'AI 无法替你决定【谋算】，已自动放弃');
        window.setTimeout(function () { G.resolvePending({ accept: false }); after(300); }, 500);
      }
    },
    skill: function (id, arg) {
      if (!G || G.over) return;
      G.useSkill(0, id, arg && arg !== '' ? JSON.parse(arg) : {});
      after(200);
    },
    endTurn: function () {
      if (!G || G.over) return;
      G.endPlay();
      after(200);
    },
    discard: function (uids) {
      if (!G || !G.pending || G.pending.kind !== 'discard') return;
      G.commitDiscard(uids ? JSON.parse(uids) : []);
      after(200);
    },
    mousuan: function (accept, newTarget) {
      if (!G || !G.pending || G.pending.kind !== 'mousuan') return;
      if (!accept) { G.resolvePending({ accept: false }); after(200); return; }
      var tgt = G.players[0];
      var sorted = tgt.hand.slice().sort(function (a, b) {
        return (G.handValue ? G.handValue(a.type) : 1) - (G.handValue ? G.handValue(b.type) : 1);
      });
      G.resolvePending({ accept: true, discard: sorted.slice(0, 2).map(function (c) { return c.uid; }), newTarget: newTarget });
      after(200);
    },
    tick: function () {
      if (!G) return;
      if (G.over) { snapshot(); return; }
      var p = G.players[G.current];
      if (!p || !p.alive) { G.nextSeat(); after(120); return; }
      if (G.pending) {
        if (G.pending.kind === 'discard') { G.commitDiscard(IC.AI.discard(G, G.current, G.pending.excess)); after(120); return; }
        if (G.pending.kind === 'mousuan') { G.resolvePending(IC.AI.mousuan(G, G.pending.seat, G.pending)); after(120); return; }
        if (G.pending.kind === 'forced-end') { G.pending = null; G.endPlay(); after(120); return; }
      }
      if (G.phase === 'play' && !p.human) {
        var act = IC.AI.decide(G, G.current);
        if (act.type === 'play') {
          if (!G.canPlay(G.current, act.uid).ok) G.endPlay();
          else G.playCard(G.current, act.uid, act.target);
        } else if (act.type === 'skill') {
          if (!G.canUseSkill(G.current, act.skill).ok) G.endPlay();
          else G.useSkill(G.current, act.skill, act);
        } else {
          G.endPlay();
        }
        after(260);
        return;
      }
      snapshot();
    }
  };

  try {
    if (bridge()) bridge().ready();
  } catch (e) { }
})();
