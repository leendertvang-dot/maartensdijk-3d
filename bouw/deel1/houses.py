"""De twee boerderijen en omliggende bebouwing. Maten uit 3D BAG / BGT, detaillering zelf ontworpen."""

import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from paden import *
import numpy as np, math
from shapely.geometry import Polygon, box, LineString, Point
from shapely.ops import unary_union
from shapely import make_valid
import mapbox_earcut as me
from lib import *


def tri(poly):
    out = []
    for q in ([poly] if poly.geom_type == "Polygon" else [g for g in poly.geoms if g.geom_type == "Polygon"]):
        co = np.array(q.exterior.coords)[:-1]
        r = [len(co)]
        for h in q.interiors:
            co = np.vstack([co, np.array(h.coords)[:-1]])
            r.append(len(co))
        t = me.triangulate_float64(co, np.array(r, np.uint32)).reshape(-1, 3).astype(int)
        a = co[t]
        s = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0])
        t[s < 0] = t[s < 0][:, ::-1]
        t = t[np.abs(s) > 1e-7]
        out.append((co, t))
    return out


class Frame:
    """wandvlak: punt(a,z,d) = O + a*A + z*Z + d*N  (N naar buiten)"""

    def __init__(s, O, A, N):
        s.O, s.A, s.N = [np.array(x, float) for x in (O, A, N)]
        s.Z = np.array([0, 0, 1.0])
        s.fl = np.dot(np.cross(s.A, s.Z), s.N) < 0

    def p(s, a, z, d=0):
        return s.O + s.A * a + s.Z * z + s.N * d

    def poly(s, mb, m, g, d=0.0, uvo=(0, 0)):
        for co, t in tri(g):
            for x in t:
                pts = [s.p(*co[i], d) for i in x]
                uv = [(co[i][0] + uvo[0], co[i][1] + uvo[1]) for i in x]
                if s.fl:
                    pts = pts[::-1]
                    uv = uv[::-1]
                mb.face(m, pts, uv)

    def rim(s, mb, m, g, d0, d1, holes=True, outer=True):
        """randvlakken tussen diepte d0 (achter) en d1 (voor)"""
        for q in ([g] if g.geom_type == "Polygon" else list(g.geoms)):
            rs = ([(q.exterior, 1)] if outer else []) + ([(h, -1) for h in q.interiors] if holes else [])
            for r, _ in rs:
                c = np.array(r.coords)
                L = 0
                ccw = r.is_ccw
                for i in range(len(c) - 1):
                    a, b = c[i], c[i + 1]
                    l = np.linalg.norm(b - a)
                    pts = [s.p(*a, d0), s.p(*b, d0), s.p(*b, d1), s.p(*a, d1)]
                    uv = [(L, d0), (L + l, d0), (L + l, d1), (L, d1)]
                    L += l
                    out = (ccw and r is q.exterior) or (not ccw and r is not q.exterior)
                    f = not out
                    if s.fl:
                        f = not f
                    if f:
                        pts = pts[::-1]
                        uv = uv[::-1]
                    mb.face(m, pts, uv)

    def slab(s, mb, m, g, d0, d1, back=False):
        s.poly(mb, m, g, d1)
        s.rim(mb, m, g, d0, d1)
        if back:
            s.poly(mb, m, g, d0)

    def bar(s, mb, m, a0, a1, z0, z1, d0, d1):
        s.slab(mb, m, box(a0, z0, a1, z1), d0, d1)


def arch(a0, a1, z0, zs, h, n=14):
    """opening met getoogde bovenkant"""
    c = (a0 + a1) / 2
    w = (a1 - a0) / 2
    t = np.linspace(0, np.pi, n)
    return Polygon([(a0, z0), (a1, z0)] + [(c + w * np.cos(x), zs + h * np.sin(x)) for x in t])


def window(
    fr,
    mb,
    g,
    cols=2,
    rows=(0.62,),
    depth=0.13,
    frame="kozijn",
    sash="kozijn",
    glass="glas",
    sill="dorpel",
    bar=0.028,
    fw=0.07,
    reveal="steen",
    vbars=None,
    seed=0,
):
    """raam in opening g (shapely): neg, kozijn, roeden, glas"""
    a0, z0, a1, z1 = g.bounds
    W = a1 - a0
    H = z1 - z0
    if reveal:
        fr.rim(mb, reveal, Polygon(g), -depth - 0.02, 0.0) if False else _reveal(fr, mb, reveal, g, depth)
    inner = g.buffer(-fw, join_style=2)
    ring = g.difference(inner)
    fr.poly(mb, frame, ring, -depth + 0.035)
    (
        fr.rim(mb, frame, Polygon(inner.exterior), -depth - 0.03, -depth + 0.035)
        if False
        else _reveal(fr, mb, frame, inner, 0.065, base=-depth + 0.035)
    )
    # raamhout
    i2 = inner.buffer(-0.045, join_style=2)
    fr.poly(mb, sash, inner.difference(i2), -depth)
    _reveal(fr, mb, sash, i2, 0.03, base=-depth)
    for r in rows:
        z = z0 + H * r
        g2 = box(a0 + fw, z - bar * 0.9, a1 - fw, z + bar * 0.9).intersection(inner)
        fr.slab(mb, sash, g2, -depth - 0.03, -depth + 0.006)
    vb = vbars if vbars is not None else [(k / cols, 0, 1) for k in range(1, cols)]
    for f, za, zb in vb:
        a = a0 + W * f
        g2 = box(a - bar * 0.5, z0 + H * za, a + bar * 0.5, z0 + H * zb).intersection(inner)
        fr.slab(mb, sash, g2, -depth - 0.028, -depth)
    # glas met uv 0..1 voor vitrage/reflectie; seed in het gehele deel
    for co, t in tri(i2):
        for x in t:
            pts = [fr.p(*co[i], -depth - 0.022) for i in x]
            uv = [((co[i][0] - a0) / W * 0.98 + 0.01 + seed % 7, (co[i][1] - z0) / H * 0.98 + 0.01) for i in x]
            if fr.fl:
                pts = pts[::-1]
                uv = uv[::-1]
            mb.face(glass, pts, uv)
    if sill:
        fr.bar(mb, sill, a0 - 0.06, a1 + 0.06, z0 - 0.075, z0, -depth, 0.055)


