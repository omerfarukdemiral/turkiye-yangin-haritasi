# Veri kaynakları

Repodaki veri dosyaları aşağıdaki kaynaklardan işlenerek üretildi. Ham veri repoda yoktur.

| Kaynak | Kullanıldığı yer | Lisans, atıf |
|---|---|---|
| [NASA FIRMS](https://firms.modaps.eosdis.nasa.gov/), VIIRS S-NPP ve NOAA-20 | Yangın noktaları, skor | NASA'nın açık veri politikası. "We acknowledge the use of data from NASA's FIRMS" |
| [ESA WorldCover 2021 v200](https://esa-worldcover.org/) ve Sentinel-2 bileşimi | Orman örtüsü, zemin rengi, su maskesi | CC BY 4.0. © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium |
| [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), z9, z11, z12 | Yükseklik, deniz derinliği | Kaynak bazında atıf: [Tilezen Joerd](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) |
| [geoBoundaries](https://www.geoboundaries.org/) ADM1 | İl ve ülke sınırı | geoBoundaries gbOpen, CC BY 4.0 |
| geoBoundaries ADM2, © OpenStreetMap katkıcıları | İlçe sınırları (`ilce.json`, `ilce.bin`, `site/veri/ilceler.geojson`) | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) |
| © [OpenStreetMap](https://www.openstreetmap.org/copyright) katkıcıları, [Geofabrik](https://download.geofabrik.de/europe/turkey.html) Türkiye dosyası | Yollar (`site/varlik/y/`), tablodaki yol sütunları | ODbL 1.0 |
| [Microsoft RoadDetections](https://github.com/microsoft/RoadDetections), Nisan 2025, Western Asia | OpenStreetMap'te olmayan yollar (`site/varlik/y/`, sınıf 5), tablodaki yol sütunları | ODbL 1.0 |
| [WorldClim 2.1](https://www.worldclim.org/) | Skorun iklim bileşeni | Ticari kullanım ve yeniden dağıtım izne bağlıdır. İklim verisi repoda yoktur, yalnız ondan hesaplanan skor vardır |
| [three.js](https://threejs.org/) r188 | Çizim | MIT, `site/varlik/three/LICENSE` |
| [Plus Jakarta Sans](https://github.com/tokotype/PlusJakartaSans) | Yazı tipi | SIL Open Font License 1.1 |

Zemin renginin kaynağı [ESA WorldCover S2 RGBNIR](https://registry.opendata.aws/esa-worldcover-vito-composites/) karolarıdır.

`site/varlik/y/` klasörü ve `yollar-1` sürümündeki `y.tar`, iki ODbL kaynağından türetildi ve ODbL 1.0 ile sunulur. `site/veri/` içindeki tabloların sınırları ve yol sütunları ODbL'dir. Skor ve `yaz_iklimi` sütunları WorldClim'den türetildi; ticari kullanımda WorldClim koşullarına bakın. Tabloyu kullanırken `yangin.ofd.works` adresini ve yukarıdaki kaynakları yazmanız yeterli.

## Ham veriyi yerleştirme

Betikler ham veriyi `veri/` altında arar. Yalnız z12 yükseklik karolarının indiricisi (`araclar/11_yukseklik12.py`) repodadır, diğerleri elle hazırlanır.

| Yol | İçerik |
|---|---|
| `veri/firms/2021.csv` ... `2025.csv` | FIRMS ülke arşivi, VIIRS S-NPP |
| `veri/firms-noaa20/2021.csv` ... `2025.csv`, `2026-SP.csv`, `2026-NRT.csv` | FIRMS, VIIRS NOAA-20. 2026 dosyaları kendi FIRMS anahtarınla alınır |
| `veri/ortu/worldcover.npy` | WorldCover sınıfları, 375 piksel/derece, 24-48 D, 33-45 K çerçevesi, `uint8` |
| `veri/uydu/s2_rgbnir.npy` | Sentinel-2 bileşimi (R, G, B, NIR), 750 piksel/derece, 25-45 D, 35-43 K, `uint16` |
| `veri/uydu40/`, `veri/uydu20/` | Aynı bileşim, yaklaşık 40 ve 20 m, 1 derecelik karolar |
| `veri/yukseklik9/`, `yukseklik11/`, `yukseklik12/` | Terrarium PNG karoları, `{z}_{x}_{y}.png` |
| `veri/iklim/tmax.zip`, `prec.zip` | WorldClim 2.1, 10 dakika |
| `veri/osm/turkey-latest.osm.pbf` | Geofabrik, 658 MB |
| `veri/msyol/Western_Asia.zip` | Microsoft RoadDetections, 775 MB, açılmadan |
| `veri/sinir/iller.geojson`, `veri/ilce/ilceler.geojson` | geoBoundaries TUR ADM1 ve ADM2 |
