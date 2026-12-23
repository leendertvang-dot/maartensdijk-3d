import bpy, numpy as np, math
from mathutils import Vector


def mesh_np(name, V, F, uv=None, mats=(), smooth=False, attrs=None, coll=None, obj=True, midx=None, col=None):
    """Snelle mesh uit numpy. F: (n,3) of (n,4). uv: per punt (nV,2) of per hoek (nF*k,2)."""
    me = bpy.data.meshes.new(name)
    V = np.asarray(V, np.float32)
    F = np.asarray(F, np.int32)
    k = F.shape[1]
    me.vertices.add(len(V))
    me.vertices.foreach_set("co", V.ravel())
    me.loops.add(F.size)
    me.loops.foreach_set("vertex_index", F.ravel())
    me.polygons.add(len(F))
    me.polygons.foreach_set("loop_start", np.arange(0, F.size, k, dtype=np.int32))
    try:
        me.polygons.foreach_set("loop_total", np.full(len(F), k, np.int32))
    except Exception:
        pass
    if uv is not None:
        uv = np.asarray(uv, np.float32)
        if len(uv) == len(V) and len(uv) != F.size:
            uv = uv[F.ravel()]
        l = me.uv_layers.new(name="UVMap")
        l.data.foreach_set("uv", uv.ravel())
    for n, a in (attrs or {}).items():
        at = me.attributes.new(n, "FLOAT", "POINT")
        at.data.foreach_set("value", np.asarray(a, np.float32))
    for m in mats:
        me.materials.append(m)
    if midx is not None:
        me.polygons.foreach_set("material_index", np.asarray(midx, np.int32))
    me.polygons.foreach_set("use_smooth", np.full(len(F), bool(smooth)))
    me.update(calc_edges=True)
    me.validate()
    if not obj:
        return me
    o = bpy.data.objects.new(name, me)
    (coll or bpy.context.scene.collection).objects.link(o)
    return o


class MB:
    """Verzamelt vlakken per materiaal en maakt er per groep een object van."""

    def __init__(s):
        s.d = {}

    def g(s, m):
        return s.d.setdefault(m, {"v": [], "f": [], "uv": []})

    def face(s, m, pts, uv=None):
        g = s.g(m)
        i = len(g["v"])
        g["v"] += [tuple(p) for p in pts]
        g["f"].append(list(range(i, i + len(pts))))
        if uv is None:
            p = np.array(pts, float)
            n = np.cross(p[1] - p[0], p[2] - p[0])
            n /= np.linalg.norm(n) + 1e-9
            a = np.array([-n[1], n[0], 0]) if abs(n[2]) < 0.95 else np.array([1.0, 0, 0])
            a /= np.linalg.norm(a) + 1e-9
            b = np.cross(n, a)
            uv = [(float(q @ a), float(q @ b)) for q in p]
        g["uv"] += [tuple(u) for u in uv]

    def box(s, m, O, U, V, W, lo, hi, skip=()):
        """balk in lokaal stelsel O + u U + v V + w W"""
        O, U, V, W = [np.array(x, float) for x in (O, U, V, W)]
        a, b, c = lo
        d, e, f = hi
        P = lambda u, v, w: O + U * u + V * v + W * w
        q = {
            "-w": [(a, b, c), (a, e, c), (d, e, c), (d, b, c)],
            "+w": [(a, b, f), (d, b, f), (d, e, f), (a, e, f)],
            "-v": [(a, b, c), (d, b, c), (d, b, f), (a, b, f)],
            "+v": [(a, e, c), (a, e, f), (d, e, f), (d, e, c)],
            "-u": [(a, b, c), (a, b, f), (a, e, f), (a, e, c)],
            "+u": [(d, b, c), (d, e, c), (d, e, f), (d, b, f)],
        }
        flip = np.dot(np.cross(U, V), W) < 0
        for k, pp in q.items():
            if k in skip:
                continue
            pts = [P(*x) for x in pp]
            uv = [(x[0] if k[1] != "u" else x[1], x[2] if k[1] != "w" else x[1]) for x in pp]
            if flip:
                pts = pts[::-1]
                uv = uv[::-1]
            s.face(m, pts, uv)

    def build(s, name, mats, coll, smooth=()):
        objs = []
        for m, g in s.d.items():
            if not g["f"]:
                continue
            me = bpy.data.meshes.new(f"{name}_{m}")
            me.from_pydata(g["v"], [], g["f"])
            l = me.uv_layers.new(name="UVMap")
            k = 0
            for poly in me.polygons:
                for li, vi in zip(poly.loop_indices, poly.vertices):
                    l.data[li].uv = g["uv"][vi]
            me.materials.append(mats[m])
            me.update()
            o = bpy.data.objects.new(f"{name}_{m}", me)
            coll.objects.link(o)
            if m in smooth:
                for p in me.polygons:
                    p.use_smooth = True
            objs.append(o)
        return objs


