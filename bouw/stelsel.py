"""Een gedraaid assenstelsel voor een terrein dat scheef op het noorden ligt: u = dwars, v = in de lengte, in meters.

sportpark.py en volkstuin.py meten daarin wat er op de luchtfoto staat en zetten het hiermee in de wereld.
"""

import math

import numpy as np
from shapely.geometry import LineString, Point, Polygon


class Stelsel:
    def __init__(s, g, x, y, graden):
        """g = de namen van tuin.py; (x, y) = nulpunt; graden = richting van de v-as, 0 = noord, 90 = oost"""
        a = math.radians(graden)
        s.o, s.V = np.array([x, y], float), np.array([math.sin(a), math.cos(a)])
        s.U = np.array([s.V[1], -s.V[0]])
        s.B, s.LI, s.g = g["BK"], g["LI"], g

    def p(s, u, v):
        return s.o + s.U * u + s.V * v

    def anders(s, u, v, graden=0.0):
        """zelfde stelsel met een ander nulpunt en eventueel iets gedraaid"""
        n = object.__new__(Stelsel)
        n.__dict__.update(s.__dict__)
        n.o = s.p(u, v)
        a = math.atan2(s.V[0], s.V[1]) + math.radians(graden)
        n.V = np.array([math.sin(a), math.cos(a)])
        n.U = np.array([n.V[1], -n.V[0]])
        return n

    def tint(s, laag, kleur):
        """tint waarmee een laag deze echte kleur krijgt"""
        return tuple(np.clip(np.array(kleur) / np.array(s.g["TM"][laag]), 0, 2))

    def vlak(s, hoeken, z, laag, tint):
        """plat stuk grond; hoeken in (u, v)"""
        q = Polygon([s.p(*h) for h in hoeken])
        s.g["leg"](q, z, laag, tint, math.atan2(s.U[1], s.U[0]))

    def rechthoek(s, u, v, du, dv, z, laag, tint):
        s.vlak([(u, v), (u + du, v), (u + du, v + dv), (u, v + dv)], z, laag, tint)

    def blok(s, u, v, z, du, dv, dz, laag, tint, faces="tnesw", ao=1.0):
        """doos met de hoek op (u, v, z)"""
        s.B.doos((*s.p(u, v), z), s.U * du, s.V * dv, dz, s.LI[laag], tint, faces=faces, ao=ao)

    def plaat(s, P, laag, tint, n=None, fijn=True, ao=1.0):
        """vierhoek of driehoek door punten (u, v, z), van twee kanten te zien; fijn = alleen dichtbij"""
        W = np.array([(*s.p(a, b), z) for a, b, z in P])
        m = np.cross(W[1] - W[0], W[2] - W[0])
        m = m / (np.linalg.norm(m) + 1e-9)
        uv = [(0, 0), (1, 0), (1, 1), (0, 1)][: len(P)]
        for teken, vlakken in ((1, [[0, 1, 2], [0, 2, 3]]), (-1, [[0, 2, 1], [0, 3, 2]])):
            s.B.poly(W, vlakken[: len(P) - 2], m * teken, uv, s.LI[laag], tint, ao=[ao] * len(P), fijn=fijn)

    def lijn(s, a, b, breed, z, tint=(1.45, 1.45, 1.5), laag="stuc"):
        """geverfde lijn van a naar b, het hart in (u, v)"""
        a, b = np.array(a, float), np.array(b, float)
        d = (b - a) / np.hypot(*(b - a))
        n = np.array([-d[1], d[0]]) * breed / 2
        q = [a - n, b - n, b + n, a + n]
        l = float(np.hypot(*(b - a)))
        s.B.poly(
            [(*s.p(*h), z) for h in q],
            [[0, 1, 2], [0, 2, 3]],
            (0, 0, 1),
            [(0, 0), (l, 0), (l, breed), (0, breed)],
            s.LI[laag],
            tint,
        )

    def boog(s, m, r, van, tot, breed, z, **k):
        """deel van een cirkel, hoeken in graden vanaf de u-as"""
        n = max(4, int((tot - van) / 9))
        h = np.radians(np.linspace(van, tot, n + 1))
        P = np.c_[m[0] + r * np.cos(h), m[1] + r * np.sin(h)]
        for a, b in zip(P, P[1:]):
            s.lijn(a, b, breed, z, **k)

    def dicht(s, hoeken, ruim=0.0):
        """hier kun je niet doorheen lopen"""
        q = [s.p(*h) for h in hoeken]
        vorm = Point(q[0]) if len(q) == 1 else LineString(q) if len(q) == 2 else Polygon(q)
        s.g["rast"]([vorm.buffer(max(ruim, 0.01), cap_style=2 if len(q) == 2 else 1)], 1, s.g["COL"])

    def hek(s, a, b, h, kleur=(0.10, 0.16, 0.13), vak=3.0, draad=0.16, dicht=True):
        """hekwerk van gaas: palen, drie buizen, en dichtbij ook de draden"""
        a, b = np.array(a, float), np.array(b, float)
        l = float(np.hypot(*(b - a)))
        d, n = (b - a) / l, max(1, round(l / vak))
        t = s.tint("verf", kleur)
        W = s.U * d[0] + s.V * d[1]
        N = np.array([W[1], -W[0]])
        for i in range(n + 1):
            q = s.p(*(a + d * l * i / n))
            s.B.doos((*(q - W * 0.03 - N * 0.03), 0), W * 0.06, N * 0.06, h, s.LI["verf"], t, faces="tnesw")
        A = s.p(*a)
        for z in (0.06, h / 2, h - 0.05):
            s.B.doos((*(A - N * 0.02), z), W * l, N * 0.04, 0.04, s.LI["verf"], t, faces="tns")
        for z in np.arange(0.06 + draad, h - 0.06, draad):
            s.plaat([(*a, z), (*b, z), (*b, z + 0.009), (*a, z + 0.009)], "verf", t)
        for x in np.arange(draad, l, draad * 2):
            q = a + d * x
            s.plaat([(*q, 0.06), (*(q + d * 0.009), 0.06), (*(q + d * 0.009), h), (*q, h)], "verf", t)
        if dicht:
            s.dicht([a, b], 0.15)
