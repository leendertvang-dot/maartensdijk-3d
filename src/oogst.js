// Balen ophalen met de trekker en de balenkar: waar de balen liggen, wat je op dit moment kunt doen en wat al op het erf ligt.
// Weet niets van knoppen of toetsen: karpaneel.js laat zien wat stand() geeft en roept doe() aan.
import { laadModel } from './voertuig.js';
import { achter, hoekje } from './aanhanger.js';
import { Baalbeeld, PAK } from './baalbeeld.js';
import { Balen } from './balen.js';
import { Kar } from './kar.js';

// Het hooiland achter de boerderij aan de Dorpsweg. Het eerste pad loopt door (-277.7, 250) en helt 0.36 naar het oosten;
// een baal ligt op zoveel meter naast dat pad (plus is oost) en zo ver naar het noorden. Tussen de percelen liggen sloten.
const PAD = [-277.7, 250, 0.36],
  LANGS = Math.atan(PAD[2]),
  RIJEN = [
    // tussen de twee paden, naast het erf
    [15, 188, 219, 251, 284],
    [29, 199, 230, 262, 296],
    [43, 184, 216, 248, 279],
    // aan de westkant
    [-18, 224, 257, 291],
    [-37, 236, 271, 305],
    // voorbij het tweede pad
    [73, 192, 226, 261],
    [90, 209, 244, 280],
  ];
/** [x, z, kijk] per baal; een pers legt ze nooit precies recht */
export const LAND = RIJEN.flatMap(([opzij, ...l], i) =>
  l.map((y, j) => {
    const w = (k) => Math.sin((i * 7 + j * 3 + 1) * 12.9898 * k) * 0.5;
    return [
      PAD[0] + (y - PAD[1]) * PAD[2] + opzij * Math.cos(LANGS) + w(1) * 2,
      -(y - opzij * Math.sin(LANGS) + w(1.7) * 3),
      -LANGS + w(2.3) * 0.5 + (i % 2 ? Math.PI : 0),
    ];
  }),
);
// de betonplaat op het erf waar ze heen moeten, en waar de kar klaarstaat
const ERF = [
    [-298.7, 163.5],
    [-262, 150.5],
    [-268.5, 131],
    [-304.5, 143.5],
  ].map(([x, y]) => [x, -y]),
  MIDDEN = [0, 1].map((i) => ERF.reduce((t, p) => t + p[i], 0) / ERF.length),
  KLAAR = [-283, -146.5, (70 * Math.PI) / 180];
export const PLEK = { naam: 'Het hooiland', x: -290.5, y: 196, k: 24 };
/** stapels van grote pakken stro op de erven, en losse in het weiland bij de Dorpsweg: midden, richting, breed, lang, hoog */
const STAPELS = [
  [-321, 180, 20, 2, 3, 3],
  [-5, 150, 72, 2, 2, 2],
  [150, 128, 14, 2, 3, 2],
  [-72, 118, 63, 1, 1, 1],
  [-61, 129, 40, 1, 1, 1],
  [-79, 101, 75, 1, 1, 1],
];
const PAKKEN = STAPELS.flatMap(([x, y, graad, breed, lang, hoog], s) => {
  const kijk = (-graad * Math.PI) / 180,
    l = [];
  for (let h = 0; h < hoog; h++)
    for (let b = 0; b < breed; b++)
      for (let a = 0; a < lang; a++) {
        // bovenop ontbreekt er een, en ze liggen nooit helemaal gelijk
        if (hoog > 1 && h === hoog - 1 && a === lang - 1 && b) continue;
        const w = Math.sin((s * 31 + h * 11 + b * 5 + a * 3 + 1) * 78.233) * 0.5,
          [px, pz] = achter(x, -y, kijk, (a - (lang - 1) / 2) * 2.34, (b - (breed - 1) / 2) * 1.24 + w * 0.07);
        l.push([px, PAK[1] * (2 * h + 1), pz, kijk + w * 0.05 + (hoog > 1 ? 0 : w * 0.4)]);
      }
  return l;
});
const GROND = PAKKEN.filter((p) => p[1] < PAK[1] + 0.1);

