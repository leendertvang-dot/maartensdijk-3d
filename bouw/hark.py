"""De dubbele cirkelhark achter je eigen trekker: veegt gemaaid gras op een rij. Eigen ontwerp, zonder merk en kenteken.

python bouw/hark.py             maakt public/data/hark.bin en hark.json

x = vooruit, y = links, z = omhoog, meters. Het midden tussen de wielen staat op x = 0. Een arm heeft zijn scharnier op nul en
wijst recht opzij, een rotor draait om zijn eigen as en heeft zijn nul op de grond. De wielen zijn die van de kipper.
"""

import numpy as np
from balen import balk, omwenteling_op
from trekker import blok, pijp
from voertuig import *

BREED = 5.4  # zoveel harkt hij
LANG = 5.1  # van de wielen tot de trekhaak
HAAK = 0.575
ROTOR = (1.9, 1.55, 1.18)  # midden van een rotor, en zijn straal
ARM = (0.34, 0.86)  # scharnier van een arm: opzij en hoogte
WIEL = (0.98, 0.50)
RIJ = 0.35  # hier komt het gras te liggen
TAND = 9  # armen per rotor


def frame(M):
    D = "frame"
    L = LANG
    # ruggengraat van de trekhaak tot achter de wielen, met een knik omlaag naar de haak
    P = [(-0.30, 0, 0.86), (ROTOR[0] + 0.45, 0, 0.90), (L - 1.05, 0, 0.80), (L - 0.12, 0, HAAK + 0.02)]
    for a, b, d in zip(P[:-1], P[1:], (0.17, 0.17, 0.13)):
        balk(M, D, a, b, d * 0.85, d, "lak")
    a = np.linspace(0, 2 * np.pi, 13)
    pijp(M, D, [(L + 0.055 * np.cos(q), 0.055 * np.sin(q), HAAK) for q in a], 0.026, "metaal", 6)
    # as met de twee wielen
    balk(M, D, (0, -WIEL[0] + 0.16, WIEL[1]), (0, WIEL[0] - 0.16, WIEL[1]), 0.10, 0.10, "lak2")
    for s in (1, -1):
        balk(M, D, (0, 0.30 * s, WIEL[1]), (-0.12, 0.06 * s, 0.84), 0.07, 0.12, "lak2")
        pijp(M, D, [(0, (WIEL[0] - 0.2) * s, WIEL[1]), (0, WIEL[0] * s, WIEL[1])], 0.045, "metaal", 8)
        # scharnierblok en hefcilinder van de arm
        blok(
            M,
            D,
            (ROTOR[0] - 0.24, min(0.05 * s, 0.33 * s), 0.78),
            (ROTOR[0] + 0.24, max(0.05 * s, 0.33 * s), 0.92),
            "lak2",
        )
        pijp(M, D, [(ROTOR[0], 0.10 * s, 1.30), (ROTOR[0], 0.30 * s, 1.12)], 0.045, "kunststof", 8)
    # bok waar de cilinders aan trekken
    for x in (-0.09, 0.09):
        balk(M, D, (ROTOR[0] + x, 0, 0.92), (ROTOR[0] + x, 0, 1.36), 0.035, 0.20, "lak")
    # tandwielkast en aftakas in een gele koker
    blok(M, D, (ROTOR[0] + 0.34, -0.15, 0.94), (ROTOR[0] + 0.66, 0.15, 1.12), "kunststof")
    A, B = np.array((ROTOR[0] + 0.62, 0, 1.03)), np.array((L - 0.10, 0, HAAK + 0.30))
    pijp(M, D, [A + (B - A) * 0.10, A + (B - A) * 0.90], 0.050, "knipper", 10)
    for t0, t1 in ((0.0, 0.12), (0.88, 1.0)):
        pijp(M, D, [A + (B - A) * t0, A + (B - A) * t1], 0.066, "kunststof", 10)
    for y in (0.06, 0.10):
        Q = [(L - 0.06, y, HAAK + 0.40), (L - 0.6, y + 0.03, 0.86), (3.4, y + 0.02, 0.92), (ROTOR[0] + 0.1, y, 1.02)]
        pijp(M, D, kromme(Q, 7), 0.013, "rubber", 5)
    blok(M, D, (L - 0.92, 0.06, 0.62), (L - 0.80, 0.16, 0.86), "lak2")
    # achterop: balk met lampen en rood-witte borden
    balk(M, D, (-0.34, -1.05, 0.90), (-0.34, 1.05, 0.90), 0.05, 0.08, "lak2")
    for y in (0.60, 0.77):
        blok(M, D, (-0.40, y, 0.84), (-0.365, y + 0.15, 0.97), "achterlicht" if y > 0.7 else "knipper", True)
    for i in range(4):
        z = 0.76 + i * 0.07
        V, T, N = plat([(0.95, z), (1.15, z + 0.04), (1.15, z + 0.11), (0.95, z + 0.07)], 0.006, "x", -0.385)
        M.spiegel(D, V, T, N, "wit" if i % 2 else "remklauw", ao=0.9)


