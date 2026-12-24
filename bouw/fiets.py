"""Je eigen fiets: een zwarte Hollandse stadsfiets met hoog stuur, en een berijder met losse armen. Eigen ontwerp, geen merk.

python bouw/fiets.py            maakt public/data/fiets.bin en fiets.json

Zelfde assen als leven.py: x = vooruit, y = links, z = omhoog, de trapas op x = 0. Het stuur, de voorvork en het voorwiel
draaien om het balhoofd: die delen staan ten opzichte van BALHOOFD. De arm hangt aan de schouder en reikt naar het
handvat; src/eigenfiets.js richt hem elk beeld op het stuur.
"""

import leven
from leven import ACHTER, DIJ, HEUP, KRUK, SCHEEN, TRAP, VOOR, WR, stel
from voertuig import *

BALHOOFD = np.array([0.466, 0.0, 0.868])
HELLING = 0.2606  # balhoofd achterover, in radialen
SCHOUDER = np.array([-0.055, 0.185, 1.420])
HAND = np.array([0.262, 0.290, 1.143])  # midden van het linker handvat
ELLEBOOG = np.array([0.040, 0.305, 1.205])


def zet(M, deel, nul=(0, 0, 0)):
    """geeft een functie die buizen toevoegt, ten opzichte van nul"""
    nul = np.asarray(nul, float)

    def buis_(P, r, n=10, mat="pianolak", ao=0.9):
        v, f, no = buis(P, r, n)
        M.bij(deel, v - nul, f, no, mat, ao=ao)

    return buis_


def draaisel(M, deel, P, n, plek, mat, as_="x", keer=False):
    v, f, no = draai(P, n, as_)
    if keer:
        v, f, no = v * [-1, 1, 1], f[:, ::-1], no * [-1, 1, 1]
    M.bij(deel, v + np.asarray(plek, float), f, no, mat(v) if callable(mat) else mat, ao=0.95)


def spatbord(M, deel, c, a0, a1, nul=(0, 0, 0), b=0.029):
    """gebogen strook boven de band, van twee kanten zichtbaar"""
    hoek = np.linspace(a0, a1, 22)
    dw = [(-b, 0.006), (-b * 0.8, 0.016), (0.0, 0.024), (b * 0.8, 0.016), (b, 0.006)]
    for k in (1, -1):
        V, N = [], []
        for q in hoek:
            o = np.array([np.cos(q), 0, np.sin(q)])
            for y, z in dw:
                V.append(np.array([c, y, WR]) + o * (WR + z) - nul)
                N.append((o + np.array([0, y * 22, 0])) * k)
        T_ = []
        m = len(dw)
        for i in range(len(hoek) - 1):
            for j in range(m - 1):
                p = i * m + j
                T_ += [(p, p + m, p + m + 1), (p, p + m + 1, p + 1)]
        V, N, T_ = np.array(V), np.array(N), np.array(T_)
        e = np.cross(V[T_[0, 1]] - V[T_[0, 0]], V[T_[0, 2]] - V[T_[0, 0]])
        T_ = T_ if e @ N[T_[0, 0]] > 0 else T_[:, ::-1]
        M.bij(deel, V, T_, N / np.linalg.norm(N, axis=1, keepdims=True), "pianolak", ao=0.95 if k > 0 else 0.4)


