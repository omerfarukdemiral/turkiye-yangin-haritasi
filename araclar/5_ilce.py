"""5. adım: ilçe sınırları, adları, il ataması ve skorları -> site/varlik/ilce.json, ilce.bin; rapor -> ara/v2/ilce-rapor.json

ilce.json  ilceler: ad, il (plaka), skor (yetersizse null), hucre, sira, trSira, orman, alan, nokta[5], m, k, h (yay listeleri)
           iller: il dış halkaları (yay listeleri); ayrim: yay başına [soldaki ilçe, sağdaki ilçe], 0 = dışarısı
ilce.bin   gzip: yay uzunlukları, köşe farkları (int16, bayt düzlemleri), köşe başına ayrıntı düzeyi
Yaylar komşular arasında ortaktır: bir kez sadeleşir, kenar yırtılmaz."""
import collections, gzip, re, time
from rasterio.features import rasterize
from rasterio.transform import from_origin
from ortak import *

T0 = time.time(); RAP = {}
EN_AZ_HUCRE = 20                       # bundan az skor hücresi olan ilçeye skor verilmez (gerekçe: YONTEM.md, ölçüm aşağıda yazdırılır)
ESIK = (45, 260, 1100)                   # metre: ayrıntı düzeyleri 0, 1, 2
BOL = 20000                              # derece başına tam sayı basamağı (~5 m)
RESMI = [15, 9, 18, 8, 7, 25, 19, 9, 17, 20, 8, 8, 7, 9, 11, 17, 12, 12, 14, 19, 17, 9, 11, 9, 20, 14, 9, 16, 6, 5, 15, 13, 13, 39, 30, 8, 20, 16, 8, 7, 12, 31, 13, 13, 17, 11, 10, 13, 6, 8, 6, 19, 12, 16, 17, 7, 9, 17, 11, 12, 18, 8, 13, 6, 13, 14, 8, 8, 3, 6, 9, 6, 7, 4, 6, 4, 6, 6, 4, 7, 8]
DUZELT = {"Imbros": "Gökçeada", "Prince Islands": "Adalar", "Ulukisla": "Ulukışla", "Ayvacik": "Ayvacık", "İbradi": "İbradı", "Ilıç": "İliç",
          "Şarkîkaraağaç": "Şarkikaraağaç", "Kahta": "Kâhta", "Karakeçeli": "Karakeçili"}

# ---------------------------------------------------------------- 1) oku, il ata, adları düzelt
F = json.load(open(VERI / "ilce/ilceler.geojson"))["features"]; N = len(F)
P = [f["geometry"]["coordinates"] if f["geometry"]["type"] == "MultiPolygon" else [f["geometry"]["coordinates"]] for f in F]
def ras(sekil, tip, bati, kuzey, adim, sh): return rasterize(sekil, sh, transform=from_origin(bati, kuzey, adim, adim), dtype=tip)
O = 400; SH = (NY * O, NX * O); geo = [(f["geometry"], i + 1) for i, f in enumerate(F)]
ILC = ras(geo, "int32", BATI, KUZEY, 1 / O, SH)
ILR = ras([({"type": "MultiPolygon", "coordinates": [[h.tolist() for h in po] for po in pol]}, i + 1) for i, (_, pol) in enumerate(iller())], "uint8", BATI, KUZEY, 1 / O, SH)
enl = KUZEY - (np.arange(SH[0]) + .5) / O; A = np.broadcast_to(((KM / O) ** 2 * np.cos(np.radians(enl)))[:, None], SH)
ort = np.bincount((ILC.astype(np.int64) * 82 + ILR).ravel(), A.ravel(), minlength=(N + 1) * 82).reshape(N + 1, 82)[1:]
no = ort[:, 1:].argmax(1) + 1; pay = ort[:, 1:].max(1) / ort.sum(1); alan = ort.sum(1)
assert pay.min() > .9 and np.bincount(no, minlength=82)[1:].tolist() == RESMI, "il başına ilçe sayısı resmî sayıyla uyuşmuyor"
sadele = lambda s: s.replace("â", "a").replace("î", "i").lower()
ad = []; degisen = {}
for f, i in zip(F, no):
    h = unicodedata.normalize("NFC", f["properties"]["shapeName"]).strip(); t = re.sub(r"\s*(\((merkez|Merkez İlçe)\)|merkezi?|Merkez|District)$", "", h).strip()
    t = "Merkez" if not t or sadele(t) == sadele(PLAKA[i - 1]) else DUZELT.get(t, t); ad.append(t)
    if t != h: degisen[h] = t
