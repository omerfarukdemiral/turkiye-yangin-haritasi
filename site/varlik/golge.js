import { HAVA_ORTAK, HAVA_KOSE, HAVA_YUZEY, HAVA_SU } from './hava.js';
import { YANIK_GLSL, YANIK_ZEMIN_GLSL } from './yangin.js';
import { AGAC_GOLGE, AGAC_ORTU } from './agac.js';
import { YOL_GLSL } from './yol.js';
// GLSL parçaları: arazi, gökyüzü (ufkun ötesi dahil), il ve ilçe sınırları. Işık ve hava hava.js'ten, yanık zemin yangin.js'ten, ağaç gölgesi agac.js'ten gelir.
// Birim km, x doğu, z güney, y yukarı. Dünya eğriliği bakış merkezine göre parabol olarak uygulanır.
// Skor skalası (doğrusal renk): 0, 0,35, 0,68 ve 1 noktaları. Lejant da aynı sayılardan çizilir.
export const SKALA = [[.44, .125, .070], [.330, .0235, .0165], [.225, .0095, .0110], [.128, .0030, .0110]];     // en koyu uç dağ gölgesinden ayırt edilsin diye siyaha inmez
export const DOGAL = [.240, .218, .178];
const v3 = a => `vec3(${a.map(x => x.toFixed(5)).join(',')})`;
export const ORTAK = `
const float YER=6371.,HA=8.;const vec3 DIS=vec3(.0008,.0013,.0021);
uniform vec3 uKam,uMer,uGunes;uniform float uPus,uPoz,uGece;
float egri(vec2 p){vec2 d=p-uMer.xz;return dot(d,d)/(2.*YER);}
${HAVA_ORTAK}
vec3 ton(vec3 c){c*=uPoz;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=clamp(c,0.,1.);
  return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
float titre(){return (fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;}
`;

export const GOK_V = `uniform mat4 uTers;varying vec3 vD;uniform vec3 uKam;
void main(){vec4 a=uTers*vec4(position.xy,1.,1.);vD=a.xyz/a.w-uKam;gl_Position=vec4(position.xy,1.,1.);}`;
// ofd.works yeşili: yalnız denizin ve boşluğun siyahında, sol üstten çok hafif ışıma
const ISIMA = `uniform vec2 uEkr;vec3 isima(float m){vec2 p=gl_FragCoord.xy/uEkr-vec2(.14,1.02);p.x*=uEkr.x/uEkr.y*.62;return vec3(0.,.631,.608)*.11*exp(-dot(p,p)*2.6)*m;}
`;
export const GOK_F = ORTAK + ISIMA + `varying vec3 vD;
void main(){
  vec3 v=normalize(vD);vec2 o=uKam.xz-uMer.xz;float A=dot(v.xz,v.xz)/(2.*YER),B=v.y+dot(o,v.xz)/YER,C=uKam.y+dot(o,o)/(2.*YER);
  float D=B*B-4.*A*C,tm=-B/(2.*A);vec3 c;
  if(D>0.&&tm>0.){float t=2.*C/(-B+sqrt(D));vec3 p=uKam+v*t;c=puslu(DIS,p);}
  else{
    float km;
    if(tm>0.){float en=max(C-B*B/(4.*A),0.);km=HA*sqrt(6.2832*YER/HA)*exp(-en/HA)*mix(.5,1.,smoothstep(0.,40.,C));}
    else km=HA*exp(-C/HA)/(max(v.y,0.)+.025);
    vec3 G=exp(-BR*uPus*min(km,900.));c=pusRenk(v)*(1.-G);
  }
  gl_FragColor=vec4(ton(c)+isima(1.)+titre(),1.);}`;

const YUK = `uniform highp sampler2D uH0;
float yuk0(vec2 g){vec2 p=clamp(g*96.,vec2(0.),vec2(1920.,768.));vec2 i=min(floor(p),vec2(1919.,767.)),f=p-i;ivec2 k=ivec2(i);
  return mix(mix(texelFetch(uH0,k,0).r,texelFetch(uH0,k+ivec2(1,0),0).r,f.x),mix(texelFetch(uH0,k+ivec2(0,1),0).r,texelFetch(uH0,k+ivec2(1,1),0).r,f.x),f.y);}
float kenar(vec2 g){vec2 e=min(g,vec2(20.,8.)-g);return smoothstep(.02,.5,min(e.x,e.y));}`;

