"""Atlanti 512 px per zombieGeometry in actors.js, base color + normali OpenGL, AO e ruvidità.

Il file senza suffisso è la mappa sRGB. Tutte le altre mappe sono dati lineari.
Coordinate in pixel da sinistra e dall'alto. Centro busto anteriore a 128, posteriore
a 384. Maniche centrate a 26, 230, 282 e 486. Y = 512 * (.98 - .96 * y / top).
Sotto le mani, due inserti [206,326,306,380] e [206,386,306,440] mostrano i
profili delle calzature. shoeGeometry in questa versione dell'APK non ha ancora UV.
L'eventuale accessorio separato occupa [206,449,306,510].
"""
import math
import random
from zlib import crc32

import numpy as np
from PIL import Image, ImageDraw, ImageColor
from scipy.ndimage import gaussian_filter as blur

from asset_common import ASSETS, ROSTER

SIDE = 512
S = 3
DEST = ASSETS / "actor-media"
LAYERS = ("", "-normal", "-roughness", "-ao")

# Colori quando nell'archetipo è indicato il taglio ma non il colore dell'abito.
PALETTE = {
    "dark_suit_red_tie": ("#212630", "#f7f2e8", "#a21821"),
    "open_collar_bloodstained_suit": ("#32363a", "#ebdfd4", None),
    "offshore_charcoal_suit": ("#383d46", "#e7f2fc", "#234863"),
    "dark_trench_gloves": ("#242627", "#2f3035", None),
    "blue_parliament_suit": ("#233f63", "#eff6fa", "#356fa6"),
    "pinstripe_vest_suit": ("#343140", "#efe4d5", "#84444b"),
    "velvet_jacket_tie": ("#492235", "#fbf1dc", "#211e2c"),
    "presidential_dark_suit": ("#1e2537", "#ebedf3", "#a44753"),
}
GOLD = (213, 159, 71)
STEEL = (167, 174, 178)
INK = (14, 14, 19)


def mix(c, d):
    return tuple(max(0, min(255, v + d)) for v in c)


def recipes():
    for z in ROSTER["regularEnemyArchetypes"]:
        suit, shirt, tie = PALETTE[z["outfit"]]
        yield z["id"], dict(z, suitHex=suit, shirtHex=shirt, tieHex=tie)
    for b in ROSTER["levelBosses"]:
        if b.get("outfitId"):
            continue
        yield b["id"], dict(b["visualRecipe"], outfit=b["outfitPreset"])
        if "phase2" in b:
            yield "baal", dict(suitHex="#36211b", shirtHex="#19161a",
                               hairHex="#251516", skinHex="#39221c",
                               outfit=b["phase2"]["formPreset"])


