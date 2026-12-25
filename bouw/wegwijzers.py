"""Wegwijzers in het land rond het dorp en in het noorden: public/data/wijzers.json.

python bouw/wegwijzers.py haal     de plekken opnieuw uit de BGT halen
python bouw/wegwijzers.py          na buiten.py en noord.py, daarna wereld.py snel voor de teksten op de borden

De plek van elke wegwijzer is echt (BGT). Wat erop staat, zit niet in de open data. Dat is hier uitgerekend: elke arm wijst
de kant op waar je het snelst bij die plaats bent, met de afstand over de echte wegen. Ligt een plaats buiten het land, dan
telt vanaf de rand de afstand door de lucht, met een vijfde erbij voor de bochten.
"""

import gzip
import heapq
import json
import math
import sys

import numpy as np
from paden import BOUW, SITE

NAAM = BOUW + "/bronnen/wegwijzers.json"
VLAK = (-2324, -2326, 2846, 5826)  # west, zuid, oost, noord
LAND = (
    (-2284, -2286, 1732, 1730),
    (-1210, 1730, 2806, 5786),
)  # waar je kunt komen, als in src/buiten.js en src/noord.js
DORP = (-1378, -920, 670, 360)  # daar staat de wegwijzer op de rotonde al
WEG = ("RB", "HR", "NRB", "PAR", "VBW")
PAD = WEG + ("FP", "VP", "ERF")  # waar een fietser mag komen
PLAATS = {  # het midden van de bebouwde kom (TOP10NL)
    "Maartensdijk": (-580, -225),
    "Hollandsche Rading": (-470, 1858),
    "Lage Vuursche": (2572, 2447),
    "Hilversum": (-883, 7277),
    "Groenekan": (-2161, -3689),
    "Bilthoven": (1346, -2942),
    "Utrecht": (-5775, -7038),
    "Westbroek": (-4057, -862),
    "Baarn": (6986, 5974),
}
OM = 1.2  # een weg is zoveel langer dan de rechte lijn
BIJ = 45  # zo dicht bij een kruispunt hoort een wegwijzer daarbij
EIND = 40  # zoveel meter verder kijk je welke kant de weg op gaat, voorbij een rotonde
MAAT = 4096
ARMEN = 4  # meer passen er niet aan een paal


def haal():
    from concurrent.futures import ThreadPoolExecutor

    from uitbreiden import BGT, OX, OY, laag

    stap = 1024
    vak = [
        (x + OX, y + OY, x + OX + stap, y + OY + stap)
        for x in range(VLAK[0], VLAK[2], stap)
        for y in range(VLAK[1], VLAK[3], stap)
    ]
    with ThreadPoolExecutor(6) as T:
        R = list(T.map(lambda v: laag(BGT, "bord", ("plus_type",), v), vak))
    uit = sorted({tuple(c) for F in R for (wat,), soort, c in F if wat == "wegwijzer" and soort == "Point"})
    binnen = lambda x, y, r: r[0] < x / 100 < r[2] and r[1] < y / 100 < r[3]
    uit = [p for p in uit if any(binnen(*p, r) for r in LAND) and not binnen(*p, DORP)]
    json.dump(uit, open(NAAM, "w"), separators=(",", ":"))
    print("wegwijzers", len(uit))


class Net:
    """de wegen van beide stukken land aan elkaar"""

    def __init__(self, soorten):
        self.uit, self.terug, self.plek = {}, {}, {}
        gehad = set()
        for f in ("buiten", "noord"):
            for _, soort, kant, a, e, c in json.load(gzip.open(f"{BOUW}/bronnen/{f}.json.gz", "rt"))["net"]:
                lijn = json.dumps(c)
                if soort not in soorten or lijn in gehad:
                    continue
                gehad.add(lijn)
                P = np.array(c, float) / 100
                self.plek[a], self.plek[e] = P[0], P[-1]
                l = float(np.hypot(*np.diff(P, axis=0).T).sum())
                # kant H = eenrichtingsverkeer, in de richting van de lijn
                for van, naar, Q in ((a, e, P), (e, a, P[::-1]))[: 1 if kant == "H" and soorten is WEG else 2]:
                    self.uit.setdefault(van, []).append((naar, l, Q))
                    self.terug.setdefault(naar, []).append((van, l))
                    self.uit.setdefault(naar, [])

    def rand(self, k):
        x, y = self.plek[k]
        return not any(r[0] + 60 < x < r[2] - 60 and r[1] + 60 < y < r[3] - 60 for r in LAND) and abs(y - 1730) > 90

    def ver(self, doel):
        """meters over de weg van elk kruispunt naar deze plek"""
        d = {}
        ligt = any(r[0] < doel[0] < r[2] and r[1] < doel[1] < r[3] for r in LAND)
        if ligt:
            k = min((k for k in self.uit if self.uit[k]), key=lambda k: math.dist(self.plek[k], doel))
            rij = [(0.0, k)]
        else:
            rij = [(math.dist(self.plek[k], doel) * OM, k) for k in self.uit if self.rand(k)]
        heapq.heapify(rij)
        while rij:
            s, k = heapq.heappop(rij)
            if k in d:
                continue
            d[k] = s
            for van, l in self.terug.get(k, ()):
                if van not in d:
                    heapq.heappush(rij, (s + l, van))
        return d

    def kant(self, k, d):
        """hoe ver het is vanaf dit kruispunt, en welke kant je dan op gaat"""
        van, over, ver = self.plek[k], EIND, d[k]
        while True:
            keus = [(l + d[n], n, l, Q) for n, l, Q in self.uit[k] if n in d and d[n] < d[k]]
            if not keus:
                return None
            _, n, l, Q = min(keus, key=lambda q: q[:2])
            if l >= over:
                s = np.r_[0, np.cumsum(np.hypot(*np.diff(Q, axis=0).T))]
                u = np.array([np.interp(over, s, Q[:, i]) for i in (0, 1)]) - van
                return ver, math.atan2(u[1], u[0])
            over -= l
            k = n


