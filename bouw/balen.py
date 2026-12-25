"""Balenwagen met kraan, de textuur van hooi en de plekken waar de balen liggen. Eigen ontwerp, zonder merk en kenteken.

python bouw/balen.py            maakt public/data/balen.bin, balen.json en balen.webp

x = vooruit, y = links, z = omhoog, meters. De wagen staat met het midden tussen zijn assen op x = 0. Delen die bewegen
hebben hun draaipunt op nul: de giek en de arm wijzen dan recht vooruit, de klauw hangt recht naar beneden. De vorm van
een baal zelf maakt src/baalbeeld.js, die heeft hier alleen de textuur en de maten van.
"""

import gzip
import json
import math

import cairocffi as cairo
import cv2
from trekker import blok, licht, omwenteling, pijp
from voertuig import *

STRAAL, BREED = 0.625, 1.20  # van een ronde baal
AS, YW, RW = 0.60, 0.90, 0.50  # assen voor en achter het midden, wielen opzij; het wiel is dat van de kipper
DISSEL = 4.95  # oog van de dissel voor het midden tussen de assen
X0, X1, Y1, BODEM = -2.32, 2.92, 1.24, 1.14  # laadvloer
BED = (-1.95, 0.98)  # scharnier waar de vloer om kiept
HEK = (X0, BODEM - 0.03)  # scharnier van het achterhek
KRAAN = 3.45
SCHOUDER = (0.10, 1.78)
GIEK, ARM, SCHUIF = 2.35, 2.00, 1.70  # lengte van de giek, de arm en hoe ver die uitschuift
CIL = 0.80  # lengte van een cilinder en van zijn stang
LAAG = ((0.30, 1.16), (0.95, -0.13))  # hefcilinder: op de zuil en onder de giek
HOOG = ((1.45, 0.15), (-0.25, 0.16))  # knikcilinder: op de giek en op de hefboom van de arm
KLAUW = (0.30, -0.42)  # draaipunt van een klauw onder de kop
HART = 0.42 + 0.08 + STRAAL  # van de top van de arm tot het midden van de baal die eraan hangt


