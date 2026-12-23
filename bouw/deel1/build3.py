import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from paden import *

# ---------- details ----------
pr = MB()
cy = H.cyl


def arr(*a):
    return np.array(a, float)


for x, y in bgt.LAMPS:
    if not (G.X0 < x < G.X1):
        continue
    z = float(bil(G.Z, [x], [y])[0]) - 0.05
    s = 1 if y < AXf(x) else -1
    ya = AXf(x)
    d = arr(0.08, s, 0)
    d /= np.linalg.norm(d)
    b = arr(x, y, z)
    Hh = 6.0
    cy(pr, "lantaarn", b, b + [0, 0, 1.05], 0.085, 12)
    cy(pr, "lantaarn", b + [0, 0, 1.05], b + [0, 0, 1.13], 0.085, 12, 0.056)
    cy(pr, "lantaarn", b + [0, 0, 1.13], b + [0, 0, Hh - 0.6], 0.056, 10, 0.040)
    q = [
        b + [0, 0, Hh - 0.6] + d * (0.62 - 0.62 * math.cos(a)) + arr(0, 0, 0.62 * math.sin(a))
        for a in np.linspace(0, math.pi / 2, 8)
    ] + [b + [0, 0, Hh + 0.03] + d * 1.15]
    tubepath(pr, "lantaarn", q, 0.030, 8)
    e = q[-1]
    sd = arr(-d[1], d[0], 0)
    pr.box("lantaarn", e, d, sd, (0, 0, 1), (-0.10, -0.11, -0.02), (0.58, 0.11, 0.075))
    pr.box("lampglas", e, d, sd, (0, 0, 1), (0.05, -0.085, -0.055), (0.52, 0.085, -0.02))


def fence(a, b, m="hek", h=1.12, step=3.4, wires=(0.45, 0.78, 1.04), r=0.042, line=None):
    L = LineString([a, b]) if line is None else LineString(line)
    n = max(1, int(round(L.length / step)))
    P_ = [arr(*L.interpolate(L.length * k / n).coords[0]) for k in range(n + 1)]
    tp = []
    for p in P_:
        z = float(bil(G.Z, [p[0]], [p[1]])[0])
        z = max(z, -0.32)
        tl = rng.normal(0, 0.028, 2)
        hh = h + rng.normal(0, 0.045)
        t = arr(p[0] + tl[0] * hh, p[1] + tl[1] * hh, z + hh)
        cy(pr, m, arr(p[0], p[1], z - 0.2), t, r * rng.uniform(0.9, 1.15), 8, r * 0.92)
        tp.append((arr(p[0], p[1], z), t, hh))
    for (a0, a1, ha), (b0, b1, hb_) in zip(tp, tp[1:]):
        for w in wires:
            p = a0 + (a1 - a0) * w / ha
            q = b0 + (b1 - b0) * w / hb_
            m_ = (p + q) / 2 - arr(0, 0, 0.018)
            cy(pr, "draad", p, m_, 0.0022, 4)
            cy(pr, "draad", m_, q, 0.0022, 4)


fence(None, None, line=[(-104.5, 5.75), (-89.3, 5.05), (-62.4, 3.35)])
fence(None, None, line=[(-1.9, -12.5), (18, -10.7)])
fence(None, None, line=[(-6.9, -13.0), (-21.7, -14.2)])
fence(None, None, line=[(48, 9.3), (65, 15.6), (92, 22.6)])
fence(None, None, line=[(-1.9, -12.5), (-18, -58)])
fence(None, None, line=[(-6.9, -13.0), (-23.6, -58)])
fence(None, None, line=[(57, -6.8), (84, -1.4)])


def gate(a, b, m="roest", h=1.12):
    a, b = arr(*a), arr(*b)
    z = -0.10
    for p in (a, b):
        cy(pr, m, arr(*p, z - 0.2), arr(*p, z + h + 0.16), 0.045, 10)
    d = b - a
    L = np.linalg.norm(d)
    d /= L
    P_ = lambda s, q: arr(*(a + d * s), z + q)
    for q in (0.16, 0.36, 0.56, 0.78, 1.0):
        cy(pr, m, P_(0.08, q), P_(L - 0.08, q), 0.017 if q < 1 else 0.023, 8)
    for s in (0.08, L / 2, L - 0.08):
        cy(pr, m, P_(s, 0.14), P_(s, 1.02), 0.022, 8)
    cy(pr, m, P_(0.08, 0.16), P_(L / 2, 1.0), 0.013, 6)


