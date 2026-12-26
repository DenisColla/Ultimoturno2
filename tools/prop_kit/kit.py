"""Modella gli oggetti di scena e scrive build_apk/assets/prop-kit.js.

    python3.13 tools/prop_kit/kit.py <cartella modelli> build_apk/assets/prop-kit.js

Serve bpy (solo mathutils.BVHTree, per l'ombra di contatto cotta nei vertici) e, per auto, motore
e sedia, le mesh ridotte dalla pipeline (`scan.py`). Unità in metri, base a y=0, fronte verso +z.
Ogni vertice porta posizione, normale, coordinata sull'atlante, ombra, quota di tinta, luce propria,
ruvidità e metallo: un solo materiale e una sola chiamata di disegno per modello.
"""
import base64
import json
import math
import sys

try:
    import bpy  # noqa: F401  (inizializza mathutils)
    import numpy as np
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
except ImportError:  # scan.py usa solo la mappa dell'atlante
    BVHTree = Vector = None

W, H = 2048, 3456


def tile(x, y, w, h, m=3):
    return x + m, y + m, w - 2 * m, h - 2 * m


SURF = {n: tile(i % 3 * 341.33, 2048 + i // 3 * 341.33, 341.33, 341.33, 6) for i, n in enumerate(
    ['paint', 'iron', 'steel', 'planks', 'concrete', 'fabric', 'rubber', 'rust', 'card'])}
SURF.update(teak=tile(1024, 3072, 256, 384, 6), walnut=tile(1280, 3072, 256, 384, 6), gold=tile(1536, 3072, 256, 256, 2),
            plastic=tile(1792, 3072, 256, 256, 6))
ROWS = [(0, 68), (70, 104), (105, 157), (158, 231), (233, 301), (302, 366), (367, 431), (433, 499)]
SRV = [tile(0, a * 2.048, 1024, (b - a) * 2.048, 2) for a, b in ROWS]
PANEL, SCREEN, KEYS, SWITCH = [tile(x, 1024 + y, 512, 512) for y in (0, 512) for x in (0, 512)]
CDOOR, VAULT, VEND, CSIDE = [tile(1024 + x, 1024 + y, 512, 512) for y in (0, 512) for x in (0, 512)]
GLASS = (1030 + 330, 2048 + 60, 60, 40)
CARSIDE, CARFRONT, CARREAR = (1024, 2048, 1024, 384), (0, 3072, 512, 384), (512, 3072, 512, 384)
ENGINE = (1024, 2432, 1024, 640)
# metallo, ruvidità
STEEL, PAINT, WOOD, CLOTH, STONE = (.8, .42), (.25, .5), (0, .82), (0, .95), (0, .93)


def sub(t, u0, v0, u1, v1):
    return t[0] + t[2] * u0, t[1] + t[3] * v0, t[2] * (u1 - u0), t[3] * (v1 - v0)


