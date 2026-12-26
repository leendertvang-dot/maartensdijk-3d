"""Elke weg, stoep en elk pad buiten het dorp: waar hij ligt en waar hij van gemaakt is. buiten.py en noord.py lezen dit.

python bouw/wegsoort.py haal       haalt alles op naar bronnen/wegsoort.json.gz, ongeveer een minuut
python bouw/wegsoort.py            maakt public/data/buiten_soort.bin en noord_soort.bin; draai ook buiten.py en noord.py

Vorm en materiaal komen uit de BGT: asfalt, klinkers, tegels, zand of grind. Of een fietspad of klinkers rood zijn staat daar
niet in; dat komt uit de open luchtfoto (Beeldmateriaal Nederland, CC BY 4.0), zie omgeving.py. In de .bin staat per meter
waar de weg van gemaakt is, of hij doorgaand is (die krijgt kantstrepen), en wat er in een tuin ligt, zie erfland.py.
"""

import gzip
import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor

import cv2
import numpy as np
from paden import BRON, SITE
from scipy import ndimage
from uitbreiden import BGT, OX, OY, laag

NAAM = BRON + "/wegsoort.json.gz"
MAAT, REGIO = 4096, 64
# zo staan ze in de .bin: de weg in de laagste vier bits, met 8 erbij voor een doorgaande weg, en het terrein erboven
WEG = ("asfalt", "asfalt_rood", "klinkers_rood", "klinkers_grijs", "tegels", "aarde", "grind", "beton")
TERREIN = dict(
    gras=1, struik=2, aarde=3, tegels=4, klinkers_rood=5, klinkers_grijs=6, grind=7, asfalt=8, beton=9, zand=10
)
TERREIN |= dict(loofbos=11, naaldbos=12, heide=13, bouwland=14)
VLAK = dict(buiten=(-2324, 1770, "lente"), noord=(-1250, 5826, "noord"))
LAAG = {n: i for i, n in enumerate(json.load(open(SITE + "/dorp.json"))["lagen"])}
FIJN = 4  # beeldpunten per meter op de foto
ROOD, STEEN = 1.055, 1.075  # rood gedeeld door groen op de foto: van een fietspad, en van een straat met klinkers
PLUS = {
    "asfalt": "asfalt",
    "cementbeton": "beton",
    "beton element": "beton",
    "gebakken klinkers": "klinkers_rood",
    "betonstraatstenen": "klinkers_grijs",
    "sierbestrating": "klinkers_grijs",
    "tegels": "tegels",
    "grasklinkers": "klinkers_grijs",
}
GEWOON = {"open verharding": "klinkers_grijs", "gesloten verharding": "asfalt", "half verhard": "grind"}
LOS = "aarde"
SLA = ("rijbaan autosnelweg", "spoorbaan", "voetpad op trap")
KOLOM = ("functie", "fysiek_voorkomen", "plus_fysiek_voorkomen", "relatieve_hoogteligging")


