"""Birden çok ekran görüntüsünü ya da sınamayı aynı anda alır (en çok 3 Chrome). Yalnız araclar/goruntu.sh çağırır.
Kullanım: toplu.py 'ad|hash|en|boy' ...      ad 'sin' ile başlarsa ve goruntuler/taban-<ad>.png varsa piksel farkı da yazılır."""
import subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image

KOK = Path(__file__).resolve().parent.parent


def al(s):
    ad, h, en, boy = (s.split("|") + ["", "", ""])[:4]; t = time.time()
    r = subprocess.run([str(KOK / "araclar/goruntu.sh"), ad + ".png", h, en or "1600", boy or "900"], cwd=KOK, capture_output=True, text=True)
    o = [x for x in r.stdout.splitlines() if "CONSOLE" in x or "Uncaught" in x]; y = f"== {ad} {time.time() - t:.0f} sn" + ("" if o else ", konsol boş")
    a, b = KOK / f"goruntuler/taban-{ad}.png", KOK / f"goruntuler/{ad}.png"
    if a.exists() and b.exists():
        p, q = [np.asarray(Image.open(x).convert("RGB")).astype(int) for x in (a, b)]
        y += f", tabana göre fark: {'boyut ayrı' if p.shape != q.shape else f'en çok {abs(p - q).max()}, değişen piksel {int((abs(p - q).max(2) > 0).sum())}'}"
    return "\n".join([y, *o])


if __name__ == "__main__":
    with ThreadPoolExecutor(3) as ex:
        for s in ex.map(al, sys.argv[1:]): print(s, flush=True)
