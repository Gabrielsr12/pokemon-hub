#!/usr/bin/env python3
"""v98: desenha as incubadoras (pixel art 48x48) em public/assets/gadgets/: base e vidro separados, para o ovo ficar no meio.
Uso: python3 scripts/incubadora-arte.py"""
from pathlib import Path
from PIL import Image, ImageDraw
OUT = Path(__file__).resolve().parent.parent / 'public/assets/gadgets'
K = '#1a1a1a'

def incubadora(nome, cor, luz, sombra, detalhe):
    # fundo: interior escuro do vidro + base com visor
    im = Image.new('RGBA', (48, 48), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((8, 3, 39, 37), 13, K); d.rounded_rectangle((9, 4, 38, 37), 12, '#24407a'); d.rounded_rectangle((11, 6, 36, 37), 10, '#2f5596')
    d.ellipse((13, 31, 34, 38), '#1c3264')
    d.rounded_rectangle((4, 34, 43, 46), 4, K); d.rounded_rectangle((5, 35, 42, 45), 3, cor)
    d.rectangle((7, 35, 40, 36), luz); d.rectangle((6, 43, 41, 44), sombra)
    d.rectangle((17, 38, 30, 42), K); d.rectangle((18, 39, 29, 41), '#0d2a1c'); d.line((19, 40, 21, 40, 22, 39, 24, 41, 25, 40, 28, 40), '#7dff9a')
    for x in (9, 12): d.rectangle((x, 39, x + 1, 41), detalhe)
    for x in (35, 38): d.rectangle((x, 39, x + 1, 41), detalhe)
    im.save(OUT / f'{nome}.png')

def vidro():
    im = Image.new('RGBA', (48, 48), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((8, 3, 39, 40), 13, (190, 230, 255, 46), K); d.rectangle((0, 34, 47, 47), (0, 0, 0, 0))
    d.line((13, 12, 13, 25), (255, 255, 255, 200), 2); d.line((16, 8, 14, 10), (255, 255, 255, 200), 2); d.point((13, 28), (255, 255, 255, 200))
    d.line((35, 20, 35, 29), (255, 255, 255, 90))
    d.rectangle((19, 0, 28, 4), K); d.rectangle((20, 1, 27, 3), '#c9d2de'); d.rectangle((20, 1, 27, 1), '#ffffff')
    im.save(OUT / 'incubadora-vidro.png')

incubadora('incubadora', '#3d8fe0', '#a9d4ff', '#2563a8', '#ffd34d')       # comprada, 3 usos
incubadora('incubadora-ninho', '#ef8a22', '#ffc27a', '#b85f14', '#fff3b0')  # a do ninho, sem fim
vidro()