say = collections.Counter(ad); assert len(set(zip(ad, no))) == N, "aynı ilde aynı ad"
RAP.update(kayit=N, en_dusuk_il_payi=round(float(pay.min()), 3), ayni_adli={a: n for a, n in say.items() if n > 1}, degisen_ad=degisen)
print(N, "kayıt; il payı en az %.3f; %d ad düzeltildi; birden çok ilde geçen %d ad" % (pay.min(), len(degisen), sum(n > 1 for n in say.values())), round(time.time() - T0, 1), "sn")

# ---------------------------------------------------------------- 2) skor: ara/ içindeki hücreler, il ile aynı kural (hücre merkezi + alan ağırlığı)
z = np.load(ARA / "risk.npz"); R, kara, ortu, ilr = z["R"].astype(float), z["kara"], z["ortu"].astype(float), z["ilr"]
m = json.load(open(ARA / "meta.json")); D = (m["dogu"] - m["bati"]) / R.shape[1]; la = m["kuzey"] - (np.arange(R.shape[0]) + .5) * D
W = np.broadcast_to(np.cos(np.radians(la))[:, None], R.shape) * (D * KM) ** 2
HC = ras(geo, "int32", m["bati"], m["kuzey"], D, R.shape); q = kara & (HC > 0)
top = lambda x: np.bincount(HC[q], (W * x)[q], N + 1)[1:]
hucre = np.bincount(HC[q], minlength=N + 1)[1:]; ag = top(np.ones_like(R)); skor = top(R) / np.maximum(ag, 1e-9); orman = 100 * top(ortu) / np.maximum(ag, 1e-9)
# eşik ölçümü: aynı ızgara 1/2 hücre kaydırılınca (ara değerle) ilçe ortalaması ne kadar oynuyor?
ince = 6; HI = ras(geo, "int32", m["bati"], m["kuzey"], D / ince, (R.shape[0] * ince, R.shape[1] * ince)); RI, KI, WI = [np.repeat(np.repeat(x, ince, 0), ince, 1) for x in (R, kara, np.asarray(W))]
qi = KI & (HI > 0); tam = np.bincount(HI[qi], (WI * RI)[qi], N + 1)[1:] / np.maximum(np.bincount(HI[qi], WI[qi], N + 1)[1:], 1e-9)
fark = np.abs(tam - skor)
for a, b in ((0, 4), (4, 8), (8, 12), (12, 20), (20, 40), (40, 100), (100, 9999)):
    s = (hucre >= a) & (hucre < b)
    if s.any(): print(f"  {a:3d}-{b:4d} hücre: {s.sum():3d} ilçe, merkez kuralı ile tam örtüşme farkı: ortalama {fark[s].mean():.2f}, %90 {np.quantile(fark[s], .9):.2f}, en çok {fark[s].max():.2f} puan")
yeter = hucre >= EN_AZ_HUCRE
print("skorsuz (", EN_AZ_HUCRE, "hücreden az ):", [(ad[i], PLAKA[no[i] - 1], int(hucre[i])) for i in np.flatnonzero(~yeter)])
trs, ils = {}, {}
for s, i in enumerate(sorted(np.flatnonzero(yeter), key=lambda i: -skor[i]), 1): trs[i] = s
for p in range(1, 82):
    for s, i in enumerate(sorted((i for i in np.flatnonzero(yeter & (no == p))), key=lambda i: -skor[i]), 1): ils[i] = s

