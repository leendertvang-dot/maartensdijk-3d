// Rendert het dorp: laadt alles, houdt detailniveaus, schaduw en beeldkwaliteit bij.
import * as T from 'three';
import { Zon } from './zon.js';
import { SEIZOENEN } from './seizoen.js';
import { struiken, VAK } from './struiken.js';
import { InBeeld } from './inbeeld.js';
import { Lader, pixels } from './laad.js';
import { Wereld } from './wereld.js';
import { Groen } from './groen.js';
import { Bakens } from './bakens.js';
import { Torenklok } from './torenklok.js';
import { Dingen, lucht, water } from './dingen.js';
import { Omgeving } from './omgeving.js';
import { verhard } from './erfvloer.js';
import { padVerhard } from './klasdeur.js';
import { Buiten, HUIS, WATER, WEG } from './buiten.js';
import { Noord } from './noord.js';
import { Kubus } from './voertuig.js';
import { Beeld } from './beeld.js';
// uit: beeldpunten op het scherm (miljoen), in: aandeel dat echt berekend wordt
// kub: zijden van de spiegeling op het eigen voertuig die elk beeld worden ververst
// fijn, grof: tot hoeveel meter een blok alle details en de gewone vorm houdt; omg: aandeel van de bomen buiten het dorp
export const STAND = {
  laag: {
    uit: 1.4,
    in: 0.62,
    sch: 1024,
    gras: 0.4,
    kr: 0.7,
    ver: 460,
    fijn: 60,
    grof: 150,
    omg: 0.4,
    ao: false,
    kub: 0,
  },
  midden: {
    uit: 2.1,
    in: 0.62,
    sch: 1536,
    gras: 0.75,
    kr: 0.95,
    max: 445000, // driehoeken in beeld; daarboven gaan bomen eerder naar het lichtere model
    ver: 650,
    fijn: 90,
    grof: 210,
    omg: 0.7,
    ao: true,
    kub: 1,
  },
  hoog: { uit: 2.6, in: 0.76, sch: 2048, gras: 1, kr: 1.15, ver: 950, fijn: 140, grof: 290, omg: 1, ao: true, kub: 1 },
  ultra: { uit: 5, in: 1, sch: 3072, gras: 1, kr: 1.5, ver: 1500, fijn: 260, grof: 520, omg: 1, ao: true, kub: 2 },
};
const NABIJ = 260; // meters; wat binnen deze afstand ligt moet er staan voordat je er rondkijkt
const ZICHT = 11000; // zo ver kijk je vanuit de lucht, in meters
// beeldkleur <-> licht, zelfde kromme als lin() in glsl.js
const licht = (d) => (0.105 * Math.pow(d, 0.88)) / Math.pow(1.055 - d, 1.378),
  kleur = (l) => {
    let a = 0.001,
      b = 0.999;
    for (let i = 0; i < 22; i++) {
      const m = (a + b) / 2;
      licht(m) < l ? (a = m) : (b = m);
    }
    return (a + b) / 2;
  };

