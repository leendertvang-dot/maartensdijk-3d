// Nederlands is de taal van de site. Voor een andere taal staat hier per zin de vertaling; wat mist blijft Nederlands.
import { EN } from './engels.js';

let taal = 'nl';
const volgers = [],
  was = new WeakMap(); // knoop -> de Nederlandse tekst

/** vertaal een zin; {0}, {1} worden ingevuld */
export function t(s, ...w) {
  let r = taal === 'en' ? (EN[s] ?? s) : s;
  w.forEach((v, i) => (r = r.replace(`{${i}}`, v)));
  return r;
}
export const huidig = () => taal;
/** getal met een komma of een punt */
export const getal = (v, n = 0) => (taal === 'en' ? v.toFixed(n) : v.toFixed(n).replace('.', ','));
/** tekst die met JavaScript wordt gezet, opnieuw zetten bij een andere taal */
export function bijTaal(f) {
  volgers.push(f);
  f();
}
const NAMEN = ['aria-label', 'title', 'alt'];
export function zetTaal(n) {
  taal = n === 'en' ? 'en' : 'nl';
  document.documentElement.lang = taal;
  const w = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let k = w.currentNode; k; k = w.nextNode()) {
    if (k.nodeType === 3) {
      if (/^(SCRIPT|STYLE)$/.test(k.parentNode?.nodeName)) continue;
      const kaal = (was.get(k) ?? k.nodeValue).replace(/\s+/g, ' ').trim();
      if (!EN[kaal]) continue;
      if (!was.has(k)) was.set(k, k.nodeValue);
      const heel = was.get(k),
        [, voor, na] = heel.match(/^(\s*)[^]*?(\s*)$/);
      k.nodeValue = taal === 'en' ? voor + EN[kaal] + na : heel;
    } else
      for (const a of NAMEN) {
        const s = k.dataset?.['nl' + a.replace(/\W/g, '')] ?? k.getAttribute?.(a);
        if (!s || !EN[s]) continue;
        k.dataset['nl' + a.replace(/\W/g, '')] = s;
        k.setAttribute(a, t(s));
      }
  }
  for (const f of volgers) f();
}
