"""3. adım: sayfanın yükleyeceği dosyalar -> site/varlik/

genel/   renk.webp   4000x1600 RGBA, alfa = kıyıya işaretli uzaklık
         egim.webp   3840x3072 gri, üst yarı doğuya, alt yarı kuzeye eğim (c = s/(|s|+0,25))
         isik.webp   3840x3072 gri, üst yarı güneş ufku (karekök), alt yarı gökyüzü görünürlüğü
         harita.webp 2000x2400 gri, üst üste: ülke sınırına uzaklık, deniz derinliği, Türkiye karasına uzaklık
         yuk.bin     1921x769 int16 (0,5 m), satır içi fark, gzip
k/       X_Y_a.webp 384, X_Y_b.webp 768 renk | X_Y_y.bin 389x389 yükseklik | X_Y_i.webp ışık
Kullanım: 3_karo.py genel | karo | veri   (birbirinden bağımsız, aynı anda çalışabilir)"""
import gzip, sys, time
from concurrent.futures import ProcessPoolExecutor
from ortak import *
yukle = lambda ad: np.load(C / f"{ad}.npy", mmap_mode="r")
b8 = lambda x: np.clip(x + .5, 0, 255).astype(np.uint8)
dogrusal = np.array([(i / 255 / 12.92 if i <= 10 else ((i / 255 + .055) / 1.055) ** 2.4) for i in range(256)], np.float32)
ufuk8 = lambda u: b8(np.sqrt(np.clip(u, 0, .7) / .7) * 255)


def sikis(h):
    """0,5 m basamak, satır içi fark, bayt düzlemlerine ayrılmış gzip."""
    q = np.round(h * 2).astype(np.int32); d = np.ascontiguousarray(np.diff(q, axis=1, prepend=0).astype("<i2")).view("u1").reshape(-1, 2)
    return gzip.compress(np.concatenate([d[:, 0], d[:, 1]]).tobytes(), 9)


