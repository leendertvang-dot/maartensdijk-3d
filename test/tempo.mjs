// De snelheidsregeling van de auto: rustig optrekken, stoppen, tikken, parkeren, bochten en krappe straten.
//   node test/tempo.mjs              rekent eerst, en rijdt dan als bezoeker; beelden komen in werk/tempo_*.png
//   MOB=1 node test/tempo.mjs        als telefoon, met een duim op het pedaal en een op de joystick
//   BEELD=0 node test/tempo.mjs      alleen rekenen, een paar tellen
import path from 'path';
import assert from 'node:assert/strict';
import { browser, luister, server, WERK } from './gereedschap.mjs';
import { auto, stuur, vast, wegen } from './coureur.mjs';
import { SPORT } from '../src/auto.js';
import { Race } from '../src/race.js';
import { BANEN } from '../src/racebaan.js';
import { Tempo, STANDEN } from '../src/tempo.js';

const { MOB, BEELD } = process.env,
  KMU = 3.6,
  DT = 1 / 60,
  klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  tussen = (waarde, a, b, wat) => assert.ok(waarde >= a && waarde <= b, `${wat}: ${waarde.toFixed(2)}`);

/** een auto op een lege vlakte; gras maakt de grond stroef, muur zegt waar iets staat */
function vlakte({ stand = 'dorp', gras = false, muur = () => false } = {}) {
  const a = auto({ schans: () => 0 });
  Object.assign(a, { wat: SPORT, vlot: 0 });
  a.M = { vast: muur, hinder: () => null, bodem: () => (gras ? 4 : 1), schans: () => 0 };
  a.neerzetten(0, 0, 0);
  return { a, T: new Tempo({ stand }) };
}
/** zoveel tellen met deze pedalen; geeft de snelheid in km/u */
function rij({ a, T }, tellen, pedalen = {}, zolang = () => true) {
  let t = 0;
  for (; t < tellen - 1e-9 && zolang(a); t += DT) {
    Object.assign(a.in, { gas: 0, rem: 0, stuur: 0, hand: 0, turbo: 0 }, pedalen);
    T.stuur(a.in, a, DT);
    a.tik(DT);
    a.hoogst = Math.max(a.hoogst || 0, a.v * KMU);
  }
  a.duur = t;
  return a.v * KMU;
}
/** een korte tik op een toets */
const tik = (r, kant) => {
  rij(r, 0.1, kant > 0 ? { gas: 1 } : { rem: 1 });
  r.T.tik(kant, r.a.v);
};

// ---- optrekken en stoppen ----
for (const gras of [false, true]) {
  const waar = gras ? 'in het gras' : 'op de weg';
  let r = vlakte({ gras });
  tussen(rij(r, 1, { gas: 1 }), 3, 9, `Na een tel vol gas ${waar}`);
  tussen(rij(r, 1, { gas: 1 }), 10, 17, `Na twee tellen vol gas ${waar}`);
  tussen(rij(r, 6, { gas: 1 }), 29.5, 30.1, `De doelsnelheid ${waar}`);
  assert.ok(r.a.hoogst < 30.2, `Hij schiet door tot ${r.a.hoogst.toFixed(1)} km/u`);
  // loslaten: elke keer in evenveel meters stil
  const van = r.a.z;
  rij(r, 9, {}, (a) => a.v > 0);
  tussen(van - r.a.z, 11, 17, `De remweg van 30 km/u ${waar}`);
  assert.equal(r.a.v, 0, 'Hij staat niet echt stil');

  r = vlakte({ gras, stand: 'stap' });
  tussen(rij(r, 5, { gas: 1 }), 7.8, 8.1, `Stapvoets ${waar}`);
  const hier = r.a.z;
  rij(r, 5, {}, (a) => a.v > 0);
  tussen(hier - r.a.z, 0.8, 2.2, `De remweg stapvoets ${waar}`);
}
// een kwart, half en driekwart pedaal: onderin fijn te regelen
const pedaal = [0.25, 0.5, 0.75, 1].map((gas) => rij(vlakte(), 14, { gas }));
tussen(pedaal[0], 2, 6, 'Een kwart pedaal');
tussen(pedaal[1], 8, 14, 'Een half pedaal');
tussen(pedaal[2], 17, 23, 'Driekwart pedaal');
console.log('doelsnelheid bij een kwart, half, driekwart en vol pedaal:', pedaal.map((v) => v.toFixed(0)).join(', '));

