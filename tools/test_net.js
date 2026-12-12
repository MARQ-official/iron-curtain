/* 联机协议冒烟测试：两个客户端建房/加入/准备/开局/出牌，校验服务器权威逻辑 */
const { connect } = require('./wsclient');

const PORT = Number(process.argv[2] || 8099);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function waitFor(c, pred, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout: ' + pred.toString().slice(0, 80))), timeout);
    const h = (m) => {
      if (pred(m)) { clearTimeout(t); c.handlers = c.handlers.filter((x) => x !== h); resolve(m); }
    };
    c.on(h);
  });
}

(async () => {
  const a = await connect(PORT);
  const b = await connect(PORT);
  a.msgs = []; b.msgs = [];
  a.on((m) => a.msgs.push(m));
  b.on((m) => b.msgs.push(m));
  console.log('[1] 已连接服务器');

  a.send({ t: 'create', name: '房主A' });
  const ja = await waitFor(a, (m) => m.t === 'joined');
  console.log('[2] 创建房间', ja.code, '座位', ja.seat);

  b.send({ t: 'join', name: '玩家B', code: ja.code });
  const jb = await waitFor(b, (m) => m.t === 'joined');
  console.log('[3] B 加入，座位', jb.seat);

  let st = await waitFor(a, (m) => m.t === 'state' && m.seats.filter((s) => !s.ai).length >= 2);
  console.log('[4] 大厅：', st.seats.map((s) => (s.ai ? 'AI' : s.name) + '#' + s.seat).join(' '));

  a.send({ t: 'pick', starter: 'abe', succ: 'putin' });
  b.send({ t: 'pick', starter: 'yoon', succ: 'biden' });
  await sleep(120);
  b.send({ t: 'ready', ready: true, name: '玩家B' });
  await sleep(200);
  a.send({ t: 'start' });

  const gA = await waitFor(a, (m) => m.t === 'game', 8000);
  const gB = await waitFor(b, (m) => m.t === 'game', 8000);
  console.log('[5] 开局：玩家', gA.players.map((p) => (p.ai ? 'AI' : p.name) + '/' + p.charName).join(', '));
  console.log('    A 手牌', gA.hand.length, ' B 手牌', gB.hand.length, ' 先手座位', gA.current);

  const mySeat = ja.seat;
  const mine = a.msgs.filter((m) => m.t === 'game').slice(-1)[0];
  if (mine.current === mySeat && mine.hand.length) {
    const card = mine.hand[0];
    const isSelf = card.type === 'heal' || card.type === 'oil';
    let target = mySeat;
    if (!isSelf) {
      const other = mine.players.find((p) => p.seat !== mySeat && p.alive && !p.martial);
      target = other ? other.seat : -1;
    }
    if (target >= 0) {
      a.send({ t: 'play', uid: card.uid, target });
      const after = await waitFor(a, (m) => m.t === 'game' && m.hand.length < mine.hand.length, 6000);
      console.log('[6] A 出牌', card.type, '→ 座位', target, '；手牌', after.hand.length, '弃牌堆', after.discard);
    }
  }
  a.send({ t: 'end' });
  await sleep(3500);

  const last = a.msgs.filter((m) => m.t === 'game').slice(-1)[0];
  console.log('[7] 推进到：回合', last.turn, '当前座位', last.current, '存活', last.players.filter((p) => p.alive).length);
  const leak = last.players.some((p) => p.seat !== mySeat && Array.isArray(p.hand));
  console.log('[8] 手牌泄露检查：', leak ? 'FAIL' : 'OK（只暴露数量）');

  // 关闭测试
  const ok = gA.players.length >= 3 && gB.hand.length > 0 && !leak && last.turn >= 1;
  console.log(ok ? '\nPASS' : '\nFAIL');
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
