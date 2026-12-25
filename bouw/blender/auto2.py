"""Auto's, eigen ontwerp zonder merk. Vorm: doorsnede van zijaanzicht, bovenaanzicht en vooraanzicht met ronde randen.
Details (ruiten, lampen, grille, naden) staan in een tekening die per kant op de vorm wordt gelegd."""

import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from paden import *
import numpy as np, cv2, math, pickle, bpy, cairocffi as cairo
from scipy.ndimage import distance_transform_edt as edt, map_coordinates as mc, gaussian_filter
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes

OUT = WERK + "/"
S = 200  # beeldpunten per meter in de tekening


def kromme(P, n=14, dicht=True):  # Catmull-Rom (centripetaal genoeg voor deze lijnen)
    P = np.array(P, float)
    Q = np.vstack([P[-1], P, P[0], P[1]]) if dicht else np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    o = []
    for i in range(len(Q) - 3):
        a, b, c, d = Q[i : i + 4]
        t = np.linspace(0, 1, n, endpoint=False)[:, None]
        o.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3))
    return np.vstack(o + ([] if dicht else [P[-1:]]))


class Veld:  # afstand tot een vlakke omtrek, op 4 mm
    def __init__(s, P, x0, z0, x1, z1, r=0.004, glad=0.0):
        s.x0, s.z0, s.r = x0, z0, r
        W, H = int((x1 - x0) / r), int((z1 - z0) / r)
        m = np.zeros((H, W), np.uint8)
        cv2.fillPoly(m, [np.round((np.array(P) - [x0, z0]) / r * 16).astype(np.int32)], 255, shift=4)
        b = m > 127
        s.f = (edt(~b) - edt(b)).astype(np.float32) * r
        if glad:
            s.f = gaussian_filter(s.f, glad / r)

    def __call__(s, x, z):
        return mc(s.f, [(np.asarray(z) - s.z0) / s.r, (np.asarray(x) - s.x0) / s.r], order=1, mode="nearest")


def smax(a, b, k):
    h = np.clip(0.5 + 0.5 * (a - b) / k, 0, 1)
    return b * (1 - h) + a * h + k * h * (1 - h)


def smin(a, b, k):
    return -smax(-a, -b, k)


sp = lambda P: kromme([(x, y) for x, y in P] + [(x, -y) for x, y in P[::-1] if abs(y) > 1e-6])  # halve omtrek spiegelen


def spv(P):
    P = [(y, z) for y, z in P]
    return kromme(P + [(-y, z) for y, z in P[::-1] if abs(y) > 1e-6], 10)


class Auto:
    pass


def vorm(a):
    B = (-2.75, 2.75)
    a.S = Veld(kromme(a.zij), B[0], -0.2, B[1], 2.3)
    a.P = Veld(sp(a.plat), B[0], -1.3, B[1], 1.3)
    a.C = Veld(spv(a.voor), -1.3, -0.2, 1.3, 2.3)
    a.Sc = Veld(kromme(a.kzij), B[0], -0.2, B[1], 2.3)
    a.Pc = Veld(sp(a.kplat), B[0], -1.3, B[1], 1.3)
    a.Cc = Veld(spv(a.kvoor), -1.3, -0.2, 1.3, 2.3)

    def f(x, y, z, arch=True):
        b = smax(smax(a.S(x, z), a.P(x, y), a.kr), a.C(y, z), 0.045)
        c = smax(smax(a.Sc(x, z), a.Pc(x, y), 0.05), a.Cc(y, z), 0.045)
        d = smin(b, c, a.voeg)
        if arch:
            w = np.interp(np.abs(x), *a.br)
            for xw in a.wx:
                q = np.hypot(x - xw, z - a.r)
                R = a.r + 0.046
                lip = np.maximum(
                    np.maximum(np.abs(q - R - 0.034) - 0.026, np.abs(np.abs(y) - w + 0.028) - 0.036), a.r * 0.35 - z
                )
                d = smin(d, lip, 0.028)
                d = smax(d, -np.maximum(q - R, 0.52 - np.abs(y)), 0.010)
        return d

    a.f = f
    h = 0.021
    xs = np.arange(-2.55, 2.56, h)
    ys = np.arange(-1.06, 1.061, h)
    zs = np.arange(0.05, 2.06, h)
    X, Y, Z = np.meshgrid(xs, ys, zs, indexing="ij")
    G = f(X, Y, Z, False).astype(np.float32)
    a.G1 = gaussian_filter(G, 1.1)
    a.G2 = gaussian_filter(G, 2.2)
    a.G, a.o, a.h = G, np.array([xs[0], ys[0], zs[0]]), h
    a.gr = lambda p, e=0.012: (lambda n: n / (np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9))(
        np.stack(
            [
                mc(G, ((p + d - a.o) / h).reshape(-1, 3).T, order=1, mode="nearest")
                - mc(G, ((p - d - a.o) / h).reshape(-1, 3).T, order=1, mode="nearest")
                for d in np.eye(3) * e
            ],
            -1,
        ).reshape(p.shape)
    )
    V, F, _, _ = marching_cubes(G + 1.3e-4, 0.0, allow_degenerate=False)
    _, i, j = np.unique(np.round(V * 512).astype(int), axis=0, return_index=True, return_inverse=True)
    V = V[i] * h + a.o
    F = j.reshape(-1)[F]
    F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
    return V, F[:, ::-1]


def dun(V, F, doel):  # vereenvoudigen, links en rechts gelijk
    me = bpy.data.meshes.new("a")
    me.from_pydata(V.tolist(), [], F.tolist())
    me.update()
    ob = bpy.data.objects.new("a", me)
    bpy.context.scene.collection.objects.link(ob)
    for stap in range(5):
        n0 = len(ob.data.polygons)
        if n0 <= doel * 1.05:
            break
        m = ob.modifiers.new("d", "DECIMATE")
        m.ratio = max(0.10, doel / n0)
        m.use_collapse_triangulate = True
        m.use_symmetry = True
        m.symmetry_axis = "Y"
        e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get())
        nm = bpy.data.meshes.new_from_object(e)
        ob.modifiers.clear()
        ob.data = nm
    e = ob.data
    n = len(e.vertices)
    W = np.zeros(n * 3)
    e.vertices.foreach_get("co", W)
    W = W.reshape(-1, 3)
    e.calc_loop_triangles()
    T = np.zeros(len(e.loop_triangles) * 3, int)
    e.loop_triangles.foreach_get("vertices", T)
    T = T.reshape(-1, 3)
    bpy.data.objects.remove(ob)
    return W, T


def snij(W, T, a, ns):  # ronde wielkasten uitsnijden
    C = []
    F = []
    R = a.r + 0.046
    for xw in a.wx:
        for sg in (1, -1):
            o = len(C)
            h = np.arange(ns) * 2 * np.pi / ns + np.pi / ns * (ns % 2)
            for y in (0.52 * sg, 1.4 * sg):
                C += [(xw + R * math.cos(t), y, a.r + R * math.sin(t)) for t in h]
            q = [(o + i, o + (i + 1) % ns, o + ns + (i + 1) % ns, o + ns + i) for i in range(ns)] + [
                tuple(o + i for i in range(ns))[::-1],
                tuple(o + ns + i for i in range(ns)),
            ]
            F += q if sg < 0 else [f[::-1] for f in q]
    ob = []
    for v, f in ((W.tolist(), T.tolist()), (C, F)):
        me = bpy.data.meshes.new("a")
        me.from_pydata(v, [], f)
        me.validate()
        me.update()
        x = bpy.data.objects.new("a", me)
        bpy.context.scene.collection.objects.link(x)
        ob.append(x)
    m = ob[0].modifiers.new("b", "BOOLEAN")
    m.operation = "DIFFERENCE"
    m.solver = "EXACT"
    m.object = ob[1]
    bpy.context.view_layer.update()
    e = bpy.data.meshes.new_from_object(ob[0].evaluated_get(bpy.context.evaluated_depsgraph_get()))
    n = len(e.vertices)
    W = np.zeros(n * 3)
    e.vertices.foreach_get("co", W)
    W = W.reshape(-1, 3)
    e.calc_loop_triangles()
    T = np.zeros(len(e.loop_triangles) * 3, int)
    e.loop_triangles.foreach_get("vertices", T)
    [bpy.data.objects.remove(x) for x in ob]
    return W, T.reshape(-1, 3)


