"""De oude rieten boerderijen langs de Dorpsweg, elk met de gevel zoals hij er staat.

Bekeken en nagemeten: het rijksmonumentenregister (26487 tot en met 26490) en foto's op Wikimedia Commons uit 1957, 1966, 1970
en 2021. Er staat geen foto in de repo. Van de achterkanten is geen foto gevonden: die staan er eenvoudig bij.

Zo lees je een regel in BOEREN. Alles in meters, gezien vanaf de straat.
  voor      het begin van de voorgevel op de kaart; zo weet je welke muur de voorkant is
  steen     (materiaal, kleur) van de muren; stal: idem voor het achterste deel, vanaf zoveel meter achter de voorgevel
  koz       kleur van de kozijnen; luik: kleur van de luiken; plint: (kleur, hoogte)
  ramen     voorgevel: (plek vanaf het midden, onderkant, breedte, hoogte, soort raam, luiken ja of nee)
            soort raam: r = schuifraam in de kleur van het kozijn, d = donker met witte roeden, dan ruiten breed x hoog;
            tee = boven twee ruiten en onder een
  ankers    muurankers: (plek vanaf het midden, onderkant)
  riet      kleur van het dak; oud riet is grijzer, jong riet geler
  strek     kleur van de staande stenen boven de ramen; vlecht: metselwerk in driehoeken langs de schuine kant
  rechts, links   de zijmuren, met de plek vanaf de voorgevel naar achteren:
            ("raam", plek, onderkant, breedte, hoogte, soort, luiken), ("deur", plek, breedte, soort), ("stal", van, tot, wijze)
"""

import math

from los import *

RIET_ = 0.27  # zoveel van de bovenkant van de muur verdwijnt achter het riet
SILL = (0.62, 0.68, 0.76)  # blauwgrijze lekdorpels
ZWART = (0.024, 0.024, 0.026)
PL = lambda r, g, b: tuple(float(x) for x in np.clip(np.array((r, g, b)) / (0.17, 0.134, 0.091), 0, 2))  # planken

