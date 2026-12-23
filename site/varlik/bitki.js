// Bitki ve kaya modelleri: gövde, dal ve sürgün iskeleti kodla büyütülür, iğne ve yapraklar kodla çizilen sürgün dokusundan gelir.
// Tür seçimi (turkiyeTuru) bölge ve yükselti kuşağına göredir; orman haritası değildir, temsilîdir.
const kis = (v, a, b) => Math.max(a, Math.min(b, v)), kar = (a, b, t) => a + (b - a) * t, yum = (a, b, v) => { const t = kis((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const zar = t => () => { t = t + 0x6D2B79F5 | 0; let x = Math.imul(t ^ t >>> 15, 1 | t); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
const topla = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], capraz = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], birim = v => { const m = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / m, v[1] / m, v[2] / m]; };
const TAU = Math.PI * 2, ALTIN = 2.39996;

export const TUR = { KIZILCAM: 0, SEDIR: 1, KAYIN: 2, KARACAM: 3, MESE: 4, GOKNAR: 5, CALI: 6, LADIN: 7, SARICAM: 8, ARDIC: 9, FISTIK: 10, ZEYTIN: 11, KESTANE: 12, KAYA: 13, BODUR: 14 };
// model: atlastaki sıra; boy: metre; en: taç yarıçapının boya oranı (modelin kendisinde de aynı); sik: komşu taçların ne kadar iç içe girebildiği (küçük = sık)
export const TURLER = [
  { model: [0, 1, 2, 3], boy: [6, 19], en: .30, sik: .58 },
  { model: [4, 5], boy: [9, 27], en: .29, sik: .62 },
  { model: [8, 9], boy: [13, 28], en: .27, sik: .58 },
  { model: [11, 12], boy: [9, 23], en: .22, sik: .64 },
  { model: [14], boy: [6, 15], en: .38, sik: .70 },
  { model: [6], boy: [11, 30], en: .185, sik: .74 },
  { model: [19, 20], boy: [1.2, 3.6], en: .62, sik: .70 },
  { model: [7], boy: [12, 34], en: .185, sik: .74 },
  { model: [13], boy: [11, 25], en: .19, sik: .70 },
  { model: [16], boy: [3, 9], en: .30, sik: .95 },
  { model: [17], boy: [9, 19], en: .36, sik: .72 },
  { model: [18], boy: [3.5, 7], en: .46, sik: .92 },
  { model: [10], boy: [11, 25], en: .32, sik: .60 },
  { model: [21], boy: [.7, 3.4], en: .8, sik: .5 },
  { model: [15], boy: [2.5, 6.5], en: .42, sik: .72 },
];
export const MODEL_SAYI = 24, SUTUN = 6, SATIR = 4, KAYA_MODEL = 21, YANIK_MODEL = 22, OT_MODEL = 24, YAKIN_SAYI = 27;     // 24 ve sonrası yalnız en yakında çizilir

/* ================================================================== sürgün dokusu: 4 x 3 hücre, sap altta ortada, uç yukarıda. Renk ton çarpanıdır. */
export const DOKU_X = 4, DOKU_Y = 3;
const D = { KCAM: 0, CAM: 1, LADIN: 2, SEDIR: 3, KAYIN: 4, MESE: 5, ARDIC: 6, ZEYTIN: 7, OT: 8, EGRELTI: 9, MAKI: 10, OTCICEK: 11 };
export function surgunDokusu(n = 512) {
  const W = DOKU_X * n, H = DOKU_Y * n, tv = document.createElement('canvas'); tv.width = W; tv.height = H; const c = tv.getContext('2d', { willReadFrequently: true }), r = zar(4711), a = (x, y) => x + (y - x) * r(); c.lineCap = 'round';
  const renk = (t, s = 0) => { const v = 255 * t; return `rgb(${kis(v * (1 + s), 0, 255) | 0},${kis(v, 0, 255) | 0},${kis(v * (1 - s * .8), 0, 255) | 0})`; };
  const cizgi = (x, y, x1, y1, w, t, s) => { c.strokeStyle = renk(t, s); c.lineWidth = w * n / 512; c.beginPath(); c.moveTo(x * n, y * n); c.lineTo(x1 * n, y1 * n); c.stroke(); };
  const yaprak = (x, y, g, L, w, t, s, dis = 0) => {               // g: yön (0 yukarı), dis: loplu kenar
    c.save(); c.translate(x * n, y * n); c.rotate(g); c.fillStyle = renk(t, s); c.beginPath(); const l = L * n, k = w * n; c.moveTo(0, 0);
    if (dis) { for (const e of [1, -1]) { const m = 4; for (let i = 0; i < m; i++) { const u = (e > 0 ? i : m - i) / m, q = (e > 0 ? i + 1 : m - i - 1) / m, z = v => Math.sin(Math.PI * Math.min(1, .12 + v * .86)) * k; c.quadraticCurveTo(e * z((u + q) / 2) * 1.5, -l * (u + q) / 2, e * z(q) * .62, -l * q); } } }
    else { c.quadraticCurveTo(k * 1.25, -l * .42, 0, -l); c.quadraticCurveTo(-k * 1.25, -l * .42, 0, 0); }
    c.fill(); c.strokeStyle = renk(t * 1.22, s); c.lineWidth = n / 420; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -l * .92); c.stroke(); c.restore();
  };
  const hucre = (no, f) => { c.save(); c.translate((no % DOKU_X) * n, Math.floor(no / DOKU_X) * n); c.beginPath(); c.rect(3, 3, n - 6, n - 6); c.clip(); f(); c.restore(); };
  // çam: sürgün ucunda toplanan uzun iğne demetleri
  const camHucre = (dal, igne, boy, w, yay) => () => {
    const uc = [[.5, .30, 0]]; cizgi(.5, 1, .5, .30, 7, .42, .35); for (let i = 0; i < dal; i++) { const e = i % 2 ? 1 : -1, y = .86 - .52 * i / dal, L = a(.17, .29) * (1.1 - .3 * i / dal), g = e * a(.65, 1.15), x1 = .5 + Math.sin(g) * L, y1 = y - Math.cos(g) * L; cizgi(.5, y, x1, y1, 4.5, .40, .35); uc.push([x1, y1, g * .8]); }
    for (const kat of [0, 1]) for (const [x, y, g] of uc) for (let i = 0; i < igne; i++) { const u = r() ** 1.3, bx = x - Math.sin(g) * u * .12, by = y + Math.cos(g) * u * .12, q = g + a(-1, 1) * (yay + u * .5), L = boy * a(.7, 1.1), t = (kat ? .84 : .40) * a(.70, 1.22), ox = bx + Math.sin(q) * L * .55, oy = by - Math.cos(q) * L * .55; cizgi(bx, by, ox, oy, w, t * .92, a(-.05, .14)); cizgi(ox, oy, ox + Math.sin(q * .86) * L * .45, oy - Math.cos(q * .86) * L * .45, w * .8, t * 1.1, a(-.05, .14)); }
  };
  hucre(D.KCAM, camHucre(6, 15, .235, 6.2, 1.15)); hucre(D.CAM, camHucre(8, 17, .165, 7.0, 1.35));
  // ladin ve göknar: yassı, kısa iğneli, balık sırtı sürgün
  hucre(D.LADIN, () => {
    const surgun = (x, y, g, L, t) => { const x1 = x + Math.sin(g) * L, y1 = y - Math.cos(g) * L, m = Math.round(L * 74); cizgi(x, y, x1, y1, 3.5, .34, .3); for (let i = 0; i < m; i++) { const u = (i + r()) / m, e = i % 2 ? 1 : -1, q = g + e * a(.55, 1.15), l = .050 * a(.8, 1.2) * (1.1 - u * .35), bx = kar(x, x1, u), by = kar(y, y1, u); cizgi(bx, by, bx + Math.sin(q) * l, by - Math.cos(q) * l, 7.0, t * a(.62, 1.28), a(-.06, .06)); } };
    surgun(.5, 1, 0, .90, .72); for (let i = 0; i < 13; i++) { const e = i % 2 ? 1 : -1, y = .95 - .80 * i / 13, L = .38 * Math.sin(Math.PI * Math.min(1, .24 + (1 - i / 13) * .62)) * a(.82, 1.1); surgun(.5, y, e * a(.85, 1.1), L, a(.62, .88)); if (L > .25) for (const u of [.4, .66]) for (const f of [-1, 1]) { const g = e * .97; surgun(.5 + Math.sin(g) * L * u, y - Math.cos(g) * L * u, g + f * .7, L * .30, a(.62, .92)); } }
  });
  // sedir: dal üstünde rozet rozet dizilen kısa iğneler
  hucre(D.SEDIR, () => { const dal = (x, y, g, L, k) => { const x1 = x + Math.sin(g) * L, y1 = y - Math.cos(g) * L; cizgi(x, y, x1, y1, 5 - k, .36, .28); const m = Math.round(L * 20); for (let i = 1; i <= m; i++) { const u = i / m, bx = kar(x, x1, u) + a(-.012, .012), by = kar(y, y1, u) + a(-.012, .012), t = a(.55, 1); for (let q = 0; q < 13; q++) { const w = a(0, TAU), l = a(.030, .056); cizgi(bx, by, bx + Math.sin(w) * l, by - Math.cos(w) * l, 7.0, t * a(.62, 1.22), a(-.10, .02)); } } }; dal(.5, 1, 0, .9, 0); for (let i = 0; i < 9; i++) { const e = i % 2 ? 1 : -1; dal(.5, .92 - .74 * i / 9, e * a(.8, 1.25), a(.26, .42) * (1.05 - i / 26), 1); } });
  // geniş yapraklı sürgünler
  const genis = (dal, sayi, L, w, dis, s, koyu = .40) => () => { const uc = []; const kol = (x, y, g, l, k) => { const x1 = x + Math.sin(g) * l, y1 = y - Math.cos(g) * l; cizgi(x, y, x1, y1, 5.5 - k * 2, .36, .3); uc.push([x, y, x1, y1, g]); if (k < 1) for (let i = 0; i < dal; i++) { const u = .22 + .72 * i / dal, e = i % 2 ? 1 : -1; kol(kar(x, x1, u), kar(y, y1, u), g + e * a(.55, 1.15), l * a(.36, .56) * (1.1 - u * .4), k + 1); } }; kol(.5, 1, 0, .80, 0); for (const kat of [0, 1, 2]) for (const [x, y, x1, y1, g] of uc) { const m = Math.round(sayi * Math.hypot(x1 - x, y1 - y)); for (let i = 0; i < m; i++) { const u = .15 + .87 * r(), e = r() < .5 ? 1 : -1; yaprak(kar(x, x1, u) + a(-.02, .02), kar(y, y1, u) + a(-.02, .02), g + e * a(.25, 1.5), L * a(.7, 1.15), w * a(.75, 1.15), kar(koyu, 1, kat / 2) * a(.74, 1.12), a(-s, s), dis); } } };
  hucre(D.KAYIN, genis(6, 8.5, .150, .050, 0, .07)); hucre(D.MESE, genis(5, 8, .180, .056, 1, .08)); hucre(D.ZEYTIN, genis(6, 12, .155, .024, 0, .03, .52)); hucre(D.MAKI, genis(6, 14, .115, .042, 0, .06, .36));
  // ardıç: pul yapraklı, sık ve kıvrık sürgünler
  hucre(D.ARDIC, () => { const dal = (x, y, g, L, k) => { const m = 5; for (let i = 0; i < m; i++) { const g1 = g + a(-.16, .16), x1 = x + Math.sin(g1) * L / m, y1 = y - Math.cos(g1) * L / m; cizgi(x, y, x1, y1, k ? 6.5 - k * 1.2 : 6, a(.5, .95), a(-.06, .10)); if (k < 3) { const e = i % 2 ? 1 : -1; dal(x1, y1, g1 + e * a(.35, .75), L * a(.36, .5), k + 1); if (k < 2 && r() < .75) dal(x1, y1, g1 - e * a(.35, .75), L * a(.3, .45), k + 1); } x = x1; y = y1; } }; dal(.5, 1, 0, .86, 0); });
  // ot, eğrelti, çiçekli ot
  const ot = (sayi, h0, h1, w, cicek) => () => { for (let i = 0; i < sayi; i++) { const x = .5 + a(-.30, .30) * a(.4, 1), h = a(h0, h1), e = (x - .5) * a(.5, 1.7) + a(-.12, .12), t = a(.55, 1), s = a(-.05, .16); c.fillStyle = renk(t, s); c.beginPath(); const X = v => v * n, k = w * a(.7, 1.3); c.moveTo(X(x - k), n); c.quadraticCurveTo(X(x - k * .6 + e * .3), X(1 - h * .6), X(x + e), X(1 - h)); c.quadraticCurveTo(X(x + k * .9 + e * .3), X(1 - h * .55), X(x + k), n); c.fill(); if (cicek && r() < .5) for (let q = 0; q < 9; q++) cizgi(x + e * (1 - q * .02) + a(-.008, .008), 1 - h + q * .012, x + e + a(-.022, .022), 1 - h + q * .012 - .02, 3, a(.8, 1), .2); } };
  hucre(D.OT, ot(34, .35, .94, .013)); hucre(D.OTCICEK, ot(24, .45, .97, .011, true));
  hucre(D.EGRELTI, () => { for (let i = 0; i < 7; i++) { const g = (i - 3) * .33 + a(-.08, .08), L = a(.62, .9), t = a(.65, 1); for (let q = 2; q < 26; q++) { const u = q / 26, x = .5 + Math.sin(g * (.5 + u * .7)) * L * u, y = 1 - Math.cos(g * (.5 + u * .7)) * L * u * (1 - .12 * u), l = .115 * Math.sin(Math.PI * Math.min(1, .18 + u * .82)); for (const e of [-1, 1]) yaprak(x, y, g + e * 1.2, l, .010, t * a(.8, 1.1), a(-.04, .04)); } } });
  const g = c.getImageData(0, 0, W, H), p = g.data, o = new Uint8Array(W * H * 4);
  for (let hy = 0; hy < DOKU_Y; hy++) for (let hx = 0; hx < DOKU_X; hx++) {     // saydam pikselin rengi hücrenin ortalaması olur: küçültülünce kenar kararmaz
    const t = [0, 0, 0]; let s = 0; for (let y = hy * n; y < (hy + 1) * n; y++) for (let x = hx * n; x < (hx + 1) * n; x++) { const i = (y * W + x) * 4; if (p[i + 3] > 200) { t[0] += p[i]; t[1] += p[i + 1]; t[2] += p[i + 2]; s++; } } for (let q = 0; q < 3; q++) t[q] /= s || 1;
    for (let y = hy * n; y < (hy + 1) * n; y++) for (let x = hx * n; x < (hx + 1) * n; x++) { const i = (y * W + x) * 4, j = ((H - 1 - y) * W + x) * 4, k = p[i + 3] / 255; for (let q = 0; q < 3; q++) o[j + q] = kar(t[q], p[i + q], k > .5 ? 1 : k * 2); o[j + 3] = p[i + 3]; }
  }
  // küçültme düzeyleri elle: her hücrenin görünen alanı (alfa > 0,42) her düzeyde aynı kalır, yoksa uzakta sürgün ya erir ya da dolu yaprağa döner
  const alan = (v, w, h, hx, hy, c, k) => { let t = 0; for (let y = hy * c; y < (hy + 1) * c; y++) for (let x = hx * c; x < (hx + 1) * c; x++) if (v[(y * w + x) * 4 + 3] * k > 107) t++; return t / (c * c); };
  const duzey = [{ data: o, width: W, height: H }], hedef = []; for (let hy = 0; hy < DOKU_Y; hy++) for (let hx = 0; hx < DOKU_X; hx++) hedef.push(alan(o, W, H, hx, hy, n, 1));
  let ham = o; for (let c_ = n / 2, w = W, h = H; c_ >= 2; c_ /= 2) {
    const w2 = w / 2, h2 = h / 2, v = new Uint8Array(w2 * h2 * 4), z = new Uint8Array(w2 * h2 * 4); for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) { const j = (y * w2 + x) * 4, i = (y * 2 * w + x * 2) * 4, q = [i, i + 4, i + w * 4, i + w * 4 + 4]; let A = 0; for (const k of q) A += ham[k + 3]; for (let t = 0; t < 3; t++) { let S = 0; for (const k of q) S += ham[k + t] * (ham[k + 3] + 1); v[j + t] = z[j + t] = S / (A + 4); } v[j + 3] = A / 4; }
    for (let hy = 0; hy < DOKU_Y; hy++) for (let hx = 0; hx < DOKU_X; hx++) { let a0 = .3, a1 = 5; for (let i = 0; i < 9; i++) { const m = (a0 + a1) / 2; alan(v, w2, h2, hx, hy, c_, m) < hedef[hy * DOKU_X + hx] ? a0 = m : a1 = m; } for (let y = hy * c_; y < (hy + 1) * c_; y++) for (let x = hx * c_; x < (hx + 1) * c_; x++) { const j = (y * w2 + x) * 4 + 3; z[j] = Math.min(255, v[j] * a1); } }
    duzey.push({ data: z, width: w2, height: h2 }); ham = v; w = w2; h = h2;
  }
  return { veri: o, en: W, boy: H, duzey };
}

