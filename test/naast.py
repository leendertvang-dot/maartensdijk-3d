"""Een vast kijkpunt renderen en naast een eigen foto leggen, om gevels te controleren.

python test/naast.py                      alle kijkpunten, in bladen van zes in werk/naast/
python test/naast.py s5 d12 school        alleen deze
python test/naast.py --uit werk/a.jpg s5  alles op een blad

De punten staan in test/kijkpunten.json. Leg eigen foto's als referentie/<naam>.jpg klaar.
Die map gaat niet mee in git: foto's van anderen (ook Street View) horen niet in de repo.
"""

import json
import os
import subprocess
import sys

import cv2
import numpy as np

WORTEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
B, H = 640, 480
arg = sys.argv[1:]
uit = None
if "--uit" in arg:
    i = arg.index("--uit")
    uit = arg[i + 1]
    del arg[i : i + 2]
punten = json.load(open(os.path.join(WORTEL, "test", "kijkpunten.json"), encoding="utf-8"))
namen = arg or list(punten)
map_ = os.path.join(WORTEL, "werk", "naast")
os.makedirs(map_, exist_ok=True)


def blad(namen, bestand):
    omg = dict(os.environ, ALLES="1", B=str(B), H=str(H), N=os.environ.get("N", "14"), K=os.environ.get("K", "midden"))
    pl = ["%s,%s,%s,%s,2.4,73.7" % tuple(punten[n][k] for k in ("x", "y", "kijk", "op")) for n in namen]
    basis = os.path.join(map_, "_eigen.jpg")
    r = subprocess.run(
        ["node", os.path.join(WORTEL, "test", "beeld.mjs"), basis] + pl, env=omg, capture_output=True, text=True
    )
    if "FOUT" in r.stdout or r.returncode:
        print(r.stdout[-1500:], r.stderr[-1500:])
    rijen = []
    for i, n in enumerate(namen):
        eigen = cv2.imread(basis.replace(".jpg", "_%d.jpg" % i) if len(namen) > 1 else basis)
        foto = cv2.imread(os.path.join(WORTEL, "referentie", n + ".jpg"))
        foto = (
            np.full((H, B, 3), 40, np.uint8) if foto is None else cv2.resize(foto, (B, H), interpolation=cv2.INTER_AREA)
        )
        cv2.putText(foto, n, (B - 110, 24), 0, 0.7, (0, 255, 255), 2)
        cv2.putText(foto, punten[n]["plek"], (B // 2 - 40, H - 8), 0, 0.5, (0, 255, 255), 1)
        rijen.append(np.hstack([foto, eigen]))
    if len(rijen) % 2 and len(rijen) > 1:
        rijen.append(np.zeros_like(rijen[0]))
    k = 2 if len(rijen) > 1 else 1
    cv2.imwrite(bestand, np.vstack([np.hstack(rijen[i : i + k]) for i in range(0, len(rijen), k)]), [1, 88])
    print(bestand, " ".join(namen), flush=True)


if uit:
    blad(namen, uit)
else:
    for i in range(0, len(namen), 6):
        blad(namen[i : i + 6], os.path.join(map_, "blad_%02d.jpg" % (i // 6)))
