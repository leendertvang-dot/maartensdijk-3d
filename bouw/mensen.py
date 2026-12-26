"""Wandelaars met gewone kleren, en een hond. Losse delen die src/mensen.js laat bewegen. Verzonnen mensen, lijken op niemand.

python bouw/mensen.py   maakt public/data/mensen.bin en mensen.json

x = vooruit, y = links, z = omhoog, meters. Elk deel begint bij het gewricht waar het om draait.
"""

from leven import stel
from voertuig import *
from voetbal import RS, soorten

HEUP = (0.0, 0.092, 0.93)
SCHOUDER = (0.0, 0.176, 1.385)
DIJ, BOVEN = 0.45, 0.28
NEK = 0.56  # hoogte van de nek boven de heup
HOND = dict(poten=((0.20, 0.075), (-0.235, 0.070)), hoog=0.40, nek=(0.30, 0.56), staart=(-0.33, 0.47))
m = np.maximum


def rompen(M):
    """trui met broekband, jas tot op de heup met kraag, en een lange jas"""
    for i in (0, 1, 2):
        dik = (0.0, 0.012, 0.010)[i]
        R = Rooster((-0.27, 0, -0.36 if i == 2 else -0.17), (0.27, 0.31, 0.66), RS)
        e = lambda c, a: bol(R, c, np.array(a) + dik)
        t = smin(e((0.006, 0, 0.35), (0.112, 0.168, 0.20)), e((0, 0, 0.12), (0.112, 0.148, 0.17)), 0.10)
        t = smin(t, staaf(R, (0, 0, 0.485), (0, 0.150, 0.452), 0.060 + dik, 0.056 + dik), 0.07)
        zoom = (-0.055, -0.085, -0.30)[i]
        wijd = (0.05, 0.09, 0.30)[i]
        # valt recht naar beneden en waaiert iets uit, een lange jas zo ver dat de benen erin passen
        onder = smax(
            np.hypot(
                R.x / (0.128 + dik - wijd * np.minimum(R.z, 0)), R.y / (0.165 + dik - wijd * 0.4 * np.minimum(R.z, 0))
            )
            * 0.14
            - 0.14,
            R.z - 0.16,
            0.02,
        )
        t = smin(t, onder, 0.05)
        if i:
            kraag = staaf(R, (-0.012, 0, 0.50), (0.0, 0, 0.565), 0.078, 0.070)
            t = smin(t, kraag, 0.02)
            # sluiting aan de voorkant
            t = m(t, -(np.hypot(R.y, (R.x - 0.16) * 0.25) - 0.004)) if i == 1 else t
        t = smax(t, zoom - R.z, 0.012)
        plooi = np.sin(R.z * 37 + R.x * 17 + i) * np.cos(R.y * 27 + R.z * 11)
        t = t + (0.0032 * plooi).astype(np.float32)
        broek = smax(e((-0.004, 0, -0.01), (0.108 - dik, 0.152 - dik, 0.135)), R.z - 0.03, 0.02)
        hals = staaf(R, (0.0, 0, 0.48), (0.012, 0, 0.62), 0.050)
        G, kies = soorten(R, (t, "jas"), (broek, "broek"), (hals, "huid"))
        stel(M, f"romp{i}", R, G, 700, kies, binnen=0)


