"""Het sportpark: tennis op gravel, padel, korfbal en voetbal.

De vakken komen uit de open kaart van de grond, de plek van lijnen, netten, doelen en lichtmasten is gemeten op de open
luchtfoto (PDOK). De maten van de lijnen zijn de gewone maten van de sport. Geen clubnaam en geen reclame.
"""

import numpy as np
from shapely.geometry import LineString, Point, box
from stelsel import Stelsel

NUL = (-1140.0, -590.0)
GEBIED = box(-1300, -790, -1070, -380)
# echte kleur van de grond, van de luchtfoto
GRAVEL, PADEL, KORFBAL, ZAND = (0.33, 0.150, 0.090), (0.075, 0.135, 0.075), (0.13, 0.16, 0.10), (0.175, 0.17, 0.105)
KUNSTGRAS = (0.052, 0.098, 0.050)
# hart van elke tennisbaan (u, v), en of het net dwars op de v-as staat
TENNIS = ((-25.0, 13.8, 1), (-8.9, 13.7, 1), (-25.8, -24.9, 1), (-9.6, -24.9, 1), (21.0, -18.8, 0), (20.7, -34.5, 0))
PADELS = ((9.2, 24.2), (22.1, 35.8), (36.5, 30.3))
WIT = (1.45, 1.45, 1.5)
STAAL = (0.10, 0.16, 0.13)


def soort(q):
    """welke grond er op dit kunststof vak ligt, met het midden q in (u, v)"""
    u, v = q
    if v > 110:
        return KUNSTGRAS
    if v > 15 and u > 2:
        return PADEL
    if v > -60:
        return GRAVEL
    return KORFBAL if v > -160 else ZAND


def verf(T, TM):
    """geeft de sportvelden in de terreinlijst T hun echte kleur"""
    s = Stelsel(dict(BK=None, LI=None, TM=TM), *NUL, 18.78)
    uit = []
    for e in T:
        if e[0] == "plein" and e[2] == "asfalt" and e[3] and e[1].area > 50 and GEBIED.contains(e[1].centroid):
            d = np.array(e[1].centroid.coords[0]) - s.o
            kl = soort((d @ s.U, d @ s.V))
            e = (e[0], e[1], "stuc", s.tint("stuc", kl), e[4])
        uit.append(e)
    return uit


def mast(s, u, v, h, naar):
    """lichtmast met twee schijnwerpers; naar = (u, v) waar hij op schijnt"""
    t = s.tint("verf", (0.42, 0.44, 0.44))
    s.blok(u - 0.09, v - 0.09, 0, 0.18, 0.18, h * 0.5, "verf", t, "nesw")
    s.blok(u - 0.06, v - 0.06, h * 0.5, 0.12, 0.12, h * 0.5, "verf", t)
    d = np.array([naar[0] - u, naar[1] - v], float)
    d /= np.hypot(*d)
    k = s.anders(u, v, np.degrees(np.arctan2(d[0], d[1])))
    k.blok(-0.8, -0.04, h - 0.1, 1.6, 0.08, 0.08, "verf", t)
    for x in (-0.75, 0.25):
        k.blok(x, 0.0, h - 0.42, 0.5, 0.22, 0.34, "verf", s.tint("verf", (0.08, 0.08, 0.09)), "tnesw")
        k.blok(x + 0.05, 0.22, h - 0.38, 0.4, 0.01, 0.26, "verf", (1.3, 1.3, 1.25), "n")
    s.dicht([(u, v)], 0.25)


def tennisbaan(s, u, v, langs, z):
    """enkel- en dubbelspel, 23,77 bij 10,97 meter, met net en palen"""
    b = s.anders(u, v, 0 if langs else 90)
    L, D, E, V = 23.77 / 2, 10.97 / 2, 8.23 / 2, 6.40
    kr = dict(tint=(1.15, 1.10, 1.05))
    for x in (-D, -E, E, D):
        b.lijn((x, -L), (x, L), 0.05, z, **kr)
    for y in (-L, L):
        b.lijn((-D, y), (D, y), 0.08, z, **kr)
        b.lijn((0, y), (0, y * 0.985), 0.05, z, **kr)
    for y in (-V, V):
        b.lijn((-E, y), (E, y), 0.05, z, **kr)
    b.lijn((0, -V), (0, V), 0.05, z, **kr)
    net(b, 6.40, 1.07, 0.914, z)


