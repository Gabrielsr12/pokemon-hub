# Gera as artes dos personagens jogáveis (os mesmos 10 das fotos de perfil, avatar_01 a avatar_10) a partir das
# duas folhas do Gabriel (5 colunas x 2 linhas, fundo já transparente com um brilho fraco em volta):
#   corpo inteiro -> public/assets/avatares/corpo/avatar_NN.webp (perfil, entrada da batalha)
#   rostos        -> public/assets/avatares/rosto/avatar_NN.webp (cartões de diálogo)
#   mapa          -> public/assets/avatares/mapa.png: o corpo reduzido a ~28 px, no mesmo formato do LPC
#                    (por personagem 3 linhas: frente, esquerda, direita; 9 quadros de 32x32: 0 parado, 1-8 andando;
#                    pés na linha 31). Os 32x32 prontos que vieram junto perdiam os pixels pretos (ternos sumiam),
#                    por isso o mapa é gerado daqui.
# Uso: python3 scripts/personagens.py corpos.png rostos.png
# Personagem novo: acrescente uma coluna/linha nas folhas na MESMA ordem de PHOTO_AVATARS (js/core.js).
import sys
from pathlib import Path
import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / 'public' / 'assets' / 'avatares'
COLS, ROWS = 5, 2
MAP_H = 28          # altura do personagem no mapa (LPC tem ~25)
REF_H = 420         # altura típica do corpo na folha (todos usam a mesma escala, então as alturas relativas ficam)
CELL, FOOT, FRAMES = 32, 31, 9


def cells(im):
    W, H = im.size
    cw, ch = W / COLS, H / ROWS
    for n in range(COLS * ROWS):
        r, c = divmod(n, COLS)
        yield n + 1, im.crop((int(c * cw), int(r * ch), int((c + 1) * cw), int((r + 1) * ch)))


def clean(im):
    """tira o brilho de fundo (alfa baixo) e corta a sobra"""
    a = np.array(im.convert('RGBA'))
    keep = a[..., 3] >= 200
    a[..., 3] = keep * 255
    a[~keep, :3] = 0
    im = Image.fromarray(a)
    return im.crop(im.getbbox())


def half(im):
    return im.resize((round(im.width / 2), round(im.height / 2)), Image.LANCZOS)


def mini(im):
    f = MAP_H / REF_H
    w, h = max(1, round(im.width * f)), max(1, round(im.height * f))
    a = np.array(im).astype(np.float32)
    al = a[..., 3:4] / 255
    pm = np.concatenate([a[..., :3] * al, a[..., 3:4]], -1).clip(0, 255).astype(np.uint8)
    sm = np.array(Image.fromarray(pm).resize((w, h), Image.BOX)).astype(np.float32)
    A = sm[..., 3:4]
    rgb = np.where(A > 0, sm[..., :3] / np.maximum(A, 1) * 255, 0)
    o = np.zeros((h, w, 4), np.uint8)
    o[..., :3] = rgb.clip(0, 255)
    o[..., 3] = (A[..., 0] >= 110) * 255
    return Image.fromarray(o)


def frame(spr, k, mirror):
    """quadro k (0 parado; 1-8 andando: balanço de 1 px e uma perna de cada vez sobe 1 px)"""
    s = spr.transpose(Image.FLIP_LEFT_RIGHT) if mirror else spr
    cell = Image.new('RGBA', (CELL, CELL))
    bob = 0 if k == 0 else (1 if (k - 1) % 4 in (1, 2) else 0)
    x0, y0 = (CELL - s.width) // 2, FOOT + 1 - s.height + bob
    if k == 0:
        cell.alpha_composite(s, (x0, y0))
        return cell
    legs = 6
    top = s.crop((0, 0, s.width, s.height - legs))
    cell.alpha_composite(top, (x0, y0))
    mid = s.width // 2
    lift_left = k <= 4
    for side, (a, b) in enumerate(((0, mid), (mid, s.width))):
        leg = s.crop((a, s.height - legs, b, s.height))
        up = 1 if (side == 0) == lift_left else 0
        cell.alpha_composite(leg, (x0 + a, y0 + s.height - legs - up))
    return cell


def main(corpos, rostos):
    (OUT / 'corpo').mkdir(parents=True, exist_ok=True)
    (OUT / 'rosto').mkdir(parents=True, exist_ok=True)
    bodies = []
    for n, c in cells(Image.open(corpos)):
        c = clean(c)
        bodies.append(c)
        half(c).save(OUT / 'corpo' / f'avatar_{n:02d}.webp', quality=90, method=6)
    for n, c in cells(Image.open(rostos)):
        half(clean(c)).save(OUT / 'rosto' / f'avatar_{n:02d}.webp', quality=90, method=6)
    sheet = Image.new('RGBA', (CELL * FRAMES, CELL * 3 * len(bodies)))
    for i, b in enumerate(bodies):
        m = mini(b)
        for row, mirror in enumerate((False, True, False)):   # frente, esquerda (espelhado), direita
            for k in range(FRAMES):
                sheet.alpha_composite(frame(m, k, mirror), (k * CELL, (i * 3 + row) * CELL))
    sheet.save(OUT / 'mapa.png')
    print('ok', len(bodies), 'personagens')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
