(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  window.__m.startGame('abe', 'putin', 'normal');
  await sleep(1200);
  const g = window.__m.game;
  g.players[0].hand = [{ uid: 'm1', type: 'war' }, { uid: 'm2', type: 'kill' }, { uid: 'm3', type: 'oil' }, { uid: 'm4', type: 'ally' }];
  window.__m.render();
  await sleep(300);
  document.querySelector('.m-card[data-uid="m1"]').click();
  await sleep(400);
  return { mode: window.__m.state.mode, targets: Array.from(document.querySelectorAll('.m-seat.targetable')).map(x => x.dataset.seat) };
})()
