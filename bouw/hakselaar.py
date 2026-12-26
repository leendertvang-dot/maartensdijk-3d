"""Zelfrijdende maïshakselaar. Eigen ontwerp in de vorm van een grote moderne hakselaar, zonder merk en zonder kenteken.

python bouw/hakselaar.py          maakt public/data/hakselaar.bin en hakselaar.json

x = vooruit, y = links, z = omhoog, meters. De vooras, met de grote wielen, staat op x = 0; hij stuurt met de achterwielen.
Losse delen: de maïsbek (draait om zijn ophanging omhoog), een trommel daarin, de uitwerppijp (draait op zijn voet), de klep
aan het eind van de pijp, het stuur en de wielen.
"""

from grotetrekker import ruit
from leven import stel
from trekker import blok, licht, omwenteling, omwenteling_op, pijp, wiel
from voertuig import *

RA, BA, YA = 0.98, 0.37, 1.12  # voorwiel: straal, halve breedte, plek opzij
RV, BV, YV = 0.66, 0.25, 1.10  # achterwiel
AS = -3.05  # plek van de achteras
VLOER = 1.86  # vloer van de cabine
VOET = [-1.12, 3.02]  # hier draait de uitwerppijp: x en hoogte
EIND = [-4.55, 1.72]  # het eind van de pijp, gemeten vanaf de voet als hij naar achteren wijst
OPHANG = [1.62, 0.92]  # hieraan hangt de maïsbek
BREED = 4.5  # zes rijen maïs
TROMMELS = [-1.62, -0.54, 0.54, 1.62]
D = "hakselaar"


def flank(z):
    """zo ver naar buiten zit de zijkant van de motorkap op deze hoogte"""
    return np.minimum(1.266, 1.21 - 0.30 * (np.asarray(z, float) - 2.25))


def romp(M):
    # motorkap: hoog en breed, naar achteren aflopend, met een vouw opzij
    R = Rooster((-4.45, 0, 1.10), (-0.42, 1.42, 3.12), 0.022)
    k = doos(R, (-2.42, 0, 2.06), (1.86, 1.27, 0.86), 0.16)
    k = smax(k, R.z - 0.20 * np.clip(R.x + 4.3, -1, 1.6) + 0.10 * R.y**2 - 2.56, 0.10)
    k = smax(k, np.abs(R.y) + 0.30 * (R.z - 2.25) - 1.21, 0.05)
    k = smax(k, 1.42 + 0.10 * np.clip(-R.x - 2.0, 0, 9) - R.z, 0.05)
    k = smax(k, -R.x - 0.30 * (R.z - 2.0) - 4.16, 0.06)
    # uitsparing boven de voorwielen
    k = smax(k, RA + 0.16 - np.sqrt(R.x**2 + (R.z - RA) ** 2), 0.05)
    stel(M, D, R, recht(k, R.h), 1500, "lak")
    # zwarte band met luchtsleuven opzij, en een groot rooster voor de koeling
    for x0, x1, z0, z1 in ((-3.95, -2.55, 1.66, 2.36),):
        P = rond([(x0, z0), (x1, z0), (x1 + 0.10, z1), (x0 + 0.10, z1)], 0.06, 4)
        V, T, N = plat(P, 0.012, "y", 0.0)
        V[:, 1] += flank(V[:, 2])
        M.spiegel(D, V, T, N, "kunststof", ao=0.7)
        for i in range(15):
            z = z0 + 0.045 + i * 0.043
            y = flank(z) + 0.022
            blok(M, D, (x0 + 0.07, y - 0.016, z), (x1 - 0.03, y + 0.008, z + 0.017), "metaal", True)
        for i in range(1, 4):
            x = x0 + (x1 - x0) * i / 4 + 0.03
            blok(M, D, (x - 0.012, 1.18, z0 + 0.03), (x + 0.012, 1.285, 2.06), "kunststof", True)
    # naden en grepen van de luiken
    for x in (-2.42, -1.42):
        blok(M, D, (x - 0.006, 1.205, 1.60), (x + 0.006, 1.270, 2.04), "kunststof", True)
    blok(M, D, (-2.30, 1.215, 1.82), (-2.12, 1.285, 1.86), "chroom", True)
    # lichte lijn over de hele lengte
    V, T, N = plat([(-2.36, 2.02), (-1.48, 2.02), (-1.40, 2.10), (-2.36, 2.10)], 0.006, "y", 0.0)
    V[:, 1] += flank(V[:, 2]) + 0.004
    M.spiegel(D, V, T, N, "lak2")
    # achterkant: rooster, lampen en trekhaak
    for i in range(11):
        z = 1.62 + i * 0.062
        x = -4.12 + 0.30 * (z - 2.0) - 0.075
        blok(M, D, (x - 0.02, -0.72, z), (x + 0.05, 0.72, z + 0.026), "kunststof")
    for y0, y1, m in ((0.86, 0.95, "achterlicht"), (0.97, 1.05, "knipper")):
        blok(M, D, (-4.30, y0, 1.70), (-4.16, y1, 1.98), m, True)
    blok(M, D, (-4.32, -0.62, 1.12), (-4.02, 0.62, 1.36), "kunststof")
    blok(M, D, (-4.52, -0.07, 0.72), (-3.9, 0.07, 0.80), "metaal")
    # leuning op het dak, langs de loopplank
    for s in (1, -1):
        P = [(-3.55, s * 0.92, 2.64), (-3.55, s * 0.92, 3.02), (-1.72, s * 0.92, 3.10), (-1.72, s * 0.92, 2.76)]
        pijp(M, D, P, 0.017, "metaal", 7)
        pijp(M, D, [(-2.64, s * 0.92, 2.70), (-2.64, s * 0.92, 3.06)], 0.014, "metaal", 6)
    # uitlaat en luchtinlaat bovenop
    pijp(M, D, [(-3.05, -0.48, 2.60), (-3.05, -0.48, 2.94), (-3.16, -0.48, 3.10)], 0.085, "chroom", 14)
    omwenteling_op(M, D, (-3.05, 0.46, 2.62), [(0.0, 0.25), (0.13, 0.24), (0.2, 0.16), (0.2, 0.0)], "kunststof")


