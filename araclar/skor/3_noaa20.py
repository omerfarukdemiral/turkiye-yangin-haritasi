"""2021-2026 NOAA-20 noktalarına v1 süzgecini uygular, 2021-2024 S-NPP ile kurulan (değişmeyen) skoru 2025 ve 2026 ile sınar.
Çıktı: ara/noaa20/nokta20.npz, ara/noaa20/sonuc20.json. Harita dosyalarına dokunmaz."""
import csv, json
from ortak import *
import numpy as np
from collections import Counter
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from scipy.stats import rankdata
from datetime import datetime,timedelta
B20=ARA/"noaa20"; B20.mkdir(exist_ok=True); YOL=[VERI/f"firms-noaa20/{y}.csv" for y in range(2021,2026)]+[VERI/f"firms-noaa20/2026-{a}.csv" for a in("SP","NRT")]
Z=np.load(ARA/"risk.npz"); S=Z["S"]; kara=Z["kara"]; ortu=Z["ortu"]
w=ortu_kirp(); L=iller(); ilr=il_raster(NX*KAT,NY*KAT,L); lon,lat=merkezler(); LON,LAT=np.meshgrid(lon,lat)
ALAN=(D*KM_LAT*np.cos(np.radians(LAT)))*(D*KM_LAT)
R=[]
for yol in YOL:
    for x in csv.DictReader(open(yol)): R.append((float(x["latitude"]),float(x["longitude"]),x["acq_date"],x["acq_time"].zfill(4),x["confidence"],float(x["frp"]),int(x["type"]) if x.get("type") else -1))
la,lo,gun,saat,gv,frp,tip=[np.array(k) for k in zip(*R)]
yil=np.array([(datetime.strptime(g+t,"%Y-%m-%d%H%M")+timedelta(hours=3)).year for g,t in zip(gun.tolist(),saat.tolist())]); assert yil.max()==2026,yil.max()      # Türkiye saati
sb=[(la[i],lo[i]) for i in np.flatnonzero(tip>=1)]             # tür bilgisi olmayan ön veri (Ekim-Aralık 2026) için sabit kaynak konumları
cz=[1,COS0]; d,_=cKDTree(np.array(sb)*cz).query(np.c_[la,lo]*cz); yakin=d*KM_LAT<.75
kutu=(la<KUZEY)&(la>GUNEY)&(lo>BATI)&(lo<DOGU)
r=((KUZEY-la)/WC).astype(int).clip(0,w.shape[0]-1); c=((lo-BATI)/WC).astype(int).clip(0,w.shape[1]-1)
pen=lambda k,b: nd.uniform_filter(np.isin(w,k).astype(np.float32),b)
O5,T15=pen([10,20],5),pen([40],15); il=ilr[r,c]; h={"ham":len(la)}
def ad(k,m): h[k]=int(m.sum()); return m
m=ad("sinir_ici",kutu&(il>0)); m=ad("sabit_kaynak_cikti",m&((tip==0)|((tip==-1)&~yakin))); m=ad("guven",m&(gv!="l")); m=ad("orman",m&(O5[r,c]>=.5)); m=ad("tarim",m&(T15[r,c]<.3))
# 8+ ayrı günde ısı veren hücre: 2021-2026 birlikte
i=np.flatnonzero(m); u=np.unique(np.c_[np.round(la[i]/.01).astype(int),np.round(lo[i]/.01).astype(int),[int(g.replace("-","")) for g in gun[i]]],axis=0); hc,n=np.unique(u[:,:2],axis=0,return_counts=True); s=hc[n>=8]*.01
d,_=cKDTree(s*cz).query(np.c_[la,lo]*cz); h["surekli_hucre"]=len(s); F=ad("surekli",m&~(d*KM_LAT<1.5))
print(h)
A=[a for a,_ in L]
for y in range(2021,2027):
    k=F&(yil==y); g=sorted({datetime.strptime(v,"%Y-%m-%d") for v in gun[yil==y].tolist()}); bos=[(a.strftime("%m-%d"),(b-a).days-1) for a,b in zip(g,g[1:]) if b-a>timedelta(1)]
    print(y,"ham",int((yil==y).sum()),"nokta",int(k.sum()),"| S-NPP",int((Z["nyil"]==y).sum()),"| verisiz gün",bos,"| en yoğun",Counter(gun[k].tolist()).most_common(2),[(A[v-1],n) for v,n in Counter(il[k].tolist()).most_common(3)])
YAN=kara&(ortu>=.25)
def sina(la,lo):
    rr=((KUZEY-la)/D).astype(int); cc=((lo-BATI)/D).astype(int); o={}
    for ad_,E in(("turkiye",kara),("yanici",YAN)):
        v=E[rr,cc]; hu=np.zeros_like(E); hu[rr[v],cc[v]]=1; sc=S[E]; y=hu[E]; k=rankdata(sc); n1=y.sum(); n0=len(y)-n1
        o[ad_]={"auc":round(float((k[y].sum()-n1*(n1+1)/2)/(n1*n0)),3)}
        t=np.argsort(-sc,kind="stable"); ca=np.cumsum(ALAN[E][t])/ALAN[E].sum()
        for p in(.1,.2):
            M=np.zeros_like(E); x=np.zeros(len(sc),bool); x[t[ca<=p]]=1; M[E]=x; o[ad_][f"pay{int(p*100)}"]=round(100*float(M[rr[v],cc[v]].mean()),3)
    return o
sn={str(y):sina(la[F&(yil==y)],lo[F&(yil==y)]) for y in(2025,2026)}; i25=Z["nyil"]==2025; print("2025 S-NPP",sina(Z["nlat"][i25],Z["nlon"][i25]))
for a,b in sn.items(): print(a,"NOAA-20",b)
o=np.argsort([g+t for g,t in zip(gun[F].tolist(),saat[F].tolist())],kind="stable"); ix=np.flatnonzero(F)[o]
np.savez_compressed(B20/"nokta20.npz",nlat=la[ix],nlon=lo[ix],nfrp=frp[ix],nyil=yil[ix],gun=gun[ix],saat=saat[ix],il=il[ix]); json.dump({"huni":h,"sinama":sn,"son":max(gun.tolist()),"nokta":int(F.sum()),"on_veri":int((F&(tip==-1)).sum())},open(B20/"sonuc20.json","w"),ensure_ascii=False,indent=1)
