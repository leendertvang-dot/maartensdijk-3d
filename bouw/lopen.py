"""Waar kun je lopen? Van de voetpaden en pleinen uit de basiskaart naar een net van lijnen voor de wandelaars.

python bouw/lopen.py   maakt public/data/lopen.json; doe dit opnieuw als de voetpaden of de botsingskaart veranderen

De lijn loopt midden over elk pad, buiten alles waar je tegenaan loopt. Waar een stoep ophoudt en aan de overkant een andere
begint, komt een oversteek. Alles in decimeters: x oost, y noord.
"""

from basis import *
import heapq
from collections import Counter
from scipy import ndimage as ni
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
from skimage.morphology import skeletonize

R = 0.25
PAD = ("voetpad", "voetgangersgebied", "woonerf")
SMAL = 0.4  # zoveel ruimte is er minstens aan elke kant
STEEK = 11  # verder dan dit steekt niemand over
OM = 70  # en alleen als het omlopen verder is dan dit
KORT = 150  # stukjes net die nergens aan vastzitten en korter zijn, doen niet mee

I = json.load(open(SITE + "/dorp.json"))
hx, hy, hb, hh, hr = I["h"]
bots = gzip.decompress(open(SITE + "/bots.bin", "rb").read())
bots = np.unpackbits(np.frombuffer(bots, np.uint8).reshape(hh, -1), axis=1, bitorder="little")[:, :hb].astype(bool)
assert hr == R


def vast(P, ruim=0):
    """staat er iets op deze punten? ruim in vakjes eromheen"""
    k = DIK if ruim else bots
    i, j = ((np.asarray(P) - [hx, hy]) / R).astype(int).T
    return k[np.clip(j, 0, hh - 1), np.clip(i, 0, hb - 1)]


DIK = ni.binary_dilation(bots, iterations=1)

vlak = raster([geo(t, c) for (f, _, _, h), t, c in D["bgt"]["wegdeel"] if f in PAD and not (h and h < 0)], 1, R)
m = ni.binary_closing(vlak.astype(bool), iterations=2)
yy, xx = np.nonzero(m)
m[yy, xx] = ~vast(np.c_[X0 + (xx + 0.5) * R, Y0 + (yy + 0.5) * R])
ruimte = ni.distance_transform_edt(m) * R
sk = skeletonize(m) & (ruimte > SMAL)
sk = ni.binary_closing(np.pad(sk, 2), np.ones((3, 3)))[2:-2, 2:-2] & (ruimte > SMAL)
sk = skeletonize(sk)

# ---- van puntjes naar lijnen ----
BUUR = [(a, b) for a in (-1, 0, 1) for b in (-1, 0, 1) if a or b]
punten = set(zip(*map(np.ndarray.tolist, np.nonzero(sk))))
buren = {p: [(p[0] + a, p[1] + b) for a, b in BUUR if (p[0] + a, p[1] + b) in punten] for p in punten}
knoop = {p for p, q in buren.items() if len(q) != 2}
# knopen die tegen elkaar aan liggen zijn er een
groep = {}
for p in sorted(knoop):
    if p in groep:
        continue
    n = len(set(groep.values()))
    stapel = [p]
    while stapel:
        q = stapel.pop()
        if q in groep:
            continue
        groep[q] = n
        stapel += [r for r in buren[q] if r in knoop and r not in groep]
N = {}
for p, n in groep.items():
    N.setdefault(n, []).append(p)
wereld = lambda p: (X0 + (p[1] + 0.5) * R, Y0 + (p[0] + 0.5) * R)
N = {n: tuple(np.mean([wereld(p) for p in q], 0)) for n, q in N.items()}
E = []  # [van, naar, lijn, halve breedte, oversteek]
gehad = set()
for p in sorted(knoop):
    for q in buren[p]:
        if q in knoop or q in gehad:
            continue
        L = [p, q]
        while L[-1] not in knoop:
            gehad.add(L[-1])
            verder = [r for r in buren[L[-1]] if r != L[-2]]
            if not verder:
                break
            L.append(verder[0])
        if L[-1] not in knoop:
            continue
        a, b = groep[p], groep[L[-1]]
        breed = float(np.percentile([ruimte[r] for r in L], 25))
        E.append([a, b, [N[a]] + [wereld(r) for r in L[1:-1]] + [N[b]], breed, 0])


def lang(L):
    return float(np.hypot(*np.diff(np.array(L), axis=0).T).sum())


# korte zijtakjes van het uitdunnen weg, en wat daarna in elkaars verlengde ligt aan elkaar
def opruimen():
    global E
    while True:
        graad = Counter(k for e in E for k in e[:2])
        weg = [i for i, e in enumerate(E) if (graad[e[0]] == 1) != (graad[e[1]] == 1) and lang(e[2]) < 2.6 and not e[4]]
        weg += [i for i, e in enumerate(E) if e[0] == e[1] and lang(e[2]) < 12]
        if not weg:
            break
        E = [e for i, e in enumerate(E) if i not in set(weg)]
    # rijtjes van lijnen met niets dan twee buren worden een lijn
    bij = {}
    for i, e in enumerate(E):
        for k in e[:2]:
            bij.setdefault(k, []).append(i)
    door = {k for k, v in bij.items() if len(v) == 2 and v[0] != v[1]}
    klaar, nieuw = set(), []
    for rond in (False, True):  # eerst vanaf een echte knoop, dan wat er aan rondjes overblijft
        for i, (a, b, L, w, _) in enumerate(E):
            if i in klaar or (a in door and b in door and not rond):
                continue
            if a in door and not rond:
                a, b, L = b, a, L[::-1]
            klaar.add(i)
            while b in door and b != a:
                f = next((f for f in bij[b] if f not in klaar), None)
                if f is None:
                    break
                klaar.add(f)
                c, d, M, v, _ = E[f]
                if d == b:
                    c, d, M = d, c, M[::-1]
                b, L, w = d, L + M[1:], min(w, v)
            nieuw.append([a, b, L, w, 0])
    E = nieuw


