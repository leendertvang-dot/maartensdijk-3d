from lib import *


def brick(
    name,
    cols,
    mortar=(0.33, 0.31, 0.28),
    bw=0.22,
    rh=0.0625,
    ms=0.0055,
    offset=0.5,
    bump=0.5,
    weather=0.35,
    rough=0.88,
    dirty=True,
    vec=None,
    rot=0,
    relief=0.006,
):
    m = mat(name)
    t = NT(m)
    uv = t.uv()
    if rot:
        uv = t.mapping(uv, (1, 1, 1), (0, 0, 0), (0, 0, rot))
    w = t.n("ShaderNodeTexNoise")
    w.inputs["Scale"].default_value = 9
    w.inputs["Detail"].default_value = 2
    t.l(uv, w.inputs["Vector"])
    ws = t.n("ShaderNodeVectorMath", operation="SCALE")
    t.l(w.outputs["Color"], ws.inputs[0])
    ws.inputs["Scale"].default_value = 0.004
    va = t.n("ShaderNodeVectorMath", operation="ADD")
    t.l(uv, va.inputs[0])
    t.l(ws.outputs[0], va.inputs[1])
    b = t.n("ShaderNodeTexBrick", offset=offset, offset_frequency=2)
    t.l(va.outputs[0], b.inputs["Vector"])
    for k, v in (
        ("Color1", (0, 0, 0, 1)),
        ("Color2", (1, 1, 1, 1)),
        ("Mortar", (0.5, 0.5, 0.5, 1)),
        ("Scale", 1.0),
        ("Mortar Size", ms),
        ("Mortar Smooth", 0.25),
        ("Bias", 0.0),
        ("Brick Width", bw),
        ("Row Height", rh),
    ):
        b.inputs[k].default_value = v
    n = len(cols)
    c = t.ramp(b.outputs["Color"], [(i / (n - 1), cc) for i, cc in enumerate(cols)])
    fine = t.noise(uv, 95, 5, 0.7)
    big = t.noise(t.coord("Object"), 0.55, 5, 0.6)
    c = t.mix(t.math("MULTIPLY", t.math("SUBTRACT", fine, 0.35, clamp=True), 0.9), c, tuple(x * 0.45 for x in cols[0]))
    c = t.mix(b.outputs["Fac"], c, t.mix(fine, tuple(x * 0.6 for x in mortar), mortar))
    c = t.mix(t.math("MULTIPLY", t.ramp(big, [(0.42, 0.0), (0.72, 1.0)]), weather), c, (0.09, 0.085, 0.07))
    if dirty:
        z = t.n("ShaderNodeSeparateXYZ")
        t.l(t.pos(), z.inputs[0])
        lo = t.math("SUBTRACT", 1.0, t.math("MULTIPLY", z.outputs[2], 1.1), clamp=True)
        c = t.mix(t.math("MULTIPLY", t.math("MULTIPLY", lo, big), 0.8), c, (0.055, 0.065, 0.035))
    h = t.math(
        "ADD", t.math("MULTIPLY", t.math("SUBTRACT", 1.0, b.outputs["Fac"]), 1.0), t.math("MULTIPLY", fine, 0.28)
    )
    t.bsdf(c, rough=rough, spec=0.25, normal=t.bump(h, bump, relief))
    return m


def paint(name, col, rough=0.42, dirt=0.25, bump=0.12, spec=0.45, grain=30):
    m = mat(name)
    t = NT(m)
    o = t.coord("Object")
    n = t.noise(o, 2.2, 5, 0.62)
    f = t.noise(o, grain, 4, 0.6)
    z = t.n("ShaderNodeSeparateXYZ")
    t.l(t.pos(), z.inputs[0])
    lo = t.math("SUBTRACT", 1.0, t.math("MULTIPLY", z.outputs[2], 1.6), clamp=True)
    d = t.math(
        "MULTIPLY", t.math("ADD", t.ramp(n, [(0.45, 0.0), (0.8, 1.0)]), t.math("MULTIPLY", lo, 0.8)), dirt, clamp=True
    )
    c = t.mix(d, col, (col[0] * 0.35 + 0.03, col[1] * 0.36 + 0.03, col[2] * 0.28 + 0.015))
    t.bsdf(c, rough=t.math("ADD", rough, t.math("MULTIPLY", f, 0.2)), spec=spec, normal=t.bump(f, bump, 0.004))
    return m