# ---------------------------------------------------------------- 3) yangın noktaları: ilçe poligonunun içi; kıyıda dışarıda kalan nokta en yakın ilçeye
k = 1000; sh = (NY * k, NX * k); LF = ras(geo, "int16", BATI, KUZEY, 1 / k, sh); r, c = ((KUZEY - z["nlat"]) * k).astype(int), ((z["nlon"] - BATI) * k).astype(int); hn = LF[r, c].astype(int); dis = np.flatnonzero(hn == 0)
for j in dis:
    b = 40; y0, x0 = max(0, r[j] - b), max(0, c[j] - b); w = LF[y0:r[j] + b, x0:c[j] + b]; yy, xx = np.nonzero(w)
    hn[j] = w[yy, xx][np.argmin((yy + y0 - r[j]) ** 2 + ((xx + x0 - c[j]) * COS0) ** 2)] if len(yy) else 0
assert (hn > 0).all(); nok = np.zeros((N + 1, 5), int); np.add.at(nok, (hn, z["nyil"] - 2021), 1); nok = nok[1:]

# ---------------------------------------------------------------- 4) il toplamıyla tutarlılık
IL = json.load(open(ARA / "iller.json")); sf, nf = [], []
for p in IL:
    s = no == p["no"]; sf.append(float((skor[s] * ag[s]).sum() / ag[s].sum() - p["skor"])); nf.append((nok[s].sum(0) - p["nokta"]).tolist())
e = int(np.argmax(np.abs(sf))); RAP.update(il_skor_farki_en_cok=[IL[e]["ad"], round(sf[e], 3)], il_skor_farki_ort=round(float(np.mean(np.abs(sf))), 3),
    il_nokta_farki={p["ad"]: f for p, f in zip(IL, nf) if any(f)}, nokta_toplam=[int(nok.sum()), sum(sum(p["nokta"]) for p in IL)], kiyida_en_yakina=len(dis),
    hucre_toplam=[int(hucre.sum()), int(kara.sum())], skorsuz=[f"{ad[i]} ({PLAKA[no[i] - 1]}, {int(hucre[i])})" for i in np.flatnonzero(~yeter)])
print("il toplamı ile ilçe toplamı:", {a: b for a, b in RAP.items() if a.startswith(("il_", "nokta", "hucre", "kiyi"))}, round(time.time() - T0, 1), "sn")

# ---------------------------------------------------------------- 5) ortak yaylar
Q = 10 ** 7; kod = lambda h: [(int(round(a[0] * Q)), int(round(a[1] * Q))) for a in h]
HAL = [(i, [v for j, v in enumerate(hh[:-1]) if v != hh[j + 1]]) for i, p in enumerate(P) for po in p for hh in [kod(h) for h in po]]
kenar = collections.defaultdict(list)                                        # yönsüz kenar -> [(ilçe, yön)]
for i, h in HAL:
    for a, b in zip(h, h[1:] + h[:1]): kenar[(a, b) if a < b else (b, a)].append((i, a < b))
assert max(map(len, kenar.values())) <= 2
komsu = collections.defaultdict(list)
for (a, b), s in kenar.items(): t = tuple(sorted(x[0] for x in s)); komsu[a].append(t); komsu[b].append(t)
dugum_ = {v for v, l in komsu.items() if len(l) != 2 or l[0] != l[1]}
YAY, bak_, HALKA = [], {}, [[] for _ in range(N)]                             # yay: köşe listesi; bak_: (ilk kenar, yön) -> numara
AYR = []
def yay_no(v, i):
    """Aynı yay iki komşudan ters yönde gelir; ikincisi ~no olur."""
    ters = v[::-1]
    if v[0] == v[-1] and v[0] not in dugum_:                                 # düğümsüz kapalı halka: en küçük köşeden başlat
        j = v.index(min(v[:-1])); v = v[j:-1] + v[:j + 1]; ters = v[::-1]
    a, b = (v[0], v[1], v[-1], len(v)), (ters[0], ters[1], ters[-1], len(v))
    if b in bak_: AYR[bak_[b]][1] = i + 1; return ~bak_[b]
    assert a not in bak_, "aynı yönde iki kez"
    bak_[a] = len(YAY); YAY.append(v); AYR.append([i + 1, 0]); return bak_[a]
