"""Fietsenrekken, banken, bushokjes, brievenbus, afvalbak en speeltoestellen. Eigen ontwerp, zonder merk.

x = vooruit, y = links, z = omhoog, meters. model.py geeft de klasse M mee en schrijft de driehoeken weg. De shader tekent beide
kanten van een vlak, dus dunne dingen zijn hier een enkele strook.
"""

import math

import numpy as np

STAAL = (0.47, 0.48, 0.50)
DONKER = (0.13, 0.14, 0.15)
RUBBER = (0.09, 0.09, 0.095)
HOUT = (0.46, 0.38, 0.29)
HOUT2 = (0.41, 0.34, 0.26)
PAAL = (0.47, 0.37, 0.26)
ROOD = (0.58, 0.16, 0.13)
BLAUW = (0.18, 0.28, 0.44)
GEEL = (0.72, 0.56, 0.20)
GROEN = (0.17, 0.28, 0.22)
P = lambda *p: np.array(p, float)


def lijn(m, punten, r, k, mat=0, n=6, dop=False):
    """ronde buis langs punten"""
    for a, b in zip(punten[:-1], punten[1:]):
        m.buis(a, b, r, r, k, mat, n, dop)


def boog(c, r, a0, a1, n, y=0.0):
    """punten op een cirkel in het vlak van x en z, hoeken in graden"""
    return [P(c[0] + r * math.cos(a), y, c[1] + r * math.sin(a)) for a in np.radians(np.linspace(a0, a1, n + 1))]


def strook(m, punten, breed, k, mat=0):
    """platte band langs punten, breed in y"""
    d = P(0, breed / 2, 0)
    for a, b in zip(punten[:-1], punten[1:]):
        m.quad(a - d, b - d, b + d, a + d, k, mat)


def plaat(m, omtrek, y, dik, k, mat=0):
    """bolle veelhoek in het vlak van x en z, met dikte in y"""
    v = [P(x, y - dik / 2, z) for x, z in omtrek]
    a = [P(x, y + dik / 2, z) for x, z in omtrek]
    for i in range(1, len(v) - 1):
        m.tri(v[0], v[i], v[i + 1], k, mat)
        m.tri(a[0], a[i + 1], a[i], k, mat)
    for i in range(len(v)):
        j = (i + 1) % len(v)
        m.quad(v[i], a[i], a[j], v[j], k, mat)


# ---- fietsen in het rek ----
# kleur, instap (laag of een rechte buis), krat of mand voorop, hoe ver hij vooruit staat en hoe scheef
FIETSEN = {
    0: ((0.12, 0.13, 0.14), "laag", None, 0.00, 0.03),
    1: ((0.20, 0.24, 0.29), "recht", None, 0.03, -0.04),
    2: ((0.11, 0.11, 0.12), "laag", "krat", -0.02, 0.05),
    4: ((0.55, 0.56, 0.56), "laag", None, 0.02, 0.02),
    5: ((0.27, 0.16, 0.16), "recht", None, -0.03, -0.05),
    7: ((0.20, 0.25, 0.23), "laag", "mand", 0.01, 0.04),
}
WIEL = 0.335
ACHTER, VOOR, TRAPAS = -0.54, 0.53, (-0.09, 0.29)


class Schuin:
    """zet wat je tekent een beetje scheef in het rek: om de grond gekanteld en verschoven"""

    def __init__(s, m, y, x, kant):
        s.m, s.q = m, lambda p: P(p[0] + x, p[1] + y + p[2] * kant, p[2])

    def quad(s, a, b, c, d, k, mat=0):
        s.m.quad(s.q(a), s.q(b), s.q(c), s.q(d), k, mat)

    def tri(s, a, b, c, k, mat=0):
        s.m.tri(s.q(a), s.q(b), s.q(c), k, mat)

    def buis(s, a, b, r0, r1, k, mat=0, n=8, dop=True):
        s.m.buis(s.q(a), s.q(b), r0, r1, k, mat, n, dop)


