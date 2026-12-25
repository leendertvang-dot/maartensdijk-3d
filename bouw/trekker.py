"""Trekker met kipper voor op de Dorpsweg. Eigen ontwerp, zonder merk en zonder kenteken.

python bouw/trekker.py          maakt public/data/trekker.bin en trekker.json

x = vooruit, y = links, z = omhoog, meters. Trekker: de achteras staat op x = 0. Kipper: de eigen as staat op x = 0.
De bestuurder komt uit leven.bin, src/trekker.js zet hem op de stoel.
"""

from scipy.ndimage import gaussian_filter1d

from leven import stel
from voertuig import *

RA, BA, YA = 0.82, 0.25, 0.80  # achterwiel: straal, halve breedte, plek opzij
RV, BV, YV = 0.56, 0.19, 0.78
RK, BK, YK = 0.50, 0.19, 0.86
AS = 2.45  # voorwielen zoveel meter voor de achterwielen
HAAK = -0.95  # trekhaak achter de achteras
DISSEL = 3.60  # oog van de dissel voor de as van de kipper
m = np.maximum


def licht(V, N, laag=0.5, hoog=1.5):
    """vlakke platen: donkerder aan de onderkant en laag bij de grond"""
    return np.clip(0.72 + 0.28 * N[:, 2], 0.35, 1) * np.clip(0.6 + 0.4 * (V[:, 2] - laag) / (hoog - laag), 0.45, 1)


def blok(M, deel, lo, hi, mat, spiegel=False):
    """rechte kist van lo naar hi"""
    (x0, y0, z0), (x1, y1, z1) = lo, hi
    V, T, N = plat([(x0, z0), (x1, z0), (x1, z1), (x0, z1)], (y1 - y0) / 2, "y", (y0 + y1) / 2)
    (M.spiegel if spiegel else M.bij)(deel, V, T, N, mat, ao=licht(V, N))


def pijp(M, deel, P, r, mat, n=8, spiegel=False):
    V, T, N = buis(P, r, n)
    (M.spiegel if spiegel else M.bij)(deel, V, T, N, mat, ao=licht(V, N))


def omwenteling(M, deel, P, n, mat, ao=0.9):
    V, T, N = draai(P, n)
    # de buitenkant naar buiten draaien
    e = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    if (e * N[T[:, 0]]).sum() < 0:
        T = T[:, ::-1]
    M.bij(deel, V, T, N, mat, ao=ao)


def wiel(M, deel, r, b, noppen, rand):
    """band met schuine noppen; de buitenkant van de velg wijst naar +y"""
    # van binnen naar buiten opgeven: dan wijst de richting naar buiten en kijk je niet door de band heen
    omwenteling(
        M,
        deel,
        [(rand, -b * 0.86), (r * 0.86, -b), (r - 0.045, -b * 0.93), (r - 0.03, 0), (r - 0.045, b * 0.93)]
        + [(r * 0.86, b), (rand, b * 0.86)],
        28,
        "rubber",
    )
    for i in range(noppen):
        for s in (1, -1):
            # een nop loopt schuin van het midden naar de zijkant
            a = (i + (0.5 if s < 0 else 0)) * 2 * np.pi / noppen
            d, w = 0.30 / r * b / 0.25, 0.026 / r
            P = []
            for h, k in ((r - 0.05, 1.25), (r, 1.0)):
                for y, q in ((0.015, 0), (b * 0.96, d)):
                    for t in (-w * k, w * k):
                        P.append((np.cos(a + q + t) * h, y * s, np.sin(a + q + t) * h))
            P = np.array(P)
            for f in ((4, 5, 7, 6), (0, 1, 5, 4), (2, 3, 7, 6), (0, 2, 6, 4), (1, 3, 7, 5)):
                V = P[list(f)]
                n = np.cross(V[1] - V[0], V[2] - V[0])
                n /= np.linalg.norm(n)
                T = np.array([(0, 1, 2), (0, 2, 3)])
                if n @ (V.mean(0) - P.mean(0)) < 0:
                    n, T = -n, T[:, ::-1]
                M.bij(deel, V, T, np.tile(n, (4, 1)), "rubber", ao=0.95)
    # velg: rand, schotel en naaf
    omwenteling(M, deel, [(rand + 0.01, b * 0.86), (rand - 0.03, b * 0.80), (rand - 0.05, b * 0.15)], 20, "lak2", 0.8)
    omwenteling(M, deel, [(rand - 0.05, b * 0.15), (rand * 0.55, b * 0.42), (0.13, b * 0.42)], 20, "lak2", 0.85)
    omwenteling(M, deel, [(0.13, b * 0.42), (0.12, b * 0.75), (0.0, b * 0.80)], 14, "lak2")
    omwenteling(M, deel, [(0.0, -b * 0.40), (rand + 0.015, -b * 0.84)], 20, "kunststof", 0.5)  # achterkant
    for i in range(8):
        a = i * np.pi / 4
        c, s = np.cos(a) * 0.19, np.sin(a) * 0.19
        V, T, N = buis([(c, b * 0.36, s), (c, b * 0.52, s)], 0.014, 5)
        M.bij(deel, V, T, N, "metaal")


