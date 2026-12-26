"""Dalla mesh generata (TripoSG, MIT) al modello da gioco: pulita, orientata, a misura, ridotta, con le
fotografie dell'atlante proiettate dalle viste ortogonali. Scrive nome.npz per models.py.

    python tools/prop_kit/scan.py <cartella con nome.ply> car chair
"""
import sys

import fast_simplification
import numpy as np
import trimesh
from PIL import Image

import kit as K

# lunghezza, altezza, larghezza in metri; triangoli
SIZE = {'car': (4.24, 1.42, 1.74, 4200), 'engine': (3.8, 2.3, 1.75, 4600), 'chair': (.66, 1.08, .66, 2600)}


def load(path):
    m = trimesh.load(path, process=True)
    if m.volume < 0:
        m.invert()
    parts = m.split(only_watertight=False)
    big = max(len(p.faces) for p in parts)
    m = trimesh.util.concatenate([p for p in parts if len(p.faces) > big * .004])
    trimesh.smoothing.filter_taubin(m, lamb=.5, nu=.53, iterations=8)
    return m


def silhouette(a, b, shape=(48, 128)):
    img = np.zeros(shape, bool)
    u = (a - a.min()) / np.ptp(a)
    v = (b - b.min()) / np.ptp(b)
    img[((1 - v) * (shape[0] - 1)).astype(int), (u * (shape[1] - 1)).astype(int)] = True
    return img


def upright(m, long_first=True):
    """La base resta giù (y); il lato lungo va su z."""
    v = m.vertices
    if long_first and np.ptp(v[:, 0]) > np.ptp(v[:, 2]):
        m.apply_transform(trimesh.transformations.rotation_matrix(np.pi / 2, (0, 1, 0)))
    return m


def square(m):
    """Raddrizza la rotazione residua attorno alla verticale: la pianta deve stare nel rettangolo più stretto."""
    best = min(np.linspace(-.3, .3, 61), key=lambda a: np.prod(np.ptp(
        m.vertices[:, [0, 2]] @ np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]]), axis=0)))
    m.apply_transform(trimesh.transformations.rotation_matrix(best, (0, 1, 0)))
    a = np.ptp(m.vertices[:, [0, 2]], axis=0)
    print('raddrizzata di', round(float(best), 3), 'pianta', a.round(3))
    return m


def face_front(m, photo):
    """Il muso va verso +z: vince il verso la cui sagoma somiglia alla fotografia di fianco."""
    a = np.asarray(Image.open(photo).convert('RGB')).astype(int)
    solid = a.min(2) < 236
    r = np.where(solid)
    solid = solid[r[0].min():r[0].max() + 1, r[1].min():r[1].max() + 1]
    mask = np.asarray(Image.fromarray((solid * 255).astype('uint8')).resize((128, 48))) > 90
    p = m.sample(200000)
    score = [(silhouette(s * p[:, 2], p[:, 1]) == mask).mean() for s in (1, -1)]
    print('somiglianza dei due versi', np.round(score, 3))
    if score[1] > score[0]:
        m.apply_transform(trimesh.transformations.rotation_matrix(np.pi, (0, 1, 0)))
    return m


def fit(m, name):
    length, height, width, target = SIZE[name]
    lo, hi = m.bounds
    m.apply_translation([-(lo[0] + hi[0]) / 2, -lo[1], -(lo[2] + hi[2]) / 2])
    m.apply_scale([width / (hi[0] - lo[0]), height / (hi[1] - lo[1]), length / (hi[2] - lo[2])])
    p, f = fast_simplification.simplify(m.vertices.astype('f4'), m.faces, target_count=target, agg=4)
    return trimesh.Trimesh(p, f, process=True)


def charts(m, label, uv, props, crease=.62):
    """Un vertice per ogni coppia (vertice, carta): le cuciture cadono dove cambia la fotografia, lo spigolo dove l'angolo è vivo."""
    fn, V, F = m.face_normals, m.vertices, m.faces
    area = m.area_faces
    near = [[] for _ in V]
    for i, f in enumerate(F):
        for v in f:
            near[v].append(i)
    P, N, U, Q, G, seen = [], [], [], [], [], {}
    for i, f in enumerate(F):
        g = []
        for v in f:
            n = sum(fn[j] * area[j] for j in near[v] if fn[j] @ fn[i] > crease)
            n = n / (np.linalg.norm(n) + 1e-12)
            key = (v, label[i], tuple(np.round(n, 1)))
            if key not in seen:
                seen[key] = len(P)
                P.append(V[v]); N.append(n); U.append(uv(V[v], label[i])); Q.append(props(V[v], label[i]))
            g.append(seen[key])
        G.append(g)
    return dict(p=np.array(P), n=np.array(N), uv=np.array(U), k=np.array(Q), f=np.array(G))


