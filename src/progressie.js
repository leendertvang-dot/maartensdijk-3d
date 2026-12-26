// Spelvoortgang: geld, missies en voertuigen. De spelwereld gebruikt alleen deze kleine opslaglaag.
export const VOERTUIGEN = {
  fiets: { naam: 'Fiets', prijs: 40 },
  auto: { naam: 'Auto', prijs: 180 },
  trekker: { naam: 'Trekker', prijs: 350 },
  heli: { naam: 'Helikopter', prijs: 1200 },
  f35: { naam: 'F-35', prijs: 5000 },
  chinook: { naam: 'Chinook', prijs: 3000 },
};

export const MISSIE = { balen: 8, geld: 250 },
  BAAL = { geleend: 25, eigen: 40 }, // voor elke baal daarna
  RACE = [100, 60, 40, 20], // eerste, tweede, derde en verder
  STER = 30, // per ster in het ringenspel en in de trein
  SAMEN = 50, // race of ringen via internet
  EERSTE = 150; // eenmalig, voor een parcours dat je wint of een level dat je haalt

export const MISSIES = {
  lopen: { doel: 100, loon: 40 },
  balen: { doel: MISSIE.balen, loon: MISSIE.geld },
  kipper: { doel: 1, loon: 120 },
  maaier: { doel: 1000, loon: 150 },
  hark: { doel: 1000, loon: 180 },
  pers: { doel: 4, loon: 200 },
};
const aantal = (n) => (Number.isSafeInteger(n) && n >= 0 ? n : 0);

export class Progressie {
  constructor({ bewaar, beloonKlus = () => {} } = {}) {
    this.bewaar = bewaar;
    this.beloonKlus = beloonKlus;
    this.betaald = 0;
    const oud = bewaar?.lees('progressie', null);
    this.staat = {
      geld: aantal(oud?.geld),
      voertuigen: Array.isArray(oud?.voertuigen)
        ? [...new Set(oud.voertuigen.filter((v) => typeof v === 'string' && Object.hasOwn(VOERTUIGEN, v)))]
        : [],
      missies: oud?.missies && typeof oud.missies === 'object' && !Array.isArray(oud.missies) ? oud.missies : {},
      stand: {},
    };
    this.stand = this.staat.stand;
    for (const id of Object.keys(MISSIES)) this.stand[id] = aantal(oud?.stand?.[id]);
    if (this.voltooid('balen')) this.stand.balen = MISSIE.balen;
    this.afstand = this.stand.lopen;
  }
  bewaarNu() {
    this.bewaar?.zet('progressie', this.staat);
  }
  get geld() {
    return this.staat.geld;
  }
  eigen(soort) {
    return this.staat.voertuigen.includes(soort);
  }
  leenbaar(soort) {
    return soort === 'trekker';
  }
  mag(soort) {
    return this.eigen(soort) || this.leenbaar(soort);
  }
  voltooid(id) {
    return !!this.staat.missies[id];
  }
  verdien(bedrag) {
    if (!Number.isSafeInteger(bedrag) || bedrag <= 0 || !Number.isSafeInteger(this.geld + bedrag)) return;
    this.staat.geld += bedrag;
    this.bewaarNu();
  }
  koop(soort) {
    if (typeof soort !== 'string' || !Object.hasOwn(VOERTUIGEN, soort)) return false;
    const v = VOERTUIGEN[soort];
    if (!v || this.eigen(soort) || this.geld < v.prijs) return false;
    this.staat.geld -= v.prijs;
    this.staat.voertuigen.push(soort);
    this.bewaarNu();
    return true;
  }
  // De teller van de balen begint elk bezoek opnieuw. Alleen wat erbij komt telt mee.
  // Ook een halve eerste lading blijft bewaard als je het spel tussendoor sluit.
  balen(gebracht) {
    if (!Number.isSafeInteger(gebracht) || gebracht < 0) return null;
    let bij = gebracht - this.betaald;
    this.betaald = gebracht;
    if (bij <= 0) return null;
    let missie = false;
    if (!this.voltooid('balen')) {
      const eerste = Math.min(bij, MISSIE.balen - this.stand.balen);
      this.stand.balen += eerste;
      bij -= eerste;
      if (this.stand.balen < MISSIE.balen) {
        this.bewaarNu();
        return null;
      }
      this.staat.missies.balen = { beloning: MISSIE.geld, op: Date.now() };
      missie = true;
    }
    const geld = (missie ? MISSIE.geld : 0) + bij * (this.eigen('trekker') ? BAAL.eigen : BAAL.geleend);
    this.verdien(geld);
    return { missie, geld };
  }
  loop(meters) {
    const { doel } = MISSIES.lopen;
    if (this.afstand >= doel || !Number.isFinite(meters) || meters <= 0) return;
    this.afstand = Math.min(doel, this.afstand + meters);
    this.tel('lopen', this.afstand);
  }
  erf(gedaan) {
    for (const id of Object.keys(gedaan))
      if (id !== 'lopen' && id !== 'balen' && Object.hasOwn(MISSIES, id)) this.tel(id, gedaan[id]);
  }
  tel(id, n) {
    const nu = aantal(Math.floor(n)),
      was = this.stand[id];
    if (nu <= was) return;
    const { doel, loon } = MISSIES[id];
    const bij = (Math.floor(nu / doel) - Math.floor(was / doel)) * loon;
    if (!Number.isSafeInteger(this.geld + bij)) return;
    this.stand[id] = nu;
    this.staat.geld += bij;
    this.bewaarNu();
    if (bij) this.beloonKlus(id, bij);
  }
  /** Een race uitgereden: hoe beter je plaats, hoe meer, en de eerste keer winnen telt extra. Geeft wat je verdient. */
  race(n, plaats, samen = false) {
    if (samen) return this.beloon(SAMEN);
    return this.beloon(RACE[plaats - 1] ?? RACE.at(-1), plaats === 1 && 'race' + n);
  }
  /** Een level van het ringenspel gevlogen, met 0 tot 3 sterren */
  ringen(n, sterren, samen = false) {
    if (samen) return this.beloon(SAMEN);
    return this.beloon(sterren * STER, sterren > 0 && 'ringen' + n);
  }
  /** Een rit als machinist, met 1 tot 3 sterren */
  trein(n, sterren) {
    return this.beloon(sterren * STER, 'trein' + n);
  }
  beloon(geld, eerste) {
    if (eerste && !this.voltooid(eerste)) {
      this.staat.missies[eerste] = { beloning: EERSTE, op: Date.now() };
      geld += EERSTE;
    }
    if (geld) this.verdien(geld);
    return geld;
  }
}
