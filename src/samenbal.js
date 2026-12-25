// Voetballen via internet, het rekenwerk. Bij wie uitnodigt draait de echte wedstrijd: die stuurt steeds een beeld rond.
// Zijn tegenstander stuurt alleen zijn knoppen, en ziet net als wie toekijkt de beelden vloeiend achter elkaar.
// Weet niets van het internet, de pagina of hoe het eruitziet.
import { Wedstrijd } from './wedstrijd.js';

/** het nummer van een voetbalwedstrijd in een briefje van samenrace.js */
export const VOETBAL = 90;
const FASEN = ['aftrap', 'spel', 'uit', 'doel', 'herhaling', 'klaar'],
  KNOPPEN = ['sprint', 'schiet', 'pass', 'pak', 'hoog', 'truc'],
  // geluiden en meldingen: hoe vaak ze al geweest zijn, want een los bericht kan zoekraken
  TELT = ['schop', 'glij', 'fout', 'redding', 'uit'],
  UIT = ['inworp', 'corner', 'doeltrap'],
  POP = ['x', 'z', 'kijk', 'v', 'loop', 'schop', 'duik', 'glij', 'val', 'juich', 'kop', 'truc', 'adem'],
  // kop van een beeld, zie maakBeeld
  KOP = 28 + TELT.length,
  LANG = KOP + 10 * POP.length,
  BEURT = 40, // zoveel ms tussen twee berichten
  TRAAG = 400, // na afloop hoeft het minder vaak
  KORT = 90, // een korte druk telt minstens zo lang, zodat hij aankomt
  STIL = 1000, // zo lang niets gehoord: dan laat je alle knoppen los
  ACHTER = 110, // zoveel ms loopt het beeld achter, om tussen twee berichten te kunnen bewegen
  SPRONG = 2.2; // meters tussen twee beelden: dan is iedereen verplaatst

const heel = (n) => Math.round((n || 0) * 100),
  hoekje = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** wie Blauw en wie Rood speelt; heet je in de kamer Rood (0) of Blauw (1), dan ben je dat hier ook */
export const ploegen = (baas, ander) => (baas === 0 || ander === 1 ? [ander, baas] : [baas, ander]);

/** een beeld van de wedstrijd als rij hele getallen */
export function maakBeeld(W, tijd, wie, tellers, hard) {
  const { p, v } = W.veld,
    { schoten, reddingen, bezit } = W.cijfers,
    nr = (s) => W.spelers.indexOf(s);
  return [
    Math.round(tijd),
    ...wie,
    FASEN.indexOf(W.fase),
    heel(W.wacht),
    heel(W.tijd),
    ...W.stand,
    heel(W.kracht),
    heel(W.mik.x),
    heel(W.mik.y),
    nr(W.heeft),
    nr(W.baas[0]),
    nr(W.baas[1]),
    nr(W.held),
    ...[p.x, p.y, p.z, v.x, v.y, v.z].map(heel),
    ...schoten,
    ...reddingen,
    ...bezit.map(heel),
    heel(hard),
    ...TELT.map((n) => tellers[n] || 0),
    ...W.spelers.flatMap((s) => POP.map((n) => heel(s[n]))),
  ];
}
const heleRij = (b, lang) => Array.isArray(b) && b.length === lang && b.every((n) => Number.isInteger(n));
/** een bericht van een ander nakijken: een beeld, of knoppen [nummer, x, z, knoppen] */
export function keurBal(b) {
  if (heleRij(b, 4))
    return b[0] >= 0 && Math.abs(b[1]) <= 100 && Math.abs(b[2]) <= 100 && b[3] >= 0 && b[3] < 64 ? b : null;
  if (!heleRij(b, LANG) || b[0] < 0 || b.slice(1).some((n) => Math.abs(n) > 1e6)) return null;
  if (!FASEN[b[3]] || [1, 2].some((i) => b[i] < -1 || b[i] > 5)) return null;
  return [11, 12, 13, 14].some((i) => b[i] < -1 || b[i] > 9) ? null : b;
}

