# Architectuur van Maartensdijk 3D (SDD)

| Status | Concept, nog goed te keuren door Leendert |
| ------ | ----------------------------------------- |
| Datum  | 24 december 2026                          |
| Basis  | `main`, commit `5d44ec9`                  |
| Voor   | iedereen die meebouwt, mens of agent      |

We weten nu nog niet welke functies er volgende week bij komen. Dit document legt daarom niet vast **wat** er gebouwd
wordt, maar **waar elke functie in moet passen**: de architectuur en de kwaliteitseisen. Een nieuwe functie past zich aan
dit ontwerp aan. Alleen als dat echt niet kan, verandert het ontwerp, en dan bewust.

- Losse functies en taken staan in [klussen.md](klussen.md), niet hier.
- Hoe je bouwt en test, staat in [AGENTS.md](../AGENTS.md). De vaste regels daar gaan altijd voor.
- Waar _doel_ bij staat, is nog niet gebouwd.

## 1. Kader

Het is een website waarop je vrij door een herkenbaar Maartensdijk beweegt, op de computer en op de telefoon, zonder
installatie en zonder account. Nu kun je er lopen, fietsen, rijden en vliegen, met verkeer, dieren, geluid en een
rondleiding.

**Dit staat vast, wat er ook bij komt.** Wil je hiervan afwijken, dan is dat een nieuw besluit en geen gewone functie.

- Geen server, database of account. Dus ook niet samen spelen.
- De zon staat stil, omdat licht en schaduw vooraf zijn berekend.
- Het dorp zelf wordt vooraf gebouwd en verandert niet tijdens het spelen.

### Uitgangspunten

Botsen twee wensen, dan wint de hoogste in deze lijst.

1. **Privacy en rechten.** Niets over bewoners, geen merken, geen beeld van anderen.
2. **Het werkt.** `main` is altijd goed genoeg om online te staan.
3. **Uiterlijk.** De vier beelden van de Dorpsweg zijn de maatlat.
4. **Soepel en gelijk.** Het spel reageert direct en gedraagt zich op elk apparaat hetzelfde.
5. **Uitbreidbaar.** Een nieuwe functie komt erbij zonder de rest te verbouwen.
6. **Eenvoud.** We bouwen geen techniek voor functies die nog niemand heeft gevraagd.

## 2. Kwaliteitseisen (non-functionals)

Deze eisen gelden voor de site als geheel, **ook nadat er een functie bij is gekomen**.

**Nu** betekent: _ja_ = voldoet, _deels_ = er ontbreekt iets, _nee_ = voldoet nog niet, _?_ = nog niet gemeten. Getallen
met een ster (\*) zijn **voorstellen** tot er op echte apparaten is gemeten.

### Uitbreidbaar en onderhoudbaar

| Nr  | Eis                                                                                           | Nu    | Controle                       |
| --- | --------------------------------------------------------------------------------------------- | ----- | ------------------------------ |
| U1  | Een nieuwe functie is een eigen onderdeel. In bestaande code komt alleen de aanmelding erbij. | deels | wijzigingen in de pull request |
| U2  | Je kunt een functie uitzetten of weghalen en de rest werkt door.                              | deels | tests met de functie uit       |
| U3  | Mislukt een extra functie bij het laden, dan blijft het lopen door het dorp werken.           | deels | test met geblokkeerd bestand   |
| U4  | Elk onderdeel heeft één taak en hoort in één laag.                                            | deels | beoordeling, later automatisch |
| U5  | Er is geen vaste grens aan het aantal soorten bewegende dingen.                               | nee   | test met extra voertuigen      |
| U6  | Spelregels zijn te testen zonder videokaart.                                                  | nee   | rekentests                     |

### Snel en soepel