def _reveal(fr, mb, m, g, depth, base=0.0):
    c = np.array(g.exterior.coords)
    ccw = g.exterior.is_ccw
    L = 0
    for i in range(len(c) - 1):
        a, b = c[i], c[i + 1]
        l = np.linalg.norm(b - a)
        pts = [fr.p(*a, base), fr.p(*b, base), fr.p(*b, base - depth), fr.p(*a, base - depth)]
        uv = [(0, L), (0, L + l), (depth, L + l), (depth, L)]
        L += l
        f = not ccw
        if fr.fl:
            f = not f
        if f:
            pts = pts[::-1]
            uv = uv[::-1]
        mb.face(m, pts, uv)


def door(fr, mb, g, mat="deur", depth=0.14, light=True, seed=1, reveal="steen"):
    a0, z0, a1, z1 = g.bounds
    _reveal(fr, mb, reveal, g, depth)
    inner = g.buffer(-0.08, join_style=2).union(box(a0 + 0.08, z0, a1 - 0.08, z0 + 0.1))
    fr.poly(mb, "kozijn", g.difference(inner), -depth + 0.04)
    H = z1 - z0
    top = z0 + H * (0.80 if light else 1)
    fr.slab(mb, mat, box(a0 + 0.08, z0 + 0.03, a1 - 0.08, top - 0.04), -depth - 0.03, -depth)
    n = 2
    for k in range(n):
        for lo, hi in ((0.08, 0.38), (0.44, 0.92)):
            w = (a1 - a0 - 0.16) / n
            x = a0 + 0.08 + w * k
            h = top - z0 - 0.05
            fr.slab(
                mb, mat, box(x + 0.07, z0 + 0.03 + h * lo, x + w - 0.07, z0 + 0.03 + h * hi), -depth, -depth + 0.014
            )
    fr.bar(mb, "messing", a1 - 0.20, a1 - 0.17, z0 + 1.0, z0 + 1.12, -depth, -depth + 0.045)
    if light:
        fr.bar(mb, "kozijn", a0 + 0.08, a1 - 0.08, top - 0.04, top + 0.02, -depth - 0.03, -depth + 0.02)
        fr.poly(mb, "glas", box(a0 + 0.1, top + 0.02, a1 - 0.1, z1 - 0.08), -depth - 0.02, uvo=(seed, 0))
    fr.bar(mb, "dorpel", a0 - 0.1, a1 + 0.1, z0 - 0.16, z0 + 0.03, -0.2, 0.32)


# ---------- dakpannen als echte geometrie ----------
PAN = np.array(
    [(0, 0.043), (0.13, 0.049), (0.26, 0.034), (0.40, 0.011), (0.58, 0), (0.77, 0.004), (0.90, 0.022), (1, 0.043)]
)


def tiles(name, poly, O, U, S, mat, coll, w=0.205, c=0.315, lift=0.018, seed=0):
    """poly in dakvlak-coordinaten (u,s). O oorsprong, U horizontaal, S hellingomhoog"""
    O, U, S = [np.array(x, float) for x in (O, U, S)]
    N = np.cross(U, S)
    if N[2] < 0:
        N = -N
    a, b, d, e = poly.bounds
    rng = np.random.default_rng(seed)
    iu = np.arange(int(np.floor(a / w)), int(np.ceil(d / w)))
    js = np.arange(int(np.floor(b / c)), int(np.ceil(e / c)))
    IU, JS = [x.ravel() for x in np.meshgrid(iu, js)]
    import shapely

    shapely.prepare(poly)
    cx = (IU + 0.5) * w
    cy = (JS + 0.5) * c
    ok = shapely.contains_xy(poly.buffer(0.07), cx, cy)
    IU, JS = IU[ok], JS[ok]
    n = len(IU)
    k = len(PAN)
    rz = rng.normal(0, 0.0035, n)
    ru = rng.normal(0, 0.0022, n)
    tl = rng.normal(0, 0.0025, n)
    u = IU[:, None] * w + PAN[None, :, 0] * w + ru[:, None]
    h = PAN[None, :, 1] + rz[:, None]
    low = JS[:, None] * c - 0.012
    hi = (JS[:, None] + 1) * c + 0.035

    def P(u, s, hh):
        return O + u[..., None] * U + s[..., None] * S + hh[..., None] * N

    A = P(u, np.broadcast_to(low, u.shape), h + lift + 0.016 + tl[:, None])
    B = P(u, np.broadcast_to(hi, u.shape), h)
    C_ = P(u, np.broadcast_to(low, u.shape), h + lift - 0.004)
    V = np.concatenate([A, B, C_], 1).reshape(-1, 3)
    st = 3 * k
    b0 = np.arange(n)[:, None] * st + np.arange(k - 1)[None]
    F1 = np.stack([b0, b0 + 1, b0 + 1 + k, b0 + k], -1).reshape(-1, 4)
    F2 = np.stack([b0 + 2 * k, b0 + 2 * k + 1, b0 + 1, b0], -1).reshape(-1, 4)
    uu = np.concatenate([u, u, u], 1)
    ss = np.concatenate(
        [
            np.broadcast_to(low + 0.03, u.shape),
            np.broadcast_to(low + c - 0.02, u.shape),
            np.broadcast_to(low + 0.02, u.shape),
        ],
        1,
    )
    F = np.vstack([F1, F2])
    if np.dot(np.cross(U, S), N) < 0:
        F = F[:, ::-1]
    return mesh_np(name, V, F, np.stack([uu.ravel(), ss.ravel()], 1), [mat], True, None, coll)


def ridge(mb, m, A, B, r=0.125, L=0.36, seg=7, lift=0.03):
    """rij nokvorsten van A naar B"""
    A, B = np.array(A, float), np.array(B, float)
    D = B - A
    T = np.linalg.norm(D)
    D /= T
    n = max(1, int(round(T / L)))
    H = np.cross(D, [0, 0, 1])
    H /= np.linalg.norm(H)
    N = np.cross(H, D)
    N = N if N[2] > 0 else -N
    for i in range(n):
        p0 = A + D * (T * i / n - 0.02)
        p1 = A + D * (T * (i + 1) / n)
        a = np.linspace(-0.12, np.pi + 0.12, seg)
        r0, r1 = r * 1.07, r * 0.96
        q0 = [p0 + H * r0 * np.cos(x) + N * (r0 * np.sin(x) * 0.85 + lift) for x in a]
        q1 = [p1 + H * r1 * np.cos(x) + N * (r1 * np.sin(x) * 0.85 + lift) for x in a]
        for j in range(seg - 1):
            mb.face(
                m,
                [q0[j], q1[j], q1[j + 1], q0[j + 1]],
                [(j * 0.05 + i, 0.0), (j * 0.05 + i, 0.3), (j * 0.05 + 0.05 + i, 0.3), (j * 0.05 + 0.05 + i, 0)],
            )
        mb.face(m, q0[::-1], [(i + 0.1, 0.1)] * seg)


