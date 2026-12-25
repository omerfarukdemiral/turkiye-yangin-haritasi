// Yollar: karolardan (y/) okunur, düz izdüşümde küçük bir ara dokuya yazılır, arazi gölgelendiricisi oradan boyar.
// Ara dokunun her noktası: xy en yakın yola giden vektör (km), z yol sınıfı (0 yok), w yola uzaklık dokusu (tam kısım riskli orman payı 0-15, kesir uzaklık).
// Bu yüzden çizgi arazinin boyasıdır: dağın arkasından görünmez, kalınlığı her yakınlıkta aynıdır. Yalnız gösterimdir, skora girmez.
import * as T from './three/three.module.js';

/** Riskli ormanda yola yaklaşık 1 km'den uzak yerin rengi. stil.css içindeki .uz aynı renktir. */
const UZAK_RENK = [.52, .24, .92];
const v3 = a => `vec3(${a.map(x => x.toFixed(3)).join(',')})`;
const DUZ = `
uniform highp mat4 uYPV;uniform vec2 uYB;uniform float uYTy;
vec4 yolDuz(vec2 r){vec4 c=uYPV*vec4(r.x,uYTy-dot(r,r)/12742.,r.y,1.);c.xy*=vec2(1./1.15,1./1.4);return c;}`;
/** Arazi: r bakış merkezine göre yer (km), J yerin ekrana göre türevi, uzak kameraya uzaklık (km), kat karartma */
export const YOL_GLSL = `
uniform highp sampler2D uYolT;uniform vec4 uYolA;uniform float uYolPR;                                        // uYolA: çizgi, uzaklık rengi, çizgi menzili (km), kameranın bakış uzaklığı (km)
` + DUZ + `
float yolBant(float m,float h){return 1.-smoothstep(h-.6,h+.6,m);}
vec3 yolCiz(vec3 c,vec2 r,mat2 J,float uzak,float kat,float gor){
  vec4 q=yolDuz(r);if(q.w<=0.)return c;vec2 t=(q.xy/q.w*.5+.5)*uYB-.5;if(t.x<0.||t.y<0.||t.x>uYB.x-2.||t.y>uYB.y-2.)return c;
  ivec2 b=ivec2(t);vec2 f=t-vec2(b);vec4 s[4];s[0]=texelFetch(uYolT,b,0);s[1]=texelFetch(uYolT,b+ivec2(1,0),0);s[2]=texelFetch(uYolT,b+ivec2(0,1),0);s[3]=texelFetch(uYolT,b+1,0);
  if(uYolA.y>0.){vec4 k=vec4((1.-f.x)*(1.-f.y),f.x*(1.-f.y),(1.-f.x)*f.y,f.x*f.y);float pay=0.,d=0.;for(int i=0;i<4;i++){pay+=k[i]*floor(s[i].w)/15.;d+=k[i]*fract(s[i].w);}
    float z=min(d*1.4142/.98,1.),L=dot(c,vec3(.25,.65,.10));                                                        // z = karekök(uzaklık / 2000 m): 1 km .707
    c=mix(c,${v3(UZAK_RENK)}*kat*(.42+1.05*L),smoothstep(.15,.7,pay)*smoothstep(.66,.76,z)*.86*uYolA.y*gor);}
  if(uYolA.x<=0.)return c;float D=J[0].x*J[1].y-J[1].x*J[0].y;if(abs(D)<1e-14)return c;mat2 JI=mat2(J[1].y,-J[0].y,-J[1].x,J[0].x)/D;float px=sqrt(abs(D));
  float en=1e9,sn=0.;bool dolu=true;vec2 o=vec2(0.),v0=s[0].xy;float ayri=0.;
  for(int i=0;i<4;i++){if(s[i].z<.5){dolu=false;continue;}float m=length(JI*s[i].xy);if(m<en){en=m;sn=s[i].z;}ayri=max(ayri,length(JI*(s[i].xy-v0)));}
  if(sn<.5)return c;if(dolu&&ayri<3.2*uYolPR){o=mix(mix(s[0].xy,s[1].xy,f.x),mix(s[2].xy,s[3].xy,f.x),f.y);en=length(JI*o);}
  bool ana=sn<1.5,koy=sn<2.5&&!ana,sok=sn>2.5&&sn<3.5,uy=sn>4.5;
  float me=uYolA.z,a=ana?1.:koy?1.-smoothstep(me*4.5,me*7.,uzak):sok?(1.-smoothstep(me*.30,me*.62,uzak))*.62:mix(1.,.62,smoothstep(me*.8,me*2.5,uzak))*(1.-smoothstep(me*3.6,me*6.,uzak));
  float en0=(ana?1.05:koy?.80:sok?.50:.62)*uYolPR*mix(1.,.70,smoothstep(20.,120.,uYolA.w))*mix(1.,.72,smoothstep(250.,900.,uYolA.w)),h=clamp((ana?.0045:koy?.0028:sok?.0022:.0018)/px,en0,6.*uYolPR);
  vec3 y=ana?vec3(1.,.97,.90):koy?vec3(.96,.93,.86):sok?vec3(.80,.79,.77):uy?vec3(.46,.86,1.):vec3(.98,.83,.52);a*=(1.-smoothstep(uYolA.w*1.5+.5,uYolA.w*2.6+1.,uzak))*(1.-smoothstep(5.,12.,ayri/uYolPR));                                                  // yatık bakışta ufka yakın yerde ara dokunun bir noktası kilometreleri kaplar, çizgi dikey çubuğa döner
  a*=uYolA.x*mix(.92,.62,smoothstep(1.2,4.,h/uYolPR));
  c=mix(c,c*.45,yolBant(en,h+1.1*uYolPR)*a*.75);return mix(c,y*kat,yolBant(en,h)*a);}
`;
/** Ağaç: yolun üstüne düşen ağaç dikilmez. p sahne yeri (km), dönen 0-1 */
export const YOL_AGAC = `
uniform highp sampler2D uYolT;uniform float uYolAg;uniform vec3 uMer;` + DUZ + `
float agacYol(vec3 p){if(uYolAg<=0.)return 1.;vec4 q=yolDuz(p.xz-uMer.xz);if(q.w<=0.)return 1.;vec2 t=q.xy/q.w*.5+.5;if(t.x<0.||t.y<0.||t.x>=1.||t.y>=1.)return 1.;
  vec4 s=texelFetch(uYolT,ivec2(t*uYB),0);return s.z<.5?1.:smoothstep(.0065,.0095,length(s.xy)-(s.z<1.5?.004:0.));}`;

