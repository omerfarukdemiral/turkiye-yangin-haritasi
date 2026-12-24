# Değişiklikler

## v1.2, 25 Aralık 2026

Skor, sıralama ve yangın noktaları değişmedi. Yollar skora girmez.

- Yollar katmanı: OpenStreetMap yolları ve orada olmayıp Microsoft RoadDetections'ta bulunan yaklaşık 208 bin km yol, ayrı renkte.
- Riskli ormanın (skor 40 ve üstü) en yakın yola düz çizgi uzaklığı: haritada renk, panelde 500 m, 1 km ve 2 km'den uzak pay, imlecin altındaki yerin uzaklığı.
- Panelde bölgenin yola en uzak yeri; tıklayınca harita oraya gider.
- İlçe listesinde "Yola uzak" sütunu, CSV ve GeoJSON'da üç yeni sütun.
- Risk görünümünde de yaklaşınca yollar belirir. Uydu görünümü yolsuz kalır.
- Yol karoları ayrı sürüm dosyasında: `araclar/karo_indir.sh y`.

## v1.1, 24 Aralık 2026

Skor, sıralama ve yangın noktaları değişmedi.

- İlçe listesi sayfası ve indirilebilir CSV ile GeoJSON.
- Bölge panelinde "Neden bu skor": dört bileşenin düzeyi ve ağırlığı, il ve ilçe için.
- Skor ekranda tam sayı. Ondalık, olmayan bir kesinlik gösteriyordu.
- Risk ve Uydu ayrı katman düğmeleri.
- Risk renginin koyu ucu açıldı, riskli yerde gölge yumuşatıldı. Koyu kırmızı dağ gölgesiyle karışıyordu.
- README'ye projenin konumu, zayıf yanları ve ilgili çalışmalar eklendi.
- Düzeltme: sayfadaki yöntem metni yükseklik noktalarının aralığını yaklaşık 60 metre yazıyordu, doğrusu yaklaşık 30 metre.

## v1.0, 23 Aralık 2026

İlk açık kaynak sürüm.
