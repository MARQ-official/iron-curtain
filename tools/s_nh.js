(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  window.__ic.startGame({ humanChar: 'nhairen', humanSucc: 'abe', difficulty: 'normal' });
  await sleep(1000);
  const g = window.__ic.game;
  const p0 = g.players[0];
  const before = { power: p0.power, sup: p0.chars[p0.activeIdx].sup };
  const btn = document.querySelector('.skill-btn[data-skill="gaige"]');
  btn && btn.click();
  await sleep(300);
  const confirm = document.querySelector('#modalLayer [data-yes]');
  if (confirm) confirm.click();
  await sleep(500);
  const afterGaige = { power: p0.power, used: p0.gaigeUsed, canAgain: g.canUseSkill(0, 'gaige').ok };
  const kf = document.querySelector('.skill-btn[data-skill="kaifang"]');
  kf && kf.click();
  await sleep(500);
  return {
    before, afterGaige,
    afterKaifang: { power: p0.power, sup: p0.chars[p0.activeIdx].sup, used: p0.kaifangUsed },
    log: g.logs.slice(-5).map(l => l.html.replace(/<[^>]+>/g, ''))
  };
})()