def onderstel(M):
    blok(M, D, (-4.0, 0.42, 1.00), (0.75, 0.56, 1.26), "kunststof", True)
    blok(M, D, (-3.2, -0.45, 1.06), (-0.3, 0.45, 1.46), "kunststof")
    pijp(M, D, [(0, -YA + 0.1, RA), (0, YA - 0.1, RA)], 0.19, "kunststof", 14)
    blok(M, D, (-0.30, 0.50, RA - 0.26), (0.30, 0.74, RA + 0.28), "kunststof", True)
    pijp(M, D, [(AS, -YV + 0.1, RV), (AS, YV - 0.1, RV)], 0.10, "kunststof", 12)
    blok(M, D, (AS - 0.16, -0.30, RV - 0.10), (AS + 0.16, 0.30, 1.06), "kunststof")
    for s in (1, -1):
        pijp(M, D, [(AS + 0.18, s * 0.25, RV + 0.04), (AS + 0.18, s * 0.78, RV + 0.02)], 0.035, "chroom", 8)
    # het huis van de messentrommel, met de invoer naar de maïsbek toe
    P = [
        (0.42, 0.58),
        (1.55, 0.50),
        (1.66, 0.62),
        (1.66, 1.24),
        (1.42, 1.40),
        (0.42, 1.74),
        (-0.30, 1.74),
        (-0.30, 0.86),
    ]
    V, T, N = plat(rond(P, 0.07, 4), 0.47, "y")
    M.bij(D, V, T, N, "lak", ao=licht(V, N, 0.4, 1.4))
    for x in (0.62, 1.02, 1.42):
        blok(M, D, (x, 0.47, 0.68), (x + 0.06, 0.50, 1.36), "lak", True)
    for z in (0.74, 1.04):
        pijp(M, D, [(1.67, -0.40, z), (1.67, 0.40, z)], 0.09, "metaal", 12)
    # riemschijf met beschermkap, links
    V, T, N = plat(rond([(0.10, 1.02), (1.18, 0.78), (1.18, 1.16), (0.10, 1.60)], 0.12, 5), 0.05, "y", 0.56)
    M.bij(D, V, T, N, "kunststof", ao=0.85)
    # hefcilinders voor de bek
    for s in (1, -1):
        pijp(M, D, [(0.50, s * 0.60, 0.72), (1.05, s * 0.60, 0.66)], 0.055, "kunststof", 10)
        pijp(M, D, [(1.0, s * 0.60, 0.665), (1.60, s * 0.60, 0.60)], 0.032, "chroom", 9)
    # de koker van het huis naar de voet van de pijp
    P = [(-0.36, 1.60), (-0.20, 1.60), (-0.86, 3.00), (-1.36, 3.00), (-1.10, 2.20)]
    V, T, N = plat(P, 0.20, "y")
    M.bij(D, V, T, N, "lak", ao=0.8)
    omwenteling_op(
        M, D, (VOET[0], 0, 2.70), [(0.0, 0.32), (0.38, 0.32), (0.38, 0.25), (0.34, 0.22), (0.34, 0.0)], "kunststof"
    )
    # spatborden achter de voorwielen
    a = np.radians(np.linspace(78, 165, 11))
    r = RA + 0.09
    for p, q in zip(a[:-1], a[1:]):
        P = [(np.cos(t) * k, RA + np.sin(t) * k) for t, k in ((p, r), (q, r), (q, r + 0.022), (p, r + 0.022))]
        V, T, N = plat(P, 0.36, "y", YA)
        M.spiegel(D, V, T, N, "kunststof", ao=np.where(N[:, 0] * V[:, 0] > 0, 0.9, 0.5))
    # platform en trap links, met leuningen
    blok(M, D, (-0.40, 0.72, VLOER - 0.07), (1.18, 1.52, VLOER - 0.02), "metaal")
    blok(M, D, (-0.40, -1.10, VLOER - 0.07), (1.18, 0.72, VLOER - 0.02), "kunststof")
    for i in range(5):
        z = 0.50 + i * 0.28
        blok(M, D, (1.12 + 0.03 * (4 - i), 1.06, z), (1.34 + 0.03 * (4 - i), 1.52, z + 0.03), "metaal")
    for y in (1.05, 1.53):
        pijp(M, D, [(1.38, y, 0.44), (1.25, y, 1.70), (1.17, y, VLOER), (1.17, y, VLOER + 0.85)], 0.020, "metaal", 7)
    P = [
        (-0.38, 1.50, VLOER - 0.03),
        (-0.38, 1.50, VLOER + 0.92),
        (0.70, 1.50, VLOER + 0.92),
        (0.70, 1.50, VLOER - 0.03),
    ]
    pijp(M, D, P, 0.020, "metaal", 7)
    pijp(M, D, [(-0.38, 1.50, VLOER + 0.46), (0.70, 1.50, VLOER + 0.46)], 0.014, "metaal", 6)
    # tank onder het platform
    R = Rooster((-1.95, 0.55, 0.92), (-0.98, 1.24, 1.60), 0.02)
    stel(M, "half", R, doos(R, (-1.46, 0.90, 1.24), (0.40, 0.28, 0.26), 0.09), 150, "kunststof")


