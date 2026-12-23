import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from paden import *

# ---------- bronnen voor instanties ----------
VD = WERK + "/veg" + "/"


def src(n, parent=SRC):
    c = bpy.data.collections.new(n)
    parent.children.link(c)
    return c


lfE = bpy.data.objects.new("blad_eik", leaf_mesh("eik"))
lfS = bpy.data.objects.new("blad_simpel", leaf_mesh("simpel"))
sB = src("bladvormen")
for o in (lfE, lfS):
    sB.objects.link(o)
LEAF = m_leaf()
BARK = m_bark()
LEAF2 = m_leaf("Blad_heester", (0.028, 0.065, 0.014), (0.085, 0.150, 0.030), (0.20, 0.36, 0.04), 0.38)
LEAF3 = m_leaf("Blad_fruitboom", (0.060, 0.115, 0.022), (0.130, 0.200, 0.045), (0.30, 0.46, 0.07), 0.45)
LEAF4 = m_leaf("Blad_rododendron", (0.018, 0.048, 0.014), (0.045, 0.090, 0.022), (0.10, 0.20, 0.03), 0.22)
K = np.load(VD + "klein.npz")


def kmesh(k, mats):
    o = mesh_np(
        k, K[k + "|V"], K[k + "|F"], K[k + "|U"], [M[m] for m in mats], False, None, None, obj=False, midx=K[k + "|M"]
    )
    return bpy.data.objects.new(k, o)


flO = kmesh("bloesem", ["bloesem", "meeldraad"])
sB.objects.link(flO)


def gn_flowers(ob):
    g = gn_leaves(M["wit"], ob)  # zelfde opbouw, eigen materiaal van de bloem behouden
    for n in [n for n in g.nodes if n.bl_idname == "GeometryNodeSetMaterial"]:
        a = n.inputs[0].links[0].from_socket
        b = n.outputs[0].links[0].to_socket
        g.nodes.remove(n)
        g.links.new(a, b)
    return g


def tree_src(n, cl, lite=False, mid=False, leaf=LEAF, bark=BARK, shape=None, flower=None):
    d = np.load(VD + n + ".npz")
    c = src(n + ("_midden" if mid else "_licht" if lite else ""), cl)
    lite = lite or mid
    V, F, U, Rr = (d["v2"], d["f2"], d["u2"], d["r2"]) if lite and "v2" in d else (d["V"], d["F"], d["UV"], d["RAD"])
    mesh_np(n + ("_hout_m" if mid else "_hout_l" if lite else "_hout"), V, F, U, [bark], True, {"rad": Rr}, c)
    if lite and "lo_p" not in d:
        d = dict(d)
        q_ = np.random.default_rng(3)
        for a_, fr_, gr_ in (("hi_", ".10", 2.9), ("fl_", ".12", 2.6)):
            if a_ + "p" in d:
                k_ = q_.random(len(d[a_ + "p"])) < float(fr_)
                for s_ in ("p", "e", "s", "rnd", "dep"):
                    d[("lo_" if a_ == "hi_" else "fl_") + s_] = d[a_ + s_][k_] * (gr_ if s_ == "s" else 1)
    p = "mid_" if mid else "lo_" if lite else "hi_"
    sh = shape or (lfS if lite else lfE)
    o = points_obj(
        n + ("_blad_m" if mid else "_blad_l" if lite else "_blad"),
        d[p + "p"],
        d[p + "e"],
        d[p + "s"],
        d[p + "rnd"],
        d[p + "dep"],
        c,
    )
    gg = gn_leaves(leaf, sh) if leaf is LEAF else None
    if gg is None:
        key = "GN_blad_" + leaf.name
        gg = bpy.data.node_groups.get(key)
        if gg is None:
            gg = gn_leaves(LEAF, sh).copy()
            gg.name = key
            for nd in gg.nodes:
                if nd.bl_idname == "GeometryNodeSetMaterial":
                    nd.inputs["Material"].default_value = leaf
    o.modifiers.new("blad", "NODES").node_group = gg
    if flower and "fl_p" in d:
        o = points_obj(
            n + ("_bloem_l" if lite else "_bloem"), d["fl_p"], d["fl_e"], d["fl_s"], d["fl_rnd"], d["fl_dep"], c
        )
        o.modifiers.new("bloem", "NODES").node_group = flower
    return c


