// De hakselaar op het maïsland. Een personeelslid van het spel rijdt hem baan na baan over het land en keert op de kopakker. Hij
// hakselt alleen als er een kipper naast rijdt; rijd je weg, dan blijft hij staan waar hij is. Rijd je zelf, dan snijdt en laadt dit
// alleen; daarna zoekt het personeelslid de baan weer op waar nog maïs staat.
import { wegen } from './dubins.js';
import { Hakselweg, Maisveld } from './maisveld.js';
import { RIJ } from './land.js';
import { verVan } from './velden.js';
import { bijAkker } from './akkerplek.js';
import { inPerceel, PERCEEL, RUST } from './maisplek.js';
import { BUIS, VLAG } from './samenhaksel.js';

const HAKSELT = 2, // m/s, ruim 7 km/u
  KEERT = 2.4,
  VRACHT = 270, // vierkante meter maïs in een volle kipper
  GRASVRACHT = 130000, // en zoveel gemaaid gras, geteld als in land.js: ongeveer een zwad van 150 meter
  VERWEG = 360, // laat je hem met de grasbek zo ver achter, dan brengt je collega hem terug naar de maïs
  TREKT = 0.7, // m/s²
  WEG = 70, // zo ver moet je weg zijn voor hij naast het lege land gaat staan
  opPerceel = ({ x, z }) => inPerceel(x, z).every((v, i) => v > -20 && v < [PERCEEL.breed, PERCEEL.lang + 15][i]),
  hoek = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  naar = (v, doel, stap) => v + Math.max(-stap, Math.min(stap, doel - v));

