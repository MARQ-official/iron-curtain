/* =========================================================================
 * 铁幕博弈 · 界面与交互
 * ========================================================================= */
(function () {
  'use strict';
  const IC = window.IC, ART = window.ART;
  const q1 = (s, r) => (r || document).querySelector(s);
  const qAll = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const stage = q1('#stage');
  const DW = window.__IC_DW || 1600;
  const DH = window.__IC_DH || 900;
  const STEP_MAX = window.__IC_STEP || 112;
  const SPAN = window.__IC_SPAN || 900;
  const NO_FLY = !!window.__IC_NO_FLY;
  const state = {
    game: null,
    draft: { starter: null, succ: null, diff: 'normal' },
    mode: null,
    timer: null,
    logCursor: 0,
    sound: localStorage.getItem('ic_sound') !== '0',
    lastDiscard: null,
    busy: false
  };

  // ------------------------------------------------------------------ 舞台
  // fit.js 负责全视口铺满；这里只保留一个兜底，防止未加载 fit.js 时画面错位
  function fit() {
    if (window.__icFit) return;
    const s = Math.min(window.innerWidth / DW, window.innerHeight / DH);
    stage.style.transform = 'translate(-50%,-50%) scale(' + s + ')';
  }
  window.addEventListener('resize', fit);
  fit();

  function showScreen(id) {
    qAll('.screen').forEach(s => s.classList.toggle('on', s.id === 'screen-' + id));
  }

  // ------------------------------------------------------------------ 音效
  let actx = null;
  const Sfx = {
    ensure() {
      if (!state.sound) return null;
      if (!actx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        actx = new AC();
      }
      if (actx.state === 'suspended') actx.resume();
      return actx;
    },
    tone(freq, dur, type, gain, slide) {
      const c = this.ensure(); if (!c) return;
      const o = c.createOscillator(), g = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, c.currentTime);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, slide), c.currentTime + dur);
      g.gain.setValueAtTime(0.0001, c.currentTime);
      g.gain.exponentialRampToValueAtTime(gain || 0.12, c.currentTime + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
      o.connect(g).connect(c.destination);
      o.start(); o.stop(c.currentTime + dur + 0.02);
    },
    noise(dur, gain, freq, q) {
      const c = this.ensure(); if (!c) return;
      const len = Math.floor(c.sampleRate * dur);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource(); src.buffer = buf;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 900; f.Q.value = q || 0.8;
      const g = c.createGain(); g.gain.value = gain || 0.1;
      src.connect(f).connect(g).connect(c.destination); src.start();
    },
    click() { this.tone(880, 0.05, 'square', 0.03); },
    card() { this.noise(0.22, 0.09, 1600, 1.2); this.tone(220, 0.12, 'triangle', 0.03, 120); },
    hit() { this.tone(90, 0.28, 'sine', 0.22, 40); this.noise(0.18, 0.14, 400, 0.7); },
    heal() { this.tone(520, 0.18, 'sine', 0.07, 780); },
    coin() { this.tone(1180, 0.07, 'square', 0.04); setTimeout(() => this.tone(1560, 0.1, 'square', 0.035), 60); },
    stamp() { this.tone(70, 0.3, 'sine', 0.2, 45); this.noise(0.12, 0.16, 240, 0.6); },
    doom() { this.tone(55, 0.9, 'sine', 0.24, 30); this.noise(0.7, 0.1, 160, 0.5); },
    win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.5, 'triangle', 0.07), i * 130)); }
  };

  // ------------------------------------------------------------------ 小工具
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  function toast(msg, kind) {
    const t = document.createElement('div');
    t.className = 'toast' + (kind ? ' ' + kind : '');
    t.textContent = msg;
    q1('#toastLayer').appendChild(t);
    setTimeout(() => t.remove(), 2900);
  }
  function seatEl(seat) {
    return seat === 0 ? q1('#selfPanel') : q1('.seat[data-seat="' + seat + '"]');
  }
  function pips(n, max, kind, big) {
    let out = '<div class="pips">';
    for (let i = 0; i < Math.max(n, max); i++) out += '<i class="pip ' + kind + (i < n ? ' on' : '') + (big ? ' big' : '') + '"></i>';
    return out + '</div>';
  }

  // ================================================================== 主菜单
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    Sfx.click();
    const act = btn.dataset.act;
    if (act === 'draft') {
      // 每次进入选角都从空白开始，不沿用上一局的选择（难度偏好保留）
      state.draft.starter = null;
      state.draft.succ = null;
      renderDraft();
      showScreen('draft');
    }
    if (act === 'rules') openRules();
    if (act === 'profile') { renderProfile(); showScreen('profile'); }
    if (act === 'menu') showScreen('menu');
  });

  // ================================================================== 选角
  function renderDraft() {
    const d = state.draft;
    const grid = q1('#draftGrid');
    grid.innerHTML = IC.CHAR_LIST.map((id, i) => {
      const c = IC.CHARS[id];
      const picked = d.starter === id ? ' starter' : (d.succ === id ? ' succ' : '');
      const badge = d.starter === id ? '<span class="dc-badge">首发</span>' : (d.succ === id ? '<span class="dc-badge succ">继任 · 暗置</span>' : '');
      const dim = (d.starter && d.succ && d.starter !== id && d.succ !== id) ? ' dim' : '';
      return '<div class="draft-card' + picked + dim + '" data-char="' + id + '" style="animation-delay:' + (i * 70) + 'ms">' +
        badge +
        '<div class="dc-art">' + ART.charPortrait(id) + '</div>' +
        '<div class="dc-body">' +
          '<div class="dc-name"><span class="dc-flag">' + c.country + '</span>' + esc(c.name) + '</div>' +
          '<div class="dc-title">' + esc(c.title) + ' · ' + esc(c.role) + '</div>' +
          '<div class="dc-stats"><span>血量 <b>' + c.hp + '</b></span><span>支持度 <i>' + c.sup + '</i></span></div>' +
          '<div class="dc-skills">' + c.skills.map(s => '<span><b>【' + s.name + '】</b>' + esc(s.desc.replace(/^(锁定技|限定技)：?/, '')) + '</span>').join('') + '</div>' +
        '</div>' +
      '</div>';
    }).join('');

    qAll('#draftGrid .draft-card').forEach(card => {
      card.addEventListener('click', () => {
        const id = card.dataset.char;
        Sfx.click();
        if (!d.starter) { d.starter = id; if (d.succ === id) d.succ = null; }
        else if (d.starter === id) { d.starter = null; }
        else if (d.succ === id) { d.succ = null; }
        else { d.succ = id; }
        renderDraft();
      });
    });

    const step = !d.starter ? 1 : (!d.succ ? 2 : 3);
    qAll('.draft-steps li').forEach(li => li.classList.toggle('on', +li.dataset.step <= step));
    const ps = qAll('#draftPick .pick-slot');
    ps[0].classList.toggle('filled', !!d.starter);
    ps[0].querySelector('b').textContent = d.starter ? ('【' + IC.CHARS[d.starter].country + '】' + IC.CHARS[d.starter].name) : '尚未指定';
    ps[1].classList.toggle('filled', !!d.succ);
    ps[1].querySelector('b').textContent = d.succ ? ('【' + IC.CHARS[d.succ].country + '】' + IC.CHARS[d.succ].name) : '尚未指定';
    q1('#btnEnter').disabled = !(d.starter && d.succ);
  }

  q1('#btnEnter').addEventListener('click', () => {
    const d = state.draft;
    if (!d.starter || !d.succ) return;
    Sfx.click();
    startGame({ humanChar: d.starter, humanSucc: d.succ, difficulty: d.diff });
  });
  qAll('#diffRow button').forEach(b => b.addEventListener('click', () => {
    state.draft.diff = b.dataset.diff;
    qAll('#diffRow button').forEach(x => x.classList.toggle('on', x === b));
    Sfx.click();
  }));

  // ================================================================== 开局
  function startGame(cfg) {
    state.game = new IC.Game({
      humanChar: cfg.humanChar, humanSucc: cfg.humanSucc,
      difficulty: cfg.difficulty, seed: (Math.random() * 1e9) | 0, aiCount: 3
    });
    state.resultRecorded = false;   // 新的一局，允许再记录一次经验
    // 记住本局难度，结算时按它统计（再来一局也沿用）
    if (cfg.difficulty) state.draft.diff = cfg.difficulty;
    state.logCursor = 0;
    state.mode = null;
    state.lastDiscard = null;
    q1('#logList').innerHTML = '';
    showScreen('table');
    buildBoard();
    const ev = state.game.setup();
    renderAll();
    fx(ev);
    next(680);
  }

  function buildBoard() {
    q1('#seats').innerHTML = [1, 2, 3].map(i => '<div class="seat s' + i + '" data-seat="' + i + '"></div>').join('');
    qAll('.seat').forEach(s => s.addEventListener('click', () => onSeatClick(+s.dataset.seat)));
  }

  // ================================================================== 渲染
  function renderAll() {
    const g = state.game; if (!g) return;
    renderTop();
    renderSeats();
    renderSelf();
    renderHand();
    renderPiles();
    renderLog();
    emit('render', { mode: state.mode ? state.mode.kind : null });
  }

  function renderTop() {
    const g = state.game;
    const p = g.players[g.current];
    q1('#roundNum').textContent = g.round;
    q1('#coreRound').textContent = g.round;
    q1('#turnWho').textContent = g.over ? '对局结束' : (p.human ? '你的回合' : p.name + ' 的回合');
    q1('#turnWho').style.color = g.over ? '' : 'var(--s' + (g.over ? 0 : p.seat) + ')';
    let phase = '出牌阶段';
    if (g.over) phase = '—— 终局 ——';
    else if (g.pending && g.pending.kind === 'discard') phase = '弃牌阶段';
    else if (g.pending && g.pending.kind === 'mousuan') phase = '响应';
    else if (g.pending && g.pending.kind === 'forced-end') phase = '被威慑';
    q1('#turnPhase').textContent = phase;
    q1('#corePhase').textContent = phase.replace('阶段', '');
    q1('#coreOrder').innerHTML = g.players.map(x =>
      '<i class="' + (x.seat === g.current && x.alive ? 'on' : '') + (x.alive ? '' : ' dead') + '" title="' + esc(x.name) + '"></i>'
    ).join('');
  }

  function renderSeats() {
    const g = state.game;
    hideSkillTip();
    g.players.forEach(p => {
      if (p.seat === 0) return;
      const el = seatEl(p.seat);
      if (!el) return;
      const ch = g.activeChar(p);
      const base = IC.CHARS[ch.id];
      const active = g.current === p.seat && !g.over;
      el.className = 'seat s' + p.seat + (active ? ' active' : '') + (p.alive ? '' : ' dead');
      const status = [];
      if (p.martial) status.push('<span class="st-chip shield">' + ART.icon('shield', 'stroke') + '戒严</span>');
      if (p.silenced) status.push('<span class="st-chip nuke">' + ART.icon('nuke') + '威慑</span>');
      if (p.allyWith !== null && p.allyWith !== undefined) status.push('<span class="st-chip ally" title="与 " + g.players[p.allyWith].name + " 同盟">' + ART.icon('link', 'stroke') + '同盟</span>');
      const bench = p.chars[(p.activeIdx + 1) % 2];
      const benchTxt = !bench ? '' :
        bench.status === 'dead' ? '已死亡' :
        bench.status === 'retired' ? '下野待命' :
        '暗置';
      el.innerHTML =
        '<div class="pcard">' +
          '<div class="pc-art">' + ART.charPortrait(ch.id) +
            '<div class="status-row">' + status.join('') + '</div>' +
            (!p.alive ? '<div class="stamp out">出局</div>' : ch.status === 'dead' ? '<div class="stamp">死亡</div>' : ch.status === 'retired' ? '<div class="stamp">下野</div>' : '') +
            '<div class="skill-chip" data-seat="' + p.seat + '"><i></i>技能</div>' +
            '<div class="pc-name"><i class="p-badge" style="--pc:var(--s' + p.seat + ')">P' + (p.seat + 1) + '</i><span class="pc-flag">' + base.country + '</span><b>' + esc(base.name) + '</b><em>' + esc(p.name) + '</em></div>' +
          '</div>' +
          '<div class="pc-vitals">' +
            '<div class="vital-row"><span class="vital-lab">血量</span>' + pips(ch.hp, base.hp, 'hp') + '</div>' +
            '<div class="vital-row"><span class="vital-lab">支持</span>' + pips(ch.sup, Math.max(base.sup, ch.sup), 'sup') + '</div>' +
          '</div>' +
          '<div class="pc-foot">' +
            '<span class="badge-pow"><b>' + p.power + '</b><span>国力</span></span>' +
            '<span class="badge-hand">' + ART.icon('hand') + '<b>' + p.hand.length + '</b></span>' +
            '<span class="badge-bench" title="继任者：' + benchTxt + '">继任 ' + (bench.status === 'dead' ? '✖' : bench.status === 'retired' ? '下野' : '?') + '</span>' +
          '</div>' +
        '</div>';
      el.title = base.name + ' · ' + base.title + '\n' + base.skills.map(s => '【' + s.name + '】' + s.desc).join('\n');
      applyTargetable(el, p.seat);
    });
  }

  function renderSelf() {
    const g = state.game;
    const p = g.players[0];
    const el = q1('#selfPanel');
    const ch = g.activeChar(p);
    const base = IC.CHARS[ch.id];
    const active = g.current === 0 && !g.over;
    el.className = 'self' + (active ? ' active' : '') + (p.alive ? '' : ' dead');
    const status = [];
    if (p.martial) status.push('<span class="st-chip shield">' + ART.icon('shield', 'stroke') + '戒严</span>');
    if (p.silenced) status.push('<span class="st-chip nuke">' + ART.icon('nuke') + '威慑</span>');
    if (p.allyWith !== null && p.allyWith !== undefined) status.push('<span class="st-chip ally" title="与 " + g.players[p.allyWith].name + " 同盟">' + ART.icon('link', 'stroke') + '同盟</span>');

    const skillHtml = base.skills.map(s => {
      let usable = false, tag = '';
      const usedFlag = s.id === 'jieyan' ? p.jieyanUsed : s.id === 'gaige' ? p.gaigeUsed : false;
      if (s.kind === 'active') {
        usable = state.game.canUseSkill(0, s.id).ok;
        tag = '主动';
      } else if (s.kind === 'limited') {
        usable = state.game.canUseSkill(0, s.id).ok;
        tag = usedFlag ? '已用' : '限定';
      } else if (s.kind === 'reactive') { tag = '响应'; }
      else { tag = '锁定'; }
      const cls = usable ? ' usable' : (s.kind === 'locked' ? ' locked' : (s.kind === 'limited' && usedFlag ? ' used' : ''));
      return '<button class="skill-btn' + cls + '" data-skill="' + s.id + '"' + (usable ? '' : ' disabled') + ' title="' + esc(s.desc) + '">' +
        '<span class="sk-name">' + s.name + '</span>' +
        '<span class="sk-desc">' + esc(s.desc.replace(/^(锁定技|限定技)：?/, '').slice(0, 22)) + '</span>' +
        '<span class="sk-tag">' + tag + '</span></button>';
    }).join('');

    const bench = p.chars[(p.activeIdx + 1) % 2];
    const bbase = bench ? IC.CHARS[bench.id] : null;
    const benchState = !bench ? '' : bench.status === 'dead' ? '已死亡' : bench.status === 'retired' ? '下野，等待钟摆' : '暗置 · 即将上台';

    el.innerHTML =
      '<div class="pcard">' +
        '<div class="self-top">' +
          '<div class="self-photo">' + ART.charPortrait(ch.id) + '<i class="p-badge" style="--pc:var(--s0)">P1</i></div>' +
          '<div class="self-meta">' +
            '<div class="self-name"><span class="self-flag">' + base.country + '</span><b>' + esc(base.name) + '</b></div>' +
            '<div class="self-title">' + esc(base.title) + ' · ' + esc(base.role) + '</div>' +
            '<div class="vital-row"><span class="vital-lab">血量</span>' + pips(ch.hp, base.hp, 'hp', true) + '</div>' +
            '<div class="vital-row"><span class="vital-lab">支持</span>' + pips(ch.sup, Math.max(base.sup, ch.sup), 'sup', true) + '</div>' +
            '<div class="power-box"><div class="pnum">' + p.power + '</div><div class="plab">国力</div></div>' +
          '</div>' +
        '</div>' +
        '<div class="status-row">' + status.join('') + '</div>' +
        (!p.alive ? '<div class="stamp out">出局</div>' : ch.status === 'dead' ? '<div class="stamp">死亡</div>' : ch.status === 'retired' ? '<div class="stamp">下野</div>' : '') +
        '<div class="self-skills">' + skillHtml + '</div>' +
        '<div class="self-bench"><div class="sb-art">' + (bbase ? ART.charPortrait(bbase.id) : '') + '</div>' +
          '<div class="sb-info"><b>继任者 · ' + (bbase ? esc(bbase.name) : '') + '</b>' + benchState + ' · 手牌 ' + p.hand.length + ' / ' + ch.sup + '</div></div>' +
      '</div>';

    qAll('.self-skills .skill-btn').forEach(btn => {
      if (!btn.classList.contains('usable')) return;
      btn.addEventListener('click', () => onSkillClick(btn.dataset.skill));
    });
    applyTargetable(el, 0);
  }

  function renderPiles() {
    const g = state.game;
    q1('#deckCount').textContent = g.deck.length;
    q1('#discardCount').textContent = g.discardPile.length;
    const top = g.discardPile[g.discardPile.length - 1];
    const box = q1('#discardTop');
    if (top) {
      const meta = IC.CARDS[top.type];
      box.innerHTML = '<div class="mini-card" style="width:84px"><div class="mc-art">' + ART.cardArt(top.type) + '</div><div class="mc-name">' + meta.name + '</div></div>';
    } else {
      box.textContent = '——';
    }
  }

  function cardEl(c, p) {
    const meta = IC.CARDS[c.type];
    const check = state.game && p && p.human && c.uid ? state.game.canPlay(0, c.uid) : { ok: false };
    const sel = state.mode && state.mode.uid === c.uid;
    return '<div class="card' + (sel ? ' sel' : '') + (p && p.human && !check.ok && !sel ? ' dis' : '') + '" data-uid="' + c.uid + '">' +
      '<div class="c-head"><span class="c-en">' + meta.en + '</span><span class="c-name">' + meta.name + '</span>' +
      '<span class="c-kind' + (meta.cat === 'elite' ? ' elite' : '') + '">' + (meta.cat === 'elite' ? '战略' : '基础') + '</span></div>' +
      '<div class="c-art">' + ART.cardArt(c.type) + '</div>' +
      '<div class="c-text">' + meta.desc.replace(/(【[^】]+】)/g, '<b>$1</b>') + '</div>' +
    '</div>';
  }

  function handCardHtml(c, p) {
    const meta = IC.CARDS[c.type];
    return '<div class="c-head"><span class="c-en">' + meta.en + '</span><span class="c-name">' + meta.name + '</span>' +
      '<span class="c-kind' + (meta.cat === 'elite' ? ' elite' : '') + '">' + (meta.cat === 'elite' ? '战略' : '基础') + '</span></div>' +
      '<div class="c-art">' + ART.cardArt(c.type) + '</div>' +
      '<div class="c-text">' + meta.desc.replace(/(【[^】]+】)/g, '<b>$1</b>') + '</div>';
  }

  function renderHand() {
    const g = state.game;
    const p = g.players[0];
    const area = q1('#handArea');
    const cards = p.hand;
    const n = cards.length;
    const span = Math.max(SPAN, Math.min(window.innerWidth / (window.__IC_SCALE || 1) * 0.62, 1180));
    const step = n > 1 ? Math.min(STEP_MAX, span / n) : 0;
    const total = step * (n - 1);
    area.innerHTML = cards.map((c, i) => {
      const x = n > 1 ? -total / 2 + i * step : 0;
      const t = n > 1 ? (i / (n - 1) - 0.5) : 0;
      const rot = t * 9;
      // 三国杀式扇形：两边略低、中间略高，幅度收敛避免被屏幕底边裁切
      const y = Math.abs(t) * 12;
      const mine = g.current === 0 && g.phase === 'play';
      const chk = mine ? g.canPlay(0, c.uid) : { ok: false };
      const sel = state.mode && state.mode.uid === c.uid;
      const giving = state.mode && (state.mode.kind === 'jiaoyi1' || state.mode.kind === 'jiaoyi2');
      const picked = state.mode && state.mode.kind === 'jiaoyi2' && state.mode.card === c.uid;
      return '<div class="card' + ((sel || picked) ? ' sel' : '') + (mine && !chk.ok && !sel && !giving ? ' dis' : '') + '" data-uid="' + c.uid + '"' +
        ' style="--fx:' + x.toFixed(1) + 'px;--fy:' + y.toFixed(1) + 'px;--fr:' + rot.toFixed(2) + 'deg">' +
        handCardHtml(c, p) + '</div>';
    }).join('');
    area.classList.toggle('dealt', n > 0);
    qAll('#handArea .card').forEach(el => el.addEventListener('click', () => onCardClick(el.dataset.uid)));
    if (state.mode && state.mode.kind === 'card') applyTargetableAll();
  }

  function renderLog() {
    const g = state.game;
    const list = q1('#logList');
    const fresh = g.logs.slice(state.logCursor);
    state.logCursor = g.logs.length;
    if (!fresh.length) return;
    fresh.forEach((e, i) => {
      const div = document.createElement('div');
      div.className = 'log-item ' + e.kind;
      div.innerHTML = e.html;
      div.style.animationDelay = (i * 40) + 'ms';
      list.appendChild(div);
    });
    while (list.children.length > 160) list.removeChild(list.firstChild);
    list.scrollTop = list.scrollHeight;
  }

  // ------------------------------------------------------------------ 技能悬浮说明
  const SKILL_KIND = { active: '主动', locked: '锁定', limited: '限定', reactive: '响应' };
  function showSkillTip(seat, chip) {
    const g = state.game;
    if (!g) return;
    const p = g.players[seat];
    const ch = g.activeChar(p);
    const base = IC.CHARS[ch.id];
    const bench = p.chars[(p.activeIdx + 1) % 2];
    const benchTxt = !bench ? '无' : bench.status === 'dead' ? '已死亡' : bench.status === 'retired' ? '下野待命' : '暗置';
    const tip = q1('#skillTip');
    tip.innerHTML =
      '<div class="st-head"><span class="st-flag">' + base.country + '</span><span class="st-name">' + esc(base.name) + '</span></div>' +
      '<div class="st-sub">' + esc(base.title) + ' · ' + esc(base.role) + '</div>' +
      '<div class="st-stat"><span>血量 <b>' + ch.hp + '/' + base.hp + '</b></span><span>支持度 <i>' + ch.sup + '/' + base.sup + '</i></span><span>国力 <i>' + p.power + '</i></span></div>' +
      base.skills.map(s => '<div class="st-skill"><b>' + s.name + '</b><em>' + (SKILL_KIND[s.kind] || '') + '</em><p>' + esc(s.desc.replace(/^(锁定技|限定技)：?/, '')) + '</p></div>').join('') +
      '<div class="st-foot">继任者：' + benchTxt + ' · 手牌 ' + p.hand.length + ' 张</div>';
    tip.classList.add('on');
    const sr = stage.getBoundingClientRect();
    const scale = sr.width / DW;
    const card = seatEl(seat).getBoundingClientRect();
    const w = tip.offsetWidth || 258;
    const h = tip.offsetHeight || 260;
    const left = (card.left - sr.left) / scale;
    const right = (card.right - sr.left) / scale;
    const top = (card.top - sr.top) / scale;
    const bottom = (card.bottom - sr.top) / scale;
    let x, y;
    if (seat === 1) { x = right + 14; y = top + 30; }
    else if (seat === 3) { x = left - w - 14; y = top + 30; }
    else { x = left + (right - left) / 2 - w / 2; y = bottom + 12; }
    x = Math.max(14, Math.min(x, DW - w - 14));
    y = Math.max(34, Math.min(y, DH - h - 10));
    tip.style.left = x + 'px';
    tip.style.top = y + 'px';
  }
  function hideSkillTip() {
    q1('#skillTip').classList.remove('on');
  }
  // ================================================================== 目标高亮
  function applyTargetable(el, seat) {
    const m = state.mode;
    el.classList.remove('targetable');
    if (!m) return;
    const g = state.game;
    let ok = false;
    if (m.kind === 'card') ok = g.validTargets(0, m.uid).includes(seat);
    else if (m.kind === 'diaocha') ok = seat !== 0 && g.players[seat].alive && g.players[seat].hand.length > 0;
    else if (m.kind === 'jiaoyi2') ok = seat !== 0 && g.players[seat].alive;
    else if (m.kind === 'yz1') ok = seat !== 0 && g.players[seat].alive;
    else if (m.kind === 'yz2') ok = seat !== 0 && g.players[seat].alive && seat !== m.attacker;
    if (ok) el.classList.add('targetable');
  }
  function applyTargetableAll() {
    const g = state.game;
    g.players.forEach(p => {
      const el = seatEl(p.seat);
      if (el) applyTargetable(el, p.seat);
    });
  }

  // ================================================================== 交互
  function clearMode() {
    state.mode = null;
    emit('mode', null);
    renderHand();
    renderSeats();
    renderSelf();
    setHint(null);
  }

  function setHint(html) {
    const bar = q1('#hintBar');
    if (!html) { bar.classList.remove('on'); bar.innerHTML = '<span></span>'; return; }
    bar.innerHTML = '<span>' + html + '</span>';
    bar.classList.add('on');
  }

  function onCardClick(uid) {
    const g = state.game;
    if (!g || g.over) return;
    const p = g.players[0];
    const c = p.hand.find(x => x.uid === uid);
    if (!c) return;
    const m = state.mode;

    if (m && m.kind === 'jiaoyi1') {
      state.mode = { kind: 'jiaoyi2', card: uid };
      setHint('【交谊】选择接收这张手牌的玩家 · 点击其他卡牌可更换 · ' + (window.__IC_MOBILE ? '再点一次取消' : '右键取消'));
      renderHand(); renderSeats();
      return;
    }
    if (m && m.kind === 'jiaoyi2') {
      state.mode = { kind: 'jiaoyi2', card: uid };
      renderHand();
      return;
    }
    if (m && m.kind === 'mousuan-pick') {
      return;
    }

    if (g.current !== 0 || g.phase !== 'play') return;
    const chk = g.canPlay(0, uid);
    if (!chk.ok) { toast(chk.why, 'warn'); Sfx.tone(200, 0.12, 'square', 0.05); return; }
    const targets = g.validTargets(0, uid);
    if (targets.length === 1 && targets[0] === 0) {
      playNow(uid, 0);
      return;
    }
    if (m && m.kind === 'card' && m.uid === uid) { clearMode(); return; }
    state.mode = { kind: 'card', uid: uid };
    Sfx.click();
    emit('mode', state.mode);
    const meta = IC.CARDS[c.type];
    setHint('【' + meta.name + '】选择目标 · 点击高亮势力 · ' + (window.__IC_MOBILE ? '再点一次卡牌取消' : '右键或 ESC 取消'));
    renderHand(); renderSeats(); renderSelf();
  }

  function onSeatClick(seat) {
    const g = state.game;
    if (!g) return;
    const m = state.mode;
    if (!m) return;
    if (m.kind === 'card') {
      if (!g.validTargets(0, m.uid).includes(seat)) { toast('该目标不可选中', 'warn'); return; }
      playNow(m.uid, seat);
    } else if (m.kind === 'jiaoyi2') {
      if (seat === 0 || !g.players[seat].alive) return;
      state.mode = null;
      const ev = g.useSkill(0, 'jiaoyi', { card: m.card, target: seat });
        emit('skill', { seat: 0, skill: 'jiaoyi', label: '交谊' });
      Sfx.card();
      renderAll();
      if (ev.length) fx(ev);
      next(500);
    } else if (m.kind === 'diaocha') {
      if (seat === 0 || !g.players[seat].alive) return;
      state.mode = null;
      const ev = g.useSkill(0, 'diaocha', { target: seat });
        emit('skill', { seat: 0, skill: 'diaocha', label: '调查' });
      Sfx.tone(1200, 0.1, 'sine', 0.05);
      renderAll(); fx(ev); next(600);
    } else if (m.kind === 'yz1') {
      if (seat === 0 || !g.players[seat].alive) return;
      state.mode = { kind: 'yz2', attacker: seat };
      setHint('【引战】选择被打击的目标');
      renderHand(); renderSeats();
    } else if (m.kind === 'yz2') {
      if (seat === 0 || !g.players[seat].alive || seat === m.attacker) return;
      state.mode = null;
      const ev = g.useSkill(0, 'yinzhan', { attacker: m.attacker, victim: seat });
        emit('skill', { seat: 0, skill: 'yinzhan', label: '引战' });
      Sfx.hit();
      renderAll(); fx(ev); next(600);
    }
  }

  function onSkillClick(skill) {
    const g = state.game;
    if (!g || g.current !== 0 || g.phase !== 'play') return;
    const chk = g.canUseSkill(0, skill);
    if (!chk.ok) { toast(chk.why, 'warn'); return; }
    Sfx.click();
    if (skill === 'jiaoyi') {
      state.mode = { kind: 'jiaoyi1' };
      setHint('【交谊】选择要交出的一张手牌');
      renderHand();
      return;
    }
    if (skill === 'diaocha') {
      state.mode = { kind: 'diaocha' };
      setHint('【调查】选择要调查的玩家');
      renderSeats(); renderSelf();
      return;
    }
    if (skill === 'jieyan') {
      openConfirm('发动【戒严】？', '限定技，全局只能使用一次。直到你的下个回合开始，你无法成为任何牌或技能的目标。', () => {
        state.mode = null;
        const ev = g.useSkill(0, 'jieyan');
        emit('skill', { seat: 0, skill: 'jieyan', label: '戒严' });
        Sfx.stamp();
        renderAll(); fx(ev); next(500);
      });
      return;
    }
    if (skill === 'kaifang') {
      const ev = g.useSkill(0, 'kaifang');
        emit('skill', { seat: 0, skill: 'kaifang', label: '开放' });
      Sfx.coin();
      renderAll(); fx(ev); next(450);
      return;
    }
    if (skill === 'gaige') {
      openConfirm('发动【改革】？', '限定技，本次执政只能使用一次：自身国力 +4。', () => {
        const ev = g.useSkill(0, 'gaige');
        emit('skill', { seat: 0, skill: 'gaige', label: '改革' });
        Sfx.coin();
        renderAll(); fx(ev); next(450);
      });
      return;
    }
    if (skill === 'maga') {
      const me = g.players[0];
      const gain = g.activeChar(me).sup;
      const other = me.chars[(me.activeIdx + 1) % 2];
      const succAlive = other && other.status !== 'dead';
      const warn = succAlive
        ? '国力 +' + gain + '（等于当前支持度），随后你下野、继任者上台。特朗普保留性命，日后可被钟摆拉回。'
        : '⚠ 你的继任者已死，此时下野将无人可继任 —— 你会直接出局！';
      openConfirm('发动【MAGA】？', warn, () => {
        state.mode = null;
        const ev = g.useSkill(0, 'maga');
        emit('skill', { seat: 0, skill: 'maga', label: 'MAGA' });
        Sfx.stamp();
        renderAll(); fx(ev); next(500);
      });
      return;
    }
    if (skill === 'yinzhan') {
      state.mode = { kind: 'yz1' };
      setHint('【引战】选择开战方（消耗1点国力）');
      renderSeats(); renderSelf();
      return;
    }
  }

  function emit(name, detail) {
    try { document.dispatchEvent(new CustomEvent('ic:' + name, { detail: detail || {} })); } catch (e) { }
  }

  function fxSummary(evs) {
    evs.forEach(e => {
      const who = e.seat !== undefined && state.game ? state.game.players[e.seat] : null;
      const d = Object.assign({ name: who ? who.name : '', charName: who ? IC.CHARS[state.game.activeChar(who).id].name : '' }, e);
      if (e.t === 'hp' || e.t === 'power' || e.t === 'support') emit(e.t, d);
      else if (e.t === 'downfall') { d.charName = who ? IC.CHARS[who.chars[who.activeIdx].id].name : ''; emit('downfall', d); }
      else if (e.t === 'succeed') { d.charName = who ? IC.CHARS[state.game.activeChar(who).id].name : ''; emit('succeed', d); }
      else if (e.t === 'eliminate') emit('eliminate', d);
      else if (e.t === 'blocked') emit('blocked', d);
    });
  }

  function playNow(uid, target) {
    const g = state.game;
    const p = g.players[0];
    const c = p.hand.find(x => x.uid === uid);
    const cardEl = q1('.card[data-uid="' + uid + '"]');
    const from = cardEl ? cardEl.getBoundingClientRect() : null;
    const ev = g.playCard(0, uid, target);
    state.mode = null;
    Sfx.card();
    emit('mode', { mode: null });
    if (c) emit('play', { seat: 0, card: c.type, target: target, targetName: target === 0 ? '自己' : g.players[target].name });
    renderAll();
    if (c) flyCard(c, from, target);
    fx(ev);
    fxSummary(ev);
    next(520);
  }

  q1('#btnEnd').addEventListener('click', () => {
    const g = state.game;
    if (!g || g.current !== 0 || g.phase !== 'play') return;
    if (state.mode) { clearMode(); return; }
    Sfx.click();
    const ev = g.endPlay();
    renderAll(); fx(ev);
    next(450);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (state.mode) clearMode();
      closeModal();
      return;
    }
    if ((e.key === ' ' || e.key === 'Enter') && state.game && !state.mode && !state.pending) {
      const b = q1('#btnEnd');
      if (b && !b.disabled) { e.preventDefault(); b.click(); }
    }
  });

  // ================================================================== 回合驱动
  function next(delay) {
    clearTimeout(state.timer);
    const d = (delay === undefined ? 0 : delay) * (state.fast ? 0.12 : 1);
    state.timer = setTimeout(tick, d);
  }

  function tick() {
    const g = state.game;
    if (!g) return;
    if (g.over) { showResult(); return; }
    if (g.pending) {
      if (g.pending.kind === 'mousuan') { handleMousuan(); return; }
      if (g.pending.kind === 'discard') { openDiscard(); return; }
      if (g.pending.kind === 'forced-end') {
        g.pending = null;
        toast('核威慑：本回合无法出牌');
        const ev = g.endPlay();
        renderAll(); fx(ev); next(700);
        return;
      }
    }
    if (g.phase === 'play') {
      const p = g.players[g.current];
      updateButtons();
      if (p.human) { setHint(null); return; }
      aiStep();
      return;
    }
    next(400);
  }

  function updateButtons() {
    const g = state.game;
    q1('#btnEnd').disabled = !(g && g.current === 0 && g.phase === 'play' && !g.pending && !g.over);
    q1('#btnEnd').innerHTML = state.mode ? '<b>取消</b><em>CANCEL</em>' : '<b>结束出牌</b><em>END PHASE</em>';
  }

  function aiStep() {
    const g = state.game;
    const seat = g.current;
    if (!g.players[seat] || !g.players[seat].alive) { next(200); return; }
    const act = IC.AI.decide(g, seat);
    let ev = [];
    if (act.type === 'play') {
      if (!g.canPlay(seat, act.uid).ok) { ev = g.endPlay(); }
      else {
        const card = g.players[seat].hand.find(c => c.uid === act.uid);
        const from = null;
        ev = g.playCard(seat, act.uid, act.target);
        if (card) {
          emit('play', { seat, card: card.type, target: act.target, casterName: g.players[seat].name,
            targetName: g.players[act.target] ? g.players[act.target].name : '' });
        }
        if (card) flyCard(card, from, act.target);
        Sfx.card();
      }
    } else if (act.type === 'skill') {
      if (!g.canUseSkill(seat, act.skill).ok) ev = g.endPlay();
      else {
        const skillMeta = IC.CHARS[g.activeChar(g.players[seat]).id].skills.find(s => s.id === act.skill);
        ev = g.useSkill(seat, act.skill, act);
        emit('skill', { seat, skill: act.skill, label: skillMeta ? skillMeta.name : act.skill, name: g.players[seat].name });
        Sfx.tone(760, 0.12, 'triangle', 0.04);
      }
    } else {
      ev = g.endPlay();
    }
    renderAll();
    fx(ev);
    if (g.over) { next(900); return; }
    next(600 + Math.random() * 260);
  }

  // ================================================================== 特效
  function flyCard(card, fromRect, targetSeat) {
    if (NO_FLY) return;
    const to = seatEl(targetSeat);
    if (!to) return;
    const rect = to.getBoundingClientRect();
    const stageRect = stage.getBoundingClientRect();
    const scale = rect.width / to.offsetWidth || 1;
    const fx = document.createElement('div');
    fx.className = 'card fly-card';
    fx.innerHTML = handCardHtml(card);
    let sx, sy;
    if (fromRect) {
      sx = (fromRect.left - stageRect.left) / scale;
      sy = (fromRect.top - stageRect.top) / scale;
    } else {
      sx = 800 - 69; sy = 780;
    }
    const tx = (rect.left - stageRect.left) / scale + rect.width / 2 / scale - 69;
    const ty = (rect.top - stageRect.top) / scale + rect.height / 2 / scale - 96;
    fx.style.left = sx + 'px'; fx.style.top = sy + 'px';
    fx.style.width = '138px'; fx.style.height = '192px';
    fx.style.transform = 'scale(1) rotate(0deg)';
    q1('#fxLayer').appendChild(fx);
    requestAnimationFrame(() => {
      fx.style.transition = 'transform .45s cubic-bezier(.3,.8,.4,1), opacity .45s ease';
      fx.style.transform = 'translate(' + (tx - sx) + 'px,' + (ty - sy) + 'px) scale(.55) rotate(14deg)';
      fx.style.opacity = '.0';
    });
    setTimeout(() => fx.remove(), 520);
  }

  function floatAt(seat, text, cls) {
    const el = seatEl(seat);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const sr = stage.getBoundingClientRect();
    const scale = r.width / el.offsetWidth || 1;
    const d = document.createElement('div');
    d.className = 'float-num ' + (cls || '');
    d.textContent = text;
    d.style.left = ((r.left - sr.left) / scale + r.width / scale * 0.5) + 'px';
    d.style.top = ((r.top - sr.top) / scale + 40) + 'px';
    q1('#fxLayer').appendChild(d);
    setTimeout(() => d.remove(), 1300);
  }

  function shakeSeat(seat) {
    const el = seatEl(seat);
    if (!el) return;
    el.classList.remove('shake');
    void el.offsetWidth;
    el.classList.add('shake');
    setTimeout(() => el.classList.remove('shake'), 460);
  }

  function fx(evs) {
    if (!evs || !evs.length) return;
    evs.forEach((e, i) => {
      setTimeout(() => {
        switch (e.t) {
          case 'hp':
            floatAt(e.seat, (e.delta > 0 ? '+' : '') + e.delta, e.delta > 0 ? 'heal' : 'dmg');
            if (e.delta < 0) { shakeSeat(e.seat); Sfx.hit(); }
            else Sfx.heal();
            break;
          case 'support':
            floatAt(e.seat, (e.delta > 0 ? '+' : '') + e.delta + ' 支持', e.delta > 0 ? 'pow' : 'sup');
            Sfx.tone(e.delta > 0 ? 620 : 300, 0.14, 'triangle', 0.05);
            break;
          case 'power':
            floatAt(e.seat, (e.delta > 0 ? '+' : '') + e.delta + ' 国力', 'pow');
            if (e.delta > 0) Sfx.coin();
            break;
          case 'downfall':
          case 'death':
          case 'eliminate': {
            const st = seatEl(e.seat) && seatEl(e.seat).querySelector('.stamp');
            if (st) { st.classList.add('anim'); }
            if (e.t === 'downfall') Sfx.stamp(); else { Sfx.doom(); }
            if (e.t === 'eliminate') { flashStage(); if (e.seat === 0) banner('你已出局', 'YOU ARE OUT'); else toast(state.game.players[e.seat].name + ' 出局'); }
            break;
          }
          case 'turnstart':
            if (e.seat === 0) banner('你的回合', 'YOUR TURN');
            else banner(state.game.players[e.seat].name + ' 的回合', 'ENEMY TURN');
            emit('turn', { seat: e.seat, name: state.game.players[e.seat].name, round: state.game.round });
            break;
          case 'succeed':
            break;
        }
      }, Math.min(i * 90, 700));
    });
  }

  function banner(main, sub) {
    const b = document.createElement('div');
    b.className = 'turn-banner';
    b.innerHTML = '<b>' + esc(main) + '</b><span>' + esc(sub) + '</span>';
    q1('#fxLayer').appendChild(b);
    setTimeout(() => b.remove(), 1700);
  }

  function flashStage() {
    const f = document.createElement('div');
    f.className = 'hitflash';
    f.style.position = 'absolute'; f.style.inset = '0'; f.style.background = 'radial-gradient(circle, rgba(200,40,20,.35), transparent 70%)';
    q1('#fxLayer').appendChild(f);
    setTimeout(() => f.remove(), 600);
  }

  // ================================================================== 弹窗
  function modal(html, opts) {
    opts = opts || {};
    state.modalRequired = !!opts.required;
    const layer = q1('#modalLayer');
    layer.innerHTML = '<div class="modal' + (opts.cls ? ' ' + opts.cls : '') + '"' + (opts.width ? ' style="width:' + opts.width + 'px"' : '') + '>' + html + '</div>';
    layer.classList.add('on');
    return layer.firstChild;
  }
  function closeModal(force) {
    if (state.modalRequired && !force) return;
    state.modalRequired = false;
    const layer = q1('#modalLayer');
    layer.classList.remove('on');
    layer.innerHTML = '';
  }
  q1('#modalLayer').addEventListener('click', (e) => {
    if (e.target.id === 'modalLayer') closeModal();
  });

  function openConfirm(title, text, onYes) {
    const m = modal(
      '<div class="modal-head"><h3>' + esc(title) + '</h3><em>CONFIRM</em></div>' +
      '<div class="modal-body"><p>' + esc(text) + '</p></div>' +
      '<div class="modal-foot"><button class="btn btn-ghost" data-no><b>取消</b></button><button class="btn btn-primary" data-yes><b>确定</b></button></div>'
    );
    m.querySelector('[data-no]').onclick = () => closeModal(true);
    m.querySelector('[data-yes]').onclick = () => { closeModal(true); onYes(); };
  }

  // ------------------------------------------------------------------ 弃牌
  function openDiscard() {
    const g = state.game;
    const p = g.p;
    if (!p.human) {
      const uids = IC.AI.discard(g, g.current, g.pending.excess);
      const ev = g.commitDiscard(uids);
      renderAll(); fx(ev); next(500);
      return;
    }
    const need = Math.max(0, p.hand.length - g.activeChar(p).sup);
    const chosen = new Set();
    const m = modal(
      '<div class="modal-head"><h3>弃牌阶段</h3><em>DISCARD</em><span class="pick-count" id="pickCount">0 / ' + need + '</span></div>' +
      '<div class="modal-body"><p>手牌 ' + p.hand.length + ' 张，支持度上限 ' + g.activeChar(p).sup + ' 张。请弃置 <b class="em">' + need + '</b> 张。</p>' +
      '<div class="pick-strip" id="pickStrip">' + p.hand.map(c => {
        const meta = IC.CARDS[c.type];
        return '<div class="pick-card" data-uid="' + c.uid + '"><div class="pc2-art">' + ART.cardArt(c.type) + '</div><div class="pc2-name">' + meta.name + '</div></div>';
      }).join('') + '</div></div>' +
      '<div class="modal-foot"><button class="btn btn-primary" data-ok disabled><b>确认弃置</b></button></div>'
    , { required: true });
    const ok = m.querySelector('[data-ok]');
    const cnt = m.querySelector('#pickCount');
    m.querySelectorAll('.pick-card').forEach(el => el.addEventListener('click', () => {
      const uid = el.dataset.uid;
      if (chosen.has(uid)) { chosen.delete(uid); el.classList.remove('on'); }
      else if (chosen.size < need) { chosen.add(uid); el.classList.add('on'); }
      cnt.textContent = chosen.size + ' / ' + need;
      ok.disabled = chosen.size !== need;
      Sfx.click();
    }));
    ok.onclick = () => {
      closeModal(true);
      const ev = g.commitDiscard(Array.from(chosen));
      renderAll(); fx(ev); next(450);
    };
  }

  // ------------------------------------------------------------------ 谋算
  function handleMousuan() {
    const g = state.game;
    const pend = g.pending;
    const tgt = g.players[pend.seat];
    if (!tgt.human) {
      const d = IC.AI.mousuan(g, pend.seat, pend);
      const ev = g.resolvePending(d);
      renderAll(); fx(ev); next(650);
      return;
    }
    const meta = IC.CARDS[pend.card];
    const chosen = [];
    const m = modal(
      '<div class="modal-head"><h3>谋算</h3><em>REDIRECT</em></div>' +
      '<div class="modal-body">' +
      '<p>' + esc(g.players[pend.caster].name) + ' 的【' + meta.name + '】指向了你。你可以弃置 <b class="em">两张手牌</b>，将目标转移给另一名玩家。</p>' +
      '<p style="color:rgba(180,200,205,.55)">当前手牌：' + tgt.hand.length + ' 张</p>' +
      '<div class="pick-strip" id="msCards">' + tgt.hand.map(c => {
        const mm = IC.CARDS[c.type];
        return '<div class="pick-card" data-uid="' + c.uid + '"><div class="pc2-art">' + ART.cardArt(c.type) + '</div><div class="pc2-name">' + mm.name + '</div></div>';
      }).join('') + '</div>' +
      '<h4 style="margin-top:16px">转移给</h4>' +
      '<div class="target-list" id="msTargets">' + pend.candidates.map(s => {
        const q = g.players[s];
        return '<button class="target-btn" data-target="' + s + '"><b>' + esc(q.name) + '</b><span>' + IC.CHARS[g.activeChar(q).id].name + ' · 国力 ' + q.power + '</span></button>';
      }).join('') + '</div>' +
      '</div>' +
      '<div class="modal-foot"><button class="btn btn-ghost" data-no><b>承受</b></button><button class="btn btn-primary" data-ok disabled><b>谋算转移</b></button></div>',
      { width: 640, required: true }
    );
    let newTarget = null;
    const ok = m.querySelector('[data-ok]');
    const refresh = () => { ok.disabled = !(chosen.length === 2 && newTarget !== null); };
    m.querySelectorAll('#msCards .pick-card').forEach(el => el.addEventListener('click', () => {
      const uid = el.dataset.uid;
      const i = chosen.indexOf(uid);
      if (i >= 0) { chosen.splice(i, 1); el.classList.remove('on'); }
      else if (chosen.length < 2) { chosen.push(uid); el.classList.add('on'); }
      refresh(); Sfx.click();
    }));
    m.querySelectorAll('#msTargets .target-btn').forEach(el => el.addEventListener('click', () => {
      newTarget = +el.dataset.target;
      m.querySelectorAll('#msTargets .target-btn').forEach(x => x.style.borderColor = '');
      el.style.borderColor = '#ffd28a';
      refresh(); Sfx.click();
    }));
    m.querySelector('[data-no]').onclick = () => {
      closeModal(true);
      const ev = g.resolvePending({ accept: false });
      renderAll(); fx(ev); next(450);
    };
    ok.onclick = () => {
      closeModal(true);
      const ev = g.resolvePending({ accept: true, discard: chosen, newTarget: newTarget });
      renderAll(); fx(ev); next(500);
    };
  }

  // ------------------------------------------------------------------ 我的档案
  function renderProfile() {
    const P = IC.Profile;
    if (!P) return;
    const s = P.stats();
    const lv = s.level;

    const nameEl = q1('#profName');
    if (nameEl) nameEl.value = s.name || '';
    const av = q1('#profAvatar');
    if (av) av.textContent = (s.name || '?').slice(0, 1) || '?';

    q1('#profLv').textContent = lv.level;
    q1('#profTitle').textContent = lv.title;
    q1('#profTitleEn').textContent = lv.titleEn;
    q1('#profXp').textContent = lv.total;
    q1('#profBar').style.width = (lv.max ? 100 : lv.pct).toFixed(1) + '%';
    q1('#profXpNote').textContent = lv.max
      ? '已满级（' + P.MAX_LEVEL + ' 级）'
      : '距离下一级还需 ' + (lv.need - lv.cur) + ' 经验（' + lv.cur + ' / ' + lv.need + '）';

    q1('#profTotalGames').textContent = s.total.games;
    q1('#profSingleGames').textContent = s.single.games;
    q1('#profOnlineGames').textContent = s.online.games;
    q1('#profWinRate').textContent = s.total.games ? s.total.rate.toFixed(0) + '%' : '—';
    q1('#profSingleRate').textContent = s.single.games ? s.single.rate.toFixed(0) + '%' : '—';
    q1('#profOnlineRate').textContent = s.online.games ? s.online.rate.toFixed(0) + '%' : '—';
    q1('#profSingleBar').style.width = (s.single.games ? s.single.rate : 0) + '%';
    q1('#profOnlineBar').style.width = (s.online.games ? s.online.rate : 0) + '%';

    // 难度分布
    const diffNames = { recruit: '新兵', normal: '老练', iron: '铁幕' };
    const diffMax = Math.max(1, ...Object.keys(diffNames).map(k => s.diff[k] || 0));
    q1('#profDiff').innerHTML = Object.keys(diffNames).map(k => {
      const n = s.diff[k] || 0;
      return '<div class="prof-diffrow"><span>' + diffNames[k] + '</span>' +
        '<div class="prof-bar sm"><i style="width:' + (n / diffMax * 100) + '%"></i></div>' +
        '<b>' + n + ' 局</b></div>';
    }).join('');

    // 偏好角色（前 6）
    const top = s.topChars.slice(0, 6);
    const charsEl = q1('#profChars');
    if (!top.length) {
      charsEl.innerHTML = '<p class="prof-empty">还没有对局记录</p>';
    } else {
      const maxN = top[0].n || 1;
      const totalN = s.topChars.reduce((a, b) => a + b.n, 0);
      charsEl.innerHTML = top.map(t => {
        return '<div class="prof-charrow">' +
          '<span class="pcf">' + esc(t.country) + '</span>' +
          '<span class="pcn">' + esc(t.name) + '</span>' +
          '<span class="pcbar"><i style="width:' + (t.n / maxN * 100) + '%"></i></span>' +
          '<span class="pcc">' + (t.n / totalN * 100).toFixed(0) + '%</span>' +
          '</div>';
      }).join('');
    }
  }

  // 昵称保存
  (function bindProfile() {
    const btn = q1('#profSaveName');
    const input = q1('#profName');
    if (!btn || !input) return;
    btn.addEventListener('click', () => {
      const v = (input.value || '').trim();
      IC.Profile.setName(v);
      Sfx.click();
      renderProfile();
      const hint = q1('#profNameHint');
      if (hint) {
        hint.textContent = v ? '已保存：' + v : '昵称已清空（联机时使用默认名）';
        hint.style.color = 'rgba(140,230,180,.85)';
        setTimeout(() => {
          hint.textContent = '昵称会用于联机房间显示';
          hint.style.color = '';
        }, 2600);
      }
    });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') btn.click(); });
  })();

  // ------------------------------------------------------------------ 结果
  function showResult() {
    const g = state.game;
    if (!g || !g.over) return;
    const win = g.winner && g.winner.seat === 0;
    const w = g.winner;
    Sfx[win ? 'win' : 'doom']();

    // 记录经验与战绩（同一局只记一次）
    let exp = null;
    if (!state.resultRecorded) {
      state.resultRecorded = true;
      try {
        // 偏好角色以「实际用过的首发」为准，而不是选角时暂存的值
        const meP = g.players[0];
        const starterId = (meP && meP.chars && meP.chars[0] && meP.chars[0].id) || state.draft.starter;
        exp = IC.Profile.record({
          mode: 'single',
          win: win,
          difficulty: state.draft.diff,
          char: starterId
        });
      } catch (e) { exp = null; }
    }
    const expHtml = exp
      ? '<div class="r-exp">经验 <b>+' + exp.gain + '</b>' +
        (exp.leveledUp ? '<span class="lvup">等级提升 → ' + exp.after.level + ' 级 · ' + exp.after.title + '</span>' : '') +
        '</div>'
      : '';

    const m = modal(
      '<div class="result">' +
      '<div class="r-kicker">' + (win ? 'THE CURTAIN FALLS · 你走出了地下室' : 'THE CURTAIN FALLS · 铁幕之下，无人幸免') + '</div>' +
      '<div class="r-title">' + (win ? '胜 利' : '出 局') + '</div>' +
      '<div class="r-sub">' + (w ? esc(w.name) + ' 成为最后的幸存者' : '所有势力均已崩溃') + '</div>' +
      (w ? '<div class="r-portrait">' + ART.charPortrait(g.activeChar(w).id) + '</div>' : '') +
      '<div class="r-stats">' +
        '<div><b>' + g.round + '</b><span>轮数</span></div>' +
        '<div><b>' + g.stats.cardsPlayed + '</b><span>打出卡牌</span></div>' +
        '<div><b>' + g.stats.damage + '</b><span>造成伤害</span></div>' +
        '<div><b>' + g.players.filter(p => !p.alive).length + '</b><span>出局势力</span></div>' +
      '</div>' +
      expHtml +
      '<div class="r-foot"><button class="btn btn-primary" data-again><b>再来一局</b><em>REMATCH</em></button>' +
      '<button class="btn btn-ghost" data-home><b>返回主菜单</b></button></div>' +
      '</div>',
      { width: 700, required: true }
    );
    m.querySelector('[data-again]').onclick = () => { closeModal(true); startGame({ humanChar: state.draft.starter, humanSucc: state.draft.succ, difficulty: state.draft.diff }); };
    m.querySelector('[data-home]').onclick = () => { closeModal(true); showScreen('menu'); };
  }

  // ------------------------------------------------------------------ 规则
  function openRules() {
    const chars = IC.CHAR_LIST.map(id => {
      const c = IC.CHARS[id];
      return '<h4>【' + c.country + '】' + c.name + ' · ' + c.title + '</h4><p>血量 ' + c.hp + ' / 支持度 ' + c.sup + '。' +
        c.skills.map(s => '<b>' + s.name + '</b>：' + s.desc).join('<br>') + '</p>';
    }).join('');
    const m = modal(
      '<div class="modal-head"><h3>铁幕博弈 · 规则</h3><em>RULEBOOK V1.0</em><button class="mh-close" data-close>✕</button></div>' +
      '<div class="modal-body">' +
      '<h4>胜利条件</h4><p>大逃杀：成为场上唯一存活的势力。</p>' +
      '<h4>三大资源</h4><ul>' +
      '<li><b>血量</b>：归零则该角色彻底死亡。两名角色全部死亡即出局。</li>' +
      '<li><b>支持度</b>：等于手牌上限。归零则角色被迫下野，由继任者上台并重置面板。</li>' +
      '<li><b>国力</b>：战争的燃料。归零则政权崩溃，无论血量与支持度，直接出局。</li>' +
      '</ul>' +
      '<h4>回合流程</h4><ul>' +
      '<li><b>准备</b>：结算状态、推进政治钟摆。</li>' +
      '<li><b>摸牌</b>：固定摸 2 张。</li>' +
      '<li><b>出牌</b>：通常每回合限 1 张基本牌；战略牌不受此限。</li>' +
      '<li><b>弃牌</b>：手牌数须 ≤ 当前支持度。</li>' +
      '<li><b>结算</b>：检查国力。</li>' +
      '</ul>' +
      '<h4>卡牌</h4><ul>' + IC.CARD_ORDER.map(t => {
        const c = IC.CARDS[t];
        return '<li><b>' + c.name + '</b>（' + (c.cat === 'elite' ? '战略' : '基础') + '）：' + c.desc + '</li>';
      }).join('') + '</ul>' +
      '<h4>角色</h4>' + chars +
      '<h4>数字版补充</h4><ul>' +
      '<li>起始国力 <b>10</b>；牌堆 58 张，耗尽时洗回弃牌堆。</li>' +
      '<li>国力归零即时出局（原案为结算阶段判定，数字版提前结算以免产生“僵尸回合”）。</li>' +
      '<li>【谋算】【戒严】【同盟】等响应与状态由界面提示完成。</li>' +
      '</ul>' +
      '</div>' +
      '<div class="modal-foot"><button class="btn btn-primary" data-close><b>明白了</b></button></div>',
      { cls: 'rules', width: 940 }
    );
    m.querySelectorAll('[data-close]').forEach(b => b.onclick = () => closeModal(true));
  }

  // ================================================================== 顶栏按钮
  q1('#btnRules').addEventListener('click', openRules);
  q1('#btnSound').addEventListener('click', () => {
    state.sound = !state.sound;
    localStorage.setItem('ic_sound', state.sound ? '1' : '0');
    q1('#btnSound').textContent = state.sound ? '♪' : '✕';
    q1('#btnSound').style.opacity = state.sound ? '' : '.4';
    if (state.sound) Sfx.click();
  });
  q1('#btnSound').textContent = state.sound ? '♪' : '✕';
  q1('#btnQuit').addEventListener('click', () => {
    openConfirm('退出本局？', '当前对局进度将丢失。', () => { showScreen('menu'); state.game = null; });
  });

  // 右键取消选择
  document.addEventListener('contextmenu', (e) => {
    if (state.mode) { e.preventDefault(); clearMode(); }
  });

  q1('#seats').addEventListener('mouseover', (e) => {
    const chip = e.target.closest('.skill-chip');
    if (chip) showSkillTip(+chip.dataset.seat, chip);
  });
  q1('#seats').addEventListener('mouseout', (e) => {
    const chip = e.target.closest('.skill-chip');
    if (!chip) return;
    if (e.relatedTarget && chip.contains(e.relatedTarget)) return;
    hideSkillTip();
  });

  // dev hook
  window.__ic = {
    startGame, state, get game() { return state.game; }, IC, ART, render: renderAll, next,
    // 供联机模块记录战绩：mode='online'
    recordGame(o) { try { return IC.Profile.record(o); } catch (e) { return null; } },
    renderProfile, showScreen
  };
  window.__showSkillTip = showSkillTip;
  window.__hideSkillTip = hideSkillTip;
  window.__showScreen = showScreen;
  showScreen('menu');
})();
