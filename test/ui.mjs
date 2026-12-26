// Loopt de site door zoals een bezoeker: startscherm, lopen, kaart, menu. Beelden komen in werk/ui_*.png.
//   npm test              laptop
//   MOB=1 npm test        telefoon      MAP=pad/naar/map  test een uitgepakte map in plaats van public/
import path from 'path';
import assert from 'node:assert/strict';
import { browser, luister, server, WERK } from './gereedschap.mjs';

const mob = !!process.env.MOB;
const s = await server(process.env.MAP ? path.resolve(process.env.MAP) : undefined);
const b = await browser();
const c = await b.newContext(
  mob
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
    : { viewport: { width: 1200, height: 675 } },
);
const p = await c.newPage();
let fouten = 0;
p.on('pageerror', () => fouten++);
luister(p);
// de tekenlus zelf doorstappen, anders is de processor alleen maar aan het tekenen
await p.addInitScript(() => {
  window.requestAnimationFrame = (f) => {
    window.__f = f;
    return 1;
  };
  window.__frame = (n = 1) => {
    for (let i = 0; i < n; i++) window.__f?.(performance.now() + i * 16);
  };
  // volledig scherm en draaien nabootsen: alleen bijhouden dat de site erom vraagt
  window.__liggend = [];
  Element.prototype.requestFullscreen = async () => window.__liggend.push('vol');
  if (window.ScreenOrientation) ScreenOrientation.prototype.lock = async (s) => window.__liggend.push(s);
  try {
    localStorage.setItem('md_kw', '"laag"');
    localStorage.setItem('md_geluid', 'false');
  } catch {}
});
const foto = (n) => p.screenshot({ path: path.join(WERK, `ui_${mob ? 'mob_' : ''}${n}.png`), timeout: 120000 });
// wacht tot de beelden af zijn, anders loopt op een trage computer de schermafdruk vast
const stap = (n) =>
  p.evaluate((n) => {
    __frame(n);
    __md.M.R.getContext().finish();
  }, n);
