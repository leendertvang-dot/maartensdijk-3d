import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

// Bedieningsproef zonder dorpsdata. Gebruik wel de echte speler, camera-lijst en trekkervormen.

const vervangers = `
import {start} from './werkplaats.js';
class Motor {
 I={rand:[-100,-60,100,60]};
 L={json:async()=>({plekken:[{naam:'A',x:10,y:2},{naam:'B',x:50,y:5}]})};
 R={info:{render:{triangles:100}}}; G={plaatjes(){}};
 async laadBasis(){} async laadRest(){} kwaliteit(){} maat(){} seizoen(){} teken(){} vast(){return false}
}
class Rit {
 R={stand:{},draai(){},schuif(){}};
 async neem(soort){return this.v={soort,toon(){}}}
 klaar(){this.v=null}
 camera(n){this.R.stand[this.v.soort]=n||'boven'}
 async wissel(){return true}
 tik(){return {}}
}
class EigenFiets {static async laad(){return new EigenFiets()} op(){} af(){} toon(){} tik(){}}
`;
const bundel = await build({
  stdin: { contents: vervangers + '\nstart(Motor,Rit,EigenFiets)', resolveDir: process.cwd() + '/dev' },
  bundle: true,
  write: false,
});
const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
try {
  const p = await b.newPage();
  const fouten = [];
  p.on('pageerror', (e) => fouten.push(e.message));
  p.setDefaultTimeout(9000);
  p.on('console', (m) => console.log(m.text()));
  p.on('pageerror', console.log);
  await p.route('http://localhost/**', (route) => {
    const pad = new URL(route.request().url()).pathname;
    if (pad === '/dev/') return route.fulfill({ path: 'dev/index.html' });
    if (pad === '/dev/werkplaats.js')
      return route.fulfill({ contentType: 'text/javascript', body: bundel.outputFiles[0].text });
    return route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>',
    });
  });
  await p.goto('http://localhost/dev/');
  for (const naam of [
    'Vrij vliegen',
    'Fiets',
    'Sportwagen',
    'Helikopter',
    'F-35',
    'Chinook',
    'Trekker klein',
    'Trekker groot',
    'Lopen',
  ]) {
    await p.getByRole('button', { name: naam, exact: true }).click();
    await p.waitForFunction((n) => document.querySelector('output').textContent.startsWith(n), naam);
    if (naam === 'Sportwagen') {
      for (const id of ['draai', 'plus', 'min', 'camera', 'rond', 'rij']) await p.click('#' + id);
      await p.waitForFunction(() => document.querySelector('output').textContent.includes('Achter de auto'));
    }
  }
  await p.fill('#notitie', 'Boom bij het kruispunt');
  await p.click('#markeer');
  await p.reload();
  await p.selectOption('#plek', '1');
  await p.waitForFunction(() => document.querySelector('output').textContent.includes('X 50.0'));
  await p.click('#openkaart');
  assert.equal(await p.locator('#dorp button').count(), 1);
  await p.click('#dorp button');
  await p.waitForFunction(() => document.querySelector('output').textContent.includes('X 10.0'));
  await p.click('#openkaart');
  await p.locator('#dorp img').click({ position: { x: 0, y: 0 } });
  await p.waitForFunction(() => document.querySelector('output').textContent.includes('X -100.0'));
  await p.click('#punten button:first-child');
  await p.waitForFunction(() => document.querySelector('output').textContent.includes('X 10.0'));
  await p.click('#punten button:last-child');
  await p.reload();
  await p.waitForSelector('fieldset:enabled');
  assert.equal(await p.locator('#punten button').count(), 0);
  assert.deepEqual(fouten, []);
  console.log('Bedieningsproef geslaagd');
} finally {
  await b.close();
}
