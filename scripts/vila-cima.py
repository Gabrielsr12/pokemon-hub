# v48: monta o mapa da Vila Aurora visto de cima, em grade de 16 px (estilo dos RPGs de GBA), com os tiles livres do
# Tuxemon (CC BY-SA 4.0, créditos em public/assets/tuxemon/CREDITOS.txt). Nada de arte dos jogos da Nintendo.
# Saída:
#   public/assets/tuxemon/vila-chao.png  chão + prédios + troncos (desenhado ANTES das pessoas)
#   public/assets/tuxemon/vila-cima.png  copas das árvores (desenhado DEPOIS das pessoas: o treinador passa por trás)
#   public/js/vila-dados.js              grade de colisão e posições de prédios, portas, pessoas, placas e vilões
# Uso: python3 scripts/vila-cima.py <pasta do clone do Tuxemon>
#   (git clone --depth 1 --filter=blob:none --no-checkout https://github.com/Tuxemon/Tuxemon.git
#    e git checkout HEAD -- mods/tuxemon/gfx/tilesets)
# Para mudar o mapa: edite as listas abaixo, rode de novo e confira os avisos no fim.
import json, sys, colorsys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
TS = Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/tux/repo') / 'mods/tuxemon/gfx/tilesets'
OUT = ROOT / 'public/assets/tuxemon'
W, H, T = 52, 42, 16

def sheet(n): return Image.open(TS / n).convert('RGBA')
OUTD, NAT, CITY, SET = sheet('core_outdoor.png'), sheet('core_outdoor_nature.png'), sheet('core_city_and_country.png'), sheet('core_set pieces.png')
def tile(sh, x, y, w=1, h=1): return sh.crop((x * T, y * T, (x + w) * T, (y + h) * T))

# ---------------- terreno: '.' grama, 'P' caminho, '~' água, 'g' grama alta
ter = [['.'] * W for _ in range(H)]
def rect(ch, x0, y0, x1, y1):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1): ter[y][x] = ch
rect('P', 2, 16, 49, 17)      # rua principal
rect('P', 24, 8, 25, 15)      # avenida da Liga
rect('P', 21, 8, 28, 9)       # praça da Liga
rect('P', 22, 18, 23, 37)     # rua que desce para a rota
rect('P', 22, 24, 49, 25)     # Rua dos Ginásios 1-4
rect('P', 22, 31, 49, 32)     # Rua dos Ginásios 5-8
rect('P', 22, 36, 39, 37)     # rota até o portão do Jardim
rect('P', 38, 36, 39, 41)
rect('P', 13, 18, 14, 23)     # caminho até o lago
rect('~', 3, 20, 11, 27)      # lago (Pesca)
rect('g', 3, 30, 20, 38)      # Rota 1: grama alta
rect('g', 25, 33, 36, 35)
rect('g', 41, 34, 48, 39)

# ---------------- colisão: '#' sólido; '.' livre; 'g' grama alta; '~' água; 'J' saída para o Jardim
col = [[('~' if ter[y][x] == '~' else 'g' if ter[y][x] == 'g' else '.') for x in range(W)] for y in range(H)]
def solid(x0, y0, w, h):
    for y in range(y0, y0 + h):
        for x in range(x0, x0 + w):
            if 0 <= x < W and 0 <= y < H: col[y][x] = '#'

# ---------------- autotile (borda dentro do tile; os cantos de dentro aparecem nas junções)
def auto(ch, ox, oy, ix, iy):
    """ox,oy: canto de cima à esquerda do bloco 3x3; ix,iy: os 4 cantos de dentro (2x2)"""
    def on(x, y): return x < 0 or y < 0 or x >= W or y >= H or ter[y][x] == ch
    res = {}
    for y in range(H):
        for x in range(W):
            if ter[y][x] != ch: continue
            n, s, w, e = on(x, y - 1), on(x, y + 1), on(x - 1, y), on(x + 1, y)
            cx = 0 if not w else 2 if not e else 1
            cy = 0 if not n else 2 if not s else 1
            if cx == 1 and cy == 1:
                if not on(x + 1, y + 1): res[(x, y)] = (ix, iy)            # grama embaixo à direita
                elif not on(x - 1, y + 1): res[(x, y)] = (ix + 1, iy)
                elif not on(x + 1, y - 1): res[(x, y)] = (ix, iy + 1)
                elif not on(x - 1, y - 1): res[(x, y)] = (ix + 1, iy + 1)
                else: res[(x, y)] = (ox + 1, oy + 1)
            else: res[(x, y)] = (ox + cx, oy + cy)
    return res

