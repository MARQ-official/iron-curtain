# 铁幕博弈：权柄与暗子 · 数字版

> v1.1.3 &nbsp;·&nbsp; 作者 MARQ &nbsp;·&nbsp; QQ 2707455947
>
> 原案设计《铁幕博弈：权柄与暗子》V1.0 的数字复刻，4 人乱斗卡牌游戏。
> 纯前端（HTML/CSS/JS），无构建工具、无外部依赖，另带一个零依赖 Node 联机服务器。

---

## 快速开始

### 单机（不需要任何服务器）

直接双击 `game.html`（单文件版，所有资源内联）即可开始游戏。

> 从 v1.1.7 起，**所有版本都自带联机模块**。
> 单文件版 / 手机版 / APK 没有地址栏，进「联机对战」后在大厅的
> 「服务器」输入框里填 `IP:端口`（例如 `1.2.3.4:6642`）即可连远端服务器。

或者用完整工程：
```bash
# 任意静态服务器都行
npx serve .
# 然后打开 http://localhost:3000/
```

### 联机（房间号对战）

```bash
node server/server.js          # 默认 8080
node server/server.js 6642     # 指定端口
```

Windows 也可以双击 `启动联机服务器.bat`。

浏览器打开 `http://<服务器IP>:<端口>/`，主菜单点「联机对战」：
创建房间拿到 4 位房号，朋友输入房号加入。支持 2–5 人，人不够用 AI 补位。

**只把网页放静态空间、服务器在别处时**：用 `game-online.html`，以网址参数指定服务器：

```
http://你的静态站点/game-online.html?ws=1.2.3.4:8080
```

若静态站点是 https，服务器必须是 wss（浏览器禁止 https 页面连普通 ws）。

---

## 目录结构

```
iron-curtain/
├── index.html            桌面版入口
├── mobile.html           手机横屏版（由 tools/make_mobile.py 生成）
├── game.html             单机单文件版（所有资源内联）
├── game-online.html      联机单文件版（含联机模块）
├── css/
│   ├── style.css         全部组件样式
│   ├── layout-adapt.css  横向自适应（跟随屏幕宽度拉伸）
│   └── mobile-layout.css 手机横屏布局
├── js/
│   ├── engine.js         规则引擎（浏览器 / Node 通用）
│   ├── ai.js             AI 决策
│   ├── art.js            程序化 SVG 卡面与立绘
│   ├── ui.js             DOM 渲染与交互
│   ├── ux.js             目标预览、连线、出牌演出、音效
│   ├── fit.js            自适应缩放
│   ├── net.js            联机客户端（房间号）
│   ├── net-skills.js     联机模式下的技能流程
│   └── seats.js          2–5 人座位布局
├── assets/               卡图与背景图
├── server/server.js      联机服务器（Node，零依赖）
├── tools/                构建、测试、平衡模拟脚本
└── screenshots/          截图
```

---

## 开发命令

```bash
node tools/tests.js          # 规则单元测试（29 项）
node tools/verify_ui.js      # 一致性自检（18 项）：
                             #   技能是否都有 UI 分支 / 国旗是否漏配 /
                             #   版本号是否三处一致 / 作者署名
node tools/build_single.js   # 生成 game.html 与 game-online.html
node tools/balance2.js 100   # 角色平衡模拟（每人 100 局）
node tools/pair_matrix.js 18 # 首发×继任 组合胜率矩阵
node tools/sim.js 40         # 批量对局冒烟测试
```

> 改动引擎后请务必跑 `tests.js` + `verify_ui.js`，
> 前者验证规则、后者防止「引擎加了技能但 UI 没接线」。

---

## 角色与版本规则

八个角色，每人同时持有两个（首发 + 暗置继任者），
下野 / 死亡时继任者上台，继任者也倒下时旧将可能被「政治钟摆」拉回。

**版本号规则**

| 位 | 含义 |
| --- | --- |
| 1.**x**.0 | 增加新角色 |
| 1.1.**x** | 小更新（修 bug、调数值、改 AI），不涉及新角色 |
| **x**.0.0 | 大版本（新增玩法模式等） |

版本号需三处同步：`index.html` 顶部标语、首页右下角、`android/shell/AndroidManifest.xml` 的 `versionName`。
`tools/verify_ui.js` 会自动检查一致性。

---

## 服务器部署（供远程拉取更新）

```bash
git clone <本仓库地址>
cd iron-curtain
node server/server.js 6642
```

更新时：
```bash
git pull
# 重启 node server/server.js
```

如果用 nginx 占用 80/443，把 websocket 反代到 Node：

```nginx
location / {
    root /path/to/iron-curtain;
    index index.html;
}
location /ws {
    proxy_pass http://127.0.0.1:8080;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
}
```

---

## 致谢

原案设计：MARQ　|　数字实现：基于原案规则复刻

---

## 玩家档案（v1.1.6 新增）

首页「我」按钮进入个人档案：

- **昵称**：与联机大厅共用一份（保存后联机时自动填入）
- **等级 / 段位**：见习干事 → 幕僚 → 部长 → 副相 → 首相 → 执政官 → 铁腕 → 暗子 → 幕后之手 → 永恒执政，满级 100
- **战绩**：总场数、单机场数、联机场数、总胜率，单机/联机分别的胜率条
- **难度分布**：新兵 / 老练 / 铁幕 各打了多少局
- **偏好角色**：按选出次数排序，显示占比

### 经验规则

| 模式 | 胜利 | 失败 |
| --- | --- | --- |
| 单机 | +5 | +1 |
| 联机 | +10 | +3 |

升级曲线：升到 L+1 需要 50 + 35 × (L-1) 经验
（L1→2 需 50，L2→3 需 85，L3→4 需 120，逐级递增；满级 100）

数据保存在浏览器 localStorage 的 ic_profile 键，不联网、不上传。
清除浏览器数据会重置档案。

---

## 哪个文件是干什么的

| 文件 | 用途 |
| --- | --- |
| index.html | 电脑网页版入口（多文件，服务器上放这个） |
| mobile.html | 手机横屏版入口 |
| game.html | **单文件版**，双击即玩，也支持联机 |
| mobile-single.html | 手机单文件版 |

联机的部署方式（房主开服 / 内网穿透 / 云主机 / 局域网）见 **[联机部署说明.md](联机部署说明.md)**。
