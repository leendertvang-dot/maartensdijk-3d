"""De scene van deel 1 (stuk Dorpsweg met twee boerderijen) op zijn plek in het dorp. Vervangt daar de automatische invulling."""

from paden import *
from wittegevel import verbouw
import lzma, sys, pickle, math, numpy as np, shapely
from shapely.geometry import box, Polygon, MultiPolygon, Point, LineString
from shapely.ops import unary_union
import ground as G

R = pickle.load(lzma.open(BRON + "/deel1.pkl.xz"))
R["mesh"] = verbouw(R["mesh"])
D1 = box(-107, -33, 13, 47)


def pl(g):
    return (
        [q for q in (g.geoms if hasattr(g, "geoms") else [g]) if q.geom_type == "Polygon" and q.area > 0.02]
        if not g.is_empty
        else []
    )


def knip(g):
    return g.difference(D1)


DAK = unary_union(
    [
        Polygon([(O + u * U + s * S)[:2] for u, s in np.array(q.exterior.coords)]).buffer(0.02)
        for n, w, O, U, S, m in R["dak"]
        for q in pl(shapely.from_wkb(w))
    ]
)
WAT = unary_union(G.WATER)


def grond(g):
    """vlakken buiten D1 bijknippen, erbinnen die van deel 1 neerleggen"""
    T = g["T"]
    n = [(s, knip(q), l, t, z) for s, q, l, t, z in T]
    T[:] = [e for e in n if not e[1].is_empty]
    for k in ("OEV", "BOS", "ERF", "PARK"):
        g[k][:] = [q for q in (knip(a) for a in g[k]) if not q.is_empty]
    g["HEES"][:] = [(a, q) for a, q in ((a, knip(q)) for a, q in g["HEES"]) if not q.is_empty]
    g["DEK"][:] = [(h, q) for h, q in g["DEK"] if not q.intersects(D1)]
    c = lambda q: q.intersection(D1)
    uit = []
    for s, q, l, t in (
        ("weg", G.asph, "asfalt", (1.0, 1.0, 1.0)),
        ("fiets", G.bike, "asfalt_rood", (1.0, 1.0, 1.0)),
        ("stoep", G.walk, "tegels", (0.95, 0.95, 0.95)),
        ("inrit", G.drive, "klinkers_rood", (0.95, 0.95, 0.95)),
        ("weg", G.broad, "klinkers_rood", (0.95, 0.95, 0.95)),
        ("inrit", G.yard, "klinkers_rood", (1.28, 1.18, 1.18)),
        ("inrit", G.voeg, "klinkers_rood", (0.9, 0.9, 0.9)),
        ("plein", G.gravel, "grind", (1.0, 1.0, 1.0)),
        ("plein", G.fpath, "beton", (1.0, 1.0, 1.0)),
    ):
        for w in pl(c(q)):
            T.append((s, w, l, t, 0))
            uit.append(w)
    if "W" in g:
        g["W"][:] = [q for a in g["W"] for q in pl(knip(a))] + [
            q for q in pl(WAT.intersection(D1))
        ]  # alleen het water dat er in deel 1 ook ligt
    hard = unary_union([w.buffer(0.004) for w in uit])
    g["D1hard"] = hard
    land = D1.difference(hard).difference(WAT).difference(unary_union(G.DECK))
    global LAND, STROOK
    LAND = land
    STROOK = land.intersection(WAT.buffer(3.0, quad_segs=3))
    vlak = land.difference(STROOK).difference(DAK.buffer(-0.4))
    ax = LineString([(x, G_ax(x)) for x in np.arange(-110, 20, 4.0)])
    berm = ax.buffer(8.5, cap_style=2)
    gaz = unary_union([box(-62, 2.4, -39, 15.6), box(-39.5, 4.4, 13, 26)])
    for s, q in (
        ("berm", vlak.intersection(berm)),
        ("groen", vlak.difference(berm).intersection(gaz)),
        ("weide", vlak.difference(berm).difference(gaz)),
    ):
        for w in pl(q):
            T.append((s, w, "gras" if s != "weide" else "weide", (1.0, 1.0, 1.0), 0))


