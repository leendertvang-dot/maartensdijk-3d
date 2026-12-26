// De cabine van de trein van binnen: raamstijlen, dashboard met scherm, en een hendel die meebeweegt.
import * as T from 'three';
import { KOP, LICHT } from './glsl.js';
import { prent } from './perron.js';
import { SPOOR } from './trein.js';
import { Vorm } from './vorm.js';

export const OOG = [9.75, SPOOR + 2.5, 0.0]; // plek van je ogen: vooruit, omhoog en opzij in de voorste bak
const DONKER = 0,
  GRIJS = 1,
  LICHTGRIJS = 2,
  ZWART = 3,
  BLAUW = 4,
  ROOD = 5;

function vorm() {
  const V = new Vorm(),
    y = SPOOR,
    // plaat tussen twee punten in het zijvlak, z0 tot z1 breed
    plaat = ([x0, y0], [x1, y1], z0, z1, dik, k) => {
      const l = Math.hypot(x1 - x0, y1 - y0);
      V.blok(
        [(x0 + x1) / 2, y + (y0 + y1) / 2, (z0 + z1) / 2],
        [(x1 - x0) / 2, (y1 - y0) / 2, 0],
        [(-(y1 - y0) / l) * dik, ((x1 - x0) / l) * dik, 0],
        [0, 0, (z1 - z0) / 2],
        k,
      );
    };
  // vloer, achterwand, plafond en de wanden onder en achter de zijramen
  V.doos(8.9, 11.6, y + 0.95, y + 1, -1.35, 1.35, DONKER);
  V.doos(8.86, 8.9, y + 1, y + 3.3, -1.35, 1.35, LICHTGRIJS);
  V.doos(8.9, 10.55, y + 3.2, y + 3.25, -1.35, 1.35, LICHTGRIJS);
  for (const s of [-1, 1]) {
    V.doos(8.9, 11.6, y + 1, y + 1.86, s * 1.33 - 0.03, s * 1.33 + 0.03, GRIJS);
    V.doos(8.9, 9.35, y + 1.86, y + 3.2, s * 1.33 - 0.03, s * 1.33 + 0.03, LICHTGRIJS);
    V.doos(9.35, 10.6, y + 2.92, y + 3.2, s * 1.33 - 0.03, s * 1.33 + 0.03, LICHTGRIJS);
    // stijl tussen voorruit en zijraam, met de helling van de neus mee
    plaat([11.5, 1.8], [10.5, 3.25], s > 0 ? 1.18 : -1.36, s > 0 ? 1.36 : -1.18, 0.05, GRIJS);
  }
  plaat([10.72, 2.96], [10.5, 3.25], -1.3, 1.3, 0.04, GRIJS);
  // zonneklep, een stukje naar beneden
  V.doos(10.44, 10.48, y + 2.9, y + 3.2, -1.05, 1.05, DONKER);
  // dashboard: een schuin blad met een opstaande rand en een zwarte bak voor de schermen
  plaat([10.3, 1.62], [10.72, 1.74], -1.3, 1.3, 0.03, GRIJS);
  plaat([10.72, 1.75], [11.6, 1.8], -1.3, 1.3, 0.03, DONKER);
  V.doos(10.3, 10.36, y + 1, y + 1.62, -1.3, 1.3, GRIJS);
  plaat([10.96, 1.75], [11.1, 2.04], -0.46, 0.46, 0.02, ZWART);
  V.doos(11.1, 11.3, y + 1.78, y + 1.98, -0.44, 0.44, ZWART);
  // knoppen
  for (let i = 0; i < 6; i++)
    V.rol([10.5, y + 1.7, 0.62 + i * 0.085], 1, 0.022, 0.018, i === 5 ? ROOD : i % 2 ? BLAUW : LICHTGRIJS, 10);
  V.rol([10.5, y + 1.715, -0.95], 1, 0.05, 0.03, ROOD, 14);
  // telefoon aan de haak
  V.doos(10.45, 10.6, y + 1.7, y + 1.76, 1.18, 1.24, ZWART);
  // ruitenwisser, in rust onder aan het raam
  V.doos(11.38, 11.39, y + 1.9, y + 1.915, -0.98, -0.06, ZWART);
  V.doos(11.38, 11.39, y + 1.88, y + 1.895, -0.2, 0.5, ZWART);
  return V;
}

