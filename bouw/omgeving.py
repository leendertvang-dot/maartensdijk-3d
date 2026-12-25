"""De wereld buiten het gebouwde dorp: grondkleur en bomen uit de open luchtfoto van PDOK.

python bouw/omgeving.py land                        alleen het land tot twee kilometer rond het dorp: omg_binnen.webp
python bouw/omgeving.py <map met luchtfototegels>   alles

De tegels zelf zitten niet in de repo (te groot). Ze komen uit de open luchtfoto (Beeldmateriaal Nederland, CC BY 4.0):
https://service.pdok.nl/hwh/luchtfotorgb/wms/v1_0, laag Actueel_ortho25, EPSG:28992.
  b<rij><kolom>.jpg   5 rijen x 3 kolommen, 1366 x 820 m op 1 m per beeldpunt, linksboven op RD 138826, 465130
  v<rij><kolom>.jpg   4 rijen x 2 kolommen, 10752 x 5376 m op 7 m per beeldpunt, linksboven op RD 130123, 473832
Het land rond het dorp komt van de scherpere foto uit het voorjaar (laag Actueel_orthoHR): die past bij het seizoen in het
spel. Die haalt hij zelf op, ongeveer 200 MB in werk/lente. Waar bos staat blijft de zomerfoto, want in het voorjaar is dat kaal.
Maakt in public/data: omg_binnen.webp, omg_ver.webp (kleur) en omg_bomen.bin (x, y, hoogte, soort).
Draai daarna bouw/spoor.py, die haalt de bomen van het spoor.
"""

import gzip
import json
import os
import sys
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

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


DIENST = "https://service.pdok.nl/hwh/luchtfotorgb/wms/v1_0?"
GRAS = np.float32([0.078, 0.138, 0.033])  # hoe een gewoon weiland in het voorjaar in het spel hoort te zijn


def haal(laag, stuk, punten, vak=BIN, map_="lente"):
    """Het hele vak in tegels van stuk meter, elk opgehaald met zoveel punten per meter; terug op 1 m per beeldpunt."""
    w, n, maat, _ = vak
    m = f"{WERK}/{map_}"
    os.makedirs(m, exist_ok=True)

    def tegel(a):
        j, i = a
        f = f"{m}/{laag}_{i}_{j}.jpg"
        if not os.path.exists(f):
            x, y = 141150 + w + i * stuk, 463360 + n - (j + 1) * stuk
            q = dict(service="WMS", request="GetMap", version="1.3.0", layers=laag, styles="", format="image/jpeg")
            q |= dict(
                crs="EPSG:28992", bbox=f"{x},{y},{x + stuk},{y + stuk}", width=stuk * punten, height=stuk * punten
            )
            b = urllib.request.urlopen(DIENST + urllib.parse.urlencode(q), timeout=90).read()
            if b[:2] != b"\xff\xd8":
                raise RuntimeError(b[:300])
            with open(f, "wb") as uit:
                uit.write(b)
        return cv2.resize(cv2.imread(f), (stuk, stuk), interpolation=cv2.INTER_AREA)

    k = maat // stuk
    with ThreadPoolExecutor(6) as e:
        t = list(e.map(tegel, [(j, i) for j in range(k) for i in range(k)]))
    return np.vstack([np.hstack(t[j * k : j * k + k]) for j in range(k)])


