// Samen balen halen, het rekenwerk. Iedereen ziet dezelfde balen. Elke baal heeft een teller en een eigenaar: wie hem het
// laatst van zijn plek haalde. Die rekent uit waar hij heen rolt en stuurt dat rond, de anderen volgen. Pakken twee spelers
// tegelijk dezelfde baal, dan wint het laagste nummer. Berichten mogen zoekraken: elke tel gaat de hele lijst nog een keer.
// Weet niets van internet, en van de wagen van een ander alleen waar een baal erop ligt.
import { SOORTEN, keurStand } from './samen.js';

const WAAR = ['ligt', 'rolt', 'vloer', 'kar', 'klauw'],
  LANG = 9, // getallen per baal: nummer, teller, eigenaar, waar, drie voor de plek, kijkrichting en rol
  MEEST = 140, // balen in een bericht
  VER = 4e6, // centimeters
  LIJST = 1000, // zoveel ms tussen twee hele lijsten
  NOG = 500, // zo lang na een verandering blijven we die sturen
  SPRONG = 6, // meters: dan is hij niet gerold maar ergens anders neergezet
  RUST = 3000; // na binnenkomen eerst alles op zijn plek, zonder te melden

const heel = (n, k = 100) => Math.round((n || 0) * k),
  hoekje = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  hoek = (a) => heel(hoekje(a), 1000);

/** een baal als rij hele getallen */
export function maakBaal(b) {
  // van een ander: doorvertellen wat die zei
  if (b.waar === 'ver') return b.ver;
  const plek = {
    ligt: () => [heel(b.p.x), heel(b.p.z), 0],
    rolt: () => [heel(b.p.x), heel(b.p.z), heel(b.val)],
    vloer: () => [heel(b.d), heel(b.l), heel(b.hoog)],
    kar: () => [b.vak, 0, 0],
    klauw: () => [0, 0, 0],
  }[b.waar]();
  return [b.i, b.n, b.van, WAAR.indexOf(b.waar), ...plek, hoek(b.kijk), hoek(b.rol)];
}
const heelTussen = (n, a, b) => Number.isInteger(n) && n >= a && n <= b;
function keurBaal(r) {
  return (
    Array.isArray(r) &&
    r.length === LANG &&
    r.every((n) => heelTussen(n, -VER, VER)) &&
    heelTussen(r[0], 0, 999) &&
    r[1] > 0 &&
    heelTussen(r[2], 0, 5) &&
    !!WAAR[r[3]] &&
    (WAAR[r[3]] !== 'kar' || heelTussen(r[4], 0, 7))
  );
}
/** een bericht nakijken: { t: tijd, w: stand van de wagen of 0, g: baal waar de kraan heen gaat of -1, b: balen } */
export function keurBalen(d) {
  if (!d || typeof d !== 'object' || !heelTussen(d.t, 0, 1e12) || !heelTussen(d.g, -1, 999)) return null;
  if (d.w !== 0 && !(keurStand(d.w) && SOORTEN[d.w[0]] === 'trekker')) return null;
  if (!Array.isArray(d.b) || d.b.length > MEEST || !d.b.every(keurBaal)) return null;
  return { t: d.t, w: d.w, g: d.g, b: d.b };
}

