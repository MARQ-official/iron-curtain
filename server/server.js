/* =========================================================================
 * 铁幕博弈 · 联机服务器（零依赖，Node 14+）
 *
 *  - 静态托管：index.html / css / js / assets
 *  - WebSocket：wss://<host>/ws （路径 /ws）
 *  - 房间号：4 位数字，支持 2–5 人
 *  - 权威逻辑：复用 js/engine.js + js/ai.js，服务端算牌、客户端只渲染
 *  - 座位人数不足时用 AI 补齐（房主设置 AI 数量），开始后不再补人
 *
 *  启动：node server/server.js [端口]
 *  默认端口 8080，可用环境变量 PORT 覆盖
 * ========================================================================= */
'use strict';


const os = require('os');
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
// Windows 控制台默认是 GBK，中文日志会乱码；启动时切到 UTF-8
if (process.platform === 'win32') {
  try { require('child_process').execSync('chcp 65001', { stdio: 'ignore' }); } catch (e) { }
}

const PORT = Number(process.argv[2] || process.env.PORT || 8080);

// ---------------------------------------------------------------- 引擎
global.window = global;
require(path.join(ROOT, 'js', 'engine.js'));
require(path.join(ROOT, 'js', 'ai.js'));
const IC = global.IC;

// ---------------------------------------------------------------- 静态文件
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon'
};

function serveStatic(req, res) {
  let urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  if (urlPath === '/' || urlPath === '') urlPath = '/index.html';
  // 只允许访问白名单目录，防止目录穿越
  const allowed = ['/index.html', '/mobile.html', '/game.html', '/game-online.html', '/mobile-single.html', '/package.json'];
  const prefixes = ['/css/', '/js/', '/assets/', '/screenshots/'];
  const ok = allowed.indexOf(urlPath) >= 0 || prefixes.some((p) => urlPath.indexOf(p) === 0);
  if (!ok) { res.writeHead(404); res.end('not found'); return; }
  const file = path.join(ROOT, urlPath.replace(/\//g, path.sep));
  if (file.indexOf(ROOT) !== 0) { res.writeHead(403); res.end('forbidden'); return; }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    res.end(buf);
  });
}

// ---------------------------------------------------------------- WebSocket 最小实现
function wsAccept(key) {
  return crypto.createHash('sha1')
    .update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
    .digest('base64');
}

function encodeFrame(text) {
  const payload = Buffer.from(text, 'utf8');
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[1] = 127;
    header.writeUInt32BE(0, 2);
    header.writeUInt32BE(len, 6);
  }
  header[0] = 0x81; // FIN + text
  return Buffer.concat([header, payload]);
}

function decodeFrames(state, chunk, onMessage) {
  state.buf = Buffer.concat([state.buf, chunk]);
  while (state.buf.length >= 2) {
    const b0 = state.buf[0], b1 = state.buf[1];
    const opcode = b0 & 0x0f;
    const masked = (b1 & 0x80) !== 0;
    let len = b1 & 0x7f;
    let offset = 2;
    if (len === 126) {
      if (state.buf.length < 4) return;
      len = state.buf.readUInt16BE(2);
      offset = 4;
    } else if (len === 127) {
      if (state.buf.length < 10) return;
      len = Number(state.buf.readBigUInt64BE(2));
      offset = 10;
    }
    const maskBytes = masked ? 4 : 0;
    if (state.buf.length < offset + maskBytes + len) return;
    const mask = masked ? state.buf.slice(offset, offset + 4) : null;
    const data = state.buf.slice(offset + maskBytes, offset + maskBytes + len);
    if (mask) for (let i = 0; i < data.length; i++) data[i] ^= mask[i % 4];
    state.buf = state.buf.slice(offset + maskBytes + len);
    if (opcode === 0x8) { state.emit('close'); return; }
    if (opcode === 0x1) onMessage(data.toString('utf8'));
    if (opcode === 0x9) { /* ping：直接忽略，浏览器会自动重连 */ }
  }
}

// ---------------------------------------------------------------- 房间
const rooms = new Map();   // code -> room
const clients = new Set();

let nextClientId = 1;

function makeCode() {
  for (let i = 0; i < 200; i++) {
    const code = String(1000 + Math.floor(Math.random() * 9000));
    if (!rooms.has(code)) return code;
  }
  return String(Date.now()).slice(-4);
}

function clientBySeat(room, seat) {
  for (const c of room.clients) if (c.seat === seat) return c;
  return null;
}