/** bij wie uitnodigde: verzamelt de knoppen en maakt de beelden */
export class Spil {
  /** wie = [nummer van Blauw, nummer van Rood], ik = mijn nummer */
  constructor(W, wie, ik) {
    Object.assign(this, { W, wie });
    W.mijn = wie[1] === ik ? 1 : 0;
    this.ander = wie[1 - W.mijn];
    this.knop = null;
    this.gehoord = this.T = -Infinity;
    this.tellers = {};
    this.hard = 0;
    // meetellen wat er te horen is
    const { op } = W;
    W.op = { ...op };
    for (const n of TELT)
      W.op[n] = (a, ...r) => {
        this.tellers[n] = (this.tellers[n] || 0) + 1;
        if (n === 'schop') this.hard = a;
        if (n === 'uit') this.hard = UIT.indexOf(a);
        op[n]?.(a, ...r);
      };
  }
  /** knoppen van de tegenstander */
  hoor(id, b, nu) {
    if (id !== this.ander || b.length !== 4 || (this.knop && b[0] <= this.knop[0])) return;
    this.knop = b;
    this.gehoord = nu;
  }
  /** de tegenstander is weg: de computer speelt verder */
  alleen() {
    this.ander = this.wie[1 - this.W.mijn] = -1;
    this.W.mens[1 - this.W.mijn] = false;
    this.W.baas[1 - this.W.mijn] = null;
    if (this.W.heeft?.ploeg !== this.W.mijn) this.W.kracht = 0;
  }
  /** wat allebei de ploegen willen, voor Wedstrijd.tik */
  wil(mijn, nu) {
    const zijn = {},
      { knop } = this;
    if (knop && this.ander >= 0 && nu - this.gehoord < STIL) {
      zijn.x = knop[1] / 100;
      zijn.z = knop[2] / 100;
      KNOPPEN.forEach((n, i) => (zijn[n] = (knop[3] >> i) & 1));
    }
    return this.W.mijn ? [zijn, mijn] : [mijn, zijn];
  }
  /** het beeld, als er weer een de lijn op moet */
  bericht(nu) {
    if (nu - this.T < (this.W.fase === 'klaar' ? TRAAG : BEURT) - 4) return null;
    this.T = nu;
    return maakBeeld(this.W, nu, this.wie, this.tellers, this.hard);
  }
}

