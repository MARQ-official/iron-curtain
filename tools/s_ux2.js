(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  window.__ic.startGame({ humanChar: 'abe', humanSucc: 'putin', difficulty: 'normal' });
  await sleep(900);
  const g = window.__ic.game;
  g.players[0].hand = [{ uid: 'ux1', type: 'war' }, { uid: 'ux2', type: 'kill' }, { uid: 'ux3', type: 'oil' }, { uid: 'ux4', type: 'opinion' }];
  window.__ic.render();
  await sleep(150);
  document.querySelector('.card[data-uid="ux1"]').click();
  await sleep(150);
  window.__icUX.paintTargets();
  await sleep(600);
  const tags = Array.from(document.querySelectorAll('.ic-target-tag')).map(t => t.textContent);
  return { tags, links: document.querySelectorAll('#icLinks line').length, playable: document.querySelectorAll('.hand .card.playable').length, err: window.__uxErr || null };
})()
