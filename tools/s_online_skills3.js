(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const errs = [];
  window.addEventListener('error', e => errs.push(String(e.message)));
  const out = {};

  // 开局：自己用尹锡悦（调查/戒严），3 人
  document.querySelector('#btnOnline').click();
  await sleep(600);
  document.querySelector('#icnName').value = '技能全测';
  document.getElementById('icnCreate').click();
  await sleep(1500);
  document.querySelector('#icnPick .m-dcard[data-char="yoon"]').click();
  await sleep(800);
  document.querySelector('#icnPick .m-dcard[data-char="abe"]').click();
  await sleep(800);
  document.querySelectorAll('#icnAi button')[2].click();
  await sleep(600);
  document.getElementById('icnStart').click();
  await sleep(2600);

  for (let i = 0; i < 40; i++) {
    const v = window.__net.view;
    if (v && v.current === window.__net.seat) break;
    await sleep(400);
  }
  out.mySeat = window.__net.seat;
  out.char = window.__net.view.players[window.__net.seat].charName;
  out.skills = Array.from(document.querySelectorAll('.self-skills .skill-btn')).map(b => b.dataset.skill + ':' + (b.classList.contains('usable') ? 'Y' : 'N'));

  // 【调查】
  const dc = document.querySelector('.self-skills .skill-btn[data-skill="diaocha"]');
  if (dc && dc.classList.contains('usable')) {
    dc.click();
    await sleep(350);
    const tgt = document.querySelector('.seat[data-seat="' + (window.__net.seat === 0 ? 1 : 0) + '"]');
    if (tgt) tgt.click();
    await sleep(1400);
    const v = window.__net.view;
    out.diaocha = {
      used: v.players[window.__net.seat].diaochaUsed,
      lastLog: (v.log || []).slice(-1),
      logDom: (document.getElementById('logList') || {}).innerText ? document.getElementById('logList').innerText.slice(-80) : ''
    };
  }

  // 结束出牌，看回合能否推进
  const endBtn = document.getElementById('btnEnd');
  if (endBtn && !endBtn.disabled) endBtn.click();
  await sleep(2500);
  const v2 = window.__net.view;
  out.turnAdvanced = { current: v2.current, turn: v2.turn, mySeat: window.__net.seat };
  out.errs = errs.slice(0, 3);
  return out;
})()
