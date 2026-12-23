"""Plantkaartjes uit de echte modellen van deel 1: zuivere kleur + dekking, en een richtingskaart per blaadje."""

import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from paden import *
import bpy, numpy as np, math, sys, cv2
import os

ALLEEN = os.environ.get("ALLEEN")
VD = WERK + "/veg" + "/"
OUT = WERK + "/k2/"
PX = 512
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
S.render.engine = "CYCLES"
S.cycles.samples = 48
S.cycles.use_denoising = False
S.cycles.max_bounces = 0
S.cycles.filter_width = 1.1
S.render.film_transparent = True
S.render.resolution_x = S.render.resolution_y = PX
S.render.image_settings.color_mode = "RGBA"
S.render.image_settings.compression = 10
S.world = bpy.data.worlds.new("w")


def mat(n, normaal):
    m = bpy.data.materials.new(n)
    m.use_nodes = True
    N = m.node_tree.nodes
    L = m.node_tree.links
    N.clear()
    o = N.new("ShaderNodeOutputMaterial")
    e = N.new("ShaderNodeEmission")
    L.new(e.outputs[0], o.inputs[0])
    if not normaal:
        a = N.new("ShaderNodeVertexColor")
        a.layer_name = "c"
        L.new(a.outputs[0], e.inputs[0])
        return m
    g = N.new("ShaderNodeNewGeometry")
    s = N.new("ShaderNodeSeparateXYZ")
    L.new(g.outputs["Normal"], s.inputs[0])
    c = N.new("ShaderNodeCombineXYZ")
    f = lambda i, t, k, b: (
        lambda q: (
            q.__setattr__("operation", "MULTIPLY_ADD"),
            L.new(s.outputs[i], q.inputs[0]),
            q.inputs[1].__setattr__("default_value", k),
            q.inputs[2].__setattr__("default_value", b),
            L.new(q.outputs[0], c.inputs[t]),
        )
    )(N.new("ShaderNodeMath"))
    f(0, 0, 0.5, 0.5)
    f(2, 1, 0.5, 0.5)
    f(1, 2, -0.5, 0.5)
    L.new(c.outputs[0], e.inputs[0])
    return m  # beeldvlak: x rechts, z omhoog, -y naar de kijker


def mat3():  # rood = kenmerk per blaadje, groen = diepte in het kaartje (1 = voorkant)
    m = bpy.data.materials.new("i")
    m.use_nodes = True
    N = m.node_tree.nodes
    L = m.node_tree.links
    N.clear()
    o = N.new("ShaderNodeOutputMaterial")
    e = N.new("ShaderNodeEmission")
    L.new(e.outputs[0], o.inputs[0])
    a = N.new("ShaderNodeVertexColor")
    a.layer_name = "i"
    L.new(a.outputs[0], e.inputs[0])
    return m


MK, MN, MI = mat("k", 0), mat("n", 1), mat3()
cam = bpy.data.cameras.new("c")
co = bpy.data.objects.new("c", cam)
S.collection.objects.link(co)
S.camera = co
cam.type = "ORTHO"
K = np.load(VD + "klein.npz")
rng = np.random.default_rng(3)


def vorm(soort, n=9):
    t = np.linspace(0, 1, n)
    w = {
        "eik": 0.23 * np.sin(np.pi * t**1.25) ** 0.8 * (1 + 0.40 * np.sin(2 * np.pi * 3.2 * t - 0.6)) + 0.012,
        "rond": 0.38 * np.sin(np.pi * t**0.62) ** 0.85,
        "ovaal": 0.25 * np.sin(np.pi * t**0.8) ** 0.9,
        "smal": 0.11 * np.sin(np.pi * t**0.8) ** 0.9,
    }[soort]
    z = -0.20 * (t - 0.35) ** 2
    V = (
        [(t[i], 0, z[i]) for i in range(n)]
        + [(t[i], w[i], z[i] + 0.28 * w[i]) for i in range(n)]
        + [(t[i], -w[i], z[i] + 0.28 * w[i]) for i in range(n)]
    )
    F = []
    for i in range(n - 1):
        F += [(i, i + 1, n + i + 1), (i, n + i + 1, n + i), (i, 2 * n + i + 1, i + 1), (i, 2 * n + i, 2 * n + i + 1)]
    return np.array(V), np.array(F)


