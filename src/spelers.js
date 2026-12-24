// Voetballers en de bal tekenen. Alle spelers in een opdracht: de videokaart buigt het model langs dertien botten per speler.
import * as T from 'three';
import { KOP, LICHT, VLAKTE } from './glsl.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  zacht = (t) => ((t = klem(t, 0, 1)), t * t * (3 - 2 * t)),
  meng = (a, b, t) => a + (b - a) * t;
const N_BOT = 13,
  KLEUR = N_BOT * 3, // daarachter staan de kleuren van een speler
  BREED = 48;
// ouder van elk bot, volgorde als BOT in bouw/speler.py
const OUDER = [-1, 0, 1, 1, 3, 1, 5, 0, 7, 8, 0, 10, 11],
  A = 0.7; // zover staan de armen in het model van het lijf af
// hoeken per houding, in radialen; + = naar voren of omhoog bij armen en benen
export const HOEK = 28;
const [HX, HY, HZ, RX, RY, RZ, KX, KY] = [0, 1, 2, 3, 4, 5, 6, 7],
  ARM = [8, 12], // zwaai, spreid, draai, elleboog
  BEEN = [16, 20], // zwaai, spreid, knie, enkel
  SPRONG = 24,
  KANTEL = 25,
  DUIK = 26;
// punten die de grond kunnen raken: bot, plek in het model, straal
const VOETEN = [
  ...[-1, 1].flatMap((s) => {
    const o = s < 0 ? 0 : 3;
    return [
      [9 + o, [s * 0.112, 0.004, 0.075], 0],
      [9 + o, [s * 0.12, 0.004, -0.145], 0],
      [8 + o, [s * 0.106, 0.49, -0.012], 0.055],
      [4 + (s < 0 ? 0 : 2), [s * 0.352, 1.19, 0.008], 0.045],
      [4 + (s < 0 ? 0 : 2), [s * 0.58, 0.915, -0.02], 0.03],
      [1, [s * 0.16, 1.4, 0.01], 0.07],
      [0, [s * 0.1, 0.92, 0.03], 0.11],
    ];
  }),
  [2, [0, 1.68, -0.01], 0.115],
  [1, [0, 1.25, -0.01], 0.11],
];

