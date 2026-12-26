# Takenlijst

Elke taak heeft één status. Zo werken er nooit twee aan hetzelfde.

| Status         | Betekent                            | Wie mag eraan werken?                   |
| -------------- | ----------------------------------- | --------------------------------------- |
| `Nieuw`        | toegevoegd, nog niemand is begonnen | iedereen, na hem te claimen             |
| `Aan het werk` | iemand is bezig                     | alleen wie erbij staat                  |
| `Afgerond`     | gebouwd, getest en op `main`        | niemand, een vervolg is een nieuwe taak |

**Eerst claimen, dan pas bouwen.** Hoe dat gaat, staat in [AGENTS.md](../AGENTS.md) onder Takenlijst bijhouden. Zo ziet
een geclaimde taak eruit:

```
- `Aan het werk` (Codex, branch `codex/rennen`, sinds 24-12-2026) **Rennen op de telefoon.** ...
```

## Eerst

- `Aan het werk` (Codex voor Wim, branch `codex/developer-dashboard`, sinds 26-12-2026) **Ontwikkelomgeving voor voertuigen en het dorp.** Bekijk en test bestaande voertuigen, machines en vliegtuigen in 3D en verken het dorp via een aparte ingang onder /dev/.

- `Aan het werk` (Codex, branch `codex/spelprogressie`, sinds 26-12-2026) **Spelprogressie: lopend beginnen, geld verdienen en voertuigen kopen.** Een nieuwe speler begint te voet zonder eigen voertuig. Verdien spelgeld met missies (bijvoorbeeld balen afleveren en landbouwklussen); toon beloning, saldo en voortgang. Maak een toegankelijke voertuigshop met prijzen, aankoopbevestiging en een overzicht van eigen voertuigen. Gekochte voertuigen blijven beschikbaar; voorkom dubbele missiebeloningen en bewaar saldo, bezit en voortgang. Zorg dat de eerste missies ook zonder eigen voertuig haalbaar zijn, bijvoorbeeld met een leenvoertuig. Stem af met bestaande landbouwmissies en beloningen; test mobiel en desktop.
- `Aan het werk` (Codex, branch `codex/dag-nacht`, sinds 26-12-2026) **Dynamische dag-nachtcyclus met zon.** Voeg ochtend, middag, avond en nacht toe met een bewegende zon, geleidelijke overgangen, passende hemelkleuren, licht, schaduwen, zonsopkomst en zonsondergang. Zorg voor bruikbare nachtverlichting (straat- en voertuiglampen) en goede prestaties op mobiel en desktop.
- `Afgerond` **Vier seizoenen: lente, zomer, herfst en winter.** Kies bij Instellingen. Bloesem en fris groen in de lente,
  gekleurd en vallend blad in de herfst, kale takken en sneeuw op daken, gras en straat in de winter. De zomer is het beeld dat er
  al was (Claude). Bestanden: `src/seizoen.js`, `src/neerslag.js`, `src/groen.js`, `src/wereld.js`, `src/omgeving.js`,
  `test/seizoen.mjs`.
- `Afgerond` **Het beeld blijft scherp.** Stond je stil, dan werd alles in een halve seconde wazig: stenen, tegels en ramen
  smeerden uit. De verschuiving waarmee elk beeld wordt getekend werd de verkeerde kant op verrekend. Nu blijft het scherp, ook
  tijdens het lopen, zonder extra rekenwerk (Claude). Bestanden: `src/beeld.js`, `test/scherp.mjs`.
- `Afgerond` **Regen.** Kies bij Instellingen droog of regen. De lucht trekt langzaam dicht, er vallen druppels, straten worden
  donker en glimmen, in de plassen zie je kringen, en je hoort het ruisen. Binnen valt er dan geen zon meer door de ramen. In de
  winter blijft het sneeuwen. De stand van de zon hoort bij de dag-nachtcyclus en blijft zoals hij was (Claude). Bestanden:
  `src/regen.js`, `src/neerslag.js`, `src/glsl.js`, `src/wereld.js`, `test/regen.mjs`.
- `Nieuw` **Seizoenen vanzelf laten wisselen.** Nu kiest de speler zelf. Laat het seizoen meelopen met de spelprogressie en de
  dag-nachtcyclus als die er zijn. Bestanden: `src/seizoen.js`, `src/app.js`.

- `Afgerond` **Easter egg: op de koffie bij familie Van Ginkel (prio 1, hoogste prioriteit).** Laat de speler aanbellen bij een woning, gastvrij binnenkomen, een kop koffie en een slagroomgebakje krijgen en gezellig aan tafel zitten. Voeg een korte grappige begroeting en passende animaties toe. Laat de beheerder de locatie privé bepalen; publiceer geen echt privéadres of herleidbare locatie in de repository of speldata. Gebruik zo nodig een fictieve woning.
  Gebouwd in een verzonnen huisje in het open land ten noorden van het dorp. De gastheer heeft geen naam en het huis
  bestaat niet echt. Bel aan met E, de knop in beeld of A op de controller.

- `Afgerond` (Claude) **Een klaslokaal in de Kingschool.** Deel van gebouwen betreden. Aan het plein zit een deur: maak de
  rekenles op het digibord, luid de bel, draai aan de wereldbol of voer de vissen. De deur en de inrichting zijn verzonnen.
  Bestanden: `src/klas.js`, `src/klasvorm.js`, `src/klasplaat.js`, `src/klasbeeld.js`, `src/klasdeur.js`, `src/klasbezoek.js`.
- `Afgerond` (Claude) **De sporthal van De Vierstee van binnen.** Deel van gebouwen betreden. Loop door de glazen deuren en
  gooi een minuut lang ballen in de basket, met een record om te verbeteren. De inrichting is verzonnen. Bestanden:
  `src/sporthal.js`, `src/sporthalvorm.js`, `src/sporthalbeeld.js`, `src/sporthalbezoek.js`.
- `Afgerond` (Claude) **De brandweerkazerne van binnen.** Deel van gebouwen betreden. Loop door de grote witte deur, luid het
  alarm, trek je pak aan, pak de slang en blus het oefenhuis, met je snelste tijd om te verbeteren. De inrichting is verzonnen.
  Bestanden: `src/brandweer.js`, `src/brandweervorm.js`, `src/brandweerbeeld.js`, `src/brandweerbezoek.js`.
- `Nieuw` **Gebouwen daadwerkelijk betreden (hoge prioriteit).** Maak deuren interactief en voeg betreedbare, gedetailleerde interieurs toe met meubels, verlichting, vloeren, muren en waar passend trappen en verdiepingen. Begin met herkenbare gebouwen zoals de Dorpskerk, winkels, boerenschuren en landhuizen Eyckenstein en Rustenhoven. Gebruik betrouwbare referenties voor interieurs waar beschikbaar; maak anders een plausibel fictief interieur zonder het als authentiek te presenteren. Zorg dat spelers vrij naar binnen en buiten kunnen, met correcte botsingen en mobiele bediening. Laad interieurs efficiënt en verstop eventueel Easter eggs binnen. Stem af met de bestaande gebouwen- en landbouwmissies. De Dorpskerk, het koffiehuisje, de groene schuur, een klaslokaal, de sporthal, de brandweerkazerne, de Sint-Maartenskerk en de kantine bij het voetbalveld zijn klaar.
  Open: winkels, de landhuizen (wacht op `claude/landhuizen`) en andere gebouwen. Een nieuw gebouw is een klasse in de lijst
  `HZ` in `src/app.js`, met dezelfde functies als `src/schuurbezoek.js`.
- `Afgerond` (Claude) **De kantine bij het voetbalveld van binnen.** Deel van gebouwen betreden. Loop door de glazen deuren naar
  binnen, kijk door de ramen naar het veld, speel tafelvoetbal tegen rood en luid de bel aan de bar. De deur en de ramen zitten
  waar ze buiten ook zitten; de inrichting is verzonnen, zonder clubnaam en zonder reclame. Bestanden: `src/tafelvoetbal.js`,
  `src/kantine.js`, `src/kantinevorm.js`, `src/kantinebeeld.js`, `src/kantinebezoek.js`, `test/kantine.mjs`. Nog niet door mensen
  gespeeld en niet op een echte telefoon geprobeerd.
- `Afgerond` (Claude) **De Sint-Maartenskerk van binnen.** Deel van gebouwen betreden. De zon schijnt door gekleurd glas, je steekt
  kaarsjes aan, luidt de klok door op tijd aan het touw te trekken, en met een lampion wordt het avond. De vijfhoek is echt, de deur
  en de inrichting zijn verzonnen. Bestanden: `src/maartenskerk.js`, `src/maartenvorm.js`, `src/maartenbeeld.js`,
  `src/maartenbezoek.js`, `src/maartendeur.js`, `test/maartenskerk.mjs`. Geluid en spelen op een echte telefoon zijn nog niet door
  een mens geprobeerd.
- `Afgerond` **De groene schuur in.** Deel van gebouwen betreden. Loop door de grote deuren naar binnen. Zes koeien aan het
  voerhek die je kunt voeren en aaien, een poes op een baal, een radio, en vooraan liggen de balen die je zelf uit het land
  hebt gehaald. De inrichting is verzonnen, de maten zijn van de schuur in het dorp.
- `Aan het werk` (Claude, branch `claude/missies`, sinds 25-12-2026: eerst missie 1, daarna missie 2) **Boerderijmissies met vrij te spelen trekkers (hoge prioriteit).** Bouw voort op de bestaande balen- en kipperklus. Missie 1: haal zichtbare hooi- of strobalen op, vervoer ze naar de boerderij en los ze daadwerkelijk binnen in een toegankelijke schuur; de balen blijven zichtbaar op hun losplek. Na succesvolle aflevering ontgrendel je een mooie, gedetailleerde bestuurbare CLAAS-trekker. Missie 2: koppel een VGM-kipper aan de CLAAS, rijd naast een werkende maïshakselaar/kneuzer op het land en vang zichtbaar maïshaksel uit de uitwerppijp op; toon de oplopende vulling van de kipper. Vervoer het haksel naar een kuilplaat en kiep het daar daadwerkelijk uit, met zichtbare groei van de maïskuil. Na succesvolle afronding ontgrendel je een exclusieve ultra-trekker als cadeau (exact model nog te bepalen). Voeg duidelijke missiedoelen, voortgang, beloningsschermen en opgeslagen unlocks toe. Test de volledige keten op desktop en mobiel en stem af met de bestaande landbouwtaken.

- `Afgerond` **Intuïtieve snelheidsregeling voor auto's (hoge prioriteit, vervolg op gas doseren).** De auto begint nu in de stand
  Dorp: hij trekt rustig op tot 30 km/u, en laat je los, dan staat hij na een meter of veertien vanzelf stil. Stapvoets (8 km/u) is
  om te parkeren, Vrij is zoals het was, met turbo. Wisselen met Q en E, of tik op het bord naast de teller; met − en + stel je de doelsnelheid bij. Een korte tik op W of S is een halve meter, daarna staat hij stil (wens van Wim). Op de telefoon zitten rechts een
  gas- en rempedaal: hoe hoger je duim, hoe harder. In Dorp en Stapvoets houdt hij zelf in voor een scherpe bocht en voor wat er in
  de weg staat, zelf remmen gaat altijd voor (Claude). Bestanden: `src/tempo.js`, `src/temposcherm.js`, `src/auto.js`, `src/rit.js`,
  `test/tempo.mjs`. Getest met toetsen en met een nagebootste telefoon en controller, nog niet op een echt toestel.

