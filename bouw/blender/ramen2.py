"""Ramen en deuren als 3D-model (kozijn, draaidelen, roeden, gordijnen, planten) -> 512x512 per stuk: kleur, holte, richting, glasmasker."""

import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from paden import *
import os, sys, math

os.environ["OPENCV_IO_ENABLE_OPENEXR"] = "1"
sys.path.insert(0, DEEL1_BRON)
import numpy as np, cv2, bpy, time, mapbox_earcut as me_
from lib import *
import materials

OUT = WERK + "/tex2/"
TMP = WERK + "/rx" + "/"
os.makedirs(TMP, exist_ok=True)
WIL = sys.argv[1:]
T0 = time.time()
N = 512


class G3:
    def __init__(s):
        s.d = {}

    def vk(s, m, P, uv=None):
        a = s.d.setdefault(m, [[], [], [], 0])
        P = [tuple(map(float, p)) for p in P]
        a[0] += P
        a[1].append(tuple(range(a[3], a[3] + len(P))))
        a[2] += [(p[0] + p[2], p[1]) for p in P] if uv is None else uv
        a[3] += len(P)

    def rh(s, m, x0, y0, x1, y1, z):
        s.vk(m, [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)])

    def ring(s, m, r, b, z0, z1):  # schuine rand van rechthoek r (z0) naar b naar binnen (z1)
        x0, y0, x1, y1 = r
        o = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
        i = [(x0 + b, y0 + b), (x1 - b, y0 + b), (x1 - b, y1 - b), (x0 + b, y1 - b)]
        for k in range(4):
            j = (k + 1) % 4
            s.vk(m, [(*o[k], z0), (*o[j], z0), (*i[j], z1), (*i[k], z1)])

    def gat(s, m, r, gaten, z):  # vlak met gaten
        x0, y0, x1, y1 = r
        P = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
        E = [4]
        for a, b, c, d in gaten:
            P += [(a, b), (a, d), (c, d), (c, b)]
            E.append(len(P))
        t = me_.triangulate_float64(np.array(P, float), np.array(E, np.uint32)).reshape(-1, 3)
        for q in t:
            p = [P[k] for k in q]
            ar = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (p[1][1] - p[0][1])
            p = p if ar > 0 else p[::-1]
            s.vk(m, [(*k, z) for k in p])

    def blok(s, m, r, z, b=0.004, z0=None):
        x0, y0, x1, y1 = r
        s.ring(m, r, b, z - b * 0.8 if z0 is None else z0, z)
        s.rh(m, x0 + b, y0 + b, x1 - b, y1 - b, z)

    def rond(s, m, cx, cy, ra, z, n=16, bol=0.6):
        for k in range(n):
            a, b = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
            for u, v in ((1.0, 0.7), (0.7, 0.0)):
                h = lambda q: z + ra * bol * math.sqrt(max(0, 1 - q * q))
                A = [
                    (cx + math.cos(a) * ra * u, cy + math.sin(a) * ra * u, h(u)),
                    (cx + math.cos(b) * ra * u, cy + math.sin(b) * ra * u, h(u)),
                    (cx + math.cos(b) * ra * v, cy + math.sin(b) * ra * v, h(v)),
                    (cx + math.cos(a) * ra * v, cy + math.sin(a) * ra * v, h(v)),
                ]
                s.vk(m, A if v > 0 else A[:3])


