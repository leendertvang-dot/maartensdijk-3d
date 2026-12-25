"""De koeien in de wei, uit afstandsvelden zoals de fietsers. model.py neemt ze mee in model.bin.

x = vooruit, y = links, z = omhoog, meters; de hoeven staan op z = 0. Een volwassen Holsteiner is bij de schoft 1,45 m hoog.
Zes koeien: 0, 2 en 3 grazen, 1 en 4 staan, 5 ligt. Twee ervan zijn roodbont.

De vlekken worden pas in de shader getekend (src/dingen.js, code 15). Elk hoekpunt draagt daarvoor een vloeiende waarde, met de
rand van de vlek op 128. Zo blijft de rand mooi rond, ook met weinig driehoeken. Per hoekpunt:
  kleur r = vlek, g = hoeveel licht er bij komt, b = roze (uier en neus); uv x = donker (hoef en oog), uv y = roodbont
"""

import numpy as np
from vorm import *

CODE = 15
KOP = 1.12  # maat van de kop
DOEL = (2600, 760)  # driehoeken per afstand; het model voor veraf maakt model.py daaruit
min_ = lambda *G: np.minimum.reduce(np.broadcast_arrays(*G))


def icosaeder(r):
    a = (1 + 5**0.5) / 2
    V = np.array([(s, t * a, 0) for s in (-1, 1) for t in (-1, 1)], float)
    V = np.vstack([V, V[:, [2, 0, 1]], V[:, [1, 2, 0]]])
    V /= np.linalg.norm(V, axis=1, keepdims=True)
    T = [
        (i, j, k)
        for i in range(12)
        for j in range(i)
        for k in range(j)
        if max(V[i] @ -V[j], V[j] @ -V[k], V[i] @ -V[k]) < 0
    ]
    # allemaal met de buitenkant naar buiten
    T = np.array([t if np.linalg.det(V[list(t)]) > 0 else t[::-1] for t in T])
    return V * r, T, V


def poten(R, pose, stap):
    """vier poten, elk als (been, hoef); stap zet ze iets voor of achter elkaar"""
    been, hoef = [], []
    for s in (1, -1):
        if pose == "ligt":
            # voorpoten onder de borst gevouwen, achterpoten opzij
            keten = [
                ([(0.42, 0.20 * s, 0.34), (0.74, 0.21 * s, 0.13), (0.44, 0.25 * s, 0.075)], (0.085, 0.058, 0.040)),
                ([(-0.46, 0.33 * s, 0.33), (-0.84, 0.36 * s, 0.11), (-0.42, 0.42 * s, 0.075)], (0.130, 0.062, 0.044)),
            ]
            teen = [(0.36, 0.25 * s, 0.060), (-0.32, 0.43 * s, 0.060)]
        else:
            v, a = stap * s, -stap * s * 0.8
            keten = [
                (
                    [
                        (0.50, 0.17 * s, 0.84),
                        (0.53 + v * 0.5, 0.155 * s, 0.47),
                        (0.50 + v, 0.15 * s, 0.14),
                        (0.53 + v, 0.15 * s, 0.07),
                    ],
                    (0.088, 0.052, 0.037, 0.043),
                ),
                (
                    [
                        (-0.62, 0.19 * s, 0.84),
                        (-0.88 + a * 0.5, 0.165 * s, 0.53),
                        (-0.82 + a, 0.16 * s, 0.14),
                        (-0.78 + a, 0.16 * s, 0.07),
                    ],
                    (0.135, 0.055, 0.038, 0.044),
                ),
            ]
            teen = [(0.555 + v, 0.15 * s, 0.035), (-0.755 + a, 0.16 * s, 0.035)]
        for P, r in keten:
            q = staaf(R, P[0], P[1], r[0], r[1])
            for i in range(1, len(P) - 1):
                q = smin(q, staaf(R, P[i], P[i + 1], r[i] * 0.94, r[i + 1]), 0.022)
            # knie en hak zijn knokig
            been.append(smin(q, bol(R, P[1], (r[1] * 1.12, r[1] * 1.02, r[1] * 1.25)), 0.03))
        for t in teen:
            # twee tenen met een spleet ertussen
            hoef += [
                smax(bol(R, (t[0], t[1] + 0.026 * w, t[2]), (0.072, 0.033, 0.058)), -t[2] + 0.035 - R.z, 0.01)
                for w in (1, -1)
            ]
    return been, hoef


