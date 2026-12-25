"""De A27 van Utrecht tot voorbij Hilversum, met de afslagen Bilthoven (32) en Hilversum (33), als stroken met hoogte.

python bouw/a27.py haal      open data ophalen naar bronnen/a27.json.gz en a27_hoogte.png (NWB, TOP10NL en AHN)
python bouw/a27.py           maakt public/data/a27.json en a27_bomen.bin, en haalt bomen, lantaarns, borden en hekken
                               op de weg uit omg_bomen.bin, buiten_ding.json en buiten.bin

Draai dit na wegen.py en buiten.py.

Een strook is een lijn door het midden van een weg: [x, y, hoogte, halve breedte, ...] om de acht meter, in meters.
soort: 0 rijbaan, 1 op- of afrit, 2 gewone weg, 3 rotonde, 4 weg over de snelweg waar je niet op komt, 5 natuurbrug,
6 weg onder de snelweg door, 7 kruisingsvlak
brug: [begin, eind] in meters langs de lijn, waar geen dijk onder ligt.
Bij het dorp blijft de snelweg precies die van wegen.py, want daar hoort de dijk van bodem.py bij.
"""

import gzip
import json
import sys
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import cv2
import numpy as np
import shapely
from omgeving import BIN
from paden import *
from shapely.geometry import LineString, Point, box, shape
from shapely.ops import linemerge

OX, OY = 141150, 463360
ZUID, NOORD = -3300, 6100
KX, KY, KB, KH = -3072, 6144, 5120, 9728  # hoekpunt en maat van de hoogtekaart, een meter per punt
NAAM, HOOG = BRON + "/a27.json.gz", BRON + "/a27_hoogte.png"
AHN = "https://service.pdok.nl/rws/ahn/wcs/v1_0?service=WCS&version=2.0.1&request=GetCoverage&format=image/tiff"
STAP = 8.0
HALF = 7.25  # halve breedte van een rijbaan: drie stroken en een vluchtstrook
NAAST = 6.2  # zover van het midden van de rijbaan ligt het midden van een in- of uitvoegstrook
# op- en afritten in de rijrichting: baan (0 zuid, 1 noord), oprit?, en de knopen in het wegenbestand
RITTEN = [
    ("32", 0, 0, [(-1618, -1224), (-1667, -1325), (-1833, -1748), (-1839, -1768), (-1840, -1775)]),
    ("32", 0, 1, [(-1847, -1794), (-1932, -2049), (-1960, -2149)]),
    ("32", 1, 0, [(-2000, -2322), (-1954, -2241), (-1784, -1870), (-1767, -1822)]),
    ("32", 1, 1, [(-1757, -1798), (-1746, -1769), (-1646, -1420), (-1616, -1301)]),
    ("33", 0, 0, [(1179, 5465), (1069, 5396), (756, 5250)]),
    ("33", 0, 1, [(775, 5216), (676, 4990), (599, 4863)]),
    ("33", 1, 0, [(612, 4832), (662, 4883), (891, 5118)]),
    ("33", 1, 1, [(891, 5118), (1082, 5337), (1169, 5418)]),
]
RING = (-2001.5, -1728.0, 13.0, 4.6)  # rotonde bij afslag 32: midden, straal, halve breedte
# gewone wegen die op een dijk naar het viaduct gaan; de breedte komt uit TOP10NL
WEGEN = [
    [(-1988, -1731), (-1915, -1756), (-1842, -1786), (-1740, -1822), (-1620, -1866), (-1480, -1932), (-1400, -1965)],
    [(-1998, -1713), (-1990, -1660), (-1955, -1560), (-1918, -1470), (-1880, -1370), (-1845, -1280)],
    [(-2012, -1740), (-2035, -1775), (-2070, -1850), (-2105, -1935), (-2140, -2020)],
    [(640, 5470), (642, 5400), (655, 5340), (690, 5290), (740, 5245), (790, 5205), (830, 5168), (870, 5135), (912, 5099)],
]  # fmt: skip


