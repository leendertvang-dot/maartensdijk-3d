"""Materialen van deel 1 omgezet naar naadloze texturen: kleur (met holteschaduw in alfa) en richtingskaart.
python textuur2.py [naam ...]   schrijft build/tex2/<naam>_k.png (BGRA) en _n.png"""

import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from paden import *
import os, sys, math

os.environ["OPENCV_IO_ENABLE_OPENEXR"] = "1"
sys.path.insert(0, DEEL1_BRON)
import numpy as np, cv2, bpy, time
import lib
from lib import *
import materials

OUT = WERK + "/tex2/"
TMP = WERK + "/tx" + "/"
os.makedirs(TMP, exist_ok=True)
WIL = [a for a in sys.argv[1:]]
VD = WERK + "/veg" + "/"
K = np.load(VD + "klein.npz")
T0 = time.time()


def nieuw():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    S = bpy.context.scene
    S.render.engine = "CYCLES"
    c = S.cycles
    c.device = "CPU"
    c.use_denoising = False
    c.max_bounces = 1
    c.diffuse_bounces = 0
    c.filter_width = 1.2
    c.use_adaptive_sampling = False
    w = bpy.data.worlds.new("w")
    S.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (
        (1, 1, 1, 1) if "Background" in w.node_tree.nodes else (1, 1, 1, 1)
    )
    vl = bpy.context.view_layer
    vl.use_pass_diffuse_color = vl.use_pass_glossy_color = vl.use_pass_normal = vl.use_pass_ambient_occlusion = True
    S.use_nodes = True
    t = S.node_tree
    t.nodes.clear()
    r = t.nodes.new("CompositorNodeRLayers")
    o = t.nodes.new("CompositorNodeOutputFile")
    o.base_path = TMP
    o.format.file_format = "OPEN_EXR"
    o.format.color_depth = "32"
    o.file_slots.clear()
    for n in ("DiffCol", "Normal", "AO"):
        o.file_slots.new(n)
        bron = next(
            x for x in r.outputs if x.name in (n, {"DiffCol": "Diffuse Color", "AO": "Ambient Occlusion"}.get(n, n))
        )
        if n == "Normal":
            a = t.nodes.new("CompositorNodeSeparateXYZ")
            c2 = t.nodes.new("CompositorNodeCombineColor")
            t.links.new(bron, a.inputs[0])
            [t.links.new(a.outputs[i], c2.inputs[i]) for i in range(3)]
            bron = c2.outputs[0]
        t.links.new(bron, o.inputs[n])
    cd = bpy.data.cameras.new("c")
    co = bpy.data.objects.new("c", cd)
    S.collection.objects.link(co)
    S.camera = co
    cd.type = "ORTHO"
    cd.clip_end = 100
    return S, co, cd


def lees(n):
    im = cv2.imread(TMP + n + "0001.exr", cv2.IMREAD_UNCHANGED)
    return im[..., :3][..., ::-1] if im.ndim == 3 else np.repeat(im[..., None], 3, 2)


def srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(np.maximum(x, 1e-9), 1 / 2.4) - 0.055)


