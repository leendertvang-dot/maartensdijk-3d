"""Rijlijnen voor het verkeer en de eigen auto: het wegenbestand (NWB) met de echte wegbreedte uit de BGT.

python bouw/wegen.py            maakt public/data/wegen.json

wegen: [naam, soort, halve breedte in dm, begin, eind, [x, y, dx, dy, ...] in dm]; begin en eind zijn knooppunten
soort: 0 weg, 1 fietspad, 2 snelweg, 3 provinciale weg
snelweg: twee rijbanen van de A27 in de rijrichting, [x, y, hoogte, halve breedte, ...] elke tien meter
"""

import gzip
import json

import numpy as np
import shapely
from paden import *
from shapely.geometry import LineString, Polygon, shape
from shapely.ops import unary_union

D = json.load(gzip.open(BRON + "/open_data.json.gz"))
namen = json.load(open(SITE + "/dorp.json"))["namen"]
SOORT = {
    ("G", "RB"): 0,
    ("G", "ERF"): 0,
    ("G", "FP"): 1,
    ("P", "FP"): 1,
    ("R", "HR"): 2,
    ("P", "HR"): 3,
    ("P", "RB"): 3,
    ("P", "NRB"): 3,
}


def vlak(naam):
    P = []
    for a, t, c in D["bgt"]["wegdeel"]:
        if a[0] in naam:
            for q in [c] if t == "Polygon" else c:
                P.append(Polygon(np.array(q[0]) / 100, [np.array(r) / 100 for r in q[1:]]).buffer(0))
    return unary_union(P).buffer(0.05)


RIJ = {
    0: vlak(("rijbaan lokale weg", "woonerf", "rijbaan regionale weg")),
    1: vlak(("fietspad",)),
    2: vlak(("rijbaan autosnelweg",)),
}
RIJ[3] = unary_union([RIJ[0], RIJ[2]])
knoop, W = {}, []


def nr(p):
    k = (round(p[0]), round(p[1]))
    for dx in (0, -1, 1):
        for dy in (0, -1, 1):
            if (k[0] + dx, k[1] + dy) in knoop:
                return knoop[(k[0] + dx, k[1] + dy)]
    knoop[k] = len(knoop)
    return knoop[k]


for (naam, beheer, bst), t, c in D["nwb"]:
    s = SOORT.get((beheer, bst))
    if s is None:
        continue
    for lijn in c if t == "MultiLineString" else [c]:
        P = np.array(lijn, float) / 100
        L = LineString(P)
        if L.length < 2:
            continue
        # elke acht meter een punt, naar het midden van de echte rijbaan geschoven
        n = max(2, int(round(L.length / 8)) + 1)
        Q, B = [], []
        rand = RIJ[s]
        for i, a in enumerate(np.linspace(0, L.length, n)):
            p = np.array(L.interpolate(a).coords[0])
            u = np.array(L.interpolate(min(L.length, a + 1)).coords[0]) - np.array(
                L.interpolate(max(0, a - 1)).coords[0]
            )
            u /= np.linalg.norm(u) + 1e-9
            m = np.array([-u[1], u[0]])
            snede = LineString([p - m * 9, p + m * 9]).intersection(rand)
            beste = None
            for g in getattr(snede, "geoms", [snede]):
                if g.length > 1 and g.geom_type == "LineString":
                    e = np.array(g.interpolate(0.5, normalized=True).coords[0])
                    q = np.linalg.norm(e - p)
                    if beste is None or q < beste[0]:
                        beste = (q, e, g.length / 2)
            if beste and beste[0] < 4 and 0 < i < n - 1:
                p = beste[1]
            if beste:
                B.append(beste[2])
            Q.append(p)
        Q = np.array(Q)
        Q[1:-1] = (Q[:-2] + 2 * Q[1:-1] + Q[2:]) / 4
        K = np.array(LineString(Q).simplify(0.08).coords)
        b = float(np.median(B)) if B else 2.4
        k = np.round(K * 10).astype(int)
        d = np.vstack([k[:1], np.diff(k, axis=0)]).ravel().tolist()
        W.append([namen.index(naam) if naam in namen else -1, s, round(min(b, 6) * 10), nr(P[0]), nr(P[-1]), d])
# ---- de A27: per rijbaan het midden, de hoogte en de halve breedte, gelijk aan het dijklichaam uit bodem.py ----
zA = lambda y: 1.2 + 4.6 * np.clip(1 - (abs(y - 22) - 26) / 300, 0, 1) ** 1.4
SN = {}
for y in range(-300, 545, 10):
    l = RIJ[2].intersection(LineString([(-1500, y), (-900, y)]))
    if not l.is_empty:
        SN[y] = (l.bounds[0] - 1.5, l.bounds[2] + 1.5)
Y = np.array(sorted(SN))
RA = np.array([SN[y] for y in Y])
snelweg = []
for w in W:
    if w[1] != 2:
        continue
    K = np.cumsum(np.array(w[5], float).reshape(-1, 2), axis=0) / 10
    L = LineString(K)
    P = np.array([L.interpolate(a).coords[0] for a in np.linspace(0, L.length, int(L.length / 10) + 1)])
    noord = P[-1, 1] > P[0, 1]  # naar het noorden rijdt men op de oostelijke baan
    uit = []
    for x, y in P:
        z, b = 0.10, 7.25
        if Y[0] - 90 < y < Y[-1] + 90:
            la, ra = [np.interp(y, Y, RA[:, i]) for i in (0, 1)]
            m, h = (la + ra) / 2, (ra - la) / 2
            t = np.clip(min(y - Y[0] + 10, Y[-1] + 10 - y) / 40, 0, 1)
            c = m + (4 + h) / 2 * (1 if noord else -1)
            x, b = x + (c - x) * t, b + ((h - 4) / 2 - b) * t
            z = zA(y) if Y[0] <= y <= Y[-1] else 0.10 + 1.1 * np.clip(1 - max(Y[0] - y, y - Y[-1]) / 80, 0, 1)
            if abs(y - 22) < 30:
                z = 5.8
        uit.append((x, y, z, b))
    uit = np.array(uit)
    for _ in range(6):
        uit[1:-1, :2] = (uit[:-2, :2] + 2 * uit[1:-1, :2] + uit[2:, :2]) / 4
    snelweg.append(np.round(uit, 2).ravel().tolist())
json.dump(dict(wegen=W, snelweg=snelweg), open(SITE + "/wegen.json", "w"), separators=(",", ":"))
graad = np.bincount([k for w in W for k in w[3:5]])
print(
    "wegen",
    len(W),
    "knopen",
    len(knoop),
    "doodlopend",
    int((graad == 1).sum()),
    os.path.getsize(SITE + "/wegen.json") // 1000,
    "kB",
)
print("halve breedte Dorpsweg", [w[2] / 10 for w in W if w[0] == namen.index("Dorpsweg")][:12])
