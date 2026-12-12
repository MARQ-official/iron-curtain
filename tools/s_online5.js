(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const out = [];
  document.querySelector('#btnOnline').click();
  await sleep(600);
  document.querySelector('#icnName').value = 'T1';
  document.querySelector('#icnCreate').click();
  await sleep(1000);
  out.push(['after create', !!document.querySelector('#icnPick .m-dcard')]);
  await sleep(1500);
  out.push(['after 1.5s', !!document.querySelector('#icnPick .m-dcard'), !!document.querySelector('#icnStart')]);
  const abe = document.querySelector('#icnPick .m-dcard[data-char="abe"]');
  if (abe) abe.click();
  await sleep(600);
  out.push(['after pick1', !!document.querySelector('#icnPick .m-dcard')]);
  const putin = document.querySelector('#icnPick .m-dcard[data-char="putin"]');
  if (putin) putin.click();
  await sleep(600);
  const pick = document.querySelector('#icnPick');
  out.push(['after pick2', !!document.querySelector('#icnStart'), pick ? pick.innerHTML.indexOf('sel') : -1]);
  const start = document.querySelector('#icnStart');
  if (start) start.click();
  await sleep(2000);
  out.push(['after start', !!document.querySelector('#screen-table.on'), window.__net.view ? window.__net.view.players.length : 'noview']);
  return out;
})()