export class Cabine {
  constructor(M, nr) {
    this.g = new T.Group();
    this.g.visible = false;
    this.U = { ...M.U, uNr: { value: nr } };
    const mat = new T.RawShaderMaterial({
        glslVersion: T.GLSL3,
        uniforms: this.U,
        side: T.DoubleSide,
        vertexShader:
          KOP +
          `
            in vec3 position,a_n;
            in float a_k;
            uniform mat4 modelMatrix,viewMatrix,projectionMatrix;
            out vec3 vP,vN,vL;
            flat out float vK;
            void main(){
              vL=position;
              vP=(modelMatrix*vec4(position,1.)).xyz;
              vN=mat3(modelMatrix)*a_n;
              vK=a_k;
              gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
            }
          `,
        fragmentShader:
          KOP +
          LICHT +
          `
            in vec3 vP,vN,vL;
            flat in float vK;
            uniform float uNr;
            out vec4 o;
            void main(){
              vec3 N=normalize(vN),V=normalize(uOog-vP);
              if(dot(N,V)<0.)N=-N;
              vec3 a=vK<.5?vec3(.035,.036,.040):vK<1.5?vec3(.115,.12,.125):vK<2.5?vec3(.34,.34,.33):vK<3.5?vec3(.010):vK<4.5?vec3(.02,.07,.28):vec3(.45,.02,.015);
              a*=.86+.28*texture(tRuis,vL.xz*3.1+vL.y*1.7).g;
              // het licht komt door de ramen: van voren en van opzij het meest, achterin en laag weinig
              float diep=smoothstep(8.8,11.2,vL.x)*.55+.3,laag=smoothstep(${(SPOOR + 1).toFixed(2)},${(SPOOR + 1.9).toFixed(2)},vL.y);
              vec3 om=(omgeving(N)*.55+omgeving(vec3(0.,1.,0.))*.28)*diep*mix(.3,1.,laag);
              vec3 zon=EZ*max(dot(N,uZon),0.)*.16*diep*laag;
              vec3 c=a*(om+zon)*PI1;
              c+=lin(lucht(reflect(-V,N),4.))*.05*pow(1.-max(dot(N,V),0.),4.)*laag;
              o=vec4(klaar(c,vP),1.-uNr/255.);
            }
          `,
      }),
      mesh = (v) => {
        const o = new T.Mesh(v.klaar(), mat);
        o.frustumCulled = false;
        return o;
      },
      hendel = new Vorm();
    this.g.add(mesh(vorm()));
    hendel.doos(-0.014, 0.014, 0, 0.15, -0.014, 0.014, ZWART);
    hendel.rol([0, 0.17, 0], 2, 0.03, 0.055, ZWART, 12);
    this.hendel = mesh(hendel);
    this.hendel.position.set(10.52, SPOOR + 1.68, -0.62);
    this.g.add(this.hendel);
    this.doek = document.createElement('canvas');
    this.doek.width = 512;
    this.doek.height = 160;
    this.mat = prent(M, this.doek, 0.8, nr);
    const s = new T.Mesh(new T.PlaneGeometry(0.84, 0.2625), this.mat);
    // evenwijdig aan de schuine bak, met de goede kant naar je ogen
    s.position.set(11.005, SPOOR + 1.905, 0);
    s.rotation.set(0, -Math.PI / 2, 0);
    s.rotateX(-Math.atan2(0.14, 0.29));
    s.frustumCulled = false;
    this.g.add(s);
    M.voertuigen.add(this.g);
    this.wacht = 0;
  }
  /** k = de voorste bak uit trein.js; stand = { v, hendel, over, rest } */
  zet(k, nr, stand, dt) {
    this.U.uNr.value = this.mat.uniforms.uNr.value = nr;
    this.g.position.set(k.x, 0, k.z);
    this.g.rotation.y = k.r;
    this.hendel.rotation.z = -stand.hendel * 0.55;
    this.wacht -= dt;
    if (this.wacht > 0) return;
    this.wacht = 0.1;
    this.teken(stand);
  }
  teken({ v, hendel, over, rest }) {
    const c = this.doek.getContext('2d'),
      kmh = v * 3.6;
    c.fillStyle = '#05070a';
    c.fillRect(0, 0, 512, 160);
    // snelheid als boog, met een streepje om de twintig
    c.lineCap = 'butt';
    const hoek = (q) => Math.PI * (0.8 + (1.4 * q) / 140);
    c.lineWidth = 12;
    c.strokeStyle = '#26303a';
    c.beginPath();
    c.arc(92, 92, 66, hoek(0), hoek(140));
    c.stroke();
    c.strokeStyle = '#f2f4f5';
    c.beginPath();
    c.arc(92, 92, 66, hoek(0), hoek(kmh));
    c.stroke();
    c.fillStyle = '#fff';
    c.textAlign = 'center';
    c.font = '700 50px Arial, sans-serif';
    c.fillText(Math.round(kmh), 92, 106);
    c.font = '400 18px Arial, sans-serif';
    c.fillText('km/h', 92, 134);
    // gas omhoog in groen, rem omlaag in oranje
    c.fillStyle = '#26303a';
    c.fillRect(196, 18, 26, 124);
    c.fillStyle = hendel >= 0 ? '#3fbf6a' : '#ff9a2e';
    c.fillRect(196, 80, 26, -62 * hendel);
    c.fillStyle = '#fff';
    c.fillRect(190, 78, 38, 4);
    if (over === null) return void (this.mat.uniforms.tPrent.value.needsUpdate = true);
    c.textAlign = 'left';
    c.font = '700 46px Arial, sans-serif';
    c.fillText(over > 995 ? (over / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(over) + ' m', 256, 74);
    c.fillStyle = rest < 0 ? '#ff6a5a' : '#9fd0ff';
    c.fillText((rest < 0 ? '+' : '') + klok(Math.abs(rest)), 256, 132);
    this.mat.uniforms.tPrent.value.needsUpdate = true;
  }
}
export const klok = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
