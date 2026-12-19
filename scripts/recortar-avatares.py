# Recorta as fotos de perfil (avatar_01, avatar_02...) de uma folha com retratos dentro de círculos amarelos.
# Mantém o mesmo padrão visual para personagens novos: só a arte de DENTRO do círculo amarelo,
# quadrado 160x160 com o lado de fora transparente, salvo em public/assets/avatares/avatar_NN.webp.
# O jogo desenha o próprio círculo em volta (CSS img.avpf), por isso o anel amarelo fica de fora.
#
# Uso: python3 scripts/recortar-avatares.py folha.png PRIMEIRO_NUMERO
#   ex.: python3 scripts/recortar-avatares.py novos.png 11  -> avatar_11.webp, avatar_12.webp...
# Depois acrescente os nomes no FIM de PHOTO_AVATARS em public/js/core.js (nunca reordenar).
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

SIDE, MARGIN = 160, 22   # MARGIN: pixels cortados para dentro do anel amarelo (na folha original)


def runs(v, th, min_len):
    out, s = [], None
    for i, x in enumerate(list(v) + [0]):
        if x > th and s is None: s = i
        if x <= th and s is not None:
            if i - 1 - s > min_len: out.append((s, i - 1))
            s = None
    return out


def main(src_path, first):
    src = Image.open(src_path).convert('RGB')
    px = np.array(src).astype(int)
    yel = (px[..., 0] > 190) & (px[..., 1] > 150) & (px[..., 2] < 90)
    out_dir = Path(__file__).resolve().parent.parent / 'public' / 'assets' / 'avatares'
    out_dir.mkdir(parents=True, exist_ok=True)
    n = first
    for r0, r1 in runs(yel.sum(1), 3, 100):                 # fileiras de círculos
        for c0, c1 in runs(yel[r0:r1 + 1].sum(0), 3, 100):   # círculos da fileira
            ys, xs = np.nonzero(yel[r0:r1 + 1, c0:c1 + 1])
            top, bot, lef, rig = ys.min() + r0, ys.max() + r0, xs.min() + c0, xs.max() + c0
            side = min(rig - lef, bot - top) - 2 * MARGIN    # círculo inscrito no anel (serve para ovais)
            cx, cy = (lef + rig) / 2, (top + bot) / 2
            x0, y0 = int(cx - side / 2), int(cy - side / 2)
            img = src.crop((x0, y0, x0 + side, y0 + side)).resize((SIDE, SIDE), Image.LANCZOS).convert('RGBA')
            big = Image.new('L', (SIDE * 4, SIDE * 4), 0)
            ImageDraw.Draw(big).ellipse((0, 0, SIDE * 4 - 1, SIDE * 4 - 1), fill=255)
            img.putalpha(big.resize((SIDE, SIDE), Image.LANCZOS))
            img.save(out_dir / f'avatar_{n:02d}.webp', quality=88, method=6)
            print(f'avatar_{n:02d}.webp')
            n += 1


if __name__ == '__main__':
    main(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 1)
