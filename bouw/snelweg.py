"""De A27: hoogte van de weg, vangrails, lichtmasten, het portaal en het begroeide scherm aan de dorpskant.

De hoogte komt uit de open hoogtekaart (AHN), de plekken van masten, portaal en vangrails uit AHN en de luchtfoto.
"""

import math
import numpy as np

# hoogte van het wegdek boven het maaiveld, om de honderd meter gemeten; bij de Dorpsweg ligt het viaduct
HOOGTE = np.array(
    [
        (-640, 1.2), (-550, 1.35), (-450, 1.8), (-350, 2.5), (-250, 3.5), (-150, 4.6), (-85, 5.3), (-38, 5.8),
        (82, 5.8), (120, 5.2), (160, 4.4), (220, 3.4), (280, 2.6), (360, 1.8), (450, 1.35), (540, 1.2),
    ]
)  # fmt: skip
Y_ = np.arange(-700, 601.0)
_w = np.exp(-0.5 * (np.arange(-40, 41) / 13.0) ** 2)
# zonder knikken, anders steken wegdek en rijstroken door elkaar
Z_ = np.convolve(np.pad(np.interp(Y_, HOOGTE[:, 0], HOOGTE[:, 1]), 40, "edge"), _w / _w.sum(), "valid")
BERM = 3.4  # vlakke berm naast de weg, daarna loopt het talud af
TALUD = 1.6  # meter opzij per meter omlaag
VERZINKT = (0.50, 0.53, 0.55)
MASTEN = (-585, -507, -436, -364, -293, -222, -151, -74, -10, 62, 136, 208, 282, 356, 430, 505)
PORTAAL = -78.0


def zA(y):
    return np.interp(np.asarray(y, float), Y_, Z_)


