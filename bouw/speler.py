"""Voetballer uit afstandsvelden, met botten om hem te laten bewegen. Eigen ontwerp, lijkt op niemand.

python bouw/speler.py           maakt public/data/speler.bin en speler.json

x = vooruit, y = links, z = omhoog, meters. Hij staat rechtop met de armen schuin omlaag. src/spelers.js draait de botten.
Een hoekpunt is 16 bytes: plek en gewicht van het eerste bot, richting en contactschaduw, stof, twee botten en kapsel.
"""

import gzip
import json

from voertuig import *

# zelfde volgorde als in src/spelers.js
STOFFEN = "shirt mouw broek kous schoen huid arm hand haar zool".split()
S = {n: i for i, n in enumerate(STOFFEN)}
BOT = "heup borst hoofd armL onderL armR onderR dijL scheenL voetL dijR scheenR voetR".split()
# draaipunten; rechts is het spiegelbeeld
HEUP, RUG, NEK = (0, 0, 0.95), (0, 0, 1.10), (-0.012, 0, 1.485)
SCHOUDER, ELLEBOOG, POLS = (-0.008, 0.178, 1.405), (-0.008, 0.352, 1.196), (0.012, 0.508, 1.010)
LIES, KNIE, ENKEL = (0.0, 0.092, 0.915), (0.012, 0.106, 0.500), (-0.012, 0.112, 0.085)
VINGERS = (0.026, 0.590, 0.905)
H = 0.0085
m = np.maximum


def romp(R, a, b, z0, z1, rond=0.02):
    """lijf met een ovale doorsnede; a en b geven per hoogte de halve diepte en breedte"""
    A, B = a(R.z).astype(np.float32), b(R.z).astype(np.float32)
    q = np.sqrt((R.x / A) ** 2 + (R.y / B) ** 2)
    g = np.sqrt((R.x / A**2) ** 2 + (R.y / B**2) ** 2) + 1e-6
    d = q * (q - 1) / g
    return smax(smax(d, z0 - R.z, rond), R.z - z1, rond)


def lijf():
    R = Rooster((-0.24, 0, -0.012), (0.24, 0.66, 1.86), H)
    p = lambda *P: trap(*P)
    # shirt: valt los over de broek
    shirt = romp(
        R,
        p((0.86, 0.128), (0.96, 0.120), (1.10, 0.106), (1.26, 0.118), (1.37, 0.108), (1.46, 0.070), (1.52, 0.055)),
        p((0.86, 0.172), (0.96, 0.166), (1.10, 0.150), (1.26, 0.166), (1.37, 0.182), (1.43, 0.140), (1.52, 0.062)),
        0.885,
        1.492,
        0.012,
    )
    # borst iets naar voren, rug hol
    shirt = smin(shirt, bol(R, (0.030, 0.062, 1.300), (0.088, 0.100, 0.110)), 0.05)
    s, e = np.array(SCHOUDER), np.array(ELLEBOOG)
    mouw = staaf(R, s, s + (e - s) * 0.66, 0.066, 0.072)
    d = (e - s) / np.linalg.norm(e - s)
    mouw = smax(mouw, (R.x - s[0]) * d[0] + (R.y - s[1]) * d[1] + (R.z - s[2]) * d[2] - 0.165, 0.008)
    # plooien in de stof
    plooi = 0.0032 * np.sin(R.z * 52 + R.x * 24 + R.y * 9) * np.cos(R.y * 31 - R.z * 14)
    kleed = smin(shirt, mouw, 0.045) + plooi.astype(np.float32)
    # broek: twee wijde pijpen
    broek = romp(R, p((0.78, 0.112), (0.98, 0.118)), p((0.78, 0.166), (0.98, 0.156)), 0.80, 0.985, 0.012)
    pijp = staaf(R, (0.002, 0.094, 0.90), (0.010, 0.112, 0.56), 0.096, 0.101)
    pijp = smax(pijp, 0.632 - R.z, 0.006)
    broek = smin(broek, pijp, 0.03) + (plooi * 0.9).astype(np.float32)
    # huid
    l, k, n = LIES, KNIE, ENKEL
    been = smin(staaf(R, l, k, 0.078, 0.054), bol(R, (0.030, 0.106, 0.505), (0.040, 0.045, 0.055)), 0.03)
    kuit = smin(
        staaf(R, k, (-0.012, 0.110, 0.34), 0.050, 0.056), staaf(R, (-0.012, 0.110, 0.34), n, 0.056, 0.036), 0.03
    )
    arm = smin(staaf(R, s, e, 0.050, 0.041), staaf(R, e, POLS, 0.041, 0.028), 0.02)
    hand = smin(
        staaf(R, POLS, VINGERS, 0.029, 0.020), staaf(R, (0.030, 0.520, 0.985), (0.062, 0.545, 0.940), 0.012), 0.015
    )
    hals = staaf(R, (-0.014, 0, 1.44), (0.002, 0, 1.575), 0.052, 0.050)
    hoofd = smin(
        bol(R, (0.012, 0, 1.672), (0.093, 0.074, 0.112)), bol(R, (0.038, 0, 1.622), (0.062, 0.052, 0.060)), 0.04
    )
    neus = staaf(R, (0.096, 0, 1.678), (0.110, 0, 1.652), 0.011, 0.014)
    oor = bol(R, (0.004, 0.074, 1.662), (0.020, 0.010, 0.028))
    gezicht = smin(smin(smin(hoofd, hals, 0.025), neus, 0.014), oor, 0.008)
    kous = np.where(R.z < 0.435, kuit - 0.005, 1.0).astype(np.float32)
    kous = smax(kous, R.z - 0.430, 0.006)
    schoen = smin(
        staaf(R, (-0.052, 0.112, 0.052), (0.120, 0.120, 0.040), 0.043, 0.035),
        staaf(R, (-0.030, 0.112, 0.085), (0.010, 0.113, 0.080), 0.045),
        0.03,
    )
    schoen = smax(schoen, 0.004 - R.z, 0.006)
    delen = dict(
        shirt=kleed, broek=broek, huid=np.minimum(been, kuit), arm=arm, hand=hand, kop=gezicht, kous=kous, schoen=schoen
    )
    return R, delen