class Berm:
    """een vluchtheuvel is er in het spel niet, dus een paal die daar staat gaat naar de dichtstbijzijnde berm"""

    def __init__(self):
        self.vlak = []
        for f, west, noord in (("buiten", -2324, 1770), ("noord", -1250, 5826)):
            b = np.frombuffer(gzip.open(f"{SITE}/{f}_grond.bin").read(), np.uint8)
            vast = np.unpackbits(b[: MAAT * MAAT // 2], bitorder="little").reshape(MAAT, 2, MAAT, 2).max((1, 3))
            s = b[MAAT * MAAT // 2 :].reshape(MAAT, -1, 1) >> np.array([0, 2, 4, 6]) & 3
            self.vlak.append((west, noord, vast | (s.reshape(MAAT, MAAT) > 0)))

    def vrij(self, x, y):
        west, noord, v = self.vlak[int(y > 1730)]
        i, j = int(x - west), int(noord - y)
        return not v[j - 2 : j + 3, i - 2 : i + 3].any()

    def bij(self, x, y):
        plek = [(x + a, y + b) for a in np.arange(-25, 26, 0.5) for b in np.arange(-25, 26, 0.5)]
        plek = [p for p in plek if self.vrij(*p)]
        return min(plek, key=lambda p: math.dist(p, (x, y)), default=None)


def armen(kant):
    """[meters, hoek, plaats] voor aan de paal; eerst voor elke kant de dichtstbijzijnde plaats, daarna de volgende"""
    groep = []
    for m, h, naam in sorted(kant):
        for g in groep:
            if abs((h - g[0][1] + math.pi) % (2 * math.pi) - math.pi) < 0.5:
                g.append((m, g[0][1], naam))  # dezelfde weg, dus precies boven elkaar
                break
        else:
            groep.append([(m, h, naam)])
    if len(groep) < 2:
        return []  # alles is dezelfde kant op: daar staat geen wegwijzer voor
    return sorted(q for _, q in sorted((r, q) for g in groep for r, q in enumerate(g))[:ARMEN])


def maak():
    borden = json.load(open(SITE + "/dorp.json"))["namen"]
    for f in ("buiten", "noord"):
        borden += json.load(open(f"{SITE}/{f}_ding.json"))["namen"]
    teksten, paal, arm = [], [], []
    berm = Berm()
    open_ = [tuple(p) for p in np.array(json.load(open(NAAM))) / 100]
    for soorten, teken in ((WEG, ""), (PAD, "~")):  # ~ is een wit bord met rode letters, voor fietsers
        N = Net(soorten)
        ver = {n: N.ver(p) for n, p in PLAATS.items()}
        kruis = [k for k in N.uit if len({n for n, *_ in N.uit[k]}) > 2]
        for p in [*open_]:
            k = min(kruis, key=lambda k: math.dist(N.plek[k], p))
            if math.dist(N.plek[k], p) > BIJ:
                continue
            open_.remove(p)
            if any(math.dist(q[:2], p) < 60 for q in paal):
                continue
            kant = [(*q, n) for n, d in ver.items() if d.get(k, 0) > 600 and (q := N.kant(k, d))]
            L = armen(kant)
            p = berm.bij(*p)
            if not p:
                continue
            if L:
                paal.append((*p, 0, 0))
            for hoog, (m, h, naam) in enumerate(L):
                t = f"{teken}{naam} {max(1, round(m / 1000))}"
                if t not in teksten:
                    teksten.append(t)
                arm.append((*p, h, len(borden) + teksten.index(t), hoog))
    assert len(borden) + len(teksten) < 256, "het nummer van een tekst past in een byte"
    rij = lambda q: [round(q[0] * 10), round(q[1] * 10), round(q[2] / 2 / math.pi * 256) % 256, q[3]]
    d = dict(wijzer=[v for q in paal for v in rij(q)], namen=teksten)
    for h in range(ARMEN):
        d[f"arm{h}"] = [v for q in arm if q[4] == h for v in rij(q)]
    json.dump(d, open(SITE + "/wijzers.json", "w"), separators=(",", ":"), ensure_ascii=False)
    print(
        "wegwijzers", len(paal), "armen", len(arm), "teksten", len(teksten), "borden samen", len(borden) + len(teksten)
    )
    for q in paal:
        print(
            *(round(v) for v in q[:2]),
            [(teksten[a[3] - len(borden)], round(90 - math.degrees(a[2])) % 360) for a in arm if a[:2] == q[:2]],
        )


if __name__ == "__main__":
    haal() if "haal" in sys.argv else maak()
