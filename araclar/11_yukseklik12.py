"""z12 yükseklik karoları (AWS Terrain Tiles, terrarium PNG): yukseklik11'deki her karonun dört çocuğu -> veri/yukseklik12/. Var olan atlanır."""
import sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
V = Path(__file__).resolve().parent.parent / "veri"; D = V / "yukseklik12"; U = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/12/{}/{}.png"
L = [(int(x) * 2 + i, int(y) * 2 + j) for _, x, y in (p.stem.split("_") for p in (V / "yukseklik11").glob("11_*.png")) for i in (0, 1) for j in (0, 1)]


def al(k):
    f = D / f"12_{k[0]}_{k[1]}.png"
    if f.exists(): return 0
    for d in range(5):
        try:
            b = urllib.request.urlopen(U.format(*k), timeout=30).read(); assert b[:8] == b"\x89PNG\r\n\x1a\n" and b[-8:-4] == b"IEND"
            t = f.with_suffix(".t"); t.write_bytes(b); t.rename(f); return len(b)
        except Exception as e:
            h = e; time.sleep(1 + 2 * d)
    print("olmadı", k, h, flush=True); return -1


t0 = time.time(); top = n = hata = 0
with ThreadPoolExecutor(32) as h:
    for b in h.map(al, L):
        n += 1; hata += b < 0; top += max(b, 0)
        if n % 1500 == 0: print(n, "/", len(L), round(top / 1e6), "MB", round(time.time() - t0), "sn", flush=True)
print("bitti", n, "hata", hata, round(top / 1e6), "MB", round(time.time() - t0), "sn")
