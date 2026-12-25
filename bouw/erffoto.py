"""Wat er nu echt op elk erf ligt: bestrating, gras, borders en planten met hun hoogte, naar bronnen/erf.png.
En de kleur van de bestrating per meter, naar bronnen/erfkleur.png.

python bouw/erffoto.py        ophalen en uitlezen, een paar minuten

Bronnen: https://service.pdok.nl/hwh/luchtfotorgb en luchtfotocir (Beeldmateriaal Nederland, CC BY 4.0) en de hoogtekaart AHN.
De foto van het voorjaar laat zien wat er onder kale kronen ligt. Op infrarood is levend blad fel, ook in de schaduw, en in de
zomer ook het groen dat in het voorjaar nog kaal is. De hoogte maakt een heg of struik los van gras.
De foto's zelf komen niet in de repo.
"""

import contextlib, io, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

with contextlib.redirect_stdout(io.StringIO()):
    from hoogte import *

DIENST_ = "https://service.pdok.nl/hwh/%s/wms/v1_0?"
KLEUR = ("luchtfotorgb", "2026_orthoHR")
INFRA = ("luchtfotocir", "2026_orthoHRIR")
ZOMER = ("luchtfotocir", "2025_ortho25IR")
VAK, PM = 205, 5  # meter per uitsnede, punten per meter
WX, WY, NI, NJ = -1380, -920, 10, 7
FIJN = 0.25  # meter per punt van bronnen/erf.png
STEEN, GRAS, BORDER, PLANT = 1, 2, 3, 10  # een plant is 10 plus de hoogte in decimeters


def uitsnede(a):
    (dienst, laag), i, j = a
    f = os.path.join(WERK, "erf", laag, f"{i}_{j}.jpg")
    if not os.path.exists(f):
        os.makedirs(os.path.dirname(f), exist_ok=True)
        x, y = 141150 + WX + i * VAK, 463360 + WY + j * VAK
        q = dict(service="WMS", request="GetMap", version="1.3.0", layers=laag, styles="", format="image/jpeg")
        q |= dict(crs="EPSG:28992", bbox=f"{x},{y},{x + VAK},{y + VAK}", width=VAK * PM, height=VAK * PM)
        b = urllib.request.urlopen(DIENST_ % dienst + urllib.parse.urlencode(q), timeout=90).read()
        assert b[:2] == b"\xff\xd8", b[:200]
        with open(f, "wb") as u:
            u.write(b)
    return cv2.resize(cv2.imread(f), (VAK * PM, VAK * PM), interpolation=cv2.INTER_AREA)[::-1, :, ::-1]


def foto(laag):
    """het hele dorp op FIJN, rij 0 is het zuiden, kleuren rood groen blauw van 0 tot 1"""
    lijst = [(laag, i, j) for i in range(NI) for j in range(NJ)]
    with ThreadPoolExecutor(4) as e:
        T_ = list(e.map(uitsnede, lijst))
    F = np.vstack([np.hstack([T_[i * NJ + j] for i in range(NI)]) for j in range(NJ)])
    F = cv2.GaussianBlur(F, (0, 0), 0.55)
    s = FIJN * PM
    M_ = np.array([[s, 0, (X0 - WX) * PM + s / 2 - 0.5], [0, s, (Y0 - WY) * PM + s / 2 - 0.5]])
    n = (round((X1 - X0) / FIJN), round((Y1 - Y0) / FIJN))
    return cv2.warpAffine(F, M_, n, flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP).astype(np.float32) / 255


def blad(F):
    """hoeveel levend blad: infrarood staat in het rode kanaal, rood in het groene"""
    F = cv2.GaussianBlur(F, (0, 0), 0.8)
    return (F[..., 0] - F[..., 1]) / (F[..., 0] + F[..., 1] + 0.06)


def lees():
    vol = lambda gs: cv2.resize(raster(gs), None, fx=2, fy=2, interpolation=cv2.INTER_NEAREST) > 0
    erf = vol([g.buffer(0.5) for g in ERF])
    huis = vol([p.fp for p in PN])
    H = cv2.resize(kaart(), None, fx=2, fy=2, interpolation=cv2.INTER_LINEAR)
    voor, zomer = blad(foto(INFRA)), blad(foto(ZOMER))
    F = foto(KLEUR)
    np.savez(os.path.join(WERK, "erf", "tussen.npz"), voor=voor, zomer=zomer, H=H, F=F, erf=erf, huis=huis)
    K = deel_in(voor, zomer, H)
    K[~erf | huis] = 0
    cv2.imwrite(BRON + "/erf.png", K, [cv2.IMWRITE_PNG_COMPRESSION, 9])
    kleur(F, K)
    print({n: round(float((K[K > 0] == v).mean()), 3) for n, v in dict(steen=1, gras=2, border=3).items()})


def deel_in(voor, zomer, H):
    # een schuurtje of overkapping is vlak, een plant is ruw of groen
    zgroen = zomer > Z_GROEN
    groen = (voor > V_GROEN) | ((voor > 0.02) & (zomer > 0.24) & (H < 0.3))  # gazon is in het voorjaar soms bruin
    K = np.full(H.shape, STEEN, np.uint8)
    K[zgroen & (H < 2.6)] = BORDER  # in het voorjaar kaal, in de zomer groen
    K[(voor > -0.05) & (zomer > 0.08)] = BORDER  # aarde en blad onder een kale boom; steen is nog lager
    K[groen] = GRAS
    glad = lambda m, a, b: cv2.morphologyEx(
        cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((a, a), np.uint8)),
        cv2.MORPH_CLOSE,
        np.ones((b, b), np.uint8),
    )
    K = cv2.medianBlur(K, 5)
    plant = (H > 0.32) & (H < 3.6) & (groen | zgroen)
    # de rand van een dak of kroon loopt in de hoogtekaart geleidelijk af en lijkt daar op een struik
    plant &= cv2.dilate((H > 4.2).astype(np.uint8), np.ones((5, 5), np.uint8)) == 0
    plant = glad(plant, 2, 2) > 0
    return np.where(plant, PLANT + (H / 0.3).round().clip(1, 12) * 3, K).astype(np.uint8)


V_GROEN, Z_GROEN = 0.10, 0.16


def kleur(F, K):
    """per meter de kleur van de zonkant van de bestrating"""
    n = round(1 / FIJN)
    h, w = K.shape[0] // n, K.shape[1] // n
    blok = lambda a: a[: h * n, : w * n].reshape(h, n, w, n, -1).swapaxes(1, 2).reshape(h, w, n * n, -1)
    p, m = blok(F), blok(K == STEEN)[..., 0]
    l = np.where(m, p.sum(3), 0)
    q = ((l >= np.median(l, 2, keepdims=True)) & (l > 0)).astype(np.float32)[..., None]
    c = (p * q).sum(2) / np.maximum(q.sum(2), 1)
    cv2.imwrite(BRON + "/erfkleur.png", (c[..., ::-1] * 255).round().astype(np.uint8), [cv2.IMWRITE_PNG_COMPRESSION, 9])


if __name__ == "__main__":
    lees()
