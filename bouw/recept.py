"""Gevels zoals ze er staan, per straat en bouwjaar en per los gebouw. Bron: docs/waarnemingen.md, alles zelf nagebouwd."""

from gevel import *
import gevel

c_ = lambda b: (lambda r, g, bl: tuple(float(x) for x in np.clip(np.array([r, g, bl]) / b, 0, 2)))
VF, RB = c_(0.69), c_(0.56)  # absolute kleur -> tint voor verf/kozijn en voor planken
KL = dict(
    wit=(0.70, 0.70, 0.67),
    creme=(0.62, 0.55, 0.40),
    groen=(0.020, 0.060, 0.038),
    flesgroen=(0.011, 0.034, 0.024),
    navy=(0.018, 0.028, 0.062),
    zwart=(0.017, 0.017, 0.019),
    antraciet=(0.045, 0.048, 0.052),
    bruin=(0.10, 0.045, 0.022),
    donkerrood=(0.13, 0.018, 0.015),
    grijs=(0.30, 0.31, 0.32),
    zink=(0.26, 0.28, 0.30),
    helblauw=(0.035, 0.075, 0.42),
    paars=(0.125, 0.145, 0.30),
    teal=(0.022, 0.060, 0.068),
    mosterd=(0.42, 0.27, 0.08),
    oranje=(0.42, 0.13, 0.03),
    blauw=(0.03, 0.07, 0.20),
    leem=(0.38, 0.33, 0.24),
    roodbruin=(0.15, 0.062, 0.042),
    babyblauw=(0.38, 0.62, 0.80),
)
V = lambda n: VF(*KL[n])
R = lambda n: RB(*KL[n])


def bekleed(g, s0, s1, z0, z1, m, t, o=0.016):
    """vlak op de gevel dat de daklijn volgt"""
    s0, s1 = max(0.0, s0), min(g.L, s1)
    for k in range(0, len(g.S), 2):
        a, b, za, zb = g.S[k], g.S[k + 1], g.Z[k], g.Z[k + 1]
        if b < a:
            a, b, za, zb = b, a, zb, za
        x0, x1 = max(a, s0), min(b, s1)
        if x1 - x0 < 0.02:
            continue
        f = lambda x: za + (zb - za) * (x - a) / (b - a)
        xs = [x0, x1]
        for z in (z0, z1):
            if (za - z) * (zb - z) < 0:
                xc = a + (z - za) / (zb - za) * (b - a)
                if x0 + 0.01 < xc < x1 - 0.01:
                    xs.append(xc)
        xs.sort()
        for u, v in zip(xs[:-1], xs[1:]):
            tu, tv = min(f(u), z1), min(f(v), z1)
            if max(tu, tv) <= z0 + 0.015:
                continue
            tu, tv = max(tu, z0 + 0.001), max(tv, z0 + 0.001)
            BK.quad(
                (pt(g, u, z0, o), pt(g, v, z0, o), pt(g, v, tv, o), pt(g, u, tu, o)),
                ((u, z0), (v, z0), (v, tv), (u, tu)),
                LI[m],
                t,
                n=(*g.n, 0),
                k=g.k,
            )


def zijvlak(g, s, d, kant):  # hulpgevel haaks op de gevel, voor erkers en luifels
    q = Gevel()
    q.k = g.k
    q.L = d
    q.p = g.p
    if kant < 0:
        q.a = np.array(pt(g, s, 0, 0.0)[:2])
        q.u = g.n
        q.n = -g.u
        q.a, q.u = q.a + g.n * d, -g.n
    else:
        q.a = np.array(pt(g, s, 0, 0.0)[:2])
        q.u = g.n
        q.n = g.u
    q.S = np.array([0.0, d])
    q.Z = np.array([99.0, 99.0])
    q.zmin = q.zmax = 99.0
    return q


def delen(g, sprong=1.15):
    """gevel knippen waar de goothoogte verspringt: garage of aanbouw naast het huis"""
    q = sorted(
        (
            min(g.S[k], g.S[k + 1]),
            max(g.S[k], g.S[k + 1]),
            *((g.Z[k], g.Z[k + 1]) if g.S[k] <= g.S[k + 1] else (g.Z[k + 1], g.Z[k])),
        )
        for k in range(0, len(g.S), 2)
        if abs(g.S[k] - g.S[k + 1]) > 0.03
    )
    if not q:
        return [g]
    Z = [[q[0]]]
    for a, b in zip(q[:-1], q[1:]):
        Z.append([b]) if abs(b[2] - a[3]) > sprong else Z[-1].append(b)
    while len(Z) > 1:  # smalle reepjes bij de buurman
        w = [z[-1][1] - z[0][0] for z in Z]
        i = int(np.argmin(w))
        if w[i] > 0.45:
            break
        j = (
            i - 1
            if i and (i == len(Z) - 1 or abs(Z[i - 1][-1][3] - Z[i][0][2]) < abs(Z[i + 1][0][2] - Z[i][-1][3]))
            else i + 1
        )
        i, j = min(i, j), max(i, j)
        Z[i] += Z.pop(j)
    if len(Z) < 2:
        return [g]
    R_ = []
    for z in Z:
        h = Gevel()
        h.__dict__.update(g.__dict__)
        s0, s1 = z[0][0], z[-1][1]
        h.a = np.array(g.a) + np.array(g.u) * s0
        h.L = s1 - s0
        h.S = np.array([v for t in z for v in (t[0] - s0, t[1] - s0)])
        h.Z = np.array([v for t in z for v in (t[2], t[3])])
        h.zmin, h.zmax = h.Z.min(), h.Z.max()
        h.m = h.a + np.array(g.u) * h.L / 2
        h.links = s0 > 0.3
        h.rechts = s1 < g.L - 0.3
        R_.append(h)
    return R_


def is_goot(g):  # rechte bovenrand, dus een gootgevel en geen topgevel
    return g.L > 0.8 and g.zmax - ztop(g, 0.1, g.L - 0.1) < 0.4


def buurkant(p, g):
    """1 als de buren (zelfde blok) rechts van deze gevel zitten, -1 links, 0 als het huis los staat"""
    b = [q for q in gp.get(p.g, []) if q is not p and np.hypot(*(q.c - p.c)) < 16]
    if not b:
        return 0
    q = min(b, key=lambda q: np.hypot(*(q.c - p.c)))
    return 1 if (q.c - p.c) @ g.u > 0 else -1