function send(c, obj) {
  if (!c || !c.socket || c.socket.destroyed) return;
  try { c.socket.write(encodeFrame(JSON.stringify(obj))); } catch (e) { }
}

// 本机的非回环 IPv4 地址（局域网 IP），用于告诉客户端「邀请链接里该写什么」
function lanAddresses() {
  const nets = os.networkInterfaces();
  const out = [];
  Object.keys(nets).forEach((k) => {
    (nets[k] || []).forEach((n) => {
      if (n.family === 'IPv4' && !n.internal) out.push(n.address);
    });
  });
  return out;
}

function roomState(room) {
  const lan = lanAddresses();
  return {
    t: 'state',
    code: room.code,
    hostId: room.hostId,
    started: room.started,
    aiCount: room.aiCount,
    // 邀请链接里该用的地址：优先公网地址（如果部署在公网服务器上），
    // 否则用局域网 IP，避免邀请里出现 127.0.0.1 让别人连自己的电脑
    publicAddr: process.env.IC_PUBLIC_ADDR || (lan.length ? lan[0] + ':' + PORT : ''),
    seats: room.seats.map((s) => ({
      seat: s.seat,
      name: s.name,
      ai: s.ai,
      ready: s.ready,
      connected: s.seat === 0 ? true : !!clientBySeat(room, s.seat)
    })),
    log: room.started && room.game ? room.game.logs.slice(-40).map((l) => l.html) : []
  };
}

function broadcast(room, obj) {
  room.clients.forEach((c) => send(c, obj));
}

function pushRoom(room) {
  broadcast(room, roomState(room));
}

// ---------------------------------------------------------------- 公共玩家视图（隐藏手牌内容）
function publicView(game, seat) {
  const me = game.players[seat];
  return {
    t: 'game',
    turn: game.turn,
    round: game.round,
    current: game.current,
    phase: game.phase,
    over: game.over,
    winner: game.winner ? game.winner.seat : -1,
    pending: game.pending ? { kind: game.pending.kind, seat: game.pending.seat, candidates: game.pending.candidates || [] } : null,
    deck: game.deck.length,
    discard: game.discardPile.length,
    topDiscard: game.discardPile.length ? game.discardPile[game.discardPile.length - 1].type : null,
    players: game.players.map((p) => {
      const ch = game.activeChar(p);
      const base = IC.CHARS[ch.id];
      const bench = p.chars[(p.activeIdx + 1) % 2];
      return {
        seat: p.seat,
        name: p.name,
        ai: !!p.ai,
        human: p.seat === seat,
        alive: p.alive,
        power: p.power,
        handCount: p.hand.length,
        charId: ch.id,
        charName: base.name,
        country: base.country,
        hp: ch.hp,
        maxHp: base.hp,
        sup: ch.sup,
        maxSup: base.sup,
        status: ch.status,
        benchStatus: bench ? bench.status : 'none',
        martial: !!p.martial,
        silenced: !!p.silenced,
        ally: p.allyWith === null || p.allyWith === undefined ? null : p.allyWith,
        basicUsed: p.basicUsed,
        freeUsed: p.freeCardUsed,
        jiaoyiUsed: p.jiaoyiUsed,
        diaochaUsed: p.diaochaUsed,
        gaigeUsed: p.gaigeUsed,
        kaifangUsed: p.kaifangUsed,
        jieyanUsed: p.jieyanUsed,
        skills: base.skills
      };
    }),
    hand: me ? me.hand.map((c) => ({ uid: c.uid, type: c.type })) : [],
    log: game.logs.slice(-12).map((l) => l.html)
  };
}

function pushGame(room) {
  if (!room.started || !room.game) return;
  const view = {};
  room.clients.forEach((c) => { if (!view[c.seat]) view[c.seat] = publicView(room.game, c.seat); });
  room.clients.forEach((c) => {
    try { send(c, view[c.seat]); } catch (e) { console.log('pushGame err', e.message); }
  });
}

