"""1. adım: FIRMS süzme, bileşenler, ağırlık seçimi (yalnız 2021-2024), 2025 ile sınama, il özeti.
Çıktı: ara/risk.npz, ara/iller.json, ara/dogrulama.json"""
import itertools, json
import numpy as np
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
from scipy.stats import rankdata, spearmanr
from ortak import *

L = iller(); ADLAR = [a for a, _ in L]
w = ortu_kirp()
ilr_ince = il_raster(NX * KAT, NY * KAT, L)
ilr = ilr_ince[KAT // 2::KAT, KAT // 2::KAT]
lon, lat = merkezler(); LON, LAT = np.meshgrid(lon, lat)
DX = D * KM_LAT * np.cos(np.radians(LAT)); DY = D * KM_LAT          # km
ALAN = DX * DY
su = blok_ort(np.isin(w, [0, 80]).astype(np.float32))
kara = (ilr > 0) & (su < .5)

# ---------------------------------------------------------------- 1) nokta süzgeci
def pencere(k, b): return nd.uniform_filter(np.isin(w, k).astype(np.float32), b)
O5, T15 = pencere([10, 20], 5), pencere([40], 15)     # 5 piksel ~1,2x1,5 km; 15 piksel ~3,5x4,4 km
P = [noktalar(y) for y in range(2021, 2026)]
P = {k: np.concatenate([p[k] for p in P]) for k in P[0]}
r = ((KUZEY - P["lat"]) / WC).astype(int); c = ((P["lon"] - BATI) / WC).astype(int)
P["il"] = ilr_ince[r, c]
huni = {"ham": len(P["lat"])}
m = P["il"] > 0;                      huni["sinir_ici"] = int(m.sum())
m &= P["tip"] == 0;                   huni["tip0"] = int(m.sum())
m &= P["guven"] != "l";               huni["guven"] = int(m.sum())
ortulu = m & (O5[r, c] >= .5);        huni["orman_maki_pencere"] = int(ortulu.sum())
ortulu &= T15[r, c] < .3;             huni["tarim_baglami"] = int(ortulu.sum())

def surekli(maske):
    """0,01 derecelik hücrede 8+ ayrı günde görülen ısı: yangın değil, işaretlenmemiş sabit kaynak."""
    i = np.flatnonzero(maske)
    a, b = np.round(P["lat"][i] / .01).astype(int), np.round(P["lon"][i] / .01).astype(int)
    u = np.unique(np.c_[a, b, P["gun"][i].astype("datetime64[D]").astype(int)], axis=0)
    h, n = np.unique(u[:, :2], axis=0, return_counts=True)
    s = h[n >= 8] * .01
    d, _ = cKDTree(s * [1, COS0]).query(np.c_[P["lat"], P["lon"]] * [1, COS0])
    return d * KM_LAT < 1.5, s
egit_yil = P["yil"] <= 2024
sur_egit, _ = surekli(ortulu & egit_yil)     # skoru kurarken 2025'e bakılmaz
sur_hepsi, SABIT = surekli(ortulu)           # etiket temizliği ve yayımlanan sayılar
F = ortulu & ~sur_hepsi;              huni["surekli_kaynak"] = int(F.sum())
FE = ortulu & egit_yil & ~sur_egit
print("süzme", huni, "sürekli hücre", len(SABIT))

gr, gc = r // KAT, c // KAT
def hucre_gun(maske):
    """Aynı hücre-gün bir kez sayılır; tek dev yangın yoğunluğu ele geçirmesin."""
    u = np.unique(np.c_[gr[maske], gc[maske], P["gun"][maske].astype("datetime64[D]").astype(int)], axis=0)
    a = np.zeros((NY, NX), np.float32); np.add.at(a, (u[:, 0], u[:, 1]), 1)
    return a

def olaylar(maske):
    """2 km ve 3 gün içinde birbirine bağlanan noktalar = tek yangın olayı."""
    i = np.flatnonzero(maske)
    g = P["gun"][i].astype("datetime64[D]").astype(float)
    X = np.c_[P["lat"][i] * KM_LAT / 2, P["lon"][i] * KM_LAT * COS0 / 2, g / 3]
    p = cKDTree(X).query_pairs(1.0, output_type="ndarray")
    n, e = connected_components(coo_matrix((np.ones(len(p)), (p[:, 0], p[:, 1])), (len(i),) * 2), directed=False)
    return i, n, e

# ---------------------------------------------------------------- 2) bileşenler (0-1)
def yumusat(a, km):
    s = (km / DY, km / float(DX.mean()))
    k = kara.astype(np.float32)
    return nd.gaussian_filter(a * k, s, mode="constant") / np.maximum(nd.gaussian_filter(k, s, mode="constant"), .05)

def gecmis(maske, yil_say, km):
    d = yumusat(hucre_gun(maske) / ALAN * 100 / yil_say, km)     # hücre-gün / 100 km2 / yıl
    return np.clip(np.log1p(d / .1) / np.log1p(6 / .1), 0, 1)

ortu = yumusat(blok_ort(np.isin(w, [10, 20]).astype(np.float32)), 1.5)
# yükseklik ve eğim: ~480 m örnekleme, eğim hücre ortalaması
k = 3; lo2, la2 = merkezler(NX * k, NY * k)
H2 = yukseklik(*np.meshgrid(lo2, la2)).astype(np.float32); H2 = np.maximum(H2, 0)
gy, gx = np.gradient(H2, DY * 1000 / k, axis=0), np.gradient(H2, axis=1) / (D / k * KM_LAT * 1000 * np.cos(np.radians(la2)))[:, None]
egim_d = blok_ort(np.degrees(np.arctan(np.hypot(gx, gy))), k)
H = blok_ort(H2, k)
egim = np.clip(egim_d / 20, 0, 1)

def iklim_ornek(a, kok):
    d = np.isnan(a)
    a = a[tuple(nd.distance_transform_edt(d, return_distances=False, return_indices=True))]
    return nd.map_coordinates(a, [(kok[1] - LAT) / kok[2] - .5, (LON - kok[0]) / kok[2] - .5], order=1, mode="nearest")
tm, kok = iklim("tmax", range(6, 10)); pr, _ = iklim("prec", range(6, 10))
# WorldClim hücresi ~18 km; sıcaklık yerel yükseltiye 6,5 C/km ile indirgenir
Hk = nd.uniform_filter(H, (round(18.5 / DY), round(14.4 / float(DX.mean()))))
TMAX = iklim_ornek(tm.mean(0), kok) - 6.5 * (H - Hk) / 1000
YAGIS = iklim_ornek(pr.sum(0), kok)
sicak, kurak = np.clip((TMAX - 18) / (34 - 18), 0, 1), np.clip(1 - YAGIS / 250, 0, 1)
iklim_b = (sicak + kurak) / 2
KAPI = np.clip(ortu / .25, 0, 1); KAPI = KAPI * KAPI * (3 - 2 * KAPI)      # örtü yoksa orman yangını da yok

def skor(b, a): return KAPI * sum(x * y for x, y in zip(b, a))

# ---------------------------------------------------------------- 3) ölçütler
YANICI = kara & (ortu >= .25)
def auc(s, poz, evren):
    s, y = s[evren], poz[evren]; q = rankdata(s); n1 = y.sum(); n0 = len(y) - n1
    return float((q[y].sum() - n1 * (n1 + 1) / 2) / (n1 * n0))
def yakala(s, evren, rr, cc, pay_):
    """Alanın en riskli pay_ kadarı, verilen noktaların ne kadarını içeriyor?"""
    i = np.argsort(-s[evren], kind="stable"); a = np.cumsum(ALAN[evren][i]) / ALAN[evren].sum()
    es = np.zeros(evren.sum(), bool); es[i[a <= pay_]] = True
    M = np.zeros_like(evren); M[evren] = es
    return float(M[rr, cc].mean())

# ---------------------------------------------------------------- 4) ağırlık seçimi: 2021-2024 içinde yıl dışarıda bırakma
YIL = [2021, 2022, 2023, 2024]
izgara = [a for a in itertools.product(np.arange(2, 13) / 20, repeat=4) if abs(sum(a) - 1) < 1e-9]
KAT_POZ = [(hucre_gun(FE & (P["yil"] == y)) > 0)[YANICI] for y in YIL]
Kv, DIGER = KAPI[YANICI], [x[YANICI] for x in (ortu, iklim_b, egim)]
BANTLAR = (6, 10, 15, 25)

def auc_v(s, p):
    """Yalnız pozitiflerin sırası gerekir: sıralama + ikili arama, rankdata'dan hızlı, eşitlikler yarım sayılır."""
    n = np.sort(s[~p]); q = s[p]
    return float((np.searchsorted(n, q, "left") + np.searchsorted(n, q, "right")).mean() / 2 / len(n))

def bant_ara(km):
    G = [gecmis(FE & (P["yil"] != y), 3, km)[YANICI] for y in YIL]
    tek = [np.mean([auc_v(Kv * (g if x is None else x), p) for g, p in zip(G, KAT_POZ)]) for x in (None, *DIGER)]
    X = [np.stack([Kv * g, *(Kv * d for d in DIGER)]).astype(np.float32) for g in G]
    return km, tek, [(float(np.mean([auc_v(np.asarray(a, np.float32) @ x, p) for x, p in zip(X, KAT_POZ)])), km, a) for a in izgara], G

from concurrent.futures import ThreadPoolExecutor      # numpy sıralaması GIL'i bırakır
with ThreadPoolExecutor(4) as ex: cik = list(ex.map(bant_ara, BANTLAR))
for km, tek, _, _ in cik: print(f"bant {km} km tek başına (geçmiş, örtü, iklim, eğim):", np.round(tek, 3))
sonuc = sorted((t for c_ in cik for t in c_[2]), key=lambda t: -t[0])
for s in sonuc[:5]: print("  çapraz AUC %.4f  bant %d  ağırlık %s" % (s[0], s[1], np.round(s[2], 2)))
print("  en kötü %.4f, eşit ağırlık(15km) %.4f" % (sonuc[-1][0], next(s[0] for s in sonuc if s[1] == 15 and np.allclose(s[2], .25))))
CV, KM, A = sonuc[0]; A = [round(float(x), 2) for x in A]

# ---------------------------------------------------------------- 5) son skor (2021-2024) ve 2025 sınaması
GEC = gecmis(FE, 4, KM)
B = (GEC, ortu, iklim_b, egim)
S = np.where(kara, skor(B, A), 0)
TAVAN = float(np.quantile(S[kara], .99))
# Sıklık üssü: dışarıda bırakılan yıllarda gözlenen yangın hücresi oranı ~ skor^US.
# Tek yönlü dönüşümdür, AUC'yi ve yakalama oranlarını değiştirmez; yalnız renk ve il ortalaması aralığını belirler.
G_ = next(c_[3] for c_ in cik if c_[0] == KM)
sv = np.concatenate([Kv * (g * A[0] + sum(d * x for d, x in zip(DIGER, A[1:]))) for g in G_]); pv = np.concatenate(KAT_POZ)
dl = np.array_split(np.argsort(sv), 10)
dx, dy = np.array([sv[i].mean() for i in dl]), np.array([pv[i].mean() for i in dl])
US = round(float(np.polyfit(np.log(dx), np.log(dy), 1, w=np.sqrt(dy * len(dl[0])))[0]), 1)
print("onluk dilim skor", np.round(dx, 2), "yangın hücresi binde", np.round(dy * 1000, 1), "üs", US)
R = np.clip(S / TAVAN, 0, 1) ** US * 100

T = F & (P["yil"] == 2025); poz = hucre_gun(T) > 0
ti, n_ol, ol = olaylar(T)
ilk = np.array([ti[ol == e][np.argmin(P["gun"][ti[ol == e]])] for e in range(n_ol)])   # olayın ilk noktası
dog = dict(agirlik=dict(zip(["gecmis", "ortu", "iklim", "egim"], A)), bant_km=KM, capraz_auc=round(float(CV), 3), suzme=huni,
           nokta_2025=int(T.sum()), hucre_2025=int((poz & kara).sum()), olay_2025=int(n_ol), yanici_alan_orani=round(float(ALAN[YANICI].sum() / ALAN[kara].sum()), 3))
def olc(s):
    o = {}
    for ad, ev in (("turkiye", kara), ("yanici", YANICI)):
        ic = ev[gr[T], gc[T]]; io = ev[gr[ilk], gc[ilk]]
        o[ad] = dict(auc=round(auc(s, poz, ev), 3), **{f"{t}_{int(q*100)}": round(yakala(s, ev, gr[z][i], gc[z][i], q), 3)
                     for t, z, i in (("nokta", T, ic), ("olay", ilk, io)) for q in (.1, .2)})
    return o
dog["skor"] = olc(S)
dog["kiyas"] = {ad: olc(np.where(kara, KAPI * b, 0)) for ad, b in zip(["yalniz_gecmis", "yalniz_ortu", "yalniz_iklim", "yalniz_egim"], B)}
dog["kiyas"]["gecmissiz"] = olc(np.where(kara, skor(B[1:], A[1:]), 0))

# ---------------------------------------------------------------- 6) iller
def pay_yuz(v):
    """Ağırlıklı toplam içindeki paylar, yüzde (skorun hangi bileşenden geldiği)."""
    t = sum(v); return [100 * x / t if t > 1e-6 else 0.0 for x in v]
il = []
for i, ad in enumerate(ADLAR, 1):
    q = kara & (ilr == i); a = ALAN[q]
    ort = lambda x: float(np.average(x[q], weights=a))
    il.append(dict(ad=ad, no=i, skor=ort(R), pay20=0.0, bilesen=[round(100 * ort(b)) for b in B],
                   katki=pay_yuz([ort(KAPI * b * x) for b, x in zip(B, A)]),
                   orman=round(100 * ort(ortu)), alan=round(float(a.sum())), sicaklik=round(ort(TMAX), 1), yagis=round(ort(YAGIS)),
                   nokta=[int((F & (P["yil"] == y) & (P["il"] == i)).sum()) for y in range(2021, 2026)]))
esik = np.quantile(R[kara], .8)
for x in il: q = kara & (ilr == x["no"]); x["pay20"] = round(100 * float(np.average(R[q] > esik, weights=ALAN[q])))
for s, x in enumerate(sorted(il, key=lambda x: -x["skor"]), 1): x["sira"] = s
yog = np.array([x["nokta"][4] / x["alan"] for x in il])
dog["il_spearman_2025"] = round(float(spearmanr([x["skor"] for x in il], yog)[0]), 3)
dog["tavan"], dog["us"] = round(TAVAN, 4), US
print(json.dumps(dog, indent=1, ensure_ascii=False))
for x in sorted(il, key=lambda x: x["sira"])[:25] + sorted(il, key=lambda x: x["sira"])[-5:]:
    print(x["sira"], x["ad"], round(x["skor"], 1), x["bilesen"], "orman", x["orman"], "pay20", x["pay20"], "nokta", x["nokta"])
print("R dağılımı", np.round(np.quantile(R[kara], [.1, .25, .5, .75, .8, .9, .95, .99]), 1))

for x in il: x["skor"] = round(x["skor"], 1); x["katki"] = [round(v) for v in x["katki"]]
json.dump(il, open(ARA / "iller.json", "w"), ensure_ascii=False)
json.dump(dog, open(ARA / "dogrulama.json", "w"), ensure_ascii=False, indent=1)
np.savez_compressed(ARA / "risk.npz", R=R.astype(np.float32), S=S.astype(np.float32), kara=kara, ilr=ilr, H=H.astype(np.float32), ortu=ortu, tmax=TMAX, yagis=YAGIS,
                    gecmis=GEC, egim=egim_d, nlat=P["lat"][F], nlon=P["lon"][F], nyil=P["yil"][F], nfrp=P["frp"][F])