def rooftile(name, cols, w=0.205, c=0.315, moss=0.35, rough=0.62, flat=False, spec=0.4):
    m = mat(name)
    t = NT(m)
    uv = t.uv()
    s = t.n("ShaderNodeSeparateXYZ")
    t.l(uv, s.inputs[0])
    u = t.math("DIVIDE", s.outputs[0], w)
    v = t.math("DIVIDE", s.outputs[1], c)
    cb = t.n("ShaderNodeCombineXYZ")
    t.l(t.math("FLOOR", u), cb.inputs[0])
    t.l(t.math("FLOOR", v), cb.inputs[1])
    wn = t.n("ShaderNodeTexWhiteNoise", noise_dimensions="2D")
    t.l(cb.outputs[0], wn.inputs["Vector"])
    n = len(cols)
    col = t.ramp(wn.outputs["Value"], [(i / (n - 1), x) for i, x in enumerate(cols)])
    o = t.coord("Object")
    big = t.noise(o, 0.7, 6, 0.65)
    fine = t.noise(o, 28, 5, 0.7)
    sp = t.noise(o, 7, 6, 0.7)
    col = t.mix(
        t.math("MULTIPLY", t.math("SUBTRACT", fine, 0.3, clamp=True), 0.8), col, tuple(x * 0.5 for x in cols[0])
    )
    ms = t.math(
        "MULTIPLY",
        t.ramp(t.math("ADD", t.math("MULTIPLY", big, 0.6), t.math("MULTIPLY", sp, 0.4)), [(0.49, 0.0), (0.60, 1.0)]),
        moss,
    )
    col = t.mix(ms, col, (0.085, 0.092, 0.040))
    lich = t.ramp(t.noise(o, 17, 3, 0.5), [(0.66, 0.0), (0.70, 1.0)])
    col = t.mix(t.math("MULTIPLY", lich, 0.45 * moss * 2), col, (0.30, 0.31, 0.24))
    h = t.math("MULTIPLY", fine, 0.25)
    if flat:
        fu = t.math("FRACT", u)
        fv = t.math("FRACT", v)
        wv = t.math(
            "POWER", t.math("ADD", 0.5, t.math("MULTIPLY", t.math("COSINE", t.math("MULTIPLY", u, 6.28318)), 0.5)), 1.5
        )
        h = t.math("ADD", h, t.math("ADD", wv, t.math("MULTIPLY", t.math("SUBTRACT", 1.0, fv), 0.75)))
        sh = t.ramp(fv, [(0.0, 0.0), (0.10, 1.0), (1.0, 1.0)])
        col = t.mix(sh, tuple(x * 0.25 for x in cols[0]), col)
        t.bsdf(col, rough=rough, spec=spec, normal=t.bump(h, 0.8, 0.035))
    else:
        t.bsdf(col, rough=t.math("ADD", rough, t.math("MULTIPLY", ms, 0.3)), spec=spec, normal=t.bump(h, 0.45, 0.004))
    return m


def glass(name="glas"):
    m = mat(name)
    t = NT(m)
    s = t.n("ShaderNodeSeparateXYZ")
    t.l(t.uv(), s.inputs[0])
    u = t.math("FRACT", s.outputs[0])
    v = s.outputs[1]
    k = t.math("FLOOR", s.outputs[0])
    e = t.math("ABSOLUTE", t.math("SUBTRACT", u, 0.5))
    fold = t.math("ADD", 0.62, t.math("MULTIPLY", t.math("SINE", t.math("MULTIPLY", u, 95)), 0.30))
    cur = t.ramp(
        t.math("ADD", e, t.math("MULTIPLY", t.math("SINE", t.math("MULTIPLY", v, 3.1)), -0.05)),
        [(0.325, 0.0), (0.34, 1.0)],
    )
    val = t.ramp(v, [(0.855, 0.0), (0.865, 1.0)])
    cu = t.math("MAXIMUM", cur, val)
    sill = t.math(
        "MULTIPLY", t.ramp(v, [(0.12, 1.0), (0.16, 0.0)]), t.ramp(t.noise(t.uv(), 9, 3), [(0.52, 0.0), (0.56, 1.0)])
    )
    room = t.mix(t.noise(t.uv(), 2.4, 2), (0.010, 0.011, 0.013), (0.045, 0.040, 0.034))
    room = t.mix(sill, room, (0.045, 0.085, 0.02))
    col = t.mix(cu, room, t.mix(fold, (0.13, 0.12, 0.10), (0.52, 0.49, 0.43)))
    nz = t.noise(t.coord("Object"), 1.6, 2)
    bp = t.bump(nz, 0.05, 0.05)
    d = t.bsdf(col, rough=0.9, spec=0.0, out=False)
    g = t.n("ShaderNodeBsdfGlossy")
    g.inputs["Roughness"].default_value = 0.015
    g.inputs["Color"].default_value = (0.95, 0.97, 1, 1)
    t.l(bp, g.inputs["Normal"])
    fr = t.n("ShaderNodeFresnel")
    fr.inputs["IOR"].default_value = 1.52
    f = t.math("ADD", 0.06, t.math("MULTIPLY", fr.outputs[0], 1.25), clamp=True)
    mx = t.n("ShaderNodeMixShader")
    t.l(f, mx.inputs[0])
    t.l(d, mx.inputs[1])
    t.l(g.outputs[0], mx.inputs[2])
    t.out(mx.outputs[0])
    return m


