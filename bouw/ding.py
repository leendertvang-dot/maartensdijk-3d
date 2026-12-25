"""Losse dingen: bomen, struiken, lantaarns, borden, banken, auto's, koeien. Schrijft lijsten van 8 byte per stuk."""

import bloesem
import winkel
from tuin import *

NWL = [l for _, l in NW]
OBJ = {}


def zet(n, x, y, rot=0.0, sch=1.0, soort=0, tint=128):
    OBJ.setdefault(n, []).append((x, y, rot % (2 * math.pi), sch, soort, tint))


def reeks(*plek):
    """
    Een eigen toevalsreeks per plek. Verandert er ergens een huis of een pad, dan blijven alle andere bomen, struiken en auto's
    zoals ze waren. Met een reeks voor alles samen schoof het hele dorp op, en daarmee ook het aantal driehoeken.
    """
    return np.random.default_rng([ZAAD, *(int(round(v * 10)) % 2**32 for v in plek)])


def straat(x, y):
    q = Point(x, y)
    c = NWT.query(q.buffer(45))
    if not len(c):
        return None
    j = min(c, key=lambda k: NWL[k].distance(q))
    l = NWL[j]
    s = l.project(q)
    a = np.array(l.interpolate(s).coords[0])
    b = np.array(l.interpolate(min(s + 1, l.length)).coords[0])
    a0 = np.array(l.interpolate(max(s - 1, 0)).coords[0])
    d_ = b - a0
    d_ /= max(np.hypot(*d_), 1e-6)
    return NW[j][0][0], a, d_, float(np.hypot(*(a - [x, y])))


ZAAD = 21
r = np.random.default_rng(ZAAD)
BAG = [p.fp for p in PN]
BT = STRtree(BAG)
vrij = lambda x, y, d_: len(BT.query(Point(x, y).buffer(d_), predicate="intersects")) == 0
# ---- bomen van de gemeente ----
TP = np.array([x[2] for x in bgt["vegetatieobject_punt"]], float).reshape(-1, 2) / 100
nb = cKDTree(TP).query(TP, k=2)[0][:, 1]
ECHT = json.load(open(BRON + "/bomen.json"))  # gemeten hoogtes en plekken, zie hoogte.py
GR = [(g, g.area) for s, g, l, t, z in T if s in ("groen", "bos")]
GRT = STRtree([g for g, a in GR])
tel = collections.Counter()
for nummer, ((x, y), dn, gemeten) in enumerate(zip(TP, nb, ECHT["straat"])):
    s = straat(x, y)
    naam, dd = (s[0], s[3]) if s else ("", 99)
    v = None
    h = 9.0
    k = GRT.query(Point(x, y), predicate="intersects")
    ga = max([GR[j][1] for j in k], default=0)
    d0 = min([BAG[j].distance(Point(x, y)) for j in BT.query(Point(x, y).buffer(9))], default=9.0)
    z = (zlib := __import__("zlib")).crc32(naam.encode()) % 100 / 100
    if naam == "Dorpsweg" and dd < 13:
        v = int(r.choice([0, 1, 11] if dn >= 6.4 else [12, 13, 14]))
        h = r.normal(19.6, 1.1)
    elif naam in ("Nachtegaallaan", "Dierenriem", "Molenweg", "Dr. J.J.F. Steijlingweg", "Prinses Christinalaan"):
        v = int(r.choice([10, 2, 2]))
        h = r.normal(12.0, 1.4)
    elif ga > 900:
        v = int(r.choice([10, 2, 3, 4], p=[0.38, 0.30, 0.18, 0.14]))
        h = r.normal(11, 2.0)
    elif samp(LAB, x, y) == 2 or ga < 40:
        v = int([3, 5, 5, 2][int(z * 4)])
        h = r.normal(6.6 if v != 2 else 8, 0.7)
    else:
        v = int([3, 2, 4, 5, 9, 3][int(z * 6)])
        if v == 4 and r.random() < 0.45:  # berken staan er, maar niet in hele rijen
            v = 3
        h = r.normal({3: 8.5, 2: 9.5, 4: 10.0, 5: 6.4, 9: 5.2}[v], 0.9)
    if gemeten < 2.2:  # nog niet geplant toen er gemeten werd
        h = r.uniform(3.2, 4.4)
    else:
        h = gemeten
        if v in (5, 6, 9, 3, 4) and h > 13.5:
            v = int(r.choice([10, 2]))
        elif v in (5, 6, 9) and h > 8.5:
            v = 3
        elif v in (2, 10) and h < 6:
            v = 3
    if y > 140 and dd > 40 and r.random() < 0.3:
        v, h = 8, min(h, r.normal(4.6, 0.5))
    tint = 255 if v in (2, 10) and r.random() < 0.045 else int(r.integers(70, 190))
    if nummer in bloesem.STRAAT:
        v, tint = bloesem.STRAAT[nummer]
    zet(
        "boom",
        x,
        y,
        r.uniform(0, 6.28),
        max(3.2, h),
        v,
        tint,
    )
    tel[v] += 1