// Sınır çizgileri iki adımdır.
// SINIR_*: düz izdüşümde her noktanın en yakın sınır parçasının numarası, küçük bir ara dokuya.
// CIZGI: arazi gölgelendiricisi o numaradan parçanın uçlarını okur, gerçek yer noktasına uzaklığı ekran pikseline çevirir.
// Çizgi arazinin kendi boyasıdır: dağın arkasından görünmez, titremez, kalınlığı her yakınlıkta aynıdır.
const DUZ = `
uniform mat4 uPV;uniform vec2 uGen,uSinB;uniform float uTy,uOdak;uniform vec4 uS;                  // uS: seçili ilçe, seçili il, imleçteki ilçe, imleçteki il (0 yok)
vec4 duz(vec2 p){vec2 d=p-uMer.xz;vec4 c=uPV*vec4(p.x,uTy-dot(d,d)/12742.,p.y,1.);c.xy*=uGen;return c;}
bool biri(vec2 k,float n){return n>0.&&(k.x==n||k.y==n);}`;
export const SINIR_V = `uniform highp sampler2D uSeg;uniform vec2 uKm;uniform vec3 uMer;uniform int uBas;uniform float uHep;flat varying vec4 vU;flat varying vec4 vN;` + DUZ + `
void main(){
  int id=uBas+gl_InstanceID;ivec2 s=ivec2((id*2)%2048,(id*2)/2048);vec4 e=texelFetch(uSeg,s,0),k=texelFetch(uSeg,s+ivec2(1,0),0);
  bool il=k.z!=k.w,sec=biri(k.xy,uS.x);gl_Position=vec4(2.,2.,2.,1.);vU=vN=vec4(0.);
  if(!il&&uHep<.5&&!sec&&!biri(k.xy,uS.z))return;
  vec4 a=duz((e.xy-vec2(10.,4.))*uKm),b=duz((e.zw-vec2(10.,4.))*uKm);float w0=min(uOdak*.06,.2);if(a.w<w0&&b.w<w0)return;if(a.w<w0)a=mix(a,b,(w0-a.w)/(b.w-a.w));else if(b.w<w0)b=mix(b,a,(w0-b.w)/(a.w-b.w));
  vec2 A=(a.xy/a.w*.5+.5)*uSinB,B=(b.xy/b.w*.5+.5)*uSinB,d=B-A;float L=length(d);d=L>1e-4?d/L:vec2(1.,0.);
  if(max(A.x,B.x)<-5.||max(A.y,B.y)<-5.||min(A.x,B.x)>uSinB.x+5.||min(A.y,B.y)>uSinB.y+5.)return;
  vec2 p=mix(A,B,position.x)+d*(position.x*2.-1.)*4.+vec2(-d.y,d.x)*position.y*4.;
  int n=id+1;vU=vec4(A,B);vN=vec4(float(n&255),float((n>>8)&255),float(n>>16),sec?1.1:il?.7:0.);
  gl_Position=vec4(p/uSinB*2.-1.,0.,1.);}`;
export const SINIR_F = `flat varying vec4 vU;flat varying vec4 vN;
void main(){vec2 p=gl_FragCoord.xy,d=vU.zw-vU.xy;float r=length(p-vU.xy-d*clamp(dot(p-vU.xy,d)/max(dot(d,d),1e-6),0.,1.));if(r>4.)discard;
  gl_FragDepth=(r-vN.w+1.5)/7.;gl_FragColor=vec4(vN.xyz/255.,1.);}`;
const CIZGI = `
uniform highp sampler2D uSeg;uniform sampler2D uSin;uniform vec4 uCz;uniform float uCizgi,uPR;` + DUZ + `
float kap(float m,float h){return 1.-smoothstep(h*uPR-.55,h*uPR+.55,m);}
vec3 sinirCiz(vec3 c,vec2 p,mat2 J,float uzak,float kiyi){                                                     // kiyi: denize yakınlık 0-1
  float kes=smoothstep(8.,14.,uOdak),kara=mix(.45,1.,smoothstep(2.5,6.,uOdak));                                 // yakında: sınır verisi kıyıyı izleyecek kadar ince değildir
  float D=J[0].x*J[1].y-J[1].x*J[0].y;if(abs(D)<1e-14)return c;mat2 JI=mat2(J[1].y,-J[0].y,-J[1].x,J[0].x)/D;      // yer km -> ekran pikseli
  vec4 q=duz(p);if(q.w<min(uOdak*.06,.2))return c;vec2 t=(q.xy/q.w*.5+.5)*uSinB-.5;if(t.x<0.||t.y<0.||t.x>uSinB.x-2.||t.y>uSinB.y-2.)return c;
  ivec2 b=ivec2(t);int son=0;float mS=99.,mI=99.,mU=99.,mG=99.,mO=99.,mD=99.;
  for(int i=0;i<4;i++){
    vec3 r=texelFetch(uSin,b+ivec2(i&1,i>>1),0).rgb*255.+.5;int id=int(r.x)+int(r.y)*256+int(r.z)*65536;if(id==0||id==son)continue;son=id;id--;
    ivec2 s=ivec2((id*2)%2048,(id*2)/2048);vec4 e=texelFetch(uSeg,s,0),k=texelFetch(uSeg,s+ivec2(1,0),0);if(kiyi*(1.-kes)>.5&&min(k.x,k.y)<.5)continue;
    vec2 A=(e.xy-vec2(10.,4.))*uKm,d=(e.zw-vec2(10.,4.))*uKm-A;float L=max(length(d),1e-6);d/=L;float ex=.6*uPR/max(length(JI*d),1e-6);
    float m=length(JI*(A+d*clamp(dot(p-A,d),-ex,L+ex)-p));
    if(biri(k.xy,uS.x))mS=min(mS,m);
    if(biri(k.xy,uS.z))mU=min(mU,m);
    if(k.z!=k.w){if(biri(k.zw,uS.y))mI=min(mI,m);if(biri(k.zw,uS.w))mU=min(mU,m);if(k.z>0.&&k.w>0.)mD=min(mD,m);}
    else if(k.z==uS.y)mO=min(mO,m);else mG=min(mG,m);
  }
  vec3 ak=vec3(.96),ye=vec3(0.,.631,.608);float f=(1.-smoothstep(1.8,3.6,uzak/uOdak))*kara;
  float g=max(max(kap(mG,.5)*.34*uCz.x,kap(mO,.5)*max(.34*uCz.x,.52*uCz.y)),kap(mD,.62)*.55*uCz.x)*f;c=mix(c,ak,g);
  float sZ=uCz.z*kara,sA=sZ*uSecB;c*=1.-.45*max(max(kap(mU,2.1)*uCz.w,kap(mI,2.2)*sZ),kap(mS,2.6)*sA);                        // ince koyu kenar: açık zeminde de okunur
  c=mix(c,mix(ye,ak,uSecB),kap(mI,mix(1.15,.8,uSecB))*sZ*mix(1.,.80,uSecB));
  c=mix(c,ak,kap(mU,.85)*uCz.w*.95);return mix(c,ye,kap(mS,1.35)*sA);}
`;

