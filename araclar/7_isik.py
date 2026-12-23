"""7. adım: vadi tabanı -> site/varlik/genel/vadi.bin   (hava.js okur; 1_arazi.py çıktısı gerekir, ~5 sn)

961x385 düğüm (48/derece, ~2 km), iki düzlem alt alta (961x770 int16, 4 m ve 1/64 basamak; yuk.bin ile aynı sıkıştırma):
  1. düzlem  vadi tabanının deniz seviyesinden yüksekliği, 4 m basamak
  2. düzlem  pus ağırlığı 0-64: yalnız çevresinde belirgin yükseklik farkı olan yerde 0'dan büyük (ova ve açık deniz 0)
Uzun gölge için ayrıca dosya gerekmez: isik.webp ve k/*_i.webp içindeki ufuk tanjantı güneşin yönü (285) aynı kaldıkça her
güneş yüksekliğinde geçerlidir."""
import gzip, time
from ortak import *
t0 = time.time(); Q = 48
h = np.asarray(np.load(C / "yuk.npy", mmap_mode="r")); den = np.asarray(np.load(C / "su.npy", mmap_mode="r")[::4, ::4]) == 2
# 96/derece kaba yükseklik: önce yumuşat, sonra düğümlerde örnekle
a = nd.gaussian_filter(h, 1.6)[::4, ::4]                                  # 1,16 km x 0,9 km
ay = 111.2 / 96; ax = ay * COS0
pen = lambda km: (2 * int(round(km / ay / 2)) + 1, 2 * int(round(km / ax / 2)) + 1)
taban = nd.minimum_filter(a, size=pen(7)); taban = nd.gaussian_filter(nd.maximum_filter(taban, size=pen(4)), (3.2 / ay / 2, 3.2 / ax / 2))
tepe = nd.gaussian_filter(nd.maximum_filter(a, size=pen(13)), (5 / ay / 2, 5 / ax / 2))
fark = np.clip((nd.gaussian_filter(tepe - taban, (7 / ay, 7 / ax)) - 300) / 900, 0, 1); ag = fark * fark * (3 - 2 * fark)
kara = nd.gaussian_filter(1 - nd.zoom(den.astype(np.float32), (a.shape[0] / den.shape[0], a.shape[1] / den.shape[1]), order=1), 2.2)
ag *= np.clip(kara * 1.35 - .1, 0, 1)
ag = nd.gaussian_filter(ag, 1.5)
q = np.vstack([np.round(taban[::2, ::2] / 4), np.round(ag[::2, ::2] * 64)]).astype(np.int32); assert q.shape == (2 * (NY * Q + 1), NX * Q + 1), q.shape
d = np.ascontiguousarray(np.diff(q, axis=1, prepend=0).astype("<i2")).view("u1").reshape(-1, 2)
p = VAR / "genel/vadi.bin"; p.write_bytes(gzip.compress(np.concatenate([d[:, 0], d[:, 1]]).tobytes(), 9, mtime=0))
print(f"vadi.bin {p.stat().st_size/1e6:.3f} MB, taban {taban.min():.0f}-{taban.max():.0f} m, ağırlığı 0,5'i geçen kara payı {(ag[kara>.9]>.5).mean():.2f}, {time.time()-t0:.1f} sn")
Image.fromarray(np.clip(np.vstack([taban / 12, ag * 255]), 0, 255).astype(np.uint8)).save(C / "g_vadi.png")
