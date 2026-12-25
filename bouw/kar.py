"""De balenkar voor achter je eigen trekker: een kipper met een laadkraan. Eigen ontwerp, zonder merk en zonder kenteken.

python bouw/kar.py          maakt public/data/kar.bin en kar.json

x = vooruit, y = links, z = omhoog, meters. Het midden tussen de twee assen staat op x = 0, het oog van de dissel op x = DISSEL.
Wat beweegt is getekend rond zijn eigen scharnier: de bak en de klep, en de kraan met zuil, giek, stok, kop en twee bekken.
src/kar.js zet alles in elkaar met de maten uit kar.json.
"""

from trekker import licht, omwenteling, pijp, wiel
from voertuig import *

DISSEL = 4.50  # oog van de dissel voor het midden van de assen
R, B = 0.60, 0.58  # een baal: straal en halve breedte
VLOER, RAND = 1.06, 1.21  # hoogte van de vloer en halve breedte van de bak
X0, X1 = -2.50, 2.52
RW, BW, YW, AS = 0.46, 0.19, 0.88, 0.57  # wiel: straal, halve breedte, plek opzij, assen voor en achter het midden
KIP = (-2.30, 0.92)  # scharnier van de bak
KLEP = (X0 - 0.03, VLOER)  # en van de klep, met de bak plat
ZUIL = (3.02, 0.96)  # voet van de kraan
SCHOUDER, GIEK, STOK = 1.42, 2.55, 2.50  # hoogte op de zuil en lengte van de twee armen
BEK = (0.17, -0.24)  # scharnier van een bek onder de kop; een baal hangt met zijn bovenkant op dezelfde hoogte
SLEUF = [(1.86, 0.62, -0.62, -1.86), (0.59, -0.59)]  # plekken op de bak, van voor naar achter en links en rechts
RAAM = [(0.7, 0.66), (1.15, 0.96)]  # kipcilinder: onder aan het raam, boven aan de bak


def koker(M, deel, a, b, breed, hoog, mat, eind=1.0, r=0.018, ao=None, spiegel=False):
    """rechte balk met ronde hoeken van a naar b; eind: hoeveel smaller en lager hij aan het eind is"""
    a, b = np.array(a, float), np.array(b, float)
    t = (b - a) / np.linalg.norm(b - a)
    y = np.array([0, 1.0, 0]) if abs(t[1]) < 0.9 else np.array([1.0, 0, 0])
    y -= t * (y @ t)
    y /= np.linalg.norm(y)
    z = np.cross(t, y)
    w, h = breed / 2, hoog / 2
    P = rond([(-w, -h), (w, -h), (w, h), (-w, h)], r, 3)
    n = len(P)
    m = np.roll(P, -1, 0) - np.roll(P, 1, 0)
    m = np.column_stack([m[:, 1], -m[:, 0]])
    m /= np.linalg.norm(m, axis=1, keepdims=True)
    ring = lambda c, k: c + (P[:, :1] * y + P[:, 1:] * z) * k
    V = np.vstack([ring(a, 1), ring(b, eind)] * 2)
    N = np.vstack([m[:, :1] * y + m[:, 1:] * z] * 2 + [np.tile(-t, (n, 1)), np.tile(t, (n, 1))])
    T = []
    for i in range(n):
        j = (i + 1) % n
        T += [(i, j, n + j), (i, n + j, n + i)]
    for i in range(1, n - 1):
        T += [(2 * n, 2 * n + i + 1, 2 * n + i), (3 * n, 3 * n + i, 3 * n + i + 1)]
    T = np.array(T)
    e = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    om = (e * N[T].mean(1)).sum(1) < 0
    T[om] = T[om][:, ::-1]
    (M.spiegel if spiegel else M.bij)(deel, V, T, N, mat, ao=licht(V, N) if ao is None else ao)


def pen(M, deel, x, z, half, r, mat="metaal"):
    """scharnierpen dwars op de rijrichting"""
    pijp(M, deel, [(x, -half, z), (x, half, z)], r, mat, 10)


