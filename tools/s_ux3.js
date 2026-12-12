(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const errs = [];
  window.addEventListener('error', e => errs.push(String(e.message)));
  window.__ic.startGame({ humanChar: 'abe', humanSucc: 'putin', difficulty: 'normal' });
  await sleep(900);
  const g = window.__ic.game;
  g.players[0].hand = [{ uid: 'p1', type: 'war' }, { uid: 'p2', type: 'kill' }, { uid: 'p3', type: 'oil' }];
  window.__ic.render();
  await sleep(150);
  // 出牌：点战争 -> 点对手
  document.querySelector('.card[data-uid="p1"]').click();
  await sleep(150);
  window.__icUX.paintTargets();
  await sleep(100);
  const mid = { tags: document.querySelectorAll('.ic-target-tag').length, links: document.querySelectorAll('#icLinks line').length };
  // 立刻截取出牌展示层
  document.querySelector('.seat[data-seat="1"]').click();
  await sleep(120);
  const show = document.querySelector('.ic-play-show');
  const res = {
    mid,
    playShow: !!show,
    playName: show ? show.innerText.replace(/\s+/g, ' ').slice(0, 40) : null,
    tagsAfter: document.querySelectorAll('.ic-target-tag').length,
    errs
  };
  await sleep(200);
  return res;
})()
