"""Lantaarns, borden, paaltjes, heggen en hekken in het land rond het dorp: public/data/buiten_ding.json. Hoort bij buiten.py.

De plekken zijn echt (BGT en TOP10NL). Welk bord er aan een paal hangt en hoe hoog een heg is, staat niet in de open data:
dat volgt uit de weg waar het staat. Er gaat niets over bewoners mee.
"""

import json
import math

import buitennamen
import cv2
import numpy as np
import shapely
from basis import SITE
from shapely.geometry import LineString, Point
from shapely.strtree import STRtree

PAAL = dict(lichtmast="lamp", verkeersbordpaal="bord", haltepaal="halte", afsluitpaal="paaltje")
LIJN = {"haag": "heg", "heg, haag": "heg", "hek": "hek", "draadraster": "hek", "koedam": "dam"}
SNELWEG = 28  # zo dicht bij de A27 hoort een mast bij de snelweg
RASTER, GAAS, LANDHEK = 6, 7, 8  # soorten hek, zie src/buiten.js
DORP30, DOORLOPEND, FIETS, VOORRANG, HALTE, ZONE60, VOORRANGSWEG = 0, 6, 2, 4, 8, 9, 10  # soorten borden, zie model.py


def haal(west, noord, maat, rand):
    """[soort, x, y] en ['heg', 'hek' of 'dam', bron, punten], in cm"""
    from concurrent.futures import ThreadPoolExecutor

    from uitbreiden import BGT, OX, OY, TOP, laag

    L = (
        (BGT, "paal", ("plus_type",)),
        (BGT, "vegetatieobject_lijn", ("plus_type",)),
        (BGT, "vegetatieobject_vlak", ("plus_type",)),
        (BGT, "scheiding_lijn", ("type",)),
        (TOP, "inrichtingselement_lijn", ("typeinrichtingselement",)),
    )
    vak = [
        (x, y, x + 1024, y + 1024)
        for x in range(west + OX, west + OX + maat, 1024)
        for y in range(noord - maat + OY, noord + OY, 1024)
    ]
    with ThreadPoolExecutor(6) as T:
        R = list(T.map(lambda a: (a[0][1], laag(*a[0], a[1])), [(l, v) for l in L for v in vak]))
    x0, y0, x1, y1 = (v * 100 for v in rand)
    buiten = lambda p: not (x0 < p[0] < x1 and y0 < p[1] < y1)
    uit = {}
    for naam, F in R:
        for (wat,), soort, c in F:
            if naam == "paal":
                if wat in PAAL and buiten(c):
                    uit[json.dumps(c)] = [PAAL[wat], *c]
            elif wat in LIJN:
                if soort == "Polygon":  # een smal vlak: de lijn door het midden
                    q = np.array(shapely.Polygon(c[0]).minimum_rotated_rectangle.exterior.coords)[:4]
                    if np.hypot(*(q[0] - q[1])) < np.hypot(*(q[1] - q[2])):
                        q = np.roll(q, -1, 0)
                    c = [
                        ((q[0] + q[3]) / 2).round().astype(int).tolist(),
                        ((q[1] + q[2]) / 2).round().astype(int).tolist(),
                    ]
                for l in c if soort == "MultiLineString" else [c]:
                    if buiten(np.mean(l, 0)):
                        uit[json.dumps(l)] = [LIJN[wat], "top" if naam[0] == "i" else "bgt", l]
    return [uit[k] for k in sorted(uit)] + buitennamen.haal(vak, rand)