print("bomen gemeente", dict(tel))


def strooi(g, d_, f):
    global r
    for q in parts(g, 3):
        a, b, c, d2 = q.bounds
        if c < X0 - 150 or a > X1 + 150 or d2 < Y0 - 150 or b > Y1 + 150:
            continue
        r = reeks(a, b)
        X_ = np.arange(a, c + d_, d_)
        Y_ = np.arange(b, d2 + d_, d_)
        xx, yy = np.meshgrid(X_, Y_)
        xx = xx + r.uniform(-0.42, 0.42, xx.shape) * d_
        yy = yy + r.uniform(-0.42, 0.42, yy.shape) * d_
        m = shapely.contains_xy(q, xx, yy)
        for x, y in zip(xx[m], yy[m]):
            f(x, y, q)


def bosboom(x, y, q):
    if vrij(x, y, 3):
        zet(
            "boom",
            x,
            y,
            r.uniform(0, 6.28),
            r.normal(12.5, 2.2),
            int(r.choice([1, 10, 2, 3, 4, 7], p=[0.26, 0.26, 0.2, 0.14, 0.12, 0.02])),
            int(r.integers(60, 190)),
        )


def bosstruik(x, y, q):
    if q.exterior.distance(Point(x, y)) < 3.5:
        zet("struik", x, y, r.uniform(0, 6.28), r.uniform(1.2, 2.4), int(r.choice([0, 1, 2])), int(r.integers(60, 180)))


for g in BOS:
    strooi(g, 2.3, bosstruik)
for g in BOS2:
    strooi(g, 8.5, bosboom)
for pl, g in HEES:
    if pl in ("bodembedekkers",):
        strooi(
            g,
            1.5,
            lambda x, y, q: zet(
                "struik",
                x,
                y,
                r.uniform(0, 6.28),
                r.uniform(0.35, 0.6),
                int(r.choice([0, 1, 6])),
                int(r.integers(80, 180)),
            ),
        )
    else:
        strooi(
            g,
            1.45,
            lambda x, y, q: zet(
                "struik",
                x,
                y,
                r.uniform(0, 6.28),
                r.uniform(0.7, 1.5) if pl != "planten" else r.uniform(0.4, 0.8),
                int(r.choice([0, 1, 2, 3, 4, 6], p=[0.36, 0.26, 0.16, 0.08, 0.08, 0.06])),
                int(r.integers(70, 190)),
            ),
        )
for x, y, h, k in STRUIK:
    r = reeks(x, y)
    zet(
        "struik",
        x,
        y,
        r.uniform(0, 6.28),
        h,
        int([0, 1, 2, 0, 3, 4, 5, 6][k]) if h < 1.1 else int([0, 1, 2][k % 3]),
        int(r.integers(80, 190)),
    )
for x, y, h, k in winkel.PLANTEN:  # de kratten voor de winkels
    zet("struik", x, y, r.uniform(0, 6.28), h, k, int(r.integers(90, 170)))
# ---- bomen in tuinen, bos en weiland, op hun gemeten plek ----
PADT = STRtree(PADEN)


