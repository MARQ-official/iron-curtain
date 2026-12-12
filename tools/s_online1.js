(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const errs = [];
  window.addEventListener('error', e => errs.push(String(e.message)));
  // 进入主菜单 → 联机
  document.querySelector('#btnOnline').click();
  await sleep(800);
  const layer = document.querySelector('#icnLayer');
  const opened = !!layer && layer.classList.contains('on');
  // 填昵称并建房
  const nameEl = document.querySelector('#icnName');
  if (nameEl) nameEl.value = '测试房主';
  const create = document.querySelector('#icnCreate');
  if (create) create.click();
  await sleep(1200);
  const lobbyText = layer ? layer.innerText.replace(/\s+/g, ' ').slice(0, 220) : '';
  return { opened, lobbyText, errs, online: !!(window.__net && window.__net.online), code: window.__net && window.__net.code };
})()