def fiets(m, kleur, instap, voorop, ver):
    zadel, balhoofd, onder = P(-0.265, 0, 0.80), P(0.335, 0, 0.88), P(0.365, 0, 0.72)
    bb, as_a, as_v = P(TRAPAS[0], 0, TRAPAS[1]), P(ACHTER, 0, WIEL), P(VOOR, 0, WIEL)
    n = 3
    for x in (ACHTER, VOOR):
        ring = boog((x, WIEL), WIEL - 0.018, 0, 360, 8 if ver else 14)
        lijn(m, ring, 0.018, RUBBER, 0, 3)
        if not ver:
            strook(m, boog((x, WIEL), WIEL - 0.040, 0, 360, 14), 0.022, STAAL)
            for a in np.radians(np.arange(9, 180, 36)):  # spaken, van rand tot rand
                u, w = P(math.cos(a), 0, math.sin(a)) * 0.29, P(-math.sin(a), 0, math.cos(a)) * 0.0016
                c = P(x, 0, WIEL)
                m.quad(c - u - w, c + u - w, c + u + w, c - u + w, STAAL)
            m.buis((x, -0.04, WIEL), (x, 0.04, WIEL), 0.018, 0.018, STAAL, 0, 4, False)
        if ver:
            continue
        # spatbord
        strook(m, boog((x, WIEL), WIEL + 0.014, *((28, 172) if x < 0 else (18, 150)), 6), 0.045, kleur)
    b = lambda p, q, r: m.buis(p, q, r, r, kleur, 0, n if ver or r < 0.013 else 4, False)
    b(bb, zadel, 0.017)
    if instap == "recht":
        b(bb, onder, 0.018)
        b(P(-0.250, 0, 0.755), P(0.340, 0, 0.850), 0.016)
    else:
        lijn(m, [onder, P(0.20, 0, 0.44), P(0.05, 0, 0.32), bb][:: 3 if ver else 1], 0.021, kleur, 0, 3 if ver else 4)
    b(balhoofd, onder, 0.021)
    for y in (0.05, -0.05)[: 1 if ver else 2]:
        o = P(0, y if not ver else 0, 0)
        b(onder + o * 0.8, as_v + o, 0.011)
        b(bb + o * 0.6, as_a + o, 0.010)
        b(P(-0.235, 0, 0.70), as_a + o, 0.009)
    # kettingkast en trappers
    if ver:
        m.quad((-0.56, -0.05, 0.30), (0.0, -0.05, 0.22), (0.0, -0.05, 0.37), (-0.56, -0.05, 0.38), DONKER)
    else:
        kast = [(-0.56, 0.30), (-0.10, 0.205), (0.00, 0.25), (0.00, 0.34), (-0.10, 0.385), (-0.56, 0.38)]
        plaat(m, kast, -0.055, 0.02, DONKER)
    if not ver:
        m.buis((-0.09, -0.09, 0.29), (0.02, -0.09, 0.17), 0.009, 0.009, STAAL, 0, 4, False)
        m.buis((-0.09, 0.07, 0.29), (-0.20, 0.07, 0.41), 0.009, 0.009, STAAL, 0, 4, False)
        for x, y, z in ((0.02, -0.135, 0.17), (-0.20, 0.115, 0.41)):
            m.quad(
                (x - 0.04, y - 0.045, z),
                (x + 0.04, y - 0.045, z),
                (x + 0.04, y + 0.045, z),
                (x - 0.04, y + 0.045, z),
                DONKER,
            )
    # zadel: breed achter, smal voor, met afhangende rand
    if not ver:
        m.buis((-0.262, 0, 0.79), (-0.285, 0, 0.90), 0.012, 0.012, STAAL, 0, 3, False)
    Z = [(-0.41, 0.085, 0.925), (-0.33, 0.092, 0.930), (-0.24, 0.045, 0.920), (-0.14, 0.018, 0.915)]
    for (x, w, z), (x2, w2, z2) in zip(Z[:-1], Z[1:]):
        m.quad((x, -w, z), (x2, -w2, z2), (x2, w2, z2), (x, w, z), RUBBER)
        for s in () if ver else (1, -1):
            m.quad((x, s * w, z), (x2, s * w2, z2), (x2, s * w2 * 0.8, z2 - 0.045), (x, s * w * 0.8, z - 0.045), RUBBER)
    # stuur met een bocht naar achteren
    m.buis(balhoofd, (0.310, 0, 1.03), 0.012, 0.012, STAAL, 0, 3, False)
    for s in (1, -1):
        S = [P(0.310, 0, 1.03), P(0.345, 0.14 * s, 1.085), P(0.285, 0.265 * s, 1.085), P(0.175, 0.285 * s, 1.065)]
        lijn(m, S[:: 3 if ver else 1], 0.011, STAAL, 0, n)
        if not ver:
            m.buis(S[-1], P(0.10, 0.292 * s, 1.055), 0.017, 0.017, RUBBER, 0, 4)
    # drager en licht
    for y in (0,) if ver else (-0.055, 0.055):
        w = 0.05 if ver else 0.008
        m.quad((-0.73, y - w, 0.735), (-0.30, y - w, 0.735), (-0.30, y + w, 0.735), (-0.73, y + w, 0.735), DONKER)
        m.buis((-0.66, y, 0.735), (ACHTER, y, WIEL), 0.006, 0.006, DONKER, 0, 3, False)
    if not ver:
        for x in (-0.72, -0.60, -0.48, -0.36):
            m.quad(
                (x - 0.008, -0.06, 0.733),
                (x + 0.008, -0.06, 0.733),
                (x + 0.008, 0.06, 0.733),
                (x - 0.008, 0.06, 0.733),
                DONKER,
            )
        m.buis((0.395, 0, 0.86), (0.455, 0, 0.86), 0.024, 0.034, DONKER, 0, 5)
    m.quad(
        (-0.745, -0.035, 0.67), (-0.745, 0.035, 0.67), (-0.745, 0.035, 0.72), (-0.745, -0.035, 0.72), (0.62, 0.05, 0.04)
    )
    if voorop:
        k = (0.27, 0.29, 0.31) if voorop == "krat" else (0.42, 0.35, 0.26)
        x0, x1, w, z0, z1 = 0.40, 0.70, 0.19, 0.90, 1.12
        if voorop == "mand":
            z0, z1, w = 0.86, 1.08, 0.17
        t = 0.03
        H = [(x0 + t, -w + t), (x1 - t, -w + t), (x1 - t, w - t), (x0 + t, w - t)]
        B = [(x0, -w), (x1, -w), (x1, w), (x0, w)]
        m.quad(*[P(x, y, z0) for x, y in H], k)
        for i in range(4):
            j = (i + 1) % 4
            m.quad(P(*H[i], z0), P(*H[j], z0), P(*B[j], z1), P(*B[i], z1), k)


