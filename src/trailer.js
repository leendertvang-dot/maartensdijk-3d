// De film op het startscherm: vaste scènes van een paar tellen met lopen, vliegen en rijden, en een opname als video.
// Kent alleen de motor, de voertuigen en het leven op straat; de app zet hem aan en krijgt een seintje als hij klaar is.
import { t } from './taal.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  meng = (a, b, u) => a + (b - a) * u,
  zacht = (u) => u * u * (3 - 2 * u),
  hoekje = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  ZWART = 0.3; // tellen van beeld naar zwart, aan het begin en eind van elke scène

/** camera op a die naar b kijkt, plekken als [x, y omhoog, z] */
function kijk(a, b, fov = 50) {
  const [dx, dy, dz] = b.map((v, i) => v - a[i]);
  return {
    x: a[0],
    y: a[1],
    z: a[2],
    kijk: Math.atan2(-dx, -dz),
    hoogte: Math.atan2(dy, Math.hypot(dx, dz)),
    o: { fov },
  };
}
/** rustig om een plek heen, in de lucht: van hoek h0 naar h1 */
const rond =
  ([x, z, straal, hoog, top], h0, h1, fov) =>
  (f, dt, u) => {
    const h = meng(h0, h1, u);
    return kijk([x + Math.cos(h) * straal, hoog + 4 * u, z + Math.sin(h) * straal], [x, top, z], fov);
  };
/** meekijken met een van de gewone camerastanden van een voertuig */
const mee = (soort, stand) => ({
  soort,
  zicht: (f, dt) => f.R.R.tik(dt, f.R.vloot[soort]),
  stel: (f) => f.R.R.kies(f.R.vloot[soort], stand),
  binnen: stand === 'cockpit' || stand === 'stuur',
});
/** een vlieger meteen op snelheid in de lucht zetten */
function inLucht(v, [x, y, z], naar, vaart) {
  const k = Math.atan2(x - naar[0], z - naar[1]);
  v.neerzetten(x, z, k);
  v.pos.y = y;
  v.v.set(-Math.sin(k) * vaart, 0, -Math.cos(k) * vaart);
  v.staat = false;
  v.motor = true;
  v.toeren = 1;
  v.doel = v.landt = null;
  if ('hang' in v) v.hang = v.wielen = 0;
  for (const i in v.in) v.in[i] = 0;
}

/**
 * duur in tellen; begin zet klaar, stuur bedient het voertuig, zicht geeft de camera.
 * vervolg = het voertuig vliegt of rijdt door waar de vorige scène ophield.
 */
