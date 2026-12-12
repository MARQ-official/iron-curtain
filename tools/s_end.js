(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const errs = [];
  window.addEventListener('error', e => errs.push(String(e.message) + ' @' + (e.filename || '') + ':' + e.lineno));
  window.__ic.state.fast = true;
  window.__ic.startGame({ humanChar: 'yoon', humanSucc: 'abe', difficulty: 'normal' });
  await sleep(600);
  const g = window.__ic.game;
  const tick = setInterval(() => {
    const layer = document.querySelector('#modalLayer.on');
    if (layer) {
      const box = layer.querySelector('.modal');
      if (box && box.querySelector('.result')) return;
      const ok = box && box.querySelector('[data-ok]');
      if (ok) {
        if (!ok.disabled) { ok.click(); return; }
        if (!box.dataset.picked) {
          const need = box.querySelector('#pickCount') ? parseInt(box.querySelector('#pickCount').textContent.split('/')[1]) : 2;
          Array.from(box.querySelectorAll('.pick-card:not(.on)')).slice(0, need).forEach(p => p.click());
          box.dataset.picked = '1';
          return;
        }
        const tg = box.querySelector('#msTargets .target-btn');
        if (tg && !box.dataset.tg) { tg.click(); box.dataset.tg = '1'; return; }
        return;
      }
      const no = box && box.querySelector('[data-no]');
      if (no) { no.click(); return; }
      return;
    }
    if (g.over) return;
    if (g.current === 0 && g.phase === 'play' && !g.pending) {
      const cards = Array.from(document.querySelectorAll('#handArea .card:not(.dis)'));
      if (cards.length) {
        cards[0].click();
        setTimeout(() => {
          const t = document.querySelector('.seat.targetable');
          if (t) t.click();
        }, 60);
      } else {
        const b = document.querySelector('#btnEnd');
        if (b && !b.disabled) b.click();
      }
    }
  }, 220);
  for (let i = 0; i < 240 && !g.over; i++) await sleep(250);
  await sleep(500);
  clearInterval(tick);
  const result = document.querySelector('.result');
  return {
    over: g.over, turn: g.turn, round: g.round, winner: g.winner && g.winner.name,
    humanAlive: g.players[0].alive, errors: errs,
    resultShown: !!result, resultText: result ? result.innerText.replace(/\s+/g, ' ').slice(0, 120) : null
  };
})()
