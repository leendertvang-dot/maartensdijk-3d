"""De Dorpskerk: goten, ramen, steunberen en vooral de toren, met echte openingen, een omloop en een achtkante leien spits.

De maten staan in kerkmaat.py. De dakvlakken en de kale muren van de kerk maakt huis.py daaruit, net als bij elk ander pand.
Alleen de romp van de toren komt hier helemaal vandaan, omdat er gaten in zitten.

Hoogten en breedten zijn nagemeten op een foto vanuit het oosten (Online Museum De Bilt). Voor de noordkant is een tekening in
glas-in-lood gebruikt en voor de westkant een prent uit 1728. Wat op geen van drieen te zien is, staat er eenvoudig bij: de
zuidkant van de toren en de hoogte van het traptorentje.
"""

from los import *
import kerkmaat as km
from afwerking import LAAG_, STEEN, VOEG

T_ = km.TOREN
M_ = T_ / 2
ROOD = ("steen_rood", (1.12, 1.10, 1.02))
GEEL = ("steen_licht", (0.90, 0.80, 0.70))
BOOGSTEEN = (0.80, 0.62, 0.52)  # de strekken boven de openingen zijn iets roder
BOOGROOD = (0.98, 0.88, 0.82)
WITSTEEN = (1.22, 1.22, 1.26)  # geschilderd natuursteen, op stuc
NATUUR = (0.62, 0.58, 0.50)
LOOD = (0.50, 0.52, 0.55)  # nokken en hoekkepers, op verf
DONKERLOOD = (0.115, 0.13, 0.15)  # bekleding van de goten
GRIJS = (0.28, 0.29, 0.32)  # plint
GROEN = (0.030, 0.060, 0.045)
CREME = (0.98, 0.90, 0.66)
IJZER = (0.30, 0.30, 0.34)  # op dakleer: dof, dus geen glans in de lage zon
GOUD = (1.20, 0.76, 0.18)
PLAAT = (0.115, 0.165, 0.25)  # wijzerplaat, op stuc
DEUR_O, DEUR_N, DEUR_W = 1.62, 1.05, 1.56  # breedte van de deuren in koor, portaal en toren
POORT = (2.3, 5.5, 0.85)  # breedte, hoogte en boog van de westingang
LEI = 1.35  # op de spits liggen kleinere leien dan op het schip


class Muur:
    """muurvlak tussen twee punten in kerkmaat, van links naar rechts van buiten gezien. Werkt met pt, vlak en kist uit gevel.py"""

    def __init__(s, a, b, k):
        s.a = km.wereld(*a)
        e = km.wereld(*b) - s.a
        s.L = float(np.hypot(*e))
        s.u = e / s.L
        s.n = np.array([s.u[1], -s.u[0]])
        s.k = k


# ---------- bogen ----------
def boog(w, h, r=0.6, n=6, dik=0.0):
    """rechterhelft van een spitsboog van breedte w en hoogte h, van de geboorte tot de punt. r = straal gedeeld door breedte:
    0.5 is rond, 1 gelijkzijdig. dik schuift de boog zoveel naar buiten. Geeft de hoogte van de geboorte en de punten (x, z)
    """
    R = r * w
    m = w / 2 - R
    zr = h - math.sqrt(R * R - m * m)
    a = math.acos(-m / (R + dik))
    return zr, [(m + (R + dik) * math.cos(q), zr + (R + dik) * math.sin(q)) for q in np.linspace(0, a, n + 1)]


def omtrek(c, z0, w, h, r=0.6, n=6, dik=0.0):
    """rand van een opening met een spitsboog, tegen de klok in; met dik hoort de strek van dikte dik erbij"""
    zr, b = boog(w, h, r, n, dik)
    sch = [(w / 2, zr)] if dik else []
    P = [(-w / 2, 0), (w / 2, 0), *sch, *b, *[(-x, z) for x, z in b[-2::-1]], *[(-x, z) for x, z in sch]]
    return [(c + x, z0 + z) for x, z in P]


def vul(g, buiten, gaten=(), d=0.0, la="steen_licht", t=GEEL[1], ao=1.0):
    P, I = earcut([np.array(buiten, float)] + [np.array(q, float)[::-1] for q in gaten])
    A = np.where(P[:, 1] < 0.1, 0.8, 1.0) * ao
    BK.poly([pt(g, s, z, d) for s, z in P], I, (*g.n, 0), P + 0.37, LI[la], t, ao=A, k=g.k)


def dagkant(g, ring, d0, d1, la, t, ao=(1.0, 0.6), sla=()):
    """de zijkanten van een gat, van d0 naar d1 de muur in. sla = zijden die je overslaat"""
    l = 0.0
    for i, (a, b) in enumerate(zip(ring, [*ring[1:], ring[0]])):
        e = math.hypot(b[0] - a[0], b[1] - a[1])
        if i not in sla:
            BK.quad(
                (pt(g, *a, d0), pt(g, *b, d0), pt(g, *b, d1), pt(g, *a, d1)),
                ((0, l), (0, l + e), (d0 - d1, l + e), (d0 - d1, l)),
                LI[la],
                t,
                k=g.k,
                ao=(ao[0], ao[0], ao[1], ao[1]),
            )
        l += e


def krans(g, c, z0, w, h, r, la, t, lagen=2, b=0.19, d=0.0, n=6):
    """staande stenen om de boog: de steentextuur een kwartslag gedraaid, zodat elke laag een steen wordt"""
    for j in range(lagen):
        P = boog(w, h, r, n, j * b)[1]
        Q = boog(w, h, r, n, (j + 1) * b)[1]
        for sd in (1, -1):
            l = LAAG_ * (3 + 5 * j)
            for i in range(n):
                e = math.dist(np.add(P[i], Q[i]) / 2, np.add(P[i + 1], Q[i + 1]) / 2)
                v = [(P[i], VOEG, l), (Q[i], VOEG + STEEN, l), (Q[i + 1], VOEG + STEEN, l + e), (P[i + 1], VOEG, l + e)]
                v = v if sd > 0 else [v[1], v[0], v[3], v[2]]
                BK.quad(
                    [pt(g, c + sd * x, z0 + z, d) for (x, z), _, _ in v],
                    [(a, q) for _, a, q in v],
                    LI[la],
                    t,
                    n=(*g.n, 0),
                    k=g.k,
                )
                l += e


def ruit(g, c, z0, w, h, r, naam, koz, d=0.02, n=6):
    """raam uit de stapel ramen, bovenaan afgesneden door de boog"""
    la, ce = RAAM[naam]
    zr, b = boog(w, h, r, n)
    P = [(w / 2, 0), *b]
    for (x0, a), (x1, e) in zip(P[:-1], P[1:]):
        x1 = max(x1, 0.004)
        BK.quad(
            (pt(g, c - x0, z0 + a, d), pt(g, c + x0, z0 + a, d), pt(g, c + x1, z0 + e, d), pt(g, c - x1, z0 + e, d)),
            ((w / 2 - x0, a), (w / 2 + x0, a), (w / 2 + x1, e), (w / 2 - x1, e)),
            la,
            koz,
            n=(*g.n, 0),
            par=(w, h),
            cel=ce,
            k=g.k,
        )


