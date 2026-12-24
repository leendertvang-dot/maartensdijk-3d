"""Gevels per straat en bouwjaar, zoals gezien langs de weg (zie docs/waarnemingen.md).

Elke regel: (straten), (eerste bouwjaar, laatste bouwjaar), gevelfunctie uit recept.py, eigenschappen.
De eerste regel die past, wint. Een huis zonder passende regel krijgt een algemene gevel (gevel.py).
  m, pan            steen en dakpan: (materiaal, tint). Tint 1 = de textuur zelf, hoger is lichter
  koz, dk, goot     kleur van kozijn, voordeur en goot
  kap, kraam        bekleding en raam van dakkapellen en dakopbouwen: (materiaal, tint), (raamsoort, breedte)
  laag3=1           de derde laag is een opbouw met planken in plaats van steen
  schoor            schoorsteen: 0 geen, 1 een per twee huizen, 2 bij elk huis, weglaten = naar bouwjaar
  kapz              vanaf deze hoogte krijgt een muur boven een lager dak ook die bekleding (anders 4.3)
  mans, mk, kp      mansardekap en dakkapellen, zelfde betekenis als in tabel_dorpsweg.py
  per_huis=1        kleuren per huis kiezen in plaats van per blok. Een rij namen = daar wordt uit gekozen
"""

from recept import *