// Seçili il ve ilçenin dışı kararır. İki maske tek dokunun R ve G kanalındadır. g: kuzeybatı köşeden derece.
const SECIM = `
uniform sampler2D uSecim;uniform vec4 uSecK,uSecK2;uniform float uSecA,uSecB;
float secimKat(vec2 g){
  if(uSecA<=0.)return 1.;vec2 q=(g-uSecK.xy)/uSecK.zw;float m=q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.?texture2D(uSecim,q).r:0.,ic=1.;
  if(uSecB>0.){q=(g-uSecK2.xy)/uSecK2.zw;ic=mix(1.,mix(.60,1.,q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.?texture2D(uSecim,q).g:0.),uSecB);}
  return mix(1.,mix(.38,ic,m),uSecA);}`;
const RENKLER = `
uniform sampler2D uRisk;uniform vec4 uCer;uniform vec2 uKm;uniform float uRiskA,uRiskY,uYk;                 // uRiskY: yakında incelen skor rengi, uYk: ağaç mesafesi 0-1
float lum(vec3 c){return dot(c,vec3(.25,.65,.10));}
vec3 skala(float r){
  vec3 a=${v3(SKALA[0])},b=${v3(SKALA[1])},c=${v3(SKALA[2])},d=${v3(SKALA[3])};
  return r<.35?mix(a,b,smoothstep(.0,.35,r)):r<.68?mix(b,c,(r-.35)/.33):mix(c,d,(r-.68)/.32);}
vec2 riskYer(vec2 g){return vec2((g.x+25.-uCer.x)/(uCer.y-uCer.x),(uCer.w-(43.-g.y))/(uCer.w-uCer.z));}
float geceKat(){return mix(1.,mix(.55,.74,uYk),uGece);}`;
/** Ağaçların son rengi: araziyle aynı skor tonu, seçim, gece, pus ve ton eşlemesi. */
export const AGAC_BITIR = ORTAK + RENKLER + SECIM + `
vec3 agacBitir(vec3 c,vec3 p){
  vec2 g=p.xz/uKm+vec2(10.,4.);float r=texture2D(uRisk,riskYer(g)).r;vec3 s=skala(r);
  c=mix(c,s*lum(c)/max(lum(s),.004),smoothstep(.025,.30,r)*uRiskA*uRiskY*.35);
  return ton(puslu(c*secimKat(g)*geceKat(),p))+titre();}`;

// Arazi yaması. Üç yükseklik düzeyi: genel (uH0), derecelik hücre (uHd), çeyrek derecelik karo (uHd4, yalnız INCE).
// Konum bakış merkezine göredir: en yakında tek duyarlıklı sayının ~10 cm'lik adımı titreme yapmasın.
// vM.x, ince karonun payı: kameradan uzaklaştıkça sıfıra iner. Yamalar bu uzaklıktan sonra bittiği için kenarda yarık ve renk basamağı olmaz.
export const ARAZI_V = `const float YER=6371.;uniform highp sampler2D uHd;uniform vec4 uHuc,uYer,uYo;uniform vec3 uUst;uniform vec2 uKm;uniform float uAb;uniform vec3 uMer,uKam;uniform mat4 uGV;
varying vec2 vC,vG,vVadi;varying vec3 vP,vR;
#ifdef INCE
uniform highp sampler2D uHd4;uniform vec3 uDort;uniform vec4 uInce;varying vec2 vD,vS,vM;                    // uInce: karo payı (4, 8), geçiş uzaklığı (4, 8)
#endif
` + YUK + HAVA_KOSE + `
float ikili(highp sampler2D t,vec2 p){vec2 i=floor(p),f=p-i;ivec2 k=ivec2(i);float a=texelFetch(t,k+ivec2(1,0),0).r,b=texelFetch(t,k+ivec2(0,1),0).r;   // düğümler arası üçgenle, ağın bölünüşüyle aynı
  return f.x+f.y<1.?texelFetch(t,k,0).r*(1.-f.x-f.y)+a*f.x+b*f.y:texelFetch(t,k+1,0).r*(f.x+f.y-1.)+a*(1.-f.y)+b*(1.-f.x);}
void main(){
  vec2 s=position.xy,g=uYer.xy+s*uYer.z;vC=uUst.xy+s*uUst.z;float h=yuk0(g);
  if(uHuc.w>0.)h=mix(h,ikili(uHd,vC*384.+2.),uHuc.w);
  vec2 r=uYo.xy+s*uYo.zw;
#ifdef INCE
  vD=uDort.xy+s*uDort.z;vS=s;float L=length(vec3(r.x-uKam.x+uMer.x,uKam.y,r.y-uKam.z+uMer.z));
  vM=uInce.xy*(1.-smoothstep(uInce.zw*.60,uInce.zw*.97,vec2(L)));
  if(vM.x>0.)h=mix(h,ikili(uHd4,vD*768.+2.),vM.x);
#endif
  h*=kenar(g);vG=g;vVadi=hvVadiOku(g);
  vR=vec3(r.x,h*uAb*.001-dot(r,r)/(2.*YER),r.y);vP=vec3(r.x+uMer.x,vR.y,r.y+uMer.z);
  gl_Position=projectionMatrix*uGV*vec4(vR.x,vR.y-position.z*(.15+uAb*.35)*uYer.w,vR.z,1.);}`;

