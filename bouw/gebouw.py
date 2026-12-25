"""Gebouwen: daken uit 3D BAG, muren, ramen, deuren, goten, schoorstenen."""

from grond import *
from bak import *
from scipy.spatial import cKDTree
import cv2

Bak.PLEK = LAAGPLEK
TM = {l["naam"]: np.array(l["gem"]) for l in LAG if not l["naam"].startswith("raam")}


class P2:
    pass


BAD = []  # zwembaden: vlak en kleur


# --- gaten in de BGT zonder 3D BAG-gebouw: eenvoudige gebouwen maken ---
def extra():
    al = unie(
        [g for s, g, l, t, z in T] + ERF + W + OEV + SNEL + [g for h, g in DEK] + [p.fp.buffer(0.25) for p in PN], 0.02
    )
    g = (
        box(X0 + 5, Y0 + 5, X1 - 5, Y1 - 5)
        .difference(al)
        .difference(DEEL1.D1)
        .buffer(-0.45, join_style=2)
        .buffer(0.45, join_style=2)
    )
    n = 0
    for q in parts(g, 11):
        r = q.minimum_rotated_rectangle
        v = q.area / r.area
        if v < 0.72 or q.area > 3500:
            continue
        c = np.array(r.exterior.coords)[:4]
        a = c[1] - c[0]
        b = c[3] - c[0]
        la, lb = np.linalg.norm(a), np.linalg.norm(b)
        if min(la, lb) < 2.2:
            continue
        if la < lb:
            c = np.roll(c, -1, 0)
            la, lb = lb, la
        if Polygon(c).exterior.is_ccw is False:
            c = c[::-1]
        c = [np.array(x) for x in c]
        if np.linalg.norm(c[1] - c[0]) < np.linalg.norm(c[2] - c[1]):
            c = c[1:] + c[:1]
        n += 1
        if anders.vind(q, anders.LEEG):
            continue
        bad = anders.vind(q, anders.BADEN)
        if bad:
            BAD.append((Polygon(c), anders.BADEN[bad]))
            continue
        p = Pand()
        p.id = "x%d" % (n - 1)
        p.jaar = 1975 if q.area < 60 else 2005
        p.dak = "slanted"
        A, B_, C, D_ = c
        z = lambda x, h: np.array([*x, h])
        if lb > 4.2:
            g0, h = (
                (2.5, 2.5 + lb * 0.42)
                if q.area < 120
                else (4.0, 4.0 + min(lb * 0.2, 4)) if q.area > 300 else (3.1, 3.1 + min(lb * 0.42, 4.6))
            )
            M, N = (B_ + C) / 2, (A + D_) / 2
            p.F = [
                [np.array([z(A, g0), z(B_, g0), z(M, h), z(N, h)])],
                [np.array([z(C, g0), z(D_, g0), z(N, h), z(M, h)])],
            ]
        else:
            p.F = [[np.array([z(A, 2.6), z(B_, 2.6), z(C, 2.6), z(D_, 2.6)])]]
            p.dak = "horizontal"
        p.ps = [Polygon(f[0][:, :2]) for f in p.F]
        p.fp = Polygon(c)
        p.opp = p.fp.area
        p.c = np.array(p.fp.centroid.coords[0])
        p.h = max(f[0][:, 2].max() for f in p.F)
        p.goot = 2.6
        k = kleur(p.fp)
        p.kl = k if k is not None else np.array([0.4, 0.38, 0.36])
        PN.append(p)
    print("bijgemaakt", n)


extra()
BLD = unie([p.fp for p in PN])
# --- alle dakvlakken ---
FA = []
for pi, p in enumerate(PN):
    p.i = pi
    p.fi = []
    for f in p.F:
        o = f[0]
        if ((o[:, 0] * np.roll(o[:, 1], -1) - np.roll(o[:, 0], -1) * o[:, 1]).sum()) < 0:
            o = o[::-1]
        hs = [
            (h[::-1] if ((h[:, 0] * np.roll(h[:, 1], -1) - np.roll(h[:, 0], -1) * h[:, 1]).sum()) > 0 else h)
            for h in f[1:]
        ]
        a = o - o.mean(0)
        r = np.roll(a, -1, 0)
        n = np.cross(a, r).sum(0)
        l = np.linalg.norm(n)
        if l < 0.02 or n[2] / l < 0.02:
            continue
        n /= l
        q = P2()
        q.o = o
        q.h = hs
        q.n = n
        q.m = o.mean(0)
        q.pi = pi
        q.pitch = math.degrees(math.acos(min(1, n[2])))
        q.poly = make_valid(Polygon(o[:, :2], [h[:, :2] for h in hs]))
        q.a = q.poly.area
        p.fi.append(len(FA))
        FA.append(q)
