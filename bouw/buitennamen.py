"""Straatnaamborden en komborden in het land rond het dorp, voor public/data/buiten_ding.json. Hoort bij buitendingen.py.

De grens van de bebouwde kom (TOP10NL) en de straatnamen (NWB) zijn echt. Een straatnaambord staat op elke hoek waar twee
straten met een andere naam samenkomen; de precieze plek van de paal is een aanname, op een paar borden uit de BGT na.
"""

import json
import math

import numpy as np
import shapely
from paden import SITE
from shapely.geometry import LineString, Point, box

ECHT = {"plaatsnaambord": "plaats", "straatnaambord": "straat"}
WEG = ("RB", "HR", "NRB")
GEEN = ("", "Fietspad", "Rijksweg A27")  # geen naam voor op een bord


def haal(vakken, rand):
    """['plaats' of 'straat', x, y] uit de BGT en ['kom', naam, [vlak, ...]] uit TOP10NL, in cm"""
    from uitbreiden import BGT, TOP, laag

    uit, kom = {}, {}
    for vak in vakken:
        for (wat,), _, c in laag(BGT, "bord", ("plus_type",), vak):
            if wat in ECHT:
                uit[json.dumps(c)] = [ECHT[wat], *c]
        for (naam, dicht), _, c in laag(TOP, "plaats_vlak", ("naamnl", "bebouwdekom"), vak):
            if dicht == "ja":
                kom.setdefault(naam, {})[json.dumps(c)] = c
    return [uit[k] for k in sorted(uit)] + [["kom", n, [kom[n][k] for k in sorted(kom[n])]] for n in sorted(kom)]


class Namen:
    """dingen = de Dingen uit buitendingen.py; rand = het dorp zelf, daar staan de straatnaamborden al"""

    def __init__(self, D, dingen, rand, fout, bekend=()):
        """bekend = teksten die al op een ander bord staan, na die van het dorp"""
        self.d, self.rand, self.fout = dingen, box(*rand), fout
        self.dorp = json.load(open(SITE + "/dorp.json"))["namen"] + list(bekend)
        self.erbij = []  # wat er in de tekening bij moet, zie de straatnaamborden in model.py
        self.naam, self.kom = [], []
        self.echt = {s: [np.array(q[1:]) / 100 for q in D["ding"] if q[0] == s] for s in ("plaats", "straat")}
        self.bezet = [p[:2] for p in dingen.lamp + dingen.bord + dingen.paaltje]
        for q in D["ding"]:
            if q[0] == "kom":
                g = shapely.union_all([shapely.make_valid(shapely.Polygon(c[0], c[1:])) for c in q[2]])
                self.grens(q[1], shapely.transform(g, lambda p: p / 100))
        self.hoeken()

    def nummer(self, tekst):
        if tekst in self.dorp:
            return self.dorp.index(tekst)
        if tekst not in self.erbij:
            self.erbij.append(tekst)
        return len(self.dorp) + self.erbij.index(tekst)

    def vrij(self, x, y, breed=0.5):
        """gras naast de weg, niet tegen een muur, niet in de sloot en niet waar al een paal staat"""
        if self.d.ruimte(x, y) < breed or self.d.nat(x, y, breed + 0.7):
            return False
        return all(math.hypot(x - a, y - b) > breed + 0.7 for a, b in self.bezet)

    def naast(self, p, w, breed=0.5, tot=11):
        """de eerste vrije plek naast de weg, vanaf p in de richting w"""
        for o in np.arange(2.4, tot, 0.4):
            q = p + w * o
            if self.vrij(*q, breed):
                self.bezet.append(tuple(q))
                return q
        return None

    def grens(self, plaats, g):
        """waar een weg de kom in gaat: rechts het bord met de naam, links het bord met de rode streep"""
        for _, soort, _, _, l in self.d.net:
            if soort not in WEG:
                continue
            x = l.intersection(g.boundary)
            for p in getattr(x, "geoms", [x]):
                if p.is_empty or p.geom_type != "Point":
                    continue
                bord = min(self.echt["plaats"], key=lambda e: math.hypot(*(e - p.coords[0])), default=None)
                echt = bord is not None and math.hypot(*(bord - p.coords[0])) < 30
                binnen = self.rand.contains(p)
                if binnen and not echt:
                    continue  # een straat achter de huizen die in het niets eindigt
                s = l.project(Point(bord) if echt else p)
                m = np.array(l.interpolate(s).coords[0])
                a, b = (np.array(l.interpolate(np.clip(s + o, 0, l.length)).coords[0]) for o in (-2, 2))
                u = (b - a) / math.hypot(*(b - a))
                k = l.project(p)
                verder = [l.interpolate(np.clip(k + o, 0, l.length)) for o in (6, -6)]
                if not g.contains(verder[0]) and g.contains(verder[1]):
                    u = -u
                rechts = np.array([u[1], -u[0]])
                for kant, tekst, kijk in ((rechts, plaats, u), (-rechts, "/" + plaats, -u)):
                    # een bord op een vluchtheuvel komt in de berm: die heuvel is er hier niet
                    if echt and (bord - m) @ kant > 0 and (binnen or self.vrij(*bord, 1)):
                        q = bord
                        self.bezet.append(tuple(q))
                    elif binnen:  # hier is geen kaart van de weg: de overkant van de Dorpsweg
                        q = bord + kant * 7.7
                    else:
                        q = self.naast(m, kant, 1, 18)
                    if q is not None:
                        self.kom.append((*q, math.atan2(kijk[1], kijk[0]), self.nummer(tekst)))

    def hoeken(self):
        """op een hoek hangt van elke straat een bord, evenwijdig aan die straat"""
        knoop = {}
        for naam, soort, a, e, l in self.d.net:
            naam = self.fout.get(naam, naam)
            if soort not in WEG + ("FP",) or naam in GEEN or any(t in naam for t in "0123456789") or l.length < 12:
                continue
            for k, van, naar in ((a, 0, min(9, l.length / 2)), (e, l.length, l.length - min(9, l.length / 2))):
                p, q = (np.array(l.interpolate(v).coords[0]) for v in (van, naar))
                knoop.setdefault(k, {}).setdefault(naam, []).append((p, q))
        gehad = {}
        for k in sorted(knoop):
            if len(knoop[k]) < 2:
                continue
            for naam, L in sorted(knoop[k].items()):
                p, q = L[0]
                if self.rand.contains(Point(p)) or any(math.hypot(*(p - o)) < 45 for o in gehad.get(naam, ())):
                    continue
                u = (q - p) / math.hypot(*(q - p))
                w = np.array([-u[1], u[0]])
                echt = [e for e in self.echt["straat"] if math.hypot(*(e - p)) < 25 and self.vrij(*e)]
                if echt:
                    plek = min(echt, key=lambda e: math.hypot(*(e - q)))
                    self.bezet.append(tuple(plek))
                else:
                    kant = 1 if (k + len(naam)) % 2 else -1
                    plek = self.naast(q, w * kant)
                    if plek is None:
                        plek = self.naast(q, -w * kant)
                if plek is not None:
                    gehad.setdefault(naam, []).append(p)
                    self.naam.append((*plek, math.atan2(u[1], u[0]) - math.pi / 2, self.nummer(naam)))