def naast_pad(x, y, ruim):
    """de top van een kroon staat zelden precies boven de stam: een boom die op een looppad valt, schuift ernaast"""
    for _ in range(3):
        k = [PADEN[j] for j in PADT.query(Point(x, y).buffer(ruim), predicate="intersects")]
        if not k:
            break
        g = unary_union(k).buffer(ruim + 0.05)
        q = g.exterior if g.geom_type == "Polygon" else g.boundary
        b = q.interpolate(q.project(Point(x, y)))
        if np.hypot(b.x - x, b.y - y) > 3 or not vrij(b.x, b.y, 0.6):
            break
        x, y = b.x, b.y
    return x, y


nt = 0
RIJBAAN = unie(SNEL).buffer(12).buffer(-10)
NAALD = set(json.load(open(BRON + "/naaldbomen.json")))  # altijd groene bomen, zie boomfoto.py
for nummer, (x, y, h, straal) in enumerate(ECHT["los"]):
    r = reeks(x, y)
    if RIJBAAN.contains(Point(x, y)):  # lichtmasten en het portaal, die maakt snelweg.py
        continue
    x, y = naast_pad(x, y, 0.7 if h < 3.1 else 0.55)
    if hs(COL, x, y) or schoolplein.RAND.buffer(3).contains(Point(x, y)):
        continue
    if h < 8 and werf.KAAL.contains(Point(x, y)):  # stapels en hopen, die maakt werf.py
        continue
    if h < 3.1 and volkstuin.OMTREK.contains(Point(x, y)):  # kasjes en bonenstaken, die maakt volkstuin.py
        continue
    t = int(r.integers(60, 195))
    if h < 3.1:
        zet("struik", x, y, r.uniform(0, 6.28), h, int(r.choice([0, 1, 2])), t)
        continue
    if nummer in bloesem.SOORT:
        v, t = bloesem.SOORT[nummer]
        h = min(h, 9.0)
    elif nummer in NAALD:
        v = 7
    elif h < 6.5:
        v = int(r.choice([9, 5, 3], p=[0.6, 0.18, 0.22]))
    elif h < 12:
        v = int(r.choice([3, 2, 4], p=[0.3, 0.2, 0.5] if straal / h < 0.24 else [0.5, 0.3, 0.2]))
    else:
        v = int(r.choice([10, 2], p=[0.5, 0.5]))
    zet("boom", x, y, r.uniform(0, 6.28), min(h, 21), v, t)
    nt += 1
print("losse bomen", nt, "bomen", len(OBJ["boom"]), "struiken", len(OBJ["struik"]))
# ---- palen ----
for (pl,), t, c in bgt["paal"]:
    x, y = c[0] / 100, c[1] / 100
    r = reeks(x, y)
    s = straat(x, y)
    ro = 0.0
    nm = ""
    if s:
        v = s[1] - [x, y]
        ro = math.atan2(v[1], v[0])
        nm = s[0]
        al = math.atan2(s[2][1], s[2][0])
    if pl == "lichtmast":
        zet(
            "lamp",
            x,
            y,
            ro,
            1.0,
            (
                0
                if nm in ("Dorpsweg", "Dierenriem", "Koningin Wilhelminaweg", "Tolakkerweg") and s and s[3] < 14
                else 2 if (s is None or s[3] > 13) else 1
            ),
        )
    elif pl == "verkeersbordpaal":
        zet("bord", x, y, (al if s else 0) + (math.pi if r.random() < 0.5 else 0), 1.0, int(r.integers(0, 8)))
    elif pl == "afsluitpaal":
        zet("paaltje", x, y, ro)
    elif pl == "haltepaal":
        zet("bord", x, y, (al if s else 0), 1.0, 8)
nm_ = sorted({n[0] for n, l in NW if n[0]})
KN = {}
for n, l in NW:
    if not n[0] or l.length < 12:
        continue
    for e in (0, 1):
        a = np.array(l.interpolate(0 if e == 0 else l.length).coords[0])
        b = np.array(l.interpolate(min(9, l.length / 2) if e == 0 else l.length - min(9, l.length / 2)).coords[0])
        KN.setdefault((round(a[0] / 3), round(a[1] / 3)), {})[n[0]] = (a, b)
