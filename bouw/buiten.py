"""Het land rond het dorp: huizen en schuren met hun echte vorm, en scherpe wegen, sloten en schaduwen op de luchtfoto.

python bouw/buiten.py haal      open data ophalen (PDOK TOP10NL en 3D BAG) naar bronnen/buiten.json.gz
python bouw/buiten.py wegen     hetzelfde voor het wegenbestand (NWB) alleen: straatnamen en kruispunten
python bouw/buiten.py paden     hetzelfde voor onverharde paden en greppels; draai daarna omgeving.py land
python bouw/buiten.py dingen    hetzelfde voor lantaarns, borden en heggen, zie buitendingen.py
python bouw/buiten.py kaart     alleen het plaatje voor de grote kaart: public/data/buiten_kaart.webp
python bouw/buiten.py           maakt public/data/buiten.bin, buiten_grond.bin, buiten_vlak.webp, buiten_zon.webp en de kaart

Het vak is dat van omg_binnen.webp, met een meter per beeldpunt. Draai dit dus opnieuw na omgeving.py of spoor.py.
buiten_vlak: grijs is gewoon land, lichter is weg en donkerder is water. Er staat in hoe ver de kant is, geen harde rand:
zo blijft hij ook van dichtbij scherp. buiten_zon: hoeveel zon er op de grond komt.
buiten_grond: eerst per halve meter of er iets vast staat (een bit), dan per meter gras, weg, water of huis (twee bits).
Er gaat niets over bewoners mee, ook geen huisnummers.
"""

import functools
import gzip
import json
import struct
import sys
from concurrent.futures import ThreadPoolExecutor

import buitendingen
import cv2
import numpy as np
import shapely
import wegsoort
from omgeving import BIN, RAND, lin
from paden import *
from scipy.ndimage import distance_transform_edt
from shapely.geometry import LineString, Polygon, box
from shapely.strtree import STRtree