# ---------- materialen ----------
class NT:
    def __init__(s, mat):
        s.m = mat
        mat.use_nodes = True
        s.t = mat.node_tree
        s.t.nodes.clear()
        s.x = -200

    def n(s, typ, **kw):
        nd = s.t.nodes.new(typ)
        nd.location = (s.x, 0)
        s.x += 30
        for k, v in kw.items():
            if k.startswith("i_"):
                key = k[2:]
                key = int(key) if key.isdigit() else key.replace("_", " ")
                nd.inputs[key].default_value = v
            else:
                setattr(nd, k, v)
        return nd

    def l(s, a, b):
        s.t.links.new(a, b)

    def math(s, op, a, b=None, c=None, clamp=False):
        nd = s.n("ShaderNodeMath", operation=op, use_clamp=clamp)
        for i, x in enumerate((a, b, c)):
            if x is None:
                continue
            if isinstance(x, (int, float)):
                nd.inputs[i].default_value = x
            else:
                s.l(x, nd.inputs[i])
        return nd.outputs[0]

    def mix(s, f, a, b, mode="MIX"):
        nd = s.n("ShaderNodeMix", data_type="RGBA", blend_type=mode, clamp_factor=True)
        for i, x in ((0, f), (6, a), (7, b)):
            if isinstance(x, (int, float)):
                nd.inputs[i].default_value = x
            elif isinstance(x, tuple):
                nd.inputs[i].default_value = x if len(x) == 4 else (*x, 1)
            else:
                s.l(x, nd.inputs[i])
        return nd.outputs[2]

    def ramp(s, f, stops, interp="LINEAR"):
        nd = s.n("ShaderNodeValToRGB")
        r = nd.color_ramp
        r.interpolation = interp
        while len(r.elements) > 1:
            r.elements.remove(r.elements[-1])
        for i, (p, c) in enumerate(stops):
            e = r.elements[0] if i == 0 else r.elements.new(p)
            e.position = p
            e.color = (c, c, c, 1) if isinstance(c, (int, float)) else (*c, 1)
        s.l(f, nd.inputs[0])
        return nd.outputs[0]

    def noise(s, vec, scale, detail=4, rough=0.55, dist=0.0, dim="3D"):
        nd = s.n("ShaderNodeTexNoise", noise_dimensions=dim)
        nd.inputs["Scale"].default_value = scale
        nd.inputs["Detail"].default_value = detail
        nd.inputs["Roughness"].default_value = rough
        nd.inputs["Distortion"].default_value = dist
        if vec is not None:
            s.l(vec, nd.inputs["Vector"])
        return nd.outputs[0]

    def mapping(s, vec, scale=(1, 1, 1), loc=(0, 0, 0), rot=(0, 0, 0)):
        nd = s.n("ShaderNodeMapping")
        nd.inputs["Scale"].default_value = scale
        nd.inputs["Location"].default_value = loc
        nd.inputs["Rotation"].default_value = rot
        s.l(vec, nd.inputs["Vector"])
        return nd.outputs[0]

    def bump(s, h, strength=0.3, dist=0.02, normal=None):
        nd = s.n("ShaderNodeBump")
        nd.inputs["Strength"].default_value = strength
        nd.inputs["Distance"].default_value = dist
        s.l(h, nd.inputs["Height"])
        if normal is not None:
            s.l(normal, nd.inputs["Normal"])
        return nd.outputs[0]

    def bsdf(s, color, rough=0.7, spec=0.4, normal=None, metal=0.0, out=True, **kw):
        nd = s.n("ShaderNodeBsdfPrincipled")

        def put(k, x):
            if isinstance(x, (int, float)):
                nd.inputs[k].default_value = x
            elif isinstance(x, tuple):
                nd.inputs[k].default_value = x if len(x) == 4 else (*x, 1)
            else:
                s.l(x, nd.inputs[k])

        put("Base Color", color)
        put("Roughness", rough)
        put("Specular IOR Level", spec)
        put("Metallic", metal)
        if normal is not None:
            s.l(normal, nd.inputs["Normal"])
        for k, v in kw.items():
            put(k.replace("_", " "), v)
        if out:
            s.out(nd.outputs[0])
        return nd.outputs[0]

    def out(s, sh, disp=None):
        o = s.n("ShaderNodeOutputMaterial")
        s.l(sh, o.inputs[0])
        if disp is not None:
            s.l(disp, o.inputs[2])

    def coord(s, k="Object"):
        return s.n("ShaderNodeTexCoord").outputs[k]

    def uv(s):
        return s.n("ShaderNodeTexCoord").outputs["UV"]

    def pos(s):
        return s.n("ShaderNodeNewGeometry").outputs["Position"]

    def attr(s, name, k="Fac"):
        return s.n("ShaderNodeAttribute", attribute_name=name).outputs[k]

    def objrnd(s):
        return s.n("ShaderNodeObjectInfo").outputs["Random"]


