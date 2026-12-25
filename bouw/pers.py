"""De balenpers achter je eigen trekker: raapt de rij op en maakt er ronde balen van. Eigen ontwerp, zonder merk en kenteken.

python bouw/pers.py             maakt public/data/pers.bin en pers.json

x = vooruit, y = links, z = omhoog, meters. Het midden tussen de wielen staat op x = 0. De klep heeft zijn scharnier op nul,
de opraper het punt waar hij omhoog draait, en de haspel zijn as. De wielen zijn die van de kipper.
"""

import numpy as np
from balen import balk
from trekker import blok, pijp
from voertuig import *

LANG = 3.9  # van de wielen tot de trekhaak
HAAK = 0.575
WIEL = (1.06, 0.50)
KAMER = (-0.02, 1.42)  # midden van de baal die erin groeit
KLEP = (-0.05, 2.26)  # scharnier van de klep: vooruit en hoogte
DRAAI = (0.92, 0.80)  # hier draait de opraper omhoog
HASPEL = (1.34, 0.37)  # as van de haspel
BREED = 1.9  # zo breed raapt hij op
B = 0.68  # halve breedte van de kamer
# fmt: off
VOOR = [(-0.05, 2.26), (0.36, 2.21), (0.70, 1.99), (0.89, 1.64), (0.90, 1.22), (0.74, 0.88), (0.42, 0.68), (-0.05, 0.64)]
ACHTER = [(-0.05, 2.26), (-0.47, 2.18), (-0.79, 1.94), (-0.95, 1.60), (-0.96, 1.20), (-0.80, 0.86), (-0.47, 0.67), (-0.05, 0.62)]
# fmt: on


def romp(M, D, P, o=(0, 0)):
    """twee zijplaten met een gebogen wand ertussen, en rollen langs de binnenkant"""
    P = np.array(P) - o
    for s in (1, -1):
        V, T, N = plat(P, 0.022, "y", s * B)
        M.bij(D, V, T, N, "lak", ao=0.92)
    for a, b in zip(P[:-1], P[1:]):
        balk(M, D, (a[0], 0, a[1]), (b[0], 0, b[1]), 2 * B, 0.035, "lak")
    c = np.array(KAMER) - o
    for q in P[1:-1]:
        r = c + (q - c) * 0.90
        pijp(M, D, [(r[0], -B, r[1]), (r[0], B, r[1])], 0.055, "metaal", 8)
    # ribben op de platen
    for a, b in ((P[1], P[-2]), (P[2], P[-3])):
        for s in (1, -1):
            balk(M, D, (a[0] * 0.97, s * (B + 0.045), a[1]), (b[0] * 0.97, s * (B + 0.045), b[1]), 0.05, 0.07, "lak2")


