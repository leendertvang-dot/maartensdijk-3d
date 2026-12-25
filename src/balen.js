// Ronde balen: waar ze liggen, hoe ze rollen en tegen elkaar botsen. Rekent alleen; tekenen doet baalbeeld.js.
// Een baal rolt in de richting waarin hij kijkt, zijn as ligt daar dwars op. rol is hoe ver hij om die as is gedraaid.

export const STRAAL = 0.6,
  HALF = 0.58; // halve breedte
const G = 9.81,
  MIDDEN = STRAAL - 0.03, // hij zakt een beetje in het gras
  RAND = STRAAL + 0.02;

export class Balen {
  /** plekken = [x, z, kijk], vast(x, z) = staat hier iets, hard(x, z) = rolt het hier makkelijk */
  constructor(plekken, { vast, hard }) {
    Object.assign(this, { vast, hard });
    this.l = plekken.map((_, i) => ({ i, zaad: (i * 0.61803) % 1 }));
    this.nieuw(plekken);
  }
  /** alles terug op zijn plek in het land */
  nieuw(plekken) {
    this.anders = true; // er ligt iets anders dan bij het vorige beeld
    for (const [i, b] of this.l.entries()) {
      const [x, z, kijk] = plekken[i];
      // waar: 'land' = ligt stil, 'kraan', 'kar' of 'rolt'
      Object.assign(b, { x, z, y: MIDDEN, kijk, rol: b.zaad * 6.28, vx: 0, vz: 0, vy: 0, waar: 'land' });
    }
  }
  /** ligt hier een baal waar je niet doorheen kunt? */
  raak(x, z) {
    for (const b of this.l) {
      if (b.waar !== 'land' && b.waar !== 'rolt') continue;
      const dx = x - b.x,
        dz = z - b.z;
      if (dx * dx + dz * dz < STRAAL * STRAAL) return b;
    }
    return null;
  }
  /** loslaten: hij valt en rolt verder met deze snelheid */
  los(b, vx = 0, vy = 0, vz = 0) {
    Object.assign(b, { vx, vy, vz, waar: 'rolt' });
    this.anders = true;
  }
  stap(dt) {
    for (const b of this.l) if (b.waar === 'rolt') this.rol(b, dt);
  }
  rol(b, dt) {
    const s = Math.sin(b.kijk),
      c = Math.cos(b.kijk),
      op = b.y <= MIDDEN + 0.01;
    // langs (naar achteren) rolt hij door, dwars schuift hij en staat hij snel stil
    let langs = b.vx * s + b.vz * c,
      dwars = b.vx * c - b.vz * s;
    if (op) {
      const rem = (v, a) => Math.sign(v) * Math.max(0, Math.abs(v) - a * dt),
        zacht = !this.hard(b.x, b.z);
      langs = rem(langs, zacht ? 1.7 : 0.95);
      dwars = rem(dwars, 5);
    }
    b.vx = langs * s + dwars * c;
    b.vz = langs * c - dwars * s;
    b.vy -= G * dt;
    b.y += b.vy * dt;
    if (b.y < MIDDEN) {
      b.y = MIDDEN;
      if (b.vy < -1.4) this.opPlof?.(b, Math.min(1, -b.vy / 5));
      b.vy = b.vy < -0.8 ? -b.vy * 0.22 : 0;
    }
    let x = b.x + b.vx * dt,
      z = b.z + b.vz * dt;
    const v = Math.hypot(b.vx, b.vz);
    if (v > 0.01 && this.vast(x + (b.vx / v) * RAND, z + (b.vz / v) * RAND, b)) {
      // tegen een muur, boom of kar: een klein beetje terug
      b.vx *= -0.2;
      b.vz *= -0.2;
      [x, z] = [b.x, b.z];
    }
    b.rol += ((x - b.x) * s + (z - b.z) * c) / STRAAL;
    b.x = x;
    b.z = z;
    for (const q of this.l) if (q !== b && (q.waar === 'land' || q.waar === 'rolt')) this.duw(b, q);
    if (b.y <= MIDDEN && !b.vy && Math.hypot(b.vx, b.vz) < 0.04) {
      Object.assign(b, { waar: 'land', vx: 0, vy: 0, vz: 0 });
      this.anders = true;
      this.opStil?.(b);
    }
  }
  /** twee balen tegen elkaar: uit elkaar schuiven en de vaart verdelen */
  duw(b, q) {
    const dx = q.x - b.x,
      dy = q.y - b.y,
      dz = q.z - b.z,
      d = Math.hypot(dx, dy, dz);
    if (d >= 2 * RAND || d < 1e-4) return;
    const p = Math.hypot(dx, dz) || 1,
      nx = dx / p,
      nz = dz / p,
      over = (2 * RAND - d) * 0.5,
      samen = (b.vx - q.vx) * nx + (b.vz - q.vz) * nz;
    b.x -= nx * over;
    b.z -= nz * over;
    q.x += nx * over;
    q.z += nz * over;
    if (samen > 0) {
      const k = samen * 0.58;
      b.vx -= nx * k;
      b.vz -= nz * k;
      q.vx += nx * k;
      q.vz += nz * k;
      if (samen > 0.7) this.opPlof?.(b, Math.min(0.6, samen / 5));
    }
    // bovenop een ander gevallen: eraf glijden
    if (b.y > q.y + 0.3 && b.vy < 0) b.vy *= 0.3;
    if (q.waar === 'land' && (samen > 0.05 || over > 0.01)) this.los(q, q.vx, 0, q.vz);
  }
}