def binnen(g, r, seed, gord=0.0, vit=0.0, plant=False, lamp=False, muur=(0.050, 0.044, 0.036)):
    """kamer achter het glas"""
    x0, y0, x1, y1 = r
    w, h = x1 - x0, y1 - y0
    q = np.random.default_rng(seed)
    z = -0.9
    g.rh(("kl", muur), x0 - 0.02, y0 - 0.02, x1 + 0.02, y1 + 0.02, z)
    g.rh(("kl", (0.022, 0.017, 0.012)), x0 - 0.02, y0 - 0.02, x1 + 0.02, y0 + h * 0.22, z + 0.01)
    for k in range(3):
        a, b = x0 + w * q.uniform(0.02, 0.7), y0 + h * q.uniform(0.42, 0.66)
        g.rh(
            ("kl", tuple(q.uniform(0.03, 0.16) * np.array([1.0, q.uniform(0.75, 1.0), q.uniform(0.5, 0.95)]))),
            a,
            b,
            a + w * q.uniform(0.08, 0.2),
            b + h * q.uniform(0.08, 0.18),
            z + 0.03,
        )
    for k in range(2):
        a = x0 + w * q.uniform(0, 0.7)
        g.rh(
            ("kl", tuple(q.uniform(0.02, 0.07) * np.array([1.0, 0.85, 0.7]))),
            a,
            y0 - 0.02,
            a + w * q.uniform(0.18, 0.4),
            y0 + h * q.uniform(0.18, 0.34),
            z + 0.2,
        )
    if lamp:
        g.rond(("kl", (0.16, 0.125, 0.08)), x0 + w * q.uniform(0.35, 0.65), y1 - h * 0.22, min(w, h) * 0.075, -0.5)

    def doek(a, b, c, d, kl, zz, per=0.075, amp=0.030):
        n = max(6, int((b - a) / per * 8))
        xs = np.linspace(a, b, n + 1)
        f = q.random() * 6
        zs = zz + amp * np.sin(xs / per * 2 * np.pi + f) + amp * 0.4 * np.sin(xs / per * 4.7 + f * 2)
        for k in range(n):
            g.vk(
                ("kl", kl), [(xs[k], c, zs[k]), (xs[k + 1], c, zs[k + 1]), (xs[k + 1], d, zs[k + 1]), (xs[k], d, zs[k])]
            )

    if vit:
        doek(x0 - 0.02, x1 + 0.02, y0 - 0.02, y0 + h * vit, (0.36, 0.36, 0.34), -0.16, 0.05, 0.012)
    if gord:
        kl = [(0.40, 0.37, 0.31), (0.33, 0.31, 0.28), (0.42, 0.36, 0.27), (0.25, 0.27, 0.28)][seed % 4]
        doek(x0 - 0.02, x0 + w * gord, y0 - 0.02, y1 + 0.02, kl, -0.20)
        doek(x1 - w * gord, x1 + 0.02, y0 - 0.02, y1 + 0.02, kl, -0.20)
    if plant:
        cx = x0 + w * q.uniform(0.3, 0.7)
        g.blok(("kl", (0.28, 0.12, 0.065)), (cx - 0.06, y0 - 0.01, cx + 0.06, y0 + 0.10), -0.10, 0.006)
        for k in range(46):
            a = q.uniform(0.25, 2.9)
            l = h * q.uniform(0.10, 0.30)
            b0 = np.array([cx + q.normal(0, 0.03), y0 + 0.09])
            b1 = b0 + np.array([math.cos(a) * 0.75, math.sin(a)]) * l
            n_ = np.array([-math.sin(a), math.cos(a) * 0.75]) * l * 0.16
            z = -0.13 + q.uniform(-0.05, 0.05)
            m_ = (b0 + b1) / 2
            v = q.uniform(0.7, 1.3)
            g.vk(
                ("kl", (0.05 * v, 0.11 * v, 0.025 * v)),
                [(*b0, z), (*(m_ - n_), z + 0.012), (*b1, z), (*(m_ + n_), z + 0.004)],
            )


def winkel(g, r, seed):
    x0, y0, x1, y1 = r
    w, h = x1 - x0, y1 - y0
    q = np.random.default_rng(seed + 90)
    g.rh(("kl", (0.060, 0.052, 0.042)), x0 - 0.02, y0 - 0.02, x1 + 0.02, y1 + 0.02, -1.4)
    g.rh(("kl", (0.030, 0.026, 0.022)), x0 - 0.02, y0 - 0.02, x1 + 0.02, y0 + h * 0.16, -1.39)
    for j in range(4):  # schappen achterin
        y = y0 + h * (0.20 + 0.155 * j)
        g.rh(("kl", (0.10, 0.085, 0.065)), x0 + w * 0.04, y, x1 - w * 0.04, y + 0.022, -1.30)
        x = x0 + w * 0.06
        while x < x1 - w * 0.10:
            b = q.uniform(0.03, 0.11)
            hh = h * q.uniform(0.045, 0.115)
            c = q.uniform(0.03, 0.22) * np.array(
                [[1, 0.8, 0.55], [0.55, 0.75, 1], [1, 0.45, 0.35], [0.6, 0.9, 0.55], [1, 1, 0.95]][q.integers(5)]
            )
            if q.random() < 0.8:
                g.rh(("kl", tuple(np.round(c, 3))), x, y + 0.022, x + b, y + 0.022 + hh, -1.28)
            x += b + q.uniform(0.004, 0.05)
    for k in range(2):
        a = x0 + w * (0.2 + 0.42 * k)
        g.blok(("kl", (0.12, 0.085, 0.055)), (a, y0, a + w * 0.24, y0 + h * 0.17), -0.55, 0.01)
        [
            g.rond(
                ("kl", tuple(np.round(q.uniform(0.08, 0.3) * np.array([1, 0.5 + q.random() * 0.5, 0.35]), 3))),
                a + w * 0.24 * (i + 0.5) / 4,
                y0 + h * 0.17 + 0.035,
                0.045,
                -0.55,
                10,
            )
            for i in range(4)
        ]
    for k in range(3):
        g.rond(("kl", (0.62, 0.50, 0.32)), x0 + w * (0.2 + 0.3 * k), y1 - h * 0.10, 0.05, -0.8, 12)