def genel():
    G = VAR / "genel"; G.mkdir(parents=True, exist_ok=True)
    o, k = yukle("renk"), yukle("kiyi")
    def bant(y): return np.concatenate([yeniden(dogrusal[np.asarray(o[y:y + S, :, c])], S * 4 // 15, 4000)[..., None] for c in range(3)] + [yeniden(np.asarray(k[y:y + S]), S * 4 // 15, 4000)[..., None]], -1)
    p = np.vstack([bant(y) for y in range(0, NY * S, S)]); rgb = p[..., :3]
    # küçültmede yumuşayan ayrıntıyı geri ver
    L = rgb @ np.array([.25, .65, .1], np.float32); rgb = rgb * np.clip(1 + .7 * (L - nd.gaussian_filter(L, 1)) / np.maximum(L, .02), .75, 1.35)[..., None]
    im = np.dstack([b8(srgb(rgb) * 255), np.clip(p[..., 3:], 1, 255).astype(np.uint8)]); dn = yeniden((np.asarray(yukle("su")[::3, ::3]) == 2).astype(np.float32), 1600, 4000) > .9; im[(im[..., 3] < 30) & dn, :3] = (70, 74, 66)
    Image.fromarray(im, "RGBA").save(G / "renk.webp", quality=88, method=5, alpha_quality=70, exact=True)
    h = np.asarray(yukle("yuk")); hs = nd.gaussian_filter(h, .55)
    gy, gx = np.gradient(hs, KM * 1000 / Y, KM * COS0 * 1000 / Y); s = np.vstack([gx[1::2, 1::2], -gy[1::2, 1::2]])
    Image.fromarray(b8(128 + 127 * s / (np.abs(s) + .25))).save(G / "egim.webp", quality=76, method=5)
    q = np.vstack([ufuk8(nd.gaussian_filter(yukle("ufuk"), .7)[1::2, 1::2]), b8(np.asarray(yukle("gok"))[1::2, 1::2] * 255)])
    Image.fromarray(q).save(G / "isik.webp", quality=72, method=5)
    u = yeniden(np.asarray(yukle("ulke")), 800, 2000); d = np.asarray(yukle("derin")); uz = np.asarray(yukle("uzak"))
    su = np.asarray(yukle("su"))[::3, ::3]; g, i = [nd.distance_transform_edt(su != v).astype(np.float32) for v in (1, 2)]
    pay = np.clip((g - i) / 8 + .5, 0, 1); pay = yeniden(nd.gaussian_filter(pay, 1), 800, 2000)     # 1 deniz, 0 göl çevresi
    Image.fromarray(np.vstack([b8(128 + np.clip(u / 20, -1, 1) * 127), b8(pay * (70 + 185 * np.sqrt(np.clip(d, 0, 3500) / 3500))), b8(np.sqrt(np.clip(uz, 0, 400) / 400) * 255)])).save(G / "harita.webp", quality=90, method=5)
    (G / "yuk.bin").write_bytes(sikis(np.round(nd.gaussian_filter(h, 1.1)[::4, ::4] / 2) * 2))
    Image.open(ARA / "risk.png").save(G / "risk.png", optimize=True)
    for f in sorted(G.iterdir()): print(f"{f.name:14s}{f.stat().st_size/1e6:6.2f} MB")


def hucre(k):
    x, y = k; K = VAR / "k"; o, kiyi = yukle("renk"), yukle("kiyi")
    P = 9; iy, ix = np.clip(np.arange(y * S - P, y * S + S + P), 0, NY * S - 1), np.clip(np.arange(x * S - P, x * S + S + P), 0, NX * S - 1)
    r = np.asarray(o[iy[0]:iy[-1] + 1, ix[0]:ix[-1] + 1])[np.ix_(iy - iy[0], ix - ix[0])].copy(); a = np.asarray(kiyi[iy[0]:iy[-1] + 1, ix[0]:ix[-1] + 1])[np.ix_(iy - iy[0], ix - ix[0])]
    ul = nd.zoom(np.asarray(yukle("ulke")[y * 200:y * 200 + 200, x * 200:x * 200 + 200]), 768 / 200, order=1)
    dn = np.asarray(yukle("su")[iy[0]:iy[-1] + 1, ix[0]:ix[-1] + 1])[np.ix_(iy - iy[0], ix - ix[0])] == 2; r[(a < 3) & dn] = (70, 74, 66); r[ul < -3] = (60, 60, 58)       # görünmeyecek yer yer kaplamasın
    Image.fromarray(np.dstack([r, a]), "RGBA").save(K / f"{x}_{y}_b.webp", quality=80, method=4, alpha_quality=80, exact=True)
    l = kucult(dogrusal[r], 2); Image.fromarray(np.dstack([b8(srgb(l) * 255), b8(kucult(a.astype(np.float32), 2))]), "RGBA").save(K / f"{x}_{y}_a.webp", quality=80, method=4, alpha_quality=80, exact=True)
    jy, jx = np.clip(np.arange(y * Y - 2, y * Y + Y + 3), 0, NY * Y), np.clip(np.arange(x * Y - 2, x * Y + Y + 3), 0, NX * Y)
    al = lambda ad: np.asarray(yukle(ad)[jy[0]:jy[-1] + 1])[jy - jy[0]][:, jx]
    (K / f"{x}_{y}_y.bin").write_bytes(sikis(al("yuk")))
    Image.fromarray(np.vstack([ufuk8(al("ufuk")), b8(al("gok") * 255)])).save(K / f"{x}_{y}_i.webp", quality=82, method=4)


def secili():
    u = yukle("ulke"); s = yukle("sinif"); o2 = S // 2
    # Türkiye karası olan ya da sınırına 12 km'den yakın bölge içeren hücreler
    return [(x, y) for y in range(NY) for x in range(NX) if (np.asarray(s[max(0, y * o2 - 20):y * o2 + o2 + 20, max(0, x * o2 - 20):x * o2 + o2 + 20]) == 1).any()]


def karo():
    (VAR / "k").mkdir(parents=True, exist_ok=True); l = secili()
    with ProcessPoolExecutor(8) as ex: list(ex.map(hucre, l))
    t = {s: [f.stat().st_size for f in (VAR / "k").glob(f"*_{s}")] for s in ("a.webp", "b.webp", "y.bin", "i.webp")}
    print(len(l), "hücre", {s: (round(sum(v) / 1e6, 1), round(max(v) / 1e3)) for s, v in t.items()}, "(toplam MB, en büyük KB)")


def veri():
    VAR.mkdir(parents=True, exist_ok=True)
    m = json.load(open(ARA / "meta.json")); il = json.load(open(ARA / "iller.json")); dg = json.load(open(ARA / "dogrulama.json"))
    gen, boy = m["dogu"] - m["bati"], m["kuzey"] - m["guney"]; out = []
    for p, q, (ad, pol) in zip(il, m["il"], iller()):
        assert p["ad"] == ad; h = []
        for po in pol:
            a = po[0]; tut = [0]                                      # ~250 m'den sık noktaları at
            for i in range(1, len(a)):
                if np.hypot((a[i, 0] - a[tut[-1], 0]) * COS0, a[i, 1] - a[tut[-1], 1]) * KM > .25: tut.append(i)
            if len(tut) < 4: continue
            b = np.round((a[tut] - [BATI, GUNEY]) * 2000).astype(int); h.append(np.diff(b, axis=0, prepend=[[0, 0]]).ravel().tolist())
        out.append({**p, "m": [round(m["bati"] + q["m"][0] * gen, 3), round(m["kuzey"] - q["m"][1] * boy, 3)], "h": h})
    json.dump(dict(cer=[m["bati"], m["dogu"], m["guney"], m["kuzey"]], nokta=m["nokta"], hucre=[f"{x}_{y}" for x, y in secili()], iller=out,
                   dog=dict(skor=dg["skor"], agirlik=dg["agirlik"], suzme=dg["suzme"], olay=dg["olay_2025"], nokta=dg["nokta_2025"], spearman=dg["il_spearman_2025"])),
              open(VAR / "veri.json", "w"), ensure_ascii=False, separators=(",", ":"))
    (VAR / "yangin.bin").write_bytes((ARA / "yangin.bin").read_bytes())
    kar = "".join(chr(i) for i in range(32, 127)) + "ÇĞİÖŞÜçğıöşüÂâÎîÛû°·–—’‘“”…×²%"
    try:
        from fontTools import subset
        o = subset.Options(); o.flavor = "woff2"; o.layout_features = ["*"]; f = subset.load_font(str(VERI / "font/PlusJakartaSans.ttf"), o)
        s = subset.Subsetter(o); s.populate(text=kar); s.subset(f); subset.save_font(f, str(VAR / "PlusJakartaSans.woff2"), o)
    except Exception as e:
        print("woff2 üretilemedi, ttf kopyalanıyor:", repr(e)); (VAR / "PlusJakartaSans.ttf").write_bytes((VERI / "font/PlusJakartaSans.ttf").read_bytes())
    for f in sorted(VAR.iterdir()):
        if f.is_file(): print(f"{f.name:22s}{f.stat().st_size/1e6:6.3f} MB")


if __name__ == "__main__":
    t0 = time.time(); {"genel": genel, "karo": karo, "veri": veri}[sys.argv[1]](); print(sys.argv[1], round(time.time() - t0, 1), "sn")