EH = src("EIK_render")
EL = src("EIK_viewport")
EM = src("EIK_verte")
eN = ["eik1", "eik3", "eik5", "eik6", "eik7", "eik8"]
for n in eN:
    tree_src(n, EH)
    tree_src(n, EL, True)
    tree_src(n, EM, mid=True)


def flowerball(name, m, n, r, L, W, seed):
    from veg import Acc, flower

    A = Acc()
    q = np.random.default_rng(seed)
    for _ in range(n):
        v = q.normal(0, 1, 3)
        v /= np.linalg.norm(v)
        v[2] = abs(v[2]) * 0.9 if m == "rodobloem" else v[2]
        flower(A, v * r * np.array([1, 1, 0.9]), v, 5, L, W, 0, q, 0.45)
    V, F, U, Mi = A.get()
    o = bpy.data.objects.new(name, mesh_np(name, V, F, U, [M[m]], False, None, None, obj=False, midx=Mi))
    sB.objects.link(o)
    return o


rodF = flowerball("rodotros", "rodobloem", 9, 0.36, 0.42, 0.34, 4)


def lilac():
    from veg import Acc, flower

    A = Acc()
    q = np.random.default_rng(8)
    for _ in range(120):
        t = q.random() ** 0.8
        a = q.random() * 6.283
        r = 0.20 * (1 - t) ** 0.8 + 0.02
        p = np.array([t * 1.0 - 0.1, r * np.cos(a), r * np.sin(a)])
        flower(A, p, (0.2, np.cos(a), np.sin(a)), 4, 0.055, 0.055, 0, q, 0.2)
    V, F, U, Mi = A.get()
    o = bpy.data.objects.new(
        "seringpluim", mesh_np("seringpluim", V, F, U, [M["seringbloem"]], False, None, None, obj=False, midx=Mi)
    )
    sB.objects.link(o)
    return o


lilF = lilac()
FR = src("FRUIT")
SH = src("HEESTER")
FRl = src("FRUIT_licht")
SHl = src("HEESTER_licht")
for cl_h, cl_f, li in ((SH, FR, False), (SHl, FRl, True)):
    for k in range(3):
        tree_src(f"fruit{k}", cl_f, lite=li, leaf=LEAF3, shape=lfS, flower=gn_flowers(flO))
    tree_src("rodo", cl_h, lite=li, leaf=LEAF4, shape=lfS, flower=gn_flowers(rodF))
    tree_src("sering", cl_h, lite=li, leaf=LEAF2, shape=lfS, flower=gn_flowers(lilF))
    tree_src("struik0", cl_h, lite=li, leaf=LEAF2, shape=lfS)
    tree_src("struik1", cl_h, lite=li, leaf=LEAF2, shape=lfS)


def ksrc(cn, keys, mats):
    c = src(cn)
    for k in keys:
        c.objects.link(kmesh(k, mats))
    return c


sG = ksrc("GRAS_gazon", ["gazon0", "gazon1", "gazon2"], ["gazon"])
sB2 = ksrc("GRAS_berm", ["berm0", "berm1", "berm2"], ["gras"])
sHg = ksrc("GRAS_hoog", ["hoog0", "hoog1"], ["gras", "stengel", "wit", "geel", "pluim"])
bm = ["kruid", "stengel", "wit", "geel", "pluim"]
sF = ksrc("FLUITENKRUID", ["fluitenkruid0", "fluitenkruid1", "fluitenkruid2"], bm)
sI = ksrc("LIS", ["lis0", "lis1", "lis2"], ["lisblad", "stengel", "wit", "geel"])
sBo = ksrc("BOTERBLOEM", ["boterbloem0", "boterbloem1"], bm)
sMa = ksrc("MADELIEF", ["madelief0", "madelief1"], bm)
sPa = ksrc("PAARDENBLOEM", ["paardenbloem0", "paardenbloem1"], bm)
sH = ksrc("HAAG", ["haag0", "haag1", "haag2", "haag3"], ["haagblad", "stengel"])
mG = ksrc("GRAS_gazon_licht", ["mgazon0", "mgazon1"], ["gazon"])
mB3 = ksrc("GRAS_berm_licht", ["mberm0", "mberm1"], ["gras"])
mH = ksrc("HAAG_licht", ["mhaag0", "mhaag1"], ["haagblad", "stengel"])
LITE = {sG.name: mG, sB2.name: mB3, sH.name: mH}
cD = src("DORBLAD")
o = bpy.data.objects.new("dorblad0", leaf_mesh("eik").copy())
o.data.materials.append(M["dorblad"])
cD.objects.link(o)
log("bronnen")


