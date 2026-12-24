import * as T from './three/three.module.js';
import * as G from './golge.js';
import * as HV from './hava.js';
import { yanginKur } from './yangin.js';
import { agacKur } from './agac.js';
import { yolKur, YOL_AGAC, UZAK_RENK } from './yol.js';
import { turkiyeTuru, turTablosu, TUR } from './bitki.js';

const $ = i => document.getElementById(i), kis = (v, a, b) => Math.max(a, Math.min(b, v)), kar = (a, b, t) => a + (b - a) * t;
const yum = (a, b, v) => { const t = kis((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const TABAN = new URL('.', import.meta.url).href, RAD = Math.PI / 180;
const KX = 111.2 * Math.cos(39 * RAD), KZ = 111.2, YER = 6371, YILLAR = [2021, 2022, 2023, 2024, 2025, 2026];
const X = lon => (lon - 35) * KX, Z = lat => (39 - lat) * KZ, LON = x => x / KX + 35, LAT = z => 39 - z / KZ;
const sayi = (v, b = 0) => v.toLocaleString('tr-TR', { minimumFractionDigits: b, maximumFractionDigits: b });
const sade = s => s.toLocaleLowerCase('tr').replace(/[çğıöşüâî]/g, c => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i' })[c]);
const PAR = new URLSearchParams(location.hash.slice(1));              // en, boy, dokun, pr, azhareket: yalnız deneme için
const azHareket = matchMedia('(prefers-reduced-motion:reduce)').matches || PAR.has('azhareket'), dokunmatik = matchMedia('(pointer:coarse)').matches || PAR.has('dokun');
const sahneEl = $('sahne'), tuval = $('tuval');
const duzen = () => sahneEl.clientHeight < 520 ? 'yatay' : sahneEl.clientWidth < 720 ? 'dikey' : 'genis';   // stil.css'teki kapsayıcı sorgularıyla aynı
if (dokunmatik) document.body.classList.add('dokun');

/* ------------------------------------------------------------------ yükleme */
const getir = async (yol, tur) => { const r = await fetch(TABAN + yol); if (!r.ok) throw new Error(yol + ' ' + r.status); return tur === 'json' ? r.json() : r.arrayBuffer(); };
const gorsel = yol => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(yol)); i.src = TABAN + yol; });
let inenPay = 0; const payli = (p, agirlik) => p.then(v => { inenPay += agirlik; if (!document.body.classList.contains('hata')) $('yukle').textContent = `Harita yükleniyor, %${Math.round(inenPay)}`; return v; });
function doku(im, o = {}) {
  const t = new T.Texture(im); t.flipY = false; t.premultiplyAlpha = false; t.colorSpace = o.renk ? T.SRGBColorSpace : T.NoColorSpace; if (o.gri) t.format = T.RGBAFormat;
  t.generateMipmaps = o.mip !== false; t.minFilter = t.generateMipmaps ? T.LinearMipmapLinearFilter : T.LinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = o.ani || 1; t.needsUpdate = true; return t;
}
const ac = async tampon => new Uint8Array(await new Response(new Blob([tampon]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
async function coz(tampon, nx, ny) {                              // satır içi fark + gzip -> metre
  const b = await ac(tampon), n = nx * ny, h = new Float32Array(n);
  for (let j = 0, i = 0; j < ny; j++) for (let k = 0, t = 0; k < nx; k++, i++) { t += (b[i] | b[i + n] << 8) << 16 >> 16; h[i] = t * .5; }
  return h;
}
const YI = 768, YN = 773;                                         // ince karonun yükseklik düğümleri: iç aralık, paylı boy (~28 x 36 m)
const soluk = async t => { if (sinemada || performance.now() - t < 7) return t; await new Promise(r => setTimeout(r)); return performance.now(); };      // uzun iş karelere bölünür
async function cozInce(tampon) {                                  // iki yönlü fark + gzip -> metre (6_yakin.py yaz_h)
  const b = await ac(tampon), n = YN * YN, h = new Float32Array(n), ust = new Int32Array(YN); let s = performance.now();
  for (let j = 0, i = 0; j < YN; j++) { for (let k = 0, t = 0; k < YN; k++, i++) { t += (b[i] | b[i + n] << 8) << 16 >> 16; h[i] = (ust[k] += t) * .5; } if (!(j & 63)) s = await soluk(s); }
  return h;
}
const kayan = (h, nx, ny) => { const t = new T.DataTexture(h, nx, ny, T.RedFormat, T.FloatType); t.needsUpdate = true; return t; };
const V = await payli(getir('veri.json', 'json'), 7);
const [iRenk, iEgim, iIsik, iHar, iRisk, bYuk, bYan, bVadi, bZaman, DZ] = await Promise.all([payli(gorsel('genel/renk.webp'), 24), payli(gorsel('genel/egim.webp'), 28), payli(gorsel('genel/isik.webp'), 20), payli(gorsel('genel/harita.webp'), 2), payli(gorsel('genel/risk.png'), 2), payli(getir('genel/yuk.bin'), 15), payli(getir('yangin.bin'), 2),
  getir('genel/vadi.bin').catch(() => null), getir('yangin-zaman.bin').catch(() => null), getir('k2/dizin.json', 'json').catch(() => null)]);   // DZ: hangi ince karonun olduğu
const H0 = await coz(bYuk, 1921, 769), H0B = await HV.vadiEkle(H0, bVadi, ac), IL = V.iller, SIRALI = [...IL].sort((a, b) => a.sira - b.sira);
for (const p of IL) p.h = p.h.map(d => { let a = 0, b = 0; const o = []; for (let i = 0; i < d.length; i += 2) o.push([(a += d[i]) / 2000, 8 - (b += d[i + 1]) / 2000]); return o; });   // kuzeybatı köşeden derece
for (const p of IL) { const q = p.h.flat(); p.k = [Math.min(...q.map(a => a[0])), Math.min(...q.map(a => a[1])), Math.max(...q.map(a => a[0])), Math.max(...q.map(a => a[1]))]; }

/* ------------------------------------------------------------------ çizici */
const R = new T.WebGLRenderer({ canvas: tuval, antialias: true, powerPreference: 'high-performance' });
R.outputColorSpace = T.LinearSRGBColorSpace; R.autoClear = false;
R.capabilities.maxTextures = R.getContext().getParameter(R.getContext().MAX_COMBINED_TEXTURE_IMAGE_UNITS);   // three.js köşe ve parça örnekleyicilerini tek sayaçta toplar; parça tarafı en çok 15 kullanır, sınır 16
const PRT = dokunmatik && !PAR.has('pr') ? Math.max(1, Math.min(devicePixelRatio || 1, 2, Math.sqrt(1.5e6 / (sahneEl.clientWidth * sahneEl.clientHeight)))) : +PAR.get('pr') || Math.min(devicePixelRatio || 1, 2), ANI   // telefonda en çok ~1,5 milyon piksel
 = Math.min(8, R.capabilities.getMaxAnisotropy()); R.setPixelRatio(PRT); let PR = PRT;                      // PRT tam çözünürlük, PR o anki
const sahne = new T.Scene(), kamera = new T.PerspectiveCamera(30, 1, 1, 9000), ek = new T.PerspectiveCamera(30, 1, 1, 9000);

function gurultu(n = 512) {                                       // döşenebilir: x fbm, y taç kümeleri, zw fbm eğimi
  let t = 1234567; const rs = () => ((t = Math.imul(t ^ t >>> 15, t | 1), t ^= t + Math.imul(t ^ t >>> 7, t | 61), (t ^ t >>> 14) >>> 0) / 4294967296), f = new Float32Array(n * n);
  for (let o = 8, g = 1; o <= 256; o *= 2, g *= .56) {
    const a = Float32Array.from({ length: o * o }, rs), s = o / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i * s, y = j * s, xi = x | 0, yi = y | 0, u = x - xi, v = y - yi, p = u * u * (3 - 2 * u), q = v * v * (3 - 2 * v), x1 = (xi + 1) % o, y1 = (yi + 1) % o;
      const w = kar(kar(a[yi * o + xi], a[yi * o + x1], p), kar(a[y1 * o + xi], a[y1 * o + x1], p), q); f[j * n + i] += g * (o < 64 ? 1 - 2 * Math.abs(w - .5) : w); }
  }
  let ek_ = 1e9, eb = -1e9; for (const w of f) { ek_ = Math.min(ek_, w); eb = Math.max(eb, w); } for (let i = 0; i < f.length; i++) f[i] = (f[i] - ek_) / (eb - ek_);
  const m = 72, px = Float32Array.from({ length: m * m * 2 }, rs), b = new Uint8Array(n * n * 4), c = n / m;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const cx = Math.floor(i / c), cy = Math.floor(j / c); let d = 9;
    for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const a = (cx + p + m) % m, e = (cy + q + m) % m, k = (e * m + a) * 2; d = Math.min(d, Math.hypot(cx + p + px[k] - i / c, cy + q + px[k + 1] - j / c)); }
    const k = j * n + i, gx = f[j * n + (i + 1) % n] - f[j * n + (i + n - 1) % n], gy = f[((j + n - 1) % n) * n + i] - f[((j + 1) % n) * n + i];
    b.set([f[k] * 255, kis(1.05 - d, 0, 1) * 255, kis(.5 + gx * 4.2, 0, 1) * 255, kis(.5 + gy * 4.2, 0, 1) * 255], k * 4);
  }
  const x = new T.DataTexture(b, n, n); x.wrapS = x.wrapT = T.RepeatWrapping; x.generateMipmaps = true; x.minFilter = T.LinearMipmapLinearFilter; x.magFilter = T.LinearFilter; x.anisotropy = ANI; x.needsUpdate = true; return x;
}
const bos = new T.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); bos.needsUpdate = true;
const u = (value) => ({ value });
const U = {
  uKam: u(new T.Vector3()), uMer: u(new T.Vector3()), uGunes: u(new T.Vector3(0, 1, 0)), uPus: u(.0042), uPoz: u(1), uGece: u(0), uAb: u(3), uKm: u(new T.Vector2(KX, KZ)), uRiskA: u(1), uSecA: u(0), uYakin: u(0), uRiskY: u(1), uYk: u(0), uGV: u(new T.Matrix4()), uMerK: u(new T.Vector2()), uDip: u(0), ...HV.havaUniform(T),
  uRenk0: u(doku(iRenk, { renk: 1, ani: ANI })), uEgim0: u(doku(iEgim, { ani: ANI })), uIsik0: u(doku(iIsik, { ani: 4 })), uHarita: u(doku(iHar, { mip: false })), uRisk: u(doku(iRisk, { mip: false })), uGurultu: u(gurultu()), uH0: u(kayan(H0B, 1921, HV.YUK_SATIR)),
  uCer: u(new T.Vector4(...V.cer)), uSecim: u(bos), uSecK: u(new T.Vector4(0, 0, 1, 1)), uSecK2: u(new T.Vector4(0, 0, 1, 1)), uSecB: u(0),
  uCizgi: u(0), uSin: u(bos), uSeg: u(null), uSinB: u(new T.Vector2(1, 1)), uPV: u(new T.Matrix4()), uTy: u(0), uGen: u(new T.Vector2(1 / 1.15, 1 / 1.4)), uS: u(new T.Vector4()), uCz: u(new T.Vector4()), uPR: u(PR), uOdak: u(1), uBas: u(0), uHep: u(0), uTers: u(new T.Matrix4()), uEkr: u(new T.Vector2(1, 1)), uPx: u(1), uYat: u(1), uYil: u([0, 0, 0, 0, 0, 0]), uYanik: u(bos), uYanikK: u(new T.Vector4(0, 0, 1, 1)), uYanikA: u(0),
};
{ const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: U, vertexShader: G.GOK_V, fragmentShader: G.GOK_F, depthTest: false, depthWrite: false })); m.frustumCulled = false; m.renderOrder = -5; sahne.add(m); }

const YL = yolKur({ R, U, KX, KZ, getir, gorsel, ac, telefon: dokunmatik, degisti: () => { kirli = 3; } }); Object.assign(U, YL.un); let yolOzet = null;      // yollar: yalnız gösterim, skora girmez

