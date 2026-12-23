# v78: arte do capítulo 3 da história, feita só a partir do que o site já tem (rodar na raiz do repositório; precisa de Pillow e numpy).
# - assets/cenas/*-eclipse.webp: os cenários da vila, da arena e do salão com a luz roxa do eclipse e o sol coberto em pixel art;
# - personagens/imperatriz32.png: a Imperatriz Astra (ator "char": 12 nas cenas), uma variação da Pesquisadora (índice 5) com o jaleco
#   escuro e uma tiara dourada. 3 quadros x 5 linhas de 32x32: frente, esquerda, direita, costas e o retrato parado de frente.
#   Fica num arquivo próprio para não mudar o tamanho de sprites32.png, que fica guardado no navegador de quem já joga.
import os
import numpy as np
from PIL import Image
P = 'public/assets/'
os.makedirs(P + 'cenas', exist_ok=True)

def grade(im, dark, light, keep):
    a = np.asarray(im.convert('RGB')).astype(np.float32) / 255
    y = (a @ np.array([.3, .59, .11], np.float32))[..., None]
    duo = np.array(dark, np.float32) / 255 * (1 - y) + np.array(light, np.float32) / 255 * y
    return Image.fromarray((np.clip(duo * (1 - keep) + a * keep * .72, 0, 1) * 255).astype(np.uint8))

def eclipse(im, cx, cy, r):
    a = np.asarray(im).astype(np.float32).copy()
    h, w = a.shape[:2]; yy, xx = np.mgrid[0:h, 0:w]; d = np.hypot(xx - cx, yy - cy)
    # halo em degraus (sem suavizar, para continuar pixel art), coroa dourada e o disco escuro
    for k, (rr, col, op) in enumerate([(3.0, (150, 90, 230), .16), (2.2, (176, 110, 240), .2), (1.6, (214, 140, 235), .28), (1.28, (255, 196, 120), .55)]):
        m = d < r * rr; a[m] = a[m] * (1 - op) + np.array(col) * op
    a[d < r * 1.1] = (255, 232, 160); a[d < r] = (24, 14, 44)
    return Image.fromarray(a.astype(np.uint8))

def cena(src, out, disc, **g):
    im = grade(Image.open(P + src), **g)
    if disc: im = eclipse(im, *disc)
    im.save(P + 'cenas/' + out, lossless=False, quality=90, method=6)

# v91: a vila pintada pelo Gabriel (1344x756), com o sol coberto no meio do céu
cena('marca/vila-aurora.webp', 'vila-aurora-eclipse.webp', (660, 150, 46), dark=(18, 10, 44), light=(178, 140, 226), keep=.42)
cena('pixellab/fundo-batalha.png', 'arena-eclipse.webp', (268, 40, 20), dark=(16, 10, 40), light=(176, 138, 220), keep=.4)
cena('pixellab/fundo-liga.png', 'trono-eclipse.webp', None, dark=(14, 6, 34), light=(204, 160, 240), keep=.5)

# ----- Imperatriz Astra
def imperatriz(px, tiara):
    a = np.asarray(px).copy()
    r, g, b, al = [a[..., i].astype(int) for i in range(4)]
    coat = (al > 0) & (np.arange(32)[:, None] >= 21) & (b >= r - 6) & (abs(r - g) < 45) & (r + g + b > 170)
    lum = (r + g + b) / 765
    for i, (lo, hi) in enumerate([(34, 104), (16, 58), (58, 150)]):
        a[..., i] = np.where(coat, lo + (hi - lo) * lum, a[..., i])
    for x, y, c in tiara: a[y, x] = (*c, 255)
    return Image.fromarray(a)
Y, L, R_ = (255, 211, 77), (255, 240, 170), (226, 60, 110)
sp = Image.open(P + 'personagens/sprites32.png').convert('RGBA'); fr = Image.open(P + 'personagens/frente32.png').convert('RGBA')
out = Image.new('RGBA', (96, 160))
def tiara(im, row):
    # primeira linha de cabelo abaixo do coque: tiara de 1 px com 3 pontas (frente) ou 2 (lado); costas sem pedra
    a = np.asarray(im); y = 9
    xs = np.where(a[y, :, 3] > 0)[0]; x0, x1 = xs.min() + 2, xs.max() - 2
    if row == 1: x1 = (x0 + x1) // 2 + 1
    if row == 2: x0 = (x0 + x1) // 2 - 1
    t = [(x, y, Y) for x in range(x0, x1 + 1)]; m = (x0 + x1) // 2
    pts = [x0, m, x1] if row != 3 else [x0, x1]
    t += [(x, y - 1, L) for x in pts]
    if row == 0: t += [(m, y - 2, Y), (m, y, R_)]
    return t
for row in range(4):
    for q in range(3):
        c = sp.crop((q * 32, (5 * 4 + row) * 32, q * 32 + 32, (5 * 4 + row) * 32 + 32))
        out.paste(imperatriz(c, tiara(c, row)), (q * 32, row * 32))
c = fr.crop((160, 0, 192, 32)); out.paste(imperatriz(c, tiara(c, 0)), (0, 128))
out.save(P + 'personagens/imperatriz32.png', optimize=True)