def gn_strooi(name, cr, cv=None, frac=1.0):
    g = bpy.data.node_groups.new("GN_" + name, "GeometryNodeTree")
    g.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    g.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    s = g.interface.new_socket("Aandeel in viewport", in_out="INPUT", socket_type="NodeSocketFloat")
    s.default_value = frac
    s.min_value = 0
    s.max_value = 1
    N, L = g.nodes, g.links
    a = N.new("NodeGroupInput")
    z = N.new("NodeGroupOutput")
    mp = N.new("GeometryNodeMeshToPoints")
    io = N.new("GeometryNodeInstanceOnPoints")

    def named(n, t):
        q = N.new("GeometryNodeInputNamedAttribute")
        q.data_type = t
        q.inputs[0].default_value = n
        return q.outputs["Attribute"]

    def ci(c):
        q = N.new("GeometryNodeCollectionInfo")
        q.inputs[0].default_value = c
        q.inputs[1].default_value = True
        q.inputs[2].default_value = True
        return q.outputs[0]

    vp = N.new("GeometryNodeIsViewport")
    cmp = N.new("FunctionNodeCompare")
    cmp.data_type = "FLOAT"
    cmp.operation = "GREATER_THAN"
    L.new(named("rnd", "FLOAT"), cmp.inputs[0])
    L.new(a.outputs[1], cmp.inputs[1])
    an = N.new("FunctionNodeBooleanMath")
    an.operation = "AND"
    L.new(vp.outputs[0], an.inputs[0])
    L.new(cmp.outputs[0], an.inputs[1])
    nt = N.new("FunctionNodeBooleanMath")
    nt.operation = "NOT"
    L.new(an.outputs[0], nt.inputs[0])
    L.new(a.outputs[0], mp.inputs[0])
    L.new(mp.outputs[0], io.inputs["Points"])
    L.new(nt.outputs[0], io.inputs["Selection"])
    if cv:
        sw = N.new("GeometryNodeSwitch")
        sw.input_type = "GEOMETRY"
        L.new(vp.outputs[0], sw.inputs[0])
        L.new(ci(cr), sw.inputs[1])
        L.new(ci(cv), sw.inputs[2])
        L.new(sw.outputs[0], io.inputs["Instance"])
    else:
        L.new(ci(cr), io.inputs["Instance"])
    io.inputs["Pick Instance"].default_value = True
    L.new(named("var", "INT"), io.inputs["Instance Index"])
    er = N.new("FunctionNodeEulerToRotation")
    L.new(named("rot", "FLOAT_VECTOR"), er.inputs[0])
    L.new(er.outputs[0], io.inputs["Rotation"])
    L.new(named("sch", "FLOAT"), io.inputs["Scale"])
    L.new(io.outputs[0], z.inputs[0])
    return g


def strooi(name, p, cr, nvar, cl, scale=(0.8, 1.2), tilt=0.12, cv=None, frac=1.0, rot=None, sch=None, var=None):
    n = len(p)
    cv = cv or LITE.get(cr.name)
    if cr.name in LITE:
        frac = 0.13
    if n == 0:
        return
    r = np.c_[rng.normal(0, tilt, (n, 2)), rng.random(n) * 6.283] if rot is None else rot
    me = bpy.data.meshes.new(name)
    me.vertices.add(n)
    me.vertices.foreach_set("co", np.asarray(p, np.float32).ravel())
    a = me.attributes.new("rot", "FLOAT_VECTOR", "POINT")
    a.data.foreach_set("vector", np.asarray(r, np.float32).ravel())
    a = me.attributes.new("sch", "FLOAT", "POINT")
    a.data.foreach_set("value", np.asarray(rng.uniform(*scale, n) if sch is None else sch, np.float32))
    a = me.attributes.new("rnd", "FLOAT", "POINT")
    a.data.foreach_set("value", rng.random(n).astype(np.float32))
    a = me.attributes.new("var", "INT", "POINT")
    a.data.foreach_set("value", (rng.integers(0, nvar, n) if var is None else np.asarray(var)).astype(np.int32))
    me.update()
    o = bpy.data.objects.new(name, me)
    cl.objects.link(o)
    m = o.modifiers.new("strooien", "NODES")
    m.node_group = gn_strooi(name, cr, cv, frac)
    return o