- `Nieuw` **Gedetailleerde 3D-wereld verbeteren met Street View en Blender op Leenderts computer (hoogste prioriteit).** Open opnieuw Google Maps Street View en maak waar toegestaan referentiescreenshots van straten, gevels, bijzondere gebouwen en straatmeubilair. Gebruik deze als visuele referentie, binnen de toepasselijke gebruiksvoorwaarden; gebruik eigen foto's of open beeldmateriaal wanneer nodig. Werk lokaal op Leenderts computer met Blender aan gedetailleerde geometrie, realistische materialen, geveldetails, begroeiing en straatobjecten. Gebruik HDRI-belichting met passende schaduwen en omgevingslicht, en vertaal dit naar de game-engine waar mogelijk. Exporteer geoptimaliseerde modellen naar de speelwereld, behoud herkenbaarheid en test beeldkwaliteit en prestaties op desktop en mobiel. Stem overlappende bestanden af met de bestaande gebouwenklussen; meld ontbrekende toegang tot de computer, Blender of browser.

- `Aan het werk` (Claude, branch `claude/landhuizen`, sinds 25-12-2026) **Landhuizen Eyckenstein en Rustenhoven toevoegen (hoge prioriteit).** Neem beide historische landhuizen bij Maartensdijk op in de speelwereld, op hun werkelijke locatie, met herkenbare gevels, daken, ramen, kleuren en verhoudingen op basis van referentiefoto's. Modelleer ook de karakteristieke oprijlanen en directe omgeving; breid de kaart uit waar nodig en maak de locaties bereikbaar voor de speler.

- `Aan het werk` (Claude, branch `claude/kwaliteit-overal`, sinds 25-12-2026) **Beeldkwaliteit standaard altijd Zeer hoog (hoge prioriteit).** Stel op alle apparaten, inclusief telefoons en desktops, de standaardkwaliteit in op Zeer hoog. Dit vervangt de eerdere desktop-only standaard. Behoud de mogelijkheid om de kwaliteit handmatig te verlagen en respecteer een expliciet opgeslagen gebruikerskeuze.

- `Afgerond` **Samen spelen via internet 1: elkaar zien (hoge prioriteit).** Wens van Wim. Knop Samen, toets U: maak een kamer en
  geef de code of de link door. Tot zes spelers zien elkaar lopen, fietsen, rijden, vliegen en springen, elk in een eigen kleur
  met een bordje erboven, en op het kaartje. Verkeer en dieren zijn bij ieder anders, en je kunt door elkaar heen (Claude).
  Bestanden: `src/samenspel.js`, `src/samen.js`, `src/verbinding.js`, `src/gasten.js`, `src/samenscherm.js`. Getest met twee
  browsers op een computer, nog niet tussen twee huizen.
- `Nieuw` **Samen spelen proberen tussen twee huizen.** Een op wifi en een op mobiel internet. Sommige netwerken laten geen
  rechtstreekse verbinding toe. Gebeurt dat vaak, dan is een eigen doorgeefserver nodig, en die kost geld.
- `Afgerond` **De test van samen spelen haperde soms.** `test/samen.mjs` vroeg veel meer beelden dan de computer aankan, die
  stapelden zich op en dan raakten de spelers elkaar kwijt. Hij wacht nu na elk beeld tot het klaar is, met `readPixels`, want
  `finish()` doet dat in Chrome niet. Hij is ook twee keer zo snel klaar (Claude).
- `Afgerond` **Samen spelen via internet 2: tegen elkaar racen.** Wens van Wim. Kies in een kamer een race, en iedereen krijgt een
  uitnodiging. Wie meedoet start tegelijk op hetzelfde parcours, met elk voertuig, en daarna zie je samen een uitslag
  (Claude). Bestanden: `src/samenrace.js`, `src/race.js`, `src/luchtrace.js`, `src/racescherm.js`, `test/samenrace.mjs`.
  Getest met twee browsers op een computer, nog niet door mensen gespeeld.
- `Afgerond` **Samen spelen via internet 3: het ringenspel.** Wens van Wim. Kies in een kamer een level, en iedereen krijgt een
  uitnodiging. Je vliegt tegelijk hetzelfde level, ziet onderweg je plaats, en wie de meeste punten haalt wint (Claude).
  Bestanden: `src/samenrace.js`, `src/ringen.js`, `src/ringscherm.js`, `src/samenlijst.js`, `test/samenringen.mjs`. Getest met
  twee browsers op een computer, nog niet door mensen gespeeld.
- `Afgerond` **Samen spelen via internet 4: voetballen.** Wens van Wim. Kies bij Voetbal voor Tegen iemand in de kamer. De
  eerste die ja zegt speelt tegen je, de rest kijkt toe. Stopt je tegenstander, dan speelt de computer verder (Claude).
  Bestanden: `src/samenbal.js`, `src/wedstrijd.js`, `src/verbinding.js`, `test/samenbal.mjs`. Getest met twee browsers op een
  computer, nog niet door mensen gespeeld.
- `Afgerond` **Samen balen halen.** In een kamer liggen de balen bij iedereen op dezelfde plek. Je ziet de balenwagen van een
  ander in zijn eigen kleur, met de kraan, de vloer en de balen erop, en iedereen kan elke baal pakken. Wie erbij komt ziet de
  balen van de kamer (Claude). Bestanden: `src/samenbalen.js`, `src/balenploeg.js`, `src/gastwagen.js`, `src/balen.js`,
  `src/verbinding.js`, `test/samenbalen.mjs`. Nog niet door mensen samen gespeeld.
- `Afgerond` **Samen op het hooiland.** In een kamer zie je de maaier, hark, balenpers en kipper van een ander, en het gras is bij
  iedereen gelijk: wat de een maait, kan de ander harken en persen. Wie later binnenkomt krijgt het land van de kamer (Claude).
  Bestanden: `src/samenland.js`, `src/hooiploeg.js`, `src/gastwerktuig.js`, `src/land.js`, `src/verbinding.js`,
  `test/samenland.mjs`. Nog niet door mensen samen gespeeld.
- `Afgerond` **De auto stuurt goed door de bocht (hoge prioriteit).** Wens van Wim. Meer grip, het stuur reageert vlotter en te
  hard insturen kost vaart. In de race is er rijhulp, met een vinkje om hem uit te zetten (Claude). Bestanden: `src/auto.js`,
  `src/race.js`, `src/rit.js`, `test/coureur.mjs`.
- `Afgerond` **Race: kinderstand met alleen gas (hoge prioriteit).** Wens van Wim. Een kind houdt alleen de spatiebalk ingedrukt, of
  op de telefoon een vinger op het scherm. Sturen, remmen en inhalen gaan vanzelf, met elk voertuig. Tegenstanders wachten een
  beetje en alle parcoursen zijn open. Aan te zetten in het venster van de race (Claude). Bestanden: `src/kinderstand.js`,
  `src/racescherm.js`, `src/race.js`, `src/luchtrace.js`, `src/rit.js`, `test/kinderstand.mjs`.
- `Afgerond` **Race 1: racen met de auto (hoge prioriteit).** Wens van Wim. Knop Race, toets Z in de auto of vanaf het
  startscherm. Vier parcoursen door het dorp tegen vijf tegenstanders, met aftelling, plaats, rondetijd, turbo (Shift),
  driften met de handrem en springen over schansen. De turbo werkt ook buiten de race (Claude). Bestanden: `src/race.js`,
  `src/racebaan.js`, `src/racebeeld.js`, `src/racescherm.js`, `src/auto.js`.
- `Afgerond` **Race 4: soepel racen als een arcadespel (hoge prioriteit).** Wens van Wim. Met rijhulp volgt de raceauto de weg en
  ga je met het stuur vloeiend naar links of rechts. Driften met een tik op de rem of de handrem, langs een muur glijden in plaats
  van stilvallen, een rustige camera, en bij hoge vaart trekt het beeld aan de randen uit. De tegenstanders zijn sneller
  (Claude). Zonder rijhulp schokt het nog als je iets raakt. Bestanden: `src/raceauto.js`, `src/auto.js`, `src/race.js`,
  `src/camera.js`, `src/beeld.js`, `test/soepelrace.mjs`. Nog niet door mensen gespeeld.
- `Afgerond` **Rook en bandensporen bij het driften.** Hoort bij Race 4. Glijdt de auto, dan komt er rook van de achterbanden en
  blijven er even zwarte sporen op de weg. In de berm stuift er stof op. Ook buiten de race. Hou je een drift in de race vast, dan krijg je na afloop een zetje (Claude). Bestanden:
  `src/bandenrook.js`, `src/flares.js`, `test/race.mjs`.
- `Afgerond` **Geen schokjes in de eerste ronde.** Hoort bij Race 4. Het spel zette elk stuk dorp pas op de videokaart als je het
  voor het eerst zag, dus midden in een bocht. Dat gebeurt nu tijdens het aftellen (Claude). Bestanden: `src/voorladen.js`,
  `test/race.mjs`. Geteld op een computer zonder videokaart, nog niet gevoeld op een echt toestel.
- `Afgerond` **Niet stilvallen op de A27.** Tikte je in de race iemand aan die bijna even hard reed, dan telde dat als een muur en
  zakte je van 124 naar 44 km/u. Nu telt alleen het verschil in vaart en rijd je door (Claude). Bestanden: `src/auto.js`,
  `test/soepelrace.mjs`, `test/race2.mjs`.
- `Afgerond` **Race over de A27.** Hoort bij Race 1. Vanaf de oprit bij Maartensdijk zeven kilometer over de snelweg naar
  Hilversum, tussen het gewone verkeer door (Claude). Bestanden: `src/racebaan.js`, `src/race.js`.
- `Afgerond` **Race 2: racen met alle voertuigen.** Wens van Wim. Je kiest eerst een voertuig: auto, trekker, fiets, helikopter,
  Chinook of F-35, elk met eigen parcoursen. In de lucht vlieg je door ringen, en een gemiste ring kost drie seconden (Claude).
  Bestanden: `src/luchtrace.js`, `src/race.js`, `src/racebeeld.js`, `src/medespeler.js`, `test/race2.mjs`.
- `Afgerond` **Race 3: tegenstanders die je hoort.** Hoort bij Race 2. Tegenstanders en andere spelers hebben een eigen motor,
  turbine of rotor, en de toon zakt als ze langsrijden. Hou je een tegenstander op, dan toetert hij of belt hij, en de toeter
  van een andere speler hoor je ook (Claude). Bestanden: `src/andermotor.js`, `src/race.js`, `src/gasten.js`,
  `test/andermotor.mjs`. Nog niet door mensen beluisterd.
