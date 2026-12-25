// De wijzers op de toren van de Dorpskerk. Ze staan op de echte tijd, net als de klok die op het hele en halve uur slaat.
// De platen en de cijfers zitten in het dorp zelf (bouw/kerk.py), hier draaien alleen de wijzers.
import * as T from 'three';
import { KOP, LICHT, VLAKTE } from './glsl.js';

const ZICHT = 260; // verder weg zijn de wijzers dunner dan een beeldpunt

// halve omtrek van een wijzer: [hoogte vanaf het midden, halve breedte], van staart tot punt
const UUR = [
    [-0.2, 0.05],
    [-0.12, 0.028],
    [0.3, 0.036],
    [0.38, 0.082],
    [0.47, 0.06],
    [0.62, 0],
  ],
  MINUUT = [
    [-0.3, 0.05],
    [-0.18, 0.02],
    [0.66, 0.026],
    [0.72, 0.05],
    [0.92, 0],
  ];

/** stand van de wijzers in radialen, met de klok mee vanaf twaalf uur */
export function stand(d) {
  const m = d.getHours() * 60 + d.getMinutes();
  return [((m % 720) / 720) * 2 * Math.PI, ((m % 60) / 60) * 2 * Math.PI];
}

export class Torenklok {
  /** platen: [x, y, z, nx, ny] uit klank.json, midden van de plaat en de richting waarin hij kijkt */
  constructor(M, platen) {
    const P = [],
      S = [],
      I = [];
    this.plek = platen.map(([x, y, z, nx, ny]) => ({ p: new T.Vector3(x, z, -y), n: new T.Vector3(nx, 0, -ny) }));
    this.plek.forEach((_, i) => {
      [UUR, MINUUT].forEach((lijst, w) => {
        const op = 0.045 + w * 0.02;
        lijst.forEach(([h, b], j) => {
          const k = S.length / 2;
          P.push(-b, h, op, b, h, op);
          S.push(w, i, w, i);
          if (j) I.push(k - 2, k - 1, k, k, k - 1, k + 1);
        });
      });
      // naaf
      const k = S.length / 2;
      for (let j = 0; j < 12; j++) {
        const a = (j / 12) * 2 * Math.PI;
        P.push(Math.cos(a) * 0.075, Math.sin(a) * 0.075, 0.08);
        S.push(2, i);
        if (j > 1) I.push(k, k + j - 1, k + j);
      }
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3));
    g.setAttribute('a_s', new T.BufferAttribute(new Float32Array(S), 2));
    g.setIndex(I);
    this.uur = { value: new T.Vector2() };
    this.o = new T.Mesh(
      g,
      new T.RawShaderMaterial({
        glslVersion: T.GLSL3,
        uniforms: {
          ...M.U,
          uUur: this.uur,
          uPlek: { value: this.plek.map((q) => q.p) },
          uKijk: { value: this.plek.map((q) => q.n) },
        },
        vertexShader:
          KOP +
          `
            in vec3 position;
            in vec2 a_s;
            uniform vec2 uUur;
            uniform vec3 uPlek[${platen.length}],uKijk[${platen.length}];
            uniform mat4 viewMatrix,projectionMatrix;
            out vec3 vP,vN;
            void main(){
              float h=a_s.x<.5?uUur.x:a_s.x<1.5?uUur.y:0.;
              int i=int(a_s.y+.5);
              vN=uKijk[i];
              vec2 p=vec2(position.x*cos(h)+position.y*sin(h),position.y*cos(h)-position.x*sin(h));
              vP=uPlek[i]+vec3(vN.z,0.,-vN.x)*p.x+vec3(0.,p.y,0.)+vN*position.z;
              gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
            }
          `,
        fragmentShader:
          KOP +
          LICHT +
          VLAKTE +
          `
            in vec3 vP,vN;
            out vec4 o;
            void main(){
              vec3 N=normalize(vN),V=normalize(uOog-vP),H=normalize(V+uZon);
              vec4 a,b;
              plek(vP+N,a,b);
              float z=max(dot(N,uZon),0.);
              // verguld: zelfde kleur als de cijfers, met wat glans
              vec3 c=vec3(.83,.52,.12)*((EZ*z*zonlicht(vP,N)*(1.+.8*pow(max(dot(N,H),0.),30.))+omgevingp(N,a,b))*PI1);
              o=vec4(klaar(c,vP),1.);
            }
          `,
      }),
    );
    this.o.frustumCulled = false;
    this.o.matrixAutoUpdate = false;
    this.o.renderOrder = 2;
    M.voertuigen.add(this.o);
    M.leven.push(this);
  }
  bij(oog) {
    this.o.visible = this.plek.some((q) => q.p.distanceTo(oog) < ZICHT);
    if (this.o.visible) this.uur.value.set(...stand(this.nu ? this.nu() : new Date()));
  }
}
