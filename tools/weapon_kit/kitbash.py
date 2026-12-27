# Tavole laterali delle armi mancanti, montate con i pezzi delle fotografie già generate.
from PIL import Image,ImageDraw,ImageFilter,ImageEnhance
import numpy as np
import os,sys
HERE=os.path.dirname(os.path.abspath(__file__));KIT=os.path.join(HERE,'kit');os.makedirs(KIT,exist_ok=True)
S={k:Image.open(os.path.join(HERE,'foto',k+'.webp')).convert('RGBA') for k in ['ak','mp5','shotgun','uzi','minigun','pistol','python']}
def piece(src,box,size=None,tint=None,flip=False,mir=False,rot=0,poly=None):
    m=S[src].crop(box) if isinstance(src,str) else src.crop(box)
    if poly:
        k=Image.new('L',m.size,0);ImageDraw.Draw(k).polygon([(x-box[0],y-box[1]) for x,y in poly],fill=255)
        a=np.minimum(np.array(m.getchannel('A')),np.array(k));m.putalpha(Image.fromarray(a))
    if size:m=m.resize(size,Image.LANCZOS)
    if flip:m=m.transpose(Image.FLIP_TOP_BOTTOM)
    if mir:m=m.transpose(Image.FLIP_LEFT_RIGHT)
    if rot:m=m.rotate(rot,expand=True,resample=Image.BICUBIC)
    if tint:m=paint(m,tint)
    return m
def paint(m,tint):
    # Ridipinge tenendo graffi e ombre: luminanza per colore.
    (r,g,b),lo,gain=tint
    a=np.array(m).astype(float);l=(a[...,:3]@[.3,.59,.11])/255
    l=np.clip(lo+l*gain,0,1.25)[...,None]
    a[...,:3]=np.clip(l*np.array([r,g,b]),0,255);return Image.fromarray(a.astype('uint8'),'RGBA')
class C:
    def __init__(s,w=1536,h=800):s.im=Image.new('RGBA',(w,h),(0,0,0,0))
    def add(s,m,x,y):
        t=Image.new('RGBA',s.im.size,(0,0,0,0));t.paste(m,(int(x),int(y)));s.im=Image.alpha_composite(s.im,t);return s
    def tube(s,x0,x1,y,r,col=(62,64,66),seed=1,wear=.10):
        # Cilindro visto di lato con riflesso, sporco e graffi.
        w,h=int(x1-x0),int(2*r);rng=np.random.default_rng(seed)
        v=np.linspace(-1,1,h);sh=.42+.62*np.exp(-((v+.45)/.30)**2)+.16*np.exp(-((v-.55)/.22)**2);sh*=np.sqrt(np.clip(1-v*v*.86,0,1))
        n=rng.normal(size=(h,w));n=np.array(Image.fromarray(((n*30+128).clip(0,255)).astype('uint8')).filter(ImageFilter.GaussianBlur(1.2)).resize((w,h))).astype(float)/128-1
        streak=np.repeat(rng.normal(size=(h,1)),w,1)*.03
        im=(sh[:,None]*(1+n*wear*2.2+streak))[...,None]*np.array(col)*1.25
        m=np.dstack([im.clip(0,255),np.full((h,w),255)]).astype('uint8');m=Image.fromarray(m,'RGBA');d=ImageDraw.Draw(m)
        for _ in range(int(w*h/2600)):
            x,yy=rng.integers(0,w),rng.integers(0,h);L=rng.integers(4,22);d.line([(x,yy),(x+L,yy+rng.integers(-3,4))],fill=(150,152,150,90))
        return s.add(m,x0,y-r)
    def holes(s,pts,r,col=(10,10,11,255),ry=None):
        d=ImageDraw.Draw(s.im)
        for x,y in pts:
            q=ry or r;d.ellipse([x-r,y-q,x+r,y+q],fill=col);d.arc([x-r-2,y-q-2,x+r+2,y+q+2],20,160,fill=(120,122,120,255),width=2)
        return s
    def bar(s,box,src='uzi',crop=(280,120,1200,240),tint=None):
        x0,y0,x1,y1=box;return s.add(piece(src,crop,(int(x1-x0),int(y1-y0)),tint),x0,y0)
    def save(s,n):s.im.save(os.path.join(KIT,n+'.png'));return s
