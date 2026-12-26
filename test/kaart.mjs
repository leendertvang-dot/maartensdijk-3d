// De grote kaart: openen, het muiswiel, slepen, knijpen, een speld en een tik om ergens heen te gaan.
import assert from 'node:assert/strict';
import { browser, server } from './gereedschap.mjs';

const s = await server(),
  b = await browser(),
  p = await (await b.newContext({ viewport: { width: 900, height: 600 } })).newPage(),
  fouten = [];
p.on('pageerror', (e) => fouten.push(e.message));
await p.addInitScript(() => {
  window.requestAnimationFrame = () => 0;
  localStorage.setItem('md_kw', '"laag"');
  localStorage.setItem('md_geluid', 'false');
});
await p.goto(s.url + '#-300,-430,90');
await p.waitForFunction(() => window.__md?.M.G?.P, null, { timeout: 80000, polling: 100 });

/** hoe de kaart ligt: schuif x, schuif y en schaal */
const ligt = () =>
  p.evaluate(() =>
    document
      .querySelector('#blad')
      .style.transform.match(/-?[\d.]+/g)
      .map(Number),
  );
const open = () => p.evaluate(() => document.querySelector('#kaart').open);
const plek = () => p.evaluate(() => [__md.S.x, -__md.S.z]);
// de sprong zelf komt even later, achter een waas
const gesprongen = (van) =>
  p.waitForFunction(([x, y]) => Math.hypot(__md.S.x - x, -__md.S.z - y) > 1, van, { polling: 50, timeout: 5000 });
const toon = async () => {
  await p.evaluate(() => document.querySelector('#k_kaart').click());
  assert.ok(await open(), 'De kaart gaat niet open ' + fouten);
};

await toon();
const vlak = await p.locator('.kaartvlak').boundingBox(),
  mx = vlak.x + vlak.width / 2,
  my = vlak.y + vlak.height / 2;
assert.equal(
  await p.locator('#plekken li').count(),
  await p.locator('#spelden button').count(),
  'Elk bord hoort een speld te hebben',
);
assert.ok((await p.locator('#plekken li').count()) > 5);

// het muiswiel vergroot rond de muis: het punt onder de muis blijft liggen
const voor = await ligt();
await p.mouse.move(mx, my);
await p.mouse.wheel(0, -500);
await p.waitForFunction(
  (v) => +document.querySelector('#blad').style.transform.match(/scale\((.*)\)/)[1] > v,
  voor[2],
  {
    polling: 50,
  },
);
const na = await ligt(),
  onder = ([x, y, k]) => [(vlak.width / 2 - x) / k, (vlak.height / 2 - y) / k];
assert.ok(Math.hypot(...onder(na).map((q, i) => q - onder(voor)[i])) < 1, 'De kaart verspringt bij het zoomen');

// slepen schuift de kaart mee en is geen keuze
await p.mouse.down();
await p.mouse.move(mx - 60, my - 40, { steps: 4 });
await p.mouse.up();
const sleep = await ligt();
assert.ok(Math.abs(sleep[0] - na[0] + 60) < 1 && Math.abs(sleep[1] - na[1] + 40) < 1, 'Slepen klopt niet');
assert.ok(await open(), 'Slepen hoort de kaart niet te sluiten');

// twee vingers uit elkaar vergroot
await p.evaluate(
  ([x, y]) => {
    const v = document.querySelector('.kaartvlak');
    v.setPointerCapture = () => {};
    const stuur = (soort, id, dx) =>
      v.dispatchEvent(new PointerEvent(soort, { pointerId: id, clientX: x + dx, clientY: y, pointerType: 'touch' }));
    stuur('pointerdown', 11, -50);
    stuur('pointerdown', 12, 50);
    stuur('pointermove', 12, 80);
    stuur('pointerup', 11, -50);
    stuur('pointerup', 12, 80);
    delete v.setPointerCapture;
  },
  [mx, my],
);
assert.ok(Math.abs((await ligt())[2] / sleep[2] - 1.3) < 0.01, 'Knijpen klopt niet');
assert.ok(await open(), 'Knijpen hoort de kaart niet te sluiten');

// een tik brengt je naar dat punt
const [x, y, k] = await ligt(),
  rand = await p.evaluate(() => __md.M.I.rand),
  doel = [rand[0] + (vlak.width / 2 - x) / k, rand[3] - (vlak.height / 2 - y) / k];
const start = await plek();
await p.mouse.click(mx, my);
assert.ok(!(await open()), 'Een tik hoort de kaart te sluiten');
await gesprongen(start);
const hier = await plek(),
  mis = Math.hypot(hier[0] - doel[0], hier[1] - doel[1]);
// je komt naast een gebouw te staan als je op een dak tikt
assert.ok(mis < 40, `Je komt ${mis.toFixed()} m verkeerd uit`);

// een bord uit de lijst ook
await toon();
const naam = await p.locator('#plekken .wijzer span').first().textContent();
await p.locator('#plekken .wijzer').first().click();
assert.ok(!(await open()));
await gesprongen(hier);
const bord = await p.evaluate(
  (n) => [...document.querySelectorAll('#spelden button')].some((q) => q.title === n),
  naam,
);
assert.ok(bord, 'Bord ' + naam + ' heeft geen speld');

// M opent en sluit
await p.keyboard.press('m');
assert.ok(await open(), 'M opent de kaart niet');
await p.keyboard.press('m');
assert.ok(!(await open()), 'M sluit de kaart niet');
assert.deepEqual(fouten, []);
await b.close();
s.stop();
console.log('de kaart klopt; tik', mis.toFixed(1), 'm van het doel');
