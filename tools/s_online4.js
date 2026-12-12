(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const errs = [];
  window.addEventListener('error', e => errs.push(String(e.message)));
  const out = [];
  // 直接走联机流程
  document.querySelector('#btnOnline').click();
  await sleep(700);
  document.querySelector('#icnName').value = '测试房主';
  document.querySelector('#icnCreate').click();
  await sleep(900);
  // 等待大厅自动重绘
  await sleep(1500);
  const lobby = document.querySelector('#icnLayer');
  const opened = !!(lobby && lobby.classList.contains('on'));
  const pickCount = document.querySelectorAll('#icnPick .m-dcard').length;
  // 选角 + AI
  const abe = document.querySelector('#icnPick .m-dcard[data-char="abe"]');
  if (abe) abe.click();
  await sleep(700);
  const putin = document.querySelector('#icnPick .m-dcard[data-char="putin"]');
  if (putin) putin.click();
  await sleep(700);
  const aiBtns = document.querySelectorAll('#icnAi button');
  if (aiBtns[2]) aiBtns[2].click();
  await sleep(600);
  const startBtn = document.querySelector('#icnStart');
  if (startBtn) startBtn.click();
  await sleep(2500);
  const view = window.__net && window.__net.view;
  out.push({
    opened, pickCount,
    tableOn: !!document.querySelector('#screen-table.on'),
    handCards: document.querySelectorAll('#handArea .card').length,
    banners: document.querySelectorAll('.seat, #onlineBanner').length,
    viewPlayers: view ? view.players.length : 0,
    errs
  });
  return out;
})()