def frame(M):
    B = zet(M, "frame")
    bb = (0.0, 0, TRAP[1])
    zitbuis = (-0.245, 0, 0.840)
    B([bb, zitbuis], 0.0165)
    B([(-0.232, 0, 0.80), (-0.262, 0, 0.900)], 0.0125, 10, "chroom")
    B([(-0.226, 0, 0.775), (-0.236, 0, 0.812)], 0.021)  # zadelklem
    # lage instap: twee buizen die samen naar beneden buigen
    B(kromme([(0.482, 0, 0.800), (0.34, 0, 0.575), (0.17, 0, 0.395), bb], 5), 0.0195, 10)
    B(kromme([(0.462, 0, 0.880), (0.30, 0, 0.660), (0.10, 0, 0.500), (-0.100, 0, 0.520)], 5), 0.0145, 10)
    B([(0.437, 0, 0.975), (0.494, 0, 0.762)], 0.0215, 14)
    B([(0.4355, 0, 0.981), (0.4395, 0, 0.966)], 0.025, 14, "chroom")
    B([(0.4915, 0, 0.771), (0.4955, 0, 0.756)], 0.025, 14, "chroom")
    B([(0, -0.045, TRAP[1]), (0, 0.045, TRAP[1])], 0.025, 12)
    for s in (1, -1):
        B([(0.0, 0.030 * s, 0.29), (-0.14, 0.046 * s, 0.305), (ACHTER, 0.060 * s, WR)], 0.0100, 8)
        B([(-0.205, 0.020 * s, 0.735), (-0.24, 0.044 * s, 0.68), (ACHTER, 0.060 * s, WR)], 0.0085, 8)
        # bagagedrager
        rand = [
            (-0.225, 0.045 * s, 0.738),
            (-0.30, 0.066 * s, 0.752),
            (-0.60, 0.070 * s, 0.752),
            (-0.78, 0.045 * s, 0.752),
        ]
        B(kromme(rand, 5), 0.0070, 7)
        B([(ACHTER, 0.064 * s, WR), (-0.640, 0.070 * s, 0.750)], 0.0055, 6)
        B([(ACHTER, 0.064 * s, WR), (-0.420, 0.068 * s, 0.750)], 0.0055, 6)
        B([(ACHTER, 0.052 * s, WR), (ACHTER, 0.078 * s, WR)], 0.012, 8, "chroom")
        # stangen van het spatbord
        B([(ACHTER, 0.056 * s, WR), (ACHTER - 0.350, 0.028 * s, WR + 0.095)], 0.0028, 5, "chroom")
        # snelbinders
        B([(-0.33, 0.022 * s, 0.763), (-0.77, 0.022 * s, 0.763)], 0.0045, 5, "rubber")
    B([(-0.78, -0.046, 0.752), (-0.78, 0.046, 0.752)], 0.0070, 7)
    for x in (-0.34, -0.45, -0.56, -0.67):
        B([(x, -0.068, 0.752), (x, 0.068, 0.752)], 0.0050, 6)
    # zadel van leer, met twee veren
    R = Rooster((-0.45, 0, 0.86), (-0.06, 0.14, 1.03), 0.006)
    zit = smin(
        bol(R, (-0.325, 0.040, 0.945), (0.092, 0.086, 0.030)),
        staaf(R, (-0.30, 0, 0.945), (-0.125, 0, 0.950), 0.042, 0.020),
        0.05,
    )
    zit = smax(zit, 0.918 - R.z, 0.012)
    v, f = heel(*huid(R, zit, 420))
    M.bij("frame", v, f, norm(R, zit, v), "leer", ao=0.95)
    for s in (1, -1):
        q = np.linspace(0, 6 * 2 * np.pi, 37)
        veer = np.stack([-0.350 + 0.017 * np.cos(q), 0.050 * s + 0.017 * np.sin(q), 0.868 + q / q[-1] * 0.055], 1)
        B(veer, 0.0030, 3, "chroom")
        B([(-0.262, 0, 0.895), (-0.350, 0.050 * s, 0.866)], 0.0055, 6, "metaal")
        B([(-0.262, 0.010 * s, 0.900), (-0.150, 0.008 * s, 0.930)], 0.0040, 6, "metaal")
    spatbord(M, "frame", ACHTER, 0.12, 3.30)
    # gesloten kettingkast, rechts, met een bolle rand
    kast = np.vstack(
        [
            [(np.cos(q) * 0.112, np.sin(q) * 0.112 + 0.29) for q in np.linspace(-1.72, 1.46, 16)],
            [(np.cos(q) * 0.066 + ACHTER, np.sin(q) * 0.066 + WR) for q in np.linspace(1.46, 4.56, 10)],
        ]
    )
    M.bij("frame", *plat(kast, 0.017, "y", -0.066), "pianolak", ao=0.95)
    # jasbeschermer: dichte zijkant langs het achterwiel
    for s in (1, -1):
        q = np.linspace(0.70, 2.50, 14)
        P = np.vstack(
            [
                np.stack([np.cos(q) * (WR + 0.010) + ACHTER, np.sin(q) * (WR + 0.010) + WR], 1),
                [(ACHTER + 0.02, WR + 0.07)],
            ]
        )
        M.bij("frame", *plat(P, 0.0015, "y", 0.042 * s), "kunststof", ao=0.8)
    # ringslot op de achtervork
    q = np.linspace(-0.55, np.pi + 0.55, 18)
    ring = np.stack([np.full(18, -0.292) - np.sin(q) * 0.02, np.cos(q) * 0.062, 0.612 + np.sin(q) * 0.062], 1)
    B(ring, 0.0095, 7, "kunststof")
    B([(-0.292, 0.050, 0.575), (-0.292, 0.075, 0.600)], 0.014, 8, "kunststof")
    # achterlicht op de drager
    draaisel(
        M,
        "frame",
        [(0, 0.024), (0.026, 0.022), (0.032, 0.012), (0.030, 0), (0, -0.004)][::-1],
        16,
        (-0.790, 0, 0.722),
        "achterlicht",
        keer=True,
    )