# ---------- eiken ----------
P = [p for p in bgt.TREES if G.X0 < p[0] < G.X1 and G.Y0 < p[1] < G.Y1]
P = np.array(P)
dd, _ = cKDTree(P).query(P, k=3)
nb = dd[:, 1:].mean(1)
smal = nb < 6.4
var = np.where(smal, rng.integers(3, 6, len(P)), rng.integers(0, 3, len(P)))
order = np.argsort(P[:, 0])
for a, b in zip(order, order[1:]):
    if var[a] == var[b]:
        var[b] = 3 + (var[b] - 3 + 1) % 3 if smal[b] else (var[b] + 1) % 3
TZ = np.where(True, np.maximum(bil(G.Z, P[:, 0], P[:, 1]), -0.30) - 0.05, 0)
trot = np.c_[rng.normal(0, 0.022, (len(P), 2)), rng.random(len(P)) * 6.283]
tsch = rng.uniform(0.90, 1.06, len(P))
strooi("Eikenlaan", np.c_[P, TZ], EH, 6, C["Bomen"], cv=EL, rot=trot, sch=tsch, var=var)
fr = np.array([(-64.6, 10.6), (-71.6, 13.6), (-66.4, 20.4), (-78.0, 9.6), (-75.0, 21.5), (-84.6, 15.2)])
strooi(
    "Fruitbomen",
    np.c_[fr, bil(G.Z, fr[:, 0], fr[:, 1]) - 0.04],
    FR,
    3,
    C["Bomen"],
    (0.88, 1.1),
    0.05,
    cv=FRl,
    var=np.array([0, 1, 2, 2, 0, 1]),
)
# klimop op enkele stammen
from trees import nrm, euler_from_axes

iv = []
for x, h in ((-50.5, 4.6), (-26.4, 5.6), (-81.6, 3.2)):
    j = int(np.abs(P[:, 0] - x).argmin())
    d = np.load(VD + eN[var[j]] + ".npz")
    V, F = d["V"], d["F"]
    ce = V[F].mean(1)
    R_ = d["RAD"][F].mean(1)
    k = np.where((ce[:, 2] < h / tsch[j]) & (R_ > 0.14))[0]
    ns = nrm(np.cross(V[F[k, 1]] - V[F[k, 0]], V[F[k, 3]] - V[F[k, 0]]))
    n = 3400
    q = rng.integers(0, len(k), n)
    w = rng.random((n, 2))
    A = V[F[k[q]]]
    pt = (A[:, 0] * (1 - w[:, :1]) + A[:, 1] * w[:, :1]) * (1 - w[:, 1:]) + (
        A[:, 3] * (1 - w[:, :1]) + A[:, 2] * w[:, :1]
    ) * w[:, 1:]
    nn = ns[q]
    keep = rng.random(n) < np.clip(1.25 - pt[:, 2] / (h / tsch[j]), 0, 1) ** 0.7 * (
        np.sin(np.arctan2(nn[:, 1], nn[:, 0]) * 2 + pt[:, 2] * 1.3 + x) > -0.35
    )
    pt, nn = pt[keep], nn[keep]
    n = len(pt)
    e = trot[j]
    from mathutils import Euler

    Rm = np.array(Euler(e).to_matrix())
    pw = (pt + nn * rng.uniform(0.01, 0.09, (n, 1))) @ Rm.T * tsch[j] + np.r_[P[j], TZ[j]]
    nw = nrm(nn @ Rm.T + rng.normal(0, 0.3, (n, 3)) + [0, 0, 0.25])
    ax = nrm(np.array([0, 0, -1.0]) - nw * nw[:, 2:] * -1 + rng.normal(0, 0.35, (n, 3)))
    ax = nrm(ax - nw * np.sum(ax * nw, 1, keepdims=True))
    iv.append((pw, euler_from_axes(ax, np.cross(nw, ax), nw), rng.uniform(0.06, 0.105, n)))
