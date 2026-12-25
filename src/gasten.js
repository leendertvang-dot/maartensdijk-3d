// De andere spelers in beeld: te voet, op de fiets en in elk voertuig, met een naambordje erboven.
// Ze staan niet in de weg: je kunt door elkaar heen lopen en rijden, want op afstand klopt een botsing nooit precies.
import * as T from 'three';
import { Schaduwen } from './verkeer.js';
import { MAAT, LUCHT, Medespeler } from './medespeler.js';
import { KLEUREN, PLEK, Volger, maakStand } from './samen.js';
import { t } from './taal.js';

const // bewegingsnummers van de voetballers: tijdens een wedstrijd zie je de anderen dus niet
  NRS = [27, 28, 29, 30, 31, 8],
  ZICHT = 1400, // verder weg tekenen we ze niet
  FASEN = ['grond', 'val', 'open', 'zweef'];

/** wat er over jou de lijn op gaat; niets zien = 'weg' */
export function eigenStand(tijd, { M, S, R, weg, toet }) {
  if (weg) return maakStand('weg', tijd, { x: S.x, z: S.z, kijk: S.kijk });
  const { v } = R;
  if (!v) {
    const vaart = S.fiets ? S.vaart : Math.hypot(S.vx, S.vz),
      kijk = S.fiets ? S.koers : vaart > 0.5 ? Math.atan2(-S.vx, -S.vz) : S.kijk;
    return maakStand(S.fiets ? 'fiets' : 'loop', tijd, {
      x: S.x,
      y: S.h || 0,
      z: S.z,
      kijk,
      vaart,
      extra: [S.trapt ? 1 : 0, 0, 0, 0, toet && S.fiets ? 1 : 0],
    });
  }
  const { soort } = v;
  if (!v.lucht)
    return maakStand(soort, tijd, {
      x: v.x,
      y: v.h || 0,
      z: v.z,
      kijk: v.kijk,
      vaart: v.v,
      extra: [v.stuur, v.in.rem > 0 ? 1 : 0, v.in.hand ? 1 : 0, v.vorm === 'groot' ? 1 : 0, toet ? 1 : 0],
    });
  const plek = { x: v.pos.x, y: v.pos.y, z: v.pos.z, kijk: v.kijk, neig: v.neig, rol: v.rol };
  if (soort === 'parachute')
    return maakStand(soort, tijd, { ...plek, vaart: v.buig, extra: [v.open, FASEN.indexOf(v.fase), v.rem, v.draai] });
  return maakStand(soort, tijd, {
    ...plek,
    vaart: v.snelheid,
    extra: [v.toeren, v.staat ? 1 : 0, soort === 'f35' ? v.hang : v.klepStand || 0, soort === 'f35' ? v.naduw : 0],
  });
}

class Gast extends Medespeler {
  constructor(M, id, vak) {
    super(M, id, NRS[id], KLEUREN[id][2]);
    [this.naam, this.kleur] = KLEUREN[id];
    this.volger = new Volger();
    this.p = new T.Vector3();
    this.bord = document.createElement('div');
    this.bord.style.setProperty('--k', this.kleur);
    this.bord.append(document.createElement('b'), document.createElement('small'));
    this.bord.hidden = true;
    vak.append(this.bord);
  }
  weg() {
    super.weg();
    this.bord.hidden = true;
  }
  tik(dt, nu) {
    const q = this.volger.op(nu);
    if (!q) return;
    this.stand(q.s, dt, q.sprong);
    this.vaart = Math.abs(q.s[8]);
    this.toeter = q.s[13] > 0.5;
  }
  /** het bordje, en ver weg minder detail */
  bij(cam, b, h, ver) {
    const { v, bord, p } = this,
      zichtbaar = !!v && ver < ZICHT;
    this.detail(zichtbaar, ver);
    if (this.soort === 'weg' || !v) return (bord.hidden = true);
    const hoog = LUCHT[this.soort]?.[2] || (this.soort === 'parachute' ? 2.2 : MAAT[this.soort][2]);
    p.set(this.x, v.g.position.y + hoog + 0.35, this.z).project(cam);
    bord.hidden = p.z > 1 || p.z < -1 || Math.abs(p.x) > 1.05 || Math.abs(p.y) > 1.05;
    if (bord.hidden) return;
    bord.style.transform = `translate(${(((p.x + 1) / 2) * b).toFixed(1)}px,${(((1 - p.y) / 2) * h).toFixed(1)}px) translate(-50%,-100%)`;
    const naam = t(this.naam),
      afstand = ver < 25 ? '' : ver < 995 ? Math.round(ver / 5) * 5 + ' m' : (ver / 1000).toFixed(1) + ' km';
    if (bord.firstChild.textContent !== naam) bord.firstChild.textContent = naam;
    if (bord.lastChild.textContent !== afstand) bord.lastChild.textContent = afstand;
  }
}

