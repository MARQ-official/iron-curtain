/* =========================================================================
 * 一致性自检：防止「引擎加了技能，UI / 美术 / 版本号没跟上」
 *
 * 检查项：
 *   1. CHAR_LIST 与 CHARS 双向一致
 *   2. 每个「主动/限定」技能，UI 层都有处理分支（ui.js 或 net-skills.js）
 *   3. 每个角色都有专属国旗（不能落到 art.js 的兜底分支）
 *   4. 每个角色都有头像配色与国别大字
 *   5. 每张牌都有卡面绘制
 *   6. 版本号三处一致：index.html 顶部、首页右下角、APK 清单
 *   7. 每个角色至少 2 个技能（本作「两角色」规则的配套约束）
 *
 * 用法：node tools/verify_ui.js
 * 退出码 0 = 全过，1 = 有问题
 * ========================================================================= */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

const IC = require(path.join(ROOT, 'js', 'engine.js'));

const ui = read('js/ui.js');
const netSkills = fs.existsSync(path.join(ROOT, 'js', 'net-skills.js')) ? read('js/net-skills.js') : '';
const art = read('js/art.js');
const indexHtml = read('index.html');
const manifest = read('android/shell/AndroidManifest.xml');

let fails = 0;
let passes = 0;

function check(name, fn) {
  let ok = false, detail = '';
  try {
    const r = fn();
    if (r === true || r === undefined) { ok = true; }
    else { detail = String(r); }
  } catch (e) {
    detail = e.message;
  }
  if (ok) { passes++; console.log('  \u2713 ' + name); }
  else { fails++; console.log('  \u2717 ' + name + (detail ? '\n      ' + detail : '')); }
}

// ---------------------------------------------------------------- 1
console.log('\n【角色注册】');
check('CHAR_LIST 与 CHARS 完全一致', () => {
  const inList = IC.CHAR_LIST.slice().sort().join(',');
  const inChars = Object.keys(IC.CHARS).slice().sort().join(',');
  return inList === inChars ? true : 'CHAR_LIST=[' + inList + ']  CHARS=[' + inChars + ']';
});

check('每个角色至少有 2 个技能', () => {
  const bad = [];
  Object.keys(IC.CHARS).forEach(id => {
    const n = IC.CHARS[id].skills.length;
    if (n < 2) bad.push(IC.CHARS[id].name + '(' + n + ')');
  });
  return bad.length ? '技能不足：' + bad.join('、') : true;
});

check('每个角色的 hp / sup 为合法数字', () => {
  const bad = [];
  Object.keys(IC.CHARS).forEach(id => {
    const c = IC.CHARS[id];
    if (!(c.hp > 0) || !(c.sup > 0)) bad.push(c.name);
    if (c.supStart !== undefined && (c.supStart <= 0 || c.supStart > c.sup)) bad.push(c.name + '(supStart 越界)');
  });
  return bad.length ? bad.join('、') : true;
});

// ---------------------------------------------------------------- 2
console.log('\n【技能 UI 接线】（engine 有技能 → ui/net-skills 必须有分支）');
const activeSkills = [];
Object.keys(IC.CHARS).forEach(id => {
  IC.CHARS[id].skills.forEach(s => {
    // auto:true 的技能由引擎自动触发（如【效死】），不需要点击分支
    if ((s.kind === 'active' || s.kind === 'limited') && !s.auto) {
      if (!activeSkills.some(x => x.id === s.id)) activeSkills.push({ id: s.id, name: s.name, char: IC.CHARS[id].name });
    }
  });
});
const uiSrc = ui + '\n' + netSkills;
activeSkills.forEach(s => {
  check('技能【' + s.name + '】(' + s.id + ', ' + s.char + ') 有 UI 处理', () => {
    const re = new RegExp("(skill\\s*===?\\s*'" + s.id + "'|\\.dataset\\.skill\\s*===?\\s*'" + s.id + "'|'" + s.id + "')");
    return re.test(uiSrc) ? true : 'ui.js / net-skills.js 里找不到 ' + s.id + ' 的处理分支';
  });
});

// ---------------------------------------------------------------- 3
console.log('\n【美术资源】');
check('每个角色都有专属国旗（未落到兜底三色旗）', () => {
  const bad = [];
  Object.keys(IC.CHARS).forEach(id => {
    // art.js 里每个角色应有一条 `id === 'xxx'` 的国旗分支
    const re = new RegExp("id === '" + id + "'");
    if (!re.test(art)) bad.push(IC.CHARS[id].name + '(' + id + ')');
  });
  return bad.length ? '缺国旗分支：' + bad.join('、') : true;
});

check('每个角色都有头像配色 tint', () => {
  const m = art.match(/const tint = \{([\s\S]*?)\}\[id\]/);
  if (!m) return '找不到 tint 映射';
  const bad = Object.keys(IC.CHARS).filter(id => !new RegExp("\\b" + id + "\\s*:").test(m[1]));
  return bad.length ? '缺 tint：' + bad.join('、') : true;
});

