/* 规则单元测试：直接构造局面，逐条验证设计稿机制 */
const assert = require('node:assert');
const IC = require('../js/engine.js');
require('../js/ai.js');

let pass = 0;
function ok(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { console.log('  ✗ ' + name + '\n    ' + e.message); process.exitCode = 1; }
}
function game(cfg) {
  const g = new IC.Game(Object.assign({ seed: 7, aiCount: 3, fixedAI: [['yoon','abe'],['putin','yoon'],['abe','yoon']] }, cfg));
  g.setup();
  return g;
}
function hand(g, seat, types) {
  g.players[seat].hand = types.map((t, i) => ({ uid: 't' + seat + '_' + i + '_' + t, type: t }));
  return g.players[seat].hand;
}
// 让 seat 成为当前回合（不做流程动画）
function turnOf(g, seat) {
  g.current = seat;
  g.phase = 'play';
  g.players[seat].basicUsed = 0;
  g.players[seat].freeCardUsed = false;
  g.players[seat].jiaoyiUsed = false;
  g.players[seat].diaochaUsed = false;
}

console.log('【豹变】');
ok('第1张手牌不占次数，可再打1张基本牌', () => {
  const g = game({ humanChar: 'abe', humanSucc: 'biden' });
  const h = hand(g, 0, ['war', 'kill', 'opinion']);
  const uids = h.map(c => c.uid);
  assert.equal(g.canPlay(0, uids[0]).ok, true);
  g.playCard(0, uids[0], 1);
  assert.equal(g.players[0].power, 9);
  assert.equal(g.canPlay(0, uids[1]).ok, true, '第一张免费后应还能再打一张');
  g.playCard(0, uids[1], 1);
  assert.equal(g.canPlay(0, uids[2]).ok, false, '第三张应被限制');
});

console.log('【独霸 / 穷兵】');
ok('大帝支持度下限为2，不会下野', () => {
  const g = game({ humanChar: 'putin', humanSucc: 'abe' });
  hand(g, 0, ['opinion']);
  g.players[0].chars[0].sup = 2;
  g.changeSupport(g.players[0], -1, 'test');
  assert.equal(g.players[0].chars[0].sup, 2);
  assert.equal(g.players[0].alive, true);
  assert.equal(g.players[0].chars[0].status, 'active');
});
ok('穷兵：战争自身-2国力，目标-4', () => {
  const g = game({ humanChar: 'putin', humanSucc: 'abe' });
  const h = hand(g, 0, ['war']);
  const before = g.players[1].power;
  g.playCard(0, h[0].uid, 1);
  assert.equal(g.players[0].power, 8);
  assert.equal(g.players[1].power, before - 4);
});

console.log('【战争 / 刺杀 / 舆论】');
ok('战争：自身-1，目标-2', () => {
  const g = game({ humanChar: 'abe', humanSucc: 'biden' });
  const h = hand(g, 0, ['war']);
  const p1 = g.players[1].power;
  g.playCard(0, h[0].uid, 1);
  assert.equal(g.players[0].power, 9);
  assert.equal(g.players[1].power, p1 - 2);
});
ok('刺杀：目标血量-1，归零则继任上台', () => {
  const g = game({ humanChar: 'abe', humanSucc: 'biden' });
  g.players[1].chars[0].hp = 1;
  g.players[1].chars[1].status = 'bench';
  hand(g, 0, ['kill']);
  const uid = g.players[0].hand[0].uid;
  g.playCard(0, uid, 1);
  assert.equal(g.players[1].chars[0].status, 'dead');
  assert.equal(g.players[1].chars[1].status, 'active');
  assert.equal(g.players[1].chars[1].hp, IC.CHARS[g.players[1].chars[1].id].hp, '上台血量重置');
  assert.equal(g.players[1].alive, true);
});
ok('刺杀：两名角色均死亡则出局', () => {
  const g = game({ humanChar: 'abe', humanSucc: 'biden' });
  g.players[1].chars[0].hp = 1;
  g.players[1].chars[1].status = 'dead';
  g.players[1].chars[1].hp = 0;
  hand(g, 0, ['kill']);
  g.playCard(0, g.players[0].hand[0].uid, 1);
  assert.equal(g.players[1].alive, false);
  assert.equal(g.over, false, '场上仍有其他玩家');
  g.players[2].alive = false; g.players[3].alive = false; g.checkWin();
  assert.equal(g.over, true);
  assert.equal(g.winner.seat, 0);
});
ok('舆论：支持度-1', () => {
  const g = game({ humanChar: 'abe', humanSucc: 'biden' });
  hand(g, 0, ['opinion']);
  const sup = g.players[1].chars[0].sup;
  g.playCard(0, g.players[0].hand[0].uid, 1);
  assert.equal(g.players[1].chars[0].sup, sup - 1);
});
ok('舆论压至0：下野并立即继任，手牌继承', () => {
  const g = game({ humanChar: 'abe', humanSucc: 'biden' });
  g.players[1].chars[0].sup = 1;
  hand(g, 0, ['opinion']);
  hand(g, 1, ['oil', 'war', 'heal', 'kill', 'ally']);
  g.playCard(0, g.players[0].hand[0].uid, 1);
  assert.equal(g.players[1].chars[0].status, 'retired');
  assert.equal(g.players[1].chars[1].status, 'active');
  assert.equal(g.players[1].hand.length, 5, '继任者继承手牌');
});