def haal():
    uit = {}
    for west, noord, map_ in VLAK.values():
        foto = Foto(west, noord, map_)
        vak = [
            (OX + x, OY + y, OX + x + 512, OY + y + 512)
            for x in range(west, west + MAAT, 512)
            for y in range(noord - MAAT, noord, 512)
        ]
        with ThreadPoolExecutor(8) as T:
            R = list(T.map(lambda v: laag(BGT, "wegdeel", KOLOM, v), vak))
        for (functie, soort, plus, hoog), vorm, c in (f for F in R for f in F):
            sleutel = json.dumps(c)
            P = np.array(c[0], float)[:, :2] / 100 if vorm == "Polygon" else None
            if P is None or functie in SLA or (hoog or 0) < 0 or sleutel in uit or not foto.heeft(P):
                continue
            k = PLUS.get(plus) or GEWOON.get(soort, LOS)
            if functie == "fietspad" and k not in (LOS, "grind", "beton") and foto.rood(P) > ROOD:
                k = "asfalt_rood"
            elif k == "klinkers_grijs" and foto.rood(P) > STEEN:
                k = "klinkers_rood"
            nr = LAAG[k] + (REGIO if functie == "rijbaan regionale weg" else 0)
            # per ring het eerste punt en daarna de stappen, in cm
            stap = [np.vstack([r[:1], np.diff(np.array(r)[:, :2], axis=0)]).astype(int).ravel().tolist() for r in c]
            uit[sleutel] = [hoog or 0, nr, stap]
    # een pad onder een viaduct door ligt lager: eerst tekenen
    L = [uit[k][1:] for k in sorted(uit, key=lambda k: (uit[k][0], k))]
    open(NAAM, "wb").write(gzip.compress(json.dumps(L, separators=(",", ":")).encode(), 9, mtime=0))
    print("vlakken", len(L), os.path.getsize(NAAM) // 1000, "kB")


def teken(west, noord, fijn):
    """een kaart met fijn beeldpunten per meter: 0 waar geen weg is, anders het nummer van het materiaal"""
    m = np.zeros((MAAT * fijn,) * 2, np.uint8)
    for nr, ringen in json.load(gzip.open(NAAM, "rt")):
        P = [np.cumsum(np.reshape(r, (-1, 2)), 0) / 100 for r in ringen]
        if P[0][:, 0].max() < west or P[0][:, 0].min() > west + MAAT:
            continue
        if P[0][:, 1].max() < noord - MAAT or P[0][:, 1].min() > noord:
            continue
        q = [np.round(((r - (west, noord)) * (fijn, -fijn) - 0.5) * 16).astype(np.int32) for r in P]
        cv2.fillPoly(m, q, nr, cv2.LINE_8, 4)
    return m


class Foto:
    def __init__(self, west, noord, map_):
        import omgeving

        self.werk = omgeving.WERK
        omgeving.haal("Actueel_orthoHR", 512, FIJN, (west, noord, MAAT, 1.0), map_)
        self.west, self.noord, self.map = west, noord, map_
        self.t = {}

    def heeft(self, P):
        x, y = P.mean(0)
        return self.west < x < self.west + MAAT and self.noord - MAAT < y < self.noord

    def rood(self, P):
        """het midden van rood / groen op de foto in dit vlak, of 1 als er te weinig van te zien is"""
        p = (P - (self.west, self.noord)) * (FIJN, -FIJN)
        x0, y0 = np.maximum(np.floor(p.min(0)).astype(int), 0)
        x1, y1 = np.minimum(np.ceil(p.max(0)).astype(int), MAAT * FIJN - 1)
        if x1 - x0 < 4 or y1 - y0 < 4:
            return 1
        som = []
        n = 512 * FIJN
        for i in range(x0 // n, x1 // n + 1):
            for j in range(y0 // n, y1 // n + 1):
                if (i, j) not in self.t:
                    self.t[i, j] = cv2.imread(f"{self.werk}/{self.map}/Actueel_orthoHR_{i}_{j}.jpg")
                a, b = max(x0 - i * n, 0), max(y0 - j * n, 0)
                t = self.t[i, j][b : y1 - j * n + 1, a : x1 - i * n + 1]
                m = np.zeros(t.shape[:2], np.uint8)
                cv2.fillPoly(m, [np.round(p - (i * n + a, j * n + b)).astype(np.int32)], 1)
                q = t[cv2.erode(m, np.ones((3, 3), np.uint8)) > 0].astype(float)
                som.append(q[(q.sum(1) > 210)])  # een schaduw of een boom zegt niets
        q = np.concatenate(som)
        # een zandpad is ook warm van kleur, maar heeft veel minder blauw
        return float(np.median(q[:, 2] / q[:, 1])) if len(q) > 40 and np.median(q[:, 0] / q[:, 1]) > 0.9 else 1


def maak(naam):
    west, noord, _ = VLAK[naam]
    v = teken(west, noord, 4).reshape(MAAT, 4, MAAT, 4).transpose(0, 2, 1, 3).reshape(MAAT, MAAT, 16)
    v = np.sort(v, 2)[..., 11]
    # naast de weg het dichtstbijzijnde: waar de rand precies ligt, zegt de wegenkaart
    d, (j, i) = ndimage.distance_transform_edt(v == 0, return_indices=True)
    v = np.where(d < 8, v[j, i], LAAG["asfalt"])
    tabel = np.zeros(128, np.uint8)
    for k, n in enumerate(WEG):
        tabel[LAAG[n]], tabel[LAAG[n] + REGIO] = k, k + 8
    # onder de rand van een weg loopt de tuin door, anders blijft daar een streep foto over
    m = cv2.imread(BRON + "/erfland.png", 0)
    m = m[MAAT * list(VLAK).index(naam) :][:MAAT]
    ver, (j, i) = ndimage.distance_transform_edt(m == 0, return_indices=True)
    m = np.where((ver < 3) & (d < 1.5), m[j, i], m)
    # tussen en naast de rails ligt ballast, daar groeit geen gras
    bed = np.zeros((MAAT, MAAT), np.uint8)
    for l in json.load(open(SITE + "/spoor.json"))["sporen"]:
        p = (np.cumsum(np.reshape(l, (-1, 2)), 0) / 100 - (west, noord)) * (1, -1) - 0.5
        cv2.polylines(bed, [np.round(p * 16).astype(np.int32)], False, 1, 6, cv2.LINE_8, 4)
    m = np.where((bed > 0) & (d > 0), TERREIN["grind"], m)
    v = tabel[v] | m << 4
    f = f"{SITE}/{naam}_soort.bin"
    open(f, "wb").write(gzip.compress(v.tobytes(), 9, mtime=0))
    print(naam, {n: int((v % 8 == k).sum()) for k, n in enumerate(WEG)}, end=" ")
    print(os.path.getsize(f) // 1000, "kB")


if __name__ == "__main__":
    if "haal" in sys.argv:
        haal()
    for naam in VLAK:
        maak(naam)
