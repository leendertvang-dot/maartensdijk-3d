"""De volkstuinen langs het Oostveensepad en de begraafplaats ernaast.

Waar kasjes, schuurtjes, paden en rijen graven staan is gemeten op de open luchtfoto (PDOK). Wat er in de bedden groeit is
verzonnen. Op de zerken staat niets: geen namen en geen jaartallen.
"""

import math
import random

import numpy as np
from shapely.geometry import Point, Polygon
from stelsel import Stelsel

# omtrek van de volkstuinen, in meters oost en noord
OMTREK = Polygon(
    [
        (-1107.5, -743.8),
        (-1076.5, -741.5),
        (-1053.8, -755),
        (-1056, -768),
        (-1099, -905),
        (-1128.7, -896),
        (-1155, -887.5),
    ]
)
MIDDEN, RICHTING = (-1102.4, -821.0), 19.6  # het pad in het midden
# (oost, noord, breed, lang, soort) van wat op de foto boven de bedden uitsteekt
KASSEN = (
    (-1097.2, -760.0, 3.0, 4.4, "groen"),
    (-1096.0, -770.2, 2.6, 4.6, "wit"),
    (-1093.0, -771.4, 2.2, 4.6, "wit"),
    (-1072.5, -759.1, 2.0, 3.0, "groen"),
    (-1106.0, -775.0, 2.2, 2.6, "wit"),
    (-1114.0, -789.4, 2.4, 3.6, "groen"),
    (-1091.2, -812.8, 1.9, 3.4, "wit"),
    (-1079.8, -827.2, 2.4, 4.2, "groen"),
    (-1131.2, -843.6, 2.4, 3.4, "groen"),
    (-1117.2, -845.2, 2.6, 3.4, "groen"),
    (-1130.4, -831.4, 2.6, 2.6, "wit"),
    (-1150.0, -874.8, 2.4, 3.2, "groen"),
    (-1133.8, -874.6, 3.4, 4.2, "wit"),
    (-1109.8, -874.4, 3.0, 4.6, "groen"),
    (-1139.2, -884.4, 2.4, 3.6, "groen"),
    (-1134.0, -882.2, 2.4, 3.4, "groen"),
    (-1090.2, -862.2, 5.6, 2.4, "wit"),
)
SCHUREN = (
    (-1097.6, -820.6, 3.2, 3.0, 0),
    (-1112.6, -873.4, 1.4, 2.4, 1),
    (-1134.6, -859.0, 2.4, 1.6, 2),
    (-1069.6, -793.8, 2.4, 1.8, 2),
    (-1077.4, -782.8, 2.2, 1.6, 0),
    (-1110.6, -775.8, 1.6, 2.0, 2),
    (-1117.0, -850.6, 4.6, 1.6, 2),
    (-1101.6, -893.6, 2.0, 1.5, 0),
    (-1086.4, -846.6, 2.0, 1.6, 2),
    (-1092.4, -875.4, 2.6, 1.4, 0),
)


def verf(T):
    """het pad door de tuinen is van zand en grind, de open data noemt het bestraat"""
    uit = []
    for e in T:
        if e[0] == "stoep" and e[1].intersection(OMTREK).area > 0.5 * e[1].area:
            e = (e[0], e[1], "grind", (0.72, 0.68, 0.62), e[4])
        uit.append(e)
    return uit


def leg(g):
    """zet alles neer; g = de namen van tuin.py"""
    tuinen(g)
    graven(g)


