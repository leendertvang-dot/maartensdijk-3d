"""Wat er in tuinen, op erven en in plantsoenen buiten het dorp ligt, en waar bos, heide en bouwland is.

python bouw/erfland.py             haalt alles op en leest het uit, een paar minuten: bronnen/erfland.png; daarna wegsoort.py

Waar een tuin, plantsoen, bos, heide of akker is zegt de BGT. Wat er ligt komt uit de open luchtfoto's (Beeldmateriaal Nederland, CC BY 4.0) in
gewone kleuren en infrarood, op dezelfde manier als erffoto.py dat in het dorp doet. De foto's zelf komen niet in de repo.
Rij 0 is het noorden, een meter per beeldpunt, eerst het vak rond het dorp en eronder dat van het noorden.
"""

import gzip
import json
import os
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import cv2
import numpy as np
from paden import BOUW, BRON
from scipy import ndimage
from scipy.spatial import cKDTree
from uitbreiden import BGT, OX, OY, laag
from wegsoort import MAAT, TERREIN, VLAK

DIENST = "https://service.pdok.nl/hwh/%s/wms/v1_0?"
FOTO = dict(
    kleur=("luchtfotorgb", "2026_orthoHR"),
    voor=("luchtfotocir", "2026_orthoHRIR"),
    zomer=("luchtfotocir", "2025_ortho25IR"),
)
STUK, PM = 512, 4  # meter per tegel, beeldpunten per meter
KOLOM = ("fysiek_voorkomen", "plus_fysiek_voorkomen")
PLUS = {"gras- en kruidachtigen": "gras", "heesters": "struik", "planten": "struik", "bosplantsoen": "struik"}
PLUS |= {"bodembedekkers": "struik", "struikrozen": "struik", "tegels": "tegels", "gebakken klinkers": "klinkers_rood"}
PLUS |= {"betonstraatstenen": "klinkers_grijs", "beton element": "beton", "cementbeton": "beton", "asfalt": "asfalt"}
PLUS |= {"grind": "grind", "gravel": "grind", "puin": "grind", "zand": "zand", "grasklinkers": "gras"}
LAND = {"loofbos": "loofbos", "gemengd bos": "loofbos", "houtwal": "loofbos", "naaldbos": "naaldbos"}
LAND |= {"heide": "heide", "duin": "heide", "bouwland": "bouwland"}
BAND, HOEK = 2.0, np.radians(6)  # zo breed is een vak bestrating, in meters, en zo fijn de richting
KLEIN = 14  # vierkante meter
ZELF = 255  # dit moet de foto zeggen
VER, SMAL = 20, 9  # meter: een erf dat verder van een gebouw ligt en smaller is, is een pad


def tegel(naam, map_, west, noord, i, j):
    dienst, laag_ = FOTO[naam]
    f = os.path.join(BOUW, "..", "werk", map_, f"{laag_}_{i}_{j}.jpg")
    if not os.path.exists(f):
        os.makedirs(os.path.dirname(f), exist_ok=True)
        x, y = OX + west + i * STUK, OY + noord - (j + 1) * STUK
        q = dict(service="WMS", request="GetMap", version="1.3.0", layers=laag_, styles="", format="image/jpeg")
        q |= dict(crs="EPSG:28992", bbox=f"{x},{y},{x + STUK},{y + STUK}", width=STUK * PM, height=STUK * PM)
        for poging in range(4):  # de kaartdienst geeft af en toe een fout
            try:
                b = urllib.request.urlopen(DIENST % dienst + urllib.parse.urlencode(q), timeout=90).read()
                break
            except OSError:
                if poging == 3:
                    raise
                time.sleep(4 * 2**poging)
        assert b[:2] == b"\xff\xd8", b[:200]
        with open(f, "wb") as u:
            u.write(b)
    return cv2.imread(f)[..., ::-1].astype(np.float32) / 255


def blad(F):
    """hoeveel levend blad: infrarood staat in het rode kanaal, rood in het groene"""
    F = cv2.GaussianBlur(F, (0, 0), 1)
    return (F[..., 0] - F[..., 1]) / (F[..., 0] + F[..., 1] + 0.06)


