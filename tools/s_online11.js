(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  document.querySelector('#btnOnline').click();
  await sleep(600);
  document.querySelector('#icnName').value = 'T1';
  document.getElementById('icnCreate').click();
  await sleep(1500);
  // 完全按用户操作：点卡 + 等待
  const pick = (id) => {
    const c = document.querySelector('#icnPick .m-dcard[data-char="' + id + '"]');
    if (!c) return 'no-card';
    const r = c.getBoundingClientRect();
    const ev = new MouseEvent('click', { bubbles: true, cancelable: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 });
    c.dispatchEvent(ev);
    return 'clicked';
  };
  const a = pick('abe');
  await sleep(900);
  const s1 = window.__net.state ? window.__net.state.seats.map((s) => s.char || '-').join(',') : 'nostate';
  const b = pick('putin');
  await sleep(900);
  const s2 = window.__net.state ? window.__net.state.seats.map((s) => (s.char || '-') + '/' + (s.succ || '-')).join(',') : 'nostate';
  return { a, b, s1, s2, layerTitle: document.querySelector('#icnLayer .icn-head') ? document.querySelector('#icnLayer .icn-head').innerText.replace(/\s+/g, ' ') : null };
})()
