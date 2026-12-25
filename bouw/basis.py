"""Inlezen van de open data en gedeelde hulpmiddelen. Meters, x=oost, y=noord, oorsprong RD (141150,463360)."""

from paden import *
import gzip, json, numpy as np, cv2, shapely, math, sys
from shapely.geometry import Polygon, MultiPolygon, LineString, Point, box
from shapely.ops import unary_union
from shapely import make_valid, STRtree

B = WERK + "/"
D = json.load(gzip.open(BRON + "/open_data.json.gz", "rt"))
LAG = json.load(open(BRON + "/lagen.json"))
LI = {l["naam"]: i for i, l in enumerate(LAG)}
LAAGPLEK = {i: l["plek"] for i, l in enumerate(LAG) if "plek" in l}
RAAM = {n: (LI["raam%d" % (k // 4)], k % 4) for k, n in enumerate([n for l in LAG if "raam" in l for n in l["raam"]])}
RUIT = 200  # ramen met kleine ruiten, getekend door de shader: r3x4 is drie breed en vier hoog, d3x4 heeft een donker raamhout
RAAM.update(
    {
        f"{c}{a}x{b}": (RUIT + 32 * i + 4 * (b - 1) + a - 1, 0)
        for i, c in enumerate("rd")
        for a in range(1, 5)
        for b in range(1, 8)
    }
)
RAAM.update(tee=(RUIT + 29, 0), dtee=(RUIT + 61, 0))  # boven twee ruiten, onder een
# 2048 m breed: de lichtkaart is dan precies 4096 punten, meer kan niet op elke telefoon
X0, Y0, X1, Y1 = -1378.0, -920.0, 670.0, 360.0


def pg(c):
    q = (
        Polygon(np.array(c[0], float) / 100, [np.array(h, float) / 100 for h in c[1:] if len(h) > 3])
        if len(c[0]) > 3
        else Polygon()
    )
    if not q.is_valid:
        q = make_valid(q)
    return q


def geo(t, c):
    return pg(c) if t == "Polygon" else unary_union([pg(x) for x in c]) if t == "MultiPolygon" else Polygon()


def parts(g, a=0.02):
    if g is None or g.is_empty:
        return []
    return [x for x in (g.geoms if hasattr(g, "geoms") else [g]) if x.geom_type == "Polygon" and x.area > a]


RES = 0.5
NX = int((X1 - X0) / RES)
NY = int((Y1 - Y0) / RES)


def raster(gs, val=1, res=RES, out=None):
    nx = int((X1 - X0) / res)
    ny = int((Y1 - Y0) / res)
    m = np.zeros((ny, nx), np.uint8) if out is None else out
    for g in (gs if isinstance(gs, (list, tuple)) else [gs]):
        for q in parts(g):
            f = lambda r: (
                np.stack([(np.array(r.coords)[:, 0] - X0) / res, (np.array(r.coords)[:, 1] - Y0) / res], 1) * 16
            ).astype(np.int32)
            if q.interiors:
                a, b, c, d = q.bounds
                i0, i1 = max(0, int((a - X0) / res) - 1), min(nx, int((c - X0) / res) + 2)
                j0, j1 = max(0, int((b - Y0) / res) - 1), min(ny, int((d - Y0) / res) + 2)
                if i1 <= i0 or j1 <= j0:
                    continue
                t = np.zeros((j1 - j0, i1 - i0), np.uint8)
                o = np.array([i0 * 16, j0 * 16], np.int32)
                cv2.fillPoly(t, [f(q.exterior) - o] + [f(h) - o for h in q.interiors], 1, shift=4)
                m[j0:j1, i0:i1][t > 0] = val
            else:
                cv2.fillPoly(m, [f(q.exterior)], int(val), shift=4)
    return m


def samp(R, x, y, res=RES):
    i = np.clip(((np.asarray(x) - X0) / res).astype(int), 0, R.shape[1] - 1)
    j = np.clip(((np.asarray(y) - Y0) / res).astype(int), 0, R.shape[0] - 1)
    return R[j, i]


def dist(m, res=RES):
    return cv2.distanceTransform((m == 0).astype(np.uint8), cv2.DIST_L2, 5) * res


# luchtfoto: uitsneden van 660x495 m, de westelijke rij (w) komt van uitbreiden.py
_L = {}
for j, y in enumerate((462440, 462870, 463300)):
    _L[("w", j)] = (139280 - 141150.0, y - 463360.0, cv2.imread(BRON + "/lucht" + f"/w_{j}.jpg")[..., ::-1])
for i, x in enumerate((139930, 140560, 141190)):
    for j, y in enumerate((462440, 462870, 463300)):
        _L[(i, j)] = (x - 141150.0, y - 463360.0, cv2.imread(BRON + "/lucht" + f"/{i}_{j}.jpg")[..., ::-1])


def lucht(x, y):
    """kleur (0..1) uit de luchtfoto op punten"""
    x, y = np.atleast_1d(np.asarray(x, float)), np.atleast_1d(np.asarray(y, float))
    out = np.full((len(x), 3), 0.4)
    for a, b, im in _L.values():
        h, w = im.shape[:2]
        u = (x - a) / 660 * w
        v = (495 - (y - b)) / 495 * h
        k = (u >= 2) & (u < w - 2) & (v >= 2) & (v < h - 2)
        out[k] = im[v[k].astype(int), u[k].astype(int)] / 255.0
    return out
