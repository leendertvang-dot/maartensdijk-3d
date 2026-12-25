"""Plekken om naartoe te springen en de route voor het startscherm."""

from paden import *
import json, sys
from straatpunt import S, punt
from shapely.geometry import Point
from shapely.ops import linemerge
import numpy as np, math
from straatpunt import D
from shapely.geometry import Polygon, LineString
from shapely.ops import unary_union

W_ = [
    Polygon(np.array(q[0], float) / 100).buffer(0)
    for (f, *_), t, c in D["bgt"]["wegdeel"]
    if f == "rijbaan lokale weg"
    for q in ([c] if t == "Polygon" else c)
]


def rij(x, y):
    g = unary_union(
        [w for w in W_ if w.bounds[0] <= x <= w.bounds[2] and w.bounds[1] < y + 16 and w.bounds[3] > y - 16]
    ).intersection(LineString([(x, y - 16), (x, y + 16)]))
    q = [k for k in (g.geoms if hasattr(g, "geoms") else [g]) if k.length > 2.2]
    if not q:
        return y
    k = min(q, key=lambda k: abs(k.centroid.y - y + 4))
    return k.centroid.y


def bij(n, x, kijk, zij=0.0, laag=True):
    c = []
    for l in S[n]:
        if l.bounds[0] <= x <= l.bounds[2]:
            b = min(np.linspace(0, l.length, 400), key=lambda s: abs(l.interpolate(s).x - x))
            q = l.interpolate(b)
            c.append((q.y, q.x))
    y, x_ = (min if laag else max)(c)
    y = rij(x, y) if laag else y
    return [round(x_, 1), round(y + zij, 1), kijk]


P = [
    ("De laan", "Dorpsweg", [-20.5, -6.0, 268.6]),
    ("Boerderij", "Dorpsweg", [-45.6, -2.4, 336.6]),
    ("Dorpskerk", "Dorpsweg", bij("Dorpsweg", -977, 120)),
    ("Viaduct A27", "Dorpsweg", bij("Dorpsweg", -1062, 268)),
    ("Tolakkerweg", "rotonde", [-1342.6, 70.5, 212]),
    ("Maertensplein", "winkels", [-572, -302, 14]),
    ("Molenweg", "", punt("Molenweg", 0.35)),
    ("Nachtegaallaan", "", punt("Nachtegaallaan", 0.6)),
    ("Sint-Maartenskerk", "Pr. Marijkelaan", [-752, -316, 315]),
    ("De Vierstee", "sport en cultuur", [-742, -168, 318]),
    ("Voetbalveld", "Kingschool", [-853.5, -268, 0]),
    ("Bovenkruier", "", punt("Bovenkruier", 0.42, 0, 0)),
    ("Melkweg", "park", punt("Melkweg", 0.4)),
    ("Tuinlaan", "", punt("Tuinlaan", 0.5)),
    ("Weilanden", "noordkant", [-624, 175, 200]),
    ("Oprit A27", "Bilthoven", [-1705.6, -1622.7, 13]),
    ("Hooiland", "balen", [-64.5, -159, 18]),
    ("Het erf", "machines", [-23.2, 145.2, 77]),
]
r = [bij("Dorpsweg", x, 0)[:2] for x in np.arange(96, -168, -8.0)]
json.dump(
    dict(plekken=[dict(naam=a, sub=b, x=p[0], y=p[1], k=p[2]) for a, b, p in P], route=r),
    open(SITE + "/plekken.json", "w"),
    ensure_ascii=False,
    separators=(",", ":"),
)
print(len(P), "plekken, route", len(r), r[:3], r[-2:])
print(" ".join("%s,%s,%s,2" % tuple(p) for a, b, p in P))
