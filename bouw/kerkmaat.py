"""Maten van de Dorpskerk: plattegrond en dakvlakken.

3D BAG kent de kerk als een puntenwolk met vlakken erdoor. De muren staan daar goed op de kaart, maar de toren kreeg scheve hoeken
en het koor een grillig dak. Hier staan daarom de maten van de muren, met strakke daken op de hoogten uit 3D BAG.

Kerkmaat: s loopt langs de as van de kerk van west naar oost, t dwars erop van zuid naar noord, in meters. Het nulpunt is de
zuidwesthoek van de toren. wereld() rekent om naar de coordinaten van het dorp.
"""

import math

import numpy as np
from shapely.geometry import Polygon, box

PAND = "660351"  # laatste zes cijfers van het BAG-nummer
_H = math.radians(10.0)
U = np.array([math.cos(_H), math.sin(_H)])
V = np.array([-math.sin(_H), math.cos(_H)])
NUL = np.array([-955.66, -5.72])

TOREN = 4.98  # breedte en diepte
ROMP = 18.2  # bovenkant metselwerk van de toren
SPITS = 32.05  # punt van de leien
SPITSMIDDEN = (2.49, 2.43)
SPITSBREED = 2.03  # halve breedte van de spits aan de voet
KLOKHOOGTE = 19.72  # midden van de wijzerplaten
KLOKUIT = 2.06  # afstand van de wijzerplaten tot het hart van de spits; er hangt er een aan de oostkant en een aan de westkant
TRAP = (1.77, 3.0, -1.12)  # traptorentje tegen de zuidkant: van s, tot s, uitstek in t
TRAPDAK = (9.2, 0.85)  # hoogte tegen de toren, helling

NOK = 12.5
GOOT = 6.34
MIDDEN = 2.68  # hier ligt de nok in t
SCHIP = (3.0, 22.75, -2.42, 7.78)  # s van, s tot, t van, t tot
PORTAAL = (11.73, 13.71, 9.44)  # uitbouw aan de noordkant: s van, s tot, t tot. Het schipdak loopt eroverheen door
ARM_N = (17.38, 22.75, 10.23, 9.80)  # s van, s tot, gevel op t, nokhoogte
ARM_Z = (17.45, 22.75, -5.08, 9.80)
KOOR = (22.75, 29.97, -0.80, 6.01)
KOORNOK = 12.0
AFSCHUIN = (KOOR[3] - KOOR[2]) * (1 - math.sqrt(0.5))  # drie zijden van een achthoek


def wereld(s, t):
    return NUL + U * s + V * t


def wijzers():
    """de twee wijzerplaten: midden (x, y, z) en de richting waarin ze kijken"""
    s, t = SPITSMIDDEN
    return [[*wereld(s + r * KLOKUIT, t), KLOKHOOGTE, *(U * r)] for r in (1, -1)]


def spitshoogte(x, y):
    """hoogte van de spits boven een punt (x, y) in het dorp, 0 ernaast. Voor de schaduwkaart"""
    m = wereld(*SPITSMIDDEN)
    a = np.arange(8) * math.pi / 4 + _H
    d = np.max([(x - m[0]) * math.cos(q) + (y - m[1]) * math.sin(q) for q in a], 0) / SPITSBREED
    return np.where(d < 1, ROMP + (SPITS - ROMP) * (1 - d), 0.0)


def hoek(r):
    """richting in kerkmaat naar richting in het dorp"""
    return U * r[0] + V * r[1]


class Dak:
    """dakvlak: omtrek in kerkmaat en hoogte z = c + a s + b t"""

    def __init__(self, p, a, b, c):
        self.p = Polygon(p) if not isinstance(p, Polygon) else p
        self.z = np.array([a, b, c], float)

    def hoogte(self, s, t):
        return self.z[0] * s + self.z[1] * t + self.z[2]