def plekken_op(p, g, lijst):
    """plek van dakkapellen: 0..1 deel van de breedte, negatief = meters vanaf de muur met de buren"""
    uit = []
    for f, w, *rest in lijst:
        x = f * g.L if f >= 0 else (g.L + f if buurkant(p, g) > 0 else -f)
        w = min(w, g.L - 0.1)
        uit.append((float(np.clip(x, w / 2, g.L - w / 2)), w, *rest))
    return uit


def kapelkist(g, p, x, w, z0, z1, d, cel):
    """dakkapel in een mansardekap: kist met raam en een plat dakje"""
    m, t = p.kap or ("verf", WIT)
    kist(g, x - w / 2, x + w / 2, z0, z1, d + 0.06, m, t, 0, "new")
    kist(g, x - w / 2 - 0.1, x + w / 2 + 0.1, z1, z1 + 0.12, d + 0.18, "verf", p.st.goot, 0, "tnewb")
    raam(g, cel, x - w / 2 + 0.07, z0 + 0.1, w - 0.14, z1 - z0 - 0.18, p.st.koz, None, d + 0.075)


def mansarde(g, p, z, kapellen=()):
    """steil onderste dakvlak van een mansardekap: pannen vanaf hoogte z, iets naar buiten, met goot eronder"""
    L, ov, t = g.L, 0.42, ztop(g, 0.05, g.L - 0.05)
    hs = math.hypot(t - z, ov - 0.05)
    n = np.array([*(np.array(g.n) * (t - z)), ov - 0.05])
    n /= np.linalg.norm(n)
    gt = p.st.goot
    BK.quad(
        (pt(g, 0, z, ov), pt(g, L, z, ov), pt(g, L, t + 0.03, 0.05), pt(g, 0, t + 0.03, 0.05)),
        ((0, 0), (L, 0), (L, hs), (0, hs)),
        LI[p.pan],
        p.pt,
        n=tuple(n),
        k=g.k,
    )
    BK.quad(
        (pt(g, 0, z, 0), pt(g, L, z, 0), pt(g, L, z, ov), pt(g, 0, z, ov)),
        ((0, 0), (L, 0), (L, ov), (0, ov)),
        LI["verf"],
        tuple(np.array(gt) * 0.9),
        n=(0, 0, -1),
        k=g.k,
        ao=(0.5, 0.5, 0.8, 0.8),
    )
    kist(g, -0.05, L + 0.05, z - 0.13, z, 0.13, "verf", gt, ov - 0.02, "tnewb")
    for s, sg in ((0.0, -1), (L, 1)):  # zijkantjes dicht
        a, b = pt(g, s, z, 0), pt(g, s, z, ov)
        c, e = pt(g, s, t, 0.05), pt(g, s, t, 0)
        q = (a, b, c, e) if sg < 0 else (b, a, e, c)
        BK.quad(q, ((0, 0), (ov, 0), (0.05, t - z), (0, t - z)), LI["verf"], gt, n=(*(np.array(g.u) * sg), 0), k=g.k)
    for x, w, cel in plekken_op(p, g, kapellen):
        z0 = z + 0.5
        kapelkist(g, p, x, w, z0, min(z0 + 1.45, t - 0.14), ov, cel)


def derde_laag(g, p):
    """bovenste verdieping met planken bekleed, zoals de brede dakopbouwen uit de jaren vijftig en zestig"""
    z = 5.36
    bekleed(g, 0, g.L, z, 99, *p.kap, 0.05)
    s = [x for x in np.arange(0, g.L + 0.01, 0.1) if ztop(g, max(0, x - 0.05), min(g.L, x + 0.05)) > z]
    if s:  # lijst alleen waar de muur zo hoog is
        kist(g, min(s), min(g.L, max(s) + 0.05), z - 0.07, z, 0.08, "verf", p.st.goot, 0, "tnb")
    n = max(1, round(g.L / 2.7))
    w = min(1.95, g.L / n - 0.5)
    for i in range(n):
        x = (i + 0.5) * g.L / n - w / 2
        h = min(1.25, ztop(g, x, x + w) - z - 0.6)
        if h > 0.5 and w > 0.7:
            raam(g, (p.kraam or ("slaap", 0))[0], x, z + 0.42, w, h, WIT, None, 0.062)