const druk = (toets) => p.keyboard.press(toets);
const focus = async (s) => assert.ok(await p.locator(s + ':focus-visible').count(), 'Geen zichtbare focus op ' + s);
const plek = () => p.evaluate(() => [__md.S.x, __md.S.z]);
await p.goto(s.url + (process.env.HASH || ''));
await foto(0);
await p.waitForFunction(() => window.__md, null, { timeout: 120000, polling: 200 });
await p.evaluate(() => __md.M.maat(innerWidth, innerHeight, 1));
await stap(3);
await p.waitForTimeout(1300);
await stap(2);
await foto(1);
if (mob) await p.tap('#loop');
else {
  await druk('Tab');
  await focus('#loop');
  for (const k of [
    '#b_auto',
    '#b_trekker',
    '#b_heli',
    '#b_f35',
    '#b_race',
    '#b_ringen',
    '#b_chinook',
    '#b_voetbal',
    '#b_rond',
    '#b_film',
    '#b_samen',
    '#plekstart',
  ]) {
    await druk('Tab');
    await focus(k);
  }
  await druk('Enter');
  await focus('#kies');
  await druk('Escape');
  await focus('#plekstart');
  for (let i = 0; i < 12; i++) await druk('Shift+Tab');
  await focus('#loop');
  await druk('Enter');
  assert.equal(await p.evaluate(() => !!document.pointerLockElement), false);
}
await p.waitForTimeout(500);
await stap(3);
await p.waitForTimeout(700);
await stap(2);
await p.waitForTimeout(500);
await foto(2);
// op de telefoon: vragen om liggend, en anders om te draaien
const draai = () => p.isVisible('#draai');
assert.deepEqual(await p.evaluate(() => window.__liggend), mob ? ['vol', 'landscape'] : []);
assert.equal(await draai(), mob, 'De draaiaanwijzing hoort alleen op een staande telefoon');
if (mob) {
  await foto('draaien');
  await p.setViewportSize({ width: 844, height: 390 });
  assert.equal(await draai(), false, 'Liggend hoort er geen draaiaanwijzing te zijn');
  await p.setViewportSize({ width: 390, height: 844 });
  assert.equal(await draai(), true);
  await p.tap('#draai button');
  assert.equal(await draai(), false, 'De draaiaanwijzing gaat niet weg');
}
assert.equal(await p.getAttribute('#k_geluid', 'aria-pressed'), 'false');
if (mob) await p.tap('#k_geluid');
else await druk('g');
assert.equal(await p.getAttribute('#k_geluid', 'aria-pressed'), 'true');
if (!mob) {
  await p.keyboard.down('KeyW');
  // Op een traag apparaat geen slow motion: een tel lopen is even ver met 4 als met 10 beelden per seconde.
  const tel = (ms) =>
    p.evaluate((ms) => {
      let t = performance.now() + 5000;
      __f(t); // na een lange onderbreking springt er niets vooruit
      const { S } = __md,
        van = [S.x, S.z];
      for (let i = 0; i < 1000 / ms; i++) __f((t += ms));
      __md.M.R.getContext().finish();
      return Math.hypot(S.x - van[0], S.z - van[1]);
    }, ms);
  for (const ms of [250, 100]) {
    const ver = await tel(ms);
    assert.ok(ver > 1.8 && ver < 2.8, `In een tel ${ver.toFixed(2)} m gelopen met beelden van ${ms} ms`);
  }
  await p.keyboard.up('KeyW');
  const a = await plek();
  await p.keyboard.down('KeyW');
  for (let i = 0; i < 14; i++) {
    await p.waitForTimeout(40);
    await p.evaluate(() => {
      __frame(1);
      __md.M.R.getContext().finish();
    });
  }
  const e = await plek();
  const d = Math.hypot(e[0] - a[0], e[1] - a[1]);
  console.log('gelopen', d.toFixed(2), 'm');
  if (d < 0.2) fouten++;
  // Open de kaart midden in een stap en laat de looptoets pas daarna los.
  await druk('m');
  await focus('#kies');
  const tijd = await p.evaluate(() => __md.M.tijd);
  await stap(2);
  assert.equal(await p.evaluate(() => __md.M.tijd), tijd);
  assert.deepEqual(await plek(), e);
  await p.keyboard.up('KeyW');
} else {
  // Tik met een tweede vinger op de kaartknop terwijl de duim de joystick vasthoudt.
  const cd = await c.newCDPSession(p);
  const raak = (type, ...touchPoints) => cd.send('Input.dispatchTouchEvent', { type, touchPoints });
  // Rennen: de duim voorbij de rand van de joystick. Snelheid na een seconde, los van de tekenlus.
  const vaart = () =>
    p.evaluate(() => {
      const { S } = __md,
        van = [S.x, S.z];
      let v = 0;
      for (let i = 0; i < 60; i++) {
        S.tik(1 / 60);
        v = Math.max(v, S.snelheid);
        [S.x, S.z] = van;
      }
      return v;
    });
  const rent = () => p.locator('#joy.ren').count();
  await raak('touchStart', { id: 0, x: 120, y: 650 });
  await raak('touchMove', { id: 0, x: 120, y: 580 });
  assert.ok(Math.abs((await vaart()) - 2.35) < 0.1, 'Binnen de ring hoor je te lopen');
  assert.equal(await rent(), 0);
  await raak('touchMove', { id: 0, x: 120, y: 555 });
  assert.ok((await vaart()) > 5, 'Voorbij de ring hoor je te rennen');
  assert.equal(await rent(), 1);
  await foto('rennen');
  await raak('touchMove', { id: 0, x: 120, y: 575 }); // iets terug: nog steeds rennen
  assert.equal(await rent(), 1);
  await raak('touchMove', { id: 0, x: 120, y: 590 });
  assert.equal(await rent(), 0);
  await raak('touchMove', { id: 0, x: 120, y: 555 });
  await raak('touchEnd');
  assert.deepEqual(await p.evaluate(() => [__md.S.joy, __md.S.ren]), [[0, 0], false]);
  assert.equal(await rent(), 0);
  const knop = await p.locator('#k_kaart').boundingBox(),
    duim = { id: 0, x: 80, y: 555 },
    vinger = { id: 1, x: knop.x + knop.width / 2, y: knop.y + knop.height / 2 };
  await raak('touchStart', { ...duim, y: 630 });
  await raak('touchMove', duim);
  assert.equal(await p.evaluate(() => __md.S.joy[1]), -1);
  await raak('touchStart', duim, vinger);
  await raak('touchEnd', vinger);
  assert.ok(await p.isVisible('#kaart'));
  assert.deepEqual(await p.evaluate(() => __md.S.joy), [0, 0]);
  await raak('touchEnd');
  await cd.detach();
}
await p.waitForTimeout(500);
await foto(3);
if (mob) {
  await p.setViewportSize({ width: 667, height: 375 });
  const kaart = await p.locator('.kaartvlak').boundingBox();
  assert.ok(kaart.width < 667 && kaart.height >= 370, 'Kaart en borden staan niet naast elkaar');
  await foto('liggend');
  await p.tap('#plekken li:first-child button');
  await stap(1);
  await p.tap('#k_menu');
} else {
  const breedte = async () => (await p.locator('#blad').boundingBox()).width;
  const voor = await breedte();
  await druk('=');
  assert.ok((await breedte()) > voor);
  await druk('-');
  await druk('Tab');
  await focus('#kaart .dicht');
  for (const k of ['#r_loop', '#r_vlieg', '#plekken li:first-child button']) {
    await druk('Tab');
    await focus(k);
  }
  assert.equal(await p.locator('#spelden button.op').count(), 1);
  await druk('m');
  await stap(1);
  assert.equal(await p.evaluate(() => __md.S.snelheid), 0);
  await druk('Tab');
  await focus('#k_samen');
  await druk('Tab');
  await focus('#k_kaart');
  await druk('Enter');
  await druk('Shift+ArrowLeft');
  assert.match(await p.textContent('#kaartplek'), /1 m west/);
  await druk('Home');
  await druk('ArrowLeft');
  const doel = await p.evaluate(() => {
    const { M, S } = __md,
      stip = document.querySelector('#kies');
    return S.vrij(M.I.rand[0] + parseFloat(stip.style.left), parseFloat(stip.style.top) - M.I.rand[3]);
  });
  await druk('Enter');
  await focus('#k_kaart');
  await p.waitForFunction(([x, z]) => Math.hypot(__md.S.x - x, __md.S.z - z) < 0.01, doel, {
    polling: 50,
    timeout: 3000,
  });
  for (let i = 0; i < 3; i++) await druk('Tab');
  await focus('#k_menu');
  await druk('Enter');
  await focus('#menu .dicht');
  await druk('Tab');
  await focus('#kwal input:checked');
  await druk('Tab');
  await focus('#jaar input:checked');
  await druk('Tab');
  await focus('#weer input:checked');
  await druk('Tab');
  await focus('#taal input:checked');
  await druk('Tab');
  await focus('#gevoel');
  const gevoel = await p.inputValue('#gevoel');
  await druk('ArrowRight');
  assert.notEqual(await p.inputValue('#gevoel'), gevoel);
}
await p.waitForTimeout(300);
await foto(4);
if (mob) {
  await p.setViewportSize({ width: 390, height: 844 });
  await foto('staand');
  await p.tap('#menu .dicht');
  // de balenwagen met je duim: aankoppelen, en dan komen de knoppen om te laden en te kiepen erbij
  await p.waitForFunction(() => __md.BK.klaar, null, { timeout: 120000, polling: 200 });
  await p.tap('#k_trekker');
  await p.waitForFunction(() => __md.R.v, null, { timeout: 60000, polling: 100 });
  await stap(2);
  assert.equal(await p.isVisible('#d_laad'), false);
  await p.tap('#d_kar');
  await stap(3);
  for (const [maat, breedte, hoogte] of [
    ['staand', 390, 844],
    ['liggend', 667, 375],
  ]) {
    await p.setViewportSize({ width: breedte, height: hoogte });
    await stap(2);
    // niets valt over iets anders heen
    const vak = {};
    for (const k of ['#d_kar', '#d_hand', '#d_los', '#d_laad', '#meter', '#rijhulp']) {
      const v = await p.locator(k).boundingBox();
      if (!v) assert.equal(k, '#rijhulp', k + ' is niet te zien');
      else {
        assert.ok(v.x >= 0 && v.x + v.width <= breedte && v.y + v.height <= hoogte, `${k} valt buiten beeld (${maat})`);
        for (const [l, w] of Object.entries(vak))
          assert.ok(
            v.x >= w.x + w.width || w.x >= v.x + v.width || v.y >= w.y + w.height || w.y >= v.y + v.height,
            `${k} valt over ${l} heen (${maat})`,
          );
        vak[k] = v;
      }
    }
    await foto('balen_' + maat);
  }
} else {
  await druk('Escape');
  await focus('#k_menu');
}
assert.equal(await p.locator('dialog[open]').count(), 0);
await c.close();

