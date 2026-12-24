"""Het voetbalveld op het plein van de Kingschool: vloer, twee blauwe doelen met een net, een bal en de spelers.

python bouw/voetbal.py   maakt voetbal.bin en speler.bin, met hun json, in public/data

x = noord, y = west, z = omhoog, meters vanaf de middenstip. Het veld past niet in de getallen van het modelformaat
(hooguit 8 meter), daarom staat het op halve grootte in het bestand; de site zet het weer op ware grootte.
"""

from leven import stel
from trekker import blok, pijp
from voertuig import *

HALF = 0.5
PUBLIEK = 0.4  # het publiek staat nog verder uit elkaar
PLEK = (-853.5, -262.0)  # middenstip in lokale meters: x en noord
B, L = 8.0, 14.0  # halve breedte en halve lengte
VLOER = 0.07  # net boven de tegels van het plein
DOEL = (1.5, 2.0, 1.0)  # halve breedte, hoogte, diepte
BAL = 0.11
m = np.maximum


def doelen(M):
    """twee losse doelen: blauwe palen en lat, een dun blauw frame naar achteren en een wit net"""
    b, h, d = DOEL
    top = 0.45  # zo diep is het net bovenaan; onderaan is het dieper
    for s in (1, -1):
        X = lambda x: (L - 0.03 + x) * s
        for k in (1, -1):
            pijp(M, "doel", [(X(0), b * k, 0), (X(0), b * k, h + 0.05)], 0.05, "lak2", 14)
            pijp(
                M,
                "doel",
                [(X(0), b * k, h), (X(top), b * k, h), (X(d), b * k, 0.03), (X(0), b * k, 0.03)],
                0.02,
                "lak2",
                7,
            )
        pijp(M, "doel", [(X(0), -b - 0.05, h), (X(0), b + 0.05, h)], 0.05, "lak2", 14)
        pijp(M, "doel", [(X(d), -b, 0.03), (X(d), b, 0.03)], 0.02, "lak2", 7)
        pijp(M, "doel", [(X(top), -b, h), (X(top), b, h)], 0.016, "lak2", 7)
        # het net hangt een beetje door
        achter = lambda t, y: (X(top + (d - top) * t + 0.05 * np.sin(t * np.pi)), y, h + (0.03 - h) * t)
        draad = lambda P: pijp(M, "net", P, 0.0045, "veer", 3)
        for y in np.linspace(-b, b, 25)[1:-1]:
            draad([(X(0.04), y, h), (X(top), y, h - 0.02), *(achter(t, y) for t in (0.25, 0.5, 0.75, 1))])
        for t in np.linspace(0, 1, 17)[1:-1]:
            draad([achter(t, -b), achter(t, b)])
            for k in (1, -1):
                p = achter(t, b * k)
                draad([(X(0.04), b * k, p[2]), p])
        for x in (0.15, 0.3):
            draad([(X(x), -b, h - 0.01), (X(x), b, h - 0.01)])
        for x in np.arange(0.12, d, 0.12):
            z = h if x < top else h + (0.03 - h) * (x - top) / (d - top)
            for k in (1, -1):
                draad([(X(x), b * k, 0.03), (X(x), b * k, z)])