const vert =
    KOP +
    `
    in vec4 a_p,a_n,a_m;
    uniform highp sampler2D tBot;
    uniform mat4 viewMatrix,projectionMatrix;
    out vec3 vP,vN,vL;
    out float vA;
    flat out float vS,vNr;
    flat out vec3 vShirt,vBroek,vKous,vHuid,vHaar,vSchoen;
    flat out vec2 vX;
    vec4 rij(int i){ return texelFetch(tBot,ivec2(i,gl_InstanceID),0); }
    void main(){
      vec3 p=a_p.xyz*.00025;
      float w=a_p.w*(1./32767.);
      int b=int(a_m.y+.5)*3,c=int(a_m.z+.5)*3,s=int(a_m.x+.5);
      vec4 x=mix(rij(c),rij(b),w),y=mix(rij(c+1),rij(b+1),w),z=mix(rij(c+2),rij(b+2),w),q=vec4(p,1.);
      vP=vec3(dot(x,q),dot(y,q),dot(z,q));
      vN=vec3(dot(x.xyz,a_n.xyz),dot(y.xyz,a_n.xyz),dot(z.xyz,a_n.xyz));
      vL=p;
      vA=max(a_n.w,0.);
      vS=a_m.x;
      vec4 shirt=rij(${KLEUR}),broek=rij(${KLEUR + 1}),kous=rij(${KLEUR + 2}),huid=rij(${KLEUR + 3}),haar=rij(${KLEUR + 4}),schoen=rij(${KLEUR + 5});
      vNr=shirt.w;
      vX=vec2(kous.w,huid.w);
      vShirt=shirt.rgb;
      vBroek=broek.rgb;
      vKous=kous.rgb;
      vHuid=huid.rgb;
      vHaar=haar.rgb;
      vSchoen=schoen.rgb;
      gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
      // de andere kapsels samenklappen
      if(a_m.w>.5&&abs(a_m.w-broek.w)>.5)gl_Position=vec4(2.,2.,2.,1.);
    }
  `,
  frag =
    KOP +
    LICHT +
    VLAKTE +
    `
      in vec3 vP,vN,vL;
      in float vA;
      flat in float vS,vNr;
      flat in vec3 vShirt,vBroek,vKous,vHuid,vHaar,vSchoen;
      flat in vec2 vX; // keeper, rugnummer
      out vec4 o;
      // een cijfer uit zeven streepjes, p in vakken van 1 x 2
      float streep(vec2 p,vec2 a,vec2 b){
        vec2 d=b-a;
        return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));
      }
      float cijfer(vec2 p,int n){
        int m=n==0?119:n==1?36:n==2?93:n==3?109:n==4?46:n==5?107:n==6?123:n==7?37:n==8?127:111;
        float d=9.;
        if((m&1)>0)d=min(d,streep(p,vec2(0.,2.),vec2(1.,2.)));
        if((m&2)>0)d=min(d,streep(p,vec2(0.,1.),vec2(0.,2.)));
        if((m&4)>0)d=min(d,streep(p,vec2(1.,1.),vec2(1.,2.)));
        if((m&8)>0)d=min(d,streep(p,vec2(0.,1.),vec2(1.,1.)));
        if((m&16)>0)d=min(d,streep(p,vec2(0.,0.),vec2(0.,1.)));
        if((m&32)>0)d=min(d,streep(p,vec2(1.,0.),vec2(1.,1.)));
        if((m&64)>0)d=min(d,streep(p,vec2(0.,0.),vec2(1.,0.)));
        return d;
      }
      void main(){
        vec3 N=normalize(vN),V=normalize(uOog-vP);
        int s=int(vS+.5);
        float x=abs(vL.x),y=vL.y,mouw=x*.64+(1.405-y)*.77,r1=texture(tRuis,vL.xy*3.1+vL.z*1.7).g;
        vec2 w=fwidth(vec2(y,mouw))+1e-4;
        // waar de ene stof in de andere overgaat ligt vast op het lijf, dus dat kan per beeldpunt en zonder kartels
        if(s==0||s==2||s==5&&y>1.4&&y<1.52)s=y>1.480?5:y>.888?0:2;
        if(s==1||s==6)s=mouw<.279?1:6;
        if((s==2||s==5||s==3)&&y<.8&&y>.12)s=y>.634?2:y>.431?5:3;
        bool keeper=vX.x>.5;
        vec3 a=s<2?vShirt:s==2?vBroek:s==3?vKous:s==4?vSchoen:s==8?vHaar:s==9?vec3(.6):s==6&&keeper?vShirt:s==7&&keeper?vec3(.80,.78,.70):vHuid;
        vec3 bies=vBroek*.9+.05;
        if(s<4)a*=.84+.32*r1;
        if(s<2&&!keeper)a=mix(a,bies,s==0?smoothstep(1.466-w.x,1.466+w.x,y):smoothstep(.258-w.y,.258+w.y,mouw));
        if(s==0&&vL.z>0.){
          int n=int(vX.y+.5);
          vec2 p=vec2(vL.x,y-1.130)/.092;
          float d=n>9?min(cijfer(p-vec2(-1.25,0.),n/10),cijfer(p-vec2(.25,0.),n%10)):cijfer(p-vec2(-.5,0.),n),e=fwidth(p.y)+.01;
          a=mix(a,bies,smoothstep(.17+e,.17-e,d));
        }
        if(s==3)a=mix(a,bies,smoothstep(.375-w.x,.375+w.x,y)*(1.-smoothstep(.400-w.x,.400+w.x,y)));
        if(s==8)a*=.7+.6*r1;
        if(s==5&&y>1.58&&vL.z<-.05){
          // gezicht: ogen, wenkbrauwen en mond
          float e=length((vec2(x-.033,y-1.684))/vec2(.012,.0085)),b=length(max(abs(vec2(x-.035,y-1.706+x*.12))-vec2(.013,.0012),0.)),m=length(max(abs(vec2(x,y-1.627-x*x*4.))-vec2(.018,.0012),0.));
          a=mix(a,vec3(.55,.53,.50),smoothstep(1.25,.95,e));
          a=mix(a,vec3(.02,.015,.012),smoothstep(.0068,.0052,length(vec2(x-.032,y-1.684))));
          a=mix(a,vHaar*.8,smoothstep(.0038,.0018,b));
          a=mix(a,vHuid*vec3(.55,.28,.26),smoothstep(.0045,.0015,m));
        }
        float zl=dot(N,uZon)>0.?zonvrij(vP,N)*voerschaduw(vP+N*.03,.00006):0.;
        vec4 l1,l2;
        plek(vP,l1,l2);
        float nl=max(dot(N,uZon),0.),nv=max(dot(N,V),0.);
        vec3 om=omgevingp(N,l1,l2)*vA;
        vec3 c=a*(EZ*nl*zl+om)*PI1;
        if(s>4&&s<8){
          // huid: het licht loopt een beetje om de schaduwrand heen
          c+=a*vec3(1.,.32,.18)*EZ*zl*smoothstep(-.1,.35,dot(N,uZon))*(1.-smoothstep(.35,.9,dot(N,uZon)))*.10;
          vec3 H=normalize(V+uZon);
          c+=EZ*zl*nl*pow(max(dot(N,H),0.),26.)*.035;
        } else if(s==4){
          vec3 H=normalize(V+uZon);
          c+=EZ*zl*nl*pow(max(dot(N,H),0.),60.)*.10;
        } else c+=(a*.7+.02)*om*pow(1.-nv,3.)*.30;
        o=vec4(klaar(c,vP),1.-vNr/255.);
      }
    `,
  diepVert =
    KOP +
    `
      in vec4 a_p,a_m;
      uniform highp sampler2D tBot;
      uniform mat4 viewMatrix,projectionMatrix;
      vec4 rij(int i){ return texelFetch(tBot,ivec2(i,gl_InstanceID),0); }
      void main(){
        float w=a_p.w*(1./32767.);
        int b=int(a_m.y+.5)*3,c=int(a_m.z+.5)*3;
        vec4 q=vec4(a_p.xyz*.00025,1.);
        gl_Position=projectionMatrix*(viewMatrix*vec4(dot(mix(rij(c),rij(b),w),q),dot(mix(rij(c+1),rij(b+1),w),q),dot(mix(rij(c+2),rij(b+2),w),q),1.));
        if(a_m.w>.5&&abs(a_m.w-rij(${KLEUR + 1}).w)>.5)gl_Position=vec4(2.,2.,2.,1.);
      }
    `,
  diepFrag = KOP + `out vec4 o;void main(){o=vec4(1.);}`;
