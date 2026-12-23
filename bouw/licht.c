// Strooilicht voor het hele dorp: per plek stralen de scene in, met een terugkaatsing van zon en hemel.
// gcc -O3 -march=native -ffast-math -fopenmp licht.c -o licht -lm
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#include <omp.h>
#define R .5f
static int NX,NY;static float *H,*HG,*LO,*HI,*S,*T,*AO;static unsigned char *G;static float SKY[32][64][3];
static const float EZ[3]={10.5f,7.45f,4.5f},ZON[3]={-.8440f,-.3758f,.3827f},EU[3]={2.05f,2.12f,2.20f};   // x oost, y noord, z omhoog
static const float GA[4][3]={{.150f,.130f,.112f},{.095f,.150f,.024f},{.020f,.024f,.014f},{.24f,.165f,.125f}};
static const float WA[3]={.27f,.185f,.145f},DA[3]={.11f,.078f,.060f},HA[3]={.10f,.18f,.024f},LB[3]={.25f,.37f,.045f};
static inline float zonvrij(float x,float y,float z){int i=(int)x,j=(int)y;if(i<0||j<0||i>=NX||j>=NY)return 1.f;if(z<S[j*NX+i])return 0.f;float t=z/ZON[2]/R;int a=(int)(x-ZON[0]*t),b=(int)(y-ZON[1]*t);return a<0||b<0||a>=NX||b>=NY?1.f:T[b*NX+a];}
static inline void straal(float x,float y,float z,const float *d,float jit,float *o){   // x,y in cellen, z in m
    float tr=1.f;o[0]=o[1]=o[2]=0;float t=.12f+.35f*jit;float dx=d[0]/R,dy=d[1]/R,dz=d[2];float vz=z;
    for(int k=0;k<120;k++){
        float ds=fmaxf(.34f,t*.075f);float X=x+dx*t,Y=y+dy*t,Z=z+dz*t;
        if(Z>26.f||t>110.f)break;int i=(int)floorf(X),j=(int)floorf(Y);if(i<0||j<0||i>=NX||j>=NY){if(Z<=0){for(int c=0;c<3;c++)o[c]+=tr*GA[1][c]*.31831f*(EZ[c]*ZON[2]+EU[c]);return;}t+=ds;vz=Z;continue;}
        int q=j*NX+i;float h=H[q];
        if((Z<h&&h>.05f)||(Z<HG[q]&&HG[q]>.05f)){ // muur, dak of haag
            int haag=!(Z<h&&h>.05f);float hh=haag?HG[q]:h;const float *a=haag?HA:(vz>=hh?DA:WA);float s=zonvrij(X-dx*ds*1.2f,Y-dy*ds*1.2f,fmaxf(Z,.1f));float ns;
            if(vz>=hh)ns=ZON[2]*.9f;else{float l=sqrtf(d[0]*d[0]+d[1]*d[1])+1e-5f;ns=fmaxf(0.f,-(d[0]*ZON[0]+d[1]*ZON[1])/l);}
            for(int c=0;c<3;c++)o[c]+=tr*a[c]*.31831f*(EZ[c]*s*ns+EU[c]*(vz>=hh?.85f:.55f));return;}
        if(Z<=0.f){float s=zonvrij(X,Y,.05f);const float *a=GA[G[q]&3];float ao=AO[q];for(int c=0;c<3;c++)o[c]+=tr*a[c]*.31831f*(EZ[c]*ZON[2]*s+EU[c]*ao);return;}
        if(Z>LO[q]&&Z<HI[q]){float ab=1.f-expf(-.17f*ds);float dd=HI[q]-Z;float lit=.85f*expf(-.17f*1.35f*.55f*dd/ZON[2])*(Z>S[q]?1.f:0.f),am=.12f+.80f*expf(-.17f*dd);
            for(int c=0;c<3;c++)o[c]+=tr*ab*LB[c]*.31831f*(EZ[c]*lit*.55f+EU[c]*am);tr*=1.f-ab;if(tr<.02f)return;}
        vz=Z;t+=ds;}
    if(d[2]>0){float az=atan2f(d[0],d[1]);int i=(int)((az/6.2831853f+1.f)*64.f)&63,j=(int)((1.f-asinf(d[2])*.63662f)*32.f);j=j>31?31:j<0?0:j;for(int c=0;c<3;c++)o[c]+=tr*SKY[j][i][c];}
    else for(int c=0;c<3;c++)o[c]+=tr*GA[1][c]*.31831f*(EZ[c]*ZON[2]+EU[c]);
}
static unsigned rs;static inline float rnd(unsigned *s){*s^=*s<<13;*s^=*s>>17;*s^=*s<<5;return (*s&0xffffff)/16777216.f;}
static void *lees(const char *p,size_t n){FILE *f=fopen(p,"rb");void *b=malloc(n);if(!f||fread(b,1,n,f)!=n){fprintf(stderr,"fout %s\n",p);exit(1);}fclose(f);return b;}
static void schrijf(const char *p,void *b,size_t n){FILE *f=fopen(p,"wb");fwrite(b,1,n,f);fclose(f);}
int main(int c_,char **v){
    char p[300];const char *D=v[1];NX=atoi(v[2]);NY=atoi(v[3]);size_t n=(size_t)NX*NY;
    #define L_(naam,t) (sprintf(p,"%s/%s",D,naam),(t*)lees(p,n*sizeof(t)))
    H=L_("H",float);HG=L_("HG",float);LO=L_("LO",float);HI=L_("HI",float);S=L_("S",float);T=L_("T",float);AO=L_("AO",float);G=L_("G",unsigned char);sprintf(p,"%s/SKY",D);{float *s=lees(p,32*64*3*4);memcpy(SKY,s,sizeof SKY);}
    // 1. grond op halve meter: licht op een vlak naar boven. twee ronden
    int NR=atoi(v[4]);float (*C)[3]=malloc(NR*12);
    for(int ronde=0;ronde<2;ronde++){
        float *U=malloc(n*12);int nr=ronde?NR:NR/3;
        #pragma omp parallel for schedule(dynamic,8)
        for(int j=0;j<NY;j++){unsigned s=j*7919u+13u+ronde*977u;for(int i=0;i<NX;i++){size_t q=(size_t)j*NX+i;float *u=U+q*3;u[0]=u[1]=u[2]=0;if(H[q]>.6f){u[1]=-1;continue;}
            float a0=rnd(&s)*6.2831853f,z0=.06f+(HG[q]>.1f?HG[q]:0.f);for(int k=0;k<nr;k++){float r2=(k+rnd(&s))/nr,a=a0+k*2.3999632f,r=sqrtf(r2),d[3]={r*cosf(a),r*sinf(a),sqrtf(1.f-r2)+1e-3f},o[3];straal(i+.5f,j+.5f,z0,d,rnd(&s),o);for(int c=0;c<3;c++)u[c]+=o[c];}
            for(int c=0;c<3;c++)u[c]*=3.14159265f/nr;}}
        #pragma omp parallel for
        for(int j=0;j<NY;j++)for(int i=0;i<NX;i++){size_t q=(size_t)j*NX+i;float w=0,m=0;for(int b=-1;b<2;b++)for(int a=-1;a<2;a++){int x=i+a,y=j+b;if(x<0||y<0||x>=NX||y>=NY)continue;float g=U[((size_t)y*NX+x)*3+1];if(g<0)continue;w+=g;m+=1;}if(m>0)AO[q]=w/m/EU[1];else AO[q]=.5f;}
        if(ronde){sprintf(p,"%s/uit_grond",D);schrijf(p,U,n*12);}free(U);fprintf(stderr,"grond %d\n",ronde);}
    // 2. volume: om de 2 m, drie hoogten, zes richtingen
    int M=4,VX=NX/M,VY=NY/M,NV=atoi(v[5]);float hh[3]={1.1f,4.2f,9.f};size_t vn=(size_t)VX*VY*3;float *W=calloc(vn*6*3,4);float (*Q)[3]=malloc(NV*12);for(int k=0;k<NV;k++){float z=1.f-2.f*(k+.5f)/NV,r=sqrtf(1.f-z*z),a=k*2.3999632f;Q[k][0]=r*cosf(a);Q[k][1]=r*sinf(a);Q[k][2]=z;}
    #pragma omp parallel for schedule(dynamic,2) collapse(2)
    for(int l=0;l<3;l++)for(int j=0;j<VY;j++){unsigned s=(j+l*4001)*7919u+77u;for(int i=0;i<VX;i++){float *w=W+((size_t)(l*VY+j)*VX+i)*18;
        // kies een vrije cel binnen het vak
        int bi=-1,bj=0;float best=1e9;for(int b=0;b<M;b++)for(int a=0;a<M;a++){int x=i*M+a,y=j*M+b;size_t q=(size_t)y*NX+x;if(H[q]>hh[l]-.25f||HG[q]>hh[l]-.05f)continue;float e=fabsf(a-1.5f)+fabsf(b-1.5f)+rnd(&s)*.1f;if(e<best){best=e;bi=x;bj=y;}}
        if(bi<0){w[1]=-1;continue;}
        float a0=rnd(&s)*6.2831853f,ca=cosf(a0),sa=sinf(a0);for(int k=0;k<NV;k++){float d[3]={Q[k][0]*ca-Q[k][1]*sa,Q[k][0]*sa+Q[k][1]*ca,Q[k][2]},o[3];straal(bi+.5f,bj+.5f,hh[l],d,rnd(&s),o);
            float f[6]={d[0],d[1],-d[0],-d[1],d[2],-d[2]};for(int e=0;e<6;e++)if(f[e]>0)for(int c=0;c<3;c++)w[e*3+c]+=o[c]*f[e];}
        for(int e=0;e<18;e++)w[e]*=4.f*3.14159265f/NV;}}
    sprintf(p,"%s/uit_vol",D);schrijf(p,W,vn*18*4);fprintf(stderr,"volume %d x %d\n",VX,VY);return 0;}