| Nr  | Eis                                                                                                  | Nu  | Controle                         |
| --- | ---------------------------------------------------------------------------------------------------- | --- | -------------------------------- |
| S1  | Gewone laptop, stand Normaal: de middelste beeldtijd is hoogstens 16,7 ms, 95% blijft onder 33 ms.\* | ?   | vaste route op een echt apparaat |
| S2  | Gewone telefoon, stand Automatisch: de middelste beeldtijd is hoogstens 33 ms, ook na 15 minuten.\*  | ?   | idem, op een warme telefoon      |
| S3  | Na het laden duurt geen enkel beeld langer dan 150 ms.\*                                             | ?   | langste beeldtijd op de route    |
| S4  | Op stand Normaal staan hoogstens 450.000 driehoeken in beeld.                                        | ja  | `npm run beeld`                  |
| S5  | Voor de startknop wordt hoogstens 15 MB geladen (nu ongeveer 14,8 MB).\*                             | ja  | bestanden optellen               |

### Betrouwbaar

| Nr  | Eis                                                                                        | Nu  | Controle                     |
| --- | ------------------------------------------------------------------------------------------ | --- | ---------------------------- |
| B1  | Afstand en snelheid verschillen hoogstens 5% tussen 10 en 144 beelden per seconde.\*       | nee | rekentest                    |
| B2  | Een mislukt bestand wordt twee keer opnieuw geprobeerd.                                    | nee | test met geblokkeerd bestand |
| B3  | De plek waar je bent, laadt als eerste, ook na een sprong.                                 | nee | test met trage verbinding    |
| B4  | Een nieuwe versie van de site werkt ook bij wie een oude versie in de browser heeft staan. | ?   | oude cache, nieuwe versie    |
| B5  | Het werkt in de laatste twee versies van Chrome, Edge, Firefox en Safari.\*                | ?   | per browser                  |

### Bruikbaar voor iedereen

| Nr  | Eis                                                                                              | Nu    | Controle                           |
| --- | ------------------------------------------------------------------------------------------------ | ----- | ---------------------------------- |
| T1  | Alles is te bedienen met toetsenbord en muis, met aanraken en met een controller, in elk scherm. | deels | controller mist op start en kaart  |
| T2  | Alle tekst is er in het Nederlands en het Engels.                                                | ja    | `taal.mjs`                         |
| T3  | Beweging, geluid en gevoeligheid zijn aan te passen.                                             | deels | volume en rustige camera ontbreken |
| T4  | Een open venster zet de wereld stil.                                                             | deels | alleen de kaart doet dat           |

### Privacy, rechten en kosten

| Nr  | Eis                                                               | Nu  | Controle                |
| --- | ----------------------------------------------------------------- | --- | ----------------------- |
| P1  | Niets over bewoners: geen huisnummers, namen of kentekens.        | ja  | beoordeling             |
| P2  | Geen merken en geen beeld van Google of anderen.                  | ja  | beoordeling             |
| P3  | Geen volgcode. Wat de browser bewaart, verlaat het apparaat niet. | ja  | netwerkverkeer bekijken |
| P4  | Elke gegevensbron staat met licentie in `public/licenties.txt`.   | ja  | beoordeling             |
| P5  | De site draait als losse bestanden op gewone webhosting.          | ja  | bouw op Netlify         |

## 3. Het geheel

Er zijn twee programma's. Ze delen alleen de bestanden in `public/data`.

```mermaid
flowchart LR
  bron["Open data<br/>3D BAG, BGT, TOP10NL, luchtfoto"] --> bouw["Bouwer<br/>Python en C, map bouw/"]
  bouw --> data[("De wereld<br/>public/data")]
  data --> site["Site<br/>JavaScript en GLSL, map src/"]
  site --> browser["Browser van de bezoeker"]
  github["GitHub: main"] --> netlify["Netlify bouwt en zet online"]
  netlify --> browser
```

- **De bouwer** draait vooraf op de computer van een maker. Hij rekent alles uit wat traag is: vormen, licht en schaduw.
- **De site** draait bij de bezoeker. Hij toont de wereld en laat hem leven, maar verandert hem niet.

