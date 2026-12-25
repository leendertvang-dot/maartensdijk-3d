"""Wat er veranderd is sinds de open data van de gebouwen, nagekeken op de luchtfoto.

Punten zijn een plek binnen het pand. GESLOOPT: het pand staat er niet meer. BADEN: geen schuur maar een zwembad, met de
kleur van het water of de afdekking. LEEG: er staat niets.
"""

import numpy as np
import shapely
from shapely.geometry import Point, Polygon

GRIND, PLATEN = ("grind", (0.92, 0.88, 0.80)), ("beton", (0.95, 0.94, 0.90))
GESLOOPT = {
    (-1194, 153): GRIND,  # alleen het noordelijke deel van deze hal
    (-609, -250): GRIND,
    (-1141, 297): PLATEN,
}
WATER, ZEIL, DONKER, BLAUW = (0.05, 0.22, 0.20), (0.42, 0.42, 0.39), (0.09, 0.10, 0.11), (0.12, 0.42, 0.72)
BADEN = {
    (12, -86): ZEIL,
    (374, 237): WATER,
    (-304, -684): DONKER,
    (344, 178): WATER,
    (520, 59): DONKER,
    (328, -583): ZEIL,
    (395, -137): (0.62, 0.64, 0.64),
    (-724, -38): BLAUW,
    (-1001, -157): ZEIL,
}
LEEG = ((402, -306), (-906, -316), (-736, -536), (393, -303), (-319, -452), (383, -325))


def vind(vlak, punten):
    """het punt uit de lijst dat in dit vlak ligt"""
    a, b, c, d = vlak.bounds
    for x, y in punten:
        if a - 1 < x < c + 1 and b - 1 < y < d + 1 and vlak.distance(Point(x, y)) < 1.5:
            return (x, y)
    return None


def slopen(PN, T):
    """verdwenen panden weg uit PN en de grond eronder in T"""
    for p in PN[:]:
        c = vind(p.fp, GESLOOPT)
        if c is None:
            continue
        over, staat = [], Polygon()
        if c == (-1194, 153):
            heel = shapely.union_all([q.buffer(0.06) for q in p.ps if q.distance(Point(c)) > 8]).buffer(-0.06)
            staat = max(getattr(heel, "geoms", [heel]), key=lambda q: q.area)
            over = [i for i, q in enumerate(p.ps) if q.area > 0 and staat.buffer(0.2).contains(q)]
        for g in getattr(p.fp.difference(staat.buffer(0.05)), "geoms", None) or [p.fp.difference(staat.buffer(0.05))]:
            T.append(("plein", g, *GESLOOPT[c], 0.02))
        if not over:
            PN.remove(p)
            continue
        p.F, p.ps, p.fp = [p.F[i] for i in over], [p.ps[i] for i in over], staat
        p.opp, p.c = staat.area, np.array(staat.centroid.coords[0])
        p.h, p.goot = max(f[0][:, 2].max() for f in p.F), min(f[0][:, 2].min() for f in p.F)