chao = Image.new('RGBA', (W * T, H * T), (0, 0, 0, 255))
cima = Image.new('RGBA', (W * T, H * T), (0, 0, 0, 0))
GRASS = tile(OUTD, 0, 3)
for y in range(H):
    for x in range(W): chao.alpha_composite(GRASS, (x * T, y * T))
# caminho: o tile de areia inteira fica no caminho e os de transição na grama em volta (a borda do tileset é de fora)
def isP(x, y): return 0 <= x < W and 0 <= y < H and ter[y][x] == 'P'
for y in range(H):
    for x in range(W):
        if isP(x, y): t = (6, 4)
        else:
            n, s, w, e = isP(x, y - 1), isP(x, y + 1), isP(x - 1, y), isP(x + 1, y)
            if e and s: t = (7, 7)
            elif w and s: t = (6, 7)
            elif e and n: t = (7, 6)
            elif w and n: t = (6, 6)
            elif e: t = (5, 4)
            elif w: t = (7, 4)
            elif s: t = (6, 3)
            elif n: t = (6, 5)
            elif isP(x + 1, y + 1): t = (5, 3)
            elif isP(x - 1, y + 1): t = (7, 3)
            elif isP(x + 1, y - 1): t = (5, 5)
            elif isP(x - 1, y - 1): t = (7, 5)
            else: continue
        chao.alpha_composite(tile(OUTD, *t), (x * T, y * T))
for (x, y), (tx, ty) in auto('~', 16, 15, 16, 21).items():
    chao.alpha_composite(tile(OUTD, tx, ty), (x * T, y * T))
    if (tx, ty) == (17, 16): chao.paste(tile(OUTD, 11, 34), (x * T, y * T))      # meio do lago: água funda
for y in range(H):
    for x in range(W):
        if ter[y][x] == 'g': chao.alpha_composite(tile(OUTD, 25, 33), (x * T, y * T))

# ---------------- mata em volta (pinheiros 2x2 em fileiras desencontradas), com o portão do Jardim no sul
PINE2 = tile(OUTD, 24, 35, 2, 2)
GATE = {(38, 40), (39, 40), (38, 41), (39, 41)}
def forest(x0, y0, x1, y1):
    for y in range(y0, y1 + 1, 1):
        for x in range(x0 - (y % 2), x1 + 1, 2):
            if any((xx, yy) in GATE for xx in (x, x + 1) for yy in (y, y + 1)): continue
            chao.alpha_composite(PINE2, (x * T, y * T))
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            if (x, y) not in GATE and 0 <= x < W and 0 <= y < H: col[y][x] = '#'
forest(0, -1, W, 1); forest(0, 40, W, 41); forest(0, 0, 1, H); forest(50, 0, W, H)
for (x, y) in GATE: col[y][x] = 'J' if y == 41 else '.'

warn = []
# ---------------- árvores soltas (2x3: tronco sólido embaixo, copa por cima do treinador)
TREES = {'pinheiro': (44, 0), 'carvalho': (48, 0), 'outono': (48, 4)}
def tree(k, x, y):
    tx, ty = TREES[k]
    for yy in range(y, y + 3):
        for xx in (x, x + 1):
            if col[yy][xx] == '#' or ter[yy][xx] == 'P': warn.append(f'árvore em cima de algo em {xx},{yy}')
    im = tile(NAT, tx, ty, 2, 3)
    chao.alpha_composite(im.crop((0, 32, 32, 48)), (x * T, (y + 2) * T))
    cima.alpha_composite(im.crop((0, 0, 32, 32)), (x * T, y * T))
    solid(x, y + 2, 2, 1)