const ZEMIN_Y = `
uniform highp mat4 uYT;uniform vec3 uYK;uniform vec2 uYB;uniform float uYTy;                                     // uYT: ekran -> bakış merkezine göre ışın, uYK: kamera (merkeze göre)
vec2 yerNe(){vec2 n=(gl_FragCoord.xy/uYB*2.-1.)*vec2(1.15,1.4);vec4 a=uYT*vec4(n,1.,1.);vec3 d=normalize(a.xyz/a.w-uYK);
  float A=dot(d.xz,d.xz)/12742.,B=d.y+dot(uYK.xz,d.xz)/6371.,C=uYK.y+dot(uYK.xz,uYK.xz)/12742.-uYTy,D=B*B-4.*A*C;if(D<0.||B>=0.)return vec2(1e6);float t=2.*C/(-B+sqrt(D));return uYK.xz+d.xz*t;}`;
const CV = DUZ + `
attribute vec4 aS;attribute float aC;uniform vec2 uYo;uniform vec3 uYolS;uniform float uYolYak;flat varying vec4 vS;flat varying vec2 vC;   // uYo: karonun köşesi (merkeze göre km), uYolS: köy, sokak, toprak yol menzili
void main(){
  gl_Position=vec4(2.,2.,2.,1.);vC=vec2(aC,0.);vec2 p0=uYo+aS.xy,p1=uYo+aS.zw;vS=vec4(p0,p1);vec4 a=yolDuz(p0),b=yolDuz(p1);if(a.w<uYolYak&&b.w<uYolYak)return;
  float u=min(max(a.w,uYolYak),max(b.w,uYolYak));if(aC>1.5&&u>(aC<2.5?uYolS.x:aC<3.5?uYolS.y:uYolS.z))return;
  if(a.w<uYolYak)a=mix(a,b,(uYolYak-a.w)/(b.w-a.w));else if(b.w<uYolYak)b=mix(b,a,(uYolYak-b.w)/(a.w-b.w));
  vec2 A=(a.xy/a.w*.5+.5)*uYB,B=(b.xy/b.w*.5+.5)*uYB,d=B-A;if(max(A.x,B.x)<-9.||max(A.y,B.y)<-9.||min(A.x,B.x)>uYB.x+9.||min(A.y,B.y)>uYB.y+9.)return;
  float L=length(d),h=clamp(.0135*uYB.y/1.4*1.866/u,3.5,140.);d=L>1e-4?d/L:vec2(1.,0.);vC.y=h;vec2 p=mix(A,B,position.x)+d*(position.x*2.-1.)*h+vec2(-d.y,d.x)*position.y*h;gl_Position=vec4(p/uYB*2.-1.,0.,1.);}`;