class H:
    """een gevel met x in meters vanaf links (of rechts als hij gespiegeld is), geschaald op de breedte in het recept"""

    kap = False  # waar: boven deze gevel begint een mansardekap

    def __init__(s, g, p, ref=None, sp=False):
        s.g, s.p, s.L, s.sp, s.r = g, p, g.L, sp, p.rr
        s.k = g.L / ref if ref else 1.0
        s.t = ztop(g, 0.25, g.L - 0.25) if g.L > 0.8 else g.zmax
        s.weg = 0.22 if p.pan == "riet" else 0.0  # zoveel van de muur verdwijnt onder een rieten dak
        s.t -= min(s.weg, max(0.0, s.t - 2.06))

    def X(s, a, w):
        a, w = a * s.k, w * s.k
        return (s.L - a - w if s.sp else a), w

    def raam(s, n, a, z, w, h, koz=WIT, dorpel="verf", o=0.012, luik=None, latei=None, minh=0.32):
        x, w = s.X(a, w)
        w = min(w, s.L - 0.14)
        x = float(np.clip(x, 0.07, max(0.07, s.L - w - 0.07)))
        h = min(h, ztop(s.g, x, x + w) - 0.09 - s.weg - z)
        if h < minh or w < 0.22:
            return False
        if s.sp and n in ("smalr", "small"):
            n = "small" if n == "smalr" else "smalr"
        raam(s.g, n, x, z, w, h, koz, dorpel, o)
        if latei:
            vlak(
                s.g,
                max(0, x - 0.08),
                min(s.L, x + w + 0.08),
                z + h,
                min(z + h + 0.16, ztop(s.g, x, x + w) - 0.02),
                "stuc",
                latei,
                0.018,
            )
        if luik is not None:
            lw = min(0.52, w * 0.45)
            lh = (getattr(s.p, "o", None) or {}).get("luikh", 1.0)  # oude luiken lopen soms maar tot de bovenruiten
            for q in (x - lw - 0.03, x + w + 0.03):
                if q > 0.02 and q + lw < s.L - 0.02:
                    kist(s.g, q, q + lw, z - 0.02, z + h * lh + 0.02, 0.045, "rabat", luik, 0.0, "tnew")
        return True

    def vlak(s, a, w, z0, z1, m, t, o=0.016):
        x, w = s.X(a, w)
        bekleed(s.g, x, x + w, z0, z1, m, t, o)

    def kist(s, a, w, z0, z1, d, m, t, o0=0.0, f="tnewb"):
        x, w = s.X(a, w)
        if z1 < ztop(s.g, max(0, x), min(s.L, x + w)) + 0.02:
            kist(s.g, x, x + w, z0, z1, d, m, t, o0, f)

    def deur(s, n, a, w=0.95, koz=WIT, h=2.12, z=0.10, kader=WIT, boven=0.0):
        x, w = s.X(a, w)
        w = max(0.82, min(w, 1.5))
        x = float(np.clip(x, 0.1, max(0.1, s.L - w - 0.1)))
        tt = ztop(s.g, x, x + w) - s.weg
        if z + h + 0.1 > tt:
            h = tt - z - 0.12
            boven = 0.0
        if h < 1.75:
            return False
        if z + h + boven + 0.1 > tt:
            boven = 0.0
        if kader is not None:
            bekleed(s.g, x - 0.07, x + w + 0.07, z, z + h + 0.07 + boven, "verf", kader, 0.008)
        raam(s.g, n, x, z, w, h, koz, None, 0.014)
        if boven > 0.2:
            raam(s.g, "strook", x, z + h + 0.03, w, boven - 0.02, kader if kader is not None else WIT, None, 0.014)
        kist(s.g, x - 0.15, x + w + 0.15, 0, z, 0.75, "tegels", (0.9, 0.9, 0.9))
        if s.p.deur is None:
            s.p.deur = (pt(s.g, x + w / 2, 0, 0.8), s.g.n)
        return True

    def pijp(s, a, t=ZINK, z1=None):
        x, _ = s.X(a, 0.0)
        x = float(np.clip(x, 0.04, s.L - 0.12))
        kist(s.g, x, x + 0.08, 0.05, (z1 or ztop(s.g, x, x + 0.08)) - 0.12, 0.10, "verf", t, 0.02, "new")

    def scherm(s, a, w, z, t, d=0.85):  # zonnescherm: schuin doek met cassette
        x, w = s.X(a, w)
        if z + 0.2 > ztop(s.g, x, x + w):
            return
        kist(s.g, x - 0.05, x + w + 0.05, z, z + 0.13, 0.14, "verf", WIT)
        A, B, C, D = (
            pt(s.g, x, z - 0.34, d),
            pt(s.g, x + w, z - 0.34, d),
            pt(s.g, x + w, z + 0.06, 0.12),
            pt(s.g, x, z + 0.06, 0.12),
        )
        BK.quad((A, B, C, D), ((0, 0), (w, 0), (w, d), (0, d)), LI["verf"], t, k=s.g.k)
        BK.quad((B, A, D, C), ((0, 0), (w, 0), (w, d), (0, d)), LI["verf"], tuple(np.array(t) * 0.6), k=s.g.k)
        BK.quad(
            (pt(s.g, x, z - 0.52, d), pt(s.g, x + w, z - 0.52, d), B, A),
            ((0, 0), (w, 0), (w, 0.18), (0, 0.18)),
            LI["verf"],
            t,
            k=s.g.k,
        )

    def erker(s, a, w, z0, z1, d, koz, lijst, n="stolp", nv=2, muur=None):
        x, w = s.X(a, w)
        g = s.g
        m, t = muur or (s.p.m, s.p.mt)
        if z1 + 0.25 > ztop(g, x, x + w):
            return False
        kist(g, x, x + w, 0, z0, d, m, t, 0, "new")
        kist(g, x - 0.04, x + w + 0.04, z0 - 0.07, z0, d + 0.05, "verf", koz, 0, "tnewb")
        b = w / nv
        for i in range(nv):
            raam(g, n, x + i * b, z0, b, z1 - z0, koz, None, d)
        for kn, q in ((-1, x), (1, x + w)):
            raam(zijvlak(g, q, d, kn), "klein", 0.0, z0, d, z1 - z0, koz, None, 0.0)
        kist(g, x - 0.10, x + w + 0.10, z1, z1 + 0.20, d + 0.12, "verf", lijst, 0, "tnewb")
        return True

    def luifel(s, a, w, z, d, t, dik=0.14):
        x, w = s.X(a, w)
        (
            kist(s.g, x, x + w, z, z + dik, d, "verf", t, 0, "tnewb")
            if z + dik < ztop(s.g, max(0, x), min(s.L, x + w))
            else None
        )


def standaard(g, p, wat):
    huisgevel(g, p, wat)


# ---------------- rijen en straten ----------------
def topdeel(h, kleur, koz=WIT):
    """smalle muur onder een schuin dak: beneden deur en raam, boven een raam aan de hoge kant"""
    g, L, p = h.g, h.L, h.p
    h.sp, h.k = False, 1.0
    a, b = 0.35, L - 0.35
    if p.deur is None and L > 2.8:
        if ztop(g, 0.2, 1.4) > ztop(g, L - 1.4, L - 0.2):
            h.deur("deurglas", 0.35, 0.95, kleur, kader=koz)
            a = 1.6
        else:
            h.deur("deurglas", L - 1.3, 0.95, kleur, kader=koz)
            b = L - 1.6
    w = min(2.2, b - a)
    if w > 0.5:
        h.raam("een2" if w > 1.4 else "een" if w > 0.9 else "klein", (a + b - w) / 2, 0.78, w, 1.45, koz)
    for w in (1.6, 1.15, 0.8):
        x = np.arange(0.3, L - w - 0.29, 0.1)
        if len(x):
            x = float(max(x, key=lambda x: ztop(g, x, x + w)))
            if ztop(g, x, x + w) > 4.6:
                raam(g, "slaap" if w > 1 else "klein", x, 3.35, w, min(1.2, ztop(g, x, x + w) - 3.6), koz)
                break


