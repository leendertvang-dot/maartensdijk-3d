"""De Chinook: transporthelikopter met twee rotoren achter elkaar. Zelf nagemaakt uit de bekende maten, zonder opschriften.

python bouw/chinook.py       maakt public/data/chinook.bin en chinook.json
python bouw/chinook.py snel  hetzelfde, grover, om snel iets te proberen

x = vooruit, y = links, z = omhoog, meters. De wielen staan op z = 0. Romp 15,5 lang, rotoren 18,3 breed.
"""

import sys

import fast_simplification
from f35 import ring
from leven import stel
from trekker import blok, omwenteling, pijp
from voertuig import *

H = 0.07 if "snel" in sys.argv else 0.024
OOG = (6.12, 0.50, 2.28)
VOOR = (5.95, 0.0, 4.42)  # harten van de rotoren
ACHTER = (-5.95, 0.0, 5.62)
STRAAL = 9.15
SCHAAL = 1.25  # een blad is langer dan een model mag zijn: kleiner opgeslagen, in de site weer vergroot
KNUPPELS = ((6.72, 0.50), (6.72, -0.50))
m = np.maximum
k2 = lambda a, b: np.stack([a, b], 1)

# x, halve breedte, bovenkant, onderkant
ROMP = [
    (7.80, 0.16, 1.66, 1.36),
    (7.68, 0.48, 1.90, 1.06),
    (7.40, 0.78, 2.12, 0.84),
    (7.00, 0.98, 2.42, 0.68),
    (6.50, 1.09, 2.82, 0.59),
    (6.00, 1.14, 3.02, 0.55),
    (5.20, 1.15, 3.08, 0.54),
    (-4.40, 1.15, 3.08, 0.54),
    (-5.20, 1.14, 3.08, 0.74),
    (-6.20, 1.10, 3.08, 1.28),
    (-7.20, 1.00, 3.06, 1.88),
    (-7.75, 0.86, 3.00, 2.24),
]
B, TOP, ONDER = [trap(*[(r[0], r[i]) for r in ROMP]) for i in (1, 2, 3)]


def doorsnede(x):
    b, t, o = B(x), TOP(x), ONDER(x)
    h = t - o
    P = [(0, t), (0.50 * b, t - 0.01 * h), (0.86 * b, t - 0.07 * h), (1.0 * b, t - 0.24 * h), (1.03 * b, t - 0.5 * h)]
    P += [(1.0 * b, o + 0.22 * h), (0.88 * b, o + 0.05 * h), (0.55 * b, o), (0, o)]
    return bspline(spiegel(P), 6)


# zijaanzicht van de twee torens onder de rotoren
VTOREN = bspline(
    [(7.0, 2.3), (6.75, 3.1), (6.5, 3.75), (6.2, 4.12), (5.6, 4.12), (5.0, 3.85), (4.0, 3.35), (2.9, 3.05), (2.9, 2.3)],
    8,
)
ATOREN = bspline(
    [
        (-2.7, 2.6),
        (-3.2, 3.2),
        (-4.4, 3.65),
        (-4.95, 4.4),
        (-5.3, 5.2),
        (-5.8, 5.42),
        (-6.6, 5.36),
        (-7.35, 4.85),
        (-7.6, 3.8),
        (-7.7, 2.9),
        (-7.4, 2.4),
    ],
    8,
)

KLEP = (-4.56, 0.0, float(ONDER(-4.56)) + 0.03)  # scharnier van de laadklep
KLEP_EIND = -7.46

# ruiten: voorruit (y, z), zijruit en kinruit (x, z)
VOORRUIT = rond([(0.045, 1.98), (0.72, 1.95), (0.97, 2.12), (0.90, 2.62), (0.045, 2.78)], [0.03, 0.1, 0.1, 0.12, 0.03])
ZIJRUIT = rond([(6.82, 1.92), (6.52, 2.52), (5.72, 2.60), (5.72, 1.80), (6.70, 1.78)], [0.06, 0.12, 0.08, 0.08, 0.06])
KINRUIT = rond([(7.52, 1.36), (7.42, 1.72), (6.98, 1.62), (6.95, 1.10), (7.28, 1.06)], 0.09)
DEUR = rond([(4.95, 0.86), (4.95, 2.56), (4.05, 2.56), (4.05, 0.86)], 0.12)
PATRIJS = [(x, 2.02) for x in (2.9, 1.3, -0.3, -1.9, -3.5)]


