/* =========================================================================
 * 铁幕博弈：权柄与暗子  ·  数字版规则引擎
 * 纯逻辑，无 DOM 依赖；可在浏览器（window.IC）与 Node（module.exports）中运行。
 * ========================================================================= */
(function (root) {
  'use strict';

  // ---------------------------------------------------------------- 卡牌数据
  const CARDS = {
    war: {
      id: 'war', name: '战争', en: 'WAR', cat: 'basic', art: 'war', cnt: 12, accent: '#c9563f',
      desc: '指定一名其他角色：自身国力-1，目标国力-2。',
      flavor: '把年轻人送上前线，把账本留给后代。'
    },
    kill: {
      id: 'kill', name: '刺杀', en: 'ASSASSINATION', cat: 'basic', art: 'kill', cnt: 12, accent: '#a8352c',
      desc: '指定一名其他角色：目标血量-1。',
      flavor: '历史从不记得谁扣动的扳机。'
    },
    opinion: {
      id: 'opinion', name: '舆论', en: 'PUBLIC OPINION', cat: 'basic', art: 'opinion', cnt: 14, accent: '#7f93a8',
      desc: '指定一名其他角色：目标支持度-1。',
      flavor: '报纸头版，是二十世纪最便宜的武器。'
    },
    ally: {
      id: 'ally', name: '同盟', en: 'ALLIANCE', cat: 'basic', art: 'ally', cnt: 6, accent: '#4f9bb0',
      desc: '指定一名其他角色：直到你的下个回合开始，你与其国力同增共减。',
      flavor: '没有永远的朋友，只有永远的利益。'
    },
    heal: {
      id: 'heal', name: '疗养', en: 'RECUPERATION', cat: 'basic', art: 'heal', cnt: 8, accent: '#5f9e86',
      desc: '恢复自身1点血量（血量已满时不可使用）。',
      flavor: '黑海边的别墅，永远为领导人留着。'
    },
    oil: {
      id: 'oil', name: '石油', en: 'PETROLEUM', cat: 'elite', art: 'oil', cnt: 4, accent: '#c8a24a',
      desc: '支持度+1，国力+2。',
      flavor: '黑色的血，支撑起整个世纪。'
    },
    nuke: {
      id: 'nuke', name: '核威慑', en: 'NUCLEAR DETERRENCE', cat: 'elite', art: 'nuke', cnt: 2, accent: '#b4452f',
      desc: '指定一名其他角色：其下个回合无法出牌或使用技能。代价：自身支持度-2。',
      flavor: '按下按钮的人，也要承受辐射。'
    }
  };

  // ---------------------------------------------------------------- 角色数据
  const CHARS = {
    abe: {
      id: 'abe', name: '安倍晋三', country: '日', flag: '日', title: '大和政治家',
      role: '外交家 / 滚雪球核心', hp: 4, sup: 6, hue: 350,
      skills: [
        { id: 'jiaoyi', name: '交谊', kind: 'active', once: 'phase', desc: '出牌阶段限一次：交出一张手牌给另一名玩家，然后你摸两张牌并恢复1点国力。' },
        { id: 'baobian', name: '豹变', kind: 'locked', desc: '锁定技：你每回合使用的第1张手牌不计入基本牌次数限制。' }
      ],
      quote: '只要同盟稳固，资源就会源源不断。'
    },
    biden: {
      id: 'biden', name: '拜登', country: '美', flag: '美', title: '老牌政客',
      role: '幕后操盘手 / 搅局者', hp: 3, sup: 6, hue: 210,
      skills: [
        { id: 'yinzhan', name: '引战', kind: 'active', desc: '失去1点国力，视为一名玩家对另一名玩家使用【战争】（不占用基本牌次数）。开战方需照常支付战争军费（1点，穷兵为2点），被打方国力 -2（穷兵为 -4）。' },
        { id: 'mousuan', name: '谋算', kind: 'reactive', desc: '当你成为牌的目标时，可弃置两张手牌，将该牌目标转移给你指定的另一名玩家。' },
        { id: 'lengxue', name: '冷血', kind: 'locked', desc: '锁定技：若本回合有【战争】被打出，你摸一张牌（每回合一次）。' }
      ],
      quote: '让他们互相消耗，我们坐收渔利。'
    },
    yoon: {
      id: 'yoon', name: '尹锡悦', country: '韩', flag: '韩', title: '大韩检察官',
      role: '情报大师 / 掀桌子', hp: 4, sup: 4, hue: 195,
      skills: [
        { id: 'jieyan', name: '戒严', kind: 'limited', desc: '限定技：对自己使用，直到你的下个回合开始，你无法成为任何牌或技能的目标。' },
        { id: 'diaocha', name: '调查', kind: 'active', once: 'phase', desc: '出牌阶段限一次：亮出指定一名玩家的一张手牌。' }
      ],
      quote: '真相是最好的武器，哪怕它先伤到自己。'
    },
    putin: {
      id: 'putin', name: '大帝', country: '俄', flag: '俄', title: '饥饿的白熊',
      role: '绝对强权 / 穷兵黩武', hp: 6, sup: 6, hue: 0,
      skills: [
        { id: 'duba', name: '独霸', kind: 'locked', desc: '锁定技：你的支持度下限为2（永远不会因支持度归零而下野）。' },
        { id: 'qiongbing', name: '穷兵', kind: 'locked', desc: '锁定技：你使用的【战争】消耗国力2，对方国力-4。' }
      ],
      quote: '真理只在大炮的射程之内。'
    },
    netanyahu: {
      id: 'netanyahu', name: '内塔尼亚胡', country: '以', flag: '以', title: '以色列总理',
      role: '定点清除 / 情报强人', hp: 4, sup: 6, hue: 220,
      skills: [
        { id: 'ansha', name: '暗杀', kind: 'locked', desc: '锁定技：你使用【刺杀】不受每回合基本牌次数限制；当你击杀一名角色时，该玩家国力-1。' },
        { id: 'lianpo', name: '连破', kind: 'locked', desc: '锁定技：当你连续打出超过两张【刺杀】后，你的下一张【战争】使目标额外失去1点国力。' }
      ],
      quote: '账要一笔一笔地算。'
    },
    nhairen: {
      id: 'nhairen', name: '南海老人', country: '中', flag: '中', title: '改革总设计师',
      role: '改革派 / 经济引擎', hp: 3, sup: 6, hue: 15,
      skills: [
        { id: 'gaige', name: '改革', kind: 'limited', desc: '限定技：每次执政限一次，出牌阶段，你可以使自己国力+4。' },
        { id: 'kaifang', name: '开放', kind: 'active', once: 'phase', desc: '出牌阶段限一次：你可以失去1点支持度，使自己国力+1。' }
      ],
      quote: '发展才是硬道理。'
    },
    trump: {
      id: 'trump', name: '特朗普', country: '美', flag: '美', title: '地产大亨',
      role: '美国优先 / 关税机器', hp: 5, sup: 6, supStart: 5, hue: 25,
      skills: [
        { id: 'guanshui', name: '关税', kind: 'locked', desc: '锁定技：每当其他玩家打出战略牌（石油 / 核威慑），你摸一张牌（自己打出的不算）。' },
        { id: 'touzi', name: '投资', kind: 'locked', desc: '锁定技：你每打出一张战略牌，你下个回合可出的基本牌数 +1。' },
        { id: 'maga', name: 'MAGA', kind: 'limited', desc: '限定技：每次执政限一次，出牌阶段，国力增加与你当前支持度相同的数值，然后你下野。' }
      ],
      quote: '让美国再次伟大。'
    },
    kim: {
      id: 'kim', name: '金正恩', country: '朝', flag: '朝', title: '万民效忠的不倒君主',
      role: '世袭者 / 民心满仓', hp: 4, sup: 8, hue: 145,
      skills: [
        { id: 'enqing', name: '恩情', kind: 'locked', desc: '锁定技：你的回合结束时，支持度 +1；若此时支持度大于 4，额外使国力 +1。' },
        { id: 'xiaosi', name: '效死', kind: 'limited', auto: true, desc: '每次执政限一次：当你成为【刺杀】的目标时，可消耗 2 点支持度以避免此伤害。' },
        { id: 'wansui', name: '万岁', kind: 'locked', desc: '锁定技：你的回合开始时，若支持度大于 4，国力 +1。' }
      ],
      quote: '人民选择了我们。'
    }
  };

  const CHAR_LIST = ['abe', 'biden', 'yoon', 'putin', 'netanyahu', 'nhairen', 'trump', 'kim'];
  const CARD_ORDER = ['war', 'kill', 'opinion', 'ally', 'heal', 'oil', 'nuke'];

  // ---------------------------------------------------------------- 工具函数
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(arr, rng) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  const SEAT_CLS = ['s0', 's1', 's2', 's3'];

  function buildDeck() {
    const deck = [];
    let uid = 0;
    CARD_ORDER.forEach(type => {
      for (let i = 0; i < CARDS[type].cnt; i++) {
        deck.push({ uid: 'c' + (uid++), type });
      }
    });
    return deck;
  }

  // ---------------------------------------------------------------- 游戏主体
  class Game {
    constructor(cfg) {
      cfg = cfg || {};
      this.cfg = Object.assign({
        humanChar: 'abe',
        humanSucc: 'putin',
        aiCount: 3,
        seed: (Date.now() & 0x7fffffff),
        startPower: 10,
        startHand: 4,
        difficulty: 'normal',
        humanName: '你'
      }, cfg);
      this.rng = mulberry32(this.cfg.seed);
      this.seed = this.cfg.seed;
      this.players = [];
      this.deck = [];
      this.discardPile = [];
      this.logs = [];
      this.turn = 0;
      this.round = 1;
      this.current = 0;
      this.phase = 'idle';        // idle | play | discard | over
      this.pending = null;        // {kind:'mousuan'|'discard', ...}
      this.over = false;
      this.winner = null;
      this._ev = [];
      this._logSeq = 0;
      this.stats = { cardsPlayed: 0, damage: 0, coups: 0 };
    }

    // ------------------------------------------------------------ 初始化
    setup() {
      const cfg = this.cfg;
      const others = CHAR_LIST.filter(c => c !== cfg.humanChar);
      const succ = cfg.humanSucc && cfg.humanSucc !== cfg.humanChar ? cfg.humanSucc : others[0];

      this.players.push(this.makePlayer(0, cfg.humanName, cfg.humanChar, succ, true));
      const aiNames = ['对手甲', '对手乙', '对手丙', '对手丁'];
      // 每名角色最多出现两次，human 已占用自己的一对，其余洗牌后依次发给 AI
      const bag = [];
      CHAR_LIST.forEach(c => { bag.push(c, c); });
      const dropOne = (c) => { const i = bag.indexOf(c); if (i >= 0) bag.splice(i, 1); };
      dropOne(cfg.humanChar);
      dropOne(succ);
      shuffle(bag, this.rng);
      for (let i = 0; i < cfg.aiCount; i++) {
        let a = bag[i * 2], b = bag[i * 2 + 1];
        if (cfg.fixedAI && cfg.fixedAI[i]) { a = cfg.fixedAI[i][0]; b = cfg.fixedAI[i][1]; }
        this.players.push(this.makePlayer(i + 1, aiNames[i] || ('对手' + (i + 1)), a || CHAR_LIST[0], b || CHAR_LIST[1], false));
      }

      this.deck = shuffle(buildDeck(), this.rng);
      this.players.forEach(p => { this.draw(p, cfg.startHand, true); });

      this.current = 0;
      this.turn = 1;
      this.round = 1;
      this.phase = 'play';
      this.pushLog('system', '铁幕落下。四人入局，只有一人能走出这间地下室。');
      this.players.forEach(p => {
        this.pushLog('muted', `${this.tag(p)} 首发 ${this.charName(p)}（${CHAR_OPTS(p).hp}血 / ${CHAR_OPTS(p).sup}支持度），继任者已暗置。`);
      });
      this.emit('setup', {});
      const initEv = this.take();
      const turnEv = this.beginTurn();
      return initEv.concat(turnEv);
    }

    makePlayer(seat, name, charId, succId, human) {
      const c1 = this.makeChar(charId, 'active');
      const c2 = this.makeChar(succId, 'bench');
      return {
        seat, name, human,
        chars: [c1, c2],
        activeIdx: 0,
        power: this.cfg.startPower,
        hand: [],
        alive: true,
        allyWith: null,
        allyOwner: null,
        martial: false,
        silenced: false,
        basicUsed: 0,
        freeCardUsed: false,
        cardsThisTurn: 0,
        jiaoyiUsed: false,
        diaochaUsed: false,
        jieyanUsed: false,
        yinzhanCount: 0,
        lengxueTurn: -1,
        gaigeUsed: false,
        kaifangUsed: false,
        magaUsed: false,
        bonusPlays: 0,
        killStreak: 0,
        eliminated: null
      };
    }

    makeChar(id, status) {
      const base = CHARS[id];
      // supStart：开局支持度可与上限不同（如特朗普开局 5、上限 6）
      const sup = status === 'active' ? (base.supStart === undefined ? base.sup : base.supStart) : base.sup;
      return { id, hp: base.hp, sup, status, dmg: 0 };
    }

    // ------------------------------------------------------------ 基础访问
    get p() { return this.players[this.current]; }
    powerOf(seat) { return this.players[seat].power; }
    activeChar(p) { return p.chars[p.activeIdx]; }
    charBase(p, idx) { return CHARS[p.chars[idx === undefined ? p.activeIdx : idx].id]; }
    hasSkill(p, skillId) {
      if (!p || !p.alive) return false;
      return CHARS[this.activeChar(p).id].skills.some(s => s.id === skillId);
    }
    charName(p) {
      const c = CHARS[this.activeChar(p).id];
      return '【' + c.country + '】' + c.name;
    }
    tag(p) {
      return `<b class="${SEAT_CLS[p.seat]}">${p.name}</b>`;
    }
    handValue(type) {
      return { war: 5, kill: 6, opinion: 4, ally: 3, heal: 5, oil: 8, nuke: 7 }[type] || 1;
    }

    // ------------------------------------------------------------ 事件 / 日志
    emit(t, data) {
      this._ev.push(Object.assign({ t }, data));
    }
    take() {
      const ev = this._ev;
      this._ev = [];
      return ev;
    }
    pushLog(kind, html, seat) {
      const entry = { id: ++this._logSeq, kind: kind || 'info', html, seat: seat === undefined ? null : seat };
      // 出牌结算期间的日志插到「打出」之后，保证战报读起来是 打出 → 结果
      if (this.__playLogIdx !== undefined && this.__playLogIdx !== null &&
          this.logs.length > this.__playLogIdx) {
        this.logs.splice(this.__playLogIdx + 1, 0, entry);
        this.__playLogIdx++;
        if (this.logs.length > 300) this.logs.shift();
        this.emit('log', { entry });
        return entry;
      }
      this.logs.push(entry);
      if (this.logs.length > 300) this.logs.shift();
      this.emit('log', { entry });
      return entry;
    }

    // ------------------------------------------------------------ 抽牌
    draw(p, n, silent) {
      let drawn = 0;
      for (let i = 0; i < n; i++) {
        if (!this.deck.length) {
          if (!this.discardPile.length) break;
          this.deck = shuffle(this.discardPile, this.rng);
          this.discardPile = [];
          this.pushLog('muted', '牌堆枯竭，弃牌堆重新洗入牌堆。');
        }
        if (!this.deck.length) break;
        p.hand.push(this.deck.pop());
        drawn++;
      }
      if (drawn) this.emit('draw', { seat: p.seat, n: drawn, silent: !!silent });
      return drawn;
    }

    // ------------------------------------------------------------ 国力 / 支持度 / 血量
    changePower(p, delta, reason, opts) {
      if (!p.alive || !delta) return;
      opts = opts || {};
      if (p.power === 0 && delta < 0) return;
      const before = p.power;
      p.power = Math.max(0, p.power + delta);
      const diff = p.power - before;
      if (!diff) return;
      this.emit('power', { seat: p.seat, delta: diff, value: p.power, reason: reason || '' });
      if (diff > 0) this.pushLog('good', `${this.tag(p)} 国力 +${diff}（${reason || '结算'}）→ ${p.power}`);
      else this.pushLog('warn', `${this.tag(p)} 国力 ${diff}（${reason || '结算'}）→ ${p.power}`);
      if (p.power <= 0) this.eliminate(p, '国力枯竭，政权在经济绞杀中崩溃');

      // 同盟：国力同增共减
      if (!opts.noShare && p.allyWith !== null && p.allyWith !== undefined) {
        const ally = this.players[p.allyWith];
        if (ally && ally.alive && ally.allyWith === p.seat) {
          this.pushLog('ally', `『同盟』${this.tag(ally)} 与 ${this.tag(p)} 同增共减。`);
          this.changePower(ally, diff, (reason || '') + '·同盟', { noShare: true });
        }
      }
    }

    changeSupport(p, delta, reason) {
      if (!p.alive || !delta) return;
      const ch = this.activeChar(p);
      const base = CHARS[ch.id];
      const floor = base.skills.some(s => s.id === 'duba') ? 2 : 0;
      const before = ch.sup;
      // 支持度是「上限」属性：不能超过角色卡上的支持度值（满值再加也不会变）
      ch.sup = Math.min(base.sup, Math.max(floor, before + delta));
      const diff = ch.sup - before;
      if (!diff) {
        if (delta < 0 && floor > 0 && before === floor) {
          this.pushLog('skill', `${this.tag(p)}【独霸】发威：支持度已被压在底线 ${floor} 点，无法再降（这次扣减被抵消）。`);
          this.emit('blocked', { seat: p.seat, reason: 'duba', floor: floor });
        } else if (delta > 0 && before >= base.sup) {
          this.pushLog('muted', `${this.tag(p)} 支持度已满（${base.sup}），${reason || '增加'}无效。`);
          this.emit('blocked', { seat: p.seat, reason: 'supFull', max: base.sup });
        }
        return;
      }
      this.emit('support', { seat: p.seat, delta: diff, value: ch.sup, reason: reason || '' });
      if (diff > 0) this.pushLog('good', `${this.tag(p)} 支持度 +${diff} → ${ch.sup}`);
      else this.pushLog('warn', `${this.tag(p)} 支持度 ${diff} → ${ch.sup}`);
      if (ch.sup <= 0) this.fall(p, 'support');
    }

    changeHp(p, delta, reason) {
      if (!p.alive || !delta) return;
      const ch = this.activeChar(p);
      const base = CHARS[ch.id];
      const before = ch.hp;
      ch.hp = Math.min(base.hp, Math.max(0, ch.hp + delta));
      const diff = ch.hp - before;
      if (!diff) return;
      if (diff < 0) this.stats.damage += -diff;
      this.emit('hp', { seat: p.seat, delta: diff, value: ch.hp, max: base.hp, reason: reason || '' });
      this.pushLog(diff < 0 ? 'danger' : 'good',
        `${this.tag(p)} ${diff < 0 ? '受创' : '恢复'} ${Math.abs(diff)} 点血量 → ${ch.hp}/${base.hp}`);
      if (ch.hp <= 0) this.fall(p, 'hp');
    }

    // ------------------------------------------------------------ 下野 / 死亡 / 继任
    fall(p, cause) {
      const ch = this.activeChar(p);
      const base = CHARS[ch.id];
      ch.status = cause === 'hp' ? 'dead' : 'retired';
      if (cause === 'hp') { ch.hp = 0; this.stats.coups++; }
      this.emit(cause === 'hp' ? 'death' : 'downfall', { seat: p.seat, char: ch.id });
      if (cause === 'hp') {
        this.pushLog('danger', `☠ ${this.tag(p)} 的 ${base.name} 血量归零，彻底死亡。`);
      } else {
        this.pushLog('downfall', `▼ ${this.tag(p)} 的 ${base.name} 支持度归零，被迫下野。`);
      }
      const other = p.chars[(p.activeIdx + 1) % 2];
      if (!other || other.status === 'dead') {
        // 主动下野（MAGA）时继任者已死：无人可继任，直接出局。
        // 这条同时堵住了「MAGA→下野→立刻回摆→再 MAGA」的无限刷国力循环。
        if (cause === 'maga' && ch.status === 'retired') {
          this.pushLog('danger', `${this.tag(p)} 主动下野，但继任者已死 —— 无人可继任。`);
          this.eliminate(p, '主动下野且无人可继任');
          return;
        }
        if (ch.status === 'retired') {
          // 政治钟摆：唯一可用的继任者已死，下野者重新上台
          this.promote(p, ch);
          this.pushLog('succession', `↻ ${this.tag(p)} 的钟摆回摆：继任者已死，${base.name} 重新上台。`);
          return;
        }
        this.eliminate(p, cause === 'hp' ? '两名角色全部死亡' : '无人可继任');
        return;
      }
      this.promote(p, other);
    }

    promote(p, ch) {
      const base = CHARS[ch.id];
      ch.hp = base.hp;
      ch.sup = base.sup;
      ch.status = 'active';
      p.activeIdx = p.chars.indexOf(ch);
      p.basicUsed = 0;
      p.freeCardUsed = false;
      p.jiaoyiUsed = false;
      p.diaochaUsed = false;
      p.yinzhanCount = 0;
      p.gaigeUsed = false;
      p.kaifangUsed = false;
      p.killStreak = 0;
      p.xiaosiUsed = false;
      // MAGA 是「每次执政限一次」，再次上台会刷新；
      // 但再次上台只发生在继任者已死时，此时下野会因「无人可继任」而出局，
      // 所以实战中几乎不会二次发动，不构成无限循环。
      p.magaUsed = false;
      p.bonusPlays = 0;
      this.emit('succeed', { seat: p.seat, char: ch.id, hand: p.hand.length, limit: ch.sup });
      this.pushLog('succession', `▲ ${this.tag(p)} 的政治钟摆转动：${base.name} 上台，血量 ${ch.hp} / 支持度 ${ch.sup} 重置。`);
      if (p.hand.length > ch.sup) {
        this.pushLog('muted', `${this.tag(p)} 手牌 ${p.hand.length} 张超过新支持度 ${ch.sup}，将在弃牌阶段弃置。`);
      }
    }

    eliminate(p, reason) {
      if (!p.alive) return;
      p.alive = false;
      if (p.allyWith !== null && p.allyWith !== undefined) {
        const ally = this.players[p.allyWith];
        if (ally) { ally.allyWith = null; ally.allyOwner = null; }
        p.allyWith = null; p.allyOwner = null;
      }
      p.eliminated = reason;
      const n = p.hand.length;
      p.hand.forEach(c => this.discardPile.push(c));
      p.hand = [];
      this.emit('eliminate', { seat: p.seat, reason });
      this.pushLog('danger', `✖ ${this.tag(p)} 出局 —— ${reason}。手牌 ${n} 张进入弃牌堆。`);
      this.checkWin();
    }

    checkWin() {
      const alive = this.players.filter(p => p.alive);
      if (alive.length <= 1 && !this.over) {
        this.over = true;
        this.phase = 'over';
        this.winner = alive[0] || null;
        this.emit('gameover', { winner: this.winner ? this.winner.seat : null });
        if (this.winner) this.pushLog('system', `★ ${this.tag(this.winner)} 成为最后的幸存者。`);
        else this.pushLog('system', '所有人都在铁幕下熄灭了。');
      }
    }

    // ------------------------------------------------------------ 回合流程
    beginTurn() {
      this._ev = [];
      const p = this.players[this.current];
      if (!p || !p.alive) { return this.nextSeat(); }
      this.phase = 'play';
      // 投资给的基本牌额度：负数即本回合多打几张
      p.basicUsed = -(p.bonusPlays || 0);
      if (p.bonusPlays) {
        this.pushLog('skill', `${this.tag(p)}【投资】生效：本回合可多打 ${p.bonusPlays} 张基本牌。`);
        p.bonusPlays = 0;
      }
      p.freeCardUsed = false;
      p.jiaoyiUsed = false;
      p.diaochaUsed = false;
      p.yinzhanCount = 0;
      p.kaifangUsed = false;
      p.killStreak = 0;
      p.cardsThisTurn = 0;

      // 准备阶段
      this.pushLog('turn', `—— 第 ${this.round} 轮 · ${this.tag(p)} 的回合 ——`, p.seat);
      this.emit('turnstart', { seat: p.seat, round: this.round });

      // 万岁：回合开始时支持度大于 4，国力 +1
      if (this.hasSkill(p, 'wansui') && this.activeChar(p).sup > 4) {
        this.pushLog('skill', `${this.tag(p)}【万岁】：民心稳固，国力 +1。`);
        this.emit('skill', { seat: p.seat, skill: 'wansui' });
        this.changePower(p, 1, '万岁');
      }

      if (p.martial) {
        p.martial = false;
        this.pushLog('muted', `${this.tag(p)} 的戒严状态解除。`);
        this.emit('status', { seat: p.seat, status: 'martial-off' });
      }
      // 同盟只在“打出同盟者”的下个回合开始时到期
      if (p.allyWith !== null && p.allyWith !== undefined && p.allyOwner === p.seat) {
        const ally = this.players[p.allyWith];
        if (ally) { ally.allyWith = null; ally.allyOwner = null; }
        p.allyWith = null;
        p.allyOwner = null;
        this.pushLog('muted', `『同盟』到期（以打出者的回合为准）。`);
        this.emit('status', { seat: p.seat, status: 'ally-off' });
      }

      // 摸牌阶段
      this.draw(p, 2);
      this.emit('phase', { phase: 'play', seat: p.seat });

      if (p.silenced) {
        p.silenced = false;
        this.pushLog('danger', `${this.tag(p)} 仍笼罩在核威慑的阴影下，本回合无法出牌，也无法使用技能。`);
        this.emit('status', { seat: p.seat, status: 'silenced' });
        this.pending = { kind: 'forced-end', seat: p.seat };
      }
      return this.take();
    }

    nextSeat() {
      const n = this.players.length;
      let s = this.current;
      let found = false;
      for (let i = 1; i <= n; i++) {
        s = (s + 1) % n;
        if (this.players[s].alive) { found = true; break; }
      }
      if (!found) { this.checkWin(); return []; }
      this.current = s;
      this.turn++;
      this.round = Math.floor((this.turn - 1) / Math.max(1, this.players.length)) + 1;
      return this.beginTurn();
    }

    endPlay() {
      this._ev = [];
      const p = this.p;
      if (this.over || this.phase !== 'play') return [];
      const limit = this.activeChar(p).sup;
      if (p.hand.length > limit) {
        this.phase = 'discard';
        this.pending = { kind: 'discard', seat: p.seat, excess: p.hand.length - limit };
        this.pushLog('muted', `${this.tag(p)} 需弃置 ${p.hand.length - limit} 张手牌（上限 ${limit}）。`);
        this.emit('discard-required', { seat: p.seat, excess: p.hand.length - limit });
        return this.take();
      }
      return this.finishTurn();
    }

    commitDiscard(uids) {
      const p = this.p;
      if (!this.pending || this.pending.kind !== 'discard') return [];
      this._ev = [];
      const limit = this.activeChar(p).sup;
      let need = p.hand.length - limit;
      const set = new Set(uids || []);
      for (let i = p.hand.length - 1; i >= 0 && need > 0; i--) {
        if (set.has(p.hand[i].uid)) {
          this.discardPile.push(p.hand[i]);
          p.hand.splice(i, 1);
          need--;
        }
      }
      // 容错：不足则从末尾补
      while (need > 0 && p.hand.length > limit) {
        this.discardPile.push(p.hand.pop());
        need--;
      }
      this.emit('discard', { seat: p.seat, n: uids ? uids.length : 0 });
      this.pending = null;
      this.phase = 'play';
      return this.finishTurn();
    }

    finishTurn() {
      const p = this.p;
      // 恩情：回合结束时支持度 +1；若此时支持度大于 4，国力 +1
      if (p.alive && this.hasSkill(p, 'enqing')) {
        const before = this.activeChar(p).sup;
        this.changeSupport(p, 1, '恩情');
        const rule = this.cfg.enqingPowerRule || 'gt4';
        const baseSup = CHARS[this.activeChar(p).id].sup;
        const powerOk = rule === 'full' ? (before >= baseSup) : (before > 4);
        if (powerOk && p.alive) {
          this.pushLog('skill', `【恩情】：民心尚在，国力 +1。`);
          this.emit('skill', { seat: p.seat, skill: 'enqing' });
          this.changePower(p, 1, '恩情');
        }
      }
      if (p.alive && p.power <= 0) this.eliminate(p, '国力归零');
      this.phase = 'idle';
      this.emit('turnend', { seat: p.seat });
      const before = this.take();
      if (this.over) return before;
      const next = this.nextSeat();
      return before.concat(next);
    }

    // ------------------------------------------------------------ 出牌合法性
    canPlay(seat, uid) {
      const p = this.players[seat];
      if (!p || !p.alive) return { ok: false, why: '已出局' };
      if (this.over) return { ok: false, why: '对局结束' };
      if (seat !== this.current || this.phase !== 'play') return { ok: false, why: '不是你的出牌阶段' };
      if (p.silenced) return { ok: false, why: '核威慑：本回合无法出牌' };
      const card = p.hand.find(c => c.uid === uid);
      if (!card) return { ok: false, why: '手牌不存在' };
      const meta = CARDS[card.type];
      if (meta.cat === 'basic') {
        const free = this.hasSkill(p, 'baobian') && !p.freeCardUsed;
        const noCount = card.type === 'kill' && this.hasSkill(p, 'ansha');
        if (p.basicUsed >= 1 && !free && !noCount) return { ok: false, why: '本回合基本牌次数已用尽' };
      }
      if (card.type === 'heal') {
        const ch = this.activeChar(p);
        if (ch.hp >= CHARS[ch.id].hp) return { ok: false, why: '血量已满' };
      }
      if (card.type === 'ally' && p.allyWith !== null && p.allyWith !== undefined) {
        return { ok: false, why: '已在同盟状态' };
      }
      if (this.validTargets(seat, uid).length === 0) return { ok: false, why: '没有合法目标' };
      return { ok: true, card };
    }

    targetRule(type) {
      if (type === 'war' || type === 'kill' || type === 'opinion' || type === 'nuke' || type === 'ally') return 'other';
      return 'self';
    }

    validTargets(seat, uid) {
      const p = this.players[seat];
      const card = p.hand.find(c => c.uid === uid);
      if (!card) return [];
      const rule = this.targetRule(card.type);
      return this.players.filter(o => {
        if (!o.alive) return false;
        if (rule === 'other') {
          if (o.seat === seat) return false;
          if (o.martial) return false;
          return true;
        }
        return o.seat === seat;
      }).map(o => o.seat);
    }

    // ------------------------------------------------------------ 出牌
    playCard(seat, uid, targetSeat) {
      const check = this.canPlay(seat, uid);
      if (!check.ok) return [];
      this._ev = [];
      const p = this.players[seat];
      const card = check.card;
      const meta = CARDS[card.type];
      const tgt = this.players[targetSeat];

      // 移除手牌
      p.hand.splice(p.hand.indexOf(card), 1);
      this.discardPile.push(card);
      this.stats.cardsPlayed++;
      p.cardsThisTurn++;
      this.emit('play', { seat, card: card.type, uid, target: targetSeat });
      // 记录「打出」这一条在战报中的位置：等结算信息都记完后，把它插回最前面，
      // 这样战报读起来是「打出 → 结算结果 / 技能生效」，而不是结果反在打出之前。
      this.pushLog('play', `${this.tag(p)} 打出【${meta.name}】${tgt ? '→ ' + this.tag(tgt) : ''}`);
      // 之后所有结算日志都会插到这条后面
      this.__playLogIdx = this.logs.length - 1;

      // 基本牌次数（暗杀：刺杀不占次数）
      const free = this.hasSkill(p, 'baobian') && !p.freeCardUsed;
      const anshaKill = card.type === 'kill' && this.hasSkill(p, 'ansha');
      if (meta.cat === 'basic') {
        if (anshaKill) {
          this.emit('skill', { seat, skill: 'ansha' });
        } else if (free) {
          p.freeCardUsed = true;
          this.pushLog('skill', `${this.tag(p)}【豹变】第 1 张手牌不占用次数。`);
          this.emit('skill', { seat, skill: 'baobian' });
        } else {
          p.basicUsed++;
        }
      }

      // 战略牌结算：关税（别人打出时摸牌）与投资（自己下回合额度 +1）
      if (meta.cat === 'elite') {
        this.players.forEach(o => {
          if (!o.alive || !this.hasSkill(o, 'guanshui')) return;
          if (o.seat === seat) return;   // 关税只赚「别人的」战略牌，自己打出的不算
          this.draw(o, 1);
          this.pushLog('skill', `${this.tag(o)}【关税】：别人打出战略牌，收关税摸一张牌。`);
          this.emit('skill', { seat: o.seat, skill: 'guanshui' });
        });
        if (this.hasSkill(p, 'touzi')) {
          p.bonusPlays = (p.bonusPlays || 0) + 1;
          this.pushLog('skill', `${this.tag(p)}【投资】：下个回合可出基本牌 +1（累计 ${p.bonusPlays}）。`);
          this.emit('skill', { seat, skill: 'touzi' });
        }
      }

      // 连破：连续刺杀之后强化下一张战争
      let warExtra = 0;
      if (card.type === 'kill') {
        p.killStreak = (p.killStreak || 0) + 1;
      } else {
        if (card.type === 'war' && this.hasSkill(p, 'lianpo') && (p.killStreak || 0) > 2) {
          warExtra = 1;
          this.pushLog('skill', `${this.tag(p)}【连破】杀气未散：这张【战争】额外打击 1 点国力。`);
          this.emit('skill', { seat, skill: 'lianpo' });
        }
        p.killStreak = 0;
      }

      // 费用
      if (card.type === 'war') {
        const cost = this.hasSkill(p, 'qiongbing') ? 2 : 1;
        this.changePower(p, -cost, '战争·军费');
      } else if (card.type === 'nuke') {
        this.pushLog('danger', `${this.tag(p)} 按下了核按钮，国内反战浪潮汹涌（支持度-2）。`);
        this.changeSupport(p, -2, '核威慑·政治反噬');
      }
      if (this.over) return this.take();

      // 谋算：目标可以转移（仅限指向他人的牌）
      const canMousuan = tgt && tgt.seat !== seat && tgt.alive && this.hasSkill(tgt, 'mousuan') && tgt.hand.length >= 2 && !tgt.martial;
      if (canMousuan) {
        const candidates = this.mousuanTargets(seat, targetSeat);
        if (candidates.length) {
          this.pending = {
            kind: 'mousuan', seat: tgt.seat, caster: seat, card: card.type,
            target: targetSeat, candidates, extra: warExtra
          };
          this.emit('pending', { kind: 'mousuan', seat: tgt.seat });
          return this.take();
        }
      }
      this.resolveCard(seat, card.type, targetSeat, warExtra);
      return this.take();
    }

    mousuanTargets(casterSeat, selfSeat) {
      return this.players.filter(o => o.alive && o.seat !== selfSeat && o.seat !== casterSeat && !o.martial)
        .map(o => o.seat);
    }

    resolvePending(choice) {
      const pend = this.pending;
      this._ev = [];
      if (!pend) return [];
      if (pend.kind !== 'mousuan') return [];
      const tgt = this.players[pend.seat];
      this.pending = null;
      let finalTarget = pend.target;
      if (choice && choice.accept && choice.discard && choice.discard.length >= 2) {
        const removed = [];
        choice.discard.forEach(uid => {
          const i = tgt.hand.findIndex(c => c.uid === uid);
          if (i >= 0) removed.push(tgt.hand.splice(i, 1)[0]);
        });
        if (removed.length >= 2) {
          removed.forEach(c => this.discardPile.push(c));
          finalTarget = (choice.newTarget !== undefined && choice.newTarget !== null) ? choice.newTarget : pend.target;
          this.emit('skill', { seat: tgt.seat, skill: 'mousuan', target: finalTarget });
          this.pushLog('skill', `${this.tag(tgt)}【谋算】：弃置 ${removed.length} 张手牌，将目标转移给 ${this.tag(this.players[finalTarget])}。`);
        }
      } else {
        this.pushLog('muted', `${this.tag(tgt)} 放弃【谋算】。`);
      }
      this.resolveCard(pend.caster, pend.card, finalTarget, pend.extra || 0);
      return this.take();
    }

    resolveCard(casterSeat, type, targetSeat, extra) {
      extra = extra || 0;
      const caster = this.players[casterSeat];
      const tgt = this.players[targetSeat];
      const meta = CARDS[type];
      switch (type) {
        case 'war': {
          const dmg = (this.hasSkill(caster, 'qiongbing') ? 4 : 2) + extra;
          if (this.hasSkill(caster, 'qiongbing')) this.pushLog('skill', `${this.tag(caster)}【穷兵】：战争绞杀加倍。`);
          this.changePower(tgt, -dmg, extra ? '战争·连破' : '战争');
          break;
        }
        case 'kill': {
          const victimChar = this.activeChar(tgt);
          // 效死：金正恩消耗 2 点支持度免掉这记刺杀
          // 策略：always = 够 2 点就挡；lethal = 只在会被打死时才挡
          const xiaosiPolicy = this.cfg.xiaosiPolicy || 'always';
          const xiaosiMinSup = this.cfg.xiaosiMinSup === undefined ? 2 : this.cfg.xiaosiMinSup;
          // 每回合限一次（cfg.xiaosiPerTurn 开启时生效），避免对刺杀完全免疫
          const xiaosiLimit = this.cfg.xiaosiLimit || 'life';
          const xiaosiOnce = (xiaosiLimit === 'turn' && tgt.xiaosiTurn === this.turn) ||
            (xiaosiLimit === 'life' && tgt.xiaosiUsed);
          const xiaosiCost = this.cfg.xiaosiCost === undefined ? 2 : this.cfg.xiaosiCost;
          const xiaosiOk = this.hasSkill(tgt, 'xiaosi') && !xiaosiOnce &&
            this.activeChar(tgt).sup >= Math.max(xiaosiMinSup, xiaosiCost) &&
            (xiaosiPolicy === 'always' || this.activeChar(tgt).hp <= 1);
          if (xiaosiOk) {
            this.pushLog('skill', `${this.tag(tgt)}【效死】：民众扑上来挡刀，消耗 2 点支持度免除伤害。`);
            this.emit('skill', { seat: tgt.seat, skill: 'xiaosi' });
            tgt.xiaosiTurn = this.turn;
            tgt.xiaosiUsed = true;
            this.changeSupport(tgt, -xiaosiCost, '效死');
          } else {
            this.changeHp(tgt, -1, '刺杀');
          }
          if (this.hasSkill(caster, 'ansha') && victimChar.status === 'dead') {
            this.pushLog('skill', `${this.tag(caster)}【暗杀】得手：${this.tag(tgt)} 国力-1。`);
            this.changePower(tgt, -1, '暗杀');
          }
          break;
        }
        case 'opinion':
          this.changeSupport(tgt, -1, '舆论');
          break;
        case 'ally':
          this.linkAlly(caster, tgt);
          break;
        case 'heal':
          this.changeHp(caster, 1, '疗养');
          break;
        case 'oil':
          this.changeSupport(caster, 1, '石油');
          this.changePower(caster, 2, '石油');
          break;
        case 'nuke':
          tgt.silenced = true;
          this.emit('status', { seat: tgt.seat, status: 'nuked' });
          this.pushLog('danger', `☢ ${this.tag(tgt)} 遭受核威慑：下个回合无法出牌或使用技能。`);
          break;
      }
      // 冷血：本回合有战争被打出
      if (type === 'war') {
        this.players.forEach(o => {
          if (o.alive && this.hasSkill(o, 'lengxue') && o.lengxueTurn !== this.turn) {
            o.lengxueTurn = this.turn;
            this.draw(o, 1);
            this.emit('skill', { seat: o.seat, skill: 'lengxue' });
            this.pushLog('skill', `${this.tag(o)}【冷血】嗅到了战争的气息，摸一张牌。`);
          }
        });
      }
      this.checkWin();
      this.emit('resolved', { caster: casterSeat, card: type, target: targetSeat });
      // 结算结束：恢复正常追加顺序
      this.__playLogIdx = null;
    }

    linkAlly(a, b) {
      a.allyWith = b.seat;
      b.allyWith = a.seat;
      a.allyOwner = a.seat;
      b.allyOwner = a.seat;
      this.emit('ally', { a: a.seat, b: b.seat });
      this.pushLog('ally', `🤝 ${this.tag(a)} 与 ${this.tag(b)} 缔结同盟：国力同增共减，直至 ${this.tag(a)} 的下个回合。`);
    }

    // ------------------------------------------------------------ 技能
    canUseSkill(seat, skillId) {
      const p = this.players[seat];
      if (!p || !p.alive || this.over) return { ok: false, why: '无法行动' };
      if (seat !== this.current || this.phase !== 'play') return { ok: false, why: '不是你的出牌阶段' };
      if (p.silenced) return { ok: false, why: '核威慑：无法使用技能' };
      if (!this.hasSkill(p, skillId)) return { ok: false, why: '当前角色没有该技能' };
      if (skillId === 'jiaoyi') {
        if (p.jiaoyiUsed) return { ok: false, why: '本阶段已使用过' };
        if (!p.hand.length) return { ok: false, why: '没有手牌可交出' };
        if (this.players.filter(o => o.alive && o.seat !== seat).length === 0) return { ok: false, why: '没有其他玩家' };
      }
      if (skillId === 'diaocha') {
        if (p.diaochaUsed) return { ok: false, why: '本阶段已使用过' };
        if (!this.players.some(o => o.alive && o.seat !== seat && o.hand.length)) return { ok: false, why: '没有可调查的目标' };
      }
      if (skillId === 'jieyan') {
        if (p.jieyanUsed) return { ok: false, why: '限定技已使用' };
        if (p.martial) return { ok: false, why: '已在戒严状态' };
      }
      if (skillId === 'yinzhan') {
        if (p.power <= 0) return { ok: false, why: '国力不足' };
      }
      if (skillId === 'gaige') {
        if (p.gaigeUsed) return { ok: false, why: '本次执政已使用过' };
      }
      if (skillId === 'kaifang') {
        if (p.kaifangUsed) return { ok: false, why: '本阶段已使用过' };
      }
      if (skillId === 'maga') {
        if (p.magaUsed) return { ok: false, why: '本次执政已使用过' };
        if (this.activeChar(p).sup <= 0) return { ok: false, why: '支持度为 0，无法兑现' };
      }
      return { ok: true };
    }

    useSkill(seat, skillId, arg) {
      const check = this.canUseSkill(seat, skillId);
      if (!check.ok) return [];
      this._ev = [];
      const p = this.players[seat];
      const argV = arg || {};

      if (skillId === 'jiaoyi') {
        const cardIdx = p.hand.findIndex(c => c.uid === argV.card);
        const target = this.players[argV.target];
        if (cardIdx < 0 || !target || !target.alive || target.seat === seat) return [];
        const card = p.hand.splice(cardIdx, 1)[0];
        target.hand.push(card);
        p.jiaoyiUsed = true;
        this.emit('skill', { seat, skill: 'jiaoyi', target: target.seat, card: card.type });
        this.pushLog('skill', `${this.tag(p)}【交谊】：将一张手牌交给 ${this.tag(target)}。`);
        this.draw(p, 2);
        this.changePower(p, 1, '交谊');
        return this.take();
      }

      if (skillId === 'diaocha') {
        const target = this.players[argV.target];
        if (!target || !target.alive || target.seat === seat || !target.hand.length) return [];
        const idx = Math.floor(this.rng() * target.hand.length);
        const card = target.hand[idx];
        p.diaochaUsed = true;
        this.emit('skill', { seat, skill: 'diaocha', target: target.seat, card: card.type, idx });
        this.pushLog('skill', `${this.tag(p)}【调查】掀开了 ${this.tag(target)} 的一张底牌：<b class="cardname">【${CARDS[card.type].name}】</b>。`);
        return this.take();
      }

      if (skillId === 'jieyan') {
        p.jieyanUsed = true;
        p.martial = true;
        this.emit('skill', { seat, skill: 'jieyan' });
        this.emit('status', { seat, status: 'martial' });
        this.pushLog('skill', `${this.tag(p)}【戒严】：部队开上街头，直到下个回合开始，他无法成为任何牌或技能的目标。`);
        return this.take();
      }

      if (skillId === 'gaige') {
        p.gaigeUsed = true;
        this.emit('skill', { seat, skill: 'gaige' });
        this.pushLog('skill', `${this.tag(p)}【改革】：放开手脚，国力 +4。`);
        this.changePower(p, 4, '改革');
        return this.take();
      }

      if (skillId === 'kaifang') {
        p.kaifangUsed = true;
        this.emit('skill', { seat, skill: 'kaifang' });
        this.pushLog('skill', `${this.tag(p)}【开放】：以 1 点支持度换取 1 点国力。`);
        this.changeSupport(p, -1, '开放');
        if (p.alive) this.changePower(p, 1, '开放');
        return this.take();
      }

      if (skillId === 'maga') {
        const ch = this.activeChar(p);
        const gain = ch.sup;
        p.magaUsed = true;
        this.pushLog('skill', `【MAGA】：把  点民心全部兑换成国力，随后下野。`);
        this.emit('skill', { seat, skill: 'maga', gain: gain });
        this.changePower(p, gain, 'MAGA');
        if (this.over) return this.take();
        this.fall(p, 'maga');
        return this.take();
      }

      if (skillId === 'yinzhan') {
        const attacker = this.players[argV.attacker];
        const victim = this.players[argV.victim];
        if (!attacker || !victim || !attacker.alive || !victim.alive) return [];
        if (victim.seat === attacker.seat || victim.martial) return [];
        // 视为「开战方对被打方使用一张【战争】」：开战方要照常付军费，
        // 穷兵（大帝）的军费 2 / 伤害 4 同样适用。拜登自己另付 1 点。
        const qiong = this.hasSkill(attacker, 'qiongbing');
        const cost = qiong ? 2 : 1;
        const dmg = qiong ? 4 : 2;
        p.yinzhanCount++;
        this.emit('skill', { seat, skill: 'yinzhan', attacker: attacker.seat, victim: victim.seat });
        this.pushLog('skill',
          `${this.tag(p)}【引战】：花掉 1 点国力，让 ${this.tag(attacker)} 对 ${this.tag(victim)} 开战` +
          `（${this.tag(attacker)} 付军费 ${cost}，${this.tag(victim)} 国力 -${dmg}）。`);
        this.changePower(p, -1, '引战');
        if (this.over) return this.take();
        this.changePower(attacker, -cost, '引战·军费');
        if (this.over) return this.take();
        this.changePower(victim, -dmg, `${attacker.name}的战争`);
        this.players.forEach(o => {
          if (o.alive && this.hasSkill(o, 'lengxue') && o.lengxueTurn !== this.turn) {
            o.lengxueTurn = this.turn;
            this.draw(o, 1);
            this.emit('skill', { seat: o.seat, skill: 'lengxue' });
          }
        });
        this.checkWin();
        return this.take();
      }
      return this.take();
    }

    // ------------------------------------------------------------ 调试 / 统计
    snapshot() {
      return {
        turn: this.turn, round: this.round, current: this.current, phase: this.phase,
        over: this.over, winner: this.winner ? this.winner.seat : null,
        players: this.players.map(p => ({
          seat: p.seat, name: p.name, alive: p.alive, power: p.power, hand: p.hand.length,
          char: p.chars[p.activeIdx].id, hp: p.chars[p.activeIdx].hp, sup: p.chars[p.activeIdx].sup,
          chars: p.chars.map(c => c.id + ':' + c.status)
        }))
      };
    }
  }

  function CHAR_OPTS(p) { return CHARS[p.chars[p.activeIdx].id]; }

  const IC = {
    Game, CARDS, CHARS, CHAR_LIST, CARD_ORDER, buildDeck, shuffle, mulberry32, SEAT_CLS
  };
  root.IC = IC;
  if (typeof module !== 'undefined' && module.exports) module.exports = IC;
})(typeof window !== 'undefined' ? window : globalThis);
