// Huizen en schuren rond het dorp, met hun echte vorm, en de kaarten met wegen, sloten en schaduwen voor omgeving.js.
import * as T from 'three';
import { KOP, LICHT } from './glsl.js';
import { JAAR } from './seizoen.js';

// zelfde indeling als in bouw/buiten.py: west, noord, breedte en vak in meters
export const WEST = -2324,
  NOORD = 1770,
  MAAT = 4096;
const VAK = 512,
  GROF = 4,
  PUNT = 24, // bytes per hoekpunt
  RAND = 40, // zover van het einde van dit land houdt het op
  TEGEL = 256,
  KLEUR = [0xffcee7d3, 0xffffffff, 0xffe8c89a, 0xff3c46af]; // op de minikaart, als abgr
/** tot hier kun je komen: west, zuid, oost, noord */
export const LAND = [WEST + RAND, NOORD - MAAT + RAND, WEST + MAAT - RAND, NOORD - RAND];
// wat er op de grond ligt, zoals in buiten_grond.bin
export const GRAS = 0,
  WEG = 1,
  WATER = 2,
  HUIS = 3;
const DETAIL = 1000, // vakken vanaf dit nummer zijn goten en schoorstenen, zie bouw/buiten.py
  DETAILVAK = 256,
  DETAILVER = 260;
const vert =
  KOP +
  `
    in vec4 a_p,a_n,a_k,a_u;
    uniform mat4 projectionMatrix,viewMatrix;
    uniform vec2 uMidden;
    out vec3 vP,vN,vK;
    out vec2 vU;
    flat out vec2 vM;
    flat out float vS,vZ;
    void main(){
      vP=vec3(a_p.x/15.9+uMidden.x,a_p.y*.01-.02,a_p.z/15.9-uMidden.y);
      vN=a_n.xyz;
      vK=a_k.rgb*a_k.rgb;
      vS=a_p.w;
      vZ=a_k.a;
      vU=a_u.xy*.01;
      vM=a_u.zw*.01;
      gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
    }
  `;
