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

const standaard = () => ({ geld: 0, voertuigen: [], missies: {} });

export class Progressie {
  constructor({ bewaar } = {}) {
    this.bewaar = bewaar;
    this.betaald = 0; // zoveel balen van dit bezoek zijn al betaald
    this.staat = { ...standaard(), ...(bewaar?.lees('progressie', {}) || {}) };
    this.staat.voertuigen = [...new Set(this.staat.voertuigen || [])];
    this.staat.missies = this.staat.missies || {};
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
    // Tot de eerste missie is elk voertuig een tijdelijke leenrit. Daarna bepaalt de shop welke voertuigen je echt bezit.
    // De trekker blijft altijd te leen, anders kun je geen balen meer rijden en dus niets verdienen.
    return !!soort && (soort === 'trekker' || !this.voltooid('balen'));
  }
  voltooid(id) {
    return !!this.staat.missies[id];
  }
  verdien(bedrag) {
    this.staat.geld += Math.max(0, Math.round(bedrag));
    this.bewaarNu();
  }
  koop(soort) {
    const v = VOERTUIGEN[soort];
    if (!v || this.eigen(soort) || this.geld < v.prijs) return false;
    this.staat.geld -= v.prijs;
    this.staat.voertuigen.push(soort);
    this.bewaarNu();
    return true;
  }
  /**
   * Hoeveel balen je sinds het openen van het spel thuisbracht. De eerste acht zijn samen een missie, die een keer betaalt.
   * Daarna levert elke baal geld op, met je eigen trekker meer. Geeft { missie, geld }, of null als er niets bij kwam.
   */
  balen(gebracht) {
    if (gebracht < this.betaald) this.betaald = gebracht; // het hooiland is opnieuw begonnen
    let missie = false,
      geld = 0;
    if (!this.voltooid('balen')) {
      if (gebracht < MISSIE.balen) return null;
      this.staat.missies.balen = { beloning: MISSIE.geld, op: Date.now() };
      this.betaald = MISSIE.balen;
      missie = true;
      geld = MISSIE.geld;
    }
    geld += (gebracht - this.betaald) * (this.eigen('trekker') ? BAAL.eigen : BAAL.geleend);
    this.betaald = gebracht;
    if (!geld) return null;
    this.verdien(geld);
    return { missie, geld };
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
