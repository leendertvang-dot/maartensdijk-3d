# Ontwerp van Maartensdijk 3D (SDD)

| Status  | Concept, nog goed te keuren door Leendert |
| ------- | ----------------------------------------- |
| Datum   | 24 december 2026                          |
| Basis   | `main`, commit `5d44ec9`                  |
| Bedoeld | iedereen die meebouwt, mens of agent      |

Dit document zegt **waar het geheel aan moet voldoen** en **hoe de onderdelen samenwerken**. Elke eis heeft een nummer,
een onderdeel dat ervoor zorgt en een manier om hem te controleren. Zo blijft het één geheel, ook als meer mensen
tegelijk bouwen.

- Hoe je bouwt en test, staat in [AGENTS.md](../AGENTS.md). De vaste regels daar gaan altijd voor.
- Losse taken staan in [klussen.md](klussen.md).
- Bij elk onderdeel staat wat er **nu** is en wat het **doel** is. Het doel is nog niet gebouwd.

## 1. Wat we maken

Een website waarop je vrij door een herkenbaar Maartensdijk loopt, fietst, rijdt en vliegt, op de computer en op de
telefoon. Zonder installatie en zonder account.

**Voor wie:** bewoners die hun dorp herkennen, bezoekers die het willen leren kennen, en mensen die willen meebouwen.

**Hoort er niet bij:** meerdere spelers tegelijk, accounts, een server of database, gegevens over bewoners, en een
wisselende dag en nacht. De zon staat vast, omdat licht en schaduw vooraf zijn berekend.

### Uitgangspunten

Botsen twee wensen, dan wint de hoogste in deze lijst.

1. **Privacy en rechten.** Niets over bewoners, geen merken, geen beeld van anderen.
2. **Het werkt.** `main` is altijd goed genoeg om online te staan.
3. **Uiterlijk.** De vier beelden van de Dorpsweg zijn de maatlat.
4. **Soepel en gelijk.** Het spel reageert direct en gedraagt zich op elk apparaat hetzelfde.
5. **Eenvoud.** Geen techniek toevoegen zonder een eis die erom vraagt.

## 2. Eisen

**Nu** betekent: _ja_ = gebouwd, _deels_ = er ontbreekt iets, _nee_ = nog te bouwen, _?_ = nog niet gemeten.

### 2.1 Wat de site moet kunnen

| Nr  | Eis                                                                                              | Onderdeel                       | Nu    | Controle                          |
| --- | ------------------------------------------------------------------------------------------------ | ------------------------------- | ----- | --------------------------------- |
| F1  | Je kunt lopen, rennen en fietsen, en loopt niet door muren of voertuigen.                        | `speler.js`                     | deels | `ui.mjs`; rennen op telefoon mist |
| F2  | Je kunt in de auto en de helikopter stappen, ermee bewegen en weer uitstappen.                   | `rit.js`, `auto.js`, `heli.js`  | ja    | `meer.mjs`                        |
| F3  | Elk voertuig heeft zeven camerastanden.                                                          | `camera.js`                     | ja    | `meer.mjs`                        |
| F4  | Verkeer houdt afstand, stopt voor jou en wacht bij een dichte overweg.                           | `verkeer.js`, `trein.js`        | ja    | `meer.mjs`, `trein.mjs`           |
| F5  | De kaart toont waar je bent en brengt je naar een andere plek.                                   | `app.js`                        | ja    | `ui.mjs`                          |
| F6  | Een rondleiding langs acht plekken, met een bron per plek, te voet of als rondvlucht.            | `rondleiding.js`                | ja    | `meer.mjs`                        |
| F7  | Je kunt een foto maken en bewaren.                                                               | `foto.js`                       | ja    | `meer.mjs`                        |
| F8  | Je hoort geluid dat past bij de plek, de ondergrond en het voertuig.                             | `geluid.js`, `leven.js`         | ja    | luisteren (nog te doen)           |
| F9  | Alles is te bedienen met toetsenbord en muis, met aanraken en met een controller, in elk scherm. | `speler.js`, `pad.js`, `app.js` | deels | controller mist op start en kaart |
| F10 | Alle teksten zijn er in het Nederlands en het Engels.                                            | `taal.js`, `engels.js`          | ja    | `taal.mjs`                        |
| F11 | Je kunt een link naar een plek delen.                                                            | `app.js`                        | ja    | met de hand                       |
| F12 | Je ziet welke straten je hebt ontdekt, en dat blijft bewaard.                                    | `ontdek.js` (nieuw)             | nee   | nieuwe test                       |