def cyl(mb, m, A, B, r, seg=8, r1=None):
    A, B = np.array(A, float), np.array(B, float)
    D = (B - A) / np.linalg.norm(B - A)
    u = np.cross(D, [0, 0, 1.0] if abs(D[2]) < 0.9 else [1.0, 0, 0])
    u /= np.linalg.norm(u)
    v = np.cross(D, u)
    r1 = r if r1 is None else r1
    q = lambda C, rr: [C + rr * (np.cos(6.2832 * k / seg) * u + np.sin(6.2832 * k / seg) * v) for k in range(seg)]
    a, b = q(A, r), q(B, r1)
    for k in range(seg):
        j = (k + 1) % seg
        mb.face(m, [a[k], a[j], b[j], b[k]])
    mb.face(m, a[::-1])
    mb.face(m, b)


def chimney(mb, c, U, V, w=0.62, d=0.55, z0=8.5, z1=10.6, m="steen", vane=False):
    c = np.array(c, float)
    O = np.array([c[0], c[1], 0.0])
    W = (0, 0, 1)
    mb.box(m, O, U, V, W, (-w / 2, -d / 2, z0), (w / 2, d / 2, z1))
    mb.box(m, O, U, V, W, (-w / 2 - 0.05, -d / 2 - 0.05, z1 - 0.32), (w / 2 + 0.05, d / 2 + 0.05, z1 - 0.18))
    mb.box("dorpel", O, U, V, W, (-w / 2 - 0.07, -d / 2 - 0.07, z1), (w / 2 + 0.07, d / 2 + 0.07, z1 + 0.07))
    for k in (-1, 1):
        cyl(
            mb,
            "pot",
            O + np.array(U) * k * w * 0.22 + [0, 0, z1 + 0.05],
            O + np.array(U) * k * w * 0.22 + [0, 0, z1 + 0.36],
            0.09,
            10,
            0.075,
        )
    mb.box("lood", O, U, V, W, (-w / 2 - 0.02, -d / 2 - 0.02, z0), (w / 2 + 0.02, d / 2 + 0.02, z1 - 1.35))
    if vane:
        t = O + [0, 0, z1 + 0.07]
        cyl(mb, "smeed", t, t + [0, 0, 1.05], 0.014, 6)
        D = np.array([0.93, 0.36, 0])
        Z = np.array([0, 0, 1.0])
        fr = Frame(t + Z * 0.72, D, np.cross(D, Z))
        fr.slab(mb, "smeed", box(-0.38, -0.012, 0.38, 0.012), -0.006, 0.006, True)
        fr.slab(mb, "smeed", Polygon([(0.38, -0.05), (0.52, 0), (0.38, 0.05)]), -0.004, 0.004, True)
        fr.slab(
            mb,
            "smeed",
            Polygon([(-0.40, -0.08), (-0.28, 0), (-0.40, 0.08), (-0.52, 0.06), (-0.52, -0.06)]),
            -0.004,
            0.004,
            True,
        )


def bargeboard(fr, mb, W, ze, zr, over=0.32, d=0.42, h=0.34, pitch=0.34):
    """windveer met geschulpte onderrand, langs beide zijden van de topgevel"""
    for s in (0, 1):
        a0, a1 = (-over, W / 2) if s == 0 else (W + over, W / 2)
        sl = (zr - ze) / (W / 2)
        z0 = ze - over * sl
        dx = a1 - a0
        dz = zr - z0
        L = math.hypot(dx, dz)
        e = np.array([dx, dz]) / L
        n = np.array([-e[1], e[0]])
        n = n if n[1] < 0 else -n
        top = [np.array([a0, z0]) + e * t for t in (0, L)]
        pts = [top[1], top[0]]
        k = int(L / pitch)
        p = L / k
        for i in range(k):
            for f in np.linspace(0, 1, 9)[:-1]:
                dep = h * (0.62 + 0.38 * abs(math.sin(math.pi * f)) ** 0.75)
                pts.append(np.array([a0, z0]) + e * (p * (i + f)) + n * dep)
        pts.append(np.array([a0, z0]) + e * L + n * h * 0.62)
        g = make_valid(Polygon([tuple(x) for x in pts]))
        holes = [Point(*(np.array([a0, z0]) + e * (p * (i + 0.5)) + n * h * 0.66)).buffer(0.034, 6) for i in range(k)]
        g = g.difference(unary_union(holes))
        g = g if g.geom_type == "Polygon" else max(g.geoms, key=lambda x: x.area)
        fr.slab(mb, "windveer", g, d - 0.035, d, True)
        # dekplank
        q = Polygon(
            [tuple(top[0] - n * 0.05), tuple(top[1] - n * 0.05), tuple(top[1] + n * 0.05), tuple(top[0] + n * 0.05)]
        )
        fr.slab(mb, "windveer", q, d - 0.12, d + 0.02, True)


def finial(mb, fr, a, z, d):
    """makelaar op de nok"""
    c = fr.p(a, 0, d)
    prof = [
        (-1.15, 0.045),
        (-0.95, 0.075),
        (-0.80, 0.045),
        (-0.2, 0.045),
        (0.0, 0.07),
        (0.12, 0.095),
        (0.24, 0.05),
        (0.36, 0.035),
        (0.55, 0.075),
        (0.66, 0.055),
        (0.78, 0.022),
        (1.15, 0.006),
    ]
    fr.bar(mb, "windveer", a - 0.05, a + 0.05, z - 1.2, z + 0.02, d - 0.03, d + 0.045)
    for (za, ra), (zb, rb) in zip(prof[3:], prof[4:]):
        cyl(mb, "windveer", c + [0, 0, z + za], c + [0, 0, z + zb], ra, 10, rb)


def gutter(mb, A, B, N, m="zink", r=0.075):
    A, B, N = [np.array(x, float) for x in (A, B, N)]
    a = np.linspace(np.pi, 2 * np.pi, 7)
    D = B - A
    q0 = [A + N * (r + r * np.cos(x)) + np.array([0, 0, r * np.sin(x)]) for x in a]
    q1 = [p + D for p in q0]
    for j in range(6):
        mb.face(m, [q0[j], q0[j + 1], q1[j + 1], q1[j]])
        mb.face(
            m,
            [
                q1[j] + N * 0 - [0, 0, 0.004],
                q1[j + 1] - [0, 0, 0.004],
                q0[j + 1] - [0, 0, 0.004],
                q0[j] - [0, 0, 0.004],
            ],
        )


