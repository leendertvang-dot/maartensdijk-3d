"""Kiest per huis materialen en ramen, en zet alles om in vlakken."""

from gebouw import *
from tabel_groot import SOORT

BK = Bak()
lin = lambda c: np.clip(np.asarray(c, float), 0, 1) ** 2.2
WIT = (1.0, 1.0, 0.97)
ZINK = (0.42, 0.44, 0.46)
DON = (0.16, 0.17, 0.18)
CREME = (1.0, 0.93, 0.76)
top = {}
for x in D["top"]["gebouw_vlak"]:
    if (
        x[0][1] in ("Het Armenbuurtje", "Klein Amsterdam", "De Yzeren Mortier", "Hofstede Koddestein", "Rustenhoven")
        or x[0][0] == "postkantoor"
    ):
        continue
    if x[0][0] != "overig" or x[0][1]:
        top.setdefault(x[0][1] or x[0][0], []).append(geo(x[1], x[2]))
IND = unie([geo(x[1], x[2]) for x in D["top"]["functioneel_gebied_vlak"] if x[0][0] == "bedrijventerrein"])


def soort(p):
    if str(p.id)[-6:] in SOORT:
        return SOORT[str(p.id)[-6:]]
    for n, gs in top.items():
        for g in gs:
            if g.intersection(p.fp).area > 0.4 * p.opp:
                return n
    klein = p.opp <= 46 and not (p.opp >= 28 and p.h > 6.3)  # smal maar hoog is een rijtjeshuis
    if klein or (p.h < 3.6 and p.opp < 75):
        return "schuur"
    pt = Point(p.c)
    if IND.contains(pt):
        return "hal" if p.opp > 90 else "huis"
    if -590 < p.c[0] < -500 and -330 < p.c[1] < -205 and p.opp > 180:
        return "winkel"
    if p.opp > 230 and p.h > 9 and p.jaar > 2000:
        return "flat"
    if p.opp > 230 and p.c[1] > 25:
        return "stal"
    if p.opp > 260:
        return "flat" if p.h > 7.4 else "groot"
    if p.opp > 150 and p.jaar >= 1960 and p.h < 5 and p.c[1] > 0:
        return "stal"
    return "huis"


for p in PN:
    p.s = soort(p)
import collections

print(collections.Counter(p.s for p in PN))
GEEL = "Bovenkruier Grondzeiler Korenmolen Maalsteen Molenwiek Windvang Vuurschepad Bereklauw Egelskop Zwanebloem Wolfsmelk Vogelwikke Hondsdraf Havikskruid".split()
ROOD = [
    "Prinses Irenelaan",
    "Prinses Margrietlaan",
    "Prinses Marijkelaan",
    "Prins Bernhardlaan",
    "Koningin Julianalaan",
    "Prinses Beatrixlaan",
    "Emmalaan",
    "Willem de Zwijgerlaan",
    "Prinsenlaan",
]
BRUIN = "Spechtlaan Merellaan Valklaan Sperwerlaan Fazantlaan Patrijslaan Kievitlaan Gruttolaan Leeuweriklaan Bantamlaan".split()


def vlakkleur(p):
    best = None
    for i in p.fi:
        q = FA[i]
        if q.pitch < 14 or q.a < 9:
            continue
        a, b, c, d = q.poly.bounds
        xx, yy = np.meshgrid(np.arange(a + 0.2, c, 0.4), np.arange(b + 0.2, d, 0.4))
        k = shapely.contains_xy(q.poly.buffer(-0.7), xx, yy)
        if k.sum() < 8:
            continue
        col = lucht(xx[k], yy[k])
        rb = col[:, 0] - col[:, 2]
        m = col[np.argsort(rb)[int(len(rb) * 0.35) :]].mean(0)
        if best is None or m[0] - m[2] > best[0] - best[2]:
            best = m
    return best


for p in PN:
    p.vk = vlakkleur(p)
PT_ = dict(pan_oranje=(1.0, 1.0, 1.0), pan_bruin=(1.0, 1.0, 1.0), pan_donker=(1.0, 1.0, 1.0))


