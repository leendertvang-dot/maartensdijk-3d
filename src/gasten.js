// De andere spelers in beeld: te voet, op de fiets en in elk voertuig, met een naambordje erboven.
// Ze staan niet in de weg: je kunt door elkaar heen lopen en rijden, want op afstand klopt een botsing nooit precies.
import * as T from 'three';
import { laadModel, stofNr } from './voertuig.js';
import { EigenFiets } from './eigenfiets.js';
import { Schaduwen } from './verkeer.js';
import { Pop } from './spelers.js';
import { maakToestel } from './rit.js';
import { KLEUREN, PLEK, SOORTEN, Volger, maakStand } from './samen.js';
import { t } from './taal.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  naar = (dt, k) => 1 - Math.exp(-dt * k),
  // bewegingsnummers van de voetballers: tijdens een wedstrijd zie je de anderen dus niet
  NRS = [27, 28, 29, 30, 31, 8],
  ZICHT = 1400, // verder weg tekenen we ze niet
  DICHT = 45, // binnen deze afstand ook het interieur
  FASEN = ['grond', 'val', 'open', 'zweef'],
  // lengte, breedte en hoogte voor de schaduw en het verkeer
  MAAT = { loop: [0.34, 0.5, 1.75], fiets: [1.8, 0.62, 1.8], auto: [4.5, 1.95, 1.3], trekker: [4.3, 2.2, 2.7] },
  LUCHT = { heli: [9, 2.2, 3], f35: [15.6, 9, 2.5], chinook: [15.5, 3.8, 5.7] };

/** iemand te voet: de voetballer, in een lange broek en een shirt in zijn eigen kleur */
class Loper extends Pop {
  constructor(M, model, id) {
    super(M, model, NRS[id], { i: id, ploeg: 0, keeper: false });
    const { U } = this,
      nr = stofNr('broek'),
      { glslVersion, vertexShader, fragmentShader } = this.mat,
      uniforms = { ...U, uMa: { value: U.uMa.value.slice() }, uMb: { value: U.uMb.value.slice() } },
      stof = new T.RawShaderMaterial({ glslVersion, vertexShader, fragmentShader, uniforms });
    // blote benen en voetbalsokken worden een lange broek
    for (const n of [model.huid, stofNr('jas')]) {
      uniforms.uMa.value[n] = U.uMa.value[nr];
      uniforms.uMb.value[n] = U.uMb.value[nr];
    }
    U.uLak2.value.set(0.035, 0.05, 0.09);
    for (const { h, n } of this.been) for (const m of [...h.children, ...n.children]) if (m.isMesh) m.material = stof;
  }
}

