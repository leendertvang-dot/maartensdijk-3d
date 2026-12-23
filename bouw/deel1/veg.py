"""Kleine begroeiing als meshes (instantiebronnen) en heesters/fruitbomen."""

import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from paden import *
import numpy as np, sys

sys.path.insert(0, DEEL1_BRON)
from trees import *


def simple_leaf():
    v = np.array(
        [(0, 0, 0), (1, 0, -0.05), (0.36, 0.20, 0.07), (0.76, 0.20, 0.05), (0.36, -0.20, 0.07), (0.76, -0.20, 0.05)],
        float,
    )
    return v, np.array([(0, 1, 3), (0, 3, 2), (0, 4, 5), (0, 5, 1)], int)


def blades(rng, n, rad, h0, h1, w, bend, seg=3, upright=1.0, clump=0.6):
    """grassprieten: V,F(tri),UV(u, v=hoogte 0..1)"""
    V = []
    F = []
    U = []
    nv = 0
    for _ in range(n):
        r = rad * rng.random() ** clump
        a = rng.random() * 6.283
        b = np.array([r * np.cos(a), r * np.sin(a), -0.02])
        h = rng.uniform(h0, h1) * (1 - 0.35 * (r / rad))
        d = rng.random() * 6.283
        out = np.array([np.cos(a), np.sin(a), 0]) * 0.5 * (r / rad) + np.array([np.cos(d), np.sin(d), 0]) * 0.8
        side = np.array([-np.sin(d + rng.normal(0, 0.5)), np.cos(d), 0])
        ww = w * rng.uniform(0.7, 1.25)
        bn = bend * rng.uniform(0.35, 1.4)
        for k in range(seg + 1):
            t = k / seg
            c = b + np.array([0, 0, h * t * (1 - 0.28 * bn * t)]) * upright + out * h * bn * t * t
            hw = ww * (1 - t**1.6) * 0.5
            if k < seg:
                V += [c - side * hw, c + side * hw]
                U += [(0, t), (1, t)]
            else:
                V.append(c)
                U.append((0.5, 1))
        for k in range(seg - 1):
            i = nv + 2 * k
            F += [(i, i + 1, i + 3), (i, i + 3, i + 2)]
        i = nv + 2 * (seg - 1)
        F.append((i, i + 1, i + 2))
        nv += 2 * seg + 1
    return np.array(V), np.array(F), np.array(U)


def tube(pts, r0, r1, k=4):
    pts = np.array(pts, float)
    n = len(pts)
    T = nrm(np.gradient(pts, axis=0))
    ref = np.array([1.0, 0, 0]) if abs(T[0][0]) < 0.8 else np.array([0, 1.0, 0])
    V = []
    F = []
    for i in range(n):
        u = nrm(ref - T[i] * (ref @ T[i]))
        w = np.cross(T[i], u)
        r = r0 + (r1 - r0) * i / (n - 1)
        for j in range(k):
            a = 6.2832 * j / k
            V.append(pts[i] + r * (np.cos(a) * u + np.sin(a) * w))
    for i in range(n - 1):
        for j in range(k):
            a = i * k + j
            b = i * k + (j + 1) % k
            F += [(a, b, b + k), (a, b + k, a + k)]
    return np.array(V), np.array(F)


class Acc:
    """meshes stapelen met materiaalindex"""

    def __init__(s):
        s.V = []
        s.F = []
        s.U = []
        s.M = []
        s.n = 0

    def add(s, V, F, m, U=None):
        V = np.asarray(V, float)
        F = np.asarray(F, int)
        s.V.append(V)
        s.F.append(F + s.n)
        s.U.append(U if U is not None else np.zeros((len(V), 2)) + 0.5)
        s.M.append(np.full(len(F), m))
        s.n += len(V)

    def get(s):
        return np.vstack(s.V), np.vstack(s.F), np.vstack(s.U), np.concatenate(s.M)


