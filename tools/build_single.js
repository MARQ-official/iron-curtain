// 由桌面版 index.html 生成单文件版 game.html：所有 CSS/JS/图片内联，双击即玩
// 用法：node tools/build_single.js
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const dataUri = (p) => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(ROOT, p)).toString('base64');

let html = read('index.html');
let css = read('css/style.css') + '\n' + read('css/layout-adapt.css');
const engine = read('js/engine.js');
const ai = read('js/ai.js');
const profileJs = read('js/profile.js');
let art = read('js/art.js');
let ui = read('js/ui.js');
const fitJs = read('js/fit.js');
const uxJs = read('js/ux.js');
const netJs = read('js/net.js');
const netSkillsJs = read('js/net-skills.js');
const seatsJs = read('js/seats.js');

// 页面极简兜底：任何脚本错误都在页面上显示出来，而不是白屏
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

// 单文件版：去掉“桌面版 / 手机版”互跳链接（文件可能单独传给别人）
html = html.replace(/ &nbsp;\|&nbsp; <a class="m-link"[^>]*>[\s\S]*?<\/a>/g, '');

// 图片转 data URI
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
html = html.replace('<link rel="stylesheet" href="css/layout-adapt.css">', '');
html = html.replace('<script src="js/engine.js"></script>', '<script>\n' + engine + '\n</script>');
html = html.replace('<script src="js/ai.js"></script>', '<script>\n' + ai + '\n</script>');
html = html.replace('<script src="js/art.js"></script>', '<script>\n' + art + '\n</script>');
html = html.replace('<script src="js/profile.js"></script>', '<script>\n' + profileJs + '\n</script>');
html = html.replace('<script src="js/ui.js"></script>', '<script>\n' + ui + '\n</script>');
html = html.replace('<script src="js/fit.js"></script>', '<script>\n' + fitJs + '\n</script>');
html = html.replace('<script src="js/ux.js"></script>', '<script>\n' + uxJs + '\n</script>');
// 所有版本一律带联机模块。
// 单文件版不再需要「无服务器桩」：进了大厅连不上时，会提示填写服务器地址
//（填 ws://IP:端口 即可连远端 Node，见大厅里的「服务器」输入框）。
html = html.replace('<script src="js/net.js"></script>', '<script>\n' + netJs + '\n</script>');
html = html.replace('<script src="js/net-skills.js"></script>', '<script>\n' + netSkillsJs + '\n</script>');
html = html.replace('<script src="js/seats.js"></script>', '<script>\n' + seatsJs + '\n</script>');

// game-online.html 与 game.html 内容一致，保留旧文件名以兼容已有链接
const onlineHtml = html;

// 单文件里 localStorage 的读写全部包在 try 里
html = html.split('localStorage.getItem(\'ic_sound\')').join('(function(){try{return localStorage.getItem(\'ic_sound\')}catch(e){return null}})()');
html = html.split("localStorage.setItem('ic_sound', state.sound ? '1' : '0');")
           .join("try{localStorage.setItem('ic_sound', state.sound ? '1' : '0')}catch(e){}");

fs.writeFileSync(path.join(ROOT, 'game.html'), html, 'utf8');
console.log('game.html', (Buffer.byteLength(html, 'utf8') / 1024).toFixed(0) + 'KB');

fs.writeFileSync(path.join(ROOT, 'game-online.html'), onlineHtml, 'utf8');
console.log('game-online.html', (Buffer.byteLength(onlineHtml, 'utf8') / 1024).toFixed(0) + 'KB');
