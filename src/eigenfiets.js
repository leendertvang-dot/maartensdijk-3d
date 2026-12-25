// Je eigen fiets in beeld: frame, stuur dat meedraait, trappende benen en armen die het stuur vasthouden.
// De fiets volgt de speler en weet niets van toetsen of van de pagina.
import * as T from 'three';
import { Voertuig, laadModel } from './voertuig.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  naar = (dt, k) => 1 - Math.exp(-dt * k),
  OOG = 0.46, // zoveel meter zit je oog achter de trapas
  NEER = -0.17, // en zoveel kijk je omlaag, om je handen te zien
  BREED = 12, // zoveel graden kijk je op de fiets ruimer, zodat je het stuur ziet
  ACHTER = { ver: 3.9, op: 1.25, neer: -0.13 };

export class EigenFiets extends Voertuig {
  static async laad(M) {
    const f = new EigenFiets(M, await laadModel(M.L, 'fiets'), 34);
    M.voeg(f);
    return f;
  }
  constructor(M, model) {
    super(M, model, 34);
    this.staat = false; // je kunt er dwars doorheen lopen en het verkeer telt hem niet als hindernis
    this.soort = 'fiets';
    this.spiegelt = false; // te klein voor een eigen spiegeling, en zo kost hij minder
    this.breedte = 1.35;
    this.voet = [0.24, 0.85];
    this.pos = new T.Vector3();
    this.midden = new T.Vector3();
    this.achter = false; // camera achter de fiets in plaats van in je ogen
    this.kijk = this.trap = this.hel = this.draai = this.wiel = this.volgHoogte = 0;
    this.U.uLak.value.set(0.035, 0.07, 0.17);
    this.U.uLak2.value.set(0.05, 0.055, 0.075);
    this.U.uLamp.value.set(1, 0.6, 0, 0);
    const { assen, trap, heup, straal, balhoofd: b, helling, schouder, standaard } = model,
      groep = (x, y, z, ouder = this.g) => {
        const g = new T.Group();
        g.position.set(-y, z, -x);
        ouder.add(g);
        return g;
      };
    this.deel('frame', this.g);
    this.steun = groep(...standaard);
    this.deel('standaard', this.steun);
    // het stuur draait om het schuine balhoofd
    const scheef = groep(...b),
      recht = new T.Group();
    scheef.rotation.x = helling;
    this.stuur = new T.Group();
    recht.rotation.x = -helling;
    scheef.add(this.stuur);
    this.stuur.add(recht);
    this.deel('stuur', recht);
    this.wielen = [groep(assen[0], 0, straal), groep(assen[1] - b[0], 0, straal - b[2], recht)];
    for (const w of this.wielen) this.deel('wiel', w);
    this.kruk = groep(trap[0], 0, trap[1]);
    this.deel('kruk', this.kruk, { schaduw: false });
    // de berijder
    this.mens = new T.Group();
    this.g.add(this.mens);
    this.lijf = this.deel('lijf', this.mens);
    this.benen = [1, -1].map((s) => {
      const h = groep(heup[0], heup[1] * s, heup[2], this.mens),
        k = new T.Group();
      k.position.y = -model.dij;
      this.deel('dij', h);
      this.deel('scheen', k);
      h.add(k);
      return { s, h, k };
    });
    this.armen = [1, -1].map((s) => {
      const g = groep(schouder[0], schouder[1] * s, schouder[2], this.mens),
        greep = groep(model.hand[0] - b[0], model.hand[1] * s, model.hand[2] - b[2], recht),
        spiegel = new T.Group();
      spiegel.scale.x = s;
      g.add(spiegel);
      this.deel('arm', spiegel);
      const rust = new T.Vector3(
        -(model.hand[1] - schouder[1]) * s,
        model.hand[2] - schouder[2],
        -(model.hand[0] - schouder[0]),
      );
      return { s, g, greep, rust, lang: rust.length(), thuis: g.position.clone() };
    });
    this.p = new T.Vector3();
    this.a = new T.Vector3();
    this.q = new T.Quaternion();
    this.e = new T.Euler(0, 0, 0, 'YXZ');
    this.uit = { x: 0, y: 0, z: 0, kijk: 0, hoogte: 0, o: {} };
    this.toon(false);
  }
  get x() {
    return this.pos.x;
  }
  get z() {
    return this.pos.z;
  }
  /** opstappen: meteen onder de speler, zonder na te slepen */
  op(S) {
    this.kijk = S.koers;
    this.hel = this.draai = 0;
    this.volgHoogte = NaN;
    this.rijdt = true;
    this.mens.visible = true;
    this.sprong = true;
    this.toon(true);
  }
  /** afstappen: hij blijft op zijn standaard staan waar je was */
  af() {
    this.rijdt = false;
    this.mens.visible = false;
    this.houding(0, 0);
    this.steun.rotation.x = 0;
    this.plaats(0.045);
    this.plaats(0.045); // twee keer, want hij beweegt niet meer
  }
  /** voor de fotostand: de berijder helemaal in beeld, ook als je net nog door zijn ogen keek */
  heel(a) {
    if (!this.rijdt) return;
    const was = this.achter;
    this.achter = a || was;
    this.houding(this.sturen || 0, 0);
    this.achter = was;
    this.zet(this.pos, this.q);
  }
  plaats(hel) {
    const y = 0.012 + (this.M.ophoging?.(this.pos.x, this.pos.z, this.h) || 0);
    this.pos.y = Number.isNaN(this.volgHoogte) ? y : this.volgHoogte;
    this.zet(this.pos, this.q.setFromEuler(this.e.set(0, this.kijk, hel)));
    this.midden.set(this.pos.x, this.pos.y + 0.9, this.pos.z);
  }
  /** benen en trappers, stuur en armen */
  houding(sturen, v) {
    const m = this.model;
    this.stuur.rotation.y = sturen;
    this.kruk.rotation.x = -this.trap;
    for (const { s, h, k } of this.benen) {
      const a = this.trap + (s > 0 ? Math.PI : 0),
        px = m.trap[0] + Math.cos(a) * m.kruk - m.heup[0],
        py = m.trap[1] - Math.sin(a) * m.kruk + 0.052 - m.heup[2],
        l = Math.min(Math.hypot(px, py), m.dij + m.scheen - 0.002),
        buig = Math.acos((m.dij ** 2 + l * l - m.scheen ** 2) / (2 * m.dij * l)),
        knie = Math.acos((m.dij ** 2 + m.scheen ** 2 - l * l) / (2 * m.dij * m.scheen));
      h.rotation.x = Math.atan2(px, -py) + buig;
      k.rotation.x = -(Math.PI - knie);
    }
    // in je eigen ogen zou je tegen de binnenkant van je hoofd en jas aan kijken: die laten we dan weg
    this.lijf.visible = this.achter;
    this.g.updateMatrixWorld(true);
    for (const r of this.armen) {
      // door je eigen ogen zitten de schouders lager en verder naar achteren, anders vullen ze het beeld
      r.g.position.copy(r.thuis);
      if (!this.achter) r.g.position.add(this.p.set(-0.05 * r.s, -0.2, 0.32));
      this.mens.worldToLocal(r.greep.getWorldPosition(this.a)).sub(r.g.position);
      const l = this.a.length();
      r.g.quaternion.setFromUnitVectors(this.p.copy(r.rust).normalize(), this.a.divideScalar(l));
      r.g.scale.setScalar(l / r.lang);
    }
    this.mens.position.x = Math.sin(this.trap) * 0.006 * Math.min(1, v / 3);
  }
  /** elk beeld; S = speler op de fiets. Geeft waar de camera staat, of niets als je niet fietst */
  tik(dt, S, ruimte) {
    if (!this.rijdt) {
      if (this.g.visible) this.zet(this.pos, this.q.setFromEuler(this.e.set(0, this.kijk, 0.045)));
      return null;
    }
    const v = S.vaart,
      grond = 0.012 + (this.M.ophoging?.(S.x, S.z, S.h) || 0),
      om = Math.atan2(Math.sin(S.koers - this.kijk), Math.cos(S.koers - this.kijk)),
      snelheid = klem(dt > 0 ? om / dt : 0, -4, 4);
    this.draai += (snelheid - this.draai) * naar(dt, 7);
    this.kijk = S.koers;
    this.volgHoogte = Number.isNaN(this.volgHoogte)
      ? grond
      : this.volgHoogte + (grond - this.volgHoogte) * naar(dt, 14);
    // hoe harder je rijdt, hoe meer je overhelt en hoe minder je stuurt
    this.hel += (klem(this.draai * v * 0.055, -0.3, 0.3) - this.hel) * naar(dt, 6);
    const sturen = klem(this.draai * (0.95 / Math.max(1.6, Math.abs(v))), -0.55, 0.55);
    this.sturen = (this.sturen || 0) + (sturen - (this.sturen || 0)) * naar(dt, 9);
    const { straal, assen } = this.model;
    this.wiel = (this.wiel + (v / straal) * dt) % (Math.PI * 2);
    for (const w of this.wielen) w.rotation.x = -this.wiel;
    // trappen zolang er kracht op staat; anders freewheel je met de trappers stil
    if (S.trapt && v > 0) this.trap = (this.trap + Math.max(v, 0.8) * 1.15 * dt) % (Math.PI * 2);
    this.steun.rotation.x = 1.45;
    const fx = -Math.sin(this.kijk),
      fz = -Math.cos(this.kijk);
    // na een sprong over de kaart niet door het beeld vegen
    if (Math.hypot(S.x + fx * OOG - this.pos.x, S.z + fz * OOG - this.pos.z) > 3) {
      this.sprong = true;
      this.volgHoogte = grond;
    }
    this.pos.set(S.x + fx * OOG, 0, S.z + fz * OOG);
    this.houding(this.sturen, v);
    this.plaats(this.hel);
    return this.camera(dt, S, ruimte);
  }
  camera(dt, S, ruimte) {
    const u = this.uit,
      y = this.volgHoogte;
    if (!this.achter) {
      // je hoofd blijft rechter dan de fiets
      const opzij = -Math.sin(this.hel) * S.oog * 0.75,
        c = Math.cos(this.kijk),
        s = Math.sin(this.kijk),
        deint = S.bob && S.trapt ? Math.sin(this.trap * 2) * 0.006 : 0;
      Object.assign(u, {
        x: S.x + c * opzij,
        y: y + S.oog + deint,
        z: S.z - s * opzij,
        kijk: S.kijk,
        hoogte: Math.max(-1.35, S.hoogte + NEER),
      });
      u.o = { rol: this.hel * 0.3, near: 0.06, fov: this.M.fov + BREED };
      return u;
    }
    const h = klem(ACHTER.neer + S.hoogte, -1.3, 0.35),
      p = this.a.set(this.pos.x, y + ACHTER.op, this.pos.z),
      dx = Math.sin(S.kijk) * Math.cos(h),
      dy = -Math.sin(h),
      dz = Math.cos(S.kijk) * Math.cos(h),
      vrij = ruimte(p, dx, dy, dz, ACHTER.ver);
    this.afst = this.afst && vrij > this.afst ? this.afst + (vrij - this.afst) * naar(dt, 3) : vrij;
    Object.assign(u, {
      x: p.x + dx * this.afst,
      y: Math.max(p.y + dy * this.afst, y + 0.35),
      z: p.z + dz * this.afst,
      kijk: S.kijk,
      hoogte: h,
    });
    u.o = { near: 0.12 };
    return u;
  }
}
