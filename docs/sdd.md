# Basisinstructie: zo bouwen we Maartensdijk 3D

**Alles wat gebouwd wordt, gaat hier langs.** Nieuwe functie, reparatie of verbouwing, door een mens of door een agent.
Lees dit voordat je begint en loop de checklist na voordat je klaar bent. Welke functies er komen, staat hier niet. Wel
waar ze in moeten passen.

De vaste regels en de uitleg over bouwen en testen staan in [AGENTS.md](../AGENTS.md).

## 1. De architectuur

De bouwer (`bouw/`) maakt het dorp vooraf. De site (`src/`) toont het en laat het leven. Ze delen alleen de bestanden in
`public/data`. Er is geen eigen server, database of account.

Bij samen spelen praten de browsers rechtstreeks met elkaar (WebRTC). Wie de kamer maakt, geeft de berichten door. Alleen om
elkaar te vinden is er een openbare server nodig, die van PeerJS. Die krijgt de kamercode en het internetadres te zien, niets
van het spel. Er gaat niets over de lijn zolang je geen kamer maakt of er een binnengaat. Berichten van een ander worden altijd
eerst nagekeken.

De site heeft zes lagen. **Elk onderdeel hoort in één laag en heeft één taak.**

```mermaid
flowchart TD
  app["App<br/>start alles op en verbindt de lagen"]
  scherm["Scherm<br/>vensters, knoppen, invoer"]
  geluid["Geluid"]
  spel["Spel<br/>bewegen, botsen, verkeer, camera"]
  beeld["Beeld<br/>tekenen, licht, modellen"]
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

| Wat je maakt                                    | Laag                                       |
| ----------------------------------------------- | ------------------------------------------ |
| Iets dat beweegt, leeft of waarmee je reist     | Spel                                       |
| Iets dat er alleen staat of er anders uitziet   | Beeld                                      |
| Een venster, knop, instelling, route of verhaal | Scherm                                     |
| Een geluid                                      | Geluid                                     |
| Gereedschap dat meer onderdelen nodig hebben    | Basis                                      |
| Een gebouw, straat of tuin                      | geen laag: dat hoort in de bouwer, `bouw/` |

Past het in meer lagen, splits het dan.

## 2. De regels

1. **Eigen onderdeel.** Iets nieuws krijgt een eigen bestand. In bestaande code komt alleen de aanmelding erbij.
2. **Volg de pijlen.** Gebruik alleen je eigen laag en de lagen waar een pijl naartoe gaat. Terug gaat met een seintje:
   de speler meldt een stap, de app laat daar een geluid bij horen.
3. **Functies kennen elkaar niet.** Hebben ze elkaar nodig, dan loopt dat via de app of een gedeeld onderdeel in Basis.
4. **Het kan uit.** Zonder jouw functie, of als die niet laadt, werkt de rest door.
5. **Rekenen en tekenen apart.** Beweging rekent met verstreken tijd, nooit per beeld.
6. **Niets dubbel.** Kijk eerst of het er al is. Wat twee onderdelen nodig hebben, gaat naar Basis.
7. **Niet vooruit bouwen.** Maak geen techniek voor iets wat nog niemand heeft gevraagd.

## 3. De kwaliteitseisen

Deze gelden voor de hele site, ook nadat jouw werk erbij is gekomen. Getallen met een ster (\*) zijn voorstellen tot er
op echte apparaten is gemeten.

| Eis              | Dat betekent                                                                                                               |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------- |
| **Mooi**         | De vier beelden van de maatlat worden niet slechter.                                                                       |
| **Snel**         | 60 beelden per seconde op een gewone laptop, 30 op een telefoon.\* Hoogstens 450.000 driehoeken in beeld op stand Normaal. |
| **Snel geladen** | Hoogstens 15 MB voor de startknop.\* Extra's laden daarna.                                                                 |
| **Gelijk**       | Het gedraagt zich hetzelfde op een snel en een traag apparaat.                                                             |
| **Betrouwbaar**  | Een fout in een extra maakt het lopen door het dorp niet stuk.                                                             |
| **Bedienbaar**   | Het werkt met toetsenbord, aanraken en controller, in het Nederlands en Engels.                                            |
| **Veilig**       | Niets over bewoners, geen merken, geen beeld van anderen, geen volgcode.                                                   |

Botsen twee eisen, dan gaat Veilig voor, dan Betrouwbaar, dan Mooi, dan de rest.

## 4. De checklist

Klopt een punt niet, dan is het werk nog niet klaar. Kan het echt niet anders, schrijf dan in de pull request waarom.

- [ ] Het zit in de juiste laag en volgt de regels uit deel 2.
- [ ] Het kan uit en de rest werkt dan door.
- [ ] Het voldoet aan de kwaliteitseisen. Bij werk aan het beeld staat de meting van voor en na erbij.
- [ ] Er is een test voor en alle bestaande tests slagen.
- [ ] De taak was geclaimd en staat nu op `Afgerond` in de [takenlijst](klussen.md).
- [ ] Verandert de architectuur, dan is dat eerst overlegd en is dit document aangepast.

## 5. Waar de code hier nog niet aan voldoet

Oude code hoeft niet in één keer om. **Maak het niet erger, en ruim op wat je toch al aanraakt.**

- `app.js` doet te veel: ook de kaart, het menu en de beeldkwaliteit. Zet daar niets nieuws bij behalve de aanmelding.
- Het terrein staat in `terrein.js`, in Basis. `motor.js` geeft bestaande aanroepen nog door en levert kaarten en bronnen;
  nieuw terreinrekenwerk hoort rechtstreeks in `terrein.js`.
- De nummers voor bewegende dingen (tot en met 50) zijn op. Voor iets nieuws moet `DINGEN` in `src/beeld.js` omhoog.
