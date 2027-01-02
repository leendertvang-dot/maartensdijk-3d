# Uitleg voor agents (en voor wie code schrijft)

Dit is een wandeling door Maartensdijk in de browser: three.js, zelfgeschreven shaders, geen framework. De wereld wordt
vooraf gebouwd met Python uit open data en staat kant-en-klaar in `public/data`. Voor werk aan de site zelf heb je Python
dus niet nodig.

Alles is in het Nederlands: code, commentaar, teksten en commits. Houd dat zo.

**Lees eerst [docs/sdd.md](docs/sdd.md), de basisinstructie met de architectuur en de kwaliteitseisen. Alles wat je bouwt,
gaat daarlangs: lees hem voordat je begint en loop de checklist na voordat je klaar bent.**

## Verplicht: tijdelijke feature freeze (ownerbesluit Leendert, 2-1-2027)

Met onmiddellijke ingang geldt voor alle agents en bijdragers een tijdelijke ontwikkelpauze voor nieuwe functionaliteit. Zie #769 en [het optimalisatievoorstel](docs/voorstel-technische-optimalisatie.md). Deze prioriteit gaat vóór bestaande taakclaims en uitbreidingswensen.

- Pauzeer nieuwe voertuigen, missies, gebouwen, interieurs, kaartuitbreidingen en andere features; laat bestaande taken staan voor later.
- Werk uitsluitend aan architectuuranalyse, gemeten prestatieoptimalisaties, noodzakelijke bugfixes en regressietests.
- Behoud alle bestaande gameplay en de zeer hoge beeldkwaliteit; geen lagere resolutie, zichtafstand, details of schaduwkwaliteit.
- Meet FPS, p95/p99-frametijden, haperingen en laadtijden vóór en na; onderzoek CPU/GPU, geheugen, C++/Wasm, workers en rendering. Geen onbewezen snelheidsclaims.
- Merge geen feature-PR's tijdens de freeze, ook geen eerder geopende, tenzij Leendert als owner expliciet een uitzondering geeft. Volg bestaande test- en mergeregels.
- Alleen Leendert als owner kan de freeze beëindigen of uitzonderingen toestaan. De toegang van bijdragers blijft ongewijzigd.

## Verplicht: C++ en WebAssembly voor rekenintensieve code (Leendert, 2-1-2027)

Alle agents (Codex, Claude Code en overige) programmeren nieuwe rekenintensieve gameplay- en simulatiecode bij voorkeur in C++ en compileren die naar WebAssembly voor de bestaande browsergame. Gebruik C++ als standaard voor zware fysica, botsingsdetectie, terreinberekeningen, robotroutes en verkeerssimulatie. Zet bestaande JavaScript-hotspots stapsgewijs om wanneer metingen winst aantonen. JavaScript/Three.js blijft voor browserbediening, UI, rendering en integratie; shaders blijven GPU-code. Geen aparte experimentele game. Gebruik gebatchte typed arrays, reproduceerbare builds, asynchroon laden en een JavaScript-fallback. Meet inclusief overdrachtskosten op desktop en mobiel, behoud gedrag en volg de bestaande test- en mergeregels. Geen onnodige herschrijvingen of onbewezen snelheidsclaims. Zie #759 en #761.

## Vaste regels

1. **Geen beeld van anderen in de repo.** Geen screenshots van Google Maps of Street View, ook niet als textuur of in een
   issue. Kijken mag, overnemen niet. Eigen vergelijkingsfoto's horen in `referentie/`, die map staat in `.gitignore`.
2. **Niets over bewoners.** Geen huisnummers, namen, kentekens of briefkaarten van wie waar woont.
3. **Geen merken.** Geen winkelnamen, logo's of affiches. Een winkel krijgt een pui, geen naam. Alleen 1906
   Makers van charcuterie heet in het spel zo, op verzoek van Leendert. Op de gevel staat het huisnummer, geen naam of logo.
4. **Uiterlijk gaat voor.** De eerste vier beelden van de Dorpsweg zijn de maatlat. Een wijziging die sneller is maar er
   zichtbaar slechter uitziet, gaat niet door.
5. **Het moet op een gewone laptop lopen.** Op stand Normaal staan er nu 160.000 tot 450.000 driehoeken in beeld, de
   laan bij het begin is het zwaarst. Houd het daarbij en meet voor en na (zie Testen).
6. De repo is privé. Maak hem niet openbaar en nodig niemand uit zonder dat Leendert het vraagt.
7. **Nieuwe kaartdelen blijven binnen de gemeente De Bilt.** Gebruik de gemeentegrens van het Kadaster (GM0310).
   De zes kernen zijn Maartensdijk, Westbroek, Hollandsche Rading, Groenekan, De Bilt en Bilthoven.
   Het bestaande land bij Hilversum blijft staan. Breid het daar niet verder uit.

## Verplicht: token-efficiënt werken (Leendert, 1-1-2027)

Token-efficiëntie geldt voor alle agents (Codex, Claude Code en overige). Maximaliseer bruikbare, afgeronde verbeteringen per token, zonder kwaliteit, veiligheid of bestaande test- en mergeregels op te offeren.

1. **Beperk context.** Lees AGENTS.md en de verplichte SDD-instructie; zoek daarna gericht naar de taak, relevante symbolen en bestanden met `rg`, `git diff` en kleine regelbereiken. Lees niet telkens de volledige takenlijst, geschiedenis, grote databestanden of gegenereerde modellen. Gebruik een actieve takenindex zodra die beschikbaar is.
2. **Claim en baken af.** Controleer actuele main, bestaande claims en open PR's. Werk aan één samenhangend onderwerp per branch. Bundel overlappende wensen en kleine wijzigingen in hetzelfde onderdeel; voorkom dubbel werk en stem gedeelde bestanden af.
3. **Hergebruik.** Zoek eerst bestaande functies, tests, componenten, materialen en Blender-modellen. Vermijd herschrijven, onnodige refactors, nieuwe afhankelijkheden en grote gegenereerde diffs. Pas alleen aan wat nodig is.
4. **Kies passende capaciteit.** Gebruik indien beschikbaar een goedkoper/snel model voor mechanische wijzigingen, documentatie en eenvoudige bugs; reserveer zwaardere redeneercapaciteit voor architectuur, lastige fouten en integratie. Geen extra agents zonder duidelijke onafhankelijke taak.
5. **Beperk uitvoer.** Toon alleen relevante zoekresultaten, diffs en foutmeldingen; bewaar volledige logs lokaal. Herhaal geen lange plannen, bronbestanden of succesvolle testuitvoer. Gebruik scripts voor repetitieve bewerkingen en controles.
6. **Test doelgericht tijdens ontwikkeling.** Draai eerst de kleinste relevante test, herstel de oorzaak en herhaal alleen wat nodig is. Draai de verplichte eindcontroles volgens de bestaande mergeregels eenmaal op de uiteindelijke versie; sla ze niet over vanwege tokenbesparing. Bij een expliciete uitzondering van Leendert: documenteer welke controles niet zijn uitgevoerd.
7. **Parallel zonder conflicten.** Verdeel werk op module- of bestandseigenaarschap (gameplay, economie/multiplayer, UI, modellen, tests). Houd branches kort, synchroniseer vóór integratie en voorkom dat meerdere agents tegelijk hetzelfde grote bestand herschrijven.
8. **Bewaar voortgang compact.** Noteer bij overdracht taak-ID, branch, gewijzigde bestanden, relevante beslissingen, testresultaten en eerstvolgende stap. Gebruik dit in plaats van de hele chatsessie opnieuw te reconstrueren. Archiveer afgeronde taken bij een afzonderlijke opschoontaak, met behoud van historie en verwijzingen.
9. **Stop nutteloze lussen.** Bij herhaalde identieke fouten: onderzoek de oorzaak, kies een andere aanpak of meld een concrete blokkade. Geen eindeloos pollen, opnieuw installeren, volledig bouwen of opnieuw lezen zonder aanleiding.
10. **Meet resultaat.** Meld kort wat daadwerkelijk klaar is, wat getest is en wat resteert. Noteer werkelijk tokenverbruik alleen als de omgeving dat beschikbaar stelt; verzin geen besparingspercentages. Geef voorrang aan speelbaarheid, FPS, realisme en de actuele prioriteiten boven ongevraagde uitbreiding.

## Verplicht: overdracht vóór de gebruikslimiet (Leendert, 1-1-2027)

Zodra een agent merkt dat zijn gebruikslimiet, tokenbudget of sessietijd bijna op is, stopt hij tijdig met nieuw werk en reserveert hij capaciteit voor overdracht. Wacht niet tot de laatste beschikbare actie.

1. Commit en push alle relevante, veilige tussenresultaten naar de eigen taakbranch op GitHub. Bewaar ook onafgeronde code; zet die niet rechtstreeks op `main` en neem geen geheimen of persoonsgegevens op.
2. Maak of actualiseer een concept-PR met een compacte overdracht: taak-ID, branch en commit, gewijzigde bestanden, technische keuzes met hun rationale, onderzochte alternatieven, bekende fouten, uitgevoerde en resterende tests, en concrete eerstvolgende stappen. Documenteer bruikbare technische bevindingen, niet een volledige chatsessie of interne redeneertrace.
3. Controleer dat de branch en overdracht daadwerkelijk op GitHub staan. Geef daarna je eigen claim vrij: zet de taak op `Nieuw` in `docs/klussen.md` op `main` via een kleine claimvrijgave-PR, met verwijzing naar de bestaande branch en concept-PR. Rond deze vrijgave af voordat de limiet bereikt wordt; markeer onafgerond werk nooit als `Afgerond`.
4. De volgende agent claimt de taak volgens de bestaande regels, leest eerst de overdracht en hervat vanaf de gepushte commit. Hergebruik het bestaande werk; begin niet opnieuw tenzij daar een concrete technische reden voor is. Voorkom gelijktijdige wijzigingen aan dezelfde taakbranch.
5. Als pushen of claimvrijgave niet lukt, meld de concrete blokkade en bewaar de voortgang waar mogelijk. Claim geen succesvolle overdracht zonder verificatie. Maak ook tussentijds checkpoints als de resterende limiet niet zichtbaar is.

De bestaande test- en mergeregels blijven gelden voor onafgeronde code.

## Snel starten

```
npm ci
npm start                              # http://localhost:8080, bouwt mee terwijl je werkt
npx playwright install chromium        # eenmalig, alleen voor de tests
npm test                               # alles als bezoeker: vertaling, lopen, kaart, vliegen, rijden, foto, rondvlucht
npm run test:alles                     # dezelfde lijst, drie tegelijk: ongeveer een uur, met achter -- een stuk van een naam alleen die
MOB=1 node test/ui.mjs                 # het lopen, de kaart en het menu als telefoon
npm run rit -- heli "-30,-7,266" "op 6" "camera cockpit" "beeld a"   # vlieg of rijd na, beeld in werk/rit_a.jpg
npm run beeld -- werk/a.jpg "-20.5,-6,268.6,1.6"   # een plek als plaatje
npx prettier --check src test public/*.css public/*.html
```

Zonder videokaart rekent de testbrowser op de processor. Een plaatje duurt dan 10 tot 30 seconden. Dat is normaal en zegt
niets over de snelheid bij een bezoeker. Met videokaart: `GPU=1`.

## Wat staat waar

**De site (`src/`)**