def haal():
    from uitbreiden import RD, TOP, lees, wfs

    dienst, F = "https://service.pdok.nl/rws/nwbwegen/wfs/v1_0", {}
    for y in range(OY - 3600, OY + 6400, 1000):
        for x in range(OX - 2900, OX + 2100, 1000):
            for f in wfs(dienst, "nwbwegen:wegvakken", (x, y, x + 1000, y + 1000)):
                p = f["properties"]
                if p["wegbehsrt"] == "R" and p["wegnummer"] == "027":
                    F[f["id"]] = [p["bstCode"], shapely.geometry.mapping(shape(f["geometry"]))]
    A = shapely.union_all([shape(g) for s, g in F.values() if s in ("HR", "AFR", "OPR")])

    def vakken(maat, ruim):
        B = A.buffer(ruim)
        return [
            (x, y)
            for x in range(OX + KX, OX + KX + KB, maat)
            for y in range(OY + KY - KH, OY + KY, maat)
            if B.intersects(box(x, y, x + maat, y + maat))
        ]

    def top(a):
        laag, x, y = a
        q = {"f": "json", "limit": 1000, "crs": RD, "bbox-crs": RD, "bbox": f"{x},{y},{x + 512},{y + 512}"}
        return [(laag, f) for f in lees(TOP + laag + "/items?" + urllib.parse.urlencode(q))]

    def ahn(a):
        x, y = a
        u = f"{AHN}&scalesize=x(512),y(512)&CoverageId=dtm_05m&subset=x({x},{x + 512})&subset=y({y},{y + 512})"
        b = urllib.request.urlopen(u, timeout=60).read()
        return a, cv2.imdecode(np.frombuffer(b, np.uint8), -1)[:512, :512]

    H = np.full((KH, KB), np.nan, np.float32)
    weg, bos = {}, {}
    B = A.buffer(170)
    with ThreadPoolExecutor(6) as T:
        for (x, y), q in T.map(ahn, vakken(512, 260)):
            i, j = x - OX - KX, OY + KY - y - 512
            H[j : j + 512, i : i + 512] = np.where(np.abs(q) > 1e3, np.nan, q)
        for r in T.map(top, [(l, x, y) for l in ("wegdeel_vlak", "terrein_vlak") for x, y in vakken(512, 170)]):
            for laag, f in r:
                p, g = f["properties"], shape(f["geometry"])
                if laag == "terrein_vlak":
                    if p["typelandgebruik"].startswith("bos"):
                        g = g.intersection(B)
                        if not g.is_empty:
                            bos[f["id"]] = [p["typelandgebruik"], shapely.geometry.mapping(g)]
                elif p["verhardingstype"] == "verhard":
                    weg[f["id"]] = [p["hoogteniveau"] or 0, p["typeweg"], p["naam"], shapely.geometry.mapping(g)]
    # twee meter per punt, in centimeters boven -20 meter; 0 is onbekend
    H = np.stack([H[a::2, b::2] for a in (0, 1) for b in (0, 1)])
    with np.errstate(all="ignore"):
        H = np.nanmean(H, 0)
    cv2.imwrite(HOOG, np.where(np.isfinite(H), (H + 20) * 100, 0).round().astype(np.uint16))
    t = json.dumps(dict(nwb=list(F.values()), weg=list(weg.values()), bos=list(bos.values())), separators=(",", ":"))
    open(NAAM, "wb").write(gzip.compress(t.encode(), 9, mtime=0))
    print("wegvakken", len(F), "wegdelen", len(weg), "bossen", len(bos))


def dorps(g):
    return shapely.transform(shape(g), lambda c: c[:, :2] - (OX, OY))


def punten(L, stap=STAP):
    n = max(2, round(L.length / stap) + 1)
    return np.array([L.interpolate(a).coords[0] for a in np.linspace(0, L.length, n)])


