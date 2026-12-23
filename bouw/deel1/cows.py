# ---------- koeien ----------
def loft(A, secs, m, k=14, cap=True):
    """secs: (middelpunt, breedte, hoogte, asrichting)"""
    R = []
    for c, w, h, d in secs:
        d = nrm(np.array(d, float))
        s = nrm(np.cross([0, 0, 1.0], d)) if abs(d[2]) < 0.95 else np.array([0, 1.0, 0])
        u = np.cross(d, s)
        a = np.arange(k) * 6.2832 / k
        R.append(np.array(c) + np.outer(np.cos(a) * w, s) + np.outer(np.sin(a) * h, u))
    V = np.vstack(R)
    F = []
    for i in range(len(R) - 1):
        for j in range(k):
            a, b = i * k + j, i * k + (j + 1) % k
            F += [(a, b, b + k), (a, b + k, a + k)]
    n = len(V)
    V = np.vstack([V, R[0].mean(0), R[-1].mean(0)])
    F += [(n, (j + 1) % k, j) for j in range(k)] + [
        (n + 1, (len(R) - 1) * k + j, (len(R) - 1) * k + (j + 1) % k) for j in range(k)
    ]
    A.add(V, F, m)


def cow(seed, graze=True):
    from veg import Acc

    q = np.random.default_rng(seed)
    A = Acc()
    X = (1, 0, 0)
    loft(
        A,
        [
            ((-0.98, 0, 1.12), 0.10, 0.14, X),
            ((-0.93, 0, 1.10), 0.21, 0.25, X),
            ((-0.80, 0, 1.07), 0.265, 0.315, X),
            ((-0.55, 0, 1.03), 0.275, 0.33, X),
            ((-0.25, 0, 1.0), 0.31, 0.355, X),
            ((0.05, 0, 0.98), 0.325, 0.365, X),
            ((0.35, 0, 0.99), 0.30, 0.375, X),
            ((0.58, 0, 1.03), 0.225, 0.345, X),
            ((0.74, 0, 1.09), 0.17, 0.27, X),
        ],
        0,
        18,
    )
    if graze:
        pn = [
            ((0.62, 0, 1.12), 0.15, 0.25, (1, 0, -0.35)),
            ((0.84, 0, 1.00), 0.115, 0.19, (1, 0, -0.75)),
            ((1.05, 0, 0.76), 0.092, 0.145, (1, 0, -1.25)),
            ((1.20, 0, 0.52), 0.085, 0.12, (0.8, 0, -1.3)),
        ]
        hd = np.array([1.24, 0, 0.42])
        dr = np.array([0.42, 0, -0.91])
    else:
        pn = [
            ((0.62, 0, 1.13), 0.15, 0.25, (1, 0, 0.25)),
            ((0.86, 0, 1.26), 0.115, 0.18, (1, 0, 0.6)),
            ((1.05, 0, 1.41), 0.092, 0.14, (1, 0, 0.75)),
        ]
        hd = np.array([1.10, 0, 1.50])
        dr = np.array([0.66, 0, -0.66])
    loft(A, pn, 0, 14)
    hh = lambda t: hd + dr * t
    loft(
        A,
        [
            (hh(-0.07), 0.055, 0.075, dr),
            (hh(0.0), 0.098, 0.115, dr),
            (hh(0.10), 0.105, 0.120, dr),
            (hh(0.22), 0.080, 0.095, dr),
            (hh(0.34), 0.062, 0.072, dr),
        ],
        0,
        12,
    )
    loft(A, [(hh(0.33), 0.066, 0.074, dr), (hh(0.42), 0.070, 0.070, dr), (hh(0.465), 0.050, 0.048, dr)], 2, 12)
    sd = np.array([0, 1.0, 0])
    up = np.cross(dr, sd)
    up = up if up[2] > 0 or graze else -up
    for s in (-1, 1):
        e = hh(-0.02) + sd * s * 0.09 + up * 0.05
        loft(
            A,
            [
                (e, 0.018, 0.03, (0, s, 0.1)),
                (e + sd * s * 0.08 + [0, 0, -0.005], 0.022, 0.055, (0, s, 0.05)),
                (e + sd * s * 0.17 + [0, 0, -0.03], 0.008, 0.02, (0, s, -0.1)),
            ],
            0,
            8,
        )
        o = hh(0.12) + sd * s * 0.098 + up * 0.035
        loft(A, [(o - sd * s * 0.012, 0.012, 0.012, (0, s, 0)), (o + sd * s * 0.008, 0.010, 0.010, (0, s, 0))], 2, 8)
    for x, y, front in ((0.52, 0.15, 1), (0.52, -0.15, 1), (-0.74, 0.16, 0), (-0.74, -0.16, 0)):
        j = q.normal(0, 0.055)
        z0 = 0.88
        p = [
            (x, y * 0.95, z0),
            (x + j * 0.3 - (0 if front else 0.02), y, 0.62),
            (x + j * 0.7 - (0 if front else 0.09), y, 0.44),
            (x + j * 0.95 - (0.0 if front else 0.04), y, 0.20),
            (x + j, y, 0.075),
            (x + j + 0.02, y, 0.0),
        ]
        w = [0.115 if front else 0.14, 0.068 if front else 0.085, 0.044, 0.031, 0.037, 0.050]
        loft(A, [(c, b, b * (1.35 if i < 2 else 1.05), (0.02, 0, -1)) for i, (c, b) in enumerate(zip(p, w))], 1, 10)
        loft(
            A,
            [
                ((x + j + 0.01, y, 0.05), 0.050, 0.060, (0, 0, -1)),
                ((x + j + 0.025, y, -0.01), 0.058, 0.072, (0, 0, -1)),
            ],
            2,
            9,
        )
    loft(
        A,
        [
            ((-0.52, 0, 0.74), 0.10, 0.05, X),
            ((-0.46, 0, 0.64), 0.155, 0.13, X),
            ((-0.30, 0, 0.64), 0.15, 0.13, X),
            ((-0.18, 0, 0.72), 0.09, 0.06, X),
        ],
        3,
        12,
    )
    loft(
        A,
        [
            ((-0.97, 0, 1.27), 0.026, 0.026, (-1, 0, -0.6)),
            ((-1.05, 0, 1.05), 0.020, 0.020, (-0.2, 0, -1)),
            ((-1.06, q.normal(0, 0.04), 0.72), 0.017, 0.017, (0, 0, -1)),
            ((-1.05, q.normal(0, 0.05), 0.55), 0.04, 0.04, (0, 0, -1)),
            ((-1.05, 0, 0.40), 0.012, 0.012, (0, 0, -1)),
        ],
        2,
        8,
    )
    return A.get()


