"""De schijvenmaaier achter je eigen trekker. Eigen ontwerp, zonder merk en kenteken.

python bouw/maaier.py           maakt public/data/maaier.bin en maaier.json

x = vooruit, y = links, z = omhoog, meters. Het midden tussen de wielen staat op x = 0. De dissel heeft zijn draaipunt op nul en
wijst recht vooruit, de arm van een wiel wijst vanaf zijn draaipunt recht naar achteren. De wielen zijn die van de kipper.
"""

import numpy as np
from balen import balk, omwenteling_op
from trekker import blok, licht, pijp
from voertuig import *

BREED = 3.0  # zoveel maait hij
MES = 1.12  # de schijven staan zoveel voor de wielen
KOP = (1.62, 1.10)  # draaipunt van de dissel
DISSEL = 3.75  # van dat draaipunt tot de trekhaak
HAAK = 0.575  # hoogte van de trekhaak
ARM = (0.72, 0.60, 0.72)  # draaipunt van de wielarm, en zijn lengte
WIEL = (1.24, 0.50)  # opzij en straal
LIFT = 0.36  # zoveel gaat hij omhoog
SCHIJF = 0.205
SCHIJVEN = [round(float(y), 3) for y in np.linspace(-1.29, 1.29, 7)]


def plaat(M, deel, P, half, y, mat, spiegel=False, ao=None):
    V, T, N = plat(P, half, "y", y)
    (M.spiegel if spiegel else M.bij)(deel, V, T, N, mat, ao=licht(V, N, 0.1, 1.0) if ao is None else ao)


def bak(M):
    D = "bak"
    H = BREED / 2
    # kap over de messen: van voren rond, achter de messen loopt hij smaller door tussen de wielen
    kap = rond([(1.60, 0.50), (1.66, 0.74), (1.42, 0.93), (0.72, 0.95), (0.60, 0.80), (0.60, 0.50)], 0.09, 5)
    plaat(M, D, kap, H, 0, "lak")
    achter = rond([(0.64, 0.42), (0.64, 0.90), (0.10, 0.88), (-0.42, 0.62), (-0.46, 0.42)], 0.08, 5)
    plaat(M, D, achter, 0.92, 0, "lak")
    # naden in de kap en twee klemmen, zodat het geen gladde kist is
    for y in (-0.75, 0.0, 0.75):
        blok(M, D, (0.74, y - 0.012, 0.945), (1.40, y + 0.012, 0.962), "kunststof")
    for y in (0.36, 1.12):
        blok(M, D, (1.60, y - 0.05, 0.60), (1.672, y + 0.05, 0.66), "metaal", True)
    # donker zeil rondom, in banen
    n = 10
    for i in range(n):
        a, b = -H + i * BREED / n + 0.008, -H + (i + 1) * BREED / n - 0.008
        dx = 0.012 * (i % 2)
        blok(M, D, (1.585 + dx, a, 0.17), (1.60 + dx, b, 0.54), "rubber")
    blok(M, D, (0.66, H - 0.015, 0.17), (1.56, H, 0.54), "rubber", True)
    # maaibalk met een glijzool onder elke schijf
    blok(M, D, (MES - 0.13, -H + 0.04, 0.055), (MES + 0.10, H - 0.04, 0.105), "metaal")
    for y in SCHIJVEN:
        blok(M, D, (MES - 0.20, y - 0.09, 0.028), (MES + 0.16, y + 0.09, 0.058), "kunststof")
    blok(M, D, (0.66, H - 0.05, 0.10), (MES, H - 0.02, 0.56), "lak", True)
    # twee schuine platen leggen het gras achter de wielen op een baan
    for s in (1, -1):
        balk(M, D, (-0.38, 0.86 * s, 0.50), (-0.98, 0.62 * s, 0.46), 0.022, 0.44, "lak")
    blok(M, D, (-0.44, -0.80, 0.60), (-0.40, 0.80, 0.70), "kunststof")
    # draagbalk bovenop, met de kop waar de dissel in draait
    balk(M, D, (1.12, -1.18, 1.03), (1.12, 1.18, 1.03), 0.15, 0.15, "lak2")
    for y in (-1.10, 1.10):
        blok(M, D, (1.05, y - 0.06, 0.90), (1.19, y + 0.06, 1.00), "lak2")
    balk(M, D, (1.12, 0.36, 1.03), (KOP[0], 0.07, KOP[1] - 0.02), 0.09, 0.11, "lak2", True)
    omwenteling_op(M, D, (KOP[0], 0, KOP[1] - 0.17), [(0.10, 0), (0.10, 0.32), (0.06, 0.35), (0, 0.35)], "lak2", 14)
    # tandwielkast op het midden van de kap
    blok(M, D, (1.22, -0.14, 0.93), (1.52, 0.14, 1.06), "kunststof")
    # steunen naar de wielarmen
    for s in (1, -1):
        balk(M, D, (1.10, 1.00 * s, 0.98), (ARM[0], 1.00 * s, ARM[1] + 0.02), 0.08, 0.12, "lak2")
    # hefcilinders
    pijp(M, D, [(1.00, 0.86, 0.99), (0.52, 0.98, 0.90)], 0.035, "kunststof", 8, True)
    # lampen, reflectoren en rood-witte borden achterop
    blok(M, D, (-0.30, -1.02, 0.80), (-0.25, 1.02, 0.86), "lak2")
    for y in (0.58, 0.76):
        blok(M, D, (-0.325, y, 0.755), (-0.30, y + 0.16, 0.905), "achterlicht" if y > 0.7 else "knipper", True)
    for i in range(4):
        V, T, N = plat(
            [(H - 0.16, 0.62 + i * 0.07), (H, 0.66 + i * 0.07), (H, 0.73 + i * 0.07), (H - 0.16, 0.69 + i * 0.07)],
            0.006,
            "x",
            0.585,
        )
        M.spiegel(D, V, T, N, "wit" if i % 2 else "remklauw", ao=0.9)
        blok(M, D, (0.90 + i * 0.12, H, 0.66), (0.97 + i * 0.12, H + 0.008, 0.72), "knipper" if i == 1 else "lak", True)