def asphalt(name, base, lane=False):
    m = mat(name)
    t = NT(m)
    p = t.pos()
    v = t.n("ShaderNodeTexVoronoi")
    v.inputs["Scale"].default_value = 115
    t.l(p, v.inputs["Vector"])
    sv = t.n("ShaderNodeSeparateColor")
    t.l(v.outputs["Color"], sv.inputs[0])
    fine = t.noise(p, 260, 3, 0.6)
    mid = t.noise(p, 3.2, 6, 0.62)
    big = t.noise(p, 0.35, 4, 0.55)
    st = t.ramp(sv.outputs[0], [(0, 0.62), (0.55, 0.95), (0.86, 1.15), (1.0, 1.75)])
    c = t.mix(1.0, base, st, "MULTIPLY")
    c = t.mix(t.math("MULTIPLY", mid, 0.55), c, tuple(x * 0.62 for x in base))
    c = t.mix(t.math("MULTIPLY", t.ramp(big, [(0.4, 0.0), (0.7, 1.0)]), 0.45), c, tuple(x * 1.35 for x in base))
    # scheuren
    w = t.n("ShaderNodeTexNoise")
    w.inputs["Scale"].default_value = 1.4
    w.inputs["Detail"].default_value = 6
    t.l(p, w.inputs["Vector"])
    ws = t.n("ShaderNodeVectorMath", operation="SCALE")
    t.l(w.outputs["Color"], ws.inputs[0])
    ws.inputs["Scale"].default_value = 1.1
    va = t.n("ShaderNodeVectorMath", operation="ADD")
    t.l(p, va.inputs[0])
    t.l(ws.outputs[0], va.inputs[1])
    cr = t.n("ShaderNodeTexVoronoi", feature="DISTANCE_TO_EDGE")
    cr.inputs["Scale"].default_value = 0.27
    t.l(va.outputs[0], cr.inputs["Vector"])
    ck = t.math(
        "MULTIPLY",
        t.ramp(cr.outputs["Distance"], [(0.0, 1.0), (0.0022, 1.0), (0.0045, 0.0)]),
        t.ramp(t.noise(p, 0.22, 2), [(0.50, 0.0), (0.56, 1.0)]),
    )
    c = t.mix(t.math("MULTIPLY", ck, 0.8), c, (0.012, 0.012, 0.012))
    # zand en stof langs de rand
    ed = t.attr("rand")
    du = t.math(
        "MULTIPLY",
        t.ramp(ed, [(0.0, 1.0), (0.22, 0.55), (0.6, 0.12), (1.0, 0.0)]),
        t.ramp(t.noise(p, 5.5, 6, 0.7), [(0.36, 0.0), (0.62, 1.0)]),
    )
    c = t.mix(t.math("MULTIPLY", du, 0.75), c, (0.125, 0.098, 0.066))
    h = t.math(
        "ADD",
        t.math("MULTIPLY", v.outputs["Distance"], -1.2),
        t.math("ADD", t.math("MULTIPLY", fine, 0.35), t.math("MULTIPLY", ck, -1.5)),
    )
    r = t.math("ADD", 0.70, t.math("MULTIPLY", mid, 0.2))
    t.bsdf(c, rough=r, spec=0.38, normal=t.bump(h, 0.42, 0.0045))
    return m