for ns in KN.values():
    if len(ns) < 2:
        continue
    for n, (a, b) in ns.items():
        d_ = (b - a) / max(np.hypot(*(b - a)), 1e-6)
        w = np.array([-d_[1], d_[0]])
        done = False
        for sd in ((1, -1) if reeks(*b).random() < 0.5 else (-1, 1)):
            for q in np.arange(2.4, 8, 0.4):
                p = b + w * sd * q
                if (
                    hs(SO, *p) in (3, 5, 10, 11, 13)
                    and not hs(COL, *p)
                    and not hs(GB, *p)
                    and hs(SO, *(p + w * sd * 0.5)) not in (1, 2, 4, 21)
                ):
                    zet("naambord", *p, math.atan2(d_[1], d_[0]) - math.pi / 2, 1.0, nm_.index(n))
                    done = True
                    break
            if done:
                break
print("naamborden", len(OBJ.get("naambord", ())))
for (pl,), t, c in bgt["straatmeubilair"]:
    if t != "Point":
        g = geo(t, c)
        x, y = g.centroid.coords[0]
    else:
        x, y = c[0] / 100, c[1] / 100
    s = straat(x, y)
    v = s[1] - [x, y] if s else np.array([1.0, 0])
    ro = math.atan2(v[1], v[0])
    if pl == "bank":
        zet("bank", x, y, ro)
    elif pl == "speelvoorziening":
        r = reeks(x, y)
        p = (x, y, r.uniform(0, 6.28), 1.0, int(r.integers(0, 4)))
        # op het plein van de Kingschool zijn dit de twee voetbaldoelen, die maakt voetbal.py
        if not (abs(x + 853.5) < 3 and abs(abs(y + 262) - 19) < 3):
            # een glijbaan staat vlak naast de kuil en niet half erin
            zet("speel", p[0] - 1.8 * (schoolplein.RAND.distance(Point(x, y)) < 1), *p[1:])
    elif pl == "abri":
        zet("abri", x, y, ro)
    elif pl == "fietsenrek":
        zet("fietsenrek", x, y, ro)
    elif pl == "brievenbus":
        zet("brievenbus", x, y, ro)
for x_ in bgt["bak"]:
    (pl, *_), t, c = x_
    x, y = (c[0] / 100, c[1] / 100) if t == "Point" else geo(t, c).centroid.coords[0]
    s = straat(x, y)
    v = s[1] - [x, y] if s else np.array([1.0, 0])
    zet("bak", x, y, math.atan2(v[1], v[0]))


# ---- auto's ----
AUTO_MAAT = 0.9  # iets kleiner dan echt, dan kun je elkaar in de straat goed passeren; gelijk aan die in src/dingen.js
# hatchback, stationwagen, hoge gezinsauto, bus, stadsauto, middenklasser, sedan, kleine bestelwagen (auto2.py)
AUTO_SOORT = [0.16, 0.14, 0.18, 0.04, 0.17, 0.18, 0.08, 0.05]
RUIM = 4.2  # zoveel meter weg moet er naast een geparkeerde auto vrij blijven


def auto(x, y, ro):
    zet("auto", x, y, ro, AUTO_MAAT, int(r.choice(8, p=AUTO_SOORT)), int(r.integers(0, 12)))