// zelf remmen gaat altijd voor
{
  const r = vlakte();
  rij(r, 8, { gas: 1 });
  const van = r.a.z;
  rij(r, 4, { rem: 1 }, (a) => a.v > 0.4);
  tussen(van - r.a.z, 2, 6, 'De remweg met je voet op de rem');
  // blijf je remmen, dan rijd je rustig achteruit
  tussen(rij(r, 4, { rem: 1 }), -10.1, -9.5, 'Achteruit');
  rij(r, 4, {}, (a) => a.v < 0);
  assert.equal(r.a.v, 0, 'Achteruit loslaten: hij stopt niet');
}
// ---- een klein stukje: tikken, en even gas ----
for (const stand of ['stap', 'dorp']) {
  let r = vlakte({ stand });
  const ver = () => -r.a.z;
  tik(r, 1);
  rij(r, 4);
  tussen(ver(), 0.4, 0.7, `${stand}: een tik`);
  assert.equal(r.a.v, 0, 'Na een tik staat hij niet stil');
  tik(r, 1);
  rij(r, 0.1);
  tik(r, 1);
  rij(r, 4);
  tussen(ver(), 1.3, 1.9, `${stand}: daarna twee tikken, samen een meter`);
  // en terug
  const hier = ver();
  tik(r, -1);
  rij(r, 4);
  tussen(hier - ver(), 0.4, 0.7, `${stand}: een tik achteruit`);
  assert.equal(r.a.v, 0, 'Na een tik achteruit staat hij niet stil');
  // een tik de andere kant op houdt hem tegen
  tik(r, 1);
  rij(r, 0.4);
  tik(r, -1);
  assert.equal(r.T.duw, 0);
  // wie rijdt en een paar keer remt, wil stilstaan en niet achteruit
  r = vlakte({ stand });
  rij(r, 1.5, { gas: 1 });
  for (let i = 0; i < 4; i++) {
    tik(r, -1);
    rij(r, 0.1);
  }
  const daar = ver();
  rij(r, 4);
  tussen(ver() - daar, -0.02, 1.5, `${stand}: remmen met tikken`);
  // onder het rijden doet een tik niets bijzonders: hij rolt uit
  r = vlakte({ stand: 'dorp' });
  rij(r, 4, { gas: 1 });
  tik(r, 1);
  rij(r, 9);
  assert.equal(r.a.v, 0, 'Hij blijft rijden na een tik');
  // de klacht: ruim een tel gas en hij schoot twintig meter door
  for (const [tel, meest] of [
    [0.3, 0.6],
    [0.5, 1],
    [0.8, 2],
    [1.2, 3.6],
  ]) {
    r = vlakte({ stand });
    rij(r, tel, { gas: 1 });
    rij(r, 6);
    tussen(ver(), 0.05, meest, `${stand}: ${tel} tel gas`);
    assert.equal(r.a.v, 0);
  }
}
{
  const m = vlakte({ muur: (x, z) => z < -2.6 });
  for (let i = 0; i < 4; i++) tik(m, 1);
  rij(m, 12);
  assert.equal(m.T.duw, 0, 'Hij blijft tegen een muur duwen');
}
// ---- standen ----
{
  const T = new Tempo();
  assert.equal(T.stand, 'dorp', 'Zonder keuze begin je niet rustig');
  assert.equal(T.max, 30);
  assert.ok(T.kies(1) && T.stand === 'vrij' && !T.kies(1), 'Na vrij komt niets');
  assert.ok(T.kies(1, true) && T.stand === 'stap', 'Rond kiezen begint weer vooraan');
  for (const s of ['stap', 'dorp']) {
    T.stand = s;
    for (let i = 0; i < 20; i++) T.pas(1);
    assert.equal(T.max, STANDEN[s].hoogst);
    for (let i = 0; i < 20; i++) T.pas(-1);
    assert.equal(T.max, STANDEN[s].laagst);
  }
  // wat er bewaard was komt terug, en onzin niet
  const oud = new Tempo(JSON.parse(JSON.stringify(T.bewaar())));
  assert.deepEqual([oud.stand, oud.max], ['dorp', 15]);
  for (const raar of [null, 5, 'x', {}, { stand: 'raket', grens: { dorp: 9000, stap: 'a' } }])
    assert.ok(new Tempo(raar).max <= 50, 'Een rare instelling breekt de regeling');
  // vrij is precies hoe de auto altijd al reed, met turbo
  const vrij = vlakte({ stand: 'vrij' }),
    los = vlakte({ stand: 'vrij' });
  rij(vrij, 6, { gas: 1, turbo: 1 });
  los.T.stuur = () => {};
  rij(los, 6, { gas: 1, turbo: 1 });
  assert.equal(vrij.a.v, los.a.v, 'Vrij rijden is veranderd');
  let vroeg = 0;
  const r = vlakte();
  r.T.opTurbo = () => vroeg++;
  rij(r, 3, { gas: 1, turbo: 1 });
  assert.ok(vroeg === 1 && !r.a.turboAan, 'De turbo hoort alleen bij vrij');
}
// ---- op een traag apparaat net zo hard ----
for (const beeld of [1 / 60, 1 / 10, 1 / 4]) {
  const { a, T } = vlakte();
  for (let t = 0; t < 7; t += beeld) {
    Object.assign(a.in, { gas: 1, rem: 0, hand: 0, turbo: 0 });
    T.stuur(a.in, a, beeld);
    a.tik(beeld);
  }
  tussen(a.v * KMU, 29, 30.2, `Met ${Math.round(1 / beeld)} beelden per tel`);
}
// ---- parkeren: met de neus tot vlak voor een muur, zonder klap ----
for (const stand of ['stap', 'dorp']) {
  const r = vlakte({ stand, muur: (x, z) => z < -20 });
  let klap = 0;
  r.a.opStoot = (k) => (klap = Math.max(klap, k));
  rij(r, 14, { gas: 1 });
  assert.ok(klap < 0.12, `${stand}: met een klap van ${klap.toFixed(2)} tegen de muur`);
  tussen(20 + r.a.z, 2, 2.7, `${stand}: de afstand tot de muur`);
}
// ---- het echte dorp: het gas ingedrukt houden en alleen sturen, door bochten en krappe straten ----
function ronde(n, stand, toetsen) {
  const race = new Race({ klaar() {}, duw() {}, terug() {} }, vast),
    a = auto(race),
    p = race.begin(n, wegen, 0),
    T = new Tempo({ stand }),
    log = { stoot: 0, klap: 0, ver: 0 };
  Object.assign(a, { wat: SPORT, vlot: 0 });
  a.M.schans = () => 0;
  a.neerzetten(p.x, p.z, p.kijk);
  a.opStoot = (k) => {
    log.stoot++;
    log.klap = Math.max(log.klap, k);
  };
  let s = 0,
    t = 0;
  for (; t < (stand === 'stap' ? 150 : 200) && race.aan; t += DT) {
    const rijdt = race.fase === 'race';
    if (rijdt) stuur(a, race);
    // met toetsen is het stuur links, rechts of recht
    const wil = !rijdt ? 0 : !toetsen ? a.in.stuur : Math.abs(a.in.stuur) < 0.12 ? 0 : Math.sign(a.in.stuur);
    s += klem(wil - s, -DT * 5, DT * 5);
    Object.assign(a.in, { gas: rijdt ? 1 : 0, rem: 0, hand: 0, turbo: 0, stuur: s });
    T.stuur(a.in, a, DT);
    a.stap(DT);
    race.tik(DT, { x: a.x, z: a.z, kijk: a.kijk, v: a.v, gas: a.in.gas, hoog: 0 });
    log.ver += Math.abs(a.v) * DT;
  }
  return log;
}
for (const stand of ['stap', 'dorp'])
  for (const toetsen of [true, false]) {
    const u = BANEN.flatMap((b, n) => (b.a27 ? [] : [ronde(n, stand, toetsen)])),
      km = u.reduce((s, q) => s + q.ver, 0) / 1000,
      stoot = u.reduce((s, q) => s + q.stoot, 0),
      klap = Math.max(...u.map((q) => q.klap));
    console.log(
      `${stand}, ${toetsen ? 'toetsen' : 'joystick'}: ${km.toFixed(1)} km door het dorp zonder te remmen, ` +
        `${stoot} keer iets geraakt, hardste tik ${klap.toFixed(2)}`,
    );
    assert.ok(km > (stand === 'stap' ? 1 : 4), 'Hij komt niet vooruit');
    assert.ok(klap < (stand === 'stap' ? 0.2 : 0.5), 'Een te harde klap');
    assert.ok(stoot / km < (toetsen ? 4 : 2), 'Hij rijdt overal tegenaan');
  }