export class Samenbalen {
  /**
   * B = Balen, wagen(id) = de balenwagen van een ander of niets
   * op = { erbij(id, hoeveel, over), gepakt() } als een ander balen thuisbrengt, of jouw baal net eerder had
   */
  constructor(B, wagen, op = {}) {
    Object.assign(this, { B, wagen, op });
    this.aan = false;
    this.laatst = new Map(); // nummer -> tijd van zijn laatste bericht
    this.grijpt = new Map(); // nummer -> baal waar zijn kraan naar reikt
  }
  /** je zit in een kamer als nummer id; wie erbij komt begint met de balen van de kamer */
  begin(id, nu) {
    const { B } = this;
    this.aan = true;
    this.ik = B.kring.ik = id;
    this.sinds = nu;
    this.lijst = -Infinity;
    this.laatst.clear();
    this.grijpt.clear();
    B.kring.bezet = this.grijpt;
    if (id) B.opnieuw();
    else for (const b of B.L) b.van = 0;
  }
  /** de kamer uit: alles blijft liggen waar het is */
  eind() {
    if (!this.aan) return;
    this.aan = false;
    this.grijpt.clear();
    this.ik = this.B.kring.ik = 0;
    for (const b of this.B.L) {
      if (b.waar === 'ver') this.B.neer(b);
      b.van = 0;
    }
    this.B.beeld.schaduw(this.B.L);
    this.B.binnen = this.B.tel();
  }
  /** een speler is weg; wie de kamer maakte legt zijn balen neer */
  weg(id) {
    this.laatst.delete(id);
    this.grijpt.delete(id);
    if (!this.aan || this.ik) return;
    for (const b of this.B.L)
      if (b.waar === 'ver' && b.van === id) {
        this.B.neer(b);
        b.n++;
        b.van = 0;
      }
    this.B.beeld.schaduw(this.B.L);
  }
  hoor(id, d) {
    if (!this.aan || id === this.ik) return;
    // berichten kunnen elkaar inhalen; een veel kleinere tijd is een ververste pagina
    const was = this.laatst.get(id);
    if (was !== undefined && d.t <= was && d.t > was - 5000) return;
    this.laatst.set(id, d.t);
    if (d.g < 0) this.grijpt.delete(id);
    else this.grijpt.set(id, d.g);
    for (const r of d.b) this.neem(id, r);
  }
  neem(id, r) {
    const { B } = this,
      [i, n, van] = r;
    if (i >= B.meest) return;
    const b = B.L.find((q) => q.i === i) || B.erbij(i),
      zelfde = n === b.n && van === b.van;
    // zelfde teller en eigenaar: alleen de eigenaar weet het beter
    if (zelfde ? van === this.ik || id !== van || b.waar !== 'ver' : n < b.n || (n === b.n && van > b.van)) return;
    if (!zelfde) {
      if (b.waar !== 'ver' && b.waar !== 'ligt') this.op.gepakt?.();
      B.verlies(b);
      if (b.waar === 'ligt') this.schaduw = true;
      b.n = n;
      b.van = van;
      b.zet('ver');
    }
    b.ver = r;
  }
  /** wat van een ander is een beeld verder */
  tik(dt, nu) {
    if (!this.aan) return;
    const { B } = this,
      { straal } = B.maat,
      f = 1 - Math.exp(-dt * 14);
    let rolt = false;
    for (const b of B.L) {
      if (b.waar !== 'ver') continue;
      const [, , van, waar, p, q, h, kijk, rol] = b.ver,
        soort = WAAR[waar],
        w = this.wagen(van);
      b.laag = 0;
      if (soort === 'kar' || soort === 'klauw') {
        if (!w) continue; // zijn wagen is nog niet geladen
        b.vak = p;
        b.rol = rol / 1000;
        B.mee(b, w, soort === 'klauw');
        continue;
      }
      rolt = true;
      if (soort === 'vloer') {
        if (!w) continue;
        [b.p.x, b.p.z] = w.uit(-p / 100, q / 100);
        b.kijk = w.kijk;
        b.rol += hoekje(rol / 1000 - b.rol) * f;
        b.hoog = b.hoog === undefined ? h / 100 : b.hoog + (h / 100 - b.hoog) * f;
        b.nr = 19;
        B.opGrond(b, b.hoog);
        continue;
      }
      const dx = p / 100 - b.p.x,
        dz = q / 100 - b.p.z,
        d = Math.hypot(dx, dz),
        k = d > SPRONG ? 1 : f;
      b.nr = 19;
      b.p.x += dx * k;
      b.p.z += dz * k;
      b.kijk += hoekje(kijk / 1000 - b.kijk) * k;
      b.rol += hoekje(rol / 1000 - b.rol) * k;
      b.val = k === 1 ? h / 100 : (b.val || 0) + (h / 100 - (b.val || 0)) * k;
      if (soort === 'ligt' && (d < 0.01 || k === 1)) {
        [b.p.x, b.p.z] = [p / 100, q / 100];
        b.kijk = kijk / 1000;
        b.rol = rol / 1000;
        B.neer(b);
        this.schaduw = true;
        this.bracht = van;
      } else B.opGrond(b, straal + b.val);
    }
    if (this.schaduw) B.beeld.schaduw(B.L);
    this.schaduw = false;
    if (rolt || this.bracht === undefined) return;
    // alles van de anderen ligt stil: kwam er iets bij de schuur?
    const was = B.binnen;
    B.binnen = B.tel();
    if (B.binnen > was && nu - this.sinds > RUST) this.op.erbij?.(this.bracht, B.binnen - was, B.over);
    this.bracht = undefined;
  }
  /** wat er nu de lijn op moet; stand = die van je eigen wagen of 0, altijd = ook als er niets verandert */
  bericht(nu, stand) {
    if (!this.aan) return null;
    const { B, ik } = this,
      alles = nu - this.lijst >= LIJST,
      balen = [];
    for (const b of B.L) {
      const { waar } = b;
      if (waar === 'rolt' || waar === 'vloer' || waar !== b.was) b.net = nu;
      b.was = waar;
      if (b.n && (alles ? !ik || b.van === ik : b.van === ik && waar !== 'ver' && nu - (b.net ?? -NOG) < NOG))
        balen.push(maakBaal(b));
    }
    // de tijd en de plek in de rij vergelijken: staat hij stil, dan hoeft hij niet steeds mee
    const nuStand = stand ? stand.with(1, 0).join() : '';
    if (nuStand !== this.stand) this.bewoog = nu;
    this.stand = nuStand;
    if (!alles && !balen.length && nu - (this.bewoog ?? -NOG) > NOG) return null;
    if (alles) this.lijst = nu;
    return { t: Math.round(nu), w: stand || 0, g: B.reikt && B.bezig ? B.bezig.i : -1, b: balen.slice(0, MEEST) };
  }
}