- `Afgerond` **De auto nog echter (hoge prioriteit).** Wens van Wim. Grotere wielen met profiel op de banden, een vouw in de
  flank, splitter, skirts, spoiler, luchtuitlaten, deurgrepen, een lichtbalk achter, kentekenplaten met M-DIJK erop, diepere
  lak en een rustiger spiegeling. Hij veert nu door bij gas, remmen en bochten (Claude). Bestanden: `bouw/sportwagen.py`,
  `src/voertuig.js`, `src/auto.js`.
- `Afgerond` **Geluid en interieur van de auto echter.** De motor bestaat nu uit losse ontploffingen van acht cilinders, met
  een startmotor, een turbo die afblaast en knallen als je het gas loslaat. Binnen zitten luchtroosters, knoppen, pedalen,
  matten, luidsprekers en flippers achter het stuur (Claude). Bestanden: `src/motorklank.js`, `src/geluid.js`,
  `bouw/sportwagen.py`, `test/autogeluid.mjs`.
- `Afgerond` **De A27 groot (hoge prioriteit).** Wens van Wim. Je rijdt nu zelf over ruim tien kilometer A27, van Utrecht tot
  voorbij Hilversum. Bij afslag Bilthoven (32) en Hilversum (33) kun je eraf, over het viaduct en weer terug. Met rotonde,
  natuurbrug, bos, vangrails, borden en verkeer dat voor je remt. Op de kaart staat Oprit A27 in de lijst (Claude). Bestanden:
  `bouw/a27.py`, `src/rijdek.js`, `src/rijdekbeeld.js`, `src/snelweg.js`, `test/a27.mjs`.
- `Afgerond` (Claude, 26-12-2026) **Het wegdek van de A27 echter.** Van dichtbij was het asfalt wazig met kringen erin. Nu zie je de
  korrel, een naad naast de strepen, per rijstrook een iets andere tint en hier en daar een vervangen vak. In
  `src/rijdekbeeld.js` en `test/a27.mjs`.
- `Aan het werk` (Claude, branch `claude/a27-verkeer`, sinds 25-12-2026) **Verkeer op de A27 wisselt van strook en neemt afslagen.** Hoort bij De A27 groot. Ook het geluid van de
  snelweg over de hele lengte. Bestanden: `src/snelweg.js`, `test/a27.mjs`; in `src/app.js` alleen de afstand voor het geluid.
- `Afgerond` **Het land langs de A27 ten noorden.** Hoort bij De A27 groot. Tussen Hollandsche Rading en Hilversum ligt nu
  scherpe grond van de open luchtfoto van 2026, met bos waar het echt staat, plassen, wegen en ruim 1500 echte huizen. Het
  wordt pas opgehaald als je die kant op gaat (Claude). Bestanden: `bouw/noord.py`, `src/noord.js`, `src/omgeving.js`,
  `test/noord.mjs`. Je kunt er van de snelweg af nog niet rondlopen, en verder van de weg houdt het bos op.
- `Afgerond` **Het land rond Maartensdijk.** Wens van Wim. In een vierkant van vier kilometer staan nu ruim 1500 echte huizen en
  schuren, met wegen, sloten en schaduwen op de grond, en de kleurnaad langs de dorpsrand is weg (Claude). Bestanden:
  `bouw/buiten.py`, `src/buiten.js`, `src/omgeving.js`.
- `Afgerond` **Rondlopen in het land rond Maartensdijk.** Lopen, fietsen, rijden, landen en springen kan nu in het hele vierkant van
  vier kilometer, met gras, asfalt en de minikaart erbij (Claude). `M.land` zegt tot waar, `M.vast` en `M.bodem` werken overal.
- `Afgerond` **Mensen op straat.** In het dorp lopen nu wandelaars over de echte stoepen en over het plein, alleen of met zijn
  tweeën, met een tas of met de hond. Ze steken over als er geen auto komt, kijken op als je langsloopt en stappen opzij, ook als
  je met de auto de stoep op rijdt. Het net van 27 kilometer stoep komt uit de basiskaart (Claude). Bestanden:
  `src/wandelaars.js`, `src/wandelbeeld.js`, `bouw/lopen.py`, `bouw/mensen.py`, `test/mensen.mjs`. De mensen zijn verzonnen.
- `Afgerond` **Leven in het land rond Maartensdijk.** Buiten het dorp rijden auto's en fietsers op het echte wegennet, je ziet de
  straatnamen, er liggen strepen op de weg en de smalle landwegen zijn getekend (Claude). Bestanden: `src/wegennet.js`,
  `src/buitenverkeer.js`, `src/strepen.js`, `bouw/buiten.py`.
- `Afgerond` **De grote kaart laat ook het land rond het dorp zien.** Zoom uit en tik waar je heen wilt, met straatnamen erop
  (Claude). Bestanden: `src/kaartland.js`, `bouw/buiten.py`.
- `Afgerond` **Lantaarns, heggen en verkeersborden in het land rond Maartensdijk.** Op hun echte plek uit de open data (Claude).
  Bestanden: `bouw/buitendingen.py`, `src/dingen.js`, `src/groen.js`.
- `Afgerond` **Hekken, landhekken op de dammen en borden voor zone 60 in het land rond Maartensdijk.** (Claude). Bestanden:
  `bouw/buitendingen.py`, `src/buiten.js`, `bouw/model.py`.
- `Afgerond` **Straatnaamborden en komborden in het land rond Maartensdijk.** (Claude). Bestand: `bouw/buitennamen.py`.
- `Afgerond` **Doorrijden naar Hollandsche Rading en Hilversum.** (Claude). De onzichtbare muur is weg: lopen, rijden en landen kan
  nu tot de rand van Hilversum en in Lage Vuursche, met straatnamen, verkeer, strepen en kaart. Het land komt pas binnen als je
  die kant op gaat of de grote kaart opent. Bestanden: `bouw/noord.py`, `src/noord.js`, `src/buiten.js`, `src/wegennet.js`,
  `src/kaartland.js`, `test/noord.mjs`.
- `Afgerond` **Wegwijzers in het land rond Maartensdijk.** (Claude). De plekken komen uit de BGT. Wat erop staat is uitgerekend:
  elke arm wijst de kant op waar je het snelst bent, met de afstand over de echte wegen. Langs fietspaden zijn ze wit met rood.
  In het noorden staan nu ook straatnaamborden en komborden. Bestanden: `bouw/wegwijzers.py`, `bouw/model.py`, `src/motor.js`.
- `Afgerond` **Rode fietspaden en kantstrepen in het land.** (Claude). Elke weg, stoep en elk pad buiten het dorp komt nu met
  zijn echte vorm en materiaal uit de BGT: rood asfalt, klinkers, tegels, grind of zand, met de bermen ertussen. Welke
  fietspaden rood zijn komt van de luchtfoto. Fietspaden hebben streepjes, doorgaande wegen kantstrepen. Bestanden:
  `bouw/wegsoort.py`, `bouw/buiten.py`, `src/omgeving.js`, `src/buiten.js`, `src/strepen.js`, `test/noord.mjs`.
- `Afgerond` **Scherpe tuinen en erven in het land.** (Claude). Waar een tuin of plantsoen ligt komt uit de BGT, wat erin ligt uit
  de luchtfoto en infrarood: gazon, struiken, aarde, tegels en klinkers, met rechte randen langs het huis. Bestanden:
  `bouw/erfland.py`, `bouw/wegsoort.py`, `src/omgeving.js`, `src/groen.js`, `test/noord.mjs`.
- `Afgerond` **Mooiere huizen buiten het dorp.** (Claude). Pannendaken met overstek en goot, schoorstenen op de nok, en per huis
  eigen kozijnen, ramen met roedes, luiken of gordijnen en een voordeur. Goten en schoorstenen worden alleen dichtbij getekend. De
  huizen zelf hebben hun echte vorm, de ramen en deuren zijn verzonnen. Bestanden: `bouw/buiten.py`, `src/buiten.js`.
- `Afgerond` **Struiken in de tuinen buiten het dorp.** (Claude). Waar de luchtfoto struiken en borders ziet, staan nu dezelfde
  struiken als in het dorp. Ze worden pas neergezet als je in de buurt bent, zonder extra bestand. Bestanden: `src/struiken.js`,
  `src/groen.js`, `src/motor.js`, `test/noord.mjs`.
- `Afgerond` **Echt bos, heide en akkers in het land.** (Claude). Waar loofbos, naaldbos, heide en bouwland ligt komt uit de BGT.
  In het bos ligt blad en mos met jonge struiken, in het naaldbos staan grove dennen, op de heide staat struikheide en op een
  akker lopen rijen. De den is in code gemaakt. Bestanden: `bouw/erfland.py`, `bouw/wegsoort.py`, `bouw/naald.py`, `src/den.js`,
  `src/omgeving.js`, `src/groen.js`, `src/struiken.js`, `test/noord.mjs`.
- `Afgerond` **Een echte spoorbaan en riet langs de sloten in het land.** (Claude). Buiten het dorp ligt het spoor op een bed van
  ballast, met bielzen en rails met hoogte, en groeit er geen gras meer doorheen. Langs het water staat op veel plekken riet, en
  bloeiende struiken staan alleen nog bij huizen. Waar het riet staat is verzonnen. Bestanden: `src/trein.js`, `src/groen.js`,
  `src/struiken.js`, `bouw/wegsoort.py`, `test/noord.mjs`.
- `Afgerond` **Spoorwegovergang passeerbaar.** De grens van het speelveld lag precies op de rails, dus alles ten westen van het spoor
  zat op slot, ook de Tolakkerweg. Die grens ligt nu aan de rand van het dorp. De rails zelf zijn dicht, behalve in de
  Dorpsweg, en een dichte slagboom houdt je tegen. Getest te voet, op de fiets, met de auto en met de trekker (Claude).
  Bestanden: `bouw/kaart.py`, `test/meer.mjs`.

- `Afgerond` **Iconische spoorbovenleiding van Maartensdijk.** De stalen masten zijn vervangen door de betonnen spitsbogen over
  beide sporen, die in het echt een rijksmonument zijn: open en gesloten, met de stalen V, isolatoren, draagkabel en
  hangers. De 21 bogen langs het dorp staan op hun echte plek, afgelezen van de luchtfoto; verderop loopt de rij gelijkmatig
  door. De hoogte van de boog is geschat uit de schaduw (Claude). Bestanden: `src/bovenleiding.js`, `bouw/spoor.py`.

- `Afgerond` **Desktop standaard op hoogste beeldkwaliteit (hoge prioriteit).** Wie nog niets koos, begint op de computer
  op Zeer hoog. Houdt de computer dat niet bij, dan gaat hij zelf terug naar Hoog of Normaal. Een eigen keuze en de
  telefoon zijn niet veranderd (Claude). Bestand: `src/app.js`.