export class Gasten {
  /** vak = element waar de naambordjes in komen */
  constructor(M, vak) {
    Object.assign(this, { M, vak });
    this.G = new Map();
    this.oud = new Map(); // wie weg is houdt zijn modellen, voor als hij of een ander terugkomt
    this.schaduw = new Schaduwen(M, PLEK);
    M.voertuigen.add(this.schaduw.o);
    this.verstopt = false;
    M.leven.push(this);
  }
  stand(id, s, nu) {
    let g = this.G.get(id);
    if (!g) {
      g = this.oud.get(id) || new Gast(this.M, id, this.vak);
      g.volger = new Volger();
      g.soort = 'weg';
      this.oud.delete(id);
      this.G.set(id, g);
    }
    g.volger.voeg(s, nu);
  }
  weg(id) {
    const g = this.G.get(id);
    if (!g) return;
    g.weg();
    this.oud.set(id, g);
    this.G.delete(id);
  }
  leeg() {
    for (const id of [...this.G.keys()]) this.weg(id);
  }
  /** verstop = tijdens een wedstrijd en binnen in de kerk */
  tik(dt, nu, verstop) {
    this.verstopt = verstop;
    for (const g of this.G.values())
      if (verstop) g.weg();
      else g.tik(dt, nu);
  }
  /** voor motor.js, vlak voor het tekenen */
  bij(oog) {
    const { cam } = this.M,
      L = [];
    if (this.G.size) cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    for (const g of this.G.values()) {
      if (g.x === undefined) continue;
      g.bij(cam, innerWidth, innerHeight, Math.hypot(g.x - oog.x, (g.y || 0) - oog.y, g.z - oog.z));
      if (!g.v) continue;
      const maat =
        MAAT[g.soort] || (LUCHT[g.soort] && g.v.pos.y - this.M.ophoging(g.x, g.z, g.v.pos.y) < 0.6 && LUCHT[g.soort]);
      if (maat)
        L.push({ x: g.v.g.position.x, z: g.v.g.position.z, kijk: g.kijk, v: 0, maat, fiets: g.soort === 'fiets' });
    }
    this.schaduw.zet(L, oog);
  }
  dingen() {
    return [...this.G.values()].filter((g) => g.v?.g.visible).map(({ v }) => [v.nr, v.nu, v.vorig]);
  }
  /** voor het geluid: wie waar rijdt of vliegt */
  get klank() {
    return [...this.G]
      .filter(([, g]) => g.v)
      .map(([id, { soort, x, y, z, vaart, toeter }]) => ({ id: 'g' + id, soort, x, y, z, v: vaart, toeter }));
  }
  /** wie op de grond rijdt of loopt: het verkeer hoort voor hem te remmen */
  hindernissen() {
    return [...this.G.values()]
      .filter((g) => g.v && MAAT[g.soort])
      .map((g) => ({ x: g.x, z: g.z, maat: MAAT[g.soort] }));
  }
}