const balVert =
    KOP +
    `
      in vec3 position;
      uniform mat4 modelMatrix,viewMatrix,projectionMatrix;
      out vec3 vP,vN,vL;
      void main(){
        vL=position;
        vN=mat3(modelMatrix)*position;
        vP=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
      }
    `,
  balFrag =
    KOP +
    LICHT +
    VLAKTE +
    `
      in vec3 vP,vN,vL;
      uniform float uNr;
      out vec4 o;
      void main(){
        vec3 N=normalize(vN),V=normalize(uOog-vP),q=normalize(vL);
        // twaalf donkere vlakken op de hoeken van een twintigvlak, naden ertussen
        const float g=.85065,k=.52573;
        vec3 e=abs(q);
        float d1=max(max(dot(e,vec3(0.,k,g)),dot(e,vec3(g,0.,k))),dot(e,vec3(k,g,0.)));
        float w=fwidth(d1)+.004,vlek=smoothstep(.935-w,.935+w,d1),naad=1.-smoothstep(0.,w*1.5+.004,abs(d1-.80));
        vec3 a=mix(vec3(.80,.79,.76)*(1.-.35*naad*(1.-vlek)),vec3(.020,.022,.026),vlek);
        float nl=max(dot(N,uZon),0.),zl=nl>0.?zonvrij(vP,N)*voerschaduw(vP+N*.02,.00004):0.;
        vec4 l1,l2;
        plek(vP,l1,l2);
        vec3 H=normalize(V+uZon),c=a*(EZ*nl*zl+omgevingp(N,l1,l2)*(.55+.45*clamp(N.y+.6,0.,1.)))*PI1;
        c+=EZ*zl*nl*pow(max(dot(N,H),0.),70.)*.12;
        o=vec4(klaar(c,vP),1.-uNr/255.);
      }
    `;

/** model ophalen: punten, driehoeken en draaipunten */
export async function laadSpeler(L) {
  const [j, b] = await Promise.all([L.json('speler.json'), L.bin('speler.bin')]);
  return { ...j, b };
}

