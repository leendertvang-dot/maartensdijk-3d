// Meerdere bezoekers in een kamer, voor samen.mjs en samenrace.mjs. De server om elkaar te vinden draait hier zelf.
import path from 'path';
import { PeerServer } from 'peer';
import { browser, luister, server, WERK } from './gereedschap.mjs';

export const mob = !!process.env.MOB,
  POORT = 9100 + (process.pid % 800),
  zoek = PeerServer({ port: POORT, host: '127.0.0.1', path: '/' }),
  s = await server(),
  b = await browser();
let aantal = 0;
export const fouten = () => aantal;
export const klaar = async () => {
  await b.close();
  s.stop();
};
export async function bezoeker(naam, telefoon) {
  const c = await b.newContext(
      telefoon
        ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }
        : { viewport: { width: 960, height: 540 } },
    ),
    p = await c.newPage();
  p.on('pageerror', () => aantal++);
  p.on('console', (m) => /THREE.WebGLProgram|INVALID_OPERATION/.test(m.text()) && aantal++);
  luister(p);
  await p.addInitScript((port) => {
    window.__samen = { host: '127.0.0.1', port, path: '/', secure: false, config: { iceServers: [] } };
    // de tekenlus zelf doorstappen
    let rij = [];
    window.requestAnimationFrame = (f) => rij.push(f);
    window.__frame = (n = 1) => {
      for (let i = 0; i < n; i++) {
        const l = rij;
        rij = [];
        for (const f of l) f(performance.now());
        const R = window.__md?.M.R;
        if (!R) continue;
        // Wachten tot het beeld klaar is. In Chrome doet finish() dat niet: zonder videokaart hopen de beelden zich dan op, en
        // staat de computer zo lang vast dat de spelers elkaar kwijtraken.
        R.setRenderTarget(null);
        R.getContext().readPixels(0, 0, 1, 1, 0x1908, 0x1401, new Uint8Array(4));
      }
    };
    localStorage.setItem('md_kw', '"laag"');
    localStorage.setItem('md_geluid', 'false');
  }, POORT);
  const q = {
    p,
    naam,
    stap: (n = 1) => p.evaluate((n) => __frame(n), n),
    // ruim: op een drukke testcomputer duurt alleen het openen van drie spellen al een minuut
    wacht: (f, a) => p.waitForFunction(f, a, { timeout: 120000, polling: 100 }),
    foto: (n) =>
      process.env.BEELD !== '0' &&
      p.screenshot({ path: path.join(WERK, `samen_${mob ? 'mob_' : ''}${n}.png`), timeout: 120000 }),
    async open(hash = '') {
      await p.goto(s.url + hash);
      await q.wacht(() => window.__md?.R.vloot.parachute && __md.V.klaar);
      await p.evaluate(() => __md.M.maat(innerWidth, innerHeight, 1));
      await q.stap(2);
    },
  };
  return q;
}