BLACK=((104,107,110),.12,1.25);TAN=((205,176,126),.30,1.35);GREEN=((112,122,88),.18,1.15);OLIVE=((120,124,92),.16,1.2);RED=((196,44,34),.16,1.35);STEEL=((150,154,158),.12,1.3)
sh=S['shotgun']
# m870: fucile a pompa tattico: legno sostituito da polimero, astuccio con cartucce, tubo lungo
def recolour(im,boxes,tint):
    out=im.copy()
    for b in boxes:
        p=paint(im.crop(b),tint);a=np.array(im.crop(b)).astype(float)
        sat=(a[...,:3].max(2)-a[...,:3].min(2))/(a[...,:3].max(2)+1)
        k=(np.clip((sat-.16)*9,0,1)*255).astype('uint8');k=Image.fromarray(k).filter(ImageFilter.GaussianBlur(1.5))
        out.paste(p,b[:2],k)
        # alfa originale
    out.putalpha(im.getchannel('A'));return out
m=recolour(sh,[(0,430,560,680),(900,420,1240,530)],((74,78,80),.10,1.15))
c=C(h=1024).add(m,0,0)
c.tube(1210,1500,489,17,(58,60,62),3)
shell=lambda x:c.tube(x,x+20,472,31,(168,34,26),x).tube(x,x+20,501,7,(190,150,70),x+1)
for i in range(6):
    x=560+i*30;m2=C(1536,1024).tube(0,64,40,12,(170,34,28),i).im.crop((0,28,64,52)).rotate(90,expand=True);b=C(1536,1024).tube(0,14,40,12,(205,160,80),i+9).im.crop((0,28,14,52)).rotate(90,expand=True)
    c.add(m2,x,440).add(b,x,498)