const frag =
  KOP +
  LICHT +
  JAAR +
  `
    in vec3 vP,vN,vK;
    in vec2 vU;
    flat in vec2 vM; // lengte en hoogte van de muur
    flat in float vS,vZ;
    uniform sampler2DArray tLaag;
    out vec4 o;
    // tekening van een materiaal uit het dorp, zonder zijn kleur
    vec3 stof(vec2 u,float l){
      return texture(tLaag,vec3(u,l),LB).rgb/max(textureLod(tLaag,vec3(u,l),12.).rgb,vec3(.004));
    }
    // 1 binnen een rechthoek om het midden, met een rand zo breed als een beeldpunt
    float blok(vec2 p,vec2 h,vec2 w){
      vec2 d=clamp((h-abs(p))/w+.5,0.,1.);
      return d.x*d.y;
    }
    // hoeveel van een beeldpunt een staaf van 2*d breed bedekt, op afstand p van zijn midden
    float staaf(float p,float d,float w){
      return clamp((d-abs(p))/w+.5,0.,1.)*min(1.,2.*d/w+.35);
    }
    // kleur van een hek; waar geen paal, buis of draad is wordt niets getekend
    vec3 hek(vec2 w){
      vec3 hout=vec3(.13,.10,.072)*(.8+.4*vZ),k=hout;
      float d=0.,x=vU.x,y=vU.y,L=vM.x,H=vM.y;
      if(vS<6.5){
        // palen met drie draden
        float n=max(1.,floor(L/3.+.5)),q=L/n;
        d=staaf(x-floor(x/q+.5)*q,.05,w.x);
        float z=(H-.12)/3.,r=clamp(floor(y/z+.5),1.,3.),t=staaf(y-r*z,.006,w.y);
        k=mix(vec3(.30),hout,step(t,d));
        d=max(d,t);
      } else if(vS<7.5){
        // groen gaas tussen stalen palen
        float n=max(1.,floor(L/2.5+.5)),q=L/n;
        d=max(staaf(x-floor(x/q+.5)*q,.03,w.x),staaf(y-H+.03,.02,w.y));
        d=max(d,max(staaf(fract(x*10.)*.1-.05,.004,w.x),staaf(fract(y*10.)*.1-.05,.004,w.y)*.9));
        k=vec3(.022,.052,.034);
      } else{
        // landhek: vijf buizen, staanders en een schoor
        float r=min(floor(y/(H/5.)),4.);
        d=staaf(y-(r+.72)*H/5.,.022,w.y);
        d=max(d,max(staaf(x-.05,.05,w.x),max(staaf(x-L+.03,.025,w.x),staaf(x-L*.5,.02,w.x))));
        d=max(d,staaf(y-H*.14-(H*.8)*x/L,.018,w.y+w.x*H/L));
        k=vK;
      }
      if(d<.04+.92*ign(gl_FragCoord.xy))discard;
      return k;
    }
    void main(){
      vec3 N=normalize(vN),V=normalize(uOog-vP),a=vK;
      vec2 w=max(fwidth(vU),vec2(.004));
      vec3 doek=vec3(0.);
      bool glad=vS>8.5;
      if(vS>5.5&&!glad){
        a=hek(w);
        if(dot(N,V)<0.)N=-N;
      }
      float ao=1.,glas=0.,gordijn=0.,diep=1.,vlek=texture(tRuis,vP.xz*.09+vP.y*.13).r;
      if(glad)ao=N.y<-.5?.5:.9;
      else if(vS<.5){
        // pannen, met een rij vorsten op de nok; een schuur heeft golfplaten
        bool pan=vM.x>0.;
        a*=mix(vec3(1.),pan?stof(vU*vec2(.488,.397),a.r>a.g*1.35?11.:12.):stof(vU*.3125,9.),.85)*(.80+.38*vlek);
        if(pan)a*=1.-.35*staaf(vM.y-vU.y-.2,.02,w.y);
      }
      else if(vS<1.5)a*=.84+.32*vlek;
      else if(vS>5.5)a*=.9+.2*vlek;
      else if(vS>4.5){
        // een heg: blad uit het dorp, onderin donker
        a=echtgroen(a)*.72*mix(vec3(1.),stof(vU*.625,23.),.9)*(.8+.4*vlek);
        ao=N.y>.5?1.:mix(.45,1.,smoothstep(-.1,1.,vP.y));
      }
      else{
        ao=mix(.55,1.,smoothstep(-.2,2.6,vP.y))*mix(1.,.72,smoothstep(.5,.0,vM.y-vU.y));
        a*=.86+.28*vlek;
        float n=floor((vM.x-.7)/2.7),x=vU.x-.5*vM.x+n*1.35,i=floor(x/2.7),e=floor(vU.y/2.75);
        if(vS<2.5||vS>3.5){
          // de tekening komt van rode steen: op een andere kleur telt alleen licht en donker, en verf vult de voegen bijna dicht
          vec3 st=stof(vU*.45,0.);
          float rood=smoothstep(1.15,1.7,a.r/max(a.g,.004)),verf=(1.-rood)*smoothstep(.22,.42,a.g);
          a*=mix(vec3(1.),mix(vec3(dot(st,vec3(.5,.35,.15))),st,rood),mix(.8,.3,verf));
          // elk huis zijn eigen kozijnen: wit, creme, groen of antraciet; oude huizen met roedes en soms luiken
          float t=fract(vZ*5.7),oud=step(fract(vZ*9.3),.42),luik=oud*step(fract(vZ*15.1),.55)*step(vM.y,4.6);
          vec3 kz=t<.55?vec3(.62):t<.75?vec3(.55,.52,.42):t<.88?vec3(.035,.07,.045):vec3(.05,.055,.06);
          vec3 lk=fract(vZ*21.)<.6?vec3(.025,.075,.04):vec3(.05,.07,.13);
          // plint van donkere stenen
          a*=1.-.38*(1.-smoothstep(-w.y,w.y,vU.y-.32))*step(vU.y,1.);
          if(n>.5&&i>=0.&&i<n&&(e+1.)*2.75<vM.y+.45&&e<4.){
            vec2 q=vec2(x-(i+.5)*2.7,vU.y-e*2.75-1.50);
            float h=fract(vZ*7.31+i*.37+e*.59+vM.x*.13),deur=step(e,.5)*step(abs(i-floor(vZ*n)),.1)*step(n<1.5?.6:.25,fract(vM.x*3.7+vZ*17.));
            if(deur>.5){
              vec3 dk=fract(vZ*11.)>.66?vec3(.025,.06,.04):fract(vZ*11.)>.33?vec3(.10,.03,.022):vec3(.03,.045,.08);
              a=mix(a,vec3(.20,.19,.17),blok(q+vec2(0.,1.46),vec2(.72,.07),w)); // stoep
              q.y+=.38;
              a=mix(a,kz,blok(q,vec2(.58,1.10),w));
              a=mix(a,dk,blok(q,vec2(.48,1.01),w));
              a*=1.-.35*(blok(q+vec2(0.,.52),vec2(.34,.32),w)-blok(q+vec2(0.,.52),vec2(.31,.29),w));
              glas=blok(q-vec2(0.,.55),vec2(.30,oud>.5?.20:.34),w);
            } else if(h>.10){
              vec2 m=vec2(oud>.5?.60:h>.45?.98:.70,oud>.5?.74:.66);
              // rollaag erboven, vensterbank eronder
              a*=1.-(.30+.25*step(.5,fract(vU.x*9.)))*blok(q-vec2(0.,m.y+.10),vec2(m.x+.05,.10),w);
              a=mix(a,oud>.5?vec3(.10,.05,.04):vec3(.26,.25,.23),blok(q+vec2(0.,m.y+.05),vec2(m.x+.07,.05),w));
              if(luik>.5){
                float s=abs(q.x)-m.x-.27;
                vec3 pl=lk*(1.-.3*step(.42,abs(fract(s*6.)-.5)));
                a=mix(a,pl,blok(vec2(s,q.y),vec2(.25,m.y),w));
              }
              a=mix(a,kz,blok(q,m,w));
              glas=blok(q,m-.07,w);
              // stijlen: een in het midden, of roedes
              float r=oud>.5?max(staaf(q.x,.022,w.x),staaf(fract(q.y/.46+.5)*.46-.23,.016,w.y)):step(.45,h)*staaf(q.x-m.x*.28,.035,w.x);
              glas*=1.-clamp(r,0.,1.);
              // in de dag zit schaduw van de muur, erachter hangt een gordijn
              diep=smoothstep(m.y-.07,m.y-.30,q.y);
              float g=fract(h*13.7);
              gordijn=g<.45?smoothstep(m.x*.52,m.x*.60,abs(q.x))*(.75+.25*sin(q.x*46.)):g<.62?smoothstep(.12,.16,q.y)*.9:0.;
              doek=fract(h*31.)>.5?vec3(.30,.28,.24):vec3(.17,.16,.16);
            }
          }
          // boeideel en goot
          if(vS<2.5)a=mix(a,vZ>.4?vec3(.55):vec3(.07,.065,.06),blok(vec2(0.,vU.y-vM.y+.1),vec2(1.,.1),w));
        } else{
          a*=1.-.22*clamp(1.-w.x*5.,0.,1.)*smoothstep(.40,.47,abs(fract(vU.x*4.)-.5));
          // een grote deur in een lange wand
          if(vM.x>7.&&vM.y>2.7&&vZ>.35)a=mix(a,a*.42+.012,blok(vU-vec2(vM.x*.5,.0),vec2(1.9,min(3.3,vM.y-.4)),w));
        }
      }
      if(vS>4.5&&vS<5.5)a=jaargras(a,vlek);
      if(vS<5.5)a=mix(a,SNEEUW,sneeuwdek(vP,N,1.));
      // op de zijkant van een heg blijft wat sneeuw hangen, bovenin het meest
      if(vS>4.5&&vS<5.5)a=mix(a*mix(1.,.62,uJaar.z),SNEEUW,uJaar.z*smoothstep(.35,.62,vlek*.55+.45*texture(tRuis,vP.xz*.9+vP.y*.7).r+.10*(vU.y/max(vM.y,.3)-.5))*.62);
      vec3 c=a*(EZ*max(dot(N,uZon),0.)+omgeving(N)*ao)*PI1;
      if(glas>0.){
        vec3 R=reflect(-V,N);
        float f=.06+.94*pow(1.-max(dot(N,V),0.),5.);
        vec3 kamer=mix(vec3(.018,.02,.022),doek*(EZ*max(dot(N,uZon),0.)*.35+omgeving(N)*.5)*PI1,gordijn)*(.35+.65*diep);
        c=mix(c,kamer+lin(lucht(vec3(R.x,max(R.y,.04),R.z),3.))*f*(R.y<0.?.35:1.),glas);
      }
      o=vec4(horizon(afwerking(nevel(c,vP)),vP),1.);
    }
  `;