def petal(c, ax, nn, L, W, m, A, cup=0.25, v=(0.3, 1.0)):
    sd = np.cross(nn, ax)
    V = [
        c,
        c + ax * L * 0.55 + sd * W * 0.5 + nn * cup * L * 0.25,
        c + ax * L * 0.55 - sd * W * 0.5 + nn * cup * L * 0.25,
        c + ax * L + nn * cup * L * 0.1,
    ]
    A.add(V, [(0, 2, 1), (1, 2, 3)], m, np.array([(0.5, v[0]), (0, 0.8), (1, 0.8), (0.5, v[1])]))


def flower(A, c, up, n, L, W, m, rng, cup=0.25, mc=None, rc=0.0):
    up = nrm(np.array(up, float))
    r = np.array([1.0, 0, 0]) if abs(up[0]) < 0.8 else np.array([0, 1.0, 0])
    u = nrm(r - up * (r @ up))
    w = np.cross(up, u)
    a0 = rng.random() * 6
    for k in range(n):
        a = a0 + 6.2832 * k / n
        ax = np.cos(a) * u + np.sin(a) * w
        petal(c, nrm(ax + up * cup), nrm(up - ax * cup), L, W, m, A, cup)
    if mc is not None:
        V = [c + up * rc * 0.7] + [
            c + up * rc * 0.25 + rc * (np.cos(t) * u + np.sin(t) * w) for t in np.linspace(0, 6.2832, 6, endpoint=False)
        ]
        A.add(V, [(0, 1 + k, 1 + (k + 1) % 6) for k in range(6)], mc)


# materiaalindices: 0 blad/gras, 1 stengel, 2 wit, 3 geel, 4 extra
def cowparsley(seed, h=0.95, umb=7):
    rng = np.random.default_rng(seed)
    A = Acc()
    top = np.array([rng.normal(0, 0.06), rng.normal(0, 0.06), h * 0.62])
    V, F = tube([(0, 0, -0.03), top * 0.5 + [0.01, 0.01, 0], top], 0.0055, 0.0035)
    A.add(V, F, 1)
    ends = []
    for k in range(umb):
        a = 6.2832 * k / umb + rng.normal(0, 0.35)
        t = rng.uniform(0.35, 1.0)
        b = top * t
        L = rng.uniform(0.16, 0.34) * h
        e = b + np.array([np.cos(a) * L * 0.55, np.sin(a) * L * 0.55, L * rng.uniform(0.8, 1.25) + (1 - t) * h * 0.25])
        V, F = tube([b, (b + e) / 2 + [np.cos(a) * L * 0.07, np.sin(a) * L * 0.07, -0.01], e], 0.003, 0.0018, 3)
        A.add(V, F, 1)
        ends.append(e)
    ends.append(top + [0, 0, 0.12 * h])
    V, F = tube([top, ends[-1]], 0.0032, 0.002, 3)
    A.add(V, F, 1)
    for e in ends:
        nr = rng.integers(8, 12)
        R = rng.uniform(0.030, 0.045)
        for j in range(nr):
            a = 6.2832 * j / nr + rng.normal(0, 0.1)
            rr = R * (1 if j % 3 else 0.45)
            q = e + np.array([np.cos(a) * rr, np.sin(a) * rr, 0.034 + rng.normal(0, 0.003) - 0.25 * rr])
            V = [e, e + [0.0012, 0, 0], q]
            A.add(V, [(0, 1, 2)], 1)
            for _ in range(5):
                c = q + np.array([rng.normal(0, 0.0062), rng.normal(0, 0.0062), rng.normal(0.003, 0.0016)])
                nn = nrm(np.array([rng.normal(0, 0.35), rng.normal(0, 0.35), 1]))
                u = nrm(np.cross(nn, [np.cos(a), np.sin(a), 0.1]))
                w = np.cross(nn, u)
                s = rng.uniform(0.0038, 0.0062)
                A.add(
                    [
                        c - u * s - w * s * 0.6,
                        c + u * s - w * s * 0.6,
                        c + u * s * 0.6 + w * s,
                        c - u * s * 0.6 + w * s,
                    ],
                    [(0, 1, 2), (0, 2, 3)],
                    2,
                )
    for k in range(6):  # veervormig blad
        a = rng.random() * 6.283
        L = rng.uniform(0.18, 0.34)
        dr = np.array([np.cos(a), np.sin(a), 0])
        sd = np.array([-np.sin(a), np.cos(a), 0])
        z0 = rng.uniform(0.02, 0.32) * h
        mid = lambda t: np.array([0, 0, z0]) + dr * L * t + np.array([0, 0, L * (0.55 * t - 0.75 * t * t)])
        for i in range(2, 9):
            t = i / 9
            w = L * 0.42 * (1 - t) ** 0.7
            c = mid(t)
            for sg in (1, -1):
                e = c + sd * sg * w + dr * w * 0.45 - np.array([0, 0, w * 0.18])
                for q in (0.45, 0.75, 1.0):
                    p = c + (e - c) * q
                    s = w * 0.26 * (1.25 - q * 0.55)
                    A.add(
                        [p - dr * s * 0.5, p + sd * sg * s * 0.9 + dr * s * 0.2, p + dr * s * 0.9],
                        [(0, 1, 2)],
                        0,
                        np.array([(0.3, 0.55), (0.6, 0.7), (0.5, 0.8)]),
                    )
        V, F = tube([mid(0), mid(0.5), mid(0.95)], 0.002, 0.0008, 3)
        A.add(V, F, 1)
    return A.get()


