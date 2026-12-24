// Beweging rekent in stappen van hooguit een twintigste seconde. Op een trage computer zijn dat er meer per beeld: zo
// gaat alles daar even snel als op een snelle, en blijven veren en botsingen hetzelfde.
export const STAP = 0.05;
/** zoveel tijd telt een beeld hooguit: onder 4 beelden per seconde loopt alles wel vertraagd */
export const LANGSTE = 0.25;
export function inStappen(dt, stap) {
  const n = Math.max(1, Math.ceil(dt / STAP - 1e-6));
  for (let i = 0; i < n; i++) stap(dt / n);
}
