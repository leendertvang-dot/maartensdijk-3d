"""Fietsers en eenden, uit afstandsvelden zoals de auto en de helikopter. Eigen ontwerp, lijkt op niemand.

python bouw/leven.py            maakt public/data/leven.bin en leven.json

Fietser: x = vooruit, y = links, z = omhoog, meters. Het achterwiel staat op x = -0.48, de trapas op x = 0.
Dij en scheen hangen recht naar beneden vanaf hun draaipunt; src/verkeer.js buigt ze mee met de trappers.
"""

import gzip
import json
import sys

from voertuig import *

WR = 0.345  # straal van de wielen
ACHTER, VOOR = -0.48, 0.64
TRAP = (0.0, 0.29)  # x en hoogte van de trapas
KRUK = 0.170
HEUP = (-0.185, 0.088, 0.965)
DIJ, SCHEEN = 0.440, 0.455
m = np.maximum


def stel(M, deel, R, G, doel, kies, zacht=0.7, **k):
    """veld naar driehoeken; kies(V) geeft het materiaal per hoekpunt"""
    G = np.ascontiguousarray(np.broadcast_to(G, R.n), np.float32)
    v, f = huid(R, G, doel)
    if R.half:
        v, f = heel(v, f)
    n = norm(R, gaussian_filter(G, zacht), v)
    ao = 0.25 + 0.75 * zicht(R, G, v, n, 64, 0.7)
    return M.bij(deel, v, f, n, kies(v, n) if callable(kies) else kies, ao=ao, **k)


def lijf(M, naam, haar, armen=True):
    """romp, hoofd en armen; de armen liggen op het stuur. Zonder armen blijft er een schouder staan, zie fiets.py"""
    h = 0.0085
    R = Rooster((-0.46, 0, 0.80), (0.46, 0.40, 1.90), h)
    ell = lambda c, a: bol(R, c, a)
    # jas: heupen, taille, borst en schouders
    romp = smin(
        ell((-0.180, 0, 0.955), (0.150, 0.165, 0.112)),
        staaf(R, (-0.165, 0, 1.02), (-0.080, 0, 1.30), 0.128, 0.135),
        0.09,
    )
    romp = smin(romp, ell((-0.075, 0.055, 1.330), (0.125, 0.150, 0.150)), 0.08)
    romp = smin(romp, staaf(R, (-0.060, 0.0, 1.440), (-0.055, 0.150, 1.425), 0.066, 0.066), 0.06)
    # armen van schouder via elleboog naar het handvat
    arm = np.minimum(
        staaf(R, (-0.055, 0.180, 1.415), (0.075, 0.262, 1.200), 0.056, 0.047),
        staaf(R, (0.075, 0.262, 1.200), (0.285, 0.262, 1.105), 0.046, 0.034),
    )
    jas = smin(romp, arm if armen else ell((-0.055, 0.170, 1.415), (0.060, 0.058, 0.062)), 0.045)
    kraag = staaf(R, (-0.045, 0, 1.470), (-0.030, 0, 1.520), 0.070, 0.062)
    jas = smin(jas, kraag, 0.03)
    # plooien, zodat het geen plastic wordt
    gl = np.sin(R.z * 46 + R.x * 21) * np.cos(R.y * 33 + R.z * 17)
    jas = jas + (0.0022 * gl).astype(np.float32)
    hand = smin(
        ell((0.318, 0.262, 1.095), (0.046, 0.030, 0.026)),
        staaf(R, (0.330, 0.240, 1.088), (0.332, 0.290, 1.088), 0.021),
        0.02,
    )
    hals = staaf(R, (-0.030, 0, 1.48), (-0.005, 0, 1.60), 0.048)
    hoofd = smin(ell((0.015, 0, 1.685), (0.092, 0.074, 0.112)), ell((0.040, 0, 1.635), (0.062, 0.052, 0.062)), 0.04)
    neus = staaf(R, (0.098, 0, 1.690), (0.112, 0, 1.665), 0.011, 0.014)
    oor = ell((0.005, 0.074, 1.675), (0.020, 0.010, 0.028))
    gezicht = smin(smin(smin(hoofd, hals, 0.025), neus, 0.014), oor, 0.008)
    # haar: schil om de achterkant en bovenkant van het hoofd
    kap = smax(
        ell((0.000, 0, 1.700), (0.108, 0.087, 0.122)),
        m(R.x - 0.052 - 0.5 * (R.z - 1.74), 1.640 - R.z + 0.75 * (R.x + 0.03)),
        0.018,
    )
    if haar == "staart":
        kap = smin(kap, staaf(R, (-0.105, 0, 1.690), (-0.150, 0, 1.500), 0.030, 0.018), 0.025)
    if haar == "muts":
        kap = smax(ell((0.004, 0, 1.712), (0.109, 0.090, 0.122)), 1.700 - R.z + 0.22 * R.x, 0.016)
    delen = [jas, np.minimum(hand, gezicht) if armen else gezicht, kap]
    G = np.minimum.reduce([np.broadcast_to(q, R.n) for q in delen])
    M_ = [MAT["jas"], MAT["huid"], MAT["muts" if haar == "muts" else "haar"]]

    def kies(v, n):
        q = np.stack([R.lees(np.ascontiguousarray(np.broadcast_to(d, R.n), np.float32), v) for d in delen])
        return np.array(M_)[q.argmin(0)]

    stel(M, naam, R, G, 1250, kies)


