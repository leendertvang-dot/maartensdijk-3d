// Springt uit de Chinook als bezoeker: te laag, springen, sturen, remmen, landen, en de Chinook die zelf landt.
//   node test/parachute.mjs            laptop, beelden in werk/parachute_*.jpg
//   MOB=1 node test/parachute.mjs      telefoon      BEELD=0  zonder beelden
import fs from 'fs';
import path from 'path';
import assert from 'node:assert/strict';
import { browser, luister, server, WERK } from './gereedschap.mjs';

const mob = !!process.env.MOB,
  metBeeld = process.env.BEELD !== '0';
const s = await server(),
  b = await browser(),
  p = await (
    await b.newContext(
      mob
        ? { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }
        : { viewport: { width: 1200, height: 675 } },
    )
  ).newPage();
const fouten = [];
p.on('pageerror', (e) => fouten.push(e.message));
luister(p);
await p.addInitScript(
  ([kw]) => {
    window.requestAnimationFrame = (f) => {
      window.__f = f;
      return 1;
    };
    // eigen klok; blind = wel rekenen, niet tekenen
    window.__stap = (n, blind, ms = 1000 / 60) => {
      const { M } = window.__md,
        teken = M.teken;
      if (blind) M.teken = () => {};
      window.__t ??= performance.now() + 1e4;
      for (let i = 0; i < n; i++) window.__f?.((window.__t += ms));
      M.teken = teken;
    };
    try {
      localStorage.setItem('md_progressie', JSON.stringify({ voertuigen: ['chinook'] }));
      localStorage.setItem('md_kw', JSON.stringify(kw));
      localStorage.setItem('md_geluid', 'false');
    } catch {}
  },
  [process.env.K || (mob ? 'laag' : 'midden')],
);
const stap = (n, blind = true) => p.evaluate(([n, b]) => __stap(n, b), [n, blind]),
  lees = () =>
    p.evaluate(() => {
      const { R, S } = __md,
        v = R.v;
      return {
        soort: v?.soort ?? null,
        fase: v?.fase,
        x: v?.x ?? S.x,
        z: v?.z ?? S.z,
        y: v?.pos.y,
        vy: v?.v.y,
        vlak: v && Math.hypot(v.v.x, v.v.z),
        kijk: v?.kijk ?? S.kijk,
        landing: v?.landing,
        boven: v?.boven,
      };
    }),
  /** doorspelen tot iets waar is, hooguit zoveel tellen */
  tot = async (wat, max) => {
    const t = await p.evaluate(
      ([wat, max]) => {
        const klaar = new Function('R', 'v', 'return ' + wat);
        let t = 0;
        for (; t < max && !klaar(__md.R, __md.R.v); t += 1 / 60) __stap(1, true);
        return t;
      },
      [wat, max],
    );
    assert.ok(t < max, `Na ${max} tellen nog niet: ${wat}`);
    return t;
  },
  toets = (k, aan) => p.evaluate(([k, a]) => (__md.S.t[k] = a), [k, aan ? 1 : 0]),
  spring = () => (mob ? p.tap('#d_spring') : p.keyboard.press('o')),
  /** eerst zakt de laadklep van de Chinook, dan pas ben je eruit */
  klepOpen = async () => {
    const t = await p.evaluate(() => {
      const { v } = __md.R;
      let t = 0;
      for (; t < 3 && v.klepStand < 0.79; t += 1 / 60) __stap(1, true);
      return t;
    });
    assert.ok(t > 0.8 && t < 2, `De laadklep deed er ${t.toFixed(2)} tellen over`);
  },
  eruit = async () => {
    for (let i = 0; i < 10 && (await lees()).soort !== 'parachute'; i++) await stap(1);
  },
  melding = () => p.textContent('#melding'),
  /** de Chinook op een plek in de lucht hangen */
  hang = (x, y, hoog, kijk = 0, vaart = 0) =>
    p.evaluate(
      ([x, y, hoog, kijk, vaart]) => {
        const { v } = __md.R;
        v.pos.set(x, hoog, -y);
        v.kijk = kijk;
        v.v.set(-Math.sin(kijk) * vaart, 0, -Math.cos(kijk) * vaart);
        Object.assign(v, { staat: false, toeren: 1, sprong: true, landt: null });
      },
      [x, y, hoog, kijk, vaart],
    ),
  beeld = async (n, scherm) => {
    if (!metBeeld) return;
    await p.evaluate(() => {
      __md.M.belVers = true;
      __md.M.B.leeg = true;
    });
    await stap(14, false);
    const [jpg, tri, calls] = await p.evaluate(() => {
      __stap(1, false);
      const { render } = __md.M.R.info;
      return [document.querySelector('canvas').toDataURL('image/jpeg', 0.93), render.triangles, render.calls];
    });
    const naam = path.join(WERK, `parachute_${mob ? 'mob_' : ''}${n}`);
    fs.writeFileSync(naam + '.jpg', Buffer.from(jpg.split(',')[1], 'base64'));
    if (scherm) await p.screenshot({ path: naam + '.png', timeout: 120000 });
    console.log('beeld', n, tri, 'driehoeken', calls, 'opdrachten');
  };