def laag_deel(h, kleur, koz=WIT, blind=0.35):  # lage uitbouw of berging aan de voorkant
    p = h.p
    voor = [q for q in getattr(p, "D", ()) if q.n @ p.front > 0.75 and q.L > 1.0 and q.zmax > 2.2]
    hoofd = any(q.zmax > 4.4 and q.L > 2.6 for q in voor)
    if h.t > 2.1 and h.L > (3.2 if hoofd else 2.9) and (h.L > 5.6 or not hoofd and h.L > max(q.L for q in voor) - 0.05):
        # geen berging maar de woonkamer: een laag huis, of een brede uitbouw
        h.sp, h.k = False, 1.0
        a, b = 0.45, h.L - 0.45
        if h.L > 6.6 and h.r.random() > blind:
            raam(
                h.g,
                "garage_wit" if h.r.random() < 0.5 else "garage_hout",
                b - 2.35,
                0.05,
                2.35,
                min(2.08, h.t - 0.18),
                WIT,
                None,
            )
            p.garage = (pt(h.g, b - 1.2, 0, 1), h.g.n, h.L)
            b -= 2.9
        if p.deur is None and b - a > 2.2:
            h.deur("deurglas", b - 0.95, 0.95, kleur, h=min(2.12, h.t - 0.15), kader=koz)
            b -= 1.45
        n = max(1, round((b - a) / 3.2))
        for i in range(n):
            w = min(2.4, (b - a) / n - 0.4)
            if w > 0.5:
                h.raam("een2" if w > 1.4 else "een", a + (i + 0.5) * (b - a) / n - w / 2, 0.75, w, 1.45, koz)
        return
    # in een rij hoort de voordeur hier als de hoge muur er te smal voor is
    deurnodig = p.deur is None and p.gn > 1 and not any(q.L > 3.6 and q.zmax > 4.4 for q in voor)
    if h.L > 2.2 and h.r.random() > blind and h.t > 2.15 and not deurnodig:
        raam(
            h.g,
            "garage_wit" if h.r.random() < 0.55 else "garage_hout",
            h.L / 2 - min(2.35, h.L - 0.4) / 2,
            0.05,
            min(2.35, h.L - 0.4),
            min(2.08, h.t - 0.18),
            WIT,
            None,
        )
        p.garage = (pt(h.g, h.L / 2, 0, 1), h.g.n, h.L)
    elif h.L > 1.3 and h.t > 2.2:
        (
            h.deur("deur70", 0.3, 0.92, kleur, h=min(2.08, h.t - 0.2), kader=koz)
            if p.deur is None
            else h.raam("strook", 0.3, h.t - 0.75, min(1.4, h.L - 0.6), 0.42, koz)
        )


def smal_deel(h, kleur, koz=WIT):  # twee lagen, maar te smal voor een heel huis
    L = h.L
    if h.t < 4.5:
        return laag_deel(h, kleur, koz)
    w = min(1.7, L - 0.7)
    if w > 0.5:
        h.raam("slaap" if w > 1.1 else "klein", L / 2 - w / 2, 3.42, w, min(1.2, h.t - 3.6), koz)
    if h.p.deur is None and L > 2.4:
        h.sp = False
        h.deur("deurglas", 0.35, 0.95, kleur, kader=koz)
        if L > 2.6:
            h.raam("een2" if L > 3.2 else "klein", 1.6, 0.8, L - 2.0, 1.45, koz)
    elif L > 2.2:
        h.raam("een", 0.45, 0.72, L - 0.9, 1.5, koz)
    elif w > 0.5:
        h.raam("klein", L / 2 - w / 2, 0.95, w, 1.3, koz)


def rijhuis(boven, onder, deur=None, ref=6.0, laag=None, extra=None, wc=None):
    """gewoon rijtjeshuis: lijsten van (soort,x,z,b,h) boven en beneden"""

    def f(h, o):
        if h.t < 3.6 and h.g.zmax > 5.0 and h.L > 1.5:
            return topdeel(h, o.get("dk", WIT), o["koz"])
        if h.t < 3.6:
            if h.L > 4.2 and h.t > 2.35 and h.g.zmax < 3.7 and h.p.deur is None:
                boven_ = []
            else:
                return laag_deel(h, o.get("dk", WIT), o["koz"])
        elif h.L < 3.9 or (h.L < 4.4 and h.p.deur is not None):
            return smal_deel(h, o.get("dk", WIT), o["koz"])
        else:
            boven_ = boven
        h.k = h.L / ref if h.L > 3.6 else 1.0
        kz = o["koz"]
        L0 = o.get("latei")
        if extra:
            extra(h, o)
        for n, a, z, w, hh in onder:
            h.raam(n, a, z, w, hh, kz, latei=L0)
        if deur:
            h.deur(
                deur[0],
                deur[1],
                deur[2],
                o.get("dk", WIT),
                kader=o.get("kader", WIT),
                boven=deur[3] if len(deur) > 3 else 0.0,
            )
        if wc:
            [h.raam("klein", a, 1.55, 0.42, 0.62, kz) for a in wc]
        for n, a, z, w, hh in boven_:
            h.raam(n, a, z, w, hh, kz, latei=L0)
        if o.get("pijp") and h.p.k % 2 == 0:
            h.pijp(0.06 if h.sp else h.L - 0.14, ZINK)

    return f


