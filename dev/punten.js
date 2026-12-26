// Bewaar alleen een spelpositie en een korte omschrijving in deze browser.
export function verbeterpunten(lees, ga, [west, zuid, oost, noord]) {
  const sleutel = 'maartensdijk.dev.punten.1';
  const lijst = document.querySelector('#punten'),
    veld = document.querySelector('#notitie'),
    status = document.querySelector('#status');
  let punten = [];
  let lokaal = false;
  function laad() {
    if (lokaal) return true;
    let tekst;
    try {
      tekst = localStorage.getItem(sleutel);
    } catch {
      lokaal = true;
      return true;
    }
    try {
      const data = JSON.parse(tekst ?? '[]');
      if (
        !Array.isArray(data) ||
        !data.every((p) => p && typeof p.naam === 'string' && [p.x, p.z, p.kijk, p.hoogte, p.y].every(Number.isFinite))
      )
        throw Error();
      punten = data;
      return true;
    } catch {
      status.textContent = 'Opgeslagen punten zijn onleesbaar en blijven bewaard.';
      return false;
    }
  }
  const venster = document.querySelector('#kaartvenster'),
    kaart = document.querySelector('#dorp'),
    hier = document.querySelector('#hier'),
    keuzes = document.querySelector('#vindplek');
  function plaats(element, p) {
    const u = (p.x - west) / (oost - west),
      v = (noord + p.z) / (noord - zuid);
    element.hidden = u < 0 || u > 1 || v < 0 || v > 1;
    element.style.left = u * 100 + '%';
    element.style.top = v * 100 + '%';
  }
  function spring(p) {
    venster.close();
    ga(p);
  }
  document.querySelector('#sluitkaart').onclick = () => venster.close();
  kaart.onclick = (e) => {
    if (e.target.closest('button')) return;
    const r = kaart.getBoundingClientRect();
    const x = west + ((e.clientX - r.left) / r.width) * (oost - west);
    const z = ((e.clientY - r.top) / r.height) * (noord - zuid) - noord;
    spring({ x, z, y: 40, kijk: 0, hoogte: -1.35 });
  };
  function tekenKaart() {
    plaats(hier, lees());
    document.querySelector('#uitleg').textContent =
      (hier.hidden ? 'Je bent buiten de kaart.' : 'Blauw is je huidige plek.') +
      ' Kies een geel nummer of klik op de kaart om erheen te vliegen.';
    kaart.querySelectorAll('button').forEach((b) => b.remove());
    keuzes.replaceChildren();
    punten.forEach((p, i) => {
      const b = document.createElement('button');
      b.textContent = i + 1 + ' · ' + p.naam;
      b.onclick = () => spring(p);
      keuzes.append(b);
      const stip = document.createElement('button');
      stip.textContent = String(i + 1);
      stip.title = p.naam;
      stip.setAttribute('aria-label', 'Ga naar ' + p.naam);
      stip.onclick = () => spring(p);
      plaats(stip, p);
      kaart.append(stip);
    });
  }
  document.querySelector('#openkaart').onclick = () => {
    tekenKaart();
    venster.showModal();
  };
  function ververs() {
    toon();
    if (venster.open) tekenKaart();
  }
  window.addEventListener('storage', (e) => {
    if (!lokaal && (e.key === sleutel || e.key === null) && laad()) ververs();
  });
  // Lees binnen het slot opnieuw, ook als het andere tabblad net heeft opgeslagen.
  function wijzig(doe) {
    const pasAan = () => {
      if (!laad()) return;
      doe();
      if (lokaal) {
        status.textContent = 'Alleen in dit tabblad bewaard.';
        ververs();
        return;
      }

      try {
        localStorage.setItem(sleutel, JSON.stringify(punten));
        status.textContent = 'Opgeslagen in deze browser.';
      } catch {
        lokaal = true;
        status.textContent = 'Opslaan lukt niet. Wijzigingen gelden alleen tot je de pagina sluit.';
      }
      ververs();
    };
    if (navigator.locks) return navigator.locks.request(sleutel, pasAan);
    pasAan();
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
        wijzig(() => {
          const i = punten.findIndex((q) => JSON.stringify(q) === JSON.stringify(p));
          if (i >= 0) punten.splice(i, 1);
        });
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
    const punt = { ...lees(), naam, id: crypto.randomUUID() };
    wijzig(() => {
      punten.push(punt);
      if (veld.value.trim() === naam) veld.value = '';
    });
  };
  laad();
  toon();
}