def frame(M):
    D = "frame"
    romp(M, D, VOOR)
    # kappen aan de zijkant, boven de wielen
    K = [(0.02, 1.12), (0.86, 1.12), (0.90, 1.60), (0.74, 1.96), (0.42, 2.14), (0.02, 2.16)]
    for s in (1, -1):
        V, T, N = plat(rond(K, 0.06), 0.125, "y", s * 0.875)
        M.bij(D, V, T, N, "lak", ao=0.96)
        V, T, N = plat(rond([(0.10, 1.24), (0.76, 1.24), (0.78, 1.36), (0.10, 1.36)], 0.03), 0.004, "y", s * 1.003)
        M.bij(D, V, T, N, "lak2", ao=0.9)
        # langsbalk en spatbord
        balk(M, D, (-0.62, s * 0.80, 0.60), (0.95, s * 0.80, 0.60), 0.09, 0.14, "lak2")
        h = np.linspace(0.12 * np.pi, 0.88 * np.pi, 8)
        Q = [(0.57 * np.cos(q), s * WIEL[0], WIEL[1] + 0.57 * np.sin(q)) for q in h]
        for a, b in zip(Q[:-1], Q[1:]):
            balk(M, D, a, b, 0.30, 0.02, "kunststof")
    # as
    balk(M, D, (0, -WIEL[0] + 0.14, WIEL[1]), (0, WIEL[0] - 0.14, WIEL[1]), 0.11, 0.11, "lak2")
    for s in (1, -1):
        pijp(M, D, [(0, (WIEL[0] - 0.2) * s, WIEL[1]), (0, WIEL[0] * s, WIEL[1])], 0.045, "metaal", 8)
        # dissel: twee balken die bij de haak samenkomen
        balk(M, D, (0.85, 0.52 * s, 0.86), (LANG - 0.70, 0.07 * s, 0.66), 0.09, 0.15, "lak2")
    balk(M, D, (LANG - 0.80, 0, 0.665), (LANG - 0.12, 0, HAAK + 0.02), 0.13, 0.14, "lak2")
    a = np.linspace(0, 2 * np.pi, 13)
    pijp(M, D, [(LANG + 0.055 * np.cos(q), 0.055 * np.sin(q), HAAK) for q in a], 0.026, "metaal", 6)
    # tandwielkast en aftakas in een gele koker
    blok(M, D, (1.02, -0.20, 0.92), (1.40, 0.20, 1.24), "kunststof")
    balk(M, D, (1.10, -0.55, 0.88), (1.10, 0.55, 0.88), 0.10, 0.08, "lak2")
    P, Q = np.array((1.38, 0, 1.06)), np.array((LANG - 0.10, 0, HAAK + 0.30))
    pijp(M, D, [P + (Q - P) * 0.08, P + (Q - P) * 0.92], 0.050, "knipper", 10)
    for t0, t1 in ((0.0, 0.10), (0.90, 1.0)):
        pijp(M, D, [P + (Q - P) * t0, P + (Q - P) * t1], 0.066, "kunststof", 10)
    # bak met het net, voor op de kamer
    V, T, N = plat(rond([(0.86, 1.50), (1.24, 1.56), (1.24, 1.92), (1.02, 2.06), (0.76, 2.02)], 0.05), 0.64, "y")
    M.bij(D, V, T, N, "lak2", ao=0.92)
    pijp(M, D, [(1.02, -0.58, 2.12), (1.02, 0.58, 2.12)], 0.085, "wit", 12)
    for y in (0.62, -0.62):
        balk(M, D, (1.02, y, 1.98), (1.02, y, 2.20), 0.02, 0.10, "metaal")
    # invoer, van de opraper naar de kamer
    blok(M, D, (0.66, -0.64, 0.46), (0.98, 0.64, 0.78), "kunststof")
    # slangen naar de trekker
    for y in (0.07, 0.11):
        W = [(LANG - 0.06, y, HAAK + 0.40), (LANG - 0.6, y + 0.03, 0.92), (2.2, y + 0.06, 0.98), (1.2, y + 0.2, 1.0)]
        pijp(M, D, kromme(W, 7), 0.013, "rubber", 5)
    blok(M, D, (LANG - 0.92, 0.09, 0.58), (LANG - 0.80, 0.19, 0.84), "lak2")
    # hefcilinders van de klep
    for s in (1, -1):
        pijp(M, D, [(0.30, s * 0.735, 1.10), (0.04, s * 0.735, 1.86)], 0.032, "kunststof", 8)


def klep(M):
    """de achterkant: gaat omhoog om de baal eruit te laten"""
    D = "klep"
    o = np.array(KLEP)
    romp(M, D, ACHTER, o)
    pijp(M, D, [(0, -B - 0.09, 0), (0, B + 0.09, 0)], 0.045, "metaal", 10)
    # achterop: balk met lampen en rood-witte borden
    x, z = -0.985 - o[0], 1.32 - o[1]
    balk(M, D, (x, -0.92, z), (x, 0.92, z), 0.05, 0.09, "lak2")
    for y in (0.50, 0.66):
        blok(
            M,
            D,
            (x - 0.06, y, z - 0.06),
            (x - 0.025, y + 0.14, z + 0.06),
            "achterlicht" if y > 0.6 else "knipper",
            True,
        )
    for i in range(4):
        q = z - 0.14 + i * 0.07
        V, T, N = plat([(0.82, q), (1.02, q + 0.04), (1.02, q + 0.11), (0.82, q + 0.07)], 0.006, "x", x - 0.035)
        M.spiegel(D, V, T, N, "wit" if i % 2 else "remklauw", ao=0.9)