NAAM = BRON + "/buiten.json.gz"
WEST, NOORD, MAAT = int(BIN[0]), int(BIN[1]), BIN[2]
MIDDEN = (WEST + MAAT // 2, NOORD - MAAT // 2)
VAK = 512  # zo groot is een stuk dat in een keer wordt getekend
KANT = 2.0  # zoveel meter aan weerszijden van een kant staat op de kaart
ZON = np.array([-0.844, -0.3758, 0.3827])  # x oost, y noord, z omhoog, als in licht.c
FOUT = {"Rykswg": "Rijksweg A27", "Bilthoven 32": "", "Hilversum 33": ""}  # geen echte straatnamen in het NWB
BREED = {"0,5 - 3 meter": 1.7, "3 - 6 meter": 4.2, "6 - 12 meter": 8.0}
DAK, PLAT, MUUR, SCHUUR, GEVEL, HEG = range(6)
GLAD = 9  # hout of zink zonder tekening; 6 tot 8 zijn de hekken
DETAIL, DETAILVAK = 1000, 256  # goten en schoorstenen staan in eigen vakken, die buiten.js alleen dichtbij tekent
OVER = 0.35  # zover steekt een dak over de muur
STEEN = ((0.185, 0.092, 0.062), (0.15, 0.08, 0.058), (0.21, 0.135, 0.09), (0.135, 0.085, 0.066), (0.50, 0.485, 0.45))
STAAL = (0.32, 0.33, 0.33)
BLAD = (0.056, 0.112, 0.012)  # van een heg, zoals in lagen.json
HOUT = ((0.050, 0.062, 0.046), (0.075, 0.058, 0.044), (0.040, 0.042, 0.044), (0.16, 0.17, 0.155))


def zet(west, noord):
    """een ander vak van dezelfde maat, voor noord.py"""
    global WEST, NOORD, MIDDEN
    WEST, NOORD, MIDDEN = west, noord, (west + MAAT // 2, noord - MAAT // 2)


def haal():
    from uitbreiden import OX, OY, RD, TOP, cm, daken, lees, urllib

    def top(a):
        laag, x, y = a
        q = urllib.parse.urlencode(
            {"f": "json", "limit": 1000, "crs": RD, "bbox-crs": RD, "bbox": f"{x},{y},{x + 1024},{y + 1024}"}
        )
        return [
            (laag, f["properties"], f["geometry"]["type"], cm(f["geometry"]["coordinates"]))
            for f in lees(TOP + laag + "/items?" + q)
        ]

    X, Y = range(WEST + OX, WEST + OX + MAAT, 1024), range(NOORD - MAAT + OY, NOORD + OY, 1024)
    with ThreadPoolExecutor(6) as T:
        R = T.map(top, [(l, x, y) for l in ("wegdeel_vlak", "waterdeel_vlak", "waterdeel_lijn") for x in X for y in Y])
        H = T.map(
            lambda a: daken((*a, a[0] + VAK, a[1] + VAK), set()),
            [(x, y) for x in range(X[0], X[0] + MAAT, VAK) for y in range(Y[0], Y[0] + MAAT, VAK)],
        )
        weg, water, gezien = [], [], set()
        for laag, p, soort, c in (f for r in R for f in r):
            k = json.dumps(c)
            if k in gezien or p.get("status") not in (None, "bestaand", "in gebruik"):
                continue
            gezien.add(k)
            if laag == "wegdeel_vlak":
                # de snelweg heeft een eigen model, en over een viaduct gaat hier niets
                if "autosnelweg" not in str(p["typeweg"]) and p["verhardingstype"] == "verhard":
                    weg.append([soort, c])
            elif "greppel" not in str(p["typewater"]):
                water.append([soort, c, BREED.get(p.get("breedteklasse"), 1.7)])
        panden = {}
        for nr, jaar, _, _, opp, F in (p for h in H for p in h):
            panden[nr] = [jaar, opp, F]
    x0, y0, x1, y1 = (v * 100 for v in RAND)
    P = []
    for jaar, opp, F in panden.values():
        c = np.concatenate([np.reshape(r, (-1, 3)) for f in F for r in f]).mean(0)
        if not (x0 < c[0] < x1 and y0 < c[1] < y1):
            P.append([jaar, opp, F])
    P.sort(key=lambda p: (p[2][0][0][0], p[2][0][0][1]))
    t = json.dumps(dict(pand=P, weg=weg, water=water), separators=(",", ":")).encode()
    open(NAAM, "wb").write(gzip.compress(t, 9, mtime=0))
    print("panden", len(P), "wegen", len(weg), "water", len(water))


def haal_paden():
    """onverharde paden en droge greppels: [soort, vorm, 0 zandpad, 1 halfverhard of 2 greppel]"""
    from uitbreiden import OX, OY, RD, TOP, cm, lees, urllib

    def top(a):
        laag, x, y = a
        vak = f"{x},{y},{x + 1024},{y + 1024}"
        q = {"f": "json", "limit": 1000, "crs": RD, "bbox-crs": RD, "bbox": vak}
        return [(laag, f) for f in lees(TOP + laag + "/items?" + urllib.parse.urlencode(q))]

    X, Y = range(WEST + OX, WEST + OX + MAAT, 1024), range(NOORD - MAAT + OY, NOORD + OY, 1024)
    with ThreadPoolExecutor(6) as T:
        R = T.map(top, [(l, x, y) for l in ("wegdeel_vlak", "waterdeel_lijn") for x in X for y in Y])
    uit = {}
    for laag, f in (f for r in R for f in r):
        p, g = f["properties"], f["geometry"]
        if laag == "waterdeel_lijn":
            soort = 2 if "greppel" in str(p["typewater"]) else None
        else:
            soort = {"onverhard": 0, "onbekend": 0, "half verhard": 1}.get(p["verhardingstype"])
        if soort is not None and p.get("status") in (None, "bestaand", "in gebruik"):
            q = [g["type"], cm(g["coordinates"]), soort]
            uit[json.dumps(q)] = q
    bewaar("pad", [uit[k] for k in sorted(uit)])


def bewaar(naam, L):
    D = json.load(gzip.open(NAAM, "rt"))
    D[naam] = L
    t = json.dumps(D, separators=(",", ":"), ensure_ascii=False).encode()
    open(NAAM, "wb").write(gzip.compress(t, 9, mtime=0))
    print(naam, len(L))


def wegvakken():
    """het wegennet: per stuk [naam, soort, rijrichting, van kruispunt, naar kruispunt, lijn in cm]"""
    from uitbreiden import OX, OY, RD, cm, lees, urllib

    U = "https://api.pdok.nl/rws/nationaal-wegenbestand-wegen/ogc/v1/collections/wegvakken/items?"
    nu = {}
    for x in range(WEST + OX, WEST + OX + MAAT, 1024):
        for y in range(NOORD - MAAT + OY, NOORD + OY, 1024):
            vak = f"{x},{y},{x + 1024},{y + 1024}"
            for f in lees(
                U + urllib.parse.urlencode({"f": "json", "limit": 1000, "crs": RD, "bbox-crs": RD, "bbox": vak})
            ):
                p, g = f["properties"], f["geometry"]
                c = g["coordinates"][0] if g["type"] == "MultiLineString" else g["coordinates"]
                soort = "snelweg" if p["wegbehsrt"] == "R" else p["bst_code"]
                nu[p["wvk_id"]] = [p["stt_naam"], soort, p["rijrichtng"], p["jte_id_beg"], p["jte_id_end"], cm(c)]
    return [nu[k] for k in sorted(nu)]


def teken(m, soort, c, fijn, breed=0):
    """een vlak of lijn in cm op een kaart met fijn beeldpunten per meter"""
    om = lambda r: np.round(((np.array(r, float)[:, :2] / 100 - (WEST, NOORD)) * (fijn, -fijn) - 0.5) * 16).astype(
        np.int32
    )
    if soort == "LineString":
        cv2.polylines(m, [om(c)], False, 1, max(1, round(breed * fijn)), cv2.LINE_8, 4)
    elif soort == "MultiLineString":
        for l in c:
            teken(m, "LineString", l, fijn, breed)
    else:
        for p in [c] if soort == "Polygon" else c:
            cv2.fillPoly(m, [om(r) for r in p], 1, cv2.LINE_8, 4)


def dakkleur(q):
    """de foto is bijgekleurd voor gras, dus van een dak telt alleen hoe licht hij is en of hij rood is"""
    l = float(np.clip(q @ (0.3, 0.6, 0.1), 0.05, 0.3)) * 0.68
    rood = np.clip((q[0] / max(q[1], 1e-3) - 1.08) * 4, 0, 1)
    return l * ((1 - rood) * np.array([1.04, 0.99, 0.95]) + rood * np.array([1.75, 0.72, 0.42]))


def rand(m, fijn):
    """0 = ver ernaast, 0.5 = precies op de kant, 1 = ruim erin"""
    d = cv2.distanceTransform(m, cv2.DIST_L2, 5) - cv2.distanceTransform(1 - m, cv2.DIST_L2, 5)
    d = np.clip(0.5 + d / fijn / KANT / 2, 0, 1)
    return cv2.resize(d, (MAAT, MAAT), interpolation=cv2.INTER_AREA)


def schaduw(H):
    """zon op de grond: loop vanaf elke plek naar de zon toe en kijk of er iets hoogs in de weg staat"""
    s, klim = np.ones(H.shape, np.float32), ZON[2] / np.hypot(*ZON[:2])
    r = ZON[:2] / np.hypot(*ZON[:2])
    for d in np.arange(0.7, H.max() / klim, 0.8):
        M = np.float32([[1, 0, -r[0] * d], [0, 1, r[1] * d]])
        # verder van de schaduwgever wordt de rand zachter
        s = np.minimum(s, np.clip((d * klim - cv2.warpAffine(H, M, H.shape[::-1])) / (0.2 + d * 0.02) + 0.5, 0, 1))
    return s


def huizen(P, foto, heggen, hekken):
    """hoekpunten en driehoeken van alle panden, heggen en hekken, per vak"""
    rng = np.random.default_rng(11)
    vakken = {}

    def vlak4(k, zaad, hoek, n, soort, kleur, maat=(0, 0)):
        """een vierhoek; hoek = vier keer (plek, a, b)"""
        i = [punt(k, zaad, p, n, soort, kleur, a, b, *maat) for p, a, b in hoek]
        k[1].extend((i[0], i[1], i[2], i[0], i[2], i[3]))

    def overstek(k, zaad, a, b, n, tint, goot, u, v, maat):
        """het dak loopt door tot over de muur van a naar b, met een goot eronder"""
        l = np.hypot(*(b - a)[:2])
        m = np.array([(b - a)[1], -(b - a)[0], 0]) / l
        zak = OVER * np.hypot(*n[:2]) / n[2]
        uit = m * OVER - (0, 0, zak)
        schuin = np.hypot(OVER, zak)
        onder, diep = np.array([0, 0, 0.15]), m * 0.02
        vlak4(
            k,
            zaad,
            ((a + uit, u[0], v - schuin), (b + uit, u[1], v - schuin), (b, u[1], v), (a, u[0], v)),
            n,
            DAK,
            tint,
            maat,
        )
        c, d = a + uit + diep + (0, 0, 0.03), b + uit + diep + (0, 0, 0.03)
        vlak4(k, zaad, ((c - onder, 0, 0), (d - onder, l, 0), (d, l, 0), (c, 0, 0)), m, GLAD, goot)
        e, g = a - (0, 0, zak + 0.12), b - (0, 0, zak + 0.12)
        vlak4(k, zaad, ((e, 0, 0), (g, l, 0), (d - onder, l, 0), (c - onder, 0, 0)), (0, 0, -1), GLAD, goot)

    def schoorsteen(k, zaad, p, u, steen):
        """een gemetselde schoorsteen op de nok; u = de richting van de nok"""
        w = np.array([-u[1], u[0], 0])
        P = [p + u * x * 0.34 + w * y * 0.26 for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        z0, z1 = np.array([0, 0, -0.7]), np.array([0, 0, 0.85])
        for a, b in zip(P, P[1:] + P[:1]):
            l = np.linalg.norm(b - a)
            n = np.array([(b - a)[1], -(b - a)[0], 0]) / l
            vlak4(
                k,
                zaad,
                ((a + z0, 0, 0), (b + z0, l, 0), (b + z1, l, 1.55), (a + z1, 0, 1.55)),
                n,
                GEVEL,
                steen,
                (l, 1.55),
            )
        vlak4(k, zaad, [(q + z1, 0, 0) for q in P], (0, 0, 1), GLAD, (0.05, 0.045, 0.04))

    def punt(k, zaad, p, n, soort, kleur, a, b, l, h):
        K = np.clip(np.sqrt(np.clip(kleur, 0, 1)) * 255, 0, 255).astype(int)
        k[0].append(
            struct.pack(
                "<4h4b4B4H",
                *(round((p[0] - MIDDEN[0]) * 15.9), round(p[2] * 100), round(-(p[1] - MIDDEN[1]) * 15.9), soort),
                *(round(v * 127) for v in (n[0], n[2], -n[1])),
                0,
                *K,
                zaad,
                *(min(65535, max(0, round(v * 100))) for v in (a, b, l, h)),
            )
        )
        return len(k[0]) - 1

    for jaar, opp, F in P:
        V = [[np.reshape(r, (-1, 3)) / 100 for r in f] for f in F]
        top = max(r[:, 2].max() for f in V for r in f)
        if top < 1.6:
            continue
        c = np.concatenate([r for f in V for r in f]).mean(0)
        if abs(c[0] - MIDDEN[0]) > MAAT / 2 - 20 or abs(c[1] - MIDDEN[1]) > MAAT / 2 - 20:
            continue
        schuur = opp > 260 or opp < 45 or top < 3.6
        hout = schuur and rng.random() < 0.7
        steen = HOUT[rng.integers(len(HOUT))] if hout else STEEN[rng.choice(5, p=(0.3, 0.25, 0.2, 0.15, 0.1))]
        steen = np.array(steen) * rng.uniform(0.85, 1.12)
        # welke randen horen bij twee dakvlakken, op dezelfde hoogte? Daar staat geen muur
        deel = {}
        for f in V:
            for r in f:
                for a, b in zip(r, np.roll(r, -1, 0)):
                    k = tuple(np.round(np.concatenate([a, b]) * 20).astype(int))
                    deel[k] = deel.get(k, 0) + 1
        vlak = []
        for f in V:
            n = np.zeros(3)
            for a, b in zip(f[0], np.roll(f[0], -1, 0)):
                n += np.cross(a, b)
            if np.linalg.norm(n) < 0.05:
                continue
            n /= np.linalg.norm(n)
            if n[2] < 0.05:
                continue
            u = ((f[0][:, 0] - WEST).astype(int), (NOORD - f[0][:, 1]).astype(int))
            i0, i1, j0, j1 = u[0].min(), u[0].max() + 1, u[1].min(), u[1].max() + 1
            if i0 < 0 or j0 < 0 or i1 > MAAT or j1 > MAAT:
                continue
            m = np.zeros((j1 - j0, i1 - i0), np.uint8)
            cv2.fillPoly(m, [np.stack([u[0] - i0, u[1] - j0], 1).astype(np.int32)], 1)
            q = foto[j0:j1, i0:i1][m > 0]
            vlak.append((f, n, np.median(q, 0) if len(q) else np.array([0.12, 0.1, 0.09]), len(q)))
        if not vlak:
            continue
        # op de foto ligt een kant van het dak in de schaduw; het hele dak krijgt de kleur van de zonkant
        licht = dakkleur(max(vlak, key=lambda q: q[2].sum() * (1 if q[3] > 8 else 0.5))[2])
        k = vakken.setdefault((int((c[0] - WEST) // VAK), int((NOORD - c[1]) // VAK)), ([], []))
        zaad = int(rng.integers(256))
        fijn = vakken.setdefault((DETAIL + int((c[0] - WEST) // DETAILVAK), int((NOORD - c[1]) // DETAILVAK)), ([], []))
        goot = ((0.5, 0.5, 0.48), (0.5, 0.5, 0.48), (0.42, 0.4, 0.34), (0.07, 0.075, 0.07))[zaad % 4]
        nok = None

        for f, n, kleur, _ in vlak:
            schuin = n[2] < 0.97
            e = np.array([-n[1], n[0], 0]) / max(1e-6, np.hypot(n[0], n[1])) if schuin else np.array([1.0, 0, 0])
            g = np.cross(n, e)
            p2 = [np.stack([(r - f[0][0]) @ e, (r - f[0][0]) @ g], 1) for r in f]
            laag = [min(q[:, i].min() for q in p2) - i for i in (0, 1)]  # een meter speling voor het overstek
            maat = [max(q[:, i].max() for q in p2) - laag[i] for i in (0, 1)] if schuin and not schuur else (0, 0)
            pol = shapely.make_valid(Polygon(p2[0], p2[1:]))
            tint = licht if schuin else dakkleur(kleur) * 0.8
            for t in shapely.constrained_delaunay_triangles(pol).geoms if pol.area > 0.05 else ():
                d = np.array(t.exterior.coords)[:3]
                i = [
                    punt(
                        k,
                        zaad,
                        f[0][0] + e * a + g * b,
                        n,
                        DAK if schuin else PLAT,
                        tint,
                        a - laag[0],
                        b - laag[1],
                        *maat,
                    )
                    for a, b in d
                ]
                x = np.cross(*(np.append(d[j] - d[0], 0) for j in (1, 2)))[2]
                k[1].extend(i if x > 0 else i[::-1])
            for r in f:
                for a, b in zip(r, np.roll(r, -1, 0)):
                    l = np.hypot(*(b - a)[:2])
                    vlakke = schuin and not schuur and abs(a[2] - b[2]) < 0.12
                    samen = tuple(np.round(np.concatenate([b, a]) * 20).astype(int)) in deel
                    if vlakke and samen and l > 2.5 and a[2] > top - 0.4 and top > 5 and (nok is None or l > nok[0]):
                        nok = (l, a, b)
                    if (
                        vlakke
                        and not samen
                        and l > 1
                        and n[2] > 0.5
                        and a[2] > 2
                        and (np.cross(b - a, (0, 0, 1)) @ n) > 0
                    ):
                        q = np.array([(a - f[0][0]) @ e, (b - f[0][0]) @ e]) - laag[0]
                        overstek(fijn, zaad, a, b, n, tint, goot, q, (a - f[0][0]) @ g - laag[1], maat)
                    if l < 0.15 or tuple(np.round(np.concatenate([b, a]) * 20).astype(int)) in deel:
                        continue
                    m = np.array([(b - a)[1], -(b - a)[0], 0]) / l
                    s = SCHUUR if hout else MUUR if abs(a[2] - b[2]) < 0.3 else GEVEL
                    h = min(a[2], b[2])
                    i = [
                        punt(k, zaad, (*q[:2], z), m, s, steen, u, z, l, h)
                        for q, z, u in ((a, 0, 0), (b, 0, l), (b, b[2], l), (a, a[2], 0))
                    ]
                    k[1].extend((i[0], i[1], i[2], i[0], i[2], i[3]))
        if nok:
            l, a, b = nok
            u = (b - a) / np.linalg.norm(b - a)
            schoorsteen(fijn, zaad, a + (b - a) * (0.5 + (0.5 - min(0.9 / l, 0.3)) * (1 if zaad & 4 else -1)), u, steen)
    vakken = {k: q for k, q in vakken.items() if q[0]}
    for x0, y0, x1, y1, h, dik in heggen:
        k = vakken.setdefault((int(((x0 + x1) / 2 - WEST) // VAK), int((NOORD - (y0 + y1) / 2) // VAK)), ([], []))
        zaad = int(rng.integers(256))
        l = np.hypot(x1 - x0, y1 - y0)
        u = np.array([x1 - x0, y1 - y0]) / l
        w = np.array([u[1], -u[0]]) * dik / 2
        a, b = np.array([x0, y0]), np.array([x1, y1])
        H = [a + w, b + w, b - w, a - w]
        for p, q in zip(H, H[1:] + H[:1]):
            m = np.hypot(*(q - p))
            n = ((q - p)[1] / m, -(q - p)[0] / m, 0)
            i = [
                punt(k, zaad, (*c, z), n, HEG, BLAD, s, z, m, h)
                for c, s, z in ((p, 0, 0), (q, m, 0), (q, m, h), (p, 0, h))
            ]
            k[1].extend((i[0], i[1], i[2], i[0], i[2], i[3]))
        i = [
            punt(k, zaad, (*c, h), (0, 0, 1), HEG, BLAD, s, t, l, h)
            for c, s, t in zip(H, (0, l, l, 0), (0, 0, dik, dik))
        ]
        k[1].extend((i[0], i[1], i[2], i[0], i[2], i[3]))
    for x0, y0, x1, y1, h, soort in hekken:
        if min(x0, x1) < WEST or max(x0, x1) > WEST + MAAT or max(y0, y1) > NOORD or min(y0, y1) < NOORD - MAAT:
            continue
        # een plat vlak met twee kanten, de shader laat weg waar geen paal of draad is
        k = vakken.setdefault((int(((x0 + x1) / 2 - WEST) // VAK), int((NOORD - (y0 + y1) / 2) // VAK)), ([], []))
        zaad = int(rng.integers(256))
        l = np.hypot(x1 - x0, y1 - y0)
        for kant, a, b in ((0, (x0, y0), (x1, y1)), (1, (x1, y1), (x0, y0))):
            n = ((b[1] - a[1]) / l, -(b[0] - a[0]) / l, 0)
            van, tot = (l, 0) if kant else (0, l)
            hoek = ((a, van, 0), (b, tot, 0), (b, tot, h), (a, van, h))
            i = [punt(k, zaad, (*c, z), n, soort, STAAL, t, z, l, h) for c, t, z in hoek]
            k[1].extend((i[0], i[1], i[2], i[0], i[2], i[3]))
    return vakken


def grond(kaart, huis, dingen, A, fijn, per=8, naam="buiten_grond.bin"):
    """waar je niet doorheen kunt, en wat voor grond er ligt; per = vakjes per meter in de lijst met bomen A"""
    vast = huis | kaart["water"]
    dingen.teken(vast)
    spoor = np.zeros_like(huis)
    for l in json.load(open(SITE + "/spoor.json"))["sporen"]:
        teken(spoor, "LineString", np.cumsum(np.reshape(l, (-1, 2)), 0).tolist(), fijn, 4.8)
    vast[(spoor > 0) & (kaart["weg"] == 0)] = 1
    i, j = ((A["x"] / per - WEST) * fijn).astype(int), ((NOORD - A["y"] / per) * fijn).astype(int)
    binnen = (i >= 0) & (j >= 0) & (i < MAAT * fijn) & (j < MAAT * fijn)
    vast[j[binnen], i[binnen]] = 1
    soort = np.zeros((MAAT, MAAT), np.uint8)
    for n, m in ((1, kaart["weg"]), (2, kaart["water"]), (3, huis)):
        soort[m[1::2, 1::2] > 0] = n
    s = soort.reshape(MAAT, -1, 4)
    s = s[..., 0] | s[..., 1] << 2 | s[..., 2] << 4 | s[..., 3] << 6
    data = np.packbits(vast, axis=1, bitorder="little").tobytes() + s.tobytes()
    open(f"{SITE}/{naam}", "wb").write(gzip.compress(data, 9, mtime=0))


def vak_binnen(P):
    """ligt elk punt ruim binnen dit vak"""
    return (abs(P[:, 0] - MIDDEN[0]) < MAAT / 2 - 45) & (abs(P[:, 1] - MIDDEN[1]) < MAAT / 2 - 45)


def net(D, weg, fijn, namen, punten, vrij=vak_binnen, sla=()):
    """straatnamen, het verkeer en de strepen, voor public/data/buiten_wegen.json; namen en punten worden aangevuld

    wegen: [naam, soort, halve breedte in dm, begin, eind, [x, y, dx, dy, ...] in dm, richting, woonstraat], zie wegen.py
    soort: 0 weg, 1 fietspad, 2 snelweg, 3 alleen een naam. richting: 0 beide kanten, 1 heen, 2 geen verkeer
    vrij = waar verkeer mag komen, sla = lijnen die al ergens anders in zitten
    """
    breed = cv2.distanceTransform(weg, cv2.DIST_L2, 5) / fijn
    dorp = box(*RAND)
    spoor = [
        LineString(np.cumsum(np.reshape(l, (-1, 2)), 0) / 100) for l in json.load(open(SITE + "/spoor.json"))["sporen"]
    ]
    dicht = shapely.union_all(spoor + [LineString(np.array(n[5]) / 100) for n in D["net"] if n[1] == "snelweg"])
    huis = STRtree([shapely.Point(np.mean(np.reshape(p[2][0][0], (-1, 3))[:, :2], 0) / 100) for p in D["pand"]])
    uit = []
    for naam, bst, kant, a, e, c in D["net"]:
        P = np.array(c, float) / 100
        lijn = LineString(P)
        if dorp.contains(lijn) or not vak_binnen(P).any() or json.dumps(c) in sla:
            continue
        soort = {"RB": 0, "HR": 0, "NRB": 0, "FP": 1, "snelweg": 2}.get(bst, 3)
        if soort < 2:
            P = recht(P)[0]
            lijn = LineString(P)
        q = np.array([lijn.interpolate(s).coords[0] for s in np.arange(0, lijn.length + 0.1, 4)])
        i = np.clip(((q[:, 0] - WEST) * fijn).astype(int), 0, MAAT * fijn - 1)
        j = np.clip(((NOORD - q[:, 1]) * fijn).astype(int), 0, MAAT * fijn - 1)
        h = float(np.clip(np.percentile(breed[j, i], 35), 1.0, 5.0))
        if any(t in naam for t in "0123456789") and soort != 2 or naam in ("", "Fietspad"):
            naam = ""
        naam = FOUT.get(naam, naam)
        if naam and naam not in namen:
            namen.append(naam)
        # door een rij huizen rijd je rustig en staan er geen strepen
        straat = len(huis.query(lijn, "dwithin", 32)) / max(lijn.length, 60) > 0.035
        richting = 2 if soort > 1 or not vrij(P).all() or lijn.intersects(dicht) else 0 if kant != "H" else 1
        k = np.round(lijn.simplify(0.12).coords[:] if lijn.length > 1 else P, 1) * 10
        k = k.astype(int)
        d = np.vstack([k[:1], np.diff(k, axis=0)]).ravel().tolist()
        a, e = (punten.setdefault(v, len(punten)) for v in (a, e))
        uit.append([namen.index(naam) + 1 if naam else 0, soort, round(h * 10), a, e, d, richting, int(straat)])
    return uit


def schrijf_net(bestand, namen, uit, **meer):
    t = json.dumps(dict(namen=namen, wegen=uit, **meer), separators=(",", ":"), ensure_ascii=False)
    open(f"{SITE}/{bestand}", "w").write(t)
    print("wegen", len(uit), "namen", len(namen), "woonstraten", sum(u[7] for u in uit), len(t) // 1000, "kB")


def stukken(V, I, most=65000):
    """een nummer van een hoekpunt past in twee bytes: een te vol vak wordt in tweeen geknipt, tussen twee vlakken in"""
    if len(V) <= most:
        return [(V, I)]
    I = np.reshape(I, (-1, 3))
    # hoekpunten van een vlak staan bij elkaar, dus knip waar geen driehoek over de grens heen ligt
    grens = len(V) // 2
    while ((I.min(1) < grens) & (I.max(1) >= grens)).any():
        grens += 1
    voor = I.max(1) < grens
    return stukken(V[:grens], I[voor].ravel()) + stukken(V[grens:], (I[~voor] - grens).ravel())


def schrijf(naam, vakken, hoog=b""):
    """kop: aantal vakken; per vak x, y, hoekpunten, hoeken. Dan alle hoekpunten, dan de hoogte per 4 m, dan alle hoeken"""
    kop, pv, pi = [], b"", b""
    delen = [(a, b, *q) for (a, b), (V, I) in sorted(vakken.items()) for q in stukken(V, I)]
    for a, b, V, I in delen:
        kop += [a, b, len(V), len(I)]
        pv += b"".join(V)
        pi += np.array(I, "<u2").tobytes()
    data = struct.pack("<I", len(delen)) + np.array(kop, "<u4").tobytes() + pv + hoog + pi
    open(f"{SITE}/{naam}", "wb").write(gzip.compress(data, 9, mtime=0))
    print(naam, "driehoeken", len(pi) // 6, "punten", len(pv) // 24)


@functools.cache
def baan(naam):
    """hoe breed de echte weg is per halve meter, en waar het midden van de dichtstbijzijnde weg ligt"""
    west, noord, _ = wegsoort.VLAK[naam]
    breed = cv2.distanceTransform((wegsoort.teken(west, noord, 2) > 0).astype(np.uint8), cv2.DIST_L2, 5) / 2
    leeg = (breed < 1).astype(np.uint8)
    ver, nr = cv2.distanceTransformWithLabels(leeg, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    j, i = np.nonzero(leeg == 0)
    # het nummer van een beeldpunt is niet zijn plek: zoek die op
    plek = np.zeros((nr.max() + 1, 2), np.float32)
    plek[nr[j, i]] = np.stack([west + (i + 0.5) / 2, noord - (j + 0.5) / 2], 1)
    return west, noord, breed, ver / 2, nr, plek


def recht(P):
    """legt een lijn uit het wegenbestand op de echte weg, want in het bos ligt hij er soms een paar meter naast

    geeft de punten, en per punt of er wel een echte weg is"""
    lijn = LineString(P)
    n = max(int(np.ceil(lijn.length / 4)), 1)
    s = np.unique(
        np.concatenate([np.linspace(0, lijn.length, n + 1), shapely.line_locate_point(lijn, shapely.points(P))])
    )
    Q = shapely.get_coordinates(shapely.line_interpolate_point(lijn, s))
    R, is_ = Q.copy(), np.zeros(len(Q), bool)
    west, zuid, oost, noord = RAND
    dorp = (Q[:, 0] > west) & (Q[:, 0] < oost) & (Q[:, 1] > zuid) & (Q[:, 1] < noord)
    for naam in wegsoort.VLAK:
        w, n, breed, ver, nr, plek = baan(naam)
        i, j = np.floor((Q - (w, n)) * (2, -2)).astype(int).T
        k = np.flatnonzero((i >= 0) & (j >= 0) & (i < len(breed)) & (j < len(breed)) & ~is_)
        j, i = j[k], i[k]
        is_[k] = (ver[j, i] < 6) | (breed[j, i] > 0.4)
        # het dorp heeft zijn eigen lijnen, zie wegen.py
        k_ = (breed[j, i] < 0.8) & (ver[j, i] < 6) & ~dorp[k]
        R[k[k_]] = plek[nr[j[k_], i[k_]]]
    return R, is_


def vlakken(D, fijn):
    """waar weg en water ligt"""
    kaart = {}
    m = np.zeros((MAAT * fijn, MAAT * fijn), np.uint8)
    for q in D["water"]:
        teken(m, q[0], q[1], fijn, q[2] if len(q) > 2 else 0)
    kaart["water"] = m
    kaart["weg"] = (wegsoort.teken(WEST, NOORD, fijn) > 0).astype(np.uint8)
    # een weg die in de BGT ontbreekt komt van de lijn uit het wegenbestand
    m = np.zeros_like(kaart["weg"])
    for _, bst, _, _, _, c in D["net"]:
        if bst in ("RB", "HR", "FP") and not box(*RAND).contains(LineString(np.array(c) / 100)):
            P, is_ = recht(np.array(c, float) / 100)
            for i in np.flatnonzero(~is_[1:] | ~is_[:-1]):
                teken(m, "LineString", (P[i : i + 2] * 100).tolist(), fijn, 2.0 if bst == "FP" else 3.4)
    kaart["weg"] |= m
    kaart["water"][kaart["weg"] > 0] = 0  # een sloot gaat onder de weg door
    return kaart


def bomen():
    bron = gzip.decompress(open(SITE + "/omg_bomen.bin", "rb").read())
    return np.frombuffer(bron, dtype=[("x", "<i2"), ("y", "<i2"), ("h", "u1"), ("s", "u1"), ("r", "u1"), ("t", "u1")])


def uit_het_water(A, kaart, fijn, ver=4.0):
    """een boom in een sloot of vijver hoort op de kant: vlakbij schuift hij daarheen, middenin was het een vergissing"""
    nat = cv2.dilate(kaart["water"], np.ones((3, 3), np.uint8)) > 0
    vrij = ~nat & (cv2.dilate(kaart["weg"], np.ones((3, 3), np.uint8)) == 0)
    i = np.floor((A["x"] / 8 - WEST) * fijn).astype(int).clip(0, MAAT * fijn - 1)
    j = np.floor((NOORD - A["y"] / 8) * fijn).astype(int).clip(0, MAAT * fijn - 1)
    d, (jj, ii) = distance_transform_edt(~vrij, return_indices=True)
    fout = nat[j, i]
    over = fout & (d[j, i] <= ver * fijn)
    A = A.copy()
    A["x"][over] = np.round((WEST + (ii[j, i] + 0.5) / fijn) * 8)[over]
    A["y"][over] = np.round((NOORD - (jj[j, i] + 0.5) / fijn) * 8)[over]
    print("bomen uit het water: op de kant", int(over.sum()), "weg", int((fout & ~over).sum()))
    return A[~fout | over]


def plattegrond(D, kaart, fijn, A, per=8, naam="buiten_kaart.webp"):
    """het land op de grote kaart, twee meter per beeldpunt, in de kleuren van kaart.py"""
    im = np.full((MAAT, MAAT, 3), (214, 230, 192), np.float32)

    def verf(m, kleur, dek=1.0):
        a = m if m.shape[0] == MAAT else cv2.resize(m.astype(np.float32), (MAAT, MAAT), interpolation=cv2.INTER_AREA)
        a = a.astype(np.float32)[..., None] * dek
        im[:] = im * (1 - a) + np.array(kleur, np.float32) * a

    kroon = np.zeros((MAAT, MAAT), np.uint8)
    for q in A:
        cv2.circle(kroon, (int(q["x"] / per - WEST), int(NOORD - q["y"] / per)), max(1, round(q["r"] / 20)), 1, -1)
    # veel bomen bij elkaar zijn een bos
    bos = cv2.blur(kroon.astype(np.float32), (41, 41))
    verf(cv2.GaussianBlur((bos > 0.33).astype(np.float32), (0, 0), 3), (140, 178, 122))
    verf(kaart["water"], (142, 190, 222))
    verf(kroon, (98, 132, 78), 0.45)
    leeg = lambda: np.zeros((MAAT * fijn, MAAT * fijn), np.uint8)
    spoor, snel, huis, schuur = leeg(), leeg(), leeg(), leeg()
    for l in json.load(open(SITE + "/spoor.json"))["sporen"]:
        teken(spoor, "LineString", np.cumsum(np.reshape(l, (-1, 2)), 0).tolist(), fijn, 2.4)
    for q in D["net"]:
        if q[1] == "snelweg":
            teken(snel, "LineString", q[5], fijn, 13)
    for _, opp, F in D["pand"]:
        for f in F:
            teken(huis if opp > 50 else schuur, "Polygon", [np.reshape(r, (-1, 3)).tolist() for r in f], fijn)
    verf(spoor, (110, 108, 106))
    verf(snel, (150, 146, 140))
    verf(kaart["weg"], (255, 255, 255))
    verf(schuur, (214, 164, 158))
    verf(huis, (178, 74, 66))
    im = cv2.resize(im, (MAAT // 2, MAAT // 2), interpolation=cv2.INTER_AREA)
    n = f"{SITE}/{naam}"
    cv2.imwrite(n, im[..., ::-1].round().astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 80])
    print("kaart", os.path.getsize(n) // 1000, "kB")


def maak():
    D = json.load(gzip.open(NAAM, "rt"))
    fijn = 2
    kaart = vlakken(D, fijn)
    w = 0.5 + 0.5 * (rand(kaart["weg"], fijn) - rand(kaart["water"], fijn))
    cv2.imwrite(SITE + "/buiten_vlak.webp", (w * 255 + 0.5).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 82])

    foto = cv2.imread(SITE + "/omg_binnen.webp")[..., ::-1]
    foto = lin(foto.astype(np.float32) / 255)
    H = np.zeros((MAAT, MAAT), np.float32)
    # bomen die op een huis, een weg of in een sloot staan, zijn een vergissing van de foto
    A = bomen()
    G = [
        shapely.union_all([shapely.make_valid(Polygon(np.reshape(f[0], (-1, 3))[:, :2] / 100)) for f in p[2]])
        for p in D["pand"]
    ]
    raakt = np.zeros(len(A), bool)
    raakt[STRtree(G).query(shapely.points(A["x"] / 8, A["y"] / 8), "dwithin", 0.8)[0]] = True
    i, j = ((A["x"] / 8 - WEST) * fijn).astype(int), ((NOORD - A["y"] / 8) * fijn).astype(int)
    raakt |= kaart["weg"][np.clip(j, 0, MAAT * fijn - 1), np.clip(i, 0, MAAT * fijn - 1)] > 0
    A = uit_het_water(A[~raakt], kaart, fijn)
    open(SITE + "/omg_bomen.bin", "wb").write(gzip.compress(A.tobytes(), 9, mtime=0))
    huis = np.zeros_like(kaart["weg"])
    for p in D["pand"]:
        for f in p[2]:
            teken(huis, "Polygon", [np.reshape(r, (-1, 3)).tolist() for r in f], fijn)
    dingen = buitendingen.Dingen(D, kaart["weg"], huis, fijn, WEST, NOORD, RAND, FOUT, kaart["water"])
    dingen.schrijf()
    grond(kaart, huis, dingen, A, fijn)
    namen = []
    schrijf_net("buiten_wegen.json", namen, net(D, kaart["weg"], fijn, namen, {}))
    plattegrond(D, kaart, fijn, bomen())
    for q in np.sort(A, order="h"):
        cv2.circle(
            H,
            (int(q["x"] / 8 - WEST), int(NOORD - q["y"] / 8)),
            max(1, round(q["r"] / 20 * 0.85)),
            float(q["h"] / 10 * 0.9),
            -1,
        )
    zb = schaduw(H)
    H[:] = 0
    for p in D["pand"]:
        for f in p[2]:
            r = np.reshape(f[0], (-1, 3)) / 100
            cv2.fillPoly(H, [np.stack([r[:, 0] - WEST, NOORD - r[:, 1]], 1).astype(np.int32)], float(r[:, 2].mean()))
    dingen.teken(H, True)
    zon = np.minimum(schaduw(H), 0.22 + 0.78 * zb)
    # tegen een muur en onder een kroon valt ook minder licht uit de lucht
    voet = cv2.GaussianBlur((H > 0).astype(np.float32), (0, 0), 1.6)
    zon *= 1 - 0.45 * np.clip(voet * 1.6, 0, 1)
    cv2.imwrite(SITE + "/buiten_zon.webp", (zon * 255 + 0.5).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 74])

    vakken = huizen(D["pand"], foto, dingen.heg, dingen.hek)
    grof = H.reshape(MAAT // 4, 4, MAAT // 4, 4).max((1, 3))
    schrijf("buiten.bin", vakken, np.ceil(grof.clip(0, 60) * 4).astype(np.uint8).tobytes())
    print("huizen", len(D["pand"]), "bomen weg", int(raakt.sum()))
    for n in ("buiten.bin", "buiten_grond.bin", "buiten_vlak.webp", "buiten_zon.webp", "omg_bomen.bin"):
        print(n, os.path.getsize(f"{SITE}/{n}") // 1000, "kB")


if __name__ == "__main__":
    if "haal" in sys.argv:
        haal()
    if "haal" in sys.argv or "wegen" in sys.argv:
        bewaar("net", wegvakken())
    if "haal" in sys.argv or "paden" in sys.argv:
        haal_paden()
    if "haal" in sys.argv or "dingen" in sys.argv:
        bewaar("ding", buitendingen.haal(WEST, NOORD, MAAT, RAND))
    if {"haal", "wegen", "paden", "dingen"} & set(sys.argv):
        pass
    elif "kaart" in sys.argv:
        D = json.load(gzip.open(NAAM, "rt"))
        plattegrond(D, vlakken(D, 2), 2, bomen())
    else:
        maak()
