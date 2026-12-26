import anders
import bantamlaan
from basis import *
import kerkmaat

bgt = D["bgt"]
rng = np.random.default_rng(7)
T = []  # (soort, polygon, laag, tint, z)
W = []
OEV = []
DEK = []
SNEL = []
BOS = []
HEES = []
ERF = []
PARK = []
lv = {}
for (f, fy, pl, h), t, c in bgt["wegdeel"]:
    g = geo(t, c)
    lv[(f, h)] = lv.get((f, h), 0) + 1
    if f == "rijbaan autosnelweg":
        SNEL.append(g)
        continue
    if h and h < 0:
        continue
    pl = pl or ""
    if f == "fietspad":
        T.append(("fiets", g, "asfalt_rood", None, 0))
    elif f == "voetpad":
        T.append(
            (
                "stoep",
                g,
                (
                    "klinkers_rood"
                    if "gebakken" in pl
                    else "grind" if fy == "half verhard" else "klinkers_grijs" if "beton" in pl else "tegels"
                ),
                None,
                0.07,
            )
        )
    elif f == "parkeervlak":
        T.append(("parkeer", g, "gras" if "gras" in pl else "klinkers_grijs", None, 0.0))
        PARK.append(g)
    elif f == "inrit":
        T.append(
            (
                "inrit",
                g,
                {"gesloten verharding": "asfalt", "half verhard": "grind"}.get(
                    fy, "klinkers_grijs" if "beton" in pl else "klinkers_rood"
                ),
                None,
                0.02,
            )
        )
    else:
        T.append(
            (
                "weg",
                g,
                (
                    "asfalt"
                    if fy == "gesloten verharding"
                    else (
                        "aarde"
                        if fy == "onverhard"
                        else "klinkers_grijs" if ("beton" in pl) else "tegels" if "tegels" in pl else "klinkers_rood"
                    )
                ),
                None,
                0,
            )
        )
for (f, fy, pl), t, c in bgt["ondersteunendwegdeel"]:
    g = geo(t, c)
    if fy != "open verharding":
        T.append(("berm", g, "gras", None, 0.03))
    elif pl == "beton element":  # losse randen langs de provinciale weg
        T.append(("stoep", g, "beton", (1.05, 1.05, 1.03), 0.07))
    elif f == "verkeerseiland":
        T.append(("stoep", g, "klinkers_grijs", (1.15, 1.12, 1.05), 0.07))
    elif g.area > 200:  # de overrijdbare ring van de rotonde
        T.append(("plein", g, "klinkers_grijs", (1.35, 1.24, 1.05), 0.02))
    else:  # klinkerstrook tussen twee rijstroken
        T.append(("weg", g, "klinkers_rood", None, 0))
for (f, pl), t, c in bgt["waterdeel"]:
    W.append(geo(t, c))
for (f,), t, c in bgt["ondersteunendwaterdeel"]:
    OEV.append(geo(t, c))
for (f, pl), t, c in bgt["begroeidterreindeel"]:
    g = geo(t, c)
    pl = pl or ""
    if "bos" in f or f in ("houtwal", "struiken"):
        BOS.append(g)
        T.append(("bos", g, "aarde", (0.80, 0.86, 0.62), 0.02))
    elif pl in ("heesters", "bosplantsoen", "planten", "bodembedekkers"):
        HEES.append((pl, g))
        T.append(("heester", g, "tuin", None, 0.04))
    elif f.startswith("grasland") or f in ("bouwland", "fruitteelt"):
        T.append(("weide", g, "weide", None, 0.0))
    else:
        T.append(("groen", g, "gras", None, 0.04))
for (f, pl), t, c in bgt["onbegroeidterreindeel"]:
    g = geo(t, c)
    pl = pl or ""
    if f == "erf":
        ERF.append(g)
        continue
    l, ti = {
        "kunststof": ("asfalt", (0.72, 1.0, 0.74)),
        "zand": ("grind", (1.12, 1.04, 0.86)),
        "grind": ("grind", None),
        "grasklinkers": ("gras", (1.0, 0.97, 0.85)),
        "cementbeton": ("beton", None),
        "tegels": ("tegels", None),
    }.get(
        pl,
        (
            {"gesloten verharding": "asfalt", "half verhard": "grind", "onverhard": "aarde", "zand": "grind"}.get(
                f, "klinkers_grijs"
            ),
            None,
        ),
    )
    if g.contains(Point(-609, -252)):  # het parkeerterrein achter het winkelcentrum is lichte grind
        l, ti = "grind", (0.92, 0.88, 0.80)
    T.append(("plein", g, l, ti, 0.02))
for (f, h), t, c in bgt["overbruggingsdeel"]:
    DEK.append((h, geo(t, c)))
import d1 as DEEL1

DEEL1.grond(globals())
print("hoogtes", lv)
print("dekken", [(h, round(g.area), [round(v) for v in g.centroid.coords[0]]) for h, g in DEK if g.area > 60])


# ---------- gebouwen ----------
class Pand:
    pass


PN = []


def pandgegevens():
    yield from D["pand"]
    yield from bantamlaan.aanvulling(PN)


