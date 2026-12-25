"""De sportwagen: een eigen ontwerp zonder merk. Lange motorkap, cabine naar achteren, aflopende daklijn.

python bouw/sportwagen.py       maakt public/data/sportwagen.bin en sportwagen.json
python bouw/sportwagen.py snel  hetzelfde, grover, om snel iets te proberen

x = vooruit, y = links, z = omhoog, meters. De assen liggen op x = 1.36 en -1.30, het wegdek op z = 0.
"""

import sys
import time

from voertuig import *

WX = (1.36, -1.30)  # assen
WR = 0.350  # bandstraal

# ---- lijnen van de carrosserie ----
B = lijn(
    (2.4, 0.86),
    (2.1, 0.875),
    (1.75, 0.915),
    (1.36, 0.938),
    (0.95, 0.925),
    (0.45, 0.896),
    (0.0, 0.888),
    (-0.5, 0.908),
    (-0.95, 0.948),
    (-1.3, 0.966),
    (-1.7, 0.950),
    (-2.05, 0.905),
    (-2.35, 0.85),
)
KAM = lijn(
    (2.4, 0.56),
    (2.15, 0.640),
    (1.8, 0.745),
    (1.36, 0.822),
    (0.95, 0.838),
    (0.45, 0.850),
    (0.0, 0.862),
    (-0.5, 0.880),
    (-0.95, 0.918),
    (-1.3, 0.940),
    (-1.7, 0.925),
    (-2.05, 0.885),
    (-2.35, 0.845),
)
DEK = lijn(
    (2.4, 0.585),
    (2.15, 0.655),
    (1.8, 0.742),
    (1.36, 0.812),
    (0.95, 0.860),
    (0.60, 0.892),
    (0.0, 0.915),
    (-0.95, 0.930),
    (-1.5, 0.930),
    (-2.05, 0.895),
    (-2.35, 0.86),
)
BULT = trap((2.15, 0), (1.75, 0.55), (1.30, 1), (0.95, 0.9), (0.60, 0))
BUIK = lijn((2.4, 0.20), (1.9, 0.165), (1.0, 0.150), (-1.0, 0.150), (-1.8, 0.185), (-2.35, 0.30))


def romp(x):
    b, k, d, u = float(B(x)), float(KAM(x)), float(DEK(x)), float(BUIK(x))
    bult = 0.030 * float(BULT(x))  # lange welving op de motorkap
    P = [
        (0, d + bult),
        (0.30 * b, d - 0.004 + bult),
        (0.56 * b, d * 0.35 + k * 0.65 - 0.012),
        (0.76 * b, k + 0.012),
        (0.90 * b, k - 0.018),
        (0.995 * b, k - 0.110),
        (1.012 * b, k - 0.250),
        (1.000 * b, 0.440),
        (0.975 * b, 0.330),
        (0.955 * b, 0.235),
        (0.900 * b, u + 0.018),
        (0.700 * b, u),
        (0.350 * b, u),
        (0, u),
    ]
    return bspline(spiegel(P), 6)


# bovenaanzicht en zijaanzicht ronden de neus en de achterkant af
PLAT = bspline(
    [
        (2.285, 0.0),
        (2.275, 0.30),
        (2.215, 0.58),
        (2.07, 0.80),
        (1.80, 0.955),
        (1.2, 1.06),
        (-1.2, 1.08),
        (-1.85, 0.99),
        (-2.13, 0.84),
        (-2.235, 0.60),
        (-2.262, 0.30),
        (-2.268, 0.0),
        (-2.262, -0.30),
        (-2.235, -0.60),
        (-2.13, -0.84),
        (-1.85, -0.99),
        (-1.2, -1.08),
        (1.2, -1.06),
        (1.80, -0.955),
        (2.07, -0.80),
        (2.215, -0.58),
        (2.275, -0.30),
    ],
    8,
)
ZIJ = bspline(
    [
        (2.20, 0.640),
        (2.285, 0.565),
        (2.300, 0.46),
        (2.285, 0.34),
        (2.245, 0.225),
        (2.14, 0.165),
        (1.6, 0.10),
        (-1.5, 0.10),
        (-1.98, 0.215),
        (-2.14, 0.33),
        (-2.205, 0.47),
        (-2.215, 0.62),
        (-2.245, 0.76),
        (-2.300, 0.905),
        (-2.255, 0.958),
        (-2.10, 0.965),
        (-1.0, 1.1),
        (0.8, 1.06),
        (1.6, 0.87),
        (2.00, 0.735),
    ],
    8,
)


# ---- de cabine ----
def kap(x):
    t = float(DAK(x))
    P = [
        (0, t),
        (0.22, t - 0.002),
        (0.42, t - 0.018),
        (0.545, t - 0.060),
        (0.625, t - 0.150),
        (0.712, t * 0.45 + 0.88 * 0.55),
        (0.790, 0.880),
        (0.835, 0.80),
        (0.80, 0.66),
        (0.4, 0.60),
        (0, 0.60),
    ]
    return bspline(spiegel(P), 6)


DAK = lijn((0.95, 1.262), (0.2, 1.266), (-0.25, 1.272), (-0.55, 1.272), (-1.0, 1.262), (-2.3, 1.255))
ZKAP = bspline(
    [
        (0.80, 0.80),
        (0.655, 0.905),
        (0.30, 1.085),
        (-0.02, 1.225),
        (-0.22, 1.272),
        (-0.55, 1.292),
        (-0.92, 1.266),
        (-1.32, 1.170),
        (-1.72, 1.030),
        (-2.02, 0.918),
        (-2.25, 0.80),
        (-2.2, 0.6),
        (0.8, 0.6),
    ],
    8,
)


VOUW = lijn((1.1, 0.640), (0.5, 0.672), (-0.3, 0.722), (-1.0, 0.782))
VOUW_D = trap((0.96, 0), (0.45, 0.017), (-0.45, 0.017), (-0.98, 0))


def velden(h):
    R = Rooster((-2.36, 0, 0.0), (2.36, 1.14, 1.36), h)
    r = recht(R.loft(romp), h)
    r = smax(smax(r, R.vlak(PLAT, "xy"), 0.09), R.vlak(ZIJ, "xz"), 0.07)
    # voorruit en achterruit zijn ook van boven gezien gebogen
    k = recht(R.loft(kap), h)
    G2 = R.vlak(ZKAP, "xz")
    k2 = np.empty(R.n, np.float32)
    X = R.x.ravel()
    for j, y in enumerate(R.y.ravel()):
        a = np.interp(np.where(X > -0.4, X + 0.34 * y * y, X - 0.22 * y * y), X, np.arange(R.n[0]))
        i = np.clip(a.astype(int), 0, R.n[0] - 2)
        w = (a - i)[:, None]
        k2[:, j] = G2[i, 0] * (1 - w) + G2[i + 1, 0] * w
    k = smax(k, k2, 0.035)
    # scherpe vouw over de flank: daaronder springt het plaatwerk een beetje terug
    d = R.z - np.array([float(VOUW(x)) for x in R.x.ravel()], np.float32).reshape(R.x.shape)
    diep = np.array([float(VOUW_D(x)) for x in R.x.ravel()], np.float32).reshape(R.x.shape)
    r = r + diep * 0.5 * (1 - np.tanh(d / 0.006)) * np.exp(np.minimum(d, 0) / 0.11) * (R.y > 0.6)
    g = smin(r, k, 0.030)
    # holle flank tussen de wielen
    g = smax(g, -bol(R, (0.10, 1.055, 0.50), (1.02, 0.150, 0.185)), 0.07)
    # wielkasten met een uitgeklopte rand
    for xw, ra in zip(WX, RA):
        q = np.sqrt((R.x - xw) ** 2 + (R.z - WR) ** 2)
        rand = np.maximum(np.abs(q - ra - 0.020) - 0.016, np.abs(R.y - float(B(xw)) + 0.012) - 0.026)
        rand = smax(rand, 0.34 - R.z, 0.06)
        g = smin(g, rand, 0.034)
    return R, g.astype(np.float32)


