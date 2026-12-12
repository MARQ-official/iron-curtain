(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  window.__netDbg = [];
  document.querySelector('#btnOnline').click();
  await sleep(600);
  document.querySelector('#icnName').value = 'T1';
  document.querySelector('#icnCreate').click();
  await sleep(1400);
  document.querySelector('#icnPick .m-dcard[data-char="abe"]').click();
  await sleep(700);
  document.querySelector('#icnPick .m-dcard[data-char="putin"]').click();
  await sleep(700);
  const start = document.querySelector('#icnStart');
  if (start) start.click();
  await sleep(2200);
  return {
    dbg: window.__netDbg,
    err: window.__netErr || null,
    err2: window.__netErr2 || null,
    tableOn: !!document.querySelector('#screen-table.on'),
    view: window.__net.view ? { current: window.__net.view.current, players: window.__net.view.players.length } : null,
    online: window.__net.online
  };
})()