# ---------- volkstuinen ----------
def tuinen(g):
    s = Stelsel(g, *MIDDEN, RICHTING)
    r = random.Random(4)
    z = g["ERFZ"]
    aarde = s.tint("aarde", (0.105, 0.080, 0.058))
    g["leg"](OMTREK, z, "aarde", aarde, math.radians(90 - RICHTING))
    g["rast"]([OMTREK], g["CODE"]["heester"], g["SO"])
    ver = [Point(x, y).buffer(max(a, b) * 0.6) for x, y, a, b, _ in KASSEN + SCHUREN]
    vrij = lambda q: OMTREK.buffer(-0.5).contains(q) and not any(q.intersects(k) for k in ver)
    # paden: gras in het midden en smalle paadjes tussen de tuinen
    pad = Polygon([s.p(*h) for h in ((-1.2, -78), (1.2, -78), (1.2, 79), (-1.2, 79))]).intersection(OMTREK)
    g["leg"](pad, z + 0.012, "gras", (1.0, 1.0, 0.9), 0.0)
    v = -78.0
    while v < 80:
        lang = r.uniform(8.6, 10.6)
        for kant, diep in ((-1, 27.0), (1, 25.5)):
            n = r.choice((2, 3, 3))
            b = (diep - 1.6) / n
            for i in range(n):
                u = 1.5 + i * b if kant > 0 else -1.5 - (i + 1) * b
                tuin(s, r, u + 0.3, v + 0.3, b - 0.6, lang - 0.7, z, vrij, g)
        v += lang
    for x, y, b, l, soort in KASSEN:
        kas(s, r, x, y, b, l, soort)
    for x, y, b, l, soort in SCHUREN:
        if any(p.fp.distance(Point(x, y)) < 1.5 for p in g["PN"]):  # staat al in de open data
            continue
        schuur(s, x, y, b, l, soort)


def tuin(s, r, u, v, b, l, z, vrij, g):
    """een tuin van een gebruiker: een paar bedden, elk met iets anders erin"""
    plank = s.tint("hout_schutting", (0.16, 0.13, 0.10))
    if r.random() < 0.45:
        for a, dv in ((v, 0.04), (v + l, 0.04)):
            if vrij(Polygon([s.p(u, a), s.p(u + b, a), s.p(u + b, a + 0.1), s.p(u, a + 0.1)])):
                s.blok(u, a, 0, b, dv, 0.24, "hout_schutting", plank, "tns")
    m = r.choice((2, 2, 3))
    d = l / m
    for j in range(m):
        q = Polygon([s.p(u, v + j * d), s.p(u + b, v + j * d), s.p(u + b, v + (j + 1) * d), s.p(u, v + (j + 1) * d)])
        if vrij(q.buffer(-0.35)):
            bed(s, r, u, v + j * d + 0.2, b, d - 0.4, z, g)


GROEN = (  # blad van bieten, sla, kool, aardappels en uien
    (0.045, 0.085, 0.016),
    (0.060, 0.105, 0.016),
    (0.040, 0.074, 0.018),
    (0.085, 0.118, 0.018),
    (0.058, 0.084, 0.024),
)


def bed(s, r, u, v, b, d, z, g):
    wat = r.choices(
        ("rijen", "kaal", "sla", "staken", "doek", "fruit", "bloem", "gras"), (30, 14, 20, 10, 5, 11, 5, 5)
    )[0]
    donker = s.tint("aarde", tuple(np.array((0.075, 0.056, 0.040)) * r.uniform(0.85, 1.35)))
    if wat == "gras":
        s.rechthoek(u, v, b, d, z + 0.012, "gras", (1.0, 1.0, 0.9))
        return
    s.rechthoek(u, v, b, d, z + 0.012, "aarde", donker)
    if wat == "kaal":
        return
    if wat == "doek":
        s.rechthoek(u + 0.2, v + 0.2, b - 0.4, d - 0.4, z + 0.024, "beton", s.tint("beton", (0.03, 0.032, 0.036)))
        for x in np.arange(u + 0.8, u + b - 0.4, 1.6):  # planten door het doek heen
            struik(g, r, s.p(x, v + d / 2), 0.35)
        return
    n = max(2, int(d / (0.75 if wat != "fruit" else 1.5)))
    for i in range(n):
        y = v + (i + 0.5) * d / n
        x0, x1 = u + r.uniform(0.1, 0.4), u + b - r.uniform(0.1, 0.9)
        if wat in ("rijen", "sla", "bloem"):
            rug(s, x0, x1, y, 0.22, 0.09, z, "aarde", donker)
            if wat == "rijen" and r.random() < 0.3:
                continue
            kl = s.tint("tuin", GROEN[r.randrange(5)])
            h = r.uniform(0.02, 0.09)
            rug(s, x0, x1, y, r.uniform(0.2, 0.3), h + 0.08, z, "tuin", kl)
            hoog = r.uniform(0.18, 0.30) if wat == "sla" else r.uniform(0.26, 0.48)
            for x in np.arange(x0 + 0.2, x1, 0.75):
                struik(g, r, s.p(x + r.uniform(-0.1, 0.1), y), hoog * r.uniform(0.8, 1.2), 4 if wat == "bloem" else 0)
        elif wat == "staken":
            stok = s.tint("hout", (0.20, 0.15, 0.09))
            for x in np.arange(x0, x1, 0.6):
                for k in (-0.28, 0.28):
                    P = [
                        (x, y + k, z),
                        (x + 0.025, y + k, z),
                        (x + 0.025, y - k * 0.1, z + 1.9),
                        (x, y - k * 0.1, z + 1.9),
                    ]
                    s.plaat(P, "hout", stok, fijn=False)
            s.blok(x0, y - 0.015, z + 1.78, x1 - x0, 0.03, 0.03, "hout", stok, "tns")
            for x in np.arange(x0 + 0.3, x1, 0.9):
                struik(g, r, s.p(x, y), r.uniform(0.7, 1.05))
        else:
            for x in np.arange(x0 + 0.5, x1, 1.3):
                struik(g, r, s.p(x, y), r.uniform(0.6, 1.1))


