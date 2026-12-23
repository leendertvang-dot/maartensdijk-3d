import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from paden import *
import sys, time

sys.path.insert(0, DEEL1_BRON)
sys.path.insert(0, DEEL1_BRON)
T0 = time.time()
import bpy, math, numpy as np, cv2, bgt
from mathutils import Vector
from lib import *
import ground as G
from ground import samp, bil, sm
from materials import all_materials
import houses as H
from shapely.geometry import Polygon, LineString, Point, box


def log(*a):
    print("[%.0fs]" % (time.time() - T0), *a, flush=True)


bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene


def coll(n, parent=None):
    c = bpy.data.collections.new(n)
    (parent or S.collection).children.link(c)
    return c


C = {
    k: coll(k)
    for k in ("Terrein", "Weg", "Water", "Boerderijen", "Omgeving", "Bomen", "Begroeiing", "Details", "Licht en camera")
}
SRC = coll("Bronnen (niet verwijderen)")
M = all_materials()
log("materialen")
rng = np.random.default_rng(2026)
HX = (-106.0, 12.0)  # uitgewerkt deel

# ---------- gebouwmasker ----------
from shapely.ops import unary_union

fps = []
for i, y, P in H.read_roofs():
    if i in ("682229", "659528"):
        continue
    q = unary_union([G.pg(p[:, :2]).buffer(0.05) for p in P if len(p) > 2])
    fps.append(q)


def quad(O, U, V, a, b, c, d):
    O, U, V = map(np.array, (O, U, V))
    return Polygon([tuple(O + U * x + V * y) for x, y in ((a, c), (b, c), (b, d), (a, d))])


f115 = quad((-58.2, 15.5), (0.9559, -0.2935), (0.2935, 0.9559), 0, 11.93, 0, 24)
f117 = quad((-31.6, 16.9), (0.9601, -0.2797), (0.2797, 0.9601), 0, 17.9, 0, 7.5).union(
    quad((-31.6, 16.9), (0.9601, -0.2797), (0.2797, 0.9601), 0.3, 13.9, 7, 20.9)
)
BLD = unary_union(fps + [f115, f117])
MB_ = G.raster(BLD)
db = G.dist(MB_)


# ---------- terrein ----------
def axis(a, b, h0, h1, s0, s1):
    x = [a]
    while x[-1] < b:
        x.append(x[-1] + (s0 if h0 <= x[-1] <= h1 else s1))
    return np.array(x)


xs = axis(G.X0, G.X1, HX[0], HX[1], 0.30, 0.9)
ys = axis(G.Y0, G.Y1, -15, 16, 0.24, 0.8)
XX, YY = np.meshgrid(xs, ys)
zz = bil(G.Z, XX, YY)
edge = np.minimum(np.minimum(XX.ravel() - G.X0, G.X1 - XX.ravel()), np.minimum(YY.ravel() - G.Y0, G.Y1 - YY.ravel()))
zz = zz * sm(0, 8, edge) - 0.30 * (1 - sm(0, 8, edge))
ny, nx = XX.shape
i = np.arange((ny - 1) * nx).reshape(ny - 1, nx)[:, :-1].ravel()
F = np.stack([i, i + 1, i + 1 + nx, i + nx], 1)
d_h = np.minimum(bil(G.dh, XX, YY), bil(G.dg, XX, YY))
d_w = bil(G.dw, XX, YY)
tr = np.array([p for p in bgt.TREES])
from scipy.spatial import cKDTree

dt, _ = cKDTree(tr).query(np.stack([XX.ravel(), YY.ravel()], 1))
kaal = (
    np.clip(1 - d_h / 0.50, 0, 1) * 0.80
    + np.clip(1 - dt / 1.25, 0, 1) * 0.70
    + np.clip(1 - bil(db, XX, YY) / 0.5, 0, 1) * 0.6
)
weide = (
    (YY.ravel() > np.interp(XX.ravel(), G.ax, G.ay) + 9) | (YY.ravel() < np.interp(XX.ravel(), G.ax, G.ay) - 9.5)
).astype(float)
nat = np.clip((-0.38 - zz) / 0.30, 0, 1)
mesh_np(
    "Terrein",
    np.stack([XX.ravel(), YY.ravel(), zz], 1),
    F,
    None,
    [M["bodem"]],
    True,
    {"kaal": np.clip(kaal, 0, 1), "weide": weide, "nat": nat},
    C["Terrein"],
)
R = 1500
fv = []
ff = []  # ver land
g = np.r_[-R, -900, -500, -320, G.X0 + 0.5, -60, 60, G.X1 - 0.5, 320, 500, 900, R]
h = np.r_[-R, -900, -500, -250, G.Y0 + 0.5, G.Y1 - 0.5, 250, 500, 900, R]
gx, gy = np.meshgrid(g, h)
V = np.stack([gx.ravel(), gy.ravel(), np.full(gx.size, -0.30)], 1)
q = []
for a in range(len(h) - 1):
    for b in range(len(g) - 1):
        if h[a] >= G.Y0 and h[a + 1] <= G.Y1 and g[b] >= G.X0 and g[b + 1] <= G.X1:
            continue
        k = a * len(g) + b
        q.append((k, k + 1, k + 1 + len(g), k + len(g)))
