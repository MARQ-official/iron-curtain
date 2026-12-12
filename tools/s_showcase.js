(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  window.__ic.startGame({ humanChar: 'abe', humanSucc: 'putin', difficulty: 'normal' });
  await sleep(1100);
  const g = window.__ic.game;
  g.players[0].hand = [
    { uid: 'a1', type: 'war' }, { uid: 'a2', type: 'kill' }, { uid: 'a3', type: 'oil' },
    { uid: 'a4', type: 'opinion' }, { uid: 'a5', type: 'ally' }, { uid: 'a6', type: 'heal' },
    { uid: 'a7', type: 'nuke' }
  ];
  window.__ic.render();
  await sleep(300);
  document.querySelector('.card[data-uid="a4"]').click();
  await sleep(500);
  return 'targeting opinion';
})()