def fietsenrek(M, ver):
    m = M()
    for x in (-0.05, 0.62):  # twee liggers op de grond
        m.doos((x, 0, 0.03), (0.05, 4.75, 0.05), STAAL)
    for i in range(8):
        y = (i - 3.5) * 0.6
        # een klem van twee beugels houdt het voorwiel vast
        for d in (-0.035, 0.035):
            B = [
                P(0.20, y + d, 0.05),
                P(0.24, y + d, 0.42),
                P(0.34, y + d, 0.50),
                P(0.52, y + d, 0.50),
                P(0.60, y + d, 0.42),
                P(0.62, y + d, 0.05),
            ]
            if not ver:
                lijn(m, [B[0], B[2], B[3], B[5]], 0.011, STAAL, 0, 3)
            elif d > 0:
                strook(m, [B[0], B[2], B[3], B[5]], 0.03, STAAL)
        if i in FIETSEN:
            kleur, instap, voorop, x, kant = FIETSEN[i]
            fiets(Schuin(m, y, x, kant), kleur, instap, voorop, ver)
    return m


# ---- banken en hokjes ----
def bank(M):
    m = M()
    for i in range(5):  # zitting, iets hol
        x = -0.17 + i * 0.098
        m.doos((x, 0, 0.455 + 0.012 * abs(i - 2) ** 1.3), (0.082, 1.80, 0.034), (HOUT, HOUT2)[i % 2])
    for i, z in enumerate((0.60, 0.71, 0.82)):
        m.doos((-0.255 - (z - 0.6) * 0.22, 0, z), (0.030, 1.80, 0.088), (HOUT2, HOUT)[i % 2], 0, 0, -0.21)
    for y in (-0.66, 0.66):  # gegoten poten met een doorlopende rugsteun
        V = [P(0.25, y, 0.0), P(0.19, y, 0.24), P(0.235, y, 0.43)]
        A = [P(-0.27, y, 0.0), P(-0.20, y, 0.24), P(-0.235, y, 0.44), P(-0.335, y, 0.88)]
        for L in (V, A):
            for a, b in zip(L[:-1], L[1:]):
                q = P(0.022, 0, 0)
                for d in (-0.022, 0.022):
                    o = P(0, d, 0)
                    m.quad(a - q + o, a + q + o, b + q + o, b - q + o, DONKER)
                for s in (-1, 1):
                    o = P(0, 0.022, 0)
                    m.quad(a + s * q - o, a + s * q + o, b + s * q + o, b + s * q - o, DONKER)
        m.doos((0, y, 0.425), (0.47, 0.044, 0.030), DONKER)
        m.doos((0.0, y, 0.20), (0.40, 0.03, 0.03), DONKER)
    return m


