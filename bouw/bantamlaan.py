"""BAG-contour en dakvorm uit de PDOK-voorjaarsfoto 2026. De hoogten zijn schattingen.

De AHN-opname toont nog de grond. Vervalt vanzelf zodra 3D BAG dit pand levert.
Alle dakpunten staan in lokale centimeters, net als in open_data.json.gz.
"""

from shapely.geometry import Polygon

PAND = "0310100000744780"
GOOT, NOK, AANBOUW = 555, 875, 295
WEST = (41986, -5098), (42392, -3890)
OOST = (42846, -5387), (43251, -4179)
UITBOUW = ((42525, -5279), (42416, -5608), (43001, -5805), (43110, -5476))


def dakvlakken():
    zuid, noord = [((a + c) // 2, (b + d) // 2) for (a, b), (c, d) in zip(WEST, OOST)]

    def vlak(punten):
        return [[getal for punt in punten for getal in punt]]

    return [vlak([(*zijde[0], GOOT), (*zijde[1], GOOT), (*noord, NOK), (*zuid, NOK)]) for zijde in (WEST, OOST)] + [
        vlak([(*punt, AANBOUW) for punt in UITBOUW])
    ]


def aanvulling(panden):
    """Sla ook over als een nieuwe opname dezelfde plek onder een andere sleutel bevat."""
    if any(p.id == PAND for p in panden):
        return []
    voet = Polygon([(x / 100, y / 100) for x, y in (*WEST, OOST[1], OOST[0], *reversed(UITBOUW))])
    if any(p.fp.intersection(voet).area > 0.1 for p in panden):
        return []
    return [(PAND, 2024, "slanted", 0, voet.area, dakvlakken())]
