#!/bin/bash
# Kullanım: araclar/bolge.sh önek [ad...]  ->  goruntuler/önek-ad.png. Altı iklim bölgesinden aynı bakışlar, önce ve sonra karşılaştırması için.
cd "$(dirname "$0")/.." || exit 1; o=$1; shift
L="marmaris|28.1312,36.8002,1.0,64,67
marmarisuz|28.1312,36.8002,3.2,64,62
kemer|30.53,36.585,1.2,40,66
kemeruz|30.53,36.585,5,40,60
karadeniz|40.65,40.72,1.2,20,64
bolu|31.75,40.60,1.2,20,64
sedir|29.98,36.62,1.2,20,64
icanadolu|33.1,39.1,1.6,20,64
ege|27.45,38.35,1.2,20,64
dogu|39.45,39.15,1.4,20,62
ymarmaris|28.1330,36.8005,.20,64,67
ykaradeniz|40.65,40.72,.20,20,64
ysedir|29.98,36.62,.20,20,64
ybolu|31.75,40.60,.25,20,64
yege|27.45,38.35,.20,20,64
ydogu|39.45,39.15,.25,20,62
dag|28.19,36.77,6,-20,66
kackar|40.65,40.72,6,20,66"
a=(); while IFS='|' read -r ad b; do [ $# -eq 0 ] || [[ " $* " == *" $ad "* ]] || continue; a+=("$o-$ad|uydu&olcum&bak=$b|1600|900|1|JSON.stringify({...D.orman()?.sayac(),d:D.K.d})"); done <<< "$L"
node araclar/cek.mjs "${a[@]}"
