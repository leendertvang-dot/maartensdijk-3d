"""Wat er op platte daken ligt: velden zonnepanelen en lichtkoepels, op de plek van de luchtfoto.

De koepels leest dakfoto.py zelf uit de foto. De velden met panelen zijn met een raster op de foto nagemeten, want op een
donker dak zijn ze niet betrouwbaar te herkennen.
"""

import math

import numpy as np
from shapely.geometry import Point

# midden van het raster, richting van de lange kant in graden, en per veld:
# (langs, dwars, lengte, breedte, aantal langs, aantal dwars, draaiing)
ZON = (
    ((-768.24, -134.09), 65.56, ((-35.2, 7.3, 12.0, 24.0, 7, 22, 23.0),)),
    (
        (-280.05, -215.44),
        -28.43,
        (
            (-18.8, 7.4, 15.2, 2.3, 9, 2, 9.5),
            (-2.0, 10.2, 17.0, 2.3, 10, 2, 9.5),
            (-16.3, -6.9, 15.3, 3.4, 9, 3, 9.5),
            (-0.7, -4.6, 15.3, 3.4, 9, 3, 9.5),
            (18.2, 5.8, 5.2, 14.0, 3, 13, 9.5),
            (18.2, -14.8, 7.2, 9.5, 4, 9, 9.5),
        ),
    ),
    (
        (-1278.87, 133.32),
        -21.57,
        tuple((x, y, 3.9, 1.8, 3, 1, 21.0) for x, y in ((2.2, 6.7), (8.9, 7.0), (16.5, 6.8), (24.0, 6.9)))
        + tuple((x, y, 2.5, 1.8, 2, 1, 23.0) for x, y in ((-10.7, -8.0), (-10.5, -15.3), (-10.4, -21.0))),
    ),
    (
        (-1253.23, 103.93),
        43.19,
        tuple(
            (x, y, 3.6, 1.8, 3, 1, -45.0)
            for x, y in (
                (-31.3, -0.8),
                (-23.3, 1.5),
                (-16.0, 2.3),
                (-8.2, 2.2),
                (5.2, -2.1),
                (13.3, -2.6),
                (21.3, -2.2),
                (29.0, 0.3),
            )
        ),
    ),
    (
        (-1126.61, 319.92),
        -21.47,
        ((-6.1, 7.3, 8.7, 4.6, 5, 4, 0), (-6.1, 0.5, 8.7, 3.0, 5, 3, 0), (-6.1, -7.3, 8.7, 2.8, 5, 3, 0)),
    ),
    (
        (-1186.61, -683.34),
        -20.57,
        tuple(
            (x, y, n * 1.68, 1.1, n, 1, 0)
            for x, y, n in (
                (5.8, -4.45, 7),
                (4.1, -6.1, 5),
                (10.8, -6.1, 1),
                (5.8, -7.8, 7),
                (3.2, -2.7, 2),
                (9.1, -2.7, 3),
                (6.5, -0.9, 2),
                (10.8, -0.9, 1),
                (6.5, 0.8, 2),
            )
        ),
    ),
    (
        (-1117.32, 343.61),
        -21.72,
        tuple((-5.7, y, 9.0, 1.2, 5, 1, 0) for y in (1.6, 0.15, -1.35)) + ((1.5, 0.6, 4.6, 7.0, 4, 4, 0),),
    ),
    ((-1366.35, -77.44), 67.85, ((-9.6, 0.2, 7.9, 10.7, 6, 6, 0), (-5.0, 1.1, 1.3, 8.9, 1, 5, 0))),
    (
        (-1115.08, -589.76),
        -19.71,
        (
            (-3.9, -4.0, 8.9, 9.0, 5, 8, 0),
            (-1.4, 7.0, 5.0, 1.9, 3, 2, 0),
            (5.0, 7.0, 6.8, 1.9, 4, 2, 0),
            (-2.5, 5.2, 7.2, 1.7, 4, 2, 0),
            (5.0, 5.2, 6.8, 1.7, 4, 2, 0),
            (1.6, 2.6, 13.6, 1.8, 8, 2, 0),
            (6.1, -0.9, 4.3, 1.8, 3, 2, 0),
            (7.2, -2.8, 2.1, 1.7, 1, 2, 0),
        ),
    ),
    (
        (-1232.36, 150.17),
        68.86,
        ((-5.4, 2.6, 1.15, 8.2, 1, 5, 0), (3.6, -1.8, 1.15, 6.6, 1, 4, 0))
        + tuple((-3.9 + 1.5 * i, 0.8, 1.15, 11.7, 1, 7, 0) for i in range(5)),
    ),
    (
        (-1093.07, -259.08),
        70.51,
        ((8.7, 21.3, 27.5, 5.4, 21, 3, 0), (28.5, 9.0, 5.0, 9.3, 3, 8, 0), (29.8, 16.0, 2.3, 3.0, 2, 2, 0)),
    ),
    ((-1193.85, 152.1), 68.5, ((-38.6, 3.3, 16.8, 7.0, 10, 6, 0),)),
)