def trekker(M):
    D = "trekker"
    # motorkap: loopt naar voren iets af en is bovenop bol
    R = Rooster((0.85, 0, 0.95), (3.20, 0.55, 1.90), 0.016)
    z = R.z + 0.10 * (R.x - 0.95) + 0.35 * R.y**2
    kap = doos(R, (2.0, 0, 1.36), (1.06, 0.40, 0.38), 0.09, None)
    kap = smax(kap, z - 1.76, 0.07)
    kap = smax(kap, R.x + 0.22 * (R.z - 1.2) - 3.02, 0.06)

    stel(M, D, R, kap, 420, "lak")
    # roosters: opzij en in de neus, met lamellen
    for i in range(7):
        x = 1.62 + i * 0.15
        V, T, N = plat([(x, 1.10), (x + 0.10, 1.10), (x + 0.15, 1.38), (x + 0.05, 1.38)], 0.006, "y", 0.402)
        M.spiegel(D, V, T, N, "kunststof", ao=0.8)
    for i in range(5):
        h = 1.08 + i * 0.065
        blok(M, D, (2.90, -0.27, h), (3.035 - 0.22 * (h - 1.12), 0.27, h + 0.042), "kunststof")
    # koplampen in de neus
    for y in (0.09, 0.24):
        V, T, N = plat(rond([(y, 1.46), (y + 0.12, 1.46), (y + 0.12, 1.54), (y, 1.54)], 0.02, 3), 0.02, "x", 2.955)
        M.spiegel(D, V, T, N, "koplamp")
    # motorblok, versnellingsbak en assen
    blok(M, D, (0.90, -0.27, 0.62), (2.85, 0.27, 1.06), "kunststof")
    blok(M, D, (-0.45, -0.30, 0.58), (0.95, 0.30, 1.02), "kunststof")
    pijp(M, D, [(0, -0.62, RA), (0, 0.62, RA)], 0.17, "kunststof", 12)
    pijp(M, D, [(AS, -0.66, RV), (AS, 0.66, RV)], 0.085, "kunststof", 10)
    blok(M, D, (AS - 0.16, -0.20, 0.50), (AS + 0.16, 0.20, 0.75), "kunststof")
    # gewichten voorop
    for i in range(-4, 4):
        blok(M, D, (3.00, i * 0.09 + 0.008, 0.66), (3.18, i * 0.09 + 0.082, 0.98), "kunststof")
    blok(M, D, (2.80, -0.16, 0.74), (3.02, 0.16, 0.88), "kunststof")
    # tank en treden
    R = Rooster((0.88, 0.25, 0.45), (1.75, 0.66, 1.02), 0.018)
    stel(M, "half", R, doos(R, (1.31, 0.44, 0.74), (0.38, 0.17, 0.24), 0.07), 80, "kunststof")
    for i, h in enumerate((0.50, 0.76)):
        blok(M, D, (0.98, 0.60, h), (1.36, 0.78 - i * 0.06, h + 0.03), "metaal", True)
    # spatborden boven de achterwielen
    R = Rooster((-1.02, 0.40, 0.70), (1.05, 1.12, 1.90), 0.018)
    c = (0, 0.80, RA)
    boog = smax(
        smax(cilinder(R, "y", c, RA + 0.135, 0.29, 0.05), -cilinder(R, "y", c, RA + 0.085, 0.5), 0.02),
        1.02 - R.z - 0.34 * R.x,
        0.03,
    )
    stel(M, "half", R, boog, 260, "lak")
    # cabine: vloer, achterkant, stijlen en dak
    blok(M, D, (-0.50, -0.54, 0.98), (0.92, 0.54, 1.10), "kunststof")
    blok(M, D, (-0.56, -0.54, 1.04), (-0.48, 0.54, 1.52), "kunststof")
    blok(M, D, (0.86, -0.40, 1.05), (0.95, 0.40, 1.66), "kunststof")
    for P in (
        [(0.94, 0.56, 1.05), (0.92, 0.64, 1.55), (0.72, 0.66, 2.55)],
        [(0.02, 0.64, 1.72), (0.02, 0.68, 2.55)],
        [(-0.52, 0.56, 1.45), (-0.56, 0.64, 2.55)],
        [(0.92, 0.62, 1.40), (0.02, 0.64, 1.74), (-0.53, 0.58, 1.70)],
    ):
        pijp(M, D, P, 0.030, "pianolak", 7, True)
    R = Rooster((-0.80, 0, 2.45), (1.05, 0.85, 2.85), 0.016)
    dak = doos(R, (0.09, 0, 2.62), (0.80, 0.76, 0.12), 0.09)
    dak = smax(dak, R.z + 0.10 * R.y**2 + 0.05 * (R.x - 0.1) ** 2 - 2.72, 0.04)
    stel(M, D, R, dak, 260, lambda v, n: np.where(v[:, 2] < 2.545, MAT["kunststof"], MAT["lak2"]))
    # werklampen, zwaailamp, richtingaanwijzers en achterlichten
    for x0, x1, s in ((0.87, 0.93, 1), (-0.75, -0.69, -1)):
        for y in (0.40, 0.58):
            blok(M, D, (x0, y, 2.55), (x1, y + 0.12, 2.63), "wit", True)
    omwenteling_op(M, D, (-0.45, 0.50, 2.69), [(0.0, 0.17), (0.045, 0.15), (0.055, 0.03), (0.06, 0.0)], "knipper")
    blok(M, D, (-0.93, 0.86, 1.16), (-0.88, 1.04, 1.28), "achterlicht", True)
    # stoel, stuur en dashboard
    R = Rooster((-0.45, 0, 1.08), (0.30, 0.32, 2.12), 0.018)
    stoel = smin(
        doos(R, (0.02, 0, 1.36), (0.24, 0.24, 0.06), 0.05), doos(R, (-0.27, 0, 1.70), (0.06, 0.22, 0.34), 0.05), 0.05
    )
    stoel = np.minimum(stoel, doos(R, (0.0, 0, 1.18), (0.16, 0.16, 0.14), 0.03))
    stel(M, D, R, stoel, 120, "stof")
    pijp(M, D, [(0.80, 0, 1.30), (0.54, 0, 1.62)], 0.03, "kunststof", 7)
    a = np.linspace(0, 2 * np.pi, 21)
    pijp(M, D, [(0.53 + 0.15 * np.cos(q), 0.20 * np.sin(q), 1.63 + 0.12 * np.cos(q)) for q in a], 0.014, "rubber", 6)
    blok(M, D, (0.70, -0.26, 1.42), (0.90, 0.26, 1.60), "kunststof")
    # uitlaat rechts voor de cabine
    pijp(M, D, [(1.12, -0.46, 1.25), (1.12, -0.50, 1.45), (1.12, -0.50, 2.05)], 0.062, "kunststof", 12)
    pijp(M, D, [(1.12, -0.50, 2.03), (1.12, -0.50, 2.42), (1.08, -0.50, 2.60)], 0.036, "chroom", 10)
    # spiegels
    pijp(M, D, [(0.86, 0.66, 2.30), (0.98, 0.98, 2.28)], 0.013, "kunststof", 5, True)
    blok(M, D, (0.96, 0.90, 1.98), (1.00, 1.10, 2.30), "kunststof", True)
    blok(M, D, (0.950, 0.915, 1.995), (0.962, 1.085, 2.285), "spiegel", True)
    # hefinrichting en trekhaak
    pijp(M, D, [(-0.25, 0.30, 0.62), (-0.98, 0.40, 0.55)], 0.032, "kunststof", 6, True)
    blok(M, D, (HAAK - 0.05, -0.07, 0.50), (-0.40, 0.07, 0.58), "metaal")
    # de ruiten; de voorkant is aan twee kanten van het gas even dik
    ruit = lambda P: np.array(P, float)
    zij = ruit([(0.90, 1.44), (0.90, 1.56), (0.72, 2.52), (0.04, 2.52), (0.04, 1.76)])
    achter = ruit([(0.0, 1.76), (0.0, 2.52), (-0.54, 2.52), (-0.51, 1.72)])
    for P in (zij, achter):
        V, T, N = plat(P, 0.003, "y", 0.0)
        V[:, 1] += 0.60 + 0.055 * (V[:, 2] - 1.4)
        M.spiegel("glas", V, T, N, "kunststof")
    for x0, x1, z0 in ((0.935, 0.73, 1.66), (-0.52, -0.56, 1.53)):
        V, T, N = plat([(-0.58, z0), (0.58, z0), (0.63, 2.52), (-0.63, 2.52)], 0.003, "x", 0.0)
        V[:, 0] += x0 + (x1 - x0) * (V[:, 2] - z0) / (2.52 - z0)
        M.bij("glas", V, T, N, "kunststof")