gate((-6.75, -12.95), (-4.45, -12.8))
gate((-4.33, -12.79), (-2.03, -12.55))


# hekje langs de voortuin
def picket(a, b, m="lantaarn", h=0.95):
    a, b = arr(*a), arr(*b)
    d = b - a
    L = np.linalg.norm(d)
    d /= L
    nn = arr(-d[1], d[0])
    n = int(L / 0.125)
    for k in range(n + 1):
        p = a + d * L * k / n
        z = -0.12
        post = k % 16 == 0
        w = 0.045 if post else 0.024
        hh = h + (0.10 if post else 0)
        U_ = (d[0], d[1], 0)
        V_ = (nn[0], nn[1], 0)
        O = arr(p[0], p[1], z)
        pr.box(m, O, U_, V_, (0, 0, 1), (-w, -w * 0.6, 0), (w, w * 0.6, hh))
        c = O + arr(0, 0, hh)
        for sx in (-1, 1):
            pr.face(
                m,
                [c + arr(*U_) * w * sx + arr(*V_) * w * 0.6 * s2 for s2 in ((-1, 1) if sx > 0 else (1, -1))]
                + [c + arr(0, 0, 0.07)],
            )
    for z in (0.18, 0.70):
        pr.box(
            m,
            arr(a[0], a[1], -0.12),
            (d[0], d[1], 0),
            (nn[0], nn[1], 0),
            (0, 0, 1),
            (0, 0.016, z),
            (L, 0.045, z + 0.05),
        )


picket((-61.3, 3.5), (-60.0, 14.6))
picket((-60.0, 14.6), (-58.35, 14.1))


# keien
def rock(c, s, seed, m="kei"):
    import bmesh

    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1.0)
    q = np.random.default_rng(seed)
    dr = [(nrm(q.normal(0, 1, 3)), q.uniform(0.62, 0.95)) for _ in range(16)]
    for v in bm.verts:
        p = np.array(v.co)
        for d, t in dr:
            e = p @ d - t
            if e > 0:
                p = p - d * e * 0.8
        p *= 1 + 0.025 * math.sin(p[0] * 7 + p[1] * 5) + 0.02 * math.sin(p[2] * 9 + p[0] * 4)
        v.co = p * np.array(s)
    me = bpy.data.meshes.new("Kei")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(M[m])
    for f in me.polygons:
        f.use_smooth = True
    o = bpy.data.objects.new("Kei", me)
    o.location = c
    o.rotation_euler = (0, 0, q.random() * 3)
    C["Details"].objects.link(o)


rock((-49.75, -3.5, 0.10), (0.42, 0.30, 0.25), 3)
rock((-38.1, -3.35, 0.07), (0.34, 0.27, 0.20), 5)
rock((-0.1, -0.9, 0.08), (0.33, 0.28, 0.2), 8)