// ---- beeldkwaliteit: wie nog niets koos begint op de computer op de hoogste stand, de telefoon niet ----
{
  const c2 = await b.newContext(
    mob
      ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
      : { viewport: { width: 1200, height: 675 } },
  );
  let q;
  const begin = async (keuze, terug) => {
    // steeds een verse pagina: weggaan terwijl het dorp nog binnenkomt duurt op de testmachine soms te lang
    await q?.close();
    q = await c2.newPage();
    q.on('pageerror', () => fouten++);
    await q.addInitScript(
      ([k, terug]) => {
        window.requestAnimationFrame = () => 1; // alleen de start, niet tekenen
        if (!terug) localStorage.clear();
        if (k) localStorage.setItem('md_kw', JSON.stringify(k));
      },
      [keuze, terug],
    );
    await q.goto(s.url);
    await q.waitForFunction(() => window.__md, null, { timeout: 120000, polling: 200 });
    return q.evaluate(() => __md.M.stand);
  };
  // zeventig beelden van zoveel milliseconden aan de meter voeren
  const traag = (ms, aantal = 70) =>
    q.evaluate(
      ([ms, aantal]) => {
        const { meet, M } = __md,
          nu = performance.now() + 60000;
        meet.t.length = 0;
        meet.wacht = 0;
        for (let i = 0; i < aantal; i++) meet.voeg(ms, nu);
        return M.stand;
      },
      [ms, aantal],
    );
  if (mob) assert.equal(await begin(), 'laag', 'De telefoon hoort op licht te beginnen');
  else {
    assert.equal(await begin(), 'ultra', 'Een nieuwe speler op de computer hoort op zeer hoog te beginnen');
    assert.equal(await q.isChecked('#kwal input[value=auto]'), true);
    assert.equal(await traag(16), 'ultra', 'Een snelle computer blijft op zeer hoog');
    assert.equal(await traag(28), 'hoog', 'Een iets te trage computer gaat een stap terug');
    assert.equal(await begin(), 'ultra');
    assert.equal(await traag(60), 'midden', 'Een trage computer gaat terug naar normaal');
    // een echt trage laptop: twee seconden kijken, en dan meteen genoeg eraf
    assert.equal(await begin(), 'ultra');
    assert.equal(await traag(300, 8), 'laag', 'Een hele trage computer gaat meteen naar licht');
    assert.equal(await begin(), 'ultra');
    assert.equal(await traag(100, 21), 'midden', 'Een trage computer wacht te lang met terugschakelen');
    // ook onder vijf beelden per seconde gaat hij verder omlaag
    assert.equal(await traag(300, 6), 'midden');
    assert.ok(await q.evaluate(() => __md.M.B.schaal < 0.5), 'de resolutie gaat niet omlaag');
    assert.equal(await traag(300, 6), 'laag');
    assert.equal(await begin(null, true), 'laag', 'Een volgend bezoek begint weer te zwaar');
    assert.equal(await q.isChecked('#kwal input[value=auto]'), true);
    assert.equal(await begin('midden'), 'midden', 'Een eigen keuze blijft staan');
    assert.equal(await begin('auto'), 'midden', 'Wie zelf Automatisch koos begint als vanouds');
    assert.equal(await begin('ultra'), 'ultra');
    assert.equal(await traag(60), 'ultra', 'Een vaste keuze verandert niet vanzelf');
  }
  await c2.close();
}
await b.close();
s.stop();
console.log(fouten ? `MISLUKT: ${fouten} fout(en)` : 'goed');
process.exitCode = fouten ? 1 : 0;
