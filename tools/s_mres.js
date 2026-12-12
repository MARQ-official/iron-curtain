(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  window.__m.startGame('netanyahu', 'nhairen', 'normal');
  await sleep(900);
  const g = window.__m.game;
  g.players.forEach((p, i) => { if (i > 0) p.alive = false; });
  g.over = true; g.phase = 'over'; g.winner = g.players[0];
  window.__m.showResult();
  await sleep(600);
  return { over: g.over, sheet: !!document.querySelector('#mSheet .res'), text: document.querySelector('#mSheet').innerText.replace(/\s+/g, ' ').slice(0, 100) };
})()
