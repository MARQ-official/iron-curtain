(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  window.__m.startGame('abe', 'putin', 'normal');
  await sleep(1000);
  const out = [];
  document.querySelectorAll('#m-table *').forEach(el => {
    const r = el.getBoundingClientRect();
    if (r.width > 300 && r.height <= 6) out.push({ cls: el.className, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) });
  });
  const self = document.querySelector('#mSelf').getBoundingClientRect().toJSON();
  return { wide: out, self };
})()