| Bestand                          | Doet                                                                                                                                    |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `app.js`                         | Startscherm, kaart, toetsen en straatnamen                                                                                              |
| `spelmenu.js`, `beeldkeuze.js`   | Instellingen, bediening, link naar een plek en de automatische beeldkwaliteit                                                           |
| `speler.js`                      | Lopen, fietsen, botsen, toetsen, muis en aanraken                                                                                       |
| `jezelf.js`, `kleedscherm.js`    | Jezelf te voet van achteren zien, met de camera die uit gebouwen blijft, en het vak Jezelf in het menu                                  |
| `garderobe.js`, `kleedbezoek.js` | Welke kleren en kapsels er zijn, wat ze kosten en wat van jou is; en het passen en kopen voor de deur van de kapper en de kledingwinkel |
| `eigenfiets.js`                  | Je eigen fiets: stuur, trappende benen, armen aan het stuur en de camera erachter                                                       |
| `terrein.js`                     | Botsingskaart, grondsoorten, straatnamen, landgrenzen, schoolplein en hoogtes; zonder beeld                                             |
| `motor.js`                       | Laadt alles, kiest detail per afstand, schaduw, belichting, kwaliteitsstanden (`STAND`)                                                 |
| `beeld.js`                       | Nabewerking: contactschaduw, opschalen over de tijd, gloed, eindkleur                                                                   |
| `glsl.js`                        | Gedeelde shadercode voor licht, schaduw en nevel                                                                                        |
| `wereld.js`                      | Materiaal van gebouwen en straten, ramen met een kamer erachter                                                                         |
| `winkelruit.js`                  | Wat je door een winkelruit ziet, per beeldpunt berekend: schappen, toonbank en etalage                                                  |
| `omgeving.js`                    | Alles buiten het dorp tot aan de horizon, voor wie vliegt                                                                               |
| `buiten.js`                      | Land rond het dorp: huizen, waar je kunt lopen en rijden, minikaart, en kaarten voor `omgeving.js`                                      |
| `landhuis.js`                    | De landhuizen Eyckenstein en Rustenhoven laden, en hoe hoog je staat op het bordes en de veranda                                        |
| `biltgrond.js`, `bilt.js`        | Gemeentegrens, botsingen en het laden van De Bilt en Bilthoven rondom de speler                                                         |
| `vooruit.js`                     | Waar je over een paar tellen bent, zodat het land daar vast geladen wordt; weet niets van beeld                                         |
| `kernen.js`                      | De huizen van Westbroek, Groenekan en Hollandsche Rading laden rondom de speler                                                         |
| `kerkdijk.js`                    | Wat langs de Kerkdijk in Westbroek anders is: strepen, sloten met hout, ruigte en grijze lantaarns                                      |
| `kernland.js`                    | Het land van Westbroek, Groenekan en Egelshoek in beeld, in vakken van een kilometer rondom de speler                                   |
| `kerngrond.js`                   | Waar je daar kunt lopen en wat er ligt, en de plekken voor de kaart; weet niets van beeld                                               |
| `leilinden.js`                   | De leilinden voor de boerderijen daar; de vorm komt uit `dorpswegje.js`                                                                 |
| `tegelrand.js`                   | Haalt de gekleurde lijntjes van de randen van de materialen af                                                                          |
| `noord.js`                       | Het land tot aan Hilversum, dat pas geladen wordt als je die kant op gaat of de grote kaart opent                                       |
| `den.js`                         | De grove den in de bossen buiten het dorp, in code gemaakt; weet niets van beeld                                                        |
| `struiken.js`                    | De struiken in tuinen en bossen buiten het dorp, per vak berekend uit de kaart; weet niets van beeld                                    |
| `bosbodem.js`                    | Varens, stammen, stronken en takken in het bos buiten het dorp, per vak berekend zoals de struiken                                      |
| `weidevee.js`                    | Koeien en schapen in de weilanden buiten het dorp: waar de kuddes staan, het kuieren en het beeld                                       |
| `kaart.js`                       | De grote kaart: schuiven, zoomen, een plek kiezen en erheen gaan                                                                        |
| `kaartland.js`                   | Het land rond het dorp op de grote kaart, met straatnamen                                                                               |
| `zendmast.js`                    | De zendmast van Lopik aan de horizon, in de winter met de lampen van de kerstboom; verkleind dichterbij gezet                           |
| `bakens.js`, `vorm.js`           | Hoogspanningslijn, zendmasten en Domtoren; hulpjes voor staven en draden                                                                |
| `torenklok.js`                   | De wijzers op de Dorpskerk, op de echte tijd                                                                                            |
| `torenklim.js`                   | De toren van de Dorpskerk op: trap, uurwerk, klok, omloop en wat je ziet liggen; geen beeld                                             |
| `torenkamer.js`                  | De binnenkant van die toren in beeld (`Motor.zaal`); op de omloop zie je het gewone dorp                                                |
| `torenbezoek.js`                 | Van de kerk de toren op en af, met knop, geluid en verrekijker                                                                          |
| `groen.js`                       | Bomen, struiken, heggen, gras                                                                                                           |
| `daglicht.js`                    | De spelklok en de stand van de zon, zonder beeld of knoppen                                                                             |
| `zon.js`                         | Lichtkleur, schaduwrichting en de dichtstbijzijnde lantaarns                                                                            |
| `dagkeuze.js`                    | Tijdkeuze en klok in het menu, koppeling met het licht in de wereld                                                                     |
| `seizoen.js`                     | Lente, zomer, herfst en winter: vier getallen, en de kleur van gras, blad en sneeuw                                                     |
| `jaarloop.js`                    | Wanneer het volgende seizoen begint als de speler 'Automatisch' kiest; zonder beeld                                                     |
| `regen.js`                       | Regen: één getal voor een grijze lucht, natte straten, plassen en kringen in het water                                                  |
| `neerslag.js`                    | Vlokken, vallend blad en bloesem rond de kijker                                                                                         |
| `dunner.js`                      | Maakt een model bij het laden lichter, voor het hout van bomen verderop                                                                 |
| `dingen.js`                      | Geparkeerde auto's, lantaarns, borden, banken, koeien, lucht, water                                                                     |
| `autovlek.js`                    | De donkere plek onder geparkeerde en rijdende auto's                                                                                    |
| `rit.js`                         | Instappen, rijden of vliegen, uitstappen; houdt auto en helikopter bij                                                                  |
| `samenspel.js`                   | Samen spelen via internet: jouw plek de lijn op, de anderen in beeld                                                                    |
| `samen.js`                       | Kamercodes, berichten nakijken en vloeiend volgen; weet niets van internet of beeld                                                     |
| `verbinding.js`                  | De lijn tussen de spelers (WebRTC via PeerJS): kamer maken, meedoen, doorgeven                                                          |
| `gasten.js`                      | De andere spelers in beeld, met naambordje en schaduw                                                                                   |
| `medespeler.js`                  | Iemand anders te voet of in een voertuig in beeld, voor samen spelen en de race                                                         |
| `samenscherm.js`                 | Het venster van samen spelen                                                                                                            |
| `robots.js`                      | De robots die meespelen: hoeveel, wat ze van het dorp weten en hun plek in de kamer, ook zonder internet                                |
| `robotspeler.js`                 | Wat een robot doet: lopen, rijden, werken, kopen, bij je langskomen; hij stuurt dezelfde berichten als een speler                       |
| `robotweg.js`                    | De route van een robot over de straten, om geparkeerde auto's heen, en te voet naar een deur; weet niets van beeld                      |
| `robotrace.js`                   | Robots in een race via de kamer, met het rijgedrag van `race.js` en `luchtrace.js`                                                      |
| `saldobalk.js`                   | Bovenaan in beeld: ieders saldo, met een kroontje voor wie voor staat                                                                   |
| `taakbalk.js`                    | Het uitklapmenu met alle knoppen, en de losse knop om uit te stappen                                                                    |
| `missies.js`                     | Het venster met alle missies en het kaartje van de missie die je volgt                                                                  |
| `missiewerk.js`                  | Per missie: je naar het begin brengen, en wat je nu moet doen en waarheen                                                               |
| `samenrace.js`                   | Tegen elkaar racen of ringen vliegen: uitnodigen, tegelijk starten en de uitslag; weet niets van internet of beeld                      |
| `samenlijst.js`                  | De spelers in de uitslag van een race of ringenspel via internet                                                                        |
| `samenakker.js`                  | Samen op de akker, het rekenwerk: streken, groeien en wie er geld voor krijgt                                                           |
| `akkerveld.js`                   | De velden waar je kunt ploegen: je eigen akker, en het maïsland als het leeg gehakseld is                                               |
| `velden.js`                      | De akkers en hooilanden van andere boeren: waar ze liggen, en op welk land je nu werkt                                                  |
| `samenbal.js`                    | Voetballen via internet: de een rekent de wedstrijd, de ander volgt de beelden; weet niets van internet of beeld                        |
| `samenbalen.js`                  | Samen balen halen: van wie is een baal en waar ligt hij; weet niets van internet of beeld                                               |
| `balenploeg.js`                  | Knoopt samen balen halen aan de lijn van samen spelen                                                                                   |
| `gastwagen.js`                   | De balenwagens van de andere spelers in beeld                                                                                           |
| `samenland.js`                   | Samen op het hooiland: ieders streken nadoen en het land gelijk houden; weet niets van beeld                                            |
| `hooiploeg.js`                   | Knoopt samen hooien aan de lijn van samen spelen                                                                                        |
| `samenhaksel.js`                 | Samen hakselen: wie de hakselaar rijdt, een gelijke akker en hoeveel er in wiens kipper ging; weet niets van beeld                      |
| `samenblus.js`                   | Samen een brand blussen: een houdt bij hoe hard het brandt, de anderen vertellen wat hun water eraf haalt                               |
| `samenbos.js`                    | Samen een bosbrand blussen: zoals `samenblus.js`, met de waterzak onder de Chinook van de anderen                                       |
| `samendrones.js`                 | Samen drones onderscheppen: een rekent ze uit, wie schiet bepaalt zelf of het raak is                                                   |
| `sirene.js`                      | Wanneer het verkeer ruimte maakt voor de brandweer, en hoe lang                                                                         |
| `samenschade.js`                 | Schade bij samen spelen: wat je de anderen elke tel vertelt, nakijken wat binnenkomt, deuken en rook van de anderen                     |
| `samenwrak.js`                   | Het wrak van een ander na een total loss, met zijn deuken en rook                                                                       |
| `hakselteam.js`                  | De twee trekkers die met je meehakselen: wie er laadt, wie wacht, en wanneer de tweede komt en gaat                                     |
| `hakselploeg.js`                 | Knoopt samen hakselen aan de lijn, met de trekker van andermans personeelslid in beeld                                                  |
| `gastwerktuig.js`                | De maaier, hark, pers, kipper en voorlader van de anderen in beeld                                                                      |
| `auto.js`, `heli.js`             | Rij- en vlieggedrag, botsen, wielen, rotor, landen en de rondvlucht op automaat                                                         |
| `wegmodellen.js`                 | De motorfiets en de vrachtwagen: model laden, rijgedrag en camera; ze rijden als de auto                                                |
| `tempo.js`                       | Snelheidsregeling van de auto: stapvoets, dorp of vrij; weet niets van beeld of knoppen                                                 |
| `rijhulp.js`                     | Hulp bij het rijden: rustiger sturen, op de weg blijven en remmen voor wat er staat; weet niets van beeld                               |
| `schade.js`                      | Schade na een botsing: palen, borden en hekken om, en deuken; weet niets van beeld                                                      |
| `conditie.js`                    | Hoe heel je eigen voertuigen zijn, bewaard per voertuig, en wat repareren kost; weet niets van beeld                                    |
| `crash.js`                       | Total loss: het voertuig weg, jij veilig ernaast, en het venster met de weg naar de shop                                                |
| `garage.js`                      | Waar een voertuig gemaakt kan worden, welk voertuig waar, en wat daar vast staat; weet niets van beeld                                  |
| `garagebeeld.js`                 | De garage, het onderhoudsveld voor vliegtuigen en de borden met een steeksleutel                                                        |
| `garagebezoek.js`                | De knop, de offerte en het betalen bij een garage                                                                                       |
| `schadebeeld.js`                 | Vallende palen, planken, deuken en rook in beeld                                                                                        |
| `temposcherm.js`                 | Het bord met de doelsnelheid, de toetsen erbij, en gas en rem onder je duim                                                             |
| `stappen.js`                     | Beweging in kleine stappen rekenen, ook als de beelden traag komen                                                                      |
| `f35.js`                         | De F-35: hangen, vliegen op de vleugels, landen, straalpijp, klep en wielen                                                             |
| `flares.js`                      | Flares, rook, opgejaagd stof en vleugelstrepen van de F-35                                                                              |
| `helm.js`                        | De groene meters in de helm van de F-35-vlieger                                                                                         |
| `ringen.js`                      | Ringenspel met de F-35: de tien levels, de punten en de tijd; weet niets van beeld                                                      |
| `ringbeeld.js`                   | De ringen in beeld                                                                                                                      |
| `ringscherm.js`                  | Vensters van het ringenspel: level kiezen, stand, uitslag en beste scores                                                               |
| `race.js`                        | De race: tegenstanders, ronden, plaats, tijd en schansen; weet niets van beeld                                                          |
| `kinderstand.js`                 | Kinderstand van de race: je geeft alleen gas, sturen en remmen gaan vanzelf; weet niets van beeld of knoppen                            |
| `raceauto.js`                    | Soepel rijden in een race: sturen, driften, zachte rail langs de baan en langs een muur glijden                                         |
| `bandenrook.js`                  | Rook en zwarte sporen van de banden bij het driften, en stof in de berm                                                                 |
| `voorladen.js`                   | Zet tijdens het aftellen het dorp langs het parcours alvast op de videokaart, tegen schokjes                                            |
| `luchtrace.js`                   | Race door ringen met de helikopter, Chinook en F-35: parcoursen, tegenstanders en straftijd                                             |
| `racebaan.js`                    | De parcoursen over echte straten: vrije ruimte, snelste lijn en hoe hard het kan                                                        |
| `racebeeld.js`                   | Tegenstanders, startboog, bochtschilden, schansen en de vlammen van de turbo                                                            |
| `racescherm.js`                  | Vensters van de race: parcours kiezen, stand, uitslag en beste tijden                                                                   |
| `winkel.js`                      | Voertuigshop, aankoopbevestiging, missievoortgang en toegang tot voertuigen                                                             |
| `progressie.js`                  | Geld, missies en eigen voertuigen; de bedragen staan bovenaan                                                                           |
| `eigenaar.js`                    | Van wie is welk pand als je samen speelt, en wie het houdt als er twee tegelijk kopen, zonder pagina                                    |
| `bank.js`                        | De bank: lening, hypotheek, de termijn per speldag, verkoop door de bank en faillissement, zonder pagina                                |
| `bankscherm.js`                  | Het tabblad Bank in Munda, en de bode die elke speldag de termijn int                                                                   |
| `beurs.js`                       | De dorpsbeurs: verzonnen koersen uit de tijd, met wat er in het dorp gebeurt erbij, dividend en het rekenwerk, zonder pagina            |
| `beursnieuws.js`                 | Wat de beurs merkt: werk steunt een koers, brand en botsingen bij een bedrijf drukken hem; begrensd en gelijk in een kamer              |
| `beursscherm.js`                 | Het tabblad Beleggen in Munda: koersen, grafiek, kopen en verkopen, winst en dividend                                                   |
| `munda.js`                       | Het venster waarin je panden koopt, verbouwt en verkoopt                                                                                |
| `pand.js`                        | Welke panden te koop zijn, waar ze staan en wat je eraan kunt verbouwen                                                                 |
| `pandbeeld.js`                   | Je eigen panden in het dorp: het bord, nieuwe kleuren op het bestaande huis, zonnepanelen en planten                                    |
| `chinook.js`                     | De Chinook: vliegt als de helikopter maar zwaarder, met twee rotoren door elkaar                                                        |
| `parachute.js`                   | Springen uit de Chinook: vallen, zweven, sturen, remmen en landen                                                                       |
| `valscherm.js`                   | Het doek en de lijnen van de parachute, in code gemaakt                                                                                 |
| `voetbal.js`                     | Het voetbalveld op het plein van de Kingschool: doelen, bal, dribbelen, schieten, uit                                                   |
| `wedstrijd.js`                   | Regels, tegenstanders en keepers van een wedstrijd; weet niets van beeld of knoppen                                                     |
| `spelers.js`                     | De voetballers en het publiek in beeld, de camera langs de zijlijn en de herhaling                                                      |
| `kerk.js`                        | De Dorpskerk van binnen: waar je loopt, waar je tegenaan stoot, en de deur                                                              |
| `kerkbeeld.js`                   | Muren, gewelf, banken en orgel in beeld, met eigen licht (`Motor.zaal`)                                                                 |
| `zondag.js`                      | De week in het spel, het verloop van de kerkdienst en waar de collectezak is; geen beeld of geld                                        |
| `kerkgangers.js`                 | De gemeente met hoedjes, de dominee en de collectant in beeld                                                                           |
| `kerkdienst.js`                  | De dienst op zondag: gaan zitten, de tien geboden, het orgel, de collecte en de knoppen                                                 |
| `orgel.js`                       | Toetsen, registers en wijsjes van het orgel; weet niets van beeld of geluid                                                             |
| `orgelscherm.js`                 | Het klavier in beeld, met registers, voorspelen en meespelen                                                                            |
| `koffie.js`                      | Op de koffie: het verloop, de gastheer en de meubels; weet niets van beeld of geluid                                                    |
| `koffieplek.js`                  | Plek van het verzonnen koffiehuisje en de muren eromheen                                                                                |
| `koffiekamer.js`                 | De kamer, de meubels, het servies en het gebak als vormen                                                                               |
| `koffiebeeld.js`                 | De kamer in beeld met eigen licht, de gastheer en je eigen hand (`Motor.zaal`)                                                          |
| `koffiehuis.js`                  | Knoopt verhaal, beeld, geluid en knop aan elkaar                                                                                        |
| `schuur.js`                      | De groene schuur van binnen: waar je loopt, de koeien en wat je er doet; weet niets van beeld of geluid                                 |
| `stalwerk.js`                    | Mest scheppen, stro strooien, de drinkbak vullen en de koeien borstelen in de groene schuur: plekken, tijd en sterren                   |
| `kudde.js`                       | De koeien in de wei: weglopen voor je, bij elkaar blijven en de weg naar de melkstal; alleen rekenen                                    |
| `kalfjes.js`                     | De kalfjes in hun witte hokken: flessen vullen, drinken, tijd en sterren; alleen rekenen                                                |
| `koeienerfbeeld.js`              | Lopende koeien, kalfjes, hokken en de melkkar in beeld                                                                                  |
| `koeienerf.js`                   | Knoopt kudde, kalfjes, beeld, geluid en knop aan elkaar                                                                                 |
| `schuurvorm.js`                  | Spanten, voerhek, werkbank, hooi en de poes als vormen                                                                                  |
| `schuurbeeld.js`                 | De schuur in beeld: zon door de lichtplaten, stof, koeien en balen (`Motor.zaal`)                                                       |
| `schuurbezoek.js`                | In en uit lopen, de knop en het geluid van de schuur                                                                                    |
| `schuurhal.js`                   | De groene schuur in het dorp: waar je naar binnen rijdt, muren en dak voor de camera, en `Hallen` voor meer van zulke gebouwen          |
| `schuurhalbeeld.js`              | Dezelfde binnenkant, te zien door de open deur; zet de gevel open en legt de vloer vrij                                                 |
| `schuurgevel.js`                 | Knipt in het blok van de wereld de deuropening uit de voorgevel                                                                         |
| `grotestal.js`                   | De grote stal waar je doorheen rijdt: vloer, muren, dak voor de camera en schuifdeuren; weet niets van beeld                            |
| `grotestalbeeld.js`              | Haalt de dichte gevels uit de wereld en zet de open stal neer: deuren, gaas, lichtplaten, hooi en licht                                 |
| `grotestallicht.js`              | Hoeveel daglicht er binnen is, opgeteld voor de stand van de zon; weet niets van beeld                                                  |
| `grotestalvee.js`                | De koeien in de grote stal, die eten, opkijken en herkauwen                                                                             |
| `grotestalbezoek.js`             | In en uit rijden of lopen, het geluid en de uitleg van de grote stal; je blijft daar in de gewone wereld                                |
| `stal.js`                        | De melkstal: waar je loopt, elke koe op haar plek, schoonmaken, melken en wisselen; weet niets van beeld of geluid                      |
| `stalvorm.js`                    | De put, hekken, melkglazen, tank en het melkstel als vormen                                                                             |
| `stalbeeld.js`                   | De melkstal in beeld: lampen, lopende koeien, melk in het glas (`Motor.zaal`)                                                           |
| `stalbezoek.js`                  | In en uit lopen, de knop en het geluid van de melkstal                                                                                  |
| `slagerij.js`                    | De slagerij van 1906: waar je loopt, en van koelcel tot pallet worst of paté maken; weet niets van beeld of geluid                      |
| `slagerijvorm.js`                | Machines, koelcel, rookkast, vlees en verpakking als vormen                                                                             |
| `slagerijplaat.js`               | De schermen, etiketten en borden in de slagerij, getekend op een doek                                                                   |
| `slagerijvolk.js`                | De collega's en je eigen armen                                                                                                          |
| `slagerijbeeld.js`               | De slagerij in beeld: lampen, staal, draaiende machines en wat je draagt (`Motor.zaal`)                                                 |
| `slagerijbezoek.js`              | In en uit lopen, de knop, de meter, het loon en het geluid van de slagerij, en de gevel in het dorp                                     |
| `raadhuis.js`                    | Het oude raadhuis: waar je loopt, en elke stap van een bruiloft; weet niets van beeld of geluid                                         |
| `raadhuisvorm.js`                | De raadzaal als vormen: ramen, balken, stoelen, tafel, haard, kroonluchters                                                             |
| `raadhuismens.js`                | Veel mensen in een keer tekenen, elk met een eigen houding en eigen kleren                                                              |
| `raadhuisbeeld.js`               | De raadzaal in beeld: zon en kaarslicht, bruidspaar, gasten, confetti (`Motor.zaal`)                                                    |
| `raadhuisbezoek.js`              | In en uit lopen, de knop en het geluid van het raadhuis                                                                                 |
| `klas.js`                        | Een klaslokaal in de Kingschool: waar je loopt, de rekenles en wat je er doet; weet niets van beeld of geluid                           |
| `klasvorm.js`                    | Tafels, stoelen, kasten, aquarium en de rest van het lokaal als vormen                                                                  |
| `klasplaat.js`                   | Wat er op het digibord, de tekeningen en de wereldbol staat, getekend op een doek                                                       |
| `klasbeeld.js`                   | Het lokaal in beeld, met eigen licht (`Motor.zaal`)                                                                                     |
| `klasdeur.js`                    | De verzonnen deur aan het plein, met luifel en tegelpad                                                                                 |
| `klasbezoek.js`                  | In en uit lopen, de knop en het geluid van het lokaal                                                                                   |
| `sporthal.js`                    | De sporthal van De Vierstee: waar je loopt, de bal, de meter en de punten; weet niets van beeld of geluid                               |
| `sporthalvorm.js`                | Spanten, baskets, doelen, wandrekken en gymspullen als vormen                                                                           |
| `sporthalbeeld.js`               | De hal in beeld: lampen, lijnen op de vloer, ballen en het scorebord (`Motor.zaal`)                                                     |
| `sporthalbezoek.js`              | In en uit lopen, de knop, de meter en het geluid van de hal                                                                             |
| `tafelvoetbal.js`                | Tafelvoetbal: bal, stangen en de tegenstander; rekent alleen, weet niets van beeld                                                      |
| `kantine.js`                     | De kantine bij het voetbalveld: waar je loopt, waar je staat aan de tafel, en de bel                                                    |
| `kantinevorm.js`                 | Bar, tafeltjes, prijzenkast en de voetbaltafel als vormen, zonder clubnaam of reclame                                                   |
| `kantinebeeld.js`                | De kantine in beeld: lampen, zon door de ramen, uitzicht op het veld en de stangen (`Motor.zaal`)                                       |
| `kantinebezoek.js`               | In en uit lopen, schuiven en schieten, de stand en het geluid van de kantine                                                            |
| `brandweer.js`                   | De brandweerkazerne: waar je loopt, het alarm, elke druppel water en het vuur; weet niets van beeld of geluid                           |
| `brandweervorm.js`               | De hal, de brandweerwagen, het oefenhuis, de pakken en de straalpijp als vormen                                                         |
| `brandweerbeeld.js`              | De kazerne in beeld: vuur, zwaailichten, water, stoom en een natte vloer (`Motor.zaal`)                                                 |
| `brandweerbezoek.js`             | In en uit lopen, de knop en het geluid van de kazerne                                                                                   |
| `brandgroei.js`                  | Hoe een brand zich uitbreidt als niemand blust: met de wind mee, tot een grens; voor `blus.js` (gras en gebouwen) en `bosbrand.js`      |
| `blus.js`                        | Een brand in het dorp: waar, hoe het vuur groeit en overslaat op daken (`PAND`), het water van slang en Chinook, de sterren             |
| `blusding.js`                    | Wat er in brand staat, en de straalpijp, als vormen                                                                                     |
| `blusbeeld.js`                   | De brand in beeld: vlammen, rookpluim, slang, water en stoom                                                                            |
| `blusklus.js`                    | Branden blussen in het spel: melding, knop, sirene en beloning                                                                          |
| `vuurvel.js`                     | Vuur, rook, stoom en vallend water als vlakjes, voor de brand in het dorp en in het bos                                                 |
| `bosbrand.js`                    | Een bosbrand: plekken, plassen, hoe het vuur groeit en dooft, de sterren; weet niets van beeld of geluid                                |
| `waterzak.js`                    | De waterzak onder de Chinook: slingeren, vullen en lossen; alleen rekenen                                                               |
| `bezorgbeeld.js`                 | De pakjes, de groene ringen en de stapel in je armen                                                                                    |
| `rondvlucht.js`                  | Betaalde rondvluchten: de velden, de tochten met tekst en bron, hoe rustig je vliegt en wat het oplevert                                |
| `rondklus.js`                    | Betaalde rondvluchten in het spel: twee passagiers, hun deuren, de ringen, de route en betalen                                          |
| `rondheli.js`                    | De helikopter met achterdeuren die opengaan; hij blijft staan zolang er iemand instapt                                                  |
| `makers.js`                      | Startscherm: ranglijst van wie er meebouwt en de opdracht voor je AI-agent; de telling komt uit `dev/makers.mjs`                        |
| `verteller.js`                   | De gids van de rondvlucht: voorlezen met de stem van het apparaat en tekst in beeld, allebei uit te zetten                              |
| `taxi.js`                        | Taxiritten: de haltes langs de stoep, welke rit, hoe netjes je rijdt en wat het oplevert                                                |
| `taxiklus.js`                    | Taxiritten in het spel: de klant, de deur, de route op de kaart en betalen                                                              |
| `passagier.js`                   | Het poppetje dat loopt, instapt, achterin zit en weer uitstapt                                                                          |
| `taxiwagen.js`                   | Je eigen auto als vierdeurs taxi, met de deur rechtsachter die echt opengaat (`bouw/taxi.py`)                                           |
| `bezorger.js`                    | Pakjes bezorgen: de rondes, de deuren, wat een pakje oplevert en wat er bewaard blijft                                                  |
| `bezorgklus.js`                  | Pakjes bezorgen in het spel: ophalen, afgeven, het kaartje in beeld en de stippen op de kaart                                           |
| `drones.js`                      | Drones onderscheppen: golven, vliegen, doel zoeken, raketten, kanon, sterren; weet niets van beeld of geluid                            |
| `verdwaald.js`                   | Brand door een gemist schot van de F-35: waar, hoe vaak en de boete                                                                     |
| `droneklus.js`                   | De missie met de drones en vrij schieten: vuurknop, wapenkeuze, voorraad in de helm, kaartje, stippen en beloning                       |
| `bijladen.js`                    | Raketten, kogels en flares bijladen op het veld van Vliegtuigonderhoud; weet niets van beeld                                            |
| `dronebeeld.js`                  | De drones, de bewapening onder de F-35, lichtsporen en ontploffingen in beeld                                                           |
| `bosbeeld.js`                    | De bosbrand en de waterzak in beeld                                                                                                     |
| `bosklus.js`                     | Bosbranden blussen in het spel: missie, knop, watermeter, stippen op de kaart en beloning                                               |
| `bakker.js`                      | De bakkerij van binnen, alleen rekenen: deeg, vormen, bakken, planken en klanten                                                        |
| `bakkervorm.js`                  | De vormen van de winkel, de oven, de kneder en het brood                                                                                |
| `bakkerbeeld.js`                 | De bakkerij van binnen in beeld: licht, korst, damp, krijtbord en kassa                                                                 |
| `bakkerbezoek.js`                | In en uit de bakkerij lopen: knop, teksten, geluid en geld                                                                              |
| `bloemist.js`                    | De bloemenwinkel van binnen, alleen rekenen: bestellingen, emmers, snijden, binden, inpakken en klanten                                 |
| `bloemistvorm.js`                | De vormen van de winkel, zeven soorten bloemen, de potplanten, touw en papier                                                           |
| `bloemistbeeld.js`               | De bloemenwinkel van binnen in beeld: licht, doorschijnende bladen, het boeket, kaartjes en kassa                                       |
| `bloemistbezoek.js`              | In en uit de bloemenwinkel lopen: knop, teksten, geluid en geld                                                                         |
| `snackbar.js`                    | De snackbar van binnen, alleen rekenen: vriezer, frituur, vitrine, saus, bestellingen en klanten                                        |
| `snackbarvorm.js`                | De vormen van de zitjes, de toonbank, de frituur en het eten                                                                            |
| `snackbarbeeld.js`               | De snackbar van binnen in beeld: bruisend vet, friet die bruin wordt, damp, prijzenborden en kassa                                      |
| `snackbarbezoek.js`              | In en uit de snackbar lopen: knop, teksten, geluid en geld                                                                              |
| `ijssalon.js`                    | De ijssalon, alleen rekenen: bolletjes scheppen, softijs draaien, iets erop, en geven voor het smelt                                    |
| `ijsvorm.js`                     | De ijssalon als vormen: de vitrine met zes bakken ijs, de softijsmachine, hoorntjes, bakjes en bolletjes                                |
| `ijsbeeld.js`                    | De ijssalon in beeld: de schep die een bolletje haalt, softijs dat omhoog draait, en ijs dat smelt                                      |
| `ijsbezoek.js`                   | In en uit de ijssalon lopen: knop, teksten, geluid en geld                                                                              |
| `eetzaal.js`                     | Gedeeld door het eethuis en het pannenkoekenhuis, alleen rekenen: een gast die gaat zitten, eet, afrekent en een leeg bord laat staan   |
| `pannenkoek.js`                  | Het pannenkoekenhuis van binnen, alleen rekenen: beslag, bakken, gooien en vangen, stroop of suiker, en afrekenen                       |
| `panvorm.js`                     | Het pannenkoekenhuis van binnen als vormen: schouw, blauwe tegels, fornuis, en de pannenkoek met wat erin gaat                          |
| `panbeeld.js`                    | Het pannenkoekenhuis van binnen in beeld: haardvuur, tegelprentjes en een pannenkoek die bruin wordt en door de lucht gaat              |
| `panbezoek.js`                   | In en uit het pannenkoekenhuis lopen: knop, teksten, geluid en geld                                                                     |
| `drogist.js`                     | De drogist van binnen, alleen rekenen: vullen tot de streep, geur erin druppelen, roeren, inpakken en afrekenen                         |
| `drogistvorm.js`                 | De drogist van binnen als vormen: schappen, mengbank, geurflesjes, toonbank, en wat je maakt en inpakt                                  |
| `drogistbeeld.js`                | De drogist van binnen in beeld: glas met een inhoud die kleurt en mengt, etiketten en een cadeautje met een strik                       |
| `drogistbezoek.js`               | In en uit de drogist lopen: knop, teksten, geluid en geld                                                                               |
| `kledingwinkel.js`               | De kledingwinkel van binnen, alleen rekenen: kleren pakken, passen, de zoom naaien, vouwen en afrekenen                                 |
| `kledingvorm.js`                 | De vormen van de kleren, de rekken, de etalagepoppen, de paskamers en de naaimachine                                                    |
| `kledingbeeld.js`                | De kledingwinkel van binnen in beeld: stof, een klant die zich omkleedt, een echte spiegel en de naald                                  |
| `kledingbezoek.js`               | In en uit de kledingwinkel lopen: knop, teksten, geluid en geld                                                                         |
| `eethuis.js`                     | Het eethuis van binnen, alleen rekenen: deeg, saus, beleg, bakken op tijd, snijden, brengen en afrekenen                                |
| `eetvorm.js`                     | De vormen van de tafels, de werkbank, de steenoven, de pizza en het beleg                                                               |
| `eetbeeld.js`                    | Het eethuis van binnen in beeld: vuur, een pizza die bakt en opgegeten wordt, en de gast aan tafel                                      |
| `eetbezoek.js`                   | In en uit het eethuis lopen: knop, teksten, geluid en geld                                                                              |
| `slagerswinkel.js`               | De slagerswinkel van binnen, alleen rekenen: ham snijden, gehakt draaien, biefstuk afsnijden, wegen en inpakken                         |
| `slagersvorm.js`                 | De vormen van de vitrine, de toonbank, de werkbank met de machines, en het vlees                                                        |
| `slagersbeeld.js`                | De slagerswinkel van binnen in beeld: tegels, staal, vlees, de weegschaal en de poster                                                  |
| `slagersbezoek.js`               | In en uit de slagerswinkel lopen: knop, teksten, geluid en geld                                                                         |
| `boekwinkel.js`                  | De boekwinkel van binnen, alleen rekenen: zoeken, geven, inpakken als cadeau, afrekenen en de kast bijvullen                            |
| `boekvorm.js`                    | De vormen van de kasten vol boeken, de etalage, de tafel, de balie, het cadeaupapier en de strik                                        |
| `boekbeeld.js`                   | De boekwinkel van binnen in beeld: getekende kaften, ruggen, cadeaupapier en de kassa                                                   |
| `boekbezoek.js`                  | In en uit de boekwinkel lopen: knop, teksten, geluid en geld                                                                            |
| `kapper.js`                      | De kapper van binnen, alleen rekenen: verven, wassen, knippen, föhnen, vegen en afrekenen                                               |
| `kapperhaar.js`                  | Het haar van een klant als vorm, links, achter en rechts met een eigen lengte                                                           |
| `kappervorm.js`                  | De vormen van de stoelen, de spiegels, de wasbak, de kast, de balie en het gereedschap                                                  |
| `kapperbeeld.js`                 | De kapper van binnen in beeld: haar, verf, schuim, plukken op de vloer en spiegels die echt spiegelen                                   |
| `kapperbezoek.js`                | In en uit de kapper lopen: knop, teksten, geluid en geld                                                                                |
| `winkelbaas.js`                  | Wat elke winkel deelt waar jij achter de toonbank staat, alleen rekenen: de deur, de klant en welke knop er kan                         |
| `winkelbeeld.js`                 | Wat het beeld van elke winkel deelt: licht, de straat achter de ruit, de klant en de plaat met tekst                                    |
| `winkelbezoek.js`                | Wat elke winkel deelt bij in en uit lopen: deur, laden, meldingen en knop                                                               |
| `supermarkt.js`                  | De supermarkt van binnen, alleen rekenen: schappen, lijstje, wagentje, kassa en klanten                                                 |
| `supermarktvorm.js`              | De vormen van de schappen, de kassa's, het wagentje en elke soort verpakking                                                            |
| `supermarktbeeld.js`             | De supermarkt van binnen in beeld: licht, etiketten, borden, klanten en de band                                                         |
| `supermarktbezoek.js`            | In en uit de supermarkt lopen: knop, teksten, geluid en geld                                                                            |
| `wagenbouw.js`                   | De wagenbouw van binnen, alleen rekenen: de opdracht, wassen, bouten, kraan en verf                                                     |
| `wagenbouwvorm.js`               | De vormen van de hal, de kraan en het gereedschap                                                                                       |
| `wagenbouwbeeld.js`              | De wagenbouw van binnen in beeld: licht, vuil, verf, water en het bord                                                                  |
| `wagenbouwbezoek.js`             | In en uit de wagenbouw lopen: knop, teksten, geluid en geld                                                                             |
| `wagenbouwerf.js`                | De wagenbouw van buiten: gevel met roldeuren, en het terrein vol wagens                                                                 |
| `dorpswegerf.js`                 | Het erf van de witte boerderij aan de Dorpsweg, alleen rekenen: waar de machines en de boer staan                                       |
| `dorpswegbeeld.js`               | Dat erf in beeld, en de knop waarmee je werk aanneemt bij de boer                                                                       |
| `bakwagen.js`                    | De bakwagen die je zelf maakt: opbouw en kleur                                                                                          |
| `eigenwagens.js`                 | Welke wagen een ander in je kamer ziet: brandweer of jouw bakwagen                                                                      |
| `brandwagen.js`                  | De brandweerwagen waar je zelf mee rijdt: een uitvoering van de auto                                                                    |
| `maartenskerk.js`                | De Sint-Maartenskerk: waar je loopt, kaarsjes, lampion en de klok als slinger; weet niets van beeld of geluid                           |
| `maartenvorm.js`                 | De vijfhoek met kap, banken, altaar, kaarsenbak, klok en lampionnen als vormen                                                          |
| `maartenbeeld.js`                | De kerk in beeld: zon door gekleurd glas, lichtbundels, kaarslicht en avond (`Motor.zaal`)                                              |
| `maartenbezoek.js`               | In en uit lopen, de knop en het geluid van de kerk                                                                                      |
| `opendeur.js`                    | De deuren van alle gebouwen waar je in kunt: gaan vanzelf open, en rekenen uit wat je erdoor ziet. Nieuwe ingang = regel in `DEUREN`    |
| `maartendeur.js`                 | De nis met luifel om de eiken deuren                                                                                                    |
| `grapjes.js`                     | Het rekenwerk van een paar geheime grapjes; zoek je ze liever zelf, lees dit bestand dan niet                                           |
| `grapbeeld.js`                   | Wat daarvan in beeld komt                                                                                                               |
| `grapbezoek.js`                  | Knoopt die grapjes aan knop, geluid en beeld                                                                                            |
| `camera.js`                      | De camerastanden per voertuig (`STANDEN`) en wat de muis daarin doet                                                                    |
| `voertuig.js`, `klokken.js`      | Lak, glas, leer en lampen; wijzers en navigatiescherm                                                                                   |
| `verkeer.js`, `weg.js`           | Auto's en fietsers op de Dorpsweg, en de lijnen waarover ze rijden                                                                      |
| `wegennet.js`                    | Straatnamen, kruispunten en routes buiten het dorp, zonder beeld                                                                        |
| `buitenverkeer.js`               | Auto's en fietsers buiten het dorp, altijd bij jou in de buurt                                                                          |
| `inbeeld.js`                     | Zegt of iets in beeld valt, zodat wat beweegt achter je rug niet getekend wordt                                                         |
| `wandelaars.js`                  | Mensen op straat: waar ze lopen, oversteken en voor je opzij gaan; weet niets van beeld                                                 |
| `wandelbeeld.js`                 | De wandelaars en hun honden in beeld, elk lichaamsdeel in een tekenopdracht                                                             |
| `strepen.js`                     | Witte strepen op de wegen en rode fietspaden buiten het dorp                                                                            |
| `rotonde.js`                     | Verkeer op de Tolakkerweg: routes over de rotonde, voorrang en stoppen voor het zebrapad                                                |
| `fietspad.js`                    | Route van de fietsers over het fietspad bij de rotonde, en of de oversteek vrij is                                                      |
| `boer.js`                        | De trekkers waar je zelf mee rijdt, een oude en een grote; `VORMEN` zegt welke er zijn                                                  |
| `vierwieler.js`                  | De trekker met vier even grote wielen en vierwielbesturing                                                                              |
| `kuilplaat.js`                   | De kuilplaat waar je maïs en gras lost en aanrijdt                                                                                      |
| `kuilbeeld.js`                   | Dezelfde kuilplaat in beeld                                                                                                             |
| `land.js`                        | Weiland van de boerderij: hoog, gemaaid of op rijen; weet niets van beeld                                                               |
| `landbeeld.js`                   | De grond en de rijen hooi van dat weiland; de sprieten tekent `groen.js`                                                                |
| `dorpswegje.js`                  | Twee oude stuwtjes in de sloot en zes leilinden langs de Dorpsweg                                                                       |
| `maaier.js`, `snippers.js`       | De frontmaaier en de zijmaaier aan je trekker: uitklappen, zakken, maaien; en het gras dat wegvliegt                                    |
| `maaiklus.js`                    | Maaien op het scherm: knop, uitleg, teller en kaart; `balenklus.js` verdeelt de toetsen                                                 |
| `hark.js`, `harkklus.js`         | De dubbele cirkelhark, op dezelfde manier: veegt gemaaid gras op een rij                                                                |
| `pers.js`, `persklus.js`         | De balenpers, op dezelfde manier: raapt de rij op en laat er ronde balen uit rollen, die balen.js overneemt                             |
| `kipper.js`, `kipklus.js`        | De kipper, op dezelfde manier: bak omhoog, klep open en een hoop gras op de grond                                                       |
| `giertank.js`                    | De giertank met zodenbemester achter je trekker: uitklappen, zakken en de mest de grond in                                              |
| `gierklus.js`                    | Vullen en bemesten op het scherm, op dezelfde manier als `maaiklus.js`                                                                  |
| `gierland.js`                    | Het perceel van de giertank, het vulpunt en wanneer je mag bemesten; weet niets van beeld                                               |
| `gierbeeld.js`                   | De sleuven in het gras, de standpijp en de zuigslang in beeld                                                                           |
| `opraapwagen.js`                 | De opraapwagen achter je trekker: rijen gras oprapen, en lossen op de kuilplaat                                                         |
| `raapklus.js`                    | De opraapwagen op het scherm, op dezelfde manier als `maaiklus.js`                                                                      |
| `voorlader.js`                   | De voorlader op je trekker: armen, een baal aanprikken, neerleggen en stapelen                                                          |
| `laadklus.js`                    | De voorlader op het scherm, op dezelfde manier als `maaiklus.js`                                                                        |
| `gelekipper.js`                  | De grote gele silagekipper op twee assen, met een klep die omhoog zwaait; de maïsmissie gebruikt hem                                    |
| `hakselaar.js`                   | De maïshakselaar met alles wat eraan beweegt; maiswerk.js rijdt hem over de akker                                                       |
| `oogster.js`                     | Zelf rijden met de hakselaar: rijgedrag, botsen en sturen met de achterwielen                                                           |
| `bekken.js`                      | De maïsbek en de grasbek: welke er aan de hakselaar hangt                                                                               |
| `bijrijder.js`                   | Het personeelslid op de trekker als jij hakselt: naast je rijden, naar de kuilplaat, lossen en terug                                    |
| `dubins.js`                      | De kortste weg vooruit tussen twee plekken voor iets met een draaicirkel; zonder beeld                                                  |
| `maisbeeld.js`                   | De maïsakker in beeld: planten, stoppels, aarde, de kuilplaat en het haksel dat overvliegt                                              |
| `maisstuk.js`                    | Verdeelt een groot maïsland in stukken: buiten beeld niets, ver weg minder rijen                                                        |
| `maisplek.js`                    | Waar de maïsakker, de laadplek en de kuilplaat liggen                                                                                   |
| `maisveld.js`                    | Welke maïs er nog staat en de weg van de hakselaar over het land, baan na baan; zonder beeld                                            |
| `maiswerk.js`                    | De hakselaar aan het werk: hakselen naast de kipper, blijven staan en keren op de kopakker                                              |
| `erf.js`, `erfklus.js`           | Het erf: de vaste plek van elke machine, kiezen welke erachter komt, en de tellers                                                      |
| `erfvloer.js`                    | De betonplaten van het erf; er groeien daar geen gras en struiken                                                                       |
| `mengwagen.js`                   | De mengwagen: snijbord, vijzel, schuiven en waar het voer eruit komt                                                                    |
| `voer*.js`                       | Koeien voeren: plek, rekenen, beeld, en de klus met knop, teller en uitleg                                                              |
| `akker*.js`                      | De akker: ploegen, eggen, zaaien, groeien en bewaren, het beeld, de plek en de klus                                                     |
| `ploegtuig.js`                   | Ploeg, rotorkopeg en zaaier in de hef van de trekker                                                                                    |
| `knopzin.js`                     | De namen op de ronde knoppen op een telefoon, en "Tik op Maaien" of "Maaien: druk op E" in een zin                                      |
| `aanhaak.js`                     | Een klus met een eigen machine laten meedoen met de toetsen van balenklus.js                                                            |
| `loon*.js`                       | Loonwerk: klussen van andere boeren, met sterren en een tarief                                                                          |
| `kar.js`                         | Een kar achter je trekker: loopt mee om de haak, botst en laat zich achteruit sturen                                                    |
| `balen.js`                       | Balen in het land en op het erf: laden, vervoeren, kiepen, rollen en wegduwen                                                           |
| `balenwagen.js`                  | De balenwagen: kiepvloer, hek, steunpoten en waar de kraan bij kan                                                                      |
| `kraan.js`                       | Het rekenwerk van de kraan: hoe staan giek en arm, en hoe komt hij daar                                                                 |
| `baalbeeld.js`                   | Hoe de balen eruitzien, met hun schaduw                                                                                                 |
| `hooi.js`                        | Het beeld en de kleur van hooi en stro, voor de balen en de grote stal                                                                  |
| `balenklus.js`                   | Balen halen op het scherm: knoppen, toetsen, teller, uitleg en stippen op de kaart                                                      |
| `baalplek.js`                    | De twaalf boerderijen waar je balen inlevert, wat ligt er op de vloer en wat levert het op; weet niets van beeld                        |
| `baalplekbeeld.js`               | De betonvloer, de stapelblokken en het bord bij die boerderijen                                                                         |
| `trekker.js`                     | Trekker met kipper: scharnieren om de trekhaak, wielen, bestuurder en zwaailamp                                                         |
| `snelweg.js`                     | Verkeer op de A27, dat remt voor wie er rijdt, en het geluidsscherm                                                                     |
| `snelwegverkeer.js`              | Rijgedrag op de A27: afstand houden, inhalen en afslaan; weet niets van beeld                                                           |
| `rijdek.js`                      | De A27 met afslagen: hoogte, vangrails en waar je rijdt; vraag altijd met je hoogte erbij                                               |
| `rijdekbeeld.js`                 | Tekent wegdek, dijken, viaducten, vangrails, masten en borden van de A27                                                                |
| `trein.js`                       | Treinen en de overwegen: Dorpsweg, Hollandsche Rading en Groenekan                                                                      |
| `halte.js`                       | De stoptrein stopt bij het station: remmen, deuren, reizigers erin en eruit; geen beeld                                                 |
| `coupe.js`                       | Het rijtuig van binnen: banken, ramen, deuren en zon door het raam                                                                      |
| `reizigers.js`                   | De andere reizigers in het rijtuig                                                                                                      |
| `reisbezoek.js`                  | Meerijden als reiziger: instappen, van kant wisselen, overstappen en uitstappen                                                         |
| `spoorlijn.js`                   | De spoorlijn over Bilthoven: doet hetzelfde als `trein.js`, met eigen wegen en een eigen station                                        |
| `tunnels.js`                     | De drie tunnels onder het spoor in Bilthoven, alleen rekenen: hoe diep, waar een muur staat en waar een brug ligt                       |
| `tunnelbeeld.js`                 | Die tunnels in beeld: weg, keermuren, brugdekken, hekken en lampen; de opening in de grond maakt `omgeving.js`                          |
| `erven.js`                       | Auto's bij de huizen van de andere dorpen en de heggen van Hollandsche Rading, neergezet als je in de buurt komt                        |
| `eilandperron.js`                | Station Bilthoven: een perron tussen de sporen, met dak                                                                                 |
| `spoorpalen.js`                  | Stalen palen en draden van de bovenleiding over Bilthoven                                                                               |
| `perron.js`                      | Station Hollandsche Rading: perrons, schuilhok, borden en wie er staat te wachten                                                       |
| `machinist.js`                   | Zelf de trein rijden: hendel, dienstregeling en sterren; geen beeld                                                                     |
| `cabine.js`                      | De cabine van binnen, met het scherm op het dashboard                                                                                   |
| `machinistbezoek.js`             | Instappen, besturen, vensters en uitstappen; telt in `app.js` mee als een gebouw waar je in zit                                         |
| `bovenleiding.js`                | De betonnen spitsbogen over het spoor, met draagkabel, rijdraad en hangers                                                              |
| `vogels.js`                      | Kauwen, buizerds, ganzen en eenden                                                                                                      |
| `leven.js`                       | Zet verkeer en dieren aan en uit, weet waar je op loopt en wat er waar te horen is                                                      |
| `geluid.js`                      | Alle geluid, gemaakt met WebAudio                                                                                                       |
| `motorklank.js`                  | Het geluid van je eigen auto, motorfiets of vrachtwagen: motor, starten, schakelen, turbo en banden                                     |
| `andermotor.js`                  | Het geluid van tegenstanders en andere spelers: motoren, rotoren, toeters en de toon als ze langskomen                                  |
| `rondleiding.js`                 | Acht plekken met tekst en bron, te voet of als rondvlucht                                                                               |
| `trailer.js`                     | De film op het startscherm: scènes, camera, auto op de laan en opnemen als video                                                        |
| `foto.js`, `meting.js`           | Fotostand en de knop Meet de snelheid                                                                                                   |
| `snoei.js`                       | Slaat bij het tekenen over wat verborgen is, zodat daar geen rekenwerk in gaat zitten                                                   |
| `soepel.js`                      | Rekenwerk achter de automatische beeldkwaliteit, en wat je computer de vorige keer aankon                                               |
| `rustig.js`                      | Laden zonder hikjes: grote platen in stroken naar de videokaart, nieuwe shaders op de achtergrond                                       |
| `liggend.js`                     | Op de telefoon liggend spelen: volledig scherm en de draaiaanwijzing                                                                    |
| `pad.js`                         | Spelcontroller                                                                                                                          |
| `taal.js`, `engels.js`           | Vertalen, en de Engelse zinnen                                                                                                          |
| `laad.js`                        | Laden en uitpakken in workers                                                                                                           |

