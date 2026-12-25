"""Kavels, tuinen, heggen, schuttingen en opritten zoals erffoto.py ze zag; verzamelt ook struiken en auto's op de oprit."""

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


BEWAAR = []  # houdt de nummers in DEEL uniek
KAV = []
DEEL = {}  # kavels die samen een perceel zijn: daartussen is de grens geraden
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
                DEEL[len(KAV)] = id(hh)
                KAV.append((w, p))
        BEWAAR.append(hh)
print("kavels", len(KAV), "met huis", sum(p is not None for g, p in KAV))
KV = np.zeros((HY, HX), np.int32)
for i, (g, p) in sorted(enumerate(KAV), key=lambda q: -q[1][0].area):  # een klein perceel ligt soms op een groot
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


# ---- wat er op de luchtfoto op het erf ligt, zie erffoto.py ----
FIJN = 0.25
EK = cv2.imread(BRON + "/erf.png", 0)  # 1 bestrating, 2 gras, 3 border, vanaf 10 een plant met zijn hoogte
EP = np.where(EK >= 10, (EK - 10.0) / 10, 0)
_rond = lambda m: cv2.blur(m.astype(np.float32), (9, 9))
_gras = (EK == 2) | ((EK >= 10) & (_rond(EK == 2) > _rond(EK == 3) + _rond(EK == 1)))  # een struik midden in het gras
# vloeiende randen, zoals een pad of gazon ze heeft, in plaats van trapjes; buiten het erf telt niet mee
_deel = lambda m: cv2.GaussianBlur(m.astype(np.float32), (0, 0), 2.6)
_erf, _g, _b = _deel(EK > 0), _deel(_gras), _deel((EK >= 3) & ~_gras)
ES = cv2.GaussianBlur((EK == 1).astype(np.float32), (0, 0), 4.0) > 0.4 * cv2.GaussianBlur(
    (EK > 0).astype(np.float32), (0, 0), 4.0
)  # bestrating in de buurt, voor smalle reepjes
EG = ((_g > 0.5 * _erf) & (EK > 0)).astype(np.uint8)
EB = ((_g + _b > 0.5 * _erf) & (EG == 0) & (EK > 0)).astype(np.uint8)
FK = cv2.imread(BRON + "/erfkleur.png")[..., ::-1]
FK_VOL = FK.max(2) > 0
FK = lin(FK / 255.0)


def erf(R, x, y):
    """waarde van een kaart van erffoto.py op deze punten"""
    return R[
        np.clip(((np.asarray(y) - Y0) / FIJN).astype(int), 0, R.shape[0] - 1),
        np.clip(((np.asarray(x) - X0) / FIJN).astype(int), 0, R.shape[1] - 1),
    ]