/* ------------------------------------------------------------------ arazi hücreleri */
const IZGARA = {};
function izgara(n) {                                              // n x n karelik yama, dört kenarda etek
  if (IZGARA[n]) return IZGARA[n]; const p = [], ix = [], s = n + 1;
  for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) p.push(i / n, j / n, 0);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * s + i; ix.push(a, a + s, a + 1, a + 1, a + s, a + s + 1); }
  const kn = [...Array(4)].map((_, k) => [...Array(s)].map((_, i) => [i, n * s + n - i, (n - i) * s, i * s + n][k]));
  for (const [k, l] of kn.entries()) { const t0 = p.length / 3; for (const a of l) p.push(p[a * 3], p[a * 3 + 1], 1); for (let i = 0; i < n; i++) ix.push(l[i], l[i + 1], t0 + i, t0 + i, l[i + 1], t0 + i + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.setIndex(p.length / 3 > 65535 ? new T.BufferAttribute(new Uint32Array(ix), 1) : new T.BufferAttribute(new Uint16Array(ix), 1)); return IZGARA[n] = g;
}
const VARLAR = new Set(V.hucre), HUCRE = [], kure = new T.Sphere(), kesit = new T.Frustum(), M4 = new T.Matrix4();
for (let y = 0; y < 8; y++) for (let x = 0; x < 20; x++) HUCRE.push({ x, y, ad: `${x}_${y}`, un: { uA: u(bos), uB: u(bos), uE: u(bos), uHd: u(bos) }, var: VARLAR.has(`${x}_${y}`), a: 0, b: 0, y_: 0, sa: 0, sb: 0, sy: 0, son: 0, h: null });   // 0 yok, 1 iniyor, 2 hazır; s* = belirme 0-1
const hucreAt = (gx, gy) => HUCRE[kis(gy | 0, 0, 7) * 20 + kis(gx | 0, 0, 19)];
// İnce karolar (k2): düzey 4 çeyrek derece (renk ~33 m, yükseklik ~60 m), düzey 8 sekizde bir derece (yalnız renk, ~17 m, Ege, Akdeniz ve Güney Marmara'da 25 hücre).
const KARO = new Map(), KARO4 = new Array(80 * 32).fill(null), dizin = (L, X, Y_) => DZ?.duzey[L][Y_]?.[X] || '0';
function karoAl(L, X, Y_) {
  const ad = `k2/${L}/${X}_${Y_}`; let t = KARO.get(ad); if (t) return t; const tur = dizin(L, X, Y_); if (tur === '0') return null;
  t = { L, X, Y: Y_, ad, maske: tur === '2', r: 0, m: 0, s: 0, son: 0, istendi: 0, h: null, uf: null, mk: null, ton: null, ust: hucreAt(X / L, Y_ / L), un: { uHd: null, uE: null, uB: null, uM: null }, iptal: null }; KARO.set(ad, t); if (L === 4) KARO4[Y_ * 80 + X] = t; return t;
}
const karoSay = L => { let n = 0; for (const t of KARO.values()) if (t.L === L && t.r > 0) n++; return n; };
function ucgen(d, nx, p, q) { const i = p | 0, j = q | 0, f = p - i, g = q - j, k = j * nx + i; return f + g < 1 ? d[k] * (1 - f - g) + d[k + 1] * f + d[k + nx] * g : d[k + nx + 1] * (f + g - 1) + d[k + 1] * (1 - g) + d[k + nx] * (1 - f); }
function yukM(x, z) {                                             // metre; yüklü en ince düzeyden, çizilen ağın üçgenleriyle aynı
  const gx = x / KX + 10, gy = z / KZ + 4; if (gx <= 0 || gy <= 0 || gx >= 20 || gy >= 8) return 0;
  const c = hucreAt(gx, gy), t = KARO4[(gy * 4 | 0) * 80 + (gx * 4 | 0)], t4 = t && t.h && t.s > 0 ? yum(0, 1, t.s) : 0; if (t4 === 1) return ucgen(t.h, YN, (gx * 4 - t.X) * YI + 2, (gy * 4 - t.Y) * YI + 2);
  const ch = c.h && c.sy > 0 ? yum(0, 1, c.sy) : 0; let h = ch < 1 ? ucgen(H0, 1921, Math.min(gx * 96, 1919.999), Math.min(gy * 96, 767.999)) : 0; if (ch) h = kar(h, ucgen(c.h, 389, (gx - c.x) * 384 + 2, (gy - c.y) * 384 + 2), ch);
  return t4 ? kar(h, ucgen(t.h, YN, (gx * 4 - t.X) * YI + 2, (gy * 4 - t.Y) * YI + 2), t4) : h;
}
const okuT = document.createElement('canvas'), okuC = okuT.getContext('2d', { willReadFrequently: true });
function pikseller(im, w, h) { if (okuT.width < w) okuT.width = w; if (okuT.height < h) okuT.height = h; okuC.clearRect(0, 0, w, h); okuC.drawImage(im, 0, 0, w, h); return okuC.getImageData(0, 0, w, h).data; }
async function isikDoku(h, im, bol, yog, n = 389) {                              // yükseklik + ışık karosu -> tek doku: eğim (2), güneş ufku, gökyüzü payı x çukurluk
  let sa = performance.now(); const e = new Uint16Array(n * n * 4), dx = KX * 1000 / ((n - 5) * yog), dz = KZ * 1000 / ((n - 5) * yog), yar = T.DataUtils.toHalfFloat, p = pikseller(im, n, 2 * n), uf = new Uint8Array(n * n);
  for (let j = 0, k = 0; j < n; j++) { if (n > 389 && !(j & 31)) sa = await soluk(sa); for (let q = 0; q < n; q++, k++) {
    const l = q ? k - 1 : k, r = q < n - 1 ? k + 1 : k, a = j ? k - n : k, b = j < n - 1 ? k + n : k, oy = kis(1 + kis((4 * h[k] - h[l] - h[r] - h[a] - h[b]) / bol, -.5, .5) * 2.4, .72, 1.18); uf[k] = p[k * 4];
    e[k * 4] = yar((h[r] - h[l]) / (dx * 2)); e[k * 4 + 1] = yar((h[a] - h[b]) / (dz * 2)); e[k * 4 + 2] = yar(p[k * 4] / 255); e[k * 4 + 3] = yar(p[(k + n * n) * 4] / 255 * Math.pow(oy, .67)); } }
  const E = new T.DataTexture(e, n, n, T.RGBAFormat, T.HalfFloatType); E.minFilter = E.magFilter = T.LinearFilter; E.needsUpdate = true; return [E, uf];
}
const YUK = {
  async a(c) { return { uA: doku(await gorsel(`k/${c.ad}_a.webp`), { renk: 1, ani: ANI }) }; },
  async b(c) { return { uB: doku(await gorsel(`k/${c.ad}_b.webp`), { renk: 1, ani: ANI }) }; },
  async y_(c) { const [t, i] = await Promise.all([getir(`k/${c.ad}_y.bin`), gorsel(`k/${c.ad}_i.webp`)]), h = await coz(t, 389, 389), [E] = await isikDoku(h, i, 700, 1); c.h = h; return { uE: E, uHd: kayan(h, 389, 389) }; },
};
const TUR_K = { a: ['uA'], b: ['uB'], y_: ['uE', 'uHd'] }; let inen = 0, kotKirli = false;
/* inmeyen karo artan aralıkla yeniden istenir; dosya hiç yoksa (404) istenmez */
const KEZ = [2, 5, 15, 30, 60], KESIK = new Set(); let kesik = 0;                      // kesik: bu bakışa gereken ama inemeyen karo sayısı
const bekler = (c, k) => !sinemada && c.kez?.[k] > 0 && c.bek[k] > performance.now(), iste = (c, k) => { if (c.kez?.[k] > 0 && c[k] !== 2) kesik++; return !c[k] && !bekler(c, k); };
function olmadi(c, k, e) {
  if (/ 404$/.test(e.message)) { console.error('karo yok', c.ad, k); c[k] = -1; return; } c.kez ||= {}; c.bek ||= {}; const n = c.kez[k] = (c.kez[k] || 0) + 1, sn = KEZ[Math.min(n, KEZ.length) - 1]; if (n === 1) console.warn('karo inmedi, yeniden denenecek', c.ad, k, e.message);
  c[k] = 0; c.bek[k] = performance.now() + sn * 1000; KESIK.add(c); setTimeout(() => { kirli = 3; }, sn * 1000 + 50);
}
const yenidenDene = () => { for (const c of KESIK) c.bek = {}; KESIK.clear(); kirli = 3; }; addEventListener('online', yenidenDene);
let sonInen = -1e9; const indi = () => { if (KESIK.size && performance.now() - sonInen > 4000) { sonInen = performance.now(); yenidenDene(); } };      // sunucu düzelince bekleyen karolar kendi sıralarını beklemez
async function yukle(c, k) {
  if (c.L) return yukleInce(c, k); c[k] = 1; inen++;
  try { const t = await YUK[k](c); for (const n in t) { c.un[n].value = t[n]; R.initTexture(t[n]); } c[k] = 2; if (c.kez) c.kez[k] = 0; indi(); } catch (e) { olmadi(c, k, e); }
  inen--; kirli = 3;
}
const bitmap = async (yol, sinyal) => {                           // çözme ana iş parçacığını tutmaz; alfa çarpılmadan okunur
  const r = await fetch(TABAN + yol, { signal: sinyal }); if (!r.ok) throw new Error(yol + ' ' + r.status); const b = await r.blob();
  try { return await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { const a = URL.createObjectURL(b), i = new Image(); i.src = a; await i.decode(); URL.revokeObjectURL(a); return i; }
};
async function yukleInce(t, k) {                                  // k: 'r' renk (düzey 4'te yükseklik ve ışıkla birlikte), 'm' ağaç maskesi
  t[k] = 1; inen++; const ip = t['ip' + k] = new AbortController(), sg = ip.signal;
  try {
    if (k === 'm') {
      const b = await bitmap(t.ad + '_m.webp', sg), p = pikseller(b, 768, 1152), m = new Uint8Array(768 * 1152); for (let i = 0; i < m.length; i++) m[i] = p[i * 4]; b.close?.();
      const d = new T.DataTexture(m, 768, 1152, T.RedFormat, T.UnsignedByteType); d.minFilter = d.magFilter = T.LinearFilter; d.needsUpdate = true; R.initTexture(d); t.mk = m; t.un.uM = d;
    } else {
      const [r, y, i] = await Promise.all([bitmap(t.ad + '_r.webp', sg), ...(t.L === 4 ? [fetch(TABAN + t.ad + '_h.bin', { signal: sg }).then(q => { if (!q.ok) throw new Error('yükseklik ' + q.status); return q.arrayBuffer(); }), bitmap(t.ad + '_g.webp', sg)] : [])]);
      if (t.L === 4) { const h = await cozInce(y), [E, uf] = await isikDoku(h, i, 70, 4, YN); if (sg.aborted) { E.dispose(); r.close?.(); throw new DOMException('', 'AbortError'); } i.close?.(); t.h = h; t.uf = uf; t.un.uE = E; t.un.uHd = kayan(h, YN, YN); R.initTexture(E); R.initTexture(t.un.uHd); t.ton = pikseller(r, 96, 96); }
      const d = doku(r, { renk: 1, ani: ANI }); R.initTexture(d); r.close?.(); t.un.uB = d;
    } t[k] = 2; if (t.kez) t.kez[k] = 0; indi();
  } catch (e) { if (e.name === 'AbortError') t[k] = 0; else olmadi(t, k, e); }
  inen--; t['ip' + k] = null; kirli = 3;
}
function birak(c, k) { for (const n of TUR_K[k]) { c.un[n].value.dispose?.(); c.un[n].value = bos; } c[k] = 0; c['s' + k[0]] = 0; if (k === 'y_') { c.h = null; kotKirli = true; } }
function birakInce(t) { t.ipr?.abort(); t.ipm?.abort(); if (t.r === 1 || t.m === 1) return; for (const n in t.un) t.un[n]?.dispose(); KARO.delete(t.ad); KESIK.delete(t); if (t.L === 4) { KARO4[t.Y * 80 + t.X] = null; if (t.h) kotKirli = true; } }

/* yamalar: her karede görünen parçalara dağıtılan ağlar. kaba: hücre ya da çeyreği, ince: k2 karosu, orman: k2 karosu ve ağaç gölgesi */
const HAVUZ = { kaba: [], ince: [], orman: [] }, SAYAC = { kaba: 0, ince: 0, orman: 0 };
function yama(tur, c, gx, gy, olc, n) {
  const l = HAVUZ[tur]; let m = l[SAYAC[tur]++];
  if (!m) {
    const un = { ...U, uHuc: u(new T.Vector4()), uYer: u(new T.Vector4()), uYo: u(new T.Vector4()), uUst: u(new T.Vector3()), uVar: u(new T.Vector3()), uA: u(bos), uB: u(bos), uE: u(bos), uHd: u(bos) };
    if (tur !== 'kaba') Object.assign(un, { uDort: u(new T.Vector3()), uInce: u(new T.Vector4()), uInceF: u(new T.Vector4()), uB4: u(bos), uE4: u(bos), uHd4: u(bos), uB8: u(bos), uM: u(bos) }); if (tur === 'orman') Object.assign(un, orman.uniforms, { uAgVar });
    m = new T.Mesh(izgara(24), new T.ShaderMaterial({ uniforms: un, defines: tur === 'kaba' ? {} : tur === 'ince' ? { INCE: 1 } : { INCE: 1, ORMAN: 1 }, vertexShader: G.ARAZI_V, fragmentShader: G.ARAZI_F, side: T.DoubleSide })); m.frustumCulled = false; m.un = un; sahne.add(m); l.push(m);
  }
  // önden arkaya çizilir: örtülen piksel boyanmaz
  const q = m.un; m.visible = true; m.geometry = izgara(n); m.renderOrder = -4 + Math.min(uzaklik(kamera.position, gx, gy, olc) * .001, 3); q.uHuc.value.set(c.x, c.y, 0, yum(0, 1, c.sy)); q.uVar.value.set(yum(0, 1, c.sa), yum(0, 1, c.sb), yum(0, 1, c.sy)); for (const k of ['uA', 'uB', 'uE', 'uHd']) q[k].value = c.un[k].value;
  q.uYer.value.set(gx, gy, olc, olc < 1 ? .4 : 1); q.uYo.value.set((gx - 10) * KX - U.uMer.value.x, (gy - 4) * KZ - U.uMer.value.z, olc * KX, olc * KZ); q.uUst.value.set(gx - c.x, gy - c.y, olc); return q;
}
const AG = [6, 12, 24, 48, 96, 192, 384], agSec = (hed, enc) => { let n = AG[0]; for (const a of AG) if (a <= enc && a < hed * 1.45) n = a; return n; };
const INCE_L = { 4: { sinir: dokunmatik ? 12 : 44 }, 8: { sinir: dokunmatik ? 4 : 26 } }, M8 = !dokunmatik;      // telefonda en ince renk yalnız en yakın 4 karoda, ağaç maskesi düzey 4'ten
const _o = new T.Vector3(), _u = [0, 0];
function uzaklik(kp, gx, gy, olc) { const x = (gx - 10) * KX, z = (gy - 4) * KZ, a = Math.max(x - kp.x, kp.x - x - olc * KX, 0), b = Math.max(z - kp.z, kp.z - z - olc * KZ, 0); return Math.hypot(a, b, kp.y); }
function kesitte(gx, gy, olc) { const x = (gx + olc / 2 - 10) * KX, z = (gy + olc / 2 - 4) * KZ, dx = x - U.uMer.value.x, dz = z - U.uMer.value.z, ab = U.uAb.value; kure.center.set(x, (yukM(x, z) / 1000) * ab - (dx * dx + dz * dz) / (2 * YER), z); kure.radius = 73 * olc + (olc < 1 ? 1.3 : 2.4) * ab; return kesit.intersectsSphere(kure); }
function secHucre(anlik) {                                        // görünürlük, ağ sıklığı, karo gereksinimi
  const s0 = durumSon.d, istek = [], px = U.uPx.value / PR, ret = Math.min(PRT, dokunmatik ? 1.25 : 1.5), kp = kamera.position, simdi = performance.now(), retO = kar(ret, Math.min(ret, 1.1), yum(26, 42, s0) * (1 - yum(110, 170, s0))), R4 = Math.min(kis(px * retO * (dokunmatik ? .028 : .05), 30, 125) * (1 - .3 * yum(26, 42, s0)), (dokunmatik ? 16 : 26) + s0 * 1.5), R8 = R4 * (dokunmatik ? .42 : .28), RM = 1.6 * px / (dokunmatik ? 360 : 260), ufuk = kar(70, 420, yum(14, 70, s0));      // ufuk: yatık yakın bakışta uzaktaki hücre pusun içinde birkaç satırdır, ince karosu istenmez (km)
  kesik = 0; for (const k in SAYAC) SAYAC[k] = 0; kesit.setFromProjectionMatrix(M4.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse));
  const elden = !anlik && elleGidiyor(simdi), ucuyor = elden || ucus && !anlik && !sinemada && ucus.ms - (saat - ucus.t0) > 450, onden = !ucuyor ? null : elden ? simdi - elGez.son > (dokunmatik ? 450 : 300) ? elGez.l ||= hedefKaro({ ...H }) : null : ucus.l || (ucus.l = hedefKaro(ucus.b)); if (elden) kirli = Math.max(kirli, 2);    // uçarken yol üstündeki yükseklik ve ince renk istenmez, varılacak yerinki istenir
  for (const c of HUCRE) {
    const cx = (c.x - 9.5) * KX, cz = (c.y - 3.5) * KZ, dx = cx - U.uMer.value.x, dz = cz - U.uMer.value.z, dus = (dx * dx + dz * dz) / (2 * YER), gor = kesitte(c.x, c.y, 1); c.gor = gor;
    const ux = Math.max(Math.abs(kp.x - cx) - KX / 2, 0), uz = Math.max(Math.abs(kp.z - cz) - KZ / 2, 0), uzak = Math.hypot(ux, uz, kp.y + dus * .5), pd = px / Math.max(uzak, 1) * 98; c.uzak = uzak; c.pd = pd; c.gerek = pd * ret > 200; if (gor) c.son = simdi;   // derece başına CSS pikseli
  }
  const sinir = dokunmatik ? 12 : 36, dolu = HUCRE.filter(c => c.a > 0 || c.b > 0 || c.y_ > 0);
  if (!anlik && !sinemada && dolu.length > sinir) for (const c of dolu.filter(c => !onden?.has(c) && (!c.gor || (dokunmatik && !c.gerek))).sort((a, b) => a.son - b.son).slice(0, dolu.length - sinir)) for (const k of ['a', 'b', 'y_']) if (c[k] === 2) birak(c, k);   // yamalar bağlanmadan önce: atılan doku aynı karede çizilmez
  for (const c of HUCRE) {
    if (!c.gor) continue; const { uzak, pd } = c, hed = pd / (dokunmatik ? 5 : 3), ince = c.y_ === 2, D = uzaklik(kp, c.x, c.y, 1), yakin = c.var && DZ && D < R4;
    if (c.var) { if (pd * ret > 235 && uzak < ufuk * 1.5 || yakin) { if (!yakin && iste(c, 'a')) istek.push([uzak, c, 'a']); if (!ucuyor && iste(c, 'y_')) istek.push([uzak * 1.1, c, 'y_']); } if (!ucuyor && (pd * retO > 430 && uzak < ufuk || yakin) && iste(c, 'b')) istek.push([uzak * 1.2, c, 'b']); }
    let dol = 0; const hazir = yakin && c.b === 2 && ince && c.sb >= 1 && c.sy >= 1, l4 = [];
    if (yakin) for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const X4 = c.x * 4 + i, Y4 = c.y * 4 + j, gx = X4 / 4, gy = Y4 / 4; if (!kesitte(gx, gy, .25)) continue; const u4 = uzaklik(kp, gx, gy, .25), t = u4 < R4 * .97 ? karoAl(4, X4, Y4) : null; l4.push([gx, gy, u4, t]); if (!t) continue;
      t.son = simdi; if (!ucuyor) { if (iste(t, 'r')) istek.push([20 + u4 * 1.4, t, 'r']); if (t.maske && AGAC && u4 < RM + 2 && !ince8Maske(t) && iste(t, 'm')) istek.push([26 + u4, t, 'm']); } if (hazir && t.r === 2 && t.s > 0) dol++;
      if (u4 < R8 && INCE_L[8].sinir) for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) { const g8 = gx + a / 8, h8 = gy + b / 8, u8 = uzaklik(kp, g8, h8, .125); if (u8 > R8 * .97 || !kesitte(g8, h8, .125)) continue; const k = karoAl(8, X4 * 2 + a, Y4 * 2 + b); if (!k) continue; k.son = simdi; if (ucuyor) continue; if (iste(k, 'r')) istek.push([24 + u8 * 1.6, k, 'r']); if (M8 && k.maske && AGAC && u8 < RM + 2 && iste(k, 'm')) istek.push([28 + u8, k, 'm']); }
    }
    if (!dol) { yama('kaba', c, c.x, c.y, 1, agSec(hed, ince ? dokunmatik ? 192 : 384 : 96)); continue; }
    for (const [gx, gy, u4, t] of l4) {
      const h4 = px / Math.max(u4, .6) * 98 / (dokunmatik ? 5 : 3) / 4; if (!t || t.r !== 2 || t.s <= 0) { yama('kaba', c, gx, gy, .25, agSec(h4, 96)); continue; }
      const enc = dokunmatik ? u4 < 3 ? 384 : 192 : 384, dilim = u4 < (dokunmatik ? 3 : 7), koy = (g, h, olc, u_, k) => {
        const mt = k?.mk ? k : M8 && k && !k.maske ? null : t.mk ? t : null, q = yama(ormanVar && mt && u_ < RM ? 'orman' : 'ince', c, g, h, olc, dilim && u_ < (dokunmatik ? 1.5 : 7) ? 384 : agSec(px / Math.max(u_, .6) * 98 / (dokunmatik ? 5 : 3) * olc, dilim ? 192 : enc * olc * 4)), a = g * 4 - t.X, b = h * 4 - t.Y; q.uDort.value.set(a, b, olc * 4); q.uB4.value = t.un.uB; q.uE4.value = t.un.uE; q.uHd4.value = t.un.uHd;
        q.uInce.value.set(yum(0, 1, t.s), k && k.r === 2 ? yum(0, 1, k.s) : 0, R4, R8); q.uB8.value = k && k.r === 2 ? k.un.uB : bos; q.uM.value = mt ? mt.un.uM : bos; if (!mt) q.uInceF.value.set(0, 0, 0, 0); else if (mt === k) q.uInceF.value.set(1, 0, 0, 1); else q.uInceF.value.set(1, a, b, olc * 4);
      };
      if (dilim || u4 < R8 * .97 && INCE_L[8].sinir && [0, 1, 2, 3].some(i => { const k = KARO.get(`k2/8/${t.X * 2 + (i & 1)}_${t.Y * 2 + (i >> 1)}`); return k && (k.r === 2 && k.s > 0 || k.mk); }))
        for (let i = 0; i < 4; i++) { const g = gx + (i & 1) / 8, h = gy + (i >> 1) / 8; if (kesitte(g, h, .125)) koy(g, h, .125, uzaklik(kp, g, h, .125), KARO.get(`k2/8/${t.X * 2 + (i & 1)}_${t.Y * 2 + (i >> 1)}`)); }
      else koy(gx, gy, .25, u4, null);
    }
  }
  for (const k in SAYAC) for (let i = SAYAC[k]; i < HAVUZ[k].length; i++) HAVUZ[k][i].visible = false;
  if (onden) for (const [c, l] of onden) for (const [u_, k] of l) if (iste(c, k)) istek.push([u_ * .5, c, k]);
  istek.sort((a, b) => a[0] - b[0]);
  if (dokunmatik && !sinemada) { let bosYer = sinir + 4 - dolu.length, bos4 = INCE_L[4].sinir - karoSay(4); const yeni = new Set(); for (let i = 0; i < istek.length; i++) { const c = istek[i][1]; if (c.L) { if (!c.r && istek[i][2] === 'r' && bos4-- <= 0) istek.splice(i--, 1); continue; } if (!c.a && !c.b && !c.y_ && !yeni.has(c)) { if (bosYer-- > 0) yeni.add(c); else istek.splice(i--, 1); } } }   // telefonda en çok 16 hücrenin ve 12 ince karonun verisi bellekte, yakın olan önce
  if (anlik) return istek;
  for (const [, c, k] of istek) { if (inen >= 6) break; if (c.L === 4 && k === 'r' && karoSay(4) >= INCE_L[4].sinir + 8 || !M8 && !sinemada && c.L === 8 && karoSay(8) >= INCE_L[8].sinir) continue; yukle(c, k); }
  if (sinemada) return;
  const uzakta = K.d > R4 * 1.6; for (const L of [4, 8]) { const l = [...KARO.values()].filter(t => t.L === L && t.son < simdi - 400 && !onden?.has(t)).sort((a, b) => a.son - b.son); for (const t of l) if (t.r === 1 || t.m === 1) { t.ipr?.abort(); t.ipm?.abort(); } const n = karoSay(L) - (uzakta ? 0 : INCE_L[L].sinir); for (const t of l.slice(0, Math.max(n, 0))) birakInce(t); }   // görünmeyen karonun inişi kesilir; uzaklaşınca hepsi bellekten çıkar
}
/* Tekerlek ve iki parmakla hızlı yakınlaşırken yoldaki düzeylerin ince karosu istenmez, yalnız kaba renk iner. El durunca (farede 300, dokunmada 450 ms) varılacak bakışın karoları istenir.
   Yavaş yakınlaşmada (saniyede ~1,8 kattan az) her düzey zamanında iner. */
