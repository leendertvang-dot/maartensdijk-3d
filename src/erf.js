// Het erf achter de boerderij: waar elke machine zijn vaste plek heeft, waar de trekker staat om iets aan te koppelen, en
// hoeveel werk er is gedaan. Alleen rekenen; de knoppen staan in erfklus.js.
const MIDDEN = [-30, -157], // x en z, in het midden van de rij
  SCHUIN = (13 * Math.PI) / 180, // de sloot erachter loopt schuin
  TUSSEN = 6, // meter van machine tot machine
  ver = 140; // verder weg teken je een machine op zijn plek niet

const c = Math.cos(SCHUIN),
  s = Math.sin(SCHUIN);

/** van de maten van het erf naar het dorp: a = langs de rij naar het oosten, b = van de sloot af het erf op */
export const uit = (a, b) => [MIDDEN[0] + c * a + s * b, MIDDEN[1] - s * a + c * b];
/** en terug */
export const naar = (x, z) => {
  const dx = x - MIDDEN[0],
    dz = z - MIDDEN[1];
  return [c * dx - s * dz, s * dx + c * dz];
};
const richting = (a, b) => Math.atan2(-(c * a + s * b), -(c * b - s * a)),
  HET_ERF_OP = richting(0, 1);

/** hier staat de trekker als er op zijn eigen plek geen ruimte is: [x, z, kijk], met de neus naar de brug over de sloot */
export const START = [...uit(4, 13), richting(1, 0)];
/** de machines, van west naar oost */
export const MACHINES = ['balen', 'kipper', 'maaier', 'hark', 'pers'];

/** sta je op het erf? ruim = zoveel meter erbij */
export function opErf(x, z, ruim = 0) {
  const [a, b] = naar(x, z);
  return a > -22 - ruim && a < 24 + ruim && b > -5 - ruim && b < 20 + ruim;
}
/** plek van machine n: midden tussen zijn wielen, met de dissel het erf op */
export function plek(n) {
  const [x, z] = uit((n - (MACHINES.length - 1) / 2) * TUSSEN, 0);
  return { x, z, kijk: HET_ERF_OP };
}

export class Erf {
  /** staat = wat er de vorige keer al gedaan was, per machine */
  constructor(staat = {}) {
    this.gedaan = Object.fromEntries(MACHINES.map((m) => [m, Number.isFinite(staat?.[m]) ? Math.max(0, staat[m]) : 0]));
    this.was = {};
  }
  /** zet een machine die los staat op zijn eigen plek */
  zet(naam, W) {
    W.toon(true);
    W.zetOpzij?.(0);
    W.laag = 0;
    W.verzet(plek(MACHINES.indexOf(naam)));
    W.gerold = 0;
    W.sprong = true;
    W.ver = ver;
  }
  /** stand van de tellers van dit bezoek; geeft of er iets bij kwam */
  tel(nu) {
    let meer = false;
    for (const m of MACHINES) {
      const bij = nu[m] - (this.was[m] ?? nu[m]);
      this.was[m] = nu[m];
      // balen kunnen ook weer van hun plek, dat telt niet terug
      if (bij > 0) {
        this.gedaan[m] += bij;
        meer = true;
      }
    }
    return meer;
  }
}