def eul(e):
    cx, cy, cz = np.cos(e).T
    sx, sy, sz = np.sin(e).T
    R = np.empty((len(e), 3, 3))
    R[:, 0, 0] = cy * cz
    R[:, 0, 1] = sx * sy * cz - cx * sz
    R[:, 0, 2] = cx * sy * cz + sx * sz
    R[:, 1, 0] = cy * sz
    R[:, 1, 1] = sx * sy * sz + cx * cz
    R[:, 1, 2] = cx * sy * sz - sx * cz
    R[:, 2, 0] = -sy
    R[:, 2, 1] = sx * cy
    R[:, 2, 2] = cx * cy
    return R


def zet(p, R, s, col, vf):
    v, f = vf
    n = len(p)
    k = len(v)
    V = np.einsum("nij,kj->nki", R, v) * np.asarray(s)[:, None, None] + np.asarray(p)[:, None, :]
    return (
        V.reshape(-1, 3),
        (f[None] + np.arange(n)[:, None, None] * k).reshape(-1, 3),
        np.repeat(np.asarray(col, float), k, 0),
    )


def render(naam, delen, cx, cz, maat):
    for ob in [x for x in S.collection.objects if x.type == "MESH"]:
        bpy.data.objects.remove(ob)
    V = []
    F = []
    C = []
    n = 0
    for v, f, c in delen:
        V.append(v)
        F.append(np.asarray(f) + n)
        C.append(c)
        n += len(v)
    V, F, C = map(np.concatenate, (V, F, C))
    me = bpy.data.meshes.new("x")
    me.vertices.add(len(V))
    me.vertices.foreach_set("co", V.astype(np.float32).ravel())
    me.loops.add(F.size)
    me.loops.foreach_set("vertex_index", F.astype(np.int32).ravel())
    me.polygons.add(len(F))
    me.polygons.foreach_set("loop_start", np.arange(0, F.size, 3, dtype=np.int32))
    me.polygons.foreach_set("loop_total", np.full(len(F), 3, np.int32))
    me.update()
    me.validate()
    a = me.color_attributes.new("c", "FLOAT_COLOR", "POINT")
    a.data.foreach_set("color", np.c_[np.clip(C, 0, 1), np.ones(len(C))].astype(np.float32).ravel())
    q_ = np.round(C * 4096).astype(np.int64)
    h_ = np.sin(q_ @ np.array([12.9898, 78.233, 37.719])) * 43758.5453
    h_ -= np.floor(h_)
    b = me.color_attributes.new("i", "FLOAT_COLOR", "POINT")
    b.data.foreach_set(
        "color",
        np.c_[h_, np.clip(0.5 - V[:, 1] / maat, 0, 1), np.zeros(len(V)), np.ones(len(V))].astype(np.float32).ravel(),
    )
    me.materials.append(MK)
    ob = bpy.data.objects.new("x", me)
    S.collection.objects.link(ob)
    co.location = (cx, -20, cz)
    co.rotation_euler = (math.pi / 2, 0, 0)
    cam.ortho_scale = maat
    if ALLEEN is None:
        S.cycles.samples = 48
        S.view_settings.view_transform = "Standard"
        S.render.filepath = OUT + naam + "_k"
        bpy.ops.render.render(write_still=True)
        me.materials[0] = MN
        S.view_settings.view_transform = "Raw"
        S.render.filepath = OUT + naam + "_n"
        bpy.ops.render.render(write_still=True)
    me.materials[0] = MI
    S.view_settings.view_transform = "Raw"
    S.cycles.samples = 1
    S.cycles.filter_width = 0.01
    S.render.filepath = OUT + naam + "_i"
    bpy.ops.render.render(write_still=True)
    S.cycles.filter_width = 1.1


mix = lambda a, b, t: np.asarray(a)[None] * (1 - t[:, None]) + np.asarray(b)[None] * t[:, None]


