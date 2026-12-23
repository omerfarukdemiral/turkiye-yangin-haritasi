"""1b: deniz derinliği (boş kalan z9 parçaları komşu derinlikten doldurulur) ve Türkiye karasına uzaklık.
derin.npy float32 100 px/derece (m) | uzak.npy float32 100 px/derece (km, kıyıdan/sınırdan dışa)"""
from ortak import *
Q = 100
m, pik = z9(); lo, la = merkez(Q); py, px = pik(lo[None, :], la[:, None])
h = nd.map_coordinates(nd.uniform_filter(m, 3), np.broadcast_arrays(py.reshape(-1, 1), px.reshape(1, -1)), order=1, mode="nearest", output=np.float32)
su = np.load(C / "su.npy", mmap_mode="r"); den = yeniden((np.asarray(su) == 2).astype(np.float32), NY * Q, NX * Q) > .5
LO, LA = np.meshgrid(lo, la); kaps = (LA > 35.5) & (LA < 42.5) & (LO > 25.35)
kiyi = nd.distance_transform_edt(den) / Q * KM * .88                    # km
bilinen = den & kaps & ((h < -3) | (kiyi < 1.5))
d = np.where(bilinen, np.maximum(-h, 1), 0).astype(np.float32); w = bilinen.astype(np.float32); dolu = np.zeros_like(d); kalan = np.ones_like(d)
for s in (3, 8, 20, 50, 120):                                          # ince ölçekte bilinmeyen, kaba ölçekten dolar
    a, b = nd.gaussian_filter(d, s), nd.gaussian_filter(w, s); g = np.clip(b * 6, 0, 1); dolu += kalan * g * a / np.maximum(b, 1e-4); kalan *= 1 - g
karis = nd.gaussian_filter(w, 3); karis = np.clip((karis - .5) * 2, 0, 1)
son = np.where(den, karis * d + (1 - karis) * np.minimum(dolu, 40 + kiyi * 45), 0)
ix = nd.distance_transform_edt(~den, return_distances=False, return_indices=True)
np.save(C / "derin.npy", nd.gaussian_filter(son[tuple(ix)], 1.2).astype(np.float32))
s = np.load(C / "sinif.npy", mmap_mode="r"); tr = yeniden((np.asarray(s) == 1).astype(np.float32), NY * Q, NX * Q) > .5
yy = nd.distance_transform_edt(~tr, sampling=(KM / Q, KM * COS0 / Q)); np.save(C / "uzak.npy", nd.gaussian_filter(yy, 4).astype(np.float32))
print("derinlik", son[den].min(), np.median(son[den]), son.max(), "doldurulan pay", (den & kaps & ~bilinen).sum() / den.sum())
Image.fromarray(np.vstack([np.clip(np.sqrt(son / 3500) * 255, 0, 255), np.clip(yy, 0, 255)]).astype(np.uint8)).save(C / "g_derin.png")
