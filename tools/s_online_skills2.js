(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const errs = [];
  window.addEventListener('error', e => errs.push(String(e.message)));
  const out = {};

  // 建房开局（3 人），自己用尹锡悦（有【调查】），继任用大帝（有【引战】无法当首发，改用尹锡悦）
  document.querySelector('#btnOnline').click();
  await sleep(600);
  document.querySelector('#icnName').value = '调查测试';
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
  out.starter = window.__net.view.players[window.__net.seat].charName;
  out.skills = Array.from(document.querySelectorAll('.self-skills .skill-btn')).map(b => b.dataset.skill + ':' + (b.classList.contains('usable') ? '可用' : '不可用'));

  // 【调查】
  const btn = document.querySelector('.self-skills .skill-btn[data-skill="diaocha"]');
  if (btn && btn.classList.contains('usable')) {
    btn.click();
    await sleep(350);
    out.mode1 = window.__ic.state.mode && window.__ic.state.mode.kind;
    const tgt = document.querySelector('.seat[data-seat="' + (window.__net.seat === 0 ? 1 : 0) + '"]');
    if (tgt) { tgt.click(); await sleep(1400); }
    const v = window.__net.view;
    out.used = v.players[window.__net.seat].diaochaUsed;
    out.logTail = (v.log || []).slice(-2);
  } else {
    out.skip = '调查不可用';
  }
  out.errs = errs.slice(0, 3);
  return out;
})()