BOEREN = {
    "671195": dict(  # 17e eeuw, hoog voorhuis van drie lagen
        voor=(-613.2, 59.6),
        steen=("steen_oud", (0.98, 0.98, 1.04)),
        koz=VF(0.66, 0.60, 0.40),
        plint=(ZWART, 1.02),
        ramen=[
            (-4.11, 1.10, 1.42, 2.18, "d3x4", 0),
            (-1.29, 1.10, 1.44, 2.18, "d3x4", 0),
            (1.55, 1.10, 1.44, 2.18, "d3x4", 0),
            (4.24, 1.10, 1.40, 2.14, "d3x4", 0),
            (-4.23, 4.48, 1.10, 0.77, "d2x1", 0),
            (-1.34, 4.48, 1.15, 1.35, "d3x2", 0),
            (1.52, 4.48, 1.15, 1.35, "d3x2", 0),
            (4.27, 4.48, 1.08, 0.75, "d2x1", 0),
            (-1.36, 6.72, 1.16, 0.78, "d3x1", 0),
            (1.50, 6.72, 1.12, 0.78, "d3x1", 0),
        ],
        ankers=[
            (-2.80, 3.35),
            (0.17, 3.35),
            (2.95, 3.35),
            (-2.62, 5.60),
            (0.22, 5.60),
            (2.95, 5.60),
            (-4.0, 5.75),
            (4.0, 5.75),
        ],
        strek=(1.42, 1.00, 0.88),
        vlecht=1,
        rond=[(-5.75, 2.95), (5.35, 2.95)],
        kelderdeur=(5.91, 0.42, 1.06, 1.95),
        rechts=[
            ("raam", 2.6, 1.0, 1.05, 1.55, "d3x4", 0),
            ("deur", 5.3, 1.0, "deur_groen"),
            ("raam", 8.6, 1.0, 1.05, 1.6, "d3x4", 0),
            ("raam", 11.0, 1.0, 1.05, 1.6, "d3x4", 0),
            ("stal", 14.6, 33.6, "deuren"),
        ],
        links=[
            ("raam", 2.4, 1.0, 1.05, 1.7, "d3x4", 0),
            ("raam", 5.2, 1.0, 1.05, 1.7, "d3x4", 0),
            ("raam", 8.0, 1.0, 1.05, 1.7, "d3x4", 0),
            ("deur", 11.2, 1.0, "deur_groen"),
            ("stal", 14.2, 34.0, "deuren"),
        ],
        staldeur=PL(0.060, 0.066, 0.072),
        achter=("boog", PL(0.022, 0.040, 0.034)),
    ),
    "659922": dict(  # langhuis, paarsbruine steen, groene luiken en blauwe staldeuren
        voor=(-898.6, 41.3),
        steen=("steen_oud", (1.02, 1.04, 1.18)),
        koz=VF(0.80, 0.76, 0.62),
        luik=PL(0.006, 0.026, 0.020),
        plint=(None, 0.0),
        ramen=[
            (-4.20, 0.72, 1.16, 2.22, "tee", 1),
            (-1.52, 0.72, 1.16, 2.22, "tee", 1),
            (1.18, 0.72, 1.16, 2.22, "tee", 1),
            (3.92, 0.72, 1.16, 2.22, "tee", 1),
            (-1.42, 3.95, 1.0, 1.62, "tee", 0),
            (1.16, 3.95, 1.0, 1.62, "tee", 0),
        ],
        ankers=[(-2.9, 3.15), (-0.15, 3.15), (2.55, 3.15), (-3.05, 4.6), (3.0, 4.6), (-5.6, 2.2), (5.5, 2.2)],
        strek=(1.16, 0.96, 1.02),
        vlecht=1,
        rechts=[
            ("raam", 3.5, 0.95, 0.76, 1.12, "r1x1", 0),
            ("raam", 6.45, 0.75, 1.02, 1.34, "tee", 1),
            ("raam", 8.6, 0.75, 1.02, 1.34, "tee", 0),
            ("deur", 10.3, 0.98, "deur70"),
            ("stal", 12.2, 28.2, "blauw"),
        ],
        links=[
            ("raam", 2.6, 0.8, 1.02, 1.3, "tee", 1),
            ("raam", 5.6, 0.8, 1.02, 1.3, "tee", 1),
            ("raam", 8.6, 0.8, 1.02, 1.3, "tee", 0),
            ("stal", 14.0, 28.0, "ramen"),
        ],
        staldeur=PL(0.105, 0.175, 0.265),
        achter=("deel", PL(0.105, 0.175, 0.265)),
    ),
    "682230": dict(  # langhuis, roodbruine steen, bijna zwarte luiken
        voor=(-531.3, 47.6),
        steen=("steen_oud", (1.42, 1.12, 1.00)),
        koz=VF(0.80, 0.78, 0.68),
        luik=PL(0.014, 0.022, 0.021),
        plint=(VF(0.17, 0.175, 0.17), 0.34),
        ramen=[
            (-3.80, 0.84, 1.17, 2.0, "r2x3", 1),
            (-1.25, 0.84, 1.17, 2.0, "r2x3", 1),
            (1.32, 0.84, 1.17, 2.0, "r2x3", 1),
            (3.84, 0.84, 1.17, 2.0, "r2x3", 1),
            (-1.25, 3.62, 1.05, 1.28, "r2x2", 0),
            (1.28, 3.62, 1.05, 1.28, "r2x2", 0),
        ],
        ankers=[
            (-2.5, 3.0),
            (0.05, 3.0),
            (2.6, 3.0),
            (-2.5, 4.75),
            (2.6, 4.75),
            (-4.4, 2.95),
            (4.4, 2.95),
            (-1.0, 5.35),
            (1.0, 5.35),
        ],
        strek=(1.62, 1.12, 1.00),
        vlecht=1,
        rechts=[
            ("raam", 1.9, 0.95, 0.72, 1.05, "r2x2", 1),
            ("deur", 4.6, 1.0, "deur_groen"),
            ("raam", 6.9, 0.85, 1.0, 1.2, "r2x3", 0),
            ("stal", 9.6, 22.6, "ramen"),
        ],
        links=[
            ("raam", 2.4, 0.85, 1.05, 1.2, "r2x3", 1),
            ("raam", 5.4, 0.85, 1.05, 1.2, "r2x3", 1),
            ("stal", 8.8, 22.6, "ramen"),
        ],
        staldeur=PL(0.014, 0.022, 0.021),
        schoor=("beton", (0.95, 0.93, 0.88)),
        riet=(1.28, 1.26, 1.24),
        achter=("deel", PL(0.014, 0.022, 0.021)),
    ),
    "670954": dict(  # langhuis, wit gepleisterd, okergele kozijnen, donkergroene luiken
        voor=(-201.3, 26.4),
        steen=("stuc", (1.16, 1.16, 1.18)),
        stal=(8.6, "steen_oud", (0.92, 0.94, 1.0)),
        koz=VF(0.47, 0.29, 0.060),
        luik=PL(0.005, 0.018, 0.015),
        plint=(ZWART, 0.56),
        ramen=[
            (-4.05, 0.70, 1.30, 1.96, "d4x5", 1),
            (-1.12, 0.70, 1.36, 1.96, "d4x5", 1),
            (1.72, 0.70, 1.42, 1.96, "d4x4", 1),
            (4.52, 0.70, 1.36, 1.96, "d4x5", 1),
            (-0.18, 3.78, 0.98, 1.42, "d3x4", 0),
        ],
        ankers=[
            (0.1, 2.75),
            (3.10, 2.85),
            (4.25, 3.25),
            (2.95, 4.35),
            (-3.05, 4.35),
            (-4.4, 3.25),
            (2.02, 5.05),
            (-2.1, 5.05),
            (6.6, 1.5),
            (-6.5, 1.6),
        ],
        rechts=[
            ("raam", 2.4, 0.85, 0.95, 1.0, "d3x3", 0),
            ("deur", 6.6, 1.0, "deur_groen"),
            ("raam", 8.8, 0.85, 0.95, 1.1, "d3x3", 0),
            ("stal", 11.0, 25.4, "ramen"),
        ],
        links=[
            ("deur", 1.5, 1.0, "deurglas"),
            ("raam", 3.9, 0.85, 1.0, 1.1, "d3x3", 0),
            ("deur", 6.6, 1.0, "deur_groen"),
            ("stal", 9.0, 25.2, "deuren"),
        ],
        staldeur=PL(0.10, 0.13, 0.155),
        vorst=(0.26, 0.24, 0.22),
        achter=("deel", PL(0.005, 0.018, 0.015)),
    ),
}