def standaard(M):
    B = zet(M, "standaard", (ACHTER + 0.04, 0.060, 0.310))
    B([(ACHTER + 0.04, 0.060, 0.310), (ACHTER + 0.07, 0.165, 0.012)], 0.0085, 8, "chroom")
    B([(ACHTER + 0.06, 0.158, 0.014), (ACHTER + 0.10, 0.180, 0.010)], 0.0100, 7, "rubber")


def stuur(M):
    B = zet(M, "stuur", BALHOOFD)
    # pen en voorbouw
    B([(0.4395, 0, 0.965), (0.4030, 0, 1.105)], 0.0120, 12, "chroom")
    B(kromme([(0.4040, 0, 1.100), (0.415, 0, 1.135), (0.462, 0, 1.142)], 5), 0.0130, 12, "chroom")
    B([(0.462, -0.026, 1.142), (0.462, 0.026, 1.142)], 0.0190, 14, "chroom")
    for s in (1, -1):
        # hoge bocht naar achteren
        bocht = [
            (0.462, 0, 1.142),
            (0.470, 0.090 * s, 1.146),
            (0.470, 0.190 * s, 1.158),
            (0.425, 0.262 * s, 1.158),
            (0.345, 0.284 * s, 1.150),
            (0.200, 0.293 * s, 1.136),
        ]
        B(kromme(bocht, 4), 0.0112, 9, "chroom")
        # handvat van leer met ribbels en een dop
        x = np.linspace(0.325, 0.196, 11)
        P = np.stack([x, (0.2855 + (0.325 - x) * 0.060) * s, 1.1482 - (0.325 - x) * 0.094], 1)
        r = 0.0170 + 0.0010 * (np.arange(11) % 2)
        r[0] = r[-1] = 0.0195
        B(P, r, 11, "leer")
        # remhendel met klem en kabel
        B([(0.372, 0.280 * s, 1.150), (0.348, 0.283 * s, 1.150)], 0.0175, 12, "kunststof")
        B(
            kromme(
                [
                    (0.362, 0.290 * s, 1.140),
                    (0.345, 0.318 * s, 1.122),
                    (0.285, 0.330 * s, 1.112),
                    (0.215, 0.334 * s, 1.106),
                ],
                5,
            ),
            0.0058,
            8,
            "chroom",
        )
        B(
            kromme(
                [
                    (0.370, 0.284 * s, 1.140),
                    (0.480, 0.220 * s, 1.110),
                    (0.530, 0.060 * s, 1.020),
                    (0.505, 0.022 * s, 0.860),
                ],
                3,
            ),
            0.0026,
            4,
            "rubber",
        )
        # voorvork
        vork = [
            (0.4965, 0.030 * s, 0.752),
            (0.512, 0.044 * s, 0.700),
            (0.560, 0.050 * s, 0.520),
            (0.598, 0.050 * s, 0.400),
            (VOOR, 0.050 * s, WR),
        ]
        B(kromme(vork, 3), 0.0122, 8)
        B([(VOOR, 0.042 * s, WR), (VOOR, 0.066 * s, WR)], 0.0115, 8, "chroom")
        B([(VOOR, 0.052 * s, WR), (VOOR - 0.270, 0.028 * s, WR + 0.245)], 0.0026, 5, "chroom")
        B([(VOOR, 0.052 * s, WR), (VOOR + 0.330, 0.028 * s, WR + 0.150)], 0.0026, 5, "chroom")
    B([(0.4965, -0.034, 0.752), (0.4965, 0.034, 0.752)], 0.0150, 10)
    # versnelling rechts
    B([(0.350, -0.283, 1.150), (0.329, -0.285, 1.148)], 0.0215, 14, "kunststof")
    # koplamp met beugel
    B([(0.500, 0, 0.775), (0.556, 0, 0.868)], 0.0060, 7, "chroom")
    draaisel(
        M,
        "stuur",
        (
            [(0.000, 0.047), (0.012, 0.048), (0.020, 0.044), (0.028, 0.0), (0.010, -0.0), (-0.030, 0.0)][:4][::-1]
            if False
            else [(0.028, 0.0), (0.020, 0.040), (0.010, 0.046), (-0.012, 0.044), (-0.050, 0.026), (-0.066, 0.0)][::-1]
        ),
        20,
        np.array([0.588, 0, 0.884]) - BALHOOFD,
        lambda v: np.where(v[:, 0] > 0.015, MAT["koplamp"], MAT["chroom"]),
    )
    # bel links, met een knopje
    lamp = [(0, 0.028), (0.040, 0.020), (0.046, 0.010), (0.044, -0.012), (0.026, -0.050), (0, -0.066)][::-1]
    glas = lambda v: np.where(v[:, 0] > 0.015, MAT["koplamp"], MAT["chroom"])
    draaisel(M, "stuur", lamp, 20, np.array([0.588, 0, 0.884]) - BALHOOFD, glas)
    # bel links, met een knopje
    draaisel(
        M,
        "stuur",
        [(0, 0.027), (0.018, 0.022), (0.027, 0.012), (0.029, 0)][::-1],
        18,
        np.array([0.452, 0.200, 1.176]) - BALHOOFD,
        "chroom",
        "z",
    )
    B([(0.452, 0.200, 1.160), (0.452, 0.200, 1.178)], 0.011, 10, "kunststof")
    B([(0.440, 0.214, 1.172), (0.412, 0.226, 1.172)], 0.0035, 6, "chroom")
    spatbord(M, "stuur", VOOR, 0.45, 3.12, BALHOOFD)