Daardoor heeft de bezoeker geen server nodig, en kan iemand aan de site werken zonder Python.

### Wat de bouwer levert

Dit is de afspraak tussen de twee programma's. Verandert een bestand van vorm, dan veranderen de maker en de lezer in
**dezelfde** pull request.

| Bestand                                   | Inhoud                                              | Gemaakt door             | Gelezen door                      |
| ----------------------------------------- | --------------------------------------------------- | ------------------------ | --------------------------------- |
| `dorp.json`                               | grenzen, straatnamen, plek van elk blok in de delen | `kaart.py`, `inpak.py`   | `motor.js`                        |
| `d*_*.bin`                                | gebouwen, tuinen en straten, 22 delen               | `inpak.py`               | `laad.js`, `wereld.js`            |
| `bots.bin`                                | waar je tegenaan loopt, per kwart meter             | `kaart.py`               | `speler.js`, `motor.js`           |
| `grond.bin`, `stap.bin`                   | soort ondergrond, per halve en per hele meter       | `kaart.py`, `klank.py`   | `motor.js`, `leven.js`            |
| `dak.webp`                                | hoogte van daken en heggen, per meter               | `dakhoogte.py`           | `motor.js`                        |
| `licht_*.webp`                            | vooraf berekend licht en schaduw                    | `kaart.py`, `licht.c`    | `motor.js`, shaders               |
| `wegen.json`, `spoor.json`, `bakens.json` | rijlijnen, spoorlijnen, masten en toren             | script met dezelfde naam | `weg.js`, `trein.js`, `bakens.js` |

**Maten:** alles is in meters. In Python is `y` het noorden; in de site is `Z` min het noorden. Alleen de code die een
bestand inleest, zet dit om. Daarna gebruikt iedereen de maten van de site.

## 4. Opbouw van de site

### 4.1 Lagen

Elk bestand hoort in één laag en heeft één taak.

```mermaid
flowchart TD
  app["App<br/>start alles op, hoofdlus, verbindt de lagen"]
  scherm["Scherm<br/>menu, kaart, rondleiding, controller"]
  geluid["Geluid"]
  spel["Spel<br/>bewegen, botsen, verkeer, camera, foto"]
  beeld["Beeld<br/>tekenen, schaduw, shaders, modellen"]
  basis["Basis<br/>laden, terrein, wegen, rekenen, taal"]
  app --> scherm
  app --> geluid
  app --> spel
  app --> beeld
  spel --> beeld
  scherm --> basis
  spel --> basis
  beeld --> basis
```

| Laag       | Taak                                     | Bestanden nu                                                                                               | Erbij als doel     |
| ---------- | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------ |
| **App**    | opstarten, hoofdlus, toestand, verbinden | `app`, `meting`                                                                                            | `kwaliteit`        |
| **Scherm** | knoppen, vensters en invoer              | `rondleiding`, `pad`                                                                                       | `kaart`, `menu`    |
| **Geluid** | alle geluid                              | `geluid`                                                                                                   |                    |
| **Spel**   | wat er gebeurt in de wereld              | `speler`, `rit`, `auto`, `heli`, `camera`, `leven`, `verkeer`, `snelweg`, `trein`, `vogels`, `foto`        |                    |
| **Beeld**  | hoe de wereld eruitziet                  | `motor`, `beeld`, `wereld`, `groen`, `dingen`, `omgeving`, `bakens`, `vorm`, `voertuig`, `klokken`, `glsl` | `texturen`         |
| **Basis**  | gereedschap en gegevens, zonder scherm   | `laad`, `weg`, `taal`, `engels`                                                                            | `terrein`, `reken` |

### 4.2 Regels tussen de lagen

