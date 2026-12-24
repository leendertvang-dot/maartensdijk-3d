"""De wereld buiten het gebouwde dorp: grondkleur en bomen uit de open luchtfoto van PDOK.

python bouw/omgeving.py <map met luchtfototegels>

De tegels zelf zitten niet in de repo (te groot). Ze komen uit de open luchtfoto (Beeldmateriaal Nederland, CC BY 4.0):
https://service.pdok.nl/hwh/luchtfotorgb/wms/v1_0, laag Actueel_ortho25, EPSG:28992.
  b<rij><kolom>.jpg   5 rijen x 3 kolommen, 1366 x 820 m op 1 m per beeldpunt, linksboven op RD 138826, 465130
  v<rij><kolom>.jpg   4 rijen x 2 kolommen, 10752 x 5376 m op 7 m per beeldpunt, linksboven op RD 130123, 473832
Maakt in public/data: omg_binnen.webp, omg_ver.webp (kleur) en omg_bomen.bin (x, y, hoogte, soort).
Draai daarna bouw/spoor.py, die haalt de bomen van het spoor.
"""

import gzip
import json
import os
import sys

import cv2
import numpy as np
from paden import *

BIN = (-2324.0, 1770.0, 4096, 1.0)  # west, noord, aantal beeldpunten, meter per beeldpunt
VER = (-11027.0, 10472.0, 3072, 7.0)
RAND = json.load(open(SITE + "/dorp.json"))["rand"]


