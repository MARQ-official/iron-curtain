/* =========================================================================
 * 联机对战 · 房号模式客户端
 *  - 创建 / 加入 4 位房号
 *  - 2–5 人，座位图实时同步，房主可用 AI 补位
 *  - 开局后服务器权威计算，客户端只发指令、渲染状态
 *  - 其余玩家只显示手牌数量，不暴露内容
 *  - 未连服务器（单文件版 / 静态托管）时自动隐藏联机入口
 * ========================================================================= */
(function () {
  'use strict';
  if (typeof window.IC === 'undefined') return;
  var IC = window.IC, ART = window.ART;

  /* ======================================================================
   * 默认联机服务器
   *   留空 '' = 不预设。玩家靠「邀请链接」或自己填房主地址进入。
   *   若以后有固定的公共服务器，把它填在这里即可（例如 '1.2.3.4:6642'），
   *   玩家就完全不用填地址了。
   * ==================================================================== */
  var DEFAULT_SERVER = '';

  function $(s, r) { return (r || document).querySelector(s); }
  function qAll(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function ui() { return window.__ic; }
  function toast(msg, kind) {
    var layer = $('#toastLayer');
    if (!layer) return;
    var d = document.createElement('div');
    d.className = 'toast' + (kind ? ' ' + kind : '');
    d.textContent = msg;
    layer.appendChild(d);
    setTimeout(function () { d.remove(); }, 2900);
  }

  var net = {
    ws: null,
    id: null,
    code: null,
    seat: -1,
    host: false,
    names: [],
    state: null,
    view: null,
    online: false,
    reconnect: 0
  };
  window.__net = net;

  // ---------------------------------------------------------------- 样式
  var css = [
    '.icn-layer{position:absolute;inset:0;z-index:80;display:none;align-items:center;justify-content:center;',
    'background:rgba(2,6,10,.78);backdrop-filter:blur(3px)}',
    '.icn-layer.on{display:flex}',
    '.icn-panel{width:760px;max-height:760px;display:flex;flex-direction:column;border:1px solid rgba(140,205,228,.35);',
    'background:linear-gradient(180deg,rgba(9,21,30,.99),rgba(4,10,15,.99));box-shadow:0 40px 100px rgba(0,0,0,.85)}',
    '.icn-head{display:flex;align-items:center;gap:12px;padding:14px 20px;border-bottom:1px solid rgba(120,190,215,.16)}',
    '.icn-head h3{font-family:var(--f-title);font-size:20px;letter-spacing:.18em;margin:0}',
    '.icn-head em{font-family:var(--f-num);font-style:normal;font-size:9px;letter-spacing:.3em;color:rgba(140,195,212,.45)}',
    '.icn-x{margin-left:auto;font-size:14px;color:rgba(180,205,215,.6);padding:4px 8px;cursor:pointer}',
    '.icn-body{padding:18px 20px;overflow-y:auto;font-size:12.5px;line-height:1.8;color:rgba(214,224,222,.85)}',
    '.icn-row{display:flex;gap:10px;align-items:center;margin-bottom:12px}',
    '.icn-row label{width:64px;font-size:10px;letter-spacing:.14em;color:rgba(150,200,215,.6)}',
    '.icn-input{flex:1;height:34px;padding:0 12px;background:rgba(8,18,26,.9);border:1px solid rgba(120,190,215,.3);',
    'color:#eef8f8;font-size:14px;letter-spacing:.2em;outline:none}',
    '.icn-input:focus{border-color:rgba(150,225,245,.75)}',
    '.icn-code{font-family:var(--f-num);font-size:44px;letter-spacing:.3em;color:#bfe9f6;',
    'text-shadow:0 0 30px rgba(120,212,232,.5)}',
    '.icn-seats{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 14px}',
    '.icn-seat{width:132px;padding:8px 10px;border:1px solid rgba(120,190,215,.25);background:rgba(10,22,31,.85)}',
    '.icn-seat.ai{border-style:dashed;opacity:.8}',
    '.icn-seat.me{border-color:rgba(150,225,245,.7);box-shadow:0 0 16px rgba(90,190,215,.25)}',
    '.icn-seat b{display:block;font-size:12px;letter-spacing:.04em}',
    '.icn-seat span{display:block;font-size:10px;color:rgba(170,195,205,.6);margin-top:2px}',
    '.icn-seat i{font-style:normal;font-size:9px;padding:1px 5px;border:1px solid currentColor;float:right}',
    '.icn-seat .ok{color:#9ff0c4}.icn-seat .wait{color:#ffd28a}',
    '.icn-actions{display:flex;gap:10px;flex-wrap:wrap}',
    '.icn-actions .btn{min-width:150px;padding:9px 16px}',
    '.icn-actions .btn b{font-size:15px}',
    '.icn-pick{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 14px}',
    '.icn-pick .m-dcard{width:104px;flex:none;border:1px solid rgba(120,190,215,.25);cursor:pointer;overflow:hidden}',
    '.icn-pick .m-dcard.sel{border-color:rgba(150,225,245,.8);box-shadow:0 0 14px rgba(90,190,215,.3)}',
    '.icn-pick .m-dcard.succ{border-color:rgba(207,174,98,.8)}',
    '.icn-pick .dc-art{height:64px;overflow:hidden}.icn-pick .dc-art svg{width:100%;height:100%;display:block}',
    '.icn-pick .dc-name{font-size:11px;text-align:center;padding:3px 0}',
    '.icn-ai{display:flex;gap:6px}',
    '.icn-ai button{width:34px;height:30px;border:1px solid rgba(120,190,215,.3);background:rgba(10,22,31,.9);color:#dfe9ea;cursor:pointer}',
    '.icn-ai button.on{border-color:rgba(150,225,245,.8);color:#bfe9f6}',
    '.icn-chat{max-height:120px;overflow-y:auto;border-top:1px dashed rgba(120,190,215,.2);margin-top:12px;padding-top:8px;font-size:11px}',
    '.icn-chat div{padding:1px 0;color:rgba(200,215,218,.8)}',
    '.turn-who.mine{color:#bfe9f6}',
    '.online-banner{position:absolute;left:50%;top:62px;transform:translateX(-50%);z-index:57;padding:2px 14px;',
    'font-size:11px;letter-spacing:.12em;border:1px solid rgba(150,225,245,.45);background:rgba(6,16,23,.9);color:#bfe9f6}',
    '.online-banner b{font-family:var(--f-num);letter-spacing:.2em}'
  ].join('\n');

  function style() {
    if ($('#icn-style')) return;
    var st = document.createElement('style');
    st.id = 'icn-style';
    st.textContent = css;
    document.head.appendChild(st);
  }

  // ---------------------------------------------------------------- 连接
  // 联机服务器地址，优先级从上到下：
  //   1) window.__IC_WS_URL
  //   2) 网址参数 ?ws=ws://1.2.3.4:8080/ws
  //   3) 本机保存的地址（高级用户在大厅里改过）
  //   4) 程序内置的默认服务器（DEFAULT_SERVER）
  //   5) 当前网页所在主机 /ws
  function savedAddr() {
    try { return localStorage.getItem('ic_ws') || ''; } catch (e) { return ''; }
  }
  function normalizeAddr(v) {
    v = String(v || '').trim();
    if (!v) return '';
    if (/^wss?:\/\//i.test(v)) return v;
    var scheme = location.protocol === 'https:' ? 'wss://' : 'ws://';
    v = v.replace(/^\/+/, '');
    // 带路径就照用，只有 host:port 时补 /ws
    return scheme + (v.indexOf('/') >= 0 ? v : v + '/ws');
  }
  function wsUrl() {
    // 优先级：邀请链接里的 ?ws= 最高 —— 别人发来的链接必须能覆盖本地记录，
    // 否则玩家填过一次地址后，再点别人的邀请就进不去了。
    var fromUrl = '';
    try { fromUrl = new URLSearchParams(location.search).get('ws') || ''; } catch (e) { fromUrl = ''; }
    var override = fromUrl || window.__IC_WS_URL || '';
    if (!override) override = savedAddr();
    if (!override) override = DEFAULT_SERVER;
    if (override) return normalizeAddr(override);
    // 用 file:// 打开（单文件版 / APK）且没配地址时，location.host 是空的，
    // 不能拼出 "ws:///ws" 这种无效地址 —— 返回空串，让调用方提示用户去填地址。
    if (!location.host) return '';
    var p = location.protocol === 'https:' ? 'wss://' : 'ws://';
    return p + location.host + '/ws';
  }

  function probe(cb) {
    if (window.__IC_NO_SERVER) { cb(false); return; }
    if (!window.WebSocket) { cb(false); return; }
    var url = wsUrl();
    if (!url) { cb(false); return; }
    var done = false;
    var sock;
    try { sock = new WebSocket(url); } catch (e) { cb(false); return; }
    var timer = setTimeout(function () {
      if (done) return;
      done = true;
      try { sock.close(); } catch (e) { }
      cb(false);
    }, 2500);
    sock.onopen = function () {
      if (done) return;
      done = true;
      clearTimeout(timer);
      net.ws = sock;
      net.url = url;
      net.online = true;
      bindSocket(sock);
      cb(true);
    };
    sock.onerror = function () {
      if (done) return;
      done = true;
      clearTimeout(timer);
      cb(false);
    };
  }

  // 确保有一条可用的连接：已有就直接用，没有就新建
  function ensureSocket(cb) {
    if (net.ws && net.ws.readyState === 1) { cb(true); return; }
    if (window.__IC_NO_SERVER || !window.WebSocket) { cb(false); return; }
    var url = wsUrl();
    if (!url) { cb(false); return; }   // 还没填服务器地址
    // https 页面只能连 wss，连 ws 会被浏览器直接拦掉，提前给出可读的原因
    if (location.protocol === 'https:' && /^ws:\/\//i.test(url)) {
      net.lastError = 'MIXED';
      cb(false);
      return;
    }
    var sock;
    try { sock = new WebSocket(url); } catch (e) { cb(false); return; }
    var done = false;
    var timer = setTimeout(function () {
      if (done) return;
      done = true;
      try { sock.close(); } catch (e) { }
      cb(false);
    }, 5000);
    sock.onopen = function () {
      if (done) return;
      done = true;
      clearTimeout(timer);
      net.ws = sock;
      net.url = url;
      net.lastError = null;
      net.online = true;
      bindSocket(sock);
      cb(true);
    };
    sock.onerror = function () {
      if (done) return;
      done = true;
      clearTimeout(timer);
      cb(false);
    };
  }

  function bindSocket(sock) {
    sock.onmessage = function (ev) {
      var msg;
      try { msg = JSON.parse(ev.data); } catch (e) { return; }
      handle(msg);
    };
    sock.onclose = function () {
      net.online = false;
      if (net.code) {
        toast('与服务器的连接已断开', 'warn');
        net.code = null;
        closeLayer();
      }
    };
  }

  function sendObj(obj) {
    if (net.ws && net.ws.readyState === 1) net.ws.send(JSON.stringify(obj));
  }

  // ---------------------------------------------------------------- 处理服务器消息
  function handle(msg) {
    switch (msg.t) {
      case 'hello':
        net.id = msg.id;
        break;
      case 'joined':
        net.code = msg.code;
        net.seat = msg.seat;
        net.host = msg.seat === 0;
        net.draft = { starter: null, succ: null };
        renderLobby();
        break;
      case 'state':
        net.state = msg;
        net.host = msg.hostId === net.id;
        if (net.seat >= 0) {
          var me = msg.seats.find(function (s) { return s.seat === net.seat; });
          if (me) net.host = msg.hostId === net.id;
        }
        if (msg.started) {
          try { enterTable(); } catch (e) { window.__netErr2 = String(e && (e.stack || e.message)); }
        } else {
          renderLobby();
        }
        break;
      case 'game':
        net.msgCount = (net.msgCount || 0) + 1;
        net.view = msg;
        net.lastViewAt = Date.now();
        net.__pendingView = msg;
        var prevStarted = net.gameSeen;
        net.gameSeen = true;
        if (!prevStarted) { try { enterTable(); } catch (e) { window.__netErr2 = String(e && (e.stack || e.message)); } }
        if (window.__netDbg) window.__netDbg.push('game msg current=' + msg.current);
        try {
          applyView(msg);
        } catch (e) {
          window.__netErr = String(e && (e.stack || e.message));
          toast('渲染失败: ' + (e && e.message), 'warn');
        }
        break;
      case 'chat':
        appendChat(msg.name, msg.text);
        break;
      case 'error':
        toast(msg.msg || '操作失败', 'warn');
        var s = $('#icnErr');
        if (s) s.textContent = msg.msg || '';
        break;
    }
  }

  // ---------------------------------------------------------------- 大厅界面
  function layer() {
    var l = $('#icnLayer');
    if (l) return l;
    l = document.createElement('div');
    l.id = 'icnLayer';
    l.className = 'icn-layer';
    $('#stage').appendChild(l);
    return l;
  }

  function closeLayer() {
    var l = $('#icnLayer');
    if (l) l.classList.remove('on');
    window.__netLayerOpen = false;
  }

  function isLayerOpen() {
    var l = $('#icnLayer');
    return !!(l && l.classList.contains('on'));
  }

  function openLayer() {
    style();
    var l = layer();
    l.classList.add('on');
    l.innerHTML = '<div class="icn-panel">' +
      '<div class="icn-head"><h3>联机对战</h3><em>ONLINE ROOM</em><span class="icn-x" data-x>✕</span></div>' +
      '<div class="icn-body">' + mainHtml() + '</div></div>';
    l.querySelector('[data-x]').onclick = function () { closeLayer(); };
    bindMain();
  }

  function mainHtml() {
    var cur = activeUrl();
    var preCode = roomFromUrl();
    return '<p style="color:rgba(160,195,205,.7);font-size:11px;margin-top:0">' +
      '输入昵称后创建房间，把 4 位房号发给朋友即可一起玩。支持 2–5 人，人不够可以用电脑补位。</p>' +
      '<div class="icn-row"><label>昵称</label><input class="icn-input" id="icnName" maxlength="12" value="' + esc(localStorageName()) + '"/></div>' +
      '<div class="icn-row"><label>房号</label><input class="icn-input" id="icnCode" maxlength="4" placeholder="加入时填房号；创建时可留空自动生成" value="' + esc(preCode) + '"/></div>' +
      '<div class="icn-actions">' +
        '<button class="btn btn-primary" id="icnCreate"><b>创建房间</b><em>CREATE</em></button>' +
        '<button class="btn" id="icnJoin"><b>加入房间</b><em>JOIN</em></button>' +
      '</div>' +
      '<div id="icnStatus" style="font-size:11px;margin-top:8px;color:rgba(160,195,205,.6)"></div>' +
      '<div id="icnErr" style="color:#ffb08a;font-size:11px;margin-top:6px;min-height:16px"></div>' +
      // 服务器地址默认收起，普通玩家不用管；要连别人主机时点开填 IP:端口
      '<details id="icnServerBox" style="margin-top:12px">' +
        '<summary style="cursor:pointer;font-size:10px;letter-spacing:.08em;color:rgba(140,180,195,.45)">' +
          '联机服务器：' + esc(cur ? cur.replace(/^wss?:\/\//, '') : '未设置（用邀请链接或在此填写）') + '（点此修改）' +
        '</summary>' +
        '<div class="icn-row" style="margin-top:8px"><label>地址</label>' +
          '<input class="icn-input" id="icnServer" placeholder="例如 192.168.1.5:6642 或 域名:端口" value="' + esc(savedAddr()) + '"/>' +
        '</div>' +
        '<div style="font-size:10px;color:rgba(140,180,195,.45);margin-top:6px">' +
          '填房主的 IP:端口 就能进他的房间；留空则用内置服务器。改完请重新打开联机大厅。</div>' +
      '</details>';
  }

  // 连不上时的提示
  function defaultHint() {
    if (net.lastError === 'MIXED') {
      return '页面是 https，只能连加密的 wss://。请让房主用 Cloudflare 隧道（自带 https），' +
        '或改用不加密的 http 页面打开游戏。';
    }
    if (DEFAULT_SERVER) {
      return '连不上服务器（' + DEFAULT_SERVER + '），可能服务器未开或网络不通';
    }
    return '未连接 —— 请向房主要「邀请链接」，或在下方填房主的 IP:端口';
  }

  function setStatus(text, ok) {
    var el = $('#icnStatus');
    if (!el) return;
    el.textContent = text || '';
    el.style.color = ok ? 'rgba(140,230,180,.9)' : 'rgba(255,176,138,.9)';
  }

  // 房间里显示连的是哪台服务器（file:// 打开时 location.origin 是空的，不能直接用它）
  // 当前实际连着的地址；没连过就退回「将要连的地址」
  function activeUrl() { return net.url || wsUrl() || ''; }

  // 给人看的「服务器地址」。127.0.0.1 / localhost 对别人没意义（那是他自己电脑），
  // 所以要提示房主换成局域网 IP 或公网地址。
  function isLoopbackAddress(u) {
    return /^(wss?:\/\/)?(127\.0\.0\.1|localhost|\[::1\])(:|\/|$)/i.test(String(u || ''));
  }

  // 服务器有没有告诉我们「对外该用什么地址」（公网 IP / 局域网 IP）
  function publicHint() {
    return (net.state && net.state.publicAddr) || '';
  }

  // 房主如果连的是本机地址，提醒他：127.0.0.1 只对自己有效
  function localHint() {
    var u = publicHint() || serverLabel();
    if (!isLoopbackAddress(u)) return '';
    return '<div style="margin-top:6px;font-size:10px;line-height:1.5;color:#ffb08a;max-width:250px">' +
      '⚠ 现在是本机地址，朋友用不了。请让他们填你的局域网 IP，' +
      '或把服务器暴露到公网（Cloudflare 隧道 / SakaiFrp）。</div>';
  }

  // 生成邀请文本：网页版给「链接 + 房号」，单文件版（file://）给「服务器地址 + 房号」
  function inviteText() {
    var u = (activeUrl() || '').replace(/^wss?:\/\//, '');
    var code = net.code || '';
    var isFile = location.protocol === 'file:';
    var addr = publicHint() || u;

    // 页面地址也要换成公网地址，否则朋友点开 127.0.0.1 会打到他自己电脑
    var pageProto = location.protocol === 'https:' ? 'https://' : 'http://';
    var pageBase = pageProto + addr + '/';
    if (isFile) {
      return '【铁幕博弈】联机房间 ' + code + '\n服务器：' + addr +
        '\n（打开游戏 → 联机对战 → 点「服务器」填上面的地址 → 输入房号 ' + code + '）';
    }
    // 如果当前页面的 host 和公网地址不一致（比如你在本机开、朋友要走公网），
    // 链接的页面部分用公网地址，服务端参数也用它
    var link = pageBase + '?ws=' + encodeURIComponent(addr) + '&room=' + encodeURIComponent(code);
    return '【铁幕博弈】联机房间 ' + code + '\n点开直接加入：' + link;
  }

  function copyText(text, okMsg) {
    function done() { toast(okMsg || '已复制到剪贴板', 'ok'); }
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        done();
      } catch (e) {
        // 实在复制不了就把内容显示出来让用户手抄
        window.prompt('复制下面的内容发给朋友：', text);
      }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else fallback();
  }

  function copyInvite() {
    copyText(inviteText(), '邀请已复制，发给朋友即可');
  }

  // 从网址里带出房号：?room=1234 或 #room=1234
  function roomFromUrl() {
    var v = '';
    try { v = new URLSearchParams(location.search).get('room') || ''; } catch (e) { v = ''; }
    if (!v) {
      var m = String(location.hash || '').match(/room=(\d{4})/);
      if (m) v = m[1];
    }
    return /^\d{4}$/.test(v) ? v : '';
  }

  function serverLabel() {
    var u = activeUrl();
    return u ? u.replace(/^wss?:\/\//, '') : '未设置';
  }

  function localStorageName() {
    try { return localStorage.getItem('ic_name') || ''; } catch (e) { return ''; }
  }
  function saveName(n) {
    try { localStorage.setItem('ic_name', n); } catch (e) { }
  }

  function bindMain() {
    var create = $('#icnCreate'), join = $('#icnJoin'), srv = $('#icnServer'), codeEl = $('#icnCode');

    // 服务器地址改了就记住，下次打开自动带上
    if (srv) srv.onchange = function () {
      var v = (srv.value || '').trim();
      try {
        if (v) localStorage.setItem('ic_ws', v);
        else localStorage.removeItem('ic_ws');
      } catch (e) { }
      setStatus('地址已保存，重新打开联机即可生效', true);
    };

    function connectThen(fn) {
      var seq = ++connSeq;
      setStatus('正在连接服务器 …', true);
      ensureSocket(function (ok) {
        if (seq !== connSeq) return;   // 已被更新的连接请求取代，丢弃过期回调
        if (!ok) {
          setStatus(defaultHint(), false);
          return;
        }
        setStatus('已连接 ' + activeUrl(), true);
        fn();
      });
    }

    if (create) create.onclick = function () {
      var n = ($('#icnName').value || '').trim() || 'P1';
      // 房主可以自己指定 4 位房号；填了就按这个开，留空则服务器随机给
      var want = (codeEl.value || '').trim();
      if (want && !/^\d{4}$/.test(want)) { $('#icnErr').textContent = '房号要么不填（自动生成），要么填 4 位数字'; return; }
      $('#icnErr').textContent = '';
      saveName(n);
      net.name = n;
      connectThen(function () { sendObj({ t: 'create', name: n, code: want }); });
    };
    if (join) join.onclick = function () {
      var n = ($('#icnName').value || '').trim() || '玩家';
      var code = (codeEl.value || '').trim();
      if (!/^\d{4}$/.test(code)) { $('#icnErr').textContent = '请输入 4 位数字房号'; return; }
      saveName(n);
      net.name = n;
      connectThen(function () { sendObj({ t: 'join', name: n, code: code }); });
    };
  }

  function renderLobby() {
    style();
    var l = layer();
    l.classList.add('on');
    window.__netLayerOpen = true;
    var st = net.state;
    if (!st) return;
    var seats = st.seats || [];
    var humans = seats.filter(function (s) { return !s.ai; });
    var aiCount = seats.filter(function (s) { return s.ai; }).length;
    var isHost = st.hostId === net.id;
    var me = seats.find(function (s) { return s.seat === net.seat; }) || {};

    var draft = net.draft || { starter: null, succ: null };
    var seatHtml = seats.map(function (s) {
      var cls = 'icn-seat' + (s.ai ? ' ai' : '') + (s.seat === net.seat ? ' me' : '');
      var tag = s.ai ? '<i class="wait">AI</i>' : (s.ready ? '<i class="ok">已准备</i>' : '<i class="wait">未准备</i>');
      var who = s.ai ? '电脑' : (s.seat === 0 ? '房主' : (s.connected === false ? '已离线' : '玩家'));
      return '<div class="' + cls + '"><b>' +
        (s.ai ? 'AI · 对手' : esc(s.name || '玩家')) + '</b>' + tag +
        '<span>P' + (s.seat + 1) + ' · ' + who + '</span>' +
        '<span>' + (s.ai ? '' : (s.seat === net.seat ? (draft.starter ? '首发 ' + esc(IC.CHARS[draft.starter].name) : '角色待选') : (s.char ? esc(IC.CHARS[s.char].name) : '角色待选'))) + '</span></div>';
    }).join('');

    var myChars = '';
    if (!me.ai) {
      myChars = '<h4 style="font-family:var(--f-title);letter-spacing:.14em;color:#ffe0a6;margin:14px 0 4px">我的角色</h4>' +
        '<p style="font-size:10px;color:rgba(160,195,205,.6);margin:0">先点首发，再点继任者</p>' +
        '<div class="icn-pick" id="icnPick">' + IC.CHAR_LIST.map(function (id) {
          var c = IC.CHARS[id];
          var cls = draft.starter === id ? ' sel' : (draft.succ === id ? ' succ' : '');
          return '<div class="m-dcard' + cls + '" data-char="' + id + '">' +
            '<div class="dc-art">' + ART.charPortrait(id) + '</div>' +
            '<div class="dc-name">' + esc(c.name) + '</div></div>';
        }).join('') + '</div>';
    }

    var ctrl = '';
    if (isHost) {
      ctrl += '<div class="icn-row"><label>AI 数量</label><div class="icn-ai" id="icnAi">' +
        [0, 1, 2, 3, 4].map(function (n) {
          var total = humans.length + n;
          var dis = (total < 2 || total > 5) ? ' style="opacity:.35"' : '';
          return '<button data-ai="' + n + '" class="' + (n === (st.aiCount === undefined ? 1 : st.aiCount) ? 'on' : '') + '"' + dis + '>' + n + '</button>';
        }).join('') +
        '</div></div>' +
        '<p style="font-size:10px;color:rgba(160,195,205,.55);margin:-6px 0 10px">共 ' + seats.length + ' 人（' + humans.length + ' 真人 + ' + aiCount + ' AI），最少 2 人开局</p>';
    }

    l.innerHTML = '<div class="icn-panel">' +
      '<div class="icn-head"><h3>房间</h3><em>ROOM CODE</em><span class="icn-x" data-x>✕</span></div>' +
      '<div class="icn-body">' +
        '<div style="display:flex;align-items:center;gap:16px;margin-bottom:10px">' +
          '<div class="icn-code">' + esc(st.code) + '</div>' +
          '<div style="font-size:11px;color:rgba(160,195,205,.7)">把房号发给朋友' +
            '<br><span style="color:#7ad4e8">服务器 ' + esc(publicHint() || serverLabel()) + '</span>' +
            '<br><button class="btn btn-ghost" id="icnInvite" style="margin-top:8px;padding:5px 12px"><b>复制邀请</b></button>' +
            localHint() +
          '</div>' +
        '</div>' +
        '<div class="icn-seats">' + seatHtml + '</div>' +
        myChars + ctrl +
        '<div class="icn-actions">' +
          '<button class="btn' + (me.ready ? ' btn-primary' : '') + '" id="icnReady"><b>' + (me.ready ? '取消准备' : '准备') + '</b><em>READY</em></button>' +
          (isHost ? '<button class="btn btn-primary" id="icnStart"><b>开始对局</b><em>START</em></button>' : '') +
          '<button class="btn btn-ghost" id="icnLeave"><b>离开</b></button>' +
        '</div>' +
        '<div id="icnErr" style="color:#ffb08a;font-size:11px;margin-top:8px;min-height:16px"></div>' +
        '<div class="icn-chat" id="icnChat"></div>' +
      '</div></div>';

    l.querySelector('[data-x]').onclick = function () { closeLayer(); };
    var invite = $('#icnInvite');
    if (invite) invite.onclick = function () { copyInvite(); };
    var ready = $('#icnReady');
    if (ready) ready.onclick = function () { sendObj({ t: 'ready', ready: !me.ready, name: me.name }); };
    var start = $('#icnStart');
    if (start) start.onclick = function (ev) {
      if (ev) { ev.stopPropagation(); ev.preventDefault(); }
      var d = net.draft || {};
      if (!d.starter || !d.succ) { $('#icnErr').textContent = '请先选好你的首发与继任者'; return; }
      // 先把选择同步给服务端，再请求开局
      sendObj({ t: 'pick', starter: d.starter, succ: d.succ });
      setTimeout(function () { sendObj({ t: 'start' }); }, 200);
    };
    var leave = $('#icnLeave');
    if (leave) leave.onclick = function () {
      sendObj({ t: 'leave' });
      net.code = null;
      net.seat = -1;
      net.state = null;
      closeLayer();
      var g = ui();
      if (g) g.state.online = false;
    };
    var ai = $('#icnAi');
    if (ai) ai.querySelectorAll('button').forEach(function (b) {
      b.onclick = function () { sendObj({ t: 'hostcfg', aiCount: Number(b.dataset.ai) }); };
    });
    var pick = $('#icnPick');
    if (pick) pick.querySelectorAll('.m-dcard').forEach(function (card) {
      card.onclick = function (ev) {
        if (ev) { ev.stopPropagation(); ev.preventDefault(); }
        var id = card.dataset.char;
        // 用持久草稿，服务端回包不会冲掉本地选择
        var draft = net.draft || (net.draft = { starter: null, succ: null });
        var starter = draft.starter, succ = draft.succ;
        if (!starter) starter = id;
        else if (starter === id) starter = null;
        else if (succ === id) succ = null;
        else succ = id;
        if (!starter) succ = null;
        draft.starter = starter;
        draft.succ = succ;
        sendObj({ t: 'pick', starter: starter, succ: succ });
      };
    });
  }

  function appendChat(name, text) {
    var box = $('#icnChat');
    if (!box) return;
    var d = document.createElement('div');
    d.textContent = name + '：' + text;
    box.appendChild(d);
    box.scrollTop = box.scrollHeight;
  }

  // ---------------------------------------------------------------- 进入牌桌：用服务器状态驱动原有界面
  function enterTable() {
    window.__enterTableCalled = (window.__enterTableCalled || 0) + 1;
    var a = ui();
    window.__uiObj = !!a;
    if (!a) return;
    if (!a.game) {
      // 联机大厅还没开过本地对局时没有 game 对象，先静默建一局当容器
      try {
        a.startGame({ humanChar: 'abe', humanSucc: 'biden', difficulty: 'normal' });
        // 清掉这局本地对局的日志，避免混进联机战报
        a.state.logCursor = 0;
        var list = document.getElementById('logList');
        if (list) list.innerHTML = '';
      } catch (e) { }
    }
    if (!a.game) {
      toast('未初始化游戏', 'warn');
      return;
    }
    closeLayer();
    $("#modalLayer").classList.remove('on');
    if (window.__showScreen) window.__showScreen('table');
    var stages = document.querySelectorAll('#stage .screen');
    window.__stageCount = stages.length;
    var switched = [];
    for (var i = 0; i < stages.length; i++) {
      stages[i].classList.toggle('on', stages[i].id === 'screen-table');
      switched.push(stages[i].id + ':' + stages[i].className);
    }
    window.__switchLog = switched;
    if (net.code) { document.body.setAttribute('data-online', net.code); net.enterTries = 0; }
    var g = a.game;
    ensureProxy(g);
    try { a.next(0); } catch (e) { }
    window.__afterNext = Array.prototype.map.call(document.querySelectorAll('#stage .screen'), function (s) { return s.id + ':' + s.className; });
    // 服务器若已先于开局推送了状态，立即刷新一次
    var pendingView = net.__pendingView;
    if (pendingView) { try { applyView(pendingView); } catch (e) { window.__netErr3 = String(e && (e.stack || e.message)); } }
    window.__afterApply = Array.prototype.map.call(document.querySelectorAll('#stage .screen'), function (s) { return s.id + ':' + s.className; });
  }

  function ensureProxy(g) {
    window.__ensureProxyCalled = (window.__ensureProxyCalled || 0) + 1;
    if (g.__netProxy) return;
    g.__netProxy = true;
    g.online = true;
    // 关掉本地 AI 驱动与本地回合推进
    window.__IC_ONLINE = true;
  }

  // 把服务器视图映射成客户端 game 对象（只读，用于渲染）
  function applyView(v) {
    var a = ui();
    if (!a || !a.game) return;
    var g = a.game;
    ensureProxy(g);
    net.view = v;

    if (window.__applySeatCount) window.__applySeatCount(v.players.length);
    g.players = v.players.map(function (p, i) {
      var skills = (IC.CHARS[p.charId] || { skills: [] }).skills;
      var model = {
        seat: p.seat,
        name: p.name,
        human: p.seat === mySeat(),
        ai: p.ai,
        alive: p.alive,
        power: p.power,
        hand: [],
        chars: [{ id: p.charId, hp: p.hp, sup: p.sup, status: p.status, dmg: 0 },
                { id: p.charId, hp: 1, sup: 1, status: p.benchStatus || 'bench', dmg: 0 }],
        activeIdx: 0,
        allyWith: p.ally,
        martial: p.martial,
        silenced: p.silenced,
        basicUsed: p.basicUsed,
        freeCardUsed: p.freeUsed,
        jiaoyiUsed: p.jiaoyiUsed,
        diaochaUsed: p.diaochaUsed,
        gaigeUsed: p.gaigeUsed,
        kaifangUsed: p.kaifangUsed,
        jieyanUsed: p.jieyanUsed,
        killStreak: 0,
        handCount: p.handCount,
        __remote: true
      };
      // 手牌：我的用真实牌，其他人用占位（只参与计数）
      if (p.seat === mySeat()) {
        model.hand = v.hand.map(function (c) { return { uid: c.uid, type: c.type }; });
      } else {
        for (var k = 0; k < p.handCount; k++) model.hand.push({ uid: 'h' + p.seat + '_' + k, type: 'war', hidden: true });
      }
      // 血量 / 支持度上限
      var base = IC.CHARS[p.charId];
      model.chars[0].hp = p.hp;
      model.chars[0].sup = p.sup;
      model.maxHp = p.maxHp;
      model.maxSup = p.maxSup;
      return model;
    });
    g.current = v.current;
    g.turn = v.turn;
    g.round = v.round;
    g.phase = v.phase;
    g.over = v.over;
    g.winner = v.winner >= 0 ? g.players[v.winner] : null;
    g.deck = new Array(v.deck);
    g.discardPile = new Array(v.discard);
    syncPiles(v);
    // 战报：用服务器下发的最近日志刷新（避免和本地残留混在一起）
    if (v.log) {
      var list = document.getElementById('logList');
      if (list) {
        var html = v.log.join('');
        if (list.dataset.netLog !== html) {
          list.dataset.netLog = html;
          list.innerHTML = v.log.map(function (h) { return '<div class="log-item info">' + h + '</div>'; }).join('');
          list.scrollTop = list.scrollHeight;
        }
      }
    }
    g.pending = v.pending;
    if (v.pending && v.pending.kind === 'discard') {
      g.pending = { kind: 'discard', seat: v.pending.seat, excess: Math.max(0, myHandCount() - mySup()) };
    }
    // 绕过引擎里依赖真实牌堆对象的检查
    g.canPlay = function (seat, uid) {
      if (seat !== mySeat()) return { ok: false, why: '' };
      if (v.current !== seat || v.phase !== 'play' || v.over) return { ok: false, why: '不是你的出牌阶段' };
      if (v.pending) return { ok: false, why: '等待结算' };
      var card = findMyCard(uid);
      if (!card) return { ok: false, why: '手牌不存在' };
      var meta = IC.CARDS[card.type];
      var me = v.players[mySeat()];
      if (meta.cat === 'basic') {
        var free = me.freeUsed === false && hasSkill(me, 'baobian');
        if (me.basicUsed >= 1 && !free) return { ok: false, why: '本回合基本牌次数已用尽' };
      }
      if (card.type === 'heal' && me.hp >= me.maxHp) return { ok: false, why: '血量已满' };
      return { ok: true, card: card };
    };
    g.validTargets = function (seat, uid) {
      var card = findMyCard(uid);
      if (!card) return [];
      var rule = (card.type === 'heal' || card.type === 'oil') ? 'self' : 'other';
      return v.players.filter(function (p) {
        if (!p.alive) return false;
        if (rule === 'self') return p.seat === seat;
        return p.seat !== seat && !p.martial;
      }).map(function (p) { return p.seat; });
    };
    g.canUseSkill = function (seat, skillId) {
      if (seat !== mySeat() || v.current !== seat || v.phase !== 'play' || v.over || v.pending) {
        return { ok: false, why: '现在不能使用技能' };
      }
      var me = v.players[mySeat()];
      if (skillId === 'jiaoyi') {
        if (me.jiaoyiUsed) return { ok: false, why: '本阶段已使用过' };
        if (!v.hand.length) return { ok: false, why: '没有手牌可交出' };
      }
      if (skillId === 'diaocha' && me.diaochaUsed) return { ok: false, why: '本阶段已使用过' };
      if (skillId === 'jieyan' && me.jieyanUsed) return { ok: false, why: '限定技已使用' };
      if (skillId === 'gaige' && me.gaigeUsed) return { ok: false, why: '本次执政已使用过' };
      if (skillId === 'kaifang' && me.kaifangUsed) return { ok: false, why: '本阶段已使用过' };
      return { ok: true };
    };

    // 保留技能流程中的选择状态，否则会被服务器推送冲掉
    if (a.state.mode && (a.state.mode.kind === 'jiaoyi1' || a.state.mode.kind === 'jiaoyi2' || a.state.mode.kind === 'diaocha' || a.state.mode.kind === 'yz1' || a.state.mode.kind === 'yz2')) {
      if (a.render) a.render();
    } else {
      a.state.mode = null;
      if (a.render) a.render();
    }
    refreshTopBar(v);
    renderOnlineBanner();
    if (window.__icUX && window.__icUX.paintTargets) {
      try { window.__icUX.paintTargets(); } catch (e) { }
    }
    handlePending();
  }

  // 联机时顶栏 / 结束按钮以服务器状态为准（本地引擎的回合指针不会同步）
  function refreshTopBar(v) {
    var who = document.getElementById('turnWho');
    var ph = document.getElementById('turnPhase');
    var rn = document.getElementById('roundNum');
    var cr = document.getElementById('coreRound');
    var cp = document.getElementById('corePhase');
    var cur = v.players[v.current];
    if (who) {
      if (v.over) { who.textContent = '对局结束'; who.style.color = ''; }
      else if (v.current === net.seat) { who.textContent = '你的回合'; who.style.color = 'var(--s0)'; }
      else { who.textContent = (cur ? cur.name : '') + ' 的回合'; who.style.color = 'var(--s' + (cur ? cur.seat : 0) + ')'; }
    }
    var phase = '出牌阶段';
    if (v.over) phase = '—— 终局 ——';
    else if (v.pending) phase = v.pending.kind === 'discard' ? '弃牌阶段' : v.pending.kind === 'mousuan' ? '响应' : '结算中';
    if (ph) ph.textContent = phase;
    if (cp) cp.textContent = phase.replace('阶段', '');
    if (rn) rn.textContent = v.round;
    if (cr) cr.textContent = v.round;
    var order = document.getElementById('coreOrder');
    if (order) {
      var parts = [];
      v.players.forEach(function (p) {
        var cls = (p.seat === v.current && p.alive ? 'on' : '') + (p.alive ? '' : ' dead');
        parts.push('<i class="' + cls + '" title="' + p.name + '"></i>');
      });
      order.innerHTML = parts.join('');
    }
    var btn = document.getElementById('btnEnd');
    if (btn) {
      var mine = v.current === net.seat && v.phase === 'play' && !v.pending && !v.over;
      btn.disabled = !mine;
      var a = ui();
      btn.innerHTML = (a && a.state.mode) ? '<b>取消</b><em>CANCEL</em>' : '<b>结束出牌</b><em>END PHASE</em>';
    }
  }

  function mySeat() { return net.seat; }
  function myHandCount() {
    var v = net.view;
    if (!v) return 0;
    return v.hand.length;
  }
  function mySup() {
    var v = net.view;
    if (!v) return 0;
    return v.players[net.seat].sup;
  }
  function findMyCard(uid) {
    var v = net.view;
    if (!v) return null;
    return v.hand.find(function (c) { return c.uid === uid; }) || null;
  }
  function hasSkill(p, id) {
    var base = IC.CHARS[p.charId];
    return !!base && base.skills.some(function (s) { return s.id === id; });
  }
  function syncPiles(v) {
    var dc = $('#deckCount'), dsc = $('#discardCount'), top = $('#discardTop');
    if (dc) dc.textContent = v.deck;
    if (dsc) dsc.textContent = v.discard;
    if (top && v.topDiscard) {
      top.innerHTML = '<div class="mini-card" style="width:84px"><div class="mc-art">' +
        ART.cardArt(v.topDiscard) + '</div><div class="mc-name">' + IC.CARDS[v.topDiscard].name + '</div></div>';
    }
  }

  // ---------------------------------------------------------------- 联机时的待办：弃牌 / 谋算 / 结果
  function handlePending() {
    var v = net.view;
    if (!v) return;
    if (v.over) {
      var g = ui();
      if (g && !window.__onlineResultShown) {
        window.__onlineResultShown = true;
        showOnlineResult(v);
      }
      return;
    }
    window.__onlineResultShown = false;
    if (v.pending && v.pending.seat === net.seat) {
      if (v.pending.kind === 'discard') showOnlineDiscard(v);
      else if (v.pending.kind === 'mousuan') showOnlineMousuan(v);
    }
  }

  function showOnlineResult(v) {
    var win = v.winner === net.seat;
    var w = v.players[v.winner];

    // 记录联机战绩与经验（每局只记一次）
    var exp = null;
    if (!window.__onlineResultRecorded) {
      window.__onlineResultRecorded = true;
      try {
        var uiApi = window.__ic;
        var myP = v.players[net.seat];
        var myChar = (myP && myP.chars && myP.chars[0] && myP.chars[0].id) ||
                     (net.draft && net.draft.starter) || null;
        if (uiApi && uiApi.recordGame) {
          exp = uiApi.recordGame({ mode: 'online', win: win, char: myChar });
        }
      } catch (e) { exp = null; }
    }
    var expHtml = exp
      ? '<div class="r-exp">经验 <b>+' + exp.gain + '</b>' +
        (exp.leveledUp ? '<span class="lvup">等级提升 → ' + exp.after.level + ' 级 · ' + exp.after.title + '</span>' : '') +
        '</div>'
      : '';

    var layerEl = $('#modalLayer');
    layerEl.innerHTML = '<div class="modal result" style="width:660px"><div class="result">' +
      '<div class="r-kicker">THE CURTAIN FALLS</div>' +
      '<div class="r-title">' + (win ? '胜 利' : '出 局') + '</div>' +
      '<div class="r-sub">' + (w ? esc(w.name) + ' 成为最后的幸存者' : '所有势力均已崩溃') + '</div>' +
      '<div class="r-stats"><div><b>' + v.round + '</b><span>轮数</span></div>' +
      '<div><b>' + v.players.filter(function (p) { return !p.alive; }).length + '</b><span>出局势力</span></div></div>' +
      expHtml +
      '</div><div class="modal-foot" style="justify-content:center">' +
      '<button class="btn btn-primary" data-again><b>返回大厅</b><em>LOBBY</em></button>' +
      '<button class="btn btn-ghost" data-home><b>主菜单</b></button></div></div>';
    layerEl.classList.add('on');
    var again = layerEl.querySelector('[data-again]');
    if (again) again.onclick = function () {
      layerEl.classList.remove('on');
      layerEl.innerHTML = '';
      net.ws.close();
      location.reload();
    };
    var home = layerEl.querySelector('[data-home]');
    if (home) home.onclick = function () { layerEl.classList.remove('on'); layerEl.innerHTML = ''; location.reload(); };
  }

  function showOnlineDiscard(v) {
    var me = v.players[net.seat];
    var need = v.hand.length - me.sup;
    if (need <= 0) { sendObj({ t: 'discard', uids: [] }); return; }
    var chosen = [];
    var layerEl = $('#modalLayer');
    layerEl.innerHTML = '<div class="modal"><div class="modal-head"><h3>弃牌阶段</h3><em>DISCARD</em>' +
      '<span class="pick-count" id="pickCount">0 / ' + need + '</span></div>' +
      '<div class="modal-body"><p>手牌 ' + v.hand.length + ' 张，支持度上限 ' + me.sup + ' 张。请弃置 <b class="em">' + need + '</b> 张。</p>' +
      '<div class="pick-strip" id="pickStrip">' + v.hand.map(function (c) {
        return '<div class="pick-card" data-uid="' + c.uid + '"><div class="pc2-art">' + ART.cardArt(c.type) +
          '</div><div class="pc2-name">' + IC.CARDS[c.type].name + '</div></div>';
      }).join('') + '</div></div>' +
      '<div class="modal-foot"><button class="btn btn-primary" data-ok disabled><b>确认弃置</b></button></div></div>';
    layerEl.classList.add('on');
    var ok = layerEl.querySelector('[data-ok]');
    var cnt = layerEl.querySelector('#pickCount');
    layerEl.querySelectorAll('.pick-card').forEach(function (el) {
      el.onclick = function () {
        var uid = el.dataset.uid;
        var i = chosen.indexOf(uid);
        if (i >= 0) { chosen.splice(i, 1); el.classList.remove('on'); }
        else if (chosen.length < need) { chosen.push(uid); el.classList.add('on'); }
        cnt.textContent = chosen.length + ' / ' + need;
        ok.disabled = chosen.length !== need;
      };
    });
    ok.onclick = function () {
      layerEl.classList.remove('on');
      layerEl.innerHTML = '';
      sendObj({ t: 'discard', uids: chosen });
    };
  }

  function showOnlineMousuan(v) {
    var chosen = [];
    var target = null;
    var cands = v.pending.candidates || [];
    var layerEl = $('#modalLayer');
    layerEl.innerHTML = '<div class="modal" style="width:640px"><div class="modal-head"><h3>谋算</h3><em>REDIRECT</em></div>' +
      '<div class="modal-body"><p>对手的牌指向了你。弃置两张手牌，可以把目标转移给另一名玩家。</p>' +
      '<div class="pick-strip" id="msCards">' + v.hand.map(function (c) {
        return '<div class="pick-card" data-uid="' + c.uid + '"><div class="pc2-art">' + ART.cardArt(c.type) +
          '</div><div class="pc2-name">' + IC.CARDS[c.type].name + '</div></div>';
      }).join('') + '</div>' +
      '<h4 style="margin-top:14px">转移给</h4><div class="target-list">' + cands.map(function (s) {
        var q = v.players[s];
        return '<button class="target-btn" data-target="' + s + '"><b>' + esc(q.name) + '</b><span>' +
          esc(q.charName) + ' · 国力 ' + q.power + '</span></button>';
      }).join('') + '</div></div>' +
      '<div class="modal-foot"><button class="btn btn-ghost" data-no><b>承受</b></button>' +
      '<button class="btn btn-primary" data-ok disabled><b>谋算转移</b></button></div></div>';
    layerEl.classList.add('on');
    var ok = layerEl.querySelector('[data-ok]');
    function refresh() { ok.disabled = !(chosen.length === 2 && target !== null); }
    layerEl.querySelectorAll('#msCards .pick-card').forEach(function (el) {
      el.onclick = function () {
        var uid = el.dataset.uid, i = chosen.indexOf(uid);
        if (i >= 0) { chosen.splice(i, 1); el.classList.remove('on'); }
        else if (chosen.length < 2) { chosen.push(uid); el.classList.add('on'); }
        refresh();
      };
    });
    layerEl.querySelectorAll('.target-btn').forEach(function (b) {
      b.onclick = function () {
        target = Number(b.dataset.target);
        layerEl.querySelectorAll('.target-btn').forEach(function (x) { x.style.borderColor = ''; });
        b.style.borderColor = '#ffd28a';
        refresh();
      };
    });
    layerEl.querySelector('[data-no]').onclick = function () {
      layerEl.classList.remove('on'); layerEl.innerHTML = '';
      sendObj({ t: 'mousuan', choice: { accept: false } });
    };
    ok.onclick = function () {
      layerEl.classList.remove('on'); layerEl.innerHTML = '';
      sendObj({ t: 'mousuan', choice: { accept: true, discard: chosen, newTarget: target } });
    };
  }

  function renderOnlineBanner() {
    var stage = $('#stage');
    if (!stage) return;
    var b = $('#onlineBanner');
    if (!b) {
      b = document.createElement('div');
      b.id = 'onlineBanner';
      b.className = 'online-banner';
      stage.appendChild(b);
    }
    var v = net.view;
    var txt = '联机 · 房号 <b>' + esc(net.code || '') + '</b>';
    if (v) {
      var cur = v.players[v.current];
      txt += ' · ' + (v.current === net.seat ? '你的回合' : (cur ? esc(cur.name) + ' 行动中' : ''));
    }
    b.innerHTML = txt;
  }

  // ---------------------------------------------------------------- 拦截本地操作 → 发给服务器
  function intercept() {
    var a = ui();
    if (!a) { setTimeout(intercept, 200); return; }

    // 拦截 AI 驱动的回合推进：联机模式下 tick 只刷新界面
    var origNext = a.next;
    a.next = function (d) {
      if (net.view) { if (a.render) a.render(); return; }
      return origNext.apply(this, arguments);
    };

    var origPlay = a.playNow;
    var origSkill = a.onSkillClick;

    document.addEventListener('click', function (ev) {
      if (!net.view) return;
      var el = ev.target;
      if (!el || !el.closest) return;
      var card = el.closest('.card[data-uid]');
      var seatEl = el.closest('.seat[data-seat]');
      var endBtn = el.closest('#btnEnd');
      if (card) {
        ev.stopPropagation();
        ev.preventDefault();
        // 技能流程（交谊第一步）时不要抢手牌点击
        if (a.state.mode && (a.state.mode.kind === 'jiaoyi1' || a.state.mode.kind === 'jiaoyi2')) return;
        if (!a.state.mode || a.state.mode.uid !== card.dataset.uid) {
          var chk = a.game.canPlay(net.seat, card.dataset.uid);
          if (!chk.ok) { toast(chk.why, 'warn'); return; }
          var targets = a.game.validTargets(net.seat, card.dataset.uid);
          if (targets.length === 1 && targets[0] === net.seat) {
            sendObj({ t: 'play', uid: card.dataset.uid, target: net.seat });
            return;
          }
          a.state.mode = { kind: 'card', uid: card.dataset.uid };
          document.dispatchEvent(new CustomEvent('ic:render', { detail: {} }));
          if (window.__icUX && window.__icUX.paintTargets) window.__icUX.paintTargets();
          return;
        }
        a.state.mode = null;
        document.dispatchEvent(new CustomEvent('ic:render', { detail: {} }));
        return;
      }
      if (seatEl && a.state.mode && a.state.mode.kind === 'card') {
        ev.stopPropagation();
        ev.preventDefault();
        var uid = a.state.mode.uid;
        var tSeat = Number(seatEl.dataset.seat);
        if (a.game.validTargets(net.seat, uid).indexOf(tSeat) < 0) { toast('该目标不可选中', 'warn'); return; }
        a.state.mode = null;
        sendObj({ t: 'play', uid: uid, target: tSeat });
        document.dispatchEvent(new CustomEvent('ic:render', { detail: {} }));
        return;
      }
      if (endBtn) {
        ev.stopPropagation();
        ev.preventDefault();
        if (a.state.mode) { a.state.mode = null; document.dispatchEvent(new CustomEvent('ic:render', { detail: {} })); return; }
        if (!endBtn.disabled) sendObj({ t: 'end' });
        return;
      }
      var skillBtn = el.closest('.skill-btn');
      if (skillBtn && (skillBtn.dataset.skill === 'jiaoyi' || skillBtn.dataset.skill === 'diaocha' || skillBtn.dataset.skill === 'yinzhan')) {
        // 交谊 / 调查 / 引战 由 net-skills.js 处理
        return;
      }
      skillBtn = el.closest('.skill-btn.usable');
      if (skillBtn) {
        ev.stopPropagation();
        ev.preventDefault();
        sendObj({ t: 'skill', skill: sk, arg: {} });
        return;
      }
    }, true);
  }

  // ---------------------------------------------------------------- 入口
  function bindEntry() {
    var btn = $('#btnOnline');
    if (!btn) return;
    // 联机按钮始终可点：连不上时也在大厅里提示，并允许填写服务器地址
    btn.onclick = function () {
      net.seat = -1;
      net.code = null;
      net.state = null;
      net.view = null;
      openLayer();
      connectSilently();
    };
    // 后台探测只用来提示，不影响点击行为
    probe(function (ok) {
      var em = btn.querySelector('em');
      if (em) em.textContent = ok ? 'ONLINE ROOM' : 'ONLINE ROOM';
    });
  }

  // 打开大厅时顺手连一次，让里面的状态栏反映真实情况
  var connSeq = 0;
  function connectSilently() {
    if (net.ws && net.ws.readyState === 1) {
      var el = $('#icnStatus');
      if (el) setStatus('已连接 ' + activeUrl(), true);
      return;
    }
    if (!wsUrl()) {
      var e0 = $('#icnStatus');
      if (e0) setStatus(defaultHint(), false);
      return;
    }
    var seq = ++connSeq;
    ensureSocket(function (ok) {
      if (seq !== connSeq) return;   // 丢弃过期回调，避免覆盖新状态
      var e2 = $('#icnStatus');
      if (!e2) return;
      if (ok) setStatus('已连接 ' + activeUrl(), true);
      else setStatus(defaultHint(), false);
    });
  }

  function boot() {
    style();
    bindEntry();
    intercept();
    // 联机模式下禁用本地开局入口
    document.addEventListener('click', function (ev) {
      if (!net.view) return;
      var t = ev.target;
      if (t && t.closest && (t.closest('[data-act="draft"]'))) { ev.stopPropagation(); }
    }, true);

    // 防闪退：UI 层每帧渲染可能重排 stage，联机大厅开着时若被清掉就重新绘制
    setInterval(function () {
      if (!net.code) return;
      if (net.state && !net.state.started && !isLayerOpen()) renderLobby();
    }, 1200);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
