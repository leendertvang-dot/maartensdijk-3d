"""De F-35B: de straaljager die recht omhoog kan opstijgen. Zelf nagemaakt uit de bekende maten, zonder opschriften.

python bouw/f35.py       maakt public/data/f35.bin en f35.json
python bouw/f35.py snel  hetzelfde, grover, om snel iets te proberen

x = vooruit, y = links, z = omhoog, meters. De wielen staan op z = 0. Lengte 15,6, spanwijdte 10,7, hoogte 4,4.
"""

import sys

from leven import stel
from trekker import blok, omwenteling, pijp
from voertuig import *

H = 0.05 if "snel" in sys.argv else 0.028
OOG = (3.98, 0.0, 2.76)
STRAAL = (-5.85, 0.0, 1.95)  # draaipunt van de straalpijp
KLEP = (0.98, 0.0, 2.90)  # scharnier van de klep boven de hefventilator
FAN = (1.78, 0.0, 2.44)
NEUSWIEL = (4.55, 0.0, 1.32)
HOOFDWIEL = (-1.35, 1.48, 1.42)
m = np.maximum

# doorsneden van de romp: x, halve breedte, bovenkant, kim (de scherpe rand opzij), onderkant
ROMP = [
    (7.80, 0.02, 1.77, 1.75, 1.73),
    (7.40, 0.22, 1.90, 1.75, 1.60),
    (6.80, 0.45, 2.06, 1.77, 1.46),
    (6.00, 0.66, 2.24, 1.81, 1.32),
    (5.00, 0.84, 2.42, 1.87, 1.19),
    (4.00, 0.96, 2.56, 1.92, 1.09),
    (3.00, 1.08, 2.78, 1.95, 1.02),
    (2.00, 1.22, 2.94, 1.97, 0.98),
    (1.00, 1.36, 2.93, 1.98, 0.96),
    (0.00, 1.44, 2.86, 1.98, 0.96),
    (-2.00, 1.42, 2.74, 1.97, 1.00),
    (-4.00, 1.18, 2.62, 1.96, 1.14),
    (-5.00, 0.92, 2.56, 1.95, 1.28),
    (-5.95, 0.66, 2.50, 1.95, 1.40),
]
B, TOP, KIM, ONDER = [trap(*[(r[0], r[i]) for r in ROMP]) for i in (1, 2, 3, 4)]


def doorsnede(x):
    b, t, k, o = B(x), TOP(x), KIM(x), ONDER(x)
    # platte vlakken met zachte overgangen, en opzij een scherpe kim
    P = [(0, t), (b * 0.34, t - (t - k) * 0.05), (b * 0.70, t - (t - k) * 0.36), (b, k)]
    Q = [(b, k), (b * 0.84, k - (k - o) * 0.52), (b * 0.60, o + (k - o) * 0.07), (0, o)]
    return spiegel(np.vstack([boog(P), boog(Q)[1:]]))


def boog(P, n=7):
    """vloeiend door de middens van de zijden: hoeken worden rond, begin en eind blijven staan"""
    P = np.array(P, float)
    M_ = [P[0]] + [(P[i] + P[i + 1]) / 2 for i in range(1, len(P) - 2)] + [P[-1]]
    t = np.linspace(0, 1, n)[:, None]
    uit = [
        ((1 - t) ** 2 * M_[i] + 2 * (1 - t) * t * P[i + 1] + t**2 * M_[i + 1])[bool(i) :] for i in range(len(M_) - 1)
    ]
    return np.vstack(uit)