def wiel(M):
    def ring(P, n, mat):
        v, f, no = draai(P, n)
        e = np.cross(v[f[0, 1]] - v[f[0, 0]], v[f[0, 2]] - v[f[0, 0]])
        M.bij("wiel", v, f if e @ no[f[0, 0]] > 0 else f[:, ::-1], no, mat, ao=0.95)

    band = [(WR - 0.030, -0.012), (WR - 0.016, -0.0185), (WR - 0.004, -0.014), (WR + 0.001, 0)]
    ring(band + [(a, -b) for a, b in band[:-1][::-1]] + [(WR - 0.032, 0.0), band[0]], 48, "rubber")
    # witte reflecterende streep op beide kanten van de band
    for s in (1, -1):
        ring([(WR - 0.0215, 0.0178 * s), (WR - 0.0165, 0.0194 * s)][::s], 48, "lak2")
    ring(
        [(WR - 0.046, -0.010), (WR - 0.028, -0.0135), (WR - 0.028, 0.0135), (WR - 0.046, 0.010), (WR - 0.046, -0.010)],
        48,
        "velg",
    )
    v, f, n = buis([(0, -0.045, 0), (0, 0.045, 0)], 0.018, 14)
    M.bij("wiel", v, f, n, "chroom")
    for s in (1, -1):
        v, f, n = buis([(0, 0.026 * s, 0), (0, 0.031 * s, 0)], 0.030, 16)
        M.bij("wiel", v, f, n, "chroom")
    for i in range(32):
        a = i * 2 * np.pi / 32
        y = 0.028 * (1 if i % 2 else -1)
        q = 0.62 * (1 if i % 4 < 2 else -1)
        P = [(np.cos(a + q) * 0.026, y, np.sin(a + q) * 0.026), (np.cos(a) * (WR - 0.044), 0, np.sin(a) * (WR - 0.044))]
        v, f, n = buis(P, 0.0011, 3, False)
        M.bij("wiel", v, f, n, "chroom")


