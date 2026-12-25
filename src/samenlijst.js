// De lijst met spelers in de uitslag, na een race of het ringenspel via internet.
import { t } from './taal.js';

const zet = (el, tekst) => el.textContent !== tekst && (el.textContent = tekst);

/** lijst = een ol, rijen = [{ naam, kleur, ik, ... }] op volgorde, wat(rij) = de tekst achter een naam */
export function samenLijst(lijst, rijen, wat) {
  while (lijst.children.length > rijen.length) lijst.lastChild.remove();
  rijen.forEach((r, i) => {
    if (!lijst.children[i]) {
      const li = document.createElement('li');
      li.append(document.createElement('b'), document.createElement('span'));
      lijst.append(li);
    }
    const li = lijst.children[i];
    li.style.setProperty('--k', r.kleur);
    zet(li.children[0], r.ik ? t('{0} (jij)', t(r.naam)) : t(r.naam));
    zet(li.children[1], wat(r));
  });
}
