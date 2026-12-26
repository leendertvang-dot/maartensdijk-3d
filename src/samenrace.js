// Tegen elkaar racen of ringen vliegen via internet, het rekenwerk: uitnodigen, samen starten en wie waar ligt.
// Iedereen stuurt steeds zijn eigen briefje rond. Raakt er een zoek, dan maakt het volgende het goed.
// Weet niets van het internet, de pagina of het beeld.

/** hoe ver iemand is met deze race */
export const FASE = { laadt: 1, klaar: 2, rijdt: 3, binnen: 4, weg: 5 };
/** vanaf dit nummer is een parcours een level van het ringenspel; daar telt niet hoe ver je bent, maar je punten */
export const RINGEN = 50;
const LANG = 7,
  AFTEL = 3500, // zoveel ms na het startsein begint de race
  GEDULD = 25000, // zo lang wacht wie uitnodigt op de anderen
  ALLEEN = 60000,
  VAST = 1000, // zoveel ms voor de start ligt het moment vast
  BEURT = 200,
  RUSTIG = 1000;

// een briefje: welke race (wie nodigde uit en de hoeveelste), parcours, fase, start op de klok van wie uitnodigde,
// hoe ver je bent in meters (of je punten) en je eindtijd in seconden
const VAN = 0,
  KEER = 1,
  BAAN = 2,
  STAAT = 3,
  START = 4,
  VER = 5,
  TIJD = 6;

/** een briefje van een ander nakijken */
export function keurBriefje(b) {
  if (!Array.isArray(b) || b.length !== LANG || !b.every(Number.isFinite)) return null;
  if (![VAN, KEER, BAAN, STAAT].every((i) => Number.isInteger(b[i]) && b[i] >= 0)) return null;
  if (b[VAN] > 5 || b[BAAN] > 99 || b[STAAT] < 1 || b[STAAT] > 5) return null;
  if (b[START] < 0 || Math.abs(b[VER]) > 1e5 || b[TIJD] < 0 || b[TIJD] > 36000) return null;
  return b;
}

