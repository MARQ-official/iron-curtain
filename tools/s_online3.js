(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const log = [];
  const st = () => {
    const n = window.__net || {};
    return {
      online: n.online, code: n.code, seat: n.seat, view: !!n.view,
      state: n.state ? n.state.seats.map(s => (s.ai ? 'AI' : s.name) + '#' + s.seat + (s.ready ? '✓' : '')).join(' ') : null,
      started: n.state && n.state.started,
      screens: Array.from(document.querySelectorAll('.screen.on')).map(s => s.id),
      lobbyOpen: !!document.querySelector('#icnLayer.open')
    };
  };
  document.querySelector('#btnOnline').click();
  await sleep(600);
  log.push(['opened', st()]);
  document.querySelector('#icnName').value = '测试房主';
  document.querySelector('#icnCreate').click();
  await sleep(800);
  log.push(['created', st()]);
  document.querySelector('#icnPick .m-dcard[data-char="abe"]').click();
  await sleep(400);
  document.querySelector('#icnPick .m-dcard[data-char="putin"]').click();
  await sleep(400);
  log.push(['picked', st(), document.querySelector('#icnErr') ? document.querySelector('#icnErr').textContent : '']);
  document.querySelectorAll('#icnAi button')[2].click();
  await sleep(500);
  log.push(['ai2', st()]);
  document.querySelector('#icnStart').click();
  await sleep(1500);
  log.push(['started', st(), document.querySelector('#icnErr') ? document.querySelector('#icnErr').textContent : '']);
  return log;
})()
