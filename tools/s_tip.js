(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  window.__ic.startGame({ humanChar: 'abe', humanSucc: 'putin', difficulty: 'normal' });
  await sleep(1100);
  const chip = document.querySelector('.seat[data-seat="1"] .skill-chip');
  chip.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
  await sleep(500);
  const tip = document.querySelector('#skillTip');
  return { on: tip.classList.contains('on'), text: tip.innerText.replace(/\s+/g, ' ').slice(0, 160) };
})()
