// Vlak na de start naar de andere kant van het dorp springen, met een trage verbinding: dat stuk moet eerst laden, en de waas
// blijft tot het er is.
//   node test/sprong.mjs        beelden komen in werk/sprong_*.jpg
import path from 'path';
import assert from 'node:assert/strict';
import { browser, luister, server, WERK } from './gereedschap.mjs';

const s = await server(),
  b = await browser(),
  fouten = [];
/** laadt het spel, springt meteen naar een plek en kijkt wat er dan staat */
async function proef(naam, x, noord, buiten = false) {
  const c = await b.newContext({ viewport: { width: 640, height: 360 } }),
    p = await c.newPage(),
    volg = [];
  p.on('pageerror', (e) => fouten.push(e.message));
  luister(p);
  await c.addInitScript(() => {
    let rij = [],
      t = 0;
    window.requestAnimationFrame = (f) => rij.push(f);
    window.__frame = (n = 1) => {
      for (let i = 0; i < n; i++) {
        t += 33;
        const l = rij;
        rij = [];
        for (const f of l) f(performance.now() + t);
      }
      window.__md.M.R.getContext().finish();
    };
    try {
      localStorage.setItem('md_kw', '"laag"');
      localStorage.setItem('md_geluid', 'false');
    } catch {}
  });
  // De delen komen een voor een binnen, ook de extra kaarten van het buitengebied.
  // 100 ms per bestand houdt deze proef onder de noodgrens van negen seconden in spring().
  let beurt = Promise.resolve(),
    traag = false;
  await c.route(/\/data\/(d\d+_\d+|buiten[^/]*|omg_[^/]*)\.\w+$/, (r) => {
    if (!traag) return r.continue();
    volg.push(r.request().url().split('/').pop());
    beurt = beurt.then(() => new Promise((k) => setTimeout(k, 100)));
    return beurt.then(() => r.continue());
  });
  await p.goto(s.url);
  // Eerst de startwaas laten verdwijnen; diens timer mag de waas van onze sprong niet weghalen.
  await p.waitForFunction(
    () => window.__md?.M.rest && document.querySelector('#waas').classList.contains('weg'),
    null,
    { timeout: 90000, polling: 20 },
  );
  traag = true;
  const ver = await p.evaluate(
    ([x, z]) => __md.M.rest.filter((q) => __md.M.verVan(q, x, z) < 260).map((q) => q[1] + '.bin'),
    [x, -noord],
  );
  await p.evaluate(() => document.querySelector('#loop').click());
  await p.evaluate(
    ([x, y]) => {
      const { M } = __md;
      // hetzelfde als een plek op de kaart kiezen
      __md.spring({ x, y, k: 0 });
      const begin = performance.now();
      window.__sprong = new Promise((klaar) => {
        const kijk = () => {
          const w = document.querySelector('#waas');
          if (Math.hypot(__md.S.x - x, __md.S.z + y) < 60 && w.classList.contains('weg'))
            klaar({
              er: M.staatEr(x, -y),
              ms: Math.round(performance.now() - begin),
              over: M.rest.length,
              buiten: !!M.buiten && !!M.U.uFoto.value,
              compleet: !!M.compleet,
            });
          else setTimeout(kijk, 10);
        };
        kijk();
      });
    },
    [x, noord],
  );
  const toen = await p.evaluate(() => __sprong);
  await p.evaluate(() => __frame(8));
  await p.screenshot({ path: path.join(WERK, `sprong_${naam}.jpg`), type: 'jpeg', quality: 88, timeout: 60000 });
  console.log(naam, JSON.stringify(toen), 'nodig', ver.join(' '), '| volgorde', volg.join(' '));
  assert.ok(toen.er, 'de waas gaat weg voordat het stuk er is');
  if (buiten) assert.ok(toen.buiten && !toen.compleet, 'het land buiten het dorp komt niet eerst');
  else {
    assert.ok(ver.length > 0 && toen.over > 0, 'deze proef springt niet ver genoeg');
    // alleen wat al onderweg was mag ervoor
    assert.ok(
      Math.max(...ver.map((n) => volg.indexOf(n))) < 3 + Math.ceil(ver.length / 3) * 3,
      'dat stuk komt te laat',
    );
  }
  // daarna laadt alles gewoon af, en twee sprongen vlak na elkaar laten de waas niet hangen
  await p.waitForFunction(() => __md.M.compleet, null, { timeout: 60000, polling: 100 });
  assert.equal(await p.evaluate(() => __md.M.rest.length + __md.M.wachters.length), 0);
  const los = await p.evaluate(async () => {
    const { x, z } = __md.S;
    __md.spring({ x: x + 60, y: -z, k: 0 });
    __md.spring({ x, y: -z, k: 0 });
    await new Promise((r) => setTimeout(r, 700));
    return document.querySelector('#waas').className;
  });
  assert.equal(los, 'weg', 'de waas blijft hangen');
  await c.close();
}
await Promise.all([proef('dorp', 300, 200), proef('land', -1700, 700, true)]);
assert.deepEqual(fouten, []);
await b.close();
s.stop();
console.log('goed');