def arm(M):
    """linkerarm met hand om het handvat, ten opzichte van de schouder; de rechter is het spiegelbeeld"""
    R = Rooster((-0.15, 0.09, 1.04), (0.36, 0.40, 1.52), 0.0050)
    R.half = False  # een losse arm heeft geen spiegelbeeld in y = 0
    pols = HAND + [-0.082, 0.004, 0.046]
    mouw = smin(staaf(R, SCHOUDER, ELLEBOOG, 0.060, 0.050), staaf(R, ELLEBOOG, pols, 0.049, 0.035), 0.035)
    mouw = smin(mouw, staaf(R, pols + [-0.022, 0, 0.004], pols, 0.0365), 0.006)  # boord
    mouw = mouw + (0.0026 * np.sin(R.z * 52 + R.x * 31) * np.cos(R.y * 37 + R.x * 24)).astype(np.float32)
    # handrug, vier vingers eromheen en de duim aan de binnenkant
    hand = smin(
        bol(R, HAND + [-0.004, 0.004, 0.033], (0.050, 0.034, 0.0165)),
        staaf(R, pols + [-0.01, 0, 0], HAND + [-0.030, 0.002, 0.036], 0.025, 0.022),
        0.022,
    )
    for i in range(4):
        x = 0.036 - i * 0.0215
        dik = (0.0092, 0.0098, 0.0094, 0.0082)[i]
        w = np.radians([62, 18, -28, -80 + 8 * i])
        P = [HAND + [x, np.cos(q) * 0.0285, np.sin(q) * 0.0285 - x * -0.09] for q in w]
        vinger = np.minimum.reduce([staaf(R, P[j], P[j + 1], dik, dik * 0.94) for j in range(3)])
        hand = smin(hand, vinger, 0.007)
    duim = np.minimum(
        staaf(R, HAND + [-0.018, -0.018, 0.032], HAND + [0.020, -0.030, 0.012], 0.0125, 0.0110),
        staaf(R, HAND + [0.020, -0.030, 0.012], HAND + [0.044, -0.022, -0.008], 0.0110, 0.0092),
    )
    hand = smin(hand, duim, 0.010)
    d = [np.ascontiguousarray(np.broadcast_to(q, R.n), np.float32) for q in (mouw, hand)]

    def kies(v, n):
        return np.array([MAT["jas"], MAT["huid"]])[np.stack([R.lees(q, v) for q in d]).argmin(0)]

    G = np.minimum(*d)
    v, f = huid(R, G, 1500)
    n = norm(R, G, v)
    M.bij("arm", v - SCHOUDER, f, n, kies(v, n), ao=0.95)


if __name__ == "__main__":
    M = Model()
    frame(M)
    standaard(M)
    stuur(M)
    wiel(M)
    leven.kruk(M)
    leven.benen(M)
    leven.lijf(M, "lijf", "kort", armen=False)
    arm(M)
    M.schrijf(
        "fiets",
        dict(
            straal=WR,
            assen=[ACHTER, VOOR],
            trap=list(TRAP),
            kruk=KRUK,
            heup=HEUP,
            dij=DIJ,
            scheen=SCHEEN,
            balhoofd=BALHOOFD.tolist(),
            helling=HELLING,
            schouder=SCHOUDER.tolist(),
            hand=HAND.tolist(),
            standaard=[ACHTER + 0.04, 0.060, 0.310],
        ),
    )