def mat(name):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    return m


def m_leaf(
    name="Eikenblad", dark=(0.052, 0.112, 0.016), light=(0.140, 0.225, 0.034), trans=(0.38, 0.56, 0.055), tw=0.50
):
    m = mat(name)
    t = NT(m)
    rnd = t.attr("rnd")
    dep = t.attr("dep")
    obj = t.objrnd()
    base = t.mix(rnd, dark, light)
    base = t.mix(t.math("MULTIPLY", dep, 0.35), base, (0.13, 0.20, 0.030))
    hue = t.n("ShaderNodeHueSaturation")
    t.l(base, hue.inputs["Color"])
    t.l(t.math("ADD", 0.485, t.math("MULTIPLY", obj, 0.03)), hue.inputs["Hue"])
    t.l(t.math("ADD", 0.86, t.math("MULTIPLY", obj, 0.28)), hue.inputs["Value"])
    p = t.bsdf(hue.outputs[0], rough=0.42, spec=0.35, out=False)
    tr = t.n("ShaderNodeBsdfTranslucent")
    t.l(t.mix(rnd, trans, (trans[0] * 1.25, trans[1] * 1.1, trans[2])), tr.inputs[0])
    mx = t.n("ShaderNodeMixShader")
    mx.inputs[0].default_value = tw
    t.l(p, mx.inputs[1])
    t.l(tr.outputs[0], mx.inputs[2])
    t.out(mx.outputs[0])
    return m


