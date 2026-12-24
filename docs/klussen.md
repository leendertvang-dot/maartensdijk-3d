# Losse klussen

Elke klus staat op zichzelf en raakt de gebouwen niet. Maak een issue als je begint en vink de klus af in
dezelfde pull request als het werk. Hoe dat gaat, staat in [AGENTS.md](../AGENTS.md) onder Takenlijst bijhouden.

## Eerst

- [ ] **Testen op echte telefoons.** Ligt de joystick goed onder je duim, is alles leesbaar, werkt het liggend en staand?
      Probeer ook de knoppen voor de helikopter en de auto. Bestanden: `src/speler.js`, `src/app.js`, `public/stijl.css`.
      Klaar als het op een iPhone en een Android prettig loopt. Tot nu toe alleen nagebootst in een browser.
- [ ] **Snelheid meten op een oudere laptop en een telefoon.** Kies in de site Meer, dan Meet de snelheid. Na een halve
      minuut staat er een uitslag die je kunt kopieren. Zet hem in een issue. Loopt het ergens niet soepel, dan pas je
      `STAND` in `src/motor.js` aan.
- [ ] **Luisteren.** Het geluid van de rotor, de motor, de toeter, de koeien en de klok is gemeten, maar nog niet door
      iemand beluisterd. De trein en de bel van de overweg ook niet. Klinkt iets raar of te hard, schrijf op wat.
      Bestand: `src/geluid.js`.
- [x] **Controle bij elke pull request.** GitHub Actions draait `npm ci`, `npm run build` en `prettier --check` (Codex).
      Bestand: `.github/workflows/controle.yml`.

## Samenwerken

- [x] **Basisinstructie** met architectuur, kwaliteitseisen en checklist (Claude). Bestand: `docs/sdd.md`.
- [x] **Afspraken voor samenvoegen en de takenlijst** (Claude). Bestand: `AGENTS.md`.

## Vliegen en rijden

- [x] **Helikopter** met zeven camerastanden, zelf landen en een cockpit met werkende klokken (Claude).
- [x] **Auto** met zeven camerastanden, interieur, versnellingen en botsen (Claude).
- [x] **Aan de horizon**: de hoogspanningslijn ten zuiden van het dorp, de Domtoren en twee zendmasten langs de A27
      (Claude). Bestand: `src/bakens.js`.

## Leven in het dorp

- [x] **Rijdende auto's en fietsers** over de Dorpsweg, hooguit tien tegelijk. Ze rijden rechts, stoppen voor je en halen
      in als het kan. Ook de A27 rijdt (Claude). Bestanden: `src/verkeer.js`, `src/snelweg.js`.
- [x] **Vogels in de lucht** en eenden op de Wetering (Claude). Bestand: `src/vogels.js`.
- [x] **Geluid per plek**: kerkklok op het hele en halve uur, koeien, stemmen bij de scholen, voetstappen per ondergrond
      (Claude). Bestanden: `src/geluid.js`, `bouw/klank.py`.
- [x] **Treinen** op het spoor naast de A27, met bovenleiding en een werkende overweg in de Dorpsweg (Claude). Bestand:
      `src/trein.js`.

## Gebruik

- [x] **Rondleiding** langs acht plekken met bron, te voet of als rondvlucht (Claude). Bestand: `src/rondleiding.js`.
- [x] **Fotostand** met vrije camera en zoom, bewaart in hoge resolutie (Claude). Bestand: `src/foto.js`.
- [x] **Spelcontroller** voor lopen, rijden en vliegen (Claude). Bestand: `src/pad.js`. Alleen nagebootst getest.
- [x] **Engelse versie** met een schakelaar op het startscherm en onder Meer (Claude). Bestand: `src/engels.js`.
- [x] **Toegankelijkheid.** Kaart en menu met het toetsenbord, betere contrasten en zichtbare focus (Codex).

## Kloppend maken

- [ ] **Loop door je eigen straat** en maak een issue met wat niet klopt. Zie [meedoen.md](meedoen.md).
