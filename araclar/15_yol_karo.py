"""Yol karoları: ara/yol/*.npz -> site/varlik/y/{4,1,0}/X_Y.bin ve y/dizin.json; uzaklık dokusu y/uzak.webp; ilçe özeti y/ilce.json.
Düzey 4: çeyrek derece, bütün yollar. Düzey 1: bir derece, sokaklar dışında bütün yollar. Düzey 0: ülke, ana yol.
Karo (gzip): int32 şerit, köşe; uint16 şerit uzunlukları (alt, üst bayt düzlemi); uint8 sınıf; x, sonra y: şerit içi fark, uint16 (alt, üst bayt düzlemi).
Konum = (q / 32768 * 1,25 - 0,125) x karo boyu, kuzeybatı köşeden. Kullanım: 15_yol_karo.py osm [ms ...]  (14_yol_uzak.py aynı adlarla önce çalışmalı)"""
import gzip, shutil, sys
from rasterio.features import rasterize
from rasterio.transform import from_origin
from ortak import *
AD = sys.argv[1:] or ["osm"]; CIK = VAR / "y"; ESIK = 40                 # ESIK: bu skor ve üstü orman "riskli" sayılır
MX, MY = KM * 1000 * COS0, KM * 1000

def seyrelt(x, y, bas, tol):
    """Komşularının kirişinden tol metreden az ayrılan köşeleri sırayla atar; şerit uçları kalır. Hata birikmesin diye tur başına tolerans küçüktür."""
    s = np.repeat(np.arange(len(bas) - 1), np.diff(bas))
    for tur in range(8):
        n = len(x); k = np.ones(n, bool); ic = np.zeros(n, bool); ic[1:-1] = (s[1:-1] == s[:-2]) & (s[1:-1] == s[2:]); ic &= (np.arange(n) & 1) == (tur & 1); i = np.flatnonzero(ic)
        ax, ay = x[i - 1] * MX, y[i - 1] * MY; dx, dy = x[i + 1] * MX - ax, y[i + 1] * MY - ay; px, py = x[i] * MX - ax, y[i] * MY - ay; L2 = np.maximum(dx * dx + dy * dy, 1e-9)
        t = np.clip((px * dx + py * dy) / L2, 0, 1); u = np.hypot(px - t * dx, py - t * dy); k[i[u < tol * .55]] = False; x, y, s = x[k], y[k], s[k]
    return x, y, s

def yaz(yol, x, y, s, sinif, kx, ky, boy):
    """x, y: derece (kuzeybatıdan); s: ardışık şerit numarası"""
    b = np.flatnonzero(np.r_[True, s[1:] != s[:-1]]); u = np.diff(np.r_[b, len(s)]); q = [np.rint(((v / boy - k) + .125) / 1.25 * 32768).astype(np.int64) for v, k in ((x, kx), (y, ky))]; assert min(a.min() for a in q) >= 0 and max(a.max() for a in q) <= 32768
    out = [np.array([len(b), len(s)], "<i4").tobytes()]
    def duz(a): a = a.astype("<u2").view("u1"); out.append(a[0::2].tobytes()); out.append(a[1::2].tobytes())
    duz(u); out.append(sinif[b].astype("u1").tobytes())
    for a in q: d = np.diff(a, prepend=0); d[b] = a[b]; duz(d & 65535)
    v = gzip.compress(b"".join(out), 9, mtime=0); yol.parent.mkdir(parents=True, exist_ok=True); yol.write_bytes(v); return len(v)

def oku():
    X, Y_, S, C_ = [], [], [], []; o = 0; ulke = raster(750); ulke = nd.binary_dilation(ulke, iterations=1)
    for a in AD:
        z = np.load(ARA / f"yol/{a}.npz"); x = z["lon"] / 1e7 - BATI; y = KUZEY - z["lat"] / 1e7; n = np.diff(z["bas"]); s = np.repeat(np.arange(len(n)), n)
        i = np.clip((y * 750).astype(int), 0, NY * 750 - 1); j = np.clip((x * 750).astype(int), 0, NX * 750 - 1); ic = ulke[i, j]; kes = np.r_[True, (s[1:] != s[:-1]) | (ic[1:] != ic[:-1])]; p = np.cumsum(kes)
        X.append(x[ic]); Y_.append(y[ic]); S.append(p[ic] + o); C_.append(z["sinif"][s][ic]); o += p[-1] + 1
    return [np.concatenate(v) for v in (X, Y_, S, C_)]

