"""De losse huizen aan en rond de Dorpsweg: een regel per pand, met de laatste zes cijfers van het BAG-nummer.

Zo lees je een regel:  "659912": RV(steen, dak, koz=kozijnkleur, dk=deurkleur, goot=..., opties)
  ro, maat, zs      raam beneden: soort, (breedte, hoogte), hoogte vensterbank
  nb, dp            aantal vakken beneden en plek van de deur (0 links .. 1 rechts, None = geen deur aan de straat)
  rb, n2, m2        raam op de verdieping als de gevel twee lagen heeft: soort, aantal, maat
  rt, nt, mt, st    ramen in de topgevel: soort, aantal, maat, onderlinge afstand
  luik, plint, sier, band, scherm, top_hout, winkel, boog     luiken, plint, sierlijst, witte banden, ...
  luikh             deel van de raamhoogte dat de luiken bedekken (oude huizen: alleen de onderste ruiten)
  mans=2.8          mansardekap: het steile onderste dakvlak begint op deze hoogte; mk = dakkapellen daarin
  kp                dakkapellen op het schuine dak
  mk en kp: lijst van (plek, breedte, raamsoort) en (plek, breedte, hoogte onderkant, raamsoort).
            plek 0..1 = deel van de breedte; negatief = zoveel meter vanaf de muur met de buren
  bx, tx            vaste plekken voor de ramen beneden en in de topgevel, zelfde soort lijst als kp maar alleen de plek
  kt, minl          kozijnkleur in de topgevel; geveldelen smaller dan minl meter blijven leeg
  erk, ekoz         erker: (plek, breedte) en de kleur van het kozijn
  winkel            kleur van de band boven een winkelpui; soort = wat voor winkel (SOORTEN in winkel.py), wkoz = kleur van
                    de stijlen, pui = opties voor winkel.pui: zon (doek), licht (lampen boven de band), plint
  loggia            (van, tot) als deel van de breedte: witte pui over twee lagen met een balkon ertussen
  bloembak, luifel  bak onder de ramen in de topgevel; donkere band boven de ramen beneden (allebei een kleur)
  laag3=1           bovenste laag met planken bekleed; kpf=1: kp ook als de open data al een dakkapel heeft
  rc                ander recept uit recept.py; extra="naam": functie uit los.py die na de gevels nog iets toevoegt
  dr                dakramen aan de voorkant: lijst van (deel van de breedte van links, deel van de hoogte van het dakvlak)
  vast=1            het recept is compleet: geen ramen of deuren erbij verzinnen; tuinmuur=1: laag donker muurtje langs de stoep
  straat=0          de voorkant niet naar de Dorpsweg draaien; voor=(x, y): vaste richting van de voorkant
Soorten ramen: zie lagen.json, en r3x4 of d3x4 voor kleine ruiten (breed x hoog, d = donker raamhout), tee = T-raam.
Kleuren: KL in recept.py (V(naam) = verf, R(naam) = planken). De grote rieten boerderijen staan in boerderij.py.
"""

from stijl import *

# fmt: off
S1 = ("steen_rood", (1.11, 1.02, 0.95))     # rood
S2 = ("steen_oud", (1.29, 1.13, 1.08))      # bruinrood
S3 = ("steen_geel", (0.76, 0.74, 0.77))     # geelbruin
S4 = ("steen_licht", (0.82, 0.69, 0.61))    # licht oranjerood
ST = ("stuc", (1.12, 1.12, 1.10))           # wit gepleisterd
DP = ("pan_donker", (1.05, 1.02, 1.00))     # donkergrijs
DB = ("pan_bruin", (0.58, 0.56, 0.56))      # donkerbruin
MOS = ("pan_donker", (1.80, 1.95, 0.60))    # donker met mos
OR = ("pan_oranje", (0.80, 0.76, 0.82))     # oranjerood, verweerd
OR2 = ("pan_oranje", (0.98, 0.92, 0.94))    # oranjerood
RT = ("riet", (1.55, 1.55, 1.60))
Z_ = V("zwart")
A_ = V("antraciet")
def RV(m, pan, koz=WIT, dk="zwart", goot=WIT, **k):
    return dict(m=m, pan=pan, koz=koz, dk=V(dk) if isinstance(dk, str) else dk, goot=goot, **k)
