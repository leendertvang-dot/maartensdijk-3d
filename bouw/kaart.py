"""Schaduw- en lichtkaart, botsingskaart, grassoorten, minikaart, straatnamen. Bouwt daarna alles weg."""

from ding import *
import shutil
import kerkmaat
import cairocffi as cairo

UIT = B + "dorp"
os.makedirs(UIT, exist_ok=True)
sx, sy = -0.9135, -0.4067
TE_ = math.tan(math.radians(22.5))
# ---- hoogteveld gebouwen ----
Hb = np.zeros((NY, NX), np.float32)
for q in FA:
    a, b, c, d_ = q.poly.bounds
    i0, i1 = max(0, int((a - X0) / RES) - 1), min(NX, int((c - X0) / RES) + 2)
    j0, j1 = max(0, int((b - Y0) / RES) - 1), min(NY, int((d_ - Y0) / RES) + 2)
    if i1 <= i0 or j1 <= j0:
        continue
    t = np.zeros((j1 - j0, i1 - i0), np.uint8)
    for w in parts(q.poly, 0.01):
        cv2.fillPoly(
            t,
            [
                (
                    np.stack(
                        [
                            (np.array(w.exterior.coords)[:, 0] - X0) / RES - 0.5 - i0,
                            (np.array(w.exterior.coords)[:, 1] - Y0) / RES - 0.5 - j0,
                        ],
                        1,
                    )
                    * 16
                )
                .round()
                .astype(np.int32)
            ],
            1,
            shift=4,
        )
    yy, xx = np.mgrid[j0:j1, i0:i1]
    z = np.clip(zvl(q, X0 + (xx + 0.5) * RES, Y0 + (yy + 0.5) * RES), q.o[:, 2].min(), q.o[:, 2].max())
    Hb[j0:j1, i0:i1] = np.where(t > 0, np.maximum(Hb[j0:j1, i0:i1], z), Hb[j0:j1, i0:i1])


# de spits van de Dorpskerk is geen dakvlak maar werpt wel een lange schaduw over de Dorpsweg
xx, yy = np.meshgrid(X0 + (np.arange(NX) + 0.5) * RES, Y0 + (np.arange(NY) + 0.5) * RES)
np.maximum(Hb, kerkmaat.spitshoogte(xx, yy).astype(np.float32), out=Hb)


def schuif(A, t):
    return cv2.warpAffine(
        A, np.float32([[1, 0, -sx * t / RES], [0, 1, -sy * t / RES]]), (NX, NY), flags=cv2.INTER_LINEAR, borderValue=0
    )


Sb = np.zeros_like(Hb)
for k in range(1, 160):
    t = k * RES
    np.maximum(Sb, schuif(Hb, t) - t * TE_, out=Sb)
# ---- bomen: optische diepte langs de zonnestraal ----
PI_ = json.load(open(SITE + "/planten.json"))["boom"]
KR = {int(k): (v["R"], v["z0"] / v["H"]) for k, v in PI_.items()}
HT = {int(k): v["H"] for k, v in PI_.items()}
dep = np.zeros((NY, NX), np.float32)
lo = np.zeros((NY, NX), np.float32)
hi = np.zeros((NY, NX), np.float32)
cover = np.zeros((NY, NX), np.float32)
for x, y, _, h, v, _ in OBJ["boom"]:
    R = KR[v][0] * h / HT[v] * 0.92
    zb = h * KR[v][1]
    i, j = (x - X0) / RES, (y - Y0) / RES
    n = int(R / RES) + 1
    i0, i1 = max(0, int(i) - n), min(NX, int(i) + n + 1)
    j0, j1 = max(0, int(j) - n), min(NY, int(j) + n + 1)
    if i1 <= i0 or j1 <= j0:
        continue
    yy, xx = np.mgrid[j0:j1, i0:i1]
    d2 = ((xx + 0.5 - i) ** 2 + (yy + 0.5 - j) ** 2) * RES * RES / R / R
    m = np.sqrt(np.clip(1 - d2, 0, 1))
    zc = (h + zb) / 2
    b = (h - zb) / 2
    k = d2 < 1
    a = hi[j0:j1, i0:i1]
    l = lo[j0:j1, i0:i1]
    nieuw = k & (a == 0)
    l[nieuw] = (zc - b * m)[nieuw]
    l[k & ~nieuw] = np.minimum(l, zc - b * m)[k & ~nieuw]
    a[k] = np.maximum(a, zc + b * m)[k]
    cover[j0:j1, i0:i1] = np.maximum(cover[j0:j1, i0:i1], m)
