"""4. adım: paylaşım görseli. Önce: node araclar/cek.mjs 'kapak|sinema=2.3|1200|630'
goruntuler/kapak.png -> site/img/yangin.jpg; sonunda site/ boyut dökümü."""
from ortak import *
(SITE / "img").mkdir(exist_ok=True)
Image.open(KOK / "goruntuler/kapak.png").convert("RGB").resize((1200, 630), Image.LANCZOS).save(SITE / "img/yangin.jpg", quality=90)
d = sorted((f.stat().st_size, str(f.relative_to(SITE))) for f in SITE.rglob("*") if f.is_file())
acilis = [x for x in d if x[1].startswith(("varlik/genel", "varlik/three/three", "varlik/Plus")) or x[1] in ("index.html", "varlik/harita.js", "varlik/golge.js", "varlik/stil.css", "varlik/veri.json", "varlik/yangin.bin")]
print("dosya", len(d), "toplam MB", round(sum(x[0] for x in d) / 1e6, 1), "| en büyük", d[-3:], "| açılış MB", round(sum(x[0] for x in acilis) / 1e6, 2), len(acilis), "dosya")
