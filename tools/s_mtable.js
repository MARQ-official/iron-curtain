(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  window.__m.startGame('abe', 'putin', 'normal');
  await sleep(1300);
  return { turn: window.__m.game.turn, phase: window.__m.game.phase, vw: innerWidth, vh: innerHeight };
})()