def kluit(
    npz, seed, R, dk, li, vf, sch=1.0, dep=(0.55, 0.92), dun=1.0, fl=None, schors=(0.060, 0.048, 0.036), bdun=1.0
):
    """een stuk uit de echte kroon, met twijgen"""
    d = np.load(VD + npz + ".npz")
    r = np.random.default_rng(seed)
    P = d["hi_p"]
    de = d["hi_dep"]
    k0 = np.where((de > dep[0]) & (de < dep[1]))[0]
    best = None
    for j in r.choice(k0, 60):
        n = (np.linalg.norm(P - P[j], axis=1) < R * 0.8).sum()
        if best is None or n > best[0]:
            best = (n, j)
    c = P[best[1]]
    q = P - c
    a = np.arctan2(q[:, 2], q[:, 0])
    l = np.linalg.norm(q, axis=1)
    h = r.uniform(0, 6, 4)
    lim = R * (0.82 + 0.10 * np.sin(3 * a + h[0]) + 0.08 * np.sin(5 * a + h[1]) + 0.06 * np.sin(9 * a + h[2]))
    k = (l < lim) & (r.random(len(P)) < dun)
    ra = d["hi_rnd"][k]
    t = np.clip(ra * 0.85 + r.random(k.sum()) * 0.25 - 0.05, 0, 1)
    o = [zet(q[k], eul(d["hi_e"][k]), d["hi_s"][k] * sch, mix(dk, li, t), vf)]
    vn = next((k for k in ("v2", "v1", "v") if k in d.files), None)
    fn = None if vn is None else "f" + vn[1:]
    F = np.zeros((0, 3), int)
    if vn:
        V = d[vn] - c
        F = d[fn]
        F = F[(np.linalg.norm(V[F].reshape(-1, 3), axis=1) < R * 0.86).reshape(F.shape).all(1)]
    if len(F):
        F = np.vstack([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]) if F.shape[1] == 4 else F
        u, i = np.unique(F, return_inverse=True)
        o.append((V[u], i.reshape(F.shape), np.tile(schors, (len(u), 1))))
    print(npz, "bladeren", k.sum())
    if fl:
        q = d["fl_p"] - c
        l = np.linalg.norm(q, axis=1)
        k = (l < R * 0.86) & (r.random(len(l)) < bdun)
        v, f = K["bloesem|V"], K["bloesem|F"]
        v = v / np.abs(v).max()
        q = q[k]
        if fl[0] == "tros":
            m = fl[3]
            off = r.normal(0, 1, (len(q), m, 3))
            off /= np.linalg.norm(off, axis=2)[..., None]
            off[..., 2] = np.abs(off[..., 2]) * 0.8
            p = (q[:, None] + off * fl[4]).reshape(-1, 3)
            e = r.uniform(0, 6.28, (len(p), 3))
        else:
            p = q
            e = d["fl_e"][k]
        o.append(zet(p, eul(e), np.full(len(p), fl[5]), mix(fl[1], fl[2], r.random(len(p))), (v, f)))
        print("bloemen", len(p))
    return o