await p.goto(s.url + (process.env.HASH || ''));
await p.waitForFunction(() => window.__md?.R.vloot.parachute, null, { timeout: 180000, polling: 200 });
await p.evaluate(() => __md.M.maat(innerWidth, innerHeight, 1));
await stap(3);
if (mob) await p.tap('#loop');
else await p.press('#loop', 'Enter'); // met de muis komt er na een tel een uitleg over de melding heen
await p.waitForTimeout(400); // de site zet je na een korte waas neer
await stap(3);
if (!mob) {
  await spring();
  assert.match(await melding(), /Stap in met K/, 'Lopend springen hoort uitleg te geven');
}

// ---- instappen, en te laag of voorbij het land gaat het niet door ----
if (mob) await p.tap('#k_chinook');
else await p.keyboard.press('k');
await p.waitForFunction(() => __md.R.v, null, { timeout: 60000, polling: 100 });
await stap(5);
assert.equal(await p.isVisible('#d_spring'), mob, 'De springknop hoort er alleen op de telefoon te zijn');
await spring();
assert.match(await melding(), /Stijg eerst op/);
assert.equal((await lees()).soort, 'chinook');
await hang(-300, 2400, 300);
await stap(5);
await spring();
assert.match(await melding(), /Hier houdt het land op/);
assert.equal((await lees()).soort, 'chinook');

// ---- springen met vaart, terwijl spatie van het stijgen nog is ingedrukt ----
await hang(-420, -160, 380, 1.2, 40);
await stap(10);
await beeld('chinook', true);
await spring();
assert.equal((await lees()).soort, 'chinook', 'Je springt voor de laadklep open is');
await spring(); // nog eens drukken doet niets
assert.doesNotMatch(await melding(), /Stap in met K/);
await klepOpen();
if (!mob) await toets('op', 1);
await beeld('klep');
await eruit();
await stap(3);
let q = await lees();
assert.deepEqual([q.soort, q.fase], ['parachute', 'val'], 'Springen lukt niet');
assert.equal(await p.isVisible('#d_op'), false, 'Omhoog en omlaag horen niet bij de parachute');
await stap(40);
assert.equal((await lees()).fase, 'val', 'Het doek gaat open met de knop die je nog vasthield');
await toets('op', 0);
await beeld('uit', true);
if (mob) await p.tap('#k_chinook');
else await p.keyboard.press('k');
assert.match(await melding(), /Land eerst/, 'In de lucht kun je niet overstappen');
await stap(170);
q = await lees();
console.log('vrije val', JSON.stringify(q));
assert.ok(q.vy < -26 && q.vy > -60, 'Verkeerde valsnelheid ' + q.vy);
await beeld('val');
if (mob) await p.tap('#k_camera');
else await p.keyboard.press('c');
await beeld('val_ogen');

