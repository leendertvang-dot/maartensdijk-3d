// De lijn tussen spelers. Wie de kamer maakt is de spil: iedereen praat met hem en hij geeft alles door.
// De browsers praten rechtstreeks met elkaar (WebRTC). Alleen om elkaar te vinden is er een openbare server nodig,
// die krijgt de kamercode te zien en verder niets van het spel.
import { Peer } from 'peerjs';
import { PLEK, keurStand, nieuweCode } from './samen.js';
import { keurBal } from './samenbal.js';
import { keurBalen } from './samenbalen.js';
import { keurLand } from './samenland.js';
import { keurBriefje } from './samenrace.js';

const VOOR = 'maartensdijk3d-6-', // het cijfer gaat omhoog als de berichten veranderen: oud en nieuw vinden elkaar dan niet
  HART = 1000, // elke zoveel ms een levensteken, ook als het tabblad op de achtergrond staat
  STIL = 40000, // zo lang niets gehoord: weg. Wie netjes stopt, is meteen weg
  ZOEK = 15000,
  POGINGEN = 4,
  // naast de plek van een speler: naam in een bericht aan de spil, naam in een bericht van de spil, nakijken, seintje
  POST = [
    ['race', 'races', keurBriefje, 'brief'],
    ['bal', 'ballen', keurBal, 'bal'],
    ['hooi', 'hooien', keurBalen, 'balen'],
    ['land', 'landen', keurLand, 'land'],
  ];

