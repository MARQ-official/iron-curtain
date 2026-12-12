/* =========================================================================
 * 铁幕博弈 · 程序化美术（SVG）
 * 卡片插画、角色立绘、图标
 * ========================================================================= */
(function (root) {
  'use strict';
  let uid = 0;
  const nid = (p) => p + (++uid);

  const P = {
    ink: '#050a10', steel: '#0d1a25', steel2: '#16293a', line: 'rgba(140,205,230,.32)',
    cyan: '#78d3e8', bone: '#e9e3d3', red: '#b8402f', gold: '#cfae62', white: '#f4efe2'
  };

  function grain(id, opacity) {
    return `<filter id="${id}" x="-20%" y="-20%" width="140%" height="140%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" result="n"/>
      <feColorMatrix in="n" type="saturate" values="0"/>
      <feComponentTransfer><feFuncA type="linear" slope="${opacity || 0.16}"/></feComponentTransfer>
    </filter>`;
  }

  function dots(id, color, size, gap) {
    return `<pattern id="${id}" width="${gap}" height="${gap}" patternUnits="userSpaceOnUse">
      <circle cx="${size}" cy="${size}" r="${size}" fill="${color}"/>
    </pattern>`;
  }

  // ------------------------------------------------------------------ 卡图
  function artOil() {
    const g1 = nid('g'), g2 = nid('g'), p1 = nid('p'), f = nid('f');
    return `<svg viewBox="0 0 320 220" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="${g1}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#0a1a22"/><stop offset="55%" stop-color="#27454a"/>
          <stop offset="86%" stop-color="#b98f4e"/><stop offset="100%" stop-color="#e4c98a"/>
        </linearGradient>
        <radialGradient id="${g2}" cx="0.66" cy="0.62" r="0.4">
          <stop offset="0" stop-color="#ffe6ad" stop-opacity=".95"/><stop offset="1" stop-color="#ffe6ad" stop-opacity="0"/>
        </radialGradient>
        <pattern id="${p1}" width="6" height="6" patternUnits="userSpaceOnUse">
          <rect width="6" height="3" fill="#000" opacity=".12"/>
        </pattern>
        ${grain(f, 0.2)}
      </defs>
      <rect width="320" height="220" fill="url(#${g1})"/>
      <circle cx="212" cy="134" r="66" fill="url(#${g2})"/>
      <circle cx="212" cy="136" r="34" fill="#f5dfab" opacity=".92"/>
      <g opacity=".5" fill="#10232a">
        <rect x="0" y="150" width="320" height="4"/><rect x="0" y="163" width="320" height="2"/>
      </g>
      <g fill="#081218">
        <path d="M108 200 L120 62 L128 62 L140 200 Z"/>
        <path d="M120 62 L124 42 L128 62 Z"/>
        <g stroke="#081218" stroke-width="2.4" fill="none">
          <path d="M113 160 L136 168 M113 130 L136 137 M114 100 L135 106"/>
          <path d="M136 160 L113 168 M136 130 L113 137 M135 100 L114 106"/>
        </g>
        <rect x="100" y="196" width="48" height="5"/>
        <path d="M186 200 L186 178 L198 178 L198 168 L206 168 L206 178 L214 178 L214 200 Z"/>
        <path d="M214 186 L236 186 L236 200 L214 200 Z"/>
        <path d="M204 152 L206 168 L200 168 Z M240 142 C240 136 250 136 250 142 L250 152 L240 152 Z"/>
        <rect x="242" y="152" width="3" height="34"/>
        <rect x="0" y="203" width="320" height="17"/>
        <path d="M8 203 L20 190 L34 203 Z M284 203 L296 191 L306 203 Z"/>
      </g>
      <g stroke="#e8c987" stroke-width="1" opacity=".35">
        <path d="M40 120 L150 112 M40 128 L150 120"/>
      </g>
      <rect width="320" height="220" fill="url(#${p1})"/>
      <rect width="320" height="220" filter="url(#${f})" opacity=".55"/>
      <rect width="320" height="220" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="14"/>
    </svg>`;
  }

  function artNuke() {
    const g1 = nid('g'), g2 = nid('g'), f = nid('f');
    return `<svg viewBox="0 0 320 220" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="${g1}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#1b0908"/><stop offset="60%" stop-color="#3a1410"/><stop offset="100%" stop-color="#6b2a18"/>
        </linearGradient>
        <radialGradient id="${g2}" cx="0.5" cy="0.62" r="0.55">
          <stop offset="0" stop-color="#ffb168" stop-opacity=".9"/><stop offset="1" stop-color="#ff7a3c" stop-opacity="0"/>
        </radialGradient>
        ${grain(f, 0.22)}
      </defs>
      <rect width="320" height="220" fill="url(#${g1})"/>
      <circle cx="160" cy="140" r="120" fill="url(#${g2})"/>
      <g fill="#0a0706" opacity=".95">
        <path d="M150 208 C150 170 146 150 140 138 C120 128 108 112 112 96 C116 78 136 68 160 68 C184 68 204 78 208 96 C212 112 200 128 180 138 C174 150 170 170 170 208 Z"/>
        <path d="M136 96 C124 92 116 96 112 104 M184 96 C196 92 204 96 208 104"/>
      </g>
      <g fill="none" stroke="#f0c9a3" stroke-opacity=".5">
        <ellipse cx="160" cy="110" rx="88" ry="52"/><ellipse cx="160" cy="110" rx="112" ry="66"/>
        <ellipse cx="160" cy="110" rx="140" ry="84" opacity=".5"/>
      </g>
      <g fill="#ffd9a0" opacity=".85">
        <circle cx="64" cy="60" r="1.6"/><circle cx="248" cy="48" r="1.4"/><circle cx="284" cy="120" r="1.2"/>
        <circle cx="40" cy="140" r="1.1"/><circle cx="224" cy="182" r="1.5"/><circle cx="96" cy="34" r="1.2"/>
      </g>
      <g transform="translate(272,186)" opacity=".85">
        <circle r="15" fill="none" stroke="#f0c9a3" stroke-width="1.4"/>
        <g fill="#f0c9a3">
          <path d="M0 -11 A11 11 0 0 1 9.5 5.5 L3 1.5 A4 4 0 0 0 0 -4 Z"/>
          <path d="M0 -11 A11 11 0 0 0 -9.5 5.5 L-3 1.5 A4 4 0 0 1 0 -4 Z" transform="rotate(120)"/>
          <path d="M0 -11 A11 11 0 0 1 9.5 5.5 L3 1.5 A4 4 0 0 0 0 -4 Z" transform="rotate(240)"/>
        </g>
      </g>
      <rect width="320" height="220" filter="url(#${f})" opacity=".6"/>
      <rect width="320" height="220" fill="none" stroke="#000" stroke-opacity=".4" stroke-width="14"/>
    </svg>`;
  }

  function artAlly() {
    const g1 = nid('g'), f = nid('f'), d = nid('d');
    return `<svg viewBox="0 0 320 220" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="${g1}" cx="0.5" cy="0.45" r="0.7">
          <stop offset="0" stop-color="#14384a"/><stop offset="100%" stop-color="#050d14"/>
        </radialGradient>
        ${dots(d, '#9fdcea', 0.5, 5)}
        ${grain(f, 0.18)}
      </defs>
      <rect width="320" height="220" fill="url(#${g1})"/>
      <rect width="320" height="220" fill="url(#${d})" opacity=".16"/>
      <g stroke="#8fd2e6" stroke-opacity=".12">
        <circle cx="160" cy="112" r="60"/><circle cx="160" cy="112" r="86"/><circle cx="160" cy="112" r="112"/>
      </g>
      <g fill="none" stroke-width="7">
        <circle cx="140" cy="106" r="34" stroke="#8fd2e6" stroke-opacity=".9"/>
        <circle cx="180" cy="106" r="34" stroke="#d8cba9" stroke-opacity=".9"/>
      </g>
      <g fill="#e9e3d3">
        <path d="M160 66 L165 78 L178 79 L168 88 L171 101 L160 94 L149 101 L152 88 L142 79 L155 78 Z" opacity=".95"/>
      </g>
      <g stroke="#c9b98f" stroke-width="1.6" fill="none" opacity=".6">
        <path d="M40 176 C72 160 96 160 120 172 M280 176 C248 160 224 160 200 172"/>
        <path d="M46 186 C78 172 98 172 118 182 M274 186 C242 172 222 172 202 182"/>
      </g>
      <rect width="320" height="220" filter="url(#${f})" opacity=".5"/>
      <rect width="320" height="220" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="14"/>
    </svg>`;
  }

  function artHeal() {
    const g1 = nid('g'), g2 = nid('g'), f = nid('f');
    return `<svg viewBox="0 0 320 220" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="${g1}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#0b2430"/><stop offset="55%" stop-color="#2d5f66"/>
          <stop offset="70%" stop-color="#cfc39b"/><stop offset="100%" stop-color="#7fa7a1"/>
        </linearGradient>
        <radialGradient id="${g2}" cx="0.5" cy="0.66" r="0.35">
          <stop offset="0" stop-color="#fff3cf" stop-opacity=".85"/><stop offset="1" stop-color="#fff3cf" stop-opacity="0"/>
        </radialGradient>
        ${grain(f, 0.18)}
      </defs>
      <rect width="320" height="220" fill="url(#${g1})"/>
      <circle cx="160" cy="148" r="52" fill="url(#${g2})"/>
      <g stroke="#0c1e23" stroke-opacity=".55">
        <path d="M0 150 H320" stroke-width="1.2"/>
        <path d="M0 158 H320" stroke-width=".8" opacity=".6"/>
        <path d="M0 170 H320" stroke-width=".6" opacity=".4"/>
        <path d="M0 182 H320" stroke-width=".5" opacity=".3"/>
      </g>
      <g fill="#0b1a1e" opacity=".55">
        <path d="M0 150 C40 142 60 146 84 150 L84 220 L0 220 Z"/>
        <path d="M320 150 C280 142 260 146 236 150 L236 220 L320 220 Z"/>
      </g>
      <g transform="translate(160,120)">
        <circle r="36" fill="#f2ead6" opacity=".95"/>
        <circle r="36" fill="none" stroke="#123039" stroke-width="2" opacity=".5"/>
        <g fill="#a8352c">
          <rect x="-7" y="-22" width="14" height="44" rx="2"/>
          <rect x="-22" y="-7" width="44" height="14" rx="2"/>
        </g>
      </g>
      <g stroke="#d8cba9" stroke-width="1.4" fill="none" opacity=".5">
        <path d="M92 176 C92 154 110 142 132 142 M228 176 C228 154 210 142 188 142"/>
        <path d="M96 190 C96 166 114 154 134 154 M224 190 C224 166 206 154 186 154"/>
      </g>
      <rect width="320" height="220" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="14"/>
      <rect width="320" height="220" filter="url(#${f})" opacity=".55"/>
    </svg>`;
  }

  // ------------------------------------------------------------------ 国旗底纹
  function flagBg(id) {
    if (id === 'abe') {
      return `<rect width="240" height="150" fill="#f2ede1"/>
        <circle cx="120" cy="92" r="46" fill="#c02a35"/>
        <g stroke="#c02a35" stroke-opacity=".18" stroke-width="1">
          ${Array.from({ length: 9 }, (_, i) => `<path d="M120 92 L${120 + 180 * Math.cos(i * 0.698)} ${92 + 180 * Math.sin(i * 0.698)}"/>`).join('')}
        </g>`;
    }
    if (id === 'biden') {
      return `<rect width="240" height="150" fill="#f2ede1"/>
        ${Array.from({ length: 7 }, (_, i) => `<rect x="0" y="${i * 22}" width="240" height="11" fill="#b03a3a"/>`).join('')}
        <rect width="112" height="86" fill="#233c6b"/>
        ${Array.from({ length: 12 }, (_, i) => `<circle cx="${12 + (i % 4) * 26}" cy="${14 + Math.floor(i / 4) * 26}" r="2.2" fill="#f2ede1"/>`).join('')}`;
    }
    if (id === 'yoon') {
      return `<rect width="240" height="150" fill="#f2ede1"/>
        <circle cx="120" cy="86" r="40" fill="#2c5aa0"/>
        <path d="M120 46 A40 40 0 0 1 120 126 A20 20 0 0 1 120 86 A20 20 0 0 0 120 46 Z" fill="#c0333c"/>
        <g fill="#1b1b1b" opacity=".85">
          <rect x="34" y="30" width="26" height="4"/><rect x="34" y="38" width="26" height="4"/><rect x="34" y="46" width="26" height="4"/>
          <rect x="180" y="30" width="26" height="4"/><rect x="180" y="38" width="26" height="4"/><rect x="180" y="46" width="26" height="4"/>
          <rect x="34" y="110" width="26" height="4"/><rect x="34" y="118" width="26" height="4"/><rect x="34" y="126" width="26" height="4"/>
          <rect x="180" y="110" width="26" height="4"/><rect x="180" y="118" width="26" height="4"/><rect x="180" y="126" width="26" height="4"/>
        </g>`;
    }
    if (id === 'netanyahu') {
      return `<rect width="240" height="150" fill="#f4f2ec"/>
        <rect y="20" width="240" height="16" fill="#1f4e8f"/>
        <rect y="114" width="240" height="16" fill="#1f4e8f"/>
        <g transform="translate(120,75)" fill="none" stroke="#1f4e8f" stroke-width="5.5" stroke-linejoin="round">
          <path d="M0 -28 L24 14 L-24 14 Z"/>
          <path d="M0 28 L24 -14 L-24 -14 Z"/>
        </g>`;
    }
    if (id === 'nhairen') {
      const star = (cx, cy, R) => {
        const pts = [];
        for (let i = 0; i < 10; i++) {
          const a = -Math.PI / 2 + i * Math.PI / 5;
          const r = i % 2 ? R * 0.42 : R;
          pts.push((cx + Math.cos(a) * r).toFixed(1) + ',' + (cy + Math.sin(a) * r).toFixed(1));
        }
        return pts.join(' ');
      };
      return `<rect width="240" height="150" fill="#c8342c"/>
        <polygon points="${star(50, 62, 20)}" fill="#f4d03f"/>
        <polygon points="${star(82, 34, 7)}" fill="#f4d03f"/>
        <polygon points="${star(94, 50, 7)}" fill="#f4d03f"/>
        <polygon points="${star(94, 70, 7)}" fill="#f4d03f"/>
        <polygon points="${star(82, 86, 7)}" fill="#f4d03f"/>`;
    }
    // 特朗普：美国国旗（与拜登同国徽，但配色更暖，靠「金」区分）
    if (id === 'trump') {
      return `<rect width="240" height="150" fill="#f4efe3"/>
        ${Array.from({ length: 7 }, (_, i) => `<rect x="0" y="${i * 22}" width="240" height="11" fill="#b8323c"/>`).join('')}
        <rect width="112" height="86" fill="#1f3560"/>
        <g fill="#f4efe3">
          ${Array.from({ length: 12 }, (_, i) => `<circle cx="${12 + (i % 4) * 26}" cy="${14 + Math.floor(i / 4) * 26}" r="2.6"/>`).join('')}
        </g>
        <rect width="112" height="86" fill="#c9a227" opacity=".08"/>`;
    }
    // 金正恩：朝鲜国旗（蓝边、红底、白圆、红星）
    if (id === 'kim') {
      return `<rect width="240" height="150" fill="#1b3f8f"/>
        <rect y="11" width="240" height="5" fill="#f2f2f2"/>
        <rect y="16" width="240" height="118" fill="#c8102e"/>
        <rect y="134" width="240" height="5" fill="#f2f2f2"/>
        <circle cx="72" cy="75" r="34" fill="#f2f2f2"/>
        <g transform="translate(72,75)">
          <polygon points="${(() => {
            const pts = [];
            for (let i = 0; i < 10; i++) {
              const a = -Math.PI / 2 + i * Math.PI / 5;
              const r = i % 2 ? 6.4 : 15;
              pts.push((Math.cos(a) * r).toFixed(1) + ',' + (Math.sin(a) * r).toFixed(1));
            }
            return pts.join(' ');
          })()}" fill="#c8102e"/>
        </g>`;
    }
    // 大帝：俄罗斯三色旗（显式分支。原先靠「兜底就是俄罗斯」，
    // 导致特朗普/金正恩漏配时静默显示成俄罗斯旗，难以发现）
    if (id === 'putin') {
      return `<rect width="240" height="150" fill="#f2ede1"/>
        <rect y="50" width="240" height="50" fill="#2b4b8f"/>
        <rect y="100" width="240" height="50" fill="#b03a3a"/>`;
    }
    // 兜底：中性灰，一眼能看出「这个角色还没配国旗」
    return `<rect width="240" height="150" fill="#1a2029"/>
      <g stroke="#3a4654" stroke-width="3">
        <path d="M0 30 L240 30"/><path d="M0 75 L240 75"/><path d="M0 120 L240 120"/>
      </g>
      <circle cx="120" cy="75" r="26" fill="none" stroke="#4a5866" stroke-width="3"/>
      <text x="120" y="84" text-anchor="middle" font-family="sans-serif" font-size="26" fill="#4a5866">?</text>`;
  }

  function portrait(id) {
    const g1 = nid('g'), g2 = nid('g'), g3 = nid('g'), g4 = nid('g'), f = nid('f'), d = nid('d');
    const tint = {
      abe: '#c8393f', biden: '#4f79c0', yoon: '#37a7bd', putin: '#b6543f',
      netanyahu: '#3f74c4', nhairen: '#c8563a', trump: '#c9a227', kim: '#d0453f'
    }[id] || '#7a90a0';
    const glyph = {
      abe: '日', biden: '美', yoon: '韩', putin: '俄',
      netanyahu: '以', nhairen: '中', trump: '美', kim: '朝'
    }[id] || '—';
    return `<svg viewBox="0 0 240 340" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="${g1}" x1="0" y1="0" x2="0.15" y2="1">
          <stop offset="0" stop-color="#152634"/><stop offset="42%" stop-color="#0b1620"/><stop offset="100%" stop-color="#04090d"/>
        </linearGradient>
        <radialGradient id="${g2}" cx="0.5" cy="0.34" r="0.55">
          <stop offset="0" stop-color="${tint}" stop-opacity=".55"/>
          <stop offset="52%" stop-color="${tint}" stop-opacity=".18"/>
          <stop offset="100%" stop-color="${tint}" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="${g3}" x1="0" y1="0" x2="0.7" y2="1">
          <stop offset="0" stop-color="#2a4759"/><stop offset="42%" stop-color="#132734"/><stop offset="100%" stop-color="#070f15"/>
        </linearGradient>
        <radialGradient id="${g4}" cx="0.5" cy="0.32" r="0.8">
          <stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="68%" stop-color="#000" stop-opacity=".28"/><stop offset="100%" stop-color="#000" stop-opacity=".8"/>
        </radialGradient>
        ${dots(d, '#9fd6e6', 0.55, 8)}
        ${grain(f, 0.16)}
      </defs>

      <rect width="240" height="340" fill="url(#${g1})"/>
      <!-- 国旗色带 -->
      <g opacity=".7" transform="scale(1,0.19)">${flagBg(id)}</g>
      <rect y="28" width="240" height="16" fill="url(#${g1})" opacity=".55"/>
      <rect y="28" width="240" height="1" fill="${tint}" opacity=".5"/>
      <!-- 光晕 + 瞄准环 -->
      <circle cx="120" cy="118" r="102" fill="url(#${g2})"/>
      <g fill="none" stroke="#8fd2e6" stroke-opacity=".13">
        <circle cx="120" cy="120" r="72"/><circle cx="120" cy="120" r="94"/>
      </g>
      <g stroke="#8fd2e6" stroke-opacity=".3" stroke-width="1.2">
        <path d="M120 40 V54 M120 196 V210 M44 120 H58 M182 120 H196"/>
      </g>
      <rect width="240" height="340" fill="url(#${d})" opacity=".1"/>
      <!-- 国家字符水印 -->
      <text x="120" y="252" text-anchor="middle" font-family="Songti SC, SimSun, serif" font-size="150"
            fill="none" stroke="${tint}" stroke-opacity=".16" stroke-width="1.2">${glyph}</text>

      <!-- 胸像 -->
      <g>
        <path d="M-10 340 C-2 268 40 232 120 224 C200 232 242 268 250 340 Z" fill="url(#${g3})" stroke="#7fb6cc" stroke-opacity=".22" stroke-width="1.4"/>
        <path d="M107 146 h26 v84 h-26 z" fill="#0a1118"/>
        <ellipse cx="120" cy="112" rx="27" ry="31" fill="#0b141c"/>
        <path d="M93 108 C93 82 147 82 147 108 C147 92 138 80 120 80 C102 80 93 92 93 108 Z" fill="#04080c"/>
        <!-- 西装翻领 / 衬衫 / 领带 -->
        <path d="M120 224 L86 252 L110 316 L120 282 Z" fill="#142634"/>
        <path d="M120 224 L154 252 L130 316 L120 282 Z" fill="#122230"/>
        <path d="M120 214 L109 238 L120 254 L131 238 Z" fill="#e6ddc8" opacity=".95"/>
        <path d="M120 234 L114 300 L120 320 L126 300 Z" fill="${tint}" opacity=".9"/>
        <path d="M120 234 L114 300 L120 320 Z" fill="#04141d" opacity=".3"/>
        <path d="M95 258 L111 250 L117 262 L103 272 Z" fill="${tint}" opacity=".3"/>
        <!-- 头发侧影 -->
        <path d="M94 106 C94 88 104 78 120 78 C136 78 146 88 146 106 C142 96 134 92 120 92 C106 92 98 96 94 106 Z" fill="#05090d"/>
      </g>
      <!-- 边缘光 -->
      <g fill="none" stroke-linecap="round">
        <path d="M94 106 C92 130 99 142 109 147" stroke="${tint}" stroke-opacity=".9" stroke-width="2.4"/>
        <path d="M-4 336 C4 272 42 238 96 228" stroke="${tint}" stroke-opacity=".55" stroke-width="2"/>
        <path d="M146 104 C148 126 142 140 133 147" stroke="#cfeeff" stroke-opacity=".25" stroke-width="1.5"/>
        <path d="M120 226 L104 250 M120 226 L136 250" stroke="#e2d9c4" stroke-opacity=".45" stroke-width="1.1"/>
      </g>
      <rect width="240" height="340" fill="url(#${g4})"/>
      <rect width="240" height="340" filter="url(#${f})" opacity=".4"/>
      <rect width="240" height="340" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="12"/>
    </svg>`;
  }
  // ------------------------------------------------------------------ 图标
  const ICONS = {
    heart: `<path d="M8 14 C8 14 1 9.6 1 5.4 C1 2.9 3 1.6 4.9 1.6 C6.3 1.6 7.4 2.4 8 3.4 C8.6 2.4 9.7 1.6 11.1 1.6 C13 1.6 15 2.9 15 5.4 C15 9.6 8 14 8 14 Z"/>`,
    power: `<path d="M8 1 L14 4.6 V11.4 L8 15 L2 11.4 V4.6 Z"/>`,
    shield: `<path d="M8 1 L14 3.2 V8 C14 11.4 11.4 13.7 8 15 C4.6 13.7 2 11.4 2 8 V3.2 Z"/>`,
    nuke: `<circle cx="8" cy="8" r="2"/><path d="M8 1.2 A6.8 6.8 0 0 1 13.9 4.6 L9.4 6.2 A3.4 3.4 0 0 0 8 4.8 Z" /><path d="M8 1.2 A6.8 6.8 0 0 1 13.9 4.6 L9.4 6.2 A3.4 3.4 0 0 0 8 4.8 Z" transform="rotate(120 8 8)"/><path d="M8 1.2 A6.8 6.8 0 0 1 13.9 4.6 L9.4 6.2 A3.4 3.4 0 0 0 8 4.8 Z" transform="rotate(240 8 8)"/>`,
    hand: `<rect x="2" y="4" width="9" height="11" rx="1.2"/><path d="M5 4 V2.6 C5 2 5.6 1.4 6.2 1.4 H11.6 C12.2 1.4 12.8 2 12.8 2.6 V11.6" fill="none" stroke-width="1.4"/>`,
    link: `<path d="M6.2 9.8 L9.8 6.2 M5.6 11.2 L4.2 12.6 A2.8 2.8 0 0 1 0.4 8.8 L2.6 6.6 M10.4 4.8 L11.8 3.4 A2.8 2.8 0 0 1 15.6 7.2 L13.4 9.4" fill="none" stroke-width="1.6"/>`,
    skull: `<path d="M8 1.4 C4.6 1.4 2.4 3.6 2.4 6.6 C2.4 8.4 3.2 9.6 4.4 10.4 V12.6 H11.6 V10.4 C12.8 9.6 13.6 8.4 13.6 6.6 C13.6 3.6 11.4 1.4 8 1.4 Z"/><circle cx="6" cy="6.8" r="1.3" fill="#0a0f14"/><circle cx="10" cy="6.8" r="1.3" fill="#0a0f14"/>`,
    eye: `<path d="M1 8 C3 3.6 13 3.6 15 8 C13 12.4 3 12.4 1 8 Z" fill="none" stroke-width="1.5"/><circle cx="8" cy="8" r="2.2"/>`,
    bolt: `<path d="M9.4 1 L3 9 H7.2 L6.4 15 L13 6.8 H8.6 Z"/>`
  };

  function icon(name, cls) {
    return `<svg class="ic ${cls || ''}" viewBox="0 0 16 16" aria-hidden="true">${ICONS[name] || ''}</svg>`;
  }

  const cardCache = {};
  function cardArt(type) {
    if (cardCache[type]) return cardCache[type];
    let s = '';
    if (type === 'war') s = `<img src="assets/art_war.jpg" alt="战争">`;
    else if (type === 'kill') s = `<img src="assets/art_kill.jpg" alt="刺杀">`;
    else if (type === 'opinion') s = `<img src="assets/art_opinion.jpg" alt="舆论">`;
    else if (type === 'oil') s = artOil();
    else if (type === 'nuke') s = artNuke();
    else if (type === 'ally') s = artAlly();
    else if (type === 'heal') s = artHeal();
    cardCache[type] = s;
    return s;
  }

  const portCache = {};
  function charPortrait(id) {
    if (!portCache[id]) portCache[id] = portrait(id);
    return portCache[id];
  }

  root.ART = { cardArt, charPortrait, icon, artOil, artNuke, artAlly, artHeal };
})(typeof window !== 'undefined' ? window : globalThis);