### 2.2 Hoe goed het moet zijn

De getallen met een ster (\*) zijn **voorstellen**. Ze worden pas vast na een meting op echte apparaten.

| Nr  | Eis                                                                                                  | Nu  | Controle                          |
| --- | ---------------------------------------------------------------------------------------------------- | --- | --------------------------------- |
| K1  | Gewone laptop, stand Normaal: de middelste beeldtijd is hoogstens 16,7 ms, 95% blijft onder 33 ms.\* | ?   | Meet de snelheid, uitgebreid      |
| K2  | Gewone telefoon, stand Automatisch: de middelste beeldtijd is hoogstens 33 ms, ook na 15 minuten.\*  | ?   | idem, op een warme telefoon       |
| K3  | Na het laden duurt geen enkel beeld langer dan 150 ms.\*                                             | ?   | vaste route met langste beeldtijd |
| K4  | Afstand en snelheid verschillen hoogstens 5% tussen 10 en 144 beelden per seconde.\*                 | nee | nieuwe rekentest                  |
| K5  | Op stand Normaal staan hoogstens 450.000 driehoeken in beeld.                                        | ja  | `npm run beeld`                   |
| K6  | Voor de startknop wordt hoogstens 15 MB geladen (nu ongeveer 14,8 MB).\*                             | ja  | bestanden optellen in CI          |
| K7  | Een mislukt bestand wordt twee keer opnieuw geprobeerd. Lukt het dan niet, dan werkt de rest door.   | nee | test met geblokkeerd bestand      |
| K8  | De plek waar je bent, laadt als eerste, ook na een sprong via de kaart.                              | nee | test met trage verbinding         |
| K9  | Het werkt in de laatste twee versies van Chrome, Edge, Firefox en Safari, met WebGL 2.\*             | ?   | per browser met de hand           |

### 2.3 Toegankelijk en prettig

| Nr  | Eis                                                                            | Nu    | Controle                                        |
| --- | ------------------------------------------------------------------------------ | ----- | ----------------------------------------------- |
| T1  | Start, kaart en menu werken met alleen het toetsenbord, met zichtbare focus.   | deels | `ui.mjs`; spatie werkt niet op een gekozen knop |
| T2  | Kaart en menu zetten de wereld stil.                                           | deels | alleen de kaart doet dat                        |
| T3  | Instelbaar: volume, omgekeerde y-as, draaisnelheid en een rustige camera.      | deels | alleen draaisnelheid en loopbeweging            |
| T4  | De site volgt de wens van het apparaat voor minder beweging, ook bij schokken. | deels | schokken bij botsen blijven                     |

### 2.4 Grenzen waar alles binnen moet passen

| Nr  | Grens                                                                                                    | Nu  |
| --- | -------------------------------------------------------------------------------------------------------- | --- |
| G1  | Niets over bewoners: geen huisnummers, namen of kentekens.                                               | ja  |
| G2  | Geen merken en geen beeld van Google of anderen.                                                         | ja  |
| G3  | De site bestaat uit losse bestanden. Geen server, database, account of volgcode.                         | ja  |
| G4  | In de browser wordt alleen opgeslagen wat de bezoeker instelt of ontdekt. Dat verlaat het apparaat niet. | ja  |
| G5  | Elke gegevensbron staat met licentie in `public/licenties.txt`.                                          | ja  |
| G6  | Code, commentaar en commits zijn in het Nederlands.                                                      | ja  |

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

