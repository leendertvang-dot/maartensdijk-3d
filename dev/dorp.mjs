import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const pagina = await browser.newPage({ viewport: { width: 640, height: 440 } });
  const fouten = [];
  pagina.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('favicon')) fouten.push(m.text().slice(0, 200));
  });

  pagina.on('response', (r) => {
    if (r.status() >= 400) console.log(r.url());
  });
  pagina.on('pageerror', (e) => fouten.push(e.message));
  pagina.setDefaultTimeout(120000);
  await pagina.route('**/favicon.ico', (route) => route.fulfill({ status: 204 }));
  await pagina.goto('http://127.0.0.1:' + (process.env.DEV_POORT || 8081) + '/dev/?kwaliteit=laag');
  await pagina.waitForSelector('fieldset:enabled');
  for (const naam of [
    'Sportwagen',
    'Maaier',
    'Hark',
    'Balenpers',
    'Kipper',
    'Trekker klein',
    'Trekker groot',
    'Helikopter',
    'F-35',
    'Chinook',
    'Fiets',
    'Vrij vliegen',
    'Lopen',
  ]) {
    await pagina.getByRole('button', { name: naam, exact: true }).dispatchEvent('click');
    await pagina.waitForFunction((n) => document.querySelector('output').textContent.startsWith(n), naam);
    if (await pagina.locator('#speel').isVisible()) {
      await pagina.locator('#speel').dispatchEvent('click');
      await pagina.evaluate(
        () => new Promise((klaar) => requestAnimationFrame(() => requestAnimationFrame(() => klaar()))),
      );
    }
    const tekst = await pagina.locator('output').textContent();
    assert.match(tekst, /[1-9]\d* driehoeken/);
    console.log(tekst);
  }
  assert.deepEqual(fouten, []);
} finally {
  await browser.close();
}