def kapsels(R):
    """drie kapsels, elk als eigen schil om het hoofd"""
    kop = lambda dx, dz, a: bol(R, (dx, 0, 1.688 + dz), a)
    voor = m(R.x - 0.050 - 0.5 * (R.z - 1.727), 1.627 - R.z + 0.75 * (R.x + 0.03))
    kort = smax(kop(-0.002, 0, (0.109, 0.088, 0.122)), voor, 0.018)
    staart = smin(kort, staaf(R, (-0.105, 0, 1.700), (-0.165, 0, 1.560), 0.032, 0.020), 0.025)
    krul = smax(kop(-0.012, 0.018, (0.135, 0.117, 0.140)), voor - 0.012, 0.02)
    krul = krul + (0.006 * np.sin(R.x * 95) * np.sin(R.y * 90) * np.sin(R.z * 100)).astype(np.float32)
    return [kort, staart, krul]


# elk bot als lijnstuk met een dikte; daaruit volgt hoeveel een punt meebeweegt
STUK = dict(
    heup=((0, 0, 0.84), (0, 0, 1.02), 0.15),
    borst=((0, 0, 1.17), (0, 0, 1.42), 0.15),
    hoofd=((-0.005, 0, 1.54), (0.012, 0, 1.75), 0.09),
    arm=(SCHOUDER, ELLEBOOG, 0.050),
    onder=(ELLEBOOG, VINGERS, 0.040),
    dij=(LIES, KNIE, 0.075),
    scheen=(KNIE, ENKEL, 0.052),
    voet=((-0.03, 0.112, 0.05), (0.13, 0.118, 0.03), 0.045),
)
# welke botten aan welk deel mogen trekken
MAG = dict(
    shirt=("heup", "borst", "arm"),
    mouw=("borst", "arm"),
    broek=("heup", "dij"),
    huid=("dij", "scheen"),
    arm=("arm", "onder"),
    hand=("onder",),
    kop=("borst", "hoofd"),
    haar=("hoofd",),
    kous=("dij", "scheen", "voet"),
    schoen=("scheen", "voet"),
)


