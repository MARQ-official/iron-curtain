(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  window.__m.startGame('abe', 'putin', 'normal');
  await sleep(1000);
  const bars = document.querySelector('.mself-bars');
  const bar = bars && bars.querySelector('.ms-bar');
  const seatBars = document.querySelector('.m-seat .ms-bars');
  return {
    selfBars: bars ? bars.getBoundingClientRect().toJSON() : null,
    bar: bar ? bar.getBoundingClientRect().toJSON() : null,
    barCS: bar ? getComputedStyle(bar).width : null,
    selfBarsCS: bars ? getComputedStyle(bars).width : null,
    seatBars: seatBars ? seatBars.getBoundingClientRect().toJSON() : null
  };
})()
