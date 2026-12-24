"""De hele wereld opnieuw bouwen: open data -> gebouwen, tuinen, straten, licht -> public/data.

python bouw/wereld.py          alles, met nieuwe lichtberekening (5 tot 8 minuten, heeft gcc nodig)
python bouw/wereld.py snel     zelfde gebouwen en tuinen, maar met het bestaande licht (ongeveer 2 minuten)
"""

import os
import subprocess
import sys
import time

from paden import BOUW

snel = "snel" in sys.argv[1:]
omgeving = dict(os.environ, SNEL="1" if snel else "0", PYTHONUTF8="1")
stappen = ["kaart", "model", "inpak", "plekken", "dakhoogte"]
if not snel:
    stappen += ["wegen", "spoor", "bakens", "klank"]  # hangen alleen van de straten af
for stap in stappen:
    t = time.time()
    r = subprocess.run(
        [sys.executable, os.path.join(BOUW, stap + ".py")],
        env=omgeving,
        capture_output=True,
        text=True,
        encoding="utf-8",
    )
    if r.returncode:
        print(r.stdout[-3000:], r.stderr[-6000:], sep="\n")
        sys.exit(f"De stap {stap}.py is mislukt.")
    regels = [x for x in r.stdout.splitlines() if x.strip()]
    print(f"{stap:9s} {time.time() - t:5.0f} s   {regels[-1][:150] if regels else ''}", flush=True)
