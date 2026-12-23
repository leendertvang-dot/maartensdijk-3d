"""Haalt de scene van deel 1 uit het Blender-bestand: vlakken met materiaal, dakvlakken en plekken van planten."""

import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from paden import *
import sys, pickle

sys.path.insert(0, DEEL1_BRON)
import bpy, numpy as np
import houses as H, materials

R = {"mesh": [], "punt": {}, "dak": [], "haag": []}
bpy.ops.wm.read_factory_settings(use_empty=True)
echt = H.tiles


def tiles(name, poly, O, U, S, mat, coll, w=0.205, c=0.315, lift=0.018, seed=0):
    R["dak"].append(
        (
            name,
            poly.wkb if hasattr(poly, "wkb") else poly,
            np.array(O, float),
            np.array(U, float),
            np.array(S, float),
            mat.name,
        )
    )
    if "115_dak" in name or "dak_voor" in name:  # onderste rij pannen echt gemodelleerd
        import shapely.geometry as sg

        a, b, c_, d = poly.bounds
        echt("rand_" + name, poly.intersection(sg.box(a, b - 0.01, c_, b + 0.30)), O, U, S, mat, coll, w, c, lift, seed)


H.tiles = tiles
M = materials.all_materials()
c = bpy.data.collections.new("x")
bpy.context.scene.collection.children.link(c)
for f in (H.farm115, H.farm117):
    try:
        f(M, c)
    except Exception as e:
        print("let op", f.__name__, repr(e)[:200])


