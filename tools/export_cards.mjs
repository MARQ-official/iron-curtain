import fs from 'node:fs';
import path from 'node:path';

const OUT = process.argv[2] || 'export';
const targets = await (await fetch('http://127.0.0.1:9336/json')).json();
const page = targets.find(t => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
let seq = 0; const pending = new Map(); const errors = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.method === 'Runtime.exceptionThrown') errors.push('EX: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
};
function send(method, params = {}) { return new Promise(r => { const id = ++seq; pending.set(id, r); ws.send(JSON.stringify({ id, method, params })); }); }
await new Promise(r => ws.onopen = r);
await send('Runtime.enable'); await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 2600, height: 1200, deviceScaleFactor: 2, mobile: false });
await send('Page.navigate', { url: 'file:///C:/Users/HP/Documents/deepseek-harness/default-workspace/iron-curtain/tools/export_cards.html' });
await new Promise(r => setTimeout(r, 1800));
const res = await send('Runtime.evaluate', { expression: 'JSON.stringify(window.__exports)', returnByValue: true });
const list = JSON.parse(res.result.result.value);
fs.mkdirSync(OUT, { recursive: true });
for (const item of list) {
  const shot = await send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: true,
    clip: { x: Math.round(item.x), y: Math.round(item.y), width: Math.round(item.width), height: Math.round(item.height), scale: 1 }
  });
  const file = path.join(OUT, item.name + '.png');
  fs.writeFileSync(file, Buffer.from(shot.result.data, 'base64'));
  console.log(item.name, Math.round(item.width) + 'x' + Math.round(item.height), (fs.statSync(file).size / 1024).toFixed(0) + 'KB');
}
if (errors.length) console.log('ERRORS:\n' + errors.join('\n'));
ws.close();