def vak(naam, m, bouw, spp=16, ao=0.12, b=0.10, N=512, aok=1.0, vert=None):
    """m: maat in meter; bouw(b) zet geometrie neer rond z=0; b: naad als deel van m"""
    if WIL and naam not in WIL:
        return
    S, co, cd = nieuw()
    S.cycles.samples = spp
    S.world.light_settings.distance = ao
    bouw(b)
    W, H = m[0] * (1 + b), m[1] * (1 + b)
    px = N * 2 * (1 + b) / max(W, H) * max(m) / max(m)
    sc = int(round(N * 2 * (1 + b)))
    S.render.resolution_x = sc if W >= H else int(sc * W / H)
    S.render.resolution_y = sc if H >= W else int(sc * H / W)
    S.render.resolution_percentage = 100
    co.location = (W / 2, H / 2, 20)
    co.rotation_euler = (0, 0, 0)
    cd.ortho_scale = max(W, H)
    if vert:
        vert(co, cd, W, H)
    S.frame_set(1)
    bpy.ops.render.render()
    k, n, a = lees("DiffCol"), lees("Normal"), lees("AO")
    P = int(round(N * 2 * b))
    f = lambda q: cv2.resize(
        q, (N * 2 + P, N * 2 + P), interpolation=cv2.INTER_AREA if q.shape[0] > N * 2 + P else cv2.INTER_CUBIC
    )
    k, n, a = f(k), f(n), f(a)
    if vert:
        n = n @ np.array(vert.R).T

    # beeld: boven = +y. naad: linkerrand en onderrand mengen met de overlap
    def dicht(q):
        q = q[::-1].copy()
        M = N * 2
        if P:
            t = (np.arange(P) + 0.5) / P
            t = t * t * (3 - 2 * t)
            q[:, :P] = q[:, M : M + P] * (1 - t)[None, :, None] + q[:, :P] * t[None, :, None]
            q[:P] = q[M : M + P] * (1 - t)[:, None, None] + q[:P] * t[:, None, None]
        return cv2.resize(q[:M, :M][::-1], (N, N), interpolation=cv2.INTER_AREA)

    k, n, a = dicht(k), dicht(n), dicht(a)
    n /= np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-6)
    A = np.clip(a[..., :1].mean(2), 0, 1) ** aok
    cv2.imwrite(OUT + naam + "_k.png", (np.dstack([srgb(k)[..., ::-1], A]) * 255 + 0.5).astype(np.uint8))
    cv2.imwrite(
        OUT + naam + "_n.png",
        (np.clip(np.dstack([n[..., 2], n[..., 1], n[..., 0]]) * 0.5 + 0.5, 0, 1) * 255 + 0.5).astype(np.uint8),
    )
    print(
        naam,
        "gem lineair",
        k.reshape(-1, 3).mean(0).round(3),
        "ao",
        A.mean().round(2),
        "nz",
        n[..., 2].mean().round(2),
        round(time.time() - T0),
        "s",
        flush=True,
    )


def vlak(mat, m, z=0.0):
    def f(b):
        W, H = m[0] * (1 + b) + 0.4, m[1] * (1 + b) + 0.4
        V = np.array([(-0.2, -0.2, z), (W, -0.2, z), (W, H, z), (-0.2, H, z)], float)
        mm = mat()
        o = mesh_np(
            "v",
            V,
            np.array([[0, 1, 2, 3]]),
            V[:, :2].copy(),
            [mm],
            False,
            {"rand": (np.ones(4, np.float32), "FLOAT", "POINT")} if False else None,
            bpy.context.scene.collection,
        )
        for at, v in (
            ("rand", 1.0),
            ("kaal", 1.0),
            ("weide", 0.0),
            ("nat", 0.0),
            ("ver", 0.0),
            ("oever", 0.0),
            ("rad", 0.3),
        ):
            a = o.data.attributes.new(at, "FLOAT", "POINT")
            a.data.foreach_set("value", np.full(4, v, np.float32))

    return f


