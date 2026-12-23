"""Rasters en vlakken voor het terrein, uit BGT-data. Meters t.o.v. RD (141150,463360)."""

import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from paden import *
import sys

sys.path.insert(0, DEEL1_BRON)
sys.path.insert(0, DEEL1_BRON)
import numpy as np, cv2, bgt
from shapely.geometry import Polygon, MultiPolygon, LineString, box, Point
from shapely.ops import unary_union, triangulate
from shapely import make_valid, STRtree
import shapely

X0, X1, Y0, Y1 = -195.0, 185.0, -60.0, 75.0
RES = 0.1
NX = int((X1 - X0) / RES)
NY = int((Y1 - Y0) / RES)


def pg(p):
    q = make_valid(Polygon(p))
    if q.geom_type != "Polygon":
        ps = [g for g in getattr(q, "geoms", [q]) if g.geom_type in ("Polygon", "MultiPolygon")]
        q = unary_union(ps)
    return q


def polys(g):
    if g.is_empty:
        return []
    return [x for x in (g.geoms if hasattr(g, "geoms") else [g]) if x.geom_type == "Polygon" and x.area > 0.02]


WATER = [pg(p) for p in bgt.WATER]
ASPH = [pg(p) for p in bgt.ASPHALT]
BIKE = [pg(p) for p in bgt.BIKE]
WALK = [pg(p) for p in bgt.SIDEWALK]
DRIVE = [pg(p) for p in bgt.DRIVE]
DECK = [pg(p) for p in bgt.DECK]
BROAD = [pg(p) for p in bgt.BRICKROAD]
P = lambda *a: Polygon(a)
# erven: afgelezen van de luchtfoto
YARD = [
    P(
        (-47.5, 3.8),
        (-39.7, 4.3),
        (-37.8, 10),
        (-33.6, 17.6),
        (-31.0, 24.5),
        (-27.4, 37.2),
        (-25, 58),
        (-31, 62),
        (-40, 40),
        (-39.6, 34.6),
        (-46.5, 12.0),
    ),
    P((-68, 38), (-52, 39.5), (-40, 36), (-39, 40), (-50, 43.2), (-64, 47.6)),
    P((15.0, 8.1), (18.7, 8.3), (20.5, 16.6), (14.4, 17.0)),
    P((-120.4, 5), (-124.8, 6.4), (-133, 9), (-133, 16), (-126, 16.2), (-113, 15), (-109, 6), (-119.7, 6.2)),
    P((112, 21.3), (116.8, 22.8), (116, 25.2), (114.5, 33), (112.5, 45), (116, 60), (106, 70), (103.5, 45), (105, 33)),
    P((166.2, 40.8), (174, 42.8), (178.5, 52), (182, 70), (178.8, 70.5), (170.8, 49.5)),
    P((26, -9.6), (34.6, -9.3), (33.8, -33), (25, -34)),
]
GRAV = [
    P(
        (-3.8, 6.5),
        (0.2, 6.7),
        (1.4, 18),
        (4.3, 33.6),
        (10.3, 38),
        (15, 56),
        (9, 58),
        (9.4, 49),
        (3.7, 34.2),
        (-6.5, 38),
        (-9, 34),
        (-5.5, 18),
    ),
    P((18, -9.8), (25, -9.3), (23.5, -34), (18, -60), (13, -60), (17.5, -30)),
    P((-22.2, -14.2), (-25.2, -14.6), (-26.8, -32), (-24.5, -50), (-19, -50), (-20, -30)),
    P((87, 1.5), (110, 8.3), (112, 3), (107, -6), (106.5, -28), (103, -29), (103.5, -6), (88, -2.5)),
    P((162.5, 25.5), (169.4, 25), (165, 12), (157, -10), (152, -30), (146.5, -27), (151.5, -10), (159, 12)),
]
PATHF = [P((-5.9, -12.0), (-2.7, -11.8), (-19.4, -60), (-23, -60))]  # veldpad, betonplaat
U = unary_union
water = U(WATER)
hard = U(ASPH + BIKE + WALK + DRIVE + DECK + BROAD + YARD)
gravel = U(GRAV + [pg(p) for p in bgt.GRAVEL]).difference(hard).difference(water)
dicht = lambda q, r: q.buffer(r, join_style=2).buffer(-r, join_style=2)
asph = U(ASPH)
overig = U(WALK + DRIVE + DECK + BROAD + YARD)
bike = dicht(U(ASPH + BIKE), 0.30).difference(asph).difference(overig)  # kieren tussen asfalt en fietsstrook dichten
walk = U(WALK).difference(U(ASPH + BIKE))
drive = U(DRIVE).difference(U(ASPH + BIKE + WALK)).difference(water)
deck = U(DECK).difference(U(DRIVE + ASPH + BIKE))
broad = U(BROAD).difference(U(ASPH + BIKE + WALK))
yard = U(YARD).difference(U(DECK + DRIVE + ASPH + BIKE + WALK + BROAD)).difference(water)
voeg = dicht(U([asph, bike, overig]), 0.35).difference(U([asph, bike, overig])).difference(water.buffer(0.05))
hard = U([hard, bike, voeg])
fpath = U(PATHF).difference(U(WALK + DRIVE))
hedge = [pg(p).difference(U(ASPH + BIKE + WALK + DRIVE)) for p in bgt.HEDGE]