def romp(M):
    R = Rooster((-8.05, 0, 0.42), (7.95, 1.98, 5.55), H)
    G = recht(R.loft(doorsnede), H)
    G = smax(smax(G, -7.72 - R.x, 0.12), R.x - 7.80, 0.05)
    dv = 0.50 - 0.16 * np.clip((R.z - 3.0) / 1.1, 0, 1) - 0.10 * np.clip((R.x - 6.2) / 0.8, 0, 1)
    G = smin(G, smax(R.vlak(VTOREN, "xz"), R.y - dv, 0.16), 0.16)
    da = 0.62 - 0.26 * np.clip((R.z - 3.1) / 2.2, 0, 1) - 0.20 * np.clip((-R.x - 6.4) / 1.4, 0, 1)
    G = smin(G, smax(R.vlak(ATOREN, "xz"), R.y - da, 0.18), 0.18)
    # tunnel met de aandrijfas over het dak
    G = smin(G, doos(R, (0.3, 0, 3.08), (4.2, 0.27, 0.20), 0.09), 0.06)
    # tanks langs de onderkant, met ronde koppen
    tank = smin(
        staaf(R, (2.75, 1.33, 1.02), (-4.3, 1.33, 1.02), 0.40), doos(R, (-0.8, 1.30, 1.02), (3.9, 0.46, 0.40), 0.3), 0.1
    )
    G = smin(G, tank, 0.07)
    buiten = np.ascontiguousarray(np.broadcast_to(G, R.n), np.float32)
    zacht = gaussian_filter(buiten, 0.05 / H)
    # cockpit uithollen, met een schot erachter
    holte = m(m(buiten + 0.06, m(5.05 - R.x, R.x - 7.45)), m(1.02 - R.z, R.z - 2.86))
    g = smax(buiten, -holte, 0.012)
    # laadruim, tot in de staart; de vloer ligt net boven het scharnier van de klep
    ruim = m(m(buiten + 0.09, m(KLEP_EIND - 0.02 - R.x, R.x - 4.93)), m(0.74 - R.z, R.z - 2.82))
    g = smax(g, -ruim, 0.02)
    # het gat voor de klep, in de schuine onderkant van de staart
    kl = lambda x, y, z: m(m(KLEP_EIND - x, x - KLEP[0]), m(np.abs(y) - 0.90, z - ONDER(x) - 0.5))
    g = smax(g, -opening(R, buiten, zacht, kl, 0.45), 0.010)
    vr = lambda x, y, z: m(afst(VOORRUIT, k2(y, z)), 6.35 - x)
    zr = lambda x, y, z: m(afst(ZIJRUIT, k2(x, z)), 0.72 - y)
    kr = lambda x, y, z: m(afst(KINRUIT, k2(x, z)), 0.30 - y)
    ruiten = (vr, zr, kr)
    for fn in ruiten:
        g = smax(g, -opening(R, buiten, zacht, fn, 0.13), 0.010)
    g = np.ascontiguousarray(g, np.float32)
    V, T = huid(R, g, 10500)
    # een keer is niet genoeg bij zulke dunne wanden: nog eens vereenvoudigen
    V, T = fast_simplification.simplify(V.astype(np.float32), T.astype(np.int32), 1 - 9500 / len(T), agg=4)
    V = np.array(V, np.float64)
    V[np.abs(V[:, 1]) < H * 0.02, 1] = 0
    V, T = heel(V, np.array(T))
    N = norm(R, gaussian_filter(g, 1.1), V)
    b = R.lees(buiten, V) + 0.035
    v, f, n = knip(V, T, b, N)
    M.bij(
        "romp",
        v,
        f,
        n,
        "tapijt",
        "kunststof",
        vlak=1.12 - v[:, 2],
        binnen=1,
        ao=0.25 + 0.6 * zicht(R, g, v, n, 64, 1.2),
    )
    v, f, n = knip(V, T, -b, N)
    x, y, z = v.T
    ay = np.abs(y)
    zij = (ay > 0.8) & (z > 0.75) & (z < 2.85) & (x < 5.2)
    naad = np.where(zij, dichtst(x - 3.7, x - 2.1, x - 0.5, x + 1.1, x + 2.7, x + 4.3, z - 2.62, z - 1.55), 1.0)
    # de deur zit rechts, de laadklep onder de staart
    naad = np.where(zij & (y < 0) & (x > 3.85), afst(DEUR, k2(x, z)), naad)
    naad = np.where((n[:, 2] < -0.3) & (x < -4), dichtst(x + 4.5, x + 7.5, ay - 0.92), naad)
    naad = np.where((z > 3.5) & (ay > 0.1), dichtst(x - 5.2, x + 5.1, x + 6.9, z - 3.75, z - 4.6), naad)
    naad = np.where((z > 3.12) & (abs(x) < 3), dichtst(x - 2, x, x + 2), naad)
    M.bij("romp", v, f, n, "jas", "broek", naad, 0.62 - z, ao=0.3 + 0.7 * zicht(R, g, v, n, 72, 1.4))
    # de klep zelf is een plak van dezelfde huid
    K = m(m(buiten - 0.002, -buiten - 0.075), kl(R.x, R.y, R.z) + 0.012)
    K = np.ascontiguousarray(np.broadcast_to(K, R.n), np.float32)
    v, f = heel(*huid(R, K, 900))
    n = norm(R, gaussian_filter(K, 0.8), v)
    M.bij("klep", v - KLEP, f, n, np.where(n[:, 2] < 0.2, MAT["jas"], MAT["kunststof"]))
    # dwarsribbels voor de grip
    for x_ in np.arange(-7.2, -4.7, 0.32):
        d = (ONDER(x_ + 0.05) - ONDER(x_ - 0.05)) / 0.1
        z_ = float(ONDER(x_)) + 0.075 * np.hypot(1, d)
        pijp(M, "klep", [(x_ - KLEP[0], -0.74, z_ - KLEP[2]), (x_ - KLEP[0], 0.74, z_ - KLEP[2])], 0.016, "metaal", 6)
    # glas
    Vg, Tg = huid(R, buiten + 0.01, 5000)
    Ng = R.normaal(zacht, Vg)
    for fn in ruiten:
        v, f, n = knip(Vg, Tg, fn(*Vg.T) - 0.015, Ng)
        M.spiegel("glas", v, f, n, "stof")
        for keten in randen(v, f):
            if len(keten) > 10:
                a = buis(strook(keten, 0.08, 1), 0.02, 6)
                M.spiegel("romp", *a, "kunststof")

    def flank(x_, z_):
        ys = np.linspace(1.9, 0.3, 400)
        return ys[np.argmax(R.lees(buiten, np.stack([ys * 0 + x_, ys, ys * 0 + z_], 1)) < 0)]

    # ronde ramen van het laadruim: donker en glanzend, in een rand
    for x_, z_ in PATRIJS:
        y_ = flank(x_, z_)
        for P, mat in (
            ([(0.0, 0.016), (0.20, 0.010)], "pianolak"),
            ([(0.195, 0.0), (0.205, 0.026), (0.245, 0.022), (0.26, -0.02)], "kunststof"),
        ):
            W = Model()
            omwenteling(W, "w", P, 20, mat)
            q = W.delen["w"][0]
            if (q["N"][:, 1].mean() < 0) and mat == "pianolak":
                q["N"], q["T"] = -q["N"], q["T"][:, ::-1]
            M.spiegel("romp", q["V"] + [x_, y_, z_], q["T"], q["N"], mat)
    return R, g


