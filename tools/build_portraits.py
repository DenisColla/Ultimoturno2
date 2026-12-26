"""Static illustrated heads for Ultimo Turno. Draw at 3x, downsample once.
Run python tools/build_portraits.py. Existing valid game textures are preserved.
"""
import math
import random

from PIL import Image, ImageColor, ImageDraw
from asset_common import ASSETS, ROSTER, own_looks

S = 3
SIZE = 512
INK = "#291e22"
IVORY = "#fff6dc"
# Width, jaw radius, cheek radius, eye height, eye spacing, canthal tilt,
# eye opening, brow tension, nose length/width, mouth, iris, chin projection.
PROFILES = {
    "z1": (1.01, 95, 140, 226, 65, 1, 15, 8, 84, 40, "sneer", "#63523e", 4),
    "z2": (.94, 99, 129, 219, 63, 8, 14, 14, 85, 35, "snarl", "#53726f", 8),
    "z3": (.92, 83, 132, 228, 68, 0, 17, -3, 83, 33, "smirk", "#665435", 3),
    "z4": (1.03, 115, 145, 224, 65, 6, 12, 14, 81, 43, "scowl", "#514737", 9),
    "z5": (.99, 81, 143, 231, 66, -5, 15, -6, 88, 42, "frown", "#536478", 9),
    "z6": (1.08, 112, 149, 227, 68, -7, 17, 7, 89, 49, "scowl", "#6a4930", 8),
    "z7": (.91, 87, 136, 232, 63, -6, 14, -3, 92, 38, "grin", "#566c73", 11),
    "z8": (.95, 105, 139, 218, 68, 1, 16, 5, 91, 42, "sneer", "#564331", 15),
    "corrupt_cash_boss": (1.14, 121, 160, 224, 69, -1, 13, 5, 76, 48, "grin", "#684826", 0),
    "knife_assassin_boss": (.95, 105, 137, 219, 64, 10, 11, 16, 86, 37, "snarl", "#33756c", 12),
    "trump": (1.1, 112, 149, 231, 62, -3, 11, 4, 80, 46, "purse", "#54789a", 0),
    "incinerator_boss": (.94, 91, 133, 223, 63, 4, 14, 7, 96, 33, "sneer", "#745337", 11),
    "desert_insurgent_boss": (.9, 87, 128, 228, 65, -4, 16, 0, 88, 38, "smirk", "#452f25", 0),
    "candelabrum_boss": (1.05, 105, 141, 229, 64, -6, 13, 9, 91, 40, "frown", "#54677c", 1),
    "bunker_commander_boss": (1.02, 119, 141, 221, 67, 8, 14, 15, 83, 41, "sneer", "#4b6580", 9),
    "blade_syndicate_boss": (.9, 87, 137, 220, 65, 9, 12, 15, 93, 34, "smirk", "#357474", 8),
    "final_boss_z8": (.94, 90, 139, 213, 65, 2, 13, 12, 97, 44, "scowl", "#624c39", 12),
    "magnate": (1.1, 108, 158, 226, 66, 5, 13, 9, 80, 45, "grin", "#5f7d4a", 3),
    "parliament_clerk": (.86, 76, 124, 236, 60, -9, 12, -4, 104, 30, "purse", "#7d8a5a", 14),
    "parliament_warden": (1.12, 124, 156, 222, 67, 3, 13, 15, 78, 50, "scowl", "#3f6f7a", 5),
    "parliament_marshal": (1.17, 126, 163, 228, 67, -8, 13, 11, 82, 53, "frown", "#5c7896", -2),
    "parliament_idramo": (.93, 88, 137, 214, 66, 6, 15, 9, 95, 38, "grin", "#c9952e", 17),
    "parliament_saliveriscia": (.97, 97, 141, 225, 65, -9, 13, 18, 93, 45, "snarl", "#7fc7dd", 6),
    "baal": (1.03, 94, 142, 223, 64, 14, 17, 19, 84, 40, "fangs", "#fa5b14", 12),
}


def rgb(c):
    return ImageColor.getrgb(c) if isinstance(c, str) else c


def mix(a, b, p):
    return tuple(round(x+(y-x)*p) for x, y in zip(rgb(a), rgb(b)))


def curve(*coords):
    """Expand absolute line, quadratic and cubic segments."""
    points = [coords[0]]
    for seg in coords[1:]:
        if len(seg) == 2:
            points.append(seg)
            continue
        x, y = points[-1]
        a, b, c, d = seg[:4]
        steps = max(6, min(48, int(math.hypot(x - seg[-2], y - seg[-1])*.35)))
        for j in range(1, steps+1):
            t = j/steps
            u = 1-t
            if len(seg) == 4:
                points.append((u*u*x+2*t*u*a+t*t*c, u*u*y+2*t*u*b+t*t*d))
            else:
                e, f = seg[4:]
                points.append((u**3*x+3*u*u*t*a+3*u*t*t*c+t**3*e,
                               u**3*y+3*u*u*t*b+3*u*t*t*d+t**3*f))
    return points


class Art:
    def __init__(self, im, x=0, y=0, w=1, h=1):
        self.im = im
        self.draw = ImageDraw.Draw(im)
        self.x, self.y, self.w, self.h = x, y, w, h

    def at(self, x, y, w=1, h=1):
        return Art(self.im, self.x+x*self.w, self.y+y*self.h, self.w*w, self.h*h)

    def xy(self, x, y):
        return round(S*(self.x+x*self.w)), round(S*(self.y+y*self.h))

    def shape(self, fill, *coords, line=None, lw=2):
        pts = [self.xy(x,y) for x,y in curve(*coords)]
        if fill:
            self.draw.polygon(pts, fill)
        if line:
            self.draw.line(pts+[pts[0]], line, width=round(lw*S), joint="curve")

    def stroke(self, line, lw, *coords):
        self.draw.line([self.xy(x,y) for x,y in curve(*coords)], line,
                       width=max(1,round(lw*S)), joint="curve")

    def oval(self, fill, x, y, rx, ry, line=None, lw=2):
        x1,y1 = self.xy(x-rx, y-ry)
        x2,y2 = self.xy(x+rx, y+ry)
        self.draw.ellipse((min(x1,x2),min(y1,y2),max(x1,x2),max(y1,y2)),
                          fill, line, max(1,round(lw*S)))

    def disc(self, c, x, y, r):
        self.oval(c,x,y,r,r)

    def mirror(self, side):
        return self.at(256,0,side)

    def reflected(self, fill, *half, line=None, lw=2):
        pts = curve(*half)
        self.shape(fill, *[(256+x,y) for x,y in pts],
                   *[(256-x,y) for x,y in pts[::-1]], line=line, lw=lw)