# omafiets
def bike(p, ang, lean=0.13):
    c, s = math.cos(ang), math.sin(ang)
    D = arr(c, s, 0)
    N_ = arr(-s, c, 0)
    Zz = arr(0, 0, 1) * math.cos(lean) + N_ * math.sin(lean)
    Y = np.cross(Zz, D)
    o = arr(*p)
    Q = lambda x, z, y=0: o + D * x + Zz * z + Y * y
    R = 0.345
    for cx in (0.0, 1.12):
        a = np.linspace(0, 6.2832, 29)
        tubepath(pr, "rubber", [Q(cx + R * math.cos(t), R + R * math.sin(t)) for t in a], 0.019, 6)
        tubepath(pr, "chroom", [Q(cx + (R - 0.03) * math.cos(t), R + (R - 0.03) * math.sin(t)) for t in a], 0.009, 5)
        cy(pr, "chroom", Q(cx, R, -0.05), Q(cx, R, 0.05), 0.02, 8)
        for k in range(18):
            t = k * 6.2832 / 18
            cy(
                pr,
                "chroom",
                Q(cx, R, 0.02 * (-1) ** k),
                Q(cx + (R - 0.03) * math.cos(t), R + (R - 0.03) * math.sin(t)),
                0.0011,
                3,
            )
        a = np.linspace(-0.25 if cx else 0.35, 2.75 if cx else 3.4, 13)
        tubepath(
            pr, "fietslak", [Q(cx + (R + 0.035) * math.cos(t), R + (R + 0.035) * math.sin(t)) for t in a], 0.017, 6
        )
    F_ = "fietslak"
    bb = (0.43, 0.30)
    st = (0.27, 0.84)
    hd0 = (0.90, 0.62)
    hd1 = (0.86, 0.88)
    for a, b, r in (
        (bb, st, 0.016),
        (bb, hd0, 0.017),
        ((0.33, 0.62), (0.885, 0.74), 0.015),
        ((0, R), bb, 0.010),
        ((0, R), (0.31, 0.70), 0.009),
        (hd0, hd1, 0.019),
    ):
        cy(pr, F_, Q(*a), Q(*b), r, 8)
    for y in (-0.045, 0.045):
        tubepath(pr, F_, [Q(0.915, 0.60, y), Q(0.97, 0.50, y), Q(1.06, 0.40, y), Q(1.12, R, y)], 0.010, 6)
    cy(pr, "chroom", Q(*hd1), Q(0.845, 1.02), 0.012, 8)
    tubepath(
        pr,
        "chroom",
        [
            Q(0.60, 1.03, -0.29),
            Q(0.72, 1.06, -0.28),
            Q(0.84, 1.04, -0.14),
            Q(0.845, 1.02, 0),
            Q(0.84, 1.04, 0.14),
            Q(0.72, 1.06, 0.28),
            Q(0.60, 1.03, 0.29),
        ],
        0.011,
        7,
    )
    for y in (-0.29, 0.29):
        cy(pr, "rubber", Q(0.60, 1.03, y), Q(0.71, 1.055, y * 0.98), 0.017, 8)
    cy(pr, "chroom", Q(*st), Q(0.245, 0.93), 0.013, 8)
    pr.box("leer", Q(0.24, 0.95), D, Y, Zz, (-0.13, -0.095, -0.03), (0.02, 0.095, 0.035))
    pr.box("leer", Q(0.24, 0.95), D, Y, Zz, (0.02, -0.045, -0.025), (0.15, 0.045, 0.025))
    fr = H.Frame(Q(0, 0, 0.03), D, Y)
    fr.Z = Zz
    import shapely.geometry as sg

    g = LineString([(0.02, R), (0.43, 0.30)]).buffer(0.085, 6)
    fr.slab(pr, F_, g, 0, 0.03, True)
    cy(pr, "chroom", Q(0.43, 0.30, -0.09), Q(0.43, 0.30, 0.10), 0.012, 6)
    cy(pr, "chroom", Q(0.43, 0.30, 0.10), Q(0.52, 0.16, 0.10), 0.009, 6)
    cy(pr, "chroom", Q(0.43, 0.30, -0.09), Q(0.34, 0.44, -0.09), 0.009, 6)
    pr.box("rubber", Q(0.52, 0.16, 0.10), D, Y, Zz, (-0.045, 0, -0.012), (0.045, 0.09, 0.012))
    pr.box("rubber", Q(0.34, 0.44, -0.09), D, Y, Zz, (-0.045, -0.09, -0.012), (0.045, 0, 0.012))
    for y in (-0.07, 0.07):
        cy(pr, F_, Q(-0.30, 0.745, y), Q(0.27, 0.745, y), 0.006, 5)
        cy(pr, F_, Q(-0.24, 0.745, y), Q(0, R, y * 0.7), 0.006, 5)
    for x in np.linspace(-0.28, 0.2, 6):
        cy(pr, F_, Q(x, 0.745, -0.07), Q(x, 0.745, 0.07), 0.004, 4)
    cy(pr, "chroom", Q(0.93, 0.86, 0), Q(1.02, 0.86, 0), 0.045, 12, 0.055)
    cy(pr, "lampglas", Q(1.02, 0.86, 0), Q(1.026, 0.86, 0), 0.052, 12)


M["rubber"] = flat("Rubber", (0.014, 0.014, 0.014), 0.75, 0.3) if False else None
from materials import flat as _flat

