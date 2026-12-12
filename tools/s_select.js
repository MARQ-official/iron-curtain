(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  window.__ic.startGame({ humanChar: 'abe', humanSucc: 'putin', difficulty: 'normal' });
  await sleep(1300);
  const g = window.__ic.game;
  g.players[0].hand = [
    { uid: 'c1', type: 'war' }, { uid: 'c2', type: 'kill' },
    { uid: 'c3', type: 'opinion' }, { uid: 'c4', type: 'oil' },
    { uid: 'c5', type: 'heal' }, { uid: 'c6', type: 'ally' }
  ];
  window.__ic.render();
  await sleep(250);
  document.querySelector('#handArea .card[data-uid="c1"]').click();
  await sleep(500);
  if (window.__icUX && window.__icUX.paintTargets) window.__icUX.paintTargets();
  await sleep(400);
  return { mode: window.__ic.state.mode, tags: document.querySelectorAll('.ic-target-tag').length };
})()
