"""Klein werk in de straat: goten langs de stoeprand, straatkolken en putdeksels.

Alles is `fijn`: motor.js tekent het alleen dichtbij, dus van ver kost het niets. Geen open data, wel op vaste afstanden zoals
in een gewone woonstraat: een kolk om de twintig meter, een putdeksel om de vijfenveertig.
"""

import math

import numpy as np

GOOT = 0.24  # breedte van de goot
KOLK = 21.0
PUT = 45.0
IJZER = (0.085, 0.085, 0.09)


class Straatwerk:
    def __init__(s, bak, li):
        s.B, s.LI = bak, li
        s.rest = KOLK / 2
        s.n = dict(goot=0, kolk=0, put=0)

    def vlak(s, P, z, laag, tint, uv, ao=1.0):
        P = np.asarray(P, float)
        V = np.c_[P, np.full(len(P), z)]
        I = [[0, i, i + 1] for i in range(1, len(P) - 1)]
        x, y = P[:, 0], P[:, 1]
        if (x * np.roll(y, -1) - y * np.roll(x, -1)).sum() < 0:  # altijd met de voorkant omhoog
            I = [i[::-1] for i in I]
        s.B.poly(V, I, (0, 0, 1), uv, s.LI[laag], tint, ao=[ao] * len(P), fijn=True)

    def rechthoek(s, o, u, n, l, b, z, laag, tint, ao=1.0):
        s.vlak([o, o + u * l, o + u * l + n * b, o + n * b], z, laag, tint, [(0, 0), (l, 0), (l, b), (0, b)], ao)

    def goot(s, a, u, n, l):
        """een strook tegels tegen de stoeprand; n wijst de weg op"""
        s.rechthoek(a, u, n, l, GOOT, 0.013, "tegels", (0.70, 0.69, 0.66), 0.9)
        s.n["goot"] += 1
        s.rest -= l
        if s.rest < 0 and l > 1.2:
            s.rest = KOLK
            s.kolk(a + u * (l / 2 - 0.2), u, n)

    def kolk(s, o, u, n):
        s.rechthoek(o, u, n, 0.42, GOOT, 0.018, "beton", (0.16, 0.16, 0.17), 0.8)
        for i in range(6):  # spijlen van het rooster
            s.rechthoek(
                o + u * (0.045 + i * 0.058) + n * 0.03, u, n, 0.03, GOOT - 0.06, 0.022, "beton", (0.62, 0.61, 0.6)
            )
        s.n["kolk"] += 1

    def put(s, c, u):
        n = np.array([-u[1], u[0]])
        s.rechthoek(c - u * 0.39 - n * 0.39, u, n, 0.78, 0.78, 0.012, "beton", (0.72, 0.71, 0.69))
        for r, z, t in ((0.32, 0.016, IJZER), (0.285, 0.020, (0.42, 0.41, 0.40))):
            h = np.arange(14) * math.tau / 14
            s.vlak(c + r * np.c_[np.cos(h), np.sin(h)], z, "beton", t, 0.4 * np.c_[np.cos(h), np.sin(h)])
        s.n["put"] += 1

    def putten(s, lijnen, weg):
        """weg(x, y) zegt of daar rijbaan ligt; het deksel moet er helemaal op passen"""
        for l in lijnen:
            for a in np.arange(14.0, l.length - 6, PUT):
                p = np.array(l.interpolate(a).coords[0])
                u = np.array(l.interpolate(min(a + 1, l.length)).coords[0]) - p
                u /= np.hypot(*u) + 1e-9
                c = p + np.array([-u[1], u[0]]) * 0.55
                if all(weg(*(c + q)) for q in np.array([(0, 0), (0.6, 0), (-0.6, 0), (0, 0.6), (0, -0.6)])):
                    s.put(c, u)