def m_bark(name="Eikenschors"):
    m = mat(name)
    t = NT(m)
    c = t.coord("Object")
    r = t.attr("rad")
    w = t.n("ShaderNodeTexNoise")
    w.inputs["Scale"].default_value = 2.2
    w.inputs["Detail"].default_value = 3
    t.l(c, w.inputs["Vector"])
    sc = t.n("ShaderNodeVectorMath", operation="SCALE")
    t.l(w.outputs["Color"], sc.inputs[0])
    sc.inputs["Scale"].default_value = 0.14
    va = t.n("ShaderNodeVectorMath", operation="ADD")
    t.l(c, va.inputs[0])
    t.l(sc.outputs[0], va.inputs[1])

    def ridged(s, z, det, off):
        n = t.noise(t.mapping(va.outputs[0], (1, 1, z), off), s, det, 0.55, 0.25)
        return t.math("MULTIPLY", t.math("ABSOLUTE", t.math("SUBTRACT", n, 0.5)), 2.0)

    a = ridged(17, 0.105, 3, (0, 0, 0))
    b_ = ridged(31, 0.15, 3, (3.1, 1.7, 0.4))
    fine = t.noise(t.mapping(c, (1, 1, 0.4)), 75, 5, 0.7)
    big = t.noise(c, 0.9, 3)
    rg = t.math(
        "ADD",
        t.math("MULTIPLY", t.ramp(a, [(0.0, 0.0), (0.10, 0.42), (0.30, 0.90), (0.6, 1.0)]), 0.68),
        t.math("MULTIPLY", t.ramp(b_, [(0.0, 0.0), (0.12, 0.55), (0.4, 1.0)]), 0.32),
    )
    col = t.ramp(
        rg,
        [
            (0.0, (0.026, 0.021, 0.016)),
            (0.35, (0.085, 0.071, 0.054)),
            (0.75, (0.185, 0.158, 0.125)),
            (1.0, (0.245, 0.215, 0.172)),
        ],
    )
    col = t.mix(t.math("MULTIPLY", fine, 0.45), col, (0.15, 0.13, 0.105))
    col = t.mix(t.math("MULTIPLY", big, 0.35), col, (0.105, 0.100, 0.080))
    g = t.n("ShaderNodeNewGeometry")
    sx = t.n("ShaderNodeSeparateXYZ")
    t.l(g.outputs["Normal"], sx.inputs[0])
    pz = t.n("ShaderNodeSeparateXYZ")
    t.l(c, pz.inputs[0])
    north = t.math("ADD", t.math("MULTIPLY", sx.outputs[1], 0.55), t.math("MULTIPLY", sx.outputs[0], -0.25))
    low = t.math("SUBTRACT", 1.0, t.math("MULTIPLY", pz.outputs[2], 0.20), clamp=True)
    moss = t.math(
        "MULTIPLY",
        t.math("ADD", north, t.math("MULTIPLY", low, 0.50)),
        t.ramp(big, [(0.40, 0.0), (0.62, 1.0)]),
        clamp=True,
    )
    col = t.mix(t.math("MULTIPLY", moss, 0.70), col, (0.085, 0.105, 0.028))
    col = t.mix(t.ramp(r, [(0.0, 1.0), (0.05, 0.0)]), col, (0.105, 0.092, 0.073))
    h = t.math("ADD", rg, t.math("MULTIPLY", fine, 0.16))
    b = t.n("ShaderNodeBump")
    b.inputs["Distance"].default_value = 0.028
    t.l(h, b.inputs["Height"])
    t.l(t.ramp(r, [(0.0, 0.05), (0.12, 0.95)]), b.inputs["Strength"])
    t.bsdf(col, rough=0.88, spec=0.22, normal=b.outputs[0])
    return m


def add_sun(az, el, strength, color, angle=0.0095, coll=None):
    L = bpy.data.lights.new("Zon", "SUN")
    L.energy = strength
    L.color = color
    L.angle = angle
    o = bpy.data.objects.new("Zon", L)
    (coll or bpy.context.scene.collection).objects.link(o)
    a, e = math.radians(az), math.radians(el)
    d = Vector((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)))
    o.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    o.location = d * 60
    return o, d


