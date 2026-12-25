# Yöntem, v2

Harita, Türkiye'de orman yangını riskinin nerede daha yüksek olduğunu **göreli** olarak gösterir. Skor 0-100 arasıdır. Resmî bir tahmin değildir ve "yangın çıkma olasılığı" olarak okunamaz.

v2'de ve ardından gelen yakın bakış, orman ve yangın sırası eklerinde yalnız görüntü ve arayüz değişti. **Skor, il sıralaması ve doğrulama sayıları v1 ile aynıdır**; `ara/` içindeki hazır çıktılardan okunur. Hesabın ayrıntısı ve sınırlılıkları `SKOR.md` içindedir.

## Skorun özeti

- Geçmiş yangın %35, yaz iklimi %35, orman ve çalı örtüsü %20, eğim %10. Yanıcı örtü yoksa skor sıfıra iner.
- 2021-2024 ile kuruldu, 2025 ve 2026 ile sınandı. 2026 noktaları skora girmez.

| En riskli alanın yakaladığı nokta | Türkiye, 2025 | Türkiye, 2026 | Yalnız ormanlık, 2025 | Yalnız ormanlık, 2026 |
|---|---:|---:|---:|---:|
| %10'luk alan | %64 | %90 | **%31** | **%33** |
| %20'lik alan | %85 | %95 | **%49** | **%78** |
| AUC | 0,90 | 0,92 | 0,73 | 0,79 |

Haritadaki ve sınamadaki noktaların tamamı NOAA-20 uydusundandır (17.932 nokta, 22 Aralık 2026'ya kadar), yıllar birbiriyle kıyaslanabilir. Skor değişmedi: S-NPP 2021-2024 ile kuruludur (S-NPP verisi 2026'da kesintili olup Kasım başında bitti). Aynı skor S-NPP 2025 noktalarıyla %63 / %29 veriyordu. 1 Ekim 2026 sonrası ön (NRT) veridir. 2026 sonucunu birkaç büyük yangın belirler. Süzgeç: `araclar/skor/3_noaa20.py`, ekleme: `araclar/10_noaa20.py`.

Türkiye sütunları iyimserdir, çünkü ormansız yerleri elemek kolaydır. Orman içinde ayırt etme gücü orta düzeydedir.

## Görüntü nasıl kuruldu

**Zemin.** Sentinel-2 yansıtımı üç düzeyde durur. Atmosfer payı çıkarıldı, uydu geçişindeki güneşin yamaç gölgesi C yöntemiyle azaltıldı, tek piksellik benekler kırpıldı, parlak uca yumuşak omuz verildi. Küçük veri boşlukları komşu renkten dolduruldu. Doygunluk bilerek düşük tutuldu. Görüntü tek bir günün fotoğrafı değil, birleşik görüntüdür; indirme kaydında yılı yazmıyor. Tarihi yangınların tarihiyle aynı değildir, yangın öncesini ya da sonrasını göstermez.

| Düzey | Karo | Renk pikseli | Yükseklik aralığı | Kapsam |
|---|---|---:|---:|---|
| `k/` | 1 derece | 115 x 148 m | 235 m (z9) | 120 hücre |
| `k2/4` | 1/4 derece | 29 x 37 m | 28 x 36 m (z12) | 1.467 karo, Türkiye karasının tamamı |
| `k2/8` | 1/8 derece | 14 x 19 m | üst düzeyden | 1.334 karo, Ege, Akdeniz ve Güney Marmara'da 25 derecelik hücre |

Düzey 8 karolarının 576'sı deniz görmeyen hücrededir. Datça'nın batısını içeren hücrenin (36N 27D) düzey 8 karosu yoktur; orada en ince renk düzey 4'tür.

Üç düzey aynı ton ayarından geçer. İnce karonun payı kameradan uzaklaştıkça sıfıra iner ve ağ örgüsü o uzaklıktan sonra biter; düzeyler arasında yarık ya da renk basamağı olmaması buna dayanır.