def raster(g):
    m = np.zeros((NY, NX), np.uint8)
    for q in polys(g):
        ex = (np.array([[(x - X0) / RES, (y - Y0) / RES] for x, y in q.exterior.coords]) * 16).astype(np.int32)
        ho = [
            (np.array([[(x - X0) / RES, (y - Y0) / RES] for x, y in r.coords]) * 16).astype(np.int32)
            for r in q.interiors
        ]
        t = np.zeros_like(m)
        cv2.fillPoly(t, [ex] + ho, 1, shift=4)
        m |= t
    return m


def dist(m):
    return cv2.distanceTransform((m == 0).astype(np.uint8), cv2.DIST_L2, 5) * RES


def sm(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def fbm(shape, scale, seed, oct=4):
    rng = np.random.default_rng(seed)
    o = np.zeros(shape, np.float32)
    a = 1
    tot = 0
    for k in range(oct):
        s = scale / (2**k)
        h = max(2, int(shape[0] * RES / s) + 2)
        w = max(2, int(shape[1] * RES / s) + 2)
        o += a * cv2.resize(rng.random((h, w)).astype(np.float32), (shape[1], shape[0]), interpolation=cv2.INTER_CUBIC)
        tot += a
        a *= 0.5
    return o / tot


MW = raster(water)
MH = raster(hard)
MG = raster(gravel.union(fpath))
pil = [LineString(p) for p in bgt.PILING]
mp = np.zeros((NY, NX), np.uint8)
for l in pil:
    q = (np.array([[(x - X0) / RES, (y - Y0) / RES] for x, y in l.coords]) * 16).astype(np.int32)
    cv2.polylines(mp, [q], False, 1, 1, shift=4)
dw = dist(MW)
di = cv2.distanceTransform(MW, cv2.DIST_L2, 5) * RES
dp = dist(mp)
dh = dist(MH)
dg = dist(MG)
mdeck = raster(deck.buffer(0.3))
ddk = dist(mdeck)
ZW = -0.72
yy, xx = np.mgrid[0:NY, 0:NX].astype(np.float32)
xx = xx * RES + X0
yy = yy * RES + Y0
# wegas (y als functie van x) om noord en zuid te scheiden
ax = np.array([-200, -165, -131, -105, -80, -60, -30, 0, 33, 60, 72, 85, 103, 177, 200.0])
ay = np.array([0.5, -1.5, -3.3, -5.2, -7.3, -8.1, -7.3, -4.2, -0.8, 2.7, 4.9, 7.4, 11.5, 33, 39.8])
AX = np.interp(xx[0], ax, ay)[None, :].astype(np.float32)
north = yy > AX
n1 = fbm((NY, NX), 9, 1)
n2 = fbm((NY, NX), 1.6, 2)
n3 = fbm((NY, NX), 28, 3)
land = np.where(
    north, np.where(yy > AX + 9.0, -0.08 - 0.16 * sm(9, 24, yy - AX), -0.03), -0.03 - 0.20 * sm(6.5, 16, AX - yy)
)
land = land + 0.10 * (n3 - 0.5) * sm(4, 14, np.abs(yy - AX)) + 0.05 * (n1 - 0.5) + 0.022 * (n2 - 0.5)
pside = (dp < dw + 0.22) & (MW == 0)  # achter beschoeiing
bank = ZW + 0.03 + (land - ZW - 0.03) * np.power(sm(0, 2.3, dw), 0.8)
Z = np.where(pside, land, bank)
Z = np.where((MW == 0) & pside & (dp < 0.42), np.minimum(Z, ZW - 0.2), Z)  # strook wordt los gelegd
Z = np.where(MW > 0, ZW - 0.04 - 0.75 * sm(0, 0.9, di), Z)
kk = sm(0.0, 0.5, dh) * sm(0.0, 0.4, dg)
Z = np.where(MW > 0, Z, -0.05 * (1 - kk) + Z * kk)
Z = np.where((MH > 0) | (MG > 0), -0.07, Z)
Z = np.where(mdeck > 0, ZW - 0.8, Z)
Z = Z.astype(np.float32)


def samp(R, x, y):
    i = np.clip(((np.asarray(x) - X0) / RES).astype(int), 0, NX - 1)
    j = np.clip(((np.asarray(y) - Y0) / RES).astype(int), 0, NY - 1)
    return R[j, i]


def bil(R, x, y):
    u = np.clip((np.asarray(x, float).ravel() - X0) / RES - 0.5, 0, NX - 1.001)
    v = np.clip((np.asarray(y, float).ravel() - Y0) / RES - 0.5, 0, NY - 1.001)
    i = u.astype(int)
    j = v.astype(int)
    fu = u - i
    fv = v - j
    R = np.asarray(R, np.float32)
    return (R[j, i] * (1 - fu) + R[j, i + 1] * fu) * (1 - fv) + (R[j + 1, i] * (1 - fu) + R[j + 1, i + 1] * fu) * fv


def tess(g, cell):
    """vlak opdelen in rastercellen -> V,F(driehoeken)"""
    V = []
    F = []
    nv = 0
    for q in polys(g):
        a, b, c, d = q.bounds
        gx = np.arange(np.floor(a / cell) * cell, c + cell, cell)
        gy = np.arange(np.floor(b / cell) * cell, d + cell, cell)
        xx_, yy_ = np.meshgrid(gx, gy)
        cells = shapely.box(xx_.ravel(), yy_.ravel(), xx_.ravel() + cell, yy_.ravel() + cell)
        shapely.prepare(q)
        ins = shapely.contains_properly(q, cells)
        hit = shapely.intersects(q, cells) & ~ins
        lo = np.stack([xx_.ravel()[ins], yy_.ravel()[ins]], 1)
        n = len(lo)
        if n:
            v = np.concatenate([lo, lo + [cell, 0], lo + [cell, cell], lo + [0, cell]], 1).reshape(-1, 2)
            V.append(v)
            i = np.arange(n) * 4 + nv
            F.append(np.stack([i, i + 1, i + 2], 1))
            F.append(np.stack([i, i + 2, i + 3], 1))
            nv += len(v)
        for s in shapely.intersection(q, cells[hit]):
            for r in [
                k for k in (s.geoms if hasattr(s, "geoms") else [s]) if k.geom_type == "Polygon" and k.area > 1e-7
            ]:
                import mapbox_earcut as me

                co = np.array(r.exterior.coords)[:-1]
                rings = [len(co)]
                for h in r.interiors:
                    hc = np.array(h.coords)[:-1]
                    co = np.vstack([co, hc])
                    rings.append(len(co))
                t = me.triangulate_float64(co, np.array(rings, np.uint32)).reshape(-1, 3).astype(int)
                A = co[t]
                ar = np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0])
                t[ar < 0] = t[ar < 0][:, ::-1]
                V.append(co)
                F.append(t + nv)
                nv += len(co)
    return (np.vstack(V), np.vstack(F)) if V else (np.zeros((0, 2)), np.zeros((0, 3), int))