class Kit:
    def __init__(self, seed=1):
        self.p, self.n, self.t, self.k, self.f = [], [], [], [], []
        self.rng = np.random.default_rng(seed)
        self.count = 0

    def add(self, pos, nrm, uv, faces, tint=0., lit=0., mat=PAINT, shade=1.):
        pos = np.asarray(pos, float)
        m = len(pos)
        self.p.append(pos)
        self.n.append(np.asarray(nrm, float))
        self.t.append(np.asarray(uv, float))
        self.k.append(np.tile([shade, tint, lit, mat[1], mat[0]], (m, 1)))
        self.f.append(np.asarray(faces, int) + self.count)
        self.count += m

    def patch(self, t, w, h, grain=1.1):
        """Un ritaglio a caso della superficie, in scala: `grain` metri per lato della tessera."""
        a, b = min(1, w / grain), min(1, h / grain)
        u, v = self.rng.random() * (1 - a), self.rng.random() * (1 - b)
        return sub(t, u, v, u + a, v + b)

    def box(self, x, y, z, w, h, d, surf='paint', bevel=.006, front=None, back=None, top=None, sides=None, grain=1.1,
            rot=None, skip='', **q):
        """Scatola con spigoli smussati; (x,y,z) è il centro della base."""
        t = SURF[surf] if isinstance(surf, str) else surf
        b = min(bevel, w / 2.2, h / 2.2, d / 2.2)
        half = np.array([w, h, d]) / 2
        own = {'z+': front, 'z-': back, 'y+': top, 'x+': sides, 'x-': sides}
        P, N, U, F, idx = [], [], [], [], {}
        for ax in range(3):
            for s in (1, -1):
                name = 'xyz'[ax] + ('+' if s > 0 else '-')
                u, v = [(2, 1), (0, 2), (0, 1)][ax]
                r = own.get(name) or self.patch(t, 2 * half[u], 2 * half[v], grain)
                flip = {('x', 1): -1, ('x', -1): 1, ('z', 1): 1, ('z', -1): -1}.get(('xyz'[ax], s), 1)
                ring = []
                for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    q0 = np.zeros(3)
                    q0[ax] = s * half[ax]
                    q0[u], q0[v] = a * (half[u] - b), c * (half[v] - b)
                    nn = np.zeros(3)
                    nn[ax] = s
                    fu = (a * flip + 1) / 2
                    fv = (1 - c) / 2 if ax != 1 else (c * s + 1) / 2
                    ring.append(len(P))
                    idx[(ax, s, a if u == 0 else c if v == 0 else s, a if u == 1 else c if v == 1 else s,
                         a if u == 2 else c if v == 2 else s)] = len(P)
                    P.append(q0)
                    N.append(nn)
                    U.append((r[0] + r[2] * fu, r[1] + r[3] * fv))
                if name in skip.split():
                    continue
                g = [[0, 1, 2], [0, 2, 3]]
                cross = np.cross(P[ring[1]] - P[ring[0]], P[ring[2]] - P[ring[0]])
                F += [[ring[i] for i in (tri if cross[ax] * s > 0 else tri[::-1])] for tri in g]
        if bevel > 0:
            def face(ids):
                a, b0, c = (P[i] for i in ids[:3])
                n = np.cross(b0 - a, c - a)
                mid = np.mean([P[i] for i in ids], 0)
                ids = ids if n @ mid > 0 else ids[::-1]
                F.extend([ids[0], ids[i], ids[i + 1]] for i in range(1, len(ids) - 1))
            for a1 in range(3):
                for a2 in range(a1 + 1, 3):
                    a3 = 3 - a1 - a2
                    for s1 in (1, -1):
                        for s2 in (1, -1):
                            def at(ax, s3):
                                sg = [0, 0, 0]
                                sg[a1], sg[a2], sg[a3] = s1, s2, s3
                                return idx[(ax, sg[ax], *sg)]
                            face([at(a1, 1), at(a1, -1), at(a2, -1), at(a2, 1)])
            for s1 in (1, -1):
                for s2 in (1, -1):
                    for s3 in (1, -1):
                        face([idx[(ax, (s1, s2, s3)[ax], s1, s2, s3)] for ax in range(3)])
        P, N = np.array(P), np.array(N)
        P[:, 1] += h / 2
        if rot is not None:
            P, N = P @ rot.T, N @ rot.T
        self.add(P + [x, y, z], N, U, F, **q)

    def tube(self, a, b, r, surf='steel', seg=10, r2=None, caps=True, smooth=True, cap=None, grain=.9, **q):
        a, b = np.array(a, float), np.array(b, float)
        self.sweep([a, b], [r, r if r2 is None else r2], surf, seg, caps, cap, grain, **q)

    def sweep(self, path, radius, surf='steel', seg=8, caps=False, cap=None, grain=.9, closed=False, **q):
        """Tubo lungo una spezzata, con normali continue."""
        path = np.asarray(path, float)
        n = len(path)
        radius = np.broadcast_to(radius, n).astype(float)
        t = SURF[surf] if isinstance(surf, str) else surf
        tang = np.gradient(path, axis=0) if not closed else np.roll(path, -1, 0) - np.roll(path, 1, 0)
        tang /= np.linalg.norm(tang, axis=1)[:, None]
        up = np.array([0, 1., 0]) if abs(tang[0][1]) < .9 else np.array([1., 0, 0])
        P, N, U, F = [], [], [], []
        length = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
        total = max(length[-1], 1e-6)
        r = self.patch(t, total, 2 * math.pi * radius.max(), grain)
        for i in range(n):
            e1 = np.cross(up, tang[i])
            e1 /= np.linalg.norm(e1)
            e2 = np.cross(tang[i], e1)
            up = e2 if abs(tang[i] @ up) < .99 else up
            slope = 0 if n < 2 or closed else (radius[min(i + 1, n - 1)] - radius[max(i - 1, 0)]) / max(
                1e-6, length[min(i + 1, n - 1)] - length[max(i - 1, 0)])
            for j in range(seg + 1):
                c, s = math.cos(j / seg * 2 * math.pi), math.sin(j / seg * 2 * math.pi)
                d = e1 * c + e2 * s
                P.append(path[i] + d * radius[i])
                nn = d - tang[i] * slope
                N.append(nn / np.linalg.norm(nn))
                U.append((r[0] + r[2] * length[i] / total, r[1] + r[3] * j / seg))
        rings = n if closed else n - 1
        for i in range(rings):
            for j in range(seg):
                a0, b0 = i * (seg + 1) + j, (i + 1) % n * (seg + 1) + j
                F += [[a0, b0, b0 + 1], [a0, b0 + 1, a0 + 1]]
        self.add(P, N, U, self.outward(P, N, F), **q)
        if caps and not closed:
            for i, s in ((0, -1), (n - 1, 1)):
                if radius[i] < 1e-4:
                    continue
                base = np.array(P[i * (seg + 1):(i + 1) * (seg + 1) - 1])
                c = cap or self.patch(t, 2 * radius[i], 2 * radius[i], grain)
                ang = np.arange(seg) / seg * 2 * math.pi
                uv = np.stack([c[0] + c[2] * (.5 + .5 * np.cos(ang)), c[1] + c[3] * (.5 + .5 * np.sin(ang))], 1)
                nn = np.tile(tang[i] * s, (seg, 1))
                self.add(base, nn, uv, self.outward(base, nn, [[0, j, j + 1] for j in range(1, seg - 1)]), **q)

    @staticmethod
    def outward(P, N, F):
        P, N, F = np.asarray(P), np.asarray(N), np.asarray(F)
        g = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
        turn = (g * N[F].mean(1)).sum(1) < 0
        F[turn] = F[turn][:, ::-1]
        return F

    def ring(self, c, r, tube, axis='z', seg=20, side=6, **q):
        a = np.arange(seg) / seg * 2 * math.pi
        u, v = {'z': ((1, 0, 0), (0, 1, 0)), 'y': ((1, 0, 0), (0, 0, 1)), 'x': ((0, 0, 1), (0, 1, 0))}[axis]
        self.sweep(np.array(c) + r * (np.cos(a)[:, None] * np.array(u) + np.sin(a)[:, None] * np.array(v)),
                   tube, seg=side, closed=True, **q)

    def quad(self, corners, r, **q):
        """Quadrilatero (in basso a sinistra, in senso antiorario visto da fuori) con un ritaglio dell'atlante."""
        P = np.array(corners, float)
        n = np.cross(P[1] - P[0], P[2] - P[0])
        n /= np.linalg.norm(n)
        self.add(P, np.tile(n, (4, 1)), [(r[0], r[1] + r[3]), (r[0] + r[2], r[1] + r[3]), (r[0] + r[2], r[1]), (r[0], r[1])],
                 [[0, 1, 2], [0, 2, 3]], **q)

    def extrude(self, profile, z0, z1, surf, axis='z', grain=1.3, ends=True, **q):
        """Profilo (x,y) antiorario tirato lungo z: spigoli vivi, una faccia per lato."""
        pr = np.array(profile, float)
        L = abs(z1 - z0)
        for i in range(len(pr)):
            a, b = pr[i], pr[(i + 1) % len(pr)]
            r = self.patch(SURF[surf], L, np.linalg.norm(b - a), grain)
            self.quad([(a[0], a[1], z1), (a[0], a[1], z0), (b[0], b[1], z0), (b[0], b[1], z1)], r, **q)
        if ends:
            lo, size = pr.min(0), np.ptp(pr, 0)
            r = self.patch(SURF[surf], *size, grain)
            uv = np.c_[r[0] + r[2] * (pr[:, 0] - lo[0]) / size[0], r[1] + r[3] * (1 - (pr[:, 1] - lo[1]) / size[1])]
            c = pr.mean(0)
            for z, s in ((z1, 1), (z0, -1)):
                P = np.c_[np.vstack([pr, c]), np.full(len(pr) + 1, z)]
                N = np.tile([0, 0, s], (len(P), 1))
                m = len(pr)
                self.add(P, N, np.vstack([uv, uv.mean(0)]), self.outward(P, N, [[m, i, (i + 1) % m] for i in range(m)]), **q)

    def mesh(self, P, N, uv, F, **q):
        self.add(P, N, uv, F, **q)

    def done(self, ao=True, rays=40, reach=.45, floor=True):
        P, N, U, K, F = (np.vstack(a) for a in (self.p, self.n, self.t, self.k, self.f))
        if ao:
            size = np.ptp(P, 0).max()
            reach = min(reach, size * .5)
            tree = BVHTree.FromPolygons([tuple(v) for v in P], [tuple(int(i) for i in f) for f in F])
            i = np.arange(rays) + .5
            cz, ph = np.sqrt(1 - i / rays), math.pi * (1 + 5 ** .5) * i
            ray = np.stack([np.sqrt(1 - cz * cz) * np.cos(ph), np.sqrt(1 - cz * cz) * np.sin(ph), cz], 1)
            for v in range(len(P)):
                n = N[v]
                a = np.cross(n, (0, 1, 0) if abs(n[1]) < .9 else (1, 0, 0))
                a /= np.linalg.norm(a)
                d = ray @ np.stack([a, np.cross(n, a), n])
                o, hit = P[v] + n * .004, 0.
                for q in d:
                    h = tree.ray_cast(Vector(o), Vector(q), reach)
                    if h[0] is not None:
                        hit += 1 - .6 * h[3] / reach
                    elif floor and q[1] < -.05 and -o[1] / q[1] < reach:
                        hit += 1 - .6 * (-o[1] / q[1]) / reach
                K[v, 0] *= max(.16, 1 - .95 * hit / rays)
        lo, hi = P.min(0), P.max(0)
        span = np.maximum(hi - lo, 1e-6)
        q16 = np.round((P - lo) / span * 65535).astype('<u2')
        n8 = np.round(N / np.linalg.norm(N, axis=1)[:, None] * 127).astype(np.int8)
        uv = np.round(np.clip(U / [W, H], 0, 1) * 65535).astype('<u2')
        k8 = np.round(np.clip(np.c_[K[:, :1] / 2.2, K[:, 1:3], K[:, 3] * .49 + (K[:, 4] > .5) * .5], 0, 1) * 255).astype(np.uint8)
        blob = q16.tobytes() + uv.tobytes() + n8.tobytes() + k8.tobytes()
        blob += b'\0' * (len(blob) % 2) + F.astype('<u2').tobytes()
        return {'v': len(P), 'i': F.size, 'lo': [round(float(x), 4) for x in lo], 'span': [round(float(x), 4) for x in span],
                'b': base64.b64encode(blob).decode()}