def kleed(PN):
    """zet de boerderijen klaar: materiaal, dak en de functie die de gevels tekent"""
    for p in PN:
        o = BOEREN.get(str(p.id)[-6:])
        if not o:
            continue
        p.boer = o
        p.s, p.mw = "eigen", gevels_
        p.m, p.mt = o["steen"]
        p.pan, p.pt = "riet", o.get("riet", (1.10, 1.16, 1.28))
        s = P2()
        s.__dict__.update(p.st.__dict__)
        p.st = s
        s.goot, s.koz = o["koz"], o["koz"]
        f = min(p.G, key=lambda g: np.hypot(*(g.a - np.array(o["voor"]))) + (0 if g.L > 9 else 9))
        p.front, p.vg = f.n, f


def blok(g, k, s0, s1, z0, z1, o0, o1, la, t, f="tnew"):
    kist(g, s0, s1, z0, z1, o1, la, t, o0, f)


def strek(g, s, z, b, la, t, h=0.33):
    """staande stenen boven een raam, naar buiten toe schuiner"""
    n = 6
    m = max(6, round(b / 0.0625))
    w = lambda i, z_: s + (i / n - 0.5) * (b + 0.36 * z_ / h)
    for i in range(n):
        P = (
            pt(g, w(i, 0), z, 0.008),
            pt(g, w(i + 1, 0), z, 0.008),
            pt(g, w(i + 1, h), z + h, 0.008),
            pt(g, w(i, h), z + h, 0.008),
        )
        a, e = 0.0625 * m * i / n, 0.0625 * m * (i + 1) / n
        BK.poly(
            P,
            [[0, 1, 2], [0, 2, 3]],
            (*g.n, 0),
            ((0.104, a), (0.104, e), (0.434, e), (0.434, a)),
            LI[la],
            t,
            k=g.k,
            fijn=True,
        )