/**
 * Zet alle huizen uit een bestand van bouw/buiten.py in groep g, per vak een ding. west en noord zijn de hoek van het land,
 * hoog = zoveel bytes zitten er tussen de hoekpunten en de hoeken. Geeft de plek van die bytes.
 */
export function panden(buf, U, g0, west, noord, hoog = 0) {
  const [n] = new Uint32Array(buf, 0, 1),
    kop = new Uint32Array(buf, 4, n * 4),
    mat = new T.RawShaderMaterial({
      glslVersion: T.GLSL3,
      vertexShader: vert,
      fragmentShader: frag,
      uniforms: { ...U, uMidden: { value: new T.Vector2(west + MAAT / 2, noord - MAAT / 2) } },
    }),
    alle = (i) => Array.from({ length: n }, (_, j) => kop[j * 4 + i]).reduce((a, b) => a + b, 0);
  let v = 4 + n * 16,
    i = v + alle(2) * PUNT + hoog;
  const los = i - hoog;
  for (let j = 0; j < n; j++) {
    const [nr, b, nv, ni] = kop.subarray(j * 4, j * 4 + 4),
      detail = nr >= DETAIL,
      a = detail ? nr - DETAIL : nr,
      vak = detail ? DETAILVAK : VAK,
      g = new T.BufferGeometry(),
      zet = (naam, A, bytes, van, norm) =>
        g.setAttribute(
          naam,
          new T.InterleavedBufferAttribute(
            new T.InterleavedBuffer(new A(buf, v, (nv * PUNT) / bytes), PUNT / bytes),
            4,
            van / bytes,
            norm,
          ),
        );
    zet('a_p', Int16Array, 2, 0, false);
    zet('a_n', Int8Array, 1, 8, true);
    zet('a_k', Uint8Array, 1, 12, true);
    zet('a_u', Uint16Array, 2, 16, false);
    g.setIndex(new T.BufferAttribute(new Uint16Array(buf, i, ni), 1));
    g.boundingSphere = new T.Sphere(
      new T.Vector3(west + (a + 0.5) * vak, 6, (b + 0.5) * vak - noord),
      vak * 0.71 + (detail ? 20 : 60),
    );
    const m = new T.Mesh(g, mat);
    m.matrixAutoUpdate = false;
    m.userData.detail = detail;
    g0.add(m);
    v += nv * PUNT;
    i += ni * 2;
  }
  return los;
}

