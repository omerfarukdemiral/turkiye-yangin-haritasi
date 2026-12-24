"""12. adım: ilçe skorunun bileşenleri ve indirilebilir ilçe tablosu. 5., 10. ve 15. adımdan sonra çalışır, yeniden çalıştırmak güvenlidir.
varlik/ilce.json'a bilesen ve katki ekler (il ile aynı tanım: skor/1_risk.py); veri/ilceler.csv ve veri/ilceler.geojson yazar.
Skoru değiştirmez: bileşenlerden kurulan skorun yayımlanan skorla aynı olduğunu denetler."""
import csv, gzip
from rasterio.features import rasterize
from rasterio.transform import from_origin
from ortak import *

z = np.load(ARA / "risk.npz"); m = json.load(open(ARA / "meta.json")); dog = json.load(open(ARA / "dogrulama.json"))
J = json.load(open(VAR / "ilce.json")); L = J["ilceler"]; F = json.load(open(VERI / "ilce/ilceler.geojson"))["features"]; N = len(L); assert N == len(F)
R, kara, ortu = z["R"].astype(float), z["kara"], z["ortu"].astype(float)
D = (m["dogu"] - m["bati"]) / R.shape[1]; la = m["kuzey"] - (np.arange(R.shape[0]) + .5) * D
W = np.broadcast_to(np.cos(np.radians(la))[:, None], R.shape)
iklim = (np.clip((z["tmax"] - 18) / 16, 0, 1) + np.clip(1 - z["yagis"] / 250, 0, 1)) / 2
B = [z["gecmis"].astype(float), ortu, iklim, np.clip(z["egim"] / 20, 0, 1)]; A = [dog["agirlik"][k] for k in ("gecmis", "ortu", "iklim", "egim")]
K = np.clip(ortu / .25, 0, 1); K = K * K * (3 - 2 * K)
S = np.where(kara, K * sum(a * b for a, b in zip(A, B)), 0); f = float(np.abs(np.clip(S / dog["tavan"], 0, 1) ** dog["us"] * 100 - R).max()); assert f < .1, f
H = rasterize([(x["geometry"], i + 1) for i, x in enumerate(F)], R.shape, transform=from_origin(m["bati"], m["kuzey"], D, D), dtype="int32"); q = kara & (H > 0)
top = lambda x: np.bincount(H[q], (W * x)[q], N + 1)[1:]; ag = np.maximum(top(np.ones_like(R)), 1e-9); sk = top(R) / ag
bil = np.array([100 * top(b) / ag for b in B]).T; kat = np.array([top(K * a * b) / ag for a, b in zip(A, B)]).T; kt = kat.sum(1, keepdims=True); kat = np.where(kt > 1e-6, 100 * kat / np.maximum(kt, 1e-6), 0)
for i, x in enumerate(L):
    if x["skor"] is None: x["bilesen"] = x["katki"] = None; continue
    assert abs(sk[i] - x["skor"]) < .06, (x["ad"], sk[i], x["skor"])
    x["bilesen"] = [round(float(v)) for v in bil[i]]; x["katki"] = [round(float(v)) for v in kat[i]]; assert abs(x["bilesen"][1] - x["orman"]) <= 1
json.dump(J, open(VAR / "ilce.json", "w"), ensure_ascii=False, separators=(",", ":"))

# ---------------------------------------------------------------- tablo
YOL = json.load(open(VAR / "y/ilce.json"))["ilceler"]                    # riskli (skor 40+) ormanın haritalı yola uzaklığı
CIK = SITE / "veri"; CIK.mkdir(exist_ok=True); YIL = range(2021, 2027)
AL = ["sira", "il", "plaka", "ilce", "skor", "il_ici_sira", "orman_cali_yuzde", "gecmis_yangin", "yaz_iklimi", "egim", *(f"nokta_{y}" for y in YIL), "nokta_toplam", "alan_km2", "riskli_orman_km2", "riskli_orman_yola_ort_m", "riskli_orman_yola_1km_uzak_yuzde"]
def satir(x):
    q = YOL[x["_i"]]; q = q if q and q["riskli"] else None; b = x["bilesen"] or [None] * 4
    return [x["trSira"], PLAKA[x["il"] - 1], x["il"], x["ad"], x["skor"], x["sira"], b[1], b[0], b[2], b[3], *x["nokta"], sum(x["nokta"]), x["alan"], *((q["km2"], q["ort"], q["pay"][2]) if q else (None,) * 3)]
