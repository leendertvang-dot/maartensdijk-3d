"""Hoge gele kipper op twee assen, voor de maïs. Eigen ontwerp naar een beschrijving, zonder merk en zonder kenteken.

python bouw/gelekipper.py          maakt public/data/gelekipper.bin en gelekipper.json

x = vooruit, y = links, z = omhoog, meters. Midden tussen de twee assen staat op x = 0. Zelfde delen en scharnieren als de
kipper in trekker.py, zodat src/kipper.js ze ook kan bewegen. lak = geel, lak2 = rood.
"""

from trekker import blok, licht, omwenteling, pijp, wiel
from voertuig import *

RK, BK, YK = 0.60, 0.27, 0.93  # wiel: straal, halve breedte, plek opzij
AS = 0.68  # de assen liggen zover voor en achter het midden
DISSEL = 4.55  # oog van de dissel
X0, X1, Y1 = -2.55, 2.95, 1.22  # bak: achter, voor, halve breedte
Z0, Z1, Z2 = 1.24, 2.34, 3.02  # vloer, bovenrand van de bak, bovenrand van de opzetstukken
KIEP = [-2.40, 1.12]  # hierom draait de bak
KLEP = [X0 - 0.02, Z2 - 0.05]  # en hieraan hangt de klep
D = "kipper"


def balk(M, deel, a, b, breed, dik, mat, y=0.0, spiegel=False):
    """schuine rib in het vlak van de zijkant: van a naar b (x, z), op plek y met dikte dik"""
    a, b = np.array(a, float), np.array(b, float)
    h = breed / 2
    # boven en onder recht afgezaagd
    P = [(a[0] - h, a[1]), (a[0] + h, a[1]), (b[0] + h, b[1]), (b[0] - h, b[1])]
    V, T, N = plat(P, dik / 2, "y", y)
    # de zijkanten van de rib donkerder, dan zie je hem ook met de zon er recht op
    (M.spiegel if spiegel else M.bij)(deel, V, T, N, mat, ao=np.where(np.abs(N[:, 1]) > 0.9, 1.0, 0.42))


def rib_x(ribben):
    return [X0 + 0.42 + (X1 - X0 - 0.84) * i / (ribben - 1) for i in range(ribben)]


def paneel(M, maat, ribben):
    """de wand zelf, in stroken: naast een rib is hij donkerder, zoals vuil en schaduw dat doen"""
    (x0, y0, z0), (x1, y1, z1) = maat
    x = np.linspace(x0, x1, 71)
    R = np.array(rib_x(ribben))
    blok(M, "bak", (x0, y0, z0), (x1, y1 - 0.004, z1), "lak", True)
    n = len(x)
    z = np.array([z0 + 0.10, z0 + 0.17, (z0 + z1) / 2, z1 - 0.17, z1 - 0.10])
    X, Z = np.meshgrid(x, z, indexing="ij")
    midden, hoog = (X0 + X1) / 2, (Z - z0) / (z1 - z0) - 0.5
    d = np.min([abs(X - r - 2 * hoog * rib_k(r, midden, z0, z1)) for r in R], 0)
    ao = 0.52 + 0.40 * np.clip((d - 0.03) / 0.16, 0, 1)
    ao[:, [0, -1]] *= 0.72
    i, j = np.meshgrid(np.arange(n - 1), np.arange(len(z) - 1), indexing="ij")
    q = (i * len(z) + j).ravel()
    m = len(z)
    T = np.vstack([np.stack([q, q + m + 1, q + m], 1), np.stack([q, q + 1, q + m + 1], 1)])
    V = np.stack([X, np.full_like(X, y1), Z], -1).reshape(-1, 3)
    M.spiegel("bak", V, T, np.tile([0.0, 1, 0], (len(V), 1)), "lak", ao=ao.ravel())


def rib_k(x, midden, z0, z1):
    """zo ver leunt een rib naar het midden, aan de boven- en onderkant"""
    return 0.17 * np.sign(midden - x) * (abs(midden - x) > 0.05) * (z1 - z0) / 1.1


def wand(M, z0, z1, ribben, boven):
    """de twee zijwanden met een koker boven en onder, en schuine ribben ertussen"""
    paneel(M, [(X0, Y1 - 0.035, z0), (X1, Y1, z1)], ribben)
    for h, d in ((z0, 0.085), (z1 - 0.10, boven)):
        blok(M, "bak", (X0, Y1, h), (X1 + 0.045, Y1 + d, h + 0.10), "lak", True)
    midden = (X0 + X1) / 2
    for x in rib_x(ribben):
        k = rib_k(x, midden, z0, z1)
        balk(M, "bak", (x - k, z0 + 0.10), (x + k, z1 - 0.10), 0.075, 0.07, "lak", Y1 + 0.035, True)
    for x in (X0, X1 - 0.085):
        blok(M, "bak", (x, Y1, z0 + 0.1), (x + 0.085, Y1 + 0.075, z1 - 0.1), "lak", True)