export class Oogst {
  /** seintjes = { gekoppeld, gepakt, gelegd, plof(k), binnen(aantal, totaal), klaar } */
  constructor(M, seintjes = {}) {
    this.M = M;
    this.op = seintjes;
    this.klaar = false;
    this.binnen = 0;
  }
  /** een keer ophalen; lukt het niet, dan probeert hij het een volgende keer weer */
  laad(trekker, klein) {
    return (this.bezig ||= this.haal(trekker, klein).catch((e) => {
      this.bezig = null;
      throw e;
    }));
  }
  async haal(trekker, klein) {
    const { M } = this,
      kar = new Kar(M, await laadModel(M.L, 'kar'));
    this.trekker = trekker;
    this.balen = new Balen(LAND, {
      vast: (x, z, b) => this.vast(x, z, b),
      hard: (x, z) => [0, 1].includes(M.bodem(x, z)),
    });
    this.beeld = new Baalbeeld(M, LAND.length, PAKKEN, klein);
    this.balen.opPlof = (b, k) => this.op.plof?.(k, b);
    this.kar = kar;
    kar.opVal = (b, terug, omlaag) => {
      const s = Math.sin(kar.kijk),
        c = Math.cos(kar.kijk);
      this.balen.los(b, s * terug, omlaag, c * terug);
    };
    kar.kraan.opPak = (b) => {
      b.waar = 'kraan';
      this.balen.anders = true;
      this.op.gepakt?.(b);
    };
    kar.kraan.opLeg = (b, plek) => {
      b.waar = 'kar';
      kar.leg(b, plek);
      this.op.gelegd?.(b);
    };
    Object.assign(kar, { x: KLAAR[0], z: KLAAR[1], kijk: KLAAR[2] });
    kar.toon(true);
    M.voeg(kar);
    M.leven.push(this);
    this.klaar = true;
    this.tik(0);
    return this;
  }
  /** staat hier iets waar een rollende baal tegenaan botst? */
  vast(x, z, zelf) {
    if (this.M.vast(x, z)) return true;
    return this.M.vloot.some((v) => {
      if (!v.g.visible || (v.pos && !v.staat) || !v.voet) return false;
      const dx = x - v.x,
        dz = z - v.z,
        s = Math.sin(v.kijk),
        c = Math.cos(v.kijk),
        uit = Math.max(Math.abs(dx * c - dz * s) - v.voet[0], Math.abs(dx * s + dz * c) - v.voet[1]);
      // een baal die net van de kar rolt zit er nog half onder: weg van de kar mag altijd
      return uit < 0 && !(v === this.kar && Math.hypot(dx, dz) > Math.hypot(zelf.x - v.x, zelf.z - v.z));
    });
  }
  // ---- voor de motor: zie M.leven ----
  bij() {}
  raak(x, z) {
    for (const [px, , pz, kijk] of GROND) {
      const dx = x - px,
        dz = z - pz,
        s = Math.sin(kijk),
        c = Math.cos(kijk);
      if (Math.abs(dx * c - dz * s) < PAK[0] && Math.abs(dx * s + dz * c) < PAK[2]) return this;
    }
    return this.balen.raak(x, z);
  }

