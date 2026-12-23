#!/usr/bin/env python3
"""v92: desenha os 3 gadgets do Market (pixel art 48x48) em public/assets/gadgets/.
Uso: python3 scripts/gadgets-arte.py"""
from pathlib import Path
from PIL import Image, ImageDraw
OUT = Path(__file__).resolve().parent.parent / 'public/assets/gadgets'
OUT.mkdir(parents=True, exist_ok=True)
K = '#1a1a1a'

def novo():
    im = Image.new('RGBA', (48, 48), (0, 0, 0, 0)); return im, ImageDraw.Draw(im)

def bola(d, x, y, r, cor, luz, faixa=None):
    """Poké Bola de raio r com centro em (x, y)."""
    for j in range(-r, r + 1):
        for i in range(-r, r + 1):
            q = i * i + j * j
            if q > r * r + r * .6: continue
            borda = q > (r - 1) * (r - 1) + (r - 1) * .6
            c = K if borda or j == 0 else (cor if j < 0 else '#f3f3f3')
            if not borda and j > r // 2: c = '#c9d2de'
            d.point((x + i, y + j), c)
    d.rectangle((x - r // 2, y - r // 2, x - r // 2 + 1, y - r // 2), luz)
    if faixa: d.line((x + 1, y - r + 1, x + r - 3, y - 2), faixa)
    d.rectangle((x - 1, y - 1, x + 1, y + 1), K); d.point((x, y), '#ffffff')

# ---- Cinto de Bolas: couro em volta, fivela dourada e três bolas presas na frente
im, d = novo()
d.ellipse((3, 8, 44, 30), K); d.ellipse((4, 9, 43, 29), '#7a4a22'); d.ellipse((7, 12, 40, 25), K); d.ellipse((8, 13, 39, 24), (0, 0, 0, 0))
d.arc((5, 10, 42, 28), 190, 350, '#5b3516', 1)
d.rectangle((2, 20, 45, 33), K); d.rectangle((3, 21, 44, 32), '#a9682f'); d.rectangle((3, 21, 44, 22), '#d08d4a'); d.rectangle((3, 31, 44, 32), '#7a4a22')
for x in range(5, 44, 3): d.point((x, 24), '#e0b27a'); d.point((x, 30), '#e0b27a')
for x, c, l, f in ((9, '#ef4a3f', '#ffb3a8', None), (24, '#3d6fe0', '#b8d0ff', '#ef4a3f'), (39, '#33363f', '#8b93a5', '#ffd34d')):
    bola(d, x, 30, 8 if x == 24 else 7, c, l, f)
im.save(OUT / 'cinto.png')

# ---- Mochila de Batalha: vermelha, com poção no bolso de rede e cruz de cura
im, d = novo()
d.rounded_rectangle((17, 2, 30, 10), 4, K); d.rounded_rectangle((20, 5, 27, 12), 2, (0, 0, 0, 0))
d.rounded_rectangle((3, 20, 9, 40), 3, K); d.rounded_rectangle((4, 21, 9, 39), 2, '#8f2720')
d.rounded_rectangle((38, 20, 44, 40), 3, K); d.rounded_rectangle((38, 21, 43, 39), 2, '#8f2720')
d.rounded_rectangle((7, 7, 40, 45), 8, K); d.rounded_rectangle((8, 8, 39, 44), 7, '#d8453a')
d.rounded_rectangle((8, 8, 39, 22), 7, '#ef6a5c'); d.rectangle((8, 16, 39, 22), '#ef6a5c'); d.rectangle((11, 10, 18, 11), '#ffb3a8')
d.rectangle((8, 22, 39, 22), K); d.rectangle((8, 23, 39, 23), '#a8322a')
d.rectangle((20, 19, 27, 26), K); d.rectangle((21, 20, 26, 25), '#ffd34d'); d.rectangle((21, 24, 26, 25), '#e0a91f'); d.rectangle((23, 22, 24, 23), K)
d.rounded_rectangle((11, 28, 36, 42), 3, K); d.rounded_rectangle((12, 29, 35, 41), 2, '#f3f3f3'); d.rectangle((12, 38, 35, 40), '#c9d2de')
d.rectangle((22, 31, 25, 39), '#2fae5b'); d.rectangle((19, 33, 28, 36), '#2fae5b')
d.rectangle((37, 27, 45, 43), K); d.rectangle((38, 30, 44, 42), '#9b55d6'); d.rectangle((38, 34, 44, 37), '#f3f3f3'); d.rectangle((39, 31, 39, 33), '#d9b3ff')
d.rectangle((39, 23, 43, 28), K); d.rectangle((40, 24, 42, 27), '#c9d6e8')
im.save(OUT / 'mochila.png')

# ---- Pote de Doces: vidro com tampa e doces coloridos
im, d = novo()
d.rounded_rectangle((6, 11, 41, 46), 9, K); d.rounded_rectangle((7, 12, 40, 45), 8, '#bfe6f5')
d.rounded_rectangle((9, 14, 38, 43), 6, '#e3f6fc')
import random
random.seed(5)
cores = [('#ff7fb2', '#ffd0e2'), ('#ffd34d', '#fff3b0'), ('#6fc3ff', '#d5eeff'), ('#8ddc6a', '#d6f7c6'), ('#b88cff', '#e6d8ff')]
n = 0
for lin, y in enumerate((40, 34, 28, 22)):
    for x in range(12 + (lin % 2) * 4, 38, 8):
        c, l = cores[n % 5]; n += 1
        d.polygon(((x - 5, y - 2), (x - 5, y + 2), (x - 2, y)), K); d.polygon(((x + 5, y - 2), (x + 5, y + 2), (x + 2, y)), K)
        d.ellipse((x - 3, y - 3, x + 3, y + 3), K); d.ellipse((x - 2, y - 2, x + 2, y + 2), c); d.point((x - 1, y - 1), l)
        d.point((x - 4, y), c); d.point((x + 4, y), c)
d.line((10, 17, 10, 38), '#ffffff', 2); d.point((37, 18), '#ffffff')
mask = Image.new('L', im.size, 0); ImageDraw.Draw(mask).rounded_rectangle((6, 11, 41, 46), 9, 255)
im.putalpha(Image.composite(im.getchannel('A'), Image.new('L', im.size, 0), mask)); d = ImageDraw.Draw(im)
d.rounded_rectangle((6, 11, 41, 46), 9, outline=K)
d.rounded_rectangle((8, 3, 39, 13), 3, K); d.rounded_rectangle((9, 4, 38, 12), 2, '#ef8a22'); d.rectangle((9, 9, 38, 12), '#c96a1c'); d.rectangle((11, 5, 20, 6), '#ffc27a')
for x in range(12, 38, 4): d.line((x, 8, x, 11), '#a5540f')
im.save(OUT / 'pote.png')
