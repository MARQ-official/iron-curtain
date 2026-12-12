(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const out = { url: location.href, protocol: location.protocol, host: location.host };
  document.getElementById('btnOnline').click();
  await sleep(1800);
  out.summary = document.getElementById('icnServerBox')
    ? document.getElementById('icnServerBox').querySelector('summary').textContent.trim() : null;
  out.status = document.getElementById('icnStatus') ? document.getElementById('icnStatus').textContent : null;
  // 建房，验证真的能连
  document.getElementById('icnName').value = '房主';
  document.getElementById('icnCreate').click();
  await sleep(2000);
  const panel = document.querySelector('.icn-panel');
  out.panel = panel ? panel.innerText.replace(/\s+/g, ' ').slice(0, 70) : null;
  out.roomOk = out.panel ? /ROOM CODE/.test(out.panel) : false;
  return out;
})()