RA = (0.386, 0.392)
# ---- ruiten, naden en lampen als omtrek in een aanzicht ----
RUIT_V = rond(
    [(-0.668, 0.918), (0.668, 0.918), (0.452, 1.36), (-0.452, 1.36)], [0.035, 0.035, 0.01, 0.01]
)  # yz; de dakrand is een vlak bij x = 0
RUIT_Z = rond(
    [
        (0.420, 0.930),
        (-0.035, 1.140),
        (-0.24, 1.210),
        (-0.60, 1.214),
        (-1.02, 1.128),
        (-1.335, 1.010),
        (-1.28, 0.972),
        (-0.40, 0.946),
    ],
    [0.02, 0.12, 0.10, 0.12, 0.2, 0.02, 0.03, 0.3],
)  # xz
RUIT_A = rond([(-1.02, -0.50), (-1.02, 0.50), (-1.80, 0.585), (-1.80, -0.585)], 0.06)  # xy
DEUR = rond(
    [
        (0.565, 0.262),
        (0.675, 0.50),
        (0.625, 0.80),
        (0.555, 0.925),
        (-0.585, 0.955),
        (-0.690, 0.70),
        (-0.60, 0.40),
        (-0.50, 0.262),
    ],
    [0.05, 0.3, 0.2, 0.02, 0.02, 0.2, 0.15, 0.05],
)
PANEEL = rond(
    [(0.44, 0.40), (0.40, 0.80), (-0.53, 0.845), (-0.60, 0.70), (-0.50, 0.40)], [0.1, 0.05, 0.05, 0.1, 0.1]
)  # xz, binnenkant van de deur
KLEP = rond(
    [
        (2.03, -0.40),
        (2.03, 0.40),
        (1.87, 0.625),
        (1.30, 0.672),
        (0.84, 0.690),
        (0.715, 0.60),
        (0.80, 0.0),
        (0.715, -0.60),
        (0.84, -0.690),
        (1.30, -0.672),
        (1.87, -0.625),
    ],
    [0.2, 0.2, 0.15, 0.3, 0.06, 0.06, 0.5, 0.06, 0.06, 0.3, 0.15],
)
BAK = rond([(-1.86, -0.60), (-1.86, 0.60), (-2.06, 0.70), (-2.40, 0.70), (-2.40, -0.70), (-2.06, -0.70)], 0.05)
LAMP = rond(
    [
        (0.468, 0.555),
        (0.60, 0.612),
        (0.78, 0.664),
        (0.900, 0.700),
        (0.898, 0.652),
        (0.80, 0.598),
        (0.64, 0.550),
        (0.50, 0.522),
    ],
    [0.02, 0.2, 0.2, 0.012, 0.02, 0.2, 0.2, 0.02],
)  # yz
MOND = rond([(-0.50, 0.415), (0.50, 0.415), (0.430, 0.262), (-0.430, 0.262)], 0.055)
INLAAT = rond([(0.600, 0.372), (0.790, 0.400), (0.800, 0.300), (0.640, 0.268)], 0.03)
# lichtbalk over de hele breedte
ACHTER = rond(
    [
        (-0.60, 0.764),
        (0.0, 0.764),
        (0.60, 0.782),
        (0.862, 0.796),
        (0.885, 0.760),
        (0.850, 0.722),
        (0.60, 0.716),
        (0.0, 0.720),
        (-0.60, 0.720),
    ],
    [0.02, 0.02, 0.2, 0.03, 0.03, 0.03, 0.2, 0.02, 0.02],
)
KIEUW = rond([(0.900, 0.585), (0.700, 0.560), (0.735, 0.500), (0.915, 0.490)], 0.018)  # xz, achter het voorwiel
ROOSTER = rond([(1.22, 0.275), (1.24, 0.350), (0.900, 0.480), (0.880, 0.375)], 0.016)  # xy, luchtuitlaat op de motorkap
DIFF = rond([(-0.80, 0.10), (-0.69, 0.392), (0.69, 0.392), (0.80, 0.10)], [0.02, 0.05, 0.05, 0.02])  # yz
OOG = (-0.46, 0.36, 1.075)  # ogen van de bestuurder
STUUR = (0.055, 0.36, 0.800)


def aankleding(M, R, buiten):
    """splitter, zijskirts, spoiler en vinnen onder de achterkant, van koolstofvezel"""
    P = PLAT[(PLAT[:, 0] > 1.80)]
    P = P[np.argsort(P[:, 1])] * [1, 1.005] + [0.020, 0]
    P = np.vstack([P, [[1.80, P[-1, 1]], [1.80, P[0, 1]]]])
    M.bij("romp", *plat(P, 0.011, "z", 0.170), "koolstof")
    P = rond([(0.93, 0.70), (0.93, 0.868), (0.70, 0.905), (-0.70, 0.925), (-0.87, 0.915), (-0.87, 0.70)], 0.03)
    M.spiegel("romp", *plat(P, 0.016, "z", 0.180), "koolstof")
    # opstaand randje aan het eind van de skirts, vlak voor het achterwiel
    M.spiegel("romp", *plat([(-0.62, 0.17), (-0.87, 0.17), (-0.87, 0.245)], 0.005, "y", 0.905), "koolstof")
    # spoiler op de achterklep, volgt de klep over de breedte
    Rs = Rooster((-2.46, 0, 0.78), (-1.92, 0.90, 1.08), 0.005)
    zs = np.linspace(1.05, 0.6, 400)
    top = np.array(
        [zs[np.argmax(R.lees(buiten, np.stack([zs * 0 - 2.13, zs * 0 + y, zs], 1)) < 0)] for y in Rs.y.ravel()],
        np.float32,
    ).reshape(Rs.y.shape)
    top = gaussian_filter(top, (0, 6, 0))
    ca, sa = np.cos(0.34), np.sin(0.34)
    X, Z = Rs.x + 2.185 - 0.17 * Rs.y**2, Rs.z - top - 0.022
    sp = smax(np.abs(-X * ca + Z * sa) - 0.088, np.abs(X * sa + Z * ca) - 0.007, 0.007)
    sp = np.ascontiguousarray(smax(sp, np.abs(Rs.y) - 0.735, 0.012).astype(np.float32))
    v, f = heel(*huid(Rs, sp, 700))
    M.bij("romp", v, f, norm(Rs, sp, v), "koolstof")
    P = [(-1.70, 0.170), (-2.20, 0.262), (-2.235, 0.300), (-2.235, 0.335), (-2.10, 0.335), (-1.70, 0.24)]
    M.bij("romp", *plat(np.array(P) + [0.03, 0.012], 0.61, "y", 0.0), "koolstof", ao=0.35)
    # deurgreep: een smalle strip die net uit de deur steekt
    xs, ys = np.linspace(-0.345, -0.545, 12), np.linspace(1.0, 0.7, 500)
    P = []
    for x in xs:
        z = 0.812 - 0.035 * (x + 0.445)
        P.append([x, ys[np.argmax(R.lees(buiten, np.stack([ys * 0 + x, ys, ys * 0 + z], 1)) < 0)], z])
    r = 0.0105 * np.sqrt(np.clip(1 - (np.linspace(-1, 1, 12) * 0.97) ** 4, 0.05, 1))
    M.spiegel("romp", *buis(P, r, 8), "chroom")
    # lamellen in de luchtuitlaten op de motorkap
    zs = np.linspace(1.0, 0.7, 400)
    for x in (0.95, 1.02, 1.09, 1.16):
        P = []
        for y in np.linspace(-0.055, 0.055, 5) + 0.425 - 0.37 * (x - 0.89):
            z = zs[np.argmax(R.lees(buiten, np.stack([zs * 0 + x, zs * 0 + y, zs], 1)) < -0.010)]
            P.append([x, y, z])
        M.spiegel("romp", *buis(P, 0.006, 5), "pianolak")
    for y in (0.0, 0.26, 0.52):
        v, f, n = plat([(-1.95, 0.165), (-2.25, 0.190), (-2.255, 0.300), (-1.95, 0.225)], 0.006, "y", y)
        if y:
            M.spiegel("romp", v, f, n, "koolstof")
        else:
            M.bij("romp", v, f, n, "koolstof")


