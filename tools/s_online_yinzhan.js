(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const errs = [];
  window.addEventListener('error', e => errs.push(String(e.message)));
  const out = {};

  // 自己用大帝? 大帝没有引战；用「韩/尹锡悦」有调查戒严；引战在哪个角色？
  // 先看所有角色技能
  out.charSkills = IC.CHAR_LIST.map(id => id + ':' + IC.CHARS[id].skills.map(s => s.id).join('/'));

  const withYinzhan = IC.CHAR_LIST.find(id => IC.CHARS[id].skills.some(s => s.id === 'yinzhan'));
  const succ = IC.CHAR_LIST.find(id => id !== withYinzhan);
  out.pick = withYinzhan;
  out.succ = succ;

  document.querySelector('#btnOnline').click();
  await sleep(600);
  document.querySelector('#icnName').value = '引战测试';
  document.getElementById('icnCreate').click();
  await sleep(1500);
  document.querySelector('#icnPick .m-dcard[data-char="' + withYinzhan + '"]').click();
  await sleep(800);
  document.querySelector('#icnPick .m-dcard[data-char="' + succ + '"]').click();
  await sleep(800);
  document.querySelectorAll('#icnAi button')[2].click();
  await sleep(600);
  document.getElementById('icnStart').click();
  await sleep(2800);

  for (let i = 0; i < 50; i++) {
    const v = window.__net.view;
    if (v && v.current === window.__net.seat) break;
    await sleep(400);
  }
  const v0 = window.__net.view;
  if (!v0 || v0.current !== window.__net.seat) { out.error = '没轮到我'; out.view = v0 && v0.current; return out; }
  out.char = v0.players[window.__net.seat].charName;
  out.skills = Array.from(document.querySelectorAll('.self-skills .skill-btn')).map(b => b.dataset.skill + ':' + (b.classList.contains('usable') ? 'Y' : 'N'));
  const myPower0 = v0.players[window.__net.seat].power;
  const others = v0.players.filter(p => p.seat !== window.__net.seat && p.alive);

  const yz = document.querySelector('.self-skills .skill-btn[data-skill="yinzhan"]');
  if (yz && yz.classList.contains('usable')) {
    yz.click();
    await sleep(350);
    out.mode1 = window.__ic.state.mode && window.__ic.state.mode.kind;
    const first = document.querySelector('.seat[data-seat="' + others[0].seat + '"]');
    if (first) first.click();
    await sleep(350);
    out.mode2 = window.__ic.state.mode && window.__ic.state.mode.kind;
    const second = others[1] ? document.querySelector('.seat[data-seat="' + others[1].seat + '"]') : null;
    if (second) second.click();
    await sleep(1600);
    const v1 = window.__net.view;
    out.yinzhan = {
      myPowerBefore: myPower0,
      myPowerAfter: v1.players[window.__net.seat].power,
      victimBefore: others[1] ? others[1].power : null,
      victimAfter: others[1] ? v1.players[others[1].seat].power : null,
      lastLog: (v1.log || []).slice(-1)
    };
  } else {
    out.yinzhanSkip = '不可用';
  }

  // 结束回合 → 应该轮到下一位
  const endBtn = document.getElementById('btnEnd');
  if (endBtn && !endBtn.disabled) endBtn.click();
  await sleep(3000);
  const v2 = window.__net.view;
  out.afterEnd = { current: v2.current, mySeat: window.__net.seat, turn: v2.turn };
  out.errs = errs.slice(0, 3);
  return out;
})()
