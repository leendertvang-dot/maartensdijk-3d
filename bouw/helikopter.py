"""De helikopter: een eigen ontwerp zonder merk. Vijf zitplaatsen, glazen neus, drie bladen, ommantelde staartrotor.

python bouw/helikopter.py       maakt public/data/helikopter.bin en helikopter.json
python bouw/helikopter.py snel  hetzelfde, grover, om snel iets te proberen

x = vooruit, y = links, z = omhoog, meters. De schaatsen staan op z = 0, de rotoras op x = -0.10.
"""

import sys
import time

from mapbox_earcut import triangulate_float64  # noqa: F401  (gebruikt door plat)
from voertuig import *

MAST = (-0.10, 2.80)  # x en hoogte van de rotorkop
STRAAL = 5.05
VIN = (-6.30, 1.90)  # hart van de staartrotor
OOG = (0.40, -0.36, 1.60)  # ogen van de piloot, rechts

m = np.maximum
k2 = lambda a, b: np.stack([a, b], 1)

# ---- romp ----
ONDER = lijn(
    (2.3, 0.80),
    (1.95, 0.665),
    (1.6, 0.555),
    (1.2, 0.475),
    (0.6, 0.430),
    (0.0, 0.425),
    (-0.7, 0.450),
    (-1.3, 0.560),
    (-1.8, 0.790),
    (-2.3, 1.10),
    (-2.8, 1.36),
)
BOVEN = lijn(
    (2.3, 0.98),
    (1.95, 1.185),
    (1.6, 1.480),
    (1.2, 1.770),
    (0.8, 1.960),
    (0.4, 2.060),
    (0.0, 2.095),
    (-0.5, 2.090),
    (-1.0, 2.030),
    (-1.6, 1.900),
    (-2.2, 1.800),
    (-2.8, 1.750),
)
BREED = lijn(
    (2.3, 0.42),
    (1.95, 0.520),
    (1.6, 0.625),
    (1.2, 0.720),
    (0.7, 0.778),
    (0.1, 0.795),
    (-0.5, 0.775),
    (-1.0, 0.700),
    (-1.5, 0.560),
    (-2.0, 0.410),
    (-2.5, 0.300),
    (-2.8, 0.26),
)
NEUS = bspline(
    [
        (2.10, 0.0),
        (2.075, 0.24),
        (1.96, 0.46),
        (1.70, 0.66),
        (1.2, 0.85),
        (0.4, 1.0),
        (-2.9, 1.0),
        (-2.9, -1.0),
        (0.4, -1.0),
        (1.2, -0.85),
        (1.70, -0.66),
        (1.96, -0.46),
        (2.075, -0.24),
    ],
    8,
)
NEUSZ = bspline(
    [
        (2.100, 0.95),
        (2.085, 1.08),
        (1.96, 1.27),
        (1.66, 1.56),
        (1.2, 1.90),
        (0.4, 2.3),
        (-3.0, 2.3),
        (-3.0, 0.2),
        (1.0, 0.2),
        (1.62, 0.47),
        (1.95, 0.66),
        (2.07, 0.81),
    ],
    8,
)


def romp(x):
    o, b, w = float(ONDER(x)), float(BOVEN(x)), float(BREED(x))
    h = b - o
    mid = o + h * 0.40
    P = [
        (0, b),
        (0.34 * w, b - 0.010 * h),
        (0.68 * w, b - 0.085 * h),
        (0.915 * w, b - 0.27 * h),
        (1.012 * w, mid + 0.10 * h),
        (1.020 * w, mid - 0.06 * h),
        (0.955 * w, o + 0.150 * h),
        (0.76 * w, o + 0.030 * h),
        (0.42 * w, o),
        (0, o),
    ]
    return bspline(spiegel(P), 6)


# motorkap bovenop
KB = trap((0.40, 0.25), (0.15, 0.34), (-0.15, 0.395), (-0.6, 0.405), (-1.3, 0.375), (-2.0, 0.300), (-2.7, 0.20))
KH = lijn(
    (0.40, 2.10),
    (0.15, 2.230),
    (-0.10, 2.345),
    (-0.45, 2.430),
    (-0.9, 2.440),
    (-1.4, 2.350),
    (-2.0, 2.170),
    (-2.7, 1.96),
)


def kap(x):
    w, h = float(KB(x)), float(KH(x))
    P = [
        (0, h),
        (0.45 * w, h - 0.008),
        (0.82 * w, h - 0.070),
        (1.0 * w, h - 0.22),
        (1.12 * w, 1.80),
        (1.05 * w, 1.60),
        (0, 1.60),
    ]
    return bspline(spiegel(P), 6)


