// Speelt een rit na en maakt er beelden van in werk/rit_*.jpg. Zo zie je auto, helikopter en camera's zonder zelf te rijden.
//   node test/rit.mjs heli "-30,-7,266" "op 6" "op+v 5" "camera achter" "beeld a" "camera cockpit" "beeld b"
// Een stap is: toetsen en seconden, "camera naam", "kijk graden,graden", "beeld naam", "naar x,y,hoogte,richting" of "js code".
// Toetsen: v a l r (WASD), op (spatie), snel (shift), q, e, niets. K=laag|midden|hoog, B en H voor de maat.
import fs from 'fs';
import path from 'path';
import { browser, luister, server, WERK } from './gereedschap.mjs';

const [soort, plek, ...stappen] = process.argv.slice(2);
if (!stappen.length) {
  console.log(
    'Gebruik: node test/rit.mjs heli|f35|chinook|auto|trekker "x,y,richting" "op 6" "camera cockpit" "beeld a" ...',
  );
  process.exit(1);
}
const [x, y, r = 0] = plek.split(',').map(Number),
  { K = 'hoog', B = 1280, H = 720, N = 22 } = process.env;
const s = await server(),
  b = await browser(),
  p = await b.newPage({ viewport: { width: +B, height: +H } });
luister(p);
await p.goto(`${s.url}test.html?k=${K}&b=${B}&h=${H}&x=${x}&z=${-y}${process.env.ALLES ? '&alles=1' : ''}`);
await p.evaluate(() => window.klaar);
console.log('ingestapt', await p.evaluate(([s, x, z, k]) => instap(s, x, z, k), [soort, x, -y, (-r * Math.PI) / 180]));
for (const st of stappen) {
  const [doe, ...rest] = st.split(' '),
    w = rest.join(' ');
  if (doe === 'camera') await p.evaluate((n) => R.camera(n), w);
  else if (doe === 'kijk')
    await p.evaluate(([a, b]) => {
      R.R.dk = (-a * Math.PI) / 180;
      R.R.dh = (b * Math.PI) / 180;
      R.R.rust = -99;
    }, w.split(',').map(Number));
  else if (doe === 'naar')
    await p.evaluate(([x, y, h, r]) => {
      const v = R.v;
      if (v.pos) {
        v.pos.set(x, h, -y);
        v.kijk = (-r * Math.PI) / 180;
        v.staat = false;
        v.toeren = 1;
        v.sprong = true;
      } else v.neerzetten(x, -y, (-r * Math.PI) / 180);
      R.R.begin(v);
    }, w.split(',').map(Number));
  else if (doe === 'js') console.log(st, '->', await p.evaluate(w));
  else if (doe === 'beeld') {
    const t = await p.evaluate(
      ([n]) => ({ ...ritbeeld(n), jpg: document.getElementById('doek').toDataURL('image/jpeg', 0.93) }),
      [+N],
    );
    fs.writeFileSync(path.join(WERK, `rit_${w}.jpg`), Buffer.from(t.jpg.split(',')[1], 'base64'));
    console.log(st, t.tri, 'driehoeken', t.calls, 'opdrachten');
  } else {
    const t = Object.fromEntries(
      doe
        .split('+')
        .filter((k) => k !== 'niets')
        .map((k) => [k, 1]),
    );
    console.log(st, JSON.stringify(await p.evaluate(([n, t]) => speel(n, t), [+w, t])));
  }
}
await b.close();
s.stop();
