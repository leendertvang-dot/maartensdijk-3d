"""Winkelpuien: stijlen, deuren, een band en zonwering, en achter het glas een winkel waar je in kijkt.

De winkel zelf is geen model. Elke ruit krijgt mee in welke kamer hij uitkijkt: waar die begint, hoe breed hij is en wat voor
winkel het is. De shader (src/winkel.js) rekent uit wat je door het glas ziet, en dat schuift mee als je erlangs loopt.

Er staat nergens een naam of logo, ook niet op de band. Welke soort winkel waar zit, is een aanname.

  pui(p, g, s0, s1, soort, ...)   een hele pui op gevel g, van s0 tot s1 meter vanaf de linkerkant
  glas(g, kamer, s, z, b, h)      een losse ruit in een kamer
  stoep(g, s0, s1, soort, ...)    wat er buiten staat: kratten met planten, tafeltjes, winkelwagens of een stoepbord
"""

import math

import numpy as np

from recept import *

SOORTEN = "supermarkt bakker bloemist kapper drogist boeken kleding eetzaak slager kantoor".split()
NUMMER = 270  # 200 is het eerste raam met kleine ruiten (basis.py); dit wordt in het bestand 190, zie bak.py
WIJD = 31  # zo breed, in halve meters, dat je geen zijmuren meer ziet
STOF = lambda r, g, b: tuple(float(x) for x in np.clip(np.array((r, g, b)) / np.array(LAG[LI["stuc"]]["gem"]), 0, 2))
STAAL = VF(0.17, 0.18, 0.19)
DONKER = VF(0.030, 0.032, 0.035)
# de kleuren van het doek per soort; twee gelijke kleuren is een effen doek
DOEK = {
    "bakker": ((0.55, 0.50, 0.40), (0.34, 0.16, 0.05)),
    "bloemist": ((0.06, 0.16, 0.07), (0.55, 0.55, 0.50)),
    "slager": ((0.60, 0.60, 0.56), (0.42, 0.04, 0.03)),
    "eetzaak": ((0.45, 0.07, 0.03), (0.45, 0.07, 0.03)),
    "kleding": ((0.05, 0.06, 0.08), (0.05, 0.06, 0.08)),
    "boeken": ((0.05, 0.09, 0.20), (0.55, 0.54, 0.48)),
}


PLANTEN = []  # (x, y, hoogte, soort struik) in de kratten buiten; ding.py zet ze neer
VAST = []  # vlakken waar je niet doorheen loopt, voor de botsingskaart in kaart.py


def langs(g, s):
    """plek langs de gevel zoals de shader hem uitrekent, dus met de normaal zoals die afgerond in het bestand komt"""
    n = np.round(np.array(g.n, float) * 127)
    n /= np.hypot(*n)
    x, y = pt(g, s, 0)[:2]
    return float(-x * n[1] + y * n[0])


class Kamer:
    """de winkel achter een of meer ruiten van gevel g, van s0 tot s1"""

    def __init__(k, g, s0, s1, soort):
        a, b = langs(g, s0), langs(g, s1)
        k.links = math.floor(a - 0.3)  # op hele meters, dan komen alle ruiten op dezelfde muur uit
        k.breed = int(min(WIJD, max(6, math.ceil((b + 0.3 - k.links) * 2))))
        k.nr = NUMMER + SOORTEN.index(soort)