KZIJ = bspline(
    [
        (0.33, 1.9),
        (0.27, 2.10),
        (0.08, 2.25),
        (-0.18, 2.40),
        (-0.6, 2.50),
        (-1.2, 2.44),
        (-1.95, 2.24),
        (-2.50, 2.02),
        (-2.62, 1.80),
        (-2.4, 1.6),
        (0.25, 1.6),
    ],
    8,
)
# tussen voorruit en deurruit blijft een stijl van acht centimeter over
VOORRUIT = rond(
    [(0.026, 1.115), (0.42, 1.080), (0.578, 1.150), (0.632, 1.34), (0.600, 1.590), (0.475, 1.800), (0.026, 1.915)],
    [0.02, 0.10, 0.10, 0.2, 0.2, 0.08, 0.02],
)  # yz
DEURRUIT = rond(
    [(1.440, 1.050), (1.255, 1.330), (0.905, 1.680), (0.740, 1.795), (0.235, 1.870), (0.215, 1.035)],
    [0.05, 0.3, 0.12, 0.05, 0.06, 0.06],
)  # xz
ACHTERRUIT = rond(
    [(0.105, 1.035), (0.105, 1.885), (-0.420, 1.870), (-0.800, 1.690), (-0.930, 1.350), (-0.880, 1.055)],
    [0.06, 0.06, 0.12, 0.12, 0.12, 0.08],
)  # xz
DAKRUIT = rond([(0.650, 0.075), (0.600, 0.405), (0.340, 0.455), (0.340, 0.075)], 0.040)  # xy
KINRUIT = rond([(1.900, 0.905), (1.560, 0.940), (1.330, 0.760), (1.520, 0.640), (1.800, 0.720)], 0.07)  # xz
DEUR1 = rond(
    [
        (1.500, 1.000),
        (1.302, 1.348),
        (0.930, 1.722),
        (0.745, 1.862),
        (0.185, 1.935),
        (0.165, 0.640),
        (0.300, 0.560),
        (1.120, 0.600),
        (1.430, 0.790),
    ],
    [0.05, 0.3, 0.12, 0.05, 0.03, 0.05, 0.1, 0.15, 0.1],
)
DEUR2 = rond(
    [
        (0.150, 0.640),
        (0.150, 1.935),
        (-0.440, 1.920),
        (-0.840, 1.725),
        (-0.980, 1.350),
        (-0.900, 0.700),
        (-0.700, 0.590),
    ],
    [0.05, 0.03, 0.12, 0.12, 0.12, 0.1, 0.1],
)