// ---------------------------------------------------------------- 开局
function startRoom(room) {
  if (room.started) return;
  const humans = room.seats.filter((s) => !s.ai);
  const total = room.seats.length;
  const cfg = {
    humanChar: room.seats[0].char,
    humanSucc: room.seats[0].succ,
    aiCount: 0,
    startPower: 10,
    difficulty: 'normal',
    seed: (Math.random() * 1e9) | 0,
    humanName: room.seats[0].name,
    fixedAI: []
  };

  // 用游戏对象先生成玩家，再手工补齐真人座位的角色
  const game = new IC.Game(cfg);
  game.aiCount = 0;
  game.players = [];
  room.seats.forEach((s, i) => {
    const p = game.makePlayer(i, s.name, s.char, s.succ, false);
    p.ai = !!s.ai;
    game.players.push(p);
  });
  game.deck = IC.shuffle(IC.buildDeck(), Math.random);
  game.players.forEach((p) => { game.draw(p, 4, true); });
  game.current = 0;
  game.turn = 1;
  game.round = 1;
  game.phase = 'play';
  game.pushLog('system', '铁幕落下。' + game.players.length + ' 方入局，只有一人能走出这间地下室。');
  game.players.forEach((p) => {
    game.pushLog('muted', `${game.tag(p)} 首发 ${game.charName(p)}，继任者已暗置。`);
  });
  game.emit('setup', {});
  game.take();
  game.beginTurn();
  game.take();

  // 记录每个座位的客户端 key，后续按 key 找座位最稳
  room.game = game;
  game.__seatKeys = room.seats.map((s) => s.key || null);
  room.started = true;
  // 每个客户端按 key 找到自己的座位号
  room.clients.forEach((c) => {
    const sk = room.seats.find((s) => s.key === c.id);
    if (sk) c.seat = sk.seat;
  });
  pushRoom(room);
  pushGame(room);
  scheduleTick(room, 900);
}

// ---------------------------------------------------------------- 回合推进
function scheduleTick(room, delay) {
  if (room.tickTimer) clearTimeout(room.tickTimer);
  room.tickTimer = setTimeout(() => tickRoom(room), delay === undefined ? 300 : delay);
}

function tickRoom(room) {
  const g = room.game;
  if (!g || g.over) { pushGame(room); return; }
  const cur = g.players[g.current];
  const human = cur && !cur.ai && cur.alive;

  if (g.pending) {
    // 弃牌阶段：AI 自动弃，真人等待客户端提交
    if (g.pending.kind === 'discard') {
      if (cur.ai) {
        g.commitDiscard(IC.AI.discard(g, g.current, g.pending.excess));
        pushGame(room);
        scheduleTick(room, 600);
        return;
      }
      pushGame(room);
      return; // 等真人操作
    }
    if (g.pending.kind === 'mousuan') {
      const target = g.players[g.pending.seat];
      if (target.ai) {
        g.resolvePending(IC.AI.mousuan(g, g.pending.seat, g.pending));
        pushGame(room);
        scheduleTick(room, 700);
        return;
      }
      pushGame(room);
      return; // 等真人响应
    }
    if (g.pending.kind === 'forced-end') {
      g.pending = null;
      g.endPlay();
      pushGame(room);
      scheduleTick(room, 700);
      return;
    }
  }

  if (g.phase === 'play') {
    if (!cur || !cur.alive) {
      g.nextSeat();
      pushGame(room);
      scheduleTick(room, 400);
      return;
    }
    if (cur.ai) {
      const act = IC.AI.decide(g, g.current);
      if (act.type === 'play' && g.canPlay(g.current, act.uid).ok) {
        g.playCard(g.current, act.uid, act.target);
      } else if (act.type === 'skill' && g.canUseSkill(g.current, act.skill).ok) {
        g.useSkill(g.current, act.skill, act);
      } else {
        g.endPlay();
      }
      pushGame(room);
      scheduleTick(room, 780 + Math.random() * 300);
      return;
    }
    pushGame(room);
    return; // 等真人
  }
  scheduleTick(room, 400);
}

