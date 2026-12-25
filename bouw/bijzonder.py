"""Gebouwen met een eigen gevel: boerderijen Dorpsweg, kerken, winkelcentrum."""

from los import *
import gevel
import groot

ZAND = (0.98, 0.90, 0.74)


def zoek(p, a, tol=1.6):
    return min(p.G, key=lambda g: np.hypot(*(g.a - np.array(a))))


def spits(g, s, z0, w, h, naam="kerk", koz=WIT, rand=ZAND, o=0.012, br=0.15):
    la, ce = RAAM[naam]
    zr = z0 + h - w * 0.866
    P = [(z0, w / 2), (zr, w / 2)] + [
        (zr + w * math.sin(a), w * math.cos(a) - w / 2) for a in np.linspace(0, math.pi / 3, 6)[1:]
    ]
    c = s + w / 2
    for (z1, b1), (z2, b2) in zip(P[:-1], P[1:]):
        b2 = max(b2, 0.004)
        BK.quad(
            (pt(g, c - b1, z1, o), pt(g, c + b1, z1, o), pt(g, c + b2, z2, o), pt(g, c - b2, z2, o)),
            ((w / 2 - b1, z1 - z0), (w / 2 + b1, z1 - z0), (w / 2 + b2, z2 - z0), (w / 2 - b2, z2 - z0)),
            la,
            koz,
            n=(*g.n, 0),
            par=(w, h),
            cel=ce,
            k=g.k,
        )
        for sd in (1, -1):
            q = (
                (c + sd * b1, z1),
                (c + sd * (b1 + br), z1),
                (c + sd * (b2 + br * (1 if z2 < zr + w * 0.8 else 0.2)), z2 + (0 if z2 <= zr else br * 0.5)),
                (c + sd * b2, z2),
            )
            q = q if sd > 0 else q[::-1]
            BK.quad([pt(g, x, z, o + 0.03) for x, z in q], [(x, z) for x, z in q], LI["stuc"], rand, n=(*g.n, 0), k=g.k)
    kist(g, s - 0.1, s + w + 0.1, z0 - 0.12, z0, 0.14, "stuc", rand, f="tn")


def band(g, z, h=0.12, t=ZAND, o=0.02, s0=0, s1=None):
    vlak(g, s0, g.L if s1 is None else s1, z, z + h, "stuc", t, o)


def boer115(p):
    f = zoek(p, (-58.2, 15.5))
    l = zoek(p, (-51.4, 38.6))
    r_ = zoek(p, (-46.8, 12.0))
    kz = (1.0, 0.98, 0.92)
    for i, c in enumerate((1.75, 4.35, 7.58, 10.18)):
        raam(f, "roede", c - 0.55, 1.0, 1.1, 1.72, kz)
        vlak(f, c - 0.68, c + 0.68, 2.72, 2.95, "steen_rood", (1.15, 0.85, 0.8), 0.02)
    spits(f, f.L / 2 - 1.02, 4.5, 2.04, 1.75, "roede", kz, (1.15, 0.85, 0.8))
    band(f, 3.3, 0.12, (0.78, 0.42, 0.34))
    p.deur = None
    for g, sg in ((l, -1), (r_, 1)):
        L = g.L
        x = lambda v: v if sg > 0 else L - v
        for v in (2.2, 4.9, 7.6):
            raam(g, "roede", x(v) - 0.5, 1.0, 1.0, 1.45, kz)
        for v in (11.2, 13.4, 15.6, 17.8):
            raam(g, "klein", x(v) - 0.42, 1.5, 0.84, 0.62, (0.2, 0.22, 0.2))
        a = x(21.45) - 1.25
        raam(g, "schuurdeur", a, 0.03, 2.5, 2.7, WIT, None)
        if sg > 0:
            deur(g, "deur_groen", x(9.5) - 0.5, 1.05)
            p.deur = (pt(g, x(9.5), 0, 0.8), g.n)
    for g in p.G:
        if g.L > 2:
            vlak(g, 0, g.L, -0.05, 0.58, "stuc", (0.92, 0.9, 0.86), 0.03)
    for sd in (0, 1):  # witte sierlijst langs de topgevel
        W = f.L
        x0, x1 = (0, W / 2) if sd == 0 else (W / 2, W)
        z0, z1 = (3.42, 9.45) if sd == 0 else (9.45, 3.42)
        BK.quad(
            (
                pt(f, x0, z0 - 0.45, 0.17),
                pt(f, x1, z1 - 0.45, 0.17),
                pt(f, x1, z1 + 0.02, 0.17),
                pt(f, x0, z0 + 0.02, 0.17),
            ),
            ((0, 0), (7, 0), (7, 0.4), (0, 0.4)),
            LI["stuc"],
            (1.04, 1.04, 1.02),
            n=(*f.n, 0),
            k=f.k,
        )