def raam(g, W, H, vakken, kz="wit", seed=0, dorpel=True, st=0.052):
    """vakken: dict r=(x0,y0,x1,y1) in deel van W,H; draai: met eigen raamhout; roede=(nx,ny)"""
    R = [tuple(v * (W if i % 2 == 0 else H) for i, v in enumerate(k["r"])) for k in vakken]
    g.gat(kz, (0, 0, W, H), R, 0.0)
    for k, r in zip(vakken, R):
        x0, y0, x1, y1 = r
        z = 0.0
        if k.get("draai", True):
            g.ring(kz, r, 0.007, 0.0, -0.006)
            r = (x0 + 0.007, y0 + 0.007, x1 - 0.007, y1 - 0.007)
            z = -0.020
            b = k.get("b", st)
            g.ring("naad", (r[0] - 0.004, r[1] - 0.004, r[2] + 0.004, r[3] + 0.004), 0.006, -0.022, -0.0215)
            g.ring(kz, r, 0.004, -0.0235, z)
            r = (r[0] + 0.004, r[1] + 0.004, r[2] - 0.004, r[3] - 0.004)
            i = (r[0] + b, r[1] + b * 1.25, r[2] - b, r[3] - b)
            g.gat(kz, r, [i], z)
            r = i
        nx, ny = k.get("roede", (1, 1))
        t = 0.026
        x0, y0, x1, y1 = r
        cw = ((x1 - x0) - (nx - 1) * t) / nx
        ch = ((y1 - y0) - (ny - 1) * t) / ny
        ru = [
            (x0 + i * (cw + t), y0 + j * (ch + t), x0 + i * (cw + t) + cw, y0 + j * (ch + t) + ch)
            for i in range(nx)
            for j in range(ny)
        ]
        if nx * ny > 1:
            g.gat(kz, r, ru, z - 0.004)
        for u in ru:
            g.ring(kz, u, 0.013, z - 0.004 * (nx * ny > 1), z - 0.020)
        if k.get("s"):
            winkel(g, (x0, y0, x1, y1), seed * 7 + int(r[0] * 31))
            continue
        binnen(
            g,
            (x0, y0, x1, y1),
            seed * 7 + int(r[0] * 31),
            k.get("g", 0),
            k.get("v", 0),
            k.get("p", False),
            k.get("l", False),
            k.get("m", (0.050, 0.044, 0.036)),
        )
    if dorpel:
        g.blok("steen", (-0.02, -0.012, W + 0.02, 0.055), 0.045, 0.006, -0.02)
        g.ring("naad", (0, 0.050, W, 0.060), 0.004, 0.0, -0.001)


def deur(g, W, H, kl, glas=True, zij=True, seed=0):
    k = ("verf", kl)
    d0, d1 = 0.065, (W * 0.70 if zij else W - 0.065)
    R = [(d0, 0.02, d1, H - 0.065)]
    if zij:
        R.append((W * 0.76, 0.35, W - 0.065, H - 0.065))
        R.append((W * 0.76, 0.08, W - 0.065, 0.30))
    g.gat("wit", (0, 0, W, H), R, 0.0)
    x0, y0, x1, y1 = R[0]
    g.ring("naad", (x0, y0, x1, y1), 0.005, -0.004, -0.03)
    z = -0.028
    w = x1 - x0
    h = y1 - y0
    s = 0.105
    P = [(x0 + s, y0 + 0.20, x0 + w / 2 - 0.03, y0 + h * 0.44), (x0 + w / 2 + 0.03, y0 + 0.20, x1 - s, y0 + h * 0.44)]
    Q = (
        [(x0 + s, y0 + h * 0.54, x1 - s, y1 - s)]
        if glas
        else [(x0 + s, y0 + h * 0.54, x0 + w / 2 - 0.03, y1 - s), (x0 + w / 2 + 0.03, y0 + h * 0.54, x1 - s, y1 - s)]
    )
    g.gat(k, (x0 + 0.005, y0 + 0.005, x1 - 0.005, y1 - 0.005), P + Q, z)
    for p in P + ([] if glas else Q):
        g.ring(k, p, 0.020, z, z - 0.012)
        i = (p[0] + 0.020, p[1] + 0.020, p[2] - 0.020, p[3] - 0.020)
        g.gat(k, i, [(i[0] + 0.03, i[1] + 0.03, i[2] - 0.03, i[3] - 0.03)], z - 0.012)
        j = (i[0] + 0.03, i[1] + 0.03, i[2] - 0.03, i[3] - 0.03)
        g.ring(k, j, 0.018, z - 0.012, z - 0.003)
        g.rh(k, j[0] + 0.018, j[1] + 0.018, j[2] - 0.018, j[3] - 0.018, z - 0.003)
    if glas:
        q = Q[0]
        g.ring(k, q, 0.016, z, z - 0.02)
        binnen(g, (q[0] + 0.016, q[1] + 0.016, q[2] - 0.016, q[3] - 0.016), seed + 40, 0, 0.98 if seed % 2 else 0)
        for a in (1, 2):
            xx = q[0] + (q[2] - q[0]) * a / 3
            g.blok(k, (xx - 0.012, q[1], xx + 0.012, q[3]), z - 0.006, 0.006)
    g.blok("staal", (x1 - 0.075, y0 + h * 0.45, x1 - 0.045, y0 + h * 0.56), z + 0.008, 0.004)
    g.rond("staal", x1 - 0.06, y0 + h * 0.525, 0.024, z + 0.012)
    g.blok("staal", (x0 + w * 0.32, y0 + h * 0.475, x0 + w * 0.68, y0 + h * 0.505), z + 0.005, 0.004)
    g.blok("steen", (-0.01, -0.01, W + 0.01, 0.022), 0.02, 0.005, -0.03)
    if zij:
        g.ring("wit", R[1], 0.014, 0, -0.03)
        binnen(g, (R[1][0] + 0.014, R[1][1] + 0.014, R[1][2] - 0.014, R[1][3] - 0.014), seed + 50)
        p = R[2]
        g.ring("wit", p, 0.012, 0, -0.02)
        g.rh("wit", p[0] + 0.012, p[1] + 0.012, p[2] - 0.012, p[3] - 0.012, -0.02)


