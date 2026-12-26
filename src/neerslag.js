// Vlokken in de winter, vallend blad in de herfst, bloesemblaadjes in de lente en druppels als het regent. Ze staan in een blok lucht rond de kijker;
// waar elk ding valt rekent de videokaart uit, dus de computer heeft er geen werk aan.
import * as T from 'three';
import { KOP, LICHT, VLAKTE } from './glsl.js';

const N = 1100,
  BLOK = 26, // meters breed en diep
  HOOG = 13;
// per seizoen: aantal, soort (0 vlok, 1 blad, 2 bloesem); 3 is regen
const VAL = { winter: [1100, 0], herfst: [130, 1], lente: [60, 2] };
const vert =
  KOP +
  LICHT +
  VLAKTE +
  `
    in vec3 position;
    in vec4 i_p;
    uniform mat4 projectionMatrix,viewMatrix;
    uniform float uSoort;
    out vec2 vU;
    out vec3 vP,vL;
    flat out float vR;
    void main(){
      float r=i_p.w,snel=uSoort<.5?mix(.8,1.5,r):mix(.45,.9,r),t=uTijd;
      vec3 M=vec3(${BLOK}.,${HOOG}.,${BLOK}.),q=i_p.xyz*M;
      q.y-=t*snel;
      // dwarrelen, met een beetje wind
      float a=t*mix(.6,1.6,r)+r*40.,b=uSoort<.5?.22:.55;
      q.xz+=vec2(sin(a),cos(a*.83))*b+vec2(.35,.2)*t*(uSoort<.5?1.:.5);
      vec3 o=uOog-M*vec3(.5,.42,.5),p=o+mod(q-o,M);
      vec3 V=normalize(p-uOog),X=normalize(cross(vec3(0.,1.,0.),V)),Y=cross(V,X);
      float s=uSoort<.5?mix(.010,.021,fract(r*7.)):uSoort<1.5?mix(.035,.06,fract(r*7.)):.016,w=a*1.7;
      vec2 k=position.xy;
      if(uSoort>.5){
        // een blad tolt om zijn as
        k=mat2(cos(w),-sin(w),sin(w),cos(w))*vec2(k.x*(.25+.75*abs(cos(a*2.3))),k.y*.62);
      }
      if(uSoort>2.5){
        // een druppel valt negen meter per seconde en is een streep; ver weg niet dunner dan een beeldpunt
        q=i_p.xyz*M;
        q.y-=t*mix(8.,10.5,r);
        q.x+=t*1.1;
        p=o+mod(q-o,M);
        V=normalize(p-uOog);
        Y=normalize(vec3(-.12,1.,0.));
        X=normalize(cross(Y,V));
        k=position.xy*vec2(max(.0026,distance(p,uOog)*.0011),mix(.16,.30,fract(r*7.)));
        s=1.;
      }
      vU=position.xy;
      vR=r;
      vP=p;
      vL=EZ*zonlicht(p,vec3(0.))*.5+omgeving(vec3(0.,1.,0.));
      // niet vlak voor je oog
      bool dicht=distance(p,uOog)<(uSoort<.5?.7:1.5)||p.y<.02;
      gl_Position=dicht?vec4(2.,2.,2.,1.):projectionMatrix*(viewMatrix*vec4(p+(X*k.x+Y*k.y)*s,1.));
    }
  `;
const frag =
  KOP +
  LICHT +
  `
    in vec2 vU;
    in vec3 vP,vL;
    flat in float vR;
    uniform float uSoort;
    out vec4 o;
    void main(){
      float d=length(vU);
      if(uSoort>2.5){
        // doorzichtig: maar een deel van de beeldpunten, dat vloeit over de tijd in elkaar
        if(ign(gl_FragCoord.xy+vR*61.)>.62*(1.-vU.y*vU.y))discard;
        o=vec4(klaar(vec3(.85,.90,.95)*vL*PI1,vP),1.-19./255.);
        return;
      }
      if(uSoort<.5&&d>.55+.45*ign(gl_FragCoord.xy))discard;
      // een blad loopt aan twee kanten spits toe en heeft een nerf
      float rand=.55*(1.-vU.y*vU.y)*(uSoort<1.5?.82+.18*cos(vU.y*22.):1.3),nerf=smoothstep(.10,.03,abs(vU.x));
      if(uSoort>.5&&abs(vU.x)>rand)discard;
      vec3 a=uSoort<.5?vec3(.85,.88,.93):uSoort<1.5?mix(vec3(.46,.28,.03),vec3(.36,.12,.02),fract(vR*13.)):vec3(.80,.56,.64);
      if(uSoort>.5)a*=(.62+.38*abs(vU.x)/max(rand,.01))*(1.+.5*nerf);
      o=vec4(klaar(a*vL*PI1,vP),1.-19./255.);
    }
  `;

export class Neerslag {
  constructor(M) {
    this.M = M;
    const g = new T.InstancedBufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const p = Float32Array.from({ length: N * 4 }, Math.random);
    g.setAttribute('i_p', new T.InstancedBufferAttribute(p, 4));
    this.U = { ...M.U, uSoort: { value: 0 } };
    this.o = new T.Mesh(
      g,
      new T.RawShaderMaterial({
        glslVersion: T.GLSL3,
        vertexShader: '#define VAST\n' + vert,
        fragmentShader: frag,
        uniforms: this.U,
        side: T.DoubleSide,
      }),
    );
    this.o.frustumCulled = false;
    this.o.visible = false;
    M.voertuigen.add(this.o);
    M.leven.push(this);
  }
  /** elk beeld: het seizoen en de stand van de beeldkwaliteit bepalen hoeveel er valt */
  bij(oog, f) {
    const nat = this.M.nat || 0,
      [n, soort] = nat > 0.02 && this.M.jaar !== 'winter' ? [N * nat, 3] : VAL[this.M.jaar] || [0, 0];
    this.o.visible = n > 0 && oog.y < 60;
    this.o.geometry.instanceCount = Math.round(n * Math.min(1, f));
    this.U.uSoort.value = soort;
  }
}