/** wat verder weg is dan je kunt zien, hoeft niet getekend te worden */
export function dichtbij(g, oog, ver) {
  for (const m of g.children) {
    const { center: c, radius: r } = m.geometry.boundingSphere,
      d = Math.hypot(c.x - oog.x, c.z - oog.z);
    // een goot of schoorsteen is van ver kleiner dan een beeldpunt
    m.visible = d < ver + r && (!m.userData.detail || Math.hypot(d, oog.y) < DETAILVER + r);
  }
}

/** Een vierkant stuk land van MAAT meter: waar je tegenaan loopt, wat er ligt en hoe hoog de huizen zijn. Zonder beeld. */
export class Vlakte {
  /** west en noord zijn de hoek; rand = tot waar je kunt komen: west, zuid, oost, noord */
  constructor(west, noord, rand, grond, hoog, stof) {
    Object.assign(this, { west, noord, rand, hoog, stof_: stof, tegels: new Map() });
    this.muur = new Uint8Array(grond, 0, (MAAT * MAAT) / 2);
    this.soorten = new Uint8Array(grond, (MAAT * MAAT) / 2);
  }
  heeft(x, z, ruim = 0) {
    const [x0, y0, x1, y1] = this.rand;
    return x >= x0 + ruim && x < x1 - ruim && -z >= y0 + ruim && -z < y1 - ruim;
  }
  /** staat hier iets vast: huis, stam, water of het spoor (per halve meter) */
  vast(x, z) {
    if (!this.heeft(x, z)) return true;
    const i = Math.floor((x - this.west) * 2);
    return !!((this.muur[(Math.floor((this.noord + z) * 2) * MAAT) / 4 + (i >> 3)] >> (i & 7)) & 1);
  }
  /** GRAS, WEG, WATER of HUIS, per meter */
  soort(x, z) {
    const i = Math.floor(x - this.west),
      j = Math.floor(this.noord + z);
    if (i < 0 || j < 0 || i >= MAAT || j >= MAAT) return GRAS;
    return (this.soorten[(j * MAAT) / 4 + (i >> 2)] >> ((i & 3) * 2)) & 3;
  }
  /** tekent dit land op de minikaart: x en z in het midden, s beeldpunten per meter, half zo breed als het vlak */
  kaart(c, x, z, s, half) {
    const m = half / s,
      i0 = Math.max(0, Math.floor((x - m - this.west) / TEGEL)),
      i1 = Math.min(MAAT / TEGEL - 1, Math.floor((x + m - this.west) / TEGEL)),
      j0 = Math.max(0, Math.floor((this.noord + z - m) / TEGEL)),
      j1 = Math.min(MAAT / TEGEL - 1, Math.floor((this.noord + z + m) / TEGEL));
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++)
        c.drawImage(
          this.tegel(i, j),
          half + (this.west + i * TEGEL - x) * s,
          half + (j * TEGEL - this.noord - z) * s,
          TEGEL * s + 0.5,
          TEGEL * s + 0.5,
        );
  }
  tegel(i, j) {
    const k = j * 100 + i;
    if (!this.tegels.has(k)) {
      if (this.tegels.size > 24) this.tegels.clear();
      const c = document.createElement('canvas');
      c.width = c.height = TEGEL;
      const g = c.getContext('2d'),
        d = g.createImageData(TEGEL, TEGEL),
        p = new Uint32Array(d.data.buffer);
      for (let b = 0; b < TEGEL; b++)
        for (let a = 0; a < TEGEL; a++)
          p[b * TEGEL + a] = KLEUR[this.soort(this.west + i * TEGEL + a + 0.5, j * TEGEL + b + 0.5 - this.noord)];
      g.putImageData(d, 0, 0);
      this.tegels.set(k, c);
    }
    return this.tegels.get(k);
  }
  /** het nummer uit bouw/wegsoort.py op deze plek: vier bits voor de weg, vier voor wat er in een tuin ligt */
  stof(x, z) {
    if (!this.heeft(x, z)) return 0;
    return this.stof_?.[Math.floor(this.noord + z) * MAAT + Math.floor(x - this.west)] || 0;
  }
  /** hoogte van een huis op deze plek; in het dorp zelf weet dak.webp het beter */
  hoogte(x, z) {
    if (this.soort(x, z) !== HUIS) return 0;
    const i = Math.floor((x - this.west) / GROF),
      j = Math.floor((this.noord + z) / GROF),
      n = MAAT / GROF;
    return i < 0 || j < 0 || i >= n || j >= n ? 0 : this.hoog[j * n + i] / 4;
  }
}