def bal(M):
    """voetbal: twintig witte zeshoeken en twaalf zwarte vijfhoeken, elk vlak los zodat de naden scherp zijn"""
    f = (1 + 5**0.5) / 2
    I = np.array([p for a in (1, -1) for b in (f, -f) for p in ((0, a, b), (a, b, 0), (b, 0, a))], float)
    I /= np.linalg.norm(I[0])
    k = np.min([np.linalg.norm(I[0] - q) for q in I[1:]])
    buur = [[j for j in range(12) if i != j and np.linalg.norm(I[i] - I[j]) < k * 1.01] for i in range(12)]
    derde = lambda i, j: I[i] * 2 / 3 + I[j] / 3
    vlak = [([derde(i, j) for j in buur[i]], "kunststof") for i in range(12)]
    for i in range(12):
        for j in buur[i]:
            for q in buur[j]:
                if i < j < q and q in buur[i]:
                    w = [(i, j), (j, i), (j, q), (q, j), (q, i), (i, q)]
                    vlak.append(([derde(*p) for p in w], "lak2"))
    assert len(vlak) == 32, len(vlak)
    n = 3
    for P, mat in vlak:
        P = np.array(P)
        c = P.mean(0)
        u = np.cross(c, P[0] - c)
        u /= np.linalg.norm(u)
        w = np.cross(u, c / np.linalg.norm(c))
        P = P[np.argsort(np.arctan2((P - c) @ u, (P - c) @ w))]
        for a, b in zip(P, np.roll(P, -1, 0)):
            V, naad = [], []
            for i in range(n + 1):
                for j in range(i + 1):
                    V.append(c + (a - c) * (i - j) / n + (b - c) * j / n)
                    naad.append(1 - i / n)
            nr = lambda i, j: i * (i + 1) // 2 + j
            T = [(nr(i, j), nr(i + 1, j), nr(i + 1, j + 1)) for i in range(n) for j in range(i + 1)]
            T += [(nr(i, j), nr(i + 1, j + 1), nr(i, j + 1)) for i in range(1, n) for j in range(i)]
            V, T = np.array(V), np.array(T)
            hoogte = np.linalg.norm(np.cross(a - c, b - c)) / np.linalg.norm(a - b)
            N = V / np.linalg.norm(V, axis=1, keepdims=True)
            e = np.cross(V[T[0][1]] - V[T[0][0]], V[T[0][2]] - V[T[0][0]])
            if e @ N[0] < 0:
                T = T[:, ::-1]
            M.bij("bal", N * BAL, T, N, mat, naad=np.array(naad) * hoogte * BAL)


def vloer(M):
    """bovenkant in vakken van een halve meter, met een rand eromheen"""
    x, y = np.linspace(-L - 1.1, L + 1.1, 61), np.linspace(-B - 0.15, B + 0.15, 33)
    X, Y = np.meshgrid(x, y, indexing="ij")
    V = np.stack([X.ravel(), Y.ravel(), np.full(X.size, VLOER)], 1)
    i, j = np.meshgrid(np.arange(60), np.arange(32), indexing="ij")
    o = (i * 33 + j).ravel()
    T = np.vstack([np.stack([o, o + 33, o + 34], 1), np.stack([o, o + 34, o + 1], 1)])
    M.bij("vloer", V, T, np.tile([0, 0, 1.0], (len(V), 1)), "vloer")
    P = np.array([(x[0], y[0]), (x[-1], y[0]), (x[-1], y[-1]), (x[0], y[-1])])
    for a, b in zip(P, np.roll(P, -1, 0)):
        n = np.array([(b - a)[1], -(b - a)[0], 0]) / np.linalg.norm(b - a)
        V = np.array([(*a, 0), (*b, 0), (*b, VLOER), (*a, VLOER)])
        M.bij("vloer", V, [(0, 1, 2), (0, 2, 3)], np.tile(n, (4, 1)), "vloer")


# ---- de spelers ----
HEUP = (0.0, 0.095, 0.93)
SCHOUDER = (0.0, 0.205, 1.42)
DIJ, BOVEN = 0.44, 0.27
RS = 0.0085


def soorten(R, *paren):
    """velden met elk hun materiaal: samen een vorm, en per hoekpunt het dichtstbijzijnde"""
    G = [np.ascontiguousarray(np.broadcast_to(g, R.n), np.float32) for g, _ in paren]
    nr = np.array([MAT[m] for _, m in paren])
    return np.minimum.reduce(G), lambda v, n: nr[np.stack([R.lees(g, v) for g in G]).argmin(0)]


