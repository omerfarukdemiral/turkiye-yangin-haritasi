// Işık ve hava: alçak akşam güneşi, arazinin uzun gölgesi, vadi pusu, hava perspektifi, denizde güneş yansıması.
// golge.js'e takılan GLSL parçaları ve onları besleyen uniform'lar. three.js'e bağımlılığı yoktur, T dışarıdan verilir.
//
// Güneşin yüksekliği GERÇEK (abartısız) araziye göre sabittir; sahnedeki açı dikey abartıyla birlikte büyür.
// Böylece yakınlaşırken abartı değişse de gölgenin yeri değişmez.
// Gölge, 1_arazi.py'nin 285 derece için hesapladığı ufuk tanjantından gelir (isik.webp, k/*_i.webp): güneş yönü değişirse o adım yeniden çalışmalı.

export const YON = 285, TAN = .18;                                 // yön (derece), gerçek arazide güneş yüksekliğinin tanjantı: 10,2 derece
// Düz ve açık zemine düşen güneş ve gökyüzü ışığı (doğrusal renk). Toplamları lejantın ışığıdır.
export const GUNES_D = [1.20, .970, .705], GOK_D = [.350, .390, .480];
export const duzIsik = () => GUNES_D.map((v, i) => v + GOK_D[i]);
const v3 = a => `vec3(${a.map(x => x.toFixed(5)).join(',')})`;

// ORTAK içindeki pusRenk ve puslu'nun yerine geçer (aynı adlar, aynı imzalar). Beklediği uniform'lar: uKam uMer uGunes uPus uGece; sabitler: YER HA; işlev: egri.
export const HAVA_ORTAK = `
uniform vec4 uHv;                                             // x alçak pus (1/km), y vadi pusu, z güneş tanjantı (gerçek arazi), w dikey abartı
const vec3 BR=vec3(.62,.84,1.18),BA=vec3(.90,1.,1.10);        // yüksek hava maviyi daha çok saçar, alçak pus neredeyse renksiz
float hvYan(vec3 v){return dot(normalize(v.xz+1e-5),normalize(uGunes.xz));}      // 1 güneşe doğru, -1 güneş arkada
vec3 pusRenk(vec3 v){                                         // ufka yakın havanın rengi
  float y=hvYan(v),s=max(y,0.);
  return (vec3(.150,.205,.285)+vec3(.135,.085,.040)*pow(s,4.)+vec3(.060,.032,.010)*(.5+.5*y))*mix(1.,.40,uGece);}
float hvYol(float a0,float a1,float L,float mu,float H){      // yoğunluğu yükseklikle e tabanında azalan katmanda alınan yol, km
  float e1=exp(-a1/H),e0=exp(-a0/H),da=a0-a1,duz=abs(da)<.006*H?L*e1:L*H*(e1-e0)/da;
  return min(max(duz,H*e1*(1.-e0)/(mu+.025)),L);}
vec3 hvPus(vec3 c,vec3 p,float vadi,vec3 go){                 // vadi: hvVadi çıktısı ya da 0; go: hvGolge çıktısı ya da 1
  vec3 v=p-uKam;float L=length(v);v/=L;float a1=max(p.y+egri(p.xz),0.),a0=max(uKam.y+egri(uKam.xz),0.);
  float mu=max(dot(-v,normalize(vec3((p.x-uMer.x)/YER,1.,(p.z-uMer.z)/YER))),0.);
  vec3 R=pusRenk(v);
  if(vadi>.002){                                              // vadi tabanındaki ince katman: güneş alan yerde sıcak, gölgede serin
    float t=uHv.y*vadi*mix(.50,1.,go.g)*min(1./max(mu,.22),L/(.16*uHv.w));
    vec3 w=(vec3(.165,.215,.290)+vec3(.340,.225,.115)*go*(.65+.35*hvYan(v)))*mix(1.,.24,uGece);
    c=mix(w,c,exp(-t));}
  float y=hvYol(a0,a1,L,mu,HA),k=hvYol(a0,a1,L,mu,.75*uHv.w);
  vec3 G=exp(-BR*uPus*y-BA*uHv.x*k);return c*G+R*(1.-G);}
vec3 puslu(vec3 c,vec3 p){return hvPus(c,p,0.,vec3(1.));}
`;

// Köşe gölgelendiricisi: g derece (0-20, 0-8) -> x vadi tabanı km, y pus ağırlığı. Veri uH0 yükseklik dokusunun altına eklenen satırlardadır:
// arazi gölgelendiricisi 16 doku sınırını zaten doldurduğu için yeni sampler açılmaz. uH0 bildirimi (YUK) bundan önce gelmeli.
export const HAVA_KOSE = `
vec2 hvVadiOku(vec2 g){
  vec2 p=clamp(g*48.,vec2(0.),vec2(960.,384.));vec2 i=min(floor(p),vec2(959.,383.)),f=p-i;ivec2 k=ivec2(i)+ivec2(0,769);
  vec4 a=vec4(texelFetch(uH0,k,0).r,texelFetch(uH0,k+ivec2(1,0),0).r,texelFetch(uH0,k+ivec2(0,1),0).r,texelFetch(uH0,k+ivec2(1,1),0).r),b=floor(a),c=a-b;
  vec4 w=vec4((1.-f.x)*(1.-f.y),f.x*(1.-f.y),(1.-f.x)*f.y,f.x*f.y);return vec2(dot(b,w)*.001,dot(c,w)/.96);}
`;

