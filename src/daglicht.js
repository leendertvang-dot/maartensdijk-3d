// De spelklok telt seconden. Van zes tot zes duurt een uur een minuut, 's nachts twintig seconden.
// Tel op de tijdlijn zelf, zodat ook een stap over zonsopkomst of middernacht precies klopt.
export const DAGDUUR = 12 * 60 + 12 * 20;
const VAST = { ochtend: 6.8, middag: 13, avond: 17.65, nacht: 0 };
const omloop = (t) => ((t % DAGDUUR) + DAGDUUR) % DAGDUUR;
const seconde = (u) => (u < 6 ? u * 20 : u < 18 ? 120 + (u - 6) * 60 : 840 + (u - 18) * 20);

export class Dagklok {
  constructor(keuze = 'auto') {
    this.tijd = seconde(16); // de lichtval van de oorspronkelijke Dorpsweg
    this.kies(keuze);
  }
  kies(keuze) {
    this.keuze = typeof keuze === 'string' && Object.hasOwn(VAST, keuze) ? keuze : 'auto';
    if (this.keuze !== 'auto') this.tijd = seconde(VAST[this.keuze]);
  }
  get uur() {
    const t = this.tijd;
    return t < 120 ? t / 20 : t < 840 ? 6 + (t - 120) / 60 : 18 + (t - 840) / 20;
  }
  tik(dt) {
    if (this.keuze === 'auto' && dt > 0 && Number.isFinite(dt)) this.tijd = omloop(this.tijd + dt);
  }
}

function verloop(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// De oude kaarten horen bij deze richting. Om 16 uur moet ook de nieuwe zon er precies staan.
const X = -0.844,
  Y = 0.3827,
  Z = 0.3758,
  lengte = Math.hypot(X, Y, Z);
const west = Math.atan2(-X, Z),
  boog = (west - Math.PI / 3) / Math.sin((2 * Math.PI) / 3);

/** Oost is +x, zuid is +z. De zon gaat onder de horizon door, ook als het licht al uit is. */
export function zonnestand(uur) {
  const h = ((uur - 12) * Math.PI) / 12;
  const hoek = h + boog * Math.sin(2 * h);
  const y = ((2 * Y) / lengte) * Math.cos(h),
    r = Math.sqrt(1 - y * y);
  const x = -Math.sin(hoek) * r,
    z = Math.cos(hoek) * r;
  const gelijk = (X * x + Y * y + Z * z) / lengte;
  return {
    x,
    y,
    z,
    draai: (west - hoek) / (2 * Math.PI),
    zon: verloop(-0.005, 0.24, y),
    dag: verloop(-0.19, 0.27, y),
    rood: verloop(-0.19, -0.015, y) * (1 - verloop(0.01, 0.32, y)),
    lamp: 1 - verloop(-0.1, 0.085, y),
    kaart: verloop(0.82, 0.999, gelijk),
  };
}