pw, e, s = [np.concatenate(x) for x in zip(*iv)]
lvI = m_leaf("Klimop", (0.012, 0.040, 0.010), (0.045, 0.095, 0.022), (0.09, 0.17, 0.02), 0.18)
o = points_obj("Klimop", pw, e, s * 1.25, rng.random(len(s)), rng.random(len(s)), C["Bomen"])
gg = gn_leaves(LEAF, lfS).copy()
gg.name = "GN_klimop"
for nd in gg.nodes:
    if nd.bl_idname == "GeometryNodeSetMaterial":
        nd.inputs["Material"].default_value = lvI
o.modifiers.new("blad", "NODES").node_group = gg
# heesters: 0 rodo 1 sering 2 struik0 3 struik1
hs = [
    (-36.9, 8.6, 2, 0.8),
    (-34.9, 10.8, 1, 1.0),
    (-32.6, 8.3, 3, 0.75),
    (-30.2, 7.3, 0, 0.85),
    (-28.0, 8.9, 2, 0.85),
    (-25.6, 7.0, 0, 0.95),
    (-23.3, 8.4, 3, 0.62),
    (-20.6, 7.3, 2, 0.7),
    (-18.4, 8.6, 0, 0.8),
    (-15.6, 7.0, 2, 0.75),
    (-12.7, 8.7, 1, 0.95),
    (-10.6, 7.2, 3, 0.7),
    (-8.6, 9.4, 2, 0.9),
    (-36.2, 14.6, 3, 0.95),
    (-34.6, 18.8, 2, 1.0),
    (-33.4, 22.5, 3, 1.0),
    (-62.3, 16.4, 2, 0.7),
    (-63.0, 24.0, 3, 1.1),
    (-64.5, 30.0, 1, 1.0),
    (-99, 8.5, 3, 1.0),
    (-102.5, 10, 1, 1.1),
    (-105, 7.8, 2, 1.0),
    (-44, -18.4, 2, 0.8),
    (-41.2, -19.0, 0, 0.8),
    (-38.0, -18.2, 2, 0.7),
    (-27.6, -17.8, 1, 0.9),
    (-52, -19.5, 3, 1.0),
    (-56.5, -18.6, 1, 1.0),
    (-61.0, -19.6, 2, 1.0),
    (-66.0, -18.4, 3, 0.9),
    (-71.0, -19.2, 0, 0.9),
    (-80, -17.8, 2, 1.0),
    (-85.0, -19.0, 1, 1.1),
    (-90.0, -17.0, 3, 1.0),
    (-97.0, -18, 2, 1.1),
    (20, -17, 3, 1.0),
    (36, -14, 2, 1.1),
    (40, 13.2, 3, 1.0),
    (60, 21, 2, 1.1),
    (95, 28, 0, 1.0),
    (101, 30, 1, 1.0),
    (126, 38, 2, 1.2),
    (133, 40, 1, 1.0),
    (150, 48, 3, 1.3),
    (90, -7, 2, 1.0),
    (118, 2, 3, 1.0),
    (135, 12, 2, 1.0),
    (140, 15, 0, 1.0),
    (-125, 14, 3, 1.2),
    (-137, 13, 1, 1.1),
    (-150, 13, 2, 1.2),
    (-158, 12, 3, 1.2),
    (-172, 13, 1, 1.2),
]
hs = np.array(hs)
k = ~((samp(MB_, hs[:, 0], hs[:, 1]) > 0) | (samp(G.MW, hs[:, 0], hs[:, 1]) > 0))
hs = hs[k]
strooi(
    "Heesters",
    np.c_[hs[:, :2], bil(G.Z, hs[:, 0], hs[:, 1]) - 0.03],
    SH,
    4,
    C["Begroeiing"],
    tilt=0.05,
    cv=SHl,
    sch=hs[:, 3],
    var=hs[:, 2],
)
log("bomen")

