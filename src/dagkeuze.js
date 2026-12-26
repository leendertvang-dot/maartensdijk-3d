// Het menu onthoudt de keuze. Bij 'automatisch' loopt de tijd vanaf de gekozen stand door.
import { Dagklok } from './daglicht.js';

export class Dagkeuze {
  constructor(M, bewaar) {
    this.M = M;
    this.klok = new Dagklok(bewaar.lees('tijdstip', 'auto'));
    this.tijd = document.querySelector('#tijdstip time');
    for (const knop of document.querySelectorAll('#tijdstip input')) {
      knop.checked = knop.value === this.klok.keuze;
      knop.onchange = () => {
        this.klok.kies(knop.value);
        bewaar.zet('tijdstip', this.klok.keuze);
        this.tik(0);
        // Geen sporen van het vorige licht in het eerste beeld.
        M.schp = M.schN = null;
        M.belVers = M.B.leeg = true;
      };
    }
    this.tik(0);
  }
  tik(dt) {
    this.klok.tik(dt);
    const uur = this.klok.uur;
    this.M.dag.zet(uur);
    const minuut = Math.floor(uur * 60);
    if (minuut === this.minuut) return;
    this.minuut = minuut;
    this.tijd.textContent =
      String(Math.floor(minuut / 60)).padStart(2, '0') + ':' + String(minuut % 60).padStart(2, '0');
  }
}