def marking():
    m = mat("Wegmarkering")
    t = NT(m)
    p = t.pos()
    n = t.noise(p, 42, 5, 0.7)
    b = t.noise(p, 2.1, 3)
    w = t.ramp(t.math("ADD", t.math("MULTIPLY", n, 0.72), t.math("MULTIPLY", b, 0.28)), [(0.36, 0.0), (0.43, 1.0)])
    c = t.mix(w, (0.10, 0.095, 0.09), t.mix(b, (0.52, 0.51, 0.48), (0.74, 0.73, 0.70)))
    t.bsdf(c, rough=0.62, spec=0.4, normal=t.bump(n, 0.25, 0.003))
    return m


def water():
    m = mat("Water")
    t = NT(m)
    p = t.pos()
    a = t.noise(t.mapping(p, (1, 1.8, 1)), 1.25, 3, 0.5, 0.4)
    b = t.noise(t.mapping(p, (1, 1.5, 1), rot=(0, 0, 0.5)), 6.5, 3, 0.55)
    h = t.math("ADD", a, t.math("MULTIPLY", b, 0.16))
    bp = t.bump(h, 0.085, 0.05)
    ed = t.attr("oever")
    cell = t.n("ShaderNodeTexVoronoi")
    cell.inputs["Scale"].default_value = 150
    t.l(p, cell.inputs["Vector"])
    f = t.math("ADD", t.math("MULTIPLY", t.noise(p, 1.1, 5, 0.62), 1.0), t.math("MULTIPLY", ed, 0.36))
    k = t.ramp(f, [(0.735, 0.0), (0.80, 1.0)])
    dots = t.ramp(cell.outputs["Distance"], [(0.36, 1.0), (0.50, 0.0)])
    kr = t.math("MULTIPLY", k, dots)
    sc = t.n("ShaderNodeSeparateColor")
    t.l(cell.outputs["Color"], sc.inputs[0])
    wt = t.bsdf((0.010, 0.013, 0.006), rough=0.018, spec=0.5, normal=bp, out=False, IOR=1.333)
    kd = t.bsdf(t.mix(sc.outputs[0], (0.085, 0.15, 0.018), (0.20, 0.29, 0.045)), rough=0.55, spec=0.35, out=False)
    mx = t.n("ShaderNodeMixShader")
    t.l(kr, mx.inputs[0])
    t.l(wt, mx.inputs[1])
    t.l(kd, mx.inputs[2])
    t.out(mx.outputs[0])
    return m


def soil():
    m = mat("Bodem")
    t = NT(m)
    p = t.pos()
    d = t.attr("kaal")
    wd = t.attr("weide")
    oe = t.attr("nat")
    n = t.noise(p, 1.7, 6, 0.62)
    f = t.noise(p, 19, 6, 0.7)
    g = t.noise(p, 0.09, 4, 0.55)
    h = t.noise(p, 70, 4, 0.7)
    gr = t.mix(n, (0.040, 0.070, 0.014), (0.085, 0.135, 0.026))
    gr = t.mix(t.math("MULTIPLY", f, 0.55), gr, (0.030, 0.050, 0.010))
    w = t.mix(g, (0.070, 0.125, 0.022), (0.125, 0.190, 0.036))
    w = t.mix(t.math("MULTIPLY", n, 0.6), w, (0.060, 0.105, 0.018))
    w = t.mix(t.math("MULTIPLY", f, 0.35), w, (0.05, 0.085, 0.015))
    # verre polder: smalle percelen met sloten, haaks op de weg
    s3 = t.n("ShaderNodeSeparateXYZ")
    t.l(p, s3.inputs[0])
    ac = t.math("ADD", t.math("MULTIPLY", s3.outputs[0], 0.956), t.math("MULTIPLY", s3.outputs[1], -0.293))
    pl = t.math("DIVIDE", ac, 52.0)
    wn = t.n("ShaderNodeTexWhiteNoise", noise_dimensions="1D")
    t.l(t.math("FLOOR", pl), wn.inputs["W"])
    vr = t.attr("ver")
    w = t.mix(
        t.math("MULTIPLY", vr, 0.75),
        w,
        t.ramp(
            wn.outputs["Value"],
            [
                (0, (0.060, 0.110, 0.020)),
                (0.35, (0.095, 0.150, 0.030)),
                (0.7, (0.130, 0.185, 0.040)),
                (1.0, (0.165, 0.195, 0.060)),
            ],
        ),
    )
    sl = t.math(
        "MULTIPLY",
        vr,
        t.ramp(t.math("ABSOLUTE", t.math("SUBTRACT", t.math("FRACT", pl), 0.5)), [(0.480, 0.0), (0.486, 1.0)]),
    )
    w = t.mix(sl, w, (0.022, 0.032, 0.012))
    c = t.mix(wd, gr, w)
    so = t.mix(f, (0.050, 0.036, 0.023), (0.150, 0.112, 0.072))
    so = t.mix(t.ramp(h, [(0.62, 0.0), (0.70, 1.0)]), so, (0.24, 0.21, 0.17))
    k = t.ramp(t.math("ADD", d, t.math("MULTIPLY", t.math("SUBTRACT", n, 0.5), 0.75)), [(0.40, 0.0), (0.62, 1.0)])
    c = t.mix(k, c, so)
    c = t.mix(t.math("MULTIPLY", oe, 0.85), c, (0.022, 0.018, 0.011))
    t.bsdf(
        c,
        rough=t.math("SUBTRACT", 0.96, t.math("MULTIPLY", oe, 0.45)),
        spec=0.25,
        normal=t.bump(t.math("ADD", f, t.math("MULTIPLY", h, 0.4)), 0.7, 0.03),
    )
    return m