def omwenteling_op(M, deel, plek, P, mat):
    """klein omwentelingsding rechtop op een plek"""
    V, T, N = draai(P, 12, "z")
    e = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    if (e * N[T[:, 0]]).sum() < 0:
        T = T[:, ::-1]
    if N[V[:, 2] > 0.1][:, 2].mean() < 0:
        N, T = -N, T[:, ::-1]
    M.bij(deel, V + plek, T, N, mat)


def helften(M):
    """stukken die aan een kant zijn gemaakt ook aan de andere kant zetten"""
    for q in M.delen.pop("half"):
        k = dict(ao=q["ao"], binnen=q["bin"])
        M.spiegel("trekker", q["V"], q["T"], q["N"], q["m1"], **k)


def kipper(M):
    """het raam met de assen, de bak die omhoog kan, de klep achteraan en het gras erin; src/kipper.js beweegt ze"""
    D = "kipper"
    x0, x1, y1, z0, z1 = -1.95, 2.65, 1.14, 1.10, 1.98
    # raam met dissel
    blok(M, D, (x0 + 0.1, 0.36, 0.80), (x1 - 0.1, 0.46, 0.98), "kunststof", True)
    for x in np.linspace(x0 + 0.15, x1 - 0.2, 6):
        blok(M, D, (x, -1.05, 0.96), (x + 0.08, 1.05, 1.06), "kunststof")
    pijp(M, D, [(2.0, 0.42, 0.86), (DISSEL - 0.25, 0.05, 0.60)], 0.05, "kunststof", 8, True)
    pijp(M, D, [(DISSEL - 0.40, 0, 0.60), (DISSEL + 0.04, 0, 0.58)], 0.045, "kunststof", 8)
    pijp(M, D, [(2.75, 0.18, 0.62), (2.75, 0.18, 0.18)], 0.03, "metaal", 7)
    pijp(M, D, [(0, -YK, RK), (0, YK, RK)], 0.06, "kunststof", 8)
    blok(M, D, (-0.45, 0.34, 0.62), (0.45, 0.48, 0.82), "kunststof", True)
    # bak: bodem, schotten en staanders
    blok(M, "bak", (x0, -y1, 1.05), (x1, y1, z0), "lak")
    # de bodem van binnen is kaal en dof
    blok(M, "bak", (x0 + 0.04, -y1 + 0.04, z0), (x1 - 0.04, y1 - 0.04, z0 + 0.006), "stof")
    blok(M, "bak", (x0, y1 - 0.04, z0), (x1, y1, z1), "lak", True)
    blok(M, "bak", (x1 - 0.04, -y1 + 0.04, z0), (x1, y1 - 0.04, z1 + 0.10), "lak")
    blok(M, "klep", (x0, -y1 + 0.04, z0), (x0 + 0.04, y1 - 0.04, z1), "lak")
    for x in np.linspace(x0, x1 - 0.08, 6):
        blok(M, "bak", (x, y1, 1.02), (x + 0.08, y1 + 0.05, z1 + 0.02), "lak", True)
    for h in (1.52, z1 - 0.05):
        blok(M, "bak", (x0, y1, h), (x1, y1 + 0.035, h + 0.07), "lak", True)
    for y in (-0.62, 0.54):
        blok(M, "klep", (x0 - 0.05, y, 1.04), (x0, y + 0.08, z1), "lak")
    # achterlichten, driehoekige reflectoren, zijlampjes
    blok(M, D, (x0 - 0.02, -1.05, 0.72), (x0 + 0.02, 1.05, 0.88), "lak2")
    blok(M, D, (x0 - 0.05, 0.80, 0.745), (x0 - 0.02, 0.99, 0.855), "achterlicht", True)
    for y in (-0.60, 0.44):
        V, T, N = plat([(y, 0.74), (y + 0.16, 0.74), (y + 0.08, 0.87)], 0.012, "x", x0 - 0.03)
        M.bij(D, V, T, N, "remklauw")
    # de cilinder onder de bak, een meter lang en dan uitgerekt
    pijp(M, "cilinder", [(0, 0, 0), (0, 0, 0.55)], 0.085, "kunststof", 12)
    pijp(M, "cilinder", [(0, 0, 0.5), (0, 0, 1)], 0.055, "metaal", 12)
    # spatborden
    a = np.linspace(0.12, np.pi - 0.12, 9)
    for p, q in zip(a[:-1], a[1:]):
        r = RK + 0.05
        P = [(np.cos(t) * k, np.sin(t) * k + RK) for t, k in ((p, r), (q, r), (q, r + 0.012), (p, r + 0.012))]
        V, T, N = plat(P, BK + 0.03, "y", YK)
        M.spiegel(D, V, T, N, "kunststof", ao=0.7)
    # gemaaid gras, met een kop erop
    nx, ny = 34, 18
    X, Y = np.meshgrid(np.linspace(x0 + 0.04, x1 - 0.04, nx), np.linspace(-y1 + 0.04, y1 - 0.04, ny), indexing="ij")
    u, w = (X - 0.35) / 2.26, Y / 1.10
    los = np.random.default_rng(4)
    Z = 1.86 + 0.42 * np.clip(1 - u**4, 0, 1) * np.clip(1 - w**2, 0, 1) ** 0.7
    Z += gaussian_filter(los.normal(size=X.shape), 1.6) * 0.16 + los.normal(size=X.shape) * 0.012
    gx, gy = np.gradient(Z, X[1, 0] - X[0, 0], Y[0, 1] - Y[0, 0])
    N = np.stack([-gx, -gy, np.ones_like(Z)], -1).reshape(-1, 3)
    i, j = np.meshgrid(np.arange(nx - 1), np.arange(ny - 1), indexing="ij")
    q = (i * ny + j).ravel()
    T = np.vstack([np.stack([q, q + ny, q + ny + 1], 1), np.stack([q, q + ny + 1, q + 1], 1)])
    M.bij(
        "vracht",
        np.stack([X, Y, Z], -1).reshape(-1, 3),
        T,
        N / np.linalg.norm(N, axis=1, keepdims=True),
        "gras",
        ao=np.clip(0.55 + 0.45 * np.minimum(1 - abs(u) ** 6, 1 - abs(w) ** 6), 0, 1).ravel(),
    )