// ---------------------------------------------------------------- 客户端消息
function handleMessage(client, msg) {
  const room = client.room;
  if (!room) return;

  switch (msg.t) {
    case 'ready': {
      client.name = String(msg.name || client.name || '玩家').slice(0, 12);
      client.ready = !!msg.ready;
      const mine = room.seats.find((s) => s.key === client.id);
      if (mine) { mine.ready = client.ready; mine.name = client.name; }
      pushRoom(room);
      break;
    }
    case 'chat': {
      const text = String(msg.text || '').slice(0, 80);
      if (text) broadcast(room, { t: 'chat', name: client.name || '玩家', text });
      break;
    }
    case 'hostcfg': {
      if (client.id !== room.hostId || room.started) return;
      const n = Math.max(1, Math.min(4, Number(msg.aiCount) || 1));      room.aiCount = n;
      rebuildSeats(room);
      pushRoom(room);
      break;
    }
    case 'start': {
      if (client.id !== room.hostId || room.started) return;
      const humans = room.seats.filter((s) => !s.ai);
      if (humans.some((s) => !s.ready && s.seat !== 0)) {
        send(client, { t: 'error', msg: '还有玩家没有准备' });
        return;
      }
      const hostSeat = room.seats.find((s) => s.key === client.id) || room.seats[0];
      if (!hostSeat.char || !hostSeat.succ) {
        send(client, { t: 'error', msg: '请先为房主选择首发与继任者' });
        return;
      }
      const bad = humans.find((s) => !s.char || !s.succ);
      if (bad) { send(client, { t: 'error', msg: '有玩家还没有选择角色' }); return; }
      try {
        startRoom(room);
      } catch (e) {
        console.log('startRoom ERROR', e && e.stack);
        send(client, { t: 'error', msg: '开局失败: ' + (e && e.message) });
      }
      break;
    }
    case 'play':
    case 'skill':
    case 'end':
    case 'discard':
    case 'mousuan': {
      const g = room.game;
      console.log('CMD', msg.t, 'from', client.id, 'seat', client.seat, 'current', g && g.current, 'mode', g && g.phase, JSON.stringify(msg).slice(0, 80));
      if (!g || g.over) return;
      const p = g.players[client.seat];
      if (!p || p.ai) return;
      if (msg.t === 'play' && g.current === client.seat) {
        const chk = g.canPlay(client.seat, msg.uid);
        if (!chk.ok) { send(client, { t: 'error', msg: chk.why }); return; }
        g.playCard(client.seat, msg.uid, Number(msg.target));
      } else if (msg.t === 'skill' && g.current === client.seat) {
        const chk = g.canUseSkill(client.seat, msg.skill);
        if (!chk.ok) { send(client, { t: 'error', msg: chk.why }); return; }
        g.useSkill(client.seat, msg.skill, msg.arg || {});
      } else if (msg.t === 'end' && g.current === client.seat && g.phase === 'play') {
        g.endPlay();
      } else if (msg.t === 'discard' && g.pending && g.pending.kind === 'discard' && g.pending.seat === client.seat) {
        g.commitDiscard(msg.uids || []);
      } else if (msg.t === 'mousuan' && g.pending && g.pending.kind === 'mousuan' && g.pending.seat === client.seat) {
        g.resolvePending(msg.choice || { accept: false });
      } else {
        return;
      }
      pushGame(room);
      scheduleTick(room, 450);
      break;
    }
    case 'leave': {
      const idx = client.seat;
      if (room.started) {
        // 开局后离开：交给 AI 托管
        const p = room.game.players[idx];
        if (p) { p.ai = true; p.name = p.name + '(托管)'; }
        const s = room.seats.find((x) => x.seat === idx);
        if (s) s.ai = true;
        pushRoom(room);
        pushGame(room);
        scheduleTick(room, 300);
      } else {
        room.seats = room.seats.filter((s) => s.seat !== idx);
        renumber(room);
        if (indexHost(room)) pushRoom(room);
      }
      detach(client);
      break;
    }
    default:
      break;
  }
}

function renumber(room) {
  room.seats.sort((a, b) => a.seat - b.seat);
  room.seats.forEach((s, i) => {
    const old = s.seat;
    s.seat = i;
    const c = clientBySeat(room, old);
    if (c) c.seat = i;
  });
  // 座位 0 固定给房主
  const hostClient = room.clients.find((c) => c.id === room.hostId);
  if (hostClient && hostClient.seat !== 0) {
    const s0 = room.seats.find((s) => s.seat === 0);
    const hs = room.seats.find((s) => s.seat === hostClient.seat);
    if (s0 && hs) { s0.seat = hostClient.seat; hs.seat = 0; hostClient.seat = 0; }
    room.seats.sort((a, b) => a.seat - b.seat);
  }
}

function indexHost(room) {
  const hostClient = room.clients.find((c) => c.id === room.hostId);
  const hostSeat = room.seats.find((s) => s.name === 'P1' || (hostClient && s.seat === 0));
  room.hostSeat = hostSeat ? hostSeat.seat : 0;
  return true;
}