def glad(v, keer):
    v = np.array(v, float)
    for _ in range(keer):
        v[1:-1] = (v[:-2] + 2 * v[1:-1] + v[2:]) / 4
    return v


def rechts(P):
    """eenheidsvector naar rechts, gezien in de richting van de lijn"""
    t = np.gradient(P[:, :2], axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9
    return np.stack([t[:, 1], -t[:, 0]], 1)


class Hoogte:
    """hoogte boven het land eromheen: het spel zelf is vlak"""

    def __init__(self, as_):
        H = cv2.imread(HOOG, -1).astype(np.float32)
        self.H = np.where(H > 0, H / 100 - 20, np.nan)
        self.y = np.arange(ZUID - 200, NOORD + 201, 50.0)
        # gewoon maaiveld: de lage helft van alles tussen 60 en 240 meter van de snelweg
        m = np.array([np.interp(self.y, as_[:, 1], as_[:, 0]), self.y]).T
        r = np.concatenate([np.arange(-240, -59, 6), np.arange(60, 241, 6)])
        b = [np.nanpercentile([self.lees(x + d, y + e) for d in r for e in (-15, 0, 15)] + [99], 35) for x, y in m]
        self.b = glad(np.where(np.array(b) > 50, np.nanmedian(b), b), 40)

    def lees(self, x, y):
        i, j = int((x - KX) / 2), int((KY - y) / 2)
        if not (1 <= i < KB // 2 - 1 and 1 <= j < KH // 2 - 1):
            return np.nan
        q = self.H[j - 1 : j + 2, i - 1 : i + 2]
        return np.nanmean(q) if np.isfinite(q).any() else np.nan

    def __call__(self, P, keer=6):
        z = np.array([self.lees(x, y) for x, y in P[:, :2]]) - np.interp(P[:, 1], self.y, self.b)
        ok = np.isfinite(z)
        z = np.interp(np.arange(len(z)), np.nonzero(ok)[0], z[ok])
        return glad(np.maximum(z, 0.1), keer)


def naast(P, bron):
    """per punt van P: afstand langs bron, meters rechts ervan"""
    L, R = LineString(bron[:, :2]), rechts(bron)
    uit = []
    for p in P[:, :2]:
        s = L.project(Point(p))
        i = min(len(bron) - 1, round(s / L.length * (len(bron) - 1)))
        uit.append((s, float((p - np.array(L.interpolate(s).coords[0])) @ R[i])))
    return np.array(uit)


def op(bron, s):
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(bron[:, :2], axis=0), axis=1))]
    return np.stack([np.interp(s, d, bron[:, i]) for i in range(bron.shape[1])], 1)


def banen(D):
    """beide rijbanen in de rijrichting; bij het dorp de lijn en hoogte van wegen.py"""
    dorp = [np.reshape(b, (-1, 4)) for b in json.load(open(SITE + "/wegen.json"))["snelweg"]]
    lijnen = linemerge([l for s, g in D["nwb"] if s == "HR" for l in shapely.get_parts(dorps(g))])
    lijnen = sorted(getattr(lijnen, "geoms", [lijnen]), key=lambda l: -l.length)
    uit = []
    for q in dorp:
        noord = q[-1, 1] > q[0, 1]
        # de lijn van het wegenbestand die bij deze baan hoort, in de goede richting
        l = min(lijnen[:4], key=lambda l: l.distance(Point(q[8, :2])) + l.distance(Point(q[-8, :2])))
        P = punten(l)
        P = P if (P[-1, 1] > P[0, 1]) == noord else P[::-1]
        P = P[(P[:, 1] > ZUID) & (P[:, 1] < NOORD)]
        P = glad(P, 4)
        o = np.argsort(q[:, 1])
        w = np.clip(np.minimum(P[:, 1] + 900, 800 - P[:, 1]) / 150, 0, 1)
        P[:, 0] += (np.interp(P[:, 1], q[o, 1], q[o, 0]) - P[:, 0]) * w
        uit.append((P, w, np.interp(P[:, 1], q[o, 1], q[o, 2]), np.interp(P[:, 1], q[o, 1], q[o, 3])))
    m = np.concatenate([uit[0][0], uit[1][0]])
    hoog = Hoogte(m[np.argsort(m[:, 1])])
    R = []
    for P, w, z, b in uit:
        # in wegen.py is de breedte langs een oost-westlijn gemeten, hier dwars op de weg
        b = b * np.abs(rechts(P)[:, 0])
        R.append(np.column_stack([P, hoog(P, 10) * (1 - w) + z * w, HALF * (1 - w) + b * w]))
    return R, hoog


