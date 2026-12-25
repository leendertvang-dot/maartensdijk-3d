"""Zoekt huizen met een kale of vreemde voorkant, zodat je niet het hele dorp hoeft af te lopen.

python test/gevels.py          lijst van verdachte huizen per straat
python test/gevels.py alles    ook de aantallen per straat

Gemeld wordt: geen raam beneden, geen raam boven bij een muur van twee lagen, geen voordeur, een muur van meer dan
zes meter breed met maar een raam, of een hoog stuk muur dat boven helemaal dicht is.
"""

import collections
import contextlib
import io
import os
import sys

HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HIER, "..", "bouw"))
RAMEN = collections.defaultdict(list)
with contextlib.redirect_stdout(io.StringIO()):
    import gevel

    echt = gevel.raam

    def raam(g, naam, s0, z0, w, h, *a, **k):
        p = getattr(g, "p", None)
        if p is not None:
            RAMEN[p.i].append((naam, float(g.n[0]), float(g.n[1]), z0, w, h))
        return echt(g, naam, s0, z0, w, h, *a, **k)

    gevel.raam = raam
    import winkel

    pui = winkel.onthoud

    def onthoud(g, s0, z, b, h):  # een winkelpui telt als twee ramen
        p = getattr(g, "p", None)
        if p is not None:
            RAMEN[p.i] += [("winkel", float(g.n[0]), float(g.n[1]), z, b / 2, h)] * 2
        return pui(g, s0, z, b, h)

    winkel.onthoud = onthoud
    from huis import *

DICHT = ("deur", "garage", "schuurdeur")
fout = collections.defaultdict(list)
tel = collections.Counter()
for p in PN:
    if p.s != "huis" or p.opp < 30:
        continue
    voor = [g for g in p.G if g.n @ p.front > 0.75 and g.L > 1.5 and g.zmax > 2.3]
    breed = sum(g.L for g in voor)
    if breed < 3.5:
        continue
    r = [q for q in RAMEN[p.i] if q[1] * p.front[0] + q[2] * p.front[1] > 0.75]
    glas = [q for q in r if not q[0].startswith(DICHT)]
    onder, boven = [q for q in glas if q[3] < 2.5], [q for q in glas if q[3] >= 2.5]
    hoog = sum(g.L for g in voor if g.L > 2.4 and ztop(g, 0.2, g.L - 0.2) > 4.8)
    # hoog genoeg voor een raam van 1,3 meter breed, maar zonder raam tussen 2,6 en 6 meter
    dicht_boven = 0
    for g in (h for q in p.G for h in delen(q)):
        if g.n @ p.front < 0.75 or g.L < 2.1:
            continue
        plek = any(ztop(g, s, s + 1.3) > 4.75 for s in np.arange(0.3, g.L - 1.59, 0.1))
        ziet = any(
            q[4] < 6 and q[4] + q[6] > 2.6 and abs(d @ g.n) < 1.3 and -0.3 < (d + q[2] * q[5] / 2) @ g.u < g.L + 0.3
            for q in getattr(p, "ramen", [])
            if q[3] @ g.n > 0.9
            for d in [q[1] - g.a]
        )
        dicht_boven += plek and not ziet
    m = []
    if not onder:
        m.append("geen raam beneden")
    if hoog > 3 and not boven:
        m.append("geen raam boven")
    if p.deur is None:
        m.append("geen deur")
    if breed > 6 and len(onder) + len(boven) < 2:
        m.append("maar een raam op %.0f m" % breed)
    if dicht_boven:
        m.append("dichte muur boven")
    tel[p.straat, bool(m)] += 1
    if m:
        fout[p.straat].append((str(p.id)[-6:], p.jaar, np.round(p.c).astype(int).tolist(), ", ".join(m)))
for s in sorted(fout, key=lambda s: -len(fout[s])):
    print("%s: %d van %d" % (s, len(fout[s]), tel[s, True] + tel[s, False]))
    for q in fout[s]:
        print("   ", *q)
print("samen", sum(map(len, fout.values())), "van", sum(tel.values()), "huizen")
if "alles" in sys.argv[1:]:
    for s in sorted({s for s, _ in tel}, key=str):
        print(s, tel[s, True] + tel[s, False])