def strook(g, P, b, d, la, t, dicht=0.0):
    """lat van breedte b langs een lijn van punten in het muurvlak, naar binnen toe; met dicht ook de zijkant van die dikte"""
    P = [np.array(p, float) for p in P]
    N = []
    for i, p in enumerate(P):
        e = [P[j + 1] - P[j] for j in (i - 1, i) if 0 <= j < len(P) - 1]
        m = [np.array([-q[1], q[0]]) / np.hypot(*q) for q in e]
        s = sum(m)
        N.append(s / (s @ m[0]))
    for a, c, p, q in zip(P[:-1], P[1:], N[:-1], N[1:]):
        l = float(np.hypot(*(c - a)))
        A = [a, c, c + q * b, a + p * b]
        BK.quad([pt(g, *x, d) for x in A], ((0, 0), (l, 0), (l, b), (0, b)), LI[la], t, n=(*g.n, 0), k=g.k)
        if dicht:
            BK.quad(
                (pt(g, *A[3], d), pt(g, *A[2], d), pt(g, *A[2], d - dicht), pt(g, *A[3], d - dicht)),
                ((0, 0), (l, 0), (l, dicht), (0, dicht)),
                LI[la],
                t,
                k=g.k,
                ao=(1, 1, 0.7, 0.7),
            )


# ---------- lijsten, kepers, staven ----------
def lijst(P, profiel, la, t, k, dicht=False, kop=True, ao=1.0):
    """profiel (uitstek, hoogte) van onder naar boven langs een lijn in kerkmaat, met de hoeken in verstek. De lijn loopt tegen de
    klok in om het gebouw; dicht = rondom"""
    P = [km.wereld(*p) for p in P]
    n = len(P)
    m = n if dicht else n - 1
    E = [P[(i + 1) % n] - P[i] for i in range(m)]
    L = [float(np.hypot(*e)) for e in E]
    Ue = [e / l for e, l in zip(E, L)]
    No = [np.array([u[1], -u[0]]) for u in Ue]
    V = []
    for i in range(n):
        a = No[(i - 1) % m] if dicht or i > 0 else No[0]
        b = No[i % m] if dicht or i < n - 1 else No[-1]
        V.append((a + b) / (1 + a @ b))
    for i in range(m):
        j = (i + 1) % n
        l = 0.0
        for (d0, z0), (d1, z1) in zip(profiel[:-1], profiel[1:]):
            h = math.hypot(d1 - d0, z1 - z0)
            BK.quad(
                (
                    (*(P[i] + V[i] * d0), z0),
                    (*(P[j] + V[j] * d0), z0),
                    (*(P[j] + V[j] * d1), z1),
                    (*(P[i] + V[i] * d1), z1),
                ),
                ((0, l), (L[i], l), (L[i], l + h), (0, l + h)),
                LI[la],
                t,
                k=k,
                ao=(ao,) * 4,
            )
            l += h
    if dicht or not kop:
        return
    for i, sd in ((0, 1), (n - 1, -1)):
        r = [(sd * d, z) for d, z in [*profiel, (min(0, profiel[-1][0]), profiel[-1][1]), (0, profiel[0][1])]]
        r = [q for a, q in enumerate(r) if a == 0 or math.dist(q, r[a - 1]) > 1e-3]
        r = r if Polygon(r).exterior.is_ccw else r[::-1]
        Q, I = earcut([np.array(r, float)])
        BK.poly(
            [(*(P[i] + V[i] * sd * x), z) for x, z in Q], I, (*(-Ue[0] if sd > 0 else Ue[-1]), 0), Q, LI[la], t, k=k
        )


def keper(A, B, n0, n1, b, la, t, k, op=0.03):
    """strook lood over een nok of hoekkeper van A naar B; n0 en n1 zijn de normalen van de twee dakvlakken"""
    A, B, n0, n1 = (np.array(x, float) for x in (A, B, n0, n1))
    d = B - A
    l = np.linalg.norm(d)
    d /= l
    top = (n0 + n1) / np.linalg.norm(n0 + n1) * op
    for a, c in ((n0, n1), (n1, n0)):
        w = np.cross(d, a)
        w = w if w @ c < 0 else -w
        v = w * b + a * 0.012
        q = [A + v, B + v, B + top, A + top]
        if np.cross(q[1] - q[0], q[3] - q[0]) @ a < 0:
            q = [q[1], q[0], q[3], q[2]]
        BK.quad([tuple(x) for x in q], ((0, 0), (l, 0), (l, b), (0, b)), LI[la], t, k=k)


def buis(A, B, r, la, t, k, n=6, r1=None):
    """ronde staaf van A naar B"""
    A, B = np.array(A, float), np.array(B, float)
    d = (B - A) / np.linalg.norm(B - A)
    p = np.cross(d, (0, 0, 1.0) if abs(d[2]) < 0.9 else (1.0, 0, 0))
    p /= np.linalg.norm(p)
    q = np.cross(d, p)
    r1 = r if r1 is None else r1
    R = [p * math.cos(a) + q * math.sin(a) for a in np.linspace(0, 2 * math.pi, n + 1)]
    l = np.linalg.norm(B - A)
    V = [A + x * r for x in R[:-1]] + [B + x * r1 for x in R[:-1]]
    I = [t_ for i in range(n) for t_ in ((i, (i + 1) % n, n + (i + 1) % n), (i, n + (i + 1) % n, n + i))]
    BK.poly(
        V,
        I,
        np.array(R[:-1] * 2),
        [(i * r, 0) for i in range(n)] + [(i * r, l) for i in range(n)],
        LI[la],
        t,
        k=k,
        fijn=r < 0.12,
    )


def bol(C, r, la, t, k, n=10, m=6):
    V, N, I = [], [], []
    for j in range(m + 1):
        f = math.pi * j / m
        for i in range(n):
            a = 2 * math.pi * i / n
            v = np.array([math.sin(f) * math.cos(a), math.sin(f) * math.sin(a), -math.cos(f)])
            N.append(v)
            V.append(np.array(C) + v * r)
    for j in range(m):
        for i in range(n):
            a, b = j * n + i, j * n + (i + 1) % n
            I += [(a, b, b + n), (a, b + n, a + n)]
    BK.poly(V, I, N, [(v[0], v[2]) for v in N], LI[la], t, k=k)


def plaat(P, n, la, t, k, fijn=False):
    """platte vorm in de ruimte, van beide kanten te zien: P = punten (x, y, z)"""
    P = np.array(P, float)
    n = np.array(n, float)
    a = np.cross((0, 0, 1.0), n)
    Q = np.stack([P @ a, P[:, 2]], 1)
    Q0, I = earcut([Q if Polygon(Q).exterior.is_ccw else Q[::-1]])
    V = P if Polygon(Q).exterior.is_ccw else P[::-1]
    for s in (1, -1):
        BK.poly(V + n * 0.012 * s, I if s > 0 else I[:, ::-1], n * s, Q0, LI[la], t, k=k, fijn=fijn)


# ---------- onderdelen van de kerk ----------
def steunbeer(g, x, b, d1=0.44, d2=0.33, z1=2.38, z2=4.80, z3=5.42):
    """steunbeer in twee stukken, met witte afdekkingen"""
    a, c = x - b / 2, x + b / 2
    kist(g, a - 0.04, c + 0.04, 0, 0.66, d1 + 0.04, "stuc", GRIJS)
    kist(g, a, c, 0.66, z1, d1, *ROOD, f="new")
    kist(g, a, c, z1, z2, d2, *ROOD, f="new")
    for d, z, e, y in ((d1, z1, d2, z1 + 0.20), (d2, z2, 0.0, z3)):
        o = 0.05
        kist(g, a - o, c + o, z - 0.08, z, d + o, "stuc", WITSTEEN, f="newb")
        BK.quad(
            (pt(g, a - o, z, d + o), pt(g, c + o, z, d + o), pt(g, c + o, y, e), pt(g, a - o, y, e)),
            ((0, 0), (b, 0), (b, y - z), (0, y - z)),
            LI["stuc"],
            WITSTEEN,
            k=g.k,
        )
        for s, sg in ((a - o, -1), (c + o, 1)):
            V = [pt(g, s, z, e), pt(g, s, z, d + o), pt(g, s, y, e)]
            BK.poly(
                V,
                [[0, 1, 2]] if sg < 0 else [[0, 2, 1]],
                (*(g.u * sg), 0),
                [(0, 0), (d, 0), (0, y - z)],
                LI["stuc"],
                WITSTEEN,
                k=g.k,
            )