mesh_np(
    "Polder",
    V,
    np.array(q),
    None,
    [M["bodem"]],
    False,
    {"kaal": np.zeros(len(V)), "weide": np.ones(len(V)), "nat": np.zeros(len(V)), "ver": np.ones(len(V))},
    C["Terrein"],
)
log("terrein", len(F))

# ---------- verharding ----------
inn = cv2.distanceTransform(((G.MH > 0)).astype(np.uint8), cv2.DIST_L2, 5) * G.RES


def slab(name, g, cell, z, m, cl=C["Weg"], crown=False, bumpy=0.0, uvrot=0.0, rand=True):
    v, f = G.tess(g, cell)
    if not len(f):
        return
    zz = np.full(len(v), z, float)
    if bumpy:
        zz += bumpy * (bil(G.n2, v[:, 0], v[:, 1]) - 0.5) + bumpy * (bil(G.n1, v[:, 0], v[:, 1]) - 0.5)
    if crown:
        dd = np.abs(v[:, 1] - np.interp(v[:, 0], G.ax, G.ay))
        zz += 0.030 * (1 - np.clip(dd / 3.1, 0, 1) ** 2)
    c, s = math.cos(uvrot), math.sin(uvrot)
    uv = np.stack([v[:, 0] * c + v[:, 1] * s, -v[:, 0] * s + v[:, 1] * c], 1)
    return mesh_np(
        name,
        np.c_[v, zz],
        f,
        uv,
        [M[m]],
        True,
        {"rand": np.clip(bil(inn, v[:, 0], v[:, 1]) / 0.9, 0, 1)} if rand else None,
        cl,
    )


slab("Rijbaan", G.asph, 0.8, 0.0, "asfalt", crown=True, bumpy=0.012)
slab("Fietsstroken", G.bike, 0.6, 0.0, "fiets", crown=True, bumpy=0.012)
slab("Voegen", G.voeg, 0.6, 0.0, "klinkers", bumpy=0.012, uvrot=0.785)
slab("Stoep", G.walk, 0.7, 0.012, "tegels", bumpy=0.02, uvrot=0.02)
slab("Zijstraat", G.broad, 0.9, 0.004, "klinkers", bumpy=0.02, uvrot=0.35)
slab("Inritten", G.drive, 0.5, 0.006, "klinkers", bumpy=0.03, uvrot=0.785)
slab("Erf", G.yard, 0.8, 0.0, "klinkers_erf", bumpy=0.05, uvrot=0.29 + 0.785)
slab("Grind", G.gravel, 0.6, -0.015, "grind", bumpy=0.07)
slab("Veldpad", G.fpath, 0.8, -0.02, "beton", bumpy=0.05)
# onderbroken strepen
mk = MB()
for l in bgt.DASH:
    L = LineString(l)
    s = 0
    while s + 1 < L.length:
        n = 5
        pt = [np.array(L.interpolate(s + k / n).coords[0]) for k in range(n + 1)]
        for a, b in zip(pt, pt[1:]):
            t = (b - a) / np.linalg.norm(b - a)
            nn = np.array([-t[1], t[0]]) * 0.055
            q = [a - nn, b - nn, b + nn, a + nn]
            mk.face(
                "streep",
                [
                    (
                        p[0],
                        p[1],
                        0.030 * (1 - min(abs(p[1] - np.interp(p[0], G.ax, G.ay)) / 3.1, 1) ** 2)
                        + 0.012 * (float(bil(G.n2, [p[0]], [p[1]])[0]) + float(bil(G.n1, [p[0]], [p[1]])[0]) - 1)
                        + 0.0045,
                    )
                    for p in q
                ],
            )
        s += 2.0
mk.build("Markering", M, C["Weg"])
log("weg")

# ---------- water ----------
v, f = G.tess(G.water, 0.6)
mesh_np(
    "Wetering",
    np.c_[v, np.full(len(v), G.ZW)],
    f,
    v,
    [M["water"]],
    True,
    {"oever": 1 - sm(0, 1.0, bil(G.di, v[:, 0], v[:, 1]))},
    C["Water"],
)

# ---------- beschoeiing ----------
pb = MB()