def motoren(M):
    """twee turbines hoog tegen de achterste toren"""
    for s in (1, -1):
        o = np.array([-5.0, 1.12 * s, 3.62])
        W = Model()
        ring(
            W,
            "w",
            [(0.25, 1.28), (0.33, 1.30), (0.42, 1.12), (0.46, 0.6), (0.46, -0.5), (0.40, -1.0), (0.31, -1.32)],
            24,
            "jas",
            0.85,
        )
        ring(W, "w", [(0.29, -1.32), (0.25, -0.8), (0.0, -0.75)], 20, "kunststof", 0.3)
        ring(W, "w", [(0.0, 0.95), (0.27, 1.27)], 20, "kunststof", 0.3)
        # bol rooster voor de inlaat
        ring(W, "w", [(0.0, 1.62), (0.18, 1.57), (0.30, 1.42), (0.34, 1.22)], 20, "metaal", 0.6)
        for q in W.delen["w"]:
            q["naad"] = 0
            M.bij("romp", q["V"] + o, q["T"], q["N"], q["m1"], ao=q["ao"])
        for x_ in (-4.55, -5.55):
            blok(M, "romp", (x_ - 0.16, min(0.3 * s, 0.95 * s), 3.42), (x_ + 0.16, max(0.3 * s, 0.95 * s), 3.70), "jas")


