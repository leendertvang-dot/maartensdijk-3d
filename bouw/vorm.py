"""Vormen maken uit afstandsvelden: doorsneden aaneenrijgen, afronden, uitsparen en omzetten in driehoeken.

Alles is links en rechts gelijk, dus er wordt met een helft gerekend (y >= 0). x = vooruit, y = links, z = omhoog, meters.
"""

import ctypes
import os
import subprocess

import fast_simplification
import numpy as np
from paden import *
from scipy.interpolate import CubicSpline, PchipInterpolator
from scipy.ndimage import gaussian_filter, map_coordinates
from skimage.measure import marching_cubes

_so = os.path.join(WERK, "vorm.so")
_c = os.path.join(BOUW, "vorm.c")
if not os.path.exists(_so) or os.path.getmtime(_so) < os.path.getmtime(_c):
    subprocess.run(
        ["gcc", "-O3", "-march=native", "-ffast-math", "-fopenmp", "-shared", "-fPIC", "-o", _so, _c, "-lm"], check=True
    )
C = ctypes.CDLL(_so)
_f = lambda a: a.ctypes.data_as(ctypes.POINTER(ctypes.c_float))
F = ctypes.c_float


class Rooster:
    def __init__(s, lo, hi, h):
        s.lo, s.h = np.array(lo, np.float32), h
        s.half = lo[1] >= 0  # alleen y >= 0, de andere kant is het spiegelbeeld
        s.n = tuple(int(np.ceil((b - a) / h)) + 1 for a, b in zip(lo, hi))
        s.x, s.y, s.z = [
            (lo[i] + np.arange(s.n[i]) * h).astype(np.float32).reshape([-1 if k == i else 1 for k in range(3)])
            for i in range(3)
        ]

    def loft(s, doorsnede, stap=1):
        """doorsnede(x) geeft een gesloten veelhoek [(y, z)] met steeds evenveel punten"""
        X = s.x.ravel()
        P = np.stack([doorsnede(float(x)) for x in X]).astype(np.float32)
        uit = np.empty(s.n, np.float32)
        C.plakken(_f(uit), *s.n, F(s.lo[1]), F(s.lo[2]), F(s.h), _f(np.ascontiguousarray(P)), P.shape[1])
        return uit

    def vlak(s, P, assen="xz"):
        """uitgerekte veelhoek: assen xz = zijaanzicht, xy = bovenaanzicht, yz = vooraanzicht"""
        i, j = ["xyz".index(a) for a in assen]
        P = np.array(P, np.float32)
        u = np.empty((1, s.n[i], s.n[j]), np.float32)
        C.plakken(_f(u), 1, s.n[i], s.n[j], F(s.lo[i]), F(s.lo[j]), F(s.h), _f(np.ascontiguousarray(P)), len(P))
        v = [1, 1, 1]
        v[i], v[j] = s.n[i], s.n[j]
        return u.reshape(v)

    def lees(s, G, p, orde=1):
        q = np.stack([p[:, 0], np.abs(p[:, 1]) if s.half else p[:, 1], p[:, 2]], 1) - s.lo
        return map_coordinates(G, (q / s.h).T, order=orde, mode="nearest")

    def normaal(s, G, p, e=None):
        e = e or s.h * 1.2
        n = np.stack([s.lees(G, p + d) - s.lees(G, p - d) for d in np.eye(3) * e], 1)
        return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9)


def recht(G, h):
    """afstandsveld bijstellen zodat het overal ongeveer met een meter per meter oploopt"""
    g = np.gradient(G, h)
    return G / np.clip(np.sqrt(g[0] ** 2 + g[1] ** 2 + g[2] ** 2), 0.5, 4).astype(np.float32)


def smax(a, b, k):
    h = np.clip(0.5 + 0.5 * (a - b) / k, 0, 1)
    return b + (a - b) * h + k * h * (1 - h)


def smin(a, b, k):
    return -smax(-a, -b, k)


def kromme(P, n=12, dicht=False):
    """vloeiende lijn door punten (Catmull-Rom)"""
    P = np.array(P, float)
    Q = np.vstack([P[-1], P, P[:2]]) if dicht else np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    o = []
    t = np.linspace(0, 1, n, endpoint=False)[:, None]
    for i in range(len(Q) - 3):
        a, b, c, d = Q[i : i + 4]
        o.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3))
    return np.vstack(o + ([] if dicht else [P[-1:]]))


def bspline(P, n=8, dicht=True):
    """vloeiende lijn langs punten (kubische B-spline): rustiger dan kromme, raakt de punten niet"""
    P = np.array(P, float)
    m = len(P)
    t = np.linspace(0, 1, n, endpoint=False)[:, None]
    b = [(1 - t) ** 3 / 6, (3 * t**3 - 6 * t**2 + 4) / 6, (-3 * t**3 + 3 * t**2 + 3 * t + 1) / 6, t**3 / 6]
    r = range(m) if dicht else range(1, m - 2)
    return np.vstack([sum(b[k] * P[(i + k - 1) % m] for k in range(4)) for i in r])


