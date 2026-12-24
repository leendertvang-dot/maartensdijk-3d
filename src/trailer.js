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
    this.neemOp();
    this.begin.hidden = true;
    this.stopknop.hidden = false;
    this.stopknop.focus();
  }
  stop() {
    this.aan = false;
    if (this.opname?.state === 'recording') this.opname.stop();
    this.begin.hidden = false;
    this.stopknop.hidden = true;
    document.querySelector('#b_trailer').focus();
  }
  neemOp() {
    const doek = document.querySelector('#doek');
    if (!globalThis.MediaRecorder || !doek.captureStream) return;
    const type = ['video/mp4', 'video/webm;codecs=vp8', 'video/webm'].find((s) => MediaRecorder.isTypeSupported(s));
    if (!type) return;
    try {
      const stroom = doek.captureStream(30);
      const delen = [];
      const opname = new MediaRecorder(stroom, { mimeType: type });
      opname.ondataavailable = (e) => {
        if (e.data.size) delen.push(e.data);
      };
      opname.onstop = () => {
        stroom.getTracks().forEach((spoor) => spoor.stop());
        if (!delen.length) return;
        const url = URL.createObjectURL(new Blob(delen, { type }));
        const a = document.createElement('a');
        a.href = url;
        a.download = type.includes('mp4') ? 'maartensdijk-trailer.mp4' : 'maartensdijk-trailer.webm';
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
      };
      opname.start(1000);
      this.opname = opname;
    } catch {
      // De film blijft afspelen als opnemen niet wordt ondersteund.
    }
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
