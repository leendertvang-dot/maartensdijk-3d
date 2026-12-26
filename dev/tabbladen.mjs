import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
try {
  const context = await browser.newContext();
  context.setDefaultTimeout(5000);
  await context.route('http://localhost/**', (r) => {
    const pad = new URL(r.request().url()).pathname;
    if (pad === '/') return r.fulfill({ path: 'dev/index.html' });
    if (pad === '/werkplaats.js')
      return r.fulfill({
        contentType: 'text/javascript',
        body: "import {verbeterpunten} from './punten.js'; document.querySelector('fieldset').disabled=false;verbeterpunten(()=>({x:1,y:2,z:3,kijk:0,hoogte:0}),()=>{},[-5,-5,5,5])",
      });
    if (pad === '/punten.js') return r.fulfill({ path: 'dev/punten.js', contentType: 'text/javascript' });
    return r.fulfill({ status: 204 });
  });
  const a = await context.newPage(),
    b = await context.newPage();
  await Promise.all([a, b].map((p) => p.goto('http://localhost/')));
  await a.click('#openkaart');
  await b.fill('#notitie', 'Boom');
  await b.click('#markeer');
  await a.waitForSelector('#dorp button');
  await a.click('#sluitkaart');
  await Promise.all(
    [a, b].map(async (p, i) => {
      await p.fill('#notitie', 'Punt ' + i);
      await p.click('#markeer');
    }),
  );
  for (const p of [a, b]) await p.waitForFunction(() => document.querySelectorAll('#punten div').length === 3);
  await b.getByRole('button', { name: 'Verwijder Boom' }).click();
  await a.waitForFunction(() => document.querySelectorAll('#punten div').length === 2);
  await a.reload();
  assert.deepEqual((await a.locator('#punten button:first-child').allTextContents()).sort(), ['Punt 0', 'Punt 1']);
  console.log('Twee tabbladen geslaagd');
} finally {
  await browser.close();
}
