"""Het opslagterrein langs het spoor en het stuk land met zand ernaast, afgemeten op de open luchtfoto.

Betonnen vakken met grond, zand en puin, open afvalbakken, stapels steen, balken en betonijzer. Alles staat in een stelsel
dat meedraait met het terrein: u = dwars naar het spoor toe, v = langs het spoor naar het noorden.
"""

import math
import random

import numpy as np
import shapely
from shapely.geometry import Point, Polygon
from stelsel import Stelsel

MIDDEN, RICHTING = (-1270.0, -55.0), 20.0
BETON, ROEST, PUIN = (0.27, 0.26, 0.235), (0.15, 0.065, 0.038), (0.27, 0.25, 0.225)
AARDE, ZAND, GRIJS = (0.085, 0.066, 0.050), (0.30, 0.26, 0.20), (0.27, 0.27, 0.255)
HOUT, STAM = (0.15, 0.115, 0.080), (0.40, 0.27, 0.14)
PLAAT = (0.5, 1.45)  # van de rand van het pad tot de buitenkant en de binnenkant van een plaat
# fmt: off
# keerwanden van gestapelde betonblokken, van en naar in wereldmeters
WANDEN = [((-1266.5, -37.2), (-1249.4, -42.5)), ((-1249.4, -42.5), (-1259.5, -70.0)), ((-1259.5, -70.0), (-1279.5, -63.2)),
          ((-1259.5, -70.0), (-1263.0, -79.0)), ((-1263.0, -79.0), (-1283.6, -70.8))]
# hopen: x, y, halve breedte, halve lengte, hoogte, kleur, ruwheid
HOPEN = [(-1267.0, -44.5, 5.2, 2.6, 2.7, AARDE, 0.13), (-1269.0, -50.8, 3.6, 3.0, 2.0, AARDE, 0.13),
         (-1258.5, -51.0, 5.0, 4.0, 1.5, ZAND, 0.10), (-1275.4, -60.4, 3.4, 2.5, 1.8, PUIN, 0.34),
         (-1279.4, -69.2, 4.4, 2.4, 2.1, GRIJS, 0.06), (-1266.8, -70.2, 2.8, 2.0, 1.2, HOUT, 0.42),
         (-1284.8, -73.2, 1.9, 1.6, 1.1, STAM, 0.40), (-1278.2, -113.6, 2.6, 2.2, 1.4, HOUT, 0.30),
         (-1366.0, -136.8, 8.4, 6.0, 2.3, ZAND, 0.08), (-1368.0, -145.0, 6.0, 3.0, 1.1, ZAND, 0.10)]
# open afvalbakken: x, y, richting, lengte, vulling
BAKKEN = [(-1275.8, -49.2, 24, 5.8, ZAND), (-1289.4, -78.0, 11, 5.8, PUIN), (-1286.1, -104.9, -31, 5.8, HOUT), (-1286.1, -85.6, 102, 6.2, PUIN)]
# stapels: x, y, richting, breed, lang, hoog, kleur
STAPELS = [(-1288.1, -89.8, 14, 3.0, 4.6, 0.7, ROEST), (-1283.4, -90.6, 14, 1.0, 1.3, 0.9, PUIN), (-1283.9, -92.6, 14, 1.0, 1.3, 0.9, PUIN),
           (-1284.6, -94.6, 14, 1.3, 1.3, 0.9, PUIN), (-1286.2, -92.4, 18, 0.5, 8.0, 0.5, STAM), (-1279.9, -87.4, 27, 0.9, 10.5, 0.35, HOUT),
           (-1281.4, -96.4, 42, 0.5, 5.6, 0.35, HOUT), (-1278.3, -96.0, -38, 0.5, 5.0, 0.6, HOUT), (-1273.3, -37.2, 5, 1.9, 5.4, 0.9, HOUT)]
# het zand op het land ten zuiden van de werf
ZANDPLEK = [(-1413.5, -150.0), (-1395.0, -155.1), (-1381.0, -153.5), (-1372.5, -146.1), (-1374.8, -137.1), (-1365.8, -130.4),
            (-1357.9, -137.1), (-1353.4, -124.8), (-1341.0, -120.2), (-1329.8, -119.1), (-1334.3, -129.2), (-1338.8, -142.8),
            (-1341.0, -152.9), (-1347.8, -167.5), (-1363.5, -171.6), (-1374.8, -167.5), (-1391.6, -162.6), (-1395.0, -177.6),
            (-1411.9, -177.6), (-1413.5, -167.5), (-1407.4, -160.8), (-1413.0, -152.9)]
# fmt: on