**De wereld (`bouw/`)**, in volgorde van gebruik

| Bestand                              | Doet                                                                                                                                     |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `grond.py`, `basis.py`               | Open data inlezen, wegen en terrein indelen                                                                                              |
| `gebouw.py`, `gevel.py`              | Daken en muren uit 3D BAG, basisfuncties voor ramen, deuren en kisten                                                                    |
| `recept.py`, `recept_rij.py`         | Gevelfuncties: hoe een type huis eruitziet; de tweede is voor rijen en twee-onder-een-kappers                                            |
| `tabel_straten.py`                   | Per straat en bouwjaar: welke gevelfunctie, steen, dak, kozijnen                                                                         |
| `tabel_dorpsweg.py`                  | Een regel per los huis, vooral langs de Dorpsweg. De opties staan bovenin het bestand                                                    |
| `stijl.py`                           | Zoekt bij elk huis de regel uit die tabellen, en zet steen en verf op de goede donkerte                                                  |
| `vormen.py`                          | Panden waarvan de vorm in de open data niet klopt, met hun eigen dakvlakken                                                              |
| `kapel.py`                           | Zet scheve dakkapellen uit de open data recht                                                                                            |
| `boog.py`                            | Huizen met een ronde kap en een spitse booggevel, rond de Prinses Amalialaan                                                             |
| `blokken.py`, `bedrijf.py`           | Appartementen en de brandweerkazerne; de hallen aan de Industrieweg                                                                      |
| `los.py`, `bijzonder.py`             | Kerken, scholen, winkelcentrum, boerderijen                                                                                              |
| `winkel.py`                          | Winkelpuien met zonwering en stoep, en welke kamer er achter het glas zit                                                                |
| `boerderij.py`                       | De vier grote rieten boerderijen: een tabel met elk raam, anker en luik op maat                                                          |
| `riet.py`                            | Rieten daken als dikke, ronde kap, met een gesneden rand en vorsten op de nok                                                            |
| `kerkmaat.py`, `kerk.py`             | De Dorpskerk: maten en dakvlakken; toren, spits, ramen, goten en topgevels                                                               |
| `leien.py`                           | De leien op die kerk, als eigen plaatje `lagen_x.webp`                                                                                   |
| `groot.py`, `tabel_groot.py`         | Hallen, stallen, scholen, woongebouwen en rijen; de tabel zegt welk pand wat is                                                          |
| `huis.py`                            | Schrijft muren, daken, goten, dakkapellen en schoorstenen weg                                                                            |
| `hoogte.py`                          | Echte plek en hoogte van bomen uit de open hoogtekaart (AHN)                                                                             |
| `schoorsteen.py`                     | Waar de schoorstenen echt staan, uit dezelfde hoogtekaart                                                                                |
| `wegfoto.py`                         | Echte kleur van straten en stoepen uit de open luchtfoto                                                                                 |
| `erffoto.py`                         | Wat er op elk erf ligt: opritten, gras, borders en planten, uit luchtfoto, infrarood en AHN                                              |
| `luchtfoto.py`, `boomfoto.py`        | De open luchtfoto ophalen, en daaruit welke bomen altijd groen zijn                                                                      |
| `bloesem.py`                         | Welke bomen bloeien of rood blad hebben, met de hand van de luchtfoto                                                                    |
| `werf.py`                            | Het opslagterrein langs het spoor, het zand ernaast en een pad van betonplaten                                                           |
| `zuidrand.py`                        | De vijver, de paardenbak en de longeerbak aan de zuidrand, met de hand van de luchtfoto                                                  |
| `steenhuis.py`                       | De gevels van het stenen huis tegenover het Maertensplein: erker, carportkant, tuinkant                                                  |
| `voortuin.py`                        | Tuinen die met de hand zijn ingetekend, naar luchtfoto en zicht vanaf de straat                                                          |
| `nagekeken.py`                       | Gebouwen die in de open data ontbreken of de verkeerde vorm hebben: schuurtjes, aanbouwen, silo                                          |
| `anders.py`                          | Wat er sinds de open data veranderd is: gesloopte panden, zwembaden, lege plekken                                                        |
| `platdak.py`                         | Zonnepanelen en lichtkoepels op platte daken                                                                                             |
| `dakfoto.py`                         | Echte dakkleur en zonnepanelen uit de open luchtfoto, naar `bronnen/daken.json`                                                          |
| `schuurdak.py`                       | Kleur, lichtstraten, lichtplaten en zonnepanelen op schuren en loodsen, uit de open luchtfoto                                            |
| `afwerking.py`                       | Metselwerk boven ramen, regenpijpen, luifels en lampen bij gewone huizen                                                                 |
| `bodem.py`, `tuin.py`, `ding.py`     | Straten en water, tuinen en heggen, bomen en straatmeubilair                                                                             |
| `straatwerk.py`                      | Goten, straatkolken en putdeksels, alleen dichtbij te zien                                                                               |
| `schoolplein.py`                     | Het verdiepte plein van de Kingschool: traptreden en drie groene schuurtjes                                                              |
| `sportpark.py`                       | Tennis, padel, korfbal en voetbal met lijnen, netten, doelen, hekken en lichtmasten                                                      |
| `volkstuin.py`                       | De volkstuinen langs het Oostveensepad en de begraafplaats                                                                               |
| `stelsel.py`                         | Hulpje voor een terrein dat scheef op het noorden ligt                                                                                   |
| `snelweg.py`                         | De A27: hoogte van de weg, vangrails, lichtmasten, portaal en het begroeide scherm                                                       |
| `tolweg.py`                          | De Tolakkerweg: strepen, zebra's, haaientanden en de wegwijzer op de rotonde                                                             |
| `uitbreiden.py`                      | Een extra strook open data ophalen, als het dorp groter moet                                                                             |
| `kaart.py`, `licht.c`                | Licht- en schaduwkaart, botsingskaart, minikaart                                                                                         |
| `model.py`, `plekken.py`, `inpak.py` | Losse modellen, startplekken, alles klaarzetten in `public/data`                                                                         |
| `straatding.py`                      | Fietsenrekken, banken, bushokjes en speeltoestellen; `model.py` neemt ze mee                                                             |
| `koe.py`                             | De koeien, uit afstandsvelden; `model.py` neemt ze mee                                                                                   |
| `dakhoogte.py`, `wegen.py`           | Hoogte van daken en heggen voor het vliegen, rijlijnen voor het verkeer                                                                  |
| `spoor.py`                           | Rijlijnen voor de treinen, de echte plek van elk portaal, bomen van het spoor halen                                                      |
| `bakens.py`                          | Plek van hoogspanningsmasten, zendmasten en de Domtoren                                                                                  |
| `klank.py`                           | Soort ondergrond per meter en plekken met een eigen geluid                                                                               |
| `omgeving.py`                        | Kleur en bomen buiten het dorp, uit de open luchtfoto                                                                                    |
| `buiten.py`                          | Huizen, wegen, sloten en schaduwen buiten het dorp, uit TOP10NL en 3D BAG                                                                |
| `wegsoort.py`                        | Ligging en materiaal van elke weg en elk pad buiten het dorp, uit de BGT; voor `buiten.py`                                               |
| `erfland.py`                         | Wat er in tuinen buiten het dorp ligt (luchtfoto), en waar bos, heide en akkers zijn                                                     |
| `naald.py`                           | Welke bomen in het naaldbos een den of spar zijn; na `omgeving.py` en `noord.py`                                                         |
| `buitennamen.py`                     | Straatnaamborden en komborden buiten het dorp: eerst `buiten.py`, dan `model.py`                                                         |
| `a27.py`                             | De A27 van Utrecht tot Hilversum met afslagen en hoogte, uit NWB, TOP10NL en AHN                                                         |
| `gemeentebron.py`                    | Grenzen, kaartlagen en dakvormen voor De Bilt en Bilthoven, in werk/gemeente                                                             |
| `erven.py`                           | Auto's op opritten en in de berm van de andere dorpen: als laatste, na `buiten.py`, `noord.py`, `bilt.py` en `kernen.py`                 |
| `biltstraat.py`                      | De straten van De Bilt en Bilthoven uit de BGT: bestrating, parkeervakken, lantaarns, borden; `erven.py` zet ze neer                     |
| `bilthuizen.py`                      | De panden van De Bilt en Bilthoven uit 3D BAG, na `bilt.py`; daarna `erven.py` en `biltwegen.py`                                         |
| `bilttuin.py`                        | Heggen en schuttingen op de erfgrenzen van De Bilt en Bilthoven, en de paden, opritten en terrassen in de tuinen; `erven.py` zet ze neer |
| `biltwegen.py`                       | Het wegennet van De Bilt en Bilthoven voor het verkeer, aangesloten op dat van de andere dorpen                                          |
| `radingheg.py`                       | Heggen van Hollandsche Rading van de luchtfoto, voor `erven.py`                                                                          |
| `grondkaart.py`                      | Leest terug wat er op de grond ligt uit de gebouwde bestanden                                                                            |
| `spoorlijn.py`                       | De spoorlijn over Bilthoven van ProRail, en het land daar vrij maken: na `bilt.py`                                                       |
| `tunnels.py`                         | De tunnels in Bilthoven, opgemeten uit de hoogtekaart van Nederland: na `spoorlijn.py`                                                   |
| `bilt.py`, `winkelstraat.py`         | Na gemeentebron.py. Bouwt terrein, gebouwen, winkelstraten en de kaart in public/data/bilt                                               |
| `kernen.py`                          | Bouwt de drie andere dorpen: `huizen`, `land` en `plaats`, naar `public/data/kern`; zie onder                                            |
| `kernbron.py`, `kernfoto.py`         | De open data en de luchtfoto van die dorpen; wat bij welk dorp hoort                                                                     |
| `tabel_kernen.py`                    | Per straat en per los huis hoe de gevel eruitziet, zoals gezien langs de weg                                                             |
| `kernstijl.py`, `kernvorm.py`        | Welke gevel een huis krijgt dat niet in die tabel staat, en welk pand een schuur of stal is                                              |
| `kernbouw.py`                        | Kerken, molens, forten, bunkers en bruggetjes daar, en waar leilinden en vlaggenmasten staan                                             |
| `kernland.py`                        | Het land daar per vak: grond, sloten, bomen, hekken, borden, wegen, botsen en de kaart                                                   |
| `kerntuin.py`, `parkeren.py`         | Heggen, afgelezen van de luchtfoto; geparkeerde auto's op de parkeervakken                                                               |
| `kernnaad.py`                        | Trekt het groen gelijk waar dat land tegen het oude aan ligt                                                                             |
| `a27zuid.py`                         | De A27 langs Groenekan, na `a27.py`; `spoor.py zuid` doet dat met de spoorlijn                                                           |
| `naamborden.py`                      | Het plaatje met alle straatnamen en komborden, voor alle lijsten samen                                                                   |
| `noord.py`                           | Het land tot Hilversum: grond, bos, huizen, wegen en kaart: na `a27.py` en `spoor.py`                                                    |
| `wegwijzers.py`                      | Wegwijzers met richting en afstand: na `buiten.py` en `noord.py`, voor `model.py`                                                        |
| `buitendingen.py`                    | Lantaarns, borden, paaltjes en heggen buiten het dorp, uit de BGT en TOP10NL                                                             |
| `landhuis.py`                        | Zet de landhuizen, het koetshuis en hun tuin in `landhuis.bin`: na `buiten.py`                                                           |
| `slagerij.py`                        | De gevel van 1906 aan de Industrieweg 40: pui, ramen, laaddeur en spullen op de stoep                                                    |
| `eyckenstein.py`, `rustenhoven.py`   | De vorm van die huizen, met alle maten                                                                                                   |
| `landgoed.py`                        | De lanen, het gras, de heggen en de bomen daar; voor `tuin.py`, `wegsoort.py` en `buiten.py`                                             |
| `bouwstenen.py`                      | Gereedschap om een gebouw helemaal uit te tekenen: lijsten, zuilen, luiken, ramen met diepte                                             |
| `sportwagen.py`, `helikopter.py`     | De auto en de helikopter, uit afstandsvelden (`vorm.py`, `vorm.c`, `voertuig.py`)                                                        |
| `vrachtwagen.py`, `motorfiets.py`    | De vrachtwagen met cabine en koelbak, en de motorfiets met losse voorvork en rijder                                                      |
| `leven.py`                           | Fietsers en eenden, op dezelfde manier                                                                                                   |
| `mensen.py`                          | Wandelaars en een hond, in losse delen; ook scikit-image nodig                                                                           |
| `spullen.py`                         | Wat je bij de kapper en de kledingwinkel koopt: een staart, krullen, zonnebril, rugzak en hardloopschoenen; na `mensen.py`               |
| `lopen.py`                           | Het net van stoepen en oversteken voor de wandelaars: na `kaart.py`                                                                      |
| `trekker.py`                         | De trekker en de kipper                                                                                                                  |
| `grotetrekker.py`                    | Wat alle grote trekkers delen: onderstel, trekhaak, stoel en stuur                                                                       |
| `opraapwagen.py`                     | De opraapwagen op twee assen                                                                                                             |
| `giertank.py`                        | De giertank met zodenbemester en het vulpunt                                                                                             |
| `voorlader.py`                       | De voorlader met balenklem, voor beide trekkers                                                                                          |
| `gelekipper.py`                      | De grote gele silagekipper op twee assen                                                                                                 |
| `hakselaar.py`                       | De zelfrijdende maïshakselaar                                                                                                            |
| `mengwagen.py`                       | De mengwagen om koeien te voeren                                                                                                         |
| `ploeg.py`                           | De wentelploeg, de rotorkopeg en de maïszaaier                                                                                           |
| `gladvorm.py`                        | Gladde plaat uit een formule, zonder bobbels in de weerspiegeling                                                                        |
| `trekkerwiel.py`                     | Trekkerwiel met diep profiel, een bolle wang en een velg met bouten                                                                      |
| `kleinetrekker.py`                   | De kleine trekker waar je zelf in rijdt; die van het verkeer staat in `trekker.py`                                                       |
| `trekkervormen.py`                   | De grote trekker, de Akkerpro en de Ultra: kap, neus, cabine en dak                                                                      |
| `vierwieler.py`                      | De zware trekker met vier even grote wielen                                                                                              |
| `bakwagen.py`                        | De bakwagen met drie opbouwen: gesloten bak, zandkipper en open laadbak                                                                  |
| `brandwagen.py`                      | De brandweerwagen waar je zelf mee rijdt                                                                                                 |
| `balen.py`                           | De balenwagen met kraan, de textuur van hooi en waar de balen liggen                                                                     |
| `grotestal.py`                       | De grote stal waar je doorheen rijdt: gevels, spanten, boxen, hooi en het licht binnen                                                   |
| `maaier.py`                          | De front- en zijmaaier                                                                                                                   |
| `hark.py`                            | De dubbele cirkelhark                                                                                                                    |
| `pers.py`                            | De balenpers                                                                                                                             |
| `fiets.py`                           | Je eigen fiets en de berijder met losse armen                                                                                            |
| `f35.py`                             | De F-35                                                                                                                                  |
| `chinook.py`                         | De Chinook                                                                                                                               |
| `voetbal.py`                         | Het voetbalveld, de bal, de voetballers en het publiek                                                                                   |
| `d1.py`, `deel1/`                    | Het eerste stuk Dorpsweg, omgezet uit de Blender-scene                                                                                   |
| `wittegevel.py`                      | De voorgevel van de witte boerderij daarin: deur links en vijf ramen                                                                     |
| `blender/`                           | Alleen nodig voor nieuwe texturen, planten of auto's                                                                                     |