def lees(kleur, voor, zomer):
    """per kwart meter wat er ligt; 0 = niet te zien, te donker"""
    v, z = blad(voor), blad(zomer)
    glad = cv2.GaussianBlur(kleur, (0, 0), 5)
    r, g, b = np.moveaxis(glad, 2, 0)
    licht = kleur.mean(2)
    K = np.full(v.shape, TERREIN["klinkers_grijs"], np.uint8)
    K[licht > 0.62] = TERREIN["tegels"]
    K[b < 0.86 * g] = TERREIN["grind"]
    K[r > 1.10 * g] = TERREIN["klinkers_rood"]
    K[(z > 0.16) | ((v > -0.05) & (z > 0.08))] = TERREIN["aarde"]  # in de zomer groen, nu kaal
    groen = (v > 0.10) | ((v > 0.02) & (z > 0.24))
    K[groen] = TERREIN["gras"]
    # een struik of kroon is ruw, een gazon is egaal
    l = zomer[..., 0]
    ruw = np.sqrt(np.maximum(cv2.blur(l * l, (9, 9)) - cv2.blur(l, (9, 9)) ** 2, 0))
    K[(z > 0.16) & (ruw > 0.075)] = TERREIN["struik"]
    K[(licht < 0.16) & ~groen] = 0
    return K


def stukken(west, noord):
    """de vakken waarin de BGT wordt opgehaald"""
    return [
        (OX + x, OY + y, OX + x + STUK, OY + y + STUK)
        for x in range(west, west + MAAT, STUK)
        for y in range(noord - MAAT, noord, STUK)
    ]


def vakken(west, noord):
    """per meter wat de BGT weet: 0 geen tuin, ZELF of een soort"""
    m = np.zeros((MAAT, MAAT), np.uint8)
    for naam in ("begroeidterreindeel", "onbegroeidterreindeel"):
        with ThreadPoolExecutor(8) as T:
            R = list(T.map(lambda v: laag(BGT, naam, KOLOM, v), stukken(west, noord)))
        for (soort, plus), vorm, c in (f for F in R for f in F):
            if vorm != "Polygon" or plus == "kunststof":
                continue
            if naam[0] == "b" and soort not in ("groenvoorziening", "struiken", *LAND):
                continue
            if soort in LAND and naam[0] == "b":
                nr = TERREIN[LAND[soort]]
            else:
                nr = TERREIN[PLUS[plus]] if plus in PLUS else TERREIN["struik"] if soort == "struiken" else ZELF
            P = [
                np.round(((np.array(r)[:, :2] / 100 - (west, noord)) * (1, -1) - 0.5) * 16).astype(np.int32) for r in c
            ]
            cv2.fillPoly(m, P, nr, cv2.LINE_8, 4)
    return m