def kw(c=WIT, r="slaap3", b=2.6):           # bekleding en raam van de dakkapellen
    return dict(kap=("verf", c), kraam=(r, b))
NAVY = V("navy")
LOS = {
    # ---- noordkant, van west naar oost ----
    "659465": RV(S1, DP, nt=3, rt="slaap", st=1.9, mt=(1.1, 1.15), ro="slaap3", maat=(2.3, 1.5), nb=3, plint=A_),
    "659466": RV(S3, DB, ro="smalr", maat=(2.0, 1.35), luik=R("donkerrood"), dp=0.9, nt=1),
    "670653": RV(S2, DP, mans=2.75, mk=[(0.5, 1.6, "slaap")], ro="een", maat=(1.5, 1.5), scherm=VF(0.05, 0.055, 0.06), **kw()),
    "670652": RV(S2, DP, mans=2.75, mk=[(0.5, 1.6, "slaap")], ro="een", maat=(1.5, 1.5), scherm=VF(0.05, 0.055, 0.06), **kw()),
    "659468": RV(S1, DB, mans=2.75, mk=[(-0.9, 1.3, "slaap")], ro="stolp", maat=(1.35, 1.5), luik=R("flesgroen"), dk="flesgroen", **kw(V("grijs"), "slaap", 1.5)),
    "659469": RV(S1, DB, mans=2.75, mk=[(-0.9, 1.3, "slaap")], ro="stolp", maat=(1.35, 1.5), luik=R("flesgroen"), dk="flesgroen", **kw(V("grijs"), "slaap", 1.5)),
    "659471": RV(ST, DP, goot=Z_, plint=Z_, mans=2.9, mk=[(0.5, 1.3, "slaap")], ro="roede", nt=2, rt="slaap", **kw()),
    "659472": RV(ST, DP, goot=Z_, plint=Z_, mans=2.9, mk=[(0.5, 1.3, "slaap")], ro="roede", nt=2, rt="slaap", **kw()),
    "659921": RV(S2, DP, ro="stolp"),
    "678307": RV(("stuc", (1.05, 1.03, 0.98)), ("pan_bruin", (0.95, 0.92, 0.85)), luik=R("teal"), ro="roede", maat=(1.0, 1.5), nb=5, dp=None, sier=WIT, golf=False, nt=1),
    "659919": RV(S2, DB, ro="smalr", maat=(1.9, 1.3)),
    "659915": RV(S2, DP, ro="slaap3", maat=(2.0, 1.4)),
    "660133": RV(ST, DP, ro="smalr", maat=(1.9, 1.45), **kw()),
    "677946": RV(ST, DP, ro="smalr", maat=(1.9, 1.45), **kw()),
    "659911": RV(("steen_licht", (0.93, 0.69, 0.58)), DP, ro="slaap3", maat=(2.1, 1.45), dk="bruin", nt=1, rt="slaap3", mt=(1.9, 1.25), **kw()),
    "659912": RV(S1, DP, mans=2.9, mk=[(0.5, 1.6, "slaap")], ro="stolp", maat=(1.7, 1.55), nt=1, rt="slaap3", mt=(2.2, 1.2), plint=A_, nb=3, dp=0.75, **kw()),
    "660490": RV(S2, DP, ro="schuif", maat=(1.05, 2.05), zs=0.75, m2=(1.05, 1.9), band=(0.7, 1.6, 2.75, 3.3, 4.2, 5.2), dk="flesgroen", n2=2, nb=3),
    "659914": RV(S2, DP, ro="schuif", maat=(1.05, 2.05), zs=0.75, m2=(1.05, 1.9), band=(0.7, 1.6, 2.75, 3.3, 4.2, 5.2), dk="flesgroen", n2=2, nb=3),
    "660134": RV(("steen_oud", (0.88, 0.89, 0.85)), DP, ro="smalr", maat=(2.0, 1.4), **kw()),
    "729253": RV(S2, DP, ro="een", maat=(1.6, 1.6), koz=A_),
    "659910": RV(S3, DB, soort="kleding", winkel=NAVY, wkoz=NAVY, rb="smalr", n2=5, m2=(1.85, 1.45), koz=V("creme"), z2=3.5),
    "659902": RV(ST, DP, goot=Z_, top_hout=R("zwart"), th=2.1, ro="roede", maat=(1.35, 1.6), nb=4, dp=None, nt=1, rt="slaap3", mt=(1.9, 1.2), mans=3.0),
    "659903": RV(S2, OR, ro="stolp"),
    "659535": RV(("steen_bruin", (0.91, 0.84, 0.72)), OR, ro="stolp", luik=R("flesgroen"), dk="flesgroen"),
    "x40": RV(S1, DP, koz=V("creme"), nt=2, rt="roede"),
    "660491": RV(S2, OR, mans=3.1, ro="schuif", maat=(1.1, 1.95), sier=WIT, golf=False, nt=1, rt="slaap3", mt=(1.9, 1.3), dk="flesgroen", band=(0.9, 2.0, 3.0)),
    "659532": RV(S1, DB, ro="slaap3", maat=(1.9, 1.4)),
    "659533": RV(S1, DB, ro="slaap3", maat=(1.9, 1.4)),
    "659530": RV(S2, DB, ro="smalr", maat=(1.7, 1.35)),
    "681824": RV(S1, DB, mans=2.7, ro="smalr", maat=(1.7, 1.35), luik=R("donkerrood"), **kw(WIT, "slaap", 1.6)),
    "659531": RV(S1, DB, mans=2.7, mk=[(-0.1, 1.5, "slaap")], ro="smalr", maat=(1.7, 1.35), luik=R("donkerrood"), **kw(WIT, "slaap", 1.6)),
    "678628": RV(ST, DP, koz=A_, ro="een", maat=(1.1, 1.4), nb=4, dp=0.6, nt=2, rt="slaap", mt=(0.8, 0.9), st=1.6, straat=0),
    "666395": RV(ST, DP, koz=A_, ro="een", maat=(1.1, 1.4), straat=0),
    "675417": RV(ST, DP, koz=A_, ro="een", maat=(1.2, 1.5), nt=2, rt="een2"),
    "660482": RV(S2, DP, ro="stolp", **kw(A_)),
    "659524": RV(S2, DP, ro="stolp", **kw(A_)),
    "729228": RV(("steen_licht", (0.95, 0.71, 0.58)), DP, ro="slaap3", maat=(1.7, 1.45), **kw()),
    "729229": RV(("steen_licht", (0.95, 0.71, 0.58)), DP, ro="slaap3", maat=(1.7, 1.45), **kw()),
    "659521": RV(("steen_bruin", (1.03, 1.03, 0.95)), OR2, ro="roede", dk="flesgroen", sier=WIT, golf=False, plint=A_),
    "680210": RV(S2, OR2, mans=2.75, ro="smalr", maat=(1.7, 1.5), dk="bruin", **kw()),
    "659523": RV(S2, OR2, mans=2.75, mk=[(-1.0, 1.7, "slaap")], ro="smalr", maat=(1.7, 1.5), dk="bruin", **kw()),
    "660099": RV(S1, DP, ro="een", maat=(2.0, 1.5)),
    "670956": RV(S2, DB, mans=2.9, sier=V("creme"), ro="schuif", luik=R("zwart"), nt=1, rt="slaap3", mt=(1.8, 1.2)),
    "677930": RV(S2, DB, mans=2.9, sier=V("creme"), ro="schuif", luik=R("zwart"), nt=1, rt="slaap3", mt=(1.8, 1.2)),
    "680978": RV(("rabat", R("zwart")), DP, mans=2.6, mk=[(0.5, 1.3, "slaap")], ro="slaap", maat=(1.3, 1.2), **kw()),
    "659520": RV(ST, DB, ro="slaap3", maat=(2.1, 1.45), sier=WIT, golf=False, nt=1, rt="slaap3", mt=(2.1, 1.35)),
    "659517": RV(("steen_bruin", (0.98, 0.98, 0.90)), DB, sier=WIT, golf=False, ro="slaap3", maat=(1.9, 1.4)),
    "659519": RV(("steen_bruin", (0.98, 0.98, 0.90)), DB, sier=WIT, golf=False, ro="slaap3", maat=(1.9, 1.4)),
    "659494": RV(ST, DB, ro="roede", maat=(1.5, 1.6), **kw(A_, "slaap", 1.6)),
    "659495": RV(ST, DB, ro="roede", maat=(1.5, 1.6)),
    "659485": RV(("steen_geel", (0.72, 0.70, 0.72)), DP, ro="smalr", maat=(2.0, 1.4), rb="smalr", m2=(1.7, 1.2), n2=2),
    "659486": RV(("steen_geel", (0.72, 0.70, 0.72)), DP, ro="smalr", maat=(2.0, 1.4), rb="smalr", m2=(1.7, 1.2), n2=2),
    "659484": RV(ST, DP, goot=Z_, ro="roede"),
    "664959": RV(S1, OR, ro="smalr"),
    "659479": RV(("stuc", (0.98, 0.98, 1.02)), DP, goot=Z_, ro="roede", maat=(0.95, 1.6), nb=4, dp=None, nt=2, rt="roede", mt=(0.85, 1.3), st=2.1),
    "659475": RV(S1, OR, ro="smalr"),
    "664978": RV(("steen_bruin", (0.66, 0.72, 0.68)), OR2, goot=V("groen"), ro="een", maat=(1.0, 1.75), bx=[0.15], dp=None, erk=(0.66, 2.7), rt="een2", nt=3, mt=(0.62, 1.15), st=0.95, bloembak=V("groen"), straat=0),
    "657595": RV(("steen_oud", (0.98, 1.00, 1.00)), OR2, rc=F_ml31, goot=V("groen"), dk="wit", plank=R("wit"), bkoz=A_, ekoz=A_, **kw(R("wit"))),
    "662343": RV(("steen_oud", (0.98, 1.00, 1.00)), OR2, rc=F_ml31, goot=V("groen"), dk="wit", plank=R("wit"), bkoz=A_, ekoz=WIT, **kw(R("wit"))),
    # ---- zuidkant, van west naar oost ----
    "660362": RV(S1, OR, koz=CREME, sier=CREME, luik=R("zwart"), ro="stolp", maat=(1.25, 1.6), nt=2, rt="slaap", mt=(1.0, 1.35), dp=None, nb=3, goot=CREME),
    "660361": RV(S1, OR, ro="stolp"),
    "662299": RV(S1, OR, ro="stolp"),
    "671929": RV(S1, OR, koz=CREME, luik=R("zwart"), goot=CREME),
    "677906": RV(S1, OR, ro="stolp", nt=2, rt="slaap", mt=(1.0, 1.2)),
    "677905": RV(("rabat", R("zwart")), DP, sier=WIT, golf=False, schuurdeur=VF(0.055, 0.065, 0.085)),
    "675418": RV(S4, MOS, koz=CREME, ro="een", maat=(2.5, 1.5), nb=2, dp=0.6, goot=A_, luifel=Z_, kp=[(0.40, 1.4, 4.0, "slaap")], **kw(V("grijs"), "slaap", 1.5)),
    "682796": RV(S4, MOS, koz=CREME, ro="een2", maat=(1.6, 1.45), nb=1, dp=None, goot=A_, luifel=Z_, kp=[(-1.3, 1.4, 4.0, "slaap")], nt=1, rt="slaap", mt=(1.2, 1.1), **kw(V("grijs"), "slaap", 1.5)),
    "664985": RV(("steen_geel", (0.98, 0.89, 0.77)), ("pan_oranje", (0.42, 0.36, 0.42)), ro="slaap3", maat=(2.6, 1.45), plint=VF(0.14, 0.06, 0.045), ph=0.8, dp=None, nb=1, nt=1, rt="klein", mt=(0.9, 1.0), goot=V("donkerrood")),
    "677556": RV(("steen_geel", (0.98, 0.89, 0.77)), ("pan_oranje", (0.42, 0.36, 0.42)), ro="slaap3", maat=(2.2, 1.4), straat=0),
    "724889": RV(ST, DP, koz=Z_, ro="een", straat=0, **kw()),
    "662305": RV(ST, DP, koz=Z_, ro="een", maat=(1.5, 1.4), kp=[(0.5, 1.8, 3.4, "een2")], **kw(A_)),
    "657748": RV(ST, MOS, koz=NAVY, ro="schuif", dk="wit", goot=NAVY, plint=NAVY, ph=0.25, kp=[(0.5, 1.3, 3.4, "slaap")], **kw(NAVY, "slaap", 1.5)),
    "657749": RV(ST, MOS, koz=NAVY, ro="schuif", dk="wit", goot=NAVY, plint=NAVY, ph=0.25, kp=[(0.5, 1.3, 3.4, "slaap")], **kw(NAVY, "slaap", 1.5)),
    "681013": RV(ST, MOS, koz=NAVY, ro="schuif", dk="wit", goot=NAVY, plint=NAVY, ph=0.25, **kw(NAVY, "slaap", 1.5)),
    "664986": RV(S2, DP, ro="een", maat=(1.7, 1.5), goot=NAVY, nt=1, rt="slaap", mt=(1.3, 1.3)),
    "660341": RV(ST, DB, ro="een", maat=(1.6, 1.7), nt=1, rt="slaap", mt=(1.4, 1.2), dk="bruin"),
    "682187": RV(("beton", (0.95, 0.95, 1.0)), DB, koz=V("groen"), soort="kapper", winkel=V("wit"), wkoz=WIT, rb="smalr", m2=(1.7, 1.1), goot=V("groen"), **kw(V("groen"), "slaap3", 3.0)),
    "660334": RV(S1, DB, ro="een", maat=(1.6, 1.35), luik=R("zwart"), sier=Z_, golf=False, dp=None, nb=3, nt=0),
    "664984": RV(ST, DB, ro="een", maat=(1.6, 1.7), nt=1, rt="slaap", mt=(1.4, 1.2), dk="bruin", plint=VF(0.16, 0.07, 0.05), ph=0.7),
    "677909": RV(S2, DP, ro="klein", maat=(0.9, 0.95), zs=1.2, dk="flesgroen"),
    "671937": RV(S2, RT, sier=WIT, boog=1, ro="tee", dk="flesgroen", straat=0),
    "677908": RV(S2, RT, sier=WIT, boog=1, ro="tee", dk="flesgroen"),
    "662313": RV(S2, DB, sier=WIT, boog=1, ro="schuif", maat=(1.1, 1.75), luik=R("zwart"), dp=None, nb=4, dk="flesgroen"),
    "662315": RV(S1, DB, mans=2.8, mk=[(0.5, 2.7, "slaap3")], ro="slaap3", maat=(2.5, 1.5), dk="groen", **kw()),
    "662314": RV(S1, DB, mans=2.8, mk=[(0.5, 2.7, "slaap3")], ro="slaap3", maat=(2.5, 1.5), dk="groen", **kw()),
    "675423": RV(S1, MOS, ro="slaap3", maat=(2.1, 1.45), dk="flesgroen", **kw()),
    "679766": RV(S1, MOS, ro="slaap3", maat=(2.1, 1.45), dk="flesgroen", **kw()),
    "662316": RV(("rabat", R("zwart")), OR2, koz=CREME, ro="pui3", maat=(1.7, 2.0), zs=0.12, dk=V("creme"), dn="deurglas", straat=0),
    "671292": RV(S2, DP, ro="smalr"),
    "675422": RV(S1, OR2, mans=2.8, koz=CREME, ro="een", maat=(2.6, 1.6), dk="flesgroen", dp=0.05, nt=2, rt="slaap", mt=(0.9, 1.1), st=1.4, mk=[(-1.0, 1.9, "slaap")], kap=S1, kraam=("slaap", 1.6)),
    "675421": RV(S1, OR2, mans=2.8, koz=CREME, ro="slaap3", maat=(1.9, 1.5), luik=R("zwart"), dk="flesgroen", dp=0.9, nt=2, rt="slaap", mt=(0.9, 1.1), st=1.4, mk=[(-1.0, 1.9, "slaap")], kap=S1, kraam=("slaap", 1.6)),
    "666392": RV(S2, DP, ro="smalr", straat=0),
    "660301": RV(S1, OR2, mans=2.9, koz=CREME, goot=Z_, ro="stolp", maat=(2.1, 1.6), nt=2, rt="slaap", mt=(0.9, 1.15), st=1.6, dp=None, nb=1),
    "673015": RV(S1, DP, ro="slaap3", maat=(2.1, 1.45), straat=0),
    "664981": RV(S1, DP, ro="slaap3", maat=(2.1, 1.45), straat=0),
    "660160": RV(S1, DP, ro="slaap3", maat=(2.1, 1.45)),
    "682350": RV(S1, DP, ro="een", maat=(2.6, 1.6), rb="smalr", m2=(2.3, 1.3), n2=2, nb=3, dp=0.9),
    "664980": RV(("steen_bruin", (0.62, 0.62, 0.67)), ("pan_donker", (0.85, 0.85, 0.85)), koz=A_, ro="stolp", maat=(1.05, 1.6), bb=1.75, boog=1, kp=[(0.17, 1.3, 3.9, "slaap"), (0.83, 1.3, 3.9, "slaap")], **kw(WIT, "slaap", 1.5)),
    "660161": RV(S2, DB, soort="slager", pui=dict(zon=True), winkel=A_, rb="smalr", m2=(1.9, 1.3)),
    "657611": RV(("stuc", (1.05, 1.03, 0.98)), DP, koz=CREME, kt=A_, goot=Z_, plint=V("blauw"), ph=0.5, ro="schuif", maat=(1.25, 1.85), dp=None, bx=[-2.45], rt="een2", mt=(0.95, 1.05), tx=[-1.1]),
    "662322": RV(("stuc", (1.05, 1.03, 0.98)), DP, koz=CREME, kt=A_, goot=Z_, plint=V("blauw"), ph=0.5, ro="schuif", maat=(1.25, 1.85), dp=None, bx=[-2.45], rt="een2", mt=(0.95, 1.05), tx=[-1.1]),
    "661377": RV(ST, OR, koz=A_, goot=Z_, ro="slaap", straat=0),
    "661376": RV(S2, DB, soort="bloemist", winkel=V("bruin"), top_hout=R("bruin"), rb="smalr", m2=(2.2, 1.2), n2=2, straat=0),
    "660299": RV(ST, DB, soort="bakker", pui=dict(zon=True, licht=V("zwart")), winkel=V("groen"), rb="slaap", m2=(1.35, 1.3), n2=2, tx=[0.26, 0.70], rt="slaap", mt=(1.25, 1.25), luik=R("zwart"), laag3=1, **kw()),
    "671514": RV(S1, DB, soort="boeken", pui=dict(licht=V("navy")), winkel=WIT, rb="slaap", m2=(1.35, 1.3), n2=2, laag3=1, **kw()),
    "671515": RV(S3, DB, soort="eetzaak", winkel=V("grijs"), rb="smalr", m2=(1.5, 1.4), n2=2),
    "660141": RV(S1, OR2, soort="kantoor", winkel=V("donkerrood"), rb="slaap3", m2=(2.0, 1.3)),
    "675424": RV(("steen_geel", (0.76, 0.71, 0.61)), ("pan_oranje", (0.44, 0.50, 0.62)), ro="roede", maat=(1.9, 1.45), dk="flesgroen", kp=[(-0.9, 1.8, 3.7, "slaap3")], **kw(WIT, "slaap", 1.3)),
    "662324": RV(("steen_geel", (0.76, 0.71, 0.61)), ("pan_oranje", (0.44, 0.50, 0.62)), ro="roede", maat=(1.9, 1.45), dk="flesgroen", kp=[(-0.9, 1.8, 3.7, "slaap3")], **kw(WIT, "slaap", 1.3)),
    "729284": RV(("steen_licht", (0.74, 0.81, 0.77)), ("pan_donker", (0.62, 0.62, 0.66)), koz=CREME, goot=CREME, ro="stolp", luik=R("zwart"), nb=5, maat=(1.05, 1.6), kader=CREME, kp=[(0.28, 1.2, 3.6, "slaap"), (0.5, 1.2, 3.6, "slaap"), (0.72, 1.2, 3.6, "slaap")], schoor=2, **kw(CREME, "slaap", 1.3)),
    "674856": RV(S1, DP, ro="stolp", straat=0),
    "662292": RV(("steen_geel", (0.80, 0.75, 0.65)), DB, koz=A_, ro="een", maat=(1.9, 1.5), rb="smalr", nt=1, rt="een2", mt=(1.6, 1.2), nb=2, dp=None),
    "674853": RV(("steen_licht", (0.68, 0.59, 0.54)), ("pan_oranje", (0.62, 0.62, 0.68)), ro="een", maat=(2.7, 1.5), rb="slaap", m2=(1.5, 1.3), n2=2, nb=2, dp=0.1, **kw(V("grijs"))),
    "661334": RV(("steen_rood", (0.95, 0.88, 0.80)), DB, ro="slaap3", maat=(2.3, 1.45), dp=None, bx=[0.34, 0.86], rb="slaap3", m2=(2.3, 1.35), n2=2, top_hout=R("bruin")),
    "661333": RV(("steen_rood", (0.95, 0.88, 0.80)), DB, soort="kapper", winkel=WIT, rb="slaap3", m2=(2.2, 1.3), loggia=(0.10, 0.94), kp=[(0.26, 3.2, 6.55, "slaap3")], **kw(WIT, "slaap3", 1.6)),
    "661326": RV(ST, OR2, koz=Z_, soort="eetzaak", pui=dict(zon=True), winkel=Z_, wkoz=Z_, straat=0),
    "661328": RV(S1, ("pan_bruin", (0.60, 0.68, 0.46)), mans=2.75, mk=[(-0.9, 1.8, "slaap3")], ro="slaap3", maat=(1.9, 1.4), **kw(WIT, "slaap3", 2.6)),
    "661327": RV(S1, ("pan_bruin", (0.60, 0.68, 0.46)), mans=2.75, mk=[(-0.9, 1.8, "slaap3")], ro="slaap3", maat=(1.9, 1.4), **kw(WIT, "slaap3", 2.6)),
    "661319": RV(ST, MOS, koz=Z_, goot=A_, mans=2.75, mk=[(0.5, 3.2, "slaap3")], ro="een", maat=(1.4, 1.5), luik=R("zwart"), kap=("rabat", R("bruin")), kraam=("slaap", 2.0)),
    "662284": RV(ST, MOS, koz=Z_, goot=A_, mans=2.75, mk=[(0.5, 3.2, "slaap3")], ro="een", maat=(1.4, 1.5), luik=R("zwart"), kap=("rabat", R("bruin")), kraam=("slaap", 2.0)),
    "661321": RV(("steen_licht", (0.86, 0.74, 0.62)), ("pan_donker", (1.3, 1.4, 1.2)), koz=CREME, goot=CREME, ro="een", maat=(2.6, 1.45), rb="slaap", m2=(1.5, 1.3), n2=2, nb=2),
    "661320": RV(("steen_licht", (0.86, 0.74, 0.62)), ("pan_donker", (1.3, 1.4, 1.2)), koz=CREME, goot=CREME, ro="roede", luik=R("zwart"), rb="slaap", m2=(1.1, 1.0), n2=2),
    "663666": RV(S1, OR, ro="klein", dk="flesgroen"),
    "674727": RV(S1, OR, ro="klein"),
    "728050": RV(("steen_bruin", (0.76, 0.79, 0.77)), DP, ro="roede", luik=R("groen"), nt=2, rt="slaap", mt=(1.0, 1.25), sier=WIT, golf=False, nb=2, dp=None),
    "661316": RV(("steen_bruin", (0.76, 0.79, 0.77)), DP, ro="roede", luik=R("groen"), nt=2, rt="slaap", mt=(1.0, 1.25), sier=WIT, golf=False, nb=2, dp=None),
    "682033": RV(S2, ("pan_bruin", (1.40, 1.36, 1.35)), ro="slaap3", maat=(2.2, 1.6), kp=[(0.5, 6.2, 4.5, "slaap3")], kap=("rabat", R("zwart")), kraam=("slaap3", 1.9)),
    "661315": RV(S2, ("pan_bruin", (1.40, 1.36, 1.35)), ro="slaap3", maat=(2.2, 1.6), kp=[(0.5, 6.2, 4.5, "slaap3")], kap=("rabat", R("zwart")), kraam=("slaap3", 1.9)),
    "661314": RV(S2, ("pan_bruin", (0.95, 0.80, 0.78)), ro="slaap3", maat=(2.0, 1.5), **kw(WIT, "slaap", 1.6)),
    "676634": RV(S1, RT, ro="r3x4", maat=(1.0, 1.7), zs=0.78, nb=3, dp=0.4, luik=R("zwart"), luikh=0.66, dk="flesgroen", plint=Z_, ph=0.55),
    "676633": RV(S1, RT, ro="r3x4", maat=(1.0, 1.72), zs=0.78, nb=4, dp=None, luik=R("zwart"), luikh=0.66, dk="flesgroen", plint=Z_, ph=0.55, vast=1),
    "661308": RV(("steen_licht", (0.80, 0.68, 0.55)), ("pan_donker", (1.30, 1.45, 1.05)), ro="klein", minl=2.5, dp=None, sier=V("zink"), golf=False, goot=V("zink"), voor=(0.235, 0.972), extra="kapelpoort", nb=2),
    "662964": RV(S2, DP, ro="stolp", sier=WIT, golf=False, straat=0),
    "660383": RV(S2, DP, ro="stolp", sier=WIT, golf=False),
    "675006": RV(S1, RT, ro="r4x4", maat=(1.3, 1.5), luik=R("zwart"), plint=Z_, ph=0.5, dk="flesgroen", bb=2.6, nt=1, rt="r4x3", mt=(1.05, 1.0), schoor=2),
    "660384": RV(S1, RT, ro="r4x4", maat=(1.3, 1.5), luik=R("zwart"), plint=Z_, ph=0.5, dk="flesgroen", bb=2.6, nt=1, rt="r4x3", mt=(1.05, 1.0), schoor=2),
    "660386": RV(S2, OR, ro="stolp", luik=R("groen")),
    "660385": RV(S2, OR, ro="stolp"),
    "660382": RV(S2, OR, ro="stolp", luik=R("groen")),
    "660381": RV(S2, OR, ro="stolp", straat=0),
    "682583": RV(S2, OR, ro="roede", luik=R("groen"), dk="flesgroen"),
    "672823": RV(S1, RT, ro="r3x4", maat=(1.1, 1.5), luik=R("groen"), plint=Z_, dk="flesgroen", rt="r3x3"),
    "658708": RV(S1, RT, ro="r3x4", maat=(1.1, 1.5), luik=R("groen"), plint=Z_, dk="flesgroen", rt="r3x3"),
    "660380": RV(S1, RT, ro="r3x4", maat=(1.1, 1.5), luik=R("groen"), plint=Z_, dk="flesgroen", rt="r3x3"),
    "660378": RV(S2, OR, ro="stolp", straat=0),
    # ---- oude boerderijen en grote huizen, soort en dak afgelezen van de open luchtfoto ----
    "662255": RV(S2, OR, ro="stolp", maat=(1.1, 1.5), nb=4, luik=R("groen"), plint=Z_, dk="flesgroen", nt=2, rt="slaap", mt=(0.9, 1.1), straat=0),
    "674479": RV(S2, ("pan_donker", (0.92, 0.94, 0.88)), ro="roede", maat=(1.2, 1.4), nb=4, luik=R("groen"), plint=Z_, dk="flesgroen", nt=2, rt="roede", mt=(0.95, 1.2), straat=0),
    "728844": RV(ST, DP, koz=A_, goot=V("grijs"), ro="een2", maat=(1.9, 1.7), dk="antraciet", rb="een", m2=(1.6, 1.4), straat=0, schoor=0),
    "660342": RV(ST, ("pan_donker", (1.35, 1.40, 1.48)), ro="een2", maat=(1.2, 1.9), nb=3, dp=0.5, dk="flesgroen", rb="een2", m2=(1.1, 1.6), sier=WIT, plint=A_),
    "660348": RV(S1, DP, ro="schuif", maat=(1.15, 1.75), nb=5, dp=0.5, luik=R("groen"), plint=A_, dk="flesgroen", rb="schuif", m2=(1.0, 1.4), nt=1, rt="slaap", mt=(1.1, 1.2)),
    "661318": RV(S2, OR, ro="stolp", maat=(1.25, 1.65), nb=3, dp=0.5, luik=R("groen"), plint=A_, dk="flesgroen", rb="slaap", m2=(1.1, 1.3), nt=2, rt="slaap", mt=(1.0, 1.25)),
    "744282": RV(S2, OR, ro="slaap3", maat=(2.0, 1.35), dk="groen", rb="slaap", m2=(1.2, 1.2), straat=0),
    # ---- elders in het dorp ----
    "664983": RV(("rabat", R("babyblauw")), OR2, dk="zwart", goot=V("grijs"), rc=F_houthuis, voor=(0.32, 0.95), schoor=2, vast=1),
    "660310": RV(("steen_geel", (0.72, 0.80, 0.98)), DP, dk="wit", ro="smalr", maat=(2.0, 1.4), nt=1, rt="slaap", mt=(1.7, 1.2), voor=(0.32, 0.95), schoor=2),
    "659444": RV(("steen_geel", (0.78, 0.72, 0.52)), ("pan_donker", (0.95, 0.98, 1.04)), dk="wit", goot=CREME, rc=F_bung77, straat=0, schoor=0, vast=1, tuinmuur=1, dr=[(0.46, 0.62), (0.64, 0.62), (0.72, 0.62)]),
}
# fmt: on
