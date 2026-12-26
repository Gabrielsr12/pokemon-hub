#!/usr/bin/env python3
"""v106: mede as linhas vazias embaixo do 1º quadro dos sprites do Pokémon Showdown (gen5ani e gen5, frente e costas).
O site deles não manda CORS, então o jogo não consegue medir a imagem no navegador e o Pokémon ficava no ar.
Gera public/data/sprites-base.json: {"gen5ani": {nome: linhas}, "gen5ani-back": {...}, "gen5": {...}, "gen5-back": {...}}.
Só entram os sprites que o jogo busca lá (nº 650 em diante e formas) e que têm linha vazia embaixo.
Rodar de novo quando entrar Pokémon ou forma nova: python3 scripts/sprites-base.py (precisa de Pillow)."""
import io, json, re, sys, time, unicodedata, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image
ROOT = Path(__file__).resolve().parent.parent; OUT = ROOT / 'public/data/sprites-base.json'
SD = 'https://play.pokemonshowdown.com/sprites/'
js = (ROOT / 'public/js/pokeanim.js').read_text(encoding='utf8')
FIX = dict(re.findall(r"'([\w-]+)': '([\w-]+)'", js[js.index('const SD_FIX'):js.index('function profile')]))
to_id = lambda s: re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFD', s.lower()))
rows = json.loads((ROOT / 'public/data/index.json').read_text(encoding='utf8'))
rows = rows if isinstance(rows, list) else rows.get('index') or list(rows.values())[0]
by = {r[0]: r for r in rows}

def name(r):   # igual a sdName() em js/pokeanim.js
    i, sid = r[0], r[2]; b = by.get(sid, r); base = {29: 'nidoranf', 32: 'nidoranm'}.get(sid) or to_id(b[1])
    if i == sid or i <= 1025: return base
    a, c = r[7].split('-'), b[7].split('-'); k = 0
    while k < min(len(a), len(c)) and a[k] == c[k]: k += 1
    f = ''.join(a[k:])
    if not f: return base
    if f == 'female': f = 'f'
    f = re.sub(r'mask$', '', f); f = re.sub(r'^(\w+)cap$', r'\1' if sid == 25 else r'\1cap', f)
    n = base + '-' + f; return FIX.get(n, n)

def get(url):
    for t in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=20).read()
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
        except Exception: pass
        time.sleep(1 + t)
    raise SystemExit('falhou: ' + url)

def one(job):
    n, side = job
    for d, ext in (('gen5ani', 'gif'), ('gen5', 'png')):
        raw = get(f'{SD}{d}{side}/{n}.{ext}')
        if raw is None: continue
        im = Image.open(io.BytesIO(raw)).convert('RGBA'); box = im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
        return d + side, n, im.height - box[3] if box else 0
    return None, n + side, 0

jobs = [(n, s) for n in sorted({name(r) for r in rows if r[0] > 649}) for s in ('', '-back')]
out, none = {}, []
with ThreadPoolExecutor(6) as ex:
    for d, n, v in ex.map(one, jobs):
        if d is None: none.append(n)
        elif v: out.setdefault(d, {})[n] = v
OUT.write_text(json.dumps(out, separators=(',', ':'), sort_keys=True), encoding='utf8')
print(len(jobs), 'sprites,', {k: len(v) for k, v in out.items()}, 'sem imagem:', len(none), none[:12], OUT.stat().st_size, 'bytes')