def richting(naam):
    """per vak van vier meter hoe het dichtstbijzijnde huis staat, in radialen van 0 tot een kwart slag"""
    west, noord, _ = VLAK[naam]
    P, H = [], []
    for p in json.load(gzip.open(f"{BRON}/{naam}.json.gz", "rt"))["pand"]:
        for g in p[2]:
            r = np.reshape(g[0], (-1, 3))[:, :2] / 100
            d = np.roll(r, -1, 0) - r
            k = np.hypot(*d.T).argmax()
            P.append(r.mean(0))
            H.append(np.arctan2(d[k, 1], d[k, 0]) % (np.pi / 2))
    x, y = np.meshgrid(west + np.arange(MAAT // 4) * 4 + 2, noord - np.arange(MAAT // 4) * 4 - 2)
    return np.array(H, np.float32)[cKDTree(P).query(np.stack([x, y], -1))[1]]


def leg_recht(K, hoek):
    """bestrating is met rechte banden gelegd: in vakken evenwijdig aan het huis, met een soort steen per terras"""
    n = len(K)
    y, x = np.mgrid[0:n, 0:n].astype(np.float32) / PM
    h = np.repeat(np.repeat(np.round(hoek / HOEK).astype(np.int64), 4 * PM, 0), 4 * PM, 1)
    c, s = np.cos(h * HOEK), np.sin(h * HOEK)
    u, v = x * c - y * s + 1000, x * s + y * c + 1000

    def tel(maat, m):
        cel = (np.floor(u / maat) * 2000 + np.floor(v / maat)).astype(np.int64) * 20 + h
        _, nr = np.unique(cel, return_inverse=True)
        nr = nr.ravel()
        return nr, np.bincount(nr, m.ravel().astype(np.float32))

    steen = K >= TERREIN["tegels"]
    nr, alles = tel(BAND, K > 0)
    vol = (tel(BAND, steen)[1] > 0.5 * np.maximum(alles, 1))[nr].reshape(n, n)
    _, nr, maat, _ = cv2.connectedComponentsWithStats(vol.astype(np.uint8), connectivity=4)
    vol &= maat[nr, cv2.CC_STAT_AREA] > KLEIN * PM * PM  # een los steentje is een vlek op de foto
    soort = np.arange(TERREIN["tegels"], TERREIN["grind"] + 1)
    T = [tel(8, K == k) for k in soort]
    beste = soort[np.argmax([t[1] for t in T], 0)][T[0][0]].reshape(n, n)
    # wat geen bestrating blijft, krijgt het groen dat er het dichtst bij ligt
    groen = (K > 0) & ~steen
    if groen.any():
        j, i = ndimage.distance_transform_edt(~groen, return_distances=False, return_indices=True)
        K = K[j, i]
    return np.where(vol, beste, K).astype(np.uint8)


def bij_huis(naam):
    """per meter of er binnen VER meter een gebouw staat"""
    west, noord, _ = VLAK[naam]
    leeg = np.ones((MAAT, MAAT), np.uint8)
    with ThreadPoolExecutor(8) as T:
        R = list(T.map(lambda v: laag(BGT, "pand", ("lokaal_id",), v), stukken(west, noord)))
    for _, vorm, c in (f for F in R for f in F):
        for g in [c] if vorm == "Polygon" else c:
            r = (np.array(g[0])[:, :2] / 100 - (west, noord)) * (1, -1) - 0.5
            cv2.fillPoly(leeg, [np.round(r * 16).astype(np.int32)], 0, cv2.LINE_8, 4)
    return cv2.distanceTransform(leeg, cv2.DIST_L2, 5) < VER


def in_het_veld(K, kleur):
    """een smal erf ver van een huis is een pad door het land: grind of zand, met gras ernaast"""
    r, g, b = np.moveaxis(cv2.GaussianBlur(kleur, (0, 0), 6), 2, 0)
    los = np.where((r > 1.06 * g) & (b < 0.88 * g), TERREIN["zand"], TERREIN["grind"])
    kaal = (K >= TERREIN["aarde"]) | (K == 0)
    return np.where(kaal, los, TERREIN["gras"]).astype(np.uint8)


def meest(K, n):
    """de soort die er in een vakje van een meter het meest ligt, met n beeldpunten eromheen meegeteld"""
    beste, uit = np.zeros((STUK, STUK), np.float32), np.zeros((STUK, STUK), np.uint8)
    for k in set(TERREIN.values()):
        t = cv2.resize(
            cv2.GaussianBlur((K == k).astype(np.float32), (0, 0), n), (STUK, STUK), interpolation=cv2.INTER_AREA
        )
        uit[t > beste] = k
        beste = np.maximum(t, beste)
    return uit


def maak(naam):
    west, noord, map_ = VLAK[naam]
    m = vakken(west, noord)
    H = richting(naam)
    # een erf dat zo smal is als een pad, en niet bij een huis hoort
    breed = cv2.morphologyEx((m == ZELF).astype(np.uint8), cv2.MORPH_OPEN, np.ones((SMAL, SMAL), np.uint8))
    pad = (breed == 0) & ~bij_huis(naam)
    k = MAAT // STUK

    def een(a):
        i, j = a
        s = np.s_[j * STUK : (j + 1) * STUK, i * STUK : (i + 1) * STUK]
        if (m[s] == ZELF).any():
            foto = [tegel(f, map_, west, noord, i, j) for f in FOTO]
            K = lees(*foto)
            q = STUK // 4
            tuin = meest(leg_recht(K, H[j * q : (j + 1) * q, i * q : (i + 1) * q]), 1.5)
            veld = meest(in_het_veld(K, foto[0]), 8)
            m[s] = np.where(m[s] == ZELF, np.where(pad[s], veld, tuin), m[s])

    with ThreadPoolExecutor(4) as T:
        list(T.map(een, [(i, j) for i in range(k) for j in range(k)]))
    print(naam, {n: round(float((m == i).sum()) / 1e4, 1) for n, i in TERREIN.items()}, "ha")
    return m


if __name__ == "__main__":
    cv2.imwrite(BRON + "/erfland.png", np.vstack([maak(n) for n in VLAK]), [cv2.IMWRITE_PNG_COMPRESSION, 9])
    print(os.path.getsize(BRON + "/erfland.png") // 1000, "kB")