# fmt: off
# de grote school, afgelezen op een foto van 68 bij 68 meter in 800 bij 800 punten: breedte in meters en de knikken
KANALEN = (
    (0.45, (500, 350), (455, 492), (416, 625), (355, 795)), (0.35, (215, 452), (335, 490), (445, 513)), (0.35, (345, 484), (335, 508)),
    (0.4, (118, 300), (140, 225), (262, 155), (290, 80), (358, 72)), (0.4, (265, 155), (315, 176)), (0.4, (575, 200), (520, 330)),
    (0.35, (10, 388), (18, 371), (138, 408)), (0.6, (60, 326), (57, 362), (150, 382)), (0.6, (98, 262), (95, 300), (142, 325), (140, 372)),
    (0.7, (452, 295), (410, 385), (405, 412)), (0.8, (458, 300), (510, 318), (500, 370), (447, 485)), (0.7, (385, 448), (440, 468)),
)
KASTEN = (((150, 385), (225, 402), 2.0, 1.1), ((225, 402), (280, 424), 2.6, 1.7), ((478, 340), (458, 405), 2.7, 1.7), ((458, 405), (445, 458), 2.0, 1.1))
STROKEN = (((330, 38), (514, 100)), ((288, 150), (472, 214)))
# fmt: on
SCHADUW = np.array((0.445, 0.44, 0.435))  # gewoon dakleer, voor daken die op de foto in de schaduw liggen


def kleur(daken, p, q):
    """kleur van dakvlak q van pand p op de luchtfoto"""
    for x, y, *k in daken.get(str(p.id)[-6:], {}).get("plat", ()):
        if abs(x - q.m[0]) + abs(y - q.m[1]) < 0.3:
            return np.array(k)
    return SCHADUW


def buizen(BK, LI, dak):
    """luchtkanalen, luchtkasten en lichtstroken op het dak van de grote school"""
    zink, laag = (0.62, 0.64, 0.66), LI["stuc"]
    plek = lambda P: [np.array([-1085 + (x - 400) * 0.085, -268 - (y - 400) * 0.085]) for x, y in P]

    def balk(a, b, breed, onder, hoog, tint):
        q = dak(*((a + b) / 2))
        l = float(np.hypot(*(b - a)))
        if q is None or l < 0.2:
            return
        t = (b - a) / l
        n = np.array([-t[1], t[0]])
        z = float(q.m[2]) + onder
        BK.doos((*(a - n * breed / 2 - t * breed / 3), z), t * (l + breed / 1.5), n * breed, hoog, laag, tint)

    for breed, *P in KANALEN:
        P = plek(P)
        for a, b in zip(P, P[1:]):
            m = max(1, round(float(np.hypot(*(b - a))) / 9))  # in stukken, het dak ligt niet overal even hoog
            for i in range(m):
                balk(a + (b - a) * i / m, a + (b - a) * (i + 1) / m, breed, 0.18, min(0.9, breed), zink)
    for a, b, breed, hoog in KASTEN:
        a, b = plek((a, b))
        balk(a, b, breed, 0.1, hoog, (0.55, 0.56, 0.56))
    for a, b in STROKEN:
        a, b = plek((a, b))
        balk(a, b, 1.5, 0.0, 0.55, (0.30, 0.34, 0.37))
        balk(a, b, 1.1, 0.55, 0.12, (0.75, 0.80, 0.84))