# ---------- gras en bloemen ----------
free = lambda x, y: (samp(G.MH, x, y) == 0) & (samp(G.MG, x, y) == 0) & (samp(G.MW, x, y) == 0) & (samp(MB_, x, y) == 0)
HM = np.maximum.reduce([G.raster(h) for h in G.hedge])
Z8 = G.Z


def cand(a, b, c, d, dens):
    n = int((b - a) * (d - c) * dens)
    x = rng.uniform(a, b, n)
    y = rng.uniform(c, d, n)
    k = free(x, y) & (samp(HM, x, y) == 0)
    return x[k], y[k]


AXf = lambda x: np.interp(x, G.ax, G.ay)


def pz(x, y):
    """hoogte van het maaiveld; achter de beschoeiing ligt een losse strook die schuin oploopt"""
    z = bil(Z8, x, y)
    d = samp(G.dp, x, y)
    s = samp(G.pside, x, y) & (d < 0.86)
    t = np.clip((d + 0.03) / 0.88, 0, 1)
    return np.where(s, -0.12 * (1 - t) + (bil(G.land.astype(np.float32), x, y) - 0.01) * t + 0.004, z)


def put(name, x, y, cr, nv, scale, frac, tilt=0.12, dz=0.0):
    strooi(name, np.c_[x, y, pz(x, y) + dz], cr, nv, C["Begroeiing"], scale, tilt, frac=frac)
    log(name, len(x))