def tegel(BK, P):
    """kleine blokken van 30 x 40 m, zodat buiten beeld niets getekend wordt"""
    a = np.clip(((P[:, 0] + 107) // 30).astype(int), 0, 3)
    b = np.clip(((P[:, 1] + 33) // 40).astype(int), 0, 1)
    k = a * 2 + b
    for i in range(4):
        for j in range(2):
            BK.C[(40 + i, j)] = (-92.0 + i * 30, -13.0 + j * 40)
    return k


def G_ax(x):
    return float(np.interp(x, G.ax, G.ay))


def hoogte(x, y):
    x = np.asarray(x, float)
    y = np.asarray(y, float)
    d = samp(G.dp, x, y)
    z = bil(G.Z, x, y)
    s = (samp(G.pside, x, y) > 0) & (d < 0.86) if hasattr(G, "pside") else np.zeros(len(x), bool)
    t = np.clip((d + 0.03) / 0.88, 0, 1)
    z = np.where(s, -0.12 * (1 - t) + 0.03 * t + 0.004, z)
    z = np.where(z < 0, z * 0.8, z)
    w = np.clip((bil(G.dw, x, y) - 1.9) / 1.0, 0, 1)
    w = w * w * (3 - 2 * w)
    return z * (1 - w) + 0.05 * w


def ij(x, y):
    return np.clip(((np.asarray(x) - G.X0) / G.RES).astype(int), 0, G.NX - 1), np.clip(
        ((np.asarray(y) - G.Y0) / G.RES).astype(int), 0, G.NY - 1
    )


def samp(A, x, y):
    i, j = ij(x, y)
    return A[j, i]


def bil(A, x, y):
    u = np.clip((np.asarray(x) - G.X0) / G.RES - 0.5, 0, G.NX - 1.001)
    v = np.clip((np.asarray(y) - G.Y0) / G.RES - 0.5, 0, G.NY - 1.001)
    i = u.astype(int)
    j = v.astype(int)
    a = u - i
    b = v - j
    return (A[j, i] * (1 - a) + A[j, i + 1] * a) * (1 - b) + (A[j + 1, i] * (1 - a) + A[j + 1, i + 1] * a) * b


V = 0.76
M = {
    "Baksteen_boerderij": ("steen_bruin", (1, 1, 1)),
    "Baksteen_rood": ("steen_rood", (1, 1, 1)),
    "Baksteen_oud": ("steen_oud", (1, 1, 1)),
    "Rollaag": ("steen_rood", (1.12, 1.28, 1.3)),
    "Stucwerk": ("stuc", (1, 1, 1)),
    "Plint_wit": ("stuc", (0.94, 0.94, 0.96)),
    "Plint_donker": ("stuc", (0.062, 0.066, 0.078)),
    "Kei_wit": ("stuc", (0.93, 0.95, 1.0)),
    "Verf_wit": ("verf", (1.05, 1.05, 1.05)),
    "Windveer_wit": ("verf", (1.08, 1.08, 1.08)),
    "Verf_creme": ("verf", (0.92, 0.84, 0.64)),
    "Verf_groen": ("verf", (0.018, 0.074, 0.050)),
    "Deur": ("verf", (0.028, 0.062, 0.084)),
    "Smeedijzer": ("verf", (0.026, 0.026, 0.026)),
    "Zink": ("verf", (0.40, 0.43, 0.47)),
    "Lood": ("verf", (0.18, 0.19, 0.215)),
    "Messing": ("verf", (0.78, 0.55, 0.21)),
    "Donker": ("verf", (0.012, 0.012, 0.012)),
    "Onderdak": ("verf", (0.03, 0.025, 0.02)),
    "Lantaarn_groen": ("verf", (0.016, 0.066, 0.052)),
    "Lampglas": ("verf", (1.2, 1.2, 1.15)),
    "Draad": ("verf", (0.35, 0.35, 0.35)),
    "Rubber": ("verf", (0.02, 0.02, 0.02)),
    "Chroom": ("verf", (0.75, 0.75, 0.76)),
    "Fietslak": ("verf", (0.022, 0.024, 0.028)),
    "Leer": ("verf", (0.10, 0.055, 0.03)),
    "Terracotta": ("stuc", (0.44, 0.175, 0.11)),
    "Roest": ("stuc", (0.15, 0.076, 0.045)),
    "Hardsteen": ("beton", (0.60, 0.65, 0.80)),
    "Hekhout": ("hout", (1.05, 1.08, 1.12)),
    "Beschoeiing_hout": ("hout", (1.0, 1.0, 1.0)),
    "Betonpad": ("beton", (1, 1, 1)),
    "Klinkers": ("klinkers_rood", (0.95, 0.95, 0.95)),
    "Dakpan_donker": ("dakleer", (0.42, 0.43, 0.50)),
    "Dakpan_oud": ("dakleer", (1.45, 1.22, 1.05)),
}


def huizen(g):
    """automatische boerderijen weg, die van deel 1 ervoor in de plaats, met hekken, bruggen, fiets en bank"""
    BK, LI = g["BK"], g["LI"]
    Z = DAK.buffer(0.5)
    shapely.prepare(Z)
    n0 = n1 = 0
    for k in list(BK.Q):
        q = np.array(BK.Q[k], float)
        if not len(q):
            continue
        c = q[:, :12].reshape(-1, 4, 3)[:, :, :2].mean(1)
        w = shapely.contains_xy(Z, c[:, 0], c[:, 1])
        n0 += w.sum()
        BK.Q[k] = [e for e, x in zip(BK.Q[k], w) if not x]
    for k in list(BK.P):
        BK.P[k] = [e for e in BK.P[k] if not Z.contains(Point(*np.asarray(e[0])[:, :2].mean(0)))]
    lamp = 0
    for naam, mat, P, N, U, ao in R["mesh"]:
        if mat == "Bodem" or "Beschoeiing_bodem" in naam:
            continue
        T = P.reshape(-1, 3, 3)
        c = T.mean(1)
        k = (c[:, 0] > -107) & (c[:, 0] < 13) & (c[:, 1] > -33) & (c[:, 1] < 47)
        if "Bruggen" in naam or "Beschoeiing" in naam or "Details" in naam:
            pass
        if not k.any():
            continue
        k3 = np.repeat(k, 3)
        P, N, U, ao = P[k3].astype(float), N[k3], U[k3].astype(float), ao[k3]
        P = P.copy()
        P[:, 2] = np.where(P[:, 2] < 0, P[:, 2] * 0.8, P[:, 2])
        if mat == "glas":
            q = U.reshape(-1, 3, 2)
            U = (q - np.floor(q.mean(1, keepdims=True))).reshape(-1, 2) * 1.0
            la, t = 84, (1, 1, 1)
            ao = np.ones(len(P))
        else:
            la, t = M.get(mat, ("stuc", (0.8, 0.8, 0.8)))
            la = LI[la]
            if mat in ("Rollaag", "Hekhout"):
                U = U[:, ::-1].copy()
        key = np.round(np.c_[P * 1000, N * 50, U * 100, ao[:, None] * 40]).astype(np.int64)
        _, f, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
        I = inv.reshape(-1, 3)
        n1 += len(I)
        tk = tegel(BK, P[f][I].mean(1))
        for bx in np.unique(tk):
            J = I[tk == bx]
            u, ii = np.unique(J, return_inverse=True)
            fi = (
                "Details" in naam
                or "rand_" in naam
                or mat in ("Smeedijzer", "Messing", "Windveer_wit", "Zink", "Lood", "Verf_creme", "Verf_groen")
                or "Beschoeiing" in naam
                or "smeed" in naam
            )
            uu = U[f][u]
            uu = uu - (np.floor(uu.min(0) / 40) * 40 if la != 84 else 0)
            BK.poly(
                P[f][u], ii.reshape(-1, 3), N[f][u], uu, la, t, ao[f][u], k=(40 + int(bx) // 2, int(bx) % 2), fijn=fi
            )
    for naam, w, O, U_, S_, mat in R["dak"]:
        for q in pl(shapely.from_wkb(w)):
            Pp, I = g["earcut"]([np.array(q.exterior.coords)[:-1]] + [np.array(h.coords)[:-1] for h in q.interiors])
            n = np.cross(U_, S_)
            n /= np.linalg.norm(n)
            s = 1 if n[2] > 0 else -1
            n = n * s
            W = O + Pp[:, :1] * U_ + Pp[:, 1:] * S_ + n * 0.040
            if s < 0:
                I = I[:, ::-1]
            la, t = ("pan_donker", (1.0, 1.0, 1.0)) if "donker" in mat else ("pan_bruin", (1.30, 1.40, 1.42))
            tk = int(tegel(BK, W.mean(0, keepdims=True))[0])
            BK.poly(W, I, n, Pp * [s, 1], LI[la], t, k=(40 + tk // 2, tk % 2))
    # planten in de potten: de losse twijgen van deel 1
    K = np.load(BRON + "/klein.npz")
    Q = R["punt"]["Potplanten"]
    for i, (p, rt, s, v) in enumerate(zip(Q["p"], Q["rot"], Q["sch"], Q["var"])):
        P = K[f"haag{v}|V"] * s
        F = K[f"haag{v}|F"]
        F = np.vstack([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]) if F.shape[1] == 4 else F
        cx, cy, cz = np.cos(rt)
        sx, sy, sz = np.sin(rt)
        A = np.array(
            [
                [cy * cz, sx * sy * cz - cx * sz, cx * sy * cz + sx * sz],
                [cy * sz, sx * sy * sz + cx * cz, cx * sy * sz - sx * cz],
                [-sy, sx * cy, cx * cy],
            ]
        )
        P = P @ A.T + p
        T = P[F]
        n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
        n /= np.linalg.norm(n, axis=1)[:, None] + 1e-9
        T = np.concatenate([T, T[:, ::-1]]).reshape(-1, 3)
        n = np.repeat(np.concatenate([n, -n]), 3, 0)
        BK.poly(
            T,
            np.arange(len(T)).reshape(-1, 3),
            n,
            T[:, :2] * 0,
            LI["verf"],
            (0.055, 0.15, 0.035) if i % 5 else (0.62, 0.05, 0.06),
            np.full(len(T), 0.85),
            k=(41, 0),
            fijn=True,
        )
    print("deel 1: weg", n0, "vlakken, erbij", n1, "driehoeken")


def oever(g):
    """strook langs het water met de hoogten van deel 1"""
    BK, LI = g["BK"], g["LI"]
    c = 0.6
    a, b, cc, d = STROOK.bounds
    xs = np.arange(math.floor(a / c) * c, cc, c)
    ys = np.arange(math.floor(b / c) * c, d, c)
    xx, yy = np.meshgrid(xs, ys)
    B = shapely.box(xx.ravel(), yy.ravel(), xx.ravel() + c, yy.ravel() + c)
    k = shapely.intersects(B, STROOK)
    n = 0
    for q in shapely.intersection(B[k], STROOK):
        for w in pl(q):
            P, I = g["earcut"]([np.array(w.exterior.coords)[:-1]] + [np.array(h.coords)[:-1] for h in w.interiors])
            x, y = P.T
            z = hoogte(x, y)
            e = 0.25
            N = np.c_[hoogte(x - e, y) - hoogte(x + e, y), hoogte(x, y - e) - hoogte(x, y + e), np.full(len(x), 2 * e)]
            N /= np.linalg.norm(N, axis=1)[:, None]
            tk = int(tegel(BK, np.array([[x.mean(), y.mean()]]))[0])
            BK.poly(
                np.c_[P, z],
                I,
                N,
                P - [-50, 0],
                LI["gras"],
                g.get("BT_", {}).get("gras", (1, 1, 1)),
                np.clip(1 + z * 0.9, 0.45, 1),
                k=(40 + tk // 2, tk % 2),
            )
            n += len(I)
    dk = [q for q in G.DECK if q.intersects(D1)]
    g["rast"](dk, 106, g["HZ"])
    g["rast"](dk, 30, g["SO"])
    nat = STROOK.intersection(WAT.buffer(0.7)).difference(unary_union([p_.buffer(1.0) for p_ in G.pil]))
    g["rast"](pl(STROOK), 103, g["HZ"])
    g["rast"](pl(STROOK), 10, g["SO"])
    g["rast"](pl(nat), 92, g["HZ"])
    g["rast"](pl(nat), 20, g["SO"])
    print("deel 1 oever", n)


HAGEN = []


def haagvlak(g, q, c=0.30, hoog=0.76, tint=(1, 1, 1), deel1=True):
    """haag of klimop op een vlak q: hoogteveld met bolle randen, losse twijgen erop; geeft het aantal driehoeken"""
    BK, LI = g["BK"], g["LI"]
    n = 0
    a, b, cc, d = q.bounds
    xs = np.arange(a - c, cc + c * 2, c)
    ys = np.arange(b - c, d + c * 2, c)
    X, Y = np.meshgrid(xs, ys)
    bd = q.boundary
    ds = shapely.distance(bd, shapely.points(X, Y)) * np.where(shapely.contains_xy(q, X, Y), 1, -1)
    f = 0.5 + 0.5 * np.sin(X * 1.7 + Y * 2.3) * np.cos(X * 0.9 - Y * 1.9)
    H = (hoog + 0.14 * f) * np.sqrt(np.clip(1 - (1 - np.clip((ds + 0.10) / 0.40, 0, 1)) ** 2, 0, 1))
    H = np.where(ds < -0.10, -0.05, H)
    # rand netjes op de omtrek trekken
    gy, gx = np.gradient(ds, c)
    l = np.hypot(gx, gy) + 1e-6
    bu = (ds < 0) & (ds > -c * 1.5)
    X = X - np.where(bu, (ds) * gx / l, 0)
    Y = Y - np.where(bu, (ds) * gy / l, 0)
    H = np.where(bu, 0.02, H)
    ok = ds > -c * 1.5
    Hy, Hx = np.gradient(H, c)
    N = np.stack([-Hx, -Hy, np.ones_like(H) * 0.55], -1)
    N /= np.linalg.norm(N, axis=-1, keepdims=True)
    w = X.shape[1]
    i = np.arange(X.size).reshape(X.shape)[:-1, :-1].ravel()
    F = np.stack([i, i + 1, i + 1 + w, i + w], 1)
    F = F[ok.ravel()[F].all(1) & (ds.ravel()[F].max(1) > 0)]
    if not len(F):
        return 0
    P = np.c_[X.ravel(), Y.ravel(), H.ravel()]
    NN = N.reshape(-1, 3)
    I = np.vstack([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
    u, ii = np.unique(I, return_inverse=True)
    ii = ii.reshape(-1, 3)
    p = P[u]
    nh = NN[u][:, :2]
    nl = np.linalg.norm(nh, axis=1, keepdims=True)
    nh = nh / np.maximum(nl, 1e-6) * np.clip(nl * 1.6, 0, 1)
    uv = p[:, :2] + nh * (hoog + 0.10 - p[:, 2:3]) * 1.05
    m_ = p[ii].mean(1)
    if deel1:
        tk = tegel(BK, m_)
    else:  # gewone blokken van het dorp
        tk = np.floor((m_[:, 0] - g["BX"]) / g["S"]).astype(int) * 1000 + np.floor(
            (m_[:, 1] - g["BY"]) / g["S"]
        ).astype(int)
    for bx in np.unique(tk):
        m = tk == bx
        j, jj = np.unique(ii[m], return_inverse=True)
        BK.poly(
            p[j],
            jj.reshape(-1, 3),
            NN[u][j],
            uv[j] - np.floor(uv[j].min(0)),
            LI["haag"],
            tint,
            np.clip(0.35 + p[j][:, 2] * 0.9, 0.35, 1),
            k=(40 + int(bx) // 2, int(bx) % 2) if deel1 else (int(bx) // 1000, int(bx) % 1000),
        )
        n += m.sum()
    HAGEN.append(q)
    g["rast"]([q], 1, g["COL"])
    # lijnstukken voor de losse twijgen langs boven- en zijkant
    r = np.array(q.minimum_rotated_rectangle.exterior.coords)[:4]
    e1, e2 = r[1] - r[0], r[2] - r[1]
    u_ = e1 if e1 @ e1 > e2 @ e2 else e2
    L = np.hypot(*u_)
    u_ = u_ / L
    v = np.array([-u_[1], u_[0]])
    o = np.array(q.centroid.coords[0])
    for s0 in np.arange(-L / 2, L / 2, 1.5):
        strook = Polygon(
            [
                o + u_ * s0 + v * -20,
                o + u_ * (s0 + 1.5) + v * -20,
                o + u_ * (s0 + 1.5) + v * 20,
                o + u_ * s0 + v * 20,
            ]
        )
        for z_ in pl(q.intersection(strook)):
            zz = np.array(z_.exterior.coords)
            t = (zz - o) @ v
            s = (zz - o) @ u_
            m0 = (t.max() + t.min()) / 2
            A = o + u_ * s.min() + v * m0
            B = o + u_ * s.max() + v * m0
            br = t.max() - t.min()
            if s.max() - s.min() > 0.3 and br > 0.3:
                g["HAAG"].append((*A, *B, hoog + 0.04, max(0.3, br - 0.12), *tint))
    return n


def hagen(g):
    n = 0
    for h in G.hedge:
        for q in pl(h.buffer(-0.10).intersection(D1.buffer(60))):
            if q.intersects(D1):
                n += haagvlak(g, q)
    print("deel 1 hagen", n)


EIK = R["punt"]["Eikenlaan"]


def dingen(g):
    zet = g["zet"]
    H = g["BOOMH"]
    P = EIK["p"]
    for n, v in list(g["OBJ"].items()):
        if n in ("boom", "struik", "lamp", "bank", "auto", "koe", "bord", "paaltje", "naambord"):
            v[:] = [o for o in v if not D1.contains(Point(o[0], o[1])) or (n in ("bord", "naambord", "paaltje"))]
    r = np.random.default_rng(3)
    n = 0
    for i, (x, y, z) in enumerate(P):
        if D1.contains(Point(x, y)):
            v = LV[EIK["var"][i]]
            zet("boom", x, y, EIK["rot"][i][2], EIK["sch"][i] * H[v], v, int(r.integers(80, 175)))
            n += 1
    F = R["punt"]["Fruitbomen"]
    for i, (x, y, z) in enumerate(F["p"]):
        zet("boom", x, y, F["rot"][i][2], F["sch"][i] * H[6], 6, 128)
    S = R["punt"]["Heesters"]
    ho = (2.25, 3.3, 2.45, 2.95)
    so = (9, 10, 7, 8)
    for i, (x, y, z) in enumerate(S["p"]):
        if D1.contains(Point(x, y)):
            k = S["var"][i]
            zet("struik", x, y, S["rot"][i][2], S["sch"][i] * ho[k], so[k], int(r.integers(95, 165)))
    for x, h in ((-50.5, 4.6), (-26.4, 5.6), (-81.6, 3.2)):
        j = int(np.abs(P[:, 0] - x).argmin())
        zet("struik", P[j, 0], P[j, 1], 0, h, 11, 128)
    C = R["punt"]["Koeien"]
    for i, (x, y, z) in enumerate(C["p"]):
        zet("koe", x, y, C["rot"][i][2], C["sch"][i], int(C["var"][i]))
    print("deel 1: eiken", n, "heesters", len(S["p"]))


LV = (0, 1, 11, 12, 13, 14)


def grassoort(G_, X0, Y0, RES):
    ny, nx = G_.shape
    xs = X0 + (np.arange(nx) + 0.5) * RES
    ys = Y0 + (np.arange(ny) + 0.5) * RES
    for naam, rr, code in (("Fluitenkruid", 0.42, 10), ("Berm_hoog", 0.35, 11)):
        for x, y, z in R["punt"][naam]["p"]:
            i, j = int((x - X0) / RES), int((y - Y0) / RES)
            for a in range(-1, 2):
                for b in range(-1, 2):
                    if (
                        0 <= i + a < nx
                        and 0 <= j + b < ny
                        and np.hypot(xs[i + a] - x, ys[j + b] - y) < rr
                        and G_[j + b, i + a] in (2, 3, 4, 5)
                    ):
                        G_[j + b, i + a] = code


def botsing(C, HX0, HY0, RH):
    import cv2

    for naam, mat, P, N, U, ao in R["mesh"]:
        if "Boerderij" in naam or mat in ("Bodem", "Beschoeiing_hout", "Draad"):
            continue
        T = P.reshape(-1, 3, 3)
        z0, z1 = T[:, :, 2].min(1), T[:, :, 2].max(1)
        c = T.mean(1)
        k = (z1 > 0.35) & (z0 < 1.4) & (c[:, 0] > -107) & (c[:, 0] < 13)
        for t in T[k]:
            cv2.fillPoly(
                C,
                [(np.stack([(t[:, 0] - HX0) / RH - 0.5, (t[:, 1] - HY0) / RH - 0.5], 1) * 16).round().astype(np.int32)],
                1,
                shift=4,
            )
