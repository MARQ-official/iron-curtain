(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  window.__ic.startGame({ humanChar: 'abe', humanSucc: 'putin', difficulty: 'normal' });
  await sleep(1400);
  return 'ok';
})()
