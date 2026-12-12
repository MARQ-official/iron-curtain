(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  document.querySelector('[data-act="draft"]').click();
  await sleep(900);
  return { screen: Array.from(document.querySelectorAll('.screen.on')).map(s => s.id) };
})()
