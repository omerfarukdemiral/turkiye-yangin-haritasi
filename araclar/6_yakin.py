"""6. adım: yakın bakışın ince karoları -> site/varlik/k2/

Düzey 4: derece başına 4x4 karo, ~29 x 37 m/piksel renk (uydu40) ve ~56 x 72 m yükseklik (z11). Türkiye karası değen her yerde.
Düzey 8: derece başına 8x8 karo, ~14 x 19 m/piksel renk (uydu20). Yalnız yüksek riskli kıyı hücrelerinde, yükseklik taşımaz.
Karo adı {düzey}/{X}_{Y}_*: X batıdan (25 D), Y kuzeyden (43 K) sayılır; k/ hücresi x_y, düzey L'de X = x*L..x*L+L-1 demektir.

  _r.webp  768x768 RGBA, k/ içindeki _b.webp ile aynı düzen: iç alan 750, her yanda 9 piksel pay; alfa = kıyıya işaretli
           uzaklık, birimi de _b ile aynı (128 kıyı, +-127 = 8/750 derece; + kara)
  _h.bin   773x773 yükseklik, z12'den, iki yönlü fark (yaz_h; iç aralık 768, her yanda 2 düğüm pay)          yalnız düzey 4, '4y' adımı
  _g.webp  773x1546 gri: üstte güneş ufku (karekök), altta gökyüzü görünürlüğü                                yalnız düzey 4, '4y' adımı
  _y.bin, _i.webp  aynı ikilinin z11'den 389 düğümlü eski biçimi; '4' adımı yazar, site artık okumaz
  _m.webp  768x1152 gri. Üstte 768x768 ağaç yoğunluğu (0 yok, 255 sık orman), _r ile aynı düzen. Altta solda 384x384 doğal bitki
           örtüsü, sağda 384x384 insan yüzeyi (tarla, yerleşim, yol). Ağacı ve çalısı yok denecek kadar az karoda yazılmaz.
  dizin.json  hangi karonun olduğu

Kullanım: 6_yakin.py egit | hazirla | 4 [x_y ...] | 8 [x_y ...] | dizin     (karosu olan blok atlanır; 'yeniden' eklenirse atlanmaz)
Kapsam dışında kalan yer (deniz, komşu ülke) için k/ ve genel/ düzeyi kullanılmaya devam eder."""
import gzip, sys, time
from multiprocessing import get_context
from functools import lru_cache
from ortak import *
A = ARA / "yakin"; K2 = VAR / "k2"; N = 3000; P = 128                   # blok: 3000x3000 piksel (düzey 4'te 1, düzey 8'de 1/2 derece)
HD = 1536; PN = 60                                                      # yükseklik düğümü / derece, blok payı (düğüm)
KAL = {4: (78, 80), 8: (70, 78)}                                        # webp niteliği: renk, alfa
yukle = lambda ad: np.load(C / f"{ad}.npy", mmap_mode="r")
b8 = lambda x: np.clip(x + .5, 0, 255).astype(np.uint8)
dogrusal = np.array([(i / 255 / 12.92 if i <= 10 else ((i / 255 + .055) / 1.055) ** 2.4) for i in range(256)], np.float32)
adim = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
gs = lambda a, s: nd.gaussian_filter(a, s, truncate=3)
KS, KG, KD = .8, 1.0, .20                                                # kar: kenar yumuşatma payı, kazanç düşüşü, son ton payı
SZ, SA = np.radians(32), np.radians(150)                                # 2_renk.py ile aynı: uydu geçişinin güneşi


def yaz_bin(h):                                                         # 3_karo.sikis ile aynı biçim
    q = np.round(h * 2).astype(np.int32); d = np.ascontiguousarray(np.diff(q, axis=1, prepend=0).astype("<i2")).view("u1").reshape(-1, 2)
    return gzip.compress(np.concatenate([d[:, 0], d[:, 1]]).tobytes(), 9, mtime=0)


# ------------------------------------------------------------------ uydu okuma
def ham(kl, la, lo):
    """uint8 (n,n,4) kırmızı, yeşil, mavi, kızılötesi; bitmemiş ya da olmayan karo None."""
    p = VERI / f"{kl}/N{la}E{lo:03d}"
    if not Path(f"{p}_nir.jpg").exists(): return None                   # indirici _nir.jpg'yi en son, tek hamlede yazar
    return np.dstack([np.asarray(Image.open(f"{p}_rgb.jpg")), np.asarray(Image.open(f"{p}_nir.jpg"))])


