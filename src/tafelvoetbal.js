// Tafelvoetbal: de bal, de stangen en een tegenstander. Rekent alles uit in meters op de tafel en weet niets van beeld, geluid of
// knoppen. x = naar het doel van de ander, y = van jou af als je aan de lange kant staat. Jij schuift al je stangen tegelijk.

export const VELD = { x: 0.6, y: 0.34, doel: 0.102 };
export const BAL = 0.0175;
/** hoe breed en dik een voetje is, en hoe hoog de stang boven het veld zit */
export const POP = { breed: 0.014, dik: 0.009, hoog: 0.085 };
export const WINST = 5;
const rij = (n, tussen) => Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * tussen),
  stang = (x, van, n, tussen, uit) => ({ x, van, poppen: rij(n, tussen), uit });
/** van = 0 is van jou, 1 van de ander; uit = zo ver schuift hij naar elke kant */
export const STANGEN = [
  stang(-0.525, 0, 1, 0, 0.11),
  stang(-0.375, 0, 2, 0.23, 0.19),
  stang(-0.225, 1, 3, 0.19, 0.125),
  stang(-0.075, 0, 5, 0.118, 0.08),
  stang(0.075, 1, 5, 0.118, 0.08),
  stang(0.225, 0, 3, 0.19, 0.125),
  stang(0.375, 1, 2, 0.23, 0.19),
  stang(0.525, 1, 1, 0, 0.11),
];
const STAP = 1 / 480,
  TRAP = 0.2, // zo lang duurt een trap, in seconden
  RAAK = [0.03, 0.12], // en in dit stuk ervan raakt het voetje de bal
  VOOR = 0.062, // zo ver voor de stang kan hij erbij
  ACHTER = 0.045,
  HARD = 2.7,
  klem = (v, a, b) => Math.max(a, Math.min(b, v));