def f_molen(h, o):
    g, L = h.g, h.L
    zl, zr = ztop(g, 0.2, 0.5), ztop(g, L - 0.5, L - 0.2)
    if max(zl, zr) - min(zl, zr) < 1.0 or L < 4:
        return F_rij2(h, o)
    h.sp = zl > zr
    h.k = L / 5.5
    rb = ("steen_rood", (1.25, 1.12, 1.0))
    kz = o["koz"]
    h.vlak(0, 5.5, 0, 0.86, *rb)
    h.vlak(0, 0.62, 0.86, 2.55, *rb)
    h.vlak(4.88, 0.62, 3.95, 99, *rb)
    h.vlak(2.75, 2.2, 3.95, 4.62, *rb)
    h.raam("een" if h.p.k % 2 else "een2", 0.95, 0.80, 2.1, 1.62, kz)
    h.deur("deur70" if h.r.random() < 0.6 else "deurglas", 3.35, 0.95, o["dk"], kader=kz)
    h.raam("een2", 0.95, 3.38, 1.15, 1.24, o["kz2"])
    h.raam("strook", 2.13, 4.10, 0.62, 0.52, o["kz2"])
    h.raam("strook", 3.55, 4.08, 1.12, 0.52, o["kz2"])
    q = h.r.random()
    if q < 0.62:
        h.scherm(0.85, 2.3, 2.62, VF(*((0.60, 0.50, 0.33), (0.045, 0.05, 0.055), (0.42, 0.20, 0.07))[int(q * 4.8)]))
    kist(
        g,
        *(lambda x: (x, x + 0.09))(h.X(0.05, 0)[0] - (0.09 if h.sp else 0)),
        0.05,
        ztop(g, 0.1, 0.3) - 0.25 if not h.sp else ztop(g, L - 0.3, L - 0.1) - 0.25,
        0.10,
        "verf",
        ZINK,
        0.02,
        "new"
    )


def f_kruiden(h, o):
    g, L, p = h.g, h.L, h.p
    kl = o["hout"]
    kz = WIT
    if h.t < 3.7 and g.zmax < 4.6:
        return laag_deel(h, o["dk"], kz, 0.72)
    if g.zmax < 6.4 and L > 2.6 and h.t < 4.4:  # lage buren: boven donkere planken, beneden steen
        bekleed(g, 0, L, 2.72, 99, "rabat", R("navy") if p.g % 3 else kl, 0.05)
        kist(g, 0, L, 2.66, 2.72, 0.06, "verf", ZINK, 0, "nb")
        w = min(1.7, L - 1.2)
        x = max(np.arange(0.3, max(0.31, L - w - 0.3), 0.1), key=lambda x: round(ztop(g, x, x + w), 1))
        if ztop(g, x, x + w) > 4.35:
            raam(
                g, "smalr" if p.k % 2 else "small", float(x), 3.2, w, min(1.2, ztop(g, x, x + w) - 3.4), kz, None, 0.065
            )
        h.sp = p.k % 2 == 1
        if p.deur is None and L > 3.0:
            h.deur("deur70", 0.45, 0.95, o["dk"], kader=WIT)
            h.raam("een2", 1.75, 0.8, min(2.1, L - 2.1), 1.45, kz)
        else:
            h.raam("een2", L / 2 - min(1.1, L / 2 - 0.3), 0.8, min(2.2, L - 0.6), 1.45, kz)
        return
    top = g.zmax - h.t > 1.2
    w = min(1.75, L - 0.75)
    a = L - w - 0.45 if p.k % 2 else 0.45
    if top:
        bekleed(g, 0, L, 5.22, 99, "rabat", kl, 0.05)
        kist(g, 0, L, 5.18, 5.22, 0.055, "verf", ZINK, 0, "nb")
    z1 = min(h.t if not top else 5.1, 5.1)
    z1 = min(z1, ztop(g, a, a + w) - 0.12)
    if L > 1.9 and z1 > 4.2:  # doorlopend kozijn met houten vlakken
        bekleed(g, a - 0.03, a + w + 0.03, 0.42, z1, "rabat", kl, 0.02)
        raam(g, "smalr" if p.k % 2 else "small", a, 0.86, w, 1.42, kz, None, 0.03)
        raam(g, "smalr" if p.k % 2 else "small", a, 3.38, w, min(1.36, z1 - 3.42), kz, None, 0.03)
        for x in (a - 0.06, a + w):
            kist(g, x, x + 0.06, 0.42, z1, 0.045, "verf", WIT, 0, "new")
    elif L > 1.2:
        h.raam("klein", 0.3, 3.5, min(0.9, L - 0.6), 1.05, kz)
    if L > 3.7 and p.deur is None:
        h.sp = False
        h.deur("deur70", 0.55 if p.k % 2 else L - 1.5, 0.95, o["dk"], kader=WIT)
        h.raam("strook", (0.55 if p.k % 2 else L - 1.5), 4.15, 0.9, 0.42, kz)
    if top:
        m = g.S[int(np.argmax(g.Z))]
        for w_, hh in ((1.5, 1.15), (1.05, 1.0), (0.7, 0.8)):
            if past(g, m - w_ / 2, 5.75, w_, hh, 0.3):
                raam(g, "smalr" if w_ > 1.2 else "klein", m - w_ / 2, 5.75, w_, hh, kz, None, 0.06)
                break


def f_distel(h, o):
    g, L, p = h.g, h.L, h.p
    kz = o["koz"]
    if h.t < 3.7 and g.zmax < 4.8:
        return laag_deel(h, o["dk"], kz, 0.55)
    if L < 2.0:
        return
    w = min(1.55, L - 1.05)
    a = 0.38
    if p.k % 2:
        h.sp = True
    z1 = min(h.t - 0.12, 4.95)
    h.vlak(a, w + 0.78, 3.38, z1, "rabat", o["hout"], 0.02)
    h.raam("smalr", a, 3.46, w, min(1.38, z1 - 3.52), kz, None, 0.03)
    if h.L > 2.7:
        h.raam("een2", a, 0.78, min(1.75, L - 1.6), 1.45, kz)
    if p.deur is None:
        h.deur("deur70", L - 1.25, 0.92, o["dk"], kader=kz)
    if L > 5.5:
        h.raam("klein", L - 1.6, 3.6, 0.8, 1.1, kz)


def f_wa(h, o):  # muurdammen met pui over de volle breedte
    L = h.L
    if h.t < 3.7:
        return laag_deel(h, o["dk"], WIT)
    if L < 4.2:
        return smal_deel(h, o["dk"], WIT)
    h.k = L / 6.0
    h.vlak(0.40, 5.2, 0.22, h.t - 0.12, "verf", WIT, 0.012)
    h.vlak(0.46, 5.08, 2.55, 3.36, "rabat", o["hout"], 0.035)
    h.raam("smalr", 0.50, 3.42, 3.1, 1.62, WIT, None, 0.02)
    h.raam("een2", 3.72, 3.42, 1.74, 1.62, WIT, None, 0.02)
    h.raam("een", 0.50, 0.72, 3.0, 1.78, WIT, None, 0.02)
    h.deur("deur70", 4.55, 0.95, o["dk"], h=2.3, kader=WIT)
    h.raam("strook", 3.62, 1.7, 0.82, 0.75, WIT, None, 0.02)
    h.vlak(3.6, 0.86, 0.26, 1.62, "rabat", o["hout"], 0.03)


