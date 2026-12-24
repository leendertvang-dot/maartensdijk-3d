import { HALTES } from './rondleiding.js';

// Korte montage: alle voertuigcamera's, afgewisseld met herkenbare dorpsbeelden.
// Straatpunten uit wegen.json (decimeters); schoolomgeving, geen onbevestigd gebouwpunt.
const PLEKKEN = [
  ...HALTES,
  { lucht: [-910, -732, 45, 24, 4] },
  { lucht: [-317.1, -319.5, 38, 22, 4] },
];
const SHOTS = [
  [1.2, 'heli', 'grond', 0],
  [1.2, 'heli', 'zij', 0],
  [1.5, 'lucht', 7],
  [2.5, 'heli', 'achter', 0],
  [1.5, 'heli', 'grond', 0],
  [3, 'heli', 'cockpit', 1],
  [1.5, 'heli', 'neus', 1],
  [1.5, 'lucht', 3],
  [1.5, 'heli', 'zij', 3],
  [1.5, 'heli', 'rondom', 3],
  [1.5, 'heli', 'boven', 4],
  [2, 'heli', 'cockpit', 2],
  [1.5, 'lucht', 4],
  [1.5, 'auto', 'wiel', 0],
  [3, 'auto', 'stuur', 0],
  [1.5, 'auto', 'kap', 0],
  [1.5, 'auto', 'achter', 1],
  [1.5, 'auto', 'weg', 1],
  [1.5, 'auto', 'rondom', 1],
  [1.5, 'auto', 'boven', 1],
  [1.5, 'lucht', 6],
  [2, 'lucht', 8],
  [2, 'heli', 'neus', 8],
  [2.5, 'lucht', 9],
  [3, 'auto', 'stuur', 9],
  [2, 'heli', 'cockpit', 2],
  [1.5, 'heli', 'neus', 7],
  [1.5, 'lucht', 5],
  [1.5, 'auto', 'stuur', 0],
  [1.5, 'heli', 'achter', 7],
  [2, 'heli', 'boven', 7],
  [3.5, 'lucht', 7],
];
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
    const knop = document.querySelector('#b_trailer');
    knop.disabled = true;
    try {
      await Promise.all([rit.haal('heli'), rit.haal('auto')]);
      this.rit = rit;
    } catch {
      this.rit = null;
    } finally {
      this.laden = false;
      knop.disabled = false;
    }
    if (this.begin.hidden) return;
    this.tijd = 0;
    this.shot = -1;
    this.aan = true;
    this.neemOp();
    this.begin.hidden = true;
    this.stopknop.hidden = false;
    this.stopknop.focus();
  }
  stop() {
    this.aan = false;
    this.verbergVoertuig();
    this.herstelKwaliteit?.();
    this.herstelKwaliteit = null;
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
  binnen(dt, soort, stand, halte, deel, motor, nieuw) {
    const rit = this.rit;
    if (!rit) return false;
    const v = rit.vloot[soort];
    if (this.voertuig !== v || nieuw) {
      this.verbergVoertuig();
      this.voertuig = v;
      v.toon(true);
      rit.M.eigen = v;
      const [x, noord] = PLEKKEN[halte].lucht;
      this.weg = soort === 'auto' ? rit.wegplek(x, -noord, Math.PI / 2) : null;
    }
    if (soort === 'heli') {
      const [x, noord, straal, hoogte] = PLEKKEN[halte].lucht;
      const hoek = deel * 0.8 + (stand === 'zij' ? 0.35 : 0);
      const y = halte === 2 ? 150 + deel * 90 : halte === 0 ? 8 + deel * 35 : hoogte + 15;
      v.pos.set(x + Math.cos(hoek) * straal, y, -noord + Math.sin(hoek) * straal);
      v.kijk = -hoek;
      v.motor = true;
      v.v.set(-Math.sin(hoek) * 30, 0, Math.cos(hoek) * 30);
      v.rol = -0.12;
      v.neig = -0.08;
      v.toeren = 1;
      v.staat = false;
      v.plaats(dt);
    } else {
      if (!this.weg) return false;
      const [x, z, kijk] = this.weg;
      const afstand = deel * 18;
      const px = x - Math.sin(kijk) * afstand;
      const pz = z - Math.cos(kijk) * afstand;
      if (nieuw) v.neerzetten(x, z, kijk);
      if (v.past(px, pz, kijk)) {
        v.x = px;
        v.z = pz;
      }
      v.motor = true;
      v.v = 12;
      v.plaats(dt);
    }
    if (nieuw) {
      rit.R.kies(v, stand);
      v.U.uBinnen.value = stand === 'cockpit' || stand === 'stuur' ? 1 : 0;
    }
    if (stand === 'cockpit' || stand === 'stuur') {
      rit.R.dk = Math.sin(deel * Math.PI * 2) * 0.22;
      rit.R.dh = -0.06 - Math.sin(deel * Math.PI) * 0.12;
    }
    if (soort === 'heli') v.k.heli(v, rit.naam(v.x, v.z));
    else v.k.auto(v, rit.naam(v.x, v.z));
    const p = rit.R.tik(dt, v);
    motor.teken(p.x, p.y, p.z, p.kijk, p.hoogte, dt, p.o);
    return true;
  }
  tik(dt, motor, leven) {
    this.tijd += dt;
    let tijd = this.tijd;
    let i = 0;
    while (i < SHOTS.length && tijd >= SHOTS[i][0]) tijd -= SHOTS[i++][0];
    if (i >= SHOTS.length) {
      this.stop();
      return;
    }
    const [duur, soort, stand, halte] = SHOTS[i];
    const deel = tijd / duur;
    const nieuw = this.shot !== i;
    this.shot = i;
    if (leven.klaar) leven.tik(dt, null, [], null);
    if (soort !== 'lucht' && this.binnen(dt, soort, stand, halte, deel, motor, nieuw)) return;
    this.verbergVoertuig();
    const [x, noord, straal, hoogte, doel] = PLEKKEN[soort === 'lucht' ? stand : halte].lucht;
    const hoek = i * 0.8 + deel * 0.9;
    const px = x + Math.cos(hoek) * straal;
    const pz = -noord + Math.sin(hoek) * straal;
    const py = stand === 8 ? 12 + 9 * deel : stand === 9 ? 15 + 8 * deel : hoogte + 12 * deel;
    const kijk = Math.atan2(px - x, pz + noord);
    const helling = Math.atan2(doel - py, straal);
    motor.teken(px, py, pz, kijk, helling, dt, { fov: stand === 8 || stand === 9 ? 48 : 58 });
  }
}
