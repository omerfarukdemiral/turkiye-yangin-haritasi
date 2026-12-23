"""1. adım: su maskesi, ülke sınıfı, yükseklik, güneş ufku ve gökyüzü görünürlüğü -> ara/v2/*.npy

su.npy      uint8 (6000,15000)  0 kara, 1 göl/akarsu, 2 deniz          (NDWI, uydu çözünürlüğü)
kiyi.npy    uint8               kıyıya işaretli uzaklık, 128 = kıyı, ±8 uydu pikseli
ulke.npy    float32 200 px/derece, komşu karaya işaretli uzaklık (km), + = Türkiye ve denizi
yuk.npy     float32 (3073,7681) yüzey yüksekliği (m): deniz 0, göller düz   (deniz derinliği: 1b_derin.py)
ufuk.npy    float32             güneş yönündeki en yüksek ufkun tanjantı      | gok.npy gökyüzü görünürlüğü (0-1)"""
import time
from ortak import *
t0 = time.time(); yaz = lambda *a: print(f"[{time.time()-t0:5.0f} sn]", *a, flush=True)

a = np.load(VERI / "uydu/s2_rgbnir.npy", mmap_mode="r")
H, W = NY * S, NX * S
G, N, R = (np.asarray(a[..., k]).astype(np.float32) for k in (1, 3, 0)); yok = (G == 0) | (N == 0)
yaz("uydu okundu, boş oran", yok.mean())

# ---------------------------------------------------------------- yükseklik
m, pik = z9()
lon, lat = dugum(Y); PY, PX = pik(lon[None, :], lat[:, None])
hraw = nd.map_coordinates(m, np.broadcast_arrays(PY.reshape(-1, 1), PX.reshape(1, -1)), order=3, mode="nearest").astype(np.float32)
def disari(h, lon, lat):                                             # z9 karolarının dışı: güneydoğu düz kara, gerisi deniz
    LO, LA = np.meshgrid(lon, lat, sparse=True); d = (LA < 35.47) | (LA > 42.54) | (LO < 25.32)
    kr = (LO > 35.75) & (LA < 37) | (LO > 41.4) & (LA > 42) | (LO < 27.6) & (LA > 40.97); h[d & kr] = np.maximum(h[d & kr], 5); h[d & ~kr] = -2000
disari(hraw, lon, lat)
lo, la = merkez(S); py, px = pik(lo[None, :], la[:, None])
hs = nd.map_coordinates(m, np.broadcast_arrays(py.reshape(-1, 1), px.reshape(1, -1)), order=1, mode="nearest", output=np.float32); disari(hs, lo, la)
yaz("yükseklik örneklendi", hraw.min(), hraw.max())

# ---------------------------------------------------------------- su
et, n = nd.label(yok); al = np.bincount(et.ravel()); kot_ = nd.mean(hs, et, np.arange(n + 1))
buyuk = (al > 20000) | (al > 250) & (kot_ < 2); buyuk[0] = False
dis = buyuk[et]                                                     # uydunun hiç görmediği açık deniz ya da komşu kara
su = ((G - N) / np.maximum(G + N, 1) > .02) & (N < 1700) & (R < 2600) & ~yok
su |= dis & (hs <= 0)
# uydunun boş ya da karanlık bıraktığı koylar: OSM kıyısının dışında kalan ve WorldCover'ın da su dediği piksel sudur (kaba yükseklik burada kıyı dağını taşırır, kullanılmaz)
koy = ~ilce_raster(BATI, KUZEY, H, W, S) & ortu_su().repeat(2, 0).repeat(2, 1) & (yok | (N < 1000)) & (hs < 150); su |= koy
su = nd.binary_closing(np.pad(su, 2), iterations=1)[2:-2, 2:-2] & ~(~su & (N > 2200))
et, n = nd.label(su, np.ones((3, 3))); al = np.bincount(et.ravel())
dy = np.bincount(et.ravel(), weights=(dis & su).ravel()); deniz = dy > 0; deniz[0] = False
az = al < 12; az[0] = True
S_ = np.zeros((H, W), np.uint8); S_[su & ~az[et]] = 1; S_[deniz[et]] = 2
# denizle uydu üzerinden bağı kopmuş, ama deniz seviyesinin altındaki parçalar (Marmara koyları)
ort = nd.mean(hs, et, np.arange(n + 1)); alcak = (ort < -3) & (al > 400); alcak[0] = False; S_[alcak[et]] = 2
et2, n2 = nd.label(koy & (S_ == 1)); S_[et2 > 0] = 2; del et2
yaz("su", n, "deniz oranı", (S_ == 2).mean(), "göl oranı", (S_ == 1).mean())
np.save(C / "su.npy", S_)
ic = S_ > 0
d = np.zeros((H, W), np.uint8); P = 24
for y in range(0, H, S):                                            # bant bant: bellek
    s0, s1 = max(0, y - P), min(H, y + S + P); b = ic[s0:s1]
    u = nd.distance_transform_edt(~b).astype(np.float32) - nd.distance_transform_edt(b).astype(np.float32); u -= np.sign(u) * .5
    u = nd.gaussian_filter(np.clip(u, -12, 12), .8)
    d[y:y + S] = np.clip(128 + u / 8 * 127, 1, 255)[y - s0:y - s0 + S]
np.save(C / "kiyi.npy", d); yaz("kıyı uzaklığı")