def benen(M):
    R = Rooster((-0.14, 0, -0.52), (0.14, 0.14, 0.11), 0.0085)
    dij = staaf(R, (0, 0, 0), (0, 0, -DIJ), 0.088, 0.060)
    stel(M, "dij", R, dij, 150, "broek", binnen=0)
    R = Rooster((-0.14, 0, -0.58), (0.26, 0.12, 0.09), 0.0085)
    kuit = smin(
        staaf(R, (0, 0, 0), (-0.012, 0, -0.20), 0.060, 0.056),
        staaf(R, (-0.012, 0, -0.20), (0, 0, -0.400), 0.056, 0.042),
        0.03,
    )
    schoen = smin(
        staaf(R, (-0.055, 0, -0.455), (0.120, 0, -0.470), 0.036, 0.032),
        staaf(R, (-0.045, 0, -0.420), (0.0, 0, -0.425), 0.040),
        0.03,
    )
    schoen = smax(schoen, -0.492 - R.z, 0.008)
    d = [kuit, schoen]
    stel(
        M,
        "scheen",
        R,
        np.minimum(kuit, schoen),
        220,
        lambda v, n: np.array([MAT["broek"], MAT["rubber"]])[np.stack([R.lees(q, v) for q in d]).argmin(0)],
        binnen=0,
    )


