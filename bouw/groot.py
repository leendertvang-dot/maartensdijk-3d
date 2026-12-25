"""Gevels van grote gebouwen zonder eigen regel: bedrijfshal, stal, school of zaal, woongebouw en een rij woningen.

De vorm komt uit 3D BAG, de soort uit tabel_groot.py of gevel.py. Wat er op de gevel zit is per soort gebouw nagebouwd,
niet per pand: van de meeste is geen vrije foto.
"""

import random

from recept import *
from tabel_groot import NIEUW

ABS = lambda laag, *kl: tuple(float(x) for x in np.clip(np.array(kl) / TM[laag], 0, 2))  # echte kleur -> tint
WIT_ = V("wit")
# hal: plaatwerk, kleur van de randen, steen van plint en kantoor
HAL = (
    (("damwand", ABS("damwand", 0.42, 0.43, 0.43)), VF(0.04, 0.07, 0.15), ("steen_bruin", (1.0, 0.95, 0.92))),
    (("damwand", ABS("damwand", 0.17, 0.18, 0.19)), VF(0.40, 0.41, 0.41), ("steen_oud", (0.85, 0.85, 0.86))),
    (("golfplaat", ABS("golfplaat", 0.50, 0.47, 0.38)), VF(0.11, 0.05, 0.03), ("steen_rood", (0.95, 0.9, 0.88))),
    (("steen_geel", (0.92, 0.88, 0.82)), VF(0.30, 0.31, 0.31), ("steen_geel", (0.70, 0.66, 0.62))),
    (("steen_oud", (1.0, 0.94, 0.9)), VF(0.55, 0.54, 0.50), ("steen_oud", (0.72, 0.68, 0.66))),
    (("damwand", ABS("damwand", 0.09, 0.13, 0.11)), VF(0.48, 0.48, 0.45), ("steen_rood", (0.9, 0.86, 0.84))),
)
NET = ABS("damwand", 0.13, 0.16, 0.14)  # windbreekgaas in een open stalwand
PLANK = (
    ("rabat", (0.040, 0.038, 0.036)),
    ("damwand", ABS("damwand", 0.045, 0.075, 0.055)),
    ("rabat", (0.10, 0.055, 0.035)),
)
PANEEL = (VF(0.10, 0.16, 0.24), VF(0.42, 0.40, 0.34), VF(0.07, 0.13, 0.10), VF(0.32, 0.33, 0.34), VF(0.36, 0.13, 0.06))


def lot(p):
    """vaste willekeur per pand"""
    return random.Random(int(p.c[0] * 10) * 7919 + int(p.c[1] * 10))


def stof(p):
    """muur van hallen en stallen; huis.py bouwt de muren hiermee"""
    r = lot(p)
    if p.s == "hal":
        p.kleed = HAL[r.randrange(len(HAL))]
        p.m, p.mt = p.kleed[0]
    elif p.s == "stal":
        oud = p.oud = p.jaar < 1955 and str(p.id)[-6:] not in NIEUW
        p.kleed = PLANK[r.randrange(3)]
        p.m, p.mt = ("steen_oud", (1.02, 0.95, 0.92)) if oud else p.kleed


def lijst(g, kl, h=0.26, uit=0.07):
    """rand langs een rechte bovenkant"""
    if is_goot(g):
        t = ztop(g, 0.1, g.L - 0.1)
        kist(g, 0, g.L, t - h, t + 0.02, uit, "verf", kl, f="tnewb")


def deurgat(g, p, naam, s, w, h, kl, z0=0.03):
    """deur met een stalen kozijn eromheen"""
    raam(g, naam, s, z0, w, h, kl if naam == "pui3" else WIT_, None, 0.02)
    for a, b in ((s - 0.12, s), (s + w, s + w + 0.12)):
        kist(g, a, b, 0, z0 + h + 0.12, 0.09, "verf", kl, f="new")
    kist(g, s, s + w, z0 + h, z0 + h + 0.12, 0.09, "verf", kl, f="tnb")
    if g.n @ p.front > 0.7 and p.deur is None:
        p.deur = (pt(g, s + w / 2, 0, 1.0), g.n)