def romp(M):
    R = Rooster((-7.3, 0, 0.80), (7.95, 2.05, 3.20), H)
    G = recht(R.loft(doorsnede), R.h)
    # luchtinlaten opzij: schuin afgesneden kisten die naar achteren in de romp overgaan
    k = R.x * 0
    hb = 1.78 - 0.045 * np.clip(R.x - 1, 0, 9) - 0.10 * np.clip(-R.x - 1.5, 0, 9) ** 1.5
    zij = smax(R.y - hb - 0.30 * (R.z - 1.95) * (R.z < 1.95), 0.45 - R.y, 0.05)
    zij = smax(zij, R.z - 2.52 + 0.20 * m(R.y - 1.0, 0) + 0.03 * m(-R.x, 0), 0.10)
    zij = smax(zij, 1.16 + 0.10 * m(R.y - 1.0, 0) + 0.06 * m(-R.x - 1, 0) - R.z, 0.10)
    zij = smax(zij, R.x - 3.35 + 0.42 * (R.y - 1.0) + 0.30 * np.abs(R.z - 1.75), 0.02)
    zij = smax(zij, -5.0 - R.x, 0.1)
    G = smin(G, zij.astype(np.float32), 0.07)
    # twee staartbalken naast de straalpijp
    balk = doos(R, (-5.35, 1.12, 1.97), (1.75, 0.27, 0.16), 0.05)
    G = smin(G, balk, 0.10)
    dicht = G
    # openingen: inlaat, cockpit, hefventilator, straalpijp
    gat = smax(np.abs(R.y - 1.42) - 0.27 - 0.02 * k, np.abs(R.z - 1.80 + 0.08 * (R.y - 1.3)) - 0.46, 0.06)
    gat = m(gat, 1.7 - R.x)
    G = smax(G, -gat, 0.02)
    kuip = m(bol(R, KAP[0], np.array(KAP[1]) - 0.05), 1.74 - R.z)
    kuip = m(m(kuip, 3.25 - R.x), R.x - 5.45)
    G = smax(G, -kuip, 0.015)
    fan = cilinder(R, "z", (FAN[0], 0, 2.9), 0.60, 0.55)
    G = smax(G, -fan, 0.015)
    pijp_ = cilinder(R, "x", (-6.2, 0, 1.95), 0.58, 0.75)
    G = smax(G, -pijp_, 0.02)

    def stof(V, N):
        lees = lambda A: R.lees(np.ascontiguousarray(np.broadcast_to(A, R.n), np.float32), V)
        uit = np.full(len(V), MAT["verf"])
        uit[(lees(gat) < 0.03) & (V[:, 0] < 3.02) | (lees(fan) < 0.03) | (lees(pijp_) < 0.035)] = MAT["kunststof"]
        uit[lees(kuip) < 0.03] = MAT["stof"]
        return uit

    Gn = np.ascontiguousarray(G, np.float32)
    v, f = heel(*huid(R, Gn, 6500))
    n = norm(R, gaussian_filter(Gn, 0.8), v)
    ao = 0.3 + 0.7 * zicht(R, Gn, v, n, 64, 0.9)
    M.bij("romp", v, f, n, stof(v, n), ao=ao)
    # de klep boven de ventilator is een plak van dezelfde huid, los van de romp
    plaat = m(m(dicht - 0.004, -dicht - 0.05), m(np.abs(R.x - FAN[0]) - 0.79, R.y - 0.66))
    plaat = m(plaat, 2.5 - R.z)
    v, f = heel(*huid(R, plaat, 260))
    n = norm(R, gaussian_filter(np.ascontiguousarray(np.broadcast_to(plaat, R.n), np.float32), 0.6), v)
    M.bij("klep", v - KLEP, f, n, np.where((n[:, 2] < 0), MAT["lak2"], MAT["verf"]))
    return R, dicht


KAP = ((4.10, 0, 2.30), (1.72, 0.53, 0.80))  # glazen kap: midden en halve assen


def kap(M, R, dicht):
    v, f = huid(R, bol(R, *KAP), 1500)
    g = -R.lees(np.ascontiguousarray(dicht, np.float32), v)
    v, f = knip(v, f, g)[:2]
    for keten in randen(v, f):
        if len(keten) > 12:
            P = strook(keten, 0.14, 2)
            V, T, N = buis(P, 0.026, 7)
            M.spiegel("romp", V, T, N, "kunststof")
    v, f = heel(v, f)
    n = (v - KAP[0]) / np.array(KAP[1]) ** 2
    M.bij("glas", v, f, n / np.linalg.norm(n, axis=1, keepdims=True), "kap")
    # een boog aan de binnenkant van de kap
    a = np.linspace(0.12, np.pi - 0.12, 15)
    x = 4.86
    s = np.sqrt(1 - ((x - KAP[0][0]) / KAP[1][0]) ** 2) * 0.985
    P = [(x - 0.10 * np.sin(q), np.cos(q) * KAP[1][1] * s, KAP[0][2] + np.sin(q) * KAP[1][2] * s) for q in a]
    pijp(M, "binnen", P, 0.020, "kunststof", 6)


