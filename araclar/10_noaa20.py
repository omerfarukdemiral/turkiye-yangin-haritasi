"""10. adım: haritadaki yangın noktalarını altı yılın tamamında NOAA-20'den kurar (ara/noaa20/nokta20.npz, skor/3_noaa20.py yazar).
Skor ve sıra değişmez: S-NPP 2021-2024 ile kurulmuştur. il ve ilçe dosyalarının tabanı ara/v5/ içindeki yedektir (yoksa 3. ve 5. adımın çıktısından alınır), yeniden çalıştırmak güvenlidir."""
import json
from collections import Counter
from datetime import datetime, timedelta
from rasterio.features import rasterize
from rasterio.transform import from_origin
from ortak import *

Y = ARA / "v5"; m = json.load(open(ARA / "meta.json")); T0 = datetime(2021, 1, 1); B = ARA / "noaa20"
if not Y.exists():
    Y.mkdir()
    for a in ("veri.json", "ilce.json"): (Y / a).write_bytes((VAR / a).read_bytes())
z = np.load(B / "nokta20.npz"); s20 = json.load(open(B / "sonuc20.json")); la, lo, fr, il, yi = [z[k] for k in ("nlat", "nlon", "nfrp", "il", "nyil")]; yi = yi - 2021; n = len(la)
assert n == s20["nokta"] and (il > 0).all() and set(yi.tolist()) == set(range(6))
bin_ = b"".join([((lo - m["bati"]) / (m["dogu"] - m["bati"]) * 65535).astype("<u2").tobytes(), ((m["kuzey"] - la) / (m["kuzey"] - m["guney"]) * 65535).astype("<u2").tobytes(), yi.astype("u1").tobytes(), np.clip(np.sqrt(fr) * 8, 0, 255).astype("u1").tobytes()]); assert len(bin_) == n * 6
dk = np.array([int((datetime.strptime(a + t, "%Y-%m-%d%H%M") - T0).total_seconds()) // 60 for a, t in zip(z["gun"].tolist(), z["saat"].tolist())]); assert (np.diff(dk) >= 0).all() and dk[0] >= 0
assert all((T0 + timedelta(minutes=int(v) + 180)).year == 2021 + int(y) for v, y in zip(dk, yi))
g, s = np.unique(dk, return_counts=True); assert s.max() < 65536; oz = 2166136261
for x in bin_: oz = (oz ^ x) * 16777619 & 0xFFFFFFFF
(VAR / "yangin.bin").write_bytes(bin_); (VAR / "yangin-zaman.bin").write_bytes(np.array([0x315A4E59, n, len(g), oz], "<u4").tobytes() + g.astype("<u4").tobytes() + s.astype("<u2").tobytes())

v = json.load(open(Y / "veri.json")); c = np.zeros((82, 6), int); np.add.at(c, (il, yi), 1); v["nokta"] = n
for x in v["iller"]: x["nokta"] = c[x["no"]].tolist()
v["dog"]["n20"] = dict(ham=s20["huni"]["ham"], nokta=n, son=s20["son"], sinama=s20["sinama"]); json.dump(v, open(VAR / "veri.json", "w"), ensure_ascii=False, separators=(",", ":"))

i = json.load(open(Y / "ilce.json")); F = json.load(open(VERI / "ilce/ilceler.geojson"))["features"]; k = 1000; sh = (NY * k, NX * k)      # kural: 5_ilce.py, 3. bölüm
LF = rasterize([(f["geometry"], j + 1) for j, f in enumerate(F)], sh, transform=from_origin(BATI, KUZEY, 1 / k, 1 / k), dtype="int16")
def ilce_no(la, lo):
    r, c = ((KUZEY - la) * k).astype(int), ((lo - BATI) * k).astype(int); hn = LF[r, c].astype(int)
    for j in np.flatnonzero(hn == 0):
        y0, x0 = max(0, r[j] - 40), max(0, c[j] - 40); w = LF[y0:r[j] + 40, x0:c[j] + 40]; yy, xx = np.nonzero(w)
        hn[j] = w[yy, xx][np.argmin((yy + y0 - r[j]) ** 2 + ((xx + x0 - c[j]) * COS0) ** 2)]
    return hn
R = np.load(ARA / "risk.npz"); eski = np.zeros((len(F) + 1, 5), int); np.add.at(eski, (ilce_no(R["nlat"], R["nlon"]), R["nyil"] - 2021), 1)
assert eski[1:].tolist() == [x["nokta"] for x in i["ilceler"]], "ilçe sırası ya da kuralı 5. adımla aynı değil"
y = np.zeros((len(F) + 1, 6), int); np.add.at(y, (ilce_no(la, lo), yi), 1)
for x, a in zip(i["ilceler"], y[1:].tolist()): x["nokta"] = a
json.dump(i, open(VAR / "ilce.json", "w"), ensure_ascii=False, separators=(",", ":"))
ic = np.zeros((82, 6), int)
for x in i["ilceler"]: ic[x["il"]] += x["nokta"]
f = (ic - c)[1:]; print("nokta", n, "yıl", np.bincount(yi).tolist(), "geçiş", len(g), "| il", int(c.sum()), "ilçe", int(y.sum()), "| il-ilçe farkı: il sayısı", int((f != 0).any(1).sum()), "en çok", int(np.abs(f).max()))
