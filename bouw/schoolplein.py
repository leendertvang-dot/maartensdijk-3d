"""Het plein van de Kingschool: een verdiept plein met twee traptreden rondom en drie groene schuurtjes met een puntdak.

Maten uit het Actueel Hoogtebestand Nederland en de open luchtfoto (PDOK).
"""

import numpy as np
from shapely.geometry import Point, Polygon, box
from shapely.ops import unary_union

MID = np.array([-853.5, -262.0])  # middenstip van het voetbalveld
DIEP = 0.45  # zoveel ligt het plein onder de straat
TREDE = 0.3  # diepte van een traptrede; het zijn er twee
VLOER = 0.03 - DIEP
GEBIED = box(-886.5, -283.5, MID[0] + 12.8, -239.3)  # de inham aan de oostkant ligt op straathoogte
SCHUUR = [MID + p for p in ((-18.5, 11.6), (-20.4, 15.5), (-24.8, 9.7))]
RAND, KUIL, VAKKEN = None, None, []


def graaf(T):
    """haalt het plein uit de lijst met terrein T en onthoudt de vorm van de kuil"""
    global RAND, KUIL
    hier = [
        g
        for s, g, *_ in T
        if s == "plein" and g.area < 2000 and g.intersection(GEBIED).area > 0.6 * g.area and g.distance(Point(MID)) < 16
    ]
    RAND = unary_union([g.intersection(GEBIED).buffer(0.05, join_style=2) for g in hier]).buffer(-0.05, join_style=2)
    RAND = max(getattr(RAND, "geoms", [RAND]), key=lambda g: g.area)
    RAND = Polygon(RAND.exterior).simplify(0.12)
    KUIL = [RAND.buffer(-TREDE * i, join_style=2) for i in range(3)]
    over = []
    for e in T:
        if e[0] == "plein" and e[1].intersects(RAND):
            g = e[1].difference(RAND)
            if g.area > 0.05:
                over.append((e[0], g, *e[2:]))
        else:
            over.append(e)
    return over


def leg(g):
    """vloer, treden en stoeprand; g = de namen van bodem.py"""
    BK, LI, randen, vlak = g["BK"], g["LI"], g["randen"], g["leg"]
    beton = (1.02, 1.02, 0.99)
    vlak(KUIL[2], VLOER, "tegels", (0.92, 0.91, 0.88), 0.0)
    for i in (0, 1):
        vlak(KUIL[i].difference(KUIL[i + 1]), VLOER + DIEP * (2 - i) / 3, "beton", beton)
    band = RAND.buffer(0.2, join_style=2)
    vlak(band.difference(RAND), 0.085, "beton", beton)

    def wand(q, laag, hoog, naar):
        """rechtop vlak langs de rand van q; naar = -1 kijkt naar binnen"""
        for a, b, u, n, l in randen(q, 8.0):
            if naar < 0:
                a, b = b, a
            BK.quad(
                ((*a, laag), (*b, laag), (*b, hoog), (*a, hoog)),
                ((0, laag), (l, laag), (l, hoog), (0, hoog)),
                LI["beton"],
                (0.93, 0.93, 0.90),
                n=(*(n * naar), 0),
                ao=(0.62, 0.62, 0.95, 0.95),
            )

    wand(band, -0.12, 0.085, 1)
    wand(KUIL[0], VLOER - 0.05, 0.085, -1)
    wand(KUIL[1], VLOER - 0.05, VLOER + DIEP * 2 / 3, -1)
    wand(KUIL[2], VLOER - 0.1, VLOER + DIEP / 3, -1)
    for p in SCHUUR:
        schuur(BK, LI, p)


def schuur(BK, LI, p):
    """vierkant schuurtje van groene planken met een puntdak naar vier kanten; de deur kijkt naar het plein"""
    groen, donker, dak = (0.13, 0.33, 0.19), (0.07, 0.19, 0.11), (0.85, 1.75, 1.15)
    b, r, h = 1.55, 1.85, 2.0
    z = VLOER
    hoek = lambda x, y, z_: (p[0] + x, p[1] + y, z + z_)
    blok = lambda x, y, z_, dx, dy, dz, laag, tint, ao=1.0: BK.doos(
        hoek(x, y, z_), (dx, 0), (0, dy), dz, LI[laag], tint, ao=ao
    )
    blok(-b - 0.05, -b - 0.05, -0.02, 2 * b + 0.1, 2 * b + 0.1, 0.12, "beton", (0.8, 0.8, 0.78))
    blok(-b, -b, 0.1, 2 * b, 2 * b, h - 0.1, "rabat", groen, 0.92)
    for x in (-b - 0.03, b - 0.07):
        for y in (-b - 0.03, b - 0.07):
            blok(x, y, 0.1, 0.1, 0.1, h - 0.1, "verf", donker)
    # dubbele deur met lijst en klink, aan de oostkant
    blok(b, -0.80, 0.1, 0.05, 1.60, 1.84, "verf", donker)
    for y in (-0.73, 0.02):
        blok(b + 0.05, y, 0.14, 0.02, 0.71, 1.73, "hout_schutting", (0.25, 0.62, 0.36))
    blok(b + 0.07, 0.06, 1.05, 0.04, 0.12, 0.03, "beton", (0.5, 0.5, 0.5))
    # dakrand, onderkant en vier gelijke dakvlakken
    BK.doos(hoek(-r, -r, h), (2 * r, 0), (0, 2 * r), 0.1, LI["verf"], donker, faces="nesw")
    BK.quad(
        [hoek(x, y, h) for x, y in ((-r, r), (r, r), (r, -r), (-r, -r))],
        ((0, 0), (3.7, 0), (3.7, 3.7), (0, 3.7)),
        LI["rabat"],
        donker,
        n=(0, 0, -1),
        ao=(0.6,) * 4,
    )
    top, lang = np.array(hoek(0, 0, h + 0.95)), np.hypot(r, 0.85)
    H = [np.array(hoek(x, y, h + 0.1)) for x, y in ((-r, -r), (r, -r), (r, r), (-r, r))]
    for a, c in zip(H, H[1:] + H[:1]):
        n = np.cross(c - a, top - a)
        uv = [(0, 0), (2 * r, 0), (r, lang)]
        BK.poly([a, c, top], [(0, 1, 2)], n / np.linalg.norm(n), uv, LI["dakleer"], dak)


def bak(BK, LI, x, y):
    """plantenbak om een boom die in de kuil staat"""
    BK.doos((x - 0.6, y - 0.6, VLOER - 0.02), (1.2, 0), (0, 1.2), DIEP + 0.05, LI["beton"], (0.95, 0.95, 0.92), ao=0.9)
    BK.quad(
        [(x + i, y + j, 0.075) for i, j in ((-0.5, -0.5), (0.5, -0.5), (0.5, 0.5), (-0.5, 0.5))],
        ((0, 0), (1, 0), (1, 1), (0, 1)),
        LI["aarde"],
        (0.8, 0.8, 0.75),
        n=(0, 0, 1),
    )


def gegevens():
    """voor de site: rand in x en noord, en hoe het hoogteverschil loopt"""
    return dict(rand=np.round(np.array(RAND.exterior.coords)[:-1], 2).tolist(), diep=DIEP, trap=2 * TREDE)