def vlechtingen(g, la, t, stap=0.72):
    """driehoeken metselwerk haaks op de schuine kant van een topgevel"""
    for k in range(0, len(g.S), 2):
        s0, s1, z0, z1 = g.S[k], g.S[k + 1], g.Z[k] - RIET_ + 0.03, g.Z[k + 1] - RIET_ + 0.03
        l = math.hypot(s1 - s0, z1 - z0)
        if l < 2 or abs(z1 - z0) < 0.45 * abs(s1 - s0):
            continue
        if z1 < z0:
            s0, s1, z0, z1 = s1, s0, z1, z0
        d = np.array([s1 - s0, z1 - z0]) / l  # langs de schuine kant omhoog
        w = np.array([d[1], -d[0]]) * (1 if d[0] > 0 else -1)  # haaks erop, de muur in
        for i in range(int((l - 0.3) / stap)):
            A = np.array([s0, z0]) + d * (0.35 + i * stap)
            B_ = A + d * stap * 0.94
            C = B_ + w * (B_[1] - A[1]) / max(-w[1], 0.2)
            P = [A, C, B_] if d[0] > 0 else [A, B_, C]
            uv = [((q - A) @ w, (q - A) @ d) for q in P]
            BK.poly([pt(g, *q, 0.007) for q in P], [[0, 1, 2]], (*g.n, 0), uv, LI[la], t, k=g.k, fijn=True)


def venster(g, s, z, b, h, naam, koz, luik=None, boven=None, dorpel=SILL):
    """raam met lekdorpel en eventueel luiken en een strek; s is het midden"""
    h = min(h, ztop(g, s - b / 2, s + b / 2) - RIET_ - z)
    if h < 0.35 or s - b / 2 < 0.05 or s + b / 2 > g.L - 0.05:
        return False
    raam(g, naam, s - b / 2, z, b, h, koz, None, 0.02)
    kist(g, s - b / 2 - 0.08, s + b / 2 + 0.08, z - 0.09, z, 0.10, "beton", dorpel, 0, "tnewb")
    if luik is not None:
        w = b * 0.46
        for q in (s - b / 2 - w - 0.03, s + b / 2 + 0.03):
            if q > 0.02 and q + w < g.L - 0.02:
                kist(g, q, q + w, z + 0.02, z + h - 0.02, 0.055, "hout_schutting", luik, 0.012, "tnewb")
                for r in (z + 0.22, z + h - 0.26):  # gehengen
                    kist(g, q + 0.02, q + w - 0.02, r, r + 0.035, 0.064, "verf", ZWART, 0.05, "n")
    if boven is not None:
        strek(g, s, z + h + 0.012, b + 0.04, *boven)
    return True


def plankdeur(g, s, z, b, h, kleur, koz, boog=0.0, kader=True):
    """dichte deur van planken in een kozijn; met boog loopt hij bovenaan rond"""
    h = min(h, ztop(g, s - b / 2, s + b / 2) - RIET_ - z + 0.02)
    if h < 1.2:
        return
    r = h - boog
    n = 6 if boog else 1
    top = lambda f, e: r + e + (boog + e * 0.3) * math.sqrt(max(0.0, 1 - f * f)) if boog else r + e
    for e, o, la, t in ((0.09, 0.014, "verf", koz), (0.0, 0.040, "hout_schutting", kleur)):
        if e and not kader:
            continue
        w = b / 2 + e
        for i in range(n):
            f0, f1 = 2 * i / n - 1, 2 * (i + 1) / n - 1
            x0, x1, t0, t1 = s + f0 * w, s + f1 * w, z + top(f0, e), z + top(f1, e)
            BK.quad(
                (pt(g, x0, z, o), pt(g, x1, z, o), pt(g, x1, t1, o), pt(g, x0, t0, o)),
                ((x0, z), (x1, z), (x1, t1), (x0, t0)),
                LI[la],
                t,
                n=(*g.n, 0),
                k=g.k,
            )