## Coördinaten

- Python: meters, `x` = oost, `y` = noord. Het nulpunt is RD 141150, 463360 en ligt op de Dorpsweg.
- three.js: `X` = oost, `Y` = omhoog, `Z` = min noord.
- Het dorp loopt van x -1378 tot 670 en van y -920 tot 360. De gemeente loopt van x -6154 tot 3146 en van y -8163 tot 5117.
- Kijkrichting in de hulpmiddelen: graden, 0 = noord, 90 = oost.
- De oorspronkelijke lichtkaarten horen bij 16 uur (azimut 246 en hoogte 22,5 graden). Als de zon draait vervaagt het
  aandeel van die vaste schaduwen. De schaduwkaart dichtbij volgt de zon. Houd de basisplaatjes van verre bomen op 16 uur.

## De wereld opnieuw bouwen

Alleen nodig als je iets in `bouw/` wijzigt. Linux of WSL, Python 3.11 of nieuwer.

```
sudo apt install gcc libcairo2
pip install -r bouw/requirements.txt
python bouw/wereld.py snel             # 2 minuten, houdt het bestaande licht
python bouw/wereld.py                  # 5 tot 8 minuten, rekent licht en schaduw opnieuw uit
```

De auto, de helikopter, de fietsers en het land buiten het dorp horen daar niet bij. Die maak je alleen opnieuw als je
ze verandert: `python bouw/sportwagen.py`, `python bouw/bakwagen.py`, `python bouw/helikopter.py`, `python bouw/leven.py`, `python bouw/trekker.py`, `python bouw/trekkervormen.py`, `python bouw/kleinetrekker.py`, `python bouw/f35.py`, `python bouw/gelekipper.py`, `python bouw/giertank.py`, `python bouw/opraapwagen.py`, `python bouw/voorlader.py`, `python bouw/vrachtwagen.py`, `python bouw/motorfiets.py`, `python bouw/hakselaar.py`, `python bouw/mengwagen.py`, `python bouw/ploeg.py`, `python bouw/vierwieler.py`, `python bouw/brandwagen.py`,
`python bouw/chinook.py`, `python bouw/fiets.py`, `python bouw/voetbal.py`, `python bouw/balen.py`, `python bouw/grotestal.py`, `python bouw/omgeving.py`, `python bouw/leien.py`, `python bouw/landhuis.py`, `python bouw/slagerij.py`.