def draaiop(v, n, plek, as_, op=(0, 0, 1)):
    """een onderdeel dat langs z is gemaakt, met die z langs as_ op zijn plek zetten"""
    w = np.array(as_, float) / np.linalg.norm(as_)
    u = np.cross(op if abs(np.dot(w, op)) < 0.95 else (1, 0, 0), w)
    u /= np.linalg.norm(u)
    Q = np.stack([u, np.cross(w, u), w])
    return v @ Q + plek, n @ Q


def cabine(M, R2, f_, kast):
    """knoppen, luchtroosters, pedalen, matten en luidsprekers"""

    def straal(p, r, G=f_, ver=0.6):
        """waar een lijn vanaf p in richting r het interieur raakt, en hoe het vlak daar staat"""
        p, r = np.array(p, float), np.array(r, float)
        t = np.linspace(0, ver, 1200)
        q = p + t[:, None] * r
        G = np.ascontiguousarray(G.astype(np.float32))
        raak = R2.lees(G, q * [1, np.sign(p[1]) or 1, 1]) < 0
        assert raak.any(), (p, r)
        h = q[np.argmax(raak)]
        e = 0.012
        d = np.array([h + e * a for a in np.eye(3)] + [h - e * a for a in np.eye(3)]) * [1, np.sign(p[1]) or 1, 1]
        d = R2.lees(G, d)
        n = d[:3] - d[3:]
        n[1] *= np.sign(p[1]) or 1
        return h, n / np.linalg.norm(n)

    def zet(naam, deel, plek, as_, mat, **k):
        v, f, n = deel
        v, n = draaiop(v, n, plek, as_)
        M.bij(naam, v, f, n, mat, **k)

    knop = lambda r, h, m=14: draai([(0, h), (r * 0.86, h), (r, h * 0.8), (r, -0.004)][::-1], m, "z")
    ring = lambda r, d, m=22: buis(
        [(np.cos(a) * r, np.sin(a) * r, 0) for a in np.linspace(0, 2 * np.pi, m)], d, 5, False
    )
    schijf = lambda r, m=20: draai([(0, 0.0), (r * 0.5, 0.0), (r, 0.0)][::-1], m, "z")

    # ronde luchtroosters met lamellen, twee bij de deuren en twee in het midden
    for y in (0.665, -0.665, -0.185, -0.275):
        h, n = straal((-0.10, y, 0.838), (1, 0, 0))
        h = h + n * 0.003
        zet("binnen", schijf(0.034), h, n, "rubber", ao=0.4)
        zet("binnen", ring(0.036, 0.0045), h + n * 0.002, n, "chroom")
        for k in (-0.021, -0.007, 0.007, 0.021):
            b = np.sqrt(0.034**2 - k**2)
            zet("binnen", buis([(-b, k, 0.003), (b, k, 0.003)], 0.0024, 5), h, n, "pianolak")
        zet("binnen", knop(0.006, 0.009, 10), h, n, "metaal")
    # middenconsole: twee draaiknoppen, een rij tuimelschakelaars en een rode startknop
    for y in (-0.056, 0.056):
        h, n = straal((0.115, y, 0.72), (0, 0, -1))
        zet("binnen", knop(0.021, 0.020, 22), h, n, "metaal")
        zet("binnen", ring(0.0245, 0.002, 24), h + n * 0.001, n, "chroom")
        zet("binnen", buis([(0, 0.006, 0.0205), (0, 0.018, 0.0205)], 0.0014, 5), h, n, "wit")
    for y in np.linspace(-0.066, 0.066, 5):
        h, n = straal((0.055, y, 0.72), (0, 0, -1))
        zet("binnen", ring(0.0085, 0.0018, 14), h + n * 0.001, n, "chroom")
        zet("binnen", buis([(0, 0, 0), (0, 0.004, 0.018)], 0.0034, 7), h, n, "metaal")
    h, n = straal((-0.005, 0, 0.72), (0, 0, -1))
    zet("binnen", ring(0.0205, 0.003, 26), h + n * 0.001, n, "chroom")
    zet("binnen", knop(0.017, 0.006, 22), h, n, "remklauw")
    # leren hoes onder de pook, en een bekerhouder
    h, n = straal((-0.16, 0, 0.72), (0, 0, -1))
    P = [
        (0.050, -0.002),
        (0.046, 0.006),
        (0.036, 0.012),
        (0.033, 0.020),
        (0.022, 0.027),
        (0.019, 0.036),
        (0.009, 0.046),
    ]
    zet("binnen", draai(P, 24, "z"), h, (0, 0, 1), "leer")
    zet("binnen", ring(0.050, 0.003), h + [0, 0, 0.001], n, "chroom")
    for x in (-0.36, -0.46):
        h, n = straal((x, 0, 0.72), (0, 0, -1))
        zet("binnen", schijf(0.036), h + n * 0.002, n, "rubber", ao=0.25)
        zet("binnen", ring(0.038, 0.0035), h + n * 0.002, n, "chroom")
    # pedalen van metaal met rubber ribben, aan een arm; links een steun voor je voet
    for y, b, hg, x in ((0.262, 0.026, 0.062, 0.455), (0.365, 0.040, 0.038, 0.435), (0.500, 0.036, 0.070, 0.500)):
        c, as_ = np.array([x, y, 0.345]), np.array([-0.80, 0, 0.60])
        P = rond([(-b, -hg), (b, -hg), (b, hg), (-b, hg)], 0.012, 4)
        zet("binnen", plat(P, 0.004, "z"), c, as_, "metaal", ao=0.9)
        for k in np.linspace(-hg * 0.7, hg * 0.7, 5 if hg > 0.05 else 3):
            zet("binnen", buis([(-b * 0.72, k, 0.005), (b * 0.72, k, 0.005)], 0.0034, 6), c, as_, "rubber")
        M.bij("binnen", *buis([c + [0.004, 0, 0], c + [0.05, 0, 0.08], c + [0.10, 0, 0.22]], 0.008, 7), "kunststof")
    # matten op de vloer, met een biesje
    nx, ny = 12, 12
    xs, ys = np.linspace(0.06, 0.40, nx), np.linspace(0.185, 0.555, ny)
    P = np.array([[straal((x, y, 0.45), (0, 0, -1), -kast)[0] for y in ys] for x in xs])
    P[..., 2] = gaussian_filter(P[..., 2], 1.2) + 0.022
    i = np.arange(nx * ny).reshape(nx, ny)
    a, b, c, d = (q.ravel() for q in (i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]))
    n = np.cross(np.gradient(P, axis=0), np.gradient(P, axis=1)).reshape(-1, 3)
    n /= np.linalg.norm(n, axis=1)[:, None]
    M.spiegel(
        "binnen", P.reshape(-1, 3), np.vstack([np.stack([a, b, c], 1), np.stack([a, c, d], 1)]), n, "tapijt", ao=0.8
    )
    om = np.vstack([P[:, 0], P[-1, 1:], P[-2::-1, -1], P[0, -2:0:-1], P[:1, 0]])
    M.spiegel("binnen", *buis(om, 0.005, 6, False), "leer")
    # sluiting van de gordel naast elke stoel
    v, f, n = plat(rond([(-0.016, -0.045), (0.016, -0.045), (0.016, 0.045), (-0.016, 0.045)], 0.006, 3), 0.009, "y")
    M.spiegel("binnen", v + [-0.50, 0.150, 0.560], f, n, "kunststof", ao=0.9)
    v, f, n = plat(rond([(-0.011, -0.008), (0.011, -0.008), (0.011, 0.008), (-0.011, 0.008)], 0.003, 3), 0.0025, "z")
    M.spiegel("binnen", v + [-0.50, 0.150, 0.607], f, n, "remklauw", ao=0.9)
    # deur: luidspreker, trekgreep en knopjes voor de ramen
    for y in (0.6, -0.6):
        t = np.sign(y)
        h, _ = straal((0.27, y, 0.43), (0, t, 0), -kast)
        h, as_ = h - [0, t * 0.062, 0], (0, -t, 0)
        zet("binnen", schijf(0.070), h, as_, "rubber", ao=0.7)
        zet("binnen", ring(0.072, 0.005, 28), h, as_, "chroom")
        for r in (0.018, 0.034, 0.050):
            zet("binnen", ring(r, 0.002, 16), h, as_, "metaal")
        for x in (-0.03, 0.03) if t > 0 else (0.0,):
            h, n = straal((x, t * 0.79, 0.80), (0, 0, -1))
            zet("binnen", knop(0.012, 0.007, 12), h, n, "metaal")


