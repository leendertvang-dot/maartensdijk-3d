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
  async start(rit) {
    if (this.aan || this.laden) return;
    this.laden = true;
    try {
      await Promise.all([rit.haal('heli'), rit.haal('auto')]);
      this.rit = rit;
    } catch {
      this.rit = null;
    } finally {
      this.laden = false;
    }
    this.tijd = 0;
    this.aan = true;
    this.neemOp();
    this.begin.hidden = true;
    this.stopknop.hidden = false;
    this.stopknop.focus();
  }
  stop() {
    this.aan = false;
    this.verbergVoertuig();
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
  verbergVoertuig() {
    if (!this.voertuig) return;
    this.voertuig.U.uBinnen.value = 0;
    this.voertuig.toon(false);
    this.rit.M.eigen = null;
    this.voertuig = null;
  }
  binnen(dt, soort, deel, motor) {
    const rit = this.rit;
    if (!rit) return false;
    const v = rit.vloot[soort];
    if (this.voertuig !== v) {
      this.verbergVoertuig();
      this.voertuig = v;
      v.toon(true);
      rit.M.eigen = v;
      rit.R.kies(v, soort === 'heli' ? 'cockpit' : 'stuur');
      v.U.uBinnen.value = 1;
      this.weg = soort === 'auto' ? rit.wegplek(-50, -24, Math.PI / 2) : null;
    }
    if (soort === 'heli') {
      v.pos.set(-624 + deel * 280, 100 + deel * 100, -262);
      v.kijk = -Math.PI / 2;
      v.toeren = 1;
      v.staat = false;
      v.plaats(dt);
    } else {
      if (!this.weg) return false;
      const [x, z, kijk] = this.weg;
      v.neerzetten(x - Math.sin(kijk) * deel * 18, z - Math.cos(kijk) * deel * 18, kijk);
      v.v = 2.25;
      v.plaats(dt);
    }
    const p = rit.R.tik(dt, v);
    motor.teken(p.x, p.y, p.z, p.kijk, p.hoogte, dt, p.o);
    return true;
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
    if (leven.klaar) leven.tik(dt, null, [], null);
    if (i === 2 && this.binnen(dt, 'heli', deel, motor)) return;
    if (i === 5 && this.binnen(dt, 'auto', deel, motor)) return;
    this.verbergVoertuig();
    const hoek = i * 0.8 + deel * 1.4;
    const px = x + Math.cos(hoek) * straal;
    const pz = -noord + Math.sin(hoek) * straal;
    const py = i === 0 ? 8 + deel * 65 : hoogte + deel * 12;
    const kijk = Math.atan2(px - x, pz + noord);
    const helling = Math.atan2(doel - py, straal);
    motor.teken(px, py, pz, kijk, helling, dt);
  }
}