def speler(M):
    """een pop in losse delen, alles vanaf het gewricht waar het om draait"""
    ell = lambda R, c, a: bol(R, c, a)
    # romp: shirt met plooien en een korte broek
    R = Rooster((-0.24, 0, -0.16), (0.24, 0.30, 0.66), RS)
    shirt = smin(ell(R, (0.01, 0, 0.36), (0.118, 0.178, 0.20)), ell(R, (0, 0, 0.12), (0.112, 0.152, 0.16)), 0.10)
    shirt = smin(shirt, staaf(R, (0, 0, 0.505), (0, 0.165, 0.485), 0.062, 0.060), 0.05)
    shirt = smax(shirt, 0.005 - R.z, 0.015)
    plooi = np.sin(R.z * 41 + R.x * 19) * np.cos(R.y * 29 + R.z * 13)
    shirt = shirt + (0.0028 * plooi).astype(np.float32)
    broek = smax(ell(R, (-0.012, 0, -0.01), (0.128, 0.172, 0.135)), R.z - 0.03, 0.02)
    hals = staaf(R, (0.0, 0, 0.50), (0.014, 0, 0.64), 0.052)
    G, kies = soorten(R, (shirt, "jas"), (broek, "broek"), (hals, "huid"))
    stel(M, "romp", R, G, 800, kies, binnen=0)
    # hoofd, twee kapsels
    for i in (0, 1):
        R = Rooster((-0.17, 0, 0.55), (0.17, 0.14, 0.90), 0.0065)
        hoofd = smin(
            ell(R, (0.015, 0, 0.735), (0.094, 0.075, 0.112)), ell(R, (0.040, 0, 0.685), (0.060, 0.052, 0.062)), 0.04
        )
        neus = staaf(R, (0.100, 0, 0.740), (0.114, 0, 0.715), 0.011, 0.014)
        oor = ell(R, (0.005, 0.075, 0.725), (0.020, 0.010, 0.028))
        gezicht = smin(smin(hoofd, neus, 0.014), oor, 0.008)
        dik = 0.0 if i == 0 else 0.014
        haar = smax(
            ell(R, (0.000, 0, 0.750), (0.105 + dik, 0.085 + dik, 0.118 + dik)),
            m(R.x - 0.058 - 0.5 * (R.z - 0.79), 0.70 - R.z + 0.75 * (R.x + 0.03)),
            0.016,
        )
        if i:
            haar = haar + (0.004 * np.sin(R.x * 95) * np.sin(R.y * 95) * np.sin(R.z * 95)).astype(np.float32)
        G, kies = soorten(R, (gezicht, "huid"), (haar, "haar"))
        stel(M, f"hoofd{i}", R, G, 620, kies, binnen=0)
        # ogen, wenkbrauwen en een mond, net op de huid
        voor = lambda y, z, uit=0.001: np.array(
            [
                np.linspace(0.16, 0, 320)[
                    np.argmax(
                        R.lees(
                            np.ascontiguousarray(G, np.float32),
                            np.stack([np.linspace(0.16, 0, 320), np.full(320, y), np.full(320, z)], 1),
                        )
                        < 0
                    )
                ]
                + uit,
                y,
                z,
            ]
        )
        for s in (1, -1):
            V, T, N = draai([(0, -1), (0.7, -0.7), (1, 0), (0.7, 0.7), (0, 1)], 8, "z")
            for maat, c, mat in (
                ((0.004, 0.0125, 0.0068), voor(0.030, 0.746, -0.0012), "veer"),
                ((0.004, 0.0058, 0.0062), voor(0.030, 0.746, 0.0004), "haar"),
            ):
                e = (np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]) * V[T[:, 0]]).sum()
                M.bij(
                    f"hoofd{i}",
                    V * maat + c * [1, s, 1],
                    T if e > 0 else T[:, ::-1],
                    V / (np.linalg.norm(V, axis=1, keepdims=True) + 1e-9),
                    mat,
                    binnen=0,
                )
            pijp(
                M,
                f"hoofd{i}",
                [voor(y, z) * [1, s, 1] for y, z in ((0.016, 0.763), (0.030, 0.767), (0.044, 0.762))],
                0.0034,
                "haar",
                5,
            )
        pijp(
            M,
            f"hoofd{i}",
            [voor(abs(y), 0.681 + 6 * y * y, 0.0) * [1, np.sign(y) or 1, 1] for y in (-0.021, -0.01, 0, 0.01, 0.021)],
            0.0032,
            "borst",
            5,
        )
    # been: korte broek over de dij, daaronder huid; kous en schoen
    R = Rooster((-0.15, 0, -0.52), (0.15, 0.15, 0.12), RS)
    pijpje = smax(staaf(R, (0, 0, 0), (0.0, 0, -0.30), 0.100, 0.106), -0.255 - R.z, 0.008)
    dij = staaf(R, (0, 0, -0.05), (0, 0, -DIJ), 0.078, 0.054)
    G, kies = soorten(R, (pijpje, "broek"), (dij, "huid"))
    stel(M, "dij", R, G, 190, kies, binnen=0)
    R = Rooster((-0.14, 0, -0.52), (0.24, 0.12, 0.08), RS)
    knie = staaf(R, (0, 0, 0), (-0.004, 0, -0.09), 0.054, 0.051)
    kous = smin(
        staaf(R, (-0.006, 0, -0.10), (-0.016, 0, -0.20), 0.055, 0.058),
        staaf(R, (-0.016, 0, -0.20), (0, 0, -0.40), 0.056, 0.038),
        0.03,
    )
    schoen = smin(
        staaf(R, (-0.045, 0, -0.440), (0.150, 0, -0.455), 0.040, 0.034),
        ell(R, (0, 0, -0.41), (0.055, 0.042, 0.05)),
        0.03,
    )
    schoen = smax(schoen, -0.485 - R.z, 0.008)
    G, kies = soorten(R, (knie, "huid"), (kous, "jas"), (schoen, "kunststof"))
    stel(M, "scheen", R, G, 250, kies, binnen=0)
    # arm: korte mouw, blote onderarm en hand
    R = Rooster((-0.10, 0, -0.36), (0.10, 0.10, 0.09), 0.0075)
    mouw = smax(staaf(R, (0, 0, 0), (0, 0, -0.20), 0.063, 0.066), -0.165 - R.z, 0.008)
    G, kies = soorten(R, (mouw, "jas"), (staaf(R, (0, 0, -0.05), (0, 0, -BOVEN), 0.045, 0.037), "huid"))
    stel(M, "bovenarm", R, G, 120, kies, binnen=0)
    R = Rooster((-0.10, 0, -0.40), (0.10, 0.10, 0.06), 0.0075)
    hand = smin(
        staaf(R, (0, 0, 0), (0.004, 0, -0.235), 0.038, 0.027), ell(R, (0.010, 0, -0.29), (0.036, 0.022, 0.056)), 0.02
    )
    stel(M, "onderarm", R, hand, 110, "huid", binnen=0)