def cockpit(M):
    D = "binnen"
    # stoel met hoofdsteun
    blok(M, D, (3.62, -0.23, 1.86), (4.16, 0.23, 2.02), "stof")
    V, T, N = plat([(3.68, 1.95), (3.56, 2.02), (3.36, 2.72), (3.46, 2.76)], 0.22, "y")
    M.bij(D, V, T, N, "stof")
    blok(M, D, (3.33, -0.15, 2.66), (3.45, 0.15, 2.90), "kunststof")
    # dashboard met een scherm over de hele breedte
    V, T, N = plat([(4.70, 1.80), (4.62, 2.14), (4.68, 2.37), (4.80, 2.43), (5.35, 2.36), (5.35, 1.80)], 0.40, "y")
    M.bij(D, V, T, N, "stof")
    c, hoog, hk = np.array([4.642, 0, 2.255]), 0.107, 0.24
    w = np.array([np.sin(hk), 0, np.cos(hk)]) * hoog
    nn = np.array([-np.cos(hk), 0, np.sin(hk)])
    for e, mat, o in ((1.05, "pianolak", 0.0), (1.0, "scherm", 0.004)):
        u = np.array([0, -0.335, 0])
        v = np.array([c - u * e - w * e, c + u * e - w * e, c + u * e + w * e, c - u * e + w * e]) + nn * o
        M.bij(
            D,
            v,
            np.array([[0, 1, 2], [0, 2, 3]]),
            np.tile(nn, (4, 1)),
            mat,
            uv=np.array([(0, 0), (1, 0), (1, 1), (0, 1)]),
        )
    # zijpanelen met gashendel en stuurknuppel
    for s in (1, -1):
        lo, hi = sorted((0.27 * s, 0.44 * s))
        blok(M, D, (3.50, lo, 1.80), (4.62, hi, 2.12), "stof")
        pijp(M, D, [(4.28, 0.34 * s, 2.10), (4.30, 0.34 * s, 2.20)], 0.022, "kunststof", 8)
        pijp(M, D, [(4.29, 0.34 * s, 2.19), (4.32, 0.33 * s, 2.29)], 0.030, "pianolak", 8)
    # de piloot; van binnen uit zie je die niet
    D = "piloot"
    Q = Rooster((3.30, 0, 1.90), (4.60, 0.42, 3.02), 0.022)
    lijf = smin(
        staaf(Q, (3.72, 0, 2.08), (3.68, 0, 2.38), 0.17), staaf(Q, (3.68, 0, 2.46), (3.68, 0.17, 2.44), 0.085), 0.08
    )
    arm = np.minimum(
        staaf(Q, (3.68, 0.21, 2.44), (3.95, 0.30, 2.22), 0.06, 0.05),
        staaf(Q, (3.95, 0.30, 2.22), (4.27, 0.33, 2.24), 0.05),
    )
    been = staaf(Q, (3.78, 0.09, 2.08), (4.32, 0.14, 2.12), 0.085, 0.07)
    stel(M, D, Q, smin(np.minimum(lijf, been), arm, 0.03), 420, "lak2")
    helm = bol(Q, (3.76, 0, 2.70), (0.165, 0.140, 0.165))
    stel(
        M,
        D,
        Q,
        helm,
        200,
        lambda v, n: np.where(
            (v[:, 0] > 3.80) & (v[:, 2] < 2.78) & (v[:, 2] > 2.62), MAT["pianolak"], MAT["kunststof"]
        ),
    )
    pijp(M, D, [(3.89, 0, 2.62), (3.95, 0, 2.52), (3.86, 0.05, 2.38)], 0.035, "kunststof", 7)