# omtrek van de cabine van voor naar achter, onderkant van het glas
KANT = 0.80
ONDER = [(1.74, 0.0, 1.70), (1.72, 0.30, 1.71), (1.63, 0.58, 1.76), (1.44, KANT, 1.90)]
ZIJ = [(1.44, KANT, 1.90), (0.92, KANT + 0.02, 1.90), (0.42, KANT + 0.02, 1.98)]
ZIJ2 = [(0.42, KANT + 0.02, 1.98), (-0.02, KANT, 2.20), (-0.34, KANT - 0.05, 2.34)]
ACHTER = [(-0.34, KANT - 0.05, 2.34), (-0.42, 0.45, 2.36), (-0.44, 0.0, 2.36)]
DAK = 3.44


def boven(P):
    return [(x - 0.16 * np.clip((x - 0.2) / 1.3, 0, 1), y * 1.05, DAK) for x, y, _ in P]


def cabine(M):
    for P, n in ((ONDER, 6), (ZIJ, 1), (ZIJ2, 1), (ACHTER, 1)):
        P = kromme(P, 4)
        V, T, N = ruit(M, P, boven([tuple(p) for p in P]), n)
        M.spiegel("glas", V, T, N, "kunststof")
        pijp(M, D, [tuple(p) for p in P], 0.02, "pianolak", 6, True)
    for p, r in ((ONDER[-1], 0.034), (ZIJ[-1], 0.028), (ZIJ2[-1], 0.045)):
        pijp(M, D, [p, *boven([p])], r, "pianolak", 8, True)
    blok(M, D, (0.52, KANT + 0.02, 2.16), (0.56, KANT + 0.05, 2.40), "chroom", True)
    # onderkant van de cabine: vloer, voorkant en zijkanten
    P = [
        (-0.44, VLOER - 0.02),
        (1.55, VLOER - 0.20),
        (1.72, 1.70),
        (1.60, 1.80),
        (1.44, 1.90),
        (0.42, 1.98),
        (-0.02, 2.20),
        (-0.34, 2.34),
        (-0.44, 2.36),
    ]
    V, T, N = plat(P, 0.012, "y", KANT)
    M.spiegel(D, V, T, N, np.where(N[:, 1] < -0.5, MAT["stof"], MAT["lak"]), ao=0.85)
    blok(M, D, (-0.44, -KANT, VLOER - 0.05), (1.50, KANT, VLOER), "tapijt")
    blok(M, D, (-0.46, -KANT, VLOER - 0.02), (-0.42, KANT, 2.36), "kunststof")
    # dak: dikke rand met lampen rondom
    R = Rooster((-0.80, 0, 3.34), (1.90, 1.08, 3.84), 0.018)
    dak = doos(R, (0.52, 0, 3.56), (1.16, 0.94, 0.17), 0.12)
    dak = smax(dak, R.z + 0.08 * R.y**2 + 0.05 * (R.x - 0.4) ** 2 - 3.71, 0.05)
    dak = smax(dak, R.x + 0.24 * R.y**2 - 1.70, 0.05)
    # onder een zwarte rand voor de lampen, daarboven de kap
    stel(M, D, R, smax(dak + 0.012, R.z - 3.545, 0.004), 320, "pianolak")
    stel(M, D, R, smax(dak, 3.545 - R.z, 0.012), 420, "lak")
    for y in (0.12, 0.36, 0.60):
        x = 1.70 - 0.24 * (y + 0.08) ** 2
        blok(M, D, (x - 0.05, y, 3.455), (x + 0.008, y + 0.17, 3.525), "wit", True)
        blok(M, D, (-0.652, y, 3.455), (-0.60, y + 0.14, 3.52), "wit", True)
    for y in (0.70, -0.70):
        omwenteling_op(
            M, D, (-0.36, y, 3.64), [(0.0, 0.135), (0.03, 0.13), (0.065, 0.1), (0.07, 0.0), (0.0, 0.0)], "knipper"
        )
    omwenteling_op(M, D, (1.05, 0, 3.66), [(0.0, 0.11), (0.03, 0.11), (0.09, 0.08), (0.1, 0.0), (0.0, 0.0)], "velg")
    # koplampen onder de voorruit
    for y in (0.40, 0.62):
        blok(M, D, (1.60 - 0.20 * (y - 0.40), y, 1.56), (1.70 - 0.30 * (y - 0.40), y + 0.17, 1.66), "koplamp", True)
    blok(M, D, (1.30, -0.84, 1.54), (1.62, 0.84, 1.69), "kunststof")
    # spiegels en ruitenwisser
    pijp(M, D, [(1.34, 0.86, 3.40), (1.72, 1.26, 3.36), (1.74, 1.30, 3.18)], 0.018, "pianolak", 6, True)
    for q, dik, x, m in ((0.0, 0.03, 1.76, "pianolak"), (0.02, 0.004, 1.727, "spiegel")):
        V, T, N = plat(
            rond([(1.17 + q, 2.62 + q), (1.43 - q, 2.62 + q), (1.43 - q, 3.18 - q), (1.17 + q, 3.18 - q)], 0.05, 4),
            dik,
            "x",
            x,
        )
        M.spiegel(D, V, T, N, m)
    pijp(M, D, [(1.76, 0.05, 1.74), (1.68, -0.30, 2.42)], 0.009, "kunststof", 5)