`python bouw/dakfoto.py` leest de daken opnieuw uit de luchtfoto. Dat is alleen nodig als er een nieuwe luchtfoto is.
Panelen op donkere daken ziet hij niet. Die zijn met de hand van de luchtfoto gehaald en staan in `bronnen/zonnepanelen.json`,
per pand als `[x, y, ligt]`: het midden van elk paneel, en of het op zijn kant ligt.
Voor schuren en loodsen doet `python bouw/schuurdak.py` dat, en `python bouw/omgeving.py land` maakt de kleur van de weilanden.
De tuinen en opritten leest `python bouw/erffoto.py`; zet bij een nieuwe foto dan ook het jaar bovenin dat bestand goed.

Gebruik `snel` zolang gebouwen op hun plek blijven. Reken het licht opnieuw uit als gebouwen, bomen of hoge heggen
erbij komen of verdwijnen.

De andere dorpen staan los van `wereld.py`. `python bouw/kernen.py huizen westbroek` bouwt de huizen van een dorp (een minuut), en
`python bouw/kernen.py land` het land (acht minuten, met de luchtfoto in `werk/kernen`, zie `kernfoto.py`). Daarna altijd
`python bouw/naamborden.py`. Verandert er iets in een paar vakken, dan doet `python bouw/kernland.py 3_5 3_6` alleen die. Bouw je
`buiten.bin` of `noord.bin` opnieuw, draai dan ook `python bouw/kernen.py plaats`: dat haalt de eenvoudige huizen van Hollandsche
Rading eruit, want daar staan nu betere.