def onderstel(M):
    for x_, y_, r, dubbel in ((2.35, 1.42, 0.33, True), (-4.05, 1.52, 0.33, False)):
        for s in (1, -1):
            for d in (-0.17, 0.17) if dubbel else (0.0,):
                W = Model()
                b = 0.11
                omwenteling(
                    W,
                    "w",
                    [(r * 0.55, b), (r * 0.88, b), (r, b * 0.5), (r, -b * 0.5), (r * 0.88, -b), (r * 0.55, -b)],
                    22,
                    "rubber",
                )
                omwenteling(W, "w", [(r * 0.56, b * 0.9), (r * 0.3, b * 0.6), (0.01, b * 0.7)], 14, "velg")
                omwenteling(W, "w", [(r * 0.56, -b * 0.9), (r * 0.3, -b * 0.6), (0.01, -b * 0.7)], 14, "velg")
                for q in W.delen["w"]:
                    M.bij("romp", q["V"] + [x_, y_ * s + d, r], q["T"], q["N"], q["m1"], ao=q["ao"] * 0.8)
            pijp(M, "romp", [(x_, y_ * s - 0.24, r), (x_, y_ * s + 0.24, r)], 0.05, "metaal", 8)
            pijp(
                M,
                "romp",
                [(x_, y_ * s - (0 if dubbel else 0.2 * s), r), (x_ + 0.05, y_ * s - (0 if dubbel else 0.2 * s), 0.85)],
                0.065,
                "metaal",
                10,
            )


def klein(M):
    """lampen, antennes, spiegels en de masten van de rotoren"""
    for (x, y, z), top in ((VOOR, 3.95), (ACHTER, 5.25)):
        pijp(M, "romp", [(x, y, top), (x, y, z)], 0.13, "metaal", 16)
        pijp(M, "romp", [(x, y, z - 0.30), (x, y, z - 0.22)], 0.30, "metaal", 20)
    blok(M, "romp", (0.1, 1.72, 1.02), (0.3, 1.80, 1.10), "rood")
    blok(M, "romp", (0.1, -1.80, 1.02), (0.3, -1.72, 1.10), "groen")
    blok(M, "romp", (-7.72, -0.04, 3.55), (-7.54, 0.04, 3.63), "wit")
    blok(M, "romp", (-6.75, -0.05, 5.34), (-6.62, 0.05, 5.46), "zwaai")
    for y in (0.42, -0.42):
        W = Model()
        ring(W, "w", [(0.0, 0.03), (0.08, 0.02), (0.11, -0.03)], 14, "koplamp", 1)
        q = W.delen["w"][0]
        M.bij("romp", q["V"] + [7.60, y, 1.13], q["T"], q["N"], "koplamp")
    pijp(M, "romp", [(7.55, 0.62, 1.42), (7.70, 0.66, 1.42), (8.05, 0.66, 1.42)], 0.018, "metaal", 6, True)
    V, T, N = plat([(1.0, 0.56), (0.72, 0.56), (0.66, 0.26), (0.82, 0.26)], 0.012)
    M.bij("romp", V, T, N, "kunststof")
    pijp(M, "romp", [(3.6, 1.22, 2.80), (-3.6, 1.22, 2.80)], 0.014, "kunststof", 5)


