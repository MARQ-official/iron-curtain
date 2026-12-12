(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  document.querySelector('[data-act="draft"]').click();
  await sleep(400);
  document.querySelector('.m-dcard[data-char="netanyahu"]').click();
  await sleep(300);
  document.querySelector('.m-dcard[data-char="nhairen"]').click();
  await sleep(400);
  return { starter: window.__m.state.draft.starter, succ: window.__m.state.draft.succ, disabled: document.querySelector('#mEnter').disabled };
})()
