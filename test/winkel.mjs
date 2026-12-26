// Als nieuwe speler vanaf het startscherm sparen, annuleren, kopen en opnieuw beginnen.
import assert from 'node:assert/strict';
import { browser, server } from './gereedschap.mjs';

const s = await server(),
  b = await browser();
try {
  for (const mobiel of [false, true]) {
    const p = await b.newPage(
      mobiel
        ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
        : { viewport: { width: 1000, height: 700 } },
    );
    p.setDefaultTimeout(120000);
    const fouten = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.addInitScript((mobiel) => {
      // Net als in ui.mjs de afmetingen zelf kiezen, ook na een verzoek om volledig scherm.
      Element.prototype.requestFullscreen = async () => {};
      if (window.ScreenOrientation) ScreenOrientation.prototype.lock = async () => {};
      let rij = [],
        tijd = 0;
      window.requestAnimationFrame = (f) => rij.push(f);
      window.stap = () => {
        tijd = Math.max(performance.now(), tijd + 250);
        const vorige = rij;
        rij = [];
        for (const f of vorige) f(tijd);
      };
      localStorage.setItem('md_kw', '"laag"');
      localStorage.setItem('md_geluid', 'false');
      if (mobiel) localStorage.setItem('md_taal', '"en"');
    }, mobiel);
    const klik = (sel) => (mobiel ? p.tap(sel) : p.click(sel));
    const wacht = () => p.waitForFunction(() => window.__md, null, { polling: 100, timeout: 120000 });
    const lees = () => p.evaluate(() => JSON.parse(localStorage.getItem('md_progressie')));
    await p.goto(s.url);
    await wacht();
    await klik('#b_auto');
    assert.ok(await p.isVisible('#shop'));
    assert.equal(await p.locator('#shoplijst button:enabled').count(), 0);
    assert.match(await p.textContent('#shopbericht'), mobiel ? /€180 more/ : /€180 nodig/);
    await klik('#shop .dicht');
    if (mobiel) await p.locator('#loop').evaluate((b) => b.scrollIntoView({ block: 'center' }));
    if (mobiel) await klik('#loop');
    else await p.press('#loop', 'Enter');
    await p.waitForTimeout(500);
    assert.ok(await p.evaluate(() => !__md.S.fiets && !__md.R.v));
    // De echte looplus op een kort vrij stukje weg. Kaartsprongen tellen niet mee.
    await p.evaluate(() => {
      const { S, M } = __md,
        teken = M.teken;
      M.teken = () => {};
      S.zet(-20, 6, Math.PI / 2);
      stap();
      for (let i = 0; i < 120; i++) {
        S.zet(-20, 6, Math.PI / 2);
        S.t.v = S.t.snel = 1;
        stap();
      }
      S.stop();
      M.teken = teken;
      M.R.getContext().finish();
    });
    assert.equal((await lees()).geld, 40);
    if (mobiel) {
      await p.setViewportSize({ width: 667, height: 375 });
      await klik('#k_fiets');
    } else await p.keyboard.press('f');
    const fiets = '[data-voertuig="fiets"]';
    assert.ok(await p.isVisible('#shop'));
    assert.equal(await p.textContent('#shopgeld'), mobiel ? 'Balance: €40' : 'Saldo: €40');
    assert.ok(
      await p.evaluate(() => {
        const d = document.querySelector('#shop');
        return d.scrollWidth === d.clientWidth && d.offsetWidth <= innerWidth && d.offsetHeight <= innerHeight;
      }),
    );
    await klik(fiets);
    assert.ok(await p.isVisible('#shopvraag'));
    assert.equal((await lees()).geld, 40);
    if (mobiel) await klik('#shopnee');
    else await p.keyboard.press('Escape');
    assert.ok(await p.isVisible('#shoplijst'));
    assert.equal((await lees()).geld, 40);
    await klik(fiets);
    await klik('#shopja');
    assert.equal((await lees()).geld, 0);
    assert.deepEqual((await lees()).voertuigen, ['fiets']);
    assert.equal(await p.isDisabled(fiets), true);
    await klik('#shop .dicht');
    if (mobiel) await p.setViewportSize({ width: 390, height: 844 });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await wacht();
    if (mobiel) await klik('#loop');
    else await p.press('#loop', 'Enter');
    await p.waitForTimeout(500);
    await klik('#k_fiets');
    assert.equal(await p.evaluate(() => __md.S.fiets), true);
    await klik('#k_fiets');
    await klik('#k_menu');
    await klik('#shopknop');
    assert.match(await p.textContent(fiets), mobiel ? /Owned/ : /In bezit/);
    assert.equal((await lees()).geld, 0);
    if (!mobiel) {
      // De afleverbeweging zelf wordt in balen.mjs getest. Volg hier de teller via het erf tot aan de kassa.
      await klik('#shop .dicht');
      await klik('#k_trekker');
      await p.waitForFunction(() => __md.R.v?.soort === 'trekker' && __md.BK.klaar, null, {
        polling: 100,
      });
      await p.evaluate(() => {
        const { BK, M } = __md,
          teken = M.teken;
        M.teken = () => {};
        stap();

        BK.B.gebracht += 8;
        for (let i = 0; i < 10; i++) stap();
        M.teken = teken;
      });
      assert.equal((await lees()).geld, 250);
      assert.equal((await lees()).stand.balen, 8);
      await p.keyboard.press('Shift+g');
      assert.ok(await p.isVisible('#shop'));
      await klik('[data-voertuig="auto"]');
      await klik('#shopja');
      assert.equal((await lees()).geld, 70);
      assert.deepEqual((await lees()).voertuigen, ['fiets', 'auto']);
    }
    assert.deepEqual(fouten, []);
    await p.close();
    console.log(mobiel ? 'Telefoon: goed' : 'Computer: goed');
  }
} finally {
  await b.close();
  s.stop();
}
