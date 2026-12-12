(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  window.__ic.startGame({ humanChar: 'abe', humanSucc: 'putin', difficulty: 'normal' });
  await sleep(900);
  const g = window.__ic.game;
  // 选一张战争 → 等一小会再点目标，让出牌动画可见
  g.players[0].hand = [{ uid: 'v1', type: 'war' }, { uid: 'v2', type: 'opinion' }];
  window.__ic.render();
  await sleep(150);
  document.querySelector('.card[data-uid="v1"]').click();
  await sleep(150);
  window.__icUX.paintTargets();
  await sleep(120);
  document.querySelector('.seat[data-seat="2"]').click();
  await sleep(260);
  // 截这张：出牌展示 + 音效/播报
  return { show: !!document.querySelector('.ic-play-show'), feed: document.querySelector('#icFeed') ? document.querySelector('#icFeed').innerText : '' };
})()