def gravel():
    m = mat("Grind")
    t = NT(m)
    p = t.pos()
    v = t.n("ShaderNodeTexVoronoi")
    v.inputs["Scale"].default_value = 46
    t.l(p, v.inputs["Vector"])
    s = t.n("ShaderNodeSeparateColor")
    t.l(v.outputs["Color"], s.inputs[0])
    c = t.ramp(
        s.outputs[0],
        [(0, (0.17, 0.145, 0.11)), (0.4, (0.30, 0.27, 0.22)), (0.75, (0.42, 0.39, 0.33)), (1, (0.55, 0.52, 0.46))],
    )
    b = t.noise(p, 0.8, 5, 0.6)
    c = t.mix(t.ramp(b, [(0.42, 0.0), (0.68, 0.75)]), c, (0.115, 0.090, 0.060))
    t.bsdf(c, rough=0.9, spec=0.3, normal=t.bump(t.math("MULTIPLY", v.outputs["Distance"], -1.0), 0.8, 0.014))
    return m


def wood(name, a, b, alg=0.0, sc=(2.0, 22.0, 22.0)):
    m = mat(name)
    t = NT(m)
    uv = t.uv()
    o = t.pos()
    g = t.noise(t.mapping(uv, (1.6, 26, 1)), 3.0, 7, 0.68, 0.6)
    r = t.noise(o, 1.3, 4)
    c = t.mix(g, a, b)
    c = t.mix(t.math("MULTIPLY", r, 0.5), c, tuple(x * 0.55 for x in a))
    if alg:
        z = t.n("ShaderNodeSeparateXYZ")
        t.l(o, z.inputs[0])
        lo = (
            t.ramp(t.math("ADD", z.outputs[2], t.math("MULTIPLY", r, 0.22)), [(0.0, 0.0), (0.0001, 0.0)])
            if False
            else t.math("SUBTRACT", 1.0, t.math("MULTIPLY", t.math("ADD", z.outputs[2], 0.70), 3.0), clamp=True)
        )
        c = t.mix(t.math("MULTIPLY", lo, alg), c, (0.030, 0.042, 0.012))
    t.bsdf(c, rough=0.86, spec=0.25, normal=t.bump(g, 0.55, 0.006))
    return m


