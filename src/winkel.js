// Wat je door een winkelruit ziet. De ruit zelf is plat; hier wordt per beeldpunt uitgerekend waar je blik in de winkel uitkomt:
// op de vloer, het plafond, een schap, de toonbank of iets in de etalage. Loop je erlangs, dan schuift dat mee zoals in het echt.
// Het nummer van de ruit zegt wat voor winkel het is, de plek van de kamer zit in de cijfers van a_u. Zie bouw/winkel.py.

/** in de volgorde van SOORTEN in bouw/winkel.py; alle kleuren zijn lineair en verzonnen, er staat nergens een naam of logo */
const S = [
  // muur, hanglampen | vloer, maat van de tegels (0 = planken) | meubels: begin, breedte, stap, hoogte
  // | van, tot, hoe diep de winkel is, hoogte van de wandkast | waar: kleur, spreiding, felheid, helderheid | pak: breedte, hoogte
  ['.60,.60,.57,0.', '.46,.45,.42,.6', '1.,1.,2.7,1.7', '2.3,11.,13.,2.1', '0.,1.,.86,.75', '.11,.34'], // supermarkt
  ['.52,.38,.22,1.', '.26,.15,.075,0.', '.9,3.4,99.,1.06', '2.5,3.2,5.,2.', '.085,.05,.74,.80', '.24,.38'], // bakker
  ['.16,.21,.12,1.', '.28,.27,.25,.45', '.7,1.2,2.3,.72', '1.7,3.5,5.5,1.7', '.45,1.1,.85,.9', '.15,.42'], // bloemist
  ['.55,.51,.45,1.', '.30,.19,.10,0.', '1.,.62,1.75,.98', '2.5,3.1,5.2,0.', '.58,.5,.35,.6', '.09,.3'], // kapper
  ['.62,.66,.64,0.', '.50,.50,.47,.6', '.9,.9,2.3,1.36', '2.1,5.,7.,2.1', '.5,1.,.55,1.', '.09,.29'], // drogist
  ['.40,.27,.17,0.', '.17,.075,.06,0.', '.9,.8,2.1,1.38', '2.,4.6,6.,2.2', '.05,1.,.80,.62', '.045,.31'], // boeken en cadeaus
  ['.58,.55,.50,1.', '.38,.27,.17,0.', '.9,.7,2.2,1.42', '1.9,4.4,6.,1.9', '.6,.9,.45,.6', '.055,1.3'], // kleding
  ['.30,.15,.09,1.', '.24,.22,.20,.4', '.8,4.,99.,1.12', '3.1,3.8,5.6,0.', '.07,.12,.9,.9', '.2,.4'], // eetzaak
  ['.62,.62,.58,0.', '.34,.31,.28,.3', '.9,3.6,99.,1.18', '1.9,2.8,4.6,1.9', '.07,.15,.74,.80', '.3,.36'], // slager en kaas
  ['.50,.52,.52,0.', '.13,.16,.20,.5', '1.,1.6,2.9,.74', '1.8,2.6,6.,0.', '.6,.4,.3,.6', '.3,.33'], // kantoor
];
const rij = (naam, soort, i) =>
  `const ${soort} ${naam}[${S.length}]=${soort}[${S.length}](${S.map((s) => `${soort}(${s[i]})`)});\n`;

