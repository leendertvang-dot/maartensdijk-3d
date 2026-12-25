"""Straten, stoepen, groen, water, oevers, bruggen, snelweg en spoor."""

import schoolplein
import sportpark
import volkstuin
import straatwerk
from huis import *

RH = 0.25
HX = int((X1 - X0 + 300) / RH)
HY = int((Y1 - Y0 + 300) / RH)
HX0, HY0 = X0 - 150, Y0 - 150


def rast(gs, val, out):
    ox, oy = HX0, HY0
    for g in gs:
        for q in parts(g):
            f = (
                lambda r: (
                    np.stack(
                        [(np.array(r.coords)[:, 0] - ox) / RH - 0.5, (np.array(r.coords)[:, 1] - oy) / RH - 0.5], 1
                    )
                    * 16
                )
                .round()
                .astype(np.int32)
            )
            if q.interiors:
                a, b, c, d = q.bounds
                i0, i1 = max(0, int((a - ox) / RH) - 1), min(HX, int((c - ox) / RH) + 2)
                j0, j1 = max(0, int((b - oy) / RH) - 1), min(HY, int((d - oy) / RH) + 2)
                if i1 <= i0 or j1 <= j0:
                    continue
                t = np.zeros((j1 - j0, i1 - i0), np.uint8)
                o = np.array([i0 * 16, j0 * 16], np.int32)
                cv2.fillPoly(t, [f(q.exterior) - o] + [f(h) - o for h in q.interiors], 1, shift=4)
                out[j0:j1, i0:i1][t > 0] = val
            else:
                cv2.fillPoly(out, [f(q.exterior)], int(val), shift=4)


def hs(R, x, y):
    return R[
        np.clip(((np.asarray(y) - HY0) / RH).astype(int), 0, HY - 1),
        np.clip(((np.asarray(x) - HX0) / RH).astype(int), 0, HX - 1),
    ]


CH = [[box(BX + i * S, BY + j * S, BX + (i + 1) * S, BY + (j + 1) * S) for j in range(NBY)] for i in range(NBX)]


