"""Het land langs de A27 ten noorden van Hollandsche Rading, tot in Hilversum: scherpe grond, bos, plassen en huizen.

python bouw/noord.py haal   open data ophalen naar bronnen/noord.json.gz (PDOK TOP10NL en 3D BAG)
python bouw/noord.py        maakt in public/data: noord.webp, noord.bin, noord_grond.bin, noord_ding.json,
                            noord_wegen.json, noord_kaart.webp en noord_bomen.bin

Draai dit na a27.py en spoor.py: bomen die op een weg of het spoor staan gaan eraf. De luchtfoto's haalt hij zelf op, ongeveer
50 MB in werk/noord en alleen de eerste keer (Beeldmateriaal Nederland, CC BY 4.0).
Het vak is net zo groot als dat van buiten.py en ligt er precies boven. In noord.webp zit de grondkleur, met de zon erin; de
doorzichtigheid zegt net als buiten_vlak hoe ver de kant van een weg of het water is. De andere
bestanden zijn als die van buiten.py.
Er gaat niets over bewoners mee, ook geen huisnummers.
"""

import gzip
import json
import sys
import urllib.parse
from concurrent.futures import ThreadPoolExecutor

import buiten
import buitendingen
import cv2
import numpy as np
import shapely
from buiten import MAAT, VAK
from omgeving import bomen, haal as foto, land, srgb
from paden import *
from shapely.geometry import LineString

WEST, NOORD = -1250, 5826
PUNTEN = 3072  # zoveel beeldpunten is noord.webp breed
NAAM = BRON + "/noord.json.gz"
SOORT = [("x", "<i2"), ("y", "<i2"), ("h", "u1"), ("s", "u1"), ("r", "u1"), ("t", "u1")]
ZUID = 1730  # tot hier loopt het land van buiten.py
BUITEN = (buiten.WEST, buiten.NOORD)
buiten.zet(WEST, NOORD)


def stroken():
    return [np.reshape(s["P"], (-1, 4)) for s in json.load(open(SITE + "/a27.json"))["stroken"]]


