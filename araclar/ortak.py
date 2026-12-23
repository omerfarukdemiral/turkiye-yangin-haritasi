"""v2 betiklerinin paylaştığı ızgaralar, yollar, okuma işlevleri. Skor hesabı burada yok: ara/ içindeki v1 çıktıları kullanılır."""
import json, unicodedata
from functools import lru_cache
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
Image.MAX_IMAGE_PIXELS = None

KOK = Path(__file__).resolve().parent.parent
VERI, ARA, C = KOK / "veri", KOK / "ara", KOK / "ara/v2"
SITE = KOK / "site"                             # index.html, varlik/{harita,golge,sinama}.js ve stil.css elle yazılır
VAR = SITE / "varlik"
C.mkdir(exist_ok=True)

BATI, DOGU, KUZEY, GUNEY = 25, 45, 43, 35        # bütün katmanların ortak çerçevesi
NX, NY = 20, 8                                   # 1 derecelik hücreler
S = 750                                          # uydu: piksel / derece
Y = 384                                          # yükseklik: aralık / derece (~290 m x 225 m)
KM = 111.2
COS0 = float(np.cos(np.radians(39)))             # sahnenin düz izdüşümü
GUNES_AZ = 285                                   # güneşin yönü: haziran akşamı, batı-kuzeybatı

PLAKA = """Adana Adıyaman Afyonkarahisar Ağrı Amasya Ankara Antalya Artvin Aydın Balıkesir Bilecik Bingöl
Bitlis Bolu Burdur Bursa Çanakkale Çankırı Çorum Denizli Diyarbakır Edirne Elazığ Erzincan Erzurum Eskişehir
Gaziantep Giresun Gümüşhane Hakkâri Hatay Isparta Mersin İstanbul İzmir Kars Kastamonu Kayseri Kırklareli Kırşehir
Kocaeli Konya Kütahya Malatya Manisa Kahramanmaraş Mardin Muğla Muş Nevşehir Niğde Ordu Rize Sakarya Samsun Siirt
Sinop Sivas Tekirdağ Tokat Trabzon Tunceli Şanlıurfa Uşak Van Yozgat Zonguldak Aksaray Bayburt Karaman Kırıkkale
Batman Şırnak Bartın Ardahan Iğdır Yalova Karabük Kilis Osmaniye Düzce""".split()


def iller():
    """[(ad, [poligon -> [halka Nx2]])], plaka sırasında."""
    g = json.load(open(VERI / "sinir/iller.geojson")); s = {}
    for f in g["features"]:
        no = int(f["properties"]["shapeISO"].split("-")[1]); c = f["geometry"]["coordinates"]
        if f["geometry"]["type"] == "Polygon": c = [c]
        s[no] = (PLAKA[no - 1], [[np.array(h, float)[:, :2] for h in po] for po in c])
    assert sorted(s) == list(range(1, 82))
    return [s[i] for i in range(1, 82)]


def raster(olcek):
    """Türkiye maskesi; olcek = piksel / derece."""
    im = Image.new("L", (NX * olcek, NY * olcek), 0); d = ImageDraw.Draw(im)
    for _, pol in iller():
        for po in pol: d.polygon([tuple(q) for q in np.c_[(po[0][:, 0] - BATI) * olcek - .5, (KUZEY - po[0][:, 1]) * olcek - .5]], fill=1)
    return np.asarray(im) > 0


@lru_cache(1)
def ilce_halka():
    """İlçe sınırlarının dış halkaları (OSM; denizde kıyı çizgisini izler): [(Nx2, en küçük köşe, en büyük köşe)]."""
    o = []
    for g in (f["geometry"] for f in json.load(open(VERI / "ilce/ilceler.geojson"))["features"]):
        for po in [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]: a = np.array(po[0], float); o.append((a, a.min(0), a.max(0)))
    return o


def ilce_raster(bati, kuzey, h, w, q):
    """İlçelerin içi; q piksel/derece, sol üst köşe (bati, kuzey)."""
    im = Image.new("1", (w, h), 0); d = ImageDraw.Draw(im)
    for a, en, eb in ilce_halka():
        if eb[0] > bati and en[0] < bati + w / q and eb[1] > kuzey - h / q and en[1] < kuzey: d.polygon([tuple(v) for v in np.c_[(a[:, 0] - bati) * q - .5, (kuzey - a[:, 1]) * q - .5]], fill=1)
    return np.asarray(im)


@lru_cache(1)
def ortu_su():
    """WorldCover'da su olan yer (375/derece), bir hücre genişletilmiş."""
    w = np.load(VERI / "ortu/worldcover.npy", mmap_mode="r"); return nd.binary_dilation(np.asarray(w[2 * 375:10 * 375, 375:21 * 375]) == 80, np.ones((3, 3)))


def z9():
    """Terrarium z=9 mozaiği (metre, deniz tabanı dahil) ve coğrafi -> piksel dönüşümü."""
    m = np.zeros((13 * 256, 29 * 256), np.float32)
    for x in range(292, 321):
        for y in range(189, 202):
            a = np.asarray(Image.open(VERI / f"yukseklik9/9_{x}_{y}.png").convert("RGB")).astype(np.float32)
            m[(y - 189) * 256:(y - 188) * 256, (x - 292) * 256:(x - 291) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    def pik(lon, lat):
        n = 512 * 256; s = np.sin(np.radians(lat))
        return (.5 - np.log((1 + s) / (1 - s)) / (4 * np.pi)) * n - 189 * 256 - .5, (np.asarray(lon) + 180) / 360 * n - 292 * 256 - .5
    return m, pik


def dugum(olcek):
    """Köşe kayıtlı ızgaranın boylam ve enlemleri (uçlar dahil)."""
    return BATI + np.arange(NX * olcek + 1) / olcek, KUZEY - np.arange(NY * olcek + 1) / olcek


def merkez(olcek):
    return BATI + (np.arange(NX * olcek) + .5) / olcek, KUZEY - (np.arange(NY * olcek) + .5) / olcek


def kucult(a, k):
    h, w = a.shape[0] // k, a.shape[1] // k
    return a[:h * k, :w * k].reshape((h, k, w, k) + a.shape[2:]).mean((1, 3), dtype=np.float32)


def yeniden(a, ny, nx):
    """Alan ortalamalı yeniden örnekleme (tek kanal float)."""
    return np.asarray(Image.fromarray(a.astype(np.float32), "F").resize((nx, ny), Image.BOX if a.shape[1] > nx else Image.BICUBIC))


def srgb(x):
    x = np.clip(x, 0, 1); return np.where(x <= .0031308, 12.92 * x, 1.055 * x ** (1 / 2.4) - .055)