export const WINKEL =
  rij('MUUR', 'vec4', 0) +
  rij('VLOER', 'vec4', 1) +
  rij('MEUBEL', 'vec4', 2) +
  rij('DIEP', 'vec4', 3) +
  rij('WAAR', 'vec4', 4) +
  rij('PAK', 'vec2', 5) +
  `
    float wr(vec2 p){
      return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);
    }
    /** 1 binnen, 0 buiten, met een rand van een beeldpunt: d = afstand tot de rand, w = beeldpunt in meters */
    float bin(float d,float w){
      return clamp(d/w+.5,0.,1.);
    }
    /** kleur van een ding: s = WAAR van de winkel, a kiest de tint, b hoe licht */
    vec3 waar(vec4 s,float a,float b){
      float h=s.x+s.y*(a-.5),vol=s.z;
      if(s.y>.8){
        // veel rood, geel, blauw en wit, weinig groen
        h=a<.30?a*.12:a<.48?.09+(a-.30)*.28:a<.60?.27+(a-.48)*.7:a<.80?.55+(a-.60)*.4:s.x;
        vol*=a<.48?1.:a<.60?.62:a<.80?.9:.22;
      }
      vec3 k=clamp(abs(fract(h+vec3(0.,.6667,.3333))*6.-3.)-1.,0.,1.);
      return mix(vec3(.9),k*k,vol*(.65+.35*b))*s.w*(.16+.58*b*b);
    }
    /** planken vol waar; p = plek op het schap in meters, z = zaad */
    vec3 schap(vec2 p,int n,float z,float w){
      vec2 m=PAK[n];
      vec4 s=WAAR[n];
      float r=floor(p.y/m.y),plank=p.y/m.y-r,y=n==6?1.-plank:plank,u=p.x/m.x+wr(vec2(r,z))*17.,i=floor(u),f=u-i;
      float a=wr(vec2(floor(u*.26),r*7.+z)),b=wr(vec2(i,r+z*3.)),top=.52+.30*fract(a*5.)+.06*b;
      float vol=bin((.47-abs(f-.5))*m.x,w)*bin((top-y)*m.y,w);
      vec3 k=waar(s,a,.35+.65*b)*(.72+.5*y);
      if(n==1){
        // broden: rond van boven, met een bleke snee
        float e=length(vec2((f-.5)/.47,max(y/top-.35,0.)/.65));
        vol*=bin((1.-e)*.09,w);
        k*=1.15-.45*e+.35*smoothstep(.10,.03,abs(f-.5-.25*(y/top-.6)))*step(.4,b);
      } else if(n==2){
        // planten in potten
        float po=step(y,.26),bl=wr(floor(p/.028)+z);
        vol*=mix(bin((.47-abs(f-.5)*(1.4-y))*m.x*(.6+.6*bl),w),bin((.30-abs(f-.5))*m.x,w),po);
        k=mix(mix(vec3(.030,.085,.018),vec3(.075,.15,.035),bl)*(.5+y),vec3(.20,.085,.045),po);
        k=mix(k,waar(s,a,1.),(1.-po)*step(.72,bl)*step(.45,b)*(1.-smoothstep(.02,.05,w)));
      } else k=mix(k,vec3(.55,.53,.47),step(.08,m.x)*step(m.y,.5)*step(abs(f-.5),.27)*step(abs(y/top-.45),.16)*step(.62,fract(a*9.)));
      k=mix(vec3(.030,.027,.024),k,vol);
      k=mix(k,vec3(.42,.41,.38),bin((plank-1.)*m.y+.035,w));
      // te klein om los te zien: het gemiddelde van de plank
      return mix(k,waar(s,wr(vec2(floor(u*.1),r+z)),.62)*.62+.02,smoothstep(.45,1.3,w/m.x));
    }
    /** wat er vlak achter het glas staat: rgb en hoe dicht het is. q = plek op een halve meter achter het glas, h = de vensterbank */
    vec4 etalage(int n,vec2 q,float z,float w){
      vec4 uit=vec4(0.),s=WAAR[n];
      float y=q.y-.44;
      if(n==2){
        // emmers met boeketten
        float i=floor(q.x/.40),x=q.x-(i+.5)*.40,a=wr(vec2(i,z)),h=.24+.14*a;
        float em=bin(min(.125+.12*y*.3-abs(x),min(y+.02,h-y)),w);
        vec2 c=vec2(x,y-h-.15);
        float bol=length(c*vec2(1.,.92))+.035*sin(atan(c.y,c.x)*9.+a*30.),bo=bin(.205-bol,w);
        vec2 g=q/.058+vec2(.5*mod(floor(q.y/.058),2.),0.),gi=floor(g),gf=g-gi-.5;
        float b=wr(gi+a),bl=step(.30,b)*bin((.30+.18*b-length(gf+.16*sin(gi.yx*3.)))*.058,w);
        vec3 k=mix(vec3(.030,.085,.016)*(.5+b),waar(vec4(fract(a*3.7)<.6?fract(a*3.7)*.28:.80+.1*a,.05,.80,1.2),b,.62+.38*b)*(1.2-length(gf)),mix(bl,.55,smoothstep(.03,.07,w)));
        uit=vec4(mix(mix(vec3(.24,.25,.26),vec3(.03),step(.5,fract(a*7.))),k*(.55+1.6*clamp(c.y+.2,0.,.4)),bo),max(em,bo));
      } else if(n==1||n==8){
        // manden met brood, of ronde kazen
        float st=n==1?.46:.52,i=floor(q.x/st),x=q.x-(i+.5)*st,a=wr(vec2(i,z));
        for(int j=0;j<3;j++){
          float fj=float(j),b=wr(vec2(i*3.+fj,z)),e,d;
          vec3 k=waar(s,b,.85);
          if(n==1){
            e=length(vec2(x-(fj-1.)*.13,y-.10-.07*step(.5,mod(fj,2.)))/vec2(.105,.062));
            d=bin((1.-e)*.06,w);
            k*=(1.15-.5*e)*(.75+.35*smoothstep(-.4,.7,sin((x+fj*.05)*90.)));
          } else{
            // een kaas van opzij: rechte onderkant en bovenkant, ronde wang
            vec2 r=abs(vec2(x-.02*(b-.5),y-.05-fj*.102))-vec2(.15-.02*fj,.0);
            d=bin(.049-length(max(r,0.)),w)*step(fj,1.5+a);
            k*=1.1-9.*abs(y-.065-fj*.102)*.5-1.2*x*x*8.;
          }
          uit=mix(uit,vec4(k,1.),d);
        }
        float md=n==1?bin(min(.20-abs(x),min(y+.02,.085-y)),w):0.;
        uit=mix(uit,vec4(vec3(.23,.13,.055)*(.7+.5*step(.5,fract(q.x*28.+floor(q.y*40.)*.5))),1.),md);
      } else if(n==6){
        // etalagepoppen
        float i=floor(q.x/1.25),x=q.x-(i+.5)*1.25,a=wr(vec2(i,z)),Y=q.y-.5;
        float ro=min(mix(.24,.15,smoothstep(.55,.82,Y))+.05*smoothstep(1.0,.86,Y)*0.-abs(x),min(Y-.38-.2*a,1.12-Y));
        float bn=min(.045-abs(abs(x)-.07),min(Y,.7-Y)),ha=.095-length(vec2(x*1.15,Y-1.27)),ne=min(.035-abs(x),min(Y-1.05,1.2-Y));
        float ar=.035-abs(abs(x)-(.20+.10*(1.05-Y)))-max(0.,abs(Y-.83)-.24);
        uit=vec4(vec3(.50,.45,.40),bin(max(max(bn,ha),max(ne,ar)),w));
        uit=mix(uit,vec4(waar(s,a,.45+.5*fract(a*3.))*(.8+.3*step(.5,fract(Y*14.))*step(.6,fract(a*11.))),1.),bin(ro,w));
      } else if(n==7){
        // tafeltjes met twee stoelen
        float x=mod(q.x-.25,2.1)-1.05,sx=abs(x),Y=q.y-.03;
        float ta=max(min(.36-sx,.022-abs(Y-.74)),max(min(.028-sx,min(Y,.74-Y)),min(.20-sx,min(Y,.03-Y)))),st=abs(sx-.66);
        float sl=max(min(.20-st,.022-abs(Y-.46)),max(min(.016-abs(sx-.84),min(Y,.92-Y)),min(.013-abs(sx-.48),min(Y,.46-Y))));
        float vaas=max(min(.022-sx,min(Y-.75,.86-Y)),.05-length(vec2(x,Y-.92)));
        uit=vec4(vec3(.055,.045,.040),bin(sl,w));
        uit=mix(uit,vec4(vec3(.24,.13,.06),1.),bin(ta,w));
        uit=mix(uit,vec4(Y>.86?vec3(.42,.10,.06):vec3(.5),1.),bin(vaas,w));
      } else if(n==5||n==4||n==3){
        // boeken en kaarten, doosjes, of flessen
        vec2 m=n==5?vec2(.23,.30):n==4?vec2(.19,.27):vec2(.16,.26);
        float lg=n==5?2.:1.,r=clamp(floor(y/m.y),0.,lg-1.),i=floor(q.x/m.x+r*.5),x=q.x-(i+.5-r*.5)*m.x,Y=y-r*m.y,a=wr(vec2(i,r+z));
        float br=m.x*(n==3?.18:.40),ho=m.y*(.62+.24*a),d=bin(min(br-abs(x),min(Y,ho-Y)),w)*step(.12,a);
        vec3 k=waar(s,a,.4+.6*fract(a*7.));
        k=mix(k,waar(s,fract(a*13.),.9),step(abs(Y/ho-.5-.2*(fract(a*5.)-.5)),.14)*step(abs(x),br*.8));
        k*=.82+.18*step(.012,br-abs(x));
        uit=vec4(k,d);
        if(n==5)uit=mix(uit,vec4(.24,.14,.07,1.),bin(.012-abs(Y),w)*step(.1,y));
      } else if(n==9){
        // kaarten met plaatjes aan draden
        vec2 m=vec2(.40,.34),c=floor(vec2(q.x,q.y-.75)/m),f=vec2(q.x,q.y-.75)-(c+.5)*m;
        float a=wr(c+z),d=bin(min(.155-abs(f.x),.115-abs(f.y)),w)*step(-.5,c.y)*step(c.y,3.5)*step(.1,a);
        float hx=f.x+.05*(a-.5),hb=.055+.045*fract(a*7.),hh=.01+.03*fract(a*13.),nok=hh+max(hb+.012-abs(hx),0.)*(.35+.5*fract(a*19.));
        vec3 k=mix(vec3(.30,.42,.60),vec3(.55,.60,.66),fract(a*5.)*(.5+4.*f.y));
        k=mix(k,vec3(.07,.12,.035)*(1.+fract(a*3.)),step(f.y,-.035+.03*step(.0,sin(f.x*60.+a*20.))*fract(a*11.)));
        k=mix(k,fract(a*17.)<.5?vec3(.27,.12,.07):vec3(.52,.50,.45),step(abs(hx),hb)*step(f.y,hh));
        k=mix(k,fract(a*23.)<.5?vec3(.05,.05,.055):vec3(.30,.10,.05),step(abs(hx),hb+.012)*step(hh,f.y)*step(f.y,nok));
        k=mix(k,vec3(.06,.08,.10),step(abs(abs(hx)-hb*.5),.012)*step(abs(f.y+.012),.014));
        uit=vec4(mix(vec3(.72),k,bin(min(.135-abs(f.x),min(.095-f.y,f.y+.06)),w)),d);
      }
      return uit;
    }
    /** iemand achter de toonbank, vanaf het middel te zien; q = [vanaf het midden, hoogte] */
    vec4 winkelier(vec2 q,float a,float w){
      float x=q.x,y=q.y,h=1.66+.12*a;
      vec3 huid=mix(vec3(.52,.32,.22),vec3(.20,.10,.055),step(.7,fract(a*7.))*.8),haar=mix(vec3(.05,.03,.018),vec3(.26,.17,.08),fract(a*3.));
      float hoofd=length(vec2(x*1.22,y-h+.12))-.115,schouder=length(max(abs(vec2(x,y-h+.62))-vec2(.155,.26),0.))-.055;
      float arm=length(vec2(max(abs(abs(x)-.235)-.012,0.),max(abs(y-h+.60)-.22,0.)))-.042,hals=max(abs(x)-.05,abs(y-h+.27)-.07);
      vec4 uit=vec4(mix(vec3(.10,.11,.14),vec3(.42,.42,.40),step(.5,fract(a*11.))),bin(-min(schouder,arm),w));
      uit.rgb=mix(uit.rgb,vec3(.045,.075,.05),bin(min(.13-abs(x),h-.44-y),w));
      uit=mix(uit,vec4(huid*.8,1.),bin(-hals,w));
      uit=mix(uit,vec4(huid*(.85+.3*smoothstep(-.1,.1,x)),1.),bin(-hoofd,w));
      return mix(uit,vec4(haar,1.),bin(min(.128-length(vec2(x*1.18,y-h+.115)),max(y-h+.075,abs(x)-.075-.2*(h-.12-y))),w));
    }
    /**
     * Kleur van de winkel op een punt van de ruit. o = [vanaf de linkermuur, hoogte], v = kijkrichting met z de winkel in,
     * b = breedte van de winkel (15,5 = zo breed dat je geen zijmuren ziet), z = zaad, hoek = beeldpunt op een meter,
     * ds = afstand tot het glas, dag = daglicht op een wit vlak bij het raam, deur = zonder etalage
     */
    vec3 winkel(int n,vec2 o,vec3 v,float b,float z,float hoek,float ds,vec3 dag,bool deur){
      vec4 M=MUUR[n],F=VLOER[n],C=MEUBEL[n],D=DIEP[n];
      const float H=2.88;
      bool wijd=b>15.4;
      v=mix(v,vec3(1e-4),vec3(lessThan(abs(v),vec3(1e-4))));
      vec3 O=vec3(o,0.),accent=waar(vec4(wr(vec2(z,3.)),0.,.66,.55),.5,.8);
      float tx=wijd?1e4:((v.x>0.?b:0.)-o.x)/v.x,ty=((v.y>0.?H:.03)-o.y)/v.y,tz=D.z/v.z,t=min(min(tx,ty),tz);
      vec3 p=O+v*t,k,licht=vec3(0.);
      float w=hoek*(ds+t);
      // lampen: rijen lichtbakken, of losse hanglampen
      vec2 lm=M.a>.5?vec2(1.7,1.6):vec2(2.4,2.7);
      if(t>=ty&&v.y>0.){
        vec2 q=abs(fract(p.xz/lm)-.5)*lm;
        k=M.rgb*.4+.36;
        licht=vec3(2.5,2.3,1.95)*(M.a>.5?bin(.13-length(q),w):bin(.15-q.x,w)*bin(.62-q.y,w));
      } else if(t>=ty){
        vec2 m=F.a>0.?vec2(F.a):vec2(.15,1.7),g=p.xz/m;
        if(F.a<=0.)g.y+=wr(vec2(floor(g.x),z))*3.;
        vec2 e=(.5-abs(fract(g)-.5))*m;
        k=F.rgb*(.84+.32*wr(floor(g)+z))*(1.-.4*bin(.006-min(e.x,e.y),w)*min(1.,.012/w));
        // onder en naast de meubels is het donkerder
        vec2 bb=max(abs(vec2(mod(p.x-C.x-C.y*.5+C.z*.5,C.z)-C.z*.5,p.z-(D.x+D.y)*.5))-vec2(C.y,D.y-D.x)*.5,0.);
        k*=.45+.55*smoothstep(0.,.7,length(bb));
        // de lampen spiegelen in de vloer
        vec2 r=p.xz-v.xz/min(v.y,-.03)*H,q=abs(fract(r/lm)-.5)*lm;
        licht=vec3(.17,.155,.13)*smoothstep(.55,.0,max(q.x-.15,(q.y-.5)*.5))*step(r.y,D.z);
      } else{
        bool ach=t>=tz;
        vec2 q=ach?p.xy:p.zy;
        k=M.rgb;
        if(q.y<D.w&&(ach||p.z>.9))k=schap(q-vec2(0.,.12),n,z+(ach?0.:5.+step(0.,v.x)),w);
        else{
          k=mix(k,accent,bin(min(q.y-2.22,2.62-q.y),w)*step(.5,D.w));
          if(n==3&&ach){
            // spiegels met licht eromheen
            float x=abs(fract((q.x-1.31)/1.75+.5)-.5)*1.75,e=min(.36-x,min(q.y-.95,2.05-q.y));
            k=mix(k,vec3(.20,.21,.21)+.10*smoothstep(1.,2.,q.y),bin(e,w));
            licht=vec3(1.7,1.5,1.15)*bin(.02-abs(e),w);
          } else if(n==7&&ach){
            // verlichte borden zonder tekst boven de toonbank
            vec2 m=vec2(1.1,.62),g=vec2(q.x-.8,q.y-1.75)/m,f=(fract(g)-.5)*m;
            float bo=bin(min(.51-abs(f.x),.27-abs(f.y)),w)*step(0.,g.y)*step(g.y,1.)*step(0.,g.x)*step(g.x,4.);
            float pl=bin(min(.18-abs(f.x+.27),.2-abs(f.y)),w),re=step(.35,wr(floor(vec2(f.x*9.,f.y*16.))+z))*step(-.02,f.x)*step(abs(f.y),.2);
            licht=bo*mix(mix(vec3(1.25,1.1,.8),waar(WAAR[7],wr(floor(g)),.9)*1.3,pl),vec3(.35,.2,.1),re*(1.-smoothstep(.02,.07,w)));
          } else if(n==9&&ach)k=mix(k,accent*.7,bin(min(.9-abs(q.x-b*.5),min(q.y-1.1,2.1-q.y)),w));
        }
      }
      // meubels: een rij blokken op de vloer. Je ziet de voorkant, de zijkant van het blok ernaast, of de bovenkant
      {
        float a=D.x/v.z;
        vec3 q=O+v*a;
        float c=mod(q.x-C.x,C.z),e=v.x>0.?C.z-c:c<C.y?c-C.y+C.z:c-C.y,m=1e4;
        int kant=0;
        if(n==3){
          // kappersstoelen: voet, zitting en een ronde rug
          float X=c-C.y*.5,bk=max(abs(X)-.13,0.),Y=q.y;
          float d=max(max(min(.035-abs(X),min(Y,.45-Y)),min(.24-abs(X),min(Y,.045-Y))),max(min(.27-abs(X),.075-abs(Y-.49)),.09-length(vec2(bk,max(abs(Y-.80)-.14,0.)))));
          if(d>0.)m=a,kant=1;
        } else if(q.y<C.w&&c<C.y)m=a,kant=1;
        else{
          float as=a+e/abs(v.x),at=(C.w-o.y)/v.y;
          vec3 qs=O+v*as,qt=O+v*at;
          if(qs.z<D.y&&qs.y<C.w)m=as,kant=2;
          if(at>0.&&at<m&&qt.z>D.x&&qt.z<D.y&&mod(qt.x-C.x,C.z)<C.y)m=at,kant=3;
        }
        q=O+v*m;
        if(m<t&&(wijd||q.x>.1&&q.x<b-.1)){
          float nr=floor((q.x-C.x)/C.z+.001);
          t=m;
          w=hoek*(ds+t);
          licht=vec3(0.);
          vec2 u=kant==2?vec2(q.z,q.y):vec2(q.x-C.x,kant==3?q.z:q.y);
          bool balie=C.z>50.;
          if(kant==3)k=balie?vec3(.42,.40,.36):n==2?schap(u,n,z+nr,w)*1.2:vec3(.30,.29,.27);
          else if(balie){
            // toonbank met een vitrine
            k=mix(vec3(.30,.17,.08),M.rgb*.8,step(.5,fract(z*7.)));
            k*=.92+.12*step(.5,fract(u.x*1.2));
            if(u.y>.5&&u.y<C.w-.06&&n!=7)k=schap(u-vec2(0.,.5),n,z+9.,w)*1.25+.03;
            k=mix(k,vec3(.5,.49,.46),bin(u.y-C.w+.05,w));
          } else if(n==3)k=u.y<.4?vec3(.30):vec3(.050,.040,.036)*(1.+.8*smoothstep(.2,-.2,u.x-C.y*.5));
          else if(n==9||n==2)k=u.y>C.w-.05?vec3(.40,.30,.19):vec3(.05,.045,.04);
          else k=schap(u-vec2(0.,.1),n,z+nr*3.+float(kant),w);
          k*=kant==2?.78:1.;
          p=q;
        } else if(C.z>50.&&n!=0&&fract(z*.37)<.8){
          a=(D.y+.35)/v.z;
          q=O+v*a;
          if(a<t){
            w=hoek*(ds+a);
            vec4 e=winkelier(vec2(q.x-C.x-C.y*(.3+.4*fract(z*.61)),q.y),fract(z*.77),w);
            k=mix(k,e.rgb,e.a);
            licht*=1.-e.a;
            if(e.a>.5)p=q;
          }
        }
      }
      // binnen geven de lampen het licht, bij het raam helpt de dag mee; in de hoeken is het donkerder
      float hoekig=.62+.38*smoothstep(0.,.55,min(p.y,H-p.y));
      const vec3 LAMP=vec3(.42,.385,.33);
      vec3 uit=k*(LAMP*(M.a>.5?.8:1.)*hoekig+dag*.8*exp(-.75*p.z))+licht*.7;
      // de etalage: een lage bank met spullen erop
      float a=(n==7?1.5:.5)/v.z;
      vec2 q=o+v.xy*a;
      if(a<t&&n!=0&&!deur&&(wijd||q.x>0.&&q.x<b)){
        w=hoek*(ds+a);
        vec4 e=etalage(n,q,z,w);
        vec3 zon=LAMP*.7+dag;
        uit=mix(uit,e.rgb*zon,e.a);
        if(q.y<.44&&n!=6&&n!=7&&n!=9)uit=mix(M.rgb*.6,accent*.5,step(.5,fract(z*3.)))*zon*(.55+.45*smoothstep(0.,.4,q.y));
      }
      return uit;
    }
  `;
