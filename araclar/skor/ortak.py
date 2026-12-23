"""Bütün betiklerin paylaştığı yollar, ızgara tanımı ve okuma işlevleri."""
import csv, json, unicodedata, zipfile
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

KOK = Path(__file__).resolve().parent.parent.parent
VERI = KOK / "veri"
ARA = KOK / "ara"            # ara çıktılar (npy, png, json)
ARA.mkdir(exist_ok=True)

# Analiz ızgarası: WorldCover'ın 6x6 pikseli = 0,016 derece (~1,4 x 1,8 km)
WC = 3 / 1125
KAT = 6
D = WC * KAT
SUT0, SUT1, SAT0, SAT1 = 93, 1313, 175, 582
BATI, DOGU = 24 + SUT0 * D, 24 + SUT1 * D
KUZEY, GUNEY = 45 - SAT0 * D, 45 - SAT1 * D
NX, NY = SUT1 - SUT0, SAT1 - SAT0
KM_LAT = 111.2
COS0 = float(np.cos(np.radians(39)))      # sayfadaki düz izdüşümün standart enlemi


def merkezler(nx=NX, ny=NY):
    lon = BATI + (np.arange(nx) + .5) * (DOGU - BATI) / nx
    lat = KUZEY - (np.arange(ny) + .5) * (KUZEY - GUNEY) / ny
    return lon, lat


def ortu_kirp():
    w = np.load(VERI / "ortu/worldcover.npy", mmap_mode="r")
    return np.asarray(w[SAT0 * KAT:SAT1 * KAT, SUT0 * KAT:SUT1 * KAT])


def blok_ort(a, k=KAT):
    h, w = a.shape
    return a.reshape(h // k, k, w // k, k).mean((1, 3), dtype=np.float32)


def noktalar(yil):
    """FIRMS satırlarını sayısal dizilere çevirir (süzme yok)."""
    with open(VERI / f"firms/{yil}.csv", newline="") as f:
        r = list(csv.DictReader(f))
    gun = np.array([np.datetime64(x["acq_date"]) for x in r])
    return dict(lat=np.array([float(x["latitude"]) for x in r]),
                lon=np.array([float(x["longitude"]) for x in r]),
                tip=np.array([int(x["type"]) for x in r]),
                guven=np.array([x["confidence"] for x in r]),
                frp=np.array([float(x["frp"]) for x in r]),
                gun=gun, ay=np.array([int(x["acq_date"][5:7]) for x in r]),
                yil=np.full(len(r), yil))


_mozaik = None
def yukseklik(lon, lat):
    """Terrarium karolarından çift doğrusal örnekleme (metre). lon, lat aynı boyda dizi."""
    global _mozaik
    if _mozaik is None:
        m = np.zeros((7 * 256, 15 * 256), np.float32)
        for x in range(146, 161):
            for y in range(94, 101):
                a = np.asarray(Image.open(VERI / f"yukseklik/8_{x}_{y}.png").convert("RGB")).astype(np.float32)
                m[(y - 94) * 256:(y - 93) * 256, (x - 146) * 256:(x - 145) * 256] = \
                    a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
        _mozaik = m
    n = 256 * 256
    px = (np.asarray(lon) + 180) / 360 * n - 146 * 256 - .5
    s = np.sin(np.radians(lat))
    py = (.5 - np.log((1 + s) / (1 - s)) / (4 * np.pi)) * n - 94 * 256 - .5
    return nd.map_coordinates(_mozaik, [py, px], order=1, mode="nearest")


def iklim(ad, aylar):
    """WorldClim aylıklarını okur; (aylar, satır, sütun) ve kırpılmış ızgaranın kökeni."""
    import rasterio
    from rasterio.windows import Window
    kat = []
    for a in aylar:
        with rasterio.open(f"zip://{VERI}/iklim/{ad}.zip!wc2.1_10m_{ad}_{a:02d}.tif") as d:
            c0, r0 = int((24 + 180) * 6), int((90 - 44) * 6)
            v = d.read(1, window=Window(c0, r0, 23 * 6, 10 * 6)).astype(np.float32)
            v[(v < -1000) | (v > 1e5)] = np.nan
            kat.append(v)
    return np.array(kat), (24.0, 44.0, 1 / 6)


# Plaka sırası; geoBoundaries'teki shapeISO ile adları çapraz denetlemek için
PLAKA = """Adana Adıyaman Afyonkarahisar Ağrı Amasya Ankara Antalya Artvin Aydın Balıkesir Bilecik Bingöl
Bitlis Bolu Burdur Bursa Çanakkale Çankırı Çorum Denizli Diyarbakır Edirne Elazığ Erzincan Erzurum Eskişehir
Gaziantep Giresun Gümüşhane Hakkâri Hatay Isparta Mersin İstanbul İzmir Kars Kastamonu Kayseri Kırklareli Kırşehir
Kocaeli Konya Kütahya Malatya Manisa Kahramanmaraş Mardin Muğla Muş Nevşehir Niğde Ordu Rize Sakarya Samsun Siirt
Sinop Sivas Tekirdağ Tokat Trabzon Tunceli Şanlıurfa Uşak Van Yozgat Zonguldak Aksaray Bayburt Karaman Kırıkkale
Batman Şırnak Bartın Ardahan Iğdır Yalova Karabük Kilis Osmaniye Düzce""".split()


def iller():
    """[(ad, [poligon -> [halka Nx2]])], plaka sırasında; adlar resmî yazımla."""
    g = json.load(open(VERI / "sinir/iller.geojson"))
    s = {}
    for f in g["features"]:
        p = f["properties"]
        ad = unicodedata.normalize("NFC", p["shapeName"]).strip()
        no = int(p["shapeISO"].split("-")[1])
        dogru = PLAKA[no - 1]
        if ad != dogru:
            print("il adı düzeltildi:", ad, "->", dogru)
        c = f["geometry"]["coordinates"]
        if f["geometry"]["type"] == "Polygon":
            c = [c]
        s[no] = (dogru, [[np.array(h, float)[:, :2] for h in po] for po in c])
    assert sorted(s) == list(range(1, 82))
    return [s[i] for i in range(1, 82)]


def il_raster(nx, ny, liste=None):
    """İl numarası (1-81), 0 = Türkiye dışı."""
    im = Image.new("L", (nx, ny), 0)
    d = ImageDraw.Draw(im)
    for i, (_, pol) in enumerate(liste or iller(), 1):
        for po in pol:
            for k, h in enumerate(po):
                xy = np.c_[(h[:, 0] - BATI) / (DOGU - BATI) * nx - .5, (KUZEY - h[:, 1]) / (KUZEY - GUNEY) * ny - .5]
                if k == 0:
                    d.polygon([tuple(q) for q in xy], fill=i)
                # iç halkalar (varsa) komşu ilin poligonuyla zaten dolar
    return np.asarray(im)
