// Verkeer op de Tolakkerweg: van noord, zuid en de Dorpsweg over de rotonde naar een van de andere twee.
// Voorrang op de rotonde, langzamer in de bocht, stoppen voor wie oversteekt. Zet geen beeld neer: dat doet verkeer.js.
import { Lijn, uitElkaar, volg } from './weg.js';
import { maakFietsroutes, oversteek } from './fietspad.js';

const MIDDEN = [-1359.4, -37.95], // van de rotonde, zoals in bouw/tolweg.py
  STRAAL = 13.1, // hart van de rijstrook
  RAND = 19, // zover van het midden begint en eindigt de bocht
  DRAAI = 0.36, // zoveel later (radialen) zit je op de ring dan de weg er aankomt
  NAAST = 1.45, // op de Dorpsweg rijdt een auto zover rechts van het midden
  STROOK = 1.65, // halve afstand tussen de twee richtingen waar de weg een lijn is
  BINNEN = 13.4, // 50 km/u in het dorp, 80 erbuiten; waar het dorp ophoudt is een aanname
  BUITEN = 21.5,
  DORP = [-310, 130],
  NAAD = 40, // op de Dorpsweg, meters vanaf het westen: hier gaat een auto over van de ene lijn op de andere
  // zebrapaden, zoals in bouw/tolweg.py
  ZEBRA = [
    [-1353.6, -60.6],
    [-1367.2, -16.4],
    [-1334, -31.4],
  ],
  RING = 2 * Math.PI,
  om = (h) => ((h % RING) + RING) % RING,
  ver = (x, z) => Math.hypot(x - MIDDEN[0], z - MIDDEN[1]),
  // hoek op de ring, oplopend in de rijrichting (tegen de klok in, van boven gezien)
  hoek = (x, z) => Math.atan2(MIDDEN[1] - z, x - MIDDEN[0]);

/** kortste weg door de stukken; tegen de richting in mag alleen als er geen eigen rijbaan is */
function pad(W, van, tot) {
  const D = new Map([[van, [0, null, []]]]),
    open = [van];
  while (open.length) {
    open.sort((p, q) => D.get(p)[0] - D.get(q)[0]);
    const k = open.shift();
    if (k === tot) break;
    for (const w of W)
      for (const [a, e, P, duur] of [
        [w.a, w.e, w.P, 1],
        [w.e, w.a, [...w.P].reverse(), 4],
      ]) {
        if (a !== k) continue;
        const l =
          D.get(k)[0] +
          duur * P.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0), 0);
        if (D.has(e) && D.get(e)[0] <= l) continue;
        D.set(e, [l, k, P]);
        open.push(e);
      }
  }
  const R = [];
  for (let k = tot; k !== van; k = D.get(k)[1]) R.unshift(...D.get(k)[2]);
  return R;
}
const punten = (l) => Array.from({ length: Math.floor(l.lang / 2) + 1 }, (_, i) => l.op(i * 2, 0, {}));