def net(b, half, rand, midden, z):
    t, p = b.tint("verf", (0.05, 0.05, 0.055)), b.tint("verf", (0.06, 0.13, 0.09))
    for x in (-half, half):
        b.blok(x - 0.05, -0.05, z, 0.1, 0.1, rand + 0.02, "verf", p)
    for a, c in ((-half, 0), (0, half)):
        h0, h1 = (rand, midden) if a < 0 else (midden, rand)
        b.plaat([(a, 0, z + h0 - 0.06), (c, 0, z + h1 - 0.06), (c, 0, z + h1), (a, 0, z + h0)], "verf", WIT, fijn=False)
        for f in np.linspace(0.05, 0.92, 11):
            q = [(a, 0, z + h0 * f), (c, 0, z + h1 * f), (c, 0, z + h1 * f + 0.012), (a, 0, z + h0 * f + 0.012)]
            b.plaat(q, "verf", t)
    for x in np.arange(-half + 0.1, half, 0.16):
        h = midden + (rand - midden) * abs(x) / half - 0.05
        b.plaat([(x, 0, z), (x + 0.012, 0, z), (x + 0.012, 0, z + h), (x, 0, z + h)], "verf", t)
    b.dicht([(-half, 0), (half, 0)], 0.15)


def bank(s, u, v, langs):
    """lage houten bank langs de baan"""
    b = s.anders(u, v, 0 if langs else 90)
    hout, poot = b.tint("hout", (0.30, 0.20, 0.11)), b.tint("verf", STAAL)
    b.blok(-0.2, -0.8, 0.42, 0.4, 1.6, 0.05, "hout", hout)
    for y in (-0.6, 0.55):
        b.blok(-0.17, y, 0, 0.34, 0.05, 0.42, "verf", poot)
    b.dicht([(0, -0.8), (0, 0.8)], 0.2)


def padelbaan(s, u, v, z):
    """20 bij 10 meter, met een kooi van staal: hoog op de kop, lager in het midden van de zijkant"""
    b = s.anders(u, v, 0.8)
    for y in (-6.95, 6.95):
        b.lijn((-5, y), (5, y), 0.05, z)
    b.lijn((0, -7.15), (0, 7.15), 0.05, z)
    net(b, 5.0, 0.92, 0.88, z)
    zw = (0.03, 0.035, 0.035)
    for k in (-1, 1):
        b.hek((-5, 10 * k), (5, 10 * k), 4.0, zw, 2.0, 0.1)
        for a, c in ((-10, -1.2), (1.2, 10)):  # in het midden zit aan elke kant de ingang
            b.hek((5 * k, a), (5 * k, c), 4.0 if abs(a) > 9 and a < 0 or c > 9 else 3.0, zw, 2.2, 0.1)
        for y in (-5.0, 5.0):
            mast(b, 5.35 * k, y, 6.0, (0, y))
    # de blauwe matten naast de ingang
    for k in (-1, 1):
        b.rechthoek(5.35 if k > 0 else -7.1, -4.0, 1.75, 8.0, z + 0.004, "stuc", b.tint("stuc", (0.05, 0.09, 0.27)))


def korf(s, u, v, z):
    """paal van drie en een halve meter met een gele korf"""
    s.blok(u - 0.03, v - 0.03, z, 0.06, 0.06, 3.5, "verf", s.tint("verf", (0.5, 0.5, 0.5)))
    geel = s.tint("verf", (0.75, 0.50, 0.03))
    h = np.radians(np.arange(0, 361, 45))
    P = np.c_[u + 0.23 + 0.2 * np.cos(h), v + 0.2 * np.sin(h)]
    for a, c in zip(P, P[1:]):
        s.plaat([(*a, z + 3.25), (*c, z + 3.25), (*c, z + 3.5), (*a, z + 3.5)], "verf", geel, fijn=False)
    s.dicht([(u, v)], 0.2)


