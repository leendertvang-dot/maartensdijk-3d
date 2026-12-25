// Controleert of elke zin van de site ook in het Engels bestaat, zonder browser.
//   node test/taal.mjs
import fs from 'fs';
import path from 'path';
import { EN } from '../src/engels.js';
const WORTEL = path.resolve(import.meta.dirname, '..'),
  lees = (f) => fs.readFileSync(path.join(WORTEL, f), 'utf8'),
  zinnen = new Map(),
  bij = (s, waar) => /[a-zé]{2}/i.test(s) && zinnen.set(s, waar);
// 1. teksten en labels in de pagina
const html = lees('public/index.html').replace(/<(script|style|title|head)[^]*?<\/\1>/g, '');
for (const [, s] of html.matchAll(/>([^<]+)</g))
  bij(
    s
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ')
      .trim(),
    'index.html',
  );
for (const [, , s] of html.matchAll(/(aria-label|title|alt)="([^"]+)"/g)) bij(s, 'index.html');
for (const p of JSON.parse(lees('public/data/plekken.json')).plekken) bij(p.naam, 'plekken.json');
// 2. zinnen in code: alles tussen t( en het sluitende haakje, plus de lijsten die pas bij het tonen vertaald worden
const tekst = (stuk) =>
  [...stuk.replace(/[!=]==?\s*'[^']*'/g, '').matchAll(/'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"/g)].map((m) =>
    (m[1] ?? m[2]).replace(/\\'/g, "'"),
  );
for (const f of fs.readdirSync(path.join(WORTEL, 'src'))) {
  if (['engels.js', 'taal.js'].includes(f)) continue;
  const s = lees('src/' + f);
  for (const m of s.matchAll(/(?<![\w$.])t\(/g)) {
    let i = m.index + 2,
      diep = 1,
      q = '';
    for (; diep && i < s.length; i++) {
      const c = s[i];
      if (q) {
        if (c === '\\') i++;
        else if (c === q) q = '';
      } else if ('\'"`'.includes(c)) q = c;
      else if (c === '(') diep++;
      else if (c === ')') diep--;
    }
    for (const z of tekst(s.slice(m.index + 2, i - 1))) bij(z, f);
  }
  const lijst = (naam, eind) => {
    const a = s.indexOf(naam);
    if (a >= 0) for (const z of tekst(s.slice(a, s.indexOf(eind, a)))) bij(z, f);
  };
  if (f === 'samenscherm.js') lijst('REDEN = {', '\n  };');
  if (f === 'samen.js') for (const [, z] of s.matchAll(/^ {2}\['([^']+)', '#/gm)) bij(z, f);
  if (f === 'app.js') {
    lijst('const HULP = {', '\n};');
    lijst('HULP.trekker = tik', '\nHULP.balen');
    lijst('HULP.chinook = tik', '];\n');
    lijst('HULP.parachute = tik', '\n    ];');
    lijst('HULP.parachutePad = [', '\n];');
    lijst('HULP.f35 = tik', '\n    ];');
    lijst('HULP.f35Pad = [', '\n];');
    lijst('HULP.voetbal = tik', '\n    ];');
    lijst('HULP.voetbalPad = [', '\n];');
    lijst('HULP.samen = [', '\n];');
    lijst('const TOETSEN = [', '\n];');
  }
  if (f === 'balenklus.js' || f === 'maaiklus.js' || f === 'harkklus.js' || f === 'persklus.js') {
    lijst('const HULP = {', '\n};');
    lijst('const ZIN = {', '\n};');
    for (const m of s.matchAll(/(?:knop|eenheid): '([^']+)'/g)) bij(m[1], f);
  }
  if (f === 'temposcherm.js') {
    lijst('STAND = {', '\n  },');
    lijst('export const HULP = {', '\n};');
  }
  if (f === 'ringen.js') for (const m of s.matchAll(/naam: '([^']+)'/g)) bij(m[1], f);
  if (f === 'racescherm.js') {
    for (const [, z] of s.matchAll(/^ {2}\['\w+', '([^']+)'\]/gm)) bij(z, f);
    for (const [, z] of s.matchAll(/^ {2,4}(?:\w+: ?)?\n? *'([^']+\.)',$/gm)) bij(z, f);
  }
  if (f === 'racebaan.js' || f === 'luchtrace.js') for (const m of s.matchAll(/naam: '([^']+)'/g)) bij(m[1], f);
  if (f === 'orgel.js') for (const m of s.slice(s.indexOf('WIJSJES')).matchAll(/naam: '([^']+)'/g)) bij(m[1], f);
  if (f === 'trailer.js') for (const m of s.matchAll(/onder: '([^']+)'/g)) bij(m[1], f);
  if (f === 'rit.js') lijst('export const CAMERA = {', '\n};');
  if (f === 'meting.js') {
    lijst('const PLEKKEN = [', '\n];');
    lijst('STAND_NAAM = {', '}');
  }
  if (f === 'rondleiding.js') lijst('export const HALTES = [', '\n];');
}
// namen en afkortingen die in elke taal hetzelfde zijn
const GELIJK =
    /^(Maartensdijk|gem\. De Bilt|Zoom|Camera|Nederlands|English|3D BAG|PDOK|\(Kadaster, .*|Shift|Enter|Start|Esc|[A-Z]( [A-Z,]+)*|RT|RT LT|LB|RB|LB RB|Race|race|Turbo|turbo|Bovenkruier|Melkweg|Molenweg|Nachtegaallaan|Tolakkerweg|Tuinlaan|Maertensplein|Dorpskerk|Viaduct A27|Oprit A27|De Vierstee|Sint-Maartenskerk|Online Museum De Bilt|https?:.*|[\w./-]+\.pdf|[a-z0-9-]+\/)$/,
  mist = [...zinnen].filter(([z]) => !(z in EN) && !GELIJK.test(z)),
  over = Object.keys(EN).filter((z) => !zinnen.has(z));
for (const [z, f] of mist) console.log(`geen Engels (${f}): ${z}`);
for (const z of over) console.log(`niet meer in gebruik: ${z}`);
console.log(mist.length ? `MISLUKT: ${mist.length} zin(nen) zonder vertaling` : `goed, ${zinnen.size} zinnen`);
process.exitCode = mist.length ? 1 : 0;