def write(models, out):
    lines = ',\n'.join(f'{json.dumps(n)}:{json.dumps(m, separators=(",", ":"))}' for n, m in models.items())
    with open(out, 'w') as f:
        f.write(HEAD + lines + TAIL)
    for n, m in models.items():
        print(f'{n:12s} vertici {m["v"]:5d} triangoli {m["i"] // 3:5d}  misure', [round(x, 2) for x in m['span']])
    print('totale', sum(len(m['b']) for m in models.values()) // 1024, 'KB')


HEAD = """/* Oggetti di scena modellati e fotografati: generato da tools/prop_kit/kit.py, non modificare a mano.
 * Un atlante solo (world-media/kit.webp), una geometria per modello, istanze a volontà. */
(function(host){
'use strict';
const models={
"""
TAIL = r"""
};
const cache=new Map();
function read(name){
 const m=models[name];if(!m)return null;
 const text=atob(m.b),b=new Uint8Array(text.length);
 for(let i=0;i<b.length;i++)b[i]=text.charCodeAt(i);
 const n=m.v,q=new Uint16Array(b.buffer,0,n*3),p=new Float32Array(n*3);
 for(let i=0;i<p.length;i++)p[i]=m.lo[i%3]+q[i]/65535*m.span[i%3];
 // Dopo 6 byte di posizione, 4 di uv, 3 di normale e 4 di materia, gli indici partono pari.
 return {p,uv:new Uint16Array(b.buffer.slice(n*6,n*10)),n:new Int8Array(b.buffer.slice(n*10,n*13)),
  k:new Uint8Array(b.buffer.slice(n*13,n*17)),i:new Uint16Array(b.buffer.slice(n*17+n%2,n*17+n%2+m.i*2))};
}
// Le geometrie sono condivise da tutti i livelli: chi le usa non le elimina.
function geometry(T,name){
 let g=cache.get(name);
 if(!g){
  const d=read(name);if(!d)return null;
  g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(d.p,3));
  g.setAttribute('normal',new T.BufferAttribute(d.n,3,true));
  g.setAttribute('uv',new T.BufferAttribute(d.uv,2,true));
  g.setAttribute('kit',new T.BufferAttribute(d.k,4,true));
  g.setIndex(new T.BufferAttribute(d.i,1));
  g.userData.shared=true;cache.set(name,g);
 }
 return g;
}
const size=name=>{const m=models[name];return m&&{lo:m.lo,span:m.span,triangles:m.i/3}};
// L'ombra cotta, la tinta dell'istanza solo dove c'è vernice, schermi e spie accesi, ferro e gomma
// distinti senza altre texture. Vale per il materiale pieno e per quello leggero della qualità bassa.
function dress(m){
 m.userData.kit=true;
 m.onBeforeCompile=s=>{
  s.vertexShader='attribute vec4 kit;varying vec4 vKit;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vKit=kit;');
  s.fragmentShader='varying vec4 vKit;\n'+s.fragmentShader
   .replace('#include <color_fragment>',`float kitPaint=vKit.y*clamp(diffuseColor.a*2.-1.,0.,1.);diffuseColor.a=1.;
#if defined(USE_COLOR)||defined(USE_INSTANCING_COLOR)
 diffuseColor.rgb*=mix(vec3(1.),vColor*1.75,kitPaint);
#endif
 vec3 kitLit=diffuseColor.rgb*vKit.z;diffuseColor.rgb*=min(1.6,vKit.x*2.2);`)
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nfloat kitMetal=step(.495,vKit.w);roughnessFactor=clamp((vKit.w-.5*kitMetal)/.49,.08,1.);')
   .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=kitMetal*.62;')
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=kitLit*1.35;');
 };
 m.customProgramCacheKey=()=>'kit-v1';m.needsUpdate=true;
 return m;
}
// Un materiale solo per tutto il gioco: la fotografia si decodifica una volta.
let shared=null;
function material(T){
 if(shared)return shared;
 const m=new T.MeshStandardMaterial({roughness:.8,envMapIntensity:.7});
 if(typeof document!=='undefined'){
  const map=new T.TextureLoader().load('world-media/kit.webp');
  map.colorSpace=T.SRGBColorSpace;map.flipY=false;map.anisotropy=4;m.map=map;
 }
 return shared=dress(m);
}
host.UTKit={dress,material,names:Object.keys(models),geometry,size};
})(typeof window==='undefined'?globalThis:window);
"""

if __name__ == '__main__':
    from models import build
    write(build(sys.argv[1]), sys.argv[2])