def vlerk(M, deel, wortel, tip, dik, scharnier=0.76, stukken=6, spiegelen=True, om=None):
    """vleugel of vin: wortel en tip zijn (voorrand x, achterrand x, y, z), dik = halve dikte bij wortel en tip"""
    c = np.array(
        sorted({0, 0.012, 0.04, 0.10, 0.2, 0.36, 0.52, 0.66, scharnier - 0.02, scharnier, scharnier + 0.02, 0.9, 1})
    )
    vorm = np.interp(
        c, [0, 0.012, 0.04, 0.10, 0.2, 0.36, 0.52, 0.66, 1], [0, 0.17, 0.33, 0.56, 0.82, 1.0, 0.94, 0.72, 0.05]
    )
    n0 = np.array([0, -(tip[3] - wortel[3]), tip[2] - wortel[2]], float)
    n0 /= np.linalg.norm(n0)
    t = np.linspace(0, 1, stukken + 1)
    for s in (1, -1):
        V, N, naad = [], [], []
        for q in t:
            a, b, y, z = [w + (p - w) * q for w, p in zip(wortel, tip)]
            d = dik[0] + (dik[1] - dik[0]) * q
            x = a + (b - a) * c
            V.append(np.stack([x, y + 0 * x, z + 0 * x], 1) + n0 * s * (vorm * d)[:, None])
            hel = np.gradient(vorm * d, x)
            k = n0 * s + np.stack([-hel, 0 * x, 0 * x], 1)
            k[0] = [1, 0, 0] + n0 * s * 0.3
            N.append(k / np.linalg.norm(k, axis=1, keepdims=True))
            naad.append(np.where((q > 0.02) & (q < 0.98), (scharnier - c) * (a - b), 0.5))
        V, N, naad = np.vstack(V), np.vstack(N), np.concatenate(naad)
        k = len(c)
        i, j = np.meshgrid(np.arange(stukken), np.arange(k - 1), indexing="ij")
        o = (i * k + j).ravel()
        T = np.vstack([np.stack([o, o + 1, o + k + 1], 1), np.stack([o, o + k + 1, o + k], 1)])
        e = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
        if (e * N[T[:, 0]]).sum() < 0:
            T = T[:, ::-1]
        if om is not None:
            V = V - om
        mat = "verf"
        (M.spiegel if spiegelen else M.bij)(deel, V, T, N, mat, naad=naad, ao=np.clip(0.78 + 0.22 * N[:, 2], 0.45, 1))


def vleugels(M):
    vlerk(M, "romp", (2.35, -3.75, 1.45, 2.06), (-1.55, -2.85, 5.33, 2.00), (0.17, 0.035), 0.80, 8)
    # schuine staartvinnen en de stabilo's daaronder
    vlerk(M, "romp", (-3.25, -6.05, 1.18, 2.02), (-5.45, -6.55, 2.12, 4.36), (0.10, 0.025), 0.70)
    vlerk(M, "romp", (-4.55, -7.10, 1.32, 1.96), (-6.60, -7.70, 3.38, 1.96), (0.075, 0.02), 0.99)
    # lampjes: links rood, rechts groen, wit op de vinnen
    blok(M, "romp", (-1.95, 5.30, 1.98), (-1.70, 5.36, 2.03), "rood")
    blok(M, "romp", (-1.95, -5.36, 1.98), (-1.70, -5.30, 2.03), "groen")
    blok(M, "romp", (-6.56, 2.09, 4.22), (-6.46, 2.13, 4.32), "wit", True)
    # kijker onder de neus, in geslepen glas
    V, T, N = plat([(-0.17, 1.36), (0.17, 1.36), (0.11, 1.20), (-0.11, 1.20)], 0.22, "x", 6.05)
    M.bij("romp", V, T, N, "pianolak")


def straalpijp(M):
    """ringen die in elkaar draaien, met een getande rand; het nulpunt is het scharnier"""
    D = "straal"
    n = 30
    P = [(0.50, 0.30), (0.555, 0.05), (0.565, -0.45), (0.555, -0.62), (0.54, -0.63), (0.535, -1.05), (0.50, -1.45)]
    omw = lambda P, mat, ao: ring(M, D, P, n, mat, ao)
    omw(P, "metaal", 0.9)
    omw([(0.48, -1.45), (0.50, -0.9), (0.47, 0.0)], "kunststof", 0.55)
    omw([(0.47, 0.0), (0.0, 0.05)], "kunststof", 0.3)
    for i in range(15):
        a = (i + 0.5) * 2 * np.pi / 15
        d = np.pi / 15
        r = 0.492
        V = np.array(
            [
                (-1.44, np.cos(a - d) * r, np.sin(a - d) * r),
                (-1.44, np.cos(a + d) * r, np.sin(a + d) * r),
                (-1.62, np.cos(a) * 0.46, np.sin(a) * 0.46),
            ]
        )
        nn = np.array([0, np.cos(a), np.sin(a)])
        M.bij(
            D,
            np.vstack([V, V]),
            np.array([[0, 1, 2], [5, 4, 3]]),
            np.vstack([np.tile(nn, (3, 1)), np.tile(-nn, (3, 1))]),
            "metaal",
        )
    # ventilator in de romp achter de kap
    D = "fan"
    for i in range(18):
        a = i * 2 * np.pi / 18
        r = np.array([np.cos(a), np.sin(a), 0])
        w = np.array([-np.sin(a), np.cos(a), 0])
        V = np.array(
            [
                r * 0.12 - w * 0.02,
                r * 0.56 - w * 0.07,
                r * 0.56 + w * 0.07 + [0, 0, 0.07],
                r * 0.12 + w * 0.02 + [0, 0, 0.05],
            ]
        )
        M.bij(
            D,
            np.vstack([V, V]),
            np.array([[0, 1, 2], [0, 2, 3], [6, 5, 4], [7, 6, 4]]),
            np.vstack([np.tile([0, 0, 1.0], (4, 1)), np.tile([0, 0, -1.0], (4, 1))]),
            "metaal",
        )
    V, T, N = draai([(0.0, 0.16), (0.09, 0.12), (0.13, 0.0)], 14, "z")
    e = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    M.bij(D, V, T if (e * N[T[:, 0]]).sum() > 0 else T[:, ::-1], N, "metaal")


