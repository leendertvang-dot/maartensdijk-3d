"""Waar hoor je wat: soort ondergrond voor voetstappen en banden, en de plek van kerktorens en scholen.

python bouw/klank.py            maakt public/data/stap.bin en klank.json

stap.bin: per vierkante meter 0 zacht (gras en tuin), 1 asfalt, 2 klinkers en tegels, 3 grind, 4 zand en aarde, 5 water.
"""

import gzip
import json

import kerkmaat
from bodem import *
from paden import SITE

I = json.load(open(SITE + "/dorp.json"))
x0, y0, x1, y1 = I["rand"]
SOORT = dict(asfalt=1, asfalt_rood=1, beton=1, klinkers_rood=2, klinkers_grijs=2, tegels=2, grind=3, aarde=4)
K = np.zeros((int(y1 - y0), int(x1 - x0)), np.uint8)


def vul(g, w):
    for q in parts(g):
        r = [np.round((np.array(c.coords)[:, :2] - [x0, y0]) * 16).astype(np.int32) for c in (q.exterior, *q.interiors)]
        cv2.fillPoly(K, r, w, shift=4)


for s, g, l, t, z in T:
    if s != "bos":
        vul(g, SOORT.get(l, 0))
for g in W:
    vul(g, 5)
# deel 1 van de Dorpsweg ligt niet in T: daar geldt de gewone indeling
G1 = np.frombuffer(gzip.decompress(open(SITE + "/grond.bin", "rb").read()), np.uint8).reshape(int((y1 - y0) * 2), -1)[
    ::2, ::2
]
K[(K == 0) & (G1 == 1)] = 2
K[(K == 5) & (G1 != 9)] = 0  # onder een brug door
K[(K == 0) & (G1 == 1)] = 2
open(SITE + "/stap.bin", "wb").write(gzip.compress(K.tobytes(), 9, mtime=0))
uit = dict(
    toren=[round(float(q), 1) for q in kerkmaat.wereld(*kerkmaat.SPITSMIDDEN)],  # Dorpskerk: slaat de hele uren
    wijzers=[[round(float(q), 3) for q in w] for w in kerkmaat.wijzers()],  # midden (x, y, z) en kijkrichting
    scholen=[[-806.0, -221.9], [-280.1, -215.4]],
)
json.dump(uit, open(SITE + "/klank.json", "w"), separators=(",", ":"))
print("ondergrond", np.bincount(K.ravel()), os.path.getsize(SITE + "/stap.bin") // 1000, "kB")
