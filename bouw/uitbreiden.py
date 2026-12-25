"""Open data van een extra strook ophalen en bij bronnen/open_data.json.gz zetten.

python bouw/uitbreiden.py 139760 462440 139940 463720      west, zuid, oost, noord in RD

Haalt BGT, TOP10NL, percelen en het wegenbestand op bij PDOK, de daken bij 3D BAG en de luchtfoto bij Beeldmateriaal
Nederland. Wat er al staat, blijft zoals het is: alleen wat nog ontbreekt komt erbij. Schuif daarna X0..Y1 in basis.py op
en bouw de wereld opnieuw. Er gaat niets over bewoners mee, ook geen huisnummers.
"""

import gzip
import json
import sys
import urllib.parse
import urllib.request

import shapely
from paden import *
from shapely.geometry import box, shape
from shapely.strtree import STRtree

OX, OY = 141150, 463360  # nulpunt van het dorp
RD = "http://www.opengis.net/def/crs/EPSG/0/28992"
BGT = "https://api.pdok.nl/lv/bgt/ogc/v1/collections/"
TOP = "https://api.pdok.nl/brt/top10nl/ogc/v1/collections/"
BAG3D = "https://api.3dbag.nl/collections/pand/items"
# per laag de eigenschappen die de bouwer gebruikt, in de volgorde van het bestand
VELD = dict(
    bgt=dict(
        wegdeel=("functie", "fysiek_voorkomen", "plus_fysiek_voorkomen", "relatieve_hoogteligging"),
        ondersteunendwegdeel=("functie", "fysiek_voorkomen", "plus_fysiek_voorkomen"),
        waterdeel=("type", None),
        ondersteunendwaterdeel=("type",),
        begroeidterreindeel=("fysiek_voorkomen", "plus_fysiek_voorkomen"),
        onbegroeidterreindeel=("fysiek_voorkomen", "plus_fysiek_voorkomen"),
        overbruggingsdeel=("type_overbruggingsdeel", "relatieve_hoogteligging"),
        overigbouwwerk=("type", "plus_type"),
        vegetatieobject_punt=("plus_type",),
        vegetatieobject_vlak=("plus_type",),
        vegetatieobject_lijn=("plus_type",),
        scheiding_lijn=("type", "plus_type"),
        scheiding_vlak=("type", "plus_type"),
        paal=("plus_type",),
        kast=("plus_type",),
        bak=("plus_type",),
        straatmeubilair=("plus_type",),
        gebouwinstallatie=("plus_type",),
    ),
    top=dict(
        gebouw_vlak=("typegebouw", None, None, None),
        terrein_vlak=("typelandgebruik",),
        inrichtingselement_punt=("typeinrichtingselement", None),
        inrichtingselement_lijn=("typeinrichtingselement", None),
        waterdeel_vlak=("typewater", None),
        waterdeel_lijn=("typewater", "breedteklasse"),
    ),
)


def haal(u):
    with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "kaartbouwer"}), timeout=60) as r:
        return r.read()


def lees(u):
    """alle bladzijden van een OGC-laag"""
    while u:
        d = json.loads(haal(u))
        yield from d.get("features", [])
        u = next((l["href"] for l in d.get("links", []) if l["rel"] == "next"), None)


def cm(c):
    if isinstance(c[0], (int, float)):
        return [round((c[0] - OX) * 100), round((c[1] - OY) * 100)]
    return [cm(x) for x in c]


def vorm(t, c):
    return shapely.make_valid(shape(dict(type=t, coordinates=c)))


def nieuw(oud, erbij, had):
    """alleen wat nog niet in de lijst staat en vooral buiten het vak ligt dat er al was; elk stuk is [..., soort, coordinaten]"""
    G = [vorm(x[-2], x[-1]) for x in oud]
    boom = STRtree(G) if G else None
    uit = []
    for x in erbij:
        g = vorm(x[-2], x[-1])
        dubbel = had.contains(g.centroid)
        for i in boom.query(g.buffer(30)) if boom and not dubbel else ():
            h = G[i]
            if g.area > 0:
                dubbel = g.intersection(h).area > 0.5 * g.area
            elif g.length > 0:
                dubbel = g.intersection(h.buffer(40)).length > 0.8 * g.length
            else:
                dubbel = g.distance(h) < 60
            if dubbel:
                break
        if not dubbel:
            uit.append(x)
    return uit


def laag(basis, naam, velden, vak):
    q = urllib.parse.urlencode({"f": "json", "limit": 1000, "crs": RD, "bbox-crs": RD, "bbox": ",".join(map(str, vak))})
    uit, gezien = [], set()
    for f in lees(basis + naam + "/items?" + q):
        p = f["properties"]
        # de BGT geeft ook de geschiedenis mee
        if p.get("eind_registratie") or p.get("termination_date") or p.get("objecteindtijd"):
            continue
        if p.get("status") not in (None, "bestaand", "in gebruik"):
            continue
        g = f["geometry"]
        k = json.dumps(g["coordinates"])
        if k in gezien:
            continue
        gezien.add(k)
        uit.append([[p.get(v) if v else None for v in velden], g["type"], cm(g["coordinates"])])
    return uit