const elGez = { son: -1e9, l: null, d: 0, t: 0, hiz: 0 };
function elleGidiyor(t) {
  if (sinemada || ucus) { elGez.hiz = 0; elGez.d = K.d; elGez.t = t; return false; }
  const dt = t - elGez.t; if (dt > 0 && elGez.d) { const v = dt > 400 ? 0 : Math.abs(Math.log(K.d / elGez.d)) / dt * 1000; elGez.hiz += (v - elGez.hiz) * (1 - Math.exp(-dt / (v > elGez.hiz ? 120 : 420))); } elGez.d = K.d; elGez.t = t;
  return t - elGez.son < 900 && (elGez.hiz > .6 || Math.abs(Math.log(H.d / K.d)) > .06);
}
function hedefKaro(b) {                                            // uçuşun varacağı bakışın karoları: Map(hücre ya da ince karo -> [[öncelik, tür], ...])
  const m = new Map(), eski = durumSon; if (!eski) return m; kur(b); for (const [u_, c, k] of secHucre(true)) { if (!m.has(c)) m.set(c, []); m.get(c).push([u_, k]); } kur(eski); kesit.setFromProjectionMatrix(M4.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse)); for (const k in SAYAC) SAYAC[k] = 0; return m;
}
const ince8Maske = t => M8 && [0, 1, 2, 3].every(i => dizin(8, t.X * 2 + (i & 1), t.Y * 2 + (i >> 1)) === '2');
function belir(dt) {                                              // yeni karolar sıçramadan belirir: önce hücre, sonra düzey 4, sonra 8
  let surer = false; const h = dt / .28;      // ağaçlar bu geçiş bitmeden dikilmez
  for (const c of HUCRE) for (const k of ['a', 'b', 'y_']) { const s = 's' + k[0]; if (c[k] === 2 && c[s] < 1) { c[s] = sinemada ? 1 : Math.min(1, c[s] + h); surer = true; if (k === 'y_' && c[s] === 1) kotKirli = true; } }
  for (const t of KARO.values()) if (t.r === 2 && t.s < 1) { const o = t.L === 4 ? t.ust : KARO4[(t.Y >> 1) * 80 + (t.X >> 1)]; if (t.L === 4 ? !(o.sb >= 1 && o.sy >= 1) : !(o && o.s >= 1)) { if (!sinemada) continue; } t.s = sinemada ? 1 : Math.min(1, t.s + h); surer = true; if (t.L === 4 && t.s === 1) kotKirli = true; }
  if (kotKirli && !surer) { kotKirli = false; Y.kotla(); surer = true; }
  return surer;
}

/* ------------------------------------------------------------------ orman: yalnız yakında kurulur (agac.js). Ağacın yeri uydu maskesinden, türü kaba kuraldan gelir. */
const AGAC = !PAR.has('agacyok'), uAgVar = u(0); let orman = null, ormanVar = false, ormanBolge = null, ormanTek = null;
const maskeKaro = (gx, gy) => { if (M8) { const X8 = gx * 8 | 0, Y8 = gy * 8 | 0; const v = dizin(8, X8, Y8); if (v === '1') return null; if (v === '2') { const t = KARO.get(`k2/8/${X8}_${Y8}`); return t?.mk ? t : false; } } const X4 = gx * 4 | 0, Y4 = gy * 4 | 0; if (dizin(4, X4, Y4) !== '2') return null; const t = KARO4[Y4 * 80 + X4]; return t?.mk ? t : false; };   // null: ağaç yok, false: henüz inmedi
function maskeOku(gx, gy) {                                       // [ağaç, doğal bitki, insan yüzeyi] 0-1
  let t = ormanTek; if (!t || (gx * t.L | 0) !== t.X || (gy * t.L | 0) !== t.Y) t = ormanTek = maskeKaro(gx, gy) || null; if (!t) return [0, 0, 1]; const a = gx * t.L - t.X, b = gy * t.L - t.Y, m = t.mk;
  const o = (x, y) => { const i = x | 0, j = y | 0, f = x - i, g = y - j, k = j * 768 + i; return (kar(kar(m[k], m[k + 1], f), kar(m[k + 768], m[k + 769], f), g)) / 255; }, p = a * 375 + 4, q = b * 375 + 772; return [o(a * 750 + 8.5, b * 750 + 8.5), o(p, q), o(p + 384, q)];
}
const ORMAN_D = dokunmatik ? 6 : 9, ormanGerek = () => AGAC && DZ && !orman && K.d < ORMAN_D;
let ormanSoz = null, ormanAcele = false;
/* dilim: iş karelere bölünür (açılıştan sonra boştayken); yoksa tek seferde biter. Sonradan gelen acele istek süren kurulumu hızlandırır. */
function ormanKur(dilim) { if (!dilim) ormanAcele = true; return ormanSoz ||= ormanYap(dilim).catch(e => { console.error('orman kurulamadı', e); }); }
const bosta = () => new Promise(r => self.requestIdleCallback ? requestIdleCallback(r, { timeout: 120 }) : setTimeout(r, 24));
async function ormanYap(dilim) {
  let dt = performance.now(); const dur = dilim ? async () => { if (ormanAcele || performance.now() - dt < 7) return; await bosta(); dt = performance.now(); } : null;
  const g = x => x / KX + 10, h = z => z / KZ + 4, ab = YAKIN_AB, eski = [U.uAb.value, U.uGunes.value.clone(), U.uPus.value, U.uHv.value.clone()]; U.uAb.value = ab; HV.havaKur(U, 5); const gunes = U.uGunes.value.clone(); U.uAb.value = eski[0]; U.uGunes.value.copy(eski[1]); U.uPus.value = eski[2]; U.uHv.value.copy(eski[3]);
  const t4 = (gx, gy) => KARO4[(gy * 4 | 0) * 80 + (gx * 4 | 0)], tur = (x, z, y, r, a = 0) => turkiyeTuru(LON(x), LAT(z), y, r, a);
  const zemin = (x, z) => { const gx = g(x), gy = h(z), t = t4(gx, gy); if (!t?.ton) return [.17, .15, .10]; const i = kis(((gx * 4 - t.X) * 750 + 9) / 8 | 0, 0, 95), j = kis(((gy * 4 - t.Y) * 750 + 9) / 8 | 0, 0, 95), k = (j * 96 + i) * 4; return [0, 1, 2].map(q => ((t.ton[k + q] / 255 + .055) / 1.055) ** 2.4); };
  const o_ = await agacKur(R, {
    dur, birim: .001, yukseklik: yukM, gunes, gunRenk: HV.GUNES_D.map(v => (v * .8 + .19) * 2.3), gokRenk: HV.GOK_D.map((v, i) => v * 1.0 + [.44, .42, .34][i]), dunyaYaricap: YER, kalite: dokunmatik ? 'telefon' : 'yuksek', tur, bitirGLSL: G.AGAC_BITIR, uniforms: U,
    ortuTur: (x, z, y, r) => { const m = ormanBolge || U.uMer.value; return turkiyeTuru(LON(m.x), LAT(m.z), yukM(m.x, m.z), r); },
    hazir: (x0, z0, x1, z1) => { for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) { const gx = g(x), gy = h(z); if (gx < 0 || gy < 0 || gx >= 20 || gy >= 8 || dizin(4, gx * 4 | 0, gy * 4 | 0) === '0') continue; const t = t4(gx, gy); if (!t || t.s < 1 || maskeKaro(gx, gy) === false) return false; } return true; },
    yogunluk: (x, z) => { const v = maskeOku(g(x), h(z))[0]; return v < .1 ? 0 : v; },
    cali: (x, z) => { const [a, b, i] = maskeOku(g(x), h(z)); return a > .5 ? 0 : b * (1 - i) * .42 * yum(.05, .3, b); },
    zemin, ot: (x, z) => { const [a, b, i] = maskeOku(g(x), h(z)); return Math.max(b, a) * (1 - i); }, nem: (x, z) => { const la = LAT(z), lo = LON(x); return yum(40.2, 40.8, la) * yum(29, 31, lo) * (1 - yum(42, 42.6, lo)) + .2 * yum(40.5, 41.2, la); },
    isik: (x, z) => { const gx = g(x), gy = h(z), t = t4(gx, gy); if (!t?.uf) return 1; const p = (gx * 4 - t.X) * YI + 2, q = (gy * 4 - t.Y) * YI + 2, i = p | 0, j = q | 0, f = p - i, e = q - j, k = j * YN + i, v = kar(kar(t.uf[k], t.uf[k + 1], f), kar(t.uf[k + YN], t.uf[k + YN + 1], f), e) / 255; return yum(-.03, .03, HV.TAN - v * v * .7); },
    renk: (x, z) => { const gx = g(x), gy = h(z), t = t4(gx, gy), o = orman?.uniforms.uAgOrtRenk.value; if (!t?.ton || !o) return [1, 1, 1]; const i = kis(((gx * 4 - t.X) * 750 + 9) / 8 | 0, 0, 95), j = kis(((gy * 4 - t.Y) * 750 + 9) / 8 | 0, 0, 95), k = (j * 96 + i) * 4, c = [0, 1, 2].map(q => ((t.ton[k + q] / 255 + .055) / 1.055) ** 2.4), L = c[0] * .25 + c[1] * .65 + c[2] * .1, L0 = o.x * .25 + o.y * .65 + o.z * .1, p = kis((L / L0) ** .35, .75, 1.3); return [0, 1, 2].map(q => p * kis((c[q] / L / (o.getComponent(q) / L0)) ** .35, .85, q === 2 ? 1.05 : 1.2)); },
    yolGLSL: YOL_AGAC, yanikGLSL: 'uniform sampler2D uYanik;uniform vec4 uYanikK;uniform float uYanikA;float agacYanik(vec2 p){vec2 q=(p-uYanikK.xy)/uYanikK.zw,e=min(q,1.-q);return smoothstep(.10,.62,textureLod(uYanik,q,0.).r*uYanikA*smoothstep(0.,.05,min(e.x,e.y)));}',
  });
  orman = o_;
  if (dur) { const c = HUCRE.find(c => c.var), n = { ...SAYAC }; for (const t of ['ince', 'orman']) { while (HAVUZ[t].length < 1) { const q = yama(t, c, 0, 0, .25, 6); q.uDort.value.set(0, 0, 1); HAVUZ[t].at(-1).visible = false; } } Object.assign(SAYAC, n); await R.compileAsync(sahne, kamera); }      // yakın arazinin gölgelendiricileri de önceden derlenir
  orman.uniforms.uAgYanik.value = 1; ormanBolge = U.uMer.value.clone(); orman.grup.visible = false; sahne.add(orman.grup); ormanVar = true; uAgVar.value = 0; ormanYanik(); kirli = 3;
}
let yanikAn = ''; function ormanYanik() { if (!orman) return; const a = Y.secili.join(); if (a === yanikAn) return; yanikAn = a; orman.yanikAyarla(a ? (x, z) => Y.yanikXZ(x, z) > .04 ? 1 : 0 : null); }
function ormanCiz(anlik) {                                        // her karede, çizimden önce; true: yeni kare gerekli
  if (!ormanVar) { if (sinemada) return false; if (ormanGerek() && (anlik || (!ucus && !inen) || K.d < 5)) ormanKur(true); return false; }
  const m = _o.copy(U.uMer.value); m.y = tabanY(durumSon); if (!sinemada && (!ormanBolge || Math.hypot(m.x - ormanBolge.x, m.z - ormanBolge.z) > 45 && U.uYk.value > 0)) { ormanBolge = m.clone(); orman.ortuPisir((x, z, y, r) => turkiyeTuru(LON(m.x), LAT(m.z), yukM(m.x, m.z), r)); }
  const s = orman.guncelle(kamera, m, { anlik, cssPiksel: sahneEl.clientHeight, piksel: sahneEl.clientHeight * PR, dikey: U.uAb.value }), h = orman.grup.visible && orman.sayac().karo ? 1 : 0, v = uAgVar.value; uAgVar.value = sinemada ? h * (1 - yum(6, 9.4, durumSon.d)) : anlik ? h : v < h ? Math.min(h, v + .1) : Math.max(h, v - .05); return s || v !== uAgVar.value;
}

/* ------------------------------------------------------------------ yangın noktaları */
const Y = await yanginKur({ T, R, sahne, U, V, bYan, zaman: bZaman, yukM, azHareket, telefon: dokunmatik }), yilSay = Y.yilSay;
Object.assign(U, Y.U);                                          // yamalar bundan sonra kurulur

/* ------------------------------------------------------------------ il ve ilçe sınırları: ilce.bin içindeki ortak yaylar */
let ILCE = [], SINIR = null; const SW = 2048;
for (const p of IL) p.ilceler = [];
async function ilceYukle() {
  const [j, t] = await Promise.all([getir('ilce.json', 'json'), getir('ilce.bin')]), b = await ac(t), bas4 = new Int32Array(b.buffer.slice(0, 8)), ny = bas4[0], nk = bas4[1];
  const oku = (o, n) => { const v = new Int32Array(n); for (let i = 0; i < n; i++) v[i] = b[o + i] | b[o + n + i] << 8 | b[o + 2 * n + i] << 16 | b[o + 3 * n + i] << 24; return v; };
  const uzun = oku(8, ny), dx = oku(8 + ny * 4, nk), dy = oku(8 + ny * 4 + nk * 4, nk), dz = b.subarray(8 + ny * 4 + nk * 8), px = new Float32Array(nk), py = new Float32Array(nk), bas = new Int32Array(ny + 1);
  for (let i = 0, x = 0, y = 0; i < nk; i++) { px[i] = (x += dx[i]) / j.bol; py[i] = 8 - (y += dy[i]) / j.bol; } for (let i = 0; i < ny; i++) bas[i + 1] = bas[i] + uzun[i];
  const halka = l => { const o = []; for (const s of l) { const y = s < 0 ? ~s : s, a = bas[y], e = bas[y + 1]; if (s >= 0) for (let i = a; i < e - 1; i++) o.push([px[i], py[i]]); else for (let i = e - 1; i > a; i--) o.push([px[i], py[i]]); } return o; };
  const L = j.ilceler; L.forEach((c, i) => { c.no = i + 1; c.il = IL[c.il - 1]; c.tam = c.ad === 'Merkez' ? c.il.ad + ' Merkez' : c.ad; c.k = [c.k[0] - 25, 43 - c.k[3], c.k[2] - 25, 43 - c.k[1]]; c.h = c.h.map(halka); c.il.ilceler.push(c); });
  IL.forEach((p, i) => { p.sinir = j.iller[i].map(halka); p.ilceler.sort((a, b) => (a.sira || 999) - (b.sira || 999) || a.ad.localeCompare(b.ad, 'tr')); });
  // parça dokusu: üç ayrıntı düzeyi art arda; parça başına uçlar ve iki yandaki ilçe ile il
  const seg = [], duz = [], ilNo = n => n ? L[n - 1].il.no : 0;
  for (let d = 0; d < 3; d++) { const b0 = seg.length / 8; for (let i = 0; i < ny; i++) { const A = j.ayrim[i * 2], B = j.ayrim[i * 2 + 1], iA = ilNo(A), iB = ilNo(B); let o = -1; for (let q = bas[i]; q < bas[i + 1]; q++) { if (dz[q] < d) continue; if (o >= 0 && (px[o] !== px[q] || py[o] !== py[q])) seg.push(px[o], py[o], px[q], py[q], A, B, iA, iB); o = q; } } duz.push([b0, seg.length / 8 - b0]); }
  const hh = Math.ceil(seg.length / 4 / SW), veri = new Float32Array(SW * hh * 4); veri.set(seg); const d = new T.DataTexture(veri, SW, hh, T.RGBAFormat, T.FloatType); d.needsUpdate = true; R.initTexture(d); U.uSeg.value = d; d.onUpdate = null;
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: U, vertexShader: G.SINIR_V, fragmentShader: G.SINIR_F, side: T.DoubleSide, blending: T.NoBlending })); m.frustumCulled = false; const s = new T.Scene(); s.add(m);
  SINIR = { s, g, duz, rt: null, kosegen: seg.length / 8 }; ILCE = L; ilceEtiket(); if (sec.il) { maskele(); bilgiYaz(); } if (!liste.hidden) listele(); kirli = 3; return L;
}
function sinirCiz(s) {                                            // sınır numarası dokusu: ekranla aynı bakış, düz zemin
  const v = U.uCz.value, var_ = SINIR && Math.max(v.x, v.y, v.z, v.w) > .004; U.uCizgi.value = var_ ? 1 : 0; if (!var_) return;
  const w = Math.round(sahneEl.clientWidth * 1.15), h = Math.round(sahneEl.clientHeight * 1.4); if (!SINIR.rt) SINIR.rt = new T.WebGLRenderTarget(w, h, { minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: true, generateMipmaps: false }); else if (SINIR.rt.width !== w || SINIR.rt.height !== h) SINIR.rt.setSize(w, h);
  U.uPV.value.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse); U.uTy.value = tabanY(s); U.uOdak.value = s.d; U.uSinB.value.set(w, h); U.uHep.value = Math.max(v.x, v.y) > .004 ? 1 : 0;
  const km = kmPiksel(s.d), d = SINIR.duz[km > 1.5 ? 2 : km > .3 ? 1 : 0]; U.uBas.value = d[0]; SINIR.g.instanceCount = d[1]; U.uSin.value = bos; R.setRenderTarget(SINIR.rt); R.clear(); R.render(SINIR.s, kamera); R.setRenderTarget(null); U.uSin.value = SINIR.rt.texture;
}
const kmPiksel = d => 2 * d * Math.tan(15 * RAD) / sahneEl.clientHeight;
const maskeT = document.createElement('canvas'), MASKE = [null, null]; maskeT.width = maskeT.height = 1024;
function maskeCiz(no, hk, k, h_) {                                // bölgenin içi 1, dışı 0; il R, ilçe G kanalında tek doku
  const o = maskeT.getContext('2d'), [a, b, c, e] = k, pay = Math.max(c - a, e - b) * .03 + .01; hk.value.set(a - pay, b - pay, c - a + 2 * pay, e - b + 2 * pay); MASKE[no] = [hk.value.clone(), h_];
  o.globalCompositeOperation = 'source-over'; o.fillStyle = '#000'; o.fillRect(0, 0, 1024, 1024); o.globalCompositeOperation = 'lighter';
  MASKE.forEach((m, i) => { if (!m) return; const [q, l] = m; o.fillStyle = i ? '#0f0' : '#f00'; o.beginPath(); for (const r of l) r.forEach(([x, y], j) => o[j ? 'lineTo' : 'moveTo']((x - q.x) / q.z * 1024, (y - q.y) / q.w * 1024)); o.fill('nonzero'); });
  if (U.uSecim.value !== bos) U.uSecim.value.dispose(); U.uSecim.value = doku(maskeT, { mip: false });
}
let maskeIl = null, maskeIlce = null;
function maskele() {
  const { il, ilce } = sec, a = il && (il.sinir || il.h); if (il && maskeIl !== a) { maskeIl = a; maskeCiz(0, U.uSecK, il.k, a); } if (ilce && maskeIlce !== ilce) { maskeIlce = ilce; maskeCiz(1, U.uSecK2, ilce.k, ilce.h); }
  if (ilce) U.uS.value.x = ilce.no; if (il) U.uS.value.y = il.no;  // kaldırılınca numara, çizgi sönene kadar kalır
}
const icinde = (h, x, y) => { let s = false; for (let i = 0, j = h.length - 1; i < h.length; j = i++) if (h[i][1] > y !== h[j][1] > y && x < (h[j][0] - h[i][0]) * (y - h[i][1]) / (h[j][1] - h[i][1]) + h[i][0]) s = !s; return s; };
const kutuda = (p, x, y) => x > p.k[0] - .01 && x < p.k[2] + .01 && y > p.k[1] - .01 && y < p.k[3] + .01;
const ilceAt = (x, y) => ILCE.find(p => kutuda(p, x, y) && p.h.some(h => icinde(h, x, y)));
const ilAt = (x, y) => ILCE.length ? ilceAt(x, y)?.il : IL.find(p => kutuda(p, x, y) && p.h.some(h => icinde(h, x, y)));
const yakinda = () => ILCE.length > 0 && kmPiksel(K.d) < .36;      // il seçmeden de ilçeler açılır
function hedefAt(px, py) {                                        // ekran noktasının altındaki seçilebilir bölge
  const t = yakala(px, py); if (!t) return null; const x = t[0] / KX + 10, y = t[1] / KZ + 4, c = ilceAt(x, y), il = c ? c.il : ilAt(x, y); if (!il) return null;
  return { il, ilce: c && (yakinda() || sec.il === il) ? c : null };
}

