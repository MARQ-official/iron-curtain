(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const out = {};

  // 1) 首次打开（相当于 APK 里什么都没配）
  document.getElementById('btnOnline').click();
  await sleep(1500);
  out.status1 = document.getElementById('icnStatus') ? document.getElementById('icnStatus').textContent : null;
  out.fieldExists = !!document.getElementById('icnServer');

  // 2) 在「服务器」里填地址并保存
  const srv = document.getElementById('icnServer');
  srv.value = '127.0.0.1:8099';
  srv.dispatchEvent(new Event('change'));
  out.status2 = document.getElementById('icnStatus').textContent;
  out.saved = (function () { try { return localStorage.getItem('ic_ws'); } catch (e) { return 'ERR:' + e.message; } })();

  // 3) 关掉大厅重新打开，应该自动用保存的地址连上
  const x = document.querySelector('.icn-x');
  if (x) x.click();
  await sleep(400);
  document.getElementById('btnOnline').click();
  await sleep(2000);
  out.status3 = document.getElementById('icnStatus') ? document.getElementById('icnStatus').textContent : null;
  out.fieldValue = document.getElementById('icnServer') ? document.getElementById('icnServer').value : null;

  // 4) 直接建房，验证真的连上了
  document.getElementById('icnCreate').click();
  await sleep(1800);
  const panel = document.querySelector('.icn-panel');
  out.panelText = panel ? panel.innerText.replace(/\s+/g, ' ').slice(0, 120) : null;
  out.connected = out.panelText ? /ROOM CODE/.test(out.panelText) : false;

  return out;
})()