def garage(g, W, H, kl, n, vert=False, wit=True):
    k = ("verf", kl)
    x0, y0, x1, y1 = 0.07, 0.012, W - 0.07, H - 0.08
    g.gat("wit", (0, 0, W, H), [(x0, y0, x1, y1)], 0.0)
    g.ring("naad", (x0, y0, x1, y1), 0.006, -0.01, -0.05)
    for i in range(n):
        if vert:
            a = x0 + (x1 - x0) * i / n
            b = x0 + (x1 - x0) * (i + 1) / n
            g.blok(k, (a + 0.002, y0, b - 0.002, y1), -0.030, 0.007, -0.042)
        else:
            a = y0 + (y1 - y0) * i / n
            b = y0 + (y1 - y0) * (i + 1) / n
            g.blok(k, (x0, a + 0.002, x1, b - 0.002), -0.030, 0.012, -0.046)
    g.blok(
        "staal",
        (
            W / 2 - 0.06,
            y0 + 0.42 if vert else y0 + (y1 - y0) / n * 1.5,
            W / 2 + 0.06,
            (y0 + 0.42 if vert else y0 + (y1 - y0) / n * 1.5) + 0.025,
        ),
        -0.012,
        0.005,
    )


def schuur(g, W, H):
    k = ("verf", (0.020, 0.075, 0.042))
    g.gat("wit", (0, 0, W, H), [(0.08, 0.01, W - 0.08, H - 0.08)], 0.0)
    for s in (0, 1):
        x0 = 0.08 if s == 0 else W / 2 + 0.004
        x1 = W / 2 - 0.004 if s == 0 else W - 0.08
        y0, y1 = 0.012, H - 0.08
        n = 8
        for i in range(n):
            a = x0 + (x1 - x0) * i / n
            b = x0 + (x1 - x0) * (i + 1) / n
            g.blok(k, (a + 0.001, y0, b - 0.001, y1), -0.035, 0.006, -0.048)
        for y in (0.18, H * 0.46, H - 0.36):
            g.blok("wit", (x0 + 0.02, y, x1 - 0.02, y + 0.12), -0.012, 0.006, -0.035)
        for ya, yb in ((0.30, H * 0.46), (H * 0.46 + 0.12, H - 0.36)):
            A, B = np.array([x0 + 0.04, ya]), np.array([x1 - 0.04, yb])
            if s:
                A[0], B[0] = B[0], A[0]
            d = (B - A) / np.linalg.norm(B - A)
            n_ = np.array([-d[1], d[0]]) * 0.055
            p = [(*(A - n_), -0.014), (*(B - n_), -0.014), (*(B + n_), -0.014), (*(A + n_), -0.014)]
            g.vk("wit", p if (d[0] * n_[1] - d[1] * n_[0]) > 0 else p[::-1])
        for y in (0.24, H - 0.30):
            g.blok(
                "ijzer",
                (x0 - 0.0 if s == 0 else x1 - 0.42, y - 0.018, x0 + 0.42 if s == 0 else x1, y + 0.018),
                -0.004,
                0.004,
                -0.012,
            )
    g.blok("ijzer", (W / 2 - 0.10, H * 0.40, W / 2 + 0.10, H * 0.40 + 0.03), 0.0, 0.005, -0.012)


