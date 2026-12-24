"""Hoge bakens in en om het dorp: hoogspanningslijn, zendmasten en de Domtoren.

python bouw/bakens.py           maakt public/data/bakens.json

lijn: [x, y, ...] van west naar oost, een punt per mast (TOP10NL); zend: [[x, y], ...]; dom: [x, y] van de toren
De hoogte van de masten staat niet in de open data, src/bakens.js schat die.
"""

import gzip
import json

from paden import *

D = json.load(gzip.open(BRON + "/open_data.json.gz"))
T = D["top"]
lijn = next(c for a, t, c in T["inrichtingselement_lijn"] if a[0] == "hoogspanningsleiding")
lijn = sorted([x / 100, y / 100] for x, y in lijn)
# in het oosten eindigt de lijn met een korte knik van een paar meter: dat is een en dezelfde mast
masten = [lijn[0]]
for p in lijn[1:]:
    if (p[0] - masten[-1][0]) ** 2 + (p[1] - masten[-1][1]) ** 2 > 60**2:
        masten.append(p)
zend = [[c[0] / 100, c[1] / 100] for a, t, c in T["inrichtingselement_punt"] if a[0] == "zendmast"]


def rd(lat, lon):
    """Graden naar RD, benadering van Schreutelkamp en Strang van Hees."""
    f, l = 0.36 * (lat - 52.15517440), 0.36 * (lon - 5.38720621)
    x = 155000 + 190094.945 * l - 11832.228 * f * l - 114.221 * f * f * l - 32.391 * l**3
    y = 463000 + 309056.544 * f + 3638.893 * l * l + 73.077 * f * f - 157.984 * f * l * l
    return x, y


x, y = rd(52.0907, 5.1214)
ox, oy = D["oorsprong"]
dom = [round(x - ox), round(y - oy)]
json.dump(dict(lijn=[v for p in masten for v in p], zend=zend, dom=dom), open(SITE + "/bakens.json", "w"))
print("masten", len(masten), "zendmasten", len(zend), "dom", dom)