def raam(M):
    D = "raam"
    koker(M, D, (-2.36, 0.44, 0.83), (2.86, 0.44, 0.83), 0.09, 0.18, "kunststof", spiegel=True)
    for x in (-2.30, -1.35, 1.35, 2.30, 2.80):
        koker(M, D, (x, -0.44, 0.83), (x, 0.44, 0.83), 0.09, 0.12, "kunststof")
    # dissel: twee balken naar het oog
    koker(M, D, (2.80, 0.43, 0.82), (4.18, 0.07, 0.62), 0.09, 0.15, "kunststof", 0.8, spiegel=True)
    koker(M, D, (4.02, 0, 0.62), (4.40, 0, 0.58), 0.13, 0.11, "kunststof", 0.75)
    a = np.linspace(0, 2 * np.pi, 15)
    pijp(M, D, [(DISSEL + 0.052 * np.cos(q), 0.052 * np.sin(q), 0.58) for q in a], 0.022, "metaal", 6)
    # tandemstel: juk, assen, veren
    for x in (-AS, AS):
        pijp(M, D, [(x, -YW, RW), (x, YW, RW)], 0.055, "kunststof", 8)
    koker(M, D, (-AS - 0.12, 0.60, RW + 0.02), (AS + 0.12, 0.60, RW + 0.02), 0.08, 0.13, "kunststof", spiegel=True)
    koker(M, D, (0, 0.60, 0.50), (0, 0.50, 0.80), 0.20, 0.16, "kunststof", spiegel=True)
    # spatlappen voor en achter de wielen
    for x in (-1.16, 1.16):
        koker(M, D, (x, YW, 0.34), (x, YW, 0.92), 0.40, 0.014, "rubber", r=0.004, spiegel=True, ao=0.7)
    # achterbalk met lichten, driehoekige reflectoren en richtingaanwijzers
    koker(M, D, (-2.44, -1.12, 0.62), (-2.44, 1.12, 0.62), 0.05, 0.17, "lak2")
    koker(M, D, (-2.34, 0.44, 0.80), (-2.42, 0.44, 0.62), 0.08, 0.05, "kunststof", spiegel=True)
    for y0, y1, stof in ((0.86, 1.02, "achterlicht"), (1.03, 1.10, "knipper")):
        V, T, N = plat(rond([(y0, 0.565), (y1, 0.565), (y1, 0.675), (y0, 0.675)], 0.015, 3), 0.014, "x", -2.474)
        M.spiegel(D, V, T, N, stof)
    for y in (-0.72, 0.56):
        V, T, N = plat([(y, 0.555), (y + 0.16, 0.555), (y + 0.08, 0.69)], 0.012, "x", -2.472)
        M.bij(D, V, T, N, "remklauw")
    # zijlampjes
    for x in (-1.75, 1.75):
        koker(M, D, (x - 0.05, 0.505, 0.83), (x + 0.05, 0.505, 0.83), 0.03, 0.035, "knipper", r=0.008, spiegel=True)
    # olietank en gereedschapskist
    koker(M, D, (2.02, 0.70, 0.74), (2.62, 0.70, 0.74), 0.36, 0.30, "lak", r=0.05)
    koker(M, D, (2.02, -0.70, 0.74), (2.62, -0.70, 0.74), 0.36, 0.30, "kunststof", r=0.03)
    pijp(M, D, [(2.32, 0.70, 0.88), (2.32, 0.70, 0.93)], 0.045, "chroom", 10)
    # slangen naar de trekker, en een kast met de kranen
    for y, d in ((0.05, 0.00), (0.09, 0.03), (0.13, 0.01)):
        P = kromme([(2.86, y, 0.98), (3.50, y + 0.02, 0.80 - d), (4.05, y, 0.90), (4.52, y * 0.6, 0.98 - d)], 5)
        pijp(M, D, P, 0.013, "rubber", 5)
    koker(M, D, (2.70, -0.22, 1.06), (2.70, 0.22, 1.06), 0.12, 0.26, "kunststof")
    # voet van de kraan
    koker(M, D, (2.78, 0, 0.90), (3.27, 0, 0.90), 0.72, 0.12, "kunststof")
    omw(M, D, (ZUIL[0], 0, 0), [(0.21, 0.94), (0.21, 1.00), (0.165, 1.02), (0.165, 1.10), (0.0, 1.10)], 20, "metaal")
    # onderste oog van de kipcilinder, scharnieren van de bak
    koker(M, D, (RAAM[0][0], -0.44, RAAM[0][1]), (RAAM[0][0], 0.44, RAAM[0][1]), 0.10, 0.10, "kunststof")
    for y in (-0.44, 0.44):
        pijp(M, D, [(KIP[0], y - 0.09, KIP[1]), (KIP[0], y + 0.09, KIP[1])], 0.045, "metaal", 10)