def lijn(*P):
    """waarde langs x: lijn((x, v), ...) geeft een vloeiende functie, constant buiten de punten"""
    P = sorted(P)
    x, v = [np.array(q, float) for q in zip(*P)]
    f = CubicSpline(x, v, bc_type="natural")
    return lambda t: f(np.clip(t, x[0], x[-1]))


def trap(*P):
    P = sorted(P)
    x, v = [np.array(q, float) for q in zip(*P)]
    f = PchipInterpolator(x, v)
    return lambda t: f(np.clip(t, x[0], x[-1]))


def spiegel(P):
    """halve doorsnede (y >= 0, van boven naar onder) tot gesloten omtrek"""
    P = [tuple(p) for p in P]
    return P + [(-y, z) for y, z in P[::-1] if abs(y) > 1e-6]


# ---- losse vormen, als functie van R.x, R.y, R.z ----
def doos(R, c, a, r=0.0, y=None):
    Y = R.y if y is None else y
    q = [np.abs(R.x - c[0]) - (a[0] - r), np.abs(Y - c[1]) - (a[1] - r), np.abs(R.z - c[2]) - (a[2] - r)]
    m = np.maximum
    return (
        np.sqrt(m(q[0], 0) ** 2 + m(q[1], 0) ** 2 + m(q[2], 0) ** 2) + np.minimum(m(m(q[0], q[1]), q[2]), 0) - r
    ).astype(np.float32)


def bol(R, c, a):
    q = np.sqrt(((R.x - c[0]) / a[0]) ** 2 + ((R.y - c[1]) / a[1]) ** 2 + ((R.z - c[2]) / a[2]) ** 2)
    g = np.sqrt(((R.x - c[0]) / a[0] ** 2) ** 2 + ((R.y - c[1]) / a[1] ** 2) ** 2 + ((R.z - c[2]) / a[2] ** 2) ** 2)
    return (q * (q - 1) / (g + 1e-6)).astype(np.float32)


def staaf(R, a, b, r, r2=None):
    """capsule van a naar b, straal r (en r2 aan het andere eind)"""
    a, b = np.array(a, np.float32), np.array(b, np.float32)
    d = b - a
    t = np.clip(((R.x - a[0]) * d[0] + (R.y - a[1]) * d[1] + (R.z - a[2]) * d[2]) / (d @ d), 0, 1)
    q = np.sqrt((R.x - a[0] - d[0] * t) ** 2 + (R.y - a[1] - d[1] * t) ** 2 + (R.z - a[2] - d[2] * t) ** 2)
    return (q - (r if r2 is None else r + (r2 - r) * t)).astype(np.float32)


def cilinder(R, as_, c, r, a, rond=0.0):
    """as_ = 'x', 'y' of 'z'; halve lengte a"""
    q = [R.x - c[0], R.y - c[1], R.z - c[2]]
    l = q.pop("xyz".index(as_))
    d = np.sqrt(q[0] ** 2 + q[1] ** 2) - r + rond
    e = np.abs(l) - a + rond
    m = np.maximum
    return (np.sqrt(m(d, 0) ** 2 + m(e, 0) ** 2) + np.minimum(m(d, e), 0) - rond).astype(np.float32)


def norm(R, G, V):
    """richting van het oppervlak op beide helften"""
    if not R.half:
        return R.normaal(np.ascontiguousarray(G, np.float32), V)
    s = np.where(V[:, 1:2] < 0, -1.0, 1.0)
    return R.normaal(np.ascontiguousarray(G, np.float32), V * np.hstack([s * 0 + 1, s, s * 0 + 1])) * np.hstack(
        [s * 0 + 1, s, s * 0 + 1]
    )


def opening(R, buiten, zacht, fn, dik=0.055):
    """Veld van een opening in een wand, loodrecht op het oppervlak gesneden. fn(x, y, z) < 0 is binnen de opening,
    gemeten op de buitenkant. Zo ontstaan geen scherpe, kartelige randen waar de wand schuin loopt."""
    i = np.nonzero((buiten > -dik) & (buiten < 0.025))
    b = buiten[i]
    p = np.stack([c.ravel()[k] for c, k in zip((R.x, R.y, R.z), i)], 1).astype(np.float64)
    q = p - R.normaal(zacht, p) * b[:, None]
    D = np.ones(R.n, np.float32)
    D[i] = fn(q[:, 0], np.abs(q[:, 1]), q[:, 2])
    return D