def rug(s, u0, u1, v, half, h, z, laag, tint):
    """opgehoogde rij aarde of een rij lage planten: twee schuine kanten"""
    for k in (-1, 1):
        P = [(u0, v + half * k, z), (u1, v + half * k, z), (u1, v, z + h), (u0, v, z + h)]
        W = np.array([(*s.p(a, b), c) for a, b, c in (P if k < 0 else P[::-1])])
        n = np.cross(W[1] - W[0], W[2] - W[0])
        l = u1 - u0
        uv = [(0, 0), (l, 0), (l, 0.3), (0, 0.3)]
        s.B.poly(W, [[0, 1, 2], [0, 2, 3]], n / np.linalg.norm(n), uv, s.LI[laag], tint, ao=[0.8, 0.8, 1, 1])


def struik(g, r, p, h, k=None):
    g["STRUIK"].append((*p, h, r.choice((0, 1, 2, 5)) if k is None else k))


def kas(s, r, x, y, b, l, soort):
    """tunnelkas van folie, of een glazen kasje met een puntdak"""
    k = s.anders(0, 0, r.uniform(-2, 2))
    k.o = np.array([x, y]) - k.U * b / 2 - k.V * l / 2
    lat = k.tint("verf", (0.5, 0.52, 0.5))
    if soort == "groen" or b < 2.4:
        kl = (0.10, 0.27, 0.20) if soort == "groen" else (0.50, 0.53, 0.52)
        t, n = k.tint("verf", kl), 8
        h = np.linspace(0, np.pi, n + 1)
        P = [(b / 2 - b / 2 * math.cos(a), 1.95 * math.sin(a) ** 0.8) for a in h]
        for (a0, z0), (a1, z1) in zip(P, P[1:]):
            k.plaat([(a0, 0, z0), (a0, l, z0), (a1, l, z1), (a1, 0, z1)], "verf", t, fijn=False, ao=0.92)
        for v in (0.0, l):
            for (a0, z0), (a1, z1) in zip(P, P[1:]):
                k.plaat([(b / 2, v, 0), (a0, v, z0), (a1, v, z1)], "verf", t, fijn=False, ao=0.85)
        for v in np.linspace(0.02, l - 0.05, max(3, int(l / 0.9))):
            for (a0, z0), (a1, z1) in zip(P, P[1:]):
                k.plaat(
                    [(a0, v, z0 + 0.02), (a0, v + 0.04, z0 + 0.02), (a1, v + 0.04, z1 + 0.02), (a1, v, z1 + 0.02)],
                    "verf",
                    lat,
                )
        k.blok(b / 2 - 0.42, -0.02, 0, 0.84, 0.03, 1.6, "verf", k.tint("verf", tuple(np.array(kl) * 0.55)), "sew")
    else:
        glas = k.tint("verf", (0.30, 0.35, 0.35))
        h, top = 1.5, 2.25
        k.blok(0, 0, 0, b, l, 0.25, "steen_oud", (1, 1, 1))
        k.blok(0.02, 0.02, 0.25, b - 0.04, l - 0.04, h - 0.25, "verf", glas, "nesw")
        for a, c in ((0, b / 2), (b, b / 2)):
            k.plaat([(a, 0, h), (a, l, h), (c, l, top), (c, 0, top)], "verf", glas, fijn=False)
        for v in (0.02, l - 0.02):
            k.plaat([(0, v, h), (b, v, h), (b / 2, v, top)], "verf", glas, fijn=False)
        wit = (1.05, 1.05, 1.05)
        for v in np.linspace(0, l - 0.04, max(3, int(l / 0.7) + 1)):
            for a in (0, b - 0.04):
                k.blok(a, v, 0.25, 0.04, 0.04, h - 0.25, "verf", wit, "nesw")
            for a, c in ((0, b / 2), (b, b / 2)):
                k.plaat(
                    [(a, v, h + 0.02), (a, v + 0.04, h + 0.02), (c, v + 0.04, top + 0.02), (c, v, top + 0.02)],
                    "verf",
                    wit,
                    fijn=False,
                )
        k.blok(b / 2 - 0.03, 0, top - 0.02, 0.06, l, 0.06, "verf", wit)
    k.dicht([(0, 0), (b, 0), (b, l), (0, l)])


