# v85: desenha o mapa das insígnias: uma região para cada ginásio, em pixel art feita aqui mesmo (mais as árvores, a pedra, a
# casa e o prédio da Liga do pacote Tuxemon, CC BY-SA 4.0, que o site já usa). Rodar na raiz do repositório (Pillow e numpy).
# Saída, em duas versões (l = deitado, para telas largas; a = em pé, para o celular):
#   public/assets/ginasios/mapa-l.png e mapa-a.png    o mapa
#   public/assets/ginasios/zona-l.png e zona-a.png    a que região pertence cada ponto (o jogo escurece as que ainda estão bloqueadas)
#   public/js/ginasios-mapa.js                        tamanho, posição dos ginásios e a estrada
import json, math, os
import numpy as np
from PIL import Image, ImageDraw
OUT = 'public/assets/ginasios/'; TUX = 'public/assets/tuxemon/'
os.makedirs(OUT, exist_ok=True)
INK = (28, 26, 40)
# 0 vila, 1 a 8 ginásios, 9 Liga: três tons do chão (escuro, médio, claro) e o tom dos detalhes
GROUND = [((74,150,82),(92,172,92),(116,192,104),(60,128,72)), ((138,122,98),(160,143,114),(182,166,136),(108,94,78)),
          ((206,182,122),(226,204,146),(240,222,170),(180,152,96)), ((122,134,112),(144,156,124),(166,176,140),(96,106,92)),
          ((52,136,66),(66,158,72),(94,182,84),(40,112,58)), ((74,66,96),(92,82,114),(112,100,132),(58,50,78)),
          ((150,112,158),(172,132,178),(194,156,198),(124,88,136)), ((78,54,54),(98,66,62),(120,80,70),(56,38,42)),
          ((208,160,90),(226,180,108),(240,200,132),(180,132,70)), ((176,186,206),(200,210,226),(224,232,242),(148,158,184))]
ROOF = [None,(184,160,56),(79,139,232),(245,197,24),(92,188,71),(163,70,181),(240,88,138),(240,123,42),(201,154,82)]
MAPS = {
  # posição da porta de cada parada; a estrada passa por elas nesta ordem
  'l': dict(W=640, H=270, P=[(58,104),(186,92),(318,112),(450,90),(576,112),(566,226),(440,208),(312,230),(184,210),(62,230)],
            mid={4:[(612,150),(606,190)]}, seed=7),
  'a': dict(W=184, H=468, P=[(46,66),(138,76),(136,162),(48,152),(46,238),(138,248),(136,334),(48,324),(48,412),(138,424)],
            mid={1:[(165,104),(162,136)],3:[(19,180),(21,214)],5:[(165,276),(162,308)],7:[(20,352),(22,388)]}, seed=11)}