# ---------------- tekening ----------------
class Kaart:
    """een kant: voor elk beeldpunt de plek op de auto en vier lagen: lak, glans, licht, kleur"""

    def __init__(s, a, soort, W, H):
        s.a, s.soort, s.W, s.H = a, soort, W, H
        u, v = np.meshgrid((np.arange(W) + 0.5) / S, (np.arange(H) + 0.5) / S)
        t = np.arange(0, 1.06 if soort in ("zij", "boven") else 2.7, 0.02 if soort in ("zij", "boven") else 0.035)
        if soort == "zij":
            o = np.stack([u - 2.56, u * 0 + 1.05, 2.0 - v], -1)
            d = np.array([0, -1.0, 0])
        elif soort == "boven":
            o = np.stack([u - 2.56, v, u * 0 + 2.02], -1)
            d = np.array([0, 0, -1.0])
            t = np.arange(0, 1.9, 0.03)
        elif soort == "voor":
            o = np.stack([u * 0 + 2.5, 1.0 - u, 2.0 - v], -1)
            d = np.array([-1.0, 0, 0])
        else:
            o = np.stack([u * 0 - 2.5, 1.0 - u, 2.0 - v], -1)
            d = np.array([1.0, 0, 0])
        T = np.full((H, W), np.nan)
        g = lambda q: mc(a.G, ((q - a.o) / a.h).reshape(-1, 3).T, order=1, mode="nearest").reshape(H, W)
        p0 = g(o)
        for i in range(1, len(t)):
            p1 = g(o + d * t[i])
            k = np.isnan(T) & (p1 < 0) & (p0 >= 0)
            T[k] = (t[i - 1] + (t[i] - t[i - 1]) * p0 / (p0 - p1 + 1e-9))[k]
            p0 = p1
        s.ok = ~np.isnan(T)
        s.p = o + d * np.nan_to_num(T)[..., None]
        s.n = a.gr(s.p)
        s.K = np.zeros((H, W, 4), np.float32)
        s.K[..., 0] = 1
        s.K[..., 1] = 0.5
        s.K[..., 2] = 0.8

    def zet(s, m, lak=None, glans=None, licht=None, kleur=None):
        for i, v in enumerate((lak, glans, licht, kleur)):
            if v is not None:
                s.K[..., i] += (v - s.K[..., i]) * m

    def lijn(s, fn):  # vrije tekening in meters van dit aanzicht
        z = 3
        sf = cairo.ImageSurface(cairo.FORMAT_A8, s.W * z, s.H * z)
        c = cairo.Context(sf)
        c.scale(S * z, S * z)
        if s.soort == "zij":
            c.transform(cairo.Matrix(1, 0, 0, -1, 2.56, 2.0))
        elif s.soort == "boven":
            c.transform(cairo.Matrix(1, 0, 0, 1, 2.56, 0))
        else:
            c.transform(cairo.Matrix(-1, 0, 0, -1, 1.0, 2.0))
        c.set_line_join(cairo.LINE_JOIN_ROUND)
        c.set_line_cap(cairo.LINE_CAP_ROUND)
        fn(c)
        sf.flush()
        b = np.frombuffer(bytes(sf.get_data()), np.uint8).reshape(s.H * z, sf.get_stride())[:, : s.W * z]
        return cv2.resize(b, (s.W, s.H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255


def pad(P, dicht=True):
    def f(c):
        c.move_to(*P[0])
        [c.line_to(*q) for q in P[1:]]
        dicht and c.close_path()

    return f


def rond(P, r):  # veelhoek met ronde hoeken
    def f(c):
        n = len(P)
        P_ = np.array(P, float)
        for i in range(n):
            a, b, d = P_[i - 1], P_[i], P_[(i + 1) % n]
            u = (a - b) / np.linalg.norm(a - b)
            w = (d - b) / np.linalg.norm(d - b)
            q = min(r, np.linalg.norm(a - b) * 0.45, np.linalg.norm(d - b) * 0.45)
            s_, e = b + u * q, b + w * q
            (c.line_to if i else c.move_to)(*s_)
            c.curve_to(*(s_ + (b - s_) * 0.6), *(e + (b - e) * 0.6), *e)
        c.close_path()

    return f


vul = lambda *F: (lambda c: [(f(c), c.fill()) for f in F])


def streep(P, w, glad=True):
    Q = kromme(P, 8, False) if glad and len(P) > 2 else P

    def f(c):
        c.set_line_width(w)
        pad(Q, False)(c)
        c.stroke()

    return f


st = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1)
AA = 0.006


def rand(d):
    return np.clip(0.5 - d / AA, 0, 1)  # d<0 binnen


def teken(a):
    K = {
        "zij": Kaart(a, "zij", 1024, 400),
        "boven": Kaart(a, "boven", 1024, 200),
        "voor": Kaart(a, "voor", 400, 400),
        "achter": Kaart(a, "achter", 400, 400),
    }
    om = kromme([p for p in a.plat], 20, False)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(om, axis=0), axis=1))]
    kd = cKDTree(om)
    LT = L[-1]
    ZW = 0.10
    for n, k in K.items():
        p, q = k.p, k.n
        x, y, z = p[..., 0], np.abs(p[..., 1]), p[..., 2]
        s_ = L[kd.query(np.stack([x, y], -1))[1]]
        vf = s_
        ac = LT - s_
        gord = np.interp(x, *zip(*a.gordel))
        cab = z > gord + 0.004
        sc = a.Sc(x, z)
        cc = np.interp(z, a.cz, a.cy)
        # zachte schaduw onder de gordellijn, bij de dorpel en rond de wielkast
        sch = np.ones_like(x)
        sch -= 0.16 * np.exp(-(((z - gord + 0.015) / 0.02) ** 2)) * (~cab)
        sch -= 0.22 * st(0.42, 0.24, z)
        k.K[..., 2] = 0.8 * sch
        # ---- ruiten opzij ----
        zijkant = np.abs(q[..., 1]) > 0.42
        d = np.maximum(sc + a.stijl_a, gord + 0.018 - z)
        d = np.maximum(d, a.xc + (z - gord) * a.xs - x)
        m = rand(d - 0.016) * zijkant * (cab | (z > gord - 0.01))
        k.zet(m, 0, 0.85, ZW, 0)
        gl = rand(d) * zijkant * cab
        for xb, wb in a.stijl:
            gl *= 1 - rand(np.abs(x - xb - (z - gord) * -0.04) - wb / 2)
        k.zet(gl, 0, 1.0, 0.13, 0)
        for xh, r_ in a.stoel:  # hoofdsteunen en stoelen achter het glas
            dd = np.hypot(np.maximum(np.abs(x - xh) - 0.035, 0), np.maximum(np.abs(z - gord - 0.20) - 0.055, 0)) - 0.03
            k.zet(gl * rand(dd) * 0.9, None, None, 0.22)
            dd = np.maximum(np.abs(x - xh - 0.02) - 0.085, z - gord - 0.115)
            k.zet(gl * np.clip(0.5 - dd / 0.03, 0, 1) * 0.8, None, None, 0.19)
        # ---- voorruit en achterruit ----
        vr = (q[..., 0] > 0.12) & (np.abs(q[..., 1]) < 0.72) & (x < a.vr[0] + 0.10) & (x > a.vr[2] - 0.12)
        d = np.maximum(np.maximum(a.vr[1] + 0.012 - z, z - a.vr[3]), y - cc + 0.085)
        k.zet(rand(d - 0.022) * vr, 0, 0.85, ZW, 0)
        k.zet(rand(d) * vr, 0, 1.0, 0.12, 0)
        k.zet(rand(d) * vr * np.clip(0.5 - (z - a.vr[1] - 0.10) / 0.10, 0, 1), None, None, 0.20)
        if a.ar:
            ar = (q[..., 0] < -0.12) & (np.abs(q[..., 1]) < 0.75) & (x < a.ar[2] + 0.10)
            d = np.maximum(np.maximum(a.ar[1] - z, z - a.ar[3]), y - cc + a.ar[4])
            if a.dubbel:
                d = np.maximum(d, 0.055 - y)
            k.zet(rand(d - 0.020) * ar, 0, 0.85, ZW, 0)
            k.zet(rand(d) * ar, 0, 1.0, 0.12, 0)

        # ---- lampen lopen om de hoek door ----
        def lamp(s, LP, achter):
            u, zo, zb = np.array(LP).T
            lo, hi = np.interp(s, u, zo), np.interp(s, u, zb)
            d = np.maximum(np.maximum(lo - z, z - hi), np.maximum(u[0] - s, s - u[-1])) * 0.9
            voorkant = (x * (-1 if achter else 1) > a.L * 0.28) & (~cab | achter)
            m = rand(d) * voorkant
            k.zet(rand(d - 0.008) * voorkant, 0, 0.3, ZW, 0)
            if achter:
                k.zet(m, 0, 1.0, 0.62, 1.0)
                t = (z - lo) / (hi - lo + 1e-6)
                k.zet(m * rand(np.abs(t - 0.30) * 0.1 - 0.012), 0, 1.0, 0.80, 0.92)
                k.zet(m * (np.sin(s * 160) * 0.5 + 0.5) * 0.35, None, None, 0.45)
                wi = rand(
                    np.maximum(np.abs(s - (u[0] * 0.62 + u[-1] * 0.38)) - 0.045, np.abs(t - 0.66) * (hi - lo) - 0.022)
                )
                k.zet(m * wi, 0, 1.0, 0.85, 0)
            else:
                k.zet(m, 0, 1.0, 0.24, 0)
                k.zet(m * rand(np.abs(z - hi + 0.020) - 0.0065), 0, 1.0, 1.0, 0)
                for w in (0.36, 0.60):
                    c0 = u[0] + (u[-1] - u[0]) * w
                    zc = np.interp(c0, u, (zo + zb) / 2)
                    r = np.hypot(s - c0, z - zc)
                    R = 0.034 * a.lampr
                    k.zet(m * rand(r - R), 0, 1.0, 0.62, 0)
                    k.zet(m * rand(r - R * 0.72), 0, 1.0, 0.30, 0)
                    k.zet(m * rand(np.hypot(s - c0 + 0.008, z - zc - 0.008) - R * 0.30), 0, 1.0, 0.98, 0)

        lamp(vf, a.kop, False)
        lamp(ac, a.achter, True)
        # ---- naden, dorpel, wielkast ----
        if n == "zij":
            na = k.lijn(lambda c: [streep(P, 0.0075)(c) for P in a.naad])
            k.zet(cv2.GaussianBlur(na, (0, 0), 2.2) * 1.1 * (~cab), None, None, 0.42)
            k.zet(na, 0, 0.0, 0.05, 0)
            for xg, zg in a.greep:
                g = k.lijn(
                    vul(
                        rond(
                            [
                                (xg - 0.10, zg - 0.030),
                                (xg + 0.10, zg - 0.030),
                                (xg + 0.10, zg + 0.022),
                                (xg - 0.10, zg + 0.022),
                            ],
                            0.02,
                        )
                    )
                )
                k.zet(g, None, None, 0.34)
                g = k.lijn(
                    vul(
                        rond(
                            [
                                (xg - 0.10, zg - 0.010),
                                (xg + 0.10, zg - 0.010),
                                (xg + 0.10, zg + 0.020),
                                (xg - 0.10, zg + 0.020),
                            ],
                            0.013,
                        )
                    )
                )
                k.zet(g, None, None, 0.97)
            fx, fz = a.klep
            g = k.lijn(
                lambda c: (
                    rond(
                        [
                            (fx - 0.075, fz - 0.075),
                            (fx + 0.075, fz - 0.075),
                            (fx + 0.075, fz + 0.075),
                            (fx - 0.075, fz + 0.075),
                        ],
                        0.03,
                    )(c),
                    c.set_line_width(0.005),
                    c.stroke(),
                )
            )
            k.zet(g * 0.8, None, None, 0.30)
            for P, w in a.extra:
                g = k.lijn(streep(P, w, False))
                k.zet(g, 0, 0.2, 0.07, 0)
        pl = np.min([np.abs(np.hypot(x - xw, z - a.r) - (a.r + 0.046)) for xw in a.wx], 0)
        bi = np.min([np.hypot(x - xw, z - a.r) - (a.r + 0.046) for xw in a.wx], 0)
        bek = a.bek
        if n == "zij":
            k.K[..., 2] += 0.10 * np.exp(-(((bi - 0.012) / 0.007) ** 2)) - 0.16 * np.exp(-(((bi - 0.034) / 0.010) ** 2))
            k.K[..., 2] = np.clip(k.K[..., 2], 0, 1)
        if n == "zij":
            k.zet(np.maximum(rand(z - bek[0]), rand(bi - bek[1])) * (z < 0.75), 0, 0.08, 0.17, 0)
            k.zet(rand(bi + 0.002), 0, 0.0, 0.03, 0)
        else:
            k.zet(rand(z - bek[0]), 0, 0.08, 0.15, 0)
        # ---- voorkant, achterkant, bovenkant ----
        if n == "voor":
            for soort, P in a.grille:
                g = k.lijn(
                    vul(
                        rond(P, 0.03)
                        if min(q_[0] for q_ in P) > 0
                        else rond(P + [(-u, v) for u, v in P[::-1] if u > 1e-6], 0.03)
                    )
                )
                if min(q_[0] for q_ in P) > 0:
                    g = np.maximum(g, g[:, ::-1])
                k.zet(cv2.GaussianBlur(g, (0, 0), 1.6), None, None, 0.5)
                k.zet(g, 0, 0.35, 0.06, 0)
                if soort:
                    Y, Z = np.meshgrid(np.arange(k.W), np.arange(k.H))
                    r_ = ((Z % 7 < 2) | ((Y + (Z // 7 % 2) * 4) % 8 < 1)) if soort == 1 else (Z % 6 < 2)
                    k.zet(g * cv2.GaussianBlur(r_.astype(np.float32), (0, 0), 0.6) * 0.9, 0, 0.4, 0.24, 0)
            for y0, z0, r0 in a.mist:
                Y, Z = 1.0 - (np.arange(k.W) + 0.5) / S, 2.0 - (np.arange(k.H) + 0.5) / S
                r = np.hypot(np.abs(Y)[None] - y0, Z[:, None] - z0)
                k.zet(rand(r - r0), 0, 1.0, 0.55, 0)
                k.zet(rand(r - r0 * 0.6), 0, 1.0, 0.88, 0)
            plaat(k, a.plaat[0])
            k.zet(k.lijn(streep(a.kapnaad, 0.007))[:, :], 0, 0.0, 0.06, 0)
            k.zet(k.lijn(streep([(-u, v) for u, v in a.kapnaad], 0.007)), 0, 0.0, 0.06, 0)
        if n == "achter":
            for P in a.anaad:
                for sg in (1, -1):
                    g = k.lijn(streep([(u * sg, v) for u, v in P], 0.0075))
                    k.zet(cv2.GaussianBlur(g, (0, 0), 2.0), None, None, 0.45)
                    k.zet(g, 0, 0.0, 0.05, 0)
            plaat(k, a.plaat[1])
            for sg in (1, -1):
                k.zet(
                    k.lijn(
                        vul(
                            rond(
                                [
                                    (sg * (a.refl[0] - 0.075), a.refl[1] - 0.013),
                                    (sg * (a.refl[0] + 0.075), a.refl[1] - 0.013),
                                    (sg * (a.refl[0] + 0.075), a.refl[1] + 0.013),
                                    (sg * (a.refl[0] - 0.075), a.refl[1] + 0.013),
                                ],
                                0.01,
                            )
                        )
                    ),
                    0,
                    0.9,
                    0.55,
                    1.0,
                )
            if a.ar and not a.dubbel:
                k.zet(
                    k.lijn(streep([(0, a.ar[1] - 0.012), (0.20, a.ar[1] + 0.03), (0.40, a.ar[1] + 0.045)], 0.016)),
                    0,
                    0.2,
                    0.05,
                    0,
                )
                k.zet(
                    k.lijn(
                        vul(
                            rond(
                                [
                                    (-0.13, a.ar[3] + 0.012),
                                    (0.13, a.ar[3] + 0.012),
                                    (0.13, a.ar[3] + 0.030),
                                    (-0.13, a.ar[3] + 0.030),
                                ],
                                0.008,
                            )
                        )
                    ),
                    0,
                    1.0,
                    0.45,
                    1.0,
                )
        if n == "boven":
            for P, w in a.bnaad:
                g = k.lijn(streep(P, w))
                k.zet(cv2.GaussianBlur(g, (0, 0), 1.6), None, None, 0.5)
                k.zet(g, 0, 0.0, 0.05, 0)
            x0 = a.vr[0]
            g = k.lijn(
                vul(
                    pad(
                        [
                            (x0 - 0.035, 0),
                            (x0 + 0.05, 0),
                            (x0 + 0.03, 0.30),
                            (x0 - 0.045, 0.62),
                            (x0 - 0.13, 0.72),
                            (x0 - 0.16, 0.70),
                            (x0 - 0.08, 0.50),
                            (x0 - 0.045, 0.25),
                        ]
                    )
                )
            )
            k.zet(g, 0, 0.1, 0.10, 0)
            for A, B_ in (((x0 - 0.03, 0.06), (x0 - 0.13, 0.60)), ((x0 - 0.02, 0.02), (x0 - 0.12, 0.0))):
                k.zet(k.lijn(streep([A, B_], 0.014, False)), 0, 0.2, 0.05, 0)
            for P in a.rail:
                g = k.lijn(streep(P, 0.034, False))
                k.zet(g, 0, 0.3, 0.10, 0)
                k.zet(k.lijn(streep([(u, v - 0.006) for u, v in P], 0.008, False)), 0, 0.8, 0.55, 0)
        # buiten de vorm doorsmeren, zodat er geen zwarte randen ontstaan
        i = edt(~k.ok, return_distances=False, return_indices=True)
        k.K = k.K[i[0], i[1]]
    t = np.zeros((1024, 1024, 4), np.float32)
    t[:400] = K["zij"].K
    t[400:600] = K["boven"].K
    t[600:1000, :400] = K["voor"].K
    t[600:1000, 400:800] = K["achter"].K
    t[600:824, 800:1024] = wiel(a.velg)
    return t, K


def plaat(k, z0):  # geel kenteken, tekens onleesbaar
    k.zet(
        k.lijn(
            vul(rond([(-0.265, z0 - 0.058), (0.265, z0 - 0.058), (0.265, z0 + 0.058), (-0.265, z0 + 0.058)], 0.012))
        ),
        0,
        0.3,
        0.10,
        0,
    )
    k.zet(
        k.lijn(
            vul(rond([(-0.257, z0 - 0.050), (0.257, z0 - 0.050), (0.257, z0 + 0.050), (-0.257, z0 + 0.050)], 0.010))
        ),
        0,
        0.35,
        0.92,
        0.5,
    )

    def tk(c):
        for i, (x, w) in enumerate(
            (
                (-0.195, 0.042),
                (-0.135, 0.036),
                (-0.052, 0.042),
                (0.004, 0.034),
                (0.058, 0.042),
                (0.142, 0.036),
                (0.196, 0.042),
            )
        ):
            c.rectangle(-x - w / 2, z0 - 0.030, w, 0.060)
            c.set_line_width(0.011)
            c.stroke()

    k.zet(k.lijn(tk), 0, 0.3, 0.12, 0)


def wiel(ontwerp, n=224):
    y, x = np.mgrid[0:n, 0:n]
    x = (x + 0.5) / n * 2 - 1
    y = 1 - (y + 0.5) / n * 2
    r = np.hypot(x, y)
    h = np.arctan2(y, x)
    K = np.zeros((n, n, 4), np.float32)
    aa = lambda d: np.clip(0.5 - d * n / 2.2, 0, 1)

    def z(m, l, g):
        K[..., 2] += (l - K[..., 2]) * m
        K[..., 1] += (g - K[..., 1]) * m

    z(np.ones_like(r), 0.18, 0.06)
    z(aa(np.abs(r - 0.86) - 0.010), 0.25, 0.06)
    z(aa(np.abs(r - 0.75) - 0.006), 0.12, 0.06)
    z(aa(r - 0.700), 0.70, 0.6)
    z(aa(r - 0.655), 0.07, 0.1)
    z(aa(np.abs(r - 0.36) - 0.17), 0.42, 0.3)
    z(aa(np.abs(r - 0.36) - 0.17) * (np.sin(r * 150) * 0.5 + 0.5) * 0.5, 0.30, 0.3)
    ns, w0, w1, dubbel = ontwerp
    a = (h + np.pi / ns) % (2 * np.pi / ns) - np.pi / ns
    if dubbel:
        b = np.abs(a) - 0.17 * (1.0 - 0.35 * r)
        d = np.abs(b) * r - (w1 + (w0 - w1) * r / 0.66) * 0.5
    else:
        d = np.abs(a) * r - (w1 + (w0 - w1) * r / 0.66)
    m = aa(np.maximum(d, r - 0.67))
    lt = 0.66 + 0.16 * np.cos(h - 2.2) + 0.10 * np.clip(d * -18, 0, 1)
    z(aa(np.maximum(d - 0.022, r - 0.67)), 0.05, 0.1)
    K[..., 2] += (lt - K[..., 2]) * m
    K[..., 1] += (0.6 - K[..., 1]) * m
    z(aa(r - 0.17), 0.60, 0.6)
    z(aa(r - 0.105), 0.30, 0.5)
    z(aa(r - 0.085), 0.52, 0.6)
    for i in range(5):
        t = i * 2 * np.pi / 5 + 0.3
        z(aa(np.hypot(x - 0.135 * np.cos(t), y - 0.135 * np.sin(t)) - 0.020), 0.12, 0.3)
    return K


# ---------------- ontwerpen ----------------
def ontwerp(L, W, H, wb, r, dx=0.0, **k):
    a = Auto()
    a.__dict__.update(
        {
            **dict(
                L=L,
                W=W,
                H=H,
                wb=wb,
                r=r,
                wx=(-wb / 2 + dx, wb / 2 + dx),
                kr=0.075,
                voeg=0.035,
                stijl_a=0.070,
                xs=0.30,
                lampr=1.0,
                extra=[],
                rail=[],
                dubbel=False,
                bek=(0.255, 0.010),
            ),
            **k,
        }
    )
    a.br = np.array(sorted((abs(x), y) for x, y in a.plat if x >= 0)).T
    q = kromme(a.kvoor, 16, False)
    o = np.argsort(q[:, 1])
    a.cz, a.cy = q[o, 1], q[o, 0]
    return a


def hatch():
    a = ontwerp(
        4.06,
        1.76,
        1.48,
        2.56,
        0.315,
        zij=[
            (1.60, 0.195),
            (1.86, 0.205),
            (1.975, 0.27),
            (2.015, 0.38),
            (2.03, 0.50),
            (2.018, 0.60),
            (1.98, 0.675),
            (1.90, 0.735),
            (1.70, 0.795),
            (1.45, 0.85),
            (1.20, 0.895),
            (1.0, 0.925),
            (0.5, 0.955),
            (-0.3, 0.975),
            (-1.2, 0.995),
            (-1.72, 0.99),
            (-1.91, 0.955),
            (-1.985, 0.88),
            (-2.012, 0.76),
            (-2.03, 0.62),
            (-2.03, 0.49),
            (-2.0, 0.36),
            (-1.92, 0.265),
            (-1.78, 0.22),
            (-1.4, 0.20),
            (0, 0.19),
        ],
        plat=[
            (2.03, 0),
            (2.012, 0.30),
            (1.965, 0.52),
            (1.88, 0.69),
            (1.74, 0.80),
            (1.52, 0.858),
            (1.2, 0.878),
            (0, 0.88),
            (-1.2, 0.88),
            (-1.62, 0.866),
            (-1.85, 0.822),
            (-1.955, 0.735),
            (-2.008, 0.58),
            (-2.028, 0.32),
            (-2.03, 0),
        ],
        voor=[
            (0, 0.08),
            (0.62, 0.12),
            (0.78, 0.18),
            (0.838, 0.27),
            (0.864, 0.38),
            (0.862, 0.50),
            (0.872, 0.62),
            (0.884, 0.70),
            (0.874, 0.78),
            (0.852, 0.86),
            (0.812, 0.93),
            (0.74, 0.985),
            (0.60, 1.02),
            (0, 1.05),
        ],
        kzij=[
            (1.12, 0.86),
            (0.98, 0.985),
            (0.78, 1.13),
            (0.55, 1.285),
            (0.34, 1.40),
            (0.12, 1.452),
            (-0.25, 1.478),
            (-0.75, 1.472),
            (-1.15, 1.442),
            (-1.42, 1.398),
            (-1.57, 1.33),
            (-1.70, 1.19),
            (-1.82, 1.03),
            (-1.92, 0.86),
            (-1.5, 0.7),
            (0, 0.65),
            (0.8, 0.7),
        ],
        kplat=[
            (1.12, 0),
            (1.085, 0.32),
            (1.0, 0.55),
            (0.86, 0.68),
            (0.58, 0.742),
            (0, 0.765),
            (-0.8, 0.758),
            (-1.3, 0.732),
            (-1.62, 0.682),
            (-1.80, 0.585),
            (-1.89, 0.40),
            (-1.915, 0),
        ],
        kvoor=[
            (0, 0.55),
            (0.72, 0.56),
            (0.80, 0.66),
            (0.80, 0.88),
            (0.772, 0.98),
            (0.728, 1.08),
            (0.682, 1.20),
            (0.632, 1.32),
            (0.572, 1.402),
            (0.46, 1.45),
            (0.28, 1.474),
            (0, 1.482),
        ],
        gordel=[(-2.03, 0.985), (-1.2, 0.995), (-0.3, 0.975), (0.5, 0.955), (1.0, 0.925), (1.2, 0.895), (2.03, 0.7)],
        xc=-1.52,
        stijl=[(-0.16, 0.075), (-1.09, 0.05)],
        stoel=[(-0.02, 1), (-0.92, 1)],
        vr=(1.09, 0.93, 0.30, 1.395),
        ar=(-1.88, 1.035, -1.45, 1.345, 0.15),
        kop=[
            (0.44, 0.655, 0.690),
            (0.58, 0.632, 0.715),
            (0.78, 0.628, 0.742),
            (0.98, 0.655, 0.762),
            (1.12, 0.715, 0.772),
        ],
        achter=[(0.46, 0.775, 0.895), (0.66, 0.765, 0.925), (0.86, 0.775, 0.942), (1.02, 0.815, 0.942)],
        naad=[
            [(0.96, 0.915), (0.965, 0.78), (0.93, 0.55), (0.885, 0.36), (0.85, 0.285)],
            [(-0.115, 0.965), (-0.135, 0.70), (-0.14, 0.285)],
            [(-1.055, 0.985), (-1.055, 0.84), (-0.99, 0.68), (-0.905, 0.50), (-0.875, 0.285)],
            [(0.85, 0.285), (-0.875, 0.285)],
            [(1.60, 0.80), (1.30, 0.86), (0.98, 0.915)],
            [(-1.63, 0.985), (-1.68, 0.80), (-1.76, 0.72)],
        ],
        greep=[(0.02, 0.855), (-0.90, 0.872)],
        klep=(-1.47, 0.80),
        grille=[
            (1, [(0, 0.462), (0.50, 0.462), (0.575, 0.43), (0.54, 0.318), (0.44, 0.290), (0, 0.290)]),
            (0, [(0.655, 0.470), (0.785, 0.478), (0.775, 0.375), (0.69, 0.350)]),
            (2, [(0, 0.668), (0.43, 0.672), (0.45, 0.655), (0.41, 0.632), (0, 0.622)]),
        ],
        mist=[(0.725, 0.415, 0.030)],
        plaat=(0.545, 0.655),
        kapnaad=[(0, 0.752), (0.40, 0.752), (0.62, 0.758), (0.74, 0.79)],
        anaad=[[(0.585, 1.02), (0.590, 0.80), (0.565, 0.60), (0.52, 0.525), (0, 0.515)], [(0.565, 0.60), (0.80, 0.60)]],
        refl=(0.66, 0.405),
        bnaad=[([(1.88, 0.62), (1.62, 0.70), (1.25, 0.735), (1.02, 0.735)], 0.007)],
        velg=(5, 0.085, 0.060, False),
    )
    return a


def break_():
    a = ontwerp(
        4.62,
        1.82,
        1.46,
        2.72,
        0.325,
        dx=0.02,
        zij=[
            (1.85, 0.18),
            (2.14, 0.195),
            (2.26, 0.26),
            (2.30, 0.37),
            (2.31, 0.49),
            (2.298, 0.59),
            (2.26, 0.665),
            (2.18, 0.72),
            (1.95, 0.782),
            (1.65, 0.835),
            (1.36, 0.885),
            (1.14, 0.915),
            (0.5, 0.945),
            (-0.3, 0.965),
            (-1.4, 0.985),
            (-1.98, 0.985),
            (-2.19, 0.945),
            (-2.265, 0.87),
            (-2.295, 0.75),
            (-2.31, 0.61),
            (-2.31, 0.48),
            (-2.28, 0.35),
            (-2.19, 0.255),
            (-2.0, 0.21),
            (-1.5, 0.19),
            (0, 0.18),
        ],
        plat=[
            (2.31, 0),
            (2.29, 0.32),
            (2.235, 0.55),
            (2.14, 0.72),
            (1.98, 0.83),
            (1.72, 0.888),
            (1.35, 0.908),
            (0, 0.91),
            (-1.4, 0.908),
            (-1.85, 0.895),
            (-2.10, 0.85),
            (-2.225, 0.765),
            (-2.285, 0.60),
            (-2.308, 0.33),
            (-2.31, 0),
        ],
        voor=[
            (0, 0.07),
            (0.66, 0.11),
            (0.82, 0.17),
            (0.872, 0.26),
            (0.894, 0.37),
            (0.890, 0.49),
            (0.902, 0.61),
            (0.914, 0.69),
            (0.903, 0.77),
            (0.88, 0.85),
            (0.838, 0.92),
            (0.765, 0.975),
            (0.62, 1.01),
            (0, 1.04),
        ],
        kzij=[
            (1.27, 0.85),
            (1.12, 0.975),
            (0.92, 1.11),
            (0.68, 1.258),
            (0.46, 1.372),
            (0.22, 1.428),
            (-0.25, 1.455),
            (-0.9, 1.452),
            (-1.45, 1.428),
            (-1.78, 1.392),
            (-1.95, 1.325),
            (-2.06, 1.19),
            (-2.15, 1.02),
            (-2.21, 0.85),
            (-1.7, 0.7),
            (0, 0.62),
            (0.9, 0.68),
        ],
        kplat=[
            (1.27, 0),
            (1.23, 0.33),
            (1.14, 0.57),
            (0.98, 0.705),
            (0.68, 0.768),
            (0, 0.792),
            (-1.0, 0.788),
            (-1.6, 0.765),
            (-1.92, 0.718),
            (-2.10, 0.615),
            (-2.185, 0.42),
            (-2.205, 0),
        ],
        kvoor=[
            (0, 0.55),
            (0.75, 0.56),
            (0.825, 0.66),
            (0.825, 0.87),
            (0.797, 0.97),
            (0.752, 1.07),
            (0.705, 1.19),
            (0.652, 1.30),
            (0.590, 1.38),
            (0.475, 1.428),
            (0.29, 1.452),
            (0, 1.46),
        ],
        gordel=[(-2.31, 0.975), (-1.4, 0.985), (-0.3, 0.965), (0.5, 0.945), (1.14, 0.915), (1.36, 0.885), (2.31, 0.69)],
        xc=-1.93,
        stijl=[(-0.19, 0.08), (-1.24, 0.06)],
        stoel=[(-0.05, 1), (-1.02, 1)],
        vr=(1.24, 0.92, 0.42, 1.37),
        ar=(-2.17, 1.03, -1.8, 1.34, 0.15),
        kop=[
            (0.50, 0.640, 0.672),
            (0.66, 0.618, 0.700),
            (0.88, 0.615, 0.722),
            (1.10, 0.642, 0.742),
            (1.26, 0.70, 0.752),
        ],
        achter=[(0.44, 0.79, 0.885), (0.66, 0.78, 0.912), (0.90, 0.79, 0.925), (1.12, 0.825, 0.925)],
        naad=[
            [(1.10, 0.905), (1.105, 0.77), (1.07, 0.54), (1.02, 0.35), (0.985, 0.275)],
            [(-0.145, 0.955), (-0.165, 0.69), (-0.17, 0.275)],
            [(-1.215, 0.975), (-1.215, 0.84), (-1.13, 0.68), (-1.035, 0.50), (-1.0, 0.275)],
            [(0.985, 0.275), (-1.0, 0.275)],
            [(1.85, 0.785), (1.50, 0.85), (1.13, 0.905)],
            [(-1.98, 0.975), (-2.02, 0.80), (-2.08, 0.72)],
        ],
        greep=[(-0.01, 0.845), (-1.05, 0.862)],
        klep=(-1.72, 0.79),
        grille=[
            (1, [(0, 0.455), (0.55, 0.455), (0.63, 0.42), (0.59, 0.305), (0.48, 0.278), (0, 0.278)]),
            (0, [(0.705, 0.462), (0.835, 0.47), (0.825, 0.365), (0.735, 0.340)]),
            (2, [(0, 0.672), (0.42, 0.675), (0.47, 0.655), (0.42, 0.562), (0, 0.552)]),
        ],
        mist=[(0.775, 0.405, 0.028)],
        plaat=(0.505, 0.665),
        kapnaad=[(0, 0.738), (0.42, 0.738), (0.66, 0.744), (0.80, 0.775)],
        anaad=[[(0.615, 1.01), (0.62, 0.80), (0.595, 0.60), (0.55, 0.515), (0, 0.505)], [(0.595, 0.60), (0.84, 0.60)]],
        refl=(0.70, 0.395),
        bnaad=[([(2.12, 0.65), (1.85, 0.735), (1.42, 0.765), (1.15, 0.765)], 0.007)],
        velg=(5, 0.075, 0.055, True),
        rail=[[(0.05, 0.585), (-1.62, 0.555)]],
    )
    return a


def suv():
    a = ontwerp(
        4.38,
        1.86,
        1.66,
        2.64,
        0.348,
        zij=[
            (1.70, 0.235),
            (2.00, 0.25),
            (2.135, 0.32),
            (2.175, 0.44),
            (2.19, 0.58),
            (2.18, 0.70),
            (2.145, 0.79),
            (2.07, 0.86),
            (1.85, 0.925),
            (1.55, 0.97),
            (1.27, 1.005),
            (1.05, 1.03),
            (0.5, 1.055),
            (-0.3, 1.075),
            (-1.3, 1.10),
            (-1.86, 1.095),
            (-2.06, 1.055),
            (-2.135, 0.98),
            (-2.165, 0.86),
            (-2.19, 0.70),
            (-2.19, 0.56),
            (-2.155, 0.42),
            (-2.06, 0.315),
            (-1.85, 0.26),
            (-1.4, 0.24),
            (0, 0.235),
        ],
        plat=[
            (2.19, 0),
            (2.172, 0.34),
            (2.12, 0.57),
            (2.03, 0.735),
            (1.88, 0.845),
            (1.63, 0.905),
            (1.28, 0.927),
            (0, 0.93),
            (-1.3, 0.928),
            (-1.72, 0.915),
            (-1.97, 0.868),
            (-2.09, 0.78),
            (-2.155, 0.61),
            (-2.185, 0.34),
            (-2.19, 0),
        ],
        voor=[
            (0, 0.10),
            (0.66, 0.15),
            (0.83, 0.21),
            (0.888, 0.31),
            (0.913, 0.43),
            (0.910, 0.56),
            (0.920, 0.68),
            (0.934, 0.78),
            (0.924, 0.87),
            (0.900, 0.95),
            (0.858, 1.03),
            (0.785, 1.085),
            (0.63, 1.12),
            (0, 1.15),
        ],
        kzij=[
            (1.18, 0.96),
            (1.05, 1.08),
            (0.87, 1.23),
            (0.65, 1.40),
            (0.44, 1.535),
            (0.20, 1.605),
            (-0.25, 1.642),
            (-0.85, 1.638),
            (-1.35, 1.605),
            (-1.65, 1.555),
            (-1.80, 1.475),
            (-1.92, 1.32),
            (-2.01, 1.14),
            (-2.08, 0.96),
            (-1.6, 0.8),
            (0, 0.72),
            (0.85, 0.78),
        ],
        kplat=[
            (1.18, 0),
            (1.145, 0.34),
            (1.06, 0.58),
            (0.91, 0.715),
            (0.62, 0.785),
            (0, 0.812),
            (-0.9, 0.808),
            (-1.45, 0.785),
            (-1.77, 0.735),
            (-1.95, 0.63),
            (-2.05, 0.43),
            (-2.075, 0),
        ],
        kvoor=[
            (0, 0.62),
            (0.77, 0.63),
            (0.848, 0.74),
            (0.848, 0.97),
            (0.820, 1.08),
            (0.775, 1.20),
            (0.727, 1.33),
            (0.675, 1.46),
            (0.612, 1.56),
            (0.495, 1.615),
            (0.30, 1.648),
            (0, 1.658),
        ],
        gordel=[(-2.19, 1.085), (-1.3, 1.10), (-0.3, 1.075), (0.5, 1.055), (1.05, 1.03), (1.27, 1.005), (2.19, 0.82)],
        xc=-1.70,
        stijl=[(-0.17, 0.08), (-1.13, 0.06)],
        stoel=[(-0.03, 1), (-0.94, 1)],
        vr=(1.15, 1.04, 0.40, 1.53),
        ar=(-2.02, 1.16, -1.62, 1.50, 0.15),
        kop=[
            (0.50, 0.755, 0.785),
            (0.66, 0.735, 0.812),
            (0.88, 0.732, 0.838),
            (1.06, 0.758, 0.858),
            (1.20, 0.815, 0.868),
        ],
        achter=[(0.42, 0.89, 0.985), (0.66, 0.875, 1.015), (0.90, 0.885, 1.035), (1.08, 0.925, 1.035)],
        naad=[
            [(1.01, 1.02), (1.015, 0.87), (0.975, 0.62), (0.92, 0.42), (0.89, 0.345)],
            [(-0.125, 1.065), (-0.145, 0.78), (-0.15, 0.345)],
            [(-1.105, 1.088), (-1.105, 0.95), (-1.03, 0.77), (-0.935, 0.57), (-0.90, 0.345)],
            [(0.89, 0.345), (-0.90, 0.345)],
            [(1.75, 0.94), (1.40, 0.985), (1.04, 1.02)],
            [(-1.80, 1.085), (-1.85, 0.91), (-1.93, 0.82)],
        ],
        greep=[(0.01, 0.955), (-0.95, 0.972)],
        klep=(-1.55, 0.90),
        grille=[
            (1, [(0, 0.545), (0.54, 0.545), (0.62, 0.51), (0.58, 0.375), (0.47, 0.345), (0, 0.345)]),
            (0, [(0.70, 0.56), (0.845, 0.57), (0.835, 0.43), (0.735, 0.405)]),
            (1, [(0, 0.800), (0.46, 0.802), (0.50, 0.775), (0.43, 0.660), (0, 0.648)]),
        ],
        mist=[(0.785, 0.48, 0.032)],
        plaat=(0.598, 0.755),
        kapnaad=[(0, 0.872), (0.44, 0.872), (0.68, 0.878), (0.82, 0.91)],
        anaad=[[(0.635, 1.13), (0.64, 0.92), (0.615, 0.70), (0.57, 0.615), (0, 0.605)], [(0.615, 0.70), (0.86, 0.70)]],
        refl=(0.72, 0.485),
        bnaad=[([(2.03, 0.67), (1.76, 0.755), (1.36, 0.785), (1.08, 0.785)], 0.007)],
        velg=(5, 0.105, 0.070, False),
        rail=[[(0.05, 0.605), (-1.52, 0.575)]],
    )
    a.bek = (0.335, 0.062)
    a.lampr = 1.1
    return a


def bus():
    a = ontwerp(
        4.86,
        1.93,
        1.95,
        2.98,
        0.335,
        dx=0.05,
        zij=[
            (1.98, 0.215),
            (2.24, 0.23),
            (2.37, 0.30),
            (2.415, 0.42),
            (2.43, 0.56),
            (2.42, 0.70),
            (2.385, 0.82),
            (2.31, 0.905),
            (2.18, 0.96),
            (1.98, 1.005),
            (1.70, 1.045),
            (1.2, 1.07),
            (0, 1.08),
            (-1.5, 1.09),
            (-2.30, 1.09),
            (-2.41, 1.05),
            (-2.43, 0.90),
            (-2.43, 0.60),
            (-2.415, 0.42),
            (-2.34, 0.30),
            (-2.15, 0.24),
            (-1.5, 0.22),
            (0, 0.21),
        ],
        plat=[
            (2.43, 0),
            (2.41, 0.36),
            (2.355, 0.62),
            (2.25, 0.79),
            (2.08, 0.895),
            (1.80, 0.95),
            (1.4, 0.965),
            (0, 0.965),
            (-1.5, 0.965),
            (-2.10, 0.962),
            (-2.32, 0.945),
            (-2.405, 0.885),
            (-2.428, 0.70),
            (-2.43, 0),
        ],
        voor=[
            (0, 0.08),
            (0.72, 0.13),
            (0.88, 0.19),
            (0.930, 0.29),
            (0.950, 0.42),
            (0.947, 0.56),
            (0.956, 0.70),
            (0.966, 0.80),
            (0.960, 0.90),
            (0.945, 1.0),
            (0.915, 1.08),
            (0.84, 1.14),
            (0.66, 1.17),
            (0, 1.19),
        ],
        kzij=[
            (1.98, 0.94),
            (1.80, 1.10),
            (1.58, 1.31),
            (1.36, 1.53),
            (1.15, 1.74),
            (0.98, 1.855),
            (0.72, 1.915),
            (0.2, 1.94),
            (-1.0, 1.942),
            (-1.95, 1.93),
            (-2.24, 1.90),
            (-2.36, 1.83),
            (-2.405, 1.60),
            (-2.42, 1.2),
            (-2.42, 0.9),
            (-1.8, 0.7),
            (0, 0.6),
            (1.6, 0.75),
        ],
        kplat=[
            (1.98, 0),
            (1.945, 0.36),
            (1.85, 0.64),
            (1.70, 0.80),
            (1.42, 0.882),
            (0.8, 0.922),
            (0, 0.932),
            (-1.5, 0.930),
            (-2.08, 0.918),
            (-2.30, 0.885),
            (-2.39, 0.79),
            (-2.415, 0.55),
            (-2.42, 0),
        ],
        kvoor=[
            (0, 0.55),
            (0.86, 0.56),
            (0.955, 0.68),
            (0.958, 1.0),
            (0.945, 1.16),
            (0.920, 1.34),
            (0.888, 1.52),
            (0.848, 1.69),
            (0.785, 1.83),
            (0.655, 1.905),
            (0.40, 1.938),
            (0, 1.948),
        ],
        gordel=[(-2.43, 1.09), (-1.5, 1.09), (0, 1.08), (1.2, 1.07), (1.70, 1.045), (1.98, 1.005), (2.43, 0.88)],
        xc=0.50,
        stijl=[],
        stoel=[(0.62, 1)],
        vr=(1.95, 1.045, 1.02, 1.80),
        ar=(-2.42, 1.16, -2.2, 1.70, 0.20),
        kop=[(0.60, 0.80, 0.835), (0.76, 0.785, 0.875), (0.96, 0.79, 0.925), (1.14, 0.83, 0.965), (1.26, 0.90, 0.975)],
        achter=[(0.905, 0.82, 1.30), (0.94, 0.81, 1.33), (1.02, 0.81, 1.33), (1.06, 0.82, 1.30)],
        naad=[
            [(1.62, 1.05), (1.63, 0.90), (1.60, 0.62), (1.0 + 0.02, 0.62), (1.0, 0.36), (0.98, 0.29)],
            [(0.42, 1.80), (0.39, 1.05), (0.38, 0.29)],
            [(0.98, 0.29), (0.38, 0.29)],
            [(-0.78, 1.82), (-0.80, 1.05), (-0.80, 0.29)],
            [(0.38, 1.82), (-0.78, 1.82)],
            [(0.38, 0.29), (-0.80, 0.29)],
        ],
        greep=[(0.52, 0.94), (0.20, 0.94)],
        klep=(1.12, 0.80),
        grille=[
            (1, [(0, 0.50), (0.60, 0.50), (0.68, 0.46), (0.64, 0.325), (0.52, 0.295), (0, 0.295)]),
            (0, [(0.76, 0.51), (0.88, 0.515), (0.87, 0.40), (0.79, 0.375)]),
            (2, [(0, 0.83), (0.50, 0.832), (0.55, 0.805), (0.49, 0.705), (0, 0.695)]),
        ],
        mist=[(0.82, 0.45, 0.030)],
        plaat=(0.60, 0.72),
        kapnaad=[(0, 0.925), (0.48, 0.925), (0.74, 0.93), (0.88, 0.97)],
        anaad=[[(0, 1.86), (0, 0.46)], [(0.86, 1.86), (0.89, 1.2), (0.88, 0.46), (0, 0.455)]],
        refl=(0.78, 0.405),
        bnaad=[([(2.27, 0.70), (2.12, 0.78), (1.90, 0.83)], 0.007)],
        velg=(8, 0.060, 0.050, False),
    )
    a.dubbel = True
    a.extra = [([(-0.80, 1.035), (-2.05, 1.035)], 0.020)]
    a.stijl_a = 0.085
    a.bek = (0.285, 0.010)
    a.xs = 0.05
    return a


def anders(a, fx=1.0, fy=1.0, fz=1.0, z0=0.3, dx=0.0, **k):
    """Een nieuw ontwerp uit een bestaand: alle lijnen in de lengte, breedte en hoogte (boven z0) gerekt, k vervangt lijnen."""
    x, y = (lambda v: v * fx + dx), (lambda v: v * fy)
    z = lambda v: z0 + (v - z0) * fz if v > z0 else v
    xz, xy, yz = ([lambda P, f=f, g=g: [(f(p), g(q)) for p, q in P] for f, g in ((x, z), (x, y), (y, z))])[:]
    n = dict(
        zij=xz(a.zij), kzij=xz(a.kzij), gordel=xz(a.gordel), greep=xz(a.greep), naad=[xz(P) for P in a.naad],
        plat=xy(a.plat), kplat=xy(a.kplat), rail=[xy(P) for P in a.rail], bnaad=[(xy(P), w) for P, w in a.bnaad],
        voor=yz(a.voor), kvoor=yz(a.kvoor), kapnaad=yz(a.kapnaad), anaad=[yz(P) for P in a.anaad],
        grille=[(s, yz(P)) for s, P in a.grille], mist=[(y(p), z(q), r) for p, q, r in a.mist],
        kop=[(y(p), z(q), z(r)) for p, q, r in a.kop], achter=[(y(p), z(q), z(r)) for p, q, r in a.achter],
        extra=[(xz(P), w) for P, w in a.extra], stijl=[(x(p), w) for p, w in a.stijl], stoel=[(x(p), q) for p, q in a.stoel],
        vr=(x(a.vr[0]), z(a.vr[1]), x(a.vr[2]), z(a.vr[3])), ar=(x(a.ar[0]), z(a.ar[1]), x(a.ar[2]), z(a.ar[3]), a.ar[4]),
        klep=(x(a.klep[0]), z(a.klep[1])), plaat=tuple(map(z, a.plaat)), refl=(y(a.refl[0]), z(a.refl[1])),
        xc=x(a.xc), xs=a.xs, velg=a.velg, bek=(z(a.bek[0]), a.bek[1]), lampr=a.lampr, dubbel=a.dubbel, stijl_a=a.stijl_a,
        r=a.r, dx=(a.wx[0] + a.wx[1]) / 2 * fx + dx,
    )  # fmt: skip
    n.update(k)
    return ontwerp(a.L * fx, a.W * fy, z(a.H), a.wb * fx, **n)


def klein():
    """stadsauto: kort en smal, rechte achterkant"""
    a = hatch()
    return anders(
        a, 0.885, 0.93, 1.02, r=0.295,
        kzij=[
            (1.06, 0.87), (0.94, 0.99), (0.75, 1.15), (0.55, 1.31), (0.36, 1.43), (0.14, 1.49), (-0.25, 1.51),
            (-0.75, 1.505), (-1.18, 1.475), (-1.42, 1.435), (-1.54, 1.37), (-1.62, 1.22), (-1.69, 1.04), (-1.73, 0.87),
            (-1.35, 0.7), (0, 0.65), (0.75, 0.7),
        ],
        ar=(-1.70, 1.05, -1.53, 1.38, 0.15), xc=-1.36, klep=(-1.46, 0.81), velg=(7, 0.055, 0.050, False),
        kop=[(0.42, 0.67, 0.70), (0.52, 0.63, 0.75), (0.66, 0.62, 0.79), (0.82, 0.66, 0.815), (0.95, 0.735, 0.82)],
        achter=[(0.60, 0.72, 0.98), (0.70, 0.71, 1.01), (0.80, 0.72, 1.01), (0.90, 0.76, 0.99)],
    )  # fmt: skip


def midden():
    """gewone middenklasser: iets langer en breder dan de hatchback, vlakkere neus"""
    a = hatch()
    return anders(
        a, 1.055, 1.02, 0.985, r=0.320, velg=(5, 0.060, 0.050, True),
        grille=[
            (2, [(0, 0.455), (0.60, 0.455), (0.66, 0.42), (0.62, 0.33), (0.50, 0.300), (0, 0.300)]),
            (0, [(0.70, 0.470), (0.80, 0.474), (0.79, 0.375), (0.72, 0.355)]),
            (1, [(0, 0.690), (0.47, 0.694), (0.49, 0.675), (0.46, 0.600), (0, 0.590)]),
        ],
        kop=[(0.48, 0.625, 0.700), (0.62, 0.615, 0.720), (0.80, 0.62, 0.738), (1.00, 0.655, 0.752), (1.14, 0.70, 0.758)],
        achter=[(0.42, 0.80, 0.885), (0.62, 0.77, 0.905), (0.84, 0.76, 0.915), (1.04, 0.79, 0.915)],
    )  # fmt: skip


def sedan():
    """vierdeurs met een losse kofferbak"""
    a = break_()
    return anders(
        a, 0.99, 0.99, 0.985,
        zij=[
            (1.83, 0.18), (2.12, 0.195), (2.24, 0.26), (2.28, 0.37), (2.29, 0.49), (2.275, 0.59), (2.24, 0.665), (2.16, 0.72),
            (1.93, 0.78), (1.63, 0.83), (1.35, 0.88), (1.13, 0.91), (0.5, 0.94), (-0.3, 0.965), (-1.3, 1.0), (-1.75, 1.03),
            (-2.08, 1.035), (-2.22, 1.0), (-2.265, 0.90), (-2.285, 0.76), (-2.29, 0.61), (-2.29, 0.48), (-2.26, 0.35),
            (-2.17, 0.255), (-1.98, 0.21), (-1.5, 0.19), (0, 0.18),
        ],
        kzij=[
            (1.26, 0.85), (1.11, 0.97), (0.91, 1.105), (0.67, 1.25), (0.45, 1.36), (0.21, 1.415), (-0.25, 1.44),
            (-0.7, 1.43), (-1.02, 1.385), (-1.30, 1.29), (-1.58, 1.16), (-1.84, 1.03), (-1.95, 0.88), (-1.6, 0.7),
            (0, 0.62), (0.9, 0.68),
        ],
        kplat=[
            (1.26, 0), (1.22, 0.33), (1.13, 0.565), (0.97, 0.70), (0.67, 0.76), (0, 0.785), (-0.8, 0.775), (-1.3, 0.735),
            (-1.62, 0.67), (-1.82, 0.56), (-1.92, 0.38), (-1.95, 0),
        ],
        gordel=[(-2.29, 1.02), (-1.75, 1.03), (-1.3, 1.0), (-0.3, 0.965), (0.5, 0.94), (1.13, 0.91), (1.35, 0.88), (2.29, 0.69)],
        naad=[
            [(1.09, 0.90), (1.095, 0.765), (1.06, 0.54), (1.01, 0.35), (0.975, 0.275)],
            [(-0.145, 0.95), (-0.165, 0.69), (-0.17, 0.275)],
            [(-1.17, 0.985), (-1.18, 0.84), (-1.11, 0.68), (-1.03, 0.50), (-0.99, 0.275)],
            [(0.975, 0.275), (-0.99, 0.275)],
            [(1.83, 0.78), (1.49, 0.845), (1.12, 0.90)],
            [(-1.86, 1.025), (-2.05, 1.0), (-2.15, 0.90)],
        ],
        xc=-1.50, xs=0.55, stijl=[(-0.19, 0.075), (-1.12, 0.05)], stoel=[(-0.05, 1), (-0.98, 1)],
        ar=(-1.80, 1.05, -1.20, 1.33, 0.13), klep=(-1.86, 0.84), rail=[], velg=(10, 0.040, 0.040, False),
        achter=[(0.50, 0.80, 0.905), (0.68, 0.78, 0.93), (0.90, 0.785, 0.945), (1.10, 0.82, 0.945)],
        anaad=[[(0.60, 1.01), (0.62, 0.86), (0.60, 0.72), (0.55, 0.69), (0, 0.685)], [(0.60, 0.58), (0.83, 0.58)]],
    )  # fmt: skip


def bestel():
    """kleine bestelwagen"""
    a = bus()
    return anders(
        a, 0.905, 0.945, 0.915, r=0.315, velg=(5, 0.085, 0.060, False),
        kop=[(0.52, 0.72, 0.755), (0.70, 0.70, 0.79), (0.90, 0.70, 0.825), (1.06, 0.735, 0.85), (1.18, 0.80, 0.86)],
        grille=[
            (1, [(0, 0.48), (0.55, 0.48), (0.63, 0.44), (0.59, 0.325), (0.48, 0.295), (0, 0.295)]),
            (2, [(0, 0.765), (0.42, 0.768), (0.46, 0.745), (0.42, 0.675), (0, 0.665)]),
        ],
    )  # fmt: skip


def lijf(a, V, F, doel, ns):
    W, T = dun(V, F, doel)
    R = a.r + 0.046
    for _ in range(3):
        g = mc(a.G, ((W - a.o) / a.h).T, order=1, mode="nearest")
        W -= a.gr(W) * g[:, None] * 0.8
    W, T = snij(W, T, a, ns)
    P = W[T]
    n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
    ar = np.linalg.norm(n, axis=1)
    k = ar > 1e-8
    T, P, n = T[k], P[k], n[k] / ar[k][:, None]

    def gr(G, p, e=0.016):
        return (lambda n: n / (np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9))(
            np.stack(
                [
                    mc(G, ((p + d - a.o) / a.h).T, order=1, mode="nearest")
                    - mc(G, ((p - d - a.o) / a.h).T, order=1, mode="nearest")
                    for d in np.eye(3) * e
                ],
                -1,
            )
        )

    m = np.clip((W[:, 2] - np.interp(W[:, 0], *zip(*a.gordel))) / 0.05, 0, 1)[:, None]
    N = gr(a.G1, W) * (1 - m) + gr(a.G2, W) * m
    N /= np.linalg.norm(N, axis=1)[:, None] + 1e-9
    c = P.mean(1)
    ln = N[T].mean(1)
    ln /= np.linalg.norm(ln, axis=1)[:, None] + 1e-9
    qv = np.min(
        [
            np.abs(np.hypot(P[:, :, 0] - xw, P[:, :, 2] - a.r) - R).max(1) + 9 * (np.abs(P[:, :, 1]).max(1) < 0.519)
            for xw in a.wx
        ],
        0,
    )
    radiaal = np.max(
        [
            -((c[:, 0] - xw) * n[:, 0] + (c[:, 2] - a.r) * n[:, 2]) / (np.hypot(c[:, 0] - xw, c[:, 2] - a.r) + 1e-6)
            - 9 * (np.abs(c[:, 0] - xw) > R * 1.02)
            for xw in a.wx
        ],
        0,
    )
    kast = ((qv < 0.03) & (radiaal > 0.80)) | (np.ptp(np.abs(P[:, :, 1]), axis=1) < 0.002) & (
        np.abs(np.abs(c[:, 1]) - 0.52) < 0.003
    )
    onder = (n[:, 2] < -0.75) & (c[:, 2] < 0.36) & ~kast
    T, P, n, c, ln, kast = (v[~onder] for v in (T, P, n, c, ln, kast))
    ax, ay, az = np.abs(ln[:, 0]), np.abs(ln[:, 1]), ln[:, 2]
    code = np.where(
        ay > np.maximum(ax * 1.02, az * 0.98), 10, np.where((ax > az * 1.0), np.where(ln[:, 0] > 0, 12, 13), 11)
    )
    code[(az < -0.5) & (code == 11)] = 0
    code[kast] = 0
    return W, N, T, code


def wielen(a, ns, vol):
    V = []
    N = []
    U = []
    K = []
    I = []
    y0 = np.interp(np.abs(a.wx[1]), *a.br)
    t = np.linspace(0, 2 * np.pi, ns + 1)

    def v(p, n, u=(0, 0), k=0):
        V.append(p)
        N.append(n)
        U.append(u)
        K.append(k)
        return len(V) - 1

    for xw in a.wx:
        for sg in (1, -1):
            yo = sg * (y0 - 0.012)
            c = np.array([xw, yo, a.r])
            R = a.r
            ring = lambda rr, dy, nz, k, uv: [
                v(
                    c + [rr * math.cos(h), sg * dy, rr * math.sin(h)],
                    (lambda q: q / np.linalg.norm(q))(
                        np.array([math.cos(h) * (1 - nz), sg * nz, math.sin(h) * (1 - nz)])
                    ),
                    (0.5 + 0.5 * uv * math.cos(h), 0.5 - 0.5 * uv * math.sin(h)),
                    k,
                )
                for h in t
            ]

            def band(A, B):
                for i in range(ns):
                    q = ((A[i], A[i + 1], B[i + 1]), (A[i], B[i + 1], B[i]))
                    I.extend([p if sg < 0 else p[::-1] for p in q])

            band(ring(R, -0.20, 0.0, 0, 1), ring(R, -0.030, 0.0, 0, 1))
            if vol:
                band(ring(R, -0.030, 0.15, 14, 0.985), ring(R * 0.955, 0.0, 0.75, 14, 0.955))
                band(ring(R * 0.955, 0.0, 0.9, 14, 0.955), ring(R * 0.70, -0.004, 0.98, 14, 0.70))
                A = ring(R * 0.70, -0.004, 0.98, 14, 0.70)
                B = ring(R * 0.62, -0.022, 0.98, 14, 0.62)
                band(A, B)
                A = ring(R * 0.62, -0.022, 0.99, 14, 0.62)
                m = v(c + [0, -sg * 0.012, 0], np.array([0, sg, 0.0]), (0.5, 0.5), 14)
            else:
                A = ring(R, -0.030, 0.99, 14, 0.985)
                m = v(c + [0, -sg * 0.022, 0], np.array([0, sg, 0.0]), (0.5, 0.5), 14)
            for i in range(ns):
                p = (A[i], A[i + 1], m)
                I.append(p if sg < 0 else p[::-1])
    return map(np.array, (V, N, U, K, I))


def spiegel(a, x, z, vol):  # afgeronde spiegelkap
    if not vol:
        return None
    import itertools

    V = []
    N = []
    K = []
    I = []
    yb = np.interp(abs(x), *a.br)
    for sg in (1, -1):
        c = np.array([x, sg * (yb + 0.075), z])
        r = np.array([0.060, 0.105, 0.066])
        o = len(V)
        nu, nv = 10, 6
        s = lambda v, e: np.sign(v) * abs(v) ** (2 / e)
        for j in range(nv + 1):
            for i in range(nu + 1):
                h, b = 2 * np.pi * i / nu, -np.pi / 2 + np.pi * j / nv
                p = np.array(
                    [
                        s(math.cos(h), 2.7) * s(math.cos(b), 2.7),
                        s(math.sin(h), 2.7) * s(math.cos(b), 2.7),
                        s(math.sin(b), 2.7),
                    ]
                )
                V.append(c + p * r)
                q = p / r
                N.append(q / np.linalg.norm(q))
                K.append(1 if p[0] > -0.75 else 2)
        for j in range(nv):
            for i in range(nu):
                q = o + j * (nu + 1) + i
                I += [(q, q + 1, q + nu + 2), (q, q + nu + 2, q + nu + 1)]
        o = len(V)
        A = np.array([x + 0.01, sg * (yb - 0.10), z - 0.075])
        B = np.array([x + 0.005, sg * (yb + 0.03), z - 0.035])
        for p in (A, B):
            for d in ((0.03, 0, -0.012), (-0.03, 0, -0.012), (-0.03, 0, 0.012), (0.03, 0, 0.012)):
                V.append(p + d)
                N.append((d[0] * 20, 0, d[2] * 60))
                K.append(0)
        for i in range(4):
            j = (i + 1) % 4
            I += [(o + i, o + j, o + 4 + j), (o + i, o + 4 + j, o + 4 + i)]
    N = np.array(N, float)
    N /= np.linalg.norm(N, axis=1)[:, None] + 1e-9
    return np.array(V), N, np.array(K), np.array(I)


def maak():
    uit = {}
    A = np.zeros((2048, 4096, 4), np.uint8)
    SP = ((0.74, 1.03), (0.88, 1.02), (0.80, 1.13), (1.42, 1.20)) + (
        (0.66, 1.04),
        (0.78, 1.02),
        (0.87, 1.01),
        (1.28, 1.13),
    )
    for i, fn in enumerate((hatch, break_, suv, bus, klein, midden, sedan, bestel)):
        a = fn()
        V, F = vorm(a)
        t, _ = teken(a)
        y, x = i // 2 % 2, i % 2 + i // 4 * 2
        A[y * 1024 : y * 1024 + 1024, x * 1024 : x * 1024 + 1024] = np.round(np.clip(t, 0, 1) * 255)
        for lod, (n, ns) in enumerate(((1900, 20), (640, 12), (200, 7))):
            W, N, T, code = lijf(a, V, F, n, (36, 20, 12)[lod])
            v, m_, u, k, I = wielen(a, ns, lod == 0)
            R = []
            J = []
            for cd in np.unique(code):  # hoekpunten splitsen per kant van de tekening
                q = T[code == cd]
                g, j = np.unique(q, return_inverse=True)
                J.append(j.reshape(-1, 3) + sum(len(r) for r in R))
                R.append(np.c_[W[g], N[g], np.full((len(g), 1), cd), np.zeros((len(g), 2))])
            J.append(I + sum(len(r) for r in R))
            R.append(np.c_[v, m_, k, u])
            s = spiegel(a, *SP[i], lod == 0)
            if s:
                J.append(s[3] + sum(len(r) for r in R))
                R.append(np.c_[s[0], s[1], s[2], np.zeros((len(s[0]), 2))])
            uit[f"auto{i}_{lod}"] = (np.vstack(R), np.vstack(J))
            print(f"auto{i}_{lod}", len(uit[f"auto{i}_{lod}"][1]), end="  ")
        print()
    pickle.dump(uit, open(OUT + "auto2.pkl", "wb"))
    cv2.imwrite(OUT + "auto2.png", A[..., [2, 1, 0, 3]])
    return uit, A


if __name__ == "__main__":
    maak()
