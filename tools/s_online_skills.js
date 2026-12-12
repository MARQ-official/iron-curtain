(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const errs = [];
  window.addEventListener('error', e => errs.push(String(e.message)));
  const out = {};

  // 建房开局（3 人）
  document.querySelector('#btnOnline').click();
  await sleep(600);
  document.querySelector('#icnName').value = '技能测试';
  document.getElementById('icnCreate').click();
  await sleep(1500);
  document.querySelector('#icnPick .m-dcard[data-char="abe"]').click();
  await sleep(800);
  document.querySelector('#icnPick .m-dcard[data-char="putin"]').click();
  await sleep(800);
  document.querySelectorAll('#icnAi button')[2].click();
  await sleep(600);
  document.getElementById('icnStart').click();
  await sleep(2600);

  // 等到自己回合
  for (let i = 0; i < 40; i++) {
    const v = window.__net.view;
    if (v && v.current === window.__net.seat) break;
    await sleep(400);
  }
  const me0 = window.__net.view.players[window.__net.seat];
  out.starter = me0.charName;
  out.mySeat = window.__net.seat;

  // 技能按钮状态
  const btns = Array.from(document.querySelectorAll('.self-skills .skill-btn')).map(b => b.dataset.skill + ':' + (b.classList.contains('usable') ? '可用' : '不可用'));
  out.skillButtons = btns;

  // 【交谊】选手牌 → 选玩家
  const before = window.__net.view;
  const jiaoyiBtn = document.querySelector('.self-skills .skill-btn[data-skill="jiaoyi"]');
  if (jiaoyiBtn && jiaoyiBtn.classList.contains('usable')) {
    jiaoyiBtn.click();
    await sleep(300);
    out.jiaoyiStep1 = window.__ic.state.mode && window.__ic.state.mode.kind;
    const handCard = document.querySelector('#handArea .card');
    if (handCard) { handCard.click(); await sleep(300); }
    out.jiaoyiStep2 = window.__ic.state.mode && window.__ic.state.mode.kind;
    const tgt = document.querySelector('.seat[data-seat="' + (window.__net.seat === 0 ? 1 : 0) + '"]');
    if (tgt) { tgt.click(); await sleep(1200); }
    const after = window.__net.view;
    out.jiaoyi = {
      handBefore: before.hand.length,
      handAfter: after.hand.length,
      powerBefore: before.players[window.__net.seat].power,
      powerAfter: after.players[window.__net.seat].power,
      targetHandBefore: before.players[1].handCount,
      targetHandAfter: after.players[1].handCount,
      usedFlag: after.players[window.__net.seat].jiaoyiUsed
    };
  } else {
    out.jiaoyi = 'not-usable';
  }

  // 【调查】
  await sleep(600);
  const before2 = window.__net.view;
  const dcBtn = document.querySelector('.self-skills .skill-btn[data-skill="diaocha"]');
  out.diaochaUsable = !!(dcBtn && dcBtn.classList.contains('usable'));
  if (dcBtn && dcBtn.classList.contains('usable')) {
    dcBtn.click();
    await sleep(300);
    out.dcMode = window.__ic.state.mode && window.__ic.state.mode.kind;
    const tgt = document.querySelector('.seat[data-seat="' + (window.__net.seat === 0 ? 1 : 0) + '"]');
    if (tgt) { tgt.click(); await sleep(1200); }
    const after2 = window.__net.view;
    out.diaocha = { usedFlag: after2.players[window.__net.seat].diaochaUsed, log: (after2.log || []).slice(-2) };
  }

  out.errs = errs.slice(0, 3);
  return out;
})()