export class SamenRace {
  /**
   * op = seintjes: nodig(id, n) of nodig(null) als de uitnodiging vervalt, start() = aftellen begint, af(reden) = de race
   * gaat niet door ('niemand', 'gestopt' of 'telaat').
   * klok(id) = onze klok min die van een ander, in ms
   */
  constructor(op, klok) {
    Object.assign(this, { op, klok });
    this.keer = 0;
    this.leeg();
  }
  /** de kamer is dicht, of je bent eruit */
  leeg() {
    const wachtte = this.bezig && this.begint === null,
      { vraag } = this;
    this.ik = null; // mijn eigen briefje
    this.id = null;
    this.A = new Map(); // briefjes van de anderen
    this.vraag = null; // [van, keer, baan] van een open uitnodiging
    this.gezien = new Set(); // uitnodigingen waar al op geantwoord is
    this.begint = null; // op onze eigen klok
    this.vanaf = null;
    this.T = 0;
    if (vraag) this.op.nodig?.(null);
    if (wachtte) this.op.af?.('gestopt');
  }
  /** loopt er een race waar ik nog in zit? */
  get bezig() {
    return !!this.ik && this.ik[STAAT] < FASE.binnen;
  }
  hoort(b) {
    return !!this.ik && b[VAN] === this.ik[VAN] && b[KEER] === this.ik[KEER];
  }
  /** iedereen die meedoet, zonder mij */
  get anderen() {
    return [...this.A]
      .filter(([, b]) => this.hoort(b) && b[STAAT] !== FASE.weg)
      .map(([id, b]) => ({ id, fase: b[STAAT], ver: b[VER], tijd: b[STAAT] === FASE.binnen ? b[TIJD] : 0 }));
  }
  /** ik nodig iedereen uit voor parcours n */
  roep(id, n, nu) {
    this.keer = Math.max(this.keer, Math.floor(nu) % 1e9) + 1;
    this.neem(id, [id, this.keer, n, FASE.laadt, 0, 0, 0], nu);
  }
  neem(id, briefje, nu) {
    this.id = id;
    this.ik = briefje;
    this.begint = null;
    this.vanaf = nu;
    this.vraag = null;
    this.T = 0;
  }
  /** ja op de uitnodiging; geeft het parcours */
  ja(id, nu) {
    if (!this.vraag) return null;
    const [van, keer, n] = this.vraag;
    this.gezien.add(van + '/' + keer);
    this.neem(id, [van, keer, n, FASE.laadt, 0, 0, 0], nu);
    return n;
  }
  nee(id, nu) {
    if (!this.vraag) return;
    const [van, keer, n] = this.vraag;
    this.gezien.add(van + '/' + keer);
    this.neem(id, [van, keer, n, FASE.weg, 0, 0, 0], nu);
  }
  /** mijn voertuig staat op de startplek */
  staat() {
    if (this.ik?.[STAAT] === FASE.laadt) this.zet(FASE.klaar);
  }
  zet(fase) {
    this.ik[STAAT] = fase;
    this.T = 0;
  }
  ver(meters) {
    if (this.ik?.[STAAT] === FASE.rijdt) this.ik[VER] = Math.round(meters * 10) / 10;
  }
  /** ver = je punten, bij het ringenspel */
  binnen(tijd, ver) {
    if (!this.bezig) return;
    if (ver !== undefined) this.ik[VER] = ver;
    this.ik[TIJD] = Math.round(tijd * 1000) / 1000;
    this.zet(FASE.binnen);
  }
  stop() {
    if (this.bezig) this.zet(FASE.weg);
  }
  hoor(id, b) {
    this.A.set(id, b);
  }
  eraf(id) {
    this.A.delete(id);
  }
  /** kamer = nummers van de anderen in de kamer; geeft mijn briefje als het weer de lijn op moet */
  tik(nu, kamer) {
    for (const id of this.A.keys()) if (!kamer.includes(id)) this.A.delete(id);
    this.kijkVraag();
    const { ik } = this;
    if (!ik) return null;
    if (ik[STAAT] < FASE.rijdt) this.wacht(nu, kamer);
    // een bericht is altijd even onderweg, dus een schatting valt hooguit te laat uit: bijstellen kan alleen naar eerder
    else if (ik[STAAT] === FASE.rijdt && this.begint - nu > VAST && this.klok(ik[VAN]) !== undefined)
      this.begint = Math.max(nu + VAST, Math.min(this.begint, this.moment));
    if (nu - this.T < (this.bezig ? BEURT : RUSTIG)) return null;
    this.T = nu;
    return [...ik];
  }
  kijkVraag() {
    const open = (id, b) =>
      b[VAN] === id && b[STAAT] <= FASE.klaar && !b[START] && !this.gezien.has(id + '/' + b[KEER]) && !this.bezig;
    if (this.vraag) {
      const [van, keer] = this.vraag,
        b = this.A.get(van);
      if (b && b[KEER] === keer && open(van, b)) return;
      this.vraag = null;
      this.op.nodig?.(null);
    }
    for (const [id, b] of this.A)
      if (this.tegelijk(id, b)) return;
      else if (open(id, b)) {
        this.vraag = [id, b[KEER], b[BAAN]];
        this.op.nodig?.(id, b[BAAN]);
        return;
      }
  }
  /** nodigen twee spelers tegelijk uit, dan geldt die van het laagste nummer */
  tegelijk(id, b) {
    const { ik } = this;
    if (!this.bezig || ik[VAN] !== this.id || ik[START] || id >= this.id || this.anderen.length) return false;
    if (b[VAN] !== id || b[STAAT] > FASE.klaar || b[START] || this.gezien.has(id + '/' + b[KEER])) return false;
    if (b[BAAN] === ik[BAAN]) {
      // hetzelfde parcours: dan sta je er al goed voor
      this.gezien.add(id + '/' + b[KEER]);
      [ik[VAN], ik[KEER]] = b;
      this.T = 0;
    } else this.af('gestopt');
    return true;
  }
  wacht(nu, kamer) {
    const { ik } = this,
      baas = ik[VAN] === this.id;
    if (baas && !ik[START] && ik[STAAT] === FASE.klaar) {
      const L = this.anderen,
        er = L.filter((a) => a.fase === FASE.klaar).length,
        // wie nog niets heeft gezegd of nog laadt; wie al ergens anders racet, telt niet
        open = kamer.filter((id) => {
          const b = this.A.get(id);
          return !b || (this.hoort(b) ? b[STAAT] === FASE.laadt : b[STAAT] !== FASE.rijdt);
        }).length,
        lang = nu - this.vanaf;
      if (er && (!open || lang > GEDULD)) {
        ik[START] = Math.round(nu + AFTEL);
        this.T = 0;
      } else if (!er && (!open || lang > ALLEEN)) return this.af('niemand');
    }
    if (!baas) {
      const b = this.A.get(ik[VAN]);
      // even geduld: het kan zijn dat zijn briefje er nog niet is
      if (!b || !this.hoort(b) || (b[STAAT] === FASE.weg && !ik[START])) return this.af('gestopt');
      if (b[START] && !ik[START]) ik[START] = b[START];
    }
    if (!ik[START] || this.begint !== null) return;
    const begint = this.moment;
    if (ik[STAAT] === FASE.laadt) {
      // de anderen wachten niet eindeloos
      if (nu > begint) this.af('telaat');
      return;
    }
    // een klok die niet klopt mag de start niet verpesten
    this.begint = Math.max(nu, Math.min(nu + AFTEL, begint));
    this.zet(FASE.rijdt);
    this.op.start?.();
  }
  /** de start op onze eigen klok, zo goed als we het verschil met de ander nu kennen */
  get moment() {
    const { ik } = this;
    return ik[START] + (ik[VAN] === this.id ? 0 : this.klok(ik[VAN]) || 0);
  }
  af(reden) {
    this.zet(FASE.weg);
    this.op.af?.(reden);
  }
  /** seconden tot de start, of niets als er nog gewacht wordt */
  tel(nu) {
    return this.begint === null ? null : (this.begint - nu) / 1000;
  }
  /** wie er nog mist voor de start: [klaar, meedoen] met mij erbij */
  get opkomst() {
    const L = this.anderen;
    return [L.filter((a) => a.fase >= FASE.klaar).length + (this.ik?.[STAAT] >= FASE.klaar ? 1 : 0), L.length + 1];
  }
  /** de uitslag tot nu toe: eerst wie binnen is op tijd, dan wie nog rijdt; bij het ringenspel op punten */
  get uitslag() {
    if (!this.ik) return [];
    const punten = this.ik[BAAN] >= RINGEN,
      ik = { id: this.id, fase: this.ik[STAAT], ver: this.ik[VER], tijd: this.ik[TIJD], ik: true };
    return [ik, ...this.anderen]
      .filter((a) => a.fase === FASE.rijdt || a.fase === FASE.binnen)
      .sort(
        (a, b) => (punten ? b.ver - a.ver : 0) || (a.tijd || 1e9) - (b.tijd || 1e9) || b.ver - a.ver || a.id - b.id,
      );
  }
}
