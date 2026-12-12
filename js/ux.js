/* =========================================================================
 * 三国杀式体验增强
 *  - 选中手牌后自动高亮合法目标（TARGET 框 + 连线）
 *  - 目标身上显示“预计效果”徽标（国力 -2 / 血量 -1 / 支持 -1 …）
 *  - 牌与技能飞入屏幕中央展示（类似出牌动画）
 *  - 回合横幅、行动播报、关键结算大字
 *  - 我方回合首个动作给出提示；非法操作给出理由
 *  - 音效按钮可用 / 静音持久化
 * ========================================================================= */
(function () {
  'use strict';
  if (typeof window.IC === 'undefined') return;
  var IC = window.IC, ART = window.ART;

  // ---------------------------------------------------------------- 工具
  function $(s, r) { return (r || document).querySelector(s); }
  function qAll(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function api() { return window.__ic; }

  // ---------------------------------------------------------------- 音效
  var Sfx = (function () {
    var ctx = null, on = true;
    function ensure() {
      if (!on) return null;
      try {
        if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
        if (ctx.state === 'suspended') ctx.resume();
        return ctx;
      } catch (e) { return null; }
    }
    function tone(f, d, type, g, slide) {
      var c = ensure(); if (!c) return;
      var o = c.createOscillator(), gg = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(f, c.currentTime);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, slide), c.currentTime + d);
      gg.gain.setValueAtTime(0.0001, c.currentTime);
      gg.gain.exponentialRampToValueAtTime(g || 0.09, c.currentTime + 0.01);
      gg.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + d);
      o.connect(gg).connect(c.destination);
      o.start(); o.stop(c.currentTime + d + 0.02);
    }
    function noise(d, g, freq) {
      var c = ensure(); if (!c) return;
      var len = Math.floor(c.sampleRate * d), buf = c.createBuffer(1, len, c.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var src = c.createBufferSource(); src.buffer = buf;
      var f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 900;
      var gg = c.createGain(); gg.gain.value = g || 0.08;
      src.connect(f).connect(gg).connect(c.destination); src.start();
    }
    return {
      setOn: function (v) { on = v; },
      isOn: function () { return on; },
      tap: function () { tone(880, 0.05, 'square', 0.025); },
      select: function () { tone(620, 0.08, 'triangle', 0.05, 900); },
      cancel: function () { tone(300, 0.09, 'triangle', 0.05, 200); },
      deny: function () { tone(180, 0.14, 'square', 0.05, 120); },
      card: function () { noise(0.2, 0.07, 1500); tone(230, 0.1, 'triangle', 0.03, 150); },
      place: function () { tone(520, 0.16, 'sine', 0.06, 780); },
      hit: function () { tone(90, 0.26, 'sine', 0.2, 42); noise(0.16, 0.13, 420); },
      heal: function () { tone(520, 0.2, 'sine', 0.06, 800); },
      coin: function () { tone(1180, 0.07, 'square', 0.04); setTimeout(function () { tone(1560, 0.09, 'square', 0.03); }, 60); },
      support: function () { tone(700, 0.12, 'triangle', 0.05, 980); },
      stamp: function () { tone(72, 0.3, 'sine', 0.18, 46); noise(0.1, 0.12, 240); },
      doom: function () { tone(55, 0.85, 'sine', 0.2, 30); },
      win: function () { [523, 659, 784, 1046].forEach(function (f, i) { setTimeout(function () { tone(f, 0.45, 'triangle', 0.06); }, i * 130); }); },
      turn: function () { tone(440, 0.12, 'sine', 0.05, 660); }
    };
  })();

  // ---------------------------------------------------------------- 预计效果
  var RULES_TEXT = {
    war: function (g, caster, tgt) {
      var dmg = g.hasSkill(caster, 'qiongbing') ? 4 : 2;
      var extra = g.hasSkill(caster, 'lianpo') && (caster.killStreak || 0) > 2 ? 1 : 0;
      return { kind: 'pow', text: '国力 -' + (dmg + extra) };
    },
    kill: function (g, caster, tgt) {
      var ch = g.activeChar(tgt);
      if (ch.hp <= 1) return { kind: 'kill', text: '击杀！' };
      return { kind: 'hp', text: '血量 -1' };
    },
    opinion: function (g, caster, tgt) {
      var ch = g.activeChar(tgt);
      if (ch.sup <= 1) return { kind: 'kill', text: '下野' };
      return { kind: 'sup', text: '支持 -1' };
    },
    nuke: function () { return { kind: 'kill', text: '下回合封锁' }; },
    ally: function () { return { kind: 'ally', text: '同盟' }; },
    heal: function () { return { kind: 'heal', text: '血量 +1' }; },
    oil: function () { return { kind: 'heal', text: '国力 +2 · 支持 +1' }; }
  };

  function expected(cardType, caster, target) {
    var g = api() && api().game; if (!g) return null;
    var fn = RULES_TEXT[cardType];
    if (!fn) return null;
    try { return fn(g, caster, target); } catch (e) { return null; }
  }

  // ---------------------------------------------------------------- 样式注入
  var css = [
    '.ic-target-tag{position:absolute;left:50%;bottom:-9px;transform:translateX(-50%) rotate(0deg);z-index:9;',
    'padding:2px 9px;font-size:11px;font-weight:600;letter-spacing:.06em;white-space:nowrap;pointer-events:none;',
    'border:1px solid currentColor;background:rgba(4,10,15,.97);box-shadow:0 2px 14px rgba(0,0,0,.85),0 0 12px currentColor;}',
    '.ic-target-tag.pow{color:#ffd28a}.ic-target-tag.hp{color:#ff8f78}.ic-target-tag.sup{color:#8fe3f2}',
    '.ic-target-tag.kill{color:#ff5a3c;animation:icPulse .7s ease-in-out infinite}',
    '.ic-target-tag.ally{color:#a9e2c4}.ic-target-tag.heal{color:#7fe0a6}',
    '.ic-self-tag{position:absolute;left:50%;bottom:-10px;transform:translateX(-50%);z-index:30;',
    'padding:1px 8px;font-size:10px;border:1px solid currentColor;background:rgba(6,14,20,.95);pointer-events:none;}',
    '@keyframes icPulse{50%{opacity:.45}}',
    '.ic-link{position:absolute;inset:0;pointer-events:none;z-index:8;overflow:visible}',
    '.ic-link{opacity:.5}.ic-link line{stroke-dasharray:4 7;animation:icDash .6s linear infinite}',
    '@keyframes icDash{to{stroke-dashoffset:-12}}',
    /* 出牌展示 */
    '.ic-play-show{position:absolute;left:50%;top:46%;z-index:60;transform:translate(-50%,-50%) scale(.6);opacity:0;',
    'pointer-events:none;text-align:center;transition:opacity .18s ease,transform .28s cubic-bezier(.2,1.1,.3,1);}',
    '.ic-play-show.on{opacity:1;transform:translate(-50%,-50%) scale(1);}',
    '.ic-play-show .ps-card{display:inline-block;box-shadow:0 24px 60px rgba(0,0,0,.8),0 0 0 1px rgba(150,225,245,.6);}',
    '.ic-play-show .ps-name{font-family:var(--f-title);font-size:22px;letter-spacing:.2em;margin-top:6px;',
    'text-shadow:0 0 24px rgba(120,212,232,.6)}',
    '.ic-play-show .ps-sub{font-family:var(--f-num);font-size:9px;letter-spacing:.4em;color:rgba(180,215,225,.7)}',
    /* 行动播报 */
    '.ic-feed{position:absolute;left:50%;top:64px;transform:translateX(-50%);z-index:55;pointer-events:none;',
    'display:flex;flex-direction:column;align-items:center;gap:4px}',
    '.ic-feed .fi{padding:3px 14px;font-size:11px;letter-spacing:.08em;background:rgba(6,16,23,.9);',
    'border-left:2px solid currentColor;color:rgba(228,238,238,.95);animation:icFeed .3s ease,icFeedOut .4s ease 2.4s forwards}',
    '@keyframes icFeed{from{opacity:0;transform:translateY(-6px)}}',
    '@keyframes icFeedOut{to{opacity:0;transform:translateY(-8px)}}',
    /* 大字结算 */
    '.ic-big{position:absolute;left:50%;top:44%;z-index:61;transform:translate(-50%,-50%);pointer-events:none;',
    'font-family:var(--f-title);letter-spacing:.24em;text-shadow:0 0 40px rgba(0,0,0,.9);animation:icBig 1.15s ease forwards}',
    '@keyframes icBig{0%{opacity:0;transform:translate(-50%,-50%) scale(1.6)}',
    '22%{opacity:1;transform:translate(-50%,-50%) scale(1)}70%{opacity:1}100%{opacity:0;transform:translate(-50%,-50%) scale(.96)}}',
    '.ic-big.warn{color:#ffb08a;font-size:44px}.ic-big.good{color:#9ff0c4;font-size:44px}',
    '.ic-big.info{color:#bfe9f6;font-size:34px}',
    /* 回合高亮边框 */
    '.screen.on .seat.active .pcard::before{content:"";position:absolute;inset:-4px;border:1px solid rgba(150,225,245,.55);',
    'box-shadow:0 0 24px rgba(110,215,235,.35);pointer-events:none;z-index:6}',
    /* 手牌可出提示 */
    '.hand .card.playable .c-head{background:linear-gradient(180deg,rgba(52,96,118,.98),rgba(16,38,50,.98))}',
    '.hand .card.playable{box-shadow:0 10px 24px rgba(0,0,0,.55),0 0 0 1px rgba(150,225,245,.35),0 0 18px rgba(90,190,215,.2)}'
  ].join('\n');

  function ensureStyle() {
    if ($('#ic-ux-style')) return;
    var st = document.createElement('style');
    st.id = 'ic-ux-style';
    st.textContent = css;
    document.head.appendChild(st);
  }

  // ---------------------------------------------------------------- 视觉定位
  function screenRect(el) {
    var stage = $('#stage');
    if (!stage || !el) return null;
    var sr = stage.getBoundingClientRect();
    var r = el.getBoundingClientRect();
    if (!sr.width) return null;
    var k = sr.width / stage.offsetWidth || 1;
    return { x: (r.left - sr.left) / k, y: (r.top - sr.top) / k, w: r.width / k, h: r.height / k };
  }

  function seatNode(seat) {
    return seat === 0 ? $('#selfPanel') : $('.seat[data-seat="' + seat + '"]');
  }

  // ---------------------------------------------------------------- 核心：高亮合法目标
  var linksEl = null;   // 连线层只创建一次，之后复用

  function clearTargets() {
    qAll('.ic-target-tag').forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
    qAll('.ic-self-tag').forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
    if (linksEl) linksEl.innerHTML = '';
  }

  function paintTargets() {
    try {
      clearTargets();
      var a = api(); if (!a || !a.game) return;
      var g = a.game, st = a.state, m = st.mode;
      // 手牌可出标记，任何状态下都刷新
      qAll('#handArea .card').forEach(function (el) {
        var uid = el.dataset.uid;
        var c = g.players[0].hand.find(function (x) { return x.uid === uid; });
        var ok = c && g.current === 0 && g.phase === 'play' && g.canPlay(0, uid).ok;
        el.classList.toggle('playable', !!ok);
      });
      if (!m) return;
      paintTargetsInner(g, st, m);
    } catch (err) {
      window.__uxErr = String(err && err.message);
    }
  }

  function paintTargetsInner(g, st, m) {
    var targets = [];
    if (m.kind === 'card') {
      targets = g.validTargets(0, m.uid);
    } else if (m.kind === 'diaocha' || m.kind === 'jiaoyi2' || m.kind === 'yz1') {
      targets = g.players.filter(function (p) { return p.alive && p.seat !== 0; }).map(function (p) { return p.seat; });
    } else if (m.kind === 'yz2') {
      targets = g.players.filter(function (p) { return p.alive && p.seat !== 0 && p.seat !== m.attacker; }).map(function (p) { return p.seat; });
    }

    var card = m.kind === 'card' ? g.players[0].hand.find(function (c) { return c.uid === m.uid; }) : null;
    var playableCard = m.kind === 'card' ? card : (m.kind === 'jiaoyi2' ? g.players[0].hand.find(function (c) { return c.uid === m.card; }) : null);

    if (!targets.length) return;

    // 连线层（复用一个节点，避免反复增删）
    var stage = $('#stage');
    if (!linksEl || !linksEl.parentNode) {
      linksEl = document.createElement('div');
      linksEl.id = 'icLinks';
      linksEl.className = 'ic-link';
      if (stage) stage.appendChild(linksEl);
    }
    var from = null;
    if (playableCard) {
      var handEl = $('#handArea .card[data-uid="' + playableCard.uid + '"]');
      from = screenRect(handEl);
    }
    var svg = '';
    targets.forEach(function (seat) {
      var node = seatNode(seat); if (!node) return;
      var r = screenRect(node); if (!r) return;

      // 预计效果徽标
      var info = m.kind === 'card' ? expected(card.type, g.players[0], g.players[seat]) : null;
      if (info) {
        var tag = document.createElement('div');
        tag.className = 'ic-target-tag ' + info.kind;
        tag.textContent = info.text;
        node.style.position = node.style.position || 'absolute';
        node.appendChild(tag);
      }

      // 选中目标的连线
      if (from) {
        var x1 = from.x + from.w / 2, y1 = from.y + 8;
        var x2 = r.x + r.w / 2, y2 = r.y + r.h / 2;
        var col = m.kind === 'card' && card && (card.type === 'heal' || card.type === 'oil') ? '#7fe0a6' : '#ff9a7a';
        svg += '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + col +
          '" stroke-width="1.5" stroke-opacity=".55"/>';
      }
    });

    // 对自己生效的牌：在角色卡上提示
    if (m.kind === 'card' && card && (card.type === 'heal' || card.type === 'oil')) {
      var selfNode = seatNode(0);
      var info2 = expected(card.type, g.players[0], g.players[0]);
      if (selfNode && info2) {
        var tag2 = document.createElement('div');
        tag2.className = 'ic-self-tag ' + info2.kind;
        tag2.style.color = info2.kind === 'heal' ? '#7fe0a6' : '#ffd28a';
        tag2.textContent = info2.text;
        selfNode.appendChild(tag2);
      }
    }

    if (linksEl) {
      linksEl.innerHTML = svg ? '<svg width="100%" height="100%">' + svg + '</svg>' : '';
    }
  }

  // ---------------------------------------------------------------- 出牌展示
  function showPlay(cardType, caster, targetSeat) {
    var stage = $('#stage'); if (!stage) return;
    var node = document.createElement('div');
    node.className = 'ic-play-show';
    var meta = IC.CARDS[cardType];
    node.innerHTML =
      '<div class="ps-card mini-card" style="width:150px;border-color:' + (meta.accent || '#8fd2e6') + '">' +
        '<div class="mc-art" style="height:96px">' + ART.cardArt(cardType) + '</div>' +
        '<div class="mc-name" style="font-size:14px;padding:6px 0">' + meta.name + '</div>' +
      '</div>' +
      '<div class="ps-name">' + meta.name + '</div>' +
      '<div class="ps-sub">' + meta.en + '</div>';
    stage.appendChild(node);
    requestAnimationFrame(function () { node.classList.add('on'); });
    setTimeout(function () { node.classList.remove('on'); }, 620);
    setTimeout(function () { node.remove(); }, 900);
    Sfx.card();
  }

  function feed(html, color) {
    var stage = $('#stage'); if (!stage) return;
    var box = $('#icFeed');
    if (!box) { box = document.createElement('div'); box.id = 'icFeed'; box.className = 'ic-feed'; stage.appendChild(box); }
    var d = document.createElement('div');
    d.className = 'fi';
    d.style.color = color || 'rgba(122,212,232,.9)';
    d.innerHTML = html;
    box.appendChild(d);
    while (box.children.length > 4) box.removeChild(box.firstChild);
    setTimeout(function () { d.remove(); }, 3000);
  }

  function big(text, kind) {
    var stage = $('#stage'); if (!stage) return;
    var d = document.createElement('div');
    d.className = 'ic-big ' + (kind || 'info');
    d.textContent = text;
    stage.appendChild(d);
    setTimeout(function () { d.remove(); }, 1200);
  }

  // ---------------------------------------------------------------- 包装游戏 API
  var lastTurnSeat = null;

  function wrapStart() {
    var a = api(); if (!a || a._uxWrapped) return;
    a._uxWrapped = true;
    var origStart = a.startGame;
    a.startGame = function (cfg) {
      lastTurnSeat = null;
      ensureStyle();
      // 清掉上一局残留的演出元素
      qAll('.turn-banner, .ic-play-show, .ic-big, .ic-feed, #icLinks').forEach(function (n) {
        if (n.parentNode) n.parentNode.removeChild(n);
      });
      clearTargets();
      var ev = origStart.apply(this, arguments);
      Sfx.setOn(readSoundSetting());
      syncSoundBtn();
      feed('铁幕落下 · 四人入局', 'rgba(200,225,232,.85)');
      return ev;
    };
  }

  function readSoundSetting() {
    try { return localStorage.getItem('ic_sound') !== '0'; } catch (e) { return true; }
  }
  function writeSoundSetting(v) {
    try { localStorage.setItem('ic_sound', v ? '1' : '0'); } catch (e) { }
  }
  function syncSoundBtn() {
    var b = document.getElementById('btnSound');
    if (b) { b.textContent = Sfx.isOn() ? '♪' : '×'; b.style.opacity = Sfx.isOn() ? '' : '.45'; }
  }

  // ---------------------------------------------------------------- 事件监听
  function bindEvents() {
    // 出牌：显示卡牌 + 播报
    document.addEventListener('ic:play', function (e) {
      var d = e.detail || {};
      showPlay(d.card, d.seat, d.target);
      if (d.seat !== 0) {
        var name = d.casterName || ('P' + (d.seat + 1));
        var tname = d.targetName ? ' → ' + d.targetName : '';
        feed('<b style="color:var(--s' + d.seat + ')">' + esc(name) + '</b> 打出「' + esc(IC.CARDS[d.card].name) + '」' + esc(tname), 'rgba(255,210,160,.9)');
      }
    });

    // 回合开始
    document.addEventListener('ic:turn', function (e) {
      var d = e.detail || {};
      clearTargets();
      if (d.seat === 0) {
        big('你的回合', 'info');
        Sfx.turn();
        feed('轮到你了 · 点击手牌出牌，或按空格结束', 'rgba(140,230,250,.95)');
      } else {
        feed('<b style="color:var(--s' + d.seat + ')">' + esc(d.name) + '</b> 的回合', 'rgba(190,215,225,.8)');
      }
      lastTurnSeat = d.seat;
    });

    // 技能发动
    document.addEventListener('ic:skill', function (e) {
      var d = e.detail || {};
      var ch = d.charName || d.skill;
      big(d.label || d.skill, d.seat === 0 ? 'good' : 'warn');
      if (d.seat !== 0) feed('<b style="color:var(--s' + d.seat + ')">' + esc(d.name || '') + '</b> 发动技能 ' + esc(d.label || d.skill), 'rgba(235,220,180,.9)');
    });

    // 伤害 / 回复
    document.addEventListener('ic:hp', function (e) {
      var d = e.detail || {};
      if (d.delta < 0) { Sfx.hit(); if (d.delta <= -2) big('-' + (-d.delta), 'warn'); }
      else Sfx.heal();
    });
    document.addEventListener('ic:power', function (e) {
      var d = e.detail || {};
      if (d.delta > 0) Sfx.coin(); else if (d.delta <= -2) Sfx.support();
      if (d.seat === 0 && d.delta < 0 && (d.value <= 2)) feed('国力告急：只剩 ' + d.value + ' 点，归零即出局', 'rgba(255,150,120,.95)');
    });
    document.addEventListener('ic:support', function (e) {
      var d = e.detail || {};
      if (d.delta < 0) Sfx.support();
      if (d.seat === 0 && d.delta < 0 && d.value <= 1) feed('支持度岌岌可危：归零将下野', 'rgba(255,210,140,.95)');
    });

    // 下野 / 死亡 / 出局
    document.addEventListener('ic:downfall', function (e) {
      var d = e.detail || {};
      big(d.seat === 0 ? '你下野了' : '下野', 'warn');
      Sfx.stamp();
      feed('<b style="color:var(--s' + d.seat + ')">' + esc(d.name) + '</b> 支持度归零，被迫下野', 'rgba(240,205,170,.95)');
    });
    document.addEventListener('ic:succeed', function (e) {
      var d = e.detail || {};
      if (d.seat === 0) big('继任者上台', 'good');
      feed('<b style="color:var(--s' + d.seat + ')">' + esc(d.name) + '</b> 的政治钟摆转动：' + esc(d.charName || '') + ' 上台', 'rgba(185,235,245,.95)');
    });
    // 技能挡住了扣减：给玩家明确反馈（如大帝【独霸】支持度压到下限）
    document.addEventListener('ic:blocked', function (e) {
      var d = e.detail || {};
      if (d.reason === 'duba') feed('【独霸】支持度已到下限，扣减无效', 'rgba(255,210,140,.95)');
    });

    document.addEventListener('ic:eliminate', function (e) {
      var d = e.detail || {};
      Sfx.doom();
      big(d.seat === 0 ? '你已出局' : '出局', 'warn');
    });

    // 每次渲染后刷新“可出牌”标记与目标高亮
    document.addEventListener('ic:render', function () { paintTargets(); });

    // 点击空白取消选择
    document.addEventListener('contextmenu', function (ev) {
      var a = api();
      if (a && a.state.mode) { ev.preventDefault(); clearTargets(); }
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') clearTargets();
    });
  }

  // ---------------------------------------------------------------- 声音按钮
  function bindSoundBtn() {
    var b = document.getElementById('btnSound');
    if (!b || b.dataset.ux) return;
    b.dataset.ux = '1';
    Sfx.setOn(readSoundSetting());
    syncSoundBtn();
    b.addEventListener('click', function (ev) {
      ev.stopPropagation();
      Sfx.setOn(!Sfx.isOn());
      writeSoundSetting(Sfx.isOn());
      syncSoundBtn();
      if (Sfx.isOn()) Sfx.tap();
    }, true);
  }

  // ---------------------------------------------------------------- 启动
  function boot() {
    ensureStyle();
    wrapStart();
    bindEvents();
    bindSoundBtn();
    // 主菜单与选角时也保持样式
    var a = api();
    if (a) {
      // 点击选角卡片时给点反馈
      document.addEventListener('click', function (ev) {
        var t = ev.target;
        if (t && t.closest && (t.closest('.draft-card') || t.closest('.btn') || t.closest('.card') || t.closest('.seat'))) {
          if (!t.closest('.skill-btn')) Sfx.tap();
        }
      }, true);
    }
    window.__icUX = { Sfx: Sfx, paintTargets: paintTargets, clearTargets: clearTargets, feed: feed, big: big, showPlay: showPlay };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
