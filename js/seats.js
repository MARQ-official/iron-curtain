/* =========================================================================
 * 座位布局：支持 2–5 人
 *   2 人：对手在对面上方
 *   3 人：上 / 左 / 右 中的 上 + 左 + 右（左右各一，上方一）
 *   4 人：经典四面
 *   5 人：上、左上、右上、左、右
 * 由 net.js 在收到服务器座位数后设置 body[data-seats]，其余由 CSS 处理
 * ========================================================================= */
(function () {
  'use strict';
  var css = [
    /* 5 人：上方中间缩减，补左上/右上两个 */
    'body[data-seats="5"] .seat.s1{left:12px;top:calc(var(--ic-top-gap) + 230px)}',
    'body[data-seats="5"] .seat.s3{right:12px;top:calc(var(--ic-top-gap) + 230px)}',
    'body[data-seats="5"] .seat.s2{left:calc(50% - 300px);top:calc(var(--ic-top-gap) - 54px)}',
    'body[data-seats="5"] .seat.s4{right:calc(50% - 300px);top:calc(var(--ic-top-gap) - 54px);transform:none}',
    'body[data-seats="5"] .seat.s4 .pcard{transform-origin:50% 0}',
    /* 3 人：只有上方 + 左右（第二座移到右上） */
    'body[data-seats="3"] .seat.s2{left:calc(50% + 120px);top:calc(var(--ic-top-gap) - 54px)}',
    'body[data-seats="3"] .seat.s1{top:calc(var(--ic-top-gap) + 150px)}',
    /* 2 人：只有上方一席，居中放大一点 */
    'body[data-seats="2"] .seat.s2{left:50%;top:calc(var(--ic-top-gap) + 30px)}',
    'body[data-seats="2"] .seat.s2 .pcard{transform:scale(1.18);transform-origin:50% 0}',
    'body[data-seats="2"] .seat.s2 .ic-target-tag{bottom:-28px}',
    /* 新座位（第 5 席） */
    '.seat.s4{position:absolute;width:var(--seat-w,240px)}'
  ].join('\n');

  function style() {
    if (document.getElementById('ic-seats-style')) return;
    var st = document.createElement('style');
    st.id = 'ic-seats-style';
    st.textContent = css;
    document.head.appendChild(st);
  }

  // 保证 #seats 里存在 4 个对手座位 div（s1..s4）
  function ensureSeatEls() {
    var box = document.getElementById('seats');
    if (!box) return;
    for (var seat = 1; seat <= 4; seat++) {
      if (!box.querySelector('.seat[data-seat="' + seat + '"]')) {
        var d = document.createElement('div');
        d.className = 'seat s' + seat + ' hidden';
        d.dataset.seat = String(seat);
        d.style.display = 'none';
        box.appendChild(d);
      }
    }
  }

  // 按人数显示/隐藏座位
  function applySeatCount(n) {
    style();
    ensureSeatEls();
    var count = Math.max(2, Math.min(5, n || 4));
    document.body.setAttribute('data-seats', String(count));
    for (var seat = 1; seat <= 4; seat++) {
      var el = document.querySelector('.seat[data-seat="' + seat + '"]');
      if (!el) continue;
      var show = seat < count;
      el.style.display = show ? '' : 'none';
      el.classList.toggle('hidden', !show);
    }
  }

  window.__applySeatCount = applySeatCount;
  document.addEventListener('DOMContentLoaded', function () { ensureSeatEls(); applySeatCount(4); });
  window.addEventListener('load', function () { ensureSeatEls(); });
})();