zvl = lambda q, x, y: q.m[2] - (q.n[0] * (x - q.m[0]) + q.n[1] * (y - q.m[1])) / q.n[2]
TR = STRtree([q.poly for q in FA])
AV = np.concatenate([np.concatenate([q.o] + q.h) for q in FA])
AVp = np.concatenate([[q.pi] * sum(len(r) for r in [q.o] + q.h) for q in FA])
KD = cKDTree(AV[:, :2])
# --- randen splitsen ---
E = []  # ax,ay,bx,by,za,zb,face
for fi, q in enumerate(FA):
    for r in [q.o] + q.h:
        for a, b in zip(r, np.roll(r, -1, 0)):
            d = b[:2] - a[:2]
            L = math.hypot(*d)
            if L < 0.04:
                continue
            u = d / L
            k = KD.query_ball_point((a[:2] + b[:2]) / 2, L / 2 + 0.2)
            W_ = AV[k][:, :2] - a[:2]
            t = W_ @ u
            e = np.abs(W_[:, 0] * u[1] - W_[:, 1] * u[0])
            tol = np.where(AVp[k] == q.pi, 0.05, 0.18)
            ts = sorted(t[(e < tol) & (t > 0.12) & (t < L - 0.12)])
            s = [0.0]
            for x in ts:
                if x - s[-1] > 0.12:
                    s.append(x)
            s.append(L)
            for x, y in zip(s[:-1], s[1:]):
                p0 = a + (b - a) * x / L
                p1 = a + (b - a) * y / L
                E.append((*p0[:2], *p1[:2], p0[2], p1[2], fi))
E = np.array(E)
print("randen", len(E))
d = E[:, 2:4] - E[:, :2]
L = np.hypot(d[:, 0], d[:, 1])
U = d / L[:, None]
NO = np.stack([U[:, 1], -U[:, 0]], 1)
MID = (E[:, :2] + E[:, 2:4]) / 2
NB = np.full(len(E), -1)
NZ = np.zeros((len(E), 2))
for of in (0.14, 0.05):
    pt = shapely.points(MID + NO * of)
    ia, ib = TR.query(pt, predicate="intersects")
    best = {}
    for i, j in zip(ia, ib):
        if j == E[i, 6]:
            continue
        z = zvl(FA[j], *(MID[i]))
        if i not in best or z > best[i][0]:
            best[i] = (z, j)
    for i, (z, j) in best.items():
        if NB[i] < 0:
            NB[i] = j
            q = FA[j]
            lo, hi = q.o[:, 2].min() - 0.05, q.o[:, 2].max() + 0.05
            NZ[i] = [np.clip(zvl(q, *E[i, :2]), lo, hi), np.clip(zvl(q, *E[i, 2:4]), lo, hi)]
# --- straten ---
NW = [
    (x[0], LineString(np.array(c, float) / 100)) for x in D["nwb"] for c in ([x[2]] if x[1] == "LineString" else x[2])
]
NWT = STRtree([l for _, l in NW])
# label-raster .5 m: 1 weg 2 parkeer 3 stoep/plein/fiets 4 erf 5 groen 6 water 9 gebouw
LAB = np.zeros((NY, NX), np.uint8)
RR = lambda gs, v: raster(gs, v, out=LAB)
RR(ERF, 4)
RR([g for s, g, l, t, z in T if s in ("groen", "weide", "bos", "heester", "berm")], 5)
RR([g for s, g, l, t, z in T if s in ("stoep", "plein", "fiets")], 3)
RR([g for s, g, l, t, z in T if s == "inrit"], 7)
RR([g for s, g, l, t, z in T if s == "weg"], 1)
RR(PARK, 2)
RR(W + OEV, 6)
RR([p.fp for p in PN], 9)


def voorkant(m, n):
    """afstand tot de straat langs de normaal, groot = geen straat"""
    c = 99.0
    for k in np.arange(0.8, 34, 0.5):
        v = samp(LAB, m[0] + n[0] * k, m[1] + n[1] * k)
        if v == 9 and k > 1:
            return min(c, 60 + k * 0.1)
        if v == 1:
            return min(c, k)
        if v == 2:
            c = min(c, k + 3)
        if v == 3:
            c = min(c, k + 7)
        if v == 5:
            c = min(c, k + 16)
        if v == 6:
            c = min(c, k + 25)
    return c


# --- gevels: aaneengesloten muurdelen op de grond ---
gr = np.where((NB < 0))[0]
per = {}
for i in gr:
    per.setdefault(int(FA[int(E[i, 6])].pi), []).append(i)


class Gevel:
    pass