- `Afgerond` **Afwerking van gewone huizen.** Gemetselde randen boven de ramen, regenpijpen, luifels en lampen bij de voordeur,
  bij een deel van de huizen zonder voordeur alsnog een deur, en geen kieren of witte lijntjes meer in rijen daken (Claude). Bestanden:
  `bouw/afwerking.py`, `bouw/huis.py`, `bouw/los.py`.
- `Afgerond` **De wereld naast de luchtfoto gelegd (hoge prioriteit).** Wens van Wim. Twintig vakken van boven vergeleken met de
  nieuwste open luchtfoto. Weilanden hebben nu de kleur van het voorjaar in plaats van een droge zomer, en de naad ten noorden
  van het dorp valt bijna weg. Op 47 schuren en loodsen kloppen de kleur, de lichtstraten, de lichtplaten en de grote velden
  zonnepanelen (Claude). Bestanden: `bouw/omgeving.py`, `bouw/schuurdak.py`, `bouw/luchtfoto.py`, `src/wereld.js`.
- `Afgerond` **Erven met de vlekken van de luchtfoto.** Vervolg op de vorige. Brede erven van beton en steenslag hebben nu lichte
  en donkere plekken, zandbakken en sporen op hun echte plek, in plaats van een egale vloer (Claude). Bestanden:
  `src/wereld.js`, `bouw/omgeving.py`.
- `Afgerond` **Paden en sloten buiten het dorp.** Ruim 600 onverharde paden en bijna 700 greppels uit de open kaart liggen nu op
  hun plek. De grond van het dorp stopt bij de dorpsrand; hij lag 150 meter over het land heen en gaf daar een naad en bruine
  strepen (Claude). Bestanden: `bouw/buiten.py`, `bouw/omgeving.py`, `bouw/bodem.py`.
- `Afgerond` (Claude) **Rechte randen aan erven.** Opritten, terrassen en paden hebben rechte randen, langs of dwars op het huis. Wat
  op de luchtfoto echt rond of schuin loopt, blijft zo. Bestand: `bouw/tuin.py`.
- `Afgerond` (Claude) **Zonnepanelen op donkere daken.** Op 171 daken liggen nu de panelen die `bouw/dakfoto.py` niet kan zien, met de
  hand van de luchtfoto gehaald. Panelen op noordkanten, op dakkapellen en op heel onduidelijke daken ontbreken nog. Bestanden:
  `bouw/bronnen/zonnepanelen.json`, `bouw/huis.py`.
- `Afgerond` **Daken zoals ze echt zijn.** Van elk huis zijn de soort dakpan en de zonnepanelen uitgelezen uit de open luchtfoto.
  Zonnepanelen op noordkanten en platte daken worden nog niet herkend (Claude). Bestanden: `bouw/dakfoto.py`, `bouw/huis.py`.
- `Afgerond` **Drie huizen naar het echt.** Het houten huisje tegenover het Maertensplein is babyblauw, de buurman licht, en de
  lange bungalow aan de Tolakkerweg heeft gele steen, dakramen en een laag muurtje (Claude). Bestanden: `bouw/recept.py`,
  `bouw/tabel_dorpsweg.py`.
- `Afgerond` **Ruimte en kwaliteit in alle straten.** De auto's van anderen zijn 10% kleiner, staan dichter langs de stoeprand en
  laten bijna overal 4,2 meter weg vrij. Goten, straatkolken, putdeksels en slijtage in de straat, en verkleuring in de
  gevels (Claude). Je eigen auto is even groot gebleven. Bestanden: `bouw/straatwerk.py`, `bouw/ding.py`, `bouw/bodem.py`,
  `src/dingen.js`, `src/verkeer.js`, `src/wereld.js`.
- `Afgerond` (Claude, 26-12-2026) **Putdeksels en straatkolken heel.** Ring en deksel lagen op dezelfde hoogte en schenen door elkaar
  heen. Nu ligt het deksel boven, met noppen en twee gaten voor de haak, en de spijlen van een kolk ook. De betonnen rand is niet
  meer groen. In `src/wereld.js` en `test/scherp.mjs`.
- `Afgerond` (Claude, 26-12-2026) **Dakkapellen zonder raam.** 274 dakkapellen waren een kaal vlak, omdat hun onderkant in de open data
  scheef ligt. Ze hebben nu ramen, met een rechte onderkant en pannen eronder. In `bouw/huis.py` en `public/data`.
- `Aan het werk` (Claude, branch `claude/voegen`, sinds 26-12-2026) **Blauwe voegen in witte muren.** Buiten het dorp ligt de tekening
  van rode baksteen ook op witte en grijze muren, en dan worden de voegen blauwgroen. Bestand: `src/buiten.js`.
- `Aan het werk` (Claude, branch `claude/veldpad`, sinds 26-12-2026) **Klinkers en plantvakken midden in de polder.** Elk erf buiten het dorp
  wordt gelezen als een tuin, ook een grindpad door het land. Ver van een huis hoort daar grind of zand. Bestanden:
  `bouw/erfland.py`, `public/data/buiten_soort.bin` en `noord_soort.bin`.
- `Afgerond` (Claude, 26-12-2026) **Race: een tegenstander rijdt door de camera.** Komt een andere auto tussen de camera en jouw auto, dan
  vervaagt hij, met zijn schaduw. Vanaf je stoel zie je iedereen gewoon. In `src/racebeeld.js`, `src/dingen.js` en `test/race.mjs`.
- `Afgerond` (Claude, 26-12-2026) **Race: sneller bijsturen bij drukte.** Staat er te veel in beeld, dan wordt het nu binnen een halve
  seconde lichter in plaats van na twee seconden. De spiegeling in de lak en een stuk schaduw komen dan om de beurt. In
  `src/groen.js`, `src/motor.js` en `test/rijlicht.mjs`.
- `Afgerond` (Claude, 26-12-2026) **Samen racen: echt tegelijk starten.** Na een hapering bij het laden startte een speler soms een halve
  seconde later dan de ander. Tijdens het aftellen wordt de start nu bijgesteld. In `src/samenrace.js`, `src/samenspel.js` en
  `test/samenrace.mjs`.
- `Afgerond` **Grote gebouwen kloppen.** Een stuk of tien stallen, loodsen en een rij woningen stonden als school of flat in het
  dorp. De soort is nu per gebouw afgelezen van de luchtfoto. Bedrijfshallen, stallen, scholen, clubhuizen en woongebouwen
  hebben elk hun eigen gevel, en stallen hebben lichtplaten in het dak (Claude). Bestanden: `bouw/groot.py`,
  `bouw/tabel_groot.py`, `bouw/gevel.py`, `bouw/huis.py`.
- `Afgerond` **Oude rieten boerderijen.** Riet is geen plat vlak met een rietplaatje meer, maar een dikke kap: rond op nok en
  hoeken, met een gesneden rand, vorsten in specie en mos op het noorden. De vier grote boerderijen langs de Dorpsweg hebben hun
  eigen gevel, op maat van oude en nieuwe foto's: elk raam met zijn ruitjes, luiken, muurankers, strekken en staldeuren. Een
  ervan, met het hoogste voorhuis van het dorp, stond er als kale stal. Ook negen kleinere rieten huizen gingen mee (Claude).
  Bestanden: `bouw/riet.py`, `bouw/boerderij.py`, `src/wereld.js`, `test/boerderij.mjs`. De achterkanten zijn een aanname.
- `Afgerond` (Claude) **De voorgevel van de witte boerderij in het eerste stuk van de Dorpsweg.** De voordeur zit links, met vijf
  ramen van 3x4 ruiten ernaast en drie zwarte blokken boven elk raam. De precieze plek van de deur en de ramen langs de gevel is
  geschat. Bestand: `bouw/wittegevel.py`.
- `Afgerond` **Stuwtjes en leilinden langs de Dorpsweg.** In de sloot staan twee kleine stuwen uit de 19e eeuw, met een houten
  schot tussen ijzeren stijlen, een rol met kettingen, een wiel en een dakje. Bij de kerk staan vier leilinden en voor de rieten
  boerderij twee geknotte (Claude). De plekken komen uit de basiskaart en de luchtfoto, de maten zijn geschat. Bestanden:
  `src/dorpswegje.js`, `src/groen.js`, `test/dorpsweg.mjs`.
- `Aan het werk` (Claude Opus 5.6, branch `claude/boerderijen-winkels`, sinds 25-12-2026: nu de winkels) **Algehele
  gebouwenkwaliteit verbeteren (hoogste prioriteit).** Open: winkels en de huizen die `python test/gevels.py` nog meldt. Maak
  het hele dorp herkenbaarder: gevels, ramen, deuren, materialen, kleuren en verhoudingen. Gebruik echte referenties en bewaak
  prestaties op telefoons.
- `Afgerond` **Hoge muren zonder raam boven.** Bij 38 huizen was een hoog stuk van de voorkant boven helemaal dicht, onder meer
  in de Prinsessenbuurt, de Dr. J.J.F. Steijlingweg en de Planetenlaan. Daar zit nu een raam in de stijl van het huis
  (`bouw/los.py`). `python test/gevels.py` meldt zulke muren voortaan ook (Claude).
- `Afgerond` **Opritten en planten zoals ze er nu bij liggen.** Wens van Wim. Opritten, terrassen, gras, borders, heggen en
  struiken zijn niet meer geraden, maar per kwart meter afgelezen van de luchtfoto van 2026, de infraroodfoto en de hoogtekaart
  (Claude). Bestanden: `bouw/erffoto.py`, `bouw/tuin.py`, `bouw/wegfoto.py`. De soort plant is niet te zien en blijft een
  aanname, net als welke auto waar staat. Onder groene bomen en in diepe schaduw is de foto minder zeker.
- `Afgerond` **Tuinen zoals ze echt liggen.** Gras, tegels en de kleur ervan komen per tuin van de open luchtfoto. Heggen en
  schuttingen staan waar de hoogtekaart ze meet, laag of hoog, en waar niets staat blijft het open (Claude). Bestanden:
  `bouw/tuin.py`, `bouw/wegfoto.py`, `bouw/hoogte.py`.
- `Afgerond` **Bomen op hun echte plek en hoogte.** Ruim 7.600 bomen in tuinen, bos en weiland en 2.000 straatbomen staan en
  zijn zo hoog als op de open hoogtekaart van Nederland (AHN). De soort is een schatting uit hoogte en breedte (Claude).
  Bestanden: `bouw/hoogte.py`, `bouw/ding.py`.
- `Afgerond` **Licht en kleur zoals het dorp echt is.** De kleur van ruim 1.500 stukken straat en stoep is gemeten op de open
  luchtfoto. De zon is geen zonsondergang meer, het groen is niet meer fel en schaduwen zijn beter te zien. Alleen bij de
  kerk is de hele Dorpsweg nog rood, zoals in het echt (Claude). Bestanden: `bouw/wegfoto.py`, `bouw/bodem.py`,
  `src/glsl.js`, `src/groen.js`, `src/wereld.js`.