export const SCENES = [
  {
    naam: 'laan',
    duur: 6,
    titel: 'Maartensdijk',
    zicht(f, dt, u) {
      const [a, b] = f.route(58 + u * 11),
        [c, d] = f.route(82 + u * 11);
      return kijk([a, meng(0.7, 2.1, zacht(u)), -b], [c, meng(2.4, 2.9, u), -d], 46);
    },
  },
  {
    naam: 'helikopter',
    duur: 5.5,
    ...mee('heli', 'achter'),
    begin(f, v) {
      inLucht(v, [-800, 46, -70], [-952, 3], 30);
      v.doel = { x: -952, z: 3, r: 58, h: 36, top: 14 };
    },
  },
  { naam: 'cockpit', duur: 4.5, vervolg: true, ...mee('heli', 'cockpit') },
  { naam: 'kerk', duur: 4.5, zicht: rond([-952, 2, 46, 13, 13], 2.5, 3.1, 52) },
  { naam: 'wiel', duur: 3.5, ...mee('auto', 'wiel'), begin: (f, v) => f.opWeg(v, 70), stuur: (f, v) => f.rijd(v, 13) },
  { naam: 'stuur', duur: 4, vervolg: true, ...mee('auto', 'stuur'), stuur: (f, v) => f.rijd(v, 13) },
  {
    naam: 'langs de weg',
    duur: 4,
    soort: 'auto',
    vervolg: true,
    stuur: (f, v) => f.rijd(v, 13),
    stel(f, v) {
      // een eind verderop langs de kant, waar niets in de weg staat
      const [x, z, dx, dz] = f.vooruit(v, 30);
      f.post = [3.1, 2.6, 2.2, -2.8, -3.4]
        .map((o) => [x - dz * o, 0.75, z + dx * o])
        .find(([a, , b]) => !f.M.vast(a, b)) || [x, 0.75, z];
    },
    zicht(f) {
      const { midden: m } = f.R.vloot.auto,
        d = Math.hypot(m.x - f.post[0], m.z - f.post[2]);
      return kijk(f.post, [m.x, m.y + 0.1, m.z], klem(260 / (d + 4), 22, 58));
    },
  },
  {
    naam: 'weiland',
    duur: 4.5,
    // laag langs de koeien; staan er geen, dan een rustig stuk polder
    zicht(f, dt, u) {
      const [x, z, w] = (f.koe ||= f.wei()),
        h = w + meng(-0.22, 0.22, u);
      return kijk([x + Math.cos(h) * 17, meng(1.3, 2.4, u), z + Math.sin(h) * 17], [x, 1.1, z], 40);
    },
  },
  {
    naam: 'F-35 komt langs',
    duur: 4.5,
    soort: 'f35',
    begin: (f, v) => inLucht(v, [-240, 62, -330], [-900, -210], 130),
    stuur: (f, v) => (v.in.v = 0.65),
    zicht(f) {
      const { midden: m } = f.R.vloot.f35,
        a = [-560, 2.2, -215];
      return kijk(a, [m.x, m.y, m.z], klem(3400 / (Math.hypot(m.x - a[0], m.y, m.z - a[2]) + 40), 12, 54));
    },
  },
  {
    naam: 'F-35 van achteren',
    duur: 4,
    ...mee('f35', 'achter'),
    begin: (f, v) => inLucht(v, [-150, 85, 260], [-900, 60], 120),
    stuur: (f, v) => (v.in.v = 0.9),
  },
  {
    naam: 'Chinook',
    duur: 4.5,
    soort: 'chinook',
    begin(f, v) {
      inLucht(v, [-330, 58, 190], [-640, 330], 26);
    },
    stuur: (f, v) => (v.in.v = 0.55),
    zicht(f, dt, u) {
      const { midden: m, kijk: k } = f.R.vloot.chinook,
        w = k + meng(2.5, 1.7, u);
      return kijk([m.x - Math.sin(w) * 26, m.y + 5, m.z - Math.cos(w) * 26], [m.x, m.y, m.z], 50);
    },
  },
  { naam: 'voetbalveld', duur: 3.5, zicht: rond([-853, 268, 30, 27, 0], 0.6, 1.1, 52) },
  {
    naam: 'slot',
    duur: 7,
    titel: 'Maartensdijk',
    onder: 'Loop er zelf rond',
    zicht: (f, dt, u) =>
      kijk([meng(-120, 60, zacht(u)), meng(26, 150, zacht(u)), meng(-55, 40, u)], [-420, 0, 110], 50),
  },
];
export const LENGTE = SCENES.reduce((s, q) => s + q.duur, 0);

