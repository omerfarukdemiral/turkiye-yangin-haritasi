# Skor nasıl hesaplandı

Bu belgedeki sayılar skorun kurulduğu S-NPP noktalarına aittir. Haritada gösterilen NOAA-20 noktaları ve 2026 sınaması `YONTEM.md` içindedir.

Harita, Türkiye'de orman yangını riskinin nerede daha yüksek olduğunu **göreli** olarak gösterir. Skor 0-100 arasıdır. Resmî bir tahmin değildir ve "yangın çıkma olasılığı" olarak okunamaz.

## Skor

Hesap yaklaşık 1,4 x 1,8 km'lik hücrelerde (0,016 derece) yapılır.

```
toplam = 0,35 x geçmiş + 0,35 x iklim + 0,20 x örtü + 0,10 x eğim
ham    = kapı x toplam
skor   = 100 x min(1, ham / 0,7266) ^ 3,3
```

| Bileşen (0-1) | Tanım |
|---|---|
| Geçmiş yangın | 2021-2024 orman yangını noktaları. Aynı hücrede aynı gün bir kez sayılır, 6 km'lik Gauss çekirdeğiyle yayılır, logaritmik ölçeklenir. |
| İklim | İki terimin ortalaması. Sıcaklık: Haziran-Eylül ortalama en yüksek sıcaklık, 18 °C = 0, 34 °C = 1; yerel yükseltiye 6,5 °C/km ile indirgenir. Kuraklık: aynı aylardaki toplam yağış, 250 mm ve üstü = 0, 0 mm = 1. |
| Örtü | Orman (sınıf 10) ve çalı (sınıf 20) payı, 1,5 km yumuşatma. |
| Eğim | Hücre ortalama eğimi, 20 derece ve üstü = 1. |

- **Kapı:** orman ve çalı payı %0 iken 0, %25 ve üstünde 1 olan yumuşak geçiş. Yanıcı örtü yoksa skor sıfıra iner. Güneydoğu ovası sıcak ve kurak olduğu halde bu yüzden açık renktir.
- **Ağırlıklar:** her biri en az 0,10 olmak üzere 0,05 adımlı bütün bileşimler ve dört çekirdek genişliği (6, 10, 15, 25 km) denendi. Yalnız 2021-2024 kullanıldı: her seferinde bir yıl dışarıda bırakıldı, kalan üç yılla kuruldu. En iyi ortalama AUC 0,754. İlk sıralardaki bileşimler birbirine çok yakın (0,753-0,754), yani ağırlıkların kesin değeri belirleyici değil.
- **Üs (3,3):** dışarıda bırakılan yıllarda gözlenen yangın hücresi sıklığına uyduruldu, böylece skor sıklıkla kabaca orantılı olur. Sıralamayı, AUC'yi ve yakalama oranlarını değiştirmez; renk dağılımını ve il ortalamalarını etkiler.
- **Tavan (0,7266):** hücrelerin %99'luk dilimi. En yüksek %1'lik kısım 100'de birleşir.
- **İl skoru:** ildeki kara hücrelerinin alan ağırlıklı ortalaması. Küçük ama tamamı ormanlık iller (örneğin Yalova) bu yüzden üst sıralara çıkabilir.

## Orman yangını noktalarının ayıklanması

| Adım | Kalan kayıt |
|---|---:|
| FIRMS VIIRS S-NPP, 2021-2025, ham | 195.141 |
| Türkiye sınırı içinde | 194.101 |
| `type` = 0 (sabit kaynaklar çıktı) | 135.213 |
| Düşük güven çıktı | 122.732 |
| Çevresindeki yaklaşık 1,2 x 1,5 km'nin en az yarısı orman veya çalı | 17.607 |
| Çevresindeki yaklaşık 3,5 x 4,4 km'de tarım payı %30'un altında | 16.934 |
| 8 veya daha çok ayrı günde ısı veren 15 hücre (işaretlenmemiş sanayi) çıktı | 16.398 |