/* ------------------------------------------------------------------ kamera: x, z hedef; d uzaklık km; az yön; eg eğim (0 = tepeden) */
const EN_YAKIN = () => kis(.16 / (.536 * sahneEl.clientWidth / Math.max(sahneEl.clientHeight, 1)), .17, dokunmatik ? .36 : .30);   // ~800 m genişlik; dikey telefonda ~330 m genişlik, ~720 m yükseklik
let durumSon = null, saat = performance.now(), elle = false, sonKare = null, enUzak = 2600, kirli = 3, ucus = null, sinemada = false, sec = { il: null, ilce: null }, kayX = 0, kayY = 0;
const YAKIN_AB = 1.2, abart = d => d < 70 ? kar(YAKIN_AB, 1.6, yum(Math.log(12), Math.log(70), Math.log(d))) : kar(1.6, 2.4, yum(Math.log(70), Math.log(1300), Math.log(d)));   // 12 km'den yakında sabit: ağaçlar abartılmaz
const egOto = d => kar(60, 27, yum(Math.log(45), Math.log(1500), Math.log(d)));
const K = { x: 0, z: 0, d: 1900, az: 0, eg: 28 }, H = { ...K };      // K çizilen, H hedeflenen
function evSinema() {                                             // video kareleri bu bakıştan türer, değiştirme
  const a = kamera.aspect, t = Math.tan(15 * RAD); if (a < 1) return { x: X(35.1), z: Z(38.7), d: Math.min(1690 * 1.03 / (2 * t * a), 9000), az: 0, eg: 14 };
  return { x: X(35.15), z: Z(38.62), d: Math.max(1650 * 1.05 / (2 * t * a), 1500), az: 0, eg: 30 };
}
let evSon = null; 
const uclar = l => { const o = []; for (let k = 0; k < 32; k++) { const c = Math.cos(k * Math.PI / 16), n = Math.sin(k * Math.PI / 16) * 1.29; let en = -1e9, e = null; for (const r of l) for (const q of r) { const v = q[0] * c + q[1] * n; if (v > en) { en = v; e = q; } } o.push([(e[0] - 10) * KX, (e[1] - 4) * KZ]); } return o; };   // 32 yönde en dıştaki köşeler
const TR = uclar(IL.flatMap(p => p.h));
function ev() {                                                   // genel bakış; dikey ekranda batıdan doğuya bakılır, ülke ekran boyunca uzanır
  if (duzen() !== 'dikey') { const e = evSinema(); if (duzen() === 'yatay') e.d *= 1.04; return e; }
  const w = sahneEl.clientWidth, h = sahneEl.clientHeight, b = bosAlan(false), a = [w, h, ...b.map(Math.round)].join(); if (evSon?.a !== a) evSon = { a, e: [52, 60, 68, 76, 82].map(az => sigdir(TR, b, { x: X(34), z: Z(38.8), d: 2600, az, eg: 42 })).sort((p, q) => p.d - q.d)[0] };   // ekranı en çok dolduran yön
  return { ...evSon.e };
}
function sigdir(nok, b, s) {                                      // noktalar [x, z], boş alan b = [sol, üst, sağ, alt]: bölgeyi oraya ortalar
  const w = sahneEl.clientWidth, h = sahneEl.clientHeight, kx = (b[0] + b[2] - w) / 2, ky = (b[1] + b[3] - h) / 2, gen = Math.max(b[2] - b[0], 60), yuk = Math.max(b[3] - b[1], 60); s = { ...s };
  for (let i = 0; i < 12; i++) {
    izdusum(ek, kx, ky); const ty = yerlestir(ek, s); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const ab = abart(s.d);
    for (const [x, z] of nok) { _d.set(x, yukM(x, z) * ab / 1000 - ((x - s.x) ** 2 + (z - s.z) ** 2) / (2 * YER), z).project(ek); const px = (_d.x * .5 + .5) * w, py = (.5 - _d.y * .5) * h; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); }
    const f = Math.max((x1 - x0) / gen, (y1 - y0) / yuk), km = kmPiksel(s.d), sag = ((x0 + x1) - (b[0] + b[2])) / 2 * km, on = ((b[1] + b[3]) - (y0 + y1)) / 2 * km / Math.cos(s.eg * RAD), sn = Math.sin(s.az * RAD), cs = Math.cos(s.az * RAD);
    s.x += (cs * sag + sn * on) * .85; s.z += (sn * sag - cs * on) * .85; s.d = kis(s.d * kis(f, .5, 2), 40, 9000);
  }
  return s;
}
const tabanY = s => { const r = s.d * .1; return (yukM(s.x, s.z) * 2 + yukM(s.x + r, s.z) + yukM(s.x - r, s.z) + yukM(s.x, s.z + r) + yukM(s.x, s.z - r)) / 6 * abart(s.d) / 1000; };
function yerlestir(c, s) {                                        // araziye girmeyecek biçimde: gerekirse eğim azalır, geçiş süreklidir
  const ty = tabanY(s), ab = abart(s.d), pay0 = Math.min(.8, s.d * .10) + s.d * .035 + .022 * (1 - yum(.25, 1.1, s.d)), kay = Math.min(.4, s.d * .016), sn = Math.sin(s.az * RAD), cs = Math.cos(s.az * RAD);
  const acik = eg => { const r = Math.sin(eg * RAD) * s.d, y = ty + Math.cos(eg * RAD) * s.d, x = s.x - sn * r, z = s.z + cs * r; for (let k = 0; k < 10; k++) { const w = k / 12; if (yukM(kar(x, s.x, w), kar(z, s.z, w)) * ab / 1000 + pay0 * (1 - w * .6) - (y + (ty - y) * w) - k * .5 * kay > 0) return false; } return true; };
  let eg = s.eg; if (!acik(eg)) { let a = eg; while (a > 0 && !acik(a)) a = Math.max(0, a - 4); let b = Math.min(a + 4, eg); for (let i = 0; i < 8; i++) { const m = (a + b) / 2; acik(m) ? a = m : b = m; } eg = a; }
  const r = Math.sin(eg * RAD) * s.d; c.position.set(s.x - sn * r, ty + Math.cos(eg * RAD) * s.d, s.z + cs * r);
  c.up.set(0, 1, 0); if (eg < .5) c.up.set(sn, 0, -cs); c.lookAt(s.x, ty, s.z); c.updateMatrixWorld(); return ty;
}
const sinirla = s => { s.d = kis(s.d, EN_YAKIN(), enUzak); s.x = kis(s.x, X(25.4), X(45)); s.z = kis(s.z, Z(42.4), Z(35.5)); s.eg = kis(s.eg, 0, kar(74, 52, yum(Math.log(150), Math.log(1500), Math.log(s.d)))); return s; };
const isin = new T.Raycaster(), _n = new T.Vector2(), _d = new T.Vector3();
function izdusum(c, kx = kayX, ky = kayY) { const w = sahneEl.clientWidth, h = sahneEl.clientHeight; c.aspect = w / h; c.setViewOffset(w, h, -kx, -ky, w, h); }
function duzlem(s, px, py, y) {                                   // s durumunda ekran noktasının y yüksekliğindeki yeri
  izdusum(ek); yerlestir(ek, s); _n.set(px / sahneEl.clientWidth * 2 - 1, 1 - py / sahneEl.clientHeight * 2); isin.setFromCamera(_n, ek); const o = isin.ray.origin, d = isin.ray.direction;
  const rx = o.x - s.x, rz = o.z - s.z, A = (d.x * d.x + d.z * d.z) / (2 * YER), B = d.y + (rx * d.x + rz * d.z) / YER, C = o.y + (rx * rx + rz * rz) / (2 * YER) - y, D = B * B - 4 * A * C;   // eğri yüzeyle kesişim
  if (d.y > -.04 || D < 0) return null; const t = 2 * C / (-B + Math.sqrt(D)); return t > s.d * 6 ? null : [o.x + d.x * t, o.z + d.z * t];
}
function yakala(px, py) {                                         // çizilen karede ekran noktasının altındaki arazi
  _n.set(px / sahneEl.clientWidth * 2 - 1, 1 - py / sahneEl.clientHeight * 2); isin.setFromCamera(_n, kamera); const o = isin.ray.origin, d = isin.ray.direction, ab = U.uAb.value; if (d.y > -.005) return null;
  const y = t => { const x = o.x + d.x * t, z = o.z + d.z * t, a = x - U.uMer.value.x, b = z - U.uMer.value.z; return o.y + d.y * t - yukM(x, z) * ab / 1000 + (a * a + b * b) / (2 * YER); };
  let t0 = Math.max(0, (5.2 * ab - o.y) / d.y), t1 = Math.max(t0 + 1, -o.y / d.y * 1.6), n = 220, onc = t0;
  for (let i = 0; i <= n; i++) { const t = kar(t0, t1, i / n); if (y(t) <= 0) { let a = onc, b = t; for (let k = 0; k < 12; k++) { const m = (a + b) / 2; y(m) <= 0 ? b = m : a = m; } const hx = o.x + d.x * b, hz = o.z + d.z * b; return [hx, hz, o.y + d.y * b + ((hx - U.uMer.value.x) ** 2 + (hz - U.uMer.value.z) ** 2) / (2 * YER)]; } onc = t; }
  return null;
}
function yaklas(kat, px, py) {                                    // imlecin altındaki yer sabit kalır
  ucus = null; hiz = null; elGez.son = performance.now(); elGez.l = null; const p = px === undefined ? null : yakala(px, py), y = p ? p[2] / U.uAb.value : 0, a = p && duzlem(H, px, py, y * abart(H.d)), d0 = H.d, alt = kat < 1 && kentte() ? Math.max(Math.min(d0, KENT_EN_YAKIN), EN_YAKIN()) : EN_YAKIN(); H.d = kis(H.d * kat, alt, enUzak); H.eg += (egOto(H.d) - egOto(d0)); sinirla(H);
  if (a) for (let i = 0; i < 3; i++) { const b = duzlem(H, px, py, y * abart(H.d)); if (!b) break; const s = H.d * .8; H.x += kis(a[0] - b[0], -s, s); H.z += kis(a[1] - b[1], -s, s); } sinirla(H); kirli = 3;
}
const acifark = (a, b) => ((b - a) % 360 + 540) % 360 - 180;
function uc(b, ms) {
  b = sinirla({ ...K, ...b }); if (azHareket || ms === 0) { ucus = null; Object.assign(K, b); Object.assign(H, b); kirli = 3; return; }
  const yol = Math.hypot(b.x - K.x, b.z - K.z), tepe = Math.max(K.d, b.d, Math.min(yol * 1.15, 1500)); ucus = { a: { ...K }, b, t0: saat, ms: ms || kis(1400 + yol * 1.1 + Math.abs(Math.log(b.d / K.d)) * 420, 1400, 3600), k: Math.log(tepe / Math.max(K.d, b.d)) };
}
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(2 - 2 * t, 3) / 2;
const ara = (a, b, t, k = 0) => { const d0 = Math.log(a.d), d1 = Math.log(b.d), d = Math.exp(kar(d0, d1, t) + k * Math.sin(Math.PI * t)), o = Math.abs(d0 - d1) > .05 && !k ? kis((a.d - d) / (a.d - b.d), 0, 1) : t; return { x: kar(a.x, b.x, o), z: kar(a.z, b.z, o), d, az: a.az + acifark(a.az, b.az) * t, eg: kar(a.eg, b.eg, t) }; };