def gevels(p):
    G = []
    I = per.get(p.i, [])
    if not I:
        return G
    st = {}
    for i in I:
        st.setdefault((round(E[i, 0] * 8), round(E[i, 1] * 8)), []).append(i)
    vol = lambda i: next(
        (
            j
            for dx in (0, -1, 1)
            for dy in (0, -1, 1)
            for j in st.get((round(E[i, 2] * 8) + dx, round(E[i, 3] * 8) + dy), ())
            if j != i and U[i] @ U[j] > 0.9975 and abs(E[j, 0] - E[i, 2]) + abs(E[j, 1] - E[i, 3]) < 0.16
        ),
        None,
    )
    nx = {i: vol(i) for i in I}
    pr = {j: i for i, j in nx.items() if j is not None}
    done = set()
    for i in I:
        if i in done:
            continue
        s = i
        seen = {i}
        while s in pr and pr[s] not in seen:
            s = pr[s]
            seen.add(s)
        run = []
        x = s
        while x is not None and x not in done:
            run.append(x)
            done.add(x)
            x = nx[x]
        g = Gevel()
        g.e = run
        a = E[run[0], :2]
        b = E[run[-1], 2:4]
        g.a = a
        g.L = float(np.hypot(*(b - a)))
        if g.L < 0.05:
            continue
        g.u = (b - a) / g.L
        g.n = np.array([g.u[1], -g.u[0]])
        S = []
        Z = []
        x = 0
        for j in run:
            s0 = (E[j, :2] - a) @ g.u
            s1 = (E[j, 2:4] - a) @ g.u
            S += [s0, s1]
            Z += [E[j, 4], E[j, 5]]
        g.S = np.array(S)
        g.Z = np.array(Z)
        g.zmin = g.Z.min()
        g.zmax = g.Z.max()
        g.m = (a + b) / 2
        g.p = p
        G.append(g)
    return G


def ztop(g, s0, s1):
    z = 99.0
    for k in range(0, len(g.S), 2):
        a, b = g.S[k], g.S[k + 1]
        if b < s0 or a > s1 or b - a < 0.01:
            continue
        for s in (max(a, s0), min(b, s1)):
            z = min(z, g.Z[k] + (g.Z[k + 1] - g.Z[k]) * (s - a) / (b - a))
    return z


for p in PN:
    p.G = gevels(p)
# --- groepen: aansluitende panden met (bijna) hetzelfde bouwjaar ---
par = list(range(len(PN)))


def fnd(x):
    while par[x] != x:
        par[x] = par[par[x]]
        x = par[x]
    return x


for i in range(len(E)):
    if NB[i] >= 0:
        a, b = FA[int(E[i, 6])].pi, FA[NB[i]].pi
        if (
            a != b
            and abs(PN[a].jaar - PN[b].jaar) <= 2
            and PN[a].opp > 38
            and PN[b].opp > 38
            and PN[a].opp < 400
            and PN[b].opp < 400
        ):
            par[fnd(a)] = fnd(b)
gp = {}
for p in PN:
    p.g = fnd(p.i)
    gp.setdefault(p.g, []).append(p)
for g, ps in gp.items():
    V = {}
    for p in ps:
        for w in p.G:
            if w.L < 2.2 or w.zmax < 2.2:
                continue
            w.d = voorkant(w.m, w.n)
            h = (math.degrees(math.atan2(w.n[1], w.n[0])) + 360) % 360
            V.setdefault(round(h / 15) % 24, []).append((min(w.L, 9) / (3 + w.d), h, p.i))
    if not V:
        for p in ps:
            p.front = np.array([0, -1.0])
            p.fd = 99
        continue
    sc = lambda k: (lambda X: sum(x[0] for x in X) * (len({x[2] for x in X}) / len(ps)) ** 2)(
        [x for q in (k - 1, k, k + 1) for x in V.get(q % 24, ())]
    )
    bk = max(V, key=sc)
    h = math.radians(np.median([x[1] for x in V[bk]]))
    f = np.array([math.cos(h), math.sin(h)])
    for p in ps:
        c = [w for w in p.G if w.L > 2.2 and w.zmax > 2.2]
        b = max(c, key=lambda w: (w.n @ f) * 3 + min(w.L, 8) * 0.12 - (w.d * 0.012), default=None)
        p.front = b.n if b is not None and b.n @ f > 0.8 else f
        p.fd = min([w.d for w in c if w.n @ p.front > 0.9], default=99)
for p in PN:
    q = Point(p.c + p.front * min(p.fd if p.fd < 50 else 5, 30))
    c = NWT.query(q.buffer(60))
    j = min(c, key=lambda k: NW[k][1].distance(q), default=None)
    p.straat = NW[j][0][0] if j is not None else ""
if __name__ == "__main__":
    print("groepen", len(gp), "gevels", sum(len(p.G) for p in PN))
    import collections

    big = [p for p in PN if p.opp > 45]
    print("voorkant gevonden", sum(p.fd < 40 for p in big), "/", len(big))
    print(collections.Counter(p.straat for p in big).most_common(12))
    im = cv2.imread(B + "kaart.png")[::-1].copy()
    for p in big:
        a = ((p.c[0] - X0) / RES, (p.c[1] - Y0) / RES)
        cv2.arrowedLine(
            im,
            (int(a[0]), int(a[1])),
            (int(a[0] + p.front[0] * 14), int(a[1] + p.front[1] * 14)),
            (0, 0, 255) if p.fd < 40 else (255, 0, 255),
            2,
        )
    c = lambda x, y, r=170: im[
        int((y - r * 0.7 - Y0) / RES) : int((y + r * 0.7 - Y0) / RES), int((x - r - X0) / RES) : int((x + r - X0) / RES)
    ][::-1]
    cv2.imwrite(
        B + "voor.png", np.hstack([cv2.resize(c(-560, -560), (1000, 700)), cv2.resize(c(-420, -60), (1000, 700))])
    )
