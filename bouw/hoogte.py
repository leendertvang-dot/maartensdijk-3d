"""Echte plek en hoogte van bomen in tuinen, bos en weiland, uit de open hoogtekaart, naar bronnen/bomen.json.

python bouw/hoogte.py         ophalen en uitlezen, ongeveer een minuut

Bron: https://service.pdok.nl/rws/ahn/wcs/v1_0, Actueel Hoogtebestand Nederland (CC0), punten om de halve meter.
Wat langs de erfgrenzen staat gaat naar bronnen/erfhoogte.png, in decimeters, met 255 waar een gebouw staat.
Een kroon zonder blad is ruw en vol gaten, een schuurtje of overkapping is vlak. Daaraan zijn ze uit elkaar te houden.
"""

import contextlib, io, urllib.request
from concurrent.futures import ThreadPoolExecutor

with contextlib.redirect_stdout(io.StringIO()):
    from basis import *
    from grond import ERF, PN, T

DIENST = "https://service.pdok.nl/rws/ahn/wcs/v1_0?service=WCS&version=2.0.1&request=GetCoverage&format=image/tiff"
UIT = BRON + "/bomen.json"
RUW = 0.6  # meter: schuurtjes zitten onder 0,35 en bomen boven 0,75
VX, VY = 512, 320  # meter per tegel


def tegel(a):
    laag, i, j = a
    x, y = 141150 + X0 + VX * i, 463360 + Y0 + VY * j
    u = f"{DIENST}&CoverageId={laag}&subset=x({x:.0f},{x+VX:.0f})&subset=y({y:.0f},{y+VY:.0f})"
    b = urllib.request.urlopen(u, timeout=90).read()
    return a, cv2.imdecode(np.frombuffer(b, np.uint8), -1)[::-1]


def kaart(ruw=False):
    """hoogte boven het maaiveld per halve meter, rij 0 is het zuiden, zelfde raster als raster(); ruw = boven NAP"""
    nx, ny = round((X1 - X0) / VX), round((Y1 - Y0) / VY)
    with ThreadPoolExecutor(5) as e:
        K = dict(e.map(tegel, [(l, i, j) for l in ("dsm_05m", "dtm_05m") for i in range(nx) for j in range(ny)]))
    top, grond = (
        np.vstack([np.hstack([K[l, i, j] for i in range(nx)]) for j in range(ny)]) for l in ("dsm_05m", "dtm_05m")
    )
    if ruw:
        return np.where(np.abs(top) > 1e3, 0, top).astype(np.float32)
    # onder gebouwen en water kent de kaart geen grond: aanvullen uit de omgeving
    leeg = np.abs(grond) > 1e3
    vol = cv2.GaussianBlur((~leeg).astype(np.float32), (0, 0), 12)
    glad = cv2.GaussianBlur(np.where(leeg, 0, grond).astype(np.float32), (0, 0), 12) / np.maximum(vol, 1e-3)
    return np.where(np.abs(top) > 1e3, 0, top - np.where(leeg, glad, grond)).clip(0, 32).astype(np.float32)


def top(H, x, y, r):
    """hoogste punt binnen r meter"""
    i, j, k = int((x - X0) / RES), int((y - Y0) / RES), int(r / RES)
    q = H[max(0, j - k) : j + k + 1, max(0, i - k) : i + k + 1]
    return float(q.max()) if q.size else 0.0


def kronen(H, waar):
    """losse kronen: (x, y, hoogte, straal) van elke top in het ruwe deel van de kaart"""
    ruw = cv2.blur(np.abs(H - cv2.medianBlur(H, 5)), (7, 7))
    V = np.where((ruw > RUW) & waar, H, 0).astype(np.float32)
    glad = cv2.GaussianBlur(V, (0, 0), 1.6)
    top_ = (glad >= cv2.dilate(glad, np.ones((5, 5), np.uint8)) - 1e-6) & (glad > 0.8)
    J, I = np.nonzero(top_)
    P = sorted(
        ((float(H[max(0, j - 3) : j + 4, max(0, i - 3) : i + 4].max()), i, j) for i, j in zip(I, J)), reverse=True
    )
    bezet, uit = np.zeros(H.shape, bool), []
    yy, xx = np.mgrid[-14:15, -14:15]
    for h, i, j in P:
        if h < 2.2 or bezet[j, i] or not (14 <= i < H.shape[1] - 15 and 14 <= j < H.shape[0] - 15):
            continue
        # kroonstraal: tot waar minder dan een derde van de ring nog boom is
        vak = V[j - 14 : j + 15, i - 14 : i + 15] > h * 0.3
        d, s = np.hypot(xx, yy), 1.0
        while s < 6.5 and vak[(d > s / RES - 1) & (d <= s / RES)].mean() > 0.35:
            s += 0.5
        bezet[j - 14 : j + 15, i - 14 : i + 15] |= d <= max(s, h * 0.16, 1.2) / RES
        uit.append([round(X0 + (i + 0.5) * RES, 1), round(Y0 + (j + 0.5) * RES, 1), round(h, 1), s])
    return uit


def erfgrenzen(H):
    """hoogte langs de randen van de percelen, de rest blijft leeg zodat het bestand klein is"""
    rand = unary_union([geo(t, c).boundary for t, c in D["perceel"]]).buffer(1.6)
    K = np.where(raster(rand) > 0, (H * 10).round().clip(0, 60), 0).astype(np.uint8)
    K[raster([p.fp.buffer(0.7) for p in PN]) > 0] = 255
    cv2.imwrite(BRON + "/erfhoogte.png", K, [cv2.IMWRITE_PNG_COMPRESSION, 9])


def lees():
    H = kaart()
    erfgrenzen(H)
    dicht = raster([p.fp.buffer(1.0) for p in PN])
    raster([geo(t, c).buffer(0.6) for _, t, c in D["bgt"]["overigbouwwerk"]], out=dicht)
    straat = [[a / 100 for a in c[:2]] for _, _, c in D["bgt"]["vegetatieobject_punt"]]
    # een straatboom die over de tuin hangt is geen tuinboom, en op de weg staan geen bomen maar vrachtwagens
    raster([Point(x, y).buffer(max(2.5, top(H, x, y, 2) * 0.22)) for x, y in straat], out=dicht)
    groen_ = raster(ERF)
    raster([g for s, g, *_ in T if s in ("bos", "groen", "weide", "heester", "berm")], out=groen_)
    tuin = kronen(H, (groen_ > 0) & (dicht == 0))
    hoog = [round(top(H, x, y, 2.0), 1) for x, y in straat]
    json.dump(dict(straat=hoog, los=tuin), open(UIT, "w"), separators=(",", ":"))
    h = np.array([t[2] for t in tuin])
    print(
        "losse bomen",
        len(tuin),
        "hoogte",
        np.percentile(h, [5, 25, 50, 75, 95]),
        "straal",
        np.mean([t[3] for t in tuin]),
    )
    print("straatbomen", len(hoog), "jong of weg", sum(x < 2 for x in hoog))


if __name__ == "__main__":
    lees()