def doel(s, u, v, kant, z, b=7.32, h=2.44, diep=1.9):
    """voetbaldoel; kant = -1 als het net naar min u hangt"""
    w = s.tint("verf", (0.80, 0.80, 0.80))
    for y in (v - b / 2 - 0.12, v + b / 2):
        s.blok(u - 0.06, y, 0, 0.12, 0.12, h + 0.12, "verf", w)
    s.blok(u - 0.06, v - b / 2, h, 0.12, b, 0.12, "verf", w)
    g = s.tint("verf", (0.55, 0.55, 0.55))
    x = u + kant * diep
    for f in np.linspace(0, 1, 12):  # het net loopt schuin af naar achteren
        zf, xf = z + h * (1 - f), u + (x - u) * (0.35 + 0.65 * f)
        s.plaat(
            [(xf, v - b / 2, zf), (xf, v + b / 2, zf), (xf, v + b / 2, zf + 0.02), (xf, v - b / 2, zf + 0.02)],
            "verf",
            g,
        )
        for y in (v - b / 2, v + b / 2):
            s.plaat([(u, y, zf), (xf, y, zf), (xf, y, zf + 0.02), (u, y, zf + 0.02)], "verf", g)
    xt = u + (x - u) * 0.35
    for y in np.linspace(v - b / 2, v + b / 2, 37):
        s.plaat([(x, y, z), (x, y + 0.02, z), (xt, y + 0.02, z + h), (xt, y, z + h)], "verf", g)
    s.dicht([(u, v - b / 2), (u, v - b / 2 + 0.01)], 0.15)
    s.dicht([(u, v + b / 2), (u, v + b / 2 + 0.01)], 0.15)
    s.dicht([(x, v - b / 2), (x, v + b / 2)], 0.15)


def voetbalveld(s, u, v, z, lang=100.0, breed=64.0, gras=True):
    b = s.anders(u, v, 0.6)
    L, B = lang / 2, breed / 2
    strepen = [((-L, y), (L, y)) for y in (-B, B)] + [((x, -B), (x, B)) for x in (-L, 0, L)]
    for k in (-1, 1):
        for diep, half in ((16.5, 20.16), (5.5, 9.16)):
            x = k * (L - diep)
            strepen += [((x, -half), (x, half)), ((x, -half), (k * L, -half)), ((x, half), (k * L, half))]
        m = k * (L - 11)
        a = np.degrees(np.arccos(5.5 / 9.15))
        b.boog((m, 0), 9.15, (180 if k > 0 else 0) - a, (180 if k > 0 else 0) + a, 0.1, z)
        doel(b, k * L, 0, k, z)
    for p, q in strepen:
        b.lijn(p, q, 0.1, z)
    b.boog((0, 0), 9.15, 0, 360, 0.1, z)
    if not gras:
        return
    # op de lijn is het gras plat, anders verdwijnt de verf tussen de sprieten
    plat = [LineString([b.p(*p), b.p(*q)]).buffer(0.25) for p, q in strepen]
    plat += [Point(b.p(0, 0)).buffer(9.4).difference(Point(b.p(0, 0)).buffer(8.9))]
    s.g["rast"](plat, s.g["CODE"]["plein"], s.g["SO"])