ok('下野后继任者已死：政治钟摆回摆', () => {
  const g = game({ humanChar: 'abe', humanSucc: 'biden' });
  g.players[1].chars[0].sup = 1;
  g.players[1].chars[1].status = 'dead';
  hand(g, 0, ['opinion']);
  g.playCard(0, g.players[0].hand[0].uid, 1);
  assert.equal(g.players[1].alive, true);
  assert.equal(g.players[1].chars[0].status, 'active');
  assert.equal(g.players[1].chars[0].sup, IC.CHARS[g.players[1].chars[0].id].sup);
});

console.log('【谋算】');
ok('谋算：弃2张牌转移目标', () => {
  const g = game({ humanChar: 'biden', humanSucc: 'abe' });
  // 让 seat1 打战争给 seat0（biden）
  hand(g, 0, ['kill', 'war', 'heal']);
  hand(g, 1, ['war']);
  turnOf(g, 1);
  g.playCard(1, g.players[1].hand[0].uid, 0);
  assert.ok(g.pending && g.pending.kind === 'mousuan', '应触发谋算询问');
  const power2 = g.players[2].power;
  const r = { accept: true, discard: [g.players[0].hand[0].uid, g.players[0].hand[1].uid], newTarget: 2 };
  g.resolvePending(r);
  assert.equal(g.players[0].hand.length, 2, '弃置2张后剩1张，冷血再摸1张');
  assert.equal(g.players[2].power, power2 - 2, '伤害转移到 seat2');
});
ok('谋算：拒绝则不转移', () => {
  const g = game({ humanChar: 'biden', humanSucc: 'abe' });
  hand(g, 0, ['kill', 'war']);
  hand(g, 1, ['war']);
  turnOf(g, 1);
  g.playCard(1, g.players[1].hand[0].uid, 0);
  const power = g.players[0].power;
  g.resolvePending({ accept: false });
  assert.equal(g.players[0].power, power - 2);
});

console.log('【同盟】');
ok('同盟：国力同增共减，且到期解除', () => {
  const g = game({ humanChar: 'abe', humanSucc: 'biden' });
  hand(g, 0, ['ally']);
  g.playCard(0, g.players[0].hand[0].uid, 1);
  assert.equal(g.players[0].allyWith, 1);
  assert.equal(g.players[1].allyWith, 0);
  const a = g.players[0].power, b = g.players[1].power;
  g.changePower(g.players[0], -1, 'test');
  assert.equal(g.players[0].power, a - 1);
  assert.equal(g.players[1].power, b - 1);
  // 走完一轮，回到打出者的回合时解除
  g.players.forEach(p => { p.hand = []; });
  g.endPlay();
  let guard = 0;
  while (g.current !== 0 && guard++ < 8) g.endPlay();
  assert.equal(g.current, 0);
  assert.equal(g.players[0].allyWith, null);
});

ok('同盟：只在打出者的下个回合到期', () => {
  const g = game({ humanChar: 'abe', humanSucc: 'biden' });
  hand(g, 0, ['ally']);
  g.playCard(0, g.players[0].hand[0].uid, 1);
  assert.equal(g.players[0].allyWith, 1);
  g.players.forEach(p => { p.hand = []; });
  g.endPlay();
  assert.equal(g.current, 1);
  assert.equal(g.players[0].allyWith, 1, '被同盟者的回合开始时不应解除');
  g.endPlay();
  g.endPlay();
  g.endPlay();
  assert.equal(g.current, 0);
  assert.equal(g.players[0].allyWith, null, '打出者下个回合开始时解除');
  assert.equal(g.players[1].allyWith, null);
});

