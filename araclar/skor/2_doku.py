"""2. adım: sayfanın kullanacağı görüntü ve ikili verileri üretir (ara/ altına).
yukseklik.png  16 bit yükseklik (R yüksek, G düşük bayt)      | risk.png   8 bit skor
kabartma.webp  yönsüz-ağırlıklı kabartma gölgesi               | maske.png  R kara mesafesi, G il sınırı mesafesi, B göl
ilno.png       il numarası
bitki.bin, yangin.bin, duvar.bin, meta.json"""
import json
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from ortak import *

Z = np.load(ARA / "risk.npz")
R, S, kara, H = Z["R"], Z["S"], Z["kara"], Z["H"]
L = iller()
w = ortu_kirp()
TW, TH = 4096, round(4096 * (NY * D) / (NX * D * COS0))         # doku; piksel ~0,41 km kare
print("doku", TW, TH)

# ------------------------------------------------ yükseklik ağı (~1,3 km)
GX = 1300; GY = round(GX * TH / TW)
glon = np.linspace(BATI, DOGU, GX); glat = np.linspace(KUZEY, GUNEY, GY)
lo, la = merkezler(TW, TH); LO, LA = np.meshgrid(lo, la)
h = yukseklik(LO, LA)
hd = np.maximum(h, 0)
# ağ düğümü: 3x3 dokunun ortalaması ile tepe arasında; sırtlar yassılmasın
yum = nd.uniform_filter(hd, 3); tep = nd.maximum_filter(hd, 3)
kar = .65 * yum + .35 * tep
GR = np.meshgrid(np.linspace(0, TH - 1, GY), np.linspace(0, TW - 1, GX), indexing="ij")
hg = nd.map_coordinates(kar, GR, order=1).astype(np.float32)

# ------------------------------------------------ göller (WorldCover 80, içeride, 6 km2 üstü)
def goller():
    ince = np.isin(w, [80]) & (il_raster(NX * KAT, NY * KAT, L) > 0)
    e, n = nd.label(nd.binary_closing(ince, iterations=1))
    al = np.bincount(e.ravel()); buyuk = al >= 110; buyuk[0] = False
    g = buyuk[e].astype(np.float32)
    return nd.map_coordinates(nd.gaussian_filter(g, .8), np.meshgrid((np.arange(TH) + .5) / TH * NY * KAT - .5, (np.arange(TW) + .5) / TW * NX * KAT - .5, indexing="ij"), order=1)
# göl yüzeyi düz olsun: ağda göl düğümlerini yerel en düşük kota indir
gol = goller()
gg = nd.map_coordinates(gol, GR, order=1) > .5
e, n = nd.label(gg)
for i, sl in enumerate(nd.find_objects(e), 1):
    m = e[sl] == i; hg[sl][m] = np.median(hg[sl][m])

# ------------------------------------------------ sınır mesafeleri: 2x çözünürlükte EDT, sonra yarıya
ID2 = il_raster(TW * 2, TH * 2, L)
def kara_mesafe():
    ic = ID2 > 0
    # iller arası ince boşlukları kapat (Marmara boğazları korunur: en çok 1 piksel)
    ic = nd.binary_closing(ic, iterations=1)
    d = np.where(ic, nd.distance_transform_edt(ic).astype(np.float32) - .5, .5 - nd.distance_transform_edt(~ic).astype(np.float32))
    return d.reshape(TH, 2, TW, 2).mean((1, 3)) / 2, ic
def sinir_mesafe():
    b = np.zeros(ID2.shape, bool)
    for ek in (0, 1):
        a_, b_ = (ID2[:-1], ID2[1:]) if ek == 0 else (ID2[:, :-1], ID2[:, 1:])
        f = (a_ != b_) & (a_ > 0) & (b_ > 0)
        if ek == 0: b[:-1] |= f; b[1:] |= f
        else: b[:, :-1] |= f; b[:, 1:] |= f
    d = nd.distance_transform_edt(~b).astype(np.float32)
    return d.reshape(TH, 2, TW, 2).mean((1, 3)) / 2

# ------------------------------------------------ kabartma gölgesi: 5 yönlü, KB ağırlıklı + göreli yükselti
def kabartma():
    px = (DOGU - BATI) * KM_LAT * 1000 * COS0 / TW
    top = np.zeros_like(h, np.float32)
    for olcek, pay_ in ((1.0, .55), (3.5, .45)):
        a = nd.gaussian_filter(hd, olcek)
        gy, gx = np.gradient(a, px)
        z = 4.0 if olcek < 2 else 7.0
        nx_, ny_ = -gx * z, -gy * z; u = np.sqrt(nx_ ** 2 + ny_ ** 2 + 1)
        for az, ag in ((315, .42), (285, .18), (345, .18), (240, .11), (30, .11)):
            t = np.radians(az); al = np.radians(42)
            v = (np.cos(al) * (np.sin(t) * nx_ - np.cos(t) * ny_) + np.sin(al)) / u
            top += (pay_ * ag * v).astype(np.float32)
    duz = np.sin(np.radians(42))
    vadi = (nd.gaussian_filter(hd, 2) - nd.gaussian_filter(hd, 14)) / 900
    v = (top - duz) * 1.15 + np.clip(vadi, -.35, .35) * .5
    return np.clip(128 + 127 * np.tanh(v * 1.5), 0, 255).astype(np.uint8)