export class Verbinding {
  /**
   * seintjes: open(), stand(id, s), brief(id, b) over een race, bal(id, b) over een
   * voetbalwedstrijd, balen(id, b) over balen halen, land(id, b) over het hooiland, weg(id), eind(reden) met reden 'weg', 'vol', 'onbekend' of 'net'
   * server: andere server om elkaar te vinden, voor de test
   */
  constructor(seintjes, server) {
    Object.assign(this, { seintjes, server });
    this.stil();
  }
  stil() {
    this.id = null; // jouw nummer: 0 maakte de kamer
    this.code = null;
    this.spil = false;
    this.open = false;
    this.lijnen = new Map(); // nummer -> lijn
    this.gezien = new Map(); // nummer -> wanneer voor het laatst iets gehoord
    this.laatste = new Map(); // nummer -> laatste stand, voor wie net binnenkomt
    this.eigen = null;
  }
  peer(id) {
    const o = { debug: 0, ...this.server };
    return id ? new Peer(id, o) : new Peer(o);
  }
  /** een kamer maken; geeft de code */
  async maak() {
    this.sluit();
    const beurt = (this.beurt = {});
    for (let i = 0; ; i++) {
      const code = nieuweCode();
      try {
        const p = await this.start(VOOR + code, beurt);
        this.spil = true;
        this.id = 0;
        this.code = code;
        p.on('connection', (c) => this.binnen(c));
        // de server valt weg: wie er al is speelt door, en nieuwe spelers kunnen weer komen zodra hij terug is
        p.on(
          'disconnected',
          () => this.p === p && !p.destroyed && setTimeout(() => this.p === p && this.terug(p), 3000),
        );
        this.begin();
        return code;
      } catch (e) {
        if (e !== 'bezet' || i >= POGINGEN) throw e;
      }
    }
  }
  terug(p) {
    try {
      if (p.disconnected && !p.destroyed) p.reconnect();
    } catch {}
  }
  start(id, beurt) {
    return new Promise((goed, fout) => {
      const p = this.peer(id),
        op = (reden) => {
          clearTimeout(w);
          p.destroy();
          fout(reden);
        },
        w = setTimeout(() => op('net'), ZOEK);
      p.once('open', () => {
        clearTimeout(w);
        if (this.beurt !== beurt) return op('gestopt');
        this.p = p;
        goed(p);
      });
      p.on('error', (e) => {
        if (this.p !== p) op(e.type === 'unavailable-id' ? 'bezet' : 'net');
        else if (e.type === 'peer-unavailable') this.opOnbekend?.();
      });
    });
  }
  /** in de kamer van een ander */
  async kom(code) {
    this.sluit();
    const beurt = (this.beurt = {}),
      p = await this.start(null, beurt);
    await new Promise((goed, fout) => {
      const c = p.connect(VOOR + code, { reliable: false, serialization: 'json' }),
        op = (reden) => {
          clearTimeout(w);
          this.opOnbekend = this.opStop = null;
          if (this.p === p) this.sluit();
          fout(reden);
        },
        w = setTimeout(() => op('net'), ZOEK);
      this.opOnbekend = () => op('onbekend');
      this.opStop = () => op('gestopt');
      c.on('data', (d) => {
        if (this.p !== p) return;
        if (d?.vol) return this.open ? this.eind('vol') : op('vol');
        if (!this.open && Number.isInteger(d?.jij) && d.jij > 0 && d.jij < PLEK) {
          clearTimeout(w);
          this.opOnbekend = this.opStop = null;
          this.id = d.jij;
          this.code = code;
          this.lijnen.set(0, c);
          this.begin();
          goed();
        }
        if (this.open) this.vanSpil(d);
      });
      c.on('close', () => this.p === p && (this.open ? this.eind('weg') : op('net')));
      c.on('error', () => {});
    });
  }
  begin() {
    this.open = true;
    this.gezien.set(0, (this.geklopt = performance.now()));
    clearInterval(this.hart);
    this.hart = setInterval(() => this.klop(), HART);
    this.seintjes.open?.();
  }
  /** iemand klopt aan */
  binnen(c) {
    let id = null;
    c.on('open', () => {
      if (!this.open || !this.spil) return c.close();
      for (let i = 1; i < PLEK && id === null; i++) if (!this.lijnen.has(i)) id = i;
      if (id === null) {
        // een paar keer zeggen, want een los bericht kan zoekraken
        for (const t of [0, 300, 600]) setTimeout(() => this.zeg(c, { vol: 1 }), t);
        setTimeout(() => c.close(), 1500);
        return;
      }
      this.lijnen.set(id, c);
      this.gezien.set(id, performance.now());
      this.klop();
      for (const [n, s] of this.laatste) if (n !== id) this.zeg(c, { s: [[n, s]] });
    });
    c.on('data', (d) => {
      if (id === null || this.lijnen.get(id) !== c) return;
      this.gezien.set(id, performance.now());
      for (const [een, alle, keur, seintje] of POST) {
        const w = keur(d?.[een]);
        if (!w) continue;
        this.seintjes[seintje]?.(id, w);
        for (const [n, q] of this.lijnen) if (n !== id) this.zeg(q, { [alle]: [[id, w]] });
      }
      const s = keurStand(d?.ik);
      if (!s) return;
      this.hoor(id, s);
      // meteen doorgeven: ook als dit tabblad op de achtergrond staat, zien de anderen elkaar bewegen
      for (const [n, q] of this.lijnen) if (n !== id) this.zeg(q, { s: [[id, s]] });
    });
    const weg = () => id !== null && this.lijnen.get(id) === c && this.verloor(id);
    c.on('close', weg);
    c.on('error', () => {});
  }
  vanSpil(d) {
    this.gezien.set(0, performance.now());
    if (Array.isArray(d?.wie)) {
      const wie = new Set(d.wie);
      for (const n of [...this.laatste.keys()]) if (!wie.has(n)) this.verloor(n);
    }
    for (const [id, s] of this.vanAnderen(d?.s, keurStand)) this.hoor(id, s);
    for (const [, alle, keur, seintje] of POST)
      for (const [id, w] of this.vanAnderen(d?.[alle], keur)) this.seintjes[seintje]?.(id, w);
  }
  /** wat goedgekeurd is uit een rij [nummer, bericht] */
  vanAnderen(rij, keur) {
    if (!Array.isArray(rij)) return [];
    return rij.slice(0, PLEK).flatMap((q) => {
      const g =
        Array.isArray(q) && Number.isInteger(q[0]) && q[0] >= 0 && q[0] < PLEK && q[0] !== this.id && keur(q[1]);
      return g ? [[q[0], g]] : [];
    });
  }
  hoor(id, s) {
    this.laatste.set(id, s);
    this.seintjes.stand?.(id, s);
  }
  verloor(id) {
    const c = this.lijnen.get(id);
    this.lijnen.delete(id);
    this.gezien.delete(id);
    if (this.spil) c?.close();
    if (this.laatste.delete(id)) this.seintjes.weg?.(id);
  }
  zeg(c, d) {
    // loopt de lijn vol, dan slaan we standen over: een oude plek heeft niemand iets aan
    if (!c.open || c.dataChannel?.bufferedAmount > 20000) return;
    try {
      c.send(d);
    } catch {}
  }
  /** jouw stand aan iedereen */
  stuur(s) {
    if (!this.open) return;
    this.eigen = s;
    for (const c of this.lijnen.values()) this.zeg(c, this.spil ? { s: [[0, s]] } : { ik: s });
  }
  /** jouw briefje over een race aan iedereen */
  stuurBrief(w) {
    this.post(POST[0], w);
  }
  /** een beeld van de wedstrijd of jouw knoppen aan iedereen */
  stuurBal(v) {
    this.post(POST[1], v);
  }
  /** jouw balenwagen en de balen die je verplaatst aan iedereen */
  stuurBalen(b) {
    this.post(POST[2], b);
  }
  /** jouw werktuig en wat je met het gras doet aan iedereen */
  stuurLand(b) {
    this.post(POST[3], b);
  }
  post([een, alle], w) {
    if (this.open) for (const c of this.lijnen.values()) this.zeg(c, this.spil ? { [alle]: [[0, w]] } : { [een]: w });
  }
  klop() {
    const nu = performance.now(),
      stond = nu - this.geklopt - HART;
    this.geklopt = nu;
    // stonden we zelf stil (laden, slaapstand), dan liggen de berichten van de anderen nog te wachten: die tijd telt niet
    if (stond > HART) for (const [n, t] of this.gezien) this.gezien.set(n, Math.min(nu, t + stond));
    if (this.spil) {
      for (const n of [...this.lijnen.keys()]) if (nu - this.gezien.get(n) > STIL) this.verloor(n);
      for (const [n, c] of this.lijnen) this.zeg(c, { jij: n, wie: [0, ...this.lijnen.keys()] });
    } else {
      if (nu - this.gezien.get(0) > STIL) return this.eind('weg');
      if (!this.eigen) this.zeg(this.lijnen.get(0), { hier: 1 });
    }
    this.seintjes.hart?.();
  }
  eind(reden) {
    this.sluit();
    this.seintjes.eind?.(reden);
  }
  /** eruit, of stoppen met zoeken */
  sluit() {
    clearInterval(this.hart);
    this.beurt = null;
    const { p, opStop } = this;
    this.p = this.opStop = this.opOnbekend = null;
    this.stil();
    opStop?.();
    p?.destroy();
  }
}
