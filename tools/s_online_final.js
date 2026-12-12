(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const errs = [];
  window.addEventListener('error', e => errs.push(String(e.message)));
  document.querySelector('#btnOnline').click();
  await sleep(600);
  document.querySelector('#icnName').value = 'T1';
  document.getElementById('icnCreate').click();
  await sleep(1500);
  // 首发安倍 → 等一帧 → 继任大帝
  document.querySelector('#icnPick .m-dcard[data-char="abe"]').click();
  await sleep(900);
  document.querySelector('#icnPick .m-dcard[data-char="putin"]').click();
  await sleep(900);
  const lobby = window.__net.state.seats.map((s) => (s.char || '-') + '/' + (s.succ || '-')).join(',');
  // AI 数量 2
  const aiBtns = document.querySelectorAll('#icnAi button');
  if (aiBtns[2]) aiBtns[2].click();
  await sleep(700);
  const startBtn = document.getElementById('icnStart');
  if (startBtn) startBtn.click();
  await sleep(2500);
  const v = window.__net.view;
  return {
    lobby,
    started: window.__net.state ? window.__net.state.started : null,
    tableOn: !!document.querySelector('#screen-table.on'),
    handCards: document.querySelectorAll('#handArea .card').length,
    seats: document.querySelectorAll('.seat').length,
    viewPlayers: v ? v.players.length : 0,
    current: v ? v.current : null,
    mySeat: window.__net.seat,
    banner: document.querySelector('#onlineBanner') ? document.querySelector('#onlineBanner').innerText : '',
    errs
  };
})()
