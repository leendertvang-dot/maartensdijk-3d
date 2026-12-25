// Zeer hoog is op elk apparaat de standaard. Haalt een apparaat de start daarmee niet (de grafische kaart stopt, of de
// browser gooit het tabblad weg), dan begint het de volgende keer een stand lager. Een eigen keuze gaat altijd voor.
const DUUR = 30000; // zo lang moet het goed gaan

export function startproef(bewaar) {
  let klok = 0;
  const gehaald = () => {
    if (!klok) return;
    clearTimeout(klok);
    klok = 0;
    bewaar.zet('zwaar', false);
  };
  // wie in die tijd zelf weggaat of naar een andere app kijkt, heeft niets stukgemaakt
  addEventListener('pagehide', gehaald);
  document.addEventListener('visibilitychange', () => document.hidden && gehaald());
  return {
    /** is een eerdere start op Zeer hoog mislukt? */
    teZwaar: () => bewaar.lees('zwaar', false) === true,
    begin() {
      if (document.hidden) return;
      bewaar.zet('zwaar', true);
      klok = setTimeout(gehaald, DUUR);
    },
    mislukt() {
      clearTimeout(klok);
      klok = 0;
      // op de achtergrond neemt een telefoon de grafische kaart ook wel eens af, dat zegt niets
      if (!document.hidden) bewaar.zet('zwaar', true);
    },
  };
}
