"""Rebuild the double eagle and textile maps locally, without source artwork.

Run: python tools/build_flag.py
The print is opaque dye in the cloth. Its albedo includes no directional
lighting or large folds. The normal texture uses the OpenGL +Y convention.
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageOps

from asset_common import ASSETS


DECAL = 2048
FLAG = (2048, round(2048 * 5 / 7))
DEST = ASSETS / "ui-media"
STEM = "flag_albania_pbr"
NAMES = ("albanian_eagle", STEM, STEM + "-normal", STEM + "-roughness", STEM + "-ao")


def double_eagle() -> Image.Image:
    """Draw the right half of the device in a 512 × 1024 design grid."""
    half = Image.new("L", (2048, 4096))
    canvas = ImageDraw.Draw(half)
    steps = np.linspace(0, 1, 41)[1:, None]
    weights = np.hstack(((1 - steps) ** 3, 3 * steps * (1 - steps) ** 2,
                         3 * (1 - steps) * steps ** 2, steps ** 3))

    def path(start, *segments, fill=255):
        points = [start]
        for seg in segments:
            if len(seg) == 2:
                points.append(seg)
            else:
                ctrl = np.array([points[-1], seg[:2], seg[2:4], seg[4:]])
                points.extend(weights @ ctrl)
        canvas.polygon([tuple(pt) for pt in np.rint(np.array(points) * 4).astype(int).tolist()],
                       fill=fill)

    # Leg and four crossed toes, each ending in a pointed sickle claw.
    path((167, 645), (320, 685), (313, 703), (160, 665))
    path((307, 687), (354, 652), (361, 647, 359, 637, 368, 633),
         (381, 627, 386, 637, 394, 632), (400, 628, 411, 629, 423, 639),
         (408, 639, 405, 643, 400, 651), (394, 665, 385, 670, 367, 666),
         (325, 698))
    path((312, 688), (378, 684), (393, 668, 405, 663, 423, 676),
         (433, 685, 446, 677, 456, 699), (445, 692, 439, 692, 430, 697),
         (411, 710, 396, 710, 379, 697), (314, 703))
    path((314, 688), (362, 714), (387, 707, 400, 718, 404, 738),
         (406, 748, 415, 756, 412, 777), (403, 757, 398, 752, 387, 755),
         (368, 758, 355, 750, 354, 727), (300, 704))
    path((317, 700), (268, 719), (262, 737, 252, 741, 239, 740),
         (225, 738, 219, 743, 214, 758), (209, 744, 213, 734, 221, 726),
         (226, 708, 237, 704, 253, 709), (303, 683))

    # One uninterrupted contour from the neck crest to the tip of the tail.
    path((0, 178), (38, 138), (20, 133), (32, 121, 51, 112, 78, 109),
         (42, 105), (49, 94, 64, 82, 86, 74), (53, 49),
         (118, 47, 150, 7, 192, 34), (196, 37, 198, 41, 199, 45),
         # Open hooked bill. The narrow, upturned tongue projects past it.
         (238, 35, 254, 54, 246, 78), (236, 58, 218, 59, 195, 83),
         (220, 87, 248, 84, 264, 66), (271, 57, 275, 49, 282, 50),
         (296, 52, 288, 74, 274, 81), (254, 95, 220, 96, 188, 94),
         (203, 106, 225, 109, 245, 98), (232, 127, 165, 115, 124, 149),
         (94, 173, 79, 205, 87, 229), (97, 260, 145, 254, 151, 221),
         (156, 196, 141, 177, 152, 167), (179, 150, 243, 123, 259, 117),
         (266, 115, 272, 120, 276, 129),
         # Nine distinct primary feathers, curving progressively downward.
         (332, 122, 378, 83, 399, 46), (412, 24, 431, 37, 429, 64),
         (425, 109, 352, 155, 293, 158), (274, 159, 273, 181, 294, 182),
         (342, 186, 378, 166, 404, 140), (420, 124, 439, 140, 431, 162),
         (418, 201, 358, 222, 296, 211), (275, 207, 274, 228, 293, 234),
         (346, 251, 374, 243, 408, 215), (426, 201, 441, 217, 431, 241),
         (414, 279, 358, 296, 295, 261), (277, 251, 272, 273, 289, 283),
         (337, 313, 372, 316, 405, 292), (426, 277, 443, 297, 429, 320),
         (411, 351, 352, 365, 292, 311), (277, 298, 266, 317, 284, 333),
         (328, 372, 366, 382, 406, 365), (430, 354, 442, 379, 421, 399),
         (389, 430, 335, 412, 287, 362), (273, 347, 260, 364, 275, 382),
         (318, 432, 357, 446, 403, 435), (432, 428, 439, 451, 415, 470),
         (379, 498, 319, 464, 275, 410), (263, 395, 251, 410, 262, 428),
         (297, 480, 346, 511, 398, 503), (430, 499, 433, 522, 410, 538),
         (366, 565, 302, 526, 262, 457), (251, 438, 237, 451, 247, 471),
         (274, 528, 326, 570, 384, 569), (416, 567, 421, 589, 395, 603),
         (341, 630, 278, 570, 239, 497), (229, 478, 213, 486, 221, 505),
         (243, 556, 276, 581, 309, 602), (334, 619, 317, 640, 288, 629),
         (248, 612, 217, 567, 204, 521), (197, 497, 177, 507, 184, 532),
         # Shorter coverts on the underside of the wing.
         (193, 566, 208, 580, 226, 594), (248, 610, 230, 627, 207, 615),
         (176, 598, 166, 565, 161, 540), (157, 521, 139, 526, 143, 545),
         (154, 599, 181, 624, 219, 639), (230, 643, 229, 651, 221, 657),
         # Feathered thigh and negative space separating the fan.
         (159, 704), (151, 711, 145, 711, 139, 701),
         (121, 665, 90, 593, 63, 603), (33, 615, 48, 674, 105, 718),
         (131, 738, 149, 716, 172, 727), (195, 739, 174, 760, 145, 761),
         (117, 763, 108, 749, 96, 739), (83, 728, 72, 741, 85, 756),
         (103, 779, 120, 789, 143, 790), (174, 791, 170, 817, 141, 821),
         (110, 826, 89, 809, 75, 788), (62, 769, 51, 783, 61, 805),
         (71, 830, 90, 843, 113, 845), (144, 846, 125, 879, 99, 877),
         (77, 875, 59, 858, 49, 830), (41, 808, 26, 818, 30, 844),
         (34, 867, 51, 888, 68, 900), (0, 1000))
    # Almond-shaped eye beneath the brow, with a round pupil.
    path((134, 61), (145, 50, 173, 47, 184, 62),
         (174, 76, 148, 77, 134, 61), fill=0)
    canvas.ellipse((4*160, 4*56, 4*173, 4*69), fill=255)
    mask = Image.new("L", (4096, 4096))
    mask.paste(half, (2048, 0))
    mask.paste(ImageOps.mirror(half), (0, 0))
    decal = Image.new("RGBA", (DECAL, DECAL), (0, 0, 0, 0))
    alpha = mask.resize(decal.size, Image.Resampling.LANCZOS)
    silhouette = np.asarray(alpha)
    if not np.array_equal(silhouette, silhouette[:, ::-1]):
        raise ValueError("The two halves of the eagle differ")
    # At design x=303 the vertical slice passes through the nine primaries,
    # staying clear of the tongue above, the shorter coverts and the toes.
    section = silhouette[:1264, 1630] >= 128
    if np.count_nonzero(section[1:] & ~section[:-1]) != 9:
        raise ValueError("Expected nine distinct primary feathers per wing")
    decal.putalpha(alpha)
    return decal


def cloth_maps(decal: Image.Image):
    """Make all four PBR maps from the same woven surface, in register."""
    w, h = FLAG
    y = np.arange(h, dtype=np.float32)[:, None]
    x = np.arange(w, dtype=np.float32)[None, :]
    rng = np.random.default_rng(20261211)
    # Subpixel irregularities in yarn thickness and alignment are constant
    # along each individual warp/weft. Nothing here encodes a light direction.
    u = (x + .14 * np.sin(.017 * y) + .09 * np.cos(.028 * y)) * np.float32(np.pi / 4)
    v = (y + .16 * np.cos(.021 * x) + .08 * np.sin(.033 * x)) * np.float32(np.pi / 4)
    warp = np.cos(u)
    weft = np.cos(v)
    over = warp * weft
    spun = np.maximum(.67 * warp**2 + .34 * over, .67 * weft**2 - .34 * over)
    yarn = (rng.uniform(-.05, .05, size=(1, w)).astype(np.float32)
            + rng.uniform(-.05, .05, size=(h, 1)).astype(np.float32))
    fibre = spun - spun.mean() + yarn
    del u, v, warp, weft, over, spun, yarn
    # A two-row folded hem, with a slightly raised running stitch.
    dx, dy = np.minimum(x, w - 1 - x), np.minimum(y, h - 1 - y)
    edge = np.minimum(dx, dy)
    stitch_t = np.where(dx < dy, y, x)
    stitch = np.maximum(0, 1 - np.abs(edge - 10) / 1.65) * (
        .56 + .44 * np.cos(stitch_t * np.float32(np.pi / 4)))
    seam = np.exp(-((edge - 14) / 1.2)**2)
    hem = np.clip((14 - edge) * .5, 0, 1)
    height = .13 * fibre + .34 * stitch - .19 * seam + .25 * hem
    # Match the entire device height to 5/7 of the field. Resize the matte
    # first to carry anti-aliased black edges into the full-resolution albedo.
    matte = decal.getchannel("A")
    matte = matte.crop(matte.getbbox())
    mh = round(h * 5 / 7)
    mw = round(mh * matte.width / matte.height)
    emblem = Image.new("L", (w, h))
    emblem.paste(matte.resize((mw, mh), Image.Resampling.LANCZOS),
                 ((w - mw) // 2, (h - mh) // 2))
    ink = np.asarray(emblem, dtype=np.float32) / 255

    def byte(arr):
        return np.clip(np.rint(arr), 0, 255).astype(np.uint8)

    field = np.array([196, 18, 18], dtype=np.float32)
    dye = np.array([6, 6, 7], dtype=np.float32)
    # Keep black physically plausible at grazing angles. The separate
    # transparent decal, unlike the woven print, has pure black RGB.
    intensity = np.rint(8 * fibre + 10 * stitch - 11 * seam - 3 * hem)
    color = field + (dye - field) * ink[:, :, None]
    color += (intensity * (1 - .68 * ink))[:, :, None]
    yield STEM, Image.fromarray(byte(color))
    del color, intensity
    gy, gx = np.gradient(height)
    inv = 127.5 / np.sqrt(1 + gx**2 + gy**2)
    normal = np.stack((127.5 - gx * inv, 127.5 + gy * inv, 127.5 + inv), axis=-1)
    yield STEM + "-normal", Image.fromarray(byte(normal))
    del normal, gx, gy, inv
    yield STEM + "-roughness", Image.fromarray(byte(202 - 14 * ink - 13 * fibre - 16 * stitch))
    yield STEM + "-ao", Image.fromarray(byte(254 - 27 * np.maximum(-fibre, 0) - 25 * seam))


def valid(path: Path) -> bool:
    decal = path.stem == NAMES[0]
    try:
        with Image.open(path) as im:
            im.load()
            return (im.format == "WEBP"
                    and im.size == ((DECAL, DECAL) if decal else FLAG)
                    and (not decal or (im.mode == "RGBA" and im.getextrema()[-1] == (0, 255)))
                    and any(a != b for a, b in im.getextrema()))
    except (OSError, ValueError):
        return False


def main():
    if not ASSETS.is_dir():
        raise FileNotFoundError(f"Extract the game first: {ASSETS}")
    DEST.mkdir(exist_ok=True)
    paths = {name: DEST / (name + ".webp") for name in NAMES}
    needed = {n for n, p in paths.items() if not valid(p)}
    if not needed:
        print("Flag: all five textures are already valid.")
        return

    def save(name: str, texture: Image.Image):
        target = paths[name]
        tmp = target.with_suffix(".tmp.webp")
        try:
            texture.save(tmp, format="WEBP", lossless=True, method=4)
            tmp.replace(target)
        finally:
            tmp.unlink(missing_ok=True)
        print(f"{target.name}  {texture.width}x{texture.height}  {target.stat().st_size} B")

    if NAMES[0] in needed:
        decal = double_eagle()
        save(NAMES[0], decal)
    else:
        with Image.open(paths[NAMES[0]]) as im:
            decal = im.copy()
    if needed.intersection(NAMES[1:]):
        for name, texture in cloth_maps(decal):
            if name in needed:
                save(name, texture.convert("RGB"))
    for path in paths.values():
        if not valid(path):
            raise RuntimeError(f"Invalid flag texture: {path}")


if __name__ == "__main__":
    main()