for k, x, y in [('carvalho', 3, 2), ('pinheiro', 7, 2), ('carvalho', 11, 3), ('pinheiro', 15, 2), ('outono', 18, 4),
                ('carvalho', 31, 3), ('pinheiro', 35, 2), ('outono', 39, 4), ('carvalho', 43, 2), ('pinheiro', 47, 3),
                ('carvalho', 20, 11), ('pinheiro', 16, 26), ('carvalho', 44, 37), ('carvalho', 12, 26),
                ('pinheiro', 2, 37)]:
    tree(k, x, y)

# ---------------- cerca da Liga (branca), fonte, bancos e flores
FENCE = tile(OUTD, 20, 26)
for x in list(range(13, 24)) + list(range(26, 38)):
    chao.alpha_composite(FENCE, (x * T, 10 * T)); col[10][x] = '#'
chao.alpha_composite(tile(CITY, 22, 9, 3, 3), (15 * T, 19 * T)); solid(15, 19, 3, 3)       # fonte da praça
chao.alpha_composite(tile(CITY, 28, 4, 3, 2), (16 * T, 23 * T)); solid(16, 24, 3, 1)       # banco
FLOWERS = [tile(OUTD, 3, 2), tile(OUTD, 4, 2), tile(OUTD, 6, 2), tile(OUTD, 7, 2)]
for i, (x, y) in enumerate([(8, 9), (9, 9), (14, 13), (20, 14), (31, 9), (32, 9), (33, 9), (40, 9), (41, 9), (45, 22), (29, 27),
                           (35, 27), (12, 29), (13, 29), (18, 25), (19, 25), (46, 34), (47, 35), (26, 19), (27, 19), (40, 28), (4, 28), (5, 29)]):
    if col[y][x] == '.' and ter[y][x] == '.': chao.alpha_composite(FLOWERS[i % 4], (x * T, y * T))

# ---------------- prédios (os mesmos recortes do Tuxemon da v45); porta = (coluna, linha de baixo)
def tint(im, rgb, part=.55, a=.5):
    im = im.copy(); px = im.load(); hmax = int(im.height * part)
    for y in range(hmax):
        for x in range(im.width):
            r, g, b, al = px[x, y]
            if al: px[x, y] = (int(r + (rgb[0] - r) * a), int(g + (rgb[1] - g) * a), int(b + (rgb[2] - b) * a), al)
    return im