def kerk(g, W, H):
    g.gat("zand", (0, 0, W, H), [(0.09, 0.10, W - 0.09, H - 0.09)], 0.0)
    g.ring("zand", (0.09, 0.10, W - 0.09, H - 0.09), 0.05, 0, -0.06)
    x0, y0, x1, y1 = 0.14, 0.15, W - 0.14, H - 0.14
    q = np.random.default_rng(5)
    nx, ny = 6, 20
    cw, ch = (x1 - x0) / nx, (y1 - y0) / ny
    g.rh("ijzer", x0, y0, x1, y1, -0.115)
    for i in range(nx):
        for j in range(ny):
            v = q.uniform(0.6, 1.4)
            c = [
                (0.030, 0.042, 0.060),
                (0.055, 0.062, 0.058),
                (0.085, 0.050, 0.026),
                (0.028, 0.055, 0.042),
                (0.060, 0.030, 0.030),
            ][q.choice(5, p=[0.34, 0.34, 0.14, 0.12, 0.06])]
            t = q.normal(0, 0.0015, 4)
            a, b = x0 + i * cw + 0.004, y0 + j * ch + 0.004
            g.vk(
                ("kl", tuple(x * v for x in c)),
                [
                    (a, b, -0.10 + t[0]),
                    (a + cw - 0.008, b, -0.10 + t[1]),
                    (a + cw - 0.008, b + ch - 0.008, -0.10 + t[2]),
                    (a, b + ch - 0.008, -0.10 + t[3]),
                ],
            )
    for f in (1 / 3, 2 / 3):
        xx = x0 + (x1 - x0) * f
        g.blok("zand", (xx - 0.03, y0, xx + 0.03, y1), -0.02, 0.018, -0.07)
    for y in np.linspace(y0, y1, 6)[1:-1]:
        g.blok("ijzer", (x0, y - 0.008, x1, y + 0.008), -0.075, 0.003)


def deur70(g, W, H, glas):
    """vlakke deur, wit zodat hij elke kleur kan krijgen; glas: 'smal' of 'groot'"""
    k = ("verf", (0.70, 0.70, 0.67))
    x0, y0, x1, y1 = 0.062, 0.02, W - 0.062, H - 0.062
    g.gat("wit", (0, 0, W, H), [(x0, y0, x1, y1)], 0.0)
    g.ring("naad", (x0, y0, x1, y1), 0.005, -0.004, -0.03)
    z = -0.028
    r = (
        (x0 + (x1 - x0) * 0.66, y0 + 0.72, x0 + (x1 - x0) * 0.84, y1 - 0.20)
        if glas == "smal"
        else (x0 + 0.13, y0 + 0.62, x1 - 0.13, y1 - 0.13)
    )
    g.gat(k, (x0 + 0.005, y0 + 0.005, x1 - 0.005, y1 - 0.005), [r], z)
    g.ring(k, r, 0.014, z, z - 0.018)
    i = (r[0] + 0.014, r[1] + 0.014, r[2] - 0.014, r[3] - 0.014)
    binnen(g, i, 71 if glas == "smal" else 74, 0, 0.0 if glas == "smal" else 0.55)
    if glas == "smal":
        for j in range(1, 8):
            x = x0 + (x1 - x0) * j / 8
            [
                g.blok("naad", (x - 0.003, a, x + 0.003, b), z + 0.0012, 0.0015, z)
                for a, b in (
                    ((y0 + 0.01, y1 - 0.01),)
                    if not r[0] - 0.02 < x < r[2] + 0.02
                    else ((y0 + 0.01, r[1] - 0.01), (r[3] + 0.01, y1 - 0.01))
                )
            ]
    else:
        p = (x0 + 0.13, y0 + 0.14, x1 - 0.13, y0 + 0.50)
        g.ring(k, p, 0.016, z + 0.001, z - 0.010)
        g.rh(k, p[0] + 0.016, p[1] + 0.016, p[2] - 0.016, p[3] - 0.016, z - 0.010)
    g.blok("staal", (x1 - 0.072, y0 + 0.98, x1 - 0.044, y0 + 1.18), z + 0.008, 0.004)
    g.rond("staal", x1 - 0.058, y0 + 1.12, 0.022, z + 0.012)
    (
        g.blok("staal", (x0 + 0.14, y0 + 1.02, x0 + 0.42, y0 + 1.075), z + 0.005, 0.004)
        if glas == "smal"
        else g.blok("staal", (x0 + 0.25, y0 + 0.53, x1 - 0.25, y0 + 0.585), z + 0.005, 0.004)
    )
    g.blok("steen", (-0.01, -0.01, W + 0.01, 0.022), 0.02, 0.005, -0.03)