def romp(R, z=0.0):
    b = lambda c, a: bol(R, (c[0], c[1], c[2] + z), a)
    S = lambda p, q, r, r2=None: staaf(R, (p[0], p[1], p[2] + z), (q[0], q[1], q[2] + z), r, r2)
    # ton: ribben breed in het midden, buik iets doorgezakt
    G = smin(b((-0.12, 0, 0.99), (0.64, 0.345, 0.375)), b((-0.16, 0, 0.90), (0.50, 0.30, 0.32)), 0.10)
    G = smin(G, b((0.42, 0, 0.98), (0.36, 0.255, 0.385)), 0.10)
    # kruis: hoekig, met heupbotten en zitbeenderen
    G = smin(G, b((-0.70, 0, 1.13), (0.32, 0.255, 0.270)), 0.10)
    G = smin(G, S((0.52, 0, 1.345), (-0.62, 0, 1.345), 0.062, 0.070), 0.10)
    for s in (1, -1):
        G = smin(G, b((-0.50, 0.200 * s, 1.265), (0.110, 0.075, 0.075)), 0.11)
        G = smin(G, b((-0.935, 0.110 * s, 1.200), (0.060, 0.050, 0.060)), 0.09)
        G = smin(G, b((0.50, 0.185 * s, 1.02), (0.165, 0.095, 0.300)), 0.07)
        G = smin(G, b((-0.70, 0.185 * s, 0.93), (0.215, 0.115, 0.300)), 0.08)
        # holte tussen ribben en heup
        G = smax(G, -b((-0.36, 0.415 * s, 1.215), (0.13, 0.095, 0.10)), 0.09)
    return G


def kop(R, P, hoek, zij=0.0):
    """kop met de achterkant op P; hoek omlaag en zij opzij, in graden. Geeft huid, neus, ogen en de bles"""
    h, w = np.radians(hoek), np.radians(zij)
    d = np.array([np.cos(h) * np.cos(w), np.cos(h) * np.sin(w), -np.sin(h)])  # richting van de neus
    l = np.array([-np.sin(w), np.cos(w), 0.0])  # links
    u = np.cross(d, l)  # voorhoofd
    A = lambda a, b, c: tuple(np.array(P) + KOP * (a * d + b * l + c * u))
    G = smin(
        staaf(R, A(0.02, 0, 0), A(0.40, 0, -0.012), 0.112, 0.070),
        staaf(R, A(0.06, 0, 0.045), A(0.30, 0, 0.022), 0.088, 0.062),
        0.05,
    )
    G = smin(G, staaf(R, A(0.06, 0.035, -0.085), A(0.36, 0.0, -0.055), 0.075, 0.050), 0.05)
    G = smin(G, staaf(R, A(0.06, -0.035, -0.085), A(0.36, 0.0, -0.055), 0.075, 0.050), 0.05)
    snuit = smin(
        staaf(R, A(0.435, 0.030, -0.004), A(0.435, -0.030, -0.004), 0.056),
        staaf(R, A(0.42, 0.018, -0.052), A(0.42, -0.018, -0.052), 0.038),
        0.03,
    )
    oog = []
    for s in (1, -1):
        # wenkbrauw, oor en oog
        G = smin(G, bol(R, A(0.135, 0.088 * s, 0.048), (0.050, 0.036, 0.036)), 0.04)
        o = smin(
            staaf(R, A(0.010, 0.085 * s, 0.020), A(-0.030, 0.170 * s, 0.005), 0.026, 0.044),
            staaf(R, A(-0.030, 0.170 * s, 0.005), A(-0.045, 0.235 * s, -0.020), 0.044, 0.018),
            0.03,
        )
        G = smin(G, o, 0.015)
        oog.append(A(0.155, 0.104 * s, 0.026))
    V = lambda v: (v - np.array(P)) @ np.stack([d, l, u], 1) / KOP
    return G, snuit, oog, V