def farm115(M, coll):
    mb = MB()
    O = np.array([-58.2, 15.5, 0.0])
    U = np.array([0.9559, -0.2935, 0])
    V = np.array([0.2935, 0.9559, 0])
    W, D = 11.93, 24.0
    ze, zr = 3.42, 9.42
    Q = lambda u, v, z: O + U * u + V * v + np.array([0, 0, z])
    F = Frame(O, U, -V)
    B_ = Frame(O + V * D, U, V)
    L_ = Frame(O, V, -U)
    R_ = Frame(O + U * W, V, U)
    gab = Polygon([(0, 0), (W, 0), (W, ze), (W / 2, zr), (0, ze)])
    wins = [box(c - 0.55, 1.0, c + 0.55, 2.72) for c in (1.75, 4.35, 7.58, 10.18)]
    gw = arch(W / 2 - 1.02, W / 2 + 1.02, 4.55, 5.62, 0.62)
    wall = gab.difference(unary_union(wins + [gw]))
    pl = 0.58
    F.poly(mb, "steen", wall.intersection(box(-1, pl, 99, 99)))
    F.slab(mb, "plint", box(-0.03, -0.3, W + 0.03, pl), 0, 0.035)
    for i, g in enumerate(wins):
        window(F, mb, g, cols=2, rows=(0.60,), seed=i + 1)
        a0, z0, a1, z1 = g.bounds
        F.slab(
            mb,
            "rollaag",
            Polygon([(a0 - 0.10, z1), (a1 + 0.10, z1), (a1 + 0.17, z1 + 0.23), (a0 - 0.17, z1 + 0.23)]),
            0,
            0.012,
        )
        F.slab(mb, "kozijn", box(a0 + 0.5, z1 + 0.0, a1 - 0.5, z1 + 0.23), 0, 0.022)
    window(
        F,
        mb,
        gw,
        cols=3,
        rows=(0.655,),
        vbars=[(0.34, 0, 0.97), (0.66, 0, 0.97), (0.17, 0, 0.655), (0.83, 0, 0.655), (0.5, 0, 0.655)],
        seed=5,
        fw=0.08,
    )
    a0, z0, a1, z1 = gw.bounds
    rng = gw.buffer(0.23, join_style=1).difference(gw.buffer(0.0)).intersection(box(-9, 5.62, 99, 99))
    F.slab(mb, "rollaag", rng, 0, 0.012)
    # sierbanden en topje
    for z in (3.30,):
        w = box(0, z, W, z + 0.12)
        F.slab(mb, "rollaag", w, 0, 0.018)
    F.slab(mb, "kozijn", Point(W / 2, 7.75).buffer(0.27, 12).difference(Point(W / 2, 7.75).buffer(0.19, 12)), 0, 0.03)
    F.poly(mb, "donker", Point(W / 2, 7.75).buffer(0.19, 12), 0.006)
    B_.poly(mb, "steen", gab)
    # langsgevels
    lw = [box(v - 0.5, 1.0, v + 0.5, 2.45) for v in (2.2, 4.9, 7.6)]
    stal = [arch(v - 0.42, v + 0.42, 1.55, 1.75, 0.36, 10) for v in (11.2, 13.4, 15.6, 17.8)]
    dr = box(20.2, 0.02, 22.7, 2.75)
    sd = box(9.0, 0.05, 9.95, 2.35)
    for fr, s in ((L_, 0), (R_, 1)):
        op = lw + stal + [dr] + ([sd] if s else [])
        fr.poly(mb, "steen", box(0, pl, D, ze).difference(unary_union(op)))
        base = box(0, -0.3, D, pl).difference(unary_union(op))
        fr.slab(mb, "plint", base, 0, 0.03)
        for i, g in enumerate(lw):
            window(fr, mb, g, cols=2, rows=(0.6,), seed=i + 3 + s)
        for i, g in enumerate(stal):
            window(fr, mb, g, cols=3, rows=(0.4,), frame="smeed", sash="smeed", seed=2, fw=0.03, bar=0.02)
        _reveal(fr, mb, "steen", dr, 0.12)
        for k in range(2):
            x = dr.bounds[0] + k * 1.25
            fr.slab(mb, "groen", box(x + 0.02, 0.05, x + 1.23, 2.73), -0.14, -0.10)
            for j in range(9):
                fr.bar(mb, "groen", x + 0.03 + j * 0.133, x + 0.03 + j * 0.133 + 0.125, 0.06, 2.72, -0.10, -0.088)
            for z in (0.45, 2.2):
                fr.bar(mb, "kozijn", x + 0.05, x + 1.2, z, z + 0.10, -0.09, -0.07)
            fr.slab(
                mb,
                "kozijn",
                Polygon([(x + 0.05, 0.55), (x + 0.15, 0.55), (x + 1.2, 2.2), (x + 1.1, 2.2)]),
                -0.09,
                -0.072,
            )
        if s:
            door(fr, mb, sd, "groen", seed=4)
        a = 0 if s == 0 else 1
        gutter(mb, fr.p(-0.35, ze - 0.10, 0.30), fr.p(D + 0.2, ze - 0.10, 0.30), fr.N)
        fr.slab(mb, "windveer", box(-0.35, ze - 0.12, D + 0.2, ze + 0.05), 0.0, 0.30)
        for v in (0.12, D - 0.3):
            p = fr.p(v, 0, 0.07)
            cyl(mb, "zink", p, p + [0, 0, ze - 0.12], 0.04, 8)
            cyl(mb, "zink", p + [0, 0, ze - 0.14], fr.p(v, ze - 0.12, 0.36), 0.04, 8)
    # dak
    ov = 0.42
    sl = (zr - ze) / (W / 2)
    Ls = math.hypot(W / 2 + ov, (W / 2 + ov) * sl)
    g = box(-0.40, 0, D + 0.25, Ls)
    c = 1 / math.sqrt(1 + sl * sl)
    sn = sl * c
    dl = box(4.7, 1.45, 9.5, 3.55)
    drr = box(1.5, 1.35, 5.1, 3.35)
    tiles(
        "Boerderij_115_dak_W",
        g.difference(dl),
        Q(-ov, 0, ze - ov * sl + 0.03),
        V,
        U * c + np.array([0, 0, sn]),
        M["pan_donker"],
        coll,
        seed=1,
    )
    tiles(
        "Boerderij_115_dak_O",
        g.difference(drr),
        Q(W + ov, 0, ze - ov * sl + 0.03),
        V,
        -U * c + np.array([0, 0, sn]),
        M["pan_donker"],
        coll,
        seed=2,
    )
    for s in (0, 1):
        o = Q(-ov, 0, ze - ov * sl - 0.01) if s == 0 else Q(W + ov, 0, ze - ov * sl - 0.01)
        S = (U if s == 0 else -U) * c + np.array([0, 0, sn])
        for co, t in tri(g):
            for x in t:
                mb.face("onderdak", [o + V * co[i][0] + S * co[i][1] for i in x])
    ridge(mb, "pan_donker", Q(W / 2, -0.42, zr + 0.02), Q(W / 2, D + 0.25, zr + 0.02))
    bargeboard(F, mb, W, ze + 0.03, zr + 0.05, over=0.42, d=0.42)
    finial(mb, F, W / 2, zr + 0.12, 0.40)
    # dakkapellen
    for v0, v1, zt, zb, s in ((4.75, 9.45, 5.98, 4.42, 0), (1.55, 5.05, 5.72, 4.35, 1)):
        u0 = 0.78
        fr = Frame(Q(u0, 0, 0), V, -U) if s == 0 else Frame(Q(W - u0, 0, 0), V, U)
        n = 4 if s == 0 else 3
        fr.slab(mb, "windveer", box(v0, zb - 0.35, v1, zt), -2.6, 0, True)
        dw = (v1 - v0 - 0.2) / n
        for k in range(n):
            g2 = box(v0 + 0.1 + dw * k + 0.05, zb, v0 + 0.1 + dw * (k + 1) - 0.05, zt - 0.18)
            fr.poly(mb, "kozijn", g2, 0.004)
            a0, z0, a1, z1 = g2.bounds
            i2 = g2.buffer(-0.06, join_style=2)
            a = a1 - a0
            for co, t in tri(i2):
                for x in t:
                    pts = [fr.p(*co[i], 0.012) for i in x]
                    uv = [((co[i][0] - a0) / a + k, (co[i][1] - z0) / (z1 - z0)) for i in x]
                    if fr.fl:
                        pts = pts[::-1]
                        uv = uv[::-1]
                    mb.face("glas", pts, uv)
            fr.bar(mb, "kozijn", a0 + a / 2 - 0.02, a0 + a / 2 + 0.02, z0, z1, 0, 0.03)
        fr.slab(mb, "windveer", box(v0 - 0.18, zt - 0.02, v1 + 0.18, zt + 0.16), -3.2, 0.20, True)
        fr.slab(mb, "lood", box(v0 - 0.16, zt + 0.155, v1 + 0.16, zt + 0.175), -3.2, 0.18, True)
    chimney(mb, Q(W / 2 + 0.05, 4.2, 0), U, V, z0=8.9, z1=10.55, vane=True)
    chimney(mb, Q(W / 2, 15.5, 0), U, V, z0=8.9, z1=10.2, w=0.5)
    return mb.build("Boerderij_115", M, coll)


