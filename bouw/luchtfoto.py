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


def vlak(FOTO, q, plat=14):
    """het dakvlak recht van voren: 10 punten per meter, langs de goot en omhoog langs het dak.
    Dakvlakken onder plat graden gelden als plat dak. Geeft ook de hoek linksonder, in meters vanaf het midden"""
    if q.pitch < plat:  # plat dak: langs de langste gevel kijken
        r = np.array(q.poly.minimum_rotated_rectangle.exterior.coords)
        t = max(r[1] - r[0], r[2] - r[1], key=lambda t: np.hypot(*t))
        e1 = np.array([*t, 0.0]) - q.n * (t @ q.n[:2])
    else:
        e1 = np.array([-q.n[1], q.n[0], 0.0])
    e1 /= np.linalg.norm(e1)
    e2 = np.cross(q.n, e1)
    if (e2[1] if q.pitch < plat else e2[2]) < 0:
        e1, e2 = -e1, -e2
    o = np.asarray(q.o) - q.m
    x, y = o @ e1, o @ e2
    a, b = x.min(), y.min()
    w, h = int((x.max() - a) * PM) + 1, int((y.max() - b) * PM) + 1
    gx, gy = np.meshgrid(a + np.arange(w) / PM, b + np.arange(h) / PM)
    wx = q.m[0] + gx * e1[0] + gy * e2[0]
    wy = q.m[1] + gx * e1[1] + gy * e2[1]
    u, v = ((wx - WX) * PM).astype(np.float32), ((WY + NJ * TEGEL - wy) * PM).astype(np.float32)
    im = cv2.remap(FOTO[:32000, :32000], u, v, cv2.INTER_LINEAR).astype(np.float32) / 255
    m = np.zeros((h, w), np.uint8)
    cv2.fillPoly(m, [np.stack([(x - a) * PM, (y - b) * PM], 1).astype(np.int32)], 1)
    for g in q.h:
        c = np.asarray(g) - q.m
        cv2.fillPoly(m, [np.stack([(c @ e1 - a) * PM, (c @ e2 - b) * PM], 1).astype(np.int32)], 0)
    return im, m, wx, wy, (a, b)