| Laag       | Taak                                     | Bestanden nu                                                                                               | Erbij als doel            |
| ---------- | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------- |
| **App**    | opstarten, hoofdlus, toestand, verbinden | `app`, `meting`                                                                                            | `kwaliteit`               |
| **Scherm** | knoppen, vensters en invoer              | `rondleiding`, `pad`                                                                                       | `kaart`, `menu`, `ontdek` |
| **Geluid** | alle geluid                              | `geluid`                                                                                                   |                           |
| **Spel**   | wat er gebeurt in de wereld              | `speler`, `rit`, `auto`, `heli`, `camera`, `leven`, `verkeer`, `snelweg`, `trein`, `vogels`, `foto`        |                           |
| **Beeld**  | hoe de wereld eruitziet                  | `motor`, `beeld`, `wereld`, `groen`, `dingen`, `omgeving`, `bakens`, `vorm`, `voertuig`, `klokken`, `glsl` | `texturen`                |
| **Basis**  | gereedschap en gegevens, zonder scherm   | `laad`, `weg`, `taal`, `engels`                                                                            | `terrein`, `reken`        |

### 4.2 Regels tussen de lagen

1. Een bestand gebruikt alleen zijn eigen laag en de lagen waar in de tekening een pijl naartoe gaat.
2. **Terugpraten gaat met een seintje.** `Speler` roept `opStap` aan; `app.js` koppelt daar het geluid aan. De speler
   weet dus niets van geluid. Dit werkt nu al zo.
3. **Vragen over de wereld gaan naar het terrein**, niet naar de tekenmotor.
4. **Niemand hangt van buitenaf functies aan een ander object.** Aanmelden gaat via een functie die daarvoor bedoeld is.
5. Een hulpfunctie die in twee bestanden nodig is, staat in `reken.js`.

**Waar het nu nog niet klopt**

| Afwijking                                                                                 | Regel  | Oplossing                    |
| ----------------------------------------------------------------------------------------- | ------ | ---------------------------- |
| `motor.js` tekent, laadt, en beantwoordt ook vragen over botsen, hoogte en straatnamen.   | 3      | `terrein`, `texturen`        |
| `trein.js` hangt zelf `ophoging` aan de motor.                                            | 4      | aanmelden bij `terrein`      |
| `app.js` bevat ook de kaart, het menu en de automatische kwaliteit.                       | 1 taak | `kaart`, `menu`, `kwaliteit` |
| `klem` staat in negen bestanden, `naar` in vier; botsen wordt op twee plekken uitgelezen. | 5      | `reken`, `terrein`           |

### 4.3 De twee belangrijkste afspraken

**Terrein** (doel) is de enige plek die antwoord geeft op vragen over de wereld. Het tekent niets, dus je kunt het testen
zonder videokaart.

| Vraag                | Antwoord                                         |
| -------------------- | ------------------------------------------------ |
| `vast(x, z)`         | staat hier een muur, stam of water?              |
| `bodem(x, z)`        | welk soort ondergrond is dit?                    |
| `hoogte(x, z)`       | hoe hoog is het hoogste dak, de boom of de mast? |
| `ophoging(x, z)`     | ligt de weg hier hoger, zoals bij de overweg?    |
| `naam(x, z)`         | welke straat is dit?                             |
| `hinder(x, z, zelf)` | staat of rijdt hier een voertuig?                |

Bomen, bakens, de overweg en voertuigen melden zich bij het terrein aan als bron. Het terrein hoeft ze zelf niet te
kennen.

**Alles wat beweegt** heeft dezelfde functies. Wat niet van toepassing is, mag ontbreken.

| Functie        | Doet                                                               | Nu           |
| -------------- | ------------------------------------------------------------------ | ------------ |
| `onthoud()`    | bewaart de vorige plek, één keer per beeld                         | nog te maken |
| `tik(dt, ...)` | rekent `dt` seconden verder                                        | ja           |
| `bij(oog, f)`  | kiest wat zichtbaar is en met hoeveel detail                       | ja           |
| `dingen()`     | geeft nummer, plek nu en vorige plek, zodat beweging scherp blijft | ja           |
| `raak(x, z)`   | zegt of je dit object raakt                                        | ja           |
| `toon(aan)`    | zet het aan of uit                                                 | ja           |

