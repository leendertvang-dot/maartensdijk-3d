"""Alle mappen op een plek. Zet deze regel boven in een script: from paden import *"""

import os, sys

BOUW = os.path.dirname(os.path.abspath(__file__))
WORTEL = os.path.dirname(BOUW)
BRON = os.path.join(BOUW, "bronnen")  # invoer, staat in git
DEEL1_BRON = os.path.join(BOUW, "deel1")  # Blender-bron van het eerste stuk Dorpsweg
WERK = os.path.join(WORTEL, "werk")  # tussenbestanden, niet in git
SITE = os.path.join(WORTEL, "public", "data")  # wat de site inlaadt
os.makedirs(os.path.join(WERK, "dorp"), exist_ok=True)
for _m in (BOUW, DEEL1_BRON):
    if _m not in sys.path:
        sys.path.append(_m)