/* ------------------------------------------------------------------ etiketler */
const SU_AD = [['Karadeniz', 34.6, 42.55], ['Akdeniz', 31.4, 35.95], ['Ege Denizi', 25.95, 38.15], ['Marmara Denizi', 28.15, 40.72], ['Van Gölü', 42.85, 38.62], ['Tuz Gölü', 33.38, 38.76]];
const BUYUK = ['İstanbul', 'Ankara', 'İzmir', 'Antalya', 'Muğla', 'Trabzon', 'Erzurum', 'Diyarbakır', 'Van', 'Konya', 'Adana', 'Sivas', 'Şanlıurfa', 'Samsun', 'Kastamonu', 'Çanakkale', 'Hatay', 'Bursa', 'Kayseri', 'Mersin'], ETK = [];
const ekle = (ad, lo, la, sinif, onc, enD, b) => { const e = document.createElement('span'); e.className = 'et ' + sinif; e.textContent = ad; $('etiketler').append(e); ETK.push({ e, x: X(lo), z: Z(la), onc, enD, sinif, b, w: 0, h: 0, ac: false, one: false }); };
SU_AD.forEach(([a, b, c], i) => ekle(a, b, c, a === 'Tuz Gölü' ? 'su tuz' : 'su', i < 3 ? -1 : 6 + i, i < 3 ? 9e9 : i === 3 ? 1500 : 1100));
for (const p of IL) { const b = BUYUK.indexOf(p.ad); ekle(p.ad, p.m[0], p.m[1], 'il', b >= 0 ? b : 30 + p.sira, b >= 0 ? 9e9 : 1250, p); }
function ilceEtiket() { for (const c of ILCE) ekle(c.tam, c.m[0], c.m[1], 'yer', 300 - Math.min(c.alan, 3000) / 30, 0, c); olcEt(); }
const UYARI = $('uyari').textContent, merkez_ = { x: 1e9, z: 0, c: null };
function merkezIlce() { if (Math.hypot(K.x - merkez_.x, K.z - merkez_.z) > .15) { merkez_.x = K.x; merkez_.z = K.z; merkez_.c = ilceAt(K.x / KX + 10, K.z / KZ + 4) || null; } return merkez_.c; }
function kentte() {                                               // bakılan yer yerleşim mi: insan yüzeyi ve yan yana açık-koyu pikseller (tarla geniş ve düzdür)
  const gx = K.x / KX + 10, gy = K.z / KZ + 4, t = gx > 0 && gy > 0 && gx < 20 && gy < 8 ? KARO4[(gy * 4 | 0) * 80 + (gx * 4 | 0)] : null; if (!t?.ton || maskeOku(gx, gy)[2] < .5) return false;
  const p = kis((gx * 4 - t.X) * 94 | 0, 4, 91), q = kis((gy * 4 - t.Y) * 94 | 0, 4, 91); let o = 0, f = 0; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const k = ((q + j) * 96 + p + i) * 4, v = t.ton[k] + t.ton[k + 1] + t.ton[k + 2]; o += v; f += Math.abs(v - t.ton[k + 4] - t.ton[k + 5] - t.ton[k + 6]); } return f / o > KENT;
}
const KENT = .07, KENT_EN_YAKIN = 3.2;                              // kentte uydu pikselinden ince gerçek veri yok: tekerlek ve düğme 3,2 km'de durur
function temsilYaz() {                                             // yakında üretilen görüntünün ne olduğu, haritanın üstünde kısaca yazar
  if (sinemada) return; const e = $('temsil'), kisa = duzen() === 'yatay' && sec.il, y = acik.size && U.uYanikA.value > .1, a = kmPiksel(K.d) < .009, ag = ormanVar && orman.sayac().cizilen > 0, bina = K.d < 14 && kentte();
  const m = kesik ? 'Bağlantı kesildi, ayrıntı gelince görünür' : kisa ? (a || y ? (y ? (ag ? 'Ağaç ve yanık temsilî' : 'Yanık alan temsilî') : ag ? 'Ağaç ve zemin temsilî' : 'Zemin dokusu temsilî') : '') : ag && y ? 'Ağaçlar ve yanık alan temsilîdir, bugünü göstermez' : y ? 'Yanık alan temsilîdir, bugünü göstermez' : bina ? (ag ? 'Ağaçlar ve zemin temsilîdir, binalar çizilmez' : a ? 'Zemin dokusu temsilîdir, binalar çizilmez' : 'Binalar ayrıca çizilmez') : ag ? 'Ağaçlar ve zemin dokusu temsilîdir' : a ? 'Zemin dokusu temsilîdir' : ''; if (e.textContent !== m) { e.textContent = m; e.hidden = !m; }
  // skor rengi solunca renk şeridi de solar; en yakında çubuğun yerine bakılan ilçenin skoru yazar
  const yk = riskGor() && K.d < 9 && !sec.ilce ? merkezIlce() : null, so = riskGor() ? (.35 + .65 * U.uRiskY.value).toFixed(2) : ''; if (temsilYaz.so !== so) $('serit').style.opacity = temsilYaz.so = so;
  const u_ = yk ? `${yk.tam}, ${yk.skor === null ? 'skoru yok' : `göreli skor ${sayi(yk.skor)}`}` : yolAcik ? YOLK : UYARI; if (yolAcik) yolOlc(); if (temsilYaz.u !== u_) { $('uyari').innerHTML = temsilYaz.u = u_; $('skala').hidden = !!yk; }
  const o = $('oynat'), yer = sinemada ? sahneEl : duzen() === 'dikey' && sec.il ? $('alt') : $('sag'); if (o.parentNode !== yer) yer.prepend(o); const oy = o.offsetHeight; if (temsilYaz.oy !== oy) sahneEl.style.setProperty('--oy', (temsilYaz.oy = oy) + 'px');          // dar ekranda bölge seçiliyken tarih ve düğme skalanın üstünde durur
}
const YOLK = [['#fff7e6', 'Yol'], ['#fad485', 'Orman yolu'], ['#75dbff', 'Uydudan']].map(([r, a]) => `<span class="yk" style="--r:${r}">${a}</span>`).join('');      // çizgi renkleri, yol.js ile aynı
function yolOlc() { const p = yolIm || (dokunmatik && K.d < 60 ? [K.x / KX + 10, K.z / KZ + 4] : null), m = p && K.d < 400 && ilceAt(...p) ? YL.uzaklik(...p) : null; const t = !yolAcik || m === null ? '' : `${yolIm ? 'İmleç' : 'Orta'} ${yolMetre(m)}`; if (yolOlc.t !== t) $('yolm').textContent = yolOlc.t = t; }
let etSira = null; const uzeri = { il: null, ilce: null };
const olcEt = () => { for (const t of ETK) if (!t.w) { t.w = t.e.offsetWidth; t.h = t.e.offsetHeight; } ETK.sort((a, b) => a.onc - b.onc); etSira = null; };
function etiketYaz() {
  if (sinemada) return; const w = sahneEl.clientWidth, h = sahneEl.clientHeight, konan = [], ab = U.uAb.value, kp = kamera.position, yk = yakinda(), us = uzeri.ilce || uzeri.il, dk = duzen() === 'dikey';
  for (const id of ['baslik', 'yol', 'il-ara', 'liste', 'alt', 'sag', 'zum', 'bilgi', 'ipucu', 'imza']) { const e = $(id); if (!e || e.hidden) continue; const r = e.getBoundingClientRect(); if (r.width && r.height) konan.push([r.left - 8, r.top - 6, r.right + 8, r.bottom + 6]); }
  if (!etSira) { const on = t => t.b && t.b === us ? 0 : t.b && sec.il && t.b.il === sec.il ? 1 : 2; etSira = ETK.map((t, i) => [on(t), i, t]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(a => a[2]); }
  const enCok = dk ? (K.d > 1400 ? 14 : 26) : 90; let n = 0;
  for (const t of etSira) {
    const one = !!us && t.b === us; let x = 0, y = 0, ok = one || (n < enCok && (t.sinif === 'yer' ? (yk || t.b.il === sec.il) && t.b !== sec.ilce : K.d < t.enD && (t.b !== sec.il || !t.b)));
    if (ok) {
      const dx = t.x - U.uMer.value.x, dz = t.z - U.uMer.value.z, yy = yukM(t.x, t.z) * ab / 1000 - (dx * dx + dz * dz) / (2 * YER); _d.set(t.x, yy, t.z).project(kamera); x = (_d.x * .5 + .5) * w - t.w / 2; y = (.5 - _d.y * .5) * h - t.h / 2;
      const uz = Math.hypot(t.x - kp.x, yy - kp.y, t.z - kp.z); ok = _d.z < 1 && x > 6 && y > 6 && x + t.w < w - 6 && y + t.h < h - 6 && uz < K.d * (t.sinif === 'yer' ? 2.4 : 3.2);
      if (ok) for (const k of konan) if (x < k[2] + 9 && x + t.w + 9 > k[0] && y < k[3] + 7 && y + t.h + 7 > k[1]) { ok = false; break; }
      if (one && !ok) { x = kis(uzeri.x - t.w / 2, 8, w - t.w - 8); y = Math.max(uzeri.y - t.h - 16, 8); ok = true; }                    // imleçteki bölgenin adı her zaman okunur
      else if (ok && K.d < 400) for (let i = 1; i < 14; i++) { const q = i / 14, a = kar(t.x, kp.x, q), b = kar(t.z, kp.z, q), e1 = a - U.uMer.value.x, e2 = b - U.uMer.value.z; if (yukM(a, b) * ab / 1000 - (e1 * e1 + e2 * e2) / (2 * YER) > kar(yy, kp.y, q) + Math.min(.5, K.d * .012)) { ok = one; break; } }
    }
    if (ok) { konan.push([x, y, x + t.w, y + t.h]); n++; t.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; } if (t.ac !== ok) t.e.classList.toggle('acik', t.ac = ok); if (t.one !== one) t.e.classList.toggle('one', t.one = one);
  }
}

/* ------------------------------------------------------------------ arayüz */
const HEDEF = { risk: 1, yol: 0, uzak: 0, gece: 0, sec: 0, ilce: 0, uz: 0, yil: [0, 0, 0, 0, 0, 0] }, acik = new Set(); let riskAcik = true, yolAcik = false, serbest = false;   // serbest: kullanıcı seçimden sonra haritayı kendisi oynattı
{ // skala şeridi: haritadaki kırmızının düz arazideki karşılığı, aynı ışık ve ton eşlemesiyle
  const kr = (a, b, t) => a.map((v, i) => kar(v, b[i], t)), S4 = G.SKALA, isik = HV.duzIsik();
  const f = r => { const s = r < .35 ? kr(S4[0], S4[1], yum(0, .35, r)) : r < .68 ? kr(S4[1], S4[2], (r - .35) / .33) : kr(S4[2], S4[3], (r - .68) / .32); return kr(G.DOGAL, s, yum(.025, .30, r) * .94).map((v, i) => { v *= isik[i]; v = kis(v * (2.51 * v + .03) / (v * (2.43 * v + .59) + .14), 0, 1); return Math.round(255 * (v < .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055)); }); };
  $('serit').style.background = `linear-gradient(90deg,${[...Array(21)].map((_, i) => `rgb(${f(i / 20)})`).join(',')})`;
}
let riskIst = false; const riskGor = () => riskAcik && !yolAcik && !(acik.size && sec.il && !riskIst);      // bölgede yangın zamanı izlenirken risk rengi kalkar: yanan yerin değişimi ancak doğal renkte görünür. Kullanıcı isterse geri açar
const SERIT = { risk: [$('serit').style.background, 'Düşük risk', 'Yüksek risk'], yol: [`linear-gradient(90deg,${UZAK_RENK.map((c, i) => `rgb(${c.map(v => Math.round(v * 225))}) ${[0, 50, 75, 100][i]}%`).join(',')})`, 'Yola yakın', '2 km ve uzak'] };
function riskYaz() {
  const a = riskGor(), k = yolAcik ? 'yol' : a ? 'risk' : 'uydu', l = SERIT[k === 'yol' ? 'yol' : 'risk']; HEDEF.risk = a ? 1 : 0; HEDEF.yol = k === 'uydu' ? 0 : 1; HEDEF.uzak = yolAcik ? 1 : 0; document.body.classList.toggle('uydu', k === 'uydu'); $('serit').style.background = l[0]; [...$('skala').querySelectorAll('.uc span')].forEach((e, i) => { e.textContent = l[i + 1]; }); $('yolm').textContent = '';
  for (const b of $('katman').children) b.setAttribute('aria-pressed', b.dataset.k === k); kirli = 3;
}
function riskAyar(a) { const y = yolAcik; yolAcik = false; riskAcik = a; riskIst = a && acik.size > 0; riskYaz(); if (y && sec.il) bilgiYenile(); }
function yolAyar() { yolAcik = true; riskYaz(); yolIste().then(() => { if (yolAcik && sec.il) bilgiYenile(); }); }
const yolIste = async () => { yolOzet = (await YL.hazirla())?.o || null; kirli = 3; };
function bilgiYenile() { const y = $('ic')?.scrollTop; bilgiYaz(); if (alttan()) alanKur(alan.konum, false); else if (y) $('ic').scrollTop = y; }
$('katman').onclick = e => { const b = e.target.closest('button'); if (!b) return; b.dataset.k === 'yol' ? yolAyar() : riskAyar(b.dataset.k === 'risk'); adresYaz(false); };
const yolMetre = m => m < 150 ? '<150 m' : m < 950 ? `~${Math.round(m / 50) * 50} m` : m > 3900 && m <= 4000 ? '>4 km' : `~${sayi(m / 1000, 1)} km`;
let yolIm = null;                                                 // imlecin altındaki yer (derece); dokunmatikte haritanın ortası

$('yillar').innerHTML = [...YILLAR.map((y, i) => `<button data-y="${i}" aria-pressed="false">${y}</button>`), '<button data-y="tum" aria-pressed="false">Tümü</button>'].join('');      // tek seçim: bir yıl ya da altısı birikerek
const yilAdi = l => l.length === YILLAR.length ? '2021-2026' : l.map(i => YILLAR[i]).join(', ').replace(/, (\d+)$/, ' ve $1');
let odakYer = null;
function odakYaz() {                                              // film ve çizelge seçili bölgeye göre kurulur; bölge değişince film, kamera varınca baştan oynar
  const p = sec.ilce || sec.il; if (p === odakYer) return; odakYer = p; const f = p && ((lo, la) => { const x = lo - 25, y = 43 - la; return kutuda(p, x, y) && p.h.some(h => icinde(h, x, y)); });
  Y.odakla(f, { oynat: !!p && !document.body.classList.contains('ani'), bekle: 1.3 });
}
const yilSecili = y => acik.size === YILLAR.length ? y === 'tum' : acik.has(+y);
function yilYaz() {
  odakYaz();
  Y.sec([...acik], { oynat: !document.body.classList.contains('ani') }); ormanYanik();
  HEDEF.yil = YILLAR.map((_, i) => acik.has(i) ? 1 : 0); HEDEF.gece = acik.size ? sec.il ? .72 : 1 : 0; if (!acik.size) riskIst = false; riskYaz(); document.body.classList.toggle('gece', !!acik.size); for (const b of document.querySelectorAll('[data-y]')) b.setAttribute('aria-pressed', yilSecili(b.dataset.y));
  sayYaz(); kirli = 3;
}
const ynYazi = () => acik.size ? 'Noktaları gizlemek için yıla yeniden dokun.' : 'Bir yıl seç, noktaları haritada gör.';
function sayYaz() {                                               // metnin uzunluğu düzene bağlı: ekran dönünce yeniden yazılır
  const l = [...acik].sort(), b = sec.ilce || sec.il, s = b ? b.nokta : yilSay, t = l.reduce((a, i) => a + s[i], 0), en = sahneEl.clientWidth; $('gizle').hidden = !l.length;
  $('saymetin').textContent = l.length ? (b && duzen() === 'yatay' || duzen() !== 'dikey' && en < 960 && l.length > 1 ? `${sayi(t)} yangın noktası` : `${b ? b.tam || b.ad : 'Türkiye'}, ${yilAdi(l)}: ${sayi(t)} yangın noktası`) : 'Yangın noktalarını görmek için yıl seç'; const n = document.querySelector('#ic .yn'); if (n) n.textContent = ynYazi();
}
Y.arayuz($('oynat')); const yilDegis = y => { const kapa = yilSecili(y); acik.clear(); if (!kapa) for (const i of y === 'tum' ? YILLAR.keys() : [+y]) acik.add(i); yilYaz(); adresYaz(false); };
$('yillar').onclick = e => { const b = e.target.closest('button'); if (b) yilDegis(b.dataset.y); }; $('gizle').onclick = () => { acik.clear(); yilYaz(); adresYaz(false); $('yillar').firstChild.focus({ preventScroll: true }); };

/* boş alan: haritanın arayüzle örtülmeyen kısmı; seçili bölge buraya sığar */
function bosAlan(s = !!sec.il) {
  const w = sahneEl.clientWidth, h = sahneEl.clientHeight, d = duzen(); if (d === 'genis') return s ? [350, 104, w - 96, h - (acik.size ? 170 : 112)] : [0, 0, w, h]; if (d === 'yatay') return s ? [352, 62, w - 74, h - 62] : [0, 0, w, h];
  const y0 = $('ust').offsetTop + $('ust').offsetHeight + 50; if (!s) return [10, y0, w - 10, $('sag').offsetTop - ($('ipucu').hidden ? 12 : 42)];
  return [16, y0, w - 16, h - alan.hedef - (alan.hedef > h * .5 ? 12 : $('alt').offsetHeight + 24)];
}
const kayHedef = () => { if (!sec.il && duzen() !== 'dikey') return [0, 0]; const b = bosAlan(); return [(b[0] + b[2] - sahneEl.clientWidth) / 2, (b[1] + b[3] - sahneEl.clientHeight) / 2]; };
function bolgeBakis() {
  const { il, ilce } = sec, nok = uclar(ilce ? ilce.h : il.sinir || il.h), k = (ilce || il).k;
  const b = bosAlan(true), p = duzen() === 'genis' ? .07 : .04, gx = (b[2] - b[0]) * p, gy = (b[3] - b[1]) * p, s = sigdir(nok, [b[0] + gx, b[1] + gy, b[2] - gx, b[3] - gy], { x: ((k[0] + k[2]) / 2 - 10) * KX, z: ((k[1] + k[3]) / 2 - 4) * KZ, d: Math.max((k[2] - k[0]) * KX, (k[3] - k[1]) * KZ) * 2.2 + 30, az: 0, eg: duzen() === 'dikey' ? 30 : ilce ? 44 : 40 });
  s.d = Math.max(s.d, ilce ? 52 : 90); return s;
}

/* bilgi: geniş ekranda solda, telefonda alttan gelen alan (kapalı, yarım, tam) */
const alan = { hedef: 0, konum: 'kapali', kapali: 0, yarim: 0, tam: 0 }, alttan = () => duzen() !== 'genis';
function alanOlc() {
  const h = sahneEl.clientHeight, guv = parseFloat(getComputedStyle($('bilgi')).paddingBottom) || 0; alan.kapali = $('bas').offsetHeight + guv; const dolu = alan.kapali + $('ic').scrollHeight;
  alan.tam = Math.round(Math.min(dolu, duzen() === 'dikey' ? h * .72 : h - 84)); alan.yarim = Math.round(Math.min(alan.tam, h * (duzen() === 'dikey' ? .46 : .6))); if (alan.tam - alan.yarim < 56) alan.yarim = alan.tam;
}
function alanKoy(px) { sahneEl.style.setProperty('--alan', px + 'px'); sahneEl.classList.toggle('alanbuyuk', px > sahneEl.clientHeight * .5); }
function alanKur(konum, sigdirma = true) {
  if (!alttan() || !sec.il) { alan.hedef = 0; if ($('ic')) $('ic').inert = false; sahneEl.style.setProperty('--alan', '0px'); sahneEl.classList.remove('alanbuyuk'); return; }
  alanOlc(); alan.konum = konum; alan.hedef = alan[konum]; sahneEl.style.setProperty('--tam', alan.tam + 'px'); alanKoy(alan.hedef); const a = konum !== 'kapali'; $('bilgi').classList.toggle('acikalan', a); $('ic').inert = !a; $('ic').classList.toggle('kayar', alan.hedef === alan.tam);
  if (!a) $('ic').scrollTop = 0; $('ac').textContent = a ? 'Küçült' : 'Ayrıntı'; $('ac').setAttribute('aria-expanded', a); kirli = 3; if (sigdirma && !serbest) uc(bolgeBakis(), 520);
}
{ // parmağı izler, bırakınca en yakın konuma oturur
  const b = $('bilgi'); let t = null, yut = 0;
  b.addEventListener('pointerdown', e => { if (!alttan() || (e.pointerType === 'mouse' && e.button)) return; if (e.target.closest('#ic') && $('ic').classList.contains('kayar') && $('ic').scrollHeight > $('ic').clientHeight + 2) return; t = { id: e.pointerId, y: e.clientY, h: alan.hedef, son: e.clientY, z: performance.now(), v: 0, oyna: false }; });
  b.addEventListener('pointermove', e => {
    if (!t || e.pointerId !== t.id) return; if (!t.oyna) { if (Math.abs(e.clientY - t.y) < 7) return; t.oyna = true; try { b.setPointerCapture(e.pointerId); } catch { /* yapay olay */ } sahneEl.classList.add('surukle'); $('ic').inert = false; }
    const n = performance.now(); t.v = t.v * .6 + (t.son - e.clientY) / Math.max(n - t.z, 4) * .4; t.son = e.clientY; t.z = n; t.px = kis(t.h + t.y - e.clientY, alan.kapali, alan.tam); alanKoy(t.px);
  });
  const bitti = e => {
    if (!t || e.pointerId !== t.id) return; const o = t; t = null; if (!o.oyna) return; sahneEl.classList.remove('surukle'); yut = performance.now(); const p = kis(o.px + (performance.now() - o.z < 80 ? kis(o.v * 110, -90, 90) : 0), alan.kapali, alan.tam);
    alanKur(['kapali', 'yarim', 'tam'].reduce((a, k) => Math.abs(alan[k] - p) < Math.abs(alan[a] - p) ? k : a));
  };
  b.addEventListener('focusin', e => { if (alttan() && e.target.closest('#ic') && e.target.matches(':focus-visible') && alan.konum === 'yarim') { alanKur('tam'); e.target.scrollIntoView({ block: 'nearest' }); } });      // klavyeyle gezince alan tam açılır
  b.addEventListener('pointerup', bitti); b.addEventListener('pointercancel', bitti);
  b.addEventListener('click', e => { if (performance.now() - yut < 80) { e.stopPropagation(); e.preventDefault(); } }, true);
  b.addEventListener('click', e => {
    const c = e.target.closest('[data-ilce]'), y = e.target.closest('[data-y]'); if (c) return bolgeSec(sec.il, ILCE[c.dataset.ilce - 1]); if (y) return yilDegis(+y.dataset.y);
    const g = e.target.closest('[data-git]'); if (g) { const [lo, la] = g.dataset.git.split(',').map(Number); serbest = true; if (alttan()) alanKur('kapali', false); return uc(bak(lo, la, dokunmatik ? 13 : 16, 0, 50)); }
    if (alttan() && e.target.closest('#bas')) alanKur(alan.konum === 'kapali' ? 'yarim' : 'kapali');
  });
}

function yolYazi(p) {                                             // bölgedeki riskli ormanın haritalı yola uzaklığı; ilde en uzak ilçeler
  if (!yolOzet) return '<p class="not">Yol verisi yükleniyor.</p>'; const o = yolOzet[p.il ? 'ilceler' : 'iller'][p.no - 1]; if (!o) return '<p class="not">Bu bölgede uzaklık verecek kadar orman yok.</p>';
  const l = p.il ? [] : p.ilceler.map(c => [c, yolOzet.ilceler[c.no - 1]]).filter(([, q]) => q && q.riskli === o.riskli && q.km2 >= 15).sort((a, b) => b[1].pay[2] - a[1].pay[2]).slice(0, 5);
  return `<h3>${o.riskli ? 'Riskli ormanın' : 'Ormanın'} en yakın yola uzaklığı</h3><dl>${[['500 m\'den uzak', o.pay[1]], ['1 km\'den uzak', o.pay[2]], ['2 km\'den uzak', o.pay[3]]].map(([b, v]) => `<div><dt>${b}</dt><dd>%${sayi(v)}</dd><i style="--v:${v / 100}"></i></div>`).join('')}</dl><p class="not">Ortalama ${sayi(Math.round(o.ort / 10) * 10)} m, düz çizgiyle. ${o.riskli ? 'Skoru 40 ve üstü' : 'Skoru 40 ve üstü orman yok ya da çok az, bütün'} ${sayi(o.km2)} km² orman ve çalılık. İki kaynakta da olmayan yol sayılmaz.</p>${o.uzak ? `<p class="git"><button class="metin" data-git="${o.uzak[0]},${o.uzak[1]}">Yola en uzak yer, ${yolMetre(o.uzak[2])}</button></p>` : ''}${l.length ? `<h3>1 km'den uzak payı en yüksek ilçeler</h3><ol>${l.map(([c, q]) => `<li><button data-ilce="${c.no}"><span>${c.ad}</span><span>%${sayi(q.pay[2])}</span></button></li>`).join('')}</ol>` : ''}`;
}
const BIL = ['Geçmiş yangın', 'Orman ve çalı', 'Yaz iklimi', 'Eğim'], BAG = ['gecmis', 'ortu', 'iklim', 'egim'];
function nedenYaz(p) {                                            // bileşenin buradaki düzeyi (0-100) ve skordaki ağırlığı; altta en büyük pay
  if (!p.bilesen) return ''; const k = p.katki.indexOf(Math.max(...p.katki)), a = V.dog.agirlik;
  return `<h3>Neden bu skor</h3><dl>${BIL.map((b, i) => `<div><dt>${b}<small>ağırlık %${Math.round(a[BAG[i]] * 100)}</small></dt><dd>${p.bilesen[i]}</dd><i style="--v:${p.bilesen[i] / 100}"></i></div>`).join('')}</dl><p class="not">${p.katki[k] ? `En büyük pay: ${BIL[k].toLocaleLowerCase('tr')}, %${p.katki[k]}.` : 'Yanıcı örtü olmadığı için skor sıfır.'}</p>`;
}
function bilgiYaz() {
  const { il, ilce } = sec, p = ilce || il; if (!p) return; const enk = Math.max(...p.nokta, 1), t = p.nokta.reduce((a, b) => a + b), say = ILCE.reduce((a, c) => a + (c.skor !== null), 0);
  const sira = !ilce ? `81 il içinde ${p.sira}. sırada` : p.skor === null ? '' : `${il.ad} içinde ${p.sira}., Türkiye'de ${say} ilçe içinde ${p.trSira}. sırada`;
  $('bilgi').innerHTML = `<div id="bas"><h2 style="--uz:${Math.max(...(p.tam || p.ad).split(/[\s-]+/).map(k => k.length))}">${p.tam || p.ad}</h2><p class="skor">${p.skor === null ? '<b class="yok">Skor yok</b>' : `<b>${sayi(p.skor)}</b>`}<span>${p.skor === null ? `${il.ad} ilçesi` : `100 üzerinden göreli skor,<br>${sira}`}</span></p><button id="ac" aria-expanded="false" aria-controls="ic">Ayrıntı</button></div>
  <div id="ic">${p.skor === null ? `<p class="not">Bu ilçe skor hesabı için çok küçük. İçine ${p.hucre} skor hücresi düşüyor, güvenilir bir ortalama için en az 20 gerekir.</p>` : `<p class="sira">100 üzerinden göreli skor. ${sira[0].toLocaleUpperCase('tr') + sira.slice(1)}.</p>`}
  ${yolAcik ? yolYazi(p) : ilce ? '' : il.ilceler.length ? `<h3>En riskli ilçeler</h3><ol>${il.ilceler.filter(c => c.skor !== null).slice(0, 5).map(c => `<li><button data-ilce="${c.no}"><span>${c.ad}</span><span>${sayi(c.skor)}</span></button></li>`).join('')}</ol>` : ''}
  ${yolAcik ? '' : nedenYaz(p)}
  <h3>${t ? `Uydunun gördüğü ${sayi(t)} orman yangını noktası` : '2021-2026 arasında orman yangını noktası yok. Tarla ve anız yangınları sayılmaz.'}</h3>
  <div class="sutun">${p.nokta.map((n, i) => `<button data-y="${i}" aria-pressed="${yilSecili(String(i))}" aria-label="${YILLAR[i]}: ${sayi(n)} nokta, haritada göster"><span>${sayi(n)}</span><i style="height:${n ? Math.max(1, n / enk * 40) : 0}px"></i><em>${YILLAR[i]}</em></button>`).join('')}</div>
  <p class="not yn">${ynYazi()}</p>${p.nokta[5] ? '<p class="not">2026 sayısı 22 Aralık\'a kadardır.</p>' : ''}</div>`;
  if (alttan()) $('ic').inert = true;
}
function yolYaz() {
  const l = [['Türkiye', 0], ...(sec.il ? [[sec.il.ad, 1]] : []), ...(sec.ilce ? [[sec.ilce.ad, 2]] : [])];
  $('yol').innerHTML = l.map(([a, i]) => `<button data-s="${i}"${i === l.length - 1 ? ' aria-current="location"' : ''}>${a}</button>`).join('<i aria-hidden="true">/</i>');
}
$('yol').onclick = e => { const b = e.target.closest('button'); if (!b) return; const s = +b.dataset.s; yontem(false); if (s === 0) basaDon(); else if (s === 1 && sec.ilce) bolgeSec(sec.il); else { serbest = false; uc(bolgeBakis()); } $('yol').querySelector('[aria-current]')?.focus({ preventScroll: true }); };

let ipucuBit = () => {};
function bolgeSec(il, ilce = null, o = {}) {                       // tek seçim kapısı: harita, arama, yol, liste, adres hep buradan geçer
  const onceki_ = sec.il; sec.il = il; sec.ilce = ilce; uzeriAyar(null); serbest = o.git === false; HEDEF.sec = il ? 1 : 0; HEDEF.ilce = ilce ? 1 : 0; $('bilgi').hidden = !il; document.body.classList.toggle('secili', !!il); if (il) ipucuBit(); etSira = null; kirli = 3; yolYaz();
  if (il) { maskele(); if (!ilce && onceki_ !== il) U.uSecB.value = 0; bilgiYaz(); listeKapat(); yontem(false); const p = ilce || il; $('duyur').textContent = `${p.tam || p.ad} seçildi, ${p.skor === null ? 'skoru yok' : 'göreli skor ' + sayi(p.skor)}`; } else $('duyur').textContent = 'Türkiye geneli';
  yilYaz(); alanKur(alan.konum === 'tam' ? 'yarim' : alan.konum, false); if (o.yaz !== false) adresYaz(true, o.git === false); if (o.git !== false) uc(il ? bolgeBakis() : ev(), o.ms);
}
const yukari = () => { if (sec.ilce) bolgeSec(sec.il); else if (sec.il) bolgeSec(null); };
function uzeriAyar(h, x = 0, y = 0) {                             // imleçteki ya da parmağın altındaki bölge
  const il = h?.il || null, ilce = h?.ilce || null; uzeri.x = x; uzeri.y = y; if (uzeri.il === il && uzeri.ilce === ilce) return;
  uzeri.il = il; uzeri.ilce = ilce; const secilmis = ilce ? ilce === sec.ilce : il && il === sec.il; HEDEF.uz = il && !secilmis ? 1 : 0; if (HEDEF.uz) { U.uS.value.z = ilce ? ilce.no : 0; U.uS.value.w = ilce ? 0 : il.no; } if (secilmis) uzeri.il = uzeri.ilce = null; etSira = null; kirli = 3;
}

/* ------------------------------------------------------------------ arama: iller ve ilçeler birlikte */
const kutu = $('il-ara'), liste = $('liste'); let imlec = 0, bulunan = [];
function listele() {
  const q = sade(kutu.value.trim()).replace(/\s+/g, ' '), par = q.split(' ');
  if (!q) bulunan = SIRALI; else bulunan = [...IL, ...ILCE].map(p => {
    const a = p.s1 ||= sade(p.ad), t = p.s2 ||= p.il ? `${sade(p.il.ad)} ${a}${p.ad === '19 Mayıs' ? ' ondokuzmayis' : ''}` : a; if (!par.every(k => t.includes(k))) return null;
    return [a === q ? 0 : a.startsWith(q) ? 1 : a.includes(' ' + q) || t === q ? 2 : a.includes(q) ? 3 : 4, p.il ? 1 : 0, p.il ? p.trSira || 999 : p.sira, p];
  }).filter(Boolean).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]).slice(0, 40).map(a => a[3]);
  imlec = kis(imlec, 0, Math.max(bulunan.length - 1, 0));
  liste.innerHTML = bulunan.length ? bulunan.map((p, i) => `<li role="option" id="s${i}" aria-selected="${i === imlec}"><span>${p.ad}${p.il ? `<small>${p.il.ad}</small>` : q ? '<small>il</small>' : ''}</span><span>${p.skor === null ? 'skor yok' : sayi(p.skor)}</span></li>`).join('') : '<li class="yok">Bu adla bir il ya da ilçe yok</li>'; kutu.setAttribute('aria-activedescendant', bulunan.length ? 's' + imlec : '');
}
const listeAc = () => { yontem(false); listele(); liste.hidden = false; liste.scrollTop = 0; document.body.classList.add('arama'); kutu.setAttribute('aria-expanded', true); kirli = 3; }, listeKapat = () => { liste.hidden = true; document.body.classList.remove('arama'); kutu.setAttribute('aria-expanded', false); kirli = 3; };
const listeSec = i => { const p = bulunan[i]; if (!p) return; kutu.value = ''; kutu.blur(); listeKapat(); p.il ? bolgeSec(p.il, p) : bolgeSec(p); };
kutu.onfocus = listeAc; kutu.oninput = () => { imlec = 0; listeAc(); }; kutu.onblur = () => setTimeout(() => { if (document.activeElement !== kutu) { listeKapat(); kutu.value = ''; } }, 160);
kutu.onkeydown = e => { e.stopPropagation(); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (liste.hidden) listeAc(); imlec += e.key === 'ArrowDown' ? 1 : -1; const y = liste.scrollTop; listele(); liste.scrollTop = y; $('s' + imlec)?.scrollIntoView({ block: 'nearest' }); e.preventDefault(); } else if (e.key === 'Enter') { e.preventDefault(); listeSec(imlec); } else if (e.key === 'Escape') { kutu.value = ''; kutu.blur(); listeKapat(); } else if (e.key === 'Tab') { kutu.value = ''; listeKapat(); } };
liste.onpointerdown = e => { if (e.pointerType === 'mouse') e.preventDefault(); }; liste.onclick = e => { const l = e.target.closest('li[id]'); if (l) listeSec(+l.id.slice(1)); };
{ const g = window.visualViewport, f = () => { sahneEl.style.setProperty('--gor', Math.round(g ? g.height : innerHeight) + 'px'); if (scrollX || scrollY) scrollTo(0, 0); }; sahneEl.addEventListener('scroll', () => { sahneEl.scrollTop = sahneEl.scrollLeft = 0; }); g?.addEventListener('resize', f); g?.addEventListener('scroll', f); f(); }   // klavye açılınca liste kalan yüksekliğe sığar