if __name__ == "__main__":
    im = np.zeros((NY, NX, 3), np.uint8)
    im[:] = (60, 120, 60)
    im[(dw < 2.3) & ~pside] = (70, 150, 90)
    for g, c in (
        (gravel, (150, 170, 190)),
        (fpath, (170, 170, 170)),
        (yard, (120, 130, 190)),
        (broad, (100, 110, 170)),
        (walk, (180, 180, 180)),
        (drive, (110, 120, 170)),
        (asph, (90, 90, 90)),
        (bike, (60, 60, 130)),
        (deck, (90, 140, 220)),
        (water, (140, 70, 20)),
    ):
        im[raster(g) > 0] = c
    for h in hedge:
        im[raster(h) > 0] = (30, 80, 20)
    im[mp > 0] = (0, 0, 255)
    for x, y in bgt.TREES:
        if X0 < x < X1 and Y0 < y < Y1:
            cv2.circle(im, (int((x - X0) / RES), int((y - Y0) / RES)), 5, (0, 255, 255), -1)
    for x, y in bgt.LAMPS:
        cv2.circle(im, (int((x - X0) / RES), int((y - Y0) / RES)), 6, (255, 255, 255), 2)
    c = im[int((-30 - Y0) / RES) : int((60 - Y0) / RES), int((-115 - X0) / RES) : int((35 - X0) / RES)][::-1]
    cv2.imwrite("/home/claude/out/ground.png", c)
    z = ((Z + 1.6) / 1.7 * 255).clip(0, 255).astype(np.uint8)
    cv2.imwrite(
        "/home/claude/out/height.png",
        z[int((-15 - Y0) / RES) : int((20 - Y0) / RES), int((-115 - X0) / RES) : int((35 - X0) / RES)][::-1],
    )
    print(Z.min(), Z.max(), c.shape)