function rebuildSeats(room) {
  // 真人永远占到最前的座位，AI 只补在空位上
  const humans = room.seats
    .filter((s) => !s.ai)
    .sort((a, b) => (b.seat === 0 ? 1 : 0) - (a.seat === 0 ? 1 : 0) || a.seat - b.seat);
  // 保证房主在前
  humans.sort((a, b) => (a.seat === 0 ? -1 : b.seat === 0 ? 1 : 0));
  const humansCount = humans.length;
  const target = Math.min(5, Math.max(2, humansCount + (room.aiCount || 0)));
  const keep = [];
  for (let i = 0; i < Math.min(5, target); i++) {
    if (i < humansCount) {
      const s = humans[i];
      keep.push({ seat: i, key: s.key, name: s.name, ai: false, ready: !!s.ready, char: s.char || null, succ: s.succ || null });
    } else {
      keep.push({ seat: i, name: '电脑 ' + (i + 1), ai: true, ready: true, char: null, succ: null });
    }
  }
  // 房主固定座位 0，其余客户端座位号与座位表同步
  const hostClient = room.clients ? Array.from(room.clients).find((x) => x.id === room.hostId) : null;
  if (hostClient) hostClient.seat = 0;
  if (room.clients) {
    Array.from(room.clients).forEach((c) => {
      if (c.id === room.hostId) return;
      const s = keep.find((x) => x.key === c.id);
      if (s) c.seat = s.seat;
    });
  }
  room.seats = keep;
  // AI 随机分配角色（优先不与真人重复）
  const used = keep.filter((s) => !s.ai).map((s) => s.char).filter(Boolean);
  const pool = IC.CHAR_LIST.slice();
  keep.filter((s) => s.ai).forEach((s) => {
    if (!s.char) {
      const avail = pool.filter((c) => used.indexOf(c) < 0);
      const list = avail.length ? avail : pool;
      const pick = list[Math.floor(Math.random() * list.length)];
      used.push(pick);
      s.char = pick;
      let succ = IC.CHAR_LIST[Math.floor(Math.random() * IC.CHAR_LIST.length)];
      let guard = 0;
      while (succ === pick && guard++ < 20) succ = IC.CHAR_LIST[Math.floor(Math.random() * IC.CHAR_LIST.length)];
      s.succ = succ;
    }
  });
}

function createRoom(name, wantCode) {
  // 支持房主指定 4 位房号；不填或已被占用则随机生成
  let code = null;
  if (wantCode && /^\d{4}$/.test(wantCode)) {
    if (!rooms.has(wantCode)) code = wantCode;
  }
  if (!code) code = makeCode();
  const room = {
    code,
    hostId: name.id,
    started: false,
    aiCount: 1,
    seats: [],
    clients: new Set(),
    game: null,
    tickTimer: null
  };
  rooms.set(code, room);
  return room;
}

function detach(client) {
  const room = client.room;
  client.room = null;
  if (!room) return;
  room.clients.delete(client);
  if (room.clients.size === 0) {
    if (room.tickTimer) clearTimeout(room.tickTimer);
    rooms.delete(room.code);
    return;
  }
  // 房主离开：把房主移交给下一个连接
  if (room.hostId === client.id) {
    const next = room.clients.values().next().value;
    if (next) {
      room.hostId = next.id;
      if (!room.started && next.seat !== 0) {
        const a = room.seats.find((s) => s.seat === 0);
        const b = room.seats.find((s) => s.seat === next.seat);
        if (a && b) { a.seat = next.seat; b.seat = 0; next.seat = 0; }
        room.seats.sort((x, y) => x.seat - y.seat);
      }
    }
  }
  if (!room.started) {
    room.seats = room.seats.filter((s) => !(s.seat === client.seat && !s.ai));
  }
  pushRoom(room);
}

// ---------------------------------------------------------------- 升级连接
const server = http.createServer(serveStatic);

server.on('upgrade', (req, socket) => {
  if ((req.url || '').indexOf('/ws') !== 0) { socket.destroy(); return; }
  const key = req.headers['sec-websocket-key'];
  if (!key) { socket.destroy(); return; }
  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
    'Upgrade: websocket\r\n' +
    'Connection: Upgrade\r\n' +
    'Sec-WebSocket-Accept: ' + wsAccept(key) + '\r\n\r\n'
  );
  socket.setNoDelay(true);

  const client = {
    id: 'c' + (nextClientId++),
    socket,
    room: null,
    seat: -1,
    name: '玩家',
    ready: false
  };
  clients.add(client);
  const frameState = {
    buf: Buffer.alloc(0),
    emit: function (ev) {
      if (ev === 'close') cleanup();
    }
  };

  function cleanup() {
    clients.delete(client);
    detach(client);
    try { socket.destroy(); } catch (e) { }
  }

  socket.on('data', (chunk) => {
    try {
      decodeFrames(frameState, chunk, (text) => {
        let msg;
        try { msg = JSON.parse(text); } catch (e) { return; }
        onClientMessage(client, msg);
      });
    } catch (e) {
      cleanup();
    }
  });
  socket.on('close', cleanup);
  socket.on('error', cleanup);

  send(client, { t: 'hello', id: client.id, chars: IC.CHAR_LIST });
});

