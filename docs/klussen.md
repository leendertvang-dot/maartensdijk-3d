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

## Ontwikkelstop voor uitbreiding — bindende richting van Leendert (1-1-2027)

**Less is more. Geldt voor alle agents, nadrukkelijk ook Claude voor Wim.** Stop met nieuwe betreedbare winkels, huisartsenpraktijken, bakkerijen en overige interieurs. Claim geen dergelijke uitbreiding meer; pauzeer lopende uitbreidingen en behoud bestaande functionaliteit. Richt bijdragen op onderstaande kwaliteitstaken; geen nieuwe uitbreidingen buiten expliciete wensen van Leendert.

- `Afgerond` (Claude voor Wim, 01-01-2027) **P0 — Stotteren en te zware beeldkwaliteit.** Gemeten met een browser zonder videokaart. Het rekenwerk is klein (2 tot 3 ms per beeld, zo'n 160 tekenopdrachten op stand Normaal) en het tekenen per beeldpunt is niet zwaarder dan op 26-12. Het haperen kwam ergens anders vandaan: de Sandbox vergat welke beeldkwaliteit je computer aankan en begon steeds op Zeer hoog; nieuwe shaders en luchtfoto's zetten het beeld stil (870 ms op een vlucht met de F-35, nu 130 tot 220 ms). Nu onthouden Sandbox en het gewone spel samen de beeldkwaliteit, ook de resolutie; op de lichtste stand kan het beeld kleiner; wie zelf een te zware stand koos krijgt een melding; shaders gaan op de achtergrond en foto's in stroken. In `src/rustig.js`, `src/soepel.js` en `src/beeldkeuze.js`. `test/fps.mjs` bewaakt het.
- `Nieuw` **P0 vervolg — FPS meten op een echte laptop.** Kies Menu, Meet de snelheid, en zet de uitslag in een issue. Er staat nu ook bij hoeveel rekenwerk een beeld kost: is dat klein en het beeld toch traag, dan heeft de videokaart het te druk. Gras in het weiland (ruim een derde van de tekentijd) en de nabewerking (een kwart tot een derde in het dorp) zijn dan de eerste plekken om te kijken. De hele wens: Laptop was eerder vloeiend, nu naar schatting circa 10 FPS. Profileer CPU/GPU, frame times, draw calls, geheugen, terreinstreaming, shaders, schaduwen, physics en multiplayer-updates. Optimaliseer met instancing, LOD, culling, hergebruik en gespreide verwerking waar metingen dat rechtvaardigen. Meet voor/na op laptop en desktop, ook tijdens rijden/vliegen en in dorpen; streef naar stabiele 30 FPS minimaal en 60 waar hardware het toelaat, zonder onnodig beeldverlies. Maak performance een regressiecontrole.
- `Afgerond` (Claude voor Wim, 2-1-2027) **Kerkdijk in Westbroek zoals op de luchtfoto.** Tweede deel van de taak hieronder. Aan beide
  kanten van het asfalt ligt een onderbroken streep, de sloten zijn donker en hebben een rechte kant van planken en palen, ertussen staat
  ruigte met een enkele pluk riet, en de lantaarns hebben een grijze mast. Nagemeten op de open luchtfoto van PDOK. Water spiegelt van
  veraf nu ook het land in plaats van alleen lucht, in alle sloten. Knotwilgen zijn er niet bij gezet: op de luchtfoto staan ze daar niet
  herkenbaar. Street View gaf geen beeld. Zie `src/kerkdijk.js`, getest met `test/kerkdijk.mjs`.
- `Afgerond` (Claude voor Wim, 01-01-2027) **Westbroek echter: de kerk en de sloten.** Het eerste deel van de taak hieronder. Het water lag overal als een witte plak gelijk met de straat. Nu heeft elke sloot een schuine oever van gras en modder, ligt het water een halve meter lager en spiegelt de overkant erin; dat geldt ook voor het land rond Maartensdijk en voor De Bilt. Het dorp en de Dorpsweg van Maartensdijk hadden al echt water. Langs klinkers en tegels ligt een betonnen band, en in borders groeit gras en klein spul. De spits van de kerk miste een zijde en is weer heel, en op de hoeken van de toren liggen blokken zandsteen. Tekenen kost ongeveer evenveel als eerst. In `src/omgeving.js` en `bouw/kernbouw.py`, getest met `test/sloot.mjs`. Nog niet gedaan: gevels een voor een naast Street View leggen.
- `Nieuw` **P1 — Bestaande 3D-wereld en Westbroek verbeteren.** Prioriteit aan herkenbare gevels, daken, wegen, groen, verlichting, horizon, beeldkwaliteit en bestaande modellen. Bekijk Street View handmatig per circa 250 meter waar beschikbaar, vergelijk met het spel en verbeter uiterlijk; geen bulkverzameling of Google-beelden in de repo. Focus op Westbroek en gemeente De Bilt, niet op nieuwe interieurs.
- `Afgerond` **P1 — Uitnodigende ingangen bij bestaande betreedbare gebouwen.** Alle 26 dichte ingangen hebben een deur die vanzelf
  opengaat als je komt aanlopen of fietsen: glazen winkeldeuren, schuifdeuren bij de sporthal, bibliotheek, kantine, koffie en
  supermarkt, houten deuren bij de kerken en het raadhuis, staldeuren en een roldeur bij de kazerne. Je ziet al een stuk van binnen.
  Loop je weg, zit je in een voertuig of wil de binnenkant niet laden, dan blijft de deur dicht. Zie `src/opendeur.js`.
- `Afgerond` (Claude voor Wim, 2-1-2027) **Tijdens een missie meteen zien wat je moet doen.** Eerste deel van de taak hieronder. Op de telefoon staat onder elke knop van de trekker en de auto wat hij doet, en het kaartje noemt dezelfde naam: "Tik op Maaien." Op de computer staat er "Maaien: druk op E." Bij de giertank, de VGM-kipper en het voeren wijst nu ook een pijl waar je heen moet, en bij elke machine hoort de goede uitleg. Sta je voor een winkel of stal, dan zegt het kaartje hoe je binnenkomt, en de knop om kleren te passen staat dan niet in de weg. Kies je een missie terwijl de machines of winkels nog laden, dan zegt het kaartje dat en begint hij vanzelf. Het venster met missies, de F-35 en de Chinook zijn niet aangeraakt.
- `Nieuw` **P1 — Intuïtieve UI en speelbaarheid.** Audit alle bestaande missies en bediening op desktop en telefoon. Geen verborgen knoppen: contextuele acties, duidelijke labels, kaartaanwijzingen, feedback en zichtbare bediening; test volledige spelersroutes.
- `Afgerond` (Claude voor Wim, 2-1-2027) **Maïs over het hele land, van sloot tot sloot.** Wens van Wim. De vijf maïsakkers waren 18 tot 27 meter brede blokjes in een groter weiland. Ze vullen nu de breedte van het echte perceel (Basisregistratie Gewaspercelen), 42 tot 80 meter, en zijn 120 tot 200 meter lang. Drie landen lopen in het echt nog verder door als gras. Ploegen, eggen en zaaien blijft ongeveer evenveel werk: na 2400 m² doet een collega de rest. Een heel land hakselen duurt nu zo'n 25 minuten in plaats van 5. Van ver weg staan er minder rijen, zie `src/maisstuk.js`. Een bewaarde akker van voor deze versie begint opnieuw met stoppels.
- `Afgerond` (Claude voor Wim, 1-1-2027) **P1 — F-35 bediening en bijladen.** Met N, LB of de raketknop kies je raketten, kanon of vanzelf. In de helm staat hoeveel raketten, kogels en flares je hebt. In de lucht schiet je altijd, ook zonder drones; de missie begint via het venster met missies of met B aan de grond. Houd je de wapenknop vast, dan werp je alle raketten af. Een inslag geeft rook en op kale grond een zwarte plek. Komt een schot zonder drones binnen een kilometer van een brandplek neer, dan kan er brand komen met de bestaande boete; boven open land gebeurt er niets. Bijladen doe je op het veld van Vliegtuigonderhoud: landen en zes tellen blijven staan, ook als je al bent uitgestapt. Ergens anders landen vult niet meer bij. Is er iets op, dan wijst de helm de weg. Bijladen is gratis, en bij elke golf drones word je zoals altijd bijgevuld. `src/bijladen.js`, `src/drones.js` en `src/droneklus.js`, getest met `test/drones.mjs`. Niet geprobeerd op een echte telefoon.
- `Afgerond` (Claude voor Wim, 2-1-2027) **De trekkers rijden niet meer tegen de hakselaar aan.** Wens van Wim. Rijd jij de hakselaar, dan rijdt je collega een meter verder van je af, kijkt hij 2,4 seconden vooruit en wijkt hij uit of remt hij. Draai je de bek toch tegen hem aan, dan schuift hij mee. Per akker raakten ze elkaar 9 tot 33 keer, nu hooguit 3 keer als je slingert en niet als je netjes rijdt. Bestand: `src/bijrijder.js`. Test: `test/naastrijden.mjs`.
- `Afgerond` (Claude voor Wim, 1-1-2027) **P1 — Brandgevaar en bestaande blusmissies.** Blust niemand, dan vat eerst het gras vlam (na 40% van de tijd voor drie sterren) en slaat het daarna elke acht tellen over op een gebouw, met de wind mee. Na drie minuten branden er zo'n zes tot tien, na vijf minuten een hele buurt; de grens is 30 gebouwen binnen 170 meter (`PAND` in `src/blus.js`). Het vuur staat op het dak, de muren worden zwart en zijn 150 tellen na de brand weer heel. Bij 1, 5, 15 en 30 gebouwen komt er een melding met alarm, en de brand staat op de kaart. Water houdt het overslaan tegen. Zodra er een gebouw meebrandt, is drie sterren voorbij. In een kamer is alles gedeeld, ook de schade. De gebouwen zijn hoge vakjes op de hoogtekaart, dus niets over adressen of bewoners; buiten die kaart (twee van de elf plekken) zijn het er minder. Dit vervangt het eerdere besluit dat huizen niet branden. Bestanden: `src/blus*.js`, `src/brandgroei.js`, `src/bosklus.js`, `src/samenblus.js`, `SCHROEI` in `src/glsl.js`. Tests: `test/blussen.mjs`, `test/dorpsbrand.mjs`, `test/samenblus.mjs`.
- `Afgerond` (Claude voor Wim, 2-1-2027) **Zelf kiezen of je een chauffeur inhuurt voor de tweede trekker.** Wens van Wim. Rijd je zelf de VGM-kipper of de opraapwagen bij de hakselaar, dan staat bij de meter een knop (N, of kruisje omhoog). Zonder die keuze komt er niemand. Je chauffeur laadt als jij onderweg bent. Per vracht krijgt hij €120 en houd jij €100 over; voor je missie telt zo'n vracht niet. In de sandbox is hij gratis, en in een kamer is de knop er niet. Rijd je zelf de hakselaar, dan blijven je collega's vanzelf komen. Bestanden: `src/hakselteam.js`, `src/maisklus.js`, `src/progressie.js`. Tests: `test/tweetrekkers.mjs`, `test/hakselaarzelf.mjs`.
- `Afgerond` (Claude voor Wim, 2-1-2027) **P1 — Dorpsbeurs koppelen aan spelgebeurtenissen.** Brandt er een gebouw binnen 35 meter van de deur van een bedrijf, dan zakt de koers elke minuut, en een harde botsing daar ook, samen hooguit 15%. Werk bij een bedrijf (ook dat van robots) steunt de koers: 0,4% per klus, hooguit 4% per speler en 8% samen. Na een dag is alles weer weg. In een kamer deelt iedereen wat er gebeurde en staat elke regel er maar een keer in, dus de koers is bij iedereen gelijk; speel je alleen, dan telt alleen jouw eigen dorp. Na schade kun je alleen kopen tegen de prijs zonder schade, dus zelf brand stichten loont niet. Het scherm van een bedrijf zegt waarom de koers hoger of lager staat. De brandplek aan de Dorpsweg haalt 1906, die bij de Tolakkerweg het koffiehuisje. Een koffiehuisje heeft geen klus, dus daar steunt werk de koers nog niet. Bestanden: `src/beursnieuws.js`, `src/beurs.js`, `src/progressie.js`. Tests: `test/beurs.mjs`, `test/samen.mjs`.
- `Afgerond` (Claude voor Wim, 2-1-2027) **De hakselaar altijd zelf rijden, en hakselen met twee trekkers.** Wens van Wim. Kies de hakselaar bij je voertuigen (Shift+X) of loop erheen en druk op E, ook zonder missie en zonder kipper. Op het land komen je collega's met de kleine en de grote trekker: de VGM-kipper en de opraapwagen laden om de beurt. Rijd je zelf een wagen, dan haalt de tweede trekker maïs op als jij onderweg bent; dat telt niet als jouw vracht. Ook met de opraapwagen stap je met Q over. Er blijft één hakselaar. In een kamer komt de tweede trekker niet: daar rijden de anderen. Bestanden: `src/hakselteam.js`, `src/bijrijder.js`, `src/maisklus.js`, `src/maiswerk.js`. Tests: `test/tweetrekkers.mjs`, `test/hakselaarzelf.mjs`. Niet op een echte telefoon en niet door mensen samen getest.
- `Afgerond` (Claude voor Wim, 1-1-2027) **Balen eenvoudig zichtbaar lossen in de groene schuur.** De gevel heeft een open roldeur van bijna zes meter en erachter zie je de echte binnenkant. Rijd met de wagen naar binnen of zet hem ergens op het erf ervoor en druk op Q, LB of de losknop, die dan oplicht. Hoe je staat maakt niet uit. De balen komen een voor een van de wagen, rollen eromheen door het gangpad en blijven op hun plek liggen. De missie en de beloning tellen pas daarna, een keer. In een kamer begint iedere speler in een andere rij. Binnen is de schuur lager geworden, zodat hij in het echte gebouw past. Staat er een trekker binnen, dan loop je er gewoon omheen; anders kom je zoals altijd bij de koeien. Bestanden: `src/schuurhal.js`, `src/schuurhalbeeld.js`, `src/schuurgevel.js`, `src/baalopslag.js`, `src/balen.js`. Tests: `test/balenlossen.mjs`, `test/balenlosbeeld.mjs`. Niet op een echte telefoon en niet door mensen samen getest.
- `Afgerond` (Claude voor Wim, 1-1-2027) **Maïs rijden met de opraapwagen.** Wens van Wim. Rijd met de opraapwagen naast de hakselaar: die blaast hem vol met maïs. Los op de kuilplaat in het vak met maïs; dat telt mee als een vracht maïs. Gras en maïs gaan niet door elkaar. In een kamer kan een ander de opraapwagen ook vullen. Het blijft bij één hakselaar in het spel. Bestanden: `src/maiswerk.js`, `src/opraapwagen.js`, `src/raapklus.js`, `src/hakselploeg.js`. Test: `test/raapmais.mjs`. Niet op een echte telefoon en niet door mensen samen getest.
- `Afgerond` (Claude voor Wim, 02-01-2027) **Kleine trekker echter.** Wens van Wim. De kleine trekker waar je zelf in rijdt heeft een eigen model met dezelfde bouw als de grote. In het verkeer en bij de klussen blijft de lichtere oude rijden. De boer in alle trekkers heeft een pet met klep, een zonnebril en een groene jas. Bestanden: `bouw/kleinetrekker.py`, `bouw/leven.py`, `src/boer.js`, `src/voertuig.js`
- `Afgerond` (Claude voor Wim, 02-01-2027) **Trekkers nog echter.** Wens van Wim. De grote trekker, de Akkerpro, de Ultra en de vierwielgestuurde trekker hebben een nieuwe buitenkant: neus van gaas met lamphuizen, zwarte onderkant met roosters, typenummer, cabine met bol getint glas en een zwarte rand, dak in twee lagen met werklampen, zwarte verbreders op de spatborden en banden met opschrift op de wang. Zonder merknaam of logo. De kleine trekker heeft alleen de nieuwe lak. Bestanden: `bouw/trekkervormen.py`, `bouw/trekkerwiel.py`, `bouw/grotetrekker.py`, `bouw/vierwieler.py`, `src/voertuig.js`, `src/boer.js`
- `Afgerond` (Claude voor Wim, 02-01-2027) **Trekkers minder nep.** Wens van Wim. Alle trekkers waar je in rijdt hebben gewone lak in plaats van metallic, met stof onderaan. De Akkerpro, de Ultra, de grote en de vierwielgestuurde trekker hebben echte banden met diep profiel en velgen met bouten en gaten. De Akkerpro en de Ultra hebben een nieuwe gladde kap, neus, dak en spatborden, lampen met lenzen, een motorblok en leidingen. Zonder merknaam of logo. De kap van de grote en de vierwielgestuurde is nog de oude. Bestanden: `bouw/gladvorm.py`, `bouw/trekkerwiel.py`, `bouw/trekkervormen.py`, `src/voertuig.js`, `src/boer.js`
- `Afgerond` (Claude voor Wim, 1-1-2027) **Akkerpro en Ultra hebben elk een eigen model.** Wens van Leendert en Wim. De Akkerpro is hoekig, met een hoge vlakke kap, staande spijlen in de neus, losse frontgewichten, rechte spatborden en een licht dak. De Ultra is rond, met een aflopende neus, schuine lampen, grotere voorwielen en een dikke uitlaat. Zonder merknaam of logo; daarover beslissen Leendert en Wim samen. Rijgedrag, cabine van binnen, trekhaak en werktuigen zijn die van de grote trekker. De voorlader had op deze twee de kleine maat; dat is nu de grote, in de kleur van de trekker. Bestanden: `bouw/trekkervormen.py`, `public/data/akkerpro.*`, `public/data/ultratrekker.*`, `src/boer.js`, `src/voorlader.js`. Test: `test/trekkervormen.mjs`
- `Aan het werk` (Claude voor Wim, branch `claude/losmaaien`, sinds 1-1-2027) **Losmaaien: eerst een baan open, met de trekker erachter.** Wens van Wim. In het echt is er in de eerste baan nog geen ruimte naast de hakselaar. De pijp wijst dan recht naar achteren en de trekker rijdt er met de wagen achteraan. Is er een baan open, dan rijdt hij er weer naast. Dat geldt als jij de hakselaar rijdt en als jij de wagen rijdt.
- `Aan het werk` (Claude voor Wim, branch `claude/trekkerecht`, sinds 1-1-2027) **De grote groene trekker een echte vorm geven.** Wens van Wim. Lange, hoge en rechte motorkap met een korte steile neus, grote ronde cabine, grotere achterwielen en echte verhoudingen, nagemeten aan foto’s van een moderne trekker van 300 tot 400 pk. Eigen ontwerp, zonder merk of logo. Alleen het model van de gewone grote trekker; de Ultra is een aparte taak.
- `Nieuw` **Ultra realistischer maken naar voorbeeld New Holland T7 HD.** Goedgekeurd door Leendert op 2-1-2027. Maak de motorkap minder bol en aflopend, cabine rechter, koplampen realistisch en velgen zilvergrijs; controleer wielverhoudingen en aansluiting op onderstel. Behoud eigen model, trekhaak, werktuigcompatibiliteit en bestaande rijparameters. Genereer public/data/ultratrekker.* opnieuw uit bouw/trekkervormen.py en controleer visueel vanuit meerdere camerastandpunten; voer test/trekkervormen.mjs uit. Geen merklogo vereist.
- **Bestaande landbouwtaken blijven prioriteit:** echt verschillende trekkermerken/modellen in plaats van alleen kleuren, Hovertrack Luctor 544, en eenvoudig zichtbaar balen lossen in de schuur met Q. Gebruik bestaande taakclaims; maak geen duplicaten.

## Leenderts laatste wensen (1-1-2027)

- `Nieuw` **Bestaande winkels en activiteiten geografisch correct spreiden.** Bundel met de bestaande taak over werkelijke winkellocaties. Inventariseer alle huidige winkels en activiteiten op het Maertensplein, inclusief pizzeria, fietsenmaker, horeca en overige diensten. Verplaats bestaande functies naar passende echte bedrijfslocaties in de zes kernen, bijvoorbeeld een werkelijke pizzeria in De Bilt. Verplicht: controleer iedere individuele winkel en activiteit handmatig op Google Maps, verifieer de actuele branche en het exacte openbare bedrijfsadres met de officiële bedrijfswebsite waar beschikbaar, en gebruik https://bagviewer.kadaster.nl/ voor het juiste pand en de geometrie. Plaats de functie in exact dat bestaande pand, met de ingang aan de juiste straatzijde; geen benadering op wijkniveau of willekeurige plaatsing. Noteer bron en controledatum per locatie; bij twijfel niet verplaatsen totdat de locatie bevestigd is. Gebruik Google Maps alleen voor raadpleging binnen de gebruiksvoorwaarden, geen bulkextractie of overname van beelden. Gebruik als vertrekpunt https://www.debilt.nl/ondernemen/bedrijfsruimte-vinden (Hessenweg/Looydijk, Oude Dorp, Vinkenplein, Kwinkelier, Kleine Dorp en verspreide winkels). Houd de werkelijke spreiding aan, ook in Groenekan, Westbroek en Hollandsche Rading; verzin geen winkels waar ze niet bestaan. Hergebruik bestaande interieurs en interacties, verplaats ook kaartmarkeringen, missiedoelen, eigendom en ingangen; voorkom duplicaten en behoud opgeslagen voortgang. Geen nieuwe interieurs nodig, behoud merkenregels en FPS.

- `Nieuw` **Vliegveld Hilversum (EHHV) en sportvliegtuigen.** Bouw het vliegveld op de werkelijke locatie bij Noodweg 49 (52.191917 N, 5.146917 E), met drie kruisende grasbanen (07/25 600 m, 12/30 660 m, 18/36 700 m, elk 50 m breed), zweefvliegvelden, hangars, herkenbare toren en windzak. Referenties: https://www.ehhv.nl/bezoekers/route en https://www.ehhv.nl/files/page/ehhv-adc-per-27-nov-2025.pdf ; gebruik rechtmatig herbruikbare geometrie en eigen modellen. Voeg koopbare, bestuurbare lichte propellervliegtuigen (Cessna-achtig, Piper-achtig), zweefvliegtuig en eventueel motorzwever toe, met eigen vliegeigenschappen, cockpit, taxiën, opstijgen en landen op gras, en eenvoudige zweefstart. Sluit aan op bestaande shop, progressie en Sandbox. Respecteer merkenregels. Leenderts expliciete wens is een beperkte geografische uitzondering voor uitsluitend dit vliegveld, geen uitbreiding naar heel Hilversum; stem de uitzondering in AGENTS.md af vóór implementatie. Behoud FPS en prioriteit voor bestaande wereldkwaliteit.

- `Nieuw` **Benchmark andere 3D-stads- en dorpsgames en open-sourceprojecten.** Zoek op X, Reddit, YouTube en GitHub naar recente projecten die echte steden/dorpen als speelbare 3D-wereld nabouwen. Maak een shortlist met links, demo's, activiteit en licentie; bekijk projecten één voor één, speel waar mogelijk de demo en inspecteer gericht de relevante openbare broncode. Onderzoek vooral realistische gebouwen, kaartgeneratie, terrein, materialen, verlichting, LOD/instancing, FPS, bediening, multiplayer en contributor-onboarding. Leg per project vast wat beter werkt dan bij ons, welke aanpak overdraagbaar is, verwachte winst en implementatiekosten. Hergebruik code/assets uitsluitend als de licentie dat toestaat, met vereiste attributie en licentieteksten; openbaar betekent niet automatisch vrij kopieerbaar. Zonder passende licentie alleen algemene ideeën zelfstandig implementeren. Maak concrete vervolgklussen voor de beste bevindingen, voorkom duplicaten en pas de token-efficiënte AGENTS.md-werkwijze toe. Geen volledige repositories in context laden; inspecteer alleen relevante modules. Focus op bestaande wereldkwaliteit en speelbaarheid, niet op onnodige nieuwe features.

- `Nieuw` **Meer realisme in alle dorpskernen.** Verbeter vooral de bestaande omgeving buiten Maartensdijk: Westbroek, Hollandsche Rading, Groenekan, Bilthoven en De Bilt. Gebruik herkenbare gebouwen, straatprofielen, begroeiing en materialen; behoud FPS. Realisme is een belangrijke kwaliteitsbottleneck, maar de specifieke Blender-ronde heeft geen P0-status.
- `Nieuw` **Heg midden op Dorpsweg verwijderen.** Zoek nabij het Plantsoen in Maartensdijk de heg die ten onrechte op de rijbaan staat en waar voertuigen doorheen rijden. Verwijder of verplaats uitsluitend de foutieve heg; controleer de straat ter plaatse in de game. Exacte coördinaten nog onbekend.
- `Nieuw` **In water kunnen vallen en eruit komen.** Laat spelers te voet en met auto's daadwerkelijk in sloten en ander water terechtkomen, met passende botsingen, waterreactie en herstelmogelijkheid. Te voet zwemmen of via de oever klimmen; bij een vastgelopen auto uitstappen of een duidelijke bergingsoptie. Voorkom vastlopen en behoud multiplayerconsistentie.
- `Aan het werk` (ChatGPT, branch `main`, sinds 01-01-2027) **Bijdragen toegankelijker maken.** Maak op home een duidelijke knop ‘Help mee bouwen’, met korte Nederlandstalige en Engelstalige onboarding voor GitHub, Codex en Claude Code, kopieerbare startprompt, kleine afgebakende beginnerstaken, voorbeelden van voor/na-verbeteringen en een verwijzing naar de bestaande contributorranking. Bied ook bijdragen zonder programmeerkennis aan via feedback, bugmeldingen en eigen referentiefoto's met toestemming. Leg claimen, PR's en review eenvoudig uit; geen automatische publicatie van persoonlijke gegevens. Voortgang: bestaande makersdialoog uitgebreid met drie stappen, accountlink, takenlijst, feedbacklink en tweetalige homeknop (5b8144f, 28a3816, ff9851e). Voor/na-voorbeelden en browsercontrole staan open; tests overgeslagen met toestemming.
- `Nieuw` **Zeer lage prioriteit — meer dieren.** Voeg later herten en passende lokale fauna toe, met natuurlijke beweging en beperkt aantal actieve dieren om FPS te beschermen. Pas oppakken wanneer belangrijkere kwaliteitstaken zijn afgehandeld.

- `Nieuw` **Straat voor straat bestaande gebouwen verbeteren met Blender (reguliere prioriteit).** Gebruik de eerste twee hoogwaardige gebouwen als visuele maatlat. Inspecteer de bestaande wereld in trajecten van circa 250 meter, begin op de Dorpsweg en werk daarna door alle zes dorpskernen. Gebruik eigen foto's of rechtmatig herbruikbare referentiebeelden en BAG/BGT/AHN voor geometrie; Google Street View alleen bekijken binnen de toegestane gebruiksvoorwaarden, geen screenshots of afgeleide modellen uit Google-beelden. Gebruik Blender op Leenderts pc wanneer een lokale Codex- of Claude Code-agent daadwerkelijk toegang heeft. Verbeter gevels, ramen, kozijnen, dakvormen, materialen en verhoudingen; exporteer geoptimaliseerde modellen passend bij de bestaande renderer. Vergelijk voor/na met screenshots van de eigen game op dezelfde camerastand, meet FPS en driehoeken, behoud botsingen en bestaande gameplay. Geen nieuwe interieurs of uitbreiding buiten de gemeente. Houd per straat bij wat gecontroleerd en verbeterd is.

- `Aan het werk` (ChatGPT, branch `main`, sinds 01-01-2027) **Terug naar het startscherm vanuit beide spelmodi.** Voeg een duidelijk zichtbare knop ‘Naar home’ toe aan het spelmenu, zowel in normaal spel als Sandbox, op desktop en telefoon. Keer terug naar het oorspronkelijke startscherm zonder de pagina handmatig te herladen. Behoud opgeslagen voortgang, bezit en instellingen; vraag bevestiging bij verlies van niet-opgeslagen voortgang of verlaten van een multiplayerkamer. Laat de speler daarna opnieuw een spelmodus kiezen en starten. Test beide richtingen en voorkom dubbele spelprocessen. Voortgang: knop bovenaan instellingen, bevestiging bij verlaten sessie en automatische navigatie naar basis-URL zonder modus of locatie; Nederlands en Engels (b7a5cc3, db57655, c82888a). Bestaande opslag wordt niet gewist. Tests met toestemming overgeslagen; terugkeer, opslag en multiplayer nog niet in browser gecontroleerd.

- `Nieuw` **Uitgebreide GA4 gameplay-statistieken.** Meet uitsluitend na vernieuwde geïnformeerde opt-in: echte speelstart/einde en actieve speelduur (pauze bij verborgen tab), voertuig instappen/uitstappen en actieve seconden per voertuig, spelmodus normaal/Sandbox/multiplayer, missies gestart/afgerond/afgebroken, races, bezoeken aan publieke locaties en activiteiten, aankopen per categorie, FPS in grove klassen, en verblijfsduur per dorpskern of grove kaartzone (geen exacte coördinaten, woonadressen, routes, namen, chat of vrije tekst). Gebruik begrensde vaste eventparameters, tijdsbatches en geen events per frame. Maak GA4 aangepaste dimensies en statistieken inzichtelijk in documentatie; test toestemming, intrekking en mobiele prestaties. Werk privacytekst bij en vraag opnieuw toestemming voor uitgebreidere meting. Meet populariteit op geaggregeerd niveau; geen individuele spelersprofielen.

- `Nieuw` **Openbaar gastenboek op de homepage.** Maak een gedeelde, blijvende chat-achtige berichtenlijst die voor alle bezoekers zichtbaar is, onafhankelijk van multiplayerkamers en ook na herladen. Vraag actief om feedback: ‘Wat vind je van de game? Wat kunnen we verbeteren?’ Laat bezoekers onder een gekozen schermnaam reacties, ideeën en bugmeldingen plaatsen, met datum/tijd en nieuwste berichten bovenaan. Gebruik een gedeelde backend (geen uitsluitend lokale opslag), duidelijke melding dat berichten openbaar zijn, veilige tekstweergave, spambeperking, meldfunctie en moderatie/verwijdermogelijkheid voor beheerders. Maak mobielvriendelijk en test met twee onafhankelijke browsers. Plaats geen persoonlijke gegevens automatisch openbaar.

- `Nieuw` **Springen met spatie tijdens lopen.** Laat de speler te voet springen met de spatiebalk, met passende animatie, zwaartekracht en botsingen. Voeg een zichtbare springknop toe op telefoon en behoud de bestaande spatiebediening in voertuigen en andere contexten. Werk de besturingsuitleg bij.

- `Afgerond` (Claude voor Wim, 1-1-2027) **Chinook: gewone branden blussen.** Dat kon nog niet: de zak hing alleen uit bij een bosbrand. Nu ook bij een brand in het dorp, met het water op de kaart en uitleg op het missiekaartje. Het water telt ook bij de anderen in de kamer; zij zien bij een dorpsbrand de zak zelf nog niet. Zie Brandgevaar.
- `Nieuw` **Chinook: zichtbare fictieve gebouwschade.** Breid bestaande taak #715 uit met dezelfde gebouwschade en gedeelde spelstatus als de F-35; hergebruik de bestaande inslagpipeline (#709), geen dubbele implementatie.
- `Nieuw` **Winkels op de werkelijke locatie en juiste branche.** Controleer bestaande winkels aan de hand van openbare Google Maps/bedrijfsvermeldingen en officiële adressen. Controleer specifiek de bedoelde snackbar (naam/adres eerst verifiëren) en Nagel als kledingwinkel. Corrigeer bestaande modellen, namen en locaties, geen nieuwe winkelinterieurs.
- `Nieuw` **Munda: aanbod automatisch aanvullen.** Verwijder een verkocht uniek pand uit het beschikbare aanbod voor alle spelers in dezelfde wereld en bied een ander bestaand, nog vrij pand aan. Behoud eigendomsbordjes (#713), unieke eigendom en consistente multiplayerstatus.
- `Nieuw` **Ambulance bij de huisarts.** Voeg een ambulance en fictieve hulpverleningsmissies toe naar voorbeeld van de brandweer, met duidelijke bediening en passende beloning.
- `Nieuw` **Economie en beloningen herijken.** Verhoog waar nodig de opbrengst van belangrijke missies en werk zodat huizen binnen een redelijke speelduur bereikbaar worden; behoud betekenisvolle progressie en voorkom geldexploitatie.
- `Nieuw` **Koopbare tolrechten en Monopoly-achtige inkomsten.** Laat spelers in de fictieve spelwereld aangewezen wegvakken of passages kopen en begrensde tol innen bij passerende medespelers; maak eigendom en kosten vooraf zichtbaar, voorkom permanente blokkades en onontkoombare betaalvallen.
- `Aan het werk` (ChatGPT, branch `main`, sinds 01-01-2027) **Kaartteleport uitsluitend in Sandbox.** Schakel klikken om direct naar een locatie te reizen uit in normale modus en normale multiplayer; kaart bekijken en navigatie blijven beschikbaar. Reizen gaat te voet of per voertuig. Sandbox behoudt teleport. Voortgang: kaartverplaatsing tijdens het spelen beperkt tot Sandbox; in normaal spel blijft locatiekeuze op de kaart mogelijk. Startlocatiekeuze behouden. Uitleg Nederlands en Engels toegevoegd (915c893, bfe7830, 425920f). Tests overgeslagen met voorafgaande toestemming van Leendert; live controle en controle van multiplayer nog open.
- `Afgerond` (Claude voor Wim, 2-1-2027) **Weer in één keer reizen via de kaart.** Wens van Wim. Klikken op de kaart brengt je er weer meteen heen, ook in het gewone spel en in een kamer. Dit draait het deel in `src/app.js` van de taak hierboven terug (915c893 en bfe7830). Leendert had dat bewust zo gezet; wil hij het toch alleen in Sandbox, dan is dit met één terugdraai weg.
- `Nieuw` **Bedrijfseigendom en inkomsten uit werk van anderen.** Wanneer een speler in een bedrijfspand van een medespeler werkt, laat een duidelijk vooraf getoond, begrensd bedrag of aandeel van de opbrengst naar de eigenaar gaan; voorkom dubbele afrekening en behoud een zinvolle beloning voor de werknemer.
- `Nieuw` **Herkenbare bestaande landmarks verbeteren.** Modelleer de karakteristieke KNMI-toren in De Bilt op de juiste plek en schaal; verbeter Landmerk in De Bilt (exacte locatie en naam verifiëren) en de kerk van Westbroek op basis van openbare referenties. Sluit aan op bestaande P1-kwaliteitstaak.
- `Afgerond` (Claude voor Wim, 2-1-2027) **Dorpsbeurs: productie beïnvloedt aandelen.** Elke klant in de bakkerij steunt de koers van de bakkerij, ook als je er zelf aandelen van hebt. Met alleen jouw werk komt er hooguit 4% bij, en kopen en verkopen kost samen 2%. Zie Dorpsbeurs koppelen aan spelgebeurtenissen.

- `Aan het werk` (ChatGPT, branch `main`, sinds 01-01-2027) **Missietab overzichtelijk en compact maken.** Herontwerp de bestaande missielijst zodat spelers niet eindeloos verticaal hoeven te scrollen. Groepeer missies in compacte, inklapbare categorieën (bijvoorbeeld landbouw, productie, vervoer, luchtvaart en overige), met actieve missies bovenaan en een overzichtelijke kaart- of rasterweergave die ook op telefoon werkt. Geef iedere missie een eigen herkenbaar icoon, expliciet ook pannenkoeken bakken; controleer de volledige missielijst op ontbrekende iconen. Behoud alle bestaande missies, voortgang, beloningen en startacties; test de navigatie op kleine en grote schermen. Sluit aan bij de bestaande P1-taak intuïtieve UI. Voortgang: ontbrekende iconen, zes inklapbare categorieën, actieve missie bovenaan en raster op brede schermen staan op main (2869aa3, 3ad3e01, 47e76a4, 556f2c4, 2d175aa). Leendert heeft vooraf toestemming gegeven om zonder tests rechtstreeks op main te zetten; browsercontrole nog niet uitgevoerd. Mobiele kaarten compacter gemaakt en raster vanaf 650 px, aanraakknoppen minimaal 44 px (2da75a7). Visuele controle nog open. Aanvullend op main: zoekveld met wisknop (9d31cef), percentages voor telbare missies (4dd1b91); categorieaantallen waren al aanwezig. FPS-uitslag heeft reeds een kopieerknop. Spelmodus boven instellingen (7f23ba6), shop toont bezit en ontbrekend bedrag (2c1a1b2), trekkerkeuze toont vrijspeelvoorwaarden (7b690db) en rijparameters (52e6b63). Munda-kaarten onderscheiden eigen en door anderen gekochte panden visueel (7a66663), uitsluitend via CSS. Automatische tests, vertalingen en browsercontrole nog open; geen andere claims gewijzigd.

- `Nieuw` **Madio — Nederlandstalige dorpsradio in voertuigen.** Noem de radiozender en de radiobediening Madio. Voeg in voertuigen met een zitplaats/interieur een duidelijk radioknopje toe (desktop en telefoon) waarmee de speler de radio aan/uit zet en het volume regelt. Speel standaard zacht op de achtergrond een doorlopende Nederlandstalige uitzending met actuele nieuwsberichten over daadwerkelijke gebeurtenissen in het spel (ook in multiplayer), afgewisseld met muziek, voorgedragen gedichten over het dorp en feitelijk gecontroleerde verhalen over de lokale geschiedenis van gemeente De Bilt. Gebruik originele, rechtenvrije of correct gelicentieerde muziek en teksten; voorkom herhaling, verzonnen nieuws en onnodige netwerk- of renderbelasting. Onthoud de persoonlijke volume-instelling en laat de radio stoppen bij uitstappen.

- `Nieuw` **Voertuigenshop met voertuigafbeeldingen zoals Munda.** Toon bij elk voertuig een herkenbare afbeelding van het daadwerkelijke 3D-model, ook voordat het gekocht of vrijgespeeld is. Niet in bezit: afbeelding in grijstinten; in bezit: dezelfde afbeelding in volledige kleur, direct na aankoop. Toon naam, prijs en eventuele vrijspeelvoorwaarden. Zorg dat spelers vooraf alle toekomstige voertuigen kunnen bekijken, op desktop en telefoon. Hergebruik lichte thumbnails en de bestaande eigendomsstatus; voorkom extra 3D-renderbelasting.

- `Afgerond` (Codex, 2-1-2027) **[#717](https://github.com/Futuboydev/maartensdijk-3d/issues/717) Eigen spelersnaam naast je kleur.** Kies en wijzig een roepnaam in de kamer. Houd identiteit en bezit gelijk, onthoud de naam en toon hem bij spelers, chat en uitslagen. De kleur en de ID blijven gelijk bij het wijzigen. Zie `src/samenscherm.js` en `src/samenspel.js`. Getest met `test/kamerwensen.mjs`, lokaal met nagebootste gegevensverbinding.
- `Afgerond` (Codex, 2-1-2027) **[#716](https://github.com/Futuboydev/maartensdijk-3d/issues/716) Kamer met Ground Zero of eigen voortgang.** De maker kiest de spelstand. Laat deelnemers de keuze zien en houd het tijdelijke spel los van hun opgeslagen voortgang. Tijdelijke opslag en herkenbare kamercodes in `src/opslag.js` en `src/samen.js`. Getest met `test/kamerwensen.mjs`, lokaal met nagebootste gegevensverbinding.
- `Aan het werk` (Codex, branch `codex/luchtspellen`, sinds 2-1-2027) **[#715](https://github.com/Futuboydev/maartensdijk-3d/issues/715) Verdediging voor de Chinook.** Koop een fictieve uitrusting in de shop en speel volgens dezelfde trefregels als de F-35, ook in Sandbox.
- `Afgerond` (Codex, 2-1-2027) **[#714](https://github.com/Futuboydev/maartensdijk-3d/issues/714) Tikkertje in de kamer.** Speel rondes met een herkenbare tikker, overdracht bij aanraken en een uitslag, ook met robots. Drie rondes van 30 seconden, ook tegen robots. Zie `src/tikkertje.js` en `src/tikscherm.js`. Getest met `test/kamerwensen.mjs`, lokaal met nagebootste gegevensverbinding.
- `Afgerond` (Codex, 2-1-2027) **[#713](https://github.com/Futuboydev/maartensdijk-3d/issues/713) Zichtbare eigenaar bij het huis.** Zet de spelersnaam en kleur op het bord, laat zien bij wie je voor de deur staat en vier de aankoop. Sluit aan op Munda en het bestaande kadaster. De borden en de koopbevestiging staan in `src/pandbeeld.js` en `src/munda.js`. Getest met `test/kamerwensen.mjs`, lokaal met nagebootste gegevensverbinding.
- `Afgerond` (Claude voor Wim, 1-1-2027) **[#712](https://github.com/Futuboydev/maartensdijk-3d/issues/712) Snellere branduitbreiding.** Gras vat twee keer zo snel vlam, daarna volgen de gebouwen, en een bosbrand breidt uit na 60 tellen in plaats van 110, met elke 14 tellen een haard erbij. Ook in de Sandbox en zonder missie. Zie Brandgevaar.
- `Aan het werk` (Codex, branch `codex/luchtspellen`, sinds 2-1-2027) **[#710](https://github.com/Futuboydev/maartensdijk-3d/issues/710) Waterzak los en weer vast.** Maak de waterzak van de Chinook apart los tijdens de vlucht, toon de val en laat de blusmissie doorgaan na aankoppelen.
- `Aan het werk` (Codex, branch `codex/luchtspellen`, sinds 2-1-2027) **[#709](https://github.com/Futuboydev/maartensdijk-3d/issues/709) Inslag op het geraakte object.** Pas zichtbare schade of brand toe op de plek van de treffer, voorkom verre branden en deel de schade in de kamer.
- `Aan het werk` (Codex, branch `codex/luchtspellen`, sinds 2-1-2027) **[#707](https://github.com/Futuboydev/maartensdijk-3d/issues/707) Treffers buiten de missie.** Verwerk treffers van de F-35 op spelers en computergestuurde figuren ook buiten de missie en voorkom dubbele schade.

## Eerst

- `Aan het werk` (Codex, branch `codex/prestatiemeting-30`, sinds 2-1-2027) **Prestatiemeting na de 30 PR’s.** Herstel de vergelijking van #771–800, meet het spel en onderzoek de zwaarste robotberekening voor C++/Wasm (#765).

- `Afgerond` (Claude voor Wim, 1-1-2027) **Samen drones onderscheppen.** In een kamer zie je dezelfde drones als degene die de missie begon.
  Zit je ook in een F-35, dan doe je mee. Je ziet elkaars raketten, niet elkaars kogels. Wie er minstens een neerhaalt wordt betaald.
  Stapt de eerste uit, dan gaat een ander die vliegt verder. Wie geen F-35 heeft ziet de drones alleen. Met echte telefoons niet
  geprobeerd. Bestanden: `src/samendrones.js`, `src/drones.js`, `src/droneklus.js`. Test: `test/samendrones.mjs`.
- `Afgerond` (Claude voor Wim, 31-12-2026) **F-35-droneonderschepping (hoge prioriteit).** Een missie voor wie een F-35 heeft: drie
  golven met samen 18 zelfbedachte drones zonder piloot, die na een tijd wegvliegen. Een knop (B, RB of het vizier op je telefoon)
  doet alles; het toestel kiest zelf tussen AIM-120, AIM-9X en GAU-22/A. Die hangen zichtbaar onder de vleugels en de romp. In de
  helm zie je de drones, of je doel vast is en wat je nog hebt. Alleen drones kunnen geraakt worden, brokstukken branden op in de
  lucht. Elke golf en elke landing vult je bij. €200 per ster. `src/drones.js`,
  `src/droneklus.js`, `src/dronebeeld.js`, `test/drones.mjs`.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Beleggen op de dorpsbeurs.** Munda heeft een tweede tabblad: tien plekken uit het spel met verzonnen koersen die voor iedereen gelijk zijn, een grafiek per uur, dag, week of maand, kopen en verkopen, winst en verlies, en dividend dat niet elke dag komt. Bestanden: `src/beurs.js`, `src/beursscherm.js` en `src/munda.js`. Test: `test/beurs.mjs`. Zie [#512](https://github.com/leendertvang-dot/maartensdijk-3d/issues/512).
- `Afgerond` (Claude voor Wim, 31-12-2026) **Zendmast Lopik (Gerbrandytoren) aan de horizon.** Hij staat op de echte plek bij IJsselstein, bijna 19 kilometer van het dorp, en is even groot in beeld als in het echt: ruim één graad hoog. Je ziet hem vanaf open land, vanaf de kerktoren en uit de lucht, maar niet in dichte regen. In de winter branden 's avonds 120 lampen langs twaalf kabels, met een piek en voetlichten. De stand van de drie blokken om de toren is geschat. Wens van Leendert (31-12-2026). Bestand: `src/zendmast.js`.

- `Afgerond` (Claude voor Wim, 1-1-2027) **Bosbrand samen blussen.** In een kamer brandt het bos voor iedereen op dezelfde plek. Je ziet de
  waterzak onder de Chinook van een ander slingeren, vollopen en leegstorten, en zijn water telt ook bij jou. Wie meehielp wordt betaald.
  Gaat degene weg bij wie de brand begon, dan neemt een ander het over. Zonder eigen Chinook zie je de brand wel. Met echte telefoons
  is het niet geprobeerd. Bestanden: `src/samenbos.js`, `src/samenblus.js`, `src/bos*.js`. Test: `test/samenbos.mjs`.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Chinook: bosbranden blussen met Bambi Bucket (hoogste prioriteit).** Wens van
  Leendert (31-12-2026), zie [#495](https://github.com/leendertvang-dot/maartensdijk-3d/issues/495). Kies de missie bij Missies of
  druk in de Chinook op B. Er hangt een oranje waterzak van 7.500 liter onder, die echt slingert. Hang op 9 meter boven een plas
  of brede sloot en hij loopt vol; boven het vuur gooi je hem leeg met B, RB of de druppel op je telefoon. Met drie tot vijf
  ladingen is de brand uit, en je krijgt één tot drie sterren en geld. Er zijn negen plekken, midden in bos binnen de gemeente en
  ver van elk huis. Je hebt er een eigen Chinook voor nodig (of Sandbox), zoals in
  [#503](https://github.com/leendertvang-dot/maartensdijk-3d/issues/503) staat. Hoe diep een plas is weten we niet; dat volgt uit hoe breed hij is. Bomen worden niet zwart. In het spel heet het waterzak, want de naam
  uit de wens is een merk. Bestanden: `src/bos{brand,beeld,klus}.js`, `src/waterzak.js`, `src/vuurvel.js` (vuur en rook, uit
  `src/blusbeeld.js` gehaald), `test/bosbrand.mjs`, en een paar regels in onder meer `src/app.js`, `src/chinook.js`,
  `src/missies.js`, `src/kaart.js` en `public/stijl.css`.

- `Afgerond` (Codex, 1-1-2027) **Terrein tijdens vluchten met de Chinook, helikopter en F-35.** Bij De Bilt en Bilthoven laadt het volgende vak zodra een plek vrijkomt. In de andere dorpen komen huizen en grond langs de route eerder binnen. `src/bilt.js`, `src/kernen.js`, `src/kernland.js` en `src/motor.js`. `test/bilt.mjs` en `test/vliegbeeld.mjs` controleren de laadvolgorde en twaalf vaste plekken per vlucht. Zeven vluchten, maximaal 0,41% beeldverschil. Zie [#504](https://github.com/Futuboydev/maartensdijk-3d/issues/504).
- `Afgerond` (Claude voor Wim, 31-12-2026) **Vloeiende wereld tijdens vliegen (hoge prioriteit).** Wens van Leendert (31-12-2026), zie
  [#504](https://github.com/leendertvang-dot/maartensdijk-3d/issues/504). Het land wordt vooruit geladen op de plek waar je over
  een paar tellen bent, ook als je klaarzit om op te stijgen. De Bilt en Bilthoven zie je nu van ver liggen in plaats van vanaf 600
  meter: daar lag eerst een kaal fotovlak. Ook de wazige strook op de rand van het dorpsland is weg, en nieuwe bomen komen erbij zonder
  hapering. In `src/vooruit.js`, `src/bilt.js`, `src/kernland.js` en `src/groen.js`; `test/vliegbeeld.mjs` vliegt met de
  snelheid van de F-35 over de gemeente en vergelijkt elk beeld met hetzelfde beeld als alles er staat.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Strikte voertuigprogressie (hoge prioriteit).** Wens van Leendert (31-12-2026), zie
  [#503](https://github.com/leendertvang-dot/maartensdijk-3d/issues/503). Je begint lopend, en rijden, vliegen, racen, ringen vliegen,
  boerenwerk en vracht bezorgen kan pas met een voertuig dat je zelf hebt gekocht. Dat geldt voor elke knop, toets, missie, het
  startscherm en een uitnodiging van een ander; steeds gaat de shop open. Ook de gewone trekker moet je kopen (€350). De vrachtwagen
  staat nu in de shop (€250). De hakselaar hoort bij je trekker. Bij Missies zie je wat je nodig hebt en wat het kost. Te voet
  verdien je genoeg: 100 meter lopen is een fiets, drie dozen worst bij 1906 minstens €480. De robots volgen dezelfde regel voor
  vracht en gras. De brandweerwagen en de proefrit van de wagenbouw blijven bij hun klus horen, en in Sandbox mag alles. De
  loopbezorger en de Vierklank uit #503 staan hieronder. Bestanden: `src/app.js`, `src/progressie.js`, `src/missies.js`,
  `src/missiewerk.js`, `src/racescherm.js`, `src/winkel.js`, `src/dorp.js`, `test/bezit.mjs`.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Geen gratis voertuigen na missies (hoge prioriteit).** Wens van Leendert (31-12-2026), zie
  [#502](https://github.com/leendertvang-dot/maartensdijk-3d/issues/502). Een voertuig dat je alleen voor een race, het ringenspel of een
  rondvlucht kreeg, verdwijnt na afloop, en je staat te voet waar je begon. Dat geldt ook als je halverwege stopt. De geleende
  helikopter vliegt de rondvlucht helemaal zelf, dus je kunt er niet mee wegvliegen. Is de brand uit, dan gaat de brandweerwagen
  terug naar de kazerne zodra je wegrijdt, en de wagen uit de wagenbouw is voor een proefrit van 300 meter. Wat je hebt gekocht houd
  je gewoon, en in Sandbox verandert er niets. De gewone trekker en de vrachtwagen van de fabriek kun je nog lenen; dat hoort bij
  [#503](https://github.com/leendertvang-dot/maartensdijk-3d/issues/503). Bestanden: `src/app.js`, `src/blusklus.js`, `src/heli.js`,
  `test/geenvrij.mjs`.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Lopend geld verdienen (hoge prioriteit).** Wens van Leendert (31-12-2026). Bestaande banen in gebouwen en optionele bezorgmissie; genoeg verdienen voor eerste trekker. Zie [#503](https://github.com/leendertvang-dot/maartensdijk-3d/issues/503).
- `Afgerond` (Codex voor Wim en Leendert, 1-1-2027) **De Vierklank bezorgen.** Na 100 meter lopen kun je voor €40 een fiets kopen.
  Kies bij Missies voor De Vierklank bezorgen, stap op met F of de fietsknop en stop in de groene ring bij de bakkerij.
  Volg de pijl langs drie brievenbussen. Met de camera achter je (C) zie je de kranten uit de fietstassen verdwijnen.
  Je verdient één keer €60 per ronde. De volgende ronde begint bij de supermarkt. In Sandbox kun je meteen fietsen zonder loon.
  Bij opnieuw laden houd je je voortgang. Na een sprong via de kaart haal je alleen de resterende kranten opnieuw op.
  Zie [#503](https://github.com/Futuboydev/maartensdijk-3d/issues/503) en de taakverdeling in #531. Bestanden zijn
  `src/vierklank.js`, `src/krantklus.js`, `src/krantbeeld.js`, `src/progressie.js`, de missies en `src/app.js`.
  Getest met `test/vierklank.mjs` en `test/bezit.mjs`.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Deelbare AI-instructies en onboarding (prioriteit 1).** De zeven uitnodigingen
  `help-*.txt` leggen nu stap voor stap uit hoe je een gratis GitHub-account maakt, je e-mailadres bevestigt, GitHub aan Codex of
  Claude koppelt, een fork maakt en een pull request indient. Voor werk aan gebouwen, straten en groen vragen ze de agent eerst in
  Street View te kijken, per traject van ongeveer 250 meter, met de grenzen erbij: niets in bulk, geen beeld van Google in de repo
  en niets over bewoners. Zonder browser of beeld meldt de agent dat en gebruikt hij open bronnen. De schermen van GitHub, Codex en
  Claude zijn niet met een nieuw account nagelopen.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Contributor-ranking op de hometab (prioriteit 1).** Het startscherm toont de vijf
  accounts met de meeste samengevoegde pull requests, met een knop die de opdracht voor je AI-agent kopieert. Op een groot scherm
  staat dat rechtsonder, op een klein scherm achter de knop Meebouwen. `dev/makers.mjs` telt bij elke publicatie, dus na elke
  samenvoeging. De browser praat zelf niet met GitHub en ziet geen token; bots tellen niet mee. Zonder telling blijft de knop
  werken. Getest met `test/makers.mjs`, op computer en telefoon.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Zondagse kerkdienst in de Dorpskerk (prioriteit 1).** Het spel telt nu dagen, en elke
  zevende dag is zondag: dan luidt de klok, krijg je de melding "Het is zondag, ga naar de kerk" en wijst het missiekaartje de weg,
  tenzij je al een missie volgt. De kerk zit van 7 tot 22 uur vol met fictieve mensen, vrouwen met hoedjes en mannen in pak. Je gaat
  zitten, de dominee leest de Tien Geboden voor (kort en in eigen woorden, als tekst en met de stem van je apparaat), het orgel
  speelt en de collectezak gaat langs alle rijen. Je ziet vooraf wat je geeft en overhoudt, en mag ook niets geven.
  De collecte is 10% van je vermogen: geld, panden voor wat verkopen oplevert, en voertuigen voor 80% van de prijs. Er wordt nooit
  bezit verkocht: heb je te weinig geld, dan is het wat je hebt, zonder schuld. Geld en dag worden in een keer bewaard, dus een
  tweede keer op dezelfde zondag kan niet, ook niet na opnieuw laden. In Sandbox kost het niets. Bij samen spelen heeft elke speler
  zijn eigen week, dienst en collecte. In `src/zondag.js`, `src/kerkdienst.js` en `src/kerkgangers.js`, getest met
  `test/kerkdienst.mjs`, ook als telefoon.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Crashes en permanent total loss (hoge prioriteit).** Wens van Leendert (31-12-2026),
  [#510](https://github.com/leendertvang-dot/maartensdijk-3d/issues/510). In volle vaart recht tegen een muur, een gebouw of een
  boom, of te veel klappen bij elkaar, en je voertuig is weg: ook na opnieuw laden, en in de shop koop je een nieuwe. Jij staat
  veilig naast het rokende wrak. De auto haalt dat vanaf ongeveer 120 km/u, de helikopter, de Chinook en de F-35 vanaf 80 en de
  motorfiets vanaf 90; de trekker alleen als alle klappen samen te veel zijn. Vanaf 25% heel waarschuwt het spel. Gewoon landen en
  een tikje doen niets. Trekkers die je had vrijgespeeld krijg je terug met een nieuwe trekker. In Sandbox ben je niets kwijt, en
  in een race en het ringenspel blijft alles heel. In `src/crash.js`, `src/schade.js` en `src/conditie.js`, getest met
  `test/crash.mjs`, ook als telefoon.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Schade en betaalde reparaties (hoge prioriteit).** Wens van Leendert (31-12-2026),
  [#510](https://github.com/leendertvang-dot/maartensdijk-3d/issues/510). Schade telt op en blijft bewaard, per voertuig, ook als
  je uitstapt of het spel sluit. Onder de snelheid staat hoe heel hij nog is. Helikopters en de F-35 gaan nu ook stuk van een harde
  landing of een botsing. Laten maken kan op vier plekken, met een speld op de kaart en een bord met een steeksleutel: een open
  garage aan de Industrieweg, het terrein van de wagenbouw in Groenekan, het erf (alleen de trekker) en een onderhoudsveld voor
  vliegtuigen in het weiland langs de Tolakkerweg. Je ziet eerst wat het kost, hooguit 40% van een nieuwe, en betaalt dan pas. Heb
  je te weinig, dan rijdt hij nog. In Sandbox is het gratis. De garage en het veld zijn verzonnen, in het echt staat daar niets.
  In `src/conditie.js`, `src/garage.js`, `src/garagebeeld.js` en
  `src/garagebezoek.js`, getest met `test/reparatie.mjs`, ook als telefoon.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Taxiritten (hoge prioriteit).** Wens van Leendert (31-12-2026). Passagiers stappen vanaf stoep daadwerkelijk achterin en uit. Zie [#505](https://github.com/leendertvang-dot/maartensdijk-3d/issues/505).
- `Afgerond` (Claude voor Wim, 31-12-2026) **Betaalde helikopterrondvluchten.** Met je eigen helikopter haal je twee mensen op bij een weiland. Ze stappen elk door hun eigen deur in en zitten zichtbaar achterin. Er zijn drie tochten: boven het dorp, langs de landgoederen, en langs twee molens en Fort Ruigenhoek. Bij elke plek vertelt de gids iets, met de stem van je eigen apparaat en als tekst met bron. Je krijgt geld als ze weer zijn uitgestapt, en meer als je rustig vliegt. Wens van Leendert (31-12-2026). Bestanden: `src/rondvlucht.js`, `src/rondklus.js`, `src/verteller.js` en `bouw/helikopter.py`. Zie [#507](https://github.com/leendertvang-dot/maartensdijk-3d/issues/507).
- `Afgerond` (Claude voor Wim, 31-12-2026) **Brand door gemiste schoten.** Mis je met de F-35 een drone, dan breekt er soms brand uit
  op de dichtstbijzijnde vaste plek in het dorp of het bos, hooguit twee keer per missie. Je krijgt een melding en €100 boete, of
  wat je nog hebt als dat minder is. Blus je hem zelf met de brandweerwagen of de Chinook, dan krijg je precies die boete terug en
  geen loon: aan je eigen brand verdien je niets. Een bosbrand krijg je alleen als je een Chinook hebt. Gebouwen branden niet.
  Wens van Leendert (31-12-2026). `src/verdwaald.js`, getest in `test/drones.mjs`. Zie [#509](https://github.com/leendertvang-dot/maartensdijk-3d/issues/509).
- `Afgerond` (Claude voor Wim, 31-12-2026) **Dynamische brandverspreiding.** Wie op tijd blust, merkt er niets van. Kom je laat, dan gaat het vuur stuk voor stuk verder, liefst met de wind mee: in het dorp door het gras, in het bos naar de bomen ernaast. Je krijgt een melding, en water zet het stil. Er zit een grens op (14 stukken gras, 12 extra haarden in het bos), dus de brand is altijd nog uit te krijgen. In het dorp blijft het vuur negen meter van elk gebouw en komt het niet op straat, op een erf of op het water: echte huizen laten we niet branden. Op vier van de elf plekken is er daardoor weinig of niets om op over te slaan. Geldt voor de brandweerwagen en voor de Chinook. Wens van Leendert (31-12-2026). Bestanden: `src/brandgroei.js`, `src/blus.js`, `src/bosbrand.js`. Zie [#509](https://github.com/leendertvang-dot/maartensdijk-3d/issues/509).
- `Afgerond` (Claude voor Wim, 31-12-2026) **Bakkerij op juiste plek (hoge prioriteit).** Wens van Leendert (31-12-2026), zie
  [#501](https://github.com/leendertvang-dot/maartensdijk-3d/issues/501). De speelbare bakkerij zit nu in het pand aan de Dorpsweg
  waar in het echt de bakker zit: het lage pand met de twee houten puntgevels. Volgens de BAG is dat een winkel met een werkplaats
  erachter. De ingang, de stip op de kaart en de missie zijn mee verhuisd, en achter het glas ligt brood. In het oude pand zit weer
  een eetzaak. Bij een lage pui hangt het zonnescherm hoger, zodat je eronderdoor loopt. De kleur van het scherm en de inrichting
  zijn verzonnen, en er staat geen naam op. Bestanden: `src/bakker.js`, `src/bakkervorm.js`, `bouw/tabel_dorpsweg.py`,
  `bouw/winkel.py`.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Avatar en camera 1: jezelf zien lopen (hoge prioriteit).** Wens van Leendert (31-12-2026), zie [#497](https://github.com/leendertvang-dot/maartensdijk-3d/issues/497). Met C of de cameraknop, die op de telefoon nu altijd in beeld staat, kijk je van achteren mee als je loopt. Je draait mee met waar je heen gaat en je rent echt. De camera blijft uit gebouwen; is er geen plek, dan kijk je door je eigen ogen. In het menu onder Jezelf kies je kleren, haar en huid. Medespelers zien je keuze nog niet, dat hoort bij deel 2.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Avatar en camera 2: kleding, kapper en gadgets kopen (hoge prioriteit).** Wens van Leendert (31-12-2026), zie [#497](https://github.com/leendertvang-dot/maartensdijk-3d/issues/497). Voor de deur van de drie kappers en twee kledingwinkels pas je met de camera voor je, en koop je met speelgeld: kleuren, een lange jas, muts, staart, krullen, geverfd haar, zonnebril, rugzak en hardloopschoenen waarmee je iets harder rent. Wat van jou is, hangt in het menu onder Jezelf. Medespelers zien wat je draagt, ook op de fiets. Je gaat niet naar binnen.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Bank in Munda: lenen, hypotheek en faillissement.** Eerste deel van
  [#528](https://github.com/leendertvang-dot/maartensdijk-3d/issues/528), met de prijzen van nu. Lenen naar wat je bezit (9% rente), een
  hypotheek met het pand als onderpand (4%, een kwart zelf). Een speldag telt als een maand en loopt alleen als je speelt. Drie keer niet
  betalen: de bank verkoopt je bezit, en is dat niet genoeg, dan is het game over en begin je opnieuw. Sandbox heeft geen bank en bots
  lenen niet. Van niemand is iets gewist. Bestanden: `src/bank.js` en `src/bankscherm.js`. Test: `test/bank.mjs`.
- `Nieuw` **Realistische economie en eenmalig opnieuw beginnen (prioriteit 1).** Tweede deel van #528, na de bank. Wens van Leendert (31-12-2026). Begint met het eenmalig wissen van alle geld en bezit van iedereen: spreek eerst met Leendert en Wim af wanneer. Zie [#528](https://github.com/leendertvang-dot/maartensdijk-3d/issues/528).
- `Aan het werk` (Codex, branch `codex/pandenkaart-1jan`, sinds 1-1-2027) **Panden en eigenaren op de grote kaart.** Vervolg op [#529](https://github.com/Futuboydev/maartensdijk-3d/issues/529). Met een aparte keuze op de kaart de zeven panden van Munda, de eigenaar of verkoopstatus en de plek voor de deur laten zien.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Elk pand een eigenaar bij samen spelen.** Heeft een ander in de kamer een pand op Munda, dan
  staat dat er met zijn kleur bij, ook op het bord voor het huis, en kun je het niet kopen. Kopen er twee tegelijk, dan houdt wie het eerst in
  de kamer was het, en een mens gaat voor een robot; de ander krijgt alles terug. Er is geen spelserver: iedereen neemt zijn eigen
  spel mee, dus wie los van elkaar hetzelfde pand kocht, houdt het allebei. Sandbox telt niet mee. Bestand: `src/eigenaar.js`. Test:
  `test/eigenaar.mjs`. Zie [#529](https://github.com/leendertvang-dot/maartensdijk-3d/issues/529).
- `Afgerond` (Claude voor Wim, 1-1-2027) **Geen meer meer tijdens het laden.** Onder het hele dorp ligt één watervlak. Zolang een stuk nog laadde zag je dat als een groot meer, ook op het startscherm. Nu zie je daar gras en straat. Sloten en vijvers zijn gelijk gebleven. Bestand: `src/dingen.js`. Test: `test/laadgrond.mjs`.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Less is more (hoge prioriteit).** Wens van Leendert (31-12-2026). Op elk scherm één knop Menu met alles erin, ook op de computer; de balken met knoppen van 30-12 zijn weg. Los in beeld staan alleen Menu, Camera en in een voertuig Uitstappen. Wat je nog niet hebt staat alleen in de shop. Dubbele knoppen zijn weg, de starttekst is korter, de draaitip is een smalle regel die vanzelf verdwijnt en de opdracht om te lopen blijft weg zolang je rijdt. Alle functies en missies zijn er nog. Niet gedaan: objecten in het dorp zelf. Bestanden: `src/taakbalk.js`, `public/index.html`, `public/stijl.css`. Tests: `test/taken.mjs`, `test/schermvrij.mjs` en `test/winkel.mjs`. Zie [#499](https://github.com/leendertvang-dot/maartensdijk-3d/issues/499).
- `Afgerond` (Claude voor Wim, 1-1-2027) **Anderen zien je wrak.** Na een total loss blijft je auto, trekker, helikopter, Chinook of F-35 ook bij
  de anderen in je kamer staan, met dezelfde deuken en rook. Loop je 160 meter weg, dan is het opgeruimd. Dat laatste deed het spel
  ook alleen spelend nog niet: je oude wrak bleef staan. Het wrak is hard: je loopt en rijdt er niet doorheen, en het verkeer stopt ervoor. Bestanden:
  `src/samenwrak.js`, `src/samenschade.js`, `src/crash.js`. Test: `test/samenschade.mjs`.
- `Afgerond` (Codex, 31-12-2026) **Trekkerkeuze en Tumbler.** In de instellingen en de voertuigshop kun je de uitvoering
  van de trekker ook te voet kiezen. Achter het stuur wissel je met Y of de wisselknop. Je moet stilstaan en eerst de wagen,
  het werktuig of de voorlader afkoppelen. Oudere eindstanden tellen mee zonder een tweede betaling. Zie #498,
  `src/progressie.js`, `src/boer.js`, `src/app.js`, `src/spelmenu.js`, `public/index.html`, `public/stijl.css`.
  Bij 1906 heet de mengmachine de Tumbler. Die naam zie je bij het vullen, starten en regelen van de temperatuur
  (#491, `src/slagerijbezoek.js`, `src/engels.js`). Getest met `test/winkel.mjs`, `test/progressie.mjs`,
  `test/werkplaats.mjs`, `test/ui.mjs` en `test/slagerij.mjs`.

- `Afgerond` (Codex, 31-12-2026) **Open werk van 30 december samen testen en publiceren.** De bijdragen zijn
  samengebracht in #435 en #483 en gepubliceerd via GitHub Pages. De botsingskaart bij de carport is bijgewerkt in #486.
  De giertank met zodenbemester is gecontroleerd met `test/gier.mjs` (#369). De meting van `dev/driehoekgrens.mjs`
  bij de laan in de zomer om 16.00 uur gaf voor de zes eerder te zware scènes medianen van 341.883 tot 444.537
  driehoeken na stabilisatie op Normaal (#406).

- `Afgerond` (Codex, 30-12-2026) **Motorfiets kiezen in het voertuigmenu.** Naast Auto staat Motorfiets op het startscherm
  en in de voertuigenbalk, ook op de telefoon. Met Shift+R stap je op en met R stap je af. De motor kost €110 en
  is in Sandbox vrij te gebruiken. De kaart blijft onder M.
  Knoppen en bediening in `public/index.html`, `public/stijl.css`, `public/dorp.css`, `src/app.js` en `src/engels.js`.
  Tests in `test/winkel.mjs`, `test/dorpsleven.mjs` en `test/ui.mjs`.

- `Afgerond` (Codex, 30-12-2026) **Gemeente De Bilt. Deel De Bilt en Bilthoven.** Nieuwe kaartdelen blijven voortaan binnen
  GM0310. Geen uitbreiding richting Hilversum. De twee zuidelijke woonplaatsen hebben terrein, straten, water, bos en
  gebouwen tot aan de gemeentegrens. Via de kaart kom je op de Hessenweg en de Julianalaan. Deze straten hebben
  gedetailleerde daken, puien en parkeerplaatsen. Buiten de winkelstraten zijn dakvormen en hoogtes geschat.
  De Leyenseweg en de Soestdijkseweg Noord lopen door bij het spoor, voorlopig op maaiveldhoogte.
  Gebouwd met `bouw/gemeentebron.py`, `bouw/bilt.py` en `bouw/winkelstraat.py`. Laden en botsen in `src/bilt.js`
  en `src/biltgrond.js`. Getest met `node test/bilt.mjs kaart`. De andere drie kernen staan hieronder.
- `Afgerond` (Claude, 30-12-2026) **Westbroek, Groenekan en Hollandsche Rading.**
  Deel van Gemeente De Bilt hierboven, op 29-12-2026 zo verdeeld door Leendert: Codex doet De Bilt en Bilthoven, Claude deze drie
  dorpen. Bekeken in Street View en in woorden opgeschreven in `docs/waarnemingen.md`. Land tot aan de gemeentegrens met sloten, heggen,
  bomen, bruggetjes, borden en geparkeerde auto's, 2.500 huizen met de gevels van het dorp, drie kerken, twee molens, twee forten en
  de A27 en het spoor tot voorbij Groenekan. Op de kaart staan zes nieuwe plekken en de gemeentegrens. Zie `bouw/kernen.py`,
  `src/kernland.js`, `src/kernen.js` en `src/kerngrond.js`. Getest met `node test/kernen.mjs kaart`.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Tunnels onder het spoor in Bilthoven.** De Leyenseweg en de Soestdijkseweg Noord gaan nu echt onder het spoor door, en bij het station ligt de tunnel voor fietsers en voetgangers. Diepte, breedte, helling en bruggen zijn gemeten in de open hoogtekaart van Nederland. Langs de Leyenseweg ligt het fietspad hoger dan de rijbaan, zoals in het echt. Hekken, lampen en kleuren zijn verzonnen, en de trap naar het perron ontbreekt. De Groenekanseweg houdt zijn slagbomen. Bestanden: `bouw/tunnels.py`, `src/tunnels.js`, `src/tunnelbeeld.js`. Test: `test/tunnel.mjs`.
- `Afgerond` (Claude voor Wim, 1-1-2027) **Verkeer in Bilthoven en De Bilt.** Auto's en fietsers rijden er over de echte straten, met de
  kruispunten en de rijrichting uit het open wegenbestand, en ook van en naar Maartensdijk en Groenekan. Op brede wegen buiten de
  bebouwing ligt een streep in het midden. Door de tunnels onder het spoor rijdt nog niemand. Hoeveel verkeer er is, is verzonnen.
  Bestanden: `bouw/biltwegen.py`, `src/wegennet.js`, `src/bilt.js`. Test: `test/biltverkeer.mjs`.
- `Afgerond` (Claude voor Wim, 1-1-2027) **Bilthoven en De Bilt: straten zoals ze echt liggen.** Stoepen, fietspaden, klinkers en asfalt
  komen nu uit de open basiskaart, met een betonnen band erlangs en zonder kartels. Op hun echte plek staan ruim 5.000 lantaarns,
  1.400 borden, 2.000 paaltjes, bankjes, fietsenrekken, bushokjes en speeltoestellen, en op de parkeervakken ruim 9.000 auto's. Welke auto,
  welk bord en welk speeltoestel is verzonnen. De twee winkelstraten en de tunnels zijn gelijk gebleven. Straatnaamborden ontbreken
  nog: daar is op de plaat met namen geen ruimte meer voor. Bestanden: `bouw/biltstraat.py`, `bouw/erven.py`, `src/bilt.js`,
  `src/biltgrond.js`, `src/omgeving.js`. Test: `test/biltstraat.mjs`.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Gemeente De Bilt: heggen, auto's en sloten.** In Hollandsche Rading staan 876 heggen op de plek waar de
  luchtfoto ze laat zien. Bij de huizen in Westbroek, Groenekan en Hollandsche Rading staan auto's op de oprit, en in Bilthoven en De Bilt
  langs de straat; welke auto waar staat is verzonnen. De smalle sloten rond Maartensdijk zijn aan elke kant een halve meter breder. Van
  dichtbij is de kopse kant van een heg niet meer fel lichtgroen. Bestanden: `bouw/erven.py`, `bouw/radingheg.py`, `bouw/grondkaart.py`,
  `bouw/buiten.py`, `src/erven.js`. Test: `test/erven.mjs`.

- `Afgerond` (Codex, 30-12-2026) **Samen koffie met een vaste stoel en gebak.** Wie blijft zitten, houdt zijn plek als iemand anders opstaat. Iedere gast heeft een eigen kopje, schoteltje, vork en drie stukjes gebak. De gastheer loopt achter de stoelen langs.
  Bestanden: `src/koffievisite.js`, `src/koffiebeeld.js`, `src/koffie.js`, `src/koffiekamer.js` en `src/koffiehuis.js`. De browserproef in `test/koffie.mjs` controleert vijf gasten, wisseling van spelers en de beweging van de handen op computer en telefoon.

- `Afgerond` (Codex, 29-12-2026) **Sandbox en dorpsleven.** Nieuwe wens van Leendert (28-12-2026). Behoud geld, missies, de voertuigshop en
  scores in het gewone spel. Dit vervangt het eerdere verzoek om het geldsysteem te verwijderen. Kies op het startscherm
  ook Sandbox om alles zonder geld of ontgrendelingen te proberen, los van je gewone opslag.
  - Een blijvend uitklapbare legenda voor machinebesturing en duidelijke ingangen op straat en op de kaart.
  - Samen aan de koffietafel, groepschat binnen de kamer, elkaars spelsaldo zien en elkaar met voertuigen kunnen blokkeren.
  - Munda voor het kopen van huizen en ander vastgoed en inkomsten uit bezit.
  - Werken op het industrieterrein bij 1906 Makers van charcuterie, ossenworst en paté produceren.
  - Een bestuurbare motorfiets en vrachtwagen, met betaalde vrachtritten.
  - Aanvulling van 29-12-2026. In de Dorpsraad spelen maximaal zes mensen en robots tegen elkaar of samen.
    Veertien rondes met wijkbouw, huur, landbouw, handel, hulp, overnames en blokkades. De partij heeft een eigen kas.
  - Uitwerking in `src/strategie.js`, `src/dorpsraad.js`, `src/dorp.js`, `src/dorpsvenster.js`, `src/ingangen.js`,
    `src/munda.js`, `src/progressie.js`, `src/wegmodellen.js`, `src/auto.js`, `src/groepschat.js`, `src/koffiebeeld.js`,
    `src/samenspel.js`, `src/verbinding.js`, `src/app.js` en `public/dorp.css`. Tests in `test/strategie.mjs`,
    `test/dorpsleven.mjs` en `test/samen.mjs`.
- `Afgerond` (Claude, 30-12-2026) **Robots als echte medespelers, en ieders saldo in beeld.** Wens van Leendert (30-12-2026). Het
  strategiespel met robots, de Dorpsraad, is eruit. Er lopen nu robots in het dorp zelf, zoals een andere speler bij samen
  spelen: ze wandelen, fietsen, rijden, werken, kopen met hun eigen geld, komen bij je langs en racen mee. Je kiest er nul tot
  vijf bij Samen spelen, en ze blijven als je de kamer openzet voor vrienden. Bovenaan staat altijd jouw saldo met daarnaast
  dat van de anderen. Bestanden: `src/robots.js`, `src/robotspeler.js`, `src/robotweg.js`, `src/robotrace.js`,
  `src/saldobalk.js`, `src/verbinding.js`, `src/samenspel.js` en `src/samenscherm.js`. Test: `test/robots.mjs`.
- `Afgerond` (Claude, 30-12-2026) **1906 op het juiste adres, met een productieslagerij van binnen.** Wens van Leendert (30-12-2026).
  Het bedrijf staat aan de Industrieweg 40, met een eigen pui, etalages en een laadperron. Je loopt door de glazen deur naar binnen en
  maakt zelf ossenworst of paté: schone jas, handen wassen, vlees uit de koelcel, malen, kruiden, mengen, vullen, roken of garen,
  snijden, vacuüm trekken en op de pallet zetten. Hoe beter je timing, hoe hoger het loon. De vrachtwagen laad je bij de grote deur, en
  de robots werken er ook. De indeling en de inrichting zijn verzonnen. Bestanden: `src/slagerij*.js` en `bouw/slagerij.py`. Test:
  `test/slagerij.mjs`.
- `Afgerond` (Claude voor Wim, 1-1-2027) **Anderen zien jouw verbouwing.** Gevel, kozijnen, dak, zonnepanelen, planten en lampen van je
  panden zijn nu ook te zien bij wie in je kamer zit, naast het bord met je kleur. Ga je weg, dan is het huis bij hen weer gewoon.
  Bestanden: `src/pand.js`, `src/pandbeeld.js` en `src/verbinding.js`. Test: `test/eigenaar.mjs`.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Munda opnieuw.** Wens van Leendert (30-12-2026). Zeven bestaande panden uit het dorp
  staan te koop, elk met een foto uit het spel en een straat. Bij wat je koopt komt een bord "Van jou" te staan. Je kunt de gevel
  schilderen, de kozijnen verven, een nieuw dak kiezen en zonnepanelen, planten en lampen erbij zetten. Dat zie je meteen aan het
  huis in het dorp, en het geeft meer huur. Huisnummers staan er niet bij: regel 2 van `AGENTS.md` verbiedt ze, dus dat is aan
  Leendert. Bestanden: `src/munda.js`, `src/pand.js` en `src/pandbeeld.js`. Test:
  `test/munda.mjs`.
- `Afgerond` (Claude, 30-12-2026) **Missies duidelijk maken.** Wens van Leendert (30-12-2026). Een venster met alles waar je geld
  mee verdient: wat je doet, wat het oplevert en hoe ver je bent. Begin brengt je er meteen heen, en een kaartje in beeld zegt
  steeds wat je nu moet doen, welke kant op en hoe ver. Bestanden: `src/missies.js` en `src/missiewerk.js`. Test: `test/taken.mjs`.
- `Afgerond` (Claude, 30-12-2026) **Een balk met icoontjes.** Wens van Leendert (30-12-2026). Op de computer staan de missies, Munda,
  de voertuigshop, werken, racen, ringen, voetbal, de trein, de gebouwen en de rondleiding met icoon en naam in een vaste balk.
  Op de telefoon zitten ze samen met de andere knoppen achter Menu. De auto, motorfiets en vrachtwagen hebben elk een eigen knop;
  die van de motorfiets heeft dezelfde naam als in #424 van Codex (`#k_motorfiets` en `#b_motorfiets`), dus daar is alleen nog de
  test van over. Bestanden: `src/taakbalk.js`, `public/index.html`, `public/stijl.css` en `public/dorp.css`. Test: `test/taken.mjs`.
- `Afgerond` **Minder haperen tijdens het spelen.** (Claude voor Wim, 30-12-2026). Gemeten: drie van de vier onderdelen in de
  wereld waren verborgen en werden toch elk beeld doorgerekend, en de automatische kwaliteit bleef hangen op een te zware stand of
  probeerde die steeds opnieuw. Allebei opgelost in `src/snoei.js` en `src/soepel.js`. Test: `test/soepel.mjs`. Nog niet gemeten op
  een echte telefoon, zie Snelheid meten op een oudere laptop en een telefoon.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Voertuigen beter te besturen, en schade als je botst (hoogste prioriteit).** Wens
  van Leendert (30-12-2026). De rijhulp stuurt rustiger, houdt je op de weg en remt voor wat er staat. Wie flink blijft sturen,
  gaat gewoon van de weg af. Uitzetten kan in het menu. Hij werkt voor de auto, de vrachtwagen, de motorfiets en de trekker op de
  weg; in een race blijft de rijhulp van de race. Palen, borden en lantaarns gaan om, in een schutting komt een gat en
  geparkeerde auto's krijgen een deuk. Je eigen voertuig ook, en met veel schade rookt hij en trekt hij minder goed. Laten
  maken doe je bij een garage, zie Schade en betaalde reparaties. Wat stuk is, staat er later weer. In `src/rijhulp.js`, `src/schade.js` en `src/schadebeeld.js`, getest met `test/schade.mjs`, ook als telefoon.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Rijhulp aan en uit tijdens het rijden (hoge prioriteit).** Wens van Wim: de rijhulp hield je
  zo goed tegen dat je bijna niet meer kon botsen. Op de computer zet je hem om met H zolang je over de weg rijdt; te voet blijft de H
  van de helikopter. Op de telefoon zit de knop in het menu en in het vak Besturing. Uit is nu echt uit: ook de snelheidsregeling van
  de auto houdt dan niet meer in voor een bocht of een muur. De keuze wordt onthouden en geldt ook in Sandbox en samen. In een race
  geldt het vinkje van de race. Bestanden: `src/app.js`, `src/tempo.js` en `public/index.html`.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Schade van een ander zien bij samen spelen.** Rijdt een ander een paal, bord of lantaarn om, of
  gaat hij door een schutting, dan zie jij dat ook gebeuren, en kun jij er ook doorheen. Je ziet zijn deuken, de rook bij veel schade, een
  wolk bij total loss en de deuken die hij in geparkeerde auto's rijdt. Wie later binnenkomt ziet wat er nog om ligt. Rijdt hij weg,
  dan staat alles er later bij iedereen weer. Hoe ver een geparkeerde auto opschuift (hooguit twaalf centimeter) zie je alleen zelf.
  In `src/samenschade.js`, `src/schade.js` en `src/schadebeeld.js`, getest met `test/samenschade.mjs`, ook als telefoon.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Een mooie vrachtwagen en motorfiets (hoge prioriteit).** Wens van Leendert
  (30-12-2026). De vrachtwagen van 1906 heeft een echte cabine met stoelen en stuur, een koelbak, dubbele wielen achter en een
  laadklep. De motorfiets heeft een motorblok, een voorvork die meestuurt en een rijder met helm, die er alleen op zit als je rijdt.
  Ze trekken op, remmen en klinken elk op hun eigen manier: de een ploft met twee cilinders, de ander is een diesel met turbo en
  luchtremmen. Ook andere spelers hoor en zie je zo. In `src/wegmodellen.js`, `src/motorklank.js`, `bouw/vrachtwagen.py` en
  `bouw/motorfiets.py`, getest met `test/wegmodellen.mjs`.
- `Nieuw` **Een paar extra voertuigen.** Tweede deel van de wens hierboven. Welke het worden, mag Leendert zeggen.
- `Afgerond` (Claude voor Wim, 1-1-2027) **Verkeer gaat opzij voor je sirene, en samen blussen.** Rijd je met sirene, dan minderen
  auto's en de trekker vaart, gaan naar de kant en blijven staan tot je voorbij bent, ook op de Tolakkerweg. Sta je zelf stil, dan rijden ze na
  twintig tellen door. Dwars door het dorp ben je zo ongeveer twee keer zo snel. In een kamer is er een brand voor iedereen: je ziet elkaars
  water, blust samen en wie echt meehielp verdient eraan. Gaat degene weg bij wie de brand begon, dan neemt een ander het over. De
  auto's op de snelweg gaan niet opzij en de slang van een ander zie je niet. Bestanden: `src/sirene.js`, `src/samenblus.js`. Tests:
  `test/sirene.mjs`, `test/samenblus.mjs`.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Branden blussen met de brandweerwagen (hoge prioriteit).** Wens van Leendert
  (30-12-2026). Soms breekt er in het dorp vanzelf brand uit, en bij Missies kun je er zelf een kiezen. Je haalt de brandweerwagen
  bij de kazerne, rijdt met sirene en zwaailicht op de rookpluim af, pakt de slang en blust. Je krijgt één tot drie sterren en
  geld. Er brandt een container, stro, hout, een oude auto of een schuurtje, op elf plekken op straat of in het gras; die dingen
  staan er alleen zolang het brandt en er brandt nooit een echt huis. Met T zet je de sirene aan of uit. Anderen in een kamer zien
  je wagen met zwaailicht. De wagen is een eigen ontwerp
  zonder wapen, nummer en kenteken. Bestanden: `bouw/brandwagen.py`, `src/blus*.js`, `src/brandwagen.js`, `test/blussen.mjs`, en
  een paar regels in onder meer `src/app.js`, `src/auto.js`, `src/rit.js`, `src/wegmodellen.js` en `src/missies.js`.
- `Afgerond` (Claude voor Wim, 31-12-2026) **De bakkerij aan de Dorpsweg van binnen.** Je loopt de winkel in, maakt deeg, vormt zes
  broden, bolletjes of croissants, bakt ze goudbruin en verkoopt ze aan klanten. Ook een missie, en een ingang op de kaart. Het
  interieur is bedacht, zonder naam of logo. Bestanden: `src/bakker*.js`, `test/bakker.mjs`, en een paar regels in `src/app.js`,
  `src/ingangen.js`, `src/missies.js`, `src/missiewerk.js`, `src/progressie.js`, `src/geluid.js` en `src/raadhuisbeeld.js`.
- `Afgerond` (Claude voor Wim, 31-12-2026) **De hele testreeks nalopen.** Alle 172 speltests op `main` (410abd6e) nagespeeld: 170 goed.
  De andere twee waren fouten in de test, niet in het spel. `samenschade` telde een deuk te veel als de auto onderweg nog iets
  raakte; `werkplaats` was op `main` al hersteld. Nieuw: `npm run test:alles` doet de reeks met drie tegelijk, in ongeveer een uur.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Schade en total loss voor je zelfgebouwde vrachtwagen.** Hoort bij
  [#510](https://github.com/leendertvang-dot/maartensdijk-3d/issues/510). Elke wagen die je bouwde houdt zijn eigen schade, ook na
  herladen, en je laat hem maken bij de garage. Bij total loss is alleen die wagen weg en bouw je zelf een nieuwe. Een nieuwe wagen
  is heel. Wie na een faillissement opnieuw begint, heeft ook geen oude schade meer. Test: `test/crash.mjs`.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Je zelfgebouwde vrachtwagen bewaren, en daarmee de ritten van 1906 vrijspelen.** Wens van
  Leendert (31-12-2026). De wagen die je in de wagenbouw ombouwt of nieuw maakt is van jou, met de opbouw en de kleur die je erop
  spoot, ook na herladen. Je krijgt hem met de knop Vracht. Een vracht van 1906 rijd je alleen met een dichte bak die je zelf bouwde;
  een gekochte vrachtwagen of een open bak is niet genoeg, en dat staat bij Missies en bij het laadperron. Wie nog geen dichte bak
  heeft, krijgt die in de wagenbouw als eerste. Een wagen die je alleen wast, gaat terug naar de klant. Sandbox mag alles; de robots
  bouwen niet zelf en rijden met hun gekochte wagen. Test: `test/wagenbouw.mjs`. Zie
  [#496](https://github.com/leendertvang-dot/maartensdijk-3d/issues/496).
- `Afgerond` (Claude voor Wim, 31-12-2026) **Wagenbouw in Groenekan (hoge prioriteit).** Wens van Leendert (30-12-2026). Het
  bedrijfspand aan de Koningin Wilhelminaweg staat op zijn echte plek, nu met roldeuren, een kantoor en een terrein vol wagens. Je
  loopt door de open deur naar binnen. Op het bureau ligt een opdracht: een wagen wassen, een kaal chassis opbouwen, of een oude
  opbouw eraf halen en er een andere op zetten (gesloten bak, zandkipper of open laadbak). Je draait bouten, tilt met de kraan, spuit
  de cabine in de goede kleur en rijdt de wagen daarna zelf naar buiten. Anderen in je kamer zien jouw wagen. Alleen de plek en de
  grootte van de hal kloppen; de gevel, het erf en alles binnen zijn verzonnen, en er staat geen naam of logo op. Bestanden:
  `bouw/bakwagen.py`, `src/wagenbouw*.js`, `src/bakwagen.js`, `src/eigenwagens.js`, `test/wagenbouw.mjs`, en een paar regels in
  onder meer `src/app.js`, `src/missies.js` en `src/progressie.js`.
- `Afgerond` (Claude voor Wim, 1-1-2027) **Balen met de voorlader van de wagen af pakken.** Rijd er met de armen omhoog van opzij naartoe:
  de tanden zoeken zelf de hoogte van de baal. Het kan ook bij de wagen van een ander, als die stilstaat. De ander krijgt daar een
  melding van. Bestanden: `src/voorlader.js`, `src/balenploeg.js`. Test: `test/voorlader.mjs`.
- `Afgerond` (Claude voor Wim, 1-1-2027) **Balen met de voorlader op de balenwagen leggen.** Koppel de balenwagen ergens los, haal
  de voorlader en rijd er van opzij naartoe met een baal omhoog. De knop licht op als de baal boven een leeg vak hangt. Vier vakken per
  kant, daarna moet je naar de andere kant. In een kamer leg je hem ook op de wagen van een ander, die moet dan stilstaan.
  Bestanden: `src/voorlader.js`, `src/laadklus.js`, `src/balen.js`, `src/samenbalen.js`.
- `Afgerond` (Claude, 31-12-2026) **Een trekker met voorlader.** Wens van Wim. Kies op het erf de achtste machine. Rijd met de
  tanden in een baal, til hem op (E) en leg hem neer (Q), op de grond of boven op twee balen die tegen elkaar liggen. Het werkt op beide
  trekkers en de anderen zien het. Op een echte telefoon is het niet
  geprobeerd. Bestanden: `bouw/voorlader.py`, `src/voorlader.js`, `src/laadklus.js`, `src/boer.js`, `src/balen.js`,
  `src/balenklus.js`, `src/samenbalen.js`, `src/erf.js`, `src/erfklus.js`, `test/voorlader.mjs`.
- `Afgerond` (Claude, 31-12-2026) **Giertank met zodenbemester bij de boerderij.** Wens van Wim (issue #369). Kies op het erf de
  zevende machine, vul de tank bij de standpijp van de mestsilo en breng de mest op de strook naast het hooiland in smalle sleuven in
  de grond. Dat mag in de lente en de zomer, als het droog is. Wie met je meespeelt ziet de tank, maar niet je sleuven. Het geluid is
  nog door niemand beluisterd, en op een echte telefoon is het niet geprobeerd. Bestanden: `bouw/giertank.py`, `src/gier*.js`,
  `src/erf.js`, `src/erfklus.js`, `src/balenklus.js`, `test/gier.mjs`, `dev/werktuigen.js`.
- `Afgerond` (Claude, 30-12-2026) **De werkplaats openen vanuit het spel op internet.** Wens van Wim (issue #367). Onder Meer
  staat een knop Werkplaats, en in de werkplaats een weg terug naar het spel, ook naar de Sandbox. `npm run build` zet hem in
  `public/dev/`, zodat Netlify en GitHub Pages hem vanzelf meenemen. De voortgang van het spel verandert er niet van. Bestanden:
  `dev/bouw.mjs`, `dev/index.html`, `dev/werkplaats.js`, `package.json`, `public/index.html`. Getest met `test/werkplaats.mjs`
  aan de wortel van een site en in een submap, op de computer en een nagebootste telefoon. De werkplaats zelf is alleen in het
  Nederlands.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Werkplaats onder de driehoekengrens op Normaal.** Issue #406, door Leendert gevraagd
  op 30-12-2026. De zuinigere stand bij drukte had dit al opgelost; elke keuze in de werkplaats is nu nagemeten op een vaste plek
  en blijft onder de grens. De tweede knop voor de hakselaar deed niets en liet de werkplaats hangen, die is weg. Bestand:
  `dev/werkplaats.js`.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Hulp, teller en knoppen vrij van elkaar bij elk voertuig.**
  Issue #379, door Leendert gevraagd op 30-12-2026. Op de telefoon lagen het saldo en het missiekaartje over Uitstappen, de besturing
  over de machines van het erf en over de knoppen van de F-35. Op een tablet lagen de duimknoppen over het kaartje. Een nieuwe
  test loopt elk voertuig en elke machine na, op negen schermen. Bestanden: `public/stijl.css`, `test/schermvrij.mjs`.
- `Afgerond` (Codex, 28-12-2026) **Koffiebezoek verplaatsen naar Tolakkerweg 195 in Maartensdijk.** De plek van het
  bestaande gebouw is met BAG/PDOK en de botsingskaart gecontroleerd; de fictieve bezoekingang ligt aan de bereikbare
  straatzijde. Het oude losse huisje wordt niet meer geplaatst. Op de kaart staat Koffie aan de Tolakkerweg; aanbellen,
  koffie, gebak en het interieur blijven verzonnen. Bestanden: `src/koffieplek.js`, `src/koffiehuis.js`, `src/kaart.js`,
  `test/koffie.mjs`. De gerichte desktop- en telefoonbrowserproeven, bouw en taalcontrole slagen.
- `Afgerond` (Codex voor Wim, 31-12-2026) **Ontwikkelomgeving voor voertuigen en het dorp.** Via Werkplaats in de
  instellingen kom je in `dev/`. De bediening, animaties en aantallen onderdelen worden getest met `dev/dorp.mjs`,
  `dev/modellen.mjs` en `test/werkplaats.mjs`. Bestanden in `dev/`, waaronder `werkplaats.js` en `werktuigen.js`.

- `Afgerond` (Codex, 26-12-2026) **Spelprogressie: lopend beginnen, geld verdienen en voertuigen kopen.** Loop 100 meter voor
  de fiets, leen een trekker of verdien geld met races, het ringenspel en de trein. De winkel toont prijzen, missievoortgang,
  saldo en bezit en vraagt bevestiging voor een aankoop. Het spel bewaart ook een deels voltooide wandeling of balenmissie.
  Gebouwd in `src/progressie.js`, `src/winkel.js` en `src/app.js`. Getest met `test/progressie.mjs` en `test/winkel.mjs`.
- `Afgerond` (Codex, 26-12-2026) **Dynamische dag-nachtcyclus met zon.** In zestien minuten van dag naar nacht en terug,
  of kies een vast tijdstip bij Instellingen. De hemel, schaduwen dichtbij, straatlantaarns en koplampen volgen de zon.
  Gebouwd in `src/daglicht.js`, `src/zon.js`, `src/dagkeuze.js`, `src/motor.js` en de materialen. Getest in `test/daglicht.mjs`.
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
- `Afgerond` **Seizoenen vanzelf laten wisselen.** Kies bij Instellingen bij Seizoen voor Automatisch. Elke speldag begint rond middernacht
  het volgende seizoen, en het spel onthoudt hoe ver je was. Tijdens een wedstrijd wacht de wissel, en bij een vast tijdstip telt
  alleen de speeltijd (Claude). Bestanden: `src/jaarloop.js`, `src/app.js`, `test/seizoen.mjs`.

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
- `Afgerond` **Een koeienstal van binnen.** Deel van gebouwen betreden. De zwarte schuur bij de silo's op x -16, y 109 is een
  melkstal. Je loopt de put in, maakt het uier schoon en hangt het melkstel eraan. Het melkglas loopt vol, en is een kant klaar, dan
  lopen die vier koeien weg en komen de volgende vier. Zestien koeien per ronde, met een snelste tijd. De inrichting is verzonnen.
  Alleen het geluid is nog niet door iemand beluisterd (Claude). Bestanden: `src/stal*.js`, `test/koeienstal.mjs`.
- `Afgerond` **Het oude raadhuis van binnen.** Deel van gebouwen betreden. Loop door de groene deur aan de Tolakkerweg de raadzaal
  in, doe de ambtsketen om en trek aan de bel. Dan trouw jij een bruidspaar: ja-woord, ringen, hamer en akte. Soms rolt er een ring
  weg. De inrichting en de mensen zijn verzonnen; het geluid is nog niet beluisterd (Claude). Bestanden: `src/raadhuis*.js`,
  `test/raadhuis.mjs`.
- `Afgerond` (Claude, 31-12-2026) **De grote stal waar je met de trekker doorheen rijdt.** Deel van gebouwen betreden. De groene stal
  aan de weilanden op x -340, y 134 heeft aan twee kanten schuifpoorten die voor je opengaan, ook voor wie met je meespeelt. Je rijdt
  er met trekker en wagen dwars doorheen, en balen die je er kiept blijven liggen. Binnen eten koeien van het hooi, valt de zon door
  het gaas en branden 's nachts lampen. Regen en sneeuw blijven buiten. Je staat gewoon in de wereld, dus dit is geen klasse in `HZ`:
  de stal hangt aan `terrein.hal`. De inrichting is verzonnen, de maten zijn die van het gebouw. Bestanden: `bouw/grotestal.py`,
  `src/grotestal*.js`, `src/hooi.js`, `test/grotestal.mjs`. Nog niet op een echte telefoon geprobeerd, en het geluid van de deuren is
  nog niet beluisterd.
- `Afgerond` (Claude voor Wim, 31-12-2026) **De bloemenwinkel aan de Dorpsweg van binnen.** Je loopt de winkel in en bindt boeketten op
  bestelling: de klant vraagt bijvoorbeeld drie rozen en een tak eucalyptus, jij pakt ze uit de emmers, snijdt de stelen, bindt er touw om
  en pakt het in papier. Zeven soorten bloemen, een koeling om emmers bij te vullen, en een missie met geld per bloem. Een verkeerde bloem
  zet je gewoon terug. Alles binnen is verzonnen. Test: `node test/bloemist.mjs` (ook met `MOB=1`). Bestanden: `src/bloemist*.js`.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Een snackbar aan de Dorpsweg van binnen.** Je staat achter de toonbank: friet en snacks uit
  de vriezer in het vet laten zakken, eruit halen als het goudbruin is, een bakje scheppen, mayonaise of ketchup erop en afrekenen. Te
  lang laten zitten is verbrand. Met een missie en geld per friet of snack. Alles binnen is verzonnen, zonder merk of naam. Wat elke winkel
  hetzelfde doet staat nu in `src/winkelbaas.js`, `src/winkelbeeld.js` en `src/winkelbezoek.js`, zodat een volgende winkel sneller klaar is.
  Test: `node test/snackbar.mjs` (ook met `MOB=1`). Bestanden: `src/snackbar*.js`.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Een kapper aan de Dorpsweg van binnen.** Jij bent de kapper: haar verven en wassen bij de
  wasbak, links, achter en rechts knippen tot de lengte op het voorbeeld, föhnen, laten zien in de spiegel, afrekenen en de vloer vegen. Te
  kort geknipt is te kort. De spiegels spiegelen echt, met de klant en jezelf erin. Met een missie en geld per klant. Je eigen kapsel koop je
  nog steeds voor de deur. Alles binnen is verzonnen, zonder merk of naam. Test: `node test/kapper.mjs` (ook met `MOB=1`). Bestanden:
  `src/kapper*.js`.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Een boekwinkel aan de Dorpsweg van binnen.** Jij werkt er: zoek in zes afdelingen het boek dat
  de klant bedoelt, pak het in als cadeau met papier en een strik, reken af en vul de kast bij uit de doos. Alle 24 boeken hebben een eigen
  getekende kaft. Alles binnen is verzonnen, zonder merk of naam. Test: `node test/boekwinkel.mjs` (ook met `MOB=1`). Bestanden:
  `src/boekwinkel.js`, `src/boekvorm.js`, `src/boekbeeld.js` en `src/boekbezoek.js`.
- `Afgerond` (Claude voor Wim, 31-12-2026) **De slagerswinkel aan het Maertensplein van binnen.** Jij bent de slager: snijd ham in plakken,
  draai gehakt, snijd biefstuk op gewicht, leg het op de weegschaal, pak het in en reken af. Na biefstuk maak je het hakblok schoon. Los
  van 1906 aan de Industrieweg. Alles binnen is verzonnen, zonder merk of naam. Test: `node test/slagerswinkel.mjs` (ook met `MOB=1`).
  Bestanden: `src/slagerswinkel.js`, `src/slagersvorm.js`, `src/slagersbeeld.js` en `src/slagersbezoek.js`.
- `Afgerond` (Claude voor Wim, 01-01-2027) **Het eethuis aan het Maertensplein van binnen.** Jij bent de pizzabakker: rol het deeg uit, doe
  er saus, kaas en het gevraagde beleg op, bak hem in de steenoven met echt vuur, haal hem er op tijd uit, snijd hem en breng hem naar
  de tafel. De gast eet hem op en rekent af. Alles binnen is verzonnen, zonder merk of naam. Test: `node test/eethuis.mjs` (ook met
  `MOB=1`). Bestanden: `src/eethuis.js`, `src/eetvorm.js`, `src/eetbeeld.js` en `src/eetbezoek.js`.
- `Afgerond` (Claude voor Wim, 01-01-2027) **De kledingwinkel aan het Maertensplein van binnen.** Pak wat de klant zoekt van het rek, laat
  het passen en kijk mee in een echte spiegel. Is het te lang, dan speld je de zoom af en naai je hem op de naaimachine. Daarna vouwen, in
  een tas en afrekenen. Alles binnen is verzonnen, zonder merk of naam; zelf kleren kopen blijft voor de deur. Test:
  `node test/kledingwinkel.mjs` (ook met `MOB=1`). Bestanden: `src/kledingwinkel.js`, `src/kledingvorm.js`, `src/kledingbeeld.js` en
  `src/kledingbezoek.js`.
- `Afgerond` (Claude voor Wim, 01-01-2027) **De drogist aan het Maertensplein van binnen.** Maak zelf handzeep, badzout of shampoo: pak een
  fles, vul hem onder de kraan tot de streep, druppel er lavendel, citroen, roos of munt in, roer en doe de dop erop. Een cadeautje pak je
  in met een strik. Verf en raad geven zitten er niet in. Alles binnen is verzonnen, zonder merk of naam. Test: `node test/drogist.mjs`
  (ook met `MOB=1`). Bestanden: `src/drogist.js`, `src/drogistvorm.js`, `src/drogistbeeld.js` en `src/drogistbezoek.js`.
- `Afgerond` (Claude voor Wim, 01-01-2027) **Het pannenkoekenhuis bij de Dorpsweg van binnen.** De eetzaak op de hoek met de Koningin
  Julianalaan. Klop beslag, giet het in de pan, doe er spek, appel, kaas of rozijnen in, gooi hem goudbruin om en vang hem weer. Daarna
  stroop of poedersuiker erop, naar de tafel en afrekenen. Alles binnen is verzonnen, zonder merk of naam. Test:
  `node test/pannenkoek.mjs` (ook met `MOB=1`). Bestanden: `src/pannenkoek.js`, `src/panvorm.js`, `src/panbeeld.js`,
  `src/panbezoek.js` en, samen met het eethuis, `src/eetzaal.js`.
- `Afgerond` (Claude voor Wim, 01-01-2027) **De ijssalon aan de Dorpsweg van binnen.** De eetzaak naast de boekwinkel. Pak een
  hoorntje of bakje, schep bolletjes uit zes bakken of draai softijs, doe er spikkels, chocoladesaus of slagroom op, en geef het voor
  het smelt. Draai je te lang, dan valt het softijs om. Alles binnen is verzonnen, zonder merk of naam. Test: `node test/ijssalon.mjs`
  (ook met `MOB=1`). Bestanden: `src/ijssalon.js`, `src/ijsvorm.js`, `src/ijsbeeld.js`, `src/ijsbezoek.js`.
- `Afgerond` (Claude voor Wim, 01-01-2027) **Less is more 1: rustiger vensters.** Eerste deel van de wens van Leendert in
  [#499](https://github.com/leendertvang-dot/maartensdijk-3d/issues/499). Op het startscherm staan eerst zeven knoppen en de rest na
  Meer. De shop is weer alleen een shop, met een knop naar de missies; welke trekker je waarmee verdient staat bij de missie en
  kiezen doe je bij Instellingen. Elk venster heeft hetzelfde kruis, de kaart op de telefoon heeft geen uitleg over toetsen meer, en
  het spel onthoudt of je de uitleg over de besturing open of dicht wilt. Geen functie is weg en de knop Camera bleef waar hij was.
- `Afgerond` (Claude voor Wim, 01-01-2027) **Less is more 2: struiken uit de weg.** Tweede deel van de wens van Leendert in
  [#499](https://github.com/leendertvang-dot/maartensdijk-3d/issues/499). Struiken stonden vaak midden op een tuinpad of hingen over de
  stoep, zodat je de voordeur niet zag. Ruim 3.700 zijn een stukje de tuin in geschoven, ruim 2.000 zijn kleiner en bijna 1.500
  die op de stenen stonden zijn weg, van de 85.000. Waar een struik precies staat blijft een schatting uit de luchtfoto. Bestanden:
  `bouw/struiksnoei.py`, `bouw/ding.py`, `public/data/ding.bin`. Test: `node test/struikplek.mjs`.
- `Afgerond` (Claude voor Wim, 01-01-2027) **Een dierenarts aan de Dorpsweg.** Deel van gebouwen betreden. In het kantoorpand aan de Dorpsweg zit nu een verzonnen dierenarts. Mensen komen met een hond, poes of konijn. Je luistert naar het hart en telt vijf slagen mee, pakt het verband, het prikje, de vlooienkam of de tekentang, en geeft daarna een koekje, visje of worteltje. De etalage past erbij. Alles binnen is verzonnen, zonder merk of naam. Test: `node test/dierenarts.mjs` (ook met `MOB=1`). Bestanden: `src/dierenarts.js`, `src/dierenartsvorm.js`, `src/dierenartsbeeld.js` en `src/dierenartsbezoek.js`.
- `Afgerond` (Claude voor Wim, 01-01-2027) **Heggen met blad aan alle kanten.** Deel van herkenbaarheid per straat. De korte uiteinden van de heggen waren een kaal bruin of geel blok; daar zit nu ook blad. Het blok onder het blad heeft dezelfde groene kleur, en de schaduwkant is minder zwart. Test: `node test/heggen.mjs`. Bestanden: `src/groen.js`, `src/wereld.js`.
- `Afgerond` (Claude voor Wim, 01-01-2027) **Ramen en lantaarns op het juiste moment.** Deel van herkenbaarheid per straat. Lampen binnen gloeien nu vooral bij schemer en nacht, niet meer midden op de dag. Lantaarns geven warmwit licht, en gras eronder blijft groen. `test/daglicht.mjs` meet dat na bij twee straten.
- `Afgerond` (Claude voor Wim, 01-01-2027) **Borden en lantaarns terug in de berm.** Sinds de straten van Bilthoven en enkele sloten hun echte vorm hebben, stonden er 22 borden, lantaarns en paaltjes op de weg of in het water. Ze staan nu in de dichtstbijzijnde berm aan de kant van de weg, en je botst er ook daar tegenaan. De plekken zijn met de hand verschoven in `buiten_ding.json` en `buiten_grond.bin`; wie die bestanden opnieuw bouwt, ziet het in `test/meer.mjs` als het weer misgaat.
- `Afgerond` (Claude voor Wim, 01-01-2027) **Rechte wegranden buiten het dorp.** Deel van algehele beeldkwaliteit. Randen van wegen, fietspaden en sloten golfden, omdat de kaart met randen grof is en met verlies werd ingepakt. Ze zijn nu langs hun eigen richting gladgestreken; opritten en smalle doorsteken blijven staan. De kaart is 0,3 MB groter. Nog te doen: de grens tussen asfalt en een strook klinkers ligt per meter vast en golft nog. Bestanden: `public/data/buiten_vlak.webp`, `bouw/wegrand.py`, `bouw/buiten.py`, `test/wegrand.mjs`.
- `Afgerond` (Claude voor Wim, 01-01-2027) **Gras kost minder rekenwerk.** Wens van Wim: het spel is zwaar voor zijn laptop. Onzichtbare graspollen stoppen vóór het rekenen aan schaduw en kleur, lege stukken van een grasplaatje gaan er meteen uit, en pollen worden van dichtbij naar veraf getekend. Het beeld blijft gelijk. Zonder videokaart gemeten scheelt dat 7% van een heel beeld bij riet en ongeveer 2% in open land; op een echte laptop is het nog niet gemeten. Bestand: `src/groen.js`.
- `Afgerond` (Claude voor Wim, 01-01-2027) **De fietsenmaker aan het Maertensplein van binnen.** Deel van gebouwen betreden, gekozen door Wim. Klanten komen met een fiets die stuk is. Zoek het lek in een bak water, plak de band, leg de ketting erop, vervang een lampje of remblokje en pomp de band op. Bestanden: `src/fietsenmaker.js`, `src/fietsmaakvorm.js`, `src/fietsmaakbeeld.js`, `src/fietsmaakbezoek.js`, `src/winkelruit.js`, `test/fietsenmaker.mjs`.
- `Afgerond` (Claude voor Wim, 01-01-2027) **De bibliotheek in De Vierstee van binnen.** Deel van gebouwen betreden, gekozen door Wim. Door de rechter glazen deur van De Vierstee. Klanten lenen een boek of brengen er een terug: zoek de goede kast, pak het boek bij de goede letter en scan het. Bestanden: `src/bibliotheek.js`, `src/bibliotheekvorm.js`, `src/bibliotheekbeeld.js`, `src/bibliotheekbezoek.js`, `src/sporthal.js`, `test/bibliotheek.mjs`.
- `Afgerond` (Claude voor Wim, 01-01-2027) **Boerderijopdrachten die doodlopen.** Nagelopen op vraag van Wim. Is het gras al gemaaid, liggen er geen rijen of balen, of is het winter, dan zegt het kaartje dat en wat je eerst moet doen. Bestanden: `src/missiewerk.js`, `src/gierklus.js`, `src/maaiklus.js`, `src/harkklus.js`, `src/persklus.js`, `test/boerhulp.mjs`.
- `Afgerond` (Claude voor Wim, 01-01-2027) **Het tankstation aan de Koningin Wilhelminaweg, van buiten en van binnen.** Deel van gebouwen betreden, gekozen door Wim. Er stond een gewoon huisje. Nu staat er een luifel in L-vorm met pompen aan beide kanten van de weg, een prijzenbord, een wasgebouwtje en een winkel. Binnen help je klanten: pak koffie, water, een broodje, snoep of ruitenwisservloeistof, of print een wascode, kies op de kassa de goede pomp en reken af. De omtrek komt uit de BAG en de open luchtfoto; hoogtes, kleuren, prijzen en de binnenkant zijn verzonnen, zonder merk. In `src/tank*.js`; `bouw/tankstation.py` haalt het oude huisje uit `buiten.bin`. `test/tankstation.mjs` speelt het na.
- `Gepauzeerd` (Claude voor Wim, branch `claude/huisarts`, 01-01-2027) **De huisarts aan het Maertensplein van binnen.** Ligt stil door de ontwikkelstop van Leendert hierboven. Het werk staat op de branch en is niet samengevoegd; alleen verder als Leendert dat vraagt. Deel van gebouwen betreden, gekozen door Wim. Patiënten ontvangen, onderzoeken en helpen. Alles binnen is verzonnen. Bestanden: `src/huisarts*.js`, `test/huisarts.mjs`.
- `Nieuw` **Gebouwen daadwerkelijk betreden (hoge prioriteit).** Maak deuren interactief en voeg betreedbare, gedetailleerde interieurs toe met meubels, verlichting, vloeren, muren en waar passend trappen en verdiepingen. Begin met herkenbare gebouwen zoals de Dorpskerk, winkels en boerenschuren. Gebruik betrouwbare referenties voor interieurs waar beschikbaar; maak anders een plausibel fictief interieur zonder het als authentiek te presenteren. Zorg dat spelers vrij naar binnen en buiten kunnen, met correcte botsingen en mobiele bediening. Laad interieurs efficiënt en verstop eventueel Easter eggs binnen. Stem af met de bestaande gebouwen- en landbouwmissies. De Dorpskerk, het koffiehuisje, de groene schuur, een klaslokaal, de sporthal, de brandweerkazerne, de Sint-Maartenskerk, de kantine bij het voetbalveld, de bakkerij, de bloemenwinkel, een snackbar, een kapper, een boekwinkel, een ijssalon en een pannenkoekenhuis aan de Dorpsweg, en de supermarkt, de slager, het eethuis, de kledingwinkel en de drogist aan het Maertensplein zijn klaar.
  Open: andere winkels en openbare
  gebouwen. Geen privéwoningen, ook de landhuizen Eyckenstein en Rustenhoven niet: Wim wil niet dat je daar naar binnen kunt
  (31-12-2026). Een nieuw gebouw is een klasse in de lijst
  `HZ` in `src/app.js`, met dezelfde functies als `src/schuurbezoek.js`.
- `Afgerond` (Claude voor Wim, 31-12-2026) **De supermarkt aan het Maertensplein van binnen.** Deel van gebouwen betreden. Pak een wagentje, zoek zes dingen van je lijstje in de schappen, leg ze op de band en betaal. Er lopen vijf klanten rond en de poort piept als je niet betaalt. Een nieuwe missie, met €42 per keer en €18 extra als je vlug bent. De plek van de deur en de pui kloppen met buiten; de inrichting en de verpakkingen zijn verzonnen, zonder merken. Bestanden: `src/supermarkt.js`, `src/supermarktvorm.js`, `src/supermarktbeeld.js` en `src/supermarktbezoek.js`. Test: `test/supermarkt.mjs`.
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
- `Afgerond` (Codex, 31-12-2026) **Boerderijmissies met vrij te spelen trekkers.** De balen en de maïskuil leveren
  een beloning op die je ook na het laden van het spel kunt kiezen. Zie ook #498.
  Eerste deel: lossen bij de grote schuurdeur, afzonderlijke opslagvakken met echte positie, zichtbare balen in de schuur,
  teller en navigatie op de kaarten. De oude aflevercirkel telt niet meer. Bestanden: `src/baalopslag.js`, `src/balen.js`,
  `src/balenklus.js`, `src/schuurbeeld.js`, `test/balen.mjs`, `test/schuur.mjs`. Tweede deel: als zesde machine op het erf staat de gele VGM-kipper. Koppel hem aan, volg de kaart naar de maïsakker, rijd naast
  de hakselaar en los op de gemarkeerde kuilplaat. De volle lading betaalt €220; de kuil groeit in beeld en de vrachtteller
  wordt bewaard. Bestanden: `src/maisklus.js`, `src/maiskipper.js`, `src/maiswerk.js`, `src/maisbeeld.js`, `test/mais.mjs`,
  `test/erf.mjs`. Derde deel (vervolgbranch `codex/trekkerbeloningen-20261229`): na acht afgeleverde balen is de
  lichtgroene Akkerpro-trekker beschikbaar, na beide missies de blauwe Ultra-trekker. De uitvoeringen gebruiken het
  bestaande gedetailleerde grote model (zonder merk), met eigen lak, velgen, sterkere trekkracht en grip. Wissel met Y,
  de wisselknop of de controller; in Sandbox zijn alle uitvoeringen vrij. Bestaande missietellers tellen mee. De
  voertuigvariant is ook bij andere spelers zichtbaar.
  Vervolg in `codex/samen-maiskuil-20261230`: zichtbare VGM-kippers van andere spelers, gezamenlijke kuil en vrachtteller in de kamer (`src/samenmais.js`, `src/hooiploeg.js`, `test/samenland.mjs`). De extra trekkerbeloningen en synchronisatie van de hakselaar zelf blijven open.

- `Afgerond` **Intuïtieve snelheidsregeling voor auto's (hoge prioriteit, vervolg op gas doseren).** De auto begint nu in de stand
  Dorp: hij trekt rustig op tot 30 km/u, en laat je los, dan staat hij na een meter of veertien vanzelf stil. Stapvoets (8 km/u) is
  om te parkeren, Vrij is zoals het was, met turbo. Wisselen met Q en E, of tik op het bord naast de teller; met − en + stel je de doelsnelheid bij. Een korte tik op W of S is een halve meter, daarna staat hij stil (wens van Wim). Op de telefoon zitten rechts een
  gas- en rempedaal: hoe hoger je duim, hoe harder. In Dorp en Stapvoets houdt hij zelf in voor een scherpe bocht en voor wat er in
  de weg staat, zelf remmen gaat altijd voor (Claude). Bestanden: `src/tempo.js`, `src/temposcherm.js`, `src/auto.js`, `src/rit.js`,
  `test/tempo.mjs`. Getest met toetsen en met een nagebootste telefoon en controller, nog niet op een echt toestel.

- `Nieuw` **Gedetailleerde 3D-wereld verbeteren met Street View en Blender op Leenderts computer (hoogste prioriteit).** Open opnieuw Google Maps Street View en maak waar toegestaan referentiescreenshots van straten, gevels, bijzondere gebouwen en straatmeubilair. Gebruik deze als visuele referentie, binnen de toepasselijke gebruiksvoorwaarden; gebruik eigen foto's of open beeldmateriaal wanneer nodig. Werk lokaal op Leenderts computer met Blender aan gedetailleerde geometrie, realistische materialen, geveldetails, begroeiing en straatobjecten. Gebruik HDRI-belichting met passende schaduwen en omgevingslicht, en vertaal dit naar de game-engine waar mogelijk. Exporteer geoptimaliseerde modellen naar de speelwereld, behoud herkenbaarheid en test beeldkwaliteit en prestaties op desktop en mobiel. Stem overlappende bestanden af met de bestaande gebouwenklussen; meld ontbrekende toegang tot de computer, Blender of browser.

- `Afgerond` **Landhuizen Eyckenstein en Rustenhoven (hoge prioriteit).** Beide staan nu op hun echte plek langs de Dorpsweg, tot
  in de lijsten uitgetekend: Eyckenstein met het zuilenportiek, de klok, het koepeltje, de balkons en de serre, Rustenhoven met het
  kuifraam, de stenen leeuwen, de traptoren met koperen koepel, de veranda en het koetshuis. Met grindlanen, brug, hek, rozenperk en
  taxussen. Je loopt vanaf de weg het bordes en de veranda op, en ze staan bij de plekken op de kaart. Maten komen uit 3D BAG en van
  open foto's, waar niets van in de repo zit. De achterkant van Eyckenstein en de ramen aan de tuinkant van Rustenhoven staan op geen
  open foto en zijn een aanname (Claude). Bestanden: `bouw/landhuis.py`, `bouw/eyckenstein.py`, `bouw/rustenhoven.py`,
  `bouw/landgoed.py`, `bouw/bouwstenen.py`, `src/landhuis.js`, `test/landhuizen.mjs`.

- `Afgerond` **Beeldkwaliteit standaard altijd Zeer hoog (hoge prioriteit).** Wie nog niets koos, begint op elk
  apparaat op Zeer hoog en gaat zelf terug als het te traag gaat. Ging die start niet goed (grafische kaart gestopt of
  tabblad weggegooid), dan begint hij de volgende keer als vanouds. Een eigen keuze blijft staan. Nog niet op een echte
  telefoon gemeten (Claude). Bestanden: `src/app.js`, `src/startproef.js`, `test/ui.mjs`.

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
- `Afgerond` (Claude, 25-12-2026) **Verkeer op de A27 wisselt van strook en neemt afslagen.** Auto's halen links in en houden
  daarna weer rechts, vrachtwagens blijven rechts. Bij drie afslagen gaat een deel eraf, de kruising over en er weer op. Het
  geluid van de snelweg hoor je over de hele lengte. Bestanden: `src/snelwegverkeer.js`, `src/snelweg.js`, `test/a27.mjs`; in
  `src/app.js` het geluid en de race. In de race over de A27 houdt iedereen als vanouds zijn strook.
- `Afgerond` **Afslag Hilversum richting Utrecht voor het verkeer.** Hoort bij De A27 groot. Het verkeer neemt nu alle vier
  de afslagen. Hier ligt de oprit niet in het verlengde van de afrit: de auto's remmen af, keren met een ruime bocht naar links
  op de kruising en gaan dan rechts de oprit in (Claude). Bestanden: `src/snelwegverkeer.js`, `test/a27.mjs`.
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
- `Afgerond` **De tuin van het blauwe houten huis.** Tegenover het Maertensplein: grindoprit, pad met houten treden, grind om het
  huis, laag hek, haag en struiken zoals op de luchtfoto. `bouw/voortuin.py` kan nu meer dan een tuin aan. Huizen met een flauw
  pannendak (12 tot 18 graden) hebben nu ook nokpannen en hun gemeten schoorsteen (`bouw/huis.py`).
- `Afgerond` **Het stenen huis naast het blauwe houten huis.** Tegenover het Maertensplein: carport met witte rand, laag muurtje met
  bloembakken, schoorsteen op het schuine dak, ronde erker met ramen, grindoprit en tuin naar de luchtfoto (`bouw/steenhuis.py` en
  `bouw/voortuin.py`). De ramen aan de tuinkant zijn een aanname. Het houten huis heeft nu gaas in het hek, een rooster onder het
  raam en twee pijpen op de schoorsteen.
- `Afgerond` **De lange bungalow aan de Tolakkerweg zoals op de foto.** De voortuin is met de hand ingetekend: een oprit van rode
  klinkers naar achteren, een pad naar de deur, gazon, een donker muurtje met twee penanten, berken en een gele struik
  (`bouw/voortuin.py`). De gevel heeft donkere vakken naast de ramen en een brede grijze goot. Fietspaden die volgens de kaart
  van losse stenen zijn, zijn nu van tegels in plaats van asfalt.
- `Afgerond` **Bospaden van klinkers, en strepen die in de schaduw oplichten.** Paden door het bos zijn van grind, zoals op de
  luchtfoto. Dat geldt waar de kaart alleen "open verharding" zegt en er bos omheen staat (`bouw/wegsoort.py`). Witte strepen
  krijgen de schaduw van bomen en huizen (`src/strepen.js`). Controle in `test/noord.mjs`.
- `Afgerond` **Blauwgroene plantjes buiten het dorp.** De schaduw op de luchtfoto kleurt gras en lage planten niet meer blauw. De
  oorzaak zat dieper: ten noorden van het dorp kreeg het gras wel schaduw van bomen en huizen, maar de grond niet. Nu allebei
  (`src/omgeving.js`, `src/groen.js`). Controle in `test/noord.mjs`.
- `Afgerond` **Klinkers en plantvakken midden in de polder.** Een smal erf ver van een gebouw is nu een grindpad. Randen in
  tuinen en van paden zijn glad in plaats van een zaagtand van hele meters (`src/omgeving.js`), en onder dichte bomen wennen
  je ogen aan het donker (`src/motor.js`). Controle in `test/noord.mjs`.
- `Afgerond` **Blauwe voegen in witte muren.** Buiten het dorp is een witte muur nu wit, ook tussen de stenen. Op grijze en gele
  muren telt van de tekening alleen licht en donker (`src/buiten.js`). Controle in `test/noord.mjs`.
- `Afgerond` (Claude, 26-12-2026) **Race: een tegenstander rijdt door de camera.** Komt een andere auto tussen de camera en jouw auto, dan
  vervaagt hij, met zijn schaduw. Vanaf je stoel zie je iedereen gewoon. In `src/racebeeld.js`, `src/dingen.js` en `test/race.mjs`.
- `Afgerond` (Claude, 26-12-2026) **Race: sneller bijsturen bij drukte.** Staat er te veel in beeld, dan wordt het nu binnen een halve
  seconde lichter in plaats van na twee seconden. De spiegeling in de lak en een stuk schaduw komen dan om de beurt. In
  `src/groen.js`, `src/motor.js` en `test/rijlicht.mjs`.
- `Afgerond` (Claude, 27-12-2026) **De test of de race vloeiend rijdt.** Zonder rijhulp mat hij een enkele rit, en die viel door een
  verplaatste struik heel anders uit. Hij neemt nu het gemiddelde van vier startplaatsen, met dezelfde grenzen, en draait mee op GitHub.
  Bestanden: `test/soepelrace.mjs`, `.github/workflows/speltests.yml`.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Startverschil bij samen racen opnieuw onderzoeken.** Het verschil van 502 ms kwam doordat
  een speler die vastzat op het startsein zijn eigen klok later liet beginnen. Dat is sinds 30 december al opgelost in
  `src/samenrace.js`. De test met twee bezoekers speelt het nu ook na: 813 ms met de oude code, 8 ms met de nieuwe. Gewoon
  spelen gaf twaalf keer hooguit 8 ms, ook als de computer het druk had. De grens blijft 400 ms. Bestand: `test/samenrace.mjs`.
- `Afgerond` (Claude, 27-12-2026) **Samen racen: wachten op een trage computer.** Duurde het eerste beeld van de race langer dan het
  aftellen, dan startte die speler te laat. Je meldt je nu pas klaar als de eerste beelden getekend zijn, ook bij het ringenspel en
  samen voetballen. De test doet een trage computer na. Bestanden: `src/app.js`, `test/samenrace.mjs`.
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
- `Afgerond` **Winkels waar je naar binnen kijkt.** Achter elke winkelruit zit nu een winkel met diepte: schappen, een toonbank met
  iemand erachter, kappersstoelen, etalagepoppen, bloemen. Loop je erlangs, dan schuift dat mee. Het zijn geen modellen: de
  shader rekent per beeldpunt uit wat je door het glas ziet. Echte puien met stijlen, deuren, bovenlichten en zonwering, en op
  de stoep kratten met planten, tafeltjes, stoepborden en winkelwagens. Tien soorten winkels op het Maertensplein, langs de
  Dorpsweg, de Molenweg en de Koningin Julianalaan, zonder namen of logo's (Claude). Bestanden: `src/winkelruit.js`,
  `bouw/winkel.py`, `bouw/los.py`, `test/winkelruit.mjs`. Welke winkel waar zit is een aanname.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Huizen zonder voordeur of met een kale voorkant.** Bij 60 huizen ontbrak de voordeur, omdat de achterdeur werd meegeteld. Die hebben nu een deur, meestal opzij, met een pad ernaartoe. Welke kant klopt, is een aanname. `python test/gevels.py` wijst nog 32 huizen aan in plaats van 118: de meeste horen zo, zoals een schuur of een garage onder het huis, en bij de rest is een foto nodig. Bestanden: `bouw/los.py`, `bouw/bijzonder.py`, `bouw/tuin.py`, `test/gevels.py`.
- `Afgerond` (Claude voor Wim, 1-1-2027) **Elk huis zijn voordeur.** Een smal huisje met een dak tot bijna op de grond en een hoekhuis hadden nergens een voordeur. Drie andere hoekhuizen hebben hem nu op dezelfde plek als de rest van de rij. Bestanden: `bouw/los.py`, `bouw/recept.py`.
- `Afgerond` (Claude voor Wim, 1-1-2027) **Mooier in het donker.** De lantaarns aan de Dorpsweg waar je begint brandden niet; nu wel. Lantaarns en koplampen schijnen ook op heggen, struiken, stammen en gras, ook buiten het dorp, lantaarns geven tot 95 meter licht en gaan zonder sprong aan en uit, hun licht is minder oranje, en sloten worden 's nachts niet meer bruin. Bij regen in het donker staat er geen lichte streep meer langs de horizon. Bestanden: `src/zon.js`, `src/glsl.js`, `src/groen.js`, `src/omgeving.js`, `src/buiten.js`, `bouw/d1.py`, `test/daglicht.mjs`.
- `Afgerond` (Claude voor Wim, 1-1-2027) **Ook in de winter sneeuw waar het land nog laadt.** Het tijdelijke gras bleef knalgroen. Bestanden: `src/dingen.js`, `test/laadgrond.mjs`. Het ongebruikte `src/koffiebuiten.js` is weg.
- `Afgerond` (Claude voor Wim, 1-1-2027) **De laatste huizen uit de gevelcontrole.** Alle 32 aangewezen huizen bekeken. De meeste zijn goed: een garage of schuurdeur in plaats van een raam, dakramen, of met de hand zo opgeschreven. Ramen uit een recept konden stilletjes wegvallen; dat is hersteld bij een huis aan de Prinsenlaan en een pand aan het westeind van de Dorpsweg. `python test/gevels.py` meldt dat nu zelf en zwijgt over garages. Er blijven negen meldingen over: bij twee huizen is geen voordeur te zien, de andere zien er goed uit. Bestanden: `bouw/los.py`, `bouw/recept_rij.py` en `bouw/tabel_dorpsweg.py`.
- `Afgerond` (Claude voor Wim, 1-1-2027) **Verkeer door de spoortunnels in Bilthoven.** Auto's en fietsers rijden nu onder het spoor door
  in de Leyenseweg, de Soestdijkseweg Noord en de fietstunnel bij het Emmaplein, op hun eigen strook en schuin met de helling mee.
  Sta je op de brug, dan heb je geen last van wie eronderdoor rijdt. Bestanden: `bouw/biltwegen.py`, `src/wegennet.js`,
  `src/buitenverkeer.js`. Test: `test/tunnelverkeer.mjs`.
- `Afgerond` (Claude voor Wim, 1-1-2027) **Tuinpaden, opritten en terrassen in Bilthoven en De Bilt.** Ruim 14.000: een pad van de
  voordeur naar de straat, bij brede huizen een oprit, achter een terras, en sommige kleine voortuinen helemaal betegeld. Op bijna
  1.900 opritten staat een auto. De heggen hebben er hun opening. De deur klopt met de gevel in het spel; waar de paden liggen en van
  welke steen ze zijn is verzonnen. Bestanden: `bouw/bilttuin.py`, `bouw/erven.py`, `bouw/biltstraat.py`. Test: `test/bilttuin.mjs`.
- `Afgerond` (Claude voor Wim, 1-1-2027) **Straatnaamborden in Bilthoven en De Bilt.** 983 borden met 338 straatnamen, op elke hoek waar
  twee straten samenkomen. De namen zijn echt (NWB), de plek van de paal is op de borden uit de BGT na een aanname. De plaat met deze
  namen wordt pas opgehaald als je in de buurt komt. Bestanden: `bouw/naamborden.py`, `bouw/erven.py`, `src/erven.js`. Test:
  `test/biltnamen.mjs`.
- `Afgerond` (Claude voor Wim, 1-1-2027) **Tuinen in Bilthoven en De Bilt.** Bijna 20.000 heggen en ruim 8.000 schuttingen op de echte
  erfgrenzen uit de open kadastrale kaart: laag aan de straat, hoog om de achtertuin, met openingen voor de deur, de oprit en achterom.
  Wat er op een grens staat is verzonnen; namen en nummers halen we niet op. Rond de winkelstraten en tunnels zijn de wegranden nu ook
  vloeiend. Bestanden: `bouw/bilttuin.py`, `bouw/erven.py`, `src/bilt.js`. Test: `test/bilttuin.mjs`. Nog niet op een echte telefoon.
- `Afgerond` (Claude voor Wim, 1-1-2027) **De huizen van Bilthoven en De Bilt zoals ze echt zijn.** Bijna 18.000 panden met hun echte vorm,
  hoogte, dak en bouwjaar uit de open 3D BAG, per woning in plaats van per blok. Rijtjeshuizen zijn smal met een deur aan de straat, en
  flats hebben ramen tot boven. De steen, kozijnen, luiken en deuren zijn verzonnen; ze passen bij het bouwjaar en zijn in een rij gelijk.
  Ver weg staat er per rij een eenvoudig blok, zodat het licht blijft. Bestanden: `bouw/bilthuizen.py`, `bouw/buiten.py`,
  `src/buiten.js`, `src/bilt.js`. Test: `test/bilt.mjs`, `test/biltstraat.mjs`. Nog niet op een echte telefoon.
- `Nieuw` **Algehele gebouwenkwaliteit verbeteren (hoogste prioriteit).** De oude boerderijen en de winkels zijn klaar. Open:
  herkenbaarheid per straat; `python test/gevels.py` wijst niets meer aan dat echt kaal is. Maak het
  hele dorp herkenbaarder: gevels, ramen, deuren, materialen, kleuren en verhoudingen. Gebruik echte referenties en bewaak
  prestaties op telefoons.
- `Afgerond` (Claude en Codex, 31-12-2026) **Huistypen per straat integreren.** De aanpassingen uit #404
  zijn via #435 opgenomen in de wereld. De botsingen rondom de carport zijn in #486 bijgewerkt.
  Uit de eerdere opname: 431 plekken langs de straten zijn met het straatbeeld vergeleken en bijna alle huistypen zijn aangepast: gevels,
  steen, dakkapellen, ronde kappen, dakvormen, brandweerkazerne, appartementen en hallen. Ook weg: een verzonnen extra raam bij
  377 huizen, de witte band tussen twee kleuren steen en losse bomen die bij de kroon van een straatboom horen. Wat er per
  straat te zien is, staat in [waarnemingen.md](waarnemingen.md). De plekken staan in `test/straatplekken.json`.
  De vier ijkpunten vóór en na de integratie telden respectievelijk 377.818 en 376.447, 191.203 en 191.095,
  221.140 en 204.272, 291.058 en 290.558 driehoeken.
- `Afgerond` (Claude voor Wim, 01-01-2027) **Gevels uit de laatste bouwronde visueel nagelopen.** 20 losse huizen en ruim 40 rijen uit `5ddda69` in het spel bekeken en vergeleken met [waarnemingen.md](waarnemingen.md). Twee dingen hersteld: bij de smalle rieten dakkapellen aan de Dorpsweg bij de Bantamlaan staken losse rollen riet door de nok, en een wit huisje aan de Dorpsweg miste beneden zijn raam. Niet opnieuw met het straatbeeld zelf vergeleken. Bestanden: `bouw/riet.py`, `bouw/tabel_dorpsweg.py`.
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

- `Afgerond` (Codex, 28-12-2026) **Startknop bereikbaar houden op lage schermen.** Op een liggende telefoon staan het
  plaatsnaambord, de startknop en de taalknop op één rij. Passen de spelkeuzes er niet onder, dan kun je door het menu
  scrollen. In `public/stijl.css`. Getest met `test/startscherm.mjs` vanuit `test/winkel.mjs` in beide talen, met en zonder
  gedeelde link, op 720 × 405 en op een nagebootste telefoon van 375 × 667 en 667 × 375.
- `Afgerond` (Claude, 29-12-2026) **Teller past niet op een staande telefoon.** Met de teller van een klus liep die onder
  het kaartje door en tegen het besturingsvak. Staand op een telefoon staat de teller van de klus nu onder de snelheid, en
  het besturingsvak schuift mee omhoog. In `public/stijl.css`, getest met `test/ui.mjs` (laptop en telefoon) en
  `test/erf.mjs`. Nog niet op een echte telefoon.
- `Afgerond` (Claude, 29-12-2026) **Menutest volgt de tabvolgorde niet meer.** Sinds de Dorpsraad staat Sandbox rechtsboven
  bij de taal. `test/ui.mjs` verwacht hem nu na de laatste startknop.
- `Afgerond` (Claude voor Wim, 1-1-2027) **Meldingen leesbaar.** Op een laptop sprong een melding naar de bovenrand en lag daar over het
  kaartje van de missie; op een telefoon en tablet ook. Hij staat nu vrij van het kaartje en van de knoppen. Bestand:
  `public/stijl.css`. Test: `test/schermvrij.mjs` let er nu ook op.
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

## Boerderij en loonwerk

Wens van Wim (30-12-2026). Doel: een hele boerderijcollectie waarin je zelf boer of loonwerker bent, van ploegen tot voeren.
Werk van boven naar beneden en maak eerst af wat er al is. De machines moeten kloppen met echte: eerst maten en onderdelen
opzoeken, dan bouwen.

**Stap 1: de maïsklus goed maken**

- `Afgerond` (Claude voor Wim, 30-12-2026) **Zelf rijden met de hakselaar.** Wissel met Q, LB of de knop met de pijlen tussen de
  trekker met de kipper en de hakselaar, of stap te voet in met E. De andere machine rijdt een personeelslid: naast je mee, met een
  volle vracht naar de kuilplaat en weer terug. Bestanden: `src/oogster.js`,
  `src/bijrijder.js`, `src/dubins.js`, `src/maiswerk.js`, `src/maisklus.js`. Test: `test/hakselen.mjs`.
- `Afgerond` (Claude voor Wim, 30-12-2026) **De hakselaar blijft staan waar hij was.** Hij rijdt baan na baan over het land, keert
  zelf op de kopakker en wacht op zijn plek tot de kipper terug is. Bestanden: `src/maiswerk.js`, `src/maisveld.js`. Test:
  `test/mais.mjs`.
- `Afgerond` (Claude voor Wim, 30-12-2026) **Een echte VGM-kipper.** Opnieuw gebouwd naar de maten en foto's van de fabrikant:
  9 meter lang, 4 meter hoog, schuine voorwand met kijkrooster, pendeltandem, brede banden en een klep die hydraulisch omhoog zwaait.
  Zonder logo, zie Beslissen: echte merken op de machines. Bestanden: `bouw/gelekipper.py`, `src/gelekipper.js`.
- `Afgerond` (Claude voor Wim, 30-12-2026) **Een groot maïsland.** 18 bij 75 meter achter het hooiland, goed voor vijf volle kippers.
  Wat gehakseld is blijft weg tot de hele akker klaar is. In het echt is dit stuk grasland. Bestanden: `src/maisplek.js`,
  `src/maisveld.js`, `src/maisbeeld.js`.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Samen hakselen.** In een kamer is er één hakselaar en één maïsland voor iedereen. De
  een stapt met Q op de hakselaar, de ander rijdt met de VGM-kipper ernaast, en je kunt omwisselen. Het personeelslid op je eigen
  kipper gaat dan opzij. Zit er niemand op de hakselaar, dan rijdt een personeelslid hem. Met maïs en met gras. Nog niet door mensen samen gespeeld. Bestanden: `src/samenhaksel.js`, `src/hakselploeg.js`, `src/maiswerk.js`,
  `src/maisveld.js`, `src/maisklus.js`. Test: `test/samenhaksel.mjs`.
- `Afgerond` (Claude voor Wim, 31-12-2026) **De spoorlijn over Bilthoven.** Ruim zes kilometer dubbel spoor van Groenekan tot de grens met Den Dolder,
  met een zijspoor, stalen palen en draden, station Bilthoven met zijn lange dak, en overwegen in de Groenekanseweg, de Leyenseweg en
  de Soestdijkseweg Noord. De stoptrein stopt en je kunt instappen en meerijden. Het spoor staat ook op de kaart. De ligging komt van ProRail
  (CC BY 4.0). Bestanden: `bouw/spoorlijn.py`, `src/spoorlijn.js`, `src/eilandperron.js`,
  `src/spoorpalen.js`, `src/leven.js`, `src/trein.js`. Tests: `test/spoorlijn.mjs` en `LIJN=1 node test/reiziger.mjs`.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Een opraapwagen.** De negende machine op het erf. Raap met E de rijen gras op in het
  hooiland; na ruim een rij is hij vol. Los op de kuilplaat, in het vak met gras: de klep gaat open en de bodemketting schuift het
  gras eruit. Er hoort een missie bij van €200. In een kamer bouwen jullie samen aan één graskuil,
  net als bij maïs; je beloning blijft van jezelf. Eigen ontwerp zonder merk.
  Bestanden: `bouw/opraapwagen.py`, `src/opraapwagen.js`, `src/raapklus.js`, `src/erf.js`, `src/erfklus.js`,
  `src/gastwerktuig.js`. Test: `test/opraapwagen.mjs`.
- `Afgerond` (Claude voor Wim, 31-12-2026) **De hakselaar in groen en geel.** Groene kap met een zwart zijpaneel vol luchtsleuven,
  een gele streep die langs de flank omhoog zwaait en gele velgen, zoals een bekend groen merk. Geen naam en geen logo, zie
  Beslissen: echte merken op de machines. Bestanden: `bouw/hakselaar.py`, `src/hakselaar.js`.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Maïsbek en grasbek.** De bek die er niet aan hangt staat op de grond aan de oostkant
  van het maïsland. Rijd er met de hakselaar naartoe, sta stil en druk op E. Met de grasbek rijd je over de brug naar het hooiland
  en pak je de zwaden op; het personeelslid rijdt de kipper ernaast en lost op de kuilplaat. Alleen wie zelf rijdt gebruikt de
  grasbek. Bestanden: `bouw/hakselaar.py`, `src/bekken.js`, `src/hakselaar.js`, `src/maiswerk.js`, `src/maisklus.js`,
  `src/bijrijder.js`. Test: `test/grasbek.mjs`.
- `Afgerond` (Claude voor Wim, 1-1-2027) **Geen losse bek meer bij het maïsland.** Wens van Wim. Je ziet nu maar één hakselaar. Wisselen
  doe je op het land zelf: druk op het hooiland op E voor de grasbek, en op het maïsland voor de maïsbek. Bestanden: `src/bekken.js`,
  `src/hakselaar.js`, `src/maiswerk.js`, `src/maisklus.js`. Test: `test/grasbek.mjs`.
- `Afgerond` **Een serieuze kuilplaat.** Twee vakken van 22 meter tussen betonnen wanden, op het westen van het erf: een voor maïs
  en een voor gras. Je rijdt over de kuil heen, stopt tussen de wanden en kiept. De losse berg druk je met je wielen aan, en zo
  wordt de kuil met elke vracht hoger. Je collega doet hetzelfde als jij hakselt, met maïs en met gras. In een kamer groeit de maïskuil voor iedereen; de
  graskuil is nog van jezelf (Claude voor Wim). De plek is verzonnen. Bestanden: `src/kuilplaat.js`, `src/kuilbeeld.js`,
  `test/kuil.mjs`.

**Stap 2: de boerderijen**

- `Afgerond` (Claude voor Wim, 31-12-2026) **De boerderij aan de Dorpsweg inrichten.** Op het grinderf achter de witte boerderij
  bij x -191, z -39 staan een trekker met kipper, een pers, een ploeg en een hark. Bij de boer neem je met E loonwerk aan. In de
  lijst Gebouwen spring je erheen. De machines en de boer zijn verzonnen. Bestanden: `src/dorpswegerf.js`,
  `src/dorpswegbeeld.js`. Test: `test/dorpswegerf.mjs`.
- `Afgerond` (Claude voor Wim, 31-12-2026) **Balen inleveren bij elke boerderij.** Twaalf boerderijen hebben nu een betonnen
  vloer met stapelblokken en een groen bord met een baal. Rijd er met de balenwagen achteruit op en kiep, of leg de baal neer met
  de voorlader. Je krijgt per baal betaald, verder weg is meer, en de eerste keer bij een boerderij krijg je € 150 extra. De
  boerderijen staan als huisje op de minikaart. De balenmissie van de groene schuur is gebleven. Niet op een echte telefoon
  geprobeerd. Bestanden: `src/baalplek.js`, `src/baalplekbeeld.js`, `src/balen.js`, `src/balenklus.js`, `src/erfvloer.js`,
  `test/baalplek.mjs`.
- `Afgerond` **Koeien voeren met een mengwagen.** Oostelijk op het erf liggen een maïskuil en een graskuil, met een open stal en
  een voerhek met achttien koeien. Snij happen uit de kuil, laat de vijzel mengen en rijd langs het hek: hoe beter het klopt,
  hoe meer sterren en geld. De betonvloer van het erf verdwijnt vlak voor je voeten niet meer onder het gras (Claude voor
  Wim). De plek van de stal en de kuilen is verzonnen. Bestanden: `bouw/mengwagen.py`, `src/voer*.js`, `src/mengwagen.js`,
  `src/erfvloer.js`, `test/voeren.mjs`.

**Stap 3: het hele jaar rond**

- `Afgerond` (Claude voor Wim, 1-1-2027) **Je eigen maïs zelf hakselen.** Is de maïs op je akker rijp, dan rijd je er zelf met de
  hakselaar doorheen. Je collega komt met de kipper over het erf achter je aan, rijdt naast je, brengt volle vrachten naar de kuilplaat en
  komt terug. Elke vracht levert geld op, en een lege akker ook. Heb je geen zin, rijd dan meer dan 300 meter weg: dan doet de
  loonwerker het. In een kamer kan iedereen op de akker van de maker hakselen. De hakselaar past maar net door de doorgang in de sloot. Je
  collega hakselt niet zelf op deze akker. Bestanden: `src/maiswerk.js`, `src/bijrijder.js`, `src/akker.js`. Test: `test/eigenmais.mjs`.
- `Afgerond` (Claude voor Wim, 1-1-2027) **Samen op de akker.** In een kamer is er een akker, die van de maker. Je ploegt, egt en zaait samen,
  ziet elkaars werktuig en de voren, en de maïs groeit bij iedereen even hard. Is een stap klaar, dan krijgt wie minstens 40 vierkante
  meter deed geld. Je eigen akker blijft bewaard en staat er weer als je weggaat. Ook is een fout weg waardoor het "klaar" kon
  overslaan. Bestand: `src/samenakker.js`. Test: `test/samenakker.mjs`.
- `Afgerond` **Ploegen en zaaien.** Op een eigen akker aan de noordkant ploeg je de stoppel om, maak je een zaaibed en zaai je
  maïs, elk met een eigen machine achter je trekker. De maïs groeit in acht minuten, ook als je weg bent. Als hij rijp is haalt
  de loonwerker hem weg zodra je ver genoeg bent, en begin je opnieuw (Claude voor Wim). De plek van de akker is verzonnen.
  Bestanden:
  `bouw/ploeg.py`, `src/akker*.js`, `src/ploegtuig.js`, `src/aanhaak.js`, `test/ploegen.mjs`.
- `Afgerond` **Loonwerk.** Bij Missies kies je Loonwerk: drie boeren vragen om hulp met maaien, harken, persen, balen halen, gras
  kiepen, maïs rijden, bemesten, voeren, ploegen, eggen of zaaien. Je wordt met de goede machine naar het werk gebracht en krijgt
  één tot drie sterren en geld. Met meer sterren gaat je tarief omhoog. Er staat alleen werk op de lijst dat er nu ook ligt
  (Claude voor Wim). De boeren zijn verzonnen en hebben geen naam. Het werk is op de landen die er al zijn; eigen land per boer is
  een vervolg. Koeien voeren en ploegen staan nu ook tussen de missies. Bestanden: `src/loonwerk.js`, `src/loonklus.js`,
  `src/missies.js`, `src/missiewerk.js`, `test/loonwerk.mjs`.
- `Afgerond` **Rijden met een grote trekker met vierwielbesturing.** Vier even grote wielen, de cabine tussen de assen en een vlak
  dek erachter, met de maten van een echte trekker van 500 pk. Langzaam sturen alle wielen mee en draait hij twee keer zo kort;
  op de weg staan de achterwielen recht. Alles van het erf en de akker past erachter. Je speelt hem vrij met twintig sterren
  loonwerk, en kiest hem met Y of de wisselknop (Claude voor Wim). Eigen ontwerp zonder merk; echte merken staan hieronder als
  vraag. Bestanden: `bouw/vierwieler.py`, `src/vierwieler.js`, `test/vierwieler.mjs`.
- `Afgerond` (Claude voor Wim, 1-1-2027) **Echte machines voor de boer.** De hakselaar heeft een maïsbek van zes meter en acht rijen,
  die omhoog gaat en inklapt zodra je van het maïsland af rijdt. De uitwerppijp zakt met B en komt vanzelf omhoog voor de kipper. De
  maaier is nu een frontmaaier van 3,10 meter met een maaier van 3,50 meter rechts achter de trekker. Eigen ontwerp zonder merk.
  Bestanden: `bouw/hakselaar.py`, `bouw/maaier.py`, `src/bekken.js`, `src/maaier.js`, `src/oogster.js`. Tests:
  `test/oogstmachines.mjs`, `test/maaien.mjs`.
- `Afgerond` (Claude voor Wim, 01-01-2027) **Zorgen voor de koeien.** Wens van Wim
  (1-1-2027). Opdrachten met geld: melken in de melkstal, de groene schuur uitmesten en vers stro strooien, de koeien water, hooi en
  een borstelbeurt geven, kalfjes melk geven, en de koeien uit de wei halen.
  In de stallen: `src/stalwerk.js`, `src/schuur*.js` en `src/stalbezoek.js` (`test/schuur.mjs`, `test/koeienstal.mjs`). Buiten:
  `src/kudde.js`, `src/kalfjes.js`, `src/koeienerf.js` en `src/koeienerfbeeld.js` (`test/koeienwei.mjs`). De plek van de wei en de
  kalverhokken is verzonnen.
- `Afgerond` (Claude voor Wim, 1-1-2027) **De boerderij met de lange stal aan de Dorpsweg.** Het hele boerenbedrijf is verhuisd naar de
  boerderij ten zuiden van de Dorpsweg. De machines staan langs de heg naast de lange stal, de kuilplaat ligt op de plek van de echte
  sleufsilo's, de koeien eten achter de nieuwe stal en het hooiland, de maïs, de strook voor de giertank en je eigen akker liggen in de
  percelen erachter. Het beton ligt zoals op de open luchtfoto van PDOK. Je personeelslid kent de nieuwe weg. Bestanden: `src/erf.js`, `src/erfvloer.js`, `src/kuilplaat.js`, `src/voerplek.js`, `src/bijrijder.js` en de plekken van
  de landen. Tests: alle boerentests.
- `Afgerond` (Claude voor Wim, 1-1-2027) **Gehakselde maïs komt niet vanzelf terug.** Is het maïsland leeg, dan blijven er stoppels
  staan. Je ploegt, egt en zaait er met dezelfde werktuigen als op je eigen akker, en na acht minuten is de maïs weer rijp. De
  hakselaar gaat zo lang naast het land staan. Het land blijft bewaard en werkt ook samen in een kamer. Bestanden:
  `src/akkerveld.js`, `src/akkerklus.js`, `src/maiswerk.js`. Test: `test/maisland.mjs`.
- `Afgerond` (Claude voor Wim, 1-1-2027) **Maïsland en grasland in de hele omgeving.** Drie maïsakkers en drie hooilanden erbij, op
  echte percelen uit de open kaart van de Basisregistratie Gewaspercelen. Alle machines werken er, ook samen in een kamer. Drie
  nieuwe missies en loonwerk op die velden; hakselen en gras inkuilen staan nu ook op de lijst met loonwerk. Hakselt iemand bij een
  andere boer, dan rijdt de kipper naar de inrit en komt hij na het lossen daar terug. Bestanden: `src/velden.js`,
  `src/akkerveld.js`, `src/loonklus.js`, `src/missiewerk.js`. Test: `test/velden.mjs`.
- `Afgerond` (Claude voor Wim, 1-1-2027) **De melkstal naar de nieuwe boerderij.** De melkstal zit nu voorin de nieuwe stal achter de
  lange stal. De koeien lopen in de smalle wei naast de heg en komen over het erf naar binnen. De kalfjes en de melkkar staan langs
  het pad naast de stal. De groene schuur kwam er later bij. Waar alles staat is verzonnen. Bestanden: `src/stal.js`,
  `src/kudde.js`, `src/kalfjes.js`. Tests: `test/koeienstal.mjs`, `test/koeienwei.mjs`.
- `Afgerond` (Claude voor Wim, 1-1-2027) **De groene schuur naar de nieuwe boerderij.** Uitmesten, koeien verzorgen en balen lossen
  doe je nu in de groene stal op het erf met de lange stal aan de Dorpsweg. Dat het daar is, is verzonnen. Bestand: `src/schuur.js`.
  Tests: `test/schuur.mjs` en `test/balen.mjs`, met een volle wagen van het hooiland over de Dorpsweg naar de nieuwe deur.
- `Afgerond` (Claude voor Wim, 1-1-2027) **De balen van de missie bij de nieuwe boerderij.** Achttien balen hooi liggen nu achter de
  plek waar je de koeien voert, over het erf naar de groene schuur te rijden. De weg naar je akker en de ploeg blijven vrij. De zes balen
  bij het oude erf liggen er nog, maar tellen niet meer mee in "nog zoveel in het land". De plek Hooiland op de kaart is mee
  verhuisd. Bestanden: `bouw/balen.py`, `bouw/plekken.py`. Test: `test/balen.mjs`.
- `Nieuw` **Beslissen: echte merken op de machines.** Wim wil merken erop. AGENTS.md verbiedt namen en logo's. Leendert en Wim
  kiezen dit samen. Tot dan kloppen vorm en kleur, zonder logo.

## Verbeteren

- `Afgerond` (Claude voor Wim, 31-12-2026) **Het muurtje langs de carport houdt je weer tegen.** Het stenen huis tegenover het
  Maertensplein zat wel in de bouwcode, maar was bij een samenvoeging op 30 december niet in `public/data` terechtgekomen. Het dorp
  is opnieuw gebouwd: de carport, het muurtje met bloembakken, de garagedeur, de ramen en de tuin staan er nu. Test:
  `node test/voortuin.mjs`.
- `Afgerond` **Ontbrekend pand bij de Bantamlaan.** (Codex voor Wim). BAG-contour met zadeldak, aanbouw en panelen.
  Dubbele bebouwing wordt gecontroleerd in `bouw/bantamlaan.py`. Test in `test/bantamlaan.py`.
- `Afgerond` **Overige pandverschillen nalopen.** Het actuele gebouwenregister (BAG) is naast het hele dorp gelegd en elk verschil is
  bekeken op de luchtfoto van 2026. Erbij: 23 schuurtjes en aanbouwen, een huis met zijn echte vorm en een grotere schuur. Vier keer
  stond er een verkeerd ding: een ronde silo en een ronde hooiberg waren vierkante huizen, en twee zwembaden waren schuren. Twee andere silo's hadden dakpannen en hebben nu hun lichte tentdak. Van de
  acht sloopgevallen zijn er zeven echt weg of vervangen; bij x -606, y -154 is het niet te zien en staat het pand er nog. Bouwvergunningen
  zonder gebouw doen niet mee. Rond x -1192, y 158 en x -320, y -453 wordt gebouwd: kijk daar opnieuw bij een nieuwe luchtfoto
  (Claude). Bestanden: `bouw/nagekeken.py`, `bouw/anders.py`, `bouw/gebouw.py`, `test/nagekeken.py`.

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
- `Afgerond` (Codex) **Terrein als eigen onderdeel.** Botsingskaart, grondsoorten, straatnamen,
  schoolplein, landgrenzen en hoogtes staan in `src/terrein.js`, zonder browser of tekenwerk. Bestaande spelonderdelen
  kunnen hun vragen nog via `src/motor.js` stellen. Extra land, gebouwen en rijdek die later laden tellen meteen mee.
  Getest in `test/terrein.mjs` en met 300.000 vergelijkingen met de vorige code op de echte dorpskaarten.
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
- `Afgerond` **Witte krassen en rode lijntjes op gevels.** (Claude voor Wim). In de winter blijft er geen sneeuw meer plakken op
  loodrechte muren. En op damwand, golfplaat, beton, dakpannen en straten zijn de dunne gekleurde lijntjes weg. Bestanden:
  `src/seizoen.js`, `src/tegelrand.js`, `src/motor.js`, `test/tegelrand.mjs`, `test/seizoen.mjs`.
- `Afgerond` **Gras en heggen in de winter.** (Claude). In de sneeuw zie je alleen nog vaag het gras eronder, geen donkere takjes
  meer. Op heggen buiten het dorp blijft sneeuw liggen, en ze zijn in de zomer minder fel. Bestanden: `src/groen.js`,
  `src/buiten.js`, `test/seizoen.mjs`.
- `Afgerond` **Riet langs de sloten.** (Claude). Stengels met afhangend blad en pluimen, dicht op elkaar langs de waterkant. In de
  herfst en winter wordt het strogeel en blijft het staan. Bestanden: `src/groen.js`, `test/noord.mjs`.
- `Afgerond` **Gras van bovenaf.** (Claude). Vanuit de trekker, de camera achter de auto en de helikopter zie je nu gewoon gras en
  geen donkere takjes, en de grond verderop herhaalt zich niet meer. Bestanden: `src/groen.js`, `src/omgeving.js`,
  `test/noord.mjs`.
- `Afgerond` **Sneeuw op de wei zonder grijze plekken.** (Claude). Kort gras ligt nu onder de sneeuw en hier en daar steekt een
  gele pol uit. Van bovenaf is de wei egaal wit. Bestanden: `src/groen.js`, `test/noord.mjs`.
- `Afgerond` **Gras zonder donkere vegen.** (Claude). Sprieten maken geen hoekschaduw meer en hun donkere voet valt verderop
  weg. Het gras is nu egaal groen, zonder zwarte strepen en gaten. Bestanden: `src/beeld.js`, `src/groen.js`,
  `test/noord.mjs`.
- `Afgerond` **Erven aan de zuidrand zijn helemaal betegeld.** Het lag niet alleen aan de zuidkant: rondom het dorp werd elk erf
  net buiten de kaart één tegelvloer, samen bijna zes hectare. De luchtfoto wordt nu rondom 150 meter verder gelezen. De vijver, de
  paardenbak en de longeerbak in het zuiden zijn met de hand van de foto overgetrokken. Bestanden: `bouw/erffoto.py`,
  `bouw/hoogte.py`, `bouw/tuin.py`, `bouw/wegsoort.py`, `bouw/zuidrand.py`, `test/zuidrand.mjs` (Claude).
- `Afgerond` **Graspollen in het bos.** (Claude). Geen gele blokjes meer, maar pollen met losse sprieten die uitwaaieren, de meeste
  groen en een enkele van stro. Bestanden: `src/groen.js`, `test/noord.mjs`.
- `Afgerond` **Verre bomen geven licht in het donker.** (Claude). Een boom in de verte wordt 's avonds nu net zo donker als van
  dichtbij. Bestanden: `src/groen.js`, `test/noord.mjs`.
- `Afgerond` **Licht achter de ramen buiten het dorp.** (Claude). 's Avonds branden er lampen in de huizen in de omtrek. Elk huis
  gaat op een eigen tijd slapen, dus in de loop van de nacht wordt het donker. Bestanden: `src/buiten.js`, `test/raamlicht.mjs`.
- `Afgerond` (Codex, 31-12-2026) **App opsplitsen voor menu en beeldkwaliteit.** De instellingen staan in
  `src/spelmenu.js` en de keuze van de beeldkwaliteit in `src/beeldkeuze.js`. De aansluiting staat in `src/app.js`.
- `Afgerond` **Speltests automatisch op GitHub.** Draaien bij elke pull request die de site of de tests raakt (Claude).
  De langste ronde liep tegen de grens van twintig minuten en is daarom in tweeën gesplitst; elke test draait nog.
  Bestand: `.github/workflows/speltests.yml`.

## Samenwerken

- `Afgerond` **Basisinstructie** met architectuur, kwaliteitseisen en checklist (Claude). Bestand: `docs/sdd.md`.
- `Afgerond` **Afspraken voor werken vanuit een fork** (Claude). Bestand: `AGENTS.md`.
- `Afgerond` **Afspraken voor samenvoegen en de takenlijst**, met drie statussen (Claude). Bestanden: `AGENTS.md`,
  `docs/klussen.md`.

## Vliegen en rijden

- `Afgerond` (Claude) **Meerijden als reiziger in de trein.** Stap op het perron in als de deuren open zijn en ga bij het raam zitten.
  Je rijdt langs het dorp, stapt aan het eind van het spoor vanzelf over op de trein terug en kunt bij het station weer uitstappen.
  Test: `node test/reiziger.mjs`. Bestanden: `src/coupe.js`, `src/reizigers.js`, `src/reisbezoek.js`. Nog niet door mensen gespeeld.
- `Afgerond` (Claude) **De stoptrein stopt bij station Hollandsche Rading.** De korte trein stopt, de lange rijdt door. De deuren gaan
  open, je kijkt het halletje in, reizigers stappen uit en in, en later komen er nieuwe het perron op. Ook als je zelf rijdt.
  Test: `node test/halte.mjs`. Bestanden: `src/halte.js`, `src/trein.js`, `src/machinist.js`. Het geluid is nog niet beluisterd.
- `Afgerond` (Claude) **Overweg bij station Hollandsche Rading.** De weg over het spoor was dicht voor verkeer en de rails sneden hem
  door. Nu ligt er een overweg met lampen, bel en slagbomen, en rijden auto's en fietsers er weer overheen. Voor rood wachten ze.
  Test: `node test/overweg.mjs`. Bestanden: `src/trein.js`, `src/buitenverkeer.js`, `src/wegennet.js`.
- `Afgerond` (Claude voor Wim, 1-1-2027) **Zelf de trein rijden naar Bilthoven.** Twee nieuwe ritten in het treinvenster: vanuit Utrecht
  (ruim vier kilometer) en vanuit Den Dolder. Op het perron van Bilthoven kun je ook zelf instappen. Er hangt nu een blauw stopbord
  aan allebei de kanten. Opgelost: er stonden koeien op de rails en op het gras tussen de huizen van Bilthoven. Bestanden:
  `src/machinist.js`, `src/machinistbezoek.js`, `src/eilandperron.js`, `src/weidevee.js`. Test: `LIJN=1 node test/machinist.mjs`.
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
- `Afgerond` (Codex voor Wim, 31-12-2026) **De hakselaar en de gele kipper in de werkplaats tonen.** Beide machines
  staan in `dev/werktuigen.js`. De controles in `dev/oogstbediening.mjs`, `dev/dorp.mjs` en `dev/modellen.mjs` gebruiken de
  huidige modellen. De opraapwagen doet ook mee in de bedieningsproef.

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
- `Afgerond` **De Dorpskerk van binnen nakijken.** De inrichting volgt het
  [fotoalbum van de kerk](https://www.hhgmaartensdijk.nl/fotoalbum/kerkgebouw-hhg-maartensdijk). Het orgel staat op de
  galerij boven de kansel. Loop naar de lessenaar tussen de twee koperen bogen en druk op E of tik op Speel orgel.
  Ook de banken, ramen, het houten gewelf en de kroonluchters zijn aangepast. De maten, trap en plek van de speeltafel
  zijn geschat (Codex, 27-12-2026). Bestanden: `src/kerk.js`, `src/kerkbeeld.js`, `src/kerkinrichting.js`, `test/orgel.mjs`.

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
- `Afgerond` (Claude, branch `claude/kaarttest`, 30-12-2026) **Kaarttest bij met De Bilt en Bilthoven.** `test/meer.mjs` wachtte op precies
  twee kaartvlakken buiten het dorp. Sinds De Bilt en Bilthoven zijn het er drie, dus de test liep vast en `npm test` stopte daar.
  Hij kijkt nu of het vlak van het noorden er is. Aan het spel zelf is niets veranderd. Bestanden: `test/meer.mjs`.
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