def _half(z):
    """het deel van het vlak waar a s + b t + c groter dan nul is, als grote veelhoek"""
    a, b, c = z
    l = math.hypot(a, b)
    if l < 1e-9:
        return box(-99, -99, 99, 99) if c > 0 else Polygon()
    n = np.array([a, b]) / l
    m = -n * c / l
    q = np.array([-n[1], n[0]])
    return Polygon([m + q * 200, m - q * 200, m - q * 200 + n * 200, m + q * 200 + n * 200])


def koorhoeken():
    s0, s1, t0, t1 = KOOR
    a = AFSCHUIN
    return [(s0, t0), (s1 - a, t0), (s1, t0 + a), (s1, t1 - a), (s1 - a, t1), (s0, t1)]


def _dakdelen():
    s0, s1, t0, t1 = SCHIP
    h = (NOK - GOOT) / (t1 - MIDDEN)
    p0, p1, p2 = PORTAAL
    schip = [
        Dak(
            [(s0, MIDDEN), (s1, MIDDEN), (s1, t1), (p1, t1), (p1, p2), (p0, p2), (p0, t1), (s0, t1)],
            0,
            -h,
            NOK + h * MIDDEN,
        ),
        Dak([(s0, t0), (s1, t0), (s1, MIDDEN), (s0, MIDDEN)], 0, h, NOK - h * MIDDEN),
    ]
    armen = []
    for a0, a1, t, nok in (ARM_N, ARM_Z):
        m = (a0 + a1) / 2
        k = (nok - GOOT) / (a1 - m)
        x0, x1 = sorted((MIDDEN, t))
        armen.append([Dak(box(a0, x0, m, x1), k, 0, nok - k * m), Dak(box(m, x0, a1, x1), -k, 0, nok + k * m)])
    H = koorhoeken()
    k = (KOORNOK - GOOT) / ((KOOR[3] - KOOR[2]) / 2)
    alles = Polygon(H)
    vl = []
    for a, b in zip(H[:-1], H[1:]):  # helling vanaf elke muur, behalve waar het koor tegen het schip staat
        e = np.subtract(b, a) / math.hypot(*np.subtract(b, a))
        n = np.array([-e[1], e[0]])  # naar binnen
        vl.append((n[0] * k, n[1] * k, GOOT - (n @ a) * k))
    koor = []
    for i, z in enumerate(vl):
        p = alles
        for j, y in enumerate(vl):
            if i != j:
                p = p.intersection(_half(np.subtract(y, z)))
        koor.append(Dak(p, *z))
    return [schip, *armen, koor]


def dakvlakken():
    """alle dakvlakken in de vorm van 3D BAG: per vlak een lijst ringen met punten (x, y, z)"""
    delen = _dakdelen()
    toren = box(0, 0, TOREN, TOREN)
    uit = []
    for i, deel in enumerate(delen):
        for f in deel:
            p = f.p.difference(toren)
            for j, ander in enumerate(delen):
                if i == j:
                    continue
                for g in ander:
                    hoger = _half(g.z - f.z)
                    p = p.difference(g.p.intersection(hoger).buffer(1e-6, join_style=2))
            for q in p.geoms if hasattr(p, "geoms") else [p]:
                if q.area > 0.05:
                    uit.append((q.simplify(0.004), f.z))
    uit.append((toren, np.array([0, 0, ROMP])))
    a, b, c = TRAP
    uit.append((box(a, c, b, 0), np.array([0, TRAPDAK[1], TRAPDAK[0]])))
    F = []
    for p, z in uit:
        ringen = []
        for r in [p.exterior, *p.interiors]:
            q = np.array(r.coords)[:-1, :2]
            ringen.append(np.array([[*wereld(s, t), z[0] * s + z[1] * t + z[2]] for s, t in q]))
        F.append(ringen)
    return F


if __name__ == "__main__":
    for f in dakvlakken():
        print([[round(float(x), 2) for x in p] for p in f[0]])