def bak(M):
    blok(M, "bak", (X0, -Y1, Z0 - 0.06), (X1, Y1, Z0), "lak")
    blok(M, "bak", (X0 + 0.05, -Y1 + 0.04, Z0), (X1 - 0.05, Y1 - 0.04, Z0 + 0.006), "metaal")
    for x in np.linspace(X0 + 0.25, X1 - 0.35, 9):
        blok(M, "bak", (x, -Y1 + 0.02, Z0 - 0.14), (x + 0.07, Y1 - 0.02, Z0 - 0.06), "lak")
    blok(M, "bak", (X0, 0.33, Z0 - 0.24), (X1 - 0.2, 0.43, Z0 - 0.14), "lak", True)
    wand(M, Z0, Z1, 9, 0.095)
    # opzetstukken: een smalle kier erboven, eigen ribben, en beugels waarmee ze vastzitten
    wand(M, Z1 + 0.012, Z2, 7, 0.07)
    for x in (X0 + 0.55, (X0 + X1) / 2, X1 - 0.55):
        blok(M, "bak", (x - 0.03, Y1 + 0.09, Z1 - 0.16), (x + 0.03, Y1 + 0.115, Z1 + 0.16), "metaal", True)
    # voorschot, met liggende ribben, een kijkrooster en een trapje
    blok(M, "bak", (X1 - 0.04, -Y1 + 0.035, Z0), (X1, Y1 - 0.035, Z2 - 0.36), "lak")
    blok(M, "bak", (X1 - 0.04, -Y1 + 0.035, Z2 - 0.07), (X1, Y1 - 0.035, Z2 + 0.05), "lak")
    for a, b in ((-Y1 + 0.035, -0.62), (0.62, Y1 - 0.035)):
        blok(M, "bak", (X1 - 0.04, a, Z2 - 0.36), (X1, b, Z2 - 0.07), "lak")
    # kijkrooster: donker gaas, met een paar gele spijlen
    blok(M, "bak", (X1 - 0.032, -0.62, Z2 - 0.36), (X1 - 0.020, 0.62, Z2 - 0.07), "stof")
    for y in (-0.31, 0.0, 0.31):
        blok(M, "bak", (X1 - 0.036, y - 0.02, Z2 - 0.37), (X1 - 0.006, y + 0.02, Z2 - 0.06), "lak")
    for h in (Z0 + 0.02, Z0 + 0.52, Z1 - 0.10, Z1 + 0.02):
        blok(M, "bak", (X1, -Y1, h), (X1 + 0.06, Y1, h + 0.09), "lak")
    for y in (-0.72, 0.0, 0.72):
        blok(M, "bak", (X1, y - 0.04, Z0 + 0.1), (X1 + 0.055, y + 0.04, Z1 - 0.1), "lak")
    for h in np.arange(Z0 + 0.12, Z2 - 0.3, 0.29):
        pijp(M, "bak", [(X1 + 0.13, 0.86, h), (X1 + 0.13, 1.14, h)], 0.013, "metaal", 6)
    for y in (0.86, 1.14):
        pijp(M, "bak", [(X1 + 0.13, y, Z0 + 0.05), (X1 + 0.13, y, Z2 - 0.35)], 0.014, "metaal", 6)


def klep(M):
    d = X0 - 0.045
    blok(M, "klep", (d, -Y1 + 0.02, Z0 - 0.05), (X0 - 0.005, Y1 - 0.02, Z2 - 0.02), "lak")
    for y in (-0.80, 0.0, 0.80):
        blok(M, "klep", (d - 0.07, y - 0.045, Z0 - 0.05), (d, y + 0.045, Z2 - 0.05), "lak")
    for h in (Z0 - 0.05, Z1 - 0.05, Z2 - 0.12):
        blok(M, "klep", (d - 0.075, -Y1 + 0.02, h), (d, Y1 - 0.02, h + 0.10), "lak")
    # schuine ribben, zoals opzij
    for y, k in ((-0.42, 0.13), (0.42, -0.13)):
        P = [
            (y - k - 0.035, Z0 + 0.05),
            (y - k + 0.035, Z0 + 0.05),
            (y + k + 0.035, Z1 - 0.05),
            (y + k - 0.035, Z1 - 0.05),
        ]
        V, T, N = plat(P, 0.028, "x", d - 0.028)
        M.bij("klep", V, T, N, "lak", ao=np.where(np.abs(N[:, 0]) > 0.9, 1.0, 0.42))
    # scharnieren en de grendels onderaan
    for y in (-0.95, 0.95):
        blok(M, "klep", (d - 0.03, y - 0.05, Z2 - 0.10), (X0 + 0.06, y + 0.05, Z2 + 0.03), "lak2")
        blok(M, "klep", (d - 0.10, y - 0.04, Z0 - 0.10), (d - 0.02, y + 0.04, Z0 + 0.10), "metaal")