def schijf(M):
    """een schijf met twee mesjes, om zijn eigen as"""
    D = "schijf"
    omwenteling_op(M, D, (0, 0, 0.105), [(SCHIJF, 0), (SCHIJF * 0.92, 0.022), (0.09, 0.05), (0, 0.055)], "metaal", 14)
    for s in (1, -1):
        blok(M, D, (min(0.17 * s, 0.25 * s), -0.022, 0.100), (max(0.17 * s, 0.25 * s), 0.022, 0.106), "schijf")


def arm(M):
    D = "arm"
    x, _, l = ARM
    balk(M, D, (0, 0, 0), (-l * 0.55, 0, 0.03), 0.075, 0.12, "lak2")
    balk(M, D, (-l * 0.5, 0, 0.03), (-l, 0, 0), 0.075, 0.12, "lak2", dik2=0.06, hoog2=0.10)
    pijp(M, D, [(0, -0.07, 0), (0, 0.07, 0)], 0.07, "metaal", 10)
    pijp(M, D, [(-l, 1.0 - WIEL[0], 0), (-l, WIEL[0] - 1.0, 0)], 0.045, "metaal", 8)


def dissel(M):
    D = "dissel"
    laag = HAAK - KOP[1]
    l = DISSEL
    # zwanenhals: hoog weg over de kap, naar voren omlaag
    P = [(0.02, 0, 0.0), (0.75, 0, -0.02), (l - 1.05, 0, laag * 0.62), (l - 0.12, 0, laag + 0.02)]
    for a, b, d in zip(P[:-1], P[1:], (0.17, 0.16, 0.13)):
        balk(M, D, a, b, d * 0.8, d, "lak2", dik2=d * 0.75, hoog2=d * 0.92)
    a = np.linspace(0, 2 * np.pi, 13)
    pijp(M, D, [(l + 0.055 * np.cos(q), 0.055 * np.sin(q), laag) for q in a], 0.026, "metaal", 6)
    # aftakas in een gele koker, onder de dissel door
    A, B = (0.05, 0.0, -0.18), (l - 0.10, 0, laag + 0.20)
    A, B = np.array(A), np.array(B)
    pijp(M, D, [A + (B - A) * 0.12, A + (B - A) * 0.90], 0.050, "knipper", 10)
    for t0, t1 in ((0.02, 0.13), (0.89, 1.0)):
        pijp(M, D, [A + (B - A) * t0, A + (B - A) * t1], 0.066, "kunststof", 10)
    # slangen, bij elkaar gehouden door een beugel
    for y in (0.05, 0.09):
        P = [(l - 0.06, y, laag + 0.34), (l - 0.5, y + 0.02, laag * 0.80), (1.6, y + 0.01, laag * 0.24), (0.3, y, 0.13)]
        pijp(M, D, kromme(P, 7), 0.013, "rubber", 5)
    blok(M, D, (1.45, -0.075, -0.13), (1.50, 0.115, 0.02), "metaal")
    # houder van de steunpoot
    blok(M, D, (l - 0.92, 0.07, laag * 0.86 - 0.05), (l - 0.80, 0.16, laag * 0.62 + 0.10), "lak2")


def poot(M):
    """steunpoot onder de dissel, voor als hij los staat; voet op nul"""
    pijp(M, "poot", [(0, 0, 0.0), (0, 0, 0.72)], 0.028, "metaal", 8)
    blok(M, "poot", (-0.09, -0.09, 0.0), (0.09, 0.09, 0.02), "metaal")


if __name__ == "__main__":
    M = Model()
    for f in (bak, schijf, arm, dissel, poot):
        f(M)
    M.schrijf(
        "maaier",
        dict(
            breed=BREED,
            mes=MES,
            kop=list(KOP),
            dissel=DISSEL,
            haak=HAAK,
            arm=list(ARM),
            wiel=list(WIEL),
            lift=LIFT,
            schijven=SCHIJVEN,
            poot=[DISSEL - 0.86, 0.115],
        ),
    )