def haal():
    from uitbreiden import OX, OY, RD, TOP, cm, daken, lees

    def top(a):
        laag, x, y = a
        q = {"f": "json", "limit": 1000, "crs": RD, "bbox-crs": RD, "bbox": f"{x},{y},{x + 1024},{y + 1024}"}
        return [
            (laag, f["properties"], f["geometry"]) for f in lees(TOP + laag + "/items?" + urllib.parse.urlencode(q))
        ]

    X, Y = range(WEST + OX, WEST + OX + MAAT, 1024), range(NOORD - MAAT + OY, NOORD + OY, 1024)
    vak = [(x, y) for x in range(X[0], X[0] + MAAT, VAK) for y in range(Y[0], Y[0] + MAAT, VAK)]
    with ThreadPoolExecutor(6) as T:
        R = T.map(top, [(l, x, y) for l in ("wegdeel_vlak", "waterdeel_vlak", "waterdeel_lijn") for x in X for y in Y])
        H = T.map(lambda a: daken((*a, a[0] + VAK, a[1] + VAK), set()), vak)
        uit = dict(weg={}, water={}, pad={})
        for laag, p, g in (f for r in R for f in r):
            if p.get("status") not in (None, "bestaand", "in gebruik"):
                continue
            q = [g["type"], cm(g["coordinates"])]
            if laag == "wegdeel_vlak":
                soort = {"verhard": "weg", "half verhard": 1}.get(p["verhardingstype"], 0)
                if "autosnelweg" in str(p["typeweg"]) or (p["hoogteniveau"] or 0) < 0:
                    continue
            else:
                soort = 2 if "greppel" in str(p["typewater"]) else "water"
            if isinstance(soort, int):
                uit["pad"][json.dumps(q)] = q + [soort]
            else:
                uit[soort][json.dumps(q)] = q + [buiten.BREED.get(p.get("breedteklasse"), 1.7)]
        panden = {nr: [jaar, opp, F] for h in H for nr, jaar, _, _, opp, F in h}
    uit = {k: [v[q] for q in sorted(v)] for k, v in uit.items()}
    P = []
    for jaar, opp, F in panden.values():
        c = np.concatenate([np.reshape(r, (-1, 3)) for f in F for r in f]).mean(0) / 100
        # wat zuidelijker staat zit al in buiten.bin
        if c[1] > buiten.BIN[1] - 20 or c[0] > buiten.BIN[0] + MAAT - 20:
            P.append([jaar, opp, F])
    uit["net"] = buiten.wegvakken()
    # wat zuidelijker ligt, zit al in buiten.json.gz
    al = (buiten.BIN[0], buiten.BIN[1] - MAAT, buiten.BIN[0] + MAAT, ZUID)
    uit["ding"] = buitendingen.haal(WEST, NOORD, MAAT, al)
    uit["pand"] = sorted(P, key=lambda p: (p[2][0][0][0], p[2][0][0][1]))
    open(NAAM, "wb").write(
        gzip.compress(json.dumps(uit, separators=(",", ":"), ensure_ascii=False).encode(), 9, mtime=0)
    )
    print({k: len(v) for k, v in uit.items()}, os.path.getsize(NAAM) // 1000, "kB")
    print("dakvlakken", sum(len(p[2]) for p in P))


def kronen(zomer, lente, dicht, weg):
    """een boom op elke plek waar de zomerfoto een kroon laat zien; dicht = waar er geen mag staan, weg = de gewone wegen

    Naaldbomen zijn ook op de voorjaarsfoto groen, het loofbos is dan kaal en bruin."""
    k, groep = bomen(zomer)
    dt = cv2.distanceTransform(k, cv2.DIST_L2, 5)
    kaal = cv2.GaussianBlur(lente.astype(np.float32), (0, 0), 4)
    naald = kaal[..., 1] > kaal[..., 2] * 1.0
    as_ = np.zeros(k.shape, np.uint8)
    cv2.polylines(as_, [np.int32(stroken()[1][:, :2] * (1, -1) + (-WEST, NOORD))], False, 1, 1)
    ver = cv2.distanceTransform(1 - as_, cv2.DIST_L2, 5)
    # waar je zelf rijdt of loopt staat het bos dichter
    ver = np.minimum(ver, cv2.distanceTransform(1 - weg, cv2.DIST_L2, 5) + 210)
    rng = np.random.default_rng(28)
    bezet = dicht.copy()
    J, I = np.nonzero(k)
    volg = rng.permutation(len(J))
    volg = volg[np.argsort(-np.minimum(dt[J[volg], I[volg]], 5), kind="stable")]
    rafel = 1100 - 500 * rng.random(997) ** 2  # het bos houdt niet in een rechte lijn op
    uit = []
    for q in volg:
        j, i = J[q], I[q]
        d = ver[j, i]
        if bezet[j, i] or d > rafel[q % 997] or j > MAAT - 48:  # nog zuidelijker staan ze in omg_bomen.bin
            continue
        t = dt[j, i]
        if t < 1.7 and groep[j, i] > 70:  # rafelrand van een bosje, geen eigen boom
            continue
        bos = t > 9
        r = rng.uniform(3.6, 5.4) if bos else min(5.5, 1.6 + 0.62 * t)
        # verder van de weg minder en grotere bomen: daar zie je alleen de bovenkant
        w = np.clip((d - 100) / 260, 0, 1) if bos else 0
        r *= 1 + 1.5 * w
        h = rng.uniform(12, 20) if bos else np.clip(4.5 + 1.75 * r, 5, 13) * rng.uniform(0.85, 1.15)
        cv2.circle(bezet, (int(i), int(j)), max(1, round(r * (1.45 + 0.45 * w if bos else 1.3))), 1, -1)
        soort = 2 if bos and rng.random() < (0.85 if naald[j, i] else 0.06) else 1 if bos or r > 3.4 else 0
        uit.append((WEST + i + 0.5, NOORD - j - 0.5, h, soort, r))
    U = np.array(uit)[rng.permutation(len(uit))]  # door elkaar: een lichte stand tekent alleen het eerste deel
    A = np.zeros(len(U), dtype=SOORT)
    A["x"], A["y"] = np.round(U[:, 0] * 4), np.round(U[:, 1] * 4)
    A["h"], A["s"], A["r"], A["t"] = U[:, 2] * 10, U[:, 3], np.minimum(U[:, 4] * 20, 255), rng.integers(0, 256, len(U))
    return A


def wegennet(D, weg, fijn):
    """noord_wegen.json: als buiten_wegen.json, met dezelfde nummers voor de kruispunten zodat het aan elkaar past

    open = [nummer, richting] van wegen in buiten_wegen.json die daar aan de rand ophielden en nu verder gaan
    """

    def vrij(P):
        x, y = P[:, 0], P[:, 1]
        in_ = lambda w, n: (x > w + 45) & (x < w + MAAT - 45) & (y > n - MAAT + 45) & (y < n - 45)
        naad = (x > max(WEST, BUITEN[0]) + 45) & (x < min(WEST, BUITEN[0]) + MAAT - 45) & (abs(y - ZUID) < 90)
        return in_(WEST, NOORD) | in_(*BUITEN) | naad

    B = json.load(gzip.open(buiten.NAAM, "rt"))
    buiten.zet(*BUITEN)
    kaart = buiten.vlakken(B, fijn)["weg"]
    namen, punten = [], {}
    oud = buiten.net(B, kaart, fijn, namen, punten)
    assert oud == json.load(open(SITE + "/buiten_wegen.json"))["wegen"], "draai eerst buiten.py"
    nu = buiten.net(B, kaart, fijn, [*namen], {**punten}, vrij)
    buiten.zet(WEST, NOORD)
    n = len(namen)
    uit = buiten.net(D, weg, fijn, namen, punten, vrij, {json.dumps(q[5]) for q in B["net"]})
    # de namen gaan achter die van het andere land aan
    buiten.schrijf_net(
        "noord_wegen.json", namen[n:], uit, open=[[i, b[6]] for i, (a, b) in enumerate(zip(oud, nu)) if a != b]
    )


def maak():
    D = json.load(gzip.open(NAAM, "rt"))
    fijn = 2
    kaart = buiten.vlakken(D, fijn)
    kaart["huis"], kaart["los"] = (np.zeros((MAAT * fijn,) * 2, np.uint8) for _ in "ab")
    for p in D["pand"]:
        for f in p[2]:
            buiten.teken(kaart["huis"], "Polygon", [np.reshape(r, (-1, 3)).tolist() for r in f], fijn)
    # geen boom op of tegen een weg, dijk, spoor, huis of in het water
    los = kaart["los"]
    for P in stroken():
        for a, b in zip(P, P[1:]):
            m = np.round(((np.array([a, b])[:, :2] - (WEST, NOORD)) * (fijn, -fijn)) * 16).astype(np.int32)
            breed = 2 * (max(a[3], b[3]) + 5 + 1.6 * max(a[2], b[2], 0))
            cv2.line(los, m[0].tolist(), m[1].tolist(), 1, round(breed * fijn), cv2.LINE_8, 4)
    for l in json.load(open(SITE + "/spoor.json"))["sporen"]:
        buiten.teken(los, "LineString", np.cumsum(np.reshape(l, (-1, 2)), 0).tolist(), fijn, 13)
    los |= cv2.dilate(kaart["huis"], np.ones((9, 9), np.uint8)) | cv2.dilate(kaart["water"], np.ones((5, 5), np.uint8))
    los |= cv2.dilate(kaart["weg"], np.ones((3, 3), np.uint8))
    vak = (WEST, NOORD, MAAT, 1.0)
    lente, zomer = foto("Actueel_orthoHR", 512, 4, vak, "noord"), foto("Actueel_ortho25", 1024, 1, vak, "noord")
    # op de kaart is een plas soms een vlak, terwijl er op de foto zandbanken in liggen
    zand = cv2.GaussianBlur(lente.astype(np.float32), (0, 0), 2).mean(2) > 88
    zand = cv2.resize(zand.astype(np.uint8), (MAAT * fijn,) * 2, interpolation=cv2.INTER_NEAREST)
    breed = cv2.morphologyEx(kaart["water"], cv2.MORPH_OPEN, np.ones((25, 25), np.uint8))
    kaart["water"][(zand > 0) & (breed > 0)] = 0
    dingen = buitendingen.Dingen(
        D, kaart["weg"], kaart["huis"], fijn, WEST, NOORD, buiten.RAND, buiten.FOUT, kaart["water"]
    )
    dingen.teken(los)
    A = kronen(zomer, lente, *(k.reshape(MAAT, 2, MAAT, 2).max((1, 3)) for k in (los, kaart["weg"])))
    open(SITE + "/noord_bomen.bin", "wb").write(gzip.compress(A.tobytes(), 9, mtime=0))

    # straatnaamborden zitten in een tekening die model.py maakt; die staan er hier nog niet
    dingen.namen.naam, dingen.namen.kom, dingen.namen.erbij = [], [], []
    dingen.schrijf("noord_ding.json")
    buiten.grond(kaart, kaart["huis"], dingen, A, fijn, 4, "noord_grond.bin")
    buiten.plattegrond(D, kaart, fijn, A, 4, "noord_kaart.webp")
    wegennet(D, kaart["weg"], fijn)

    c = land(lente, zomer, D["pad"])
    H = np.zeros((MAAT, MAAT), np.float32)
    for q in np.sort(A, order="h"):
        plek = (int(q["x"] / 4 - WEST), int(NOORD - q["y"] / 4))
        cv2.circle(H, plek, max(1, round(q["r"] / 20 * 0.85)), float(q["h"] / 10 * 0.9), -1)
    zon = buiten.schaduw(H)
    H[:] = 0
    for p in D["pand"]:
        for f in p[2]:
            r = np.reshape(f[0], (-1, 3)) / 100
            cv2.fillPoly(H, [np.stack([r[:, 0] - WEST, NOORD - r[:, 1]], 1).astype(np.int32)], float(r[:, 2].mean()))
    grof = np.ceil(H.reshape(MAAT // 4, 4, MAAT // 4, 4).max((1, 3)).clip(0, 60) * 4).astype(np.uint8)
    dingen.teken(H, True)
    zon = np.minimum(buiten.schaduw(H), 0.22 + 0.78 * zon)
    w = 0.5 + 0.5 * (buiten.rand(kaart["weg"], fijn) - buiten.rand(kaart["water"], fijn))
    # in de schaduw komt nog licht uit de lucht
    im = np.dstack([(srgb(c * (0.42 + 0.58 * zon[..., None])))[..., ::-1], w]).astype(np.float32)
    im = cv2.resize(im, (PUNTEN, PUNTEN), interpolation=cv2.INTER_AREA)
    im = (np.clip(im, 0, 1) * 255 + 0.5).astype(np.uint8)
    cv2.imwrite(SITE + "/noord.webp", im, [cv2.IMWRITE_WEBP_QUALITY, 76])
    buiten.schrijf("noord.bin", buiten.huizen(D["pand"], c, dingen.heg, dingen.hek), grof.tobytes())
    print("huizen", len(D["pand"]), "bomen", len(A), "naald", int((A["s"] == 2).sum()))
    for n in ("noord.webp", "noord.bin", "noord_grond.bin", "noord_bomen.bin"):
        print(n, os.path.getsize(f"{SITE}/{n}") // 1000, "kB")


if __name__ == "__main__":
    haal() if "haal" in sys.argv else maak()