def abri(M):
    """bushokje: helder glas zie je alleen aan de lijsten en de witte streepjes erop"""
    m = M()
    K, LICHT = (0.24, 0.27, 0.28), (0.80, 0.81, 0.80)
    for x, y in ((-0.7, -1.85), (-0.7, 1.85), (0.55, -1.85), (0.55, 1.85), (-0.7, -0.62), (-0.7, 0.62)):
        m.doos((x, y, 1.19), (0.06, 0.06, 2.38), K)
    # dak met een iets schuine onderkant en een lichte rand
    m.doos((0.02, 0, 2.42), (1.72, 4.05, 0.09), K)
    m.doos((0.02, 0, 2.475), (1.66, 3.99, 0.03), (0.52, 0.54, 0.54))
    m.doos((0.0, 0, 2.365), (0.10, 3.3, 0.03), LICHT)
    vakken = [((-0.7, a, 0), (-0.7, b, 0)) for a, b in ((-1.82, -0.65), (-0.59, 0.59), (0.65, 1.82))]
    vakken += [((-0.67, y, 0), (0.52, y, 0)) for y in (-1.85, 1.85)]
    for a, b in vakken:
        a, b = P(*a), P(*b)
        d = (b - a) / np.linalg.norm(b - a)
        for z in (0.30, 2.14):
            o = P(0, 0, z)
            m.buis(a + o, b + o, 0.018, 0.018, K, 0, 4, False)
        for z in (1.02, 1.52):  # streepjes op ooghoogte, tegen het glas
            for t in np.linspace(0.06, 0.94, 9):
                c = a + (b - a) * t + P(0, 0, z)
                m.quad(
                    c - d * 0.022 - P(0, 0, 0.022),
                    c + d * 0.022 - P(0, 0, 0.022),
                    c + d * 0.022 + P(0, 0, 0.022),
                    c - d * 0.022 + P(0, 0, 0.022),
                    LICHT,
                )
    for i in range(3):
        m.doos((-0.52 + i * 0.105, 0, 0.485), (0.09, 2.7, 0.035), (HOUT, HOUT2)[i % 2])
    for y in (-1.1, 1.1):
        m.doos((-0.41, y, 0.24), (0.05, 0.05, 0.46), K)
        m.doos((-0.41, y, 0.455), (0.32, 0.05, 0.03), K)
    # vertrekstaten in een lijst, zonder leesbare tekst
    m.doos((-0.665, 1.24, 1.45), (0.02, 0.46, 0.66), K)
    m.quad((-0.650, 1.05, 1.16), (-0.650, 1.43, 1.16), (-0.650, 1.43, 1.74), (-0.650, 1.05, 1.74), (0.84, 0.84, 0.80))
    for i in range(6):
        z = 1.66 - i * 0.082
        m.quad(
            (-0.647, 1.08, z),
            (-0.647, 1.40 - 0.05 * (i % 3), z),
            (-0.647, 1.40 - 0.05 * (i % 3), z - 0.022),
            (-0.647, 1.08, z - 0.022),
            (0.45, 0.47, 0.50),
        )
    return m