def schuur(s, x, y, b, l, soort):
    """klein tuinschuurtje met een schuin dakje"""
    k = s.anders(0, 0)
    k.o = np.array([x, y]) - k.U * b / 2 - k.V * l / 2
    kl = ((0.12, 0.075, 0.045), (0.36, 0.045, 0.030), (0.20, 0.17, 0.13))[soort]
    laag = "rabat"
    h0, h1 = 1.85, 2.15
    k.blok(0, 0, 0, b, l, h0, laag, k.tint(laag, kl), "nesw", ao=0.92)
    for v in (0.0, l):
        k.plaat([(0, v, h0), (b, v, h0), (b, v, h1)], laag, k.tint(laag, kl), fijn=False)
    k.plaat([(b, 0, h0), (b, l, h0), (b, l, h1), (b, 0, h1)], laag, k.tint(laag, kl), fijn=False)
    e = 0.14
    P = [(-e, -e, h0 - 0.01), (b + e, -e, h1 + 0.02), (b + e, l + e, h1 + 0.02), (-e, l + e, h0 - 0.01)]
    k.plaat(P, "dakleer", (0.8, 0.8, 0.8), fijn=False)
    k.blok(
        b * 0.5 - 0.38,
        -0.03,
        0.06,
        0.76,
        0.03,
        1.72,
        "hout_schutting",
        k.tint("hout_schutting", tuple(np.array(kl) * 0.7)),
        "tsew",
    )
    # regenton
    k.blok(b + 0.1, 0.1, 0, 0.5, 0.5, 0.85, "verf", k.tint("verf", (0.03, 0.09, 0.20) if soort else (0.04, 0.07, 0.05)))
    k.dicht([(0, 0), (b, 0), (b, l), (0, l)])


# ---------- begraafplaats ----------
STEEN = (
    (0.030, 0.031, 0.034),
    (0.055, 0.056, 0.060),
    (0.11, 0.11, 0.11),
    (0.19, 0.185, 0.175),
    (0.36, 0.355, 0.34),
    (0.15, 0.085, 0.070),
)