1. Een onderdeel gebruikt alleen zijn eigen laag en de lagen waar in de tekening een pijl naartoe gaat.
2. **Terugpraten gaat met een seintje.** De speler meldt dat er een stap is gezet; de app laat daar een geluid bij horen.
   De speler weet dus niets van geluid. Dit werkt nu al zo.
3. **Vragen over de wereld gaan naar het terrein**, niet naar het deel dat tekent.
4. **Onderdelen veranderen elkaar niet van buitenaf.** Wie iets toevoegt aan een ander onderdeel, meldt zich daar aan.
5. **Alles staat op één plek.** Wat meer onderdelen nodig hebben, hoort in de basislaag.

**Waar het nu nog niet klopt**

| Afwijking                                                                                      | Regel                  | Oplossing                                 |
| ---------------------------------------------------------------------------------------------- | ---------------------- | ----------------------------------------- |
| Het deel dat tekent, laadt ook alles en beantwoordt vragen over botsen, hoogte en straatnamen. | 3                      | apart terrein en apart laden van texturen |
| De trein past de tekenmotor van buitenaf aan voor de hoogte van de overweg.                    | 4                      | aanmelden bij het terrein                 |
| De app bevat ook de kaart, het menu en de automatische beeldkwaliteit.                         | één taak per onderdeel | drie eigen onderdelen                     |
| Rekenhulpjes en de controle op botsen staan op meer plekken.                                   | 5                      | naar de basislaag                         |

### 4.3 De twee belangrijkste afspraken

**Het terrein (doel) is de enige plek die vragen over de wereld beantwoordt.** Kun je hier lopen? Welke ondergrond is
dit? Hoe hoog is het hier? Welke straat is dit? Staat er een voertuig in de weg? Het terrein tekent niets, dus het is te
testen zonder videokaart. Bomen, masten, de overweg en voertuigen melden zich aan. Het terrein hoeft ze zelf niet te
kennen.

**Alles wat beweegt, werkt op dezelfde manier.** Een auto, trein of vogel rekent zelf uit waar hij is, bepaalt hoeveel
detail er nodig is, onthoudt waar hij het vorige beeld was en kan zeggen of je hem raakt. Zo past een nieuw soort
verkeer erin zonder de rest te veranderen.

Voertuigen delen één gezamenlijke basis. Verder combineren we losse onderdelen en maken we geen diepere overerving.

## 5. Een functie toevoegen

Dit is het hart van het ontwerp. Welke functie het ook wordt, hij komt er op dezelfde manier bij.

### 5.1 Een functie is een onderdeel dat je inplugt (doel)

```mermaid
flowchart LR
  functie["Nieuwe functie<br/>eigen onderdeel"] -->|meldt zich aan| kern["Vaste kern<br/>hoofdlus, terrein, beeld,<br/>invoer, geluid, opslag"]
  kern -->|geeft tijd, plek en invoer| functie
```

De kern kent geen losse functies. Hij weet alleen dat er onderdelen zijn die mee willen doen. Een functie gebruikt alleen
de aansluitingen die ze nodig heeft:

| Aansluiting  | Waarvoor                                              | Nu                                            |
| ------------ | ----------------------------------------------------- | --------------------------------------------- |
| **Wereld**   | meebewegen, getekend worden, geraakt kunnen worden    | deels: verkeer, treinen en bakens doen dit al |
| **Terrein**  | vragen stellen over de plek, of er iets aan toevoegen | nee, zit in de tekenmotor                     |
| **Invoer**   | een actie met toets, knop op het scherm en controller | nee, staat verspreid                          |
| **Scherm**   | een venster, knop of instelling                       | nee, zit in de app                            |
| **Geluid**   | een geluid op een plek laten horen                    | deels                                         |
| **Opslag**   | iets onthouden voor de volgende keer                  | deels, alleen in de app                       |
| **Gegevens** | een eigen bestand uit de bouwer laden                 | ja                                            |
| **Tekst**    | zinnen in twee talen                                  | ja                                            |

