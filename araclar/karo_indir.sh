#!/bin/bash
# Yakın bakışın karolarını (site/varlik/k2/, 882 MB) sürüm dosyasından indirir. Kullanım: araclar/karo_indir.sh [indirilmiş k2.tar]
set -euo pipefail
cd "$(dirname "$0")/.."
OZET=e786831705d214be4b74ebb774bfe463549299088939b7ce7185ba72ae92b470
ADRES=https://github.com/omerfarukdemiral/turkiye-yangin-haritasi/releases/download/karolar-1/k2.tar
f=${1:-}
if [ -z "$f" ]; then f=k2.tar; trap 'rm -f k2.tar' EXIT; curl -fL --retry 3 -o "$f" "$ADRES"; fi
if command -v sha256sum >/dev/null; then o=$(sha256sum "$f"); else o=$(shasum -a 256 "$f"); fi
[ "${o%% *}" = "$OZET" ] || { echo "Dosya bozuk ya da eksik indi." >&2; exit 1; }
tar -xf "$f" -C site/varlik
echo "Karolar site/varlik/k2/ içinde."