# ---------- blad als instantie via geometry nodes ----------
def leaf_mesh(kind="eik"):
    n = "blad_" + kind
    if n in bpy.data.meshes:
        return bpy.data.meshes[n]
    if kind == "eik":
        mid = [(0, 0), (0.5, 0), (1, 0)]
        side = [(0.29, 0.185), (0.44, 0.085), (0.67, 0.26)]  # 8 driehoeken, gelobd silhouet
        z = lambda x, y: 0.32 * abs(y) - 0.12 * (x - 0.45) ** 2
        v = [(x, 0, z(x, 0)) for x, _ in mid] + [(x, y, z(x, y)) for x, y in side] + [(x, -y, z(x, y)) for x, y in side]
        f = []
        for o, sg in ((3, 1), (6, -1)):
            a, b, c = range(o, o + 3)
            for t in ((0, b, a), (0, 1, b), (1, c, b), (1, 2, c)):
                f.append(t if sg > 0 else t[::-1])
    else:
        v = [(0, 0, 0), (1, 0, -0.05), (0.36, 0.20, 0.07), (0.76, 0.20, 0.05), (0.36, -0.20, 0.07), (0.76, -0.20, 0.05)]
        f = [(0, 1, 3), (0, 3, 2), (0, 4, 5), (0, 5, 1)]
    me = bpy.data.meshes.new(n)
    me.from_pydata(v, [], f)
    me.update()
    return me


def points_obj(name, p, e, s, rnd, dep, coll):
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(p))
    me.vertices.foreach_set("co", np.asarray(p, np.float32).ravel())
    a = me.attributes.new("rot", "FLOAT_VECTOR", "POINT")
    a.data.foreach_set("vector", np.asarray(e, np.float32).ravel())
    for n, x in (("sch", s), ("rnd", rnd), ("dep", dep)):
        a = me.attributes.new(n, "FLOAT", "POINT")
        a.data.foreach_set("value", np.asarray(x, np.float32))
    me.update()
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    return o


def gn_leaves(material, leafobj):
    """punten -> bladeren, gerealiseerd tot een mesh"""
    k = "GN_bladeren_" + leafobj.name
    if k in bpy.data.node_groups:
        return bpy.data.node_groups[k]
    g = bpy.data.node_groups.new(k, "GeometryNodeTree")
    g.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    g.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    N = g.nodes
    L = g.links
    i = N.new("NodeGroupInput")
    o = N.new("NodeGroupOutput")
    m2p = N.new("GeometryNodeMeshToPoints")
    inst = N.new("GeometryNodeInstanceOnPoints")
    oi = N.new("GeometryNodeObjectInfo")
    oi.inputs[0].default_value = leafobj
    ar = N.new("GeometryNodeInputNamedAttribute")
    ar.data_type = "FLOAT_VECTOR"
    ar.inputs[0].default_value = "rot"
    e2r = N.new("FunctionNodeEulerToRotation")
    as_ = N.new("GeometryNodeInputNamedAttribute")
    as_.data_type = "FLOAT"
    as_.inputs[0].default_value = "sch"
    re = N.new("GeometryNodeRealizeInstances")
    sm = N.new("GeometryNodeSetMaterial")
    sm.inputs["Material"].default_value = material
    L.new(i.outputs[0], m2p.inputs[0])
    L.new(m2p.outputs[0], inst.inputs["Points"])
    L.new(oi.outputs["Geometry"], inst.inputs["Instance"])
    L.new(ar.outputs["Attribute"], e2r.inputs[0])
    L.new(e2r.outputs[0], inst.inputs["Rotation"])
    L.new(as_.outputs["Attribute"], inst.inputs["Scale"])
    q = inst.outputs[0]
    for nm in ("rot", "sch"):  # niet meer nodig na plaatsing, scheelt geheugen
        rm = N.new("GeometryNodeRemoveAttribute")
        rm.inputs["Name"].default_value = nm
        L.new(q, rm.inputs[0])
        q = rm.outputs[0]
    L.new(q, re.inputs[0])
    L.new(re.outputs[0], sm.inputs[0])
    L.new(sm.outputs[0], o.inputs[0])
    for a, nd in enumerate((i, m2p, ar, e2r, as_, oi, inst, re, sm, o)):
        nd.location = (a * 180, 0)
    return g
