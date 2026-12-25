"""Echte kleur van straten, stoepen en pleinen uit de open luchtfoto, naar bronnen/wegkleur.json.
En waar in de tuinen groen ligt en welke kleur de rest heeft, naar bronnen/tuingroen.png en bronnen/tuinkleur.png.

python bouw/wegfoto.py        ophalen en uitlezen, ongeveer een minuut

Bron: https://service.pdok.nl/hwh/luchtfotorgb/wms/v1_0, laag Actueel_orthoHR (Beeldmateriaal Nederland, CC BY 4.0).
Van elk vlak telt alleen de zonkant: het donkerste deel is schaduw, het lichtste zijn strepen en auto's.
"""

import io, contextlib, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

with contextlib.redirect_stdout(io.StringIO()):
    from basis import *

DIENST = "https://service.pdok.nl/hwh/luchtfotorgb/wms/v1_0?"
GROEN = 0.045  # aandeel groen: bestrating zit onder 0,03, gras ruim daarboven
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


def tuinkaart(tegels):
    """twee kaarten van het hele dorp, rij 0 is het zuiden: groen of niet (halve meter) en kleur van het niet-groene deel (2 m)"""
    nx, ny = round((X1 - X0) / RES), round((Y1 - Y0) / RES)
    G, K = np.zeros((ny, nx), np.uint8), np.zeros((ny // 4, nx // 4, 3), np.uint8)
    n = round(VAK / RES)
    for (tx, ty), im in tegels.items():
        P = cv2.resize(im, (n, n), interpolation=cv2.INTER_AREA)[::-1].astype(np.float32) / 255
        P = cv2.GaussianBlur(P, (0, 0), 0.8)
        g = (2 * P[..., 1] - P[..., 0] - P[..., 2]) / (P.sum(2) + 0.05) > GROEN
        g = cv2.medianBlur(g.astype(np.uint8), 5)
        # kleur per vak van 2 m: de lichtste helft van wat geen groen is
        L = P.sum(2) * (g == 0)
        blok = lambda a: a.reshape(n // 4, 4, n // 4, 4, -1).swapaxes(1, 2).reshape(n // 4, n // 4, 16, -1)
        l, p = blok(L)[..., 0], blok(P)
        w = ((l >= np.median(l, 2, keepdims=True)) & (l > 0)).astype(np.float32)[..., None]
        k = (p * w).sum(2) / np.maximum(w.sum(2), 1)
        i, j = round((tx - X0) / RES), round((ty - Y0) / RES)
        a, b = min(n, nx - i), min(n, ny - j)
        G[j : j + b, i : i + a] = g[:b, :a]
        a, b, i, j = a // 4, b // 4, i // 4, j // 4
        K[j : j + b, i : i + a] = (k[:b, :a] * 255).round()
    cv2.imwrite(BRON + "/tuingroen.png", G * 255, [cv2.IMWRITE_PNG_BILEVEL, 1])
    cv2.imwrite(BRON + "/tuinkleur.png", K[..., ::-1], [cv2.IMWRITE_PNG_COMPRESSION, 9])
    print("groen in het dorp", round(float(G.mean()), 3))


def lees():
    with ThreadPoolExecutor(6) as e:
        tegels = dict(e.map(tegel, [(x, y) for x in range(-1378, 670, VAK) for y in range(-920, 360, VAK)]))
    tuinkaart(tegels)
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