def hoofden(M):
    """kort haar, lang haar en een muts; vanaf de nek"""
    for i in (0, 1, 2):
        R = Rooster((-0.19, 0, -0.10), (0.17, 0.15, 0.34), 0.0065)
        e = lambda c, a: bol(R, c, a)
        z = 0.155  # midden van het hoofd
        hoofd = smin(
            e((0.015, 0, z), (0.094, 0.075, 0.112)),
            e((0.040, 0, z - 0.05), (0.060, 0.052 - 0.004 * (i == 1), 0.062)),
            0.04,
        )
        neus = staaf(R, (0.100, 0, z + 0.005), (0.114, 0, z - 0.02), 0.010, 0.0135)
        oor = e((0.005, 0.075, z - 0.01), (0.020, 0.010, 0.028))
        gezicht = smin(
            smin(smin(hoofd, neus, 0.014), oor, 0.008), staaf(R, (0.0, 0, 0.0), (0.012, 0, 0.10), 0.047), 0.02
        )
        haar = smax(
            e((0, 0, z + 0.015), (0.107, 0.087, 0.120)),
            m(R.x - 0.058 - 0.5 * (R.z - z - 0.055), z - 0.035 - R.z + 0.75 * (R.x + 0.03)),
            0.016,
        )
        paren = [(gezicht, "huid"), (haar, "haar")]
        if i == 1:
            lang = smax(
                e((-0.030, 0, z - 0.055), (0.088, 0.100, 0.175)),
                m(R.x - 0.018 - 0.35 * (R.z - z), -0.045 - R.z),
                0.018,
            )
            lok = 0.0035 * np.sin(np.arctan2(R.y, R.x + 0.03) * 22 + R.z * 9)
            paren[1] = ((smin(haar, lang, 0.03) + lok).astype(np.float32), "haar")
        if i == 2:
            muts = smax(e((0.0, 0, z + 0.022), (0.113, 0.094, 0.125)), z + 0.022 - R.z + 0.16 * R.x, 0.014)
            rand = np.abs(R.z - z - 0.044 - 0.16 * R.x) - 0.020
            muts = np.minimum(muts, smax(e((0.0, 0, z + 0.022), (0.118, 0.099, 0.130)), rand, 0.008))
            ribbel = 0.0016 * np.sin(np.arctan2(R.y, R.x) * 40)
            paren.append(((muts + ribbel).astype(np.float32), "muts"))
        G, kies = soorten(R, *paren)
        stel(M, f"hoofd{i}", R, G, 560, kies, binnen=0)
        # ogen, wenkbrauwen en mond op de huid
        veld = np.ascontiguousarray(np.broadcast_to(gezicht, R.n), np.float32)
        lijn = np.linspace(0.16, 0, 320)
        voor = lambda y, h, uit=0.001: np.array(
            [lijn[np.argmax(R.lees(veld, np.stack([lijn, np.full(320, y), np.full(320, h)], 1)) < 0)] + uit, y, h]
        )
        for s in (1, -1):
            V, T, N = draai([(0, -1), (0.7, -0.7), (1, 0), (0.7, 0.7), (0, 1)], 8, "z")
            for maat, c, mat in (
                ((0.004, 0.0120, 0.0060), voor(0.030, z + 0.011, -0.0014), "veer"),
                ((0.004, 0.0056, 0.0058), voor(0.030, z + 0.011, 0.0002), "kunststof"),
            ):
                u = (np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]) * V[T[:, 0]]).sum()
                M.bij(
                    f"hoofd{i}",
                    V * maat + c * [1, s, 1],
                    T if u > 0 else T[:, ::-1],
                    V / (np.linalg.norm(V, axis=1, keepdims=True) + 1e-9),
                    mat,
                    binnen=0,
                )
            M.bij(
                f"hoofd{i}",
                *buis(
                    [voor(y, h) * [1, s, 1] for y, h in ((0.016, z + 0.027), (0.030, z + 0.031), (0.044, z + 0.026))],
                    0.003,
                    5,
                ),
                "haar",
                ao=0.9,
                binnen=0,
            )
        M.bij(
            f"hoofd{i}",
            *buis(
                [
                    voor(abs(y), z - 0.054 + 5 * y * y, 0.0) * [1, np.sign(y) or 1, 1]
                    for y in (-0.02, -0.01, 0, 0.01, 0.02)
                ],
                0.003,
                5,
            ),
            "borst",
            ao=0.9,
            binnen=0,
        )


def ledematen(M):
    R = Rooster((-0.15, 0, -0.54), (0.15, 0.15, 0.12), RS)
    dij = staaf(R, (0, 0, 0), (0.0, 0, -DIJ), 0.090, 0.064)
    dij = dij + (0.0025 * np.sin(R.z * 31 + R.y * 23)).astype(np.float32)
    stel(M, "dij", R, dij, 150, "broek", binnen=0)
    R = Rooster((-0.14, 0, -0.52), (0.24, 0.12, 0.09), RS)
    pijp = smin(
        staaf(R, (0, 0, 0), (-0.012, 0, -0.18), 0.063, 0.062),
        staaf(R, (-0.012, 0, -0.18), (0, 0, -0.40), 0.062, 0.058),
        0.03,
    )
    pijp = smax(pijp, -0.415 - R.z, 0.008) + (0.0028 * np.sin(R.z * 52 + R.x * 20)).astype(np.float32)
    schoen = smin(
        staaf(R, (-0.045, 0, -0.432), (0.145, 0, -0.448), 0.041, 0.034),
        bol(R, (0, 0, -0.40), (0.052, 0.042, 0.05)),
        0.03,
    )
    schoen = smax(schoen, -0.48 - R.z, 0.006)
    zool = smax(schoen - 0.004, R.z + 0.462, 0.004)
    G, kies = soorten(R, (pijp, "broek"), (schoen, "leer"), (zool, "rubber"))
    stel(M, "scheen", R, G, 230, kies, binnen=0)
    R = Rooster((-0.10, 0, -0.37), (0.10, 0.10, 0.09), 0.0075)
    mouw = staaf(R, (0, -0.008, -0.004), (0, 0, -BOVEN), 0.057, 0.047)
    stel(M, "bovenarm", R, mouw + (0.0025 * np.sin(R.z * 48 + R.x * 31)).astype(np.float32), 110, "jas", binnen=0)
    R = Rooster((-0.10, 0, -0.40), (0.10, 0.10, 0.07), 0.0075)
    mouw = smax(staaf(R, (0, 0, 0), (0.004, 0, -0.235), 0.050, 0.042), -0.225 - R.z, 0.006)
    hand = smin(
        staaf(R, (0.002, 0, -0.16), (0.004, 0, -0.245), 0.028, 0.025),
        bol(R, (0.010, 0, -0.295), (0.034, 0.021, 0.055)),
        0.02,
    )
    G, kies = soorten(R, (mouw, "jas"), (hand, "huid"))
    stel(M, "onderarm", R, G, 130, kies, binnen=0)
    # boodschappentas aan de hand: hengsels en een zak die uitbolt
    R = Rooster((-0.24, 0, -0.42), (0.24, 0.13, 0.02), 0.009)
    zak = smax(bol(R, (0, 0, -0.27), (0.215, 0.092, 0.20)), R.z + 0.145, 0.012)
    zak = smax(zak, -0.395 - R.z, 0.02) + (0.004 * np.sin(R.x * 40 + R.z * 15)).astype(np.float32)
    stel(M, "tas", R, zak, 130, "muts", binnen=0)
    for y in (0.03, -0.03):
        M.bij(
            "tas",
            *buis(
                [
                    (-0.11, y * 1.6, -0.17),
                    (-0.07, y, -0.03),
                    (0, y * 0.3, 0.0),
                    (0.07, y, -0.03),
                    (0.11, y * 1.6, -0.17),
                ],
                0.006,
                5,
            ),
            "muts",
            ao=0.9,
            binnen=0,
        )


