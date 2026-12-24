"""Leest van elk huis de echte dakkleur en de zonnepanelen uit de open luchtfoto en zet ze in bronnen/daken.json.

python bouw/dakfoto.py        ophalen (ongeveer 40 MB, in werk/lucht_hr) en uitlezen

Bron: https://service.pdok.nl/hwh/luchtfotorgb/wms/v1_0, laag Actueel_orthoHR (Beeldmateriaal Nederland, CC BY 4.0).
Alleen getallen komen in de repo: per pand de soort dakpan en de plek van elk zonnepaneel. De foto zelf niet.
Hoort niet bij wereld.py: alleen opnieuw draaien als de luchtfoto of de panden veranderen.
"""

import json
import math
import os
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import cv2
from los import *

LAAG = "https://service.pdok.nl/hwh/luchtfotorgb/wms/v1_0?"
MAP = os.path.join(BOUW, "..", "werk", "lucht_hr")
WX, WY, PM, TEGEL = -1380, -920, 10, 205  # west, zuid, punten per meter, meter per uitsnede
NI, NJ = 10, 7
PB, PH = 1.0, 1.68  # maat van een zonnepaneel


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


def vlakfoto(q):
    """het dakvlak recht van voren: 10 punten per meter, langs de goot en omhoog langs het dak"""
    e1 = np.array([-q.n[1], q.n[0], 0.0])
    e1 /= np.linalg.norm(e1)
    e2 = np.cross(q.n, e1)
    if e2[2] < 0:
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
    return im, m, wx, wy


def panelen(im, m, wx, wy):
    """vakken van een paneel groot die bijna helemaal donker en blauwig zijn, op een dak dat zelf licht is"""
    l = im.mean(2)
    dak = np.percentile(l[m > 0], 88)
    if dak < 0.42:  # donker dak of schaduw, daar is het verschil niet te zien
        return []
    b = ((l < min(dak * 0.76, 0.44)) & (l > 0.12) & (im[..., 2] > im[..., 0] + 0.02) & (m > 0)).astype(np.uint8)
    b = cv2.morphologyEx(b, cv2.MORPH_CLOSE, np.ones((4, 4), np.uint8))
    b = cv2.morphologyEx(b, cv2.MORPH_OPEN, np.ones((10, 10), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(b)
    uit = []
    for k in range(1, n):
        x, y, w, h, a = st[k]
        if a < 600 or min(w, h) < 9 or l[lab == k].std() > 0.075:
            continue
        s = cv2.integral((lab == k).astype(np.uint8))
        best = []
        for ligt, (pb, ph) in enumerate(((PB * PM, PH * PM), (PH * PM, PB * PM))):
            nx, ny = max(1, round(w / pb)), max(1, round(h / ph))
            sx, sy = w / nx, h / ny
            if abs(sx / pb - 1) > 0.32 or abs(sy / ph - 1) > 0.32:
                continue
            c = []
            for i in range(nx):
                for j in range(ny):
                    x0, x1 = int(x + i * sx), int(x + (i + 1) * sx)
                    y0, y1 = int(y + j * sy), int(y + (j + 1) * sy)
                    if s[y1, x1] - s[y0, x1] - s[y1, x0] + s[y0, x0] > 0.72 * (x1 - x0) * (y1 - y0):
                        v, u = min((y0 + y1) // 2, l.shape[0] - 1), min((x0 + x1) // 2, l.shape[1] - 1)
                        c.append((round(float(wx[v, u]), 2), round(float(wy[v, u]), 2), ligt))
            fout = abs(sx / pb - 1) + abs(sy / ph - 1)
            rand = x < 3 or y < 3 or x + w > l.shape[1] - 3 or y + h > l.shape[0] - 3
            if min(nx, ny) == 1 and rand:  # smalle strook langs nok of goot: schaduw
                continue
            if len(c) >= 4 and len(c) * PB * PH * PM * PM > 0.6 * a:
                best.append((fout, c))
        if best:
            uit += min(best)[1]
    return uit


os.makedirs(MAP, exist_ok=True)
FOTO = np.zeros((NJ * TEGEL * PM, NI * TEGEL * PM, 3), np.uint8)
with ThreadPoolExecutor(4) as pool:
    lijst = [(i, j) for i in range(NI) for j in range(NJ)]
    for (i, j), t in zip(lijst, pool.map(tegel, lijst)):
        FOTO[(NJ - 1 - j) * 2050 : (NJ - j) * 2050, i * 2050 : (i + 1) * 2050] = t
uit = {}
for p in PN:
    if p.s == "schuur" and p.opp < 12:
        continue
    kleur, zon = [], []
    for i in p.fi:
        q = FA[i]
        if q.pitch < 14 or q.pitch > 62 or q.a < 7:
            continue
        im, m, wx, wy = vlakfoto(q)
        if m.sum() < 300:
            continue
        # op de foto staat de zon in het zuiden; op een dakvlak dat er niet naar kijkt lijkt schaduw op een paneel
        z = panelen(im, m, wx, wy) if q.n[1] < 0.12 else []
        zon += z
        c = im[cv2.erode(m, np.ones((5, 5), np.uint8)) > 0]
        if len(c) < 150:
            continue
        l = c.mean(1)
        goed = (
            (l > 0.36) & (c[:, 2] < c[:, 0] + 0.03) & (c[:, 1] < np.maximum(c[:, 0], c[:, 2]) + 0.02)
        )  # geen schaduw, panelen of bomen
        if goed.sum() > 120:
            r = (c[goed, 0] - c[goed, 2]) / l[goed]
            kleur.append(
                (
                    int(goed.sum() * (1 if q.n[1] < 0.12 else 0.05)),
                    float(np.percentile(r, 70)),
                    float((r > 0.2).mean()),
                    *np.median(c[goed], 0),
                )
            )
    if not kleur and not zon:
        continue
    d = {}
    if kleur:
        k = np.array(kleur)
        g = k[:, 0] / k[:, 0].sum()
        rood = float(g @ k[:, 1])
        d["k"] = [round(rood, 3), round(float(g @ k[:, 2]), 2), *(round(float(g @ k[:, n]), 3) for n in (3, 4, 5))]
        d["n"] = int(k[:, 0].sum())
    if zon:
        d["zon"] = zon
    uit[str(p.id)[-6:]] = d
with open(os.path.join(BRON, "daken.json"), "w", encoding="utf-8") as f:
    f.write(
        "{\n" + ",\n".join(f"{json.dumps(k)}: {json.dumps(v, separators=(',', ':'))}" for k, v in uit.items()) + "\n}\n"
    )
print(
    "daken",
    len(uit),
    "met panelen",
    sum("zon" in v for v in uit.values()),
    "panelen",
    sum(len(v.get("zon", ())) for v in uit.values()),
)
