"""Rieten kappen: dik, rond op de nok en de hoeken, met een afgesneden rand die over de muur hangt.

De open data kent een rieten dak alleen als platte vlakken. Bij pannen klopt dat, bij riet niet. Hier worden die vlakken een
zachte kap: een fijn raster met de hoogte van het dak, een eindje doorgetrokken over de muur, dan glad gemaakt zodat nok en
hoeken rond lopen, en daarna met zo weinig driehoeken nagelegd dat het verschil hooguit twee centimeter is.

Een vlak dat boven het dak uitsteekt, zoals een dakkapel of een opgelichte dakvoet boven een deur, krijgt een eigen kapje.
"""

import math

import cv2
import numpy as np
import shapely
from scipy.spatial import Delaunay
from shapely.geometry import Point, Polygon
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

from bak import earcut

PX = 0.05  # punt van het raster in meters
MARGE = 1.3  # zoveel loopt het raster door buiten het dak
OVER = 0.36  # zover hangt het riet over de muur
DIK = 0.32  # dikte, loodrecht op het dak
ZACHT = 0.19  # hoe rond nok en hoeken zijn
FOUT = 0.03  # zoveel mag het net van het gladde dak afwijken
LAAGST = 2.1  # zo hoog ligt het riet boven een aanbouwtje dat de kaart bij het dakvlak telt
VOET = 2.6  # onder deze hoogte loopt het dak steeds vlakker uit, zoals een rieten dakvoet dat doet
EIND = 1.8  # en lager dan dit komt de rand niet, dan kun je er nog net onder staan
ZAK = 0.2  # zoveel lager houdt de muur op, anders steekt hij bij een ronde hoek door het riet


def is_riet(q, p):
    return p.pan == "riet" and q.pitch > 11 and p.s not in ("stal", "hal", "schuur")


def ringen(g):
    for d in g.geoms if hasattr(g, "geoms") else [g]:
        if d.geom_type == "Polygon" and d.area > 0.05:
            yield d