def iris(seed, n=15, h=0.85, nf=3):
    rng = np.random.default_rng(seed)
    A = Acc()
    for _ in range(n):
        a = rng.random() * 6.283
        r = 0.09 * rng.random() ** 0.5
        b = np.array([r * np.cos(a), r * np.sin(a), -0.12])
        d = rng.random() * 6.283
        L = h * rng.uniform(0.62, 1.1)
        ln = np.array([np.cos(a), np.sin(a), 0]) * rng.uniform(0.05, 0.28) + np.array([np.cos(d), np.sin(d), 0]) * 0.06
        sd = np.array([-np.sin(d), np.cos(d), 0])
        w = rng.uniform(0.018, 0.028)
        V = []
        U = []
        for k in range(5):
            t = k / 4
            c = b + np.array([0, 0, L * t * (1 - 0.10 * t)]) + ln * L * t * t
            if k < 4:
                V += [c - sd * w * 0.5 * (1 - t**3), c + sd * w * 0.5 * (1 - t**3)]
                U += [(0, t), (1, t)]
            else:
                V.append(c)
                U.append((0.5, 1))
        F = []
        for k in range(3):
            i = 2 * k
            F += [(i, i + 1, i + 3), (i, i + 3, i + 2)]
        F.append((6, 7, 8))
        A.add(V, F, 0, np.array(U))

    def blad(o, ax, up, path, W, m, cup):
        """bloemblad als rooster: path = [(uit,hoog)], breedteprofiel afgerond"""
        sd = nrm(np.cross(up, ax))
        n = len(path)
        Vv = []
        Ff = []
        for i, (p, q) in enumerate(path):
            t = i / (n - 1)
            w = (
                W
                * (max(0, np.sin(np.pi * min(1, 0.10 + 0.86 * t**0.85)))) ** 0.7
                * (0.45 + 0.75 * t if t < 0.75 else 1.01 - (t - 0.75) * 0.9)
            )
            for j in (-1, -0.5, 0, 0.5, 1):
                Vv.append(o + ax * p + up * (q - cup * abs(j) ** 2 * w) + sd * j * w * 0.5)
        for i in range(n - 1):
            for j in range(4):
                k = i * 5 + j
                Ff += [(k, k + 1, k + 6), (k, k + 6, k + 5)]
        A.add(Vv, Ff, m)

    for _ in range(nf):
        a = rng.random() * 6.283
        t = np.array([0.09 * np.cos(a), 0.09 * np.sin(a), h * rng.uniform(0.80, 1.04)])
        V, F = tube([(0.02 * np.cos(a), 0.02 * np.sin(a), -0.05), t * [0.6, 0.6, 0.5], t], 0.0052, 0.0036, 5)
        A.add(V, F, 1)
        up = np.array([0, 0, 1.0])
        for k in range(3):
            b = a + 2.094 * k + rng.normal(0, 0.12)
            ax = np.array([np.cos(b), np.sin(b), 0])
            s = rng.uniform(0.85, 1.1)
            blad(
                t,
                ax,
                up,
                [
                    (x * s, y * s)
                    for x, y in (
                        (0, 0),
                        (0.013, 0.010),
                        (0.027, 0.014),
                        (0.041, 0.010),
                        (0.052, -0.002),
                        (0.058, -0.018),
                        (0.060, -0.034),
                    )
                ],
                0.040 * s,
                3,
                0.25,
            )
            b += 1.047
            ax = np.array([np.cos(b), np.sin(b), 0])
            blad(
                t,
                ax,
                up,
                [(x * s, y * s) for x, y in ((0, 0), (0.006, 0.010), (0.011, 0.020), (0.013, 0.030), (0.012, 0.038))],
                0.013 * s,
                3,
                0.15,
            )
    return A.get()


