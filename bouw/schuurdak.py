"""Daken van schuren, stallen en loodsen zoals ze echt zijn: kleur, lichtstraten, lichtplaten en velden zonnepanelen.

python bouw/schuurdak.py        uitlezen van de open luchtfoto naar bronnen/schuurdaken.json, een halve minuut

Bron: https://service.pdok.nl/hwh/luchtfotorgb/wms/v1_0, laag Actueel_orthoHR (Beeldmateriaal Nederland, CC BY 4.0).
Alleen getallen komen in de repo, de foto zelf niet. Hoort niet bij wereld.py: alleen opnieuw draaien als de luchtfoto of de
panden veranderen. Per dakvlak, met x en y het midden ervan:
  [x, y, [rood, groen, blauw], lichte platen, zonnepanelen], de platen en velden als [langs, omhoog, breed, hoog] vanaf het midden
"""

import json
import os

import cv2
import numpy as np
from paden import BRON

LIJST = os.path.join(BRON, "schuurdaken.json")
PM = 10  # punten per meter, net als luchtfoto.py
PANEEL = (1.0, 1.66)


def laad():
    """alle uitgelezen dakvlakken, op te zoeken met de plek van hun midden"""
    with open(LIJST, encoding="utf-8") as f:
        return {(x, y): rest for x, y, *rest in json.load(f)}


def zoek(lijst, q):
    """wat er van dakvlak q gelezen is: (kleur, lichte platen, zonnepanelen) of None"""
    x, y = (round(float(v), 1) for v in q.m[:2])
    for i in (0, -0.1, 0.1):
        for j in (0, -0.1, 0.1):
            r = lijst.get((round(x + i, 1), round(y + j, 1)))
            if r:
                return r
    return None


def rechthoeken(b, kleinst, vol):
    """vakken van een masker als [links, onder, breed, hoog] in punten, alleen als ze goed gevuld zijn"""
    n, _, st, _ = cv2.connectedComponentsWithStats(b.astype(np.uint8))
    return [tuple(int(v) for v in s[:4]) for s in st[1:] if s[4] > kleinst and s[4] > vol * s[2] * s[3]]


def zonnevelden(im, l, m):
    """velden panelen: blauwig, met een raster van dunne lichte lijnen"""
    dun = l - cv2.morphologyEx(l, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    raster = cv2.blur((dun > 0.035).astype(np.float32), (17, 17)) > 0.17
    blauw = cv2.blur(im[..., 2] - im[..., 0], (9, 9)) > 0.045
    b = (raster & blauw & (m > 0) & (cv2.blur(l, (9, 9)) < 0.56)).astype(np.uint8)
    b = cv2.morphologyEx(b, cv2.MORPH_CLOSE, np.ones((11, 11), np.uint8))
    b = cv2.morphologyEx(b, cv2.MORPH_OPEN, np.ones((13, 13), np.uint8))
    uit = []
    donker = (im[..., 2] - im[..., 0] > 0.05) & (l < 0.47) & (m > 0)
    for x, y, w, h in rechthoeken(b, 600, 0.72):
        # het masker is wat ruim: alleen de rijen en kolommen waar echt panelen liggen
        d = donker[y : y + h, x : x + w]
        k, r = (np.nonzero(d.mean(a) > 0.4)[0] for a in (0, 1))
        if len(k) > 25 and len(r) > 14 and len(k) * len(r) > 1500:
            uit.append((x + int(k[0]), y + int(r[0]), int(np.ptp(k)) + 1, int(np.ptp(r)) + 1))
    return b, uit


def lees(im, m):
    """kleur, lichte platen en zonnevelden van een dakvlak dat recht van voren staat"""
    l = im.mean(2)
    binnen = cv2.erode(m, np.ones((5, 5), np.uint8)) > 0
    if binnen.sum() < 400:
        return None
    zb, zon = zonnevelden(im, l, m)
    gewoon = binnen & (zb == 0)
    if gewoon.sum() < 300:
        gewoon = binnen
    dak = np.median(l[gewoon])
    # een plaat is lichter dan het dak vlak eromheen; dat vangt ook daken op die uit twee stukken bestaan
    rond = cv2.medianBlur((np.where(m > 0, l, dak) * 255).astype(np.uint8), 61).astype(np.float32) / 255
    b = ((l > np.minimum(rond, dak + 0.12) + 0.075) & binnen & (zb == 0)).astype(np.uint8)
    b = cv2.morphologyEx(b, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    open_ = cv2.morphologyEx(b, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    straat = cv2.morphologyEx(b, cv2.MORPH_OPEN, np.ones((3, 41), np.uint8))  # lang en smal: in de nok
    lang = [r for r in rechthoeken(straat, 200, 0.75) if r[2] > 60 and r[3] >= 4]
    kort = [r for r in rechthoeken(open_ & (1 - straat), 45, 0.72) if min(r[2:]) >= 7 and max(r[2:]) < 32]
    # een losse lichte vlek is mos of een pijp; platen liggen in rijtjes van dezelfde maat
    maat = np.median([r[2:] for r in kort], 0) if kort else 0
    kort = [r for r in kort if np.abs(np.array(r[2:]) / maat - 1).max() < 0.45]
    platen = lang + (kort if len(kort) > 3 else [])
    c = im[gewoon & (b == 0)]
    q = c.mean(1)
    c = c[(q > np.percentile(q, 30)) & (q < np.percentile(q, 80))]
    return np.median(c, 0), platen, zon


def panelen(b, h):
    """hoe een veld het best met panelen gevuld is: aantal en maat, staand of liggend"""
    best = None
    for pb, ph in (PANEEL, PANEEL[::-1]):
        n, k = max(1, round(b / (pb + 0.02))), max(1, round(h / (ph + 0.02)))
        fout = abs(b / n - pb) / pb + abs(h / k - ph) / ph
        if best is None or fout < best[0]:
            best = (fout, n, k)
    return best[1:]


if __name__ == "__main__":
    import luchtfoto
    from los import FA, PN

    foto = luchtfoto.haal()
    uit = []
    for p in PN:
        if p.s not in ("hal", "stal"):
            continue
        for q in (FA[i] for i in p.fi):
            if q.pitch <= 11 or q.a <= 25:
                continue
            im, m, _, _, (a, b) = luchtfoto.vlak(foto, q, 11)
            r = lees(im, m)
            if r is None:
                continue
            naar = lambda v: [
                [round(a + (x + w / 2) / PM, 2), round(b + (y + h / 2) / PM, 2), round(w / PM, 2), round(h / PM, 2)]
                for x, y, w, h in v
            ]
            uit.append(
                [round(float(v), 1) for v in q.m[:2]] + [[round(float(v), 3) for v in r[0]], naar(r[1]), naar(r[2])]
            )
    with open(LIJST, "w", encoding="utf-8") as f:
        f.write("[\n" + ",\n".join(json.dumps(v, separators=(",", ":")) for v in uit) + "\n]\n")
    print("schuurdaken", len(uit), "platen", sum(len(v[3]) for v in uit), "zonnevelden", sum(len(v[4]) for v in uit))