def hond(M):
    """een hond ter grootte van een labrador, met halsband"""
    h = HOND["hoog"]
    R = Rooster((-0.42, 0, 0.18), (0.42, 0.16, 0.72), 0.008)
    e = lambda c, a: bol(R, c, a)
    lijf = smin(e((0.13, 0, 0.44), (0.185, 0.108, 0.140)), e((-0.18, 0, 0.455), (0.165, 0.092, 0.112)), 0.10)
    lijf = smin(lijf, staaf(R, (0.20, 0, 0.47), (0.31, 0, 0.575), 0.092, 0.068), 0.06)
    lijf = smin(lijf, e((0.19, 0.075, 0.39), (0.075, 0.045, 0.105)), 0.04)  # schouder
    lijf = smin(lijf, e((-0.225, 0.070, 0.40), (0.090, 0.050, 0.115)), 0.04)  # dij
    vacht = 0.0012 * np.sin(R.x * 47 + R.z * 61) * np.cos(R.y * 70 - R.x * 38)
    as_ = (R.x - 0.275) * 0.72 + (R.z - 0.545) * 0.69
    band = smax(staaf(R, (0.20, 0, 0.47), (0.31, 0, 0.575), 0.101, 0.080), np.abs(as_) - 0.014, 0.004)
    G, kies = soorten(R, ((lijf + vacht).astype(np.float32), "haar"), (band, "muts"))
    stel(M, "hond", R, G, 420, kies, binnen=0)
    R = Rooster((-0.12, 0, -0.12), (0.26, 0.13, 0.17), 0.006)
    e = lambda c, a: bol(R, c, a)
    kop = smin(
        e((0.045, 0, 0.045), (0.088, 0.070, 0.072)), staaf(R, (0.09, 0, 0.022), (0.190, 0, 0.004), 0.047, 0.034), 0.035
    )
    kop = smin(kop, staaf(R, (-0.03, 0, -0.03), (0.03, 0, 0.03), 0.066, 0.062), 0.03)
    oor = smax(e((0.012, 0.078, 0.028), (0.042, 0.018, 0.068)), R.z - 0.085, 0.01)
    kop = smin(kop, oor, 0.012)
    neus = e((0.220, 0, 0.018), (0.016, 0.019, 0.014))
    oog = e((0.108, 0.043, 0.066), (0.010, 0.009, 0.010))
    G, kies = soorten(R, (kop, "haar"), (np.minimum(neus, oog), "kunststof"))
    stel(M, "hondkop", R, G, 330, kies, binnen=0)
    R = Rooster((-0.09, 0, -h - 0.02), (0.12, 0.07, 0.08), 0.0065)
    poot = smin(
        staaf(R, (0, 0, 0), (-0.012, 0, -0.19), 0.050, 0.031),
        staaf(R, (-0.012, 0, -0.19), (0, 0, -h + 0.05), 0.029, 0.024),
        0.02,
    )
    poot = smin(poot, bol(R, (0.018, 0, -h + 0.022), (0.042, 0.029, 0.026)), 0.02)
    stel(M, "poot", R, smax(poot, -h - R.z, 0.005), 110, "haar", binnen=0)
    R = Rooster((-0.34, 0, -0.10), (0.06, 0.07, 0.20), 0.007)
    s = smin(
        staaf(R, (0, 0, 0), (-0.13, 0, 0.0), 0.036, 0.030),
        staaf(R, (-0.13, 0, 0.0), (-0.27, 0, 0.075), 0.030, 0.014),
        0.02,
    )
    stel(M, "staart", R, s, 60, "haar", binnen=0)


if __name__ == "__main__":
    M = Model()
    rompen(M)
    hoofden(M)
    ledematen(M)
    hond(M)
    M.schrijf(
        "mensen",
        dict(
            heup=HEUP,
            schouder=SCHOUDER,
            dij=DIJ,
            boven=BOVEN,
            nek=NEK,
            hond=HOND,
            stof={n: MAT[n] for n in ("jas", "broek", "huid", "haar", "muts", "leer")},
        ),
    )