class Kap:
    """een glad dak over een paar dakvlakken: hoogte en richting op elke plek, ook net buiten de muur"""

    def __init__(s, vl, over=OVER, dik=DIK, zacht=ZACHT):
        s.vl, s.over, s.dik = vl, over, dik
        s.P = unary_union([q.poly.buffer(0.04, join_style=2) for q in vl]).buffer(-0.04, join_style=2)
        x0, y0, x1, y1 = s.P.bounds
        s.o = np.array([x0 - MARGE, y0 - MARGE])
        nx, ny = int((x1 - x0 + 2 * MARGE) / PX) + 2, int((y1 - y0 + 2 * MARGE) / PX) + 2
        X, Y = np.meshgrid(s.o[0] + PX * np.arange(nx), s.o[1] + PX * np.arange(ny))
        D, Z = [], []
        for q in vl:
            m = np.zeros((ny, nx), np.uint8)
            for d in ringen(q.poly):
                r = [
                    np.round((np.array(c.coords)[:, :2] - s.o) / PX * 16).astype(np.int32)
                    for c in (d.exterior, *d.interiors)
                ]
                cv2.fillPoly(m, r, 1, shift=4)
            D.append(
                cv2.distanceTransform(1 - m, cv2.DIST_L2, 5) * PX if m.any() else np.full((ny, nx), 99.0, np.float32)
            )
            Z.append(q.m[2] - ((X - q.m[0]) * q.n[0] + (Y - q.m[1]) * q.n[1]) / q.n[2])
        D, Z = np.stack(D), np.stack(Z)
        s.wie = D.argmin(0)
        z = np.take_along_axis(Z, s.wie[None], 0)[0]
        buiten = D.min(0) > 0.02
        # een wolfseind loopt over de hele topgevel, ook als de kaart maar een helft ervan ziet
        r = [q.n[:2] / np.hypot(*q.n[:2]) for q in vl]
        for a, w in enumerate(vl):
            for b, q in enumerate(vl):
                hoog = w.o[:, 2].max() > q.o[:, 2].max() - 0.5
                if w.a < 9 and w.pitch > 30 and hoog and q.a > 15 and abs(r[a] @ r[b]) < 0.35:
                    k = (s.wie == b) & (D[a] < 3) & (Z[a] < z) & (D[b] < 0.02)
                    if ((D[a] < 0.12) & (D[b] < 0.12)).any() and k.any():
                        z[k] = Z[a][k]
                        s.wie[k] = a
        # buiten de muur lopen twee vlakken met een gedeelde hoek door tot waar ze elkaar snijden, zo wordt een wolfseind een hoed
        for a in range(len(vl)):
            for b in range(len(vl)):
                naast = (D[a] < 0.12) & (D[b] < 0.12) if a != b else buiten & False
                if naast.sum() < 3 or np.percentile(np.abs(Z[a] - Z[b])[naast], 10) > 0.25:
                    continue
                k = buiten & (s.wie == a) & (D[b] < 0.95)
                c = vl[b].poly.representative_point()
                j, i = int((c.y - s.o[1]) / PX), int((c.x - s.o[0]) / PX)
                z[k] = (np.minimum if Z[a][j, i] > Z[b][j, i] else np.maximum)(z[k], Z[b][k])
        # een aanbouwtje waar het dakvlak op de kaart tot de grond doorloopt: daar blijft het riet op deurhoogte
        s.laag = (
            cv2.dilate(((z < 1.0) & ~buiten).astype(np.uint8), np.ones((3, 3), np.uint8), iterations=int(0.9 / PX)) > 0
        )
        z = np.where(s.laag & (z < LAAGST), LAAGST, z)
        t = np.clip(VOET - z, 0, 2 * (VOET - EIND))
        op = t * t / (4 * (VOET - EIND)) + np.maximum(VOET - 2 * (VOET - EIND) - z, 0)
        glad = lambda a, v: cv2.GaussianBlur(a.astype(np.float32), (0, 0), v / PX, borderType=cv2.BORDER_REPLICATE)
        s.z, s.op = glad(z + op, zacht), glad(op, zacht)
        s.gy, s.gx = np.gradient(glad(z + op, zacht * 1.3), PX)

    def lees(s, A, P):
        """waarde uit een raster op de plekken P, vloeiend tussen de punten"""
        q = (np.asarray(P, float) - s.o) / PX
        i = np.clip(np.floor(q).astype(int), 0, np.array(A.shape[::-1]) - 2)
        f = np.clip(q - i, 0, 1)
        x, y = i[..., 0], i[..., 1]
        a, b = f[..., 0], f[..., 1]
        return (A[y, x] * (1 - a) + A[y, x + 1] * a) * (1 - b) + (A[y + 1, x] * (1 - a) + A[y + 1, x + 1] * a) * b

    def hoog(s, P):
        return s.lees(s.z, P)

    def richting(s, P):
        n = np.stack([-s.lees(s.gx, P), -s.lees(s.gy, P), np.ones(np.shape(P)[:-1])], -1)
        return n / np.linalg.norm(n, axis=-1, keepdims=True)

    def vlak(s, P):
        q = np.round((np.asarray(P) - s.o) / PX).astype(int)
        return s.wie[np.clip(q[:, 1], 0, s.wie.shape[0] - 1), np.clip(q[:, 0], 0, s.wie.shape[1] - 1)]

    def omtrek(s, dicht=None):
        """het dak van boven gezien, met overstek; hoeken iets rond. dicht: hier staat een hogere muur of een gelijk dak"""
        u = s.P.buffer(s.over, join_style=2, mitre_limit=2.0)
        u = u.buffer(-0.2, join_style=2).buffer(0.2, quad_segs=3)
        if dicht is not None and not dicht.is_empty:  # en geen splinters laten staan
            u = u.difference(dicht).buffer(-0.15, join_style=2).buffer(0.15, join_style=2).difference(dicht)
        return u

    def deel(s, a, b):
        """punten op een rand, dichter bij elkaar waar het dak buigt"""
        l = math.hypot(*(b - a))
        t = np.linspace(0, 1, max(3, int(l / PX)))
        z = s.hoog(a + t[:, None] * (b - a))
        e = np.abs(z - z[0] - t * (z[-1] - z[0]))
        i = int(e.argmax())
        krom = e[i] > 0.018 and l > 0.25
        if l > 2.6 or krom:
            m = a + (np.clip(t[i], 0.2, 0.8) if krom else 0.5) * (b - a)
            return s.deel(a, m) + s.deel(m, b)
        return [a]

    def net(s, poly, meest=1100):
        """driehoeken over poly: grof waar het dak vlak is, fijn waar het rond loopt"""
        R = []
        for c in (poly.exterior, *poly.interiors):
            c = np.array(c.coords)[:, :2]
            R.append([v for a, b in zip(c[:-1], c[1:]) if math.hypot(*(b - a)) > 0.02 for v in s.deel(a, b)])
        x0, y0, x1, y1 = poly.bounds
        kern = poly.buffer(-0.8)
        zaad = [(x, y) for x in np.arange(x0 + 0.6, x1, 2.4) for y in np.arange(y0 + 0.6, y1, 2.4)]
        I = [np.array(v) for v in zaad if kern.contains(Point(v))]
        X, Y = np.meshgrid(np.arange(x0, x1, 2 * PX), np.arange(y0, y1, 2 * PX))
        Q = np.stack([X.ravel(), Y.ravel()], 1)
        Q = Q[shapely.contains_xy(poly.buffer(-0.12), Q[:, 0], Q[:, 1])]
        zq = s.hoog(Q)
        for _ in range(60):
            P = np.array([v for r in R for v in r] + I)
            t = Delaunay(P)
            T = t.simplices
            rand = {tuple(sorted(x)) for d in T for x in ((d[0], d[1]), (d[1], d[2]), (d[2], d[0]))}
            o, mis = 0, False
            for j, r in enumerate(R):  # elke rand hoort in het net te zitten, anders een punt erbij
                n, nieuw = len(r), []
                for i in range(n):
                    nieuw.append(r[i])
                    if tuple(sorted((o + i, o + (i + 1) % n))) not in rand:
                        nieuw.append((r[i] + r[(i + 1) % n]) / 2)
                        mis = True
                R[j] = nieuw
                o += n
            if mis:
                continue
            w = t.find_simplex(Q)
            k = w >= 0
            B = np.einsum("nij,nj->ni", t.transform[w[k], :2], Q[k] - t.transform[w[k], 2])
            B = np.c_[B, 1 - B.sum(1)]
            e = np.zeros(len(Q))
            e[k] = np.abs((B * s.hoog(P)[T[w[k]]]).sum(1) - zq[k])
            erbij = []
            for i in np.argsort(-e)[:4000]:
                if e[i] < FOUT or len(erbij) >= 70:
                    break
                if all(abs(Q[i] - v).max() > 0.3 for v in erbij):
                    erbij.append(Q[i])
            if not erbij or len(P) + len(erbij) > meest:
                break
            I += erbij
        T = T[shapely.contains_xy(poly, *P[T].mean(1).T)]
        a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]
        opp = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0])
        T[opp < 0] = T[opp < 0][:, ::-1]
        return P, T[np.abs(opp) > 1e-5], R


