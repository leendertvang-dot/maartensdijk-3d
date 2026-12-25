// Rustig rijden met de auto: stapvoets, dorp of vrij. Zit tussen jouw pedalen en de motor en zegt hoe hard de auto mag, en
// hoe vlot hij daar naartoe gaat. Weet niets van beeld, knoppen of toetsen.

const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  KMU = 3.6,
  MACHT = 1.5, // onderin het pedaal regel je fijner dan bovenin
  ZIJ = 4.2, // zo hard hangt hij hooguit in een bocht, in m/s²; is de bocht scherper, dan houdt hij in
  KLEM = 1.2, // zoveel tellen tegen een muur duwen is genoeg
  KIJK = 0.6, // om de zoveel meter kijkt hij of de weg vrij is
  KRUIP = 1.1; // zo hard mag hij altijd, in m/s, ook met zijn neus tegen een heg
export const TIK = 0.24, // korter dan dit is een tik, langer is vasthouden
  DUWTJE = 0.5; // zoveel meter rolt hij na een tik
const VER = 2; // zoveel meter tikken telt hooguit op

/** grens: hoe hard hooguit, en dat stel je bij van laagst tot hoogst. Snelheden in km/u, optrekken (op) en afremmen (af) in m/s² */
export const STANDEN = {
  stap: { grens: 8, laagst: 5, hoogst: 10, per: 1, achteruit: 5, op: 1, af: 1.8 },
  dorp: { grens: 30, laagst: 15, hoogst: 50, per: 5, achteruit: 10, op: 2, af: 2.6 },
  vrij: {}, // geen regeling: het pedaal en de motor doen de rest
};
const VOLGORDE = Object.keys(STANDEN);

