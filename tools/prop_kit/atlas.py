"""Compone l'atlante fotografico degli oggetti (world-media/kit.webp) dalle immagini sorgente.

    python3 tools/prop_kit/atlas.py <cartella sorgenti> build_apk/assets/world-media/kit.webp

Il canale alfa non è trasparenza: dice quanto la superficie prende il colore dell'istanza
(1 la carrozzeria, .5 vetri, gomme e fanali). Mai sotto .5: i browser, togliendo la
premoltiplicazione, perderebbero il colore dei punti scuri.
"""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd

W, H, SCALE = 2048, 3456, .75


def load(folder, name):
    return Image.open(f'{folder}/{name}.png').convert('RGB')


def cut(image, x0=0, x1=None):
    """Ritaglia il soggetto dal fondo bianco e allarga i suoi bordi fuori dalla sagoma."""
    a = np.asarray(image)[:, x0:x1].astype(np.float32)
    mask = nd.binary_opening((255 - a).max(-1) > 14, iterations=2)
    label, n = nd.label(mask)
    size = nd.sum(mask, label, range(1, n + 1))
    mask = nd.binary_fill_holes(label == 1 + int(np.argmax(size)))
    y, x = np.where(mask)
    box = (slice(y.min(), y.max() + 1), slice(x.min(), x.max() + 1))
    a, mask = a[box], nd.binary_erosion(mask[box], iterations=3)
    nearest = nd.distance_transform_edt(~mask, return_distances=False, return_indices=True)
    return Image.fromarray(a[tuple(nearest)].astype(np.uint8)), mask


def paint_mask(image, glass):
    """1 dove c'è lamiera verniciata: grigio chiaro e poco saturo, fuori dai vetri."""
    a = np.asarray(image).astype(np.float32)
    value, chroma = a.max(-1), a.max(-1) - a.min(-1)
    m = np.clip((value - 105) / 45, 0, 1) * np.clip((34 - chroma) / 12, 0, 1)
    m = nd.gaussian_filter(m, 1.2)
    m[glass] = 0
    return m


def car(image, polygons, wheels=()):
    w, h = image.size
    layer = Image.new('L', image.size, 0)
    d = ImageDraw.Draw(layer)
    for p in polygons:
        d.polygon([(x * w, y * h) for x, y in p], fill=255)
    glass = np.asarray(layer) > 0
    m = paint_mask(image, glass)
    for x, y, r in wheels:
        yy, xx = np.mgrid[0:h, 0:w]
        m[(xx - x * w) ** 2 + (yy - y * h) ** 2 < (r * w) ** 2] = 0
    a = np.asarray(image).astype(np.float32)
    # Fuori era giorno: i vetri tornano scuri e un poco azzurrati.
    dark = a * np.array([.20, .25, .28]) + np.array([4, 7, 9])
    soft = nd.gaussian_filter(glass.astype(np.float32), 1.0)[..., None]
    return np.dstack([a * (1 - soft) + dark * soft, 128 + m * 127]).clip(0, 255).astype(np.uint8)


def seal(steel):
    """Il bollo d'oro del regime: corona, stella e una corona di puntini, in rilievo."""
    big = Image.new('L', (1024, 1024), 128)
    d = ImageDraw.Draw(big)
    for r, v, w in ((500, 205, 26), (440, 70, 10), (330, 190, 14)):
        d.ellipse((512 - r, 512 - r, 512 + r, 512 + r), outline=v, width=w)
    for i in range(36):
        a = i / 36 * 2 * np.pi
        x, y = 512 + np.cos(a) * 385, 512 + np.sin(a) * 385
        d.ellipse((x - 15, y - 15, x + 15, y + 15), fill=215)
    star = [(512 + np.sin(i * np.pi / 5) * (270 if i % 2 == 0 else 115), 512 - np.cos(i * np.pi / 5) * (270 if i % 2 == 0 else 115))
            for i in range(10)]
    d.polygon(star, fill=225)
    h = np.asarray(big.resize((256, 256), Image.LANCZOS)).astype(np.float32)
    gy, gx = np.gradient(nd.gaussian_filter(h, .8))
    light = 1 + (gx + gy) * -.012 + (h - 128) / 420
    base = steel.astype(np.float32).mean(-1, keepdims=True) / 150
    return (base * light[..., None] * np.array([214, 158, 58])).clip(0, 255).astype(np.uint8)


def main(src, out):
    media = out.rsplit('/', 1)[0]
    atlas = np.zeros((H, W, 4), np.uint8)
    atlas[..., 3] = 255

    def put(img, x, y, w, h):
        img = img if isinstance(img, Image.Image) else Image.fromarray(img)
        # I canali vanno ridotti uno a uno: con l'alfa in mezzo Pillow annerirebbe vetri e gomme.
        bands = [np.asarray(b.resize((w, h), Image.LANCZOS)) for b in img.split()]
        atlas[y:y + h, x:x + w, :len(bands)] = np.dstack(bands)

    for name, x, y in (('srv', 0, 0), ('book', 1024, 0), ('panel', 0, 1024), ('doors', 1024, 1024), ('surf', 0, 2048)):
        put(load(src, name), x, y, 1024, 1024)
    side, _ = cut(load(src, 'carside'))
    front, _ = cut(load(src, 'carfr'), 0, 768)
    rear, _ = cut(load(src, 'carfr'), 768, None)
    side_glass = [[(.203, .37), (.26, .06), (.30, .025), (.42, .01), (.425, .33), (.36, .335), (.21, .335)],
                  [(.445, .01), (.55, .025), (.665, .30), (.62, .335), (.445, .33)]]
    fr_glass = [[(.17, .33), (.255, .04), (.75, .04), (.83, .33)]]
    rr_glass = [[(.18, .30), (.265, .05), (.74, .05), (.82, .30)]]
    wheels = [(.185, .77, .078), (.813, .77, .078)]
    put(car(side, side_glass, wheels), 1024, 2048, 1024, 384)
    put(car(front, fr_glass), 0, 3072, 512, 384)
    put(car(rear, rr_glass), 512, 3072, 512, 384)
    # I legni che il gioco possiede già, scuriti; poi oro timbrato e plastica liscia.
    for i, (name, tone) in enumerate((('teak', (.66, .47, .31)), ('walnut', (.42, .27, .18)))):
        wood = np.asarray(Image.open(f'{media}/{name}-albedo.webp').convert('RGB')).astype(np.float32)
        put((wood * tone).astype(np.uint8), 1024 + i * 256, 3072, 256, 384)
    put(seal(np.asarray(load(src, 'surf').crop((683, 0, 1023, 340)).resize((256, 256)))), 1536, 3072, 256, 256)
    grain = nd.gaussian_filter(np.random.default_rng(3).normal(0, 1, (256, 256)), 1.1) * 14
    dirt = nd.gaussian_filter(np.random.default_rng(4).normal(0, 1, (256, 256)), 24) * 420
    put(np.repeat((176 + grain + np.clip(dirt, -26, 12))[..., None], 3, 2).clip(0, 255).astype(np.uint8), 1792, 3072, 256, 256)
    engine, _ = cut(load(src, 'engside'))
    put(engine, 1024, 2432, 1024, 640)
    size = int(W * SCALE), int(H * SCALE)
    img = Image.merge('RGBA', [b.resize(size, Image.LANCZOS) for b in Image.fromarray(atlas).split()])
    img.save(out, quality=80, method=6, alpha_quality=70, exact=True)


if __name__ == '__main__':
    main(*sys.argv[1:3])