def maak(BK, LI, PN, FA, RAAM, DAKEN):
    vlak = [q for q in FA if q.pitch < 14 and q.a > 12]

    def dak(x, y):
        """hoogste platte dakvlak onder dit punt"""
        z = [q for q in vlak if q.poly.distance(Point(x, y)) < 0.05]
        return max(z, key=lambda q: q.m[2]) if z else None

    la, cel = RAAM["dak"]
    staal = LI["stuc"]
    n = k_ = 0
    for c, graden, velden in ZON:
        for u, v, l, b, nl, nb, draai in velden:
            r = math.radians(graden)
            m = np.array(c) + (u * math.cos(r) - v * math.sin(r), u * math.sin(r) + v * math.cos(r))
            r += math.radians(draai)
            e, f = np.array([math.cos(r), math.sin(r)]), np.array([-math.sin(r), math.cos(r)])
            if f[1] < 0:  # de lage kant naar het zuiden
                e, f = -e, -f
            stap, op = b / nb, (0.75 if nb == 1 and draai else 0.16)
            for j in range(nb):
                for i in range(nl):
                    p = m + e * ((i + 0.5) / nl - 0.5) * l + f * ((j + 0.5) / nb - 0.5) * b
                    q = dak(*p)
                    if q is None:
                        continue
                    z, h, d = float(q.m[2]) + 0.10, e * (l / nl / 2 - 0.02), f * (stap / 2 - 0.03)
                    P = ((*(p - h - d), z), (*(p + h - d), z), (*(p + h + d), z + op), (*(p - h + d), z + op))
                    w, t = 2 * np.hypot(*h), 2 * np.hypot(*d)
                    uv = ((0, 0), (w, 0), (w, t), (0, t))
                    BK.quad(P, uv, la, (0.12, 0.13, 0.16), par=(w, t), cel=cel)
                    A = (
                        (*(p + h + d), z - 0.1),
                        (*(p - h + d), z - 0.1),
                        (*(p - h + d), z + op),
                        (*(p + h + d), z + op),
                    )
                    BK.quad(A, uv, staal, (0.35, 0.36, 0.37))  # achterkant
                    n += 1
    for p in PN:
        for x, y, w, l, g in DAKEN.get(str(p.id)[-6:], {}).get("koepel", ()):
            q = dak(x, y)
            if q is None:
                continue
            a = np.array([math.cos(math.radians(g)), math.sin(math.radians(g))])
            b = np.array([-a[1], a[0]])
            o = np.array([x, y]) - a * w / 2 - b * l / 2
            z = float(q.m[2])
            BK.doos((*o, z), a * w, b * l, 0.22, staal, (0.72, 0.73, 0.73), faces="nesw")
            R = [np.array([x, y]) + a * i * w / 2 + b * j * l / 2 for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            top = [np.array([x, y]) + (s - (x, y)) * 0.6 for s in R]
            for i in range(4):
                s, t, s1, t1 = R[i], R[(i + 1) % 4], top[i], top[(i + 1) % 4]
                BK.quad(
                    ((*s, z + 0.22), (*t, z + 0.22), (*t1, z + 0.4), (*s1, z + 0.4)),
                    ((0, 0), (1, 0), (1, 0.4), (0, 0.4)),
                    staal,
                    (1.0, 1.02, 1.03),
                )
            BK.quad([(*s, z + 0.4) for s in top], ((0, 0), (1, 0), (1, 1), (0, 1)), staal, (1.05, 1.07, 1.08))
            k_ += 1
    buizen(BK, LI, dak)
    print("panelen op platte daken", n, "lichtkoepels", k_)