def rit(nr, D, baan, hoog, oprit, K, dek):
    """een op- of afrit: van of naar de strook naast de rijbaan, en aan de andere kant op het viaduct"""
    stuk = []
    for a, b in zip(K[:-1], K[1:]):
        for s, g in D["nwb"]:
            l = dorps(g)
            for l in getattr(l, "geoms", [l]):
                c = np.array(l.coords)
                if (
                    min(np.hypot(*(c[0] - a)) + np.hypot(*(c[-1] - b)), np.hypot(*(c[-1] - a)) + np.hypot(*(c[0] - b)))
                    < 6
                ):
                    stuk.append(c if np.hypot(*(c[0] - a)) < 4 else c[::-1])
                    break
            else:
                continue
            break
        else:
            stuk.append(np.array([a, b], float))
    P = punten(LineString(shapely.remove_repeated_points(LineString(np.concatenate(stuk)), 0.5)))
    if oprit:
        P = P[::-1]
    # nu loopt hij altijd van de snelweg af; daar begint hij 200 meter eerder als strook langs de rijbaan
    s, o = naast(P, baan).T
    kant = 1 if oprit else -1  # tegen de rijrichting in bij een oprit
    n = int(np.argmax(o > 26)) or len(o)
    o[:n] = np.maximum(o[:n], NAAST)
    langs = s[0] + kant * np.arange(200, 0, -STAP)
    s, o = np.r_[langs, s[:n]], np.r_[np.full(len(langs), NAAST), o[:n]]
    o[:6] = np.linspace(3.4, NAAST, 6)
    B = op(baan, s)
    Q = B[:, :2] + rechts(baan)[np.clip(np.round(s / (LineString(baan[:, :2]).length / (len(baan) - 1))).astype(int), 0, len(baan) - 1)] * glad(o, 3)[:, None]  # fmt: skip
    Q = glad(np.concatenate([Q, P[n:]]), 3)
    Q = punten(LineString(Q))
    s, o = naast(Q, baan).T
    z = hoog(Q, 6)
    w = np.clip((o - 11) / 14, 0, 1)
    z = op(baan, s)[:, 2] * (1 - w) + z * w
    # het laatste stuk naar de hoogte van de weg waar hij op uitkomt
    e = np.array([dek_op(dek, q) for q in Q[-1:, :2]])[0]
    d = np.cumsum(np.r_[0, np.linalg.norm(np.diff(Q[::-1], axis=0), axis=1)])[::-1]
    w = np.clip(1 - d / 60, 0, 1) ** 0.7
    z = glad(z * (1 - w) + e * w, 3)
    b = np.full(len(Q), 2.9)
    b[-4:] = (3.4, 4.2, 5.0, 5.6)  # onderaan ruimte om af te slaan
    R = np.column_stack([Q, z, b])
    return R[::-1] if oprit else R


def dek_op(dek, p):
    best = min(dek, key=lambda P: np.hypot(*(P[:, :2] - p).T).min())
    return best[np.hypot(*(best[:, :2] - p).T).argmin(), 2]


