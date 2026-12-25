"""Kavels, tuinen, heggen, schuttingen, opritten; verzamelt ook struiken, tuinbomen en auto's op de oprit."""

import sportpark
import volkstuin
import werf
from bodem import *

GAZON = []
_leg = leg


def leg(g, z, laag, *a, **k):
    if laag == "gras" and not g.is_empty:
        GAZON.append(g)
    return _leg(g, z, laag, *a, **k)


STRUIK = []
BOOM = []
AUTO = []
HAAG = []
POT = []  # (x,y,...) ; HAAG: x0,y0,x1,y1,h,dikte,soort
COL = np.zeros((HY, HX), np.uint8)
rng = np.random.default_rng(11)


def lijn(R, a, b, d_, v=1):
    cv2.line(
        R,
        tuple(int(round(((q - o) / RH - 0.5) * 16)) for q, o in ((a[0], HX0), (a[1], HY0))),
        tuple(int(round(((q - o) / RH - 0.5) * 16)) for q, o in ((b[0], HX0), (b[1], HY0))),
        v,
        max(1, int(round(d_ / RH))),
        shift=4,
    )


ERU = unie(ERF, 0.02)
ERP = parts(ERU)
ERT = STRtree(ERP)
HS = [p for p in PN if p.opp > 38 and p.s not in ("schuur", "tank", "kas, warenhuis")]
HT = STRtree([Point(p.fp.representative_point()) for p in HS])


def eru(g):
    j = ERT.query(g)
    return unary_union([ERP[k].intersection(g) for k in j]) if len(j) else Polygon()


KAV = []
for t, c in D["perceel"]:
    for g in parts(geo(t, c), 12):
        if g.intersection(box(X0 - 20, Y0 - 20, X1 + 20, Y1 + 20)).is_empty:
            continue
        hh = [HS[k] for k in HT.query(g, predicate="intersects")]
        if len(hh) < 2:
            KAV.append((g, hh[0] if hh else None))
            continue
        P_ = []
        own = []
        for p in hh:
            l = (
                p.fp.buffer(-0.12).exterior
                if not p.fp.buffer(-0.12).is_empty and p.fp.buffer(-0.12).geom_type == "Polygon"
                else p.fp.exterior
            )
            for s_ in np.arange(0, l.length, 2.2):
                q = l.interpolate(s_)
                P_.append((q.x, q.y))
                own.append(p)
        vo = shapely.voronoi_polygons(shapely.MultiPoint(P_), extend_to=g.envelope.buffer(20))
        T_ = STRtree(list(vo.geoms))
        ce = {}
        ix = T_.query(shapely.points(P_), predicate="intersects")
        for i, j in zip(*ix):
            ce.setdefault(id(own[i]), (own[i], []))[1].append(vo.geoms[j])
        for p, cs in ce.values():
            for w in parts(unary_union(cs).intersection(g), 6):
                KAV.append((w, p))
print("kavels", len(KAV), "met huis", sum(p is not None for g, p in KAV))
KV = np.zeros((HY, HX), np.int32)
for i, (g, p) in enumerate(KAV):
    for q in parts(g):
        cv2.fillPoly(
            KV,
            [
                (
                    np.stack(
                        [
                            (np.array(q.exterior.coords)[:, 0] - HX0) / RH - 0.5,
                            (np.array(q.exterior.coords)[:, 1] - HY0) / RH - 0.5,
                        ],
                        1,
                    )
                    * 16
                )
                .round()
                .astype(np.int32)
            ],
            i + 1,
            shift=4,
        )
groen = lambda g: (lambda c: 0 if c is None else 2 * c[1] - c[0] - c[2])(kleur(g))
FR = np.zeros((len(KAV) + 1, 3))
FR[:, 2] = 1e9
for i, (g, p) in enumerate(KAV):
    if p is not None:
        v = np.array(p.fp.exterior.coords)[:, :2] @ p.front
        FR[i + 1] = (*p.front, v.max() - 1.0)


def zone(i, x, y):
    return x * FR[i, 0] + y * FR[i, 1] > FR[i, 2]