def fiets(M):
    B = lambda P, r, n=8, mat="pianolak": M.bij("fiets", *buis(P, r, n), mat, ao=0.8)
    bb, zadel, balhoofd = (0.0, 0, TRAP[1]), (-0.262, 0, 0.885), (0.455, 0, 0.930)
    B([bb, zadel], 0.016)
    # gebogen buis van het balhoofd naar de trapas: een lage instap
    B(kromme([(0.485, 0, 0.800), (0.33, 0, 0.560), (0.16, 0, 0.390), bb], 6), 0.019)
    B([(0.440, 0, 0.965), (0.492, 0, 0.770)], 0.020)
    for s in (1, -1):
        B([(0.0, 0.03 * s, 0.29), (ACHTER, 0.052 * s, WR)], 0.0095, 6)
        B([(-0.185, 0.02 * s, 0.70), (ACHTER, 0.052 * s, WR)], 0.0080, 6)
        B(kromme([(0.497, 0.035 * s, 0.750), (0.545, 0.050 * s, 0.600), (VOOR, 0.050 * s, WR)], 4), 0.0110, 6)
        # stuur met hoge bocht, handvat en bel
        B(
            kromme(
                [(0.440, 0, 1.030), (0.470, 0.10 * s, 1.075), (0.440, 0.215 * s, 1.092), (0.340, 0.262 * s, 1.085)], 5
            ),
            0.0115,
            8,
            "chroom",
        )
        B([(0.345, 0.261 * s, 1.086), (0.245, 0.270 * s, 1.078)], 0.0165, 8, "rubber")
        # drager
        B(kromme([(-0.24, 0.05 * s, 0.735), (-0.40, 0.065 * s, 0.745), (-0.72, 0.060 * s, 0.745)], 3), 0.0065, 5)
        B([(ACHTER, 0.058 * s, WR), (-0.60, 0.062 * s, 0.742)], 0.0055, 5)
    B([(0.462, 0, 0.930), (0.440, 0, 1.032)], 0.0135, 8, "chroom")
    for x in (-0.40, -0.52, -0.64):
        B([(x, -0.062, 0.745), (x, 0.062, 0.745)], 0.005, 5)
    # zadel
    R = Rooster((-0.42, 0, 0.84), (-0.10, 0.13, 1.00), 0.008)
    zit = smin(
        bol(R, (-0.315, 0.035, 0.915), (0.090, 0.085, 0.030)),
        staaf(R, (-0.29, 0, 0.915), (-0.150, 0, 0.918), 0.040, 0.020),
        0.04,
    )
    v, f = heel(*huid(R, zit, 180))
    M.bij("fiets", v, f, norm(R, zit, v), "kunststof", ao=0.8)
    # spatborden: gebogen strook boven de band
    for c, a0, a1 in ((ACHTER, 0.15, 3.05), (VOOR, 0.62, 2.95)):
        a = np.linspace(a0, a1, 15)
        for k, mt in ((1, "pianolak"), (-1, "pianolak")):
            V, N, T_ = [], [], []
            for q in a:
                o = np.array([np.cos(q), 0, np.sin(q)])
                for y, z in ((-0.026, 0.012), (0.0, 0.021), (0.026, 0.012)):
                    V.append(np.array([c, y, WR]) + o * (WR + z))
                    N.append((o + np.array([0, y * 9, 0])) * k)
            for i in range(len(a) - 1):
                for j in range(2):
                    p = i * 3 + j
                    t = [(p, p + 3, p + 4), (p, p + 4, p + 1)]
                    T_ += t if k > 0 else [x_[::-1] for x_ in t]
            N = np.array(N)
            V, T_ = np.array(V), np.array(T_)
            e = np.cross(V[T_[0, 1]] - V[T_[0, 0]], V[T_[0, 2]] - V[T_[0, 0]])
            M.bij(
                "fiets",
                V,
                T_ if e @ N[T_[0, 0]] > 0 else T_[:, ::-1],
                N / np.linalg.norm(N, axis=1, keepdims=True),
                mt,
                ao=0.8,
            )
    # gesloten kettingkast, rechts
    P = np.vstack(
        [
            [(np.cos(q) * 0.105 + 0.0, np.sin(q) * 0.105 + 0.29) for q in np.linspace(-1.75, 1.45, 9)],
            [(np.cos(q) * 0.060 + ACHTER, np.sin(q) * 0.060 + WR) for q in np.linspace(1.45, 4.55, 7)],
        ]
    )
    M.bij("fiets", *plat(P, 0.017, "y", -0.062), "pianolak", ao=0.8)
    # lampen, bel
    v, f, n = draai([(0, 0.030), (0.022, 0.026), (0.030, 0.0), (0.024, -0.035), (0, -0.045)][::-1], 12, "x")
    M.bij("fiets", v + [0.560, 0, 0.800], f, n, np.where(v[:, 0] > 0.010, MAT["koplamp"], MAT["chroom"]))
    v, f, n = draai([(0, 0.016), (0.020, 0.013), (0.024, 0.0), (0.0, -0.004)][::-1], 10, "x")
    M.bij("fiets", v * [-1, 1, 1] + [-0.735, 0, 0.700], f[:, ::-1], n * [-1, 1, 1], "achterlicht")
    v, f, n = draai([(0, 0.020), (0.018, 0.015), (0.024, 0.0)][::-1], 12, "z")
    M.bij("fiets", v + [0.425, 0.150, 1.105], f, n, "chroom")


