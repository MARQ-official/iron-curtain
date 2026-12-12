(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const errs = [];
  window.addEventListener('error', e => errs.push(String(e.message)));
  window.__ic.startGame({ humanChar: 'biden', humanSucc: 'abe', difficulty: 'hard' });
  await sleep(900);
  const g = window.__ic.game;
  const tick = setInterval(() => {
    const layer = document.querySelector('#modalLayer.on');
    const box = layer && layer.querySelector('.modal');
    if (layer) {
      if (layer.querySelector('.result')) return; // 结束，停手
      const ok = layer.querySelector('[data-ok]');
      if (ok) {
        if (ok.disabled) {
          // 弃牌 / 谋算：先点选需要的卡
          const picks = Array.from(layer.querySelectorAll('.pick-card:not(.on)'));
          const cnt = layer.querySelector('#pickCount');
          const need = cnt ? parseInt(cnt.textContent.split('/')[1]) : 2;
          if (!box.dataset.picked) {
            picks.slice(0, need).forEach(p => p.click());
            box.dataset.picked = '1';
            return;
          }
          const tg = layer.querySelector('#msTargets .target-btn');
          if (tg && !box.dataset.tg) { tg.click(); box.dataset.tg = '1'; return; }
          if (!ok.disabled) ok.click();
          return;
        }
        ok.click();
        return;
      }
      const no = layer.querySelector('[data-no]');
      if (no) { no.click(); return; }
      return;
    }
    if (g.over) return;
    if (g.current === 0 && g.phase === 'play' && !g.pending) {
      // 偶尔出牌：点击第一张可用的牌，否则结束回合
      const cards = Array.from(document.querySelectorAll('#handArea .card:not(.dis)'));
      if (cards.length && Math.random() < 0.75) {
        cards[0].click();
        setTimeout(() => {
          const t = document.querySelector('.seat.targetable') || document.querySelector('#selfPanel.targetable');
          if (t) t.click();
        }, 120);
      } else {
        const b = document.querySelector('#btnEnd');
        if (b && !b.disabled) b.click();
      }
    }
  }, 700);
  for (let i = 0; i < 80 && !g.over; i++) await sleep(700);
  clearInterval(tick);
  return {
    over: g.over, turn: g.turn, round: g.round, alive: g.players.filter(p => p.alive).length,
    winner: g.winner && g.winner.name, errors: errs,
    logs: g.logs.slice(-5).map(l => l.html.replace(/<[^>]+>/g, ''))
  };
})()