c.save('m870')
# sawn: doppietta a canne mozze
c=C(h=1024)
c.tube(760,1420,440,27,(74,72,70),11).tube(1402,1424,440,30,(96,94,90),12)
c.add(piece('shotgun',(500,395,800,560),(330,182)),470,385)
c.add(piece('shotgun',(900,425,1240,525),(330,92)),800,448)
g=piece('python',(120,415,560,890),(300,330));c.add(g.rotate(16,expand=True,resample=Image.BICUBIC),205,392)
for x in (500,):c.add(piece('python',(420,190,640,340),(110,90)),x-20,345)
c.save('sawn')
# scar: calcio, castello e caricatore color sabbia, canna nera
c=C()
c.add(piece('ak',(1130,315,1525,480),(380,150)),1140,196)
c.add(piece('mp5',(14,248,560,625),(500,330),TAN,poly=[(14,248),(560,248),(560,440),(440,500),(120,625),(14,625)]),14,190)
c.bar((420,205,1180,330),'uzi',(270,75,1235,350),TAN)
c.bar((420,186,1170,212),'uzi',(270,60,1235,180),BLACK)
for i in range(37):c.bar((428+i*20,176,440+i*20,190),'uzi',(280,120,400,240),BLACK)
c.bar((420,320,900,400),'uzi',(270,240,1235,350),((172,146,104),.26,1.25))
c.add(piece('uzi',(534,591,702,990),(130,250),((190,162,116),.24,1.2)),770,390)
c.add(piece('mp5',(400,520,790,760),(360,235),BLACK),440,372)
for z in (560,1080):c.add(piece('ak',(1370,315,1440,400),(56,74)),z,118)
c.holes([(x,300) for x in range(960,1160,48)],15,ry=8)
c.save('scar')
# barrett: castello lungo, canna scanalata, freno a freccia, ottica e bipiede
c=C(1700,800)
c.tube(880,1560,300,17,(60,62,64),21)
for i in range(14):c.tube(900+i*42,918+i*42,300,12,(30,31,32),30+i)
c.bar((1500,262,1680,338),'uzi',(270,75,1235,350),BLACK);ImageDraw.Draw(c.im).polygon([(1680,262),(1640,300),(1680,338),(1700,338),(1700,262)],fill=(0,0,0,0))
c.holes([(1555,300),(1615,300)],20,ry=24)
c.bar((180,250,980,345),'uzi',(270,75,1235,350),((84,88,84),.06,1.05))
c.bar((180,232,980,258),'minigun',(1000,60,1200,140),BLACK)
c.bar((10,262,210,300),'uzi',(270,75,1235,350),BLACK);c.bar((10,250,60,430),'mp5',(20,320,60,610),BLACK);c.bar((60,392,250,420),'uzi',(270,75,1235,350),BLACK)
c.add(piece('mp5',(400,500,800,760),(330,225),BLACK),250,322)
c.add(piece('uzi',(534,591,702,900),(170,170),((80,84,80),.06,1.05)),640,338)
c.tube(330,880,160,32,(44,46,48),40).tube(300,400,160,44,(48,50,52),41).tube(820,950,160,54,(48,50,52),42).tube(560,640,160,40,(56,58,60),43).tube(585,617,122,16,(70,72,74),44)
for x in (440,740):c.bar((x,190,x+46,240),'uzi',(280,120,400,240),BLACK)
for x,a in ((1000,-14),):c.add(C(1700,800).tube(0,330,40,10,(66,68,70),50).im.crop((0,30,330,50)).rotate(a,expand=True,resample=Image.BICUBIC),x-20,300)
c.save('barrett')
# m249: castello nero, scatola verde, coperchio, maniglia, bipiede
c=C()
c.tube(980,1500,262,19,(58,60,62),61).tube(1440,1520,262,27,(70,72,74),62)
c.add(piece('mp5',(14,300,520,625),(440,300),BLACK,poly=[(14,300),(520,300),(520,440),(440,500),(120,625),(14,625)]),14,196)
c.bar((400,222,1010,345),'uzi',(270,75,1235,350),((78,82,82),.06,1.05))
c.bar((860,232,1150,322),'mp5',(912,340,1197,480),BLACK)
c.bar((470,196,830,240),'uzi',(270,240,1235,350),((96,100,100),.08,1.05))
c.add(piece('minigun',(324,570,789,909),(330,235),GREEN),560,336)
c.add(piece('minigun',(480,440,640,700),(70,95)),690,262)
c.add(piece('mp5',(400,520,700,760),(270,225),BLACK),370,325)
c.add(piece('minigun',(400,60,780,250),(210,105)),820,140)
c.add(piece('ak',(1370,315,1440,400),(60,80)),1380,178)
c.add(C().tube(0,330,40,9,(70,72,74),63).im.crop((0,31,330,49)).rotate(-12,expand=True,resample=Image.BICUBIC),1080,276)
c.save('m249')
# launcher: tromboncino corto a canna larga con calcio in legno
c=C()
c.tube(690,1390,300,86,(92,98,72),71).tube(1360,1425,300,96,(70,72,70),72).tube(660,720,300,92,(58,60,60),73)
for i in range(3):c.tube(830+i*170,850+i*170,300,90,(60,62,58),75+i)
c.bar((470,235,720,390),'uzi',(270,75,1235,350),((86,90,80),.06,1.05))
c.add(piece('shotgun',(24,440,560,665),(500,270)),10,215)
c.add(piece('python',(120,415,560,890),(230,280)).rotate(8,expand=True,resample=Image.BICUBIC),450,355)
c.bar((640,384,960,440),'shotgun',(927,441,1218,510))
c.add(piece('python',(480,560,760,740),(170,110)),610,372)
c.add(piece('ak',(1370,315,1440,400),(90,110)),1290,120).add(piece('mp5',(560,248,660,335),(100,86)),760,140)
c.save('launcher')
# crossbow: guida, calcio scheletrato, dardo, ottica a punto rosso (i flettenti sono solidi veri)
c=C()
c.tube(520,1500,226,7,(28,30,32),81);ImageDraw.Draw(c.im).polygon([(1500,214),(1534,226),(1500,238)],fill=(190,194,196,255))
ImageDraw.Draw(c.im).polygon([(520,226),(560,200),(640,200),(660,226)],fill=(176,40,30,255))
c.bar((380,236,1330,290),'uzi',(270,75,1235,350),((80,84,88),.06,1.05))
c.bar((420,280,900,340),'uzi',(270,240,1235,350),((92,96,100),.06,1.0))
c.bar((900,286,1200,322),'mp5',(912,340,1197,480),BLACK)
c.bar((10,240,400,276),'mp5',(912,340,1197,480),BLACK);c.bar((10,240,56,420),'mp5',(20,320,60,610),BLACK);c.bar((50,388,330,416),'mp5',(912,340,1197,480),BLACK);c.bar((300,270,334,416),'mp5',(912,340,1197,480),BLACK)
c.add(piece('mp5',(400,520,790,760),(330,225),BLACK),430,322)
c.tube(620,800,140,38,(50,52,54),82).tube(790,816,140,42,(60,62,64),83).bar((670,172,750,240),'uzi',(280,120,400,240),BLACK)
c.bar((1240,220,1400,310),'minigun',(790,250,1000,480),BLACK)
c.save('crossbow')
# flamer: ugello con paracalore forato, bombola rossa, manometro
c=C()
c.tube(880,1420,262,17,(76,72,66),91).tube(960,1330,262,38,(86,84,80),92).tube(1400,1470,262,30,(60,54,50),93)
c.holes([(x,250) for x in range(990,1320,44)],13,ry=9).holes([(x,278) for x in range(1012,1310,44)],13,ry=9)
c.add(piece('mp5',(14,300,520,625),(430,300),BLACK,poly=[(14,300),(520,300),(520,440),(440,500),(120,625),(14,625)]),14,196)
c.bar((390,216,960,335),'uzi',(270,75,1235,350),((104,100,94),.06,1.05))
c.add(piece('mp5',(400,520,790,760),(330,225),BLACK),400,322)
c.tube(760,1180,440,74,(176,40,32),94).tube(1170,1230,440,46,(120,34,28),95).tube(735,770,440,58,(70,70,68),96).tube(1225,1262,440,18,(170,132,60),97)
for x in (840,1080):c.bar((x,318,x+34,520),'uzi',(280,120,400,240),STEEL)
c.tube(1000,1420,322,8,(176,136,64),98)
c.holes([(700,176)],40,(70,70,68,255)).holes([(700,176)],33,(226,222,206,255));d=ImageDraw.Draw(c.im);d.line([(700,176),(722,160)],fill=(170,20,20,255),width=4)
for a in range(-210,31,30):
    import math;d.line([(700+27*math.cos(math.radians(a)),176+27*math.sin(math.radians(a))),(700+32*math.cos(math.radians(a)),176+32*math.sin(math.radians(a)))],fill=(20,20,20,255),width=2)
c.bar((686,212,714,226),'uzi',(280,120,400,240),STEEL)
c.save('flamer')
import glob
fs=sorted(glob.glob(KIT+'/*.png'));Z=Image.new('RGB',(1536,1300),(120,140,120))
for i,f in enumerate(fs):
    m=Image.open(f);m.thumbnail((750,390));Z.paste(m,((i%2)*768,(i//2)*325),m)
if len(sys.argv)>1:Z.save(sys.argv[1])
