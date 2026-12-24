# Katkı

Ben yangın uzmanı değilim. En çok işe yarayan katkı, yanlış ya da eksik olanı göstermeniz.

- **Hata:** Sayfa açılmıyor, yanlış çiziyor ya da telefonda bozuluyorsa [hata bildirin](https://github.com/omerfarukdemiral/turkiye-yangin-haritasi/issues/new?template=hata.yml).
- **Veri düzeltme:** İlçe adı, sınır, orman olmayan yerde orman ya da yangın olmayan yerde nokta görürseniz [veri düzeltmesi açın](https://github.com/omerfarukdemiral/turkiye-yangin-haritasi/issues/new?template=veri.yml).
- **Yöntem eleştirisi:** Skorun kuruluşu, sınaması ya da anlatımı hakkında [yöntem kaydı açın](https://github.com/omerfarukdemiral/turkiye-yangin-haritasi/issues/new?template=yontem.yml). Kaynak eklerseniz iyi olur.

## Kod göndermek

1. Büyük bir değişiklikten önce bir kayıt açıp ne yapmak istediğinizi yazın.
2. Sayfayı `python3 -m http.server 8000 -d site` ile açıp masaüstünde ve telefonda deneyin.
3. macOS'ta `node araclar/sina.mjs secim 'duzen&dokun|390|844'` sınamalarını çalıştırabilirsiniz.

Skoru değiştiren bir öneride eski ve yeni sonucu aynı ölçütlerle yan yana yazın. Yeni skor iyileştirmiyorsa sonucu yine paylaşın, `SKOR.md` içine not düşeriz. 2025 ve 2026 yangınları artık görüldüğü için yeni bir model bu yıllarla kör sınanmış sayılmaz.

## Kapsam dışı

Canlı yangın uyarısı, yayılım tahmini ve müdahale önerisi bu projede yok. Bunlar için OGM, AFAD ve 112 esas alınmalıdır.
