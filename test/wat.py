"""Wat staat er bij een pand of in het zicht van een kijkpunt?

python test/wat.py 659465          een pand, met de laatste zes cijfers van het BAG-nummer
python test/wat.py s5 d12          alle panden in beeld bij een kijkpunt uit test/kijkpunten.json
python test/wat.py -676,-609       alle panden binnen 25 m van een plek
"""

import contextlib
import io
import json
import math
import os
import sys

HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HIER, "..", "bouw"))
with contextlib.redirect_stdout(io.StringIO()):
    from los import *
K = json.load(open(os.path.join(HIER, "kijkpunten.json"), encoding="utf-8"))


def toon(p):
    recept = getattr(getattr(p, "rc", None), "__name__", None) or getattr(getattr(p, "mw", None), "__name__", None)
    print(str(p.id)[-6:], p.straat, p.jaar, p.s, "recept", recept, "opp %.0f hoog %.1f" % (p.opp, p.h), end=" ")
    print("midden", np.round(p.c, 1).tolist(), "voor", np.round(p.front, 2).tolist(), "blok van", p.gn, "nr", p.k)
    for g in sorted((h for g in p.G for h in delen(g)), key=lambda g: -(g.n @ p.front)):
        if g.L > 0.8:
            t = ztop(g, 0.2, g.L - 0.2) if g.L > 0.6 else g.zmax
            print("     breed %5.1f  goot %5.2f  top %5.2f  naar voren %+.2f" % (g.L, t, g.zmax, g.n @ p.front))


PER = {str(p.id)[-6:]: p for p in PN}
for a in sys.argv[1:]:
    if a in K or "," in a:
        k = K.get(a) or dict(zip(("x", "y"), map(float, a.split(","))))
        q = np.array([k["x"], k["y"]])
        print("==", a, k.get("plek", ""))
        for p in sorted(PN, key=lambda p: np.hypot(*(p.c - q))):
            w = p.c - q
            d = np.hypot(*w)
            if d > (34 if a in K else 25):
                break
            h = math.radians(k.get("kijk", 0))
            if p.s != "schuur" and (a not in K or w @ [math.sin(h), math.cos(h)] / d > 0.72):
                toon(p)
    else:
        toon(PER[a])