def publiek(M):
    """toeschouwers langs de lijn, in vijf groepen, elk in rust en juichend; verzonnen mensen"""
    kleding = ["jas", "snavel", "leer", "veer", "muts", "stof", "snavel", "bruin", "jas", "plaat"]
    vormen = {}
    for stand in ("rust", "juich"):
        for i, breed in enumerate((1.0, 1.12)):
            R = Rooster((-0.42, -0.62, 0), (0.42, 0.62, 2.35), 0.016)
            romp = smin(
                bol(R, (0, 0, 1.22), (0.125 * breed, 0.19 * breed, 0.27)),
                bol(R, (0, 0, 0.98), (0.12 * breed, 0.165 * breed, 0.17)),
                0.10,
            )
            broek, schoen, hand = [], [], [staaf(R, (0, 0, 1.44), (0.01, 0, 1.56), 0.055)]
            for k in (1, -1):
                broek.append(staaf(R, (0, 0.09 * k, 0.93), (0.02, 0.10 * k, 0.12), 0.095, 0.062))
                schoen.append(staaf(R, (-0.03, 0.10 * k, 0.05), (0.15, 0.12 * k, 0.045), 0.05, 0.042))
                if stand == "juich":
                    a, b, c = (0, 0.19 * k, 1.42), (0.05, 0.33 * k, 1.62), (0.08, 0.27 * k, 1.90)
                else:
                    a, b, c = (0, 0.19 * k, 1.42), (-0.03, 0.29 * k, 1.17), (0.20, (0.17 + 0.09 * i) * k, 1.10)
                romp = smin(romp, smin(staaf(R, a, b, 0.062, 0.052), staaf(R, b, c, 0.052, 0.042), 0.02), 0.04)
                hand.append(bol(R, np.array(c) + (0.03, 0, 0.05 if stand == "juich" else 0), (0.045, 0.04, 0.055)))
            hoofd = smin(
                bol(R, (0.02, 0, 1.68), (0.095, 0.077, 0.118)), bol(R, (0.115, 0, 1.655), (0.022, 0.014, 0.02)), 0.02
            )
            haar = smax(bol(R, (0, 0, 1.70), (0.108, 0.09, 0.122)), R.x - 0.055 - 0.5 * (R.z - 1.74), 0.01)
            if i:
                haar = np.minimum(haar, bol(R, (-0.05, 0, 1.57), (0.062, 0.095, 0.15)))
            alles = [
                (romp, "jas"),
                (np.minimum.reduce(broek), "broek"),
                (np.minimum.reduce(schoen), "kunststof"),
                (np.minimum.reduce([*hand, hoofd]), "huid"),
                (haar, "haar"),
            ]
            G, kies = soorten(R, *alles)
            N = Model()
            stel(N, "x", R, G, 600, kies, binnen=0)
            vormen[stand, i] = N.delen["x"][0]
    toeval = np.random.default_rng(5)
    # x = noord, y = west: de verre kant is oost, dus y negatief; daar staan ze twee rijen dik, ook achter de doelen
    plek = [(x, -B - 1.5) for x in np.arange(-13.2, 13.3, 0.98) if abs(x) > 0.6]
    plek += [(x, -B - 2.35) for x in np.arange(-12.7, 12.8, 1.15)]
    plek += [(k * (L + 2.3), y) for k in (1, -1) for y in (-7.6, -6.7, -5.8, -4.9, -4.0, -3.1, 3.3, 4.2, 5.1, 6.0)]
    plek.sort(key=lambda q: np.arctan2(q[0], -q[1]))  # buren in dezelfde groep
    for n, (x, y) in enumerate(plek):
        x, y = x + toeval.uniform(-0.12, 0.12), y + toeval.uniform(-0.15, 0.05)
        kijk = np.arctan2(-y * 0.8, -x * 0.5) + toeval.uniform(-0.2, 0.2)
        c, s, maat = np.cos(kijk), np.sin(kijk), toeval.uniform(0.9, 1.05)
        for stand in ("rust", "juich"):
            q = vormen[stand, n % 2]
            draai_ = np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]])
            mat = np.where(q["m1"] == MAT["jas"], MAT[kleding[n % len(kleding)]], q["m1"])
            mat[q["m1"] == MAT["broek"]] = MAT[("broek", "stof", "broek", "bruin")[n % 4]]
            M.bij(
                f"{stand}{n * 5 // len(plek)}",
                (q["V"] * maat @ draai_ + (x, y, 0.02)) * PUBLIEK,
                q["T"],
                q["N"] @ draai_,
                mat,
                ao=q["ao"],
                binnen=0,
            )


if __name__ == "__main__":
    M = Model()
    vloer(M)
    doelen(M)
    for d in ("vloer", "net", "doel"):
        for q in M.delen[d]:
            q["V"] = q["V"] * HALF
    bal(M)
    M.schrijf(
        "voetbal",
        dict(plek=PLEK, schaal=1 / HALF, half=(B, L), vloer=VLOER, doel=DOEL, bal=BAL),
    )
    M = Model()
    speler(M)
    M.schrijf("speler", dict(heup=HEUP, schouder=SCHOUDER, dij=DIJ, boven=BOVEN, huid=MAT["huid"]))
    M = Model()
    publiek(M)
    M.schrijf("publiek", dict(schaal=1 / PUBLIEK, rood=MAT["snavel"]))