console.log('【核威慑 / 戒严】');
ok('核威慑：自身支持度-2，目标下回合无法出牌', () => {
  const g = game({ humanChar: 'abe', humanSucc: 'biden' });
  hand(g, 0, ['nuke']);
  const sup = g.players[0].chars[0].sup;
  g.playCard(0, g.players[0].hand[0].uid, 1);
  assert.equal(g.players[0].chars[0].sup, sup - 2);
  assert.equal(g.players[1].silenced, true);
  g.players[0].hand = [];
  const ev = g.endPlay();
  assert.equal(g.current, 1);
  assert.ok(g.pending && g.pending.kind === 'forced-end', '目标回合应被强制结束');
  assert.equal(g.players[1].silenced, false, '生效后解除');
});
ok('戒严：无法成为目标', () => {
  const g = game({ humanChar: 'yoon', humanSucc: 'abe' });
  const r = g.canUseSkill(0, 'jieyan');
  assert.equal(r.ok, true);
  g.useSkill(0, 'jieyan');
  assert.equal(g.players[0].martial, true);
  hand(g, 1, ['war']);
  turnOf(g, 1);
  assert.deepEqual(g.validTargets(1, g.players[1].hand[0].uid), [2, 3]);
});

console.log('【交谊 / 调查 / 引战】');
ok('交谊：交1张→摸2张+1国力', () => {
  const g = game({ humanChar: 'abe', humanSucc: 'biden' });
  const h = hand(g, 0, ['war', 'kill', 'heal']);
  const power = g.players[0].power;
  g.useSkill(0, 'jiaoyi', { card: h[0].uid, target: 1 });
  assert.equal(g.players[0].hand.length, 4);
  assert.equal(g.players[1].hand.length, 5);
  assert.equal(g.players[0].power, power + 1);
  assert.equal(g.canUseSkill(0, 'jiaoyi').ok, false);
});
ok('调查：亮出目标手牌', () => {
  const g = game({ humanChar: 'yoon', humanSucc: 'abe' });
  hand(g, 0, ['war', 'kill']);
  hand(g, 1, ['oil', 'nuke']);
  const ev = g.useSkill(0, 'diaocha', { target: 1 });
  const e = ev.find(x => x.t === 'skill' && x.skill === 'diaocha');
  assert.ok(e && ['oil', 'nuke'].includes(e.card));
  assert.equal(g.canUseSkill(0, 'diaocha').ok, false);
});
ok('引战：花1国力让A打B（开战方付军费1）', () => {
  const g = game({ humanChar: 'biden', humanSucc: 'abe' });
  const b0 = g.players[0].power, b2 = g.players[2].power, b1 = g.players[1].power;
  g.useSkill(0, 'yinzhan', { attacker: 1, victim: 2 });
  assert.equal(g.players[0].power, b0 - 1, '拜登自己花 1 点');
  assert.equal(g.players[1].power, b1 - 1, '开战方照常付战争军费 1 点');
  assert.equal(g.players[2].power, b2 - 2, '被打方国力 -2');
});
ok('引战：开战方是穷兵（大帝）时军费2、伤害4', () => {
  const g = game({ humanChar: 'biden', humanSucc: 'abe' });
  g.players[1].chars[0] = { id: 'putin', hp: 6, sup: 6, status: 'active', dmg: 0 };
  const p0 = g.players[0].power, p1 = g.players[1].power, p2 = g.players[2].power;
  g.useSkill(0, 'yinzhan', { attacker: 1, victim: 2 });
  assert.equal(g.players[0].power, p0 - 1);
  assert.equal(g.players[1].power, p1 - 2, '穷兵军费 2 点');
  assert.equal(g.players[2].power, p2 - 4, '穷兵战争伤害 4 点');
});
ok('引战：开战方军费不足则国力归零出局', () => {
  const g = game({ humanChar: 'biden', humanSucc: 'abe' });
  g.players[1].power = 1;
  g.useSkill(0, 'yinzhan', { attacker: 1, victim: 2 });
  assert.equal(g.players[1].power, 0);
  assert.equal(g.players[1].alive, false);
});