class Dingen:
    """D = bronnen/buiten.json.gz; weg en huis = kaarten met fijn beeldpunten per meter"""

    def __init__(self, D, weg, huis, fijn, west, noord, rand, fout, water, bekend=()):
        self.fijn, self.west, self.noord = fijn, west, noord
        self.rng = np.random.default_rng(23)
        self.vrij = cv2.distanceTransform(1 - ((weg | huis) > 0).astype(np.uint8), cv2.DIST_L2, 5) / fijn
        self.huis = huis
        self.water = water
        self.net = [(q[0], q[1], q[3], q[4], LineString(np.array(q[5]) / 100)) for q in D["net"]]
        self.boom = STRtree([q[4] for q in self.net])
        self.lamp, self.bord, self.paaltje, self.heg, self.hek = [], [], [], [], []
        kruis = {}
        for i, (_, soort, a, e, _) in enumerate(self.net):
            if soort in ("RB", "HR", "NRB"):
                for k in (a, e):
                    kruis.setdefault(k, []).append(i)
        self.kruis = kruis
        for q in D["ding"]:
            if q[0] == "heg":
                self.plant(q[1], np.array(q[2]) / 100)
            elif q[0] == "hek":
                self.zet_hek(np.array(q[2]) / 100)
            elif q[0] == "dam":
                self.landhek(np.array(q[2]) / 100)
            elif q[0] in PAAL.values():
                self.paal(q[0], q[1] / 100, q[2] / 100)
        self.namen = buitennamen.Namen(D, self, rand, fout, bekend)

    def ruimte(self, x, y):
        """meters tot de dichtstbijzijnde weg of muur, 0 als je erop staat"""
        i, j = int((x - self.west) * self.fijn), int((self.noord - y) * self.fijn)
        h, b = self.vrij.shape
        return self.vrij[j, i] if 0 <= i < b and 0 <= j < h else 0

    def nat(self, x, y, om=0.6):
        """is hier of vlak ernaast water"""
        i, j, r = int((x - self.west) * self.fijn), int((self.noord - y) * self.fijn), math.ceil(om * self.fijn)
        return bool((self.water[max(0, j - r) : j + r + 1, max(0, i - r) : i + r + 1] > 0).any())

    def straat(self, x, y, soorten, ver):
        p = Point(x, y)
        L = [(self.net[i][4].distance(p), i) for i in self.boom.query(p.buffer(ver)) if self.net[i][1] in soorten]
        if not L or min(L)[0] > ver:
            return None
        d, i = min(L)
        l = self.net[i][4]
        s = l.project(p)
        a, b = (np.array(l.interpolate(v).coords[0]) for v in (max(0, s - 1), min(l.length, s + 1)))
        u = (b - a) / max(1e-6, np.hypot(*(b - a)))
        return dict(i=i, d=d, s=s, u=u, w=np.array([x, y]) - l.interpolate(s).coords[0])

    def paal(self, soort, x, y):
        if self.ruimte(x, y) < 0.3:  # de paal staat naast de weg, de kaart van de weg is een halve meter grof
            for r in np.arange(0.5, 2.6, 0.5):
                p = [(x + r * math.cos(k), y + r * math.sin(k)) for k in np.arange(16) * math.pi / 8]
                p = max(p, key=lambda q: self.ruimte(*q))
                if self.ruimte(*p) >= 0.3:
                    x, y = p
                    break
            else:
                return
        if self.straat(x, y, ("snelweg",), SNELWEG):
            return
        q = self.straat(x, y, ("RB", "HR", "NRB"), 30)
        naar = math.atan2(-q["w"][1], -q["w"][0]) if q else 0
        if soort == "lamp":
            stil = q and self.woon(q["i"])
            self.lamp.append((x, y, naar, 2 if not q or q["d"] > 14 else 1 if stil else 0))
        elif soort == "paaltje":
            self.paaltje.append((x, y, naar, 0))
        elif q:
            # een bord staat rechts van de weg en kijkt naar wie eraan komt
            u = q["u"] if q["w"] @ (q["u"][1], -q["u"][0]) > 0 else -q["u"]
            k = HALTE if soort == "halte" else self.soort(q, u, x, y)
            if k is not None:
                self.bord.append((x, y, math.atan2(u[1], u[0]), k))

    def woon(self, i):
        l = self.net[i][4]
        q = [l.interpolate(v, True) for v in (0.25, 0.5, 0.75)]
        return (
            self.net[i][1] == "RB" and l.length < 420 and sum(self.ruimte(p.x, p.y) < 0.1 for p in q) and self.huizen(l)
        )

    def huizen(self, l):
        """staan er langs deze straat huizen op een rij"""
        n = m = 0
        for s in np.arange(5, l.length, 10):
            a, b = (np.array(l.interpolate(v).coords[0]) for v in (s - 1, s + 1))
            u = (b - a) / max(1e-6, np.hypot(*(b - a)))
            n += 1
            m += any(self.muur(*(a + np.array([-u[1], u[0]]) * o)) for o in (-15, -11, 11, 15))
        return n and m / n > 0.45

    def muur(self, x, y):
        i, j = int((x - self.west) * self.fijn), int((self.noord - y) * self.fijn)
        h, b = self.vrij.shape
        return 0 <= i < b and 0 <= j < h and self.vrij[j, i] == 0

    def soort(self, q, u, x, y):
        _, _, a, e, l = self.net[q["i"]]
        voor = q["u"] @ u > 0
        k, ver = (e, l.length - q["s"]) if voor else (a, q["s"])
        K = self.kruis.get(k, ())
        if len(K) > 2 and ver < 30:
            # wie op de kortste weg rijdt geeft voorrang aan de weg die doorloopt
            naam = [self.net[i][0] for i in K]
            if naam.count(self.net[q["i"]][0]) < max(naam.count(n) for n in naam):
                return VOORRANG
            if ver > 8:
                return VOORRANGSWEG
        achter = self.kruis.get(a if voor else e, ())
        if len(K) == 1 and len(achter) > 2 and (l.length - ver) < 30:
            return DOORLOPEND
        if self.straat(x, y, ("FP",), 6):
            return FIETS
        if len(achter) > 2 and (l.length - ver) < 40:  # net een zijstraat in gereden
            return DORP30 if self.woon(q["i"]) else ZONE60
        return None

    def plant(self, bron, P):
        """een heg, onderbroken waar een weg of een huis is"""
        l = LineString(P)
        if bron == "top" and any(l.intersection(h.buffer(3)).length > 0.5 * l.length for h in self.lijnen()):
            return
        # langs een tuin staat een geknipte heg, in het veld een hogere
        h = self.rng.uniform(1.5, 2.0) if bron == "top" else self.rng.choice((0.9, 1.1, 1.3, 1.7))
        dik = 1.1 if bron == "top" else 0.7
        self.heg += [(*a, *b, h, dik) for a, b in self.stukken(P, dik)]

    def stukken(self, P, dik):
        """de rechte stukken van een lijn waar geen weg of huis ligt"""
        for a, b in zip(P[:-1], P[1:]):
            n = max(1, round(np.hypot(*(b - a)) / 0.5))
            goed = [self.ruimte(*(a + (b - a) * (i + 0.5) / n)) > dik / 2 + 0.1 for i in range(n)] + [False]
            van = None
            for i, g in enumerate(goed):
                if g and van is None:
                    van = i
                elif not g and van is not None:
                    if (i - van) * 0.5 >= 1:
                        yield a + (b - a) * van / n, a + (b - a) * i / n
                    van = None

    def zet_hek(self, P):
        """een hek: bij een huis van gaas, in het veld palen met draad"""
        l = LineString(P)
        if self.straat(*l.centroid.coords[0], ("snelweg",), 45):
            return
        for a, b in self.stukken(P, 0.2):
            i, j = int(((a + b)[0] / 2 - self.west) * self.fijn), int((self.noord - (a + b)[1] / 2) * self.fijn)
            r = 14 * self.fijn
            huis = (self.huis[max(0, j - r) : j + r, max(0, i - r) : i + r] > 0).any()
            self.hek.append((*a, *b, 1.3 if huis else 1.15, GAAS if huis else RASTER))

    def landhek(self, P):
        """op een dam over de sloot staat een landhek, open, met twee palen; aan weerszijden een stukje raster"""
        a, b = P[0], P[-1]
        l = np.hypot(*(b - a))
        if l < 3.4 or self.ruimte(*((a + b) / 2)) < 1:
            return
        u = (b - a) / l
        w = np.array([-u[1], u[0]]) * self.rng.choice((-1, 1))
        d = min(3.6, l - 0.6) / 2
        p, q = (a + b) / 2 - u * d, (a + b) / 2 + u * d
        k = self.rng.uniform(-0.3, 0.3)  # nooit helemaal haaks
        self.hek.append((*p, *(p + (w * math.cos(k) + u * math.sin(k)) * d * 2), 1.15, LANDHEK))
        for x, y in ((a, p), (q, b)):
            if np.hypot(*(y - x)) > 0.25:
                self.hek.append((*x, *y, 1.15, RASTER))

    def lijnen(self):
        return [LineString((h[:2], h[2:4])) for h in self.heg]

    def teken(self, m, hoogte=False):
        """op een kaart zetten wat er staat: een 1, of hoe hoog de heg is"""
        f = m.shape[0] / self.vrij.shape[0] * self.fijn
        plek = lambda x, y: (round(((x - self.west) * f - 0.5) * 16), round(((self.noord - y) * f - 0.5) * 16))
        for x0, y0, x1, y1, h, dik in self.heg:
            cv2.line(m, plek(x0, y0), plek(x1, y1), h if hoogte else 1, math.ceil(dik * f), cv2.LINE_8, 4)
        if not hoogte:
            for x0, y0, x1, y1, *_ in self.hek:
                cv2.line(m, plek(x0, y0), plek(x1, y1), 1, 1, cv2.LINE_8, 4)
            for x, y, *_ in self.lamp + self.bord + self.paaltje + self.namen.naam + self.namen.kom:
                m[int((self.noord - y) * f), int((x - self.west) * f)] = 1

    def schrijf(self, bestand="buiten_ding.json"):
        """lamp, bord en paaltje: [x, y in dm, draaiing in 256sten, soort, ...]; heg: [x, y, x, y in dm, hoog, dik in cm, ...]

        naambord en kombord: hetzelfde met het nummer van de tekst; namen = de teksten na die van het dorp, / is een rode streep
        """
        rij = lambda L: [
            v
            for x, y, r, k in sorted(L)
            for v in (round(x * 10), round(y * 10), round(r / 2 / math.pi * 256) % 256, int(k))
        ]
        heg = [round(v * s) for h in self.heg for v, s in zip(h, (10, 10, 10, 10, 100, 100))]
        d = dict(lamp=rij(self.lamp), bord=rij(self.bord), paaltje=rij(self.paaltje), heg=heg)
        N = self.namen
        d.update(naambord=rij(N.naam), kombord=rij(N.kom), namen=N.erbij)
        t = json.dumps(d, separators=(",", ":"), ensure_ascii=False)
        open(f"{SITE}/{bestand}", "w").write(t)
        meters = sum(math.hypot(h[2] - h[0], h[3] - h[1]) for h in self.heg)
        soorten = [sum(h[5] == s for h in self.hek) for s in (RASTER, GAAS, LANDHEK)]
        print("raster, gaas, landhek", *soorten, end=" ")
        print(
            "lantaarns", len(self.lamp), "borden", len(self.bord), "heggen", len(self.heg), round(meters), "m", end=" "
        )
        print("naamborden", len(N.naam), "komborden", len(N.kom), "namen erbij", len(N.erbij), end=" ")
        print("paaltjes", len(self.paaltje), len(t) // 1000, "kB")