V = lambda x0, y0, x1, y1, **k: dict(r=(x0, 1 - y1, x1, 1 - y0), **k)
CEL = [
    (
        "woon70",
        2.6,
        1.5,
        lambda g, W, H: raam(
            g,
            W,
            H,
            [
                V(0.035, 0.045, 0.62, 0.955, draai=False, g=0.13, p=True, l=True),
                V(0.66, 0.33, 0.965, 0.955, g=0.0),
                V(0.66, 0.045, 0.965, 0.27),
            ],
            seed=1,
        ),
    ),
    (
        "woon2",
        2.2,
        1.5,
        lambda g, W, H: raam(
            g,
            W,
            H,
            [
                V(0.035, 0.27, 0.485, 0.955, g=0.17, l=True),
                V(0.515, 0.27, 0.965, 0.955, p=True),
                V(0.035, 0.045, 0.485, 0.225),
                V(0.515, 0.045, 0.965, 0.225),
            ],
            seed=2,
        ),
    ),
    (
        "slaap",
        1.9,
        1.3,
        lambda g, W, H: raam(
            g,
            W,
            H,
            [V(0.04, 0.055, 0.485, 0.945, g=0.24, v=0.45), V(0.515, 0.055, 0.96, 0.945, g=0.22, v=0.45)],
            seed=3,
        ),
    ),
    (
        "slaap3",
        2.7,
        1.3,
        lambda g, W, H: raam(
            g,
            W,
            H,
            [
                V(0.03, 0.055, 0.325, 0.945, g=0.24),
                V(0.352, 0.055, 0.648, 0.945, draai=False, v=0.5),
                V(0.675, 0.055, 0.97, 0.945, g=0.24),
            ],
            seed=4,
        ),
    ),
    ("klein", 0.75, 0.95, lambda g, W, H: raam(g, W, H, [V(0.085, 0.07, 0.915, 0.93, v=0.62)], seed=5)),
    (
        "schuif",
        1.1,
        1.9,
        lambda g, W, H: raam(
            g,
            W,
            H,
            [V(0.06, 0.035, 0.94, 0.46, roede=(2, 1)), V(0.06, 0.475, 0.94, 0.965, roede=(2, 1), g=0.20, p=True)],
            seed=6,
        ),
    ),
    (
        "roede",
        1.1,
        1.8,
        lambda g, W, H: raam(g, W, H, [V(0.06, 0.035, 0.94, 0.965, roede=(3, 4), g=0.17)], kz="creme", seed=7),
    ),
    (
        "dak",
        0.8,
        1.2,
        lambda g, W, H: (
            g.gat("zink", (0, 0, W, H), [(0.07, 0.08, W - 0.07, H - 0.07)], 0.0),
            g.ring("zink", (0.07, 0.08, W - 0.07, H - 0.07), 0.02, 0, -0.02),
            binnen(g, (0.09, 0.10, W - 0.09, H - 0.09), 8, 0, 0, False, False, (0.10, 0.09, 0.075)),
        ),
    ),
    (
        "winkel",
        3.0,
        2.6,
        lambda g, W, H: (
            raam(
                g,
                W,
                H,
                [V(0.02, 0.13, 0.49, 0.93, draai=False, s=True), V(0.51, 0.13, 0.98, 0.93, draai=False, s=True)],
                kz="antraciet",
                seed=9,
            ),
            g.blok("antraciet", (0, H * 0.90, W, H), 0.03, 0.01, 0),
        ),
    ),
    (
        "band",
        4.0,
        1.4,
        lambda g, W, H: raam(
            g,
            W,
            H,
            [V(0.012 + 0.2465 * k, 0.05, 0.2445 + 0.2465 * k, 0.94, st=0.04, v=0.3 * (k % 2)) for k in range(4)],
            kz="alu",
            seed=10,
        ),
    ),
    (
        "kapel",
        2.4,
        1.1,
        lambda g, W, H: raam(
            g,
            W,
            H,
            [V(0.03 + 0.32 * k, 0.08, 0.33 + 0.32 * k, 0.93, g=0.22, v=0.4 * (k == 1)) for k in range(3)],
            seed=11,
            dorpel=False,
        ),
    ),
    ("kerk", 1.2, 3.2, kerk),
    ("deur_groen", 1.25, 2.3, lambda g, W, H: deur(g, W, H, (0.018, 0.075, 0.045), seed=1)),
    ("deur_blauw", 1.25, 2.3, lambda g, W, H: deur(g, W, H, (0.022, 0.042, 0.085), False, seed=2)),
    ("deur_wit", 1.0, 2.3, lambda g, W, H: deur(g, W, H, (0.70, 0.70, 0.66), True, False, seed=3)),
    ("deur_hout", 1.25, 2.3, lambda g, W, H: deur(g, W, H, (0.20, 0.088, 0.036), seed=4)),
    ("garage_wit", 2.5, 2.2, lambda g, W, H: garage(g, W, H, (0.68, 0.68, 0.65), 6)),
    ("garage_hout", 2.5, 2.2, lambda g, W, H: garage(g, W, H, (0.125, 0.062, 0.030), 16, True)),
    ("schuurdeur", 2.6, 2.5, schuur),
    ("deur_rood", 1.0, 2.3, lambda g, W, H: deur(g, W, H, (0.135, 0.018, 0.014), False, False, seed=5)),
    (
        "een",
        2.2,
        1.5,
        lambda g, W, H: raam(g, W, H, [V(0.035, 0.045, 0.965, 0.955, draai=False, g=0.10, p=True, l=True)], seed=21),
    ),
    (
        "een2",
        2.2,
        1.5,
        lambda g, W, H: raam(g, W, H, [V(0.035, 0.045, 0.965, 0.955, draai=False, v=0.36, p=True)], seed=22),
    ),
    (
        "smalr",
        2.6,
        1.3,
        lambda g, W, H: raam(
            g, W, H, [V(0.03, 0.05, 0.66, 0.95, draai=False, g=0.13), V(0.69, 0.05, 0.97, 0.95, v=0.35)], seed=23
        ),
    ),
    (
        "small",
        2.6,
        1.3,
        lambda g, W, H: raam(
            g,
            W,
            H,
            [V(0.34, 0.05, 0.97, 0.95, draai=False, g=0.13, p=True), V(0.03, 0.05, 0.31, 0.95, v=0.35)],
            seed=24,
        ),
    ),
    ("strook", 1.4, 0.42, lambda g, W, H: raam(g, W, H, [V(0.04, 0.13, 0.96, 0.87)], seed=25, st=0.032)),
    ("deur70", 1.0, 2.2, lambda g, W, H: deur70(g, W, H, "smal")),
    ("deurglas", 1.0, 2.2, lambda g, W, H: deur70(g, W, H, "groot")),
    (
        "pui3",
        3.6,
        2.5,
        lambda g, W, H: raam(
            g,
            W,
            H,
            [
                V(0.014, 0.03, 0.331, 0.985, draai=False, l=True),
                V(0.345, 0.03, 0.655, 0.985),
                V(0.669, 0.03, 0.986, 0.985, draai=False, p=True),
            ],
            seed=28,
            dorpel=False,
        ),
    ),
    (
        "vak6",
        2.6,
        1.5,
        lambda g, W, H: raam(
            g,
            W,
            H,
            [
                V(0.028, 0.31, 0.330, 0.955, draai=False, g=0.16),
                V(0.349, 0.31, 0.651, 0.955, p=True),
                V(0.670, 0.31, 0.972, 0.955, draai=False, g=0.16),
                V(0.028, 0.045, 0.330, 0.27),
                V(0.349, 0.045, 0.651, 0.27),
                V(0.670, 0.045, 0.972, 0.27),
            ],
            seed=29,
            st=0.04,
        ),
    ),
    (
        "stolp",
        1.3,
        1.7,
        lambda g, W, H: raam(
            g,
            W,
            H,
            [
                V(0.05, 0.31, 0.485, 0.955, g=0.24),
                V(0.515, 0.31, 0.95, 0.955, g=0.24),
                V(0.05, 0.045, 0.485, 0.265, roede=(3, 1), st=0.036),
                V(0.515, 0.045, 0.95, 0.265, roede=(3, 1)),
            ],
            seed=30,
        ),
    ),
    (
        "glasbaan",
        1.5,
        6.0,
        lambda g, W, H: raam(
            g, W, H, [V(0.05, 0.012, 0.95, 0.988, draai=False, roede=(2, 6))], kz="antraciet", seed=31, dorpel=False
        ),
    ),
]
for naam, W, H, fn in CEL:
    if WIL and naam not in WIL:
        continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    S = bpy.context.scene
    S.render.engine = "CYCLES"
    c = S.cycles
    c.device = "CPU"
    c.samples = 24
    c.use_denoising = False
    c.max_bounces = 1
    c.diffuse_bounces = 0
    c.filter_width = 1.2
    c.use_adaptive_sampling = False
    w = bpy.data.worlds.new("w")
    S.world = w
    w.light_settings.distance = 0.10
    P_ = materials.paint
    MA = {
        "wit": P_("wit", (0.80, 0.80, 0.77), rough=0.32, dirt=0.10, bump=0.04),
        "creme": P_("cr", (0.70, 0.64, 0.47), rough=0.34, dirt=0.12, bump=0.04),
        "alu": P_("al", (0.52, 0.53, 0.54), rough=0.3, dirt=0.1, bump=0.02),
        "antraciet": P_("an", (0.040, 0.043, 0.047), rough=0.4, dirt=0.1, bump=0.03),
        "zink": P_("zi", (0.075, 0.078, 0.083), rough=0.45, dirt=0.3, bump=0.08),
        "steen": P_("st", (0.17, 0.18, 0.19), rough=0.6, dirt=0.3, bump=0.2),
        "zand": P_("za", (0.38, 0.34, 0.27), rough=0.8, dirt=0.4, bump=0.3),
        "naad": materials.flat("na", (0.01, 0.01, 0.01)),
        "staal": materials.flat("sta", (0.45, 0.44, 0.41)),
        "ijzer": materials.flat("ij", (0.018, 0.018, 0.018)),
    }
    g = G3()
    fn(g, W, H)
    for k, (vv, ff, uu, _) in g.d.items():
        if isinstance(k, tuple):
            m = (
                P_("v" + str(abs(hash(k)) % 9999), k[1], rough=0.35, dirt=0.10, bump=0.05)
                if k[0] == "verf"
                else materials.flat("k" + str(abs(hash(k)) % 99999), k[1])
            )
        else:
            m = MA[k]
        o = bpy.data.meshes.new("o")
        o.from_pydata(vv, [], ff)
        l = o.uv_layers.new(name="UVMap")
        l.data.foreach_set("uv", np.array([uu[i] for f in ff for i in f], np.float32).ravel())
        o.materials.append(m)
        o.update()
        S.collection.objects.link(bpy.data.objects.new("o", o))
    vl = bpy.context.view_layer
    vl.use_pass_diffuse_color = vl.use_pass_normal = vl.use_pass_ambient_occlusion = vl.use_pass_z = True
    S.use_nodes = True
    t = S.node_tree
    t.nodes.clear()
    r = t.nodes.new("CompositorNodeRLayers")
    o = t.nodes.new("CompositorNodeOutputFile")
    o.base_path = TMP
    o.format.file_format = "OPEN_EXR"
    o.format.color_depth = "32"
    o.file_slots.clear()
    for n in ("DiffCol", "Normal", "AO", "Depth"):
        o.file_slots.new(n)
        b = next(
            x
            for x in r.outputs
            if x.name in (n, {"DiffCol": "Diffuse Color", "AO": "Ambient Occlusion", "Depth": "Z"}.get(n, n))
        )
        if n == "Normal":
            a = t.nodes.new("CompositorNodeSeparateXYZ")
            c2 = t.nodes.new("CompositorNodeCombineColor")
            t.links.new(b, a.inputs[0])
            [t.links.new(a.outputs[i], c2.inputs[i]) for i in range(3)]
            b = c2.outputs[0]
        t.links.new(b, o.inputs[n])
    cd = bpy.data.cameras.new("c")
    co = bpy.data.objects.new("c", cd)
    S.collection.objects.link(co)
    S.camera = co
    cd.type = "ORTHO"
    co.location = (W / 2, H / 2, 5)
    cd.ortho_scale = max(W, H)
    q = 1024
    S.render.resolution_x = q if W >= H else int(q * W / H)
    S.render.resolution_y = q if H >= W else int(q * H / W)
    bpy.ops.render.render()
    L_ = lambda n: (lambda im: im[..., :3][..., ::-1] if im.ndim == 3 else im)(
        cv2.imread(TMP + n + "0001.exr", cv2.IMREAD_UNCHANGED)
    )
    f = lambda x: cv2.resize(x, (N, N), interpolation=cv2.INTER_AREA)
    k, n, a, z = L_("DiffCol"), L_("Normal"), L_("AO"), L_("Depth")
    z = z[..., 0] if z.ndim == 3 else z
    gm = (z > 5 + (0.0485 if naam != "kerk" else 0.09)).astype(np.float32)
    a = a[..., 0] if a.ndim == 3 else a
    sr = lambda x: np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(np.clip(x, 1e-9, 1), 1 / 2.4) - 0.055)
    k = k * (0.25 + 0.75 * np.clip(a, 0, 1)[..., None])
    k, n, gm = f(k), f(n * (1 - gm[..., None]) + np.array([0, 0, 1.0]) * gm[..., None]), f(gm)
    n /= np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-6)
    cv2.imwrite(
        OUT + "raam_%s_k.png" % naam, (np.clip(np.dstack([sr(k)[..., ::-1], gm]), 0, 1) * 255 + 0.5).astype(np.uint8)
    )
    cv2.imwrite(OUT + "raam_%s_n.png" % naam, (np.clip(n[..., ::-1] * 0.5 + 0.5, 0, 1) * 255 + 0.5).astype(np.uint8))
    print(naam, "glas", gm.mean().round(2), round(time.time() - T0), "s", flush=True)