// ---- rekenen met matrices van drie rijen: [r00 r01 r02 tx, r10 ...] ----
const RM = new Float32Array(12);
/** draaien om x, dan z, dan y (y het eerst toegepast) rond het punt p, in de ruimte van de ouder */
function draaiRond(uit, x, y, z, p, as) {
  const cx = Math.cos(x),
    sx = Math.sin(x),
    cy = Math.cos(y),
    sy = Math.sin(y),
    cz = Math.cos(z),
    sz = Math.sin(z);
  // R = Rx * Rz * Ry
  const zy = [cz * cy, -sz, cz * sy, sz * cy, cz, sz * sy, -sy, 0, cy];
  uit[0] = zy[0];
  uit[1] = zy[1];
  uit[2] = zy[2];
  for (let k = 0; k < 3; k++) {
    uit[4 + k] = cx * zy[3 + k] - sx * zy[6 + k];
    uit[8 + k] = sx * zy[3 + k] + cx * zy[6 + k];
  }
  if (as) {
    // om een schuine as: ellebogen in een model met gespreide armen
    const [ax, ay] = as,
      c = Math.cos(x),
      s = Math.sin(x),
      t = 1 - c;
    uit[0] = t * ax * ax + c;
    uit[1] = t * ax * ay;
    uit[2] = s * ay;
    uit[4] = t * ax * ay;
    uit[5] = t * ay * ay + c;
    uit[6] = -s * ax;
    uit[8] = -s * ay;
    uit[9] = s * ax;
    uit[10] = c;
  }
  for (let r = 0; r < 12; r += 4) uit[r + 3] = p[r >> 2] - (uit[r] * p[0] + uit[r + 1] * p[1] + uit[r + 2] * p[2]);
  return uit;
}
function keer(uit, o, a, b, ob = 0) {
  for (let r = 0; r < 12; r += 4) {
    const x = a[r],
      y = a[r + 1],
      z = a[r + 2],
      w = a[r + 3];
    uit[o + r] = x * b[ob] + y * b[ob + 4] + z * b[ob + 8];
    uit[o + r + 1] = x * b[ob + 1] + y * b[ob + 5] + z * b[ob + 9];
    uit[o + r + 2] = x * b[ob + 2] + y * b[ob + 6] + z * b[ob + 10];
    uit[o + r + 3] = x * b[ob + 3] + y * b[ob + 7] + z * b[ob + 11] + w;
  }
}

