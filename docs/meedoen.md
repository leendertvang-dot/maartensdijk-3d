# Meedoen

## Iemand uitnodigen (voor Leendert)

1. Open de repo op GitHub en kies Settings, dan Collaborators.
2. Klik op Add people en vul de gebruikersnaam of het mailadres in.
3. De ander krijgt een mail en kan daarna meteen beginnen.

Codex koppel je in Codex zelf: geef toegang tot `maartensdijk-3d` en laat hem starten vanaf de branch `codex/start`.
Hij leest `AGENTS.md` uit zichzelf.

## Zonder te programmeren

Loopt de site niet soepel? Kies Meer, dan Meet de snelheid, en zet de uitslag in een issue.

Je kent het dorp en ziet iets wat niet klopt. Dat is precies wat we nodig hebben.

1. Loop naar de plek. Kies in de site Meer, dan "Kopieer link naar deze plek".
2. Maak op GitHub een issue aan met die link.
3. Schrijf op wat er anders moet zijn. Een zin per ding, bijvoorbeeld: "Het dak is oranje in plaats van grijs" of
   "Er zitten boven drie ramen, niet twee".

Zet er geen foto's van andermans huis bij, geen huisnummers en geen namen. Geen beelden van Google.

## Met code

1. Kies een taak met de status `Nieuw` uit de [takenlijst](klussen.md) en claim hem eerst. Dan weet iedereen dat jij ermee
   bezig bent. Hoe dat gaat, staat in [AGENTS.md](../AGENTS.md).
2. Maak een branch: `git switch -c jouwnaam/onderwerp`.
3. Lees de basisinstructie in [sdd.md](sdd.md) en daarna [AGENTS.md](../AGENTS.md), met de regels, de mappen en hoe je
   test.
4. Maak een pull request naar `main`. Zet er een plaatje van voor en na bij als je aan het beeld hebt gewerkt.

Houd een pull request klein: een onderwerp per keer. Zo kunnen meer mensen tegelijk werken zonder elkaar in de weg te
zitten.

GitHub controleert de bouw en de opmaak bij elke pull request. Verander je iets in `src/`, `public/` of `test/`, dan loopt
GitHub ook het spel na, op de laptop en als telefoon. Open bij een fout het tabblad **Checks** en klik op de stap die
mislukte. Bij een mislukte speltest staan de beelden een week lang onderaan bij **Artifacts**. Je kunt dezelfde controle
lokaal uitvoeren met Node.js 22.

```
npm ci
npm run build
npx playwright install chromium        # eenmalig
npm test
MOB=1 node test/ui.mjs
npx prettier --check src test "public/*.css" "public/*.html" ".github/workflows/*.yml"
```

Na een nieuwe commit op je branch voert GitHub de controle opnieuw uit.

## Wie werkt waaraan

| Deel                         | Wie    | Waar                                            |
| ---------------------------- | ------ | ----------------------------------------------- |
| Gebouwen, straten, tuinen    | Claude | branch `claude/gebouwen`, map `bouw/`           |
| Site, telefoon, geluid, menu | Codex  | map `src/`, `public/*.css`, `public/index.html` |

Wil je toch aan een gebouw werken terwijl iemand anders daar bezig is, meld het dan eerst in een issue. De gebouwde wereld
in `public/data` kan niet worden samengevoegd.
