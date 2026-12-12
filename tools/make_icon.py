# -*- coding: utf-8 -*-
# 生成安卓图标 v2：更深邃的铁幕底色 + 更亮的冷光轮廓，保证小尺寸下也清晰可辨
import os
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, 'assets')
OUT = os.path.join(ROOT, 'android', 'res', 'drawable')
os.makedirs(OUT, exist_ok=True)

SIZE = 432
S = 3
W = SIZE * S

# ---------- 底：极深铁灰 → 中央冷蓝 ----------
bg = Image.new('RGB', (W, W), (4, 10, 15))
glow = Image.new('RGB', (W, W), (0, 0, 0))
gd = ImageDraw.Draw(glow)
cx, cy = W / 2, W * 0.40
for i in range(64, 0, -1):
    r = W * 0.60 * i / 64
    t = (1 - i / 64.0) ** 1.4
    gd.ellipse([cx - r, cy - r, cx + r, cy + r],
               fill=(int(6 + 24 * t), int(26 + 84 * t), int(38 + 116 * t)))
glow = glow.filter(ImageFilter.GaussianBlur(W // 14))
bg = Image.blend(bg, glow, 0.85)

# ---------- 铁幕竖条 ----------
curtain = Image.new('RGBA', (W, W), (0, 0, 0, 0))
cd = ImageDraw.Draw(curtain)
step = max(2, W // 40)
for x in range(0, W, step):
    cd.rectangle([x, 0, x + max(1, step // 3), W], fill=(0, 4, 8, 46))
bg = Image.alpha_composite(bg.convert('RGBA'), curtain).convert('RGB')

# ---------- 人物：深色剪影 + 冷光描边 ----------
fg = Image.new('RGBA', (W, W), (0, 0, 0, 0))
d = ImageDraw.Draw(fg)
hx, hy = W * 0.5, W * 0.385
rx, ry = W * 0.137, W * 0.168

d.rounded_rectangle([hx - W * 0.052, hy + ry * 0.60, hx + W * 0.052, hy + ry * 1.45],
                    radius=W * 0.026, fill=(10, 20, 28, 255))
d.ellipse([hx - rx, hy - ry, hx + rx, hy + ry], fill=(10, 20, 28, 255))
d.polygon([(W * 0.085, W), (W * 0.165, W * 0.672), (W * 0.36, W * 0.598),
           (W * 0.64, W * 0.598), (W * 0.835, W * 0.672), (W * 0.915, W)],
          fill=(14, 26, 36, 255))
# 衬衫
d.polygon([(hx - W * 0.072, W * 0.598), (hx, W * 0.708), (hx + W * 0.072, W * 0.598)],
          fill=(237, 230, 212, 255))
# 领带（红）
d.polygon([(hx - W * 0.036, W * 0.662), (hx + W * 0.036, W * 0.662),
           (hx + W * 0.019, W * 0.858), (hx, W * 0.905), (hx - W * 0.019, W * 0.858)],
          fill=(206, 54, 46, 255))

# 冷光描边（先画粗再叠细，形成发光感）
outline = Image.new('RGBA', (W, W), (0, 0, 0, 0))
od = ImageDraw.Draw(outline)
lw = max(4, W // 120)
od.ellipse([hx - rx, hy - ry, hx + rx, hy + ry], outline=(132, 226, 246, 235), width=lw)
od.line([(W * 0.165, W * 0.672), (W * 0.36, W * 0.598)], fill=(132, 226, 246, 200), width=lw)
od.line([(W * 0.835, W * 0.672), (W * 0.64, W * 0.598)], fill=(255, 150, 112, 150), width=lw)
halo = outline.filter(ImageFilter.GaussianBlur(W // 90))

# 头部背后的扫描环
ring = Image.new('RGBA', (W, W), (0, 0, 0, 0))
rd = ImageDraw.Draw(ring)
for i, k in enumerate((0.235, 0.275, 0.318)):
    rr = W * k
    rd.ellipse([hx - rr, hy - rr, hx + rr, hy + rr],
               outline=(122, 212, 232, 90 - i * 24), width=max(2, W // 260))
ring = ring.filter(ImageFilter.GaussianBlur(W // 420))

img = Image.alpha_composite(bg.convert('RGBA'), ring)
img = Image.alpha_composite(img, fg)
img = Image.alpha_composite(img, halo)
img = Image.alpha_composite(img, outline)

# 底部渐暗
shade = Image.new('L', (W, W), 0)
sd = ImageDraw.Draw(shade)
for y in range(int(W * 0.80), W):
    sd.line([(0, y), (W, y)], fill=int(70 * (y - W * 0.80) / (W * 0.20)))
img = Image.composite(Image.new('RGBA', (W, W), (0, 0, 0, 255)), img, shade)

img.convert('RGB').resize((SIZE, SIZE), Image.LANCZOS).save(
    os.path.join(OUT, 'icon.png'), optimize=True)
print('icon.png written')
