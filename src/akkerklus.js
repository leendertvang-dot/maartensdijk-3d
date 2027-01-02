// Ploegen, eggen en zaaien op het scherm: welk werktuig je nodig hebt, wat de knop doet, hoe ver je bent, en de maïs die
// daarna groeit. Het rekenen staat in akker.js, de machines in ploegtuig.js.
import { haakAan } from './aanhaak.js';
import { STAPPEN } from './akker.js';
import { Buurveld, groeit, Maisland, Veld } from './akkerveld.js';
import { parkeer } from './akkerplek.js';
import { Maaiklus } from './maaiklus.js';
import { Ploegtuig } from './ploegtuig.js';
import { knopzin } from './knopzin.js';
import { t } from './taal.js';
import { AKKERS, inrit } from './velden.js';
import { laadModel } from './voertuig.js';

const DICHTBIJ = 9, // meter tot een werktuig om het met B aan te hangen
  TERUG = 90, // zo ver weg gaat een los werktuig terug naar zijn plek
  BEWAAR = 6, // seconden
  BEURT = 1 / 20, // zo vaak gaat er iets over de lijn
  DICHT = 70, // staat er een ander zo dicht bij de rijpe maïs, dan wacht de loonwerker
  INRIT = 22, // zoveel meter van de hoek van het land rijdt de kipper weg
  OOGST = 250; // zo ver van het land ben je weg als de loonwerker de rijpe maïs hakselt
const HULP = {
  toetsen: [
    ['E', 'werktuig laten zakken of optillen'],
    ['W S', 'gas en rem'],
    ['A D', 'sturen'],
    ['C', 'andere camera'],
    ['B', 'werktuig afkoppelen'],
    ['X', 'uitstappen'],
  ],
  tik: [
    ['Zakken', 'werktuig laten zakken of optillen'],
    ['Afkoppelen', 'werktuig afkoppelen'],
    ['Links slepen', 'gas, rem en sturen'],
  ],
  pad: [
    ['RB', 'werktuig laten zakken of optillen'],
    ['RT LT', 'gas en rem'],
    ['Linker stick', 'sturen'],
    ['Kruisje rechts', 'werktuig afkoppelen'],
  ],
};
const ZIN = {
  stilstaan: ['Zet de trekker eerst stil.', 2000],
  plek: ['Hier is geen plek voor het werktuig. Rijd een stukje het land op.', 4200],
  ver: ['Rijd naar de akker en laat het werktuig daar zakken.', 3600],
  tik: ['Rijd de akker op en tik op Zakken. Til het op bij het keren.', 6500],
  pad: ['Rijd de akker op en druk op RB om het werktuig te laten zakken. Til het op bij het keren.', 6500],
  toets: ['Rijd de akker op en druk op E om het werktuig te laten zakken. Til het op bij het keren.', 6500],
  ploeg: ['Voor deze stap heb je de ploeg nodig.', 3600],
  kopeg: ['Voor deze stap heb je de rotorkopeg nodig.', 3600],
  zaaier: ['Voor deze stap heb je de zaaimachine nodig.', 3600],
  groeit: ['De maïs groeit al. Hier hoef je nu niets te doen.', 3600],
  ploegen: ['De akker is geploegd, een collega deed de rest. Haal nu de rotorkopeg voor een fijn zaaibed.', 7000],
  eggen: ['Het zaaibed ligt klaar, een collega deed de rest. Haal nu de zaaimachine.', 7000],
  zaaien: ['De maïs zit in de grond. Kom over een paar minuten kijken hoe hij groeit.', 7000],
  samen: ['Dit is de akker van wie de kamer maakte. Die van jou blijft bewaard.', 6000],
  leeg: ['Het maïsland is leeg. Ploeg, eg en zaai het, dan groeit er nieuwe maïs.', 7000],
  terug: ['Er staat weer rijpe maïs op het maïsland. De hakselaar kan erin.', 7000],
  staat: ['Hier staat nog maïs. Die moet er eerst af met de hakselaar.', 4200],
  rijp: [
    'De maïs op je akker is rijp. Haal hem er zelf af met de hakselaar, of rijd weg: dan doet de loonwerker het.',
    8000,
  ],
  zelf: ['Je hebt je eigen maïs gehakseld. De akker kan weer geploegd worden.', 7000],
  buur: ['Alle maïs is eraf. De boer is blij met je. Je kunt hier nu ploegen.', 7000],
  oogst: ['De loonwerker heeft je maïs gehakseld. De akker kan weer geploegd worden.', 7000],
};
export const NODIG = ['ploeg', 'kopeg', 'zaaier'];
const TEKEN =
  '<path d="M3 6h13M16 6l3 3M6 6v5c0 3 2 4 5 5M12 6v4c0 3 2 4 5 5M3 20c2-1.500 4-1.500 6 0s4 1.500 6 0 4-1.500 6 0"/>';

