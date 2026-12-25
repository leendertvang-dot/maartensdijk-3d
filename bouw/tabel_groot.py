"""Grote gebouwen waarvan de open data niet zegt wat het is: met het oog afgelezen van de open luchtfoto van PDOK.

De sleutel is de laatste zes cijfers van het BAG-nummer. Soorten: stal, hal (loods of werkplaats), rij (rij woningen),
woon (woongebouw met verdiepingen), zaal (school, kantine, clubhuis).
"""

# stallen die er nieuw uitzien, terwijl het bouwjaar in de open data dat van de oude boerderij is
NIEUW = ("666007", "661373", "663668", "663661")
SOORT = {
    "666007": "stal",
    "662254": "stal",
    "661373": "stal",
    "663668": "stal",
    "x24": "stal",
    "675137": "stal",
    "663661": "stal",
    "659522": "stal",
    "672835": "stal",
    "x105": "hal",
    "725507": "hal",
    "661313": "hal",
    "681384": "rij",
    "662109": "woon",
    "662108": "woon",
    "681878": "woon",
    "681879": "woon",
    "660339": "woon",
    "660340": "woon",
    "660331": "woon",
    "660329": "woon",
    "661287": "zaal",
    "665994": "zaal",
    "680056": "zaal",
}