# ---- van veld naar driehoeken ----
def huid(R, G, doel=None, niveau=0.0):
    """oppervlak van een half veld; geeft hoekpunten en driehoeken van de helft"""
    G = np.broadcast_to(G, R.n)
    V, T, _, _ = marching_cubes(np.ascontiguousarray(G, np.float32) + 1e-6, niveau, allow_degenerate=False)
    V = V * R.h + R.lo
    if doel and len(T) > doel:
        V, T = fast_simplification.simplify(V.astype(np.float32), T.astype(np.int32), 1 - doel / len(T), agg=4)
    V = np.array(V, np.float64)
    if R.half:
        V[np.abs(V[:, 1]) < R.h * 0.02, 1] = 0
    return V, np.array(T)


def heel(V, T, *A):
    """helft spiegelen en de naad dichtmaken; A zijn waarden per hoekpunt"""
    m = np.abs(V[:, 1]) < 1e-7
    nr = np.where(m, np.arange(len(V)), len(V) + np.cumsum(~m) - 1)
    W = V[~m] * [1, -1, 1]
    return (np.vstack([V, W]), np.vstack([T, nr[T][:, ::-1]]), *[np.concatenate([a, a[~m]]) for a in A])


def knip(V, T, g, *A):
    """driehoeken doorsnijden waar g van teken wisselt; geeft het deel met g < 0"""
    s = g < 0
    n = s[T].sum(1)
    uit, U = [T[n == 3]], [V]
    rand = {}
    Vn, An, k = [], [[] for _ in A], len(V)

    def punt(a, b):
        nonlocal k
        q = (min(a, b), max(a, b))
        if q not in rand:
            t = g[a] / (g[a] - g[b])
            Vn.append(V[a] + (V[b] - V[a]) * t)
            for i, w in enumerate(A):
                An[i].append(w[a] + (w[b] - w[a]) * t)
            rand[q] = k
            k += 1
        return rand[q]

    F_ = []
    for t in T[(n == 1) | (n == 2)]:
        while (
            s[t[0]] != (n_ := s[t].sum() == 1)
            or (n_ and (s[t[1]] or s[t[2]]))
            or (not n_ and not (s[t[1]] and s[t[2]]))
        ):
            t = np.roll(t, 1)
        a, b, c = t
        if n_:
            F_.append((a, punt(a, b), punt(a, c)))
        else:
            p, q = punt(a, b), punt(a, c)
            F_ += [(p, b, c), (p, c, q)]
    if F_:
        uit.append(np.array(F_))
    if Vn:
        U.append(np.array(Vn))
    T2 = np.vstack(uit)
    V2 = np.vstack(U)
    A2 = [np.concatenate([a, np.array(b)]) if len(b) else a for a, b in zip(A, An)]
    return (*schoon(V2, T2, *A2),)


def randen(V, T):
    """open randen van een net als ketens van punten; de naad op y = 0 telt niet mee"""
    E = np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]])
    _, i, n = np.unique(np.sort(E, 1), axis=0, return_index=True, return_counts=True)
    E = E[i[n == 1]]
    E = E[~(np.abs(V[E][:, :, 1]) < 1e-6).all(1)]
    volgt = {int(a): int(b) for a, b in E}
    ketens = []
    while volgt:
        ziel = set(volgt.values())
        a = next((k for k in volgt if k not in ziel), next(iter(volgt)))
        k = [a]
        while k[-1] in volgt:
            k.append(volgt.pop(k[-1]))
        ketens.append(V[k])
    return ketens