We maken een aansluiting pas als een functie hem nodig heeft. Zo bouwen we niets voor niets.

### 5.2 Waar hoort het thuis?

| Soort functie                          | Laag                              | Lijkt op                 |
| -------------------------------------- | --------------------------------- | ------------------------ |
| Iets dat beweegt of leeft              | Spel                              | verkeer, treinen, vogels |
| Een nieuwe manier om je te verplaatsen | Spel                              | auto, helikopter         |
| Iets dat er alleen staat               | Beeld, met gegevens uit de bouwer | bakens aan de horizon    |
| Een opdracht, route of verhaal         | Scherm                            | rondleiding              |
| Een venster of instelling              | Scherm                            | menu, kaart              |
| Iets aan gebouwen of straten           | de bouwer                         | gevels, tuinen           |

Past iets in meer lagen, splits het dan: de regels in Spel, de knoppen in Scherm.

### 5.3 Spelregels voor elke functie

1. **Eigen onderdeel.** Functies kennen elkaar niet. Hebben ze elkaar nodig, dan loopt dat via de kern.
2. **Uit te zetten.** Zonder de functie werkt alles nog.
3. **Laden na de start.** Een functie maakt het wachten voor de startknop niet langer.
4. **Eigen budget.** Meet voor en na. Hoort er iets bij waardoor S1 tot S5 niet meer gehaald worden, dan moet er elders
   iets af of wordt de functie lichter.
5. **Alle bediening.** Toetsenbord, aanraken en controller, in twee talen.
6. **Eigen test.** De bestaande tests blijven slagen zonder dat je ze aanpast.

### 5.4 Wat uitbreiden nu in de weg staat

| Knelpunt                                                | Gevolg                                                      | Oplossing                                    |
| ------------------------------------------------------- | ----------------------------------------------------------- | -------------------------------------------- |
| Alle 21 nummers voor bewegende dingen zijn bezet.       | een nieuw soort verkeer kan er niet scherp bij              | nummers uitdelen aan wat in de buurt is (U5) |
| De app bevat start, menu, kaart, bediening en hoofdlus. | elke functie raakt hetzelfde grote bestand                  | opsplitsen en aansluitingen maken (U1, U4)   |
| De tekenmotor beantwoordt ook vragen over de wereld.    | spelregels zijn niet los te testen                          | apart terrein (U6)                           |
| Toestanden worden op meer plekken bijgehouden.          | een functie werkt in het ene scherm wel, in het andere niet | één toestand (T1)                            |

## 6. Hoe het spel loopt

### 6.1 Eén beeld (doel)

Elk beeld gebeurt in deze volgorde. Zo ziet elk onderdeel dezelfde stand van de wereld.

```mermaid
flowchart LR
  a["1. Invoer<br/>toetsen, vinger, controller"] --> b["2. Onthouden<br/>vorige plek, één keer"]
  b --> c["3. Rekenen<br/>stappen van hoogstens 0,05 s"]
  c --> d["4. Camera"]
  d --> e["5. Tekenen"]
  e --> f["6. Geluid en meters"]
```

- **Tijd:** alle beweging rekent met de verstreken tijd, nooit met een vaste hoeveelheid per beeld (B1).
- **Traag apparaat:** een lang beeld wordt verdeeld in stappen van hoogstens 0,05 seconde, met een grens van 0,25
  seconde. Nu gaat de tijd boven 0,05 seconde verloren, waardoor het spel in slow motion gaat.
- **Vorige plek:** die wordt vóór de eerste stap bewaard. Gebeurt dat bij elke stap, dan gaan bewegende dingen vegen.
- **Tekenen verandert het spel niet.** Rekenen en tekenen blijven gescheiden.

### 6.2 Toestanden (doel)

De site is altijd in precies één toestand. Nu wordt dat op meer plekken bijgehouden. Daardoor kan een scherm vergeten
worden, zoals nu met de controller op de kaart.