def stuurknoppen(M):
    """flippers achter het stuur, knoppen op de spaken, een ring om de naaf en een rode streep bovenaan"""
    P = rond([(0.052, 0.020), (0.128, 0.052), (0.132, 0.088), (0.085, 0.080), (0.052, 0.045)], 0.012, 4)
    v, f, n = plat(P, 0.0035, "x", 0.046)
    M.spiegel("stuur", v, f, n, "koolstof")
    for y in (0.082, 0.104):
        for z in (0.021, 0.001):
            v, f, n = draai([(0.0085, -0.004), (0.0085, 0.0035), (0.007, 0.005), (0, 0.005)], 12, "z")
            v, n = draaiop(v, n, (-0.0035, y, z - 0.003), (-1, 0, 0))
            M.spiegel("stuur", v, f, n, "pianolak")
    a = np.linspace(0, 2 * np.pi, 41)
    M.bij(
        "stuur", *buis(np.stack([a * 0 - 0.0085, np.cos(a) * 0.050, np.sin(a) * 0.050], 1), 0.0026, 7, False), "chroom"
    )
    # drie golfjes als embleem in de naaf
    for z in (-0.014, 0.0, 0.014):
        t = np.linspace(-1, 1, 15) * np.sqrt(0.034**2 - z**2)
        M.bij("stuur", *buis(np.stack([t * 0 - 0.0095, t, z + 0.0028 * np.sin(t * 260)], 1), 0.0018, 5), "chroom")
    a = np.linspace(-0.07, 0.07, 6) + np.pi / 2
    M.bij("stuur", *buis(np.stack([a * 0, np.cos(a) * 0.180, np.sin(a) * 0.172 - 0.004], 1), 0.0170, 12), "remklauw")