// ---- doek open ----
if (mob) await p.tap('#d_spring');
else await p.keyboard.down('Space');
await stap(45);
await p.keyboard.up('Space');
assert.equal((await lees()).fase, 'open', 'Het doek gaat niet open');
await p.evaluate(() => __md.R.camera(0));
await beeld('open');
await tot("v.fase === 'zweef'", 4);
await stap(120);
q = await lees();
console.log('onder het doek', JSON.stringify(q));
assert.ok(q.vy < -3.5 && q.vy > -6, 'Verkeerde daalsnelheid ' + q.vy);
assert.ok(q.vlak > 7 && q.vlak < 11, 'Verkeerde vaart ' + q.vlak);
assert.equal(await p.isVisible('#d_spring'), false, 'De springknop hoort weg te zijn');
await beeld('zweef', true);
await toets('l', 1);
await stap(60);
assert.ok((await lees()).kijk > q.kijk + 0.4, 'Naar links sturen lukt niet');
await beeld('bocht');
await toets('l', 0);
const namen = new Set();
for (let i = 0; i < 5; i++) {
  if (mob) await p.tap('#k_camera');
  else await p.keyboard.press('c');
  await stap(20);
  namen.add(await melding());
  await beeld('camera' + i);
}
assert.equal(namen.size, 5, 'Er zijn minder dan vijf camerastanden: ' + [...namen].join(', '));

// ---- boven een weiland zakken, op tijd remmen en zacht landen ----
const naarPlek = (x, y, hoog, kijk) =>
  p.evaluate(
    ([x, y, hoog, kijk]) => {
      const { v } = __md.R;
      v.pos.set(x, hoog, -y);
      v.kijk = kijk;
      v.sprong = true;
    },
    [x, y, hoog, kijk],
  );
const [wx, wy] = await p.evaluate(() => {
  // een open plek: geen dak, boom of hindernis binnen 45 meter
  const { M } = __md;
  for (let x = -1200; x < 500; x += 20)
    for (let z = -240; z < 800; z += 20) {
      let vrij = true;
      for (let a = -45; a <= 45 && vrij; a += 5)
        for (let c = -45; c <= 45 && vrij; c += 5) vrij = M.hoogte(x + a, z + c) < 0.5 && !M.vast(x + a, z + c);
      if (vrij) return [x, -z];
    }
  return [];
});
await naarPlek(wx, wy, 14, 0);
await tot('v.boven < 5', 8);
await toets('a', 1);
await tot('v.staat', 6);
q = await lees();
assert.equal(q.landing, 'zacht', 'Remmen geeft geen zachte landing');
assert.match(await melding(), /Zacht geland/);
await toets('a', 0);
await stap(40);
await beeld('geland');
await tot('!v', 5);
const jij = await lees();
assert.ok(Math.hypot(jij.x - q.x, jij.z - q.z) < 1, 'Je loopt niet verder waar je landde');
await stap(10);

// ---- de Chinook vloog intussen rond en landt nu zelf ----
const c = await p.evaluate(() => {
  const { chinook: c } = __md.R.vloot;
  return { staat: c.staat, landt: !!c.landt, motor: c.motor };
});
assert.deepEqual(c, { staat: false, landt: true, motor: true }, 'De Chinook hoort zelf te gaan landen');
console.log('Chinook geland na', (await tot('R.vloot.chinook.staat && !R.vloot.chinook.motor', 200)).toFixed(0), 's');
await stap(240);
assert.equal(await p.evaluate(() => __md.R.vloot.chinook.klepStand), 1, 'Geparkeerd hoort de laadklep open te staan');

// ---- niets doen: hij gaat vanzelf open. En weer instappen lukt ook als de Chinook nog vliegt ----
const nogeens = async (x, y, hoog, kijk, vaart) => {
  if (!(await lees()).soort) {
    if (mob) await p.tap('#k_chinook');
    else await p.keyboard.press('k');
    await p.waitForFunction(() => __md.R.v?.soort === 'chinook', null, { timeout: 60000, polling: 100 });
    assert.ok(await p.evaluate(() => __md.R.v.staat), 'Instappen hoort op de grond');
    await stap(150); // de laadklep gaat eerst dicht
    assert.equal(await p.evaluate(() => __md.R.v.klepStand), 0, 'De laadklep gaat niet dicht');
  }
  await hang(x, y, hoog, kijk, vaart);
  await stap(2);
  await spring();
  await klepOpen();
  await eruit();
  assert.equal((await lees()).soort, 'parachute');
};
await nogeens(wx, wy, 440, 0, 0);
await tot('v.staat', 200);
q = await lees();
assert.equal(q.landing, 'gewoon', 'Zonder iets te doen hoor je heel beneden te komen');
await tot('!v', 5);