  // ---- wat kun je nu doen ----
  /** ligt een baal op het erf? Hij mag er een paar meter naast gerold zijn */
  opErf(x, z) {
    return this.buitenErf(x, z) < 4;
  }
  /** hoeveel meter een plek buiten de betonplaat ligt; erop is het nul */
  buitenErf(x, z) {
    let in_ = false,
      ver = 1e9;
    for (let i = 0, j = ERF.length - 1; i < ERF.length; j = i++) {
      const [ax, az] = ERF[i],
        [bx, bz] = ERF[j],
        ux = bx - ax,
        uz = bz - az,
        t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz)));
      if (az > z !== bz > z && x < ax + (ux * (z - az)) / uz) in_ = !in_;
      ver = Math.min(ver, Math.hypot(x - ax - ux * t, z - az - uz * t));
    }
    return in_ ? 0 : ver;
  }
  /** de dichtstbijzijnde baal in het land, gezien vanaf de kraan of de trekker */
  volgende(x, z) {
    let beste = null,
      ver = 1e9;
    for (const b of this.balen.l) {
      if (b.waar !== 'land' || this.opErf(b.x, b.z)) continue;
      const d = Math.hypot(b.x - x, b.z - z);
      if (d < ver) [beste, ver] = [b, d];
    }
    return beste;
  }
  /** de baal die de kraan nu kan pakken; op het erf laat hij ze liggen */
  get pakbaar() {
    const { kar } = this;
    if (!kar.trekker || kar.vol || kar.kip || kar.hoek > 0.01 || kar.kraan.bezig) return null;
    let beste = null,
      ver = 1e9;
    for (const b of this.balen.l) {
      if (b.waar !== 'land' || this.opErf(b.x, b.z) || !kar.kan(b)) continue;
      const d = Math.hypot(...kar.naarKar(b.x, b.z).map((v, i) => v - (i ? 0 : kar.kraan.voor)));
      if (d < ver) [beste, ver] = [b, d];
    }
    return beste;
  }
  /** staat de achterkant van de kar boven het erf? */
  get losplek() {
    const { x, z, kijk } = this.kar;
    return [2.4, 4.5].every((d) => this.buitenErf(...achter(x, z, kijk, d)) < 1.5);
  }
  /**
   * alles wat het paneel nodig heeft: hoofd = wat de grote knop nu doet, kip en koppel = de kleine knoppen (of niets),
   * naar = waar je heen moet met afstand en richting ten opzichte van de trekker
   */
  stand() {
    const { kar, balen, trekker: t } = this,
      n = kar.lading.length + (kar.kraan.vast ? 1 : 0),
      aan = !!kar.trekker,
      om = kar.kip || kar.hoek > 0.03,
      stil = t.snelheid < 0.6,
      totaal = balen.l.length;
    let hoofd = null,
      doel = null;
    if (!aan) hoofd = kar.dichtbij(t) ? 'aankoppelen' : 'brengen';
    else if (this.binnen === totaal) hoofd = 'opnieuw';
    else if (om) hoofd = 'omlaag';
    else if (kar.kraan.bezig) hoofd = 'bezig';
    else if (this.pakbaar) hoofd = 'laden';
    else if (n && this.losplek) hoofd = 'kippen';
    if (aan && this.binnen < totaal) {
      const b = !kar.vol && this.volgende(t.x, t.z);
      doel = b ? { wat: 'baal', x: b.x, z: b.z } : n ? { wat: 'erf', x: MIDDEN[0], z: MIDDEN[1] } : null;
      if (doel) {
        const dx = doel.x - t.x,
          dz = doel.z - t.z;
        doel.ver = Math.hypot(dx, dz);
        // vlakbij, maar de achterkant staat er nog niet
        doel.dichtbij = doel.wat === 'erf' && this.buitenErf(t.x, t.z) < 12;
        doel.om = hoekje(Math.atan2(-dx, -dz) - t.kijk);
      }
    }
    return {
      hoofd,
      kan: hoofd && hoofd !== 'bezig' && (hoofd === 'laden' || hoofd === 'opnieuw' || stil || hoofd === 'omlaag'),
      kip: aan && (om || (n > 0 && stil && !kar.kraan.bezig && hoofd !== 'kippen')),
      om,
      koppel: aan && stil && !om && !kar.kraan.bezig,
      op: n,
      plaats: kar.sleuven.length,
      binnen: this.binnen,
      totaal,
      naar: doel,
    };
  }
  /** voert uit wat de knop zegt; geeft niets, of waarom het niet kan */
  doe(wat) {
    const { kar, trekker: t } = this;
    if (wat === 'aankoppelen') kar.koppel(t);
    else if (wat === 'brengen') {
      if (!kar.breng(t)) return 'geen plek';
    } else if (wat === 'laden') {
      const b = this.pakbaar;
      if (b) kar.laad(b);
    } else if (wat === 'kippen') kar.kip = true;
    else if (wat === 'omlaag') kar.kip = false;
    else if (wat === 'afkoppelen') kar.ontkoppel();
    else if (wat === 'opnieuw') {
      this.balen.nieuw(LAND);
      kar.lading = [];
      kar.gewicht();
      this.binnen = 0;
    }
    if (wat === 'aankoppelen' || wat === 'brengen') this.op.gekoppeld?.();
    return null;
  }

  // ---- elk beeld ----
  /** na de trekker, voor het tekenen */
  tik(dt) {
    if (!this.klaar) return;
    const { kar, balen } = this,
      b = kar.kraan.taak?.b;
    let ligt = null;
    if (b && b.waar === 'land') {
      const om = hoekje(b.kijk - kar.kijk);
      // een baal is van voren en van achteren gelijk: draai de kop de kortste kant op
      ligt = [...kar.naarKar(b.x, b.z), b.y, om - Math.PI * Math.round(om / Math.PI)];
    }
    // in deelstappen, net als de voertuigen
    const n = Math.max(1, Math.ceil(dt / 0.034 - 1e-6));
    for (let i = 0; i < n; i++) {
      kar.tik(dt / n, ligt);
      balen.stap(dt / n);
    }
    this.zet();
    if (dt) this.tel();
  }
  /** balen op de kar en in de kraan op hun plek zetten, en alles klaarmaken voor het tekenen */
  zet() {
    const { kar, balen } = this,
      { kraan: k } = kar,
      p = kar.p,
      op = (b, f, l, z) => {
        kar.g.localToWorld(p.set(-l, z, -f));
        Object.assign(b, { x: p.x, y: p.y, z: p.z });
      };
    for (const q of kar.lading) {
      op(q.b, ...kar.opBak(q.f, q.l, kar.straal));
      // hij draait mee met de schuine bak
      q.b.kijk = kar.kijk + kar.na[2];
      q.b.rol += kar.hoek - (q.hoek || 0);
      q.hoek = kar.hoek;
      q.b.vloer = q.b.y - kar.straal;
    }
    if (k.vast) {
      const [f, l, z] = k.pols,
        b = k.vast,
        kijk = kar.kijk + k.s.kop;
      op(b, f, l, z - k.hang);
      // welke van de twee kanten voor was mag niet omslaan, anders springt hij een halve slag
      b.kijk = kijk + Math.PI * Math.round((b.kijk - kijk) / Math.PI);
      b.vloer = b.y - 1.2;
    }
    for (const b of balen.l) if (b.waar === 'land' || b.waar === 'rolt') b.vloer = 0;
    this.beeld.zet(balen, kar, kar.hoek > 0 && kar.lading.some((q) => q.v));
  }
  tel() {
    const n = this.balen.l.filter((b) => b.waar === 'land' && this.opErf(b.x, b.z)).length;
    if (n === this.binnen) return;
    const meer = n > this.binnen;
    this.binnen = n;
    if (!meer) return;
    // pas tellen als alles stil ligt, anders komt er een melding per baal
    clearTimeout(this.wacht);
    this.wacht = setTimeout(() => {
      if (this.binnen === this.balen.l.length) this.op.klaar?.();
      else this.op.binnen?.(this.binnen, this.balen.l.length);
    }, 900);
  }
  /** voor de kaart in de hoek: waar ligt nog wat, en waar moet het heen */
  get stippen() {
    if (!this.klaar || !this.kar.trekker) return [];
    return [
      ...this.balen.l.filter((b) => b.waar === 'land' && !this.opErf(b.x, b.z)).map((b) => [b.x, b.z, 'baal']),
      [...MIDDEN, 'erf'],
    ];
  }
}
