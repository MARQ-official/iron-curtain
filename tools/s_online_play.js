(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const errs = [];
  window.addEventListener('error', e => errs.push(String(e.message)));
  document.querySelector('#btnOnline').click();
  await sleep(500);
  document.querySelector('#icnName').value = 'TC';
  document.getElementById('icnCreate').click();
  await sleep(1400);
  document.querySelector('#icnPick .m-dcard[data-char="abe"]').click();
  await sleep(700);
  document.querySelector('#icnPick .m-dcard[data-char="putin"]').click();
  await sleep(700);
  document.getElementById('icnStart').click();
  await sleep(2600);

  // 等到我的出牌阶段
  for (let i = 0; i < 40; i++) {
    const v = window.__net.view;
    if (v && v.current === window.__net.seat && v.phase === 'play' && !v.pending) break;
    await sleep(400);
  }
  const v0 = window.__net.view;
  const mySeat = window.__net.seat;
  const beforeHand = v0.hand.length;
  const beforeDiscard = v0.discard;
  // 挑一张对自己有效的牌（疗养/石油），否则挑战争打别人
  const selfCard = v0.hand.find(c => c.type === 'heal' || c.type === 'oil');
  const card = selfCard || v0.hand.find(c => c.type === 'war') || v0.hand[0];
  const isSelf = card.type === 'heal' || card.type === 'oil';
  // 点手牌
  const cardEl = document.querySelector('#handArea .card[data-uid="' + card.uid + '"]');
  if (!cardEl) return { error: '手牌元素没找到', card, hand: beforeHand };
  cardEl.click();
  await sleep(300);
  const tags = document.querySelectorAll('.ic-target-tag').length;
  let targetSeat = mySeat;
  if (!isSelf) {
    const tgtEl = document.querySelector('.seat.targetable') || document.querySelector('.seat[data-seat="' + (mySeat === 0 ? 1 : 0) + '"]');
    targetSeat = Number(tgtEl.dataset.seat);
    tgtEl.click();
  } else {
    // 自疗牌：单目标自动出牌
    if (document.querySelector('#handArea .card.sel')) {
      document.querySelector('#handArea .card.sel').click();
    }
  }
  await sleep(1200);
  const v1 = window.__net.view;
  return {
    mySeat, played: card.type, isSelf, targetSeat, tags,
    beforeHand, afterHand: v1.hand.length,
    beforeDiscard, afterDiscard: v1.discard,
    errors: errs.slice(0, 3),
    netErr: window.__netErr || null
  };
})()
