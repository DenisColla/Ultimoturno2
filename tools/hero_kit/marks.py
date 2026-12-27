# punti presi sull'immagine frontale (pixel) : lato destro dell'immagine = sinistra del personaggio
L={
'skan':dict(sidearm=(460, 470, 620, 850),arm=(635,298),fore=(743,492),hand=(801,683),thigh=(575,760),shin=(624,1067),foot=(649,1338),neck=253,head=217,mouth=(505,184),mw=27,spine=600,ws=1.07,sy=1.06,build='male1'),
'edo':dict(sidearm=(405, 410, 575, 850),arm=(639,325),fore=(725,515),hand=(778,691),thigh=(575,750),shin=(617,1058),foot=(642,1311),neck=228,head=205,mouth=(508,179),mw=22,spine=630,ws=1.0,sy=1.07,build='male1'),
'salo':dict(wrist=.02,face=dict(cx=775,w=(48,82),dx=6,rows=[(60.0, 0.0), (98.2, -10.3), (155.6, -12.3), (173.2, -17.6), (223.2, -20.6), (257.0, -20.0), (293.7, -6.5), (318.7, 0.0)]),sidearm=(420, 580, 620, 880),arm=(666,325),fore=(774,533),hand=(855,696),thigh=(584,777),shin=(635,1067),foot=(669,1356),neck=238,head=207,mouth=(512,181),mw=22,spine=650,ws=1.10,sy=.92,build='male1'),
'aaron':dict(sidearm=(420, 580, 605, 860),arm=(648,325),fore=(722,533),hand=(769,722),thigh=(575,777),shin=(617,1076),foot=(642,1329),neck=234,head=210,mouth=(508,186),mw=21,spine=660,ws=.88,sy=1.06,build='male0')}
import numpy as np
def inv(n):
    """da pixel dell'immagine frontale a x,y della mesh densa"""
    r=np.load(f'/tmp/hero/w/{n}_reg.npz');H,W=r['M'].shape;mx,my=r['mx'],r['my'];ppu,cx,cy=float(r['ppu']),float(r['cx']),float(r['cy'])
    def f(p):
        k=np.argmin((mx-p[0])**2+(my-p[1])**2);v,u=divmod(k,W);return np.array([(u+.5-W/2)/ppu+cx,-(v+.5-H/2)/ppu+cy])
    return f
