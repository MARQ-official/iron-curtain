(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  await sleep(600);
  const out = {};
  out.screen = Array.from(document.querySelectorAll('.screen.on')).map(s => s.id);
  return out;
})()
