// Meet hoe vlot de site op dit apparaat loopt: acht vaste plekken, elk een paar tellen, en een uitslag om te kopieren.
import { t, getal } from './taal.js';

const GRAAD = Math.PI / 180,
  DUUR = 2.8, // tellen per plek
  INLOOP = 0.9; // eerst even laten bijkomen: laden en kiezen van detail telt niet mee
// naam, x, z, kijkrichting en hoogtehoek in graden, ooghoogte: de vaste plekken uit AGENTS.md en een paar zware
const PLEKKEN = [
  ['De laan', -20.5, 6, 268.6, 1.6, 1.65],
  ['Boerderij', -45.6, 2.2, -23.4, 5.5, 1.6],
  ['Boven de laan', -122, -60, 124.2, -15.1, 27],
  ['Bovenkruier', -676, 609, 20, 2, 1.65],
  ['Molenweg', -449.7, 221, 20.2, 2, 1.65],
  ['Maertensplein', -572, 302, 14, 2, 1.65],
  ['Boven het dorp', -420, 420, -35, -20, 95],
  ['Weilanden', -624, -175, 200, 2, 1.65],
];
export const STAND_NAAM = { laag: 'licht', midden: 'normaal', hoog: 'hoog', ultra: 'zeer hoog' };

export class Meting {
  constructor(M) {
    this.M = M;
    this.bezig = false;
  }
  begin() {
    Object.assign(this, { bezig: true, i: 0, t: 0, R: PLEKKEN.map(() => []) });
    this.M.belVers = true;
  }
  /** hoe ver is hij, 0..1 */
  get deel() {
    return (this.i + this.t / DUUR) / PLEKKEN.length;
  }
  /** elk beeld; ruw = tijd sinds het vorige beeld in ms. Geeft true als alles gemeten is. */
  tik(dt, ruw) {
    const [, x, z, k, h, y] = PLEKKEN[this.i];
    this.t += Math.min(0.25, ruw / 1000);
    if (this.t > INLOOP && ruw < 1000) this.R[this.i].push(ruw);
    this.M.teken(x, y, z, (-k + (this.t - DUUR / 2) * 5) * GRAAD, h * GRAAD, dt);
    if (this.t > DUUR) {
      this.t = 0;
      this.M.belVers = true;
      if (++this.i === PLEKKEN.length) {
        this.bezig = false;
        return true;
      }
    }
    return false;
  }
  uitslag(zelf) {
    const { M, R } = this,
      gem = (l) => 1000 / (l.reduce((a, b) => a + b, 0) / l.length),
      alles = R.flat().sort((a, b) => a - b),
      traag = alles.slice(-Math.max(1, Math.ceil(alles.length / 20))),
      gl = M.R.getContext(),
      x = gl.getExtension('WEBGL_debug_renderer_info'),
      kaart = gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
    return [
      `Maartensdijk 3D, ${new Date().toLocaleDateString('nl-NL')}`,
      t('Gemiddeld {0} beelden per seconde, de traagste 5% {1}', getal(gem(alles)), getal(gem(traag))),
      t('Stand {0}{1}', t(STAND_NAAM[M.stand]), zelf ? ` (${t('automatisch')})` : '') +
        `, ${M.b} × ${M.h}, ${Math.round(M.B.schaal * 100)}%`,
      '',
      ...PLEKKEN.map(([n], i) => `${t(n)}: ${R[i].length ? getal(gem(R[i])) : '-'}`),
      '',
      kaart,
      navigator.userAgent,
      `${screen.width} × ${screen.height} @ ${getal(devicePixelRatio, 2)}`,
    ].join('\n');
  }
}
