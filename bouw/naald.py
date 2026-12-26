"""Welke bomen in het naaldbos een den of spar zijn. Draai dit na omgeving.py en noord.py; een paar tellen.

python bouw/naald.py               past de soort aan in public/data/omg_bomen.bin en noord_bomen.bin

De kaart van wegsoort.py zegt waar de BGT naaldbos heeft. Daar wordt zes op de zeven bomen een naaldboom (soort 3), en in
gemengd bos de bomen die op de voorjaarsfoto al groen waren (soort 2). Nog een keer draaien verandert niets.
"""

import gzip

import numpy as np
from paden import SITE
from wegsoort import MAAT, TERREIN, VLAK

SOORT = [("x", "<i2"), ("y", "<i2"), ("h", "u1"), ("s", "u1"), ("r", "u1"), ("t", "u1")]
DONKER, NAALD = 2, 3
for naam, kaart, per in (("omg", "buiten", 8), ("noord", "noord", 4)):
    west, noord, _ = VLAK[kaart]
    f = f"{SITE}/{naam}_bomen.bin"
    A = np.frombuffer(gzip.open(f).read(), SOORT).copy()
    m = np.frombuffer(gzip.open(f"{SITE}/{kaart}_soort.bin").read(), np.uint8).reshape(MAAT, MAAT) >> 4
    i, j = np.floor(A["x"] / per - west).astype(int), np.floor(noord - A["y"] / per).astype(int)
    k = m[j.clip(0, MAAT - 1), i.clip(0, MAAT - 1)]
    A["s"][(k == TERREIN["naaldbos"]) & (A["s"] > 0) & (A["t"] % 7 > 0)] = NAALD
    A["s"][(k == TERREIN["loofbos"]) & (A["s"] == DONKER)] = NAALD
    open(f, "wb").write(gzip.compress(A.tobytes(), 9, mtime=0))
    print(naam, "bomen", len(A), "naald", int((A["s"] == NAALD).sum()))