def balk(M, deel, a, b, dik, hoog, mat, spiegel=False, dik2=None, hoog2=None):
    """rechte koker van a naar b; dik en hoog mogen naar het eind toe anders worden"""
    a, b = np.array(a, float), np.array(b, float)
    t = (b - a) / np.linalg.norm(b - a)
    u = np.cross([0, 0, 1], t)
    u = u / np.linalg.norm(u) if np.linalg.norm(u) > 1e-6 else np.array([0, 1.0, 0])
    w = np.cross(t, u)
    P = []
    for p, d, h in ((a, dik, hoog), (b, dik2 or dik, hoog2 or hoog)):
        P += [p + u * d / 2 * s + w * h / 2 * q for s, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    P = np.array(P)
    for f in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
        V = P[list(f)]
        n = np.cross(V[1] - V[0], V[2] - V[0])
        n /= np.linalg.norm(n)
        T = np.array([(0, 1, 2), (0, 2, 3)])
        if n @ (V.mean(0) - P.mean(0)) < 0:
            n, T = -n, T[:, ::-1]
        N = np.tile(n, (4, 1))
        (M.spiegel if spiegel else M.bij)(deel, V, T, N, mat, ao=licht(V, N, 0.2, 1.2))


def bout(M, deel, x, z, b, r=0.05, mat="metaal"):
    """pen door een scharnier, dwars"""
    pijp(M, deel, [(x, -b, z), (x, b, z)], r, mat, 10)


def wagen(M):
    D = "wagen"
    # twee langsbalken, naar voren toe samen in de dissel
    balk(M, D, (-2.10, 0.42, 0.83), (3.10, 0.42, 0.83), 0.10, 0.17, "lak", True)
    balk(M, D, (3.05, 0.42, 0.83), (4.30, 0.05, 0.62), 0.10, 0.16, "lak", True, 0.09, 0.12)
    balk(M, D, (4.15, 0, 0.625), (DISSEL - 0.10, 0, 0.575), 0.13, 0.11, "kunststof")
    # oog van de dissel om de trekhaak
    a = np.linspace(0, 2 * np.pi, 13)
    pijp(M, D, [(DISSEL + 0.055 * np.cos(q), 0.055 * np.sin(q), 0.575) for q in a], 0.026, "metaal", 6)
    for x in (-2.05, -1.10, 0.0, 1.10, 2.15, 3.02):
        blok(M, D, (x - 0.045, -0.42, 0.77), (x + 0.045, 0.42, 0.89), "lak")
    # assen in een schommel met bladveren
    for s in (1, -1):
        pijp(M, D, [(s * AS, -YW + 0.05, RW), (s * AS, YW - 0.05, RW)], 0.052, "kunststof", 8)
        a = np.linspace(-1, 1, 7)
        for i, b in enumerate((0.44, 0.34, 0.22)):
            P = [(s * AS + k * b, 0.52, RW + 0.085 + i * 0.022 - 0.055 * k * k) for k in a]
            for p, q in zip(P[:-1], P[1:]):
                balk(M, D, p, q, 0.07, 0.018, "kunststof", True)
    balk(M, D, (-0.14, 0.52, 0.66), (0.14, 0.52, 0.66), 0.09, 0.12, "kunststof", True)
    blok(M, D, (-0.10, 0.44, 0.60), (0.10, 0.60, 0.80), "lak", True)
    # hydraulische cilinder die de vloer kiept: alleen het onderste stuk, de rest zit onder de vloer
    pijp(M, D, [(0.55, 0, 0.80), (1.05, 0, 0.92)], 0.075, "kunststof", 10)
    # achter: balk met lampen, reflectoren en de scharnieren van de vloer
    blok(M, D, (-2.16, -1.10, 0.62), (-2.10, 1.10, 0.77), "lak2")
    blok(M, D, (-2.19, 0.80, 0.645), (-2.15, 1.03, 0.745), "achterlicht", True)
    for y in (-0.62, 0.46):
        V, T, N = plat([(y, 0.63), (y + 0.16, 0.63), (y + 0.08, 0.76)], 0.012, "x", -2.17)
        M.bij(D, V, T, N, "remklauw")
    blok(M, D, (-2.12, 0.40, 0.70), (-2.04, 0.48, 0.86), "lak", True)
    blok(M, D, (BED[0] - 0.06, 0.37, 0.88), (BED[0] + 0.06, 0.47, BED[1] + 0.03), "lak", True)
    # zijreflectoren
    for x in (-1.6, 2.6):
        blok(M, D, (x, 0.47, 0.80), (x + 0.09, 0.485, 0.86), "knipper", True)
    # voet van de kraan, met een tank en slangen
    blok(M, D, (KRAAN - 0.30, -0.34, 0.74), (KRAAN + 0.24, 0.34, 0.98), "lak")
    omwenteling_op(M, D, (KRAAN, 0, 0.98), [(0.25, 0.0), (0.25, 0.07), (0.21, 0.09), (0.0, 0.09)], "kunststof")
    blok(M, D, (KRAAN - 0.62, 0.46, 0.60), (KRAAN - 0.12, 0.72, 0.92), "kunststof")
    pijp(M, D, [(KRAAN - 0.37, 0.59, 0.90), (KRAAN - 0.37, 0.59, 0.96)], 0.05, "metaal", 9)
    for y in (0.06, 0.10):
        P = kromme([(DISSEL - 0.05, y, 0.72), (4.5, y + 0.03, 0.60), (4.0, y + 0.08, 0.80), (KRAAN + 0.20, y, 0.93)], 6)
        pijp(M, D, P, 0.013, "rubber", 6)
    # steunbalk waar de steunpoten in zitten
    blok(M, D, (KRAAN - 0.09, -1.10, 0.76), (KRAAN + 0.09, 1.10, 0.92), "lak")
    blok(M, D, (KRAAN - 0.085, 1.04, 0.42), (KRAAN + 0.085, 1.20, 1.02), "lak", True)
    # spatborden met een opstap
    a = np.linspace(0.10, np.pi - 0.10, 9)
    for c in (AS, -AS):
        for p, q in zip(a[:-1], a[1:]):
            r = RW + 0.05
            P = [
                (c + np.cos(t) * k, min(np.sin(t) * k + RW, 1.035))
                for t, k in ((p, r), (q, r), (q, r + 0.012), (p, r + 0.012))
            ]
            if abs(P[0][0] - c) < 0.12 and abs(P[1][0] - c) < 0.30:
                continue
            V, T, N = plat(P, 0.21, "y", YW)
            M.spiegel(D, V, T, N, "kunststof", ao=0.6)


def omwenteling_op(M, deel, plek, P, mat, n=18):
    """omwentelingsding rechtop; P = (straal, hoogte) van onder naar boven"""
    V, T, N = draai(P, n, "z")
    e = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    if (e * N[T[:, 0]]).sum() < 0:
        T = T[:, ::-1]
    buiten = (V * [1, 1, 0] * N).sum(1)
    if buiten.sum() < 0:
        N, T = -N, T[:, ::-1]
    M.bij(deel, V + plek, T, N, mat, ao=0.85)


def bed(M):
    """de vloer met kopschot, gemeten vanaf het scharnier"""
    D, (bx, bz) = "bed", BED
    x0, x1, z = X0 - bx, X1 - bx, BODEM - bz
    # stalen raam met planken; tussen de planken zit een kier
    for y0, y1 in ((-Y1, -Y1 + 0.07), (Y1 - 0.07, Y1), (0.36, 0.43), (-0.43, -0.36)):
        blok(M, D, (x0, y0, z - 0.11), (x1, y1, z - 0.012 if abs(y0) < 1 else z + 0.05), "lak")
    for x in np.linspace(x0, x1 - 0.06, 8):
        blok(M, D, (x, -Y1 + 0.07, z - 0.10), (x + 0.06, Y1 - 0.07, z - 0.035), "lak")
    n = 11
    b = (2 * Y1 - 0.14) / n
    los = np.random.default_rng(3)
    for i in range(n):
        y = -Y1 + 0.07 + i * b
        h = los.uniform(-0.004, 0.003)
        blok(M, D, (x0 + 0.01, y + 0.006, z - 0.035), (x1 - 0.01, y + b - 0.006, z + h), "hout")
    # richels, zodat de balen onderweg niet rollen; laag genoeg om er bij het kiepen overheen te gaan
    for x in RIJEN:
        for s in (-0.30, 0.30):
            pijp(M, D, [(x + s - bx, -Y1 + 0.10, z + 0.012), (x + s - bx, Y1 - 0.10, z + 0.012)], 0.016, "metaal", 5)
    # kopschot: een raam van buis met een plaat onderin
    x = x1 - 0.04
    h = 1.12
    P = kromme([(x, Y1 - 0.05, z), (x, Y1 - 0.05, z + h - 0.10), (x, Y1 - 0.16, z + h), (x, 0, z + h)], 5)
    pijp(M, D, P, 0.030, "lak", 8, True)
    for y in (0.22, 0.62):
        pijp(M, D, [(x, y, z), (x, y, z + h)], 0.022, "lak", 7, True)
    for q in (0.42, 0.78):
        pijp(M, D, [(x, -Y1 + 0.05, z + q), (x, Y1 - 0.05, z + q)], 0.022, "lak", 7)
    blok(M, D, (x - 0.008, -Y1 + 0.06, z), (x + 0.008, Y1 - 0.06, z + 0.40), "lak")
    # breedtelampjes voorop
    blok(M, D, (x + 0.01, Y1 - 0.16, z + 0.06), (x + 0.04, Y1 - 0.06, z + 0.12), "wit", True)


def hek(M):
    """achterhek, rechtop gemeten vanaf zijn scharnier; het klapt naar achteren open tot een oprit"""
    D, h, y = "hek", 0.72, Y1 - 0.06
    P = kromme([(0, y, 0), (0, y, h - 0.09), (0, y - 0.10, h), (0, 0, h)], 5)
    pijp(M, D, P, 0.026, "lak", 8, True)
    for q in (0.05, 0.38):
        pijp(M, D, [(0, -y, q), (0, y, q)], 0.020, "lak", 7)
    for k in (0.20, 0.60, 0.95):
        pijp(M, D, [(0, k, 0), (0, k, h)], 0.017, "lak", 6, True)


def kraan(M):
    # zuil: draait op de voet, met een vork voor de giek
    D, (sx, sz) = "zuil", SCHOUDER
    omwenteling_op(M, D, (0, 0, 1.07), [(0.19, 0.0), (0.19, 0.06), (0.135, 0.12), (0.125, 0.50), (0.0, 0.50)], "lak")
    for y in (-0.105, 0.105):
        V, T, N = plat(
            [(-0.13, 1.45), (0.16, 1.45), (sx + 0.09, sz - 0.02), (sx + 0.05, sz + 0.09), (sx - 0.07, sz + 0.07)],
            0.014,
            "y",
            y,
        )
        M.bij(D, V, T, N, "lak", ao=0.9)
    bout(M, D, sx, sz, 0.135, 0.040)
    (lx, lz), _ = LAAG
    for y in (-0.075, 0.075):
        V, T, N = plat(
            [(0.08, lz - 0.09), (lx + 0.05, lz - 0.06), (lx + 0.05, lz + 0.06), (0.08, lz + 0.14)], 0.012, "y", y
        )
        M.bij(D, V, T, N, "lak", ao=0.8)
    bout(M, D, lx, lz, 0.10, 0.030)
    # bediening opzij: een blok met hendels
    blok(M, D, (-0.22, 0.14, 1.24), (0.02, 0.27, 1.40), "kunststof")
    for i in range(4):
        pijp(M, D, [(-0.19 + i * 0.06, 0.205, 1.40), (-0.185 + i * 0.06, 0.215, 1.52)], 0.007, "metaal", 5)

    # giek
    D = "giek"
    balk(M, D, (-0.06, 0, 0), (GIEK - 0.12, 0, 0.0), 0.150, 0.20, "lak", False, 0.125, 0.165)
    blok(M, D, (0.30, -0.079, -0.035), (GIEK - 0.45, 0.079, 0.035), "lak2")  # lichte baan opzij
    for y in (-0.086, 0.086):
        V, T, N = plat(
            [
                (GIEK - 0.34, -0.07),
                (GIEK - 0.02, -0.075),
                (GIEK + 0.07, 0.0),
                (GIEK - 0.02, 0.085),
                (GIEK - 0.34, 0.07),
            ],
            0.012,
            "y",
            y,
        )
        M.bij(D, V, T, N, "lak", ao=0.9)
        for (px, pz), s in ((LAAG[1], -1), (HOOG[0], 1)):
            V, T, N = plat(
                [
                    (px - 0.11, s * 0.07),
                    (px + 0.11, s * 0.07),
                    (px + 0.045, pz + s * 0.045),
                    (px - 0.045, pz + s * 0.045),
                ],
                0.011,
                "y",
                y * 0.72,
            )
            M.bij(D, V, T, N, "lak", ao=0.85)
    bout(M, D, *LAAG[1], 0.088, 0.028)
    bout(M, D, *HOOG[0], 0.088, 0.028)
    bout(M, D, GIEK, 0, 0.112, 0.036)
    for y in (-0.022, 0.022):
        pijp(
            M,
            D,
            [(0.10, y, 0.108), (0.9, y, 0.100), (GIEK - 0.30, y, 0.092), (GIEK - 0.02, y, 0.13)],
            0.012,
            "rubber",
            6,
        )

    # arm: koker met de hefboom aan de achterkant, daarin schuift het uitschuifstuk
    D = "arm"
    balk(M, D, (-0.02, 0, 0), (ARM - 0.06, 0, 0), 0.118, 0.150, "lak")
    blok(M, D, (0.35, -0.063, -0.028), (ARM - 0.35, 0.063, 0.028), "lak2")
    blok(M, D, (ARM - 0.13, -0.072, -0.088), (ARM - 0.05, 0.072, 0.088), "kunststof")
    for y in (-0.052, 0.052):
        V, T, N = plat(
            [
                (0.12, -0.07),
                (0.14, 0.07),
                (HOOG[1][0] - 0.02, HOOG[1][1] + 0.045),
                (HOOG[1][0] - 0.05, HOOG[1][1] - 0.03),
                (-0.07, -0.05),
            ],
            0.011,
            "y",
            y,
        )
        M.bij(D, V, T, N, "lak", ao=0.9)
    bout(M, D, *HOOG[1], 0.072, 0.026)
    pijp(M, D, kromme([(0.05, 0.03, 0.09), (0.6, 0.03, 0.098), (ARM - 0.12, 0.03, 0.10)], 4), 0.011, "rubber", 6)
    D = "schuif"
    balk(M, D, (0.10, 0, 0), (ARM - 0.02, 0, 0), 0.088, 0.112, "metaal")  # zit ingeschoven helemaal in de arm
    for y in (-0.040, 0.040):
        V, T, N = plat(
            [(ARM - 0.16, -0.05), (ARM - 0.03, -0.055), (ARM + 0.045, 0), (ARM - 0.03, 0.055), (ARM - 0.16, 0.05)],
            0.010,
            "y",
            y,
        )
        M.bij(D, V, T, N, "lak", ao=0.9)
    bout(M, D, ARM, 0, 0.062, 0.026)

    # kop: hangt aan de arm, met de draaikrans erin
    D = "kop"
    balk(M, D, (0, 0, 0.03), (0, 0, -0.13), 0.052, 0.052, "metaal")
    omwenteling_op(
        M,
        D,
        (0, 0, -0.29),
        [(0.0, 0.0), (0.10, 0.0), (0.115, 0.03), (0.115, 0.13), (0.085, 0.17), (0.0, 0.17)],
        "kunststof",
        16,
    )
    kx, kz = KLAUW
    balk(M, D, (-kx - 0.05, 0, -0.35), (kx + 0.05, 0, -0.35), 0.20, 0.13, "lak")
    blok(M, D, (-0.30, -0.36, -0.44), (0.30, -0.31, -0.36), "lak", True)
    for s in (-1, 1):
        pijp(M, D, [(s * kx, -0.40, kz), (s * kx, 0.40, kz)], 0.030, "metaal", 9)
    # drukplaat die op de baal rust
    blok(M, D, (-0.20, -0.30, -0.49), (0.20, 0.30, -0.455), "kunststof")
    # klauw aan de voorkant (de achterste is dezelfde, omgedraaid): twee kromme tanden met dwarsbuizen
    D = "klauw"
    R = STRAAL + 0.045
    a = np.radians([64, 56, 47, 38, 29, 20, 12])
    P = [(0.0, 0.0)] + [(np.cos(q) * R - kx, np.sin(q) * R - (HART + kz)) for q in a]
    P += [(np.cos(np.radians(4)) * (STRAAL - 0.02) - kx, np.sin(np.radians(4)) * (STRAAL - 0.02) - (HART + kz))]
    for y in (-0.30, 0.30):
        for i, (p, q) in enumerate(zip(P[:-1], P[1:])):
            w = 0.075 - 0.0075 * i
            balk(
                M, D, (p[0], y, p[1]), (q[0], y, q[1]), 0.034, w, "lak" if i < 6 else "metaal", False, 0.034, w - 0.0075
            )
    for i in (3, 5):
        pijp(M, D, [(P[i][0] + 0.01, -0.30, P[i][1]), (P[i][0] + 0.01, 0.30, P[i][1])], 0.019, "lak", 7)

    # cilinder en stang: beide vanaf hun eigen oog langs +x
    D = "cilinder"
    pijp(M, D, [(0.03, 0, 0), (CIL, 0, 0)], 0.045, "kunststof", 12)
    pijp(M, D, [(CIL - 0.05, 0, 0), (CIL + 0.005, 0, 0)], 0.052, "kunststof", 12)
    bout(M, D, 0, 0, 0.05, 0.042, "kunststof")
    D = "stang"
    pijp(M, D, [(0.02, 0, 0), (CIL, 0, 0)], 0.026, "chroom", 10)
    bout(M, D, 0, 0, 0.045, 0.040, "kunststof")

    # steunpoot: zakt uit de koker naast de kraan
    D = "poot"
    blok(M, D, (-0.055, -0.055, 0.12), (0.055, 0.055, 0.86), "metaal", False)
    omwenteling_op(
        M, D, (0, 0, 0.06), [(0.0, 0.0), (0.15, 0.0), (0.15, 0.03), (0.06, 0.07), (0.0, 0.07)], "kunststof", 14
    )


# rijen balen op de vloer, van achter naar voor; twee naast elkaar
RIJEN = [round(X0 + 0.05 + STRAAL + 0.005 + i * (2 * STRAAL + 0.03), 3) for i in range(4)]
VAKKEN = [[x, y] for x in RIJEN for y in (0.61, -0.61)]

# ---- textuur: duizenden losse halmen over elkaar getekend ----
HOOI = np.array(
    [(170, 152, 98), (152, 141, 88), (188, 168, 112), (130, 127, 78), (146, 130, 82)]
    + [(204, 187, 134), (118, 110, 66), (176, 152, 92), (160, 150, 104), (138, 136, 84)]
)
FIJN = 2  # zoveel keer groter tekenen en dan verkleinen


def vel(b, h):
    s = cairo.ImageSurface(cairo.FORMAT_RGB24, b, h)
    c = cairo.Context(s)
    c.set_source_rgb(0.16, 0.14, 0.08)
    c.paint()
    c.set_line_cap(cairo.LINE_CAP_ROUND)
    return s, c


def klein(s, b, h):
    A = np.ndarray((s.get_height(), s.get_width(), 4), np.uint8, buffer=s.get_data())[..., :3].astype(np.float32)
    return cv2.resize(A.copy(), (b, h), interpolation=cv2.INTER_AREA)


def halm(c, P, dik, kleur):
    """een halm met een donkere rand eronder"""
    for d, k in ((dik + 2.6, None), (dik, kleur)):
        c.move_to(*P[0])
        if len(P) == 4:
            c.curve_to(*P[1], *P[2], *P[3])
        else:
            for p in P[1:]:
                c.line_to(*p)
        c.set_source_rgba(*((0.06, 0.05, 0.02, 0.34) if k is None else (*k, 1)))
        c.set_line_width(d)
        c.stroke()


def tint(los, diep):
    """onderop donker, bovenop licht"""
    k = HOOI[los.integers(len(HOOI))] / 255 * (0.42 + 0.62 * diep) * los.uniform(0.86, 1.16)
    return np.clip(k, 0, 1)


def zijkant(los, b=1024, h=512, n=11000):
    """de rol zelf: de helft van de omtrek, sluit links en rechts op zichzelf aan"""
    W, H = b * FIJN, h * FIJN
    s, c = vel(W, H)
    pm, pn = W / (np.pi * STRAAL), H / BREED
    for i in range(n):
        x, y = los.uniform(0, W), los.uniform(-10, H + 10)
        a = los.normal(0, 0.30) if los.random() < 0.8 else los.uniform(-1.4, 1.4)
        l = los.gamma(4, 0.045) * pm
        dx, dy = np.cos(a) * l, np.sin(a) * l * pn / pm
        k = los.normal(0, 0.10, 2) * l
        P = [(x, y), (x + dx * 0.33, y + dy * 0.33 + k[0]), (x + dx * 0.66, y + dy * 0.66 + k[1]), (x + dx, y + dy)]
        kl, dik = tint(los, i / n), los.uniform(1.7, 3.9)
        for o in (-W, 0, W):
            if -l * 1.2 - 20 < x + o < W + l:
                halm(c, [(p[0] + o, p[1]) for p in P], dik, kl)
    A = klein(s, b, h)
    # touwen: de baal zit er strak ingesnoerd, tussen de touwen bolt hij op
    yy, xx = np.mgrid[0:h, 0:b].astype(np.float32)
    for k, y in enumerate(TOUW):
        q = (y / BREED + 0.5) * h + 2.2 * np.sin(xx / b * 2 * np.pi * (1 + k % 3) + k * 1.9)
        d = np.abs(yy - q)
        A *= 1 - 0.52 * np.exp(-((d / 6.5) ** 2))[..., None]
        t = np.clip(1.6 - d, 0, 1)[..., None]
        draad = np.array([128, 176, 196], np.float32) * (0.80 + 0.20 * np.sin(xx * 1.9 + k))[..., None]
        A = A * (1 - t) + draad * t
    return A


def kopkant(los, b=512, n=9500):
    """de platte kant: laag om laag opgerold, met een kier tussen de lagen"""
    W = b * FIJN
    s, c = vel(W, W)
    pm, mid, steek = W / KOPMAAT, W / 2, 0.062
    for i in range(n):
        t = los.uniform(0, 2 * np.pi)
        if los.random() < 0.80:
            r = np.sqrt(los.uniform(0.0006, 1)) * (STRAAL + 0.015)
            l = min(los.gamma(4, 0.032), r * 2.2)
            f = (r / steek - t / (2 * np.pi) + 0.18 * np.sin(3 * t + r * 9)) % 1
            don = 0.34 + 0.70 * min(1, min(f, 1 - f) / 0.20)
            scheef = los.normal(0, 0.10) * l
            P = []
            for q in np.linspace(0, 1, 6):
                rr, aa = r + scheef * q + 0.004 * np.sin(q * 5 + i), t + l / max(r, 0.02) * q
                P.append((mid + np.cos(aa) * rr * pm, mid + np.sin(aa) * rr * pm))
        else:
            r, a, l, don = (
                np.sqrt(los.uniform(0, 1)) * STRAAL,
                los.uniform(0, 2 * np.pi),
                los.uniform(0.012, 0.07),
                0.95,
            )
            x, y = np.cos(t) * r, np.sin(t) * r
            P = [(mid + x * pm, mid + y * pm), (mid + (x + np.cos(a) * l) * pm, mid + (y + np.sin(a) * l) * pm)]
        halm(c, P, los.uniform(1.7, 3.5), np.clip(tint(los, i / n) * don, 0, 1))
    return klein(s, b, b)


KOPMAAT = 1.30  # zoveel meter beslaat het plaatje van de platte kant
TOUW = [round(float(y), 3) for y in np.linspace(-0.52, 0.52, 9)]


def textuur():
    los = np.random.default_rng(11)
    A = np.hstack([zijkant(los), kopkant(los)])
    cv2.imwrite(SITE + "/balen.webp", np.clip(A * 1.12, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 74])
    print("balen.webp", A.shape, os.path.getsize(SITE + "/balen.webp") // 1000, "kB")


# ---- waar de balen liggen ----
# een weiland: eerste baal (x, noord), richting van de sloten in graden (0 = noord, 90 = oost), aantal banen, balen per baan,
# meters tussen twee balen en tussen twee banen, groep. "land" hoort bij de groene schuur, de rest ligt er los van
VELD = [
    ((-23, -76), 198.2, 3, 6, 15, 9, "land"),
    ((-92, 66), 16.1, 2, 3, 15, 11, "land"),
    ((-137, 326), 198.0, 2, 4, 17, 12, "ver"),
    ((-300, 330), 198.0, 2, 4, 17, 11, "ver"),
    ((-803, 150), 199.0, 2, 4, 16, 11, "ver"),
    ((78, -215), 198.5, 2, 4, 17, 11, "ver"),
    ((436, -205), 198.5, 2, 4, 17, 12, "ver"),
]
# een stapel tegen een schuur: midden van de onderste rij, richting van de muur, balen in die rij, stro of hooi
STAPEL = [
    ((-60.8, 63.3), 16.1, 3, 0),
    ((-62.9, 56.3), 16.1, 3, 1),
    ((-771.0, 176.8), 19.1, 3, 1),
    ((-351.0, 137.3), 17.5, 3, 0),
    ((150.0, -84.3), 18.3, 3, 1),
    ((146.8, -94.2), 18.3, 3, 1),
]
SCHUUR = (-70.5, 60.0, 16.0)  # hier horen de balen uit het land: naast de groene schuur, en zo ver eromheen telt


def kaarten():
    """meters vrije ruimte en de soort grond op een plek, uit de kaarten die de site ook gebruikt"""
    lees = lambda n: gzip.decompress(open(f"{SITE}/{n}", "rb").read())
    D = json.load(open(SITE + "/dorp.json"))
    hx, hy, b, h, r = D["h"]
    vast = np.unpackbits(np.frombuffer(lees("bots.bin"), np.uint8).reshape(h, -1), axis=1, bitorder="little")[:, :b]
    ruim = cv2.distanceTransform((1 - vast).astype(np.uint8), cv2.DIST_L2, 5) * r
    x0, y0, x1, y1 = D["rand"]
    grond = np.frombuffer(lees("grond.bin"), np.uint8).reshape(int((y1 - y0) * 2), -1)
    return (
        lambda x, y: ruim[int((y - hy) / r), int((x - hx) / r)],
        lambda x, y: grond[int((y - y0) * 2), int((x - x0) * 2)],
    )


def plekken():
    """[x, y, richting waarin hij rolt in graden, laag in een stapel, stro, groep]"""
    ruim, grond = kaarten()
    los = np.random.default_rng(5)
    uit, weg = [], 0
    for (x, y), g, banen, n, stap, baan, groep in VELD:
        u = np.array([np.sin(np.radians(g)), np.cos(np.radians(g))])
        w = np.array([u[1], -u[0]])
        if groep == "land" and g < 90:
            w = -w
        for i in range(banen):
            for j in range(n):
                # de pers laat ze niet precies op een lijn vallen
                p = np.array([x, y]) + w * i * baan + u * (j * stap + (i % 2) * stap * 0.25) + los.normal(0, 0.7, 2)
                if ruim(*p) < 2.5 or grond(*p) != 4:
                    weg += 1
                    print(
                        "geen plek voor een baal op",
                        p.round(1),
                        "ruimte",
                        round(float(ruim(*p)), 1),
                        "grond",
                        grond(*p),
                    )
                    continue
                uit.append([*p.round(2).tolist(), round(g + los.normal(0, 9), 1), 0, 0, groep])
    for (x, y), g, n, stro in STAPEL:
        u = np.array([np.sin(np.radians(g)), np.cos(np.radians(g))])
        for laag in range(n):
            for j in range(n - laag):
                p = np.array([x, y]) + u * (j - (n - laag - 1) / 2) * (2 * STRAAL + 0.02)
                if ruim(*p) < 0.55:
                    print("LET OP: stapel te dicht op een muur", p.round(1), round(float(ruim(*p)), 2))
                uit.append([*p.round(2).tolist(), round(g + los.normal(0, 0.8), 1), laag, stro, "erf"])
    print(len(uit), "balen,", weg, "zonder plek")
    return uit


if __name__ == "__main__":
    M = Model()
    wagen(M)
    bed(M)
    hek(M)
    kraan(M)
    M.schrijf(
        "balen",
        dict(
            wiel=[AS, YW, RW],
            dissel=DISSEL,
            bed=[*BED, BODEM],
            hek=list(HEK),
            vakken=VAKKEN,
            kraan=dict(
                x=KRAAN,
                schouder=list(SCHOUDER),
                giek=GIEK,
                arm=ARM,
                schuif=SCHUIF,
                cilinder=CIL,
                laag=[list(p) for p in LAAG],
                hoog=[list(p) for p in HOOG],
                klauw=list(KLAUW),
                hart=round(HART, 3),
                poot=1.12,
            ),
            baal=dict(straal=STRAAL, breed=BREED, touw=TOUW, kop=KOPMAAT),
            schuur=list(SCHUUR),
            plekken=plekken(),
        ),
    )
    textuur()