def tribune(s, u, v, b, d):
    """overdekte staantribune met een rood dak; de open kant kijkt naar +v"""
    t, p = s.tint("verf", (0.42, 0.42, 0.40)), s.tint("rabat", (0.30, 0.30, 0.28))
    s.blok(u, v, 0, b, 0.1, 2.7, "rabat", p)
    for x in (u, u + b - 0.1):
        s.blok(x, v, 0, 0.1, d * 0.8, 2.7, "rabat", p)
    for i in range(3):
        s.blok(u + 0.1, v + 0.1 + i * 0.8, 0, b - 0.2, 0.8, 0.6 - i * 0.2, "beton", (1, 1, 1))
    for x in np.linspace(u + 0.1, u + b - 0.2, 6):
        s.blok(x, v + d - 0.6, 0, 0.1, 0.1, 3.0, "verf", t)
    rood = s.tint("golfplaat", (0.33, 0.075, 0.045))
    P = [(u - 0.3, v - 0.3, 2.65), (u + b + 0.3, v - 0.3, 2.65), (u + b + 0.3, v + d, 3.25), (u - 0.3, v + d, 3.25)]
    s.plaat(P, "golfplaat", rood, fijn=False)
    s.blok(u - 0.3, v + d - 0.04, 3.1, b + 0.6, 0.05, 0.2, "verf", (1.1, 1.1, 1.1))
    s.dicht([(u, v), (u + b, v), (u + b, v + d - 0.5), (u, v + d - 0.5)])


def pannaveld(s, u, v, z):
    """klein kunstgrasveldje naast het grote"""
    b = s.anders(u, v, 1.2)
    for p, q in (
        ((-6, -10.4), (6, -10.4)),
        ((-6, 10.4), (6, 10.4)),
        ((-6, -10.4), (-6, 10.4)),
        ((6, -10.4), (6, 10.4)),
    ):
        b.lijn(p, q, 0.08, z)
        b.hek(p, q, 1.0, (0.5, 0.5, 0.5), draad=0.2, dicht=abs(p[0] - q[0]) < 1)
    b.lijn((-6, 0), (6, 0), 0.08, z)
    b.boog((0, 0), 1.8, 0, 360, 0.08, z)