def graf(s, r, u, v, naar):
    """een graf: naar = (du, dv) wijst van het voeteneind naar de steen; (u, v) = midden van de steen"""
    k = s.anders(u, v, math.degrees(math.atan2(naar[0], naar[1])))
    kl = STEEN[r.choices(range(6), (24, 24, 20, 14, 10, 8))[0]]
    t = k.tint("beton", kl)
    b, l = 0.86, 1.85
    soort = r.random()
    if soort < 0.62:  # dekplaat
        k.blok(-b / 2, -l - 0.08, 0, b, l, r.uniform(0.12, 0.24), "beton", t, "tnesw")
    else:  # rand met grind of planten erin
        for a in ((-b / 2, -l, 0.09, l), (b / 2 - 0.09, -l, 0.09, l), (-b / 2 + 0.09, -l, b - 0.18, 0.09)):
            k.blok(a[0], a[1], 0, a[2], a[3], 0.16, "beton", t)
        vul = ("grind", (0.9, 0.9, 0.9)) if soort < 0.82 else ("tuin", (0.8, 0.95, 0.9))
        k.rechthoek(-b / 2 + 0.09, -l + 0.09, b - 0.18, l - 0.1, 0.10, *vul)
    h = r.uniform(0.62, 1.02)
    w = r.choice((0.62, 0.78, 0.84, 0.84))
    d = 0.11
    if r.random() < 0.3:  # ronde bovenkant
        k.blok(-w / 2, 0, 0, w, d, h * 0.78, "beton", t, "nesw")
        H = np.linspace(0, np.pi, 7)
        P = [(w / 2 * math.cos(a), h * 0.78 + h * 0.24 * math.sin(a)) for a in H]
        for (a0, z0), (a1, z1) in zip(P, P[1:]):
            k.plaat([(a0, 0, z0), (a1, 0, z1), (a1, d, z1), (a0, d, z0)], "beton", t, fijn=False)
            for y in (0, d):
                k.plaat([(0, y, h * 0.78), (a0, y, z0), (a1, y, z1)], "beton", t, fijn=False)
    else:
        k.blok(-w / 2, 0, 0, w, d, h, "beton", t)
    k.dicht([(0, -0.4), (0, 0.1)], 0.35)


def graven(g):
    s = Stelsel(g, -1140, -590, 18.78)
    r = random.Random(7)
    zerken = []

    def dubbel(u, v, n, vol, st=1.28):
        """twee rijen met de stenen rug aan rug"""
        for i in range(n):
            for k in (-1, 1):
                if r.random() < vol:
                    zerken.append((u + i * st, v + 0.12 * k, (0, -k)))

    def enkel(u, v, n, vol, st=1.18):
        for i in range(n):
            if r.random() < vol:
                zerken.append((u + i * st, v, (0, -1)))

    def kolom(u, v0, v1, vol, naar=-1):
        v = v0
        while v > v1:
            if r.random() < vol:
                zerken.append((u, v, (naar, 0)))
            v -= 1.22

    # noordelijk deel, langs het lange pad
    a = s.anders(61.65, 5.1)
    for i in range(11):
        dubbel(8.9 - i * 0.08, 29.6 - i * 6.5, 8, 0.86)
    kolom(20.7, 27.5, -38, 0.66)
    kolom(24.2, 28.0, -8.5, 0.92)
    kolom(23.0, -10.5, -34, 0.92)
    kolom(27.4, 28.0, -8.5, 0.85)
    kolom(26.6, -10.5, -30, 0.7)
    for q in zerken:
        graf(a, r, *q)
    # zuidelijk deel
    zerken = []
    b = s.anders(70.1, -81.8)
    for i, v in enumerate((37.0, 31.8, 26.5, 20.0)):
        dubbel(10.6 - i * 0.2, v, 5, 0.94, 1.2)
    for i in range(8):
        dubbel(9.5 - i * 0.22, 14.0 - i * 6.4, 7, 0.88, 1.25)
        dubbel(20.0 - i * 0.28, 14.0 - i * 6.4, 5, 0.55, 1.35)
    for i in range(6):
        enkel(18.6 - i * 0.1, 37.2 - i * 3.25, 5, 0.95)
    for i in range(7):
        enkel(26.0 - i * 0.12, 37.0 - i * 3.15, 4, 0.85)
    # de aparte tuin ten westen, twee blokken met de stenen naar elkaar toe
    for u0 in (-23.55, -31.6):
        for i in range(10):
            for k in (-1, 1):
                if r.random() < 0.9:
                    zerken.append((u0 + 0.35 * k, -4.7 - i * 1.22, (-k, 0)))
    for q in zerken:
        graf(b, r, *q)
    print("volkstuinen", len(KASSEN), "kassen", len(SCHUREN), "schuren")
