import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
try {
  const pagina = await browser.newPage();
  const fouten = [];
  pagina.on('pageerror', (e) => fouten.push(e.message));
  pagina.setDefaultTimeout(120000);
  await pagina.goto('http://127.0.0.1:8081/dev/');
  await pagina.waitForSelector('fieldset:enabled');
  for (const naam of [
    'Sportwagen',
    'Trekker klein',
    'Trekker groot',
    'Helikopter',
    'F-35',
    'Chinook',
    'Fiets',
    'Vrij vliegen',
    'Lopen',
  ]) {
    await pagina.getByRole('button', { name: naam, exact: true }).click();
    await pagina.waitForFunction((n) => document.querySelector('output').textContent.startsWith(n), naam);
    const tekst = await pagina.locator('output').textContent();
    assert.match(tekst, /[1-9]\d* driehoeken/);
    console.log(tekst);
  }
  assert.deepEqual(fouten, []);
} finally {
  await browser.close();
}