def leg(g):
    """zet alles neer; g = de namen van tuin.py"""
    s = Stelsel(g, *NUL, 18.78)
    z = g["ZS"]["plein"] + 0.012
    for u, v, langs in TENNIS:
        tennisbaan(s, u, v, langs, z)
    # hekken om de gravelbanen, met een opening bij het pad in het midden
    for a, b in (
        ((-34.0, 32.8), (0.7, 32.2)),
        ((-34.0, 32.8), (-34.8, -4.4)),
        ((-34.8, -4.4), (0.0, -5.0)),
        ((0.7, 32.2), (0.2, 6.0)),
        ((0.2, 4.6), (0.0, -5.0)),
        ((-34.9, -6.5), (-0.1, -7.1)),
        ((-34.9, -6.5), (-36.0, -43.9)),
        ((-36.0, -43.9), (-1.0, -44.5)),
        ((-0.1, -7.1), (-0.4, -24.0)),
        ((-0.4, -25.4), (-1.0, -44.5)),
        ((2.3, -9.2), (39.8, -9.8)),
        ((2.3, -9.2), (2.1, -23.0)),
        ((2.1, -24.4), (1.7, -44.5)),
        ((1.7, -44.5), (39.2, -44.8)),
        ((39.8, -9.8), (39.2, -44.8)),
    ):
        s.hek(a, b, 3.0)
    for u, v, wat in (
        (-35.0, 33.1, (-25, 13)),
        (0.9, 32.6, (-9, 13)),
        (-35.2, -5.4, (-25, 13)),
        (-0.4, -5.9, (-9, -25)),
        (-36.4, -44.3, (-25, -25)),
        (-1.2, -44.9, (-9, -25)),
        (1.4, -44.9, (21, -34)),
        (39.6, -45.2, (21, -34)),
        (40.1, -9.4, (21, -19)),
        (2.0, -8.8, (21, -19)),
    ):
        mast(s, u, v, 9.0, wat)
    for u, v, langs in (
        (-34.0, 16.6, 1),
        (-34.0, 12.6, 1),
        (-0.4, 18, 1),
        (-0.4, 11, 1),
        (-34.9, -22.2, 1),
        (-35, -26.2, 1),
    ):
        bank(s, u, v, langs)
    for u, v in ((17.8, -13.3), (25.7, -13.2), (15.6, -39.9), (24.0, -39.9)):
        bank(s, u, v, 0)
    for u, v in PADELS:
        padelbaan(s, u, v, z)
    # korfbal: een veld met lijnen en twee oefenvakken
    k = s.anders(-29.4, -138.4, 1.6)
    for a, b in (
        ((-20, -10), (20, -10)),
        ((-20, 10), (20, 10)),
        ((-20, -10), (-20, 10)),
        ((20, -10), (20, 10)),
        ((0, -10), (0, 10)),
    ):
        k.lijn(a, b, 0.05, z)
    for u in (-13.3, 13.3):
        h = np.linspace(0, 2 * np.pi, 20)[:-1]
        P = [(u + 2.5 * np.sign(np.cos(a)) * 0.6 + 2.5 * np.cos(a), 2.5 * np.sin(a)) for a in h]
        k.vlak(P, z - 0.004, "stuc", k.tint("stuc", (0.36, 0.24, 0.07)))
        korf(k, u, 0, z)
    k = s.anders(-32.1, -181.3, 1.6)
    for a, b in (
        ((-30, -20.5), (30, -20.5)),
        ((-30, 20.5), (30, 20.5)),
        ((-30, -20.5), (-30, 20.5)),
        ((30, -20.5), (30, 20.5)),
        ((-30, 10), (30, 10)),
        ((-10, -20.5), (-10, 20.5)),
        ((10, -20.5), (10, 20.5)),
        ((-30, 0), (-10, 0)),
    ):
        k.lijn(a, b, 0.05, z)
    for u in (-20, 20):
        for v in (-9, 13):
            k.boog((u, v), 2.5, 0, 360, 0.05, z)
            korf(k, u, v, z)
    for a, b in (
        ((-65.4, -121.0), (0.8, -122.8)),
        ((-66.2, -157.4), (-0.4, -159.4)),
        ((-67.6, -203.6), (-1.6, -205.6)),
        ((-65.4, -121.0), (-66.2, -157.4)),
        ((0.8, -122.8), (-0.1, -157.0)),
        ((-66.3, -159.6), (-67.6, -203.6)),
        ((-0.5, -162.0), (-1.6, -205.6)),
    ):
        s.hek(a, b, 1.1, draad=0.2)
    for u, v, wat in (
        (-47, -154.5, (-46, -138)),
        (-17.0, -155.6, (-17, -138)),
        (-48.5, -203.4, (-45, -181)),
        (-18.5, -204.4, (-18, -181)),
    ):
        mast(s, u, v, 11.0, wat)
    # voetbal: het hoofdveld en het oefenveld
    zg = g["ZS"]["groen"] + 0.012
    voetbalveld(s, -77.6, 79.4, zg)
    for u, v, kant in ((-137.8, 0.0, -1), (-46.0, -1.0, 1)):
        doel(s, u, v, kant, zg)
    s.hek((-130.5, 40.6), (-86.0, 39.0), 1.1, (0.5, 0.5, 0.5), draad=0.2)
    s.hek((-63.0, 38.9), (-22.0, 39.0), 1.1, (0.5, 0.5, 0.5), draad=0.2)
    voetbalveld(s, -80.1, 156.2, z, gras=False)
    pannaveld(s, -18.4, 141.2, z)
    tribune(s, -92.6, 115.2, 24.0, 5.2)
    for u, v in ((-97.5, 195.7), (-62.5, 195.2), (-28.0, 194.7), (-99.0, 119.6), (-63.0, 119.0), (-29.5, 118.0)):
        mast(s, u, v, 15.0, (u, 156))
    for a, b in (
        ((-133.6, 193.6), (-25.2, 192.6)),
        ((-133.6, 193.6), (-135.4, 119.8)),
        ((-25.2, 192.6), (-26.2, 152.6)),
    ):
        s.hek(a, b, 1.1, (0.5, 0.5, 0.5), draad=0.2)
    for u in (-110.6, -75.4, -41.0):
        mast(s, u, 40.5 if u < -100 else 39.4, 15.0, (u, 80))