def hal(p, g, c, t):
    _, rand, steen = p.kleed
    bekleed(g, 0, g.L, -0.05, 0.9 if p.m != steen[0] else 0.45, *steen, 0.02)
    lijst(g, rand)
    if g.L < 3.5:
        return
    s0 = 0.5
    if c > 0.7 and g.L > 12 and t > 3.2 and not getattr(p, "kantoor", False):  # kantoor op de hoek
        p.kantoor = True
        w = min(9.0, g.L * 0.36)
        top_ = min(t - 0.3, 6.3 if t > 5.9 else 3.2)
        bekleed(g, 0, w, 0, top_, *steen, 0.03)
        kist(g, 0, w, top_, top_ + 0.14, 0.09, "verf", rand, f="tnewb")
        deurgat(g, p, "pui3", w - 2.2, 1.7, 2.35, rand)
        kist(g, w - 2.6, w - 0.1, 2.62, 2.78, 1.3, "verf", rand, f="tnewb")
        for z in (0.95, 3.95) if top_ > 6 else (0.95,):
            b = w - (2.9 if z < 2 else 0.9)
            n = max(1, round(b / 2.4))
            for i in range(n):
                raam(g, "band", 0.45 + i * b / n, z, b / n - 0.16, 1.45, rand, "stuc", 0.045)
        s0 = w + 0.8
    vrij = g.L - 0.5 - s0
    if abs(c) > 0.7 and t > 2.9 and vrij > 4:
        n = min(4 if c > 0 else 2, max(1, int(vrij // 6.5)))
        w, h = min(3.8, vrij / n - 0.9), min(4.0, t - 0.75)
        for i in range(n):
            s = s0 + (i + 0.5) * vrij / n - w / 2
            if past(g, s, 0.03, w, h, 0.3):
                deurgat(g, p, "garage_wit", s, w, h, rand)
        if t > 5.4:
            rij(g, "strook", 4.4, 3.4, t - 1.35, 0.75, rand, m=s0, dorpel=None)
    elif t > 3:
        rij(g, "strook", 4.4, 3.2, t - 1.3, 0.75, rand, dorpel=None)
        for s in np.arange(4.0, g.L - 2, 8.8):  # hemelwaterafvoer
            kist(g, s, s + 0.1, 0, t - 0.2, 0.12, "verf", ZINK, 0.02, "new")


def stal(p, g, c, t):
    oud, kop = p.oud, not is_goot(g)
    if not oud:
        bekleed(g, 0, g.L, -0.05, 1.05, "beton", (0.95, 0.95, 0.93), 0.03)
    if g.L < 3.5:
        return
    if kop or g.L < 9:  # kopgevel: grote schuifdeuren, planken in de punt
        zp = max(2.9, min(t, 4.2)) if kop else t
        if oud and kop and g.zmax > zp + 0.6:
            bekleed(g, 0, g.L, zp, 99, *p.kleed, 0.025)
        n = 2 if g.L > 22 else 1
        w = min(4.2, g.L * 0.4)
        for i in range(n):
            s = (i + 0.5) * g.L / n - w / 2
            h = min(3.5, ztop(g, s, s + w) - 0.35)
            if h > 1.9:
                deurgat(g, p, "schuurdeur", s, w, h, V("zwart"))
        if g.L > 9 and past(g, 0.9, 0.03, 0.95, 2.05):
            deurgat(g, p, "deur_groen", 0.9, 0.95, 2.05, WIT_)
    elif oud:  # lage muur met stalramen
        rij(g, "roede", 2.9, 1.0, 1.15, min(0.8, t - 1.4), WIT_) if t > 2.1 else None
    elif t > 2.2:  # open zijkant met windbreekgaas tussen de spanten
        bekleed(g, 0.1, g.L - 0.1, 1.05, t - 0.22, "damwand", NET, 0.012)
        n = max(1, round(g.L / 5))
        for i in range(n + 1):
            s = min(g.L - 0.18, i * g.L / n)
            kist(g, s, s + 0.18, 0, t - 0.1, 0.08, "verf", ZINK, 0.0, "new")
        kist(g, 0, g.L, 1.05, 1.13, 0.10, "verf", ZINK, f="tnb")
    if p.deur is None and c > 0.7:
        p.deur = (pt(g, g.L / 2, 0, 1.0), g.n)


def vakken(p, g, t, laag, n, b, naam, w, z, h, kl, kz):
    """een laag ramen met een gekleurd paneel eronder; geeft terug welke vakken gelukt zijn"""
    for i in range(n):
        s = (i + 0.5) * b - w / 2
        if i in laag:
            continue
        ho = min(h, ztop(g, s, s + w) - z - 0.16)  # onder een lage dakrand een lager raam
        if ho < 0.7 or not past(g, s, z, w, ho, 0.12):
            continue
        if kl is not None and z > 0.7:
            kist(g, s, s + w, z - 0.62, z - 0.07, 0.035, "verf", kl, f="n")
        raam(g, naam, s, z, w, ho, kz, "stuc", 0.02)


def zaal(p, g, c, t):
    """school, kantine of clubhuis: brede ramen met een paneel eronder, lichte banden en een glazen ingang"""
    r = lot(p)
    kl, kz = PANEEL[r.randrange(len(PANEEL))], (WIT_, V("antraciet"), V("grijs"))[r.randrange(3)]
    lijst(g, VF(0.60, 0.60, 0.57), 0.34, 0.12)
    if g.L < 2.6 or t < 2.4:
        return
    nv = max(1, int((t + 0.35) // 3.1))
    for f in range(1, nv):
        kist(g, 0, g.L, 3.1 * f - 0.10, 3.1 * f + 0.12, 0.03, "stuc", (0.80, 0.78, 0.73), f="tnb")
    n = max(1, round(g.L / 3.6))
    b = g.L / n
    dicht = set()
    if c > 0.7 and p.deur is None and g.L > 7:
        m = n // 2
        dicht = {m}
        w = min(b - 0.3, 3.0)
        s = (m + 0.5) * b - w / 2
        deurgat(g, p, "pui3", s, w, min(2.55, t - 0.3), kz)
        d, z = 2.2, min(2.72, t - 0.1)
        kist(g, s - 0.8, s + w + 0.8, z, z + 0.22, d, "verf", VF(0.55, 0.55, 0.53), f="tnewb")
        for x in (s - 0.7, s + w + 0.6):  # paaltjes onder de luifel
            kist(g, x, x + 0.1, 0, z, d - 0.1, "verf", kz, d - 0.2, "nsew")
    for f in range(nv):
        vakken(
            p, g, t, dicht if f == 0 else (), n, b, "een2" if b > 3 else "een", b - 0.75, 3.1 * f + 0.98, 1.7, kl, kz
        )
    if not is_goot(g) and g.zmax > 3.1 * nv + 1.2:  # planken in de punt
        bekleed(g, 0, g.L, 3.1 * nv + 0.05, 99, "rabat", (0.16, 0.15, 0.14), 0.02)


def woon(p, g, c, t):
    """woongebouw: ramen en balkons om en om, op de begane grond een ingang met luifel"""
    r = lot(p)
    kz = WIT_ if p.jaar < 2000 else V("antraciet")
    kl = PANEEL[r.randrange(len(PANEEL))]
    lijst(g, VF(0.62, 0.62, 0.59), 0.3, 0.1)
    if g.L < 2.2 or t < 2.4:
        return
    nv = max(1, int((t + 0.3) // 2.9))
    lang = abs(c) < 0.7 if p.fp.length > 0 and g.L > 14 else g.L > 9
    n = max(1, round(g.L / 3.5))
    b = g.L / n
    for i in range(n):
        m = (i + 0.5) * b
        for f in range(nv):
            z = 2.9 * f
            if f == 0 and p.deur is None and (c > 0.7 or lang) and i == n // 2 and b > 2.4:
                deurgat(g, p, "pui3", m - 1.0, 2.0, 2.35, kz)
                kist(g, m - 1.5, m + 1.5, 2.55, 2.7, 1.4, "verf", kz, f="tnewb")
                p.deur = p.deur or (pt(g, m, 0, 1.0), g.n)
                continue
            if g.L > 9 and b > 3 and i % 3 == 1 and past(g, m - 1.2, z + 0.12, 2.4, 2.25, 0.1):
                raam(g, "pui3", m - 1.2, z + 0.12, 2.4, 2.25, kz, None, 0.02)
                if f:
                    kist(g, m - 1.6, m + 1.6, z - 0.08, z + 0.1, 1.4, "beton", (1.05, 1.05, 1.03), f="tnewb")
                    kist(g, m - 1.6, m + 1.6, z + 0.1, z + 1.05, 1.38, "verf", kl, 1.33, "nst")
                    for x in (m - 1.6, m + 1.55):
                        kist(g, x, x + 0.05, z + 0.1, z + 1.05, 1.36, "verf", kl, 0.0, "ewt")
                continue
            w = min(1.9, b - 0.8)
            if w > 0.5 and past(g, m - w / 2, z + 0.9, w, 1.4, 0.12):
                raam(g, "een2" if w > 1.3 else "een", m - w / 2, z + 0.9, w, 1.4, kz, "stuc", 0.02)


def rijtje(p, g, c, t):
    """een rij woningen die in de open data een pand is"""
    lijst(g, WIT_, 0.24, 0.1)
    if g.L < 3 or t < 2.4:
        return
    kl = PANEEL[lot(p).randrange(len(PANEEL))]
    if abs(c) < 0.7:
        rij(g, "slaap", 4.5, 1.1, 3.6, 1.1, WIT_) if t > 5 else None
        return
    n = max(1, round(g.L / 6.1))
    b = g.L / n
    for i in range(n):
        s, om = i * b, (i % 2) * 1.0
        f = lambda a, w: s + (b - a - w if om else a)  # om en om gespiegeld
        if c > 0:
            deur(g, "deurglas", f(0.45, 0.95), 0.95, 2.12)
            if p.deur is None:
                p.deur = (pt(g, f(0.45, 0.95) + 0.5, 0, 1.0), g.n)
            kist(g, f(0.25, 1.4), f(0.25, 1.4) + 1.4, 2.42, 2.54, 0.8, "verf", WIT_, f="tnewb")
            raam(g, "woon70", f(2.1, 2.9), 0.75, min(2.9, b - 2.5), 1.65, WIT_)
        else:
            raam(g, "pui3", f(0.5, 3.0), 0.12, min(3.0, b - 1.0), 2.2, WIT_, None)
        if past(g, s + 0.5, 3.45, b - 1.0, 1.3, 0.1):
            w = (b - 1.2) / 2
            kist(g, s + 0.5, s + b - 0.5, 2.85, 3.38, 0.035, "verf", kl, f="n")
            for k in range(2):
                raam(g, "slaap", s + 0.5 + k * (w + 0.2), 3.45, w, 1.3, WIT_)
        if i:  # muurdam tussen twee woningen
            kist(g, s - 0.12, s + 0.12, 0, t - 0.2, 0.06, p.m, tuple(0.8 * v for v in p.mt), f="new")


SOORTEN = dict(hal=hal, stal=stal, zaal=zaal, woon=woon, rij=rijtje, flat=zaal, groot=zaal)
SOORTEN.update({"Aeres": zaal, "Martin Luther Kingschool": zaal})  # namen uit de open data
for q in PN:
    if q.s in ("hal", "stal"):
        stof(q)


def kan(p):
    return p.s in SOORTEN and not (p.s == "groot" and p.jaar < 1950)


def maak(p):
    p.deur = None
    for g in p.G:
        g.d = getattr(g, "d", None) or voorkant(g.m, g.n)
    p.D = sorted((h for g in p.G for h in delen(g)), key=lambda g: (-round(float(g.n @ p.front), 1), -g.L))
    for g in p.D:
        if g.zmax > 1.9 and g.L > 0.9:
            SOORTEN[p.s](p, g, float(g.n @ p.front), ztop(g, 0.2, g.L - 0.2) if g.L > 0.6 else g.zmax)


def daklicht(p, vlakken, k):
    """lichtstraat en lichtplaten in het dak van een stal of loods, zoals op de luchtfoto"""
    n = 0
    licht = ABS("stuc", 0.60, 0.62, 0.62)
    for q in vlakken:
        if getattr(q, "schuur", None):
            for x, y, b, h in q.schuur[1]:
                # een lichtstraat in de nok steekt iets uit, een plaat ligt gelijk met het dak
                o = 0.10 if b > 6 else 0.03
                f = lambda u, v, z: q.m + q.e1 * (x + u * b / 2) + q.e2 * (y + v * h / 2) + q.n * z
                P = [f(u, v, o) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
                BK.quad(P, ((0, 0), (b, 0), (b, h), (0, h)), LI["stuc"], licht, n=tuple(q.n), k=k)
                n += 1
            continue
        if q.pitch < 8 or q.pitch > 35 or q.a < 90:
            continue
        R_ = q.o - q.m
        a, h = R_ @ q.e1, R_ @ q.e2
        poly = Polygon(np.stack([a, h], 1)).buffer(-0.7)
        l, d = np.ptp(a), np.ptp(h)
        if poly.is_empty or l < 14:
            continue
        rijen = (0.5,) if d < 8 else (0.33, 0.66)
        for f in rijen:
            for x in np.arange(a.min() + 3, a.max() - 3, 4.2):
                y = h.min() + f * d
                if not poly.contains(Polygon([(x, y - 0.8), (x + 1.0, y - 0.8), (x + 1.0, y + 0.8), (x, y + 0.8)])):
                    continue
                P = [
                    q.m + q.e1 * u + q.e2 * v + q.n * 0.03
                    for u, v in ((x, y - 0.8), (x + 1, y - 0.8), (x + 1, y + 0.8), (x, y + 0.8))
                ]
                BK.quad(P, ((0, 0), (1, 0), (1, 1.6), (0, 1.6)), LI["stuc"], licht, n=tuple(q.n), k=k)
                n += 1
    return n