def farm117(M, coll):
    mb = MB()
    O = np.array([-31.6, 16.9, 0.0])
    U = np.array([0.9601, -0.2797, 0])
    V = np.array([0.2797, 0.9601, 0])
    W, D = 17.9, 7.5
    ze, zr = 4.72, 9.55
    Q = lambda u, v, z: O + U * u + V * v + np.array([0, 0, z])
    F = Frame(O, U, -V)
    L_ = Frame(O, V, -U)
    R_ = Frame(O + U * W, V, U)
    B_ = Frame(O + V * D, U, V)
    pl = 0.42
    cs = (1.75, 4.15, 6.55, 11.35, 13.75, 16.15)
    wins = [box(c - 0.56, 0.95, c + 0.56, 2.92) for c in cs]
    dr = box(W / 2 - 0.68, 0.28, W / 2 + 0.68, 3.05)
    wall = box(0, pl, W, ze).difference(unary_union(wins + [dr]))
    F.poly(mb, "stuc", wall)
    F.slab(mb, "plint_d", box(-0.03, -0.3, W + 0.03, pl).difference(dr), 0, 0.035)
    rows = (0.27, 0.53, 0.77)
    for i, g in enumerate(wins):
        window(F, mb, g, cols=3, rows=rows, seed=i + 1, reveal="stuc", frame="creme", sash="creme")
        a0, z0, a1, z1 = g.bounds
        for a in (a0 - 0.05, a1 - 0.17):
            F.slab(mb, "plint_d", box(a, z1 + 0.02, a + 0.22, z1 + 0.27), 0, 0.014)
        F.slab(mb, "stuc", box(a0 - 0.10, z1 + 0.27, a1 + 0.10, z1 + 0.33), 0, 0.05)
    door(F, mb, dr, "groen", seed=3, reveal="stuc")
    F.slab(mb, "stuc", box(W / 2 - 0.95, 3.12, W / 2 + 0.95, 3.30), 0, 0.12)
    F.slab(mb, "stuc", box(W / 2 - 1.05, 3.30, W / 2 + 1.05, 3.37), 0, 0.18)
    for s in (-1, 1):
        F.slab(mb, "stuc", box(W / 2 + s * 0.82 - 0.11, 0.3, W / 2 + s * 0.82 + 0.11, 3.12), 0, 0.05)
    sw = [box(v - 0.5, 0.95, v + 0.5, 2.92) for v in (2.0, 5.4)]
    for fr in (L_, R_):
        fr.poly(mb, "stuc", box(0, pl, D, ze).difference(unary_union(sw)))
        fr.slab(mb, "plint_d", box(-0.03, -0.3, D, pl), 0, 0.035)
        for i, g in enumerate(sw):
            window(fr, mb, g, cols=3, rows=rows, seed=i + 2, reveal="stuc", frame="creme", sash="creme")
    B_.poly(mb, "stuc", box(0, -0.3, W, ze))
    # hoekblokken
    k = 0
    z = pl
    while z < ze - 0.35:
        l = 0.42 if k % 2 else 0.27
        for fr, a in ((F, 0), (F, W - l), (L_, 0), (R_, 0)):
            fr.slab(mb, "plint_d", box(a, z, a + l, z + 0.27), 0, 0.016)
        z += 0.54 if False else 0.30 * 2
        k += 1
    # kroonlijst en dak voorhuis (schilddak)
    for fr, l in ((F, W), (L_, D), (R_, D), (B_, W)):
        fr.slab(mb, "creme", box(-0.02, ze - 0.30, l + 0.02, ze - 0.12), 0, 0.06)
        fr.slab(mb, "creme", box(-0.40, ze - 0.12, l + 0.40, ze + 0.04), 0, 0.40)
        fr.slab(mb, "zink", box(-0.42, ze + 0.04, l + 0.42, ze + 0.075), 0.10, 0.43)
    ov = 0.40
    hd = D / 2
    z0 = z0h = ze + 0.085
    r0 = 3.75
    sl = (zr - z0) / (hd + ov)
    c = 1 / math.sqrt(1 + sl * sl)
    sn = sl * c
    Lf = (hd + ov) / c
    hs = (zr - z0) / (r0 + ov)
    ch = 1 / math.sqrt(1 + hs * hs)
    sh = hs * ch
    Lh = (r0 + ov) / ch  # dakvoet rust op de goot
    f = Polygon([(-ov, 0), (W + ov, 0), (W - r0, Lf), (r0, Lf)])
    h = Polygon([(-ov, 0), (D + ov, 0), (hd, Lh)])
    tiles("Boerderij_117_dak_voor", f, Q(0, -ov, z0), U, V * c + np.array([0, 0, sn]), M["pan_oud"], coll, seed=3)
    tiles("Boerderij_117_dak_achter", f, Q(0, D + ov, z0), U, -V * c + np.array([0, 0, sn]), M["pan_oud"], coll, seed=4)
    tiles("Boerderij_117_dak_W", h, Q(-ov, 0, z0h), V, U * ch + np.array([0, 0, sh]), M["pan_oud"], coll, seed=5)
    tiles("Boerderij_117_dak_O", h, Q(W + ov, 0, z0h), V, -U * ch + np.array([0, 0, sh]), M["pan_oud"], coll, seed=6)
    under = [
        ([(-ov, -ov, z0), (W + ov, -ov, z0), (W - r0, hd, zr), (r0, hd, zr)]),
        ([(W + ov, D + ov, z0), (-ov, D + ov, z0), (r0, hd, zr), (W - r0, hd, zr)]),
        ([(-ov, D + ov, z0), (-ov, -ov, z0), (r0, hd, zr)]),
        ([(W + ov, -ov, z0), (W + ov, D + ov, z0), (W - r0, hd, zr)]),
    ]
    for q in under:
        mb.face("onderdak", [Q(a, b, z - 0.035) for a, b, z in q])
    ridge(mb, "pan_oud", Q(r0, hd, zr + 0.05), Q(W - r0, hd, zr + 0.05))
    for a, b in (
        ((-ov, -ov, z0), (r0, hd, zr)),
        ((-ov, D + ov, z0), (r0, hd, zr)),
        ((W + ov, -ov, z0), (W - r0, hd, zr)),
        ((W + ov, D + ov, z0), (W - r0, hd, zr)),
    ):
        ridge(mb, "pan_oud", Q(*a) + [0, 0, 0.05], Q(*b) + [0, 0, 0.05])
    # achterhuis
    u0, u1, um, v1 = 0.3, 13.9, 7.0, 20.9
    ea = 2.42
    zr2 = 9.45
    sw_ = (zr2 - ea) / (um - u0)
    se = (zr2 - ea) / (u1 - um)
    LL = Frame(Q(u0, D, 0), V, -U)
    RR = Frame(Q(u1, D, 0), V, U)
    BB = Frame(Q(0, v1, 0), U, V)
    Dl = v1 - D
    st = [arch(v - 0.4, v + 0.4, 1.25, 1.42, 0.32, 10) for v in (1.8, 4.2, 6.6, 9.0)]
    gd = box(10.6, 0.02, 12.6, 2.25)
    for fr in (LL, RR):
        fr.poly(mb, "stuc", box(0, pl, Dl, ea).difference(unary_union(st + [gd])))
        fr.slab(mb, "plint_d", box(0, -0.3, Dl, pl).difference(gd), 0, 0.03)
        for g in st:
            window(
                fr, mb, g, cols=3, rows=(0.4,), frame="smeed", sash="smeed", fw=0.03, bar=0.02, seed=2, reveal="stuc"
            )
        fr.slab(mb, "groen", gd, -0.12, -0.08)
        gutter(mb, fr.p(0, ea - 0.06, 0.34), fr.p(Dl + 0.2, ea - 0.06, 0.34), fr.N)
    BB.poly(mb, "stuc", Polygon([(u0, -0.3), (u1, -0.3), (u1, ea), (9.1, 7.3), (4.7, 7.0), (u0, ea)]))
    for s, (ue, sl2, sgn) in enumerate(((u0, sw_, 1), (u1, se, -1))):
        c2 = 1 / math.sqrt(1 + sl2 * sl2)
        s2 = sl2 * c2
        L2 = (abs(um - ue) + 0.40) / c2
        o = Q(ue - sgn * 0.40, 0, ea - 0.40 * sl2 + 0.05)
        S = U * sgn * c2 + np.array([0, 0, s2])
        uh = (7.15 - ea) / sl2
        Lb = (uh + 0.40) / c2
        vA = lambda z: D + ov - (z - z0) / sl  # aansluiting op achterdakvlak voorhuis
        g = Polygon(
            [(vA(ea - 0.40 * sl2 + 0.05) - 0.3, 0), (v1 + 0.25, 0), (v1 + 0.25, Lb), (17.55, L2), (vA(zr2) - 0.1, L2)]
        )
        tiles(f"Boerderij_117_schuurdak_{s}", g, o, V, S, M["pan_oud"], coll, seed=8 + s)
        for co, t in tri(g):
            for x in t:
                mb.face("onderdak", [o + V * co[i][0] + S * co[i][1] - np.array([0, 0, 0.035]) for i in x])
    ridge(mb, "pan_oud", Q(um, hd + 0.3, zr2 + 0.05), Q(um, 17.55, zr2 + 0.05))
    a, b, cc = Q(4.55, v1 + 0.25, 7.05), Q(9.2, v1 + 0.25, 7.3), Q(um, 17.55, zr2)
    mb.face("pan_oud", [b, a, cc], [(0, 0), (4.6, 0), (2.3, 4)])
    chimney(mb, Q(W - r0 - 1.1, hd, 0), U, V, z0=9.0, z1=10.75, m="steen_oud")
    chimney(mb, Q(r0 + 1.0, hd, 0), U, V, z0=9.0, z1=10.45, m="steen_oud", w=0.5)
    return mb.build("Boerderij_117", M, coll)