def bouw(h=0.009, hb=0.012):
    t0 = time.time()
    M = Model()
    R = Rooster((-6.30, 0, 0.36), (2.18, 0.92, 2.56), h)
    r = recht(R.loft(romp), h)
    r = smax(smax(r, R.vlak(NEUS, "xy"), 0.10), R.vlak(NEUSZ, "xz"), 0.10)
    r = smax(r, -2.75 - R.x, 0.05)
    kp = smax(recht(R.loft(kap), h), R.vlak(KZIJ, "xz"), 0.05)
    boom = staaf(R, (-1.35, 0, 1.44), (-6.10, 0, 1.845), 0.335, 0.135)
    g = smin(smin(r, boom, 0.16), kp, 0.045)
    # luchtinlaten opzij van de motorkap en een uitlaat achterop
    inl = smax(doos(R, (-0.30, 0.42, 2.195), (0.20, 0.12, 0.066), 0.05), -(g + 0.10), 0.01)
    g = smax(g, -inl, 0.012)
    buiten = g.astype(np.float32)
    zacht = gaussian_filter(buiten, 0.015 / h)
    # cabine uithollen
    holte = m(m(buiten + 0.030, m(-1.02 - R.x, R.x - 1.93)), m(0.585 - R.z, R.z - 1.985))
    holte = m(holte, kp * 0 + (R.x * 0 - 1))
    g = smax(buiten, -holte, 0.008)
    vr = lambda x, y, z: m(afst(VOORRUIT, k2(y, z)), 0.50 - x)
    dr = lambda x, y, z: m(afst(DEURRUIT, k2(x, z)), 0.42 - y)
    ar = lambda x, y, z: m(afst(ACHTERRUIT, k2(x, z)), 0.42 - y)
    tr = lambda x, y, z: m(afst(DAKRUIT, k2(x, y)), 1.80 - z)
    kr = lambda x, y, z: m(afst(KINRUIT, k2(x, z)), 0.115 - y)
    ruiten = (vr, dr, ar, tr, kr)
    for fn in ruiten:
        g = smax(g, -opening(R, buiten, zacht, fn), 0.005)
    V, T = heel(*huid(R, g, 13000))
    N = norm(R, gaussian_filter(g, 0.009 / h), V)
    Nb = norm(R, gaussian_filter(g, 0.022 / h), V)  # de bekleding is zachter dan het plaatwerk
    b = R.lees(buiten, V) + 0.018
    # binnenkant: bekleding boven, tapijt onder; doorgesneden langs een nette lijn in de dagkant van de ruiten
    v, f, n = knip(V, T, b, Nb)
    x, y, z = v.T
    in_ = (x > -1.05) & (z < 2.0)
    M.bij(
        "romp",
        v,
        f,
        n,
        np.where(in_, MAT["tapijt"], MAT["kunststof"]),
        np.where(in_, MAT["hemel"], MAT["kunststof"]),
        vlak=1.02 - z,
        binnen=in_,
    )
    # buitenkant
    v, f, n = knip(V, T, -b, N)
    x, y, z = v.T
    ay = np.abs(y)
    zij = ay > 0.36
    naad = np.where(zij & (z < 1.96), dichtst(afst(DEUR1, k2(x, z)), afst(DEUR2, k2(x, z))), 1.0)
    # panelen op de motorkap en de staart
    naad = np.where((z > 2.06) & (x < 0.45), dichtst(x + 1.55, x + 0.70, z - 2.10 - 0.02 * (x + 0.6)), naad)
    naad = np.where((x < -1.4) & (z < 2.06), dichtst(x + 2.35, x + 5.72), naad)
    z1 = np.minimum.reduce([fn(x, ay, z) for fn in ruiten]) - 0.015
    z1 = np.minimum(
        z1,
        np.where(
            (ay > 0.25) & (z > 2.05),
            afst(rond([(-0.07, 2.115), (-0.07, 2.275), (-0.53, 2.275), (-0.53, 2.115)], 0.05), k2(x, z)) - 0.012,
            1,
        ),
    )
    # onderkant in de tweede kleur met een oplopende lijn naar de staart
    zl = np.interp(
        x, [-6.4, -5.0, -3.4, -2.2, -1.2, 0.0, 1.0, 1.8, 2.2], [1.86, 1.72, 1.52, 1.30, 1.09, 0.955, 0.93, 0.98, 1.03]
    )
    M.bij("romp", v, f, n, "lak", "pianolak", naad, z1, bies=z - zl)
    # ---- ruiten ----
    Vg, Tg = huid(R, buiten + 0.005, 9000)
    Ng = R.normaal(zacht, Vg)
    for fn in ruiten:
        v, f, n = knip(Vg, Tg, fn(*Vg.T) - 0.008, Ng)
        v, f, n = heel(v, f, n)
        n[len(n) - (np.abs(v[:, 1]) > 1e-7).sum() // 2 :] *= [1, -1, 1]
        M.bij("glas", v, f, n, "stof" if fn is not tr else "groen")

    # rubber rond elke ruit, aan de binnenkant: een strakke rand waar je vanuit de stoel tegenaan kijkt
    def rubber(P, as_, van, tot):
        P = np.vstack([P, P[:1]])
        l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
        t = np.linspace(0, l[-1], int(l[-1] / 0.055) + 1)
        P = np.stack([np.interp(t, l, P[:, i]) for i in range(2)], 1)
        s = np.linspace(van, tot, 900)
        i, j = [k for k in range(3) if k != as_]
        Q = np.empty((len(P), 3))
        for k, p in enumerate(P):
            q = np.empty((len(s), 3))
            q[:, as_], q[:, i], q[:, j] = s, p[0], p[1]
            w = R.lees(buiten, q)
            e = max(int(np.argmax(w < 0)), 1)
            q = q[e - 1] + (q[e] - q[e - 1]) * w[e - 1] / (w[e - 1] - w[e] + 1e-9)
            Q[k] = q
        Q -= R.normaal(zacht, Q) * 0.027
        v, f, n = buis(Q, 0.0085, 6, False)
        M.spiegel("romp", v, f, n, "stof", binnen=1)

    rubber(VOORRUIT, 0, 2.2, 0.5)
    rubber(DEURRUIT, 1, 0.9, 0.3)
    rubber(ACHTERRUIT, 1, 0.9, 0.3)
    rubber(DAKRUIT, 2, 2.4, 1.7)
    print("romp", round(time.time() - t0, 1))

    # ---- staart: ommantelde rotor, kielvlak, stabilo ----
    Rs = Rooster((-7.30, 0, 0.95), (-5.55, 0.24, 3.30), 0.0105)
    X, Y, Z = Rs.x, Rs.y, Rs.z
    q = np.sqrt((X - VIN[0]) ** 2 + (Z - VIN[1]) ** 2)
    dik = np.interp(q, [0.45, 0.52, 0.66, 0.74], [0.125, 0.150, 0.085, 0.030]).astype(np.float32)
    ring = smax(q - 0.700, Y - dik, 0.030)
    kiel = Rs.vlak(
        rond(
            [(-6.02, 2.30), (-6.62, 3.16), (-7.06, 3.20), (-6.98, 2.50), (-6.86, 1.90), (-6.30, 1.70)],
            [0.2, 0.08, 0.05, 0.3, 0.3, 0.1],
        ),
        "xz",
    )
    kd = 0.075 - 0.022 * np.clip((Z - 2.2) / 1.0, 0, 1) - 0.055 * np.clip((-X - 6.45) / 0.55, 0, 1)
    kiel = smax(kiel, Y - kd, 0.028)
    onder = smax(
        Rs.vlak(rond([(-6.10, 1.40), (-6.55, 1.02), (-6.86, 1.04), (-6.80, 1.60)], 0.06), "xz"), Y - 0.045, 0.025
    )
    aan = staaf(Rs, (-5.40, 0, 1.785), (-6.05, 0, 1.850), 0.152, 0.130)
    s = smin(smin(smin(ring, kiel, 0.05), onder, 0.05), aan, 0.07)
    gat = smax(q - 0.482, -Y - 1, 0.01)
    s = smax(s, -(q - 0.482), 0.014)
    sb = s.copy()
    # drie spaken en een naafhuis in de ring, aan de linkerkant
    s = np.minimum(s, smax(q - 0.135, np.abs(Y - 0.02) - 0.075, 0.02))
    a = np.arctan2(Z - VIN[1], X - VIN[0])
    for w in (0.35, 0.35 + 2 * np.pi / 3, 0.35 - 2 * np.pi / 3):
        l = (X - VIN[0]) * np.cos(w) + (Z - VIN[1]) * np.sin(w)
        d = np.abs(-(X - VIN[0]) * np.sin(w) + (Z - VIN[1]) * np.cos(w)) - 0.021
        s = np.minimum(s, m(smax(d, np.abs(Y - 0.070) - 0.020, 0.01), m(-l, q - 0.50)))
    s = np.ascontiguousarray(np.broadcast_to(s, Rs.n), np.float32)
    v, f = heel(*huid(Rs, s, 3600))
    # de spaken zitten maar aan een kant: rechts weglaten
    n = norm(Rs, gaussian_filter(s, 0.8), v)
    qv = np.hypot(v[:, 0] - VIN[0], v[:, 2] - VIN[1])
    mt = np.where(qv < 0.478, MAT["metaal"], MAT["lak"])
    zl2 = np.where(v[:, 2] > 2.62, 2.80 - v[:, 2], v[:, 2] - 1.86 + 0.02 * (v[:, 0] + 6.4))
    ringdeel = M.bij(
        "romp",
        v,
        f,
        n,
        mt,
        bies=np.where(qv < 0.72, 0.25, zl2),
        naad=np.where(np.abs(qv - 0.60) < 0.3, qv - 0.585, 1.0),
    )
    Rt = Rooster((-5.15, 0, 1.36), (-4.25, 1.24, 2.36), 0.0105)
    pr = np.array(
        [
            (0.0, 0.0),
            (0.06, 0.020),
            (0.16, 0.027),
            (0.30, 0.018),
            (0.42, 0.004),
            (0.42, -0.004),
            (0.30, -0.018),
            (0.16, -0.027),
            (0.06, -0.020),
        ]
    )
    vl = Rt.vlak(bspline(np.column_stack([-4.50 - pr[:, 0], 1.735 + pr[:, 1]]), 5), "xz")
    vl = smax(vl, Rt.y - 1.10, 0.01)
    ep = Rt.vlak(rond([(-4.42, 1.50), (-4.62, 2.18), (-4.98, 2.20), (-4.90, 1.46)], [0.08, 0.06, 0.03, 0.06]), "xz")
    ep = smax(ep, np.abs(Rt.y - 1.10 + 0.03 * (Rt.z - 1.8)) - 0.013, 0.012)
    st = np.ascontiguousarray(np.broadcast_to(smin(vl, ep, 0.03), Rt.n), np.float32)
    v, f = heel(*huid(Rt, st, 1500))
    n = norm(Rt, st, v)
    M.bij("romp", v, f, n, "lak", bies=np.where(np.abs(v[:, 1]) > 1.04, v[:, 2] - 1.80, 0.25))
    print("staart", round(time.time() - t0, 1))

    # ---- onderstel ----
    P = kromme(
        [
            (-1.50, 1.06, 0.045),
            (-1.0, 1.06, 0.045),
            (0.0, 1.06, 0.045),
            (1.15, 1.06, 0.045),
            (1.50, 1.06, 0.075),
            (1.75, 1.055, 0.190),
            (1.88, 1.05, 0.325),
        ],
        5,
    )
    v, f, n = buis(P, 0.0385, 12)
    M.spiegel("romp", v, f, n, "kunststof")
    for x_ in (0.92, -0.78):
        z_ = float(ONDER(x_))
        P = kromme(
            [
                (x_, -1.06, 0.070),
                (x_, -1.0, 0.150),
                (x_, -0.84, 0.300),
                (x_, -0.58, z_ - 0.050),
                (x_, -0.25, z_ - 0.004),
                (x_, 0.25, z_ - 0.004),
                (x_, 0.58, z_ - 0.050),
                (x_, 0.84, 0.300),
                (x_, 1.0, 0.150),
                (x_, 1.06, 0.070),
            ],
            4,
        )
        v, f, n = buis(P, 0.034, 10)
        v = np.column_stack([x_ + (v[:, 0] - x_) * 1.45, v[:, 1:]])
        M.bij("romp", v, f, n, "kunststof")
    # opstapje, deurkrukken, antennes, landingslicht, pitotbuis, uitlaat
    v, f, n = plat(rond([(0.28, 0.98), (0.62, 0.98), (0.62, 1.15), (0.28, 1.15)], 0.03, 3), 0.010, "z", 0.300)
    M.spiegel("romp", v, f, n, "kunststof")
    for a, b_ in (((0.33, 1.02, 0.30), (0.33, 1.04, 0.06)), ((0.57, 1.02, 0.30), (0.57, 1.04, 0.06))):
        v, f, n = buis([a, b_], 0.012, 6)
        M.spiegel("romp", v, f, n, "kunststof")

    def flank(x_, z_, d=0.0):
        ys = np.linspace(0.92, 0.1, 300)
        w = R.lees(buiten, np.stack([ys * 0 + x_, ys, ys * 0 + z_], 1))
        return ys[np.argmax(w < -d)]

    for x_ in (0.30, -0.02):
        y_ = flank(x_, 0.96)
        v, f, n = buis(
            kromme(
                [
                    (x_ - 0.055, y_ - 0.004, 0.96),
                    (x_ - 0.045, y_ + 0.016, 0.96),
                    (x_ + 0.045, y_ + 0.016, 0.96),
                    (x_ + 0.055, y_ - 0.004, 0.96),
                ],
                4,
            ),
            0.0075,
            6,
        )
        M.spiegel("romp", v, f, n, "velg")
    v, f, n = buis([(-1.55, 0, 2.28), (-1.98, 0, 2.375)], [0.135, 0.122], 26, False)
    M.bij("romp", v, f, n, "velg")
    v2, f2 = v.copy(), f[:, ::-1]
    c = np.array([-1.75, 0, 2.32])
    M.bij("romp", c + (v2 - c) * [1, 0.93, 0.93], f2, -n, "metaal", ao=0.35)
    v, f, n = draai([(0.0, 0.0), (0.12, 0.0)][::-1], 20, "x")
    M.bij("romp", v * [-1, 1, 1] + [-1.80, 0, 2.335], f[:, ::-1], n * [-1, 1, 1], "kunststof", ao=0.15)
    for x_, z0, l in ((-0.62, 0.44, -0.16), (-2.9, 1.76, 0.24)):
        v, f, n = plat(rond([(x_, z0), (x_ - 0.13, z0), (x_ - 0.13, z0 + l), (x_ - 0.06, z0 + l)], 0.012, 3), 0.007)
        M.bij("romp", v, f, n, "kunststof")
    v, f, n = buis([(1.98, 0.30, 0.93), (2.22, 0.30, 0.93)], [0.016, 0.010], 8)
    M.bij("romp", v, f, n, "chroom")
    for x_, y_, z_, r_ in ((1.42, 0.0, 0.505, 0.075), (1.16, 0.0, 0.462, 0.055)):
        v, f, n = draai([(0.0, 0.030), (r_ * 0.6, 0.022), (r_, 0.0)][::-1], 18, "z")
        M.bij(
            "romp",
            (v * [1, 1, -1]) @ kantel(-0.5) + [x_, y_, z_],
            f[:, ::-1],
            (n * [1, 1, -1]) @ kantel(-0.5),
            "koplamp",
        )
        v, f, n = draai([(r_ + 0.012, -0.06), (r_ + 0.012, 0.004), (r_, 0.006), (r_, -0.05)], 18, "z")
        M.bij(
            "romp",
            (v * [1, 1, -1]) @ kantel(-0.5) + [x_, y_, z_],
            f[:, ::-1],
            (n * [1, 1, -1]) @ kantel(-0.5),
            "chroom",
        )
    # lichten: rood links, groen rechts, wit achter, rood zwaailicht boven op de staart
    for y_, k in ((1.128, "rood"), (-1.128, "groen")):
        v, f, n = draai([(0, 0.030), (0.016, 0.022), (0.022, 0.0), (0.016, -0.022), (0, -0.030)][::-1], 10, "x")
        M.bij("romp", v + [-4.62, y_, 1.735], f, n, k)
    for c, k, r_ in (((-7.03, 0, 2.86), "wit", 0.022), ((-5.35, 0, 2.02), "zwaai", 0.036)):
        v, f, n = draai([(0, r_ * 1.4), (r_ * 0.7, r_), (r_, 0.0), (r_, -r_ * 1.2)][::-1], 12, "z")
        M.bij("romp", v + c, f, n, k)

    # ---- mast en rotorkop ----
    v, f, n = draai([(0.105, 2.36), (0.098, 2.45), (0.062, 2.47), (0.055, 2.60), (0.055, 2.80)], 20, "z")
    M.bij("romp", v + [MAST[0], 0, 0], f, n, "velg")
    v, f, n = draai([(0.060, 2.535), (0.165, 2.535), (0.170, 2.548), (0.165, 2.562), (0.060, 2.562)], 24, "z")
    M.bij("romp", v + [MAST[0], 0, 0], f, n, "metaal")
    for w in np.arange(3) * 2 * np.pi / 3 + 0.4:
        a = np.array([np.cos(w), np.sin(w), 0])
        v, f, n = buis([a * 0.155 + [MAST[0], 0, 2.55], a * 0.215 + [MAST[0], 0, 2.76]], 0.009, 6)
        M.bij("rotor", v - [MAST[0], 0, MAST[1]], f, n, "velg")
    # draaiende kop: oorsprong in het hart, as = z
    v, f, n = draai(
        [(0, 0.125), (0.060, 0.115), (0.105, 0.070), (0.115, 0.020), (0.105, -0.035), (0.055, -0.045)][::-1], 24, "z"
    )
    M.bij("kop", v, f, n, "kunststof")
    for i in range(3):
        w = i * 2 * np.pi / 3
        c, s_ = np.cos(w), np.sin(w)
        Q = np.array([[c, s_, 0], [-s_, c, 0], [0, 0, 1]])
        arm = plat(
            rond(
                [
                    (0.05, -0.085),
                    (0.05, 0.085),
                    (0.34, 0.062),
                    (0.60, 0.070),
                    (0.72, 0.070),
                    (0.72, -0.070),
                    (0.60, -0.070),
                    (0.34, -0.062),
                ],
                0.02,
                3,
            ),
            0.028,
            "z",
        )
        M.bij("rotor", arm[0] @ Q, arm[1], arm[2] @ Q, "metaal")
        for y_ in (-0.045, 0.045):
            v, f, n = draai([(0, 0.05), (0.014, 0.048), (0.018, 0.0)][::-1], 8, "z")
            M.bij("rotor", (v + [0.62, y_, 0]) @ Q, f, n @ Q, "chroom")
        # blad: vleugelprofiel met verdraaiing, hangt licht door
        L = np.array([0.66, 0.85, 1.15, 2.0, 3.0, 4.0, 4.75, 4.97, STRAAL])
        kd = np.array([0.10, 0.20, 0.300, 0.300, 0.300, 0.300, 0.300, 0.270, 0.200])
        u = np.array([0, 0.012, 0.05, 0.13, 0.28, 0.5, 0.75, 1.0])
        t = 0.6 * (0.2969 * np.sqrt(u) - 0.126 * u - 0.3516 * u**2 + 0.2843 * u**3 - 0.1036 * u**4)
        pr = np.vstack([np.column_stack([u, t]), np.column_stack([u, -t])[::-1][1:-1]])
        W = []
        for l_, c_ in zip(L, kd):
            tw = 0.16 - 0.035 * l_
            px, pz = (0.27 - pr[:, 0]) * c_, pr[:, 1] * c_
            zak = -0.012 * (l_ - 0.6) ** 1.75 * 0.62 + 0.015
            W.append(
                np.column_stack(
                    [
                        np.full(len(pr), l_ + 0.08 * (l_ > 4.9) * pr[:, 0] * 0),
                        px * np.cos(tw) - pz * np.sin(tw),
                        px * np.sin(tw) + pz * np.cos(tw) + zak,
                    ]
                )
            )
        W = np.array(W)
        n_ = W.shape[1]
        P1 = (np.roll(W, -1, 1) - np.roll(W, 1, 1)).reshape(-1, 3)
        P2 = np.gradient(W, axis=0).reshape(-1, 3)
        nb = np.cross(P1, P2)
        nb /= np.linalg.norm(nb, axis=1, keepdims=True) + 1e-12
        T_ = []
        for a in range(len(L) - 1):
            for b_ in range(n_):
                p, q_ = a * n_ + b_, a * n_ + (b_ + 1) % n_
                T_ += [(p, q_, q_ + n_), (p, q_ + n_, p + n_)]
        T_ += [(len(L) * n_ - n_, len(L) * n_ - n_ + b_, len(L) * n_ - n_ + b_ + 1) for b_ in range(1, n_ - 1)]
        T_ = np.array(T_)
        Vb = W.reshape(-1, 3)
        e = np.cross(Vb[T_[:, 1]] - Vb[T_[:, 0]], Vb[T_[:, 2]] - Vb[T_[:, 0]])
        if (e * nb[T_[:, 0]]).sum() < 0:
            T_ = T_[:, ::-1]
        if (nb[:, 2] * (Vb[:, 2] - np.repeat(W.mean(1)[:, 2], n_))).sum() < 0:
            nb, T_ = -nb, T_[:, ::-1]
        # witte bladpunten
        M.bij("rotor", Vb @ Q, T_, nb @ Q, "kunststof", "lak2", vlak=np.abs(4.62 - Vb[:, 0]) - 0.16)
    # staartrotor: oorsprong in het hart, as = y
    v, f, n = draai([(0, 0.075), (0.050, 0.070), (0.085, 0.045), (0.095, 0.0), (0.095, -0.05)][::-1], 20)
    M.bij("staart", v, f, n, "kunststof")
    for i in range(8):
        w = i * 2 * np.pi / 8
        a, t, o = np.array([np.cos(w), 0, np.sin(w)]), np.array([-np.sin(w), 0, np.cos(w)]), np.array([0, 1.0, 0])
        Vb, T_, Nb = [], [], []
        for s_ in (1, -1):
            k_ = len(Vb)
            for l_, tw, c_ in ((0.08, 0.75, 0.034), (0.26, 0.55, 0.043), (0.465, 0.38, 0.043)):
                d = t * np.cos(tw) + o * np.sin(tw)
                nn = -t * np.sin(tw) + o * np.cos(tw)
                Vb += [a * l_ - d * c_ + nn * 0.004 * s_, a * l_ + d * c_ + nn * 0.004 * s_]
                Nb += [nn * s_, nn * s_]
            for j in range(2):
                q_ = [(k_ + j * 2, k_ + j * 2 + 1, k_ + j * 2 + 3), (k_ + j * 2, k_ + j * 2 + 3, k_ + j * 2 + 2)]
                T_ += [p[::-s_] for p in q_]
        Vb, Nb, T_ = np.array(Vb), np.array(Nb), np.array(T_)
        e = np.cross(Vb[T_[:, 1]] - Vb[T_[:, 0]], Vb[T_[:, 2]] - Vb[T_[:, 0]])
        fl = (e * Nb[T_[:, 0]]).sum(1) < 0
        T_[fl] = T_[fl][:, ::-1]
        M.bij("staart", Vb, T_, Nb, "velg")
    print("onderdelen", round(time.time() - t0, 1))

    # ---- cabine ----
    R2 = Rooster((-1.06, 0, 0.56), (1.96, 0.82, 2.02), hb)
    X, Y, Z = R2.x, R2.y, R2.z
    kast = (
        R.lees(buiten, np.stack([np.broadcast_to(a, R2.n).ravel() for a in (X, Y, Z)], 1))
        .reshape(R2.n)
        .astype(np.float32)
        + 0.036
    )

    def db(c, a, r, hoek):
        ca, sa = np.cos(hoek), np.sin(hoek)
        u, w = (X - c[0]) * ca + (Z - c[2]) * sa, -(X - c[0]) * sa + (Z - c[2]) * ca
        q = [np.abs(u) - (a[0] - r), np.abs(Y - c[1]) - (a[1] - r), np.abs(w) - (a[2] - r)]
        return np.sqrt(m(q[0], 0) ** 2 + m(q[1], 0) ** 2 + m(q[2], 0) ** 2) + np.minimum(m(m(q[0], q[1]), q[2]), 0) - r

    vloer = m(Z - 0.665, 1.0 * m(X - 1.62, -9))
    # console: smalle voet, breed bord met een zonnekap
    voet = smax(
        np.abs(Y) - 0.135,
        R2.vlak(rond([(1.50, 0.62), (1.42, 1.10), (1.12, 1.12), (0.98, 0.86), (0.62, 0.80), (0.60, 0.62)], 0.05), "xz"),
        0.03,
    )
    bord = smax(
        np.abs(Y) - 0.50 + 0.18 * np.clip((X - 1.2) / 0.4, 0, 1),
        R2.vlak(
            rond(
                [
                    (1.52, 1.215),
                    (1.30, 1.285),
                    (1.075, 1.300),
                    (1.050, 1.275),
                    (1.105, 1.255),
                    (1.150, 1.030),
                    (1.45, 0.99),
                ],
                [0.05, 0.1, 0.02, 0.01, 0.02, 0.05, 0.05],
            ),
            "xz",
        ),
        0.035,
    )
    console = smin(voet, bord, 0.04)
    stoelen = []
    for x_, y_ in ((0.36, 0.36), (-0.66, 0.27)):
        b_ = 0.215 if x_ > 0 else 0.255
        zit = db((x_, y_, 0.985), (0.245, b_, 0.060), 0.050, 0.10)
        bak = db((x_ - 0.02, y_, 0.83), (0.20, b_ - 0.03, 0.15), 0.03, 0.0)
        rug = db((x_ - 0.325, y_, 1.330), (0.050, b_ - 0.005, 0.330), 0.045, 0.16)
        hoofd = smin(
            db((x_ - 0.425, y_, 1.760), (0.040, 0.115, 0.075), 0.035, 0.12),
            db((x_ - 0.40, y_, 1.66), (0.018, 0.045, 0.08), 0.015, 0.14),
            0.02,
        )
        stoelen.append(smin(smin(zit, rug, 0.03), hoofd, 0.02))
        stoelen.append(bak)
    achter = m(-0.985 - X, X + 0.955)
    bin_ = [vloer, console, np.minimum(stoelen[0], stoelen[2]), np.minimum(stoelen[1], stoelen[3])]
    bin_ = [np.broadcast_to(q, R2.n) for q in bin_]
    alles_ = np.minimum.reduce(bin_)
    f_ = m(alles_, kast)
    v, f = heel(*huid(R2, np.ascontiguousarray(f_, np.float32), 4600))
    n = norm(R2, gaussian_filter(f_, 0.7), v)
    q = np.stack([R2.lees(np.ascontiguousarray(np.broadcast_to(a, R2.n), np.float32), v) for a in bin_])
    i = q.argmin(0)
    mt = np.array([MAT["tapijt"], MAT["stof"], MAT["leer"], MAT["kunststof"]])[i]
    # stiknaden over de stoelen
    yb = np.where(v[:, 0] > -0.05, 0.36, 0.27)
    M.bij("binnen", v, f, n, mt, naad=np.where(mt == MAT["leer"], np.abs(np.abs(v[:, 1]) - yb) - 0.135, 1.0))
    # schakelaars aan het plafond, tussen de dakruiten
    v, f, n = plat(rond([(0.64, -0.066), (0.64, 0.066), (0.32, 0.066), (0.32, -0.066)], 0.015, 3), 0.014, "z", 1.972)
    M.bij("binnen", v, f, n, "stof")
    for i in range(12):
        v, f, n = buis([(0, 0, 0), (0.006, 0, -0.022)], [0.0045, 0.0035], 6)
        M.bij(
            "binnen",
            v + [0.60 - (i // 3) * 0.075, (i % 3 - 1) * 0.036, 1.958],
            f,
            n,
            "rood" if i == 4 else "velg",
            ao=0.6,
        )
    # schermen, knoppen, stuurknuppels, hendel, pedalen
    for c, b_, h_, hk, uv in (
        ((1.112, -0.205, 1.150), 0.140, 0.088, 0.30, (0, 0, 0.5, 1)),
        ((1.112, 0.115, 1.150), 0.140, 0.088, 0.30, (0.5, 0, 1, 1)),
    ):
        u, w = np.array([0, -b_, 0]), np.array([np.sin(hk), 0, np.cos(hk)]) * h_
        c = np.array(c)
        nn = np.array([-np.cos(hk), 0, np.sin(hk)])
        for e_, mm, o_ in ((1.10, "pianolak", 0.0), (1.0, "scherm", 0.004)):
            v = np.array([c - u * e_ - w * e_, c + u * e_ - w * e_, c + u * e_ + w * e_, c - u * e_ + w * e_]) + nn * o_
            M.bij(
                "binnen",
                v,
                np.array([[0, 1, 2], [0, 2, 3]]),
                np.tile(nn, (4, 1)),
                mm,
                uv=np.array([(uv[0], uv[1]), (uv[2], uv[1]), (uv[2], uv[3]), (uv[0], uv[3])]),
            )
    for i in range(8):
        v, f, n = draai([(0, 0.014), (0.009, 0.013), (0.011, 0.0)][::-1], 10, "x")
        M.bij(
            "binnen",
            v * [-1, 1, 1] + [1.03 - (i // 4) * 0.12, (i % 4 - 1.5) * 0.058, 0.895 - (i // 4) * 0.02],
            f[:, ::-1],
            n * [-1, 1, 1],
            "velg" if i % 3 else "rood",
        )
    for y_ in (0.36, -0.36):
        v, f, n = buis(
            kromme([(0.86, 0, 0.0), (0.84, 0, 0.16), (0.78, 0, 0.30), (0.745, 0, 0.42)], 5) + [0, 0, 0],
            np.linspace(0.014, 0.012, 16),
            8,
        )
        M.bij("knuppel", v - [0.86, 0, 0], f, n, "metaal")
        break
    v, f, n = buis(kromme([(-0.115, 0, 0.415), (-0.110, 0, 0.47), (-0.095, 0, 0.525)], 4), 0.021, 10)
    M.bij("knuppel", v, f, n, "kunststof")
    for y_ in (0.105, -0.615):
        v, f, n = buis([(0.20, y_, 0.80), (0.56, y_, 0.965)], 0.013, 8)
        M.bij("binnen", v, f, n, "metaal")
        v, f, n = buis([(0.56, y_, 0.965), (0.69, y_, 1.025)], 0.021, 10)
        M.bij("binnen", v, f, n, "kunststof")
    for y_ in (0.26, 0.46, -0.26, -0.46):
        v, f, n = plat(
            rond([(y_ - 0.045, 0.72), (y_ + 0.045, 0.72), (y_ + 0.04, 0.86), (y_ - 0.04, 0.86)], 0.015, 3),
            0.008,
            "x",
            1.47,
        )
        M.bij("binnen", v, f, n, "velg")

    # ---- contactschaduw ----
    ii = np.stack([np.broadcast_to(c_, R.n).ravel() for c_ in (R.x, R.y, R.z)], 1)
    kk = (ii[:, 0] > -1.03) & (ii[:, 0] < 1.9) & (ii[:, 1] < 0.80) & (ii[:, 2] > 0.58) & (ii[:, 2] < 1.99)
    b_ = np.full(len(ii), 1e3, np.float32)
    b_[kk] = R2.lees(np.ascontiguousarray(f_, np.float32), ii[kk])
    alles = np.ascontiguousarray(np.minimum(g, b_.reshape(R.n)), np.float32)
    for d in ("romp", "binnen"):
        for w in M.delen[d]:
            a = zicht(R, alles, w["V"], w["N"], 80, 2.5)
            q = R.lees(buiten, w["V"]) < -0.02
            q &= (w["V"][:, 0] > -1.05) & (w["V"][:, 2] < 2.0) & (w["V"][:, 0] < 1.95) & (np.abs(w["V"][:, 1]) < 0.9)
            a = np.where(q, 0.12 + 0.88 * a, a)
            w["ao"] = np.minimum(a, w["ao"]) if w["ao"].max() < 0.99 else a
    qs = ringdeel
    qs["ao"] = zicht(Rs, s_veld(s, Rs), qs["V"], qs["N"], 80, 1.2)
    for w in M.delen["knuppel"]:
        w["ao"] = np.full(len(w["V"]), 0.45)
    print("klaar", round(time.time() - t0, 1))
    return M


s_veld = lambda s, R: np.ascontiguousarray(np.broadcast_to(s, R.n), np.float32)


def kantel(a):
    c, s = np.cos(a), np.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


EXTRA = dict(
    mast=[MAST[0], 0, MAST[1]],
    straal=STRAAL,
    vin=[VIN[0], 0, VIN[1]],
    oog=OOG,
    knuppels=[[0.86, 0.36, 0.665], [0.86, -0.36, 0.665]],
)

if __name__ == "__main__":
    M = bouw(*((0.018, 0.02) if "snel" in sys.argv else ()))
    M.schrijf("helikopter", EXTRA)
