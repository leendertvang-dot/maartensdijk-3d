// De verzonnen deur van de Sint-Maartenskerk: twee eiken deuren met een luifel, voor een echt raam in de gevel.
import * as T from 'three';
import { KOP, LICHT, VLAKTE } from './glsl.js';
import { Vorm } from './vorm.js';
import { DEUR } from './maartenskerk.js';
import { DEURHOOG, deuren, K } from './maartenvorm.js';

const UIT = 0.16, // het raam met zijn vensterbank steekt een stukje uit de muur
  VER = 260;

function vorm() {
  const v = new Vorm();
  v.doos(-UIT, 0, 0, DEURHOOG + 0.1, -1.1, 1.1, K.IJZER);
  deuren(v, -UIT - 0.05, -1);
  v.doos(-1.3, 0, DEURHOOG + 0.1, DEURHOOG + 0.24, -1.5, 1.5, K.STUC);
  v.doos(-1.32, 0, DEURHOOG + 0.2, DEURHOOG + 0.26, -1.52, 1.52, K.IJZER);
  v.doos(-0.62, -UIT, 0, 0.05, -1.15, 1.15, K.STEEN);
  return v;
}
const vert =
  KOP +
  `
    in vec3 position,a_n;
    in float a_k;
    uniform mat4 modelMatrix,viewMatrix,projectionMatrix;
    out vec3 vP,vN,vL;
    flat out int vK;
    void main(){
      vec4 w=modelMatrix*vec4(position,1.);
      vP=w.xyz;
      vN=mat3(modelMatrix)*a_n;
      vL=position;
      vK=int(a_k+.5);
      gl_Position=projectionMatrix*(viewMatrix*w);
    }
  `;
const frag =
  KOP +
  LICHT +
  VLAKTE +
  `
    in vec3 vP,vN,vL;
    flat in int vK;
    out vec4 o;
    void main(){
      vec3 N=normalize(vN),V=normalize(uOog-vP),k=vec3(.040,.042,.045);
      if(dot(N,V)<0.)N=-N;
      float glans=.05;
      vec4 l1,l2;
      plek(vP,l1,l2);
      if(vK==${K.HOUT})k=vec3(.33,.185,.085)*(.55+.7*texture(tRuis,vec2(vL.y*.35,vL.z*4.+vL.x)).r);
      else if(vK==${K.STUC}){k=vec3(.62,.62,.59)*(.86+.2*texture(tRuis,vL.xz*.7+vL.y).r);glans=0.;}
      else if(vK==${K.STEEN}){k=vec3(.30,.29,.27)*(.75+.45*texture(tRuis,vP.xz*1.3).r);glans=0.;}
      float zl=zonlicht(vP,normalize(vN)),onder=step(vL.y,${(DEURHOOG + 0.1).toFixed(3)})*smoothstep(-1.4,-.2,vL.x);
      vec3 licht=vec3(0.);
      if(vK==${K.RAAM}){
        // gekleurd glas met het licht van de kerk erachter
        float r=floor(vL.y*6.5+vL.z*3.);
        k=vec3(.02);
        licht=(.5+.5*cos(6.2832*(fract(sin(r*12.9)*43758.5)+vec3(0.,.67,.33))))*.26*smoothstep(.03,.07,abs(fract(vL.y*6.5+vL.z*3.)-.0));
      }
      vec3 c=k*(EZ*max(dot(N,uZon),0.)*zl+omgevingp(N,l1,l2)*(1.-.35*onder))*PI1+licht;
      c+=glans*EZ*zl*pow(max(dot(reflect(-V,N),uZon),0.),40.);
      o=vec4(klaar(c,vP),1.);
    }
  `;

/** zet de deur in het dorp */
export function maartendeur(M) {
  const g = vorm().klaar(),
    [a, b] = DEUR.u,
    plek = new T.Matrix4().set(a, 0, -b, DEUR.x, 0, 1, 0, 0, b, 0, a, DEUR.z, 0, 0, 0, 1),
    zet = (vertexShader, fragmentShader) => {
      const m = new T.Mesh(
        g,
        new T.RawShaderMaterial({
          glslVersion: T.GLSL3,
          uniforms: M.U,
          side: T.DoubleSide,
          vertexShader,
          fragmentShader,
        }),
      );
      m.matrixAutoUpdate = false;
      m.matrix.copy(plek);
      m.matrixWorld.copy(plek);
      return m;
    };
  g.boundingSphere = new T.Sphere(new T.Vector3(-0.6, 1.3, 0), 2.4);
  const deur = zet(vert, frag),
    schaduw = zet(
      KOP +
        `in vec3 position;uniform mat4 modelMatrix,viewMatrix,projectionMatrix;void main(){gl_Position=projectionMatrix*(viewMatrix*(modelMatrix*vec4(position,1.)));}`,
      KOP + `out vec4 o;void main(){o=vec4(1.);}`,
    );
  M.sc.add(deur);
  M.sch.add(schaduw);
  M.leven.push({
    bij(oog) {
      deur.visible = Math.hypot(oog.x - DEUR.x, oog.z - DEUR.z) < VER;
    },
  });
  return deur;
}