def gewicht(V, deel):
    """per punt de twee botten die het meest trekken en het gewicht van het eerste"""
    n = len(V)
    b1, b2, w1 = np.zeros(n, int), np.zeros(n, int), np.ones(n)
    Y = V * [1, 0, 1] + np.abs(V) * [0, 1, 0]
    for d in np.unique(deel):
        i = np.nonzero(deel == d)[0]
        W, B = [], []
        for naam in MAG[d]:
            a, b, r = STUK[naam]
            a, b = np.array(a, float), np.array(b, float)
            e = b - a
            t = np.clip(((Y[i] - a) @ e) / (e @ e), 0, 1)
            q = np.linalg.norm(Y[i] - a - t[:, None] * e, axis=1) / r
            W.append(1 / (0.15 + q) ** 5)
            kant = np.where(V[i, 1] >= 0, "L", "R")
            B.append([BOT.index(naam if naam in BOT else naam + k) for k in kant])
        W, B = np.array(W), np.array(B)
        o = np.argsort(-W, axis=0)
        k = np.arange(len(i))
        b1[i] = B[o[0], k]
        if len(W) > 1:
            b2[i] = B[o[1], k]
            w1[i] = W[o[0], k] / (W[o[0], k] + W[o[1], k])
        else:
            b2[i] = b1[i]
    return b1, b2, w1


def stuk(R, G, doel):
    G = np.ascontiguousarray(np.broadcast_to(G, R.n), np.float32)
    v, f = heel(*huid(R, G, doel))
    return v, f, norm(R, gaussian_filter(G, 0.7), v)


def main():
    R, D = lijf()
    alles = np.minimum.reduce([np.broadcast_to(g, R.n) for g in D.values()])
    v, f, n = stuk(R, alles, 1750)
    namen = list(D)
    q = np.stack([R.lees(np.ascontiguousarray(np.broadcast_to(D[k], R.n), np.float32), v) for k in namen]).argmin(0)
    deel = np.array(namen)[q]
    kap = kapsels(R)
    ao = 0.25 + 0.75 * zicht(R, np.minimum(alles, kap[0]), v, n, 64, 0.7, 0.0)
    # een mouw is shirt dat aan de arm hangt; de handen krijgen handschoenen bij de keeper
    mouw = (deel == "shirt") & (np.abs(v[:, 1]) > 0.20)
    deel[mouw] = "mouw"
    stof = np.array([S[{"kop": "huid"}.get(d, d)] for d in deel])
    stof[(deel == "schoen") & (v[:, 2] < 0.020)] = S["zool"]
    L = [(v, f, n, ao, deel, stof, np.zeros(len(v), int))]
    for i, k in enumerate(kap):
        v, f, n = stuk(R, k, [130, 160, 190][i])
        a = 0.25 + 0.75 * zicht(R, np.minimum(alles, k), v, n, 48, 0.5)
        L.append(
            (v, f, n, a, np.full(len(v), "haar", dtype=object), np.full(len(v), S["haar"]), np.full(len(v), i + 1))
        )
    buf, T, o = b"", [], 0
    om = lambda P: np.stack([-P[:, 1], P[:, 2], -P[:, 0]], 1)
    for v, f, n, ao, deel, stof, kapsel in L:
        b1, b2, w = gewicht(v, deel.astype(str))
        a = np.zeros((len(v), 16), np.uint8)
        a[:, :6] = np.round(om(v) * 4000).astype("<i2").view(np.uint8).reshape(-1, 6)
        a[:, 6:8] = np.round(w * 32767).astype("<i2").view(np.uint8).reshape(-1, 2)
        a[:, 8:11] = np.round(om(n) * 127).astype(np.int8).view(np.uint8)
        a[:, 11] = np.round(np.clip(ao, 0, 1) * 127)
        a[:, 12], a[:, 13], a[:, 14], a[:, 15] = stof, b1, b2, kapsel
        buf += a.tobytes()
        T.append(f + o)
        o += len(v)
    T = np.vstack(T).astype("<u2")
    P = lambda p, s=1: [round(float(-p[1] * s), 4), round(float(p[2]), 4), round(float(-p[0]), 4)]
    plek = [HEUP, RUG, NEK]
    G = [P(p) for p in plek]
    for s in (1, -1):
        G += [P(SCHOUDER, s), P(ELLEBOOG, s)]
    for s in (1, -1):
        G += [P(LIES, s), P(KNIE, s), P(ENKEL, s)]
    z = gzip.compress(buf + T.tobytes(), 9, mtime=0)
    open(f"{SITE}/speler.bin", "wb").write(z)
    json.dump(
        dict(punten=o, hoeken=int(T.size), bot=BOT, gewricht=G, stof=STOFFEN),
        open(f"{SITE}/speler.json", "w"),
        separators=(",", ":"),
    )
    print("speler", len(T), "driehoeken", o, "punten", len(z) // 1000, "kB")


if __name__ == "__main__":
    main()
