/* =========================================================================
 * 玩家档案（昵称 / 等级 / 战绩 / 偏好角色）
 *
 * 数据存在 localStorage，键名 ic_profile。
 * 经验规则：
 *   单机 胜利 +5   失败 +1
 *   联机 胜利 +10  失败 +3
 * 升级曲线（每次升级所需经验随等级递增）：
 *   升到 L+1 需要 50 + 35 * (L - 1)
 *   即 L1→2 需 50，L2→3 需 85，L3→4 需 120 …
 *   满级 100 级，累计约 18 万经验（按平均 6 经验/局，约需 700+ 局）
 * ========================================================================= */
(function () {
  'use strict';

  var KEY = 'ic_profile';
  var MAX_LEVEL = 100;

  var XP = {
    singleWin: 5, singleLose: 1,
    onlineWin: 10, onlineLose: 3
  };

  // 段位称号：按等级区间
  var TITLES = [
    { min: 90, name: '永恒执政', en: 'ETERNAL' },
    { min: 75, name: '幕后之手', en: 'HIDDEN HAND' },
    { min: 60, name: '暗子', en: 'SLEEPER' },
    { min: 45, name: '铁腕', en: 'IRON FIST' },
    { min: 30, name: '执政官', en: 'CONSUL' },
    { min: 20, name: '首相', en: 'PREMIER' },
    { min: 14, name: '副相', en: 'DEPUTY' },
    { min: 9, name: '部长', en: 'MINISTER' },
    { min: 5, name: '幕僚', en: 'AIDE' },
    { min: 1, name: '见习干事', en: 'INTERN' }
  ];

  function titleOf(level) {
    for (var i = 0; i < TITLES.length; i++) if (level >= TITLES[i].min) return TITLES[i];
    return TITLES[TITLES.length - 1];
  }

  function defaults() {
    return {
      name: '',
      xp: 0,
      single: { games: 0, wins: 0 },
      online: { games: 0, wins: 0 },
      diff: { recruit: 0, normal: 0, iron: 0 },
      chars: {},
      lastPlayed: 0
    };
  }

  // 兼容旧数据 / 半损坏数据
  function normalize(raw) {
    var d = defaults();
    if (!raw || typeof raw !== 'object') return d;
    d.name = typeof raw.name === 'string' ? raw.name : '';
    d.xp = Math.max(0, Number(raw.xp) || 0);
    ['single', 'online'].forEach(function (m) {
      if (raw[m] && typeof raw[m] === 'object') {
        d[m].games = Math.max(0, Number(raw[m].games) || 0);
        d[m].wins = Math.max(0, Math.min(d[m].games, Number(raw[m].wins) || 0));
      }
    });
    if (raw.diff && typeof raw.diff === 'object') {
      Object.keys(d.diff).forEach(function (k) {
        d.diff[k] = Math.max(0, Number(raw.diff[k]) || 0);
      });
    }
    if (raw.chars && typeof raw.chars === 'object') {
      Object.keys(raw.chars).forEach(function (k) {
        var v = Math.max(0, Number(raw.chars[k]) || 0);
        if (v) d.chars[k] = v;
      });
    }
    d.lastPlayed = Number(raw.lastPlayed) || 0;
    return d;
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      return normalize(raw ? JSON.parse(raw) : null);
    } catch (e) {
      return defaults();
    }
  }

  function save(p) {
    try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) { }
    // 昵称与联机大厅共用一份，避免两处不一致
    if (p.name) { try { localStorage.setItem('ic_name', p.name); } catch (e) { } }
    return p;
  }

  // 升到 level+1 需要的经验
  function needFor(level) {
    if (level >= MAX_LEVEL) return 0;
    return 50 + 35 * (level - 1);
  }

  function levelInfo(xp) {
    var lv = 1;
    var rest = Math.max(0, xp);
    while (lv < MAX_LEVEL) {
      var need = needFor(lv);
      if (rest < need) break;
      rest -= need;
      lv++;
    }
    var need = needFor(lv);
    var t = titleOf(lv);
    return {
      level: lv,
      title: t.name,
      titleEn: t.en,
      cur: rest,
      need: need,
      max: lv >= MAX_LEVEL,
      pct: need > 0 ? Math.min(100, rest / need * 100) : 100,
      total: Math.max(0, xp)
    };
  }

  /**
   * 记录一局
   * @param {object} o { mode:'single'|'online', win:boolean, difficulty?:string, char?:string }
   * @returns {object} { gain, before, after, leveledUp }
   */
  function record(o) {
    o = o || {};
    var p = load();
    var mode = o.mode === 'online' ? 'online' : 'single';
    var win = !!o.win;
    var gain = win
      ? (mode === 'online' ? XP.onlineWin : XP.singleWin)
      : (mode === 'online' ? XP.onlineLose : XP.singleLose);

    var before = levelInfo(p.xp);
    p.xp += gain;
    var after = levelInfo(p.xp);

    p[mode].games += 1;
    if (win) p[mode].wins += 1;

    if (mode === 'single' && o.difficulty && p.diff[o.difficulty] !== undefined) {
      p.diff[o.difficulty] += 1;
    }
    if (o.char && IC && IC.CHARS && IC.CHARS[o.char]) {
      p.chars[o.char] = (p.chars[o.char] || 0) + 1;
    }
    p.lastPlayed = Date.now();
    save(p);

    return {
      gain: gain,
      before: before,
      after: after,
      leveledUp: after.level > before.level
    };
  }

  function setName(name) {
    var p = load();
    p.name = String(name || '').trim().slice(0, 12);
    save(p);
    return p;
  }

  function stats() {
    var p = load();
    var totalGames = p.single.games + p.online.games;
    var totalWins = p.single.wins + p.online.wins;
    function rate(w, g) { return g > 0 ? (w / g * 100) : 0; }
    var top = Object.keys(p.chars).map(function (id) {
      return { id: id, n: p.chars[id], name: IC.CHARS[id] ? IC.CHARS[id].name : id, country: IC.CHARS[id] ? IC.CHARS[id].country : '' };
    }).sort(function (a, b) { return b.n - a.n; });

    return {
      profile: p,
      level: levelInfo(p.xp),
      total: { games: totalGames, wins: totalWins, rate: rate(totalWins, totalGames) },
      single: { games: p.single.games, wins: p.single.wins, rate: rate(p.single.wins, p.single.games) },
      online: { games: p.online.games, wins: p.online.wins, rate: rate(p.online.wins, p.online.games) },
      diff: p.diff,
      topChars: top,
      name: p.name
    };
  }

  IC.Profile = {
    KEY: KEY,
    MAX_LEVEL: MAX_LEVEL,
    XP_RULES: XP,
    load: load,
    save: save,
    setName: setName,
    needFor: needFor,
    levelInfo: levelInfo,
    titleOf: titleOf,
    record: record,
    stats: stats,
    defaults: defaults
  };
})();
