"""Rijlijnen voor de treinen: de twee sporen uit de BGT, elk in de rijrichting.

python bouw/spoor.py            maakt public/data/spoor.json

sporen: per spoor [x, y, dx, dy, ...] in cm. In Nederland rijdt een trein rechts, dus op het westelijke spoor naar het
zuiden en op het oostelijke spoor naar het noorden.

Haalt ook de bomen uit omg_bomen.bin die op het spoor staan: die komen uit de luchtfoto en weten niet van de rails.
Draai dit dus opnieuw na omgeving.py.
"""

import gzip
import json

import numpy as np
import shapely
from paden import *
from shapely.geometry import LineString

D = json.load(gzip.open(BRON + "/open_data.json.gz"))
L = [LineString(np.array(c, float) / 100) for _, t, c in D["bgt"]["spoor"]]
# waar kruist het spoor de Dorpsweg: het westelijke spoor eerst
dwars = LineString([(-1400, 22), (-1000, 22)])
L.sort(key=lambda l: l.intersection(dwars).x)
uit = []
for i, l in enumerate(L):
    P = np.array(l.simplify(0.03).coords)
    naar_noord = P[-1, 1] > P[0, 1]
    if naar_noord != (i == 1):
        P = P[::-1]
    k = np.round(P * 100).astype(int)
    uit.append(np.vstack([k[:1], np.diff(k, axis=0)]).ravel().tolist())
json.dump(dict(sporen=uit), open(SITE + "/spoor.json", "w"), separators=(",", ":"))
print("sporen", [round(l.length) for l in L], "m", os.path.getsize(SITE + "/spoor.json"), "bytes")

# ---- bomen buiten het dorp: weg van de rails, ruimer naarmate de kroon groter is ----
naam = SITE + "/omg_bomen.bin"
A = np.frombuffer(
    gzip.decompress(open(naam, "rb").read()),
    dtype=[("x", "<i2"), ("y", "<i2"), ("h", "u1"), ("s", "u1"), ("r", "u1"), ("t", "u1")],
)
ver = np.min([shapely.distance(l, shapely.points(A["x"] / 8, A["y"] / 8)) for l in L], axis=0)
vrij = ver > 3.2 + A["r"] / 20
# en weg uit het gebouwde dorp, daar staan de echte bomen
x0, y0, x1, y1 = json.load(open(SITE + "/dorp.json"))["rand"]
vrij &= np.max([x0 - A["x"] / 8, A["x"] / 8 - x1, y0 - A["y"] / 8, A["y"] / 8 - y1], axis=0) >= 3
if not vrij.all():
    open(naam, "wb").write(gzip.compress(A[vrij].tobytes(), 9, mtime=0))
print("bomen van het spoor en uit het dorp", int((~vrij).sum()), "van", len(A))
