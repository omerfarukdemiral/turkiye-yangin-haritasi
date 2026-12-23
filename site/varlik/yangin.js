// Yangın noktaları: uydu geçiş sırasıyla yanış, kor ışığı, ince duman, tarih; seçili yılların yanıklık alanı.
// Sıra ve tarih NASA FIRMS'ten gelir (araclar/10_noaa20.py). Dumanın biçimi ve yönü ile yanıklık alanının kenarı temsilîdir.
// Birim km, x doğu, z güney, y yukarı (golge.js ile aynı). Film saniyesi t: kare(t) yalnız t'ye ve seçili yıllara bağlıdır.
//
// Çağrı sırası:
//   const Y = await yanginKur({ T, R, sahne, U, V, bYan, zaman, yukM, azHareket });      // zaman: yangin-zaman.bin (ArrayBuffer)
//   Y.sec([0]);  her karede: if (Y.adimla(dt)) kirli = 3;  R.render'dan hemen önce: Y.ciz();
//   Karo inince: Y.kotla();   Arazi ve ağaç gölgelendiricisi: YANIK_GLSL + Object.assign(uniforms, Y.U)

const RAD = Math.PI / 180, KX = 111.2 * Math.cos(39 * RAD), KZ = 111.2, GUN = 1440, TR = 180;        // TR: Türkiye saati UTC+3, dakika
const AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const kis = (v, a, b) => Math.max(a, Math.min(b, v)), yum = (a, b, v) => { const t = kis((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const isoGun = a => Math.round((Date.parse(a) - Date.UTC(2021, 0, 1)) / 864e5), BOS_GUN = .010, BOS_ODAK = .004, KUYRUK = 3.2, YR = .75, KAYMA = .11, DUMAN_HUCRE = 3;      // sn; sn; km yanık yarıçapı; km nokta kaydırması (harita.js ile aynı); km
export const FILM = [12, 6];                                      // yoğun bir yıl (az noktalı yıl %65'ine iner), her ek yıl (sn)

/* ------------------------------------------------------------------ gölgelendiriciler */
// Yanık kenarını kıran sapma. CPU'daki yanikAt ile aynı formül; değiştirirsen ikisini birden değiştir.
const SAPMA = `vec2 sapma(vec2 w){return w+vec2(sin(w.y*7.3+1.7*sin(w.x*3.1)),sin(w.x*6.7+1.9*sin(w.y*3.7)))*.16;}`;
const sapma = (x, z) => [x + Math.sin(z * 7.3 + 1.7 * Math.sin(x * 3.1)) * .16, z + Math.sin(x * 6.7 + 1.9 * Math.sin(z * 3.7)) * .16];
const YASAM = `uniform float uAn,uYil[6];uniform vec2 uKm;attribute vec4 yer;attribute vec3 bil;                 // bil: yıl, yanış anı (film sn), kot (m)
float yilA(){float a=0.;for(int i=0;i<6;i++)if(abs(bil.x-float(i))<.5)a=uYil[i];return a;}
float isisi(float y){return y<0.?0.:exp(-max(y-.25,0.)/.75)*smoothstep(0.,.18,y)*(1.-smoothstep(1.4,2.6,y));}
vec2 kay(){return vec2(sin(yer.w*91.),cos(yer.w*57.))*${KAYMA};}`;

const KOR_V = `const float YER=6371.;uniform vec2 uEkr;uniform float uAb,uPx,uYat;uniform vec3 uMer,uKam;varying vec2 vQ;varying vec4 vB;varying vec3 vP;varying float vF;` + YASAM + `
void main(){
  float y=uAn-bil.y,a=yilA()*smoothstep(0.,.22,y),is=isisi(y),f=yer.z;
  vec3 p=vec3((yer.x-10.)*uKm.x,bil.z*uAb*.001,(yer.y-4.)*uKm.y);vec2 d=p.xz-uMer.xz;p.y-=dot(d,d)/(2.*YER);vP=p;
  vec3 v=uKam-p;float L=length(v);p.xz+=kay()*smoothstep(700.,200.,L);p+=v/L*min(L*.02,uAb*.45);
  float yk0=smoothstep(3.,42.,L);a*=mix(smoothstep(1.5,7.,L)*.55,1.,yk0);                                          // çok yakında leke değil, zemindeki kor okunur (YANIK_GLSL)
  vec4 c=projectionMatrix*viewMatrix*vec4(p,1.);
  float km=mix(.075,.34,f*f)*(1.+.55*is)*mix(.30,1.,yk0),px=max(km*uPx/L,mix(.75,2.5,f*f)*(1.+.45*is)),yk=smoothstep(2.5,9.,km*uPx/L),R=px*mix(3.4,3.,yk);
  vQ=position.xy*mix(3.4,3.,yk);vB=vec4(a,fract(yer.w*7.13),yk,is);vF=f;
  c.xy+=position.xy*R*vec2(1.,mix(1.,uYat,yk))*2./uEkr*c.w*step(.001,a);gl_Position=c;}`;
const KOR_F = `uniform sampler2D uGurultu;uniform vec3 uKam;uniform float uPus;varying vec2 vQ;varying vec4 vB;varying vec3 vP;varying float vF;
void main(){
  float r=length(vQ),n=texture2D(uGurultu,vQ*.018+vB.y*vec2(3.7,9.1),1.).x,n2=texture2D(uGurultu,vQ*.022+vB.y*vec2(5.1,2.3),1.).y;
  float rr=r*mix(1.,.55+1.0*n,vB.z),cek=exp(-rr*rr*2.1)*mix(1.,.55+.9*n2,vB.z),hal=exp(-r*1.75)*(1.-smoothstep(2.2,3.,r));
  float F=min(vF+.34*vB.w,1.),g=mix(.16,1.,smoothstep(.12,.85,F))*(1.+vB.w*mix(-.35,.30,vB.z)),ak=smoothstep(.34,.95,F);      // yeni yanan sarıya, oturan kor kızıla yakın
  vec3 c=(mix(vec3(.80,.21,.035),vec3(1.,.66,.30),ak)*pow(cek,1.7)*1.1+vec3(.92,.22,.035)*cek*.55+vec3(.70,.085,.010)*hal*(.22+.20*vB.w))*g*vB.x;
  c*=exp(-uPus*min(length(vP-uKam),400.)*.5);gl_FragColor=vec4(min(c,1.),1.);}`;

// Duman: bir geçişte ~3 km'lik hücredeki noktalar tek ince sütun. Bakışa dönük, kıvrılarak genişleyen şerit.
const DUMAN_V = `const float YER=6371.;uniform vec2 uEkr;uniform float uAb,uPx;uniform vec3 uMer,uKam;varying vec4 vD;varying vec3 vS;` + YASAM + `
vec3 yol(vec3 p,float s,float B,float e){vec2 yon=normalize(vec2(.64,.77)+(yer.w-.5)*vec2(.55,-.40));float k=sin(s*4.2+yer.w*31.)*.045*s*B;
  p.xz+=yon*s*B+vec2(-yon.y,yon.x)*k;p.y+=B*.17*(1.-exp(-3.4*s))*e;vec2 d=p.xz-uMer.xz;p.y-=dot(d,d)/(2.*YER);return p;}
void main(){
  float y=uAn-bil.y,a=yilA()*smoothstep(.05,.9,y)*(1.-smoothstep(1.5,3.1,y));gl_Position=vec4(2.,2.,2.,1.);vD=vec4(0.);vS=vec3(0.);if(a<.002)return;
  float U0=distance(uKam,uMer),B=mix(4.,24.,yer.z)*mix(.45,1.,smoothstep(0.,2.6,y))*mix(.05,1.,smoothstep(0.,80.,U0)),s=position.x,e=sqrt(uAb/1.6);vec3 p0=vec3((yer.x-10.)*uKm.x,bil.z*uAb*.001,(yer.y-4.)*uKm.y);
  vec3 p=yol(p0,s,B,e),q=yol(p0,.45,B,e),r=yol(p0,.02,B,e);float L=length(uKam-p),en=B*(.012+.105*pow(s,.8));
  mat4 M=projectionMatrix*viewMatrix;vec4 c=M*vec4(p,1.),c2=M*vec4(q,1.),c1=M*vec4(r,1.),c3=M*vec4(yol(p0,1.,B,e),1.);if(min(min(c1.w,c2.w),c3.w)<U0*.25)return;      // kameraya doğru gelen sütun çizilmez
  vec2 t=(c2.xy/c2.w-c1.xy/c1.w)*uEkr;float l=length(t);t=l>1e-3?t/l:vec2(1.,0.);c.xy+=vec2(-t.y,t.x)*position.y*max(en*uPx/L,.9)*2./uEkr*c.w;
  vD=vec4(s,position.y,a*mix(.45,1.,yer.z)*smoothstep(U0*.25,U0*.45,min(c1.w,c3.w))*mix(.55,1.,smoothstep(4.,40.,U0)),B);vS=vec3(yer.w*17.,en,L);gl_Position=c;}`;
const DUMAN_F = `uniform sampler2D uGurultu;uniform float uAn,uGece,uPus;varying vec4 vD;varying vec3 vS;
void main(){
  float s=vD.x,v=vD.y;vec2 q=vec2(s*1.35-uAn*.055,v*.13*(.3+s))+vS.x;
  float n=texture2D(uGurultu,q).x,n2=texture2D(uGurultu,q*2.7+.31).x,v2=v+(n-.5)*.9*smoothstep(.02,.4,s);
  float m=exp(-v2*v2*3.6)*(1.-smoothstep(.72,1.,abs(v)));m*=smoothstep(.0,.05,s)*pow(1.-s,1.25)*mix(1.,smoothstep(.22,.72,n*.62+n2*.38)*1.35,smoothstep(0.,.35,s));
  float a=clamp(m*vD.z*.66,0.,.5);
  vec3 c=vec3(.64,.565,.50)*mix(1.,.66,uGece);c=mix(c,vec3(1.,.43,.15),.75*exp(-s*9.));a*=exp(-uPus*min(vS.z,400.)*.35);
  gl_FragColor=vec4(c*a,a);}`;

// Yanıklık penceresi: r yanıklık 0-1, g kor 0-1, b yeni yangının çevreye vurduğu ışık 0-1
const ALAN_V = `uniform vec4 uYanikK;varying vec2 vW;varying vec2 vM;varying vec3 vA;` + YASAM + `
void main(){
  float y=uAn-bil.y,a=yilA()*smoothstep(0.,.9,y),is=isisi(y);gl_Position=vec4(2.,2.,2.,1.);vW=vM=vec2(0.);vA=vec3(0.);if(a<.002)return;
  vec2 p=vec2((yer.x-10.)*uKm.x,(yer.y-4.)*uKm.y)+kay();float R=is>.01?2.5:${(YR + .23).toFixed(2)};vM=p;vW=p+position.xy*R;
  vA=vec3(a*mix(.5,.92,smoothstep(.08,.5,yer.z)),a*mix(.34,1.,is)*mix(.55,1.,yer.z),is*yilA()*mix(.025,.12,yer.z));gl_Position=vec4((vW-uYanikK.xy)/uYanikK.zw*2.-1.,0.,1.);}`;
const ALAN_F = `varying vec2 vW;varying vec2 vM;varying vec3 vA;` + SAPMA + `
void main(){vec2 d=sapma(vW)-vM,e=vW-vM;float r2=dot(d,d),k=max(1.-r2/${(YR * YR).toFixed(4)},0.),g=max(1.-r2/.2025,0.),b=max(1.-dot(e,e)/5.29,0.);gl_FragColor=vec4(vA*vec3(k*k,g*g,b*b*b),1.);}`;

/** Arazi (parça) ve ağaç (köşe) gölgelendiricisine eklenecek parça. p = dünya xz (km), vP.xz ile aynı. */
export const YANIK_GLSL = `
uniform sampler2D uYanik;uniform vec4 uYanikK;uniform float uYanikA;
vec3 yanikOku(vec2 p){vec2 q=(p-uYanikK.xy)/uYanikK.zw,e=min(q,1.-q);return textureLod(uYanik,q,0.).rgb*smoothstep(0.,.05,min(e.x,e.y))*uYanikA;}`;
/** Yalnız arazi parçası için; YANIK_GLSL'den sonra eklenir, uGurultu'nun bildirilmiş olması gerekir. */
export const YANIK_ZEMIN_GLSL = `
float yanikLeke(vec3 y,vec2 p){                                       // yumuşak alanı düzensiz yamalara böler: yanmadan kalan adacıklar
  float n=texture2D(uGurultu,p/9.7+.21).x*.55+texture2D(uGurultu,p/2.3+.63).x*.45;return smoothstep(.16,.50,y.r+(n-.5)*.62*smoothstep(0.,.12,y.r));}
vec3 yanikZemin(vec3 alb,vec3 y,vec2 p){                              // alb: risk renginden sonra, ışıktan önce. uYk: orta uzaklıkta yamaç biçimi seçilsin diye hafifler
  if(y.r<.004)return alb;float k=yanikLeke(y,p),L=dot(alb,vec3(.25,.65,.10)),kul=smoothstep(.40,.85,texture2D(uGurultu,p/3.7+.4).x*.5+texture2D(uGurultu,p/.41+.7).w*.5);
  vec3 is=vec3(.0125,.0105,.0098)+vec3(.050,.047,.044)*kul*.34;is*=.55+clamp(L*9.,0.,1.1);return mix(alb,is+alb*.10,k*mix(.70,.88,uYk));}
vec3 yanikIsik(vec3 y,vec3 alb,vec2 p,float ayak){                    // son renge eklenir (gece çarpanından sonra); ayak: piksel ayak izi, km
  if(y.g+y.b<.004)return vec3(0.);float a=texture2D(uGurultu,p/1.3).x,b=texture2D(uGurultu,p/1.07+.5).y;
  float yk=1.-smoothstep(.0012,.007,ayak),h=y.g*y.g*(3.-2.*y.g),k=smoothstep(.64-.14*h,.95-.08*h,a)*smoothstep(.76,1.03,b)*smoothstep(.30,.72,texture2D(uGurultu,p/.67+.2).x)*2.;k*=(.25+.55*h)*smoothstep(.02,.2,h)*yk;      // yakında tek tük korlaşan kütük ve kökler
  return vec3(.95,.20,.026)*k*.95+(alb*2.2+.004)*vec3(1.,.36,.10)*y.b;}`;

/* ------------------------------------------------------------------ kurulum */
export async function yanginKur({ T, R, sahne, U, V, bYan, zaman, yukM, azHareket = false, telefon = false }) {
  const n = V.nokta, u8 = new Uint8Array(bYan), sirali = !!zaman, bas = sirali ? new Uint32Array(zaman, 0, 4) : [], g = sirali ? bas[2] : 0; if (!sirali) azHareket = true;      // zaman dosyası inmediyse noktalar sırasız ve doğrudan görünür
  if (sirali) { let o = 2166136261; for (const b of u8) o = Math.imul(o ^ b, 16777619); if (bas[0] !== 0x315A4E59 || bas[1] !== n || (o >>> 0) !== bas[3]) throw new Error('yangin-zaman.bin bu yangin.bin ile üretilmemiş'); }
  const gDk = sirali ? new Uint32Array(zaman, 16, g) : [], gSay = sirali ? new Uint16Array(zaman, 16 + g * 4, g) : [], dk = new Float64Array(n); for (let i = 0, k = 0; i < g; i++) for (let j = 0; j < gSay[i]; j++) dk[k++] = gDk[i];

  /* noktalar: harita.js'teki yer ve yıl hesabının aynısı */
  const a = new Uint16Array(bYan.slice(0, n * 2)), b = new Uint16Array(bYan.slice(n * 2, n * 4)), yl = new Uint8Array(bYan, n * 4, n), fr = new Uint8Array(bYan, n * 5, n);
  const yer = new Float32Array(n * 4), bil = new Float32Array(n * 3), px = new Float64Array(n), pz = new Float64Array(n), yilSay = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < n; i++) {
    const q = fr[i] / 8, w = (i * .61803) % 1, gx = V.cer[0] + a[i] / 65535 * (V.cer[1] - V.cer[0]) - 25, gy = 43 - V.cer[3] + b[i] / 65535 * (V.cer[3] - V.cer[2]);
    yer.set([gx, gy, kis(Math.log(1 + q * q) / Math.log(300), 0, 1), w], i * 4); bil[i * 3] = yl[i]; bil[i * 3 + 1] = -100; px[i] = (gx - 10) * KX + Math.sin(w * 91) * KAYMA; pz[i] = (gy - 4) * KZ + Math.cos(w * 57) * KAYMA; yilSay[yl[i]]++;
  }
  /* duman sütunları: geçiş x 3 km hücre */
  const D = []; { const h = new Map(); let gec = -1;
    for (let i = 0; i < n; i++) { if (dk[i] !== gec) { gec = dk[i]; h.clear(); } const k = Math.floor(px[i] / DUMAN_HUCRE) * 4096 + Math.floor(pz[i] / DUMAN_HUCRE), q = fr[i] / 8, w = q * q + 1; let s = h.get(k); if (!s) { h.set(k, s = { x: 0, z: 0, w: 0, i }); D.push(s); } s.x += px[i] * w; s.z += pz[i] * w; s.w += w; } }
  const dn = D.length, dYer = new Float32Array(dn * 4), dBil = new Float32Array(dn * 3);
  D.forEach((s, k) => { s.x /= s.w; s.z /= s.w; dYer.set([s.x / KX + 10, s.z / KZ + 4, kis(Math.log(1 + s.w) / Math.log(1500), 0, 1), (k * .7548777) % 1], k * 4); dBil[k * 3] = yl[s.i]; dBil[k * 3 + 1] = -100; });

  /* çizim nesneleri */
  const UY = { uAn: { value: 1e4 }, uYanik: { value: null }, uYanikK: { value: new T.Vector4(0, 0, 1, 1) }, uYanikA: { value: 0 } }, un = { ...U, ...UY };
  const ornek = (kose, ix, y, bl, m) => { const o = new T.InstancedBufferGeometry(); o.setAttribute('position', new T.BufferAttribute(new Float32Array(kose), 3)); o.setIndex(ix); o.setAttribute('yer', new T.InstancedBufferAttribute(y, 4)); o.setAttribute('bil', new T.InstancedBufferAttribute(bl, 3)); o.instanceCount = m; return o; };
  const kare4 = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], ix4 = [0, 1, 2, 0, 2, 3], serit = [], sIx = [], DILIM = telefon ? 8 : 14;
  for (let i = 0; i <= DILIM; i++) serit.push((i / DILIM) ** 1.35, -1, 0, (i / DILIM) ** 1.35, 1, 0); for (let i = 0; i < DILIM; i++) sIx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const kGeo = ornek(kare4, ix4, yer, bil, n), dGeo = ornek(serit, sIx, dYer, dBil, dn), EKLE = { blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, transparent: true, depthWrite: false };
  const korlar = new T.Mesh(kGeo, new T.ShaderMaterial({ uniforms: un, vertexShader: KOR_V, fragmentShader: KOR_F, ...EKLE, blendDst: T.OneMinusSrcColorFactor }));
  const duman = new T.Mesh(dGeo, new T.ShaderMaterial({ uniforms: un, vertexShader: DUMAN_V, fragmentShader: DUMAN_F, ...EKLE, blendDst: T.OneMinusSrcAlphaFactor, side: T.DoubleSide }));
  korlar.renderOrder = 5; duman.renderOrder = 6; for (const m of [korlar, duman]) { m.frustumCulled = false; m.visible = false; sahne.add(m); }
  const N = telefon ? 1024 : 2048, ENAZ = telefon ? 64 : 128, bos = new T.DataTexture(new Uint8Array(4), 1, 1); bos.needsUpdate = true; UY.uYanik.value = bos; let rt = null;
  const alan = new T.Scene(), am = new T.Mesh(kGeo, new T.ShaderMaterial({ uniforms: { uAn: UY.uAn, uYil: U.uYil, uKm: U.uKm, uYanikK: UY.uYanikK }, vertexShader: ALAN_V, fragmentShader: ALAN_F, ...EKLE, blendDst: T.OneMinusSrcColorFactor, depthTest: false, side: T.DoubleSide })), alanKam = new T.Camera(); am.frustumCulled = false; alan.add(am);

  /* film: gerçek zaman -> film saniyesi. Bir günün süresi o gün görülen nokta sayısıyla artar, boş gün BOS_GUN sürer */
  let F = { gun: [], bas: [], son: 0, toplam: 0 }, t = 0, oynuyor = false, bitti = true, secili = [], oynanan = [], degisti = true, surum = 0, odak = null, gorunen = null; const dinle = new Set(), haber = () => { for (const f of dinle) f(Y); };
  const anAt = d => { const i = Math.floor((d + TR) / GUN), k = F.sira.get(i); return F.bas[k] + ((d + TR) / GUN - i) * (F.bas[k + 1] - F.bas[k]); };
  function filmKur(yillar, { sure, suz } = {}) {
    const BOS = odak && !suz ? BOS_ODAK : BOS_GUN; if (odak && !suz) { suz = odak; sure ||= 10 + 2.5 * (yillar.length - 1); }
    oynanan = [...yillar].sort(); if (!sirali) { F = { gun: [], bas: [0], sira: new Map(), son: 0, toplam: 0, yavas: [] }; for (let i = 0; i < n; i++) bil[i * 3 + 1] = 0; kGeo.attributes.bil.needsUpdate = true; surum++; degisti = true; return; }
    const say = new Map(), tum = new Map(), o = new Set(oynanan);
    for (let i = 0; i < n; i++) if (o.has(yl[i])) { const q = Math.floor((dk[i] + TR) / GUN); tum.set(q, 1); if (!suz || suz(yer[i * 4] + 25, 43 - yer[i * 4 + 1])) say.set(q, (say.get(q) || 0) + 1); }
    const gun = []; for (const y of oynanan) { const l = [...tum.keys()].filter(q => new Date(Date.UTC(2021, 0, 1 + q)).getUTCFullYear() === 2021 + y); if (l.length) for (let q = Math.min(...l); q <= Math.max(...l); q++) gun.push(q); }
    const ag = gun.map(q => say.has(q) ? say.get(q) ** .62 + .4 : 0), top = ag.reduce((p, q) => p + q, 0) || 1, adet = [...say.values()].reduce((p, q) => p + q, 0), S = sure || FILM[0] * kis(.65 + adet / 11000, .65, 1) + FILM[1] * (oynanan.length - 1), bosS = gun.length * BOS, sn = ag.map(w => BOS + w / top * Math.max(S - bosS, 1));
    const bas = [0]; sn.forEach((s, i) => bas.push(bas[i] + s)); F = { gun, bas, sira: new Map(gun.map((q, i) => [q, i])), son: bas.at(-1), toplam: gun.length ? bas.at(-1) + KUYRUK : 0, adet };
    F.say = gun.map(q => say.get(q) || 0); F.birik = [0]; F.say.forEach((v, i) => F.birik.push(F.birik[i] + v)); F.enGun = F.say.reduce((e, v, i) => v > F.say[e] ? i : e, 0);
    // yavaşlık: 7 günlük ortalama; hızlı geçişte gün sayısı değil yalnız ay yazılır
    F.yavas = sn.map((_, i) => { let s = 0, m = 0; for (let k = Math.max(0, i - 3); k <= Math.min(sn.length - 1, i + 3); k++) { s += sn[k]; m++; } return s / m > .085; });
    const sonraki = new Map(); let onc = null; for (let i = 0; i < g; i++) if (o.has(new Date(Date.UTC(2021, 0, 1) + (gDk[i] + TR) * 6e4).getUTCFullYear() - 2021)) { const s = anAt(gDk[i]); if (onc !== null) sonraki.set(gDk[onc], s); onc = i; }
    // aynı geçişin noktaları aynı dakikada görüldü; ekranda en çok 0,3 sn'ye yayılır, sonraki geçişi ve gün sonunu aşmaz
    for (let i = 0; i < n; i++) { if (!o.has(yl[i])) { bil[i * 3 + 1] = -100; continue; } const s = anAt(dk[i]), k = F.sira.get(Math.floor((dk[i] + TR) / GUN)), en = Math.min(.3, (sonraki.get(dk[i]) ?? 1e9) - s, F.bas[k + 1] - s); bil[i * 3 + 1] = s + (i * .7548777 % 1) * en * .98; }
    D.forEach((s, k) => { dBil[k * 3 + 1] = o.has(yl[s.i]) ? anAt(dk[s.i]) : -100; }); kGeo.attributes.bil.needsUpdate = dGeo.attributes.bil.needsUpdate = true; surum++; degisti = true;
  }
  const kur = v => { t = v; bitti = v >= F.toplam; UY.uAn.value = bitti ? 1e4 : v; degisti = true; };

  let anahtar = '';
  const Y = {
    U: { uYanik: UY.uYanik, uYanikK: UY.uYanikK, uYanikA: UY.uYanikA }, korlar, duman, yilSay, dakika: dk, get pencere() { return rt; },
    get sure() { return F.toplam; }, get t() { return t; }, get oynuyor() { return oynuyor; }, get bitti() { return bitti; }, get secili() { return secili; },
    /** Yıl seçimi (0-4). Yeni eklenen yıllar oynar, önceden açık olanlar kor olarak durur. oynat:false hepsini hemen gösterir. */
    sec(yillar, o = {}) {
      const yeni = yillar.filter(y => !secili.includes(y)), kalan = oynanan.filter(y => yillar.includes(y)), degil = yillar.length === secili.length && !yeni.length; if (degil && !o.zorla) return; secili = [...yillar].sort();
      if (yeni.length || o.zorla) { filmKur(secili, o); const oyna = o.oynat !== false && !azHareket; oynuyor = oyna; kur(!oyna ? F.toplam : yeni.length ? F.bas[F.gun.findIndex(q => new Date(Date.UTC(2021, 0, 1 + q)).getUTCFullYear() === 2021 + Math.min(...yeni))] || 0 : 0); }      // çizelge açık yılların hepsini kapsar, film eklenen yılın başından oynar
      else if (!kalan.length) { oynuyor = false; kur(F.toplam); }
      else if (kalan.length < oynanan.length && !bitti) {                // oynayan yıllardan biri kapandı: film kalanlarla aynı tarihten ya da sıradaki yılın başından sürer
        const q = Math.round((Date.parse(Y.tarih().iso) - Date.UTC(2021, 0, 1)) / 864e5), oy = oynuyor, v0 = t - F.bas[F.sira.get(q)]; filmKur(kalan, o); const i = F.gun.findIndex(g => g >= q); kur(i < 0 ? F.toplam : F.gun[i] === q ? F.bas[i] + Math.min(v0, F.bas[i + 1] - F.bas[i]) : F.bas[i]); oynuyor = oy && !bitti;
      } else if (kalan.length < oynanan.length) { filmKur(kalan, o); kur(F.toplam); } haber();
    },
    /** Durdurulan yerden sürer; bitmişse açık yılların hepsini baştan oynatır. */
    oynat(o) { if (!secili.length || azHareket) return; if (bitti || o) { filmKur(secili, o); kur(0); } oynuyor = true; haber(); },
    durdur() { oynuyor = false; haber(); },
    sonaGit() { oynuyor = false; kur(F.toplam); haber(); },
    /** Sinema: önce sec([..], {oynat:false, sure, suz}); sonra her kare için kare(film sn). U.uYil'i çağıran yazar. */
    kare(v) { oynuyor = false; kur(Math.max(0, v)); haber(); },
    adimla(dt) { if (oynuyor) { kur(t + dt); if (bitti) oynuyor = false; haber(); } const d = degisti; degisti = false; return d; },
    /** Filmin t anındaki gerçek tarih (Türkiye saati). gun, hızlı geçişte 0'dır: yalnız ay ve yıl okunur. */
    tarih(v = t) {
      if (!F.gun.length) return null; let l = 0, h = F.gun.length - 1; while (l < h) { const m = (l + h + 1) >> 1; F.bas[m] <= v ? l = m : h = m - 1; } const d = new Date(Date.UTC(2021, 0, 1 + F.gun[l])), gun = F.yavas[l] ? d.getUTCDate() : 0;
      return { gun, tamGun: d.getUTCDate(), ay: AY[d.getUTCMonth()], yil: d.getUTCFullYear(), iso: d.toISOString().slice(0, 10), metin: `${gun ? gun + ' ' : ''}${AY[d.getUTCMonth()]} ${d.getUTCFullYear()}` };
    },
    anAt: iso => { const q = Math.round((Date.parse(iso) - Date.UTC(2021, 0, 1)) / 864e5), k = F.sira?.get(q); return k === undefined ? null : F.bas[k]; },
    /** Araziye oturtma: bir karo inince ya da çıkınca çağrılır. */
    kotla(f = yukM) { for (let i = 0; i < n; i++) bil[i * 3 + 2] = f(px[i], pz[i]); D.forEach((s, k) => { dBil[k * 3 + 2] = f(s.x, s.z); }); kGeo.attributes.bil.needsUpdate = dGeo.attributes.bil.needsUpdate = true; degisti = true; },
    /** Ana çizimden önce: görünürlük ve bakışın çevresindeki yanıklık penceresi. Değişen yoksa bir şey çizmez. */
    ciz() {
      const yv = U.uYil.value, var_ = yv.some(v => v > .001), k = U.uKam.value, m = U.uMer.value, d = k.distanceTo(m); korlar.visible = var_; duman.visible = var_ && !bitti && !azHareket;
      UY.uYanikA.value = var_ ? 1 - yum(260, 620, d) : 0; if (!UY.uYanikA.value) { UY.uYanik.value = bos; anahtar = ''; return; }
      const W = kis(2 ** Math.ceil(Math.log2(d * 2.2)), ENAZ, 1024), ad = W / 32, ox = (m.x - k.x) / d * .22 * W, oz = (m.z - k.z) / d * .22 * W, x = Math.round((m.x + ox - W / 2) / ad) * ad, z = Math.round((m.z + oz - W / 2) / ad) * ad, y = `${W},${x},${z},${UY.uAn.value},${surum},${yv.join()}`;
      if (y === anahtar) { UY.uYanik.value = rt.texture; return; } anahtar = y; if (!rt) rt = new T.WebGLRenderTarget(N, N, { depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false });
      UY.uYanikK.value.set(x, z, W, W); const es = R.getRenderTarget(); R.setRenderTarget(rt); R.clear(); R.render(alan, alanKam); R.setRenderTarget(es); UY.uYanik.value = rt.texture;
    },
    /** Seçili yılların yanıklığı, 0-1, filmin sonundaki hâli. YANIK_GLSL'deki yanikOku(p).r ile aynı alan (uYanikA'sız). */
    yanikAt(lon, lat, yillar = secili) { return yanikXZ((lon - 35) * KX, (39 - lat) * KZ, yillar); },
    yanikXZ: (x, z, yillar = secili) => yanikXZ(x, z, yillar),
    /** Izgara: kuzeybatı köşeden, satır satır, piksel merkezlerinde 0-255. kutu = [batı, güney, doğu, kuzey] derece. */
    yanikKaro([ba, gu, d, ku], nx, ny, yillar = secili) { const o = new Uint8Array(nx * ny); for (let j = 0, k = 0; j < ny; j++) for (let i = 0; i < nx; i++, k++) o[k] = Math.round(255 * yanikXZ((ba + (i + .5) / nx * (d - ba) - 35) * KX, (39 - (ku - (j + .5) / ny * (ku - gu))) * KZ, yillar)); return o; },
    /** Bölge seçimi: film o bölgenin noktalarına göre yavaşlar, çizelge yalnız onları sayar. f(boylam, enlem) ya da null. */
    odakla(f, o = {}) { odak = f; if (!secili.length) return; filmKur(secili, o); const oyna = o.oynat !== false && !azHareket; oynuyor = oyna; kur(oyna ? -(o.bekle || 0) : F.toplam); haber(); },
    /** Çizelgede sürükleme: i, filmin gün sırası. O günün sonu gösterilir, film durur. */
    gunGit(i) { oynuyor = false; kur(i >= F.gun.length - 1 ? F.toplam : F.bas[i + 1] - 1e-3); haber(); },
    /** Çizelgenin gösterdiği gün aralığı (iso, iso); null hepsi. Tur, yangının sürdüğü günleri yakından gösterir. */
    aralik(a) { gorunen = a; surum++; haber(); },
    /** Zaman çizelgesi: büyük tarih, o güne kadarki nokta sayısı, günlük sütunlar ve sürüklenen imleç. */
    arayuz(el) {
      el.innerHTML = '<div class="zb"><b></b><button class="metin" type="button"></button></div><p class="zn"></p><div class="zc"><canvas aria-hidden="true"></canvas><input type="range" min="0" step="1" aria-label="Tarih"></div><div class="ze" aria-hidden="true"></div>';
      const [bas, zn, zc, ze] = el.children, [ta, dg] = bas.children, [tv, ar] = zc.children, c = tv.getContext('2d'), sy = v => v.toLocaleString('tr-TR'); let son = '', eksen = '';
      const gunT = i => { const d = new Date(Date.UTC(2021, 0, 1 + F.gun[i])); return { d: d.getUTCDate(), m: d.getUTCMonth(), y: d.getUTCFullYear() }; }, ad = i => { const q = gunT(i); return `${q.d} ${AY[q.m]} ${q.y}`; };
      const sira = v => { let l = 0, h = F.gun.length - 1; while (l < h) { const m = (l + h + 1) >> 1; F.bas[m] <= v ? l = m : h = m - 1; } return l; };
      const yaz = () => {
        el.hidden = !secili.length || !F.gun.length; if (el.hidden) { son = ''; return; }
        const G = F.gun.length, W = zc.clientWidth, H = zc.clientHeight, i = bitti ? G - 1 : sira(t), s = [i, t < 0, oynuyor, bitti, surum, W, H].join(); if (s === son) return; son = s;
        const a = gorunen ? Math.max(0, F.sira.get(isoGun(gorunen[0]))) : 0, b = gorunen ? F.sira.get(isoGun(gorunen[1])) : G - 1, n = b - a + 1, q = Y.tarih();
        ta.textContent = bitti ? (oynanan.length === 1 ? 2021 + oynanan[0] : oynanan.every((y, k) => !k || y === oynanan[k - 1] + 1) ? `${2021 + oynanan[0]}-${2021 + oynanan.at(-1)}` : oynanan.map(y => 2021 + y).join(', ')) : oynuyor ? q.metin : `${q.tamGun} ${q.ay} ${q.yil}`;
        zn.textContent = !F.adet ? 'Bu bölgede yangın noktası yok' : bitti ? `En yoğun gün ${ad(F.enGun)}, ${sy(F.say[F.enGun])} nokta` : `${sy(t < 0 ? 0 : F.birik[i + 1])} nokta görüldü`;
        dg.textContent = bitti ? 'Yeniden oynat' : oynuyor ? 'Durdur' : 'Sürdür'; dg.hidden = azHareket; ar.max = G - 1; ar.value = t < 0 ? 0 : i; ar.setAttribute('aria-valuetext', ad(i));
        if (!W) return; const p = Math.min(devicePixelRatio || 1, 3); if (tv.width !== Math.round(W * p) || tv.height !== Math.round(H * p)) { tv.width = Math.round(W * p); tv.height = Math.round(H * p); } c.setTransform(p, 0, 0, p, 0, 0); c.clearRect(0, 0, W, H);
        const top = Math.max(F.birik[b + 1] - F.birik[a], 1), im = t < 0 ? 0 : bitti ? W : (i - a + 1) / n * W, tab = H - 8, yol = () => { c.beginPath(); c.moveTo(0, tab); for (let k = a; k <= b; k++) c.lineTo((k - a + 1) / n * W, tab - (F.birik[k + 1] - F.birik[a]) / top * (tab - 3)); };
        const dol = (renk, x0, x1) => { c.save(); c.beginPath(); c.rect(x0, 0, x1 - x0, H); c.clip(); yol(); c.lineTo(W, tab); c.closePath(); c.fillStyle = renk + '40'; c.fill(); yol(); c.strokeStyle = renk; c.lineWidth = 2; c.lineJoin = 'round'; c.stroke(); c.restore(); }; dol('#a8a8a8', im, W); dol('#ff7a2e', 0, im);      // birikimli eğri: o güne kadar görülen nokta sayısı
        c.fillStyle = '#ffffff55'; c.fillRect(0, tab, W, 2); c.fillStyle = '#ff7a2e'; c.fillRect(0, tab, kis(im, 0, W), 2); if (!bitti) { c.fillStyle = '#fff'; c.fillRect(kis(im - 1, 0, W - 2), 0, 2, H); }
        const e = [surum, W].join(); if (e === eksen) return; eksen = e; const et = []; let onc = -99;
        for (let k = a; k <= b; k++) { const q = gunT(k), x = (k - a) / n * 100, yb = oynanan.length > 1; let y = ''; if (gorunen) { if (!((k - a) % 2)) y = `${q.d} ${AY[q.m].slice(0, 3)}`; } else if (yb) { if (!k || gunT(k - 1).y !== q.y) y = q.y; } else if ((!k || gunT(k - 1).m !== q.m) && !(q.m % 3)) y = AY[q.m]; if (y && x - onc > 9 && x < 94) { et.push(`<span style="left:${x.toFixed(2)}%">${y}</span>`); onc = x; } } ze.innerHTML = et.join('');
      };
      dg.onclick = () => oynuyor ? Y.durdur() : Y.oynat(); ar.oninput = () => Y.gunGit(+ar.value); dinle.add(yaz); new ResizeObserver(yaz).observe(zc); yaz(); return () => dinle.delete(yaz);
    },
    birak() { sahne.remove(korlar, duman); kGeo.dispose(); dGeo.dispose(); for (const m of [korlar, duman, am]) m.material.dispose(); rt?.dispose(); bos.dispose(); },
  };
  /* yanikXZ: 1 km'lik kovalar; formül ALAN_V ve ALAN_F ile aynı */
  const kova = new Map(); for (let i = 0; i < n; i++) { const k = Math.floor(px[i]) * 4096 + Math.floor(pz[i]); let l = kova.get(k); if (!l) kova.set(k, l = []); l.push(i); }
  function yanikXZ(x, z, yillar) {
    const [sx, sz] = sapma(x, z), cx = Math.floor(sx), cz = Math.floor(sz); let kalan = 1;
    for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) { const l = kova.get((cx + p) * 4096 + cz + q); if (l) for (const i of l) if (yillar.includes(yl[i])) { const r2 = (sx - px[i]) ** 2 + (sz - pz[i]) ** 2, k = 1 - r2 / (YR * YR); if (k > 0) kalan *= 1 - (.5 + .42 * yum(.08, .5, yer[i * 4 + 2])) * k * k; } }
    return 1 - kalan;
  }
  filmKur([]); kur(0); Y.kotla(); return Y;
}