def hoop(M):
    """wat er van de lading op de grond ligt: een bult met een wat rafelige rand"""
    n, r = 26, 9
    los = np.random.default_rng(7)
    A, R = np.meshgrid(np.linspace(0, 2 * np.pi, n, endpoint=False), np.linspace(0, 1, r), indexing="ij")
    rand = 1 + gaussian_filter1d(los.normal(size=n), 1.2, mode="wrap")[:, None] * 0.16
    bult = gaussian_filter(los.normal(size=A.shape), 0.8, mode=("wrap", "nearest")) * 0.11 * R * (1 - R**6)
    Z = 0.86 * (1 - R**2) ** 0.8 + bult * 1.5 - 0.02
    V = np.stack([np.cos(A) * R * rand * 1.25, np.sin(A) * R * rand * 1.55, Z], -1).reshape(-1, 3)
    i, j = np.meshgrid(np.arange(n), np.arange(r - 1), indexing="ij")
    p, q = (i * r + j).ravel(), ((i + 1) % n * r + j).ravel()
    T = np.vstack([np.stack([p, p + 1, q + 1], 1), np.stack([p, q + 1, q], 1)])
    N = np.zeros_like(V)
    vlak = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    for k in range(3):
        np.add.at(N, T[:, k], vlak)
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    top = R.ravel() == 0
    N[top] = (0, 0, 1)
    M.bij("hoop", V, T, N, "gras", ao=np.clip(1.05 - 0.6 * R.ravel() ** 4, 0, 1))


if __name__ == "__main__":
    M = Model()
    trekker(M)
    helften(M)
    kipper(M)
    hoop(M)
    wiel(M, "achterwiel", RA, BA, 18, 0.50)
    wiel(M, "voorwiel", RV, BV, 16, 0.32)
    wiel(M, "karwiel", RK, BK, 22, 0.27)
    M.schrijf(
        "trekker",
        dict(
            wielen=dict(achter=[0, YA, RA], voor=[AS, YV, RV], kar=[0, YK, RK]),
            haak=HAAK,
            dissel=DISSEL,
            kiep=[-1.85, 1.02],
            klep=[-1.95, 1.98],
            vloer=1.10,
            cilinder=[[0.90, 0.80], [1.00, 1.04]],
            voor=3.18,
            achter=2.0,
            stoel=[0.02, 1.45],
        ),
    )