```mermaid
stateDiagram-v2
  [*] --> Laden
  Laden --> Begin
  Laden --> Fout
  Begin --> Spelen
  Begin --> Kaart
  Kaart --> Begin
  Spelen --> Kaart
  Kaart --> Spelen
  Spelen --> Menu
  Menu --> Spelen
  Spelen --> Foto
  Foto --> Spelen
  Menu --> Meten
  Meten --> Spelen
  Spelen --> Fout
```

| Toestand    | Loopt de wereld? | Waar gaat de invoer heen?              |
| ----------- | ---------------- | -------------------------------------- |
| Laden, Fout | nee              | knop om opnieuw te proberen            |
| Begin       | ja, als decor    | startscherm                            |
| Spelen      | ja               | speler, fiets, auto of helikopter      |
| Kaart, Menu | nee              | het venster                            |
| Foto        | nee              | de vrije camera                        |
| Meten       | ja               | niemand, de camera volgt vaste plekken |

De controller wordt in **elke** toestand gelezen (T1).

### 6.3 Laden (doel)

Stap 1 en 3 werken grotendeels al zo. Stap 2 en 4 zijn nieuw.

1. Eerst de basis en de delen binnen 260 meter van de start. Dan werkt de startknop.
2. Daarna de rest, steeds het deel dat het dichtst bij de speler ligt (B3).
3. Dan de omgeving, het verkeer en de voertuigen. Elk mag los mislukken (B2, U3).
4. Shaders en grote texturen worden klaargezet vóór ze in beeld komen, verspreid over meer beelden (S3).

### 6.4 Als er iets misgaat

Dit werkt al zo, behalve dat een later deel nu niet opnieuw wordt geprobeerd en dan ook het verkeer niet laadt.

| Wat                                 | Gedrag                                                    |
| ----------------------------------- | --------------------------------------------------------- |
| Geen WebGL 2                        | duidelijke uitleg op het startscherm                      |
| De basis laadt niet                 | melding met de knop Opnieuw proberen                      |
| Een later deel laadt niet           | twee keer opnieuw, daarna een melding; de rest werkt door |
| De videokaart stopt                 | melding met het advies een lichtere stand te kiezen       |
| De opslag van de browser werkt niet | de standaardinstellingen gelden, zonder foutmelding       |

## 7. Keuzes en waarom

| Nr  | Keuze                                            | Waarom                                                                                                         |
| --- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| K1  | Vooraf bouwen, daarna losse bestanden            | Geen server nodig, goedkoop en snel. Nadeel: een huis aanpassen vraagt opnieuw bouwen.                         |
| K2  | three.js met eigen shaders, geen game-engine     | Volledige controle over het uiterlijk en een kleine download. Nadeel: meer eigen code.                         |
| K3  | Vast licht                                       | Mooi en licht voor de videokaart. Nadeel: geen dag en nacht.                                                   |
| K4  | Klassen met lagen, geen MVC of ECS               | MVC past bij schermen en formulieren. ECS loont pas bij heel veel gelijke objecten; dat is niet aangetoond.    |
| K5  | WebGL 2, nu geen WebGPU                          | Alle eigen shaders zouden herschreven moeten worden zonder een eis die daarom vraagt.                          |
| K6  | JavaScript, nu geen TypeScript                   | Eerst splitsen. Daarna kan controle met JSDoc stap voor stap, te beginnen bij de basislaag.                    |
| K7  | Verbouwen in kleine stappen, geen herbouw        | `main` blijft steeds werken en het beeld is per stap te vergelijken.                                           |
| K8  | Lange browsercache pas met een versie in de naam | `dorp.json` verwijst naar plekken in de `.bin`-bestanden. Oud en nieuw door elkaar maakt delen stuk.           |
| K9  | Functies pluggen in op een vaste kern            | We weten nog niet wat er komt. Nadeel: de kern heeft duidelijke afspraken nodig, en die kosten eerst wat werk. |

