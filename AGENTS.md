# Uitleg voor agents (en voor wie code schrijft)

Dit is een wandeling door Maartensdijk in de browser: three.js, zelfgeschreven shaders, geen framework. De wereld wordt
vooraf gebouwd met Python uit open data en staat kant-en-klaar in `public/data`. Voor werk aan de site zelf heb je Python
dus niet nodig.

Alles is in het Nederlands: code, commentaar, teksten en commits. Houd dat zo.

## Vaste regels

1. **Geen beeld van anderen in de repo.** Geen screenshots van Google Maps of Street View, ook niet als textuur of in een
   issue. Kijken mag, overnemen niet. Eigen vergelijkingsfoto's horen in `referentie/`, die map staat in `.gitignore`.
2. **Niets over bewoners.** Geen huisnummers, namen, kentekens of briefkaarten van wie waar woont.
3. **Geen merken.** Geen winkelnamen, logo's of affiches. Een winkel krijgt een pui, geen naam.
4. **Uiterlijk gaat voor.** De eerste vier beelden van de Dorpsweg zijn de maatlat. Een wijziging die sneller is maar er
   zichtbaar slechter uitziet, gaat niet door.
5. **Het moet op een gewone laptop lopen.** Op stand Normaal staan er nu 160.000 tot 450.000 driehoeken in beeld, de
   laan bij het begin is het zwaarst. Houd het daarbij en meet voor en na (zie Testen).
6. De repo is privé. Maak hem niet openbaar en nodig niemand uit zonder dat Leendert het vraagt.

## Snel starten

```
npm ci
npm start                              # http://localhost:8080, bouwt mee terwijl je werkt
npx playwright install chromium        # eenmalig, alleen voor de tests
npm test                               # loopt de site door als bezoeker, beelden in werk/ui_*.png
MOB=1 npm test                         # hetzelfde als telefoon
npm run beeld -- werk/a.jpg "-20.5,-6,268.6,1.6"   # een plek als plaatje
npx prettier --check src test public/*.css public/*.html
```

Zonder videokaart rekent de testbrowser op de processor. Een plaatje duurt dan 10 tot 30 seconden. Dat is normaal en zegt
niets over de snelheid bij een bezoeker. Met videokaart: `GPU=1`.

## Wat staat waar

**De site (`src/`)**

| Bestand     | Doet                                                                                    |
| ----------- | --------------------------------------------------------------------------------------- |
| `app.js`    | Startscherm, kaart, menu, toetsen, straatnamen, link naar een plek                      |
| `speler.js` | Lopen, fietsen, botsen, toetsen, muis en aanraken                                       |
| `motor.js`  | Laadt alles, kiest detail per afstand, schaduw, belichting, kwaliteitsstanden (`STAND`) |
| `beeld.js`  | Nabewerking: contactschaduw, opschalen over de tijd, gloed, eindkleur                   |
| `glsl.js`   | Gedeelde shadercode voor licht, schaduw en nevel                                        |
| `wereld.js` | Materiaal van gebouwen en straten, ramen met een kamer erachter                         |
| `groen.js`  | Bomen, struiken, heggen, gras                                                           |
| `dingen.js` | Auto's, lantaarns, borden, banken, koeien, lucht, water                                 |
| `geluid.js` | Alle geluid, gemaakt met WebAudio                                                       |
| `laad.js`   | Laden en uitpakken in workers                                                           |

**De wereld (`bouw/`)**, in volgorde van gebruik

| Bestand                              | Doet                                                                                  |
| ------------------------------------ | ------------------------------------------------------------------------------------- |
| `grond.py`, `basis.py`               | Open data inlezen, wegen en terrein indelen                                           |
| `gebouw.py`, `gevel.py`              | Daken en muren uit 3D BAG, basisfuncties voor ramen, deuren en kisten                 |
| `recept.py`                          | Gevelfuncties: hoe een type huis eruitziet                                            |
| `tabel_straten.py`                   | Per straat en bouwjaar: welke gevelfunctie, steen, dak, kozijnen                      |
| `tabel_dorpsweg.py`                  | Een regel per los huis, vooral langs de Dorpsweg. De opties staan bovenin het bestand |
| `los.py`, `bijzonder.py`             | Kerken, scholen, winkelcentrum, boerderijen                                           |
| `huis.py`                            | Schrijft muren, daken, goten, dakkapellen en schoorstenen weg                         |
| `bodem.py`, `tuin.py`, `ding.py`     | Straten en water, tuinen en heggen, bomen en straatmeubilair                          |
| `kaart.py`, `licht.c`                | Licht- en schaduwkaart, botsingskaart, minikaart                                      |
| `model.py`, `plekken.py`, `inpak.py` | Losse modellen, startplekken, alles klaarzetten in `public/data`                      |
| `d1.py`, `deel1/`                    | Het eerste stuk Dorpsweg, omgezet uit de Blender-scene                                |
| `blender/`                           | Alleen nodig voor nieuwe texturen, planten of auto's                                  |