/** waar de wegen van gemaakt zijn, als textuur voor omgeving.js; zonder dat bestand blijft alles asfalt */
export function stoftex(U, naam, stof, klein) {
  if (!stof) return;
  const n = klein ? MAAT / 2 : MAAT;
  if (klein) stof = Uint8Array.from({ length: n * n }, (_, i) => stof[Math.floor(i / n) * 2 * MAAT + (i % n) * 2]);
  const t = new T.DataTexture(stof, n, n, T.RedFormat);
  t.needsUpdate = true;
  U[naam].value = t;
}

export class Buiten {
  constructor(sc, U) {
    this.U = U;
    this.g = new T.Group();
    /** de stukken land waar je kunt komen; noord.js zet er een bij */
    this.vlakten = [];
    sc.add(this.g);
  }
  async laad(L, klein, scherp) {
    const [buf, grond, stof, ...kaarten] = await Promise.all([
      L.bin('buiten.bin'),
      L.bin('buiten_grond.bin'),
      L.bin('buiten_soort.bin').then(
        (b) => new Uint8Array(b),
        () => null,
      ),
      L.beeld('buiten_vlak.webp', klein),
      L.beeld('buiten_zon.webp', klein),
    ]);
    ['tVlak', 'tZonB'].forEach((naam, i) => {
      const t = new T.Texture(kaarten[i]);
      Object.assign(t, {
        format: T.RedFormat,
        flipY: false,
        premultiplyAlpha: false,
        minFilter: T.LinearMipmapLinearFilter,
        anisotropy: scherp,
        needsUpdate: true,
        onUpdate: () => kaarten[i].close?.(),
      });
      this.U[naam].value = t;
    });
    const rij = (MAAT / GROF) ** 2;
    const hoog = new Uint8Array(buf, panden(buf, this.U, this.g, WEST, NOORD, rij), rij);
    this.vlakten.push(new Vlakte(WEST, NOORD, LAND, grond, hoog, stof));
    stoftex(this.U, 'tStof', stof, klein);
    this.U.uStof.value = stof ? 1 : 0;
    this.U.uBuiten.value = 1;
    return this;
  }
  bij(oog, ver) {
    dichtbij(this.g, oog, ver);
  }
  op(x, z) {
    return this.vlakten.find((v) => v.heeft(x, z));
  }
  /** ligt deze plek in het land, met zoveel meter ruimte tot de rand; waar twee stukken elkaar raken is geen rand */
  heeft(x, z, ruim = 0) {
    if (!this.op(x, z)) return false;
    return (
      !ruim ||
      [
        [ruim, 0],
        [-ruim, 0],
        [0, ruim],
        [0, -ruim],
      ].every(([a, b]) => this.op(x + a, z + b))
    );
  }
  /** de dichtstbijzijnde plek die ruim binnen het land ligt */
  klem(x, z, ruim) {
    if (this.heeft(x, z, ruim)) return [x, z];
    let beste = null,
      d = 1e9;
    for (const { rand: r } of this.vlakten) {
      const p = [Math.max(r[0] + ruim, Math.min(r[2] - ruim, x)), Math.max(ruim - r[3], Math.min(-ruim - r[1], z))],
        e = Math.hypot(p[0] - x, p[1] - z);
      if (e < d) [beste, d] = [p, e];
    }
    return beste;
  }
  /** staat hier iets vast; buiten het land is alles dicht */
  vast(x, z) {
    return this.op(x, z)?.vast(x, z) ?? true;
  }
  soort(x, z) {
    // net over de rand weet het land zelf ook nog wat er ligt
    return (this.op(x, z) || this.vlakten[0]).soort(x, z);
  }
  stof(x, z) {
    return this.op(x, z)?.stof(x, z) || 0;
  }
  hoogte(x, z) {
    return this.op(x, z)?.hoogte(x, z) || 0;
  }
  kaart(...a) {
    for (const v of this.vlakten) v.kaart(...a);
  }
  /** de dichtstbijzijnde weg waar dit voertuig past, met de neus de kant op die het langst doorloopt */
  wegplek(x, z, kijk, v) {
    const lang = (X, Z, k) => {
      let d = 0;
      while (d < 40 && this.soort(X - Math.sin(k) * d, Z - Math.cos(k) * d) === WEG) d += 2;
      return d;
    };
    for (let r = 0; r < 500; r += 2)
      for (let i = 0, n = Math.max(1, Math.ceil(r * 1.6)); i < n; i++) {
        const w = (i / n) * 2 * Math.PI,
          X = x + Math.cos(w) * r,
          Z = z + Math.sin(w) * r;
        if (this.soort(X, Z) !== WEG) continue;
        let beste = null,
          ver = 8;
        for (let q = 0; q < 32; q++) {
          const k = kijk + (q * Math.PI) / 16,
            d = Math.min(lang(X, Z, k), 34) + lang(X, Z, k + Math.PI) * 0.5 + Math.cos(k - kijk);
          if (d > ver && v.past(X, Z, k) && v.past(X - Math.sin(k) * 3.5, Z - Math.cos(k) * 3.5, k))
            [beste, ver] = [k, d];
        }
        if (beste !== null) return [X, Z, beste];
      }
    return null;
  }
}