# ---------------------------------------------------------------- ülke sınıfı: Türkiye karası mı, komşu mu (375 px/derece)
k2 = 2; o2 = S // k2
tr = raster(o2); kara = S_[::k2, ::k2] != 2
uz = nd.distance_transform_edt(~tr).astype(np.float32) / o2 * KM
dis_kara = kara & ~tr; et, n = nd.label(dis_kara, np.ones((3, 3)))
en = np.asarray(nd.maximum(uz, et, np.arange(n + 1))); enaz = np.asarray(nd.minimum(uz, et, np.arange(n + 1)))
bizim = (en < 2.5) & (enaz < .6); bizim[0] = False                   # yalnız poligonun kıyıda kaçırdığı şeritler
sinif = np.zeros(kara.shape, np.uint8); sinif[kara & tr] = 1; sinif[bizim[et]] = 1; tek = np.bincount(et.ravel()) < 6; sinif[dis_kara & ~bizim[et] & ~tek[et]] = 2          # tek tük piksel komşu ülke sayılmaz
et2, n2 = nd.label(sinif == 1); al2 = np.bincount(et2.ravel())
ix = nd.distance_transform_edt(sinif == 0, return_distances=False, return_indices=True); T = sinif[tuple(ix)] == 1; del ix
u = nd.distance_transform_edt(T).astype(np.float32) - nd.distance_transform_edt(~T).astype(np.float32)
u = nd.gaussian_filter(np.clip(u / o2 * KM, -40, 40), 1.2)
np.save(C / "ulke.npy", yeniden(u, NY * 200, NX * 200)); np.save(C / "sinif.npy", sinif); yaz("ülke sınıfı")

# ---------------------------------------------------------------- yüzey yüksekliği: deniz 0, göl düz
def dugume(b):                                                       # uydu maskesinin yükseklik düğümlerindeki payı
    LY, LX = np.meshgrid(np.arange(NY * Y + 1) / Y * S - .5, np.arange(NX * Y + 1) / Y * S - .5, indexing="ij", sparse=True)
    return nd.map_coordinates(nd.uniform_filter(b.astype(np.float32), 3), np.broadcast_arrays(LY, LX), order=1, mode="nearest", output=np.float32)
den = dugume(S_ == 2)
h = np.maximum(hraw, 1.5); h = np.where(den > .5, 0, np.where(den > .02, h * (1 - .6 * den), h))
et, n = nd.label(S_ == 1); al = np.bincount(et.ravel()); say = 0
gm = np.zeros_like(h, bool)
for i, sl in enumerate(nd.find_objects(et), 1):
    if al[i] < 60: continue
    b = et[sl] == i; kot = np.percentile(hs[sl][b], 35)
    y0, y1, x0, x1 = [int(v) for v in ((sl[0].start) * Y / S - 1, sl[0].stop * Y / S + 2, sl[1].start * Y / S - 1, sl[1].stop * Y / S + 2)]
    y0, x0 = max(y0, 0), max(x0, 0); jy = np.arange(y0, min(y1, h.shape[0])); jx = np.arange(x0, min(x1, h.shape[1]))
    qy = np.clip((jy / Y * S).astype(int) - sl[0].start, -1, b.shape[0]); qx = np.clip((jx / Y * S).astype(int) - sl[1].start, -1, b.shape[1])
    bb = nd.binary_dilation(np.pad(b, 1))[np.ix_(np.clip(qy + 1, 0, b.shape[0] + 1), np.clip(qx + 1, 0, b.shape[1] + 1))]
    p = h[np.ix_(jy, jx)]
    if b.sum() / b.size < .12 and hs[sl][b].std() > 25: continue      # akarsu: düzlenmez
    say += 1; p[bb] = kot; h[np.ix_(jy, jx)] = p
np.save(C / "yuk.npy", h); yaz("düzlenen göl", say, "en yüksek", h.max())

# ---------------------------------------------------------------- ufuk ve gökyüzü
HX, HY = KM * COS0 * 1000 / Y, KM * 1000 / Y                         # düğüm aralığı, metre
def ufuk(alan, hx, hy, az, uzak):
    e, k = np.sin(np.radians(az)), np.cos(np.radians(az)); en = np.zeros_like(alan)
    for u in uzak: en = np.maximum(en, (nd.shift(alan, (k * u / hy, -e * u / hx), order=1, mode="nearest") - alan) / u)
    return en
uzaklar = np.r_[np.arange(1, 12) * 230., 2530 * 1.13 ** np.arange(1, 21)]
from concurrent.futures import ThreadPoolExecutor
with ThreadPoolExecutor(6) as ex:
    np.save(C / "ufuk.npy", np.maximum.reduce(list(ex.map(lambda k: ufuk(h, HX, HY, GUNES_AZ, uzaklar[k::6]), range(6)))))
yaz("güneş ufku, erişim", uzaklar[-1])
h2 = h[::2, ::2]; g = np.zeros_like(h2)
def yon(az): t = 2.2 * ufuk(h2, HX * 2, HY * 2, az, (500, 1000, 1700, 2800, 4500, 7500)); return 1 - t / np.sqrt(1 + t * t)
from concurrent.futures import ThreadPoolExecutor
with ThreadPoolExecutor(5) as ex:
    for v in ex.map(yon, range(0, 360, 36)): g += v
g /= 10; np.save(C / "gok.npy", nd.zoom(g, (h.shape[0] / g.shape[0], h.shape[1] / g.shape[1]), order=1)[:h.shape[0], :h.shape[1]])
yaz("bitti")
im = lambda x, ad: Image.fromarray(np.clip(x, 0, 255).astype(np.uint8)).save(C / ad)
im(np.stack([S_[::8, ::8] * 127, kucult(sinif * 100., 4)[:750, :1875], d[::8, ::8]], -1), "g_maske.png")
q = np.load(C / "ufuk.npy"); im(np.hstack([255 - q[2200:3000, 600:1400] * 500, g[1100:1500, 300:700].repeat(2, 0).repeat(2, 1) * 255]), "g_ufuk.png")