def f_b62(h, o):
    L = h.L
    if h.t < 3.7:
        return laag_deel(h, o["dk"], WIT)
    if L < 4.2:
        return smal_deel(h, o["dk"], WIT)
    h.k = L / 6.3
    t1 = h.t - 0.14
    h.vlak(3.62, 2.0, 0.55, min(4.72, t1), "verf", WIT, 0.012)
    h.vlak(3.68, 1.88, 2.16, 3.32, "rabat", R("zwart"), 0.03)
    h.raam("smalr", 3.66, 0.62, 1.92, 1.5, WIT, None, 0.02)
    h.raam("smalr", 3.66, 3.36, 1.92, min(1.32, t1 - 3.4), WIT, None, 0.02)
    h.raam("strook", 0.75, 4.12, 1.65, 0.44, WIT)
    h.deur("deurglas", 0.8, 0.95, o["dk"], kader=WIT)
    h.raam("klein", 2.12, 1.35, 0.46, 0.66, WIT)


def f_plint(m, t, z=2.72, band=(0.9, 0.88, 0.82)):
    def f(h, o):
        h.vlak(0, 99, 0, z, m, t, 0.010)
        h.kist(0, h.L / h.k, z - 0.02, z + 0.12, 0.03, "stuc", band, 0, "tnb")

    return f


def e_verd(h, o):
    h.vlak(0, 99, 2.78, 99, "rabat", o["hout"], 0.045)
    h.kist(0, h.L / h.k, 2.73, 2.78, 0.05, "verf", WIT, 0, "nb")


F_rij2 = rijhuis(
    [("smalr", 0.72, 3.42, 1.45, 1.18), ("smalr", 3.62, 3.42, 1.6, 1.18)],
    [("een", 2.75, 0.74, 2.5, 1.52)],
    ("deurglas", 0.72, 0.95),
)
F_b63 = rijhuis(
    [("slaap", 0.70, 3.46, 1.35, 1.16), ("slaap", 3.65, 3.46, 1.35, 1.16)],
    [("een", 2.85, 0.72, 2.25, 1.52)],
    ("deurglas", 0.72, 0.95),
    wc=[1.95],
)
F_band = rijhuis(
    [("smalr", 0.52, 3.42, 3.35, 1.42)], [("smalr", 0.52, 0.62, 3.05, 1.70)], ("deur70", 4.35, 1.0), ref=6.2
)
F_m69 = rijhuis(
    [("slaap3", 1.35, 3.44, 3.3, 1.16)],
    [("een", 2.75, 0.62, 2.75, 1.70)],
    ("deurglas", 1.25, 0.95),
    ref=6.2,
    extra=e_verd,
)
F_patr = rijhuis(
    [("slaap", 0.55, 3.46, 1.75, 1.14), ("slaap", 3.55, 3.46, 1.75, 1.14)],
    [("een", 2.95, 0.72, 2.5, 1.5)],
    ("deurglas", 0.75, 0.95),
    wc=[1.95],
    extra=f_plint("steen_oud", (1.35, 1.12, 1.0)),
)


def F_mars(h, o):
    L = h.L
    if h.t < 3.7:
        return laag_deel(h, o["dk"], WIT)
    h.k = 1.0
    x = 0.0 if L < 5.6 else 0.9
    h.vlak(x + 0.28, 2.05, 3.36, min(4.78, h.t - 0.1), "verf", WIT, 0.012)
    h.raam("small", x + 0.32, 3.40, 1.98, min(1.32, h.t - 3.55), o["kz2"], None, 0.02)
    h.raam("smalr", x + 0.32, 0.80, 1.72, 1.42, o["kz2"], latei=None)
    h.deur("deur70", x + 2.35, 0.92, o["dk"], kader=WIT, boven=0.0)
    h.vlak(x + 3.36, 0.42, 0.1, 2.3, "verf", WIT, 0.012)
    h.raam("strook", x + 3.38, 1.1, 0.38, 1.14, WIT, None, 0.02)
    h.raam("klein", x + 2.62, 3.46, 0.82, 1.2, o["kz2"])
    if L > 5.6:
        h.raam("klein", x + 4.6, 3.46, 0.8, 1.15, o["kz2"])
        h.raam("klein", x + 4.6, 1.2, 0.8, 0.95, o["kz2"])


F_mar57 = rijhuis(
    [("klein", 1.02, 3.92, 0.86, 0.68), ("smalr", 3.40, 3.42, 1.9, 1.22)],
    [("een2", 3.35, 0.72, 2.05, 1.52)],
    ("deurglas", 0.95, 0.95, 0.0),
    ref=6.1,
)
F_twee57 = rijhuis(
    [("klein", 0.75, 3.92, 0.86, 0.62), ("slaap3", 2.95, 3.42, 2.4, 1.24)],
    [("een", 2.95, 0.70, 2.4, 1.55)],
    ("deurglas", 0.55, 0.95),
    ref=6.2,
    wc=[1.72],
)
F_spe65 = rijhuis(
    [("smalr", 3.45, 3.40, 1.55, 1.32), ("strook", 1.05, 4.35, 0.82, 0.40)],
    [("smalr", 3.20, 0.68, 1.95, 1.6)],
    ("deurglas", 1.45, 0.95),
    ref=6.0,
    wc=[0.35, 0.92],
)
F_em59 = rijhuis(
    [("smalr", 3.35, 3.42, 2.05, 1.18), ("strook", 1.15, 4.10, 0.95, 0.52)],
    [("een", 3.35, 0.66, 2.15, 1.58)],
    ("deurglas", 1.10, 0.95),
    ref=6.1,
    wc=[2.25],
)
F_kj61 = rijhuis(
    [("een2", 3.3, 3.46, 1.7, 1.15), ("klein", 1.2, 3.6, 0.8, 0.9)],
    [("een", 2.9, 0.72, 2.4, 1.5)],
    ("deurglas", 0.9, 0.95),
)


