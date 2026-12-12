// 自检：用 headless Chrome 打开打包进 APK 的 index.html，
// 1) 检查首屏渲染是否正常
// 2) 跑一段自动化对局，收集所有 JS 异常
// 用法：node tools/selfcheck_apk.js <apk> <outPng>
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');

const PORT = process.env.IC_PORT || 9453;
const apk = path.resolve(process.argv[2]);
const outPng = path.resolve(process.argv[3] || '_selfcheck.png');
const tmp = path.join(os.tmpdir(), 'ic_selfcheck.html');

// 从 APK 里抽出 assets/index.html（zip 中央目录解析）
function extract() {
  const buf = fs.readFileSync(apk);
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('bad zip');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let i = 0; i < count; i++) {
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    const method = buf.readUInt16LE(p + 10);
    const csize = buf.readUInt32LE(p + 20);
    const localOff = buf.readUInt32LE(p + 42);
    if (name === 'assets/index.html') {
      const ln = buf.readUInt16LE(localOff + 26);
      const le = buf.readUInt16LE(localOff + 28);
      const start = localOff + 30 + ln + le;
      const raw = buf.subarray(start, start + csize);
      return method === 8 ? require('zlib').inflateRawSync(raw) : raw;
    }
    p += 46 + nameLen + extraLen + commentLen;
  }
  throw new Error('assets/index.html not found');
}

const html = extract();
fs.writeFileSync(tmp, html);
console.log('index.html bytes =', html.length);

(async () => {
  const targets = await (await fetch('http://127.0.0.1:' + PORT + '/json')).json();
  const page = targets.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let seq = 0;
  const pending = new Map();
  const errors = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.method === 'Runtime.exceptionThrown') {
      errors.push('EX ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
    }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      errors.push('CONSOLE ' + m.params.args.map(a => a.value || a.description).join(' '));
    }
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') {
      errors.push('LOG ' + m.params.entry.text);
    }
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  };
  const send = (method, params = {}) => new Promise(r => { const id = ++seq; pending.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
  await new Promise(r => ws.onopen = r);
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');
  await send('Network.setCacheDisabled', { cacheDisabled: true });
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 810, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: 'file:///' + tmp.replace(/\\/g, '/') });
  await new Promise(r => setTimeout(r, 2000));

  // 启动一局，并让 AI 自己打一会儿（人类位也交给 AI 托管）
  const drive = `(async () => {
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    if (!window.__ic) return { error: 'no __ic' };
    window.__ic.state.fast = true;
    window.__ic.startGame({ humanChar: 'abe', humanSucc: 'putin', difficulty: 'normal' });
    let ticks = 0;
    for (let i = 0; i < 260 && ticks < 120; i++) {
      const g = window.__ic.game;
      if (!g) break;
      if (g.over) break;
      const modal = document.querySelector('#modalLayer.on');
      if (modal) {
        const ok = modal.querySelector('[data-ok]');
        const yes = modal.querySelector('[data-yes]');
        const no = modal.querySelector('[data-no]');
        const close = modal.querySelector('[data-close]');
        if (ok && !ok.disabled) { ok.click(); ticks++; await sleep(120); continue; }
        const pick = modal.querySelectorAll('.pick-card:not(.on)');
        if (pick.length) { pick[0].click(); await sleep(80); pick.length > 1 && pick[1].click(); await sleep(80); continue; }
        const tg = modal.querySelector('.target-btn');
        if (tg) { tg.click(); await sleep(80); continue; }
        if (yes) { yes.click(); ticks++; await sleep(150); continue; }
        if (no) { no.click(); ticks++; await sleep(150); continue; }
        if (close) { close.click(); await sleep(100); continue; }
        break;
      }
      if (g.current === 0 && g.phase === 'play' && !g.pending) {
        const cards = Array.from(document.querySelectorAll('#handArea .card:not(.dis)'));
        if (cards.length) {
          cards[0].click();
          await sleep(120);
          const t = document.querySelector('.seat.targetable') || document.querySelector('#selfPanel.targetable');
          if (t) t.click();
          ticks++;
        } else {
          const b = document.querySelector('#btnEnd');
          if (b && !b.disabled) b.click();
          ticks++;
        }
      }
      await sleep(140);
    }
    const g = window.__ic.game;
    return { ticks, turn: g && g.turn, round: g && g.round, over: g && g.over, alive: g && g.players.filter(p => p.alive).length, cards: document.querySelectorAll('.card').length };
  })()`;
  const r = await send('Runtime.evaluate', { expression: drive, awaitPromise: true, returnByValue: true });
  const value = r.result && r.result.result ? r.result.result.value : null;
  if (r.result && r.result.exceptionDetails) errors.push('DRIVE ' + JSON.stringify(r.result.exceptionDetails).slice(0, 400));
  await new Promise(r2 => setTimeout(r2, 600));
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(outPng, Buffer.from(shot.result.data, 'base64'));
  console.log('drive result =', JSON.stringify(value));
  console.log('js errors =', errors.length ? '\n' + errors.slice(0, 10).join('\n') : 'none');
  ws.close();
  process.exit(errors.length ? 1 : 0);
})();