with ThreadPoolExecutor(3) as ex:
    f1, f2, f3 = ex.submit(kara_mesafe), ex.submit(sinir_mesafe), ex.submit(kabartma)
    (KM_, IC2), SM, KB = f1.result(), f2.result(), f3.result()
b8 = lambda d, k: np.clip(128 + d * k, 0, 255).astype(np.uint8)
maske = np.stack([b8(KM_, 12), np.clip(SM * 16, 0, 255).astype(np.uint8), np.clip(gol * 255, 0, 255).astype(np.uint8)], -1)
Image.fromarray(KB).save(ARA / "kabartma.webp", quality=80, method=4)
Image.fromarray(ID2[1::2, 1::2]).save(ARA / "ilno.png", optimize=True)
# risk dokusu: kıyıda beyaza sızmaması için kara dışı en yakın kara değeriyle dolar
ix = nd.distance_transform_edt(~kara, return_distances=False, return_indices=True)
Rd = nd.gaussian_filter(R[tuple(ix)], .6)
Image.fromarray(np.clip(Rd * 2.55, 0, 255).round().astype(np.uint8)).save(ARA / "risk.png", optimize=True)
q = np.clip(hg * 10, 0, 65535).astype(np.uint16)                # 0,1 m
Image.fromarray(np.stack([q >> 8, q & 255, q * 0], -1).astype(np.uint8)).save(ARA / "yukseklik.png", optimize=True)

# ------------------------------------------------ yan duvar: dış sınırın sıfır düzeyi (yürüyen kareler)
def duvar():
    """Kara mesafesi alanının sıfır eğrisi: üst yüzeyin kesildiği eğriyle birebir aynı. Parça listesi (x0,y0,x1,y1), kara solda."""
    d = nd.gaussian_filter(KM_, .7)[::1]
    a, b, c, e = d[:-1, :-1], d[:-1, 1:], d[1:, 1:], d[1:, :-1]
    kod = (a > 0) * 1 + (b > 0) * 2 + (c > 0) * 4 + (e > 0) * 8
    r, k = np.nonzero((kod > 0) & (kod < 15)); kod = kod[r, k]
    A_, B_, C_, E_ = (v[r, k] for v in (a, b, c, e))
    t = lambda p, q: p / np.where(p == q, 1, p - q)
    kn = [np.c_[k + t(A_, B_), r], np.c_[k + 1, r + t(B_, C_)], np.c_[k + t(E_, C_), r + 1], np.c_[k, r + t(A_, E_)]]   # üst sağ alt sol
    tablo = {1: [(3, 0)], 2: [(0, 1)], 4: [(1, 2)], 8: [(2, 3)], 3: [(3, 1)], 6: [(0, 2)], 12: [(1, 3)], 9: [(2, 0)],
             14: [(0, 3)], 13: [(1, 0)], 11: [(2, 1)], 7: [(3, 2)], 5: [(3, 0), (1, 2)], 10: [(0, 1), (2, 3)]}
    out = []
    for kk, cift in tablo.items():
        m = kod == kk
        for p, q in cift: out.append(np.c_[kn[p][m], kn[q][m]])
    return np.concatenate(out), d
dv, dsm = duvar()
# aynı eğri dokuda da kullanılsın: R kanalı yumuşatılmış mesafeyle yazılır
maske[..., 0] = b8(dsm, 12); Image.fromarray(maske).save(ARA / "maske.png", optimize=True)
np.clip((dv + .5) / [TW, TH, TW, TH] * 65535, 0, 65535).astype("<u2").tofile(ARA / "duvar.bin")

