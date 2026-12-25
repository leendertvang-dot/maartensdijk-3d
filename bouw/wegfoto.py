"""Echte kleur van straten, stoepen en pleinen uit de open luchtfoto, naar bronnen/wegkleur.json.
De tuinen en opritten leest erffoto.py.

python bouw/wegfoto.py        ophalen en uitlezen, ongeveer een minuut

Bron: https://service.pdok.nl/hwh/luchtfotorgb/wms/v1_0, laag Actueel_orthoHR (Beeldmateriaal Nederland, CC BY 4.0).
Van elk vlak telt alleen de zonkant: het donkerste deel is schaduw, het lichtste zijn strepen en auto's.
"""

import io, contextlib, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

with contextlib.redirect_stdout(io.StringIO()):
    from basis import *

DIENST = "https://service.pdok.nl/hwh/luchtfotorgb/wms/v1_0?"
UIT = BRON + "/wegkleur.json"
VAK, PM = 400, 4  # meter per tegel, punten per meter
# nevel en belichting van de foto eraf, geijkt op oud asfalt (0,135) en gras (0,085)
NEVEL, SCHAAL = np.array([0.0, 0.0, 0.03]), np.array([0.42, 0.435, 0.50])


def tegel(a):
    x, y = a
    q = dict(service="WMS", request="GetMap", version="1.3.0", layers="Actueel_orthoHR", styles="", format="image/jpeg")
    q |= dict(crs="EPSG:28992", width=VAK * PM, height=VAK * PM)
    q["bbox"] = f"{141150+x},{463360+y},{141150+x+VAK},{463360+y+VAK}"
    b = urllib.request.urlopen(DIENST + urllib.parse.urlencode(q), timeout=60).read()
    return a, cv2.imdecode(np.frombuffer(b, np.uint8), 1)[:, :, ::-1]


def lineair(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def zonkant(g, tegels):
    """gemiddelde kleur van de zonkant van een vlak, of None als er te weinig te zien is"""
    P = []
    for (tx, ty), im in tegels.items():
        for q in parts(g.intersection(box(tx, ty, tx + VAK, ty + VAK))):
            m = np.zeros(im.shape[:2], np.uint8)
            f = lambda r: ((np.array(r.coords) - (tx, ty)) * (PM, -PM) + (0, VAK * PM)).astype(np.int32)
            cv2.fillPoly(m, [f(q.exterior)] + [f(h) for h in q.interiors], 1)
            P.append(im[m > 0])
    P = np.concatenate(P) / 255.0 if P else np.zeros((0, 3))
    if len(P) < 80:
        return None
    l = P.mean(1)
    k = P[(l >= np.quantile(l, 0.5)) & (l <= np.quantile(l, 0.9))]
    return (lineair(k).mean(0) - NEVEL) * SCHAAL


def lees():
    with ThreadPoolExecutor(6) as e:
        tegels = dict(e.map(tegel, [(x, y) for x in range(-1378, 670, VAK) for y in range(-920, 360, VAK)]))
    uit = []
    for soort in ("wegdeel", "onbegroeidterreindeel"):
        for a, t, c in D["bgt"][soort]:
            if a[0] == "erf":
                continue
            g = geo(t, c)
            k = zonkant(g.buffer(-0.4), tegels) if g.area > 8 else None
            if k is not None:
                p = g.representative_point()
                uit.append([round(p.x, 1), round(p.y, 1), *(round(float(v), 3) for v in k)])
    json.dump(uit, open(UIT, "w"), separators=(",", ":"))
    print("vlakken", len(uit), "gemiddeld", np.mean(uit, 0).round(3)[2:])


if __name__ == "__main__":
    lees()
