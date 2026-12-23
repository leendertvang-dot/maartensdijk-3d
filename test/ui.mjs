// Loopt de site door zoals een bezoeker: startscherm, lopen, kaart, menu. Beelden komen in werk/ui_*.png.
//   npm test              laptop
//   MOB=1 npm test        telefoon      MAP=pad/naar/map  test een uitgepakte map in plaats van public/
import path from 'path';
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
  try {
    localStorage.setItem('md_kw', '"laag"');
  } catch {}
});
const foto = (n) => p.screenshot({ path: path.join(WERK, `ui_${mob ? 'mob_' : ''}${n}.png`) });
const stap = (n) => p.evaluate((n) => __frame(n), n);
await p.goto(s.url + (process.env.HASH || ''));
await foto(0);
await p.waitForFunction(() => window.__md, null, { timeout: 120000, polling: 200 });
await p.evaluate(() => __md.M.maat(innerWidth, innerHeight, 1));
await stap(3);
await p.waitForTimeout(1300);
await stap(2);
await foto(1);
await p.click('#loop');
await p.waitForTimeout(500);
await stap(3);
await p.waitForTimeout(700);
await stap(2);
await p.waitForTimeout(500);
await foto(2);
if (!mob) {
  const plek = () => p.evaluate(() => [__md.S.x, __md.S.z]);
  const a = await plek();
  await p.keyboard.down('KeyW');
  for (let i = 0; i < 14; i++) {
    await p.waitForTimeout(40);
    await p.evaluate(() => {
      __frame(1);
      __md.M.R.getContext().finish();
    });
  }
  await p.keyboard.up('KeyW');
  const e = await plek();
  const d = Math.hypot(e[0] - a[0], e[1] - a[1]);
  console.log('gelopen', d.toFixed(2), 'm');
  if (d < 0.2) fouten++;
}
await p.evaluate(() => document.querySelector('#k_kaart').click());
await p.waitForTimeout(500);
await foto(3);
await p.evaluate(() => {
  document.querySelector('#kaart').close();
  document.querySelector('#k_menu').click();
});
await p.waitForTimeout(300);
await foto(4);
await b.close();
s.stop();
console.log(fouten ? `MISLUKT: ${fouten} fout(en)` : 'goed');
process.exitCode = fouten ? 1 : 0;
