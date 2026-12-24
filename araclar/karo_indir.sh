#!/bin/bash
# Yakın bakışın (site/varlik/k2/, 882 MB) ve yolların (site/varlik/y/1 ve y/4, 103 MB) karolarını sürüm dosyalarından indirir.
# Kullanım: araclar/karo_indir.sh [k2|y] [indirilmiş dosya]   Ad verilmezse ikisi de iner.
set -euo pipefail
cd "$(dirname "$0")/.."
KOK=https://github.com/omerfarukdemiral/turkiye-yangin-haritasi/releases/download
al() {  # ad, sürüm, özet, hazır dosya
  local f=${4:-} o
  if [ -z "$f" ]; then f=$1.tar; trap "rm -f $1.tar" EXIT; curl -fL --retry 3 -o "$f" "$KOK/$2/$1.tar"; fi
  if command -v sha256sum >/dev/null; then o=$(sha256sum "$f"); else o=$(shasum -a 256 "$f"); fi
  [ "${o%% *}" = "$3" ] || { echo "$1.tar bozuk ya da eksik indi." >&2; exit 1; }
  tar -xf "$f" -C site/varlik
  if [ -z "${4:-}" ]; then rm -f "$f"; fi
  echo "Karolar site/varlik/$1/ içinde."
}
k2() { al k2 karolar-1 e786831705d214be4b74ebb774bfe463549299088939b7ce7185ba72ae92b470 "${1:-}"; }
y() { al y yollar-1 4842343eabaf5c67b7f7a64e24ad576350e8c1c6da26f430dcfdf6f8dfc5ae51 "${1:-}"; }
case "${1:-}" in
  "") y; k2 ;;
  k2|y) "$1" "${2:-}" ;;
  *) echo "Kullanım: araclar/karo_indir.sh [k2|y] [dosya]" >&2; exit 1 ;;
esac