def arm(M, s):
    """arm met de kap van de rotor; s = 1 is links"""
    D = "arml" if s > 0 else "armr"
    y = (ROTOR[1] - ARM[0]) * s
    r = ROTOR[2]
    pijp(M, D, [(-0.21, 0, 0), (0.21, 0, 0)], 0.055, "metaal", 10)
    balk(M, D, (0, 0.02 * s, 0), (0, y, 0), 0.13, 0.14, "lak")
    # oog voor de cilinder
    balk(M, D, (0, 0.40 * s, 0.05), (0, 0.40 * s, 0.24), 0.05, 0.10, "lak2")
    pijp(M, D, [(0, 0.40 * s, 0.22), (0, 0.04 * s, 0.28)], 0.026, "metaal", 8)
    # beschermbeugel om de buitenkant
    h = np.linspace(-0.42 * np.pi, 0.42 * np.pi, 11)
    P = [((r + 0.12) * np.sin(q), y + s * (r + 0.12) * np.cos(q), -0.24) for q in h]
    pijp(M, D, P, 0.022, "lak2", 6)
    for i in (2, 8):
        q = P[i]
        pijp(M, D, [(0, y, 0.0), (q[0] * 0.55, y + (q[1] - y) * 0.55, -0.02), q], 0.020, "lak2", 6)
    # tandwielkast van de rotor, en twee loopwieltjes eronder
    omwenteling_op(M, D, (0, y, -0.16), [(0.17, 0), (0.17, 0.16), (0.10, 0.25), (0, 0.25)], "kunststof", 14)
    pijp(M, D, [(0, y, -0.14), (0, y, -ARM[1] + 0.20)], 0.035, "metaal", 8)
    pijp(M, D, [(0, y - 0.30, -ARM[1] + 0.17), (0, y + 0.30, -ARM[1] + 0.17)], 0.025, "metaal", 6)
    for a in (y - 0.30, y + 0.30):
        pijp(M, D, [(0, a - 0.055, -ARM[1] + 0.17), (0, a + 0.055, -ARM[1] + 0.17)], 0.17, "rubber", 12, True)


def rotor(M):
    """een rotor: spaken met tanden, om zijn eigen as; nul op de grond"""
    D = "rotor"
    omwenteling_op(M, D, (0, 0, 0.52), [(0.0, 0), (0.24, 0), (0.24, 0.10), (0.12, 0.14), (0, 0.14)], "lak2", 14)
    r = ROTOR[2]
    for i in range(TAND):
        a = 2 * np.pi * i / TAND
        u, v = np.array((np.cos(a), np.sin(a), 0)), np.array((-np.sin(a), np.cos(a), 0))
        op = np.array((0, 0, 1.0))
        balk(M, D, u * 0.20 + op * 0.57, u * r + op * 0.50, 0.045, 0.045, "metaal")
        for k in (0.0, 0.13, 0.26):
            for w in (-0.022, 0.022):
                b = u * (r - 0.02 - k + w) + op * 0.50
                pijp(M, D, [b, b + v * 0.015 - op * 0.24, b + v * 0.07 - op * 0.475], 0.0065, "knipper", 3)


def poot(M):
    pijp(M, "poot", [(0, 0, 0.0), (0, 0, 0.72)], 0.028, "metaal", 8)
    blok(M, "poot", (-0.09, -0.09, 0.0), (0.09, 0.09, 0.02), "metaal")


if __name__ == "__main__":
    M = Model()
    frame(M)
    arm(M, 1)
    arm(M, -1)
    rotor(M)
    poot(M)
    M.schrijf(
        "hark",
        dict(
            breed=BREED,
            lang=LANG,
            haak=HAAK,
            rotor=list(ROTOR),
            arm=list(ARM),
            wiel=list(WIEL),
            rij=RIJ,
            poot=[LANG - 0.86, 0.11],
        ),
    )