def opraper(M):
    """de armen, schilden en loopwielen; nul op het scharnier"""
    D = "opraper"
    hx, hz = HASPEL[0] - DRAAI[0], HASPEL[1] - DRAAI[1]
    h = BREED / 2 + 0.03
    for s in (1, -1):
        V, T, N = plat(
            rond(
                [(-0.10, 0.06), (0.16, 0.08), (hx + 0.24, hz + 0.18), (hx + 0.26, hz - 0.14), (hx - 0.22, hz - 0.16)],
                0.05,
            ),
            0.012,
            "y",
            s * h,
        )
        M.bij(D, V, T, N, "lak", ao=0.88)
        # loopwieltje
        balk(M, D, (hx - 0.05, s * (h + 0.04), hz), (hx - 0.28, s * (h + 0.10), hz - 0.17), 0.035, 0.05, "metaal")
        pijp(M, D, [(hx - 0.28, s * (h + 0.05), hz - 0.19), (hx - 0.28, s * (h + 0.16), hz - 0.19)], 0.18, "rubber", 14)
        pijp(M, D, [(hx - 0.28, s * (h + 0.045), hz - 0.19), (hx - 0.28, s * (h + 0.165), hz - 0.19)], 0.09, "lak2", 10)
    pijp(M, D, [(0, -h, 0), (0, h, 0)], 0.04, "metaal", 8)
    # banden waar de tanden tussendoor komen
    a = np.linspace(-0.35 * np.pi, 0.95 * np.pi, 7)
    for i in range(12):
        y = -BREED / 2 + (i + 0.5) * BREED / 12
        P = [(hx + 0.20 * np.cos(q), y, hz + 0.20 * np.sin(q)) for q in a]
        for p, q in zip(P[:-1], P[1:]):
            balk(M, D, p, q, 0.10, 0.008, "metaal")
    # rol met vingers die het hooi laag houdt
    pijp(M, D, [(hx + 0.26, -h + 0.06, hz + 0.36), (hx + 0.26, h - 0.06, hz + 0.36)], 0.045, "metaal", 8)
    for s in (1, -1):
        balk(M, D, (0.02, s * (h - 0.05), 0.10), (hx + 0.26, s * (h - 0.05), hz + 0.36), 0.03, 0.04, "lak2")
    for i in range(9):
        y = (i - 4) * 0.20
        pijp(
            M, D, [(hx + 0.24, y, hz + 0.34), (hx - 0.02, y, hz + 0.29), (hx - 0.26, y, hz + 0.36)], 0.008, "metaal", 4
        )


def haspel(M):
    """vier rijen verende tanden om hun as"""
    D = "haspel"
    pijp(M, D, [(0, -BREED / 2, 0), (0, BREED / 2, 0)], 0.07, "kunststof", 10)
    for k in range(4):
        a = k * np.pi / 2
        u, v = np.array((np.cos(a), 0, np.sin(a))), np.array((-np.sin(a), 0, np.cos(a)))
        pijp(M, D, [u * 0.13 + (0, -BREED / 2, 0), u * 0.13 + (0, BREED / 2, 0)], 0.018, "metaal", 5)
        for i in range(13):
            y = np.array((0, (i - 6) * BREED / 12, 0))
            pijp(M, D, [u * 0.13 + y, u * 0.22 + v * 0.02 + y, u * 0.29 + v * 0.07 + y], 0.006, "knipper", 3)


def poot(M):
    pijp(M, "poot", [(0, 0, 0.0), (0, 0, 0.72)], 0.028, "metaal", 8)
    blok(M, "poot", (-0.09, -0.09, 0.0), (0.09, 0.09, 0.02), "metaal")


if __name__ == "__main__":
    M = Model()
    frame(M)
    klep(M)
    opraper(M)
    haspel(M)
    poot(M)
    M.schrijf(
        "pers",
        dict(
            breed=BREED,
            lang=LANG,
            haak=HAAK,
            wiel=list(WIEL),
            kamer=list(KAMER),
            klep=list(KLEP),
            draai=list(DRAAI),
            haspel=list(HASPEL),
            poot=[LANG - 0.86, 0.14],
        ),
    )
