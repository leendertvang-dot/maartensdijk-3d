"""Lichte boom- en struikmodellen: takken als buizen, blad als kaartjes. Schrijft planten.bin/json."""

import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from paden import *
import sys

sys.path.insert(0, DEEL1_BRON)
import numpy as np, json, gzip, struct, cv2
from trees import grow, smooth, radii, tubes, nrm
from scipy.spatial import cKDTree

OUT = SITE + "/"
MESH = {}
INFO = {}


def cel(c, fl=False, m=0.004):
    x, y = c % 4, c // 4
    u0, u1 = x / 4 + m, (x + 1) / 4 - m
    v0, v1 = (y + 1) / 6 - m * 0.67, y / 6 + m * 0.67
    return (u1, u0, v0, v1) if fl else (u0, u1, v0, v1)


def poisson(P, d_, r, n):
    i = r.permutation(len(P))
    keep = []
    T = []
    for k in i:
        p = P[k]
        if all((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2 > d_ * d_ for q in T):
            T.append(p)
            keep.append(k)
        if len(keep) >= n:
            break
    return np.array(keep)


def kaarten(C, A, B_, cells, r, dep, NS):
    """C middelpunten, A halve breedte-as, B_ halve hoogte-as"""
    V = []
    U = []
    N = []
    AO = []
    I = []
    for k in range(len(C)):
        u0, u1, v0, v1 = cel(int(cells[k]), r.random() < 0.5)
        o = len(V)
        for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            V.append(C[k] + A[k] * s + B_[k] * t)
            U.append((u0 if s < 0 else u1, v0 if t < 0 else v1))
            N.append(NS[k])
            AO.append(dep[k])
        I += [o, o + 1, o + 2, o, o + 2, o + 3]
    return np.array(V), np.array(N), np.array(U), np.array(AO), np.array(I)


def houtje(P, par, ch, r, rng, det, rcut):
    V, F, UV, RAD = tubes(P, par, ch, r, rng, detail=det, rcut=rcut)
    v = V[F].reshape(-1, 4, 3)
    n = np.cross(v[:, 2] - v[:, 0], v[:, 3] - v[:, 1])
    N = np.zeros_like(V)
    [np.add.at(N, F[:, j], n) for j in range(4)]
    N = nrm(N)
    # hoekpunten met eigen uv
    q = F.reshape(-1)
    I = (np.arange(len(F))[:, None] * 4 + np.array([0, 1, 2, 0, 2, 3])).reshape(-1)
    key = np.round(np.c_[q, UV * 200]).astype(np.int64)
    _, f, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    inv = inv.reshape(-1)
    return V[q][f], N[q][f], UV[f], np.full(len(f), 1.0), inv[I]


def boom(
    i,
    naam,
    seed,
    H,
    z0,
    R,
    ztr,
    rb,
    ncl,
    cells,
    n0,
    s0,
    n1,
    s1,
    step=0.4,
    hang=0.0,
    rc0=0.022,
    rc1=0.075,
    sph=0.75,
    kleurao=0.30,
    c1=None,
    **kw,
):
    K = dict(per=20, step=step, dk=step * 1.7, di=4.2, sig=0.55 * min(1, R / 4 + 0.35), wob=0.05)
    K.update(kw)
    P, par, ntr, rng = grow(seed, H - s0 * 0.45, z0 + s0 * 0.3, R - s0 * 0.35, ztr, ncl=ncl, **K)
    P, ch = smooth(P, par, ntr)
    r, nch = radii(P, par, ntr, rbase=rb, z0=z0)
    zc = (H + z0) / 2
    c = np.array([P[ntr - 1][0] * 0.6, P[ntr - 1][1] * 0.6, zc])
    thin = np.where((r < 0.0135) & (P[:, 2] > z0 - 0.4))[0]
    ti = thin[nch[thin] == 0] if (nch[thin] == 0).sum() > n0 else thin
    for lod, (n, s, rc, dt) in enumerate(((n0, s0, rc0, 0.5), (n1, s1, rc1, 0.36))):
        d_ = (4 * 3.14 * R * R * (H - z0) / 2 / 3 / n) ** (1 / 3) * 0.78 if n else 1
        k = ti[poisson(P[ti], d_, rng, n)]
        while len(k) < n * 0.92 and d_ > 0.05:
            d_ *= 0.88
            k = ti[poisson(P[ti], d_, rng, n)]
        q = P[k]
        out = nrm((q - c) / np.array([R, R, (H - z0) / 2]))
        e = np.linalg.norm((q - c) / np.array([R, R, (H - z0) / 2]), axis=1)
        C = q + out * s * 0.12
        ra = nrm(rng.normal(0, 1, (len(k), 3)))
        nn = nrm(out * 0.55 + ra * 0.75 + np.array([0, 0, 0.25]))
        up = nrm(out * 0.8 + np.array([0, 0, 0.5]) + nrm(rng.normal(0, 1, (len(k), 3))) * 0.7)
        up = nrm(up - nn * (up * nn).sum(1, keepdims=True))
        treur = (rng.random(len(k)) < hang) & (e > 0.45)  # hangende takjes aan de buitenkant van een berk
        if treur.any():
            nn[treur] = nrm(np.c_[ra[treur, :2], np.zeros(treur.sum())])
            up[treur] = [0, 0, 1.0]
            C[treur] -= [0, 0, s * 0.22]
        rt = np.cross(up, nn)
        sz = s * rng.uniform(0.82, 1.18, len(k)) / 2
        NS = nrm(out * sph + ra * (1 - sph))
        dep = np.clip(kleurao + (1 - kleurao) * np.clip(e, 0, 1) ** 1.6, 0, 1) * (
            0.78 + 0.22 * np.clip((q[:, 2] - z0) / (H - z0), 0, 1)
        )
        ce = rng.choice(cells if lod == 0 or c1 is None else c1, len(k))
        if hang:
            ce = np.where(treur, 3, ce)
        MESH[f"b{i}_{lod}_blad"] = kaarten(C, rt * sz[:, None], up * sz[:, None], ce, rng, dep, NS)
        MESH[f"b{i}_{lod}_hout"] = houtje(P, par, ch, r, rng, dt, rc)
    INFO[i] = dict(naam=naam, H=H, z0=z0, R=R, cz=zc, rz=(H - z0) / 2)
    print(
        naam,
        "blad",
        len(MESH[f"b{i}_0_blad"][4]) // 3,
        len(MESH[f"b{i}_1_blad"][4]) // 3,
        "hout",
        len(MESH[f"b{i}_0_hout"][4]) // 3,
        len(MESH[f"b{i}_1_hout"][4]) // 3,
    )


from scipy.cluster.vq import kmeans2


def echt(
    i, naam, npz, cn, cf, n0=720, s0=1.55, n1=200, s1=3.30, rc0=0.024, rc1=0.062, blad="hi", dicht=1.0, H=None, ao0=0.30
):
    """model uit deel 1: eigen takken, kaartjes op de zwaartepunten van de echte bladeren"""
    d = np.load(WERK + "/veg" + "/" + npz + ".npz")
    r = np.random.default_rng(i + 40)
    P = d[blad + "_p"].astype(float)
    dep = d[blad + "_dep"].astype(float)
    V = d["v2" if "v2" in d.files else "V"].astype(float)
    F = d["f2" if "v2" in d.files else "F"]
    U = d["u2" if "v2" in d.files else "UV"].astype(float).reshape(-1, 4, 2)
    Rr = d["r2" if "v2" in d.files else "RAD"].astype(float)
    z0, z1 = np.percentile(P[:, 2], [0.6, 99.7])
    c = np.array([*np.median(P[:, :2], 0), (z0 + z1) / 2])
    Rk = np.percentile(np.linalg.norm(P[:, :2] - c[:2], axis=1), 97)
    ra = np.array([Rk, Rk, (z1 - z0) / 2])
    tel = []
    for lod, (n, s, rc, cel_) in enumerate(((n0, s0, rc0, cn), (n1, s1, rc1, cf))):
        q = P[r.permutation(len(P))[: min(len(P), 24000)]]
        C, lab = kmeans2(q, q[r.choice(len(q), n, replace=False)], iter=6, minit="matrix")
        ok = np.bincount(lab, minlength=n) > 0
        C = C[ok]
        m = len(C)
        dd = np.array([dep[cKDTree(P).query(C, k=6)[1]].mean(1)]).reshape(-1)
        out = nrm((C - c) / ra)
        e = np.linalg.norm((C - c) / ra, axis=1)
        rn = nrm(r.normal(0, 1, (m, 3)))
        nn = nrm(out * 0.40 + rn * 0.85 + np.array([0, 0, 0.18]))
        up = nrm(out * 0.7 + np.array([0, 0, 0.55]) + nrm(r.normal(0, 1, (m, 3))) * 0.6)
        up = nrm(up - nn * (up * nn).sum(1, keepdims=True))
        rt = np.cross(up, nn)
        sz = s * r.uniform(0.86, 1.14, m) / 2
        NS = nrm(out * 0.8 + rn * 0.2)
        a = np.clip(ao0 + (1 - ao0) * np.clip(e, 0, 1) ** 1.7, 0, 1) * (
            0.80 + 0.20 * np.clip((C[:, 2] - z0) / (z1 - z0), 0, 1)
        )
        MESH[f"b{i}_{lod}_blad"] = kaarten(C, rt * sz[:, None], up * sz[:, None], r.choice(cel_, m), r, a, NS)
        rm = Rr[F].mean(1)
        k = rm > rc
        f = F[k]
        u = U[k]
        v = V[f]
        fn = np.cross(v[:, 2] - v[:, 0], v[:, 3] - v[:, 1])
        N = np.zeros_like(V)
        [np.add.at(N, f[:, j], fn) for j in range(4)]
        N = nrm(N)
        qq = f.reshape(-1)
        I = (np.arange(len(f))[:, None] * 4 + np.array([0, 1, 2, 0, 2, 3])).reshape(-1)
        key = np.round(np.c_[qq, u.reshape(-1, 2) * 200]).astype(np.int64)
        _, g, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
        inv = inv.reshape(-1)
        uu = u.reshape(-1, 2)[g]
        uu = uu - np.floor(uu.min(0))
        MESH[f"b{i}_{lod}_hout"] = (V[qq][g], N[qq][g], np.clip(uu, -32, 32), np.full(len(g), 1.0), inv[I])
        tel += [m * 2, len(I) // 3]
    INFO[i] = dict(
        naam=naam, H=float(H or z1), z0=float(z0), R=float(Rk), cz=float((z0 + z1) / 2), rz=float((z1 - z0) / 2)
    )
    print(naam, "blad/hout", tel, "H", round(z1, 1), "R", round(Rk, 1))


for i_, (k_, n_, m_) in {
    0: ("eik1", 720, 205),
    1: ("eik3", 720, 205),
    11: ("eik5", 720, 205),
    12: ("eik6", 440, 125),
    13: ("eik7", 440, 125),
    14: ("eik8", 440, 125),
}.items():
    echt(i_, "laaneik " + k_, k_, [0, 1, 14], [16, 17], n_, 1.55, m_, 3.30)
echt(6, "fruitboom", "fruit1", [12], [19], 78, 1.16, 30, 1.70, 0.0050, 0.012, "fl", ao0=0.62)
boom(2, "linde", 58, 13.0, 3.1, 4.6, 8.5, 0.21, 120, [2], 470, 1.65, 130, 3.2, step=0.34, c1=[18])
boom(3, "esdoorn", 97, 9.0, 2.5, 2.8, 6.0, 0.12, 70, [2, 1], 330, 1.15, 80, 2.1, step=0.28)
boom(4, "berk", 21, 11.5, 2.9, 2.35, 9.4, 0.10, 84, [15, 2], 400, 1.05, 100, 1.95, step=0.28, hang=0.34)
boom(5, "bolboom", 33, 5.6, 2.2, 1.9, 3.6, 0.075, 46, [15, 4], 240, 0.82, 60, 1.45, step=0.2, cmin=0.4)
boom(9, "tuinboom", 71, 4.8, 1.3, 2.0, 3.0, 0.075, 48, [2, 15], 260, 0.9, 64, 1.55, step=0.2, cmin=0.4)
boom(10, "eik vrijstaand", 37, 14.0, 3.0, 6.0, 8.0, 0.30, 170, [0, 1, 14], 560, 1.85, 150, 3.7, step=0.38, c1=[16, 17])
r = np.random.default_rng(5)


def handwerk(i, naam, H, z0, R, stam, C, A, B_, cells, dep, NS, n1, groei):
    for lod in (0, 1):
        k = np.arange(len(C)) if lod == 0 else r.permutation(len(C))[:n1]
        g = 1.0 if lod == 0 else groei
        MESH[f"b{i}_{lod}_blad"] = kaarten(C[k], A[k] * g, B_[k] * g, cells[k], r, dep[k], NS[k])
        a = np.arange(7) / 6 * 2 * np.pi
        V = []
        N = []
        U = []
        I = []
        for z, rr in stam:
            for j in range(7):
                V.append((rr * np.cos(a[j]), rr * np.sin(a[j]), z))
                N.append((np.cos(a[j]), np.sin(a[j]), 0))
                U.append((a[j] * rr, z))
        for q in range(len(stam) - 1):
            for j in range(6):
                b = q * 7 + j
                I += [b, b + 1, b + 8, b, b + 8, b + 7]
        MESH[f"b{i}_{lod}_hout"] = (np.array(V), np.array(N), np.array(U), np.ones(len(V)), np.array(I))
    INFO[i] = dict(naam=naam, H=H, z0=z0, R=R, cz=(H + z0) / 2, rz=(H - z0) / 2)
    print(naam, len(C))


# conifeer: dichte kegel van takken die iets naar buiten en naar beneden hangen
C, A, B_, D_, N_ = [], [], [], [], []
for z in np.arange(0.30, 7.75, 0.31):
    R_ = 1.80 * (1 - z / 8.0) ** 0.80 + 0.05
    n = max(4, int(R_ * 11))
    draai = r.uniform(0, 6.28)
    for j in range(n):
        a = draai + (j + r.uniform(-0.3, 0.3)) / n * 6.28318
        d = np.array([np.cos(a), np.sin(a), 0])
        rr = R_ * r.uniform(0.42, 0.74)
        s = 0.26 + 0.34 * R_ / 1.8
        c = d * rr + np.array([0, 0, z + r.uniform(-0.12, 0.12)])
        up = nrm(d + np.array([0, 0, r.uniform(-0.05, 0.45) + 0.9 * (z / 8.0) ** 3]))
        rt = nrm(np.cross(d, [0, 0, 1.0]) + np.array([0, 0, r.uniform(-0.55, 0.55)]))
        C.append(c)
        A.append(rt * s)
        B_.append(up * s)
        D_.append(0.40 + 0.60 * rr / (0.74 * R_))
        N_.append(nrm(d + np.array([0, 0, 0.40])))
for a in (0.0, 1.05, 2.1):  # top
    C.append(np.array([0, 0, 7.72]))
    A.append(np.array([np.cos(a), np.sin(a), 0]) * 0.13)
    B_.append(np.array([0, 0, 0.30]))
    D_.append(1.0)
    N_.append(np.array([0, 0, 1.0]))
handwerk(
    7,
    "conifeer",
    8.0,
    0.2,
    1.9,
    [(-0.1, 0.12), (3, 0.08), (7.4, 0.015)],
    np.array(C),
    np.array(A),
    np.array(B_),
    np.full(len(C), 7),
    np.array(D_),
    np.array(N_),
    84,
    1.75,
)
# knotwilg: dikke stam, knot en omhoog schietende takken
C = []
A = []
B_ = []
D_ = []
N_ = []
for j in range(120):
    a = r.uniform(0, 6.28)
    e = r.uniform(0.15, 1.35)
    d = np.array([np.cos(a) * np.cos(e), np.sin(a) * np.cos(e), np.sin(e)])
    t = r.uniform(0.5, 1.75)
    c = np.array([0, 0, 2.15]) + d * t
    up = nrm(d + r.normal(0, 0.2, 3))
    rt = nrm(np.cross(up, r.normal(0, 1, 3)))
    s = 0.46
    C.append(c)
    A.append(rt * s * 0.8)
    B_.append(up * s)
    D_.append(0.45 + 0.55 * t / 1.75)
    N_.append(nrm(d + np.array([0, 0, 0.2])))
handwerk(
    8,
    "knotwilg",
    4.3,
    1.9,
    1.75,
    [(-0.1, 0.34), (0.4, 0.27), (1.6, 0.25), (2.0, 0.36), (2.25, 0.33), (2.4, 0.12)],
    np.array(C),
    np.array(A),
    np.array(B_),
    np.where(r.random(len(C)) < 0.6, 3, 4),
    np.array(D_),
    np.array(N_),
    36,
    1.8,
)


# struiken: genormaliseerd op hoogte 1
def struik(i, cell, n, s, plat, n1, g):
    C = []
    A = []
    B_ = []
    D_ = []
    N_ = []
    for j in range(n):
        u = (j + 0.5) / n
        e = np.arcsin(u**0.8)
        a = j * 2.39996
        d = np.array([np.cos(a) * np.cos(e), np.sin(a) * np.cos(e), np.sin(e)])
        t = r.uniform(0.55, 0.85)
        c = np.array([d[0] * 0.55 * plat, d[1] * 0.55 * plat, 0.12 + d[2] * 0.62]) * np.array([t / 0.75, t / 0.75, 1])
        nn = nrm(d + r.normal(0, 0.35, 3))
        up = nrm(np.array([0, 0, 1.0]) + d * 0.3 + r.normal(0, 0.25, 3))
        up = nrm(up - nn * (up @ nn))
        C.append(c)
        A.append(np.cross(up, nn) * s)
        B_.append(up * s)
        D_.append(0.4 + 0.6 * (c[2]))
        N_.append(nrm(d + np.array([0, 0, 0.35])))
    C, A, B_, D_, N_ = map(np.array, (C, A, B_, D_, N_))
    MESH[f"s{i}_0"] = kaarten(C, A, B_, np.full(n, cell), r, D_, N_)
    k = np.linspace(0, n - 1, n1).astype(int)
    MESH[f"s{i}_1"] = kaarten(C[k] * [0.85, 0.85, 1], A[k] * g, B_[k] * g, np.full(n1, cell), r, D_[k], N_[k])


def pol(i, cell, n, br, ho):
    V = []
    for lod, m in ((0, n), (1, 2)):
        C = []
        A = []
        B_ = []
        for j in range(m):
            a = np.pi * j / m + 0.3
            C.append(np.array([r.normal(0, 0.06) * (j > 0), r.normal(0, 0.06) * (j > 0), ho / 2]))
            A.append(np.array([np.cos(a), np.sin(a), 0]) * br / 2)
            B_.append(np.array([0, 0, ho / 2]))
        MESH[f"s{i}_{lod}"] = kaarten(
            np.array(C), np.array(A), np.array(B_), np.full(m, cell), r, np.full(m, 0.9), np.tile([0, 0, 1.0], (m, 1))
        )


struik(0, 4, 20, 0.40, 1.05, 6, 1.6)
struik(1, 15, 20, 0.38, 1.0, 6, 1.6)
struik(2, 4, 20, 0.38, 1.1, 6, 1.6)
struik(3, 5, 22, 0.40, 1.1, 6, 1.6)
struik(4, 6, 22, 0.40, 1.05, 6, 1.6)
pol(5, 13, 3, 1.2, 1.05)
struik(6, 7, 20, 0.42, 0.8, 6, 1.6)
struik(7, 4, 84, 0.205, 1.0, 14, 1.9)
struik(8, 15, 84, 0.20, 0.9, 14, 1.9)
struik(9, 5, 60, 0.27, 1.05, 12, 1.9)
struik(10, 6, 60, 0.27, 0.95, 12, 1.9)


def klimop():  # begroeide stam, hoogte 1 = de hele klimop
    for lod, n in ((0, 46), (1, 14)):
        C = []
        A = []
        B_ = []
        N_ = []
        g = 1.0 if lod == 0 else 1.7
        for j in range(n):
            z = r.random() ** 1.35 * 0.93
            a = j * 2.39996 + r.normal(0, 0.3)
            d = np.array([np.cos(a), np.sin(a), 0])
            C.append(d * (0.082 - 0.018 * z) + [0, 0, z])
            A.append(np.array([-d[1], d[0], 0]) * 0.085 * g)
            B_.append((np.array([0, 0, 1.0]) + d * r.uniform(-0.05, 0.12)) * 0.085 * g)
            N_.append(nrm(d + [0, 0, 0.2]))
        MESH[f"s11_{lod}"] = kaarten(
            np.array(C), np.array(A), np.array(B_), np.full(n, 20), r, np.full(n, 0.85), np.array(N_)
        )


klimop()
buf = b""
meta = {}
for n, (V, N, U, A, I) in MESH.items():
    nv = len(V)
    sc = 1000.0
    P = np.round(np.asarray(V) * sc)
    hout = n.endswith("hout")
    u = np.asarray(U, float)
    UU = np.clip(
        np.round(u * (1000 if hout else 65535)), 0 if not hout else -32768, 65535 if not hout else 32767
    ).astype(np.uint16 if not hout else np.int16)
    # y-omhoog: (x,z,-y)
    Q = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1).astype(np.int16)
    NN = np.clip(np.round(np.asarray(N) * 127), -127, 127)
    M = np.stack([NN[:, 0], NN[:, 2], -NN[:, 1], np.clip(np.asarray(A) * 127, 0, 127)], 1).astype(np.int8)
    b = Q.tobytes()
    b += b"\0" * (-len(b) % 4)
    o = len(buf)
    buf += b
    on = len(buf)
    buf += M.tobytes()
    ou = len(buf)
    buf += UU.tobytes()
    oi = len(buf)
    ib = np.asarray(I).astype(np.uint16).tobytes()
    buf += ib + b"\0" * (-len(ib) % 4)
    meta[n] = [nv, len(I), o, on, ou, oi]
open(OUT + "planten.bin", "wb").write(gzip.compress(buf, 9, mtime=0))
json.dump(dict(mesh=meta, boom=INFO), open(OUT + "planten.json", "w"), separators=(",", ":"))
print("planten", len(buf) // 1000, "kB rauw", len(gzip.compress(buf, 9, mtime=0)) // 1000, "kB")