for i, x in enumerate(L): x["_i"] = i                               # ilce.json yazıldı, buradan sonrası tablo içindir
sirali = sorted(range(N), key=lambda i: (L[i]["trSira"] or 9999, L[i]["il"], L[i]["ad"]))
with open(CIK / "ilceler.csv", "w", encoding="utf-8-sig", newline="") as d:      # BOM: Excel Türkçe karakteri doğru açsın
    y = csv.writer(d, lineterminator="\n"); y.writerow(AL); y.writerows([["" if v is None else v for v in satir(L[i])] for i in sirali])

# ---------------------------------------------------------------- sınırlar: haritadaki ortak yaylar, 45 m hoşgörü
b = gzip.decompress((VAR / "ilce.bin").read_bytes()); ny, nk = np.frombuffer(b[:8], "<i4"); o = 8
def al(n):
    global o; v = np.frombuffer(b[o:o + 4 * n], "u1").reshape(4, n).T.copy().view("<i4").ravel(); o += 4 * n; return v
uz = al(ny); xy = np.c_[np.cumsum(al(nk)) / J["bol"] + BATI, np.cumsum(al(nk)) / J["bol"] + GUNEY]; bas = np.r_[0, np.cumsum(uz)]
def halka(h):
    p = []
    for s in h: v = xy[bas[s if s >= 0 else ~s]:bas[(s if s >= 0 else ~s) + 1]]; p.append((v if s >= 0 else v[::-1])[:-1])
    p = np.vstack(p); return np.vstack([p, p[:1]])
alan = lambda p: float((p[:-1, 0] * p[1:, 1] - p[1:, 0] * p[:-1, 1]).sum() / 2)
def icinde(p, h):
    x, y = p; a, c = h[:-1], h[1:]; k = (a[:, 1] > y) != (c[:, 1] > y); return bool((x < (c[k, 0] - a[k, 0]) * (y - a[k, 1]) / (c[k, 1] - a[k, 1]) + a[k, 0]).sum() % 2)
ozl = []
for i in sirali:
    h = sorted((halka(x) for x in L[i]["h"]), key=lambda p: -abs(alan(p))); dis = []
    for p in h:                                                            # büyükten küçüğe: bir dış halkanın içine düşen halka deliktir
        orta = (p[0] + p[1]) / 2; u = next((d for d in dis if icinde(orta, d[0])), None)
        if u: u.append(p if alan(p) < 0 else p[::-1])
        else: dis.append([p if alan(p) > 0 else p[::-1]])
    ozl.append(dict(type="Feature", properties=dict(zip(AL, satir(L[i]))), geometry=dict(type="MultiPolygon", coordinates=[[[[round(float(v), 5) for v in n] for n in p] for p in d] for d in dis])))
json.dump(dict(type="FeatureCollection", kaynak="yangin.ofd.works", lisans="Sınırlar: geoBoundaries üzerinden © OpenStreetMap katkıcıları, ODbL 1.0", uyari="Göreli skor, resmî tahmin değildir", features=ozl), open(CIK / "ilceler.geojson", "w"), ensure_ascii=False, separators=(",", ":"))
for d in CIK.iterdir(): print(d.name, round(d.stat().st_size / 1e6, 2), "MB")
print("yeniden kurulan skor farkı en çok %.4f" % f, "| nokta", sum(sum(x["nokta"]) for x in L), "| Marmaris", [(x["skor"], x["bilesen"], x["katki"]) for x in L if x["ad"] == "Marmaris"])