def cockpit(M):
    D = "binnen"
    for y in (0.50, -0.50):
        blok(M, D, (5.72, y - 0.25, 1.46), (6.24, y + 0.25, 1.60), "stof")
        blok(M, D, (5.80, y - 0.18, 1.02), (6.12, y + 0.18, 1.46), "kunststof")
        V, T, N = plat([(5.78, 1.56), (5.66, 1.58), (5.50, 2.26), (5.62, 2.28)], 0.24, "y", y)
        M.bij(D, V, T, N, "stof")
        V, T, N = plat([(5.60, 2.30), (5.49, 2.30), (5.46, 2.52), (5.55, 2.52)], 0.13, "y", y)
        M.bij(D, V, T, N, "stof")
        for d in (0.12, -0.12):
            blok(M, D, (7.00, y + d - 0.05, 1.12), (7.03, y + d + 0.05, 1.28), "velg")
        # hendel links van elke stoel
        pijp(M, D, [(5.95, y + 0.31, 1.32), (6.30, y + 0.31, 1.56)], 0.014, "metaal", 7)
        pijp(M, D, [(6.30, y + 0.31, 1.56), (6.42, y + 0.31, 1.62)], 0.024, "kunststof", 8)
    # dashboard over de hele breedte, middenconsole en een paneel boven het hoofd
    V, T, N = plat([(6.84, 1.30), (6.74, 1.90), (6.70, 1.985), (6.78, 2.0), (7.12, 1.90), (7.16, 1.30)], 0.80, "y")
    M.bij(D, V, T, N, "stof")
    V, T, N = plat([(6.86, 1.62), (6.20, 1.42), (5.95, 1.38), (5.95, 1.04), (6.86, 1.04)], 0.17, "y")
    M.bij(D, V, T, N, "kunststof")
    blok(M, D, (5.95, -0.20, 2.66), (6.38, 0.20, 2.72), "stof")
    for i in range(15):
        c = [6.02 + (i // 3) * 0.075, (i % 3 - 1) * 0.10, 2.655]
        pijp(M, D, [c, [c[0] + 0.006, c[1], c[2] - 0.03]], 0.007, "rood" if i == 7 else "velg", 6)
    for i in range(12):
        x = 6.12 + (i // 3) * 0.17
        z = 1.40 + (x - 6.0) * 0.255
        pijp(
            M,
            D,
            [(x, (i % 3 - 1) * 0.10, z), (x, (i % 3 - 1) * 0.10, z + 0.035)],
            0.013,
            "velg" if i % 4 else "rood",
            7,
        )
    # voor elke vlieger klokken en een kaart
    h = 0.165
    nn = np.array([-np.cos(h), 0, -np.sin(h)]) * [1, 1, -1]
    w = np.array([-np.sin(h), 0, np.cos(h)]) * 0.125
    for y in (0.46, -0.46):
        for d, uv in ((0.165, (0, 0, 0.5, 1)), (-0.165, (0.5, 0, 1, 1))):
            c, u = np.array([6.775, y + d, 1.70]), np.array([0, -0.150, 0])
            for e, mat, o in ((1.07, "pianolak", 0.004), (1.0, "scherm", 0.008)):
                v = np.array([c - u * e - w * e, c + u * e - w * e, c + u * e + w * e, c - u * e + w * e]) + nn * o
                q = np.array([(uv[0], uv[1]), (uv[2], uv[1]), (uv[2], uv[3]), (uv[0], uv[3])])
                M.bij(D, v, np.array([[0, 1, 2], [0, 2, 3]]), np.tile(nn, (4, 1)), mat, uv=q)
    # stuurknuppel: nulpunt op de vloer
    pijp(M, "knuppel", kromme([(0, 0, 0), (-0.02, 0, 0.25), (-0.10, 0, 0.45), (-0.14, 0, 0.56)], 5), 0.015, "metaal", 8)
    pijp(M, "knuppel", kromme([(-0.14, 0, 0.55), (-0.14, 0, 0.62), (-0.12, 0, 0.70)], 4), 0.024, "kunststof", 9)


def laadruim(M):
    """klapbanken langs de wanden, spanten en rollenbanen op de vloer"""
    D = "binnen"
    for s in (1, -1):
        for x_ in np.arange(-3.9, 4.3, 0.62):
            blok(M, D, (x_, min(0.60 * s, 0.98 * s), 1.18), (x_ + 0.56, max(0.60 * s, 0.98 * s), 1.22), "stof")
            blok(M, D, (x_, min(0.99 * s, 1.02 * s), 1.24), (x_ + 0.56, max(0.99 * s, 1.02 * s), 1.80), "stof")
        pijp(M, D, [(-3.95, 0.60 * s, 1.19), (4.6, 0.60 * s, 1.19)], 0.017, "metaal", 6)
        for x_ in np.arange(-3.95, 4.7, 1.24):
            pijp(M, D, [(x_, 0.60 * s, 1.19), (x_, 0.62 * s, 0.74)], 0.013, "metaal", 5)
        blok(M, D, (-4.45, min(0.30 * s, 0.38 * s), 0.74), (4.7, max(0.30 * s, 0.38 * s), 0.755), "metaal")


def rotor(M, deel, kop, s):
    """drie bladen; s = -1 draait de andere kant op. Maten gedeeld door SCHAAL"""
    q = 1 / SCHAAL
    pijp(
        M, kop, [(0, 0, -0.16 * q), (0, 0, 0.12 * q), (0, 0, 0.20 * q)], [0.24 * q, 0.24 * q, 0.13 * q], "kunststof", 18
    )
    L = np.array([1.35, 1.75, 2.3, 4.0, 6.0, 8.0, 8.9, STRAAL])
    kd = np.array([0.24, 0.55, 0.81, 0.81, 0.81, 0.81, 0.81, 0.70])
    u = np.array([0, 0.012, 0.05, 0.13, 0.28, 0.5, 0.75, 1.0])
    t = 0.6 * (0.2969 * np.sqrt(u) - 0.126 * u - 0.3516 * u**2 + 0.2843 * u**3 - 0.1036 * u**4)
    pr = np.vstack([np.column_stack([u, t]), np.column_stack([u, -t])[::-1][1:-1]])
    for i in range(3):
        a = i * 2 * np.pi / 3
        Q = np.array([[np.cos(a), np.sin(a), 0], [-np.sin(a), np.cos(a), 0], [0, 0, 1]])
        V, T, N = buis(
            np.array([(0.15, 0, 0), (0.7, 0, 0.0), (1.0, 0, 0.0), (1.5, 0, 0)]) * q,
            np.array([0.12, 0.10, 0.13, 0.09]) * q,
            10,
        )
        M.bij(deel, V @ Q, T, N @ Q, "metaal")
        V, T, N = buis(np.array([(0.55, 0.22 * s, 0.05), (1.25, 0.20 * s, 0.05)]) * q, 0.045 * q, 8)
        M.bij(deel, V @ Q, T, N @ Q, "velg")
        W = []
        for l, c in zip(L, kd):
            tw = 0.16 - 0.019 * l
            px, pz = (0.27 - pr[:, 0]) * c, pr[:, 1] * c
            zak = -0.0085 * (l - 1.2) ** 2
            W.append(
                np.column_stack(
                    [
                        np.full(len(pr), l),
                        (px * np.cos(tw) - pz * np.sin(tw)) * s,
                        px * np.sin(tw) + pz * np.cos(tw) + zak,
                    ]
                )
            )
        W = np.array(W)
        k = W.shape[1]
        nb = np.cross((np.roll(W, -1, 1) - np.roll(W, 1, 1)).reshape(-1, 3), np.gradient(W, axis=0).reshape(-1, 3))
        nb /= np.linalg.norm(nb, axis=1, keepdims=True) + 1e-12
        if (nb * (W - W.mean(1, keepdims=True)).reshape(-1, 3)).sum() < 0:
            nb = -nb
        T = []
        for j in range(len(L) - 1):
            for b in range(k):
                o, p = j * k + b, j * k + (b + 1) % k
                T += [(o, p, p + k), (o, p + k, o + k)]
        T = np.array(T)
        V = W.reshape(-1, 3)
        e = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
        if (e * nb[T[:, 0]]).sum() < 0:
            T = T[:, ::-1]
        # gele banden bij de punt
        M.bij(deel, V * q @ Q, T, nb @ Q, "kunststof", "plaat", vlak=np.abs(8.45 - V[:, 0]) - 0.22)


if __name__ == "__main__":
    M = Model()
    romp(M)
    motoren(M)
    onderstel(M)
    klein(M)
    cockpit(M)
    laadruim(M)
    rotor(M, "rotor", "kop", 1)
    rotor(M, "rotor2", "staart", -1)
    M.schrijf(
        "chinook",
        dict(
            mast=VOOR,
            vin=ACHTER,
            straal=5.0,
            schaal=SCHAAL,
            oog=OOG,
            klep=KLEP,
            knuppels=[(x, y, 1.12) for x, y in KNUPPELS],
        ),
    )