def koorraam(g, c, w=1.29, z0=3.30, h=2.25, r=0.75, onder=2.50):
    """donker kozijn met kleine ruiten, een strek van rode steen en een wit vlak eronder"""
    krans(g, c, z0, w, h, r, "steen_rood", BOOGROOD, lagen=2, b=0.17, d=0.02)
    vlak(g, c - w / 2, c + w / 2, onder, z0, "stuc", WITSTEEN, 0.02)
    ruit(g, c, z0, w, h, r, "glasbaan", GROEN, 0.02)
    R = omtrek(c, z0, w, h, r)
    strook(g, [*R, R[0]], 0.075, 0.045, "verf", GROEN, 0.03)
    zr, b = boog(w, h, r)
    halve = lambda z: w / 2 if z <= zr else float(np.interp(z, [q[1] for q in b], [q[0] for q in b]))
    for x in (-w / 6, w / 6):
        t = max(z for z in np.linspace(zr, h, 40) if halve(z) > abs(x) + 0.05)
        vlak(g, c + x - 0.018, c + x + 0.018, z0 + 0.07, z0 + t, "verf", GROEN, 0.035)
    for i in range(1, 6):
        z = h * i / 6
        a = halve(z) - 0.06
        if a > 0.1:
            vlak(g, c - a, c + a, z0 + z - 0.014, z0 + z + 0.014, "verf", (0.25, 0.28, 0.25), 0.035)
    kist(g, c - w / 2, c + w / 2, z0 - 0.07, z0, 0.09, "stuc", WITSTEEN, f="tn")


def steenraam(g, c, z0, w, h, r=0.95):
    """hoog raam met natuurstenen omlijsting en stijlen"""
    krans(g, c, z0, w + 0.26, h + 0.14, r, "steen_rood", BOOGROOD, lagen=1, b=0.20, d=0.02)
    ruit(g, c, z0, w, h, r, "kerk", (0.60, 0.60, 0.60), 0.03)
    R = omtrek(c, z0, w + 0.26, h + 0.14, r)
    strook(g, [R[1], *R[2:], R[0]], 0.15, 0.06, "stuc", NATUUR, 0.035)
    kist(g, c - w / 2 - 0.2, c + w / 2 + 0.2, z0 - 0.14, z0, 0.14, "stuc", NATUUR, f="tnew")


def dubbeldeur(g, c, w, h, d=0.02, koz=CREME, kl=GROEN, z0=0.12, stoep=True):
    """twee deuren van staande planken met gehengen, in een lichte lijst"""
    for a, b, y0, y1 in (
        (c - w / 2 - 0.09, c - w / 2, 0, z0 + h + 0.09),
        (c + w / 2, c + w / 2 + 0.09, 0, z0 + h + 0.09),
        (c - w / 2, c + w / 2, z0 + h, z0 + h + 0.09),
    ):
        kist(g, a, b, y0, y1, d + 0.05, "verf", koz, d - 0.02, "tnewb")
    vlak(g, c - w / 2, c + w / 2, z0, z0 + h, "verf", tuple(x * 0.35 for x in kl), d)
    n = max(4, round(w / 0.17))
    for i in range(n):
        a = c - w / 2 + (i + 0.06) * w / n
        vlak(
            g,
            a,
            a + w / n * 0.88,
            z0,
            z0 + h,
            "verf",
            tuple(x * (1.0 + 0.10 * ((i * 7) % 3 - 1)) for x in kl),
            d + 0.02,
        )
    for s in (-1, 1):
        for z in (0.32, h - 0.42):
            a, b = sorted((c + s * (w / 2 - 0.02), c + s * w * 0.10))
            vlak(g, a, b, z0 + z, z0 + z + 0.055, "dakleer", IJZER, d + 0.035)
    if stoep:
        kist(g, c - w / 2 - 0.15, c + w / 2 + 0.15, 0, z0, 0.5, "beton", (0.9, 0.9, 0.88), f="tnew")


def topgevel(g, nok, goot, op=0.30, dik=0.34, knie=True, rood=ROOD):
    """opgaande rand op een topgevel: metselwerk boven het dak uit, met een witte afdekking en een blok op de hoeken en de top"""
    L = g.L
    for sd in (0, 1):
        A, B = (0.0, goot), (L / 2, nok)
        X = [A, B] if sd == 0 else [(L - B[0], B[1]), (L - A[0], A[1])]
        (x0, z0), (x1, z1) = X
        l = math.hypot(x1 - x0, z1 - z0)
        y0, y1 = z0 + op, z1 + op
        BK.quad(
            (pt(g, x0, z0, 0), pt(g, x1, z1, 0), pt(g, x1, y1, 0), pt(g, x0, y0, 0)),
            ((x0, z0), (x1, z1), (x1, y1), (x0, y0)),
            LI[rood[0]],
            rood[1],
            k=g.k,
        )
        BK.quad(
            (pt(g, x1, z1 - 0.1, -dik), pt(g, x0, z0 - 0.1, -dik), pt(g, x0, y0, -dik), pt(g, x1, y1, -dik)),
            ((x1, z1), (x0, z0), (x0, y0), (x1, y1)),
            LI[rood[0]],
            rood[1],
            k=g.k,
        )
        v, a = 0.05, 0.11  # overstek en dikte van de afdekking
        for q, uv in (
            (((x0, y0, v), (x1, y1, v), (x1, y1 + a, v), (x0, y0 + a, v)), (l, a)),
            (((x0, y0 + a, v), (x1, y1 + a, v), (x1, y1 + a, -dik - v), (x0, y0 + a, -dik - v)), (l, dik)),
            (((x1, y1, -dik - v), (x0, y0, -dik - v), (x0, y0 + a, -dik - v), (x1, y1 + a, -dik - v)), (l, a)),
        ):
            BK.quad(
                [pt(g, s, z, o) for s, z, o in q], ((0, 0), (uv[0], 0), uv, (0, uv[1])), LI["stuc"], WITSTEEN, k=g.k
            )
        if knie:
            a, b = (-0.10, 0.42) if sd == 0 else (L - 0.42, L + 0.10)
            BK.doos(
                pt(g, a, goot - 0.28, -dik - 0.05),
                g.u * (b - a),
                g.n * (dik + 0.13),
                op + 0.62,
                LI["stuc"],
                WITSTEEN,
                k=g.k,
                faces="tnesw",
            )
    BK.doos(
        pt(g, L / 2 - 0.27, nok + op - 0.1, -dik - 0.06),
        g.u * 0.54,
        g.n * (dik + 0.14),
        0.50,
        LI["stuc"],
        WITSTEEN,
        k=g.k,
        faces="tnesw",
    )


def banden(g, hoogten, gaten=(), top=None, b=0.10):
    """witte steenbanden. gaten = (midden, dorpel, breedte, hoogte, r) van ramen; top = hoogte van de muur op plek s"""
    for z in hoogten:
        stuk = [(0.0, g.L)]
        if top:
            s = np.linspace(0, g.L, 201)
            k = [x for x in s if top(x) > z + b + 0.05]
            if len(k) < 5:
                continue
            stuk = [(k[0], k[-1])]
        for c, z0, w, h, r in gaten:
            zr, q = boog(w, h, r)
            y = z + b / 2 - z0
            if 0 < y < h:
                a = w / 2 if y < zr else float(np.interp(y, [p[1] for p in q], [p[0] for p in q]))
                stuk = [(p, o) for i, j in stuk for p, o in ((i, min(j, c - a)), (max(i, c + a), j)) if o - p > 0.08]
        for i, j in stuk:
            vlak(g, i, j, z, z + b, "stuc", WITSTEEN, 0.02)


