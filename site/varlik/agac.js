// Orman: kodla üretilen ağaçlar, tohumlu yerleştirme, örneklenmiş çizim.
// Bir ağaç üç yoldan çizilir: en yakında gerçek geometri, sonra aynı modelin 64 yönden pişirilmiş görüntüsü (düzlem), en uzakta zemin dokusu.
// Ağaçlar her zaman gerçek ölçülüdür; uzaktan görünsün diye büyütülmez. Yer ve boy gözlem değildir: verilen yoğunluk işlevinden türetilir.
// Kullanım için dosyanın sonundaki agacKur açıklamasına bak.
import * as T from './three/three.module.js';

const kis = (v, a, b) => Math.max(a, Math.min(b, v)), kar = (a, b, t) => a + (b - a) * t, yum = (a, b, v) => { const t = kis((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const zar = t => () => { t = t + 0x6D2B79F5 | 0; let x = Math.imul(t ^ t >>> 15, 1 | t); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
function karma(x, z, k) { let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(z, 0x165667b1) ^ Math.imul(k, 0x9e3779b1); h = Math.imul(h ^ h >>> 15, 0x85ebca6b); h = Math.imul(h ^ h >>> 13, 0xc2b2ae35); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
function dalga(x, z, k) { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return kar(kar(karma(i, j, k), karma(i + 1, j, k), u), kar(karma(i, j + 1, k), karma(i + 1, j + 1, k), u), v); }

import { MODEL_SAYI, SUTUN, SATIR, KAYA_MODEL, YANIK_MODEL, OT_MODEL, YAKIN_SAYI, TUR, TURLER, modelUret, surgunDokusu } from './bitki.js';
const KARMA = karma, DALGA = dalga, YARICAP = .62, N = 8;             // YARICAP: birim modeli saran kürenin yarıçapı; N x N yön

/* ================================================================== GLSL */
const YON = `
const float AGN=${N}.;
vec2 okt(vec3 d){d/=abs(d.x)+abs(d.y)+abs(d.z);return vec2(d.x+d.z,d.x-d.z);}
vec3 okc(vec2 e){vec2 t=vec2(e.x+e.y,e.x-e.y)*.5;return normalize(vec3(t.x,1.-abs(t.x)-abs(t.y),t.y));}
vec3 yonAl(vec2 k){return okc(k/(AGN-1.)*2.-1.);}
void eksen(vec3 f,out vec3 r,out vec3 u){r=normalize(cross(abs(f.y)>.999?vec3(0.,0.,-1.):vec3(0.,1.,0.),f));u=cross(f,r);}`;
const PIS_V = YON + `
uniform float uSira;in vec3 position;in vec3 normal;in vec4 renk;in vec2 uv;out vec3 vN;out vec4 vC;out float vD;out vec2 vS;
void main(){int i=gl_InstanceID;vec2 k=vec2(float(i%${N}),float(i/${N}));vec3 f=yonAl(k),r,u;eksen(f,r,u);
  vec3 p=(position-vec3(0.,.5,0.))/${YARICAP};vec3 q=vec3(dot(p,r),dot(p,u),dot(p,f));vN=vec3(dot(normal,r),dot(normal,u),dot(normal,f));vC=renk;vS=uv;vD=q.z*.5+.5;
  gl_Position=vec4((k+.5+q.xy*.5*.985)/AGN*2.-1.,-q.z*.95,1.);}`;
const PIS_F = `precision highp float;in vec3 vN;in vec4 vC;in float vD;in vec2 vS;uniform sampler2D uSurgun;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
void main(){vec3 ton=vec3(1.);if(vS.x>=0.){vec4 t=texture(uSurgun,vS);if(t.a<.42)discard;ton=t.rgb;}vec3 n=normalize(vN);if(n.z<-.2)n=normalize(vec3(n.xy,-.2-n.z*.3));o0=vec4(sqrt(clamp(vC.rgb*ton*3.,0.,1.)),1.);o1=vec4(n.xy*.5+.5,vC.a,vD);}`;

// Zemin ve ağaç gölgelendiricisinin ortak gölge işlevi. p dünya birimindedir. 1 güneşli, 0 gölgede. Haritanın kenarına ve ağaçların bittiği uzaklığa doğru ort değerine döner: orada gölgeyi düşüren ağaç yoktur, sırttaki ağaçların kilometrelerce uzağa düşen gölgesi de güneşin yarı gölgesinde silinir.
export const AGAC_GOLGE = `
uniform highp sampler2DShadow uAgGol;uniform vec3 uAgGolM;uniform vec4 uAgGolO;uniform vec3 uAgGr,uAgGu,uAgGs;
float agacGolge(vec3 p,float yay,float ort){
  vec3 d=p-uAgGolM;vec3 q=vec3(dot(d,uAgGr),dot(d,uAgGu),-dot(d,uAgGs))*uAgGolO.xxy;float k=max(abs(q.x),abs(q.y));k=max(smoothstep(.60,.99,k),smoothstep(.55,.95,distance(p,cameraPosition)*uAgGolO.w));if(k>=1.||uAgGolO.w<=0.)return ort;
  q=q*.5+.5;float t=uAgGolO.z*yay;float s=texture(uAgGol,q+vec3(t*.9,t*.35,0.))+texture(uAgGol,q+vec3(-t*.35,t*.9,0.))+texture(uAgGol,q+vec3(-t*.9,-t*.35,0.))+texture(uAgGol,q+vec3(t*.35,-t*.9,0.));
  return mix(s*.25,ort,k);}`                                        // uAgGolO.w: 1 / ağaçların bittiği uzaklık, 0 gölge haritası yok;

// Uzaktaki orman örtüsü: gerçek ağaçların tepeden, aynı güneşle çizilmiş 239 m'lik döşenebilir görüntüsü. Ortalaması 1 olan çarpan döner; m metre cinsinden yer.
export const AGAC_ORTU = `
uniform sampler2D uAgOrtu;uniform vec3 uAgOrtRenk;                               // uAgOrtRenk: ormanın eşdeğer yüzey rengi (düz zeminde, doğrusal)
float agacUzakPay(vec3 p,vec3 kam,vec2 uzak){return smoothstep(uzak.x*.72,mix(uzak.x,uzak.y,.45),distance(p,kam));}      // zeminde örtü dokusunun payı: ağaçlar seyrelmeden hemen önce belirir
vec3 agacOrtu(vec2 m){vec3 a=texture2D(uAgOrtu,vec2(m.x,-m.y)/${(4.6 * 52).toFixed(1)}).rgb,b=texture2D(uAgOrtu,mat2(.94,.34,-.34,.94)*vec2(m.x,-m.y)/${(4.6 * 52 * 1.31).toFixed(1)}+.37).rgb,o=textureLod(uAgOrtu,vec2(.5),12.).rgb;
  a*=a/(o*o);b*=b/(o*o);return mix(vec3(1.),mix(a,b,smoothstep(.35,.65,texture2D(uAgOrtu,m/3100.,-1.).g/o.g*.5)),.55);}`;

const YER_V = YON + `
//YANIK
attribute vec4 aP,aQ,aR,aY;uniform float uAgAb,uAgBirim,uAgEgri,uAgYanik,uAgYakin;uniform vec2 uAgUzak;uniform vec3 uAgMer,uAgKam;
vec3 yy;vec4 tint;float yanma,tane;
float rst(float k){return fract(aQ.y*k*17.31+aQ.w*k*5.77+aP.w*.731*k);}
vec3 kok(){vec3 p=vec3(aP.x,aP.z*uAgAb,aP.y);vec2 w=(modelMatrix*vec4(p,1.)).xz-uAgMer.xz;p.y-=dot(w,w)*uAgEgri/uAgBirim;return p;}
void hazirla(vec3 dunya,out float olcek,out float uzak){
  uzak=distance(dunya,uAgKam);float e=rst(1.);yanma=smoothstep(e*.72,e*.72+.28,aY.x*uAgYanik*agacYanik(dunya.xz));
  olcek=smoothstep(0.,.10,(1.-smoothstep(uAgUzak.x,uAgUzak.y,uzak))*1.1-aQ.w);
  olcek*=(1.-smoothstep(.55,.8,yanma)*step(.70,rst(3.)))*agacYol(dunya);                       // yananların bir kısmı devrilmiştir
  tint=vec4(aR.rgb*2.,aR.a);tane=smoothstep(.05,.5,yanma);}
vec2 egil(float y){return (aY.zw-.5)*.34*y;}
float modelNo(){float m=floor(aQ.x*255.+.5);return yanma>.5&&abs(m-${KAYA_MODEL}.)>.5&&m<${OT_MODEL - 1}.5?${YANIK_MODEL}.+step(.5,rst(5.)):m;}
mat2 dondur(){float a=aQ.y*6.2832,c=cos(a),s=sin(a);return mat2(c,-s,s,c);}`;
const RENK_F = `
varying vec4 vTint;varying vec3 vW;varying vec3 vEk;                            // vEk: güneş payı, yanma, ağaç içindeki yükseklik
uniform vec3 uAgKam,uAgGun,uAgGok;uniform float uAgBirim;` + AGAC_GOLGE + `
vec3 agacRenk(vec3 alb,vec3 n,float ao,vec3 p,float y){
  float yap=smoothstep(.0,.02,alb.g*1.02-alb.r*.86);alb*=vTint.rgb;alb=mix(alb,vec3(.085,.040,.017)*(.55+ao*.8),vEk.y*yap*.92);
  vec3 v=normalize(uAgKam-p);float s=agacGolge(p+(uAgGs*.55+n*.35)*uAgBirim,1.1,.60)*vEk.x;
  float nl=dot(n,uAgGs),d=max(nl*.86+.14,0.),gec=pow(max(dot(-v,uAgGs),0.),2.)*.55*yap*(1.-vEk.y);
  float ic=mix(vTint.a,1.,smoothstep(.25,.95,y));
  vec3 gun=uAgGun*s*(d*mix(.55,1.,ao)+gec*vec3(1.2,1.1,.45)*ao),gok=uAgGok*mix(ao,1.,.18)*ic*(.55+.75*max(n.y*.6+.4,0.));
  return alb*(gun+gok+vec3(.110,.098,.062)*ao*ic);}`;

const DUZLEM_V = YER_V + `
uniform float uGolGec,uAgDis[${MODEL_SAYI}];uniform vec3 uAgGs;varying vec2 vU;flat varying vec2 vKose;flat varying vec3 vR,vT,vF;varying vec4 vTint;varying vec3 vW;varying vec3 vEk;flat varying float vDr;
void main(){
  vec3 b=kok();vec4 w0=modelMatrix*vec4(b+vec3(0.,aP.w*.5,0.),1.);float ol,uz;hazirla(w0.xyz,ol,uz);
  if(uGolGec<.5&&uz<uAgYakin*(.9+.2*rst(2.)))ol=0.;
  gl_Position=vec4(2.,2.,2.,1.);if(ol<=0.)return;
  float m=modelNo();
  vec3 s=aP.w*ol*vec3((.72+aQ.z*.56),1.,(.72+aQ.z*.56));mat2 D=dondur();
  vec3 d=uGolGec>.5?uAgGs:normalize(uAgKam-w0.xyz);vec3 dl=d;dl.xz=D*d.xz;dl=normalize(dl/s);dl.y=max(dl.y,.0);
  vec2 k=clamp(floor((okt(dl)*.5+.5)*(AGN-1.)+.5),0.,AGN-1.);vec3 f=yonAl(k),r,u;eksen(f,r,u);
  float ds=uAgDis[int(m)];vec2 kb=position.xy*min(vec2(ds,.54*abs(u.y)+ds*length(u.xz))/${YARICAP},1.);   // kartın boş kenarı kırpılır: çizilen piksel yarıya iner
  vec3 q=(r*kb.x+u*kb.y)*${YARICAP}+vec3(0.,.5,0.);vec3 g=q*s;g.xz=g.xz*D+egil(g.y);     // v*D = D'nin devriği ile çarpım
  vec3 yer=b+g;vR=r;vT=u;vF=f;vR.xz=r.xz*D;vT.xz=u.xz*D;vF.xz=f.xz*D;
  vW=(modelMatrix*vec4(yer,1.)).xyz;vDr=${YARICAP}*aP.w*ol;
  vec2 mk=vec2(mod(m,${SUTUN}.),floor(m/${SUTUN}.));vKose=(mk*AGN+k);vU=kb*.5*.985+.5;
  vTint=tint;vEk=vec3(aY.y,tane,q.y);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(yer,1.);
  if(uGolGec<.5){vec4 on=projectionMatrix*modelViewMatrix*vec4(yer+d*vDr*.55,1.);gl_Position.z=on.z/on.w*gl_Position.w;}
}`;
const DUZLEM_F = RENK_F + `
uniform sampler2D uAgA,uAgB;uniform float uAgHuc;varying vec2 vU;flat varying vec2 vKose;flat varying vec3 vR,vT,vF;flat varying float vDr;
//BASLIK
void main(){
  vec2 q=vU*uAgHuc;vec2 gx=dFdx(q),gy=dFdy(q);float lod=max(.5*log2(max(max(dot(gx,gx),dot(gy,gy)),1e-8)),0.);
  vec2 uv=(vKose+clamp(vU,.012,.988))/(AGK);vec4 a=texture2D(uAgA,uv,-.35);
  float al=a.a*(1.+lod*.16);
#ifdef GOLGE
  if(al<.42)discard;vec4 b=texture2D(uAgB,uv,-.35);float dr=(b.a/max(a.a,.05)-.5)*2.;gl_FragDepth=gl_FragCoord.z-dr*vDr*uAgBirim*uAgGolO.y*.5;gl_FragColor=vec4(1.);
#else
  al=mix(clamp((al-.42)/max(fwidth(al),.02)+.5,0.,1.),smoothstep(.10,.72,al),smoothstep(1.,3.,lod));if(al<.06)discard;
  vec4 b=texture2D(uAgB,uv,-.35)/max(a.a,.02);a.rgb/=max(a.a,.02);vec3 alb=a.rgb*a.rgb/3.;
  vec2 n2=clamp(b.xy*2.-1.,-1.,1.);float nz=sqrt(max(1.-dot(n2,n2),.0));vec3 n=normalize(vR*n2.x+vT*n2.y+vF*nz);
  vec3 p=vW+vF*(b.a*2.-1.)*vDr*uAgBirim;
  vec3 c=agacRenk(alb,n,b.z,p,vEk.z+vF.y*(b.a*2.-1.)*${YARICAP});
  gl_FragColor=vec4(agacBitir(c,p),al);
#endif
}`;
const GEO_V = YER_V + `
attribute vec4 renk;uniform float uModel;varying vec2 vS;varying vec4 vC;varying vec3 vN;varying vec4 vTint;varying vec3 vW;varying vec3 vEk;
void main(){
  vec3 b=kok();vec4 w0=modelMatrix*vec4(b+vec3(0.,aP.w*.5,0.),1.);float ol,uz;hazirla(w0.xyz,ol,uz);
  float m=modelNo();if(m>${OT_MODEL - 1}.5)ol*=1.-smoothstep(.1,.4,yanma);
  gl_Position=vec4(2.,2.,2.,1.);if(ol<=0.||uz>=uAgYakin*(.9+.2*rst(2.))||abs(m-uModel)>.5)return;
  float en=.72+aQ.z*.56;vec3 g=position*aP.w*ol*vec3(en,1.,en),n=normal;mat2 D=dondur();g.xz=g.xz*D+egil(g.y);n.xz=n.xz*D;
  vW=(modelMatrix*vec4(b+g,1.)).xyz;vN=n;vC=renk;vS=uv;vTint=tint;vEk=vec3(aY.y,tane,position.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(b+g,1.);}`;
const GEO_F = RENK_F + `varying vec4 vC;varying vec3 vN;varying vec2 vS;uniform sampler2D uSurgun;
//BASLIK
void main(){vec3 ton=vec3(1.);float al=1.;if(vS.x>=0.){vec4 t=textureGrad(uSurgun,vS,dFdx(vS)*.7,dFdy(vS)*.7);ton=t.rgb;al=clamp((t.a-.42)/max(fwidth(t.a),.06)+.5,0.,1.);if(al<.08)discard;}
  gl_FragColor=vec4(agacBitir(agacRenk(vC.rgb*ton,normalize(vN),vC.a,vW,vEk.z),vW),al);}`;

/* ================================================================== kurulum
await agacKur(R, secenek) -> orman
  secenek.dur()            iş dilimleri arasında beklenecek söz (isteğe bağlı): kurulum karelere bölünür. Verilmezse tek seferde biter
  R                       THREE.WebGLRenderer (alfa kapsaması için antialias açık olmalı; autoClear kapalı da olabilir)
  secenek.birim           bir metre kaç dünya birimi (harita km kullanır: 0.001)
  secenek.yukseklik(x,z)  zemin yüksekliği, metre (abartısız). x, z dünya birimi.
  secenek.yogunluk(x,z)   0-1 orman örtüsü. Tarla, yol, su ve yerleşimde 0 olmalı.
  secenek.cali(x,z)       0-1 çalı örtüsü (isteğe bağlı)
  secenek.tur(x,z,h,z0)   TUR numarası; h metre, z0 0-1 rastgele sayı: karışık orman için eşik olarak kullan
  secenek.yaniklik(x,z)   0-1 (isteğe bağlı; yanikAyarla ile sonradan değişir)
  secenek.yanikGLSL       'float agacYanik(vec2 xz){...}' (isteğe bağlı): yanıklık köşede ayrıca okunur, yangın sırası ağaca da yansır
  secenek.hazir(x0,z0,x1,z1) false dönerse karo henüz kurulmaz: yükseklik ya da maske inmemiştir (isteğe bağlı)
  secenek.zemin(x,z)      [r,g,b] yerin doğrusal rengi: kaya ve otun tonu (isteğe bağlı)
  secenek.ot(x,z)         0-1 doğal, insan yüzeyi olmayan yer: ot, eğrelti ve kaya (isteğe bağlı)
  secenek.isik(x,z)       0-1 arazi gölgesi: 0 dağ gölgesinde (isteğe bağlı)
  secenek.renk(x,z)       [r,g,b] çarpan, 1 = değişmez; uydu tonuna yaklaştırmak için (isteğe bağlı)
  secenek.gunes           güneşe doğru birim vektör; gunRenk, gokRenk: doğrusal ışık şiddeti [r,g,b]
  secenek.bitirGLSL       'vec3 agacBitir(vec3 c, vec3 p){...}' ve gereken bildirimler: pus, gece ve ton eşleme burada
  secenek.yolGLSL         'float agacYol(vec3 p){...}' (isteğe bağlı): 0 dönen yere ağaç çizilmez
  secenek.uniforms        bitirGLSL'in kullandığı uniform nesneleri
  secenek.dunyaYaricap    dünya birimiyle; verilirse aynı eğrilik uygulanır (merkez guncelle ile gelir)
  secenek.kalite          'yuksek' | 'orta' | 'telefon'
*/
const KALITE = {
  yuksek: { huc: 96, golge: 4096, uzak: [.50, .26], sik: 1, geo: 1000, orta: 3600, geoPx: 2.9, butce: 12, alt: 40000 },
  orta: { huc: 64, golge: 2048, uzak: [.70, .38], sik: 1, geo: 500, orta: 1500, geoPx: 4, butce: 4, alt: 9000 },
  telefon: { huc: 64, golge: 1024, uzak: [.60, .36], sik: .8, geo: 180, orta: 1500, geoPx: 3.4, butce: 7, alt: 0 },
};
const HUC = 4.6, KN = 52, KARO = HUC * KN;                           // yerleştirme hücresi, karo kenarı (240 m)

const AGAC_ZEMIN_V = 'varying vec3 vP;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}', AGAC_ZEMIN_F = AGAC_GOLGE + 'varying vec3 vP;uniform vec3 uAgGun,uAgGok;void main(){gl_FragColor=vec4(sqrt(clamp(4.*vec3(.066,.048,.030)*(uAgGun*uAgGs.y*agacGolge(vP,1.2,.4)+uAgGok*.42),0.,1.)),1.);}';
export async function agacKur(R, S) {
  const dur = S.dur || (() => null);                                 // iş dilimleri arasında beklenir
  const Q = { ...KALITE[S.kalite || 'yuksek'], ...S.ayar }, birim = S.birim || 1, tohum = S.tohum || 1, grup = new T.Group(), u = value => ({ value }), gs = new T.Vector3(...(S.gunes.toArray ? S.gunes.toArray() : S.gunes)).normalize();
  const gr = new T.Vector3(0, 1, 0).cross(gs).normalize(), gu = gs.clone().cross(gr);
  const U = {
    uAgAb: u(1), uAgBirim: u(birim), uAgEgri: u(S.dunyaYaricap ? .5 / S.dunyaYaricap : 0), uAgYanik: u(0), uAgYakin: u(0), uAgUzak: u(new T.Vector2(1, 2)), uAgMer: u(new T.Vector3()), uAgKam: u(new T.Vector3()),
    uAgGun: u(new T.Vector3(...(S.gunRenk || [2.75, 2.48, 2.1]))), uAgGok: u(new T.Vector3(...(S.gokRenk || [.22, .245, .285]))), uAgGs: u(gs), uAgGr: u(gr), uAgGu: u(gu), uAgGol: u(null), uAgGolM: u(new T.Vector3()), uAgGolO: u(new T.Vector4(1, 1, 1 / Q.golge, 0)),
    uAgA: u(null), uAgB: u(null), uAgDis: u([]), uAgOrtu: u(null), uAgOrtRenk: u(new T.Vector3(.03, .035, .014)), uAgHuc: u(Q.huc), ...(S.uniforms || {}),
  };
  const durum = () => ({ rt: R.getRenderTarget(), ac: R.autoClear, renk: R.getClearColor(new T.Color()), alfa: R.getClearAlpha() }), geri = d => { R.setRenderTarget(d.rt); R.autoClear = d.ac; R.setClearColor(d.renk, d.alfa); };

  /* ---- modeller ve yön atlası */
  const MODEL = [], bosKamera = new T.Camera(); for (let i = 0; i < YAKIN_SAYI; i++) { MODEL.push(modelUret(i)); MODEL[i].kur(); await dur(); }
  const sd = surgunDokusu(S.kalite === 'telefon' ? 256 : 512), surgun = new T.DataTexture(sd.veri, sd.en, sd.boy); surgun.mipmaps = sd.duzey; surgun.generateMipmaps = false; surgun.minFilter = T.LinearMipmapLinearFilter; surgun.magFilter = T.LinearFilter; surgun.anisotropy = 4; surgun.needsUpdate = true; U.uSurgun = u(surgun); await dur();
  const geometri = (m, sade = 0) => { const v = m.kur(sade), g = new T.InstancedBufferGeometry(); for (const [a, q, n] of [['position', v.p, 3], ['normal', v.n, 3], ['renk', v.c, 4], ['uv', v.uv, 2]]) g.setAttribute(a, new T.BufferAttribute(q, n)); g.setIndex(new T.BufferAttribute(v.i, 1)); return g; };
  U.uAgDis.value = MODEL.slice(0, MODEL_SAYI).map(m => Math.min(m.dis * 1.06 + .02, YARICAP)); let rtA;
  await (async function pisir() {
    const h = Q.huc, sahne = new T.Scene(), ara = new T.WebGLRenderTarget(N * h * 2, N * h * 2, { count: 2, samples: 4, generateMipmaps: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter });
    rtA = new T.WebGLRenderTarget(SUTUN * N * h, SATIR * N * h, { count: 2, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, depthBuffer: false }); for (const t of rtA.textures) t.anisotropy = 2;
    const mat = new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: { uSira: u(0), uSurgun: U.uSurgun }, vertexShader: 'precision highp float;' + PIS_V, fragmentShader: PIS_F, side: T.DoubleSide, blending: T.NoBlending });
    const ucgen = new T.BufferGeometry(); ucgen.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const kop = new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: { a: u(null), b: u(null) }, vertexShader: 'in vec3 position;out vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'precision highp float;in vec2 v;uniform sampler2D a,b;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;void main(){o0=texture(a,v);o1=texture(b,v);}', depthTest: false, depthWrite: false, blending: T.NoBlending }), ks = new T.Scene(), km = new T.Mesh(ucgen, kop); km.frustumCulled = false; ks.add(km);
    rtA.scissorTest = true;
    for (const m of MODEL.slice(0, MODEL_SAYI)) {
      const d = durum(); R.autoClear = false; R.setClearColor(0, 0); const g = geometri(m); g.instanceCount = N * N;
      const me = new T.Mesh(g, mat); me.frustumCulled = false; sahne.add(me); R.setRenderTarget(ara); R.clear(); R.render(sahne, bosKamera); sahne.remove(me); g.dispose();
      const x = (m.no % SUTUN) * N * h, y = Math.floor(m.no / SUTUN) * N * h; rtA.viewport.set(x, y, N * h, N * h); rtA.scissor.set(x, y, N * h, N * h); kop.uniforms.a.value = ara.textures[0]; kop.uniforms.b.value = ara.textures[1]; R.setRenderTarget(rtA); R.render(ks, bosKamera); geri(d); await dur();
    }
    ara.dispose(); mat.dispose(); kop.dispose(); ucgen.dispose(); U.uAgA.value = rtA.textures[0]; U.uAgB.value = rtA.textures[1];
  })();

  /* ---- gereçler */
  const baslik = S.bitirGLSL || 'vec3 agacBitir(vec3 c,vec3 p){return c;}', yanikBas = (S.yanikGLSL || 'float agacYanik(vec2 p){return 1.;}') + (S.yolGLSL || 'float agacYol(vec3 p){return 1.;}'), kose = v => v.replace('//YANIK', yanikBas), dolgu = f => f.replace('//BASLIK', baslik).replace(/AGK/g, `vec2(${SUTUN * N}.,${SATIR * N}.)`);
  const gDuz = new T.ShaderMaterial({ uniforms: { ...U, uGolGec: u(0) }, vertexShader: kose(DUZLEM_V), fragmentShader: dolgu(DUZLEM_F), alphaToCoverage: true, side: T.DoubleSide });
  const gGol = new T.ShaderMaterial({ uniforms: { ...U, uGolGec: u(1), uAgGol: u(null) }, defines: { GOLGE: 1 }, vertexShader: kose(DUZLEM_V), fragmentShader: dolgu(DUZLEM_F), side: T.DoubleSide });
  const kare = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]);
  const HAM = 'vec3 agacBitir(vec3 c,vec3 p){return sqrt(clamp(c*4.,0.,1.));}', ORT_ZEMIN = [AGAC_ZEMIN_V, AGAC_ZEMIN_F], gOrt = [new T.ShaderMaterial({ uniforms: { ...U }, vertexShader: kose(DUZLEM_V), fragmentShader: DUZLEM_F.replace('//BASLIK', HAM).replace(/AGK/g, `vec2(${SUTUN * N}.,${SATIR * N}.)`), alphaToCoverage: true, side: T.DoubleSide }), new T.ShaderMaterial({ uniforms: { ...U }, vertexShader: ORT_ZEMIN[0], fragmentShader: ORT_ZEMIN[1] })];
  /* gölgelendiriciler ilk çizimden önce arka planda derlenir; örnekleri yaşadığı sürece aynı program yeniden derlenmez */
  async function derle(l) { const s = new T.Scene(), g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(kare, 3)); for (const m of l) s.add(new T.Mesh(g, m)); await R.compileAsync(s, bosKamera); }
  if (S.dur) await derle([gDuz, gGol, ...gOrt]);

  /* ---- yerleştirme */
  const KM = KN + 4, bx = new Float32Array(KM * KM), bz = new Float32Array(KM * KM), br = new Float32Array(KM * KM), bo = new Float32Array(KM * KM), bt = new Int8Array(KM * KM), by = new Float32Array(KM * KM), bs = new Float32Array(KM * KM);
  let yanikF = S.yaniklik || null;
  /* aynı tür kümelenir (meşcere): üç ağaçtan biri bağımsız, kalanı 60-150 m'lik lekelerden seçilir. Dönen sayı 0-1 arasında eşit dağılıma yakındır */
  const mescere = (ci, cj, x, z, D) => { const q = KARMA(ci, cj, tohum + 4); if (D || KARMA(ci, cj, tohum + 32) < .34) return q; const v = DALGA(x / 150, z / 150, tohum + 33) * .62 + DALGA(x / 57, z / 57, tohum + 34) * .38, t = (v - .5) / .19; return kis(1 / (1 + Math.exp(-1.7 * t)) + (q - .5) * .10, 0, .9999); };
  function karoVeri(kx, kz, D) {                                     // D: döşenebilir örnek yama (düz zemin, tam örtü)
    const sar = v => D ? (v % KN + KN) % KN : v, karma = (a, b, c) => KARMA(sar(a), sar(b), c), dalga = D ? () => .5 : DALGA, F = D || S;
    const i0 = kx * KN, j0 = kz * KN, ox = i0 * HUC, oz = j0 * HUC;
    const EG = []; if (F.ot) for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) EG.push(F.yukseklik((ox + (i - .5) * 4 * HUC) * birim, (oz + (j - .5) * 4 * HUC) * birim));      // kaba eğim: kaya dik yerde sıklaşır
    const egimAt = (i, j) => { const p = Math.min(14, i >> 2), q = Math.min(14, j >> 2), k = q * 16 + p; return Math.hypot(EG[k + 1] - EG[k], EG[k + 16] - EG[k]) / (4 * HUC); };
    for (let j = 0, k = 0; j < KM; j++) for (let i = 0; i < KM; i++, k++) {
      const ci = i0 + i - 2, cj = j0 + j - 2, x = (ci + karma(ci, cj, tohum)) * HUC, z = (cj + karma(ci, cj, tohum + 1)) * HUC, wx = x * birim, wz = z * birim; bx[k] = x - ox; bz[k] = z - oz; bt[k] = -1; br[k] = 0;
      const d = F.yogunluk(wx, wz) * (1 - .85 * yum(.66, .82, dalga(x / 17, z / 17, tohum + 20))); let cali = 0, kaya = 0;
      if (karma(ci, cj, tohum + 2) >= d * Q.sik) { cali = F.cali ? F.cali(wx, wz) : 0; if (karma(ci, cj, tohum + 3) >= cali * Q.sik) { if (!F.ot || karma(ci, cj, tohum + 30) >= (.006 + .20 * yum(.34, .85, egimAt(i, j))) * yum(.32, .62, dalga(x / 31, z / 31, tohum + 31)) * 1.6 || F.ot(wx, wz) < .35) continue; kaya = 1; } }
      const h = by[k] = F.yukseklik(wx, wz), tr = kaya ? TUR.KAYA : cali > 0 ? TUR.CALI : F.tur ? F.tur(wx, wz, h, mescere(ci, cj, x, z, D), 1 - yum(.25, .65, d)) : 0, t = TURLER[tr], yas = dalga(x / 85, z / 85, tohum + 5) * .6 + dalga(x / 27, z / 27, tohum + 6) * .4, q = karma(ci, cj, tohum + 7);
      const b = kar(t.boy[0], t.boy[1], kis(.72 * yas + .62 * q * q - .12 + .16 * (q - .5), 0, 1)) * kar(.8, 1, Math.min(1, d * 1.2 + (cali > 0 ? 1 : 0))); bt[k] = tr; bo[k] = b; br[k] = b * t.en * (.86 + .28 * karma(ci, cj, tohum + 8)); bs[k] = t.sik * (.72 + .58 * dalga(x / 48, z / 48, tohum + 21) ** 2);
    }
    const o = []; for (let j = 2; j < KN + 2; j++) for (let i = 2; i < KN + 2; i++) {
      const k = j * KM + i; if (bt[k] < 0) continue; const t = TURLER[bt[k]], ci = i0 + i - 2, cj = j0 + j - 2; let kal = true, kap = 0;
      for (let q = -2; q <= 2 && kal; q++) for (let p = -2; p <= 2; p++) { const m = k + q * KM + p; if (m === k || bt[m] < 0) continue; const dx = bx[m] - bx[k], dz = bz[m] - bz[k], D = Math.sqrt(dx * dx + dz * dz), s = (br[m] + br[k]) * bs[k]; if (D < s && (br[m] > br[k] || br[m] === br[k] && m > k)) { kal = false; break; } if (bo[m] > bo[k] * .8) kap += Math.max(0, 1 - D / (s * 2.2)) * Math.min(bo[m] / bo[k], 1.6); }
      if (kal) o.push([k, ci, cj, kap, karma(ci, cj, tohum + 9)]);
    }
    o.sort((a, b) => a[4] - b[4]); const n = o.length, P = new Float32Array(n * 4), A = new Uint8Array(n * 4), B = new Uint8Array(n * 4), C = new Uint8Array(n * 4), s8 = v => kis(Math.round(v * 127.5), 0, 255); let alt = 1e9, ust = -1e9;
    for (let i = 0; i < n; i++) {
      const [k, ci, cj, kap] = o[i], t = TURLER[bt[k]], x = bx[k], z = bz[k], h = by[k], r = f => karma(ci, cj, tohum + f), wx = (x + ox) * birim, wz = (z + oz) * birim, m = t.model[Math.min(t.model.length - 1, Math.floor(r(10) * t.model.length))], M = MODEL[m], g = (br[k] / bo[k]) / t.en; alt = Math.min(alt, h); ust = Math.max(ust, h);
      P.set([x, z, h - .25, bo[k] / M.cal], i * 4); A.set([m, Math.floor(r(11) * 256), kis(Math.round((g - .72) / .56 * 255), 0, 255), Math.floor(i / n * 255)], i * 4);
      const top = dalga((x + ox) / 130, (z + oz) / 130, tohum + 12), is = .80 + .22 * top + (r(13) - .5) * .42, si = (r(14) - .5) * .22 + (top - .5) * .16, hasta = r(15) < .007 ? 1 : 0, u = F.renk && bt[k] !== TUR.KAYA ? F.renk(wx, wz) : null, tas = bt[k] === TUR.KAYA, zr = tas && F.zemin ? F.zemin(wx, wz) : null, a = tas ? (zr ? zr.map((v, q) => kis(kar([.185, .172, .150][q], v, .55) / [.185, .172, .150][q], .3, 1.6) * (.86 + .28 * r(13))) : [1, 1, 1]) : [is * (1 + si + hasta * .38), is * (1 + hasta * .05), is * (1 - si * .25 - hasta * .3)];
      B.set([s8(a[0] * (u ? u[0] : 1)), s8(a[1] * (u ? u[1] : 1)), s8(a[2] * (u ? u[2] : 1)), Math.round(255 * Math.max(.38, 1 / (1 + .55 * kap)))], i * 4);
      C.set([yanikF && !D ? Math.round(kis(yanikF(wx, wz), 0, 1) * 255) : 0, F.isik ? Math.round(kis(F.isik(wx, wz), 0, 1) * 255) : 255, Math.round(r(16) * 255), Math.round(r(17) * 255)], i * 4);
    }
    return { n, P, A, B, C, ox, oz, alt, ust };
  }
  const KAROLAR = new Map(); let agacSay = 0;
  function karoKur(kx, kz) {
    const v = karoVeri(kx, kz), k = { kx, kz, v, m: null, son: 0 }; KAROLAR.set(kx + '_' + kz, k); agacSay += v.n; if (!v.n) return k;
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(kare, 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aP', new T.InstancedBufferAttribute(v.P, 4)); for (const [a, d] of [['aQ', v.A], ['aR', v.B], ['aY', v.C]]) g.setAttribute(a, new T.InstancedBufferAttribute(d, 4, true)); g.instanceCount = v.n; g.boundingSphere = new T.Sphere();
    k.m = new T.Mesh(g, gDuz); k.m.scale.setScalar(birim); k.m.position.set(v.ox * birim, 0, v.oz * birim); k.g = new T.Mesh(g, gGol); k.g.scale.copy(k.m.scale); k.g.position.copy(k.m.position); k.m.renderOrder = k.g.renderOrder = 2; grup.add(k.m); golSahne.add(k.g); return k;
  }
  function karoSil(ad) { const k = KAROLAR.get(ad); KAROLAR.delete(ad); agacSay -= k.v.n; if (k.m) { grup.remove(k.m); golSahne.remove(k.g); k.m.geometry.dispose(); } }

  /* ---- yakın geometri: model başına tek örneklenmiş çizim */
  const golSahne = new T.Scene(), YAKIN = [], ORTA = []; let yakMer = null, yakR = 0, yakSay = 0;
  const ornekle = (m, kap, ek, sade = 0) => {                                  // bir modelin örneklenmiş çizimi
    const g = geometri(m, sade), y = { kap, n: 0, P: new Float32Array(kap * 4), A: new Uint8Array(kap * 4), B: new Uint8Array(kap * 4), C: new Uint8Array(kap * 4), ucgen: m.kur(sade).i.length / 3 }; for (const [a, d, nn] of [['aP', y.P, 0], ['aQ', y.A, 1], ['aR', y.B, 1], ['aY', y.C, 1]]) { const t = new T.InstancedBufferAttribute(d, 4, !!nn); t.setUsage(T.DynamicDrawUsage); g.setAttribute(a, t); } g.instanceCount = 0;
    y.m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { ...U, uModel: u(m.no), ...ek }, vertexShader: kose(GEO_V), fragmentShader: dolgu(GEO_F), side: T.DoubleSide, alphaToCoverage: true })); y.m.frustumCulled = false; y.m.scale.setScalar(birim); y.m.visible = false; y.m.renderOrder = 1; grup.add(y.m); return y;
  };
  const yolla = (y, ax, az) => { y.m.visible = y.n > 0; y.m.geometry.instanceCount = y.n; y.m.position.set(ax * birim, 0, az * birim); for (const a of ['aP', 'aQ', 'aR', 'aY']) { const t = y.m.geometry.attributes[a]; t.clearUpdateRanges(); t.addUpdateRange(0, y.n * 4); t.needsUpdate = true; } };
  if (Q.geo) for (const m of MODEL.slice(0, MODEL_SAYI)) { YAKIN.push(ornekle(m, m.no >= YANIK_MODEL ? Q.geo : Math.ceil(Q.geo / 1.6))); await dur(); ORTA.push(ornekle(m, m.no >= YANIK_MODEL ? Q.orta : Math.ceil(Q.orta / 1.4), {}, 1)); await dur(); }

  /* ---- alt örtü: ot, eğrelti ve küçük taş. Yalnız en yakın bakışta, kameranın çevresinde */
  const ALT = [], PARCA = 24.2, AH = 1.1, PN = Math.round(PARCA / AH), PARCALAR = new Map(), uAlt = u(0); let altMer = null, altBek = 0, altSay = 0;
  if (Q.alt && S.ot) for (const [no, k] of [[OT_MODEL, .5], [OT_MODEL + 1, .4], [OT_MODEL + 2, .4], [KAYA_MODEL, .12]]) { ALT.push(ornekle(MODEL[no], Math.ceil(Q.alt * k), { uAgYakin: uAlt })); await dur(); }
  function parcaKur(px, pz) {
    const l = [], ox = px * PARCA, oz = pz * PARCA; for (let j = 0; j < PN; j++) for (let i = 0; i < PN; i++) {
      const ci = px * PN + i, cj = pz * PN + j, r = f => karma(ci, cj, tohum + 60 + f), x = ox + (i + r(0)) * PARCA / PN, z = oz + (j + r(1)) * PARCA / PN, wx = x * birim, wz = z * birim, dg = S.ot(wx, wz); if (dg < .12) continue;
      const od = S.yogunluk(wx, wz), l0 = dalga(x / 9, z / 9, tohum + 58) * .6 + dalga(x / 2.7, z / 2.7, tohum + 59) * .4, nem = S.nem ? S.nem(wx, wz) : 0, q = r(2), golgelik = yum(.35, .75, od); let m = -1, b = 0;
      if (q < .018 + .02 * (1 - golgelik)) { m = 3; b = .16 + .5 * r(3) ** 3; } else if (r(4) < dg * yum(.26, .54, l0) * kar(1, .55 + .45 * nem, golgelik)) { m = golgelik * nem > r(5) * .8 ? 2 : r(5) < .28 ? 1 : 0; b = m === 2 ? kar(.5, 1.15, r(6)) : kar(.28, .85, r(6) * (.5 + l0)); } if (m < 0) continue;
      const zr = S.zemin ? S.zemin(wx, wz) : [.2, .17, .1], L = zr[0] * .25 + zr[1] * .65 + zr[2] * .1, t = .8 + .4 * r(7), T0 = [[.17, .145, .072], [.175, .150, .080], null, [.185, .172, .150]][m], c = T0 ? zr.map((v, i) => kis(kar(T0[i] * kis(L / .15, .35, 1.25), v * (m < 2 ? [.92, 1.02, .62][i] : 1), .74) / T0[i], .1, 1.9) * t * (m < 2 ? kar(.82, .62, golgelik) : 1)) : [t, t, t]; if (m < 2) { const y = nem * .75 + .25 * golgelik; c[0] *= 1 - .45 * y; c[2] *= 1 - .25 * y; }
      l.push([m, x, z, S.yukseklik(wx, wz) - .03, b, r(8), r(9), c, kar(1, .62, golgelik), S.isik ? S.isik(wx, wz) : 1, yanikF ? kis(yanikF(wx, wz), 0, 1) : 0, r(10)]);
    } return l;
  }
  function altDoldur(kam, R0, butce) {                               // R0 metre
    const cx = kam.x / birim, cz = kam.z / birim, a = Math.ceil(R0 / PARCA), p0 = Math.floor(cx / PARCA), q0 = Math.floor(cz / PARCA), t0 = performance.now(), ax = Math.round(cx), az = Math.round(cz), L = []; altBek = 0; altSay = 0;
    for (let j = -a; j <= a; j++) for (let i = -a; i <= a; i++) { const x = (p0 + i + .5) * PARCA, z = (q0 + j + .5) * PARCA, d = Math.hypot(x - cx, z - cz); if (d > R0 + PARCA) continue; kure.center.set(x, S.yukseklik(x * birim, z * birim) * U.uAgAb.value, z).multiplyScalar(birim); kure.radius = PARCA * 1.6 * birim; if (kesit.intersectsSphere(kure)) L.push([d, p0 + i, q0 + j]); } L.sort((x, y) => x[0] - y[0]);
    for (const y of ALT) y.n = 0; for (const [, i, j] of L) {
      const ad = i + '_' + j; let k = PARCALAR.get(ad); if (!k) { if (performance.now() - t0 > butce) { altBek++; continue; } PARCALAR.set(ad, k = parcaKur(i, j)); } else { PARCALAR.delete(ad); PARCALAR.set(ad, k); }
      for (const [m, x, z, h, b, r0, r1, c, golg, is, yn, eg] of k) { const y = ALT[m]; if (y.n >= y.kap) continue; const n = y.n++ * 4; altSay++; y.P[n] = x - ax; y.P[n + 1] = z - az; y.P[n + 2] = h; y.P[n + 3] = b; y.A[n] = MODEL_ALT[m]; y.A[n + 1] = r0 * 255; y.A[n + 2] = r1 * 255; y.A[n + 3] = 0; for (let q = 0; q < 3; q++) y.B[n + q] = kis(c[q] * 127.5, 0, 255); y.B[n + 3] = golg * 255; y.C[n] = yn * 255; y.C[n + 1] = is * 255; y.C[n + 2] = eg * 255; y.C[n + 3] = r0 * 255; }
    }
    for (const y of ALT) yolla(y, ax, az); altMer = kam.clone(); let fazla = PARCALAR.size - 1500; for (const ad of PARCALAR.keys()) { if (fazla-- <= 0) break; PARCALAR.delete(ad); }
  }
  const MODEL_ALT = [OT_MODEL, OT_MODEL + 1, OT_MODEL + 2, KAYA_MODEL];
  function yakinDoldur(kam, rIst) {                                  // rIst metre: bu uzaklığa kadar, bütçe yettiğince
    const cx = kam.x / birim, cy = kam.y / birim, cz = kam.z / birim, l = [], ab = U.uAgAb.value, kv = [];
    for (const k of KAROLAR.values()) { if (!k.m || !k.gor) continue; const v = k.v, dx = Math.max(Math.abs(cx - v.ox - KARO / 2) - KARO / 2, 0), dz = Math.max(Math.abs(cz - v.oz - KARO / 2) - KARO / 2, 0); if (Math.hypot(dx, dz, Math.max(cy - v.ust * ab - 30, 0)) < rIst) kv.push(v); }
    for (const v of kv) for (let i = 0; i < v.n; i++) { const d = Math.hypot(cx - v.ox - v.P[i * 4], cy - v.P[i * 4 + 2] * ab - v.P[i * 4 + 3] * .5, cz - v.oz - v.P[i * 4 + 1]); if (d < rIst) l.push([d, v, i]); }
    let r = rIst; const top = Q.geo + Q.orta; if (l.length > Q.geo) l.sort((a, b) => a[0] - b[0]); if (l.length > top) { r = l[top][0]; l.length = top; }
    const ax = Math.round(cx), az = Math.round(cz); for (const y of YAKIN) y.n = 0; for (const y of ORTA) y.n = 0;
    const koy = (y, v, i) => { if (y.n >= y.kap) return false; const n = y.n++ * 4, j = i * 4; y.P[n] = v.P[j] + v.ox - ax; y.P[n + 1] = v.P[j + 1] + v.oz - az; y.P[n + 2] = v.P[j + 2]; y.P[n + 3] = v.P[j + 3]; for (let q = 0; q < 4; q++) { y.A[n + q] = v.A[j + q]; y.B[n + q] = v.B[j + q]; y.C[n + q] = v.C[j + q]; } return true; };
    for (const [s, [d, v, i]] of l.entries()) { const Y = s < Q.geo ? YAKIN : ORTA; if (!koy(Y[v.A[i * 4]], v, i) && !koy(ORTA[v.A[i * 4]], v, i)) r = Math.min(r, d); if (v.C[i * 4]) { koy(Y[YANIK_MODEL], v, i); koy(Y[YANIK_MODEL + 1], v, i); } }
    for (const y of YAKIN) yolla(y, ax, az); for (const y of ORTA) yolla(y, ax, az);
    yakMer = kam.clone(); yakR = r; yakSay = l.length;
  }

  /* ---- gölge haritası: güneş sabit, yalnız ağaç kümesi ya da bakış değişince yenilenir */
  const golRT = new T.WebGLRenderTarget(Q.golge, Q.golge, { format: T.RedFormat, type: T.UnsignedByteType, generateMipmaps: false, depthTexture: new T.DepthTexture(Q.golge, Q.golge, T.UnsignedIntType) }); golRT.depthTexture.compareFunction = T.LessEqualCompare; golRT.depthTexture.minFilter = golRT.depthTexture.magFilter = T.LinearFilter;
  const golKam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); let golAb = 1, golYas = 99, golKirli = true, golYari = 0, golSayac = 0; const golMer = new T.Vector3(); U.uAgGol.value = golRT.depthTexture; { const d = durum(); R.setRenderTarget(golRT); R.clear(); geri(d); }
  function golgeCiz(mer, yari, sahne = golSahne) {                                     // yari dünya birimi
    const adim = yari * 2 / Q.golge, x = Math.round(mer.dot(gr) / adim) * adim, y = Math.round(mer.dot(gu) / adim) * adim, s = mer.dot(gs), dz = yari * 1.6 + 1200 * birim; golMer.copy(gr).multiplyScalar(x).addScaledVector(gu, y).addScaledVector(gs, s); golYari = yari; golAb = U.uAgAb.value;
    golKam.left = golKam.bottom = -yari; golKam.right = golKam.top = yari; golKam.near = 0; golKam.far = 2 * dz; golKam.position.copy(golMer).addScaledVector(gs, dz); golKam.up.copy(gu); golKam.lookAt(golMer); golKam.updateProjectionMatrix(); golKam.updateMatrixWorld();
    U.uAgGolM.value.copy(golMer); U.uAgGolO.value.set(1 / yari, 1 / dz, 1 / Q.golge, 1e-9); const d = durum(), yk = U.uAgYakin.value, uz = U.uAgUzak.value.clone(); R.setRenderTarget(golRT); R.autoClear = false; R.clear(); R.render(sahne, golKam); geri(d); golKirli = false; golSayac++;
  }

  /* ---- uzak örtü dokusu */
  const ortRT = new T.WebGLRenderTarget(512, 512, { samples: 4, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, anisotropy: 4 });
  function ortuPisir(tur) {                                          // tur(x, z, h, z0): örnek yamanın tür karışımı
    const v = karoVeri(0, 0, { yogunluk: () => .97, yukseklik: () => 0, tur }), g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(kare, 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aP', new T.InstancedBufferAttribute(v.P, 4)); for (const [a, d] of [['aQ', v.A], ['aR', v.B], ['aY', v.C]]) g.setAttribute(a, new T.InstancedBufferAttribute(d, 4, true)); g.instanceCount = v.n;
    const UU = { ...U, uAgKam: u(new T.Vector3(KARO / 2, 9000, KARO / 2).multiplyScalar(birim)), uAgMer: u(new T.Vector3()), uAgUzak: u(new T.Vector2(1e5, 2e5)), uAgYakin: u(0), uAgYanik: u(0), uAgEgri: u(0), uAgAb: u(1), uYolAg: u(0) };
    const m1 = new T.ShaderMaterial({ uniforms: { ...UU, uGolGec: u(0) }, vertexShader: kose(DUZLEM_V), fragmentShader: DUZLEM_F.replace('//BASLIK', HAM).replace(/AGK/g, `vec2(${SUTUN * N}.,${SATIR * N}.)`), alphaToCoverage: true, side: T.DoubleSide }), m2 = new T.ShaderMaterial({ uniforms: { ...UU, uGolGec: u(1), uAgGol: u(null) }, defines: { GOLGE: 1 }, vertexShader: kose(DUZLEM_V), fragmentShader: dolgu(DUZLEM_F), side: T.DoubleSide });
    const zemin = new T.ShaderMaterial({ uniforms: UU, vertexShader: ORT_ZEMIN[0], fragmentShader: ORT_ZEMIN[1] });
    const s1 = new T.Scene(), s2 = new T.Scene(); for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) for (const [s, m] of [[s1, m1], [s2, m2]]) { const e = new T.Mesh(g, m); e.frustumCulled = false; e.scale.setScalar(birim); e.position.set(i * KARO * birim, 0, j * KARO * birim); s.add(e); }
    const pg = new T.PlaneGeometry(3 * KARO, 3 * KARO), y = new T.Mesh(pg, zemin); y.rotation.x = -Math.PI / 2; y.scale.setScalar(birim); y.position.set(KARO / 2 * birim, 0, KARO / 2 * birim); s1.add(y);
    const k = new T.OrthographicCamera(-KARO / 2 * birim, KARO / 2 * birim, KARO / 2 * birim, -KARO / 2 * birim, 0, 300 * birim); k.position.set(KARO / 2 * birim, 200 * birim, KARO / 2 * birim); k.up.set(0, 0, -1); k.lookAt(KARO / 2 * birim, 0, KARO / 2 * birim); k.updateMatrixWorld();
    golgeCiz(new T.Vector3(KARO / 2, 0, KARO / 2).multiplyScalar(birim), KARO * birim, s2); const d = durum(); R.setRenderTarget(ortRT); R.autoClear = false; R.setClearColor(0, 1); R.clear(); R.render(s1, k); const p = new Uint8Array(512 * 512 * 4), t = [0, 0, 0]; R.readRenderTargetPixels(ortRT, 0, 0, 512, 512, p); geri(d);
    for (let i = 0; i < p.length; i += 4) for (let q = 0; q < 3; q++) t[q] += (p[i + q] / 255) ** 2 / 4; const w = U.uAgGun.value, a = U.uAgGok.value; U.uAgOrtRenk.value.set(...t.map((v, q) => v / (512 * 512) / (w.getComponent(q) * gs.y + a.getComponent(q)))); U.uAgOrtu.value = ortRT.texture;
    for (const m of [m1, m2, zemin, g, pg]) m.dispose(); golKirli = true; golYari = 0;
  }
  if (S.dur) await derle([...YAKIN, ...ORTA, ...ALT].map(y => y.m.material)); await dur(); ortuPisir(S.ortuTur || (() => 0)); await dur();

  /* ---- her kare */
  const kesit = new T.Frustum(), M4 = new T.Matrix4(), kure = new T.Sphere(), _v = new T.Vector3(); let sira = [], bekleyen = 0, gorunen = 0, acik = true;
  function guncelle(kamera, merkez, o = {}) {                        // merkez: bakılan yer noktası (dünya); o.anlik: her şey bu çağrıda hazır olur (video); o.piksel: tuval yüksekliği, aygıt pikseli; o.cssPiksel; o.dikey: yükseklik abartısı
    const kp = kamera.position, css = o.cssPiksel || R.domElement.clientHeight || 900, pik = o.piksel || R.domElement.height, od = css / (2 * Math.tan(kamera.fov * Math.PI / 360)), ab = o.dikey || 1; U.uAgAb.value = ab; if (Math.abs(ab / golAb - 1) > .004) golKirli = true; if (o.anlik) { golKirli = true; yakMer = null; }
    U.uAgKam.value.copy(kp); U.uAgMer.value.copy(merkez); const u0 = od / Q.uzak[0], u1 = od / Q.uzak[1]; U.uAgUzak.value.set(u0 * birim, u1 * birim); const golW = 1 / (u1 * birim); U.uAgGolO.value.w = golW;     // piksel/metre eşiğinden uzaklık
    const cx = kp.x / birim, cy = kp.y / birim, cz = kp.z / birim, zem = S.yukseklik(kp.x, kp.z) * ab, d0 = kp.distanceTo(merkez) / birim; grup.visible = acik && Math.min(cy - zem, d0) < u1; sira.length = 0; gorunen = 0; if (!grup.visible) { bekleyen = 0; return false; }
    kamera.updateMatrixWorld(); kesit.setFromProjectionMatrix(M4.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse)); const sim = o.saat ?? performance.now(), rk = Math.ceil(u1 / KARO), k0 = Math.floor(cx / KARO), l0 = Math.floor(cz / KARO), yH = S.yukseklik(merkez.x, merkez.z) * ab;
    let belirme = false, kadrajda = false; for (const k of KAROLAR.values()) { k.gor = k.tut = false; if (k.g) k.g.visible = !o.anlik; }
    for (let j = l0 - rk; j <= l0 + rk; j++) for (let i = k0 - rk; i <= k0 + rk; i++) {
      const dx = Math.max(Math.abs(cx - (i + .5) * KARO) - KARO / 2, 0), dz = Math.max(Math.abs(cz - (j + .5) * KARO) - KARO / 2, 0), duz = Math.hypot(dx, dz); if (duz > u1) continue; let k = KAROLAR.get(i + '_' + j); if (!k && S.hazir && !S.hazir(i * KARO * birim, j * KARO * birim, (i + 1) * KARO * birim, (j + 1) * KARO * birim)) continue;
      const y0 = k ? (k.v.n ? (k.v.alt + k.v.ust) / 2 * ab : yH) : S.yukseklik((i + .5) * KARO * birim, (j + .5) * KARO * birim) * ab, yp = k && k.v.n ? (k.v.ust - k.v.alt) / 2 * ab + 25 : 140 * ab; kure.center.set((i + .5) * KARO, y0, (j + .5) * KARO).multiplyScalar(birim); if (S.dunyaYaricap) kure.center.y -= ((kure.center.x - merkez.x) ** 2 + (kure.center.z - merkez.z) ** 2) / (2 * S.dunyaYaricap); kure.radius = Math.hypot(KARO * .71, yp) * birim;
      if (k) {                                                               // kurarken kullanılan aynı kaba küreyle: bu karo silinse hemen yeniden istenir mi? İstenirse silinmez, yoksa sınırda her karede kurulup silinir
        const yt = S.yukseklik((i + .5) * KARO * birim, (j + .5) * KARO * birim) * ab, y = kure.radius, cY = kure.center.y; kure.center.y += (yt - y0) * birim; kure.radius = (Math.hypot(KARO * .71, 140 * ab) + (o.anlik ? 260 : 75)) * birim;
        k.tut = Math.hypot(duz, Math.max(cy - yt - 140 * ab, 0)) <= u1 && (duz < 260 + d0 * .25 || kesit.intersectsSphere(kure)); kure.radius = y; kure.center.y = cY; if (k.tut) k.son = sim;
      }
      const uz = Math.hypot(duz, Math.max(cy - y0 - yp, 0)); if (uz > u1) continue; const gor = kesit.intersectsSphere(kure); if (!k) { if (gor) sira.push([uz, i, j]); else { kure.radius += (o.anlik ? 260 : 75) * birim; if (kesit.intersectsSphere(kure)) sira.push([uz, i, j]); else if (duz < 260 + d0 * .25 && !o.anlik) sira.push([uz + 1e5, i, j]); } if (gor && uz < u1 * .97) kadrajda = true; continue; }   // 75 m: kadraj dışındaki ağacın içeri düşen gölgesi
      if (o.anlik && k.g) { const y = kure.radius; kure.radius += 120 * birim; k.g.visible = gor || kesit.intersectsSphere(kure); kure.radius = y; }                     // gölge kümesi yalnız bu bakışa bağlı: aynı kare hep aynı çıkar
      k.gor = gor; if (gor) { k.son = sim; if (uz < u1 * .97) kadrajda = true; } if (k.m) { k.m.geometry.boundingSphere.center.set(KARO / 2, (y0 + (kure.center.y / birim - y0)), KARO / 2); k.m.geometry.boundingSphere.radius = kure.radius / birim; const f = kis((1 - yum(u0, u1, uz)) * 1.1, 0, 1), yas = o.anlik || k.dog === undefined ? 1 : kis((sim - k.dog) / 350, 0, 1), n = Math.ceil(k.v.n * f * yas); if (yas < 1 && gor) belirme = true; k.m.geometry.instanceCount = n; k.m.visible = gor && n > 0; if (gor) gorunen += n; }
    }
    if (!kadrajda && !o.anlik) sira.length = 0;                          // kadrajda ağaç mesafesine giren yer yoksa çevresi de kurulmaz
    sira.sort((a, b) => a[0] - b[0]); const t0 = performance.now(); let yeni = 0; for (const [, i, j] of sira) { if (!o.anlik && yeni && performance.now() - t0 > (o.butce || Q.butce)) break; const k = karoKur(i, j); if (k.m && Math.hypot((i + .5) * KARO * birim - golMer.x, (j + .5) * KARO * birim - golMer.z) < golYari * 1.25 + KARO * birim) golKirli = true; k.gor = true; k.son = sim; if (!o.anlik) { k.dog = sim; if (k.m) k.m.visible = false; } yeni++; } bekleyen = sira.length - yeni; if (o.anlik && yeni) return guncelle(kamera, merkez, { ...o });
    if (yeni) yakMer = null;
    const sinir = Q.sinir || Math.max(700, gorunenKaro() * 1.6); if (KAROLAR.size > sinir) for (const [ad] of [...KAROLAR].filter(([, k]) => !k.gor && !k.tut).sort((a, b) => a[1].son - b[1].son).slice(0, KAROLAR.size - sinir)) karoSil(ad);
    if (Q.geo) { const rIst = Math.min(pik / (2 * Math.tan(kamera.fov * Math.PI / 360)) / Q.geoPx, u0 * .8), git = yakMer ? kp.distanceTo(yakMer) / birim : 1e9; if (git > yakR * .06 || !yakMer) { if (rIst * 1.12 > Math.max(cy - zem - 60, 0) * .8) yakinDoldur(kp, rIst * 1.12); else { for (const y of [...YAKIN, ...ORTA]) y.m.visible = false; yakMer = kp.clone(); yakR = 0; yakSay = 0; } } U.uAgYakin.value = Math.max(yakR - kp.distanceTo(yakMer) / birim, 0) / 1.1 * birim; }
    if (ALT.length) { const od_ = pik / (2 * Math.tan(kamera.fov * Math.PI / 360)), yer = Math.max(cy - zem, 0), R0 = Math.min(Math.sqrt(Math.max((od_ / 3.6) ** 2 - yer * yer, 0)), 330) * (Q.altPay || 1); if (R0 < 25) { if (altMer) { for (const y of ALT) y.m.visible = false; altMer = null; } altBek = 0; } else { uAlt.value = Math.hypot(R0, yer) / 1.1 * birim; if (!altMer || altBek || o.anlik || altMer.distanceTo(kp) > R0 * .04 * birim || altAci.angleTo(kamera.quaternion) > .03) { altAci.copy(kamera.quaternion); altDoldur(kp, R0, o.anlik ? 1e9 : 6); } } }
    // gölge alanı: bakılan yeri ve önünü kaplar; kademeli büyür ki yakınlaşırken her karede yenilenmesin
    const ist = kis(d0 * 1.15, 150, 4200), kad = Math.pow(1.35, Math.ceil(Math.log(ist) / Math.log(1.35))) * birim; _v.copy(merkez).sub(kp).setY(0); const on = _v.length(); if (on > 0) _v.multiplyScalar(Math.min(.35 * kad / on, .6)); _v.add(merkez); _v.y = yH * birim;
    golYas++; if (golKirli && (o.anlik || golYas > (bekleyen ? 24 : 12)) || Math.abs(kad - golYari) > golYari * .01 || _v.distanceTo(golHedef) > kad * .16) { golHedef.copy(_v); golgeCiz(_v, kad); U.uAgGolO.value.w = golW; golYas = 0; }
    return bekleyen > 0 || golKirli || belirme || yeni > 0 || altBek > 0;                                             // true: yeni kare gerekli
  }
  const golHedef = new T.Vector3(1e9, 0, 0), altAci = new T.Quaternion(); const gorunenKaro = () => { let n = 0; for (const k of KAROLAR.values()) if (k.gor) n++; return n; };
  function yanikAyarla(f) {                                          // yıl değişince: karolar yerinde güncellenir. Belirme için uniforms.uAgYanik 0'dan 1'e götürülür
    yanikF = f; PARCALAR.clear(); altMer = null; for (const k of KAROLAR.values()) { const v = k.v; if (!k.m) continue; for (let i = 0; i < v.n; i++) v.C[i * 4] = f ? Math.round(kis(f((v.P[i * 4] + v.ox) * birim, (v.P[i * 4 + 1] + v.oz) * birim), 0, 1) * 255) : 0; k.m.geometry.attributes.aY.needsUpdate = true; } yakMer = null; golKirli = true;
  }
  return {
    grup, uniforms: U, guncelle, ortuPisir, ortuHedefi: ortRT, yanikAyarla, MODEL, atlas: rtA, golgeHedefi: golRT, golgeYenile: () => { golKirli = true; },
    azalt(f) { Q.geo = Math.round(Q.geo * f); Q.orta = Math.round(Q.orta * f); Q.altPay = (Q.altPay || 1) * (.4 + .6 * f); yakMer = altMer = null; },
    ayar(o) { Object.assign(Q, o); yakMer = null; golKirli = true; }, ac(v) { acik = v; },
    sayac: () => ({ karo: KAROLAR.size, agac: agacSay, cizilen: gorunen, geometri: yakSay, alt: altSay, bekleyen, golge: golSayac, golgeAlani: golYari * 2 / birim, ucgen: [...YAKIN, ...ORTA, ...ALT].reduce((s, y) => s + y.n * y.ucgen, 0) + gorunen * 2, yakinM: U.uAgYakin.value / birim }),
    bosalt() { for (const ad of [...KAROLAR.keys()]) karoSil(ad); PARCALAR.clear(); altMer = null; yakMer = null; golKirli = true; },
    temizle() { for (const ad of [...KAROLAR.keys()]) karoSil(ad); for (const y of [...YAKIN, ...ORTA, ...ALT]) { y.m.geometry.dispose(); y.m.material.dispose(); } surgun.dispose(); rtA.dispose(); golRT.dispose(); ortRT.dispose(); gDuz.dispose(); gGol.dispose(); for (const m of gOrt) m.dispose(); },
  };
}