def wiel(M):
    v, f, n = draai(
        bspline(
            [
                (WR - 0.016, -0.017),
                (WR - 0.003, -0.013),
                (WR + 0.001, 0),
                (WR - 0.003, 0.013),
                (WR - 0.016, 0.017),
                (WR - 0.030, 0.0),
            ],
            2,
        ),
        30,
    )
    P = np.vstack([v])
    e = np.cross(P[f[0, 1]] - P[f[0, 0]], P[f[0, 2]] - P[f[0, 0]])
    M.bij("wiel", v, f if e @ n[f[0, 0]] > 0 else f[:, ::-1], n, "rubber")
    v, f, n = draai(
        [(WR - 0.034, -0.012), (WR - 0.020, -0.014), (WR - 0.020, 0.014), (WR - 0.034, 0.012), (WR - 0.034, -0.012)], 30
    )
    e = np.cross(v[f[0, 1]] - v[f[0, 0]], v[f[0, 2]] - v[f[0, 0]])
    M.bij("wiel", v, f if e @ n[f[0, 0]] > 0 else f[:, ::-1], n, "velg")
    v, f, n = buis([(0, -0.045, 0), (0, 0.045, 0)], 0.017, 8)
    M.bij("wiel", v, f, n, "chroom")
    for i in range(14):
        a = i * 2 * np.pi / 14
        c, s = np.cos(a), np.sin(a)
        y = 0.026 * (1 if i % 2 else -1)
        q = 0.25 * (1 if i % 4 < 2 else -1)
        v, f, n = buis(
            [(np.cos(a + q) * 0.016, y, np.sin(a + q) * 0.016), (c * (WR - 0.030), 0, s * (WR - 0.030))],
            0.0013,
            3,
            False,
        )
        M.bij("wiel", v, f, n, "chroom")


def kruk(M):
    for s in (1, -1):
        v, f, n = buis([(0, -0.075 * s, 0), (KRUK * s, -0.090 * s, 0)], 0.0095, 6)
        M.bij("kruk", v, f, n, "chroom")
        v, f, n = plat(
            rond(
                [
                    (KRUK * s - 0.045, -0.105),
                    (KRUK * s + 0.045, -0.105),
                    (KRUK * s + 0.045, -0.185),
                    (KRUK * s - 0.045, -0.185),
                ],
                0.01,
                2,
            ),
            0.011,
            "z",
        )
        if s < 0:
            v, f, n = v * [1, -1, 1], f[:, ::-1], n * [1, -1, 1]
        M.bij("kruk", v, f, n, "rubber")
    v, f, n = buis([(0, -0.085, 0), (0, 0.085, 0)], 0.014, 8)
    M.bij("kruk", v, f, n, "metaal")


def eend(M, naam, man):
    """drijvende eend: z = 0 is de waterlijn"""
    R = Rooster((-0.30, 0, -0.06), (0.26, 0.13, 0.28), 0.0055)
    lijf_ = smin(
        bol(R, (-0.02, 0, 0.030), (0.185, 0.093, 0.072)), bol(R, (0.075, 0, 0.040), (0.095, 0.078, 0.068)), 0.05
    )
    staart = staaf(R, (-0.170, 0, 0.052), (-0.262, 0, 0.088), 0.034, 0.008)
    vleugel = bol(R, (-0.045, 0.060, 0.052), (0.150, 0.038, 0.050))
    lijf_ = smin(smin(lijf_, staart, 0.045), vleugel, 0.018)
    hals = smin(
        staaf(R, (0.105, 0, 0.075), (0.135, 0, 0.160), 0.040, 0.027),
        bol(R, (0.148, 0, 0.190), (0.048, 0.033, 0.036)),
        0.025,
    )
    snavel = smax(bol(R, (0.205, 0, 0.180), (0.048, 0.019, 0.012)), 0.180 - R.x, 0.01)
    alles = np.minimum(smin(lijf_, hals, 0.030), snavel)
    d = [lijf_, hals, snavel]

    def kies(v, n):
        q = np.stack([R.lees(np.ascontiguousarray(np.broadcast_to(x_, R.n), np.float32), v) for x_ in d]).argmin(0)
        x, y, z = v.T
        ay = np.abs(y)
        if man:
            o = np.full(len(v), MAT["dons"])
            o[(x > 0.055) & (z < 0.105)] = MAT["borst"]
            o[x < -0.165] = MAT["pianolak"]
            o[x < -0.215] = MAT["veer"]
            o[(z > 0.082) & (x < 0.04) & (x > -0.16) & (ay < 0.05)] = MAT["borst"]
            o[q == 1] = MAT["kop"]
            o[(q == 1) & (z < 0.118)] = MAT["veer"]
            o[(q == 1) & (z < 0.104)] = MAT["borst"]
        else:
            o = np.full(len(v), MAT["bruin"])
            o[(np.sin(x * 260 + ay * 190) * np.sin(z * 330 + x * 90) > 0.25)] = MAT["borst"]
        o[q == 2] = MAT["snavel"]
        # oog
        o[(np.hypot(x - 0.163, z - 0.197) < 0.0075) & (q == 1)] = MAT["rubber"]
        return o

    stel(M, naam, R, alles, 1000, kies)


