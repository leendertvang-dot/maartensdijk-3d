// Waar het verzonnen koffiehuisje staat: in een open weiland langs het pad ten noorden van het dorp, waar in het echt niets staat.
const h = Math.hypot(0.945, 0.326);
/** de voordeur, en de richting recht naar binnen (X en Z van three.js) */
export const DEUR = { x: -201.2, z: -484.4, u: [-0.945 / h, -0.326 / h] };
/** kijkrichting recht naar binnen */
export const KIJK = Math.atan2(-DEUR.u[0], -DEUR.u[1]);

/** van dorp naar huisje: hoe ver naar binnen, en hoe ver naar rechts */
export function naarHuis(x, z) {
  const [a, b] = DEUR.u,
    dx = x - DEUR.x,
    dz = z - DEUR.z;
  return [dx * a + dz * b, -dx * b + dz * a];
}
export function naarDorp(l, r) {
  const [a, b] = DEUR.u;
  return [DEUR.x + l * a - r * b, DEUR.z + l * b + r * a];
}
/** staat hier een muur van het huisje, van buiten gezien */
export function muur(x, z, hoog = 0) {
  const [l, r] = naarHuis(x, z);
  return hoog < 5.5 && l > -0.45 && l < 6.8 && Math.abs(r) < 3.6;
}
