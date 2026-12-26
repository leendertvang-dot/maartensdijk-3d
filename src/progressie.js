// Spelvoortgang: geld, missies en voertuigen. De spelwereld gebruikt alleen deze kleine opslaglaag.
export const VOERTUIGEN = {
  fiets: { naam: 'Fiets', prijs: 40 },
  auto: { naam: 'Auto', prijs: 180 },
  trekker: { naam: 'Trekker', prijs: 350 },
  heli: { naam: 'Helikopter', prijs: 1200 },
  f35: { naam: 'F-35', prijs: 5000 },
  chinook: { naam: 'Chinook', prijs: 3000 },
};

const standaard = () => ({ geld: 0, voertuigen: [], missies: {} });

export class Progressie {
  constructor({ bewaar, melding = () => {} } = {}) {
    this.bewaar = bewaar;
    this.melding = melding;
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
    // Tot de eerste missie is elk voertuig een tijdelijke leenrit. Daarna gaat de shop
    // bepalen welke voertuigen je echt bezit.
    return !!soort && !this.voltooid('balen');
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
  /** Geef de balenmissie precies één keer uit, ook wanneer dezelfde opslag opnieuw wordt geladen. */
  balen(gebracht) {
    if (gebracht < 8 || this.voltooid('balen')) return false;
    this.staat.missies.balen = { beloning: 250, op: Date.now() };
    this.verdien(250);
    this.melding('Missie voltooid: balen afgeleverd. Je krijgt €250.', 4200);
    return true;
  }
}
