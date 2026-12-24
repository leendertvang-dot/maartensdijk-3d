// Scorebord, knoppen en uitslag bij het voetballen op het schoolplein.
import { t, bijTaal } from './taal.js';

const $ = (s) => document.querySelector(s),
  tijd = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export class Scorebord {
  /** knop(naam, in) = een knop op het scherm gaat omlaag of omhoog */
  constructor({ knop, opnieuw, stop }) {
    this.laatst = '';
    for (const naam of ['schiet', 'pas', 'wissel']) {
      const b = $('#vb_' + naam),
        zet = (a) => () => {
          knop(naam, a);
          b.classList.toggle('in', a);
        };
      b.addEventListener('pointerdown', (e) => {
        b.setPointerCapture(e.pointerId);
        zet(true)();
      });
      for (const e of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(e, zet(false));
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    $('#vb_opnieuw').onclick = opnieuw;
    $('#vb_stop').onclick = $('#vb_klaar').onclick = stop;
    bijTaal(() => {
      this.laatst = '';
      if (this.nu) this.zet(this.nu);
    });
  }
  toon(a) {
    $('#vb').hidden = !a;
    $('#vb_eind').hidden = true;
    this.nu = null;
    this.laatst = '';
  }
  /** wat er op het bord staat; alleen bijwerken als er iets verandert */
  zet(w) {
    this.nu = w;
    const { stand, klok, fase, scoorde, herhaal } = w,
      kop = herhaal
        ? t('Herhaling')
        : fase === 'doelpunt'
          ? t(scoorde ? 'Doelpunt voor hen' : 'Doelpunt!')
          : fase === 'aftrap'
            ? t('Aftrap')
            : '',
      s = [...stand, tijd(Math.ceil(klok)), kop, fase === 'einde'].join('|');
    if (s === this.laatst) return;
    this.laatst = s;
    $('#vb_wij').textContent = stand[0];
    $('#vb_zij').textContent = stand[1];
    $('#vb_klok').textContent = tijd(Math.ceil(klok));
    $('#vb_klok').classList.toggle('kort', klok <= 15);
    const k = $('#vb_kop');
    k.textContent = kop;
    k.className = herhaal
      ? 'klein'
      : fase === 'doelpunt'
        ? scoorde
          ? 'tegen'
          : 'voor'
        : fase === 'aftrap'
          ? 'klein'
          : '';
  }
  /** na het laatste fluitsignaal */
  uitslag({ stand: [a, b], telling: [wij, zij] }) {
    const heel = wij.bezit + zij.bezit || 1;
    $('#vb_titel').textContent = t(a > b ? 'Gewonnen!' : a < b ? 'Verloren' : 'Gelijkspel');
    $('#vb_cijfers').replaceChildren(
      ...[
        [a, t('Doelpunten'), b],
        [wij.schoten, t('Schoten'), zij.schoten],
        [Math.round((wij.bezit / heel) * 100) + '%', t('Balbezit'), Math.round((zij.bezit / heel) * 100) + '%'],
        [wij.reddingen, t('Reddingen'), zij.reddingen],
      ].flatMap((r) =>
        r.map((v, i) => Object.assign(document.createElement(i === 1 ? 'span' : 'b'), { textContent: v })),
      ),
    );
    $('#vb_eind').hidden = false;
    $('#vb_opnieuw').focus();
  }
}