De klassen `Auto`, `Heli` en `Fietser` delen hun basis in `Voertuig`. Verder combineren we losse onderdelen en maken we
geen diepere overerving.

## 5. Hoe het spel loopt

### 5.1 Eén beeld (doel)

Elk beeld gebeurt in deze volgorde. Zo ziet elk onderdeel dezelfde stand van de wereld.

```mermaid
flowchart LR
  a["1. Invoer<br/>toetsen, vinger, controller"] --> b["2. Onthouden<br/>vorige plek, één keer"]
  b --> c["3. Rekenen<br/>stappen van hoogstens 0,05 s"]
  c --> d["4. Camera"]
  d --> e["5. Tekenen"]
  e --> f["6. Geluid en meters"]
```

- **Tijd:** alle beweging rekent met `dt`, nooit met een vaste hoeveelheid per beeld (K4).
- **Traag apparaat:** een lang beeld wordt verdeeld in stappen van hoogstens 0,05 seconde, met een grens van 0,25
  seconde. Nu gaat de tijd boven 0,05 seconde verloren, waardoor het spel in slow motion gaat.
- **Vorige plek:** die wordt vóór de eerste stap bewaard. Gebeurt dat bij elke stap, dan gaan bewegende dingen vegen.
- **Tekenen verandert het spel niet.** Rekenen en plaatsen zijn aparte functies, zoals `rijden` en `plaats` in `auto.js`.

### 5.2 Toestanden (doel)

De site is altijd in precies één toestand. Nu is dit verdeeld over `staat`, `F.aan`, `kaart.open` en `R.v`. Daardoor
kan een scherm vergeten worden, zoals nu met de controller op de kaart.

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

De controller wordt in **elke** toestand gelezen (F9).

### 5.3 Laden (doel)

Stap 1 en 3 werken grotendeels al zo. Stap 2 en 4 zijn nieuw.

1. Eerst de basis en de delen binnen 260 meter van de start. Dan werkt de startknop.
2. Daarna de rest, steeds het deel dat het dichtst bij de speler ligt (K8).
3. Dan de omgeving, het verkeer en de voertuigen. Elk mag los mislukken (K7).
4. Shaders en grote texturen worden klaargezet vóór ze in beeld komen, verspreid over meer beelden (K3).

### 5.4 Als er iets misgaat

Dit werkt al zo, behalve dat een later deel nu niet opnieuw wordt geprobeerd en dan ook het verkeer niet laadt.

| Wat                                 | Gedrag                                                    |
| ----------------------------------- | --------------------------------------------------------- |
| Geen WebGL 2                        | duidelijke uitleg op het startscherm                      |
| De basis laadt niet                 | melding met de knop Opnieuw proberen                      |
| Een later deel laadt niet           | twee keer opnieuw, daarna een melding; de rest werkt door |
| De videokaart stopt                 | melding met het advies een lichtere stand te kiezen       |
| De opslag van de browser werkt niet | de standaardinstellingen gelden, zonder foutmelding       |

## 6. Keuzes en waarom

| Nr  | Keuze                                            | Waarom                                                                                                      |
| --- | ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| B1  | Vooraf bouwen, daarna losse bestanden            | Geen server nodig, goedkoop en snel. Nadeel: een huis aanpassen vraagt opnieuw bouwen.                      |
| B2  | three.js met eigen shaders, geen game-engine     | Volledige controle over het uiterlijk en een kleine download. Nadeel: meer eigen code.                      |
| B3  | Vast licht                                       | Mooi en licht voor de videokaart. Nadeel: geen dag en nacht.                                                |
| B4  | Klassen met lagen, geen MVC of ECS               | MVC past bij schermen en formulieren. ECS loont pas bij heel veel gelijke objecten; dat is niet aangetoond. |
| B5  | WebGL 2, nu geen WebGPU                          | Alle eigen shaders zouden herschreven moeten worden zonder een eis die daarom vraagt.                       |
| B6  | JavaScript, nu geen TypeScript                   | Eerst splitsen. Daarna kan controle met JSDoc stap voor stap, te beginnen bij de basislaag.                 |
| B7  | Verbouwen in kleine stappen, geen herbouw        | `main` blijft steeds werken en het beeld is per stap te vergelijken.                                        |
| B8  | Lange browsercache pas met een versie in de naam | `dorp.json` verwijst naar plekken in de `.bin`-bestanden. Oud en nieuw door elkaar maakt delen stuk.        |

