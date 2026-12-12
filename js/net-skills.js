/* =========================================================================
 * 联机技能接线：把【交谊】【调查】【引战】三步式流程接到 net.js
 *  - 交谊：选手牌 → 选玩家 → 服务端执行
 *  - 调查：选玩家 → 服务端随机掀底牌并在战报公布
 *  - 引战：选开战方 → 选被打方 → 服务端消耗 1 国力
 * 联机下 state.mode 复用 ui.js 已有的 kind：jiaoyi1 / jiaoyi2 / diaocha / yz1 / yz2
 * ========================================================================= */
(function () {
  'use strict';
  if (typeof window.IC === 'undefined') return;
  var IC = window.IC;

  function $(s, r) { return (r || document).querySelector(s); }
  function qAll(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function api() { return window.__ic; }
  function net() { return window.__net; }
  function toast(msg, kind) {
    var layer = $('#toastLayer');
    if (!layer) return;
    var d = document.createElement('div');
    d.className = 'toast' + (kind ? ' ' + kind : '');
    d.textContent = msg;
    layer.appendChild(d);
    setTimeout(function () { d.remove(); }, 2600);
  }
  function send(obj) {
    var n = net();
    if (n && n.ws && n.ws.readyState === 1) n.ws.send(JSON.stringify(obj));
  }
  function online() {
    var n = net();
    return !!(n && n.view && !n.view.over);
  }
  function mySeat() {
    var n = net();
    return n ? n.seat : 0;
  }
  function view() {
    var n = net();
    return n ? n.view : null;
  }
  function refresh() {
    var a = api();
    if (a && a.render) { try { a.render(); } catch (e) { } }
    if (window.__icUX && window.__icUX.paintTargets) { try { window.__icUX.paintTargets(); } catch (e) { } }
  }
  function setMode(mode) {
    var a = api();
    if (!a) return;
    a.state.mode = mode;
    refresh();
  }
  function hint(text) {
    var bar = $('#hintBar');
    if (!bar) return;
    if (!text) { bar.classList.remove('on'); return; }
    bar.innerHTML = '<span>' + text + '</span>';
    bar.classList.add('on');
  }

  // 技能按钮点击拦截：联机时走本流程，不交给本地引擎
  document.addEventListener('click', function (ev) {
    if (!online()) return;
    var el = ev.target;
    if (!el || !el.closest) return;
    var btn = el.closest('.skill-btn.usable');
    if (!btn) return;
    var skill = btn.dataset.skill;
    if (skill !== 'jiaoyi' && skill !== 'diaocha' && skill !== 'yinzhan') return;
    ev.stopPropagation();
    ev.preventDefault();
    if (skill === 'jiaoyi') {
      setMode({ kind: 'jiaoyi1' });
      hint('【交谊】选择要交出的一张手牌');
    } else if (skill === 'diaocha') {
      setMode({ kind: 'diaocha' });
      hint('【调查】选择要调查的玩家');
    } else if (skill === 'yinzhan') {
      setMode({ kind: 'yz1' });
      hint('【引战】选择开战方（消耗 1 点国力）');
    }
  }, true);

  // 手牌点击：交谊第一步
  document.addEventListener('click', function (ev) {
    if (!online()) return;
    var el = ev.target;
    if (!el || !el.closest) return;
    var card = el.closest('#handArea .card[data-uid]');
    if (!card) return;
    var a = api();
    if (!a || !a.state.mode || a.state.mode.kind !== 'jiaoyi1') return;
    ev.stopPropagation();
    ev.preventDefault();
    setMode({ kind: 'jiaoyi2', card: card.dataset.uid });
    hint('【交谊】选择接收这张手牌的玩家');
  }, true);

  // 座位点击：交谊第二步 / 调查 / 引战两步
  document.addEventListener('click', function (ev) {
    if (!online()) return;
    var el = ev.target;
    if (!el || !el.closest) return;
    var seatEl = el.closest('.seat[data-seat]');
    if (!seatEl) return;
    var a = api();
    var m = a && a.state.mode;
    if (!m) return;
    var seat = Number(seatEl.dataset.seat);
    if (m.kind === 'jiaoyi2') {
      ev.stopPropagation();
      ev.preventDefault();
      send({ t: 'skill', skill: 'jiaoyi', arg: { card: m.card, target: seat } });
      setMode(null);
      hint(null);
      toast('手牌已交出', 'ok');
    } else if (m.kind === 'diaocha') {
      ev.stopPropagation();
      ev.preventDefault();
      send({ t: 'skill', skill: 'diaocha', arg: { target: seat } });
      setMode(null);
      hint(null);
    } else if (m.kind === 'yz1') {
      ev.stopPropagation();
      ev.preventDefault();
      setMode({ kind: 'yz2', attacker: seat });
      hint('【引战】选择被打击的目标');
    } else if (m.kind === 'yz2') {
      ev.stopPropagation();
      ev.preventDefault();
      if (seat === m.attacker) { toast('被打击方不能与开战方相同', 'warn'); return; }
      send({ t: 'skill', skill: 'yinzhan', arg: { attacker: m.attacker, victim: seat } });
      setMode(null);
      hint(null);
    }
  }, true);

  // ESC / 右键取消
  document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Escape') return;
    if (!online()) return;
    var a = api();
    if (a && a.state.mode) { setMode(null); hint(null); }
  });
  document.addEventListener('contextmenu', function (ev) {
    if (!online()) return;
    var a = api();
    if (a && a.state.mode) { ev.preventDefault(); setMode(null); hint(null); }
  });

  // 联机时本地引擎不可用：给技能按钮正确的高亮状态
  var origRender = null;
  function patchRender() {
    var a = api();
    if (!a || origRender) return;
    origRender = a.render;
    a.render = function () {
      try { syncSkillButtons(); } catch (e) { }
      return origRender.apply(this, arguments);
    };
  }
  function syncSkillButtons() {
    if (!online()) return;
    var v = view();
    if (!v) return;
    var me = v.players[mySeat()];
    if (!me) return;
    var mine = v.current === mySeat() && v.phase === 'play' && !v.pending && !v.over;
    qAll('.self-skills .skill-btn').forEach(function (btn) {
      var id = btn.dataset.skill;
      var usable = false;
      if (mine) {
        if (id === 'jiaoyi') usable = !me.jiaoyiUsed && v.hand.length > 0;
        else if (id === 'diaocha') usable = !me.diaochaUsed && v.players.some(function (p) { return p.alive && p.seat !== mySeat() && p.handCount > 0; });
        else if (id === 'yinzhan') usable = me.power > 0;
        else if (id === 'jieyan') usable = !me.jieyanUsed;
        else if (id === 'gaige') usable = !me.gaigeUsed;
        else if (id === 'kaifang') usable = !me.kaifangUsed;
      }
      var used = (id === 'jieyan' && me.jieyanUsed) || (id === 'gaige' && me.gaigeUsed);
      btn.classList.toggle('usable', usable);
      btn.classList.toggle('used', used);
      if (usable) btn.removeAttribute('disabled'); else btn.setAttribute('disabled', 'disabled');
    });
  }

  function boot() {
    patchRender();
    // 服务器每推一次状态，刷新技能按钮
    document.addEventListener('ic:render', function () { try { syncSkillButtons(); } catch (e) { } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.__icSkillNet = { online: online, mySeat: mySeat, view: view };
})();
