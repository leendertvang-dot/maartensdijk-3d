import { HALTES } from './rondleiding.js';

// Elke opname heeft een eigen camerabeweging en duurt acht seconden.
const DUUR = 8;
export class Trailer {
  constructor(begin, stop) {
    this.begin = begin;
    this.stopknop = stop;
    this.tijd = 0;
    this.aan = false;
    stop.onclick = () => this.stop();
    document.addEventListener('keydown', (e) => {
      if (this.aan && e.key === 'Escape') this.stop();
    });
  }
  start() {
    this.tijd = 0;
    this.aan = true;
    this.begin.hidden = true;
    this.stopknop.hidden = false;
    this.stopknop.focus();
  }
  stop() {
    this.aan = false;
    this.begin.hidden = false;
    this.stopknop.hidden = true;
    document.querySelector('#b_trailer').focus();
  }
  tik(dt, motor, leven) {
    this.tijd += dt;
    const i = Math.floor(this.tijd / DUUR);
    if (i >= HALTES.length) {
      this.stop();
      return;
    }
    const [x, noord, straal, hoogte, doel] = HALTES[i].lucht;
    const deel = (this.tijd % DUUR) / DUUR;
    const hoek = i * 0.8 + deel * 1.4;
    const px = x + Math.cos(hoek) * straal;
    const pz = -noord + Math.sin(hoek) * straal;
    const py = i === 0 ? 8 + deel * 65 : hoogte + deel * 12;
    const kijk = Math.atan2(px - x, pz + noord);
    const helling = Math.atan2(doel - py, straal);
    if (leven.klaar) leven.tik(dt, null, [], null);
    motor.teken(px, py, pz, kijk, helling, dt);
  }
}