OPENBAAR = ("eigen", "flat", "groot", "winkel", "kerk", "zaal", "woon")
GS = {}
for i, (g, p) in enumerate(KAV):
    if p is None:
        r = np.random.default_rng(i)
        GS[i] = (r, "geen", "schutting" if r.random() < 0.5 else "haag", 0.8, (1, 1, 1), (1, 1, 1))
        continue
    r = np.random.default_rng(i + 999)
    gr_ = np.random.default_rng(p.g + 5)
    z = gr_ if r.random() < 0.6 and p.gn > 1 else r
    q = z.random()
    boer = p.c[1] > -10
    laag = (
        ("haag" if q < 0.5 else "muur" if q < 0.58 else "hek" if q < 0.66 else "geen")
        if not boer
        else ("haag" if q < 0.62 else "hek" if q < 0.72 else "geen")
    )
    h = float(z.choice([0.55, 0.75, 0.95, 1.1]))
    q = z.random()
    hoog = "schutting" if q < 0.6 else "haag"
    if getattr(p, "rc", None) is F_los:  # losse huizen aan de Dorpsweg: heg of hek, geen schutting langs de weg
        hoog = "haag" if q < 0.75 else "hek"
    if p.s in OPENBAAR:  # rond scholen, kerken en flats staan geen schuttingen
        hoog = "haag" if q < 0.55 else "geen"
    sk = ((0.92, 0.86, 0.78), (0.62, 0.56, 0.5), (0.75, 0.78, 0.74), (0.5, 0.55, 0.47), (1.05, 0.95, 0.8))[
        int(z.random() * 5)
    ]
    hk = ((1, 1, 1), (0.85, 0.95, 0.8), (1.12, 1.1, 0.72), (1.15, 0.78, 0.62), (0.72, 0.86, 0.75))[
        z.choice(5, p=[0.4, 0.22, 0.16, 0.1, 0.12])
    ]
    GS[i] = (r, laag, hoog, h, sk, hk)