nz = lambda R, x, y: bil(R, x, y)
# berm noord en zuid
x, y = cand(HX[0], HX[1], -14, 8.5, 38)
d = y - AXf(x)
k = (
    (np.abs(d) < 8.4)
    & ~samp(G.pside, x, y)
    & (samp(G.dh, x, y) > 0.05)
    & (rng.random(len(x)) < np.clip(0.62 + samp(G.dh, x, y) * 1.4, 0, 1))
)
x, y = x[k], y[k]
wet = bil(G.dw, x, y)
k = wet > 0.10
x, y = x[k], y[k]
put("Berm", x, y, sB2, 3, (0.55, 1.15), 0.30)
k = rng.random(len(x)) < 0.055 * (nz(G.n1, x, y) > 0.5) * (samp(G.dh, x, y) > 0.6)
put("Berm_hoog", x[k] + 0.05, y[k], sHg, 2, (0.75, 1.15), 0.4)
n4 = G.fbm((G.NY, G.NX), 3.4, 44, 3)
x1, y1 = cand(HX[0], HX[1], -4.5, 7.5, 7)
d = y1 - AXf(x1)
k = (
    (d > 3.7)
    & (d < 9)
    & ~samp(G.pside, x1, y1)
    & (samp(G.dh, x1, y1) > 0.75)
    & (bil(G.dw, x1, y1) > 0.35)
    & (nz(n4, x1, y1) > 0.52 + 0.16 * rng.random(len(x1)))
)
put("Fluitenkruid", x1[k], y1[k], sF, 3, (0.62, 1.18), 0.35, 0.07)
x1, y1 = cand(HX[0], HX[1], -13, 7.5, 4)
k = (
    (np.abs(y1 - AXf(x1)) < 8.5)
    & ~samp(G.pside, x1, y1)
    & (samp(G.dh, x1, y1) > 0.3)
    & (bil(G.dw, x1, y1) > 0.9)
    & (nz(G.n1, x1, y1) < 0.52)
)
put("Paardenbloemen", x1[k], y1[k], sPa, 2, (0.8, 1.2), 0.6)
x1, y1 = cand(HX[0], HX[1], -13, 7.5, 5)
k = (np.abs(y1 - AXf(x1)) < 8.5) & ~samp(G.pside, x1, y1) & (samp(G.dh, x1, y1) > 0.35) & (nz(n4, x1, y1) < 0.47)
put("Boterbloem_berm", x1[k], y1[k], sBo, 2, (0.7, 1.1), 0.5)
# gazons, boomgaard, weiland
x, y = cand(-62, -39, 2.4, 15.6, 62)
k = samp(G.pside, x, y) | (y > 5)
x, y = x[k], y[k]
put("Gazon_115", x, y, sG, 3, (0.8, 1.25), 0.25)
x, y = cand(-106, -61.2, 2.8, 34, 32)
k = samp(G.pside, x, y) | (y > 5.5)
x, y = x[k], y[k]
put("Boomgaard", x, y, sG, 3, (1.1, 1.9), 0.25)
k = rng.random(len(x)) < 0.10
put("Boomgaard_pol", x[k] + 0.07, y[k], sB2, 3, (0.45, 0.85), 0.3)
x1, y1 = cand(-106, -40, 3.5, 34, 3.4)
k = nz(n4, x1, y1) > 0.50
put("Boterbloemen", x1[k], y1[k], sBo, 2, (0.6, 1.0), 0.15)
x1, y1 = cand(-106, -40, 3.5, 34, 3.0)
k = nz(n4, x1, y1) < 0.50
put("Paardenbloem_wei", x1[k], y1[k], sPa, 2, (0.8, 1.2), 0.15)
x1, y1 = cand(-63, -39, 3.2, 15, 7)
k = nz(n4, x1, y1) > 0.47
put("Madeliefjes", x1[k], y1[k], sMa, 2, (0.9, 1.3), 0.6)
x, y = cand(-39.5, 12, 4.4, 26, 28)
k = samp(G.pside, x, y) | (y > 8)
x, y = x[k], y[k]
put("Tuin_117", x, y, sG, 3, (1.0, 1.8), 0.25)
x, y = cand(-106, 14, -34, -9.5, 14)
k = y < AXf(x) - 6.5
x, y = x[k], y[k]
put("Zuid_gras", x, y, sG, 3, (1.2, 2.1), 0.22)
k = rng.random(len(x)) < 0.12
put("Zuid_pol", x[k] + 0.1, y[k], sB2, 3, (0.5, 0.95), 0.3)
# verder weg: grof
x, y = cand(G.X0, G.X1, G.Y0, G.Y1, 1.6)
k = (x < HX[0]) | (x > HX[1]) | (y > 30) | (y < -32)
x, y = x[k], y[k]
nr = np.abs(y - AXf(x)) < 8
put("Ver_gras", x, y, sB2, 3, (1.5, 2.8), 0.35)
x, y = cand(G.X0, G.X1, -20, 50, 11)
k = ((x < HX[0]) | (x > HX[1])) & (np.abs(y - AXf(x)) < 8)
put("Ver_berm", x[k], y[k], sB2, 3, (0.9, 1.6), 0.3)
k &= (rng.random(len(x)) < 0.13) & (y > AXf(x)) & (samp(G.dh, x, y) > 0.6)
put("Ver_fluitenkruid", x[k], y[k], sF, 3, (0.8, 1.2), 0.2)
# waterkant
x, y = cand(HX[0] - 10, HX[1] + 20, -3, 9, 9)
dw = bil(G.dw, x, y)
k = (dw > 0.02) & (dw < 0.38) & ~samp(G.pside, x, y) & (nz(n4, x, y) > 0.55) & ~((np.abs(x + 90.5) < 3.4))
put("Gele_lis", x[k], y[k], sI, 3, (0.65, 1.05), 0.8, 0.05, -0.04)
n = 26000
x = rng.uniform(HX[0], HX[1], n)
y = rng.uniform(-16, 8, n)
k = (
    (np.abs(y - AXf(x)) < 8)
    & (samp(G.MW, x, y) == 0)
    & (samp(HM, x, y) == 0)
    & (rng.random(n) < np.where(samp(G.MH, x, y) > 0, 0.55 * np.clip(1 - bil(inn, x, y) / 0.45, 0, 1), 0.22))
)
x, y = x[k], y[k]
strooi(
    "Dorre_bladeren",
    np.c_[x, y, np.where(samp(G.MH, x, y) > 0, 0.028, bil(Z8, x, y) + 0.03)],
    cD,
    1,
    C["Begroeiing"],
    (0.07, 0.125),
    0.22,
    frac=0.5,
)
_r = rng
rng = np.random.default_rng(77)
x, y = cand(-135, -43, 34, 66, 15)
put("Weiland_noord", x, y, sG, 3, (1.5, 2.5), 0.2)
k = rng.random(len(x)) < 0.16
put("Weiland_noord_pol", x[k] + 0.1, y[k], sB2, 3, (0.55, 1.0), 0.3)
x, y = cand(-135, -106, 8, 34, 12)
put("Weiland_west", x, y, sG, 3, (1.4, 2.3), 0.2)
rng = _r
log("gras")