def omw(M, deel, plek, P, n, mat, ao=1.0):
    """omwentelingsding rechtop"""
    V, T, N = draai(P, n, "z")
    e = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    V = V + plek
    uit = V - np.array([plek[0], plek[1], V[:, 2].mean()])
    if (N * uit).sum() < 0:
        N = -N
    om = (e * N[T].mean(1)).sum(1) < 0
    T[om] = T[om][:, ::-1]
    M.bij(deel, V, T, N, mat, ao=ao)


def bak(M):
    D = "bak"
    # vloer met twee looprails, dwarsbalken eronder
    koker(M, D, (X0, 0, VLOER - 0.03), (X1, 0, VLOER - 0.03), 2 * RAND, 0.06, "lak", r=0.01)
    for y in (0.33, 0.85):
        koker(M, D, (X0 + 0.02, y, VLOER + 0.004), (X1 - 0.12, y, VLOER + 0.004), 0.07, 0.022, "metaal", r=0.006, spiegel=True)
    for x in np.linspace(X0 + 0.14, X1 - 0.12, 9):
        koker(M, D, (x, -RAND + 0.03, 0.965), (x, RAND - 0.03, 0.965), 0.07, 0.09, "lak", ao=0.55)
    koker(M, D, (X0 + 0.02, 0.56, 0.955), (X1 - 0.05, 0.56, 0.955), 0.07, 0.10, "lak", spiegel=True, ao=0.5)
    # rand opzij en een lage buis die de balen tegenhoudt
    koker(M, D, (X0, RAND, VLOER - 0.02), (X1, RAND, VLOER - 0.02), 0.045, 0.17, "lak", spiegel=True)
    for x in np.linspace(X0 + 0.06, X1 - 0.06, 5):
        koker(M, D, (x, RAND + 0.005, VLOER), (x, RAND + 0.045, VLOER + 0.30), 0.045, 0.045, "lak", r=0.008, spiegel=True)
    pijp(M, D, [(X0 + 0.03, RAND + 0.047, VLOER + 0.30), (X1 - 0.03, RAND + 0.047, VLOER + 0.30)], 0.026, "lak", 8, True)
    # voorschot: staanders en buizen, zodat je er vanaf de stoel doorheen kijkt
    x = X1 - 0.035
    for y in (0.42, 1.17):
        koker(M, D, (x, y, VLOER), (x, y, VLOER + 1.10), 0.06, 0.06, "lak", r=0.01, spiegel=True)
    for h in (0.30, 0.57, 0.84, 1.10):
        pijp(M, D, [(x, -1.17, VLOER + h), (x, 1.17, VLOER + h)], 0.024, "lak", 8)
    koker(M, D, (x, -1.17, VLOER + 0.07), (x, 1.17, VLOER + 0.07), 0.05, 0.14, "lak")
    # oog van de kipcilinder
    koker(M, D, (RAAM[1][0], -0.56, RAAM[1][1]), (RAAM[1][0], 0.56, RAAM[1][1]), 0.08, 0.08, "kunststof")


def klep(M):
    """achterklep: rechtop dicht, naar achteren omlaag wordt hij een oploop"""
    D = "klep"
    x, z = KLEP
    for y in (0.16, 0.60, 1.10):
        koker(M, D, (x, y, z), (x, y, z + 0.52), 0.05, 0.05, "lak", r=0.008, spiegel=True)
    for h in (0.02, 0.27, 0.52):
        koker(M, D, (x, -1.13, z + h), (x, 1.13, z + h), 0.05, 0.05, "lak", r=0.008)
    for h in (0.10, 0.185, 0.355, 0.44):
        pijp(M, D, [(x, -1.10, z + h), (x, 1.10, z + h)], 0.011, "metaal", 5)


