(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  window.__ic.startGame({ humanChar: 'abe', humanSucc: 'putin', difficulty: 'normal' });
  await sleep(1000);
  const g = window.__ic.game;
  g.players[0].hand = [{ uid: 'g1', type: 'war' }, { uid: 'g2', type: 'heal' }, { uid: 'g3', type: 'oil' }, { uid: 'g4', type: 'opinion' }];
  window.__ic.render();
  await sleep(250);
  document.querySelector('.skill-btn[data-skill="jiaoyi"]').click();
  await sleep(350);
  const dis = Array.from(document.querySelectorAll('#handArea .card.dis')).map(c => c.dataset.uid);
  const mode = window.__ic.state.mode;
  document.querySelector('.card[data-uid="g2"]').click();
  await sleep(300);
  const dis2 = Array.from(document.querySelectorAll('#handArea .card.dis')).map(c => c.dataset.uid);
  return { mode, disDuringPick: dis, mode2: window.__ic.state.mode, disAfterPick: dis2, hint: document.querySelector('#hintBar').innerText };
})()
