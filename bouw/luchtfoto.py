"""De open luchtfoto van het dorp, tien punten per meter. Alleen om uit te lezen: de foto zelf komt niet in de repo.

Bron: https://service.pdok.nl/hwh/luchtfotorgb/wms/v1_0, laag Actueel_orthoHR (Beeldmateriaal Nederland, CC BY 4.0).
"""

import os
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import cv2
import numpy as np
from paden import *

LAAG = "https://service.pdok.nl/hwh/luchtfotorgb/wms/v1_0?"
MAP = os.path.join(BOUW, "..", "werk", "lucht_hr")
WX, WY, PM, TEGEL = -1380, -920, 10, 205  # west, zuid, punten per meter, meter per uitsnede
NI, NJ = 10, 7


def tegel(a):
    i, j = a
    f = os.path.join(MAP, f"{i}_{j}.jpg")
    if not os.path.exists(f):
        x, y = 141150 + WX + i * TEGEL, 463360 + WY + j * TEGEL
        q = dict(service="WMS", request="GetMap", version="1.3.0", layers="Actueel_orthoHR", styles="")
        q.update(crs="EPSG:28992", bbox=f"{x},{y},{x + TEGEL},{y + TEGEL}", width=2050, height=2050)
        b = urllib.request.urlopen(LAAG + urllib.parse.urlencode(dict(q, format="image/jpeg")), timeout=60).read()
        assert b[:2] == b"\xff\xd8", b[:200]
        with open(f, "wb") as u:
            u.write(b)
    return cv2.imread(f)[..., ::-1]


def haal():
    """de hele foto, rij 0 is het noorden, kleuren rood groen blauw"""
    os.makedirs(MAP, exist_ok=True)
    foto = np.zeros((NJ * TEGEL * PM, NI * TEGEL * PM, 3), np.uint8)
    with ThreadPoolExecutor(4) as pool:
        lijst = [(i, j) for i in range(NI) for j in range(NJ)]
        for (i, j), t in zip(lijst, pool.map(tegel, lijst)):
            foto[(NJ - 1 - j) * 2050 : (NJ - j) * 2050, i * 2050 : (i + 1) * 2050] = t
    return foto
