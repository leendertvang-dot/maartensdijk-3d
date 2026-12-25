// Laden en uitpakken. De zware stap (blokken) draait in een worker.
const WERK = `
async function uit(url){const r=await fetch(url);if(!r.ok)throw new Error(url+' '+r.status);const b=await r.arrayBuffer();const h=new Uint8Array(b,0,2);if(h[0]!==31||h[1]!==139)return b;
 if(self.DecompressionStream){return await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}
 throw new Error('Deze browser is te oud: DecompressionStream ontbreekt')}
function blok(buf){const d=new DataView(buf),nv=d.getUint32(4,true),ni=d.getUint32(8,true),mode=d.getUint32(12,true),cx=d.getFloat32(16,true),cy=d.getFloat32(20,true),c=new Uint8Array(buf,24,nv*20);
 const p=new Uint8Array(nv*8),n=new Uint8Array(nv*4),u=new Uint8Array(nv*4),k=new Uint8Array(nv*4);
 const zet=(o,s,w,b)=>{for(let j=0;j<w;j++){const a=(s+j)*nv;for(let i=0;i<nv;i++)o[i*w+j]=c[a+i]}};zet(p,0,8);zet(n,8,4);zet(u,12,4);zet(k,16,4);
 const z=new Uint8Array(buf,24+nv*20),I=nv>65535?new Uint32Array(ni):new Uint16Array(ni);let v=0;
 if(mode===1){for(let i=0;i<ni;i++){const q=z[i]|(z[ni+i]<<8);v+=(q>>>1)^-(q&1);I[i]=v}}else{for(let i=0;i<ni;i++){const q=(z[i]|(z[ni+i]<<8)|(z[2*ni+i]<<16)|(z[3*ni+i]<<24))>>>0;v+=(q>>>1)^-(q&1);I[i]=v}}
 const P=new Int16Array(p.buffer);let a=[1e9,1e9,1e9],e=[-1e9,-1e9,-1e9];for(let i=0;i<nv;i++)for(let j=0;j<3;j++){const q=P[i*4+j]*.01;if(q<a[j])a[j]=q;if(q>e[j])e[j]=q}
 return{cx,cy,nv,ni,p:p.buffer,n:n.buffer,u:u.buffer,k:k.buffer,i:I.buffer,breed:nv>65535,a,e}}
// grote driehoeken vooraan: in de verte is dat deel genoeg. Twee keer zo ver weg lijkt alles half zo groot, dan is het deel genoeg
// waarvan de maten ook het dubbele zijn; dat staat helemaal vooraan.
function grootst(q,ng){const P=new Int16Array(q.p),N=new Int8Array(q.n),I=q.breed?new Uint32Array(q.i):new Uint16Array(q.i),n=ng/3,k=new Uint8Array(n);let nl=0,nver=0;
 for(let t=0;t<n;t++){const a=I[t*3]*4,b=I[t*3+1]*4,c=I[t*3+2]*4,ax=P[b]-P[a],ay=P[b+1]-P[a+1],az=P[b+2]-P[a+2],bx=P[c]-P[a],by=P[c+1]-P[a+1],bz=P[c+2]-P[a+2],cx=bx-ax,cy=by-ay,cz=bz-az,
   x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,o=Math.sqrt(x*x+y*y+z*z),l=Math.sqrt(Math.max(ax*ax+ay*ay+az*az,bx*bx+by*by+bz*bz,cx*cx+cy*cy+cz*cz)),h=o/(l||1),
   plat=N[a+1]>110&&Math.max(P[a+1],P[b+1],P[c+1])<60;if(plat?h>22||o>30000:h>45||o>60000){k[t]=1;nl++;if(plat?h>44||o>120000:h>90||o>240000){k[t]=2;nver++}}}
 const U=new I.constructor(ng),v=[nl*3,nver*3,0];for(let t=0;t<n;t++)for(let j=0;j<3;j++)U[v[k[t]]++]=I[t*3+j];I.set(U);return[nl*3,nver*3]}
async function pak(b){return await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}
onmessage=async e=>{const{id,url,soort}=e.data;try{if(Array.isArray(soort)){const r=await fetch(url);if(!r.ok)throw new Error(url+' '+r.status);const b=await r.arrayBuffer(),o=[],t=[];for(const[a,l,ng]of soort){const q=blok(await pak(b.slice(a,a+l)));q.ng=ng;[q.nl,q.nver]=grootst(q,ng);o.push(q);t.push(q.p,q.n,q.u,q.k,q.i)}postMessage({id,o},t);return}const b=await uit(url);postMessage({id,o:b},[b])}catch(f){postMessage({id,fout:String(f.message||f)})}}`;
export class Lader {
  constructor(basis, n = 3) {
    this.basis = basis;
    this.wacht = new Map();
    this.id = 0;
    this.klaar = 0;
    this.totaal = 0;
    this.beurt = 0;
    const u = URL.createObjectURL(new Blob([WERK], { type: 'text/javascript' }));
    this.w = Array.from({ length: n }, () => {
      const w = new Worker(u);
      w.onmessage = (e) => {
        const { id, o, fout } = e.data,
          q = this.wacht.get(id);
        this.wacht.delete(id);
        this.klaar++;
        this.stap?.();
        fout ? q[1](new Error(fout)) : q[0](o);
      };
      return w;
    });
  }
  url(f) {
    return new URL(this.basis + f, document.baseURI).href;
  }
  bin(f, soort) {
    this.totaal++;
    const id = ++this.id;
    return new Promise((a, b) => {
      this.wacht.set(id, [a, b]);
      this.w[this.beurt++ % this.w.length].postMessage({ id, url: this.url(f), soort });
    });
  }
  async json(f) {
    this.totaal++;
    const r = await fetch(this.url(f));
    if (!r.ok) throw new Error(f + ' ' + r.status);
    const j = await r.json();
    this.klaar++;
    this.stap?.();
    return j;
  }
  async beeld(f, half = 0) {
    this.totaal++;
    const r = await fetch(this.url(f));
    if (!r.ok) throw new Error(f + ' ' + r.status);
    const B = await r.blob(),
      o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
    let b = await createImageBitmap(B, o);
    if (half) {
      try {
        const c = await createImageBitmap(B, {
          ...o,
          resizeWidth: b.width >> 1,
          resizeHeight: b.height >> 1,
          resizeQuality: 'medium',
        });
        b.close();
        b = c;
      } catch {}
    }
    this.klaar++;
    this.stap?.();
    return b;
  }
}
export function pixels(b, kanaal) {
  // beeld -> bytes, desnoods een enkel kanaal
  const c =
    typeof OffscreenCanvas !== 'undefined'
      ? new OffscreenCanvas(b.width, b.height)
      : Object.assign(document.createElement('canvas'), { width: b.width, height: b.height });
  const x = c.getContext('2d', { willReadFrequently: true });
  if (kanaal === undefined) {
    x.drawImage(b, 0, 0);
    return x.getImageData(0, 0, b.width, b.height).data;
  }
  const o = new Uint8Array(b.width * b.height),
    S = 512;
  c.height = S; // in stroken, scheelt geheugen op telefoons
  for (let y = 0; y < b.height; y += S) {
    const h = Math.min(S, b.height - y);
    x.drawImage(b, 0, y, b.width, h, 0, 0, b.width, h);
    const d = x.getImageData(0, 0, b.width, h).data;
    for (let i = 0, j = y * b.width; i < d.length; i += 4) o[j++] = d[i + kanaal];
  }
  return o;
}