def lin(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def kleur(b):
    """Foto (BGR, bytes) naar grondkleur zoals de materialen in het dorp: nevel eruit, groen warmer, aarde bruiner."""
    c = lin(b[..., ::-1].astype(np.float32) / 255).astype(np.float32)
    c = np.maximum(c - np.float32([0.006, 0.012, 0.014]), 0.001)
    r, g, bl = c[..., 0], c[..., 1], c[..., 2]
    groen = np.clip((g - np.maximum(r, bl)) / g * 3.4, 0, 1)
    bruin = np.clip((r - bl) / r * 2.2, 0, 1) * (1 - groen)
    # de foto is van juni, het dorp staat in het voorjaar: gemaaid en dor gras weer groen
    stro = np.clip(1.25 - np.abs(r / g - 0.98) * 6.5, 0, 1) * np.clip((g - bl) / g * 4.2 - 0.35, 0, 1)
    nr = r * (0.98 + 0.02 * groen) * (1 - 0.10 * bruin) * (1 - 0.36 * stro)
    ng = g * (0.99 + 0.02 * groen) * (1 - 0.20 * bruin * (1 - stro)) * (1 - 0.04 * stro)
    nb = bl * (0.90 - 0.60 * groen) * (1 - 0.22 * bruin) * (1 - 0.55 * stro * (1 - groen))
    o = np.stack([nr, ng, nb], -1)
    # lichte akkers en daken iets terug, anders branden ze uit in de avondzon
    l = o @ np.float32([0.25, 0.65, 0.10])
    o *= (1 / (1 + np.clip(l - 0.16, 0, None) * 1.9))[..., None]
    return o


def lees(m, naam, rijen, kolommen):
    return np.vstack([np.hstack([cv2.imread(f"{m}/{naam}{r}{c}.jpg") for c in range(kolommen)]) for r in range(rijen)])


def water(b):
    """Meren, plassen en brede vaarten op de verre foto: donker, glad en niet groen."""
    f = b.astype(np.float32)
    l = f @ np.float32([0.11, 0.59, 0.30])
    s = np.sqrt(np.maximum(cv2.GaussianBlur((l - cv2.GaussianBlur(l, (0, 0), 1.6)) ** 2, (0, 0), 1.6), 0))
    g = cv2.GaussianBlur(f, (0, 0), 1.2)
    m = (l < 78) & (s < 4.2) & (g[..., 0] > g[..., 1] - 11) & (g[..., 1] - g[..., 2] < 24)
    m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    m[(st[:, cv2.CC_STAT_AREA] < 500)[lab]] = 0
    # in het oosten ligt geen groot water, daar zijn het donkere bossen
    h, w = m.shape
    m[:, int(0.3 * w) :][:, : int(0.12 * w)] = 0
    m[: int(0.69 * h), int(0.42 * w) :] = 0
    m[int(0.74 * h) :, int(0.3 * w) :] = 0
    m[:, int(0.46 * w) :] = 0
    return m


def bomen(b):
    """Kronen herkennen: donkergroen en ruw. Schaduw is ook donker, maar glad en blauwig."""
    f = b.astype(np.float32)
    l = f @ np.float32([0.11, 0.59, 0.30])
    gl = cv2.GaussianBlur(l, (0, 0), 1.0)
    m = cv2.GaussianBlur(l, (0, 0), 4.0)
    ruw = np.sqrt(np.maximum(cv2.GaussianBlur((gl - cv2.GaussianBlur(gl, (0, 0), 3.0)) ** 2, (0, 0), 3.0), 0)) / (m + 6)
    f2 = cv2.GaussianBlur(f, (0, 0), 1.6)
    B_, G_, R_ = f2[..., 0], f2[..., 1], f2[..., 2]
    groen = (G_ > R_ * 1.03) & (G_ > B_ * 1.02)
    k = groen & (m < 92) & (gl < 104) & (gl > 26) & (ruw > 0.052)
    k = cv2.morphologyEx(k.astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)))
    k = cv2.morphologyEx(k, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    n, lab, st, _ = cv2.connectedComponentsWithStats(k)
    k[(st[:, cv2.CC_STAT_AREA] < 9)[lab]] = 0
    return k, st[:, cv2.CC_STAT_AREA][lab]


if __name__ == "__main__":
    m = sys.argv[1]
    binnen = lees(m, "b", 5, 3)[:4096, :4096]
    ver = lees(m, "v", 4, 2)
    if "bomen" not in sys.argv:
        wa = water(ver)
        print("water", round(float(wa.mean()), 3))
        for naam, b, q in (("omg_binnen", binnen, 76), ("omg_ver", ver, 72)):
            o = (srgb(kleur(b)) * 255 + 0.5).astype(np.uint8)[..., ::-1]
            if naam == "omg_ver":  # doorzichtigheid = water
                o = np.dstack([o, 255 - cv2.GaussianBlur(wa * 255, (0, 0), 0.7)])
            cv2.imwrite(f"{SITE}/{naam}.webp", o, [cv2.IMWRITE_WEBP_QUALITY, q])
            print(naam, o.shape, os.path.getsize(f"{SITE}/{naam}.webp") // 1000, "kB")
    k, groep = bomen(binnen)
    dt = cv2.distanceTransform(k, cv2.DIST_L2, 5)
    H = (cv2.GaussianBlur(binnen.astype(np.float32), (0, 0), 3) @ np.float32([0.11, 0.59, 0.30])) + 1e-3
    x0, y0, x1, y1 = RAND
    rng = np.random.default_rng(5)
    # dichtheid neemt af met de afstand tot het dorp; de foto zelf doet daar het werk
    U = []
    bezet = np.zeros(k.shape, np.uint8)
    J, I = np.nonzero(k)
    volg = rng.permutation(len(J))
    # eerst de grootste kronen
    volg = volg[np.argsort(-np.minimum(dt[J[volg], I[volg]], 5), kind="stable")]
    for q in volg:
        j, i = J[q], I[q]
        if bezet[j, i]:
            continue
        x, y = BIN[0] + i + 0.5, BIN[1] - j - 0.5
        d = max(x0 - x, x - x1, y0 - y, y - y1)
        if d < 3 or d > 1500:
            continue
        t = dt[j, i]
        if t < 1.7 and groep[j, i] > 70:  # rafelrand van een bosje, geen eigen boom
            continue
        bos = t > 9
        r = min(6.0, 1.6 + 0.62 * t) if not bos else rng.uniform(4.2, 6.2)
        ver_ = np.clip((d - 200) / 900, 0, 1)
        r *= 1 + ver_ * (1.0 if bos else 0.25)
        h = np.clip(4.5 + 1.75 * r, 5, 13) * rng.uniform(0.85, 1.15) if not bos else rng.uniform(12, 18)
        cv2.circle(bezet, (int(i), int(j)), max(1, int(round(r * (1.55 + 0.25 * ver_ if bos else 1.3)))), 1, -1)
        soort = 2 if bos and rng.random() < (0.55 if H[j, i] < 74 else 0.15) else 1 if bos or r > 3.4 else 0
        U.append((x, y, h, soort, r))
    U = np.array(U)[rng.permutation(len(U))]  # door elkaar: een lichte stand tekent alleen het eerste deel
    print("bomen", len(U), "bos", int((U[:, 3] == 2).sum()), "hoogte", U[:, 2].mean().round(1))
    A = np.zeros(len(U), dtype=[("x", "<i2"), ("y", "<i2"), ("h", "u1"), ("s", "u1"), ("r", "u1"), ("t", "u1")])
    A["x"], A["y"] = np.round(U[:, 0] * 8), np.round(U[:, 1] * 8)
    A["h"], A["s"], A["r"], A["t"] = U[:, 2] * 10, U[:, 3], U[:, 4] * 20, rng.integers(0, 256, len(U))
    d = gzip.compress(A.tobytes(), 9, mtime=0)
    open(SITE + "/omg_bomen.bin", "wb").write(d)
    print("omg_bomen", len(d) // 1000, "kB")
    if "kijk" in sys.argv:
        v = binnen.copy()
        for x, y, h, s, r in U:
            cv2.circle(
                v, (int(x - BIN[0]), int(BIN[1] - y)), int(r), [(0, 200, 255), (60, 60, 255), (255, 80, 200)][int(s)], 1
            )
        cv2.imwrite(WERK + "/omg.jpg", np.hstack([v[900:1700, 2900:3700], v[2700:3500, 1200:2000]]), [1, 85])