def staldeel(p, g, sg, a, b, wijze, o):
    """het achterste deel van een zijmuur: stalraampjes en lage deuren. a en b lopen van voor naar achter langs de muur"""
    koz = o["koz"]
    lang = abs(b - a)
    n = max(1, round(lang / (3.05 if wijze == "blauw" else 3.2)))
    stap = (b - a) / n

    def ruitje(s):  # stalraampje, vlak onder het riet als de muur laag is
        z = min(1.18, ztop(g, s - 0.3, s + 0.3) - RIET_ - 0.56)
        if z > 0.7:
            raam(g, "r2x2", s - 0.3, z, 0.6, 0.52, koz, None, 0.02)

    for i in range(n):
        s = a + stap * (i + 0.5)
        if wijze == "blauw":  # de deur staat open tegen de muur, ernaast een glazen pui in de opening
            q = s - sg * 0.72
            hh = min(2.0, ztop(g, q - 0.5, q + 0.5) - RIET_ - 0.06)
            raam(g, "r2x3", q - 0.48, 0.06, 0.96, hh, koz, None, 0.02)
            plankdeur(g, s + sg * 0.62, 0.08, 1.12, hh - 0.02, o["staldeur"], koz, 0.22, False)
        elif wijze == "deuren":
            plankdeur(g, s - sg * 0.55, 0.12, 0.92, 1.86, o["staldeur"], koz)
            ruitje(s + sg * 0.75)
        else:
            ruitje(s)
            if i == n - 1:
                plankdeur(g, s - sg * 1.2, 0.08, 0.98, 1.9, o["staldeur"], koz)


def achterkant(p, g, o):
    """achtergevel van de stal: grote deuren in het midden, een luik erboven en stalraampjes"""
    soort_, kleur = o["achter"]
    m = float(g.S[int(np.argmax(g.Z))]) if soort_ == "x" else g.L / 2
    b = 2.9
    h = min(2.75, ztop(g, m - b / 2, m + b / 2) - RIET_)
    for sd in (-1, 1):
        plankdeur(g, m + sd * b / 4, 0.05, b / 2 - 0.02, h, kleur, o["koz"], 0.0, False)
    for s0, s1, z0, z1 in (
        (m - b / 2 - 0.10, m - b / 2, 0, h + 0.15),
        (m + b / 2, m + b / 2 + 0.10, 0, h + 0.15),
        (m - b / 2, m + b / 2, h + 0.05, h + 0.15),
    ):
        kist(g, s0, s1, z0, z1, 0.055, "verf", o["koz"], 0, "tnewb")
    if ztop(g, m - 0.5, m + 0.5) - RIET_ > h + 1.6:
        plankdeur(g, m, h + 0.55, 0.9, 1.0, kleur, o["koz"])
    for sd in (-1, 1):
        for x in (2.7, 4.6):
            s = m + sd * x
            if 0.6 < s < g.L - 0.6 and ztop(g, s - 0.4, s + 0.4) - RIET_ > 1.85:
                raam(g, "r2x2", s - 0.34, 1.15, 0.68, 0.62, o["koz"], None, 0.02)