function onClientMessage(client, msg) {
  switch (msg.t) {
    case 'create': {
      const room = createRoom(client, String(msg.code || '').trim());
      client.name = String(msg.name || 'P1').slice(0, 12);
      room.clients.add(client);
      client.room = room;
      client.seat = 0;
      client.key = client.id;
      room.seats = [{ seat: 0, key: client.key, name: client.name, ai: false, ready: true, char: null, succ: null }];
      rebuildSeats(room);
      send(client, { t: 'joined', code: room.code, seat: 0 });
      pushRoom(room);
      break;
    }
    case 'join': {
      const code = String(msg.code || '').trim();
      const room = rooms.get(code);
      if (!room) { send(client, { t: 'error', msg: '房间不存在' }); return; }
      if (room.started) { send(client, { t: 'error', msg: '该房间已开始对局' }); return; }
      const humanSeats = room.seats.filter((s) => !s.ai);
      if (humanSeats.length >= 5) { send(client, { t: 'error', msg: '房间已满（最多 5 人）' }); return; }
      // 找到第一个没有真人占用的座位
      let seat = -1;
      for (let i = 0; i < 5; i++) {
        const taken = room.seats.some((s) => s.seat === i && !s.ai);
        if (!taken) { seat = i; break; }
      }
      if (seat < 0) { send(client, { t: 'error', msg: '房间已满' }); return; }
      client.name = String(msg.name || '玩家').slice(0, 12);
      client.room = room;
      client.ready = false;
      room.clients.add(client);
      // 记录在座位表中的 key，重建座位时据此找到自己
      client.key = client.id;
      room.seats.push({ seat, key: client.key, name: client.name, ai: false, ready: false, char: null, succ: null });
      rebuildSeats(room);
      const mineSeat = room.seats.find((s) => s.key === client.key);
      client.seat = mineSeat ? mineSeat.seat : seat;
      send(client, { t: 'joined', code: room.code, seat: client.seat });
      pushRoom(room);
      break;
    }
    case 'pick': {
      const room = client.room;
      console.log('PICK from', client.id, 'seat', client.seat, JSON.stringify(msg), 'seats', room && room.seats.map((s) => s.seat + ':' + (s.key || 'ai')).join(' '));
      if (!room || room.started) return;
      const s = room.seats.find((x) => x.key === client.id) || room.seats.find((x) => x.seat === client.seat && !x.ai);
      if (!s) return;
      if (IC.CHARS[msg.starter]) s.char = msg.starter;
      else s.char = null;
      if (IC.CHARS[msg.succ]) s.succ = msg.succ;
      else s.succ = null;
      // 选角后重置准备状态，避免开局时角色仍是空的
      const cl = Array.from(room.clients).find((c) => c.key === client.id || c.id === client.id);
      if (cl) cl.ready = false;
      s.ready = false;
      pushRoom(room);
      console.log('AFTER PICK seat.char=', s.char, 'succ=', s.succ);
      break;
    }
    case 'hostcfg':
    case 'ready':
    case 'start':
    case 'play':
    case 'skill':
    case 'end':
    case 'discard':
    case 'mousuan':
    case 'chat':
    case 'leave':
      handleMessage(client, msg);
      break;
    default:
      break;
  }
}

server.listen(PORT, () => {

  const nets = os.networkInterfaces();
  const addrs = [];
  Object.keys(nets).forEach((k) => {
    (nets[k] || []).forEach((n) => {
      if (n.family === 'IPv4' && !n.internal) addrs.push(n.address);
    });
  });
  console.log('');
  console.log('  铁幕博弈 联机服务器已启动');
  console.log('  本机访问 : http://127.0.0.1:' + PORT + '/');
  addrs.forEach((a) => console.log('  局域网   : http://' + a + ':' + PORT + '/'));
  console.log('  房间号联机：在游戏里点「联机对战」创建/加入房间');
  console.log('');
});
