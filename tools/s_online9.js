(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  window.__netDbg = [];
  document.querySelector('#btnOnline').click();
  await sleep(500);
  document.querySelector('#icnName').value = 'T9';
  document.getElementById('icnCreate').click();
  await sleep(1600);
  const pick1 = document.querySelector('#icnPick .m-dcard[data-char="abe"]');
  if (pick1) pick1.click();
  await sleep(800);
  const st1 = window.__net.state ? window.__net.state.seats.map(s => s.char || '-').join(',') : null;
  const pick2 = document.querySelector('#icnPick .m-dcard[data-char="putin"]');
  if (pick2) pick2.click();
  await sleep(800);
  const st2 = window.__net.state ? window.__net.state.seats.map(s => (s.char || '-') + '/' + (s.succ || '-')).join(',') : null;
  const startBtn = document.getElementById('icnStart');
  if (startBtn) startBtn.click();
  await sleep(2500);
  return {
    st1, st2,
    dbg: window.__netDbg,
    err: window.__netErr || null,
    err2: window.__netErr2 || null,
    stateStarted: window.__net.state ? window.__net.state.started : null,
    tableOn: !!document.querySelector('#screen-table.on'),
    view: window.__net.view ? window.__net.view.players.length : null,
    errBox: document.getElementById('icnErr') ? document.getElementById('icnErr').textContent : ''
  };
})()