export const ARAZI_F = ORTAK + ISIMA + `
uniform sampler2D uHarita,uGurultu,uB,uE;
#ifdef INCE
uniform sampler2D uB4,uE4,uB8,uM;uniform vec4 uInceF;varying vec2 vD,vS,vM;                                  // uInceF: maske var mı, maskenin yamadaki yeri
#else
uniform sampler2D uRenk0,uEgim0,uIsik0,uA;
#endif
uniform vec4 uHuc;uniform vec3 uVar;uniform vec2 uMerK;uniform float uAb,uYakin,uDip;                       // uMerK: bakış merkezinin 2 km'ye göre kalanı (ince dokuda duyarlık), uDip: 1 en yakın bakış
varying vec2 vC,vG,vVadi;varying vec3 vP,vR;` + RENKLER + SECIM + YANIK_GLSL + YANIK_ZEMIN_GLSL + `
#ifdef ORMAN
uniform vec2 uAgUzak;uniform float uAgVar;` + AGAC_GOLGE + AGAC_ORTU + `
#endif
` + HAVA_YUZEY + HAVA_SU + CIZGI + YOL_GLSL + `
// Dallanmanın içinde texture2D okunmaz: sınırdaki pikselde türev bozulur, yanlış küçültme düzeyi suya kara beneği koyar.
// Catmull-Rom: karo büyütülürken köşeli bilineer izler kalmasın
vec4 kub(sampler2D t,vec2 uv,float n){
  vec2 p=uv*n-.5,f=fract(p);p=floor(p)+.5;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2;
  vec2 a=(p-1.)/n,b=(p+w2/w)/n,c=(p+2.)/n;
  vec4 s=textureLod(t,vec2(b.x,b.y),0.)*w.x*w.y+textureLod(t,vec2(a.x,b.y),0.)*w0.x*w.y+textureLod(t,vec2(c.x,b.y),0.)*w3.x*w.y+textureLod(t,vec2(b.x,a.y),0.)*w.x*w0.y+textureLod(t,vec2(b.x,c.y),0.)*w.x*w3.y;
  return max(s/(w.x*w.y+(w0.x+w3.x)*w.y+w.x*(w0.y+w3.y)),0.);}
// aynısı eğim için: değer eksi olabilir
vec4 kubE(sampler2D t,vec2 uv,float n){
  vec2 p=uv*n-.5,f=fract(p);p=floor(p);vec2 w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3,a=(p-.5+w1/g0)/n,b=(p+1.5+w3/g1)/n;
  return mix(mix(textureLod(t,b,0.),textureLod(t,vec2(a.x,b.y),0.),g0.x),mix(textureLod(t,vec2(b.x,a.y),0.),textureLod(t,a,0.),g0.x),g0.y);}
float pur(sampler2D t,vec2 uv,vec2 n){                         // B-spline: kaba skor ızgarası yumuşak okunsun
  vec2 p=uv*n-.5,f=fract(p);p=floor(p);vec2 w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3;
  vec2 a=(p-.5+w1/g0)/n,b=(p+1.5+w3/g1)/n;
  return mix(mix(texture2D(t,vec2(b.x,b.y)).r,texture2D(t,vec2(a.x,b.y)).r,g0.x),mix(texture2D(t,vec2(b.x,a.y)).r,texture2D(t,a).r,g0.x),g0.y);}
#ifdef INCE
// Veri pikseli ekranda büyüyünce: iki ölçekte keskinleştirme ve kenarı gürültüyle kırılmış, sınırı net yamalar. qk: sapması büyük konum, k: payı 0-1, kent: en yakında yamaları yumuşatır
vec3 iri(sampler2D t,vec2 q,vec2 qk,vec3 c,float k,float kent){
  vec2 p=qk*768.-.5,i=floor(p),f=clamp((p-i-.5)*2.+.5,0.,1.);vec3 n=textureLod(t,(i+f*f*(3.-2.*f)+.5)/768.,0.).rgb,a=textureLod(t,q,1.4).rgb,b=textureLod(t,q,3.1).rgb;
  c=mix(c,n,.60*k*(1.-kent));vec3 e=(c-a)*.75+(a-b)*.55;float L=lum(e);e=mix(vec3(L)*c/max(lum(c),.01),e,.55);return clamp(c+e*k,c*.45,c*1.7);}
// Eğim boyunca sürülmüş gürültü: dere, sel yarığı, moloz çizgisi. x yükseklik (ortalaması 0), yz eğim
vec3 oluk(vec2 q,vec2 y,float P,float ad,float lo){vec3 s=vec3(0.);for(int i=0;i<6;i++){vec4 t=textureLod(uGurultu,(q+y*(float(i)-2.5)*ad)/P,lo);s+=vec3(t.x,t.zw);}return (s/6.-.5);}
#endif
vec2 yigin(sampler2D t,vec2 uv,float n){float y=clamp(uv.y,.8/n,1.-.8/n)*.5;return vec2(texture2D(t,vec2(uv.x,y)).r,texture2D(t,vec2(uv.x,y+.5)).r);}
void main(){
  vec2 G=vG/vec2(20.,8.);float ayak=length(fwidth(vR.xz))*.7;   // piksel ayak izi, km
  vec4 n0=vec4(.5),n1=n0,n2=n0;vec2 sap=vec2(0.),qb=(vC*750.+9.)/768.;float s1=1.-smoothstep(.07,.17,ayak),s2=1.-smoothstep(.035,.085,ayak);
  if(uYakin>.01){vec2 q=vP.xz;n1=texture2D(uGurultu,q/7.1,-.5);n2=texture2D(uGurultu,mat2(.8,.6,-.6,.8)*q/3.1+.37,-.5);n0=texture2D(uGurultu,mat2(.6,-.8,.8,.6)*q/17.+.11);
    sap=((n1.zw-.5)*.75*s1+(n2.zw-.5)*1.1*s2)*uYakin/768.;}                             // uydu pikselinin içinde kalan sapma: büyütülen kenarlar kırılır
#ifdef INCE
  // ince karo tam örtünce üst düzey okunmaz
  float ana=step(vM.x,.999);vec3 pay=vec3(0.,ana,ana);vec4 k=vec4(0.);
  vec3 ort=textureLod(uB,qb,4.).rgb;vec2 eg=vec2(0.),isk=eg;
#else
  vec3 pay=uVar*vec3(1.-smoothstep(.50,.95,ayak),1.,1.-smoothstep(.26,.55,ayak));pay.y*=1.-smoothstep(.50,.95,ayak);   // uzakta genel dokuya dön: benek olmaz
  vec4 k=texture2D(uRenk0,G);if(pay.x>0.)k=mix(k,texture2D(uA,(vC*375.+4.5)/384.),pay.x);
  vec3 ort=texture2D(uRenk0,G,4.5).rgb;if(pay.y>0.)ort=mix(ort,textureLod(uB,qb,4.).rgb,pay.y);
  vec2 ce=yigin(uEgim0,G,1536.);ce=(ce*255.-128.)/127.;vec2 eg=.25*ce/(1.-min(abs(ce),.97));vec2 isk=yigin(uIsik0,G,1536.);
#endif
  if(pay.y>0.){vec2 q=qb+sap;vec4 kk=texture2D(uB,q);if(ayak<.11)kk=kub(uB,q,768.);
    kk.rgb=max(kk.rgb+(kk.rgb-texture2D(uB,q,2.2).rgb)*.32*(1.-smoothstep(.05,.16,ayak)),kk.rgb*.4);kk.a=ayak<.11?kub(uB,q-sap*.8,768.).a:kk.a;k=mix(k,kk,pay.y);}
  if(pay.z>0.){vec4 e=texture2D(uE,(vC*384.+2.5)/389.);eg=mix(eg,e.xy,pay.z);isk=mix(isk,e.zw,pay.z);}
  float m4=0.,yer=0.,od=0.,bitki=0.,insan=0.,Lz=lum(ort);
#ifdef INCE
  m4=vM.x;
  if(m4>0.){
    if(uInceF.x>0.){vec2 t=uInceF.yz+vS*uInceF.w;od=texture2D(uM,vec2(t.x*750.+9.,t.y*750.+9.)/vec2(768.,1152.)).r*m4;bitki=texture2D(uM,vec2(t.x*375.+4.5,772.5+t.y*375.)/vec2(768.,1152.)).r;insan=texture2D(uM,vec2(t.x*375.+388.5,772.5+t.y*375.)/vec2(768.,1152.)).r;}
    float irP=1.;
#ifdef ORMAN
    irP=1.-.70*smoothstep(.12,.6,od)*(1.-uAgVar);                                       // ağaçlar henüz yokken orman, büyütülmüş piksel lekesi gibi durmasın
#else
    irP=1.-.70*smoothstep(.12,.6,od);
#endif
    float m8=vM.y,yk0=1.-smoothstep(.0045,.013,ayak),kn=insan*.55*(1.-smoothstep(.0012,.0032,ayak));vec2 kir2=yk0>0.?((texture2D(uGurultu,vP.xz/1.7+.6).zw-.5)*1.5+(texture2D(uGurultu,vP.zx/.41+.2).zw-.5)*1.5)/768.*mix(1.,.45,insan):vec2(0.),q=(vD*750.+9.)/768.+sap;vec4 kk=vec4(0.);
    if(m8<1.){kk=texture2D(uB4,q);if(ayak<.030)kk=kub(uB4,q,768.);kk.rgb=max(kk.rgb+(kk.rgb-texture2D(uB4,q,2.).rgb)*.30*(1.-smoothstep(.012,.045,ayak)),kk.rgb*.4);if(ayak<.030)kk.a=kubE(uB4,q-sap*.8,768.).a;if(yk0>0.)kk.rgb=iri(uB4,q,q+kir2,kk.rgb,yk0*irP,kn);}
    if(m8>0.){q=(vS*750.+9.)/768.+sap;vec4 b=texture2D(uB8,q);if(ayak<.015)b=kub(uB8,q,768.);b.rgb=max(b.rgb+(b.rgb-texture2D(uB8,q,2.).rgb)*.30*(1.-smoothstep(.006,.022,ayak)),b.rgb*.4);if(ayak<.015)b.a=kubE(uB8,q-sap*.8,768.).a;if(yk0>0.)b.rgb=iri(uB8,q,q+kir2*1.6,b.rgb,yk0*irP,kn);kk=mix(kk,b,m8);}
    Lz=max(Lz,m4*lum(textureLod(uB4,(vD*750.+9.)/768.,3.6).rgb));k=mix(k,kk,m4);q=(vD*768.+2.5)/773.;vec4 e=texture2D(uE4,q);if(ayak<.012)e=kubE(uE4,q,773.);eg=mix(eg,e.xy,m4);isk=mix(isk,e.zw,m4);
    yer=m4*(1.-smoothstep(.0035,.011,ayak));                                             // 1: piksel birkaç metre, uydu verisi bitti
  }
#endif
  float hy=clamp(G.y,.001,.999)/3.;vec3 hr=vec3(texture2D(uHarita,vec2(G.x,hy)).r,texture2D(uHarita,vec2(G.x,hy+.33333)).r,texture2D(uHarita,vec2(G.x,hy+.66667)).r);
  float uz=hr.z*hr.z*400.;float ulke=(hr.x*255.-128.)/127.*20.;
  float bizde=smoothstep(-2.6,.25,ulke);
  float kd=(k.a*255.-128.)/127.*8.;if(yer>0.)kd+=(.125+(texture2D(uGurultu,vP.xz/.31+.7).x-.5)*.055+(texture2D(uGurultu,vP.zx/.057).x-.5)*.030)*yer;      // en yakında: bir iki piksellik su parçaları (~10 m payla) çizilmez, kıyı düzensizleşir
  float su=1.-smoothstep(-1.,1.,kd/max(fwidth(kd)*.75,mix(.16,mix(.055,.012,yer),m4)));
  float deniz=smoothstep(.08,.24,hr.y);
  float egim=length(eg);vec3 alb=k.rgb;float Lk=lum(alb);
  {float e=max(Lk,.004),g=(1.-smoothstep(.10,.24,Lk))*max(smoothstep(-.06,.12,(alb.b-alb.g)/e),smoothstep(.35,.70,(alb.r-alb.g)/e))*(1.-su)*uYakin;alb=mix(alb,ort*Lk/max(lum(ort),.004),g*.9);}     // koyu yamaçta mor, kızıl ve camgöbeği uydu gürültüsüdür: renk çevreden, parlaklık pikselden
  float orman=smoothstep(.015,.075,(alb.g-alb.r*.93)/max(Lk+.03,.05))*(1.-smoothstep(.10,.22,Lk))*(1.-su);

  // Uydu pikselinden ince ölçek: doku yalnız parlaklığı ve küçük kabartıyı kırar. Gerçek ince veri geldikçe payı azalır.
  float ince=uYakin*(1.-su);vec2 ek=vec2(0.);float kir=1.,az=(1.-.50*m4)*(1.-.35*yer);
  if(ince>.01){
    ek+=((n0.zw-.5)*.50+(n1.zw-.5)*.62*s1+(n2.zw-.5)*.60*s2)*(egim*1.10+.010)*az;
    if(pay.y>.5||m4>0.){vec2 b=qb;float t=.8/768.;vec2 f=vec2(0.);if(pay.y>.5)f=vec2(lum(texture2D(uB,b+vec2(t,0.)).rgb)-lum(texture2D(uB,b-vec2(t,0.)).rgb),lum(texture2D(uB,b-vec2(0.,t)).rgb)-lum(texture2D(uB,b+vec2(0.,t)).rgb));   // uydudaki parlaklık kırığı: dere, kaya, orman kenarı
#ifdef INCE
      b=(vD*750.+9.)/768.;if(m4>0.&&yer<1.)f=mix(f,vec2(lum(texture2D(uB4,b+vec2(t,0.)).rgb)-lum(texture2D(uB4,b-vec2(t,0.)).rgb),lum(texture2D(uB4,b-vec2(0.,t)).rgb)-lum(texture2D(uB4,b+vec2(0.,t)).rgb)),m4*(1.-yer));
#endif
      ek+=f*.10/(lum(ort)+.05);}
    ek+=((n1.zw-.5)*.08*s1+(n2.zw-.5)*.20*s2)*orman*az;                                  // taç örtüsünün pürüzü
    kir=1.+(((n1.x-.5)*.24*s1+(n1.y-.42)*.34*s1+(n2.y-.42)*.62*s2)*mix(.36,1.,orman)+(n0.x-.5)*.12)*az;
    kir=mix(1.,kir,ince);ek*=ince;
  }
  alb*=clamp(kir,.35,1.8);alb=mix(vec3(lum(alb)),alb,1.-.16*uYakin*(1.-.7*uYk));
  float orUz=0.,orAlt=0.,orD=smoothstep(.02,.40,orman)*uYk;float sag=(smoothstep(.06,.26,Lz)*.82+smoothstep(.24,.60,Lz)*.18)*max(uYk,.34*uYakin)*(1.-su);              // sag: açık renkli yerde (tuz, kar, bozkır, kent) yakın pozlama ve dolgu düşer
#ifdef INCE
  // ---- en yakın: eğime ve örtüye bağlı kaya, toprak, ot. Yapaydır, uydu renginin çevresinde oynar.
  if(yer>0.&&su<1.){
    vec2 q=vP.xz;vec4 a=texture2D(uGurultu,q/1.9+.13),b=texture2D(uGurultu,mat2(.8,.6,-.6,.8)*q/.43),d=texture2D(uGurultu,mat2(.6,-.8,.8,.6)*q/.107+.4);
    float acik=1.-smoothstep(.15,.6,od),dogal_=1.-insan,L=lum(alb),sd=1.-.30*smoothstep(.20,.45,L);
    vec2 yd=vec2(-eg.x,eg.y)/max(egim,1e-3);float lo=log2(max(ayak*512.,1e-3)),yam=smoothstep(.05,.30,egim)*(1.-.85*max(smoothstep(.15,.34,L),insan));                                    // yd: yokuş aşağı
    vec3 o1=oluk(q,yd,2.9,.022,max(lo-log2(2.9)-.5,0.)),o2=oluk(q+7.3,yd,.74,.007,max(lo-log2(.74)-.5,0.));o1.x-=.0;float ol=(o1.x*1.5+o2.x*1.1)*yam;
    float kaya=smoothstep(.46,.86,egim+(a.x-.5)*.50+ol*.9+(b.x-.5)*.30)*acik*(1.-insan*.8);
    float ye=smoothstep(-.10,.10,(a.x-.5)*.8+(n2.x-.5)*.7+(b.x-.5)*.35-ol*.6),kume=smoothstep(.40,.62,a.y*.5+n2.y*.35+(b.x-.5)*.5-ol*.5);           // ye: toprak ile kuru ot arasındaki sınır, kume: çalının toplandığı yer
    float cali=smoothstep(.42,.70,b.y*.62+d.y*.38)*kume*mix(.30,1.,bitki)*acik*(1.-kaya)*dogal_;
    vec4 g1=texture2D(uGurultu,mat2(.6,.8,-.8,.6)*q/.92+.21);float cy=abs(g1.x-.5)*2.,sel=(1.-smoothstep(.02,.16,cy))*smoothstep(.02,.10,egim)*acik;                 // sel: yağmurun açtığı ince yarıklar
    float t=1.+sd*((a.x-.5)*.40+(g1.y-.42)*.42+(b.x-.5)*.52+(d.x-.5)*.68+(d.z-.5)*.70+(b.w-.5)*.55)*mix(.72,1.,dogal_)+ol*1.15*sd-sel*.20;
    vec3 y=alb*max(t,.25);y=mix(y*vec3(1.05,1.,.94),y*vec3(.84,.90,.70),ye*.62*dogal_);
    y=mix(y,mix(vec3(L),alb,.45)*vec3(1.05,1.03,1.)*(.80+ol*1.5+(b.x-.5)*.75+(d.x-.5)*.95+(d.z-.5)*.8),kaya*.85);y=mix(y,alb*vec3(.40,.47,.33)*(.8+.7*d.x),cali*.80);
    y=mix(y,mix(vec3(lum(y)),y,.62),insan);                                                                                                                 // tarla ve yerleşim nötre yakın
    if(uDip>0.){                                                                          // en yakın bakış: çakıl, dökülmüş ibre, kuru ot lekesi. Bir uydu pikseli burada bütün ekranı kaplar
      vec2 w=vR.xz+uMerK;float ag=1.-smoothstep(.00025,.0012,ayak),ag2=1.-smoothstep(.00008,.00034,ayak);vec4 e1=texture2D(uGurultu,w/.04),e2=texture2D(uGurultu,w.yx/.0125+.3),e3=texture2D(uGurultu,w/.005+.6);
      float leke=smoothstep(.42,.60,a.y*.35+b.x*.40+e1.x*.45-.10),cak=smoothstep(.60,.74,e2.x*.55+e3.x*.5)*ag2,iz=smoothstep(.45,.62,b.y*.5+e1.y*.5);
      vec3 z=y*(1.+((e1.x-.5)*.75*ag+(e2.x-.5)*.85*ag2+(e3.x-.5)*.60*ag2)*sd);z=mix(z,z*vec3(.74,.80,.58),leke*.75*dogal_*ag);z=mix(z,z*vec3(1.16,1.06,.86),iz*.45*dogal_*ag);z=mix(z,vec3(lum(z))*vec3(1.55,1.48,1.36),cak*(.25+.55*kaya)*dogal_);
      y=mix(y,z,uDip);ek+=((e1.zw-.5)*.34*ag+(e2.zw-.5)*.42*ag2+(e3.zw-.5)*.30*ag2)*uDip*mix(.4,1.,dogal_)*yer;}
    alb=mix(alb,max(y,.004),yer*(1.-su));ek+=(((g1.zw-.5)*.20+(b.zw-.5)*.24+(d.zw-.5)*.42)*mix(.6,1.5,kaya)*mix(.60,1.,dogal_)*sd+(o1.yz*.50+o2.yz*.38)*yam*mix(.9,1.3,kaya))*yer*(1.-su);
#ifdef ORMAN
    {vec4 e1=texture2D(uGurultu,(vR.xz+uMerK)/.04),e2=texture2D(uGurultu,(vR.zx+uMerK.yx)/.0125);vec3 h=mix(vec3(.098,.070,.043),vec3(.060,.066,.030),smoothstep(.42,.62,b.x*.5+e1.x*.5))*(.65+.7*d.x)*mix(1.,.45+1.1*e2.x,uDip*(1.-smoothstep(.00008,.00034,ayak)));alb=mix(alb,h,smoothstep(.15,.7,od)*.72*uAgVar*(1.-agacUzakPay(vP,uKam,uAgUzak))*yer);}   // orman tabanı: ibre döküntüsü ve yosun
#endif
  }
#ifdef ORMAN
  {float p=agacUzakPay(vP,uKam,uAgUzak),o=smoothstep(.12,.6,od)*(1.-su);orUz=o*p*uAgVar;orAlt=o*(1.-p)*uAgVar;float g=1.-smoothstep(.006,.020,ayak);
    if(orUz>0.){float l0=lum(uAgOrtRenk),ge=orUz*(1.-smoothstep(.85,1.52,distance(vP,uKam)/uAgUzak.y));vec3 h=uAgOrtRenk*.80*clamp(pow(lum(alb)/l0,.30),.75,1.25);alb=mix(alb,h,ge*.92);if(g>0.)alb*=mix(vec3(1.),agacOrtu(vP.xz*1000.),orUz*g*.9);}orD=max(orD,o*uAgVar);}   // ağaçların bittiği uzaklıkta aynı ormanın dokusu
#endif
#endif

  alb*=1.-.30*orD*(1.-smoothstep(0.,.5,orUz));                                         // uzak orman: ağaçların kendi gölgesi kadar koyulaşır, ağaca geçişte ton atlamaz
  // ---- risk: uydunun parlaklık dokusu korunur, tonu skora göre kırmızıya döner
  float r=pur(uRisk,riskYer(vG),vec2(1220.,407.));
  float doku=clamp(pow((lum(alb)+.010)/(lum(ort)+.010),mix(.95,1.25,uYakin)),.28,2.3);
  float od_=1.-.85*orD;vec3 dogal=mix(alb,vec3(lum(alb)),.18*od_);dogal=mix(dogal,${v3(DOGAL)}*doku,.30*od_);                              // orman, ağaçlara yaklaşınca kendi renginde kalır
  vec3 riskli=mix(dogal,skala(r)*mix(1.,doku,mix(.94,.45,uRiskY)),smoothstep(.025,.30,r)*mix(.94,.89,uYakin)*(1.-.6*orD*(1.-smoothstep(.10,.30,r))));
  {float l=max(lum(riskli),.003);riskli*=mix(1.,clamp(lum(alb)/l,.6,2.2),(1.-uRiskY)*.9);}             // renk solarken parlaklık uydununkine döner: karışım çamurlaşmaz
  alb=mix(alb,mix(alb,riskli,uRiskY),uRiskA*bizde);
  vec3 yn=yanikOku(vP.xz)*bizde*(1.-su);alb=yanikZemin(alb,yn,vP.xz);
  alb=mix(vec3(.0110,.0120,.0138),alb,bizde);

  // ---- ışık
  vec2 g=(eg+ek)*uAb;vec3 n=normalize(vec3(-g.x,1.,g.y));vec3 go=hvGolge(isk.x*isk.x*.7,mix(.050,.026,uYakin));
  float kos=pow(isk.y,mix(1.6,1.1,smoothstep(1.5,3.,uAb)));vec3 v=normalize(uKam-vP);
#ifdef ORMAN
  if(uAgVar>0.){float s=mix(agacGolge(vP+uAgGs*.0004,1.2,1.-.62*orAlt),agacGolge(vP+uAgGs*.0004,3.5,1.-.62*orAlt),.4);go*=mix(1.,s,uAgVar*(1.-orUz));kos*=mix(1.,.62,orAlt*(1.-yn.r*.7));}
#endif
  float hr_=smoothstep(.025,.30,r)*uRiskA*uRiskY*bizde;vec3 c=alb*(hvIsik(n,go,kos,1.)+(hvRiskDolgu(hr_,go)+vec3(.42,.38,.29)*uYk*(1.-.75*sag)+vec3(.30,.27,.27)*uGece*(1.-uYk))*kos);
  c+=alb*orman*(1.-yer)*vec3(.27,.22,.15)*pow(1.-max(dot(n,v),0.),2.)*go;                          // taç kenarında ışık

  // ---- su
  if(su>.001){
    float d=max(hr.y*255.-70.,0.)/185.;d=d*d*3500.;
    float ld=log2(1.+d/12.)/8.2;                                                          // 0 yüzey, 1 ~3500 m
    vec3 s=mix(vec3(.0100,.0500,.0620),vec3(.0065,.0290,.0480),smoothstep(0.,.45,ld));s=mix(s,vec3(.0030,.0120,.0270),smoothstep(.36,.98,ld));
    s=mix(s,vec3(.024,.056,.058),exp(min(kd,0.)*.9)*.22*bizde);s*=1.+(texture2D(uGurultu,vP.xz/61.).x-.5)*.22;                                         // kıyı sığlığı
    vec3 gl=mix(k.rgb*.30,vec3(.005,.017,.024),.55);s=mix(gl,s,deniz);
    s=mix(s*.35,s,mix(smoothstep(-9.,.5,ulke),1.,deniz));
    vec4 d1=texture2D(uGurultu,vP.xz/34.+.2),d2=texture2D(uGurultu,vP.zx/7.3);vec2 dl=(d1.zw-.5)*.020+(d2.zw-.5)*.035*uYakin;
    float ya=1.-smoothstep(.004,.030,ayak);if(ya>0.)dl+=((texture2D(uGurultu,vP.xz/.83).zw-.5)*.045+(texture2D(uGurultu,vP.zx/.21+.3).zw-.5)*.055)*ya;      // yakında küçük dalga; durağandır
    vec3 sn=normalize(vec3(dl,1.).xzy);
    c=mix(c,hvSu(s,sn,v,go),su);
  }
  c*=secimKat(vG)*geceKat()*(1.-.74*sag);{float L=lum(c),f=max(L-.26,0.);c*=mix(1.,(L-f+f/(1.+1.5*f))/max(L,1e-4),uYakin*(1.-su));}c+=yanikIsik(yn,alb,vP.xz,ayak);
  vec2 e=min(vG,vec2(20.,8.)-vG);c=mix(DIS,c,smoothstep(.0,.75,e.x)*smoothstep(.47,.80,e.y)*smoothstep(150.,6.,uz));   // z9 yükseklik kapsamı 35,46-42,55 K
  gl_FragColor=vec4(ton(hvPus(c,vP,hvVadi(vVadi,vP)*(1.-su)*bizde*hvRiskPus(hr_),go))+isima(max(su*deniz,1.-bizde))+titre(),1.);
  if(uYolA.x+uYolA.y>0.&&bizde>.02)gl_FragColor.rgb=yolCiz(gl_FragColor.rgb,vR.xz,mat2(dFdx(vR.xz),dFdy(vR.xz)),length(vP-uKam),secimKat(vG)*mix(1.,.62,uGece)*bizde,smoothstep(.1,1.,uRiskY)*(1.-su));
  if(uCizgi>0.)gl_FragColor.rgb=sinirCiz(gl_FragColor.rgb,vP.xz,mat2(dFdx(vR.xz),dFdy(vR.xz)),length(vP-uKam),1.-smoothstep(4.,7.,kd));
}`;