function yontem(a) { $('yontem').hidden = !a; document.body.classList.toggle('yontemde', a); $('yontemac').setAttribute('aria-expanded', a); $('yontemac').textContent = a ? 'Haritaya dön' : 'Yöntem'; }
$('yontemac').onclick = () => { yontem($('yontem').hidden); if (!$('yontem').hidden) { $('yontem').scrollTop = 0; $('yontem').focus({ preventScroll: true }); } }; $('ykapat').onclick = () => { yontem(false); $('yontemac').focus({ preventScroll: true }); };
$('arti').onclick = () => { serbest = true; yaklas(.6); }; $('eksi').onclick = () => { serbest = true; yaklas(1.65); }; const basaDon = () => { serbest = false; sec.il ? bolgeSec(null) : uc(ev()); }; $('ev').onclick = () => { basaDon(); $('arti').focus({ preventScroll: true }); };
function evDugmesi() { const e = ev(), s = sinemada || (!serbest && !sec.il) || (Math.abs(Math.log(K.d / e.d)) < .1 && Math.hypot(K.x - e.x, K.z - e.z) < e.d * .06 && Math.abs(acifark(K.az, e.az)) < 8); if ($('ev').hidden !== s) $('ev').hidden = s; }
{ // ilk açılış ipucu: ilk etkileşimde kaybolur
  let gordu = false; try { gordu = !!localStorage.getItem('ipucu'); } catch { /* depolama kapalı */ }
  if (!gordu && !PAR.has('il') && !PAR.has('sinema') && !PAR.has('bak')) {
    $('ipucu').textContent = dokunmatik ? 'Bir ile dokun, iki parmakla yakınlaş' : 'Bir ile tıkla, ilçeleri açılsın. Tekerlekle yakınlaş, sürükleyerek gez.'; $('ipucu').hidden = false;
    const bit = ipucuBit = () => { ipucuBit = () => {}; $('ipucu').hidden = true; kirli = 3; for (const o of ['pointerdown', 'wheel', 'keydown']) removeEventListener(o, bit, true); try { localStorage.setItem('ipucu', '1'); } catch { /* depolama kapalı */ } }; for (const o of ['pointerdown', 'wheel', 'keydown']) addEventListener(o, bit, true);
  }
}
{
  const g = V.dog, y = v => '%' + Math.round(v * 100), t = g.n20, s = t.sinama['2025'], q = t.sinama['2026'];
  $('ymetin').innerHTML = `<p>Bu proje bir yapay zekâ modelini denemek için başladı. Açık uydu verisini 3D haritada gösterir. Ben yangın uzmanı değilim. Skor basit ve görelidir; erken uyarı ya da saha kararı için kullanılamaz. Yangın görürsen 112'yi ara.</p>
  <p>Kod ve veri açık: <a href="https://github.com/omerfarukdemiral/turkiye-yangin-haritasi" target="_blank" rel="noopener">GitHub</a>. İlçeler düz liste olarak da var: <a href="liste.html">ilçe listesi</a>. Yanlış gördüğün yeri <a href="https://github.com/omerfarukdemiral/turkiye-yangin-haritasi/issues" target="_blank" rel="noopener">GitHub'da yazabilirsin</a>.</p>
  <h3>Skor nasıl kuruldu</h3><p>Dört bileşen toplanır: geçmiş yangın yoğunluğu ${y(g.agirlik.gecmis)}, yaz sıcaklığı ve kuraklığı ${y(g.agirlik.iklim)}, orman ve çalı örtüsü ${y(g.agirlik.ortu)}, eğim ${y(g.agirlik.egim)}. Yanıcı örtü yoksa skor sıfıra iner. Bölge panelindeki sayılar her bileşenin oradaki düzeyidir, 0 ile 100 arasında. Skordaki geçmiş yangın bileşeni, Suomi NPP uydusunun 2021-2024 kayıtlarından gelir.</p>
  <h3>Yangın noktaları</h3><p>Haritadaki noktaların tamamı tek uydudandır (NOAA-20), bu yüzden yılların sayısı birbiriyle kıyaslanabilir. ${sayi(t.ham)} ısı kaydından sanayi, tarla ve düşük güvenli kayıtlar ayıklandı, ${sayi(t.nokta)} orman yangını noktası kaldı. Son gün 22 Aralık 2026; bu yılın Ekim sonrası kayıtları ön veridir.</p>
  <h3>İl ve ilçe skoru</h3><p>İkisi de aynı ölçülür: sınırın içine düşen skor hücrelerinin alan ağırlıklı ortalaması. Bir hücre yaklaşık 1,4 x 1,8 kilometredir. İçine 20'den az hücre düşen ilçelere, çoğu İstanbul'da, skor ve sıra verilmez.</p>
  <h3>Ne kadar tutuyor</h3><p>Skor 2021-2024 verisiyle kuruldu, sonraki iki yılın yangınlarıyla sınandı. Türkiye'nin en riskli %10'luk alanı 2025 noktalarının ${y(s.turkiye.pay10 / 100)}, 2026 noktalarının ${y(q.turkiye.pay10 / 100)} kadarını içeriyor. Bu sayı iyimserdir, çünkü ormansız yerleri elemek kolaydır. Yalnız ormanlık alanda aynı oranlar ${y(s.yanici.pay10 / 100)} ve ${y(q.yanici.pay10 / 100)}. Ormanlık alanda AUC değeri 2025'te ${sayi(s.yanici.auc, 2)}, 2026'da ${sayi(q.yanici.auc, 2)}: orman içinde ayırt etme gücü orta düzeydedir. 2026 sonucunu birkaç büyük yangın belirliyor, tek başına ölçü alınmamalı.</p>
  <p>Ormanlık alanın en riskli %10 ve %20'lik dilimlerinde, yalnız geçmiş yangınlara bakan bir harita 2025 noktalarını bu skordan biraz daha çok yakaladı. Uydu küçük ve kısa yangınların çoğunu kaçırabilir.</p>
  <p>Altı yıl kısa bir dönemdir. Rüzgâr, yakıt nemi, ağaç türü, yollar ve insan etkinliği hesapta yoktur. Bir nokta bir yangın demek değildir; büyük bir yangın yüzlerce nokta bırakır.</p>
  <h3>Görüntü</h3><p>Zemin Sentinel-2 uydu görüntüsüdür. Tek bir günün fotoğrafı değil, birleştirilmiş görüntüdür; tarihi yangınlarınkiyle aynı değildir, yangın öncesini ya da sonrasını göstermez. Kabartma gerçek yükseklik verisidir. Yaklaştıkça daha ince görüntü iner: uydu pikseli genelde yaklaşık 33 metreye, Ege, Akdeniz ve Güney Marmara'daki 25 derecelik hücrede yaklaşık 17 metreye, yükseklik noktalarının arası yaklaşık 30 metreye düşer. Yükseklik uzakta 2,4, orta yakınlıkta 1,6, en yakında 1,2 kat abartılıdır. Akşam güneşi alçaktan vurur; dağ gölgeleri gerçek araziden hesaplanır, vadilerdeki pus görsel bir tercihtir. Komşu ülkeler veri kapsamı dışında olduğu için karanlıktır.</p>
  <h3>Yakında ne gerçek, ne temsilî</h3><p>Ormanın, açıklığın ve suyun yeri uydudan gelir. Uydu pikselinden dar dereler su olarak çizilmez. Tek tek ağaçlar gelmez: yerleri, boyları ve türleri uydudaki orman yoğunluğuna, yüksekliğe ve bölgeye göre üretilir. Bu yüzden ağaç türleri yakıt verisi olarak kullanılamaz. Yaklaşınca zeminde beliren taş, toprak ve ot dokusu da yapaydır. Uydu zeytinlik, narenciye ve fındık gibi bahçeleri ormandan güvenle ayıramaz, bunlar da orman gibi görünebilir. Binalar ayrıca çizilmez; şehir, uydu piksellerinin renk dokusu olarak kalır. En yakında skor rengi solar, çünkü bir skor hücresi ekrandan büyüktür; orada renk çubuğunun yerine bakılan ilçenin skoru yazar.</p>
  <h3>Yangın sırası ve yanık alan</h3><p>Yıl seçince noktalar uydunun onları gördüğü sırayla yanar; gün ve saat Türkiye saatidir. Uydu günde birkaç kez geçtiği için bu, yangının başladığı an değildir. Yakında her nokta, uydu pikselinin içinde kalacak biçimde en çok yaklaşık 155 metre kaydırılır. Kararmış zemin, yanmış ağaç ve duman temsilîdir: seçilen yılın noktalarının çevresini gösterir, yanan alanın ölçülmüş sınırını ya da bugünkü durumu göstermez.</p>
  <h3>Yollar</h3><p>Yollar yalnız gösterilir, skora girmez. İki kaynaktan gelir. İlki OpenStreetMap. Mavi çizgiler, Microsoft'un uydu ve hava görüntüsünden otomatik çıkardığı ve OpenStreetMap'te olmayan yollardır (Nisan 2025). OpenStreetMap'ten araçla gidilebilen yollar alındı: ana yol, köy yolu, sokak, orman ve tarla yolu. Tünel, patika ve yaya yolu yoktur. "Yollar" görünümünde skoru 40 ve üstü orman ve çalılık, en yakın yola düz çizgi uzaklığına göre renklenir. Uzaklık yaklaşık 60 metrelik ızgarada ölçülür; dere, uçurum ve eğim hesaba katılmaz.</p><p>Otomatik çizgilerden riskli ormana düşen 30 rastgele noktaya başka bir uydu görüntüsünde baktım: 25'inde yol açıkça görünüyordu, 4'ü belirsizdi, 1'i dere yatağına benziyordu. "Yola 1 km'den uzak" çıkan 24 rastgele noktanın 4'ünde ise çevrede iki kaynağın da kaçırdığı bir yol vardı. Yani haritada yol görünmeyen yerde yol olabilir. Çizilen yolun açık, geçilebilir ya da itfaiye aracına uygun olduğu da bilinmez.</p>
  <h3>İlgili çalışmalar</h3><p>Bu konuda çalışan kişilerin işleri: <a href="https://koridorlab.com" target="_blank" rel="noopener">KoridorLab</a> (yangının 12 saat içinde yayılması, Fehmi Atican), <a href="https://ormantakip.com" target="_blank" rel="noopener">Orman Takip</a> (güncel uydu tespitleri ve yanık alan), <a href="https://dergipark.org.tr/en/pub/jag/article/1695746" target="_blank" rel="noopener">Manavgat'ta yakıt yükü</a> (Çetin, 2025), <a href="https://doi.org/10.1016/j.pyro.2026.100042" target="_blank" rel="noopener">İzmir ve Manisa'da yangın kırılganlığı</a> (Çetin, Türkeş, Bozyürük, Ghosh, 2026), <a href="https://doi.org/10.5194/essd-2026-701" target="_blank" rel="noopener">OGM kayıtlarından yangın envanteri</a> (Ekberzade, 2026, ön baskı).</p>
  <h3>Kaynaklar</h3><p>NASA FIRMS, ESA WorldCover 2021 ve Sentinel-2 bileşik görüntüsü (değiştirilmiş Copernicus Sentinel verisi içerir), WorldClim, AWS Terrain Tiles, geoBoundaries. Yollar © OpenStreetMap katkıcıları ve Microsoft RoadDetections, ilçe sınırları geoBoundaries üzerinden © OpenStreetMap katkıcıları, <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">ODbL</a>.</p>`;
}

