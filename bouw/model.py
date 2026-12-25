"""Losse modellen: auto's (eigen ontwerp, geen merk), lantaarns, borden, banken, speeltoestellen, koeien."""

from paden import *
import numpy as np, json, gzip, math, cv2, sys

OUT = WERK + "/dorp/"
UIT = {}
nrm = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


class M:
    def __init__(s):
        s.T = []
        s.C = []
        s.U = []  # driehoeken (3,3), kleur+mat, uv

    def tri(s, a, b, c, k, m=0, uv=((0, 0), (0, 0), (0, 0))):
        s.T.append((a, b, c))
        s.C.append((*k, m))
        s.U.append(uv)

    def quad(s, a, b, c, d, k, m=0, uv=((0, 0), (1, 0), (1, 1), (0, 1))):
        s.tri(a, b, c, k, m, (uv[0], uv[1], uv[2]))
        s.tri(a, c, d, k, m, (uv[0], uv[2], uv[3]))

    def doos(s, c, d, k, m=0, rz=0, ry=0):
        x, y, z = np.array(d) / 2
        P = np.array(
            [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)], float
        )
        if ry:
            q, w = math.cos(ry), math.sin(ry)
            P = np.c_[P[:, 0] * q + P[:, 2] * w, P[:, 1], -P[:, 0] * w + P[:, 2] * q]
        if rz:
            q, w = math.cos(rz), math.sin(rz)
            P = np.c_[P[:, 0] * q - P[:, 1] * w, P[:, 0] * w + P[:, 1] * q, P[:, 2]]
        P = P + np.array(c)
        for f in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
            s.quad(*[P[i] for i in f], k, m)

    def buis(s, a, b, r0, r1, k, m=0, n=8, dop=True):
        a, b = np.array(a, float), np.array(b, float)
        t = nrm(b - a)
        u = nrm(np.cross(t, [0, 0, 1.0] if abs(t[2]) < 0.9 else [1.0, 0, 0]))
        w = np.cross(t, u)
        an = np.arange(n + 1) * 2 * np.pi / n
        A = a + r0 * (np.cos(an)[:, None] * u + np.sin(an)[:, None] * w)
        B = b + r1 * (np.cos(an)[:, None] * u + np.sin(an)[:, None] * w)
        for i in range(n):
            if r1 > 1e-4:
                s.quad(A[i], A[i + 1], B[i + 1], B[i], k, m)
            else:
                s.tri(A[i], A[i + 1], b, k, m)
            if dop:
                if r1 > 1e-4:
                    s.tri(B[i], B[i + 1], b, k, m)
                s.tri(A[i + 1], A[i], a, k, m)

    def bol(s, c, r, k, m=0, nu=10, nv=6, ex=2.6):  # afgeronde doos (superellipsoide)
        c, r = np.array(c, float), np.array(r, float)
        sp = lambda v, e: np.sign(v) * np.abs(v) ** (2 / e)
        P = [
            [
                c
                + r
                * np.array(
                    [
                        sp(math.cos(a), ex) * sp(math.cos(b), ex),
                        sp(math.sin(a), ex) * sp(math.cos(b), ex),
                        sp(math.sin(b), ex),
                    ]
                )
                for a in np.linspace(0, 2 * np.pi, nu + 1)
            ]
            for b in np.linspace(-np.pi / 2, np.pi / 2, nv + 1)
        ]
        for j in range(nv):
            for i in range(nu):
                s.quad(P[j][i], P[j][i + 1], P[j + 1][i + 1], P[j + 1][i], k, m)

    def klaar(s, naam, knik=38):
        T = np.array(s.T, float)
        C = np.array(s.C, float)
        U = np.array(s.U, float).reshape(-1, 2)
        fn = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
        k = np.linalg.norm(fn, axis=1) > 1e-9
        T = T[k]
        C = C[k]
        fn = fn[k]
        U = U.reshape(-1, 3, 2)[k].reshape(-1, 2)
        u = nrm(fn)
        V = T.reshape(-1, 3)
        key = np.round(V * 400).astype(int)
        _, inv = np.unique(key, axis=0, return_inverse=True)
        inv = inv.reshape(-1)
        N = np.zeros_like(V)
        cs = math.cos(math.radians(knik))
        fi = np.repeat(np.arange(len(T)), 3)
        o = np.argsort(inv)
        sp = np.split(o, np.cumsum(np.bincount(inv))[:-1])
        for g in sp:
            f = fi[g]
            d = u[f] @ u[f].T
            w = (d > cs) * np.linalg.norm(fn[f], axis=1)[None]
            N[g] = nrm(w @ u[f])
        col = np.repeat(C, 3, 0)
        R = np.c_[
            np.round(V * 1000),
            np.round(N * 120),
            np.round(np.clip(col[:, :3], 0, 1) * 255),
            col[:, 3],
            np.round(U * 255),
        ].astype(int)
        q, f, inv = np.unique(R, axis=0, return_index=True, return_inverse=True)
        UIT[naam] = (q, inv.reshape(-1))
        return len(T)


WI = (0.86, 0.86, 0.84)
GR = (0.10, 0.24, 0.17)
ZW = (0.05, 0.05, 0.055)
ST = (0.50, 0.52, 0.54)
HT = (0.42, 0.27, 0.15)
RD = (0.70, 0.08, 0.06)
BL = (0.05, 0.16, 0.48)
GE = (0.85, 0.62, 0.05)
RU = (0.030, 0.030, 0.033)
from scipy.interpolate import PchipInterpolator as PC


