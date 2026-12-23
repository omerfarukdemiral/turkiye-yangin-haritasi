"""2. adım: Sentinel-2 yansıtımından güneş gölgesi arındırılmış doğal renk -> ara/v2/renk.npy (uint8 sRGB, 6000x15000x3).

Hücre hücre, paralel: boşluk doldurma, atmosfer payını çıkarma, topografik düzeltme (uydu geçişindeki
güneydoğu güneşinin gölgesi), parlak uçta yumuşak omuz, hafif keskinleştirme. Kullanım: 2_renk.py [önizleme]"""
import sys, time
from concurrent.futures import ProcessPoolExecutor
from ortak import *
P = 48
SZ, SA = np.radians(32), np.radians(150)                             # yaz geçişinin ortalama güneşi


def hucre(k):
    x, y = k
    a = np.load(VERI / "uydu/s2_rgbnir.npy", mmap_mode="r"); su = np.load(C / "su.npy", mmap_mode="r"); h = np.load(C / "yuk.npy", mmap_mode="r")
    y0, y1, x0, x1 = max(0, y * S - P), min(NY * S, y * S + S + P), max(0, x * S - P), min(NX * S, x * S + S + P)
    r = np.asarray(a[y0:y1, x0:x1]).astype(np.float32) / 10000; w = np.asarray(su[y0:y1, x0:x1])
    yok = (r <= 0).any(-1); kaynak = ~yok & (w != 2)
    if kaynak.sum() < 50: return
    # denizin altı ve boşluklar en yakın kara rengiyle dolar: kıyıda sızma ve dikiş kalmaz
    ix = nd.distance_transform_edt(~kaynak, return_distances=False, return_indices=True); dolu = r[tuple(ix)]
    yum = np.stack([nd.gaussian_filter(dolu[..., c], 4) for c in range(4)], -1)
    dolu = np.where(kaynak[..., None], dolu, yum)
    # topografik düzeltme (C yöntemi): parlaklık güneşe dik bileşenden arındırılır
    jy, jx = np.meshgrid((np.arange(y0, y1) + .5) / S * Y, (np.arange(x0, x1) + .5) / S * Y, indexing="ij")
    ky, kx = int(jy[0, 0]) - 3, int(jx[0, 0]) - 3; ky, kx = max(ky, 0), max(kx, 0)
    hh = nd.gaussian_filter(np.asarray(h[ky:int(jy[-1, 0]) + 5, kx:int(jx[0, -1]) + 5]), .7)
    gy, gx = np.gradient(hh, KM * 1000 / Y, KM * COS0 * 1000 / Y)
    gx, gy = (nd.map_coordinates(q, [jy - ky, jx - kx], order=1, mode="nearest") for q in (gx, gy))
    i = (np.cos(SZ) + np.sin(SZ) * (-gx * np.sin(SA) + gy * np.cos(SA))) / np.sqrt(1 + gx * gx + gy * gy)
    kat = np.clip((np.cos(SZ) + .42) / (np.clip(i, 0, 1) + .42), .75, 1.7)
    ndvi = (dolu[..., 3] - dolu[..., 0]) / np.maximum(dolu[..., 3] + dolu[..., 0], 1e-3)
    kar = np.clip((dolu[..., 2] - .22) / .2, 0, 1)
    c = np.maximum(dolu[..., :3] - np.array([.004, .010, .013], np.float32), .002)
    c *= (1 + (kat - 1) * (1 - .6 * kar) * (w == 0))[..., None]
    # tek piksellik benek: mozaik 10 m'lik piksellerden seyrek örneklenmiş; hafif yumuşatma + aykırıyı kırpma
    halka = np.array([[1, 1, 1], [1, 0, 1], [1, 1, 1]], bool)
    c = np.stack([np.clip(c[..., q], nd.minimum_filter(c[..., q], footprint=halka), nd.maximum_filter(c[..., q], footprint=halka)) for q in range(3)], -1); c = .8 * c + .2 * np.stack([nd.gaussian_filter(c[..., q], .8) for q in range(3)], -1)
    # doygunluk: bitki yeşili ile toprak ayrışsın, toprak kızılı risk kırmızısına yaklaşmasın
    L = (c @ np.array([.25, .65, .10], np.float32))[..., None]; yes = np.clip((ndvi - .3) / .35, 0, 1)[..., None]
    c = np.maximum(L + (c - L) * (.90 - .10 * yes), .001); c[..., 2] *= 1 + .16 * yes[..., 0]; c[..., 0] *= 1 - .07 * yes[..., 0]; c[..., 0] *= 1 - .04 * (1 - yes[..., 0])
    c *= 2.05; t = c.max(-1, keepdims=True); c *= np.where(t > .5, (.5 + .47 * (1 - np.exp(-(t - .5) / .47))) / t, 1)
    o = np.load(C / "renk.npy", mmap_mode="r+")
    s = np.s_[y * S - y0:y * S - y0 + S, x * S - x0:x * S - x0 + S]
    o[y * S:y * S + S, x * S:x * S + S] = (srgb(c[s]) * 255 + .5).astype(np.uint8)


if __name__ == "__main__":
    t0 = time.time()
    o = np.lib.format.open_memmap(C / "renk.npy", mode="w+", dtype=np.uint8, shape=(NY * S, NX * S, 3)); o[:] = 60; o.flush(); del o
    with ProcessPoolExecutor(8) as ex: list(ex.map(hucre, [(x, y) for y in range(NY) for x in range(NX)]))
    o = np.load(C / "renk.npy", mmap_mode="r"); print("renk", round(time.time() - t0, 1), "sn")
    Image.fromarray(np.asarray(o[::8, ::8])).save(C / "g_renk.jpg", quality=90)
    k = lambda lon, lat, n=500: np.asarray(o[int((43 - lat) * S) - n // 2:, int((lon - 25) * S) - n // 2:][:n, :n])
    Image.fromarray(np.vstack([np.hstack([k(28.3, 36.95), k(31.6, 36.9), k(33.4, 38.6)]), np.hstack([k(41.1, 40.8), k(30.5, 37.9), k(38.8, 37.2)])])).save(C / "g_kesit.jpg", quality=92)