def assen(q):
    """de twee richtingen van een dakvlak: langs de goot en omhoog"""
    a = np.array([-q.n[1], q.n[0], 0.0])
    a /= np.linalg.norm(a)
    b = np.cross(q.n, a)
    return (-a, -b) if b[2] < 0 else (a, b)


def rand(BK, k, kap, r, open_, la, t):
    """de afgesneden kant en de onderkant van het riet langs een ring van punten"""
    r = np.array(r)
    d = np.roll(r, -1, 0) - r
    d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9
    e = np.stack([d[:, 1], -d[:, 0]], 1)  # naar buiten
    m = e + np.roll(e, 1, 0)
    m /= np.maximum((m * e).sum(1), 0.9)[:, None]  # in een hoek iets verder, dan blijft de rand even dik
    n = kap.richting(r)
    u = np.c_[m, np.zeros(len(r))]
    c = u - (u * n).sum(1)[:, None] * n
    c /= np.linalg.norm(c, axis=1, keepdims=True)
    T0 = np.c_[r, kap.hoog(r)]
    binnen = r - m * (kap.over + 0.07)
    nb = kap.richting(binnen)
    H = kap.dik
    P = np.stack(
        [
            T0,
            T0 + c * 0.05 - n * 0.05,
            T0 + c * 0.01 - n * H,
            np.c_[binnen, kap.hoog(binnen) - H / nb[:, 2]],
        ],
        1,
    )
    N = np.stack([n, n + c, c - n * 0.4, -n], 1)
    N /= np.linalg.norm(N, axis=2, keepdims=True)
    AO = np.array([1.0, 0.96, 0.68, 0.38])
    s = np.r_[0, np.cumsum(np.linalg.norm(np.roll(r, -1, 0) - r, axis=1))]
    V = np.array([0.0, 0.07, H, H + 0.4])
    tint = np.array(t) * np.array([[1, 1, 1], [1.12, 1.10, 1.06], [0.98, 0.94, 0.88], [0.7, 0.68, 0.64]])
    for i in range(len(r)):
        if not open_[i]:
            continue
        j = (i + 1) % len(r)
        p = np.concatenate([P[i], P[j]])
        I = []
        for h in range(3):
            I += [[h, h + 1, h + 5], [h, h + 5, h + 4]]
        nn = np.concatenate([N[i], N[j]])
        a, b = p[I[0][1]] - p[I[0][0]], p[I[0][2]] - p[I[0][0]]
        if np.cross(a, b) @ (nn[0] + nn[1]) < 0:
            I = [x[::-1] for x in I]
        uv = np.concatenate([np.c_[np.full(4, s[i] * 1.7), V * 0.9], np.c_[np.full(4, s[i + 1] * 1.7), V * 0.9]])
        BK.poly(p, I, nn, uv, la, np.concatenate([tint, tint]), ao=np.r_[AO, AO], k=k)