if (BEELD === '0') {
  console.log('goed');
  process.exit();
}

// ---- als bezoeker ----
const s = await server(),
  b = await browser(),
  c = await b.newContext(
    MOB
      ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }
      : { viewport: { width: 1100, height: 619 } },
  ),
  p = await c.newPage();
let fouten = 0;
p.on('pageerror', () => fouten++);
luister(p);
await p.addInitScript(() => {
  let rij = [],
    nu = 0;
  window.requestAnimationFrame = (f) => rij.push(f);
  window.__frame = (n = 1) => {
    for (let i = 0; i < n; i++) {
      nu = Math.max(nu + 33, performance.now());
      const l = rij;
      rij = [];
      for (const f of l) f(nu);
      window.__md?.M.R.getContext().finish();
    }
  };
  localStorage.setItem('md_progressie', JSON.stringify({ voertuigen: ['auto'] }));
  localStorage.setItem('md_kw', '"laag"');
  localStorage.setItem('md_leven', 'false');
});
const foto = (n) => p.screenshot({ path: path.join(WERK, `tempo_${MOB ? 'mob_' : ''}${n}.png`) }),
  stap = async (n) => {
    for (let i = 0; i < n; i += 4) await p.evaluate((n) => __frame(n), Math.min(4, n - i));
  },
  wacht = (f) => p.waitForFunction(f, null, { timeout: 90000, polling: 100 }),
  // alleen de beweging, zonder te tekenen
  reken = (tellen) =>
    p.evaluate((tellen) => {
      for (let t = 0; t < tellen; t += 1 / 30) if (__md.R.v) __md.R.tik(1 / 30);
      __md.M.belVers = true;
    }, tellen),
  kmu = () => p.evaluate(() => __md.R.v.v * 3.6),
  /** terug naar het begin van het langste rechte stuk weg */
  recht = () =>
    p.evaluate(() => {
      const { R } = __md,
        L = [];
      for (const w of R.wegen)
        if (w.s === 0 && w.h > 2)
          for (let i = 1; i < w.P.length; i++) {
            const [[ax, az], [bx, bz]] = [w.P[i - 1], w.P[i]],
              l = Math.hypot(bx - ax, bz - az),
              k = Math.atan2(ax - bx, az - bz);
            let vrij = 0;
            while (vrij < l && R.v.past(ax - Math.sin(k) * vrij, az - Math.cos(k) * vrij, k)) vrij += 1;
            L.push([vrij, ax, az, k]);
          }
      L.sort((a, b) => b[0] - a[0]);
      const [ver, x, z, k] = L[0];
      R.v.neerzetten(x - Math.sin(k) * 2, z - Math.cos(k) * 2, k);
      __md.TS.T.los();
      return ver;
    });