class Painter:
    """Un'unica geometria vettoriale su tre superfici, senza rilievi da luminanza."""
    def __init__(self, base):
        size = (SIDE*S, SIDE*S)
        self.images = (Image.new("RGB", size, base), Image.new("L", size, 100),
                       Image.new("L", size, 188))
        self.ctx = [ImageDraw.Draw(im) for im in self.images]

    def shape(self, method, xy, c, h, r, **kw):
        pts = [round(x*S) for x in xy]
        for ctx, v in zip(self.ctx, (c, h, r)):
            if v is not None:
                getattr(ctx, method)(pts, fill=v, **kw)

    def poly(self, xy, c, h=120, r=185):
        self.shape("polygon", xy, c, h, r)

    def box(self, x, y, w, t, c, h=120, r=185):
        self.shape("rectangle", (x, y, x+w, y+t), c, h, r)

    def dot(self, x, y, radius, c, h=148, r=76, sy=1):
        self.shape("ellipse", (x-radius, y-radius*sy, x+radius, y+radius*sy), c, h, r)

    def line(self, xy, c, w=1, h=None, r=None):
        self.shape("line", xy, c, h, r, width=max(1, round(w*S)), joint="curve")

    def button(self, x, y, c=STEEL, size=2.3):
        self.dot(x, y+.7, size+.7, INK, 117, 145)
        self.dot(x, y, size, c, 166, 65)
        self.dot(x+.25, y+.25, size*.64, mix(c, -55), 148, 101)
        self.line((x-size*.57, y-size*.57, x, y-size*.7), mix(c, 86), .75, 171, 53)
        for dx in (-.6, .6):
            self.dot(x+dx, y, .35, INK, 136)

    def finish(self, seed):
        c, h, r = (np.asarray(im.resize((SIDE, SIDE), Image.Resampling.LANCZOS),
                              dtype=np.float32) for im in self.images)
        rng = np.random.default_rng(seed)
        y, x = np.indices(h.shape, dtype=np.float32)
        # Trama diagonale, pieghe profonde a ginocchia, fianchi, polsi e schiena.
        grain = rng.standard_normal(h.shape, dtype=np.float32)
        twill = np.sin((x + y*.73 + .33*np.sin(y*.28))*2.57)
        u = (x % 256)-128
        a = np.abs(u)
        leg = (a-31)/32
        arm = (a-102)/26
        silk = (r > 140).astype(np.float32)
        wave = np.zeros_like(h)

        def crease(at, width, amount, weight):
            t = (y-at)/width
            wave[:] += weight*amount*t*np.exp(-t*t)

        legs = np.exp(-leg**4)
        arms = np.exp(-arm**4)
        chest = np.exp(-(a/68)**6)
        for yp, tilt in ((164, -11), (174, 6), (191, -13), (235, 4)):
            crease(yp + tilt*arm + np.sin(u*.19)*1.5, 5, 17, arms)
        for yp, tilt in ((293, 8), (306, -12), (353, 6), (362, -6), (446, 9), (458, -4)):
            crease(yp+tilt*leg + np.sin(u*.15)*1.2, 4.7, 17, legs)
        for yp, tilt in ((147, .4), (173, -.31), (184, -.28), (258, -.23)):
            crease(yp+tilt*a, 6, 12, chest)
        wave += (8*np.exp(-((leg+.09*np.sin(y/30))/.13)**2)
                 - 5*np.exp(-((leg+.14)/.2)**2))*(y > 279)*legs
        wave *= silk
        # Rilievo indipendente dal pigmento, normali tangenti +Y verso l'alto.
        height = blur(h, .69) + wave
        gy, gx = np.gradient(height)
        bump = (.27*twill + grain*.4)*silk
        n = np.stack((-gx+bump, gy+bump, np.full_like(h, 17)), axis=2)
        n /= np.linalg.norm(n, axis=2, keepdims=True)
        cavities = np.maximum(blur(height, 2.2)-height, 0)
        seams = np.maximum(blur(height, 6)-height, 0)
        ao = 255 - 2.6*cavities - 1.65*seams
        r += (3*grain + 2.5*twill)*silk
        dye = (grain*2.15 + twill*1.9 + wave*.57)*silk
        c += dye[..., None]
        to_image = lambda v: Image.fromarray(np.uint8(np.clip(v+.5, 0, 255)))
        return (to_image(c), to_image((n+1)*127.5), to_image(r), to_image(ao))


def footwear(p, sneaker, boot, bronze):
    # Due fianchi distinti, entrambi con tre strisce intere nel caso presidenziale.
    for y, side in ((327, 1), (387, -1)):
        def path(points):
            return [q for x, dy in zip(points[::2], points[1::2])
                    for q in (256+side*(x-49), y+dy)]
        leather = (240, 240, 236) if sneaker else ((84, 49, 29) if bronze else (34, 30, 30))
        seam = (167, 174, 178) if sneaker else (72, 64, 59)
        sole = (214, 214, 206) if sneaker else (18, 15, 17)
        p.poly(path([3, 10, 23, 16, 36, 4, 67, 24, 89, 29, 96, 35, 95, 44,
                     67, 47, 4, 45, 1, 38]), leather, 139, 103)
        p.poly(path([2, 10, 23, 15, 36, 4, 48, 12, 38, 17, 26, 21, 4, 17]),
               mix(leather,-45), 146, 127)
        p.poly(path([1, 37, 46, 39, 72, 38, 96, 34, 96, 44, 80, 48, 3, 48]),
               sole, 154, 164)
        p.line(path([3,40,47,42,72,41,95,37]), mix(sole, 20), 1.1, 152)
        p.line(path([3,47,77,47,94,43]), mix(sole,-50), 1.3, 141)
        p.line(path([16,17,18,29,25,38]),seam,1,128)
        p.line(path([66,25,72,27,78,38]),seam,1,128)
        for i in range(5):
            d = i*5
            p.dot(256+side*(d-11),y+9+3*i,1.35,seam,125)
            p.line(path([d+38, 9+i*3,d+44,9+i*3]), mix(leather, 15), 1.8, 151)
        if sneaker:
            for i in range(3):
                x = 26+10*i
                p.poly(path([x,38,x+10,15+i*4,x+16,16+i*4,x+6,38]),(8,8,10),151,97)
            for x in range(5,91,3):
                p.line(path([x,45,x,47]),mix(sole,-30),.55,144)
        if boot:
            p.box(207, y, 26, 13, leather, 141, 96)


