# -*- coding: utf-8 -*-
from PIL import Image, ImageDraw
import math

S = 4  # supersample
W = 1024

INK = (47, 58, 55, 255)        # 深墨描边
PAPER = (248, 241, 221, 255)   # 米纸底
WHITE = (255, 253, 247, 255)
TEAL_BG = (206, 233, 227, 255) # 后页淡青
TEAL = (47, 163, 155, 255)
AMBER = (242, 177, 52, 255)
LINE = (185, 196, 192, 255)

def star_points(cx, cy, r_out, r_in, n=5, rot=-math.pi / 2):
    pts = []
    for i in range(n * 2):
        r = r_out if i % 2 == 0 else r_in
        a = rot + i * math.pi / n
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts

def note_layer(w, h, fill, front=False, lw=10, k=1):
    pad = lw * 2
    img = Image.new('RGBA', (w + pad * 2, h + pad * 2), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    x0, y0 = pad, pad
    x1, y1 = pad + w, pad + h
    d.rounded_rectangle([x0, y0, x1, y1], radius=int(26 * k), fill=fill, outline=INK, width=lw)
    if front:
        bx, bw, bh = x0 + int(64 * k), int(34 * k), int(34 * k)
        ys = [y0 + int(v * k) for v in (120, 230, 340, 450)]
        for i, y in enumerate(ys):
            if i < 2:
                d.rounded_rectangle([bx, y, bx + bw, y + bh], radius=int(8 * k),
                                    outline=INK, width=max(2, lw - 2), fill=(0, 0, 0, 0))
                d.line([(bx + int(7 * k), y + int(18 * k)),
                        (bx + int(15 * k), y + int(27 * k)),
                        (bx + int(30 * k), y + int(5 * k))],
                       fill=TEAL, width=lw + 2, joint='curve')
                lx = bx + bw + int(34 * k)
            else:
                lx = bx
            lw_len = int([300, 250, 320, 210][i] * k)
            d.rounded_rectangle([lx, y + int(6 * k), lx + lw_len, y + int(28 * k)],
                                radius=int(11 * k), fill=LINE)
    return img

def paste_rot(base, layer, center, angle):
    rot = layer.rotate(angle, resample=Image.BICUBIC, expand=True)
    x = int(center[0] - rot.width / 2)
    y = int(center[1] - rot.height / 2)
    base.alpha_composite(rot, (x, y))

def content_layer(s):
    """s: 相对 1024 画布的像素缩放。内容画在 1024*s 见方的透明层上。"""
    n = int(1024 * s)
    img = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    back = note_layer(int(470 * s), int(560 * s), TEAL_BG, front=False, lw=int(10 * s), k=s)
    paste_rot(img, back, (int(450 * s), int(480 * s)), -9)
    front = note_layer(int(500 * s), int(600 * s), WHITE, front=True, lw=int(10 * s), k=s)
    paste_rot(img, front, (int(575 * s), int(575 * s)), 4)
    d = ImageDraw.Draw(img)
    pts = star_points(int(800 * s), int(300 * s), int(105 * s), int(46 * s))
    d.polygon(pts, fill=AMBER, outline=INK, width=int(10 * s))
    return img

def draw_icon(full_bleed=False, content_scale=1.0):
    n = W * S
    img = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if full_bleed:
        d.rectangle([0, 0, n, n], fill=PAPER)
    else:
        d.rounded_rectangle([0, 0, n - 1, n - 1], radius=int(n * 0.22), fill=PAPER)
    cl = content_layer(content_scale * S)
    img.alpha_composite(cl, ((n - cl.width) // 2, (n - cl.height) // 2))
    return img.resize((W, W), Image.LANCZOS)

def save(img, size, path):
    img.resize((size, size), Image.LANCZOS).save(path)