def rafel(g):
    """zand gaat niet in een rechte lijn over in gras: een grillige rand met losse vlekken eromheen"""
    r = random.Random(5)
    P = shapely.segmentize(g.buffer(1.5).buffer(-1.5), 1.6).exterior.coords[:-1]
    g = Polygon([(x + r.uniform(-0.9, 0.9), y + r.uniform(-0.9, 0.9)) for x, y in P]).buffer(0)
    vlek = []
    for x, y in P[::2]:
        a, d, m = r.uniform(0, 6.28), r.uniform(0.5, 4.0), r.uniform(0.25, 0.9)
        vlek.append(Point(x + math.cos(a) * d, y + math.sin(a) * d).buffer(m, 2))
    return g.union(shapely.union_all(vlek)).simplify(0.1)


def verf(T):
    """het land ten zuiden van de werf staat in de open data als zand, maar het meeste is gras"""
    zand, uit = rafel(Polygon(ZANDPLEK)), []
    for e in T:
        if e[0] == "plein" and e[1].contains(Point(-1360, -152)):
            gras = e[1].difference(zand)
            uit += [("weide", q, "weide", None, 0.0) for q in getattr(gras, "geoms", [gras])]
            zand = e[1].intersection(zand)
            uit += [("plein", q, "grind", (1.02, 0.95, 0.80), 0.01) for q in getattr(zand, "geoms", [zand])]
            continue
        if e[0] == "plein" and e[1].contains(Point(36, -377)):  # boerenpad: twee rijen betonplaten met gras ertussen
            platen = e[1].buffer(-PLAAT[0]).difference(e[1].buffer(-PLAAT[1]))
            gras = e[1].difference(platen)
            uit += [("weide", q, "weide", None, 0.0) for q in getattr(gras, "geoms", [gras])]
            uit += [("plein", q, "beton", None, 0.02) for q in getattr(platen, "geoms", [platen])]
            continue
        uit.append(e)
    return uit


def leg(g):
    """zet alles neer; g = de namen van tuin.py"""
    s, r = Stelsel(g, *MIDDEN, RICHTING), random.Random(12)
    for a, b in WANDEN:
        wand(s, r, a, b)
    for h in HOPEN:
        hoop(s, r, *h)
    for x, y, graden, lang, vulling in BAKKEN:
        bak(plaats(g, x, y, graden), r, lang, vulling)
    for x, y, graden, breed, lang, hoog, kleur in STAPELS:
        stapel(plaats(g, x, y, graden), r, breed, lang, hoog, kleur)
    # pallets met stoeptegels, netjes in rijen
    n = plaats(g, -1260.0, -31.0, RICHTING)
    for i in range(5):
        for j in range(4):
            if r.random() < 0.85:
                k = r.uniform(0.8, 1.15)
                u, v, h = -3.4 + i * 1.45, -3.2 + j * 1.7, r.uniform(0.5, 1.15)
                n.blok(u, v, 0.02, 1.05, 1.15, h, "beton", n.tint("beton", [c * k for c in BETON]))
                n.dicht([(u, v), (u + 1.05, v), (u + 1.05, v + 1.15), (u, v + 1.15)], 0.1)


def plaats(g, x, y, graden):
    return Stelsel(g, x, y, graden)


def wand(s, r, a, b):
    """drie lagen losse blokken van 1,6 bij 0,6 bij 0,6 meter, in verband"""
    a, b = np.array(a), np.array(b)
    lang = float(np.hypot(*(b - a)))
    t = (b - a) / lang
    n = np.array([-t[1], t[0]]) * 0.6
    for laag in range(3):
        d = -0.8 if laag == 1 else 0.0
        while d < lang - 0.05:
            p, q = max(d, 0.0), min(d + 1.58, lang)
            if q - p > 0.2:
                k = r.uniform(0.82, 1.12)
                s.B.doos(
                    (*(a + t * p), laag * 0.6),
                    t * (q - p),
                    n,
                    0.585,
                    s.LI["beton"],
                    s.tint("beton", [c * k for c in BETON]),
                    faces="tnesw",
                    ao=0.8 if laag == 0 else 1.0,
                )
            d += 1.6
    s.g["rast"]([Polygon([a, b, b + n, a + n]).buffer(0.05)], 1, s.g["COL"])