def F_kiev(h, o):
    L = h.L
    if L < 4.2 or h.t > 4.6:
        return F_rij2(h, o)
    h.k = L / 6.6
    h.deur("deur70", 1.02, 0.98, V("navy"), kader=WIT, h=2.05)
    h.vlak(2.14, 0.95, 0.12, 2.25, "verf", WIT, 0.012)
    h.raam("strook", 2.18, 1.35, 0.86, 0.82, WIT, None, 0.02)
    h.raam("smalr", 3.25, 0.70, 2.6, 1.55, WIT)
    (h.scherm(3.15, 2.8, 2.42, VF(0.05, 0.08, 0.18)) if h.r.random() < 0.25 else None)


def F_noord(h, o):
    g, L = h.g, h.L
    if g.zmax > 6.2:
        bekleed(g, 0, L, 5.72, 99, "stuc", (1.12, 1.12, 1.12), 0.02)
        h.raam("strook", L * 0.5 - 0.9, 6.35, 1.8, 0.62, WIT)
    if h.t > 4.6 and L > 4:
        h.raam("slaap3", L * 0.5 - 1.35, 3.5, 2.7, 1.05, WIT)
        h.raam("slaap3", 0.6, 0.7, 2.6, 1.6, WIT)
        h.deur("deurglas", L - 1.6, 0.95, V("navy"), kader=WIT)
    elif L > 2.5:
        laag_deel(h, V("navy"), WIT, 0.3)


