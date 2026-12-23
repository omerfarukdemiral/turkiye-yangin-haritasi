# Türkiye orman yangını riski, 3D harita

Türkiye'nin göreli orman yangını riskini uydu görüntüsü ve gerçek arazi üzerinde gösteren, tarayıcıda çalışan 3D harita. three.js ile yazıldı, derleme adımı yok.

Canlı: [yangin.ofd.works](https://yangin.ofd.works)

![Harita](site/img/yangin.jpg)

> Skor görelidir. Resmî bir tahmin değildir ve "yangın çıkma olasılığı" olarak okunamaz. Acil durumda 112'yi arayın.

## İçinde ne var

- 81 il ve 973 ilçe. İllerin ve 937 ilçenin 0-100 arası skoru.
- 2021-2026 arasında uydunun gördüğü 17.932 orman yangını noktası, gün gün oynatılabilir.
- Yaklaşık 30 metre aralıklı arazi ve bölgeye göre 14 bitki türünden kodla üretilen orman.
- Ağaçların yeri, türü ve biçimi temsilîdir. Yalnız yoğunlukları uydu verisinden gelir.

## Çalıştırma

```
git clone https://github.com/omerfarukdemiral/turkiye-yangin-haritasi
cd turkiye-yangin-haritasi
python3 -m http.server 8000 -d site
```

Tarayıcıda `http://localhost:8000` adresini aç.

Repo yaklaşık 43 MB'tır ve ülke, il ve ilçe görünümüne yeter. Yakın bakıştaki ince arazi, keskin görüntü ve ağaçlar için karoları ayrıca indir (882 MB):

```
araclar/karo_indir.sh
```

## Klasörler

| | |
|---|---|
| `site/` | Yayınlanan sayfa. `varlik/harita.js` kamera, veri ve arayüz; `golge.js` arazi gölgelendiricisi; `agac.js` ve `bitki.js` orman; `hava.js` ışık ve pus; `yangin.js` yangın sırası |
| `araclar/skor/` | Risk skoru ve doğrulaması |
| `araclar/` | Arazi, renk ve karo üretimi, ekran görüntüsü ve sınama araçları |
| [SKOR.md](SKOR.md) | Skorun formülü, doğrulaması ve sınırlılıkları |
| [YONTEM.md](YONTEM.md) | Görüntünün nasıl kurulduğu, neyin gerçek neyin temsilî olduğu, yeniden üretme adımları |
| [KAYNAKLAR.md](KAYNAKLAR.md) | Veri kaynakları ve lisansları |

Ekran görüntüsü ve sınama araçları macOS'ta Chrome yolunu varsayar. Python betikleri için `python3 -m venv .venv && .venv/bin/pip install -r requirements.txt`.

## Skorun gücü

Skor 2021-2024 ile kuruldu, 2025 ve 2026 ile sınandı. En riskli %10'luk alan, 2025 noktalarının %64'ünü, 2026 noktalarının %90'ını içeriyor. Yalnız ormanlık alana bakınca bu oranlar %31 ve %33'e iniyor: orman içinde ayırt etme gücü orta düzeydedir.

## Nasıl yapıldı

Kodu Claude Opus 5.6, Claude Code üzerinden yazdı.

## Lisans

Kod [MIT](LICENSE). Veri dosyaları kendi kaynaklarının lisansına bağlıdır, bkz. [KAYNAKLAR.md](KAYNAKLAR.md). `site/img/omer.jpg` ve ofd.works adı lisansa dahil değildir; kendi kopyanı yayınlarken değiştir.