def buttercup(seed, n=4, h=0.42):
    rng = np.random.default_rng(seed)
    A = Acc()
    V, F, U = blades(rng, 14, 0.09, 0.08, 0.2, 0.007, 0.7)
    A.add(V, F, 0, U)
    for _ in range(n):
        a = rng.random() * 6.283
        hh = h * rng.uniform(0.7, 1.15)
        t = np.array([np.cos(a) * hh * 0.22, np.sin(a) * hh * 0.22, hh])
        V, F = tube([(0, 0, 0), t * 0.5 + [0, 0, 0.02], t], 0.0016, 0.0011, 3)
        A.add(V, F, 1)
        flower(A, t, (rng.normal(0, 0.3), rng.normal(0, 0.3), 1), 5, 0.0125, 0.0125, 3, rng, 0.55)
    return A.get()


def daisy(seed, n=7):
    rng = np.random.default_rng(seed)
    A = Acc()
    for _ in range(n):
        c = np.array([rng.normal(0, 0.11), rng.normal(0, 0.11), rng.uniform(0.05, 0.085)])
        V, F = tube([c * [1, 1, 0], c], 0.0011, 0.0009, 3)
        A.add(V, F, 1)
        flower(A, c, (rng.normal(0, 0.2), rng.normal(0, 0.2), 1), 11, 0.0105, 0.0042, 2, rng, 0.12, 3, 0.0045)
    return A.get()


def dandelion(seed):
    rng = np.random.default_rng(seed)
    A = Acc()
    for k in range(9):
        a = 6.283 * k / 9 + rng.normal(0, 0.2)
        ax = np.array([np.cos(a), np.sin(a), 0])
        sd = np.array([-np.sin(a), np.cos(a), 0])
        L = rng.uniform(0.12, 0.2)
        V = []
        U = []
        for i in range(6):
            t = i / 5
            w = (0.013 + 0.02 * t * (1.25 - t)) * (1 if i % 2 else 0.55)
            c = ax * L * t + np.array([0, 0, 0.012 + L * (0.5 * t - 0.5 * t * t)])
            V += [c - sd * w, c + sd * w]
            U += [(0, 0.3 + 0.5 * t), (1, 0.3 + 0.5 * t)]
        F = []
        for i in range(5):
            j = 2 * i
            F += [(j, j + 1, j + 3), (j, j + 3, j + 2)]
        A.add(V, F, 0, np.array(U))
    for _ in range(rng.integers(1, 4)):
        t = np.array([rng.normal(0, 0.05), rng.normal(0, 0.05), rng.uniform(0.10, 0.19)])
        V, F = tube([(0, 0, 0), t * 0.5, t], 0.0022, 0.0018, 3)
        A.add(V, F, 1)
        flower(A, t, (rng.normal(0, 0.15), rng.normal(0, 0.15), 1), 14, 0.018, 0.006, 3, rng, 0.35)
        flower(A, t + [0, 0, 0.003], (0, 0, 1), 10, 0.011, 0.005, 3, rng, 0.8)
    return A.get()