def leafy(name, lo, hi, trans, tw=0.4, rough=0.45, rootdark=0.5, spec=0.3):
    """gras en kruid: kleur per instantie, donker aan de voet"""
    m = mat(name)
    t = NT(m)
    s = t.n("ShaderNodeSeparateXYZ")
    t.l(t.uv(), s.inputs[0])
    v = s.outputs[1]
    r = t.objrnd()
    c = t.mix(r, lo, hi)
    dk = t.math("ADD", 1 - rootdark, t.math("MULTIPLY", v, rootdark))
    cb = t.mix(1.0, c, t.ramp(dk, [(0, 0.0), (1, 1.0)]), "MULTIPLY")
    big = t.noise(t.pos(), 0.35, 3)
    cb = t.mix(
        t.math("MULTIPLY", t.ramp(big, [(0.45, 0.0), (0.75, 1.0)]), 0.35),
        cb,
        tuple(x * y for x, y in zip(hi, (1.25, 1.05, 0.9))),
    )
    p = t.bsdf(cb, rough=rough, spec=spec, out=False)
    tr = t.n("ShaderNodeBsdfTranslucent")
    t.l(
        t.mix(1.0, t.mix(r, trans, tuple(x * 1.25 for x in trans)), t.ramp(dk, [(0, 0.0), (1, 1.0)]), "MULTIPLY"),
        tr.inputs[0],
    )
    mx = t.n("ShaderNodeMixShader")
    mx.inputs[0].default_value = tw
    t.l(p, mx.inputs[1])
    t.l(tr.outputs[0], mx.inputs[2])
    t.out(mx.outputs[0])
    return m


def flat(name, c, rough=0.6, spec=0.4, metal=0.0, tw=0.0, trans=None):
    m = mat(name)
    t = NT(m)
    if tw:
        p = t.bsdf(c, rough=rough, spec=spec, out=False)
        tr = t.n("ShaderNodeBsdfTranslucent")
        tr.inputs[0].default_value = (*(trans or c), 1)
        mx = t.n("ShaderNodeMixShader")
        mx.inputs[0].default_value = tw
        t.l(p, mx.inputs[1])
        t.l(tr.outputs[0], mx.inputs[2])
        t.out(mx.outputs[0])
    else:
        t.bsdf(c, rough=rough, spec=spec, metal=metal)
    return m


def corrugated(name, col, pitch=0.18, depth=0.03, along=0, rough=0.5, dirt=0.3):
    m = mat(name)
    t = NT(m)
    s = t.n("ShaderNodeSeparateXYZ")
    t.l(t.uv(), s.inputs[0])
    w = t.math("SINE", t.math("MULTIPLY", s.outputs[along], 6.2832 / pitch))
    n = t.noise(t.coord("Object"), 0.8, 6, 0.65)
    c = t.mix(t.math("MULTIPLY", t.ramp(n, [(0.4, 0.0), (0.75, 1.0)]), dirt), col, tuple(x * 0.4 + 0.02 for x in col))
    t.bsdf(c, rough=rough, spec=0.4, normal=t.bump(w, 0.8, depth))
    return m