def kerkbouw(k):
    """alles aan het schip, de dwarsarmen en het koor, behalve de kale muren en de dakvlakken"""
    s0, s1, t0, t1 = km.SCHIP
    p0, p1, p2 = km.PORTAAL
    (n0, n1, nt, nn), (z0, z1, zt, zn) = km.ARM_N, km.ARM_Z
    H = km.koorhoeken()
    Z = lambda a, b: Muur(a, b, k)
    schip_z = Z((s0, t0), (z0, t0))
    arm_zw, gevel_z, arm_zo = Z((z0, t0), (z0, zt)), Z((z0, zt), (z1, zt)), Z((z1, zt), (z1, H[0][1]))
    koor = [Z(a, b) for a, b in zip(H[:-1], H[1:])]
    arm_no, gevel_n, arm_nw = Z((n1, H[-1][1]), (n1, nt)), Z((n1, nt), (n0, nt)), Z((n0, nt), (n0, t1))
    schip_n1, schip_n2 = Z((n0, t1), (p1, t1)), Z((p0, t1), (s0, t1))
    por_o, por_n, por_w = Z((p1, t1), (p1, p2)), Z((p1, p2), (p0, p2)), Z((p0, p2), (p0, t1))
    west_n, west_z = Z((s0, t1), (s0, T_)), Z((s0, km.TRAP[2]), (s0, t0))

    # plint, waterlijst, witte lijst en goot lopen als een lint om het gebouw
    zuid = [
        (s0, t0),
        (z0, t0),
        (z0, zt),
        (z1, zt),
        (z1, H[0][1]),
        *H[1:-1],
        (n1, H[-1][1]),
        (n1, nt),
        (n0, nt),
        (n0, t1),
        (p1, t1),
    ]
    west = [(p0, t1), (s0, t1), (s0, T_)]
    d, e = DEUR_O / 2 + 0.09, DEUR_N / 2 + 0.09  # de plint houdt op naast de deuren
    mo, mp = (H[2][1] + H[3][1]) / 2 - 0.05, (p0 + p1) / 2
    for P in (
        [*zuid[:7], (H[2][0], mo - d)],
        [(H[3][0], mo + d), *zuid[7:]],
        west,
        [(p1, t1), (p1, p2), (mp + e, p2)],
        [(mp - e, p2), (p0, p2), (p0, t1)],
        [(s0, km.TRAP[2]), (s0, t0)],
    ):
        lijst(P, [(0.05, -0.1), (0.05, 0.60), (0.0, 0.66)], "stuc", GRIJS, k, ao=0.9)
    for P in (zuid, west):
        lijst(P, [(0.0, 2.36), (0.07, 2.40), (0.07, 2.48), (0.0, 2.56)], "stuc", WITSTEEN, k, kop=False)
    wit = [(0.0, 5.86), (0.05, 5.89), (0.05, 5.97), (0.10, 6.03), (0.15, 6.11), (0.15, 6.17)]
    bak = [(0.15, 6.17), (0.31, 6.17), (0.33, 6.66), (0.27, 6.68), (0.27, 6.44), (-0.05, 6.44)]
    lopen = (
        [(s0, t0), (z0, t0), (z0, zt)],
        [(z1, zt), (z1, H[0][1]), *H[1:-1], (n1, H[-1][1]), (n1, nt)],
        [(n0, nt), (n0, t1), (p1, t1)],
        [(p0, t1), (s0, t1)],
    )
    for P in lopen:
        lijst(P, wit, "stuc", WITSTEEN, k, kop=False)
        lijst(P, bak, "verf", DONKERLOOD, k)
    lijst(
        [(p1, p2), (p0, p2)],
        [(0.0, 4.05), (0.10, 4.12), (0.24, 4.14), (0.25, 4.42), (0.20, 4.42), (0.20, 4.33), (0, 4.33)],
        "verf",
        DONKERLOOD,
        k,
    )

    # nokken en hoekkepers in lood
    P3 = lambda s, t, z: (*km.wereld(s, t), z)
    norm = lambda r, h: np.array([*(km.hoek(r) * math.sin(h)), math.cos(h)])
    hs = math.atan2(km.NOK - km.GOOT, t1 - km.MIDDEN)
    ha = math.atan2(km.ARM_N[3] - km.GOOT, (n1 - n0) / 2)
    hk = math.atan2(km.KOORNOK - km.GOOT, (km.KOOR[3] - km.KOOR[2]) / 2)
    mk = (km.KOOR[2] + km.KOOR[3]) / 2
    ap = km.KOOR[1] - (km.KOOR[3] - km.KOOR[2]) / 2
    keper(
        P3(T_, km.MIDDEN, km.NOK),
        P3(s1 - 0.3, km.MIDDEN, km.NOK),
        norm((0, 1), hs),
        norm((0, -1), hs),
        0.17,
        "verf",
        LOOD,
        k,
    )
    keper(P3(s1, mk, km.KOORNOK), P3(ap, mk, km.KOORNOK), norm((0, 1), hk), norm((0, -1), hk), 0.17, "verf", LOOD, k)
    diep = lambda nok: km.MIDDEN + (km.NOK - nok) / math.tan(hs)
    mn, mz = (n0 + n1) / 2, (z0 + z1) / 2
    keper(P3(mn, diep(nn), nn), P3(mn, nt - 0.3, nn), norm((1, 0), ha), norm((-1, 0), ha), 0.17, "verf", LOOD, k)
    keper(
        P3(mz, 2 * km.MIDDEN - diep(zn), zn),
        P3(mz, zt + 0.3, zn),
        norm((1, 0), ha),
        norm((-1, 0), ha),
        0.17,
        "verf",
        LOOD,
        k,
    )
    ri = [(0, -1), (0.7071, -0.7071), (1, 0), (0.7071, 0.7071), (0, 1)]
    for i in range(4):
        keper(
            P3(*H[i + 1], km.GOOT + 0.12),
            P3(ap, mk, km.KOORNOK),
            norm(ri[i], hk),
            norm(ri[i + 1], hk),
            0.14,
            "verf",
            LOOD,
            k,
        )

    # topgevels: de twee dwarsarmen en die tussen schip en koor
    topgevel(gevel_n, nn, km.GOOT)
    topgevel(gevel_z, zn, km.GOOT)
    topgevel(Z((s1, t0), (s1, t1)), km.NOK, km.GOOT, 0.36, knie=False)
    for g, sd in ((west_n, 0), (west_z, 1)):  # de westmuur van het schip, naast de toren
        z = [km.GOOT + (km.NOK - km.GOOT) * x / (t1 - km.MIDDEN) for x in ((0, g.L) if sd == 0 else (g.L, 0))]
        BK.quad(
            (
                pt(g, 0, z[0] - 0.2, 0.06),
                pt(g, g.L, z[1] - 0.2, 0.06),
                pt(g, g.L, z[1] + 0.05, 0.06),
                pt(g, 0, z[0] + 0.05, 0.06),
            ),
            ((0, 0), (g.L, 0), (g.L, 0.25), (0, 0.25)),
            LI["stuc"],
            WITSTEEN,
            k=k,
        )
        BK.quad(
            (
                pt(g, 0, z[0] + 0.05, 0.06),
                pt(g, g.L, z[1] + 0.05, 0.06),
                pt(g, g.L, z[1] + 0.05, -0.2),
                pt(g, 0, z[0] + 0.05, -0.2),
            ),
            ((0, 0), (g.L, 0), (g.L, 0.26), (0, 0.26)),
            LI["stuc"],
            WITSTEEN,
            k=k,
        )

    # koor: een raam in elke zijde, in de oostmuur een dicht wit raam met een deur eronder
    steunberen = {0: ((1.42, 0.62), (3.55, 0.70)), 4: ((1.27, 0.62), (3.58, 0.60))}
    for i, g in enumerate(koor):
        for x, b in steunberen.get(i, ()):
            steunbeer(g, x, b)
        if i == 2:
            c = g.L / 2 - 0.05
            krans(g, c, 2.56, 1.36, 3.0, 0.75, "steen_rood", BOOGROOD, lagen=2, b=0.17, d=0.02)
            vul(g, omtrek(c, 2.56, 1.36, 3.0, 0.75), d=0.02, la="stuc", t=WITSTEEN)
            dubbeldeur(g, c, DEUR_O, 2.05)
        else:
            koorraam(g, {0: 2.48, 1: g.L / 2, 3: g.L / 2, 4: 2.42}[i])
    for i in range(1, 5):  # steunberen op de hoeken staan overhoeks
        a, b = koor[i - 1], koor[i]
        n = a.n + b.n
        n /= np.hypot(*n)
        g = Muur((0, 0), (1, 0), k)
        g.u, g.n = np.array([-n[1], n[0]]), n
        g.a = b.a - g.u * 0.5 - n * 0.10
        steunbeer(g, 0.5, 0.60, 0.68, 0.55)

    # dwarsarmen: witte banden, een groot raam met natuursteen in de gevel
    raam_ = (gevel_n.L / 2, 2.62, 2.05, 4.75, 0.95)
    dak = lambda g, nok: (lambda s: km.GOOT + (nok - km.GOOT) * (1 - abs(s - g.L / 2) / (g.L / 2)) + 0.25)
    for g, nok in ((gevel_n, nn), (gevel_z, zn)):
        steenraam(g, *raam_)
        gat = (raam_[0], raam_[1] - 0.2, raam_[2] + 0.70, raam_[3] + 0.62, raam_[4])
        banden(g, np.arange(2.78, 9.6, 0.555), [gat], dak(g, nok))
    for g in (arm_zw, arm_zo, arm_no, arm_nw):
        banden(g, (2.78, 3.33))
        if g.L > 3:
            vlak(g, g.L / 2 + 0.2, g.L / 2 + 0.85, 2.56, 3.43, "stuc", WITSTEEN, 0.03)

    # schip: ramen tussen de steunberen aan de noordkant; aan de zuidkant zijn er op de kaart geen steunberen
    for x in (1.0, 1.0 + 3.35, 1.0 + 6.7, 1.0 + 10.05):
        steenraam(schip_z, x + 1.05, 2.62, 1.15, 2.95)
    for x, b in ((n0 - 14.59, 0.76),):
        steunbeer(schip_n1, x, b, 0.32, 0.26)
    for x, b in ((p0 - 10.90, 0.63), (p0 - 7.80, 0.65), (p0 - 4.26, 0.78)):
        steunbeer(schip_n2, x, b, 0.32, 0.26)
    steenraam(schip_n1, n0 - 16.18, 2.62, 1.15, 2.95)
    for s in (9.35, 6.03):
        steenraam(schip_n2, p0 - s, 2.62, 1.15, 2.95)
    dubbeldeur(por_n, por_n.L / 2, DEUR_N, 2.1)
    for g in (por_o, por_w):
        vlak(g, g.L / 2 - 0.18, g.L / 2 + 0.18, 1.5, 2.3, "dakleer", IJZER, 0.02)

    # zinken regenpijpen in de binnenhoeken en op het westeinde
    for g, x in (
        (koor[4], koor[4].L - 0.14),
        (koor[0], 0.14),
        (schip_n1, 0.14),
        (schip_z, schip_z.L - 0.14),
        (schip_n2, schip_n2.L - 0.2),
    ):
        buis(pt(g, x, 0.05, 0.13), pt(g, x, 6.0, 0.13), 0.05, "verf", ZINK, k, 7)
        buis(pt(g, x, 6.0, 0.13), pt(g, x, 6.2, 0.22), 0.05, "verf", ZINK, k, 7)
        for z in (1.2, 3.0, 4.8):
            kist(g, x - 0.075, x + 0.075, z, z + 0.04, 0.19, "verf", (0.30, 0.31, 0.33), 0.0, "tnewb")

    # galmkast op de nok van het schip
    c, b, h0, h1 = 13.0, 0.92, 11.75, 13.05
    q = [
        (c - b / 2, km.MIDDEN - b / 2),
        (c + b / 2, km.MIDDEN - b / 2),
        (c + b / 2, km.MIDDEN + b / 2),
        (c - b / 2, km.MIDDEN + b / 2),
    ]
    lijst(q, [(-0.05, h0 - 0.75), (-0.05, h1)], "verf", (0.03, 0.033, 0.04), k, dicht=True)
    for z in np.arange(h0 + 0.10, h1 - 0.06, 0.145):
        lijst(q, [(0.03, z), (0.03, z + 0.015), (-0.05, z + 0.10)], "verf", DONKERLOOD, k, dicht=True)
    lijst(q, [(0.0, h0 - 0.75), (0.0, h0 + 0.10), (-0.05, h0 + 0.12)], "verf", DONKERLOOD, k, dicht=True)
    lijst(q, [(-0.02, h1), (0.09, h1), (0.09, h1 + 0.05), (-b / 2, h1 + 0.16)], "verf", LOOD, k, dicht=True)

    # bekroning van het koor: een steen op de punt en een windvaan
    e = 0.24
    q = [(ap - e, mk - e), (ap + e, mk - e), (ap + e, mk + e), (ap - e, mk + e)]
    lijst(q, [(0, 11.65), (0, 12.32), (0.05, 12.36), (0.05, 12.44), (-e, 12.62)], "stuc", NATUUR, k, dicht=True)
    A = np.array([*km.wereld(ap, mk), 12.5])
    buis(A, A + [0, 0, 1.75], 0.022, "dakleer", IJZER, k, 5)
    r = np.array([*km.hoek((-0.9, -0.43)), 0])
    w = lambda x, z: A + r * x + np.array([0, 0, z])
    plaat(
        [w(0.02, 1.32), w(0.42, 1.38), w(0.34, 1.47), w(0.42, 1.58), w(0.02, 1.62)],
        np.cross((0, 0, 1), r),
        "verf",
        GOUD,
        k,
        True,
    )
    return gevel_n


