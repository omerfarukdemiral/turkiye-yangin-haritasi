"""OSM PBF -> ara/yol/osm.npz: araçla gidilebilen yollar (tünel, yaya yolu, patika, yapım aşaması hariç).
bas: yol başlangıçları (n+1), lon/lat: köşeler (1e-7 derece, int32), sinif: 1 ana, 2 köy ve bağlantı, 3 sokak ve hizmet, 4 orman ve tarla yolu (track)."""
import struct, zlib, sys, os, time
import numpy as np
from multiprocessing import Pool
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PBF = KOK + '/veri/osm/turkey-latest.osm.pbf'
os.makedirs(KOK + '/ara/yol', exist_ok=True)
SINIF = {}
for k in ('motorway', 'trunk', 'primary', 'secondary'): SINIF[k.encode()] = SINIF[(k + '_link').encode()] = 1
for k in ('tertiary', 'tertiary_link', 'unclassified'): SINIF[k.encode()] = 2
for k in ('residential', 'living_street', 'service', 'road'): SINIF[k.encode()] = 3
SINIF[b'track'] = 4

if 'demiryolu' in sys.argv:                                        # ara/yol/demiryolu.npz: uydudan çıkarılan çizgilerden raylar ayıklansın diye
    SINIF = {k.encode(): 9 for k in ('rail', 'light_rail', 'narrow_gauge', 'disused', 'abandoned', 'tram', 'subway')}
ANAHTAR, CIKTI = (b'railway', 'demiryolu') if 'demiryolu' in sys.argv else (b'highway', 'osm')

def vi(b, i):
    r = s = 0
    while True:
        c = b[i]; i += 1; r |= (c & 127) << s
        if c < 128: return r, i
        s += 7
def alan(b):
    i, n = 0, len(b)
    while i < n:
        t, i = vi(b, i); w = t & 7
        if w == 0: v, i = vi(b, i)
        elif w == 2: L, i = vi(b, i); v = b[i:i + L]; i += L
        elif w == 5: v = b[i:i + 4]; i += 4
        elif w == 1: v = b[i:i + 8]; i += 8
        else: raise ValueError('tel türü %d' % w)
        yield t >> 3, v
def paket(b, isaret=True):
    a = np.frombuffer(b, np.uint8)
    if not len(a): return np.zeros(0, np.int64)
    son = np.flatnonzero(a < 128); bas = np.r_[0, son[:-1] + 1]
    yer = np.arange(len(a)) - np.repeat(bas, son - bas + 1)
    v = np.add.reduceat((a & 127).astype(np.uint64) << (7 * yer).astype(np.uint64), bas)
    if isaret: return ((v >> np.uint64(1)).astype(np.int64)) ^ -((v & np.uint64(1)).astype(np.int64))
    return v.astype(np.int64)
def bloklar():
    y = []
    with open(PBF, 'rb') as f:
        while (h := f.read(4)):
            d = dict(alan(f.read(struct.unpack('>I', h)[0])))
            if d[1] == b'OSMData': y.append((f.tell(), d[3]))
            f.seek(d[3], 1)
    return y
def ac(yb):
    with open(PBF, 'rb') as f: f.seek(yb[0]); d = dict(alan(f.read(yb[1])))
    return zlib.decompress(d[3]) if 3 in d else d[1]
def yollar(yb):
    ham = ac(yb); st = None; gr = []
    for k, v in alan(ham):
        if k == 1: st = [x for _, x in alan(v)]
        elif k == 2: gr.append(v)
    if ANAHTAR not in st: return None
    hw = st.index(ANAHTAR); tun = st.index(b'tunnel') if b'tunnel' in st else -1; s, r, u = [], [], []
    for g in gr:
        for k, v in alan(g):
            if k != 3: continue
            d = dict(alan(v))
            if 2 not in d or 8 not in d: continue
            a, b = paket(d[2], False), paket(d[3], False); e = dict(zip(a.tolist(), b.tolist()))
            c = SINIF.get(st[e[hw]]) if hw in e else None
            if not c or (tun in e and st[e[tun]] != b'no'): continue
            q = np.cumsum(paket(d[8]))
            if len(q) > 1: s.append(c); r.append(q); u.append(len(q))
    return (np.array(s, np.uint8), np.concatenate(r), np.array(u)) if s else None
IST = None
def dugum(yb):
    ham = ac(yb); gran, ol, oL, out = 100, 0, 0, []; gr = []
    for k, v in alan(ham):
        if k == 2: gr.append(v)
        elif k == 17: gran = v
        elif k == 19: ol = v
        elif k == 20: oL = v
    for g in gr:
        for k, v in alan(g):
            if k == 1: raise ValueError('yoğun olmayan düğüm')
            if k != 2: continue
            d = dict(alan(v)); i, la, lo = (np.cumsum(paket(d[n])) for n in (1, 8, 9))
            j = np.minimum(np.searchsorted(IST, i), len(IST) - 1); m = IST[j] == i
            out.append((j[m], (ol + gran * la[m]) // 100, (oL + gran * lo[m]) // 100))
    return out
if __name__ == '__main__':
    t = time.time(); B = bloklar(); print(len(B), 'blok', flush=True)
    with Pool(10) as p: Y = [x for x in p.imap(yollar, B, 8) if x]
    sinif = np.concatenate([x[0] for x in Y]); ref = np.concatenate([x[1] for x in Y]); bas = np.r_[0, np.cumsum(np.concatenate([x[2] for x in Y]))]
    print(len(sinif), 'yol', len(ref), 'köşe', '%.0f sn' % (time.time() - t), flush=True)
    IST = np.unique(ref); lon = np.full(len(IST), 2**31 - 1, np.int64); lat = lon.copy()
    import multiprocessing as mp
    with mp.get_context('fork').Pool(8) as p:
        for o in p.imap_unordered(dugum, B, 8):
            for j, a, b in o: lat[j] = a; lon[j] = b
    eks = lon == 2**31 - 1; print('konumsuz düğüm', eks.sum(), '%.0f sn' % (time.time() - t))
    j = np.searchsorted(IST, ref)
    np.savez(KOK + f'/ara/yol/{CIKTI}.npz', sinif=sinif, bas=bas, lon=lon[j].astype(np.int32), lat=lat[j].astype(np.int32))