def pencere(L, X0, Y0):
    """Düzeyin piksel ızgarasında (X0, Y0) köşeli, paylı blok; 20 m olmayan yer 40 m'den büyütülür."""
    q = 750 * L; n = N + 2 * P; o = np.zeros((n, n, 4), np.uint8); kl = {4: "uydu40", 8: "uydu20"}[L]
    for cy in range((Y0 - P) // q, (Y0 + N + P - 1) // q + 1):
        for cx in range((X0 - P) // q, (X0 + N + P - 1) // q + 1):
            y0, y1, x0, x1 = max(cy * q, Y0 - P), min(cy * q + q, Y0 + N + P), max(cx * q, X0 - P), min(cx * q + q, X0 + N + P)
            h = np.s_[y0 - Y0 + P:y1 - Y0 + P, x0 - X0 + P:x1 - X0 + P]; s = [y0 - cy * q, y1 - cy * q, x0 - cx * q, x1 - cx * q]
            a = ham(kl, 42 - cy, 25 + cx)
            if a is None and L == 8:
                a = ham("uydu40", 42 - cy, 25 + cx)
                if a is not None:
                    a = a[s[0] // 2:(s[1] + 1) // 2, s[2] // 2:(s[3] + 1) // 2]
                    o[h] = np.dstack([np.asarray(Image.fromarray(a[..., k]).resize((a.shape[1] * 2, a.shape[0] * 2), Image.BICUBIC)) for k in range(4)])[s[0] % 2:, s[2] % 2:][:y1 - y0, :x1 - x0]
                continue
            if a is not None: o[h] = a[s[0]:s[1], s[2]:s[3]]
    return o


def ornek(a, oran_y, oran_x, order=1, dt=np.float32):
    return nd.map_coordinates(a, np.meshgrid(oran_y, oran_x, indexing="ij"), order=order, mode="nearest", output=dt)


def kaba(ad, olcek, L, X0, Y0, order=1, n=N + 2 * P):
    """Kaba bir hücre-merkezli ızgaranın blok piksellerindeki değeri."""
    a = yukle(ad) if isinstance(ad, str) else ad; q = 750 * L
    ky, kx = [(np.arange(n) + s - P + .5) / q * olcek - .5 for s in (Y0, X0)]
    y0, x0 = max(int(ky[0]) - 4, 0), max(int(kx[0]) - 4, 0); p = np.asarray(a[y0:int(ky[-1]) + 6, x0:int(kx[-1]) + 6]).astype(np.float32)
    return ornek(p, ky - y0, kx - x0, order)


# ------------------------------------------------------------------ örtü sınıflandırması: WorldCover etiketiyle eğitilen karesel lojistik
def ortu_payi():
    """WorldCover'dan (375/derece, seyrek örnek) ağaç, tarla ve yerleşim payı; kendi hücresi hariç ~600 m çevre."""
    w = np.load(VERI / "ortu/worldcover.npy", mmap_mode="r"); s = np.asarray(w[2 * 375:10 * 375, 375:21 * 375]); k = np.zeros((9, 9)); k[4, 4] = 1
    oz = gs(k, 1.6)[4, 4]; return s, [(gs((s == c).astype(np.float32), 1.6) - oz * (s == c)) / (1 - oz) for c in (10, 40, 50)]


def ozellik(r, m, sd, t):
    R_, G_, B_, N_ = (r[..., i] for i in range(4)); e = 1e-4
    f = [(N_ - R_) / (N_ + R_ + e), (G_ - R_) / (G_ + R_ + e), (G_ - B_) / (G_ + B_ + e), *[np.log(v + .01) for v in (R_, G_, B_, N_, m)], sd / (m + .01), *t]
    return np.stack(f, -1).astype(np.float32)


def yerel(r, L):
    g = r[..., :3].mean(-1); k = 5 if L == 4 else 9; m = nd.uniform_filter(g, k); return m, np.sqrt(np.maximum(nd.uniform_filter(g * g, k) - m * m, 0))


def egit():
    A.mkdir(exist_ok=True); s, t = ortu_payi(); rg = np.random.default_rng(1); X, E, H = [], [], []
    for p in sorted((VERI / "uydu40").glob("N??E???_nir.jpg")):
        la, lo = int(p.name[1:3]), int(p.name[4:7]); r = (ham("uydu40", la, lo) / np.float32(255)) ** 2; cy, cx = 42 - la, lo - 25
        c = s[cy * 375:cy * 375 + 375, cx * 375:cx * 375 + 375]; m, sd = yerel(r, 4); J, I = np.nonzero((c > 0) & (c != 80) & (r[4::8, 4::8].min(-1) > 3e-4))
        q = rg.permutation(len(J))[:1500]; J, I = J[q], I[q]; j, i = J * 8 + 4, I * 8 + 4
        X.append(ozellik(r[j, i], m[j, i], sd[j, i], [v[cy * 375 + J, cx * 375 + I] for v in t])); E.append(c[J, I]); H += [cy * 7 + cx] * len(J)
    X = np.concatenate(X).astype(float); E = np.concatenate(E); te = np.array(H) % 4 == 0; mu, ol = X.mean(0), X.std(0); iu = np.triu_indices(X.shape[1])
    kare = lambda x: (lambda f: np.c_[np.ones(len(f)), f, f[:, iu[0]] * f[:, iu[1]]])((x - mu) / ol)
    def coz(F, t):
        b = np.zeros(F.shape[1])
        for _ in range(12):
            p = 1 / (1 + np.exp(-np.clip(F @ b, -30, 30))); b += np.linalg.solve((F * (p * (1 - p) + 1e-6)[:, None]).T @ F + 2 * np.eye(len(b)), F.T @ (t - p) - 2 * b)
        return b
    F = kare(X); cik = dict(ort=mu.tolist(), olcek=ol.tolist())
    for ad, sinif in (("agac", (10,)), ("insan", (40, 50))):
        t = np.isin(E, sinif).astype(float); p = F @ coz(F[~te], t[~te]) ; o = np.argsort(np.argsort(p[te])) + 1; n1 = t[te].sum(); n0 = te.sum() - n1; k = p[te] > 0
        print(f"{ad}: ayrılmış {te.sum()} örnekte AUC {(o[t[te] > 0].sum() - n1 * (n1 + 1) / 2) / n1 / n0:.4f}, kesinlik {t[te][k].mean():.3f}, yakalama {k[t[te] > 0].mean():.3f}", {int(c): round(float((p[E == c] > 0).mean()), 3) for c in (10, 20, 30, 40, 50, 60, 90)})
        cik[ad] = coz(F, t).tolist()
    json.dump(cik, open(A / "model.json", "w"))


def olasilik(f, M, ad):
    """Karesel lojistik; satır satır, bellek için."""
    b = np.array(M[ad], np.float32); n = f.shape[-1]; iu = np.triu_indices(n); K = np.zeros((n, n), np.float32); K[iu] = b[n + 1:]; o = np.empty(f.shape[:2], np.float32)
    for y in range(0, len(f), 256): z = np.clip((f[y:y + 256] - np.array(M["ort"], np.float32)) / np.array(M["olcek"], np.float32), -4, 4); o[y:y + 256] = b[0] + z @ b[1:n + 1] + ((z @ K) * z).sum(-1)
    return 1 / (1 + np.exp(-np.clip(o, -30, 30)))


# ------------------------------------------------------------------ göl kotları: 1_arazi.py'nin düzlediği göllerle aynı seviye
def hazirla():
    A.mkdir(exist_ok=True); su = np.asarray(yukle("su")); m, pik = z9(); lo, la = merkez(S); py, px = pik(lo[None, :], la[:, None])
    hs = nd.map_coordinates(m, np.broadcast_arrays(py.reshape(-1, 1), px.reshape(1, -1)), order=1, mode="nearest", output=np.float32)
    et, n = nd.label(su == 1); al = np.bincount(et.ravel()); kot = np.full(su.shape, -1, np.int16); say = 0
    for i, sl in enumerate(nd.find_objects(et), 1):
        if al[i] < 60: continue
        b = et[sl] == i
        if b.sum() / b.size < .12 and hs[sl][b].std() > 25: continue
        kot[sl][b] = round(float(np.percentile(hs[sl][b], 35)) * 2); say += 1
    np.save(A / "kot.npy", kot); print("göl", say)


@lru_cache(1)
def z9_(): return z9()


def z11(lon, lat):
    """Verilen boylam ve enlemlerde z11 yüksekliği (m). Eksik karo z9'dan dolar, birleşme yumuşatılır."""
    n = 2048 * 256; s = np.sin(np.radians(lat)); py = (.5 - np.log((1 + s) / (1 - s)) / (4 * np.pi)) * n - .5; px = (lon + 180) / 360 * n - .5
    y0, y1, x0, x1 = int(py[0]) - 20 >> 8, int(py[-1]) + 20 >> 8, int(px[0]) - 20 >> 8, int(px[-1]) + 20 >> 8; H, W = (y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256; a = np.zeros((H, W), np.float32); var = np.zeros((H, W), bool)
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            p = VERI / f"yukseklik11/11_{x}_{y}.png"; q = np.s_[(y - y0) * 256:(y - y0) * 256 + 256, (x - x0) * 256:(x - x0) * 256 + 256]
            if p.exists(): r = np.asarray(Image.open(p).convert("RGB")).astype(np.float32); a[q] = r[..., 0] * 256 + r[..., 1] + r[..., 2] / 256 - 32768; var[q] = True
    if not var.all():
        m, _ = z9_(); gy = (np.arange(H) + y0 * 256 + .5) / 4 - 189 * 256 - .5; gx = (np.arange(W) + x0 * 256 + .5) / 4 - 292 * 256 - .5; b0, c0 = max(int(gy[0]) - 8, 0), max(int(gx[0]) - 8, 0)
        z = ornek(m[b0:max(int(gy[-1]) + 9, b0 + 9), c0:max(int(gx[-1]) + 9, c0 + 9)], gy - b0, gx - c0, 3); w = adim(0, 12, nd.distance_transform_edt(np.pad(var, 1, mode="edge"))[1:-1, 1:-1]).astype(np.float32) if var.any() else 0; a = a * w + z * (1 - w)
    b0, c0 = max(int(py[0]) - y0 * 256 - 16, 0), max(int(px[0]) - x0 * 256 - 16, 0); a = a[b0:int(py[-1]) - y0 * 256 + 18, c0:int(px[-1]) - x0 * 256 + 18]
    return ornek(a, py - y0 * 256 - b0, px - x0 * 256 - c0, 3)


def z12(lon, lat):
    """Verilen boylam ve enlemlerde z12 yüksekliği (m). Eksik karo z9'dan dolar, birleşme yumuşatılır."""
    n = 4096 * 256; s = np.sin(np.radians(lat)); py = (.5 - np.log((1 + s) / (1 - s)) / (4 * np.pi)) * n - .5; px = (lon + 180) / 360 * n - .5
    y0, y1, x0, x1 = int(py[0]) - 20 >> 8, int(py[-1]) + 20 >> 8, int(px[0]) - 20 >> 8, int(px[-1]) + 20 >> 8; H, W = (y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256; a = np.zeros((H, W), np.float32); var = np.zeros((H, W), bool)
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            p = VERI / f"yukseklik12/12_{x}_{y}.png"; q = np.s_[(y - y0) * 256:(y - y0) * 256 + 256, (x - x0) * 256:(x - x0) * 256 + 256]
            if p.exists(): r = np.asarray(Image.open(p).convert("RGB")).astype(np.float32); a[q] = r[..., 0] * 256 + r[..., 1] + r[..., 2] / 256 - 32768; var[q] = True
    if not var.all():
        m, _ = z9_(); gy = (np.arange(H) + y0 * 256 + .5) / 8 - 189 * 256 - .5; gx = (np.arange(W) + x0 * 256 + .5) / 8 - 292 * 256 - .5; b0, c0 = max(int(gy[0]) - 8, 0), max(int(gx[0]) - 8, 0)
        z = ornek(m[b0:max(int(gy[-1]) + 9, b0 + 9), c0:max(int(gx[-1]) + 9, c0 + 9)], gy - b0, gx - c0, 3); w = adim(0, 24, nd.distance_transform_edt(np.pad(var, 1, mode="edge"))[1:-1, 1:-1]).astype(np.float32) if var.any() else 0; a = a * w + z * (1 - w)
    b0, c0 = max(int(py[0]) - y0 * 256 - 16, 0), max(int(px[0]) - x0 * 256 - 16, 0); a = a[b0:int(py[-1]) - y0 * 256 + 18, c0:int(px[-1]) - x0 * 256 + 18]
    return ornek(a, py - y0 * 256 - b0, px - x0 * 256 - c0, 3)


def ufuk_(alan, hx, hy, az, uzak, taban=None):
    """uzak (m) noktalarındaki en yüksek ufuk tanjantı. taban verilirse (dizi, düğüm konumları) oradan örneklenir."""
    e, k = np.sin(np.radians(az)), np.cos(np.radians(az)); en = np.zeros_like(alan)
    for u in uzak:
        if taban is None: q = nd.shift(alan, (k * u / hy, -e * u / hx), order=1, mode="nearest")
        else: h, jy, jx = taban; q = ornek(h, jy - k * u / (KM * 1000 / Y), jx + e * u / (KM * COS0 * 1000 / Y))
        en = np.maximum(en, (q - alan) / u)
    return en


# ------------------------------------------------------------------ su maskesi ve kıyıya uzaklık
DAR = {4: (1, 3.), 8: (2, 4.5)}                                        # dar su: açma yarıçapı (piksel), kıyı eğiminin dikleşme katı


def su_bul(r, yok, egim, ksu, L, X0, Y0):
    """(w, alfa, eşik maskesi, dar): w 0 kara, 1 göl ya da akarsu, 2 deniz; alfa kıyıya işaretli uzaklık (_r.webp'nin alfası), dar: dar akarsu ve kıyısı.
    Eşikler 1_arazi.py ile aynı; deniz mi göl mü sorusunu kaba maske (ksu) yanıtlar."""
    f = L // 4 * 4; G_, R_, N_ = r[..., 1], r[..., 0], r[..., 3]; nd_ = (G_ - N_) / np.maximum(G_ + N_, 1e-4)
    su = (nd_ > .02) & (N_ < .17) & (R_ < .26) & ~yok
    su = (nd.binary_closing(np.pad(su, 2), iterations=1)[2:-2, 2:-2] & ~(N_ > .22)) & ~yok
    acik = deniz_disi(L, X0, Y0, len(su)) & (yok | (N_ < .10)); su |= yok & (ksu == 2) | acik                   # uydunun boş ya da karanlık bıraktığı koylar
    # dar akarsu: kıyı bitkisiyle karışan piksel eşiği tutturamaz. Çevresinden belirgin koyu pikseller, WorldCover'ın su gördüğü yerde ya da düz arazide kesin suya değiyorsa sudur.
    zayif = (nd_ > -.12) & (N_ < .13) & (N_ < .6 * nd.uniform_filter(N_, 4 * f + 1)) & ~yok; kesin = zayif & (nd_ > .15) & (N_ < .06) & (egim < .08)
    et, m = nd.label(zayif, np.ones((3, 3))); say = np.bincount(et.ravel()); ke = np.bincount(et.ravel(), weights=kesin.ravel()); tut = (ke > .15 * say) & (say >= (10 if L == 4 else 40)); tut[0] = False
    yol = genis(akarsu(), L, X0, Y0, len(su)) | tut[et]; su |= yol & zayif
    et, m = nd.label(su, np.ones((3, 3))); say = np.bincount(et.ravel()); esik = 12 * f * f; yp = np.bincount(et.ravel(), weights=yol.ravel()) > .5 * say; az = say < np.where(yp, 10 if L == 4 else 40, 24 * (f // 4) ** 2)
    dok = np.bincount(et.ravel(), weights=(ksu > 0).ravel()) > 0                                          # kaba maskede karşılığı olan parça sudur
    koyu = np.asarray(nd.mean(N_, et, np.arange(m + 1))) < .07; eg = np.asarray(nd.mean(egim, et, np.arange(m + 1)))
    az |= ~dok & ((eg > np.where(yp, .22, .10)) | (say < esik) & ~koyu & ~yp)                              # dik yamaçtaki 'su' gölgedir
    az[0] = True; ham_ = su; su = su & ~az[et]; del et
    ters = nd.label(~su)[0]; tk = np.bincount(ters.ravel()); tn = np.asarray(nd.mean(N_, ters, np.arange(len(tk)))); su |= ((tk < 6 * (f // 4) ** 2) | (tk < 150 * (f // 4) ** 2) & (tn < .06))[ters] & ~su; del ters     # delik ve açık denizdeki gürültü
    yy, ii = nd.distance_transform_edt(ksu == 0, return_indices=True); tur = np.where((ksu[tuple(ii)] == 2) & (yy <= 4 * f), 2, 1).astype(np.uint8); del yy, ii      # yerel kural: bloklar aynı sonucu verir
    w = np.where(su, tur, 0).astype(np.uint8); del tur
    # dar akarsu: 2-6 piksellik suyun ortası yumuşatmada kıyı eşiğine düşer ve kaybolurdu. Orada karışık kıyı pikselleri de sayılır, kopukluk kapanır, uzaklık dikleşir.
    y_, kat = DAR[L]; k = np.hypot(*np.mgrid[-y_ - 1:y_ + 2, -y_ - 1:y_ + 2]) <= y_ + .5; dar = (w == 1) & ~nd.binary_opening(w == 1, k); et, m = nd.label(dar, np.ones((3, 3))); uz = np.bincount(et.ravel()) >= 10 * (f // 4); uz[0] = False; dar = uz[et]
    ek = (nd.binary_dilation(dar, np.ones((3, 3))) | nd.binary_closing(dar, np.ones((3, 3)), iterations=f // 4 + 1)) & (w == 0) & (N_ < .85 * nd.uniform_filter(N_, 4 * f + 1)) & ~yok; dar |= ek; w[ek] = 1; su = w > 0
    d = nd.distance_transform_edt(~su).astype(np.float32) - nd.distance_transform_edt(su).astype(np.float32); d -= np.sign(d) * .5
    p = np.clip(gs(nd.binary_dilation(dar, iterations=3).astype(np.float32), 1.) * 1.3, 0, 1); d *= 1 + (kat - 1) * p
    alfa = np.clip(128 + (gs(np.clip(d / f, -10, 10), 1.) * (1 - p) + gs(np.clip(d / f, -10, 10), .6) * p) / 8 * 127, 1, 255)
    return w, alfa, ham_, nd.binary_dilation(dar, iterations=f // 4)


@lru_cache(1)
def akarsu():
    """WorldCover'ın su gördüğü örneğin ~600 m çevresi."""
    w = np.load(VERI / "ortu/worldcover.npy", mmap_mode="r"); return nd.binary_dilation(np.asarray(w[2 * 375:10 * 375, 375:21 * 375]) == 80, np.ones((5, 5)))


def deniz_disi(L, X0, Y0, n):
    """OSM ilçe sınırlarının (kıyı çizgisi) dışında kalan ve WorldCover'ın da su dediği pikseller."""
    q = 750 * L; return ~ilce_raster(BATI + (X0 - P) / q, KUZEY - (Y0 - P) / q, n, n, q) & genis(ortu_su(), L, X0, Y0, n)


def genis(o, L, X0, Y0, n):
    q = 750 * L; j, i = [np.clip(((np.arange(n) + s - P + .5) / q * 375).astype(int), 0, m - 1) for s, m in ((Y0, NY * 375), (X0, NX * 375))]; return o[np.ix_(j, i)]


# ------------------------------------------------------------------ bir blok
def karolar(L, X0, Y0):
    s = yukle("sinif"); q = 375 // L if 375 % L == 0 else 375 / L; o = []
    for Yk in range(Y0 // 750, (Y0 + N) // 750):
        for Xk in range(X0 // 750, (X0 + N) // 750):
            if (np.asarray(s[int(Yk * q):int(np.ceil((Yk + 1) * q)), int(Xk * q):int(np.ceil((Xk + 1) * q))]) == 1).sum() > 3: o.append((Xk, Yk))
    return o


def blok(a):
    L, X0, Y0, yeniden_ = a; t0 = time.time(); D = K2 / str(L); q = 750 * L; f = L // 4 * 4; liste = karolar(L, X0, Y0)       # f: k/ uydu pikseli başına piksel
    if not yeniden_: liste = [k for k in liste if not (D / f"{k[0]}_{k[1]}_r.webp").exists()]
    if not liste: return 0
    v = pencere(L, X0, Y0); n = N + 2 * P; r = (v / np.float32(255)) ** 2; yok = nd.binary_dilation((v <= 3).sum(-1) > 1, iterations=1); del v
    R_, G_, B_, N_ = (r[..., i] for i in range(4)); ndvi = (N_ - R_) / np.maximum(N_ + R_, 1e-3)
    # ---- yükseklik düğümleri (düzey 8 yalnız renk düzeltmesi için kullanır)
    M = int(N / q * HD) + 2 * PN + 1; g0y, g0x = Y0 * HD // q - PN, X0 * HD // q - PN; lat, lon = KUZEY - (np.arange(M) + g0y) / HD, BATI + (np.arange(M) + g0x) / HD; hr = z11(lon, lat)
    hx, hy = KM * COS0 * 1000 / HD, KM * 1000 / HD; jy, jx = [(np.arange(n) + s - P + .5) / q * HD - g for s, g in ((Y0, g0y), (X0, g0x))]
    hh = gs(hr, .7); gy, gx = np.gradient(hh, hy, hx); gx, gy = ornek(gx, jy, jx), ornek(gy, jy, jx)
    egim = np.hypot(gx, gy)
    # ---- su
    iy, ix = [np.clip((np.arange(n) + s - P) // f, 0, m - 1) for s, m in ((Y0, NY * S), (X0, NX * S))]; al = lambda b: np.asarray(b[iy[0]:iy[-1] + 1, ix[0]:ix[-1] + 1])[np.ix_(iy - iy[0], ix - ix[0])]
    w, alfa, _, dar = su_bul(r, yok, egim, al(yukle("su")), L, X0, Y0)
    # ---- renk: 2_renk.py'nin adımları. Dar akarsuyun kendi rengi (yeşil, koyu) bitki gibi okunur: rengi kıyıdan dolar, su üstüne çizilir
    kaynak = ~yok & (w != 2) & ~dar; ic = nd.distance_transform_edt(~kaynak, return_distances=False, return_indices=True); dolu = r[tuple(ic)]; del ic
    yum = np.stack([gs(dolu[..., c], 6) for c in range(4)], -1); dolu = np.where(kaynak[..., None], dolu, yum); del yum
    i = (np.cos(SZ) + np.sin(SZ) * (-gx * np.sin(SA) + gy * np.cos(SA))) / np.sqrt(1 + gx * gx + gy * gy); kat = np.clip((np.cos(SZ) + .42) / (np.clip(i, 0, 1) + .42), .75, 1.7); kat = np.where(kat > 1.2, 1.2 + .22 * np.tanh((kat - 1.2) / .22), kat)     # dik yamaçta parlama olmasın; del gx, gy, i
    kar = np.clip((dolu[..., 2] - .22) / .2, 0, 1); c = np.maximum(dolu[..., :3] - np.array([.004, .010, .013], np.float32), .002)
    kat = 1 + (kat - 1) * (1 - .6 * kar) * (w == 0); gk = np.clip(kat - 1, 0, 1); c *= kat[..., None]; c[..., 2] *= 1 - .45 * gk; c[..., 1] *= 1 - .12 * gk; del kat, gk      # gölgeyi yalnız gökyüzü aydınlatır: mavi payı düşer
    if kar.max() > .5:                                                  # mozaikte bulut/kar maskesinin köşeli kenarı: yalnız geçiş kuşağı yumuşar
        ks = gs(kar, L * .7); ks = np.clip(4 * ks * (1 - ks), 0, 1); ks = (ks * KS * np.clip(nd.maximum_filter(np.abs(kar - nd.uniform_filter(kar, 3)), 3) * 4 - 1, 0, 1))[..., None]; c += ks * (np.stack([gs(c[..., k], L * .6) for k in range(3)], -1) - c); del ks
    halka = np.array([[1, 1, 1], [1, 0, 1], [1, 1, 1]], bool)
    c = np.stack([np.clip(c[..., k], nd.minimum_filter(c[..., k], footprint=halka), nd.maximum_filter(c[..., k], footprint=halka)) for k in range(3)], -1)
    Lu = (c @ np.array([.25, .65, .10], np.float32))[..., None]; yes = np.clip((ndvi - .3) / .35, 0, 1)[..., None]
    c = np.maximum(Lu + (c - Lu) * (.90 - .10 * yes), .001); c[..., 2] *= 1 + .16 * yes[..., 0]; c[..., 0] *= 1 - .07 * yes[..., 0]; c[..., 0] *= 1 - .04 * (1 - yes[..., 0]); del Lu, yes
    omuz = lambda c: c * np.where((t := c.max(-1, keepdims=True)) > .5, (.5 + .47 * (1 - np.exp(-(t - .5) / .47))) / np.maximum(t, 1e-6), 1)
    kp = gs(kar, 1.5)[..., None]; c = omuz(c * (2.05 - KG * kp))                             # karda kazanç düşük: sırtlar tek beyaza sıkışmaz
    if kp.max() > .2:                                                   # kar içindeki sırt ve oluk karşıtlığı omuzda kaybolanı geri alır
        l0 = c.mean(-1); c *= (1 + kp * (np.clip((l0 / np.maximum(gs(l0, 7), 1e-3)) ** .9, .35, 1.6)[..., None] - 1)); del l0
    # ---- ton eşleme: düşük frekans var olan k/ zeminiyle aynı olsun (geçişte renk atlamasın)
    o = dogrusal[al2(yukle("renk"), iy, ix, f)]; kk = kucult((kaynak & (w == 0)).astype(np.float32), f) * (al2(yukle("su"), iy, ix, f) == 0); y_ = kucult(c, f); b = gs(kk, 4) + 1e-4
    kz = np.stack([(gs(o[..., k] * kk, 4) + 1e-6) / (gs(y_[..., k] * kk, 4) + 1e-6) for k in range(3)], -1); guven = np.clip(b * 5, 0, 1)[..., None]; kz = np.clip(1 + (kz - 1) * guven, .55, 1.8)
    ka = (np.arange(n) + .5) / f - .5; c = np.minimum(c * np.stack([ornek(kz[..., k], ka, ka) for k in range(3)], -1) * (1 - KD * kp), 1); olc = float(np.abs(kz - 1)[P // f:-P // f, P // f:-P // f].mean())
    ul = kaba("ulke", 200, L, X0, Y0); rgb = b8(srgb(c) * 255); del c
    rgb[(alfa < 3) & (w == 2)] = (70, 74, 66); rgb[ul < -3] = (60, 60, 58); im = np.dstack([rgb, b8(alfa)]); del rgb
    # ---- ağaç, doğal bitki ve insan yüzeyi
    Mo = model(); tt = [kaba(p, 375, L, X0, Y0) for p in paylar()]; mm, sd = yerel(dolu, L); fz = ozellik(dolu, mm, sd, tt); pa, pi = olasilik(fz, Mo, "agac"), olasilik(fz, Mo, "insan"); del fz, mm, sd, tt
    kara = adim(.10, .45, (alfa - 128) / 127 * 8) * (~yok) * adim(-1.5, .3, ul)
    agac = gs(adim(.25, .90, pa) * (.25 + .75 * adim(.38, .80, ndvi)), .8 if L == 4 else 1.) * kara
    kotp = ornek(hr, jy, jx); dogu = 200 * adim(41.2, 42.2, BATI + (X0 - P + np.arange(n) + .5) / q)[None, :]; agac *= 1 - adim(2150, 2500, kotp - dogu)      # orman sınırı (kuzeydoğu içte sarıçam biraz daha yüksekte)
    if kotp.max() > 1900:                                               # sınıra yakın yerde komşusuz küçük kümeler ağaç değildir
        et, m = nd.label(agac > .25); kc = (np.bincount(et.ravel()) < (24 if L == 4 else 96)) & (np.asarray(nd.mean(kotp, et, np.arange(m + 1))) > 1900); kc[0] = False; agac *= 1 - gs(nd.binary_dilation(kc[et], iterations=2).astype(np.float32), .7); del et
    insan = np.maximum(adim(.35, .75, pi) * (1 - agac), 0) * kara; bitki = np.maximum(adim(.12, .62, ndvi) * (1 - .85 * insan), agac) * kara
    # ---- yükseklik ve ışık
    if L == 4:
        dug = lambda b: ornek(nd.uniform_filter(b.astype(np.float32), 3), (np.arange(M) + g0y) / HD * q - .5 - Y0 + P, (np.arange(M) + g0x) / HD * q - .5 - X0 + P)
        den = dug((w == 2) | (w == 1) & (ornek(hr, jy, jx) < 3));                                              # kaba maskenin kaçırdığı koy ve lagün de deniz seviyesinde
        h = np.maximum(hr, 1.5); h = np.where(den > .5, 0, np.where(den > .02, h * (1 - .6 * den), h))
        kot = al(np.load(A / "kot.npy", mmap_mode="r")); uz, ii = nd.distance_transform_edt(kot < 0, return_indices=True)
        if (kot >= 0).any():
            gol = (w == 1) & (uz < 6 * f); gp = adim(0, .5, dug(gol)); kj = [np.clip(np.round((np.arange(M) + g) / HD * q - .5 - s + P).astype(int), 0, n - 1) for g, s in ((g0y, Y0), (g0x, X0))]; kt = kot[tuple(ii)][np.ix_(*kj)] / 2
            h = h * (1 - gp) + kt * gp
        del kot, uz, ii; h = h.astype(np.float32)
        kj, ki = (np.arange(M) + g0y) / HD * Y, (np.arange(M) + g0x) / HD * Y; b0, b1 = max(int(kj[0]) - 60, 0), min(int(kj[-1]) + 200, NY * Y); a0 = max(int(ki[0]) - 140, 0); tb = (np.asarray(yukle("yuk")[b0:b1, a0:int(ki[-1]) + 8]), kj - b0, ki - a0)
        yakin = np.arange(1, 24) * 65.; uzak = 1560 * 1.13 ** np.arange(24)
        uf = np.maximum(ufuk_(h, hx, hy, GUNES_AZ, yakin), ufuk_(h, hx, hy, GUNES_AZ, uzak, tb))
        g = np.zeros_like(h)                                                                                 # gökyüzü: eski değer + yalnız yakın çevrenin ayrıntısı
        for az in range(0, 360, 36): tj = 2.2 * ufuk_(h, hx, hy, az, (70, 140, 240, 380)); g += 1 - tj / np.sqrt(1 + tj * tj)
        g /= 10; sky = ornek(np.asarray(yukle("gok")[b0:b1, a0:int(ki[-1]) + 8]), kj - b0, ki - a0) + .7 * (g - gs(g, 14))
    D.mkdir(parents=True, exist_ok=True); top = 0
    for Xk, Yk in liste:
        y0, x0 = Yk * 750 - Y0 + P - 9, Xk * 750 - X0 + P - 9; s = np.s_[y0:y0 + 768, x0:x0 + 768]; ad = f"{Xk}_{Yk}"
        if L == 4:
            hj, hi = Yk * 384 - g0y - 2, Xk * 384 - g0x - 2; sh = np.s_[hj:hj + 389, hi:hi + 389]; (D / f"{ad}_y.bin").write_bytes(yaz_bin(h[sh]))
            Image.fromarray(np.vstack([b8(np.sqrt(np.clip(uf[sh], 0, .7) / .7) * 255), b8(sky[sh] * 255)])).save(D / f"{ad}_i.webp", quality=80, method=4)
        m_ = D / f"{ad}_m.webp"; m_.unlink(missing_ok=True)
        if (agac[s] > .3).mean() > .0015 or insan[s].mean() > .01:      # insan yüzeyi olan karo da maske ister: yoksa sınırında renk basamağı kalır
            ku = lambda a: kucult(a[s], 2); Image.fromarray(b8(255 * np.vstack([agac[s], np.hstack([ku(bitki), ku(insan)])]))).save(m_, quality=36, method=4)
        g_ = D / f"{ad}_r.t"; Image.fromarray(im[s], "RGBA").save(g_, "WEBP", quality=KAL[L][0], method=4, alpha_quality=KAL[L][1], exact=True); g_.rename(D / f"{ad}_r.webp")          # en son: bittiğini bu dosya gösterir
        top += 1
    print(f"  düzey {L} blok {X0 / q:g}_{Y0 / q:g}: {top} karo, ton düzeltmesi ort. %{olc * 100:.0f}, {time.time() - t0:.0f} sn", flush=True); return top


HI, PI, KI = 3072, 120, 768                                            # ince yükseklik: düğüm / derece, blok payı, karo iç aralığı (~28 x 36 m)


def yaz_h(h):                                                           # iki yönlü fark: sağdaki ve üstteki komşudan kestirim, sonra gzip. harita.js'teki cozInce açar
    q = np.round(h * 2).astype(np.int32); e = np.diff(np.diff(q, axis=1, prepend=0), axis=0, prepend=0); assert abs(e).max() < 32768
    d = np.ascontiguousarray(e.astype("<i2")).view("u1").reshape(-1, 2); return gzip.compress(np.concatenate([d[:, 0], d[:, 1]]).tobytes(), 9, mtime=0)


def blok_y(a):
    """Yalnız yükseklik ve ışık (_h.bin, _g.webp), 773 düğüm. Su maskesi renk karolarıyla aynı kalsın diye eğim eşiği z11'den okunur."""
    L, X0, Y0, yeniden_ = a; t0 = time.time(); D = K2 / "4"; q = 3000; f = 4; liste = [k for k in karolar(4, X0, Y0) if yeniden_ or not (D / f"{k[0]}_{k[1]}_h.bin").exists()]
    if not liste: return 0
    v = pencere(4, X0, Y0); n = N + 2 * P; r = (v / np.float32(255)) ** 2; yok = nd.binary_dilation((v <= 3).sum(-1) > 1, iterations=1); del v
    M = int(N / q * HD) + 2 * PN + 1; g0y, g0x = Y0 * HD // q - PN, X0 * HD // q - PN; hr = z11(BATI + (np.arange(M) + g0x) / HD, KUZEY - (np.arange(M) + g0y) / HD); hx, hy = KM * COS0 * 1000 / HD, KM * 1000 / HD
    jy, jx = [(np.arange(n) + s - P + .5) / q * HD - g for s, g in ((Y0, g0y), (X0, g0x))]; gy, gx = np.gradient(gs(hr, .7), hy, hx); egim = np.hypot(ornek(gx, jy, jx), ornek(gy, jy, jx))
    iy, ix = [np.clip((np.arange(n) + s - P) // f, 0, m - 1) for s, m in ((Y0, NY * S), (X0, NX * S))]; al = lambda b: np.asarray(b[iy[0]:iy[-1] + 1, ix[0]:ix[-1] + 1])[np.ix_(iy - iy[0], ix - ix[0])]
    w, _, _, _ = su_bul(r, yok, egim, al(yukle("su")), 4, X0, Y0); del r, yok, egim
    M = N // q * HI + 2 * PI + 1; g0y, g0x = Y0 * HI // q - PI, X0 * HI // q - PI; hr = z12(BATI + (np.arange(M) + g0x) / HI, KUZEY - (np.arange(M) + g0y) / HI); hx, hy = KM * COS0 * 1000 / HI, KM * 1000 / HI
    jy, jx = [(np.arange(n) + s - P + .5) / q * HI - g for s, g in ((Y0, g0y), (X0, g0x))]; dug = lambda b: ornek(nd.uniform_filter(b.astype(np.float32), 3), (np.arange(M) + g0y) / HI * q - .5 - Y0 + P, (np.arange(M) + g0x) / HI * q - .5 - X0 + P)
    den = dug((w == 2) | (w == 1) & (ornek(hr, jy, jx) < 3)); h = np.maximum(hr, 1.5); h = np.where(den > .5, 0, np.where(den > .02, h * (1 - .6 * den), h))
    kot = al(np.load(A / "kot.npy", mmap_mode="r")); uz, ii = nd.distance_transform_edt(kot < 0, return_indices=True)
    if (kot >= 0).any():
        gol = (w == 1) & (uz < 6 * f); gp = adim(0, .5, dug(gol)); kj = [np.clip(np.round((np.arange(M) + g) / HI * q - .5 - s + P).astype(int), 0, n - 1) for g, s in ((g0y, Y0), (g0x, X0))]; h = h * (1 - gp) + kot[tuple(ii)][np.ix_(*kj)] / 2 * gp
    del kot, uz, ii; h = h.astype(np.float32); kj, ki = (np.arange(M) + g0y) / HI * Y, (np.arange(M) + g0x) / HI * Y; b0, b1 = max(int(kj[0]) - 60, 0), min(int(kj[-1]) + 200, NY * Y); a0 = max(int(ki[0]) - 140, 0); tb = (np.asarray(yukle("yuk")[b0:b1, a0:int(ki[-1]) + 8]), kj - b0, ki - a0)
    uf = np.maximum(ufuk_(h, hx, hy, GUNES_AZ, np.r_[np.arange(1, 12) * 33., np.arange(6, 24) * 65.]), ufuk_(h, hx, hy, GUNES_AZ, 1560 * 1.13 ** np.arange(24), tb)); g = np.zeros_like(h)
    for az in range(0, 360, 36): tj = 2.2 * ufuk_(h, hx, hy, az, (35, 70, 140, 240, 380)); g += 1 - tj / np.sqrt(1 + tj * tj)
    g /= 10; sky = ornek(np.asarray(yukle("gok")[b0:b1, a0:int(ki[-1]) + 8]), kj - b0, ki - a0) + .7 * (g - gs(g, 28)); top = 0
    for Xk, Yk in liste:
        hj, hi = Yk * KI - g0y - 2, Xk * KI - g0x - 2; sh = np.s_[hj:hj + KI + 5, hi:hi + KI + 5]; ad = f"{Xk}_{Yk}"
        Image.fromarray(np.vstack([b8(np.sqrt(np.clip(uf[sh], 0, .7) / .7) * 255), b8(sky[sh] * 255)])).save(D / f"{ad}_g.webp", quality=72, method=4)
        t = D / f"{ad}_h.t"; t.write_bytes(yaz_h(h[sh])); t.rename(D / f"{ad}_h.bin"); top += 1
    print(f"  yükseklik {X0 / q:g}_{Y0 / q:g}: {top} karo, {time.time() - t0:.0f} sn", flush=True); return top


def al2(b, iy, ix, f):                                                  # bloğun k/ uydu pikselleri
    j, i = iy[::f], ix[::f]; return np.asarray(b[j[0]:j[-1] + 1, i[0]:i[-1] + 1])[np.ix_(j - j[0], i - i[0])]


@lru_cache(1)
def model(): return json.load(open(A / "model.json"))


@lru_cache(1)
def paylar(): return ortu_payi()[1]


def uret(L, sec, yeniden_, is_=None):
    b = N; q = 750 * L; hepsi = []
    for cy in range(NY):
        for cx in range(NX):
            if sec and f"{cx}_{cy}" not in sec or not (VERI / f"{ {4: 'uydu40', 8: 'uydu20'}[L]}/N{42 - cy}E{25 + cx:03d}_nir.jpg").exists(): continue
            hepsi += [(L, cx * q + i, cy * q + j, yeniden_) for j in range(0, q, b) for i in range(0, q, b)]
    hepsi = [a for a in hepsi if karolar(*a[:3])]; print("blok", len(hepsi), flush=True)
    with get_context("spawn").Pool(3, maxtasksperchild=6) as h: print("karo", sum(h.imap_unordered(is_ or blok, hepsi, 1)))


def dizin():
    """dizin.json: duzey[L] = satır dizisi (kuzeyden güneye), her karakter bir karo: 0 yok, 1 var, 2 var ve _m.webp'si de var."""
    o = dict(ic=750, pay=9, renk=768, yuk=dict(ic=384, pay=2, boy=389, birim=.5, duzey=4), duzey={}); t = {}
    for L in (4, 8):
        v = {tuple(int(k) for k in f.name.split("_")[:2]) for f in (K2 / str(L)).glob("*_r.webp")}; m = {tuple(int(k) for k in f.name.split("_")[:2]) for f in (K2 / str(L)).glob("*_m.webp")}
        o["duzey"][L] = ["".join("0" if (x, y) not in v else "2" if (x, y) in m else "1" for x in range(NX * L)) for y in range(NY * L)]; t[L] = (len(v), len(m))
        for e in ("r.webp", "y.bin", "i.webp", "m.webp"):
            b = [f.stat().st_size for f in (K2 / str(L)).glob(f"*_{e}")]
            if b: print(f"düzey {L} _{e:7s}{len(b):5d} dosya {sum(b) / 1e6:7.1f} MB, ortanca {np.median(b) / 1e3:.0f} KB, en büyük {max(b) / 1e3:.0f} KB")
    json.dump(o, open(K2 / "dizin.json", "w"), separators=(",", ":")); d = [f.stat().st_size for f in SITE.rglob("*") if f.is_file()]
    print("karo (toplam, ağaç maskeli)", t, "| dizin", (K2 / "dizin.json").stat().st_size, "bayt | site", len(d), "dosya", round(sum(d) / 1e6, 1), "MB")


if __name__ == "__main__":
    t0 = time.time(); k = sys.argv[1]; sec = [a for a in sys.argv[2:] if a != "yeniden"]
    if k == "4y": uret(4, sec, "yeniden" in sys.argv, blok_y)
    elif k in "48": uret(int(k), sec, "yeniden" in sys.argv)
    else: {"egit": egit, "hazirla": hazirla, "dizin": dizin}[k]()
    print(k, round(time.time() - t0, 1), "sn")