for i, yr, dt, g, a, V in pandgegevens():
    p = Pand()
    p.id = i
    p.jaar = yr
    p.dak = dt
    p.F = []
    for f in V:
        r = [np.array(x, float).reshape(-1, 3) / 100 for x in f]
        o = r[0]
        if len(o) < 3:
            continue
        q = [o[0]]
        for v in o[1:]:
            if np.abs(v - q[-1]).max() > 0.03:
                q.append(v)
        if len(q) > 3 and np.abs(q[0] - q[-1]).max() < 0.03:
            q = q[:-1]
        if len(q) >= 3:
            p.F.append([np.array(q)] + [x for x in r[1:] if len(x) > 2])
    if not p.F:
        continue
    ps = [make_valid(Polygon(f[0][:, :2], [h[:, :2] for h in f[1:]])) for f in p.F]
    u = shapely.union_all(np.array([q.buffer(0.03, join_style=2) for q in ps], dtype=object), grid_size=0.005).buffer(
        -0.03, join_style=2
    )
    k = parts(u, 0.5)
    if not k:
        continue
    p.fp = max(k, key=lambda q: q.area)
    if str(i)[-6:] == kerkmaat.PAND:  # strakke daken en muren; de plattegrond zelf blijft die van de kaart
        p.F = kerkmaat.dakvlakken()
        ps = [Polygon(f[0][:, :2]) for f in p.F]
    p.ps = ps
    p.opp = p.fp.area
    p.c = np.array(p.fp.centroid.coords[0])
    p.h = max(f[0][:, 2].max() for f in p.F)
    p.goot = min(f[0][:, 2].min() for f in p.F)
    PN.append(p)
anders.slopen(PN, T)
print("panden", len(PN))


def unie(gs, g=0.01):
    return make_valid(
        shapely.union_all(np.array([q for q in gs if q is not None and not q.is_empty], dtype=object), grid_size=g)
    )


BLD = unie([p.fp for p in PN])
water = unie(W)
# dakkleur uit de luchtfoto
for p in PN:
    a, b, c, d = p.fp.bounds
    xx, yy = np.meshgrid(np.arange(a + 0.3, c, 0.55), np.arange(b + 0.3, d, 0.55))
    q = p.fp.buffer(-0.5)
    q = p.fp if q.is_empty else q
    k = shapely.contains_xy(q, xx, yy)
    if k.sum() < 2:
        k = shapely.contains_xy(p.fp.buffer(0.4), xx, yy)
    col = lucht(xx[k], yy[k]) if k.any() else np.array([[0.35, 0.33, 0.32]])
    L = col.mean(1)
    s = np.argsort(L)
    p.kl = np.median(col[s[len(s) // 4 :]], 0) if len(s) > 3 else np.median(col, 0)
R = np.array([p.kl for p in PN])
rood = R[:, 0] - R[:, 2]
print("rood>.12:", (rood > 0.12).sum(), "licht>.55:", (R.mean(1) > 0.55).sum(), "donker<.35", (R.mean(1) < 0.35).sum())


def kleur(g, n=40):
    if g is None or g.is_empty or g.area < 0.05:
        return None
    q = g.buffer(-0.6)
    q = g if q.is_empty else q
    a, b, c, d = q.bounds
    k = max(1.0, math.sqrt((c - a) * (d - b) / 900))
    xx, yy = np.meshgrid(np.arange(a, c + k, k), np.arange(b, d + k, k))
    m = shapely.contains_xy(q, xx, yy)
    return np.median(lucht(xx[m], yy[m]), 0) if m.any() else None


if __name__ == "__main__":
    im = np.zeros((NY, NX, 3), np.uint8)
    bl = 0
    KL = dict(
        fiets=(150, 90, 80),
        stoep=(190, 190, 185),
        parkeer=(150, 150, 160),
        inrit=(170, 150, 140),
        weg=(110, 110, 115),
        berm=(120, 170, 90),
        bos=(60, 100, 50),
        heester=(80, 130, 60),
        weide=(140, 180, 100),
        groen=(110, 170, 90),
        plein=(180, 170, 150),
    )
    for s, g, l, t, z in T:
        im[raster(g) > 0] = KL[s]
    im[raster(ERF) > 0] = (200, 190, 160)
    im[raster(OEV) > 0] = (120, 140, 80)
    im[raster(W) > 0] = (70, 110, 170)
    im[raster(SNEL) > 0] = (70, 70, 75)
    im[raster([g for h, g in DEK]) > 0] = (230, 120, 60)
    for p in PN:
        im[raster(p.fp) > 0] = np.clip(p.kl * 255 * 1.15, 0, 255).astype(int)
    for x in bgt["vegetatieobject_punt"]:
        cv2.circle(im, (int((x[2][0] / 100 - X0) / RES), int((x[2][1] / 100 - Y0) / RES)), 3, (30, 90, 30), -1)
    cv2.imwrite(B + "kaart.png", im[::-1, :, ::-1])
    cv2.imwrite(B + "kaart_klein.png", cv2.resize(im[::-1, :, ::-1], (1512, 1024), interpolation=cv2.INTER_AREA))