# ---------- de toren ----------
GALM = (15.17, 1.08, 2.26, 0.62)  # dorpel, breedte, hoogte, boog
STREK = 0.38  # twee lagen staande steen om de boog


def ankers(g, c, hoogten, e=0.86):
    """muurankers: smeedijzeren staven die de balken vasthouden"""
    for z0, z1 in hoogten:
        for s in (c - e, c + e):
            kist(g, s - 0.028, s + 0.028, z0, z1, 0.055, "dakleer", IJZER, 0.0, "tnewb")


def galmgat(g, c, k):
    z0, w, h, r = GALM
    R = omtrek(c, z0, w, h, r)
    d = 0.42
    dagkant(g, R, 0.0, -d, *GEEL, ao=(0.95, 0.45), sla=(0,))
    # afzaat: de onderkant loopt schuin naar buiten af
    BK.quad(
        (
            pt(g, R[0][0], z0, 0.03),
            pt(g, R[1][0], z0, 0.03),
            pt(g, R[1][0], z0 + 0.16, -d),
            pt(g, R[0][0], z0 + 0.16, -d),
        ),
        ((0, 0), (w, 0), (w, d), (0, d)),
        LI["stuc"],
        NATUUR,
        k=k,
    )
    kist(g, R[0][0] - 0.05, R[1][0] + 0.05, z0 - 0.09, z0, 0.05, "stuc", NATUUR, f="tnewb")
    krans(g, c, z0, w, h, r, "steen_licht", BOOGSTEEN, lagen=2, b=STREK / 2)
    a, b = c - w / 2 - 0.25, c + w / 2 + 0.25
    # galmborden: brede planken die schuin naar buiten hangen
    hout = (0.62, 0.62, 0.62)
    for z in (z0 + 0.10, z0 + 0.66, z0 + 1.22, z0 + 1.78):
        o, i, y = -0.08, -0.46, z + 0.40
        BK.quad(
            (pt(g, a, z, o), pt(g, b, z, o), pt(g, b, y, i), pt(g, a, y, i)),
            ((0, 0), (1.6, 0), (1.6, 0.55), (0, 0.55)),
            LI["hout_schutting"],
            hout,
            k=k,
            ao=(0.9, 0.9, 0.45, 0.45),
        )
        BK.quad(
            (pt(g, a, z - 0.045, o), pt(g, b, z - 0.045, o), pt(g, b, z, o), pt(g, a, z, o)),
            ((0, 0), (1.6, 0), (1.6, 0.05), (0, 0.05)),
            LI["hout_schutting"],
            hout,
            k=k,
            ao=(0.8,) * 4,
        )
        BK.quad(
            (pt(g, b, z - 0.045, o), pt(g, a, z - 0.045, o), pt(g, a, y - 0.045, i), pt(g, b, y - 0.045, i)),
            ((0, 0), (1.6, 0), (1.6, 0.55), (0, 0.55)),
            LI["hout_schutting"],
            hout,
            k=k,
            ao=(0.35,) * 4,
        )


