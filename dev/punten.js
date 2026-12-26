// Bewaar alleen een spelpositie en een korte omschrijving in deze browser.
export function verbeterpunten(lees, ga) {
  const sleutel = 'maartensdijk.dev.punten.1';
  const lijst = document.querySelector('#punten'),
    veld = document.querySelector('#notitie'),
    status = document.querySelector('#status');
  let punten = [];
  try {
    const data = JSON.parse(localStorage.getItem(sleutel) || '[]');
    if (Array.isArray(data))
      punten = data.filter(
        (p) => p && typeof p.naam === 'string' && [p.x, p.z, p.kijk, p.hoogte, p.y].every(Number.isFinite),
      );
  } catch {
    status.textContent = 'Opgeslagen punten konden niet worden gelezen.';
  }
  function bewaar() {
    try {
      localStorage.setItem(sleutel, JSON.stringify(punten));
      status.textContent = 'Opgeslagen in deze browser.';
    } catch {
      status.textContent = 'Opslaan lukt niet. Wijzigingen gelden alleen tot je de pagina sluit.';
    }
    toon();
  }
  function toon() {
    lijst.replaceChildren();
    for (const p of punten) {
      const rij = document.createElement('div'),
        knop = document.createElement('button'),
        weg = document.createElement('button');
      knop.textContent = p.naam;
      knop.title = 'X ' + p.x.toFixed(1) + ' · Z ' + p.z.toFixed(1);
      knop.onclick = () => ga(p);
      weg.textContent = '×';
      weg.setAttribute('aria-label', 'Verwijder ' + p.naam);
      weg.onclick = () => {
        punten = punten.filter((q) => q !== p);
        bewaar();
      };
      rij.append(knop, weg);
      lijst.append(rij);
    }
  }
  document.querySelector('#markeer').onclick = () => {
    const naam = veld.value.trim();
    if (!naam) {
      veld.focus();
      status.textContent = 'Beschrijf eerst wat beter kan.';
      return;
    }
    punten.push({ ...lees(), naam });
    veld.value = '';
    bewaar();
  };
  toon();
}