/* ------------------------------------------------------------------ hareket */
const basili = new Map(); let ilk = null, hiz = null, sonTik = -1e9;
const yer = e => { const r = tuval.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const ikili = () => { const [a, b] = [...basili.values()]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, r: Math.hypot(a[0] - b[0], a[1] - b[1]), t: Math.atan2(b[1] - a[1], b[0] - a[0]) / RAD }; };
function tasi(x0, y0, x1, y1, y) { const a = duzlem(H, x0, y0, y), b = duzlem(H, x1, y1, y); if (!a || !b) return [0, 0]; const s = H.d * .3, dx = kis(a[0] - b[0], -s, s), dz = kis(a[1] - b[1], -s, s); H.x += dx; H.z += dz; K.x += dx; K.z += dz; sinirla(H); sinirla(K); kirli = 3; return [dx, dz]; }
tuval.addEventListener('pointerdown', e => {
  if (sinemada) return; try { tuval.setPointerCapture(e.pointerId); } catch { /* yapay olay */ } const p = yer(e); basili.set(e.pointerId, p); ucus = null; hiz = null; Object.assign(H, K);
  if (basili.size === 1) { const t = yakala(...p); ilk = { p, t: performance.now(), y: t ? t[2] : 0, don: e.button === 2 || e.ctrlKey || e.shiftKey, oynadi: false, hed: hedefAt(...p) }; if (e.pointerType !== 'mouse' && $('yontem').hidden) uzeriAyar(hedefAt(...p), ...p); } else if (basili.size === 2) { ilk.iki = ikili(); ilk.oynadi = serbest = true; uzeriAyar(null); const t = yakala(ilk.iki.x, ilk.iki.y); ilk.y = t ? t[2] : 0; }
});
tuval.addEventListener('pointermove', e => {
  const o = basili.get(e.pointerId), p = yer(e);
  if (!o) { if (e.pointerType === 'mouse' && !e.buttons && !sinemada && !ucus) { const t = hedefAt(...p); tuval.style.cursor = t ? 'pointer' : ''; uzeriAyar(t, ...p); if (yolAcik) { const q = yakala(...p); yolIm = q && [q[0] / KX + 10, q[1] / KZ + 4]; yolOlc(); } } return; }
  basili.set(e.pointerId, p);
  if (basili.size === 1 && !ilk.iki) {
    if (!ilk.oynadi && Math.hypot(p[0] - ilk.p[0], p[1] - ilk.p[1]) < (e.pointerType === 'mouse' ? 5 : 10)) return; if (!ilk.oynadi) uzeriAyar(null); ilk.oynadi = serbest = true;
    if (ilk.don) { for (const s of [H, K]) { s.az -= (p[0] - o[0]) * .25; s.eg -= (p[1] - o[1]) * .2; sinirla(s); } kirli = 3; }
    else { const [dx, dz] = tasi(...o, ...p, ilk.y), t = performance.now(), dt = Math.max(t - (ilk.st || t - 16), 4) / 1000; ilk.st = t; const v = ilk.v || [0, 0]; ilk.v = [v[0] * .6 + dx / dt * .4, v[1] * .6 + dz / dt * .4]; }
  } else if (basili.size === 2) { const a = ilk.iki, b = ikili(); tasi(a.x, a.y, b.x, b.y, ilk.y); yaklas(a.r / Math.max(b.r, 1), b.x, b.y); const dt = acifark(a.t, b.t); if (Math.abs(dt) < 20) H.az -= dt; Object.assign(K, H); ilk.iki = b; }
});
const birakti = e => {
  if (!basili.delete(e.pointerId) || !ilk) return; const t = performance.now();
  if (!basili.size) {
    if (!ilk.oynadi && t - ilk.t < 500 && e.type === 'pointerup' && !ilk.don) { if (t - sonTik < 300) { clearTimeout(ilk.bek); clearTimeout(tikBek); serbest = true; uzeriAyar(null); yaklas(.5, ...ilk.p); sonTik = -1e9; } else { sonTik = t; const h = ilk.hed; tikBek = setTimeout(() => tikla(h), 310); } }
    else if (ilk.v && !ilk.iki && t - ilk.st < 70 && !azHareket) hiz = ilk.v; ilk = null;
  }
};
let tikBek = 0; tuval.addEventListener('pointerup', birakti); tuval.addEventListener('pointercancel', birakti); tuval.addEventListener('contextmenu', e => e.preventDefault());
tuval.addEventListener('pointerleave', () => { yolIm = null; if (!basili.size) uzeriAyar(null); });
sahneEl.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false }); addEventListener('gesturestart', e => e.preventDefault());   // iki parmak sayfayı büyütmesin
function tikla(h) {                                                   // hedef, dokunulan anda bulunur: ipucu kapanınca harita 12 px kayar
  if (!$('yontem').hidden) return yontem(false); uzeriAyar(null);
  if (h && h.il === sec.il && h.ilce === sec.ilce && K.d < 45) return;                                    // yakından bakılan bölge zaten seçili: kamera yerinde kalır
  if (h) bolgeSec(h.il, h.ilce, { git: K.d > 14 }); else if (K.d > 14) yukari();                          // deniz ve boşluk: bir üst bölge. Orman yakınlığında dokunuş yalnız seçer, kamerayı uzağa götürmez
}
tuval.addEventListener('wheel', e => { e.preventDefault(); if (sinemada) return; serbest = true; uzeriAyar(null); const b = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 300 : 1; yaklas(Math.exp(kis(e.deltaY * b, -240, 240) * (e.ctrlKey ? .010 : .0021)), ...yer(e)); }, { passive: false });
addEventListener('keydown', e => {
  if (sinemada || e.metaKey || e.altKey || e.ctrlKey) return; if (e.key === 'Escape') { if (!$('yontem').hidden) { yontem(false); $('yontemac').focus({ preventScroll: true }); } else yukari(); return; }
  if (!$('yontem').hidden || e.target.closest?.('input,#ic,#liste')) return; const a = H.d * .13, s = Math.sin(H.az * RAD), c = Math.cos(H.az * RAD), it = (sg, il) => { H.x += (c * sg + s * il) * a; H.z += (s * sg - c * il) * a; };
  const f = { ArrowLeft: () => e.shiftKey ? H.az -= 12 : it(-1, 0), ArrowRight: () => e.shiftKey ? H.az += 12 : it(1, 0), ArrowUp: () => e.shiftKey ? H.eg += 6 : it(0, 1), ArrowDown: () => e.shiftKey ? H.eg -= 6 : it(0, -1), '+': () => yaklas(.72), '=': () => yaklas(.72), '-': () => yaklas(1.39), '0': basaDon, Home: basaDon }[e.key];
  if (f) { e.preventDefault(); if (e.key !== '0' && e.key !== 'Home') { ucus = null; hiz = null; serbest = true; } f(); sinirla(H); kirli = 3; }
});

/* ------------------------------------------------------------------ çizim */
function boyut() { const w = sahneEl.clientWidth, h = sahneEl.clientHeight; if (!w || !h || (boyut.w === w && boyut.h === h)) return; boyut.w = w; boyut.h = h; sayYaz(); const evde = Math.abs(K.d - (boyut.d || K.d)) < 1; R.setSize(w, h, false); kamera.aspect = w / h; U.uEkr.value.set(w * PR, h * PR); if (!sinemada) { evSon = null; if (sec.il) alanKur(alan.konum, false); [kayX, kayY] = kayHedef(); } const e = sinemada ? evSinema() : ev(); enUzak = Math.max(e.d, evSinema().d) * 1.25; if (sec.il && !serbest && !sinemada) uc(bolgeBakis(), 0); else if (evde && !sec.il && !ucus) { Object.assign(K, e); Object.assign(H, e); } boyut.d = e.d; kirli = 3; if (sinemada && sonKare !== null) window.sinema.kare(sonKare).catch(e => console.error(e)); }
function kur(s) {                                                 // durumdan bütün kamera büyüklükleri
  izdusum(kamera); durumSon = s; U.uAb.value = abart(s.d); U.uMer.value.set(s.x, 0, s.z); yerlestir(kamera, s); const y = kamera.position.y - yukM(kamera.position.x, kamera.position.z) * U.uAb.value / 1000; kamera.near = Math.max(.01, Math.min(y, s.d) * .12); kamera.far = s.d * 5 + 1200; kamera.updateProjectionMatrix(); kamera.updateMatrixWorld();
  U.uKam.value.copy(kamera.position); U.uTers.value.copy(kamera.matrixWorld).multiply(kamera.projectionMatrixInverse); U.uPx.value = sahneEl.clientHeight * PR / (2 * Math.tan(15 * RAD));
  U.uYakin.value = 1 - yum(110, 420, s.d); U.uYat.value = Math.max(.42, Math.cos(s.eg * RAD)); HV.havaKur(U, s.d);
  U.uPoz.value = kar(.74, 1, yum(60, 420, s.d)) * kar(POZ_YAKIN, 1, yum(3, 22, s.d)); U.uPoz.value *= kar(1.16, 1, yum(.4, 2.5, s.d)); U.uYk.value = 1 - yum(3, 16, s.d); U.uDip.value = 1 - yum(.9, 2.6, s.d); U.uMerK.value.set(((s.x % 2) + 2) % 2, ((s.z % 2) + 2) % 2); U.uRiskY.value = kar(RISK_YAKIN, 1, yum(7, 10.5, s.d));
  U.uGV.value.copy(kamera.matrixWorldInverse).multiply(M4.makeTranslation(s.x, 0, s.z));
}
const POZ_YAKIN = 1.4, RISK_YAKIN = .22;                          // ağaç mesafesinde pozlama ve skor renginin payı
function ciz(anlik = false) { Y.ciz(); if (ormanCiz(anlik)) kirli = 3; R.clear(); R.render(sahne, kamera); }
let onceki = performance.now();
// Hareket sürerken ekran kartı yetişmezse çözünürlük kademeyle iner, harita durunca tam değerine döner.
const akis = { ort: 12, say: 0, pay: 1, dur: 0, son: 0, yuk: 0 };
function prKur(v) { if (Math.abs(v - PR) < .01) return; PR = v; R.setPixelRatio(v); U.uPR.value = v; U.uEkr.value.set(sahneEl.clientWidth * v, sahneEl.clientHeight * v); kirli = Math.max(kirli, 1); }
function akisOlc(t, ara) {
  if (sinemada || PAR.has('pr')) return;
  if (kirli > 0) { if (akis.dur) { akis.dur = 0; akis.say = 0; akis.ort = 12; if (t - akis.son > 3e4) akis.pay = 1; prKur(PRT * akis.pay); return; }
    akis.ort += (Math.min(ara, 34) - akis.ort) * .12; if (++akis.say > 14 && akis.ort > 20 && PRT * akis.pay > (PRT > 1.5 ? PRT * .7 : 1.01)) { akis.pay = PRT > 1.5 ? .66 : Math.max(akis.pay * .82, 1 / PRT, .6); akis.son = t; akis.say = 0; akis.ort = 12; prKur(PRT * akis.pay); }
    else if (akis.say > 20 && akis.ort > 25 && K.d < 2.6 && orman && akis.yuk < 2) { akis.yuk++; akis.say = 0; akis.ort = 12; orman.azalt(.45); } }      // çözünürlük yetmediyse yakın ağaçların ayrıntısı azalır
  else if (!akis.dur) akis.dur = t; else if (PR !== PRT && t - akis.dur > 220) prKur(PRT);
}
function dongu(t) { requestAnimationFrame(dongu); if (!elle) { akisOlc(t, t - onceki); adimla(t); } }
const yolG = { c: 0, u: 0 };                                        // çizilen çizgi ve uzaklık rengi
function yolCiz() {                                                // Risk görünümünde yol, yaklaşınca belirir; Yollar görünümünde her uzaklıkta
  const c = sinemada ? 0 : yolG.c * Math.max(yolG.u, 1 - yum(45, 80, K.d)) * (acik.size ? Math.max(yolG.u, .7) : 1); if (c > .004 && !YL.dizin()) yolIste(); YL.kare(c, sinemada ? 0 : yolG.u, K, tabanY(K), kamera, sahneEl.clientWidth, sahneEl.clientHeight, kesitte);
}
function adimla(t) {
  saat = t; const dt = kis((t - onceki) / 1000, .001, .1); onceki = t; if (sinemada) return;
  if (ucus) { const k = kis((t - ucus.t0) / ucus.ms, 0, 1); Object.assign(K, ara(ucus.a, ucus.b, ease(k), ucus.k)); Object.assign(H, K); if (k >= 1) ucus = null; kirli = 3; }
  if (hiz) { const f = Math.exp(-dt * 4.2); H.x += hiz[0] * dt; H.z += hiz[1] * dt; sinirla(H); K.x = H.x; K.z = H.z; hiz = Math.hypot(hiz[0] * f, hiz[1] * f) < H.d * .01 ? null : [hiz[0] * f, hiz[1] * f]; kirli = 3; }
  const q = 1 - Math.exp(-dt * 8.5), fd = Math.log(H.d / K.d); if (Math.abs(fd) > 1e-4 || Math.hypot(H.x - K.x, H.z - K.z) > K.d * 1e-4 || Math.abs(H.az - K.az) + Math.abs(H.eg - K.eg) > .01) { const d0 = K.d; K.d *= Math.exp(fd * q); const o = Math.abs(H.d - d0) > d0 * 1e-3 ? kis((K.d - d0) / (H.d - d0), 0, 1) : q; K.x += (H.x - K.x) * o; K.z += (H.z - K.z) * o; K.az += (H.az - K.az) * q; K.eg += (H.eg - K.eg) * q; kirli = 3; } else Object.assign(K, H);
  const g = (a, b, h = 4.5) => { if (Math.abs(a - b) < .002) return b; kirli = 3; return a + (b - a) * (1 - Math.exp(-dt * h)); };
  U.uRiskA.value = g(U.uRiskA.value, HEDEF.risk); U.uGece.value = g(U.uGece.value, HEDEF.gece); yolG.c = g(yolG.c, HEDEF.yol); yolG.u = g(yolG.u, HEDEF.uzak); U.uSecA.value = g(U.uSecA.value, HEDEF.sec); U.uYil.value = U.uYil.value.map((v, i) => g(v, HEDEF.yil[i]));
  const [kx, ky] = kayHedef(); kayX = g(kayX, kx, 5); kayY = g(kayY, ky, 5);
  const cz = U.uCz.value; cz.set(g(cz.x, yakinda() ? 1 : 0), g(cz.y, sec.il ? 1 : 0), U.uSecA.value, g(cz.w, HEDEF.uz, 14)); U.uSecB.value = g(U.uSecB.value, HEDEF.ilce, 7); if (belir(dt)) kirli = 3; if (Y.adimla(dt)) { kirli = 3; orman?.golgeYenile(); }
  if (kirli > 0) { kirli--; kur(K); secHucre(); sinirCiz(K); yolCiz(); ciz(); etiketYaz(); temsilYaz(); evDugmesi(); }
}

/* ------------------------------------------------------------------ sinema: kare(t) yalnız t'ye bağlıdır */
const bak = (lo, la, d, az, eg) => ({ x: X(lo), z: Z(la), d, az, eg });
const SURE = 28, ORMAN_YER = [28.1312, 36.8002];
/* duraklar: [saniye, bakış]. Aradaki yol, yakınlaşma ve kaymayı birlikte en kısa tutan eğridir (van Wijk ve Nuij, 2003); köşeler zamanda yumuşatılır. */
const yolKare = () => { const e = evSinema(); if (kamera.aspect > 1) e.z += 95; const k = Math.max(1, 1.78 / kamera.aspect), b = (lo, la, d, az, eg) => bak(lo, la, d * (d < 2 ? Math.min(k, 1.5) : k), az, eg); return [
  [0, b(28.16, 36.80, 47, -14, 55)], [5.8, b(28.145, 36.785, 36, 10, 58)],
  [9.2, { ...e, d: e.d * 1.0, az: -1 }], [11, { ...e, d: e.d * .985, az: 0 }],
  [13, b(28.22, 37.06, 330, 2, 42)], [14.4, b(28.24, 37.02, 296, 1, 44)],
  [16.4, b(28.16, 36.80, 60, -8, 54)],
  [19.4, b(ORMAN_YER[0], ORMAN_YER[1], .62, 64, 66)], [22, b(ORMAN_YER[0] + .0018, ORMAN_YER[1] + .0006, .24, 78, 66)],
  [25.6, { ...e, d: e.d * .985, az: 0 }], [SURE, { ...e, az: 0 }]]; };