/** welke houding hoort bij wat een speler doet; schrijft de gewenste hoeken in h en geeft hoe snel hij daarheen gaat */
export function houding(p, h, tijd) {
  h.fill(0);
  const v = p.snel,
    a = klem(v / 6.5, 0, 1),
    w = zacht(v / 1.3),
    // achteruit of opzij lopen: de pas loopt dan andersom
    hoek = v > 0.3 ? Math.atan2(p.vz, p.vx) - p.k : 0,
    vooruit = Math.cos(hoek),
    zij = Math.sin(hoek),
    f = vooruit < -0.2 ? -p.fase : p.fase,
    adem = Math.sin(tijd * 2.1 + p.i) * 0.02;
  // lopen en rennen; stilstaan is dezelfde houding met w = 0
  for (const s of [0, 1]) {
    const q = f + s * Math.PI,
      sw = Math.sin(q),
      cw = Math.cos(q),
      b = BEEN[s],
      r = ARM[s];
    h[b] = meng(0.16, (0.26 + 0.6 * a) * sw * (0.4 + 0.6 * Math.abs(vooruit)) + 0.1 + 0.14 * a, w);
    h[b + 1] = 0.05 + w * 0.1 * Math.abs(zij) * (s ? -sw : sw) * Math.sign(zij || 1) * (s ? 1 : -1);
    h[b + 2] = meng(0.3, 0.16 + 0.2 * a + (0.5 + 1.15 * a) * Math.max(0, Math.cos(q + 0.3)) ** 1.4, w);
    h[b + 3] = meng(0.14, 0.12 * sw + 0.1 - (0.25 + 0.3 * a) * Math.max(0, -sw) * (cw < 0.3 ? 1 : 0.4), w);
    h[r] = meng(0.12 + adem, -(0.3 + 0.62 * a) * sw + 0.08, w);
    h[r + 1] = 0.16 + 0.1 * a;
    h[r + 3] = meng(0.45, 0.6 + 0.85 * a + 0.2 * sw, w);
  }
  h[HX] = -0.05;
  h[RX] = -(0.05 + 0.02 * w + 0.17 * a * vooruit) + adem * 0.5;
  h[RY] = 0.2 * a * Math.sin(f) * w;
  h[HY] = -0.12 * a * Math.sin(f) * w;
  h[RZ] = klem(p.bocht || 0, -0.3, 0.3);
  h[KX] = 0.04 + 0.12 * a;
  h[SPRONG] = 0.05 * a * w * Math.abs(Math.sin(f + 0.5));
  let tempo = 16;
  const t = p.t,
    B = p.been > 0 ? 1 : 0, // schietbeen: 1 = rechts
    C = 1 - B,
    been = (s, ...q) => q.forEach((x, i) => x !== null && (h[BEEN[s] + i] = x)),
    arm = (s, ...q) => q.forEach((x, i) => x !== null && (h[ARM[s] + i] = x));
  switch (p.staat) {
    case 'schop': {
      const hard = p.daad?.soort === 'schiet',
        tc = hard ? 0.13 : 0.09,
        g = hard ? 1 : 0.55;
      if (t < tc * 0.55) been(B, -0.85 * g, 0.1, 1.5 * g + 0.2, -0.3);
      else if (t < tc + 0.03) been(B, 0.35, hard ? 0.05 : 0.02, 0.35, -0.35);
      else {
        const u = klem((t - tc) / 0.24, 0, 1);
        been(B, (1.35 - 0.7 * u) * g, 0, 0.12 + 0.5 * u, -0.3);
      }
      been(C, 0.12, 0.05, 0.38, 0.12);
      arm(C, 0.75 * g, 0.75, null, 0.6);
      arm(B, -0.55 * g, 0.65, null, 0.5);
      h[RX] = t < tc ? 0.1 : -0.22;
      h[RY] = (B ? 1 : -1) * (t < tc ? -0.3 : 0.28) * g;
      tempo = 34;
      break;
    }
    case 'hap':
      been(B, 0.95, 0.12, 0.1, 0.1);
      been(C, -0.15, 0.1, 0.95, 0.2);
      arm(0, 0.3, 0.8, null, 0.5);
      arm(1, 0.3, 0.8, null, 0.5);
      h[RX] = -0.2;
      tempo = 24;
      break;
    case 'glij':
      if (t < 0.72) {
        h[DUIK] = 0.98;
        been(1, 0.62, 0.05, 0.05, -0.35);
        been(0, 0.75, 0.25, 1.55, 0);
        arm(0, -0.9, 0.75, null, 0.25);
        arm(1, -0.2, 1.05, null, 0.5);
        h[RX] = -0.42;
        h[KX] = -0.4;
        h[SPRONG] = 0;
        tempo = 18;
      } else tempo = 9;
      break;
    case 'val':
      if (t < 0.85) {
        h[DUIK] = -1.42;
        been(0, 0.2, 0.1, 0.5, -0.5);
        been(1, -0.05, 0.1, 0.25, -0.5);
        arm(0, 1.7, 0.7, null, 1.2);
        arm(1, 1.9, 0.6, null, 1.1);
        h[RX] = 0.15;
        h[KX] = 0.4;
        h[SPRONG] = 0;
        tempo = 11;
      } else tempo = 8;
      break;
    case 'duik': {
      const { kant, y } = p.daad,
        // naar links of rechts, gezien door de keeper zelf
        s = kant * Math.cos(p.k) > 0 ? 1 : -1,
        u = zacht(t / 0.22);
      if (t < 0.72) {
        h[KANTEL] = -s * 1.38 * u;
        for (const i of [0, 1]) arm(i, 2.75, 0.12, null, 0.15);
        been(s > 0 ? 1 : 0, 0.15, 0.1, 0.3, -0.4);
        been(s > 0 ? 0 : 1, 0.5, 0.35, 0.9, -0.4);
        h[SPRONG] = (0.12 + 0.75 * klem((y - 0.3) / 1.7, 0, 1)) * Math.sin(Math.PI * klem(t / 0.5, 0, 1));
        h[RX] = 0;
        tempo = 22;
      } else tempo = 8;
      break;
    }
    case 'vast':
      for (const i of [0, 1]) arm(i, 0.78, -0.16, null, 1.0);
      h[RX] -= 0.08;
      break;
    case 'gooi':
      arm(1, t < 0.24 ? -0.9 : 1.9 - (t - 0.28) * 3, 0.55, null, t < 0.24 ? 1.3 : 0.2);
      arm(0, 0.9, 0.35, null, 0.5);
      h[RY] = t < 0.24 ? -0.5 : 0.35;
      tempo = 26;
      break;
    case 'juich': {
      const zwaai = Math.sin(t * 9 + p.i * 2) * 0.16;
      if (v > 1.6) for (const i of [0, 1]) arm(i, 0.2 + zwaai, 1.45, null, 0.15);
      else {
        for (const i of [0, 1]) arm(i, 2.55 + zwaai * (i ? 1 : -1), 0.32, null, 0.35);
        h[SPRONG] = 0.24 * Math.max(0, Math.sin(t * 8.5 + p.i * 1.3));
        for (const i of [0, 1]) been(i, 0.12, 0.06, 0.22 + 0.5 * (h[SPRONG] > 0.03 ? 1 : 0), -0.3);
        h[KX] = 0.25;
      }
      break;
    }
    case 'baal':
      if (p.i % 2) for (const i of [0, 1]) arm(i, 2.05, 0.75, null, 2.1);
      else for (const i of [0, 1]) arm(i, -0.35, 0.62, null, 1.35);
      h[KX] = -0.42;
      h[RX] = -0.16;
      tempo = 5;
      break;
    default:
      if (p.keeper && v < 4.2) {
        // klaar om te duiken
        const k = 1 - 0.6 * w;
        for (const i of [0, 1]) {
          h[BEEN[i]] += 0.42 * k;
          h[BEEN[i] + 1] += 0.16 * k;
          h[BEEN[i] + 2] += 0.55 * k;
          h[BEEN[i] + 3] += 0.18 * k;
          arm(i, 0.55, 0.62, null, 0.75);
        }
        h[RX] -= 0.34 * k;
        h[KX] += 0.3 * k;
      }
  }
  return tempo;
}

