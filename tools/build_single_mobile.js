// 由 mobile.html 生成单文件手机版：CSS/JS/图片全部内联，双击或 Safari 直接打开
// 用法：node tools/build_single_mobile.js  → 输出 铁幕博弈_手机版.html
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const dataUri = (p) => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(ROOT, p)).toString('base64');

let html = read('mobile.html');

let css = read('css/style.css') + '\n' + read('css/mobile-layout.css');
const engine = read('js/engine.js');
const ai = read('js/ai.js');
const profileJs = read('js/profile.js');
let art = read('js/art.js');
let ui = read('js/ui.js');
const fitJs = read('js/fit.js');
const uxJs = read('js/ux.js');

// 页面兜底：脚本报错直接显示，避免白屏
const bootGuard = `
<script>
window.onerror = function (msg, src, line, col) {
  try {
    var el = document.getElementById('bootError');
    if (!el) {
      el = document.createElement('div');
      el.id = 'bootError';
      el.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99999;padding:8px 12px;' +
        'background:#3a1410;color:#ffd9cc;font:12px/1.5 sans-serif;white-space:pre-wrap;';
      (document.body || document.documentElement).appendChild(el);
    }
    el.textContent = '脚本错误: ' + msg + ' @' + line + ':' + col;
  } catch (e) {}
};
</script>`;
html = html.replace('<body>', '<body>\n' + bootGuard);

// 图片内联
const imgs = {
  'assets/art_war.jpg': dataUri('assets/art_war.jpg'),
  'assets/art_kill.jpg': dataUri('assets/art_kill.jpg'),
  'assets/art_opinion.jpg': dataUri('assets/art_opinion.jpg'),
  'assets/card_back.jpg': dataUri('assets/card_back.jpg'),
  'assets/table_map.jpg': dataUri('assets/table_map.jpg'),
};
for (const k of Object.keys(imgs)) {
  css = css.split('url("' + k + '")').join('url("' + imgs[k] + '")');
  art = art.split('src="' + k + '"').join('src="' + imgs[k] + '"');
}

html = html.replace('<link rel="stylesheet" href="css/style.css">', '<style>\n' + css + '\n</style>');
html = html.replace('<link rel="stylesheet" href="css/mobile-layout.css">', '');
html = html.replace('<script src="js/engine.js"></script>', '<script>\n' + engine + '\n</script>');
html = html.replace('<script src="js/ai.js"></script>', '<script>\n' + ai + '\n</script>');
html = html.replace('<script src="js/art.js"></script>', '<script>\n' + art + '\n</script>');
html = html.replace('<script src="js/profile.js"></script>', '<script>\n' + profileJs + '\n</script>');
html = html.replace('<script src="js/ui.js"></script>', '<script>\n' + ui + '\n</script>');
html = html.replace('<script src="js/fit.js"></script>', '<script>\n' + fitJs + '\n</script>');
html = html.replace('<script src="js/ux.js"></script>', '<script>\n' + uxJs + '\n</script>');
// 手机版/APK 也保留联机模块：APK 里没有地址栏，靠大厅中的「服务器」输入框填地址
const netJs = read('js/net.js');
const netSkillsJs = read('js/net-skills.js');
const seatsJs = read('js/seats.js');
html = html.replace('<script src="js/net.js"></script>', '<script>\n' + netJs + '\n</script>');
html = html.replace('<script src="js/net-skills.js"></script>', '<script>\n' + netSkillsJs + '\n</script>');
html = html.replace('<script src="js/seats.js"></script>', '<script>\n' + seatsJs + '\n</script>');

// localStorage 兜底
html = html.split("localStorage.getItem('ic_sound')").join("(function(){try{return localStorage.getItem('ic_sound')}catch(e){return null}})()");
html = html.split("localStorage.setItem('ic_sound', state.sound ? '1' : '0');")
           .join("try{localStorage.setItem('ic_sound', state.sound ? '1' : '0')}catch(e){}");

fs.writeFileSync(path.join(ROOT, 'mobile-single.html'), html, 'utf8');
console.log('mobile-single.html', (Buffer.byteLength(html, 'utf8') / 1024).toFixed(0) + 'KB');