## 8. Testen

| Soort           | Wat                                                   | Eisen          | Wanneer                          |
| --------------- | ----------------------------------------------------- | -------------- | -------------------------------- |
| Bouw en opmaak  | bouwen en Prettier                                    | uitgangspunt 2 | nu al bij elke pull request      |
| Taal            | `taal.mjs`                                            | T2             | doel: elke pull request          |
| Rekentests      | bewegen, terrein en laden, zonder videokaart (nieuw)  | U6, B1, B2     | doel: elke pull request          |
| Als bezoeker    | `ui.mjs`, ook als telefoon, `meer.mjs` en `trein.mjs` | U2, T1         | nu met de hand vóór samenvoegen  |
| Beeld           | de vier plekken van de maatlat, met driehoeken        | S4             | bij elke wijziging aan het beeld |
| Echte apparaten | laptop, Android en iPhone                             | S1, S2, S3, B5 | vóór een grote nieuwe versie     |

Een nieuwe functie is klaar als:

- [ ] ze een eigen onderdeel is in de juiste laag, volgens de regels uit 4.2 en 5.3;
- [ ] ze uit kan en de rest dan blijft werken;
- [ ] de kwaliteitseisen nog kloppen, met een meting voor en na;
- [ ] ze werkt met toetsenbord, aanraken en controller, in twee talen;
- [ ] ze een eigen test heeft en de bestaande tests slagen;
- [ ] dit document alleen is aangepast als er een afspraak, eis of keuze verandert.

## 9. Van nu naar het doel

Nieuwe functies hoeven hier niet op te wachten. Elke stap is klein, en na elke stap werkt alles nog.

| Stap | Wat                                                                       | Eisen          |
| ---- | ------------------------------------------------------------------------- | -------------- |
| 1    | De bestaande tests automatisch laten draaien, als vangnet                 | U2, T2         |
| 2    | Terrein en gedeeld rekenwerk als eigen onderdelen, met rekentests         | U4, U6         |
| 3    | Nummers voor bewegende dingen vrij uitdelen                               | U5             |
| 4    | Eén toestand en één plek voor invoer                                      | T1, T4         |
| 5    | Kaart, menu en beeldkwaliteit uit de app, met aansluitingen voor functies | U1, U4         |
| 6    | Tijd in stappen, gelijk op elk apparaat                                   | B1             |
| 7    | Laden dat tegen een stootje kan en niet hapert                            | U3, B2, B3, S3 |
| 8    | Meten op echte apparaten en de getallen met een ster vastzetten           | S1, S2, S3, B5 |

Komt er eerder een functie die een aansluiting nodig heeft, dan maken we die aansluiting eerst.

## 10. Risico's en open vragen

| Risico                                           | Wat we doen                                                                  |
| ------------------------------------------------ | ---------------------------------------------------------------------------- |
| Veel kleine functies maken het samen traag       | budget per functie en meten voor en na                                       |
| We bouwen een kern voor functies die nooit komen | een aansluiting pas maken als er een functie voor is                         |
| Telefoons komen geheugen tekort                  | meten in stap 8, zo nodig kleinere texturen                                  |
| Twee mensen wijzigen tegelijk `public/data`      | eerst melden in een issue, dan opnieuw bouwen, nooit met de hand samenvoegen |
| Opsplitsen verandert ongemerkt het beeld         | per stap de vier beelden en de driehoeken vergelijken                        |

**Te beslissen door Leendert**

1. Kloppen de getallen met een ster, en welke laptop en telefoon zijn "gewoon"?
2. Klopt het kader uit hoofdstuk 1? Vooral: nooit een server, dus ook nooit samen spelen of een gedeelde ranglijst.
3. Moet de site ook zonder internet werken? Dat is nu geen eis.