M["rubber"] = _flat("Rubber", (0.014, 0.014, 0.014), 0.75, 0.3)
M["chroom"] = _flat("Chroom", (0.62, 0.63, 0.65), 0.18, 0.5, 1.0)
M["fietslak"] = _flat("Fietslak", (0.010, 0.010, 0.012), 0.22, 0.6)
M["leer"] = _flat("Leer", (0.085, 0.040, 0.018), 0.5, 0.4)
M["draad"] = _flat("Draad", (0.30, 0.30, 0.30), 0.45, 0.5, 1.0)
M["lampglas"] = _flat("Lampglas", (0.75, 0.76, 0.74), 0.2, 0.5)
bike((-47.05, 3.45, 0.02), -1.60, 0.16)
# zitbank bij de voorgevel van 115 en bloempotten
fq = H.Frame((-58.2, 15.5, 0), (0.9559, -0.2935, 0), (-0.2935, -0.9559, 0))
fq.O = fq.O - np.array([0, 0, 0.08])


def benchat(a):
    for x in (a, a + 1.5):
        [
            pr.box("smeed", fq.p(x, 0), fq.A, fq.N, (0, 0, 1), (-0.02, d0, -0.05), (0.02, d0 + 0.04, 0.42))
            for d0 in (0.13, 0.49)
        ]
        pr.box("smeed", fq.p(x, 0), fq.A, fq.N, (0, 0, 1), (-0.02, 0.13, 0.38), (0.02, 0.53, 0.42))
        pr.box("smeed", fq.p(x, 0), fq.A, fq.N, (0, 0, 1), (-0.02, 0.10, 0.42), (0.02, 0.14, 0.86))
    for k in range(4):
        pr.box("hek", fq.p(a, 0), fq.A, fq.N, (0, 0, 1), (-0.12, 0.15 + k * 0.10, 0.42), (1.62, 0.235 + k * 0.10, 0.45))
    for k in range(3):
        pr.box(
            "hek", fq.p(a, 0), fq.A, fq.N, (0, 0, 1), (-0.12, 0.135, 0.55 + k * 0.115), (1.62, 0.16, 0.64 + k * 0.115)
        )


benchat(5.2)
fq.O = fq.O + np.array([0, 0, 0.08])
for a in (3.05, 8.9, 0.55, 11.35):
    c = fq.p(a, -0.10, 0.34)
    cy(pr, "pot", c + [0, 0, -0.03], c + [0, 0, 0.33], 0.13, 14, 0.18)
    cy(pr, "pot", c + [0, 0, 0.30], c + [0, 0, 0.36], 0.195, 14, 0.195)
pot = [fq.p(a, 0.26, 0.34) + rng.normal(0, 0.055, 3) * [1, 1, 0.4] for a in (3.05, 8.9, 0.55, 11.35) for _ in range(9)]
strooi("Potplanten", np.array(pot), sH, 4, C["Details"], (1.0, 1.5), 0.4)
pb2 = [
    fq.p(a, 0.42, 0.34) + rng.normal(0, 0.11, 3) * [1, 1, 0.45] + [0, 0, 0.05]
    for a in (3.05, 8.9, 0.55, 11.35)
    for _ in range(16)
]
strooi("Potbloemen", np.array(pb2), src("POTBLOEM"), 1, C["Details"], (0.16, 0.24), 0.5) if False else None
pr.build("Details", M, C["Details"])
log("details")

exec(open(DEEL1_BRON + "/cows.py").read())
# ---------- verre bomen en horizon ----------
bx = []


def row(a, b, n, j):
    t = np.sort(rng.random(n))
    p = np.array(a) + (np.array(b) - np.array(a)) * t[:, None]
    return p + rng.normal(0, j, p.shape)


bx += [
    row((-520, 205), (-60, 262), 46, 9),
    row((-60, 262), (420, 330), 44, 10),
    row((-700, 420), (700, 520), 80, 22),
    row((-420, -330), (120, -300), 44, 12),
    row((120, -300), (620, -210), 40, 12),
    row((-800, -560), (800, -520), 80, 25),
    row((-195, 95), (-330, 260), 12, 5),
    row((60, 120), (130, 330), 14, 5),
    row((205, 45), (520, 130), 26, 4),
    row((205, 28), (520, 112), 26, 4),
    row((-200, -8), (-520, 14), 30, 4),
    row((-200, 8), (-520, 30), 30, 4),
    row((-330, -60), (-240, -260), 12, 6),
    row((230, -60), (280, -280), 14, 6),
    row((-150, 88), (-112, 96), 4, 4),
    row((22, 86), (60, 100), 4, 5),
]
bp = np.concatenate(bx)
n = len(bp)
strooi("Bomen_verte", np.c_[bp, np.full(n, -0.35)], EM, 6, C["Bomen"], (0.70, 1.15), 0.03, cv=EL, frac=0.10)
log("verte", n)