def boer117(p):
    f = zoek(p, (-31.4, 16.8))
    kz = (1.0, 0.94, 0.80)
    L = f.L
    for c in (1.75, 4.15, 6.55, 11.25, 13.6, 16.0):
        raam(f, "roede", c - 0.56, 0.95, 1.12, 1.97, kz)
        vlak(f, c - 0.72, c + 0.72, 2.96, 3.06, "stuc", (0.9, 0.88, 0.84), 0.05)
    kist(f, L / 2 - 0.95, L / 2 + 0.95, 0, 0.1, 1.1, "tegels", (0.9, 0.9, 0.9))
    raam(f, "deur_groen", L / 2 - 0.70, 0.12, 1.40, 2.75, WIT, None)
    kist(f, L / 2 - 0.98, L / 2 + 0.98, 3.0, 3.16, 0.32, "stuc", (1, 1, 0.98), f="tnewb")
    p.deur = (pt(f, L / 2, 0, 0.9), f.n)
    for g in p.G:
        if g.L < 1.2:
            continue
        vlak(g, 0, g.L, -0.05, 0.42, "beton", (0.38, 0.38, 0.38), 0.03)
        if g is not f and g.zmin > 4.2 and g.L > 5:
            [raam(g, "roede", v - 0.5, 0.95, 1.0, 1.97, kz) for v in (2.0, 5.4) if v < g.L - 0.6]
        elif g is not f and g.L > 7:
            [
                raam(g, "klein", v - 0.42, 1.25, 0.84, 0.74, (0.2, 0.22, 0.2))
                for v in np.arange(1.8, g.L - 1.2, 2.4)
                if ztop(g, v - 0.5, v + 0.5) > 2.2
            ]
        if g.zmax > 4.2:
            band(g, min(g.zmax, 4.95) - 0.42, 0.30, (1.02, 0.98, 0.88), 0.06)