def sikla(x, y, s, c, m):
    """m metreden uzun parçalar bölünür: karo payından taşmasın"""
    n = np.ones(len(x), int); d = np.hypot(np.diff(x) * MX, np.diff(y) * MY); ay = s[1:] == s[:-1]; n[:-1][ay] = np.maximum(np.ceil(d[ay] / m), 1).astype(int)
    k = np.repeat(np.arange(len(x)), n); t = (np.arange(len(k)) - np.repeat(np.cumsum(n) - n, n)) / n[k]; e = np.minimum(k + 1, len(x) - 1); return x[k] + (x[e] - x[k]) * np.where(t > 0, t, 0), y[k] + (y[e] - y[k]) * np.where(t > 0, t, 0), s[k], c[k]

def duzey(L, x, y, s, c, sin, tol):
    q = np.isin(c, sin); x, y, s, c = x[q], y[q], s[q], c[q]; _, b, n = np.unique(s, return_index=True, return_counts=True); cc = c[b]
    x, y, k = seyrelt(x, y, np.r_[0, np.cumsum(n)], tol); boy = 1 / L if L else 20; x, y, k, c = sikla(x, y, k, cc[k], boy * 111200 * .09)
    if not L: return {(0, 0): yaz(CIK / "0/0_0.bin", x, y, k, c, 0, 0, 20)}
    a = np.flatnonzero(k[1:] == k[:-1]); mx = ((x[a] + x[a + 1]) / 2 * L).astype(int); my = ((y[a] + y[a + 1]) / 2 * L).astype(int); t = my * NX * L + mx; o = {}
    sr = np.argsort(t, kind="stable"); a, t = a[sr], t[sr]
    for g in np.split(np.arange(len(a)), np.flatnonzero(np.diff(t)) + 1):
        i = a[g]; yeni = np.r_[True, i[1:] != i[:-1] + 1]; p = np.cumsum(yeni); bb = np.flatnonzero(yeni)          # ardışık parça = aynı şerit
        idx = np.insert(i + 1, bb, i[bb]); st = np.insert(p, bb, p[bb]); kx, ky = int(t[g[0]] % (NX * L)), int(t[g[0]] // (NX * L)); o[kx, ky] = yaz(CIK / f"{L}/{kx}_{ky}.bin", x[idx], y[idx], st, c[idx], kx, ky, 1 / L)
    return o

shutil.rmtree(CIK, ignore_errors=True); CIK.mkdir(); x, y, s, c = oku(); print(len(x), "köşe ülkede"); D = {}
for L, sin, tol in ((4, (1, 2, 3, 4, 5), 1.6), (1, (1, 2, 4, 5), 16), (0, (1,), 250)):
    o = duzey(L, x, y, s, c, sin, tol); v = np.array(list(o.values())); print("düzey", L, len(o), "karo, toplam %.1f MB, en büyük %d KB" % (v.sum() / 1e6, v.max() / 1e3)); D[L] = o
# uzunluk, sınıfa göre (km): sadeleşmemiş çizgiden
d = np.hypot(np.diff(x) * KM * np.cos(np.radians(KUZEY - y[1:])), np.diff(y) * KM) * (s[1:] == s[:-1]); uzun = np.bincount(c[1:], d, 6)[1:]; print("km", uzun.astype(int))

# ---------------------------------------------------------------- uzaklık dokusu ve ilçe özeti
u = np.load(ARA / f"yol/uzak-{'-'.join(AD)}.npy"); w = np.load(VERI / "ortu/worldcover.npy", mmap_mode="r")[750:3750, 375:7875]; z = np.load(ARA / "risk.npz"); m = json.load(open(ARA / "meta.json"))
R, h = z["R"], (m["dogu"] - m["bati"]) / z["R"].shape[1]; lo, la = merkez(375); j = np.floor((lo - m["bati"]) / h).astype(int); i = np.floor((m["kuzey"] - la) / h).astype(int); a, b = (i >= 0) & (i < R.shape[0]), (j >= 0) & (j < R.shape[1])
r, kr = np.zeros(u.shape, np.float32), np.zeros(u.shape, bool); r[np.ix_(a, b)] = R[np.ix_(i[a], j[b])]; kr[np.ix_(a, b)] = z["kara"][np.ix_(i[a], j[b])]
F = json.load(open(VERI / "ilce/ilceler.geojson"))["features"]; H = rasterize([(f["geometry"], n + 1) for n, f in enumerate(F)], u.shape, transform=from_origin(BATI, KUZEY, 1 / 375, 1 / 375), dtype="int32")
orman = ((w == 10) | (w == 20)) & kr & (H > 0); W = np.broadcast_to(np.cos(np.radians(la))[:, None], u.shape) * (KM / 375) ** 2; J = json.load(open(VAR / "ilce.json"))["ilceler"]; assert len(J) == len(F)
SIN = (250, 500, 1000, 2000)
ada, na = nd.label(H > 0); yollu = np.unique(ada[(u < 200) & (H > 0)]); yollu = np.isin(ada, yollu[yollu > 0])                    # hiç yolu olmayan adacık 'en uzak yer' sayılmaz
def ozet(no, n, q): t = [np.bincount(no[q & (u > e)], W[q & (u > e)], n + 1)[1:] for e in (-1, *SIN)]; return np.array(t).T, np.bincount(no[q], (W * u)[q], n + 1)[1:]
IL = np.array([0] + [q["il"] for q in J])[H]; cikti = {}
for ad, no, n in (("ilceler", H, len(J)), ("iller", IL, 81), ("ulke", (H > 0).astype(int), 1)):
    l = [None] * n
    for tur, q in (("orman", orman), ("riskli", orman & (r >= ESIK))):
        t, top = ozet(no, n, q)
        for k in range(n):
            if t[k, 0] >= 2: l[k] = dict(riskli=tur == "riskli", km2=round(float(t[k, 0]), 1), ort=round(float(top[k] / t[k, 0])), pay=[round(100 * float(v / t[k, 0]), 1) for v in t[k, 1:]])     # pay: 250, 500, 1000, 2000 m'den uzak yüzde
        c = np.where(q & yollu, u, 0); c = nd.uniform_filter(c, 3) * (q & yollu)                                                   # tek piksel değil, küçük bir alan
        for k, yer in enumerate(nd.maximum_position(c, no, np.arange(1, n + 1))):
            if l[k] and l[k]["riskli"] == (tur == "riskli"): l[k]["uzak"] = [round(float(lo[yer[1]]), 4), round(float(la[yer[0]]), 4), round(float(u[yer]) / 10) * 10]
    cikti[ad] = l
json.dump(cikti, open(CIK / "ilce.json", "w"), separators=(",", ":"))
k = nd.gaussian_filter(((orman & (r >= ESIK - 5)) * np.clip((r - ESIK + 5) / 10, 0, 1)).astype(np.float32), .8); g = np.sqrt(np.clip(u, 0, 4000) / 4000)
g[~nd.binary_dilation(H > 0, iterations=6)] = 0; doku = np.vstack([yeniden(v, 1500, 3750) for v in (g, k)]); im = Image.fromarray(np.rint(np.clip(doku, 0, 1) * 255).astype("u1")); im.save(CIK / "uzak.webp", quality=88, method=6)
json.dump(dict(esik=ESIK, km=[round(float(v)) for v in uzun], duzey={L: ["".join("1" if (X_, Y1) in D[L] else "0" for X_ in range(NX * L)) for Y1 in range(NY * L)] for L in (4, 1)}), open(CIK / "dizin.json", "w"), separators=(",", ":"))
print("uzak.webp %.2f MB" % ((CIK / "uzak.webp").stat().st_size / 1e6), "ülke", cikti["ulke"], "Marmaris", [cikti["ilceler"][n] for n, q in enumerate(J) if q["ad"] == "Marmaris"], "riskli özetli ilçe", sum(1 for q in cikti["ilceler"] if q and q["riskli"]))