def strook(P, stap, glad=2):
    """keten gladstrijken en op gelijke afstand verdelen; een gesloten keten blijft gesloten"""
    dicht = np.linalg.norm(P[0] - P[-1]) < 1e-9
    l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    t = np.linspace(0, l[-1], max(int(l[-1] / stap), 4) + 1)
    P = np.stack([np.interp(t, l, P[:, i]) for i in range(3)], 1)
    for _ in range(glad):
        Q = P.copy()
        Q[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4
        if dicht:
            Q[0] = Q[-1] = (P[-2] + 2 * P[0] + P[1]) / 4
        P = Q
    return P


def schoon(V, T, *A):
    """ongebruikte hoekpunten weg"""
    g = np.unique(T)
    nr = np.full(len(V), -1)
    nr[g] = np.arange(len(g))
    return (V[g], nr[T], *[a[g] for a in A])


def zicht(R, G, V, N, stralen=96, bereik=2.5, grond=-1e9):
    G = np.ascontiguousarray(np.broadcast_to(G, R.n), np.float32)
    V, N = np.ascontiguousarray(V, np.float32), np.ascontiguousarray(N, np.float32)
    uit = np.empty(len(V), np.float32)
    C.zicht(_f(uit), _f(G), *R.n, *[F(v) for v in R.lo], F(R.h), _f(V), _f(N), len(V), stralen, F(bereik), F(grond))
    return uit


# ---- omwentelingen, buizen en platen: rechtstreeks als driehoeken ----
def draai(P, n, as_="y"):
    """profiel [(straal, hoogte)] rond een as; geeft V, T, N"""
    P = np.array(P, float)
    d = np.gradient(P, axis=0)
    m = np.stack([d[:, 1], -d[:, 0]], 1)
    m /= np.linalg.norm(m, axis=1, keepdims=True) + 1e-12
    a = np.arange(n + 1) * 2 * np.pi / n
    c, s = np.cos(a), np.sin(a)
    V = np.stack([np.outer(c, P[:, 0]), np.outer(np.ones(n + 1), P[:, 1]), np.outer(s, P[:, 0])], -1).reshape(-1, 3)
    N = np.stack([np.outer(c, m[:, 0]), np.outer(np.ones(n + 1), m[:, 1]), np.outer(s, m[:, 0])], -1).reshape(-1, 3)
    k = len(P)
    i, j = np.meshgrid(np.arange(n), np.arange(k - 1), indexing="ij")
    q = (i * k + j).ravel()
    T = np.vstack([np.stack([q, q + 1, q + k + 1], 1), np.stack([q, q + k + 1, q + k], 1)])
    if as_ == "z":
        V, N = V[:, [0, 2, 1]] * [1, -1, 1], N[:, [0, 2, 1]] * [1, -1, 1]
    if as_ == "x":
        V, N = V[:, [1, 0, 2]] * [1, -1, 1], N[:, [1, 0, 2]] * [1, -1, 1]
    return V, T, N


def buis(P, r, n=10, dop=True):
    """ronde buis langs punten; r mag per punt verschillen"""
    P = np.array(P, float)
    r = np.broadcast_to(np.asarray(r, float), len(P))
    t = np.gradient(P, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    u = np.cross(t[0], [0, 0, 1] if abs(t[0][2]) < 0.9 else [1, 0, 0])
    U = []
    for i in range(len(P)):
        u = u - t[i] * (u @ t[i])
        u /= np.linalg.norm(u)
        U.append(u)
    U = np.array(U)
    W = np.cross(t, U)
    a = np.arange(n) * 2 * np.pi / n
    N = np.cos(a)[None, :, None] * U[:, None] + np.sin(a)[None, :, None] * W[:, None]
    V = P[:, None] + N * r[:, None, None]
    m = len(P)
    T = []
    for i in range(m - 1):
        for j in range(n):
            q, w = i * n + j, i * n + (j + 1) % n
            T += [(q, w, w + n), (q, w + n, q + n)]
    V, N = V.reshape(-1, 3), N.reshape(-1, 3)
    if dop:
        for e, s in ((0, -1), (m - 1, 1)):
            o = len(V)
            V = np.vstack([V, V[e * n : e * n + n], P[e : e + 1]])
            N = np.vstack([N, np.tile(t[e] * s, (n + 1, 1))])
            T += [(o + j, o + (j + 1) % n, o + n)[::s] for j in range(n)]
    return V, np.array(T), N


def plat(P, d, as_="y", mid=0.0):
    """vlakke plaat: veelhoek in het vlak loodrecht op as_, dikte 2d"""
    from mapbox_earcut import triangulate_float64

    P = np.array(P, float)
    if np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1]) < 0:
        P = P[::-1]
    T = triangulate_float64(P, np.array([len(P)], np.uint32)).reshape(-1, 3).astype(int)
    n = len(P)
    V, N, F_ = [], [], []
    for s in (1, -1):
        o = len(V) * n
        V.append(np.column_stack([P, np.full(n, mid + d * s)]))
        N.append(np.tile([0, 0, s], (n, 1)))
        F_.append((T if s > 0 else T[:, ::-1]) + o)
    q = np.roll(P, -1, 0)
    m = np.column_stack([q[:, 1] - P[:, 1], P[:, 0] - q[:, 0]])
    m /= np.linalg.norm(m, axis=1, keepdims=True) + 1e-12
    o = 2 * n
    for i in range(n):
        for p, s in ((P[i], -1), (q[i], -1), (q[i], 1), (P[i], 1)):
            V.append(np.array([[*p, mid + d * s]]))
            N.append(np.array([[*m[i], 0]]))
        F_.append(np.array([[o, o + 1, o + 2], [o, o + 2, o + 3]]))
        o += 4
    V, N, T = np.vstack(V), np.vstack(N), np.vstack(F_)
    if as_ == "y":  # (x, z) in het vlak
        V, N, T = V[:, [0, 2, 1]], N[:, [0, 2, 1]], T[:, ::-1]
    elif as_ == "x":  # (y, z) in het vlak
        V, N = V[:, [2, 0, 1]], N[:, [2, 0, 1]]
    return V, T, N