R = []
L = np.array([-0.62, 0.35, 0.70])
L /= np.linalg.norm(L)
for naam, W, H, _ in CEL:
    k = cv2.imread(OUT + "raam_%s_k.png" % naam, -1)
    n = cv2.imread(OUT + "raam_%s_n.png" % naam)[..., ::-1] / 127.5 - 1
    c = (k[..., :3] / 255.0) ** 2.2
    m = k[..., 3:] / 255.0
    d = np.clip(n @ L, 0, 1)[..., None]
    e = c * (1 - m) * (d * 1.6 * np.array([0.75, 0.92, 1.0]) + 0.5) + m * (c * 0.9 + 0.03 * np.array([1.2, 1.05, 0.9]))
    e = (np.clip(e, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)
    h = 300
    w = int(min(300 * W / H, 470))
    e = cv2.resize(e, (w, int(w * H / W)), interpolation=cv2.INTER_AREA)
    p = np.full((310, 474, 3), 70, np.uint8)
    p[: e.shape[0], :w] = e[:310]
    R.append(p)
R += [np.full((310, 474, 3), 70, np.uint8)] * (-len(R) % 4)
cv2.imwrite(WERK + "/ramen2.jpg", np.vstack([np.hstack(R[i : i + 4]) for i in range(0, len(R), 4)]), [1, 90])