def pansoort(m):
    rb = m[0] - m[2]
    n = "pan_oranje" if rb > 0.078 else "pan_bruin" if rb > 0.022 else "pan_donker"
    L_ = np.clip(m.mean() / 0.48, 0.82, 1.22)
    return n, tuple(np.array(PT_[n]) * L_)


def stijl(ps):
    r = np.random.default_rng(abs(hash((int(ps[0].c[0] * 3), int(ps[0].c[1] * 3)))) % 2**32)
    S_ = P2()
    y = np.median([p.jaar for p in ps])
    st = ps[len(ps) // 2].straat
    k = r.random()
    S_.r = r
    S_.y = y
    S_.steen, S_.t = (
        ("steen_geel", (1.04, 1.0, 0.94))
        if st in GEEL
        else (
            ("steen_rood", (1.06, 0.96, 0.9))
            if st in ROOD and y > 1945
            else (
                ("steen_bruin", (1.1, 0.96, 0.92))
                if st in BRUIN and y > 1945
                else (
                    (
                        ("stuc", (1, 1, 1))
                        if k < 0.13
                        else ("steen_oud", (1.05, 1, 1)) if k < 0.62 else ("steen_rood", (0.94, 0.9, 0.9))
                    )
                    if y < 1932
                    else (
                        (
                            ("steen_rood", (1, 0.95, 0.92))
                            if k < 0.5
                            else (
                                ("steen_oud", (1.1, 1, 1))
                                if k < 0.8
                                else ("steen_bruin", (1.05, 1, 1)) if k < 0.93 else ("stuc", (1, 1, 1))
                            )
                        )
                        if y < 1955
                        else (
                            (
                                ("steen_bruin", (1.05, 1, 1))
                                if k < 0.3
                                else (
                                    ("steen_rood", (1, 1, 1))
                                    if k < 0.6
                                    else ("steen_geel", (1, 1, 1)) if k < 0.78 else ("steen_licht", (1, 1, 1))
                                )
                            )
                            if y < 1980
                            else (
                                (
                                    ("steen_geel", (1, 1, 1))
                                    if k < 0.3
                                    else (
                                        ("steen_licht", (1, 1, 1))
                                        if k < 0.5
                                        else ("steen_rood", (1, 1, 1)) if k < 0.78 else ("steen_bruin", (1, 1, 1))
                                    )
                                )
                                if y < 2000
                                else (
                                    ("steen_rood", (0.95, 0.95, 0.95))
                                    if k < 0.35
                                    else (
                                        ("steen_oud", (1, 1, 1))
                                        if k < 0.6
                                        else (
                                            ("steen_bruin", (1, 1, 1))
                                            if k < 0.8
                                            else ("stuc", (1, 1, 1)) if k < 0.92 else ("steen_licht", (1, 1, 1))
                                        )
                                    )
                                )
                            )
                        )
                    )
                )
            )
        )
    )
    S_.t = tuple(np.array(S_.t) * (1 + r.normal(0, 0.05)))
    q = r.random()
    S_.koz = (
        WIT
        if q < 0.68
        else CREME if q < 0.8 else (0.30, 0.36, 0.33) if q < 0.88 else (0.45, 0.32, 0.22) if q < 0.94 else DON
    )
    S_.goot = WIT if q < 0.62 else ZINK if q < 0.85 else DON
    q = r.random()
    S_.paneel = (WIT, (0.36, 0.42, 0.40), (0.55, 0.42, 0.30), (0.30, 0.34, 0.40), (0.86, 0.82, 0.70))[int(q * 5)]
    S_.pf = r.random()
    S_.deur = ["deur_groen", "deur_blauw", "deur_hout", "deur_wit", "deur_rood"][
        r.choice(5, p=[0.24, 0.18, 0.24, 0.24, 0.10])
    ]
    KL = [p.kl for p in ps if any(FA[i].pitch > 12 and FA[i].a > 8 for i in p.fi)]
    c = np.median(KL, 0) if KL else np.median([p.kl for p in ps], 0)
    S_.dak = c
    VK = [p.vk for p in ps if p.vk is not None]
    m = np.median(VK, 0) if VK else c
    rb = m[0] - m[2]
    S_.pan, S_.pt = pansoort(m)
    if (
        y < 1935
        and any(FA[i].pitch > 47 and FA[i].a > 55 for p in ps for i in p.fi)
        and r.random() < 0.55
        and ps[0].opp > 110
        and rb < 0.1
    ):
        S_.pan = "riet"
        S_.pt = (0.92, 0.9, 0.86)
    return S_


for g, ps in gp.items():
    s = stijl(ps)
    u = np.array([-ps[0].front[1], ps[0].front[0]])
    for k, p in enumerate(sorted(ps, key=lambda p: p.c @ u)):
        p.st = s
        p.k = k
        p.gn = len(ps)
        p.pan, p.pt = s.pan, s.pt
        if (
            p.vk is not None
            and s.pan != "riet"
            and abs((p.vk[0] - p.vk[2]) - 0.078) > 0.02
            and (pansoort(p.vk)[0] == "pan_oranje") != (s.pan == "pan_oranje")
        ):
            p.pan, p.pt = pansoort(p.vk)


def pt(g, s, z, o=0.0):
    return (g.a[0] + g.u[0] * s + g.n[0] * o, g.a[1] + g.u[1] * s + g.n[1] * o, z)


def vlak(g, s0, s1, z0, z1, lay, tint=(1, 1, 1), o=0.012, ao=(1, 1, 1, 1), uv0=0.0):
    BK.quad(
        (pt(g, s0, z0, o), pt(g, s1, z0, o), pt(g, s1, z1, o), pt(g, s0, z1, o)),
        ((s0 + uv0, z0), (s1 + uv0, z0), (s1 + uv0, z1), (s0 + uv0, z1)),
        LI[lay],
        tint,
        n=(*g.n, 0),
        ao=ao,
        k=g.k,
    )


def kist(g, s0, s1, z0, z1, o1, lay, tint=(1, 1, 1), o0=0.0, f="tnew", ao=1.0):
    BK.doos(pt(g, s0, z0, o0), g.u * (s1 - s0), g.n * (o1 - o0), z1 - z0, LI[lay], tint, faces=f, k=g.k, ao=ao)


def raam(g, naam, s0, z0, w, h, koz=WIT, dorpel="verf", o=0.012):
    la, ce = RAAM[naam]
    p = getattr(g, "p", None)
    if p is not None:  # onthouden wat waar zit, voor het vangnet in aanvullen()
        p.__dict__.setdefault("ramen", []).append((naam, np.array(g.a) + np.array(g.u) * s0, g.u, g.n, z0, w, h, koz))
        p.__dict__.setdefault("gaten", []).append((g, naam, s0, z0, w, h))  # voor afwerking.py
    BK.quad(
        (pt(g, s0, z0, o), pt(g, s0 + w, z0, o), pt(g, s0 + w, z0 + h, o), pt(g, s0, z0 + h, o)),
        ((0, 0), (w, 0), (w, h), (0, h)),
        la,
        koz,
        n=(*g.n, 0),
        par=(w, h),
        cel=ce,
        k=g.k,
    )
    if dorpel:
        kist(
            g,
            s0 - 0.05,
            s0 + w + 0.05,
            z0 - 0.07,
            z0,
            0.075,
            dorpel,
            (0.62, 0.60, 0.58) if dorpel == "stuc" else (0.8, 0.75, 0.75),
            f="tn",
        )


def deur(g, naam, s0, w, h=2.22, z0=0.1, stoep=True):
    raam(g, naam, s0, z0, w, h, WIT, None)
    if stoep:
        kist(g, s0 - 0.15, s0 + w + 0.15, 0, z0, 0.75, "tegels", (0.9, 0.9, 0.9))


def past(g, s0, z0, w, h, m=0.16):
    return s0 >= 0.12 and s0 + w <= g.L - 0.12 and z0 + h + m <= ztop(g, s0, s0 + w)


def luik(g, s0, z0, w, h):
    for s in (s0 - 0.52, s0 + w + 0.04):
        if s > 0.02 and s + 0.48 < g.L - 0.02:
            raam(g, "schuurdeur", s, z0, 0.48, h, WIT, None, 0.03)


def huisgevel(g, p, wat):
    S_ = p.st
    r = S_.r
    y = S_.y
    L = g.L
    oud = y < 1940
    koz = S_.koz
    v1 = 2.95 if oud else 2.78
    t = ztop(g, 0.35, L - 0.35)
    n = 1 if t < 4.35 else 2 if t < 7.3 else 3 if t < 10.2 else int(t / 2.85)
    spits = g.zmax - t > 1.0
    zr = 0.72 if oud else 0.82
    rh = 1.62 if oud else 1.5
    wn = (
        "roede"
        if oud and S_.pf < 0.55
        else "schuif" if False else "woon2" if S_.pf < 0.4 else "woon70" if y > 1958 else "woon2"
    )
    sl = "roede" if oud and S_.pf < 0.55 else ("slaap", "slaap3", "slaap")[int(S_.pf * 3)]
    if L < 1.15:
        return
    # ---- voorgevel ----
    if wat == "voor":
        if L < 2.3:
            if past(g, L / 2 - 0.35, zr, 0.7, rh):
                raam(g, "klein", L / 2 - 0.35, zr, 0.7, rh, koz)
        elif L < 7.7:
            li = (p.k % 2 == 0) if p.gn > 1 else r.random() < 0.5
            dw = 1.42 if S_.deur in ("deur_groen", "deur_blauw", "deur_hout") else 1.02
            heeft = not p.deur
            if heeft and L > 2.9:
                s = 0.42 if li else L - 0.42 - dw
                if past(g, s, 0.1, dw, 2.22, 0.05):
                    deur(g, S_.deur, s, dw)
                    p.deur = (pt(g, s + dw / 2, 0, 0.8), g.n)
                if 1955 < y < 1992 and S_.pf > 0.45 and t > 2.7:
                    kist(g, s - 0.2, s + dw + 0.2, 2.42, 2.54, 0.85, "stuc", S_.goot, f="tnewb")
                a, b = (s + dw + 0.45, L - 0.45) if li else (0.45, s - 0.45)
            else:
                a, b = 0.45, L - 0.45
            w = min(b - a, 3.1 if y > 1958 else 2.4)
            if w > 0.7:
                z0, h = (0.42, 1.96) if y > 1958 and S_.pf < 0.6 else (zr, rh)
                s = (a + b - w) / 2
                if past(g, s, z0, w, h, 0.05):
                    raam(g, wn if w > 1.3 else "klein", s, z0, w, h, koz)
        else:
            nb = max(2, round(L / 3.3))
            bw = L / nb
            db = min(nb - 1, int(r.integers(0, nb))) if not p.deur else -1
            for b in range(nb):
                c = (b + 0.5) * bw
                if b == db:
                    dw = 1.42 if S_.deur in ("deur_groen", "deur_blauw", "deur_hout") else 1.05
                    if past(g, c - dw / 2, 0.1, dw, 2.22, 0.05):
                        deur(g, S_.deur, c - dw / 2, dw)
                        p.deur = (pt(g, c, 0, 0.8), g.n)
                    if S_.pf > 0.7:
                        kist(g, c - dw / 2 - 0.25, c + dw / 2 + 0.25, 2.42, 2.54, 1.0, "stuc", S_.goot, f="tnewb")
                else:
                    w = min(bw - 0.9, 2.6 if y > 1955 else 1.75)
                    if w > 0.6 and past(g, c - w / 2, zr, w, rh, 0.05):
                        raam(g, wn if w > 1.2 else "klein", c - w / 2, zr, w, rh, koz)
                        if oud and S_.pf < 0.4 and w < 1.8:
                            luik(g, c - w / 2, zr, w, rh)
        for f in range(1, n):
            z0 = v1 * f + 0.88
            h = 1.28 if f * v1 + 2.3 < t else max(0.8, t - z0 - 0.25)
            if L < 7.7:
                P_ = (
                    [(L * 0.27, min(1.75, L / 2 - 0.75)), (L * 0.73, min(1.75, L / 2 - 0.75))]
                    if S_.pf < 0.7
                    else [(L * 0.34, min(2.5, L * 0.5)), (L * 0.82, 0.85)]
                )
                if y > 1960 and S_.pf > 0.8 and L > 4:
                    vlak(
                        g,
                        0.12,
                        L - 0.12,
                        v1 * f + 0.1,
                        z0 + h + 0.1,
                        "hout_schutting" if S_.pf > 0.9 else "stuc",
                        S_.paneel,
                        0.02,
                    )
            else:
                nb = max(2, round(L / 3.3))
                P_ = [((b + 0.5) * L / nb, min(L / nb - 1.1, 1.7)) for b in range(nb) if r.random() < 0.88]
            for c, w in P_:
                if w > 0.5 and past(g, c - w / 2, z0, w, h, 0.08):
                    raam(g, sl if w > 0.95 else "klein", c - w / 2, z0, w, h, koz, "verf", 0.026)
                    (luik(g, c - w / 2, z0, w, h) if oud and S_.pf < 0.4 and w < 1.6 else None)
    elif wat == "achter":
        if L > 3.2 and t > 2.45:
            w = min(3.0, L - 2.3)
            li = p.k % 2 == 1
            a = 0.5 if li else L - 0.5 - w
            raam(g, "schuif", a, 0.1, w, min(2.28, t - 0.2), koz)
            b = L - 1.45 if li else 0.5
            if past(g, b, 0.1, 0.95, 2.1, 0.02):
                raam(g, "deur_wit", b, 0.1, 0.95, 2.1, WIT, None)
        elif L > 1.6 and past(g, 0.3, 0.9, min(1.4, L - 0.6), 1.2, 0.05):
            raam(g, "slaap3", (L - min(1.4, L - 0.6)) / 2, 0.9, min(1.4, L - 0.6), 1.2, koz)
        for f in range(1, n):
            z0 = v1 * f + 0.9
            nb = max(1, round(L / 2.9))
            for b in range(nb):
                c = (b + 0.5) * L / nb
                w = min(L / nb - 0.9, 1.5)
                if w > 0.5 and past(g, c - w / 2, z0, w, 1.2, 0.08):
                    raam(g, sl if w > 0.95 else "klein", c - w / 2, z0, w, 1.2, koz)
    else:
        q = r.random()
        if L > 2.4 and q < 0.75:
            for f in range(n):
                nb = max(1, int(L / 4.6))
                for b in range(nb):
                    if r.random() < (0.62 if g.d < 14 or p.gn == 1 else 0.3):
                        c = (b + 0.5 + r.uniform(-0.12, 0.12)) * L / nb
                        big = r.random() < 0.35 and g.d < 20
                        w = 1.5 if big else 0.72
                        z0 = v1 * f + (0.85 if big else 1.15)
                        h = 1.4 if big else 1.0
                        if past(g, c - w / 2, z0, w, h, 0.1):
                            raam(g, sl if big else "klein", c - w / 2, z0, w, h, koz)
    if spits and L > 4.5:
        z0 = v1 * n + 0.55
        m = g.S[int(np.argmax(g.Z))]
        for w, h in ((1.5, 1.25), (0.95, 1.05), (0.6, 0.75)):
            if past(g, m - w / 2, z0, w, h, 0.14):
                raam(g, sl if w > 0.9 else "klein", m - w / 2, z0, w, h, koz)
                break


def rij(g, naam, b, w, z0, h, koz=WIT, p=1.0, r=None, m=0.5, **k):
    nb = int((g.L - 2 * m) // b)
    for i in range(nb):
        s = (g.L - nb * b) / 2 + i * b + (b - w) / 2
        if (r is None or r.random() < p) and past(g, s, z0, w, h, 0.08):
            raam(g, naam, s, z0, w, h, koz, **k)


def gevelvul(p):
    S_ = p.st
    r = S_.r
    p.deur = None
    ms = max((g.L for g in p.G), default=0)
    for g in sorted(p.G, key=lambda g: (-round(float(g.n @ p.front), 1), -g.L)):
        if g.zmax < 1.9 or g.L < 0.9:
            continue
        g.d = getattr(g, "d", voorkant(g.m, g.n))
        c = g.n @ p.front
        t = ztop(g, 0.2, g.L - 0.2) if g.L > 0.6 else g.zmax
        if p.s in ("kerk", "toren", "Sint-Maartenskerk", "Ontmoetingskerk"):
            continue
        if p.s == "schuur":
            if g.L > 2.2 and c > 0.7 and not p.deur:
                if p.fd < 13 and p.opp > 11 and p.opp < 60 and g.L < 8.5 and t > 2.15:
                    n = 2 if g.L > 5.4 else 1
                    w = min(2.45, (g.L - 0.4) / n - 0.25)
                    for i in range(n):
                        raam(
                            g,
                            "garage_wit" if S_.pf < 0.5 else "garage_hout",
                            (i + 0.5) * g.L / n - w / 2,
                            0.05,
                            w,
                            min(2.1, t - 0.2),
                            WIT,
                            None,
                        )
                    p.deur = (pt(g, g.L / 2, 0, 1), g.n)
                    p.garage = (pt(g, g.L / 2, 0, 1), g.n, g.L)
                elif t > 2.05:
                    s = 0.35
                    raam(g, "deur_wit" if S_.pf < 0.5 else "schuurdeur", s, 0.05, 0.95, min(2.02, t - 0.12), WIT, None)
                    p.deur = (pt(g, s + 0.5, 0, 0.8), g.n)
                    (
                        raam(g, "klein", s + 1.5, 1.1, 0.8, 0.8, WIT, None)
                        if past(g, s + 1.5, 1.1, 0.8, 0.8, 0.05)
                        else None
                    )
        elif p.s == "huis" or (p.s == "groot" and p.jaar < 1950):
            q = "voor" if c > 0.75 else "achter" if c < -0.75 else "zij"
            if t < 2.3:
                continue
            huisgevel(g, p, q)
        elif p.s in ("hal", "stal", "tank", "brandweerkazerne"):
            if p.s == "tank":
                continue
            if g.L > 5 and abs(c) > 0.7:
                k = int(g.L // 7) or 1
                for i in range(min(k, 5)):
                    w = min(3.6, g.L * 0.5)
                    h = min(3.5 if p.s != "stal" else 3.0, t - 0.35)
                    s = (i + 0.5) * g.L / k - w / 2
                    if h > 1.9 and past(g, s, 0.03, w, h, 0.1):
                        raam(
                            g,
                            ("garage_wit" if S_.pf < 0.6 else "garage_hout") if p.s != "stal" else "schuurdeur",
                            s,
                            0.03,
                            w,
                            h,
                            WIT,
                            None,
                        )
                        p.deur = p.deur or (pt(g, s + w / 2, 0, 1), g.n)
            elif g.L > 5:
                rij(
                    g,
                    "band" if p.s != "stal" else "klein",
                    4.2,
                    2.6 if p.s != "stal" else 1.3,
                    1.5 if t < 3.4 else 1.7,
                    0.9,
                    WIT,
                )
        elif p.s == "winkel":
            nv = max(1, int((t + 0.3) // 2.95))
            rij(g, "winkel", 4.2, 3.7, 0.12, 2.55, DON, m=0.3, dorpel=None)
            if g.L > 4:
                kist(g, 0.1, g.L - 0.1, 2.95, 3.12, 1.5 if c > 0.3 else 0.5, "stuc", (0.85, 0.83, 0.78), f="tnewb")
            for f in range(1, nv):
                rij(g, "woon2", 4.2, 2.5, 2.95 * f + 0.35 if f > 0 else 0.8, 2.0, WIT, m=0.3)
                if g.L > 9 and f < nv:
                    nb = int((g.L - 0.6) // 8.4)
                    for i in range(nb):
                        s = (g.L - nb * 8.4) / 2 + i * 8.4 + 0.5
                        kist(g, s, s + 3.6, 2.95 * f - 0.05, 2.95 * f + 0.1, 1.35, "beton", (1, 1, 1), f="tnewb")
                        kist(
                            g, s, s + 3.6, 2.95 * f + 0.1, 2.95 * f + 1.05, 1.35, "stuc", (0.75, 0.8, 0.8), 1.3, f="nst"
                        )
            p.deur = p.deur or (pt(g, g.L / 2, 0, 1), g.n)
        elif p.s == "kas, warenhuis":
            rij(g, "band", 2.0, 1.95, 0.25, max(0.8, t - 0.5), WIT, m=0, dorpel=None)
        else:  # scholen, zalen, flats
            nv = max(1, int((t + 0.35) // 2.95))
            b = 3.4
            for f in range(nv):
                rij(
                    g,
                    ("woon2", "band", "woon70")[int(S_.pf * 3)],
                    b,
                    2.6,
                    2.95 * f + 0.8,
                    1.65,
                    S_.koz if p.s == "flat" else S_.koz,
                    0.92,
                    r,
                )
            if c > 0.7 and not p.deur and g.L > 5:
                raam(g, "winkel", g.L / 2 - 1.2, 0.06, 2.4, 2.4, DON, None, 0.03)
                kist(g, g.L / 2 - 1.9, g.L / 2 + 1.9, 2.6, 2.78, 1.8, "verf", (0.8, 0.8, 0.78), f="tnewb")
                p.deur = (pt(g, g.L / 2, 0, 1.2), g.n)
            if p.s == "flat" and abs(c) > 0.7 and g.L > 9:
                for f in range(1, nv):
                    nb = int((g.L - 1) // 6.8)
                    for i in range(nb):
                        s = (g.L - nb * 6.8) / 2 + i * 6.8 + 0.4
                        kist(g, s, s + 3.2, 2.95 * f - 0.05, 2.95 * f + 0.1, 1.3, "beton", (1, 1, 1), f="tnewb")
                        kist(
                            g,
                            s,
                            s + 3.2,
                            2.95 * f + 0.1,
                            2.95 * f + 1.05,
                            1.3,
                            "stuc",
                            (0.7, 0.75, 0.78),
                            1.25,
                            f="nst",
                        )


def muurmat(p):
    S_ = p.st
    r = S_.r
    if p.s == "schuur":
        q = r.random()
        if p.gn > 2 or p.fd < 9:
            return S_.steen, S_.t
        return (
            ("hout_schutting", (0.8, 0.8, 0.78))
            if q < 0.38
            else (
                ("rabat", (0.040, 0.038, 0.036))
                if q < 0.55
                else ("hout_schutting", (0.55, 0.6, 0.52)) if q < 0.68 else (S_.steen, S_.t)
            )
        )
    if p.s == "hal":
        return (
            ("golfplaat", (1.25, 1.27, 1.3)),
            ("steen_bruin", (1, 1, 1)),
            ("damwand", (1.6, 1.5, 1.5)),
            ("beton", (1.1, 1.1, 1.1)),
        )[int(r.random() * 4)]
    if p.s == "stal":
        return (
            ("damwand", (1, 1, 1)),
            ("steen_oud", (1, 1, 1)),
            ("rabat", (0.038, 0.036, 0.034)),
            ("damwand", (1.1, 0.9, 0.8)),
        )[int(r.random() * 4)]
    if p.s == "tank":
        return "beton", (0.8, 0.86, 0.8)
    if p.s == "winkel":
        return "steen_geel", (1.03, 1.0, 0.93)
    if p.s in ("kerk", "toren"):
        return "steen_oud", (1.05, 1, 0.98)
    if p.s == "kas, warenhuis":
        return "beton", (1.2, 1.25, 1.25)
    return S_.steen, S_.t


for p in PN:
    p.m, p.mt = muurmat(p)