# fmt: off
def st(naam, *t): return naam, t
DP = ("pan_donker", (1.05, 1.02, 1.00))
DB = ("pan_bruin", (0.62, 0.62, 0.65))
REG = [
    # ---- jaren tachtig en later ----
    (("Bovenkruier", "Grondzeiler", "Molenwiek", "Maalsteen", "Windvang", "Korenmolen", "Molenstein"), (1980, 1990), f_molen,
     dict(m=("steen_geel", (0.93, 1.00, 1.08)), pan=("pan_bruin", (1.15, 0.80, 0.80)), koz=CREME, kz2=V("groen"), dk=V("wit"), goot=V("roodbruin"), kap=("rabat", R("antraciet")), ref=5.5)),
    (("Prinsenlaan", "Spechtlaan", "Dillenburg", "Otto Doornenbalweg"), (1986, 1996), F_prins,
     dict(m=("steen_bruin", (1.15, 1.40, 1.46)), pan=("pan_bruin", (1.05, 0.78, 0.80)), koz=WIT, dk=V("groen"), goot=WIT, kap=("verf", WIT), kraam=("slaap3", 3.0))),
    (("'t Loo",), (1990, 1998), F_twee57,
     dict(m=("steen_geel", (0.91, 0.98, 1.08)), pan=DP, koz=WIT, dk=V("groen"), goot=WIT, kap=("verf", WIT), schoor=2)),
    (("Drakensteyn",), (1990, 1999), F_b63,
     dict(m=("steen_bruin", (1.19, 1.48, 1.53)), pan=("pan_oranje", (0.62, 0.66, 0.82)), koz=WIT, dk=V("navy"), goot=WIT, schoor=0)),
    (("Nassauhof", "Beverweerd", "Sterrenlaan"), (1997, 2005), F_mar57,
     dict(m=("steen_bruin", (0.84, 0.98, 1.06)), pan=("pan_oranje", (0.52, 0.50, 0.66)), koz=WIT, dk=V("donkerrood"), goot=WIT, kap=("verf", WIT), schoor=0)),
    (("Noordeinde",), (1997, 2005), F_noord,
     dict(m=("steen_bruin", (0.60, 0.74, 0.88)), pan=("pan_donker", (1.2, 1.2, 1.2)), koz=WIT, dk=V("navy"), goot=ZINK, schoor=0)),
    (("Prinses Amalialaan", "Prinses Arianelaan", "Prinses Alexialaan", "Prinsenlaan", "Drakensteyn", "Nassauhof"), (2000, 2025), F_oudlaag,
     dict(m=("steen_rood", (1.03, 1.00, 0.97)), pan=DP, koz=V("creme"), dk=V("flesgroen"), goot=WIT, kap=("verf", WIT), schoor=1, groot="stolp")),
    # ---- Tolakkerweg: twee onder een kap uit de jaren vijftig, oudere huizen ertussen ----
    (("Tolakkerweg",), (1950, 1960), F_twee57,
     dict(m=("steen_oud", (1.22, 1.10, 1.06)), pan=DP, koz=WIT, dk=("groen", "navy", "wit", "donkerrood", "antraciet"), per_huis=1, goot=WIT, kap=("rabat", R("antraciet")), kraam=("slaap", 2.2), schoor=1)),
    (("Tolakkerweg",), (1920, 1949), F_oudlaag,
     dict(m=("steen_rood", (1.02, 0.94, 0.90)), pan=DP, koz=V("creme"), dk=V("flesgroen"), goot=WIT, kap=("verf", WIT), schoor=2, groot="stolp")),
    (("Tolakkerweg", "Koningin Wilhelminaweg"), (1800, 1919), F_oudlaag,
     dict(m=("stuc", (1.06, 1.05, 1.00)), pan=("pan_oranje", (0.78, 0.74, 0.80)), koz=WIT, dk=V("flesgroen"), goot=WIT, schoor=2, groot="stolp")),
    (("Tolakkerweg",), (1961, 2000), F_bung,
     dict(m=("steen_licht", (0.92, 0.84, 0.80)), pan=DP, koz=WIT, dk=V("antraciet"), goot=WIT, kap=("verf", WIT), schoor=2)),
    # ---- jaren zeventig ----
    (("Wolfsmelk", "Zwanebloem", "Bereklauw", "Egelskop", "Reigersbek", "Hondsdraf", "Dierenriem"), (1976, 1979), f_kruiden,
     dict(m=("steen_bruin", (1.08, 1.36, 1.37)), pan=DP, koz=WIT, dk="hout", hout=("groen", "groen", "groen", "navy", "zwart"), goot=ZINK, kap="hout", opb="hout", schoor=0)),
    (("Vogelwikke", "Havikskruid"), (1976, 1979), F_vogel,
     dict(m=("steen_bruin", (0.91, 0.81, 0.74)), pan=DP, koz=WIT, dk=V("bruin"), goot=DON, kap=("rabat", R("zwart")))),
    (("Distelvink", "Boomklever", "Braamsluiper", "Graspieper"), (1978, 1983), f_distel,
     dict(m=("steen_oud", (1.12, 1.17, 1.34)), pan=("pan_donker", (1.15, 1.08, 1.0)), koz=V("creme"), dk=V("groen"), hout=("wit", "creme", "wit", "navy"), goot=ZINK, kap="hout")),
    (("Marshof", "Melkweg", "Sterrenlaan", "Saturnushof", "Venushof", "Mercuriushof", "Jupiterhof"), (1974, 1977), F_mars,
     dict(m=("steen_geel", (0.96, 0.91, 0.77)), pan=DB, koz=WIT, kz2=WIT, dk=("groen", "bruin", "groen", "donkerrood", "navy"), per_huis=1, goot=WIT, schoor=0)),
    (("Sperwerlaan",), (1968, 1972), F_band,
     dict(m=("steen_licht", (0.91, 0.81, 0.79)), pan=DP, koz=V("zwart"), dk=V("zwart"), kader=V("zwart"), goot=V("antraciet"), kap=("rabat", R("wit")))),
    (("Merellaan", "Leeuweriklaan", "Kievitlaan"), (1968, 1971), F_m69,
     dict(m=("steen_oud", (1.26, 1.16, 1.21)), pan=DB, koz=WIT, dk=V("wit"), hout=("antraciet", "antraciet", "groen", "zwart", "antraciet"), per_huis=1, goot=WIT, kap=("rabat", R("antraciet")))),
    (("Planetenlaan", "Kometenlaan"), (1973, 1982), F_bung,
     dict(m=("stuc", (1.0, 1.0, 0.98)), pan=("pan_donker", (1.15, 1.1, 1.05)), koz=WIT, dk=V("navy"), goot=ZINK, kap=("verf", ZINK), kraam=("slaap", 2.2), kapz=2.7)),
    # ---- jaren zestig ----
    (("Prins Bernhardlaan",), (1963, 1963), F_b63,
     dict(m=("steen_geel", (0.90, 0.88, 0.88)), pan=("pan_oranje", (0.88, 0.88, 0.94)), koz=WIT, dk=V("groen"), goot=WIT, kap=("rabat", R("antraciet")))),
    (("Prins Bernhardlaan",), (1961, 1962), f_b62,
     dict(m=("steen_rood", (1.03, 0.97, 0.97)), pan=DP, koz=WIT, dk=V("wit"), goot=V("antraciet"), kap=("rabat", ("zwart", "zwart", "zwart", "antraciet")), kraam=("slaap", 2.6), laag3=1)),
    (("Prins Willem-Alexanderplantsoen",), (1964, 1968), f_wa,
     dict(m=("steen_geel", (0.93, 0.88, 0.79)), pan=DB, koz=WIT, dk=V("navy"), hout=("groen", "navy", "zwart", "groen"), per_huis=1, goot=WIT, kap=("rabat", R("wit")))),
    (("Patrijslaan",), (1964, 1969), F_patr,
     dict(m=("steen_geel", (0.73, 0.74, 0.83)), pan=DP, koz=WIT, dk=V("wit"), goot=V("antraciet"), kap=("rabat", ("groen", "bruin", "groen", "wit")), kraam=("slaap", 2.6), laag3=1)),
    (("Koningin Julianalaan",), (1962, 1964), F_twee57,
     dict(m=("steen_bruin", (0.95, 1.04, 1.08)), pan=DP, koz=WIT, dk=V("oranje"), goot=WIT)),
    (("Merellaan",), (1964, 1967), F_rij2,
     dict(m=("steen_licht", (0.80, 0.71, 0.68)), pan=DB, koz=WIT, dk=V("groen"), goot=WIT, latei=(1.1, 1.1, 1.08))),
    (("Valklaan", "Fazantlaan"), (1964, 1966), F_rij2,
     dict(m=("steen_geel", (0.73, 0.74, 0.79)), pan=DP, koz=WIT, dk=V("wit"), goot=WIT, latei=(1.1, 1.1, 1.08))),
    (("Nachtegaallaan",), (1964, 1970), F_rij2,
     dict(m=("steen_oud", (1.12, 1.34, 1.50)), pan=DP, koz=WIT, dk=V("bruin"), goot=WIT)),
    (("Gruttolaan",), (1964, 1970), F_b63,
     dict(m=("steen_oud", (1.20, 1.24, 1.32)), pan=DB, koz=WIT, dk=V("wit"), goot=WIT)),
    (("Spechtlaan",), (1963, 1972), F_spe65,
     dict(m=("steen_oud", (1.46, 1.34, 1.30)), pan=DP, koz=("zwart", "wit", "wit"), per_huis=1, dk=V("wit"), goot=WIT, kap=("rabat", R("antraciet")))),
    (("Kievitlaan",), (1965, 1967), F_kiev,
     dict(m=("steen_geel", (0.80, 0.83, 0.92)), pan=DB, koz=WIT, dk=V("navy"), goot=WIT, schoor=2)),
    (("Valklaan",), (1967, 1967), F_bung,
     dict(m=("steen_geel", (0.66, 0.67, 0.76)), pan=DB, koz=WIT, dk=V("groen"), goot=WIT)),
    (("Koningin Julianalaan", "Bantamlaan"), (1961, 1972), F_bung,
     dict(m=("steen_rood", (1.05, 1.02, 0.99)), pan=DP, koz=WIT, dk=V("groen"), goot=WIT, top=R("wit"))),
    (("Prins Bernhardlaan", "Prinses Marijkelaan", "Dierenriem", "Gruttolaan", "Valklaan"), (1964, 1975), F_rij2,
     dict(m=("steen_oud", (1.29, 1.24, 1.24)), pan=DP, koz=WIT, dk=("wit", "groen", "navy"), per_huis=1, goot=WIT, kap=("rabat", R("antraciet")))),
    # ---- jaren vijftig ----
    (("Koningin Julianalaan", "Emmalaan", "Prinses Beatrixlaan"), (1959, 1960), F_em59,
     dict(m=("steen_geel", (0.76, 0.75, 0.77)), pan=DP, koz=WIT, dk=V("wit"), goot=WIT, kap=("rabat", ("zwart", "flesgroen", "antraciet")), kraam=("slaap", 1.9), laag3=1)),
    (("Koningin Julianalaan",), (1955, 1958), F_twee57,
     dict(m=("steen_rood", (0.98, 1.02, 1.01)), pan=DP, koz=WIT, dk=V("navy"), goot=V("antraciet"), kap=("rabat", ("flesgroen", "zwart")), kraam=("slaap", 1.9), laag3=1)),
    (("Prinses Marijkelaan",), (1955, 1959), F_mar57,
     dict(m=("steen_oud", (1.03, 1.08, 1.15)), pan=DP, koz=WIT, dk=("bruin", "wit", "groen", "wit"), per_huis=1, goot=WIT, kap=("rabat", R("zwart")))),
    (("Prinses Irenelaan",), (1955, 1960), F_mar57,
     dict(m=("steen_rood", (1.11, 1.08, 1.06)), pan=DP, koz=WIT, dk=("zwart", "groen", "wit"), per_huis=1, goot=WIT)),
    (("Prinses Margrietlaan",), (1955, 1960), F_b63,
     dict(m=("steen_rood", (1.12, 1.32, 1.38)), pan=DP, koz=WIT, dk=V("zwart"), goot=WIT, pijp=1)),
    (("Willem de Zwijgerlaan",), (1955, 1962), F_b63,
     dict(m=("stuc", (0.95, 0.95, 0.96)), pan=DP, koz=WIT, dk=V("blauw"), goot=WIT)),
    (("Prinses Beatrixlaan",), (1955, 1958), F_b63,
     dict(m=("steen_rood", (1.07, 1.04, 1.03)), pan=DP, koz=WIT, dk=V("groen"), goot=WIT)),
    # ---- voor en vlak na de oorlog ----
    (("Molenweg",), (1928, 1937), F_ml31,
     dict(m=("steen_oud", (1.13, 1.18, 1.17)), pan=("pan_oranje", (0.64, 0.66, 0.82)), koz=WIT, dk=V("creme"), goot=V("groen"), kap=("rabat", R("wit")))),
    (("Molenweg",), (1920, 1927), F_oudlaag,
     dict(m=("steen_bruin", (1.05, 1.14, 0.99)), pan=("pan_oranje", (0.92, 0.90, 0.95)), koz=WIT, dk=V("groen"), goot=V("groen"), kap=("verf", WIT), kraam=("slaap3", 2.6), groot="stolp",
          mans=2.9, mk=[(0.5, 1.9, "slaap3")], kp=[(0.5, 1.6, 3.7, "slaap")])),
    (("Molenweg",), (1890, 1915), F_oudlaag,
     dict(m=("steen_oud", (1.09, 1.16, 1.17)), pan=("pan_oranje", (0.56, 0.58, 0.72)), koz=WIT, dk=V("donkerrood"), goot=V("donkerrood"), kap=("verf", WIT))),
    (("Tuinlaan",), (1920, 1940), F_oudlaag,
     dict(m=("steen_oud", (1.19, 1.11, 1.06)), pan=("pan_bruin", (0.55, 0.54, 0.55)), koz=WIT, dk=V("zwart"), goot=V("flesgroen"), kap=("verf", WIT), kraam=("slaap3", 2.6), scherm=1, groot="een",
          mans=2.85, mk=[(0.5, 2.3, "slaap3")], kp=[(0.45, 2.3, 3.65, "slaap3")])),
    (("Tuinlaan", "Dr. J.J.F. Steijlingweg", "Otto Doornenbalweg"), (1941, 1960), F_st48,
     dict(m=("steen_oud", (1.36, 1.24, 1.19)), pan=("pan_oranje", (0.72, 0.68, 0.80)), koz=WIT, dk=("oranje", "groen", "wit", "navy"), per_huis=1, goot=V("groen"), kap=("verf", WIT), kraam=("slaap3", 2.6))),
]
# fmt: on