export class Motor {
  constructor(doek, basis, opt = {}) {
    this.R = new T.WebGLRenderer({
      canvas: doek,
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
      stencil: false,
      preserveDrawingBuffer: !!opt.bewaar,
    });
    this.R.autoClear = false;
    this.klein = !!opt.klein;
    this.R.sortObjects = true;
    this.R.info.autoReset = false;
    this.R.outputColorSpace = T.LinearSRGBColorSpace;
    this.B = new Beeld(this.R);
    this.L = new Lader(basis, opt.werkers || 3);
    this.sc = new T.Scene();
    this.sch = new T.Scene();
    this.sc.matrixAutoUpdate = false;
    this.voertuigen = new T.Group();
    this.sc.add(this.voertuigen);
    this.vloot = [];
    this.dag = new Zon();
    this.zon = this.dag.U.uZon.value;
    this.blik = new InBeeld();
    this.leven = []; // verkeer, snelweg, vogels: alles met een eigen bij(), dingen() of raak()
    this.schV = new T.Scene();
    this.scv = new T.OrthographicCamera(-1, 1, 1, -1, 0.5, 900);
    this.cam = new T.PerspectiveCamera(54, 1, 0.12, 2600);
    this.scm = new T.OrthographicCamera(-1, 1, 1, -1, 1, 280);
    this.tijd = 0;
    this.pr = 1;
    this.laatst = [1e9, 1e9, 9, 0];
    this.schp = null;
    const leeg = (f = T.RedFormat, v = 255) => {
      const t = new T.DataTexture(new Uint8Array(f === T.RedFormat ? 4 : 16).fill(v), 2, 2, f);
      t.needsUpdate = true;
      return t;
    };
    this.U = {
      tS: { value: leeg(T.RedFormat, 0) },
      tAO: { value: leeg() },
      tB: { value: leeg() },
      tRuis: { value: null },
      tHemel: { value: null },
      tLut: { value: null },
      tLV1: { value: null },
      tLV2: { value: null },
      tZV: { value: null },
      tRand: { value: null },
      tAuto: { value: null },
      tNabij: { value: null },
      uNabij: { value: new T.Matrix4() },
      uKaart: { value: new T.Vector4() },
      uNab: { value: new T.Vector4(1 / 2048, 1 / 1216, 0.06, 0) },
      ...this.dag.U,
      uOog: { value: new T.Vector3() },
      uNevel: { value: new T.Vector3(750, 0.5, 25) },
      uTijd: { value: 0 },
      uVer: { value: new T.Vector2(600, 950) },
      tLaag: { value: null },
      tBlad: { value: null },
      tBladN: { value: null },
      tLaagN: { value: null },
      tGrond: { value: null },
      tBord: { value: null },
      tNaam: { value: null },
      tVk: { value: null },
      tVd: { value: null },
      uVV: { value: new T.Matrix4() },
      uVs: { value: new T.Vector4() },
      uRuis: { value: 0 },
      uBel: { value: new T.Vector2(1, 1) },
      uJaar: { value: new T.Vector4() }, // het seizoen, zie seizoen.js
      uRegen: { value: 0 }, // hoe hard het regent, zie regen.js
      uVlieg: { value: new T.Vector4() },
      tVoer: { value: null },
      uVoer: { value: new T.Matrix4() },
      uVoerM: { value: new T.Vector2(1, 1) },
      uWas: { value: new T.Vector4() }, // luchtstroom onder de rotor: x, z, kracht
      uVoet: { value: new T.Vector3() },
      uVoetR: { value: new T.Vector4(1, 0, 1, 1) },
      tKubus: { value: null },
      uKubus: { value: 0 },
      tLand: { value: null },
      uLand: { value: new T.Vector4() },
      uLandM: { value: new T.Vector4() },
    };
  }
  tex(b, o = {}) {
    const t = new T.Texture(b);
    t.flipY = false;
    t.colorSpace = o.srgb ? T.SRGBColorSpace : T.NoColorSpace;
    t.wrapS = t.wrapT = o.rand ? T.ClampToEdgeWrapping : T.RepeatWrapping;
    t.generateMipmaps = o.mip !== false;
    t.minFilter = o.mip === false ? T.LinearFilter : T.LinearMipmapLinearFilter;
    t.anisotropy = o.an || 1;
    t.needsUpdate = true;
    return t;
  }
  een(d, w, h, o = {}) {
    const t = new T.DataTexture(d, w, h, o.f || T.RedFormat);
    t.unpackAlignment = 1;
    t.magFilter = o.hard ? T.NearestFilter : T.LinearFilter;
    t.minFilter = o.hard ? T.NearestFilter : T.LinearFilter;
    t.generateMipmaps = false;
    t.wrapS = t.wrapT = o.rep ? T.RepeatWrapping : T.ClampToEdgeWrapping;
    t.needsUpdate = true;
    return t;
  }
  async laadBasis(start) {
    const { L, U } = this,
      I = await L.json('dorp.json');
    this.I = I;
    const [x0, y0, x1, y1] = I.rand;
    U.uKaart.value.set(x0, y0, 1 / (x1 - x0), 1 / (y1 - y0));
    const D_ = Object.entries(I.delen)
        .map(([n, l]) => [this.verVan([0, n, l], ...start), n, l])
        .sort((a, b) => a[0] - b[0]),
      nabij = D_.filter((b) => b[0] < NABIJ);
    this.wachters = [];
    this.rest = D_.filter((b) => b[0] >= NABIJ);
    L.totaal = 29 + nabij.length;
    const T0 = L.totaal;
    L.stap = () => this.opVoortgang?.(Math.min(1, L.klaar / T0));
    const pB = nabij.map((b) => L.bin(b[1] + '.bin', b[2])),
      p = {
        k: L.beeld('lagen_k.webp'),
        h: L.beeld('lagen_h.webp'),
        n: L.beeld('lagen_n.webp'),
        lei: L.beeld('lagen_x.webp'),
        blad: L.beeld('blad.webp', this.klein),
        bladn: L.beeld('blad_n.webp', this.klein),
        bladd: L.beeld('blad_d.webp', this.klein),
        hemel: L.beeld('hemel.webp'),
        s: L.beeld('licht_s.webp'),
        ao: L.beeld('licht_ao.webp'),
        b: L.beeld('licht_b.webp'),
        lv: L.beeld('licht_v.webp'),
        lz: L.beeld('licht_z.webp'),
        rd: L.beeld('rand.webp'),
        au: L.beeld('auto.webp', this.klein),
        au2: L.beeld('auto2.webp', this.klein),
        ruis: L.beeld('ruis.webp'),
        bord: L.beeld('bord.webp'),
        naam: L.beeld('namen.webp'),
        lut: L.bin('lut.bin'),
        gr: L.bin('grond.bin'),
        bots: L.bin('bots.bin'),
        str: L.bin('straat.bin'),
        ding: L.bin('ding.bin'),
        pl: L.bin('planten.bin'),
        plj: L.json('planten.json'),
        mo: L.bin('model.bin'),
        moj: L.json('model.json'),
        wa: L.bin('water.bin'),
      };
    const ad = Math.min(8, this.R.capabilities.getMaxAnisotropy());
    this.ad = ad;
    {
      // materialen (0-31) en ramen (32-63) als stapel, tegel voor tegel naar de videokaart: kleur + holte/glas in alfa, en een richtingskaart
      const [k, h, n, lei] = await Promise.all([p.k, p.h, p.n, p.lei]),
        gl = this.R.getContext(),
        S = this.klein ? 256 : 512,
        N = 64,
        G = 512,
        c = new OffscreenCanvas(S, S),
        x = c.getContext('2d', { willReadFrequently: true });
      x.imageSmoothingQuality = 'high';
      // de leien van de Dorpskerk hebben een eigen plaatje met vier vakken: kleur, holte en de twee richtingen
      const LEI = 30;
      const tegel = (b, i, dy = 0) => {
        x.clearRect(0, 0, S, S);
        if (i === LEI) x.drawImage(lei, b === h || dy ? G : 0, b === n ? G : 0, G, G, 0, 0, S, S);
        else x.drawImage(b, (i % 8) * G, (i >> 3) * G + dy, G, G, 0, 0, S, S);
        return x.getImageData(0, 0, S, S).data;
      };
      const maak = (intern, form) => {
        const t = gl.createTexture();
        this.R.state.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
        gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(S) + 1, intern, S, S, N);
        for (const [a, b] of [
          [gl.TEXTURE_WRAP_S, gl.REPEAT],
          [gl.TEXTURE_WRAP_T, gl.REPEAT],
          [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
          [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR],
        ])
          gl.texParameteri(gl.TEXTURE_2D_ARRAY, a, b);
        const e = this.R.extensions.get('EXT_texture_filter_anisotropic');
        if (e) gl.texParameterf(gl.TEXTURE_2D_ARRAY, e.TEXTURE_MAX_ANISOTROPY_EXT, ad);
        const T_ = new T.DataArrayTexture(null, S, S, N),
          q = this.R.properties.get(T_);
        q.__webglTexture = t;
        q.__webglInit = true;
        q.__version = T_.version;
        return [t, T_];
      };
      for (const f of [gl.UNPACK_FLIP_Y_WEBGL, gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL]) gl.pixelStorei(f, false);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      const [a, A] = maak(gl.SRGB8_ALPHA8, gl.RGBA);
      for (let i = 0; i < N; i++) {
        const d = tegel(k, i),
          e = tegel(h, i);
        for (let j = 3; j < d.length; j += 4) d[j] = e[j - 3];
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, S, S, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(d.buffer));
      }
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      U.tLaag.value = A;
      const [q, Q] = maak(gl.RG8, gl.RG),
        R = new Uint8Array(S * S * 2);
      for (let i = 0; i < N; i++) {
        const d = tegel(n, i),
          e = tegel(n, i, 4096);
        for (let j = 0; j < S * S; j++) {
          R[j * 2] = d[j * 4];
          R[j * 2 + 1] = e[j * 4];
        }
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, S, S, 1, gl.RG, gl.UNSIGNED_BYTE, R);
      }
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      U.tLaagN.value = Q;
      this.R.state.reset();
      for (const b of [k, h, n, lei]) b.close?.();
    }
    {
      const r = await p.ruis,
        d = pixels(r, 0),
        n = 512,
        A = new Uint8Array(n * n * 4);
      for (let k = 0; k < 4; k++) for (let i = 0; i < n * n; i++) A[i * 4 + k] = d[k * n * n + i];
      const t = new T.DataTexture(A, n, n, T.RGBAFormat);
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.magFilter = T.LinearFilter;
      t.minFilter = T.LinearMipmapLinearFilter;
      t.generateMipmaps = true;
      t.needsUpdate = true;
      U.tRuis.value = t;
    }
    U.tBlad.value = this.tex(await p.blad, { srgb: 1, rand: 1, an: 2 });
    {
      const b = await p.bladn,
        n = b.width >> 1,
        m = b.height,
        d = pixels(b, 0),
        e = pixels(await p.bladd, 0),
        A = new Uint8Array(n * m * 4);
      for (let y = 0; y < m; y++)
        for (let x = 0; x < n; x++) {
          const i = (y * n + x) * 4,
            j = y * 2 * n + x,
            k = (y >> 1) * n + (x >> 1);
          A[i] = d[j];
          A[i + 1] = d[j + n];
          A[i + 2] = e[k];
          A[i + 3] = e[k + (n >> 1)];
        }
      const t = new T.DataTexture(A, n, m, T.RGBAFormat);
      t.magFilter = T.LinearFilter;
      t.minFilter = T.LinearMipmapLinearFilter;
      t.generateMipmaps = true;
      t.needsUpdate = true;
      U.tBladN.value = t;
    }
    U.tHemel.value = this.tex(await p.hemel);
    U.tHemel.value.wrapT = T.ClampToEdgeWrapping;
    U.tBord.value = this.tex(await p.bord, { rand: 1, an: 4 });
    U.tNaam.value = this.tex(await p.naam, { rand: 1, an: 8 });
    {
      const s = await p.s,
        a = await p.ao,
        b = await p.b;
      U.tS.value = this.een(pixels(s, 0), s.width, s.height);
      U.tAO.value = this.een(pixels(a, 0), a.width, a.height);
      U.tB.value = this.een(pixels(b, 0), b.width, b.height);
      this.S = null;
    }
    {
      const b = await p.lv,
        w = b.width >> 3,
        h = b.height / 3,
        d = pixels(b, 0),
        W = b.width;
      for (const [n, o] of [
        ['tLV1', 0],
        ['tLV2', 4],
      ]) {
        const A = new Uint8Array(w * h * 12);
        for (let l = 0; l < 3; l++)
          for (let y = 0; y < h; y++)
            for (let e = 0; e < 4; e++) {
              let i = (l * h + y) * W + (o + e) * w,
                j = (l * h + y) * w * 4 + e;
              for (let x = 0; x < w; x++, i++, j += 4) A[j] = d[i];
            }
        const t = new T.Data3DTexture(A, w, h, 3);
        t.format = T.RGBAFormat;
        t.minFilter = t.magFilter = T.LinearFilter;
        t.wrapS = t.wrapT = t.wrapR = T.ClampToEdgeWrapping;
        t.unpackAlignment = 1;
        t.needsUpdate = true;
        U[n].value = t;
      }
    }
    {
      const b = await p.lz,
        h = b.height / 5,
        t = new T.Data3DTexture(pixels(b, 0), b.width, h, 5);
      t.format = T.RedFormat;
      t.minFilter = t.magFilter = T.LinearFilter;
      t.wrapS = t.wrapT = t.wrapR = T.ClampToEdgeWrapping;
      t.unpackAlignment = 1;
      t.needsUpdate = true;
      U.tZV.value = t;
    }
    {
      const d = new Uint8Array(await p.lut),
        A = new Uint8Array(48 ** 3 * 4);
      for (let i = 0; i < 48 ** 3; i++) {
        A[i * 4] = d[i * 3];
        A[i * 4 + 1] = d[i * 3 + 1];
        A[i * 4 + 2] = d[i * 3 + 2];
        A[i * 4 + 3] = 255;
      }
      const t = new T.Data3DTexture(A, 48, 48, 48);
      t.format = T.RGBAFormat;
      t.minFilter = t.magFilter = T.LinearFilter;
      t.wrapS = t.wrapT = t.wrapR = T.ClampToEdgeWrapping;
      t.needsUpdate = true;
      U.tLut.value = t;
    }
    this.grond = new Uint8Array(await p.gr);
    verhard(this.grond, I.rand, Math.round((x1 - x0) * 2));
    padVerhard(this.grond, I.rand, Math.round((x1 - x0) * 2));
    {
      // twee beelden van vier auto's naast elkaar; in elk beeld staan de vier kanalen onder en naast elkaar
      const B = [await p.au, await p.au2],
        n = B[0].width >> 1,
        A = new Uint8Array(2 * n * n * 4);
      for (const [k, b] of B.entries()) {
        const d = pixels(b, 0);
        for (let y = 0; y < n; y++)
          for (let x = 0; x < n; x++) {
            const i = (y * 2 * n + k * n + x) * 4,
              j = y * 2 * n + x;
            A[i] = d[j];
            A[i + 1] = d[j + n];
            A[i + 2] = d[j + 2 * n * n];
            A[i + 3] = d[j + 2 * n * n + n];
          }
      }
      const t = new T.DataTexture(A, 2 * n, n, T.RGBAFormat);
      t.generateMipmaps = true;
      t.minFilter = T.LinearMipmapLinearFilter;
      t.magFilter = T.LinearFilter;
      t.anisotropy = 4;
      t.needsUpdate = true;
      U.tAuto.value = t;
    }
    {
      const b = await p.rd;
      U.tRand.value = this.een(pixels(b, 0), b.width, b.height, {});
    }
    this.KW = Math.round((x1 - x0) * 2);
    this.KH = Math.round((y1 - y0) * 2);
    U.tGrond.value = this.een(this.grond, this.KW, this.KH, { hard: 1 });
    this.bots = new Uint8Array(await p.bots);
    this.straat = new Uint8Array(await p.str);
    this.O = new Omgeving(this.sc, U, I);
    this.W = new Wereld(this.sc, U, I);
    const ding = await p.ding,
      plj = await p.plj,
      moj = await p.moj;
    this.G = new Groen(this.sc, U, await p.pl, plj, ding, I.dingen);
    this.G.soortGrond = (x, z) => {
      // zolang het land rond het dorp er niet is, telt buiten de kaart de rand, net als in de shader
      if (this.buiten && this.buitenRand(x, z)) return this.bodem(x, z);
      const [x0, y0] = this.I.rand,
        i = Math.max(0, Math.min(this.KW - 1, Math.floor((x - x0) * 2))),
        j = Math.max(0, Math.min(this.KH - 1, Math.floor((-z - y0) * 2)));
      return this.grond[j * this.KW + i];
    };
    this.D = new Dingen(this.sc, U, await p.mo, moj, this.G.lees, I.dingen);
    const lu = lucht(this.sc, U);
    this.gloed = lu.gloed;
    this.water = water(this.sc, U, await p.wa);
    for (const q of pB) for (const b of await q) this.blok(b);
    this.schaduwLijst();
    this.maakVer();
  }
  blok(b) {
    const o = this.W.voegToe(b, b.ng),
      m = new T.Mesh(o.geometry, o.userData.diep);
    m.matrixAutoUpdate = false;
    m.userData.bol = o.userData.bol;
    this.sch.add(m);
  }
  /** hoe ver een deel van het dorp van een plek af ligt, in meters */
  verVan([, , l], x, z) {
    return Math.min(...l.map((q) => Math.hypot(q[3] - x, -q[4] - z)));
  }
  /** is alles rond deze plek er al? */
  staatEr(x, z) {
    if (this.buitenRand(x, z) && !this.buitenKlaar) return false;
    return ![...(this.bezig || []), ...this.rest].some((b) => this.verVan(b, x, z) < NABIJ);
  }
  /** de rest van het dorp komt eerst hier; de belofte is klaar als deze plek er staat, of als laden niet lukt */
  eerst(x, z) {
    if (this.compleet || this.laadStuk || this.staatEr(x, z)) return Promise.resolve();
    this.hier = [x, z];
    return new Promise((klaar) => this.wachters.push({ x, z, klaar }));
  }
  seinKlaar(alles) {
    this.wachters = this.wachters.filter((w) => {
      if (!alles && !this.staatEr(w.x, w.z)) return true;
      w.klaar();
      return false;
    });
  }
  async laadRest() {
    try {
      await this.laadDelen();
    } catch (e) {
      this.laadStuk = true;
      throw e;
    } finally {
      this.seinKlaar(true);
    }
  }
  /** alles buiten het dorp: de luchtfoto met bomen, en daarop huizen, wegen en sloten; lukt dat laatste niet, dan blijft de foto */
  async laadBuiten() {
    if (this.buitenKlaar) return;
    await this.O.laad(this.L, this.G, { klein: this.klein, an: this.ad });
    this.buiten = await new Buiten(this.sc, this.U).laad(this.L, this.klein, this.ad).catch(() => null);
    this.noord = new Noord(this);
    if (this.buiten)
      this.G.wild = (i, j) => {
        const land = this.buiten.op((i + 0.5) * VAK, (j + 0.5) * VAK);
        return land
          ? struiken(land, i, j, (x, z) => this.buitenRand(x, z) && !this.vast(x, z) && this.bodem(x, z) !== 1)
          : null;
      };
    if (this.buiten) this.zetBuiten(await this.L.json('buiten_ding.json').catch(() => null));
    if (this.buiten) this.zetBuiten(await this.L.json('wijzers.json').catch(() => null));
    this.buitenKlaar = true;
    this.laatst[0] = 1e9;
    this.seinKlaar();
  }
  async laadDelen() {
    while (this.rest.length) {
      // wie ver weg springt, ziet eerst het stuk waar hij heen gaat
      const { hier } = this;
      if (hier) {
        if (this.buitenRand(...hier)) await this.laadBuiten();
        this.rest.sort((a, b) => this.verVan(a, ...hier) - this.verVan(b, ...hier));
      }
      this.bezig = this.rest.splice(0, 3);
      const p = this.bezig.map((b) => this.L.bin(b[1] + '.bin', b[2]));
      for (const q of p)
        for (const b of await q) {
          this.blok(b);
          // in stukjes, anders hapert het beeld; achter de waas mag het in een keer
          if (!this.wachters.length) await new Promise((r) => setTimeout(r, 16));
        }
      this.bezig = null;
      this.laatst[0] = 1e9;
      this.seinKlaar();
    }
    await this.laadBuiten();
    this.bakens = new Bakens(this, await this.L.json('bakens.json'));
    // zonder wijzers blijft de toren gewoon staan
    this.torenklok = await this.L.json('klank.json').then(
      (k) => new Torenklok(this, k.wijzers),
      () => null,
    );
    this.laatst[0] = 1e9;
    this.compleet = true;
  }
  /** lantaarns, allerlei borden, paaltjes en heggen buiten het dorp, zie bouw/buitendingen.py */
  zetBuiten(d) {
    if (!d) return;
    const per = (l, n) => Array.from({ length: l.length / n }, (_, i) => l.slice(i * n, i * n + n));
    for (const n of ['lamp', 'bord', 'paaltje', 'naambord', 'kombord', 'wijzer', 'arm0', 'arm1', 'arm2', 'arm3'])
      this.D.erbij(
        n,
        per(d[n] || [], 4).map(([x, y, r, k]) => [x / 10, -y / 10, (r / 256) * 2 * Math.PI, 1, k, 0]),
      );
    for (const h of per(d.heg || [], 6)) this.G.heg(...h.map((v, i) => v / (i < 4 ? 10 : 100)), [0.95, 1, 0.9]);
  }
  schaduwLijst() {
    const zet = (g, m) => {
      const o = new T.Mesh(g, m);
      o.frustumCulled = false;
      o.matrixAutoUpdate = false;
      this.sch.add(o);
      return o;
    };
    this.sl = [];
    // het laatste getal is het deel van de schaduwkaart waarin het komt, zie volgendeSchaduw()
    const bij = (g, m, lijst, deel) => {
      const o = zet(g, m);
      o.userData.deel = deel;
      this.sl.push([o, lijst]);
    };
    for (const k of this.G.soorten)
      this.G.V[k].l.forEach((l, i) => {
        bij(l.blad.g, this.G.diep, l.blad, i ? 2 : 0);
        bij(l.hout.g, this.G.diepH, l.hout, i ? 2 : 1);
      });
    for (const l of this.G.S) bij(l[0].b.g, this.G.diep, l[0].b, 3);
    for (const q of this.D.L) if (q.d0 === 0) bij(q.g, this.D.diep, q, 3);
  }
  maakVer() {
    // grondvlak tot de horizon
    const g = new T.CircleGeometry(2600, 48);
    g.rotateX(-Math.PI / 2);
    const n = g.attributes.position.count,
      P = new Int16Array(n * 4),
      N = new Int8Array(n * 4),
      K = new Uint8Array(n * 4),
      u = new Float32Array(n * 2),
      po = g.attributes.position;
    for (let i = 0; i < n; i++) {
      P[i * 4] = po.getX(i) * 12;
      P[i * 4 + 2] = po.getZ(i) * 12;
      u[i * 2] = po.getX(i) * 100;
      u[i * 2 + 1] = -po.getZ(i) * 100;
      N[i * 4 + 1] = 127;
      N[i * 4 + 3] = 127;
      K.set([127, 127, 118, 22], i * 4);
    }
    const h = new T.BufferGeometry();
    h.setAttribute(
      'a_p',
      new T.BufferAttribute(
        new Float32Array(P).map((v, i) => (i % 4 === 1 ? -125 : (v * 100) / 12)),
        4,
      ),
    );
    h.setAttribute('a_n', new T.BufferAttribute(N, 4, true));
    h.setAttribute('a_u', new T.BufferAttribute(u, 2));
    h.setAttribute('a_k', new T.BufferAttribute(K, 4, true));
    h.setIndex(g.index);
    h.boundingSphere = new T.Sphere(new T.Vector3(), 1e4);
    const m = this.W.stof(new T.Vector3(-280, 0, 280));
    const o = new T.Mesh(h, m);
    o.frustumCulled = false;
    o.matrixAutoUpdate = false;
    o.renderOrder = 6;
    this.sc.add(o);
  }
  kwaliteit(n) {
    const s = STAND[n];
    this.stand = n;
    this.s = s;
    this.G.zetLod(s.kr);
    this.G.dichtheid(s.gras);
    this.G.aandeel(s.omg);
    this.schaduw(s.sch);
    this.B.ao = s.ao;
    this.B.schaal = s.in;
    this.laatst[0] = 1e9;
  }
  schaduw(px) {
    this.rtS?.dispose();
    this.rtN?.dispose();
    this.rtS = this.rtN = null;
    this.schp = this.schN = null;
    // Een schaduwkaart moet bestaan voordat er iets mee getekend wordt, ook als hij nog leeg is.
    this.nulS ||= this.schaduwkaart(2, 2);
    this.U.tVoer.value ||= this.nulS.depthTexture;
    if (!px) {
      this.U.uNab.value.w = 0;
      this.U.tNabij.value = this.nulS.depthTexture;
      return;
    }
    const w = px,
      h = Math.round(px * 0.62);
    this.rtS = this.schaduwkaart(w, h);
    this.rtN = this.schaduwkaart(w, h); // hierin groeit de volgende, zie tekenSchaduw()
    this.U.tNabij.value = this.rtS.depthTexture;
    this.U.uNab.value.set(1 / w, 1 / h, 0.05, 1);
    this.bereik = px > 1800 ? 46 : px > 1200 ? 40 : 32;
  }
  schaduwkaart(b, h) {
    const d = new T.DepthTexture(b, h, T.UnsignedIntType);
    d.compareFunction = T.LessEqualCompare;
    d.magFilter = d.minFilter = T.LinearFilter;
    const r = new T.WebGLRenderTarget(b, h, { depthTexture: d });
    this.R.setRenderTarget(r);
    this.R.clear();
    this.R.setRenderTarget(null);
    return r;
  }
  /**
   * De schaduwkaart rond de camera. Rijd je een eind verder, dan wordt de volgende in een paar beelden opgebouwd en pas
   * gebruikt als hij af is. Met schp = null komt hij in een keer: dan is er iets veranderd dat je meteen moet zien.
   */
  tekenSchaduw() {
    const { cam } = this,
      p = cam.position,
      B = this.bereik,
      cx = p.x - Math.sin(this.kijk) * B * 0.45,
      cz = p.z - Math.cos(this.kijk) * B * 0.45,
      weg = this.schp ? Math.hypot(cx - this.schp[0], cz - this.schp[1]) : Infinity,
      meteen = weg > B * 0.4;
    if (meteen || !this.schN) {
      // Ook als je stilstaat verschuift de schaduw. Hergebruik het beeld tot de zon ruim een kwart graad is gedraaid.
      if (weg < B * 0.13 && (!this.dag.U.uZonkleur.value.x || this.schZon?.distanceToSquared(this.zon) < 0.000025))
        return;
      this.schN = this.volgendeSchaduw(cx, cz);
    }
    const N = this.schN;
    this.schBezig = true;
    do this.schaduwDeel(N, meteen);
    while (meteen && N.deel < N.delen.length);
    if (N.deel < N.delen.length) return;
    [this.rtS, this.rtN] = [this.rtN, this.rtS];
    this.U.tNabij.value = this.rtS.depthTexture;
    this.U.uNabij.value.copy(N.kijk);
    this.schp = N.plek;
    this.schZon = N.zon;
    this.schN = null;
  }
  /** wat er in de volgende schaduwkaart komt, verdeeld in delen van ongeveer evenveel driehoeken */
  volgendeSchaduw(cx, cz) {
    const { scm } = this,
      B = this.bereik,
      h = B * 0.6;
    scm.left = -B;
    scm.right = B;
    scm.bottom = -B * 0.39 - 1;
    scm.top = scm.bottom + 2 * B * 0.62;
    scm.near = 1;
    scm.far = 300;
    // op pixels vastzetten zodat randen niet kruipen
    scm.position.set(cx, 0, cz).addScaledVector(this.zon, 150);
    scm.up.set(0, 1, 0);
    scm.lookAt(cx, 0, cz);
    scm.updateMatrixWorld();
    const inv = scm.matrixWorldInverse,
      o = new T.Vector3(0, 0, 0).applyMatrix4(inv),
      tx = (2 * B) / this.rtS.width,
      ty = (scm.top - scm.bottom) / this.rtS.height,
      ox = o.x - Math.floor(o.x / tx) * tx,
      oy = o.y - Math.floor(o.y / ty) * ty;
    scm.left += ox;
    scm.right += ox;
    scm.top += oy;
    scm.bottom += oy;
    scm.updateProjectionMatrix();
    const kijk = new T.Matrix4().multiplyMatrices(scm.projectionMatrix, inv),
      F = new T.Frustum().setFromProjectionMatrix(kijk),
      sl = this.sl.map((q) => q[0]),
      // eerst huizen en al het andere, dan per beeld een deel van de bomen; daar zitten verreweg de meeste driehoeken in
      vast = this.sch.children.filter((m) => !sl.includes(m) && (!m.userData.bol || F.intersectsBox(m.userData.bol))),
      delen = [vast, ...[0, 1, 2, 3].map((d) => sl.filter((m) => m.userData.deel === d))];
    return { plek: [cx, cz], zon: this.zon.clone(), kijk, F, deel: 0, delen: delen.map((d) => new Set(d)) };
  }
  schaduwDeel(N, meteen) {
    const { R, scm, sch } = this,
      wat = N.delen[N.deel];
    if (meteen ? N.deel === 1 : N.deel) {
      // bomen en losse dingen delen hun lijst met het gewone beeld, dat hem daarna dus opnieuw vult
      this.G.bij(...N.plek, 0, 0, 0, true);
      this.D.bij(...N.plek, 0, 0, 0, 1, true);
      for (const [m, b] of this.sl) m.visible = b.n > 0;
      this.laatst[0] = 1e9;
    }
    const was = sch.children.map((m) => m.visible);
    for (const m of sch.children) {
      if (!wat.has(m)) m.visible = false;
      else m.userData.kies?.(N.F);
    }
    R.setRenderTarget(this.rtN);
    if (!N.deel) {
      R.setClearColor(0xffffff, 1);
      R.clear();
    }
    // de kleinste randjes geven geen schaduw die je ziet, en als het druk is zijn de grote vlakken genoeg
    const druk = this.G.krap < 1,
      terug = this.W.even(this.cam.position, (u, d) => (druk && d > 25 ? u.nl : u.ng));
    R.render(sch, scm);
    terug();
    R.setRenderTarget(null);
    sch.children.forEach((m, i) => (m.visible = was[i]));
    N.deel++;
  }
  /** vast: precies zoveel beeldpunten per punt, voor een foto */
  maat(b, h, dpr, vast) {
    const pr = vast || Math.min(dpr, Math.sqrt((this.s.uit * 1e6) / (b * h)));
    this.R.setPixelRatio(1);
    this.b = Math.round(b * pr);
    this.h = Math.round(h * pr);
    this.R.setSize(this.b, this.h, false);
    this.B.maat(this.b, this.h, this.b, this.h);
    this.cam.aspect = b / h;
    this.fov = this.cam.fov = b / h < 0.8 ? 70 : b / h < 1.2 ? 60 : 54;
    this.cam.updateProjectionMatrix();
    this.laatst[0] = 1e9;
  }
  // hoe hoog je hangt bepaalt hoe ver je kijkt en hoeveel detail er nodig is
  vlieghoogte(y, near) {
    const { cam, U, s } = this,
      a = this.O.klaar ? Math.min(1, Math.max(0, (y - 9) / 55)) : 0,
      V = s.ver * (ZICHT / s.ver) ** a;
    this.hh = Math.max(0, y - 9);
    this.verBlok = s.ver + (Math.max(s.ver, 2700) - s.ver) * a;
    U.uVer.value.set(V * 0.62, V * 0.96);
    U.uVlieg.value.set(a, 1 / 5600, this.hh, U.uVlieg.value.w);
    cam.near = near ?? (y > 40 ? 0.4 : 0.12);
    cam.far = a > 0 ? 15000 : 2600;
  }
  voeg(v) {
    this.voertuigen.add(v.g);
    this.vloot.push(v);
  }
  // schaduw en spiegeling van het voertuig waar je in zit; wat geparkeerd staat gaat mee in de gewone schaduwkaart
  tekenVoertuig() {
    const { U, R, scv } = this,
      v = this.eigen;
    if (v !== this.vorigEigen) {
      // wat geparkeerd staat hoort bij de vaste dingen in de schaduwkaart
      for (const q of this.vloot) if (q !== v && q.sch.parent !== this.sch) this.sch.add(q.sch);
      this.vorigEigen = v;
      this.schp = null;
    }
    this.B.dingen = this.vloot.filter((q) => q.g.visible).map((q) => [q.nr, q.nu, q.vorig]);
    for (const q of this.leven) this.B.dingen.push(...(q.dingen?.() || []));
    U.uVlieg.value.w = v?.g.visible ? 1 : 0;
    for (const q of this.vloot) q.U.uKubus.value = 0;
    if (!v?.g.visible) return;
    const b = v.breedte,
      p = v.midden;
    U.uVoet.value.set(v.g.position.x, v.g.position.z, Math.max(0, v.g.position.y - (v.h || 0)));
    U.uVoetR.value.set(Math.cos(v.kijk), Math.sin(v.kijk), ...v.voet);
    this.rtV ||= this.schaduwkaart(1024, 1024);
    U.tVoer.value = this.rtV.depthTexture;
    scv.left = scv.bottom = -b;
    scv.right = scv.top = b;
    scv.position.copy(p).addScaledVector(this.zon, Math.max(9, b * 1.4));
    scv.lookAt(p);
    scv.updateMatrixWorld();
    scv.updateProjectionMatrix();
    U.uVoer.value.multiplyMatrices(scv.projectionMatrix, scv.matrixWorldInverse);
    U.uVoerM.value.set(scv.far - scv.near, 0.5 / b);
    if (this.schV.children[0] !== v.sch) {
      this.schV.clear();
      this.schV.add(v.sch);
    }
    R.setRenderTarget(this.rtV);
    R.setClearColor(0xffffff, 1);
    R.clear();
    R.render(this.schV, scv);
    R.setRenderTarget(null);
    if (this.s.kub && v.spiegelt !== false) {
      this.kubus ||= new Kubus(this, this.s.kub > 1 ? 256 : 128);
      U.tKubus.value = null;
      // is het druk, dan niet in hetzelfde beeld als een stuk schaduw; de spiegeling loopt dan heel even achter
      if (!this.kubus.klaar || !this.schBezig || this.G.krap === 1) this.kubus.teken(p, this.s.kub);
      U.tKubus.value = this.kubus.rt.texture;
      v.U.uKubus.value = 1;
    }
  }
  /** lente, zomer, herfst of winter, zie seizoen.js; de plaatjes van verre bomen horen daarbij */
  seizoen(naam) {
    const S = SEIZOENEN[naam];
    if (!S || naam === this.jaar) return;
    const was = this.jaar;
    this.jaar = naam;
    this.U.uJaar.value.set(...S);
    if (this.G?.rt && (was || naam !== 'zomer')) {
      // De verre bomen krijgen bij het tekenen al de actuele lichtkleur. Bewaar hun basisbeeld altijd bij daglicht.
      const uur = this.dag.uur;
      this.dag.zet(16);
      try {
        this.G.tekenPlaatjes(this.R);
      } finally {
        this.dag.zet(uur);
      }
    }
    this.laatst[0] = 1e9;
    this.belVers = true;
  }
  /** binnen in een gebouw met een eigen wereld: alleen die tekenen. zaal = { sc, bij(oog) } */
  tekenZaal(x, y, z, kijk, hoogte, dt, o) {
    const { cam, U, B, R } = this;
    this.tijd += dt;
    U.uTijd.value = this.tijd;
    this.kijk = kijk;
    cam.position.set(x, y, z);
    cam.rotation.set(hoogte, kijk, 0, 'YXZ');
    cam.updateMatrixWorld();
    if (!this.eigenFov) cam.fov = o.fov || this.fov;
    cam.near = 0.08;
    cam.far = 120;
    cam.updateProjectionMatrix();
    U.uOog.value.copy(cam.position);
    U.uBel.value.set(1, 1);
    U.uRuis.value = B.n % 64;
    this.zaal.bij(cam.position);
    B.dingen = [];
    R.info.reset();
    R.setRenderTarget(B.begin(cam));
    R.clear(true, true, false);
    R.render(this.zaal.sc, cam);
    B.eind(cam);
    cam.updateProjectionMatrix();
  }
  teken(x, y, z, kijk, hoogte, dt, o = {}) {
    if (this.zaal) return this.tekenZaal(x, y, z, kijk, hoogte, dt, o);
    const { cam, U, zon } = this;
    this.tijd += dt;
    U.uTijd.value = this.tijd;
    this.kijk = kijk;
    cam.position.set(x, y, z);
    cam.rotation.set(hoogte, kijk, o.rol || 0, 'YXZ');
    cam.updateMatrixWorld();
    if (!this.eigenFov) cam.fov = o.fov || this.fov;
    this.vlieghoogte(y, o.near);
    cam.updateProjectionMatrix();
    U.uOog.value.copy(cam.position);
    this.R.info.reset();
    this.schBezig = false;
    if (this.s.sch) {
      U.uNab.value.w = y < 45 ? 1 : 0;
      if (y < 45) this.tekenSchaduw();
    }
    this.blik.zet(cam, this.s.ver);
    for (const q of this.leven) q.bij(cam.position, this.s.kr);
    this.buiten?.bij(cam.position, this.verBlok);
    this.noord?.tik(cam.position, this.verBlok);
    this.dag.lampen(cam.position, this.D.lampen, this.eigen);
    this.tekenVoertuig();
    const l = this.laatst,
      vh = Math.atan(Math.tan((cam.fov * Math.PI) / 360) * cam.aspect);
    let dk = Math.abs(((((kijk - l[2] + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI);
    const hh = this.hh;
    if (
      Math.hypot(x - l[0], z - l[1]) > 1.6 + hh * 0.05 ||
      Math.abs(y - l[3]) > 1.5 + hh * 0.08 ||
      dk > 0.14 ||
      this.G.vol
    ) {
      const ho = Math.min(3.1, vh + 0.24 + Math.abs(hoogte) * 0.5),
        c = Math.cos(ho),
        kx = -Math.sin(kijk),
        kz = -Math.cos(kijk);
      // van boven gezien ligt ook wat achter je voeten staat in beeld
      const alles = Math.abs(hoogte) > 0.9 || (hoogte < -0.25 && y > 12);
      this.G.bij(x, z, kx, kz, c, alles, hh);
      this.D.bij(x, z, kx, kz, c, this.s.kr * (0.5 + 0.5 * this.G.krap), alles, hh);
      // is het druk, dan gaan ook huizen eerder naar het lichtere model, zie telling() in groen.js
      this.W.zicht(cam.position, this.verBlok, this.s.fijn * this.G.krap, this.s.grof * this.G.krap);
      this.laatst = [x, z, kijk, y];
    }
    const zs = Math.max(
      0,
      -Math.sin(kijk) * Math.cos(hoogte) * zon.x + Math.sin(hoogte) * zon.y - Math.cos(kijk) * Math.cos(hoogte) * zon.z,
    );
    U.uGloed.value = zs * this.zonzicht(x, y, z, dt) * (1 - U.uRegen.value) * Math.min(1, U.uZonkleur.value.x / 3);
    cam.updateProjectionMatrix();
    U.uStraal.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert();
    U.uRuis.value = this.B.n % 64;
    const doel = this.B.begin(cam),
      B = this.B;
    U.tVk.value = B.rv.texture;
    U.tVd.value = B.rv.depthTexture;
    if (B.vs && !B.leeg && this.s.water !== false) {
      U.uVV.value.copy(B.vv);
      U.uVs.value.set(...B.vs);
    } else U.uVs.value.set(0, 0, 0, 0);
    U.uStraal.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert();
    this.R.setRenderTarget(doel);
    this.R.clear(true, true, false);
    this.R.render(this.sc, cam);
    this.G.telling(this.R.info.render.triangles, this.s.max);
    this.B.eind(cam);
    cam.updateProjectionMatrix();
    this.belichting(dt);
  }
  // Belichting zoals het oog dat doet: felle zonstraten wat donkerder, diepe schaduw iets lichter. Het bereik van deel 1 blijft zoals het was.
  gemeten(m, b) {
    const L = licht(Math.min(0.97, Math.max(0.03, m))) / b,
      k = kleur(L),
      d = k > 0.36 ? 0.36 + (k - 0.36) * 0.28 : k < 0.31 ? k + (0.31 - k) * 0.42 : k;
    const hoog = Math.min(1, Math.max(0, (this.cam.position.y - 6) / 8)); // van boven gezien geen correctie
    this.belD = Math.min(1.35, Math.max(0.36, licht(d) / L)) ** (1 - hoog);
    if (this.belVers) {
      this.bel = this.belD;
      this.belVers = false;
    }
  }
  belichting(dt, nu) {
    this.bel ??= 1;
    this.belD ??= 1;
    if (nu || this.B.n % 9 === 0) {
      const b = this.bel;
      this.B.meet((m) => this.gemeten(m, b), nu);
    }
    if (nu) this.bel = this.belD;
    else this.bel *= Math.exp(Math.log(this.belD / this.bel) * (1 - Math.exp(-dt * 1.7)));
    this.U.uBel.value.set(this.bel, 1 + (1 - this.bel) * (this.bel < 1 ? 1 : 0.6));
  }
  zonzicht(x, y, z, dt) {
    const { zon } = this;
    const [x0, y0] = this.I.rand,
      S = this.U.tS.value.image,
      B = this.U.tB.value.image,
      i = Math.floor((x - x0) * 2),
      j = Math.floor((-z - y0) * 2);
    let d = 1;
    if (i >= 0 && j >= 0 && i < S.width && j < S.height && S.data) {
      d = y > S.data[j * S.width + i] * 0.1 ? 1 : 0;
      const gx = x - (zon.x / zon.y) * y,
        gz = z - (zon.z / zon.y) * y,
        k = Math.floor(gx - x0),
        l = Math.floor(-gz - y0);
      if (k >= 0 && l >= 0 && k < B.width && l < B.height) d *= 0.12 + (0.88 * B.data[l * B.width + k]) / 255;
    }
    this.zz = (this.zz ?? d) + (d - (this.zz ?? d)) * (1 - Math.exp(-dt * 5));
    return this.zz;
  }
  groenheid(x, z) {
    const [x0, y0] = this.I.rand,
      B = this.U.tB.value.image;
    let s = 0;
    for (let k = 0; k < 9; k++) {
      const i = Math.floor(x + ((k % 3) - 1) * 9 - x0),
        j = Math.floor(-z + (Math.floor(k / 3) - 1) * 9 - y0);
      if (i >= 0 && j >= 0 && i < B.width && j < B.height) s += 1 - B.data[j * B.width + i] / 255;
    }
    return Math.min(1, s / 4);
  }
  naam(x, z) {
    if (this.buitenRand(x, z)) return this.wegennet?.naam(x, z) || '';
    const [x0, y0, x1, y1] = this.I.rand,
      w = Math.floor((x1 - x0) / 4),
      h = Math.floor((y1 - y0) / 4),
      i = Math.floor((x - x0) / 4),
      j = Math.floor((-z - y0) / 4);
    if (i < 0 || j < 0 || i >= w || j >= h) return '';
    const n = this.straat[j * w + i];
    return n ? this.I.namen[n - 1] : '';
  }
  /** hoogtekaart van daken en muren, alleen nodig om te vliegen en voor de vogels */
  laadDak() {
    return (this.dakP ||= this.L.beeld('dak.webp').then((b) => {
      this.dak = { d: pixels(b, 0), b: b.width, h: b.height };
      b.close?.();
    }));
  }
  /** ligt deze plek buiten het dorp, of minder dan ruim meter van de grens */
  buitenRand(x, z, ruim = 0) {
    const [x0, y0, x1, y1] = this.I.rand;
    return !(x >= x0 + ruim && x < x1 - ruim && -z >= y0 + ruim && -z < y1 - ruim);
  }
  /** het vierkant om alles waar je kunt komen: west, zuid, oost, noord; in de hoeken is niet altijd land, zie opLand */
  get land() {
    const L = this.buiten?.vlakten.map((v) => v.rand);
    if (!L) return this.I.rand;
    return [0, 1, 2, 3].map((i) => Math[i < 2 ? 'min' : 'max'](...L.map((r) => r[i])));
  }
  /** kun je hier lopen, rijden en landen, met zoveel meter ruimte tot de rand */
  opLand(x, z, ruim = 0) {
    return this.buiten ? this.buiten.heeft(x, z, ruim) : !this.buitenRand(x, z, ruim);
  }
  /** de dichtstbijzijnde plek op het land, ruim binnen de rand */
  naarLand(x, z, ruim) {
    if (this.buiten) return this.buiten.klem(x, z, ruim);
    const [x0, y0, x1, y1] = this.I.rand;
    return [Math.max(x0 + ruim, Math.min(x1 - ruim, x)), Math.max(ruim - y1, Math.min(-ruim - y0, z))];
  }
  /** hoogste muur, dak of heg op een plek (dak.webp, per vierkante meter) */
  dakhoogte(x, z) {
    const d = this.dak;
    if (!d) return 0;
    if (this.buitenRand(x, z)) return Math.max(this.buiten?.hoogte(x, z) || 0, this.dek?.dijk(x, z) || 0);
    const i = Math.floor(x - this.I.rand[0]),
      j = Math.floor(this.I.rand[3] + z);
    return i < 0 || j < 0 || i >= d.b || j >= d.h ? 0 : d.d[j * d.b + i] * 0.25;
  }
  /** staat hier iets dat kan bewegen: verkeer of je eigen geparkeerde auto en helikopter */
  hinder(x, z, zelf) {
    const h = zelf?.h || 0;
    for (const q of this.leven) {
      const r = q.raak?.(x, z, h, zelf);
      if (r) return r;
    }
    for (const v of this.vloot) {
      if (v === zelf || !v.g.visible || (v.pos && !v.staat) || Math.abs((v.h || 0) - h) > 2) continue;
      const dx = x - v.x,
        dz = z - v.z,
        s = Math.sin(v.kijk),
        c = Math.cos(v.kijk);
      if (
        dx * dx + dz * dz < 9 + v.voet[1] ** 2 &&
        Math.abs(dx * c - dz * s) < v.voet[0] &&
        Math.abs(dx * s + dz * c) < v.voet[1]
      )
        return v;
    }
    return null;
  }
  /** staat er iets vast op deze plek: muur, stam, auto, water (bots.bin, per kwart meter) */
  vast(x, z, hoog = 0) {
    const dek = this.dek?.vast(x, z, hoog);
    if (dek !== undefined) return dek;
    const [x0, y0, w, h, r] = this.I.h,
      i = Math.floor((x - x0) / r),
      j = Math.floor((-z - y0) / r),
      buiten = this.buitenRand(x, z);
    if (buiten && (!this.buiten || this.buiten.vast(x, z))) return true;
    if (this.muurBij?.(x, z, hoog)) return true; // een gebouw dat er later bij is gezet
    if (i < 0 || j < 0 || i >= w || j >= h) return !buiten;
    return !!((this.bots[j * Math.ceil(w / 8) + (i >> 3)] >> (i & 7)) & 1);
  }
  /** hoeveel de grond hier onder de straat ligt: het verdiepte schoolplein, langs de rand loopt het af */
  diepte(x, z) {
    const { rand, diep, trap } = this.I.kuil,
      y = -z;
    this.kuilDoos ||= [0, 1].flatMap((i) => [Math.min(...rand.map((p) => p[i])), Math.max(...rand.map((p) => p[i]))]);
    const [x0, x1, y0, y1] = this.kuilDoos;
    if (x < x0 || x > x1 || y < y0 || y > y1) return 0;
    let binnen = false,
      d = 1e9;
    for (let i = 0, j = rand.length - 1; i < rand.length; j = i++) {
      const [ax, ay] = rand[i],
        [bx, by] = rand[j],
        ux = bx - ax,
        uy = by - ay,
        t = Math.max(0, Math.min(1, ((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy)));
      if (ay > y !== by > y && x < ax + (ux * (y - ay)) / uy) binnen = !binnen;
      d = Math.min(d, Math.hypot(x - ax - ux * t, y - ay - uy * t));
    }
    return binnen ? -diep * Math.min(1, (d + 0.1) / trap) : 0;
  }
  /** hoogte van de grond waar je op loopt of rijdt, voor wie nu op hoogte h is; de overweg in trein.js doet daar iets bij */
  ophoging(x, z, h) {
    return this.dek?.hoogte(x, z, h) ?? this.diepte(x, z);
  }
  /** daken, boomkronen en masten samen */
  hoogte(x, z) {
    return Math.max(this.dakhoogte(x, z), this.G.kroonhoogte(x, z), this.bakens?.hoogte(x, z) || 0);
  }
  /** wat er op de grond ligt, zie grond.bin: 1 straat, 2 berm, 4 weiland, 9 water, 0 onbekend */
  bodem(x, z, h) {
    if (this.dek?.op(x, z, h)) return 1;
    if (this.buitenRand(x, z)) {
      const s = this.buiten?.soort(x, z);
      return s === undefined ? 0 : s === WEG || s === HUIS ? 1 : s === WATER ? 9 : 4;
    }
    const [x0, y0] = this.I.rand,
      i = Math.floor((x - x0) * 2),
      j = Math.floor((-z - y0) * 2);
    return i < 0 || j < 0 || i >= this.KW || j >= this.KH ? 0 : this.grond[j * this.KW + i];
  }
}