def weg(V, L, hoog, laag=5.0, meest=15.0):
    """een weg met de breedte die hij in TOP10NL heeft"""
    P = punten(LineString(glad(punten(LineString(L), 4), 30)))
    R = rechts(P)
    M = []
    for p, r in zip(P, R):
        g = LineString([p - r * 26, p + r * 26]).intersection(V)
        a = [
            (np.array(l.coords) - p) @ r
            for l in getattr(g, "geoms", [g])
            if l.geom_type == "LineString" and l.length > 1
        ]
        a = np.concatenate([q for q in a if np.abs(q).min() < 14] or [[np.nan]])
        M.append(((a.min() + a.max()) / 2, (a.max() - a.min()) / 2))
    M = np.array(M)
    ok = np.isfinite(M[:, 0])
    M = np.stack([glad(np.interp(np.arange(len(M)), np.nonzero(ok)[0], M[ok, i]), 12) for i in (0, 1)], 1)
    P = P + R * np.clip(M[:, :1], -9, 9)
    return np.column_stack([P, hoog(P, 8), np.clip(M[:, 1], laag, meest)])


def bruggen(P, V, ruim=3.0):
    """waar ligt er iets onder deze weg"""
    L = LineString(P[:, :2])
    g = L.intersection(V.buffer(ruim))
    G = sorted(
        sorted(round(L.project(Point(l.coords[i]))) for i in (0, -1))
        for l in getattr(g, "geoms", [g])
        if l.geom_type == "LineString" and l.length > 4
    )
    uit = []
    for a, b in G:  # met alleen een smalle berm ertussen is het een brug
        if uit and a - uit[-1][1] < 14:
            uit[-1][1] = max(b, uit[-1][1])
        else:
            uit.append([a, b])
    return uit


def ruimte(P, onder, meer=5.9, helling=0.05):
    """boven een weg moet een vrachtwagen eronder passen; daarnaast loopt het in een boog weer af"""
    L = LineString(P[:, :2])
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[:, :2], axis=0), axis=1))]
    nodig = np.zeros(len(P))
    for b in onder:
        l = LineString(b[:, :2])
        if not L.intersects(l):
            continue
        p = np.array(L.intersection(l).centroid.coords[0])
        s, z = L.project(Point(p)), b[np.hypot(*(b[:, :2] - p).T).argmin(), 2] + meer
        nodig = np.maximum(nodig, z - np.maximum(0, np.abs(d - s) - 14) * helling)
    P[:, 2] = np.maximum(P[:, 2], glad(nodig, 6))


def bomen(D, vrij):
    """bos langs het stuk waar de luchtfoto grof is: ongeveer een boom per 60 vierkante meter, dichtst bij de weg"""
    rng = np.random.default_rng(27)
    uit = []
    for soort, g in D["bos"]:
        g = dorps(g).difference(vrij)
        x0, y0, x1, y1 = g.bounds if not g.is_empty else (0, 0, 0, 0)
        if y1 < 1780:
            continue
        X, Y = np.meshgrid(np.arange(x0, x1, 7.6), np.arange(y0, y1, 7.6))
        q = np.stack([X.ravel(), Y.ravel()], 1) + rng.uniform(-3, 3, (X.size, 2))
        q = q[(q[:, 1] > 1780) & (q[:, 1] < NOORD)]
        if len(q):
            q = q[shapely.contains_xy(g, q)]
        for x, y in q:
            naald = "naald" in soort or ("gemengd" in soort and rng.random() < 0.45)
            h = rng.uniform(11, 21)
            uit.append((round(x * 4), round(y * 4), round(h * 10), 2 if naald else 1, round(h * rng.uniform(3.2, 4.6)), rng.integers(256)))  # fmt: skip
    return np.array(uit, dtype=object)


