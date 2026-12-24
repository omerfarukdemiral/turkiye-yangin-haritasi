"""Yola uzaklık: ara/yol/*.npz -> ara/yol/uzak.npy (metre, 375 piksel/derece, ortak çerçeve). Uzaklık 58 x 74 m ızgarada, düz çizgiyle ölçülür; arazi ve engel hesaba katılmaz."""
import sys
from multiprocessing import Pool
from ortak import *
Q, PAY = 1500, 450                                                   # piksel/derece, hücrenin çevresinden okunan pay (0,3 derece)
AD = sys.argv[1:] or ["osm"]
def yukle():
    b = [np.load(ARA / f"yol/{a}.npz") for a in AD]; lon = np.concatenate([x["lon"] for x in b]) / 1e7; lat = np.concatenate([x["lat"] for x in b]) / 1e7
    k = [0] + [len(x["lon"]) for x in b]; son = np.zeros(len(lon), bool)
    for x, o in zip(b, np.cumsum(k)): son[x["bas"][1:] - 1 + o] = True
    return lon, lat, son
def parca(a):
    x, y = a; g = BATI + x - PAY / Q; k = KUZEY - y + PAY / Q; n = Q + 2 * PAY
    i = np.flatnonzero(~SON & (LON > g - .05) & (LON < g + n / Q + .05) & (LAT < k + .05) & (LAT > k - n / Q - .05)); m = np.zeros((n, n), bool)
    if len(i):
        x0, y0, x1, y1 = (LON[i] - g) * Q, (k - LAT[i]) * Q, (LON[i + 1] - g) * Q, (k - LAT[i + 1]) * Q; s = np.ceil(np.maximum(abs(x1 - x0), abs(y1 - y0)) * 1.5).astype(int) + 1
        j = np.repeat(np.arange(len(i)), s); t = (np.arange(len(j)) - np.repeat(np.cumsum(s) - s, s)) / np.maximum(s[j] - 1, 1); px = (x0[j] + (x1 - x0)[j] * t).astype(int); py = (y0[j] + (y1 - y0)[j] * t).astype(int)
        q = (px >= 0) & (py >= 0) & (px < n) & (py < n); m[py[q], px[q]] = True
    if not m.any(): return a, np.full((375, 375), 30000, np.float32)
    d = nd.distance_transform_edt(~m, sampling=(KM * 1000 / Q, KM * 1000 / Q * np.cos(np.radians(KUZEY - y - .5)))).astype(np.float32); return a, kucult(d[PAY:-PAY, PAY:-PAY], 4)
if __name__ == "__main__":
    import multiprocessing as mp
    LON, LAT, SON = yukle(); v = json.load(open(VAR / "veri.json"))["hucre"]; o = np.full((NY * 375, NX * 375), 30000, np.float32)
    with mp.get_context("fork").Pool(5) as p:
        for (x, y), d in p.imap_unordered(parca, [tuple(map(int, h.split("_"))) for h in v]): o[y * 375:y * 375 + 375, x * 375:x * 375 + 375] = d
    np.save(ARA / f"yol/uzak-{'-'.join(AD)}.npy", o); print(AD, "bitti")