export class Tafelvoetbal {
  /** kans = een getal van 0 tot 1, elke keer een ander; kracht = hoe goed de ander is */
  constructor(kans = Math.random, kracht = 0.5) {
    this.kans = kans;
    this.kracht = kracht;
    this.stangen = STANGEN.map((s) => ({ ...s, y: 0, trap: 9, wacht: 0, mis: 0 }));
    this.bal = { x: 0, y: 0, vx: 0, vy: 0, rol: 0 };
    this.begin();
  }
  begin() {
    this.stand = [0, 0];
    this.klaar = false;
    this.schuif = 0; // waar jouw stangen staan, van -1 tot 1
    this.aftrap(this.kans() < 0.5 ? 0 : 1);
  }
  /** de bal komt door het gat in de zijkant en rolt naar wie hem mag hebben */
  aftrap(voor) {
    const kant = this.kans() < 0.5 ? -1 : 1;
    Object.assign(this.bal, {
      x: 0,
      y: kant * (VELD.y - BAL - 0.002),
      vx: (voor ? 1 : -1) * (0.1 + 0.08 * this.kans()),
      vy: -kant * (0.5 + 0.25 * this.kans()),
    });
    this.wacht = 0.9; // even op je plek gaan staan
    this.stil = this.saai = 0;
  }
  /** jouw trap; hij geldt voor al je stangen */
  schiet() {
    if (this.klaar || this.stangen[0].trap < TRAP) return false;
    for (const s of this.stangen) if (!s.van) s.trap = 0;
    return true;
  }
  /** hoe ver een stang gedraaid is, in radialen: eerst een stukje naar achteren, dan door */
  static hoek(s) {
    const t = s.trap / TRAP;
    if (t >= 1.6) return 0;
    const h = t < 0.15 ? (-0.5 * t) / 0.15 : t < 0.5 ? -0.5 + (1.7 * (t - 0.15)) / 0.35 : (1.2 * (1.6 - t)) / 1.1;
    return s.van ? -h : h;
  }
  /** de ander: elke stang schuift naar de bal, met een kleine fout, en trapt als hij erbij kan */
  denk(s, dt) {
    const { bal, kracht } = this;
    if ((s.wacht -= dt) < 0) {
      s.wacht = 0.18 + 0.25 * this.kans();
      s.mis = (this.kans() - 0.5) * (0.075 / kracht);
    }
    // waar komt de bal langs deze stang?
    const dx = s.x - bal.x,
      over = bal.vx * dx > 0 ? Math.min(0.35, dx / bal.vx) : 0,
      y = klem(bal.y + bal.vy * over * 0.7, -VELD.y, VELD.y) + s.mis;
    // de pop die er het makkelijkst bij kan
    let wil = 0,
      best = 9;
    for (const p of s.poppen) {
      const d = klem(y - p, -s.uit, s.uit),
        fout = Math.abs(p + d - y) * 5 + Math.abs(d - s.y);
      if (fout < best) [best, wil] = [fout, d];
    }
    const dichtbij = Math.abs(dx) < 0.32 ? 1 : 0.45;
    s.y += klem(wil - s.y, -dt * 0.5 * dichtbij * kracht, dt * 0.5 * dichtbij * kracht);
    const v = s.x - bal.x; // plus = de bal ligt voor hem
    if (s.trap > TRAP * 2 && v > -ACHTER && v < VOOR && s.poppen.some((p) => Math.abs(p + s.y - bal.y) < 0.026)) {
      s.twijfel = (s.twijfel ?? 0.06 + (0.3 * this.kans()) / kracht) - dt;
      if (s.twijfel < 0) {
        s.trap = 0;
        s.twijfel = undefined;
      }
    }
  }
  /** een beeld verder; duw = hoe hard je schuift, van -1 tot 1. Geeft wat er gebeurde: ['tik', hard], ['trap', hard], ['doel', wie], ['nieuw'] */
  tik(dt, duw = 0) {
    const uit = [];
    this.schuif = klem(this.schuif + duw * dt, -1, 1);
    for (let t = Math.min(dt, 0.1); t > 1e-6; t -= STAP) this.stap(Math.min(t, STAP), uit);
    return uit;
  }
  stap(dt, uit) {
    const { bal, stangen } = this;
    for (const s of stangen) {
      const was = s.y;
      s.trap += dt;
      if (s.van) this.klaar || this.denk(s, dt);
      else s.y = this.schuif * s.uit;
      s.vy = (s.y - was) / dt;
    }
    if (this.klaar || (this.wacht -= dt) > 0) return;
    const hard = Math.hypot(bal.vx, bal.vy);
    if (hard > 0) {
      const w = Math.max(0, hard - (0.12 + 0.16 * hard) * dt) / hard;
      bal.vx *= w;
      bal.vy *= w;
    }
    bal.x += bal.vx * dt;
    bal.y += bal.vy * dt;
    bal.rol += hard * dt;
    // de lange kanten
    const ry = VELD.y - BAL;
    if (Math.abs(bal.y) > ry) {
      bal.y = Math.sign(bal.y) * ry;
      if (Math.abs(bal.vy) > 0.15) uit.push(['tik', Math.min(1, Math.abs(bal.vy) / 2)]);
      bal.vy *= -0.72;
    }
    // de korte kanten, met het doel in het midden
    const rx = VELD.x - BAL;
    if (Math.abs(bal.x) > rx) {
      if (Math.abs(bal.y) < VELD.doel - BAL * 0.6) {
        if (Math.abs(bal.x) > VELD.x + BAL) return this.doel(bal.x > 0 ? 0 : 1, uit);
      } else {
        bal.x = Math.sign(bal.x) * rx;
        if (Math.abs(bal.vx) > 0.15) uit.push(['tik', Math.min(1, Math.abs(bal.vx) / 2)]);
        bal.vx *= -0.72;
        // in de hoek loopt het veld iets op, dus hij rolt weer naar het midden
        bal.vy -= Math.sign(bal.y) * 0.06;
      }
    }
    for (const s of stangen) this.raak(s, uit);
    // ligt hij stil waar niemand bij kan, dan krijgt de tafel een duwtje
    this.stil = Math.hypot(bal.vx, bal.vy) < 0.05 ? this.stil + dt : 0;
    if (this.stil > 1.1) {
      this.stil = 0;
      bal.vx += (this.kans() - 0.5) * 0.7;
      bal.vy += (this.kans() - 0.5) * 0.7;
      uit.push(['tik', 0.6]);
    }
    // blijft hij ergens heen en weer hobbelen, dan komt er een nieuwe bal
    if ((this.saai += dt) > 7) {
      this.aftrap(this.kans() < 0.5 ? 0 : 1);
      uit.push(['nieuw']);
    }
  }
  raak(s, uit) {
    const { bal } = this,
      heen = s.van ? -1 : 1,
      d = (bal.x - s.x) * heen;
    if (d < -ACHTER || d > VOOR) return;
    const schopt = s.trap >= RAAK[0] && s.trap <= RAAK[1];
    for (const p of s.poppen) {
      const dy = bal.y - p - s.y;
      if (Math.abs(dy) > POP.breed + BAL) continue;
      if (schopt) {
        if (bal.vx * heen > 1.5) continue; // net geraakt
        // schuin geraakt gaat hij schuin weg, en een schuivende stang geeft effect mee
        const v = HARD * (0.85 + 0.3 * this.kans()) * (s.van ? 0.9 : 1);
        bal.vx = heen * v;
        bal.vy = klem(dy * 34 + s.vy * 0.6, -1.5, 1.5);
        bal.x = Math.max(d, POP.dik + BAL) * heen + s.x;
        uit.push(['trap', 1]);
        this.saai = 0;
        return;
      }
      // naar achteren gedraaid of net door: de bal kan eronderdoor
      if (s.trap < RAAK[0]) continue;
      if (Math.abs(d) >= POP.dik + BAL) continue;
      // een blokje: aan de voor- of achterkant terug, of opzij weg
      const hoekig = Math.abs(dy) - POP.breed;
      if (hoekig > 0 && Math.hypot(hoekig, Math.max(0, Math.abs(d) - POP.dik)) > BAL) continue;
      if (Math.abs(d) - POP.dik >= hoekig) {
        const kant = Math.sign(d) || 1;
        bal.x = s.x + kant * heen * (POP.dik + BAL);
        if (bal.vx * kant * heen < 0) {
          if (Math.abs(bal.vx) > 0.2) uit.push(['tik', Math.min(1, Math.abs(bal.vx) / 3)]);
          bal.vx *= -0.3;
          bal.vy = bal.vy * 0.6 + dy * 6;
        }
      } else {
        const kant = Math.sign(dy) || 1;
        bal.y = klem(p + s.y + kant * (POP.breed + BAL), BAL - VELD.y, VELD.y - BAL);
        if ((bal.vy - s.vy) * kant < 0) bal.vy = s.vy - (bal.vy - s.vy) * 0.3;
      }
      return;
    }
  }
  doel(wie, uit) {
    this.stand[wie]++;
    uit.push(['doel', wie]);
    if (this.stand[wie] >= WINST) {
      this.klaar = true;
      uit.push(['klaar', wie]);
      this.bal.vx = this.bal.vy = 0;
    } else this.aftrap(wie ? 0 : 1);
  }
}