# ---------- licht en lucht ----------
AZ, EL_ = 246.0, 22.5
sun, sd = add_sun(AZ, EL_, 9.0, (1.0, 0.775, 0.53), 0.0105, C["Licht en camera"])
w = bpy.data.worlds.new("Avondlucht")
S.world = w
w.use_nodes = True


class WT(NT):
    def __init__(s, w):
        s.t = w.node_tree
        s.t.nodes.clear()
        s.x = 0


t = WT(w)
sky = t.n("ShaderNodeTexSky")
sky.sky_type = "NISHITA"
sky.sun_disc = False
sky.sun_elevation = math.radians(EL_)
sky.sun_rotation = math.radians(AZ)
sky.air_density = 1.0
sky.dust_density = 1.1
sky.ozone_density = 1.4
g_ = t.coord("Generated")
sp = t.n("ShaderNodeSeparateXYZ")
t.l(g_, sp.inputs[0])
zc = t.math("ADD", t.math("MAXIMUM", sp.outputs[2], 0.0), 0.10)
cb = t.n("ShaderNodeCombineXYZ")
t.l(t.math("DIVIDE", sp.outputs[0], zc), cb.inputs[0])
t.l(t.math("DIVIDE", sp.outputs[1], zc), cb.inputs[1])


def cl(off, sc, det):
    return t.noise(t.mapping(cb.outputs[0], (sc, sc * 1.35, 1), off, (0, 0, 0.35)), 1.0, det, 0.60, 0.35)


o = (3.1, 1.7, 0)
d1 = cl(o, 0.62, 9)
k = 0.055
d2 = cl((o[0] + sd.x * k, o[1] + sd.y * k * 1.35, 0), 0.62, 5)
big = cl((9.3, 4.4, 0), 0.17, 3)
den = t.ramp(
    t.math("ADD", t.math("MULTIPLY", d1, 0.70), t.math("MULTIPLY", big, 0.42)),
    [(0.555, 0.0), (0.66, 0.72), (0.80, 1.0)],
)
den = t.math("MULTIPLY", den, t.ramp(sp.outputs[2], [(0.015, 0.0), (0.14, 1.0)]))
lit = t.math("ADD", 0.50, t.math("MULTIPLY", t.math("SUBTRACT", d1, d2), 5.2), clamp=True)
cc = t.mix(lit, (2.9, 3.1, 3.9), (9.5, 7.9, 6.3))
mx = t.mix(t.math("MULTIPLY", den, 0.90), sky.outputs[0], cc)
bg = t.n("ShaderNodeBackground")
t.l(mx, bg.inputs[0])
bg.inputs[1].default_value = 0.25
wo = t.n("ShaderNodeOutputWorld")
t.l(bg.outputs[0], wo.inputs[0])
w.mist_settings.start = 18
w.mist_settings.depth = 2500
w.mist_settings.falloff = "LINEAR"
w.cycles.sampling_method = "MANUAL"
w.cycles.sample_map_resolution = 1024


# ---------- camera's ----------
def cam(n, p, tg, lens, dof=None, f=5.6):
    c = bpy.data.cameras.new(n)
    o = bpy.data.objects.new(n, c)
    C["Licht en camera"].objects.link(o)
    o.location = p
    o.rotation_euler = (Vector(tg) - Vector(p)).to_track_quat("-Z", "Y").to_euler()
    c.lens = lens
    c.clip_end = 4000
    c.clip_start = 0.05
    if dof:
        c.dof.use_dof = True
        c.dof.focus_distance = dof
        c.dof.aperture_fstop = f
    return o


