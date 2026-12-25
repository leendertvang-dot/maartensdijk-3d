// Iemand anders in beeld, te voet of in een voertuig: een andere speler bij samen spelen, of een tegenstander in een race.
// Een stand is de rij getallen uit samen.js.
import * as T from 'three';
import { grof, laadModel, stofNr } from './voertuig.js';
import { EigenFiets } from './eigenfiets.js';
import { Pop } from './spelers.js';
import { maakToestel } from './rit.js';
import { VORMEN } from './boer.js';
import { SOORTEN } from './samen.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  naar = (dt, k) => 1 - Math.exp(-dt * k),
  VERAF = 80, // en vanaf hier een lichtere versie van het model
  DICHT = 45, // binnen deze afstand ook het interieur
  FIJN = 0.09, // kleinere vormen dan dit, in meters, vallen daarin weg
  FASEN = ['grond', 'val', 'open', 'zweef'];
// lengte, breedte en hoogte voor de schaduw en het verkeer
export const MAAT = {
    loop: [0.34, 0.5, 1.75],
    fiets: [1.8, 0.62, 1.8],
    auto: [4.5, 1.95, 1.3],
    trekker: [4.3, 2.2, 2.7],
  },
  LUCHT = { heli: [9, 2.2, 3], f35: [15.6, 9, 2.5], chinook: [15.5, 3.8, 5.7] };

/** iemand te voet: de voetballer, in een lange broek en een shirt in zijn eigen kleur */
class Loper extends Pop {
  constructor(M, model, nr, id) {
    super(M, model, nr, { i: id, ploeg: 0, keeper: false });
    const { U } = this,
      broek = stofNr('broek'),
      { glslVersion, vertexShader, fragmentShader } = this.mat,
      uniforms = { ...U, uMa: { value: U.uMa.value.slice() }, uMb: { value: U.uMb.value.slice() } },
      stof = new T.RawShaderMaterial({ glslVersion, vertexShader, fragmentShader, uniforms });
    // blote benen en voetbalsokken worden een lange broek
    for (const n of [model.huid, stofNr('jas')]) {
      uniforms.uMa.value[n] = U.uMa.value[broek];
      uniforms.uMb.value[n] = U.uMb.value[broek];
    }
    U.uLak2.value.set(0.035, 0.05, 0.09);
    for (const { h, n } of this.been) for (const m of [...h.children, ...n.children]) if (m.isMesh) m.material = stof;
  }
}

export class Medespeler {
  /** nr = nummer voor de bewegingsvector, lak = zijn kleur; groep = waar hij in getekend wordt */
  constructor(M, id, nr, lak, groep = M.voertuigen) {
    Object.assign(this, { M, id, nr, lak, groep });
    this.vormen = {}; // soort -> toestel, of een belofte daarvan
    this.soort = 'weg';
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
        this.groep.add(v.g);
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
    const { M, id, nr } = this;
    await M.laadDak();
    if (soort === 'loop') return new Loper(M, await laadModel(M.L, 'speler'), nr, id);
    if (soort !== 'fiets') return maakToestel(M, soort, nr);
    const f = new EigenFiets(M, await laadModel(M.L, 'fiets'));
    f.U.uNr.value = f.nr = nr;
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
  }
  /** sprong = hij stond net ergens anders */
  stand(s, dt, sprong = false) {
    const soort = SOORTEN[s[0]],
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
    if (sprong || Math.hypot(this.x - this.vx, this.z - this.vz) > 30) v.sprong = true;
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
  /** iemand stapt over op de andere trekker */
  trekker(v, vorm) {
    if (v.vorm === vorm || v.haalt) return;
    v.haalt = true;
    laadModel(this.M.L, VORMEN[vorm].model)
      .then((m) => v.wordt(vorm, m))
      .catch((e) => console.error(e))
      .finally(() => (v.haalt = false));
  }
  rijd(v, s, dt) {
    if (v.vorm) this.trekker(v, s[12] > 0.5 ? 'groot' : 'klein');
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
  /** ver weg minder detail */
  detail(zichtbaar, ver) {
    const { v } = this;
    if (!v) return;
    v.g.visible = zichtbaar;
    const binnen = v.model.delen.binnen;
    if (binnen) v.g.traverse((m) => (m.userData.heel || m.geometry) === binnen && (m.visible = ver < DICHT));
    const licht = ver > VERAF * (this.licht ? 0.85 : 1);
    if (licht === this.licht && v === this.lichtVan) return;
    this.licht = licht;
    this.lichtVan = v;
    const delen = new Set(Object.values(v.model.delen));
    v.g.traverse((m) => {
      const g = m.userData.heel || m.geometry;
      if (!delen.has(g)) return;
      m.userData.heel = g;
      m.geometry = licht ? grof(g, FIJN) : g;
    });
  }
}