export class Spelers {
  /** n spelers; nr = eerste nummer voor de bewegingsvector, de bal krijgt het nummer erna */
  constructor(M, model, n, nr) {
    Object.assign(this, { M, n, nr });
    this.g = new T.Group();
    this.sch = new T.Group();
    const nv = model.punten,
      i16 = new Int16Array(model.b, 0, nv * 8),
      u8 = new Uint8Array(model.b, 0, nv * 16),
      i8 = new Int8Array(model.b, 0, nv * 16),
      G = new T.InstancedBufferGeometry(),
      zet = (naam, A, stap, van, norm) =>
        G.setAttribute(naam, new T.InterleavedBufferAttribute(new T.InterleavedBuffer(A, stap), 4, van, norm));
    zet('a_p', i16, 8, 0, false);
    zet('a_n', i8, 16, 8, true);
    zet('a_m', u8, 16, 12, false);
    G.setIndex(new T.BufferAttribute(new Uint16Array(model.b, nv * 16, model.hoeken), 1));
    G.instanceCount = n;
    G.boundingSphere = new T.Sphere(new T.Vector3(), 1e5);
    this.D = new Float32Array(BREED * n * 4);
    this.tex = new T.DataTexture(this.D, BREED, n, T.RGBAFormat, T.FloatType);
    this.tex.minFilter = this.tex.magFilter = T.NearestFilter;
    this.tex.generateMipmaps = false;
    const U = (this.U = { ...M.U, tBot: { value: this.tex } }),
      maak = (geo, v, f, u) => {
        const o = new T.Mesh(
          geo,
          new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: v, fragmentShader: f, uniforms: u }),
        );
        o.frustumCulled = false;
        return o;
      };
    this.o = maak(G, vert, frag, U);
    this.o.renderOrder = 2;
    this.g.add(this.o);
    this.sch.add(maak(G, diepVert, diepFrag, U));
    const bal = new T.IcosahedronGeometry(1, 3);
    this.bal = maak(bal, balVert, balFrag, { ...M.U, uNr: { value: nr + n } });
    this.bal.matrixAutoUpdate = false;
    this.g.add(this.bal);
    this.balSch = maak(
      bal,
      KOP +
        `in vec3 position;uniform mat4 modelMatrix,viewMatrix,projectionMatrix;void main(){gl_Position=projectionMatrix*(viewMatrix*(modelMatrix*vec4(position,1.)));}`,
      diepFrag,
      {},
    );
    this.balSch.matrixAutoUpdate = false;
    this.balSch.matrixWorldAutoUpdate = false;
    this.sch.add(this.balSch);
    // plek van elk ding in dit beeld en het vorige, voor scherp beeld bij beweging
    this.dingen = Array.from({ length: n + 1 }, (_, i) => [nr + i, new T.Matrix4(), new T.Matrix4()]);
    this.H = Array.from({ length: n }, () => new Float32Array(HOEK));
    this.wil = new Float32Array(HOEK);
    this.P = model.gewricht;
    this.W = new Float32Array(N_BOT * 12);
    this.rol = new T.Quaternion();
    this.balPlek = new T.Vector3();
    this.sprong = true;
  }
  /** kleuren van speler i; elk [r, g, b], lineair */
  kleed(i, { shirt, broek, kous, huid, haar, schoen, kapsel = 1, keeper = false, nummer = 0 }) {
    const rij = (k, c, w) => this.D.set([...c, w], (i * BREED + KLEUR + k) * 4);
    rij(0, shirt, this.nr + i);
    rij(1, broek, kapsel);
    rij(2, kous, keeper ? 1 : 0);
    rij(3, huid, nummer);
    rij(4, haar, 0);
    rij(5, schoen, 0);
  }
  /** hoeken laten meelopen met wat de speler doet */
  beweeg(i, p, dt, tijd) {
    const { wil } = this,
      H = this.H[i],
      k = 1 - Math.exp(-dt * houding(p, wil, tijd));
    for (let j = 0; j < HOEK; j++) H[j] = this.sprong ? wil[j] : H[j] + (wil[j] - H[j]) * k;
  }
  /** botten uitrekenen voor een speler op (x, y, z) die naar kijk draait (three.js, om y) */
  plaats(i, x, y, z, kijk) {
    const H = this.H[i],
      { P, W, D } = this;
    for (let b = 0; b < N_BOT; b++) {
      let rx = 0,
        ry = 0,
        rz = 0,
        as = null;
      if (b === 0) [rx, ry, rz] = [H[HX], H[HY], H[HZ]];
      else if (b === 1) [rx, ry, rz] = [H[RX], H[RY], H[RZ]];
      else if (b === 2) [rx, ry] = [H[KX], H[KY]];
      else if (b < 7) {
        const s = b < 5 ? 0 : 1,
          r = ARM[s],
          m = s ? -1 : 1;
        if ((b - 3) % 2 === 0) [rx, rz] = [H[r], m * (A - H[r + 1])];
        else [rx, as] = [H[r + 3], [Math.cos(A), -m * Math.sin(A)]];
      } else {
        const s = b < 10 ? 0 : 1,
          r = BEEN[s],
          m = s ? 1 : -1;
        [rx, rz] = [
          [H[r], m * H[r + 1]],
          [-H[r + 2], 0],
          [H[r + 3], 0],
        ][(b - 7) % 3];
      }
      draaiRond(RM, rx, ry, rz, P[b], as);
      if (b === 0) W.set(RM, 0);
      else keer(W, b * 12, W.subarray(OUDER[b] * 12, OUDER[b] * 12 + 12), RM);
    }
    // het hele lijf: om het bekken kantelen (duiken, glijden) en dan de kijkrichting
    const [, hy] = P[0],
      c1 = Math.cos(H[KANTEL]),
      s1 = Math.sin(H[KANTEL]),
      c2 = Math.cos(H[DUIK]),
      s2 = Math.sin(H[DUIK]),
      ck = Math.cos(kijk),
      sk = Math.sin(kijk),
      // K = Rz(kantel) * Rx(duik)
      K = [c1, -s1 * c2, s1 * s2, s1, c1 * c2, -c1 * s2, 0, s2, c2],
      R = [
        ck * K[0] + sk * K[6],
        ck * K[1] + sk * K[7],
        ck * K[2] + sk * K[8],
        0,
        K[3],
        K[4],
        K[5],
        0,
        -sk * K[0] + ck * K[6],
        -sk * K[1] + ck * K[7],
        -sk * K[2] + ck * K[8],
        0,
      ];
    for (let r = 0; r < 12; r += 4) R[r + 3] = -R[r + 1] * hy;
    // laagste punt van het lijf op de grond
    let laag = 9;
    for (const [b, [px, py, pz], straal] of VOETEN) {
      const o = b * 12,
        qx = W[o] * px + W[o + 1] * py + W[o + 2] * pz + W[o + 3],
        qy = W[o + 4] * px + W[o + 5] * py + W[o + 6] * pz + W[o + 7],
        qz = W[o + 8] * px + W[o + 9] * py + W[o + 10] * pz + W[o + 11];
      laag = Math.min(laag, R[4] * qx + R[5] * qy + R[6] * qz + R[7] - straal);
    }
    R[3] += x;
    R[7] += y - laag + H[SPRONG];
    R[11] += z;
    const o = i * BREED * 4;
    for (let b = 0; b < N_BOT; b++) keer(D, o + b * 12, R, W, b * 12);
    const [, nu, toen] = this.dingen[i];
    toen.copy(nu);
    nu.makeRotationY(kijk).setPosition(x, y, z);
    if (this.sprong) toen.copy(nu);
  }
  /** de bal rolt mee met hoe ver hij schuift */
  plaatsBal(x, y, z, straal) {
    const q = this.balPlek,
      dx = x - q.x,
      dz = z - q.z,
      l = Math.hypot(dx, dz);
    if (l > 1e-5 && l < 2)
      this.rol
        .premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(dz / l, 0, -dx / l), l / straal))
        .normalize();
    this.zetBal(x, y, z, this.rol, straal);
  }
  zetBal(x, y, z, rol, straal) {
    const [, nu, toen] = this.dingen[this.n];
    this.balPlek.set(x, y, z);
    toen.copy(nu);
    nu.makeTranslation(x, y, z);
    if (this.sprong) toen.copy(nu);
    this.bal.matrix.compose(this.balPlek, rol, new T.Vector3().setScalar(straal));
    this.bal.matrixWorld.copy(this.bal.matrix);
    this.balSch.matrixWorld.copy(this.bal.matrix);
  }
  /** na het plaatsen van iedereen */
  klaar() {
    this.tex.needsUpdate = true;
    this.sprong = false;
  }
}