def kruid(lijst):
    o = []
    for naam, x, y, s, rz in lijst:
        V = K[naam + "|V"] * s
        c, sn = math.cos(rz), math.sin(rz)
        V = np.c_[V[:, 0] * c - V[:, 1] * sn + x, V[:, 0] * sn + V[:, 1] * c + y, V[:, 2]]
        F = K[naam + "|F"]
        M = K[naam + "|M"]
        U = K[naam + "|U"]
        vm = np.zeros(len(V), int)
        vm[F.ravel()] = np.repeat(M, F.shape[1])
        h = np.clip(U[:, 1], 0, 1) if U[:, 1].max() > 0.5 else np.clip(V[:, 2] / max(V[:, 2].max(), 0.01), 0, 1)
        b = np.random.default_rng(int(x * 1000) % 99991).random(len(V) // 6 + 2)[np.arange(len(V)) // 6]
        col = (
            mix((0.050, 0.095, 0.017), (0.135, 0.205, 0.038), np.clip(b * 0.7 + 0.3 * h, 0, 1))
            * (0.55 + 0.45 * h)[:, None]
        )
        col[vm == 1] = (0.09, 0.14, 0.035)
        col[vm == 2] = (0.75, 0.50, 0.015) if naam[:3] in ("bot", "paa", "lis") else (0.80, 0.80, 0.74)
        col[vm == 3] = (0.55, 0.42, 0.10)
        F = np.vstack([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]) if F.shape[1] == 4 else F
        o.append((V, F, col))
    return o


W = [a for a in sys.argv[1:] if a != "atlas"] or None
doe = lambda n: W is None or n in W
U_ = rng.uniform
EIK = ((0.052, 0.112, 0.016), (0.140, 0.225, 0.034))
if doe("00"):
    render(
        "00",
        kluit("eik3", 1, 1.06, *EIK, vorm("eik"), 1.33, dun=0.52)
        + kluit("eik1", 21, 1.0, *EIK, vorm("eik"), 1.33, dun=0.36),
        0,
        0,
        2.06,
    )
if doe("01"):
    render(
        "01",
        kluit("eik5", 5, 1.06, *EIK, vorm("eik"), 1.33, dun=0.52)
        + kluit("eik3", 22, 1.0, *EIK, vorm("eik"), 1.33, dun=0.36),
        0,
        0,
        2.06,
    )
if doe("02"):
    render(
        "02",
        kluit("eik1", 9, 1.06, (0.060, 0.120, 0.022), (0.150, 0.235, 0.045), vorm("rond"), 1.12, dun=0.55)
        + kluit("eik3", 23, 1.0, (0.060, 0.120, 0.022), (0.150, 0.235, 0.045), vorm("rond"), 1.12, dun=0.40),
        0,
        0,
        2.06,
    )
if doe("14"):
    render(
        "14",
        kluit("eik7", 4, 1.06, *EIK, vorm("eik"), 1.33, dun=0.52)
        + kluit("eik5", 24, 1.0, *EIK, vorm("eik"), 1.33, dun=0.36),
        0,
        0,
        2.06,
    )
if doe("03"):
    P_ = []
    E_ = []
    S_ = []
    o_ = []
    for i in range(26):
        x0 = U_(-0.75, 0.75)
        z0 = 0.98 - 0.35 * abs(x0) + U_(-0.12, 0.04)
        Lg = U_(0.9, 1.8)
        t = np.linspace(0, 1, 40)
        X = np.c_[x0 + x0 * 0.22 * t**0.6 + 0.03 * np.sin(t * 5 + i), np.full(40, U_(-0.4, 0.4)), z0 - Lg * t]
        w = 0.004
        V = np.concatenate([X + [w, 0, 0], X - [w, 0, 0]])
        F = [(j, j + 1, j + 41) for j in range(39)] + [(j, j + 41, j + 40) for j in range(39)]
        o_.append((V, np.array(F), np.tile((0.10, 0.08, 0.05), (80, 1))))
        for k in range(40):
            for _ in range(2):
                P_.append(X[k] + rng.normal(0, 0.02, 3))
                E_.append((U_(-1, 1), U_(0.3, 1.5), U_(0, 6.28)))
                S_.append(U_(0.055, 0.09))
    render(
        "03",
        [
            zet(
                P_,
                eul(np.array(E_)),
                S_,
                mix((0.075, 0.125, 0.030), (0.170, 0.235, 0.060), rng.random(len(P_))),
                vorm("ovaal"),
            )
        ]
        + o_,
        0,
        0,
        2.06,
    )
if doe("04"):
    render(
        "04",
        kluit("struik0", 2, 0.55, (0.030, 0.070, 0.015), (0.090, 0.155, 0.032), vorm("ovaal"), 1.05, (0.4, 0.95)),
        0,
        0,
        1.08,
    )
if doe("05"):
    render(
        "05",
        kluit(
            "rodo",
            4,
            0.70,
            (0.020, 0.052, 0.015),
            (0.050, 0.098, 0.024),
            vorm("ovaal"),
            1.05,
            (0.4, 0.95),
            fl=("tros", (0.50, 0.10, 0.33), (0.66, 0.24, 0.50), 16, 0.075, 0.030),
        ),
        0,
        0,
        1.36,
    )
if doe("06"):
    render(
        "06",
        kluit("struik1", 6, 0.55, (0.045, 0.090, 0.020), (0.110, 0.175, 0.040), vorm("rond"), 1.25, (0.4, 0.95))
        + [
            x
            for x in kluit(
                "rodo",
                7,
                0.55,
                (0.05, 0.1, 0.02),
                (0.1, 0.17, 0.04),
                vorm("rond"),
                0.01,
                (0.4, 0.95),
                fl=("tros", (0.66, 0.68, 0.62), (0.48, 0.54, 0.74), 20, 0.07, 0.024),
            )[-1:]
        ],
        0,
        0,
        1.08,
    )
if doe("07"):
    P_ = []
    E_ = []
    S_ = []
    o_ = []
    for i in range(110):
        a = U_(0, 6.28)
        r0 = U_(0, 0.55)
        b = np.array([math.cos(a) * r0, U_(-0.4, 0.4), math.sin(a) * r0])
        d_ = np.array([math.cos(a), U_(-0.3, 0.3), math.sin(a) * 0.8 + 0.1])
        Lg = U_(0.28, 0.45)
        d_ /= np.linalg.norm(d_)
        for k in range(64):
            t = rng.random()
            P_.append(b + d_ * Lg * t)
            v = np.cross(d_, rng.normal(0, 1, 3))
            v /= np.linalg.norm(v)
            x = d_ * 0.75 + v * 0.75
            x /= np.linalg.norm(x)
            y = np.cross(x, rng.normal(0, 1, 3))
            y /= np.linalg.norm(y)
            E_.append(np.stack([x, y, np.cross(x, y)], 1))
            S_.append(U_(0.055, 0.085) * (1.15 - t * 0.5))
    render(
        "07",
        [
            zet(
                P_,
                np.array(E_),
                S_,
                mix((0.014, 0.036, 0.016), (0.045, 0.085, 0.034), rng.random(len(P_))),
                vorm("smal"),
            )
        ],
        0,
        0,
        2.06,
    )


def strook(soort, n, x, y, a, b, m=3):
    return [
        (f"{soort}{i%m}", (-x + 2 * x * (i + 0.5) / n) + U_(-0.4, 0.4) * 2 * x / n, U_(-y, y), U_(a, b), U_(0, 6.28))
        for i in range(n)
    ]


if doe("08"):
    render("08a", kruid(strook("berm", 17, 0.40, 0.10, 0.95, 1.45)), 0, 0.5, 1.0)
    render("08b", kruid(strook("gazon", 26, 0.215, 0.05, 1.35, 2.2)), 0, 0.25, 0.5)
if doe("09"):
    render(
        "09a",
        kruid(strook("berm", 14, 0.40, 0.10, 0.95, 1.40) + strook("boterbloem", 5, 0.36, 0.08, 0.85, 1.12, 2)),
        0,
        0.5,
        1.0,
    )
    render(
        "09b",
        kruid(
            strook("gazon", 24, 0.215, 0.05, 1.35, 2.1)
            + strook("madelief", 5, 0.18, 0.03, 1.2, 1.7, 2)
            + strook("paardenbloem", 1, 0.10, 0.02, 0.8, 0.9, 2)
        ),
        0,
        0.25,
        0.5,
    )
if doe("10"):
    render(
        "10",
        kruid(
            [(f"fluitenkruid{i%3}", U_(-0.20, 0.20), U_(-0.15, 0.15), U_(0.85, 1.05), U_(0, 6)) for i in range(3)]
            + [(f"berm{i%3}", U_(-0.28, 0.28), -0.1, U_(1.0, 1.4), U_(0, 6)) for i in range(4)]
        ),
        0,
        0.52,
        1.1,
    )
if doe("11"):
    render(
        "11",
        kruid([(f"lis{i%3}", U_(-0.2, 0.2), U_(-0.15, 0.15), U_(0.8, 0.95), U_(0, 6)) for i in range(4)]),
        0,
        0.52,
        1.1,
    )
if doe("12"):
    render(
        "12",
        kluit(
            "fruit0",
            3,
            0.80,
            (0.060, 0.115, 0.022),
            (0.130, 0.200, 0.045),
            vorm("ovaal"),
            1.0,
            (0.3, 0.97),
            fl=("los", (0.80, 0.68, 0.69), (0.88, 0.82, 0.81), 0, 0, 0.030),
            bdun=0.72,
        ),
        0,
        0,
        1.56,
    )
if doe("13"):
    P_ = []
    E_ = []
    S_ = []
    C_ = []
    o_ = []
    for i in range(130):
        a = U_(-1.05, 1.05)
        y = U_(-0.25, 0.25)
        Lg = U_(0.32, 0.52)
        d_ = np.array([math.sin(a) * 0.8, 0, math.cos(a * 0.7)])
        b = np.array([U_(-0.1, 0.1), y, 0])
        w = 0.0022
        X = b + d_ * Lg * np.linspace(0, 1, 4)[:, None]
        o_.append(
            (
                np.concatenate([X + [w, 0, 0], X - [w, 0, 0]]),
                np.array([(j, j + 1, j + 5) for j in range(3)] + [(j, j + 5, j + 4) for j in range(3)]),
                np.tile((0.11, 0.15, 0.08), (8, 1)),
            )
        )
        for k in range(26):
            t = U_(0, 0.62) if k < 14 else U_(0.68, 1.0)
            P_.append(b + d_ * Lg * t)
            E_.append(U_(0, 6.28, 3) if k >= 14 else (U_(-0.5, 0.5), -1.1 + U_(-0.4, 0.4), U_(0, 6.28)))
            S_.append(U_(0.05, 0.08) if k < 14 else U_(0.012, 0.02))
            C_.append((0.12, 0.16, 0.09) if k < 14 else np.array((0.22, 0.13, 0.46)) * U_(0.7, 1.4))
    render("13", [zet(P_, eul(np.array(E_)), S_, C_, vorm("smal"))] + o_, 0, 0.30, 0.66)
if doe("15"):
    P_ = []
    E_ = []
    S_ = []
    for i in range(300):
        a = U_(0, 6.28)
        r0 = 0.40 * math.sqrt(rng.random())
        P_.append((math.cos(a) * r0, U_(-0.2, 0.2), math.sin(a) * r0))
        E_.append((U_(-1.2, 1.2) + 1.57 * 0, U_(-1.2, 1.2), U_(0, 6.28)))
        S_.append(U_(0.045, 0.075))
    render(
        "15",
        [
            zet(
                P_,
                eul(np.array(E_)),
                S_,
                mix((0.026, 0.062, 0.013), (0.070, 0.130, 0.024), rng.random(len(P_))),
                vorm("ovaal"),
            )
        ],
        0,
        0,
        0.98,
    )
if doe("16"):
    render("16", kluit("eik3", 1, 2.05, *EIK, vorm("eik"), 1.50, (0.45, 0.9), dun=0.40), 0, 0, 4.0)
if doe("17"):
    render("17", kluit("eik5", 5, 2.05, *EIK, vorm("eik"), 1.50, (0.45, 0.9), dun=0.40), 0, 0, 4.0)
if doe("18"):
    render(
        "18",
        kluit("eik1", 9, 2.05, (0.060, 0.120, 0.022), (0.150, 0.235, 0.045), vorm("rond"), 1.28, (0.45, 0.9), dun=0.42),
        0,
        0,
        4.0,
    )
if doe("19"):
    render(
        "19",
        kluit(
            "fruit1",
            3,
            1.5,
            (0.060, 0.115, 0.022),
            (0.130, 0.200, 0.045),
            vorm("ovaal"),
            1.0,
            (0.2, 0.97),
            fl=("los", (0.80, 0.68, 0.69), (0.88, 0.82, 0.81), 0, 0, 0.036),
            bdun=0.55,
        ),
        0,
        0,
        2.95,
    )
if doe("20"):  # klimop: bladeren naar voren gericht, hangend
    n = 520
    P_ = np.c_[rng.uniform(-0.5, 0.5, n), rng.uniform(-0.12, 0.12, n), rng.uniform(-0.5, 0.5, n)]
    k = (np.abs(P_[:, 0]) < 0.36 + 0.12 * np.sin(P_[:, 2] * 9) + rng.normal(0, 0.03, n)) & (np.abs(P_[:, 2]) < 0.47)
    P_ = P_[k]
    E_ = []
    for q in P_:
        nn = np.array([rng.normal(0, 0.45), -1.0, rng.normal(0.2, 0.35)])
        nn /= np.linalg.norm(nn)
        x = np.array([rng.normal(0, 0.7), 0, -1.0])
        x -= nn * (x @ nn)
        x /= np.linalg.norm(x)
        E_.append(np.stack([x, np.cross(nn, x), nn], 1))
    render(
        "20",
        [
            zet(
                P_,
                np.array(E_),
                rng.uniform(0.07, 0.115, len(P_)),
                mix((0.013, 0.042, 0.011), (0.048, 0.100, 0.024), rng.random(len(P_))),
                vorm("rond"),
            )
        ],
        0,
        0,
        1.0,
    )
if doe("21"):  # haagtwijgen, dicht, uit de echte modellen
    o_ = []
    for i in range(34):
        q = K[f"haag{i%4}|V"] * rng.uniform(0.8, 1.15)
        a = rng.uniform(-1.1, 1.1)
        b = rng.uniform(0, 6.28)
        ca, sa, cb, sb = math.cos(a), math.sin(a), math.cos(b), math.sin(b)
        q = np.c_[q[:, 0] * cb - q[:, 1] * sb, q[:, 0] * sb + q[:, 1] * cb, q[:, 2]]
        q = np.c_[q[:, 0] * ca + q[:, 2] * sa, q[:, 1], -q[:, 0] * sa + q[:, 2] * ca]
        x0 = rng.uniform(-0.17, 0.17)
        z0 = 0.02 + rng.random() ** 1.4 * 0.26 - abs(x0) * 0.5
        F = K[f"haag{i%4}|F"]
        M = K[f"haag{i%4}|M"]
        F = np.vstack([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]) if F.shape[1] == 4 else F
        vm = np.zeros(len(q), int)
        vm[K[f"haag{i%4}|F"].ravel()] = np.repeat(M, K[f"haag{i%4}|F"].shape[1])
        kl_ = mix((0.030, 0.072, 0.014), (0.075, 0.138, 0.026), np.repeat(rng.random(len(q) // 4 + 1), 4)[: len(q)])
        kl_[vm == 1] = (0.09, 0.12, 0.035)
        o_.append((q + [x0, rng.uniform(-0.1, 0.1), z0], F, kl_))
    render("21", o_, 0, 0.21, 0.56)
if doe("22"):  # haaghuid: takjes naar voren, ware grootte
    o_ = []
    for i in range(74):
        q = K[f"haag{i%4}|V"] * rng.uniform(0.8, 1.15)
        b = rng.uniform(0, 6.28)
        q = np.c_[q[:, 0] * math.cos(b) - q[:, 1] * math.sin(b), q[:, 0] * math.sin(b) + q[:, 1] * math.cos(b), q[:, 2]]
        q = np.c_[q[:, 0], -q[:, 2], q[:, 1]]
        a, b = rng.normal(0, 0.55), rng.normal(0, 0.55) + 0.25
        q = np.c_[q[:, 0] * math.cos(a) - q[:, 1] * math.sin(a), q[:, 0] * math.sin(a) + q[:, 1] * math.cos(a), q[:, 2]]
        q = np.c_[
            q[:, 0], q[:, 1] * math.cos(b) + q[:, 2] * math.sin(b), -q[:, 1] * math.sin(b) + q[:, 2] * math.cos(b)
        ]
        w = rng.uniform(0, 6.28)
        r0 = 0.255 * rng.random() ** 0.62
        F = K[f"haag{i%4}|F"]
        M = K[f"haag{i%4}|M"]
        vm = np.zeros(len(q), int)
        vm[F.ravel()] = np.repeat(M, F.shape[1])
        kl_ = mix((0.030, 0.072, 0.014), (0.075, 0.138, 0.026), np.repeat(rng.random(len(q) // 4 + 1), 4)[: len(q)])
        kl_[vm == 1] = (0.09, 0.12, 0.035)
        F = np.vstack([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]) if F.shape[1] == 4 else F
        o_.append((q + [r0 * math.cos(w), rng.uniform(-0.03, 0.05), r0 * math.sin(w)], F, kl_))
    render("22", o_, 0, 0, 0.70)
if doe("23"):  # hoog gras met pluimen
    render(
        "23a",
        kruid(strook("hoog", 6, 0.50, 0.14, 0.80, 1.0, 2) + strook("berm", 11, 0.62, 0.16, 1.3, 1.8)),
        0,
        0.8,
        1.6,
    )
    render(
        "23b",
        kruid(
            strook("hoog", 4, 0.45, 0.14, 0.75, 0.95, 2)
            + strook("boterbloem", 6, 0.6, 0.16, 1.1, 1.5, 2)
            + strook("berm", 12, 0.62, 0.16, 1.3, 1.8)
        ),
        0,
        0.8,
        1.6,
    )


def samen(n):
    for q in "kni":
        a, b = (cv2.imread(OUT + f"{n}{h}_{q}.png", -1) for h in "ab")
        o = np.zeros_like(a)
        o[:256] = a[256:]
        o[256:] = b[256:]
        if q == "k":
            o[:4, :, 3] = 0
            o[256:260, :, 3] = 0
        cv2.imwrite(OUT + f"{n}_{q}.png", o)


for n_ in ("08", "09", "23"):
    if doe(n_):
        samen(n_)
if W is None or "atlas" in sys.argv:
    D_ = np.zeros((3072, 2048, 2), np.uint8) + 128
    A = np.zeros((3072, 2048, 4), np.uint8)
    N_ = np.zeros((3072, 2048, 3), np.uint8)
    N_[:] = (255, 128, 128)
    for i in range(24):
        im = cv2.imread(OUT + "%02d_k.png" % i, -1)
        nm = cv2.imread(OUT + "%02d_n.png" % i, -1)
        a = im[..., 3]
        w_ = (a > 60).astype(np.float32)
        wn = (nm[..., 3] > 60).astype(np.float32)

        def vul(c, w):
            fill = c.astype(np.float32) * w[..., None]
            ww = w.copy()
            for s in (1.5, 4, 10, 30, 110):
                b = cv2.GaussianBlur(fill, (0, 0), s)
                bw = cv2.GaussianBlur(ww, (0, 0), s)
                k = (ww < 0.5) & (bw > 0.004)
                fill[k] = b[k] / bw[k][:, None]
                ww[k] = 1
            return np.clip(np.where(w[..., None] > 0, c, fill), 0, 255)

        im[..., :3] = vul(im[..., :3], w_)
        n3 = vul(nm[..., :3], wn)
        r_ = 3
        if i not in (8, 9, 10, 11, 13, 21, 23):
            im[-r_:, :, 3] = 0
        im[:r_, :, 3] = 0
        im[:, :r_, 3] = 0
        im[:, -r_:, 3] = 0
        y, x = divmod(i, 4)
        A[y * 512 : y * 512 + 512, x * 512 : x * 512 + 512] = im
        N_[y * 512 : y * 512 + 512, x * 512 : x * 512 + 512] = n3
        im3 = cv2.imread(OUT + "%02d_i.png" % i, -1)
        if im3 is not None:
            m_ = (im3[..., 3] < 128).astype(np.uint8)
            _, lb = cv2.distanceTransformWithLabels(m_, cv2.DIST_L2, 3, labelType=cv2.DIST_LABEL_PIXEL)
            k = np.where(m_ == 0)
            t = np.zeros((lb.max() + 1, 2), np.uint8)
            t[lb[k]] = np.stack([im3[..., 2][k], im3[..., 1][k]], 1)
            D_[y * 512 : y * 512 + 512, x * 512 : x * 512 + 512] = t[lb]
        print(i, round((a > 128).mean(), 2), end="; ")
    cv2.imwrite(WERK + "/blad2.png", A)
    cv2.imwrite(WERK + "/blad2_n.png", N_)
    cv2.imwrite(WERK + "/blad2_d.png", np.hstack([D_[::2, ::2, 0], D_[::2, ::2, 1]]))
    p = A[..., :3] * (A[..., 3:] / 255.0) + np.array([200, 190, 180]) * (1 - A[..., 3:] / 255.0)
    cv2.imwrite(
        WERK + "/blad2_kijk.jpg",
        np.hstack(
            [
                cv2.resize(p.astype(np.uint8), (900, 1350), interpolation=cv2.INTER_AREA),
                cv2.resize(N_, (900, 1350), interpolation=cv2.INTER_AREA),
            ]
        ),
    )
