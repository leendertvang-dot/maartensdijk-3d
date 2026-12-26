# Werkplaats

Voer in de hoofdmap één keer `npm ci` uit. Start daarna met `node dev/start.mjs` en open
[de werkplaats](http://127.0.0.1:8081/dev/). Stop met Ctrl+C. Er wordt niets naar public geschreven.

Kies een startplek en klik op een voertuig. Sleep voor de kijkrichting of kies Draaien.
Met het muiswiel zoom je in en uit. Besturen zet de camera achter het voertuig.
WASD werkt ook tijdens het bekijken. Bij vliegtuigen en helikopters gebruik je spatie en Shift voor de hoogte.
Een andere startplek kiezen herstart het gekozen voertuig. Bij te weinig ruimte kun je de weilanden proberen.

De keuzelijst gebruikt CAMERA en VORMEN. De parachute heeft een sprong nodig en staat daarom niet los in het menu.
Gebruik bij de maaier, hark, balenpers en kipper de knop **Animatie** om de bewegende delen te bekijken.
Deze demonstratie bewerkt het weiland niet. De zonhoogte is een lichtproef. Voor een lichtere weergave kun je
[de lage stand](http://127.0.0.1:8081/dev/?kwaliteit=laag) openen.

## Verbeterpunten

Kies **Dorpskaart openen**. Blauw geeft je positie aan. Klik op de kaart om boven die plek te vliegen.
Kies een geel nummer of de omschrijving onder de kaart om terug te gaan naar een opgeslagen punt.
Met Escape sluit je de kaart zonder te springen.

Ga naar de plek en beschrijf kort wat beter kan. Kies **Markeer huidige plek**. Klik later op de omschrijving om
met de vrije camera terug te gaan. Vanuit de vrije camera blijft ook de kijkhoek en hoogte bewaard.
Met × verwijder je het punt. De lijst staat alleen in deze browser op dit lokale adres.
Gebruik geen namen, kentekens of huisnummers.
De werkplaats gebruikt geen opgeslagen spelvoortgang.

## Controleren

Installeer zo nodig Chromium met `npx playwright install chromium`.
Voer `node dev/controle.mjs` uit om de werkplaats te bundelen en de drie onderstaande tests te draaien.
De controle stopt bij de eerste fout en schrijft niets naar public.

Met `node dev/tabbladen.mjs` controleer je gelijktijdig opslaan en verwijderen in twee tabbladen.
De opdracht `node dev/test.mjs` test de bediening met vervangers voor motor, rit en fiets.
Met `node dev/modellen.mjs` test je per werktuig 100 animatiestappen met de echte modelbestanden.
Start voor de echte 3D-proef eerst de werkplaats en voer in een tweede terminal `node dev/dorp.mjs` uit.
Controleer ook zelf dat de wielen of rotors bewegen, de camera om het model draait en de seizoenen zichtbaar wisselen.
