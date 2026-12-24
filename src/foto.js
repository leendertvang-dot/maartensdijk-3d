// Fotostand: de wereld staat stil, de camera beweegt vrij en het beeld gaat als bestand mee.
const klem = (v, a, b) => Math.max(a, Math.min(b, v));

export class Foto {
  constructor({ M, S }) {
    Object.assign(this, { M, S });
    this.aan = false;
    this.bezig = false;
    this.nr = 1;
  }
  begin() {
    const c = this.M.cam;
    Object.assign(this, {
      aan: true,
      x: c.position.x,
      y: c.position.y,
      z: c.position.z,
      kijk: c.rotation.y,
      hoogte: c.rotation.x,
      fov: c.fov,
      vx: 0,
      vy: 0,
      vz: 0,
    });
    this.thuis = [this.x, this.y, this.z];
  }
  draai(dk, dh) {
    if (this.bezig) return;
    // ingezoomd draait de camera trager
    const f = this.fov / 60;
    this.kijk += dk * f;
    this.hoogte = klem(this.hoogte + dh * f, -1.55, 1.5);
  }
  zoom(f) {
    if (!this.bezig) this.fov = klem(this.fov * f, 12, 88);
  }
  tik(dt, duim, pad) {
    const { S, M } = this,
      t = S.t,
      as = (a, b) => (t[a] || 0) - (t[b] || 0);
    if (!this.bezig) {
      if (pad) this.draai(-pad.rx * dt * 2.2, -pad.ry * dt * 1.6);
      if (t.dl || t.dr) this.draai(as('dl', 'dr') * dt * 1.2, 0);
      const f = as('v', 'a') - S.joy[1] - (pad?.ly || 0),
        s = as('r', 'l') + S.joy[0] + (pad?.lx || 0),
        h = as('op', 'snel') + duim.op - duim.neer + (pad ? pad.rt - pad.lt : 0),
        // hoe hoger, hoe groter de stappen
        v = 2.2 + klem(this.y - 2, 0, 60) * 0.25,
        sk = Math.sin(this.kijk),
        ck = Math.cos(this.kijk),
        k = 1 - Math.exp(-dt * 7);
      this.vx += ((-sk * f + ck * s) * v - this.vx) * k;
      this.vz += ((-ck * f - sk * s) * v - this.vz) * k;
      this.vy += (h * v * 0.8 - this.vy) * k;
      const [x0, y0, z0] = this.thuis,
        ver = 40 + y0;
      this.x = klem(this.x + this.vx * dt, x0 - ver, x0 + ver);
      this.z = klem(this.z + this.vz * dt, z0 - ver, z0 + ver);
      this.y = klem(this.y + this.vy * dt, M.dakhoogte(this.x, this.z) + 0.25, y0 + 60);
    }
    return this;
  }
  teken() {
    this.M.teken(this.x, this.y, this.z, this.kijk, this.hoogte, 0, { fov: this.fov, near: 0.06 });
  }
  /** hetzelfde beeld in hoge kwaliteit en resolutie, een paar beelden lang opgebouwd */
  async maak(klein) {
    const { M } = this,
      { stand } = M,
      { schaal } = M.B,
      b = innerWidth,
      h = innerHeight;
    this.bezig = true;
    try {
      M.kwaliteit(klein ? 'midden' : 'hoog');
      M.maat(b, h, 1, (klein ? 2560 : 3840) / Math.max(b, h));
      for (let i = 0; i < 24; i++) {
        await new Promise((r) => requestAnimationFrame(r));
        this.teken();
      }
      // meteen na het tekenen, anders is het doek al leeg
      return await new Promise((ja, nee) =>
        M.R.domElement.toBlob((q) => (q ? ja(q) : nee(new Error('geen beeld'))), 'image/jpeg', 0.93),
      );
    } finally {
      M.kwaliteit(stand);
      M.B.schaal = schaal;
      this.bezig = false;
    }
  }
  async bewaar(blob, plek) {
    const naam =
        ['maartensdijk', (plek || '').toLowerCase().replace(/[^a-z0-9]+/g, '-'), this.nr++].filter(Boolean).join('-') +
        '.jpg',
      f = new File([blob], naam, { type: 'image/jpeg' });
    // op een telefoon opent het deelvenster, daar zit ook 'bewaar beeld' in
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) {
      try {
        await navigator.share({ files: [f] });
        return naam;
      } catch (e) {
        if (e.name === 'AbortError') return null;
      }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = naam;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 20000);
    return naam;
  }
}