def wfs(u, soort, vak):
    q = dict(service="WFS", version="2.0.0", request="GetFeature", typeNames=soort, outputFormat="application/json")
    q.update(srsName="EPSG:28992", bbox=",".join(map(str, vak)) + ",EPSG:28992", count=1000)
    return json.loads(haal(u + "?" + urllib.parse.urlencode(q)))["features"]


def daken(vak, bekend):
    """panden die er nog niet zijn: de dakvlakken van 3D BAG (lod 2.2) in cm boven het maaiveld"""
    uit = []
    u = BAG3D + "?bbox=" + ",".join(map(str, vak)) + "&limit=50"
    while u:
        d = json.loads(haal(u))
        if not d.get("features"):
            break
        s, m = d["metadata"]["transform"]["scale"], d["metadata"]["transform"]["translate"]
        for f in d["features"]:
            nr = f["id"].split(".")[-1]
            if nr in bekend:
                continue
            bekend.add(nr)
            a = next(c["attributes"] for c in f["CityObjects"].values() if c.get("attributes"))
            grond = a["b3_h_maaiveld"] or 0
            V = [
                [
                    round((v[0] * s[0] + m[0] - OX) * 100),
                    round((v[1] * s[1] + m[1] - OY) * 100),
                    round((v[2] * s[2] + m[2] - grond) * 100),
                ]
                for v in f["vertices"]
            ]
            F = []
            for c in f["CityObjects"].values():
                for g in c.get("geometry", ()):
                    if g["lod"] != "2.2" or g["type"] != "Solid":
                        continue
                    for schil, w in zip(g["boundaries"], g["semantics"]["values"]):
                        for ringen, i in zip(schil, w):
                            if i is not None and g["semantics"]["surfaces"][i]["type"] == "RoofSurface":
                                F.append([[q for v in r for q in V[v]] for r in ringen])
            if F:
                jaar = a.get("oorspronkelijkbouwjaar") or 1975
                uit.append([nr, jaar, a["b3_dak_type"], round(grond * 100), round(a["b3_opp_grond"] or 0, 1), F])
        u = next((l["href"] for l in d.get("links", []) if l["rel"] == "next"), None)
    return uit


if __name__ == "__main__":
    vak = [float(x) for x in sys.argv[1:5]]
    naam = BRON + "/open_data.json.gz"
    D = json.load(gzip.open(naam, "rt"))
    b = D["bbox"]
    had = box(*cm(b[:2]), *cm(b[2:]))
    for bron, basis in (("bgt", BGT), ("top", TOP)):
        for l, velden in VELD[bron].items():
            e = nieuw(D[bron].setdefault(l, []), laag(basis, l, velden, vak), had)
            D[bron][l] += e
            print(bron, l, "+", len(e), flush=True)
    P = [
        [f["geometry"]["type"], cm(f["geometry"]["coordinates"])]
        for f in wfs("https://service.pdok.nl/kadaster/kadastralekaart/wfs/v5_0", "kadastralekaart:Perceel", vak)
    ]
    P = nieuw(D["perceel"], P, had)
    D["perceel"] += P
    N = [
        [
            [f["properties"][k] for k in ("sttNaam", "wegbehsrt", "bstCode")],
            f["geometry"]["type"],
            cm(f["geometry"]["coordinates"]),
        ]
        for f in wfs("https://service.pdok.nl/rws/nwbwegen/wfs/v1_0", "nwbwegen:wegvakken", vak)
    ]
    N = nieuw(D["nwb"], N, had)
    D["nwb"] += N
    H = daken(vak, {p[0] for p in D["pand"]})
    D["pand"] += H
    print("percelen +", len(P), "wegen +", len(N), {n[0][0] for n in N}, "panden +", len(H))
    D["bbox"] = [min(b[0], vak[0]), min(b[1], vak[1]), max(b[2], vak[2]), max(b[3], vak[3])]
    t = json.dumps(D, separators=(",", ":"), ensure_ascii=False).encode()
    open(naam, "wb").write(gzip.compress(t, 9, mtime=0))
    # luchtfoto in uitsneden van 660 x 495 m, net als de andere
    x = vak[2] - 660
    for j, y in enumerate((462440, 462870, 463300)):
        q = dict(service="WMS", request="GetMap", version="1.3.0", layers="Actueel_ortho25", styles="")
        q.update(crs="EPSG:28992", bbox=f"{x},{y},{x + 660},{y + 495}", width=1211, height=908, format="image/jpeg")
        b = haal("https://service.pdok.nl/hwh/luchtfotorgb/wms/v1_0?" + urllib.parse.urlencode(q))
        open(f"{BRON}/lucht/w_{j}.jpg", "wb").write(b)
        print("lucht", x, y, len(b))