// Arazi, ağaç ve benzeri yüzeyler için. HAVA_ORTAK'tan sonra gelir.
export const HAVA_YUZEY = `
// Vadi pusunun yoğunluğu 0-1. t: hvVadiOku çıktısı (varying); p: sahne noktası (eğrilik uygulanmış)
float hvVadi(vec2 t,vec3 p){return t.y*exp(-max((p.y+egri(p.xz))/uHv.w-t.x,0.)/.16);}
// Güneşin görünen payı, kanal başına. ufuk: gerçek arazideki ufuk tanjantı (ışık dokusunda x*x*.7); w: yarı gölge genişliği
vec3 hvGolge(float ufuk,float w){                             // gölge sınırında kırmızı biraz önce ulaşır; fazlası risk rengi gibi okunuyor
  return smoothstep(vec3(-1.10,-1.,-.95)*w,vec3(.93,1.,1.05)*w,vec3(uHv.z-ufuk));}
// Yüzeye gelen ışık. n birim normal (abartılı arazide), go: hvGolge, kos: gökyüzü görünürlüğü 0-1, cukur: ince ölçek örtme çarpanı (yoksa 1)
vec3 hvIsik(vec3 n,vec3 go,float kos,float cukur){
  float r=max(dot(n,uGunes),0.)/uGunes.y;r=r<1.?r:1.+(r-1.)/(1.+.62*(r-1.));          // yatık güneşte yamaç yanmasın
  float y=dot(n.xz,normalize(uGunes.xz));
  return ${v3(GUNES_D)}*r*go+${v3(GOK_D)}*kos*(.55+.45*n.y)*cukur*(vec3(1.)+vec3(.30,.16,.02)*y)
    +vec3(.125,.085,.055)*(1.-n.y);}
// Harita kuralı, fizik değil: skor rengi gölgede de okunmalı. risk: skor katmanının payı 0-1. hvIsik'e eklenir.
vec3 hvRiskDolgu(float risk,vec3 go){return vec3(.30,.140,.125)*risk*(1.-go);}
// Aynı nedenle vadi pusu skorlu yerde incelir. hvVadi çıktısıyla çarpılır.
float hvRiskPus(float risk){return 1.-.45*risk;}
`;

// Deniz ve göl yüzeyi. HAVA_YUZEY'den sonra gelir.
export const HAVA_SU = `
vec3 hvGokyuzu(vec3 r){float t=1.-clamp(r.y,0.,1.);return mix(vec3(.040,.070,.125)*mix(1.,.45,uGece),pusRenk(r)*1.15,t*t*t);}
// s: suyun kendi rengi, sn: dalga normali, v: noktadan kameraya birim yön, go: hvGolge
vec3 hvSu(vec3 s,vec3 sn,vec3 v,vec3 go){
  float nv=max(dot(sn,v),.02),f=.02+.70*pow(1.-nv,5.);vec3 r=reflect(-v,sn);r.y=abs(r.y);
  vec3 h=normalize(uGunes+v);float c=max(dot(h,sn),.05),c2=c*c,t=(1.-c2)/c2,fh=.02+.98*pow(1.-max(dot(h,v),0.),5.);
  float d1=exp(-t/.030)/(.0942*c2*c2),d2=exp(-t/.13)/(.408*c2*c2);                    // dalga eğimi dağılımı: dar parıltı ve geniş ışıma
  vec3 g=(vec3(1.,.80,.60)*.36*d1+vec3(.60,.58,.56)*.10*d2)*fh/(4.*nv+.35);g/=1.+max(g.r-.02,0.)*1.9;            // parlak uç yumuşar: yazı ve ad okunur kalır
  return s*(.80+vec3(.95,.86,.72)*dot(go,vec3(.333)))+f*hvGokyuzu(r)+g*go;}
`;

const kis = (v, a, b) => Math.max(a, Math.min(b, v)), yum = (a, b, v) => { const t = kis((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, kar = (a, b, t) => a + (b - a) * t;

/** Malzemelerin paylaştığı uniform. */
export const havaUniform = T => ({ uHv: { value: new T.Vector4(0, 0, TAN, 2) } });

/** Genel yükseklik ızgarasının (1921x769) altına vadi verisini ekler: tam kısım taban (m), kesir ağırlık x 0,96. Dönen dizi 1921x1154'tür.
 *  tampon: genel/vadi.bin, ac: gzip açan işlev (harita.js'teki ac: ArrayBuffer -> Uint8Array). Dosya yoksa tampon null: pus kapalı kalır. */
export const YUK_SATIR = 769 + 385;
export async function vadiEkle(H0, tampon, ac) {
  const X = 1921, nx = 961, ny = 385, o = new Float32Array(X * YUK_SATIR); o.set(H0); if (!tampon) return o;
  const b = await ac(tampon), n = nx * ny * 2;
  for (let j = 0, i = 0; j < ny * 2; j++) for (let k = 0, t = 0; k < nx; k++, i++) {
    t += (b[i] | b[i + n] << 8) << 16 >> 16; o[(769 + j % ny) * X + k] += j < ny ? Math.max(t, 0) * 4 : t / 64 * .96;
  }
  return o;
}

/** Her karede, U.uAb kurulduktan sonra. d: kameranın hedefe uzaklığı (km). uGunes, uPus ve uHv'yi yazar. */
export function havaKur(U, d) {
  const ab = U.uAb.value, t = TAN * ab, k = 1 / Math.hypot(1, t), a = YON * Math.PI / 180;
  U.uGunes.value.set(Math.sin(a) * k, t * k, -Math.cos(a) * k);
  U.uPus.value = kar(.0030, .0009, yum(60, 900, d));
  U.uHv.value.set(kar(.0075, .0040, yum(60, 900, d)), kar(.030, .105, yum(8, 45, d)) * kar(1, .52, yum(80, 700, d)), TAN, ab);
}