/** de zes routes; elke route is een lijn met hoe hard je waar mag */
export function maakRoutes(wegen, namen, dorp) {
  const W = wegen.filter((w) => w.s === 3 && ['Tolakkerweg', 'Koningin Wilhelminaweg'].includes(namen[w.naam])),
    D = wegen.filter((w) => !w.s && namen[w.naam] === 'Dorpsweg'),
    knopen = (L) =>
      L.flatMap((w) => [
        [w.a, ...w.P[0]],
        [w.e, ...w.P[w.P.length - 1]],
      ]),
    K = knopen(W).sort((p, q) => p[2] - q[2]),
    noord = K[0][0],
    zuid = K[K.length - 1][0],
    // waar de twee rijbanen van de Dorpsweg weer een weg zijn
    bij = dorp.op(34, 0, {}),
    oost = knopen(D).sort(
      (p, q) => Math.hypot(p[1] - bij.x, p[2] - bij.z) - Math.hypot(q[1] - bij.x, q[2] - bij.z),
    )[0][0],
    heen = new Lijn(pad(W, noord, zuid), 2, 0),
    terug = new Lijn(pad(W, zuid, noord), 2, 0),
    // waar beide richtingen op dezelfde lijn liggen, schuift elk naar rechts
    opzij = (l, ander) =>
      punten(l).map((p) => {
        const o = Math.max(0, STROOK - ander.bij(p.x, p.z)[2] / 2);
        return [p.x - p.dz * o, p.z + p.dx * o];
      }),
    H = opzij(heen, terug),
    T = opzij(terug, heen),
    knip = (P) => {
      const i = P.findIndex((p) => ver(...p) < RAND),
        j = P.findLastIndex((p) => ver(...p) < RAND);
      return [P.slice(0, i), P.slice(j + 1)];
    },
    [noordIn, zuidUit] = knip(H),
    [zuidIn, noordUit] = knip(T),
    W2 = [...W, ...D],
    baan = (r) =>
      [NAAD - 4, NAAD, NAAD + 10, NAAD + 20, NAAD + 30, NAAD + 40, NAAD + 50].map((s) => {
        const p = dorp.op(s, r * NAAST, {});
        return [p.x, p.z];
      }),
    // de eigen rijbaan naast de middengeleider, tot aan de naad met de Dorpsweg
    los = (P) => punten(new Lijn(P, 2, 0)).map((p) => [p.x, p.z]),
    voorNaad = (p) => p[0] < bij.x - 4,
    dorpHeen = [...baan(-1).reverse(), ...knip(los(pad(W2, oost, noord)))[0].filter(voorNaad)],
    dorpTerug = [...knip(los(pad(W2, noord, oost)))[1].filter(voorNaad), ...baan(1)],
    // vlak voor de middengeleider komen de twee rijbanen anders te dicht bij elkaar
    [dorpIn, dorpUit] = uitElkaar(dorpHeen, dorpTerug, 2 * NAAST),
    IN = { noord: noordIn, zuid: zuidIn, dorp: dorpIn },
    UIT = { noord: noordUit, zuid: zuidUit, dorp: dorpUit },
    R = [];
  for (const van in IN)
    for (const tot in UIT) {
      if (van === tot) continue;
      const P = IN[van],
        Q = UIT[tot],
        a = om(hoek(...P[P.length - 1]) + DRAAI),
        boog = om(hoek(...Q[0]) - DRAAI - a),
        n = Math.max(2, Math.round((boog * STRAAL) / 2)),
        ring = Array.from({ length: n + 1 }, (_, i) => {
          const h = a + (boog * i) / n;
          return [MIDDEN[0] + Math.cos(h) * STRAAL, MIDDEN[1] - Math.sin(h) * STRAAL];
        }),
        lijn = new Lijn([...P, ...ring, ...Q], 2, 6);
      R.push({ van, tot, lijn, in: a, uit: om(a + boog), ...merk(lijn) });
    }
  return R;
}
/** hoe hard mag het waar, en waar liggen de haaientanden en de zebrapaden */
function merk(lijn) {
  const Q = lijn.Q,
    top = Q.map(([, z], i) => {
      const a = lijn.op((i - 2) * lijn.d, 0, {}),
        b = lijn.op((i + 2) * lijn.d, 0, {}),
        bocht = Math.abs(Math.atan2(a.dx * b.dz - a.dz * b.dx, a.dx * b.dx + a.dz * b.dz)) / (4 * lijn.d);
      return Math.min(z > DORP[0] && z < DORP[1] ? BINNEN : BUITEN, Math.sqrt(2.1 / (bocht + 1e-6)));
    });
  // op tijd vaart minderen voor wat komt
  for (let i = top.length - 2; i >= 0; i--) top[i] = Math.min(top[i], Math.sqrt(top[i + 1] ** 2 + 2 * 1.2 * lijn.d));
  return {
    top,
    haai: Q.findIndex((p) => ver(...p) < RAND - 1) * lijn.d,
    zebra: ZEBRA.map((p) => [p, ...lijn.bij(...p)])
      .filter((p) => p[3] < 5)
      .map(([p, s]) => [p, s]),
  };
}

