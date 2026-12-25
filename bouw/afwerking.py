"""Afwerking van gewone huizen: metselwerk boven ramen, regenpijpen, een luifel en een lamp bij de deur.

Op de luifel na is het klein werk dat motor.js alleen dichtbij tekent (`fijn`), dus van ver kost het niets. Het gaat over wat de
gevelfuncties al hebben neergezet: gevel.raam onthoudt per huis waar elk raam en elke deur zit in `p.gaten`.
"""

import random

from gevel import *

VOEG = 0.104  # plek van de kopvoeg in de steentextuur, in meters
STEEN = 0.11  # een halve steen in de textuur
LAAG_ = 0.0625  # hoogte van een laag
DEUREN = ("deur",)
KAAL = ("schuurdeur", "garage")


def fijn(k, P, UV, n, la, t, ao=1.0):
    BK.poly(P, [[0, 1, 2], [0, 2, 3]], n, UV, LI[la], t, ao=[ao] * 4, k=k, fijn=True)


def blokje(g, k, s0, s1, z0, z1, o0, o1, la, t, kanten="vlrbo"):
    """kist tegen de gevel die alleen dichtbij te zien is: voor, links, rechts, boven, onder"""
    q = lambda s, z, o: pt(g, s, z, o)
    u, n = (*g.u, 0), (*g.n, 0)
    w, h, d = s1 - s0, z1 - z0, o1 - o0
    vl = {
        "v": ((q(s0, z0, o1), q(s1, z0, o1), q(s1, z1, o1), q(s0, z1, o1)), n, w, h, 1.0),
        "l": ((q(s0, z0, o0), q(s0, z0, o1), q(s0, z1, o1), q(s0, z1, o0)), tuple(-x for x in u), d, h, 0.9),
        "r": ((q(s1, z0, o1), q(s1, z0, o0), q(s1, z1, o0), q(s1, z1, o1)), u, d, h, 0.9),
        "b": ((q(s0, z1, o1), q(s1, z1, o1), q(s1, z1, o0), q(s0, z1, o0)), (0, 0, 1), w, d, 1.0),
        "o": ((q(s0, z0, o0), q(s1, z0, o0), q(s1, z0, o1), q(s0, z0, o1)), (0, 0, -1), w, d, 0.6),
    }
    for c in kanten:
        P, m, a, b, ao = vl[c]
        fijn(k, P, ((0, 0), (a, 0), (a, b), (0, b)), m, la, t, ao)


def rollaag(g, k, s0, s1, z, h, la, t):
    """staande stenen: de steentextuur een kwartslag gedraaid, met de kopvoegen precies op de randen"""
    n = max(4, round((s1 - s0) / LAAG_))
    a = LAAG_ * int(s0 * 7 % 20)
    P = (pt(g, s0, z, 0.007), pt(g, s1, z, 0.007), pt(g, s1, z + h, 0.007), pt(g, s0, z + h, 0.007))
    U = ((VOEG, a), (VOEG, a + n * LAAG_), (VOEG + STEEN, a + n * LAAG_), (VOEG + STEEN, a))
    fijn(k, P, U, (*g.n, 0), la, t, 0.97)


def vrij(gaten, g, s0, s1, z0, z1):
    for h, _, a, z, w, hh in gaten:
        d = np.array(h.a) - g.a
        if h.n @ g.n < 0.9 or abs(d @ g.n) > 0.6:
            continue
        x = d @ g.u + a
        if x < s1 and x + w > s0 and z < z1 and z + hh > z0:
            return False
    return True


def pijp(p, g, k, gaten):
    """regenpijp aan de kant van de buren, of aan een rand waar geen raam zit"""
    if g.L < 3.2 or g.zmax - ztop(g, 0.05, g.L - 0.05) > 0.25 or g.zmax < 2.2:
        return 0
    for s in (0.10, g.L - 0.18) if int(p.c[0] + p.c[1]) % 2 else (g.L - 0.18, 0.10):
        if vrij(gaten, g, s - 0.04, s + 0.12, 0.0, g.zmax):
            blokje(g, k, s, s + 0.08, 0.02, g.zmax - 0.10, 0.02, 0.10, "verf", ZINK, "vlr")
            for z in np.arange(1.3, g.zmax - 0.5, 1.9):  # beugels
                blokje(g, k, s - 0.012, s + 0.092, z, z + 0.035, 0.0, 0.112, "verf", (0.30, 0.31, 0.33), "vlrb")
            return 1
    return 0


def maak(PN, sleutels):
    n = dict(rollaag=0, pijp=0, luifel=0, lamp=0)
    for p in PN:
        gaten = getattr(p, "gaten", [])
        if p.s not in ("huis", "flat", "groot", "zaal", "woon", "rij") or not gaten:
            continue
        o = getattr(p, "o", None) or {}
        k = sleutels[p.i]
        r = random.Random(int(p.c[0] * 100) * 7919 + int(p.c[1] * 100))
        steen = p.m.startswith("steen") and not o.get("latei") and p.jaar < 2005
        t = tuple(np.clip(np.array(p.mt) * (0.86, 0.84, 0.84), 0, 2))
        hoog = 0.21 if p.jaar < 1975 else 0.16
        for g, naam, s, z, w, h in gaten:
            top_ = z + h + (0.07 if naam.startswith(DEUREN) else 0)
            if steen and w > 0.35 and not naam.startswith(KAAL) and top_ + hoog + 0.12 < ztop(g, s, s + w):
                if vrij(gaten, g, s - 0.02, s + w + 0.02, top_ + 0.02, top_ + hoog):
                    rollaag(g, k, max(0.0, s - 0.10), min(g.L, s + w + 0.10), top_ + 0.002, hoog, p.m, t)
                    n["rollaag"] += 1
        if p.s != "huis":
            continue
        for g in p.G:
            if abs(g.n @ p.front) > 0.75 and not o.get("pijp") and p.pan != "riet":  # riet heeft geen goot
                n["pijp"] += pijp(p, g, k, gaten)
        for g, naam, s, z, w, h in gaten:
            if not naam.startswith(DEUREN) or g.n @ p.front < 0.75:
                continue
            zt = z + h + 0.07
            if 1948 < p.jaar < 1986 and zt + 0.45 < ztop(g, max(0, s - 0.3), min(g.L, s + w + 0.3)):
                if vrij(gaten, g, s - 0.02, s + w + 0.02, zt, zt + 0.36):
                    a, b = max(0.02, s - 0.28), min(g.L - 0.02, s + w + 0.28)
                    kist(g, a, b, zt + 0.17, zt + 0.29, 0.72, "verf", p.st.goot, 0.0, "tnewb")
                    n["luifel"] += 1
            for a in (s + w + 0.17, s - 0.29):  # lamp naast de deur
                if a > 0.05 and a + 0.12 < g.L and vrij(gaten, g, a - 0.03, a + 0.15, 1.6, 2.1):
                    blokje(g, k, a, a + 0.12, 1.98, 2.02, 0.0, 0.15, "verf", (0.10, 0.10, 0.11), "vlrbo")
                    blokje(g, k, a + 0.02, a + 0.10, 1.78, 1.98, 0.03, 0.13, "verf", (1.25, 1.18, 1.0), "vlro")
                    n["lamp"] += 1
                    break
    print("afwerking", n)