def stukken(g):
    for q in parts(g, 0.01):
        a, b, c, d = q.bounds
        i0, i1 = int((a - BX) // S), int((c - BX) // S)
        j0, j1 = int((b - BY) // S), int((d - BY) // S)
        if i0 == i1 and j0 == j1 and 0 <= i0 < NBX and 0 <= j0 < NBY:
            yield (i0, j0), q
            continue
        for i in range(max(0, i0), min(NBX - 1, i1) + 1):
            for j in range(max(0, j0), min(NBY - 1, j1) + 1):
                for w in parts(q.intersection(CH[i][j]), 0.01):
                    yield (i, j), w


rings = lambda q: [np.array(q.exterior.coords)[:-1, :2]] + [np.array(h.coords)[:-1, :2] for h in q.interiors]


def hoek(g):
    try:
        r = np.array(g.minimum_rotated_rectangle.exterior.coords)
        a, b = r[1] - r[0], r[2] - r[1]
        d = a if a @ a > b @ b else b
        return math.atan2(d[1], d[0])
    except Exception:
        return 0.0


def leg(g, z, laag, tint=(1, 1, 1), rot=0.0, ao=1.0):
    """vlak polygoon neerleggen; z getal of functie(x,y)"""
    c, s = math.cos(rot), math.sin(rot)
    lay = LI[laag]
    for k, q in stukken(g.simplify(0.02)):
        P_, I = earcut(rings(q))
        if not len(I):
            continue
        Z = z(P_[:, 0], P_[:, 1]) if callable(z) else np.full(len(P_), z)
        X_ = P_ - [BX + (k[0] + 0.5) * S, BY + (k[1] + 0.5) * S]
        uv = np.stack([X_[:, 0] * c + X_[:, 1] * s, -X_[:, 0] * s + X_[:, 1] * c], 1)
        if callable(z):
            A = np.c_[P_, Z]
            n = np.cross(A[I[:, 1]] - A[I[:, 0]], A[I[:, 2]] - A[I[:, 0]])
            N = np.zeros((len(P_), 3))
            [np.add.at(N, I[:, j], n) for j in range(3)]
            N /= np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]
        else:
            N = (0, 0, 1)
        BK.poly(np.c_[P_, Z], I, N, uv, lay, tint, np.full(len(P_), ao), k=k)


def randen(g, mx=6.0):
    """randstukken met buitennormaal"""
    for q in parts(g.simplify(0.02)):
        q = shapely.geometry.polygon.orient(q)
        for r in rings(q):
            for a, b in zip(r, np.roll(r, -1, 0)):
                d_ = b - a
                l = math.hypot(*d_)
                if l < 0.05:
                    continue
                u = d_ / l
                n = np.array([u[1], -u[0]])
                m = max(1, int(math.ceil(l / mx)))
                for j in range(m):
                    yield a + u * l * j / m, a + u * l * (j + 1) / m, u, n, l / m


# alleen bij de kerk is de hele rijbaan rood, gemeten op de luchtfoto
ROOD = box(-976, 4, -900, 42)
T2 = []
for e in T:
    if e[0] == "weg" and e[2] == "asfalt" and e[1].intersects(ROOD):
        T2 += [(e[0], e[1].intersection(ROOD), "asfalt_rood", e[3], e[4]), (e[0], e[1].difference(ROOD), *e[2:])]
    else:
        T2.append(e)
T = volkstuin.verf(sportpark.verf(schoolplein.graaf(T2), TM))
BT_ = dict(
    klinkers_rood=(1.0, 1.0, 1.0),
    klinkers_grijs=(0.92, 0.91, 0.89),
    tegels=(0.92, 0.92, 0.91),
    asfalt=(1.17, 1.11, 1.02),
    gras=(0.92, 1.07, 0.62),
    weide=(0.68, 0.93, 0.48),
    asfalt_rood=(1.0, 1.0, 1.0),
    aarde=(1.0, 1.0, 1.0),
    grind=(1.0, 1.0, 1.0),
)
ZS = dict(
    weg=0,
    fiets=0.0,
    stoep=0.08,
    parkeer=0.0,
    inrit=0.02,
    berm=0.02,
    bos=0.05,
    heester=0.07,
    weide=0.03,
    groen=0.05,
    plein=0.03,
)
ERFZ = 0.045
HZ = np.full((HY, HX), 100, np.uint8)
SO = np.zeros((HY, HX), np.uint8)  # hoogte (cm+100) en soort
CODE = dict(weg=1, parkeer=2, stoep=3, fiets=4, plein=5, inrit=7, berm=10, groen=11, weide=12, heester=13, bos=14)
rast(ERF, 105, HZ)
rast(ERF, 8, SO)
for s, g, l, t, z in T:
    rast([g], 100 + round(ZS[s] * 100), HZ)
    rast([g], CODE[s], SO)
rast([schoolplein.RAND], 103, HZ)
rast([schoolplein.RAND], CODE["plein"], SO)
rast(OEV, 90, HZ)
rast(OEV, 20, SO)
rast(W, 40, HZ)
rast(W, 21, SO)
GB = np.zeros((HY, HX), np.uint8)
rast([p.fp for p in PN], 1, GB)
KL_ = lambda g, l, lo=0.78, hi=1.25: tuple(
    np.clip(
        (lambda t: t / t.mean() * np.clip(t.mean(), lo, hi))(
            lin(kleur(g) if kleur(g) is not None else (0.4, 0.45, 0.3)) * 0.9 / TM[l]
        ),
        0.7,
        1.35,
    )
)
# echte kleur per stuk straat of stoep, zie wegfoto.py
WK = np.array(json.load(open(BRON + "/wegkleur.json")))
WKB = STRtree([Point(x, y) for x, y in WK[:, :2]])


def wegkleur(g, l, r):
    """tint waarmee materiaal l de kleur van de luchtfoto krijgt, of None als dit vlak niet gemeten is"""
    ix = WKB.query(g.buffer(0.1), predicate="contains")
    if not len(ix):
        return None
    k = WK[ix[np.argmin([shapely.distance(WKB.geometries[i], g.centroid) for i in ix])], 2:]
    # helderheid mag niet te ver van de rest af liggen, een enkel nat of overbelicht stuk valt anders op
    k = k * np.clip(k.mean(), 0.095, 0.185) / k.mean()
    return tuple(np.clip(k / np.array(TM[l]), 0.6, 1.95))


SW = straatwerk.Straatwerk(BK, LI)
if 1:
    nm = 0
    for s, g, l, t, z in T:
        z = ZS[s]
        r = hoek(g) if s in ("weg", "stoep", "fiets", "parkeer", "inrit", "plein") else 0.0
        if t is None:
            if s in ("weide",):
                k_ = np.array(KL_(g, l))
                t = tuple(1 + (k_ / max(k_[1], 0.1) - 1) * 0.12 + np.clip(k_.mean() - 1, -0.2, 0.2) * 0.35)
            elif s == "groen":
                t = (0.95, 1, 0.92)
            else:
                t = wegkleur(g, l, r) if s != "berm" and l not in ("gras", "asfalt_rood") else None
            if t is None:
                k_ = kleur(g)
                q = np.clip((k_.mean() if k_ is not None else 0.52) / 0.52, 0.80, 1.18)
                t = tuple(np.array(BT_.get(l, (1, 1, 1))) * q)
        # iets ruimer leggen, anders schemert de lucht door kieren tussen weg en fietspad
        leg(g.buffer(0.03, join_style=2) if s in ("weg", "fiets", "parkeer", "inrit", "plein") else g, z, l, t, r)
        if z > 0.02:
            for a, b, u, n, L_ in randen(g, 8.0):
                m = (a + b) / 2 + n * 0.3
                h = hs(HZ, *m) / 100.0 - 1
                c = hs(SO, *m)
                if s == "stoep" and c in (1, 2, 4, 7):  # trottoirband
                    zb = 0.085 if c != 7 else 0.05
                    A, B_ = (a[0], a[1]), (b[0], b[1])
                    i0, i1 = a - n * 0.13, b - n * 0.13
                    BK.quad(
                        ((*A, -0.02), (*B_, -0.02), (*B_, zb), (*A, zb)),
                        ((0, 0), (L_, 0), (L_, 0.1), (0, 0.1)),
                        LI["beton"],
                        (1.02, 1.02, 1.0),
                        n=(*n, 0),
                        ao=(0.75, 0.75, 1, 1),
                    )
                    BK.quad(
                        ((*A, zb), (*B_, zb), (*i1, zb), (*i0, zb)),
                        ((0, 0), (L_, 0), (L_, 0.13), (0, 0.13)),
                        LI["beton"],
                        (1.05, 1.05, 1.03),
                        n=(0, 0, 1),
                    )
                    if c == 1:
                        SW.goot(a, u, n, L_)
                elif h < z - 0.012 and c not in (20, 21):
                    BK.quad(
                        ((*a, h - 0.03), (*b, h - 0.03), (*b, z), (*a, z)),
                        ((0, 0), (L_, 0), (L_, 0.1), (0, 0.1)),
                        LI[l],
                        t,
                        n=(*n, 0),
                        ao=(0.7, 0.7, 0.9, 0.9),
                    )
        if s == "fiets":
            for a, b, u, n, L_ in randen(g, 2.0):  # onderbroken streep langs de fietsstrook
                if L_ < 0.5 or hs(SO, *((a + b) / 2 + n * 0.35)) != 1:
                    continue
                nm += 1
                if nm % 2:
                    q = lambda s_, o: (*(a + u * s_ + n * o), 0.012)
                    BK.quad(
                        (q(0, 0.05), q(min(L_, 1.2), 0.05), q(min(L_, 1.2), -0.05), q(0, -0.05)),
                        ((0, 0), (1, 0), (1, 0.1), (0, 0.1)),
                        LI["stuc"],
                        (1.05, 1.05, 1.05),
                        n=(0, 0, 1),
                    )
    # bij de kerk is de rijbaan een geheel, de twee strepen lopen er wel door
    for y0, y1 in ((13.94, 14.61), (16.99, 17.67)):
        a, b = np.array((-974.1, y0)), np.array((-898.2, y1))
        l = np.hypot(*(b - a))
        u = (b - a) / l
        n = np.array([u[1], -u[0]])
        for s_ in np.arange(0.8, l - 1.2, 4.0):
            q = [(*(a + u * (s_ + d_) + n * o), 0.012) for d_, o in ((0, 0.05), (1.2, 0.05), (1.2, -0.05), (0, -0.05))]
            BK.quad(q, ((0, 0), (1, 0), (1, 0.1), (0, 0.1)), LI["stuc"], (1.05, 1.05, 1.05), n=(0, 0, 1))
            nm += 1
    print("streepjes", nm)
    SW.putten([l for _, l in NW], lambda x, y: hs(SO, x, y) == 1 and not DEEL1.D1.contains(Point(x, y)))
    print("straatwerk", SW.n)
    schoolplein.leg(globals())
    # ---- water: bodemwand en oevers ----
    WU = unie(W)
    wt = shapely.prepare(WU)
    zo = lambda x, y: np.where(shapely.distance(WU, shapely.points(x, y)) < 0.12, -0.55, 0.04)
    for g in OEV:
        leg(g, zo, "weide", (0.86, 0.95, 0.72))
    for g in parts(WU):
        for a, b, u, n, L_ in randen(g, 8.0):
            m = (a + b) / 2 + n * 0.3
            c = hs(SO, *m)
            h = hs(HZ, *m) / 100.0 - 1
            if c == 21:
                continue
            if DEEL1.D1.contains(Point(m)):
                h = float(DEEL1.hoogte([m[0] - n[0] * 0.28], [m[1] - n[1] * 0.28])[0]) + 0.01
            elif c == 20:
                h = -0.5
            t = ("gras", (0.75, 0.8, 0.6)) if c in (10, 11, 12, 20) else ("aarde", (0.9, 0.9, 0.8))
            BK.quad(
                ((*b, -1.1), (*a, -1.1), (*a, h), (*b, h)),
                ((0, -1.1), (L_, -1.1), (L_, h), (0, h)),
                LI[t[0]],
                t[1],
                n=(*(-n), 0),
                ao=(0.5, 0.5, 0.95, 0.95),
            )
    DEEL1.oever(globals())
    # beschoeiing langs de wetering
    for (tp, pl), t, c in bgt["scheiding_lijn"]:
        if pl != "walbescherming" and tp != "walbescherming":
            continue
        for ln in ([c] if t == "LineString" else c):
            P_ = np.array(ln, float).reshape(-1, 2) / 100
            for a, b in zip(P_[:-1], P_[1:]):
                l = np.hypot(*(b - a))
                if l < 0.2 or DEEL1.D1.contains(Point((a + b) / 2)):
                    continue
                u = (b - a) / l
                n = np.array([u[1], -u[0]])
                BK.doos(
                    (*(a - n * 0.03), -1.0), u * l, n * 0.06, 0.72, LI["hout_schutting"], (0.62, 0.58, 0.5), ao=0.85
                )
                for s_ in np.arange(0, l, 1.6):
                    BK.doos(
                        (*(a + u * s_ - n * 0.07), -1.0),
                        u * 0.11,
                        n * 0.14,
                        0.80,
                        LI["hout_schutting"],
                        (0.55, 0.5, 0.44),
                        faces="tnesw",
                    )
# ---- bruggen ----
DK1 = [g for h, g in DEK if not (g.area > 1000)]
VIA = [g for h, g in DEK if g.area > 1000]
NBR = 0
B1 = [
    (f, geo(t, c), pl)
    for (f, fy, pl, h), t, c in bgt["wegdeel"]
    if h == 1 and f in ("inrit", "voetpad", "rijbaan lokale weg")
]
for g in DK1:
    if g.is_empty:
        continue
    leg(g, 0.055, "klinkers_grijs" if g.area > 14 else "beton", (1, 1, 1), hoek(g))
    rast([g], 106, HZ)
    rast([g], 30, SO)
    wit = (round(g.centroid.x) % 4) == 0
    col = WIT if wit else (0.075, 0.13, 0.105)
    q = g.minimum_rotated_rectangle
    R_ = np.array(q.exterior.coords)[:4]
    for a, b, u, n, L_ in randen(g, 40.0):
        BK.quad(
            ((*a, -0.34), (*b, -0.34), (*b, 0.055), (*a, 0.055)),
            ((0, 0), (L_, 0), (L_, 0.4), (0, 0.4)),
            LI["steen_oud"],
            (0.95, 0.95, 0.95),
            n=(*n, 0),
            ao=(0.6, 0.6, 1, 1),
        )
    # leuning langs de zijden boven water
    sd = [(R_[i], R_[(i + 1) % 4]) for i in range(4)]
    cc = np.array(g.centroid.coords[0])
    for a, b in sd:
        l = np.hypot(*(b - a))
        u = (b - a) / max(l, 1e-6)
        n = np.array([u[1], -u[0]])
        n = n if ((a + b) / 2 - cc) @ n > 0 else -n
        w = np.mean([hs(SO, *(a + u * s_ + n * 0.6)) in (20, 21) for s_ in np.linspace(0.3, max(l - 0.3, 0.4), 9)])
        if w < 0.5 or l < 1.5:
            continue
        NBR += 1
        m = max(1, round(l / 1.6))
        for i in range(m + 1):
            BK.doos((*(a + u * (l * i / m - 0.05) - n * 0.16), 0.05), u * 0.1, n * -0.1, 1.02, LI["stuc"], col)
        for z in (0.52, 0.98):
            BK.doos((*(a - n * 0.14), z), u * l, n * -0.06, 0.09 if z < 0.9 else 0.07, LI["stuc"], col, faces="tnswbe")
for f, g, pl in B1:
    g.intersects(DEEL1.D1) or leg(g, 0.075, "klinkers_rood" if f == "inrit" else "tegels", (1, 1, 1), hoek(g))
print("brugleuningen", NBR)
# ---- snelweg op dijklichaam met viaduct ----
SN = unie(SNEL)
V_ = unie(VIA)
vy0, vy1 = V_.bounds[1], V_.bounds[3]
ax = []
for y in np.arange(-640, 560, 8.0):
    l = SN.intersection(LineString([(-1500, y), (-900, y)]))
    if l.is_empty:
        continue
    a, b = l.bounds[0], l.bounds[2]
    ax.append((y, a, b))
ax = np.array(ax)
print("snelweg", ax[:3].round(), ax[-3:].round(), "viaduct y", vy0, vy1)
zA = lambda y: 1.2 + 4.6 * np.clip(1 - (np.abs(np.asarray(y, float) - 22) - 26) / 300, 0, 1) ** 1.4


def strook(y0, y1):
    Y_ = np.arange(y0, y1 + 0.1, 8.0) if y1 - y0 > 8 else np.array([y0, y1])
    Y_[-1] = y1
    f = lambda y: (np.interp(y, ax[:, 0], ax[:, 1]) - 1.5, np.interp(y, ax[:, 0], ax[:, 2]) + 1.5)
    for a, b in zip(Y_[:-1], Y_[1:]):
        (la, ra), (lb, rb), za, zb = f(a), f(b), float(zA(a)), float(zA(b))
        mw = 4.0
        k = BK.key(ra, a)
        Q = lambda p, uv, l, t: BK.quad(p, uv, LI[l], t, k=k)
        ma, mb = (la + ra) / 2, (lb + rb) / 2
        for x0a, x1a, x0b, x1b, l, t in (
            (la, ma - mw, lb, mb - mw, "asfalt", (0.9, 0.9, 0.92)),
            (ma - mw, ma + mw, mb - mw, mb + mw, "gras", (1, 1, 0.9)),
            (ma + mw, ra, mb + mw, rb, "asfalt", (0.9, 0.9, 0.92)),
        ):
            Q(
                ((x0a, a, za), (x1a, a, za), (x1b, b, zb), (x0b, b, zb)),
                ((x0a + 1100, a), (x1a + 1100, a), (x1b + 1100, b), (x0b + 1100, b)),
                l,
                t,
            )
        Q(
            ((ra + za * 2.1, a, 0.0), (rb + zb * 2.1, b, 0.0), (rb, b, zb), (ra, a, za)),
            ((a, 0), (b, 0), (b, zb * 2.3), (a, za * 2.3)),
            "gras",
            (0.95, 1, 0.85),
        )
        Q(
            ((lb - zb * 2.1, b, 0), (la - za * 2.1, a, 0), (la, a, za), (lb, b, zb)),
            ((b, 0), (a, 0), (a, za * 2.3), (b, zb * 2.3)),
            "gras",
            (0.95, 1, 0.85),
        )
        for x0, x1, o in ((ra - 0.6, rb - 0.6, 1), (la + 0.6, lb + 0.6, -1)):
            Q(
                (
                    ((x0, a, za + 0.45), (x1, b, zb + 0.45), (x1, b, zb + 0.78), (x0, a, za + 0.78))
                    if o > 0
                    else ((x1, b, zb + 0.45), (x0, a, za + 0.45), (x0, a, za + 0.78), (x1, b, zb + 0.78))
                ),
                ((a, 0), (b, 0), (b, 0.3), (a, 0.3)),
                "golfplaat",
                (1.3, 1.3, 1.3),
            )
        # geluidsscherm aan de dorpszijde
        if a < vy1 + 240:
            Q(
                ((ra + 0.4, a, za - 0.2), (rb + 0.4, b, zb - 0.2), (rb + 0.4, b, zb + 2.9), (ra + 0.4, a, za + 2.9)),
                ((a, 0), (b, 0), (b, 3.1), (a, 3.1)),
                "hout_schutting",
                (0.62, 0.52, 0.44),
            )
            Q(
                ((rb + 0.2, b, zb - 0.2), (ra + 0.2, a, za - 0.2), (ra + 0.2, a, za + 2.9), (rb + 0.2, b, zb + 2.9)),
                ((a, 0), (b, 0), (b, 3.1), (a, 3.1)),
                "hout_schutting",
                (0.62, 0.52, 0.44),
            )
            Q(
                ((ra + 0.2, a, za + 2.9), (ra + 0.4, a, za + 2.9), (rb + 0.4, b, zb + 2.9), (rb + 0.2, b, zb + 2.9)),
                ((0, 0), (0.2, 0), (0.2, 8), (0, 8)),
                "beton",
                (1, 1, 1),
            )


v0, v1 = vy0 + 1, vy1 - 1
strook(-640, v0)
strook(v1, 540)
la, ra = np.interp(22, ax[:, 0], ax[:, 1]) - 1.5, np.interp(22, ax[:, 0], ax[:, 2]) + 1.5
sl = (np.interp(v1, ax[:, 0], ax[:, 2]) - np.interp(v0, ax[:, 0], ax[:, 2])) / (v1 - v0)
zt = 5.8
D_ = np.array(
    [(la + (v0 - 22) * sl, v0), (ra + (v0 - 22) * sl, v0), (ra + (v1 - 22) * sl, v1), (la + (v1 - 22) * sl, v1)]
)
BK.quad(
    [(*q, zt) for q in D_], ((0, 0), (ra - la, 0), (ra - la, v1 - v0), (0, v1 - v0)), LI["asfalt"], (0.9, 0.9, 0.92)
)
BK.quad(
    [(*q, zt - 1.15) for q in D_[::-1]],
    ((0, 0), (ra - la, 0), (ra - la, v1 - v0), (0, v1 - v0)),
    LI["beton"],
    (0.85, 0.85, 0.84),
    ao=(0.5,) * 4,
)
for i in range(4):
    a, b = D_[i], D_[(i + 1) % 4]
    l = np.hypot(*(b - a))
    if i in (1, 3):
        BK.quad(
            ((*a, zt - 1.15), (*b, zt - 1.15), (*b, zt + 0.25), (*a, zt + 0.25)),
            ((0, 0), (l, 0), (l, 1.4), (0, 1.4)),
            LI["beton"],
            (1.05, 1.05, 1.03),
        )
        u_ = (b - a) / l
        n_ = np.array([u_[1], -u_[0]])
        m_ = int(l / 3.0)
        la_, ce_ = RAAM["band"]
        for j in range(m_):
            for sd in (1, -1):
                p0, p1 = (a + u_ * l * j / m_, a + u_ * l * (j + 1) / m_)
                p0, p1 = (p0, p1) if sd > 0 else (p1, p0)
                BK.quad(
                    ((*p0, zt + 0.25), (*p1, zt + 0.25), (*p1, zt + 2.5), (*p0, zt + 2.5)),
                    ((0, 0), (3, 0), (3, 2.25), (0, 2.25)),
                    la_,
                    (0.45, 0.62, 0.58),
                    n=(*(n_ * sd), 0),
                    par=(3, 2.25),
                    cel=ce_,
                )
    else:
        BK.quad(
            ((*b, -0.5), (*a, -0.5), (*a, zt - 1.1), (*b, zt - 1.1)),
            ((0, 0), (l, 0), (l, 5), (0, 5)),
            LI["beton"],
            (0.9, 0.9, 0.88),
            ao=(0.55, 0.55, 0.7, 0.7),
        )
PIJL = []
for y in ((v0 * 2 + v1) / 3, (v0 + 2 * v1) / 3):
    if hs(SO, (la + ra) / 2 + (y - 22) * sl, y) in (1, 4):
        y += 4
    for x in np.arange(la + 3, ra - 2, 5.5):
        xx = x + (y - 22) * sl
        if hs(SO, xx, y) in (1, 4, 21):
            continue
        BK.doos(
            (xx - 0.4, y - 0.4, -0.6),
            (0.8, 0),
            (0, 0.8),
            zt - 0.5,
            LI["stuc"],
            (0.10, 0.27, 0.60),
            faces="nesw",
            ao=0.75,
        )
        PIJL.append((xx, y))
# ---- Tolakkerweg ----
import tolweg

PIJL += tolweg.maak(globals())
# ---- spoor ----
for (f, *_), t, c in bgt["spoor"]:
    for ln in ([c] if t == "LineString" else c):
        P_ = np.array(ln, float).reshape(-1, 2) / 100
        ls = LineString(P_)
        leg(ls.buffer(1.7, cap_style=2), 0.12, "grind", (0.72, 0.68, 0.66))
        for o in (-0.75, 0.75):
            q = np.array(ls.offset_curve(o).coords)
            for a, b in zip(q[:-1], q[1:]):
                l = np.hypot(*(b - a))
                if l > 0.1:
                    u = (b - a) / l
                    n = np.array([u[1], -u[0]])
                    BK.doos(
                        (*(a - n * 0.035), 0.2), u * l, n * 0.07, 0.13, LI["golfplaat"], (0.8, 0.62, 0.5), faces="tns"
                    )
        for s_ in np.arange(0, ls.length, 0.65):
            a = np.array(ls.interpolate(s_).coords[0])
            b = np.array(ls.interpolate(min(s_ + 0.2, ls.length)).coords[0])
            u = (b - a) / max(np.hypot(*(b - a)), 1e-6)
            n = np.array([u[1], -u[0]])
            BK.doos((*(a - n * 1.25), 0.1), n * 2.5, u * 0.25, 0.1, LI["beton"], (0.9, 0.9, 0.88), faces="tns")
# ---- buitengebied uit TOP10NL ----
BIN = unie([g for s, g, l, t, z in T] + ERF + W + OEV + SNEL + [p.fp.buffer(0.3) for p in PN] + DK1 + VIA, 0.02)
BU = box(BX, BY, BX + NBX * S, BY + NBY * S)
LT = {
    "grasland": ("weide", (1, 1, 1)),
    "bos: loofbos": ("aarde", (0.8, 0.86, 0.62)),
    "bos: gemengd bos": ("aarde", (0.8, 0.86, 0.62)),
    "bos: naaldbos": ("aarde", (0.8, 0.86, 0.62)),
    "akkerland": ("aarde", (1.1, 1.05, 0.95)),
    "fruitkwekerij": ("weide", (1, 1, 1)),
    "boomkwekerij": ("weide", (1, 1, 1)),
}
TE = [(x[0][0], geo(x[1], x[2])) for x in D["top"]["terrein_vlak"]]
BOS2 = []
print(collections.Counter(a for a, b in TE))
for a, g in TE:
    g = g.intersection(BU).difference(BIN).difference(schoolplein.RAND)
    if g.is_empty:
        continue
    l, t = LT.get(a, ("weide", (1, 1, 1)) if "bos" not in a else ("aarde", (0.8, 0.86, 0.62)))
    leg(g, 0.02, l, t)
    if "bos" in a:
        BOS2.append(g)
# voetstrook om de gebouwen heen, tegen kieren
for p in PN:
    if DEEL1.DAK.buffer(1).contains(p.fp):
        continue
    k = KEYS[p.i]
    q = p.fp.buffer(0.45, join_style=2, quad_segs=1)
    for w in parts(q):
        P_, I = earcut(rings(w))
        BK.poly(
            np.c_[P_, np.full(len(P_), 0.015)],
            I,
            (0, 0, 1),
            P_ - [BX + (k[0] + 0.5) * S, BY + (k[1] + 0.5) * S],
            LI["tegels"],
            (0.8, 0.8, 0.78),
            np.full(len(P_), 0.8),
            k=k,
        )
if __name__ == "__main__":
    BK.schrijf(B + "dorp")