def noise(rng, W, H, cell):
    g = rng.random((H // cell + 3, W // cell + 3)); y, x = np.mgrid[0:H, 0:W] / cell
    i, j = y.astype(int), x.astype(int); v, u = y - i, x - j; u, v = u*u*(3-2*u), v*v*(3-2*v)
    return (g[i,j]*(1-u)+g[i,j+1]*u)*(1-v) + (g[i+1,j]*(1-u)+g[i+1,j+1]*u)*v
def curve(P):
    """Catmull-Rom pelos pontos: devolve os pontos da estrada, um por pixel mais ou menos"""
    out = []
    for i in range(len(P)-1):
        a, b, c, d = P[max(0,i-1)], P[i], P[i+1], P[min(len(P)-1,i+2)]
        n = int(math.dist(b, c)) + 1
        for k in range(n):
            t = k / n; out.append(tuple(.5*((2*b[q])+(-a[q]+c[q])*t+(2*a[q]-5*b[q]+4*c[q]-d[q])*t*t+(-a[q]+3*b[q]-3*c[q]+d[q])*t**3) for q in (0,1)))
    return out + [P[-1]]
shade = lambda c, k: tuple(max(0, min(255, int(v*k))) for v in c)

# ---------------- peças desenhadas à mão (devolvem uma imagem; o pé fica embaixo, no meio)
def canvas(w, h): im = Image.new('RGBA', (w, h)); return im, ImageDraw.Draw(im)
def gym(c):
    im, d = canvas(40, 34)
    d.rectangle((3,14,36,33), fill=INK); d.rectangle((4,15,35,32), fill=(236,232,220)); d.rectangle((4,28,35,32), fill=(196,192,186))
    d.polygon([(0,15),(4,3),(35,3),(39,15)], fill=INK); d.polygon([(2,14),(5,4),(34,4),(37,14)], fill=c)
    d.line((6,5,33,5), fill=shade(c,1.28)); d.line((5,8,34,8), fill=shade(c,.86)); d.line((4,11,35,11), fill=shade(c,.86)); d.rectangle((2,13,37,14), fill=shade(c,.68))
    for x in (7,27): d.rectangle((x,18,x+6,24), fill=INK); d.rectangle((x+1,19,x+5,23), fill=(110,184,232)); d.line((x+1,21,x+3,19), fill=(214,240,252))
    d.rectangle((15,19,24,33), fill=INK); d.rectangle((16,20,23,33), fill=shade(c,.55)); d.line((19,20,19,33), fill=INK); d.point([(18,27),(21,27)], fill=(255,226,120))
    d.ellipse((14,4,25,15), fill=INK); d.pieslice((15,5,24,14), 180, 360, fill=(232,64,56)); d.pieslice((15,5,24,14), 0, 180, fill=(246,246,246)); d.line((15,9,24,9), fill=INK); d.rectangle((18,8,21,11), fill=INK); d.rectangle((19,9,20,10), fill=(255,255,255))
    return im
def mountain(w, h, c, snow=False, lava=False):
    im = Image.new('RGBA', (w, h)); px = im.load(); r = np.random.default_rng(w*31+h)
    jag = np.cumsum(r.integers(-1, 2, h)); jag = np.clip(jag - jag.mean(), -3, 3); cx = w/2
    for y in range(h):
        t = y / (h-1); half = (.1 if lava else .02)*w + t*w*(.4 if lava else .47); l, rr = int(cx-half+jag[y]*.6), int(cx+half+jag[y]*.4); ridge = cx + jag[y]*1.6
        for x in range(max(0,l), min(w,rr+1)):
            k = 1.18 if x < ridge - half*.35 else 1.0 if x < ridge else .74 if x < ridge+half*.5 else .6
            if (x*3 + y*5) % 11 == 0: k *= .9
            q = shade(c, k)
            if snow and t < .32 + .05*((x//2)%3): q = (244,248,255) if x < ridge else (190,204,228)
            px[x,y] = (*q, 255)
        for x in (max(0,l), min(w-1,rr)): px[x,y] = (*INK, 255)
    if lava:
        d = ImageDraw.Draw(im); a = int(cx-w*.1); b = int(cx+w*.1)
        d.rectangle((a,0,b,2), fill=(255,196,64)); d.rectangle((a,2,b,3), fill=(244,96,32))
        for x0, n in ((a+1,int(h*.72)),(int(cx),int(h*.45)),(b-2,int(h*.6))):
            x = x0
            for y in range(3, n):
                if y % 5 == 0: x += int(r.integers(-1,2))
                d.line((x,y,x+1,y), fill=(255,150,48) if y % 7 < 3 else (236,80,30))
    return im
def cactus():
    im, d = canvas(11, 15); g, l = (70,140,74), (118,184,96)
    for b in ((4,0,7,14),(0,4,3,8),(8,2,10,7)): d.rectangle(b, fill=INK)
    d.rectangle((5,1,6,13), fill=g); d.line((5,1,5,13), fill=l); d.line((1,5,1,7), fill=l); d.line((1,7,4,7), fill=g); d.line((9,3,9,6), fill=g); d.line((7,6,9,6), fill=g); return im
def pyramid(w):
    h = w*2//3; im, d = canvas(w, h); m = int(w*.42)
    d.polygon([(m,0),(0,h-1),(w-1,h-1)], fill=INK); d.polygon([(m,2),(2,h-2),(m+3,h-2)], fill=(246,212,140)); d.polygon([(m,2),(m+3,h-2),(w-3,h-2)], fill=(188,138,72))
    for y in range(5, h-2, 4): d.line((m-int(m*y/h)+2,y,m,y), fill=(220,178,104))
    return im
def palm():
    im, d = canvas(21, 25)
    d.line((10,8,12,24), fill=INK, width=4); d.line((10,8,12,23), fill=(168,116,66), width=2)
    for x1, y1 in ((0,8),(3,1),(17,1),(20,8),(5,13),(16,13)): d.line((10,7,x1,y1), fill=INK, width=4)
    for x1, y1 in ((1,8),(4,2),(16,2),(19,8),(6,12),(15,12)): d.line((10,7,x1,y1), fill=(64,164,84), width=2)
    d.rectangle((9,7,10,8), fill=(140,84,44)); return im
def boat():
    im, d = canvas(24, 24); d.line((11,1,11,18), fill=INK, width=2); d.polygon([(13,2),(22,15),(13,15)], fill=INK); d.polygon([(14,5),(20,14),(14,14)], fill=(250,250,250)); d.polygon([(9,5),(9,15),(2,15)], fill=INK); d.polygon([(8,8),(8,14),(4,14)], fill=(238,84,72))
    d.polygon([(0,16),(23,16),(19,22),(4,22)], fill=INK); d.polygon([(2,17),(21,17),(18,21),(5,21)], fill=(176,112,62)); d.line((2,17,21,17), fill=(222,164,104)); return im
def pylon():
    im, d = canvas(21, 34); g = (206,212,224)
    for q, wd in ((INK,3),(g,1)):
        for l in ((10,1,4,33),(10,1,16,33),(2,8,18,8),(4,15,16,15),(8,8,15,22),(12,8,5,22),(5,22,17,33),(15,22,4,33)): d.line(l, fill=q, width=wd)
    for x in (2,18): d.rectangle((x-1,9,x+1,12), fill=INK); d.point((x,10), fill=(255,226,80))
    return im
def cooler():
    im, d = canvas(24, 27); d.polygon([(3,3),(20,3),(18,12),(23,26),(0,26),(5,12)], fill=INK); d.polygon([(5,4),(18,4),(16,12),(21,25),(2,25),(7,12)], fill=(204,208,216)); d.polygon([(14,4),(18,4),(16,12),(21,25),(15,25),(13,12)], fill=(150,156,172))
    d.ellipse((3,0,20,6), fill=INK); d.ellipse((5,1,18,5), fill=(88,92,108)); d.rectangle((7,15,15,17), fill=(245,197,24)); return im
def tower():
    im, d = canvas(24, 56)
    d.rectangle((5,14,18,55), fill=INK); d.rectangle((6,15,17,55), fill=(214,186,226)); d.rectangle((13,15,17,55), fill=(164,130,184))
    for y in (22,34,46): d.rectangle((3,y,20,y+3), fill=INK); d.rectangle((4,y+1,19,y+2), fill=(240,88,138))
    for y in (27,39): d.rectangle((9,y,13,y+5), fill=INK); d.rectangle((10,y+1,12,y+4), fill=(255,232,140))
    d.polygon([(11,0),(12,0),(21,15),(2,15)], fill=INK); d.polygon([(11,3),(5,14),(11,14)], fill=(244,126,170)); d.polygon([(12,3),(18,14),(12,14)], fill=(190,62,116)); return im
def crystal(c):
    im, d = canvas(9, 13); d.polygon([(4,0),(8,5),(6,12),(2,12),(0,5)], fill=INK); d.polygon([(4,2),(4,11),(2,11),(1,5)], fill=shade(c,1.25)); d.polygon([(5,2),(7,5),(5,11)], fill=shade(c,.8)); return im
def mushroom(c):
    im, d = canvas(11, 11); d.rectangle((3,5,7,10), fill=INK); d.rectangle((4,6,6,9), fill=(236,224,208)); d.pieslice((0,0,10,11), 180, 360, fill=INK); d.pieslice((1,1,9,10), 180, 360, fill=c); d.point([(3,3),(6,2),(7,4)], fill=(255,240,250)); return im
def deadtree():
    im, d = canvas(17, 21)
    for q, w in ((INK,3),((120,96,112),1)):
        for l in ((8,20,8,6),(8,13,3,6),(8,10,14,4),(3,6,1,2),(3,6,5,2),(14,4,15,1),(8,6,7,1)): d.line(l, fill=q, width=w)
    return im
def flowers(c):
    im, d = canvas(11, 7)
    for x, y in ((1,3),(5,1),(9,4)): d.line((x,y,x,y+2), fill=(36,104,52)); d.rectangle((x-1,y-1,x+1,y+1), fill=c); d.point((x,y), fill=(255,236,120))
    return im
def rock(c):
    im = Image.open(TUX+'pedra.png').convert('RGBA'); a = np.asarray(im).astype(float); y = (a[...,:3] @ [.3,.59,.11]) / 130
    for q in range(3): a[...,q] = np.clip(c[q]*y, 0, 255)
    return Image.fromarray(a.astype(np.uint8))
tux = lambda n: Image.open(TUX+n+'.png').convert('RGBA')

def build(key, m):
    W, H, P, rng = m['W'], m['H'], m['P'], np.random.default_rng(m['seed'])
    wide = key == 'l'
    pts = []
    for i, p in enumerate(P): pts += [p] + m['mid'].get(i, [])
    road = curve(pts); R = np.array(road)
    yy, xx = np.mgrid[0:H, 0:W]
    # regiões: a parada mais perto, com a fronteira tremida
    wx, wy = xx + (noise(rng,W,H,22)-.5)*34 + (noise(rng,W,H,7)-.5)*9, yy + (noise(rng,W,H,22)-.5)*34 + (noise(rng,W,H,7)-.5)*9
    C = np.array([(x, y-14) for x, y in P]); D = np.stack([np.hypot(wx-x, (wy-y)*1.05) for x, y in C]); zone = D.argmin(0)
    # mar em volta
    edge = np.minimum.reduce([xx, yy, W-1-xx, H-1-yy]) + (noise(rng,W,H,30)-.5)*(20 if wide else 11) + (noise(rng,W,H,8)-.5)*6
    droad = np.full((H,W), 1e9)
    for x, y in road[::3]: droad = np.minimum(droad, np.hypot(xx-x, yy-y))
    sea = (edge < (8 if wide else 5)) & (droad > 13)
    # baía de Porto Maré
    bx, by, br = (330, 14, 66) if wide else (184, 190, 32)
    bay = (np.hypot((xx-bx)*(.72 if wide else 1), yy-by) + (noise(rng,W,H,12)-.5)*16 < br*(.72 if wide else 1)) & (droad > 13)
    if not wide: bay &= (np.hypot(xx-P[2][0], yy-P[2][1]+14) > 34)
    else: bay &= (np.hypot(xx-P[2][0], (yy-P[2][1]+14)) > 32)
    sea |= bay
    n1, n2 = noise(rng,W,H,14), noise(rng,W,H,4)
    v = n1*.6 + n2*.4; img = np.zeros((H,W,3), np.uint8)
    for z, (a, b, c, _) in enumerate(GROUND):
        for lo, hi, col in ((0,.4,a),(.4,.62,b),(.62,2,c)): img[(zone==z)&(v>=lo)&(v<hi)] = col
    # textura: risquinhos de cada chão
    for y in range(3, H-3, 5):
        for x in range(3+(y//5%2)*4, W-3, 9):
            jx, jy = x+int(rng.integers(-2,3)), y+int(rng.integers(-1,2)); z = zone[jy,jx]; c = GROUND[z][3]; li = GROUND[z][2]
            if rng.random() < .45: continue
            if z in (0,4): img[jy,jx-1]=c; img[jy,jx+1]=c; img[jy+1,jx]=c; img[jy-1,jx+1]=li
            elif z == 8: img[jy,jx-2:jx+3]=c; img[jy-1,jx-1:jx+2]=li
            elif z in (1,3): img[jy,jx:jx+2]=c; img[jy-1,jx]=li
            else: img[jy,jx:jx+2]=c
    # fronteira entre regiões: um degrau escuro
    for dy, dx in ((1,0),(0,1)):
        q = zone != np.roll(zone, (-dy,-dx), (0,1)); q[-1]=False; q[:,-1]=False
        for y, x in zip(*np.where(q)): img[y,x] = shade(img[y,x], .72)
    # água: praia clara, espuma e fundo
    from_sea = lambda n: np.logical_or.reduce([np.roll(sea,(a,b),(0,1)) for a in range(-n,n+1) for b in range(-n,n+1) if a*a+b*b<=n*n+1])
    beach = from_sea(3) & ~sea; img[beach] = (238,216,158); img[from_sea(1) & ~sea] = (206,176,112)
    land = ~sea; near = lambda n: np.logical_or.reduce([np.roll(land,(a,b),(0,1)) for a in range(-n,n+1) for b in range(-n,n+1) if a*a+b*b<=n*n+1])
    img[sea] = (52,118,196); img[sea & near(9)] = (70,146,216); img[sea & near(4)] = (112,190,236); img[sea & near(1)] = (232,248,255)
    for y in range(4, H-4, 7):
        for x in range(4+(y%3)*4, W-8, 17):
            if rng.random() < .6 and sea[y,x:x+6].all() and not near(3)[y,x]: img[y,x:x+2]=(150,206,240); img[y-1,x+2:x+4]=(150,206,240); img[y,x+4:x+6]=(150,206,240)
    im = Image.fromarray(img).convert('RGBA'); d = ImageDraw.Draw(im); zi = Image.fromarray(np.where(sea & ~bay, 10, zone).astype(np.uint8)); 
    # poças do pântano e fendas de lava
    def pool(z, n, c1, c2, c3):
        k = 0
        for _ in range(400):
            if k >= n: break
            x, y = int(rng.integers(12,W-12)), int(rng.integers(10,H-8)); w, h = int(rng.integers(7,13)), int(rng.integers(3,6))
            if zone[y,x]!=z or sea[max(0,y-6):y+7,max(0,x-12):x+13].any() or droad[y,x]<h+11 or not ok(x,y+h,2*w,2*h): continue
            k += 1; used.append((x,y+h,2*w,2*h)); d.ellipse((x-w-1,y-h-1,x+w+1,y+h+1), fill=c3); d.ellipse((x-w,y-h,x+w,y+h), fill=c1); d.ellipse((x-w+2,y-h+1,x+w-5,y+h-2), fill=c2)
    used = [(x, y+3, 58, 62) for x, y in P]   # espaço do prédio, da insígnia e da placa
    def ok(x, y, w, h):
        if any(abs(x-a) < (w+c)/2-1 and y-h < b+13 and y > b-e for a, b, c, e in used[:10]): return False
        return not any(abs(x-a) < (w+c)/2-2 and y-h*.6 < b and y > b-e*.6 for a, b, c, e in used[10:])
    for _, x, y, z in FIX[key]: used.append((x, y, 50 if z == 7 else 30, 40))
    pool(5, 9 if wide else 5, (96,58,140), (146,92,190), (50,40,68)); pool(7, 6 if wide else 3, (236,84,30), (255,176,64), (48,30,36))
    # estrada
    dr = np.full((H,W), 1e9)
    for x, y in road: dr = np.minimum(dr, np.hypot(xx-x, (yy-y)*1.15))
    a = np.asarray(im).copy()
    for r, c in ((5.6,INK),(4.6,(176,140,84)),(3.6,(232,206,146))): a[dr <= r, :3] = c
    im = Image.fromarray(a); d = ImageDraw.Draw(im)
    for k in range(6, len(road), 9): x, y = road[k]; d.point([(x+rng.integers(-2,3), y+rng.integers(-1,2))], fill=(200,168,106))
    # peças
    props = []
    def put(s, x, y, z): props.append((y, x, s, z)); used.append((x, y, s.width, s.height))
    def fixed(s, x, y, z): put(s, x, y, z)
    def scatter(z, items, n):
        k = 0
        for _ in range(n*120):
            if k >= n: break
            s = items[int(rng.integers(len(items)))]; x, y = int(rng.integers(8,W-8)), int(rng.integers(12,H-6)); w, h = s.width, s.height
            if y-h < 1 or x-w//2 < 1 or x+w//2 > W-2 or zone[y-1,x] != z or sea[max(0,y-3):y+1, max(0,x-w//2):x+w//2+1].any(): continue
            seg = droad[max(0,y-h):y+1, x-w//2:x+w//2+1]
            if seg.min() < 7 or not ok(x,y,w,h): continue
            put(s, x, y, z); k += 1
    oak, pine, cherry, autumn = tux('arvore-carvalho'), tux('arvore-pinheiro'), tux('arvore-cerejeira'), tux('arvore-outono')
    big = FIX[key]
    for name, x, y, z in big:
        s = {'m1':lambda:mountain(46,38,(150,134,112)),'m2':lambda:mountain(34,27,(160,142,116)),'vol':lambda:mountain(60,46,(112,72,66),lava=True),'vol2':lambda:mountain(44,34,(112,72,66),lava=True),'sn':lambda:mountain(42,38,(130,142,172),snow=True),'sn2':lambda:mountain(30,26,(130,142,172),snow=True),
             'pyr':lambda:pyramid(40),'pyr2':lambda:pyramid(26),'tower':tower,'cool':cooler,'pylon':pylon,'boat':boat,'casa':lambda:tux('predio-casa')}[name]()
        fixed(s, x, y, z)
    q = 1 if wide else .6; N = lambda n: max(1, round(n*q))
    scatter(0, [oak, pine], N(6)); scatter(0, [flowers((240,96,96)), flowers((250,250,250))], N(6))
    scatter(1, [rock((168,150,124)), rock((140,126,110))], N(9)); scatter(2, [palm()], N(6)); scatter(3, [pylon()], N(3)); scatter(3, [rock((170,172,160))], N(4))
    scatter(4, [cherry, oak], N(8)); scatter(4, [flowers((244,120,170)), flowers((255,214,80)), flowers((250,250,250))], N(12))
    scatter(5, [deadtree(), mushroom((206,96,206)), mushroom((120,196,120))], N(12)); scatter(6, [crystal((150,196,250)), crystal((246,140,190))], N(12)); scatter(6, [cherry], N(3))
    scatter(7, [rock((120,88,84)), deadtree()], N(8)); scatter(8, [cactus()], N(9)); scatter(8, [rock((206,160,104))], N(3)); scatter(9, [pine], N(5)); scatter(9, [rock((170,180,200))], N(3))
    for i, (x, y) in enumerate(P):
        if 1 <= i <= 8: props.append((y-3, x, gym(ROOF[i]), i))
        elif i == 0: s = tux('predio-casa').resize((38,45), Image.NEAREST); props.append((y-3, x, s, 0))
        else: props.append((y-3, x, liga(), 9))
    for y, x, s, z in sorted(props, key=lambda p: p[0]):
        X, Y = x - s.width//2, y - s.height
        if s.width < 60: ImageDraw.Draw(im, 'RGBA').ellipse((X+2,y-3,X+s.width-2,y+2), fill=shade(im.getpixel((min(W-1,max(0,x)),min(H-1,y)))[:3],.7)+(255,))
        im.paste(s, (X, Y), s); zi.paste(z, (X, Y), s.split()[3].point(lambda a: 255 if a > 40 else 0))
    im.convert('RGB').quantize(200, dither=Image.NONE).save(OUT+f'mapa-{key}.png', optimize=True); zi.convert('L').save(OUT+f'zona-{key}.png', optimize=True)
    # a estrada do jogo é a mesma do desenho: 1 ponto a cada 6, com o índice de cada parada
    S = road[::6] + [road[-1]]; stop = [min(range(len(S)), key=lambda k: math.dist(S[k], p)) for p in P]
    return dict(w=W, h=H, p=P, r=[[round(a,1), round(b,1)] for a, b in S], s=stop)
def liga():
    im, d = canvas(58, 44); g, dk, li = (214,170,60), (120,92,40), (255,232,150)
    d.rectangle((5,16,52,43), fill=INK); d.rectangle((6,17,51,42), fill=(238,236,246)); d.rectangle((6,37,51,42), fill=(188,190,212))
    for x in (9,16,38,45): d.rectangle((x,20,x+4,42), fill=(204,206,224)); d.line((x,20,x,42), fill=(255,255,255)); d.line((x+4,20,x+4,42), fill=(150,154,184))
    d.polygon([(1,17),(28,1),(29,1),(56,17)], fill=INK); d.polygon([(5,16),(28,3),(29,3),(52,16)], fill=g); d.line((8,14,28,3), fill=li); d.rectangle((3,16,54,18), fill=INK); d.line((4,17,53,17), fill=li)
    d.rectangle((23,24,34,43), fill=INK); d.rectangle((24,25,33,43), fill=(150,40,48)); d.line((28,25,28,43), fill=INK); d.point([(27,34),(30,34)], fill=li)
    d.ellipse((23,6,34,16), fill=INK); d.pieslice((24,7,33,15), 180, 360, fill=(232,64,56)); d.pieslice((24,7,33,15), 0, 180, fill=(250,250,250)); d.line((24,11,33,11), fill=INK); d.rectangle((27,10,30,12), fill=(255,255,255))
    for x in (4,53): d.line((x,2,x,16), fill=INK); d.rectangle((x+(1 if x<9 else -4),3,x+(4 if x<9 else -1),6), fill=(232,64,56))
    return im
# peças grandes, colocadas à mão: nome, x, y do pé, região
FIX = {
  'l': [('m1',144,58,1),('m2',226,52,1),('m2',118,72,1),('boat',330,40,2),('cool',408,56,3),('cool',488,52,3),('pylon',502,96,3),('tower',482,176,6),('vol',352,186,7),('vol2',266,190,7),('pyr',136,176,8),('pyr2',226,186,8),('sn',26,196,9),('sn2',100,190,9)],
  'a': [('m2',98,32,1),('m2',166,32,1),('boat',168,194,2),('cool',18,122,3),('pylon',84,136,3),('tower',100,316,6),('vol2',88,294,7),('pyr2',88,388,8),('sn2',98,412,9),('sn2',170,384,9)]}
data = {k: build(k, m) for k, m in MAPS.items()}
open('public/js/ginasios-mapa.js','w').write('// gerado por scripts/ginasios-mapa.py (v85): tamanho do mapa, paradas (p), estrada (r) e o ponto da estrada de cada parada (s). l = deitado, a = em pé\nconst GYM_MAP = ' + json.dumps(data, separators=(',',':')) + ';\n')