def onderstel(M):
    """rood raam met dissel, steunpoot, twee assen op een wip en spatborden"""
    for y0, y1 in ((0.46, 0.56),):
        blok(M, D, (X0 + 0.05, y0, 0.84), (X1 - 0.35, y1, 1.02), "lak2", True)
    for x in (X0 + 0.05, -1.45, -0.05, 1.35, X1 - 0.5):
        blok(M, D, (x, -0.46, 0.86), (x + 0.10, 0.46, 1.00), "lak2")
    # dissel: twee balken die naar het oog toe lopen
    for s in (1, -1):
        A = [(X1 - 0.55, 0.51), (DISSEL - 0.45, 0.10)]
        (xa, ya), (xb, yb) = A
        P = [(xa, ya - 0.05), (xb, yb - 0.05), (xb, yb + 0.05), (xa, ya + 0.05)]
        V, T, N = plat([(p[0], p[1]) for p in P], 0.075, "z", 0.0)
        # hij loopt naar voren iets omlaag
        V[:, 2] += 0.93 - 0.27 * (V[:, 0] - xa) / (xb - xa)
        V, N = V * [1, s, 1], N * [1, s, 1]
        M.bij(D, V, T if s > 0 else T[:, ::-1], N, "lak2", ao=licht(V, N, 0.3, 1.0))
    blok(M, D, (DISSEL - 0.52, -0.16, 0.57), (DISSEL - 0.38, 0.16, 0.75), "lak2")
    blok(M, D, (DISSEL - 0.42, -0.06, 0.59), (DISSEL - 0.05, 0.06, 0.70), "lak2")
    a = np.linspace(0, 2 * np.pi, 15)
    pijp(M, D, [(DISSEL + 0.055 * np.cos(q), 0.055 * np.sin(q), 0.63) for q in a], 0.026, "metaal", 7)
    # steunpoot met slinger; opgetrokken, want hij hangt achter de trekker
    pijp(M, D, [(3.62, 0.44, 0.46), (3.62, 0.44, 1.08)], 0.052, "lak2", 10)
    pijp(M, D, [(3.62, 0.44, 0.34), (3.62, 0.44, 0.50)], 0.038, "metaal", 9)
    blok(M, D, (3.51, 0.33, 0.31), (3.73, 0.55, 0.345), "lak2")
    blok(M, D, (3.55, 0.26, 0.74), (3.69, 0.42, 0.88), "lak2")
    pijp(M, D, [(3.62, 0.44, 1.08), (3.62, 0.44, 1.12), (3.62, 0.58, 1.12), (3.62, 0.60, 1.21)], 0.012, "metaal", 6)
    # slangen naar de trekker
    for i in range(3):
        y = -0.12 + i * 0.12
        P = [
            (X1 - 0.4, y, 0.98),
            (3.35, y * 0.8, 0.90),
            (3.95, y * 0.5, 0.84),
            (4.35, y * 0.5, 0.96),
            (4.62, y * 0.6, 1.02),
        ]
        pijp(M, D, kromme(P, 5), 0.013, "rubber", 6)
        pijp(M, D, [(4.60, y * 0.6, 1.015), (4.70, y * 0.6, 1.03)], 0.02, "remklauw", 7)
    # assen, met aan elke kant een wip van veerbladen
    for x in (-AS, AS):
        pijp(M, D, [(x, -YK, RK), (x, YK, RK)], 0.068, "kunststof", 12)
        blok(M, D, (x - 0.09, 0.42, RK - 0.02), (x + 0.09, 0.60, RK + 0.12), "kunststof", True)
        pijp(M, D, [(x + 0.05, 0.36, RK), (x + 0.24, 0.36, RK + 0.02)], 0.055, "metaal", 9, True)
    for i in range(4):
        h, l = 0.735 + i * 0.022, AS + 0.09 - i * 0.16
        P = [(t, h + 0.045 * (1 - (t / l) ** 2)) for t in np.linspace(-l, l, 9)]
        P = P + [(x, z + 0.018) for x, z in P[::-1]]
        V, T, N = plat(P, 0.04, "y", 0.51)
        M.spiegel(D, V, T, N, "kunststof", ao=0.6)
    blok(M, D, (-0.13, 0.44, 0.78), (0.13, 0.58, 0.88), "lak2", True)
    # rode spatborden over beide wielen, met een plat stuk ertussen
    r = RK + 0.07
    a = np.radians(np.linspace(12, 90, 8))
    K = [(AS + np.cos(q) * r, RK + np.sin(q) * r) for q in a]
    K = K + [(-x, z) for x, z in K[::-1]]
    for p, q in zip(K[:-1], K[1:]):
        n = np.array([p[1] - q[1], q[0] - p[0]])
        n = -n / np.linalg.norm(n) * 0.016
        V, T, N = plat([p, q, (q[0] - n[0], q[1] + abs(n[1])), (p[0] - n[0], p[1] + abs(n[1]))], BK + 0.02, "y", YK)
        M.spiegel(D, V, T, N, "lak2", ao=np.where(N[:, 2] < -0.3, 0.35, 0.92))
    for x in (-AS - 0.2, 0.0, AS + 0.2):
        blok(M, D, (x - 0.025, 0.54, 0.98), (x + 0.025, YK, 1.02), "kunststof", True)
    # achterlichten, stootbalk en rood-witte borden
    d = X0 - 0.02
    blok(M, D, (d - 0.02, -1.12, 0.66), (d + 0.08, 1.12, 0.82), "lak2")
    for y in (0.50,):
        blok(M, D, (d, y - 0.05, 0.80), (d + 0.10, y + 0.05, 1.0), "lak2", True)
    blok(M, D, (d - 0.045, 0.84, 0.685), (d - 0.02, 1.08, 0.795), "achterlicht", True)
    blok(M, D, (d - 0.045, 0.74, 0.685), (d - 0.02, 0.83, 0.795), "knipper", True)
    for y in (-0.62, 0.46):
        V, T, N = plat([(y, 0.67), (y + 0.16, 0.67), (y + 0.08, 0.80)], 0.012, "x", d - 0.032)
        M.bij(D, V, T, N, "remklauw")
    # oranje zijreflectoren
    for x in (-1.9, 0.0, 1.9):
        blok(M, D, (x - 0.05, 0.56, 0.90), (x + 0.05, 0.572, 0.95), "knipper", True)