def binnen(M):
    R = Rooster((-0.36, 0, VLOER), (0.60, 0.36, 3.10), 0.02)
    s = doos(R, (0.30, 0, 2.28), (0.25, 0.25, 0.07), 0.05)
    s = smin(
        s,
        smax(np.abs(R.x + 0.14 * (R.z - 2.3) - 0.03) - 0.06, doos(R, (0, 0, 2.62), (0.3, 0.24, 0.36), 0.09), 0.05),
        0.04,
    )
    s = np.minimum(s, doos(R, (0.28, 0, 2.05), (0.17, 0.17, 0.20), 0.03))
    stel(
        M,
        D,
        R,
        s,
        200,
        lambda v, n: np.where(v[:, 2] < 2.2, MAT["kunststof"], np.where(abs(v[:, 1]) > 0.18, MAT["leer"], MAT["stof"])),
    )
    # armleuning met joystick, en een kast met een scherm
    blok(M, D, (0.20, -0.42, 2.42), (0.74, -0.30, 2.49), "kunststof")
    pijp(M, D, [(0.66, -0.36, 2.49), (0.70, -0.36, 2.62)], [0.018, 0.036], "remklauw", 9)
    pijp(M, D, [(0.72, -0.42, 2.46), (0.92, -0.52, 2.66)], 0.014, "kunststof", 6)
    V, T, N = plat(rond([(-0.66, 2.62), (-0.40, 2.62), (-0.40, 2.82), (-0.66, 2.82)], 0.015, 3), 0.014, "x", 0.96)
    M.bij(D, V, T, N, "pianolak")
    pijp(M, D, [(1.36, 0, VLOER), (1.20, 0, 2.30), (1.00, 0, 2.52)], 0.042, "kunststof", 9)
    a = np.linspace(0, 2 * np.pi, 25)
    pijp(M, "stuur", [(0.19 * np.cos(q), 0.19 * np.sin(q), 0) for q in a], 0.015, "leer", 7)
    for q in (0.5, 2.64, 4.71):
        pijp(M, "stuur", [(0, 0, -0.02), (0.185 * np.sin(q), 0.185 * np.cos(q), 0)], 0.012, "metaal", 6)


