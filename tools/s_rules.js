(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  document.querySelector('[data-act="rules"]').click();
  await sleep(500);
  const layer = document.querySelector('#modalLayer');
  return {
    on: layer.classList.contains('on'),
    display: getComputedStyle(layer).display,
    modalH: layer.querySelector('.modal') ? layer.querySelector('.modal').offsetHeight : 0
  };
})()