def ring(M, deel, P, n, mat, ao):
    """omwenteling om de lengteas, profiel [(straal, x)]; van binnen naar voren gezien wijst een oplopende x naar buiten"""
    a = np.arange(n + 1) * 2 * np.pi / n
    P = np.array(P, float)
    d = np.gradient(P, axis=0)
    # aflopende x: buitenkant, oplopende x: binnenkant
    q = np.stack([-d[:, 1], d[:, 0]], 1)
    q /= np.linalg.norm(q, axis=1, keepdims=True)
    V = np.stack(
        [np.tile(P[:, 1], n + 1), np.outer(np.cos(a), P[:, 0]).ravel(), np.outer(np.sin(a), P[:, 0]).ravel()], 1
    )
    N = np.stack(
        [np.tile(q[:, 1], n + 1), np.outer(np.cos(a), q[:, 0]).ravel(), np.outer(np.sin(a), q[:, 0]).ravel()], 1
    )
    k = len(P)
    i, j = np.meshgrid(np.arange(n), np.arange(k - 1), indexing="ij")
    o = (i * k + j).ravel()
    T = np.vstack([np.stack([o, o + 1, o + k + 1], 1), np.stack([o, o + k + 1, o + k], 1)])
    e = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    g = (e * N[T].sum(1)).sum(1) < 0
    T[g] = T[g][:, ::-1]
    M.bij(deel, V, T, N, mat, ao=ao)


def onderstel(M):
    """poot met wiel; het nulpunt is het scharnier in de romp"""
    for deel, r, b, hoog, dubbel in (
        ("neuspoot", 0.23, 0.085, NEUSWIEL[2], False),
        ("poot", 0.34, 0.13, HOOFDWIEL[2], True),
    ):
        as_ = -(hoog - r)
        W = Model()
        omwenteling(
            W,
            "w",
            [(r * 0.55, b), (r * 0.9, b), (r, b * 0.55), (r, -b * 0.55), (r * 0.9, -b), (r * 0.55, -b)],
            22,
            "rubber",
        )
        omwenteling(W, "w", [(r * 0.56, b * 0.9), (r * 0.30, b * 0.55), (0, b * 0.6)], 16, "lak2")
        omwenteling(W, "w", [(r * 0.56, -b * 0.9), (r * 0.30, -b * 0.55), (0, -b * 0.6)], 16, "lak2")
        for q in W.delen["w"]:
            M.bij(deel, q["V"] + [0, 0, as_], q["T"], q["N"], q["m1"], ao=q["ao"])
        s = b + 0.05
        pijp(M, deel, [(0, -s, 0.05), (0, -s, as_ + 0.25), (0, -s, as_)], 0.045 if dubbel else 0.032, "lak2", 9)
        pijp(M, deel, [(0, -s, as_), (0, 0, as_)], 0.035, "metaal", 8)
        pijp(M, deel, [(0.45, -s, 0.02), (0.02, -s, as_ * 0.55)], 0.022, "metaal", 7)
        # deurtje dat aan de poot vastzit
        blok(M, deel, (-0.30, s - 0.02, as_ * 0.52), (0.30, s + 0.01, -0.06), "verf")
        if not dubbel:
            blok(M, deel, (0.03, -s - 0.02, as_ * 0.45), (0.08, -s + 0.10, as_ * 0.45 + 0.09), "koplamp")


if __name__ == "__main__":
    M = Model()
    R, dicht = romp(M)
    kap(M, R, dicht)
    cockpit(M)
    vleugels(M)
    straalpijp(M)
    onderstel(M)
    M.schrijf(
        "f35",
        dict(oog=OOG, straal=STRAAL, klep=KLEP, fan=FAN, neuswiel=NEUSWIEL, hoofdwiel=HOOFDWIEL),
    )
