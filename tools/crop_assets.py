# -*- coding: utf-8 -*-
"""Crop usable artwork out of the designer's original card PNGs."""
import os
from PIL import Image, ImageEnhance

SRC = r"C:\Users\HP\Desktop\桌游"
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets")
os.makedirs(OUT, exist_ok=True)


def crop_art(src, box_ratio, dst, size=(640, 460), tint=None):
    im = Image.open(src).convert("RGB")
    w, h = im.size
    box = (int(box_ratio[0] * w), int(box_ratio[1] * h), int(box_ratio[2] * w), int(box_ratio[3] * h))
    art = im.crop(box)
    tw, th = size
    sw, sh = art.size
    k = max(tw / sw, th / sh)
    art = art.resize((int(sw * k) + 1, int(sh * k) + 1), Image.LANCZOS)
    left = (art.width - tw) // 2
    top = (art.height - th) // 2
    art = art.crop((left, top, left + tw, top + th))
    if tint:
        art = Image.blend(art, tint, 0.12)
    art = ImageEnhance.Contrast(art).enhance(1.06)
    art.save(os.path.join(OUT, dst), quality=88, optimize=True)
    print(dst, art.size)


crop_art(os.path.join(SRC, "战争0.4.png"), (0.158, 0.200, 0.842, 0.678), "art_war.jpg")
crop_art(os.path.join(SRC, "刺杀1.0.png"), (0.152, 0.206, 0.848, 0.680), "art_kill.jpg")
crop_art(os.path.join(SRC, "舆论1.0.png"), (0.158, 0.204, 0.842, 0.682), "art_opinion.jpg")

back = Image.open(os.path.join(SRC, "卡背1.0.png")).convert("RGB")
back = back.resize((720, 1008), Image.LANCZOS)
back.save(os.path.join(OUT, "card_back.jpg"), quality=86, optimize=True)
print("card_back", back.size)

im = Image.open(os.path.join(SRC, "卡背1.0.png")).convert("RGB")
w, h = im.size
box = (int(0.115 * w), int(0.16 * h), int(0.885 * w), int(0.90 * h))
m = im.crop(box)
m = m.resize((1500, int(1500 * m.height / m.width)), Image.LANCZOS)
m.save(os.path.join(OUT, "table_map.jpg"), quality=84, optimize=True)
print("table_map", m.size)