def nis(g, c, z0, w, h, r=0.8, d=0.13, dubbel=False):
    """dichte spitsboognis; dubbel = twee smalle nissen onder een boog, met een stijl ertussen"""
    R = omtrek(c, z0, w, h, r)
    dagkant(g, R, 0.0, -d, *GEEL, ao=(1.0, 0.62), sla=(0,))
    BK.quad(
        (
            pt(g, c - w / 2, z0, 0.02),
            pt(g, c + w / 2, z0, 0.02),
            pt(g, c + w / 2, z0 + 0.10, -d),
            pt(g, c - w / 2, z0 + 0.10, -d),
        ),
        ((0, 0), (w, 0), (w, d), (0, d)),
        LI["stuc"],
        NATUUR,
        k=g.k,
    )
    diep = (GEEL[0], tuple(x * 0.93 for x in GEEL[1]))
    if not dubbel:
        vul(g, R, (), -d, *diep, ao=0.86)
        return
    b = 0.17
    v = (w - 3 * b) / 2
    klein = [omtrek(c + sd * (v + b) / 2, z0 + 0.06, v, h - w * 0.62, r) for sd in (-1, 1)]
    zr = boog(w, h, r)[0]
    klein.append([(c + 0.19 * math.cos(a), z0 + zr + 0.62 + 0.19 * math.sin(a)) for a in np.arange(12) * math.pi / 6])
    vul(g, R, klein, -d, *GEEL, ao=0.92)
    for q in klein:
        dagkant(g, q, -d, -d - 0.13, *GEEL, ao=(0.9, 0.55))
        vul(g, q, (), -d - 0.13, *diep, ao=0.76)


def cijfer(tekst):
    """romeins cijfer als streepjes (x0, y0, x1, y1) in een vak van 1 hoog, met het midden op 0"""
    br = dict(I=0.26, V=0.62, X=0.62)
    x = -sum(br[c] for c in tekst) / 2
    uit = []
    for c in tekst:
        a, b = x + 0.09, x + br[c] - 0.09
        m = (a + b) / 2
        if c == "I":
            uit.append((m, 0, m, 1))
        elif c == "V":
            uit += [(a, 1, m, 0), (b, 1, m, 0)]
        else:
            uit += [(a, 1, b, 0), (a, 0, b, 1)]
        x += br[c]
    return uit


CIJFERS = "XII I II III IIII V VI VII VIII IX X XI".split()


def wijzerplaat(g, k):
    """vierkante loden plaat met vergulde cijfers, voor de voet van de spits. De wijzers draaien mee in src/torenklok.js"""
    c, z = g.L / 2, km.KLOKHOOGTE
    b, h = 1.0, 1.08
    d1 = km.KLOKUIT  # g ligt in het hart van de spits
    d0 = d1 - 0.55
    x0, x1, y0, y1 = c - b, c + b, z - h, z + h
    vlak(g, x0, x1, y0, y1, "stuc", PLAAT, d1)
    for s, n in ((x0, 0), (x1, 1)):
        q = (pt(g, s, y0, d0), pt(g, s, y0, d1), pt(g, s, y1, d1), pt(g, s, y1, d0))
        BK.quad(
            q if n == 0 else (q[1], q[0], q[3], q[2]),
            ((0, 0), (0.55, 0), (0.55, 2 * h), (0, 2 * h)),
            LI["stuc"],
            tuple(x * 0.8 for x in PLAAT),
            k=k,
        )
    BK.quad(
        (
            pt(g, x0 - 0.04, y1 - 0.02, d1 + 0.05),
            pt(g, x1 + 0.04, y1 - 0.02, d1 + 0.05),
            pt(g, x1 + 0.04, y1 + 0.17, d0),
            pt(g, x0 - 0.04, y1 + 0.17, d0),
        ),
        ((0, 0), (2 * b, 0), (2 * b, 0.6), (0, 0.6)),
        LI["verf"],
        LOOD,
        k=k,
    )
    kist(g, x0 - 0.04, x1 + 0.04, y1 - 0.06, y1 - 0.02, d1 + 0.05, "verf", LOOD, d1 - 0.02, "nbew")
    for a, e, u, v in ((x0, x1, y0, y0 + 0.05), (x0, x0 + 0.05, y0, y1 - 0.06), (x1 - 0.05, x1, y0, y1 - 0.06)):
        vlak(g, a, e, u, v, "verf", LOOD, d1 + 0.02)
    f = lambda x, y, o: pt(g, c + x, z + y, d1 + o)
    dun = lambda P, t: BK.poly(
        P, [[0, 1, 2], [0, 2, 3]], (*g.n, 0), [(0, 0), (1, 0), (1, 1), (0, 1)], LI["verf"], t, k=k
    )
    H = 0.25  # hoogte van een cijfer
    for i, tekst in enumerate(CIJFERS):
        a = math.radians(30 * i)
        op, re = np.array([math.sin(a), math.cos(a)]), np.array([math.cos(a), -math.sin(a)])
        for u0, v0, u1, v1 in cijfer(tekst):
            p = re * (u0 * H) + op * (0.88 + (v0 - 0.5) * H)
            q = re * (u1 * H) + op * (0.88 + (v1 - 0.5) * H)
            e = q - p
            n = np.array([-e[1], e[0]]) / np.hypot(*e) * 0.024
            V = [p - n, q - n, q + n, p + n]
            V = V if Polygon(V).exterior.is_ccw else V[::-1]
            dun([f(*v, 0.02) for v in V], GOUD)
    for i in range(60):  # minuten
        a = math.radians(6 * i)
        op, re = np.array([math.sin(a), math.cos(a)]), np.array([math.cos(a), -math.sin(a)])
        l = 0.055 if i % 5 == 0 else 0.03
        V = [op * 0.66 - re * 0.011, op * 0.66 + re * 0.011, op * (0.66 + l) + re * 0.011, op * (0.66 + l) - re * 0.011]
        V = V if Polygon(V).exterior.is_ccw else V[::-1]
        dun([f(*v, 0.02) for v in V], GOUD)


