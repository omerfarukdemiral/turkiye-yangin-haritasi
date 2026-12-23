"""Ekran görüntüsü ölçümü: olc_goruntu.py ad [ad2] ...   goruntuler/ad.png; orta alanın parlaklığı, koyu ve yanmış pay, keskinlik, kırmızılık.
'a:b' yazılırsa iki görüntünün orta alandaki ortalama renk farkı (Lab, dE) da çıkar."""
import sys
from pathlib import Path
import numpy as np, scipy.ndimage as nd
from PIL import Image
K = Path(__file__).resolve().parent.parent / "goruntuler"
oku = lambda a: np.asarray(Image.open(K / f"{a}.png").convert("RGB")).astype(np.float32)
def orta(p): h, w = p.shape[:2]; return p[int(h * .11):int(h * .82), int(w * .2125):int(w * .806)]
def lab(p):
    c = p / 255; c = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4) @ np.array([[.4124, .2126, .0193], [.3576, .7152, .1192], [.1805, .0722, .9505]]) / np.array([.9505, 1, 1.089])
    f = np.where(c > .008856, np.cbrt(c), 7.787 * c + 16 / 116); return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)
for s in sys.argv[1:]:
    a, *b = s.split(":"); p = orta(oku(a)); L = p @ np.array([.2126, .7152, .0722], np.float32); l = lab(p)
    y = f"{a}: ortalama {L.mean():.1f} ortanca {np.median(L):.1f} | <8 %{(L < 8).mean() * 100:.0f} <16 %{(L < 16).mean() * 100:.0f} >220 %{(L > 220).mean() * 100:.1f} | keskinlik {nd.laplace(L).std() / max(L.mean(), 1):.2f} | a* {l[..., 1].mean():.1f}"
    if b: y += f" | {b[0]} ile dE {np.sqrt(((l - lab(orta(oku(b[0])))) ** 2).sum(-1)).mean():.1f}"
    print(y)