def vlak(g, R, klein=2.5):
    """het deel van een tuin waar kaart R aan staat"""
    if g.is_empty or g.area < klein:
        return Polygon()
    a, b, c, d_ = g.bounds
    i0, j0 = max(0, int((a - X0) / FIJN) - 2), max(0, int((b - Y0) / FIJN) - 2)
    m = R[j0 : int((d_ - Y0) / FIJN) + 4, i0 : int((c - X0) / FIJN) + 4]
    if not m.size or not m.any():
        return Polygon()
    P_, boven = cv2.findContours(m.astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    los = lambda q: q[:, 0] * FIJN + (X0 + (i0 + 0.5) * FIJN, Y0 + (j0 + 0.5) * FIJN)
    vol, gat = [], []
    for q, h in zip(P_, boven[0]):
        if len(q) > 5:
            (vol if h[3] < 0 else gat).append(Polygon(los(q)).buffer(FIJN / 2 if h[3] < 0 else -FIJN / 2))
    v = unary_union(vol).difference(unary_union([q for q in gat if q.area > 5])) if vol else Polygon()
    v = [q for q in parts(v.simplify(0.4).buffer(0).intersection(g), klein) if not q.buffer(-0.3).is_empty]
    return unary_union(v) if v else Polygon()


def bestrating(g):
    """(materiaal, tint) van een stuk bestrating"""
    a, b, c, d_ = g.bounds
    xx, yy = np.meshgrid(np.arange(a + 0.3, c, 0.7), np.arange(b + 0.3, d_, 0.7))
    k = shapely.contains_xy(g, xx, yy)
    i, j = (xx[k] - X0).astype(int), (yy[k] - Y0).astype(int)
    q = (i >= 0) & (j >= 0) & (i < FK.shape[1]) & (j < FK.shape[0])
    i, j = i[q], j[q]
    P_ = FK[j, i][FK_VOL[j, i]] if len(i) else np.zeros((0, 3))
    if len(P_) < 2:
        return "tegels", (1, 1, 1)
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
    return laag, steentint(k, laag)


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


def steen_in(q):
    """of een snipper op de foto bij de bestrating hoort"""
    p_ = q.representative_point()
    P_ = np.vstack([np.array(q.exterior.coords)[:, :2], [(p_.x, p_.y)]])
    return erf(ES, P_[:, 0], P_[:, 1]).mean() > 0.5


def recht(q, rot):
    """bestrating is met rechte banden gelegd: randen die bijna langs of dwars op het huis lopen gaan precies zo lopen"""
    X = np.array(shapely.geometry.polygon.orient(Polygon(q.exterior).simplify(0.45)).exterior.coords)[:-1, :2]
    Z = []  # per rand: een punt erop, de richting en de lengte
    for a, b in zip(X, np.roll(X, -1, 0)):
        l = np.hypot(*(b - a))
        h = math.atan2(*(b - a)[::-1])
        naar = rot + round((h - rot) / (math.pi / 2)) * math.pi / 2
        if abs(h - naar) < math.radians(33):
            h = naar
        u = np.array([math.cos(h), math.sin(h)])
        Z.append([(a + b) / 2, u, l])
    weg = True
    while (
        weg and len(Z) > 3
    ):  # randen in elkaars verlengde worden er een, een sprongetje van een paar decimeter valt weg
        weg = False
        for i in range(len(Z)):
            (m, u, l), (m2, u2, l2) = Z[i], Z[(i + 1) % len(Z)]
            if u @ u2 > 0.999 and abs((m2 - m) @ (-u[1], u[0])) < 0.7:
                Z[i] = [(m * l + m2 * l2) / (l + l2), u, l + l2]
                del Z[(i + 1) % len(Z)]
                weg = True
                break
            m3, u3, l3 = Z[(i + 2) % len(Z)]
            if l2 < 0.7 and len(Z) > 4 and u @ u3 > 0.999 and abs((m3 - m) @ (-u[1], u[0])) < 0.7:
                Z[i] = [(m * l + m3 * l3) / (l + l3), u, l + l3]
                for k in sorted({(i + 1) % len(Z), (i + 2) % len(Z)}, reverse=True):
                    del Z[k]
                weg = True
                break
    P_ = []
    for (m, u, _), (m2, u2, _) in zip(Z, Z[1:] + Z[:1]):
        d = u[0] * u2[1] - u[1] * u2[0]
        if abs(d) < 0.25:  # bijna evenwijdig: een dwarse stap ertussen
            c = (m + m2) / 2
            P_ += [m + u * ((c - m) @ u), m2 + u2 * ((c - m2) @ u2)]
        else:
            w = m2 - m
            P_.append(m + u * ((w[0] * u2[1] - w[1] * u2[0]) / d))
    if len(P_) < 3:
        return q
    n = Polygon(P_)
    if not n.is_valid or n.symmetric_difference(Polygon(q.exterior)).area > max(1.5, 0.22 * q.area):
        return q
    return n.difference(unary_union([Polygon(h) for h in q.interiors])) if q.interiors else n


def leg_tuin(g, rot):
    """gras, borders en bestrating zoals de foto ze laat zien; geeft de stukken bestrating"""
    G_ = vlak(g, EG)
    rest = g.difference(G_) if not G_.is_empty else g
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
    if rest.is_empty:
        if not G_.is_empty:
            leg(G_, ERFZ, "gras", (1, 1, 0.95))
        return []
    T_ = vlak(rest, EB, 2.0)
    steen = parts(rest.difference(T_)) if not T_.is_empty else parts(rest)
    # wat er als smal randje overblijft is geen bestrating
    smal = lambda q: (q.area < 2.5 or q.buffer(-0.3).is_empty) and not steen_in(q)
    rand = [q for q in steen if smal(q)]
    steen = [q for q in steen if not smal(q)]
    T_ = unary_union([T_] + rand) if rand else T_
    if steen:
        heel = lambda v: unary_union(parts(v.buffer(0), 0.02)) if not v.is_empty else Polygon()
        eerst = heel(unary_union(steen))
        nieuw = heel(heel(unary_union([recht(q, rot) for q in steen])).intersection(g).difference(B_.buffer(0)))
        zoom = heel(g).boundary.buffer(0.6)
        los = parts(eerst.difference(nieuw), 0.005)
        spleet = [
            q for q in los if q.difference(zoom).area < 0.15 * q.area
        ]  # langs een muur of erfgrens: geen kier laten
        if spleet:
            nieuw = heel(
                unary_union([nieuw.buffer(0.01, join_style=2)] + [q.buffer(0.01) for q in spleet]).intersection(g)
            )
        for q in parts(eerst.difference(nieuw), 0.02):  # wat verder vrijkomt hoort bij het groen ernaast
            aan = q.buffer(0.05)
            if aan.intersection(G_).area > aan.intersection(T_).area:
                G_ = G_.union(q)
            else:
                T_ = T_.union(q)
        G_, T_, steen = heel(heel(G_).difference(nieuw)), heel(heel(T_).difference(nieuw)), parts(nieuw)
        kier = [q for q in parts(T_, 0) + parts(G_, 0) if q.area < 1.5 and q.buffer(-0.2).is_empty]
        if kier:
            weg = unary_union([q.buffer(0.01) for q in kier])
            G_, T_ = heel(G_.difference(weg)), heel(T_.difference(weg))
            steen = parts(heel(unary_union(steen + [weg]).intersection(g)).simplify(0.02).buffer(0))
        gat = parts(heel(g).difference(unary_union([G_, T_, heel(B_)] + steen)), 0.004)
        T_ = heel(unary_union([T_] + [q.buffer(0.005) for q in gat])) if gat else T_  # nergens een gat in de grond
    if not G_.is_empty:
        leg(G_, ERFZ, "gras", (1, 1, 0.95))
    if not T_.is_empty:
        leg(T_, ERFZ, "tuin", (1, 1, 1))
    for q in steen:
        leg(q, ERFZ, *bestrating(q), rot)
    return steen


def lengte(w):
    """richting van de lange kant"""
    k = np.array(w.minimum_rotated_rectangle.exterior.coords)[:3]
    k = max((k[1] - k[0], k[2] - k[1]), key=lambda q: np.hypot(*q))
    return math.atan2(k[1], k[0])


def oprit(steen, dir_):
    """het stuk bestrating dat breed genoeg is voor een auto en aan de straat ligt, met een plek voor die auto"""
    best = None
    for q in steen:
        for w in parts(q.buffer(-1.15).buffer(1.2).intersection(q), 11):
            r_ = w.buffer(0.5).exterior
            k = [r_.interpolate(s_) for s_ in np.arange(0, r_.length, 0.4)]
            straat = np.isin(hs(SO, [p_.x for p_ in k], [p_.y for p_ in k]), (1, 2, 3, 4, 5, 7)).sum() * 0.4
            weg_ = w.buffer(8).exterior  # een voetpad achterom is geen straat
            k = [weg_.interpolate(s_) for s_ in np.arange(0, weg_.length, 0.4)]
            rij = np.isin(hs(SO, [p_.x for p_ in k], [p_.y for p_ in k]), (1, 2, 7)).sum() * 0.4
            if straat > 2.2 and rij > 2.2 and (best is None or w.area > best[0].area):
                best = (w, k)
    if best is None:
        return None, []
    w = best[0]
    hk = {math.atan2(dir_[1], dir_[0])}  # met de neus naar het huis, of in de lengte van een lange oprit
    zij = np.array(w.minimum_rotated_rectangle.exterior.coords)[:3]
    zij = sorted((zij[1] - zij[0], zij[2] - zij[1]), key=lambda q: np.hypot(*q))[1]
    if np.hypot(*zij) > 8:
        hk.add(math.atan2(zij[1], zij[0]))
    a, b, c, d_ = w.bounds
    ruim, plek = w.buffer(0.12), []
    for x in np.arange(a + 1, c, 0.7):
        for y in np.arange(b + 1, d_, 0.7):
            for h in hk:
                u = np.array([math.cos(h), math.sin(h)])
                z = np.array([-u[1], u[0]])
                o = np.array([x, y])
                if ruim.contains(
                    Polygon([o + u * i * 2.25 + z * j * 0.95 for i, j in ((1, 1), (1, -1), (-1, -1), (-1, 1))])
                ):
                    plek.append((x, y, h))
    return w, plek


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
OPRIT = []
ERVEN = []  # wat de omheining van elke kavel moet weten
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
        steen = leg_tuin(e, math.atan2(f[1], f[0]))
        if p.s == "huis" or p.gn <= 2:
            opr, plek = oprit(steen, f)
            if plek and r.random() < 0.35:
                x, y, h = plek[int(r.integers(len(plek)))]
                AUTO.append((x, y, h + (math.pi if r.random() < 0.6 else 0), 1))
        if pad is not None:
            PADEN.append(pad)
            a, b, c_, d_ = pad.bounds
            xx, yy = np.meshgrid(np.arange(a, c_, 0.25), np.arange(b, d_, 0.25))
            k = shapely.contains_xy(pad, xx, yy)
            if (
                k.any() and (erf(EK, xx[k], yy[k]) == 1).mean() < 0.6
            ):  # onder een boom of in de schaduw is het pad niet te zien
                km, kt = bestrating(vo if not vo.is_empty else e)
                leg(
                    pad,
                    ERFZ + 0.004,
                    "tegels" if km == "grind" else km,
                    (1, 1, 1) if km == "grind" else kt,
                    math.atan2(f[1], f[0]),
                )
        if opr is not None:
            PADEN.append(opr)
            OPRIT.append(opr)
        hard = [x for x in (pad, opr) if x is not None and not x.is_empty]
    ERVEN.append((i, g, p, groot, opr, hard if p is not None else []))

# ---- omheining ----
OPT = STRtree(OPRIT)
for i, g, p, groot, opr, hard in ERVEN:
    r, laag, hoog, hh, sk, hk = GS[i]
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
                ty = np.where((ty == 1) & (shapely.distance(h_, shapely.points(S_)) < 0.5), 0, ty)
            if opr is not None:  # de oprit blijft open, ook aan de zijkant
                ty = np.where((ty == 2) & (shapely.distance(opr, shapely.points(S_)) < 0.6), 0, ty)
            es, eh, eb = afscheiding(S_, n)
            buur = [int(k_) - 1 for k_ in no_]
            if (
                i in DEEL
            ):  # een geraden grens binnen een perceel telt alleen als daar echt een lange scheiding is gemeten
                raad = np.array([DEEL.get(k_) == DEEL[i] for k_ in buur])
                ty = np.where(raad & ((l < 4) | np.isin(es, (0, 3))), 0, ty)
            # aan beide kanten bestraat: hier rijd je door. De hoogtekaart is ouder dan de foto, dus ook iets wat daar dwars
            # over de oprit stond telt niet; een schutting langs de oprit blijft
            door = (erf(EK, *(S_ + n * 0.9).T) == 1) & (erf(EK, *(S_ - n * 0.9).T) == 1)
            if door.any():
                over = [OPRIT[k_] for k_ in OPT.query(LineString([a, b]).buffer(1.2), predicate="intersects")]
                dwars = any(abs(math.cos(lengte(w_) - math.atan2(u_[1], u_[0]))) < 0.6 for w_ in over)
                strook = np.array([p is None or (k_ >= 0 and KAV[k_][1] is None) for k_ in buur])
                bij = shapely.distance(unary_union(over), shapely.points(S_)) < 1.2 if over else np.zeros(m, bool)
                ty = np.where(door & ((bij & (dwars | np.isin(es, (0, 3)))) | (strook & (l < 14))), 0, ty)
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
                if wat == 3 and (t in (1, 3) or groot):  # niet gemeten: dan zegt de foto of er een heg staat
                    q_ = erf(EP, *(A + (B_ - A) * np.linspace(0.05, 0.95, 9)[:, None]).T)
                    if (q_ > 0).mean() < 0.4:
                        continue
                    wat, hm, bm = (1 if np.median(q_[q_ > 0]) < 1.35 else 2), float(np.median(q_[q_ > 0])), 1.5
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
                if not eigen and wat in (0, 3) and t == 2 and opr is not None:
                    # aan de straat, bestraat en niets gemeten: hier rijd je naar binnen
                    q_ = erf(EK, *(A - n * 0.6 + (B_ - A) * np.linspace(0.05, 0.95, 9)[:, None]).T)
                    if (q_ == 1).mean() > 0.6:
                        continue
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


# ---- struiken waar ze op de foto staan ----
def struiken():
    """van hoog naar laag: elke struik houdt zijn eigen plek vrij; heggen langs de erfgrens staan er al"""
    r = np.random.default_rng(5)
    J, I = np.nonzero((EP > 0) | ((EK == 3) & (EB > 0)))
    x, y = X0 + (I + 0.5) * FIJN, Y0 + (J + 0.5) * FIJN
    heg = cv2.dilate(COL, np.ones((3, 3), np.uint8))
    kroon = np.zeros(EK.shape, np.uint8)  # wat bij een boom hoort die er al staat
    for x_, y_, h_, r_ in json.load(open(BRON + "/bomen.json"))["los"]:
        cv2.circle(kroon, (int((x_ - X0) / FIJN), int((y_ - Y0) / FIJN)), int((r_ + 0.4) / FIJN), 1, -1)
    k = ((kroon[J, I] == 0) | (EP[J, I] < 1.5)) & (hs(heg, x, y) == 0) & (hs(GB, x, y) == 0) & (hs(SO, x, y) == 8)
    I, J, x, y = I[k], J[k], x[k], y[k]
    laag = EP[J, I] == 0  # in de zomer groen, maar te laag om te meten: vaste planten
    h = np.where(laag, r.uniform(0.25, 0.6, len(I)), EP[J, I])
    # vlak voor een gevel meet de hoogtekaart ook de dakrand en leilindes: daar blijft het zicht uit de ramen vrij
    muur = cv2.distanceTransform((GB == 0).astype(np.uint8), cv2.DIST_L2, 5) * RES
    h = np.minimum(h, 0.45 + 0.5 * np.where((d_ := hs(muur, x, y)) < 4, d_, 99))
    vol = np.zeros(EK.shape, bool)
    n = 0
    for q in np.argsort(-(h + r.uniform(-0.35, 0.35, len(I)))):
        i, j = I[q], J[q]
        if vol[j, i]:
            continue
        s_ = 2.1 if laag[q] else 0.85 + 0.5 * min(h[q], 2.4)
        m = int(round(s_ / FIJN))
        vol[max(0, j - m) : j + m + 1, max(0, i - m) : i + m + 1] = True
        STRUIK.append(
            (
                x[q] + r.uniform(-0.1, 0.1),
                y[q] + r.uniform(-0.1, 0.1),
                float(h[q] * r.uniform(1.0, 1.2)),
                int(r.integers(0, 8)),
            )
        )
        n += 1
    print("struiken van de foto", n)


struiken()
sportpark.leg(globals())
volkstuin.leg(globals())
werf.leg(globals())
if __name__ == "__main__":
    BK.schrijf(B + "dorp")