- `Afgerond` **Snelheid nauwkeurig regelen.** De auto en de trekker trekken geleidelijk op, en hoe ver je het gas intrapt
  bepaalt ook hoe hard je gaat: met weinig gas rij je stapvoets. De joystick remt nu ook geleidelijk (Claude). Bestanden:
  `src/auto.js`, `src/boer.js`, `src/rit.js`, `test/rijden.mjs`. Alleen nagebootst getest; de trekker heeft nog geen kar.

- `Afgerond` **Je eigen fiets in beeld.** Een zwarte Hollandse stadsfiets, zonder merknaam: je ziet je handen op het stuur, het stuur
  draait en de fiets helt mee in de bocht, je benen trappen. Met C kijk je van achteren. Na het afstappen blijft hij op zijn
  standaard staan (Claude). Bestanden: `src/eigenfiets.js`, `src/speler.js`, `bouw/fiets.py`, `test/fiets.mjs`. Op de telefoon
  alleen nagebootst getest.

- `Nieuw` **Automatisch publiceren naar Netlify (hoge prioriteit).** Zorg dat iedere samengevoegde spelupdate op `main`
  automatisch wordt gebouwd en gepubliceerd op de bestaande Netlify-site. Controleer de Git-koppeling, buildinstellingen
  en productiebranch; verifieer na een wijziging dat de nieuwe versie daadwerkelijk online staat. Meld eventuele ontbrekende
  Netlify-toegang aan de beheerder. Geen handmatige upload per update.
  Uitgezocht op 25-12-2026: de site staat stil op een versie van 24 december, van na #25 en voor #28. De proefversies bij
  pull requests worden wel gebouwd, dus het bouwen lukt.
  In Netlify gekeken (Claude, 25-12-2026): de koppeling en de productiebranch `main` kloppen en er staat niets op slot. De site is
  gepauzeerd omdat het gratis verbruik op is: 300 credits per maand, en een publicatie kost er 15. Dat zijn er dus hooguit twintig
  per maand, en wij voegen er meer dan honderd per dag samen. GitHub Pages werkt zichzelf sinds 25 december wel bij, bij elke
  samenvoeging. Leendert kiest: dat zo houden (dan moet de repo openbaar blijven), of betalen bij Netlify.

- `Afgerond` **Dorpskerk: kerktoren verbeteren.** De toren is opnieuw gebouwd op de maat van de kaart, vijf bij vijf meter, met
  hoogten die zijn nagemeten op een foto: achtkante leien spits, omloop met hek, galmgaten met borden, spitsboognissen, muurankers,
  westingang, vlaggenmast, kruis en haan. De wijzers staan op de echte tijd. De rest van de kerk ging mee: strakke daken met leien
  in plaats van pannen, topgevels, steunberen, goten en de ramen van het koor (Claude). Bestanden: `bouw/kerkmaat.py`,
  `bouw/kerk.py`, `bouw/leien.py`, `src/torenklok.js`, `test/toren.mjs`. Geschat en nog niet met een foto vergeleken: de zuidkant
  van de toren, de hoogte van het traptorentje en de ramen van het schip.
- `Afgerond` **Telefoon standaard horizontaal.** Bij het begin gaat de telefoon op volledig scherm en liggend waar de
  browser dat toelaat. Staat hij daarna nog rechtop, dan vraagt een blokje om hem te draaien, dat je kunt wegtikken
  (Claude). Bestanden: `src/liggend.js`, `public/index.html`, `public/stijl.css`. Alleen nagebootst getest, nog niet op
  een echte iPhone of Android.
- `Afgerond` **Luxe moderne trekker (hoge prioriteit).** Een grote trekker van 300 pk om zelf mee te rijden, zonder merk: glazen
  cabine, schermen met meters en kaart, een stuur dat meedraait en 60 km/u. Stap met X in en wissel met Y, of met de knop met
  de pijltjes, tussen de grote en de oude. Je keuze blijft bewaard. Balen halen, racen en samen spelen werken met allebei
  (Claude). Bestanden: `bouw/grotetrekker.py`, `src/boer.js`, `src/rit.js`. Een nieuwe trekker erbij is een regel in `VORMEN` in
  `src/boer.js`. De grote klinkt anders en heeft een turbo die fluit. Met de controller wissel je met LB.
- `Afgerond` **Balen halen met de trekker.** In het land en op de erven liggen honderd ronde balen hooi en stro, op de kaart
  zijn het gele stippen. Koppel achter de trekker de balenwagen aan, laad met de kraan tot acht balen, rijd ze naar de
  groene schuur en kiep ze daar. De lading ligt op de wagen, rolt eraf en blijft liggen, en een losse baal duw je weg.
  Met toetsen, met knoppen op de telefoon en met de controller. Op de kaart staat een nieuwe plek, Hooiland (Claude).
  Bestanden: `src/balen.js`, `src/balenwagen.js`, `src/kraan.js`, `src/kar.js`, `src/baalbeeld.js`, `src/balenklus.js`,
  `src/boer.js`, `bouw/balen.py`, `test/balen.mjs`. Alleen nagebootst getest: niet op een echte telefoon, en het geluid is
  nog niet beluisterd. De wagen hangt achter de gewone trekker, de Fendt is er nog niet.

- `Nieuw` **Testen op echte telefoons.** Ligt de joystick goed onder je duim, is alles leesbaar, werkt het liggend en staand?
  Probeer ook de knoppen voor de helikopter en de auto. Bestanden: `src/speler.js`, `src/app.js`, `public/stijl.css`.
  Klaar als het op een iPhone en een Android prettig loopt. Tot nu toe alleen nagebootst in een browser.
- `Afgerond` **Overal onder de grens voor driehoeken.** Op stand Normaal mogen er 450.000 in beeld zijn. Bij 22 van de 420
  gemeten blikken waren het er meer. Bomen die niet in beeld vallen worden niet meer getekend, het beeld is gelijk (Claude).
  Bestanden: `src/groen.js`, `test/driehoeken.mjs`.
- `Afgerond` **Ook met verkeer onder de grens (hoge prioriteit).** In het echte spel stonden er op stand Normaal tot 550.000
  driehoeken in beeld, want auto's, treinen, eenden en de A27 werden ook getekend als ze achter je waren. Dat gebeurt niet meer,
  en trekker, eenden, wandelaars en vrachtwagens zijn in de verte grover. Nu blijft het onder de 450.000 en het beeld is gelijk
  (Claude). Bestanden: `src/inbeeld.js`, `src/verkeer.js`, `src/snelweg.js`, `src/trein.js`, `src/voertuig.js`, `test/leven.mjs`.
- `Afgerond` **Spiegeling op geparkeerde auto's.** Op de motorkap en de ruiten zat een gerafelde lichte rand, alsof er sneeuw op
  lag. De lak is nu glad en de horizon erin loopt vloeiend door, ook bij het verkeer (Claude). Bestanden: `src/dingen.js`,
  `test/lak.mjs`.
- `Afgerond` (Claude, 25-12-2026) **Koeien die op koeien lijken.** Ze hebben een echte vorm met kop, oren, schoft, uier en hoeven, en
  vlekken met een vloeiende rand. Drie grazen, twee staan en een ligt; twee zijn roodbont. In `bouw/koe.py`, `bouw/model.py` en
  `src/dingen.js`.
- `Afgerond` (Claude, 25-12-2026) **Ook tussen de kijkpunten onder de grens voor driehoeken.** Langs alle wegen gemeten: het hoogste
  was 521.000, nu 446.000. Hout van bomen verderop is lichter, struiken en losse dingen buiten beeld worden niet getekend, en midden
  in een bosje begint het lichtere model eerder. In `src/groen.js`, `src/dunner.js`, `src/dingen.js` en `test/driehoeken.mjs`.
- `Afgerond` (Claude, 25-12-2026) **Fietsenrekken en speeltoestellen echter.** Echte fietsen in het rek, met spaken, spatborden en soms
  een krat of mand. Het bushokje heeft helder glas. Banken, afvalbakken, brievenbussen, de glijbaan, de schommel en het klimrek zijn
  opnieuw gemaakt, en er is een wipkip. In `bouw/straatding.py` en `bouw/model.py`.
- `Afgerond` (Claude Opus 5.6, 25-12-2026) **Huizen heel ver weg zuiniger.** Wie op de grond staat, krijgt op stand Normaal
  verder dan 420 meter alleen nog daken en hele muren. Dat scheelt 23.000 tot 33.000 driehoeken per blik. In zeven proefbeelden
  van twee miljoen beeldpunten waren er hooguit 41 anders. In `src/laad.js`, `src/wereld.js` en `test/driehoeken.mjs`.
- `Afgerond` (Claude, 25-12-2026) **Op een trage laptop meteen soepel (hoge prioriteit).** Wens van Wim. Op Automatisch schakelt een
  trage computer nu na ruim drie seconden terug in plaats van na vijftien, en ook onder vijf beelden per seconde. Wat lukte, onthoudt
  hij een week. De standaard blijft Zeer hoog en een eigen keuze blijft staan. In `src/soepel.js`, `src/app.js` en `test/ui.mjs`. Nog
  niet gemeten op een echte trage laptop.
- `Nieuw` **Snelheid meten op een oudere laptop en een telefoon.** Kies in de site Meer, dan Meet de snelheid. Na een halve
  minuut staat er een uitslag die je kunt kopieren. Zet hem in een issue. Loopt het ergens niet soepel, dan pas je
  `STAND` in `src/motor.js` aan.
- `Nieuw` **Luisteren.** Het geluid van de rotor, de motor, de toeter, de koeien en de klok is gemeten, maar nog niet door
  iemand beluisterd. De trein en de bel van de overweg ook niet. Klinkt iets raar of te hard, schrijf op wat.
  Bestand: `src/geluid.js`.
- `Afgerond` **Controle bij elke pull request.** GitHub Actions draait `npm ci`, `npm run build` en `prettier --check` (Codex).
  Bestand: `.github/workflows/controle.yml`.

## Verbeteren

- `Aan het werk` (Codex voor Wim, branch `codex/pandcontrole`, sinds 26-12-2026) **Controleer en vul ontbrekende panden aan met BAG en dakhoogtes.** Begin bij de Bantamlaan. Controleer de bestaande geometrie en handmatige correcties vóór toevoeging.

- `Afgerond` **Een echte bosbodem in het land.** (Claude). In het loofbos en het naaldbos staan varens in groepen en liggen
  omgevallen stammen, stronken en dode takken. Ze kleuren mee met de seizoenen, en over een stam loop of rijd je niet heen.
  Waar precies is verzonnen. Bestanden: `src/bosbodem.js`, `src/leven.js`, `src/struiken.js`, `test/noord.mjs`.
- `Afgerond` (Claude) **Verborgen grapjes en Easter eggs.** Er zitten er een paar in het dorp, met een beloning voor wie doorzoekt. Waar en hoe staat hier met opzet niet. De koeien in de wei loeien nu ook weer; door een fout deden ze dat nooit. Bestanden: `src/grapjes.js`, `src/grapbeeld.js`, `src/grapbezoek.js`, `src/dingen.js`, `src/leven.js`.

