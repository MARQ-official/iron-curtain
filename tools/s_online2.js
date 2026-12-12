(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const errs = [];
  window.addEventListener('error', e => errs.push(String(e.message)));
  document.querySelector('#btnOnline').click();
  await sleep(700);
  document.querySelector('#icnName').value = '测试房主';
  document.querySelector('#icnCreate').click();
  await sleep(900);
  // 选角：首发安倍，继任大帝
  document.querySelector('#icnPick .m-dcard[data-char="abe"]').click();
  await sleep(500);
  document.querySelector('#icnPick .m-dcard[data-char="putin"]').click();
  await sleep(500);
  // AI 数量 2
  document.querySelectorAll('#icnAi button')[2].click();
  await sleep(500);
  document.querySelector('#icnStart').click();
  await sleep(2200);
  const tableOn = !!document.querySelector('#screen-table.on');
  const cards = document.querySelectorAll('#handArea .card').length;
  const seats = document.querySelectorAll('.seat').length;
  const banner = document.querySelector('#onlineBanner') ? document.querySelector('#onlineBanner').innerText : '';
  return { tableOn, cards, seats, banner, errs, view: !!(window.__net && window.__net.view) };
})()