export class Tempo {
  /** bewaard = wat bewaar() eerder gaf */
  constructor(bewaard) {
    const { stand, grens } = bewaard || {};
    this.stand = VOLGORDE.includes(stand) ? stand : 'dorp';
    this.grens = {};
    for (const s of VOLGORDE) {
      const w = STANDEN[s];
      if (w.grens) this.grens[s] = klem(Math.round(+grens?.[s]) || w.grens, w.laagst, w.hoogst);
    }
    this.begin();
  }
  /** instappen: hij staat stil tot je iets doet */
  begin() {
    this.duw = 0; // meters die hij na een tik nog rolt; achteruit is min
    this.stil = 0; // zo lang komt hij al niet van zijn plek, stil of tegen een muur
    this.x = this.z = Infinity; // en waar was dat
    this.remt = this.geeft = 0; // zo lang rem je al, of geef je gas
    this.wilTurbo = false;
  }
  bewaar() {
    return { stand: this.stand, grens: this.grens };
  }
  get wat() {
    return STANDEN[this.stand];
  }
  /** hoe hard hooguit, in km/u; niets in de stand vrij */
  get max() {
    return this.grens[this.stand];
  }
  /** een stand rustiger (-1) of vlotter (1); rond = na de laatste weer de eerste. Geeft of er iets veranderde */
  kies(richting, rond) {
    const n = VOLGORDE.length,
      i = VOLGORDE.indexOf(this.stand) + richting,
      s = VOLGORDE[rond ? (i + n) % n : klem(i, 0, n - 1)];
    if (s === this.stand) return false;
    this.stand = s;
    this.los();
    return true;
  }
  /** de doelsnelheid lager (-1) of hoger (1). Geeft of er iets veranderde */
  pas(richting) {
    const { wat, stand } = this;
    if (!wat.grens) return false;
    const was = this.grens[stand];
    this.grens[stand] = klem(was + richting * wat.per, wat.laagst, wat.hoogst);
    return this.grens[stand] !== was;
  }
  /**
   * Een korte tik op gas (1) of rem (-1) als je stilstaat: een duwtje, en dan staat hij weer. Zo zet je hem precies neer. Een tik
   * de andere kant op houdt hem tegen. v is hoe hard je nu gaat, in m/s; rijd je al, dan is een tik gewoon even gas of rem.
   */
  tik(richting, v) {
    if (!this.wat.grens || Math.abs(v) > KRUIP + 0.2) return false;
    // langs nul hoort een pauze: wie een paar keer remt, wil stilstaan en niet achteruit
    if (this.duw * richting < 0 || v * richting < -0.1 || (richting < 0 && !this.duw && this.stil < 0.6)) this.duw = 0;
    else this.duw = klem(this.duw + richting * DUWTJE, -VER, VER);
    this.stil = 0;
    return true;
  }
  /** geen duwtje meer: hij remt af tot hij stilstaat */
  los() {
    this.duw = 0;
  }
  /**
   * Van jouw pedalen naar een doelsnelheid. Zet i.tempo = { doel, op, af } voor Auto; laat dat leeg als je zelf remt of vrij
   * rijdt, want dan doet de auto precies wat je pedalen zeggen.
   */
  stuur(i, auto, dt) {
    const { wat } = this,
      { v } = auto;
    i.tempo = null;
    if (!wat.grens) return;
    // de turbo hoort bij vrij rijden
    if (i.turbo && !this.wilTurbo) this.opTurbo?.();
    this.wilTurbo = !!i.turbo;
    i.turbo = 0;
    if (Math.hypot(auto.x - this.x, auto.z - this.z) > 0.2) [this.x, this.z, this.stil] = [auto.x, auto.z, 0];
    else this.stil += dt;
    this.remt = i.rem > 0 ? this.remt + dt : 0;
    this.geeft = i.gas > 0 ? this.geeft + dt : 0;
    this.duw -= Math.abs(v * dt) < Math.abs(this.duw) ? v * dt * (v * this.duw > 0) : this.duw;
    if (Math.abs(this.duw) < 0.03 || i.hand || this.remt > TIK || this.geeft > TIK || this.stil > KLEM) this.duw = 0;
    if (i.hand || (i.rem > 0 && v > 0.4) || (i.gas > 0 && v < -0.4)) {
      // zelf remmen gaat voor. Een toets is meteen vol, dus de rem komt in een kwart tel op: een tik is geen schok
      i.rem = Math.min(i.rem, 0.3 + this.remt * 3);
      return;
    }
    // naar het eind van een duwtje toe steeds langzamer
    let doel = klem(this.duw * 1.3, -KRUIP, KRUIP),
      { op } = wat;
    if (i.gas > 0) {
      doel = Math.max(doel, (this.max / KMU) * i.gas ** MACHT);
      op *= 0.5 + 0.5 * i.gas;
    } else if (i.rem > 0) doel = (-wat.achteruit / KMU) * i.rem ** MACHT;
    const scherp = Math.tan(Math.abs(auto.stuur)),
      kan = Math.min(
        scherp > 0.02 ? Math.sqrt((ZIJ * auto.wat.basis) / scherp) : 99,
        this.zicht(auto, Math.sign(doel)),
      );
    // wie veel te hard komt aanrijden, bijvoorbeeld uit de stand vrij, remt eerst flink
    const af = wat.af + klem((v - this.max / KMU - 2) / 2, 0, 3.5);
    i.tempo = { doel: klem(doel, -kan, kan), op, af };
  }
  /**
   * Hoe hard kun je hier rijden als je zo blijft sturen? Staat er iets in de weg, dan houdt hij op tijd in, zoals je zelf ook
   * doet voor een bocht, een krap straatje of een geparkeerde auto. Helemaal stoppen doet hij niet, dat blijft aan jou.
   */
  zicht(auto, kant) {
    if (!kant) return 99;
    const { af } = this.wat,
      ver = auto.v ** 2 / (1.3 * af) + 2,
      draai = (Math.tan(auto.stuur) / auto.wat.basis) * KIJK * kant;
    let { x, z, kijk } = auto;
    for (let d = KIJK; d < ver; d += KIJK) {
      kijk += draai;
      x -= Math.sin(kijk) * KIJK * kant;
      z -= Math.cos(kijk) * KIJK * kant;
      if (auto.vast(x, z, kijk).length) return Math.max(KRUIP, Math.sqrt(1.3 * af * Math.max(0, d - KIJK - 0.3)));
    }
    return 99;
  }
}