**Su.** Su maskesi yeşil ve yakın kızılötesi bantlardan (NDWI) çıkarıldı. İlçe sınırlarının dışında kalan ve WorldCover'ın su dediği karanlık ya da verisiz kıyı pikseli denize sayılır; bu kural olmadan Marmaris'in güneyindeki gibi koylar kara çiziliyordu. Bir iki piksel genişliğindeki akarsu daha düşük eşikle ve kopukları kapatılarak izlenir, yatağının rengi kıyıdan alınır. Uydu pikselinden dar dere su olarak çizilmez, üstü ağaçla örtülü akarsu yer yer kesilebilir. Denizin rengi uydudan değil, gerçek derinlikten gelir. Derinlik verisi olmayan parçalar (deniz alanının yaklaşık %3'ü, en belirgini İskenderun Körfezi) komşu derinlikten dolduruldu. 418 göl düzlendi.

**Kabartma.** Dikey abartı uzakta **2,4**, 70 km'de **1,6**, 12 km ve daha yakında **1,2** kattır (v1'de 9'du); arada sürekli değişir. Dünyanın eğriliği uygulanır. Kamera araziye girmez: en yakın bakış masaüstünde yaklaşık 160 m genişliktir ve bakış arazinin üstünde tutulur.

**Işık ve hava.** Tek güneş: yön 285 derece, gerçek araziye göre yükseklik 10,2 derece. Akşam ışığı bir görsel seçimdir. Dağ gölgesi önceden hesaplanmış ufuk açısından, ortam örtmesi 10 yöndeki gökyüzü görünürlüğünden gelir; abartı değişse de gölgenin yeri değişmez. Vadi pusunun yeri araziden (`vadi.bin`: çevresine göre alçak ve kapalı yerler) hesaplanır, yoğunluğu elle seçildi ve gözlenmiş sis değildir. Yüksek riskli yerde pus inceltilir ve gölgeye küçük bir dolgu ışığı verilir ki kırmızı okunsun. Uzaklıkla hava perspektifi ve filmik ton eşleme (ACES eğrisi) vardır.

**Orman.** `_m.webp` karosu ağaç yoğunluğunu, doğal bitkiyi ve insan yüzeyini (tarla, yerleşim, yol) taşır. Kaynağı Sentinel-2'nin NDVI değeri ile dokusudur; ayırt edici, ESA WorldCover 2021 sınıflarıyla eğitildi. Yaklaşınca bu yoğunluğa göre tek tek ağaç dikilir; ağaçların başladığı uzaklık ekranın boyuna bağlıdır, 900 piksel yüksek pencerede yaklaşık 6,5 km, telefonda 4,5-5 km'dir. Tür yüksekliğe ve bölgeye göre seçilir (kızılçam, karaçam, sarıçam, fıstık çamı, sedir, göknar, ladin, ardıç, kayın, kestane, meşe, baltalık meşe, zeytin, maki; `bitki.js` içindeki `turTablosu`). Aynı tür 60-150 m'lik kümeler hâlinde dikilir. En yakında ağaçlar dal ve sürgünleriyle gerçek geometridir, dik ve açık yere kaya, yere ot ve eğrelti eklenir; bunların yeri de temsilîdir. Boylar gerçek ölçülüdür, uzaktan görünsün diye büyütülmez. Orman sınırının üstüne (2.150-2.500 m arasında azalarak, kuzeydoğunun içinde 200 m daha yukarıda) ve 1.900 m üstündeki küçük kopuk kümelere ağaç dikilmez. Uydu zeytinlik, narenciye ve fındık gibi bahçeleri ormandan her yerde ayıramaz; Çukurova gibi böyle yerlerde de ağaç dikilir. Ağaçların bittiği uzaklıkta aynı ormanın dokusu başlar; tonu ağaçlarınkine çekilir, uzaklaştıkça uydunun rengine döner. Bakış 5 km'den 6 km'ye çıkarken orman renginin ortalama farkı (Lab dE) Maçka'da 3,3, Bolu'da 2,1'dir.

**Risk katmanı.** Uydu dokusunun parlaklık kırıkları korunur, tonu skora göre kırmızıya döner. Katman açıkken düşük riskli yer hafifçe açılır ve doygunluğu azalır. Lejant, haritadaki kırmızıyla aynı ışık ve ton eşlemesinden çizilir. v1.1'de skalanın en koyu ucu açıldı ve riskli yerde gölge yumuşatıldı, çünkü koyu kırmızı dağ gölgesiyle karışıyordu; skor aynıdır. Skor ızgarası yaklaşık 1,4 x 1,8 km'dir; yakında görülen yumuşak geçiş ara değerdir, ek bilgi değildir. Bu yüzden 10,5 km'den yakında renk solar ve 7 km'de beşte birine (%22) iner; solarken parlaklık uydununkine döner, yoksa kırmızı ile yeşil çamurlu bir kahverengide buluşuyordu. Risk ve uydu görünümü arasındaki ortalama renk farkı Marmaris'te (Lab dE) 13 km'de 26, 9 km'de 19, 7 km'de 6, 3 km'de 5'tir. Renk tek başına okunamadığı için 9 km'den yakında, ilçe seçili değilse, lejantın yerine bakılan ilçenin adı ve skoru yazılır.

**Yangın noktaları.** Her VIIRS noktası bir kordur; parlaklığı, rengi ve boyu ısıl güçle artar. Her noktaya doğu-batı ve kuzey-güney yönünde en çok 110 m, çaprazda en çok yaklaşık 155 m'lik sabit bir kaydırma verilir. Bu, 375 m'lik uydu pikselinin içindedir ve tarama çizgilerinin ızgara gibi görünmesini kırar. Noktalar açıkken sahne kararır, ama arazi seçilebilsin diye geceye bir ortam ışığı payı bırakılır.

**Yangın sırası.** Yıl seçilince noktalar FIRMS `acq_date` ve `acq_time` sırasıyla yanar, ekrandaki tarih Türkiye saatidir (UTC+3). Aynı uydu geçişindeki noktalar en çok 0,3 saniye içine dağıtılır, yoksa hepsi tek karede patlardı. Zaman, uydunun gördüğü andır, yangının başladığı an değil. `prefers-reduced-motion` açıksa ya da sayfa yıl seçili bir adresle açılırsa noktalar doğrudan görünür; "Yeniden oynat" sırayı baştan başlatır.

**Yanık alan.** Yalnız yıl seçiliyken, o yılın noktalarının çevresinde zemin koyulaşır, ağaçlar kararır ve seyrekleşir. Ölçülmüş yanık sınırı değildir.

**Yollar.** Yalnız gösterilir, skora girmez. Risk rengiyle aynı görünümdedir; ülke ölçeğinde soluklaşır. Riskli ormanda en yakın yola yaklaşık 1 km'den uzak yer mora boyanır. OpenStreetMap'ten araçla gidilebilen yollar alındı (ana yol, köy ve bağlantı yolu, sokak ve hizmet yolu, `track`); tünel, patika ve yaya yolu alınmadı. Microsoft RoadDetections'tan (Nisan 2025, görüntüden otomatik) yalnız OpenStreetMap yolundan 25 m'den uzak kalan ve en az 80 m süren parçalar eklendi, rayların 20 m yakını atıldı. Bu yaklaşık 208 bin km'dir, 15 bin km'si riskli ormandadır. Uzaklık, 58 x 74 m ızgarada düz çizgiyle ölçülür; arazi, engel, yolun durumu ve genişliği hesaba katılmaz, süre anlamına gelmez. "Riskli orman", skoru 40 ve üstü orman ve çalıdır (42.342 km²).

| Riskli ormanın yola uzaklığı | Yalnız OpenStreetMap | İki kaynak |
|---|---:|---:|
| 500 m'den uzak | %35,4 | %18,2 |
| 1 km'den uzak | %16,8 | %4,7 |
| 2 km'den uzak | %4,2 | %0,5 |
| Ortalama | 538 m | 298 m |

Denetim, başka bir uydu görüntüsünde (Esri) gözle yapıldı; örnek küçüktür. Riskli ormana düşen 30 rastgele Microsoft yol noktasının 25'inde yol açıkça görünüyordu, 4'ü belirsizdi, 1'i dere yatağına benziyordu. "1 km'den uzak" çıkan 24 rastgele noktanın 20'sinin çevresinde yol görünmüyordu, 4'ünde iki kaynağın da kaçırdığı yol vardı. Bakılan pencere yaklaşık 950 m genişliktedir, 1 km'lik çevrenin tamamını kapsamaz; kaçırılan yol daha çok olabilir.

**Komşu ülkeler** karanlıkta bırakıldı. Sınır geoBoundaries'ten gelir, geçiş yaklaşık 3 km'dir.

### Yapay olan

- Tek tek ağaçlar: yer, boy, tür ve biçim koddan gelir. Gerçek olan yalnız yoğunluk haritasıdır.
- Yaklaştıkça beliren (900 piksel yüksek pencerede yaklaşık 18 km'den başlar, 15 km'den yakında haritanın altında "Zemin dokusu temsilîdir" diye yazar) kaya, toprak, ot ve çalı dokusu ile yamaç boyunca inen dere ve yarık izleri. Uydu renginin çevresinde oynar, gözlem değildir. Aynı uzaklıkta uydu görüntüsü de keskinleştirilir, bu yüzden parça kenarları gerçekte olduğundan nettir.
- Uydu pikselinden ince görünen taç pürüzü ve küçük yamaç kırıkları. İnce karo indikçe payı azalır.
- Yanık zemin, yanmış ağaç, ince duman ve kor ışığı.
- Vadi pusunun yoğunluğu, güneşin rengi, yakın bakışta artan pozlama ve gölge dolgusu.
- Binalar çizilmez. Yol çizgisinin kalınlığı ve rengi temsilîdir, yolun çevresindeki ağaçlar çizgi görünsün diye kaldırılır. Yerleşim, uydunun açık-koyu dokusuyla görünür ve sayfa bunu "binalar çizilmez" diye yazar. Elde daha ince gerçek veri olmadığı için kentte tekerlek ve düğmeler 3,2 km'de durur. Kent, insan yüzeyi ile yan yana piksellerin farkından tanınır; Iğdır ve Trakya gibi yerlerde sık parçalı tarla da kent sayılabilir.
- Deniz yüzeyindeki pürüz ve yansıma.
- Deniz ve göl adlarının yerleri elle girildi, yaklaşıktır. İl ve ilçe adı, bölgenin en iç noktasına yazılır; yerleşim merkezini göstermez.

## İlçeler

**Veri.** `veri/ilce/ilceler.geojson`, geoBoundaries ADM2 (2021, OpenStreetMap kaynaklı, ODbL). Görev metni 999 kayıttan söz ediyordu, dosyada **973** kayıt var. İnceleme sonucu:

- Yinelenen, üst üste binen veya ilçe olmayan kayıt çıkmadı, bu yüzden hiçbir kayıt atılmadı. Kayıtların örtüştüğü alan 0 km².
- İl ataması alan örtüşmesiyle yapıldı. Her ilçe alanının en az %94,5'iyle tek bir ile düşüyor (en düşüğü Adalar). İl başına ilçe sayısı 81 ilin hepsinde betiğe yazılı resmî sayıyla aynı; tutmazsa betik durur.
- 60 ad düzeltildi. "Adıyaman merkez", "Giresun District", "Ardahan" gibi 50 il merkezi "Merkez" oldu (biri dosyada zaten öyleydi, toplam 51), haritada il adıyla yazılır. Kalanı yazım: Imbros Gökçeada, Prince Islands Adalar, Ulukisla Ulukışla, Ayvacik Ayvacık, Ilıç İliç, İbradi İbradı, Kahta Kâhta, Karakeçeli Karakeçili, Şarkîkaraağaç Şarkikaraağaç, Gediz Merkez Gediz.
- 25 ad birden çok ilde geçiyor. Aramada ve adreste il adıyla ayrılır. Aynı ilde aynı ad yok.

**Skor.** `ara/risk.npz` içindeki hücre skorunun ilçe içindeki alan ağırlıklı ortalaması. Kural ille aynı: hücre merkezi hangi ilçedeyse hücre onundur. Orman payı aynı hücrelerin orman ve çalı oranıdır.

**Küçük ilçeler.** İçine 20'den az hücre düşen 36 ilçeye skor, sıra ve orman payı verilmez; sayfa nedenini yazar. 25'i İstanbul'dadır. Eşik ölçümle seçildi: merkez kuralı ile tam alan örtüşmesi arasındaki fark 12-20 hücreli ilçelerde 11,6 puana kadar çıkıyor, 20'den çok hücresi olanlarda en çok 1,7 puan. Türkiye sırası skoru olan 937 ilçe içindedir.

**Tutarlılık.** İlçelerin alan ağırlıklı ortalaması ilin yayımlanan skorundan ortalama 0,04, en çok 0,18 puan (Osmaniye) ayrılıyor. Nokta toplamı aynı (17.932). 24 ilde yıl başına en çok 8 nokta komşu ile kayıyor, çünkü il ve ilçe sınırları iki ayrı dosyadan gelir. İl sayıları değiştirilmedi. Kıyıda poligon dışında kalan noktalar en yakın ilçeye yazıldı.

**Sadeleştirme.** Sınırlar komşuların paylaştığı 3.065 yaya bölündü ve her yay bir kez sadeleşti, bu yüzden ortak kenar yırtılmaz. Köşe sayısı 406.320'den 118.310'a indi (hoşgörü 45 m). Üç ayrıntı düzeyi iç içedir (45, 260, 1100 m). 0,04 km²'den küçük 108 adacık çizilmez.

**Çizim.** Çizgi ayrı bir şerit değil, arazinin boyasıdır. Her karede ekranla aynı bakıştan küçük bir dokuya en yakın sınır parçasının numarası yazılır; arazi gölgelendiricisi o parçaya uzaklığı gerçek yer noktasından ekran pikseline çevirir. Kalınlık her yakınlıkta aynıdır, dağın arkasındaki çizgi görünmez. Seçili sınır Petronas yeşili, üstteki il beyaz, diğer ilçeler ince ve siliktir.

**Bileşenler ve tablo.** Paneldeki "Neden bu skor" sayıları, dört bileşenin bölgedeki alan ağırlıklı ortalamasıdır (0-100). Skor bunların doğrudan toplamı değildir: ağırlıklı toplam önce hücrede örtü kapısından ve üs dönüşümünden geçer, sonra ortalaması alınır. Ekranda skor tam sayıya yuvarlanır, tabloda bir ondalık durur. `12_liste.py`, bileşenlerden yeniden kurduğu skorun yayımlanan skorla aynı olduğunu denetler.

## Dosyalar ve yükleme

| | Boyut |
|---|---:|
| Açılışta inen (sıkıştırmasız dosya boyutu, ilçeler dahil) | 11,5 MB |
| Genel görünümden yakına uçuşun eklediği, masaüstü (1600x900; 5 yer, 0,85-30 km) | 2,7-6,6 MB, ortalama 4,5 |
| Genel görünümden yakına uçuşun eklediği, telefon (390x844; aynı yerler) | 2,1-4,2 MB, ortalama 3,0 |
| Tekerlekle ya da izleme yüzeyiyle genel görünümden 1 km'ye iniş, masaüstü (piksel oranı 1 ve 2) | 4,4-4,7 MB |
| İki parmakla genel görünümden 1,4 km'ye iniş, telefon | 2,4-2,8 MB |
| Bütün `site/` (`k2/` ve `y/` karoları dahil) | yaklaşık 1,2 GB, 13.400 dosya (diskte) |
| En büyük tek dosya | 4,2 MB (`veri/ilceler.geojson`), haritada 1,8 MB |

Türkiye 1 derecelik 120 hücreye bölündü. Yaklaşınca sırayla orta renk (375 piksel/derece), yükseklik ve ışık (384), keskin renk (750) iner. Ardından `k2/` karoları kameraya yakınlık sırasıyla iner; gereken uzaklık dışına çıkanın inişi yarıda kesilir. Uçuş sırasında yol üstündeki yerler için yalnız kaba karo, varış yeri için ince karo istenir. Tekerlek ve iki parmakla hızlı yakınlaşırken de öyledir: ince karo el durunca (farede 0,3, dokunmada 0,45 saniye) istenir. Yatık bakışta ufka yakın hücrelerin ince karosu istenmez.

Bağlantı koparsa karo 2, 5, 15, 30 ve 60 saniye arayla yeniden istenir, bağlantı dönünce ya da ilk karo yeniden inince ötekiler sırasını beklemeden hemen denenir; bu sırada sol altta ayrıntının beklendiği yazar. Yalnız sunucuda gerçekten olmayan karo (404) kalıcı olarak bırakılır.

Orman, açılıştan yaklaşık bir saniye sonra boş zamanda, kısa dilimlerle kurulur; böylece ormana ilk iniş donmaz. Uzakta kalan karolar bellekten atılır: masaüstünde en çok 36 hücre, 44 düzey 4 ve 26 düzey 8 karosu; telefonda 12 hücre (geçişte 16) ve 12 düzey 4 karosu, düzey 8 hiç inmez. İlçe verisi (`ilce.json`, `ilce.bin`, 0,6 MB) harita kurulduktan sonra iner. Telefonda çizim en çok yaklaşık 1,5 milyon pikseldir ve ağaç sayısı düşürülür. Hareket sırasında ekran kartı yetişmezse çözünürlük iner (sık pikselli ekranda tek seferde üçte ikisine), harita durunca tam değerine döner.

`fontTools` ortamda olmadığı için yazı tipi woff2'ye indirgenemedi, ttf olarak duruyor (176 KB). `3_karo.py veri`, `fontTools` bulursa `PlusJakartaSans.woff2` üretir; o durumda `stil.css` içindeki yol da değiştirilmelidir.

## Yeniden üretme

Ham veri repoda yoktur; hangi dosyanın nereye konacağı `KAYNAKLAR.md` içindedir. Proje kökünden, sırayla:

```
.venv/bin/python araclar/skor/1_risk.py    # skor ve doğrulama -> ara/
.venv/bin/python araclar/skor/2_doku.py    # risk ızgarası, meta.json
.venv/bin/python araclar/1_arazi.py        # maskeler, yükseklik, ufuk, gökyüzü (~45 sn)
.venv/bin/python araclar/1b_derin.py       # deniz derinliği, uzaklık
.venv/bin/python araclar/2_renk.py         # uydu rengi
.venv/bin/python araclar/3_karo.py genel   # bu üçü aynı anda çalışabilir
.venv/bin/python araclar/3_karo.py karo
.venv/bin/python araclar/3_karo.py veri
.venv/bin/python araclar/5_ilce.py         # ilçe sınırı, adı, skoru; rapor ara/v2/ilce-rapor.json (~8 sn)
.venv/bin/python araclar/6_yakin.py egit     # ağaç ayırt edicisi (WorldCover örnekleriyle)
.venv/bin/python araclar/6_yakin.py hazirla
.venv/bin/python araclar/6_yakin.py 4        # k2/4; karosu olan blok atlanır, sonuna "yeniden" eklenirse atlanmaz
.venv/bin/python araclar/11_yukseklik12.py   # z12 yükseklik karolarını indirir (~1,7 GB)
.venv/bin/python araclar/6_yakin.py 4y       # k2/4 yükseklik ve ışığı z12'den (_h.bin, _g.webp)
.venv/bin/python araclar/6_yakin.py 8        # k2/8
.venv/bin/python araclar/6_yakin.py dizin    # k2/dizin.json
.venv/bin/python araclar/7_isik.py           # vadi.bin (~5 sn)
.venv/bin/python araclar/skor/3_noaa20.py  # NOAA-20 noktalarını süzer, skoru 2025 ve 2026 ile sınar
.venv/bin/python araclar/10_noaa20.py        # yangin.bin, yangin-zaman.bin ve yıl sayıları
.venv/bin/python araclar/13_yol_oku.py       # OSM yolları -> ara/yol/osm.npz
.venv/bin/python araclar/13_yol_oku.py demiryolu
.venv/bin/python araclar/16_yol_uydu.py      # OSM'de olmayan Microsoft yolları -> ara/yol/ms.npz
.venv/bin/python araclar/14_yol_uzak.py osm ms   # yola uzaklık
.venv/bin/python araclar/15_yol_karo.py osm ms   # site/varlik/y/
.venv/bin/python araclar/12_liste.py         # ilçe skorunun bileşenleri, site/veri/ilceler.csv ve .geojson
node araclar/cek.mjs 'kapak|sinema=2.3|1200|630'
.venv/bin/python araclar/4_kapak.py        # paylaşım görseli, boyut dökümü
```

Sayfanın elle yazılan kaynağı `site/index.html` ile `site/varlik/` içindeki `harita.js` (veri, kamera, arayüz), `golge.js` (arazi gölgelendiricisi), `hava.js` (ışık ve pus), `agac.js` (orman), `bitki.js` (ağaç, kaya ve ot modelleri, tür kuralı), `yangin.js` (yangın sırası, yanık alan), `yol.js` (yollar ve yola uzaklık), `sinama.js` ve `stil.css`'tir. Ara çıktılar `ara/v2/` içindedir (yaklaşık 1 GB, silinebilir).

## Kullanım

- İl üzerine gelince sınırı ve adı belirir, tıklayınca seçilir. İl seçiliyken ya da yeterince yaklaşınca (1 piksel 0,36 km'den küçükse) ilçeler açılır ve tık ilçeyi hedefler.
- Üstteki yol (Türkiye / Muğla / Marmaris) o düzeye götürür. Denize tıklamak ve Esc bir düzey yukarı çıkarır. 14 km'den yakında tık kamerayı götürmez: yalnız seçer, seçili bölgede hiçbir şey yapmaz.
- Arama illeri ve ilçeleri birlikte bulur, Türkçe karakter gerekmez, "mugla mar" gibi iki parça da olur.
- Tekerlek veya iki parmak yakınlaştırır, çift tık iki kat yaklaştırır, sürükleme kaydırır. Sağ tuşla ya da Shift ile sürüklemek döndürür ve eğer.
- Klavye: oklar kaydırır, `+` ve `-` yakınlaştırır, Shift ile oklar döndürür, `0` başa döner. Kısayollar bir düğme odaktayken de çalışır; yazı kutusunda ve açık metinde çalışmaz.
- Yıllar tek tek ya da "Tümü" ile açılır. Bölge seçiliyken yıl açılınca risk rengi kalkar, yıl kapanınca döner.
- Telefonda bilgi alttan gelir: kapalı, yarım, tam. Dikey ekranda genel bakış batıdan doğuya döner; yön, ülkeyi ekrana en büyük sığdıran açıdan seçilir.
- Yıl: tek seçim ya da "Tümü" (altı yıl birikerek). Zaman çizelgesi (`yangin.js`, `arayuz`) o güne kadar görülen nokta sayısını gösterir ve sürüklenir. Bölge seçiliyken film o bölgenin noktalarına göre yavaşlar, risk rengi kalkar ki yanan yer görünsün. Birden çok yıl yazan eski adresler "Tümü"nü açar.
- Adres: `#il=Muğla&ilce=Marmaris`, `#yangin=2021` (`2021,2025` veya `tum`), `#bak=boylam,enlem,uzaklık_km,yön,eğim`, `#yontem`. Eğimde 0 tepeden bakıştır. Seçim tarayıcı geçmişine yazılır; yıl yeni kayıt açmaz ve geri tuşuyla değişmez.
- Geliştirme: `#en=390&boy=844&dokun` telefon düzeni, `#alan=yarim`, `#ara=ke`, `#azhareket`, `#webglyok`, `#olcum`. Sınamalar: `#sinama=hareket`, `secim`, `ilce`, `arama`, `gecmis`, `mobil`, `duzen`, `sinema`. `node araclar/sina.mjs 'duzen&dokun|390|844' hareket ...` sınamaları sırayla çalıştırır. Düzen sınaması şu boylarda denenmelidir: 1600x900, 1440x900 ve `&dokun` ile 390x844, 360x640, 768x1024, 1024x768, 1280x720, 667x375, 740x360, 800x360, 844x390. `node araclar/cek.mjs 'ad|adres|en|boy|piksel oranı|js' ...` gerçek zamanlı ekran görüntüsü alır; inen veriyi, açılış süresini ve konsolu yazar (`-d klasör` başka bir sürümü açar). Birkaç adresi birden çekmek için `araclar/toplu.py 'ad|hash|en|boy' ...`. `araclar/olc_goruntu.py ad ad:kiyas` görüntünün parlaklığını, koyu ve yanmış payını, keskinliğini ve iki görüntünün renk farkını ölçer; `araclar/yanyana.py çıktı genişlik sütun ad ...` görüntüleri yan yana dizer.

## Video

```js
await sinema.hazirla();          // turun bütün karoları ve orman
for (let i = 0; i < sinema.sure * 30; i++) { await sinema.kare(i / 30); /* ekran görüntüsü al */ }
```

Hazır kayıtçı: `node araclar/sinema.mjs kayit klasör` (900 JPEG kare) ya da `node araclar/sinema.mjs kare önek 1.5,13,20`. `goruntu.sh` sanal saatle çalıştığı için sinema karesi çekemez.

30 saniyelik tur: Türkiye, Muğla, Marmaris, 2021 yangınları (gerçek gün sırası, 28 Temmuz'dan başlar), yanık sınırındaki ormana iniş (17,2-19,2), Kemer kıyısı (23,7-26,2), Türkiye. `kare(t)` söz döndürür; söz, o karenin karoları inip çizildikten sonra çözülür. Görüntü yalnız t'ye ve pencere boyuna bağlıdır, çağrı sırası sonucu değiştirmez. `#sinema=14.5` tek kareyi açar. Tuval saklanmadığı için `readPixels` ya da `toDataURL` ile okunacaksa `await sinema.kare(t)` satırının hemen ardından okunmalıdır. Duraklar `harita.js` içindeki `yolKare`, yazılar `sinemaMetin`, ışık ve seçim zamanları `sinemaCiz` işlevindedir. Yazılardaki sayılar veriden okunur; kare başındaki yangın sayacı, o ana kadar yanan Marmaris noktalarını sayar.

## Kaynaklar

NASA FIRMS (VIIRS NOAA-20; skorda S-NPP), Copernicus Sentinel-2 bileşik görüntüsü ve ESA WorldCover 2021 (ikisi de değiştirilmiş Copernicus Sentinel verisi içerir), WorldClim 2.1, AWS Terrain Tiles (Terrarium, z9, z11 ve z12), geoBoundaries (il ve ülke sınırı), ilçe sınırları geoBoundaries üzerinden © OpenStreetMap katkıcıları (ODbL), yollar © OpenStreetMap katkıcıları ve Microsoft RoadDetections (ODbL), three.js (MIT), Plus Jakarta Sans.
