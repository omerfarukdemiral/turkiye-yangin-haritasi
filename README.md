# Türkiye orman yangını riski, 3D harita

Türkiye'nin göreli orman yangını riskini uydu görüntüsü ve gerçek arazi üzerinde gösteren, tarayıcıda çalışan 3D harita. three.js ile yazıldı, derleme adımı yok.

Bu proje bir yapay zekâ modelini denemek için başladı. Açık uydu verisini 3D haritada gösterir. Ben yangın uzmanı değilim. Skor basit ve görelidir; erken uyarı ya da saha kararı için kullanılamaz.

Canlı: [yangin.ofd.works](https://yangin.ofd.works), düz liste: [yangin.ofd.works/liste](https://yangin.ofd.works/liste)

![Harita](site/img/yangin.jpg)

> Skor görelidir. Resmî bir tahmin değildir ve "yangın çıkma olasılığı" olarak okunamaz. Acil durumda 112'yi arayın.

## İçinde ne var

- 81 il ve 973 ilçe. İllerin ve 937 ilçenin 0-100 arası skoru.
- İlçe tablosu: [CSV](site/veri/ilceler.csv) ve sınırlarla birlikte [GeoJSON](site/veri/ilceler.geojson). Skorun dört bileşeni de içinde.
- 2021-2026 arasında uydunun gördüğü 17.932 orman yangını noktası, gün gün oynatılabilir.
- Uydu zemini, risk rengi ve araçla gidilebilen yollar tek görünümde. Riskli ormanın (skor 40 ve üstü) en yakın yola düz çizgiyle yaklaşık 1 km'den uzak yerleri mor. Yolların kaynağı OpenStreetMap ve Microsoft'un görüntüden çıkardığı yollar. **Yollar yalnız gösterilir, skora girmez.**
- Yaklaşık 30 metre aralıklı arazi ve bölgeye göre 14 bitki türünden kodla üretilen orman.
- Ağaçların yeri, türü ve biçimi temsilîdir. Yalnız yoğunlukları uydu verisinden gelir.

## Çalıştırma

```
git clone https://github.com/omerfarukdemiral/turkiye-yangin-haritasi
cd turkiye-yangin-haritasi
python3 -m http.server 8000 -d site
```

Tarayıcıda `http://localhost:8000` adresini aç.

Repo yaklaşık 51 MB'tır ve ülke, il ve ilçe görünümüne yeter. Yakın bakıştaki ince arazi, keskin görüntü ve ağaçlar (882 MB) ile yakındaki yol çizgileri (103 MB) ayrıca iner:

```
araclar/karo_indir.sh      # ikisi de
araclar/karo_indir.sh y    # yalnız yollar
```

## Klasörler

| | |
|---|---|
| `site/` | Yayınlanan sayfa. `liste.html` ilçe listesi, `veri/` indirilebilir tablolar. `varlik/harita.js` kamera, veri ve arayüz; `golge.js` arazi gölgelendiricisi; `agac.js` ve `bitki.js` orman; `hava.js` ışık ve pus; `yangin.js` yangın sırası; `yol.js` yollar |
| `araclar/skor/` | Risk skoru ve doğrulaması |
| `araclar/` | Arazi, renk ve karo üretimi, ekran görüntüsü ve sınama araçları |
| [SKOR.md](SKOR.md) | Skorun formülü, doğrulaması ve sınırlılıkları |
| [YONTEM.md](YONTEM.md) | Görüntünün nasıl kurulduğu, neyin gerçek neyin temsilî olduğu, yeniden üretme adımları |
| [KAYNAKLAR.md](KAYNAKLAR.md) | Veri kaynakları ve lisansları |

Ekran görüntüsü ve sınama araçları macOS'ta Chrome yolunu varsayar. Python betikleri için `python3 -m venv .venv && .venv/bin/pip install -r requirements.txt`.

## Ziyaret sayacı

yangin.ofd.works, ziyaretleri ofd.works'teki kendi sayacıma yazar (`site/varlik/sayac.js`). Gönderilenler sayfa, gelinen adres ve sekmenin açık kaldığı süredir. Ülke ve cihaz türü istekten çıkarılır. Çerez yok, IP saklanmaz. Seçilen il, ilçe ve arama gönderilmez. Sayılmamak için `yangin.ofd.works/?sayma=0` adresini bir kez aç. Yerelde ve kopyalarda sayaç çalışmaz.

## Skorun gücü

Skor 2021-2024 ile kuruldu, 2025 ve 2026 ile sınandı. En riskli %10'luk alan, 2025 noktalarının %64'ünü, 2026 noktalarının %90'ını içeriyor. Yalnız ormanlık alana bakınca bu oranlar %31 ve %33'e iniyor: orman içinde ayırt etme gücü orta düzeydedir.

### Zayıf yanları

- Ormanlık alanın en riskli %10 ve %20'sinde, yalnız geçmiş yangınlara bakan bir harita 2025 noktalarını bu skordan biraz daha çok yakalıyor (%30,7 ve %52,4; skor %29,0 ve %49,3).
- Yol haritası eksiktir. Yola 1 km'den uzak çıkan 24 rastgele noktanın 4'ünün çevresinde, iki kaynağın da kaçırdığı bir yol vardı. Yol görünmeyen yerde yol olabilir; görünen yol da açık ya da geçilebilir olmayabilir.
- İnsan etkisi, yollar, rüzgâr ve yakıt nemi skorda yok. Eğim, ormanlık alanda tek başına ters yönde çalışıyor.
- Skor ve sınaması aynı kaynağa, FIRMS uydu noktalarına dayanıyor. Bağımsız bir yangın kaydıyla henüz sınanmadı.
- Uydu küçük ve kısa yangınların çoğunu kaçırabilir. Nokta sayısı yangın sayısı değildir.
- Haritadaki ağaç türleri temsilîdir, **yakıt verisi olarak kullanılamaz**.

Ayrıntısı [SKOR.md](SKOR.md) içinde.

## İlgili çalışmalar

Bu konuda çalışan kişilerin işleri. Yangın davranışı ya da güncel durum için önce bunlara bakın.

| Çalışma | Konusu | Bu projeden farkı |
|---|---|---|
| [KoridorLab](https://koridorlab.com), Fehmi Atican ([kod](https://github.com/dhrrgzz/koridorlab-feed), [ön baskı](https://doi.org/10.5281/zenodo.25508192)) | Yangının 12 saat içinde nereye yayılacağı | Hava verisi kullanan, deneysel bir yayılım modeli. Burada yayılım yok |
| [Orman Takip](https://ormantakip.com) | Güncel uydu tespitleri, yanık alan ölçümü, yangın dosyaları, açık API | Güncel durumu izler. Buradaki noktalar canlı değil |
| [Çetin, 2025](https://dergipark.org.tr/en/pub/jag/article/1695746) | Manavgat 2021 yangını için Sentinel-2'den yakıt yükü | Burada yakıt yükü yok |
| [Çetin, Türkeş, Bozyürük, Ghosh, 2026](https://doi.org/10.1016/j.pyro.2026.100042) | İzmir ve Manisa'da yangın kırılganlığı | Bina, nüfus ve sosyoekonomik veri de kullanıyor |
| [Ekberzade, 2026](https://doi.org/10.5194/essd-2026-701), ön baskı | 2013-2025 için konumu denetlenmiş 36.139 OGM yangın kaydı | Uydu noktası değil resmî kayıt, küçük yangınları da içeriyor |

Eksik ya da yanlış anlatılan bir çalışma varsa yazın, düzeltirim.

## Katkı

Hata, yanlış veri ve yöntem eleştirisi için [CONTRIBUTING.md](CONTRIBUTING.md). Değişikliklerin listesi [DEGISIKLIKLER.md](DEGISIKLIKLER.md) içinde.

## Nasıl yapıldı

Kodu Claude Opus 5.6, Claude Code üzerinden yazdı.

## Lisans

Kod [MIT](LICENSE). Veri dosyaları kendi kaynaklarının lisansına bağlıdır, bkz. [KAYNAKLAR.md](KAYNAKLAR.md). `site/img/omer.jpg` ve ofd.works adı lisansa dahil değildir; kendi kopyanı yayınlarken değiştir.