const CF = ZEMIN_Y + `flat varying vec4 vS;flat varying vec2 vC;
void main(){vec2 p=yerNe(),d=vS.zw-vS.xy,v=vS.xy+d*clamp(dot(p-vS.xy,d)/max(dot(d,d),1e-12),0.,1.)-p;float r=length(v);if(r>1e4)discard;
  gl_FragDepth=clamp(r/(r+.05)*.98+(vC.x>4.5?.004:0.),0.,1.);gl_FragColor=vec4(v,vC.x,0.);}`;
const ZF = ZEMIN_Y + `uniform sampler2D uYolU;uniform vec4 uYm;
void main(){vec2 g=(yerNe()+uYm.xy)/uYm.zw+vec2(10.,4.);vec2 t=g/vec2(20.,8.);float w=0.;
  if(t.x>0.&&t.y>0.&&t.x<1.&&t.y<1.){float y=clamp(t.y,.0005,.9995)*.5;w=floor(textureLod(uYolU,vec2(t.x,y+.5),0.).r*15.+.5)+textureLod(uYolU,vec2(t.x,y),0.).r*.98;}gl_FragColor=vec4(0.,0.,0.,w);}`;

export function yolKur({ R, U, KX, KZ, getir, gorsel, ac, telefon, degisti }) {
  const u = value => ({ value }), bos = new T.DataTexture(new Float32Array(4), 1, 1, T.RGBAFormat, T.FloatType); bos.needsUpdate = true;
  const un = { uYolT: u(bos), uYolA: u(new T.Vector4(0, 0, 30, 1)), uYolPR: U.uPR, uYPV: u(new T.Matrix4()), uYB: u(new T.Vector2(1, 1)), uYTy: u(0), uYolAg: u(0) }, S = { uYT: u(new T.Matrix4()), uYK: u(new T.Vector3()), uYolS: u(new T.Vector3()), uYolYak: u(.01), uYolU: u(null), uYm: u(new T.Vector4()) };
  const MENZIL = telefon ? 15 : 30, SINIR4 = telefon ? 14 : 48, KARO = new Map(), sahne = new T.Scene(), kam = new T.Camera(); let rt = null, D = null, soz = null, uzakPx = null, inen = 0, hata = 0;
  const kose = new T.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3), dizi = new T.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1);
  const zm = new T.ShaderMaterial({ uniforms: { ...un, ...S }, vertexShader: 'void main(){gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: ZF, depthTest: false, depthWrite: false, blending: T.NoBlending });
  { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const m = new T.Mesh(g, zm); m.frustumCulled = false; m.renderOrder = -1; sahne.add(m); S.zemin = m; }
  function coz(b, L, X, Y) {
    const q = new Int32Array(b.buffer.slice(b.byteOffset, b.byteOffset + 8)), ns = q[0], n = q[1]; let o = 8; const u16 = k => { const a = new Uint16Array(k); for (let i = 0; i < k; i++) a[i] = b[o + i] | b[o + k + i] << 8; o += 2 * k; return a; };
    const uz = u16(ns), c = b.subarray(o, o += ns), x = u16(n), y = u16(n), boy = L ? 1 / L : 20, kx = KX * boy * 1.25 / 32768, kz = KZ * boy * 1.25 / 32768, px = KX * boy * .125, pz = KZ * boy * .125, s = new Float32Array((n - ns) * 4), cc = new Uint8Array(n - ns);
    for (let i = 0, k = 0, m = 0; i < ns; i++) { let a = 0, e = 0, ox = 0, oz = 0; for (let j = 0; j < uz[i]; j++, k++) { a = (a + x[k]) & 65535; e = (e + y[k]) & 65535; const gx = a * kx - px, gz = e * kz - pz; if (j) { s[m * 4] = ox; s[m * 4 + 1] = oz; s[m * 4 + 2] = gx; s[m * 4 + 3] = gz; cc[m++] = c[i]; } ox = gx; oz = gz; } }
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', kose); g.setIndex(dizi); g.setAttribute('aS', new T.InstancedBufferAttribute(s, 4)); g.setAttribute('aC', new T.InstancedBufferAttribute(cc, 1)); g.instanceCount = n - ns;
    const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { ...un, ...S, uYo: u(new T.Vector2()) }, vertexShader: CV, fragmentShader: CF, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.ZeroFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }));
    m.frustumCulled = false; m.visible = false; m.kose = [(X / (L || .05) - 10) * KX, (Y / (L || .05) - 4) * KZ]; return m;
  }
  async function yukle(k) {
    k.d = 1; inen++; try { const m = coz(await ac(await getir(`y/${k.ad}.bin`)), k.L, k.X, k.Y); k.m = m; sahne.add(m); k.d = 2; k.kez = 0; } catch (e) { if (/ 404$/.test(e.message)) { k.d = 3; console.warn('yol karosu yok', k.ad); inen--; return degisti(); } k.d = 0; k.kez = (k.kez || 0) + 1; k.bek = performance.now() + Math.min(60, 2 ** k.kez) * 1000; hata++; if (k.kez === 1) console.warn('yol karosu inmedi', k.ad, e.message); setTimeout(degisti, Math.min(60, 2 ** k.kez) * 1000 + 50); }
    inen--; degisti();
  }
  const hazirla = () => soz ||= (async () => {
    const [d, im, o] = await Promise.all([getir('y/dizin.json', 'json'), gorsel('y/uzak.webp'), getir('y/ilce.json', 'json')]);
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const q = c.getContext('2d', { willReadFrequently: true }); q.drawImage(im, 0, 0); const p = q.getImageData(0, 0, im.width, im.height).data; uzakPx = { d: new Uint8Array(im.width * im.height), w: im.width, h: im.height / 2 }; for (let i = 0; i < uzakPx.d.length; i++) uzakPx.d[i] = p[i * 4];
    const t = new T.DataTexture(uzakPx.d, im.width, im.height, T.RedFormat, T.UnsignedByteType); t.unpackAlignment = 1; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; S.uYolU.value = t; D = d; degisti(); return { d, o };
  })().catch(e => { soz = null; console.error('yol verisi yüklenemedi', e); return null; });
  const al = (L, X, Y) => { const ad = `${L}/${X}_${Y}`; let k = KARO.get(ad); if (!k) KARO.set(ad, k = { ad, L, X, Y, d: 0, m: null, son: 0 }); k.son = performance.now(); return k; };
  /** cz, ur: istenen çizgi ve uzaklık rengi (0-1); s durum, ty merkezin çizilen yüksekliği, kesitte(gx, gy, boy) */
  function kare(cz, ur, s, ty, kamera, w, h, kesitte) {
    const g = s.d < MENZIL * 5.5 ? 1 : 0, A = un.uYolA.value; if (!D || cz <= .004 && ur <= .004) { A.x = A.y = 0; un.uYolAg.value = 0; return; }
    A.set(cz, ur, MENZIL, s.d); const kp = kamera.position, ist = [], gorunen = new Set(), uz = (gx, gy, b) => { const x = (gx - 10) * KX, z = (gy - 4) * KZ; return Math.hypot(Math.max(x - kp.x, kp.x - x - b * KX, 0), Math.max(z - kp.z, kp.z - z - b * KZ, 0), kp.y - ty); };
    if (cz > .004) {
      if (!g) { const k = al(0, 0, 0); ist.push([0, k]); gorunen.add(k); }
      else for (let y = 0; y < 8; y++) for (let x = 0; x < 20; x++) { if (D.duzey[1][y][x] !== '1' || !kesitte(x, y, 1)) continue; const u1 = uz(x, y, 1); if (u1 > MENZIL * 7) continue; const l4 = []; let eks = false;
        if (u1 < MENZIL * 1.05) for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const X = x * 4 + i, Y = y * 4 + j, u4 = uz(X / 4, Y / 4, .25); if (D.duzey[4][Y][X] !== '1' || !kesitte(X / 4, Y / 4, .25)) continue; const k = al(4, X, Y); k.uz = u4; if (u4 < MENZIL * 1.05) ist.push([u4, k]); if (k.d !== 2) eks = true; l4.push(k); }
        for (const k of l4) if (k.d === 2) gorunen.add(k); if (eks || !l4.length) { const k = al(1, x, y); ist.push([u1 + (l4.length ? 8 : 0), k]); if (k.d === 2) gorunen.add(k); } }
    }
    for (const [, k] of ist.sort((a, b) => a[0] - b[0])) { if (inen >= 4) break; if (!k.d && !(k.bek > performance.now())) yukle(k); }
    for (const k of KARO.values()) if (k.m) { k.m.visible = gorunen.has(k); if (k.m.visible) k.m.material.uniforms.uYo.value.set(k.m.kose[0] - s.x, k.m.kose[1] - s.z); }
    const dolu = [...KARO.values()].filter(k => k.d === 2 && !gorunen.has(k)).sort((a, b) => a.son - b.son); for (const k of dolu.slice(0, Math.max(0, dolu.length + gorunen.size - SINIR4))) { sahne.remove(k.m); k.m.geometry.dispose(); k.m.material.dispose(); KARO.delete(k.ad); }
    const W = Math.round(w * 1.15), H = Math.round(h * 1.4); if (!rt) rt = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: true, generateMipmaps: false }); else if (rt.width !== W || rt.height !== H) rt.setSize(W, H);
    un.uYPV.value.multiplyMatrices(kamera.projectionMatrix, U.uGV.value); S.uYT.value.copy(un.uYPV.value).invert(); S.uYK.value.set(kp.x - s.x, kp.y, kp.z - s.z); un.uYB.value.set(W, H); un.uYTy.value = ty; S.uYolYak.value = Math.min(s.d * .06, .2); S.uYm.value.set(s.x, s.z, KX, KZ); S.uYolS.value.set(MENZIL * 7, MENZIL * .62, MENZIL * 6);
    un.uYolT.value = bos; const r = R.getRenderTarget(); R.setRenderTarget(rt); R.clear(); R.render(sahne, kam); R.setRenderTarget(r); un.uYolT.value = rt.texture; un.uYolAg.value = cz > .5 && s.d < 9 ? 1 : 0;
  }
  /** Haritalı yola yaklaşık uzaklık, metre; veri yoksa null */
  function uzaklik(gx, gy) { if (!uzakPx) return null; const { d, w, h } = uzakPx, x = Math.floor(gx / 20 * w), y = Math.floor(gy / 8 * h); if (x < 0 || y < 0 || x >= w || y >= h) return null; const v = d[y * w + x] / 255; return v * v * 4000; }
  return { un, hazirla, kare, uzaklik, sakin: () => !inen, dizin: () => D, karo: KARO };
}
