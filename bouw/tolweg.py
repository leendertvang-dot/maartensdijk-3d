"""De Tolakkerweg: belijning, zebra's, haaientanden en de rotonde met de wegwijzer.

Alleen wat de open data niet weet. De weg zelf, de middengeleiders en de randen komen uit de BGT (grond.py, bodem.py).
De maten zijn opgemeten op de open luchtfoto van PDOK.
"""

import math

import numpy as np
from shapely.geometry import LineString, Point

Z = 0.014  # net boven het asfalt
VERF = (1.05, 1.05, 1.05)
ROTONDE = np.array([-1359.4, 37.95])
RIJBAAN = 15.8  # buitenkant van de rijbaan op de rotonde, straal in meters
# zebra's: midden, richting van de weg vanaf de rotonde (graden, 0 = noord)
ZEBRA = (((-1353.6, 60.6), 13), ((-1367.2, 16.4), 200), ((-1334.0, 31.4), 97))
AS_BEGIN = 14  # zover van de rotonde begint de streep op de as


def richting(graden):
    return np.array([math.sin(math.radians(graden)), math.cos(math.radians(graden))])


def maak(G):
    """G: de namen van bodem.py"""
    BK, LI, geo, unie, parts = (G[n] for n in ("BK", "LI", "geo", "unie", "parts"))
    stuc = LI["stuc"]
    weg = unie([geo(t, c) for a, t, c in G["bgt"]["wegdeel"] if a[0] == "rijbaan regionale weg"], 0.02)
    # de klinkerstrook tussen de twee rijstroken staat in de BGT als berm
    strook = unie(
        [geo(t, c) for a, t, c in G["bgt"]["ondersteunendwegdeel"] if a[1] == "open verharding" and not a[2]], 0.02
    )
    vlak = weg.union(strook).buffer(0.1)
    rij = weg.buffer(-0.15)

    def vier(a, u, l, b):
        """wit vlak van l bij b meter, met a in het midden van het begin"""
        n = np.array([u[1], -u[0]])
        P = [a + n * b / 2, a + u * l + n * b / 2, a + u * l - n * b / 2, a - n * b / 2]
        BK.quad([(*q, Z) for q in P], ((0, 0), (l, 0), (l, b), (0, b)), stuc, VERF, n=(0, 0, 1))

    def tand(a, u):
        """haaientand: basis van een halve meter op a, punt in richting u"""
        n = np.array([u[1], -u[0]])
        P = np.array([[*(a + n * 0.25), Z], [*(a + u * 0.6), Z], [*(a - n * 0.25), Z]])
        BK.poly(P, np.array([[0, 1, 2]]), (0, 0, 1), P[:, :2] - a, stuc, VERF, np.ones(3))

    # ---- de as ----
    def heen(naam):
        """de rijlijnen van de provinciale weg uit het wegenbestand"""
        for (n, beheer, soort), t, c in G["D"]["nwb"]:
            if n == naam and (beheer, soort) == ("P", "HR"):
                for l in c if t == "MultiLineString" else [c]:
                    yield LineString(np.array(l, float) / 100)

    aantal = 0
    for naam in ("Tolakkerweg", "Koningin Wilhelminaweg"):
        lijnen = list(heen(naam))
        M = []  # (y, midden, richting): dwars over de weg gemeten, om de anderhalve meter
        for l in lijnen:
            for s in np.arange(0, l.length, 1.5):
                p = np.array(l.interpolate(s).coords[0])
                q = np.array(l.interpolate(min(s + 1, l.length)).coords[0]) - np.array(
                    l.interpolate(max(s - 1, 0)).coords[0]
                )
                u = q / (np.hypot(*q) + 1e-9)
                u = u if u[1] > 0 else -u
                n = np.array([u[1], -u[0]])
                snede = LineString([p - n * 7.5, p + n * 7.5]).intersection(vlak)
                snede = min(getattr(snede, "geoms", [snede]), key=lambda k: k.distance(Point(p)), default=None)
                if snede is None or snede.is_empty or not 5.5 < snede.length < 12:
                    continue
                M.append((p[1], *snede.interpolate(0.5, normalized=True).coords[0]))
        if len(M) < 8:
            continue
        M = np.array(sorted(M))
        # per drie meter het gemiddelde, daarna gladstrijken: bushaltes en inritten trekken de as anders scheef
        vak = np.floor(M[:, 0] / 3)
        A = np.array([np.median(M[vak == v, 1:], axis=0) for v in np.unique(vak)])
        for _ in range(4):
            A[1:-1] = (A[:-2] + 2 * A[1:-1] + A[2:]) / 4
        as_ = LineString(A)
        for s in np.arange(0, as_.length - 1.3, 3.0):
            a, b = (np.array(as_.interpolate(k).coords[0]) for k in (s, s + 1.2))
            if np.hypot(*(a - ROTONDE)) < RIJBAAN + AS_BEGIN or np.hypot(*(b - a)) < 0.9:
                continue
            u = (b - a) / np.hypot(*(b - a))
            n = np.array([u[1], -u[0]])
            dwars = LineString([a - n * 2, a + n * 2]).intersection(strook)
            half = dwars.length / 2 + 0.12 if dwars.length > 0.5 else 0.28
            for kant in (-half, half):
                if vlak.contains(Point(a + n * kant)) and vlak.contains(Point(b + n * kant)):
                    vier(a + n * kant, u, 1.2, 0.12)
                    aantal += 1
    # ---- zebra's en haaientanden ----
    for m, graden in ZEBRA:
        u = richting(graden)
        n = np.array([u[1], -u[0]])
        m = np.array(m)
        for s in np.arange(-9, 9.01, 1.0):
            a = m + n * s
            if rij.contains(LineString([a - u * 1.8, a + u * 1.8]).buffer(0.2)):
                vier(a - u * 2, u, 4.0, 0.5)
        for s in np.arange(-9, 0, 0.75):  # wie naar de rotonde rijdt, houdt rechts: gezien vanaf de rotonde links
            a = m + n * s
            if rij.contains((Point(a + u * 2.9)).buffer(0.3)):
                tand(a + u * 2.7, u)
            r = a - ROTONDE
            q = ROTONDE + r / np.hypot(*r) * (RIJBAAN + 0.3)
            if rij.contains(Point(q).buffer(0.35)) and rij.contains(Point(q + u * 0.7)):
                tand(q, u)
    # ---- de rotonde: onderbroken lijn langs de afritten ----
    for w in np.arange(0, 2 * math.pi, 2.0 / RIJBAAN):
        r = np.array([math.cos(w), math.sin(w)])
        if rij.contains(Point(ROTONDE + r * (RIJBAAN + 1.6))):
            t = np.array([-r[1], r[0]])
            a = ROTONDE + r * RIJBAAN - t * 0.5
            vier(a, t, 1.0, 0.12)
    wegwijzer(BK, LI)
    print("Tolakkerweg: strepen", aantal, "rijbaan", round(weg.area), "m2")
    return [tuple(ROTONDE)]


def wegwijzer(BK, LI):
    """de hoge witte wegwijzer in het midden, zonder tekst"""
    x, y = ROTONDE
    BK.doos((x - 0.8, y - 0.8, 0.0), (1.6, 0), (0, 1.6), 0.35, LI["beton"], (1.0, 1.0, 0.98), faces="tnesw")
    BK.doos((x - 0.13, y - 0.13, 0.3), (0.26, 0), (0, 0.26), 6.9, LI["verf"], (1.0, 1.0, 0.97), faces="tnesw")
    for z, graden, lang in ((4.3, 15, 1.7), (5.0, 200, 1.7), (5.7, 97, 1.7), (6.4, 130, 1.2)):
        u = richting(graden)
        n = np.array([u[1], -u[0]])
        a = np.array([x, y]) + u * 0.12 - n * 0.04
        BK.doos((*a, z), u * lang, n * 0.08, 0.42, LI["verf"], (1.0, 1.0, 0.97), faces="tnesw")
        for r in (0.0, 0.37):  # donkere bies langs de plank
            BK.doos((*(a - n * 0.005), z + r), u * lang, n * 0.09, 0.05, LI["verf"], (0.10, 0.14, 0.30), faces="tnesw")