Een huis aanpassen gaat zo:

1. `python test/wat.py -676,-609` laat zien welke panden daar staan, met hun nummer en gevelmaten.
2. Pas de regel aan in `tabel_straten.py` of `tabel_dorpsweg.py`, of voeg er een toe.
3. `python bouw/wereld.py snel`
4. `npm run beeld -- werk/a.jpg "x,y,kijkrichting,hoogtehoek"` en kijk of het klopt.

## Testen

- `test/kijkpunten.json` bevat 105 vaste kijkpunten. `python test/naast.py s5 d12` legt een render naast je eigen foto uit
  `referentie/`.
- `test/straatplekken.json` bevat nog 431 plekken langs de straten waar de huizen met het straatbeeld zijn vergeleken, in
  dezelfde opmaak. Een plek als plaatje: `npm run beeld -- werk/a.jpg "x,y,kijk,op"`.
- `python test/gevels.py` geeft een lijst van huizen met een kale of vreemde voorkant.
- `node test/taal.mjs` meldt zinnen zonder Engelse vertaling. Nieuwe tekst in de code gaat door `t('...')`, de vertaling
  komt in `src/engels.js`.
- `node test/bilt.mjs` controleert de grenzen, aansluitingen, gebouwen en rijbanen. Met `kaart` erachter springt de
  speler via de grote kaart naar de Hessenweg en de Julianalaan.
- `node test/kernen.mjs` kijkt of het land van Westbroek en Groenekan binnen de gemeente ligt, zonder kier op het oude land aansluit en
  of er niets op de weg of het spoor staat. Met `kaart` erachter springt een bezoeker via de grote kaart naar elke plek.
- `node test/trein.mjs` speelt een kwartier treinverkeer na en kijkt of de overweg veilig is. Met `beeld` erachter maakt hij
  beelden in `werk/trein_*.jpg`.
- `node test/voortuin.mjs` kijkt of bij de ingetekende tuinen de oprit en het pad vrij zijn en het muurtje of hek dicht is.
- `node test/rotonde.mjs` speelt een kwartier verkeer op de Tolakkerweg na. Met `beeld` erachter maakt hij beelden in
  `werk/rotonde_*.jpg`.
- `node test/maaien.mjs` maait met de maaier een baan en het hele weiland, en koppelt hem daarna aan en af als bezoeker. Met
  `beeld` erachter komen er beelden in `werk/maaien_*.jpg`.
- `node test/harken.mjs` harkt een baan en het hele weiland, en kijkt of er geen gras kwijtraakt. Met `beeld` erachter komen er
  beelden in `werk/harken_*.jpg`.
- `node test/erf.mjs` kiest op het erf elke machine, ook staand op een telefoon, en rijdt ermee weg. Met `beeld` erachter
  komen er plaatjes in `werk/`.
- `node test/raapmais.mjs` (`MOB=1`, `REKEN=1`) laadt maïs met de opraapwagen naast de hakselaar en lost op de kuilplaat.
- `node test/opraapwagen.mjs` raapt met elke trekker twee rijen op, rijdt over de kuil en lost, en doet het daarna als bezoeker.
  `REKEN=1` doet alleen het rekenen, `MOB=1` neemt een telefoon.
- `node test/gier.mjs` vult de giertank, bemest het hele perceel met beide trekkers en doet het daarna als bezoeker. `REKEN=1` doet
  alleen het rekenwerk. Met `beeld` erachter komen er beelden in `werk/gier_*.jpg`.
- `node test/voorlader.mjs` prikt met beide trekkers een baal aan, stapelt hem, legt hem op de balenwagen en koppelt weer af. `REKEN=1` doet alleen het rekenwerk.
  Met `beeld` erachter komen er beelden in `werk/voorlader_*.jpg`.
- `node test/baalplek.mjs` kiept bij elke boerderij een volle wagen balen en kijkt of je precies een keer geld krijgt. `REKEN=1`
  doet alleen het rekenwerk, `MOB=1` alleen de telefoon. Met `beeld` erachter komen er beelden in `werk/baalplek_*.jpg`.
- `node test/kiepen.mjs` kiept de lading van de kipper in het land. Met `beeld` erachter komen er plaatjes in `werk/`.
- `node test/trekkervormen.mjs` kijkt of de Akkerpro en de Ultra een eigen model hebben en alle werktuigen nog passen.
- `node test/mais.mjs` laadt maïs naast de hakselaar, lost op de kuilplaat en laat hem de hele akker af rijden.
- `node test/naastrijden.mjs` telt hoe vaak de trekkers de hakselaar raken als jij hem rijdt, netjes en slingerend.
- `node test/tweetrekkers.mjs` hakselt de akker met twee trekkers die om de beurt laden, en met jou op een van de wagens.
- `node test/hakselaarzelf.mjs` (`MOB=1`) pakt de hakselaar in het dorp zonder missie en haalt er op het land twee trekkers bij.
- `node test/hakselen.mjs` hakselt zelf de hele akker, met een personeelslid op de kipper, en stapt halverwege over.
- `node test/munda.mjs` koopt een pand, verbouwt het, kijkt of het huis verandert en verkoopt het weer. `MOB=1` = telefoon.
- `node test/bank.mjs` rekent leningen, hypotheek, verkoop door de bank en faillissement na en klikt door het tabblad Bank. `MOB=1` = telefoon.
- `node test/eigenaar.mjs` laat twee spelers panden kopen, ook tegelijk hetzelfde, en kijkt of je de verbouwing van een ander ziet. `REKEN=1` = alleen het rekenwerk.
- `node test/beurs.mjs` rekent koersen, dividend, kopen en verkopen na, ook met werk en brand en in een kamer, klikt door het tabblad Beleggen en laat 1906 branden. `MOB=1` = telefoon.
- `node test/grasbek.mjs` wisselt de bek, hakselt gras van het hooiland en laat de kipper langs de andere landen naar de kuilplaat gaan.
- `node test/werkplaats.mjs` bouwt de site, opent vanuit het menu de werkplaats uit `dev/` en gaat weer terug naar het spel: aan de
  wortel van een site zoals bij Netlify, en in een submap zoals bij GitHub Pages.
- `node test/oogstmachines.mjs` zet de maïshakselaar en de gele kipper in het land en kijkt of alles de goede kant op beweegt.
  Met `beeld` erachter komen er plaatjes in `werk/oogst_*.jpg`.
- `node test/persen.mjs` perst een rij tot balen, en kijkt of er niets blijft liggen en de balen goed terechtkomen. Met `beeld`
  erachter komen er beelden in `werk/persen_*.jpg`.
- `node test/land.mjs` maait, harkt en raapt op het weiland van de boerderij. Met `beeld` erachter komen er beelden in
  `werk/land_*.jpg`.
- `node test/winkel.mjs` loopt op de computer en telefoon de eerste missie, koopt de fiets en stapt na herladen op.
- `node test/tempo.mjs` rijdt met de snelheidsregeling: optrekken, stoppen, duwtjes, parkeren en krappe straten. `BEELD=0`
  rekent alleen, `MOB=1` als telefoon. Beelden in `werk/tempo_*.png`.
- `node test/schade.mjs` rijdt met en zonder rijhulp, en botst tegen een bord, een lantaarn, een auto en een schutting. `BEELD=0`
  rekent alleen, `MOB=1` als telefoon. Met `beeld` erachter komen er beelden in `werk/schade_*.jpg`.
- `node test/kerkdienst.mjs` telt de week, gaat op zondag in de Dorpskerk zitten, hoort de tien geboden en geeft een keer in de
  collecte. `BEELD=0` is zonder beelden, `MOB=1` als telefoon, met `SMAL=1` staand. Beelden in `werk/kerkdienst_*.jpg`.
- `node test/makers.mjs` telt met een nagemaakt GitHub, bekijkt de ranglijst op het startscherm en kijkt of de zeven uitnodigingen
  `help-*.txt` gelijk lopen. Beelden in `werk/makers_*.jpg`.
- `node test/crash.mjs` kijkt wanneer een voertuig total loss is en wat je dan kwijt bent, en vliegt met de helikopter tegen een
  gevel. `BEELD=0` rekent alleen, `MOB=1` als telefoon. Met `beeld` komen er beelden in `werk/crash_*.jpg`.
- `node test/reparatie.mjs` kijkt of schade bewaard blijft, wat repareren kost en of je met te weinig geld niets krijgt, en rijdt
  dan de garage in. `BEELD=0` rekent alleen, `MOB=1` als telefoon, `STAAND=1` erbij rechtop. Met `beeld` komen er beelden in
  `werk/reparatie_*.jpg`.
- `node test/wegmodellen.mjs` rijdt met de motorfiets en de vrachtwagen en kijkt of model, wielen en rijder kloppen. `BEELD=0`
  rekent alleen, `MOB=1` als telefoon. Met `beeld` erachter komen er beelden in `werk/weg_*.jpg`.
- `node test/jezelf.mjs` loopt met de camera achter je: draai je mee, blijft de camera uit de huizen en blijven je kleren
  bewaard? Beelden in `werk/jezelf_*.jpg`. `MOB=1` voor de telefoon.
- `node test/kleding.mjs` past en koopt kleren en een kapsel, en kijkt of je een keer betaalt en alles bewaard blijft. Beelden in
  `werk/kleding_*.jpg`. `MOB=1` als telefoon, `STAAND=1` erbij rechtop, `BEELD=0` zonder beelden.
- `node test/fiets.mjs` fietst een stukje en kijkt of sturen, trappen en de handen aan het stuur kloppen. Beelden in
  `werk/fiets_*.jpg`.