/** ring om de voeten van wie je bestuurt, die volloopt terwijl je schiet, en een pijl boven zijn hoofd */
export class Merk {
  constructor(M) {
    const g = new T.BufferGeometry();
    // z = 0: vlak op de grond, z = 1: pijl die naar je toe staat
    g.setAttribute(
      'position',
      new T.BufferAttribute(new Float32Array([0, 1].flatMap((z) => [-1, -1, z, 1, -1, z, 1, 1, z, -1, 1, z])), 3),
    );
    g.setIndex([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7]);
    this.plek = new T.Vector4();
    this.o = new T.Mesh(
      g,
      new T.RawShaderMaterial({
        glslVersion: T.GLSL3,
        uniforms: { ...M.U, uPlek: { value: this.plek } },
        side: T.DoubleSide,
        depthWrite: false,
        vertexShader:
          KOP +
          `
            in vec3 position;
            uniform mat4 viewMatrix,projectionMatrix;
            uniform vec4 uPlek;
            out vec2 vC;
            flat out float vZ;
            void main(){
              vC=position.xy;
              vZ=position.z;
              if(vZ<.5){
                gl_Position=projectionMatrix*(viewMatrix*vec4(uPlek.x+position.x*.62,.075,uPlek.y+position.y*.62,1.));
                gl_Position.z-=.00008*gl_Position.w;
                return;
              }
              vec4 q=projectionMatrix*(viewMatrix*vec4(uPlek.x,2.18,uPlek.y,1.));
              // blijft aan de rand van het beeld staan als hij eruit loopt
              vec2 m=clamp(q.xy/q.w,vec2(-.95,-.9),vec2(.95,.9));
              float s=projectionMatrix[1][1]*.40/max(q.w,1.);
              gl_Position=vec4(m+position.xy*vec2(s*projectionMatrix[0][0]/projectionMatrix[1][1],s*.72),0.,1.);
            }
          `,
        fragmentShader:
          KOP +
          `
            in vec2 vC;
            flat in float vZ;
            uniform vec4 uPlek;
            out vec4 o;
            void main(){
              if(uPlek.z<.5)discard;
              vec3 c=vec3(1.);
              if(vZ<.5){
                float r=length(vC),h=atan(vC.x,-vC.y)*.159155+.5;
                if(r>1.||r<.80)discard;
                if(uPlek.w>0.)c=h>uPlek.w?vec3(.12,.16,.12):mix(vec3(1.,.86,.25),vec3(1.,.25,.12),smoothstep(.6,1.,uPlek.w));
              } else {
                float d=max(abs(vC.x)*.86+(-vC.y-1.)*.5+.36,vC.y-.75);
                if(d>0.)discard;
                c=d>-.09?vec3(.03,.08,.16):vec3(1.,.87,.22);
              }
              // 19: verandert snel, dus niet laten nagloeien (beeld.js)
              o=vec4(c,1.-19./255.);
            }
          `,
      }),
    );
    this.o.frustumCulled = false;
    this.o.renderOrder = 14;
  }
  zet(x, z, zicht, kracht) {
    this.plek.set(x, z, zicht, kracht);
  }
}