def haal(o, naam=None):
    me = o.data
    me.calc_loop_triangles()
    n = len(me.loop_triangles)
    li = np.zeros(n * 3, np.int32)
    me.loop_triangles.foreach_get("loops", li)
    vi = np.zeros(n * 3, np.int32)
    me.loop_triangles.foreach_get("vertices", vi)
    mi = np.zeros(n, np.int32)
    me.loop_triangles.foreach_get("material_index", mi)
    V = np.zeros(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get("co", V)
    V = V.reshape(-1, 3)
    W = np.array(o.matrix_world)
    V = V @ W[:3, :3].T + W[:3, 3]
    N = np.zeros(len(me.loops) * 3, np.float32)
    me.corner_normals.foreach_get("vector", N)
    N = N.reshape(-1, 3) @ np.linalg.inv(W[:3, :3])
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    U = np.zeros((len(me.loops), 2), np.float32)
    if me.uv_layers:
        u = np.zeros(len(me.loops) * 2, np.float32)
        me.uv_layers[0].data.foreach_get("uv", u)
        U = u.reshape(-1, 2)
    mn = [m.name for m in me.materials]
    for k in range(max(1, len(mn))):
        q = np.repeat(mi == k, 3)
        if q.any():
            R["mesh"].append([naam or o.name, mn[k] if mn else "", V[vi[q]].astype(np.float32), N[li[q]], U[li[q]]])


for o in list(c.objects):
    if o.name.startswith("rand_"):
        haal(o)
bpy.ops.wm.open_mainfile(filepath=WERK + "/deel1.blend")
for cn in ("Boerderijen", "Details", "Water"):
    for o in bpy.data.collections[cn].objects:
        if (
            o.type != "MESH"
            or not len(o.data.polygons)
            or "_dak_" in o.name
            or "schuurdak" in o.name
            or o.name == "Wetering"
        ):
            continue
        haal(o)
for o in bpy.data.objects:
    if o.type != "MESH" or len(o.data.polygons) or not len(o.data.vertices):
        continue
    if o.name.split("_")[0] in (
        "eik1",
        "eik3",
        "eik5",
        "eik6",
        "eik7",
        "eik8",
        "fruit0",
        "fruit1",
        "fruit2",
        "rodo",
        "sering",
        "struik0",
        "struik1",
    ):
        continue
    me = o.data
    n = len(me.vertices)
    V = np.zeros(n * 3, np.float32)
    me.vertices.foreach_get("co", V)
    d = {"p": V.reshape(-1, 3)}
    for a in me.attributes:
        if a.name in ("rot",):
            x = np.zeros(n * 3, np.float32)
            a.data.foreach_get("vector", x)
            d["rot"] = x.reshape(-1, 3)
        elif a.name in ("sch", "var", "rnd"):
            x = np.zeros(n, np.float32 if a.name != "var" else np.int32)
            a.data.foreach_get("value", x)
            d[a.name] = x
    ci = ""
    for m in o.modifiers:
        if m.type == "NODES" and m.node_group:
            for nd in m.node_group.nodes:
                if nd.type == "COLLECTION_INFO" and nd.inputs[0].default_value:
                    ci += nd.inputs[0].default_value.name + " "
    d["bron"] = ci
    R["punt"][o.name] = d
for o in bpy.data.objects:
    if o.name.startswith("Haagkern") and len(o.data.vertices):
        V = np.zeros(len(o.data.vertices) * 3, np.float32)
        o.data.vertices.foreach_get("co", V)
        R["haag"].append(V.reshape(-1, 3))
# grote muurvlakken fijner verdelen en holteschaduw per hoekpunt uitrekenen
from mathutils.bvhtree import BVHTree
from mathutils import Vector


def fijner(V, N, U, L=0.85):
    for _ in range(9):
        T = V.reshape(-1, 3, 3)
        n = T.shape[0]
        l = np.linalg.norm(T - np.roll(T, -1, 1), axis=2) > L
        if not l.any():
            break
        M = (T + np.roll(T, -1, 1)) / 2
        TN = N.reshape(-1, 3, 3)
        MN = (TN + np.roll(TN, -1, 1)) / 2
        TU = U.reshape(-1, 3, 2)
        MU = (TU + np.roll(TU, -1, 1)) / 2
        oV = []
        oN = []
        oU = []
        for i in range(n):
            P = [(T[i, k], TN[i, k], TU[i, k]) for k in range(3)]
            Q = [(M[i, k], MN[i, k], MU[i, k]) for k in range(3)]
            e = l[i]
            s_ = e.sum()
            if s_ == 0:
                t = [(P[0], P[1], P[2])]
            elif s_ == 3:
                t = [(P[0], Q[0], Q[2]), (Q[0], P[1], Q[1]), (Q[2], Q[1], P[2]), (Q[0], Q[1], Q[2])]
            elif s_ == 1:
                k = int(np.argmax(e))
                a_, b_, c_ = P[k], P[(k + 1) % 3], P[(k + 2) % 3]
                t = [(a_, Q[k], c_), (Q[k], b_, c_)]
            else:
                k = int(np.argmin(e))
                a_, b_, c_ = P[k], P[(k + 1) % 3], P[(k + 2) % 3]
                q1, q2 = Q[(k + 1) % 3], Q[(k + 2) % 3]
                t = [(q1, c_, q2), (a_, b_, q1), (a_, q1, q2)]
            for tr in t:
                for v in tr:
                    oV.append(v[0])
                    oN.append(v[1])
                    oU.append(v[2])
        V, N, U = np.array(oV, np.float32), np.array(oN, np.float32), np.array(oU, np.float32)
    return V, N, U


for m in R["mesh"]:
    if "Boerderij" in m[0] and m[1] in (
        "Baksteen_boerderij",
        "Baksteen_rood",
        "Baksteen_oud",
        "Stucwerk",
        "Plint_wit",
        "Plint_donker",
    ):
        m[2], m[3], m[4] = fijner(*m[2:5])
A = [m[2] for m in R["mesh"] if ("Boerderij" in m[0] or "Details" in m[0]) and m[1] not in ("Draad",)]
import mapbox_earcut as ec, shapely

for n_, w_, O, U_, S_, ma in R["dak"]:
    g = shapely.from_wkb(w_)
    for q in (g.geoms if hasattr(g, "geoms") else [g]):
        P = np.array(q.exterior.coords)[:-1]
        rr = [P] + [np.array(h.coords)[:-1] for h in q.interiors]
        PP = np.concatenate(rr)
        I = ec.triangulate_float64(PP, np.cumsum([len(x) for x in rr]).astype(np.uint32))
        A.append((O + PP[I][:, :1] * U_ + PP[I][:, 1:] * S_).astype(np.float32))
A.append(
    np.array(
        [
            (-300, -300, -0.02),
            (300, -300, -0.02),
            (300, 300, -0.02),
            (-300, -300, -0.02),
            (300, 300, -0.02),
            (-300, 300, -0.02),
        ],
        np.float32,
    )
)
A = np.concatenate(A)
bv = BVHTree.FromPolygons([tuple(map(float, v)) for v in A], [(i, i + 1, i + 2) for i in range(0, len(A), 3)])
print("driehoeken voor holte", len(A) // 3)
# binnenstebuiten staande vlakken omdraaien: kijk welke kant naar buiten ziet
nk = 0
for m in R["mesh"]:
    if "Boerderij" not in m[0] and "Details" not in m[0]:
        continue
    T_ = m[2].reshape(-1, 3, 3).astype(float)
    c = T_.mean(1)
    n = np.cross(T_[:, 1] - T_[:, 0], T_[:, 2] - T_[:, 0])
    l = np.linalg.norm(n, axis=1)
    n /= np.maximum(l, 1e-9)[:, None]
    gi = np.arange(22)
    r2 = (gi + 0.5) / 22
    D_ = np.c_[np.sqrt(r2) * np.cos(gi * 2.39996), np.sqrt(r2) * np.sin(gi * 2.39996), np.sqrt(1 - r2)]
    fl = np.zeros(len(T_), bool)
    tw = fl.copy()
    for j in range(len(T_)):
        if l[j] < 1e-9:
            continue
        t = np.cross(n[j], [0, 0, 1.0] if abs(n[j][2]) < 0.9 else [1.0, 0, 0])
        t /= np.linalg.norm(t)
        b = np.cross(n[j], t)
        u = [0, 0]
        for q, sg in enumerate((1, -1)):
            o = Vector(c[j] + n[j] * 0.008 * sg)
            for d in D_:
                if bv.ray_cast(o, Vector(t * d[0] + b * d[1] + n[j] * d[2] * sg), 60.0)[0] is None:
                    u[q] += 1
        fl[j] = u[1] > u[0] + 1
        tw[j] = min(u) >= 3 or max(u) < 2
    if fl.any():
        i = np.arange(len(T_) * 3).reshape(-1, 3)
        i[fl] = i[fl][:, ::-1]
        i = i.reshape(-1)
        for q in (2, 3, 4):
            m[q] = m[q][i]
        nk += fl.sum()
    if tw.any() and m[1] not in ("Draad", "Kei_wit", "Terracotta"):  # van twee kanten zichtbaar: achterkant erbij
        i = np.arange(len(T_) * 3).reshape(-1, 3)[tw][:, ::-1].reshape(-1)
        for q in (2, 3, 4):
            m[q] = np.concatenate([m[q], m[q][i] * (-1 if q == 3 else 1)])
    # normalen laten kloppen met de kant van het vlak
    T_ = m[2].reshape(-1, 3, 3).astype(float)
    n = np.cross(T_[:, 1] - T_[:, 0], T_[:, 2] - T_[:, 0])
    s = np.sign((np.repeat(n, 3, 0) * m[3]).sum(1))
    m[3] = m[3] * np.where(s < 0, -1, 1)[:, None].astype(np.float32)
print("omgedraaid", nk)
K = 40
gi = np.arange(K)
r2 = (gi + 0.5) / K
ph = gi * 2.39996
D = np.c_[np.sqrt(r2) * np.cos(ph), np.sqrt(r2) * np.sin(ph), np.sqrt(1 - r2)]
mx = 2.2
WAND = (
    "Baksteen_boerderij",
    "Baksteen_rood",
    "Baksteen_oud",
    "Stucwerk",
    "Plint_wit",
    "Plint_donker",
    "Bodem",
    "Klinkers",
)
WITTE = ("Verf_wit", "Windveer_wit", "Verf_creme", "Kei_wit", "Stucwerk", "Plint_wit")
for m in R["mesh"]:
    V_ = m[2].reshape(-1, 3, 3).astype(float)
    if m[1] not in WAND:
        V_ = V_ * 0.66 + V_.mean(1, keepdims=True) * 0.34
    V_ = V_.reshape(-1, 3)
    key = np.round(np.c_[V_ * 200, m[3] * 20]).astype(np.int64)
    _, f, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    inv = inv.reshape(-1)
    ao = np.ones(len(f), np.float32)
    mx = 2.2 if m[1] in WAND else 0.9
    if m[1] in ("Draad", "Bodem", "Beschoeiing_hout"):
        m.append(ao[inv])
        continue
    for j, q in enumerate(f):
        n = m[3][q].astype(float)
        t = np.cross(n, [0, 0, 1.0] if abs(n[2]) < 0.9 else [1.0, 0, 0])
        t /= np.linalg.norm(t)
        b = np.cross(n, t)
        o = Vector(V_[q] + n * 0.012)
        s_ = 0.0
        for d in D:
            h = bv.ray_cast(o, Vector(t * d[0] + b * d[1] + n * d[2]), mx)
            if h[0] is not None:
                s_ += (1 - h[3] / mx) ** 0.7
        ao[j] = 1 - s_ / K
    al = 0.72 if m[1] in WITTE else 0.25
    ao = ao / (1 - al * (1 - ao))
    m.append(ao[inv])
pickle.dump(R, open(WERK + "/deel1.pkl", "wb"))
print("daken", [(x[0], x[5]) for x in R["dak"]])
t = {}
for n, m, V, N, U, a in R["mesh"]:
    t.setdefault(m, [0, 0])
    t[m][0] += len(V) // 3
    t[m][1] = round(float(a.mean()), 2)
print("materialen", t)
for n, d in R["punt"].items():
    print(
        n,
        len(d["p"]),
        d["bron"],
        np.bincount(d["var"]).tolist() if "var" in d else "",
        d["p"].min(0).round(0).tolist(),
        d["p"].max(0).round(0).tolist(),
        "sch",
        d["sch"].min().round(2) if "sch" in d else "",
        d["sch"].max().round(2) if "sch" in d else "",
    )