class Portrait:
    def __init__(self, key, recipe):
        self.key = key
        self.r = random.Random("UT:static:"+key)
        self.hair = recipe["hairStyle"]
        self.facial = recipe["facialHair"]
        self.baal = key == "baal"
        self.turban = self.hair=="white_wrapped_turban"
        self.fat = self.facial=="double_chin_clean"
        self.h = rgb(recipe["hairHex"])
        self.s = rgb(recipe["skinHex"])
        self.dark = mix(self.s, "#542524" if not self.baal else "#100e19", .55)
        self.sh = mix(self.s, self.dark,.51)
        self.light = mix(self.s, "#fff3c9" if not self.baal else "#dd742b",.45)
        self.blush = mix(self.s, "#b0382a", .28)
        self.lip = mix(self.s, "#8c332b", .58)
        self.hd = mix(self.h,"#130f17",.47)
        self.hl = mix(self.h, IVORY, .27)
        (w,self.jaw,self.cheek,self.eye,self.space,self.tilt,self.opening,self.brow,
         self.length,self.nose,self.expr,self.iris,self.chin) = PROFILES[key]
        self.bottom = self.eye + self.length
        self.mouth = self.bottom + 47
        self.end = 439+self.chin
        self.im = Image.new("RGBA",(512*S,512*S))
        self.a = Art(self.im, 256*(1-w), 0, w, 1)
        self.old = key in ("z5","z6","z7","trump","z8","candelabrum_boss","final_boss_z8",
                            "parliament_clerk","parliament_marshal","parliament_saliveriscia")
        self.grey = self.facial in ("short_white_stubble_beard","trimmed_white_grey_beard_mustache")

    def head(self):
        a = self.a
        c,j,b = self.cheek,self.jaw,self.end
        for sign in (-1,1):
            t = a.mirror(sign).at(144, self.eye+22, 1.06 if self.old else .92)
            t.shape(self.sh, (-18,-18), (13,-65,56,-48,42,-5),
                    (38,8,29,25,26,45), (24,72,2,70,-12,56), line=INK,lw=3)
            t.shape(self.dark, (-3,1), (12,-37,40,-43,32,-11),
                    (19,-21, 21,3,14,10), (6,20,19,25,11,40), (-4,47,-8,32))
            t.stroke(self.light,3,(4,-18),(22,-44,36,-32,37,-16))
            t.stroke(self.s,4,(19,-16),(15,0,6,5),(21,15,12,28))
            t.oval(self.s,13,51,7,5)
        outline = [(0,47), (104,41,151,111,144,191),(141,218,c+2,246,c,283),
                   (c-2,317,c+3,355,j,385), (j*.72,421,j*.5,b,0,b)]
        if self.fat:
            a.reflected(self.sh,(0,331),(113,330),(142,393,107,427,71,448),
                        (30,469,0,466),line=INK,lw=3)
        a.reflected(self.s,*outline,line=INK,lw=4)
        mask=Image.new("L",self.im.size)
        Art(mask,a.x,a.y,a.w,a.h).reflected(255,*outline)
        layer=self.im.copy()
        for side in (-1,1):
            f=Art(layer,a.x,a.y,a.w,a.h).mirror(side)
            f.shape(self.sh if side==1 else mix(self.s,self.sh,.55), (113,121),
                    (157,180,c-10,230,c-2,282),(c-3,318,c,352,j-2,384),
                    (j*.72,421,j*.5,b-1,0,b-2),(43,424,j*.9,391,99,354),
                    (113,322,90,322,101,290),(120,265,131,232,114,213),(93,175,113,121))
            f.shape(self.dark, (c-2,287),(c,326,c-2,359,j-2,383),
                    (j*.72,421,j*.5,b-2,9,b-2),(57,b-10,j-10,380),(c-15,356,c-2,287))
            y=self.eye
            f.shape(mix(self.blush,self.s,.60), (39,y+44),(63,y+15,107,y+17,126,y+49),
                    (118,y+76,67,y+88,39,y+44))
            f.shape(self.light if side<0 else mix(self.s,self.light,.54),
                    (60,y+44),(85,y+39,109,y+29,117,y+42),
                    (93,y+39,86,y+54,60,y+44))
            f.stroke(self.sh,1.8,(100,y+80),(114,y+78,123,y+68))
            f.stroke(self.dark,1.2,(110,y+22),(122,y+25,127,y+31))
            f.stroke(self.sh,1.2,(95,y+77),(110,y+70,118,y+62))
            if self.old or self.fat:
                f.stroke(self.dark,1.5,(96,y+106),(112,y+123,106,y+143))
                f.stroke(self.light,1.1,(93,y+111),(101,y+119,102,y+130))
                f.stroke(self.dark,1.3,(99,y+51),(112,y+47,121,y+41))
        self.im.paste(layer,mask=mask)
        a.reflected(None,*outline,line=INK,lw=3)
        a.shape(mix(self.s,self.light,.52),(165,151),(164,88,233,66,302,103),
                (272,119,255,133,236,158),(212,148,185,158,165,151))
        a.oval(self.light,234,390,19,4)
        # Rhytids follow the brow, varying in number/height by age and expression.
        for i in range(3 if self.old else 2):
            x=70-i*8+self.r.randint(-9,9)
            y=self.eye-66-i*11
            skew=self.r.randint(-6,6)
            a.stroke(self.sh,1.7,(256-x,y+skew),(245,y-14,270,y+7,256+x,y-3))
            a.stroke(self.light,1.2,(261-x,y+skew+3),(250,y-10,270,y+10,251+x,y))
        if self.key in ("z1","z2","z5","incinerator_boss","trump","final_boss_z8"):
            x,y = self.r.choice((170,325)),self.eye+self.r.randint(56,74)
            a.disc(self.dark,x,y,2.1)
            a.disc(self.light,x-.5,y-.5,.65)

    def eyes(self):
        for side in (-1,1):
            # Local coordinates point from the bridge toward the temple.
            lift = (9 if self.expr in ("sneer","smirk","grin") else 2) if side==1 else 0
            e=self.a.mirror(side).at(self.space,self.eye-lift*.45)
            q=self.tilt
            op=self.opening+.25*lift
            ring = self.key=="trump"
            if self.key=="parliament_saliveriscia":
                e.oval(mix(self.s,"#4a2c5c",.55),2,9,50,33)
            e.shape(self.dark if self.baal else self.sh,(-45,-21),(-16,-51,49,-51,55,-14),
                    (60,8,34,35,3,32),(-11,34,-26,28,-35,23),(-48,3,-45,-21))
            if ring:
                e.oval(mix(self.light,IVORY,.45),0,1,44,27)
            e.shape(self.dark,(-38,6),(-39,-19,-7,-37,41,-14-q),
                    (28,-13-q,10,-22,-9,-10), (-26,-6,-38,6))
            top = [(-33,4),(-16,-op+7, 5,-op-3,34,-q-1)]
            bot = [(19,op-1,-9,op+3,-33,4)]
            e.shape("#f97c24" if self.baal else "#fff6e2",*top,*bot,line=INK,lw=2.3)
            # Clip iris and catchlights to the visible eye, never to the skin.
            left,upper = e.xy(-44,-36)
            right,lower = e.xy(44,36)
            x0=min(left,right)
            tile = Image.new("RGBA",(abs(right-left),lower-upper))
            local=Art(tile,e.x-x0/S,e.y-upper/S,e.w,e.h)
            local.shape("#ffd04b" if self.baal else "#fff9e6", *top,*bot)
            mask=tile.getchannel("A")
            u=-3-side*(4 if self.expr=="smirk" else 0)
            v=0
            local.disc(INK,u,v,13.3)
            local.disc(self.iris,u,v,11.3)
            for i in range(15):
                theta = i*math.tau/15
                dx,dy=math.cos(theta),math.sin(theta)
                local.stroke(mix(self.iris,IVORY,.28),.75,(u+7*dx,v+7*dy),(u+10*dx,v+10*dy))
            local.disc("#fff49e" if self.baal else "#1a1316",u,v,6.7)
            local.disc("white",u-4*side,v-3,3.2)
            local.disc(IVORY,u+4*side,v+4,1.2)
            self.im.paste(tile,(x0,upper),mask)
            e.stroke(INK,3.7,*top)
            e.stroke(INK,1.6,*[top[-1][-2:],*bot])
            e.shape(INK,(20,-6-q),(34,-3-q,43,-5-q),(34,5-q,20,-6-q))
            e.stroke(self.dark,1.65,(-30,-6),(-12,-op-8,20,-op-10,34,-8-q))
            e.stroke(self.dark,2.1,(-26,12),(1,29,18,18,33,7-q*.5))
            e.stroke(self.light,1.6,(-15,24),(7,32,28,21,34,15))
            for k in range(3 if self.old else 2):
                e.stroke(self.dark,1.35,(36,-q+k*4),(45,2-q+k*5,55,-q-5+k*10))
            if self.old:
                e.stroke(self.dark,1.45,(-24,22),(-1,43,29,26,40,9))
            # Angular expressive brows with individually tapered hair strokes.
            b=self.brow
            heavy=self.facial=="clean_heavy_brows"
            color=("#423738" if heavy else "#403733" if self.turban else
                   "#cf9c64" if ring else "#ab692d" if self.baal else self.hd)
            h=20 if heavy else 13 if self.old else 16
            brow=e.at(0,-29-lift*.8)
            brow.shape(color,(-46,b),(-28,b-h-6,9,-h-13,24,-h-6),
                       (36,-h,49,-4,52,5),(30,-10,18,-8,6,-6),
                       (-9,-2,-27,b+10,-43,b+5),line=mix(color,INK,.63),lw=2)
            for k in range(8):
                x=-43+k*4
                brow.stroke(mix(color,self.hl,.32),1.25,(x,b+2-k),
                            (x-3,b-h+2-k,x+10,b-h-2-k))
            brow.stroke(mix(color,IVORY,.26),1.5,(-7,-12),(20,-24,36,-12))
            fold=self.a.mirror(side)
            y=self.eye
            fold.stroke(self.dark,2.2,(18,y-25),(9,y-38,19,y-46,11,y-57))
            fold.stroke(self.light,2,(14,y-28),(6,y-40,15,y-43,8,y-51))
            if self.brow>9:
                fold.stroke(self.dark,1.9,(24,y-31),(22,y-45,30,y-50))

    def lower(self):
        a,b=self.a,self.bottom
        # Planes of the cheek and nasolabial folds.
        for sign in (-1,1):
            fold_width=min(1., (self.jaw-2.)/96.)
            t=a.mirror(sign).at(0,b,fold_width)
            x=self.nose
            t.shape(self.sh, (x,-7),(73,4,91,36,82,60),(73,39,50,17,x,-7))
            t.stroke(self.dark,2,(x-1,-3),(58,8,79,27,82,56))
            t.stroke(self.light,2,(x+7,-7),(64,3,80,22,86,46))
            t.stroke(self.dark,1.4,(5,10),(5,26,10,31))
        n=a.at(256,b,self.nose/42,self.length/86)
        n.shape(self.dark,(-23,-4),(-4,-30,39,-24,43,0),(31,10,3,22,-23,-4))
        n.shape(self.blush,(-14,-71),(-15,-41,-26,-33,-31,-25),
                (-47,-26,-51,0,-29,-3),(-10,6,-5,13,10,8),
                (20,5,21,-4,30,-3),(50,1,44,-26,31,-25),
                (16,-44,17,-60,17,-72))
        n.shape(self.s,(-15,-84),(17,-84),(19,-57,12,-46,25,-25),
                (8,-32,-4,-23,-18,-17),(-22,-39,-9,-52,-15,-84))
        n.shape(self.light,(-6,-76),(-5,-43,-20,-28,-14,-21),
                (-8,-31,-1,-30,4,-32),(1,-50,0,-69,-6,-76))
        for sign in (-1,1):
            p=n.at(0,0,sign)
            p.stroke(self.dark,2.1,(18,-67),(16,-49,21,-34,29,-26))
            p.stroke(self.dark,2.1,(29,-25),(46,-29,49,-2,31,-3))
            p.shape(INK,(12,2),(22,-12,38,-11,35,-5),(27,-8,24,1,12,2))
            p.stroke(self.light,1.9,(24,-17),(29,-21,36,-19))
        n.stroke(self.dark,1.6,(-15,0),(-6,13,8,9,13,5))
        n.oval(self.light,-4,-14,11,5)
        n.disc(IVORY,-11,-15,2.1)
        p=a.at(256,self.mouth)
        p.oval(self.sh,0,25,40,9)
        p.stroke(self.dark,2,(-25,24),(-3,30,22,23))
        p.stroke(self.light,2,(-26,38),(-8,32,14,34))
        letters=self.expr
        if letters=="purse":
            p.shape(self.lip,(-39,1),(-30,-14,-16,-19,-1,-14),(9,-19,26,-18,40,2),
                    (11,30,-19,28,-39,1),line=self.dark)
            p.oval(INK,0,1,19,6)
            p.stroke(self.light,2,(-12,10),(-1,15,12,9))
            for s in (-1,1):
                p.stroke(self.dark,2.3,(s*42,-5),(s*49,2,s*43,11))
        elif letters in ("grin","snarl","fangs"):
            grin=letters=="grin"
            v=-15 if grin else 5
            top=-4 if grin else -17
            k=0 if grin else -8
            p.shape(self.lip,(-71,v-1),(-23,top-6,32,top-8,68,v+k),
                    (33,42,-39,37,-71,v-1),line=self.dark)
            p.shape(INK,(-70,v),(-19,top,27,top,67,v+k),(30,31,-37,32,-70,v))
            p.shape(IVORY,(-60,v+2),(-17,top+2,25,top+2,58,v+k+2),
                    (31,13,-38,14,-60,v+2))
            for x in range(-48,49,16):
                p.stroke("#ba956f",1.3,(x,8-.006*x*x if grin else 9-.002*x*x),
                         (x,2-.006*x*x if grin else -2))
            p.stroke(self.light,2.2,(-24,17),(-11,21,5,18))
            if not grin:
                p.shape(IVORY,(-50,6),(-24,12,20,10,47,5),(21,19,-28,20,-50,6))
            for side in (-1,1):
                w=p.at(0,0,side)
                w.stroke(self.dark,2.6,(66,v-7),(70,v,66,v+10))
                if self.baal:
                    w.shape(IVORY,(30,-6),(46,-6),(40,18),(33,15,30,-6),line=INK,lw=1)
        else:
            tilt={"sneer":-9,"frown":0,"scowl":0,"smirk":-18}[letters]
            v={"sneer":0,"frown":13,"scowl":6,"smirk":1}[letters]
            p.shape(self.lip,(-57,v),(-22,-15,-5,-9,0,-8),(14,-14,22,-2,61,v+tilt),
                    (24,14,-17,23,-57,v))
            p.stroke(INK,3.8,(-58,v),(-22,-7,15,6,61,v+tilt))
            p.stroke(self.light,1.8,(-17,8),(-1,11,19,5))
            p.stroke(self.dark,2.3,(59,v+tilt-6),(66,v+tilt-1,61,v+tilt+8))
            p.stroke(self.dark,2.2,(-56,v-4),(-63,v,-59,v+9))

    def beard(self):
        a=self.a
        f=self.facial
        goatee=f in ("goatee","sharp_goatee")
        stubble=f in ("stubble","heavy_stubble_scar")
        if not (stubble or goatee or self.turban or self.grey or f in
                ("narrow_center_toothbrush_mustache","mustache_thick")):
            return
        white = self.grey
        c = rgb("#47403e" if self.turban else "#b8b4ab" if white else "#38302e" if goatee else self.h)
        d = mix(c,INK,.48)
        l = mix(c,IVORY,.49)
        y=self.mouth
        p=a.at(256,y)
        if self.turban or white or stubble:
            # Faceted beard mass, then short strands clipped to the silhouette.
            alpha = Image.new("L",self.im.size)
            v = Art(alpha,a.x,a.y,a.w,a.h)
            end = 490 if self.turban else self.end+6
            j = self.jaw
            cheek = self.cheek
            half = [(0,y+35),(50,y+30,66,y+16,80,y+1),(104,y-29,109,y-28,cheek-2,248),
                    (cheek+4,326,cheek-5,366,j+1,388),
                    (j-26,430,54,end,0,end)]
            v.reflected(255,*half)
            base=mix(self.s,c,.23 if f=="stubble" else .45) if stubble else mix(d,c,.84)
            if self.key=="z8":
                base=mix(self.s,c,.48)
            layer=Image.new("RGBA",self.im.size,base)
            hair=Art(layer,a.x,a.y,a.w,a.h)
            for s in (-1,1):
                q=hair.mirror(s)
                q.shape(mix(base,d,.23 if stubble else .51),(cheek,264),(cheek,452),(0,end),
                        (j-12,end-38,j+8,371,cheek,264))
                for i in range(1530 if self.turban or white else 860):
                    x=self.r.uniform(0,cheek+2)
                    z=self.r.uniform(259,end)
                    dx=-(x/cheek)*self.r.uniform(1,8)
                    dy=self.r.uniform(10,32) if self.turban else self.r.uniform(2,7) if white and self.key!="z8" else self.r.uniform(1,4)
                    line=mix(base,self.r.choice((d,l)) if not stubble else d,self.r.uniform(.24,.92))
                    q.stroke(line,self.r.uniform(.6,2.1),(x,z),(x+dx,z+dy))
            self.im.paste(layer,(0,0),alpha)
            contour=curve(half[2][-2:],*half[3:])
            a.stroke(INK,2,*[(256+x,z) for x,z in contour])
            a.stroke(INK,2,*[(256-x,z) for x,z in contour])
            if stubble:
                if f=="heavy_stubble_scar":
                    p=a.at(166,169)
                    p.stroke("#893d35",5,(-13,-18),(-1,14,4,38))
                    p.stroke("#893d35",4,(18,75),(36,134))
                    for i in [3,20,90,107,119]:
                        x=i*.34-8
                        p.stroke(self.dark,2,(x-6,i+3),(x+4,i-2))
                        p.stroke(self.light,1.4,(x-4,i+4),(x+5,i))
                return
        if goatee:
            end = 475 if f=="sharp_goatee" else 450
            a.reflected(c,(0,y+26),(35,y+37,55,y+12,55,y-5),
                        (62,y-5),(78,409,31,444,0,end),line=INK,lw=2.6)
            for i in range(95):
                x=self.r.uniform(-53,53)
                z=self.r.uniform(y+36,end-12-.95*abs(x))
                p.stroke(mix(c,l,self.r.uniform(.1,.45)),1,(x,z-y),(x*.8,z-y+9))
        p=a.at(256,y)
        if self.key=="z8":
            for i in range(240):
                x=self.r.uniform(-52,52)
                u=self.r.uniform(-26,-13)+.0065*x*x
                p.stroke(mix(c,l,self.r.random()),self.r.uniform(.7,1.35),(x,u),
                         (x*1.1,u+4))
            return
        if f=="narrow_center_toothbrush_mustache":
            p.shape(self.h,(-19,-34),(0,-31,17,-35),(20,-8),(0,-5,-21,-8),line=INK)
            for x in range(-17,19,3):
                p.stroke(self.hl,1,(x,-29),(x*1.14,-9))
            return
        for sign in (-1,1):
            width = .91 if goatee else 1.16 if f=="mustache_thick" else .96
            z=p.at(0,0,sign*width,1.3 if f=="mustache_thick" else .9)
            z.shape(c,(0,-24),(7,-36,37,-32,53,-16),(62,-7,65,4,74,8),
                    (60,14,35,3,24,-3),(10,-7,4,-11,0,-13),line=d,lw=2.5)
            for i in range(36):
                x=self.r.uniform(2,53)
                u=self.r.uniform(-25,-14)+.006*x*x
                z.stroke(mix(c,l,self.r.uniform(.12,.72)),1.5,(x,u),(x+1,u+4,x+7,u+8))

    def signature(self):
        """Il tratto che si riconosce da lontano: uno solo per ciascun boss del Parlamento."""
        a,y=self.a,self.eye
        f=self.facial
        if f=="gold_monocle_ink":
            v=a.mirror(1).at(self.space,y+3)
            v.oval(None,0,0,45,43,line=INK,lw=9)
            v.oval(None,0,0,45,43,line="#d9a441",lw=5.5)
            v.stroke("#fff7db",3,(17,-26),(29,-12))
            v.stroke("#d9a441",2.6,(40,20),(62,70,40,120,58,168))
            for x,z,r in ((-88,92,13),(-75,109,7),(-102,112,4.5),(-93,124,3)):
                a.disc("#2a3566",256+x,y+z,r)
        elif f=="handlebar_wax_seal":
            p=a.at(256,self.mouth)
            for s in (-1,1):
                z=p.at(0,0,s)
                z.shape(self.h,(0,-27),(26,-46,63,-32,83,-12),(102,8,124,-4,118,-31),
                        (143,8,105,33,70,15),(42,0,18,-4,0,-9),line=INK,lw=3)
                for i in range(11):
                    z.stroke(mix(self.h,self.hl,.2+.06*i),1.6,(8+i*6,-26+i*1.4),(38+i*5,-24+i*3,72+i*3,2+i*.8))
            q=a.at(256,112)
            pts=[(math.cos(i*math.tau/18)*(47 if i%2 else 41),math.sin(i*math.tau/18)*(44 if i%2 else 38)) for i in range(18)]
            q.shape("#a3161c",*pts,line=INK,lw=3)
            q.oval("#c5282b",0,0,30,28,line="#7d0f15",lw=2.5)
            q.oval("#7d0f15",0,-6,8.5,8.5)
            q.shape("#7d0f15",(-5,-2),(5,-2),(9,17),(-9,17))
            q.stroke("#f08a7c",3,(-27,-19),(-14,-32,4,-33))
        elif f=="walrus_sideburns":
            p=a.at(256,self.mouth)
            for s in (-1,1):
                b=a.mirror(s)
                c=self.cheek
                b.shape(self.h,(c-1,y+6),(c+13,y+70,c+6,y+112,self.jaw+15,y+146),(82,y+168,62,y+150,60,self.mouth-6),
                        (88,self.mouth-8,104,y+92,c-32,y+44),(c-20,y+20,c-1,y+6),line=INK,lw=3)
                for i in range(16):
                    b.stroke(mix(self.h,self.hd,self.r.uniform(.1,.5)),1.7,(c-16+i*.6,y+34+i*6),(c-22-i*2,y+58+i*5,82-i,self.mouth-2+i))
                z=p.at(0,0,s)
                z.shape(self.h,(0,-34),(27,-47,62,-31,77,3),(81,29,58,41,39,30),(24,20,8,15,0,6),line=INK,lw=3)
                for i in range(13):
                    z.stroke(mix(self.h,self.hd,self.r.uniform(.1,.55)),1.7,(4+i*4,-32+i),(14+i*4,-14+i,20+i*4,8+i*1.6))
            for s in (-1,1):
                a.mirror(s).oval(mix(self.s,"#c5282b",.42),88,y+58,25,15)
        elif f=="gold_dipped_beard":
            # Metà volto coperta di foglia d'oro, colature comprese; pennellate di vernice sull'altra.
            clip=Image.new("L",self.im.size)
            Art(clip,a.x,a.y,a.w,a.h).shape(150,(256,58),(330,46,406,96,398,196),(400,262),(372,250,380,214,352,206),
                    (344,232,330,214,316,176),(300,150,286,168,280,136),(268,104,262,82,256,58))
            self.im.paste(Image.new("RGBA",self.im.size,"#f3b62f"),(0,0),clip)
            a.stroke("#fff0a8",5,(300,78),(356,86,378,126,382,162))
            p=a.at(256,self.mouth)
            j=self.jaw
            beard=[(0,38),(36,44,58,16,64,-16),(84,-40,106,-52,self.cheek-1,-78),(self.cheek+4,-10,j+10,22,j-8,46),
                   (58,self.end-self.mouth+4,40,self.end-self.mouth+46,0,self.end-self.mouth+52)]
            p2=Art(self.im,a.x,a.y+self.mouth,a.w,a.h)
            p2.reflected("#ece7dc",*beard,line=INK,lw=3)
            low=self.end-self.mouth
            p2.reflected("#e2a326",(0,low+8),(24,low+2,44,low-4,j-26,low-12),(50,low+34,30,low+48,0,low+50))
            for i in range(170):
                x=self.r.uniform(-j+6,j-6)
                z=self.r.uniform(42,low+38-abs(x)*.45)
                if abs(x)>j-6-.55*z:
                    continue
                p.stroke(self.r.choice(("#b9b2a4","#fffaf0","#8f897f")) if z<low-2 else self.r.choice(("#ffd873","#b5771a")),1.4,(x,z),(x*.94,z+11))
            for s in (-1,1):
                z=p.at(0,0,s)
                z.shape("#ece7dc",(0,-29),(20,-38,44,-30,62,-14),(70,2,60,8,46,2),(26,-14,12,-14,0,-14),line=INK,lw=2.5)
            p.shape("#f0b52c",(-26,-10),(-12,-8),(-13,5),(-25,3),line=INK,lw=1.2)
            for x,z,r,c in ((-104,34,15,"#d8407c"),(-86,49,7,"#d8407c"),(-117,58,5,"#2aa6a1"),(-96,14,6,"#2aa6a1")):
                a.disc(c,256+x,y+z,r)
        elif f=="gold_grin_pencil_moustache":
            p=a.at(256,self.mouth)
            # Tutta l'arcata in oro e un baffo tirato con il righello.
            p.shape("#f0b52c",(-60,-13),(-17,-2,25,-2,58,-13),(31,13,-38,14,-60,-13),line=INK,lw=1.4)
            for x in range(-48,49,14):
                p.stroke("#8d5b12",2,(x,9-.007*x*x),(x*.98,-3-.004*x*x))
            p.stroke("#fff3b0",3,(-42,-6),(-10,3,20,2))
            for s in (-1,1):
                z=p.at(0,0,s)
                z.shape(self.h,(5,-27),(26,-34,48,-27,69,-14),(48,-19,26,-24,5,-19),line=INK,lw=1.6)
            for s in (-1,1):
                a.mirror(s).disc("#f5d15a",150,self.eye+80,7)
                a.mirror(s).disc("#fffbe0",148,self.eye+78,2.4)
        elif f=="mirror_aviators_cigar":
            for s in (-1,1):
                v=a.mirror(s).at(self.space,y+8)
                frame=[(-47,-24),(-20,-34,26,-34,52,-22),(56,14,34,46,6,46),(-26,46,-46,16,-47,-24)]
                v.shape("#20282c",*frame,line=INK,lw=7)
                v.stroke("#d0a24a",3,*frame,(-47,-24))
                v.shape("#5d7f86",(-38,-17),(-14,-26,22,-26,44,-16),(38,-2,-6,2,-37,-1))
                v.stroke("#e9fbff",4,(8,-20),(20,-10,16,8,4,22))
                v.stroke("#d0a24a",4.5,(51,-18),(82,-24))
            a.stroke("#d0a24a",5,(238,y-15),(256,y-22,274,y-15))
            a.stroke("#d0a24a",4,(238,y-2),(256,y-8,274,y-2))
            p=a.at(256,self.mouth)
            p.shape("#6b3f22",(18,0),(74,17),(70,34),(14,17),line=INK,lw=3)
            p.shape("#c9952e",(30,4),(41,7),(37,24),(26,21))
            p.shape("#ff7a2a",(74,17),(86,21),(82,37),(70,34),line=INK,lw=2)
            p.stroke("#d8d4cb",4,(86,22),(104,2,82,-14,102,-38))

    def accessories(self):
        if self.facial not in ("glasses_clean","rimless_glasses"):
            return
        dark=self.facial=="glasses_clean"
        line="#272127" if dark else "#776253"
        height=self.eye+2
        for side in (-1,1):
            v=self.a.mirror(side).at(self.space,height)
            frame=[(-48,-14),(-41,-28,13,-28,46,-19),(51,-13,43,20,35,25),
                   (21,34,-23,34,-36,26),(-43,21,-48,-14)]
            v.stroke(line,6 if dark else 2,*frame)
            v.stroke("#dfcfa7",1.3,(-38,-21),(2,-28,44,-19))
            v.stroke(line,5 if dark else 3,(47,-12),(78,-15))
            v.stroke(line,4,(-47,-7),(-53,-12,-self.space,-12))
            v.disc("#e7bb67",44,-12,2.4)
            v.stroke("#fff7db",3,(18,-17),(32,1))
            v.stroke("#fff7db",1.5,(26,-16),(34,-6))

    def cut(self):
        a,h,d,l=self.a,self.h,self.hd,self.hl
        key=self.hair
        if key=="white_wrapped_turban":
            a.reflected(h,(0,18),(128,15,194,61,163,208),
                        (130,184),(131,149,58,139,0,133),line=INK,lw=3)
            for i,(y,c) in enumerate([(81,50),(114,38),(156,2),(182,-54)]):
                p=a.mirror(-1 if i%2 else 1)
                p.shape(mix(h,d,.11),(-162,y+16),(-130,y-52,16,y-21,154,y+c-45),
                        (170,y+c-39,166,y+c),(51,y+c-23,-88,y-6,-162,y+16),line=d,lw=2.2)
                p.stroke("#fffefa",7,(-139,y-5),(-40,y-47,39,y+c-30,150,y+c-29))
                p.stroke(mix(h,d,.44),2,(-134,y+4),(-15,y-13,41,y+c-23,142,y+c-12))
            return
        if self.baal:
            self.horns()
            return
        if key=="powdered_judge_wig":
            # Parrucca da tribunale: riga in mezzo e rotoli ordinati ai lati, fin sotto le orecchie.
            for s in (-1,1):
                p=a.mirror(s)
                for i,(x,y,r) in enumerate(((150,366,30),(160,310,32),(163,252,33),(158,194,34),(142,138,35))):
                    p.oval(h,x,y,r+6,r,line=INK,lw=3)
                    p.oval(mix(h,d,.34),x+2,y+3,r*.56,r*.5)
                    p.oval(mix(h,d,.72),x+3,y+4,r*.24,r*.2)
                    p.stroke("#ffffff",4,(x-r*.7,y-r*.35),(x-r*.2,y-r*.95,x+r*.5,y-r*.7))
            a.reflected(h,(0,22),(62,14,121,38,139,112),(118,142,92,130,72,112),(48,100,22,92,0,104),line=INK,lw=3)
            for s in (-1,1):
                p=a.mirror(s)
                for i in range(12):
                    p.stroke(mix(h,d,.2+.05*(i%4)),1.8,(3+i*4,28+i*.6),(28+i*6,40+i*2,60+i*5,72+i*2,66+i*5.6,108))
            a.stroke(d,3,(256,24),(253,60,256,103))
            return
        if key=="waxed_shaven":
            a.stroke(self.light,8,(166,96),(186,62,232,47,268,49))
            a.stroke(self.light,4,(296,53),(318,58))
            return
        if key=="tycoon_slick":
            for s in (-1,1):
                a.mirror(s).shape(h,(147,246),(141,196,132,164,122,140),(80,96,36,104,0,132),(0,30),(94,26,150,74,154,170),(154,210,152,232,147,246),line=INK,lw=3)
            for i in range(26):
                t=i/25
                a.stroke(mix(h,l,.15+.5*self.r.random()),1.6,(256+(t-.5)*30,118-abs(t-.5)*20),(256+(t-.5)*140,60,256+(t-.5)*300,70+abs(t-.5)*150))
            return
        if key=="silver_bouffant":
            path=[(104,206),(70,150,58,86,104,58),(110,14,206,-8,262,10),(340,-14,428,20,424,84),
                  (452,126,428,170,404,204),(402,160,392,128,362,112),(316,136,232,134,172,104),
                  (138,124,116,150,104,206)]
            a.shape(h,*path,line=INK,lw=3)
            mask=Image.new("L",self.im.size)
            Art(mask,a.x,a.y,a.w,a.h).shape(255,*path)
            layer=self.im.copy()
            p=Art(layer,a.x,a.y,a.w,a.h)
            for i in range(110):
                t=i/110
                p.stroke(mix(d,"#ffffff",self.r.random()),self.r.uniform(1.4,4.2),(170+t*18,108+t*3),
                         (70+t*120,52-t*20,190+t*170,-26+t*66,404+t*18,60+t*118))
            self.im.paste(layer,mask=mask)
            a.stroke("#ffffff",6,(128,74),(176,24,282,22,366,54))
            return
        if key=="contractor_beret":
            for s in (-1,1):
                p=a.mirror(s)
                p.shape(h,(146,236),(136,196,130,160,132,122),(104,118),(114,160,124,200,146,236),line=INK,lw=2.5)
            a.shape("#262a20",(98,146),(62,96,84,34,190,26),(300,4,452,34,462,112),(464,146,430,152,404,138),
                    (320,106,190,106,98,146),line=INK,lw=4)
            a.shape("#3a4030",(120,96),(150,46,280,30,398,58),(330,56,210,66,120,96))
            a.stroke("#11140e",9,(100,146),(190,106,320,106,406,139))
            q=a.at(196,82)
            q.shape("#d0a24a",(0,-30),(26,-18),(23,12),(0,30),(-23,12),(-26,-18),line=INK,lw=3)
            q.oval("#262a20",0,-5,7,7)
            q.shape("#262a20",(-4,0),(4,0),(8,16),(-8,16))
            return
        if key in ("receding_dark","bald_crown"):
            for side in (-1,1):
                p=a.mirror(side)
                top=111 if key=="bald_crown" else 83
                p.shape(h,(146,248),(119,208,142,176,112,155),(99,144,82,135,80,top),
                        (99,top+15,102,top-5,96,top-17),(163,top+6,163,165,146,248),
                        line=INK,lw=3)
                for k in range(10):
                    p.stroke(mix(h,l,.68),1.3,(86+k*5,top+k*4),
                             (96+k*5,top+41,127+k*2,139,137+k,190))
            if key=="receding_dark":
                p=a.at(256,0,-1 if self.fat else 1)
                p.shape(h,(-111,85),(-90,30,-10,17,50,45),(66,47,89,60,109,84),
                        (67,69,31,86,13,105),(-21,97,-46,58,-111,85),line=INK,lw=3)
                for i in range(9):
                    p.stroke(l,1.3,(15-i*4,96-i*4),(35-i*7,62-i*3,63-i*8,49-i,87-i*6,75-i*2))
            else:
                a.stroke(self.light,6,(180,100),(210,60,284,54,313,72))
            return
        # The hair mass also acts as a clipping path for every directional stroke.
        def capped(path, color=None):
            a.shape(h if color is None else color,*path,line=INK,lw=3)
            mask=Image.new("L", self.im.size)
            Art(mask,a.x,a.y,a.w,a.h).shape(255,*path)
            return mask
        for sign in (-1,1):
            t=a.mirror(sign)
            t.shape(d,(107,125),(122,150,132,165,135,190),(145,240),
                    (161,134,144,99,114,81),line=INK,lw=2.7)
            for i in range(5):
                t.stroke(l,1.4,(119+i*5,112),(139+i*3,149,141+i*1.6,187+i*2))
        if key in ("buzz_grey","short_grey_buzz","very_short_grey_buzz"):
            peak=124 if key=="buzz_grey" else 94 if key=="short_grey_buzz" else 115
            path=[(112,178),(92,85,155,40,248,37),(353,30,413,90,399,179),
                  (365,129,344,108,328,107),(278,peak,234,peak,176,105),
                  (151,111,135,130,112,178)]
            cropped=key=="very_short_grey_buzz"
            mask=capped(path,mix(h,self.s,.51 if cropped else .30))
            layer=self.im.copy()
            p=Art(layer,a.x,a.y,a.w,a.h)
            for i in range(4000):
                x,y=self.r.uniform(104,405),self.r.uniform(37,177)
                p.stroke(self.r.choice((d,l,h)), self.r.uniform(.7,1.9),
                         (x,y),(x+(256-x)*(.016 if cropped else .036),
                                y-self.r.uniform(1,3.8 if cropped else 7)))
            self.im.paste(layer,mask=mask)
            return
        if key=="wavy_white":
            a.shape(h,(109,188),(90,146,71,110,111,92),(93,61,121,39,154,51),
                    (160,17,204,21,222,39),(245,6,277,19,296,29),(315,12,365,31,354,54),
                    (398,36,423,71,404,103),(444,121,405,155,398,193),
                    (366,171,397,114,321,115),(277,115,268,131,222,116),
                    (156,97,145,145,109,188),line=INK,lw=3)
            for i in range(7):
                x=131+i*42
                y=100-30*math.sin(math.pi*i/6)
                p=a.at(x,y,1 if i%2==0 else -.8)
                p.shape(h,(-29,28),(-42,-40,33,-47,27,-12),(22,18,-9,4,-1,-5),
                        (-26,9,-4,23,5,21),(-20,34,-27,34,-29,28),line=d,lw=2)
                p.stroke("#fffef4",6,(-29,5),(-19,-20,12,-30,18,-15))
            return
        if key=="slick_back_dark":
            path=[(108,186),(99,104,72,37,156,43),(236,5,355,10,377,46),
                  (419,50,425,81,402,173),(360,119,342,83,275,116),
                  (184,92,141,111,108,186)]
            mask=capped(path)
            layer=self.im.copy()
            p=Art(layer,a.x,a.y,a.w,a.h)
            for i in range(85):
                x=i*4+88
                p.stroke(mix(h,l,self.r.random()),self.r.uniform(1,4),
                         (x,178),(x+18,100,x-43,57,x+14,21))
            self.im.paste(layer,mask=mask)
            return
        if key=="swept_blonde_pompadour":
            path=[(103,173),(83,137,104,103,114,91),(96,92,85,86,72,73),
                  (126,89,85,34,196,28),(338,8,355,35,375,49),(398,72,435,71,424,142),
                  (408,126,396,136,398,182),(378,123,336,139,300,129),
                  (260,114,205,152,152,109),(139,147,111,135,103,173)]
        elif key=="diagonal_black_forelock":
            path=[(108,190),(85,126,90,71,135,62),(210,1,388,10,402,124),
                  (401,178),(364,134,359,97,329,75),(246,147,178,153,159,198),
                  (159,174,166,153,187,144),(132,164,103,146,108,190)]
        elif key=="silver_white_side_comb":
            path=[(110,206),(98,119,72,88,157,63),(243,5,368,13,382,76),
                  (427,79,415,130,401,196),(381,107,333,117,302,129),
                  (205,139,187,94,164,103),(129,111,135,169,110,206)]
        elif key=="combover_grey":
            path=[(105,193),(72,76,108,48,207,40),(195,23,180,25,170,24),
                  (282,47,415,7,405,169),(375,90,324,129,275,130),(188,128,172,78,157,86),
                  (118,105,143,169,105,193)]
        elif key=="short_parted":
            path=[(112,174),(74,81,133,38,172,51),(260,8,395,31,399,108),
                  (399,176),(369,121,369,98,319,111),(240,118,193,90,168,75),
                  (146,112,120,112,112,174)]
        elif key=="neat_side_part":
            path=[(108,182),(79,117,106,65,161,53),(209,22,295,8,344,51),
                  (403,51,413,114,401,170),(371,126,369,89,343,81),
                  (310,128,209,127,162,112),(133,108,119,149,108,182)]
        else:
            path=[(101,179),(79,101,100,49,152,47),(198,18,390,5,406,98),
                  (405,161),(359,123,353,115,294,127),(215,141,170,77,160,63),
                  (154,133,120,114,101,179)]
        mask=capped(path)
        reverse=key in ("diagonal_black_forelock","neat_side_part")
        layer=self.im.copy()
        p=Art(layer,a.x,a.y,a.w,a.h).at(512 if reverse else 0,0,-1 if reverse else 1)
        for i in range(68):
            t = i/68
            base = 54+t*39
            color = mix(d,l,.06+.83*self.r.random())
            p.stroke(color,self.r.uniform(1,3.8),(161-t*8,base),
                     (207,base+(-41+140*t),380,base+(-63+120*t),435,base+40))
            p.stroke(color,self.r.uniform(.7,1.8),(167,base-22),(103,base-21,86+t*40,137,122,189))
        self.im.paste(layer,mask=mask)
        if key=="swept_blonde_pompadour":
            a.shape(h,(115,71),(156,4,309,22,360,47),
                    (315,34,292,40,234,64),(159,96,136,68,115,71),
                    line=mix(INK,h,.48),lw=2)
            for i in range(13):
                a.stroke(mix(d,l,self.r.random()),self.r.uniform(.7,1.8),
                         (124+i*4,68),(195,23+i*3,245,21+i*2,335-i*6,39+i*.6))
        if key=="silver_white_side_comb":
            a.shape("#25222a",(131,76),(159,20,211,12,271,29),(196,31,164,62,131,76),
                    line=INK,lw=3)
            a.stroke("#656375",1.3,(152,56),(177,34,229,24,248,28))

    def horns(self):
        a=self.a
        gold="#cb8436"
        a.reflected("#30222b",(0,45),(114,22,165,128,143,206),
                    (100,132,76,169,0,202),line=INK,lw=3)
        for s in (-1,1):
            p=a.mirror(s)
            p.shape("#57362d",(64,113),(153,88,169,105,198,13),
                    (243,102,185,158,109,179),line=INK,lw=5)
            p.shape(gold,(80,120),(123,93,183,120,197,17),
                    (198,132,123,107,99,147))
            for k in range(6):
                x=99+18*k
                p.stroke("#28181d",3,(x,117-k*k*1.6),(x+18,126-k*k*1.5,x+12,149-k*k*1.5))
            p.stroke(gold,5,(89,232),(132,200),(116,259),(88,304),(123,277),(97,350))
            p.stroke("#fec666",2,(119,226),(96,272),(106,255))
            p.stroke(gold,5,(6,175),(84,144),(53,123),(27,137),(57,92),(9,112))
            p.stroke(gold,4,(3,431),(42,409),(53,390))
        a.reflected(gold,(0,22),(55,68),(15,157),(0,195),line=INK,lw=3)
        a.reflected("#351920",(0,49),(35,73),(0,154))
        a.reflected("#ff601c",(0,62),(20,78),(0,131))
        a.reflected("#ffdfa1",(0,69),(5,78),(0,115))

    def render(self):
        self.head()
        self.eyes()
        self.lower()
        self.beard()
        self.accessories()
        self.cut()
        self.signature()
        return self.im.resize((SIZE,SIZE),Image.Resampling.LANCZOS)


def recipes():
    result = {x["id"]: x for x in ROSTER["regularEnemyArchetypes"]}
    result.update({key: x["visualRecipe"] for key,x in own_looks(ROSTER)})
    if any("phase2" in x and x["phase2"]["formPreset"].startswith("baal")
           for x in ROSTER["levelBosses"]):
        result["baal"] = dict(skinHex="#684132",hairHex="#261b21",
                              hairStyle="obsidian_horns",facialHair="none")
    return result


def valid(path):
    if not path.is_file():
        return False
    try:
        with Image.open(path) as pic:
            pic.load()
            return pic.size == (SIZE, SIZE) and pic.format == "WEBP" and pic.getbbox() is not None
    except OSError:
        return False


def main():
    directory = ASSETS / "actor-media"
    directory.mkdir(exist_ok=True, parents=True)
    for key,recipe in recipes().items():
        target = directory / ("face_" + key + ".webp")
        if not valid(target):
            image = Portrait(key,recipe).render()
            image.save(target, "WEBP", lossless=True, method=5)
            if not valid(target):
                raise ValueError(f"{target}: invalid image")
            print("Created", target.name)


if __name__ == "__main__":
    main()