def pick(n, order):
    return max(order, key=lambda o: n @ np.array(o[1], float) * o[2])[0]


def car(folder):
    m = fit(face_front(square(upright(load(folder + '/car.ply'))), folder + '/../carside.png'), 'car')
    lo, hi = m.bounds
    sides = [('L', (1, 0, 0), 1.12), ('R', (-1, 0, 0), 1.12), ('F', (0, .42, .9), 1.), ('B', (0, .42, -.9), 1.), ('T', (0, 1, 0), .985), ('D', (0, -1, 0), 1)]
    label = [pick(n, sides) for n in m.face_normals]
    # Parabrezza e lunotto sono quasi piatti: li si riconosce dal posto, misurato sulla foto di fianco.
    at = (m.triangles_center - lo) / (hi - lo)
    for i, (n, c) in enumerate(zip(m.face_normals, at)):
        if c[1] > .52 and abs(n[0]) < .72 and n[1] > 0 and (.555 < c[2] < .74 or .09 < c[2] < .25):
            label[i] = 'F' if c[2] > .5 else 'B'
    # Il tetto è vernice piana, come il centro della portiera.
    paint = (K.CARSIDE[0] + 470, K.CARSIDE[1] + 176, 110, 34)

    def uv(p, c):
        x, y, z = (p - lo) / (hi - lo)
        if c in 'LR':
            r = K.CARSIDE
            return r[0] + r[2] * (.006 + .988 * z), r[1] + r[3] * (.012 + .976 * (1 - y))
        if c in 'FB':
            r = K.CARFRONT if c == 'F' else K.CARREAR
            # La foto comprende gli specchietti: la scocca ne occupa il 95 per cento.
            u = .5 + (.5 - x if c == 'F' else x - .5) * .95
            return r[0] + r[2] * u, r[1] + r[3] * (.012 + .976 * (1 - y))
        if c == 'T':
            return paint[0] + paint[2] * z, paint[1] + paint[3] * x
        r = K.SURF['rubber']
        return r[0] + r[2] * z, r[1] + r[3] * x

    def props(p, c):
        return (0, 0, .95, 0) if c == 'D' else (1, 0, .30, 0)

    out = charts(m, label, uv, props)
    np.savez_compressed(folder + '/car.npz', **out)
    # La stessa scocca dopo il fuoco: fumo su tutto, la vernice prende il colore della ruggine.
    np.savez_compressed(folder + '/wreck.npz', **{**out, 'k': out['k'] * (1, 0, 0, 0) + (0, 0, .94, 0), 'shade': .42})
    return m, out


def engine(folder):
    m = fit(face_front(square(upright(load(folder + '/engine.ply'))), folder + '/../engside.png'), 'engine')
    m.apply_transform(trimesh.transformations.rotation_matrix(np.pi / 2, (0, 1, 0)))
    lo, hi = m.bounds
    sides = [('S', (0, 0, 1), 1.35), ('N', (0, 0, -1), 1.35), ('E', (1, 0, 0), 1), ('W', (-1, 0, 0), 1), ('T', (0, 1, 0), 1), ('D', (0, -1, 0), 1)]
    label = [pick(n, sides) for n in m.face_normals]

    def uv(p, c):
        x, y, z = (p - lo) / (hi - lo)
        r = K.ENGINE
        if c in 'SN':
            return r[0] + r[2] * (.004 + .992 * x), r[1] + r[3] * (.006 + .988 * (1 - y))
        # Fianchi corti e sopra: ghisa verniciata presa dal basamento, senza stirare i particolari.
        s = (r[0] + 300, r[1] + 350, 210, 120) if c in 'TD' else (r[0] + 40, r[1] + 270, 60, 180)
        return s[0] + s[2] * (x if c in 'TD' else z), s[1] + s[3] * (z if c in 'TD' else 1 - y)

    out = charts(m, label, uv, lambda p, c: (0, 0, .5, 1))
    np.savez_compressed(folder + '/engine.npz', **out)
    return m, out


if __name__ == '__main__':
    for n in sys.argv[2:]:
        _, o = globals()[n](sys.argv[1])
        print(n, 'triangoli', len(o['f']), 'vertici', len(o['p']))