def poot(M):
    """steunpoot, staat los uit; aangekoppeld schuift src/kar.js hem omhoog"""
    D = "poot"
    x = 3.62
    koker(M, D, (x, 0, 0.05), (x, 0, 0.95), 0.06, 0.06, "metaal", r=0.008)
    omw(M, D, (x, 0, 0), [(0.0, 0.05), (0.12, 0.045), (0.13, 0.0), (0.0, 0.0)][::-1], 14, "metaal")


def kraan(M):
    # zuil: draait op de voet
    D = "zuil"
    x, z = ZUIL
    omw(M, D, (x, 0, z), [(0.15, 0.14), (0.15, 0.20), (0.12, 0.24), (0.115, 1.20)], 16, "plaat")
    top = z + SCHOUDER
    koker(M, D, (x - 0.02, 0.095, z + 1.05), (x, 0.095, top + 0.07), 0.028, 0.24, "plaat", 0.75, r=0.01, spiegel=True, ao=1)
    koker(M, D, (x + 0.10, 0.075, z + 0.36), (x + 0.24, 0.075, z + 0.40), 0.028, 0.16, "plaat", r=0.01, spiegel=True, ao=1)
    pen(M, D, x, top, 0.135, 0.034)
    pen(M, D, x + 0.21, z + 0.39, 0.115, 0.024)
    # giek: loopt naar het eind toe
    D = "giek"
    koker(M, D, (x - 0.06, 0, top), (x + 1.15, 0, top + 0.05), 0.15, 0.20, "plaat", 1.0, ao=1)
    koker(M, D, (x + 1.12, 0, top + 0.05), (x + GIEK - 0.10, 0, top), 0.15, 0.20, "plaat", 0.82, ao=1)
    koker(M, D, (x + GIEK - 0.24, 0.076, top), (x + GIEK + 0.07, 0.076, top), 0.026, 0.17, "plaat", r=0.01, spiegel=True, ao=1)
    koker(M, D, (x + 0.98, 0.06, top - 0.04), (x + 0.98, 0.06, top - 0.19), 0.022, 0.13, "plaat", 0.7, r=0.006, spiegel=True, ao=0.8)
    koker(M, D, (x + 1.02, 0.06, top + 0.10), (x + 1.02, 0.06, top + 0.25), 0.022, 0.13, "plaat", 0.7, r=0.006, spiegel=True, ao=1)
    pen(M, D, x + 0.98, top - 0.17, 0.085, 0.022)
    pen(M, D, x + 1.02, top + 0.23, 0.085, 0.022)
    pen(M, D, x + GIEK, top, 0.115, 0.03)
    for y in (0.082, 0.098):
        P = kromme([(x - 0.02, y, top + 0.05), (x + 0.6, y, top + 0.10), (x + 1.7, y, top + 0.07), (x + GIEK, y, top + 0.05)], 4)
        pijp(M, D, P, 0.011, "rubber", 5)
    # stok, met een stukje achter de elleboog voor de cilinder
    D = "stok"
    e = x + GIEK
    koker(M, D, (e - 0.30, 0, top + 0.11), (e + 0.02, 0, top), 0.10, 0.13, "plaat", 1.15, ao=1)
    koker(M, D, (e - 0.02, 0, top), (e + 1.45, 0, top), 0.115, 0.15, "plaat", 0.94, ao=1)
    koker(M, D, (e + 1.40, 0, top), (e + STOK - 0.05, 0, top), 0.085, 0.11, "metaal", ao=1)
    koker(M, D, (e + STOK - 0.14, 0, top), (e + STOK + 0.045, 0, top), 0.075, 0.09, "kunststof", ao=1)
    pen(M, D, e - 0.28, top + 0.11, 0.075, 0.022)
    # kop: kruiskoppeling, draaimotor en het frame waar de bekken aan hangen; de z is hier gerekend vanaf de pols
    D = "kop"
    koker(M, D, (0.0, 0.056, 0.03), (0.0, 0.056, -0.09), 0.022, 0.08, "kunststof", r=0.006, spiegel=True, ao=1)
    pen(M, D, 0, 0, 0.08, 0.02)
    omw(M, D, (0, 0, 0), [(0.06, -0.07), (0.085, -0.075), (0.085, -0.19), (0.06, -0.20)], 14, "metaal")
    koker(M, D, (-0.24, 0, -0.225), (0.24, 0, -0.225), 0.13, 0.05, "kunststof", ao=1)
    for y in (-0.34, 0.34):
        koker(M, D, (-0.20, y, -0.225), (0.20, y, -0.225), 0.05, 0.06, "kunststof", ao=1)
    koker(M, D, (0, -0.36, -0.225), (0, 0.36, -0.225), 0.10, 0.05, "kunststof", ao=1)
    # bek: twee gebogen tanden om de baal, met een dwarsbuis; dicht liggen ze ertegenaan
    D = "bek"
    c = BEK[1] - R  # midden van de baal onder de pols
    a = np.radians(np.linspace(17, 122, 12))
    k = np.linspace(1, 0.45, 12)  # naar de punt toe smaller
    b0, b1 = R + 0.004, R + 0.004 + 0.052 * k
    P = np.vstack([np.column_stack([np.sin(a) * b0, np.cos(a) * b0 + c]), np.column_stack([np.sin(a) * b1, np.cos(a) * b1 + c])[::-1]])
    for y in (-0.30, 0.30):
        V, T, N = plat(P, 0.022, "y", y)
        M.bij(D, V, T, N, "kunststof")
    for q in (24, 58, 92):
        q = np.radians(q)
        p = (np.sin(q) * (R + 0.035), np.cos(q) * (R + 0.035) + c)
        pijp(M, D, [(p[0], -0.30, p[1]), (p[0], 0.30, p[1])], 0.017, "metaal", 7)
    pen(M, D, BEK[0], BEK[1], 0.36, 0.024)


