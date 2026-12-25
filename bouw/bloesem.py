"""Welke gemeten bomen in bloei staan of donkerrood blad hebben, met de hand afgelezen van de open luchtfoto.

De nummers zijn de plek in de lijst "los" van bronnen/bomen.json. De foto is van het vroege voorjaar, als prunus, peer en
magnolia bloeien. Maak je bomen.json opnieuw, dan moet deze lijst ook opnieuw.
"""

import json

from paden import *

# fmt: off
WIT = {
    3441, 3559, 3802, 3829, 4078, 4270, 4419, 4828, 5268, 5354, 5599, 5720, 5811, 5842, 5961, 6081, 6116, 6321, 6425, 6431,
    6524, 6530, 6604, 6630, 6632, 6694, 6699, 6795, 6803, 6807, 6822, 6830, 6842, 6887, 6913, 6923, 7045, 7049, 7115, 7127,
    7190, 7202, 7242, 7276, 7287, 7328, 7353, 7393, 7394, 7397, 7411, 7414, 7429, 7526, 7543, 7562, 7628,
}
MAGNOLIA = {4935, 6013, 6258, 6667, 6732, 6751, 6776, 6781, 6862, 6922, 6932, 7006, 7082, 7125, 7126, 7210, 7283, 7307, 7308, 7483}
ROZE = {5008, 6329, 6477, 6580, 6629, 6815, 6899, 6957, 7161, 7168, 7170, 7175, 7249, 7316, 7348, 7530, 7589}
ROOD = {4272, 6130, 6152, 6213, 6279, 6347, 6360, 6407, 7061, 7113, 7147, 7448, 7517, 7600}
# bomen van de gemeente, de plek in de lijst "straat"
STRAAT_WIT, STRAAT_MAGNOLIA, STRAAT_ROZE, STRAAT_ROOD = {1418}, {1570}, {52, 159, 672, 2052}, {80, 398, 602, 654, 1603}
# fmt: on

ECHT = json.load(open(BRON + "/bomen.json"))
assert len(ECHT["los"]) == 7683 and len(ECHT["straat"]) == 2067, "bomen.json is veranderd: lees de bloesem opnieuw af"

FRUITBOOM, TUINBOOM = 6, 9


def soorten(wit, magnolia, roze, rood):
    """per boom het model en de tint; een tint vanaf 250 is een eigen kleur, zie src/groen.js"""
    uit = {n: (FRUITBOOM, 120) for n in wit}
    for lijst, model, tint in ((magnolia, FRUITBOOM, 250), (roze, FRUITBOOM, 252), (rood, TUINBOOM, 255)):
        uit |= {n: (model, tint) for n in lijst}
    return uit


SOORT = soorten(WIT, MAGNOLIA, ROZE, ROOD)
STRAAT = soorten(STRAAT_WIT, STRAAT_MAGNOLIA, STRAAT_ROZE, STRAAT_ROOD)
