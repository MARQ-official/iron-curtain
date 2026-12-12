(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  window.__ic.startGame({ humanChar: 'netanyahu', humanSucc: 'nhairen', difficulty: 'normal' });
  await sleep(1000);
  const g = window.__ic.game;
  g.players[0].hand = [
    { uid: 'n1', type: 'kill' }, { uid: 'n2', type: 'kill' }, { uid: 'n3', type: 'kill' },
    { uid: 'n4', type: 'war' }, { uid: 'n5', type: 'kill' }
  ];
  g.players[1].chars[0].hp = 4;
  window.__ic.render();
  await sleep(300);
  for (const uid of ['n1', 'n2', 'n3']) {
    document.querySelector('.card[data-uid="' + uid + '"]').click();
    await sleep(180);
    document.querySelector('.seat[data-seat="1"]').click();
    await sleep(650);
  }
  const streak = g.players[0].killStreak;
  const canWar = g.canPlay(0, 'n4');
  document.querySelector('.card[data-uid="n4"]') && document.querySelector('.card[data-uid="n4"]').click();
  await sleep(180);
  document.querySelector('.seat[data-seat="1"]').click();
  await sleep(700);
  return {
    streak, canWar,
    power1: g.players[1].power,
    log: g.logs.slice(-9).map(l => l.html.replace(/<[^>]+>/g, ''))
  };
})()