# ---------- hagen ----------
hb = MB()
tot = []
tv = []
for h in G.hedge:
    h = h.buffer(-0.22)
    for q in G.polys(h):
        a, b, c, d = q.bounds
        hero = c > HX[0] and a < HX[1]
        r = 0.1
        w_, h_ = int((c - a) / r) + 3, int((d - b) / r) + 3
        gx, gy = np.meshgrid(a - r + np.arange(w_) * r, b - r + np.arange(h_) * r)
        import shapely

        ins = shapely.contains_xy(q, gx, gy).astype(np.uint8)
        D = cv2.distanceTransform(ins, cv2.DIST_L2, 5) * r
        HT = (
            0.78
            + 0.16 * (bil(G.n1, gx, gy).reshape(gx.shape) - 0.5)
            + 0.20 * (bil(G.n2, gx, gy).reshape(gx.shape) - 0.5)
        )
        Hf = HT * np.sqrt(np.clip(1 - (1 - np.clip(D / 0.42, 0, 1)) ** 2, 0, 1))
        gz = bil(Z8, gx, gy).reshape(gx.shape)
        i = np.arange((h_ - 1) * w_).reshape(h_ - 1, w_)[:, :-1].ravel()
        f = np.stack([i, i + 1, i + 1 + w_, i + w_], 1)
        keep = ins.ravel()[f].sum(1) > 0
        f = f[keep]
        if len(f):
            mesh_np(
                "Haagkern",
                np.c_[gx.ravel(), gy.ravel(), (gz + Hf * 0.86).ravel() - 0.05],
                f,
                None,
                [M["haagkern"]] if "haagkern" in M else [M["onderdak"]],
                True,
                None,
                C["Begroeiing"],
            )
        dens = 95 if hero else 30
        n = int(q.area * dens)
        px = rng.uniform(a, c, n * 2)
        py = rng.uniform(b, d, n * 2)
        k = shapely.contains_xy(q, px, py)
        px, py = px[k], py[k]
        ix = ((px - a + r) / r).astype(int)
        iy = ((py - b + r) / r).astype(int)
        ph = Hf[iy, ix]
        pzz = gz[iy, ix] + ph
        gyy, gxx = np.gradient(Hf, r)
        nn = np.c_[-gxx[iy, ix], -gyy[iy, ix], np.ones(len(px))]
        nn /= np.linalg.norm(nn, axis=1, keepdims=True)
        tot.append(np.c_[px, py, pzz - 0.02])
        tv.append((nn, np.full(len(px), 1.0 if hero else 1.7)))
        # zijkanten
        L = q.exterior
        n = int(L.length * (75 if hero else 24))
        s = rng.random(n) * L.length
        pt = np.array([L.interpolate(v).coords[0] for v in s])
        p2 = np.array([L.interpolate(min(v + 0.05, L.length)).coords[0] for v in s])
        t = p2 - pt
        t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9
        no = np.c_[t[:, 1], -t[:, 0]] * (1 if L.is_ccw else -1)
        zq = rng.random(n) ** 0.85 * 0.66
        tot.append(np.c_[pt + no * (0.05 - 0.10 * (zq / 0.66)[:, None] ** 2), bil(Z8, pt[:, 0], pt[:, 1]) + zq])
        tv.append((np.c_[no, np.full(n, 0.35)], np.full(n, 1.0 if hero else 1.7)))
p = np.concatenate(tot)
nn = nrm(np.concatenate([a for a, b in tv]) + rng.normal(0, 0.22, (len(p), 3)))
sc = np.concatenate([b for a, b in tv]) * rng.uniform(0.8, 1.25, len(p))
a = nrm(np.cross(nn, rng.normal(0, 1, (len(p), 3))))
strooi("Hagen", p, sH, 4, C["Begroeiing"], frac=0.13, rot=euler_from_axes(a, np.cross(nn, a), nn), sch=sc)
log("hagen", len(p))
exec(open(DEEL1_BRON + "/build3.py").read())