export class Trailer {
  /** app = { opEind(), stroom() }: terug naar het startscherm, en het geluid voor de opname */
  constructor(vak, { M, R, V, route }, app) {
    Object.assign(this, { vak, M, R, V, app });
    this.punten = route;
    this.aan = false;
    const $ = (s) => vak.querySelector(s);
    this.e = { doek: $('.zwart'), titel: $('h2'), onder: $('.onder'), stop: $('.stop'), eind: $('.eind') };
    this.e.stop.onclick = () => this.stop();
    $('.weer').onclick = () => this.begin();
    $('.terug').onclick = () => this.stop();
    const bewaar = $('.bewaar');
    bewaar.hidden = !this.soort;
    bewaar.onclick = () => this.begin(true);
  }
  /** het soort video dat deze browser kan maken, of niets */
  get soort() {
    if (!globalThis.MediaRecorder || !this.M.R.domElement.captureStream) return null;
    return ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((s) => MediaRecorder.isTypeSupported(s)) || null;
  }
  begin(opnemen) {
    this.neerleggen();
    Object.assign(this, { aan: true, i: -1, t: 0, af: false });
    this.vak.hidden = false;
    this.e.eind.hidden = true;
    this.e.stop.hidden = false;
    this.e.stop.focus();
    if (opnemen) this.neemOp();
    this.volgende();
  }
  /** naar de volgende scène; een voertuig dat niet geladen is, slaat hij over */
  volgende() {
    do this.i++;
    while (this.i < SCENES.length && SCENES[this.i].soort && !this.R.vloot[SCENES[this.i].soort]);
    if (this.i >= SCENES.length) return this.einde();
    const s = SCENES[this.i],
      v = this.R.vloot[s.soort];
    this.t = 0;
    for (const q of Object.values(this.R.vloot)) if (q !== v) this.weg(q);
    if (v) {
      if (!s.vervolg) s.begin?.(this, v);
      v.toon(true);
      v.motor = true;
      v.U.uBinnen.value = s.binnen ? 1 : 0;
      s.stel?.(this, v);
    }
    this.M.eigen = v || null;
    this.M.belVers = true;
    this.M.B.leeg = true;
    this.e.titel.textContent = s.titel || '';
    this.e.onder.textContent = s.onder ? t(s.onder) : '';
  }
  weg(v) {
    v.toon(false);
    v.motor = false;
    v.doel = null;
    v.U.uBinnen.value = 0;
    for (const i in v.in) v.in[i] = 0;
  }
  neerleggen() {
    for (const v of Object.values(this.R.vloot)) this.weg(v);
    this.M.eigen = null;
  }
  /** een beeld verder: beweegt en tekent */
  tik(dt) {
    if (!this.af) {
      this.t += dt;
      if (this.t >= SCENES[this.i].duur) this.volgende();
    }
    const s = SCENES[Math.min(this.i, SCENES.length - 1)],
      v = this.R.vloot[s.soort],
      u = Math.min(1, this.t / s.duur);
    if (v) {
      s.stuur?.(this, v);
      v.tik(dt);
      const naam = this.R.naam(v.x, v.z);
      v.lucht ? v.k?.heli(v, naam) : v.k?.auto(v, naam);
    }
    // het verkeer remt voor de auto, net als wanneer je zelf rijdt
    if (this.V.klaar)
      this.V.tik(
        dt,
        v && !v.lucht
          ? { x: v.x, z: v.z, vx: -Math.sin(v.kijk) * v.v, vz: -Math.cos(v.kijk) * v.v, maat: [4.5, 2, 1.3] }
          : null,
        [],
        null,
      );
    const p = s.zicht(this, dt, u);
    this.M.teken(p.x, p.y, p.z, p.kijk, p.hoogte, dt, p.o);
    const rand = this.af ? 1 : Math.min(this.t, s.duur - this.t) / ZWART;
    this.e.doek.style.opacity = 1 - klem(rand, 0, 1);
    const op = s.titel
      ? klem((this.t - 0.6) / 0.8, 0, 1) * (this.i ? 1 : klem((s.duur - 0.7 - this.t) / 0.6, 0, 1))
      : 0;
    this.e.titel.style.opacity = this.e.onder.style.opacity = this.af ? 1 : op;
  }
  einde() {
    this.af = true;
    this.i = SCENES.length - 1;
    this.t = SCENES[this.i].duur;
    this.klaarOpname(true);
    this.e.stop.hidden = true;
    this.e.eind.hidden = false;
    this.e.eind.querySelector('button').focus();
  }
  stop() {
    if (!this.aan) return;
    this.klaarOpname(false);
    this.aan = false;
    this.neerleggen();
    this.vak.hidden = true;
    this.M.belVers = true;
    this.M.B.leeg = true;
    this.app.opEind();
  }
  /** de plek met de meeste koeien bij elkaar, en een hoek waar de camera vrij zicht heeft */
  wei() {
    const { M } = this,
      K = this.V.plekken?.koeien || [],
      vrij = (x, z, w) => {
        for (const d of [-0.22, 0, 0.22])
          for (let r = 2; r <= 19; r += 1)
            if (M.hoogte(x + Math.cos(w + d) * r, z + Math.sin(w + d) * r) > 0.8) return false;
        return true;
      },
      buren = ([x, z]) => K.filter(([a, b]) => Math.hypot(a - x, b - z) < 18).length;
    for (const [x, z] of K.map((k) => [buren(k), k])
      .sort((a, b) => b[0] - a[0])
      .map((q) => q[1]))
      for (let w = 0; w < 6.2; w += 0.4) if (vrij(x, z, w)) return [x, z, w];
    return [-640, -165, 0.6];
  }
  // ---- rijden ----
  /** punt op de laan, zoveel meter vanaf het begin, en de richting: [x, noord, dx, dnoord] */
  route(s) {
    const r = this.punten;
    let i = 0,
      l = 0;
    for (; i < r.length - 1; i++) {
      l = Math.hypot(r[i + 1][0] - r[i][0], r[i + 1][1] - r[i][1]);
      if (s < l || i === r.length - 2) break;
      s -= l;
    }
    const [a, b] = [r[i], r[i + 1]],
      [dx, dy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    return [a[0] + dx * s, a[1] + dy * s, dx, dy];
  }
  /** de auto op zijn eigen weghelft van de laan */
  opWeg(v, s) {
    const [x, y, dx, dy] = this.route(s),
      [X, Z, k] = this.R.wegplek(x, -y, Math.atan2(-dx, dy), v) || [x, -y, Math.atan2(-dx, dy)];
    v.neerzetten(X, Z, k);
    v.v = 11;
    this.s = s;
    // hoe ver rechts van de lijn hij staat: zo ver blijft hij er ook naast rijden
    this.naast = (X - x) * dy + (Z + y) * dx;
  }
  /** punt zoveel meter voor de auto op zijn weghelft, met de rijrichting */
  vooruit(v, ver) {
    // waar op de lijn is hij nu
    for (let i = 0; i < 40; i++) {
      const [x, y, dx, dy] = this.route(this.s),
        langs = (v.x - x) * dx + (-v.z - y) * dy;
      if (langs < 0.5) break;
      this.s += Math.min(langs, 1);
    }
    const [x, y, dx, dy] = this.route(this.s + ver);
    return [x + dy * this.naast, -(y - dx * this.naast), dx, -dy];
  }
  rijd(v, vaart) {
    const [x, z] = this.vooruit(v, 5 + v.snelheid * 0.55),
      af = hoekje(Math.atan2(v.x - x, v.z - z) - v.kijk),
      s = Math.sin(v.kijk),
      c = Math.cos(v.kijk);
    let vrij = true;
    for (let d = 4; d < 6 + v.snelheid * 1.1; d += 1.2) if (this.M.hinder(v.x - s * d, v.z - c * d, v)) vrij = false;
    v.in.stuur = klem(-af * 2.4, -1, 1);
    v.in.gas = vrij ? klem((vaart - v.v) * 0.25 + 0.42, 0, 0.8) : 0;
    v.in.rem = vrij ? 0 : 0.7;
  }
  // ---- opnemen ----
  neemOp() {
    const { soort } = this;
    if (!soort) return;
    try {
      const stroom = this.M.R.domElement.captureStream(30),
        delen = [],
        geluid = this.app.stroom?.();
      for (const g of geluid?.getAudioTracks() || []) stroom.addTrack(g);
      const o = new MediaRecorder(stroom, { mimeType: soort, videoBitsPerSecond: 12e6 });
      o.ondataavailable = (e) => e.data.size && delen.push(e.data);
      o.onerror = (e) => console.warn('opnemen mislukt', soort, e.error?.name, e.error?.message);
      o.onstop = () => {
        for (const q of stroom.getTracks()) q.stop();
        if (!o.heel) return;
        if (delen.length) this.geef(new Blob(delen, { type: soort }), soort.includes('mp4') ? 'mp4' : 'webm');
        else this.mislukt();
      };
      o.start(1000);
      o.delen = delen;
      this.opname = o;
    } catch (e) {
      // lukt opnemen niet, dan speelt de film gewoon af
      console.warn('opnemen lukt niet', e);
    }
  }
  /** heel = tot het eind opgenomen; een halve film gaat weg */
  klaarOpname(heel) {
    const o = this.opname;
    this.opname = null;
    if (!o) return;
    // de browser is er onderweg zelf mee gestopt
    if (o.state === 'inactive') return heel && this.mislukt();
    o.heel = heel;
    // de laatste beelden zijn nog onderweg naar de opname
    if (heel) setTimeout(() => o.state !== 'inactive' && o.stop(), 500);
    else o.stop();
  }
  mislukt() {
    this.e.onder.textContent = t('De video opslaan is mislukt.');
  }
  geef(blob, eind) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'maartensdijk.' + eind;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
}
