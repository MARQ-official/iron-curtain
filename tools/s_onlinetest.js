(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const out = {};

  // 打开联机大厅
  document.getElementById('btnOnline').click();
  await sleep(1200);

  out.serverFieldExists = !!document.getElementById('icnServer');
  out.serverFieldValue = document.getElementById('icnServer') ? document.getElementById('icnServer').value : null;
  out.statusBefore = document.getElementById('icnStatus') ? document.getElementById('icnStatus').textContent : null;

  // 填昵称并创建房间
  const name = document.getElementById('icnName');
  if (name) name.value = '测试员';
  document.getElementById('icnCreate').click();
  await sleep(1500);

  out.statusAfter = document.getElementById('icnStatus') ? document.getElementById('icnStatus').textContent : null;
  out.err = document.getElementById('icnErr') ? document.getElementById('icnErr').textContent : null;

  // 房间码会出现在大厅标题/区域里
  const panel = document.querySelector('.icn-panel');
  out.panelText = panel ? panel.innerText.replace(/\s+/g, ' ').slice(0, 260) : null;

  return out;
})()
