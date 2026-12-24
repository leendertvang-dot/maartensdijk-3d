// Beelden van het voetbalveld en een lopende wedstrijd in werk/voetbal_*.jpg.
//   node test/voetbal.mjs 6 9 "4:-853.5,-268,1.7,0,-4,60"     seconden verder, of seconden:x,noord,oog,kijk,hoogte,beeldhoek
//   STAAND=1 maakt een telefoonbeeld; K=laag|midden|hoog
import fs from 'fs';
import path from 'path';
import { browser, luister, server, WERK } from './gereedschap.mjs';

const { K = 'hoog', STAAND, NAAM = '' } = process.env,
  [B, H] = STAAND ? [585, 1266] : [1280, 720],
  s = await server(),
  b = await browser(),
  p = await b.newPage({ viewport: { width: B, height: H } });
luister(p);
await p.goto(`${s.url}test.html?k=${K}&b=${B}&h=${H}&x=-853&z=262`);
await p.evaluate(() => window.klaar);
await p.evaluate(() => potje());
for (const [i, st] of process.argv.slice(2).entries()) {
  const [t, cam] = st.split(':'),
    r = await p.evaluate(
      ([t, staand, cam]) => ({
        ...potjebeeld(t, staand, cam),
        jpg: document.getElementById('doek').toDataURL('image/jpeg', 0.93),
      }),
      [+t, !!STAAND, cam ? cam.split(',').map(Number) : null],
    ),
    f = path.join(WERK, `voetbal_${NAAM}${i}.jpg`);
  fs.writeFileSync(f, Buffer.from(r.jpg.split(',')[1], 'base64'));
  delete r.jpg;
  console.log(f, JSON.stringify(r));
}
await b.close();
s.stop();