def glas(g, kamer, s, z, b, h, o=0.02, deur=False):
    """
    Een ruit. In de tientallen van de textuurplek staat waar de linkermuur is en hoe breed de winkel is, in halve meters. Een
    deur krijgt maat nul mee: daarachter staat geen etalage.
    """
    a = min(WIJD, max(0, int((langs(g, s) - kamer.links - 0.25) // 0.5)))
    u, v = 1 + 10 * a, 1 + 10 * kamer.breed
    BK.quad(
        (pt(g, s, z, o), pt(g, s + b, z, o), pt(g, s + b, z + h, o), pt(g, s, z + h, o)),
        ((u, v), (u + b, v), (u + b, v + h), (u, v + h)),
        kamer.nr,
        n=(*g.n, 0),
        par=(0, 0) if deur else (min(b, 6), min(h, 6)),
        k=g.k,
    )


def onthoud(g, s0, z, b, h):
    """zegt tegen het vangnet in los.py en tegen afwerking.py dat hier al iets zit"""
    p = getattr(g, "p", None)
    if p is not None:
        p.__dict__.setdefault("ramen", []).append(
            ("winkel", np.array(g.a) + np.array(g.u) * s0, g.u, g.n, z, b, h, WIT)
        )
        p.__dict__.setdefault("gaten", []).append((g, "winkel", s0, z, b, h))


def zonwering(g, s0, s1, z, uit, kleuren, val=0.62):
    """uitgerold doek met strepen, een volant eraan en twee armen"""
    n = max(4, round((s1 - s0) / 0.34))
    b = (s1 - s0) / n
    z1 = z - val
    for i in range(n):
        a, e, t = s0 + i * b, s0 + (i + 1) * b, STOF(*kleuren[i % 2])
        onder = tuple(np.array(t) * 0.62)  # het licht dat door het doek komt
        boven = (pt(g, a, z1, uit), pt(g, e, z1, uit), pt(g, e, z, 0.16), pt(g, a, z, 0.16))
        uv = ((a, 0), (e, 0), (e, uit), (a, uit))
        BK.quad(boven, uv, LI["stuc"], t, k=g.k)
        BK.quad([(x, y, h - 0.012) for x, y, h in boven[::-1]], uv[::-1], LI["stuc"], onder, k=g.k)
        for o, t_, om in ((uit, t, 1), (uit - 0.008, onder, -1)):
            q = (pt(g, a, z1 - 0.20, o), pt(g, e, z1 - 0.20, o), pt(g, e, z1, o), pt(g, a, z1, o))
            BK.quad(q[::om], ((a, 0), (e, 0), (e, 0.2), (a, 0.2))[::om], LI["stuc"], t_, k=g.k)
    for s in (s0 + 0.06, s1 - 0.12):  # armen
        for q0, q1 in ((0.0, 0.03), (0.03, 0.0)):
            P = (pt(g, s + q0, z - 0.75, 0.05), pt(g, s + q0, z1 + 0.02, uit - 0.03))
            P += (pt(g, s + q0, z1 + 0.06, uit - 0.03), pt(g, s + q0, z - 0.70, 0.05))
            BK.quad(P if q0 > q1 else P[::-1], ((0, 0), (1, 0), (1, 0.05), (0, 0.05)), LI["verf"], STAAL, k=g.k)


def lampen(g, s0, s1, z, kl):
    """zwanenhalslampen boven de band"""
    n = max(2, round((s1 - s0) / 1.7))
    for i in range(n):
        s = s0 + (i + 0.5) * (s1 - s0) / n
        kist(g, s - 0.012, s + 0.012, z, z + 0.22, 0.17, "verf", kl, 0.145, "tnew")
        kist(g, s - 0.012, s + 0.012, z + 0.20, z + 0.225, 0.42, "verf", kl, 0.145, "tnewb")
        kist(g, s - 0.07, s + 0.07, z + 0.09, z + 0.20, 0.48, "verf", kl, 0.35, "tnew")
        kist(g, s - 0.06, s + 0.06, z + 0.085, z + 0.092, 0.47, "stuc", (1.9, 1.75, 1.4), 0.36, "b")


def stijl_(g, s, z0, z1, kl, b=0.07, d=0.075):
    kist(g, s - b / 2, s + b / 2, z0, z1, d, "verf", kl, 0, "new")


def regel(g, s0, s1, z, kl, h=0.07, d=0.075):
    kist(g, s0, s1, z, z + h, d, "verf", kl, 0, "tnb")


def deurglas(g, kamer, s, b, z1, kl, dubbel=False):
    """glazen deur met een stootrand en een greep; dubbel is een schuifdeur"""
    glas(g, kamer, s, 0.05, b, z1 - 0.05, deur=True)
    n = 2 if dubbel else 1
    w = b / n
    for i in range(n):
        a, e = s + i * w, s + (i + 1) * w
        kist(g, a, a + 0.07, 0.05, 2.16, 0.05, "verf", kl, 0, "new")
        kist(g, e - 0.07, e, 0.05, 2.16, 0.05, "verf", kl, 0, "new")
        kist(g, a, e, 0.05, 0.05 + (0.10 if dubbel else 0.24), 0.052, "verf", kl, 0, "tn")
        if not dubbel:
            kist(g, e - 0.16, e - 0.13, 0.75, 1.55, 0.11, "verf", STAAL, 0.06, "tnewb")
    regel(g, s, s + b, 2.10, kl, 0.08, 0.07)
    kist(g, s + 0.05, s + b - 0.05, 0.0, 0.022, 0.95, "verf", DONKER, 0.06, "tnew")  # deurmat


def pui(
    p, g, s0, s1, soort, koz=WIT, band=None, deur=0.5, z1=2.62, plint=None, zon=None, licht=None, hoog=0.46, buiten=0
):
    """
    Een winkelpui over de hele breedte. koz = kleur van de stijlen, band = kleur van de band erboven (None: geen), deur = plek van
    de deur als deel van de breedte (None: geen deur), z1 = bovenkant van het glas, plint = (materiaal, kleur), zon = True voor
    een doek boven de pui, licht = kleur van lampen boven de band, buiten = 1 als er ook iets op de stoep staat
    """
    L = s1 - s0
    kamer = Kamer(g, s0, s1, soort)
    groot = soort == "supermarkt"
    zb = 0.14 if groot else 0.44 if soort not in ("kleding", "kantoor") else 0.26  # vensterbank
    m, t = plint or ("beton", (0.34, 0.35, 0.37))
    vakken = [(s0 + 0.05, s1 - 0.05)]
    if deur is not None:
        db = min(1.9 if groot else 1.02, L - 0.3)
        ds = float(np.clip(s0 + L * deur - db / 2, s0 + 0.10, s1 - 0.10 - db))
        deurglas(g, kamer, ds, db, z1, koz, groot)
        for s in (ds - 0.035, ds + db + 0.035):
            stijl_(g, s, 0, z1, koz)
        vakken = [(s0 + 0.05, ds - 0.035), (ds + db + 0.035, s1 - 0.05)]
        p.deur = p.deur or (pt(g, ds + db / 2, 0, 1.0), g.n)
        if buiten:
            stoep(g, s0, s1, soort, (ds, db), np.random.default_rng(int(abs(g.a[0] * 31 + g.a[1] * 17 + s0 * 7))))
    for a, e in vakken:
        if e - a < 0.12:
            continue
        n = max(1, math.ceil((e - a) / 2.45))
        w = (e - a) / n
        kist(g, a, e, 0, zb, 0.06, m, t, 0, "tnew")
        kist(g, a, e, zb, zb + 0.05, 0.12, "beton", (0.75, 0.75, 0.76), 0, "tnewb")
        for i in range(n):
            glas(g, kamer, a + i * w, zb + 0.05, w, z1 - zb - 0.05)
            if i:
                stijl_(g, a + i * w, zb, z1, koz)
        if soort in ("bakker", "boeken", "bloemist", "slager"):  # bovenlichten met kleine ruiten
            regel(g, a, e, 2.10, koz, 0.06)
            for i in range(round((e - a) / 0.42)):
                stijl_(g, a + (i + 0.5) * (e - a) / round((e - a) / 0.42), 2.14, z1, koz, 0.03, 0.05)
    for s in (s0 + 0.045, s1 - 0.045):
        stijl_(g, s, 0, z1, koz, 0.09, 0.09)
    regel(g, s0, s1, z1 - 0.06, koz, 0.10, 0.09)
    onthoud(g, s0, 0.05, L, z1)
    if band is not None:
        z = z1 + 0.05
        kist(g, s0, s1, z, z + hoog, 0.14, "verf", band, 0, "tnewb")
        kist(g, s0 - 0.03, s1 + 0.03, z + hoog, z + hoog + 0.05, 0.20, "verf", koz, 0, "tnewb")
        if licht is not None:
            lampen(g, s0, s1, z + hoog + 0.05, licht)
        if zon:
            zonwering(g, s0 + 0.05, s1 - 0.05, z + 0.02, 1.25 if zon is True else zon, DOEK.get(soort, DOEK["kleding"]))
    return kamer


HOUT = lambda r, g, b: tuple(
    float(x) for x in np.clip(np.array((r, g, b)) / np.array(LAG[LI["hout_schutting"]]["gem"]), 0, 2)
)
KRAT = HOUT(0.20, 0.13, 0.07)
STOEL = VF(0.10, 0.075, 0.05)


def vast(g, s0, s1, o0, o1):
    VAST.append(Polygon([pt(g, s, 0, o)[:2] for s, o in ((s0, o0), (s1, o0), (s1, o1), (s0, o1))]))


def kratten(g, s0, s1, r, o=0.62):
    """een rij houten kratten met bloeiende planten"""
    n = int((s1 - s0) / 0.52)
    for i in range(n):
        s = s0 + (i + 0.5) * (s1 - s0) / n
        h = 0.20 + 0.06 * (i % 2)
        kist(g, s - 0.23, s + 0.23, 0, h, o + 0.17, "hout_schutting", KRAT, o - 0.17, "tnesw")
        PLANTEN.append((*pt(g, s, 0, o)[:2], r.uniform(0.42, 0.56), int(r.choice([3, 4, 5, 3, 4, 1]))))
    if n:
        vast(g, s0, s1, o - 0.17, o + 0.17)


def stoepbord(g, s, o=1.15):
    """twee schuine borden tegen elkaar, zonder tekst"""
    for kant in (1, -1):
        d = 0.20 * kant
        P = [
            pt(g, s + d, 0.03, o - 0.29),
            pt(g, s + d, 0.03, o + 0.29),
            pt(g, s, 0.98, o + 0.29),
            pt(g, s, 0.98, o - 0.29),
        ]
        V = [
            pt(g, s + d * f + 0.006 * kant, z, o + q)
            for f, z, q in ((0.93, 0.10, -0.24), (0.93, 0.10, 0.24), (0.06, 0.92, 0.24), (0.06, 0.92, -0.24))
        ]
        uv = ((0, 0), (0.6, 0), (0.6, 1), (0, 1))
        for v, t in ((P, STOEL), (V, DONKER)):
            BK.quad(v if kant < 0 else v[::-1], uv, LI["verf"], t, k=g.k)


def terras(g, s0, s1, o=1.35):
    """tafeltjes met twee stoelen"""
    n = max(1, int((s1 - s0) / 2.0))
    for i in range(n):
        s = s0 + (i + 0.5) * (s1 - s0) / n
        kist(g, s - 0.34, s + 0.34, 0.71, 0.74, o + 0.34, "verf", VF(0.33, 0.33, 0.32), o - 0.34, "tnewsb")
        kist(g, s - 0.025, s + 0.025, 0.02, 0.71, o + 0.025, "verf", DONKER, o - 0.025, "news")
        kist(g, s - 0.2, s + 0.2, 0, 0.025, o + 0.2, "verf", DONKER, o - 0.2, "tnews")
        for d in (-1, 1):
            m = s + d * 0.62
            kist(g, m - 0.21, m + 0.21, 0.43, 0.46, o + 0.21, "verf", STOEL, o - 0.21, "tnewsb")
            b = m + d * 0.20
            kist(g, b - 0.012, b + 0.012, 0.56, 0.86, o + 0.20, "verf", STOEL, o - 0.20, "tnewsb")
            for x in (m - 0.19, m + 0.19):
                for q in (o - 0.19, o + 0.19):
                    kist(
                        g,
                        x - 0.012,
                        x + 0.012,
                        0,
                        0.56 if (x - m) * d > 0 else 0.44,
                        q + 0.012,
                        "verf",
                        DONKER,
                        q - 0.012,
                        "news",
                    )
        vast(g, s - 0.8, s + 0.8, o - 0.3, o + 0.3)


def wagens(g, s0, n=9, o=0.75):
    """een rij in elkaar geschoven winkelwagens langs de gevel"""
    buis = lambda a, e, z0, z1, q0, q1, t=STAAL: kist(g, a, e, z0, z1, q1, "verf", t, q0, "tnewsb")
    licht = VF(0.42, 0.43, 0.44)
    for i in range(n):
        a = s0 + i * 0.21
        for q in (o - 0.26, o + 0.26):  # zijkanten van het mandje en de wielen
            for z in (0.52, 0.66, 0.80, 0.94):
                buis(a + 0.10 * (0.94 - z), a + 0.78 - 0.25 * (0.94 - z), z, z + 0.014, q - 0.006, q + 0.006, licht)
            buis(a + 0.02, a + 0.034, 0.10, 1.0, q - 0.008, q + 0.008, licht)
            buis(a + 0.03, a + 0.12, 0, 0.11, q - 0.015, q + 0.015, DONKER)
            buis(a + 0.60, a + 0.69, 0, 0.11, q - 0.015, q + 0.015, DONKER)
        buis(a, a + 0.03, 0.99, 1.02, o - 0.28, o + 0.28, VF(0.05, 0.10, 0.22))
        buis(a + 0.06, a + 0.70, 0.13, 0.15, o - 0.22, o + 0.22, licht)
    vast(g, s0, s0 + n * 0.21 + 0.6, o - 0.28, o + 0.28)


def stoep(g, s0, s1, soort, deur, r):
    """zet neer wat er bij deze winkel buiten staat; deur = (begin, breedte) blijft vrij"""
    ds, db = deur
    links, rechts = (s0 + 0.25, ds - 0.45), (ds + db + 0.45, s1 - 0.25)
    groot, klein = (links, rechts) if links[1] - links[0] > rechts[1] - rechts[0] else (rechts, links)
    if soort == "bloemist":
        for a, e in (groot, klein):
            if e - a > 0.6:
                kratten(g, a, e, r)
                if e - a > 2:
                    kratten(g, a + 0.3, e - 0.5, r, 1.0)
    elif soort == "eetzaak" and groot[1] - groot[0] > 1.7:
        terras(g, *groot)
    elif soort == "supermarkt":
        wagens(g, groot[1] - 9 * 0.21 - 0.9)
        kratten(g, groot[0], min(groot[0] + 3.2, groot[1] - 3.5), r)
    elif soort in ("bakker", "slager", "boeken", "kapper"):
        stoepbord(g, float(np.clip(ds + db + 0.55, s0 + 0.4, s1 - 0.4)))