def hedge_twig(seed, n=15, L0=0.045, L1=0.078, R=0.095):
    rng = np.random.default_rng(seed)
    A = Acc()
    lv, lf = simple_leaf()
    lv = lv.copy()
    lv[:, 1] *= 1.5
    for _ in range(n):
        c = rng.normal(0, 1, 3) * [R * 0.6, R * 0.6, R * 0.42] + [0, 0, 0.03]
        ax = nrm(c * [1, 1, 0.2] + rng.normal(0, 0.05, 3) + [0, 0, 0.02])
        up = nrm(np.array([0, 0, 1.0]) + rng.normal(0, 0.5, 3))
        nn = nrm(up - ax * (up @ ax))
        sd = np.cross(nn, ax)
        L = rng.uniform(L0, L1)
        A.add(
            c + L * (lv[:, :1] * ax + lv[:, 1:2] * sd + lv[:, 2:] * nn),
            lf,
            0,
            np.c_[lv[:, 0], np.full(len(lv), 0.55 + 0.45 * rng.random())],
        )
    for _ in range(3):
        e = rng.normal(0, 0.05, 3) + [0, 0, 0.05]
        V, F = tube([(0, 0, -0.09), e * 0.5, e], 0.0022, 0.0012, 3)
        A.add(V, F, 1)
    return A.get()


def blossom():
    A = Acc()
    rng = np.random.default_rng(3)
    flower(A, np.zeros(3), (0, 0, 1), 5, 0.5, 0.46, 0, rng, 0.30, 1, 0.10)
    return A.get()