def F_bung(h, o):  # bungalow: lage brede gevel
    g, L = h.g, h.L
    kz = o["koz"]
    if g.zmax - h.t > 1.0 and o.get("top"):
        bekleed(g, 0, L, 2.78, 99, "rabat", o["top"], 0.05)
        kist(g, 0, L, 2.74, 2.78, 0.055, "verf", ZINK, 0, "nb")
    if h.t < 2.25 or L < 1.3:
        return
    if L < 3.0:
        return h.raam("klein", L / 2 - 0.4, 1.1, 0.8, 0.95, kz)
    x = 0.45
    if h.p.deur is None:
        h.deur("deur70", x, 0.95, o["dk"], kader=kz, h=min(2.05, h.t - 0.2))
        x += 1.55
    n = max(1, int((L - x - 0.3) // 2.9))
    b = (L - x - 0.3) / n
    for i in range(n):
        w = min(2.6, b - 0.5)
        h.raam(
            ("een", "smalr", "small")[(i + h.p.i) % 3],
            x + (i + 0.5) * b - w / 2,
            0.55 if i % 2 == 0 else 0.85,
            w,
            min(1.72, h.t - 0.75) if i % 2 == 0 else 1.3,
            kz,
        )
    if g.zmax > 5.2:
        m = g.S[int(np.argmax(g.Z))]
        h.raam("slaap", m - 0.8, 3.55, 1.6, 1.15, kz)


def van_links(h):
    """zet x = 0 links voor wie op straat voor de gevel staat"""
    h.sp = bool(h.g.u @ np.array([-h.g.n[1], h.g.n[0]]) < 0)
    return h


def F_houthuis(h, o):  # klein houten huis: deur links van het midden, aan elke kant een breed raam
    g, L, kz = h.g, h.L, o["koz"]
    van_links(h)
    for s in np.arange(0, L + 0.1, L / max(1, round(L / 2.4))):  # latten over de naden van de planken
        kist(g, max(0, s - 0.05), min(L, s + 0.05), 0.12, min(h.t, 3.1) - 0.05, 0.035, "rabat", o["m"][1], 0, "new")
    kist(g, 0, L, 0, 0.14, 0.02, "verf", V("antraciet"), 0, "tn")
    if h.t < 2.3 or L < 2.5:
        return
    if h.p.deur is None and L > 8:
        h.raam("smalr", L * 0.05, 0.92, L * 0.20, 1.42, kz)
        h.deur("deurglas", L * 0.335, 0.98, o["dk"], kader=kz, boven=0.36)
        h.raam("smalr", L * 0.60, 0.74, L * 0.23, 1.66, kz)
    elif L > 8:
        h.raam("een2", L * 0.12, 0.9, 2.2, 1.4, kz)
        h.raam("klein", L * 0.72, 1.2, 0.8, 0.9, kz)
    else:
        h.raam("klein", L * 0.5 - 0.45, 1.15, 0.9, 0.95, kz)


def F_bung77(h, o):  # lange bungalow onder een groot dak: ramen met grijze vakken ernaast en een glazen entree
    g, L, kz = h.g, h.L, o["koz"]
    van_links(h)
    if h.t < 2.2 or L < 10:
        return
    grijs = lambda a, b: kist(g, *sorted((h.X(a, 0)[0], h.X(b, 0)[0])), 0.55, 2.4, 0.03, "rabat", R("grijs"), 0, "tnew")
    if h.g.n @ h.p.front < 0.75:
        for x in np.arange(1.0, L - 2.4, 3.4):
            h.raam("een2", x, 0.75, 2.3, 1.5, kz)
        return
    h.raam("deur70", 0.6, 0.12, 1.25, 2.26, kz)
    h.raam("smalr", 4.0, 0.85, 2.3, 1.45, kz)
    h.raam("een", 7.3, 0.85, 1.0, 1.5, kz)
    grijs(8.36, 9.0)
    h.raam("pui3", 9.75, 0.12, 1.15, 2.3, kz)
    h.deur("deurglas", 11.0, 0.95, o["dk"], kader=kz)
    grijs(12.05, 12.4)
    h.raam("een", 12.45, 0.85, 1.05, 1.5, kz)
    grijs(13.55, 13.95)


def F_prins(h, o):
    g, L = h.g, h.L
    kz = WIT
    if g.zmax - h.t > 2.2 and L > 5:
        zt = g.zmax - 2.0
        bekleed(g, 0, L, zt, 99, "rabat", R("wit"), 0.05)
        kist(g, 0, L, zt - 0.05, zt, 0.055, "verf", WIT, 0, "nb")
        m = g.S[int(np.argmax(g.Z))]
        h.raam("slaap3", m - 1.35, 3.35, 2.7, min(1.25, zt - 3.45), kz)
        h.raam("een", 0.7, 0.75, 2.0, 1.5, kz)
        h.raam("klein", L - 2.9, 0.95, 0.7, 1.3, kz)
        (
            h.deur("deurglas", L - 1.65, 0.95, o["dk"], kader=kz)
            if h.p.deur is None
            else h.raam("klein", L - 1.7, 0.95, 0.7, 1.3, kz)
        )
    elif h.t > 4.6 and L > 4:
        F_mar57(h, o)
    elif h.t > 4.5:
        smal_deel(h, o["dk"], kz)
    elif g.zmax > 5.0 and L > 1.5:
        topdeel(h, o["dk"], kz)
    elif L > 2.2:
        laag_deel(h, o["dk"], kz, 0.1)
        h.luifel(-0.1, L + 0.2, min(2.42, h.t - 0.2), 0.35, V("donkerrood"), 0.16)


def F_ml31(h, o):  # rij met pannenluifel en witte planken
    g, L = h.g, h.L
    if L < 4.3 or h.t < 4.3:
        return F_oudlaag(h, o)
    k = h.p.k
    w = o.get("plank") or (R("wit") if (h.p.i + k) % 5 else R("groen"))
    kz, ek = o.get("bkoz", WIT), o.get("ekoz", V("creme"))
    bekleed(g, 0, L, 2.95, 99, "rabat", w, 0.05)
    z = 2.98
    BK.quad(
        (pt(g, 0, z - 0.42, 0.95), pt(g, L, z - 0.42, 0.95), pt(g, L, z + 0.06, 0.05), pt(g, 0, z + 0.06, 0.05)),
        ((0, 0), (L, 0), (L, 1.05), (0, 1.05)),
        LI[h.p.pan],
        h.p.pt,
        k=g.k,
    )
    BK.quad(
        (pt(g, L, z - 0.44, 0.95), pt(g, 0, z - 0.44, 0.95), pt(g, 0, z - 0.30, 0.02), pt(g, L, z - 0.30, 0.02)),
        ((0, 0), (L, 0), (L, 1), (0, 1)),
        LI["verf"],
        (0.8, 0.8, 0.78),
        k=g.k,
    )
    kist(g, 0, L, z - 0.56, z - 0.42, 0.98, "verf", V("groen"), 0.88, "tnewb")
    h.k = L / 6.0
    h.raam("slaap3", 0.45, 3.42, 2.3, 1.22, kz)
    h.raam("slaap", 3.55, 3.42, 1.7, 1.22, kz)
    h.erker(0.45, 2.35, 0.62, 2.38, 0.42, ek, V("groen"), "stolp", 2)
    h.deur("deurglas", 3.75, 0.98, V("creme"), kader=WIT)


def F_oudlaag(h, o):  # jaren 20-30: lage gevel onder groot dak
    g, L = h.g, h.L
    kz = o["koz"]
    p = h.p
    if h.t < 2.25 or L < 1.4:
        return
    hoog = min(1.62, h.t - 0.95)
    if L < 3.4:
        return h.raam("stolp", L / 2 - 0.6, 0.78, 1.2, hoog, kz)
    if p.deur is None:
        h.k = L / 5.3
        h.raam(o.get("groot", "slaap3"), 0.45, 0.72, 2.35, hoog, kz)
        h.deur("deurglas", 3.55, 0.98, o["dk"], kader=kz, boven=0.36 if h.t > 2.95 else 0)
        if o.get("scherm") and h.r.random() < 0.5:
            h.scherm(0.4, 2.45, min(2.5, h.t - 0.25), VF(0.55, 0.42, 0.22))
    else:
        n = max(1, int(L // 2.6))
        for i in range(n):
            h.k = 1.0
            h.raam("stolp", (i + 0.5) * L / n - 0.65, 0.78, 1.3, hoog, kz)
    m = g.S[int(np.argmax(g.Z))]
    if g.zmax > 5.6 and not h.kap:
        [h.raam("slaap", m - 0.75 + d, 3.35, 1.3, 1.25, kz) for d in ((-0.95, 0.95) if L > 6 else (0,))]


def F_st48(h, o):
    if h.L < 4.2 or h.t < 4.2:
        return F_oudlaag(h, o)
    h.k = h.L / 5.5
    h.raam("slaap3", 0.55, 3.05, 2.2, min(1.25, h.t - 3.2), WIT)
    h.raam("klein", 3.75, 3.2, 0.85, 1.0, WIT)
    h.raam("slaap3", 0.50, 0.72, 2.4, 1.5, WIT)
    h.deur("deurglas", 3.65, 0.98, o["dk"], kader=WIT)
    h.raam("klein", 3.18, 1.5, 0.36, 0.6, WIT)


def F_vogel(h, o):  # steile topgevels naar de straat met een donker balkon op de verdieping
    g, L = h.g, h.L
    if g.zmax - h.t < 2.0 or L < 4.5:
        if h.t > 4.6:
            return F_mar57(h, o) if L > 4 else smal_deel(h, o["dk"], WIT)
        return topdeel(h, o["dk"], WIT) if g.zmax > 5.0 and L > 2.5 else laag_deel(h, o["dk"], WIT, 0.2)
    m = float(g.S[int(np.argmax(g.Z))])
    h.raam("pui3", m - 1.25, 3.0, 2.5, 2.1, WIT, None)
    if ztop(g, m - 1.5, m + 1.5) > 4.2:
        kist(g, m - 1.6, m + 1.6, 2.78, 2.92, 1.0, "beton", (1.0, 1.0, 1.0), 0, "tnewb")
        kist(g, m - 1.6, m + 1.6, 2.95, 3.85, 1.0, "rabat", R("zwart"), 0.94, "tnsewb")
        for x in (m - 1.6, m + 1.55):
            kist(g, x, x + 0.05, 2.95, 3.85, 0.95, "rabat", R("zwart"), 0, "tew")
    h.raam("een", 0.55, 0.7, min(2.3, L * 0.42), 1.5, WIT)
    h.deur("deurglas", L - 1.6, 0.95, o["dk"], kader=WIT)
