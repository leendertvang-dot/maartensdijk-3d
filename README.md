# Maartensdijk in 3D

Een website waarop je zelf door Maartensdijk loopt, fietst, rijdt en vliegt, op de computer of op je telefoon. Alle
straten, huizen en tuinen staan op hun echte plek. De site bestaat alleen uit losse bestanden. Er is geen server en geen database.

## Wat kan er

- Lopen (W A S D), fietsen (F), rijden (R) en vliegen met een helikopter (H).
- Zeven camerastanden per voertuig (C of 1 tot 7), van de cockpit tot langs de weg.
- Een rondleiding langs acht plekken met bron, te voet of als rondvlucht op automaat.
- Voetballen op het schoolplein (V): vijf tegen vijf, met herhaling van elk doelpunt.
- Verkeer op de Dorpsweg en de A27, vogels, eenden en geluid dat bij de plek hoort.
- Een fotostand (P), een kaart (M), een spelcontroller en een Engelse versie.

## Bekijken op je eigen computer

Je hebt [Node.js](https://nodejs.org) 22 of nieuwer nodig.

```
git clone https://github.com/leendertvang-dot/maartensdijk-3d
cd maartensdijk-3d
npm install
npm start
```

Open daarna http://localhost:8080. Wijzig je iets in `src/`, dan ververs je de pagina.

## Online zetten met Netlify

1. Kies in Netlify voor "Import an existing project" en dan GitHub.
2. Kies `maartensdijk-3d`. De instellingen staan al in `netlify.toml`, je hoeft niets in te vullen.
3. Vanaf dan zet Netlify elke wijziging op `main` vanzelf online.

Liever met de hand: `npm run build` en sleep daarna de map `public` naar Netlify.

## Wat staat waar

| Map       | Inhoud                                                                 |
| --------- | ---------------------------------------------------------------------- |
| `src/`    | De site zelf: beeld, lopen, rijden, vliegen, geluid, menu              |
| `public/` | Wat online komt: pagina, opmaak en de gebouwde wereld in `public/data` |
| `bouw/`   | Python dat van open data het dorp maakt                                |
| `test/`   | Plaatjes maken en de site automatisch doorlopen                        |
| `docs/`   | Meedoen, losse klussen, waarnemingen per straat                        |

## Meedoen

- Mensen: lees [docs/meedoen.md](docs/meedoen.md) en claim een taak uit de [takenlijst](docs/klussen.md).
- Codex, Claude en andere agents: lees eerst [AGENTS.md](AGENTS.md).
- Iedereen: alles wat je bouwt, gaat langs de basisinstructie in [docs/sdd.md](docs/sdd.md).

## Bronnen

De plattegrond, hoogtes en dakvormen komen uit open data: 3D BAG, BAG, BGT, BRK, TOP10NL, NWB en de luchtfoto van PDOK.
Gevels, tuinen, bomen, voertuigen, lucht en geluid zijn zelf gemaakt en kunnen afwijken van de werkelijkheid. De feiten
in de rondleiding komen van het Online Museum De Bilt en het Rijksmonumentenregister. Street View is
alleen gebruikt om te kijken hoe een gevel eruitziet. Er zit geen beeld van Google in de site of in deze repo. Alle
licenties staan in [public/licenties.txt](public/licenties.txt).