def koe(soort, zaad):
    """een koe; geeft per detail (hoekpunten, driehoeken, richting, vlek, licht, roze, donker)"""
    r = np.random.default_rng(zaad)
    pose = {0: "graast", 2: "graast", 3: "graast", 5: "ligt"}.get(soort, "staat")
    z = -0.60 if pose == "ligt" else 0.0
    zij = {0: 14, 1: -28, 2: -10, 3: 4, 4: 12, 5: 22}[soort]
    R = Rooster((-1.16, -0.52, -0.01), (1.72, 0.52, 1.72 + z * 0.8), 0.0125)
    lijf = romp(R, z)
    been, hoef = poten(R, pose, {0: 0.10, 1: 0.03, 2: -0.09, 3: 0.05, 4: -0.05}.get(soort, 0))
    # nek
    if pose == "graast":
        P, hoek = (1.13, 0.004 * zij, 0.60), 68
        nek = [(0.60, 0, 1.13), (0.90, 0, 0.90), P]
    else:
        P, hoek = (1.07, 0.004 * zij, 1.50 + z), 24
        nek = [(0.58, 0, 1.12 + z), (0.84, 0, 1.31 + z), P]
    hals = smin(staaf(R, nek[0], nek[1], 0.215, 0.160), staaf(R, nek[1], nek[2], 0.160, 0.110), 0.06)
    if pose != "graast":
        # losse huid onder de hals
        hals = smin(hals, staaf(R, (0.72, 0, 0.80 + z), (1.02, 0, 1.26 + z), 0.050, 0.040), 0.13)
    G = smin(lijf, hals, 0.12)
    for b in been:
        G = smin(G, b, 0.05)
    hoofd, snuit, oog, V = kop(R, P, hoek, zij)
    G = smin(G, hoofd, 0.05)
    # staart met kwast
    if pose == "ligt":
        S = kromme([(-0.96, 0, 1.30 + z), (-1.06, 0.02, 1.02 + z), (-1.05, 0.10, 0.25), (-0.98, 0.20, 0.06)], 5)
    else:
        w = 0.06 * np.sin(soort * 2.4)
        S = kromme([(-0.94, 0, 1.31), (-1.045, 0, 1.18), (-1.07, w * 0.5, 0.86), (-1.05, w, 0.56)], 5)
    for a, b in zip(S[:-1], S[1:]):
        G = smin(G, staaf(R, a, b, 0.021), 0.012)
    kwast = bol(
        R,
        (S[-1][0], S[-1][1], S[-1][2] - 0.07 + 0.09 * (pose == "ligt")),
        (0.040, 0.040, 0.050 if pose == "ligt" else 0.130),
    )
    G = smin(G, kwast, 0.02)
    # uier met spenen
    uier = [bol(R, (-0.52, 0, 0.635 + z), (0.215, 0.165, 0.150))]
    if pose != "ligt":
        for x in (-0.44, -0.58):
            for y in (-0.065, 0.065):
                uier.append(staaf(R, (x, y, 0.50), (x, y, 0.445), 0.017, 0.013))
    U = uier[0]
    for q in uier[1:]:
        U = smin(U, q, 0.012)
    H = min_(*hoef)
    alles = smin(smin(smin(G, U, 0.03), snuit, 0.03), H, 0.012)
    alles = np.ascontiguousarray(np.broadcast_to(alles, R.n), np.float32)
    vloei = gaussian_filter(alles, 0.8)
    lees = lambda q, v: R.lees(np.ascontiguousarray(np.broadcast_to(q, R.n), np.float32), v)
    # vlekken: een paar trage golven door de ruimte
    f, ph, k = r.normal(0, 1, (7, 3)), r.uniform(0, 6.28, 7), r.uniform(3.2, 8.0, 7)
    f = f / np.linalg.norm(f, axis=1, keepdims=True) * k[:, None] * [1.0, 0.8, 0.9]
    dek = {0: 0.05, 1: -0.35, 2: 0.25, 3: 0.40, 4: 0.15, 5: 0.10}[soort]
    uit = []
    for doel in DOEL:
        v, t = huid(R, alles, doel)
        n = norm(R, vloei, v)
        ao = 0.30 + 0.70 * zicht(R, alles, v, n, 64, 0.9)
        # van onder naar de grond toe donkerder
        ao = ao * (0.80 + 0.20 * np.clip(n[:, 2] + 0.9, 0, 1))
        g = np.sin(v @ f.T + ph).sum(1) / 2.2 + dek
        # onderbenen, buik en kwast wit; het hoofd gekleurd met een bles
        hoog = v[:, 2] - (0 if pose == "ligt" else 0.60)
        g = np.minimum(g, hoog * 6 + (-1.5 if pose == "ligt" else 0.3))
        q = V(v)
        op = np.clip((0.16 - lees(hoofd, v)) / 0.06 - 1.6, 0, 1) * (q[:, 0] > -0.16)
        breed = {0: 0.035, 1: 0.075, 2: 0.030, 3: 0.022, 4: 0.045, 5: 0.055}[soort]
        bles = np.where(q[:, 2] > -0.02, (np.abs(q[:, 1]) - breed - 0.05 * np.clip(q[:, 0] - 0.25, 0, 1)) * 22, 1.4)
        g = g * (1 - op) + np.clip(bles, -1.4, 1.4) * op
        g = np.where(lees(kwast, v) < 0.012, -1.2, g)
        zacht = lambda a, b, w: np.clip((lees(b, v) - lees(a, v)) / w + 0.5, 0, 1)
        roze = np.maximum(zacht(U, G, 0.05), zacht(snuit, min_(G), 0.04) * (0.9 if soort in (1, 2, 5) else 0.25))
        donker = zacht(H, min_(*been), 0.025)
        # bij een zwarte neus is de snuit donker in plaats van roze
        if soort not in (1, 2, 5):
            donker = np.maximum(donker, 0.75 * zacht(snuit, min_(G), 0.04))
        if doel == DOEL[0]:
            for c in oog:
                w, k, m = icosaeder(0.027)
                t = np.vstack([t, k + len(v)])
                v, n = np.vstack([v, w + np.array(c)]), np.vstack([n, m])
                leeg = np.zeros(len(w))
                g, ao, roze, donker = [np.r_[a, leeg + b] for a, b in ((g, 0), (ao, 1), (roze, 0), (donker, 1))]
        uit.append((v, t, n, g, ao, roze, donker))
    return uit


def koeien():
    """alle koeien in de vorm die model.py wegschrijft"""
    uit = {}
    for soort in range(6):
        for lod, (v, t, n, g, ao, roze, donker) in enumerate(koe(soort, 20 + soort)):
            byte = lambda a: np.clip(np.round(a), 0, 255)
            uit[f"koe{soort}_{lod}"] = (
                np.c_[
                    np.round(v * 1000),
                    np.round(n * 120),
                    byte(g * 90 + 128),
                    byte(ao * 255),
                    byte(roze * 255),
                    np.full(len(v), CODE),
                    byte(donker * 255),
                    np.full(len(v), 255 if soort in (2, 5) else 0),
                ].astype(int),
                t.reshape(-1),
            )
            print(f"koe{soort}_{lod}", len(t), end=" ")
    print()
    return uit