lin = lambda *c: tuple(((x / 12.92) if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c)
B_ = materials.brick
# ---- metselwerk
for n, cols, mo, we in (
    (
        "steen_rood",
        [
            (0.150, 0.054, 0.036),
            (0.225, 0.082, 0.053),
            (0.275, 0.108, 0.069),
            (0.185, 0.067, 0.045),
            (0.245, 0.118, 0.082),
        ],
        (0.29, 0.27, 0.235),
        0.22,
    ),
    (
        "steen_bruin",
        [
            (0.165, 0.095, 0.066),
            (0.255, 0.158, 0.112),
            (0.315, 0.205, 0.148),
            (0.215, 0.130, 0.094),
            (0.360, 0.250, 0.185),
        ],
        (0.40, 0.37, 0.32),
        0.22,
    ),
    (
        "steen_geel",
        [(0.42, 0.32, 0.185), (0.50, 0.39, 0.235), (0.56, 0.45, 0.29), (0.45, 0.35, 0.21)],
        (0.33, 0.30, 0.245),
        0.2,
    ),
    (
        "steen_oud",
        [(0.105, 0.050, 0.036), (0.180, 0.088, 0.058), (0.225, 0.120, 0.080), (0.135, 0.070, 0.050)],
        (0.28, 0.26, 0.22),
        0.40,
    ),
    (
        "steen_licht",
        [(0.33, 0.19, 0.13), (0.42, 0.255, 0.175), (0.49, 0.32, 0.235), (0.37, 0.225, 0.155)],
        (0.34, 0.31, 0.26),
        0.22,
    ),
):
    vak(
        n,
        (2.2, 2.0),
        vlak(
            lambda n=n, cols=cols, mo=mo, we=we: B_("x_" + n, cols, mortar=mo, weather=we, dirty=False, bump=0.75),
            (2.2, 2.0),
        ),
        b=0.05,
    )
P_ = materials.paint
vak(
    "stuc",
    (3.0, 3.0),
    vlak(lambda: P_("x", (0.74, 0.72, 0.66), rough=0.78, dirt=0.30, bump=0.45, spec=0.25, grain=14), (3.0, 3.0)),
)
vak(
    "verf",
    (2.0, 2.0),
    vlak(lambda: P_("x", (0.76, 0.76, 0.735), rough=0.32, dirt=0.12, bump=0.06, grain=24), (2.0, 2.0)),
)
vak(
    "beton",
    (3.0, 3.0),
    vlak(lambda: P_("x", (0.30, 0.29, 0.262), rough=0.85, dirt=0.45, bump=0.5, grain=22), (3.0, 3.0)),
)
vak(
    "dakleer",
    (3.0, 3.0),
    vlak(lambda: P_("x", (0.115, 0.112, 0.108), rough=0.85, dirt=0.35, bump=0.5, grain=60), (3.0, 3.0)),
)


# ---- hout: echte planken
def planken(m, br, n, horiz, a, b_, gap=0.004, over=0.0, dik=0.02, seed=1, verf=None):
    def f(b):
        r = np.random.default_rng(seed)
        ma = P_("w", verf, rough=0.45, dirt=0.14, bump=0.10, grain=40) if verf else materials.wood("w", a, b_)
        q = int(math.ceil(n * (1 + b))) + 2
        for i in range(-1, q):
            j = i % n
            rr = np.random.default_rng(seed * 100 + j)
            x0 = i * br + gap / 2
            x1 = (i + 1) * br - gap / 2
            L = (m[0] if horiz else m[1]) * (1 + b) + 0.4
            z = rr.normal(0, 0.0015)
            t = over
            e = 0.004
            o = rr.random() * 9
            pr = (
                [(x0, z - dik), (x0, z - e), (x0 + e, z), (x1 - e, z + t), (x1, z + t - e), (x1, z - dik)]
                if not over
                else [(x0, z - dik), (x0, z + over - e), (x0 + e, z + over), (x1, z), (x1, z - dik)]
            )
            V = []
            F = []
            U = []
            k = len(pr)
            for s in (0, 1):
                for x, zz in pr:
                    V.append((x, -0.2 + s * L, zz) if not horiz else (-0.2 + s * L, x, zz))
                    U.append((s * L * 1.0 + o * 3, x + j * 0.9))
            for i2 in range(k - 1):
                F.append((i2, i2 + 1, k + i2 + 1, k + i2) if horiz else (i2 + 1, i2, k + i2, k + i2 + 1))
            V, F = np.array(V), np.array(F)
            n_ = np.cross(V[F[2, 1]] - V[F[2, 0]], V[F[2, 2]] - V[F[2, 0]])[2] if len(F) > 2 else 1
            mesh_np("p", V, F if n_ > 0 else F[:, ::-1], np.array(U), [ma], False, None, bpy.context.scene.collection)
        V = np.array([(-1, -1, -dik - 0.01), (9, -1, -dik - 0.01), (9, 9, -dik - 0.01), (-1, 9, -dik - 0.01)], float)
        mesh_np(
            "d",
            V,
            np.array([[0, 1, 2, 3]]),
            V[:, :2].copy(),
            [materials.flat("dk", (0.01, 0.01, 0.01))],
            False,
            None,
            bpy.context.scene.collection,
        )

    return f


vak(
    "rabat",
    (2.0, 1.98),
    planken((2.0, 1.98), 0.18, 11, True, None, None, gap=0.0, over=0.020, verf=(0.70, 0.70, 0.67)),
    ao=0.06,
)
vak(
    "hout_schutting",
    (1.8, 1.8),
    planken((1.8, 1.8), 0.15, 12, False, (0.135, 0.105, 0.070), (0.31, 0.25, 0.175), gap=0.012),
    ao=0.05,
)
vak(
    "hout",
    (1.6, 1.6),
    planken((1.6, 1.6), 0.2, 8, True, (0.125, 0.105, 0.080), (0.300, 0.262, 0.208), gap=0.008),
    ao=0.05,
)


def golf(per, diep, kleur, vorm):
    def f(b):
        x = np.arange(-0.2, 5.2, per / 16)
        p = (x / per) % 1
        z = (
            diep * (0.5 + 0.5 * np.cos(p * 2 * np.pi))
            if vorm == "golf"
            else diep * np.clip((np.abs(p - 0.5) * 2 - 0.28) / 0.16, 0, 1)
        )
        n = len(x)
        V = np.concatenate([np.c_[x, np.full(n, -0.2), z], np.c_[x, np.full(n, 5.2), z]])
        F = np.array([(i, i + 1, n + i + 1, n + i) for i in range(n - 1)])
        mesh_np(
            "g",
            V,
            F,
            V[:, :2].copy(),
            [P_("x", kleur, rough=0.5, dirt=0.5, bump=0.15, grain=18)],
            vorm == "golf",
            None,
            bpy.context.scene.collection,
        )

    return f


vak("damwand", (4.0, 4.0), golf(0.25, 0.035, (0.020, 0.080, 0.043), "dam"), ao=0.06)
vak("golfplaat", (3.2, 3.2), golf(3.2 / 18, 0.05, (0.215, 0.215, 0.21), "golf"), ao=0.08)
# ---- dakpannen, per stuk gemodelleerd
import houses, shapely.geometry as sg


def pannen(cols, moss):
    def f(b):
        ma = materials.rooftile("pan", cols, moss=moss)
        houses.tiles(
            "pan",
            sg.box(-0.41, -0.63, 2.05 * (1 + b) + 0.41, 2.52 * (1 + b) + 0.63),
            (0, 0, 0),
            (1, 0, 0),
            (0, 1, 0),
            ma,
            bpy.context.scene.collection,
            seed=4,
        )

    return f


for n, c, mo in (
    ("pan_oranje", [(0.245, 0.082, 0.038), (0.325, 0.118, 0.055), (0.385, 0.150, 0.075), (0.285, 0.098, 0.046)], 0.26),
    ("pan_donker", [(0.030, 0.031, 0.034), (0.046, 0.047, 0.050), (0.060, 0.060, 0.062), (0.038, 0.039, 0.042)], 0.22),
    ("pan_bruin", [(0.088, 0.062, 0.047), (0.125, 0.092, 0.070), (0.150, 0.114, 0.088), (0.105, 0.073, 0.055)], 0.35),
):
    vak(n, (2.05, 2.52), pannen(c, mo), ao=0.05, b=0.0, spp=24)
# ---- weg
A_ = materials.asphalt
vak("asfalt", (3.0, 3.0), vlak(lambda: A_("Asfalt", (0.092, 0.091, 0.090)), (3.0, 3.0)))
vak("asfalt_rood", (3.0, 3.0), vlak(lambda: A_("Fiets", (0.132, 0.070, 0.057)), (3.0, 3.0)))
vak(
    "tegels",
    (2.4, 2.4),
    vlak(
        lambda: B_(
            "Stoeptegels",
            [(0.20, 0.195, 0.185), (0.26, 0.255, 0.24), (0.30, 0.295, 0.28), (0.23, 0.225, 0.21)],
            mortar=(0.055, 0.055, 0.035),
            bw=0.30,
            rh=0.30,
            ms=0.004,
            bump=0.6,
            weather=0.35,
            dirty=False,
            relief=0.006,
        ),
        (2.4, 2.4),
    ),
    b=0.125,
)
vak("grind", (2.0, 2.0), vlak(materials.gravel, (2.0, 2.0)))
vak("aarde", (2.5, 2.5), vlak(materials.soil, (2.5, 2.5)))


def keper(cols, mort, seed, m=2.1, cells=20):
    """keperverband: elke klinker is een blokje met afgeronde rand"""

    def f(b):
        r = np.random.default_rng(seed)
        w = m / cells
        ma = B_("k", cols, mortar=mort, bw=50.0, rh=50.0, ms=0.0, bump=0.35, weather=0.5, dirty=False, relief=0.004)
        M = int(cells * (1 + b)) + 4
        rnd = r.random((cells, cells, 3))
        Vs = []
        Fs = []
        Us = []
        nv = 0
        g = 0.0022
        e = 0.006
        for i in range(-3, M):
            for j in range(-3, M):
                k = (i - j) % 4
                if k not in (0, 3):
                    continue
                x0, y0 = i * w, j * w
                x1, y1 = (x0 + 2 * w, y0 + w) if k == 0 else (x0 + w, y0 + 2 * w)
                q = rnd[i % cells, j % cells]
                z = (q[0] - 0.5) * 0.0035
                tx, ty = (q[1] - 0.5) * 0.02, (q[2] - 0.5) * 0.02
                cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
                xs = (x0 + g, x0 + g + e, x1 - g - e, x1 - g)
                ys = (y0 + g, y0 + g + e, y1 - g - e, y1 - g)
                P = [
                    (
                        xs[a],
                        ys[c_],
                        z + (0 if a in (1, 2) and c_ in (1, 2) else -0.0045) + tx * (xs[a] - cx) + ty * (ys[c_] - cy),
                    )
                    for c_ in range(4)
                    for a in range(4)
                ]
                o = int(q[0] * 4000)
                Vs += P
                Us += [(o + 0.01, int(q[1] * 4000) + 0.01)] * 16
                Fs += [
                    (nv + a + 4 * c_, nv + a + 1 + 4 * c_, nv + a + 5 + 4 * c_, nv + a + 4 + 4 * c_)
                    for c_ in range(3)
                    for a in range(3)
                ]
                nv += 16
        # kleur per steen via eigen materiaal: witte ruis op uv-blok
        mt = mat("kl")
        t = NT(mt)
        uv = t.uv()
        s = t.n("ShaderNodeSeparateXYZ")
        t.l(uv, s.inputs[0])
        cb = t.n("ShaderNodeCombineXYZ")
        t.l(t.math("ROUND", t.math("DIVIDE", s.outputs[0], 1.0)), cb.inputs[0])
        t.l(t.math("ROUND", t.math("DIVIDE", s.outputs[1], 1.0)), cb.inputs[1])
        wn = t.n("ShaderNodeTexWhiteNoise", noise_dimensions="2D")
        t.l(cb.outputs[0], wn.inputs["Vector"])
        n = len(cols)
        c = t.ramp(wn.outputs["Value"], [(h / (n - 1), x) for h, x in enumerate(cols)])
        p = t.pos()
        fi = t.noise(p, 95, 5, 0.7)
        bi = t.noise(p, 0.8, 5, 0.6)
        c = t.mix(
            t.math("MULTIPLY", t.math("SUBTRACT", fi, 0.35, clamp=True), 0.9), c, tuple(x * 0.45 for x in cols[0])
        )
        c = t.mix(t.math("MULTIPLY", t.ramp(bi, [(0.42, 0.0), (0.72, 1.0)]), 0.42), c, (0.09, 0.085, 0.07))
        t.bsdf(c, rough=0.85, spec=0.25, normal=t.bump(fi, 0.5, 0.004))
        mesh_np("kl", np.array(Vs), np.array(Fs), np.array(Us), [mt], False, None, bpy.context.scene.collection)
        V = np.array([(-1, -1, -0.0045), (9, -1, -0.0045), (9, 9, -0.0045), (-1, 9, -0.0045)], float)
        mesh_np(
            "v",
            V,
            np.array([[0, 1, 2, 3]]),
            V[:, :2].copy(),
            [P_("voeg", mort, rough=0.95, dirt=0.5, bump=0.6, grain=60)],
            False,
            None,
            bpy.context.scene.collection,
        )

    return f


vak(
    "klinkers_rood",
    (2.1, 2.1),
    keper(
        [(0.135, 0.082, 0.064), (0.190, 0.118, 0.092), (0.225, 0.150, 0.118), (0.160, 0.102, 0.082)],
        (0.085, 0.075, 0.050),
        81,
    ),
    ao=0.02,
    b=0.0,
)
vak(
    "klinkers_grijs",
    (2.1, 2.1),
    keper(
        [(0.175, 0.160, 0.143), (0.235, 0.216, 0.193), (0.285, 0.264, 0.238), (0.205, 0.188, 0.168)],
        (0.095, 0.088, 0.066),
        82,
    ),
    ao=0.02,
    b=0.0,
)
# ---- groen van bovenaf, naadloos door de planten rond te laten lopen
MATN = {"gras": ("gras", "stengel", "wit", "geel", "pluim"), "gaz": ("gazon",)}


def pol(k, MA):
    F = K[k + "|F"]
    return K[k + "|V"], F, K[k + "|U"], K[k + "|M"]


def veld(m, soorten, bodem, seed, z0=-0.02, schuin=0.12, naar_buiten=False):
    """soorten: (namen, aantal per m2, schaal laag, hoog, materiaalnamen, z)"""

    def f(b):
        MA = materials.all_materials()
        r = np.random.default_rng(seed)
        V = []
        F = []
        U = []
        M_ = []
        nv = 0
        ml = []
        mi = {}
        for namen, dh, s0, s1, mats, zz in soorten:
            for q in range(int(dh * m[0] * m[1])):
                n = namen[r.integers(len(namen))]
                v, fa, u, mm = pol(n, MA)
                x, y = r.random(2) * m
                s = r.uniform(s0, s1)
                a = r.random() * 6.283
                tx, ty = r.normal(0, schuin, 2)
                c, sn = np.cos(a), np.sin(a)
                v = v * s
                if naar_buiten:
                    d = r.normal(0, 0.55, 3)
                    d[2] = abs(d[2]) + 0.55
                    d /= np.linalg.norm(d)
                    u_ = np.cross(d, [1, 0, 0.1])
                    u_ /= np.linalg.norm(u_)
                    w_ = np.cross(d, u_)
                    v = v @ np.array([u_ * c + w_ * sn, w_ * c - u_ * sn, d])
                else:
                    v = np.c_[v[:, 0] * c - v[:, 1] * sn, v[:, 0] * sn + v[:, 1] * c, v[:, 2]]
                    v[:, 0] += v[:, 2] * tx
                    v[:, 1] += v[:, 2] * ty
                z = r.uniform(*zz)
                for ox in (0, m[0], -m[0]):
                    for oy in (0, m[1], -m[1]):
                        X, Y = x + ox, y + oy
                        if -0.6 < X < m[0] * (1 + b) + 0.6 and -0.6 < Y < m[1] * (1 + b) + 0.6:
                            V.append(v + [X, Y, z])
                            F.append(fa + nv)
                            U.append(u)
                            nv += len(v)
                            idx = []
                            for g_ in mats:
                                if g_ not in mi:
                                    mi[g_] = len(ml)
                                    ml.append(MA[g_])
                                idx.append(mi[g_])
                            M_.append(np.array(idx)[np.minimum(mm, len(idx) - 1)])
        V = np.vstack(V)
        F = np.vstack(F)
        U = np.vstack(U)
        M_ = np.concatenate(M_)
        print("   vlakken", len(F), flush=True)
        # kleur per pol: eigen objecten zijn te zwaar, dus toevalsgetal via uv.x-blok
        mesh_np("veld", V, F, U, ml, False, None, bpy.context.scene.collection, midx=M_)
        bodem(b)

    return f


def grond(kl):
    def f(b):
        V = np.array([(-1, -1, 0), (9, -1, 0), (9, 9, 0), (-1, 9, 0)], float)
        mesh_np(
            "v",
            V,
            np.array([[0, 1, 2, 3]]),
            V[:, :2].copy(),
            [P_("bo", kl, rough=0.95, dirt=0.5, bump=0.6, grain=30)],
            False,
            None,
            bpy.context.scene.collection,
        )

    return f


ob = materials.NT.objrnd if hasattr(materials.NT, "objrnd") else None


def per_pol(self):  # vervangt 'object random' (alles zit hier in een mesh) door ruis op grootte van een pol
    return self.ramp(self.noise(self.pos(), 9.0, 3, 0.7), [(0.30, 0.0), (0.70, 1.0)])


NT.objrnd = per_pol
vak(
    "gras",
    (2.4, 2.4),
    veld(
        (2.4, 2.4),
        [
            (("berm0", "berm1", "berm2"), 52, 0.55, 0.85, ("gras",), (0, 0)),
            (("gazon0", "gazon1", "gazon2"), 170, 0.9, 1.35, ("gazon",), (0, 0)),
        ],
        grond((0.030, 0.036, 0.014)),
        5,
    ),
    ao=0.10,
    b=0.0,
    spp=24,
    aok=1.2,
)
vak(
    "weide",
    (3.6, 3.6),
    veld(
        (3.6, 3.6),
        [
            (("berm0", "berm1", "berm2"), 44, 0.8, 1.15, ("gras",), (0, 0)),
            (("gazon0", "gazon1"), 46, 1.0, 1.5, ("gazon",), (0, 0)),
            (("boterbloem0", "boterbloem1"), 0.8, 0.6, 0.9, ("kruid", "stengel", "geel"), (0, 0)),
        ],
        grond((0.030, 0.036, 0.014)),
        6,
    ),
    ao=0.12,
    b=0.0,
    spp=24,
    aok=1.2,
)
vak(
    "haag",
    (1.6, 1.6),
    veld(
        (1.6, 1.6),
        [
            (("haag0", "haag1", "haag2", "haag3"), 230, 0.8, 1.15, ("haagblad", "stengel"), (-0.10, 0.02)),
            (("haag0", "haag1"), 130, 0.8, 1.1, ("haagblad", "stengel"), (-0.20, -0.09)),
        ],
        lambda b: (
            lambda V: mesh_np(
                "v",
                V,
                np.array([[0, 1, 2, 3]]),
                V[:, :2].copy(),
                [materials.flat("hk", (0.012, 0.02, 0.007))],
                False,
                None,
                bpy.context.scene.collection,
            )
        )(np.array([(-1, -1, -0.24), (9, -1, -0.24), (9, 9, -0.24), (-1, 9, -0.24)], float)),
        7,
        naar_buiten=True,
    ),
    ao=0.10,
    b=0.0,
    spp=24,
    aok=1.3,
)
vak(
    "tuin",
    (2.6, 2.6),
    veld(
        (2.6, 2.6),
        [
            (("haag0", "haag1", "haag2", "haag3"), 60, 0.7, 1.2, ("haagblad", "stengel"), (0.02, 0.12)),
            (("berm0", "berm1", "berm2"), 10, 0.6, 1.0, ("gras",), (0, 0)),
            (("madelief0", "madelief1"), 4, 1.0, 1.6, ("kruid", "stengel", "wit", "geel"), (0, 0.02)),
            (("paardenbloem0", "paardenbloem1"), 2.5, 0.8, 1.2, ("kruid", "stengel", "geel"), (0, 0.02)),
        ],
        grond((0.055, 0.040, 0.026)),
        8,
        naar_buiten=False,
    ),
    ao=0.12,
    b=0.0,
    spp=24,
)


# ---- riet: strengen omlaag
def riet(b):
    r = np.random.default_rng(9)
    n = 26000
    x = r.uniform(-0.2, 2.4, n)
    y = r.uniform(-0.3, 2.6, n)
    L = r.uniform(0.10, 0.30, n)
    w = r.uniform(0.0025, 0.005, n)
    z = r.uniform(0, 0.03, n)
    dx = r.normal(0, 0.05, n) * L
    V = np.stack(
        [
            np.c_[x - w, y + L, z - 0.012],
            np.c_[x + w, y + L, z - 0.012],
            np.c_[x + w + dx, y, z + 0.006],
            np.c_[x - w + dx, y, z + 0.006],
        ],
        1,
    ).reshape(-1, 3)
    F = np.arange(4 * n).reshape(-1, 4)[:, ::-1]
    mesh_np(
        "r",
        V,
        F,
        V[:, :2].copy(),
        [materials.wood("ri", (0.105, 0.082, 0.058), (0.255, 0.205, 0.145))],
        False,
        None,
        bpy.context.scene.collection,
    )
    grond((0.05, 0.04, 0.03))(b)


vak("riet", (2.0, 2.0), riet, ao=0.04, b=0.12)


# ---- schors: verticaal vlak, z omhoog
def schors(b):
    V = np.array([(-0.3, 0, -0.4), (1.5, 0, -0.4), (1.5, 0, 3.2), (-0.3, 0, 3.2)], float) + [0, 0, 1.2]
    o = mesh_np(
        "s", V, np.array([[0, 1, 2, 3]]), np.c_[V[:, 0], V[:, 2]], [m_bark()], False, None, bpy.context.scene.collection
    )
    a = o.data.attributes.new("rad", "FLOAT", "POINT")
    a.data.foreach_set("value", np.full(4, 0.3, np.float32))


def staand(co, cd, W, H):
    co.location = (W / 2, -20, 1.2 + H / 2)
    co.rotation_euler = (math.pi / 2, 0, 0)


staand.R = ((1, 0, 0), (0, 0, 1), (0, -1, 0))
vak("schors", (1.0, 2.4), schors, ao=0.05, b=0.14, vert=staand)