for k in range(0, 100):
    t = k * RES
    zt_ = t * TE_
    h_ = schuif(hi, t)
    l_ = schuif(lo, t)
    dep += ((h_ > zt_) & (l_ < zt_ + 0.3) & (h_ > 0.5)).astype(np.float32) * RES / math.cos(math.radians(22.5))
T_ = np.exp(-dep * 0.17)
T_ = cv2.GaussianBlur(T_, (0, 0), 0.8)
# zon in de kronen: op vijf hoogten door hoeveel blad de zonnestraal nog moet
ZH = (4.5, 8.0, 11.5, 15.0, 18.5)
ZV = []
for h0 in ZH:
    de = np.zeros((NY, NX), np.float32)
    for k in range(0, int((23 - h0) / TE_ / RES) + 1):
        t = k * RES
        zt_ = h0 + t * TE_
        h_ = schuif(hi, t)
        l_ = schuif(lo, t)
        de += ((h_ > zt_) & (l_ < zt_ + 0.3) & (h_ > 0.5)).astype(np.float32) * RES / math.cos(math.radians(22.5))
    ZV.append(cv2.resize(np.exp(-de * 0.17), (NX // 4, NY // 4), interpolation=cv2.INTER_AREA))
print("zon in kronen, gemiddeld per hoogte", [round(float(z.mean()), 3) for z in ZV])
cv2.imwrite(
    UIT + "/licht_z.webp", np.clip(np.vstack(ZV) * 255, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 78]
)
pass


# ---- omgevingslicht: open hemel op de grond ----
def occ(A):
    o = np.zeros_like(A)
    for s_, w in ((1.2, 0.34), (3.0, 0.30), (8.0, 0.22)):
        b = cv2.GaussianBlur(np.minimum(A, s_ * 2.2), (0, 0), s_ / RES)
        o += w * b / (s_ * 1.35)
    return o


hg = np.zeros_like(Hb)
hg[
    cv2.resize((COL > 0).astype(np.uint8), (HX // 2, HY // 2), interpolation=cv2.INTER_AREA)[
        300 : 300 + NY, 300 : 300 + NX
    ]
    > 0
] = 1.2
hg[Hb > 0] = 0
# ---- strooilicht, uitgerekend in C (licht.c) ----
sk = np.load(BRON + "/hemel_64x32.npy").copy()
import subprocess

LD = WERK + "/licht"
os.makedirs(LD, exist_ok=True)
so_ = SO[::2, ::2][: HY // 2, : HX // 2][300 : 300 + NY, 300 : 300 + NX]
gt = np.ones((NY, NX), np.uint8)
gt[np.isin(so_, (1, 2, 3, 4, 5, 7, 30))] = 0
gt[so_ == 21] = 2
gt[np.isin(so_, (8, 13, 14))] = 1
for n_, A_ in (
    ("H", Hb),
    ("HG", hg),
    ("LO", lo),
    ("HI", hi),
    ("S", Sb),
    ("T", T_),
    ("AO", np.clip(1 - occ(Hb), 0.18, 1) * (1 - 0.5 * cv2.GaussianBlur(cover, (0, 0), 3.0))),
):
    A_.astype(np.float32).tofile(LD + "/" + n_)
gt.tofile(LD + "/G")
el_ = (np.arange(32)[::-1] + 0.5) / 32 * np.pi / 2
wg = np.cos(el_) * np.sin(el_) * (np.pi / 2 / 32) * (2 * np.pi / 64)
print("hemel E", (sk * wg[:, None, None]).sum((0, 1)))
sk *= (np.array([2.05, 2.12, 2.20]) / (sk * wg[:, None, None]).sum((0, 1))).astype(np.float32)
HEM_ = sk
np.roll(sk, -16, 1).tofile(LD + "/SKY")
# SNEL=1: de vorige lichtberekening hergebruiken (scheelt ruim zes minuten; prima zolang gebouwen niet verplaatsen)
if os.environ.get("SNEL") != "1":
    prog = os.path.join(WERK, "licht_prog")
    if not os.path.exists(prog) or os.path.getmtime(prog) < os.path.getmtime(BOUW + "/licht.c"):
        subprocess.run(
            [
                os.environ.get("CC", "gcc"),
                "-O3",
                "-march=native",
                "-ffast-math",
                "-fopenmp",
                "-o",
                prog,
                BOUW + "/licht.c",
                "-lm",
            ],
            check=True,
        )
    subprocess.run([prog, LD, str(NX), str(NY), "60", "220"], check=True)
if os.path.exists(LD + "/uit_vol"):
    Ug = np.fromfile(LD + "/uit_grond", np.float32).reshape(NY, NX, 3)
    VX, VY = NX // 4, NY // 4
    Uv = np.fromfile(LD + "/uit_vol", np.float32).reshape(3, VY, VX, 6, 3)

    def vulop(A, ok, sg=(1.2, 3, 8, 20)):  # gaten (binnen huizen) vullen vanuit de omgeving
        w = ok.astype(np.float32)
        A = A * w[..., None] if A.ndim == 3 else A * w
        for s_ in sg:
            b_ = cv2.GaussianBlur(A, (0, 0), s_)
            q_ = cv2.GaussianBlur(w, (0, 0), s_)
            k_ = (w < 0.5) & (q_ > 0.02)
            A[k_] = (b_[k_].T / q_[k_]).T
            w[k_] = 1
        return A

    g_ = Ug[..., 1] / 2.12
    g_ = vulop(g_, g_ >= 0)
    ok_ = Hb <= 0.6
    w_ = ok_.astype(np.float32)
    AO = np.where(ok_, cv2.GaussianBlur(g_ * w_, (0, 0), 0.8) / np.maximum(cv2.GaussianBlur(w_, (0, 0), 0.8), 1e-3), g_)
    AO = np.clip(AO, 0, 1.25)
    # open veld als ijkpunt
    open_ = np.median(Uv.reshape(3, -1, 6, 3)[:, (Uv[..., 4, 1].reshape(3, -1) > 1.98).all(0)], axis=1)
    print("open veld (O N W Z op neer):", open_[0].round(2).tolist())
    LV = np.zeros((3, VY, VX, 8), np.float32)
    for l_ in range(3):
        ok_ = Uv[l_, ..., 0, 1] >= 0
        for e_ in range(6):
            r_ = vulop(Uv[l_, :, :, e_].copy() / open_[l_, e_], ok_)
            r_ = cv2.GaussianBlur(r_, (0, 0), 0.8)
            LV[l_, ..., e_] = r_[..., 1]
            som_ = (som_ if e_ else 0) + r_ * open_[l_, e_] * (1.0, 1.0, 1.0, 1.0, 1.6, 0.5)[e_]
        os_ = (open_[l_] * np.array([1.0, 1.0, 1.0, 1.0, 1.6, 0.5])[:, None]).sum(0)
        LV[l_, ..., 6] = np.clip(som_[..., 0] / np.maximum(som_[..., 1], 0.02) / (os_[0] / os_[1]), 0.6, 1.6)
        LV[l_, ..., 7] = np.clip(som_[..., 2] / np.maximum(som_[..., 1], 0.02) / (os_[2] / os_[1]), 0.35, 1.25)
    print("volume", LV.shape, LV.reshape(-1, 8).min(0).round(2), LV.reshape(-1, 8).max(0).round(2))
    q8 = np.clip(LV * 127.5, 0, 255).astype(np.uint8)
    cv2.imwrite(
        UIT + "/licht_v.webp",
        np.vstack([np.hstack([q8[l_, ..., e_] for e_ in range(8)]) for l_ in range(3)]),
        [cv2.IMWRITE_WEBP_QUALITY, 84],
    )
    pass
else:
    AO = cv2.imread(SITE + "/licht_ao.webp", 0).astype(np.float32) / 204  # lichtkaarten van de site blijven staan
M_ = np.zeros((NY, NX, 4), np.uint8)
M_[..., 0] = np.clip(Sb * 10, 0, 255)
M_[..., 1] = np.clip(T_ * 255, 0, 255)
M_[..., 2] = np.clip(AO * 204, 0, 255)
M_[..., 3] = 255
print(
    "schaduwkaart",
    M_.shape,
    "zon vrij",
    round(float((Sb < 0.05).mean()), 2),
    "boom<.5",
    round(float((T_ < 0.5).mean()), 3),
    "ao",
    AO.min(),
    AO.mean(),
)
q_ = (np.ceil(np.clip(Sb, 0, 25) * 5) * 2).astype(np.uint8)
cv2.imwrite(UIT + "/licht_s.webp", cv2.merge([q_] * 3), [cv2.IMWRITE_WEBP_QUALITY, 101])
if os.environ.get("SNEL") == "1":  # niet opnieuw inpakken, dat kost elke keer kwaliteit
    for f in ("licht_ao.webp", "licht_v.webp"):
        shutil.copy(SITE + "/" + f, UIT + "/" + f)
else:
    cv2.imwrite(UIT + "/licht_ao.webp", M_[..., 2], [cv2.IMWRITE_WEBP_QUALITY, 72])
cv2.imwrite(
    UIT + "/licht_b.webp",
    cv2.resize(M_[..., 1], None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA),
    [cv2.IMWRITE_WEBP_QUALITY, 78],
)
# ---- botsingen (.25 m) ----
C_ = np.zeros((HY, HX), np.uint8)
C_[COL > 0] = 1
C_[GB > 0] = 1
wat = np.isin(SO, (21,))
C_[wat] = 1
for g in parts(SN.buffer(9)):
    rast([g], 1, C_)
yv0, yv1 = int((vy0 + 1 - HY0) / RH), int((vy1 - 1 - HY0) / RH)
k = np.isin(SO, (1, 2, 3, 4, 7, 30, 10))
vb = C_[yv0:yv1]
und = np.zeros((HY, HX), np.uint8)
rast([V_.buffer(12)], 1, und)
C_[(und > 0) & k & (GB == 0)] = 0
C_[(und > 0) & np.isin(SO, (11, 12, 14, 0, 8))] = 1
for x, y in PIJL:
    rast([box(x - 0.5, y - 0.5, x + 0.5, y + 0.5)], 1, C_)
for x, y, _, h, v, _ in OBJ["boom"]:
    cv2.circle(C_, (int((x - HX0) / RH), int((y - HY0) / RH)), 1 if h < 9 else 2, 1, -1)
for n, rr in (
    ("lamp", 0),
    ("bord", 0),
    ("naambord", 0),
    ("paaltje", 0),
    ("bank", 3),
    ("bak", 1),
    ("abri", 4),
    ("speel", 4),
    ("brievenbus", 1),
    ("koe", 3),
):
    for o in OBJ.get(n, ()):
        cv2.circle(C_, (int((o[0] - HX0) / RH), int((o[1] - HY0) / RH)), rr, 1, -1)
rast([box(x - 1.6, y - 1.6, x + 1.6, y + 1.6) for x, y in schoolplein.SCHUUR], 1, C_)
rast(winkel.VAST, 1, C_)
DEEL1.botsing(C_, HX0, HY0, RH)
gren = np.zeros((HY, HX), np.uint8)
# buiten het dorp geldt buiten_grond.bin; alleen een huis op de grens hoort nog bij het dorp
rast([box(X0, Y0, X1, Y1)], 1, gren)
C_[(gren == 0) & (GB == 0)] = 0
# het spoor zelf is dicht, behalve waar een straat eroverheen gaat: daar bewaken de slagbomen in trein.js
BAAN = unie(
    [LineString(np.array(l) / 100).buffer(2.4) for _, t, c in bgt["spoor"] for l in ([c] if t == "LineString" else c)]
)
OVER = unie([l.buffer(4.3) for (n, *_), l in NW if n == "Dorpsweg"])
rast(parts(BAAN.difference(OVER)), 1, C_)
bits = np.packbits(C_ > 0, axis=1, bitorder="little")
open(UIT + "/bots.bin", "wb").write(gzip.compress(bits.tobytes(), 9, mtime=0))
# ---- soort grond (.5 m) voor gras en voetstap ----
so = SO[::2, ::2][: HY // 2, : HX // 2].copy()
G_ = np.zeros_like(so)
G_[np.isin(so, (1, 2, 3, 4, 5, 7, 30))] = 1
G_[so == 10] = 2
G_[so == 11] = 3
G_[so == 12] = 4
G_[so == 20] = 5
G_[so == 14] = 6
G_[so == 8] = 7
G_[so == 13] = 8
G_[so == 21] = 9
G_[GB[::2, ::2][: HY // 2, : HX // 2] > 0] = 1
t_ = np.zeros((HY, HX), np.uint8)
rast(GAZON, 1, t_)
t_ = t_[::2, ::2][: HY // 2, : HX // 2]
G_[(t_ > 0) & (G_ == 7)] = 3
dw = [l.buffer(10) for n, l in NW if n[0] == "Dorpsweg"]
t_ = np.zeros((HY, HX), np.uint8)
rast(dw, 1, t_)
t_ = t_[::2, ::2][: HY // 2, : HX // 2]
G_[(t_ > 0) & (G_ == 3) & (so != 8)] = 2
G_ = G_[300 : 300 + NY, 300 : 300 + NX]
DEEL1.grassoort(G_, X0, Y0, RES)
open(UIT + "/grond.bin", "wb").write(gzip.compress(G_.tobytes(), 9, mtime=0))
# ---- vloeiende grasrand: 128 = precies op de rand ----
gm = np.zeros((HY, HX), np.uint8)
t_ = np.zeros((HY, HX), np.uint8)
rast(GAZON, 1, t_)
gm[np.isin(SO, (10, 11, 12, 13, 14, 20)) | ((SO == 8) & (t_ > 0))] = 255
gm[(cv2.dilate((SO == 20).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0) & (SO == 21)] = 255
gm[GB > 0] = 0
for h_ in HAAG:
    a_ = np.array(h_[:4], float)
    l_ = math.hypot(a_[2] - a_[0], a_[3] - a_[1])
    if l_ < 0.05:
        continue
    u_ = np.array([a_[2] - a_[0], a_[3] - a_[1]]) / l_
    v_ = np.array([-u_[1], u_[0]]) * (h_[5] * 0.5 + 0.10)
    p_ = np.array([a_[:2] - u_ * 0.12 + v_, a_[2:] + u_ * 0.12 + v_, a_[2:] + u_ * 0.12 - v_, a_[:2] - u_ * 0.12 - v_])
    cv2.fillPoly(gm, [np.round((p_ - [HX0, HY0]) / RH * 16 - 8).astype(np.int32)], 0, shift=4, lineType=cv2.LINE_AA)
gr_ = cv2.GaussianBlur(gm, (0, 0), 0.35 / RH)
gr_ = cv2.resize(gr_[: HY // 2 * 2, : HX // 2 * 2], (HX // 2, HY // 2), interpolation=cv2.INTER_AREA)[
    300 : 300 + NY, 300 : 300 + NX
]
cv2.imwrite(UIT + "/rand.webp", gr_, [cv2.IMWRITE_WEBP_QUALITY, 72])
print("grasrand", gr_.shape, os.path.getsize(UIT + "/rand.webp") // 1000, "kB")
# ---- straatnamen (4 m) ----
nm = sorted({n[0] for n, l in NW if n[0]})
nx, ny = int((X1 - X0) / 4), int((Y1 - Y0) / 4)
xx, yy = np.meshgrid(X0 + (np.arange(nx) + 0.5) * 4, Y0 + (np.arange(ny) + 0.5) * 4)
j, di = NWT.query_nearest(shapely.points(xx.ravel(), yy.ravel()), return_distance=True, all_matches=False)
SI = np.zeros(nx * ny, np.uint8)
NID = np.array([nm.index(n[0]) + 1 if n[0] else 0 for n, l in NW])
SI[j[0]] = np.where(di < 34, NID[j[1]], 0)
open(UIT + "/straat.bin", "wb").write(gzip.compress(SI.tobytes(), 9, mtime=0))
# ---- minikaart ----
s_ = 1.0
W_, H_ = int((X1 - X0) * s_), int((Y1 - Y0) * s_)
sf = cairo.ImageSurface(cairo.FORMAT_RGB24, W_, H_)
cr = cairo.Context(sf)
cr.scale(s_, -s_)
cr.translate(-X0, -Y1)


def pad_(g):
    for q in parts(g, 0.3):
        for r_ in rings(q):
            cr.move_to(*r_[0])
            [cr.line_to(*p) for p in r_[1:]]
            cr.close_path()


def vul(gs, c):
    cr.set_source_rgb(*[x / 255 for x in c])
    for g in gs:
        pad_(g)
        cr.set_fill_rule(cairo.FILL_RULE_EVEN_ODD)
        cr.fill()


cr.set_source_rgb(0.85, 0.91, 0.78)
cr.paint()
vul([g for s, g, l, t, z in T if s == "weide"], (214, 230, 192))
vul(ERF, (240, 240, 237))
vul([g for s, g, l, t, z in T if s in ("groen", "berm", "heester")], (184, 213, 152))
vul([g for s, g, l, t, z in T if s == "bos"] + BOS2, (140, 178, 122))
vul([g for s, g, l, t, z in T if s in ("plein", "inrit", "stoep")], (250, 250, 249))
vul([g for s, g, l, t, z in T if s in ("weg", "parkeer")], (255, 255, 255))
vul([g for s, g, l, t, z in T if s == "fiets"], (214, 92, 74))
vul(SNEL, (150, 146, 140))
vul(W, (142, 190, 222))
cr.set_source_rgba(0.25, 0.38, 0.18, 0.55)
for x, y, _, h, v, _ in OBJ["boom"]:
    cr.arc(x, y, KR[v][0] * h / HT[v] * 0.55, 0, 6.3)
    cr.fill()
vul([p.fp for p in PN if p.s != "schuur"], (178, 74, 66))
vul([p.fp for p in PN if p.s == "schuur"], (214, 164, 158))
vul(DK1 + VIA, (200, 196, 188))
im = np.ndarray((H_, W_, 4), np.uint8, buffer=sf.get_data())[..., :3].copy()
cv2.imwrite(UIT + "/kaart.webp", im, [cv2.IMWRITE_WEBP_QUALITY, 82])
cv2.imwrite(B + "mini.png", im)
info = BK.schrijf(UIT)
dm = schrijf_ding(UIT)
json.dump(
    dict(
        blok=S,
        blokken=info,
        dingen=dm,
        namen=nm,
        rand=[X0, Y0, X1, Y1],
        kuil=schoolplein.gegevens(),
        h=[HX0, HY0, HX, HY, RH],
        laag=[l["m"] for l in LAG],
        lagen=[l["naam"] for l in LAG],
        plek={LAG[i]["naam"]: k for i, k in LAAGPLEK.items()},
    ),
    open(UIT + "/dorp.json", "w"),
    separators=(",", ":"),
)
wm = []
for g in parts(unie(W)):
    P_, I = earcut(rings(g))
    wm.append((P_, I))
off = 0
PP = []
II = []
for P_, I in wm:
    PP.append(P_)
    II.append(I.reshape(-1) + off)
    off += len(P_)
PP = np.concatenate(PP)
II = np.concatenate(II)
open(UIT + "/water.bin", "wb").write(
    gzip.compress(
        struct.pack("<II", len(PP), len(II))
        + np.round(PP / 0.05).astype(np.int16).tobytes()
        + II.astype(np.uint32).tobytes(),
        9,
        mtime=0,
    )
)
print("water", len(PP), len(II) // 3)
print(
    {
        f: os.path.getsize(UIT + "/" + f) // 1000
        for f in (
            "licht_s.webp",
            "licht_ao.webp",
            "licht_v.webp",
            "licht_b.webp",
            "bots.bin",
            "grond.bin",
            "straat.bin",
            "kaart.webp",
            "ding.bin",
            "water.bin",
            "dorp.json",
        )
    }
)
v = np.zeros((NY, NX, 3), np.uint8)
sh = (Sb < 0.05) * T_ * AO
v[...] = (sh * 255)[..., None]
cv2.imwrite(B + "licht_kijk.png", cv2.resize(v[::-1], None, fx=0.4, fy=0.4, interpolation=cv2.INTER_AREA))
b0 = C_[600 : 600 + NY * 2, 600 : 600 + NX * 2][::-1]
cv2.imwrite(B + "bots_kijk.png", cv2.resize(b0 * 255, None, fx=0.2, fy=0.2, interpolation=cv2.INTER_AREA))