def wagen(naam, L, W, H, wb, r, prof, lod=0, bus=False):
    """prof: dict met lijnen (x,z): gordel, kap (dak- en motorkaplijn); x loopt van achter (-) naar voor (+)"""
    m = M()
    w = W / 2
    h2 = L / 2
    xs = (
        (lambda q: np.sort(np.concatenate([q, (q[1:] + q[:-1]) / 2])))(np.array(prof["x"]))
        if lod == 0
        else np.array(prof["x"])[prof["k"]]
    )
    zb = PC(*zip(*prof["gordel"]))(xs)
    zr = np.interp(xs, *zip(*prof["kap"]))
    zr = PC(*zip(*prof["kap"]))(xs)
    top = max(zr)
    LK = (1, 1, 1)
    DK = (0.035, 0.035, 0.038)
    GL = (0.02, 0.022, 0.025)
    e = np.clip((np.abs(xs) - h2 + 0.55) / 0.55, 0, 1)
    wd = w * (1 - 0.045 * e - 0.13 * e**3.2)
    z0 = 0.17 + 0.05 * e + 0.07 * e**3
    R = []
    for i, x in enumerate(xs):
        b, q, W_ = zb[i], zr[i], wd[i]
        t = np.clip((q - b) / (top - b), 0, 1)
        kp = b + 0.015
        R.append(
            [
                (x, 0, z0[i]),
                (x, 0.80 * W_, z0[i]),
                (x, 0.965 * W_, z0[i] + 0.075),
                (x, W_, min(0.44, b - 0.22)),
                (x, 1.004 * W_, min(0.60, b - 0.13)),
                (x, 0.988 * W_, b - 0.075),
                (x, 0.955 * W_, b - 0.012),
                (x, 0.915 * W_, b + 0.006),
                (x, (0.905 - 0.02 * t) * W_, b + 0.02 + 0.008 * t),
                (x, (0.885 - 0.150 * t) * W_, b + 0.022 + (q - b - 0.022) * 0.86 if t > 0.02 else kp),
                (x, (0.80 - 0.155 * t) * W_, q - 0.022 * t),
                (x, (0.45 - 0.05 * t) * W_, q + 0.018 * t + 0.006),
                (x, 0, q + 0.030 * t + 0.010),
            ]
        )
    R = np.array(R)
    n = len(xs)
    F = np.array([1, -1, 1.0])
    T = np.clip((zr - zb) / (top - zb), 0, 1)
    for i in range(n - 1):
        tm = (T[i] + T[i + 1]) / 2
        schuin = abs(zr[i + 1] - zr[i]) > 0.13 * (xs[i + 1] - xs[i]) and tm < 0.985 and max(T[i], T[i + 1]) > 0.22
        for j in range(12):
            k, mt = (DK, 0) if j < 2 else (LK, 1)
            if j == 7:
                k, mt = (DK, 0) if tm > 0.08 else (LK, 1)
            if j == 8:
                k, mt = (GL, 2) if tm > 0.18 and not (bus and xs[i] < L * 0.10) else (LK, 1)
            if j in (10, 11) and schuin and not (bus and xs[i] < 0):
                k, mt = GL, 2
            a, b_, c, d = R[i, j], R[i + 1, j], R[i + 1, j + 1], R[i, j + 1]
            m.quad(b_, a, d, c, k, mt)
            m.quad(a * F, b_ * F, c * F, d * F, k, mt)
    for i, o in ((0, -1), (n - 1, 1)):
        for j in range(1, 12):
            a, b_ = R[i, j], R[i, j + 1]
            if np.abs(a - b_).sum() < 1e-4:
                continue
            q = (a * F, a, b_, b_ * F)
            k, mt = (DK, 0) if j < 2 else (LK, 1)
            m.quad(*(q if o > 0 else q[::-1]), k, mt)
    Y = lambda x, f=1.0: float(np.interp(x, xs, wd)) * f
    ns = 16 if lod == 0 else 7
    for x in (-wb / 2 + prof.get("dx", 0), wb / 2 + prof.get("dx", 0)):
        for sd in (1, -1):
            y = sd * Y(x)
            an = np.linspace(-0.42, np.pi + 0.42, 13 if lod == 0 else 6)
            Ra = r * 1.17
            c = np.array([x, y * 1.006, r + 0.02])
            for a, b_ in zip(an[:-1], an[1:]):
                p = (c + [Ra * math.cos(a), 0, Ra * math.sin(a)], c + [Ra * math.cos(b_), 0, Ra * math.sin(b_)])
                m.tri(*((c, p[1], p[0]) if sd > 0 else (c, p[0], p[1])), (0.012, 0.012, 0.013))
            m.buis((x, y * 0.78, r), (x, y * 1.012, r), r, r, RU, 0, ns)
            m.buis((x, y * 1.012, r), (x, y * 1.022, r), r, r * 0.93, RU, 0, ns)
            yv = y * 1.026
            v = (0.40, 0.41, 0.42)
            if lod:
                m.buis((x, y * 1.0, r), (x, yv, r), r * 0.66, r * 0.62, v, 3, ns)
                continue
            q = [
                (x + r * 0.70 * math.cos(a), yv - sd * 0.012, r + r * 0.70 * math.sin(a))
                for a in np.linspace(0, 2 * np.pi, ns + 1)
            ]
            for a, b_ in zip(q[:-1], q[1:]):
                m.tri(
                    *(((x, yv - sd * 0.03, r), b_, a) if sd > 0 else ((x, yv - sd * 0.03, r), a, b_)),
                    (0.03, 0.03, 0.032),
                )
            for a, b_ in zip(np.linspace(0, 2 * np.pi, ns + 1)[:-1], np.linspace(0, 2 * np.pi, ns + 1)[1:]):
                p = [
                    (x + rr * math.cos(an_), yv, r + rr * math.sin(an_))
                    for an_, rr in ((a, r * 0.63), (a, r * 0.70), (b_, r * 0.70), (b_, r * 0.63))
                ]
                m.quad(*(p if sd < 0 else p[::-1]), v, 3)
            for k in range(5):
                a = k * 1.2566 + 0.3
                p = [
                    (x + rr * math.cos(a + s_), yv, r + rr * math.sin(a + s_))
                    for rr, s_ in ((r * 0.64, -0.13), (r * 0.64, 0.13), (r * 0.14, 0.55), (r * 0.14, -0.55))
                ]
                m.quad(*(p if sd < 0 else p[::-1]), v, 3)
    if lod:
        return m.klaar(naam)
    # stijlen, deurnaden, grepen, spiegels, lampen
    yz = lambda x, s_: (Y(x), float(np.interp(x, xs, zb)), float(np.interp(x, xs, zr)))

    def zij(x, z, uit=0.004):
        i = int(np.clip(np.searchsorted(xs, x) - 1, 0, n - 2))
        t = (x - xs[i]) / (xs[i + 1] - xs[i])
        P = R[i] * (1 - t) + R[i + 1] * t
        return float(np.interp(z, P[2:11, 2], P[2:11, 1])) + uit

    for sd in (1, -1):
        for xp, wp in prof["stijl"]:
            b_ = float(np.interp(xp, xs, zb)) + 0.02
            h_ = float(np.interp(xp, xs, zr))
            z1 = b_ + (h_ - b_) * 0.86
            q = [
                (xp - wp / 2, sd * zij(xp - wp / 2, b_), b_),
                (xp + wp / 2, sd * zij(xp + wp / 2, b_), b_),
                (xp + wp / 2, sd * zij(xp + wp / 2, z1), z1),
                (xp - wp / 2, sd * zij(xp - wp / 2, z1), z1),
            ]
            m.quad(*(q[::-1] if sd > 0 else q), (0.02, 0.02, 0.022) if not bus else LK, 0 if not bus else 1)
        for xn in prof["naad"]:
            z = np.linspace(0.26, float(np.interp(xn, xs, zb)) - 0.01, 5)
            for a, b_ in zip(z[:-1], z[1:]):
                q = [
                    (xn - 0.006, sd * zij(xn, a, 0.003), a),
                    (xn + 0.006, sd * zij(xn, a, 0.003), a),
                    (xn + 0.006, sd * zij(xn, b_, 0.003), b_),
                    (xn - 0.006, sd * zij(xn, b_, 0.003), b_),
                ]
                m.quad(*(q[::-1] if sd > 0 else q), (0.015, 0.015, 0.016))
        for xg in prof["greep"]:
            z = float(np.interp(xg, xs, zb)) - 0.11
            m.doos((xg, sd * (zij(xg, z) + 0.008), z), (0.17, 0.022, 0.026), LK, 1)
        xm = prof["spiegel"]
        zm = float(np.interp(xm, xs, zb)) + 0.10
        m.bol((xm, sd * (Y(xm) + 0.085), zm), (0.062, 0.105, 0.066), LK, 1)
        m.doos((xm + 0.01, sd * (Y(xm) - 0.02), zm - 0.045), (0.05, 0.13, 0.025), DK)
        yy = sd * (Y(xm) + 0.085)
        q = [(xm - 0.0635, yy + a * 0.082, zm + b * 0.046) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        m.quad(*q[::-1], (0.3, 0.32, 0.34), 2)
        # koplamp en achterlicht volgen de carrosserie
        for lijst, k, mt in ((prof["kop"], (0.55, 0.58, 0.62), 8), (prof["achter"], (0.40, 0.012, 0.012), 9)):
            (xa, xb), (za, zb_), vz = lijst
            q = []
            for x, z in ((xa, za), (xb, za), (xb, zb_), (xa, zb_)):
                q.append((x, sd * zij(x, z, 0.007), z))
            m.quad(*(q[::-1] if sd > 0 else q), k, mt)
            xe = xs[-1] if vz > 0 else xs[0]
            ye = Y(xe)
            bi = 0.60 if vz > 0 else (0.86 if bus else 0.66)
            q = [
                (xe + vz * 0.008, sd * ye * 0.985, za),
                (xe + vz * 0.008, sd * ye * bi, za + 0.018),
                (xe + vz * 0.008, sd * ye * bi, zb_ - 0.03),
                (xe + vz * 0.008, sd * ye * 0.985, zb_),
            ]
            m.quad(*(q if (sd > 0) != (vz > 0) else q[::-1]), k, mt)
    f, a = xs[-1] + 0.010, xs[0] - 0.010
    m.quad((f, -0.50, 0.30), (f, 0.50, 0.30), (f, 0.44, 0.47), (f, -0.44, 0.47), DK)
    m.quad(
        (f + 0.004, -0.26, 0.50),
        (f + 0.004, 0.26, 0.50),
        (f + 0.004, 0.26, 0.61),
        (f + 0.004, -0.26, 0.61),
        (0.82, 0.60, 0.03),
    )
    m.quad((a, 0.26, 0.60), (a, -0.26, 0.60), (a, -0.26, 0.71), (a, 0.26, 0.71), (0.82, 0.60, 0.03))
    m.quad((a, 0.62, 0.26), (a, -0.62, 0.26), (a, -0.62, 0.40), (a, 0.62, 0.40), DK)
    if bus:  # achterdeuren met ruiten, naad en bumper
        ya = Y(xs[0])
        for sd in (1, -1):
            q = [
                (a - 0.004, sd * 0.07, 1.18),
                (a - 0.004, sd * ya * 0.80, 1.18),
                (a - 0.004, sd * ya * 0.74, 1.66),
                (a - 0.004, sd * 0.07, 1.66),
            ]
            m.quad(*(q if sd < 0 else q[::-1]), GL, 2)
        m.quad(
            (a - 0.006, 0.006, 0.45),
            (a - 0.006, -0.006, 0.45),
            (a - 0.006, -0.006, 1.82),
            (a - 0.006, 0.006, 1.82),
            (0.02, 0.02, 0.022),
        )
        m.doos((a - 0.02, 0, 0.40), (0.10, ya * 1.9, 0.17), (0.05, 0.05, 0.055))
    else:
        m.quad(
            (f + 0.002, -0.46, 0.62),
            (f + 0.002, 0.46, 0.62),
            (f + 0.001, 0.42, 0.655),
            (f + 0.001, -0.42, 0.655),
            (0.02, 0.02, 0.022),
        )
    return m.klaar(naam)


X0 = lambda L, b: np.array(
    sorted(
        set(
            [-L / 2, -L / 2 + 0.03, -L / 2 + 0.10, -L / 2 + 0.22, -L / 2 + 0.40]
            + list(b)
            + [L / 2 - 0.40, L / 2 - 0.22, L / 2 - 0.10, L / 2 - 0.03, L / 2]
        )
    )
)


def maakauto(i, L, W, H, wb, r, b, gordel, kap, stijl, naad, greep, spiegel, kop, achter, bus=False, dx=0.0):
    x = X0(L, b)
    k = [int(np.abs(x - q).argmin()) for q in (-L / 2, -L / 2 + 0.10, *[v for v in b][::2], L / 2 - 0.22, L / 2)]
    p = dict(
        x=x,
        k=sorted(set(k)),
        gordel=gordel,
        kap=kap,
        stijl=stijl,
        naad=naad,
        greep=greep,
        spiegel=spiegel,
        kop=kop,
        achter=achter,
        dx=dx,
    )
    n0 = wagen(f"auto{i}_0", L, W, H, wb, r, p, 0, bus)
    n1 = wagen(f"auto{i}_1", L, W, H, wb, r, p, 1, bus)
    print("auto", i, n0, n1)


# auto's komen uit auto2.py: gladde vorm met een tekening per kant (code 10 zij, 11 boven, 12 voor, 13 achter, 14 wiel)
import lzma, pickle

for n_, (R_, I_) in pickle.load(lzma.open(BRON + "/auto.pkl.xz")).items():
    c_ = R_[:, 6]
    k_ = np.where((c_ == 1)[:, None], (255, 255, 255), (38, 38, 40))
    UIT[n_] = (
        np.c_[np.round(R_[:, :3] * 1000), np.round(R_[:, 3:6] * 120), k_, c_, np.round(R_[:, 7:9] * 255)].astype(int),
        I_.reshape(-1),
    )
# lantaarns: donkergroene mast met gebogen arm, en de paddenstoel uit het park
LG = (0.040, 0.115, 0.085)
KP = (0.62, 0.62, 0.58)


def mast(naam, H, R0, L, kop, n=9):
    m = M()
    m.buis((0, 0, 0), (0, 0, 1.0), R0 * 1.35, R0 * 1.3, LG, 0, n)
    m.buis((0, 0, 1.0), (0, 0, 1.06), R0 * 1.3, R0, LG, 0, n)
    m.buis((0, 0, 1.06), (0, 0, H - 0.55), R0, R0 * 0.62, LG, 0, n)
    P = [(0, 0, H - 0.55)] + [
        (L * (1 - math.cos(a)), 0, H - 0.55 + 0.55 * math.sin(a)) for a in np.linspace(0.25, math.pi / 2, 5)
    ]
    for a, b in zip(P[:-1], P[1:]):
        m.buis(a, b, R0 * 0.62, R0 * 0.55, LG, 0, 6, False)
    x = P[-1][0]
    m.doos((x + kop / 2, 0, H + 0.02), (kop, 0.19, 0.075), (0.30, 0.31, 0.30), 0, 0, 0.04)
    m.doos((x + kop / 2, 0, H + 0.065), (kop * 0.8, 0.13, 0.04), (0.34, 0.35, 0.34), 0, 0, 0.04)
    m.doos((x + kop / 2 + 0.03, 0, H - 0.025), (kop * 0.78, 0.14, 0.022), (0.92, 0.91, 0.84), 4, 0, 0.04)
    print(naam, m.klaar(naam + "_0", 50))
    m = M()
    m.buis((0, 0, 0), (0, 0, H - 0.4), R0 * 1.1, R0 * 0.6, LG, 0, 4, False)
    m.buis((0, 0, H - 0.4), (x * 0.6, 0, H), R0 * 0.6, R0 * 0.55, LG, 0, 4, False)
    m.doos((x * 0.7 + kop / 2, 0, H), (kop + x * 0.4, 0.18, 0.10), (0.42, 0.43, 0.41))
    m.klaar(naam + "_1")


mast("lamp0", 6.4, 0.075, 1.15, 0.72)
mast("lamp1", 4.9, 0.058, 0.85, 0.60)
m = M()
m.buis((0, 0, 0), (0, 0, 3.45), 0.055, 0.04, LG, 0, 8)
m.buis((0, 0, 3.45), (0, 0, 3.72), 0.09, 0.11, (0.92, 0.91, 0.84), 4, 10)
m.buis((0, 0, 3.72), (0, 0, 3.80), 0.42, 0.36, KP, 0, 14)
m.buis((0, 0, 3.80), (0, 0, 3.88), 0.36, 0.06, KP, 0, 14)
m.klaar("lamp2_0", 50)
m = M()
m.buis((0, 0, 0), (0, 0, 3.5), 0.06, 0.04, LG, 0, 4, False)
m.buis((0, 0, 3.7), (0, 0, 3.86), 0.42, 0.2, KP, 0, 6)
m.klaar("lamp2_1")
# borden: 11 soorten, uv-vak in atlas 4x4
for k in range(11):
    m = M()
    h = 2.35
    m.buis((0, 0, 0), (0, 0, h + 0.25), 0.03, 0.03, (0.55, 0.56, 0.57), 0, 6)
    u, v = k % 4, k // 4
    U = lambda a, b: ((u + a) / 4, 1 - (v + 1 - b) / 4)
    b = 0.30 if k != 8 else 0.28
    p = [(-0.036, b * q[0], h + b * q[1]) for q in ((1, -1), (-1, -1), (-1, 1), (1, 1))]
    m.quad(*p, (1, 1, 1), 5, (U(0.02, 0.02), U(0.98, 0.02), U(0.98, 0.98), U(0.02, 0.98)))
    p = [(-0.030, b * q[0], h + b * q[1]) for q in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    m.quad(*p, (0.5, 0.51, 0.52), 6, (U(0.98, 0.02), U(0.02, 0.02), U(0.02, 0.98), U(0.98, 0.98)))
    m.klaar(f"bord{k}_0")
m = M()
m.buis((0, 0, 0), (0, 0, 0.86), 0.055, 0.055, (0.80, 0.80, 0.78), 0, 8)
m.buis((0, 0, 0.62), (0, 0, 0.76), 0.058, 0.058, RD, 0, 8, False)
m.buis((0, 0, 0.86), (0, 0, 0.92), 0.055, 0.02, (0.80, 0.80, 0.78), 0, 8)
m.klaar("paaltje0_0")
m = M()
for y in range(4):
    m.doos((-0.17 + y * 0.12, 0, 0.46), (0.10, 1.75, 0.04), HT)
for z in (0.62, 0.76, 0.90):
    m.doos((-0.27 - (z - 0.6) * 0.12, 0, z), (0.035, 1.75, 0.10), HT)
for y in (-0.68, 0.68):
    m.doos((0, y, 0.22), (0.42, 0.05, 0.44), (0.16, 0.17, 0.17))
    m.doos((-0.27, y, 0.66), (0.05, 0.05, 0.56), (0.16, 0.17, 0.17), 0, 0, -0.1)
m.klaar("bank0_0")
m = M()
m.buis((0, 0, 0), (0, 0, 0.95), 0.21, 0.23, (0.13, 0.20, 0.16), 0, 12)
m.buis((0, 0, 0.95), (0, 0, 1.06), 0.245, 0.16, (0.09, 0.10, 0.10), 0, 12)
m.klaar("bak0_0")
m = M()
for x, y in ((-0.7, -1.8), (-0.7, 1.8), (0.6, -1.8), (0.6, 1.8), (-0.7, 0)):
    m.doos((x, y, 1.2), (0.07, 0.07, 2.4), (0.20, 0.24, 0.24))
m.doos((0, 0, 2.44), (1.7, 4.0, 0.12), (0.20, 0.24, 0.24))
m.doos((-0.7, 0, 1.25), (0.02, 3.5, 1.9), (0.30, 0.36, 0.36), 2)
m.doos((-0.05, -1.8, 1.25), (1.2, 0.02, 1.9), (0.30, 0.36, 0.36), 2)
m.doos((-0.05, 1.8, 1.25), (1.2, 0.02, 1.9), (0.30, 0.36, 0.36), 2)
m.doos((-0.42, 0, 0.48), (0.35, 2.8, 0.05), HT)
m.doos((-0.42, -1.1, 0.23), (0.06, 0.06, 0.46), ST)
m.doos((-0.42, 1.1, 0.23), (0.06, 0.06, 0.46), ST)
m.klaar("abri0_0")
m = M()
for i in range(8):
    y = (i - 3.5) * 0.6
    m.buis((-0.3, y, 0), (-0.3, y, 0.62), 0.02, 0.02, ST, 0, 6)
    m.buis((0.3, y, 0), (0.3, y, 0.62), 0.02, 0.02, ST, 0, 6)
    m.buis((-0.3, y, 0.62), (0.3, y, 0.62), 0.02, 0.02, ST, 0, 6)
    if i % 2 == 0 or i == 5:
        k = [RD, BL, (0.08, 0.09, 0.09), (0.2, 0.35, 0.3), (0.5, 0.5, 0.52)][i % 5]
        o = 0.12
        for x in (-0.55, 0.52):
            an = np.linspace(0, 2 * np.pi, 15)
            for a, b in zip(an[:-1], an[1:]):
                m.buis(
                    (x + 0.33 * math.cos(a), y + o, 0.35 + 0.33 * math.sin(a)),
                    (x + 0.33 * math.cos(b), y + o, 0.35 + 0.33 * math.sin(b)),
                    0.014,
                    0.014,
                    RU,
                    0,
                    4,
                    False,
                )
        for a, b in (
            ((-0.55, 0.35), (-0.08, 0.32)),
            ((-0.08, 0.32), (-0.22, 0.82)),
            ((-0.22, 0.72), (0.34, 0.78)),
            ((-0.08, 0.32), (0.36, 0.72)),
            ((0.52, 0.35), (0.33, 0.95)),
            ((-0.55, 0.35), (-0.21, 0.72)),
        ):
            m.buis((a[0], y + o, a[1]), (b[0], y + o, b[1]), 0.016, 0.016, k, 0, 5, False)
        m.doos((-0.24, y + o, 0.90), (0.24, 0.13, 0.05), ZW)
        m.doos((0.28, y + o, 1.0), (0.05, 0.52, 0.03), ST)
m.klaar("fietsenrek0_0")
m = M()
m.doos((0, 0, 0.45), (0.10, 0.10, 0.9), (0.25, 0.26, 0.27))
m.doos((0, 0, 1.18), (0.36, 0.48, 0.62), (0.72, 0.20, 0.03))
m.doos((0.182, 0, 1.34), (0.01, 0.34, 0.05), ZW)
m.klaar("brievenbus0_0")
# speeltoestellen
m = M()
m.quad((-1.5, -0.3, 1.5), (1.3, -0.3, 0.25), (1.3, 0.3, 0.25), (-1.5, 0.3, 1.5), (0.75, 0.75, 0.78), 3)
m.quad((-1.5, 0.3, 1.47), (1.3, 0.3, 0.22), (1.3, -0.3, 0.22), (-1.5, -0.3, 1.47), (0.5, 0.5, 0.52))
for y in (-0.32, 0.32):
    m.quad((-1.5, y, 1.45), (1.5, y, 0.18), (1.5, y, 0.38), (-1.5, y, 1.72), RD)
    m.quad((-1.5, y, 1.72), (1.5, y, 0.38), (1.5, y, 0.18), (-1.5, y, 1.45), RD)
m.doos((-1.95, 0, 1.46), (0.9, 0.75, 0.06), HT)
for x, y in ((-1.55, -0.36), (-1.55, 0.36), (-2.38, -0.36), (-2.38, 0.36)):
    m.doos((x, y, 1.15), (0.09, 0.09, 2.3), HT)
for z in (0.3, 0.6, 0.9, 1.2):
    m.buis((-2.42, -0.34, z), (-2.42, 0.34, z), 0.02, 0.02, ST, 0, 6)
m.quad((-2.5, -0.5, 2.3), (-1.4, -0.5, 2.3), (-1.4, 0, 2.75), (-2.5, 0, 2.75), BL)
m.quad((-1.4, 0.5, 2.3), (-2.5, 0.5, 2.3), (-2.5, 0, 2.75), (-1.4, 0, 2.75), BL)
m.klaar("speel0_0")
m = M()
m.buis((0, -1.7, 2.2), (0, 1.7, 2.2), 0.05, 0.05, GE, 0, 8)
for y in (-1.7, 1.7):
    for x in (-0.75, 0.75):
        m.buis((x, y, 0), (0, y, 2.2), 0.045, 0.045, GE, 0, 8)
for y in (-0.65, 0.65):
    m.doos((0, y, 0.48), (0.2, 0.46, 0.04), ZW)
    for d in (-0.2, 0.2):
        m.buis((0, y + d, 0.5), (0, y + d, 2.2), 0.008, 0.008, ST, 0, 4, False)
m.klaar("speel1_0")
m = M()
n = 5
for i in range(n + 1):
    a = i * math.pi / n
    for y in (-0.8, 0.8):
        if i < n:
            b = (i + 1) * math.pi / n
            m.buis(
                (1.3 * math.cos(a), y, 1.5 * math.sin(a)),
                (1.3 * math.cos(b), y, 1.5 * math.sin(b)),
                0.03,
                0.03,
                BL,
                0,
                6,
            )
    m.buis(
        (1.3 * math.cos(a), -0.8, 1.5 * math.sin(a)),
        (1.3 * math.cos(a), 0.8, 1.5 * math.sin(a)),
        0.022,
        0.022,
        RD,
        0,
        6,
    )
m.klaar("speel2_0")
m = M()
for i in range(26):
    a, b = i * 0.75, (i + 1) * 0.75
    m.buis(
        (0.09 * math.cos(a), 0.09 * math.sin(a), 0.02 + i * 0.013),
        (0.09 * math.cos(b), 0.09 * math.sin(b), 0.02 + (i + 1) * 0.013),
        0.015,
        0.015,
        ST,
        0,
        5,
        False,
    )
m.doos((0, 0, 0.50), (0.75, 0.05, 0.30), RD)
m.doos((0.30, 0, 0.72), (0.22, 0.05, 0.26), RD)
m.doos((-0.08, 0, 0.68), (0.30, 0.24, 0.04), ZW)
m.buis((0.18, -0.18, 0.80), (0.18, 0.18, 0.80), 0.015, 0.015, GE, 0, 6)
m.klaar("speel3_0")
# naambord
m = M()
m.buis((0, 0, 0), (0, 0, 2.55), 0.03, 0.03, (0.55, 0.56, 0.57), 0, 6)
m.quad((-0.04, 0.47, 2.24), (-0.04, -0.47, 2.24), (-0.04, -0.47, 2.48), (-0.04, 0.47, 2.48), (1, 1, 1), 7)
m.quad((0.04, -0.47, 2.24), (0.04, 0.47, 2.24), (0.04, 0.47, 2.48), (0.04, -0.47, 2.48), (1, 1, 1), 7)
m.doos((0, 0, 2.36), (0.07, 0.95, 0.25), WI)
m.klaar("naambord0_0")
# koeien
sys.path.insert(0, DEEL1_BRON)
src = open(DEEL1_BRON + "/cows.py").read()
g = dict(np=np, nrm=nrm)
exec(src[: src.index("def m_cow")], g)
rg = np.random.default_rng(3)
for k in range(6):
    V, F, U_, Mi = g["cow"](40 + k, k not in (1, 4))
    m = M()
    ph = rg.uniform(0, 6, (4, 3))
    fr = rg.normal(0, 2.6, (4, 3))

    def vl(p):
        return sum(math.sin(fr[i] @ p + ph[i, 0]) for i in range(4)) > 0.25

    dk = (0.12, 0.05, 0.03) if k in (2, 5) else (0.025, 0.022, 0.02)
    for f, mi in zip(F, Mi):
        p = V[list(f)]
        c = p.mean(0)
        kl = [dk if vl(c) else (0.74, 0.71, 0.64), (0.70, 0.67, 0.60), (0.04, 0.035, 0.03), (0.66, 0.42, 0.36)][mi]
        m.tri(*p, kl)
    print("koe", m.klaar(f"koe{k}_0", 70), end=" ")
# bordenatlas
import cairocffi as cairo

P = 256
sf = cairo.ImageSurface(cairo.FORMAT_ARGB32, P * 4, P * 4)
c = cairo.Context(sf)


def vak(k):
    c.identity_matrix()
    c.translate((k % 4) * P, (k // 4) * P)
    c.scale(P / 100, P / 100)


def rond(x, y, r, k):
    c.arc(x, y, r, 0, 6.2832)
    c.set_source_rgb(*k)
    c.fill()


def tekst(t, x, y, s, k=(1, 1, 1), b=True):
    c.select_font_face(
        "DejaVu Sans", cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD if b else cairo.FONT_WEIGHT_NORMAL
    )
    c.set_font_size(s)
    e = c.text_extents(t)
    c.move_to(x - e[2] / 2 - e[0], y - e[3] / 2 - e[1])
    c.set_source_rgb(*k)
    c.show_text(t)


def vlk(p, k):
    c.move_to(*p[0])
    [c.line_to(*q) for q in p[1:]]
    c.close_path()
    c.set_source_rgb(*k)
    c.fill()


w, b_, ro, zw = (0.93, 0.93, 0.92), (0.03, 0.20, 0.55), (0.74, 0.05, 0.06), (0.05, 0.05, 0.05)
vak(0)
vlk([(4, 2), (96, 2), (96, 98), (4, 98)], w)
rond(50, 42, 36, ro)
rond(50, 42, 27, w)
tekst("30", 50, 42, 32, zw)
tekst("ZONE", 50, 88, 16, zw)
vak(1)
vlk([(4, 4), (96, 4), (96, 96), (4, 96)], b_)
tekst("P", 50, 50, 74)
vak(2)
rond(50, 50, 48, w)
rond(50, 50, 46, b_)
c.set_source_rgb(1, 1, 1)
c.set_line_width(4)
for x in (31, 69):
    c.new_sub_path()
    c.arc(x, 60, 13, 0, 6.2832)
    c.stroke()
c.move_to(31, 60)
c.line_to(44, 40)
c.line_to(63, 40)
c.line_to(50, 60)
c.line_to(31, 60)
c.move_to(50, 60)
c.line_to(42, 34)
c.move_to(69, 60)
c.line_to(61, 32)
c.line_to(68, 31)
c.move_to(37, 34)
c.line_to(47, 34)
c.stroke()
vak(3)
rond(50, 50, 48, w)
rond(50, 50, 46, b_)
rond(55, 24, 7, (1, 1, 1))
c.set_source_rgb(1, 1, 1)
c.set_line_width(8)
c.set_line_cap(cairo.LINE_CAP_ROUND)
c.move_to(53, 36)
c.line_to(50, 56)
c.line_to(60, 80)
c.move_to(50, 56)
c.line_to(38, 80)
c.stroke()
c.set_line_width(6)
c.move_to(53, 38)
c.line_to(66, 52)
c.move_to(52, 38)
c.line_to(38, 52)
c.stroke()
vak(4)
vlk([(2, 10), (98, 10), (50, 93)], ro)
vlk([(17, 19), (83, 19), (50, 76)], w)
vak(5)
rond(50, 50, 48, ro)
vlk([(16, 42), (84, 42), (84, 58), (16, 58)], w)
vak(6)
vlk([(4, 4), (96, 4), (96, 96), (4, 96)], b_)
vlk([(44, 36), (56, 36), (56, 88), (44, 88)], w)
vlk([(26, 20), (74, 20), (74, 36), (26, 36)], ro)
vak(7)
rond(50, 50, 48, w)
rond(50, 50, 46, b_)
c.translate(50, 50)
c.rotate(0.785)
vlk([(-6, -30), (6, -30), (6, 8), (16, 8), (0, 32), (-16, 8), (-6, 8)], w)
vak(8)
vlk([(14, 2), (86, 2), (86, 98), (14, 98)], (0.92, 0.78, 0.08))
vlk([(24, 16), (76, 16), (76, 56), (24, 56)], (0.1, 0.12, 0.3))
vlk([(29, 22), (71, 22), (71, 38), (29, 38)], w)
rond(35, 58, 6, (0.1, 0.12, 0.3))
rond(65, 58, 6, (0.1, 0.12, 0.3))
tekst("BUS", 50, 82, 18, (0.1, 0.12, 0.3))
vak(9)
vlk([(4, 2), (96, 2), (96, 98), (4, 98)], w)
rond(50, 42, 36, ro)
rond(50, 42, 27, w)
tekst("60", 50, 42, 32, zw)
tekst("ZONE", 50, 88, 16, zw)
vak(10)
vlk([(50, 1), (99, 50), (50, 99), (1, 50)], zw)
vlk([(50, 3), (97, 50), (50, 97), (3, 50)], w)
vlk([(50, 17), (83, 50), (50, 83), (17, 50)], (0.95, 0.66, 0.02))
sf.write_to_png(WERK + "/bord.png")
# straatnaamborden
D = json.load(open(OUT + "dorp.json"))
nm = D["namen"]
K = 4
RI = math.ceil(len(nm) / K)
W_, H_ = 512, 128
sf = cairo.ImageSurface(cairo.FORMAT_RGB24, W_ * K, H_ * RI)
c = cairo.Context(sf)
c.set_source_rgb(0.02, 0.16, 0.50)
c.paint()
for i, n in enumerate(nm):
    c.identity_matrix()
    c.translate((i % K) * W_, (i // K) * H_)
    c.set_source_rgb(1, 1, 1)
    c.set_line_width(5)
    c.rectangle(8, 8, W_ - 16, H_ - 16)
    c.stroke()
    s = 62
    while True:
        c.select_font_face("DejaVu Sans Condensed", cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD)
        c.set_font_size(s)
        e = c.text_extents(n)
        if e[2] < W_ - 56:
            break
        s -= 2
    c.move_to((W_ - e[2]) / 2 - e[0], H_ / 2 - e[3] / 2 - e[1])
    c.show_text(n)
sf.write_to_png(WERK + "/namen.png")
print("\nnaamborden", len(nm), W_ * K, H_ * RI)


def grof(bron, doel, c):  # lichter model voor veraf: punten samenvoegen per vakje van c meter
    q, I = UIT[bron]
    k = np.c_[np.round(q[:, :3] / (c * 1000)), q[:, 9]].astype(int)
    u, inv = np.unique(k, axis=0, return_inverse=True)
    inv = inv.reshape(-1)
    n = np.bincount(inv).astype(float)
    r = np.zeros((len(u), q.shape[1]))
    for j in range(q.shape[1]):
        r[:, j] = np.bincount(inv, q[:, j].astype(float)) / n
    N = r[:, 3:6]
    l = np.linalg.norm(N, axis=1, keepdims=True)
    r[:, 3:6] = N / np.maximum(l, 1e-6) * 120
    _, f = np.unique(inv, return_index=True)
    r[:, 9] = q[f, 9]
    J = inv[I].reshape(-1, 3)
    J = J[(J[:, 0] != J[:, 1]) & (J[:, 1] != J[:, 2]) & (J[:, 0] != J[:, 2])]
    _, g = np.unique(np.sort(J, 1), axis=0, return_index=True)
    UIT[doel] = (np.round(r).astype(int), J[np.sort(g)].reshape(-1))
    print(doel, len(g), end=" ")


for i in range(6):
    grof(f"koe{i}_0", f"koe{i}_1", 0.10)
    grof(f"koe{i}_0", f"koe{i}_2", 0.22)
grof("fietsenrek0_0", "fietsenrek0_1", 0.12)
buf = b""
meta = {}
for n, (q, I) in UIT.items():
    nv = len(q)
    A = np.zeros(nv, dtype=[("p", "<i2", 3), ("uv", "u1", 2), ("n", "i1", 4), ("k", "u1", 4)])
    A["p"] = np.stack([q[:, 0], q[:, 2], -q[:, 1]], 1)
    A["uv"] = q[:, 10:12]
    A["n"][:, :3] = np.stack([q[:, 3], q[:, 5], -q[:, 4]], 1)
    A["k"] = q[:, 6:10]
    o = len(buf)
    buf += A.tobytes()
    oi = len(buf)
    ib = I.astype(np.uint16).tobytes()
    buf += ib + b"\0" * (-len(ib) % 4)
    meta[n] = [nv, len(I), o, oi]
open(OUT + "model.bin", "wb").write(gzip.compress(buf, 9, mtime=0))
json.dump(dict(mesh=meta, namen=[K, RI]), open(OUT + "model.json", "w"), separators=(",", ":"))
print("modellen", len(meta), len(buf) // 1000, "kB rauw", len(gzip.compress(buf, 9, mtime=0)) // 1000, "kB")