Süzgeç bilinen olaylarla denendi: 2021 Manavgat noktalarının %93'ü, Marmaris'in %100'ü, Milas'ın %98'i orman ölçütünü geçiyor. Haziran 2024 Diyarbakır-Mardin anız yangını noktalarının %0'ı geçiyor.

## Doğrulama: 2021-2024 ile kur, 2025 ile sına

2025'te 4.557 nokta, 1.118 yangın hücresi, 522 ayrı yangın olayı var (2 km ve 3 gün içinde bağlanan noktalar tek olay). Skor kurulurken 2025 yangınları kullanılmadı.

| Ölçüt | Bütün Türkiye | Yalnız yanıcı alan (karanın %35'i) |
|---|---:|---:|
| AUC (hücre) | **0,899** | **0,723** |
| En riskli %10 alanın yakaladığı nokta | %63,1 | %29,0 |
| En riskli %20 alanın yakaladığı nokta | %84,2 | %49,3 |
| En riskli %10 alanın yakaladığı olay | %59,9 | %27,8 |
| En riskli %20 alanın yakaladığı olay | %82,3 | %49,0 |

**Nasıl okunmalı:** ilk sütun iyimserdir. Noktalar orman örtüsüyle süzüldüğü için ormansız yerleri elemek kolay bir başarıdır. Skorun orman içinde ayırt etme gücünü ikinci sütun gösterir ve bu güç orta düzeydedir.

Tek bileşenle kıyas (2025):

| | AUC, Türkiye | AUC, yanıcı alan | Yanıcı alanın %20'si, nokta |
|---|---:|---:|---:|
| **Birleşik skor** | 0,899 | 0,723 | %49,3 |
| Yalnız geçmiş yangın | 0,869 | 0,701 | %52,4 |
| Yalnız iklim | 0,871 | 0,679 | %41,0 |
| Yalnız örtü | 0,842 | 0,556 | %13,7 |
| Yalnız eğim | 0,767 | 0,430 | %15,1 |
| Geçmiş yangın olmadan | 0,887 | 0,688 | %41,2 |

- Birleşik skor AUC'de hepsinden iyi. Ancak yanıcı alanın en üst %10 ve %20'sinde yalnız geçmiş yangın haritası biraz daha çok nokta yakalıyor (%30,7 ve %52,4).
- Eğim yanıcı alanda tek başına ters yönde çalışıyor (AUC 0,43). Görevde istendiği için en düşük ağırlıkla tutuldu.
- İl sıralaması ile 2025 nokta yoğunluğu arasındaki Spearman bağıntısı 0,796.
- 2025'in büyük Karabük (490 nokta, 19. sıra), Bilecik (392, 18. sıra) ve Sakarya (230, 17. sıra) yangınları modelin orta sıralarda gördüğü illerde çıktı. Skor bunları öne çıkaramadı.

## Sınırlılıklar

- Beş yıl kısa bir dönem. 2021'in dev yangınları geçmiş bileşeninde ağır basar.
- Nokta sayısı yangın sayısı değildir. Uydu günde birkaç kez geçer; küçük, kısa ve bulut altındaki yangınları kaçırabilir.
- WorldCover makinin çoğunu ağaç sınıfına koyuyor (çalı sınıfı Türkiye'nin yalnız %0,4'ü). Zeytinlik ve fındıklık da ağaç sayılabilir. Orman ile maki bu veriyle güvenilir biçimde ayrılamaz.
- Örtü 2021 tarihlidir; sonradan yanan veya kesilen alanlar yansımaz.
- Rüzgâr, anlık nem, yakıt nemi, ağaç türü, yollar, yerleşime yakınlık ve insan etkinliği modelde yok. İklim uzun dönem ortalamasıdır, o günün havası değildir.
- Güneydoğu sınırındaki yangınların bir bölümünün nedeni farklı olabilir; veri nedeni söylemez.

## Kaynaklar

Veri kaynakları ve lisansları `KAYNAKLAR.md` içindedir. Üreten betikler: `araclar/skor/1_risk.py` (skor, doğrulama) ve `araclar/skor/3_noaa20.py` (NOAA-20 noktalarıyla sınama).
