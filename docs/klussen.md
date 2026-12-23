# Losse klussen

Elke klus staat op zichzelf en raakt de gebouwen niet. Zet je naam erbij als je begint.

## Eerst

- [ ] **Testen op echte telefoons.** Ligt de joystick goed onder je duim, is alles leesbaar, werkt het liggend en staand?
      Bestanden: `src/speler.js`, `src/app.js`, `public/stijl.css`. Klaar als het op een iPhone en een Android prettig loopt.
- [ ] **Snelheid meten.** Loop op een oudere laptop en een telefoon vijf minuten rond en schrijf op: welke kwaliteit kiest de
      site zelf, hoeveel beelden per seconde (staat onder Meer), waar hapert het? Bestanden: `src/motor.js` (`STAND`).
- [ ] **Controle bij elke pull request.** (Codex op `codex/controle`) Een GitHub Action die `npm ci`, `npm run build` en `prettier --check` draait.
      Bestand: `.github/workflows/controle.yml`.

## Leven in het dorp

- [ ] **Rijdende auto's en fietsers** over de Dorpsweg, die netjes rechts rijden en stoppen voor de speler. Bestanden:
      `src/dingen.js`, wegen staan in `public/data/straat.bin`. Hooguit tien tegelijk.
- [ ] **Vogels in de lucht** en eenden op de Wetering. Bestand: `src/dingen.js`.
- [ ] **Geluid per plek**: kerkklok op het hele uur bij de Dorpskerk, koeien bij de weilanden, stemmen bij de school, andere
      voetstappen op gras, grind en klinkers. Alles maken met WebAudio, geen opnames van anderen. Bestand: `src/geluid.js`.

## Gebruik

- [ ] **Rondleiding.** Een route langs acht plekken met een korte tekst per plek. Alleen openbare feiten, met bron.
      Bestanden: `src/app.js`, plekken staan in `bouw/plekken.py`.
- [ ] **Fotostand.** Een knop die het scherm leegmaakt en het beeld als plaatje opslaat. Bestanden: `src/app.js`,
      `src/beeld.js`.
- [ ] **Spelcontroller.** Lopen en kijken met een gamepad. Bestand: `src/speler.js`.
- [ ] **Engelse versie** van de teksten in `public/index.html` en `src/app.js`, met een schakelaar onder Meer.
- [x] **Toegankelijkheid.** Kaart en menu met het toetsenbord, betere contrasten en zichtbare focus (Codex).

## Kloppend maken

- [ ] **Loop door je eigen straat** en maak een issue met wat niet klopt. Zie [meedoen.md](meedoen.md).
