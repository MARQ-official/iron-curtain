# -*- coding: utf-8 -*-
"""从桌面版 index.html 生成手机横屏版 mobile.html（单一来源，避免两份 DOM 漂移）。"""
import io
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = io.open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()

html = src

# 1) 标题
html = html.replace('<title>铁幕博弈：权柄与暗子 · 数字版</title>',
                    '<title>铁幕博弈：权柄与暗子 · 手机版</title>')

# 2) viewport：锁定横屏、禁用缩放；补 iOS「添加到主屏幕」相关 meta
html = html.replace(
    '<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">',
    '<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">\n'
    '<meta name="apple-mobile-web-app-capable" content="yes">\n'
    '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">\n'
    '<meta name="apple-mobile-web-app-title" content="铁幕博弈">\n'
    '<meta name="mobile-web-app-capable" content="yes">\n'
    '<meta name="theme-color" content="#04090d">')

# 3) 追加手机布局样式
html = html.replace('<link rel="stylesheet" href="css/style.css">',
                    '<link rel="stylesheet" href="css/style.css">\n'
                    '<link rel="stylesheet" href="css/mobile-layout.css">')

# 3.5) 桌面专用的牌桌排版与自适应样式不能在手机上生效
#      （mobile-layout.css 已按 960×432 设计稿排好，再叠桌面规则会撑爆手牌）
html = html.replace('<link rel="stylesheet" href="css/layout-adapt.css">', '')

# 4) 设计稿尺寸 + 手牌间距 + 关闭飞牌动画
config = ('<script>\n'
          '  window.__IC_DW = 960; window.__IC_DH = 432;\n'
          '  window.__IC_STEP = 60; window.__IC_SPAN = 520;\n'
          '  window.__IC_NO_FLY = true; window.__IC_MOBILE = true;\n'
          '</script>\n'
          '<script src="js/engine.js"></script>')
html = html.replace('<script src="js/engine.js"></script>', config)

# 5) 顶栏加“战报”按钮
html = html.replace('<button class="iconbtn" id="btnSound" title="音效">♪</button>',
                    '<button class="iconbtn" id="btnLog" title="战报">战</button>\n'
                    '        <button class="iconbtn" id="btnSound" title="音效">♪</button>')

# 6) 手机专属交互：战报抽屉 / 点技能看说明 / 横屏锁定
extra = '''
<script>
(function () {
  var logBox = document.getElementById('logBox');
  var btn = document.getElementById('btnLog');
  if (btn && logBox) btn.addEventListener('click', function (e) {
    e.stopPropagation();
    logBox.classList.toggle('open');
  });
  var list = document.getElementById('logList');
  if (list) list.addEventListener('click', function (e) { e.stopPropagation(); });

  document.addEventListener('click', function (e) {
    var chip = e.target.closest && e.target.closest('.skill-chip');
    if (chip && window.__showSkillTip) {
      window.__showSkillTip(+chip.dataset.seat, chip);
      e.stopPropagation();
      return;
    }
    if (window.__hideSkillTip) window.__hideSkillTip();
    if (logBox && logBox.classList.contains('open') && !e.target.closest('#logBox') && !e.target.closest('#btnLog')) {
      logBox.classList.remove('open');
    }
  }, true);

  function lock() {
    try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(function () {}); } catch (err) {}
  }
  document.addEventListener('click', lock, { once: true });

  // iOS Safari 不支持屏幕方向锁定，竖屏时用遮罩提示转横屏
  var tip = document.getElementById('rotateHint');
  if (!tip) {
    tip = document.createElement('div');
    tip.id = 'rotateHint';
    tip.style.cssText = 'position:fixed;inset:0;z-index:99999;display:none;flex-direction:column;' +
      'align-items:center;justify-content:center;gap:18px;background:#04090d;color:#bfe9f6;' +
      'font:16px/1.6 -apple-system,sans-serif;text-align:center;padding:24px;';
    tip.innerHTML = '<div style="font-size:46px">📱↻</div>' +
      '<div style="letter-spacing:.16em">请把手机横过来</div>' +
      '<div style="font-size:12px;color:rgba(150,195,210,.6);letter-spacing:.1em">' +
      '横屏游玩 · ROTATE TO LANDSCAPE</div>';
    document.body.appendChild(tip);
  }
  function checkOrientation() {
    var portrait = window.innerHeight > window.innerWidth;
    tip.style.display = portrait ? 'flex' : 'none';
  }
  checkOrientation();
  window.addEventListener('resize', checkOrientation);
  window.addEventListener('orientationchange', function () { setTimeout(checkOrientation, 120); });
})();
</script>
'''
html = html.replace('</body>', extra + '</body>')

io.open(os.path.join(ROOT, 'mobile.html'), 'w', encoding='utf-8').write(html)
print('mobile.html generated', len(html))