/* ================================================================== modeller. Birim boy 1. */
export function modelUret(no) {
  const r = zar(9001 + no * 977), a = (x, y) => x + (y - x) * r(), kart = [], odun = [], kati = []; let renk = [.05, .07, .03], kabuk = [.115, .078, .055], kabukUst = null, merkez = [0, .6, 0], yari = [.25, .4, .25], cal = 1, hac = .62, ortu = 9;
  // kart: sürgün resmi taşıyan dörtgen. p sap, d yön, s yan; b boy, e en; n gölgelendirme yönünün tacın dışına bakan kısmı
  const yap = (p, d, b, e, h, o = {}) => { d = birim(d); let s = o.s || birim(capraz(d, birim([a(-1, 1), a(-1, 1), a(-1, 1)]))); if (o.yat) { s = birim(capraz(d, [0, 1, 0])); const q = a(-o.yat, o.yat), u = capraz(s, d); s = birim(topla(s, u, Math.tan(q))); } kart.push({ p, d, s, b, e, h, ton: a(.80, 1.20) * (o.ton || 1), n: o.n, kiv: o.kiv ?? .12 }); };
  const cubuk = (p, q, s, t, k = 3) => { if (s > .0011) odun.push([p, q, s, t, k]); }, tonla = (q, k) => kabukUst ? kabuk.map((x, i) => kar(x, kabukUst[i], yum(.30, .62, q[1]) * (k > 4 ? 1 : .15))) : kabuk;
  const eg = [a(-.03, .03), a(-.03, .03)], ek = t => [eg[0] * t * t * 2 + Math.sin(t * 7 + no) * .006 * t, t, eg[1] * t * t * 2 + Math.cos(t * 6 + no) * .006 * t];
  const govde = (u, k, bit = .12, n = 8) => { cubuk([0, -.02, 0], ek(.03), k * 1.55, k * 1.05, 6); for (let i = 0; i < n; i++) { const x = kar(.03, u, i / n), y = kar(.03, u, (i + 1) / n); cubuk(ek(x), ek(y), k * kar(1, bit, x / u), k * kar(1, bit, y / u), 6); } };
  const cember = (w, y) => [Math.sin(w) * Math.cos(y), Math.sin(y), Math.cos(w) * Math.cos(y)];

  /* çamlar: çevrel dallar, ucu yukarı kıvrılan yan sürgünler, iğneler yalnız uçta */
  function cam({ alt, tepe = .95, en, dal, bicim, kalk, kb, h, yan = 8, duzensiz = .3, kalin = .0115, tek = 0, kuru = 5, uc = .24, sikl = 1 }) {
    const a0 = a(0, TAU); govde(tepe, kalin); merkez = [ek(.7)[0], kar(alt, tepe, .42), ek(.7)[2]]; yari = [en, (tepe - alt) * .62, en];
    for (let i = 0; i < kuru; i++) { const o = ek(alt * a(.5, .98)), g = cember(a(0, TAU), a(-.3, .15)); cubuk(o, topla(o, g, a(.04, .11)), .0028, .0012); }
    for (let i = 0; i < dal; i++) {
      const u = kis((i + a(-.6, .6)) / (dal - 1), 0, 1), t = kar(alt, tepe, u), w = i * ALTIN + a(-.5, .5), L = en * bicim(u) * (1 + a(-duzensiz, duzensiz * .7)) * (1 + tek * Math.cos(w - a0)), o = ek(t), k0 = kalk(u) + a(-.13, .13), don = a(-.4, .4); if (L < .02) continue;
      const yer = s => [o[0] + Math.sin(w + don * s) * L * s, o[1] + L * (k0 * s + .20 * s * s * s), o[2] + Math.cos(w + don * s) * L * s], kal = .0062 * Math.sqrt(L / .2); let on = o;
      for (let q = 1; q <= 4; q++) { const p = yer(q / 4); cubuk(on, p, kal * (1.12 - q / 4.4), kal * (.90 - q / 5), 4); on = p; }
      const ns = Math.max(2, Math.round(yan * Math.sqrt(L / .22)));
      for (let q = 0; q < ns; q++) {
        const s = kar(uc, .97, (q + a(.1, .9)) / ns), p = yer(s), e = (q % 2 ? 1 : -1) * a(.5, 1.15), y = L * a(.26, .44) * (1.25 - s * .75), g = birim([Math.sin(w + don * s + e), k0 * .6 + a(.10, .55), Math.cos(w + don * s + e)]), z = topla(p, g, y); cubuk(p, z, kal * .42, kal * .2);
        const m = Math.max(2, Math.round(y / (kb * .42) * sikl)); for (let f = 0; f < m; f++) { const v = kar(.35, 1, (f + r()) / m), c = topla(p, g, y * v), yn = birim([g[0] + a(-.75, .75), g[1] + a(-.10, .85), g[2] + a(-.75, .75)]); yap(topla(c, yn, -kb * .35), yn, kb * a(.85, 1.25), kb * a(.85, 1.2), h, { ton: .74 + .38 * v }); }
      }
      for (let f = 0; f < 3; f++) { const yn = birim([Math.sin(w + don) + a(-.6, .6), k0 + a(.1, .9), Math.cos(w + don) + a(-.6, .6)]); yap(topla(on, yn, -kb * .4), yn, kb * a(.9, 1.25), kb * a(.9, 1.2), h, { ton: 1.08 }); }
    }
    for (let f = 0; f < 7; f++) yap(ek(tepe - kb * .5), [a(-.6, .6), 1, a(-.6, .6)], kb * 1.15, kb, h, { ton: 1.1 });
  }
  /* ladin ve göknar: sarkık ya da yatay, yassı sürgünlü sık dallar */
  function ladin({ alt, en, dal, bicim, kalk, kb, sark, kalin = .0115 }) {
    govde(.985, kalin, .05); merkez = [0, .36, 0]; yari = [en, .62, en];
    for (let i = 0; i < dal; i++) {
      const u = kis((i + a(-.5, .5)) / (dal - 1), 0, 1), t = kar(alt, .965, u), w = i * ALTIN + a(-.35, .35), L = Math.max(.012, en * bicim(u) * a(.80, 1.12)), k0 = kalk(u) + a(-.07, .07), o = ek(t), yer = s => [o[0] + Math.sin(w) * L * s, o[1] + L * (k0 * s + sark * s * s), o[2] + Math.cos(w) * L * s]; cubuk(o, yer(.6), .0024, .0014); yap(topla(o, [0, .012, 0]), [Math.sin(w + 1.2), .35, Math.cos(w + 1.2)], kb * .8, kb * .8, D.LADIN, { yat: .8, ton: .72 });
      const m = Math.max(1, Math.round(L / (kb * .40)));
      for (let q = 0; q < m; q++) { const s = kar(.05, .92, (q + .5) / m), p = yer(s), p1 = yer(Math.min(1, s + .1)), d = birim(topla(p1, p, -1)); yap(topla(p, d, -kb * .45), d, kb * a(1, 1.25), kb * a(.95, 1.2) * (1.12 - s * .3), D.LADIN, { yat: .55, ton: .78 + .36 * s, kiv: -.22 });
        if (L > .06) for (const e of [-1, 1]) { const g = birim([Math.sin(w + e * a(.65, 1.1)), a(-.30, .02), Math.cos(w + e * a(.65, 1.1))]); yap(p, g, kb * a(.75, 1.1), kb * a(.7, .95), D.LADIN, { yat: .6, ton: .74 + .34 * s, kiv: -.28 }); } }
    }
    for (let f = 0; f < 5; f++) yap([0, .955, 0], [a(-.35, .35), 1, a(-.35, .35)], kb * .95, kb * .5, D.LADIN, { ton: 1.12 });
  }
  /* sedir: yatay katlar, üstü düz yeşil tablalar */
  function sedir({ alt, en, dal, bicim, kb, kalk, tepe }) {
    govde(tepe, .0165, .22); merkez = [0, .45, 0]; yari = [en, .5, en];
    for (let i = 0; i < dal; i++) {
      const u = kis((i + a(-.4, .4)) / (dal - 1), 0, 1), t = kar(alt, tepe, u), w = i * ALTIN + a(-.4, .4), L = en * bicim(u) * a(.70, 1.12), k0 = kalk(u) + a(-.04, .08), o = ek(t), yer = s => [o[0] + Math.sin(w) * L * s, o[1] + L * k0 * Math.sqrt(s), o[2] + Math.cos(w) * L * s]; let on = o; for (let q = 1; q <= 3; q++) { const p = yer(q / 3); cubuk(on, p, .0062 * (1.1 - q / 3.6), .0062 * (.86 - q / 4.4), 4); on = p; }
      const m = Math.max(4, Math.round(62 * (L / .28) ** 1.6)); for (let q = 0; q < m; q++) { const s = kar(.28, 1, Math.sqrt(r())), e = a(-1, 1) * .52 * (.30 + s * .7), p = yer(s), c = [p[0] + Math.cos(w) * e * L * .85, p[1] + a(-.010, .014), p[2] - Math.sin(w) * e * L * .85], g = w + e * 1.1 + a(-.4, .4); yap(c, [Math.sin(g), a(-.05, .22), Math.cos(g)], kb * a(.8, 1.2), kb * a(.75, 1.05), D.SEDIR, { yat: .35, ton: .82 + .26 * s, kiv: .05, n: [0, 1, 0] }); }
    }
    for (let f = 0; f < 10; f++) yap(ek(tepe - .01), cember(a(0, TAU), a(.2, 1.4)), kb, kb * .9, D.SEDIR, { ton: 1.1 });
  }
  /* yapraklı: kollara ayrılan gövde, uçlarda lop lop taç */
  function yaprakli({ alt, lop, ex, ey, y, lb, kume, kb, h, kalin = .0145, kol = 6, bosluk = .1, govdeSay = 1 }) {
    merkez = [0, y - ey * .35, 0]; yari = [ex, ey, ex]; ortu = 7; const uc = [], ana = [];
    if (govdeSay > 1) for (let i = 0; i < govdeSay; i++) { const w = i * TAU / govdeSay + a(-.4, .4), z = [Math.sin(w) * ex * .42, y - ey * .25, Math.cos(w) * ex * .42], m = [Math.sin(w) * ex * .12, z[1] * .5, Math.cos(w) * ex * .12]; cubuk([Math.sin(w) * .012, -.02, Math.cos(w) * .012], m, kalin * .7, kalin * .55, 4); cubuk(m, z, kalin * .55, kalin * .34, 4); ana.push(m, z); }
    else { govde(y + ey * .15, kalin, .22, 6); for (let i = 0; i < kol; i++) { const w = i * ALTIN + a(-.4, .4), t = kar(alt, y - ey * .1, (i + .3) / kol), o = ek(t), R = a(.30, .46), m = [o[0] + Math.sin(w) * ex * R, o[1] + ey * a(.22, .44), o[2] + Math.cos(w) * ex * R]; const c = topla(o, topla(m, o, -1), .5); c[1] -= .012; cubuk(o, c, kalin * .52, kalin * .40, 4); cubuk(c, m, kalin * .40, kalin * .28, 4); ana.push(m); } ana.push(ek(y)); }
    for (let i = 0; i < lop; i++) { const f = 1 - (i + .5) / lop * 1.52, w = i * ALTIN + a(-.45, .45), s = Math.sqrt(Math.max(1 - f * f, 0)), q = a(.58, .84); uc.push([[Math.sin(w) * s * ex * q + eg[0], y + f * ey * q, Math.cos(w) * s * ex * q + eg[1]], lb * a(.68, 1.28), a(.86, 1.14)]); }
    for (const [c, b, tz] of uc) {
      let en_ = ana[0], u = 9; for (const m of ana) { const d = Math.hypot(...topla(c, m, -1)); if (d < u) { u = d; en_ = m; } } cubuk(en_, c, kalin * .27, kalin * .13);
      const dis = birim([(c[0] - merkez[0]) / ex, (c[1] - merkez[1]) / ey, (c[2] - merkez[2]) / ex]); for (let k = 0; k < 4; k++) { const z = topla(c, birim([a(-1, 1), a(-.4, 1), a(-1, 1)]), b * .8); cubuk(c, z, kalin * .12, .0012); }
      for (let k = 0; k < kume; k++) { let v = birim([a(-1, 1), a(-1, 1), a(-1, 1)]); if (v[0] * dis[0] + v[1] * dis[1] + v[2] * dis[2] < -.35 || v[1] < -.72) { if (r() < .8) continue; } if (r() < bosluk) continue; const f = b * a(.60, 1.02), p = [c[0] + v[0] * f, c[1] + v[1] * f * .82, c[2] + v[2] * f], teg = birim(capraz(v, birim([a(-1, 1), a(-1, 1), a(-1, 1)]))), d = birim([teg[0] + v[0] * a(.1, .9), teg[1] + v[1] * a(.1, .9) + .08, teg[2] + v[2] * a(.1, .9)]); yap(topla(p, d, -kb * .5), d, kb * a(.8, 1.25), kb * a(.8, 1.2), h, { ton: tz * kar(.80, 1.08, (f / b - .6) / .42), n: v, s: birim(capraz(d, topla(v, [a(-.6, .6), a(-.6, .6), a(-.6, .6)]))) }); }
    }
  }
  const yuvarlak = u => 1.38 * Math.pow(u + .10, .40) * Math.pow(1.04 - u, .50), koni = u => Math.pow(1.03 - u, .80) * (.70 + .30 * Math.min(1, u * 6)), semsiye = u => .42 + .78 * Math.pow(u, .7) * Math.pow(1.03 - u, .20);

  if (no < 4) { renk = [.070, .098, .034]; kabuk = [.088, .062, .046]; kabukUst = [.15, .080, .048]; // kızılçam: açık yeşil, uzun iğneli, seyrek ve dağınık taç
    cam([{ alt: .40, en: .31, dal: 27, bicim: yuvarlak, kalk: u => .02 + .62 * u, kb: .070, h: D.KCAM, tek: .16 }, { alt: .16, en: .27, dal: 34, bicim: koni, kalk: u => .08 + .55 * u, kb: .070, h: D.KCAM, tek: .08, duzensiz: .22 },
      { alt: .55, en: .37, dal: 22, bicim: semsiye, kalk: u => .06 + .34 * u, kb: .068, h: D.KCAM, duzensiz: .42, tek: .25, tepe: .90 }, { alt: .34, en: .31, dal: 25, bicim: yuvarlak, kalk: u => -.04 + .66 * u, kb: .070, h: D.KCAM, duzensiz: .5, tek: .34 }][no]); }
  else if (no === 4) { renk = [.052, .078, .046]; kabuk = [.09, .078, .068]; sedir({ alt: .12, tepe: .95, en: .28, dal: 42, bicim: u => Math.pow(1.03 - u, .72), kb: .066, kalk: u => .02 + .35 * u }); }
  else if (no === 5) { renk = [.050, .074, .044]; kabuk = [.09, .078, .068]; sedir({ alt: .30, tepe: .90, en: .35, dal: 26, bicim: u => .62 + .55 * Math.sin(Math.PI * Math.min(1, u * .8 + .12)) * (1 - .25 * u), kb: .064, kalk: () => .05 }); }
  else if (no === 6) { renk = [.046, .076, .040]; kabuk = [.12, .115, .105]; ladin({ alt: .05, en: .185, dal: 92, bicim: u => Math.pow(1.02 - u, .88), kalk: u => -.02 + .22 * u, kb: .056, sark: .10 }); }   // göknar: gümüşi gövde, yatay dallar
  else if (no === 7) { renk = [.050, .083, .031]; kabuk = [.085, .062, .048]; ladin({ alt: .03, en: .185, dal: 100, bicim: u => Math.pow(1.02 - u, 1.02), kalk: u => -.38 + .62 * u, kb: .054, sark: .26 }); }  // doğu ladini: sarkık dallı, sivri
  else if (no < 10) { renk = [.058, .098, .021]; kabuk = [.155, .152, .142]; yaprakli([{ y: .62, ex: .28, ey: .37, alt: .26, lop: 32, lb: .105, kume: 58, kb: .056, h: D.KAYIN }, { y: .60, ex: .25, ey: .40, alt: .32, lop: 30, lb: .100, kume: 58, kb: .056, h: D.KAYIN, kol: 7 }][no - 8]); }   // kayın: açık gri gövde
  else if (no === 10) { renk = [.062, .088, .024]; kabuk = [.085, .070, .058]; yaprakli({ y: .60, ex: .34, ey: .37, alt: .22, lop: 34, lb: .115, kume: 54, kb: .064, h: D.MESE, kol: 8, bosluk: .14 }); }     // kestane, gürgen, kızılağaç
  else if (no < 13) { renk = [.045, .068, .029]; kabuk = [.082, .070, .062]; cam([{ alt: .34, en: .235, dal: 32, bicim: yuvarlak, kalk: u => .10 + .42 * u, kb: .056, h: D.CAM, yan: 9, duzensiz: .22 }, { alt: .24, en: .205, dal: 38, bicim: koni, kalk: u => .12 + .46 * u, kb: .055, h: D.CAM, yan: 9, duzensiz: .2 }][no - 11]); }   // karaçam: koyu, sık, gri kabuk
  else if (no === 13) { renk = [.056, .080, .044]; kabuk = [.11, .080, .062]; kabukUst = [.23, .112, .052]; cam({ alt: .50, en: .195, dal: 24, bicim: yuvarlak, kalk: u => .05 + .5 * u, kb: .056, h: D.CAM, yan: 9, duzensiz: .34, kuru: 9 }); }   // sarıçam: üst gövde kiremit rengi
  else if (no === 14) { renk = [.076, .098, .032]; kabuk = [.088, .076, .064]; yaprakli({ y: .60, ex: .39, ey: .35, alt: .20, lop: 27, lb: .140, kume: 66, kb: .072, h: D.MESE, kalin: .021, kol: 8, bosluk: .22 }); }
  else if (no === 15) { renk = [.082, .098, .035]; kabuk = [.09, .078, .066]; yaprakli({ y: .56, ex: .42, ey: .42, lop: 20, lb: .170, kume: 54, kb: .105, h: D.MESE, kalin: .024, govdeSay: 5, bosluk: .2 }); }          // baltalık meşe: dipten çok gövdeli
  else if (no === 16) { renk = [.052, .070, .034]; kabuk = [.13, .095, .072]; ortu = 8; govde(.86, .021, .2); merkez = [0, .42, 0]; yari = [.29, .5, .29]; for (let i = 0; i < 58; i++) { const u = i / 57, t = kar(.10, .90, u), w = i * ALTIN, L = .29 * Math.pow(1.04 - u, .55) * a(.55, 1.12), o = ek(t * .9), g = cember(w, a(.35, .95)), z = topla(o, g, L); cubuk(o, z, .0042, .0018); for (let q = 0; q < 13; q++) { const p = topla(o, g, L * a(.42, 1.02)); yap(p, [g[0] + a(-.6, .6), g[1] + a(0, .8), g[2] + a(-.6, .6)], .110 * a(.8, 1.2), .085 * a(.8, 1.2), D.ARDIC, { ton: a(.85, 1.1) }); } } }   // boylu ardıç
  else if (no === 17) { renk = [.056, .088, .030]; kabuk = [.14, .090, .064]; kabukUst = [.17, .095, .060]; govde(.80, .017, .45); for (let i = 0; i < 13; i++) { const w = i * ALTIN, o = ek(a(.58, .74)), z = [Math.sin(w) * a(.12, .27), a(.80, .87), Math.cos(w) * a(.12, .27)]; cubuk(o, z, .0085, .0035, 4); for (let q = 0; q < 3; q++) cubuk(z, topla(z, cember(w + a(-1.2, 1.2), a(.1, .7)), .09), .003, .0013); } merkez = [0, .74, 0]; yari = [.37, .20, .37]; ortu = 7; for (let i = 0; i < 1080; i++) { const w = i * ALTIN, q = Math.sqrt((i + .5) / 1080), R = .35 * q * (1 + .10 * Math.sin(w * 3 + 1) + .07 * Math.sin(w * 7)), y = .80 + .155 * Math.sqrt(Math.max(0, 1 - q * q * .96)) + a(-.055, .012) + .014 * Math.sin(R * 40 + w * 2); yap([Math.sin(w) * R, y, Math.cos(w) * R], [Math.sin(w) * (.2 + q) + a(-.6, .6), a(.25, 1.1), Math.cos(w) * (.2 + q) + a(-.6, .6)], .066, .062, D.KCAM, { ton: a(.85, 1.12) }); } }   // fıstık çamı: şemsiye taç
  else if (no === 18) { renk = [.088, .102, .062]; kabuk = [.105, .092, .078]; yaprakli({ y: .58, ex: .44, ey: .38, lop: 22, lb: .150, kume: 38, kb: .125, h: D.ZEYTIN, kalin: .040, govdeSay: 3, bosluk: .26 }); }       // zeytin: gümüşi
  else if (no < 21) { renk = no === 19 ? [.052, .074, .027] : [.080, .088, .040]; kabuk = [.09, .072, .055]; cal = no === 19 ? .84 : .60; yaprakli(no === 19 ? { y: .40, ex: .52, ey: .40, lop: 17, lb: .20, kume: 40, kb: .155, h: D.MAKI, kalin: .018, govdeSay: 5 } : { y: .24, ex: .37, ey: .28, lop: 13, lb: .16, kume: 36, kb: .125, h: D.MAKI, kalin: .010, govdeSay: 5, bosluk: .2 }); }   // maki: herdem yeşil çalı; garig: alçak, gri yeşil
  else if (no === KAYA_MODEL) {                                          // kireçtaşı: kırık yüzlü iri taş ve yanında küçükler
    merkez = [0, 0, 0]; yari = [.6, .8, .6]; const tas = (c, R, ez, t) => { const yz = [...Array(17)].map(() => [birim([a(-1, 1), a(-.5, 1), a(-1, 1)]), a(.46, .84)]), N = 22, M = 12, V = (i, j) => { const w = i / N * TAU, y = -1.1 + j / M * (Math.PI / 2 + 1.1), d = [Math.sin(w) * Math.cos(y), Math.sin(y), Math.cos(w) * Math.cos(y)]; let q = 1; for (const [n, k] of yz) { const s = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; if (s > .05) q = Math.min(q, k / s); } return [c[0] + d[0] * q * R, c[1] + d[1] * q * R * ez, c[2] + d[2] * q * R]; }; for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const A = V(i, j), B = V(i + 1, j), C = V(i + 1, j + 1), E = V(i, j + 1); kati.push([A, B, C, t], [A, C, E, t]); } };
    renk = [.185, .172, .150]; tas([0, .30, 0], .56, .95, 1); for (let i = 0; i < 6; i++) { const w = a(0, TAU), R = a(.10, .24); tas([Math.sin(w) * a(.5, .78), R * .2, Math.cos(w) * a(.5, .78)], R, .75, a(.8, 1.1)); } }
  else if (no < OT_MODEL) {                                              // yanmış: kömürleşmiş gövde ve dal artıkları; ikincisinde kavruk iğneler
    kabuk = [.0135, .0120, .0110]; renk = [.075, .038, .016]; const kirik = no === 23 ? .76 : .95; govde(kirik, .0135, .18); merkez = [0, .55, 0];
    for (let i = 0; i < (no === 23 ? 30 : 48); i++) { const u = r(), t = kar(.20, kirik, u), w = i * ALTIN, L = .22 * (1.06 - u) * a(.35, 1.1), o = ek(t), k = a(-.05, .55), g = [Math.sin(w), k, Math.cos(w)], p = topla(o, g, L * .55), z = topla(p, birim([g[0] + a(-.3, .3), k + a(0, .5), g[2] + a(-.3, .3)]), L * .5); cubuk(o, p, .0058, .0040, 4); cubuk(p, z, .0040, .0016); for (let q = 0; q < 4; q++) { const b = r() < .5 ? topla(o, topla(p, o, -1), a(.4, 1)) : topla(p, topla(z, p, -1), a(.1, .9)); cubuk(b, topla(b, birim([g[0] + a(-1, 1), a(-.1, .9), g[2] + a(-1, 1)]), L * a(.15, .4)), .0024, .0012); } if (no === 23 && r() < .42) for (let q = 0; q < 3; q++) yap(z, [g[0] + a(-.6, .6), a(-.6, .5), g[2] + a(-.6, .6)], .08, .07, D.KCAM); } }
  else { const [h, m, b, e, rk] = [[D.OT, 7, 1, .95, [.17, .145, .072]], [D.OTCICEK, 6, 1, .9, [.175, .150, .080]], [D.EGRELTI, 6, .95, 1.05, [.062, .092, .028]]][no - OT_MODEL]; renk = rk; merkez = [0, -.6, 0]; yari = [1, 1.6, 1]; ortu = 1; for (let i = 0; i < m; i++) { const w = i * Math.PI / m + a(-.2, .2), k = [Math.sin(w), 0, Math.cos(w)]; yap([a(-.22, .22), -.06, a(-.22, .22)], [a(-.28, .28), 1, a(-.28, .28)], b * a(.75, 1.05), e * a(.8, 1.1), h, { s: k, n: [0, 1, 0], kiv: a(-.2, .2) }); } }   // yakındaki ot, başaklı ot, eğrelti

  // ışık örtmesi: yaprak yoğunluğu küçük bir ızgarada toplanır, 20 yönde ışın yürütülür
  const G = 26, OL = 1.5, yg = new Float32Array(G * G * G), hu = p => [Math.floor((p[0] / OL + .5) * G), Math.floor((p[1] + .15) / OL * G), Math.floor((p[2] / OL + .5) * G)], oku = p => { const [i, j, k] = hu(p); return i < 0 || j < 0 || k < 0 || i >= G || j >= G || k >= G ? 0 : yg[(j * G + k) * G + i]; };
  for (const q of kart) for (const f of [.3, .75]) { const [i, j, k] = hu(topla(q.p, q.d, q.b * f)); if (i >= 0 && j >= 0 && k >= 0 && i < G && j < G && k < G) yg[(j * G + k) * G + i] += q.b * q.e * .5 * .55; }
  const HAC = (OL / G) ** 3, yon = [...Array(20)].map((_, i) => { const y = 1 - (i + .5) / 20 * 1.25, s = Math.sqrt(Math.max(1 - y * y, 0)); return [Math.cos(i * ALTIN) * s, y, Math.sin(i * ALTIN) * s]; });
  const acik = p => { let t = 0, ag = 0; for (const d of yon) { let s = 0; for (let k = 1; k < 13; k++) s += oku(topla(p, d, k * OL / G)); const w = .35 + Math.max(d[1], 0); t += Math.exp(-s * (OL / G) / HAC * .055 * ortu) * w; ag += w; } return t / ag; };
  let dis = .02; for (const q of kart) { const z = topla(q.p, q.d, q.b * .9); dis = Math.max(dis, Math.hypot(z[0], z[2])); } for (const [, q] of odun) dis = Math.max(dis, Math.hypot(q[0], q[2]) + .01); for (const [A] of kati) dis = Math.max(dis, Math.hypot(A[0], A[2]));

  const hazir = []; const kur = (sade = 0) => {                      // sade: orta uzaklık için üçte bir sürgün, daha iri; ince dallar yok
    if (hazir[sade]) return hazir[sade]; const P = [], NN = [], C = [], UV = [], I = []; const kose = (p, n, c, ao, u, v) => { P.push(p[0], p[1], p[2]); NN.push(n[0], n[1], n[2]); C.push(c[0], c[1], c[2], ao); UV.push(u, v); return P.length / 3 - 1; };
    for (const [no_, q0] of kart.entries()) {
      if (sade && no_ % 3) continue; const q = sade ? { ...q0, p: topla(q0.p, q0.d, -q0.b * .28), b: q0.b * 1.56, e: q0.e * 1.62 } : q0, orta = topla(q.p, q.d, q.b * .55), yuz = capraz(q.s, q.d); let dn = birim([(orta[0] - merkez[0]) / yari[0] ** 2, (orta[1] - merkez[1]) / yari[1] ** 2, (orta[2] - merkez[2]) / yari[2] ** 2]); if (q.n) dn = birim(topla(topla(dn, q.n, .9), [0, .1, 0])); const e = yuz[0] * dn[0] + yuz[1] * dn[1] + yuz[2] * dn[2] < 0 ? -1 : 1, n = birim([dn[0] + yuz[0] * e * hac, dn[1] + yuz[1] * e * hac + .10, dn[2] + yuz[2] * e * hac]);
      const ao0 = acik(topla(q.p, q.d, q.b * .1)), ao1 = acik(topla(q.p, q.d, q.b)), ck = [renk[0] * q.ton * a(.90, 1.12), renk[1] * q.ton, renk[2] * q.ton * a(.88, 1.1)], hx = q.h % DOKU_X, hy = DOKU_Y - 1 - Math.floor(q.h / DOKU_X), U = f => (hx + .012 + f * .976) / DOKU_X, V = f => (hy + .012 + f * .976) / DOKU_Y, z = topla(topla(q.p, q.d, q.b), yuz, q.kiv * q.b * -e), ny = q.e * .5, w = (p, s) => topla(p, q.s, s * ny), nS = s => birim(topla(n, q.s, s * .28));
      const cs = ck.map(v => v * .58), cu = ck.map(v => v * 1.18), i0 = kose(w(q.p, -1), nS(-1), cs, ao0, U(0), V(0)), i1 = kose(w(q.p, 1), nS(1), cs, ao0, U(1), V(0)), i2 = kose(w(z, 1), nS(1), cu, ao1, U(1), V(1)), i3 = kose(w(z, -1), nS(-1), cu, ao1, U(0), V(1)); I.push(i0, i1, i2, i0, i2, i3);
    }
    for (const [p, q, s, t, K0] of odun) { if (sade && s < .0040 && no < 22) continue; const K = sade ? 3 : K0, d = birim(topla(q, p, -1)), u = birim(capraz(d, Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), v = capraz(d, u), ao = kart.length > 60 ? kis(acik(topla(q, d, .01)) * .95, .10, 1) : .85, gc = tonla(q, K0).map(x => x * a(.82, 1.18)), ilk = P.length / 3; for (let i = 0; i <= K; i++) { const w = i / K * TAU, n = [u[0] * Math.cos(w) + v[0] * Math.sin(w), u[1] * Math.cos(w) + v[1] * Math.sin(w), u[2] * Math.cos(w) + v[2] * Math.sin(w)]; kose(topla(p, n, s), n, gc, ao, -1, -1); kose(topla(q, n, t), n, gc, ao, -1, -1); } for (let i = 0; i < K; i++) { const k = ilk + i * 2; I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
    for (const [A, B, E, t] of kati) { let n = capraz(topla(B, A, -1), topla(E, A, -1)); if (Math.hypot(...n) < 1e-7) continue; n = birim(n); const o = [(A[0] + B[0] + E[0]) / 3, (A[1] + B[1] + E[1]) / 3, (A[2] + B[2] + E[2]) / 3], ck = renk.map(v => v * t * (1 + .05 * Math.sin(o[0] * 31 + o[1] * 47)) * kar(.72, 1.08, yum(-.2, .8, n[1]))), ao = p => kis(.45 + p[1] * .9, .35, 1), x = [A, B, E].map(p => kose(p, n, ck, ao(p), -1, -1)); I.push(...x); }
    return hazir[sade] = { p: new Float32Array(P), n: new Float32Array(NN), c: new Float32Array(C), uv: new Float32Array(UV), i: new (P.length / 3 > 65535 ? Uint32Array : Uint16Array)(I), kart: kart.length };
  };
  return { no, dis, cal, kur };
}

/* Bölge ve yükselti kuşağına göre tür (OGM'nin yayımladığı kuşakların kabaca özeti; temsilîdir). z0: 0-1, meşcere ölçeğinde kümelenen rastgele sayı; acik: seyrek örtü 0-1 */
export function turTablosu(boylam, enlem, h, acik = 0) {
  const s = yum, ku = (a, b, c, d) => s(a, b, h) * (1 - s(c, d, h)), T_ = TUR;
  const kiyi = enlem - kar(40.55, 40.45, s(30, 36, boylam)) , kara = s(-.15, .35, kiyi) * s(29.6, 30.8, boylam) * (1 - s(41.9, 42.7, boylam)), doguK = kara * s(38.6, 39.8, boylam), kuzeyD = s(39.9, 40.4, enlem) * s(40.6, 41.9, boylam) * s(1300, 1700, h);
  const marm = s(39.9, 40.5, enlem) * (1 - s(29.8, 31, boylam)), ege = (1 - s(39.7, 40.3, enlem)) * (1 - s(28.8, 30.2, boylam)), akd = (1 - s(37.6, 38.3, enlem)) * s(28, 29.4, boylam) * (1 - s(36.6, 37.6, boylam)), guneydogu = (1 - s(38.4, 39.4, enlem)) * s(36.9, 38.2, boylam), ic = Math.max(0, 1 - Math.max(kara, marm, ege, akd, guneydogu, kuzeyD));
  const l = [
    [T_.KIZILCAM, (akd * 9 * (1 - s(850, 1250, h)) + ege * 8 * (1 - s(600, 950, h)) + marm * 1.6 * (1 - s(300, 600, h)) * (1 - s(40.3, 40.8, enlem)))],
    [T_.FISTIK, ege * .7 * (1 - s(150, 450, h)) + akd * .15 * (1 - s(60, 200, h))], [T_.ZEYTIN, acik * (ege * 3.2 + akd * 1.6 + marm * .8 * (1 - s(40.4, 40.7, enlem))) * (1 - s(250, 550, h))],
    [T_.KARACAM, akd * 5 * ku(850, 1200, 1500, 1800) + ege * 6.5 * s(600, 950, h) + marm * 1.5 * s(500, 900, h) + ic * 4 * ku(800, 1100, 1800, 2100) * (1 - s(37.2, 38.6, boylam)) + kara * (1 - doguK) * 2 * ku(700, 1000, 1500, 1800) * (1 - s(.5, 1, kiyi))],
    [T_.SEDIR, akd * 6 * ku(1000, 1300, 1900, 2200) * (1 - s(35.6, 36.6, boylam) * .6)], [T_.GOKNAR, akd * 2.2 * ku(1150, 1450, 1900, 2150) + kara * (1 - doguK * .8) * 4.5 * ku(850, 1200, 1900, 2200) + marm * 1.5 * s(1000, 1400, h)],
    [T_.ARDIC, (akd * 2.5 + ic * 1.8 + guneydogu * 1) * (s(1500, 1900, h) * 1.6 + acik * ku(500, 900, 2600, 2900)) + ege * .5 * acik * s(700, 1000, h)],
    [T_.LADIN, doguK * 6.5 * ku(650, 1050, 2150, 2400)], [T_.KAYIN, kara * 6 * ku(120, 450, 1500, 1800) * (1 - doguK * .45) + marm * 4 * ku(250, 600, 1500, 1700) * s(40, 40.4, enlem)],
    [T_.KESTANE, kara * (3.2 * (1 - s(650, 1100, h)) + .9 * (1 - s(1200, 1700, h))) + marm * 1.6 * (1 - s(500, 900, h))], [T_.SARICAM, kuzeyD * 9 + kara * 1.6 * ku(1050, 1350, 2200, 2500) + ic * .8 * s(1400, 1700, h) * s(39.6, 40.4, enlem)],
    [T_.MESE, marm * 4.5 * (1 - s(700, 1100, h)) + kara * 1.2 * (1 - s(500, 900, h)) + ic * 3 * (1 - s(1500, 1900, h)) + ege * .7 + akd * .35 + guneydogu * 1.2], [T_.BODUR, guneydogu * 6 + ic * 2.6 * (1 - s(1700, 2100, h))]];
  let t = 0; const o = []; for (const [k, w] of l) if (w > 0) { t += w; o.push([k, t]); } if (!t) return [[T_.MESE, 1]]; for (const q of o) q[1] /= t; return o;
}
const TABLO = new Map();                                            // aynı kuşak binlerce ağaç için yeniden hesaplanmaz
export function turkiyeTuru(boylam, enlem, h, z0, acik = 0) {
  const k = ((Math.round(boylam * 25) * 1200 + Math.round(enlem * 25)) * 100 + kis(Math.round(h / 40), 0, 99)) * 5 + Math.round(acik * 4); let t = TABLO.get(k); if (!t) { if (TABLO.size > 6000) TABLO.clear(); TABLO.set(k, t = turTablosu(boylam, enlem, h, acik)); }
  for (const [no, w] of t) if (z0 <= w) return no; return t[t.length - 1][0];
}