/** bij de ander: ziet eruit als een wedstrijd, maar volgt de beelden die binnenkomen */
export class Meekijker extends Wedstrijd {
  /** ik = mijn nummer in de kamer, van = nummer van wie uitnodigde */
  constructor(veld, op, ik, van) {
    super(veld, op, 'samen');
    Object.assign(this, { ik, van, rij: [], klok: null, nr: 0, T: -Infinity, tot: {}, speelt: false });
    this.mijn = 0;
  }
  hoor(id, b, nu) {
    if (id !== this.van || b.length !== LANG) return;
    const gat = nu - b[0],
      laatst = this.rij.at(-1);
    if (laatst && b[0] <= laatst[0]) return;
    // de snelste berichten zeggen het meest over zijn klok
    this.klok = this.klok === null || Math.abs(gat - this.klok) > 3000 ? gat : Math.min(gat, this.klok + 0.5);
    this.gehoord = nu;
    this.rij.push(b);
    if (this.rij.length > 30) this.rij.shift();
  }
  /** hoeveel ms er al niets binnenkwam */
  stil(nu) {
    return this.gehoord === undefined ? 0 : nu - this.gehoord;
  }
  /** in plaats van rekenen: laten zien hoe het er bij de ander uitziet */
  volg(nu) {
    const { rij, op } = this;
    if (!rij.length) return;
    const t = nu - this.klok - ACHTER;
    // wat we overslaan moet wel te horen zijn geweest, dat zit in de tellers
    while (rij.length > 1 && rij[1][0] <= t) rij.shift();
    const a = rij[0],
      b = rij[1] || a,
      k = b === a ? 0 : Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))),
      was = { fase: this.fase, tel: this.aftellen, stand: this.stand, tellers: this.tellers },
      tussen = (i, ver = Infinity) => {
        const d = b[i] - a[i];
        return (Math.abs(d) > ver * 100 ? a[i] : a[i] + d * k) / 100;
      };
    this.wie = [a[1], a[2]];
    this.speelt = this.wie.includes(this.ik);
    this.mijn = this.wie[1] === this.ik ? 1 : 0;
    this.fase = FASEN[a[3]];
    this.wacht = a[3] === b[3] ? tussen(4) : a[4] / 100;
    this.tijd = tussen(5);
    this.stand = [a[6], a[7]];
    this.kracht = a[8] && b[8] ? tussen(8) : a[8] / 100;
    this.mik = { x: tussen(9), y: tussen(10) };
    [this.heeft, this.baas[0], this.baas[1], this.held] = [11, 12, 13, 14].map((i) => this.spelers[a[i]] || null);
    const { veld } = this,
      [x, y, z] = [15, 16, 17].map((i) => tussen(i, SPRONG)),
      { p, v } = veld,
      vy = v.y;
    veld.rol(x - p.x, z - p.z);
    p.set(x, y, z);
    v.set(a[18] / 100, a[19] / 100, a[20] / 100);
    if (vy < -1.4 && v.y > 0.3) veld.op.stuit?.(Math.min(1, -vy / 16), false);
    this.cijfers = { schoten: [a[21], a[22]], reddingen: [a[23], a[24]], bezit: [a[25] / 100, a[26] / 100] };
    this.spelers.forEach((s, n) => {
      const van = KOP + n * POP.length,
        ver = Math.hypot(b[van] - a[van], b[van + 1] - a[van + 1]) > SPRONG * 100;
      POP.forEach((naam, j) => {
        const i = van + j;
        if (naam === 'kijk') s.kijk = a[i] / 100 + hoekje((b[i] - a[i]) / 100) * (ver ? 0 : k);
        else if (naam === 'juich') s.juich = a[i] / 100;
        else s[naam] = ver ? a[i] / 100 : tussen(i);
      });
    });
    this.tellers = a.slice(28, KOP);
    this.meld(was, a[27] / 100, op);
  }
  /** geluid en tekst bij wat er veranderd is */
  meld(was, hard, op) {
    if (was.fase === 'aftrap' && this.fase === 'aftrap' && this.aftellen !== was.tel) op.fluit?.('tel');
    if (was.fase === 'aftrap' && this.fase === 'spel') op.fluit?.('begin');
    this.stand.forEach((n, i) => n > was.stand[i] && op.doel?.(i));
    if (was.tellers)
      TELT.forEach((n, i) => {
        if (this.tellers[i] > was.tellers[i])
          op[n]?.(n === 'schop' ? hard : n === 'uit' ? UIT[hard] || UIT[0] : undefined);
      });
    if (this.fase === 'klaar' && was.fase !== 'klaar') {
      op.fluit?.('eind');
      op.klaar?.();
    }
  }
  /** mijn knoppen, als die weer de lijn op moeten */
  bericht(wil, nu) {
    if (!this.speelt) return null;
    for (const n of KNOPPEN) if (wil[n]) this.tot[n] = nu + KORT;
    if (nu - this.T < BEURT - 4) return null;
    this.T = nu;
    const l = Math.max(1, Math.hypot(wil.x || 0, wil.z || 0)),
      bits = KNOPPEN.reduce((s, n, i) => s | (wil[n] || this.tot[n] > nu ? 1 << i : 0), 0);
    return [++this.nr, heel((wil.x || 0) / l), heel((wil.z || 0) / l), bits];
  }
}