def beschoeiing(line, fine=True):
    L = LineString(line)
    n = max(2, int(L.length / (0.92 if fine else 2.0)))
    P = [np.array(L.interpolate(L.length * k / n).coords[0]) for k in range(n + 1)]
    for k in range(n):
        a, b = P[k], P[k + 1]
        t = b - a
        l = np.linalg.norm(t)
        t /= l
        nn = np.array([-t[1], t[0]])
        m = (a + b) / 2
        w = nn if samp(G.MW, m[0] + nn[0] * 0.45, m[1] + nn[1] * 0.45) > 0 else -nn  # naar het water
        O = np.array([a[0], a[1], 0.0])
        U = (t[0], t[1], 0)
        W2 = (w[0], w[1], 0)
        top = -0.13 + rng.normal(0, 0.012)
        zs = [top - 0.17, top - 0.36, top - 0.56, -1.15] if fine else [-1.15]
        z1 = top
        for j, z0 in enumerate(zs):
            o = rng.normal(0, 0.006)
            pb.box(
                "hout",
                O + np.array([0, 0, rng.normal(0, 0.004)]),
                U,
                W2,
                (0, 0, 1),
                (-0.01, 0.02 + o, z0 + 0.002),
                (l + 0.01, 0.062 + o, z1 - 0.002),
                skip=("-v",),
            )
            g = pb.d["hout"]
            z1 = z0
        if fine or k % 2 == 0:
            tl = rng.normal(0, 0.018, 2)
            pb.box(
                "hout",
                O + np.array([t[0] * 0.0 + w[0] * 0.105, t[1] * 0.0 + w[1] * 0.105, 0]),
                U,
                W2,
                (tl[0], tl[1], 1.0),
                (-0.055, -0.045, -1.3),
                (0.055, 0.055, top + 0.045 + rng.uniform(0, 0.05)),
            )
        # strook gras achter de beschoeiing
        A = [a + w * 0.03, b + w * 0.03, b - w * 0.85, a - w * 0.85]
        q = [
            (p[0], p[1], -0.12 if r < 2 else float(bil(G.land.astype(np.float32), [p[0]], [p[1]])[0]) - 0.01)
            for r, p in enumerate(A)
        ]
        pb.face("bodem", q if np.cross(np.array(q[1]) - q[0], np.array(q[2]) - q[0])[2] > 0 else q[::-1])


for l in bgt.PILING:
    x = np.mean([p[0] for p in l])
    beschoeiing(l, HX[0] - 5 < x < HX[1] + 8)
pb.build("Beschoeiing", M, C["Water"])
log("water")

# ---------- bruggen ----------
br = MB()


def tubepath(mb, m, pts, r, seg=8):
    for a, b in zip(pts, pts[1:]):
        H.cyl(mb, m, a, b, r, seg)


def railing(a, b, h=0.95, m="lantaarn", post=1.5):
    a, b = np.array(a, float), np.array(b, float)
    d = b - a
    L = np.linalg.norm(d)
    d /= L
    P = lambda s, z: np.array([*(a + d * s), z])
    q = []
    q = (
        [P(0, -0.1), P(0, h - 0.28)]
        + [P(0.28 - 0.28 * math.cos(x), h - 0.28 + 0.28 * math.sin(x)) for x in np.linspace(0.3, math.pi / 2, 5)]
        + [P(L - 0.28 + 0.28 * math.sin(x), h - 0.28 + 0.28 * math.cos(x)) for x in np.linspace(0, 1.27, 5)]
        + [P(L, h - 0.28), P(L, -0.1)]
    )
    tubepath(br, m, q, 0.026)
    tubepath(br, m, [P(0, 0.48), P(L, 0.48)], 0.02)
    for s in np.arange(post, L - 0.3, post):
        H.cyl(br, m, P(s, -0.1), P(s, h), 0.022, 8)


for k, dk in enumerate(bgt.DECK):
    g = G.pg(dk)
    fr = H.Frame((0, 0, 0), (1, 0, 0), (0, 0, 1))
    fr.Z = np.array([0, 1.0, 0])
    fr.fl = False
    fr.poly(br, "klinkers", g, 0.008)
    fr.rim(br, "steen_oud", g, -0.42, 0.008)
for a, b in (
    ((-47.35, 4.6), (-47.25, -0.6)),
    ((-39.72, 4.9), (-39.95, -0.3)),
    ((-3.72, 7.1), (-3.72, 1.7)),
    ((0.05, 7.1), (0.12, 1.9)),
    ((15.35, 8.6), (15.0, 4.6)),
    ((18.55, 8.7), (18.7, 4.7)),
):
    railing(a, b)
br.build("Bruggen", M, C["Details"])
log("bruggen")

# ---------- gebouwen ----------
H.farm115(M, C["Boerderijen"])
H.farm117(M, C["Boerderijen"])
log("boerderijen")
n = len(H.generic(M, C["Omgeving"]))
log("omgeving", n)
exec(open(DEEL1_BRON + "/build2.py").read())