def glad(L):
    """de trapjes van de vakjes eruit; begin en eind blijven staan"""
    L = np.array(L)
    if len(L) < 5:
        return L
    k = np.pad(L, ((6, 6), (0, 0)), "reflect", reflect_type="odd")
    k = ni.gaussian_filter1d(k, 3, axis=0, mode="nearest")[6:-6]
    k[0], k[-1] = L[0], L[-1]
    return k


opruimen()

# ---- oversteken ----
# een lange lijn krijgt knopen onderweg, dan kun je daar ook over
E2 = []
for a, b, L, w, o in E:
    n = max(1, round(lang(L) / 25))
    ls = LineString(glad(L))
    snij = [a] + [max(N) + 1 + i for i in range(n - 1)] + [b]
    for i in range(1, n):
        N[snij[i]] = tuple(ls.interpolate(i / n, normalized=True).coords[0])
    for i in range(n):
        s = shapely.ops.substring(ls, i / n, (i + 1) / n, normalized=True)
        E2.append([snij[i], snij[i + 1], list(s.coords), w, o])
E = E2
ids = sorted({k for e in E for k in e[:2]})
nr = {k: i for i, k in enumerate(ids)}
P = np.array([N[k] for k in ids])
n = len(P)


buur = {}
for e in E:
    i, j, l = nr[e[0]], nr[e[1]], lang(e[2])
    buur.setdefault(i, []).append((j, l))
    buur.setdefault(j, []).append((i, l))


def omweg(van, naar):
    """hoe ver is het lopen over het net? verder dan OM kijken we niet"""
    ver, rij = {van: 0}, [(0, van)]
    while rij:
        d, i = heapq.heappop(rij)
        if i == naar:
            return d
        for j, l in buur.get(i, []):
            if d + l < min(OM, ver.get(j, OM)):
                ver[j] = d + l
                heapq.heappush(rij, (d + l, j))
    return OM


kandidaat = sorted(((float(np.hypot(*(P[i] - P[j]))), i, j) for i, j in cKDTree(P).query_pairs(STEEK)))
graad = Counter(nr[k] for e in E for k in e[:2])
steken = 0
for d, i, j in kandidaat:
    # vooral waar een stoep ophoudt
    if d > 6 and graad[i] > 1 and graad[j] > 1:
        continue
    q = P[i] + (P[j] - P[i]) * np.linspace(0, 1, int(d / 0.2) + 2)[:, None]
    if vast(q, 1).any() or omweg(i, j) < OM:
        continue
    E.append([ids[i], ids[j], [tuple(P[i]), tuple(P[j])], 0.6, 1])
    graad[i] += 1
    graad[j] += 1
    buur[i].append((j, d))
    buur[j].append((i, d))
    steken += 1

# ---- losse stukjes weg, en opschrijven ----
g = csr_matrix((np.ones(len(E)), ([nr[e[0]] for e in E], [nr[e[1]] for e in E])), shape=(n, n))
_, deel = connected_components(g, directed=False)
som = Counter()
for e in E:
    som[deel[nr[e[0]]]] += lang(e[2])
E = [e for e in E if som[deel[nr[e[0]]]] > KORT]
ids = sorted({k for e in E for k in e[:2]})
nr = {k: i for i, k in enumerate(ids)}
dm = lambda L: [round(float(v) * 10) for p in L for v in p]
uit = dict(
    knopen=dm([N[k] for k in ids]),
    lijnen=[
        [nr[a], nr[b], round(min(w, 2.5) * 10), o, dm(list(LineString(L).simplify(0.15).coords)[1:-1])]
        for a, b, L, w, o in E
    ],
)
json.dump(uit, open(SITE + "/lopen.json", "w"), separators=(",", ":"))
print(
    f"{len(ids)} knopen, {len(E)} lijnen, {steken} oversteken, {sum(lang(e[2]) for e in E) / 1000:.1f} km,",
    f"{len([1 for v in som.values() if v > KORT])} losse delen, {os.path.getsize(SITE + '/lopen.json') // 1024} kB",
)
if "kijk" in sys.argv:
    k = np.full((int((Y1 - Y0) * 2), int((X1 - X0) * 2), 3), 255, np.uint8)
    k[cv2.resize(vlak, (k.shape[1], k.shape[0]), interpolation=cv2.INTER_NEAREST) > 0] = 215
    for a, b, L, w, o in E:
        q = np.round((np.array(L) - [X0, Y0]) * 2 * 8).astype(int)
        cv2.polylines(k, [q], False, (0, 0, 230) if o else (150, 80, 0), 2, cv2.LINE_AA, 3)
    cv2.imwrite(B + "lopen.png", k[::-1])