def cilinders(M):
    """twee stukken van een meter lang langs x: src/kar.js rekt ze op tussen twee scharnieren"""
    for D, r, stof in (("buis", 1.0, "kunststof"), ("stang", 1.0, "chroom")):
        a = np.arange(13) * 2 * np.pi / 12
        V, N, T = [], [], []
        for x in (0, 1):
            V.append(np.column_stack([np.full(13, x), np.cos(a) * r * 0.05, np.sin(a) * r * 0.05]))
            N.append(np.column_stack([np.zeros(13), np.cos(a), np.sin(a)]))
        for i in range(12):
            T += [(i, i + 1, 13 + i + 1), (i, 13 + i + 1, 13 + i)]
        for x, s in ((0, -1), (1, 1)):
            o = sum(map(len, V))
            V.append(np.vstack([V[x][:12], [[x, 0, 0]]]))
            N.append(np.tile([s, 0, 0], (13, 1)))
            T += [(o + 12, o + i, o + (i + 1) % 12) for i in range(12)]
        V, N, T = np.vstack(V), np.vstack(N), np.array(T)
        e = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
        om = (e * N[T].mean(1)).sum(1) < 0
        T[om] = T[om][:, ::-1]
        M.bij(D, V, T, N, stof)


def rond_scharnier(M):
    """delen die draaien verschuiven zodat hun scharnier op het nulpunt ligt"""
    x, z = ZUIL
    for deel, (px, pz) in dict(
        bak=KIP,
        klep=KLEP,
        zuil=(x, z),
        giek=(x, z + SCHOUDER),
        stok=(x + GIEK, z + SCHOUDER),
        bek=BEK,
    ).items():
        for q in M.delen[deel]:
            q["V"] = q["V"] - [px, 0, pz]


if __name__ == "__main__":
    M = Model()
    raam(M)
    bak(M)
    klep(M)
    poot(M)
    kraan(M)
    cilinders(M)
    wiel(M, "wiel", RW, BW, 20, 0.25)
    rond_scharnier(M)
    M.schrijf(
        "kar",
        dict(
            dissel=DISSEL,
            wielen=[AS, YW, RW],
            bak=dict(kip=KIP, klep=KLEP, vloer=VLOER, x0=X0, x1=X1, half=RAND),
            baal=dict(straal=R, half=B),
            sleuf=SLEUF,
            cilinder=RAAM,
            kraan=dict(zuil=ZUIL, schouder=SCHOUDER, giek=GIEK, stok=STOK, bek=BEK),
        ),
    )