/** wat er over jou de lijn op gaat; niets zien = 'weg' */
export function eigenStand(tijd, { M, S, R, weg }) {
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
      extra: [S.trapt ? 1 : 0],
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
      extra: [v.stuur, v.in.rem > 0 ? 1 : 0, v.in.hand ? 1 : 0],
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

class Gast {
  constructor(M, id, vak) {
    Object.assign(this, { M, id });
    [this.naam, this.kleur, this.lak] = KLEUREN[id];
    this.volger = new Volger();
    this.vormen = {}; // soort -> toestel, of een belofte daarvan
    this.soort = 'weg';
    this.p = new T.Vector3();
    this.bord = document.createElement('div');
    this.bord.style.setProperty('--k', this.kleur);
    this.bord.append(document.createElement('b'), document.createElement('small'));
    this.bord.hidden = true;
    vak.append(this.bord);
  }
  /** het toestel ophalen; zolang het laadt zie je hem niet */
  vorm(soort) {
    const v = this.vormen[soort];
    if (v !== undefined) return v;
    this.vormen[soort] = null;
    this.maak(soort).then(
      (v) => {
        this.kleed(soort, v);
        v.toon(false);
        this.M.voertuigen.add(v.g);
        this.vormen[soort] = v;
      },
      (e) => {
        console.error(e);
        // later nog eens proberen, maar niet elk beeld
        setTimeout(() => delete this.vormen[soort], 5000);
      },
    );
    return null;
  }
  async maak(soort) {
    const { M, id } = this;
    await M.laadDak();
    if (soort === 'loop') return new Loper(M, await laadModel(M.L, 'speler'), id);
    if (soort !== 'fiets') return maakToestel(M, soort, NRS[id]);
    const f = new EigenFiets(M, await laadModel(M.L, 'fiets'));
    f.U.uNr.value = f.nr = NRS[id];
    f.achter = true; // zijn hele lijf, niet wat je zelf ziet
    return f;
  }
  kleed(soort, v) {
    if (['loop', 'fiets', 'auto', 'parachute'].includes(soort)) v.U.uLak.value.set(...this.lak);
  }
  weg() {
    this.v?.toon(false);
    if (this.v?.sporen) this.v.sporen.tik(9); // rook en stof van zijn F-35 meteen opruimen
    this.v = null;
    this.bord.hidden = true;
  }
  tik(dt, nu) {
    const q = this.volger.op(nu);
    if (!q) return;
    const { s } = q,
      soort = SOORTEN[s[0]],
      v = soort === 'weg' ? null : this.vorm(soort);
    [this.x, this.y, this.z, this.kijk] = [s[2], s[3], s[4], s[5]];
    this.vaart = s[8];
    this.soort = soort;
    if (v !== this.v) {
      this.weg();
      this.v = v;
      if (v) {
        if (soort === 'fiets') v.op({ koers: s[5] });
        v.toon(true);
      }
    }
    if (!v) return;
    if (q.sprong || Math.hypot(this.x - this.vx, this.z - this.vz) > 30) v.sprong = true;
    this.vx = this.x;
    this.vz = this.z;
    if (soort === 'loop') this.loop(v, s, dt);
    else if (soort === 'fiets') this.fiets(v, s, dt);
    else if (soort === 'parachute') this.val(v, s, dt);
    else if (LUCHT[soort]) this.vlieg(v, s, dt);
    else this.rijd(v, s, dt);
  }
  loop(v, s, dt) {
    const q = v.s;
    q.v = s[8];
    q.loop = (q.loop || 0) + s[8] * dt;
    // hij draait vlot mee, ook als hij in een keer omkeert
    q.kijk =
      v.sprong || q.kijk === undefined
        ? s[5]
        : q.kijk + Math.atan2(Math.sin(s[5] - q.kijk), Math.cos(s[5] - q.kijk)) * naar(dt, 12);
    q.duik = 0;
    q.x = q.z = 0;
    this.tijd = (this.tijd || 0) + dt;
    v.beweeg(this.x, this.z, this.M.ophoging?.(this.x, this.z, s[3]) || 0, this.tijd, dt, {});
  }
  fiets(v, s, dt) {
    v.tik(
      dt,
      { x: s[2], z: s[4], h: s[3], koers: s[5], kijk: s[5], hoogte: 0, oog: 1.64, vaart: s[8], trapt: s[9] > 0.5 },
      () => 1,
    );
  }
  rijd(v, s, dt) {
    // de carrosserie duikt en helt uit zichzelf: dat volgt uit hoe hard hij rijdt en draait
    const trek = klem((s[8] - v.v) / Math.max(dt, 0.004), -11, 9),
      draai = Math.atan2(Math.sin(s[5] - v.kijk), Math.cos(s[5] - v.kijk)) / Math.max(dt, 0.004);
    v.duik += (trek * 0.0032 - v.duik) * naar(dt, 5);
    v.hel += (klem(draai * s[8], -11, 11) * -0.0052 - v.hel) * naar(dt, 5);
    v.tijd += dt;
    v.motor = true;
    v.h = s[3];
    [v.x, v.z, v.kijk, v.v, v.stuur, v.in.rem, v.in.hand] = [s[2], s[4], s[5], s[8], s[9], s[10], s[11]];
    v.plaats(dt);
  }
  vlieg(v, s, dt) {
    const was = this.was || (this.was = new T.Vector4()),
      uWas = this.M.U.uWas.value,
      i = 1 / Math.max(dt, 0.004);
    v.v.set((s[2] - v.pos.x) * i, (s[3] - v.pos.y) * i, (s[4] - v.pos.z) * i);
    if (v.v.length() > 500) v.v.set(0, 0, 0);
    v.pos.set(s[2], s[3], s[4]);
    [v.kijk, v.neig, v.rol, v.toeren] = [s[5], s[6], s[7], klem(s[9], 0, 1)];
    v.staat = s[10] > 0.5;
    v.motor = v.toeren > 0.05;
    v.tijd += dt;
    v.grond = this.M.dakhoogte(s[2], s[4]);
    if (this.soort === 'f35') {
      v.hang = s[11];
      v.naduw = s[12];
      v.duw = klem(s[8] / 120, 0, 1);
    } else {
      v.klepStand = s[11];
      v.klepOpen = s[11] > 0.5;
    }
    // het gras onder jou blijft van jouw rotor
    was.copy(uWas);
    v.plaats(dt);
    uWas.copy(was);
  }
  val(v, s, dt) {
    v.pos.set(s[2], s[3], s[4]);
    [v.kijk, v.neig, v.rol, v.buig, v.open, v.rem, v.draai] = [s[5], s[6], s[7], s[8], klem(s[9], 0, 1), s[11], s[12]];
    const fase = FASEN[Math.round(s[10])] || 'val';
    if (fase !== v.fase) v.t = 0;
    v.fase = fase;
    v.staat = fase === 'grond';
    v.tijd = (v.tijd || 0) + dt;
    v.t = (v.t || 0) + dt;
    v.plaats(dt);
  }
  /** het bordje, en ver weg minder detail */
  bij(cam, b, h, ver) {
    const { v, bord, p } = this,
      zichtbaar = !!v && ver < ZICHT;
    if (v) {
      v.g.visible = zichtbaar;
      const binnen = v.model.delen.binnen;
      if (binnen) v.g.traverse((m) => m.geometry === binnen && (m.visible = ver < DICHT));
    }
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
  /** wie op de grond rijdt of loopt: het verkeer hoort voor hem te remmen */
  hindernissen() {
    return [...this.G.values()]
      .filter((g) => g.v && MAAT[g.soort])
      .map((g) => ({ x: g.x, z: g.z, maat: MAAT[g.soort] }));
  }
}
