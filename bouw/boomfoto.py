"""Welke bomen altijd groen zijn, uit de open luchtfoto, naar bronnen/naaldbomen.json.

python bouw/boomfoto.py        na hoogte.py, ongeveer een minuut

De foto is van het vroege voorjaar: loofbomen zijn dan kaal en lichtbruin, coniferen en dennen donker en groen. Een boom in
de schaduw van een huis of boven een gazon kan verkeerd uitvallen.
"""

import json

import luchtfoto
import numpy as np
from luchtfoto import NJ, PM, TEGEL, WX, WY
from paden import *


def altijd_groen(foto, x, y, straal):
    u, v, k = int((x - WX) * PM), int((WY + NJ * TEGEL - y) * PM), int(max(8, min(straal, 3.5) * 0.7 * PM))
    c = foto[max(0, v - k) : v + k, max(0, u - k) : u + k].reshape(-1, 3) / 255.0
    if len(c) < 50:
        return False
    licht = c.mean(1)
    groen = (2 * c[:, 1] - c[:, 0] - c[:, 2]) / (licht * 3 + 0.05)
    return bool((groen > 0.055).mean() > 0.45 and 0.17 < np.median(licht) < 0.345)


if __name__ == "__main__":
    FOTO = luchtfoto.haal()
    los = json.load(open(BRON + "/bomen.json"))["los"]
    uit = [i for i, (x, y, h, straal) in enumerate(los) if h > 3 and altijd_groen(FOTO, x, y, straal)]
    json.dump(uit, open(BRON + "/naaldbomen.json", "w"), separators=(",", ":"))
    print("altijd groen", len(uit), "van", len(los))
