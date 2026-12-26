// Lopen, fietsen, botsen. Werkt met toetsen, muis en aanraken.

const JOY = 56, // straal van de joystick in beeldpunten
  // rennen met de duim: zoveel keer de straal om te beginnen, en iets minder om te stoppen, zodat het niet knippert
  REN_AAN = 1.45,
  REN_UIT = 1.2,
  OOG_FIETS = 1.64;

export class Speler {
  constructor(muur, el) {
    this.muur = muur; // (x, z) => staat hier iets vast
    this.x = 0;
    this.z = 0;
    this.kijk = 0;
    this.hoogte = 0;
    this.vx = 0;
    this.vz = 0;
    this.fiets = false;
    this.koers = 0; // waar de fiets heen wijst; je blik mag daar los van zijn
    this.h = 0; // hoogte van de weg waar je op staat
    this.vaart = 0; // snelheid van de fiets, achteruit is negatief
    this.trapt = false;
    this.wachten = false;
    this.zuig = 1; // meer dan 1 vlak achter een ander in een race
    this.t = {};
    this.stap = 0;
    this.oog = 1.68;
    this.aan = false;
    this.joy = [0, 0];
    this.ren = false; // duim voorbij de rand van de joystick
    this.gelopen = 0;
    this.gevoel = 1;
    this.zoom = 1; // minder dan 1 door een verrekijker: dan draait alles trager
    this.bob = true;
    this.losseMuis = false; // slepen om te kijken, de muis blijft zichtbaar
    this.bind(el);
  }
  vast(x, z) {
    if (this.zaal) return this.zaal(x, z); // binnen in een gebouw gelden andere muren
    return this.muur(x, z, this.h);
  }
  raak(x, z, s = 0.27) {
    for (let k = 0; k < 8; k++) {
      const a = k * 0.7854;
      if (this.vast(x + Math.cos(a) * s, z + Math.sin(a) * s)) return true;
    }
    return this.vast(x, z);
  }
  /** loop je tegen iets aan dat beweegt of geparkeerd staat? opHinder komt van de motor */
  stoot(x, z) {
    const h = this.opHinder;
    if (!h) return false;
    for (const [a, b] of [
      [0, 0],
      [0.27, 0],
      [-0.27, 0],
      [0, 0.27],
      [0, -0.27],
    ])
      if (h(x + a, z + b)) return true;
    return false;
  }
  vrij(x, z) {
    if (!this.raak(x, z) && !this.stoot(x, z)) return [x, z];
    for (let r = 0.5; r < 40; r += 0.5)
      for (let k = 0; k < 16; k++) {
        const a = k * 0.3927,
          X = x + Math.cos(a) * r,
          Z = z + Math.sin(a) * r;
        if (!this.raak(X, Z) && !this.stoot(X, Z)) return [X, Z];
      }
    return [x, z];
  }
  zet(x, z, kijk, h = 0) {
    this.h = h;
    [this.x, this.z] = this.vrij(x, z);
    if (kijk !== undefined) this.kijk = kijk;
    this.koers = this.kijk;
    this.hoogte = 0;
    this.vx = this.vz = this.vaart = 0;
  }
  bind(el) {
    const T = this.t,
      W = {
        KeyW: 'v',
        ArrowUp: 'v',
        KeyS: 'a',
        ArrowDown: 'a',
        KeyA: 'l',
        KeyD: 'r',
        ArrowLeft: 'dl',
        ArrowRight: 'dr',
        ShiftLeft: 'snel',
        ShiftRight: 'snel',
        Space: 'op',
        KeyQ: 'q',
        KeyE: 'e',
      };
    addEventListener('keydown', (e) => {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.('input,select,textarea,dialog')) return;
      if (W[e.code] && this.aan) {
        T[W[e.code]] = 1;
        e.preventDefault();
      }
    });
    addEventListener('keyup', (e) => {
      if (W[e.code]) T[W[e.code]] = 0;
    });
    addEventListener('blur', () => this.stop());
    this.sleep = null;
    const draai = (dx, dy, s) => {
      // in een voertuig beweegt de camera, niet het voertuig
      if (this.opKijk?.(-dx * s * this.gevoel, -dy * s * this.gevoel)) return;
      s *= this.zoom;
      this.kijk -= dx * s * this.gevoel;
      this.hoogte = Math.max(-1.35, Math.min(1.35, this.hoogte - dy * s * this.gevoel));
    };
    el.addEventListener('mousedown', (e) => {
      if (!this.aan || e.button) return;
      if (!this.losseMuis && el.requestPointerLock && !document.pointerLockElement) {
        const p = el.requestPointerLock();
        p?.catch?.(() => {});
      }
      this.sleep = [e.clientX, e.clientY];
    });
    addEventListener('mouseup', () => (this.sleep = null));
    addEventListener('mousemove', (e) => {
      if (!this.aan) return;
      if (document.pointerLockElement === el)
        draai(Math.max(-120, Math.min(120, e.movementX)), Math.max(-120, Math.min(120, e.movementY)), 0.0022);
      else if (this.sleep) {
        draai(e.clientX - this.sleep[0], e.clientY - this.sleep[1], 0.0042);
        this.sleep = [e.clientX, e.clientY];
      }
    });
    const V = (this.vingers = new Map());
    el.addEventListener(
      'touchstart',
      (e) => {
        if (!this.aan) return;
        e.preventDefault();
        for (const t of e.changedTouches) {
          const links = t.clientX < innerWidth * 0.45;
          if (links && ![...V.values()].some((v) => v.j)) {
            V.set(t.identifier, { j: 1, x: t.clientX, y: t.clientY });
            this.opJoy?.(t.clientX, t.clientY, 0, 0);
          } else V.set(t.identifier, { x: t.clientX, y: t.clientY });
        }
      },
      { passive: false },
    );
    el.addEventListener(
      'touchmove',
      (e) => {
        e.preventDefault();
        for (const t of e.changedTouches) {
          const v = V.get(t.identifier);
          if (!v) continue;
          if (v.j) {
            let dx = (t.clientX - v.x) / JOY,
              dy = (t.clientY - v.y) / JOY;
            const l = Math.hypot(dx, dy);
            this.ren = l > (this.ren ? REN_UIT : REN_AAN);
            if (l > 1) {
              dx /= l;
              dy /= l;
            }
            this.joy = [dx, dy];
            this.opJoy?.(v.x, v.y, dx, dy, this.ren);
          } else {
            draai(t.clientX - v.x, t.clientY - v.y, 0.0056);
            v.x = t.clientX;
            v.y = t.clientY;
          }
        }
      },
      { passive: false },
    );
    const op = (e) => {
      for (const t of e.changedTouches) {
        const v = V.get(t.identifier);
        if (v?.j) {
          this.joy = [0, 0];
          this.ren = false;
          this.opJoy?.();
        }
        V.delete(t.identifier);
      }
    };
    el.addEventListener('touchend', op);
    el.addEventListener('touchcancel', op);
  }
  // Een toets of vinger kan buiten het spel worden losgelaten.
  stop() {
    for (const k in this.t) this.t[k] = 0;
    this.vingers.clear();
    this.joy = [0, 0];
    this.ren = false;
    this.opJoy?.();
    this.sleep = null;
    this.vx = this.vz = this.vaart = this.snelheid = 0;
    this.trapt = false;
  }
  tik(dt) {
    const t = this.t;
    if (t.dl) this.kijk += dt * 1.9 * this.zoom;
    if (t.dr) this.kijk -= dt * 1.9 * this.zoom;
    let f = (t.v || 0) - (t.a || 0) - this.joy[1],
      s = (t.r || 0) - (t.l || 0) + this.joy[0];
    const p = this.pad; // spelcontroller
    if (p) {
      f -= p.ly;
      s += p.lx;
      this.kijk -= p.rx * dt * 2.7 * this.zoom * this.gevoel;
      this.hoogte = Math.max(-1.35, Math.min(1.35, this.hoogte - p.ry * dt * 1.8 * this.zoom * this.gevoel));
    }
    const l = Math.hypot(f, s);
    if (l > 1) {
      f /= l;
      s /= l;
    }
    if (!this.aan || this.wachten) f = s = 0; // wachten = het aftellen van een race
    const hard = t.snel || p?.snel || this.ren;
    if (this.fiets) this.trap(dt, f, s, hard);
    else this.loop(dt, f, s, hard);
    const v = Math.hypot(this.vx, this.vz),
      n = Math.max(1, Math.ceil((v * dt) / 0.16)),
      los = this.stoot(this.x, this.z), // sta je er al in, dan mag je eruit lopen
      raak = (x, z) => this.raak(x, z) || (!los && this.stoot(x, z));
    for (let i = 0; i < n; i++) {
      const X = this.x + (this.vx * dt) / n,
        Z = this.z + (this.vz * dt) / n;
      if (!raak(X, Z)) {
        this.x = X;
        this.z = Z;
      } else if (!raak(X, this.z)) {
        this.x = X;
        this.vz *= 0.4;
      } else if (!raak(this.x, Z)) {
        this.z = Z;
        this.vx *= 0.4;
      } else {
        this.vx *= 0.2;
        this.vz *= 0.2;
        break;
      }
    }
    // tegen een muur of heg: de fiets verliest vaart in de richting waarin hij wijst
    if (this.fiets) {
      const langs = -this.vx * Math.sin(this.koers) - this.vz * Math.cos(this.koers);
      if (Math.abs(langs) < Math.abs(this.vaart)) this.vaart = langs;
    }
    this.snelheid = v;
    const o = this.stap;
    this.stap += v * dt * (this.fiets ? 0 : 1.32 / Math.max(0.8, Math.sqrt(v / 1.6 + 0.01)));
    this.gelopen += v * dt;
    const a = this.bob && !this.fiets ? Math.min(1, v / 1.5) : 0;
    this.dy = Math.sin(this.stap * Math.PI * 2) * 0.022 * a;
    this.dx = Math.sin(this.stap * Math.PI) * 0.014 * a;
    if (Math.floor(o) !== Math.floor(this.stap) && v > 0.4) this.opStap?.();
    this.oog += ((this.fiets ? OOG_FIETS : 1.68) - this.oog) * (1 - Math.exp(-dt * (this.fiets ? 5 : 9)));
  }
  loop(dt, f, s, hard) {
    const snel = hard ? 5.4 : 2.35,
      sx = -Math.sin(this.kijk),
      sz = -Math.cos(this.kijk),
      k = 1 - Math.exp(-dt * 9);
    this.vx += ((sx * f - sz * s) * snel - this.vx) * k;
    this.vz += ((sz * f + sx * s) * snel - this.vz) * k;
  }
  /** fietsen: links en rechts sturen, en de fiets draait je blik achterna in plaats van opzij te schuiven */
  trap(dt, f, s, hard) {
    const stuurt = s * dt * (0.9 + 0.7 * Math.min(1, Math.abs(this.vaart) / 3)) * (this.vaart < -0.2 ? -1 : 1);
    this.kijk -= stuurt;
    this.koers -= stuurt;
    const wil = f > 0 ? f * (hard ? 8.6 : 5.6) * this.zuig : f * 1.3, // achteruit loop je met de fiets aan de hand
      remt = f < 0 && this.vaart > 0.3;
    this.vaart += (wil - this.vaart) * (1 - Math.exp(-dt * (remt ? 3.6 : f > 0 ? 1.7 : 0.55)));
    if (!f && Math.abs(this.vaart) < 0.25) this.vaart = 0;
    this.trapt = f > 0;
    const d = Math.atan2(Math.sin(this.kijk - this.koers), Math.cos(this.kijk - this.koers)),
      most = dt * 2.6;
    this.koers += Math.max(-most, Math.min(most, d * (1 - Math.exp(-dt * 6))));
    this.vx = -Math.sin(this.koers) * this.vaart;
    this.vz = -Math.cos(this.koers) * this.vaart;
  }
}
