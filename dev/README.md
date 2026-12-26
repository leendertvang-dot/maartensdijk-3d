# Werkplaats

Voer in de hoofdmap één keer `npm ci` uit. Start daarna met `node dev/start.mjs` en open
[de werkplaats](http://127.0.0.1:8081/dev/). Stop met Ctrl+C. Er wordt niets naar public geschreven.

Kies een startplek en klik op een voertuig. Sleep voor de kijkrichting of kies Draaien.
Met het muiswiel zoom je in en uit. Besturen zet de camera achter het voertuig.
WASD werkt ook tijdens het bekijken. Bij vliegtuigen en helikopters gebruik je spatie en Shift voor de hoogte.
Een andere startplek kiezen herstart het gekozen voertuig. Bij te weinig ruimte kun je de weilanden proberen.

De keuzelijst gebruikt CAMERA en VORMEN. De parachute heeft een sprong nodig en staat daarom niet los in het menu.
Verkeersmodellen en losse werktuigen vallen buiten deze lijst. De zonhoogte is een lichtproef, geen klok.
De werkplaats gebruikt geen opgeslagen spelvoortgang.

## Controleren

Installeer zo nodig Chromium met `npx playwright install chromium`.
De opdracht `node dev/test.mjs` test de bediening met vervangers voor motor, rit en fiets.
Start voor de echte 3D-proef eerst de werkplaats en voer in een tweede terminal `node dev/dorp.mjs` uit.
Controleer ook zelf dat de wielen of rotors bewegen, de camera om het model draait en de seizoenen zichtbaar wisselen.