def op_de_weg(S, x, y):
    """ligt dit punt op het asfalt van een strook, of in de dijk eronder?"""
    for s in S:
        P = s["P"]
        a, u = P[:-1, :2], np.diff(P[:, :2], axis=0)
        t = np.clip(((x - a[:, 0]) * u[:, 0] + (y - a[:, 1]) * u[:, 1]) / (u**2).sum(1), 0, 1)
        d = np.hypot(*(a + u * t[:, None] - (x, y)).T)
        i = int(d.argmin())
        _, _, h, b = P[i] + (P[i + 1] - P[i]) * t[i]
        meter = np.hypot(*u[:i].T).sum() + np.hypot(*u[i]) * t[i]
        if h > 2.5 and any(v - 1 < meter < w + 1 for v, w in s.get("brug", [])):
            continue  # eronder is ruimte
        if d[i] < b - 0.2 or (h > 0.5 and d[i] < b + 1.5 + 1.6 * h):
            return True
    return False


def ruim_op(S):
    """lantaarns, borden, paaltjes, heggen en hekken weg die op de nieuwe weg of in de dijk staan"""
    buurt = shapely.union_all([s["l"].buffer(float(s["P"][:, 3].max()) + 16) for s in S])

    def raak(a, b=None):
        N = 1 if b is None else 2 + int(np.hypot(*(b - a)) // 1.5)
        return any(
            shapely.contains_xy(buurt, *q) and op_de_weg(S, *q)
            for q in (a if b is None else a + (b - a) * t for t in np.linspace(0, 1, N))
        )

    d = json.load(open(SITE + "/buiten_ding.json"))
    for n, k in (("lamp", 4), ("bord", 4), ("paaltje", 4), ("naambord", 4), ("kombord", 4), ("heg", 6)):
        L = np.reshape(d[n], (-1, k))
        weg = np.array([raak(*np.reshape(q[: 4 if n == "heg" else 2] / 10, (-1, 2))) for q in L], bool)
        d[n] = L[~weg].ravel().tolist()
        print(n, "weg", int(weg.sum()), end=" ")
    json.dump(d, open(SITE + "/buiten_ding.json", "w"), separators=(",", ":"), ensure_ascii=False)
    # een hek is een vlak van vier punten: zonder oppervlak wordt het niet getekend, en het bestand blijft verder gelijk
    B = bytearray(gzip.decompress(open(SITE + "/buiten.bin", "rb").read()))
    n = int(np.frombuffer(B, "<u4", 1)[0])
    kop = np.frombuffer(B, "<u4", n * 4, 4).reshape(-1, 4)
    V = np.frombuffer(B, "<i2", int(kop[:, 2].sum()) * 12, 4 + n * 16).reshape(-1, 12)
    hek = V[V[:, 3] >= 6].reshape(-1, 4, 12)
    plek = hek[:, :2, [0, 2]] / (15.9, -15.9) + (BIN[0] + BIN[2] // 2, BIN[1] - BIN[2] // 2)
    weg = np.array([raak(*q) for q in plek], bool)
    hek[weg] = hek[weg][:, :1]
    V[V[:, 3] >= 6] = hek.reshape(-1, 12)
    print("hekken weg", int(weg.sum()) // 2, "van", len(hek) // 2)
    open(SITE + "/buiten.bin", "wb").write(gzip.compress(bytes(B), 9, mtime=0))


def maak():
    D = json.load(gzip.open(NAAM, "rt"))
    B, hoog = banen(D)
    vlak = [(n, t, naam, shapely.make_valid(dorps(g))) for n, t, naam, g in D["weg"]]
    snel = shapely.union_all([LineString(b[:, :2]).buffer(HALF + 1) for b in B])
    gewoon = shapely.union_all([g for n, t, _, g in vlak if n == 0 and "autosnelweg" not in str(t)])
    S = [dict(s=0, n="A27", P=b) for b in B]
    W = [weg(gewoon.buffer(0.3), l, hoog) for l in WEGEN]
    x, y, r, h = RING
    a = np.linspace(0, 2 * np.pi, 25)
    ring = np.column_stack([x + r * np.sin(a), y + r * np.cos(a)])
    z = float(np.median(hoog(ring)))
    ring = np.column_stack([ring, np.full(25, z), np.full(25, h)])
    for w in W[:3]:  # aan de kant van de rotonde even hoog
        d = np.hypot(*(w[:, :2] - w[0, :2]).T)
        w[:, 2] += (z - w[0, 2]) * np.clip(1 - d / 50, 0, 1)
        d = np.hypot(*(w[:, :2] - w[-1, :2]).T)  # en aan het andere eind gelijk met het land
        w[:, 2] = np.where(d < 170, np.minimum(w[:, 2], 0.03 + w[:, 2] * d / 170), w[:, 2])
    spoor = json.load(open(SITE + "/spoor.json"))["sporen"]
    spoor = [np.cumsum(np.reshape(l, (-1, 2)), 0) / 100 for l in spoor]
    rails = [np.column_stack([l, np.full(len(l), 0.33)]) for l in spoor]
    spoor = shapely.union_all([LineString(l).buffer(4) for l in spoor])
    unie = shapely.union_all([snel, spoor])
    for i, w in enumerate(W):
        ruimte(w, B)
        ruimte(w, rails, 7.4)  # de bovenleiding moet eronderdoor
        S.append(dict(s=2, n="N234" if i == 0 else "N417" if i < 3 else "Oostereind", P=w, brug=bruggen(w, unie)))
    S.append(dict(s=3, n="Rotonde", P=ring))
    for nr, baan, oprit, K in RITTEN:
        dek = W[:1] if nr == "32" else W[3:]
        S.append(dict(s=1, n=nr, baan=baan, op=oprit, P=rit(nr, D, B[baan], hoog, oprit, K, dek)))
        # de kruising zelf is breder, zodat je de bocht kunt nemen
        w, p = dek[0], S[-1]["P"][0 if oprit else -1, :2]
        d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(w[:, :2], axis=0), axis=1))]
        m = float(np.clip(LineString(w[:, :2]).project(Point(p)), 17, d[-1] - 17))
        Q = op(w, np.linspace(m - 16, m + 16, 9))
        # naar de kant van de afrit, dan blijft de overkant zoals hij is
        r = rechts(Q)
        k = np.sign((p - Q[4, :2]) @ r[4]) or 1
        Q[:, :2] += r * k * 5
        Q[:, 3] += np.interp(np.abs(np.linspace(-16, 16, 9)), [6, 16], [6, 0])
        Q[:, 2] -= 0.01
        S.append(dict(s=7, n="Kruising", P=Q, brug=[]))
    # wegen over en onder de snelweg waar geen afslag bij hoort
    as_ = LineString(B[1][:, :2])
    for n, t, naam, g in vlak:
        c = g.centroid
        if abs(c.y - 22) < 60 or not g.intersects(snel) or "autosnelweg" in str(t) or c.y < -1000:
            continue
        if n < 0 and str(naam) in ("Vuursche Dreef", "Lage Vuurscheweg", "N415") or n == 0 and 3060 < c.y < 3100:  # fmt: skip
            q = shapely.minimum_rotated_rectangle(g).exterior.coords
            u, v = np.array(q[1]) - q[0], np.array(q[2]) - q[1]
            u, k = (u, np.hypot(*v)) if np.hypot(*u) > np.hypot(*v) else (v, np.hypot(*u))
            u /= np.hypot(*u)
            m = np.array([c.x, c.y])
            P = np.array([m + u * s for s in np.arange(-(216 if n == 0 else 128), 217 if n == 0 else 129, STAP)])
            P = np.column_stack([P, hoog(P, 8), np.full(len(P), max(2.6, k / 2 + 0.3))])
            if n == 0:
                ruimte(P, B)
                ruimte(P, rails, 7.4)
            else:
                P[:, 2] = 0.06
            S.append(dict(s=4 if n == 0 else 6, n=naam or "", P=P, brug=bruggen(P, unie) if n == 0 else []))
    for s in S:
        s["l"] = LineString(s["P"][:, :2])
    # de natuurbrug bij Hollandsche Rading
    eco = shapely.union_all(
        [g for n, t, _, g in vlak if n < 0 and "autosnelweg" in str(t) and 3150 < g.centroid.y < 3260]
    )
    if not eco.is_empty:
        m, t = np.array(eco.centroid.coords[0]), None
        i = int(np.hypot(*(B[1][:, :2] - m).T).argmin())
        r = rechts(B[1])[i]
        P = np.array([m + r * s for s in np.arange(-200, 105, STAP)])
        lang = (eco.bounds[3] - eco.bounds[1]) / 2 - 3
        P = np.column_stack([P, hoog(P, 8), np.full(len(P), lang)])
        ruimte(P, B)
        ruimte(P, rails, 7.4)
        S.append(dict(s=5, n="Natuurbrug", P=P, brug=bruggen(P, unie)))
        S[-1]["l"] = LineString(P[:, :2])
    dorpsweg = box(-1300, -8, -1000, 52)  # het viaduct bij het dorp
    onder = shapely.union_all([dorpsweg] + [s["l"].buffer(s["P"][0, 3] + 2) for s in S if s["s"] == 6])
    for s in S[:2]:
        s["brug"] = bruggen(s["P"], onder)
    vrij = shapely.union_all([s["l"].buffer(float(s["P"][:, 3].max()) + 5 + 1.6 * float(s["P"][:, 2].max() if s["s"] > 1 else 1.5)) for s in S])  # fmt: skip
    T = bomen(D, vrij)
    # wat volgens de luchtfoto op de weg of de dijk staat, is een vergissing
    dt = [("x", "<i2"), ("y", "<i2"), ("h", "u1"), ("s", "u1"), ("r", "u1"), ("t", "u1")]
    A = np.frombuffer(gzip.decompress(open(SITE + "/omg_bomen.bin", "rb").read()), dtype=dt)
    weg_ = shapely.union_all([s["l"].buffer(float(s["P"][:, 3].max()) + 3 + 1.2 * float(s["P"][:, 2].max() if s["s"] > 1 else 1)) for s in S])  # fmt: skip
    raakt = shapely.contains_xy(weg_, A["x"] / 8, A["y"] / 8)
    open(SITE + "/omg_bomen.bin", "wb").write(gzip.compress(A[~raakt].tobytes(), 9, mtime=0))
    ruim_op(S)
    b = np.zeros(len(T), dtype=dt)
    for i, n in enumerate("xyhsrt"):
        b[n] = T[:, i].astype(int)
    open(SITE + "/a27_bomen.bin", "wb").write(gzip.compress(b.tobytes(), 9, mtime=0))
    uit = [
        dict(s=s["s"], n=s["n"], b=s.get("brug", []), P=np.round(s["P"], 2).ravel().tolist())
        | ({"baan": s["baan"], "op": s["op"]} if "op" in s else {})
        for s in S
    ]
    json.dump(dict(stroken=uit), open(SITE + "/a27.json", "w"), separators=(",", ":"))
    for s in S:
        P = s["P"]
        if s["s"] == 6:
            print("onder door", [round(float(b[np.hypot(*(b[:, :2] - P[16, :2]).T).argmin(), 2]), 1) for b in B])
        steil = np.abs(np.diff(P[:, 2])).max() / STAP * 100
        print(
            s["s"], s["n"], f"{s['l'].length:.0f} m, hoog {P[:, 2].min():.1f}-{P[:, 2].max():.1f}, begin {P[0].round(1)} eind {P[-1].round(1)}",
            f"steilst {steil:.0f}%", "brug", s.get("brug", []), f"half breed {P[:, 3].min():.1f}-{P[:, 3].max():.1f}",
        )  # fmt: skip
    print(
        "bomen",
        len(b),
        "van de weg af",
        int(raakt.sum()),
        *(f"{n} {os.path.getsize(SITE + '/' + n) // 1000} kB" for n in ("a27.json", "a27_bomen.bin")),
    )


if __name__ == "__main__":
    haal() if "haal" in sys.argv else maak()