- `Afgerond` **Controller in elk scherm.** Hij werkt nu ook op het startscherm en op de kaart: met het kruisje en A kies
  je een knop of een plek, B sluit de kaart (Claude). Bestand: `src/app.js`. Alleen nagebootst getest.
- `Afgerond` **Rennen op de telefoon.** Sleep de duim voorbij de rand van de joystick; op de fiets trap je dan door (Claude).
  Bestand: `src/speler.js`. Alleen nagebootst getest.
- `Afgerond` **Geen slow motion op trage apparaten.** Het spel loopt nu tot 4 beelden per seconde op echte tijd; auto,
  helikopter en F-35 rekenen daarbij in kleine stappen. Een muur duwt de helikopter bij elke beeldsnelheid even hard weg
  (Claude). Bestanden: `src/stappen.js`, `src/app.js`, `src/auto.js`, `src/heli.js`, `src/f35.js`, `src/voetbal.js`.
- `Afgerond` **Plek voor meer bewegende dingen, met een trekker als eerste.** Er is plek voor 31 nummers, 26 tot en met 31 zijn
  vrij. Over de Dorpsweg rijdt een trekker met kipper, auto's halen hem in (Claude). Bestanden: `src/beeld.js`,
  `src/trekker.js`, `src/verkeer.js`, `bouw/trekker.py`.
- `Afgerond` **Motorgeluid voor de trekker.** Een zware diesel, ook van de trekker op de Dorpsweg (Claude). Bestanden:
  `src/geluid.js`, `src/app.js`.
- `Afgerond` **Zelf rijden met de trekker.** Een knop naast de auto, of toets X, met zeven camera's (Claude). Bestanden:
  `src/boer.js`, `src/auto.js`, `src/rit.js`, `src/camera.js`, `src/app.js`.
- `Afgerond` **Kipper achter je eigen trekker.** Koppel met B de balenwagen af en druk nog een keer: dan komt de kipper erachter,
  vol gras. In een weiland gaat de bak omhoog, de klep open en komt er een hoop op de grond (Claude). Bestanden:
  `src/kipper.js`, `src/kipklus.js`, `bouw/trekker.py`, `test/kiepen.mjs`. Nog niet door mensen gespeeld.
- `Afgerond` **Even water na een verre sprong.** Wie vlak na de start via de kaart ver weg sprong, zag daar water met losse
  struiken. Dat stuk laadt nu eerst, en de waas blijft staan tot het er is, hooguit negen tellen (Claude). In `npm run beeld`
  zie je het nog wel bij de tweede plek; gebruik daar `ALLES=1`. Bestanden: `src/motor.js`, `src/app.js`, `test/sprong.mjs`.
- `Aan het werk` (Codex, branch `codex/terrein`, sinds 26-12-2026) **Terrein als eigen onderdeel.** Haal botsen, hoogte en straatnamen uit `src/motor.js`.
- `Afgerond` (Claude, met akkoord van Wim) **Je speelt je niet meer vast na de eerste missie.** De trekker blijft altijd te leen.
  Na de eerste acht balen levert elke baal €25 op, en €40 met je eigen trekker. Races en het ringenspel betalen ook, en de eerste
  keer winnen of een level halen telt extra. Wie al vastzat, kan meteen verder. De bedragen staan bovenaan `src/progressie.js`.
  Bestanden: `src/progressie.js`, `src/app.js`, `src/racescherm.js`, `src/ringscherm.js`, `test/progressie.mjs`.
- `Afgerond` **Auto's in het dorp echter.** De spiegeling in dak en ruiten is glad, naden en lampranden zijn dunne lijnen, en
  onder elke auto is het donker, zodat hij op de straat staat (Claude). Bestanden: `src/dingen.js`, `src/autovlek.js`,
  `test/lak.mjs`.
- `Afgerond` **Druk verkeer onder de driehoekengrens.** Op de Dorpsweg stonden er met verkeer in beeld vaak meer dan 450.000
  driehoeken. Wordt het op Normaal te druk, dan gaan bomen en struiken stapje voor stapje iets eerder naar hun lichtere model,
  en later langzaam terug (Claude). Bestanden: `src/groen.js`, `src/motor.js`, `test/drukte.mjs`.
- `Afgerond` **App opsplitsen: de kaart.** De grote kaart heeft een eigen bestand en `src/app.js` is ruim 220 regels korter. Het
  spel verandert niet (Claude). Bestanden: `src/kaart.js`, `src/app.js`, `test/kaart.mjs`.
- `Afgerond` (Claude, 26-12-2026) **Rijden en racen onder de driehoekengrens.** In de race stonden er op Normaal 650.000 tot 895.000
  driehoeken in beeld, nu gewoonlijk 400.000 tot 450.000. De schaduw van je eigen auto en de spiegeling in de lak tekenen veel minder, balen
  tellen alleen mee in de schaduw als ze dichtbij liggen, en bij drukte worden huizen en losse dingen in de verte eerder
  eenvoudiger. Op het moment dat de schaduwkaart opnieuw wordt getekend zijn het er nog wel meer. In `src/voertuig.js`,
  `src/wereld.js`, `src/groen.js`, `src/motor.js`, `src/baalbeeld.js` en `test/rijlicht.mjs`.
- `Afgerond` (Claude, 26-12-2026) **De schaduwkaart verversen zonder hikje.** Rijd je hard, dan werd de schaduwkaart een paar keer
  per seconde in een keer opnieuw getekend, met tot 610.000 driehoeken in dat ene beeld. Nu groeit de volgende kaart in vijf
  beelden, eerst de huizen en dan de bomen, en wordt hij pas gebruikt als hij af is. In de gemeten stukken race is het hoogste beeld nu 477.000. In `src/motor.js` en `test/rijlicht.mjs`.
- `Afgerond` (Claude, 26-12-2026) **Het beton van de viaducten echter.** Onder de A27 bij de Dorpsweg was het beton een wazig vlak. Nu
  liggen er liggers naast elkaar met naden en vochtplekken, en op de landhoofden zie je strepen van de regen en de naden van de
  bekisting. Ook bij de andere viaducten. De verdeling is een aanname. In `src/glsl.js`, `src/wereld.js`,
  `src/rijdekbeeld.js` en `test/a27.mjs`.
- `Afgerond` (Claude, 26-12-2026) **Berken met echte bast.** De stam had strakke zwarte en witte ringen, als een slagboom. Nu zijn het
  korte streepjes op willekeurige plekken, donkere vlekken waar een tak zat en een ruwe, donkere voet. In `src/groen.js` en
  `test/seizoen.mjs`.
- `Afgerond` **Gras en heggen in de winter.** (Claude). In de sneeuw zie je alleen nog vaag het gras eronder, geen donkere takjes
  meer. Op heggen buiten het dorp blijft sneeuw liggen, en ze zijn in de zomer minder fel. Bestanden: `src/groen.js`,
  `src/buiten.js`, `test/seizoen.mjs`.
- `Afgerond` **Riet langs de sloten.** (Claude). Stengels met afhangend blad en pluimen, dicht op elkaar langs de waterkant. In de
  herfst en winter wordt het strogeel en blijft het staan. Bestanden: `src/groen.js`, `test/noord.mjs`.
- `Afgerond` **Gras van bovenaf.** (Claude). Vanuit de trekker, de camera achter de auto en de helikopter zie je nu gewoon gras en
  geen donkere takjes, en de grond verderop herhaalt zich niet meer. Bestanden: `src/groen.js`, `src/omgeving.js`,
  `test/noord.mjs`.
- `Aan het werk` (Claude, branch `claude/sneeuwwei`, sinds 26-12-2026) **Sneeuw op de wei zonder grijze plekken.** Om je heen is de
  wei in de winter grijzer dan verderop, met witte gaten erin. Bestanden: `src/groen.js`, `test/noord.mjs`.
- `Nieuw` **App opsplitsen: menu en beeldkwaliteit.** Haal die ook uit `src/app.js`.
- `Afgerond` **Speltests automatisch op GitHub.** Draaien bij elke pull request die de site of de tests raakt (Claude).
  De langste ronde liep tegen de grens van twintig minuten en is daarom in tweeën gesplitst; elke test draait nog.
  Bestand: `.github/workflows/speltests.yml`.

## Samenwerken

- `Afgerond` **Basisinstructie** met architectuur, kwaliteitseisen en checklist (Claude). Bestand: `docs/sdd.md`.
- `Afgerond` **Afspraken voor werken vanuit een fork** (Claude). Bestand: `AGENTS.md`.
- `Afgerond` **Afspraken voor samenvoegen en de takenlijst**, met drie statussen (Claude). Bestanden: `AGENTS.md`,
  `docs/klussen.md`.

## Vliegen en rijden

- `Afgerond` (Claude) **Overweg bij station Hollandsche Rading.** De weg over het spoor was dicht voor verkeer en de rails sneden hem
  door. Nu ligt er een overweg met lampen, bel en slagbomen, en rijden auto's en fietsers er weer overheen. Voor rood wachten ze.
  Test: `node test/overweg.mjs`. Bestanden: `src/trein.js`, `src/buitenverkeer.js`, `src/wegennet.js`.
- `Afgerond` (Claude) **Zelf de trein rijden.** Kies in Meer "Zelf de trein rijden", of druk op E op het perron. Je rijdt langs het
  dorp of vanuit Hilversum naar station Hollandsche Rading, met gas, rem, fluit en een kijkje van buiten. De overweg gaat voor je
  dicht. Je verdient sterren met goed stoppen, precies stoppen en op tijd zijn. Het station heeft nu de twee echte perrons, waar je
  ook kunt lopen. Bestanden: `src/machinist.js`, `src/machinistbezoek.js`, `src/cabine.js`, `src/perron.js`, `test/machinist.mjs`.
- `Afgerond` **Maak twee gedetailleerde 3D-modellen voor boerderijmissie 2.** Een zelfrijdende maïshakselaar met maïsbek,
  draaiende trommels, hoge cabine en een uitwerppijp die draait en een klep heeft, en een hoge gele kipper met opzetstukken,
  schuine ribben, rood chassis, dissel, steunpoot, twee assen, cilinder en achterklep. Allebei zonder merk (Claude). De kipper
  is gemaakt naar de beschrijving; de voorbeeldfoto was er niet bij, dus vergelijk ze nog. Kleur en binnenkant van de hakselaar
  zijn verzonnen. Ze staan nog nergens in het dorp. Voor missie 2: `GeleKipper` koppelt en kiept als `Kipper` en `mond` is de
  plek waar het haksel in moet. Bij `Hakselaar` zet je de standen in `wil`, richt je de pijp met `richt(x, z)` en geeft
  `straal` waar het haksel uitkomt. De hakselaar heeft geen eigen bewegingsnummer, want er is er geen meer vrij. Bestanden:
  `bouw/hakselaar.py`, `bouw/gelekipper.py`, `src/hakselaar.js`, `src/gelekipper.js`, `test/oogstmachines.mjs`.
- `Nieuw` **De hakselaar en de gele kipper in de werkplaats tonen.** Kan zodra de werkplaats in `dev/` op `main` staat:
  zet ze erbij in `dev/werktuigen.js`.