## 7. Testen

| Soort           | Wat                                                      | Eisen          | Wanneer                          |
| --------------- | -------------------------------------------------------- | -------------- | -------------------------------- |
| Bouw en opmaak  | bouwen en Prettier                                       | uitgangspunt 2 | nu al bij elke pull request      |
| Taal            | `taal.mjs`                                               | F10            | doel: elke pull request          |
| Rekentests      | bewegen, terrein en kwaliteit, zonder videokaart (nieuw) | F1, K4, K7     | doel: elke pull request          |
| Overweg         | `trein.mjs`                                              | F4             | doel: elke pull request          |
| Als bezoeker    | `ui.mjs`, ook als telefoon, en `meer.mjs`                | F1 tot F9, T1  | nu met de hand vóór samenvoegen  |
| Beeld           | de vier plekken van de maatlat, met driehoeken           | K5             | bij elke wijziging aan het beeld |
| Echte apparaten | laptop, Android en iPhone                                | K1, K2, K3, K9 | vóór een grote nieuwe versie     |

Een wijziging is klaar als:

- [ ] de eis waar hij bij hoort is genoemd in de pull request;
- [ ] de lagen en regels uit hoofdstuk 4 kloppen;
- [ ] de tests bij die eis slagen, en bij een fout is er een test bij gekomen;
- [ ] tekst in twee talen is en ook werkt met toetsenbord en aanraken;
- [ ] dit document is bijgewerkt als een eis, afspraak of keuze verandert.

## 8. Van nu naar het doel

Elke stap is een eigen pull request of een paar kleine. Na elke stap werkt alles nog.

| Stap | Wat                                                                       | Eisen          |
| ---- | ------------------------------------------------------------------------- | -------------- |
| 1    | Controller in elk scherm, rennen op de telefoon, spatie op knoppen        | F1, F9, T1     |
| 2    | `taal.mjs` en `trein.mjs` in GitHub Actions                               | F4, F10        |
| 3    | `reken.js` en `terrein.js`, met de eerste rekentests                      | regels 3 tot 5 |
| 4    | Tijd in stappen, en de helikopterduw tegen muren los van de beeldsnelheid | K4             |
| 5    | Meten op echte apparaten en de getallen met een ster vastzetten           | K1, K2, K3, K9 |
| 6    | Laden vanaf de speler, opnieuw proberen, zware dingen vooraf klaarzetten  | K3, K7, K8     |
| 7    | Eén toestand; `kaart`, `menu` en `kwaliteit` uit `app.js`; menu pauzeert  | F9, T2         |
| 8    | Volume, y-as en rustige camera                                            | T3, T4         |
| 9    | Ontdekkaart                                                               | F12            |

## 9. Risico's en open vragen

| Risico                                           | Wat we doen                                                                     |
| ------------------------------------------------ | ------------------------------------------------------------------------------- |
| Telefoons komen geheugen tekort bij het laden    | meten in stap 5, zo nodig kleinere texturen voor telefoons                      |
| Twee mensen wijzigen tegelijk `public/data`      | eerst melden in een issue, daarna opnieuw bouwen, nooit samenvoegen met de hand |
| Opsplitsen verandert ongemerkt het beeld         | per stap de vier beelden en de driehoeken vergelijken                           |
| Een nieuwe versie van three.js breekt de shaders | alleen bijwerken in een eigen pull request, met beeldvergelijking               |

**Te beslissen door Leendert**

1. Kloppen de getallen met een ster, en welke laptop en telefoon zijn "gewoon"?
2. Is de ontdekkaart (F12) gewenst, of blijft het een wandeling zonder doel?
3. Moet de site ook zonder internet werken? Dat is nu geen eis.
4. Blijft de repo privé, ook als er meer mensen meebouwen?