np_ = 0
VAK = []
for g in PARK:
    for q in parts(g, 8):
        R_ = np.array(q.minimum_rotated_rectangle.exterior.coords)[:4]
        a, b = R_[1] - R_[0], R_[3] - R_[0]
        la, lb = np.hypot(*a), np.hypot(*b)
        o = R_[0]
        if la < lb:
            a, b, la, lb = b, a, lb, la
        u, w = a / la, b / lb
        be = []
        if lb < 3.6:
            n = max(1, int(la / 5.6))
            be = [(o + u * ((i + 0.5) * la / n) + w * lb / 2, math.atan2(u[1], u[0])) for i in range(n)]
        else:
            n = int(la / 2.5)
            ry = 1 if lb < 8.8 else 2 if lb < 14 else max(2, round(lb / 5.6) // 1)
            for j in range(int(ry)):
                be += [
                    (
                        o + u * ((i + 0.5) * la / n) + w * ((j + 0.5) * lb / ry),
                        math.atan2(w[1], w[0]) + (math.pi if (j % 2) else 0),
                    )
                    for i in range(n)
                ]
        for c, ro in be:
            d_ = np.array([math.cos(ro), math.sin(ro)])
            if not (q.buffer(0.35).contains(Point(c + d_ * 1.7)) and q.buffer(0.35).contains(Point(c - d_ * 1.7))):
                continue
            VAK.append((c, ro, lb < 3.6))
            r = reeks(*c)
            if r.random() < 0.56:
                auto(*(c + d_ * r.uniform(-0.25, 0.25)), ro + (math.pi if r.random() < 0.35 else 0) + r.normal(0, 0.02))
                np_ += 1
for x, y, ro, k in AUTO:
    r = reeks(x, y)
    auto(x, y, ro)
ns_ = 0
GEEN_PARKEREN = ("Dorpsweg", "Dierenriem", "Nachtegaallaan", "Tolakkerweg", "Koningin Wilhelminaweg")
for s, g, l, t, z in T:
    if s != "weg":
        continue
    for q in parts(g, 60):
        q = shapely.geometry.polygon.orient(q)
        for a, b in zip(*(lambda R_: (R_[:-1], R_[1:]))(np.array(q.simplify(0.25).exterior.coords))):
            L_ = np.hypot(*(b - a))
            if L_ < 9:
                continue
            u = (b - a) / L_
            n = np.array([u[1], -u[0]])
            r = reeks(*a)
            s_ = r.uniform(4, 9)
            while s_ < L_ - 4:
                c = a + u * s_ - n * 0.98
                ok = (
                    r.random() < 0.30
                    and all(hs(SO, *(a + u * (s_ + k) + n * 0.35)) == 3 for k in (-2.4, 0, 2.4))
                    and all(
                        hs(SO, *(a + u * (s_ + k) - n * w)) == 1
                        for k in (-2.6, 0, 2.6)
                        for w in (0.5, 1.9, 3.2, 4.6, 1.8 + RUIM)
                    )
                )
                if ok:
                    sn = straat(*c)
                    if sn and sn[0] not in GEEN_PARKEREN:
                        auto(*c, math.atan2(u[1], u[0]) + math.pi * (0 if r.random() < 0.8 else 1))
                        ns_ += 1
                s_ += r.uniform(5.6, 12)
print("auto in vakken", np_, "langs de weg", ns_, "totaal", len(OBJ["auto"]))
# het grindveld achter het winkelcentrum, met de vakken van de luchtfoto: (dwars, langs) vanaf het midden
AF = np.array([0.322, 0.947]) / np.hypot(0.322, 0.947)
ra = np.random.default_rng(8)
for u, plek_ in (
    (-6.7, (32, 36.5, 20.3, 17.6, 13.8, 11.2, 5, -19.3, -23, -28.2, -31.2)),
    (4.7, (20.6, 14.5, 11, 8, 0)),
):
    for v in plek_:
        p = np.array([-609.0, -252.0]) + AF * v + np.array([AF[1], -AF[0]]) * u
        ro = math.atan2(-AF[0], AF[1]) + (math.pi if ra.random() < 0.3 else 0)
        zet("auto", *p, ro + ra.normal(0, 0.03), AUTO_MAAT, int(ra.choice(8, p=AUTO_SOORT)), int(ra.integers(0, 12)))
# een auto die om een boom of paal heen zou staan, is er niet
STAM = np.array([o[:2] for n in ("boom", "lamp", "bord", "naambord", "paaltje") for o in OBJ.get(n, ())])
STT = cKDTree(STAM)


def past_auto(o):
    d = STAM[STT.query_ball_point(o[:2], 2.6)] - o[:2]
    c, s = math.cos(o[2]), math.sin(o[2])
    return not ((np.abs(d @ (c, s)) < 2.25) & (np.abs(d @ (-s, c)) < 1.05)).any()


na_ = len(OBJ["auto"])
OBJ["auto"] = [o for o in OBJ["auto"] if past_auto(o)]
print("auto's om een boom of paal", na_ - len(OBJ["auto"]))
for x, y, ro, *_ in OBJ["auto"]:
    d_ = np.array([math.cos(ro), math.sin(ro)])
    lijn(COL, np.array([x, y]) - d_ * 1.4, np.array([x, y]) + d_ * 1.4, 1.5)
# parkeerstrepen
for c, ro, la in VAK:
    d_ = np.array([math.cos(ro), math.sin(ro)])
    w = np.array([-d_[1], d_[0]])
    P0 = c + w * (1.25 if not la else 1.1)
    if la:
        P0 = c + d_ * 2.75
        d_, w = w, d_
        L_ = 1.0
    else:
        L_ = 2.4
    BK.quad(
        (
            [(*(P0 + d_ * a + w * b), 0.012) for a, b in ((-L_, -0.05), (L_, -0.05), (L_, 0.05), (-L_, 0.05))]
            if True
            else 0
        ),
        ((0, 0), (L_ * 2, 0), (L_ * 2, 0.1), (0, 0.1)),
        LI["stuc"],
        (0.95, 0.95, 0.94),
        n=(0, 0, 1),
    )
# ---- koeien en schapen ----
WEI = [g for s, g, l, t, z in T if s == "weide" and g.area > 9000]
for g in sorted(WEI, key=lambda g: g.distance(Point(-300, 60)))[1:22:3]:
    c = np.array(g.representative_point().coords[0])
    r = reeks(*c)
    n = int(r.integers(6, 13))
    q = g.buffer(-6)
    for _ in range(n * 4):
        x, y = c + r.normal(0, 22, 2)
        if q.contains(Point(x, y)):
            zet("koe", x, y, r.uniform(0, 6.28), r.uniform(0.94, 1.06), int(r.integers(0, 6)))
            n -= 1
        if n <= 0:
            break
for i, o in enumerate(OBJ["struik"]):
    if o[3] > 1.15 and o[4] in (0, 1, 2):
        OBJ["struik"][i] = (*o[:4], 7 if o[4] != 1 else 8, o[5])
BOOMH = {int(k): v["H"] for k, v in json.load(open(SITE + "/planten.json"))["boom"].items()}
for x, y, *_ in OBJ["boom"]:
    if schoolplein.RAND.buffer(0.5).contains(Point(x, y)):
        schoolplein.bak(BK, LI, x, y)
DEEL1.dingen(globals())
# ---- wegschrijven ----
import os


def schrijf_ding(pad):
    meta = {}
    buf = b""
    for n, L_ in OBJ.items():
        A = np.array(L_, float)
        k = (A[:, 0] > BX) & (A[:, 0] < BX + NBX * S) & (A[:, 1] > BY) & (A[:, 1] < BY + NBY * S)
        A = A[k]
        o = np.zeros(len(A), dtype=[("x", "<i2"), ("y", "<i2"), ("r", "u1"), ("s", "u1"), ("k", "u1"), ("t", "u1")])
        o["x"] = np.round(A[:, 0] / 0.05)
        o["y"] = np.round(A[:, 1] / 0.05)
        o["r"] = np.round(A[:, 2] / (2 * np.pi) * 256).astype(int) % 256
        sc = {"boom": 12.0, "struik": 80.0}.get(n, 100.0)
        o["s"] = np.clip(np.round(A[:, 3] * sc), 1, 255)
        o["k"] = A[:, 4]
        o["t"] = np.clip(A[:, 5], 0, 255)
        i = np.lexsort((o["x"], o["y"] // 400))
        meta[n] = [len(buf), len(o), sc]
        buf += o[i].tobytes()
    H = np.array(HAAG)
    h = np.zeros((len(H), 8), np.int16)
    h[:, :4] = np.round(H[:, :4] / 0.05)
    h[:, 4] = np.round(H[:, 4] * 100)
    h[:, 5] = np.round(H[:, 5] * 100)
    h[:, 6] = np.clip(H[:, 6] * 100, 0, 200).astype(int) * 256 // 1 % 32768
    h[:, 6] = (np.clip(H[:, 6] * 50, 0, 127).astype(int) << 8) | np.clip(H[:, 7] * 50, 0, 255).astype(int)
    h[:, 7] = np.clip(H[:, 8] * 50, 0, 255)
    meta["haag"] = [len(buf), len(h), 1]
    buf += h.tobytes()
    open(pad + "/ding.bin", "wb").write(gzip.compress(buf, 9, mtime=0))
    print("dingen", {k: v[1] for k, v in meta.items()}, round(len(gzip.compress(buf, 9, mtime=0)) / 1e3), "kB")
    return meta


if __name__ == "__main__":
    BK.schrijf(B + "dorp")
    schrijf_ding(B + "dorp")
