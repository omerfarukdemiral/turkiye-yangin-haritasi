"""yanyana.py çıktı genişlik sütun ad1 ad2 ...  : goruntuler/ içindeki görüntüleri tek tabloda birleştirir (yalnız denetim için)."""
import sys
from pathlib import Path
from PIL import Image, ImageDraw
K = Path(__file__).resolve().parent.parent / "goruntuler"; c, g, s, *l = sys.argv[1:]; g, s = int(g), int(s); im = []
for a in l:
    p = Image.open(K / f"{a}.png").convert("RGB"); p = p.resize((g, round(p.height * g / p.width)), Image.LANCZOS); ImageDraw.Draw(p).text((8, 4), a, fill=(255, 255, 0)); im.append(p)
h = max(p.height for p in im); t = Image.new("RGB", (g * s, h * -(-len(im) // s)))
for i, p in enumerate(im): t.paste(p, (i % s * g, i // s * h))
t.save(K / f"{c}.png")