if __name__ == "__main__":
    out = WERK + "/veg" + "/"
    rng = np.random.default_rng(5)
    C = {}

    def put(k, t):
        if len(t) == 3:
            t = (*t, np.zeros(len(t[1]), int))
        C[k] = t

    for i in range(3):
        put(f"gazon{i}", blades(np.random.default_rng(20 + i), 70, 0.17, 0.045, 0.095, 0.0052, 0.75, 2))
    for i in range(3):
        put(f"berm{i}", blades(np.random.default_rng(30 + i), 54, 0.19, 0.14, 0.36, 0.0068, 0.95, 3))
    for i in range(2):
        r = np.random.default_rng(40 + i)
        A = Acc()
        V, F, U = blades(r, 26, 0.15, 0.25, 0.52, 0.0066, 0.9, 4)
        A.add(V, F, 0, U)
        for _ in range(9):
            a = r.random() * 6.283
            h = r.uniform(0.5, 0.82)
            t = np.array([np.cos(a) * h * 0.25, np.sin(a) * h * 0.25, h])
            V, F = tube([(0, 0, 0), t * 0.5 + [0, 0, 0.05], t], 0.0014, 0.0008, 3)
            A.add(V, F, 1)
            for q in range(16):
                p = t * (1 - 0.30 * r.random()) + r.normal(0, 0.010, 3)
                dd = nrm(t + r.normal(0, 0.35, 3))
                s = nrm(np.cross(dd, r.normal(0, 1, 3)))
                A.add(
                    [p, p + dd * 0.011 + s * 0.0026, p + dd * 0.022, p + dd * 0.011 - s * 0.0026],
                    [(0, 1, 2), (0, 2, 3)],
                    4,
                )
        put(f"hoog{i}", A.get())
    for i in range(3):
        put(f"fluitenkruid{i}", cowparsley(50 + i, [0.95, 1.08, 0.8][i], [7, 8, 6][i]))
    for i in range(3):
        put(f"lis{i}", iris(60 + i, [15, 18, 12][i], [0.85, 0.95, 0.75][i], [3, 4, 2][i]))
    for i in range(2):
        put(f"boterbloem{i}", buttercup(70 + i))
    for i in range(2):
        put(f"madelief{i}", daisy(80 + i))
    for i in range(2):
        put(f"paardenbloem{i}", dandelion(90 + i))
    for i in range(4):
        put(f"haag{i}", hedge_twig(100 + i))
    for i in range(2):
        put(f"mgazon{i}", blades(np.random.default_rng(220 + i), 11, 0.24, 0.05, 0.10, 0.020, 0.75, 1))
        put(f"mberm{i}", blades(np.random.default_rng(230 + i), 11, 0.24, 0.16, 0.36, 0.022, 0.95, 2))
    for i in range(2):
        put(f"mhaag{i}", hedge_twig(300 + i, 5, 0.10, 0.15, 0.12))
    put("bloesem", blossom())
    np.savez_compressed(out + "klein.npz", **{k + "|" + n: a for k, t in C.items() for n, a in zip("VFUM", t)})
    print({k: len(t[1]) for k, t in C.items()})

    # fruitbomen en heesters
    def small(
        name, seed, H, z0, R, ztr, rb, ncl, step, dk, di, sig, L, sl, n_per, fl=0, Lf=(0.05, 0.08), fr=1.0, per=20
    ):
        P, par, ntr, rng = grow(
            seed,
            H,
            z0,
            R,
            ztr,
            ncl=ncl,
            per=per,
            step=step,
            di=di,
            dk=dk,
            sig=sig,
            wob=0.12,
            trop=0.05,
            cmin=0.16 * R / 2.5,
        )
        P, ch = smooth(P, par, ntr)
        N = len(P)
        r, nch = (
            radii(P, par, ntr, rtip=0.0032, rbase=rb, z0=z0) if ntr > 6 else radii(P, par, ntr, rtip=0.003, rbase=rb)
        )
        V, F, UV, RAD = tubes(P, par, ch, r, rng, detail=0.8)
        c = np.array([0, 0, z0 + (H - z0) * 0.4])
        lp = leafpoints(P, par, r, nch, rng, n_per, L[0], L[1], sl, c, rthin=0.009, tip=1.6)
        D = {"V": V, "F": F, "UV": UV, "RAD": RAD, **{"hi_" + k: v for k, v in lp.items()}}
        if fl:
            q = leafpoints(P, par, r, nch, rng, fl, Lf[0], Lf[1], sl * 0.75, c, rthin=0.009, tip=1.8)
            n = len(q["p"])
            o = nrm(q["p"] - c) * 0.7 + rng.normal(0, 0.5, (n, 3)) + [0, 0, 0.55]
            o = nrm(o)
            a = nrm(np.cross(o, rng.normal(0, 1, (n, 3))))
            q["e"] = euler_from_axes(a, np.cross(o, a), o)
            D.update({"fl_" + k: v for k, v in q.items()})
        np.savez_compressed(out + name + ".npz", **D)
        print(name, N, len(F), len(lp["p"]), len(D.get("fl_p", [])), flush=True)

    for i, (s, H, R) in enumerate(((7, 5.0, 2.7), (19, 4.5, 2.5), (33, 5.4, 3.0))):
        small(
            f"fruit{i}",
            s,
            H,
            1.6,
            R,
            2.1,
            0.135,
            120,
            0.13,
            0.24,
            2.2,
            0.26,
            (0.045, 0.075),
            0.09,
            2.6,
            13.0,
            (0.046, 0.066),
        )
    small("struik0", 5, 2.3, 0.35, 1.35, 0.55, 0.045, 95, 0.09, 0.17, 1.6, 0.20, (0.055, 0.09), 0.08, 8.5)
    small("struik1", 9, 2.9, 0.45, 1.5, 0.7, 0.05, 105, 0.10, 0.19, 1.7, 0.22, (0.07, 0.11), 0.09, 7.5)
    small("rodo", 15, 2.0, 0.30, 1.45, 0.5, 0.05, 95, 0.09, 0.17, 1.6, 0.20, (0.09, 0.14), 0.07, 5.5, 0.9, (0.10, 0.15))
    small(
        "sering", 21, 3.3, 0.55, 1.4, 0.9, 0.055, 100, 0.11, 0.2, 1.8, 0.2, (0.07, 0.105), 0.09, 6.2, 0.8, (0.13, 0.20)
    )