export class Akkerklus extends Maaiklus {
  /** app zoals in balenklus.js, met verdien(sterren) = zoveel geld kwam erbij, en binnen() = nu niet te zien */
  constructor(app) {
    super(app, {
      model: 'ploeg',
      vak: 'm_akkervak',
      zin: ZIN,
      hulp: HULP,
      teken: TEKEN,
      knop: 'Laten zakken of optillen',
      eenheid: '% klaar',
    });
    this.missie = document.createElement('small');
    this.missie.className = 'baalmissie';
    this.missie.setAttribute('aria-live', 'polite');
    this.vak.append(this.missie);
    const eigen = (this.veld = new Veld(this, 0, 'akker'));
    eigen.lees();
    /** alle velden; veld = waar je het dichtst bij bent, land = de akker daarvan, akker = je eigen */
    this.velden = [eigen, ...AKKERS.map((maat) => new Buurveld(this, maat))];
    this.akker = this.land = eigen.akker;
    this.teller2 = 0;
    this.T = 0;
  }
  async laad() {
    const { M, akker } = this,
      modellen = await Promise.all(NODIG.map((n) => laadModel(M.L, n)));
    this.tuigen = NODIG.map((n, i) => new Ploegtuig(M, modellen[i], n, akker, { zeg: (wat) => this.zeg(wat) }));
    this.W = this.tuigen[0];
    if (M.sc) for (const v of this.velden) v.maakBeeld(M, this.velden[0].beeld);
    this.tuigen.forEach((w, i) => {
      M.leven.push(w);
      w.ver = 300;
      w.toon(true);
      this.thuis(w, i);
    });
    this.klaar = true;
  }
  /** elk beeld: zodra de andere machines er zijn komen deze erbij */
  bij(BK) {
    if (this.haalt || !BK.EK.klaar) return;
    this.BK = BK;
    this.haalt = this.laad().then(
      () => {
        haakAan(BK, this, () => t('Het werktuig staat los.'));
        // en de hakselaar mag hier ook maaien
        const { mais } = BK.GK || {};
        if (!mais) return;
        this.mais = mais;
        mais.oogst = (m2) => this.oogstveld.aandeel.hakselt(m2);
        this.kiesOogst();
        const land = new Maisland(this, 1, mais);
        mais.zinLeeg = () => land.zin;
        if (this.M.sc) land.maakBeeld(this.M, this.velden[0].beeld);
        if (this.code) land.kamer(this.SM.id, performance.now());
        this.velden.push(land);
        this.maisland = land;
      },
      (e) => console.warn('ploegen en zaaien niet geladen', e),
    );
  }
  dichtbij(v) {
    if (!this.klaar) return false;
    const [x, z] = v.haak(),
      ver = (w) => Math.hypot(x - w.x, z - w.z),
      w = this.tuigen.reduce((a, b) => (ver(b) < ver(a) ? b : a));
    if (ver(w) > DICHTBIJ) return false;
    this.W = w;
    return true;
  }
  /** op een rij aan de noordkant van de akker, met de kop naar het pad */
  thuis(w, i = this.tuigen.indexOf(w)) {
    w.verzet(parkeer(this.akker, i));
    w.gerold = 0;
    w.sprong = true;
    w.plaats();
  }
  los(v) {
    const { W } = this;
    if (v.snelheid > 0.6) this.zeg('stilstaan');
    else {
      W.wil = false;
      W.laag = 0;
      W.koppel(null);
      v.zetKar(null);
      W.plaats();
      return true;
    }
    return false;
  }
  bijLand(v) {
    const [p, q] = this.land.naar(v.x, v.z),
      { breed, lang } = this.land;
    return p > -10 && q > -14 && p < breed + 10 && q < lang + 14;
  }
  /** laten zakken of optillen */
  werk() {
    const { W, land: akker } = this;
    if (!W.wil) {
      if (!this.bijLand(W.trekker)) return this.zeg('ver');
      if (!this.veld.open) return this.zeg('staat');
      const { stap } = akker;
      if (stap > 2) return this.zeg(stap > 3 ? 'rijp' : 'groeit');
      if (NODIG[stap] !== W.soort) return this.zeg(NODIG[stap]);
    }
    W.wil = !W.wil;
    this.toon(true);
    if (akker.gast && !this.verteld) {
      this.verteld = true;
      this.zeg('samen');
    }
  }
  /** hoe ver is de stap waar je mee bezig bent */
  get ver() {
    const { stap } = this.land;
    return stap > 2 ? this.land.hoog : Math.min(1, this.land.deel(stap + 1) / this.land.genoeg);
  }
  get kort() {
    return this.W?.wil ? 'Optillen' : 'Zakken';
  }
  get zin() {
    const { W, land } = this,
      { stap } = land;
    if (!this.veld.open) return t('Hier staat nog maïs');
    if (stap === 4) return t('De maïs is rijp: haal de hakselaar');
    if (stap === 3) return groeit(land);
    if (NODIG[stap] !== W.soort)
      return [
        t('Eerst ploegen: haal de ploeg'),
        t('Nu eggen: haal de rotorkopeg'),
        t('Nu zaaien: haal de zaaimachine'),
      ][stap];
    if (!this.bijLand(W.trekker)) return t('Rijd naar de akker');
    if (!W.wil) return t('Laat het werktuig zakken.') + ' ' + knopzin(this, 'Zakken');
    return [t('Ploegen, baan naast baan'), t('Zaaibed maken'), t('Maïs zaaien')][stap];
  }
  meet() {
    this.teller.textContent = Math.floor(this.ver * 100);
    const { zin } = this;
    if (this.missie.textContent !== zin) this.missie.textContent = zin;
  }
  beweeg(dt) {
    if (!this.klaar) return;
    this.kies();
    this.kiesOogst();
    for (const w of this.tuigen) if (w !== this.W) w.tik(dt);
    super.beweeg(dt);
  }
  /** de werktuigen doen hun werk op het veld waar je bent */
  kies() {
    const v = this.R.v || this.S,
      [x, z] = [v.x ?? 0, v.z ?? 0],
      veld = this.velden.reduce((a, b) => (b.ver(x, z) < a.ver(x, z) ? b : a));
    if (veld === this.veld) return;
    this.veld = veld;
    this.land = veld.akker;
    for (const w of this.tuigen) {
      w.land = veld.akker;
      w.wil = false;
    }
  }
  /** de hakselaar maait op de akker waar hij het dichtst bij is */
  kiesOogst() {
    const { mais } = this;
    if (!mais) return;
    const { x, z } = mais.H,
      veld = this.velden.reduce((a, b) => (b !== this.maisland && b.ver(x, z) < a.ver(x, z) ? b : a));
    if (veld === this.oogstveld) return;
    this.oogstveld = veld;
    mais.eigen = veld.akker;
    // ver van de kuilplaat: je collega rijdt daar van en naar de inrit
    mais.buur = veld.id ? inrit(veld.maat, INRIT) : null;
  }
  /** het veld waar nu iets te doen is: waar je bent, of anders op de boerderij */
  get werkveld() {
    const wacht = (v) => v?.open && v.akker.stap < 3;
    return [this.veld, this.maisland, this.velden[0]].find(wacht) || (this.veld.id ? this.velden[0] : this.veld);
  }
  /** stap klaar: wie meedeed krijgt er geld voor */
  rondAf(stap, veld = this.velden[0]) {
    if (veld === this.veld) this.W.wil = false;
    this.beloon(STAPPEN[stap], veld.aandeel.stap(stap, veld.akker.gast) ? 3 : 0);
  }
  /** zelf = 1: een speler deed het, en niet de loonwerker */
  geoogst(zelf, veld = this.velden[0]) {
    // voor het maïsland krijg je al betaald bij de kuilplaat
    if (veld === this.maisland) return;
    this.beloon(veld.id ? 'buur' : zelf ? 'zelf' : 'oogst', veld.aandeel.oogst(veld.akker.gast) ? 3 : 0);
  }
  /** de akker is leeg: weer stoppels */
  maakLeeg(zelf) {
    this.velden[0].keek = false;
    this.akker.nieuw();
    this.akker.opWerk?.('leeg', zelf + 1);
    this.geoogst(zelf);
  }
  /** een werktuig voor een andere speler, zie hooiploeg.js */
  maakGast(soort) {
    const { model } = this.tuigen.find((w) => w.soort === soort);
    return new Ploegtuig(this.M, model, soort, this.land, {});
  }
  /** elk beeld, als er samen gespeeld kan worden: in een kamer is er een akker, die van de maker */
  samen(dt, SM) {
    if (!this.klaar) return;
    this.SM = SM;
    const nu = performance.now();
    this.bijKamer(nu);
    if (!this.code) return;
    for (const { L } of this.velden) L.nu = nu;
    if ((this.T += dt) < BEURT) return;
    this.T %= BEURT;
    this.stuur();
  }
  bijKamer(nu) {
    const { SM } = this,
      code = SM.aan ? SM.code + SM.id : null;
    if (code === this.code) return;
    this.code = code;
    for (const v of this.velden) v.kamer(code ? SM.id : null, nu);
    this.verteld = false;
    for (const w of this.tuigen) w.wil = false;
  }
  hoor(id, d) {
    if (!this.klaar || !this.SM) return;
    const nu = performance.now();
    this.bijKamer(nu);
    this.velden.find((v) => v.nr === (d.a || 0))?.L.hoor(id, d, nu);
  }
  eraf(id) {
    for (const { L } of this.velden) L.weg(id);
  }
  stuur() {
    for (const { L, nr } of this.velden) {
      const b = L.bericht(performance.now(), null);
      if (b) this.SM.lijn.stuurAkker(nr ? { ...b, a: nr } : b);
    }
  }
  /** staat de hakselaar op de akker? */
  get hakselt() {
    return !!this.mais?.opEigen && this.oogstveld === this.velden[0];
  }
  /** staat er een andere speler bij de akker? */
  get bezoek() {
    if (!this.code) return false;
    return [...this.SM.gasten.G.values()].some((g) => this.velden[0].ver(g.x, g.z) < DICHT);
  }
  beloon(wat, sterren) {
    const geld = (sterren && this.verdien?.(sterren)) || 0,
      [zin, ms] = ZIN[wat];
    this.melding(t(zin) + (geld ? ` +€${geld}` : ''), ms);
  }
  verder(dt) {
    const v = this.R.v || this.S,
      [x, z] = [v.x ?? 0, v.z ?? 0];
    for (const veld of this.velden) {
      const { akker } = veld,
        net = veld.tik(dt),
        // in de kamer van een ander rondt hij het af
        af = akker.gast || !veld.open ? null : akker.rond();
      if (af) this.rondAf(STAPPEN.indexOf(af), veld);
      if (net === 'geoogst') this.geoogst(1, veld);
      else if (net && veld.ver(x, z) < DICHT * 3) this.zeg(net === 'leeg' ? 'leeg' : 'terug');
    }
    this.oogst(x, z);
    if ((this.teller2 += dt) > BEWAAR) {
      this.teller2 = 0;
      for (const veld of this.velden) veld.schrijf();
      this.tuigen.forEach((w, i) => {
        const p = parkeer(this.akker, i);
        if (!w.trekker && Math.hypot(x - w.x, z - w.z) > TERUG && Math.hypot(w.x - p.x, w.z - p.z) > 1)
          this.thuis(w, i);
      });
    }
  }
  /** je eigen maïs: leeg gehakseld, of rijp en dan komt de loonwerker als je weg bent */
  oogst(x, z) {
    const veld = this.velden[0],
      { akker } = veld;
    if (!akker.gast && akker.binnen) this.maakLeeg(1);
    const { stap } = akker,
      ver = veld.ver(x, z);
    if (STAPPEN[stap] === 'rijp') {
      if (veld.was !== stap) this.zeg('rijp');
      if (ver < 30) veld.keek = true;
      if (veld.keek && ver > OOGST && !akker.gast && !this.bezoek && !this.hakselt) this.maakLeeg(0);
    }
    veld.was = akker.stap;
  }
  get klank() {
    const { W } = this;
    return this.klaar && W.toeren > 0 ? { x: W.x, z: W.z, k: W.werkt } : null;
  }
  /** op de kaart: de akker, en een stip op het werktuig dat je nodig hebt */
  mini(x, punt) {
    const { W } = this;
    if (!W.trekker) return;
    x.strokeStyle = '#fff';
    x.lineWidth = 2;
    for (const { akker, open } of this.velden) {
      const { breed, lang, stap } = akker;
      x.beginPath();
      for (const [p, q] of [
        [0, 0],
        [breed, 0],
        [breed, lang],
        [0, lang],
      ])
        x.lineTo(...punt(...akker.uit(p, q)));
      x.closePath();
      x.fillStyle = stap > 2 || !open ? '#4f8f2c' : '#7a5230';
      x.fill();
      x.stroke();
    }
    const w = this.tuigen[this.werkveld.akker.stap];
    if (!w || w === W) return;
    x.beginPath();
    x.arc(...punt(w.x, w.z), 8, 0, Math.PI * 2);
    x.fillStyle = '#ff7a3c';
    x.fill();
    x.stroke();
  }
}
