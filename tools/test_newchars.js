/* 新角色技能机制验证 */
const IC = require('../js/engine.js');
require('../js/ai.js');

function mk(charId, succId, seed) {
  const g = new IC.Game({ humanChar: charId, humanSucc: succId, difficulty: 'normal', seed: seed || 1, aiCount: 3 });
  g.setup();
  return g;
}
function force(g, seat, charId, sup, hp) {
  const base = IC.CHARS[charId];
  const p = g.players[seat];
  p.chars = [
    { id: charId, hp: hp === undefined ? base.hp : hp, sup: sup === undefined ? base.sup : sup, status: 'active', dmg: 0 },
    { id: 'abe', hp: 4, sup: 6, status: 'bench', dmg: 0 }
  ];
  p.activeIdx = 0;
  return p;
}

const out = {};

// ---- 特朗普：关税（战略牌被打出时摸牌） ----
{
  const g = mk('abe', 'biden', 11);
  const t = force(g, 1, 'trump', 5, 5);
  const me = g.players[0];
  const handBefore = t.hand.length;
  g.current = 0; g.phase = 'play'; me.basicUsed = 0;
  me.hand = [{ uid: 'oil1', type: 'oil' }];
  g.playCard(0, 'oil1', 0);   // 我打出石油（战略牌）
  out.guanshui = { before: handBefore, after: t.hand.length, drew: t.hand.length === handBefore + 1 };
}

// ---- 特朗普：投资（打出战略牌 → 下回合基本牌额度 +1） ----
{
  const g = mk('abe', 'biden', 12);
  const t = force(g, 1, 'trump', 5, 5);
  g.current = 1; g.phase = 'play'; t.basicUsed = 0;
  t.hand = [{ uid: 'o1', type: 'oil' }];
  g.playCard(1, 'o1', 1);
  const bonus = t.bonusPlays;
  g.current = 1;
  g.beginTurn();
  out.touzi = { bonusAfterPlay: bonus, basicUsedNextTurn: g.players[1].basicUsed, applied: bonus === 1 };
}

// ---- 特朗普：MAGA（国力 += 支持度，然后下野） ----
{
  const g = mk('abe', 'biden', 13);
  const t = force(g, 1, 'trump', 5, 5);
  t.power = 6;
  const powerBefore = t.power;
  const supBefore = g.activeChar(t).sup;
  const charBefore = g.activeChar(t).id;
  g.current = 1; g.phase = 'play';
  g.useSkill(1, 'maga');
  out.maga = {
    powerBefore, supBefore,
    powerAfter: t.power,
    gained: t.power - powerBefore,
    charBefore,
    charAfter: g.activeChar(t).id,
    retired: g.players[1].chars.some(c => c.id === 'trump' && c.status === 'retired'),
    ok: (t.power - powerBefore) === supBefore && g.activeChar(t).id !== 'trump'
  };
}

// ---- 金正恩：万岁（回合开始 >4 → 国力 +1）+ 恩情（回合结束 +1 支持度 & >4 国力 +1） ----
{
  const g = mk('abe', 'biden', 14);
  const k = force(g, 1, 'kim', 8, 4);
  k.power = 5;
  g.current = 1;
  const p0 = k.power;
  g.beginTurn();                       // 万岁
  const p1 = k.power;
  const s0 = g.activeChar(k).sup;
  g.endPlay();
  out.kim = {
    wansui: { before: p0, after: p1, gained: p1 - p0 },
    enqing: { supBefore: s0, supAfter: g.activeChar(k).sup, powerAfter: k.power }
  };
}

// ---- 金正恩：效死（每次执政限一次，耗 2 支持度免刺杀） ----
{
  const g = mk('abe', 'biden', 15);
  const k = force(g, 1, 'kim', 8, 4);
  const me = g.players[0];
  const hp0 = g.activeChar(k).hp, sup0 = g.activeChar(k).sup;
  g.current = 0; g.phase = 'play'; me.basicUsed = 0;
  me.hand = [{ uid: 'k1', type: 'kill' }, { uid: 'k2', type: 'kill' }];
  g.playCard(0, 'k1', 1);              // 第一次刺杀 → 效死挡住
  const after1 = { hp: g.activeChar(k).hp, sup: g.activeChar(k).sup };
  g.current = 0; g.phase = 'play'; me.basicUsed = 0;
  g.playCard(0, 'k2', 1);              // 第二次刺杀 → 效死已用，正常掉血
  const after2 = { hp: g.activeChar(k).hp, sup: g.activeChar(k).sup };
  out.xiaosi = {
    start: { hp: hp0, sup: sup0 },
    afterFirstKill: after1,
    afterSecondKill: after2,
    firstBlocked: after1.hp === hp0 && after1.sup === sup0 - 2,
    secondBites: after2.hp === hp0 - 1
  };
}

console.log(JSON.stringify(out, null, 2));