# ------------------------------------------------ bitki modelleri: gerçek örtüden, seyreltilmiş ızgara
rng = np.random.default_rng(7)
orm = nd.uniform_filter((w == 10).astype(np.float32), 9); cal = nd.uniform_filter((w == 20).astype(np.float32), 9)
adim = 2.6 / KM_LAT                                               # ~2,6 km aralık
gyy, gxx = np.arange(GUNEY, KUZEY, adim), np.arange(BATI, DOGU, adim / COS0)
X, Y = np.meshgrid(gxx, gyy); X = X + (np.arange(len(gyy))[:, None] % 2) * adim / COS0 / 2
X = (X + rng.uniform(-.33, .33, X.shape) * adim / COS0).ravel(); Y = (Y + rng.uniform(-.33, .33, Y.shape) * adim).ravel()
i = (X > BATI) & (X < DOGU) & (Y > GUNEY) & (Y < KUZEY); X, Y = X[i], Y[i]
rr, cc = ((KUZEY - Y) / WC).astype(int).clip(0, w.shape[0] - 1), ((X - BATI) / WC).astype(int).clip(0, w.shape[1] - 1)
tx, ty = ((X - BATI) / (DOGU - BATI) * TW).astype(int).clip(0, TW - 1), ((KUZEY - Y) / (KUZEY - GUNEY) * TH).astype(int).clip(0, TH - 1)
yk = hd[ty, tx]; o, ck = orm[rr, cc], cal[rr, cc]
ic = (dsm[ty, tx] > 1.5) & (gol[ty, tx] < .2)
# tür kuralı (temsili): WorldCover tür ayırmaz, coğrafya ve yükselti ile atanır
karadeniz = (Y > 40.55 - .0 * X) & (X > 30.2) | (Y > 41.2) & (X <= 30.2) | (Y > 40.35) & (X > 36.5)
akdeniz = ~karadeniz & ((Y < 37.75) & (X < 37.2) | (X < 29.3) & (Y < 40.4))
doguk = karadeniz & (X > 38.3)
tur = np.full(len(X), 255)
p = rng.random(len(X))
agacli = ic & (p < np.clip((o - .15) / .55, 0, 1))
tur[agacli] = 1                                                    # yayvan yapraklı: varsayılan (meşe, kayın)
tur[agacli & akdeniz & (yk < 1900)] = 0                            # kızılçam (üst kuşakta karaçam/sedir de iğne yapraklı)
tur[agacli & ~karadeniz & ~akdeniz & (X < 35) & (rng.random(len(X)) < .45)] = 0
tur[agacli & doguk & (yk > 900)] = 2                               # ladin
tur[agacli & karadeniz & ~doguk & (yk > 1300)] = 2                 # köknar/sarıçam kuşağı, aynı sivri model
maki = ic & akdeniz & (yk < 900) & ((ck > .12) | (o > .08) & (o < .42)) & (rng.random(len(X)) < .6)
tur[maki] = 3
s = np.flatnonzero(tur < 255); rng.shuffle(s)
np.concatenate([(tx_ * 65535).astype("<u2").view("u1") for tx_ in ((X[s] - BATI) / (DOGU - BATI), (KUZEY - Y[s]) / (KUZEY - GUNEY))] + [tur[s].astype("u1")]).tofile(ARA / "bitki.bin")
print("bitki", len(s), np.bincount(tur[s]))

# ------------------------------------------------ gözetleme kuleleri: en yüksek skorlu, birbirinden uzak tepeler
lon, lat = merkezler(); kul = []
Sy = nd.gaussian_filter(np.where(kara, S, 0), 3)
for j in np.argsort(-Sy, axis=None):
    a, b = np.unravel_index(j, Sy.shape); x0, y0 = lon[b], lat[a]
    if all(np.hypot((x0 - x1) * COS0, y0 - y1) * KM_LAT > 85 for x1, y1 in kul): kul.append((x0, y0))
    if len(kul) == 12: break
kul2 = []
for x0, y0 in kul:                                                 # 8 km içindeki en yüksek noktaya taşı
    m = (np.hypot((LO - x0) * COS0, LA - y0) * KM_LAT < 8) & (dsm > 6); j = np.argmax(np.where(m, hd, -1))
    kul2.append([round(float(LO.flat[j]), 4), round(float(LA.flat[j]), 4)])

# ------------------------------------------------ yangın noktaları
yn = Z["nyil"] - 2021
np.concatenate([((Z["nlon"] - BATI) / (DOGU - BATI) * 65535).astype("<u2").view("u1"), ((KUZEY - Z["nlat"]) / (KUZEY - GUNEY) * 65535).astype("<u2").view("u1"),
                yn.astype("u1"), np.clip(np.sqrt(Z["nfrp"]) * 8, 0, 255).astype("u1")]).tofile(ARA / "yangin.bin")

# ------------------------------------------------ il meta: etiket noktası (ilin en iç noktası) ve kutu
ID1 = ID2[1::2, 1::2]; pmeta = []
for i, sl in enumerate(nd.find_objects(ID1, 81), 1):
    m = np.pad(ID1[sl] == i, 1); d = nd.distance_transform_edt(m)[1:-1, 1:-1]
    a, b = np.unravel_index(np.argmax(d), d.shape)
    pmeta.append(dict(m=[round((sl[1].start + b + .5) / TW, 5), round((sl[0].start + a + .5) / TH, 5)],
                      k=[round(v, 4) for v in (sl[1].start / TW, sl[0].start / TH, sl[1].stop / TW, sl[0].stop / TH)]))
json.dump(dict(tw=TW, th=TH, gx=GX, gy=GY, bati=BATI, dogu=DOGU, kuzey=KUZEY, guney=GUNEY, bitki=len(s), nokta=len(yn),
               kule=kul2, il=pmeta, en_km=round((DOGU - BATI) * KM_LAT * COS0, 1)), open(ARA / "meta.json", "w"))
print("duvar parçası", len(dv), "kuleler", kul2, "en yüksek", hg.max())
for f in sorted(ARA.iterdir()): print(f"{f.name:18s}{f.stat().st_size/1e6:7.2f} MB")
