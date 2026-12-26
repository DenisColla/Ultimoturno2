"""Gli oggetti di scena, uno per funzione. Vedi kit.py per la scatola degli attrezzi."""
import math
import os

import numpy as np

import kit as K
from kit import CLOTH, PAINT, STEEL, STONE, WOOD, Kit, sub

PI = math.pi
OLD = [(4, 73), (79, 133), (140, 206), (213, 278), (284, 346), (352, 420), (426, 487), (493, 555), (562, 628), (636, 711),
       (719, 793), (799, 868), (877, 952), (959, 1023)]
NEW = [(2, 61), (65, 124), (129, 192), (197, 262), (267, 322), (326, 395), (399, 465), (469, 528), (532, 598), (603, 671),
       (675, 741), (745, 808), (811, 878), (883, 952), (957, 1022)]


def rx(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def ry(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def rz(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


# ---- Moduli impilabili: si rompe quello colpito, poi cede il resto ------------------------------
def shelf(kind, seed):
    """Campata di scaffale 1,00 x 0,50 x 0,36 con quello che c'è sopra."""
    k = Kit(seed)
    R = k.rng
    w, h, d = 1., .5, .36
    metal = kind in ('bind', 'cart')
    wood, mat = ('paint', (.3, .5)) if metal else ('walnut', WOOD)
    tint, sh = (0, .55) if metal else (0, .95)
    q = dict(mat=mat, shade=sh, tint=tint)
    for s in (-1, 1):
        if metal:
            for z in (-d / 2 + .02, d / 2 - .02):
                k.box(s * (w / 2 - .02), 0, z, .035, h, .035, wood, bevel=0, skip='y+ y-', **q)
        else:
            k.box(s * (w / 2 - .014), 0, 0, .028, h, d, wood, bevel=0, skip='y+ y-', **q)
    k.box(0, 0, 0, w - .05, .028, d, wood, bevel=.004, skip='x+ x-', **q)
    if not metal:
        k.box(0, .028, -d / 2 + .008, w - .056, h - .028, .012, wood, bevel=0, skip='x+ x- y+ y-', **q)
        k.box(0, .024, d / 2 - .004, w - .056, .012, .012, wood, bevel=.003, skip='x+ x- y-', **q)
    x, y0 = -w / 2 + .04, .029
    if kind in ('old', 'new'):
        spines, band = (OLD, 0) if kind == 'old' else (NEW, 1)
        i = int(R.integers(len(spines)))
        while x < w / 2 - .1:
            a, b = spines[i % len(spines)]
            i += 1 + int(R.random() < .2)
            t = (1024 + a, band * 256 + 2, b - a, 252)
            bh = .29 + R.random() * .12
            bw = (b - a) / 256 * bh * (.5 + .3 * R.random())
            bd = .2 + R.random() * .06
            if x + bw > w / 2 - .035:
                break
            z = d / 2 - .035 - bd / 2 - R.random() * .035
            if R.random() < .045 and x < w / 2 - .32:
                # Una piccola pila coricata.
                y = y0
                for n in range(3):
                    a, b = spines[(i + n) % len(spines)]
                    th = .04 + R.random() * .02
                    turned = (1024 + a, band * 256 + 2, b - a, 252)
                    lw = .24 + R.random() * .03
                    k.quad([(x, y, z + .13), (x + lw, y, z + .13), (x + lw, y + th, z + .13), (x, y + th, z + .13)],
                           sub(turned, .2, .05, .8, .3), mat=CLOTH)
                    k.box(x + lw / 2, y, z, lw, th - .002, .255, sub(turned, .1, .7, .9, .95), bevel=0, skip='y-', mat=CLOTH)
                    y += th
                x += .28
                continue
            lean = 0
            if R.random() < .1:
                lean, x = .16 + R.random() * .1, x + .055
            cover = sub(t, .12, .3, .88, .62)
            k.box(x + bw / 2, y0, z, bw - .002, bh, bd, cover, bevel=0, front=t, skip='y- z-', mat=CLOTH, grain=.6,
                  rot=rz(lean) if lean else None)
            if not lean:
                # Il taglio delle pagine, appena sotto le copertine.
                k.quad([(x + .005, y0 + bh + .0008, z + bd / 2 - .006), (x + bw - .007, y0 + bh + .0008, z + bd / 2 - .006),
                        (x + bw - .007, y0 + bh + .0008, z - bd / 2), (x + .005, y0 + bh + .0008, z - bd / 2)],
                       sub(K.SURF['card'], .05, .6, .3, .9), mat=CLOTH, shade=1.25)
            x += bw + (.05 if lean else 0)
    elif kind == 'bind':
        i = int(R.integers(12))
        while x < w / 2 - .1:
            i += 1
            if R.random() < .1:
                x += .08
                continue
            t = (1024 + (i % 12) * 85.33 + 2, 514, 81, 252)
            k.box(x + .04, y0, .015 + R.random() * .03, .077, .32, .27, sub(t, .02, .02, .1, .5), bevel=0, front=t, skip='y- z-',
                  mat=(0, .6), grain=1)
            x += .08
    else:
        n = 3
        for j in range(n):
            if R.random() < .12:
                continue
            i = int(R.integers(6))
            t = (1024 + i * 170.6 + 2, 770, 167, 252)
            bw, bh = .285, .34 + R.random() * .06
            cx = -w / 2 + .17 + j * .32
            k.box(cx, y0, .01, bw, bh, .31, 'card', bevel=.004, front=t, skip='y-', mat=CLOTH, rot=ry((R.random() - .5) * .16))
            k.box(cx, y0 + bh - .045, .01, bw + .012, .05, .322, 'card', bevel=.003, skip='y-', mat=CLOTH, shade=.92,
                  rot=ry((R.random() - .5) * .05))
    return k.done(rays=32, reach=.3, floor=False)


def server(rows, seed):
    """Modulo di armadio rack 1,00 x 0,74 x 0,72: telaio forato e apparati a profondità diverse."""
    k = Kit(seed)
    R = k.rng
    w, h, d = 1., .74, .72
    dark = dict(mat=(.7, .5), shade=.4)
    for s in (-1, 1):
        k.box(s * (w / 2 - .022), 0, d / 2 - .03, .044, h, .05, 'steel', bevel=0, skip='y+ y- z-', **dark)
        k.box(s * (w / 2 - .01), 0, -.03, .02, h, d - .06, 'iron', bevel=0, skip='y+ y- z+ z-', mat=(.5, .6), shade=.6)
    k.box(0, 0, -d / 2 + .02, w - .04, h, .02, 'iron', bevel=0, skip='x+ x- y+ y-', mat=(.5, .6), shade=.7)
    y = .004
    total = sum(ROWH[r] for r in rows)
    grow = (h - .012) / total
    for r in rows:
        t, rh = K.SRV[r], ROWH[r] * grow
        z = d / 2 - .035 - R.random() * .03
        k.box(0, y, z - .29, w - .09, rh - .006, .58, 'steel', bevel=0, front=t, skip='z- x+ x-', mat=(0, .42), shade=2.1, lit=.22)
        # Le maniglie del rack sporgono davvero.
        for s in (-1, 1):
            hx = s * (w / 2 - .066)
            k.box(hx, y + rh * .22, z + .008, .011, rh * .55, .026, 'steel', bevel=0, skip='z-', mat=STEEL, shade=.8)
        if r in (2, 5):
            col = [(150, 268), (235, 268), (560, 268)] if r == 2 else [(100, 652), (560, 652), (700, 652)]
            for n in range(4):
                x = -.38 + n * .2 + R.random() * .04
                a = col[0 if n < 2 else 2 if r == 2 else 1]
                sag = rh * (.75 + R.random() * .5)
                p = [(x, y + rh * .55, z), (x + .01, y + rh * .5, z + .03), (x + .03, y + rh * .5 - sag * .6, z + .045),
                     (x + .08, y + rh * .5 - sag, z + .045), (x + .15, y + rh * .5 - sag * 1.1, z + .035)]
                p = [(u, max(.01, v), q) for u, v, q in p]
                k.sweep(p, .0055, (a[0], a[1], 8, 8), seg=3, mat=(0, .6))
        y += rh
    return k.done(rays=32, reach=.25, floor=False)


ROWH = [.136, .068, .104, .146, .136, .128, .128, .134]


def lockers(seed):
    """Cassette di sicurezza 1,00 x 0,62 x 0,36: sedici sportelli in rilievo, qualcuno socchiuso."""
    k = Kit(seed)
    R = k.rng
    w, h, d = 1., .62, .36
    k.box(0, 0, -.012, w, h, d - .024, 'steel', bevel=.004, front=sub(K.VAULT, 0, 0, 1, 1), skip='z-', mat=STEEL, shade=.7)
    for i in range(4):
        for j in range(4):
            t = sub(K.VAULT, .035 + i * .24, .035 + j * .24, .245 + i * .24, .245 + j * .24)
            cw, ch = w / 4.12, h / 4.12
            x, y = -w / 2 + (i + .5) * w / 4, h - (j + 1) * h / 4 + .006
            openness = R.random() < .1
            rot = ry(-.5) if openness else None
            k.box(x, y, d / 2 - .012 + (.05 if openness else 0), cw, ch, .02, 'steel', bevel=.004, front=t, skip='z-', rot=rot, mat=STEEL)
    return k.done(rays=32, reach=.2, floor=False)


def switchgear(part, seed):
    """Quadro elettrico 0,80 x 0,76 x 0,80: interruttori veri, sportello, canaline."""
    k = Kit(seed)
    w, h, d = .8, .76, .8
    body = dict(mat=(.35, .5), shade=.62)
    k.box(0, 0, -.03, w, h, d - .06, 'paint', bevel=.01, skip='z-', **body)
    v0, v1 = (.0, .5) if part else (.5, 1.)
    k.box(-.13, .02, d / 2 - .06, .5, h - .04, .03, 'paint', bevel=.004, front=sub(K.SWITCH, .02, v0 + .02, .55, v1 - .02), skip='z-', **body)
    k.box(.265, .02, d / 2 - .045, .25, h - .04, .05, 'paint', bevel=.008, front=sub(K.SWITCH, .6, v0 + .02, .98, v1 - .02), skip='z-', mat=(.35, .5))
    for i in range(6):
        for r, y in enumerate((.17, .46)):
            k.box(-.33 + i * .062, y, d / 2 - .036, .045, .1, .035, 'rubber', bevel=.003, skip='z-', mat=(0, .5), shade=1.5)
            k.box(-.33 + i * .062, y + (.055 if (i * 7 + r) % 3 else .03), d / 2 - .012, .016, .03, .02, (1024 + 262, 640, 40, 80), bevel=.002, skip='z-', mat=(0, .5))
    k.tube((.16, .34, d / 2 - .01), (.16, .44, d / 2 - .01), .011, mat=STEEL, seg=6)
    for i in range(4):
        k.sweep([(-.36 + i * .02, h, d / 2 - .03), (-.37 + i * .02, h * .5, d / 2 - .015), (-.35 + i * .02, .02, d / 2 - .03)], .008,
                [(980, 180, 6, 6), (610, 1700, 6, 6), (150, 268, 8, 8), (560, 268, 8, 8)][i], seg=4, mat=(0, .6))
    return k.done(rays=32, reach=.25, floor=False)


# ---- Comandi: si azionano con le mani -----------------------------------------------------------
def console(seed):
    """Terminale industriale: monitor incassato, tastiera inclinata, quadro con strumenti."""
    k = Kit(seed)
    body = dict(mat=(.35, .5), shade=.72)
    k.box(0, 0, -.06, .98, .08, .5, 'iron', bevel=.012, mat=(.4, .7))
    k.box(0, .08, -.08, .9, .74, .42, 'paint', bevel=.014, **body)
    for s in (-1, 1):
        k.box(s * .2, .16, .135, .36, .56, .012, 'paint', bevel=.004, skip='z-', mat=(.35, .5), shade=.86)
        k.tube((s * .045, .4, .155), (s * .045, .5, .155), .008, mat=STEEL, seg=6)
        for i in range(5):
            k.box(s * .2, .2 + i * .022, .143, .24, .008, .006, 'rubber', bevel=0, skip='z-', mat=(0, .8))
    # Piano tastiera inclinato.
    tilt = rx(.2)
    k.box(0, .82, .1, .94, .05, .46, 'paint', bevel=.012, rot=tilt, **body)
    k.box(-.1, .872, .14, .6, .03, .25, 'rubber', bevel=.008, top=sub(K.KEYS, .02, .02, .98, .98), rot=tilt, mat=(0, .6), shade=1.05)
    for r in range(4):
        for c in range(13):
            u, v = .1 + c * .045, .28 + r * .085
            p = np.array([-.1 - .26 + c * .043, .036, -.062 + r * .038]) @ tilt.T
            k.box(-.1 + p[0] + .1, .872 + p[1], .14 + p[2], .035, .012, .03, sub(K.KEYS, u, v, u + .04, v + .07), bevel=.003,
                  top=sub(K.KEYS, u, v, u + .04, v + .07), rot=tilt, skip='y-', mat=(0, .6))
    k.tube((.33, .87, .16), (.33, .92, .17), .035, 'rubber', seg=12, mat=(0, .5))
    k.tube((.33, .915, .168), (.33, .94, .173), .028, (704, 1100, 20, 20), seg=12, mat=(0, .3), lit=.35)
    # Monitor a tubo, un poco rivolto in su.
    lean = rx(-.12)
    k.box(-.16, .93, -.13, .56, .47, .34, 'plastic', bevel=.025, rot=lean, mat=(0, .6), shade=.3)
    k.box(-.16, .955, .035, .5, .42, .03, 'rubber', bevel=.01, rot=lean, front=sub(K.SCREEN, .02, .02, .98, .98), skip='z-', mat=(0, .3), lit=.95)
    k.box(.29, .93, -.13, .3, .47, .22, 'paint', bevel=.012, front=sub(K.PANEL, .02, .02, .98, .98), rot=lean, mat=(.35, .5))
    for i in range(3):
        k.tube((.2 + i * .075, 1.3, .0), (.2 + i * .075, 1.303, .024), .026, 'iron', seg=12, cap=sub(K.PANEL, .06 + i * .29, .1, .28 + i * .29, .34), mat=(.4, .3))
    for i in range(4):
        k.tube((.19 + i * .06, 1.08, -.01), (.19 + i * .06, 1.085, .02), .012, (505 - 410 * (i % 2), 1290, 8, 8), seg=8, mat=(0, .4))
    k.tube((.29, 1.4, -.13), (.29, 1.47, -.13), .008, mat=STEEL, seg=6)
    for i, x in enumerate((-.3, -.2, .1)):
        k.sweep([(x, .9, -.26), (x, .55, -.33), (x + .05, .12, -.32), (x + .1, .02, -.36)], .014, 'rubber', seg=6, mat=(0, .8))
    return k.done(rays=48, reach=.3)


def valve(seed):
    """Colonna con flange, corpo valvola e manometro. Il volante è un modello a parte."""
    k = Kit(seed)
    pipe = dict(surf='rust', tint=.75, mat=(.4, .6), grain=1.6)
    k.tube((0, 0, -.32), (0, 2.1, -.32), .11, seg=18, caps=False, **pipe)
    for y in (.07, .86, 1.5, 2.02):
        k.tube((0, y - .03, -.32), (0, y - .002, -.32), .175, 'iron', seg=20, mat=(.5, .6), shade=1.3)
        k.tube((0, y + .002, -.32), (0, y + .03, -.32), .175, 'iron', seg=20, mat=(.5, .6), shade=1.2)
        for i in range(8):
            a = (i + .5) / 8 * 2 * PI
            x, z = math.cos(a) * .145, -.32 + math.sin(a) * .145
            k.tube((x, y - .05, z), (x, y + .05, z), .014, 'steel', seg=6, mat=STEEL, shade=.8)
    body = dict(surf='paint', tint=1, mat=(.35, .5))
    a = np.linspace(-1, 1, 9)
    k.sweep(np.c_[a * 0, 1.18 + a * .28, a * 0 - .32], .12 + .075 * np.cos(a * PI / 2), seg=18, **body)
    a = np.linspace(0, 1, 5)
    k.sweep(np.c_[a * 0, a * 0 + 1.18, -.2 + a * .16], [.13, .13, .1, .075, .07], seg=16, caps=True, **body)
    k.tube((0, 1.18, -.13), (0, 1.18, -.1), .13, 'iron', seg=18, mat=(.5, .6), shade=1.3)
    for i in range(6):
        b = i / 6 * 2 * PI
        k.tube((math.cos(b) * .105, 1.18 + math.sin(b) * .105, -.15), (math.cos(b) * .105, 1.18 + math.sin(b) * .105, -.08), .012, mat=STEEL, seg=6)
    k.tube((0, 1.18, -.06), (0, 1.18, .07), .022, 'steel', seg=10, mat=(.95, .25))
    k.sweep([(.1, 1.62, -.32), (.2, 1.62, -.3), (.22, 1.7, -.28)], .016, 'steel', seg=8, mat=STEEL)
    k.tube((.22, 1.76, -.31), (.22, 1.76, -.25), .075, 'iron', seg=20, cap=sub(K.PANEL, .06, .09, .28, .35), mat=(.5, .4), shade=1.2)
    return k.done(rays=48, reach=.3)


def wheel(seed):
    k = Kit(seed)
    q = dict(surf='paint', tint=1, mat=(.45, .42))
    k.ring((0, 0, 0), .3, .021, seg=36, side=8, **q)
    k.tube((0, 0, -.035), (0, 0, .035), .055, seg=14, **q)
    k.tube((0, 0, .035), (0, 0, .055), .026, 'steel', seg=6, mat=STEEL)
    for i in range(5):
        a = i / 5 * 2 * PI
        c, s = math.cos(a), math.sin(a)
        k.sweep([(c * .04, s * .04, 0), (c * .12 - s * .012, s * .12 + c * .012, .012), (c * .21 - s * .012, s * .21 + c * .012, .008), (c * .29, s * .29, 0)],
                [.019, .015, .014, .017], seg=6, **q)
    for i in range(10):
        a = (i + .5) / 10 * 2 * PI
        k.ring((math.cos(a) * .3, math.sin(a) * .3, 0), .012, .012, axis='z', seg=6, side=4, **q)
    return k.done(rays=32, reach=.1, floor=False)


# ---- Ufficio ------------------------------------------------------------------------------------
def desk(seed):
    k = Kit(seed)
    R = k.rng
    k.box(0, .75, 0, 2.4, .04, .99, 'teak', bevel=.008, mat=(0, .5), shade=1.2, grain=2.2)
    k.box(0, .72, 0, 2.3, .03, .9, 'iron', bevel=0, skip='y+', mat=(.5, .6))
    for s in (-1, 1):
        for z in (-.4, .4):
            k.box(s * 1.1, 0, z, .05, .72, .05, 'steel', bevel=.006, mat=STEEL, shade=.55)
        k.box(s * 1.1, .02, 0, .04, .04, .8, 'steel', bevel=.005, mat=STEEL, shade=.5)
    k.box(0, .3, -.38, 2.1, .4, .018, 'paint', bevel=.003, mat=(.3, .6), shade=.6)
    k.box(.78, .06, .02, .46, .64, .78, 'paint', bevel=.008, mat=(.3, .6), shade=.62)
    for i in range(3):
        for e in (1, -1):
            k.box(.78, .08 + i * .205, e * .415 + .02, .43, .19, .02, 'paint', bevel=.006, mat=(.3, .55), shade=.8)
            k.box(.78, .2 + i * .205, e * .435 + .02, .14, .014, .02, 'steel', bevel=.003, mat=STEEL)
    for x, z, n in ((-.78, .12, 5), (.8, -.2, 3)):
        for i in range(n):
            k.box(x, .79 + i * .006, z, .21, .006, .297, (1024 + 372, 860, 60, 50), bevel=0, skip='y-', mat=CLOTH, rot=ry((R.random() - .5) * .7), shade=1.2)
    k.tube((-1.0, .79, -.25), (-1.0, .885, -.25), .042, (1024 + 100, 640, 40, 60), seg=14, r2=.045, mat=(0, .3))
    for i in range(3):
        k.box(-.45 + i * .0, .79 + i * .035, -.32, .25, .034, .2, (1024 + NEW[i * 3][0] + 6, 300, 40, 120), bevel=.003, skip='y-', rot=ry(.2 - i * .24), mat=CLOTH)
    return k.done(rays=40, reach=.35)


def pc(seed):
    """Monitor, tastiera, mouse e unità centrale: poggia sul piano (y=0), l'utente sta a z negativo... e guarda +z."""
    k = Kit(seed)
    q = dict(mat=(0, .5), shade=.24)
    k.tube((0, 0, .1), (0, .014, .1), .13, 'plastic', seg=20, r2=.12, **q)
    k.box(0, .01, .12, .06, .22, .03, 'plastic', bevel=.006, **q)
    k.box(0, .13, .09, .64, .39, .035, 'plastic', bevel=.01, **q)
    k.box(0, .16, .066, .6, .335, .014, 'plastic', bevel=0, back=sub(K.SCREEN, .13, .13, .87, .84), skip='z+', mat=(0, .25), lit=1.)
    k.box(0, 0, -.18, .46, .018, .16, 'plastic', bevel=.004, top=sub(K.KEYS, .04, .23, .96, .72), **q)
    k.box(.34, 0, -.17, .062, .03, .1, 'plastic', bevel=.012, **q)
    k.sweep([(.34, .015, -.12), (.33, .008, 0), (.24, .008, .14)], .004, 'plastic', seg=4, **q)
    k.box(.62, 0, .05, .19, .42, .42, 'plastic', bevel=.008, back=sub(K.SRV[4], .8, .05, .99, .95), **q)
    return k.done(rays=32, reach=.15)


def cabinet(seed):
    """Anta di credenza 0,72 x 1,00 x 0,50: cornice, specchiatura e pomello."""
    k = Kit(seed)
    q = dict(tint=.5, mat=(0, .6))
    t = K.SURF['walnut']
    k.box(0, .07, -.01, .72, .9, .47, t, bevel=.004, shade=1.1, **q)
    k.box(0, 0, -.03, .72, .07, .42, t, bevel=0, shade=.6, **q)
    k.box(0, .97, 0, .72, .03, .5, t, bevel=.006, shade=1.35, **q)
    for x, y, w, h in ((-.31, .09, .07, .86), (.31, .09, .07, .86), (0, .09, .55, .08), (0, .87, .55, .08)):
        k.box(x, y, .235, w, h, .025, t, bevel=.005, skip='z-', shade=1.3, **q)
    k.box(0, .17, .228, .5, .7, .012, t, bevel=.01, skip='z-', shade=1.2, **q)
    k.tube((.27, .6, .24), (.27, .6, .275), .012, 'steel', seg=8, r2=.019, mat=STEEL)
    return k.done(rays=32, reach=.25)


# ---- Porto, garage, strada ------------------------------------------------------------------------
def crate(seed):
    k = Kit(seed)
    t = K.SURF['planks']
    q = dict(tint=1, mat=WOOD)
    for i in range(5):
        for ax in range(2):
            for s in (-1, 1):
                rot = ry(PI / 2 * ax + (PI if s < 0 else 0))
                c = np.array([-.4 + i * .2, 0, .465]) @ rot.T
                k.box(c[0], .02, c[2], .188, .96, .03, t, bevel=.004, skip='z-', rot=rot, shade=1.2, **q)
    for i in range(5):
        k.box(-.4 + i * .2, .95, 0, .188, .03, .94, t, bevel=.004, shade=1.25, **q)
    for ax in range(4):
        rot = ry(PI / 2 * ax)
        for x, y, w, h, a in ((0, 0, 1, .11, 0), (0, .89, 1, .11, 0), (-.445, .11, .11, .78, 0), (.445, .11, .11, .78, 0)):
            c = np.array([x, 0, .49]) @ rot.T
            k.box(c[0], y, c[2], w, h, .028, t, bevel=.005, skip='z-', rot=rot, shade=1.05, **q)
        c = np.array([0, 0, .487]) @ rot.T
        k.box(c[0], .5, c[2], 1.02, .1, .022, t, bevel=.004, skip='z-', rot=rot @ rz(.7), shade=1.05, **q) if False else None
        for x in (-.445, .445):
            for y in (.055, .945):
                a, b = np.array([x, y, .5]) @ rot.T, np.array([x, y, .512]) @ rot.T
                k.tube(a, b, .014, 'steel', seg=6, mat=STEEL)
    return k.done(rays=32, reach=.3)


def barrel(seed):
    k = Kit(seed)
    q = dict(surf='paint', tint=1, mat=(.45, .5), grain=1.4)
    y = np.array([0, .01, .025, .04, .28, .295, .31, .325, .34, .56, .575, .59, .605, .62, .85, .865, .88, .89])
    r = np.array([.29, .3, .3, .285, .285, .29, .3, .29, .285, .285, .29, .3, .29, .285, .285, .3, .3, .29])
    k.sweep(np.c_[y * 0, y, y * 0], r, seg=22, caps=False, **q)
    k.tube((0, .855, 0), (0, .866, 0), .285, seg=22, **q)
    k.tube((.17, .86, .05), (.17, .885, .05), .035, 'steel', seg=10, mat=STEEL)
    k.tube((-.18, .86, -.06), (-.18, .878, -.06), .02, 'steel', seg=8, mat=STEEL)
    return k.done(rays=32, reach=.3)


def container(seed):
    """Sei metri di lamiera grecata vera, con porte, blocchi d'angolo e pavimento rialzato."""
    k = Kit(seed)
    L, w, h = 6., 2.4, 2.6
    q = dict(tint=.92, mat=(.35, .55))
    ribs = 20
    step = (L - .24) / ribs
    for s in (-1, 1):
        for i in range(ribs):
            x0 = -L / 2 + .12 + i * step
            pts = [(0, 0), (.32, 0), (.45, .036), (.87, .036), (1., 0)]
            for (a, da), (b, db) in zip(pts, pts[1:]):
                xa, xb = x0 + a * step, x0 + b * step
                za, zb = s * (w / 2 - da), s * (w / 2 - db)
                r = sub(K.CSIDE, .06 + .88 * ((i % 7 + a) / 7), .07, .06 + .88 * ((i % 7 + b) / 7), .93)
                c = [(xa, .14, za), (xb, .14, zb), (xb, h - .12, zb), (xa, h - .12, za)]
                if s < 0:
                    c = [c[1], c[0], c[3], c[2]]
                k.quad(c, r, **q)
        for y, hh in ((0, .16), (h - .13, .13)):
            k.box(0, y, s * (w / 2 - .02), L - .3, hh, .07, 'paint', bevel=.008, skip='x+ x-', shade=.75, **q)
    k.box(0, h - .1, 0, L - .2, .05, w - .1, 'rust', bevel=0, skip='y- x+ x- z+ z-', shade=.8, grain=3, **q)
    for s in (-1, 1):
        for x in (-1, 1):
            k.box(x * (L / 2 - .07), .1, s * (w / 2 - .06), .14, h - .2, .14, 'paint', bevel=.012, skip='y+ y-', shade=.8, **q)
            for y in (0, h - .13):
                k.box(x * (L / 2 - .09), y, s * (w / 2 - .085), .2, .13, .19, 'steel', bevel=.012, mat=STEEL, shade=.6)
    for e in (-1, 1):
        c = [(e * (L / 2 - .05), .13, w / 2 - .12), (e * (L / 2 - .05), .13, -w / 2 + .12), (e * (L / 2 - .05), h - .12, -w / 2 + .12), (e * (L / 2 - .05), h - .12, w / 2 - .12)]
        if e < 0:
            c = [c[1], c[0], c[3], c[2]]
        k.quad(c, sub(K.CDOOR, .03, .03, .97, .97), **q)
        for y, hh in ((0, .16), (h - .13, .13)):
            k.box(e * (L / 2 - .04), y, 0, .07, hh, w - .25, 'paint', bevel=.008, skip='z+ z-', shade=.75, **q)
        for z in (-.82, -.38, .38, .82):
            k.tube((e * (L / 2 + .0), .1, z), (e * (L / 2 + .0), h - .08, z), .022, 'steel', seg=6, mat=STEEL, caps=False)
            for y in (.12, .75, 1.7, h - .16):
                k.box(e * (L / 2 - .012), y, z, .05, .06, .1, 'steel', bevel=.004, mat=STEEL, shade=.7)
            k.box(e * (L / 2 + .02), .98, z + (.12 if z < 0 else -.12), .02, .045, .28, 'steel', bevel=.004, mat=STEEL)
    return k.done(rays=24, reach=.5)


def jersey(seed):
    k = Kit(seed)
    q = dict(mat=STONE)
    pr = [(-.3, 0), (.3, 0), (.3, .08), (.16, .3), (.1, .92), (.075, .95), (-.075, .95), (-.1, .92), (-.16, .3), (-.3, .08)]
    k.extrude(pr, -1.12, 1.12, 'concrete', shade=1.15, **q)
    for s in (-1, 1):
        k.box(s * .118, .62, 0, .016, .13, 2.0, 'paint', bevel=.003, tint=1, mat=(0, .6), rot=rz(s * .1))
        for z in (-.7, .7):
            k.box(s * .24, 0, z, .14, .07, .3, 'rubber', bevel=.01, mat=(0, .95))
    k.ring((0, .95, .7), .05, .009, axis='x', seg=12, side=5, surf='rust', mat=(.6, .7))
    k.ring((0, .95, -.7), .05, .009, axis='x', seg=12, side=5, surf='rust', mat=(.6, .7))
    m = k.done(rays=32, reach=.3)
    return m


def vending(seed):
    k = Kit(seed)
    k.box(0, .04, -.03, .97, 1.98, .68, 'plastic', bevel=.02, mat=(.3, .4), shade=.3)
    k.box(0, .06, .31, .95, 1.95, .05, 'rubber', bevel=.012, front=sub(K.VEND, .012, .012, .985, .99), skip='z-', mat=(.1, .25), lit=.5)
    k.box(-.13, .2, .33, .56, .19, .03, 'rubber', bevel=.01, mat=(.2, .4), shade=1.2)
    for s in (-1, 1):
        k.box(s * .4, 0, 0, .1, .05, .6, 'rubber', bevel=0, mat=(0, .9))
    k.tube((.33, 1.0, .34), (.33, 1.25, .34), .012, mat=STEEL, seg=8)
    return k.done(rays=32, reach=.3)


def cart(ballots, seed):
    """Trattorino elettrico da magazzino con il carico legato sul pianale."""
    k = Kit(seed)
    R = k.rng
    k.box(0, .3, 0, 1.3, .12, 1.95, 'iron', bevel=.02, mat=(.5, .6), shade=1.2)
    k.box(0, .4, -.16, 1.24, .05, 1.5, 'planks', bevel=.005, mat=WOOD)
    # Muso, piantone, volante e sedile di chi non c'è.
    k.box(0, .3, .86, 1.26, .42, .3, 'paint', bevel=.05, tint=0, mat=(.4, .45), front=sub(K.PANEL, 0, .78, .5, .98), shade=.9)
    k.sweep([(.0, .7, .84), (.0, 1.02, .72)], .02, 'steel', seg=8, mat=STEEL)
    k.ring((0, 1.03, .7), .13, .014, axis='y', seg=18, side=6, surf='rubber', mat=(0, .7))
    for s in (-1, 1):
        k.tube((s * .42, .55, 1.0), (s * .42, .55, 1.03), .07, 'steel', seg=14, cap=(1024 + 940, 2048 + 150, 24, 20), mat=STEEL, lit=.6)
        for z in (.66, -.66):
            k.sweep([(s * .54, .21, z), (s * .56, .21, z), (s * .7, .21, z), (s * .72, .21, z)], [.17, .205, .205, .17], 'rubber', seg=18, caps=True, mat=(0, .9), shade=1.2)
            k.tube((s * .7, .21, z), (s * .728, .21, z), .1, 'steel', seg=12, cap=(1024 + 806, 2048 + 270, 52, 52), mat=STEEL)
    y0 = .45
    for x in (-.31, .31):
        for z in (-.66, -.16, .34):
            for lv in range(2):
                if lv and x > 0 and z > 0:
                    continue
                w, d, h = .58, .47, .4
                if ballots:
                    # Urne di plastica opaca: coperchio scuro con feritoia, fascette, schede che spuntano.
                    r, y = ry((R.random() - .5) * .08), y0 + lv * .41
                    k.box(x, y, z, w * .94, h * .84, d * .94, 'plastic', bevel=.02, mat=(0, .55), shade=.72, rot=r)
                    k.box(x, y + h * .82, z, w, h * .16, d, 'paint', bevel=.014, tint=0, mat=(.1, .55), shade=.3, rot=r)
                    k.box(x, y + h * .975, z, .26, .008, .04, 'rubber', bevel=0, mat=(0, .8), shade=.4)
                    k.box(x + .03, y + h * .95, z, .2, .09, .005, (1024 + 372, 860, 60, 50), bevel=0, rot=rz(.2), mat=CLOTH, shade=1.1)
                    for s in (-1, 1):
                        k.box(x, y + .1, z + s * d * .474, .26, .13, .006, (1024 + 372, 860, 60, 50), bevel=0, rot=r, mat=CLOTH)
                        k.box(x + s * w * .474, y + .1, z, .006, .13, .22, (1024 + 372, 860, 60, 50), bevel=0, rot=r, mat=CLOTH)
                        k.box(x + s * .18, y + h * .7, z, .03, .09, d * 1.02, 'steel', bevel=.004, mat=STEEL, rot=r)
                else:
                    i = int(R.integers(6))
                    t = (1024 + i * 170.6 + 2, 770, 167, 252)
                    k.box(x, y0 + lv * .41, z, w, h, d, 'card', bevel=.008, sides=t, front=t, back=t, mat=CLOTH, rot=ry((R.random() - .5) * .08))
    for z in (-.66, -.1, .3):
        k.box(0, .44, z, 1.24, .845, .035, 'rubber', bevel=0, mat=(0, .8), shade=1.4) if z < 0 else None
    # Il bollo d'oro sul carico: è quello che si cerca.
    for s in (-1, 1):
        k.tube((s * .62, .95, -.4), (s * .65, .95, -.4), .16, SEAL, seg=20, cap=SEAL, mat=(.8, .35), lit=.45)
    return k.done(rays=32, reach=.35)


SEAL = K.SURF['gold']


def sealcrate(seed):
    """Cassa scoperchiata piena di rotoli di bolli."""
    k = Kit(seed)
    R = k.rng
    t = K.SURF['planks']
    q = dict(mat=WOOD)
    for ax in range(4):
        rot = ry(PI / 2 * ax)
        for i in range(4):
            c = np.array([0, 0, .44]) @ rot.T
            k.box(c[0], .03 + i * .185, c[2], .9, .175, .03, t, bevel=.004, rot=rot, shade=.95, **q)
        for s in (-1, 1):
            c = np.array([s * .42, 0, .465]) @ rot.T
            k.box(c[0], 0, c[2], .1, .8, .025, t, bevel=.004, rot=rot, shade=.75, **q)
    k.box(0, .02, 0, .86, .05, .86, t, bevel=0, **q)
    k.box(.6, .0, .0, .03, .9, .86, t, bevel=.005, rot=rz(.17), shade=.9, **q)
    for i in range(3):
        for j in range(3):
            x, z = -.27 + i * .27, -.27 + j * .27
            y = .55 + R.random() * .1
            k.tube((x, y, z), (x, y + .16, z), .122, SEAL, seg=16, cap=SEAL, mat=(.6, .4), lit=.35)
            k.tube((x, y + .161, z), (x, y + .163, z), .045, 'card', seg=10, mat=CLOTH)
    for ax in (0, 2):
        rot = ry(PI / 2 * ax)
        a, b = np.array([0, .45, .455]) @ rot.T, np.array([0, .45, .475]) @ rot.T
        k.tube(a, b, .15, SEAL, seg=20, cap=SEAL, mat=(.8, .35), lit=.45)
    return k.done(rays=32, reach=.3)


def capsule(seed):
    """Reattore d'inchiostro: basamento, vetro, tubi, liquido dorato."""
    k = Kit(seed)
    for y, r in ((0, .56), (2.2, .5)):
        k.sweep([(0, y, 0), (0, y + .03, 0), (0, y + .24, 0), (0, y + .3, 0)], [r, r + .02, r + .02, r - .05], 'steel', seg=24, caps=True, mat=STEEL, shade=.7)
        for i in range(8):
            a = i / 8 * 2 * PI
            k.tube((math.cos(a) * (r - .06), y + (.28 if y < 1 else -.03), math.sin(a) * (r - .06)), (math.cos(a) * (r - .06), y + (.33 if y < 1 else .0), math.sin(a) * (r - .06)), .022, mat=STEEL, seg=6)
    k.sweep([(0, .3, 0), (0, .34, 0), (0, 1.8, 0), (0, 1.84, 0)], [.3, .36, .36, .3], SEAL, seg=20, caps=True, mat=(0, .3), lit=.7)
    for i in range(4):
        a = (i + .5) / 4 * 2 * PI
        x, z = math.cos(a) * .47, math.sin(a) * .47
        k.tube((x, .28, z), (x, 2.22, z), .025, mat=STEEL, seg=8)
    k.ring((0, 1.26, 0), .485, .02, axis='y', seg=28, side=6, surf='steel', mat=STEEL)
    k.sweep([(.5, .12, .1), (.66, .14, .1), (.7, .4, .1), (.66, 2.2, .1), (.5, 2.35, .1)], .035, 'steel', seg=8, mat=(.9, .3))
    k.box(0, .62, .47, .3, .24, .06, 'paint', bevel=.01, front=sub(K.PANEL, .05, .06, .95, .62), mat=(.35, .5))
    return k.done(rays=32, reach=.3)


def horn(seed):
    """Altoparlanti di regime: due trombe su palo."""
    k = Kit(seed)
    k.tube((0, 0, 0), (0, 2.45, 0), .055, 'rust', seg=12, mat=(.6, .6), shade=.8)
    k.tube((0, 0, 0), (0, .03, 0), .2, 'iron', seg=16, mat=(.5, .7))
    a = np.linspace(0, 1, 8)
    for s in (-1, 1):
        k.sweep(np.c_[s * (.1 + a * .5), a * 0 + 2.2, a * 0], .06 + .27 * a ** 2.2, 'paint', seg=20, mat=(.4, .5), shade=.9, caps=False)
        k.sweep(np.c_[s * (.13 + a[::-1] * .465), a * 0 + 2.2, a * 0], .05 + .26 * a[::-1] ** 2.2, 'iron', seg=20, mat=(.3, .7), shade=1.2, caps=False)
        k.ring((s * .6, 2.2, 0), .33, .014, axis='x', seg=24, side=5, surf='steel', mat=STEEL)
        k.tube((s * .06, 2.2, 0), (s * .2, 2.2, 0), .1, 'iron', seg=14, mat=(.5, .5), shade=1.2)
        k.tube((s * .3, 2.2, 0), (s * .52, 2.2, 0), .035, SEAL, r2=.07, seg=12, mat=(.6, .4), lit=.5)
    k.box(0, 1.3, .1, .24, .34, .12, 'paint', bevel=.012, front=sub(K.PANEL, .05, .42, .95, .95), mat=(.35, .5))
    k.sweep([(.05, 1.3, .1), (.09, .8, .08), (.05, .05, .1)], .012, 'rubber', seg=6, mat=(0, .8))
    return k.done(rays=32, reach=.3)


def transformer(seed):
    k = Kit(seed)
    q = dict(mat=(.35, .5), shade=.75)
    k.box(0, .1, 0, 1.5, 1.55, 1.3, 'paint', bevel=.03, **q)
    for s in (-1, 1):
        k.box(s * .5, 0, 0, .14, .12, 1.7, 'iron', bevel=.01, mat=(.5, .7))
        for i in range(11):
            k.box(s * .92, .28, -.55 + i * .11, .34, 1.2, .022, 'paint', bevel=.005, **q)
            z = s * .82
            k.box(-.62 + i * .124, .28, z, .022, 1.2, .32, 'paint', bevel=.005, **q)
        for y in (.32, 1.42):
            k.tube((s * .92, y, -.6), (s * .92, y, .6), .035, 'paint', seg=8, **q)
    k.box(0, 1.65, 0, 1.6, .07, 1.4, 'paint', bevel=.012, **q)
    for i in range(3):
        x = -.45 + i * .45
        y = 1.72 + np.arange(9) * .045
        k.sweep(np.c_[y * 0 + x, y, y * 0 - .2], np.where(np.arange(9) % 2, .085, .05), (1024 + 100, 1100, 30, 30), seg=12, caps=True, mat=(0, .3), shade=.8)
        k.sweep([(x, 2.08, -.2), (x, 2.2, -.2), (x, 2.4, -.35)], .018, 'rubber', seg=6, mat=(0, .7))
    k.tube((-.5, 1.85, .4), (.5, 1.85, .4), .16, 'paint', seg=16, **q)
    k.box(.0, .8, .66, .4, .45, .06, 'paint', bevel=.01, front=sub(K.SWITCH, .6, 0, 1, .5), mat=(.35, .5))
    return k.done(rays=32, reach=.35)


def bed(double, seed):
    k = Kit(seed)
    R = k.rng
    w, d = (2.05, 2.45) if double else (1.55, 2.45)
    wood = dict(mat=(0, .55), shade=1.3)
    k.box(0, .12, 0, w, .2, d, 'walnut', bevel=.012, **wood)
    for s in (-1, 1):
        for z in (-1, 1):
            k.box(s * (w / 2 - .07), 0, z * (d / 2 - .07), .09, .14, .09, 'walnut', bevel=.008, **wood)
    k.box(0, .3, -d / 2 - .02, w + .12, .78, .08, 'walnut', bevel=.02, **wood)
    for i in range(4 if double else 3):
        n = 4 if double else 3
        k.box((i - (n - 1) / 2) * w / n, .42, -d / 2 + .02, w / n - .06, .55, .03, 'walnut', bevel=.012, mat=(0, .55), shade=1.5)
    k.box(0, .32, .02, w - .05, .24, d - .08, SHEET, bevel=.06, mat=CLOTH, shade=1.05)
    # Coperta: griglia con pieghe morbide che scende dai lati.
    nx, nz = 17, 15
    xs = np.linspace(-1, 1, nx)
    zs = np.linspace(-.42, d / 2 + .02, nz)
    P = np.zeros((nz, nx, 3))
    ph = R.random(6) * 6
    for i, z in enumerate(zs):
        for j, u in enumerate(xs):
            edge = max(0, abs(u) - .86) / .14
            x = u * (w / 2 + .012)
            y = .585 - edge ** 1.5 * .26 + .012 * math.sin(z * 9 + ph[0] + 2 * math.sin(u * 3)) + .01 * math.sin(u * 13 + z * 4 + ph[1])
            if i == 0:
                y -= .02
            if i > nz - 3:
                y -= (i - nz + 3) * .11
            P[i, j] = (x, y, z)
    gz, gx = np.gradient(P, axis=0), np.gradient(P, axis=1)
    N = np.cross(gz, gx)
    N /= np.linalg.norm(N, axis=2)[..., None]
    t = K.SURF['fabric']
    uv = np.stack(np.meshgrid(np.linspace(t[0], t[0] + t[2], nx), np.linspace(t[1], t[1] + t[3], nz)), -1)
    F = [f for i in range(nz - 1) for j in range(nx - 1) for f in ([i * nx + j, (i + 1) * nx + j, i * nx + j + 1], [i * nx + j + 1, (i + 1) * nx + j, (i + 1) * nx + j + 1])]
    k.add(P.reshape(-1, 3), N.reshape(-1, 3), uv.reshape(-1, 2), Kit.outward(P.reshape(-1, 3), N.reshape(-1, 3), F), tint=1, mat=CLOTH, shade=2.2)
    k.box(0, .565, -.47, w + .02, .05, .26, SHEET, bevel=.02, mat=CLOTH, shade=.95)
    for x in ((-.48, .48) if double else (0,)):
        a = np.linspace(0, 1, 9)
        b = np.linspace(0, 2 * PI, 17)
        pw, pd = (.42, .27)
        P, N, U, F = [], [], [], []
        for i, s in enumerate(np.linspace(-1, 1, 9)):
            for q in b:
                r = (1 - abs(s) ** 4) ** .5
                sq = lambda v: math.copysign(abs(v) ** .55, v)
                P.append((x + sq(math.cos(q)) * pw * (.72 + .28 * r), .66 + s * .085 * (1 - .5 * abs(math.cos(q)) ** 6), -.86 + sq(math.sin(q)) * pd * (.72 + .28 * r)))
                n = np.array([math.cos(q) * r * .8, s * 1.3, math.sin(q) * r])
                N.append(n / np.linalg.norm(n))
                U.append((SHEET[0] + SHEET[2] * (.5 + .5 * math.cos(q)), SHEET[1] + SHEET[3] * (.5 + .5 * math.sin(q))))
        for i in range(8):
            for j in range(16):
                p = i * 17 + j
                F += [[p, p + 17, p + 1], [p + 1, p + 17, p + 18]]
        m = len(P)
        P.append((x, .745, -.86)); N.append((0, 1, 0)); U.append((SHEET[0] + 10, SHEET[1] + 10))
        F += [[m, 8 * 17 + j, 8 * 17 + j + 1] for j in range(16)]
        k.add(P, N, U, Kit.outward(P, N, F), mat=CLOTH, shade=1.1)
    return k.done(rays=32, reach=.35)


SHEET = (1024 + 478, 270, 40, 220)


def stove(seed):
    """Cucina a gas con forno: fuochi, manopole, vetro."""
    k = Kit(seed)
    k.box(0, .05, 0, .9, .82, .62, 'steel', bevel=.01, mat=STEEL, shade=.85)
    k.box(0, .87, 0, .92, .03, .64, 'steel', bevel=.008, mat=(.8, .3))
    k.box(0, .16, .315, .82, .5, .03, 'steel', bevel=.01, mat=STEEL)
    k.box(0, .24, .332, .62, .3, .012, 'rubber', bevel=.006, mat=(.2, .15))
    k.tube((-.36, .69, .37), (.36, .69, .37), .012, mat=STEEL, seg=8)
    for i in range(5):
        k.tube((-.32 + i * .16, .78, .31), (-.32 + i * .16, .78, .35), .026, 'rubber', seg=12, mat=(0, .4))
    for x in (-.22, .22):
        for z in (-.15, .14):
            k.tube((x, .9, z), (x, .92, z), .055, 'iron', seg=14, mat=(.5, .6))
            k.ring((x, .945, z), .1, .008, axis='y', seg=16, side=4, surf='iron', mat=(.6, .7))
            for a in range(4):
                c, s = math.cos(a * PI / 2), math.sin(a * PI / 2)
                k.box(x + c * .08, .935, z + s * .08, .1 if a % 2 == 0 else .012, .014, .012 if a % 2 == 0 else .1, 'iron', bevel=0, mat=(.6, .7))
    k.sweep([(-.22, .95, -.15), (-.22, .96, -.15), (-.22, 1.1, -.15), (-.22, 1.105, -.15)], [.09, .125, .125, .13], 'steel', seg=18, caps=True, mat=(.9, .3))
    return k.done(rays=32, reach=.3)


def fridge(seed):
    k = Kit(seed)
    q = dict(mat=(.25, .4), shade=1.15)
    k.box(0, .04, -.03, .98, 1.88, .86, 'plastic', bevel=.02, **q)
    k.box(0, .06, .42, .97, 1.2, .07, 'plastic', bevel=.025, **q)
    k.box(0, 1.28, .42, .97, .63, .07, 'plastic', bevel=.025, **q)
    for y0, y1 in ((.8, 1.18), (1.34, 1.6)):
        k.sweep([(-.4, y0, .455), (-.4, y0 + .02, .5), (-.4, y1 - .02, .5), (-.4, y1, .455)], .013, 'steel', seg=8, mat=STEEL)
    k.box(.25, 1.5, .457, .14, .19, .003, (1024 + 372, 860, 60, 50), bevel=0, mat=CLOTH, rot=rz(.06), skip='z-')
    return k.done(rays=32, reach=.3)


def lamppost(seed):
    k = Kit(seed)
    q = dict(surf='iron', mat=(.5, .55), shade=1.3)
    y = np.array([0, .03, .06, .5, .56, .62, 4.2])
    k.sweep(np.c_[y * 0, y, y * 0], [.17, .17, .11, .095, .115, .075, .05], seg=14, **q)
    a = np.linspace(0, PI / 2, 8)
    k.sweep(np.c_[.7 * (1 - np.cos(a)), 4.15 + .42 * np.sin(a), a * 0], .038, seg=10, **q)
    k.sweep([(.62, 4.6, 0), (.75, 4.62, 0), (1.2, 4.6, 0), (1.3, 4.56, 0)], [.05, .1, .12, .04], 'steel', seg=12, caps=True, mat=(.6, .5), shade=.7)
    k.box(1.0, 4.47, 0, .42, .04, .17, SHEET, bevel=.01, mat=(0, .3), lit=1.)
    return k.done(rays=24, reach=.3)


def crane_leg(seed):
    """Gamba di gru a traliccio, 9 metri."""
    k = Kit(seed)
    q = dict(surf='paint', tint=1, mat=(.4, .5))
    s = .32
    for x in (-s, s):
        for z in (-s, s):
            k.box(x, 0, z, .11, 9, .11, bevel=.01, skip='y+ y-', grain=3, **q)
    for i in range(12):
        y0, y1 = .4 + i * .7, 1.1 + i * .7
        for ax in range(4):
            r = ry(ax * PI / 2)
            a, b = np.array([-s, y0 if i % 2 else y1, s]) @ r.T, np.array([s, y1 if i % 2 else y0, s]) @ r.T
            k.tube(a, b, .025, seg=5, caps=False, **q)
    k.box(0, 0, 0, 1.3, .16, 1.3, 'iron', bevel=.02, mat=(.5, .6))
    k.box(0, .16, 0, 1.0, .3, 1.0, 'concrete', bevel=.03, mat=STONE)
    for i in range(20):
        k.tube((-.2, .6 + i * .4, s + .1), (.2, .6 + i * .4, s + .1), .012, 'steel', seg=5, mat=STEEL, caps=False)
    for x in (-.2, .2):
        k.tube((x, .4, s + .1), (x, 8.8, s + .1), .016, 'steel', seg=5, mat=STEEL, caps=False)
    return k.done(rays=20, reach=.4)


def files(seed):
    """Schedario d'acciaio con due cassetti aperti, pieni di cartelle."""
    k = Kit(seed)
    R = k.rng
    q = dict(mat=(.35, .5), shade=.95)
    for c in (-.49, .49):
        k.box(c, 0, -.03, .96, 1.36, .6, 'paint', bevel=.01, **q)
        for i in range(4):
            out = .3 if (c < 0 and i == 2) or (c > 0 and i == 3) else 0
            y = .05 + i * .325
            k.box(c, y, .28 + out, .9, .3, .03, 'paint', bevel=.01, **q)
            k.box(c, y + .19, .305 + out, .2, .018, .03, 'steel', bevel=.004, mat=STEEL)
            k.box(c, y + .235, .298 + out, .16, .045, .006, 'steel', bevel=0, front=(1024 + 372, 860, 60, 40), skip='z-', mat=STEEL)
            if out:
                k.box(c, y, .12 + out / 2, .84, .02, out + .3, 'steel', bevel=0, mat=STEEL, shade=.6)
                for s in (-1, 1):
                    k.box(c + s * .42, y, .28 + out / 2, .012, .2, out, 'steel', bevel=0, mat=STEEL, shade=.6)
                for j in range(9):
                    k.box(c + (R.random() - .5) * .03, y + .03, .3 + j * out / 9.5, .74, .235 + R.random() * .04, .012, 'card', bevel=0, skip='y-',
                          mat=CLOTH, rot=rx((R.random() - .5) * .25), shade=.8 + R.random() * .5)
    k.box(.3, 1.36, -.02, .34, .09, .26, (1024 + 372, 860, 60, 50), bevel=.004, mat=CLOTH, rot=ry(.3))
    k.box(-.5, 1.36, -.03, .31, .3, .3, 'card', bevel=.004, front=(1024 + 172, 770, 167, 252), mat=CLOTH, rot=ry(-.15))
    return k.done(rays=32, reach=.3)


def safe(seed):
    k = Kit(seed)
    q = dict(mat=(.7, .45), shade=.42)
    k.box(0, .05, -.02, .78, .95, .66, 'steel', bevel=.03, **q)
    k.box(0, .1, .32, .66, .84, .06, 'steel', bevel=.015, mat=(.7, .4), shade=.6)
    for s in (-1, 1):
        k.box(s * .3, 0, -.02, .1, .06, .5, 'rubber', bevel=0, mat=(0, .9))
    for y in (.24, .8):
        k.tube((-.34, y - .06, .34), (-.34, y + .06, .34), .022, 'steel', seg=8, mat=STEEL)
    k.tube((.12, .62, .34), (.12, .62, .385), .07, 'steel', seg=20, r2=.055, mat=(.9, .25))
    k.ring((-.08, .5, .39), .1, .012, seg=20, side=6, surf='gold', mat=(.9, .3))
    for i in range(3):
        a = i * 2 * PI / 3
        k.tube((-.08, .5, .39), (-.08 + math.cos(a) * .1, .5 + math.sin(a) * .1, .39), .01, 'gold', seg=6, mat=(.9, .3))
    k.tube((-.08, .5, .34), (-.08, .5, .4), .024, 'gold', seg=10, mat=(.9, .3))
    k.tube((.17, .3, .34), (.17, .3, .358), .11, SEAL, seg=20, cap=SEAL, mat=(.8, .35), lit=.3)
    return k.done(rays=32, reach=.2)


def atm(seed):
    k = Kit(seed)
    red = dict(tint=1, mat=(.3, .4))
    k.box(0, 0, -.03, .82, 1.0, .54, 'plastic', bevel=.015, **red)
    k.box(0, 1.0, -.12, .82, .8, .36, 'plastic', bevel=.02, **red)
    k.box(0, .96, .1, .78, .05, .34, 'steel', bevel=.01, rot=rx(.15), mat=STEEL)
    k.box(.02, 1.016, .15, .3, .02, .16, 'steel', bevel=.004, top=sub(K.KEYS, .74, .23, .97, .72), rot=rx(.15), mat=(0, .5))
    k.box(-.04, 1.14, .05, .56, .44, .03, 'plastic', bevel=.012, shade=.3, front=sub(K.SCREEN, .12, .12, .9, .86), rot=rx(-.12), mat=(0, .3), lit=1.)
    k.box(.31, 1.2, .06, .1, .05, .03, 'plastic', bevel=.006, shade=.25)
    k.box(0, .72, .235, .46, .1, .03, 'steel', bevel=.008, mat=STEEL)
    k.box(0, .755, .252, .38, .025, .012, 'rubber', bevel=0, mat=(0, .9), shade=.5)
    k.box(0, .725, .27, .16, .004, .1, (1024 + 372, 860, 60, 50), bevel=0, mat=CLOTH)
    k.box(0, 1.8, -.08, .86, .17, .46, 'plastic', bevel=.02, **red)
    k.tube((0, 1.885, .15), (0, 1.885, .165), .07, SEAL, seg=20, cap=SEAL, mat=(.8, .35), lit=.6)
    return k.done(rays=32, reach=.25)


def bath(seed):
    k = Kit(seed)
    q = dict(mat=(0, .25), shade=1.35)
    a = np.linspace(0, 2 * PI, 25)[:-1]
    se = lambda e, r, y: [((1 if math.cos(t) > 0 else -1) * abs(math.cos(t)) ** .5 * e, y, (1 if math.sin(t) > 0 else -1) * abs(math.sin(t)) ** .5 * r) for t in a]
    rings = [se(1.0, .46, 0), se(1.08, .53, .5), se(1.11, .55, .56), se(1.09, .53, .575), se(1.0, .45, .56), se(.9, .38, .3), se(.75, .28, .16), se(.02, .01, .15)]
    P = np.array(rings)
    n, m = P.shape[:2]
    gu = np.roll(P, -1, 1) - np.roll(P, 1, 1)
    gv = np.gradient(P, axis=0)
    N = np.cross(gv, gu)
    N[-1] = (0, 1, 0)
    N /= np.linalg.norm(N, axis=2)[..., None] + 1e-9
    t = K.SURF['plastic']
    uv = [(t[0] + t[2] * abs(j / m * 2 - 1), t[1] + t[3] * i / n) for i in range(n) for j in range(m)]
    F = [f for i in range(n - 1) for j in range(m) for f in ([i * m + j, (i + 1) * m + j, i * m + (j + 1) % m], [i * m + (j + 1) % m, (i + 1) * m + j, (i + 1) * m + (j + 1) % m])]
    k.add(P.reshape(-1, 3), N.reshape(-1, 3), uv, F, **q)
    k.sweep([(-.8, .56, -.42), (-.8, .74, -.42), (-.8, .78, -.36), (-.8, .74, -.26)], .018, 'steel', seg=8, mat=(.9, .2))
    for s in (-1, 1):
        k.tube((-.8 + s * .1, .56, -.44), (-.8 + s * .1, .64, -.44), .025, 'steel', seg=8, mat=(.9, .2))
    return k.done(rays=32, reach=.3)


def toilet(seed):
    k = Kit(seed)
    q = dict(surf='plastic', mat=(0, .22), shade=1.4)
    k.sweep([(0, 0, .02), (0, .05, .02), (0, .22, .02), (0, .34, .06), (0, .4, .08)], [.15, .14, .13, .2, .215], seg=20, caps=True, **q)
    k.ring((0, .415, .08), .175, .035, axis='y', seg=24, side=8, **q)
    k.box(0, .43, .08, .36, .02, .4, 'plastic', bevel=.01, mat=(0, .3), shade=1.2)
    k.box(0, .38, -.24, .42, .38, .2, 'plastic', bevel=.03, mat=(0, .22), shade=1.4)
    k.box(0, .76, -.24, .45, .035, .22, 'plastic', bevel=.012, mat=(0, .22), shade=1.4)
    k.tube((0, .79, -.24), (0, .81, -.24), .03, 'steel', seg=10, mat=(.9, .2))
    return k.done(rays=32, reach=.25)


def relic(seed):
    """I Sigilli originali: plinto di pietra, bordo d'ottone e il grande bollo d'oro in piedi."""
    k = Kit(seed)
    k.box(0, 0, 0, .98, .12, .98, 'concrete', bevel=.02, mat=STONE, shade=1.1)
    k.box(0, .12, 0, .82, .76, .82, 'concrete', bevel=.012, mat=STONE)
    k.box(0, .88, 0, .96, .08, .96, 'concrete', bevel=.025, mat=STONE, shade=1.1)
    k.box(0, .96, 0, .7, .03, .7, 'walnut', bevel=.008, mat=(0, .5), shade=1.5)
    for s in (-1, 1):
        k.box(s * .13, .98, 0, .05, .16, .22, 'gold', bevel=.01, mat=(.9, .35))
    k.tube((0, 1.36, -.05), (0, 1.36, .05), .34, SEAL, seg=32, cap=SEAL, mat=(.8, .3), lit=.45)
    k.ring((0, 1.36, 0), .345, .03, seg=32, side=8, surf='gold', mat=(.9, .3), lit=.2)
    k.box(0, .5, .415, .42, .2, .015, 'gold', bevel=.004, mat=(.9, .35))
    return k.done(rays=32, reach=.3)


def podium(seed):
    k = Kit(seed)
    q = dict(mat=(0, .4), shade=1.5)
    k.box(0, 0, 0, 1.4, .05, 1.0, 'matte_red' if 'matte_red' in K.SURF else 'walnut', bevel=.01, mat=CLOTH, shade=.6)
    k.box(0, .05, 0, .84, .09, .56, 'walnut', bevel=.015, **q)
    k.box(0, .14, 0, .72, .98, .42, 'walnut', bevel=.012, **q)
    for s in (-1, 1):
        k.box(s * .33, .16, .215, .06, .94, .02, 'walnut', bevel=.006, **q)
    for y in (.17, 1.03):
        k.box(0, y, .215, .7, .06, .02, 'walnut', bevel=.006, **q)
    k.box(0, 1.12, -.01, .92, .07, .58, 'walnut', bevel=.02, rot=rx(.16), **q)
    k.box(0, 1.15, .29, .92, .05, .03, 'gold', bevel=.008, mat=(.9, .35))
    k.box(.02, 1.185, -.02, .42, .012, .3, (1024 + 372, 860, 60, 50), bevel=0, rot=rx(.16), mat=CLOTH)
    k.tube((0, .68, .205), (0, .68, .235), .18, SEAL, seg=24, cap=SEAL, mat=(.8, .35), lit=.3)
    for s in (-.2, 0, .2):
        k.sweep([(s, 1.18, -.2), (s, 1.32, -.21), (s * .85, 1.45, -.17), (s * .7, 1.5, -.1)], .008, 'steel', seg=6, mat=(.4, .5), shade=.4)
        k.tube((s * .7, 1.49, -.11), (s * .6, 1.53, -.02), .022, 'rubber', seg=10, mat=(0, .95), shade=.5)
    return k.done(rays=32, reach=.25)


def urn(seed):
    k = Kit(seed)
    q = dict(mat=(0, .45), shade=1.4)
    k.box(0, .62, 0, .78, .05, .6, 'walnut', bevel=.01, **q)
    for a in (-.33, .33):
        for b in (-.24, .24):
            k.box(a, 0, b, .055, .62, .055, 'walnut', bevel=.008, **q)
    k.box(0, .5, 0, .68, .1, .5, 'walnut', bevel=.005, **q)
    k.box(0, .67, 0, .56, .5, .42, (1024 + 372, 860, 60, 50), bevel=.012, mat=(0, .7), shade=1.05)
    k.box(0, 1.17, 0, .6, .06, .46, 'plastic', bevel=.012, tint=1, mat=(0, .4))
    k.box(0, 1.228, 0, .3, .006, .035, 'rubber', bevel=0, mat=(0, .9), shade=.2)
    k.box(.05, 1.2, .0, .16, .13, .004, (1024 + 372, 860, 60, 50), bevel=0, rot=rz(.12), mat=CLOTH)
    k.tube((0, .92, .2), (0, .92, .216), .13, SEAL, seg=24, cap=SEAL, mat=(.8, .35), lit=.25)
    for s in (-1, 1):
        k.box(s * .24, .67, .212, .035, .5, .006, 'plastic', bevel=0, tint=1, mat=(0, .5))
    k.box(.16, 1.12, .225, .06, .075, .035, 'gold', bevel=.006, mat=(.9, .35))
    return k.done(rays=32, reach=.25)


def press(seed):
    """Timbratrice dei Sigilli: pressa d'officina a colonne con volano e matrice d'oro."""
    k = Kit(seed)
    q = dict(mat=(.6, .5))
    k.box(0, 0, 0, 1.0, .1, .8, 'steel', bevel=.01, shade=.6, **q)
    k.box(0, .1, 0, .88, .56, .66, 'paint', bevel=.012, tint=1, mat=(.3, .45))
    k.box(0, .66, 0, 1.02, .07, .82, 'steel', bevel=.012, **q)
    k.box(-.2, .22, .335, .36, .3, .012, 'steel', bevel=.004, **q)
    k.box(.24, .3, .335, .24, .2, .03, 'plastic', bevel=.006, front=sub(K.PANEL, .1, .1, .9, .9), mat=(0, .4), lit=.4)
    for a in (-.4, .4):
        k.tube((a, .73, 0), (a, 1.5, 0), .055, 'steel', seg=14, mat=(.9, .25))
        k.ring((a, .75, 0), .075, .02, axis='y', seg=14, side=6, mat=STEEL)
        k.tube((a, 1.66, 0), (a, 1.7, 0), .045, 'steel', seg=6, mat=STEEL)
    k.box(0, 1.5, 0, 1.04, .16, .34, 'paint', bevel=.02, tint=1, mat=(.3, .45))
    k.tube((0, 1.12, 0), (0, 1.5, 0), .07, 'steel', seg=14, mat=(.9, .22))
    k.box(0, 1.06, 0, .7, .07, .24, 'steel', bevel=.012, **q)
    k.tube((0, .94, 0), (0, 1.06, 0), .16, 'gold', seg=24, r2=.13, mat=(.9, .3))
    k.tube((0, .73, 0), (0, .775, 0), .24, SEAL, seg=28, cap=SEAL, mat=(.8, .32), lit=.5)
    k.ring((0, 1.58, -.24), .24, .025, seg=26, side=8, surf='steel', mat=STEEL)
    for i in range(3):
        a = i * PI / 3
        k.tube((math.cos(a) * .24, 1.58 + math.sin(a) * .24, -.24), (-math.cos(a) * .24, 1.58 - math.sin(a) * .24, -.24), .013, 'steel', seg=6, mat=STEEL)
    k.sweep([(-.3, .4, .34), (-.44, .5, .38), (-.47, .9, .3), (-.42, 1.3, .16), (-.3, 1.52, .17)], .016, 'rubber', seg=6, mat=(0, .8), shade=.6)
    return k.done(rays=32, reach=.25)


def briefcase(seed):
    """Valigetta di cuoio aperta appena, piena di mazzette, su un tavolino tondo."""
    k = Kit(seed)
    k.tube((0, 0, 0), (0, .03, 0), .22, 'steel', seg=20, mat=STEEL, shade=.6)
    k.tube((0, .03, 0), (0, .54, 0), .03, 'steel', seg=10, mat=(.9, .25))
    k.tube((0, .54, 0), (0, .575, 0), .32, 'walnut', seg=24, mat=(0, .4), shade=1.5)
    q = dict(mat=(0, .55), shade=1.15)
    k.box(0, .575, .02, .5, .1, .34, 'walnut', bevel=.018, **q)
    k.box(0, .72, -.12, .5, .33, .07, 'walnut', bevel=.018, rot=rx(-.35), **q)
    R = k.rng
    for i in range(4):
        for j in range(2):
            k.box(-.17 + i * .115, .672, -.05 + j * .15, .1, .03 + .012 * R.random(), .13, (1024 + 372, 860, 60, 50), bevel=.002, tint=0, mat=CLOTH, shade=.72)
            k.box(-.17 + i * .115, .674, -.05 + j * .15, .103, .032 + .012, .025, 'gold', bevel=0, mat=(0, .7))
    for s in (-.15, .15):
        k.box(s, .61, .195, .05, .04, .014, 'gold', bevel=.003, mat=(.9, .3))
    k.sweep([(-.07, .6, .2), (-.07, .57, .25), (.07, .57, .25), (.07, .6, .2)], .011, 'rubber', seg=8, mat=(0, .6), shade=.6)
    return k.done(rays=32, reach=.2)


def chandelier(seed):
    """Lampadario d'ottone a due giri: centro in y=0, catena fino a 1,05."""
    k = Kit(seed)
    g = dict(surf='gold', mat=(.9, .3), shade=.8)
    k.tube((0, .5, 0), (0, 1.05, 0), .016, seg=8, **g)
    k.tube((0, -.02, 0), (0, .5, 0), .035, seg=10, r2=.02, **g)
    for y, r in ((-.04, .07), (.12, .09), (.34, .07), (.5, .06)):
        k.tube((0, y, 0), (0, y + .045, 0), r, seg=14, r2=r * .55, **g)
    k.ring((0, .14, 0), .7, .018, axis='y', seg=36, side=6, **g)
    lamp = (1024 + 372, 860, 60, 50)
    for n, r, y, off in ((10, .7, .14, 0.), (5, .36, .36, .3)):
        for i in range(n):
            a = off + i * 2 * PI / n
            c, s = math.cos(a), math.sin(a)
            k.sweep([(c * .03, y, s * .03), (c * r * .35, y - .12, s * r * .35), (c * r * .75, y - .13, s * r * .75), (c * r, y, s * r)], .011, seg=6, **g)
            k.tube((c * r, y, s * r), (c * r, y + .02, s * r), .045, seg=12, r2=.05, **g)
            k.tube((c * r, y + .02, s * r), (c * r, y + .1, s * r), .014, lamp, seg=8, mat=(0, .6))
            k.tube((c * r, y + .1, s * r), (c * r, y + .175, s * r), .02, lamp, seg=8, r2=.004, mat=(0, .3), lit=2.6)
            k.tube((c * r, y - .1, s * r), (c * r, y - .02, s * r), .004, 'steel', seg=6, r2=.018, mat=(.9, .1), lit=.4)
    return k.done(ao=False)


def sink(seed):
    """Mobile da bagno con lavabo, rubinetto e due ante."""
    k = Kit(seed)
    k.box(0, .06, 0, 1.4, .72, .56, 'teak', bevel=.008, mat=(0, .5))
    k.box(0, 0, -.03, 1.3, .06, .46, 'rubber', bevel=0, mat=(0, .9), shade=.4)
    for s in (-1, 1):
        k.box(s * .345, .1, .285, .67, .64, .02, 'teak', bevel=.008, mat=(0, .45), shade=1.12)
        k.tube((s * .07, .5, .305), (s * .07, .62, .305), .008, 'steel', seg=6, mat=(.9, .25))
    k.box(0, .78, 0, 1.45, .05, .62, 'concrete', bevel=.012, mat=(0, .3), shade=1.25)
    k.ring((0, .84, .02), .2, .028, axis='y', seg=24, side=8, surf='plastic', mat=(0, .2), shade=1.4)
    k.tube((0, .832, .02), (0, .84, .02), .19, 'plastic', seg=24, mat=(0, .2), shade=.85)
    k.sweep([(0, .83, -.24), (0, 1.02, -.24), (0, 1.07, -.18), (0, 1.03, -.07)], .016, 'steel', seg=8, mat=(.9, .2))
    for s in (-1, 1):
        k.tube((s * .1, .83, -.24), (s * .1, .89, -.24), .022, 'steel', seg=8, mat=(.9, .2))
    return k.done(rays=32, reach=.25)


# ---- Quello che cade: pezzi veri al posto delle schegge ---------------------------------------------
def tome(seed):
    k = Kit(seed)
    a, b = NEW[7]
    t = sub((1024 + a, 258, b - a, 252), .1, .1, .9, .9)
    k.box(0, -.02, 0, .22, .006, .3, t, bevel=0, tint=1, mat=CLOTH, shade=1.2)
    k.box(0, .014, 0, .22, .006, .3, t, bevel=0, tint=1, mat=CLOTH, shade=1.2)
    k.box(-.107, -.014, 0, .006, .028, .3, t, bevel=0, tint=1, mat=CLOTH, skip='y+ y-', shade=1.2)
    k.box(.002, -.014, 0, .205, .028, .285, sub(K.SURF['card'], .05, .6, .3, .9), bevel=0, skip='y+ y-', mat=CLOTH, shade=1.5)
    return k.done(ao=False)


def carton(seed):
    k = Kit(seed)
    t = (1024 + 2 * 170.6 + 2, 770, 167, 252)
    k.box(0, -.15, 0, .28, .3, .3, 'card', bevel=.004, front=t, back=t, mat=CLOTH)
    k.box(0, .11, 0, .292, .05, .312, 'card', bevel=.003, mat=CLOTH, shade=.9)
    return k.done(ao=False)


def blade(seed):
    k = Kit(seed)
    k.box(0, -.055, 0, .7, .11, .5, 'steel', bevel=.004, mat=(.55, .45), shade=.7)
    k.box(0, -.055, .252, .7, .11, .006, 'steel', bevel=0, front=K.SRV[4], skip='z-', mat=(0, .42), shade=2)
    return k.done(ao=False)


def tray(seed):
    k = Kit(seed)
    k.box(0, -.06, 0, .22, .012, .32, 'steel', bevel=0, mat=STEEL)
    for s in (-1, 1):
        k.box(s * .106, -.05, 0, .008, .1, .32, 'steel', bevel=0, mat=STEEL)
    k.box(0, -.055, .165, .235, .135, .014, 'steel', bevel=.003, front=sub(K.VAULT, .035, .035, .245, .245), mat=STEEL)
    return k.done(ao=False)


# ---- Modelli dalla pipeline fotografica -----------------------------------------------------------
def chair(seed):
    """Sedia da ufficio: cinque razze con rotelle, pistone, sedile e schienale imbottiti e curvi."""
    k = Kit(seed)
    pl = dict(mat=(0, .55), shade=.3)
    for i in range(5):
        a = .3 + i * 2 * PI / 5
        c, s = math.cos(a), math.sin(a)
        k.sweep([(c * .03, .13, s * .03), (c * .17, .115, s * .17), (c * .3, .085, s * .3)], [.034, .027, .02], 'plastic', seg=8, caps=True, **pl)
        for d in (-.014, .014):
            k.tube((c * .3 - s * d - s * .009, .03, s * .3 + c * d + c * .009), (c * .3 - s * d + s * .009, .03, s * .3 + c * d - c * .009), .03, 'rubber', seg=12, mat=(0, .8), shade=.5)
    k.tube((0, .12, 0), (0, .3, 0), .032, 'plastic', seg=12, **pl)
    k.tube((0, .28, 0), (0, .43, 0), .017, 'steel', seg=12, mat=(.9, .2))
    k.box(0, .41, 0, .24, .035, .22, 'plastic', bevel=.01, **pl)

    def cushion(w, h, t, bend, at, rot):
        """Superellisse gonfia, curvata lungo x: cuscino con la sua cucitura."""
        n, r = 13, 9
        g = K.SURF['fabric']
        P, U, F = [], [], []
        for side in (1, -1):
            b = len(P)
            for j in range(r):
                for i in range(n):
                    u, v = i / (n - 1) * 2 - 1, j / (r - 1) * 2 - 1
                    q = max(0, (1 - abs(u) ** 5) * (1 - abs(v) ** 5)) ** .42
                    x = u * w / 2 * (1 - .10 * abs(v) ** 6)
                    y = v * h / 2 * (1 - .10 * abs(u) ** 6)
                    P.append((x, y, side * q * t / 2 + bend * u * u + .02 * bend / .05 * v))
                    U.append((g[0] + g[2] * (.03 + .94 * i / (n - 1) * min(1, w / .7)), g[1] + g[3] * (.03 + .94 * j / (r - 1) * min(1, h / .7))))
            for j in range(r - 1):
                for i in range(n - 1):
                    a = b + j * n + i
                    F += [[a, a + 1, a + n + 1], [a, a + n + 1, a + n]] if side > 0 else [[a, a + n + 1, a + 1], [a, a + n, a + n + 1]]
        P = np.array(P) @ rot.T + at
        N = np.zeros_like(P)
        for f in F:
            c = np.cross(P[f[1]] - P[f[0]], P[f[2]] - P[f[0]])
            N[f] += c
        N /= np.linalg.norm(N, axis=1)[:, None] + 1e-9
        k.add(P, N, U, F, mat=(0, .95), shade=.95)

    cushion(.5, .48, .085, .0, (0, .475, .02), rx(-PI / 2 - .04))
    cushion(.46, .56, .075, .05, (0, .86, -.25), rx(-.13))
    k.sweep([(0, .42, -.08), (0, .41, -.26), (0, .47, -.33), (0, .72, -.32)], [.022, .024, .024, .02], 'plastic', seg=8, caps=True, **pl)
    for s in (-1, 1):
        k.sweep([(s * .2, .42, .02), (s * .285, .45, .02), (s * .3, .62, -.01)], .015, 'plastic', seg=8, **pl)
        k.box(s * .3, .62, .0, .055, .03, .25, 'plastic', bevel=.012, **pl)
    return k.done(rays=32, reach=.25)


def engine(seed):
    """Gruppo diesel: volumi veri, vestiti con la fotografia di fianco proiettata su ognuno."""
    k = Kit(seed)
    M = 3.6 / 1024
    X, Y = lambda px: px * M - 1.8, lambda py: (640 - py) * M

    def photo(first, shade=1., mat=(.35, .5)):
        # Le facce rivolte in alto tengono la vernice, tutte le altre prendono il punto della foto che coprono.
        for i in range(first, len(k.p)):
            P, N = k.p[i], k.n[i]
            on = np.abs(N[:, 1]) < .75
            uv = np.c_[K.ENGINE[0] + np.clip((P[:, 0] + 1.8) / 3.6, .002, .998) * 1024, K.ENGINE[1] + 640 - np.clip(P[:, 1] / M, 2, 638)]
            k.t[i] = np.where(on[:, None], uv, k.t[i])
            k.k[i][:] = np.where(on[:, None], [shade, 0, 0, mat[1], mat[0]], [.8, 1, 0, mat[1], mat[0]])

    def block(x1, x2, y1, y2, z1, z2, **q):
        first = len(k.p)
        k.box((X(x1) + X(x2)) / 2, Y(y2), (z1 + z2) / 2, X(x2) - X(x1), Y(y1) - Y(y2), z2 - z1, 'paint', bevel=.018, **q)
        photo(first)

    def pipe(path, r, seg=14, caps=True, **q):
        first = len(k.p)
        k.sweep([(X(a), Y(b), c) for a, b, c in path], r, 'paint', seg=seg, caps=caps)
        photo(first, **q)

    for s in (-1, 1):
        block(4, 1008, 548, 638, s * .62 - .06, s * .62 + .06)
    for x in (30, 160, 310, 510, 700, 850, 985):
        k.box(X(x), .06, 0, .1, .2, 1.2, 'paint', bevel=.006, tint=1, shade=.7)
    pipe([(2, 370, 0), (14, 370, 0), (105, 370, 0), (195, 370, 0), (262, 370, 0)], [.36, .44, .455, .455, .45], 28)
    for a, b in ((36, 98), (134, 212), (262, 356)):
        block(a, b, 488, 546, -.52, .52)
    block(262, 304, 262, 500, -.46, .46)
    block(302, 776, 250, 440, -.36, .36)
    block(340, 776, 438, 540, -.29, .29)
    block(774, 890, 205, 545, -.33, .33)
    block(886, 958, 230, 536, -.27, .27)
    for i in range(6):
        block(304 + i * 78.6, 372 + i * 78.6, 116, 200, -.24, .24)
        block(300 + i * 78.6, 376 + i * 78.6, 196, 254, -.31, .31)
        for z in (-.12, .12):
            k.tube((X(338 + i * 78.6), Y(116), z), (X(338 + i * 78.6), Y(104), z), .022, 'steel', seg=6, mat=STEEL)
    for s in (-1, 1):
        pipe([(318, 222, s * .39), (420, 222, s * .4), (560, 222, s * .4), (700, 222, s * .4), (748, 218, s * .37)], [.09, .095, .095, .09, .07], 12)
        for i in range(6):
            pipe([(338 + i * 78, 226, s * .28), (338 + i * 78, 224, s * .4)], .075, 10)
        block(565, 755, 288, 378, *sorted((s * .3, s * .52)))
        block(310, 400, 334, 406, *sorted((s * .3, s * .45)))
        block(404, 526, 330, 418, *sorted((s * .3, s * .4)))
        for x, y1, y2, r in ((795, 318, 430, .072), (842, 325, 442, .078), (628, 388, 516, .108)):
            pipe([(x, y2, s * .44), (x, (y1 + y2) / 2, s * .44), (x, y1, s * .44)], r, 16)
        pipe([(855, 335, s * .36), (850, 250, s * .37), (852, 190, s * .36), (870, 162, s * .3), (925, 160, s * .16)], .06, 12)
        k.sweep([(X(585), Y(400), s * .5), (X(575), Y(470), s * .56), (X(620), Y(530), s * .56), (X(720), Y(535), s * .5), (X(790), Y(520), s * .38)], .03, 'rubber', seg=8, mat=(0, .8))
        k.sweep([(X(212), Y(180), s * .22), (X(205), Y(230), s * .4), (X(250), Y(258), s * .46), (X(300), Y(262), s * .4), (X(302), Y(380), s * .47)], .026, 'rubber', seg=8, mat=(0, .8))
        k.sweep([(X(912), Y(250), s * .27), (X(875), Y(290), s * .38), (X(885), Y(400), s * .36), (X(876), Y(480), s * .32)], .026, 'rubber', seg=8, mat=(0, .8))
        k.tube((X(350), Y(268), s * .42), (X(640), Y(268), s * .42), .018, 'steel', seg=8, mat=STEEL)
        for i in range(6):
            x = 652 + i * 17
            k.sweep([(X(x), Y(300), s * .42), (X(x), Y(262), s * .42), (X(x) + .02, Y(252), s * .38), (X(x) + .03, Y(248), s * .3)], .009, 'steel', seg=6, mat=STEEL)
    pipe([(318, 222, .39), (268, 208, .3), (250, 170, .18), (246, 120, .08), (215, 90, .02), (165, 100, 0)], [.09, .1, .1, .1, .1, .09], 16)
    pipe([(318, 222, -.39), (268, 208, -.3), (250, 170, -.12)], [.09, .095, .09], 14)
    pipe([(148, 104, 0), (138, 104, 0), (50, 104, 0), (44, 104, 0)], [.1, .175, .175, .14], 24)
    first = len(k.p)
    k.tube((X(285), Y(62), -.14), (X(285), Y(62), .14), .17, 'iron', seg=22)
    k.ring((X(285), Y(62), 0), .14, .075, seg=22, side=8)
    photo(first)
    block(912, 990, 146, 232, -.24, .24)
    for y, r, a, b in ((322, .165, 966, 1002), (436, .22, 968, 1006), (322, .1, 1000, 1014)):
        k.tube((X(a), Y(y), 0), (X(b), Y(y), 0), r, 'iron', seg=24, mat=(.6, .5), shade=1.1)
    for x in (975, 984, 993):
        k.sweep([(X(x), Y(322) + .168, .02), (X(x), Y(322) + .1, .15), (X(x), Y(436), .225), (X(x), Y(436) - .225, 0), (X(x), Y(436), -.225), (X(x), Y(322) + .1, -.15)],
                .012, 'rubber', seg=5, closed=True, mat=(0, .9))
    return k.done(rays=48, reach=.35)


def porthole(seed):
    """Oblò: flangia imbullonata, cornice d'ottone, vetro bagnato e galletti. Fronte +z, centro nell'origine."""
    k = Kit(seed)
    k.tube((0, 0, 0), (0, 0, .05), .6, 'steel', seg=36, mat=STEEL, shade=.75)
    k.ring((0, 0, .055), .5, .05, seg=36, side=8, surf='gold', mat=(.85, .4), shade=.8)
    k.tube((0, 0, .05), (0, 0, .062), .47, 'plastic', seg=36, cap=K.GLASS, mat=(.1, .08), shade=.85)
    for i in range(12):
        a = (i + .5) / 12 * 2 * PI
        k.tube((math.cos(a) * .565, math.sin(a) * .565, .04), (math.cos(a) * .565, math.sin(a) * .565, .075), .02, 'steel', seg=6, mat=STEEL)
    for a in (.15 * PI, .85 * PI, 1.5 * PI):
        c, n = math.cos(a), math.sin(a)
        k.tube((c * .52, n * .52, .05), (c * .52, n * .52, .15), .018, 'gold', seg=8, mat=(.85, .4))
        k.box(c * .52, n * .52 - .02, .13, .13, .04, .02, 'gold', bevel=.008, mat=(.85, .4))
    k.box(0, .52, .05, .2, .09, .05, 'gold', bevel=.01, mat=(.85, .4), shade=.8)
    return k.done(rays=32, reach=.12, floor=False)


def windlass(seed):
    """Argano salpancore: basamento, due tamburi, catena, motore e ruota del freno."""
    k = Kit(seed)
    k.box(0, 0, 0, 1.62, .1, 1.5, 'iron', bevel=.012, mat=(.5, .65), shade=1.2)
    q = dict(tint=1, mat=(.35, .5))
    for s in (-1, 1):
        k.extrude([(-.5, .1), (.5, .1), (.24, .95), (-.24, .95)], s * .36 - .05, s * .36 + .05, 'paint', **q)
        k.ring((0, .72, s * .42), .2, .03, seg=20, surf='steel', mat=STEEL)
        for i in range(6):
            a = i / 6 * 2 * PI
            k.tube((math.cos(a) * .15, .72 + math.sin(a) * .15, s * .4), (math.cos(a) * .15, .72 + math.sin(a) * .15, s * .44), .018, 'steel', seg=6, mat=STEEL)
        z = np.array([.42, .46, .5, .62, .66, .7]) * s
        k.sweep(np.c_[z * 0, z * 0 + .72, z], [.3, .3, .17, .17, .3, .3], 'rust', seg=24, caps=True, mat=(.6, .55), shade=.9)
        for i in range(14):
            a = i / 14 * 2 * PI
            k.ring((math.cos(a) * .2, .72 + math.sin(a) * .2, s * .56), .045, .014, axis='zx'[i % 2], seg=8, side=5, surf='iron', mat=(.6, .55))
    z = np.linspace(-.31, .31, 14)
    k.sweep(np.c_[z * 0, z * 0 + .72, z], .19 + .012 * (np.arange(14) % 2), 'steel', seg=22, mat=(.7, .5), shade=.75)
    k.box(-.52, .1, 0, .42, .5, .62, 'paint', bevel=.03, front=sub(K.PANEL, .05, .42, .95, .95), **q)
    k.tube((-.52, .75, -.28), (-.52, .75, .28), .16, 'paint', seg=20, **q)
    for i in range(7):
        k.ring((-.52, .75, -.21 + i * .07), .165, .012, seg=18, side=4, surf='paint', **q)
    k.tube((.3, .8, .1), (.58, .95, .1), .02, 'steel', seg=8, mat=STEEL)
    k.ring((.58, .95, .1), .2, .018, axis='x', seg=24, surf='paint', shade=1, mat=(.3, .5))
    for a in range(3):
        c, n = math.cos(a * PI / 3) * .2, math.sin(a * PI / 3) * .2
        k.tube((.58, .95 - n, .1 - c), (.58, .95 + n, .1 + c), .012, 'steel', seg=6, mat=STEEL)
    for a, b in ((-.7, -.65), (.7, -.65), (-.7, .65), (.7, .65)):
        k.tube((a, .1, b), (a, .15, b), .04, 'steel', seg=6, mat=STEEL)
    return k.done(rays=40, reach=.3)


def totem(seed):
    """Maxischermo da comizio su traliccio a ruote: davanti la cornice, dietro moduli, ventole e cavi."""
    k = Kit(seed)
    q = dict(mat=(.4, .55), shade=.32)
    for s in (-1, 1):
        x = s * .5
        k.box(x, .1, 0, .07, .06, .96, 'steel', bevel=.008, mat=STEEL, shade=.6)
        for z in (-.42, .42):
            k.tube((x - .025, .055, z), (x + .025, .055, z), .055, 'rubber', seg=12, mat=(0, .9))
            k.box(x, .06, z, .075, .05, .03, 'steel', bevel=0, mat=STEEL, shade=.7)
        for dx, dz in ((-.07, -.07), (.07, -.07), (-.07, .07), (.07, .07)):
            k.tube((x + dx, .15, dz - .12), (x + dx, 2.2, dz - .12), .016, 'steel', seg=6, mat=STEEL, shade=.9)
        for i in range(8):
            y, t = .16 + i * .25, .07 * (1 if i % 2 else -1)
            for dz in (-.19, -.05):
                k.tube((x - t, y, dz), (x + t, y + .25, dz), .009, 'steel', seg=5, mat=STEEL, shade=.8)
            for dx in (-.07, .07):
                k.tube((x + dx, y, -.12 - t), (x + dx, y + .25, -.12 + t), .009, 'steel', seg=5, mat=STEEL, shade=.8)
    k.box(0, .1, -.12, 1., .05, .05, 'steel', bevel=.006, mat=STEEL, shade=.6)
    for i in range(3):
        for j in range(2):
            x, y = (i - 1) * .567, 1.14 + j * .58
            k.box(x, y + .004, .035, .56, .572, .12, 'plastic', bevel=.01, **q)
            k.box(x, y + .1, -.045, .36, .36, .05, 'plastic', bevel=.01, back=sub(K.PANEL, .05, .42, .95, .95), mat=(.3, .6), shade=.5)
            for s in (-1, 1):
                k.sweep([(x + s * .23, y + .2, -.025), (x + s * .23, y + .2, -.06), (x + s * .23, y + .38, -.06), (x + s * .23, y + .38, -.025)], .01, 'steel', seg=6, mat=STEEL)
            if i < 2:
                k.sweep([(x + .1, y + .1, -.06), (x + .2, y - .02, -.09), (x + .4, y - .02, -.09), (x + .47, y + .1, -.06)], .011, 'rubber', seg=6, mat=(0, .8))
    for y in (1.13, 2.285):
        k.box(0, y, .04, 1.74, .03, .15, 'steel', bevel=.006, mat=STEEL, shade=.5)
    for s in (-1, 1):
        k.box(s * .86, 1.13, .04, .03, 1.18, .15, 'steel', bevel=.006, mat=STEEL, shade=.5)
    k.box(0, .15, -.14, .5, .3, .34, 'plastic', bevel=.02, back=sub(K.PANEL, .05, .06, .95, .62), mat=(.3, .6), shade=.5)
    k.sweep([(.1, .4, -.3), (.2, .8, -.32), (.1, 1.2, -.12)], .014, 'rubber', seg=6, mat=(0, .8))
    return k.done(rays=32, reach=.25)


def bench(seed):
    """Banco da deputato: leggio di noce con cornici, schermo, microfono; poltrona di pelle imbottita. Fronte +z."""
    k = Kit(seed)
    w = dict(mat=(0, .5), grain=.9)
    leather = dict(surf='plastic', tint=1, mat=(0, .38), grain=.7)
    k.box(0, .02, .45, 1.02, .72, .08, 'walnut', bevel=.008, shade=1.05, **w)
    for s in (-1, 0, 1):
        k.box(s * .325, .12, .494, .27, .5, .022, 'walnut', bevel=.012, shade=1.5, **w)
    k.box(0, 0, .46, 1.04, .09, .12, 'walnut', bevel=.012, shade=.8, **w)
    for s in (-1, 1):
        k.box(s * .5, .02, .24, .045, .74, .42, 'walnut', bevel=.008, shade=.95, **w)
    k.box(0, .74, .27, 1.07, .045, .5, 'walnut', bevel=.014, shade=1.25, **w)
    k.box(0, .785, .5, 1.03, .06, .025, 'gold', bevel=.006, mat=(.9, .35), shade=.75)
    rot = rx(-.28)
    k.box(0, .8, .36, .36, .025, .2, 'plastic', bevel=.008, rot=rot, mat=(.2, .4), shade=.25)
    k.box(0, .828, .352, .31, .004, .15, sub(K.SCREEN, .1, .1, .9, .8), bevel=0, rot=rot, mat=(0, .2), lit=.55)
    k.sweep([(-.33, .785, .4), (-.33, .95, .39), (-.31, 1.05, .33), (-.27, 1.09, .26)], .008, 'steel', seg=5, mat=(.6, .4), shade=.4)
    k.tube((-.27, 1.09, .26), (-.245, 1.1, .21), .017, 'rubber', seg=8, mat=(0, .9))
    k.box(.33, .787, .27, .21, .008, .28, (1024 + 372, 860, 60, 50), bevel=0, skip='y-', mat=CLOTH, rot=ry(.12))
    # Poltrona: seduta bombata, schienale a tre cannelli, braccioli di noce.
    k.box(0, .02, -.22, .16, .34, .16, 'iron', bevel=.01, mat=(.6, .5), shade=.8)
    k.box(0, .33, -.2, .78, .14, .5, bevel=.055, shade=.95, **leather)
    k.box(0, .28, -.2, .8, .07, .5, 'walnut', bevel=.01, shade=.8, **w)
    lean = rx(-.12)
    for i in (-1, 0, 1):
        c = np.array([i * .26, 0, 0])
        k.box(c[0], .47, -.47, .262, .72, .13, bevel=.05, rot=lean, **leather)
    k.box(0, .4, -.55, .84, .8, .05, 'walnut', bevel=.02, rot=lean, shade=.9, **w)
    k.tube((-.42, 1.2, -.585), (.42, 1.2, -.585), .03, 'walnut', seg=8, mat=(0, .45), shade=1.3)
    for s in (-1, 1):
        k.box(s * .43, .58, -.24, .07, .05, .46, 'walnut', bevel=.018, shade=1.3, **w)
        k.box(s * .43, .32, -.08, .05, .27, .05, 'walnut', bevel=.01, shade=1.1, **w)
    return k.done(rays=32, reach=.3)


def tribune(seed):
    """Tribuna dell'aula: corpo di noce a specchi, sigillo, piano inclinato, due microfoni."""
    k = Kit(seed)
    w = dict(mat=(0, .5), grain=1.)
    k.box(0, 0, 0, 1.62, .12, .9, 'walnut', bevel=.02, shade=.8, **w)
    k.box(0, .1, 0, 1.5, 1.05, .78, 'walnut', bevel=.012, **w)
    for z in (-1, 1):
        for i in (-1, 0, 1):
            k.box(i * .48, .24, z * .395, .42, .76, .03, 'walnut', bevel=.016, shade=1.5, **w)
            k.box(i * .48, .3, z * .41, .33, .64, .02, 'walnut', bevel=.006, shade=1.05, **w)
        k.tube((0, .64, z * .42), (0, .64, z * .445), .17, SEAL, seg=24, cap=SEAL, mat=(.85, .35), lit=.25)
    for y, t, g in ((1.12, 1.62, .05), (1.17, 1.78, .035)):
        k.box(0, y, 0, t, g, t * .5 + .1, 'walnut', bevel=.014, shade=1.25, **w)
    k.box(0, 1.1, 0, 1.56, .02, .84, 'gold', bevel=.004, mat=(.9, .35), shade=.75)
    k.box(0, 1.22, .05, .7, .03, .46, 'walnut', bevel=.008, rot=rx(.16), shade=1.4, **w)
    k.box(0, 1.262, .04, .42, .006, .3, (1024 + 372, 860, 60, 50), bevel=0, skip='y-', mat=CLOTH, rot=rx(.16))
    for s in (-1, 1):
        k.tube((s * .45, 1.2, .1), (s * .45, 1.225, .1), .06, 'iron', seg=16, mat=(.5, .5))
        k.sweep([(s * .45, 1.22, .1), (s * .44, 1.4, .1), (s * .36, 1.56, .16), (s * .27, 1.61, .24)], .011, 'steel', seg=8, mat=(.6, .4), shade=.45)
        k.tube((s * .27, 1.61, .24), (s * .23, 1.625, .29), .026, 'rubber', seg=12, mat=(0, .9))
        k.ring((s * .285, 1.605, .222), .02, .004, axis='x', seg=10, side=4, surf='gold', mat=(.9, .3), lit=.6)
    k.tube((.62, 1.205, .12), (.62, 1.33, .12), .036, K.GLASS, seg=14, mat=(.1, .1), shade=1.4)
    return k.done(rays=40, reach=.35)


def sofa(seed):
    """Divano di velluto per le sale d'attesa: lungo 3.4 m, schienale verso -z."""
    k = Kit(seed)
    q = dict(surf='fabric', tint=1, mat=(0, .7), grain=.8)
    k.box(0, .1, 0, 3.4, .16, .95, 'walnut', bevel=.02, mat=(0, .5))
    for s in (-1, 1):
        for z in (-.38, .38):
            k.tube((s * 1.58, 0, z), (s * 1.58, .11, z), .025, 'walnut', r2=.045, seg=10, mat=(0, .5))
        k.box(s * 1.6, .24, .0, .22, .4, .95, bevel=.08, **q)
        k.tube((s * 1.6, .64, -.47), (s * 1.6, .64, .5), .12, 'fabric', seg=14, tint=1, mat=(0, .7), shade=.95)
    for i in range(3):
        k.box(-.98 + i * .98, .25, .08, .965, .23, .78, bevel=.075, **q)
        for j in range(2):
            k.box(-1.225 + i * .98 + j * .49, .4, -.36, .485, .62, .22, bevel=.08, rot=rx(-.14), **q)
            for y in (.62, .84):
                k.tube((-1.225 + i * .98 + j * .49, y, -.215 - (y - .5) * .14), (-1.225 + i * .98 + j * .49, y, -.2 - (y - .5) * .14), .018, 'gold', seg=8, mat=(.8, .4))
    k.box(0, .25, -.47, 3.36, .78, .06, 'walnut', bevel=.02, mat=(0, .5), shade=.9)
    return k.done(rays=32, reach=.35)


def detector(seed):
    """Metà di un varco metal detector: pannello laterale con quadro e spia. Il passaggio sta verso -x."""
    k = Kit(seed)
    k.box(0, 0, 0, .62, .05, 1.0, 'iron', bevel=.012, mat=(.5, .6))
    k.box(0, .05, 0, .2, 2.05, .84, 'plastic', bevel=.05, mat=(.05, .5), shade=.62)
    for s in (-1, 1):
        k.box(s * .1, .22, 0, .02, 1.7, .6, 'plastic', bevel=.008, mat=(.05, .4), shade=.4)
        for i in range(6):
            k.box(s * .113, .32 + i * .26, 0, .006, .02, .5, 'steel', bevel=.002, mat=STEEL, shade=.9)
    for z in (-1, 1):
        k.box(0, .3, z * .425, .1, 1.5, .012, 'rubber', bevel=.004, mat=(0, .8))
        for i in range(8):
            k.box(0, .42 + i * .16, z * .433, .035, .07, .006, (1024 + 940, 2048 + 150, 24, 20), bevel=0, mat=(0, .3), lit=.35 if i > 2 else .75)
        k.box(0, 1.86, z * .43, .13, .16, .03, 'plastic', bevel=.006, front=sub(K.SCREEN, .1, .1, .9, .8), back=sub(K.SCREEN, .1, .1, .9, .8), mat=(.1, .3), lit=.45)
    k.box(0, 2.09, 0, .3, .06, .9, 'plastic', bevel=.02, mat=(.05, .5), shade=.5)
    return k.done(rays=32, reach=.25)


def beacon(seed):
    """Lampada di servizio con gabbia: la luce, separata, cambia colore a lavoro finito."""
    k = Kit(seed)
    k.tube((0, -.13, 0), (0, -.075, 0), .1, 'iron', seg=16, mat=(.5, .6), shade=1.2)
    k.tube((0, -.075, 0), (0, -.06, 0), .078, 'steel', seg=16, mat=STEEL)
    k.ring((0, .03, 0), .083, .007, axis='y', seg=16, side=5, surf='steel', mat=STEEL)
    a = np.linspace(0, PI, 9)
    for t in (0, PI / 3, PI * 2 / 3):
        k.sweep(np.c_[np.cos(a) * .083 * math.cos(t), -.06 + np.sin(a) ** .6 * .165, np.cos(a) * .083 * math.sin(t)], .007, 'steel', seg=5, mat=STEEL)
    return k.done(rays=16, reach=.1, floor=False)


def scanned(path, paint):
    """Mesh ridotta da scan.py: porta già coordinate, tinta e materia."""
    d = np.load(path)
    k = Kit(1)
    k.add(d['p'], d['n'], d['uv'], d['f'], tint=0, shade=float(d['shade']) if 'shade' in d else 1.)
    if 'k' in d:
        k.k[0][:, 1:] = d['k']
    return k.done(rays=40, reach=.4)


def build(folder):
    m = {}
    for i in range(3):
        m[f'old{i}'] = shelf('old', 11 + i)
        m[f'new{i}'] = shelf('new', 31 + i)
    for i in range(2):
        m[f'bind{i}'] = shelf('bind', 51 + i)
        m[f'cart{i}'] = shelf('cart', 71 + i)
    for i, rows in enumerate(([0, 3, 1, 4, 7, 2], [6, 2, 3, 1, 0, 5], [4, 7, 5, 3, 1, 0])):
        m[f'rack{i}'] = server(rows, 91 + i)
    m['vault'] = lockers(5)
    m['elec0'], m['elec1'] = switchgear(0, 6), switchgear(1, 7)
    m['console'], m['valve'], m['wheel'] = console(1), valve(2), wheel(3)
    m['desk'], m['pc'], m['cabinet'] = desk(4), pc(5), cabinet(6)
    m['crate'], m['barrel'], m['container'], m['jersey'] = crate(7), barrel(8), container(9), jersey(10)
    m['vending'], m['stove'], m['fridge'] = vending(11), stove(12), fridge(13)
    m['cargo'], m['ballots'], m['seals'] = cart(False, 14), cart(True, 15), sealcrate(16)
    m['capsule'], m['horn'], m['transformer'] = capsule(17), horn(18), transformer(19)
    m['bed1'], m['bed2'] = bed(False, 20), bed(True, 21)
    m['lamppost'], m['craneleg'] = lamppost(22), crane_leg(23)
    m['files'], m['safe'], m['atm'], m['relic'] = files(24), safe(25), atm(26), relic(27)
    m['bath'], m['toilet'] = bath(28), toilet(29)
    m['podium'], m['urn'], m['press'], m['briefcase'] = podium(30), urn(31), press(32), briefcase(33)
    m['chandelier'], m['sink'] = chandelier(34), sink(35)
    m['tome'], m['carton'], m['blade'], m['tray'] = tome(1), carton(1), blade(1), tray(1)
    m['chair'] = chair(36)
    m['engine'], m['porthole'], m['windlass'], m['beacon'] = engine(37), porthole(38), windlass(39), beacon(40)
    m['totem'] = totem(41)
    m['bench'], m['tribune'], m['sofa'], m['detector'] = bench(42), tribune(43), sofa(44), detector(45)
    for name in ('car', 'wreck'):
        if os.path.exists(f'{folder}/{name}.npz'):
            m[name] = scanned(f'{folder}/{name}.npz', name == 'car')
    return m