def land(lente, zomer, paden=None):
    """Grondkleur rond het dorp: weilanden en erven van de voorjaarsfoto, bos van de zomerfoto."""
    c = np.maximum(lin(lente[..., ::-1].astype(np.float32) / 255).astype(np.float32), 0.001)
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    groen = cv2.GaussianBlur(np.clip((g / np.maximum(r, b) - 1.02) * 7, 0, 1), (0, 0), 0.8)
    m = groen > 0.95
    # verschil tussen weilanden, maaibanen en sporen blijven, maar minder hard dan op de foto
    gras = GRAS * (c / np.median(c[m], 0)) ** np.float32(0.95)
    # de rest krijgt de ijking van de straten in het dorp, zie wegfoto.py; dor gras en aarde iets warmer
    kaal = np.maximum(c - np.float32([0, 0, 0.03]), 0.004) * np.float32([0.42, 0.44, 0.40])
    o = kaal + (gras - kaal) * groen[..., None]
    # kale plekken in een weiland zijn dor gras, geen asfalt: lichter en strokleurig
    dor = cv2.GaussianBlur((groen > 0.5).astype(np.float32), (0, 0), 25)[..., None]
    dor = np.clip(dor * 2.2 - 0.3, 0, 1) * (1 - groen[..., None])
    licht = o @ np.float32([0.3, 0.6, 0.1])
    dor *= np.clip((0.15 - licht) * 25, 0, 1)[..., None]  # lichter dan dat is het zand, beton of steenslag
    o += (licht[..., None] * np.float32([0.92, 1.10, 0.42]) - o) * dor * 0.7
    bos = cv2.GaussianBlur(cv2.dilate(bomen(zomer)[0], np.ones((5, 5), np.uint8)).astype(np.float32), (0, 0), 1.5)
    o += (kleur(zomer) - o) * bos[..., None]
    # onverharde paden en greppels uit TOP10NL: op een meter per punt zijn die op de foto te vaag
    import buiten
    import wegsoort

    if paden is None:
        with gzip.open(buiten.NAAM, "rt") as f:
            paden = json.load(f)["pad"]
    al = cv2.dilate(wegsoort.teken(buiten.WEST, buiten.NOORD, 2), np.ones((21, 21), np.uint8))
    for soort, tint, dek in ((2, None, 0.55), (0, (0.150, 0.125, 0.086), 0.72), (1, (0.225, 0.208, 0.172), 0.85)):
        m = np.zeros((BIN[2] * 2,) * 2, np.uint8)
        for q in paden:
            if q[2] == soort:
                buiten.teken(m, q[0], q[1], 2, 1.0)
        if soort < 2:
            m[al > 0] = 0  # daar komt het pad zelf al, zie wegsoort.py
        m = cv2.resize(m.astype(np.float32), (BIN[2],) * 2, interpolation=cv2.INTER_AREA)[..., None] * dek
        # wat op de foto licht of donker is, blijft dat ook op het pad
        licht = 0.6 + 0.4 * np.clip(o.mean(2, keepdims=True) / 0.09, 0.3, 1.8)
        o += ((o * 0.35 if tint is None else np.float32(tint) * licht) - o) * m
    return o


def bewaar(naam, c, q):
    o = (srgb(c) * 255 + 0.5).astype(np.uint8)[..., ::-1]
    cv2.imwrite(f"{SITE}/{naam}.webp", o, [cv2.IMWRITE_WEBP_QUALITY, q])
    print(naam, o.shape, os.path.getsize(f"{SITE}/{naam}.webp") // 1000, "kB")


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
    if "bomen" not in sys.argv:
        bewaar("omg_binnen", land(haal("Actueel_orthoHR", 512, 4), haal("Actueel_ortho25", 1024, 1)), 78)
    if "land" in sys.argv:
        sys.exit()
    m = sys.argv[1]
    binnen = lees(m, "b", 5, 3)[:4096, :4096]
    ver = lees(m, "v", 4, 2)
    if "bomen" not in sys.argv:
        wa = water(ver)
        print("water", round(float(wa.mean()), 3))
        o = (srgb(kleur(ver)) * 255 + 0.5).astype(np.uint8)[..., ::-1]
        o = np.dstack([o, 255 - cv2.GaussianBlur(wa * 255, (0, 0), 0.7)])  # doorzichtigheid = water
        cv2.imwrite(f"{SITE}/omg_ver.webp", o, [cv2.IMWRITE_WEBP_QUALITY, 72])
        print("omg_ver", o.shape, os.path.getsize(f"{SITE}/omg_ver.webp") // 1000, "kB")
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
