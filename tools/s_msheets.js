(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  document.querySelector('[data-act="rules"]').click();
  await sleep(400);
  const rules = document.querySelector('#mSheet').innerText.length;
  document.querySelector('#mSheet [data-close]').click();
  await sleep(300);
  window.__m.startGame('yoon', 'abe', 'normal');
  await sleep(900);
  document.querySelector('.m-seat[data-seat="2"] .skill-chip').click();
  await sleep(400);
  const info = document.querySelector('#mSheet').innerText.replace(/\s+/g, ' ').slice(0, 120);
  document.querySelector('#mSheet [data-close]').click();
  await sleep(200);
  // 交谊流程（安倍没有交谊则跳过）
  const chip = document.querySelector('.m-seat[data-seat="1"] .skill-chip');
  return { rulesLen: rules, info, seat1Chip: !!chip };
})()