def hoop(s, r, x, y, bu, bv, h, kleur, ruw):
    """een hoop: ringen om de top, met een onregelmatige rand en zachte overgangen in het licht"""
    N, RING = 18, (1.0, 0.82, 0.6, 0.36, 0.15)
    fase = [r.uniform(0, 6.28) for _ in range(3)]
    rand = (
        lambda a: 1
        + 0.10 * math.sin(2 * a + fase[0])
        + 0.07 * math.sin(3 * a + fase[1])
        + 0.04 * math.sin(5 * a + fase[2])
    )
    P = []
    for i, k in enumerate(RING):
        for j in range(N):
            a = 2 * math.pi * j / N
            z = h * (1 - k) ** 0.85 * (1 + r.uniform(-ruw, ruw)) if i else -0.03
            m = k * rand(a) * (1 + r.uniform(-ruw, ruw) * 0.35)
            P.append((bu * m * math.cos(a), bv * m * math.sin(a), z))
    P.append((0.0, 0.0, h * 0.97))
    P = np.array(P)
    V = np.c_[np.array([x, y]) + P[:, :1] * s.U + P[:, 1:2] * s.V, P[:, 2]]
    F = [
        [i * N + j, i * N + (j + 1) % N, (i + 1) * N + (j + 1) % N, (i + 1) * N + j] for i in range(4) for j in range(N)
    ]
    F = [q for a, b, c, d in F for q in ((a, b, c), (a, c, d))]
    F += [(4 * N + j, 4 * N + (j + 1) % N, 5 * N) for j in range(N)]
    F = np.array(F)
    m = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    if m[:, 2].sum() < 0:
        F, m = F[:, ::-1], -m
    n = np.zeros_like(V)
    for i in range(3):
        np.add.at(n, F[:, i], m)
    n /= np.linalg.norm(n, axis=1)[:, None] + 1e-9
    k = np.array([r.uniform(1 - ruw * 1.3, 1 + ruw * 1.3) for _ in V])[:, None]
    laag = "aarde" if sum(kleur) < 0.3 else "grind"
    ao = np.r_[np.full(N, 0.62), np.full(len(V) - N, 1.0)]
    s.B.poly(V, F, n, V[:, :2] * 1.1, s.LI[laag], np.array(s.tint(laag, kleur)) * k, ao=ao)
    s.g["rast"]([Polygon(V[N : 2 * N, :2])], 1, s.g["COL"])


def bak(s, r, lang, vulling):
    """open afvalbak: vier wanden met ribben, een rand en wat erin zit"""
    b, h, d = 2.35, 1.35, 0.07
    t = s.tint("verf", (0.205, 0.036, 0.024))
    donker = s.tint("verf", (0.14, 0.028, 0.021))
    x, y = -b / 2, -lang / 2
    for q in ((x, y, b, d), (x, y + lang - d, b, d), (x, y, d, lang), (x + b - d, y, d, lang)):
        s.blok(q[0], q[1], 0.16, q[2], q[3], h - 0.16, "verf", t)
        s.blok(q[0] - 0.03, q[1] - 0.03, h - 0.1, q[2] + 0.06, q[3] + 0.06, 0.1, "verf", donker)
    for v in np.arange(y + 0.6, y + lang - 0.3, 0.85):
        for u in (x - 0.06, x + b):
            s.blok(u, v, 0.16, 0.06, 0.09, h - 0.26, "verf", donker)
    for u in (x + 0.35, x + b - 0.5):
        s.blok(u, y + 0.1, 0.0, 0.15, lang - 0.2, 0.16, "verf", (0.12, 0.12, 0.12))
    laag = "aarde" if sum(vulling) < 0.3 else "grind"
    s.rechthoek(x + d, y + d, b - 2 * d, lang - 2 * d, h - 0.35, laag, s.tint(laag, vulling))
    for _ in range(9):
        k, m = r.uniform(0.6, 1.3), r.uniform(0.25, 0.7)
        u, v = r.uniform(x + 0.15, x + b - 0.15 - m), r.uniform(y + 0.2, y + lang - 0.2 - m)
        s.blok(
            u,
            v,
            h - 0.4,
            m,
            m * r.uniform(0.5, 1),
            r.uniform(0.12, 0.4),
            "beton",
            s.tint("beton", [c * k for c in vulling]),
        )
    s.dicht([(x, y), (x + b, y), (x + b, y + lang), (x, y + lang)], 0.08)


def stapel(s, r, breed, lang, hoog, kleur):
    """balken, betonijzer of blokken op elkaar, elk net iets anders"""
    n, lagen = max(1, round(breed / 0.45)), max(1, round(hoog / 0.3))
    laag = "beton" if kleur is PUIN else "hout"
    for j in range(lagen):
        for i in range(n):
            k, e = r.uniform(0.75, 1.2), r.uniform(-0.12, 0.12)
            du = breed / n
            s.blok(
                -breed / 2 + i * du,
                -lang / 2 + e,
                0.03 + j * hoog / lagen,
                du * 0.9,
                lang + r.uniform(-0.3, 0.1),
                hoog / lagen * 0.92,
                laag,
                s.tint(laag, [c * k for c in kleur]),
            )
    s.dicht([(-breed / 2, -lang / 2), (breed / 2, -lang / 2), (breed / 2, lang / 2), (-breed / 2, lang / 2)], 0.08)