def all_materials():
    M = {}
    M["steen"] = brick(
        "Baksteen_boerderij",
        [
            (0.165, 0.095, 0.066),
            (0.255, 0.158, 0.112),
            (0.315, 0.205, 0.148),
            (0.215, 0.130, 0.094),
            (0.360, 0.250, 0.185),
        ],
        mortar=(0.40, 0.37, 0.32),
        weather=0.28,
    )
    M["steen_r"] = brick(
        "Baksteen_rood",
        [(0.150, 0.050, 0.032), (0.230, 0.080, 0.050), (0.275, 0.105, 0.066), (0.185, 0.065, 0.042)],
        mortar=(0.26, 0.24, 0.21),
        weather=0.25,
    )
    M["steen_oud"] = brick(
        "Baksteen_oud",
        [(0.105, 0.050, 0.036), (0.180, 0.088, 0.058), (0.225, 0.120, 0.080), (0.135, 0.070, 0.050)],
        mortar=(0.28, 0.26, 0.22),
        weather=0.5,
    )
    M["rollaag"] = brick(
        "Rollaag",
        [(0.17, 0.070, 0.045), (0.25, 0.105, 0.066), (0.30, 0.14, 0.09)],
        mortar=(0.38, 0.35, 0.30),
        bw=0.0625,
        rh=0.23,
        offset=0,
        weather=0.2,
        dirty=False,
    )
    M["stuc"] = paint("Stucwerk", (0.74, 0.72, 0.66), rough=0.78, dirt=0.42, bump=0.35, spec=0.25, grain=14)
    M["plint"] = paint("Plint_wit", (0.70, 0.69, 0.65), rough=0.7, dirt=0.55, bump=0.3)
    M["plint_d"] = paint("Plint_donker", (0.045, 0.047, 0.050), rough=0.6, dirt=0.4, bump=0.25)
    M["kozijn"] = paint("Verf_wit", (0.80, 0.80, 0.77), rough=0.32, dirt=0.10, bump=0.04)
    M["creme"] = paint("Verf_creme", (0.70, 0.64, 0.47), rough=0.34, dirt=0.14, bump=0.04)
    M["windveer"] = paint("Windveer_wit", (0.82, 0.82, 0.79), rough=0.34, dirt=0.16, bump=0.05)
    M["groen"] = paint("Verf_groen", (0.012, 0.055, 0.035), rough=0.30, dirt=0.12, bump=0.06)
    M["deur"] = paint("Deur", (0.020, 0.045, 0.060), rough=0.3, dirt=0.1, bump=0.05)
    M["glas"] = glass()
    M["dorpel"] = paint("Hardsteen", (0.17, 0.18, 0.19), rough=0.6, dirt=0.3, bump=0.2)
    M["donker"] = flat("Donker", (0.01, 0.01, 0.01), 0.9)
    M["onderdak"] = flat("Onderdak", (0.022, 0.018, 0.015), 0.95)
    M["smeed"] = flat("Smeedijzer", (0.018, 0.018, 0.018), 0.45, 0.5)
    M["messing"] = flat("Messing", (0.60, 0.42, 0.15), 0.3, 0.5, 1.0)
    M["zink"] = paint("Zink", (0.30, 0.32, 0.34), rough=0.42, dirt=0.35, bump=0.1)
    M["lood"] = paint("Lood", (0.13, 0.14, 0.155), rough=0.55, dirt=0.3, bump=0.15)
    M["pot"] = paint("Terracotta", (0.32, 0.12, 0.065), rough=0.8, dirt=0.4)
    M["pan_donker"] = rooftile(
        "Dakpan_donker",
        [(0.026, 0.028, 0.032), (0.042, 0.044, 0.048), (0.055, 0.056, 0.060), (0.034, 0.036, 0.040)],
        moss=0.22,
        rough=0.46,
        spec=0.5,
    )
    M["pan_oud"] = rooftile(
        "Dakpan_oud",
        [
            (0.100, 0.082, 0.066),
            (0.150, 0.126, 0.102),
            (0.185, 0.160, 0.130),
            (0.120, 0.095, 0.074),
            (0.165, 0.130, 0.100),
        ],
        moss=0.55,
        rough=0.74,
    )
    M["pan_o_vlak"] = rooftile(
        "Dak_oranje",
        [(0.27, 0.085, 0.035), (0.36, 0.125, 0.052), (0.42, 0.16, 0.07), (0.31, 0.10, 0.042)],
        moss=0.3,
        flat=True,
    )
    M["pan_d_vlak"] = rooftile(
        "Dak_donker", [(0.040, 0.041, 0.044), (0.060, 0.060, 0.062), (0.075, 0.073, 0.072)], moss=0.25, flat=True
    )
    M["pan_b_vlak"] = rooftile(
        "Dak_bruin", [(0.088, 0.066, 0.052), (0.125, 0.095, 0.075), (0.150, 0.118, 0.092)], moss=0.35, flat=True
    )
    M["golfplaat"] = corrugated("Golfplaat", (0.145, 0.150, 0.150), 0.177, 0.045, 0, 0.75, 0.6)
    M["damwand"] = corrugated("Damwand_groen", (0.018, 0.085, 0.042), 0.25, 0.035, 0, 0.42, 0.3)
    M["bitumen"] = paint("Bitumen", (0.055, 0.055, 0.057), rough=0.85, dirt=0.3)
    M["asfalt"] = asphalt("Asfalt", (0.088, 0.089, 0.092))
    M["fiets"] = asphalt("Fietsstrook", (0.128, 0.066, 0.053))
    M["streep"] = marking()
    M["water"] = water()
    M["bodem"] = soil()
    M["grind"] = gravel()
    M["tegels"] = brick(
        "Stoeptegels",
        [(0.20, 0.195, 0.185), (0.26, 0.255, 0.24), (0.30, 0.295, 0.28), (0.23, 0.225, 0.21)],
        mortar=(0.055, 0.055, 0.035),
        bw=0.30,
        rh=0.30,
        ms=0.004,
        bump=0.4,
        weather=0.5,
        dirty=False,
        relief=0.006,
    )
    M["klinkers"] = brick(
        "Klinkers",
        [(0.115, 0.078, 0.062), (0.165, 0.112, 0.088), (0.200, 0.142, 0.112), (0.140, 0.100, 0.085)],
        mortar=(0.085, 0.075, 0.050),
        bw=0.205,
        rh=0.072,
        ms=0.004,
        bump=0.6,
        weather=0.55,
        dirty=False,
        relief=0.007,
    )
    M["klinkers_erf"] = brick(
        "Klinkers_erf",
        [(0.170, 0.100, 0.080), (0.235, 0.145, 0.115), (0.270, 0.180, 0.145), (0.200, 0.125, 0.100)],
        mortar=(0.105, 0.090, 0.062),
        bw=0.205,
        rh=0.072,
        ms=0.004,
        bump=0.6,
        weather=0.5,
        dirty=False,
        relief=0.007,
    )
    M["beton"] = paint("Betonpad", (0.27, 0.26, 0.235), rough=0.85, dirt=0.6, bump=0.5, grain=22)
    M["hout"] = wood("Beschoeiing_hout", (0.130, 0.110, 0.085), (0.300, 0.262, 0.208), alg=0.70)
    M["hek"] = wood("Hekhout", (0.150, 0.130, 0.102), (0.32, 0.285, 0.235))
    M["roest"] = paint("Roest", (0.105, 0.050, 0.027), rough=0.8, dirt=0.4, bump=0.3)
    M["lantaarn"] = paint("Lantaarn_groen", (0.010, 0.048, 0.036), rough=0.35, dirt=0.2, bump=0.05)
    M["kei"] = paint("Kei_wit", (0.70, 0.70, 0.67), rough=0.75, dirt=0.5, bump=0.5, grain=8)
    # begroeiing
    M["gras"] = leafy("Gras_berm", (0.070, 0.130, 0.020), (0.135, 0.200, 0.036), (0.28, 0.44, 0.045))
    M["gazon"] = leafy("Gras_gazon", (0.075, 0.150, 0.022), (0.125, 0.205, 0.032), (0.25, 0.44, 0.040))
    M["stengel"] = leafy("Stengel", (0.075, 0.125, 0.030), (0.11, 0.16, 0.040), (0.18, 0.28, 0.05), tw=0.2)
    M["kruid"] = leafy("Kruidblad", (0.045, 0.098, 0.018), (0.080, 0.140, 0.026), (0.17, 0.32, 0.03))
    M["lisblad"] = leafy("Lisblad", (0.050, 0.100, 0.032), (0.080, 0.140, 0.040), (0.17, 0.30, 0.05))
    M["haagkern"] = flat("Haagkern", (0.018, 0.030, 0.009), 0.95, 0.1)
    M["haagblad"] = leafy(
        "Haagblad", (0.030, 0.072, 0.014), (0.070, 0.130, 0.024), (0.17, 0.31, 0.03), rough=0.36, rootdark=0.2, spec=0.4
    )
    M["wit"] = flat("Bloem_wit", (0.80, 0.80, 0.74), 0.7, 0.2, tw=0.35, trans=(0.75, 0.78, 0.6))
    M["geel"] = flat("Bloem_geel", (0.75, 0.50, 0.015), 0.5, 0.3, tw=0.35, trans=(0.85, 0.60, 0.02))
    M["pluim"] = flat("Graspluim", (0.20, 0.17, 0.085), 0.8, 0.2, tw=0.3, trans=(0.35, 0.28, 0.10))
    M["bloesem"] = flat("Bloesem", (0.88, 0.78, 0.78), 0.7, 0.2, tw=0.50, trans=(0.92, 0.78, 0.77))
    M["meeldraad"] = flat("Meeldraad", (0.55, 0.42, 0.10), 0.7, 0.2)
    M["rodobloem"] = flat("Rododendron", (0.60, 0.15, 0.43), 0.55, 0.3, tw=0.42, trans=(0.74, 0.20, 0.54))
    M["seringbloem"] = flat("Sering", (0.52, 0.40, 0.70), 0.6, 0.25, tw=0.42, trans=(0.62, 0.48, 0.82))
    M["dorblad"] = flat("Dor_blad", (0.16, 0.085, 0.035), 0.75, 0.25, tw=0.2, trans=(0.25, 0.12, 0.03))
    return M
