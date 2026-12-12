# -*- coding: utf-8 -*-
"""把 apple-touch-icon 内联进单文件手机版，让 iOS「添加到主屏幕」用游戏图标而不是网页截图。"""
import base64
import io
import os

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICON = os.path.join(ROOT, 'android', 'shell', 'res', 'drawable', 'icon.png')
TARGETS = ['mobile-single.html']

if not os.path.exists(ICON):
    raise SystemExit('icon not found: ' + ICON)

im = Image.open(ICON).convert('RGBA')
buf = io.BytesIO()
im.resize((180, 180), Image.LANCZOS).save(buf, 'PNG', optimize=True)
data = base64.b64encode(buf.getvalue()).decode()
tag = '<link rel="apple-touch-icon" sizes="180x180" href="data:image/png;base64,%s">' % data

for name in TARGETS:
    path = os.path.join(ROOT, name)
    if not os.path.exists(path):
        print('skip', name)
        continue
    html = io.open(path, encoding='utf-8').read()
    if 'apple-touch-icon' in html:
        print('already has icon:', name)
        continue
    html = html.replace('<meta name="apple-mobile-web-app-title" content="铁幕博弈">',
                        '<meta name="apple-mobile-web-app-title" content="铁幕博弈">\n' + tag)
    io.open(path, 'w', encoding='utf-8').write(html)
    print('icon inlined:', name, round(len(data) / 1024), 'KB')