def scalp(p, color, hair, key, rng):
    for center in (128, 384):
        p.box(center-72, 0, 144, 82, color, 94, 143)
        rear = center == 384
        line = 59 if rear else 23
        if key in ("z6", "z1", "corrupt_cash_boss"):
            line -= 10
        if key in ("z8", "final_boss_z8", "z4", "blade_syndicate_boss"):
            hair = tuple((v*3+s)//4 for v, s in zip(hair,color))
        p.poly([center-72,0,center+72,0,center+72,line-6,center+14,line-6,
                center+7,line,center-8,line,center-14,line-6,center-72,line-6],hair,115,187)
        for i in range(140):
            x = rng.uniform(-22,22)
            y = rng.uniform(2, line-max(0,(abs(x)-7)*.55))
            p.line([center+x-2,y-5,center+x,y+.6], mix(hair,rng.randint(-17,20)),.6,119)
        if key == "desert_insurgent_boss":
            for i in range(5):
                y = 16+i*(10 if rear else 3.4)
                p.line([center-51,y-6,center,y,center+52,y-8],mix(hair,-29),7,133)
                p.line([center-51,y-7,center,y-1,center+52,y-9],hair,5,142)
        if key == "candelabrum_boss":
            p.dot(center, 12, 19, (21,24,29),128,188,.64)
            p.line([center-14,18,center,21,center+14,18], (81,84,89),.9,135)
        p.line([center-21,55,center-19,68,center,81,center+19,68,center+21,55],
               mix(color,-33),4,99,148)


def tailor(identifier, recipe):
    seed = crc32(identifier.encode("ascii"))
    rng = random.Random(seed)
    color = ImageColor.getrgb
    c = color(recipe.get("suitHex") or recipe["jacketHex"])
    shirt = color(recipe.get("shirtHex") or recipe.get("tunicHex", "#f1efea"))
    tie = color(recipe["tieHex"]) if recipe.get("tieHex") else None
    pants = color(recipe["pantsHex"]) if "pantsHex" in recipe else mix(c,-4)
    skin = color(recipe["skinHex"])
    hair = color(recipe["hairHex"])
    key = identifier
    young = key in ("z2", "knife_assassin_boss")
    coat = key in ("z4", "blade_syndicate_boss")
    olive = key == "desert_insurgent_boss"
    bronze = key == "baal"
    dictator = key == "bunker_commander_boss"
    cash = key == "corrupt_cash_boss"
    stripes = key == "z6"
    black = key == "final_boss_z8"
    metal = GOLD if key in ("z5","z7","corrupt_cash_boss","candelabrum_boss","baal") else STEEL
    if coat:
        shirt = (37,35,38)
    if dictator:
        shirt, tie = (189,163,125), INK
    if olive:
        pants = mix(shirt,-34)
    p = Painter(c)
    edge = mix(c,-11)
    stitches = mix(c,23)
    hem = 310 if coat else 277
    for cx in (128,384):
        p.box(cx-72, 244, 144, 268, pants, 103, 189)
        for s in (-1,1):
            for dx, val in ((1,-11),(4,-6),(11,5),(61,-7)):
                p.line([cx+s*dx,265,cx+s*(dx+2),354,cx+s*dx,486],
                       mix(pants,val),3,101+val)
            p.line([cx+s*58,267,cx+s*60,349,cx+s*54,471],mix(pants,15),.75,111)
            p.line([cx+s*8,278,cx+s*11,310,cx+s*9,375],mix(pants,-10),2,95)
            if dictator or bronze:
                base = (26,24,25) if dictator else (50,31,27)
                p.box(cx-72 if s == -1 else cx,376,72,136,base,128,95)
                p.box(cx-72 if s == -1 else cx,375,72,7,mix(base,17),142,99)
                p.line([cx+s*12,390,cx+s*13,433,cx+s*12,461],mix(base,17),1,141)
                p.button(cx+s*43,380,metal,2)
            else:
                p.box(cx-72,469,144,43,(26,23,22),115,105)
                p.box(cx-72,463,144,5,mix(pants,10),131,169)
        if olive:
            p.box(cx-72,193,144,134,shirt,115,189)
            for x in range(-65,67,13):
                p.line([cx+x,256,cx+x+4,327],mix(shirt,-14),1.6,107)
            p.box(cx-72,321,144,2,mix(shirt,-30),122,169)
        p.poly([cx-72,62,cx+72,62,cx+72,hem-4,cx+22,hem,cx+7,hem-4,
                cx,hem-36,cx-7,hem-4,cx-22,hem,cx-72,hem-4],c,119,189)
        p.line([cx-72,hem-5,cx-23,hem-1,cx-9,hem-4,cx,hem-39,
                cx+9,hem-4,cx+23,hem-1,cx+72,hem-5],edge,1.5,121)
        for s in (-1,1):
            p.line([cx+s*59,78,cx+s*50,118,cx+s*51,152,cx+s*42,198,
                    cx+s*52,263],edge,1.2,110)
            p.line([cx+s*60,78,cx+s*52,118,cx+s*53,154,cx+s*45,199,
                    cx+s*55,263],mix(c,8),1,120)
            p.line([cx+s*23,80,cx+s*53,93,cx+s*71,100],stitches,.85,129)
            if dictator or olive or coat:
                p.line([cx+s*35,87,cx+s*70,97],edge,10,153)
                p.line([cx+s*35,86,cx+s*70,96],mix(c,14),7,159)
                p.button(cx+s*38,87,metal,2)
        if stripes:
            for dx in range(-68,70,6):
                p.line([cx+dx,72,cx+dx*.94,185,cx+dx,279],mix(c,37),.63,126)
            for dx in range(-68,70,6):
                p.line([cx+dx,279,cx+dx,465],mix(pants,29),.63,110)
    scalp(p,skin,hair,key,rng)
    p.line([384,78,384,239,386,277],edge,1.6,109)
    p.line([385,78,385,238,387,277],mix(c,11),.7,125)
    p.poly([337,88,356,68,412,68,431,88,410,83,358,83],shirt,126)
    p.poly([331,92,357,71,411,71,437,92,410,85,358,85],mix(c,10),136)
    p.line([332,92,358,85,410,85,436,92],edge,1.2,124)
    # Maniche e polsini. La mano sinistra è a destra vista di fronte.
    for l in (0,200,256,456):
        onleft = l in (200,256)
        fill = (27,25,27) if coat else skin
        p.box(l,0,55.8,324,c,117,185)
        if stripes:
            for x in range(l+2,l+56,6):
                p.line([x,70,x-1,165,x+1,251],mix(c,31),.65,120)
        p.line([l+7,90,l+10,184,l+8,246],edge,1,108)
        p.box(l,250,55.8,69,fill,99,102 if coat else 153)
        for x in (9,18,28,37,44):
            p.line([l+x+3,268,l+x,285,l+x+1,308],mix(fill,-18),1,91)
        p.box(l,247,55.8,6,shirt,127,162)
        p.box(l,244,55.8,3,mix(c,13),141,185)
        for y in (227,233,239):
            p.button(l+(43 if l<256 else 13), y,mix(c,54),1.9)
        if cash and onleft:
            p.box(l,252,55.8,10,mix(GOLD,-32),143,65)
            for x in range(l+2,l+56,4):
                p.box(x,252,1.7,9,GOLD,148,62)
            p.dot(l+27,257,10,GOLD,163,61)
            p.dot(l+27,257,7,(32,31,31),155,46)
            p.line([l+23,253,l+27,257,l+32,254],GOLD,1,168)
        if dictator and onleft:
            p.box(l,123,55.8,33,(159,30,24),139,179)
            p.dot(l+27,139,13,(234,222,199),141,173)
            p.poly([l+27,131,l+34,139,l+27,147,l+20,139],INK,147)
    if olive:
        p.poly([101,69,128,79,155,69,158,111,135,222,137,281,119,281,121,222,98,111],
               shirt,125,179)
    else:
        p.poly([101,69,128,79,155,69,158,111,145,145,128,184,111,145,98,111],
               shirt,125,179)
    if young or black or coat or olive:
        p.poly([109,67,128,76,147,67,128,122 if young else 96],mix(skin,-23),98,159)
        for y in range(124,178,17):
            p.button(128,y,mix(shirt,-25),1.75)
    for s in (-1,1):
        p.poly([128+s*20,64,128+s*31,77,128+s*20,107,128,81],mix(shirt,-35),125)
        p.poly([128+s*19,64,128+s*29,78,128+s*18,102,128,80],shirt,142)
    if tie:
        p.poly([118,82,138,82,133,98,123,98],mix(tie,-22),157,127)
        p.poly([118,82,137,82,131,95,125,95],tie,166,123)
        p.poly([124,94,132,94,138,153,128,183,118,153],tie,150,129)
        p.line([125,97,121,155],mix(tie,28),1.3,159)
        p.line([130,98,135,155],mix(tie,-29),1.2,142)
        if key in ("z1","z3","z5","z8"):
            for y in range(105,160,10):
                w = 3+(y-94)/12
                p.line([128-w,y+4,128+w,y-2],mix(tie,40),1,151)
        if key in ("z7","z1","incinerator_boss"):
            p.box(118,141,20,2,metal,169,61)
    if stripes:
        p.poly([92,111,128,152,164,111,162,222,129,247,94,217],(69,63,70),155,175)
        for y in range(163,226,16):
            p.button(128,y,GOLD,2.4)
    for s in (-1,1):
        def side(points):
            return [v for x, y in zip(points[::2],points[1::2]) for v in (128+x*s, y)]
        wide = 31 if not olive else 21
        end = 185 if not (stripes or olive) else 227
        p.poly(side([21,63,44,85,33,96,46,99,wide,148,0,end+7,19,122]),
               edge,140,165)
        lapel = side([21,63,41,85,30,95,44,98,wide,141,0,end,17,126])
        p.poly(lapel,mix(c,14),158,128 if key=="z7" else 168)
        p.line(lapel[:10],mix(c,30),1.2,165)
        p.line(lapel[8:12],mix(c,22),1.2,165)
        p.line(side([21,67,18,126,0,end]),mix(c,30),1,164)
        p.line(side([40,101,wide-2,140,4,end-10]),mix(c,26),.65,162)
        p.line(side([23,91,30,95]),edge,1,145)
        if not stripes:
            p.line(side([0,185,0,236,10,hem-7]),edge,1.6,118)
        if cash:
            for dx, lift in ((0,0),(7,-5),(15,0)):
                p.poly(side([28+dx,222,26+dx,197+lift,45+dx,192+lift,47+dx,218]),
                       (125,146,101),144,177)
                p.line(side([29+dx,218,28+dx,198+lift,43+dx,195+lift,45+dx,214]),
                       (211,203,137),1.3,148)
                p.dot(128+s*(36+dx),206+lift,4,(70,81,54),153,174)
                p.line(side([28+dx,212+lift,45+dx,208+lift]),(228,202,157),4,153)
        p.poly(side([28,219,66,215,66,227,29,231]),edge,124)
        p.poly(side([28,217,66,214,65,224,29,228]),mix(c,7),143)
        p.line(side([28,217,66,214]),stitches,1,149)
        if olive or dictator:
            p.poly(side([34,123,65,123,64,163,50,168,34,162]),mix(c,7),137)
            p.box(128+s*50-3,124,6,40,mix(c,17),146)
            p.poly(side([33,122,66,122,66,132,50,139,33,132]),mix(c,23),151)
            p.button(128+s*49,132,STEEL,2)
        if coat:
            for y in range(164,249,21):
                p.button(128+s*14,y,(88,89,91),2.6)
    if not (stripes or coat or olive):
        for y in (193,218):
            p.button(128,y,mix(c,57),2.8)
    if not (olive or dictator):
        p.poly([162,131,170,123,177,128,183,120,190,126,192,132],
               shirt if not coat else mix(c,29),141)
        p.line([161,135,196,131],edge,7,130)
        p.line([161,134,196,130],mix(c,17),4,145)
    if young:
        for cx,cy in ((94,119),(143,165),(217,212)):
            for _ in range(47):
                x,y = rng.gauss(cx,10),rng.gauss(cy,13)
                rad = .32 + rng.random()**5*3
                shade = rng.choice([(87,17,16),(121,26,21),(142,32,28)])
                p.dot(x,y,rad,shade,149,82,1.3)
                if rad > 2.6:
                    p.line([x,y,x+.7,y+10],shade,.86,153,83)
    if key == "trump":
        p.poly([119,149,137,149,141,251,128,270,115,251],tie,171,122)
        p.line([121,149,118,249,128,264],mix(tie,24),1.2,175)
        p.line([135,149,139,249,128,266],mix(tie,-33),1,166)
    if key == "blade_syndicate_boss":
        for s in (-1,1):
            p.line([128+s*35,96,128+s*42,99,128+s*29,141,128,184],
                   (94,97,100),1,168,63)
            p.line([128+s*36,87,128+s*66,95],(77,78,82),1,165,83)
            p.poly([128+s*39,115,128+s*43,106,128+s*48,106,128+s*39,119],
                   STEEL,160,64)
            p.poly([128+s*46,115,128+s*50,106,128+s*55,106,128+s*46,119],
                   STEEL,160,64)
    if key == "candelabrum_boss":
        for s in (-1,1):
            for t in np.linspace(0,1,34):
                p.dot(128+s*(1-t)*29,80+73*t-.9*math.sin(math.pi*t),1.43,
                      GOLD if int(34*t)%2 else mix(GOLD,47),182,54)
        for s in (-1,1):
            p.line([128,166+s*12,138,166-s*6,118,166-s*6,128,166+s*12],GOLD,2.3,192,48)
        p.line([179,100,179,119],GOLD,1.4,164,52)
        p.line([174,119,184,119],GOLD,1.4,164,52)
        for dx in (3,6,9):
            p.line([179-dx,100,179-dx,103+dx,179,106+dx,179+dx,103+dx,179+dx,100],
                   GOLD,1.2,163,54)
    if dictator or coat:
        p.box(56,212,144,14,(31,28,28),158,112)
        p.box(115,211,26,16,metal,167,71)
        p.box(118,214,20,10,mix(c,-11),163,109)
        p.box(128,217,10,2,metal,176,68)
    if key == "incinerator_boss":
        p.line([244,463,244,452,268,452,268,463],INK,5,135,98)
        p.box(209,460,94,46,(132,143,148),154,65)
        p.box(212,463,88,39,(75,82,84),146,89)
        for x in range(218,300,9):
            p.box(x,466,3,33,(119,129,130),167,87)
        for x in (224,279):
            p.box(x,458,10,10,STEEL,169,47)
        p.box(214,466,81,2,(197,207,215),161,53)
    if bronze:
        for cx in (128,384):
            for s in (-1,1):
                for i in range(6):
                    y = 78+i*25
                    p.poly([cx+s*2,y+30,cx+s*67,y,cx+s*67,y+17,cx+s*2,y+49],
                           (85+i*6,44+i*4,25+i*2),142,82)
                    p.line([cx+s*2,y+30,cx+s*67,y],(207,127,54),3,171,56)
                    p.line([cx+s*2,y+36,cx+s*67,y+6],(114,66,37),1.3,164,72)
                    p.button(cx+s*55,y+12,GOLD,2)
            p.poly([cx,94,cx+23,145,cx,204,cx-23,145],INK,170,65)
            p.line([cx,94,cx+23,145,cx,204,cx-23,145,cx,94],GOLD,2,182,52)
            p.poly([cx,120,cx+9,148,cx,180,cx-9,148],(244,81,22),183,61)
            p.line([cx,136,cx,167],(255,211,103),3,191,56)
    footwear(p, recipe.get("footwear") == "white_adidas_3stripes", dictator, bronze)
    return p.finish(seed)


def valid(path):
    try:
        with Image.open(path) as im:
            im.load()
            return im.format == "WEBP" and im.size == (SIDE, SIDE)
    except (OSError, ValueError):
        return False


def main():
    if not DEST.is_dir():
        raise FileNotFoundError("Estrarre prima l'APK con bootstrap_project.py")
    count = 0
    for key, spec in recipes():
        files = [DEST / f"outfit_{key}{suffix}.webp" for suffix in LAYERS]
        if all(map(valid,files)):
            continue
        for path, im, q in zip(files, tailor(key,spec), (97,91,88,88)):
            if not valid(path):
                im.save(path, format="WEBP", quality=q, method=5)
                if not valid(path):
                    raise OSError(path)
                count += 1
        print(f"  {key}  {spec['outfit']}", flush=True)
    print(f"Mappe costume create: {count}")


if __name__ == "__main__":
    main()
