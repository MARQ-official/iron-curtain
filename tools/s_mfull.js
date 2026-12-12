(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const errs = [];
  window.addEventListener('error', e => errs.push(String(e.message)));
  window.__m.startGame('nhairen', 'abe', 'normal');
  await sleep(600);
  const g = window.__m.game;
  const timer = setInterval(() => {
    const sheet = document.querySelector('#mModal.on #mSheet');
    if (sheet) {
      if (sheet.querySelector('.res')) return;
      const ok = sheet.querySelector('[data-ok]');
      if (ok) {
        if (!ok.disabled) { ok.click(); return; }
        const picks = sheet.querySelectorAll('.m-pick:not(.on)');
        if (picks.length) { picks[0].click(); return; }
        return;
      }
      const t = sheet.querySelector('[data-target]');
      if (t) { t.click(); return; }
      const no = sheet.querySelector('[data-no]');
      if (no) { no.click(); return; }
      const close = sheet.querySelector('[data-close]');
      if (close) { close.click(); return; }
      return;
    }
    if (g.over) return;
    if (g.current === 0 && g.phase === 'play' && !g.pending) {
      const cards = Array.from(document.querySelectorAll('#mHand .m-card[data-uid]:not(.dis)'));
      if (cards.length && Math.random() < 0.8) {
        cards[0].click();
        setTimeout(() => {
          const t = document.querySelector('.m-seat.targetable');
          if (t) t.click();
        }, 90);
      } else {
        const b = document.querySelector('#mEndBtn');
        if (b && !b.disabled) b.click();
      }
    }
  }, 500);
  for (let i = 0; i < 70 && !g.over; i++) await sleep(500);
  clearInterval(timer);
  return { over: g.over, turn: g.turn, round: g.round, alive: g.players.filter(p => p.alive).length, winner: g.winner && g.winner.name, errors: errs, res: !!document.querySelector('#mSheet .res') };
})()