await p.goto(s.url);
await wacht(() => window.__md?.R.vloot.auto && __md.V.klaar);
await p.evaluate(() => __md.M.maat(innerWidth, innerHeight, 1));
await stap(2);
await (MOB ? p.tap('#b_auto') : p.click('#b_auto'));
await wacht(() => __md.R.v);
await stap(3);
const bord = () =>
  p.evaluate(() => ['.bord', '.naam', 'small'].map((q) => document.querySelector('#t_stand ' + q).textContent.trim()));
assert.deepEqual((await bord()).slice(0, 2), ['30', 'Dorp'], 'Je begint niet in de stand Dorp');
assert.ok(!(await p.isVisible('#m_turbovak')), 'De turbo hoort niet bij Dorp');
console.log('recht stuk weg van', (await recht()).toFixed(0), 'm');
await stap(4);
await foto('dorp');

if (MOB) {
  const cd = await c.newCDPSession(p),
    vinger = (type, ...l) => cd.send('Input.dispatchTouchEvent', { type, touchPoints: l }),
    vak = (q) => p.locator(q).boundingBox(),
    gas = await vak('#p_gas'),
    rem = await vak('#p_rem'),
    op = (r, f, id) => ({ x: r.x + r.width / 2, y: r.y + r.height * (1 - f), id });
  await vinger('touchStart', op(gas, 0.5, 1));
  await reken(4);
  tussen(await kmu(), 8, 15, 'Half pedaal');
  await vinger('touchMove', op(gas, 0.97, 1));
  await reken(4.5);
  tussen(await kmu(), 28, 30.2, 'Vol pedaal');
  await stap(2);
  await foto('gas');
  // de duim links stuurt, ook als hij naar achteren zakt: het gas blijft
  await vinger('touchStart', op(gas, 0.97, 1), { x: 170, y: 220, id: 2 });
  await vinger('touchMove', op(gas, 0.97, 1), { x: 164, y: 262, id: 2 });
  await reken(0.3);
  assert.ok(await p.evaluate(() => __md.R.v.in.rem === 0 && __md.R.v.v > 6), 'De joystick remt terwijl je gas geeft');
  await vinger('touchEnd');
  await recht();
  // remmen, en blijven remmen is achteruit
  await vinger('touchStart', op(rem, 0.97, 3));
  await reken(4);
  tussen(await kmu(), -10.2, -8, 'De rem bij stilstand rijdt niet achteruit');
  await vinger('touchEnd');
  await reken(3);
  tussen(await kmu(), -0.01, 0.01, 'Achteruit loslaten');
  // een andere stand kiezen terwijl je andere duim stuurt
  const t = await vak('#t_stand');
  await vinger('touchStart', { x: 170, y: 200, id: 4 });
  await vinger('touchStart', { x: 170, y: 200, id: 4 }, op(t, 0.5, 5));
  await vinger('touchEnd', { x: 170, y: 200, id: 4 });
  await vinger('touchEnd');
  await stap(1);
  assert.equal((await bord())[1], 'Vrij', 'Het bord luistert niet terwijl je stuurt');
  assert.ok(await p.isVisible('#d_turbo'), 'De turbo ontbreekt in Vrij');
  await foto('vrij');
  await p.tap('#t_stand');
  await p.tap('#t_plus');
  await stap(1);
  assert.deepEqual((await bord()).slice(0, 2), ['9', 'Stapvoets']);
  await foto('stap');
  // staand past alles ook
  await p.evaluate(() => document.fullscreenElement && document.exitFullscreen());
  await wacht(() => !document.fullscreenElement);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => document.querySelector('#draai button').click());
  await stap(3);
  await foto('staand');
} else {
  await p.keyboard.down('KeyW');
  await reken(7);
  tussen(await kmu(), 29, 30.2, 'W vasthouden');
  await stap(1);
  await p.waitForTimeout(300); // lang ingedrukt is geen tik
  await p.keyboard.up('KeyW');
  await reken(5);
  assert.equal(await kmu(), 0, 'Na loslaten staat hij niet stil');
  await recht();
  // in een keer in de pagina: op een drukke computer zit er anders te veel tijd tussen indrukken en loslaten
  const tikje = (code, n = 1) =>
    p.evaluate(
      ([code, n]) => {
        const key = code.slice(-1).toLowerCase();
        for (let i = 0; i < n; i++)
          for (const soort of ['keydown', 'keyup'])
            document.activeElement.dispatchEvent(
              new KeyboardEvent(soort, { code, key, bubbles: true, cancelable: true }),
            );
      },
      [code, n],
    );
  const plek = () => p.evaluate(() => [__md.R.v.x, __md.R.v.z]),
    van = await plek();
  await tikje('KeyW', 2);
  await reken(5);
  const [x, z] = await plek();
  tussen(Math.hypot(x - van[0], z - van[1]), 0.8, 1.2, 'Twee keer tikken is een meter');
  assert.equal(await kmu(), 0, 'Na tikken staat hij niet stil');
  await stap(4);
  await foto('tik');
  await tikje('KeyS');
  await reken(4);
  const [x2, z2] = await plek();
  tussen(Math.hypot(x - x2, z - z2), 0.4, 0.6, 'Een tik terug');
  // vlotter, rustiger en een andere doelsnelheid
  await recht();
  await p.keyboard.press('KeyE');
  assert.equal((await bord())[1], 'Vrij');
  await p.keyboard.down('KeyW');
  await reken(2.5);
  assert.ok((await kmu()) > 35, 'Vrij rijden trekt niet op');
  await p.keyboard.press('KeyQ');
  await p.keyboard.press('KeyQ');
  await reken(6);
  tussen(await kmu(), 7.5, 8.2, 'Van vrij naar stapvoets');
  await p.waitForTimeout(300);
  await p.keyboard.up('KeyW');
  await p.keyboard.press('Equal');
  await stap(1);
  assert.deepEqual((await bord()).slice(0, 2), ['9', 'Stapvoets']);
  await foto('stap');
  // tijdens een race rijdt iedereen vrij, en daarna staat alles weer zoals het stond
  const race = await p.evaluate(() => {
    const { TS, R } = __md;
    TS.zet(false);
    const uit = [R.tempo, document.querySelector('#m_tempo').hidden, document.querySelector('#m_turbovak').hidden];
    TS.zet(true);
    return [...uit, R.tempo === TS.T, document.querySelector('#m_tempo').hidden];
  });
  assert.deepEqual(race, [null, true, false, true, false]);
  assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('md_tempo'))), {
    stand: 'stap',
    grens: { stap: 9, dorp: 30 },
  });
}
await b.close();
s.stop();
assert.equal(fouten, 0, 'Er waren fouten in de browser');
console.log('goed');
