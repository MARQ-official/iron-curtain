(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  window.__ic.startGame({ humanChar: 'abe', humanSucc: 'putin', difficulty: 'normal' });
  await sleep(1200);
  const g = window.__ic.game;
  // 保证手牌里有战争
  g.players[0].hand = [{ uid: 'ux1', type: 'war' }, { uid: 'ux2', type: 'kill' }, { uid: 'ux3', type: 'oil' }, { uid: 'ux4', type: 'opinion' }];
  window.__ic.render();
  await sleep(200);
  document.querySelector('.card[data-uid="ux1"]').click();
  await sleep(700);
  const tags = Array.from(document.querySelectorAll('.ic-target-tag')).map(t => t.className + '|' + t.textContent);
  const lines = document.querySelectorAll('#icLinks line').length;
  const playable = document.querySelectorAll('.hand .card.playable').length;
  return { tags, lines, playable, mode: window.__ic.state.mode && window.__ic.state.mode.kind };
})()
