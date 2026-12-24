"""Microsoft RoadDetections (Bing uydu ve hava görüntüsü, Nisan 2025, ODbL) -> ara/yol/ms.npz: OSM'de olmayan yol parçaları, sınıf 5.
Bir parça, OSM yolundan 25 m'den uzaklaşıp en az 80 m boyunca uzak kalıyorsa alınır; bağlantı görünsün diye uçları OSM'ye 12 m kalana kadar sürer. Rayların 20 m yakını atılır.
Kullanım: 16_yol_uydu.py  (önce 13_yol_oku.py ve 13_yol_oku.py demiryolu)"""
import zipfile, io, multiprocessing as mp
from ortak import *
Q, PAY = 10000, 60; UZ, YAKIN, EN_AZ, ADIM = 25, 12, 80, 12           # Q: piksel/derece (~11 m)
def satirlar():
    X, Y_, G, n = [], [], [], [0]
    with zipfile.ZipFile(VERI / "msyol/Western_Asia.zip") as z:
        for a in z.namelist():
            if a.endswith("/"): continue
            with z.open(a) as f:
                for s in io.BufferedReader(f, 1 << 20):
                    if not s.startswith(b"TUR\t"): continue
                    o = json.loads(s[4:]); g = o["geometry"]; w = float((o.get("properties") or {}).get("WidthMeters") or 0)
                    for c in [g["coordinates"]] if g["type"] == "LineString" else g["coordinates"]:
                        if len(c) < 2: continue
                        X += [q[0] for q in c]; Y_ += [q[1] for q in c]; G.append(w); n.append(len(X))
    return np.array(X), np.array(Y_), np.array(G, np.float32), np.array(n)
def ciz(ad, g, k, w):
    lon, lat, son = H[ad]; i = np.flatnonzero(~son & (lon > g - .03) & (lon < g + w / Q + .03) & (lat < k + .03) & (lat > k - w / Q - .03)); m = np.ones((w, w), bool)
    if len(i):
        x0, y0, x1, y1 = (lon[i] - g) * Q, (k - lat[i]) * Q, (lon[i + 1] - g) * Q, (k - lat[i + 1]) * Q; s = np.ceil(np.maximum(abs(x1 - x0), abs(y1 - y0)) * 1.4).astype(int) + 1
        j = np.repeat(np.arange(len(i)), s); t = (np.arange(len(j)) - np.repeat(np.cumsum(s) - s, s)) / np.maximum(s[j] - 1, 1); px, py = (x0[j] + (x1 - x0)[j] * t).astype(int), (y0[j] + (y1 - y0)[j] * t).astype(int); q = (px >= 0) & (py >= 0) & (px < w) & (py < w); m[py[q], px[q]] = False
    return m
def parca(a):
    x, y, idx = a; g, k, w = BATI + x / 4 - PAY / Q, KUZEY - y / 4 + PAY / Q, Q // 4 + 2 * PAY; or_ = (KM * 1000 / Q, KM * 1000 / Q * np.cos(np.radians(k - .125))); o = []
    for ad in ("osm", "demiryolu"):
        m = ciz(ad, g, k, w); d = np.minimum(nd.distance_transform_edt(m, sampling=or_), 999) if not m.all() else np.full(m.shape, 999.); o.append(d[((k - PLA[idx]) * Q).astype(int), ((PLO[idx] - g) * Q).astype(int)].astype(np.float32))
    return idx, *o
if __name__ == "__main__":
    ham = ARA / "yol/ms-ham.npz"
    if not ham.exists(): np.savez(ham, **dict(zip(("lon", "lat", "en", "bas"), satirlar())))
    z = np.load(ham); lon, lat, en, bas = (z[k] for k in ("lon", "lat", "en", "bas")); s = np.repeat(np.arange(len(en)), np.diff(bas)); print(len(en), "yol", len(lon), "köşe; genişlik yüzdelikleri", np.percentile(en, [5, 50, 95]))
    # ADIM metrede bir nokta
    d = np.hypot(np.diff(lon) * KM * 1000 * np.cos(np.radians(lat[1:])), np.diff(lat) * KM * 1000); d[s[1:] != s[:-1]] = 0; n = np.r_[np.maximum(np.ceil(d / ADIM), 1).astype(int), 1]; k = np.repeat(np.arange(len(lon)), n); t = (np.arange(len(k)) - np.repeat(np.cumsum(n) - n, n)) / n[k]; e = np.minimum(k + 1, len(lon) - 1); t = np.where(s[e] == s[k], t, 0)
    PLO, PLA, PS = lon[k] + (lon[e] - lon[k]) * t, lat[k] + (lat[e] - lat[k]) * t, s[k]; ic = (PLO > BATI) & (PLO < DOGU - .001) & (PLA < KUZEY) & (PLA > GUNEY + .001); print("toplam %.0f km, %d nokta" % (d.sum() / 1000, len(PLO)))
    H = {}
    for ad in ("osm", "demiryolu"): a = np.load(ARA / f"yol/{ad}.npz"); son = np.zeros(len(a["lon"]), bool); son[a["bas"][1:] - 1] = True; H[ad] = (a["lon"] / 1e7, a["lat"] / 1e7, son)
    q = np.flatnonzero(ic); kr = ((KUZEY - PLA[q]) * 4).astype(int) * 80 + ((PLO[q] - BATI) * 4).astype(int); sr = np.argsort(kr, kind="stable"); q, kr = q[sr], kr[sr]; is_ = [(int(kr[g[0]] % 80), int(kr[g[0]] // 80), q[g]) for g in np.split(np.arange(len(q)), np.flatnonzero(np.diff(kr)) + 1)]
    U, DM = np.zeros(len(PLO), np.float32), np.full(len(PLO), 999, np.float32)
    with mp.get_context("fork").Pool(8) as p:
        for i, a, b in p.imap_unordered(parca, is_, 4): U[i] = a; DM[i] = b
    aday = (U > YAKIN) & (DM > 20); b = np.r_[True, (aday[1:] != aday[:-1]) | (PS[1:] != PS[:-1])]; r = np.cumsum(b) - 1; adim = np.r_[0, np.hypot(np.diff(PLO) * KM * 1000 * np.cos(np.radians(PLA[1:])), np.diff(PLA) * KM * 1000)]; adim[np.r_[True, PS[1:] != PS[:-1]]] = 0
    uzakta = np.bincount(r, adim * (U > UZ)); al = aday & (uzakta[r] >= EN_AZ); print("OSM'ye 25 m'den yakın pay %.3f" % (adim[U <= UZ].sum() / adim.sum()), "| alınan %.0f km" % (adim[al].sum() / 1000))
    rr = r[al]; bb = np.r_[np.flatnonzero(np.r_[True, rr[1:] != rr[:-1]]), len(rr)]; iyi = np.diff(bb) > 1; sec = np.repeat(iyi, np.diff(bb)); 
    np.savez(ARA / "yol/ms.npz", sinif=np.full(iyi.sum(), 5, np.uint8), bas=np.r_[0, np.cumsum(np.diff(bb)[iyi])], lon=np.rint(PLO[al][sec] * 1e7).astype(np.int32), lat=np.rint(PLA[al][sec] * 1e7).astype(np.int32)); print(iyi.sum(), "parça")