# ---------- overige gebouwen uit 3D BAG-dakvlakken ----------
SHIFT = {0: (0, 0), 1: (131, 81), 2: (168, -113), 3: (189, -47), 4: (282, -63), 5: (203, 349)}
PAGE = {}
for (
    t
) in "657383:0 658620:0 658623:0 659524:0 659526:0 659527:0 659528:0 659529:0 659530:0 659531:0 659532:0 659533:0 660094:0 660097:0 660098:0 660482:0 661318:1 661319:1 661320:1 661321:1 661323:1 661326:1 661327:1 661328:1 661332:1 661333:1 661334:1 662284:1 663666:2 663667:2 663668:2 663692:2 663693:2 666395:2 670955:3 671923:3 672866:3 674727:3 674979:4 675417:4 675833:4 677193:4 677755:4 677926:4 677927:4 678628:4 680656:4 681113:4 681771:5 681824:5 682229:5 682265:5 682305:5 728050:5 728700:5 729228:5 729229:5 729524:5".split():
    a, b = t.split(":")
    PAGE[a] = int(b)
ORANGE = {"661318", "659521", "677927", "661327", "671923", "658620", "680656", "661332", "677755x"}
GREENW = {"677755", "729524", "677926"}


def read_roofs():
    R = []
    for fn, fix in ((DEEL1_BRON + "/roofs.txt", 1), (DEEL1_BRON + "/roofs2.txt", 0)):
        for l in open(fn):
            l = l.strip()
            if not l:
                continue
            i, y, g, ps = l.split("|")
            dx, dy = SHIFT[PAGE[i]] if fix else (0, 0)
            P = [np.array([[float(v) for v in p.split(",")] for p in q.split()]) for q in ps.split("/")]
            R.append((i, int(y), [(p + [dx, dy, 0]) / 10 for p in P]))
    return R