def bouw(BK, LI, ax):
    """ax: per rij y, linkerrand en rechterrand van de snelweg"""
    staal = LI["stuc"]
    li = lambda y: float(np.interp(y, ax[:, 0], ax[:, 1])) - 1.5
    re = lambda y: float(np.interp(y, ax[:, 0], ax[:, 2])) + 1.5
    mid = lambda y: (li(y) + re(y)) / 2

    def staaf(p, q, b, laag=staal, tint=VERZINKT, k=None):
        """rechte balk van p naar q met een vierkante doorsnede"""
        p, q = np.asarray(p, float), np.asarray(q, float)
        t = (q - p) / np.linalg.norm(q - p)
        u = np.cross(t, (0, 0, 1.0) if abs(t[2]) < 0.9 else (1.0, 0, 0))
        u *= b / 2 / np.linalg.norm(u)
        w = np.cross(t, u)
        H = [u + w, w - u, -u - w, u - w]
        l = float(np.linalg.norm(q - p))
        for i in range(4):
            g, h = H[i], H[(i + 1) % 4]
            BK.quad((p + g, q + g, q + h, p + h)[::-1], ((0, b), (l, b), (l, 0), (0, 0)), laag, tint, k=k)

    def dwars(y):
        """richting langs de weg en dwars erop, bij y"""
        t = np.array([mid(y + 10) - mid(y - 10), 20.0])
        t /= np.hypot(*t)
        return t, np.array([t[1], -t[0]])

    def rail(rand, y0, y1):
        """vangrail: gegolfde plank aan twee kanten en om de vier meter een paal"""
        Y = np.arange(y0, y1, 8.0)
        for a, b in zip(Y, Y + 8):
            p, q = np.array([rand(a), a, float(zA(a))]), np.array([rand(b), b, float(zA(b))])
            k = BK.key(p[0], a)
            for kant in (1, -1):
                o = np.array([0.09 * kant, 0, 0])
                e, f = (p, q) if kant > 0 else (q, p)
                for z0, z1, dx in ((0.44, 0.59, 0.0), (0.59, 0.74, 0.0)):  # twee golven, met een vouw in het midden
                    n = (kant * 0.9, 0, -0.42 if z0 < 0.5 else 0.42)
                    BK.quad(
                        (e + o + (0, 0, z0), f + o + (0, 0, z0), f + o + (0, 0, z1), e + o + (0, 0, z1)),
                        ((0, 0), (8, 0), (8, 0.15), (0, 0.15)),
                        staal,
                        VERZINKT,
                        n=n,
                        k=k,
                    )
            BK.quad(
                [v + (d, 0, 0.74) for v, d in ((p, -0.09), (p, 0.09), (q, 0.09), (q, -0.09))],
                ((0, 0), (0.18, 0), (0.18, 8), (0, 8)),
                staal,
                VERZINKT,
                n=(0, 0, 1),
                k=k,
            )
            for s in (0.0, 0.5):
                v = p + (q - p) * s
                BK.doos(v - (0.04, 0.05, 0.1), (0.08, 0), (0, 0.1), 0.72, staal, (0.42, 0.45, 0.47), faces="nesw", k=k)

    rail(lambda y: mid(y) - 1.5, -640, 540)
    rail(lambda y: mid(y) + 1.5, -640, 540)
    rail(lambda y: li(y) + 0.5, -152, 540)
    rail(lambda y: re(y) - 0.5, -472, 240)

    # laag scherm met klimop aan de dorpskant, niet op het viaduct
    for y0, y1 in ((-400, -8), (52, 200)):
        Y = np.arange(y0, y1, 8.0)
        for a, b in zip(Y, Y + 8):
            b = min(b, y1)
            x0, x1, za, zb = re(a) + 2.5, re(b) + 2.5, float(zA(a)) - 0.5, float(zA(b)) - 0.5
            h = 2.1
            for d0, d1, omgekeerd in ((0.0, 0.0, True), (0.35, 0.35, False)):
                p, q = (x0 + d0, a), (x1 + d1, b)
                P = ((*p, za), (*q, zb), (*q, zb + h), (*p, za + h))
                P = (P[1], P[0], P[3], P[2]) if omgekeerd else P
                BK.quad(P, ((a, 0), (b, 0), (b, h), (a, h)), LI["haag"], (0.8, 0.85, 0.75), ao=(0.6, 0.6, 1, 1))
            BK.quad(
                ((x0, a, za + h), (x0 + 0.35, a, za + h), (x1 + 0.35, b, zb + h), (x1, b, zb + h)),
                ((0, a), (0.35, a), (0.35, b), (0, b)),
                LI["haag"],
                (0.9, 0.95, 0.8),
            )

    # dubbele lichtmasten in de middenberm
    for y in MASTEN:
        x, z = mid(y), float(zA(y))
        t, n = dwars(y)
        k = BK.key(x, y)
        staaf((x, y, z - 0.2), (x, y, z + 5), 0.20, k=k)
        staaf((x, y, z + 5), (x, y, z + 12), 0.13, k=k)
        for s in (1, -1):
            e = np.array([x, y]) + n * s * 1.7
            staaf((x, y, z + 11.8), (*e, z + 12.1), 0.07, k=k)
            o = e + n * s * 0.35 - t * 0.16
            BK.doos((*(o - n * 0.4), z + 12.06), n * 0.8, t * 0.32, 0.1, staal, (0.7, 0.72, 0.74), faces="tnesw", k=k)
            p, q, u, v = [
                (*(o - n * 0.4 + n * 0.8 * i + t * 0.32 * j), z + 12.05) for i, j in ((0, 1), (1, 1), (1, 0), (0, 0))
            ]
            BK.quad((p, q, u, v), ((0, 0), (1, 0), (1, 1), (0, 1)), staal, (1.5, 1.5, 1.4), k=k)

    # portaal over beide rijbanen, met boven elke strook een donker matrixbord
    t, n = dwars(PORTAAL)
    c, z = np.array([mid(PORTAAL), PORTAAL]), float(zA(PORTAAL))
    half, z0, z1, d = 30.5, z + 6.0, z + 7.1, 0.5
    k = BK.key(*c)
    pt = lambda s, l, h: (*(c + n * s + t * l), h)
    for l in (-d, d):
        for h in (z0, z1):
            staaf(pt(-half, l, h), pt(half, l, h), 0.13, k=k)
        for s in (-half, half):
            staaf(pt(s, l, 0.0), pt(s, l, z1), 0.22, k=k)
    m = 38
    S_ = np.linspace(-half, half, m + 1)
    for i, (a, b) in enumerate(zip(S_[:-1], S_[1:])):
        p, q = (z0, z1) if i % 2 else (z1, z0)
        for l in (-d, d):
            staaf(pt(a, l, p), pt(b, l, q), 0.06, k=k)
        e, f = (-d, d) if i % 2 else (d, -d)
        staaf(pt(a, e, z1), pt(b, f, z1), 0.06, k=k)
        staaf(pt(a, e, z0), pt(b, f, z0), 0.06, k=k)
    # naar het zuiden rijdt men op de westelijke baan en ziet men de noordkant
    for baan in (-1, 1):
        for strook in (2.75, 6.25, 9.75):
            s = baan * (4 + strook + 0.6)
            kant = 1 if baan < 0 else -1
            o = c + n * (s - 0.75) + t * (kant * (d + 0.12) + (0 if kant > 0 else -0.3))
            BK.doos((*o, z0 - 0.35), n * 1.5, t * 0.3, 1.5, staal, (0.05, 0.05, 0.055), k=k)
    print("snelweg: lichtmasten", len(MASTEN))