GYMC = ['#b8a038', '#4f8be8', '#f5c518', '#5cbc47', '#a346b5', '#f0588a', '#f07b2a', '#c99a52']   # mesmas cores de GYMS (js)
BLDS = {}
def bld(key, f, x, y, door_col, tcol=None):
    im = Image.open(OUT / f'predio-{f}.png').convert('RGBA')
    if tcol: im = tint(im, tuple(int(tcol[i:i + 2], 16) for i in (1, 3, 5)))
    w, h = -(-im.width // T), -(-im.height // T)
    px_ = x * T + (w * T - im.width) // 2; py_ = (y + h) * T - im.height
    chao.alpha_composite(im, (px_, py_)); solid(x, y, w, h)
    BLDS[key] = {'x': x, 'y': y, 'w': w, 'h': h, 'door': [x + door_col, y + h - 1]}
bld('casa', 'casa', 3, 10, 3)
bld('pc', 'pc', 9, 12, 2)
bld('market', 'market', 15, 12, 2)
bld('lab', 'lab', 26, 12, 2)
bld('escola', 'escola', 32, 12, 3)
bld('arena', 'arena', 39, 12, 2)
bld('centro', 'centro', 45, 12, 2)
bld('liga', 'liga', 22, 3, 3)
GYM_COL = json.loads(sys.argv[2]) if len(sys.argv) > 2 else None
for n in range(8):
    x = 25 + (n % 4) * 6; y = 20 if n < 4 else 27
    bld(f'gym{n + 1}', 'ginasio', x, y, 2, (GYM_COL or GYMC)[n])

# placas (1x2: a de cima passa por cima do treinador)
SIGN_T, SIGN_B = tile(SET, 13, 5), tile(SET, 13, 6)
SIGNS = {'vila': (21, 15), 'liga': (27, 10 - 1), 'ginasios': (24, 19), 'rota': (21, 29), 'jardim': (37, 39), 'lago': (12, 19)}
for k, (x, y) in SIGNS.items():
    chao.alpha_composite(SIGN_B, (x * T, y * T)); cima.alpha_composite(SIGN_T, (x * T, (y - 1) * T)); col[y][x] = '#'

# ---------------- pessoas (rosto do diálogo = chave; olhar: 0 frente, 1 costas, 2 esquerda, 3 direita) e vilões
NPCS = {'gentleman': (4, 18, 0), 'scientistf': (9, 18, 0), 'pokemaniac': (18, 18, 0), 'youngster': (20, 20, 2),
        'scientist': (10, 29, 0), 'psychicf': (19, 22, 2), 'beauty': (35, 18, 0), 'acetrainerf': (41, 18, 0),
        'blackbelt': (46, 18, 0), 'acetrainer': (21, 9, 3), 'policeman': (26, 9, 2), 'fisherman': (12, 23, 2),
        'hiker': (21, 33, 3), 'picnicker': (24, 28, 0), 'backpacker': (37, 35, 0), 'camper': (41, 33, 0)}
SPOTS = [(30, 18), (34, 26), (8, 19), (45, 26), (28, 26), (44, 33)]
START = (6, 16)

def free(x, y): return col[y][x] in '.g'
for k, (x, y, _) in NPCS.items():
    if not free(x, y): warn.append(f'pessoa {k} em lugar sólido {x},{y}')
for i, (x, y) in enumerate(SPOTS):
    if not free(x, y): warn.append(f'vilões {i} em lugar sólido {x},{y}')
for k, b in BLDS.items():
    dx, dy = b['door']
    if not free(dx, dy + 1): warn.append(f'porta de {k} bloqueada ({dx},{dy + 1})')
# tudo alcançável a partir do início?
seen, st = {START}, [START]
npc_at = {(x, y) for (x, y, _) in NPCS.values()}
while st:
    x, y = st.pop()
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        nx, ny = x + dx, y + dy
        if 0 <= nx < W and 0 <= ny < H and (nx, ny) not in seen and col[ny][nx] in '.gJ' and (nx, ny) not in npc_at:
            seen.add((nx, ny)); st.append((nx, ny))
def reach(x, y): return any((x + dx, y + dy) in seen for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
for k, b in BLDS.items():
    if (b['door'][0], b['door'][1] + 1) not in seen: warn.append(f'porta de {k} inalcançável')
for k, (x, y, _) in NPCS.items():
    if not reach(x, y): warn.append(f'pessoa {k} inalcançável')
for k, (x, y) in SIGNS.items():
    if not reach(x, y): warn.append(f'placa {k} inalcançável')
if (38, 41) not in seen: warn.append('portão do Jardim inalcançável')
lake = any(reach(x, y) for y in range(H) for x in range(W) if col[y][x] == '~')
if not lake: warn.append('lago inalcançável')

chao.save(OUT / 'vila-chao.png'); cima.save(OUT / 'vila-cima.png')
data = {'w': W, 'h': H, 'grid': [''.join(r) for r in col], 'blds': BLDS, 'npcs': NPCS, 'signs': SIGNS, 'spots': SPOTS, 'start': START}
(ROOT / 'public/js/vila-dados.js').write_text(
    '// GERADO por scripts/vila-cima.py (v48): grade do mapa visto de cima (# sólido, . livre, g grama alta, ~ água, J saída para o Jardim)\n'
    '// e posições em tiles de 16 px. Não edite à mão: mude o script e rode de novo.\n'
    'const VILA = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
print('ok', W, H, 'alcançáveis:', len(seen))
print('\n'.join(warn) or 'sem avisos')