def romp(k):
    """vier muren met gaten voor galmgaten, nissen en de ingang"""
    G = {
        "w": Muur((0, T_), (0, 0), k),
        "z": Muur((0, 0), (T_, 0), k),
        "o": Muur((T_, 0), (T_, T_), k),
        "n": Muur((T_, T_), (0, T_), k),
    }
    top = km.ROMP
    dak = lambda t: km.NOK - abs(t - km.MIDDEN) * (km.NOK - km.GOOT) / (km.SCHIP[3] - km.MIDDEN) - 0.15
    s0 = km.SCHIP[0]
    a, b, _ = km.TRAP
    trap = km.TRAPDAK[0] - 0.12
    onder = {  # waar het schip en het traptorentje tegen de toren staan, begint de muur pas boven het dak
        "w": [(0, 0), (T_, 0)],
        "z": [(0, 0), (a, 0), (a, trap), (b, trap), (b, dak(0)), (T_, dak(0))],
        "o": [(0, dak(0)), (km.MIDDEN, dak(km.MIDDEN)), (T_, dak(T_))],
        "n": [(0, dak(T_)), (T_ - s0, dak(T_)), (T_ - s0, 0), (T_, 0)],
    }
    groep = ((1.49, 0.90, 3.50, False), (3.13, 1.73, 3.90, True))  # smalle nis en een brede met een stijl
    nissen = {
        "n": [(c, 9.95, w, h, d) for c, w, h, d in groep],
        "z": [(T_ - c, 9.95, w, h, d) for c, w, h, d in groep],
        "w": [(M_, 8.6, 1.73, 5.1, True)],
        "o": [],
    }
    for z, g in G.items():
        q0, w, h, r = GALM
        gat = [omtrek(M_, q0, w, h, r, dik=STREK)]
        for c, y, b_, e, d in nissen[z]:
            gat.append(omtrek(c, y, b_, e, 0.8))
        if z == "w":
            gat.append(omtrek(M_, 0.0, *POORT, dik=STREK))
        buiten = [*onder[z], (T_, top), (0, top)]
        if z == "w":  # de ingang gaat tot de grond: dan is het geen gat maar een hap uit de onderkant
            p = gat.pop()
            buiten = [(0, 0), p[0], *p[:1:-1], p[1], (T_, 0), (T_, top), (0, top)]
        vul(g, buiten, gat, 0.0, *GEEL)
        galmgat(g, M_, k)
        for c, y, b_, e, d in nissen[z]:
            nis(g, c, y, b_, e, dubbel=d)
        laag_ = (13.63, 14.73) if z in "ow" else (13.98, 14.75)
        ankers(g, M_, [(17.42, 18.12), (15.64, 16.90), laag_])
    # donkere kern achter de galmgaten, anders kijk je dwars door de toren
    e = 0.50
    P = [(e, e), (T_ - e, e), (T_ - e, T_ - e), (e, T_ - e)]
    lijst(P, [(0, GALM[0] - 0.5), (0, top - 0.1)], "verf", (0.010, 0.010, 0.012), k, dicht=True)
    ingang(G["w"], k)
    # plint en een loodstrook waar het dak tegen de toren komt
    for P in ([(s0, T_), (0, T_), (0, M_ + POORT[0] / 2)], [(0, M_ - POORT[0] / 2), (0, 0), (a, 0)]):
        lijst(P, [(0.06, -0.1), (0.06, 0.62), (0.0, 0.70)], "stuc", GRIJS, k, ao=0.9)
    for g, P in (
        (G["o"], [(0, dak(0) + 0.15), (km.MIDDEN, dak(km.MIDDEN) + 0.15), (T_, dak(T_) + 0.15)]),
        (G["n"], [(0, dak(T_) + 0.15), (T_ - s0, dak(T_) + 0.15)]),
        (G["z"], [(b, dak(0) + 0.15), (T_, dak(0) + 0.15)]),
    ):
        for (x0, z0), (x1, z1) in zip(P[:-1], P[1:]):
            l = math.hypot(x1 - x0, z1 - z0)
            BK.quad(
                (
                    pt(g, x0, z0 - 0.05, 0.03),
                    pt(g, x1, z1 - 0.05, 0.03),
                    pt(g, x1, z1 + 0.18, 0.03),
                    pt(g, x0, z0 + 0.18, 0.03),
                ),
                ((0, 0), (l, 0), (l, 0.23), (0, 0.23)),
                LI["verf"],
                tuple(x * 0.8 for x in LOOD),
                n=(*g.n, 0),
                k=k,
            )
    return G


def ingang(g, k):
    """de westingang: deuren en een raam samen in een diepe spitsboog"""
    (w, h, r), d = POORT, 0.42
    R = omtrek(M_, 0.0, w, h, r)
    dagkant(g, R, 0.0, -d, *GEEL, ao=(1.0, 0.55), sla=(0,))
    krans(g, M_, 0.0, w, h, r, "steen_licht", BOOGSTEEN, lagen=2, b=STREK / 2, n=6)
    vul(g, R, (), -d, GEEL[0], tuple(x * 0.95 for x in GEEL[1]), ao=0.85)
    dubbeldeur(g, M_, DEUR_W, 2.55, -d + 0.02, koz=NATUUR, stoep=False)
    ruit(g, M_, 3.05, 1.30, 1.85, 0.85, "kerk", (0.60, 0.60, 0.60), -d + 0.03)
    Q = omtrek(M_, 3.05, 1.50, 2.0, 0.85)
    strook(g, [Q[1], *Q[2:], Q[0]], 0.12, -d + 0.06, "stuc", NATUUR, 0.03)
    kist(g, M_ - 0.8, M_ + 0.8, 2.92, 3.05, -d + 0.12, "stuc", NATUUR, -d, "tnewb")
    kist(g, M_ - 1.5, M_ + 1.5, 0, 0.12, 0.75, "tegels", (0.9, 0.9, 0.9))