- `node test/trailer.mjs` speelt de film van het startscherm af. Een beeld per scène in `werk/film_*.jpg`.
- `node test/orgel.mjs` loopt de Dorpskerk in, speelt op het orgel en loopt weer naar buiten. Beelden in `werk/orgel_*.jpg`.
- `node test/koffie.mjs` belt aan bij het koffiehuisje, drinkt koffie, eet gebak en loopt weer naar buiten. Beelden in `werk/koffie_*.jpg`.
- `node test/raadhuis.mjs` loopt het oude raadhuis in, trouwt twee bruidsparen, raapt de weggerolde ring op en loopt weer naar
  buiten. Met `beeld` erachter komen er beelden in `werk/raadhuis_*.jpg`.
- `node test/koeienstal.mjs` loopt de melkstal in, melkt alle koeien, tapt een glas melk en loopt weer naar buiten. Met `beeld`
  erachter komen er beelden in `werk/koeienstal_*.jpg`.
- `node test/koeienwei.mjs` geeft de zes kalfjes melk en haalt de acht koeien uit de wei. Met `REKEN=1` ervoor rekent hij alleen.
  Met `beeld` erachter komen er beelden in `werk/koeienwei_*.jpg`.
- `node test/slagerij.mjs` loopt bij 1906 naar binnen, maakt ossenworst en paté en loopt weer naar buiten, `MOB=1` als telefoon en
  `MOB=2` als telefoon rechtop. Met `beeld` erachter komen er beelden in `werk/slagerij_*.jpg`, met `REKEN=1` alleen het rekenwerk.
- `node test/schuur.mjs` loopt de groene schuur in, voert de koeien, aait de poes, mest de stal uit, borstelt de koeien en loopt weer naar buiten. Beelden in `werk/schuur_*.jpg`.
- `node test/grotestal.mjs` rijdt met beide trekkers en een volle wagen door de grote stal, kiept daar balen, en kijkt naar het licht op
  elk uur, de camera en de poorten. `BEELD=0` rekent alleen, `MOB=1` als telefoon. Met `beeld` erachter komen er beelden in
  `werk/grotestal_*.jpg`.
- `node test/klas.mjs` loopt het klaslokaal in, maakt de rekenles, luidt de bel, voert de vissen en loopt weer naar buiten. Met
  `beeld` erachter komen er beelden in `werk/klas_*.jpg`.
- `node test/kantine.mjs` loopt de kantine in, speelt tafelvoetbal en luidt de bel. Rekent ook na of de tafel eerlijk is. `MOB=1`
  is een liggende telefoon, `MOB=2` een staande. Met `beeld` erachter komen er beelden in `werk/kantine_*.jpg`.
- `node test/sporthal.mjs` loopt de sporthal in, gooit een ronde lang ballen in de basket en loopt weer naar buiten. Rekent ook na
  dat groen op de meter overal raak is. Met `beeld` erachter komen er beelden in `werk/sporthal_*.jpg`.
- `node test/brandweer.mjs` loopt de brandweerkazerne in, luidt het alarm, blust het oefenhuis en loopt weer naar buiten. Met
  `beeld` erachter komen er beelden in `werk/brandweer_*.jpg`.
- `node test/supermarkt.mjs` rekent de supermarkt na en doet in het spel boodschappen. `MOB=1` doet dat op een telefoon, en met `beeld`
  erachter komen er beelden in `werk/supermarkt_*.jpg`.
- `node test/deuren.mjs` controleert of elke ingang een deur heeft, en loopt in het spel een deur in en weer uit. `MOB=1` doet dat op
  een telefoon.
- `node test/bakker.mjs` rekent het werk in de bakkerij na, bakt in het spel een plaat vol en helpt een klant. `MOB=1` doet dat op een
  telefoon, en met `beeld` erachter komen er beelden in `werk/bakker_*.jpg`.
- `node test/bloemist.mjs` rekent dertig boeketten na en bindt en verkoopt er in het spel een. `MOB=1` doet dat op een telefoon, en met
  `beeld` erachter komen er beelden in `werk/bloemist_*.jpg`.
- `node test/snackbar.mjs` rekent dertig klanten in de snackbar na, bakt in het spel een mandje friet en verkoopt een bakje. `MOB=1` doet
  dat op een telefoon, en met `beeld` erachter komen er beelden in `werk/snackbar_*.jpg`.
- `node test/ijssalon.mjs` rekent 24 klanten in de ijssalon na, en schept er in het spel een ijsje. `MOB=1` doet hetzelfde op een
  telefoonscherm, `beeld` erachter zet plaatjes in `werk/ijs_*.jpg`.
- `node test/pannenkoek.mjs` rekent 21 gasten in het pannenkoekenhuis na, en bakt er in het spel een pannenkoek. `MOB=1` doet hetzelfde op
  een telefoonscherm, `beeld` erachter zet plaatjes in `werk/pan_*.jpg`.
- `node test/drogist.mjs` rekent 24 klanten bij de drogist na, en maakt er in het spel badzout en shampoo. `MOB=1` doet hetzelfde op een
  telefoonscherm, `beeld` erachter zet plaatjes in `werk/drogist_*.jpg`.
- `node test/kledingwinkel.mjs` rekent 24 klanten in de kledingwinkel na, en laat er in het spel een passen en een zoom naaien. `MOB=1` doet
  dat op een telefoon, en met `beeld` erachter komen er beelden in `werk/kleding_*.jpg`.
- `node test/eethuis.mjs` rekent 21 gasten in het eethuis na, en maakt, bakt en brengt een pizza in het spel. `MOB=1` doet dat op een
  telefoon, en met `beeld` erachter komen er beelden in `werk/eet_*.jpg`.
- `node test/slagerswinkel.mjs` rekent 36 klanten in de slagerswinkel na, en snijdt, draait, weegt en rekent af in het spel. `MOB=1` doet
  dat op een telefoon, en met `beeld` erachter komen er beelden in `werk/slager_*.jpg`.
- `node test/boekwinkel.mjs` rekent dertig klanten in de boekwinkel na, en zoekt een boek en pakt het in het spel in als cadeau. `MOB=1`
  doet dat op een telefoon, en met `beeld` erachter komen er beelden in `werk/boek_*.jpg`.
- `node test/kapper.mjs` rekent twintig klanten bij de kapper na, en verft, knipt en föhnt er een in het spel. `MOB=1` doet dat op een
  telefoon, en met `beeld` erachter komen er beelden in `werk/kapper_*.jpg`.
- `node test/wagenbouw.mjs` rekent alle opdrachten van de wagenbouw na en bouwt in het spel een wagen om, tot hij buiten rijdt.
  `MOB=1` doet dat op een telefoon, en met `beeld` erachter komen er beelden in `werk/wagenbouw_*.jpg`.
- `node test/dorpswegerf.mjs` kijkt of de machines op het erf aan de Dorpsweg vrij staan en neemt in het spel een klus aan bij de boer.
  `REKEN=1` doet alleen het rekenwerk, en met `beeld` erachter komen er beelden in `werk/dorpswegerf_*.jpg`.
- `node test/blussen.mjs` rekent aan vuur en water, kijkt of het gras pas vlam vat als je laat bent en nooit bij een huis, rijdt met de brandweerwagen naar een brand, blust hem en wordt betaald.
- `node test/dorpsbrand.mjs` laat een brand overslaan op de huizen, kijkt naar de meldingen, de zwarte muren en het rekenwerk, en blust met de waterzak onder de Chinook.
  `MOB=1` doet dat op een telefoon, en met `beeld` erachter komen er beelden in `werk/blussen_*.jpg`.
- `node test/drones.mjs` rekent aan de drones, raketten en het kanon, en speelt de missie met de F-35 tot de beloning. Daarna schiet hij
  zonder drones, wisselt van wapen, werpt de raketten af en laadt bij op het veld. `REKEN=1` doet alleen het rekenwerk. `MOB=1` doet dat op
  een telefoon, `MOB=liggend` op een liggende, en met `beeld` erachter komen er beelden in `werk/drones_*.jpg`.
- `node test/bosbrand.mjs` rekent aan de waterzak en het vuur, en vult, vliegt en lost in het spel tot een bosbrand uit is. `MOB=1` doet
  dat op een telefoon, `MOB=liggend` op een liggende, en met `beeld` erachter komen er beelden in `werk/bosbrand_*.jpg`.
- `node test/rondvlucht.mjs` (ook met `MOB=1`) vliegt een hele betaalde rondvlucht: landen op het veld, instappen door twee deuren, langs elke plek met verhaal, uitstappen en betalen. Kijkt ook of er op elk veld plek is, of te hoog vliegen niet telt en of afbreken, een sprong via de kaart en opnieuw laden niets opleveren.
- `node test/zendmast.mjs` (ook met `MOB=1`) kijkt of de zendmast van Lopik op de goede plek staat, even groot is als in het echt en te zien is vanaf open land, de kerktoren en uit de lucht, en of hij alleen in de winter een kerstboom is.
- `node test/taxi.mjs` (ook met `MOB=1`) doet een hele taxirit: de klant op de stoep, instappen, meerijden, uitstappen en betalen. Kijkt of niemand ergens heen springt en of afbreken, een sprong via de kaart en opnieuw laden niets opleveren.
- `node test/bezorger.mjs` (ook met `MOB=1`) loopt alle rondes met pakjes vanaf een nieuw spel en rekent na dat je daarna een trekker kunt kopen. Zoekt ook
  vanaf elke winkel een looproute naar elke deur. Draai hem als je iets aan het geld, de deuren of de botsingen verandert.
- `node test/laadgrond.mjs` kijkt of je gras en straat ziet, en geen meer, zolang een stuk dorp nog laadt.
- `node test/bezit.mjs` begint met niets en probeert elke weg naar een voertuig: races, ringen, rondvlucht, missies, toetsen en knoppen. Zonder
  eigen voertuig hoort de shop open te gaan. De andere tests spelen als iemand die alles al heeft; `browser({ leeg: true })` begint met niets.
- `node test/maartenskerk.mjs` loopt de Sint-Maartenskerk in, steekt kaarsjes aan, luidt de klok en pakt een lampion. Met
  `beeld` erachter komen er beelden in `werk/maarten_*.jpg`.
- `node test/grapjes.mjs` loopt de geheime grapjes na. Met `beeld` erachter komen er beelden in `werk/grap_*.jpg`: kijk er niet naar als
  je ze zelf wilt vinden.
- `node test/parachute.mjs` springt uit de Chinook en landt, `MOB=1` als telefoon. Beelden in `werk/parachute_*.jpg`, met
  `BEELD=0` zonder beelden en veel sneller.
- `node test/voetbal.mjs 6 9` speelt een wedstrijd na en maakt beelden in `werk/voetbal_*.jpg`.
- `node test/reiziger.mjs` stapt in de trein, rijdt langs het dorp en terug, en stapt bij het station weer uit. `MOB=1` is de telefoon. Met
  `beeld` erachter komen er beelden in `werk/reiziger_*.jpg`. `LIJN=1` doet het op station Bilthoven.
- `node test/biltstraat.mjs` kijkt of in Bilthoven en De Bilt alles op een goede plek langs de straat staat, of de straten vrij zijn en of
  het beeld op de drukste plekken licht genoeg blijft. `REKEN=1` zonder beeld, `beeld` erachter geeft foto's in `werk/biltstraat_*.png`.
- `node test/bilttuin.mjs` kijkt of heggen in Bilthoven en De Bilt niet op straat staan en of elk huis bereikbaar blijft. `REKEN=1` zonder beeld.
- `node test/biltnamen.mjs` kijkt of de straatnaamborden in Bilthoven en De Bilt er staan en of de plaat met namen goed ruilt. Met `beeld` erbij plaatjes in `werk`.
- `node test/tunnelverkeer.mjs` laat auto's en fietsers door de spoortunnels in Bilthoven rijden. `REKEN=1` zonder beeld, met `beeld` een plaatje in `werk`.
- `node test/biltverkeer.mjs` maakt ritten over de straten van Bilthoven en De Bilt: blijven auto's en fietsers op de weg, uit de huizen en in
  beweging. `REKEN=1` zonder beeld.
- `node test/erven.mjs` kijkt of de auto's bij de huizen van de andere dorpen goed staan en de heggen van Hollandsche Rading er zijn. Met
  `beeld` erachter komen er beelden in `werk/erven_*.jpg`.
- `node test/spoorlijn.mjs` kijkt naar de lijn over Bilthoven: het perron, de treinen, de slagbomen en of er niets op het spoor staat.
- `node test/tunnel.mjs` rekent de tunnels in Bilthoven na, loopt en rijdt er in het spel doorheen en laat een trein over je heen gaan. Met
  `beeld` erachter komen er beelden in `werk/tunnel_*.jpg`.
  Met `beeld` erachter komen er beelden in `werk/lijn_*.jpg`.
- `node test/halte.mjs` kijkt of de stoptrein op zijn plek stopt en of de reizigers in- en uitstappen. Met `beeld` erachter komen er
  beelden in `werk/halte_*.jpg`.
- `node test/overweg.mjs` kijkt of het verkeer bij station Hollandsche Rading voor de trein wacht. Met `beeld` erachter komen er
  beelden in `werk/overweg_*.jpg`.
- `node test/machinist.mjs` rijdt beide treinritten, stopt bij het perron, loopt daar rond en schiet er ook een keer voorbij.
  Met `LIJN=1` zijn het de twee ritten naar Bilthoven.
  `MOB=1` is de telefoon. Met `beeld` erachter komen er beelden in `werk/machinist_*.jpg`.
- `node test/torenklim.mjs` beklimt de toren van de Dorpskerk, loopt de omloop rond en gaat weer naar beneden. `MOB=1` is de
  telefoon. Met `beeld` erachter komen er beelden in `werk/torenklim_*.jpg`.
- `node test/landhuizen.mjs` loopt van de Dorpsweg naar de deuren van Eyckenstein en Rustenhoven, en kijkt of je nergens dwars
  doorheen loopt. Met `beeld` erachter komen er beelden in `werk/landhuis_*.jpg`.
- `node test/toren.mjs` meet de toren van de Dorpskerk na en kijkt of de wijzers de goede tijd aanwijzen. Met `beeld` erachter
  maakt hij beelden in `werk/toren_*.jpg`.
- `node test/boerderij.mjs` meet de rieten daken na: hoogte, dikte van het net, en geen muur die erdoorheen steekt. Met `beeld`
  erachter maakt hij beelden in `werk/boerderij_*.jpg`.
- `node test/winkelruit.mjs` kijkt of elke winkelruit bij een kamer hoort en of de winkel achter het glas meeschuift als je
  erlangs loopt. Met `beeld` erachter maakt hij beelden in `werk/winkelruit_*.jpg`.
- `node test/balenlossen.mjs` rijdt met een volle wagen de groene schuur in en lost overal in de zone, recht, schuin en achteruit. `node test/balenlosbeeld.mjs` (`MOB=1`) doet het in het spel zelf.
- `node test/balen.mjs` laadt een wagen vol balen, rijdt hem naar de schuur en kiept hem daar. Dat gaat zonder browser, in
  een paar tellen: `test/dorp.mjs` is het dorp zonder beeld.