def m_cow(n, dark, seed):
    m = mat(n)
    t = NT(m)
    o = t.coord("Object")
    mp_ = t.mapping(o, (1, 1.0, 1), (seed * 3.1, seed * 1.7, 0))
    x = t.noise(mp_, 1.55, 2, 0.4, 0.35)
    k = t.ramp(x, [(0.485, 0.0), (0.50, 1.0)])
    f = t.noise(o, 60, 3)
    c = t.mix(k, (0.60, 0.565, 0.50), dark)
    z = t.n("ShaderNodeSeparateXYZ")
    t.l(o, z.inputs[0])
    c = t.mix(t.math("SUBTRACT", 0.55, t.math("MULTIPLY", z.outputs[2], 1.1), clamp=True), c, (0.16, 0.12, 0.08))
    t.bsdf(c, rough=0.62, spec=0.3, normal=t.bump(f, 0.2, 0.006))
    return m


cS = src("KOE")
cm = [
    m_cow("Koe_zwartbont", (0.014, 0.012, 0.011), 1),
    m_cow("Koe_zwartbont_2", (0.014, 0.012, 0.011), 4),
    m_cow("Koe_roodbont", (0.105, 0.032, 0.014), 2),
]
wl = _flat("Koe_poot", (0.50, 0.46, 0.40), 0.7, 0.25)
hf = _flat("Hoef", (0.030, 0.024, 0.020), 0.6, 0.3)
ud = _flat("Uier", (0.52, 0.30, 0.25), 0.6, 0.3)
for k_ in range(6):
    V_, F_, U_, M_ = cow(40 + k_, k_ not in (1, 4))
    ob = bpy.data.objects.new(
        "koe%d" % k_,
        mesh_np(
            "koe%d" % k_, V_, F_, U_, [cm[(0, 1, 2, 1, 0, 0)[k_]], wl, hf, ud], True, None, None, obj=False, midx=M_
        ),
    )
    cS.objects.link(ob)
    md = ob.modifiers.new("glad", "SUBSURF")
    md.levels = 0
    md.render_levels = 1
cp = np.array(
    [
        (-73.5, 31.2, 2.2, 0),
        (-79.2, 28.0, 0.5, 1),
        (-82.5, 34.5, 3.4, 2),
        (-90.0, 25.5, 1.1, 3),
        (-70.0, 40.5, 5.2, 5),
        (-94.5, 38.0, 4.1, 0),
        (-93.5, 48.5, 2.8, 4),
        (-99.0, 31.0, 0.2, 5),
    ]
)
strooi(
    "Koeien",
    np.c_[cp[:, :2], bil(G.Z, cp[:, 0], cp[:, 1]) + 0.01],
    cS,
    6,
    C["Details"],
    rot=np.c_[np.zeros((len(cp), 2)), cp[:, 2]],
    sch=rng.uniform(0.96, 1.05, len(cp)),
    var=cp[:, 3],
)