def dorpskerk(p):
    tz = [FA[i] for i in p.fi if FA[i].pitch < 8 and FA[i].o[:, 2].min() > 17][0]
    c = np.array(tz.poly.centroid.coords[0])
    k = BK.key(*p.c)
    for g in p.G:
        hoog = g.zmin > 15
        if g.L < 0.6:
            continue
        for z in ([] if hoog else np.arange(1.0, min(g.zmax, 5.2) - 0.3, 1.0)):
            band(g, z, 0.13)
        if hoog and g.L > 3:
            [spits(g, g.L / 2 + q - 0.5, 13.9, 1.0, 2.7, "kapel", (0.35, 0.35, 0.33)) for q in (-0.8, 0.8)]
            spits(g, g.L / 2 - 0.6, 5.2, 1.2, 3.6, "kerk", (0.5, 0.5, 0.5))
            q = [(g.L / 2 + 0.72 * math.cos(a), 11.9 + 0.72 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 17)]
            for (x0, y0), (x1, y1) in zip(q[:-1], q[1:]):
                BK.quad(
                    (pt(g, g.L / 2, 11.9, 0.05), pt(g, x0, y0, 0.05), pt(g, x1, y1, 0.05), pt(g, g.L / 2, 11.9, 0.05)),
                    ((0, 0), (1, 0), (1, 1), (0, 1)),
                    LI["stuc"],
                    (1.08, 1.08, 1.05),
                    n=(*g.n, 0),
                    k=k,
                )
            vlak(g, g.L / 2 - 0.03, g.L / 2 + 0.03, 11.9, 12.45, "rabat", (0.02, 0.02, 0.02), 0.07)
            vlak(g, g.L / 2 - 0.4, g.L / 2 + 0.03, 11.87, 11.93, "rabat", (0.02, 0.02, 0.02), 0.07)
            for s in (0, g.L - 0.55):
                kist(g, s, s + 0.55, 0, 9.0, 0.28, "steen_licht", (0.98, 0.86, 0.70), f="tnew")
        elif g.zmax > 4 and g.L > 2.4:
            n = max(1, int(g.L // 2.9))
            for i in range(n):
                x = (i + 0.5) * g.L / n
                h = min(3.5, ztop(g, x - 0.6, x + 0.6) - 1.6)
                if h > 1.7:
                    spits(g, x - 0.55, 1.35, 1.1, h, "kerk", (0.6, 0.6, 0.6))
            for i in range(n + 1):
                x = np.clip(i * g.L / n, 0.25, g.L - 0.25)
                h = ztop(g, x - 0.2, x + 0.2) - 0.7
                kist(g, x - 0.22, x + 0.22, 0, max(1.2, h), 0.45, "steen_oud", p.mt, f="tnew")
    # deur in de voet van de toren en spits
    w = [g for g in p.G if g.zmin > 15 and g.L > 3]
    g = max(w, key=lambda g: g.n @ np.array([-0.9, 0.3]), default=None)
    if g is not None:
        spits(g, g.L / 2 - 0.85, 0.1, 1.7, 3.1, "schuurdeur", WIT)
        p.deur = (pt(g, g.L / 2, 0, 1.0), g.n)
    R = np.array(tz.poly.minimum_rotated_rectangle.exterior.coords)[:4]
    R = R if Polygon(R).exterior.is_ccw else R[::-1]
    z = 18.35
    top = 33.2
    P1 = [c + (q - c) * 0.90 for q in R]
    P2 = [c + (q - c) * 0.70 for q in R]
    t = (0.92, 0.95, 1.02)
    for i in range(4):
        a, b = P1[i], P1[(i + 1) % 4]
        d, e = P2[i], P2[(i + 1) % 4]
        l = np.hypot(*(b - a))
        BK.quad(
            ((*a, z), (*b, z), (*e, z + 1.2), (*d, z + 1.2)),
            ((0, 0), (l, 0), (l * 0.81, 1.9), (l * 0.19, 1.9)),
            LI["pan_donker"],
            t,
            k=k,
        )
        BK.quad(
            ((*d, z + 1.2), (*e, z + 1.2), (*c, top), (*c, top)),
            ((0, 0), (l * 0.6, 0), (l * 0.3, 8), (l * 0.3, 8)),
            LI["pan_donker"],
            t,
            k=k,
        )
        BK.quad(
            ((*b, z - 0.25), (*a, z - 0.25), (*a, z), (*b, z))[::-1],
            ((0, 0), (l, 0), (l, 0.25), (0, 0.25)),
            LI["stuc"],
            (1, 1, 0.98),
            k=k,
        )
    for i in range(4):  # balustrade om de voet van de spits
        a, b = c + (R[i] - c) * 1.02, c + (R[(i + 1) % 4] - c) * 1.02
        l = np.hypot(*(b - a))
        u = (b - a) / l
        n = np.array([u[1], -u[0]])
        BK.doos((*a, z + 0.85), u * l, -n * 0.12, 0.12, LI["stuc"], (0.95, 0.95, 0.92), k=k)
        BK.doos((*a, z - 0.1), u * l, -n * 0.16, 0.22, LI["stuc"], (0.95, 0.95, 0.92), k=k)
        for s_ in np.arange(0.1, l, 0.42):
            BK.doos((*(a + u * s_), z), u * 0.1, -n * 0.1, 0.9, LI["stuc"], (0.92, 0.92, 0.9), k=k, faces="nsew")
    BK.doos((c[0] - 0.03, c[1] - 0.03, top - 0.2), (0.06, 0), (0, 0.06), 1.5, LI["stuc"], (0.9, 0.72, 0.25), k=k)
    BK.doos((c[0] - 0.35, c[1] - 0.03, top + 0.7), (0.7, 0), (0, 0.06), 0.06, LI["stuc"], (0.9, 0.72, 0.25), k=k)


def kerkmodern(p):
    S_ = p.st
    r = S_.r
    for g in sorted(p.G, key=lambda g: -g.L):
        if g.L < 1.8:
            continue
        t = ztop(g, 0.3, g.L - 0.3)
        if t > 4:
            n = int(g.L // 2.1)
            for i in range(n):
                x = (i + 0.5) * g.L / n
                h = min(ztop(g, x - 0.4, x + 0.4) - 1.5, 4.6)
                if h > 1.5 and i % 4 != 3:
                    raam(g, "kerk", x - 0.36, 0.9, 0.72, h, (0.55, 0.55, 0.55))
        elif g.L > 3:
            if g.n @ p.front > 0.7 and p.deur is None:
                raam(g, "winkel", g.L / 2 - 1.3, 0.06, 2.6, 2.35, DON, None, 0.03)
                kist(g, g.L / 2 - 2, g.L / 2 + 2, 2.55, 2.72, 1.9, "stuc", (0.85, 0.85, 0.82), f="tnewb")
                p.deur = (pt(g, g.L / 2, 0, 1.2), g.n)
            else:
                rij(g, "band", 2.8, 2.2, 1.4, 0.95, S_.koz)
    c = max((FA[i] for i in p.fi), key=lambda q: q.o[:, 2].max())
    j = int(np.argmax(c.o[:, 2]))
    x, y, z = c.o[j]
    k = BK.key(*p.c)
    BK.doos((x - 0.05, y - 0.05, z - 0.1), (0.1, 0), (0, 0.1), 2.1, LI["stuc"], (0.95, 0.95, 0.92), k=k)
    BK.doos((x - 0.5, y - 0.05, z + 1.3), (1.0, 0), (0, 0.1), 0.1, LI["stuc"], (0.95, 0.95, 0.92), k=k)


def trapgevel(g, p):
    """treden op de schuine kanten van een topgevel, met een natuurstenen plaat op elke trede"""
    n = max(7, int(g.L / 0.62) | 1)
    b = g.L / n
    for i in range(n):
        s0, s1 = i * b, (i + 1) * b
        za, zb = ztop(g, s0 + 0.02, s0 + 0.04), ztop(g, s1 - 0.04, s1 - 0.02)
        z0, z1 = min(za, zb) - 0.3, max(za, zb) + 0.32
        kist(g, s0, s1, z0, z1, 0.03, p.m, p.mt, -0.30, "tnesw")
        kist(g, s0 - 0.03, s1 + 0.03, z1, z1 + 0.09, 0.08, "stuc", ZAND, -0.35, "tneswb")


def raadhuis(p, oud=True):
    """het oude raadhuis van rond 1600: baksteen met natuurstenen banden, blokken boven de ramen en trapgevels"""
    kz = (1.0, 0.97, 0.86)
    p.deur = None
    for g in p.G:
        if g.L < 1.4 or g.zmax < 2.2:
            continue
        kist(g, 0, g.L, -0.05, 0.45, 0.03, "stuc", (0.62, 0.60, 0.56), 0, "tn")
        schuin = not is_goot(g) and g.zmax - g.zmin > 2.0 and g.L > 5
        if oud:
            for z in np.arange(1.25, g.zmax - 0.5, 1.15):
                bekleed(g, 0, g.L, z, z + 0.11, "stuc", ZAND, 0.012)
        if schuin and oud:
            trapgevel(g, p)
        voor = g.n @ p.front > 0.75
        n = max(1, int(g.L // 2.7))
        for z, w, h in ((0.95, 1.15, 1.75), (3.75, 1.05, 1.45), (6.4, 0.8, 1.05), (8.7, 0.6, 0.8)):
            for i in range(n):
                s = (i + 0.5) * g.L / n - w / 2
                if voor and p.deur is None and z < 1 and i == n // 2 and past(g, s, 0.1, 1.15, 2.3):
                    deur(g, "deur_groen", s, 1.15, 2.3)
                    p.deur = (pt(g, s + 0.57, 0, 1.0), g.n)
                elif past(g, s, z, w, h, 0.3):
                    raam(g, "roede", s, z, w, h, kz, "stuc", 0.02)
                    if oud:  # blokken in de boog boven het raam
                        for x in (s - 0.10, s + w / 2 - 0.10, s + w - 0.10):
                            kist(g, x, x + 0.20, z + h, z + h + 0.24, 0.045, "stuc", ZAND, 0, "tnewb")


def raadhuis_bij(p):
    raadhuis(p, False)


def appartement(p):
    """woongebouw van na 2010: hoge ramen, donkere kozijnen, lichte banden per laag en balkons met een hekje"""
    kz = (0.13, 0.14, 0.15)
    p.deur = None
    for g in p.G:
        t = ztop(g, 0.2, g.L - 0.2)
        nv = int((t + 0.2) // 3.05)
        if g.L < 1.5 or nv < 1:
            continue
        for f in range(1, nv + 1):
            bekleed(g, 0, g.L, 3.05 * f - 0.12, 3.05 * f + 0.10, "stuc", (0.92, 0.90, 0.86), 0.015)
        if g.L < 2.4:
            continue
        n = max(1, round(g.L / 3.7))
        b = g.L / n
        voor = g.n @ p.front > 0.75 and g.L > 4
        for i in range(n):
            m = (i + 0.5) * b
            for f in range(nv):
                z = 3.05 * f
                if f == 0 and voor and p.deur is None and i == n // 2:
                    raam(g, "winkel", m - 1.1, 0.06, 2.2, 2.5, kz, None, 0.03)
                    kist(g, m - 1.7, m + 1.7, 2.68, 2.84, 1.6, "verf", kz, f="tnewb")
                    p.deur = (pt(g, m, 0, 1.2), g.n)
                    continue
                balkon_ = b > 3.2 and f > 0 and g.L > 4 and (i + p.k) % 2 == 0
                w = min(b - 0.9, 2.4 if balkon_ else 1.7)
                if balkon_:
                    raam(g, "pui3", m - w / 2, z + 0.16, w, 2.35, kz, None, 0.02)
                    BR = min(b - 0.3, 3.2)
                    kist(g, m - BR / 2, m + BR / 2, z - 0.10, z + 0.10, 1.35, "beton", (1.05, 1.05, 1.03), f="tnewb")
                    kist(g, m - BR / 2, m + BR / 2, z + 1.08, z + 1.13, 1.33, "verf", kz, 1.27, "tnewsb")
                    for x in np.arange(m - BR / 2, m + BR / 2 + 0.01, 0.2):  # spijlen
                        kist(g, x - 0.012, x + 0.012, z + 0.10, z + 1.08, 1.31, "verf", kz, 1.285, "nsew")
                    for x in (m - BR / 2, m + BR / 2 - 0.04):
                        kist(g, x, x + 0.04, z + 0.10, z + 1.13, 1.33, "verf", kz, 0.0, "ewt")
                else:
                    raam(g, "een2" if w > 1.3 else "een", m - w / 2, z + 0.55, w, 1.95, kz, "stuc", 0.02)


MW = {
    "659459": raadhuis,
    "659461": raadhuis,
    "659462": raadhuis_bij,
    "728036": appartement,
    "728037": appartement,
    "682229": boer115,
    "659528": boer117,
    "660351": dorpskerk,
}
MAT = {
    "659459": ("steen_oud", (1.22, 1.02, 0.95)),
    "659461": ("steen_oud", (1.22, 1.02, 0.95)),
    "659462": ("steen_rood", (0.98, 0.92, 0.90)),
    "728036": ("steen_licht", (0.98, 0.90, 0.84)),
    "728037": ("steen_licht", (0.98, 0.90, 0.84)),
    "682229": ("steen_oud", (1.32, 1.16, 1.06)),
    "659528": ("stuc", (1.02, 1.01, 0.98)),
    "660351": ("steen_rood", (1.12, 1.10, 1.02)),
}
for p in PN:
    s = str(p.id)[-6:]
    if s in MW:
        p.s = "eigen"
        p.mw = MW[s]
        p.m, p.mt = MAT[s]
    if s in ("682229", "659528"):
        p.st.goot = WIT
        p.pan = "pan_donker" if s == "682229" else "pan_oranje"
        p.pt = (0.95, 0.97, 1.02) if s == "682229" else (0.70, 1.05, 1.15)
    if s in ("729524", "677755", "677926", "659527"):
        p.m, p.mt = "damwand", (1.0, 1.0, 1.0)
    if s == "670955":
        p.m, p.mt = "steen_bruin", (1.0, 1.0, 1.0)  # het schuurtje is in deel 1 ook van baksteen
    if s == "660351":
        p.pan = "pan_donker"
        p.pt = (0.95, 0.98, 1.06)
        p.st.goot = ZINK
        p.toren = ("steen_licht", (0.98, 0.86, 0.70))
    if s in ("659459", "659461", "659462"):
        p.pan, p.pt = "pan_oranje", (1.12, 0.98, 0.95) if s != "659462" else (0.72, 0.66, 0.72)
        p.st.goot = (0.30, 0.13, 0.09)  # geen witte lijst door de trapgevel
_gv = gevel.gevelvul


def gevelvul(p):
    if p.s == "eigen":
        p.deur = None
        [setattr(g, "d", voorkant(g.m, g.n)) for g in p.G if not hasattr(g, "d")]
        p.mw(p)
    elif getattr(p, "rc", None):
        recvul(p)
        aanvullen(p)
    elif groot.kan(p):
        groot.maak(p)
    else:
        _gv(p)
        if p.s == "huis":
            aanvullen(p)
