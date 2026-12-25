"""Waar de schoorstenen echt staan en hoe hoog ze zijn, uit de open hoogtekaart, naar bronnen/schoorstenen.json.

python bouw/schoorsteen.py    ophalen en uitlezen, ongeveer een minuut

Bron: Actueel Hoogtebestand Nederland (CC0), zie hoogte.py. Wat smal boven het dakvlak van 3D BAG uitsteekt en hoog op het
dak staat, is een schoorsteen. Per pand een lijst [x, y, hoogte boven het dak]. Een lege lijst betekent: er staat er geen.
Hangt er een boom over het dak of klopt het dakvlak niet, dan staat het pand niet in het bestand.
"""

import json, sys

import shapely

from hoogte import *
from gebouw import FA

UIT = BRON + "/schoorstenen.json"
LAAGST, HOOGST = 0.45, 2.2  # meter boven het dak: lager is een vorst of dakraam, hoger is een boom
GROOTST = 10  # vakjes van een halve meter: groter is een dakkapel of een uitbouw


def steekt_uit(D):
    """hoeveel elk vakje boven het dakvlak uitsteekt, van wie het dak is en welke panden goed te meten zijn"""
    R, van, goed = np.zeros(D.shape, np.float32), np.full(D.shape, -1, np.int32), set()
    for p in PN:
        F = [FA[f] for f in p.fi if FA[f].n[2] > 0.2]
        if p.opp < 40 or not F:
            continue
        b = np.array([f.poly.bounds for f in F])
        i0, j0 = ((b[:, :2].min(0) - (X0, Y0)) / RES).astype(int)
        i1, j1 = ((b[:, 2:].max(0) - (X0, Y0)) / RES).astype(int) + 2
        x, y = np.meshgrid(X0 + (np.arange(i0, i1) + 0.5) * RES, Y0 + (np.arange(j0, j1) + 0.5) * RES)
        Z = np.full(x.shape, np.nan)
        for f in F:
            w = shapely.contains_xy(f.poly, x, y)
            Z[w] = f.m[2] - (f.n[0] * (x[w] - f.m[0]) + f.n[1] * (y[w] - f.m[1])) / f.n[2]
        d = D[j0:j1, i0:i1]
        if d.shape != Z.shape or np.isfinite(Z).sum() < 40:
            continue
        r = d - Z
        r -= np.nanmedian(r)
        if np.nanpercentile(np.abs(r), 70) > 0.35:
            continue  # het dakvlak past niet bij de meting
        hoog = np.isfinite(Z) & (np.nan_to_num(Z, nan=-99) > np.nanmax(Z) - 2.2)
        if (r[hoog] > HOOGST).any():
            continue  # een boom of mast
        goed.add(p.i)
        R[j0:j1, i0:i1][hoog] = r[hoog]
        van[j0:j1, i0:i1][hoog] = p.i
    return R, van, goed


def lees():
    D = kaart(ruw=True)
    R, van, goed = steekt_uit(D)
    uit = {str(PN[i].id)[-6:]: [] for i in goed}
    n, vlek, st, _ = cv2.connectedComponentsWithStats((R > LAAGST).astype(np.uint8), connectivity=8)
    for k in range(1, n):
        x, y, b, h, a = st[k]
        if a > GROOTST or max(b, h) > 5:
            continue
        q = np.where(vlek[y : y + h, x : x + b] == k, R[y : y + h, x : x + b], 0)
        j, i = np.unravel_index(q.argmax(), q.shape)
        # rondom hoort het dak lager te zijn, anders is het de rand van een dakkapel of van de hogere buren
        v = D[y + j - 3 : y + j + 4, x + i - 3 : x + i + 4]
        if (v > D[y + j, x + i] - 0.35).sum() > 7:
            continue
        J, I = np.mgrid[:h, :b]
        cx, cy = (q * I).sum() / q.sum() + x + 0.5, (q * J).sum() / q.sum() + y + 0.5
        uit[str(PN[van[y + j, x + i]].id)[-6:]].append(
            [round(X0 + cx * RES, 2), round(Y0 + cy * RES, 2), round(float(q.max()), 2)]
        )
    with open(UIT, "w", encoding="utf-8") as f:
        json.dump(dict(sorted(uit.items())), f, separators=(",", ":"))
    print("panden", len(uit), "met schoorsteen", sum(map(bool, uit.values())), "samen", sum(map(len, uit.values())))
    for a, b in ((1800, 1930), (1930, 1960), (1960, 1980), (1980, 2030)):
        w = [len(uit[str(PN[i].id)[-6:]]) for i in goed if a <= PN[i].jaar < b]
        print(a, len(w), "met", np.mean([v > 0 for v in w]).round(2), "twee of meer", sum(v > 1 for v in w))


if __name__ == "__main__":
    lees()