- `node test/leven.mjs` telt in het echte spel, met al het verkeer erbij, of er niet te veel driehoeken in beeld staan, en
  vergelijkt het beeld met en zonder het overslaan van wat je niet ziet.
- `node test/kaart.mjs` zoomt, sleept en knijpt op de grote kaart, en gaat met een tik en een bord ergens heen.
- `node test/seizoen.mjs` kiest elk seizoen, telt de driehoeken in de winter en kijkt of de zomer daarna precies terugkomt.
- `node test/tegelrand.mjs` kijkt of er geen gekleurde lijntjes op de randen van de materialen zitten.
- `node test/daglicht.mjs` controleert de daggrenzen, de lichtbronnen en vier tijdkeuzes op een telefoonscherm.
- `node test/regen.mjs` laat het regenen en weer droog worden, en kijkt of het droge beeld precies terugkomt.
- `node test/scherp.mjs` kijkt of het beeld scherp blijft als je stilstaat.
- `node test/rijlicht.mjs` rijdt een stuk van de race en telt of het beeld op Normaal onder de driehoekengrens blijft.
- `node test/drukte.mjs` laat verkeer over de Dorpsweg rijden en telt of het beeld op Normaal onder de grens blijft.
- `node test/mensen.mjs` laat in vijf straten mensen lopen: blijven ze op de stoep, wachten ze voor auto's en gaan ze voor je
  opzij? Met `beeld` erachter komen er plaatjes in `werk/`.
- `node test/samen.mjs` laat twee bezoekers elkaar zien via een echte verbinding, met een eigen server om elkaar te vinden.
  `MOB=1` geeft de tweede een telefoon, `BEELD=0` slaat de beelden over. Beelden in `werk/samen_*.png`.
- `node test/samenrace.mjs` laat twee bezoekers tegen elkaar racen, op trekkers of met `MOB=1` in de helikopter. Eerst rekent
  hij het uitnodigen en starten na met een slechte lijn. De bezoekers zelf staan in `test/bezoekers.mjs`.
- `node test/robots.mjs` laat robots een half uur spelen zonder browser: ze blijven op de weg, verdienen, kopen, racen mee en
  maken plaats voor een vriend. Daarna staan ze in het echte spel. `REKEN=1` doet alleen het rekenwerk, `MOB=1` is de telefoon.
- `node test/taken.mjs` drukt op elke knop van de taakbalk en het menu, kijkt op tien schermmaten of er niets over elkaar valt, en
  begint aan een paar missies. Met `BEELD=1` komen er plaatjes in `werk/taken_*.png`.
- `node test/schermvrij.mjs` stapt in elk voertuig en hangt elke machine aan, en kijkt op de computer, telefoon en tablet of er niets over
  elkaar valt. `ALLEEN=f35,balen` doet er een paar, met `BEELD=1` komen er plaatjes van wat fout is in `werk/vrij_*.png`.
- In een test doen geen robots mee, tenzij je erom vraagt met `newContext({ robots: 2 })`.
- `node test/andermotor.mjs` laat elk voertuig langskomen en meet hoe hard, van welke kant en met welke toon je het hoort.
- `node test/samenringen.mjs` doet hetzelfde met het ringenspel. Ook hier geeft `MOB=1` de tweede een telefoon.
- `node test/samenbalen.mjs` laat drie spelers op een slechte lijn dezelfde balen halen, en dan twee bezoekers elkaars wagen zien.
- `node test/samenland.mjs` laat drie spelers op een slechte lijn samen maaien, harken en persen, en dan twee bezoekers elkaars werktuigen zien.
- `node test/alles.mjs` speelt de lijst van `npm test` na met drie tegelijk en vertelt aan het eind wat er mis ging. Doe dat na een
  dag met veel samengevoegd werk. De uitvoer komt in `werk/alles`.
- `node test/eigenmais.mjs` hakselt je eigen akker zonder browser, met je collega op de kipper.
- `node test/maisland.mjs` kijkt of de stoppels op het maïsland blijven staan tot je ploegt, egt en zaait, ook na opnieuw laden.
- `node test/velden.mjs` kijkt of de velden van andere boeren vrij liggen en of je er kunt maaien, ploegen en hakselen. `REKEN=1` ervoor slaat de browser over.
- `node test/samenakker.mjs` laat drie spelers op een slechte lijn en twee echte bezoekers samen ploegen. `REKEN=1` = alleen het
  rekenwerk.
- `node test/samendrones.mjs` haalt met twee vliegers alle drones neer op een slechte lijn, en daarna in een kamer. `REKEN=1` doet alleen het rekenwerk.
- `node test/samenbos.mjs` blust met twee bezoekers een bosbrand, en kijkt of ze elkaars waterzak zien. `REKEN=1` doet alleen het rekenwerk.
- `node test/samenblus.mjs` laat twee bezoekers een brand samen blussen, `node test/sirene.mjs` rijdt acht keer met sirene door het
  verkeer en kijkt of niemand botst of vast blijft staan. Met `ZAAD=2` is het ander toeval.
- `node test/samenschade.mjs` laat wat de een omver rijdt ook bij de ander omvallen, op een slechte lijn en dan met twee bezoekers.
- `node test/samenhaksel.mjs` laat drie spelers op een slechte lijn samen hakselen, en dan twee bezoekers omwisselen tussen hakselaar en kipper.
  `REKEN=1` doet alleen het rekenwerk.
- `node test/samenbal.mjs` speelt een hele voetbalwedstrijd na over een slechte lijn, en dan een stukje met twee bezoekers.
  `BEELD=0` rekent alleen.
- `node test/sprong.mjs` springt met een trage verbinding meteen na de start ver weg en kijkt of dat stuk er eerst staat.
- `node test/soepel.mjs` bootst snelle en trage apparaten na en kijkt of het beeld snel vloeiend is en dat ook blijft.
- `node test/kerkdijk.mjs` rekent na of de Kerkdijk op de echte weg ligt en de strepen op het asfalt.
- `node test/sloot.mjs` kijkt langs de Kerkdijk in Westbroek of de sloot een oever heeft en het water lager ligt dan het gras.
- `node test/duidelijk.mjs` kiest missies op een telefoon en een computer: staat op elke knop wat hij doet, noemt het kaartje dezelfde
  naam, wijst de pijl ergens heen en zegt het bij een winkeldeur hoe je binnenkomt?
- `node test/fps.mjs` telt het rekenwerk en de tekenopdrachten per beeld, en vliegt een stuk om te zien of het beeld niet stilstaat als er land
  bij komt. Andere tests laten nieuwe dingen meteen zien; alleen hier staat het wachten op shaders aan (`voorwerk: true`).
- `node test/soepelrace.mjs` telt hoe vaak de raceauto hapert, met en zonder rijhulp, en kijkt of je niet wint zonder te sturen.
- `node test/race.mjs` rijdt alle parcoursen met een automatische coureur (`test/coureur.mjs`) en loopt een race door als
  bezoeker. `BEELD=0` rekent alleen, dat duurt drie tellen: doe dat altijd als je het rijgedrag van de auto verandert.
  `MOB=1` als telefoon. Beelden in `werk/race_*.png`.
- `node test/kinderstand.mjs` racet in de kinderstand met alleen de spatiebalk, met elk voertuig, en `MOB=1` met een vinger op het
  scherm. `BEELD=0` rekent alleen. Beelden in `werk/kind_*.png`.
- `node test/ringen.mjs` laat een automatische piloot alle levels van het ringenspel vliegen, met `MOB=1` als telefoon.
  Verander je de F-35, dan zie je hier of de levels nog te halen zijn. Beelden in `werk/ringen_*.png`.
- `node test/vliegbeeld.mjs` vliegt hard over de gemeente met nagebootst internet en kijkt of de wereld er al staat;
  `VLUCHT=heli` of `chinook`, en met `plaatjes` erachter bewaart hij de beelden in `werk/`
- `node test/driehoeken.mjs` kijkt of er op stand Normaal nergens te veel driehoeken in beeld zijn, en of het beeld gelijk is
  aan dat met alles erin. Met `ALLES=1` telt hij bij alle kijkpunten, vier kanten op.
- `node test/lak.mjs` kijkt of de lak van de geparkeerde auto's glad is, zonder dat randen vervagen.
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
- `public/app.js` en `public/dev/` (de werkplaats) staan niet in git. Netlify, GitHub Pages en `npm start` maken ze zelf.
- Opmaak: `npx prettier --write` voor JS, CSS en HTML, `black -l 120` voor Python. Tabellen met `# fmt: off` blijven zoals
  ze zijn.

## Takenlijst bijhouden

De takenlijst is [docs/klussen.md](docs/klussen.md). De versie op `main` geldt. Elke taak is `Nieuw`, `Aan het werk` of
`Afgerond`.

1. **Toevoegen.** Een nieuwe taak krijgt altijd de status `Nieuw`, ook als je er zelf meteen aan begint. Kom je onderweg
   iets tegen dat je niet oplost, zet het er dan ook zo bij.
2. **Kijken.** Haal de nieuwste `main` op en lees de lijst. Staat een taak op `Aan het werk`, of raakt hij dezelfde bestanden
   als zo'n taak, begin dan niet. Kies iets anders of overleg.
3. **Claimen.** Zet de taak op `Aan het werk`, met je naam, je branch en de datum. Doe dat in een kleine pull request met
   alleen die regel. **Begin pas met bouwen als die op `main` staat.** Geeft hij een conflict, dan was iemand je voor: kijk
   opnieuw.
4. **Afronden.** Zet de taak op `Afgerond`, met wie het deed en in welk bestand, in dezelfde pull request als het werk. Alleen
   als het getest is.
5. **Stoppen.** Maak je het niet af, zet de taak dan terug op `Nieuw` en schrijf erbij wat er al is en wat nog moet.

Haal nooit de claim van een ander weg. Lijkt een taak stil te liggen, vraag het dan eerst. Pas alleen je eigen regels aan.

## Werken vanuit een fork

De repo van Leendert (`leendertvang-dot/maartensdijk-3d`) is de echte. Een fork is alleen een werkplek. **Alles gaat dus
altijd heen en weer: eerst ophalen bij Leendert, daarna terug naar Leendert.**

1. **Ophalen voor je begint.** Werk `main` van de fork bij, met de knop **Sync fork** op GitHub of zo:

   ```
   git remote add leendert https://github.com/leendertvang-dot/maartensdijk-3d   # eenmalig
   git fetch leendert main
   git switch -c jouwnaam/onderwerp leendert/main
   ```

2. **Claimen bij Leendert.** De takenlijst op zijn `main` geldt, niet die in de fork. Kun je daar zelf geen pull request
   maken, vraag dan een mens om de claim.
3. **Terugbrengen zodra het af is.** Push je branch naar de fork en maak een pull request naar `main` van Leendert. Laat
   klaar werk nooit alleen in de fork staan.
4. **Weer ophalen na het samenvoegen.** Werk de fork opnieuw bij voordat je aan iets nieuws begint.

Werk nooit op `main` van de fork zelf. Die blijft gelijk aan die van Leendert.

## Samenvoegen met main

1. **Bijwerken.** Haal de nieuwste `main` in je branch. Bij een conflict: begrijp beide kanten en gooi nooit zomaar werk van
   een ander weg. Voor `public/data` geldt de regel onder Git.
2. **Controleren.** Loop de checklist in [docs/sdd.md](docs/sdd.md) na en draai `npm test`, na het bijwerken.
3. **Noteren.** Zet je taak op `Afgerond`. Hoort er een issue bij, zet dan `Closes #nummer` in de pull request.
   Dat is Engels, want alleen dan sluit GitHub het issue vanzelf.
4. **Wachten op groen.** Voeg niets samen zolang een controle op GitHub loopt of rood is, of een vraag nog openstaat.
5. **Toestemming.** Leendert heeft op 28-12-2026 doorlopende toestemming gegeven: voeg afgeronde pull requests zelf
   samen zodra de controles groen zijn, de taak klaar is en er geen openstaande vragen of conflicten zijn. Er is geen
   aparte toestemming per pull request nodig. De eerdere stappen, inclusief de tests, blijven gelden.
6. **Samenvoegen** met een merge commit: `Voeg pull request #nummer samen voor onderwerp`. Nooit rechtstreeks naar `main`
   pushen en `main` nooit overschrijven.
7. **Nakijken.** Kijk of `main` klopt en de site online nog start. Is er iets stuk, draai de samenvoeging dan terug met een
   nieuwe pull request en zet het probleem in de takenlijst.

## Valkuilen

- De shaders zijn `RawShaderMaterial` met GLSL 3. Gewone three.js-materialen en lampen doen hier niets.
- Kleuren van texturen zijn lineair en worden vermenigvuldigd met een tint van hooguit 2.
- De belichting past zich aan de plek aan. Vergelijk helderheid daarom nooit met een enkel beeld direct na een sprong:
  `test/beeld.mjs` wacht daar zelf op.
- Alles wat beweegt heeft een nummer dat in de alfa van de kleurbuffer staat (`1 - nummer / 255`), zodat `beeld.js` weet
  hoe het schoof. Nummers: 1 auto, 2 helikopter, 3 tot 7 verkeer (tijdens een race de tegenstanders), 8, 27 tot 31 en 35 tot 38 de voetballers (buiten een wedstrijd zijn 8 en 27 tot 31 de andere spelers bij samen spelen), 9 tot 12 fietsers, 13 tot 18 rijstroken van de A27, 19
  voor wat snel verandert, zoals een bewegende schaduw, 20 en 21 de treinen (van de spoorlijn waar je het dichtst bij bent, zie `hier` in `leven.js`), 22 en 23 de trekker en
  zijn kipper, 24 je eigen trekker, 25 de F-35, 26 de voetbal,
  32 de Chinook, 33 het publiek bij het voetbal, 34 je eigen fiets, 39 tot 44 het verkeer op de Tolakkerweg, 45 de parachute en jezelf te voet, 46 de balenwagen met zijn lading, 47 de kraan, 48 de klauw met een baal, 49 de maaier, 50 de hark, 51 de balenpers, 52 de kipper achter je eigen trekker of de voorlader erop. Buiten het dorp leent het verkeer daar 26, 33 en 35 tot 38. Er is niets meer vrij en `DINGEN` in `beeld.js` zit aan de grens van 53. Doorzichtige lagen mogen de alfa niet
  overschrijven.
- In de grote stal rijd en loop je onder een dak. Vraag `dakhoogte(x, z, y)` daarom met je eigen hoogte erbij als je daar kunt
  komen, anders zit je ineens op het dak. In een shader zegt `overdekt(p, hoogte)` of een plek onder dat dak ligt.
- Een voertuig dat even niet beweegt, moet toch elk beeld `zet()` krijgen. Anders blijft de vorige beweging staan en
  vervaagt het.
- Een browser zonder venster die de muis vastzet, stuurt zichzelf tienduizenden muisbewegingen per seconde en legt de machine
  plat. `browser()` in `test/gereedschap.mjs` zet daarom een nagemaakt slot klaar. Start in een test nooit zelf een browser.
- Mensen vergrendelen de muis pas na een klik. Test toetsen en menu ook met alleen het toetsenbord.
- Opslag in de browser (`localStorage`) kan leeg zijn of een fout geven. Zet elke toegang in try/catch.