def bak(M):
    m = M()
    k, d = (0.17, 0.25, 0.20), (0.11, 0.13, 0.13)
    m.buis((0, 0, 0), (0, 0, 0.05), 0.19, 0.19, d, 0, 14, False)
    m.buis((0, 0, 0.05), (0, 0, 0.74), 0.215, 0.225, k, 0, 14, False)
    m.buis((0, 0, 0.74), (0, 0, 0.78), 0.235, 0.235, d, 0, 14)
    for a in np.radians((45, 135, 225, 315)):  # vier stijltjes met de open gleuf ertussen
        x, y = 0.20 * math.cos(a), 0.20 * math.sin(a)
        m.buis((x, y, 0.77), (x, y, 0.95), 0.014, 0.014, d, 0, 4, False)
    m.buis((0, 0, 0.785), (0, 0, 0.79), 0.19, 0.19, (0.02, 0.02, 0.02), 0, 10)
    m.buis((0, 0, 0.94), (0, 0, 0.97), 0.24, 0.24, k, 0, 14)
    m.buis((0, 0, 0.97), (0, 0, 1.05), 0.24, 0.07, k, 0, 14)
    return m


def brievenbus(M):
    m = M()
    k, d = (0.63, 0.28, 0.14), DONKER
    m.doos((0, 0, 0.44), (0.09, 0.09, 0.88), d)
    m.doos((0, 0, 0.015), (0.24, 0.24, 0.03), d)
    # kast met een bol dak
    O = [
        (-0.19, 0.87),
        (0.19, 0.87),
        (0.19, 1.42),
        (0.15, 1.475),
        (0.07, 1.50),
        (-0.07, 1.50),
        (-0.15, 1.475),
        (-0.19, 1.42),
    ]
    plaat(m, O, 0, 0.50, k)
    for y in (-0.12, 0.12):  # twee gleuven met een klepje, en een deurtje eronder
        m.doos((0.192, y, 1.33), (0.012, 0.19, 0.045), (0.03, 0.03, 0.03))
        m.doos((0.200, y, 1.362), (0.030, 0.20, 0.012), (0.50, 0.21, 0.10))
    for y in (-0.21, 0.21):
        m.doos((0.191, y, 1.07), (0.006, 0.008, 0.32), (0.36, 0.15, 0.08))
    for z in (0.91, 1.23):
        m.doos((0.191, 0, z), (0.006, 0.42, 0.008), (0.36, 0.15, 0.08))
    m.quad((0.194, -0.07, 1.10), (0.194, 0.07, 1.10), (0.194, 0.07, 1.19), (0.194, -0.07, 1.19), (0.82, 0.82, 0.78))
    return m


