"""Zoekt huizen met een kale of vreemde voorkant, zodat je niet het hele dorp hoeft af te lopen.

python test/gevels.py          lijst van verdachte huizen per straat
python test/gevels.py alles    ook de aantallen per straat

Gemeld wordt: geen raam beneden, geen raam boven bij een muur van twee lagen, geen voordeur, of een muur van meer dan
zes meter breed met maar een raam.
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
    m = []
    if not onder:
        m.append("geen raam beneden")
    if hoog > 3 and not boven:
        m.append("geen raam boven")
    if p.deur is None:
        m.append("geen deur")
    if breed > 6 and len(onder) + len(boven) < 2:
        m.append("maar een raam op %.0f m" % breed)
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
