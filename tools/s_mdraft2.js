(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  document.querySelector('[data-act="draft"]').click();
  await sleep(400);
  const card = document.querySelector('#draftGrid .draft-card[data-char="abe"]');
  card && card.click();
  await sleep(250);
  const card2 = document.querySelector('#draftGrid .draft-card[data-char="putin"]');
  card2 && card2.click();
  await sleep(350);
  return { starter: window.__ic.state.draft.starter, succ: window.__ic.state.draft.succ, enter: document.querySelector('#btnEnter').disabled };
})()