def gevels_(p):
    o = p.boer
    f = p.vg
    koz, luik = o["koz"], o.get("luik")
    la, t = p.m, p.mt
    boven = (la, tuple(o["strek"])) if o.get("strek") else None
    m = f.L / 2
    for x, z, b, h, naam, met in o["ramen"]:
        venster(f, m + x, z, b, h, naam, koz, luik if met else None, boven if z < 6 else None)
    for x, z in o.get("ankers", ()):
        if ztop(f, m + x - 0.05, m + x + 0.05) - RIET_ > z + 0.62:
            kist(f, m + x - 0.022, m + x + 0.022, z, z + 0.60, 0.055, "verf", ZWART, 0.0, "tnewb")
    if o.get("vlecht"):
        vlechtingen(f, la, tuple(np.array(t) * (1.10, 1.06, 1.04)))
    for x, z in o.get("rond", ()):  # rond siermetselwerk
        for i in range(12):
            a, e = 2 * math.pi * i / 12, 2 * math.pi * (i + 1) / 12
            P = [
                pt(f, m + x + r * math.cos(v), z + r * math.sin(v), 0.008)
                for r, v in ((0.12, a), (0.33, a), (0.33, e), (0.12, e))
            ]
            BK.poly(
                P,
                [[0, 1, 2], [0, 2, 3]],
                (*f.n, 0),
                ((0.104, 0), (0.32, 0), (0.32, 0.125), (0.104, 0.125)),
                LI[la],
                boven[1],
                k=f.k,
                fijn=True,
            )
    if o.get("kelderdeur"):  # zwarte paneeldeur in een zwart geteerd stuk muur, met een stoepje ervoor
        x, z, b, h = o["kelderdeur"]
        s = m + x
        bekleed(f, s - 0.98, f.L, 0, 2.62, "verf", ZWART, 0.028)
        vlak(f, s - b / 2 - 0.02, s + b / 2 + 0.02, z, z + h + 0.12, "verf", koz, 0.045)
        kist(f, s - b / 2 + 0.11, s + b / 2 - 0.11, z, z + h, 0.075, "verf", (0.035, 0.038, 0.042), 0.04, "tnew")
        for z0, z1 in ((z + 0.12, z + 0.78), (z + 0.92, z + h - 0.12)):  # witte biezen op de panelen
            a, e = s - b / 2 + 0.22, s + b / 2 - 0.22
            for q in ((a, e, z0, z0 + 0.018), (a, e, z1 - 0.018, z1), (a, a + 0.018, z0, z1), (e - 0.018, e, z0, z1)):
                vlak(f, *q, "verf", (0.95, 0.95, 0.9), 0.080)
        kist(f, s - 0.7, s + 0.7, 0, z * 0.5, 0.85, "beton", (0.9, 0.9, 0.9), 0, "tnew")
        kist(f, s - 0.7, s + 0.7, 0, z, 0.45, "beton", (0.95, 0.95, 0.95), 0, "tnew")
    pk, ph = o["plint"]
    st = o.get("stal")
    # ---- zijmuren: plekken tellen vanaf de voorgevel naar achteren ----
    diep = -f.n
    for naam, hoek, uit in (("rechts", f.a + f.u * f.L, f.u), ("links", f.a, -f.u)):
        W = [g for g in p.G if g.n @ uit > 0.9 and g.L > 0.7 and g.zmax > 1.5]
        sg = 1 if naam == "rechts" else -1
        begin = {id(g): float((g.a - hoek) @ diep) for g in W}
        if st:  # voorhuis en stal van ander materiaal
            for g in W:
                a = (st[0] - begin[id(g)]) * sg
                s0, s1 = (max(a, 0), g.L) if sg > 0 else (0, min(a, g.L))
                if s1 - s0 > 0.1:
                    bekleed(g, s0, s1, 0, 99, st[1], st[2], 0.012)

        def zoek_(v):  # muurdeel op v meter achter de voorgevel
            c = [(g, (v - begin[id(g)]) * sg) for g in W]
            c = [(g, s) for g, s in c if 0 <= s <= g.L]
            return max(c, key=lambda q: float((q[0].a - hoek) @ uit), default=None)

        for d in o[naam]:
            if d[0] == "stal":
                for g in W:
                    a, b = (d[1] - begin[id(g)]) * sg, (d[2] - begin[id(g)]) * sg
                    a, b = np.clip(a, 0.25, g.L - 0.25), np.clip(b, 0.25, g.L - 0.25)
                    if abs(b - a) > 2.2:
                        staldeel(p, g, sg, float(a), float(b), d[3], o)
                continue
            q = zoek_(d[1])
            if not q:
                continue
            g, s = q
            if d[0] == "raam":
                venster(g, s, d[2], d[3], d[4], d[5], koz, luik if d[6] else None)
            else:
                b, h = d[2], min(2.1, ztop(g, s - 0.6, s + 0.6) - RIET_ - 0.12)
                if h > 1.6:
                    vlak(g, s - b / 2 - 0.09, s + b / 2 + 0.09, 0.08, 0.17 + h, "verf", koz, 0.014)
                    raam(g, d[3], s - b / 2, 0.08, b, h, WIT, None, 0.02)
                    kist(g, s - b / 2 - 0.2, s + b / 2 + 0.2, 0, 0.08, 0.7, "tegels", (0.9, 0.9, 0.9))
                    if p.deur is None:
                        p.deur = (pt(g, s, 0, 0.9), g.n)
    A = [g for g in p.G if g.n @ diep > 0.9 and g.L > 8]
    if A:
        g = max(A, key=lambda g: g.L)
        if st:
            bekleed(g, 0, g.L, 0, 99, st[1], st[2], 0.012)
        achterkant(p, g, o)
        vlechtingen(g, *((st[1], st[2]) if st else (la, tuple(np.array(t) * (1.10, 1.06, 1.04)))))
    for g in p.G:
        if g.L > 0.5 and g.zmax > 1:
            h = ph if g is f else min(ph, 0.55)
            if pk is not None and h > 0:
                kist(g, 0, g.L, -0.05, h, 0.03, "verf", pk, 0, "tn")
