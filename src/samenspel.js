// Samen spelen: verbindt de lijn met de andere spelers met de poppetjes in beeld, en stuurt door waar jij bent.
import { Verbinding } from './verbinding.js';
import { Gasten, eigenStand } from './gasten.js';
import { KLEUREN } from './samen.js';
import { SamenRace } from './samenrace.js';

const BEURT = 1 / 20; // zo vaak gaat jouw plek de lijn op

export class Samenspel {
  /**
   * vak = element voor de naambordjes, lees() = { M, S, R, weg } van dit moment
   * seintjes: erbij(id), eraf(id), eind(reden), anders() als er iets aan de kamer verandert, race = die van samenrace.js,
   * bal(id, b) = een bericht over de voetbalwedstrijd, balen(id, b) = over het balen halen, hart() = elke tel
   */
  constructor(M, vak, lees, seintjes, server) {
    Object.assign(this, { lees, seintjes });
    this.gasten = new Gasten(M, vak);
    this.race = new SamenRace(seintjes.race || {}, (id) => this.gasten.G.get(id)?.volger.klok);
    this.T = 0;
    this.lijn = new Verbinding(
      {
        stand: (id, s) => {
          const nieuw = !this.gasten.G.has(id);
          this.gasten.stand(id, s, performance.now());
          if (nieuw) {
            this.seintjes.erbij?.(id);
            this.seintjes.anders?.();
          }
        },
        brief: (id, b) => this.race.hoor(id, b),
        bal: (id, b) => this.seintjes.bal?.(id, b),
        balen: (id, b) => this.seintjes.balen?.(id, b),
        land: (id, b) => this.seintjes.land?.(id, b),
        weg: (id) => {
          this.race.eraf(id);
          this.gasten.weg(id);
          this.seintjes.eraf?.(id);
          this.seintjes.anders?.();
        },
        // staat het tabblad op de achtergrond, dan blijf je zo toch op je plek staan bij de anderen
        hart: () => {
          this.stuur();
          this.post();
          this.seintjes.hart?.();
          this.seintjes.anders?.();
        },
        eind: (reden) => {
          this.race.leeg();
          this.gasten.leeg();
          this.seintjes.eind?.(reden);
          this.seintjes.anders?.();
        },
      },
      server,
    );
  }
  get aan() {
    return this.lijn.open;
  }
  get code() {
    return this.lijn.code;
  }
  get id() {
    return this.lijn.id;
  }
  maak() {
    this.gasten.leeg();
    this.race.leeg();
    return this.lijn.maak();
  }
  kom(code) {
    this.gasten.leeg();
    this.race.leeg();
    return this.lijn.kom(code);
  }
  stop() {
    this.lijn.sluit();
    this.race.leeg();
    this.gasten.leeg();
    this.seintjes.anders?.();
  }
  /** iedereen in de kamer, jij eerst */
  get spelers() {
    if (!this.aan) return [];
    const maak = (id, g) => ({ id, naam: KLEUREN[id][0], kleur: KLEUREN[id][1], x: g?.x, z: g?.z, soort: g?.soort });
    return [maak(this.id), ...[...this.gasten.G].sort((a, b) => a[0] - b[0]).map(([id, g]) => maak(id, g))];
  }
  stuur() {
    this.lijn.stuur(eigenStand(performance.now(), this.lees()));
  }
  /** het briefje over de race, als dat weer de lijn op moet */
  post() {
    const b = this.race.tik(performance.now(), [...this.gasten.G.keys()]);
    if (b) this.lijn.stuurBrief(b);
  }
  tik(dt) {
    if (!this.aan) return;
    this.post();
    this.gasten.tik(dt, performance.now(), this.lees().weg);
    this.T += dt;
    if (this.T < BEURT) return;
    this.T %= BEURT;
    this.stuur();
  }
}