export class Maiswerk {
  constructor(H, W) {
    Object.assign(this, { H, W });
    this.veld = new Maisveld();
    this.weg = new Hakselweg();
    this.stroom = this.klaar = this.keert = this.inDeWeg = false;
    this.zelf = null; // de oogster, als jij rijdt
    this.raap = null; // jouw opraapwagen, als die er is; ook daar kan maïs in
    this.bak = W; // de kipper die gevuld wordt
    this.meer = () => []; // de kippers van anderen in de kamer, zie hakselploeg.js
    this.opzij = false; // gaat jouw kipper opzij voor die van een ander?
    this.leider = null; // rijdt hij bij een ander? Dan { q: stand, vlag, bak }
    this.terug = null; // de weg terug naar de baan
    this.hooi = W.land; // het hooiland, voor de grasbek
    this.zinLeeg = null; // wat er met het lege maïsland moet gebeuren, zie akkerklus.js
    this.eigen = null; // je eigen akker (akker.js), als die er is
    this.gehakseld = 0; // vierkante meters maïs die jij zelf haalde
    this.buur = null; // is dat de akker van een andere boer, dan de plek van de inrit: { x, z, kijk }
    this.gras = false; // hangt de grasbek eraan?
    H.ver = 400;
    H.toon(true);
    this.begin();
  }
  get soort() {
    return this.gras ? 'gras' : 'mais';
  }
  /** wissel de bek; geeft of het kon */
  zetBek(gras) {
    this.gras = gras;
    this.H.zetBek(gras);
    this.vorigeMessen = null;
  }
  /** welke bek hoort bij het land waar de hakselaar staat: 'gras', 'mais', of niets */
  get hoort() {
    const { H, hooi, eigen } = this;
    if (verVan(hooi, H.x, H.z) < 6) return 'gras';
    return opPerceel(H) || (eigen && bijAkker(eigen, H.x, H.z)) ? 'mais' : null;
  }
  /** ligt of staat er hier iets dat hij kan pakken? */
  staat(x, z) {
    if (this.gras) return (this.hooi.bij(x, z)?.hooi || 0) > RIJ;
    return this.veld.staat(x, z) || !!this.eigen?.rijp(x, z);
  }
  /** staat de hakselaar op of vlak bij je eigen akker? */
  get opEigen() {
    return !this.gras && !!this.eigen && bijAkker(this.eigen, this.H.x, this.H.z);
  }
  /** pakken wat er tussen twee standen van de messen ligt; geeft welk deel van een vracht dat was */
  pak(van, naar) {
    const n = this.haalOp(van, naar);
    if (!this.gras && this.zelf) this.gehakseld += n * VRACHT;
    return n;
  }
  haalOp(van, naar) {
    const ver = Math.hypot(naar[0][0] - van[0][0], naar[0][1] - van[0][1]) > 6;
    if (!this.gras && this.opEigen) {
      const m2 = ver ? 0 : this.eigen.oogst(van, naar);
      if (m2) {
        this.eigen.opWerk?.('oogst', van, naar);
        this.oogst?.(m2);
      }
      return m2 / VRACHT;
    }
    if (!this.gras) return this.veld.snij(van, naar) / VRACHT;
    if (ver) return 0;
    const op = this.hooi.raap(van, naar);
    if (op) this.hooi.opWerk?.('raap', van, naar);
    return op / GRASVRACHT;
  }
  /** er staat weer maïs; de hakselaar gaat klaar staan als er niemand in rijdt */
  nieuw() {
    if (this.zelf || this.leider) {
      this.veld.nieuw();
      this.klaar = false;
    } else this.begin();
  }
  /** al een stuk gehakseld, uit de opslag */
  half(vak) {
    this.veld.voeg(this.veld.ronde + 1, vak);
    if (!this.zelf && !this.leider) this.kwijt = true;
  }
  /** het land is leeg: er komt pas weer maïs als het bewerkt en gezaaid is, zie akkerveld.js */
  maakLeeg() {
    this.veld.leeg();
    this.klaar = true;
    this.aanKant();
  }
  /** de hakselaar staat naast het land, zodat je het kunt ploegen */
  aanKant() {
    const { H } = this;
    if (this.zelf || this.leider || Math.hypot(H.x - RUST.x, H.z - RUST.z) < 1) return;
    this.terug = null;
    this.kwijt = false;
    this.v = 0;
    H.wil.stuur = 0;
    H.verzet(RUST);
    H.sprong = true;
    H.plaats();
  }
  /** terug naar de eerste baan, met nieuwe maïs op het land */
  begin() {
    const { H } = this;
    this.veld.nieuw();
    this.klaar = false;
    if (this.zelf) return;
    this.terug = null;
    this.kwijt = false;
    this.s = 0;
    this.v = 0;
    this.zet();
    H.gerold = 0;
    H.sprong = true;
    H.plaats();
  }
  zet() {
    const { H } = this,
      p = this.weg.bij(this.s);
    H.verzet({ x: p.x, z: p.z, kijk: p.kijk });
    H.wil.stuur = -Math.atan(p.bocht * 3.05);
    return p;
  }
  /** zit er iemand op de trekker van deze kipper? */
  rijdt(W) {
    return this.vanMij(W) ? !!W.trekker?.motor : !!W.mee;
  }
  vanMij(W) {
    return !!W && (W === this.W || W === this.raap);
  }
  /** wat er achter jouw eigen trekker hangt: de opraapwagen of de kipper, of niets */
  get mijn() {
    return [this.raap, this.W].find((W) => W?.trekker && !W.tweede) || null;
  }
  /** de wagen achter de tweede trekker, zie hakselteam.js */
  get maat() {
    return [this.raap, this.W].find((W) => W?.trekker && W.tweede) || null;
  }
  /** waar jij maïs in laadt: de opraapwagen als die achter je trekker hangt, anders de kipper */
  get wagen() {
    return this.mijn || this.W;
  }
  get kippers() {
    const { maat } = this;
    return [...(this.opzij ? [] : [this.wagen]), ...(maat && maat !== this.wagen ? [maat] : []), ...this.meer()];
  }
  ver(W) {
    return Math.hypot(W.x - this.H.x, W.z - this.H.z);
  }
  /** is iedereen met een kipper weg van het land? */
  get alleen() {
    return this.kippers.every((W) => this.ver(W) > WEG);
  }
  /** rijdt er een kipper goed om in te laden? Dan blijft hij die vullen tot hij vol is */
  naast() {
    const L = this.kippers,
      W = [this.bak, ...L].find((W) => L.includes(W) && this.past(W));
    if (W) this.bak = W;
    return !!W;
  }
  /** de pijp komt boven de bak; de kipper staat ernaast, niet erachter */
  past(W) {
    const { H } = this,
      [x, z] = W.mond,
      dx = x - H.x,
      dz = z - H.z,
      s = Math.sin(H.kijk),
      c = Math.cos(H.kijk),
      vooruit = -s * dx - c * dz,
      opzij = Math.abs(-c * dx + s * dz);
    return (
      this.rijdt(W) &&
      (!W.vol || W.inhoud === this.soort) &&
      W.vol < 1 &&
      !W.volGeladen &&
      !W.wil &&
      !W.lost &&
      W.kiep < 0.05 &&
      opzij >= 3 &&
      opzij <= 9 &&
      vooruit > -9 &&
      vooruit < 6 &&
      Math.abs(hoek(W.kijk - H.kijk)) < 0.7 &&
      Math.abs(W.v) < 6 &&
      H.richt(x, z)
    );
  }
  /** staat er iets vlak voor de bek? */
  versperd() {
    const { H } = this,
      v = H.voor + 1;
    for (const l of [-2, -1, 0, 1, 2]) if (H.M.hinder?.(...H.uit(v, l), H.baas || H)) return true;
    return false;
  }
  /** jij stapt in of uit; oogster = waar je in rijdt, of niets */
  neemOver(oogster) {
    if (this.zelf && !oogster) this.kwijt = true;
    if (oogster) this.terug = null;
    else this.H.wil.buis = 0;
    this.zelf = oogster;
    this.v = 0;
    this.keert = this.inDeWeg = false;
  }
  /** snijden wat er onder de bek kwam, en dat in de kipper */
  haal(dt, voorMessen, kan) {
    const { H, bak } = this,
      eraf = kan && H.haalt ? this.pak(voorMessen, H.messen) : 0;
    if (eraf && this.vanMij(bak)) bak.krijg(eraf, this.soort);
    else if (eraf) this.geef(bak, eraf);
    // tussen twee vakjes door blijft het haksel stromen
    this.na = eraf ? 0.35 : Math.max(0, (this.na || 0) - dt);
    this.stroom = this.na > 0 && H.v > 0.2;
    this.mik();
  }
  mik() {
    const [x, z, y] = this.bak.mond;
    this.doel = [x, y - 0.2, z];
  }
  /** staat er maïs vlak voor de messen, of ligt er een zwad? */
  staatVoor() {
    const v = this.H.model.ophang[0] + 1.5;
    return [-1, -0.5, 0, 0.5, 1].some((l) => this.staat(...this.H.uit(v, l * (this.H.breed / 2 - 0.25))));
  }
  /** jij rijdt: de pijp richt zelf, en zonder kipper ernaast gaat hij de maïs niet in */
  rijdZelf(dt) {
    const { H, zelf, veld } = this,
      naast = this.naast();
    this.naastJe = naast;
    H.wil.laag = +!!zelf.wil;
    H.wil.toeren = +!!zelf.wil;
    H.wil.klep = 0.35;
    this.klap();
    if (!naast && this.ver(this.bak) > 25) H.wil.pijp = 0;
    // de pijp zakt alleen recht naar achteren, en komt omhoog zodra er een kipper naast je rijdt
    if (zelf.buis && !naast) H.wil.pijp = 0;
    H.wil.buis = +(!!zelf.buis && !naast && Math.abs(H.pijp) < 0.15);
    const gericht = naast && H.buis < 0.05 && Math.abs(hoek(H.pijp - H.wil.pijp)) < 0.35;
    this.haal(dt, this.vorigeMessen || H.messen, gericht);
    this.vorigeMessen = H.messen;
    H.tik(dt);
    zelf.stop = !(gericht && H.haalt) && (!this.gras || zelf.wil) && this.staatVoor();
    if (this.gras || this.opEigen) return;
    if (veld.deel > 0.985 && !this.klaar) {
      veld.leeg();
      this.klaar = true;
    }
  }
  /** van het maïsland af gaat de bek omhoog en klapt hij in; uitklappen gaat alleen waar plek is */
  klap() {
    const { H, zelf } = this,
      dicht = !this.gras && !opPerceel(H) && !this.opEigen;
    if (dicht) H.wil.laag = H.wil.toeren = 0;
    if (!dicht && H.wil.vouw && zelf && !zelf.ruimte) return;
    H.wil.vouw = +dicht;
  }
  /** terug naar de eerste baan waar nog maïs staat; geeft { s, punten } */
  zoekBaan() {
    const { H, veld, weg } = this,
      s = weg.verder(veld),
      hier = { x: H.x, z: H.z, kijk: H.kijk },
      vrij = ({ punten }) => {
        let straf = 0;
        for (let i = 0; i < punten.length; i += 3) {
          const p = punten[i],
            c = Math.cos(p.kijk),
            n = Math.sin(p.kijk);
          for (const [v, l] of [
            [3.9, 2.95],
            [3.9, -2.95],
            [-4.4, 1.4],
            [-4.4, -1.4],
          ]) {
            const x = p.x - n * v - c * l,
              z = p.z - c * v + n * l;
            if (H.M.vast(x, z, 0)) return Infinity;
            if (veld.staat(x, z)) straf++;
          }
        }
        return straf;
      };
    let beste = { s, kost: Infinity, punten: null };
    for (const eerder of [0, 4, 9]) {
      const S = Math.max(weg.bij(s).van, s - eerder);
      for (const w of wegen(hier, weg.bij(S), 5.2)) {
        const kost = w.lang + vrij(w) * 2;
        if (kost < beste.kost) beste = { s: S, kost, punten: w.punten };
      }
    }
    return beste;
  }
  /** over de gevonden weg terug naar de baan; geeft of hij er nog mee bezig is */
  gaTerug(dt) {
    const { H } = this;
    if (this.kwijt) {
      // hij begint pas als je met de kipper in de buurt bent
      if (!this.kippers.some((W) => this.rijdt(W) && this.ver(W) <= WEG)) {
        this.sta(dt);
        return true;
      }
      this.kwijt = false;
      const { s, punten } = this.zoekBaan();
      this.s = s;
      this.terug = punten && { punten, op: 0 };
      if (!punten) this.zet();
    }
    if (!this.terug) return false;
    const { punten } = this.terug,
      dicht = (punten.length - 1 - this.terug.op) * 0.5;
    this.keert = true;
    this.inDeWeg = this.versperd();
    this.v = naar(this.v, this.inDeWeg ? 0 : Math.min(KEERT, 0.5 + dicht), dt * (this.inDeWeg ? 3 : TREKT));
    this.terug.op = Math.min(punten.length - 1, this.terug.op + (this.v * dt) / 0.5);
    const i = Math.min(punten.length - 2, Math.floor(this.terug.op)),
      f = this.terug.op - i,
      [a, b] = [punten[Math.max(0, i)], punten[i + 1] || punten[0]],
      draai = hoek(b.kijk - a.kijk);
    H.verzet({ x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, kijk: a.kijk + draai * f });
    Object.assign(H.wil, { laag: 0, toeren: 0, pijp: 0, stuur: Math.atan((draai / 0.5) * 3.05) });
    H.v = this.v;
    H.tik(dt);
    this.stroom = false;
    if (this.terug.op >= punten.length - 1) {
      this.terug = null;
      this.zet();
    }
    return true;
  }
  sta(dt) {
    const { H } = this;
    this.stroom = false;
    Object.assign(H.wil, { laag: 0, toeren: 0, pijp: 0, stuur: 0 });
    H.v = this.v = 0;
    H.tik(dt);
  }
  /** hij rijdt bij een ander: hier staat hij waar die zegt */
  volg(dt) {
    const { H } = this,
      { q, vlag, bak } = this.leider;
    this.volgde = true;
    for (const n in VLAG) this[n] = !!(vlag & VLAG[n]);
    if (bak) this.bak = bak;
    H.zetBek(this.gras);
    if (!q) return this.sta(dt);
    const [, , x, , z, kijk, , , v, stuur, laag, toeren, pijp, klep] = q.s;
    if (q.sprong || Math.hypot(x - H.x, z - H.z) > 30) H.sprong = true;
    H.verzet({ x, z, kijk });
    Object.assign(H, { v, stuur, laag, toeren, pijp, klep });
    Object.assign(H.wil, { stuur, laag, toeren, pijp, klep, buis: +!!(vlag & BUIS) });
    this.klap();
    H.tik(dt);
    this.mik();
  }
  tik(dt) {
    const { H, weg } = this;
    // in een kamer hoor je van de maker dat er weer maïs staat
    if (this.klaar && this.veld.over) {
      this.klaar = false;
      this.kwijt = !this.zelf;
    }
    if (this.leider && !this.zelf) return this.volg(dt);
    if (this.volgde) {
      // de ander is weg: vanaf hier zoekt het personeelslid de baan weer op
      this.volgde = this.terug = this.keert = this.inDeWeg = false;
      this.kwijt = true;
      this.v = 0;
    }
    if (this.zelf) return this.rijdZelf(dt);
    this.vorigeMessen = null;
    H.wil.vouw = 0;
    if (this.gras || this.opEigen) {
      // alleen jij rijdt met de grasbek en op je eigen akker; ben je echt weg, dan staat hij weer klaar op het maïsland
      this.sta(dt);
      if (this.kippers.some((W) => this.ver(W) < VERWEG && (this.gras || !opPerceel(W)))) return;
      this.zetBek(false);
      this.kwijt = false;
      this.s = this.weg.verder(this.veld);
      this.zet();
      H.sprong = true;
      H.plaats();
      return;
    }
    if (this.klaar) {
      this.sta(dt);
      if (this.alleen) this.aanKant();
      return;
    }
    if (this.gaTerug(dt)) return;
    const nu = weg.bij(this.s),
      voorMessen = H.messen,
      keert = (this.keert = nu.baan < 0),
      kan = !keert && this.naast();
    this.inDeWeg = (keert || kan) && this.versperd();
    // keren doet hij uit zichzelf; het hakselen wacht tot de bek laag is en alles draait
    H.wil.laag = +!!kan;
    H.wil.toeren = +!!kan;
    H.wil.klep = 0.35;
    if (keert) H.wil.pijp = 0;
    const gericht = Math.abs(hoek(H.pijp - H.wil.pijp)) < 0.35,
      doel = this.inDeWeg ? 0 : keert ? KEERT : kan && H.haalt && gericht ? HAKSELT : 0;
    this.v = naar(this.v, doel, dt * (doel > this.v ? TREKT : 3));
    this.s = Math.min(weg.lang, this.s + this.v * dt);
    this.zet();
    H.v = this.v;
    H.tik(dt);
    this.haal(dt, voorMessen, kan);
    if (this.s >= weg.lang) {
      this.veld.leeg();
      this.klaar = true;
    }
  }
}