def vorst(BK, k, kap, a, b, la, t, straal=0.18):
    """een rij halfronde vorsten op de nok, van a naar b, met een ronde kop aan de einden"""
    l = math.hypot(*(b - a))
    if l < 1.8:
        return
    d = (b - a) / l
    w = np.array([d[1], -d[0]])
    A = np.radians(np.linspace(-8, 188, 7))
    m = max(1, round(l / 1.8))
    X = [a + d * l * i / m for i in range(m + 1)]
    ring = lambda p, r, zak=0.0: np.array(
        [[*(p + w * math.cos(x) * r), kap.hoog(p) - 0.03 - zak + math.sin(x) * r] for x in A]
    )
    N = np.array([[*(w * math.cos(x)), math.sin(x)] for x in A])

    def band(P, Q, NP, NQ, uv, tint, fijn=False):
        n = len(P)
        I = [y for h in range(n - 1) for y in ([h, h + n, h + n + 1], [h, h + n + 1, h + 1])]
        V = np.concatenate([P, Q])
        nn = np.concatenate([NP, NQ])
        if (
            np.cross(V[I[2 * (n // 2)][1]] - V[I[2 * (n // 2)][0]], V[I[2 * (n // 2)][2]] - V[I[2 * (n // 2)][0]])
            @ nn[n // 2]
            < 0
        ):
            I = [x[::-1] for x in I]
        o = np.arange(n) * straal * 0.57
        BK.poly(
            V,
            I,
            nn,
            np.concatenate([np.c_[np.full(n, uv[0]), o], np.c_[np.full(n, uv[1]), o]]),
            la,
            tint,
            k=k,
            fijn=fijn,
        )

    for i in range(m):
        band(ring(X[i], straal), ring(X[i + 1], straal), N, N, (l * i / m, l * (i + 1) / m), t)
    for p, kant in ((a, -1), (b, 1)):  # ronde kop
        v = [(ring(p + d * kant * straal * math.sin(x), straal * math.cos(x)), x) for x in np.radians((0, 45, 86))]
        for (P, x), (Q, y) in zip(v[:-1], v[1:]):
            f = lambda x: N * math.cos(x) + np.array([*d, 0]) * kant * math.sin(x)
            band(P, Q, f(x), f(y), (0, 0.1), t)
    donker = tuple(np.array(t) * 0.45)
    for x in np.arange(0.36, l - 0.1, 0.36):  # de naden, alleen dichtbij
        p = a + d * x
        band(ring(p, straal + 0.004), ring(p + d * 0.022, straal + 0.004), N, N, (0, 0.02), donker, True)


def kapjes(vl, E, NB, L, drop):
    """vlakken die boven het riet eromheen uitsteken: dakkapellen en stukken dakvoet die boven een deur zijn opgelicht"""
    los = set()
    alle = {id(q) for q in vl}
    for q in vl:
        if q.a > 26:
            continue
        i = np.where(E[:, 6] == q.nr)[0]
        sprong = sum(L[j] for j in i if NB[j] >= 0 and id(q.alle[NB[j]]) in alle and drop[j] > 0.4)
        if sprong > 0.28 * L[i].sum():
            los.add(id(q))
    return [q for q in vl if id(q) not in los], [q for q in vl if id(q) in los]


def hoger(kap, FA, TR, eigen):
    """dakvlakken naast het riet die even hoog of hoger zijn: daar houdt het riet op"""
    uit = []
    for j in TR.query(kap.P.buffer(kap.over + 0.05)):
        q = FA[j]
        if id(q) in eigen:
            continue
        # de gedeelde rand, of anders wat er onder het overstek ligt
        g = q.poly.boundary.intersection(kap.P.buffer(0.1))
        if g.length < 0.2:
            g = q.poly.intersection(kap.P.buffer(kap.over + 0.05)).boundary
        if g.length < 0.05:
            continue
        P = np.array([g.interpolate(x).coords[0][:2] for x in np.arange(0, g.length, 0.15)])
        z = q.m[2] - ((P - q.m[:2]) @ q.n[:2]) / q.n[2]
        if np.median(z - kap.hoog(P)) > (-0.7 if q.pitch < 11 else -0.3):
            uit.append(q.poly.buffer(0.01, join_style=2))
    return unary_union(uit) if uit else Polygon()


def leg(PN, FA, TR, E, NB, L, drop, blokken):
    """maakt de kappen, een lijst per blok: (pand, lagen, vlakken). Zet bij elk rieten vlak zijn kap in q.kap"""
    uit = []
    for i, q in enumerate(FA):
        q.nr, q.alle = i, FA
    for ps in blokken:
        ps = [p for p in ps if p.pan == "riet"]
        vl = [FA[i] for p in ps for i in p.fi if FA[i].riet]
        if not vl:
            continue
        hoofd, los = kapjes(vl, E, NB, L, drop)
        eigen = {id(q) for q in vl}
        lagen = []
        for k in [Kap(hoofd)] + [Kap([q], 0.24, 0.22, 0.12) for q in los]:
            lagen.append((k, k.omtrek(hoger(k, FA, TR, eigen))))
            for q in k.vl:
                q.kap = k
        uit.append((max(ps, key=lambda p: p.opp), ps, lagen))
        for p in ps:
            for g in p.G:
                gevel(g, [k for k, _ in lagen])
    return uit


def muurtop(kap, a, z):
    """hoogte waarop een muur onder riet ophoudt: een stukje onder het gladde dak"""
    h = float(kap.hoog(np.array(a)))
    return (h if z < VOET else min(z, h)) - ZAK


def stukken(l, z0, z1):
    """in hoeveel stukken een schuine muur moet om onder een dakvoet te passen die vlakker uitloopt"""
    return max(1, math.ceil(l / 1.3)) if abs(z1 - z0) > 0.3 and min(z0, z1) < VOET else 1


def gevel(g, kappen):
    """de gevels rekenen met de bovenkant van de muur; onder riet is dat niet meer het dak op de kaart"""
    S, Z = [], []
    for i in range(0, len(g.S), 2):
        s0, s1, z0, z1 = g.S[i], g.S[i + 1], g.Z[i], g.Z[i + 1]
        n = stukken(abs(s1 - s0), z0, z1)
        for j in range(n):
            for f in (j / n, (j + 1) / n):
                s, z = s0 + f * (s1 - s0), z0 + f * (z1 - z0)
                a = g.a + g.u * s
                for k in kappen:
                    if k.P.distance(Point(a)) < 0.3 and abs(float(k.hoog(a) - k.lees(k.op, a)) - z) < 0.4:
                        z = muurtop(k, a, z)
                        break
                S.append(s)
                Z.append(z)
    g.S, g.Z = np.array(S), np.array(Z)
    g.zmin, g.zmax = g.Z.min(), g.Z.max()


def maak(kappen, BK, LI, KEYS):
    """schrijft de kappen weg. De nokken staan al in p.nok (huis.py)."""
    n = 0
    for p, ps, lagen in kappen:
        k = KEYS[p.i]
        o = getattr(p, "boer", None) or {}
        for kap, u in lagen:
            for q in kap.vl:  # in de verte vallen kleine driehoeken weg, dan is dit vlak eronder te zien
                e1, e2 = assen(q)
                for d in ringen(q.poly.intersection(u)):
                    P, I = earcut([np.array(c.coords)[:-1, :2] for c in (d.exterior, *d.interiors)])
                    if len(I):
                        z = np.minimum(q.m[2] - ((P - q.m[:2]) @ q.n[:2]) / q.n[2], kap.hoog(P) + 0.1)
                        V = np.c_[P, z - 0.3]
                        BK.poly(V, I, q.n, np.c_[(V - q.m) @ e1, (V - q.m) @ e2], LI["riet"], p.pt, k=k)
            for d in ringen(u):
                d = orient(d, 1.0)
                P, T, R = kap.net(d)
                r = kap.richting(P)
                z = kap.hoog(P)
                w = kap.vlak(P[T].mean(1))
                for j in np.unique(w):  # per dakvlak: het riet ligt langs de helling
                    q = kap.vl[j]
                    e1, e2 = assen(q)
                    v, I = np.unique(T[w == j], return_inverse=True)
                    V = np.c_[P[v], z[v]]
                    BK.poly(V, I.reshape(-1, 3), r[v], np.c_[(V - q.m) @ e1, (V - q.m) @ e2], LI["riet"], p.pt, k=k)
                n += len(T)
                uit = kap.P.buffer(kap.over * 0.5)
                for g in R:
                    open_ = [not uit.contains(Point((a + b) / 2)) for a, b in zip(g, g[1:] + g[:1])]
                    rand(BK, k, kap, g, open_, LI["riet"], p.pt)
                    n += 6 * sum(open_)
        for a, b in [x for p_ in ps for x in getattr(p_, "nok", ())]:
            vorst(BK, k, lagen[0][0], np.array(a), np.array(b), LI["beton"], o.get("vorst", (0.80, 0.77, 0.72)))
    print("rieten kappen", len(kappen), "driehoeken", n)