# ---- speeltoestellen ----
def glijbaan(M):
    m = M()
    # goot van roestvast staal: steil, en onderaan uitlopend
    L = [P(-1.50, 0, 1.46), P(-1.25, 0, 1.42), P(0.70, 0, 0.44), P(1.00, 0, 0.33), P(1.30, 0, 0.28), P(1.62, 0, 0.27)]
    strook(m, L, 0.46, (0.70, 0.72, 0.74), 3)
    strook(m, [p - P(0, 0, 0.03) for p in L], 0.52, STAAL)
    for s in (1, -1):
        for a, b in zip(L[:-1], L[1:]):
            o, w = P(0, 0.23 * s, 0), P(0, 0.27 * s, 0.17)
            m.quad(a + o, b + o, b + w, a + w, ROOD)
            m.quad(a + w, b + w, b + P(0, 0.29 * s, -0.03), a + P(0, 0.29 * s, -0.03), ROOD)
        m.buis((1.12, 0.2 * s, 0), (1.12, 0.2 * s, 0.30), 0.025, 0.025, STAAL, 0, 6, False)
        # schotten opzij van de vloer
        plaat(
            m,
            [(-2.32, 1.55), (-1.62, 1.55), (-1.62, 2.00), (-1.75, 2.08), (-2.19, 2.08), (-2.32, 2.00)],
            0.36 * s,
            0.022,
            (GEEL, BLAUW)[s > 0],
        )
        m.buis((-1.56, 0.31 * s, 1.55), (-1.56, 0.31 * s, 2.05), 0.016, 0.016, STAAL, 0, 5, False)
    for i in range(5):
        m.doos((-2.32 + i * 0.176, 0, 1.45), (0.160, 0.74, 0.04), (HOUT, HOUT2)[i % 2])
    for x in (-1.58, -2.36):
        for y in (-0.38, 0.38):
            m.buis((x, y, 0), (x, y, 2.38), 0.055, 0.050, PAAL, 0, 9)
    # trap
    for y in (-0.27, 0.27):
        m.buis((-3.00, y, 0), (-2.38, y, 1.45), 0.030, 0.030, PAAL, 0, 6, False)
        lijn(m, [P(-3.02, y * 1.15, 0.55), P(-2.40, y * 1.15, 2.0)], 0.016, STAAL, 0, 5)
    for i in range(1, 6):
        t = i / 6
        m.doos((-3.00 + 0.62 * t, 0, 1.45 * t), (0.13, 0.56, 0.035), HOUT)
    # puntdak van planken
    for s in (1, -1):
        a, b = P(0, 0.56 * s, 2.24), P(0, 0, 2.80)
        for i in range(3):
            p, q = a + (b - a) * i / 3 + P(0, 0, 0.02 * i), a + (b - a) * (i + 1.12) / 3 + P(0, 0, 0.02 * i)
            for d in (0, 0.03):
                o = P(0, 0, d)
                m.quad(
                    p + P(-2.56, 0, 0) + o,
                    p + P(-1.38, 0, 0) + o,
                    q + P(-1.38, 0, 0) + o,
                    q + P(-2.56, 0, 0) + o,
                    BLAUW,
                )
            m.quad(p + P(-2.56, 0, 0), p + P(-1.38, 0, 0), p + P(-1.38, 0, 0.03), p + P(-2.56, 0, 0.03), BLAUW)
    return m


def schommel(M):
    m = M()
    m.buis((0, -1.85, 2.2), (0, 1.85, 2.2), 0.045, 0.045, STAAL, 0, 9)
    for y in (-1.7, 1.7):
        for x in (-0.80, 0.80):
            m.buis((x, y + math.copysign(0.12, y), 0), (0, y, 2.2), 0.045, 0.045, GEEL, 0, 9)
        m.buis((-0.50, y * 1.026, 0.82), (0.50, y * 1.026, 0.82), 0.028, 0.028, GEEL, 0, 7, False)
        m.buis((0, y - 0.07, 2.2), (0, y + 0.07, 2.2), 0.066, 0.066, DONKER, 0, 9)
    for y, sw in ((-0.70, 0.10), (0.70, -0.04)):  # de zitjes hangen niet precies recht
        Z = [(-0.10, 0.215), (-0.05, 0.235), (0.05, 0.235), (0.10, 0.215)]
        z = 0.47
        for (x, w), (x2, w2) in zip(Z[:-1], Z[1:]):
            for d in (0, 0.035):
                m.quad(
                    (x + sw, y - w, z + d),
                    (x2 + sw, y - w2, z + d),
                    (x2 + sw, y + w2, z + d),
                    (x + sw, y + w, z + d),
                    RUBBER,
                )
        for s in (1, -1):
            m.quad(
                (sw + 0.10 * s, y - 0.215, z),
                (sw + 0.10 * s, y + 0.215, z),
                (sw + 0.10 * s, y + 0.215, z + 0.035),
                (sw + 0.10 * s, y - 0.215, z + 0.035),
                RUBBER,
            )
        for d in (-0.205, 0.205):
            m.buis((0, y + d, 2.08), (0, y + d, 2.2), 0.014, 0.014, DONKER, 0, 5, False)
            # ketting: schakels om en om gedraaid
            a, b, N = P(sw, y + d, z + 0.03), P(0, y + d, 2.09), 14
            for i in range(N):
                p, q = a + (b - a) * i / N, a + (b - a) * (i + 1.05) / N
                w = P(0.010, 0, 0) if i % 2 else P(0, 0.010, 0)
                m.quad(p - w, p + w, q + w, q - w, STAAL)
    return m