function sinemaBacak(a, b, R1 = 1.25) {                                      // iki durak arası; f 0-1, algılanan hız sabit. R1 küçükse yay alçaktan geçer
  const w0 = a.d * .95, w1 = b.d * .95, u1 = Math.hypot(b.x - a.x, b.z - a.z), kars = f => ({ az: a.az + acifark(a.az, b.az) * f, eg: kar(a.eg, b.eg, f) });
  if (u1 < Math.min(w0, w1) * 1e-3) return f => ({ x: kar(a.x, b.x, f), z: kar(a.z, b.z, f), d: Math.exp(kar(Math.log(a.d), Math.log(b.d), f)), ...kars(f) });
  const R2 = R1 * R1, r0 = Math.asinh(-(w1 * w1 - w0 * w0 + R2 * R2 * u1 * u1) / (2 * w0 * R2 * u1)), r1 = Math.asinh(-(w1 * w1 - w0 * w0 - R2 * R2 * u1 * u1) / (2 * w1 * R2 * u1)), S = r1 - r0, c0 = Math.cosh(r0), s0 = Math.sinh(r0);
  return f => { const q = r0 + S * f, o = w0 / R2 * (c0 * Math.tanh(q) - s0) / u1; return { x: kar(a.x, b.x, o), z: kar(a.z, b.z, o), d: w0 * c0 / Math.cosh(q) / .95, ...kars(f) }; };
}
let sinemaYol = null;
function sinemaDurum(t) {
  if (sinemaYol?.a !== kamera.aspect) { const n = yolKare(); sinemaYol = { a: kamera.aspect, n, l: n.slice(1).map((k, i) => sinemaBacak(n[i][1], k[1], k[2])) }; }
  const { n, l } = sinemaYol, ham = v => { v = kis(v, 0, SURE); let i = 0; while (i < l.length - 1 && v > n[i + 1][0]) i++; return l[i]((v - n[i][0]) / (n[i + 1][0] - n[i][0])); };
  t = kis(t, 0, SURE); const YARI = .8, N = 48; let W = 0, V_ = 0, x = 0, z = 0, d = 0, az = 0, eg = 0;   // yumuşatma: yerin ağırlığı 1/d², böylece yakındayken ileride gidilecek yer kadrajı çekmez
  for (let i = 1; i < N; i++) { const q = i / N * 2 - 1, w = 1 + Math.cos(Math.PI * q), s = ham(t + q * YARI), v = w / (s.d * s.d); W += w; V_ += v; x += s.x * v; z += s.z * v; d += Math.log(s.d) * w; az += s.az * w; eg += s.eg * w; }
  return { x: x / V_, z: z / V_, d: Math.exp(d / W), az: az / W, eg: eg / W };
}
/* yazılar: [baş, son, büyük, küçük]; -1 ve 31, ilk ve son karede yazının tam görünmesi içindir */
const FILM_BAS = -.7; let film = null;
function sinemaMetin(t) {
  const { mugla, marmaris, n, bas } = film, ilc = ILCE.reduce((a, c) => a + (c.skor !== null), 0), L = [
    [-1, 2.3, 'Marmaris, 2021', 'Uydunun gördüğü yangın noktaları, gün gün'],
    [2.6, 6.4],
    [7.7, 11, '81 il, 973 ilçe', 'Kırmızı yerlerde göreli yangın riski daha yüksek'],
    [11.7, 14.3, mugla.ad, `81 il içinde ${mugla.sira}. sırada, skor ${sayi(mugla.skor)}`],
    [14.7, 17, marmaris.ad, `${ilc} ilçe içinde ${marmaris.trSira}. sırada, skor ${sayi(marmaris.skor)}`],
    [18.2, 22, 'Marmaris', 'Ağaçlar, zemin dokusu ve yanık alan temsilîdir'],
    [22.8, 25.7, '2025 ve 2026 verisiyle karşılaştırma', `Yangın noktalarının 2025'te %${Math.round(V.dog.n20.sinama['2025'].turkiye.pay10)}'ü, 2026'da %${Math.round(V.dog.n20.sinama['2026'].turkiye.pay10)}'ı en riskli %10'luk alanda`],
    [26, 31, 'yangin.ofd.works', '81 il ve 973 ilçe, 2021-2026']];
  const a = L.find(q => t >= q[0] && t <= q[1]); if (!a) return ['', '', 0, 0]; const g = yum(a[0], a[0] + .55, t), c = 1 - yum(a[1] - .4, a[1], t);
  if (!a[2]) { const v = bas + t - FILM_BAS, q = Y.tarih(Math.min(v, film.son)); let k = 0; for (const s of n) if (s <= v) k++; a[2] = `${q.tamGun} ${q.ay} ${q.yil}`; a[3] = `Marmaris. Uydunun 2021'de gördüğü yangın noktası: ${sayi(k)}`; }
  return [a[2], a[3], Math.min(g, c), (1 - g) * 14];
}
function sinemaAc() {
  if (sinemada) return; sinemada = true; ucus = hiz = null; bolgeSec(null, null, { git: false, yaz: false }); yontem(false); listeKapat(); kayX = kayY = 0; $('temsil').hidden = true; document.body.classList.add('sinema'); boyut();
}
function sinemaSec(no) {                                          // 0: Muğla ve Marmaris, 1: Antalya ve Kemer. İkisi arasında sınır çizgisi sönüktür
  if (film.secim === no) return; film.secim = no; const c = no ? film.kemer : film.marmaris; sec.il = c.il; sec.ilce = c; maskele(); sec.il = sec.ilce = null;
}
async function sinemaKaro(l) { let i = 0; await Promise.all([...Array(8)].map(async () => { while (i < l.length) { const [c, k] = l[i++]; await yukle(c, k); } })); while (inen) await new Promise(r => setTimeout(r, 10)); belir(1); belir(1); }
const sinemaIste = () => secHucre(true).filter(([, c, k]) => c[k] === 0).map(q => q.slice(1));
async function sinemaHazir() {
  sinemaAc(); if (!await ilceSoz) throw new Error('ilçe verisi yok, sinema açılamaz'); await document.fonts.ready;
  if (!film) {
    while (inen) await new Promise(r => setTimeout(r, 10)); for (const c of HUCRE) for (const k of ['a', 'b', 'y_']) if (c[k] === 2) birak(c, k); for (const t of [...KARO.values()]) birakInce(t); orman?.bosalt();   // önceden gezilmişse o karolar turun görüntüsünü değiştirmesin
    const il = a => IL.find(p => p.ad === a), ilce = (i, a) => il(i).ilceler.find(c => c.ad === a), marmaris = ilce('Muğla', 'Marmaris'); film = { mugla: il('Muğla'), marmaris, kemer: ilce('Antalya', 'Kemer'), secim: -1 };
    Y.sec([0], { oynat: false, zorla: true, sure: 13, suz: (lo, la) => { const x = lo - 25, y = 43 - la; return kutuda(marmaris, x, y) && (ilceAt(x, y) || marmaris) === marmaris; } }); Y.aralik(['2021-07-28', '2021-08-03']); sahneEl.append($('oynat')); film.bas = Y.anAt('2021-07-28');     // filmin hızı Marmaris'te görülen noktalara göre
    const g = Y.korlar.geometry.attributes, p = g.yer.array, b = g.bil.array; film.n = []; for (let i = 0; i < b.length / 3; i++) if (b[i * 3] === 0 && kutuda(marmaris, p[i * 4], p[i * 4 + 1]) && (ilceAt(p[i * 4], p[i * 4 + 1]) || marmaris) === marmaris) film.n.push(b[i * 3 + 1]); film.son = film.n.reduce((a, b) => Math.max(a, b), 0);   // tarih, ilçedeki son noktanın gününde durur
  }
  let n = 0; for (let tur = 0; tur < 8; tur++) {                   // inen yükseklik kamerayı biraz oynatır: yeni karo istenmeyene kadar yinele
    const ist = new Map(); for (let t = 0; t <= SURE + 1e-6; t += tur ? 1 / 30 : 1 / 6) { kur(sinemaDurum(t)); for (const [c, k] of sinemaIste()) ist.set(c.ad + k, [c, k]); } if (!ist.size) { if (tur) break; continue; } n += ist.size; await sinemaKaro([...ist.values()]);
  }
  Y.kotla(); if (AGAC && DZ) { kur(bak(...ORMAN_YER, 1, 0, 60)); if (!ormanVar) await ormanKur(); else { ormanBolge = U.uMer.value.clone(); orman.ortuPisir((x, z, y, r) => turkiyeTuru(ORMAN_YER[0], ORMAN_YER[1], yukM(ormanBolge.x, ormanBolge.z), r)); } ormanYanik(); }
  return n;
}
function sinemaCiz(t) {
  const ac = (a, b, c, d_) => yum(a, b, t) * (1 - yum(c, d_, t)); sinemaSec(0);
  U.uRiskA.value = yum(7.2, 9.2, t); U.uGece.value = (1 - yum(6.6, 8.6, t)) * .82 + ac(16.4, 17.4, 21.8, 23.2) * .18; U.uYil.value = [1 - yum(7, 8.4, t) + ac(16.6, 17.6, 22.6, 24), 0, 0, 0, 0, 0]; Y.kare(film.bas + Math.max(0, t - FILM_BAS));
  const mu = ac(11.3, 12.3, 18, 19.2); U.uSecA.value = mu; U.uSecB.value = yum(14.4, 15.4, t); U.uCz.value.set(0, ac(12.6, 13.6, 16.4, 17.6), mu, 0);
  const s = sinemaDurum(t); kur(s); if (t > 21.8 && t < 25.4) U.uRiskY.value = kar(RISK_YAKIN, 1, yum(22.6, 24.8, t)); const eksik = sinemaIste(); sinirCiz(s); yolCiz(); ciz(true);
  const [b, k, o, y] = sinemaMetin(t), e = $('altyazi'); if (e.firstChild?.textContent !== b || e.lastChild?.textContent !== k) e.innerHTML = `<b>${b}</b><span>${k}</span>`; e.classList.toggle('zamanli', t < 7); e.style.opacity = o; e.style.transform = `translateY(${y.toFixed(2)}px)`; $('oynat').style.opacity = 1 - yum(6.2, 6.8, t); $('skala').style.opacity = yum(7.4, 9, t) * yum(.45, .85, U.uRiskY.value); return eksik;      // yakın planda çubuk etiketleriyle birlikte kalkar
}
let sinemaSira = Promise.resolve(), sinemaSoz = null;
const sinemaBoy = () => [sahneEl.clientWidth, sahneEl.clientHeight, PR].join();
window.sinema = {
  sure: SURE,
  /** Bütün turun karolarını indirir, ormanı kurar. Pencere boyu değişince kendiliğinden yinelenir. İnen karo sayısını döndürür. */
  hazirla() { sinemaAc(); const b = sinemaBoy(); if (sinemaSoz?.b !== b) { const o = sinemaSoz?.s; sinemaSoz = { b, s: (o ? o.catch(() => { }) : Promise.resolve()).then(sinemaHazir) }; } return sinemaSoz.s; },
  /** t anını çizer. Söz, o karenin bütün karoları inip çizildikten sonra çözülür; okuma aynı görevde yapılabilir. Çağrılar sıraya girer. */
  kare(t) {
    const is = async () => { await this.hazirla(); sonKare = t; for (let i = 0; i < 6; i++) { const l = sinemaCiz(t); if (!l.length) return; await sinemaKaro(l); Y.kotla(); } throw new Error('sinema: karo inmedi, t=' + t); };
    const s = sinemaSira.then(is); sinemaSira = s.catch(() => { }); return s;
  },
};

/* ------------------------------------------------------------------ adres: #il= &ilce= #yangin= #bak=boylam,enlem,km,yön,eğim #uydu #yontem */
const KORU = ['en', 'boy', 'dokun', 'pr', 'azhareket', 'sinama', 'olcum'], kod = s => s.replace(/[%&+#=]/g, encodeURIComponent).replace(/ /g, '+'); let sonAdres = location.hash;
function adresYaz(yeni, bakisla) {                                // seçim yeni geçmiş kaydı açar, yıl ve katman var olanı günceller. bakisla: kamera yerinde kaldıysa bakış da yazılır, ileri düğmesi aynı yere döner
  if (sinemada) return; const h = new URLSearchParams(location.hash.slice(1)), p = KORU.filter(k => h.has(k)).map(k => k + (h.get(k) ? '=' + h.get(k) : '')); if (sec.il) p.push('il=' + kod(sec.il.ad)); if (sec.ilce) p.push('ilce=' + kod(sec.ilce.ad));
  if (acik.size) p.push('yangin=' + (acik.size === YILLAR.length ? 'tum' : [...acik].sort().map(i => YILLAR[i]).join())); if (yolAcik) p.push('yollar'); else if (!riskAcik) p.push('uydu'); if (bakisla) p.push('bak=' + [35 + K.x / KX, 39 - K.z / KZ, K.d, K.az, K.eg].map((v, i) => +v.toFixed(i < 2 ? 4 : i === 2 ? 2 : 0)).join()); const y = p.length ? '#' + p.join('&') : location.pathname + location.search; history[yeni && new URL(y, location.href).href !== location.href ? 'pushState' : 'replaceState']({ harita: 1 }, '', y); sonAdres = location.hash;
}
async function adres(ilkAcilis, koru) {                            // koru: geri ve ileri düğmesi; açık yıllar ve katman kalır, adres onlara eşitlenir
  const h = new URLSearchParams(location.hash.slice(1)), ms = ilkAcilis ? 0 : undefined;
  const tam = !ilkAcilis && !koru; if (tam && !h.has('yangin') && acik.size) { acik.clear(); yilYaz(); } if (h.has('yangin')) { acik.clear(); const l = h.get('yangin').split(',').map(v => YILLAR.indexOf(+v)).filter(i => i >= 0); if (l.length === 1) acik.add(l[0]); else if (l.length || h.get('yangin') === 'tum') for (const i of YILLAR.keys()) acik.add(i);      // eski çok yıllı adresler hepsini açar
    yilYaz(); }
  if (h.has('yollar')) yolAyar(); else if (h.has('uydu')) riskAyar(false); else if (tam && (!riskAcik || yolAcik)) riskAyar(true);
  const a = sade(h.get('il') || ''), b = sade(h.get('ilce') || ''); if (b) await ilceSoz;
  const il = IL.find(p => sade(p.ad) === a), l = b ? ILCE.filter(c => sade(c.ad) === b && (!a || c.il === il)) : [], c = l.length === 1 ? l[0] : null, bk = h.has('bak') ? h.get('bak').split(',').map(Number) : [], gb = bk.length >= 3 && bk.every(Number.isFinite);
  if (il || c) bolgeSec(il || c.il, c, { ms, yaz: false, git: !gb }); else if (!ilkAcilis && !h.has('sinema')) bolgeSec(null, null, { yaz: false, git: !gb });
  if (h.has('yontem')) yontem(true); if (koru && !gb) adresYaz(false);
  if (gb) { serbest = true; uc(bak(bk[0], bk[1], bk[2], bk[3] || 0, bk[4] ?? egOto(bk[2])), ms); }
  if (h.has('ara')) { await ilceSoz; kutu.value = h.get('ara'); listeAc(); } if (h.has('alan') && sec.il) { await ilceSoz; alanKur(h.get('alan') || 'yarim', false); if (!serbest) uc(bolgeBakis(), 0); }
  if (h.has('sinema')) { await window.sinema.hazirla(); await window.sinema.kare(+h.get('sinema') || 0); }
}
const gez = e => { if (location.hash === sonAdres) return; sonAdres = location.hash; adres(false, !!(e.type === 'popstate' && e.state?.harita)); };      // yazılan ya da tıklanan adresin kaydı boştur: eksiksiz uygulanır
if (location.hash.length > 1) document.body.classList.add('ani'); await document.fonts.ready; if (PAR.get('en')) sahneEl.style.width = +PAR.get('en') + 'px'; if (PAR.get('boy')) sahneEl.style.height = +PAR.get('boy') + 'px';   // en, boy: telefon ekranı denemesi
yolYaz(); riskAyar(true); yilYaz(); boyut(); { const e = ev(); Object.assign(K, e); Object.assign(H, e); } olcEt();
const ilceSoz = ilceYukle().catch(e => { console.error('ilçe verisi yüklenemedi', e); return null; });
new ResizeObserver(boyut).observe(sahneEl); new ResizeObserver(() => { kirli = Math.max(kirli, 1); }).observe($('oynat')); new ResizeObserver(() => { sahneEl.style.setProperty('--sag', $('sag').offsetHeight + 'px'); kirli = Math.max(kirli, 1); }).observe($('sag')); addEventListener('popstate', gez); addEventListener('hashchange', gez);
tuval.addEventListener('webglcontextlost', e => { e.preventDefault(); $('yukle').textContent = 'Harita durdu, çünkü tarayıcı 3D belleğini geri aldı. Sayfayı yenile.'; document.body.classList.remove('hazir'); document.body.classList.add('hata'); });
history.replaceState({ harita: 1 }, ''); await adres(true); if (!sinemada && (sec.il || yakinda() || PAR.has('bak'))) await ilceSoz;
async function onYukle() {                                       // derin bağlantı: bakılan yerin karoları inmeden perde açılmaz (en çok 5 sn)
  U.uRiskA.value = HEDEF.risk; U.uGece.value = HEDEF.gece; yolG.c = HEDEF.yol; yolG.u = HEDEF.uzak; U.uSecA.value = HEDEF.sec; U.uSecB.value = HEDEF.ilce; U.uYil.value = [...HEDEF.yil]; [kayX, kayY] = kayHedef(); if (sec.il && !serbest) uc(bolgeBakis(), 0);
  const bit = performance.now() + 7000; for (let tur = 0; tur < 5; tur++) {      // hücre, ince karo, maske sırayla gerekir
    kur(K); const l = secHucre(true); if (!l.length || performance.now() > bit) break; await Promise.race([Promise.all(l.map(([, c, k]) => yukle(c, k))), new Promise(r => setTimeout(r, Math.max(bit - performance.now(), 0)))]);
    for (const c of HUCRE) for (const k of ['a', 'b', 'y_']) if (c[k] === 2) c['s' + k[0]] = 1; for (const t of KARO.values()) if (t.r === 2) t.s = 1; belir(0);
  }
  Y.kotla(); if (ormanGerek()) await ormanKur();
}
if (!sinemada) await onYukle(); if (AGAC && DZ && !sinemada) setTimeout(() => { if (!sinemada) ormanKur(true); }, 1200); document.body.classList.add('hazir'); requestAnimationFrame(dongu); if (!sinemada) requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => document.body.classList.remove('ani'), 300)));
if (PAR.has('sinama')) ilceSoz.then(() => import('./sinama.js')).then(m => m.default({ K, H, IL, ILCE, tuval, kamera, yakala, ilAt, ilceAt, hedefAt, yukM, abart, sinirla, kur, uc, bolgeSec, bosAlan, bolgeBakis, duzen, alan, alanKur, uzeri, HUCRE, acik, KX, KZ, YER, U, R, ev, sinemaDurum, Y, KARO, durum: () => ({ sec, ucus, serbest, inen, kirli, orman, sinemada }), ilerle: ms => { elle = true; for (const s = saat + ms; saat < s;) adimla(saat + 16); } }, PAR.get('sinama')));
if (PAR.has('olcum')) setTimeout(() => console.log('olcum ' + JSON.stringify({ ucgen: R.info.render.triangles, cizim: R.info.render.calls, sinirParca: SINIR?.kosegen, karo: HUCRE.filter(c => c.a > 0 || c.b > 0 || c.y_ > 0).length, ince: karoSay(4), ince2: karoSay(8), orman: orman?.sayac(), pr: +PR.toFixed(2), inen_MB: +(performance.getEntriesByType('resource').reduce((s, r) => s + r.encodedBodySize, 0) / 1e6).toFixed(2), dosya: performance.getEntriesByType('resource').length })), 6000);
if (PAR.has('olcum')) window.D = { T, R, U, K, H, Y, KARO, HUCRE, HAVUZ, uc, bak, kur, ciz, secHucre, sinirla, yukM, kamera, belir, abart, adresYaz, orman: () => orman, YL, sakin: () => !inen && YL.sakin() && kirli <= 0 && !ucus, elle: v => { elle = v; }, adimla, yeni: () => { kirli = 3; }, akis };   // yalnız ölçüm ve sınama
