"""Controleer de aanvulling en na wereld.py ook het dak en de botsingskaart."""

import gzip
import json
from pathlib import Path
import sys
from types import SimpleNamespace
import unittest

import cv2
from shapely.geometry import Point, Polygon, box

WORTEL = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(WORTEL / "bouw"))
import bantamlaan as huis

DATA = WORTEL / "public" / "data"


class Bantamlaan(unittest.TestCase):
    def test_een_keer(self):
        self.assertEqual(len(huis.aanvulling([])), 1)
        self.assertFalse(huis.aanvulling([SimpleNamespace(id=huis.PAND)]))
        ander = SimpleNamespace(id="ander", fp=box(425, -48, 427, -46))
        self.assertFalse(huis.aanvulling([ander]))
        ander.fp = box(405, -55, 415, -45)
        self.assertTrue(huis.aanvulling([ander]))

    def test_dak(self):
        vlakken = [Polygon(list(zip(r[::3], r[1::3]))) for r, in huis.dakvlakken()]
        self.assertEqual(len(vlakken), 3)
        self.assertAlmostEqual(sum(v.area for v in vlakken) / 10000, 136.9, delta=0.2)
        panelen = json.loads((WORTEL / "bouw/bronnen/zonnepanelen.json").read_text())[huis.PAND[-6:]]
        self.assertTrue(panelen)
        for x, y, _ in panelen:
            self.assertTrue(vlakken[0].contains(Point(100 * x, 100 * y)))

    def test_gebouwd(self):
        dorp = json.loads((DATA / "dorp.json").read_text())
        west, _, _, noord = dorp["rand"]
        x0, y0, breedte, _, stap = dorp["h"]
        bots = gzip.decompress((DATA / "bots.bin").read_bytes())
        dak = cv2.imread(str(DATA / "dak.webp"), cv2.IMREAD_GRAYSCALE)
        for x, y, laag, hoog in [(426, -46, 6, 10), (427, -56, 2, 4)]:
            hoogte = dak[int(noord - y - 1), int(x - west)] / 4
            self.assertTrue(laag <= hoogte <= hoog, (x, y, hoogte))
            i, j = int((x - x0) / stap), int((y - y0) / stap)
            self.assertTrue(bots[j * ((int(breedte) + 7) // 8) + i // 8] & (1 << (i % 8)))


if __name__ == "__main__":
    unittest.main()