def vijvers():
    """plekken voor eenden: midden op water dat breed genoeg is, [x, y, richting x, richting y, vrije ruimte]"""
    import cv2

    lees = lambda n: (lambda b: gzip.decompress(b) if b[:2] == b"\x1f\x8b" else b)(open(SITE + "/" + n, "rb").read())
    w = lees("water.bin")
    nv, ni = (int(v) for v in np.frombuffer(w[:8], "<u4"))
    P = np.frombuffer(w[8 : 8 + nv * 4], "<i2").reshape(-1, 2) * 0.05
    T = P[np.frombuffer(w[8 + nv * 4 : 8 + nv * 4 + ni * 4], "<u4").reshape(-1, 3)]
    T = T[(np.ptp(T, axis=1) < 400).all(1)]
    x0, y0, x1, y1 = json.load(open(SITE + "/dorp.json"))["rand"]
    S = 5
    im = np.zeros((int((y1 - y0) * S), int((x1 - x0) * S)), np.uint8)
    for t in ((T - [x0, y0]) * S * 16).round().astype(np.int32):
        cv2.fillConvexPoly(im, t, 255, shift=4)
    # onder bruggen en duikers liggen geen eenden: alleen waar grond.bin ook water ziet
    g = np.frombuffer(lees("grond.bin"), np.uint8).reshape(int((y1 - y0) * 2), -1)
    im[cv2.resize((g == 9).astype(np.uint8), im.shape[::-1], interpolation=cv2.INTER_NEAREST) == 0] = 0
    D = cv2.distanceTransform(im, cv2.DIST_L2, 5) / S
    uit = []
    # de Wetering langs de Dorpsweg en de vijvers in het dorp
    for x, y, n in (
        *((x, None, 2) for x in (-1000, -905, -790, -640, -505, -372, -262, -150, -62, 48, 160)),
        (-733, -148, 3),
        (-812, -303, 3),
        (-818, -374, 4),
        (-852, -494, 2),
        (-877, -565, 2),
        (472, 248, 3),
    ):
        i = int((x - x0) * S)
        if y is None:
            k = D[int((-15 - y0) * S) : int((95 - y0) * S), i - 60 : i + 60]
            a, b = np.unravel_index(k.argmax(), k.shape)
            j, i = a + int((-15 - y0) * S), b + i - 60
        else:
            j = int((y - y0) * S)
            k = D[j - 60 : j + 60, i - 60 : i + 60]
            a, b = np.unravel_index(k.argmax(), k.shape)
            j, i = a + j - 60, b + i - 60
        if D[j, i] < 0.7:
            continue
        yy, xx = np.nonzero(im[j - 45 : j + 46, i - 45 : i + 46])
        q = np.stack([xx - 45.0, yy - 45.0], 1)
        e = np.linalg.eigh(q.T @ q)[1][:, 1]
        vrij = 0
        while vrij < 9 and all(D[int(j + s * e[1] * vrij * S), int(i + s * e[0] * vrij * S)] > 0.45 for s in (1, -1)):
            vrij += 0.25
        for m_ in range(n):
            uit.append(
                [
                    round(float(i / S + x0), 1),
                    round(float(j / S + y0), 1),
                    round(float(e[0]), 3),
                    round(float(e[1]), 3),
                    max(0.3, vrij - 0.6),
                ]
            )
    return uit


if __name__ == "__main__":
    M = Model()
    lijf(M, "lijf0", "kort")
    lijf(M, "lijf1", "staart")
    lijf(M, "lijf2", "muts")
    benen(M)
    fiets(M)
    wiel(M)
    kruk(M)
    eend(M, "woerd", True)
    eend(M, "eend", False)
    M.schrijf(
        "leven",
        dict(
            eenden=vijvers(),
            straal=WR,
            assen=[ACHTER, VOOR],
            trap=[TRAP[0], TRAP[1]],
            kruk=KRUK,
            heup=HEUP,
            dij=DIJ,
            scheen=SCHEEN,
        ),
    )