# ---- heg, schutting, muurtje ----
def haag(a, b, h, d_, t):
    l = np.hypot(*(b - a))
    u = (b - a) / l
    n = np.array([u[1], -u[0]])
    m = max(1, int(l // 4.5))
    for j in range(m):
        s0, s1 = l * j / m, l * (j + 1) / m
        dh = rng.uniform(-0.05, 0.05) if m > 1 else 0
        f = "tns" + ("w" if j == 0 else "") + ("e" if j == m - 1 else "")
        BK.doos((*(a + u * s0 - n * d_ / 2), -0.02), u * (s1 - s0), n * d_, h + dh, LI["haag"], t, faces=f, ao=0.92)
    HAAG.append((*a, *b, h, d_, *t))
    lijn(COL, a, b, d_)


DEEL1.hagen(globals())


def klimop():
    """de lage strook klimop en struikjes tussen fietspad en voetpad aan de zuidkant van de Dorpsweg"""
    weg = unary_union(STRATEN["Dorpsweg"])
    n = 0
    for e in T:
        if e[0] != "groen" or e[2] != "gras" or e[1].area > 130:
            continue
        c = e[1].representative_point()
        if not -900 < c.x < 520:
            continue
        q = weg.interpolate(weg.project(c))
        if q.distance(c) < 8 and c.y < q.y:
            for w in parts(e[1].buffer(-0.22), 3):
                if not w.intersects(DEEL1.D1):
                    n += DEEL1.haagvlak(globals(), w, 0.40, 0.44, (0.86, 0.94, 0.80), False)
    print("klimop langs de Dorpsweg", n)


klimop()


def plantenbak(g, h=0.46):
    """verhoogd plantvak met een roestbruine rand, zoals op het Maertensplein"""
    roest = VF(0.205, 0.068, 0.030)
    leg(g.buffer(-0.05), h - 0.05, "tuin")
    for a, b, u, n, l in randen(g, 8.0):
        BK.quad(
            ((*a, 0), (*b, 0), (*b, h), (*a, h)),
            ((0, 0), (l, 0), (l, h), (0, h)),
            LI["verf"],
            roest,
            n=(*n, 0),
            ao=(0.7, 0.7, 1, 1),
        )
        i0, i1 = a - n * 0.07, b - n * 0.07
        BK.quad(
            ((*a, h), (*b, h), (*i1, h), (*i0, h)),
            ((0, 0), (l, 0), (l, 0.07), (0, 0.07)),
            LI["verf"],
            roest,
            n=(0, 0, 1),
        )
    rast([g], 1, COL)
    a, b, c, d = g.bounds
    r = np.random.default_rng(int(g.area * 10))
    for _ in range(int(g.area * 1.6)):
        q = Point(r.uniform(a, c), r.uniform(b, d))
        if g.buffer(-0.45).contains(q):
            STRUIK.append((q.x, q.y, r.uniform(0.9, 1.35), int(r.integers(0, 8))))


for e in T:
    if e[0] == "heester" and e[1].area < 60 and box(-590, -292, -560, -255).contains(e[1].centroid):
        plantenbak(e[1])


def schutting(a, b, h, t, straat):
    l = np.hypot(*(b - a))
    u = (b - a) / l
    n = np.array([u[1], -u[0]])
    BK.doos((*(a - n * 0.03), 0.02), u * l, n * 0.06, h, LI["hout_schutting"], t, faces="ns")
    BK.doos(
        (*(a - n * 0.06), h + 0.02), u * l, n * 0.12, 0.05, LI["hout_schutting"], tuple(np.array(t) * 0.8), faces="tns"
    )
    if straat:
        for s_ in np.arange(0, l + 0.05, 1.85):
            BK.doos(
                (*(a + u * min(s_, l - 0.05) - n * 0.055), 0),
                u * 0.11,
                n * 0.11,
                h + 0.1,
                LI["beton"],
                (1, 1, 1),
                faces="tns",
            )
    BK.quad(
        ((*(a - n * 0.04), 0), (*(b - n * 0.04), 0), (*(b - n * 0.04), 0.25), (*(a - n * 0.04), 0.25)),
        ((0, 0), (l, 0), (l, 0.25), (0, 0.25)),
        LI["beton"],
        (0.95, 0.95, 0.95),
        n=(*(-n), 0),
    )
    BK.quad(
        ((*(b + n * 0.04), 0), (*(a + n * 0.04), 0), (*(a + n * 0.04), 0.25), (*(b + n * 0.04), 0.25)),
        ((0, 0), (l, 0), (l, 0.25), (0, 0.25)),
        LI["beton"],
        (0.95, 0.95, 0.95),
        n=(*n, 0),
    )
    lijn(COL, a, b, 0.25)


def muurtje(a, b, h, la, t):
    l = np.hypot(*(b - a))
    u = (b - a) / l
    n = np.array([u[1], -u[0]])
    BK.doos((*(a - n * 0.1), -0.02), u * l, n * 0.2, h, LI[la], t, faces="nsew")
    BK.doos((*(a - n * 0.13), h - 0.02), u * l, n * 0.26, 0.06, LI["beton"], (0.85, 0.84, 0.82), faces="tnsew")
    lijn(COL, a, b, 0.25)


def hekje(a, b, h, c):
    l = np.hypot(*(b - a))
    u = (b - a) / l
    n = np.array([u[1], -u[0]])
    for z in (0.18, h - 0.12):
        BK.doos((*(a - n * 0.02), z), u * l, n * 0.04, 0.06, LI["stuc"], c, faces="tns")
    for s_ in np.arange(0, l, 0.17):
        p0 = a + u * s_
        BK.quad(
            ((*p0, 0.05), (*(p0 + u * 0.07), 0.05), (*(p0 + u * 0.07), h), (*p0, h)),
            ((0, 0), (0.07, 0), (0.07, h), (0, h)),
            LI["stuc"],
            c,
            n=(*n, 0),
        )
        BK.quad(
            ((*(p0 + u * 0.07), 0.05), (*p0, 0.05), (*p0, h), (*(p0 + u * 0.07), h)),
            ((0, 0), (0.07, 0), (0.07, h), (0, h)),
            LI["stuc"],
            c,
            n=(*(-n), 0),
        )
    lijn(COL, a, b, 0.25)


# ---- wat er op de luchtfoto in de tuin ligt, zie wegfoto.py ----
FG = cv2.imread(BRON + "/tuingroen.png", 0)
FK = lin(cv2.imread(BRON + "/tuinkleur.png")[..., ::-1] / 255.0)
FK_VOL = cv2.imread(BRON + "/tuinkleur.png").max(2) > 0


def gazon(g):
    """het groene deel van een tuin, als vlak"""
    if g.is_empty or g.area < 3:
        return Polygon()
    a, b, c, d_ = g.bounds
    i0, j0 = max(0, int((a - X0) / RES) - 1), max(0, int((b - Y0) / RES) - 1)
    m = FG[j0 : int((d_ - Y0) / RES) + 3, i0 : int((c - X0) / RES) + 3]
    if not m.size or not m.any():
        return Polygon()
    R_, _ = cv2.findContours((m > 0).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    P_ = [
        Polygon(q[:, 0] * RES + (X0 + (i0 + 0.5) * RES, Y0 + (j0 + 0.5) * RES)).buffer(0.25) for q in R_ if len(q) > 5
    ]
    v = unary_union(P_).simplify(0.35).intersection(g) if P_ else Polygon()
    return unary_union(parts(v, 2.5)) if parts(v, 2.5) else Polygon()


def bestrating(g):
    """(materiaal, tint, kaal) van het deel zonder groen; kaal = donkere aarde of struiken zonder blad"""
    a, b, c, d_ = g.bounds
    xx, yy = np.meshgrid(np.arange(a + 0.5, c, 1.5), np.arange(b + 0.5, d_, 1.5))
    k = shapely.contains_xy(g, xx, yy)
    i, j = ((xx[k] - X0) / 2).astype(int), ((yy[k] - Y0) / 2).astype(int)
    q = (i >= 0) & (j >= 0) & (i < FK.shape[1]) & (j < FK.shape[0])
    i, j = i[q], j[q]
    P_ = FK[j, i][FK_VOL[j, i]] if len(i) else np.zeros((0, 3))
    if len(P_) < 2:
        return "tegels", (1, 1, 1), False
    l = P_.mean(1)
    k = P_[l >= np.quantile(l, 0.5)].mean(0)
    k = (k - (0, 0, 0.03)) * (0.42, 0.435, 0.50)  # zelfde ijking als de straten
    m = k.mean()
    laag = (
        "klinkers_rood" if k[0] > 1.32 * k[2] else "grind" if m > 0.20 else "tegels" if m > 0.10 else "klinkers_grijs"
    )
    if laag != "klinkers_rood" and g.area > 260 and g.buffer(-4.5).area > 50:  # breed erf: grind of betonplaten
        laag = "grind" if m > 0.135 else "beton"
    k = k * np.clip(m, 0.115, 0.24) / max(m, 1e-3)
    return laag, steentint(k, laag), m < 0.062


KROON = [
    Point(x, y).buffer(max(2.6, 1.25 * r_), 3) for x, y, h, r_ in json.load(open(BRON + "/bomen.json"))["los"] if h > 5
]
KRT = STRtree(KROON)


def bosgrond(g):
    """het deel onder aaneengesloten hoge bomen; bruin blad lijkt op de foto anders op klinkers"""
    k = KRT.query(g, predicate="intersects")
    if len(k) < 4:
        return Polygon()
    v = unary_union([KROON[j] for j in k]).buffer(2.2, 2).buffer(-3.4, 2).buffer(1.2, 2)  # gaten dicht, losse bomen weg
    v = parts(v.simplify(0.4).intersection(g), 90)
    return unary_union(v) if v else Polygon()


rb = np.random.default_rng(31)


def leg_tuin(g, rot):
    """gras waar het op de foto groen is, bestrating in de echte kleur waar niet"""
    G_ = gazon(g)
    rest = g.difference(G_) if not G_.is_empty else g
    if not G_.is_empty:
        leg(G_, ERFZ, "gras", (1, 1, 0.95))
    B_ = bosgrond(rest) if rest.area > 90 else Polygon()
    if not B_.is_empty:
        over = parts(rest.difference(B_))  # smalle stukken tussen de bomen horen er ook bij
        B_ = unary_union([B_] + [q for q in over if q.area < 70 or q.buffer(-1.6).is_empty])
        leg(B_, ERFZ, "aarde", (0.62, 0.60, 0.47), rot)
        rast(parts(B_), CODE["bos"], SO)
        BOS.extend(parts(B_, 30))
        a, b, c, d_ = B_.bounds
        P_ = rb.uniform((a, b), (c, d_), (int((c - a) * (d_ - b) / 13), 2))
        for x, y in P_[shapely.contains_xy(B_.buffer(-0.6), P_[:, 0], P_[:, 1])]:  # varens en jonge struiken
            STRUIK.append((x, y, rb.uniform(0.35, 1.3), int(rb.choice([0, 1, 2]))))
        rest = rest.difference(B_)
    if rest.area > 0.5:
        laag, tint, _ = bestrating(rest)
        leg(rest, ERFZ, laag, tint, rot)
    return G_


# ---- wat er langs een erfgrens staat, zie hoogte.py ----
EH = cv2.imread(BRON + "/erfhoogte.png", 0)


def afscheiding(S_, n):
    """per punt van een erfgrens (soort, hoogte, breedte); soort 0 = open, 1 = laag, 2 = hoog, 3 = niet te zien"""
    k = lambda P_: EH[
        np.clip(((P_[:, 1] - Y0) / RES).astype(int), 0, EH.shape[0] - 1),
        np.clip(((P_[:, 0] - X0) / RES).astype(int), 0, EH.shape[1] - 1),
    ]
    Z = np.stack([k(S_ + n * o) for o in np.arange(-1.25, 1.3, 0.25)]).astype(float) / 10
    dicht = (Z[4:7] > 25).any(0)
    h = np.where(Z > 25, 0, Z)[3:8].max(0)
    m = len(h)
    glad = np.array([np.median(h[max(0, i - 2) : i + 3]) for i in range(m)])
    br = (np.where(Z > 25, 0, Z) > glad * 0.5).sum(0) * 0.25
    br = np.array([np.median(br[max(0, i - 2) : i + 3]) for i in range(m)])
    # onder een boom of naast een schuurtje is de afscheiding zelf niet te zien
    s = np.select([dicht | (glad > 2.7), glad < 0.4, glad < 1.4], [3, 0, 1], 2)
    # per stuk van een meter of drie wat er het meest staat, anders worden het losse plukjes
    d_ = max(1, round(m / 6))
    for q in np.array_split(np.arange(m), d_):
        s[q] = np.bincount(s[q], minlength=4).argmax()
    return s, glad, br


# ---- per kavel ----
PADEN = []  # looppad en oprit per huis; ding.py houdt de bomen er vanaf
nd = dict(haag=0.0, schutting=0.0, muur=0.0, hek=0.0)
for i, (g, p) in enumerate(KAV):
    r, laag, hoog, hh, sk, hk = GS[i]
    e = eru(g)
    if e.is_empty or e.area < 1.5:
        continue
    groot = g.area > 1500
    pad = opr = None
    if p is None:
        if e.intersects(volkstuin.OMTREK):  # om de volkstuinen heen loopt een breed graspad
            leg(e.difference(volkstuin.OMTREK), ERFZ, "gras", (1, 1, 0.95))
        else:
            leg_tuin(e, hoek(e))
    else:
        f = p.front
        u = np.array([-f[1], f[0]])
        c = p.c
        d1 = FR[i + 1, 2]
        o = f * (d1)
        R_ = lambda a, b, w0, w1: (
            Polygon([f * a + u * w0, f * a + u * w1, f * b + u * w1, f * b + u * w0]) if True else 0
        )
        cu = c @ u
        V = Polygon(
            [
                f * d1 + u * (cu - 400),
                f * d1 + u * (cu + 400),
                f * (d1 + 400) + u * (cu + 400),
                f * (d1 + 400) + u * (cu - 400),
            ]
        )
        vo = e.intersection(V)
        ac = e.difference(V)
        if p.deur is not None:
            dp = np.array(p.deur[0][:2])
            dn = p.deur[1]
            l = LineString([dp - dn * 0.8, dp + dn * 40]).intersection(vo)
            ps = [
                x
                for x in (l.geoms if hasattr(l, "geoms") else [l])
                if x.geom_type == "LineString" and x.distance(Point(dp)) < 1.5
            ]
            if ps:
                pad = ps[0].buffer(0.62 if not groot else 1.1, cap_style=2).intersection(vo)
        # oprit naast het huis
        xs = np.array(p.fp.exterior.coords)[:, :2] @ u
        s0, s1 = xs.min(), xs.max()
        best = None
        if p.gn <= 2 and p.s == "huis" and (vo.area > 25):
            for a, b in ((s0 - 3.6, s0 - 0.4), (s1 + 0.4, s1 + 3.6)):
                st = Polygon(
                    [f * (d1 - 9) + u * a, f * (d1 - 9) + u * b, f * (d1 + 45) + u * b, f * (d1 + 45) + u * a]
                ).intersection(e)
                v = st.area
                if v > 38 and (best is None or v > best[0]) and st.intersection(V).area > 8:
                    best = (v, st, (a + b) / 2)
        gar = None
        if best is not None and r.random() < 0.86:
            st = [x for x in parts(best[1], 10)]
            st = max(st, key=lambda x: x.area) if st else None
            if st is not None:
                opr = st
                if r.random() < 0.62:
                    q = f * (d1 + r.uniform(-1.0, 1.5)) + u * best[2]
                    if opr.buffer(-0.7).contains(Point(q)):
                        AUTO.append((*q, math.atan2(f[1], f[0]) + (math.pi if r.random() < 0.6 else 0), 1))
        hard = [x for x in (pad, opr) if x is not None and not x.is_empty]
        PADEN += hard
        HU = unary_union(hard) if hard else Polygon()
        r.random()  # houdt de loting hierna gelijk
        km, kt, _ = bestrating(opr if opr is not None else vo if not vo.is_empty else e)
        if opr is not None:
            leg(opr, ERFZ + 0.004, km, kt, math.atan2(f[1], f[0]))
        if pad is not None:
            leg(
                pad.difference(opr) if opr is not None else pad,
                ERFZ + 0.004,
                "tegels" if km == "grind" else km,
                (1, 1, 1) if km == "grind" else kt,
                math.atan2(f[1], f[0]),
            )
        vr = vo.difference(HU) if hard else vo
        if vr.area > 1:
            q = r.random()
            gz_ = gazon(vr)
            sl, stint, kaal = bestrating(vr)
            # veel groen is gazon, donker en kaal is een border, de rest is betegeld
            st = "gras" if gz_.area > 0.35 * vr.area or groot else "tuin" if kaal or (gz_.area > 0.1 * vr.area) else sl
            ring = (
                vr.difference(unary_union([vo, p.fp.buffer(1.2)]).buffer(-0.75))
                if st != "tuin" and vr.area > 9
                else Polygon()
            )
            bin_ = vr.difference(ring)
            if not ring.is_empty:
                leg(ring, ERFZ + 0.02, "tuin", (1, 1, 1))
            leg(bin_, ERFZ, st, stint if st == sl else (1, 1, 1), hoek(vo))
            # struiken in de borders
            sm = vo.buffer(-0.48)
            for w in parts(sm, 2):
                L_ = w.exterior.length
                s_ = r.uniform(0, 1)
                while s_ < L_:
                    q = w.exterior.interpolate(s_)
                    s_ += r.uniform(0.8, 1.7)
                    if (
                        r.random() < (0.62 if st != "tuin" else 0.8)
                        and q.distance(p.fp) > 0.75
                        and (not hard or HU.distance(q) > 0.35)
                    ):
                        STRUIK.append(
                            (
                                q.x,
                                q.y,
                                (
                                    r.uniform(0.4, 1.1)
                                    if r.random() < 0.72 or q.distance(p.fp) < 1.6
                                    else r.uniform(1.2, 2.3)
                                ),
                                int(r.integers(0, 8)),
                            )
                        )
            if st == "tuin":
                a, b, c_, d_ = vr.bounds
                for _ in range(int(vr.area / 2.2)):
                    q = Point(r.uniform(a, c_), r.uniform(b, d_))
                    if vr.contains(q) and q.distance(p.fp) > 0.6:
                        STRUIK.append((q.x, q.y, r.uniform(0.25, 0.8), int(r.integers(0, 8))))
        if ac.area > 1:
            acr = ac.difference(opr) if opr is not None else ac
            if acr.area > 500:
                leg_tuin(acr, hoek(acr))
            else:
                b_ = np.array(p.fp.exterior.coords)[:, :2] @ f
                tr = acr.intersection(
                    Polygon(
                        [
                            f * (b_.min() - 3.2) + u * (cu - 60),
                            f * (b_.min() - 3.2) + u * (cu + 60),
                            f * (d1 + 2) + u * (cu + 60),
                            f * (d1 + 2) + u * (cu - 60),
                        ]
                    )
                )
                re = acr.difference(tr)
                sl, stint, _ = bestrating(tr if not tr.is_empty else acr)
                leg(tr, ERFZ, sl, stint, hoek(tr))
                leg_tuin(re, hoek(re))
                for _ in range(int(re.area / 22)):
                    a, b, c2, d2 = re.bounds
                    q = Point(r.uniform(a, c2), r.uniform(b, d2))
                    if re.contains(q):
                        STRUIK.append((q.x, q.y, r.uniform(0.6, 1.5), int(r.integers(0, 8))))
    # ---- omheining ----
    for q in parts(g):
        X_ = np.array(shapely.geometry.polygon.orient(q).simplify(0.06).exterior.coords)[:, :2]
        for a, b in zip(X_[:-1], X_[1:]):
            l = np.hypot(*(b - a))
            if l < 0.7:
                continue
            u_ = (b - a) / l
            n = np.array([u_[1], -u_[0]])
            m = max(2, int(l / 0.5))
            s_ = (np.arange(m) + 0.5) * l / m
            S_ = a + u_ * s_[:, None]
            O = S_ + n * 0.45
            I_ = S_ - n * 0.4
            no_ = hs(KV, O[:, 0], O[:, 1])
            so = hs(SO, O[:, 0], O[:, 1])
            si = hs(SO, I_[:, 0], I_[:, 1])
            gb = (hs(GB, O[:, 0], O[:, 1]) > 0) | (hs(GB, S_[:, 0], S_[:, 1]) > 0) | (hs(GB, I_[:, 0], I_[:, 1]) > 0)
            pub = np.isin(so, (1, 2, 3, 4, 5, 7, 10, 11, 12, 13, 14)) & ~gb & (si == 8)
            tus = (so == 8) & (si == 8) & (no_ != i + 1) & ~gb & ((i + 1 < no_) | (no_ == 0))
            vz = zone(i + 1, S_[:, 0], S_[:, 1]) | np.where(
                no_ > 0, S_[:, 0] * FR[no_, 0] + S_[:, 1] * FR[no_, 1] > FR[no_, 2], False
            )
            ty = np.where(pub, np.where(vz, 1, 2), np.where(tus, np.where(vz, 3, 4), 0))
            if groot:
                ty = np.where((ty == 2) & (so == 12), 5, ty)
            if p is None:
                ty = np.where(ty == 2, 0, ty)
            for h_ in hard if p is not None else ():
                ty = np.where((ty == 1) & (shapely.distance(h_, shapely.points(S_)) < 0.35), 0, ty)
            es, eh, eb = afscheiding(S_, n)
            j = 0
            while j < m:
                k = j
                while k + 1 < m and ty[k + 1] == ty[j] and es[k + 1] == es[j]:
                    k += 1
                t = ty[j]
                A = a + u_ * (l * j / m)
                B_ = a + u_ * (l * (k + 1) / m)
                le = l * (k + 1 - j) / m
                wat, hm, bm = es[j], float(np.median(eh[j : k + 1])), float(np.median(eb[j : k + 1]))
                j = k + 1
                if t == 0 or le < 0.8:
                    continue
                w = "geen"
                eigen = t == 1 and p is not None and (getattr(p, "o", None) or {}).get("tuinmuur")
                if eigen:
                    w = "muur"
                elif t in (1, 3):
                    w = laag if t == 1 or r.random() < 0.7 else "geen"
                elif t in (2, 4):
                    w = hoog if not groot or r.random() < 0.45 else ("haag" if r.random() < 0.5 else "geen")
                elif t == 5:
                    w = "haag" if r.random() < 0.3 else "geen"
                if not eigen and wat == 0:
                    if t in (1, 3) or groot:
                        continue  # gemeten: hier staat niets
                    w = "schutting" if hoog == "haag" else hoog  # een dunne schutting mist de laser vaak, een heg niet
                if not eigen and wat == 1:  # iets laags: breed is een heg, smal een hekje of muurtje
                    w = "haag" if bm > 0.9 or laag == "geen" else laag
                elif not eigen and wat == 2:
                    w = "haag" if bm > 1.4 else "schutting" if bm < 0.8 and hm < 2.2 else hoog
                if w == "geen":
                    continue
                laag_ = t in (1, 3) if wat == 3 or eigen else wat == 1
                hoogte = hh if wat == 3 or eigen else hm
                if w == "haag":
                    d_ = 0.42 if laag_ else 0.6
                    sh = n * (d_ / 2 + 0.03) if t != 3 and t != 4 else 0
                    hg = r.uniform(0.8, 1.2) if p is not None and p.s in OPENBAAR else r.uniform(1.6, 2.05)
                    if wat == 2 and not eigen:
                        hg = min(max(hm, 1.5), 2.4)
                    haag(A - sh, B_ - sh, max(hoogte, 0.45) if laag_ else hg, d_, hk)
                elif w == "schutting":
                    schutting(A - n * 0.05, B_ - n * 0.05, 1.78, sk, t == 2)
                elif w == "muur":
                    m_ = ("steen_oud", (0.30, 0.46, 0.62)) if eigen else (p.st.steen, p.st.t)
                    muurtje(A - n * 0.12, B_ - n * 0.12, 0.45, *m_)
                elif w == "hek":
                    hekje(A - n * 0.05, B_ - n * 0.05, 0.85, WIT if hh > 0.8 else (0.12, 0.13, 0.13))
                nd[w] += le
print({k: round(v) for k, v in nd.items()}, "struiken", len(STRUIK), "auto", len(AUTO))
# ---- openbare heggen en hekken ----
for (pl,), t, c in bgt["vegetatieobject_vlak"]:
    g = geo(t, c)
    for q in parts(g, 0.5):
        h = 1.1
        leg(q, h, "haag", (0.95, 1, 0.9))
        rast([q], 1, COL)
        R_ = np.array(q.minimum_rotated_rectangle.exterior.coords)[:4]
        (
            HAAG.append(
                (*((R_[0] + R_[3]) / 2), *((R_[1] + R_[2]) / 2), h, min(np.hypot(*(R_[0] - R_[3])), 1.0), 0.95, 1, 0.9)
            )
            if np.hypot(*(R_[0] - R_[1])) > np.hypot(*(R_[0] - R_[3]))
            else 0
        )
        for a, b, u, n, l in randen(q, 8.0):
            BK.quad(
                ((*a, 0), (*b, 0), (*b, h), (*a, h)),
                ((0, 0), (l, 0), (l, h), (0, h)),
                LI["haag"],
                (0.95, 1, 0.9),
                n=(*n, 0),
                ao=(0.7, 0.7, 1, 1),
            )
for (tp, pl), t, c in bgt["scheiding_lijn"]:
    tp = tp if tp in ("hek", "muur") else pl
    if tp not in ("hek", "muur"):
        continue
    for ln in ([c] if t == "LineString" else c):
        P_ = np.array(ln, float).reshape(-1, 2) / 100
        if P_[:, 0].max() < -1040 and tp != "hek":
            continue
        for a, b in zip(P_[:-1], P_[1:]):
            l = np.hypot(*(b - a))
            if l < 0.4:
                continue
            u = (b - a) / l
            n = np.array([u[1], -u[0]])
            if tp == "muur":
                muurtje(a, b, 0.9, "steen_oud", (1, 1, 1))
            else:
                for z in (0.45, 0.85, 1.18):
                    BK.doos((*(a - n * 0.02), z), u * l, n * 0.04, 0.04, LI["stuc"], (0.12, 0.22, 0.16), faces="tns")
                for s_ in np.arange(0, l + 0.1, 2.4):
                    BK.doos(
                        (*(a + u * min(s_, l) - n * 0.03), 0),
                        u * 0.06,
                        n * 0.06,
                        1.25,
                        LI["stuc"],
                        (0.12, 0.22, 0.16),
                        faces="tnesw",
                    )
                lijn(COL, a, b, 0.25)
sportpark.leg(globals())
volkstuin.leg(globals())
werf.leg(globals())
if __name__ == "__main__":
    BK.schrijf(B + "dorp")