def koker(M, deel, P, W, H, mat, dicht=0.0):
    """rechthoekige koker langs punten (x, z) in het vlak y = 0; W en H per punt. dicht: zo donker is de onderkant"""
    P = np.array(P, float)
    n = len(P)
    W, H = np.broadcast_to(W, n), np.broadcast_to(H, n)
    t = np.gradient(P, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    u = np.stack([-t[:, 1], t[:, 0]], 1)
    u = u * np.where(u[:, 1:2] < 0, -1, 1) if (u[:, 1] < 0).mean() > 0.5 else u
    o = lambda a, b: np.column_stack([P[:, 0] + u[:, 0] * H / 2 * b, W / 2 * a, P[:, 1] + u[:, 1] * H / 2 * b])
    op, zij = np.column_stack([u[:, 0], 0 * W, u[:, 1]]), np.tile([0.0, 1, 0], (n, 1))
    for (a, b), N, ao in (
        ((o(-1, 1), o(1, 1)), op, 0.95),
        ((o(-1, -1), o(1, -1)), -op, 0.55 - dicht),
        ((o(1, -1), o(1, 1)), zij, 0.85),
        ((o(-1, -1), o(-1, 1)), -zij, 0.85),
    ):
        V = np.vstack([a, b])
        i = np.arange(n - 1)
        T = np.vstack([np.stack([i, i + 1, i + n + 1], 1), np.stack([i, i + n + 1, i + n], 1)])
        e = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
        N = np.vstack([N, N])
        if (e * N[T[:, 0]]).sum() < 0:
            T = T[:, ::-1]
        M.bij(deel, V, T, N, mat, ao=ao)


def uitwerppijp(M):
    """de voet staat op nul; hij wijst naar achteren (-x) en buigt aan het eind naar beneden"""
    omwenteling_op(M, "pijp", (0, 0, 0), [(0.0, 0.12), (0.3, 0.12), (0.33, 0.1), (0.33, 0.0), (0.0, 0.0)], "metaal")
    P = kromme(
        [
            (0.02, 0.05),
            (-0.02, 0.50),
            (-0.28, 1.00),
            (-0.90, 1.42),
            (-1.9, 1.74),
            (-3.0, 1.93),
            (-3.9, 1.93),
            (-4.35, 1.83),
            EIND,
        ],
        5,
    )
    n = len(P)
    s = np.linspace(0, 1, n)
    koker(M, "pijp", P, 0.40 - 0.10 * s, 0.36 - 0.12 * s, "lak")
    # rug en flenzen
    t = np.gradient(P, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    for i in (6, 14, 22, 30, 37):
        b, h = 0.40 - 0.10 * s[i] + 0.06, 0.36 - 0.12 * s[i] + 0.06
        koker(M, "pijp", [P[i] - t[i] * 0.025, P[i], P[i] + t[i] * 0.025], b, h, "kunststof")
    # de cilinder die hem optilt, en een stang voor de klep
    pijp(M, "pijp", [(-0.20, 0, 0.12), (-0.62, 0, 0.72)], 0.048, "kunststof", 9)
    pijp(M, "pijp", [(-0.58, 0, 0.66), (-0.98, 0, 1.24)], 0.028, "chroom", 8)
    q = np.stack([-t[:, 1], t[:, 0]], 1)
    q *= np.sign(q[:, 1:2])
    pijp(
        M,
        "pijp",
        [(a[0], 0, a[1]) for a in (P[i] + q[i] * (0.215 - 0.06 * s[i]) for i in range(24, n - 1, 3))],
        0.014,
        "metaal",
        6,
    )
    # werklamp en camera bij het eind
    blok(M, "pijp", (-4.02, 0.16, 1.74), (-3.92, 0.26, 1.82), "wit")
    # de klep aan het eind stuurt de straal omlaag; hij draait om zijn bovenrand
    Q = [(0.0, 0.0), (-0.16, -0.05), (-0.30, -0.15), (-0.40, -0.28)]
    koker(M, "uitwerpklep", kromme(Q, 4), 0.33, 0.03, "lak")
    for y in (0.165, -0.165):
        V, T, N = plat(
            [(0.02, 0.0), (-0.16, -0.05), (-0.30, -0.15), (-0.40, -0.28), (-0.22, -0.24), (0.0, -0.16)], 0.008, "y", y
        )
        M.bij("uitwerpklep", V, T, N, "lak", ao=0.8)


def maisbek(M):
    """zes rijen breed; de ophanging staat op nul en de bek steekt naar voren"""
    d = "bek"
    b = BREED / 2
    # achterwand met een opening naar het invoerhuis
    for a, c in ((0.48, b),):
        blok(M, d, (0.06, a, -0.62), (0.14, c, 0.36), "lak", True)
    blok(M, d, (0.06, -0.48, 0.20), (0.14, 0.48, 0.36), "lak")
    blok(M, d, (0.0, -b, 0.34), (0.16, b, 0.46), "lak")
    blok(M, d, (-0.02, -b, -0.70), (0.20, b, -0.60), "kunststof")
    for y in np.linspace(0.62, b - 0.08, 5):
        blok(M, d, (0.0, y - 0.03, -0.62), (0.06, y + 0.03, 0.36), "lak", True)
    # haken aan het invoerhuis
    for y in (0.40,):
        blok(M, d, (-0.02, y - 0.05, 0.18), (0.06, y + 0.05, 0.40), "metaal", True)
    # beugel die de maïs vooroverduwt
    pijp(
        M,
        d,
        [(0.10, b - 0.1, 0.44), (0.62, b - 0.1, 0.98), (0.92, b - 0.25, 1.06), (0.92, 0, 1.06)],
        0.032,
        "lak",
        9,
        True,
    )
    for y in (0.75,):
        pijp(M, d, [(0.10, y, 0.44), (0.58, y, 0.94), (0.92, y, 1.06)], 0.024, "lak", 8, True)
    # vloer onder de trommels
    blok(M, d, (0.14, -b, -0.80), (1.16, b, -0.75), "metaal")
    # lange punten tussen de rijen en brede aan de buitenkant
    for i, y in enumerate(np.linspace(-b + 0.12, b - 0.12, 7)):
        buiten = i in (0, 6)
        L, h, w = (1.98, 0.56, 0.17) if buiten else (1.82, 0.36, 0.15)
        R = Rooster((0.70, -0.24, -0.92), (2.10, 0.24, 0.02), 0.020)
        # een kegel: puntig van voren, naar achteren hoger en breder
        u = np.clip((L - R.x) / (L - 0.75), 0, 1.2)
        ho, br = 0.035 + h * u**0.9, 0.022 + w * u**0.75
        g = np.sqrt((R.y / br) ** 2 + ((R.z + 0.84 - ho * 0.42) / (ho * 0.62)) ** 2) - 1
        g = smax(g * np.minimum(br, ho) * 0.8, -0.86 - R.z, 0.02)
        g = smax(smax(g, R.x - L, 0.02), 0.76 - R.x, 0.02)
        q = stel(M, d, R, g, 90, "lak2" if not buiten else "lak")
        q["V"][:, 1] += y
    # zijborden
    for s in (1, -1):
        P = [(0.0, -0.78), (0.95, -0.80), (0.86, -0.30), (0.30, 0.30), (0.0, 0.46)]
        V, T, N = plat(rond(P, 0.05, 3), 0.025, "y", s * (b + 0.02))
        M.bij(d, V, T, N, "lak", ao=licht(V, N, -0.8, 0.4))
        blok(M, d, (0.30, s * (b + 0.045) - 0.004, -0.42), (0.58, s * (b + 0.045) + 0.004, -0.14), "remklauw")
        for i in range(2):
            z = -0.40 + i * 0.14
            blok(M, d, (0.31, s * (b + 0.05) - 0.004, z), (0.57, s * (b + 0.05) + 0.004, z + 0.05), "lak2")


def trommel(M):
    """staande trommel met vier rijen tanden, en onderaan een snel mes"""
    P = [
        (-0.74, 0.0),
        (-0.74, 0.50),
        (-0.71, 0.50),
        (-0.70, 0.36),
        (-0.30, 0.31),
        (0.05, 0.29),
        (0.12, 0.20),
        (0.13, 0.0),
    ]
    V, T, N = draai([(r, z) for z, r in P], 26, "z")
    e = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    if (e * N[T[:, 0]]).sum() < 0:
        T = T[:, ::-1]
    uit = np.column_stack([V[:, 0], V[:, 1], 0 * V[:, 0]])
    if (N * uit).sum() < 0:
        N, T = -N, T[:, ::-1]
    M.bij("trommel", V, T, N, np.where(V[:, 2] < -0.70, MAT["metaal"], MAT["kunststof"]), ao=0.85)
    for z, r in ((-0.55, 0.47), (-0.36, 0.45), (-0.16, 0.43), (0.02, 0.41)):
        for i in range(12):
            a, w, c = i * np.pi / 6 + z, 0.13, 0.28
            # de tand buigt van de draairichting af
            P = [
                (np.cos(a - w) * c, np.sin(a - w) * c),
                (np.cos(a + w) * c, np.sin(a + w) * c),
                (np.cos(a - 0.14) * r, np.sin(a - 0.14) * r),
            ]
            V, T, N = plat(P, 0.011, "z", z)
            M.bij("trommel", V, T, N, "metaal", ao=0.9)


if __name__ == "__main__":
    M = Model()
    romp(M)
    onderstel(M)
    cabine(M)
    binnen(M)
    uitwerppijp(M)
    maisbek(M)
    trommel(M)
    for q in M.delen.pop("half"):
        M.spiegel(D, q["V"], q["T"], q["N"], q["m1"], ao=q["ao"], binnen=q["bin"])
    wiel(M, "voorwiel", RA, BA, 20, 0.56)
    wiel(M, "achterwiel", RV, BV, 18, 0.36)
    M.schrijf(
        "hakselaar",
        dict(
            wielen=dict(voor=[0, YA, RA], achter=[AS, YV, RV]),
            voet=VOET,
            eind=EIND,
            ophang=OPHANG,
            trommels=[[0.66, y] for y in TROMMELS],
            breed=BREED,
            voor=OPHANG[0] + 1.98,
            achter=-4.52,
            stoel=[0.30, 2.36],
            stuur=[0.98, 0, 2.54],
            stuurhoek=0.7,
        ),
    )
