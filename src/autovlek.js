// De donkere plek onder een auto. Daar komt bijna geen licht, ook niet als hij in de schaduw staat; zonder lijkt hij te zweven.
import * as T from 'three';
import { KOP } from './glsl.js';

const vert =
    KOP +
    `
      in vec3 position;
      in vec4 i_a;
      uniform mat4 projectionMatrix,viewMatrix;
      uniform vec4 uMaat;
      uniform vec2 uSoort;
      uniform float uDonker;
      out vec2 vQ;
      out float vD;
      void main(){
        float c=cos(i_a.z),s=sin(i_a.z);
        // een rijdende auto heeft een eigen hoogte in plaats van een schaal
        float schaal=mix(i_a.w,uSoort.y,uSoort.x),y=mix(.02,i_a.w,uSoort.x);
        vQ=position.xz*(uMaat.zw+RUIM);
        vec3 l=vec3(uMaat.x+vQ.x,.012,uMaat.y+vQ.y)*schaal;
        l.xz=mat2(c,-s,s,c)*l.xz;
        vec4 v=viewMatrix*vec4(l+vec3(i_a.x,y,i_a.y),1.);
        vD=uDonker*smoothstep(90.,45.,-v.z);
        gl_Position=projectionMatrix*v;
        gl_Position.z-=.00006*gl_Position.w; // net boven de straat, ook van ver
      }
    `,
  frag =
    KOP +
    `
      in vec2 vQ;
      in float vD;
      uniform vec4 uMaat;
      out vec4 o;
      void main(){
        // afstand tot een rechthoek met ronde hoeken, iets kleiner dan de auto
        vec2 q=abs(vQ)-uMaat.zw+.42;
        float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.30;
        float a=1.-vD*smoothstep(.34,-.26,d);
        o=vec4(vec3(a),1.);
      }
    `;

const vlak = new T.BufferAttribute(new Float32Array([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1]), 3);

/** model = geometrie van de auto in millimeters; IA = plaatsen (x, z, draaiing, schaal of hoogte); rijdt = schaal, of 0 */
export function autovlek(auto, model, IA, rijdt = 0) {
  const g = new T.InstancedBufferGeometry(),
    p = model.attributes.position,
    b = [1e9, 1e9, -1e9, -1e9];
  for (let i = 0; i < p.count; i++) {
    // de spiegels steken uit, maar niet onder de auto
    if (p.getY(i) > 700) continue;
    b[0] = Math.min(b[0], p.getX(i));
    b[1] = Math.min(b[1], p.getZ(i));
    b[2] = Math.max(b[2], p.getX(i));
    b[3] = Math.max(b[3], p.getZ(i));
  }
  const [x0, z0, x1, z1] = b.map((v) => v / 1000);
  g.setAttribute('position', vlak);
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('i_a', IA);
  const o = new T.Mesh(
    g,
    new T.RawShaderMaterial({
      glslVersion: T.GLSL3,
      vertexShader: vert.replace('RUIM', '.45'),
      fragmentShader: frag,
      uniforms: {
        uMaat: { value: new T.Vector4((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2) },
        uSoort: { value: new T.Vector2(rijdt ? 1 : 0, rijdt) },
        uDonker: { value: 0.8 },
      },
      // alleen donkerder maken; het nummer voor de beweging in alfa blijft staan
      transparent: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.ZeroFactor,
      blendDst: T.SrcColorFactor,
      blendSrcAlpha: T.ZeroFactor,
      blendDstAlpha: T.OneFactor,
    }),
  );
  o.frustumCulled = false;
  o.matrixAutoUpdate = false;
  // evenveel als er auto's in beeld zijn
  o.onBeforeRender = () => (g.instanceCount = auto.geometry.instanceCount);
  auto.add(o);
  return o;
}