def bouw(h=0.009, hb=0.012):
    t0 = time.time()
    M = Model()
    R, buiten = velden(h)
    zacht = gaussian_filter(buiten, 1.4)
    B2 = lambda P, a: R.vlak(P, a)
    m = np.maximum
    # cabine uithollen, daarna gaten voor ruiten, lampen, grille
    holte = m(m(buiten + 0.030, np.abs(R.x + 0.45) - 1.12), m(0.20 - R.z, np.abs(R.y) - 0.80 + m(0.0, 0.0)))
    schot = m(holte, m(R.x - 0.62, 0.20 - R.z))
    g = smax(buiten, -schot, 0.006)
    dakrand = lambda x, y: 0.012 - 0.30 * y * y - x
    # bij de voorstijl loopt het oppervlak bijna evenwijdig aan het zijaanzicht; daar begrenst een vlak langs de stijl de ruit
    stijlvlak = lambda x, y, z: 0.722 - 0.489 * (z - 0.918) - 0.34 * np.clip((0.10 - x) / 0.45, 0, 1) - y
    k2 = lambda a, b_: np.stack([a, b_], 1)
    voorruit = lambda x, y, z: m(m(afst(RUIT_V, k2(y, z)), dakrand(x, y)), 0.88 - z)
    zijruit = lambda x, y, z: m(m(afst(RUIT_Z, k2(x, z)), stijlvlak(x, y, z)), 0.40 - y)
    achterruit = lambda x, y, z: m(afst(RUIT_A, k2(x, y)), 0.90 - z)
    for fn in (voorruit, zijruit, achterruit):
        g = smax(g, -opening(R, buiten, zacht, fn), 0.005)
    diep = lambda P, d, v: m(m(B2(P, "yz"), -(buiten + d)), v)
    lamp = diep(LAMP, 0.075, 1.55 - R.x)
    g = smax(g, -lamp, 0.004)
    g = smax(g, -diep(MOND, 0.13, 1.8 - R.x), 0.012)
    g = smax(g, -diep(INLAAT, 0.09, 1.6 - R.x), 0.008)
    g = smax(g, -diep(ACHTER, 0.032, R.x + 1.8), 0.004)
    g = smax(g, -m(m(B2(KIEUW, "xz"), -(buiten + 0.05)), 0.6 - R.y), 0.005)
    g = smax(g, -m(m(B2(ROOSTER, "xy"), -(buiten + 0.032)), 0.6 - R.z), 0.004)
    # diffusor en wielkasten
    for y in (0.0, 0.26, 0.52):
        g = smax(g, -doos(R, (-2.16, y + 0.13, 0.215), (0.24, 0.105, 0.075), 0.02), 0.012)
    for xw, ra in zip(WX, RA):
        q = np.sqrt((R.x - xw) ** 2 + (R.z - WR) ** 2)
        g = smax(g, -m(q - ra, 0.575 - R.y), 0.007)
    g = smax(g, 0.105 - R.z, 0.01)
    V, T = heel(*huid(R, g, 14500))
    N = norm(R, gaussian_filter(g, 0.8), V)
    b = R.lees(buiten, V) + 0.020  # groter dan 0 = buitenkant, kleiner = binnenkant of diep in een gat
    # binnenkant: tapijt onder, lichte hemel boven, zwart in de wielkasten; doorgesneden langs een nette lijn
    v, f, n = knip(V, T, b, N)
    x, y, z = v.T
    cab = (x < 0.66) & (x > -1.62) & (z > 0.19) & (np.abs(y) < 0.93)
    M.bij(
        "romp",
        v,
        f,
        n,
        np.where(cab, MAT["tapijt"], MAT["kunststof"]),
        np.where(cab, MAT["hemel"], MAT["kunststof"]),
        vlak=0.94 - z,
        binnen=cab,
    )
    # buitenkant
    V, T, N = knip(V, T, -b, N)
    x, y, z = V.T
    ay = np.abs(y)
    # de dagkant van een opening hoort bij de plek op het oppervlak waar hij is uitgesneden
    s_ = np.where(V[:, 1:2] < 0, -1.0, 1.0) * [0, 1, 0] + [1, 0, 1]
    qx, qy, qz = (V * s_ - R.normaal(zacht, V * s_) * R.lees(buiten, V)[:, None]).T
    qy = np.abs(qy)
    # lijnen: kieren tussen panelen
    yz, xz, xy = np.stack([ay, z], 1), np.stack([x, z], 1), np.stack([x, y], 1)
    boven = N[:, 2] > 0.25
    naad = np.full(len(V), 1.0)
    naad = np.where(ay > 0.55, afst(DEUR, xz), naad)
    naad = np.where(boven & (x > 0.5) & (ay < 0.80), afst(KLEP, xy), naad)
    naad = np.where((x < -1.7) & boven, afst(BAK, xy), naad)
    # zwarte randen: om de ruiten, onderkant, diffusor, lampen
    z1 = np.full(len(V), 1.0)
    z1 = np.minimum(z1, np.where(ay > 0.40, zijruit(qx, qy, qz) - 0.016, 1))
    z1 = np.minimum(z1, np.where(x > -0.2, voorruit(qx, qy, qz) - 0.014, 1))
    z1 = np.minimum(z1, np.where((x < -0.9) & (z > 0.90), afst(RUIT_A, np.stack([qx, qy], 1)) - 0.020, 1))
    z1 = np.minimum(z1, np.where(x > 1.5, afst(LAMP, yz) - 0.004, 1))
    z1 = np.minimum(z1, np.where(x > 1.9, afst(MOND, np.stack([y, z], 1)) - 0.006, 1))
    z1 = np.minimum(z1, np.where(x > 1.6, afst(INLAAT, yz) - 0.004, 1))
    z1 = np.minimum(z1, np.where(x < -1.8, afst(ACHTER, yz) - 0.006, 1))
    z1 = np.minimum(z1, np.where(ay > 0.55, afst(KIEUW, xz) - 0.004, 1))
    z1 = np.minimum(z1, np.where(boven & (x > 0.8), afst(ROOSTER, np.stack([x, ay], 1)) - 0.004, 1))
    z1 = np.minimum(z1, z - 0.205)
    z1 = np.minimum(z1, np.where(x < -1.7, afst(DIFF, np.stack([y, z], 1)), 1))
    # b-stijl
    z1 = np.minimum(
        z1, np.where((ay > 0.4) & (z > 0.94) & (z < 1.215), np.abs(x + 0.575 + 0.12 * (z - 1.0)) - 0.024, 1)
    )
    M.bij("romp", V, T, N, "lak", "pianolak", naad, z1)
    # leren paneel op de binnenkant van de deuren: kolommen langs de omtrek, op de wand gelegd
    K = []
    for x_ in np.linspace(PANEEL[:, 0].min() + 0.004, PANEEL[:, 0].max() - 0.004, 20):
        a, b_ = PANEEL, np.roll(PANEEL, -1, 0)
        q = (a[:, 0] > x_) != (b_[:, 0] > x_)
        zs = a[q, 1] + (b_[q, 1] - a[q, 1]) * (x_ - a[q, 0]) / (b_[q, 0] - a[q, 0])
        for z_ in np.linspace(zs.min(), zs.max(), 6):
            ys = np.linspace(0.93, 0.55, 200)
            w = R.lees(buiten, np.stack([ys * 0 + x_, ys, ys * 0 + z_], 1))
            K.append((x_, min(ys[np.argmax(w < -0.036)], 0.795), z_))  # de cabine is 1,60 m breed uitgehold
    K = np.array(K)
    f = np.array(
        [t for i in range(19) for k in range(5) for a in [i * 6 + k] for t in ((a, a + 1, a + 7), (a, a + 7, a + 6))]
    )
    n = -R.normaal(zacht, K)
    e = np.cross(K[f[0, 1]] - K[f[0, 0]], K[f[0, 2]] - K[f[0, 0]])
    M.spiegel("romp", K, f if e @ n[0] > 0 else f[:, ::-1], n, "leer", binnen=1)
    # ---- ruiten: hetzelfde oppervlak, vier millimeter dieper ----
    Vg, Tg = huid(R, buiten + 0.005, 9000)
    Ng = R.normaal(zacht, Vg)

    def ruit(d, mat, deel="glas"):
        v, f, n = knip(Vg, Tg, d, Ng)
        if len(f):
            v, f, n = heel(v, f, n)
            n[len(n) - (np.abs(v[:, 1]) > 1e-7).sum() // 2 :] *= [1, -1, 1]
            M.bij(deel, v, f, n, mat)

    gx, gy, gz_ = Vg.T
    Vf, Tf = huid(R, buiten)  # fijn net, alleen om de omtrek van de ruiten strak te krijgen
    for fn in (voorruit, zijruit, achterruit):
        ruit(fn(gx, gy, gz_) - 0.008, "stof")
        # rubber langs de binnenkant van elke ruit
        v, f = knip(Vf, Tf, fn(*Vf.T) - 0.001)
        for P in randen(v, f):
            if len(P) < 60:
                continue
            P = strook(P, 0.04 if fn is voorruit else 0.06, 1)
            v_, f_, n_ = buis(P - R.normaal(zacht, P) * 0.026, 0.0085, 6, False)
            M.spiegel("romp", v_, f_, n_, "stof", binnen=1)
    ruit(m(m(afst(LAMP, Vg[:, [1, 2]]) - 0.003, 1.55 - gx), -1 + 0 * gx), "koplamp")
    ruit(m(m(afst(ACHTER, Vg[:, [1, 2]]) - 0.002, gx + 1.8), -1 + 0 * gx), "achterlicht")

    # ---- lampen ----
    def opvlak(y, z, d, voor=True):
        """x waar het oppervlak op diepte d ligt"""
        xs = np.linspace(2.36, 1.2, 600) if voor else np.linspace(-2.36, -1.6, 500)
        w = R.lees(buiten, np.stack([xs, xs * 0 + y, xs * 0 + z], 1))
        return xs[np.argmax(w < -d)]

    for y_, z_, r_ in ((0.800, 0.640, 0.027), (0.722, 0.616, 0.027), (0.640, 0.588, 0.021)):
        x_ = opvlak(y_, z_, 0.034)
        v, f, n = draai([(0, 0.016), (r_ * 0.5, 0.013), (r_ * 0.85, 0.004), (r_, -0.008)][::-1], 18, "x")
        M.spiegel("romp", v + [x_ - 0.010, y_, z_], f, n, "koplamp")
        v, f, n = draai([(r_ + 0.009, -0.03), (r_ + 0.009, 0.002), (r_ + 0.001, 0.004), (r_ + 0.001, -0.02)], 20, "x")
        M.spiegel("romp", v + [x_ - 0.010, y_, z_], f, n, "chroom")
    L = [(0.520, 0.541), (0.64, 0.565), (0.78, 0.608), (0.878, 0.658)]
    L = kromme(L, 6)
    P = np.array([[opvlak(a, b, 0.014), a, b] for a, b in L])
    v, f, n = buis(P, 0.0055, 6)
    M.spiegel("romp", v, f, n, "koplamp")
    for z_, a in ((0.763, "achterlicht"), (0.742, "achterlicht")):
        P = np.array(
            [
                [opvlak(a_, z_ + (abs(a_) - 0.3) * 0.022, 0.016, False), a_, z_ + (abs(a_) - 0.3) * 0.022]
                for a_ in np.linspace(-0.855, 0.855, 43)
            ]
        )
        v, f, n = buis(P, 0.0062, 6)
        M.bij("romp", v, f, n, a)
    P = np.array(
        [[opvlak(0.862 + 0.002 * i, 0.735 + i * 0.012, 0.018, False), 0.862, 0.735 + i * 0.012] for i in range(4)]
    )
    v, f, n = buis(P, 0.006, 6)
    M.spiegel("romp", v, f, n, "knipper")
    # lamellen in de grille, uitlaten, spiegels, ruitenwissers
    for i, z_ in enumerate((0.292, 0.322, 0.352, 0.382)):
        w = 0.435 + i * 0.013
        xs = [opvlak(0, z_, 0.030) - 0.10 * (a / w) ** 2 * 0.62 for a in np.linspace(-w, w, 13)]
        v, f, n = buis(np.stack([xs, np.linspace(-w, w, 13), np.full(13, z_)], 1), 0.0065, 6)
        M.bij("romp", v, f, n, "chroom" if i in (0, 3) else "metaal")
    for y_ in (0.425, 0.535):
        v, f, n = buis([(-2.05, y_, 0.312), (-2.262, y_, 0.312)], 0.046, 30, False)
        M.spiegel("romp", v, f, n, "velg")
        v, f, n = draai([(0.030, -0.004), (0.040, 0.002), (0.046, 0.0)][::-1], 30, "x")
        M.spiegel("romp", v * [-1, 1, 1] + [-2.262, y_, 0.312], f[:, ::-1], n * [-1, 1, 1], "chroom")
        v, f, n = draai([(0.0, 0.0), (0.036, 0.0)][::-1], 20, "x")
        M.spiegel("romp", v * [-1, 1, 1] + [-2.235, y_, 0.312], f[:, ::-1], n * [-1, 1, 1], "kunststof", ao=0.2)
    R3 = Rooster((0.22, 0.80, 0.84), (0.56, 1.16, 1.08), 0.006)
    sp = smax(bol(R3, (0.395, 1.015, 0.985), (0.088, 0.112, 0.066)), 0.345 - R3.x, 0.014)
    voet = smin(
        staaf(R3, (0.43, 0.86, 0.925), (0.41, 0.95, 0.955), 0.017),
        doos(R3, (0.43, 0.875, 0.925), (0.05, 0.035, 0.010), 0.008),
        0.02,
    )
    v, f = huid(R3, smin(sp, voet, 0.02), 900)
    n = norm(R3, gaussian_filter(smin(sp, voet, 0.02), 0.8), v)
    k_ = (n[:, 0] < -0.75) & (v[:, 0] < 0.36)
    M.spiegel("romp", v, f, n, np.where(k_, MAT["spiegel"], np.where(v[:, 2] < 0.958, MAT["pianolak"], MAT["lak"])))
    for a, b in (((0.600, 0.10, 0.918), (0.330, 0.52, 1.030)), ((0.600, -0.42, 0.905), (0.420, 0.05, 1.010))):
        a, b = np.array(a), np.array(b)
        P = np.array([a + (b - a) * t for t in np.linspace(0, 1, 12)])
        for q in P[1:]:
            xs = np.linspace(0.9, 0.0, 400)
            w = R.lees(buiten, np.stack([xs, xs * 0 + abs(q[1]), xs * 0 + q[2]], 1))
            q[0] = xs[np.argmax(w < 0.010)]
        v, f, n = buis(P, np.linspace(0.008, 0.005, 12), 5)
        M.bij("romp", v, f, n, "kunststof")
    # kentekenplaten zonder tekst
    for x_, z_, s in ((2.305, 0.318, 1), (-2.258, 0.585, -1)):
        v, f, n = plat(
            rond([(-0.26, z_ - 0.055), (0.26, z_ - 0.055), (0.26, z_ + 0.055), (-0.26, z_ + 0.055)], 0.012, 3),
            0.004,
            "x",
            x_,
        )
        # de plek op de plaat gaat mee, in de leesrichting; de rand en de letters tekent de shader
        M.bij("romp", v, f, n, "plaat", naad=v[:, 1] * s, vlak=v[:, 2] - z_)
    aankleding(M, R, buiten)
    print("buitenkant", round(time.time() - t0, 1))

    # ---- interieur ----
    # over de volle breedte, want de klokken zitten alleen links; de rest is links en rechts gelijk
    R2 = Rooster((-1.65, -0.95, 0.14), (0.75, 0.95, 1.12), hb)
    links = R2.y
    R2.y = np.abs(links)
    X, Y, Z = R2.x, R2.y, R2.z
    kast = (
        R.lees(buiten, np.stack([np.broadcast_to(a, R2.n).ravel() for a in (X, Y, Z)], 1))
        .reshape(R2.n)
        .astype(np.float32)
        + 0.034
    )
    paneel = smax(
        R2.vlak(
            rond(
                [
                    (0.70, 0.888),
                    (0.42, 0.912),
                    (0.215, 0.898),
                    (0.150, 0.862),
                    (0.165, 0.790),
                    (0.270, 0.700),
                    (0.42, 0.60),
                    (0.70, 0.58),
                ],
                0.05,
            ),
            "xz",
        ),
        np.abs(Y) - 0.86,
        0.02,
    )
    huif = doos(R2, (0.200, 0.36, 0.893), (0.110, 0.168, 0.056), 0.044, links)
    huif = smax(huif, -doos(R2, (0.090, 0.36, 0.885), (0.10, 0.145, 0.040), 0.02, links), 0.006)
    paneel = smin(paneel, huif, 0.03)
    paneel = smax(paneel, -doos(R2, (0.115, 0.0, 0.800), (0.075, 0.130, 0.052), 0.01), 0.006)
    tunnel = smax(
        np.abs(Y) - 0.118 + 0.05 * (Z - 0.40),
        R2.vlak(
            rond(
                [
                    (0.45, 0.70),
                    (0.20, 0.66),
                    (0.02, 0.575),
                    (-0.30, 0.545),
                    (-0.72, 0.600),
                    (-0.86, 0.56),
                    (-0.86, 0.10),
                    (0.45, 0.10),
                ],
                0.05,
            ),
            "xz",
        ),
        0.03,
    )
    leun = doos(R2, (-0.06, 0.815, 0.665), (0.40, 0.055, 0.030), 0.025)
    plank = smin(
        doos(R2, (-1.36, 0.0, 0.800), (0.36, 0.80, 0.045), 0.03),
        doos(R2, (-1.06, 0.0, 0.50), (0.05, 0.80, 0.32), 0.04),
        0.05,
    )

    def draaibox(c, a, r, hoek):
        ca, sa = np.cos(hoek), np.sin(hoek)
        u, w = (X - c[0]) * ca + (Z - c[2]) * sa, -(X - c[0]) * sa + (Z - c[2]) * ca
        q = [np.abs(u) - (a[0] - r), np.abs(Y - c[1]) - (a[1] - r), np.abs(w) - (a[2] - r)]
        return np.sqrt(m(q[0], 0) ** 2 + m(q[1], 0) ** 2 + m(q[2], 0) ** 2) + np.minimum(m(m(q[0], q[1]), q[2]), 0) - r

    zit = draaibox((-0.30, 0.36, 0.330), (0.275, 0.200, 0.075), 0.055, 0.14)
    rug = draaibox((-0.695, 0.36, 0.690), (0.060, 0.195, 0.330), 0.050, 0.36)
    wang = np.minimum(
        np.minimum(
            draaibox((-0.30, 0.36 - 0.215, 0.375), (0.265, 0.042, 0.085), 0.040, 0.14),
            draaibox((-0.30, 0.36 + 0.215, 0.375), (0.265, 0.042, 0.085), 0.040, 0.14),
        ),
        np.minimum(
            draaibox((-0.650, 0.36 - 0.205, 0.640), (0.085, 0.040, 0.240), 0.038, 0.36),
            draaibox((-0.650, 0.36 + 0.205, 0.640), (0.085, 0.040, 0.240), 0.038, 0.36),
        ),
    )
    hoofd = smin(
        draaibox((-0.835, 0.36, 1.035), (0.045, 0.125, 0.075), 0.040, 0.25),
        draaibox((-0.80, 0.36, 0.96), (0.03, 0.07, 0.08), 0.025, 0.36),
        0.04,
    )
    stoel = smin(smin(smin(zit, rug, 0.03), wang, 0.022), hoofd, 0.03)
    bin_ = np.minimum(np.minimum(np.minimum(paneel, tunnel), np.minimum(leun, plank)), stoel)
    f_ = m(bin_, kast)
    v, f = huid(R2, f_, 11000)
    n = norm(R2, gaussian_filter(f_, 0.7), v)
    q = np.stack(
        [R2.lees(np.ascontiguousarray(np.broadcast_to(a, R2.n)), v) for a in (paneel, tunnel, leun, plank, stoel)]
    )
    i = q.argmin(0)
    mt = np.array([MAT["kunststof"], MAT["leer"], MAT["leer"], MAT["tapijt"], MAT["leer"]])[i]
    mt[(i == 0) & (v[:, 2] < 0.835)] = MAT["leer"]
    # stiknaden op de stoelen, zwarte middenconsole
    ys = np.abs(np.abs(v[:, 1]) - 0.36)
    st = np.where(i == 4, ys - 0.132, 1.0)
    zw = np.where(i == 1, m(np.abs(v[:, 1]) - 0.098, (0.45 - n[:, 2]) * 0.1), 1.0)
    M.bij("binnen", v, f, n, mt, "pianolak", st, zw)
    # schermen: klokken voor de bestuurder en een kaart in het midden
    vlak4 = lambda c, u, w: (np.array([c - u - w, c + u - w, c + u + w, c - u + w]), np.array([[0, 1, 2], [0, 2, 3]]))
    for c, b_, h_, hk, uv in (
        ((0.128, 0.36, 0.884), 0.136, 0.034, 0.30, (0, 0, 1, 0.5)),
        ((0.118, 0.0, 0.803), 0.118, 0.050, 0.22, (0, 0.5, 1, 1)),
    ):
        u, w = np.array([0, -b_, 0]), np.array([np.sin(hk), 0, np.cos(hk)]) * h_
        v, f = vlak4(np.array(c), u, w)
        n = np.tile([-np.cos(hk), 0, np.sin(hk)], (4, 1))
        M.bij(
            "binnen", v, f, n, "scherm", uv=np.array([(uv[0], uv[1]), (uv[2], uv[1]), (uv[2], uv[3]), (uv[0], uv[3])])
        )
    # versnellingspook en binnenspiegel
    v, f, n = buis(kromme([(-0.16, 0, 0.55), (-0.155, 0, 0.60), (-0.150, 0, 0.645)], 4), 0.008, 8)
    M.bij("binnen", v, f, n, "chroom")
    v, f, n = draai(
        [(0, -0.024), (0.014, -0.022), (0.024, -0.006), (0.022, 0.012), (0.010, 0.022), (0, 0.024)], 14, "z"
    )
    M.bij("binnen", v + [-0.148, 0, 0.662], f, n, "chroom")
    R4 = Rooster((-0.05, 0, 1.08), (0.20, 0.16, 1.24), 0.006)
    # binnenspiegel: gedraaid zodat de bestuurder recht naar achteren kijkt
    c = np.array([0.030, 0.0, 1.150])
    kijk = c - np.array(OOG)
    nn = np.array([-1.0, 0, -0.02]) - kijk / np.linalg.norm(kijk)
    nn /= np.linalg.norm(nn)
    u = np.cross([0, 0, 1.0], nn)
    u /= np.linalg.norm(u)
    Q = np.stack([-nn, u, np.cross(-nn, u)])  # eigen assen: diepte, breedte, hoogte
    kas = doos(R4, (0.030, 0, 1.150), (0.016, 0.122, 0.034), 0.015)
    v, f = heel(*huid(R4, np.ascontiguousarray(kas), 260))
    n = norm(R4, kas, v)
    M.bij("binnen", (v - c) @ Q + c, f, n @ Q, "kunststof")
    v, f, n = plat(
        rond([(-0.113, 1.124), (0.113, 1.124), (0.113, 1.176), (-0.113, 1.176)], 0.012, 4), 0.0012, "x", 0.0132
    )
    M.bij("binnen", (v - c) @ Q + c, f, n @ Q, "spiegel")
    v, f, n = buis([(0.035, 0, 1.17), (0.06, 0, 1.235)], 0.007, 8)
    M.bij("binnen", v, f, n, "kunststof")
    cabine(M, R2, f_, kast)
    print("interieur", round(time.time() - t0, 1))

    # ---- stuur, om zijn eigen as: naafpunt in de oorsprong, as langs x ----
    a = np.linspace(0, 2 * np.pi, 65)[:-1]
    ring = np.stack([0 * a, np.cos(a) * 0.180, np.sin(a) * 0.172 + 0.004 * np.cos(2 * a)], 1)
    ring[:, 2] = np.maximum(ring[:, 2], -0.152)
    for _ in range(6):
        ring = (np.roll(ring, 1, 0) + 2 * ring + np.roll(ring, -1, 0)) / 4
    v, f, n = buis(np.vstack([ring, ring[:1]]), 0.0162, 12, False)
    M.bij("stuur", v, f, n, "leer")
    R5 = Rooster((-0.06, 0, -0.19), (0.05, 0.19, 0.19), 0.005)
    naaf = smin(
        cilinder(R5, "x", (0.012, 0, 0), 0.062, 0.020, 0.012),
        np.minimum(
            staaf(R5, (0.010, 0.04, 0.008), (0.004, 0.176, 0.020), 0.013),
            staaf(R5, (0.010, 0.03, -0.03), (0.004, 0.055, -0.155), 0.012),
        ),
        0.02,
    )
    naaf = smax(naaf, np.abs(R5.x - 0.012) - 0.016, 0.006)
    v, f = heel(*huid(R5, naaf, 900))
    n = norm(R5, naaf, v)
    M.bij("stuur", v, f, n, "metaal", "kunststof", vlak=np.hypot(v[:, 1], v[:, 2]) - 0.056)
    stuurknoppen(M)

    # ---- wiel, buitenkant naar +y; as in de oorsprong ----
    P = bspline(
        [
            (0.246, -0.112),
            (0.278, -0.126),
            (0.316, -0.129),
            (0.341, -0.116),
            (WR + 0.001, -0.080),
            (WR + 0.0015, 0.0),
            (WR + 0.001, 0.080),
            (0.341, 0.116),
            (0.316, 0.129),
            (0.278, 0.126),
            (0.246, 0.112),
        ],
        3,
        False,
    )
    v, f, n = draai(P, 56)
    M.bij("wiel", v, f, n, "band")
    # velg in twee stukken, zodat de overgang van zwart naar zilver een strakke cirkel is
    for P, mat in (
        ([(0.218, -0.11), (0.222, 0.03), (0.232, 0.085), (0.240, 0.103)], "pianolak"),
        ([(0.240, 0.103), (0.249, 0.113), (0.259, 0.117), (0.264, 0.106)], "velg"),
    ):
        M.bij("wiel", *draai(P[::-1], 56), mat)
    Rw = Rooster((-0.25, 0.0, -0.25), (0.25, 0.13, 0.25), 0.0045)
    q = np.sqrt(Rw.x**2 + Rw.z**2) / 1.1
    hoek = np.arctan2(Rw.z, Rw.x)
    st = 2 * np.pi / 5
    hk = (hoek + st / 2) % st - st / 2
    sp = 1e3 * np.ones(Rw.n, np.float32)
    t = np.clip((q - 0.04) / 0.18, 0, 1)
    mid = 0.062 + 0.036 * t**1.6  # hol naar het midden
    for sgn in (1, -1):
        d = np.abs(q * np.sin(hk - sgn * (0.115 + 0.085 * t))) - (0.0135 - 0.0035 * t)
        sp = np.minimum(sp, d)
    sp = smax(smax(sp, np.abs(Rw.y - mid + 0.012) - 0.016, 0.006), q - 0.216, 0.004)
    naaf = cilinder(Rw, "y", (0, 0.058, 0), 0.062, 0.020, 0.008)
    sp = smin(sp, naaf, 0.016)
    for i in range(5):
        b = i * st
        sp = smax(sp, -cilinder(Rw, "y", (0.042 * np.cos(b), 0.085, 0.042 * np.sin(b)), 0.0085, 0.020), 0.003)
    sp = np.ascontiguousarray(sp.astype(np.float32))
    v, f = huid(Rw, sp, 2000)
    n = Rw.normaal(gaussian_filter(sp, 0.6), v)
    M.bij("wiel", v, f, n, np.where(n[:, 1] > 0.80, MAT["velg"], MAT["pianolak"]))
    v, f, n = draai([(0.0, 0.082), (0.022, 0.081), (0.027, 0.076), (0.027, 0.06)][::-1], 18)
    M.bij("wiel", v, f, n, "pianolak")
    v, f, n = draai([(0.060, -0.020), (0.192, -0.020), (0.192, 0.006), (0.060, 0.006)][::-1], 36)
    M.bij("wiel", v, f, n, "schijf")
    # remklauw draait niet mee
    Rk = Rooster((-0.24, 0.0, -0.14), (0.0, 0.16, 0.18), 0.007)
    q = np.sqrt(Rk.x**2 + Rk.z**2)
    kl = smax(
        smax(np.abs(q - 0.168) - 0.036, np.abs(Rk.y - 0.093) - 0.040, 0.014),
        np.abs(np.arctan2(Rk.z, -Rk.x) - 0.15) * 0.15 - 0.070,
        0.014,
    )
    kl = np.ascontiguousarray(kl.astype(np.float32))
    v, f = huid(Rk, kl, 260)
    M.bij("klauw", v - [0, 0.10, 0], f, Rk.normaal(kl, v), "remklauw")

    # ---- contactschaduw: alles samen in een veld ----
    alles = np.minimum(g, m(np.interp(0, [0, 1], [1e3, 0]), 1e3))
    ii = np.stack([np.broadcast_to(c_, R.n).ravel() for c_ in (R.x, R.y, R.z)], 1)
    k_ = (ii[:, 0] > -1.6) & (ii[:, 0] < 0.70) & (ii[:, 1] < 0.93) & (ii[:, 2] > 0.16) & (ii[:, 2] < 1.10)
    b_ = np.full(len(ii), 1e3, np.float32)
    b_[k_] = R2.lees(np.ascontiguousarray(f_.astype(np.float32)), ii[k_])
    alles = np.minimum(alles, b_.reshape(R.n))
    for xw in WX:
        q = np.sqrt((R.x - xw) ** 2 + (R.z - WR) ** 2)
        alles = np.minimum(alles, m(q - WR, np.abs(R.y - 0.80) - 0.12))
    alles = np.ascontiguousarray(alles.astype(np.float32))
    for d in ("romp", "binnen", "glas"):
        for w in M.delen[d]:
            a = zicht(R, alles, w["V"], w["N"], 80, 2.2, 0.0) if d != "glas" else np.ones(len(w["V"]))
            # binnen kaatst het licht via de bekleding
            q = (
                (w["V"][:, 0] < 0.70)
                & (w["V"][:, 0] > -1.62)
                & (R.lees(buiten, w["V"]) < -0.02)
                & (w["V"][:, 2] > 0.19)
            )
            w["ao"] = np.where(q & (d != "glas"), 0.10 + 0.90 * a, a)
    Rv = Rooster((-0.36, 0.0, -0.36), (0.36, 0.26, 0.36), 0.008)
    q = np.sqrt(Rv.x**2 + Rv.z**2)
    wv = np.minimum(m(m(q - WR, 0.246 - q), np.abs(Rv.y - 0.13) - 0.118), m(q - 0.192, np.abs(Rv.y - 0.123) - 0.013))
    sp2 = np.stack([np.broadcast_to(c_, Rv.n).ravel() for c_ in (Rv.x, Rv.y - 0.13, Rv.z)], 1)
    k_ = (sp2[:, 1] > 0.002) & (sp2[:, 1] < 0.125) & (np.hypot(sp2[:, 0], sp2[:, 2]) < 0.247)
    b_ = np.full(len(sp2), 1e3, np.float32)
    b_[k_] = Rw.lees(sp, sp2[k_])
    wv = np.ascontiguousarray(np.minimum(wv, b_.reshape(Rv.n)).astype(np.float32))
    for w in M.delen["wiel"]:
        w["ao"] = zicht(Rv, wv, w["V"] + [0, 0.13, 0], w["N"], 80, 0.5) * 0.85 + 0.1
    M.delen["klauw"][0]["ao"] = np.full(len(v), 0.6)
    for w in M.delen["stuur"]:
        w["ao"] = np.full(len(w["V"]), 0.42)
    print("schaduw", round(time.time() - t0, 1))
    return M, R, buiten


EXTRA = dict(
    assen=[[WX[0], 0.812], [WX[1], 0.830]],
    straal=WR,
    oog=OOG,
    stuur=STUUR,
    stuurhoek=0.38,
)

if __name__ == "__main__":
    bouw(*((0.014, 0.018) if "snel" in sys.argv else ()))[0].schrijf("sportwagen", EXTRA)
