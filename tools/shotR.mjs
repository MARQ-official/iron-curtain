import fs from 'node:fs';

const url = process.argv[2];
const out = process.argv[3];
const scriptFile = process.argv[4];
const W = Number(process.argv[5] || 1600);
const M = process.argv[7] === 'mobile';
const H = Number(process.argv[6] || 900);
const targets = await (await fetch('http://127.0.0.1:9499/json')).json();
const page = targets.find(t => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
let seq = 0; const pending = new Map(); const errors = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.method === 'Runtime.exceptionThrown') errors.push('EX: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('CONSOLE: ' + m.params.args.map(a => a.value || a.description).join(' '));
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
};
function send(method, params = {}) { return new Promise(r => { const id = ++seq; pending.set(id, r); ws.send(JSON.stringify({ id, method, params })); }); }
await new Promise(r => ws.onopen = r);
await send('Runtime.enable'); await send('Page.enable');
await send('Network.enable');
await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: M });
await send('Page.navigate', { url });
await new Promise(r => setTimeout(r, 1500));
const ready = await send('Runtime.evaluate', { expression: 'document.readyState' , returnByValue: true });
console.log('readyState:', ready.result && ready.result.result && ready.result.result.value);
if (scriptFile) {
  const expr = fs.readFileSync(scriptFile, 'utf8');
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result && r.result.exceptionDetails) errors.push('EVAL: ' + (r.result.exceptionDetails.exception?.description || JSON.stringify(r.result.exceptionDetails)).slice(0, 700));
  if (r.result && r.result.result && r.result.result.value !== undefined) console.log('returned:', JSON.stringify(r.result.result.value).slice(0, 400));
}
await new Promise(r => setTimeout(r, 1200));
const shot = await send('Page.captureScreenshot', { format: 'png' });
fs.writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
if (errors.length) console.log('ERRORS:\n' + errors.slice(0, 10).join('\n---\n'));
else console.log('ok ' + out);
ws.close();