def cilinder(M):
    """de telescoop onder de voorkant: een meter lang, src/kipper.js rekt hem uit"""
    for a, b, r, m in (
        (0, 0.52, 0.105, "lak2"),
        (0.45, 0.70, 0.085, "metaal"),
        (0.66, 0.86, 0.066, "chroom"),
        (0.82, 1, 0.048, "chroom"),
    ):
        pijp(M, "cilinder", [(0, 0, a), (0, 0, b)], r, m, 16)


def lading(M):
    """maïshaksel: vlak gehoopt, met een rug in het midden"""
    nx, ny = 40, 20
    X, Y = np.meshgrid(np.linspace(X0 + 0.04, X1 - 0.05, nx), np.linspace(-Y1 + 0.04, Y1 - 0.04, ny), indexing="ij")
    u, w = (X - (X0 + X1) / 2) / ((X1 - X0) / 2), Y / Y1
    los = np.random.default_rng(12)
    Z = Z2 - 0.17 + 0.36 * np.clip(1 - u**4, 0, 1) * np.clip(1 - w**2, 0, 1) ** 0.7
    Z += gaussian_filter(los.normal(size=X.shape), 1.8) * 0.16 + los.normal(size=X.shape) * 0.008
    gx, gy = np.gradient(Z, X[1, 0] - X[0, 0], Y[0, 1] - Y[0, 0])
    N = np.stack([-gx, -gy, np.ones_like(Z)], -1).reshape(-1, 3)
    i, j = np.meshgrid(np.arange(nx - 1), np.arange(ny - 1), indexing="ij")
    q = (i * ny + j).ravel()
    T = np.vstack([np.stack([q, q + ny, q + ny + 1], 1), np.stack([q, q + ny + 1, q + 1], 1)])
    M.bij(
        "vracht",
        np.stack([X, Y, Z], -1).reshape(-1, 3),
        T,
        N / np.linalg.norm(N, axis=1, keepdims=True),
        "gras",
        ao=np.clip(0.55 + 0.45 * np.minimum(1 - abs(u) ** 6, 1 - abs(w) ** 6), 0, 1).ravel(),
    )


if __name__ == "__main__":
    from trekker import hoop

    M = Model()
    onderstel(M)
    bak(M)
    klep(M)
    cilinder(M)
    lading(M)
    hoop(M)
    wiel(M, "karwiel", RK, BK, 24, 0.33)
    M.schrijf(
        "gelekipper",
        dict(
            wielen=dict(kar=[0, YK, RK]),
            assen=[AS, -AS],
            dissel=DISSEL,
            kiep=KIEP,
            klep=KLEP,
            vloer=Z0,
            cilinder=[[1.95, 0.80], [2.15, 1.12]],
            bak=[X0, X1, Y1, Z2],
        ),
    )