console.log('【暗杀 / 连破 / 改革 / 开放】');
ok('暗杀：刺杀不占基本牌次数，可连打三张', () => {
  const g = game({ humanChar: 'netanyahu', humanSucc: 'nhairen' });
  g.players[1].chars[0].hp = 4;
  const uids = hand(g, 0, ['kill', 'kill', 'kill', 'war']).map(c => c.uid);
  g.playCard(0, uids[0], 1);
  g.playCard(0, uids[1], 1);
  g.playCard(0, uids[2], 1);
  assert.equal(g.players[1].chars[0].hp, 1, '三张刺杀全部生效');
  assert.equal(g.canPlay(0, uids[3]).ok, true, '战争仍可用');
});
ok('暗杀：击杀角色时目标国力-1', () => {
  const g = game({ humanChar: 'netanyahu', humanSucc: 'nhairen' });
  g.players[1].chars[0].hp = 1;
  const h = hand(g, 0, ['kill']);
  const pw = g.players[1].power;
  g.playCard(0, h[0].uid, 1);
  assert.equal(g.players[1].chars[0].status, 'dead');
  assert.equal(g.players[1].power, pw - 1, '击杀附加国力-1');
});
ok('连破：连续三张刺杀后，战争额外-1国力', () => {
  const g = game({ humanChar: 'netanyahu', humanSucc: 'nhairen' });
  g.players[1].chars[0].hp = 4;
  const uids = hand(g, 0, ['kill', 'kill', 'kill', 'war']).map(c => c.uid);
  const pw = g.players[1].power;
  g.playCard(0, uids[0], 1);
  g.playCard(0, uids[1], 1);
  g.playCard(0, uids[2], 1);
  g.playCard(0, uids[3], 1);
  assert.equal(g.players[1].power, pw - 3, '战争 2 + 连破 1');
});
ok('改革：每执政限一次，+4国力', () => {
  const g = game({ humanChar: 'nhairen', humanSucc: 'abe' });
  const pw = g.players[0].power;
  assert.equal(g.canUseSkill(0, 'gaige').ok, true);
  g.useSkill(0, 'gaige');
  assert.equal(g.players[0].power, pw + 4);
  assert.equal(g.canUseSkill(0, 'gaige').ok, false);
});
ok('改革：再次执政后重置', () => {
  const g = game({ humanChar: 'nhairen', humanSucc: 'abe' });
  g.useSkill(0, 'gaige');
  assert.equal(g.players[0].gaigeUsed, true);
  g.promote(g.players[0], g.players[0].chars[1]);
  assert.equal(g.players[0].gaigeUsed, false, '上台重置限定技');
});
ok('开放：失去1支持度换1国力，每阶段一次', () => {
  const g = game({ humanChar: 'nhairen', humanSucc: 'abe' });
  const pw = g.players[0].power, sup = g.players[0].chars[0].sup;
  g.useSkill(0, 'kaifang');
  assert.equal(g.players[0].power, pw + 1);
  assert.equal(g.players[0].chars[0].sup, sup - 1);
  assert.equal(g.canUseSkill(0, 'kaifang').ok, false);
});

console.log('【弃牌 / 国力崩溃 / 牌堆】');
ok('弃牌阶段：超出支持度必须弃置', () => {
  const g = game({ humanChar: 'abe', humanSucc: 'biden' });
  hand(g, 0, ['war', 'kill', 'heal', 'oil', 'ally', 'opinion', 'nuke']);
  g.players[0].chars[0].sup = 3;
  const ev = g.endPlay();
  assert.equal(g.phase, 'discard');
  assert.ok(g.pending.excess === 4);
  g.commitDiscard(g.players[0].hand.slice(0, 4).map(c => c.uid));
  assert.equal(g.players[0].hand.length, 3);
});
ok('国力归零：立即出局', () => {
  const g = game({ humanChar: 'abe', humanSucc: 'biden' });
  g.players[2].power = 2;
  hand(g, 0, ['war']);
  g.playCard(0, g.players[0].hand[0].uid, 2);
  assert.equal(g.players[2].power, 0);
  assert.equal(g.players[2].alive, false);
});
ok('牌堆耗尽后洗回弃牌堆', () => {
  const g = game({ humanChar: 'abe', humanSucc: 'biden' });
  g.deck = [];
  g.discardPile = IC.shuffle(IC.buildDeck(), Math.random);
  const before = g.players[0].hand.length;
  g.draw(g.players[0], 3);
  assert.equal(g.players[0].hand.length, before + 3);
});

console.log(`\n通过 ${pass} 项`);