- `Afgerond` **Helikopter** met zeven camerastanden, zelf landen en een cockpit met werkende klokken (Claude).
- `Afgerond` **Auto** met zeven camerastanden, interieur, versnellingen en botsen (Claude).
- `Afgerond` **Aan de horizon**: de hoogspanningslijn ten zuiden van het dorp, de Domtoren en twee zendmasten langs de A27
  (Claude). Bestand: `src/bakens.js`.
- `Afgerond` **F-35.** Idee van Wim: zelf vliegen met een F-35B. Hij stijgt recht omhoog op, haalt ruim 800 km/u en landt zelf
  (Claude). Bestanden: `src/f35.js`, `src/heli.js`, `src/voertuig.js`, `src/geluid.js`, `bouw/f35.py`.
- `Afgerond` **F-35 echter.** Wens van Wim: groene meters zoals in de helm van de vlieger (snelheid, Mach, g, hoogte, koers),
  laagvliegen dat zelf over de daken scheert, een naverbrander tot 1300 km/u met bulderend en knetterend geluid, een knal door
  de geluidsmuur, flares met rook, en damp aan de vleugels (Claude). Bestanden: `src/f35.js`, `src/flares.js`, `src/helm.js`,
  `src/geluid.js`, `src/camera.js`, `src/app.js`.
- `Afgerond` **Chinook.** Idee van Wim: een grote transporthelikopter met twee rotors die door elkaar draaien. Zwaarder en
  trager dan de helikopter, met een knop, toets K, zes camera's en eigen geluid (Claude). Bestanden: `src/chinook.js`,
  `src/geluid.js`, `bouw/chinook.py`.
- `Afgerond` **Ringenspel met de F-35.** Idee van Wim: vlieg door ringen boven het dorp en haal punten, in tien levels die steeds
  lastiger worden. Met sterren, een beste score per level en een wijzer in de helm (Claude). Knop Ringen, toets I. Bestanden:
  `src/ringen.js`, `src/ringbeeld.js`, `src/ringscherm.js`, `src/helm.js`. Met een automatische piloot en een nagebootste
  telefoon getest, nog niet door iemand gespeeld.
- `Afgerond` **Parachutespringen uit de Chinook.** Idee van Wim: spring er tijdens het vliegen uit met toets O, open de parachute
  met spatie, stuur en rem vlak voor de grond. De Chinook landt daarna zelf bij je in de buurt (Claude). Bestanden:
  `src/parachute.js`, `src/valscherm.js`, `src/rit.js`, `src/camera.js`, `src/app.js`, `test/parachute.mjs`.
- `Afgerond` **Laadklep van de Chinook.** De klep zakt open voordat je springt en is een oprit als hij geparkeerd staat. Daarachter
  zit een laadruim met klapbanken (Claude). Bestanden: `bouw/chinook.py`, `src/chinook.js`, `src/rit.js`.

## Leven in het dorp

- `Afgerond` **Koeien en schapen in de weilanden rond het dorp.** (Claude). Zo'n 150 kuddes die grazen en liggen, en een paar
  dieren kuieren heen en weer. Sta je in de weg, dan wachten ze. In de winter staan de koeien op stal. Welke wei het is, is
  verzonnen. Bestanden: `src/weidevee.js`, `src/leven.js`, `test/noord.mjs`.
- `Afgerond` **De orgeltest viel soms om door toeval.** (Claude). Elke pijp staat willekeurig iets vals. De test gebruikt nu elke
  keer hetzelfde toeval, dus de uitkomst is altijd gelijk. Bestanden: `test/orgel.mjs`.
- `Afgerond` **Rijdende auto's en fietsers** over de Dorpsweg, hooguit tien tegelijk. Ze rijden rechts, stoppen voor je en halen
  in als het kan. Ook de A27 rijdt (Claude). Bestanden: `src/verkeer.js`, `src/snelweg.js`.
- `Afgerond` **Vogels in de lucht** en eenden op de Wetering (Claude). Bestand: `src/vogels.js`.
- `Afgerond` **Geluid per plek**: kerkklok op het hele en halve uur, koeien, stemmen bij de scholen, voetstappen per ondergrond
  (Claude). Bestanden: `src/geluid.js`, `bouw/klank.py`.
- `Afgerond` **Treinen** op het spoor naast de A27, met bovenleiding en een werkende overweg in de Dorpsweg (Claude). Bestand:
  `src/trein.js`.

- `Afgerond` **Voetballen op het King-schoolplein.** Een straatvoetbalveld met hekken en blauwe doelen, los te dribbelen en te
  schieten, en een wedstrijd van twee tegen twee met keepers, klok en stand. De camera kijkt schuin van boven langs de zijlijn
  en loopt mee met de bal (Claude, branch `claude/voetbalveld`; Wim koos deze versie, `claude/voetbal` is niet meer nodig).
  Bestanden: `src/voetbal.js`, `src/wedstrijd.js`, `src/spelers.js`, `bouw/voetbal.py`.
- `Afgerond` **Voetbal meer als een echte voetbalgame.** Wens van Wim: zelf mikken met een ring in het doel, krulballen,
  slidings en overtredingen, juichen met de camera erbij, gezichten, vloeiende bewegingen en drie niveaus. Ook voorzetten,
  koppen, steekpasses, schijnbewegingen, conditie, publiek, herhaling na een doelpunt, een radar, cijfers na afloop en met
  z'n tweeën spelen (Claude).
  Bestanden: `src/wedstrijd.js`, `src/spelers.js`, `src/voetbal.js`, `src/app.js`, `bouw/voetbal.py`.
- `Afgerond` **Voetbal: 5 tegen 5 zonder kooi.** Wens van Wim: geen kooi maar hoekige blauwe doelen, vijf
  tegen vijf, rood tegen blauw en ruim zestig man publiek. Het veld is nu gewoon het grijze schoolplein, met de doelen op
  hun echte plek (luchtfoto PDOK, twee glijbanen die daar stonden zijn weg). Het plein ligt nu ook echt verdiept, met
  traptreden rondom, en links staan de drie groene schuurtjes met een puntdak (hoogtekaart AHN). De bal kan nu uit, dus er zijn inworpen, corners en
  doeltrappen (Claude). Bestanden: `src/wedstrijd.js`, `src/spelers.js`, `src/voetbal.js`, `bouw/voetbal.py`, `bouw/schoolplein.py`.
- `Afgerond` **Andere toetsen bij voetbal.** Wens van Wim: X is passen, en zonder bal vasthouden om hem af te pakken; C is
  schieten, Z is rennen. De oude toetsen werken ook nog (Claude). Bestanden: `src/app.js`, `src/wedstrijd.js`.
- `Afgerond` **Boerderij 1: gras dat verandert.** Idee van Wim: een boerderij waar je zelf het land bewerkt, zoals in een
  landbouwsimulator. In een weiland ten noorden van de Dorpsweg staat een deel van het gras hoog, een deel is gemaaid en een
  deel ligt op rijen. Het land onthoudt dat per halve meter. Maaien, harken, oprapen en teruggroeien werkt in de code, de
  machines die het doen komen in de volgende taken (Claude). Bestanden: `src/land.js`, `src/landbeeld.js`, `src/groen.js`.
- `Afgerond` **Boerderij 2: maaier.** Rijd met de trekker naar het weiland ten noorden van de Dorpsweg en druk op B: dan hangt de
  maaier erachter. Met E draait hij opzij, zakt en maait, rechts naast je. Het gras valt echt om, de teller laat zien hoeveel er
  klaar is en op de minikaart staat groen wat nog moet. Is alles gemaaid, dan groeit het in tien minuten weer aan (Claude).
  Bestanden: `src/maaier.js`, `src/maaiklus.js`, `src/snippers.js`, `src/balenklus.js`, `bouw/maaier.py`, `test/maaien.mjs`.
  Nog niet geprobeerd op een echte telefoon of met een echte controller.
- `Afgerond` **Boerderij 3: hark.** Na de maaier koppelt B bij het weiland de hark aan. Met E klappen twee grote rotors uit, die het
  gemaaide gras op een rij achter je vegen. Er raakt niets kwijt. De teller laat zien hoeveel er op rijen ligt, en op de minikaart
  is geel wat nog los ligt (Claude). Bestanden: `src/hark.js`, `src/harkklus.js`, `src/maaiklus.js`, `src/balenklus.js`,
  `bouw/hark.py`, `test/harken.mjs`. Nog niet geprobeerd op een echte telefoon of met een echte controller.
- `Afgerond` **Boerderij 4: balenpers.** Na de hark koppelt B bij het weiland de balenpers aan. Rijd over een rij en druk op E. Is de
  baal klaar, dan stopt de trekker vanzelf, gaat de klep open en rolt hij eruit. Daarna haal je hem op met de balenwagen (Claude).
  Bestanden: `src/pers.js`, `src/persklus.js`, `src/balen.js`, `src/balenklus.js`, `bouw/pers.py`, `test/persen.mjs`. Nog niet
  geprobeerd op een echte telefoon of met een echte controller, en het geluid is nog niet beluisterd.
- `Afgerond` **Boerderij 5: het erf.** Achter de grote schuren ligt nu een betonnen erf, zoals op de luchtfoto. Daar staan de
  balenwagen, kipper, maaier, hark en balenpers op een rij. Rijd erheen met de trekker, of kies Het erf op de kaart, en kies met
  een knop of met 1 tot 5 welke erachter komt. Bij elke machine staat hoeveel werk je ermee deed, en dat blijft bewaard (Claude).
  Bestanden: `src/erf.js`, `src/erfklus.js`, `src/erfvloer.js`, `src/balenklus.js`, `test/erf.mjs`. Nog niet door mensen gespeeld.
- `Afgerond` (Claude) **De toren van de Dorpskerk beklimmen.** Neem in de kerk het deurtje in het portaal en loop de trap op, langs
  het uurwerk dat je kunt opwinden en de klok die je kunt luiden. Boven loop je op de omloop rond de spits en kijk je over het
  hele dorp, met een verrekijker, en links boven staat de naam van wat je ziet liggen. De maten van de toren en de omloop zijn
  echt, de binnenkant is verzonnen. Bestanden: `src/torenklim.js`, `src/torenkamer.js`, `src/torenbezoek.js`,
  `test/torenklim.mjs`. Nog niet door mensen gespeeld en niet op een echte telefoon geprobeerd.
- `Afgerond` (Claude) **Orgel spelen in de dorpskerk.** Idee van Wim: loop door de groene deur in de toren naar binnen en speel op het
  orgel, met vijf registers en vier wijsjes om te horen of mee te spelen. De buitenkant en de toren zijn niet veranderd.
  Bestanden: `src/kerk.js`, `src/kerkbeeld.js`, `src/orgel.js`, `src/orgelscherm.js`.
- `Nieuw` **De Dorpskerk van binnen nakijken.** De preekstoel, het koorhek en de dwarsarmen staan in een oude monumentenlijst.
  De rest is een aanname: banken, gewelf, ramen, en waar het orgel staat en hoe het eruitziet. Wie de kerk van binnen kent, kan
  zeggen wat er niet klopt. Bestand: `src/kerkbeeld.js`.