## Coördinaten

- Python: meters, `x` = oost, `y` = noord. Het nulpunt is RD 141150, 463360 en ligt op de Dorpsweg.
- three.js: `X` = oost, `Y` = omhoog, `Z` = min noord.
- Het dorp loopt van x -1220 tot 670 en van y -920 tot 360.
- Kijkrichting in de hulpmiddelen: graden, 0 = noord, 90 = oost.
- De zon staat vast op azimut 246 en hoogte 22,5 graden. Licht en schaduw zijn daarvoor vooraf berekend.

## De wereld opnieuw bouwen

Alleen nodig als je iets in `bouw/` wijzigt. Linux of WSL, Python 3.11 of nieuwer.

```
sudo apt install gcc libcairo2
pip install -r bouw/requirements.txt
python bouw/wereld.py snel             # 2 minuten, houdt het bestaande licht
python bouw/wereld.py                  # 5 tot 8 minuten, rekent licht en schaduw opnieuw uit
```

Gebruik `snel` zolang gebouwen op hun plek blijven. Reken het licht opnieuw uit als gebouwen, bomen of hoge heggen
erbij komen of verdwijnen.

Een huis aanpassen gaat zo:

1. `python test/wat.py -676,-609` laat zien welke panden daar staan, met hun nummer en gevelmaten.
2. Pas de regel aan in `tabel_straten.py` of `tabel_dorpsweg.py`, of voeg er een toe.
3. `python bouw/wereld.py snel`
4. `npm run beeld -- werk/a.jpg "x,y,kijkrichting,hoogtehoek"` en kijk of het klopt.

## Testen

- `test/kijkpunten.json` bevat 105 vaste kijkpunten. `python test/naast.py s5 d12` legt een render naast je eigen foto uit
  `referentie/`.
- `python test/gevels.py` geeft een lijst van huizen met een kale of vreemde voorkant.
- `test/beeld.mjs` meldt per plek het aantal driehoeken en tekenopdrachten. Zet die getallen in je pull request als je aan
  het beeld werkt.
- De vier plekken voor de maatlat:
  `"-20.5,-6.0,268.6,1.6,1.65,42.6" "-45.6,-2.2,-23.4,5.5,1.6,42.6" "-122,60,124.2,-15.1,27,37.3" "-90.5,1.35,80.1,3.9,0.12,47.5"`

## Git

- `main` werkt altijd. Netlify zet `main` online. Werk dus in een eigen branch en maak een pull request.
- Namen: `codex/onderwerp`, `claude/onderwerp` of `jouwnaam/onderwerp`.
- `public/data` is gebouwd en bestaat uit binaire bestanden. Zet die pas in een commit als je klaar bent, een keer per
  pull request. Bij een conflict: neem de versie van `main`, bouw opnieuw en commit het resultaat. Nooit met de hand
  samenvoegen.
- Werk je alleen aan `src/`, `public/*.html` of `public/*.css`, laat `public/data` dan met rust.
- `public/app.js` staat niet in git. Netlify en `npm start` maken hem zelf.
- Opmaak: `npx prettier --write` voor JS, CSS en HTML, `black -l 120` voor Python. Tabellen met `# fmt: off` blijven zoals
  ze zijn.

## Valkuilen

- De shaders zijn `RawShaderMaterial` met GLSL 3. Gewone three.js-materialen en lampen doen hier niets.
- Kleuren van texturen zijn lineair en worden vermenigvuldigd met een tint van hooguit 2.
- De belichting past zich aan de plek aan. Vergelijk helderheid daarom nooit met een enkel beeld direct na een sprong:
  `test/beeld.mjs` wacht daar zelf op.
- Mensen vergrendelen de muis pas na een klik. Test toetsen en menu ook met alleen het toetsenbord.
- Opslag in de browser (`localStorage`) kan leeg zijn of een fout geven. Zet elke toegang in try/catch.