for i, h in HAL:
    d = [j for j, v in enumerate(h) if v in dugum_]
    if not d: HALKA[i].append([yay_no(h + h[:1], i)]); continue
    h = h[d[0]:] + h[:d[0]]; d = [j - d[0] for j in d] + [len(h)]; h = h + h[:1]
    HALKA[i].append([yay_no(h[a:b + 1], i) for a, b in zip(d, d[1:])])
tek = [j for j, (_, b) in enumerate(AYR) if b == 0]; print(len(YAY), "yay,", len(tek), "tanesi dış sınır; düğüm", len(dugum_), round(time.time() - T0, 1), "sn")
# iç bölgede eşleşmeyen kenar var mı? dış yayın orta noktası Türkiye dışına 700 m'den uzaksa say
uzak = nd.distance_transform_edt(ILC > 0); ic = []
for j in tek:
    v = YAY[j][len(YAY[j]) // 2]; u = uzak[int((KUZEY - v[1] / Q) * O), int((v[0] / Q - BATI) * O)] * KM / O
    if u > .7: ic.append((AYR[j][0], round(float(u), 2)))
print("iç bölgede ortaksız yay", len(ic), ic[:5]); RAP["ic_ortaksiz_yay"] = len(ic)

# ---------------------------------------------------------------- 6) iç içe geçen Douglas-Peucker düzeyleri
def onem(p):
    """Köşenin silineceği hoşgörü (m). Çocuk ebeveyninden büyük olamaz: düzeyler iç içedir."""
    n = len(p); w = np.zeros(n); w[[0, -1]] = 1e9; y = [(0, n - 1, 1e9)]
    while y:
        a, b, ust = y.pop()
        if b - a < 2: continue
        s, t = p[a], p[b]; d = t - s; L = d @ d; q = p[a + 1:b] - s
        u = np.hypot(*q.T) if L < 1e-9 else np.hypot(*(q - np.clip(q @ d / L, 0, 1)[:, None] * d).T)
        j = int(u.argmax()); g = min(float(u[j]), ust); w[a + 1 + j] = g; y += [(a, a + 1 + j, g), (a + 1 + j, b, g)]
    return w
kose, duzey, uzun = [], [], []; atilan = set()
for j, v in enumerate(YAY):
    a = np.array(v, float) / Q; m_ = np.c_[a[:, 0] * COS0, a[:, 1]] * KM * 1000; kapali = v[0] == v[-1]; w = onem(m_)
    if kapali and len(v) > 3:                                                # ada: üç köşeden az kalmasın; çok küçükse hiç çizilmesin
        x, y = m_.T; al2 = abs((x[:-1] * y[1:] - x[1:] * y[:-1]).sum()) / 2
        if al2 < 4e4: atilan.add(j); uzun.append(0); continue                # 0,04 km2
        for s in np.argsort(-w[1:-1])[:3] + 1: w[s] = max(w[s], np.sqrt(al2) * .5)
    t = w >= ESIK[0]; kq = np.round((a[t] - [BATI, GUNEY]) * BOL).astype(int); ayri = np.r_[True, np.any(np.diff(kq, axis=0) != 0, 1)]
    if not ayri[-1]: ayri[-1] = True; ayri[np.flatnonzero(ayri)[-2]] = len(np.flatnonzero(ayri)) == 2
    kq, l = kq[ayri], np.digitize(w[t][ayri], ESIK[1:]); kose.append(kq); duzey.append(l); uzun.append(len(kq))
K = np.vstack(kose); dd = np.diff(K, axis=0, prepend=[[0, 0]])
print("köşe", sum(map(len, YAY)), "->", len(K), "düzeyler", np.bincount(np.concatenate(duzey)), "atılan adacık", len(atilan), round(time.time() - T0, 1), "sn")
RAP.update(kose=[sum(map(len, YAY)), len(K)], yay=len(YAY), atilan_adacik=len(atilan))
b32 = lambda x: np.ascontiguousarray(x.astype("<i4")).view("u1").reshape(-1, 4).T.tobytes()
ham = np.array([len(YAY), len(K)], "<i4").tobytes() + b32(np.array(uzun)) + b32(dd[:, 0]) + b32(dd[:, 1]) + np.concatenate(duzey).astype("u1").tobytes()
(VAR / "ilce.bin").write_bytes(gzip.compress(ham, 9, mtime=0))

# il dış halkaları: iki yanı ayrı il olan yaylar uç uca
yil = lambda x: int(no[x - 1]) if x else 0; uc = lambda s: (YAY[s][0], YAY[s][-1]) if s >= 0 else (YAY[~s][-1], YAY[~s][0]); ILH = []
for p in range(1, 82):
    l = [s for i in np.flatnonzero(no == p) for h in HALKA[i] for s in h if yil(AYR[s if s >= 0 else ~s][1 if s >= 0 else 0]) != p]
    bas = collections.defaultdict(list); [bas[uc(s)[0]].append(s) for s in l]; kalan = set(l); hal = []
    while kalan:
        s = next(iter(kalan)); z0 = uc(s)[0]; h = []
        while True:
            h.append(s); kalan.discard(s); bas[uc(s)[0]].remove(s)
            if uc(s)[1] == z0: break
            s = bas[uc(s)[1]][0]
        hal.append(h)
    ILH.append([[s for s in h] for h in hal if not (len(h) == 1 and (h[0] if h[0] >= 0 else ~h[0]) in atilan)])

# ---------------------------------------------------------------- 7) etiket yeri ve json
kut = nd.find_objects(ILC); cik = []
for i in range(N):
    s = kut[i]; b = np.pad(ILC[s] == i + 1, 1); u = nd.distance_transform_edt(b, sampling=(1, COS0)); y, x = np.unravel_index(u.argmax(), u.shape)
    t = np.concatenate([np.array(po[0])[:, :2] for po in P[i]]); hh = [h for h in HALKA[i] if not (len(h) == 1 and (h[0] if h[0] >= 0 else ~h[0]) in atilan)]
    cik.append(dict(ad=ad[i], il=int(no[i]), skor=round(float(skor[i]), 1) if yeter[i] else None, hucre=int(hucre[i]), sira=ils.get(i), trSira=trs.get(i), orman=round(float(orman[i])) if yeter[i] else None, alan=round(float(alan[i])),
                    nokta=nok[i].tolist(), m=[round(BATI + (s[1].start + x - .5) / O, 3), round(KUZEY - (s[0].start + y - .5) / O, 3)], k=[round(float(v), 3) for v in (*t.min(0), *t.max(0))], h=hh))
json.dump(dict(bol=BOL, enAz=EN_AZ_HUCRE, skorlu=int(yeter.sum()), ayrim=[v for a in AYR for v in a], iller=ILH, ilceler=cik), open(VAR / "ilce.json", "w"), ensure_ascii=False, separators=(",", ":"))
json.dump(RAP, open(C / "ilce-rapor.json", "w"), ensure_ascii=False, indent=1)
for f in ("ilce.json", "ilce.bin"): print(f, round((VAR / f).stat().st_size / 1e6, 3), "MB")
for a in ("Marmaris", "Manavgat", "Kemer", "Merkez"): print([(x["ad"], PLAKA[x["il"] - 1], x["skor"], x["sira"], x["trSira"], x["orman"], x["nokta"]) for x in cik if x["ad"] == a][:3])
print("ilk 10:", [(x["ad"], PLAKA[x["il"] - 1], x["skor"]) for x in sorted((x for x in cik if x["skor"] is not None), key=lambda x: x["trSira"])[:10]], round(time.time() - T0, 1), "sn")