## Gebruik

- `Afgerond` **Online via GitHub.** Het spel staat op https://leendertvang-dot.github.io/maartensdijk-3d/. GitHub bouwt en
  publiceert het zelf bij elke samenvoeging met `main` (Leendert). Bestand: `.github/workflows/pages.yml`.
- `Afgerond` **Gametrailer.** Met de knop Film op het startscherm speelt een film van een minuut: de laan, helikopter en cockpit, de
  Dorpskerk, de auto, koeien, de F-35, de Chinook, het voetbalveld en het hele dorp. Stoppen kan altijd, en aan het eind kun je hem
  bewaren als video, zonder de titels (Claude, na een eerste versie van ChatGPT in PR #15). Bestand: `src/trailer.js`.

- `Afgerond` **Rondleiding** langs acht plekken met bron, te voet of als rondvlucht (Claude). Bestand: `src/rondleiding.js`.
- `Afgerond` **Fotostand** met vrije camera en zoom, bewaart in hoge resolutie (Claude). Bestand: `src/foto.js`.
- `Afgerond` **Spelcontroller** voor lopen, rijden en vliegen (Claude). Bestand: `src/pad.js`. Alleen nagebootst getest.
- `Afgerond` **Engelse versie** met een schakelaar op het startscherm en onder Meer (Claude). Bestand: `src/engels.js`.
- `Afgerond` **Toegankelijkheid.** Kaart en menu met het toetsenbord, betere contrasten en zichtbare focus (Codex).
- `Afgerond` **Meer soorten auto's.** Er staan er nu acht in het dorp: ook een stadsauto, een middenklasser, een sedan en een
  kleine bestelwagen, zonder merk (Claude). Bestanden: `bouw/blender/auto2.py`, `bouw/ding.py`, `src/dingen.js`,
  `src/motor.js`. Het rijdende verkeer gebruikt nog de eerste vier.

## Kloppend maken

- `Afgerond` **De A27 in de vier seizoenen.** (Claude). In de winter ligt er sneeuw op de bermen, dijken en vluchtstroken; de
  rijstroken zijn bijna schoon. In de herfst kleurt het gras en ligt er wat blad. Bestanden: `src/rijdekbeeld.js`,
  `test/seizoen.mjs`.
- `Afgerond` **Geen kring meer in het gras om je heen.** (Claude). Verder van je af krijgt het gras de kleur en het licht van de
  grond eronder, dus je ziet niet meer waar de sprieten ophouden. Ook in de schaduw, in de herfst en in de sneeuw. Bestanden:
  `src/groen.js`, `test/noord.mjs`.
- `Afgerond` **Bomen buiten het dorp staan niet meer in het water.** (Claude). Bomen in een sloot of vlak bij de oever staan nu op
  de kant, en 236 bomen midden in het water zijn weg. Bestanden: `bouw/buiten.py`, `test/noord.mjs`, `buiten_grond.bin`,
  `buiten_kaart.webp`, `buiten_zon.webp` en `omg_bomen.bin`.
- `Afgerond` **De test van het verkeer buiten het dorp viel soms om door toeval.** (Claude). Hij wacht nu tot de auto bij je
  stilstaat, ook als die onderweg eerst voor ander verkeer moest wachten. Bestanden: `test/meer.mjs`.
- `Afgerond` (Claude) **De test van de sprong valt niet meer om op een drukke computer.** Het spel wacht hooguit negen seconden
  op een stuk dorp. In de test mag dat nu langer duren, zodat alleen de volgorde telt. En elke test wacht nu tot twee minuten op
  een knop, want zonder videokaart staat de pagina bij de start zo'n twintig seconden stil. Bestanden: `test/sprong.mjs`,
  `test/gereedschap.mjs`.
- `Afgerond` **Tolakkerweg netjes.** Het dorp loopt nu 158 meter verder naar het westen, met open data van PDOK en 3D BAG: de hele weg
  met rotonde, zebra's, fietspad, bushaltes, het oude raadhuis, twee woongebouwen en ruim zestig huizen en schuren (Claude).
  Bestanden: `bouw/uitbreiden.py`, `bouw/tolweg.py`, `bouw/basis.py`, `bouw/bijzonder.py`, `bouw/tabel_straten.py`.
- `Afgerond` **Verkeer op de Tolakkerweg.** Zes auto's rijden tussen noord, zuid en de Dorpsweg over de rotonde. Ze geven voorrang
  en stoppen voor wie oversteekt. Auto's van de Dorpsweg rijden nu door de rotonde op (Claude). Bestanden: `src/rotonde.js`,
  `src/verkeer.js`.
- `Afgerond` **Fietsers en de trekker rijden door bij de rotonde.** Fietsers steken over en nemen het fietspad naar het zuiden, de
  trekker neemt de rotonde. Terug komen ze ook zo. Ook hielden auto's elkaar soms voorgoed tegen vlak voor de rotonde, onder meer
  omdat de rijstroken daar te dicht bij elkaar lagen; dat is verholpen (Claude). Bestanden: `src/fietspad.js`, `src/rotonde.js`,
  `src/verkeer.js`, `src/weg.js`.
- `Afgerond` **De A27 zoals hij is.** Geen bomen meer op de rijbaan. Wel dubbele lichtmasten, vangrails, het portaal met
  matrixborden en het lage groene scherm, op de gemeten plek en hoogte (Claude). Bestanden: `bouw/snelweg.py`,
  `bouw/bodem.py`, `bouw/ding.py`, `bouw/wegen.py`, `src/snelweg.js`.
- `Afgerond` **Bosgrond onder de bomen en parkeren achter het winkelcentrum.** Onder aaneengesloten bomen ligt nu aarde met
  struiken in plaats van klinkers, bijna drie hectare. Achter het winkelcentrum ligt een grindveld met auto's (Claude). Bestanden:
  `bouw/tuin.py`, `bouw/grond.py`, `bouw/ding.py`.
- `Afgerond` **Naaldbomen waar ze echt staan.** Gemeten op de luchtfoto van het vroege voorjaar: 538 in plaats van ongeveer
  1900 geraden. Daardoor kijk je weer onder de bomen door en hangen er geen takken meer op de paden (Claude). Bestanden:
  `bouw/boomfoto.py`, `bouw/luchtfoto.py`, `bouw/ding.py`, `bouw/dakfoto.py`.
- `Afgerond` **Bedrijfserven, verdwenen gebouwen en platte daken.** Drie gesloopte gebouwen zijn weg, negen schuren zijn nu
  de zwembaden die het echt zijn, op platte daken liggen zonnepanelen en lichtkoepels, en brede erven zijn grind of beton
  (Claude). Bestanden: `bouw/anders.py`, `bouw/platdak.py`, `bouw/dakfoto.py`, `bouw/tuin.py`, `bouw/huis.py`,
  `bouw/gebouw.py`, `bouw/grond.py`, `bouw/bodem.py`.
- `Afgerond` **Rotondetest valt soms om.** `test/rotonde.mjs` wacht nu tot de plek voor de stilstaande auto vrij is, en speelt
  met een vaste toevalsreeks, zodat de uitslag elke keer gelijk is (Claude).
- `Afgerond` **Geen blauwe of groene stenen.** Bestrating kan alleen nog grijs, bruin of rood zijn, en bomen met rood blad
  zijn van bovenaf niet meer paars (Claude). Bestanden: `bouw/bodem.py`, `bouw/tuin.py`, `src/groen.js`.
- `Afgerond` **Bloesembomen waar ze echt staan.** Wit, magnolia, roze en donkerrood blad, met de hand afgelezen van de
  luchtfoto; de geraden bloesem is weg (Claude). Bestanden: `bouw/bloesem.py`, `bouw/ding.py`, `src/groen.js`.
- `Afgerond` **De werf langs het spoor.** Hopen zand, grond en puin, betonnen vakken, afvalbakken en stapels, gemeten op de
  luchtfoto. Het land ernaast is weer gras met een zandplek, en het boerenpad in het zuidoosten ligt van betonplaten
  (Claude). Bestanden: `bouw/werf.py`, `bouw/bodem.py`, `bouw/tuin.py`.
- `Afgerond` **Echte kleur op platte daken.** Elk plat dak heeft de kleur van de luchtfoto, en op de grote school liggen
  luchtkanalen, luchtkasten en lichtstroken (Claude). Bestanden: `bouw/dakfoto.py`, `bouw/platdak.py`, `bouw/huis.py`,
  `bouw/bronnen/daken.json`.
- `Afgerond` **Zuidpunt van de werf.** De smalle strook langs het spoor heeft betonplaten, keerwanden, snoeihout, bakken en
  stapels steen, op de plek van de luchtfoto (Claude). Bestanden: `bouw/werf.py`, `bouw/ding.py`.
- `Nieuw` **Gevels van de Tolakkerweg nakijken.** Hiervoor zijn eigen foto's vanaf de straat nodig. Steen, kozijnen en deuren zijn een aanname, want er is alleen van boven gekeken.
  Loop erlangs en verbeter `bouw/tabel_straten.py` en `bouw/bijzonder.py`.
- `Afgerond` **Schoorstenen waar ze echt staan.** Bij ruim 1.700 panden is van de open hoogtekaart gelezen of er een schoorsteen
  staat, waar en hoe hoog. Alleen onder bomen is het nog een schatting (Claude). Bestanden: `bouw/schoorsteen.py`,
  `bouw/huis.py`.
- `Afgerond` **Oude boerderijen en bomen op het tuinpad.** Zeven grote oude huizen en boerderijen hadden een moderne flatgevel en
  hebben nu een eigen gevel, met de soort en het dak van de luchtfoto. Bomen staan niet meer op een looppad (Claude). Ramen en
  luiken zijn een aanname. Bestanden: `bouw/tabel_dorpsweg.py`, `bouw/tabel_groot.py`, `bouw/tuin.py`, `bouw/ding.py`.
- `Afgerond` **Sportpark, volkstuinen en begraafplaats.** Waar kale vlakken lagen, liggen nu tennis op gravel, padel, korfbal en
  voetbal met lijnen, doelen, hekken en lichtmasten, de moestuinen met kasjes, en de begraafplaats zonder namen. Alles op maat
  van de luchtfoto (Claude). Bestanden: `bouw/sportpark.py`, `bouw/volkstuin.py`, `bouw/stelsel.py`. Wat er in de bedden groeit
  is verzonnen.
- `Nieuw` **Loop door je eigen straat** en maak een issue met wat niet klopt. Zie [meedoen.md](meedoen.md).
- `Afgerond` **Geparkeerde auto's en strepen netter.** Gewone Nederlandse autokleuren, donkere naden in plaats van lichte, en de
  witte strepen op de Dorpsweg lopen door bij de kerk. Gras achter je rug of op straat wordt niet meer getekend: 11% minder
  driehoeken op de laan, het beeld is gelijk (Claude). Bestanden: `src/dingen.js`, `src/groen.js`, `bouw/bodem.py`.
