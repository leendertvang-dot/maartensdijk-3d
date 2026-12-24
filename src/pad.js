// Spelcontroller. Leest de standaardindeling: twee sticks, twee trekkers, vier knoppen en een kruisje.
const DOOD = 0.14, // kleine uitslag telt niet, sticks staan zelden precies in het midden
  KNOP = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, terug: 8, start: 9, ls: 10, op: 12, neer: 13, links: 14, rechts: 15 };
const as = (v = 0) => (Math.abs(v) < DOOD ? 0 : (v - Math.sign(v) * DOOD) / (1 - DOOD));

export class Pad {
  /** op = { a, b, x, y, start, terug, op, neer, links, rechts }: wat een druk op een knop doet; x krijgt ook het loslaten */
  constructor(op) {
    this.op = op;
    this.was = {};
    this.g = null;
    addEventListener('gamepadconnected', () => op.gekoppeld?.());
  }
  /** elk beeld een keer; geeft de standen of niets als er geen controller is */
  lees() {
    let g = null;
    try {
      const l = [...(navigator.getGamepads?.() || [])].filter((p) => p?.connected);
      g = l.find((p) => p.mapping === 'standard') || l[0];
    } catch {}
    this.g = g || null;
    if (!g) return null;
    const k = (i) => g.buttons[i]?.value || 0;
    for (const n in KNOP) {
      const a = k(KNOP[n]) > 0.5;
      if (a !== !!this.was[n]) {
        this.was[n] = a;
        this.op[n]?.(a);
      }
    }
    const [lx, ly, rx, ry] = g.axes.map(as),
      // kwadratisch: bij het midden fijn, aan de rand vlot
      zacht = (v) => v * Math.abs(v);
    return {
      lx,
      ly,
      rx: zacht(rx || 0),
      ry: zacht(ry || 0),
      lt: as(k(6)),
      rt: as(k(7)),
      lb: k(4),
      rb: k(5),
      a: k(0) > 0.5 ? 1 : 0,
      b: k(1) > 0.5 ? 1 : 0,
      x: k(2) > 0.5 ? 1 : 0,
      snel: k(10) > 0.5 || k(7) > 0.4,
    };
  }
  /** trillen bij een klap, als de controller dat kan */
  tril(k, ms = 180) {
    this.g?.vibrationActuator
      ?.playEffect?.('dual-rumble', {
        duration: ms,
        strongMagnitude: Math.min(1, k),
        weakMagnitude: Math.min(1, k * 0.6),
      })
      ?.catch?.(() => {});
  }
}