check('每个角色都有国别大字 glyph', () => {
  const m = art.match(/const glyph = \{([\s\S]*?)\}\[id\]/);
  if (!m) return '找不到 glyph 映射';
  const bad = Object.keys(IC.CHARS).filter(id => !new RegExp("\\b" + id + "\\s*:").test(m[1]));
  return bad.length ? '缺 glyph：' + bad.join('、') : true;
});

check('每张牌都有卡面绘制分支', () => {
  const m = art.match(/function cardArt\(([\s\S]*?)\n  \}/);
  if (!m) return '找不到 cardArt';
  const body = m[0];
  const bad = Object.keys(IC.CARDS).filter(t => !new RegExp("'" + t + "'").test(body));
  return bad.length ? '缺卡面：' + bad.join('、') : true;
});

// ---------------------------------------------------------------- 4
console.log('\n【版本号一致性】');
const vIndex = (indexHtml.match(/V(\d+\.\d+\.\d+)/) || [])[1];
const vFoot = (indexHtml.match(/v(\d+\.\d+\.\d+)\s*&nbsp;·&nbsp;\s*作者/) || [])[1];
const vApk = (manifest.match(/android:versionName="([^"]+)"/) || [])[1];
const pkgJson = JSON.parse(read('package.json'));
const vPkg = pkgJson.version;
check('index.html 顶部版本存在', () => vIndex ? true : '未找到 Vx.y.z');
check('首页右下角版本文本存在', () => vFoot ? true : '未找到 vx.y.z 作者行');
check('package.json 有 version', () => vPkg ? true : '缺少 version 字段');
check('四处版本号一致  (' + vIndex + ' / ' + vFoot + ' / ' + vApk + ' / ' + vPkg + ')', () => {
  if (!vIndex || !vFoot || !vApk || !vPkg) return '有版本号缺失';
  if (vIndex === vFoot && vFoot === vApk && vApk === vPkg) return true;
  return '不一致：网页顶部 ' + vIndex + '，右下角 ' + vFoot + '，APK ' + vApk + '，package.json ' + vPkg;
});

// ---------------------------------------------------------------- 5
console.log('\n【作者署名】');
check('首页包含作者 MARQ 与联系方式', () => {
  return (indexHtml.indexOf('MARQ') >= 0 && indexHtml.indexOf('2707455947') >= 0)
    ? true : '首页缺少作者/QQ 信息';
});

// ---------------------------------------------------------------- 6
console.log('\n【玩家档案】');
check('js/profile.js 存在', () => fs.existsSync(path.join(ROOT, 'js', 'profile.js')) ? true : '缺少 profile.js');
check('index.html 引用 profile.js', () => indexHtml.indexOf('js/profile.js') >= 0 ? true : '未引用 profile.js');
check('首页有「我」入口', () => indexHtml.indexOf('data-act="profile"') >= 0 ? true : '缺少 data-act="profile" 按钮');
check('档案页关键元素齐全', () => {
  const need = ['screen-profile', 'profName', 'profLv', 'profBar', 'profTotalGames',
    'profSingleRate', 'profOnlineRate', 'profDiff', 'profChars', 'profSaveName'];
  const missing = need.filter(id => indexHtml.indexOf('id="' + id + '"') < 0);
  return missing.length ? '缺少元素：' + missing.join('、') : true;
});
check('档案模块已加载（IC.Profile 可导出）', () => {
  const src = read('js/profile.js');
  return /IC\.Profile\s*=/.test(src) ? true : 'profile.js 未挂到 IC.Profile';
});
check('经验规则与需求一致（单机 5/1，联机 10/3）', () => {
  const src = read('js/profile.js');
  const m = src.match(/singleWin:\s*(\d+),\s*singleLose:\s*(\d+),\s*onlineWin:\s*(\d+),\s*onlineLose:\s*(\d+)/);
  if (!m) return '找不到 XP 规则常量';
  const got = [m[1], m[2], m[3], m[4]].join('/');
  return got === '5/1/10/3' ? true : '规则不符：' + got + '（应为 5/1/10/3）';
});
check('结算界面会记录经验', () => {
  const uiSrc = read('js/ui.js');
  const netSrc = fs.existsSync(path.join(ROOT, 'js', 'net.js')) ? read('js/net.js') : '';
  const single = /IC\.Profile\.record\(/.test(uiSrc);
  const online = /recordGame\(/.test(netSrc) || /IC\.Profile\.record\(/.test(netSrc);
  return (single && online) ? true : '单机 ' + (single ? '✓' : '✗') + ' / 联机 ' + (online ? '✓' : '✗');
});

// ---------------------------------------------------------------- 汇总
console.log('\n' + '-'.repeat(52));
console.log('通过 ' + passes + ' 项' + (fails ? '，失败 ' + fails + ' 项' : ''));
console.log('-'.repeat(52) + '\n');
process.exit(fails ? 1 : 0);