def omloop(k):
    """natuurstenen rand, ijzeren hek en vlaggenmast"""
    V = [(0, 0), (T_, 0), (T_, T_), (0, T_)]
    top = km.ROMP
    lijst(
        V,
        [(0.0, top - 0.08), (0.05, top - 0.04), (0.05, top), (0.09, top + 0.02), (0.09, top + 0.15)],
        "stuc",
        (0.60, 0.57, 0.48),
        k,
        dicht=True,
    )
    lijst(V, [(0.09, top + 0.15), (-0.12, top + 0.18)], "stuc", (0.52, 0.50, 0.30), k, dicht=True)  # daar groeit mos op
    lijst(V, [(-0.12, top + 0.18), (-0.80, top + 0.20)], "verf", tuple(x * 0.6 for x in LOOD), k, dicht=True)
    v = top + 0.17
    i = 0.05
    hoek = [(i, i), (T_ - i, i), (T_ - i, T_ - i), (i, T_ - i)]
    for a, b in zip(hoek, hoek[1:] + hoek[:1]):
        A, B_ = km.wereld(*a), km.wereld(*b)
        l = float(np.hypot(*(B_ - A)))
        u = (B_ - A) / l
        n = np.array([u[1], -u[0]])
        doos = lambda s, z, b_, d, h, f="nsew": BK.doos(
            (*(A + u * s + n * d / 2), z), u * b_, -n * d, h, LI["dakleer"], IJZER, k=k, faces=f
        )
        for z, h in ((v + 0.90, 0.04), (v + 0.10, 0.03), (v + 0.74, 0.02)):
            doos(0, z, l, 0.035, h, "tnsb")
        m = 4
        for j in range(m):
            doos(l * j / m - 0.02, v - 0.03, 0.04, 0.04, 1.0, "nsewt")
        q = 32
        for j in range(q):
            if j % (q // m):
                doos(l * j / q - 0.010, v + 0.11, 0.020, 0.020, 0.79)
    P = np.array([*km.wereld(T_ - 0.33, 0.30), v])
    buis(P, P + [0, 0, 7.1], 0.055, "verf", (1.05, 1.05, 1.02), k, 8, 0.032)
    bol(P + [0, 0, 7.16], 0.08, "verf", GOUD, k, 8, 4)


def achthoek(r, m):
    """hoekpunten van een achthoek in kerkmaat, r = halve breedte tussen twee zijden; de zijden kijken naar noord, oost, zuid, west"""
    R = r / math.cos(math.pi / 8)
    return [(m[0] + R * math.cos(a), m[1] + R * math.sin(a)) for a in (np.arange(8) + 0.5) * math.pi / 4 - math.pi / 2]


def spits_(k):
    """achtkante naaldspits met leien, loden hoekkepers, een bol, een kruis en een haan"""
    m = km.SPITSMIDDEN
    z0, z1, zt = km.ROMP + 0.42, km.SPITS - 1.0, km.SPITS
    br = lambda z: km.SPITSBREED * (zt - z) / (zt - z0)
    lood = tuple(x * 0.9 for x in LOOD)
    lijst(
        achthoek(br(z0), m),
        [(0.14, km.ROMP + 0.17), (0.12, km.ROMP + 0.22), (0.02, z0 + 0.02)],
        "verf",
        lood,
        k,
        dicht=True,
    )
    A, B_ = achthoek(br(z0), m), achthoek(br(z1), m)
    W3 = lambda p, z: np.array([*km.wereld(*p), z])
    no = []
    for i in range(8):
        j = (i + 1) % 8
        a, b, c, d = W3(A[i], z0), W3(A[j], z0), W3(B_[j], z1), W3(B_[i], z1)
        n = np.cross(b - a, d - a)
        n /= np.linalg.norm(n)
        no.append(n)
        x = np.linalg.norm(b - a) / 2 * LEI
        y = np.linalg.norm((c + d) / 2 - (a + b) / 2) * LEI
        e = np.linalg.norm(c - d) / 2 * LEI
        o = 0.41 * i  # elke zijde een ander stuk van de leien
        BK.quad(
            (tuple(a), tuple(b), tuple(c), tuple(d)),
            ((o - x, 0), (o + x, 0), (o + e, y), (o - e, y)),
            LI["lei"],
            (1.28, 1.26, 1.22),
            n=tuple(n),
            k=k,
            ao=(0.86, 0.86, 1, 1),
        )
    for i in range(8):
        keper(W3(A[i], z0 + 0.02), W3(B_[i], z1), no[i - 1], no[i], 0.085, "verf", LOOD, k, 0.035)
    lijst(
        achthoek(br(z1), m), [(0.05, z1 - 0.12), (0.05, z1 + 0.05), (-br(z1) + 0.035, zt)], "verf", lood, k, dicht=True
    )
    C = W3(m, zt)
    buis(C - [0, 0, 0.1], C + [0, 0, 0.42], 0.06, "verf", lood, k, 8)
    bol(C + [0, 0, 0.62], 0.21, "verf", GOUD, k, 12, 8)
    r = np.array([*km.hoek((1, 0)), 0])
    q = np.cross((0, 0, 1), r)
    p = lambda x, z: C + r * x + np.array([0, 0, z])
    buis(p(0, 0.8), p(0, 1.92), 0.030, "dakleer", IJZER, k, 6, 0.02)
    buis(p(-0.42, 1.36), p(0.42, 1.36), 0.024, "dakleer", IJZER, k, 6)
    for a, b in ((-1, -1), (-1, 1), (1, -1), (1, 1)):  # krullen in de oksels van het kruis
        c = [(0.30 * a * math.sin(f), 1.36 + 0.30 * b * (1 - math.cos(f))) for f in np.linspace(0, math.pi / 2, 5)]
        c = [(a * 0.30 - x, 2 * 1.36 + b * 0.30 - z) for x, z in c]
        for u, v in zip(c[:-1], c[1:]):
            buis(p(*u), p(*v), 0.013, "dakleer", IJZER, k, 4)
    for x, z in ((-0.44, 1.36), (0.44, 1.36)):
        bol(p(x, z), 0.035, "verf", GOUD, k, 6, 4)
    # de haan kijkt in de wind, die hier meestal uit het westzuidwesten komt
    r = np.array([*km.hoek((-0.95, -0.31)), 0])
    r /= np.linalg.norm(r)
    haan = [
        (0.27, 0.40),
        (0.33, 0.36),
        (0.28, 0.33),
        (0.25, 0.25),
        (0.18, 0.14),
        (0.05, 0.08),
        (0.02, 0.0),
        (-0.02, 0.0),
        (-0.06, 0.09),
    ]
    haan += [
        (-0.16, 0.15),
        (-0.27, 0.14),
        (-0.36, 0.22),
        (-0.39, 0.34),
        (-0.33, 0.45),
        (-0.25, 0.47),
        (-0.27, 0.36),
        (-0.20, 0.27),
    ]
    haan += [(-0.06, 0.25), (0.08, 0.28), (0.14, 0.40), (0.17, 0.48), (0.20, 0.45), (0.23, 0.49), (0.25, 0.44)]
    s = 1.05
    plaat([C + r * (x * s) + np.array([0, 0, 1.88 + z * s]) for x, z in haan], np.cross((0, 0, 1), r), "verf", GOUD, k)


def traptoren(k):
    """het torentje met de wenteltrap tegen de zuidkant: spleten voor het licht en een loden rand"""
    a, b, t = km.TRAP
    zw, zz = Muur((a, 0), (a, t), k), Muur((a, t), (b, t), k)
    for z in (2.2, 4.9, 7.4):
        for g in (zz,):
            vlak(g, g.L / 2 - 0.18, g.L / 2 + 0.18, z - 0.08, z + 0.78, "stuc", NATUUR, 0.02)
            vlak(g, g.L / 2 - 0.08, g.L / 2 + 0.08, z, z + 0.70, "verf", (0.015, 0.015, 0.018), 0.035)
    lijst([(a, 0), (a, t), (b, t)], [(0.05, -0.1), (0.05, 0.60), (0, 0.66)], "stuc", GRIJS, k, kop=False, ao=0.9)
    hoog, hel = km.TRAPDAK
    y = hoog + hel * t
    lijst(
        [(a, t), (b, t)], [(0.0, y - 0.16), (0.10, y - 0.14), (0.12, y - 0.02), (0.0, y + 0.05)], "verf", DONKERLOOD, k
    )
    BK.quad(
        (
            pt(zw, 0, hoog - 0.14, 0.05),
            pt(zw, -t, y - 0.14, 0.05),
            pt(zw, -t, y + 0.05, 0.05),
            pt(zw, 0, hoog + 0.05, 0.05),
        ),
        ((0, 0), (1.3, 0), (1.3, 0.19), (0, 0.19)),
        LI["verf"],
        LOOD,
        k=k,
    )
    BK.quad(
        (
            pt(zw, 0, hoog + 0.05, 0.05),
            pt(zw, -t, y + 0.05, 0.05),
            pt(zw, -t, y + 0.05, -0.12),
            pt(zw, 0, hoog + 0.05, -0.12),
        ),
        ((0, 0), (1.3, 0), (1.3, 0.17), (0, 0.17)),
        LI["verf"],
        LOOD,
        k=k,
    )


def merk(p):
    """vooraf: wat huis.py bij deze kerk niet zelf moet tekenen"""
    p.strak = True  # goten, windveren en nokken staan hieronder
    for i in p.fi:
        f = FA[i]
        if f.o[:, 2].min() > 15:
            f.eigen = True  # de muren van de toren ook, met gaten erin
        elif abs(f.o[:, 2].max() - km.TRAPDAK[0]) < 0.05:
            f.steen = GEEL


def dorpskerk(p):
    k = BK.key(*p.c)
    kerkbouw(k)
    G = romp(k)
    omloop(k)
    spits_(k)
    traptoren(k)
    x, y = km.SPITSMIDDEN
    for r in (1, -1):
        wijzerplaat(Muur((x, y - r), (x, y + r), k), k)
    p.deur = (pt(G["w"], M_, 0, 1.0), G["w"].n)