def generic(M, coll, bounds=(-195, 185, -125, 115)):
    """alle overige panden: dakvlakken met overstek, gevels, ramen"""
    out = []
    for k, (i, yr, P) in enumerate(read_roofs()):
        if i in ("682229", "659528"):
            continue
        c = np.vstack(P).mean(0)
        if not (bounds[0] < c[0] < bounds[1] and bounds[2] < c[1] < bounds[3]):
            continue
        rng = np.random.default_rng(int(i))
        mb = MB()
        P = [p for p in P if len(p) >= 3]
        polys = [make_valid(Polygon(p[:, :2])).buffer(0) for p in P]
        fp = unary_union([q.buffer(0.04, join_style=2) for q in polys]).buffer(-0.04, join_style=2)
        fp = max(fp.geoms, key=lambda x: x.area) if fp.geom_type != "Polygon" else fp
        fp = fp.simplify(0.12)
        if fp.area < 6:
            continue
        barn = i in GREENW
        zmax = max(p[:, 2].max() for p in P)
        small = fp.area < 45
        wm = "damwand" if barn else ("steen", "steen_r", "steen_oud", "steen_r")[rng.integers(0, 4)]
        if yr < 1900 and not barn:
            wm = "steen_oud"
        if i in ("672866", "675417", "678628"):
            wm = "stuc"
        rm = (
            "golfplaat"
            if barn or (fp.area > 300 and i not in ("661318", "659521"))
            else (
                "pan_o_vlak"
                if i in ORANGE or i in ("661318", "659521")
                else ("pan_d_vlak", "pan_b_vlak")[rng.integers(0, 2)]
            )
        )
        ov = 0.28 if not small else 0.15
        big = fp.buffer(ov, join_style=2)
        cen = np.array(fp.centroid.coords[0])
        ring = np.array(fp.exterior.coords)[:-1]

        def pushout(x, y):
            q = Point(x, y)
            if fp.exterior.distance(q) > 0.25:
                return x, y, False
            d = np.linalg.norm(ring - [x, y], axis=1)
            j = int(d.argmin())
            if d[j] < 0.45:
                br = np.array(big.exterior.coords)
                e = br[np.linalg.norm(br - ring[j], axis=1).argmin()]
                w = ring[j] - [x, y]
                return e[0] - w[0], e[1] - w[1], True
            s = fp.exterior.project(q)
            b = np.array(fp.exterior.interpolate(s).coords[0])
            t = np.array(fp.exterior.interpolate(min(s + 0.05, fp.exterior.length)).coords[0]) - np.array(
                fp.exterior.interpolate(max(s - 0.05, 0)).coords[0]
            )
            n = np.array([t[1], -t[0]])
            n /= np.linalg.norm(n) + 1e-9
            if fp.contains(Point(*(b + n * 0.1))):
                n = -n
            return x + n[0] * ov, y + n[1] * ov, True

        for p, q in zip(P, polys):
            if q.area < 0.4:
                continue
            A = np.c_[p[:, :2], np.ones(len(p))]
            co, *_ = np.linalg.lstsq(A, p[:, 2], rcond=None)
            steep = np.hypot(co[0], co[1]) > 4
            pts = []
            for x, y, z in p:
                X, Y, m = pushout(x, y)
                zz = z + ((X - x) * co[0] + (Y - y) * co[1] if m and not steep else 0)
                pts.append((X, Y, max(zz, z - 1.2) + 0.06))
            up = np.array([co[0], co[1], co[0] ** 2 + co[1] ** 2])
            flat = np.hypot(co[0], co[1]) < 0.12
            gd = np.array([1.0, 0, 0]) if flat else np.array([-co[1], co[0], 0]) / np.hypot(co[0], co[1])
            S = np.array([0, 1.0, 0]) if flat else up / np.linalg.norm(up)
            g2 = Polygon([(a @ gd, a @ S) for a in np.array(pts)])
            if not g2.is_valid or g2.area < 0.3:
                g2 = make_valid(g2)
            base = np.array(pts)
            n = np.cross(gd, S)
            h = float(np.mean(base @ n))
            for cc, t in tri(g2) if g2.geom_type in ("Polygon", "MultiPolygon", "GeometryCollection") else []:
                for x in t:
                    a = [gd * cc[j][0] + S * cc[j][1] + n * h for j in x]
                    if np.cross(np.array(a[1]) - a[0], np.array(a[2]) - a[0])[2] < 0:
                        a = a[::-1]
                        x = x[::-1]
                    mb.face("bitumen" if flat else rm, a, [tuple(cc[j]) for j in x])
            # gevels onder elke dakrand
            m = len(p)
            for j in range(m):
                a, b = p[j], p[(j + 1) % m]
                l = np.hypot(*(b - a)[:2])
                if l < 0.06:
                    continue
                mid = Point(*((a + b) / 2)[:2])
                if fp.exterior.distance(mid) > 0.3 and abs(a[2] - b[2]) < 0.01 and q.area > 12:
                    pass
                u0 = float(a[0] * (b[0] - a[0]) + a[1] * (b[1] - a[1])) / l
                mb.face(
                    wm,
                    [(a[0], a[1], -0.4), (b[0], b[1], -0.4), (b[0], b[1], b[2]), (a[0], a[1], a[2])],
                    [(u0, -0.4), (u0 + l, -0.4), (u0 + l, b[2]), (u0, a[2])],
                )
        # schuurdeuren, en een deur in kleine bijgebouwen
        if barn or (small and fp.area > 15) or rm == "golfplaat":
            cc = ring
            ccw = fp.exterior.is_ccw
            nn = len(cc)
            E = []
            for j in range(nn):
                a, b = cc[j], cc[(j + 1) % nn]
                l = np.linalg.norm(b - a)
                if l < 1.8:
                    continue
                t = (b - a) / l
                n = np.array([t[1], -t[0]]) * (1 if ccw else -1)
                pt = Point(*((a + b) / 2 - n * 0.25))
                zz = [
                    float(np.linalg.lstsq(np.c_[p[:, :2], np.ones(len(p))], p[:, 2], rcond=None)[0] @ [pt.x, pt.y, 1])
                    for p, q in zip(P, polys)
                    if q.distance(pt) < 0.02
                ]
                E.append((l, a, t, n, max(zz) if zz else 2.4))
            if E:
                south = lambda e: -e[3][1]
                if small:
                    e = max(E, key=lambda e: south(e) + 0.05 * e[0])
                    l, a, t, n, zt = e
                    fr = Frame((*a, 0), (*t, 0), (*n, 0))
                    h = min(2.15, zt - 0.2)
                    x = l * 0.32
                    fr.slab(
                        mb,
                        "kozijn",
                        box(x - 0.55, 0.02, x + 0.55, h + 0.07).difference(box(x - 0.47, 0, x + 0.47, h)),
                        0,
                        0.05,
                    )
                    fr.slab(mb, "groen", box(x - 0.47, 0.03, x + 0.47, h), 0, 0.025)
                if small and l > 3.4:
                    x = l * 0.72
                    g = box(x - 0.45, 1.0, x + 0.45, 1.8)
                    fr.slab(mb, "kozijn", g.difference(g.buffer(-0.06, join_style=2)), 0, 0.045)
                    fr.poly(mb, "glas", g.buffer(-0.06, join_style=2), 0.012)
                if not small:
                    e = max(E, key=lambda e: 2.0 * south(e) + (1.0 if 7 < e[0] < 17 else 0) + 0.12 * e[4])
                    l, a, t, n, zt = e
                    fr = Frame((*a, 0), (*t, 0), (*n, 0))
                    w = min(4.4, l * 0.45)
                    h = min(3.6, zt - 0.5)
                    x = l * 0.5
                    fr.slab(
                        mb,
                        "kozijn",
                        box(x - w / 2 - 0.14, 0.0, x + w / 2 + 0.14, h + 0.14).difference(
                            box(x - w / 2, -0.1, x + w / 2, h)
                        ),
                        0,
                        0.07,
                    )
                    fr.slab(mb, "groen", box(x - w / 2, 0.03, x + w / 2, h), 0, 0.03)
                    fr.slab(mb, "kozijn", box(x - 0.05, 0.03, x + 0.05, h), 0, 0.05)
                    for s_ in (-1, 1):
                        x0, x1 = (x - w / 2, x - 0.05) if s_ < 0 else (x + 0.05, x + w / 2)
                        q_ = LineString(
                            [(x0 + 0.1, 0.15), (x1 - 0.1, h - 0.15)]
                            if s_ < 0
                            else [(x1 - 0.1, 0.15), (x0 + 0.1, h - 0.15)]
                        ).buffer(0.07, cap_style=2)
                        fr.slab(mb, "kozijn", q_, 0, 0.05)
                    fr.slab(mb, "kozijn", box(-0.02, 0, 0.12, max(0.5, min(zt, 3.2))), 0, 0.03) if barn else None
        # ramen en deuren langs de buitenomtrek
        if not small and not barn and fp.area < 420:
            cc = ring
            ccw = fp.exterior.is_ccw
            nn = len(cc)
            dd = False
            for j in range(nn):
                a, b = cc[j], cc[(j + 1) % nn]
                l = np.linalg.norm(b - a)
                if l < 2.4:
                    continue
                t = (b - a) / l
                n = np.array([t[1], -t[0]]) * (1 if ccw else -1)
                tops = []
                for f in (0.2, 0.5, 0.8):
                    pt = Point(*(a + (b - a) * f - n * 0.25))
                    zz = [
                        float(
                            np.linalg.lstsq(np.c_[p[:, :2], np.ones(len(p))], p[:, 2], rcond=None)[0] @ [pt.x, pt.y, 1]
                        )
                        for p, q in zip(P, polys)
                        if q.distance(pt) < 0.02
                    ]
                    tops.append(max(zz) if zz else 2.5)
                ez = min(tops)
                fr = Frame((a[0], a[1], 0), (t[0], t[1], 0), (n[0], n[1], 0))
                cnt = max(1, int(l // 2.7))
                for fl, z0 in enumerate((0.85, 3.55, 6.0)):
                    if fl == 0 and ez < 2.35:
                        continue
                    if fl and (ez if cnt > 1 else max(tops)) < z0 + 1.55:
                        continue
                    for s in range(cnt):
                        x = l * (s + 0.5) / cnt
                        w = 0.62 if fl else (0.95 if rng.random() < 0.45 else 0.6)
                        hh = 1.25 if fl else 1.45
                        if not dd and fl == 0 and l > 4 and s == cnt // 2:
                            fr.slab(mb, "deur", box(x - 0.5, 0.05, x + 0.5, 2.2), 0, 0.03)
                            fr.slab(
                                mb,
                                "kozijn",
                                box(x - 0.58, 0.05, x + 0.58, 2.3).difference(box(x - 0.5, 0, x + 0.5, 2.2)),
                                0,
                                0.05,
                            )
                            dd = True
                            continue
                        g = box(x - w, z0, x + w, z0 + hh)
                        fr.slab(mb, "kozijn", g.difference(g.buffer(-0.07, join_style=2)), 0, 0.045)
                        fr.bar(mb, "kozijn", x - 0.025, x + 0.025, z0, z0 + hh, 0, 0.04)
                        fr.bar(mb, "dorpel", x - w - 0.05, x + w + 0.05, z0 - 0.07, z0, 0, 0.07)
                        fr.poly(mb, "glas", g.buffer(-0.07, join_style=2), 0.012)
        if zmax > 6 and not barn and fp.area < 420:
            j = max(range(len(P)), key=lambda j: P[j][:, 2].max())
            top = P[j][P[j][:, 2].argsort()[-2:]].mean(0)
            t = np.array([1.0, 0, 0])
            chimney(
                mb,
                (top[0], top[1]),
                t,
                np.array([0, 1.0, 0]),
                w=0.55,
                d=0.45,
                z0=top[2] - 0.8,
                z1=top[2] + 0.85,
                m="steen_r",
            )
        out += mb.build("Pand_" + i, M, coll)
    return out