// ---- een dak: je glijdt eraf. Een muur: je zakt erlangs. De rand van het land: de wind houdt je binnen ----
await nogeens(wx, wy, 70, 0, 0);
await tot("v.fase === 'zweef'", 20);
const dak = await p.evaluate(() => {
  const { M } = __md;
  let top = [0];
  for (let x = -900; x < 300; x += 3)
    for (let z = -200; z < 700; z += 3) {
      const h = M.dakhoogte(x, z);
      if (h > top[0]) top = [h, x, -z];
    }
  return top;
});
await naarPlek(dak[1], dak[2], dak[0] + 3, 0.4);
await tot('v.staat', 60);
await tot('!v', 5);
assert.equal(
  await p.evaluate(() => __md.S.raak(__md.S.x, __md.S.z)),
  false,
  'Na een landing op een dak zit je in een muur',
);
await p.waitForFunction(() => __md.M.compleet, null, { timeout: 90000, polling: 200 });
const [x0, y0, x1, y1] = await p.evaluate(() => __md.M.land);
for (const [x, y, kijk] of [
  [x0 + 40, (y0 + y1) / 2, Math.PI / 2],
  [x1 - 40, (y0 + y1) / 2, -Math.PI / 2],
  [(x0 + x1) / 2, y0 + 40, Math.PI],
  [(x0 + x1) / 2, y1 - 40, 0],
]) {
  // in het noorden ligt niet overal land: schuif dan naar het midden tot je er wel boven hangt
  const [lx, ly] = await p.evaluate(
    ([x, y, mx, my]) => {
      while (!__md.M.opLand(x, -y, 40)) {
        x += Math.sign(mx - x) * Math.min(20, Math.abs(mx - x));
        y += Math.sign(my - y) * Math.min(20, Math.abs(my - y));
        if (x === mx && y === my) break;
      }
      return [x, y];
    },
    [x, y, (x0 + x1) / 2, (y0 + y1) / 2],
  );
  await nogeens(lx, ly, 300, kijk, 50);
  await toets('v', 1);
  await tot('!v', 200);
  await toets('v', 0);
  q = await lees();
  assert.ok(q.x > x0 + 5 && q.x < x1 - 5 && -q.z > y0 + 5 && -q.z < y1 - 5, 'Voorbij het land geland');
  assert.equal(
    await p.evaluate(() => __md.S.raak(__md.S.x, __md.S.z)),
    false,
    `Vast aan de rand bij ${q.x.toFixed(0)},${(-q.z).toFixed(0)}`,
  );
}

// ---- traag apparaat: beelden van een kwart tel geven hetzelfde ----
const traag = await p.evaluate(() => {
  const { parachute: v } = __md.R.vloot,
    { M } = __md,
    { dakhoogte, ophoging } = M,
    rij = (dt, tellen) => {
      v.spring(-400, 400, 300, v.v.clone().set(0, 0, -30), 0);
      const uit = [];
      for (let t = 0; t < tellen - 1e-9; t += dt) {
        if (Math.abs(t - 5) < 1e-6) {
          uit.push(400 - v.pos.y);
          v.trek();
        }
        v.tik(dt);
      }
      uit.push(400 - v.pos.y);
      return uit;
    };
  Object.assign(M, { dakhoogte: () => 0, ophoging: () => 0 });
  const uit = [1 / 64, 0.25].map((dt) => rij(dt, 14));
  Object.assign(M, { dakhoogte, ophoging });
  v.toon(false);
  return uit;
});
console.log('traag apparaat', JSON.stringify(traag));
for (const i of [0, 1])
  assert.ok(Math.abs(traag[1][i] - traag[0][i]) < traag[0][i] * 0.05, 'Valt anders op een traag apparaat');
assert.deepEqual(fouten, []);
console.log('goed');
await b.close();
s.stop();