def klimrek(M):
    """klimboog met sporten"""
    m = M()
    N = 10
    B = [P(1.35 * math.cos(a), 0, 1.60 * math.sin(a)) for a in np.linspace(0, math.pi, N + 1)]
    for y in (-0.62, 0.62):
        lijn(m, [p + P(0, y, 0) for p in B], 0.028, BLAUW, 0, 8)
        for x in (-1.35, 1.35):
            m.buis((x, y, 0), (x, y, 0.02), 0.07, 0.07, DONKER, 0, 8)
    for i in range(1, N):
        m.buis(B[i] - P(0, 0.62, 0), B[i] + P(0, 0.62, 0), 0.019, 0.019, ROOD if i % 2 else GEEL, 0, 7, False)
    return m


def wipkip(M):
    """veerfiguur: een kip op een veer"""
    m = M()
    S = [
        P(0.085 * math.cos(a), 0.085 * math.sin(a), 0.04 + a * 0.0165)
        for a in np.arange(0, 6 * 2 * math.pi - 14.8, 0.628)
    ]
    lijn(m, S, 0.013, DONKER, 0, 4)
    m.buis((0, 0, 0), (0, 0, 0.04), 0.13, 0.12, STAAL, 0, 10)
    m.doos((0, 0, 0.425), (0.26, 0.20, 0.025), STAAL)
    lijf = [(-0.20, 0.43), (0.16, 0.43), (0.30, 0.54), (0.33, 0.68), (0.20, 0.74), (-0.16, 0.70), (-0.34, 0.60)]
    hals = [(0.14, 0.66), (0.33, 0.64), (0.37, 0.90), (0.31, 1.00), (0.21, 1.01), (0.15, 0.93)]
    staart = [(-0.18, 0.58), (-0.24, 0.72), (-0.42, 0.90), (-0.46, 0.78), (-0.38, 0.62)]
    for y in (-0.13, 0.13):
        plaat(m, lijf, y, 0.022, ROOD)
        plaat(m, staart, y, 0.020, GEEL)
        plaat(m, [(-0.12, 0.50), (0.08, 0.48), (0.16, 0.56), (0.02, 0.64), (-0.16, 0.62)], y * 1.13, 0.016, GEEL)
    plaat(m, hals, 0, 0.05, ROOD)
    plaat(m, [(0.35, 0.90), (0.46, 0.865), (0.355, 0.83)], 0, 0.04, GEEL)
    plaat(m, [(0.19, 1.00), (0.22, 1.08), (0.27, 1.03), (0.31, 1.07), (0.32, 0.99)], 0, 0.03, GEEL)
    for y in (-0.027, 0.027):
        plaat(m, [(0.285, 0.93), (0.31, 0.93), (0.32, 0.95), (0.30, 0.97), (0.28, 0.955)], y, 0.006, (0.03, 0.03, 0.03))
    m.doos((-0.06, 0, 0.735), (0.30, 0.26, 0.030), DONKER)
    m.buis((0.21, -0.19, 0.83), (0.21, 0.19, 0.83), 0.016, 0.016, DONKER, 0, 7)
    m.buis((0.02, -0.24, 0.50), (0.02, 0.24, 0.50), 0.016, 0.016, DONKER, 0, 7)
    return m


def maak(M):
    """alles, met de naam in model.bin"""
    for naam, m in (
        ("bank0_0", bank(M)),
        ("bak0_0", bak(M)),
        ("abri0_0", abri(M)),
        ("fietsenrek0_0", fietsenrek(M, False)),
        ("fietsenrek0_1", fietsenrek(M, True)),
        ("brievenbus0_0", brievenbus(M)),
        ("speel0_0", glijbaan(M)),
        ("speel1_0", schommel(M)),
        ("speel2_0", klimrek(M)),
        ("speel3_0", wipkip(M)),
    ):
        print(naam, m.klaar(naam), end=" ")
    print()
