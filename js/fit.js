/* =========================================================================
 * 自适应铺满（电脑 / 手机 / 单文件版共用）
 *
 * 规则：
 *  1. 以高度为基准缩放，舞台宽度 = 屏幕宽 ÷ 缩放比（写入 --ic-w）
 *     插件里右侧元素用 right: 定位、手牌用左右拉伸，所以会自然贴住屏幕两边
 *  2. 比例过窄（窄于约 4:3.2）或过宽（宽于约 32:9）时，改用居中 + 留边，
 *     避免把桌面压扁 / 拉到失真；留边用游戏自身底色填充，不出现硬黑边
 *  3. 手牌区高度随屏高变化，并预留底部空间，避免卡牌被屏幕底边切掉
 * ========================================================================= */
(function () {
  'use strict';

  var DW = window.__IC_DW || 1600;
  var DH = window.__IC_DH || 900;
  var MIN_RATIO = 0.85;   // 舞台最窄 = 设计宽的 85%（约 4:3.2）
  var MAX_RATIO = 1.60;   // 舞台最宽 = 设计宽的 160%（约 32:9）

  function stageEl() { return document.getElementById('stage'); }

  function apply() {
    var el = stageEl();
    if (!el) return;
    var vw = Math.max(240, window.innerWidth);
    var vh = Math.max(150, window.innerHeight);

    // 以高为准
    var s = vh / DH;
    var designW = vw / s;

    // 比例过窄 → 以宽度为准，上下居中留边
    if (designW < DW * MIN_RATIO) {
      designW = DW * MIN_RATIO;
      s = vw / designW;
    } else if (designW > DW * MAX_RATIO) {
      // 比例极宽（带鱼屏）→ 限制拉伸，左右居中留边
      designW = DW * MAX_RATIO;
      s = vw / designW;
    }

    var stageH = DH * s;
    var top = Math.max(0, Math.round((vh - stageH) / 2));

    el.style.width = designW.toFixed(2) + 'px';
    el.style.height = DH + 'px';
    el.style.left = '0px';
    el.style.top = top + 'px';
    el.style.margin = '0';
    el.style.transformOrigin = '0 0';
    el.style.setProperty('transform', 'scale(' + s + ')', 'important');

    var root = document.documentElement;
    root.style.setProperty('--ic-w', designW.toFixed(2) + 'px');
    // 手牌区高度：随屏高微调（设计坐标）
    var handH = Math.round(Math.max(200, Math.min(250, DH * 0.27)));
    root.style.setProperty('--ic-hand-h', handH + 'px');

    // 留边处用游戏底色填充，视觉上不出现硬黑边
    var bg = '#04090d';
    root.style.background = bg;
    document.body.style.background = bg;
    document.body.style.overflow = 'hidden';
    window.__IC_SCALE = s;
  }

  function fit() {
    try {
      apply();
    } catch (e) {
      var el = stageEl();
      if (!el) return;
      var s = window.innerHeight / DH;
      el.style.transformOrigin = '0 0';
      el.style.setProperty('transform', 'scale(' + s + ')', 'important');
    }
  }

  var lastW = -1, lastH = -1;
  function onResize() {
    var w = window.innerWidth, h = window.innerHeight;
    if (w === lastW && h === lastH) return;
    lastW = w; lastH = h;
    fit();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fit);
  setTimeout(fit, 0);
  setTimeout(fit, 250);
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', function () {
    setTimeout(fit, 60);
    setTimeout(fit, 320);
  });

  window.__icFit = fit;
  window.__icLayout = apply;
})();