cams = {
    "Boerderij": cam("Cam_1_Boerderij", (-69.4, -2.75, 1.55), (-49.0, 13.6, 3.45), 25),
    "Laan": cam("Cam_2_Laan", (-20.5, -6.0, 1.65), (-70, -7.2, 3.0), 26),
    "Wetering": cam("Cam_3_Wetering", (-90.5, 1.35, 0.12), (-56, 7.4, 2.5), 23),
    "Erf": cam("Cam_5_Erf", (-45.6, -2.2, 1.6), (-52.6, 14, 3.3), 26),
    "Drone": cam("Cam_4_Drone", (-122, 60, 27), (-44, 7, 1.5), 30),
}
S.camera = cams["Boerderij"]
S.render.engine = "CYCLES"
cx = S.cycles
cx.device = "CPU"
cx.samples = 128
cx.use_adaptive_sampling = True
cx.adaptive_threshold = 0.02
cx.use_denoising = True
cx.denoiser = "OPENIMAGEDENOISE"
cx.denoising_input_passes = "RGB_ALBEDO_NORMAL"
cx.denoising_prefilter = "FAST"
cx.max_bounces = 7
cx.diffuse_bounces = 3
cx.glossy_bounces = 3
cx.transmission_bounces = 4
cx.transparent_max_bounces = 6
cx.caustics_reflective = False
cx.caustics_refractive = False
cx.sample_clamp_indirect = 6.0
cx.blur_glossy = 0.4
cx.use_fast_gi = True
cx.fast_gi_method = "REPLACE"
cx.ao_bounces_render = 2
cx.ao_bounces = 1
w.light_settings.distance = 8.0
S.render.resolution_x = 1920
S.render.resolution_y = 1080
S.view_settings.view_transform = "AgX"
S.view_settings.look = "AgX - Medium High Contrast"
S.view_settings.exposure = 0.70
S.render.use_persistent_data = False
for lc in bpy.context.view_layer.layer_collection.children:
    if lc.name.startswith("Bronnen"):
        lc.exclude = True
bpy.context.view_layer.use_pass_mist = True
exec(open(DEEL1_BRON + "/comp.py").read())
S.unit_settings.system = "METRIC"
S["bron"] = "Geometrie: 3D BAG (tudelft3d/3DGI, CC BY 4.0) en BGT (Kadaster/PDOK). Modellen en materialen zelf gemaakt."
exec(open(DEEL1_BRON + "/haze.py").read())
# weergave in Blender: lichte viewport, camerabeeld, herkenbare kleuren
VC = dict(
    Eikenblad=(0.20, 0.36, 0.07),
    Eikenschors=(0.20, 0.17, 0.13),
    Bodem=(0.16, 0.27, 0.06),
    Asfalt=(0.17, 0.17, 0.18),
    Fietsstrook=(0.30, 0.14, 0.11),
    Water=(0.05, 0.09, 0.10),
    Gras_berm=(0.22, 0.36, 0.08),
    Gras_gazon=(0.24, 0.42, 0.08),
    Haagblad=(0.12, 0.25, 0.05),
    Haagkern=(0.07, 0.13, 0.03),
    Baksteen_boerderij=(0.50, 0.32, 0.23),
    Baksteen_rood=(0.45, 0.18, 0.12),
    Baksteen_oud=(0.36, 0.19, 0.13),
    Rollaag=(0.50, 0.23, 0.15),
    Stucwerk=(0.86, 0.84, 0.78),
    Dakpan_donker=(0.10, 0.105, 0.115),
    Dakpan_oud=(0.33, 0.28, 0.22),
    Dak_oranje=(0.62, 0.24, 0.11),
    Dak_donker=(0.15, 0.15, 0.16),
    Dak_bruin=(0.27, 0.21, 0.17),
    Klinkers=(0.33, 0.23, 0.18),
    Klinkers_erf=(0.44, 0.28, 0.23),
    Stoeptegels=(0.46, 0.45, 0.43),
    Grind=(0.55, 0.50, 0.42),
    Beschoeiing_hout=(0.40, 0.35, 0.28),
    Hekhout=(0.45, 0.40, 0.33),
    Damwand_groen=(0.06, 0.24, 0.13),
    Golfplaat=(0.35, 0.36, 0.36),
    Blad_heester=(0.15, 0.28, 0.06),
    Blad_fruitboom=(0.28, 0.42, 0.12),
    Bloesem=(0.95, 0.86, 0.87),
    Rododendron=(0.72, 0.16, 0.52),
    Sering=(0.55, 0.40, 0.75),
    Bloem_wit=(0.95, 0.95, 0.9),
    Bloem_geel=(0.95, 0.72, 0.05),
    Lisblad=(0.18, 0.32, 0.10),
    Kruidblad=(0.18, 0.32, 0.07),
    Verf_groen=(0.04, 0.16, 0.11),
    Lantaarn_groen=(0.03, 0.14, 0.10),
    glas=(0.10, 0.13, 0.16),
    Wegmarkering=(0.85, 0.85, 0.82),
    Veldpad=(0.5, 0.48, 0.44),
)
for m_ in bpy.data.materials:
    c = VC.get(m_.name)
    if c is None and m_.use_nodes:
        p_ = [n for n in m_.node_tree.nodes if n.type == "BSDF_PRINCIPLED"]
        c = (
            tuple(min(1, v * 1.8 + 0.03) for v in p_[0].inputs[0].default_value[:3])
            if p_ and not p_[0].inputs[0].is_linked
            else (0.5, 0.48, 0.44)
        )
    if c:
        m_.diffuse_color = (*c, 1)