export class Rotonde {
  /** dorp = de lijn van de Dorpsweg, vol = zoveel auto's horen daar te rijden */
  constructor(wegen, namen, dorp, vol) {
    this.routes = maakRoutes(wegen, namen, dorp);
    this.fietsen = maakFietsroutes(wegen, namen, dorp);
    this.dorp = dorp;
    this.vol = vol;
  }
  route(van, tot) {
    return this.routes.find((r) => r.van === van && r.tot === tot);
  }
  /** beginplek voor auto i van n */
  begin(a, i, n) {
    a.route = i % 2 ? this.route('zuid', 'noord') : this.route('noord', 'zuid');
    a.s = ((i + 0.5) / n) * a.route.lijn.lang;
    a.r = 1;
    a.o = 0;
  }
  /** van de Dorpsweg de rotonde op */
  over(a) {
    a.route = a.fiets ? this.fietsen.weg : this.route('dorp', Math.random() < 0.5 ? 'noord' : 'zuid');
    const [s, o] = a.route.lijn.bij(a.x, a.z);
    a.s = s;
    a.o = o;
    a.r = 1;
    a.vo = 0;
    a.inhaal = undefined;
  }
  /** iemand is het beeld uit: waar komt hij weer binnen? Geeft false als daar nog iemand staat */
  terug(a, L) {
    if (a.fiets) return this.fietsTerug(a, L);
    const inDorp = L.filter((b) => b !== a && b.auto && (!b.route || b.route.tot === 'dorp')).length,
      van = Math.random() < 0.5 ? 'noord' : 'zuid';
    let route = this.route(van, van === 'noord' ? 'zuid' : 'noord'),
      p;
    // de trekker hoort in het dorp
    if (a.trekker || inDorp < this.vol) route = Math.random() < 0.5 ? null : this.route(van, 'dorp');
    if (route) p = route.lijn.op(0, 0, {});
    else p = this.dorp.op(this.dorp.lang, -1.45, {});
    if (L.some((b) => b !== a && Math.hypot(b.x - p.x, b.z - p.z) < (a.trekker ? 45 : 30))) return false;
    Object.assign(a, { route, sprong: true, inhaal: undefined, vo: 0, wacht: 0 });
    if (route) Object.assign(a, { s: 0, o: 0, r: 1, v: route.top[0] });
    else Object.assign(a, { s: this.dorp.lang, o: -1.45, r: -1, v: a.wens });
    return true;
  }
  /** een fietser komt aan de andere kant weer binnen */
  fietsTerug(a, L) {
    const uit = a.route === this.fietsen.weg,
      route = uit ? null : this.fietsen.terug,
      p = uit ? this.dorp.op(this.dorp.lang, a.baan, {}) : route.lijn.op(0, 0, {});
    // alleen wie dezelfde kant op rijdt telt: anders houden twee die van plek willen wisselen elkaar tegen
    const zelfde = (b) => (uit ? !b.route && b.r < 0 : b.route === route);
    if (L.some((b) => b !== a && zelfde(b) && Math.hypot(b.x - p.x, b.z - p.z) < 5)) return false;
    Object.assign(a, { route, sprong: true, inhaal: undefined, wijk: undefined, vo: 0, wacht: 0 });
    Object.assign(a, uit ? { s: this.dorp.lang, o: a.baan, r: -1 } : { s: 0, o: 0, r: 1 });
    return true;
  }
  /** een stap voor een auto, de trekker of een fietser op een route; anderen = alles op de weg, jij met lopend = te voet */
  rijd(a, anderen, dt) {
    const { lijn, top, haai, zebra, uit } = a.route,
      ik = a.route,
      half = a.maat[0] / 2,
      kan = (gat) => gat > -0.8 && gat < 90 && gat > (a.v * a.v) / 9;
    let kop = null,
      vrij = true;
    const voor = (gat, v, b) => {
      if (!kop || gat < kop.gat) kop = { gat, v, b };
    };
    for (const b of anderen) {
      if (b === a || Math.hypot(b.x - a.x, b.z - a.z) > 95) continue;
      const [s, o] = lijn.bij(b.x, b.z),
        ds = s - a.s,
        breed = (a.maat[1] + b.maat[1]) / 2,
        lang = (a.maat[0] + b.maat[0]) / 2,
        ernaast = Math.hypot(b.x - lijn.op(s, 0, (this.u ||= {})).x, b.z - this.u.z);
      // terug naar je eigen strook als er niets meer naast of vlak voor je staat
      if (Math.abs(o) < breed + 0.4 && ds > -lang - 1.5 && ds < 16) vrij = false;
      if (
        ds > 0 &&
        ernaast < 6 &&
        Math.min(Math.abs(o - a.o), Math.abs(o - (a.wijk ?? 0))) < breed + (ver(b.x, b.z) < 18.5 ? 1.8 : 0.35)
      )
        voor(ds - lang, b.vx * this.u.dx + b.vz * this.u.dz, b);
      // een fietser die verderop vanaf het fietspad de Dorpsweg op komt: erachter blijven, niet ernaast gaan rijden
      else if (
        b.fiets &&
        !a.fiets &&
        b.route?.tot === 'dorp' &&
        ik.tot === 'dorp' &&
        b.x > -1332 &&
        ds - lang > 1 &&
        Math.abs(o - a.o) < breed + 2.6
      )
        voor(ds - lang, b.vx * this.u.dx + b.vz * this.u.dz, b);
      // voorrang voor wie op de ring van links komt, tenzij hij er voor mij al af gaat
      if (a.s < haai && ver(b.x, b.z) < 17.5 + (b.route && b.s > b.route.haai - b.maat[0] / 2 ? 3 : 0)) {
        const nog = om(ik.in - hoek(b.x, b.z));
        if (nog < 2 && !(b.route && om(ik.in - b.route.uit) < nog) && kan(haai - a.s - half))
          voor(haai - a.s - half, 0, null);
      }
    }
    // wie op het zebrapad loopt of er klaar voor staat, gaat voor
    for (const [[x, z], s] of zebra)
      for (const b of anderen) {
        // een fietser steekt vlak voor het zebrapad over en heeft dus meer plek nodig
        const gat = s - (b.steektOver ? 4.5 : 3) - a.s - half;
        if ((b.lopend || b.steektOver) && kan(gat) && Math.hypot(b.x - x, b.z - z) < 6.5) voor(gat, 0, null);
      }
    // een fietser steekt pas over als er niets aankomt; staat hij lang te wachten, dan stoppen auto's voor hem
    const over = ik.over && a.s < ik.over ? oversteek(a, anderen) : 'vrij';
    if (over !== 'vrij') voor(ik.over - a.s, 0, null);
    // staat er een in de rij op de oversteek, dan rijden de anderen door: anders komt die rij nooit weg
    a.steektOver = !!ik.over && a.wacht > 4 && over !== 'bezet';
    // staat er iets stil op de weg, dan er na een tijdje langs aan de kant met de meeste ruimte
    if (a.wijk !== undefined) {
      if (vrij) a.wijk = undefined;
    } else if (kop?.b?.eigen && !kop.b.lopend && Math.abs(kop.v) < 0.3 && a.wacht > 4) {
      const [, o] = lijn.bij(kop.b.x, kop.b.z),
        breed = (a.maat[1] + kop.b.maat[1]) / 2 + 0.6,
        w = o > 0 ? o - breed : o + breed;
      if (Math.abs(w) < 3) a.wijk = w;
    }
    const mag = top[Math.min(top.length - 1, Math.max(0, Math.round((a.s + a.v) / lijn.d)))] * (a.wens / 13.2);
    volg(a, kop, dt, a.wijk === undefined ? mag : Math.min(mag, 4), a.fiets ? 0.9 : 1.7, a.fiets ? 4 : 8);
    const oud = a.o;
    a.vo +=
      (Math.max(-1.3, Math.min(1.3, ((a.wijk ?? 0) - a.o) * 0.9)) * Math.min(1, a.v / 2.5) - a.vo) *
      (1 - Math.exp(-dt * 2.5));
    a.o += a.vo * dt;
    a.s += a.v * dt;
    return oud;
  }
  /** aan het eind van de route: de Dorpsweg op, of het beeld uit */
  eind(a, L) {
    const { lijn, tot } = a.route,
      // de kipper van de trekker moet ook van de rotonde af zijn
      eerder = a.fiets ? 12 : a.trekker ? 34 : 50;
    if (tot === 'dorp' && a.s > lijn.lang - eerder) {
      const p = lijn.op(a.s, a.o, {}),
        [s, o] = this.dorp.bij(p.x, p.z);
      Object.assign(a, { route: null, s, o, r: 1, wijk: undefined });
    } else if (a.s > lijn.lang && !this.terug(a, L)) {
      a.s = lijn.lang;
      a.v = 0;
    }
  }
}
export { NAAD };