for sc_ in bpy.data.screens:
    for ar in sc_.areas:
        if ar.type == "VIEW_3D":
            sp_ = ar.spaces.active
            sp_.clip_end = 3000
            sp_.clip_start = 0.1
            sp_.shading.type = "SOLID"
            sp_.shading.color_type = "MATERIAL"
            sp_.shading.light = "STUDIO"
            sp_.shading.show_shadows = False
            sp_.shading.show_cavity = True
            sp_.overlay.show_relationship_lines = False
            sp_.overlay.show_extras = False
            sp_.overlay.show_floor = False
            if sp_.region_3d:
                sp_.region_3d.view_perspective = "CAMERA"
S.eevee.taa_render_samples = 48
S.eevee.use_raytracing = True
# wandeling: 30 seconden over de Dorpsweg
wk = cam("Cam_Wandeling", (-104, -4.9, 1.68), (-60, -5.5, 2.2), 24)
pa = [(1, -104, -6.6), (200, -84, -8.6), (400, -66, -9.0), (560, -50, -8.6), (720, -31, -7.4)]
tg_ = [(1, -60, -3.0, 2.6), (200, -50, 8, 3.4), (400, -50, 14, 3.6), (560, -24, 14, 3.8), (720, 10, -2.0, 3.0)]
S.frame_start = 1
S.frame_end = 720
S.render.fps = 24
for (f_, x_, y_), (g_f, a_, b_, c_) in zip(pa, tg_):
    wk.location = (x_, y_, 1.68)
    wk.keyframe_insert("location", frame=f_)
    wk.rotation_euler = (
        (Vector((a_, b_, c_)) - Vector((x_, y_, 1.68))).to_track_quat("-Z", "Y").to_euler("XYZ", wk.rotation_euler)
    )
    wk.keyframe_insert("rotation_euler", frame=f_)
tx = bpy.data.texts.new("LEES MIJ")
tx.write("""DORPSWEG MAARTENSDIJK, DEEL 1 (rond nr. 115-117)

RONDLOPEN
Muis in het 3D-venster, dan menu View > Navigation > Walk Navigation.
W A S D = lopen, muis = kijken, Tab = zwaartekracht aan/uit, Shift = sneller, linkermuisknop = stoppen.
Loopt het traag? Zet de collectie Begroeiing uit met het oogje rechtsboven.
In het 3D-venster staan minder grassprieten en bladeren dan in een render. Dat is bewust, voor de snelheid.

CAMERA'S
Cam_1 t/m Cam_5: vaste standpunten. Cam_Wandeling: wandeling van 30 seconden, druk op spatie.
Kies een camera, daarna Ctrl+Numpad 0 (of View > Cameras > Set Active Object as Camera).

LICHT
Object Zon draaien = ander moment van de dag. De lucht staat in World > Avondlucht (Sun Elevation en Sun Rotation).
Nevel: nodegroep Avondnevel (Dichtheid, Maximum, Nevelkleur).

BRONNEN
Gebouwvormen: 3D BAG, tudelft3d en 3DGI, CC BY 4.0 (vermeld dit als je beelden publiceert).
Weg, water, bomen: BGT, Kadaster/PDOK.
Gevels, planten, dieren, materialen: zelf gemodelleerd. Details van gevels en tuinen zijn een interpretatie.
""")
S.camera = cams["Laan"]
out = sys.argv[1] if len(sys.argv) > 1 else "/home/claude/out/dorpsweg.blend"
bpy.ops.wm.save_as_mainfile(filepath=out, compress=True)
import os

log("opgeslagen %.1f MB" % (os.path.getsize(out) / 1e6), "objecten", len(bpy.data.objects))
